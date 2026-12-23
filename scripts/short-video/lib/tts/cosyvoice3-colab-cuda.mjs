/**
 * CosyVoice3 Colab CUDA engine adapter (fallback after Kaggle, 2026-11-18).
 *
 * Runs the same CosyVoice3 CUDA batch on a Google Colab T4 through
 * `google-colab-cli` (`colab --auth=adc run --gpu T4 script.py`). Colab
 * teardown is automatic, so artifacts come back as base64 lines on stdout
 * (`__COLAB_TTS_FILE__<sceneId>:<wav>`); the kernel script is
 * `scripts/short-video/colab/cosyvoice3_tts_colab.py`.
 *
 * Why this exists: Kaggle's 30h/week P100 quota is the default, Modal costs
 * money, and MLX has a verified emotion regression. Colab T4 is the same CUDA
 * emotion tier as Kaggle and free — it belongs in the chain between them.
 *
 * Cost model: every `colab run` starts a cold VM (pip + clone + ~2GB model),
 * so this engine is for samples/batches that Kaggle cannot take, not for rapid
 * iteration. Availability fails closed when the CLI, ADC credentials or the
 * reference audio are missing.
 *
 * Requirements:
 *   - `pip3 install google-colab-cli` + `jupyter-kernel-client<1.0`
 *   - `gcloud auth application-default login --scopes=...` (ADC)
 *   - the repo voice sample at scripts/short-video/voice-samples/voice-sample-24k.wav
 */

import { execFile } from "child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { homedir } from "os";
import { isAbsolute, join, resolve } from "path";
import { promisify } from "util";
import { ROOT_DIR } from "./types.mjs";
import { buildCV3CudaManifest } from "./cosyvoice3-kaggle-cuda.mjs";
import { resolveInstructForScene } from "./instruct.mjs";
import { postProcessBatch } from "./post-process.mjs";
import { resolveSilenceFloorMs } from "./silence-trim.mjs";
import { assertRiffWaveHeader } from "../audio/wav.mjs";
import { buildProxyEnv, proxyUrl, resolveLocalProxy } from "../../../lib/proxy-port.mjs";

const execFileAsync = promisify(execFile);

const COLAB_TEMPLATE = join(ROOT_DIR, "colab", "cosyvoice3_tts_colab.py");
const CV3_REF_AUDIO = join(ROOT_DIR, "voice-samples", "voice-sample-24k.wav");
const ADC_PATH = join(homedir(), ".config", "gcloud", "application_default_credentials.json");
const COLAB_TIMEOUT_MS = Number.parseInt(process.env.COSYVOICE3_COLAB_TIMEOUT_MS || "2700000", 10);

/**
 * Seconds the Colab kernel may stay silent before `colab run` gives up. The
 * CLI's own default is 30s, and a cold VM spends minutes installing deps and
 * downloading the model without emitting a message. The outer exec timeout
 * does not help because the CLI aborts first.
 */
const COLAB_KERNEL_SILENCE_S = Number.parseInt(
  process.env.COSYVOICE3_COLAB_KERNEL_SILENCE_S || "900",
  10,
);
const COLAB_GPU = process.env.COSYVOICE3_COLAB_GPU || "T4";

/** Optional non-interactive model cache: a tar/zip archive on Drive or any URL. */
const COLAB_MODEL_CACHE_URL = process.env.COSYVOICE3_COLAB_MODEL_CACHE_URL || "";
const COLAB_MODEL_CACHE_GDRIVE_ID = process.env.COSYVOICE3_COLAB_MODEL_CACHE_GDRIVE_ID || "";
/** Required with either source above: the archive's sha256, so the kernel can
 * refuse a tampered or silently rebuilt archive before extracting it. */
const COLAB_MODEL_CACHE_SHA256 = process.env.COSYVOICE3_COLAB_MODEL_CACHE_SHA256 || "";
/** Digest of the archive published for #1537 (`0xpabloli/cosyvoice3-colab-cache`).
 * Used when a URL is configured without an explicit digest, so the shipped
 * archive is verified by default; a different archive must set its own digest. */
