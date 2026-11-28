#!/usr/bin/env python3
"""
CosyVoice3 CUDA batch TTS for Google Colab (T4).

Mirrors scripts/short-video/kaggle/cosyvoice3_cuda_kernel.py but without any
`/kaggle/input` mount: dependencies come from PyPI, the model from
HuggingFace, and the reference audio + manifest are embedded as base64 by the
Node adapter (`lib/tts/cosyvoice3-colab-cuda.mjs`).

Contract with the adapter:
  - stdout carries one `__COLAB_TTS_FILE__<sceneId>:<base64 wav>` line per
    successful segment;
  - one `__COLAB_TTS_SUMMARY__<base64 json>` line at the end;
  - any failed segment appears in the summary with an `error` field, and the
    process still exits 0 so partial batches are recoverable.

Colab teardown is automatic (`colab run`), so artifacts travel through stdout
instead of a downloaded output directory.

Cost note: this is the fallback after Kaggle, not a default. A cold run pays
pip + clone + ~2GB model download before inference.
"""

import base64
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tarfile
import threading
import time
import traceback
import urllib.parse
import urllib.request
import zipfile

MANIFEST_B64 = "__MANIFEST_B64__"
REF_AUDIO_B64 = "__REF_AUDIO_B64__"
PINNED_COSYVOICE_COMMIT = "074ca6dc9e80a2f424f1f74b48bdd7d3fea531cc"
HF_REPO = "FunAudioLLM/Fun-CosyVoice3-0.5B-2512"
MODEL_DIR = "/tmp/cosyvoice3-model"
# Optional pre-staged model archive (tar/zip). The Node adapter injects these
# from COSYVOICE3_COLAB_MODEL_CACHE_URL / COSYVOICE3_COLAB_MODEL_CACHE_GDRIVE_ID.
# Empty values keep the original HuggingFace download path.
MODEL_CACHE_URL = __MODEL_CACHE_URL__
MODEL_CACHE_GDRIVE_ID = __MODEL_CACHE_GDRIVE_ID__
# Immutable digest of the archive, supplied by the Node adapter from
# COSYVOICE3_COLAB_MODEL_CACHE_SHA256. Required whenever a cache source is set:
# the archive is pickle-deserialized by CosyVoice3, so a mutable dataset
# revision must not be trusted on its own.
MODEL_CACHE_SHA256 = __MODEL_CACHE_SHA256__
MODEL_CACHE_ARCHIVE = "/tmp/cosyvoice3-model-cache"
MODEL_CACHE_EXTRACT = "/tmp/cosyvoice3-model-cache-extract"
# CosyVoice3 has no generic `inference()` method: every call must carry an
# instruct prompt ending in <|endofprompt|>. Scenes without a style-specific
# instruct still need a neutral news-narrator one, or the kernel raises
# `'CosyVoice3' object has no attribute 'inference'`.
DEFAULT_INSTRUCT = (
    "You are a helpful assistant. You are a tech documentary narrator. "
    "Speak in standard American English with a calm, engaging, and professional tone "
    "at a steady pace.<|endofprompt|>"
)
WORK_DIR = "/tmp/cosyvoice3-colab"


HEARTBEAT_SECONDS = 30.0
# stdout is also the result channel (`__COLAB_TTS_FILE__` / `__COLAB_TTS_SUMMARY__`
# carry base64 on one line). The heartbeat thread writes concurrently, so every
# write goes through this lock — an interleaved heartbeat would corrupt a marker.
_OUTPUT_LOCK = threading.Lock()


def _emit(line):
    with _OUTPUT_LOCK:
        print(line, flush=True)


def log(msg):
    _emit(msg)


def start_heartbeat():
    """Emit a timestamped line every 30s so long silent phases don't look dead.

    `colab run --timeout 900` is an idle limit on stdout/stderr messages; pip
    resolving torch and a 5.4GB download can each go quiet for minutes.
    """

    def beat():
        while True:
            time.sleep(HEARTBEAT_SECONDS)
            log(f"heartbeat {time.strftime('%H:%M:%S')}")

    threading.Thread(target=beat, daemon=True).start()


def run(cmd, **kwargs):
    log("$ " + " ".join(cmd))
    subprocess.run(cmd, check=True, **kwargs)


