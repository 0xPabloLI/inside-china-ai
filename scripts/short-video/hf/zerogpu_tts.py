#!/usr/bin/env python3
"""Call the official FunAudioLLM/Fun-CosyVoice3-0.5B Hugging Face ZeroGPU Space.

Fallback-only engine: the Space's ``zero_shot`` mode clones the reference
voice from a <=10s prompt clip. It does not accept the repository's custom
emotion instruct text (the Space's dropdown only lists dialect presets), so
this helper deliberately uses zero-shot mode and the Node adapter reports no
``instructForScene`` hook.

Token is read from ``HF_TOKEN`` (passed by the adapter); never logged.
"""

import argparse
import json
import os
import shutil
import sys
import time
import warnings
from pathlib import Path

warnings.filterwarnings("ignore")

# AppError from the Space when the fixed dropdown argument is not a member of
# its list. zero_shot mode ignores this field, but Gradio still validates it.
_ZERO_SHOT_DROPDOWN = "You are a helpful assistant. 请用广东话表达。<|endofprompt|>"


def _extract_audio_path(result):
    if isinstance(result, str):
        return result
    if isinstance(result, dict):
        return result.get("path") or result.get("name")
    if isinstance(result, (list, tuple)) and result:
        return _extract_audio_path(result[0])
    return None


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--manifest-file", required=True)
    parser.add_argument("--ref-audio", required=True)
    parser.add_argument("--output-dir", required=True)
    args = parser.parse_args()

    manifest = json.loads(Path(args.manifest_file).read_text(encoding="utf-8"))
    token = os.environ.get("HF_TOKEN", "").strip()
    if not token:
        print("HF_TOKEN is missing (expected ~/.cache/huggingface/token or HF_TOKEN)", file=sys.stderr)
        return 2

    output_dir = Path(args.output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)

    try:
        from gradio_client import Client, handle_file
    except Exception as exc:  # pragma: no cover - environment failure
        print(f"gradio_client import failed: {exc}", file=sys.stderr)
        return 2

    space_id = manifest.get("space_id", "FunAudioLLM/Fun-CosyVoice3-0.5B")
    prompt_text = manifest["prompt_text"]
    seed = int(manifest.get("seed", 0))
    segments = manifest.get("segments", [])

    summary = {"segments": []}
    try:
        client = Client(space_id, hf_token=token)
    except Exception as exc:
        print(f"Space client init failed: {str(exc).splitlines()[0][:500]}", file=sys.stderr)
        return 3

    for seg in segments:
        scene_id = seg.get("sceneId")
        out_name = seg.get("output") or f"scene-{scene_id}.wav"
        out_path = output_dir / out_name
        started = time.time()
        try:
            result = client.predict(
                tts_text=seg["text"],
                mode_value="zero_shot",
                prompt_text=prompt_text,
                prompt_wav_upload=handle_file(args.ref_audio),
                prompt_wav_record=None,
                instruct_text=_ZERO_SHOT_DROPDOWN,
                seed=seed,
                stream=False,
                ui_lang="En",
                api_name="/generate_audio",
            )
            audio_path = _extract_audio_path(result)
            if not audio_path or not os.path.exists(audio_path) or os.path.getsize(audio_path) < 1000:
                raise RuntimeError(f"Space returned no usable audio ({type(result).__name__})")
            shutil.copyfile(audio_path, out_path)
            elapsed = round(time.time() - started, 2)
            summary["segments"].append(
                {"sceneId": scene_id, "output": out_name, "elapsed": elapsed}
            )
            print(f"Scene {scene_id}: ok in {elapsed:.1f}s", flush=True)
        except Exception as exc:
            message = str(exc).splitlines()[0][:500]
            elapsed = round(time.time() - started, 2)
            summary["segments"].append(
                {"sceneId": scene_id, "output": out_name, "error": message, "elapsed": elapsed}
            )
            print(f"Scene {scene_id}: ERROR in {elapsed:.1f}s: {message}", flush=True)

    (output_dir / "summary.json").write_text(
        json.dumps(summary, ensure_ascii=False), encoding="utf-8"
    )
    ok = [s for s in summary["segments"] if not s.get("error")]
    return 0 if len(ok) == len(segments) and ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