const PUBLISHED_CACHE_SHA256 = "8be29d68fa14259d1247a8b9b5f46793527bd78a402bc8807e877187195b2b5b";

/** Locate the Colab CLI without assuming PATH (it installs under ~/.local/bin). */
export function resolveColabBin(deps = {}) {
  if (deps.colabBin) return deps.colabBin;
  if (process.env.COLAB_CLI) return process.env.COLAB_CLI;
  for (const candidate of [
    join(homedir(), ".local", "bin", "colab"),
    join(homedir(), ".video-tts-env", "bin", "colab"),
    "/opt/homebrew/bin/colab",
    "/usr/local/bin/colab",
  ]) {
    if (existsSync(candidate)) return candidate;
  }
  return "colab";
}

/**
 * Reachability probe for the Colab control plane (#1785).
 *
 * The CLI and ADC can be installed on a host that cannot reach Google at all
 * (the cloud VM egress allows Kaggle/Modal/Feishu but not `*.googleapis.com`).
 * Availability must fail closed there: otherwise the CUDA chain selects Colab
 * as its rank-2 link and the run dies at `colab run`, skipping Modal entirely.
 * On a Mac behind a local proxy, direct DNS is also unavailable; resolve the
 * active local proxy so the probe tests the same path the CLI will use.
 * Cached per process — the answer cannot change inside one TTS batch.
 */
let colabReachability = null;
let colabProxyCache;
export function colabProxyUrl() {
  if (colabProxyCache !== undefined) return colabProxyCache;
  for (const key of [
    "COSYVOICE3_COLAB_PROXY",
    "HTTPS_PROXY",
    "https_proxy",
    "HTTP_PROXY",
    "http_proxy",
    "ALL_PROXY",
    "all_proxy",
  ]) {
    const value = process.env[key];
    if (value && value.trim()) {
      colabProxyCache = value.trim();
      return colabProxyCache;
    }
  }
  if (process.platform !== "darwin") {
    colabProxyCache = null;
    return null;
  }
  const resolved = resolveLocalProxy();
  colabProxyCache = resolved.port ? proxyUrl(resolved.port) : null;
  return colabProxyCache;
}

function colabCliEnv() {
  const proxy = colabProxyUrl();
  if (!proxy) return undefined;
  return {
    ...process.env,
    ...buildProxyEnv(proxy),
    ALL_PROXY: proxy,
    all_proxy: proxy,
  };
}

export async function colabReachable(deps = {}) {
  if (process.env.COSYVOICE3_COLAB_SKIP_PROBE === "1") return true;
  const fetchImpl = deps.fetchImpl;
  if (!fetchImpl && colabReachability !== null) return colabReachability;
  let reachable;
  try {
    if (fetchImpl) {
      const res = await fetchImpl("https://colab.research.google.com", {
        method: "HEAD",
        signal: AbortSignal.timeout(3000),
      });
      reachable = res.status < 500;
    } else {
      const proxy = colabProxyUrl();
      if (proxy) {
        const { stdout } = await execFileAsync(
          "curl",
          [
            "-sS",
            "-I",
            "-o",
            "/dev/null",
            "-w",
            "%{http_code}",
            "--max-time",
            "5",
            "-x",
            proxy,
            "https://colab.research.google.com",
          ],
          { timeout: 8000 },
        );
        const code = Number.parseInt(String(stdout).trim(), 10);
        reachable = Number.isFinite(code) && code > 0 && code < 500;
      } else {
        const res = await fetch("https://colab.research.google.com", {
          method: "HEAD",
          signal: AbortSignal.timeout(3000),
        });
        reachable = res.status < 500;
      }
    }
  } catch {
    reachable = false;
  }
  if (!fetchImpl) colabReachability = reachable;
  return reachable;
}