def pip_install(args, extra=None):
    cmd = [sys.executable, "-m", "pip", "install", "-q"] + list(extra or []) + list(args)
    subprocess.run(cmd, check=True)


def model_ready():
    return os.path.exists(os.path.join(MODEL_DIR, "cosyvoice3.yaml"))


def _assert_confined(root):
    """Reject anything that resolved outside `root` after extraction."""
    real_root = os.path.realpath(root)
    for dirpath, dirnames, filenames in os.walk(root):
        for name in dirnames + filenames:
            real = os.path.realpath(os.path.join(dirpath, name))
            if real != real_root and not real.startswith(real_root + os.sep):
                raise RuntimeError(f"archive member escapes destination: {name}")


def _safe_extract_tar(archive, dest):
    # `filter="data"` refuses absolute paths, `..` members, and links that
    # point outside the archive; the pre-extraction realpath pass this
    # replaces could be bypassed by a symlink member followed by a member
    # routed through it (the path did not exist on disk yet).
    with tarfile.open(archive) as tar:
        tar.extractall(dest, filter="data")
    _assert_confined(dest)


def _safe_extract_zip(archive, dest):
    root = os.path.realpath(dest)
    with zipfile.ZipFile(archive) as zf:
        for member in zf.infolist():
            target = os.path.realpath(os.path.join(dest, member.filename))
            if target != root and not target.startswith(root + os.sep):
                raise RuntimeError(f"archive member escapes destination: {member.filename}")
        zf.extractall(dest)
    _assert_confined(dest)


def _find_model_root(root):
    for dirpath, _dirnames, filenames in os.walk(root):
        if "cosyvoice3.yaml" in filenames:
            return dirpath
    return None


_COMMIT_RE = re.compile(r"[0-9a-f]{40}")
_DIGEST_RE = re.compile(r"[0-9a-f]{64}")


def _expected_digest():
    """Validate the configured digest before downloading anything."""
    value = str(MODEL_CACHE_SHA256 or "").strip().lower()
    if not _DIGEST_RE.fullmatch(value):
        raise ValueError(
            "COSYVOICE3_COLAB_MODEL_CACHE_SHA256 must be the archive's 64-char sha256"
        )
    return value


def _check_cache_url_scheme(url):
    parsed = urllib.parse.urlparse(url)
    if parsed.scheme not in ("https", "http") or not parsed.netloc:
        raise ValueError("COSYVOICE3_COLAB_MODEL_CACHE_URL must be an http(s) URL")
    # HuggingFace `/resolve/main/...` is mutable. Require an immutable commit
    # revision so the digest below has a stable referent.
    if parsed.netloc.endswith("huggingface.co"):
        segments = [s for s in parsed.path.split("/") if s]
        if "resolve" not in segments:
            raise ValueError("HuggingFace URL must be /resolve/<commit>/<file>")
        index = segments.index("resolve")
        revision = segments[index + 1] if index + 1 < len(segments) else ""
        if not _COMMIT_RE.fullmatch(revision):
            raise ValueError(
                "HuggingFace URL must pin a 40-hex commit under /resolve/<commit>/"
            )