async function isAvailable(deps = {}) {
  if (deps.assumeAvailable === true) return true;
  if (!existsSync(COLAB_TEMPLATE)) return false;
  if (!existsSync(deps.refAudioPath ?? CV3_REF_AUDIO)) return false;
  if (!existsSync(ADC_PATH)) return false;
  if (!(await colabReachable(deps))) {
    console.log(
      "  ⚠️ [Colab] CLI and ADC are present but colab.research.google.com is unreachable — " +
        "treating Colab as unavailable (set COSYVOICE3_COLAB_SKIP_PROBE=1 to bypass)",
    );
    return false;
  }
  try {
    const probe = deps.execFile ?? execFileAsync;
    // `colab` has no --version flag (Click exits 2); help is the probe.
    await probe(resolveColabBin(deps), ["-h"], { timeout: 20000 });
    return true;
  } catch {
    return false;
  }
}

/**
 * Embed the manifest + reference audio into the kernel script.
 *
 * @param {Array<object>} manifest
 * @param {Buffer} refAudio
 * @returns {string} script source
 */
export function renderColabScript(manifest, refAudio, options = {}) {
  const cacheUrl = options.modelCacheUrl ?? COLAB_MODEL_CACHE_URL;
  const cacheGdriveId = options.modelCacheGdriveId ?? COLAB_MODEL_CACHE_GDRIVE_ID;
  const cacheSha256 =
    options.modelCacheSha256 ||
    COLAB_MODEL_CACHE_SHA256 ||
    (cacheUrl ? PUBLISHED_CACHE_SHA256 : "");
  return readFileSync(COLAB_TEMPLATE, "utf-8")
    .replaceAll("__MANIFEST_B64__", Buffer.from(JSON.stringify(manifest)).toString("base64"))
    .replaceAll("__REF_AUDIO_B64__", refAudio.toString("base64"))
    .replaceAll("__MODEL_CACHE_URL__", JSON.stringify(String(cacheUrl || "")))
    .replaceAll("__MODEL_CACHE_GDRIVE_ID__", JSON.stringify(String(cacheGdriveId || "")))
    .replaceAll("__MODEL_CACHE_SHA256__", JSON.stringify(String(cacheSha256 || "")));
}

/**
 * Parse the kernel's stdout markers.
 *
 * @param {string} stdout
 * @returns {{files: Array<{sceneId: number, wav: Buffer}>, summary: object|null}}
 */
export function parseColabOutput(stdout) {
  const files = [];
  let summary = null;
  for (const line of String(stdout ?? "").split("\n")) {
    const trimmed = line.trim();
    if (trimmed.startsWith("__COLAB_TTS_FILE__")) {
      const body = trimmed.slice("__COLAB_TTS_FILE__".length);
      const sep = body.indexOf(":");
      if (sep < 1) continue;
      const sceneId = Number.parseInt(body.slice(0, sep), 10);
      if (!Number.isFinite(sceneId)) continue;
      files.push({ sceneId, wav: Buffer.from(body.slice(sep + 1), "base64") });
    } else if (trimmed.startsWith("__COLAB_TTS_SUMMARY__")) {
      try {
        summary = JSON.parse(
          Buffer.from(trimmed.slice("__COLAB_TTS_SUMMARY__".length), "base64").toString("utf-8"),
        );
      } catch {
        summary = null;
      }
    }
  }
  return { files, summary };
}

/**
 * Create the Colab CUDA engine.
 *
 * @param {object} [deps] - injectable seams for tests
 * @returns {Promise<object|null>} null when Colab is not configured.
 */
export async function createCosyVoice3ColabCudaEngine(deps = {}) {
  if (!(await isAvailable(deps))) return null;

  const runCli = deps.execFile ?? execFileAsync;
  const postProcess = deps.postProcess ?? postProcessBatch;
  const silenceFloorMs = resolveSilenceFloorMs();

  return {
    name: "cosyvoice3-colab-cuda",
    info: `CosyVoice3-Colab-CUDA (${COLAB_GPU}, cloned from ${CV3_REF_AUDIO})`,
    useSilenceFilter: true,
    silenceFloorMs,
    resample: true,
    instructForScene: resolveInstructForScene,

    async generate(scenes, outputDir) {
      const manifest = buildCV3CudaManifest(scenes);
      const script = renderColabScript(manifest, readFileSync(deps.refAudioPath ?? CV3_REF_AUDIO), {
        modelCacheUrl: deps.modelCacheUrl,
        modelCacheGdriveId: deps.modelCacheGdriveId,
        modelCacheSha256: deps.modelCacheSha256,
      });
      // The output directory is pipeline-owned, not request input, but pin it
      // to an absolute non-root path so the artifact writes cannot escape it.
      const outputRoot = resolve(String(outputDir));
      if (!isAbsolute(outputRoot) || outputRoot === "/") {
        throw new Error(`Refusing to write Colab artifacts into "${outputDir}"`);
      }
      // nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal
      const tempDir = join(outputRoot, ".colab-tts");
      mkdirSync(tempDir, { recursive: true });
      // nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal
      const scriptPath = join(tempDir, "cosyvoice3_tts_colab.py");
      writeFileSync(scriptPath, script);

      console.log(
        `  📤 Running Colab ${COLAB_GPU} (${manifest.length} segments, cold VM ~10min setup)...`,
      );
      let stdout;
      try {
        ({ stdout } = await runCli(
          resolveColabBin(deps),
          [
            "--auth=adc",
            "run",
            "--gpu",
            COLAB_GPU,
            "--timeout",
            String(COLAB_KERNEL_SILENCE_S),
            scriptPath,
          ],
          {
            timeout: COLAB_TIMEOUT_MS,
            maxBuffer: 256 * 1024 * 1024,
            ...(colabCliEnv() ? { env: colabCliEnv() } : {}),
          },
        ));
      } catch (e) {
        throw new Error(
          `Colab run failed (${COLAB_GPU}): ${e.message}. ` +
            `Check \`${resolveColabBin(deps)} --auth=adc run --gpu ${COLAB_GPU} <script>\` manually; ` +
            `a missing model download or an expired ADC login both surface here.`,
        );
      }

      const { files, summary } = parseColabOutput(stdout);
      if (!summary) throw new Error("Colab script produced no summary line (stdout truncated?)");
      if (files.length === 0) {
        const errors = (summary?.segments ?? [])
          .filter((s) => s.error)
          .map((s) => `scene-${s.sceneId}: ${s.error}`);
        throw new Error(
          `Colab script produced no WAV artifacts${errors.length ? `: ${errors.join("; ")}` : ""}`,
        );
      }

      const failed = (summary.segments ?? []).filter((s) => s.error);
      if (failed.length > 0) {
        console.error(
          `  ⚠️ ${failed.length} Colab segments failed: ${failed
            .map((f) => `scene-${f.sceneId}`)
            .join(", ")}`,
        );
      }

      process.env.TTS_HIGHPASS = "0";
      process.env.TTS_DENOISE = "0";

      const results = [];
      for (const file of files) {
        const sceneId = Number(file.sceneId);
        if (!Number.isInteger(sceneId) || sceneId < 1 || sceneId > 9999) {
          throw new Error(`Colab returned an invalid scene id: ${JSON.stringify(file.sceneId)}`);
        }
        // nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal
        const destPath = join(outputRoot, `scene-${sceneId}.wav`);
        assertRiffWaveHeader(file.wav, `scene ${sceneId}`);
        writeFileSync(destPath, file.wav);
        const { duration } = await postProcess(destPath, {
          useSilenceFilter: true,
          silenceFloorMs,
          resample: true,
          prosody: null,
        });
        results.push({ sceneId, audioPath: destPath, duration });
        console.log(`  Scene ${file.sceneId}: ${duration.toFixed(2)}s`);
      }
      if (results.length === 0) throw new Error("No successful TTS results from Colab");
      return results;
    },
  };
}