def _sha256_file(path):
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        for chunk in iter(lambda: handle.read(16 * 1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _verify_archive_digest(path):
    expected = _expected_digest()
    actual = _sha256_file(path)
    if actual != expected:
        raise RuntimeError(f"model cache sha256 mismatch: expected {expected}, got {actual}")
    log(f"model cache sha256 ok: {actual}")


def _install_model_cache(archive):
    if not os.path.isfile(archive) or os.path.getsize(archive) == 0:
        raise RuntimeError(f"model cache archive missing/empty: {archive}")
    shutil.rmtree(MODEL_CACHE_EXTRACT, ignore_errors=True)
    os.makedirs(MODEL_CACHE_EXTRACT, exist_ok=True)
    if tarfile.is_tarfile(archive):
        _safe_extract_tar(archive, MODEL_CACHE_EXTRACT)
    elif zipfile.is_zipfile(archive):
        _safe_extract_zip(archive, MODEL_CACHE_EXTRACT)
    else:
        raise RuntimeError(f"model cache is neither tar nor zip: {archive}")
    root = _find_model_root(MODEL_CACHE_EXTRACT)
    if not root:
        raise RuntimeError("model cache archive has no cosyvoice3.yaml")
    if os.path.lexists(MODEL_DIR):
        if os.path.islink(MODEL_DIR) or os.path.isfile(MODEL_DIR):
            os.unlink(MODEL_DIR)
        else:
            shutil.rmtree(MODEL_DIR)
    os.symlink(root, MODEL_DIR)
    log(f"model cache hit: {archive} -> {root}")


def _download_model_cache(url, dest):
    """Download with visible progress.

    A 5.4GB cache takes minutes; Colab's websocket (and any proxy in front of
    it) drops an execution that stays silent, so the progress lines double as
    keep-alives. `--timeout 900` is an idle limit, not a total budget.
    """
    last = {"mb": 0}

    def report(blocks, block_size, total_size):
        done = blocks * block_size
        mb = int(done // (100 * 1024 * 1024))
        if mb > last["mb"]:
            last["mb"] = mb
            total = f" / {total_size // (1024 * 1024)}MB" if total_size > 0 else ""
            log(f"model cache download: {mb * 100}MB{total}")

    # Operator-supplied staging URL; scheme and host presence are checked by the caller.
    # nosemgrep: python.lang.security.audit.dynamic-urllib-use-detected.dynamic-urllib-use-detected
    urllib.request.urlretrieve(url, dest, reporthook=report)


def try_model_cache():
    if model_ready():
        log(f"model already present: {MODEL_DIR}")
        return True
    if not MODEL_CACHE_URL and not MODEL_CACHE_GDRIVE_ID:
        return False
    started = time.time()
    try:
        # Fail before the 5.4GB download, not after it.
        _expected_digest()
        if MODEL_CACHE_URL:
            _check_cache_url_scheme(MODEL_CACHE_URL)
            log(f"fetching model cache from URL: {MODEL_CACHE_URL}")
            _download_model_cache(MODEL_CACHE_URL, MODEL_CACHE_ARCHIVE)
        else:
            log(f"fetching model cache from Google Drive id: {MODEL_CACHE_GDRIVE_ID}")
            run([sys.executable, "-m", "gdown", "--id", MODEL_CACHE_GDRIVE_ID, "-O", MODEL_CACHE_ARCHIVE])
        log(f"model cache archive ready: {os.path.getsize(MODEL_CACHE_ARCHIVE) / 1e9:.2f} GB")
        _verify_archive_digest(MODEL_CACHE_ARCHIVE)
        _install_model_cache(MODEL_CACHE_ARCHIVE)
        log(f"model cache restored in {time.time() - started:.1f}s")
        return model_ready()
    except Exception as e:
        log(f"model cache miss: {e}; falling back to HuggingFace")
        return False


def main():
    os.makedirs(WORK_DIR, exist_ok=True)
    log("=== Colab CosyVoice3 CUDA batch TTS ===")
    log(f"python {sys.version.split()[0]}")
    start_heartbeat()

    # ── deps (same set the Kaggle kernel froze, minus the wheelhouse) ──
    pip_install(["setuptools<81", "wheel", "Cython"])
    pip_install(
        ["torch==2.6.0", "torchaudio==2.6.0", "torchvision==0.21.0"],
        extra=["--index-url", "https://download.pytorch.org/whl/cu124"],
    )
    pip_install(
        [
            "conformer==0.3.2", "hydra-core==1.3.2", "HyperPyYAML==1.2.3",
            "inflect==7.3.1", "librosa==0.10.2", "modelscope==1.20.0",
            "omegaconf==2.3.0", "onnx==1.18.0", "onnxruntime==1.20.1",
            "openai-whisper==20250625", "pyworld==0.3.4", "soundfile==0.12.1",
            "wetext==0.0.4", "gdown==5.1.0", "wget==3.2",
            "transformers==4.51.3", "lightning==2.2.4", "x-transformers==2.11.24",
            "huggingface_hub==0.36.2",
        ]
    )
    pip_install(["--force-reinstall", "--no-deps", "huggingface_hub==0.36.2"])
    pip_install(["--no-deps", "diffusers==0.32.2"])
    log("deps OK")

    # ── CosyVoice source ──
    if not os.path.exists("/tmp/CosyVoice"):
        run(["git", "clone", "https://github.com/FunAudioLLM/CosyVoice.git", "/tmp/CosyVoice"])
        run(["git", "checkout", PINNED_COSYVOICE_COMMIT], cwd="/tmp/CosyVoice")
        run(["git", "submodule", "update", "--init", "--recursive"], cwd="/tmp/CosyVoice", timeout=180)
    sys.path.insert(0, "/tmp/CosyVoice")
    sys.path.insert(0, "/tmp/CosyVoice/third_party/Matcha-TTS")

    # ── model: pre-staged cache first, HuggingFace only on miss ──
    if not try_model_cache():
        from huggingface_hub import snapshot_download
        log(f"downloading {HF_REPO} ...")
        snapshot_download(repo_id=HF_REPO, local_dir=MODEL_DIR)
    log("model OK")

    # ── wetext frontend seed (avoids a slow modelscope fetch on load) ──
    try:
        from modelscope import snapshot_download as ms_download
        ms_download("pengzhendong/wetext")
        log("wetext seeded")
    except Exception as e:
        log(f"wetext seed skipped: {e}")

    # ── inputs ──
    manifest = json.loads(base64.b64decode(MANIFEST_B64).decode("utf-8"))
    ref_path = os.path.join(WORK_DIR, "ref.wav")
    with open(ref_path, "wb") as f:
        f.write(base64.b64decode(REF_AUDIO_B64))
    log(f"manifest: {len(manifest)} segments, ref {os.path.getsize(ref_path)} bytes")

    # ── inference ──
    import torch
    import soundfile as sf
    from cosyvoice.cli.cosyvoice import CosyVoice3

    log(f"torch {torch.__version__}, cuda={torch.cuda.is_available()}")
    if torch.cuda.is_available():
        log(f"GPU: {torch.cuda.get_device_name(0)}")
    t0 = time.time()
    cosyvoice = CosyVoice3(model_dir=MODEL_DIR)
    log(f"loaded in {time.time() - t0:.1f}s, sr={cosyvoice.sample_rate}")

    summary = {"engine": "CosyVoice3-Colab-CUDA", "segments": []}
    for i, seg in enumerate(manifest):
        scene_id = seg["sceneId"]
        log(f"[{i + 1}/{len(manifest)}] scene-{scene_id}")
        try:
            started = time.time()
            chunks = []
            kwargs = {"stream": False}
            if seg.get("speed") is not None:
                kwargs["speed"] = seg["speed"]
            instruct = seg.get("instruct_text") or DEFAULT_INSTRUCT
            for out in cosyvoice.inference_instruct2(
                seg["text"], instruct, ref_path, **kwargs
            ):
                chunks.append(out["tts_speech"])
            full = torch.cat(chunks, dim=-1)
            gen_time = time.time() - started
            audio = full[0].cpu().float().numpy()
            duration = len(audio) / cosyvoice.sample_rate
            out_path = os.path.join(WORK_DIR, seg["output"])
            sf.write(out_path, audio, cosyvoice.sample_rate)
            with open(out_path, "rb") as f:
                wav_b64 = base64.b64encode(f.read()).decode("ascii")
            _emit(f"__COLAB_TTS_FILE__{scene_id}:{wav_b64}")
            summary["segments"].append(
                {
                    "sceneId": scene_id,
                    "output": seg["output"],
                    "audioDuration": round(duration, 2),
                    "genTime": round(gen_time, 1),
                }
            )
            log(f"  {duration:.2f}s in {gen_time:.1f}s")
            del full, chunks
            if torch.cuda.is_available():
                torch.cuda.empty_cache()
        except Exception as e:
            log(f"  ERROR: {e}")
            traceback.print_exc()
            summary["segments"].append({"sceneId": scene_id, "error": str(e)})

    payload = base64.b64encode(json.dumps(summary).encode("utf-8")).decode("ascii")
    _emit(f"__COLAB_TTS_SUMMARY__{payload}")
    ok = len([s for s in summary["segments"] if "error" not in s])
    log(f"=== done {ok}/{len(manifest)} ===")


if __name__ == "__main__":
    main()
