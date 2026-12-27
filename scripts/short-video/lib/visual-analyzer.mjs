/**
 * Visual Analyzer — VLM-powered asset understanding + OpenCV focus detection.
 *
 * Wraps two independent Python subprocesses:
 *   1. vlm_analyzer.py  — mlx-vlm MiniCPM-o 4.5 (default) or Qwen3-VL-30B-A3B
 *      (analyzeAssetSemantics / analyzeAssetAudio) — engine declared by
 *      vlm-model.json (#361)
 *   2. focus_detector.py — OpenCV YuNet face detector + spectral-residual
 *      saliency (detectFocus)
 *
 * API:
 *   analyzeAssetSemantics(assetPath) -> Promise<AssetSemantics>
 *   analyzeAssetAudio(assetPath)     -> Promise<AudioAnalysis>  (#361, minicpm only)
 *   analyzeAssetEmotion(assetPath)   -> Promise<Emotion9Class>  (#361, emotion2vec+)
 *   fuseAudioEmotion(primary, aux)   -> {primary, auxiliary, agreement}  (#361)
 *   detectFocus(assetPath)          -> Promise<FocusResult>
 *   closeFocusDetector()            -> Promise<void>
 *   closeVisualAnalyzer()           -> Promise<void>  (closes all)
 *
 * Lifecycle:
 *   - Each subprocess spawns on first call, reuses for subsequent calls.
 *   - If process exits (crash/idle timeout), respawns on next call.
 *   - VLM runs as a pool of VLM_CONCURRENCY subprocesses (#189; the default is
 *     the configured engine's declared `concurrency` — 2 for the default
 *     minicpm, 1 for qwen3-vl-moe — not a module constant);
 *     requests are dispatched from a shared queue to idle workers, one
 *     in-flight request per worker.
 *   - Focus requests use requestId-based pending Map (concurrent-safe).
 *   - closeVisualAnalyzer() sends exit + kills all pool subprocesses.
 *
 * Graceful degradation:
 *   - VLM: Python not found / model load fails -> warn + return degraded AssetSemantics.
 *   - Focus: NEVER rejects. Returns schema-complete degraded result.
 *
 * @module visual-analyzer
 */

import { spawn, execFileSync } from "child_process";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { existsSync } from "fs";
import { randomUUID } from "crypto";
import VLM_MODEL_ID, {
  VLM_VIDEO_INPUT,
  VLM_CONCURRENCY as VLM_CONCURRENCY_DECLARED,
} from "./vlm-model.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// ─── Constants ───

const PYTHON_SCRIPT = process.env.VLM_ANALYZER_SCRIPT || join(__dirname, "vlm_analyzer.py");
const FOCUS_SCRIPT = join(__dirname, "focus_detector.py");
const E2V_SCRIPT = join(__dirname, "emotion2vec_plugin.py");
const HOME = process.env.HOME || "/Users/pabloli";
const PYTHON_BIN =
  process.env.VLM_ANALYZER_PYTHON_BIN || join(HOME, ".venvs", "mlx-vlm", "bin", "python");
const E2V_PYTHON_BIN = process.env.E2V_PYTHON_BIN || join(HOME, ".video-tts-env", "bin", "python3");

/**
 * Interpreter the focus subprocess actually runs on (#396). It defaults to the
 * production VLM venv, which is what `main.mjs` and the tests probe — a second
 * venv that happens to have the APIs turns "production degraded" into "tests
 * green", which is the failure #396 fixes.
 */
export const FOCUS_PYTHON_BIN = process.env.FOCUS_PYTHON_BIN || PYTHON_BIN;

/** YuNet weights loaded by focus_detector.py (its own default is the same). */
export const FOCUS_MODEL_PATH =
  process.env.FOCUS_FACE_MODEL ||
  join(__dirname, "..", "models", "face_detection_yunet_2023mar.onnx");

/**
 * Single capability probe for the focus runtime, shared by the pipeline
 * preflight (`main.mjs`) and both focus test files. It asserts exactly what
 * production loads — `cv2.FaceDetectorYN` plus the ONNX weights — on the
 * interpreter the subprocess spawns.
 *
 * @returns {{ok: boolean, pythonBin: string, modelPath: string, detail: string}}
 */
export function probeFocusRuntime() {
  const result = {
    ok: false,
    pythonBin: FOCUS_PYTHON_BIN,
    modelPath: FOCUS_MODEL_PATH,
    detail: "",
  };
  if (!existsSync(FOCUS_PYTHON_BIN)) {
    result.detail = `python not found: ${FOCUS_PYTHON_BIN}`;
    return result;
  }
  const source = [
    "import os, cv2",
    "assert hasattr(cv2, 'FaceDetectorYN'), 'cv2.FaceDetectorYN missing'",
    `assert cv2.FaceDetectorYN.create(${JSON.stringify(FOCUS_MODEL_PATH)}, '', (320, 320)) is not None, 'YuNet model failed to load'`,
    // cv2's ONNX session teardown stalls interpreter exit (measured 13s on
    // OpenCV 5.0, 72s on 4.10); the probe has nothing left to flush.
    "os._exit(0)",
  ].join("; ");
  try {
    execFileSync(FOCUS_PYTHON_BIN, ["-c", source], { stdio: "pipe", timeout: 20_000 });
    result.ok = true;
  } catch (err) {
    result.detail = String(err.stderr || err.message || err).trim();
  }
  return result;
}

const RESPONSE_TIMEOUT_MS = Number(process.env.VLM_RESPONSE_TIMEOUT_MS) || 180_000; // 180s per VLM asset (video analysis can take 100s+)
const FOCUS_RESPONSE_TIMEOUT_MS = 10_000; // 10s per focus detection (target <1s)
const E2V_RESPONSE_TIMEOUT_MS = Number(process.env.E2V_RESPONSE_TIMEOUT_MS) || 60_000; // 60s per e2v utterance (CPU ~17s, headroom for load)

// ─── Degraded result ───

/**
 * Schema-complete degraded result for VLM analysis failures.
 * Used when Python is unavailable, returns error, or produces malformed output.
 */
const DEGRADED_RESULT = Object.freeze({
  description: "",
  subjects: [],
  contentKind: null,
  fit: null,
  criticalEdgeText: null,
  relevance: null,
  relevanceReason: null,
  // #294 second-pass verdict — null means "no answer", which callers must
  // treat as not-admitted.
  subjectMatch: null,
  // #990: the check's own explanation. The retired image-semantics `reason`
  // key is intentionally absent — #334 removed that prompt section.
  subjectMatchReason: null,
  // #1206 hook payoff verdict — null means "not answered", never "pass".
  payoff: null,
  payoffReason: null,
});

/**
 * Schema-complete degraded result for audio analysis failures (#361).
 * Mirrors _degraded_audio_result in vlm_analyzer.py so the IPC shape stays
 * symmetric across the boundary.
 */
const DEGRADED_AUDIO_RESULT = Object.freeze({
  transcription: null,
  language: null,
  emotion: null,
  tone: null,
  speakingStyle: null,
});

/**
 * Pick the degraded result shape matching the request action (#361).
 * Audio requests get the audio schema; everything else gets the visual schema.
 */
function degradedForAction(action) {
  return action === "analyze_audio" ? { ...DEGRADED_AUDIO_RESULT } : { ...DEGRADED_RESULT };
}

// ─── Module state ───

/**
 * Pool size (#189): number of concurrent VLM subprocesses. Each worker
 * handles one request at a time — the legacy Python main loop stays
 * unchanged (one in-flight request per process, FIFO fallback safe).
 *
 * Default comes from the engine declaration (#542): how many instances of
 * this engine fit in memory. `VLM_CONCURRENCY` overrides it for experiments —
 * raising it above the declared value is how the GPU gets OOM-killed (two
 * 17GB Qwen instances on a 32GB machine: the second warmup dies and both
 * analyses degrade silently).
 */
const VLM_CONCURRENCY = Math.max(
  1,
  Number(process.env.VLM_CONCURRENCY) || VLM_CONCURRENCY_DECLARED,
);

/**
 * A VLM worker owns one Python subprocess, its own pending map and
 * generation counter. Responses are read from that worker's stdout only,
 * so per-worker pending size is at most 1 and the legacy FIFO fallback
 * (no requestId echo) routes correctly.
 */
function createVlmWorker() {
  return {
    /** @type {import('child_process').ChildProcess | null} */
    proc: null,
    /** @type {boolean|null} — null = unknown, true = available, false = unavailable */
    available: null,
    /** Generation counter, incremented on every respawn of this worker. */
    generation: 0,
    /** Pending Map: requestId -> { resolve, timer, workerGeneration, window } */
    pending: new Map(),
  };
}

/** @type {Array<ReturnType<createVlmWorker>>} */
const vlmWorkers = Array.from({ length: VLM_CONCURRENCY }, createVlmWorker);

/**
 * Request queue: requests waiting to be dispatched to an idle worker.
 * A request is shifted from here, sent to a worker with a requestId,
 * and tracked in that worker's pending map until the response arrives.
 */
let requestQueue = [];

// ─── Internal: subprocess management ───

/**
 * Spawn the Python subprocess for a pool worker.
 * Sets up stdout line reader and exit listener.
 * Returns the process or null on failure.
 */
function spawnPython(worker) {
  if (!existsSync(PYTHON_BIN)) {
    console.warn(`AI analysis layer not available: Python not found at ${PYTHON_BIN}`);
    worker.available = false;
    return null;
  }

  if (!existsSync(PYTHON_SCRIPT)) {
    console.warn(`AI analysis layer not available: Script not found at ${PYTHON_SCRIPT}`);
    worker.available = false;
    return null;
  }

  worker.generation++;
  const myGen = worker.generation;

  const proc = spawn(PYTHON_BIN, [PYTHON_SCRIPT], {
    stdio: ["pipe", "pipe", "pipe"],
    // Offline by default: both VLMs are in the local HF cache; without this
    // every spawn pays a revision check to huggingface.co. HF_HUB_OFFLINE=0
    // opts back in.
    env: { ...process.env, HF_HUB_OFFLINE: process.env.HF_HUB_OFFLINE || "1" },
  });

  // Line buffer for stdout
  let stdoutBuffer = "";
  proc.stdout.on("data", (chunk) => {
    stdoutBuffer += chunk.toString();
    const lines = stdoutBuffer.split("\n");
    stdoutBuffer = lines.pop(); // keep partial line

    for (const line of lines) {
      if (!line.trim()) continue;
      handleResponse(line, worker, myGen);
    }
  });

  // stderr for debugging
  let stderrBuffer = "";
  proc.stderr.on("data", (chunk) => {
    stderrBuffer += chunk.toString();
    const lines = stderrBuffer.split("\n");
    stderrBuffer = lines.pop();
    for (const line of lines) {
      if (line.trim()) {
        console.debug(`[visual-analyzer:py] ${line}`);
      }
    }
  });

  // Handle process exit
  proc.on("exit", (code, signal) => {
    if (worker.proc === proc) {
      worker.proc = null;
      worker.available = null; // reset: next call will retry
    }
    // R1 fix: settle all pending requests from this worker generation
    settlePendingVlm(worker, myGen, { ...DEGRADED_RESULT });
    dispatchQueue();
  });

  // Handle spawn errors
  proc.on("error", (err) => {
    console.warn(`AI analysis layer not available: ${err.message}`);
    if (worker.proc === proc) {
      worker.proc = null;
      worker.available = false;
    }
    settlePendingVlm(worker, myGen, { ...DEGRADED_RESULT });
    dispatchQueue();
  });

  worker.proc = proc;
  // #189: writing to a crashed/killed worker's stdin can emit an async
  // EPIPE 'error' event; without a listener it surfaces as an unhandled
  // error. sendRequest already degrades the request — swallow the event.
  proc.stdin?.on?.("error", () => {});
  worker.available = null; // will be confirmed on first successful response
  return proc;
}

/**
 * Ensure a worker's Python subprocess is running (spawn if needed).
 * Returns true if running, false if unavailable.
 */
function ensureProcess(worker) {
  if (worker.proc && !worker.proc.killed && worker.proc.exitCode === null) {
    return true;
  }

  if (worker.available === false) {
    return false;
  }

  const proc = spawnPython(worker);
  return proc !== null;
}

/**
 * Handle a response line from Python subprocess.
 *
 * Parses JSON response. If response has an error field, resolves with
 * degraded result. Otherwise resolves with the response object (minus
 * the error field, which is removed if null).
 */
function handleResponse(line, worker, workerGen) {
  let response;
  try {
    response = JSON.parse(line);
  } catch {
    // Malformed JSON — settle the only pending request (if any) with degraded
    if (worker.pending.size === 1) {
      const iter = worker.pending.entries().next();
      const [fifoId, entry] = iter.value;
      if (entry.workerGeneration === workerGen) {
        clearTimeout(entry.timer);
        worker.pending.delete(fifoId);
        entry.resolve(degradedForAction(entry.action));
        dispatchQueue();
      }
    }
    return;
  }

  // R1 fix: route by requestId when available, fallback to FIFO for
  // backwards compatibility with older Python that doesn't echo requestId.
  // Per-worker pending size is at most 1 (#189 pool), so the FIFO fallback
  // stays correct: each worker's stdout only carries that worker's response.
  let entry;
  const id = response.requestId;
  if (id && worker.pending.has(id)) {
    entry = worker.pending.get(id);
    // Generation check for explicit requestId routing
    if (entry.workerGeneration !== workerGen) {
      return;
    }
  } else if (!id && worker.pending.size === 1) {
    // FIFO fallback: no requestId in response, take the only pending entry
    // This path is for backwards compatibility. R1's generation isolation
    // still protects against late responses from killed workers because
    // killed workers' stdout no longer emits to this handler.
    const iter = worker.pending.entries().next();
    entry = iter.value[1];
    // Still check generation for safety
    if (entry.workerGeneration !== workerGen) {
      return;
    }
  } else {
    // Unknown requestId or no pending requests — discard stale response
    return;
  }

  clearTimeout(entry.timer);
  // Delete the correct key: explicit requestId if present, else the FIFO key
  if (id) {
    worker.pending.delete(id);
  } else {
    const fifoKey = worker.pending.keys().next().value;
    worker.pending.delete(fifoKey);
  }
  worker.available = true;

  if (response.error) {
    console.warn(`AI analysis error: ${response.error}`);
    const degraded = degradedForAction(entry.action);
    if (entry.window) {
      degraded.window = entry.window;
      degraded.sourceMode = "degraded";
    }
    if (entry.windows) {
      degraded.windows = entry.windows;
      degraded.sourceMode = "degraded";
    }
    entry.resolve(degraded);
  } else {
    // Remove error field (null) and resolve with the rest
    const { error: _error, ...result } = response;
    // Attach window metadata from the request when present
    if (entry.window) {
      result.window = entry.window;
    }
    // #360: multi-window plan echo (segmented analysis)
    if (entry.windows) {
      result.windows = entry.windows;
    }
    entry.resolve(result);
  }

  dispatchQueue();
}

/**
 * Settle all pending VLM requests from a specific worker generation.
 * Each pending Promise resolves with the given degraded result.
 */
function settlePendingVlm(worker, workerGen) {
  for (const [id, entry] of worker.pending) {
    if (entry.workerGeneration === workerGen) {
      clearTimeout(entry.timer);
      worker.pending.delete(id);
      const degraded = degradedForAction(entry.action);
      if (entry.window) {
        degraded.window = entry.window;
        degraded.sourceMode = "degraded";
      }
      if (entry.windows) {
        degraded.windows = entry.windows;
        degraded.sourceMode = "degraded";
      }
      entry.resolve(degraded);
    }
  }
}

/**
 * Reset one VLM worker: kill its process, increment generation,
 * settle all pending from the old generation.
 * R1 fix: called on timeout to prevent late-response mismatch.
 */
function resetVlmWorker(worker) {
  const oldGen = worker.generation;
  if (worker.proc && !worker.proc.killed) {
    try {
      worker.proc.kill("SIGTERM");
    } catch (_e) {
      // ignore
    }
  }
  worker.proc = null;
  // Increment generation so any late response from the killed worker
  // will be discarded by handleResponse (generation mismatch)
  worker.generation++;
  // Settle all pending from the old generation with degraded result
  settlePendingVlm(worker, oldGen);
}

/**
 * Dispatch queued requests to idle workers (#189 pool).
 * Each worker holds at most one in-flight request; when several workers
 * are idle, the queue is drained across them until it is empty or every
 * worker is busy/unavailable.
 */
function dispatchQueue() {
  if (requestQueue.length === 0) return;

  for (const worker of vlmWorkers) {
    if (requestQueue.length === 0) break;
    if (worker.pending.size > 0) continue; // busy

    if (!ensureProcess(worker)) continue; // try another worker

    sendRequest(worker, requestQueue.shift());
  }

  // Every worker is busy or unavailable — flush the queue with degraded
  // results so callers never hang (legacy behavior).
  if (requestQueue.length > 0) {
    const anyUsable = vlmWorkers.some(
      (w) => w.available !== false || (w.proc && !w.proc.killed && w.proc.exitCode === null),
    );
    if (!anyUsable) {
      while (requestQueue.length > 0) {
        const req = requestQueue.shift();
        req.resolve(degradedForAction(req.action));
      }
    }
  }
}

/**
 * Send one request to a worker and track it in that worker's pending map.
 */
function sendRequest(worker, request) {
  const requestId = randomUUID();
  const myGen = worker.generation;

  const jsonStr = JSON.stringify({
    requestId,
    action: request.action,
    path: request.path,
    ...(request.window ? { window: request.window } : {}),
    // #360: multi-window plan (segmented analysis) — Python loops + merges
    ...(request.windows ? { windows: request.windows } : {}),
    ...(request.claim ? { claim: request.claim } : {}),
    ...(request.cropFocus ? { cropFocus: request.cropFocus } : {}),
    // A1 (#542 L3): the ASR transcript, injected into the prompt before the
    // task by the Python side. Absent = no transcript block (current behavior).
    ...(request.transcript ? { transcript: request.transcript } : {}),
    // #294: second-pass subject-match prompt — absent = normal semantics.
    ...(request.relevanceCheck ? { relevanceCheck: true } : {}),
    // #1206: hook payoff prompt — {promise}, action-level verdict.
    ...(request.hookCheck ? { hookCheck: request.hookCheck } : {}),
    // #391: frame-selection params — pass-through only; absent = current
    // behavior (uniform / 16 frames / 2.0 fps on the Python side)
    ...(request.frameStrategy ? { frameStrategy: request.frameStrategy } : {}),
    ...(request.maxFrames != null ? { maxFrames: request.maxFrames } : {}),
    ...(request.sampleFps != null ? { sampleFps: request.sampleFps } : {}),
  });

  try {
    worker.proc.stdin.write(jsonStr + "\n");
  } catch (_err) {
    request.resolve(degradedForAction(request.action));
    dispatchQueue();
    return;
  }

  // Timeout safety — R1 fix: kill worker on timeout, don't reuse it
  const timer = setTimeout(() => {
    if (worker.pending.has(requestId)) {
      worker.pending.delete(requestId);
      request.resolve(degradedForAction(request.action));
      // Kill the worker and increment generation to isolate late responses
      resetVlmWorker(worker);
      dispatchQueue();
    }
  }, RESPONSE_TIMEOUT_MS);

  worker.pending.set(requestId, {
    resolve: request.resolve,
    reject: request.reject,
    action: request.action,
    path: request.path,
    window: request.window,
    windows: request.windows,
    timer,
    workerGeneration: myGen,
  });
}

// ─── Public API ───

/**
 * Number of concurrent VLM workers in the pool (#189).
 * Callers (e.g. asset-sourcer Phase 3a) use this to match their own
 * request concurrency to the pool size.
 */
export function getVlmConcurrency() {
  return VLM_CONCURRENCY;
}

/**
 * The VLM model id declared by the single source of truth (vlm-model.json,
 * #351). Used as cache-key material by wrappers around analyzeAssetSemantics
 * (#198) — it can never drift from the model vlm_analyzer.py actually loads,
 * because both sides read the same file. A function (not a re-exported const)
 * so test doubles can stub it.
 */
export function getVlmModelId() {
  return VLM_MODEL_ID;
}

/**
 * Video-input capability of the configured engine (#542 L1): "native" (the
 * engine consumes the video file) or "frames" (callers extract stills). A
 * function (not a re-exported const) so test doubles can stub it, same as
 * getVlmModelId.
 */
export function getVlmVideoInput() {
  return VLM_VIDEO_INPUT;
}

/**
 * Analyze an asset (image or video) using the VLM in a single call.
 *
 * Sends an `analyze_semantics` action to the Python subprocess. The VLM
 * examines the asset and returns a structured object with:
 * - description (string)
 * - subjects (string[])
 * - contentKind (string)
 * - fit ("cover" | "contain" | null) — images only, null for videos
 * - criticalEdgeText (string | null) — images only
 * - subjectMatchReason (string | null) — #294 subject check only (its `## Reason`)
 * - window ({ startMs, endMs, sampleFps } | undefined) — videos only, when opts provided
 * - windows ({ startMs, endMs, sampleFps }[] | undefined) — videos only,
 *   #360 segmented analysis: Python analyzes each window and merges into a
 *   single contract-shaped (nine-key) result
 * - sourceMode ("native" | "frames" | "degraded" | undefined) — videos only;
 *   "native" = the engine consumed the video file itself, "frames" = ffmpeg
 *   stills (a windowed request or a frames-mode engine)
 * - transcriptChars (int | undefined) — videos only; the chars of the A1
 *   transcript (#542) that actually reached the prompt
 * - relevance (int 0-100 | null) / relevanceReason — claim mode only
 * - payoff ("pass" | "partial" | "absent" | null) / payoffReason — #1206 hook
 *   payoff mode only (`opts.hookCheck`)
 * - subjectMatch ("match" | "no_match" | null) — only when
 *   `opts.relevanceCheck` is true (#294 second pass)
 *
 * On any failure (VLM unavailable, parse error, timeout), resolves with
 * a degraded result where all fields are empty/null.
 *
 * @param {string} assetPath - Absolute path to the image/video file.
 * @param {{startMs?: number, endMs?: number, sampleFps?: number, windows?: {startMs: number, endMs: number, sampleFps: number}[], claim?: {voiceover: string, assetNeed: string}, cropFocus?: {x: number, y: number}, transcript?: string, relevanceCheck?: boolean, hookCheck?: {promise: string}, frameStrategy?: "uniform"|"scene", maxFrames?: number}} [opts] - Optional time window or multi-window plan (video only), scene claim (relevance judging), crop hint (images only), ASR transcript (#542, video only), second-pass subject check (#294), hook payoff check (#1206), and frame-selection params (#391, pass-through; absent = current behavior)
 * @returns {Promise<{description: string, subjects: string[], contentKind: string|null,
 *   fit: string|null, criticalEdgeText: string|null, subjectMatchReason: string|null,
 *   window?: {startMs: number, endMs: number, sampleFps: number},
 *   windows?: {startMs: number, endMs: number, sampleFps: number}[],
 *   sourceMode?: string, transcriptChars?: number}>}
 */
export function analyzeAssetSemantics(assetPath, opts) {
  // Single flattened window — only sent when the caller actually passes a
  // time range (partial opts like {startMs} alone still count).
  const window =
    opts && (opts.startMs != null || opts.endMs != null || opts.sampleFps != null)
      ? {
          startMs: opts.startMs,
          endMs: opts.endMs,
          sampleFps: opts.sampleFps,
        }
      : undefined;
  // #360: multi-window plan (segmented analysis) — Python loops per window
  // and merges; single-window tiers keep the flattened `window` above.
  const windows = opts?.windows || undefined;
  // Scene claim ({voiceover, assetNeed}) — routes through to the Python
  // prompt builder; absent claim keeps the legacy prompt untouched.
  const claim = opts?.claim || undefined;
  // Crop hint ({x, y} normalized [0, 1], #198) — anchors the Python crop
  // simulation so the VLM judges the framing the viewer will actually see.
  // Absent hint keeps the historical center crop.
  const cropFocus = opts?.cropFocus || undefined;
  // A1 transcript (#542 L3): the ASR text for a video asset, injected into the
  // prompt ahead of the task. Blank/absent → omitted (no empty block).
  const transcript =
    typeof opts?.transcript === "string" && opts.transcript.trim() ? opts.transcript : undefined;
  // Frame-selection params (#391) — pass-through only, absent = current
  // behavior. frameStrategy: "uniform" (default) | "scene"; maxFrames: frame
  // cap (default 16); sampleFps: uniform decode fps (default 2.0).
  // NOTE: a flattened window also consumes opts.sampleFps (per-window decode
  // rate); top-level sampleFps matters for full-video uniform sampling —
  // Python ignores it on the windowed path.
  const frameStrategy = opts?.frameStrategy || undefined;
  const maxFrames = opts?.maxFrames ?? undefined;
  const sampleFps = opts?.sampleFps ?? undefined;
  // #294 second pass: swap the semantics prompt for the subject-match prompt.
  // The response then carries `subjectMatch` ("match" | "no_match" | null)
  // instead of Description/Subjects/Fit; callers only read that field.
  const relevanceCheck = opts?.relevanceCheck === true;
  // #1206 hook payoff: {promise} swaps in the action-level prompt and the
  // response carries payoff / payoffReason instead of Description/Subjects.
  const hookCheck = opts?.hookCheck || undefined;

  return new Promise((resolve, reject) => {
    requestQueue.push({
      resolve,
      reject,
      action: "analyze_semantics",
      path: assetPath,
      window,
      windows,
      claim,
      cropFocus,
      transcript,
      relevanceCheck,
      hookCheck,
      frameStrategy,
      maxFrames,
      sampleFps,
    });
    dispatchQueue();
  });
}

/**
 * Analyze an audio asset using the VLM's audio tower (#361).
 *
 * Sends an `analyze_audio` action to the Python subprocess. Only the minicpm
 * engine (MiniCPM-o 4.5) carries an audio tower; on any other engine the
 * Python side degrades with an explicit error. Returns a structured object:
 * - transcription (string | null)
 * - language (string | null)
 * - emotion (string | null)
 * - tone (string | null)
 * - speakingStyle (string | null)
 *
 * On any failure (VLM unavailable, parse error, timeout, non-audio engine),
 * resolves with a degraded result where all fields are null.
 *
 * @param {string} assetPath - Absolute path to the audio file.
 * @returns {Promise<{transcription: string|null, language: string|null,
 *   emotion: string|null, tone: string|null, speakingStyle: string|null}>}
 */
export function analyzeAssetAudio(assetPath) {
  return new Promise((resolve, reject) => {
    requestQueue.push({
      resolve,
      reject,
      action: "analyze_audio",
      path: assetPath,
    });
    dispatchQueue();
  });
}

/**
 * Close all analyzer subprocesses in the pool (#189).
 * Sends an exit command to each, then kills them.
 * Also closes the focus detector subprocess if running.
 *
 * @returns {Promise<void>}
 */
export function closeVisualAnalyzer() {
  return new Promise((resolve) => {
    // Close focus detector and e2v first (lightweight, fast to exit)
    Promise.all([closeFocusDetector(), closeE2V()]).then(() => {
      const liveWorkers = vlmWorkers.filter(
        (w) => w.proc && !w.proc.killed && w.proc.exitCode === null,
      );
      if (liveWorkers.length === 0) {
        resolve();
        return;
      }

      for (const worker of liveWorkers) {
        try {
          worker.proc.stdin.write(JSON.stringify({ action: "exit" }) + "\n");
        } catch (_e) {
          // ignore
        }
      }

      setTimeout(() => {
        for (const worker of vlmWorkers) {
          if (worker.proc && !worker.proc.killed) {
            try {
              worker.proc.kill("SIGTERM");
            } catch (_e) {
              // ignore
            }
          }
          worker.proc = null;
          // R1 fix: settle all pending VLM requests per worker
          for (const [id, entry] of worker.pending) {
            clearTimeout(entry.timer);
            entry.resolve(degradedForAction(entry.action));
          }
          worker.pending.clear();
        }
        requestQueue.length = 0;
        resolve();
      }, 100);
    });
  });
}

// ═══════════════════════════════════════════════════════════════
// ─── Focus Detector Subsystem (OpenCV) ──────────────────────
// ═══════════════════════════════════════════════════════════════

/**
 * Schema-complete degraded result for focus detection failures.
 * Used for timeout, worker reset, and protocol errors.
 */
function _focusDegraded(errorCode) {
  return {
    status: "degraded",
    errorCode,
    frame: null,
    protectedRegions: [],
    saliency: { available: false, dispersion: 0.0, centroid: [0.5, 0.5] },
  };
}

/** @type {import('child_process').ChildProcess | null} */
let focusProc = null;

/** @type {boolean} */
let focusAvailable = null;

/**
 * pending Map: requestId -> { resolve, timer, workerGeneration }
 * Each analyze request gets a unique requestId. Response is matched by requestId.
 */
/** @type {Map<string, {resolve: Function, timer: ReturnType<typeof setTimeout>, workerGeneration: number}>} */
const focusPending = new Map();

/**
 * Worker generation counter. Incremented on every respawn.
 * Old worker responses are discarded if generation doesn't match.
 */
let focusWorkerGeneration = 0;

/**
 * Spawn the focus detector Python subprocess.
 * Returns the process or null on failure.
 */
function spawnFocusDetector() {
  if (!existsSync(FOCUS_PYTHON_BIN)) {
    console.warn(`Focus detector not available: Python not found at ${FOCUS_PYTHON_BIN}`);
    focusAvailable = false;
    return null;
  }

  if (!existsSync(FOCUS_SCRIPT)) {
    console.warn(`Focus detector not available: Script not found at ${FOCUS_SCRIPT}`);
    focusAvailable = false;
    return null;
  }

  focusWorkerGeneration++;
  const myGen = focusWorkerGeneration;

  const proc = spawn(FOCUS_PYTHON_BIN, [FOCUS_SCRIPT], {
    stdio: ["pipe", "pipe", "pipe"],
    env: { ...process.env },
  });

  // Line buffer for stdout
  let stdoutBuffer = "";
  proc.stdout.on("data", (chunk) => {
    stdoutBuffer += chunk.toString();
    const lines = stdoutBuffer.split("\n");
    stdoutBuffer = lines.pop(); // keep partial line

    for (const line of lines) {
      if (!line.trim()) continue;
      handleFocusResponse(line, myGen);
    }
  });

  // stderr for debugging
  let stderrBuffer = "";
  proc.stderr.on("data", (chunk) => {
    stderrBuffer += chunk.toString();
    const lines = stderrBuffer.split("\n");
    stderrBuffer = lines.pop();
    for (const line of lines) {
      if (line.trim()) {
        console.debug(`[focus-detector:py] ${line}`);
      }
    }
  });

  // Handle process exit — settle all pending from this generation
  proc.on("exit", (code, signal) => {
    if (focusProc === proc) {
      focusProc = null;
      focusAvailable = null; // reset: next call will retry
    }
    // Settle all pending requests from this worker generation
    settlePendingFocus(myGen, "focus_worker_reset");
  });

  // Handle spawn errors
  proc.on("error", (err) => {
    console.warn(`Focus detector not available: ${err.message}`);
    if (focusProc === proc) {
      focusProc = null;
      focusAvailable = false;
    }
    settlePendingFocus(myGen, "focus_worker_reset");
  });

  focusProc = proc;
  focusAvailable = null; // will be confirmed on first successful response
  return proc;
}

/**
 * Ensure the focus detector subprocess is running (spawn if needed).
 * Returns true if running, false if unavailable.
 */
function ensureFocusProcess() {
  if (focusProc && !focusProc.killed && focusProc.exitCode === null) {
    return true;
  }

  if (focusAvailable === false) {
    return false;
  }

  const proc = spawnFocusDetector();
  return proc !== null;
}

/**
 * Handle a response line from the focus detector subprocess.
 * Matches by requestId. Discards responses from old worker generations.
 */
function handleFocusResponse(line, workerGen) {
  let response;
  try {
    response = JSON.parse(line);
  } catch {
    // Non-JSON stdout — discard
    return;
  }

  const id = response.requestId;
  if (!id || !focusPending.has(id)) {
    // Unknown requestId or already settled — discard stale response
    return;
  }

  const entry = focusPending.get(id);
  if (entry.workerGeneration !== workerGen) {
    // Response from old worker generation — discard
    return;
  }

  clearTimeout(entry.timer);
  focusPending.delete(id);
  focusAvailable = true;

  const result = response.result || _focusDegraded("focus_protocol_error");
  entry.resolve(result);
}

/**
 * Settle all pending focus requests from a specific worker generation.
 * Each pending Promise resolves with the given errorCode degraded result.
 */
function settlePendingFocus(workerGen, errorCode) {
  for (const [id, entry] of focusPending) {
    if (entry.workerGeneration === workerGen) {
      clearTimeout(entry.timer);
      focusPending.delete(id);
      entry.resolve(_focusDegraded(errorCode));
    }
  }
}

/**
 * Settle ALL pending focus requests regardless of generation.
 * Used by closeFocusDetector().
 */
function settleAllPendingFocus(errorCode) {
  for (const [id, entry] of focusPending) {
    clearTimeout(entry.timer);
    focusPending.delete(id);
    entry.resolve(_focusDegraded(errorCode));
  }
}

/**
 * Detect focus regions and protected areas in an image.
 * Uses OpenCV Saliency + Face Detection (lightweight subprocess).
 * Independent from VLM — does NOT load the ~2GB 2B-4bit model.
 *
 * NEVER rejects. On failure, returns a schema-complete empty result
 * with status="degraded" or "unsupported".
 *
 * status ∈ {"ok", "partial", "low_information", "degraded", "unsupported"}
 * errorCode ∈ {null, "opencv_not_available", "pillow_not_available",
 *   "numpy_not_available", "focus_dependency_not_available",
 *   "classifier_load_failed", "cannot_read_image",
 *   "saliency_compute_failed", "focus_timeout",
 *   "focus_worker_reset", "focus_protocol_error",
 *   "focus_internal_error",
 *   "video_not_supported", "unsupported_media_type"}
 *
 * Phase 1a: only supports static images. Video files return
 * status="unsupported" without calling cv2.imread().
 *
 * @param {string} assetPath - Absolute path to image file.
 * @returns {Promise<{status: string, errorCode: string|null, frame: Object|null,
 *   protectedRegions: Array, saliency: Object}>}
 */
export function detectFocus(assetPath) {
  return new Promise((resolve) => {
    if (!ensureFocusProcess()) {
      resolve(_focusDegraded("focus_dependency_not_available"));
      return;
    }

    const requestId = randomUUID();
    const myGen = focusWorkerGeneration;

    // Timeout safety — R3 fix: kill worker on timeout, don't reuse stuck worker
    const timer = setTimeout(() => {
      if (focusPending.has(requestId)) {
        focusPending.delete(requestId);
        resolve(_focusDegraded("focus_timeout"));
        // R3 fix: kill the stuck worker and settle all pending from this generation
        if (focusProc && !focusProc.killed) {
          try {
            focusProc.kill("SIGTERM");
          } catch (_e) {
            // ignore
          }
        }
        focusProc = null;
        focusWorkerGeneration++;
        settlePendingFocus(myGen, "focus_worker_reset");
      }
    }, FOCUS_RESPONSE_TIMEOUT_MS);

    focusPending.set(requestId, { resolve, timer, workerGeneration: myGen });

    const jsonStr = JSON.stringify({
      requestId,
      action: "analyze",
      path: assetPath,
    });

    try {
      focusProc.stdin.write(jsonStr + "\n");
    } catch (_err) {
      // Pipe write failed — settle this request
      if (focusPending.has(requestId)) {
        clearTimeout(timer);
        focusPending.delete(requestId);
        resolve(_focusDegraded("focus_worker_reset"));
      }
    }
  });
}

/**
 * Close the focus detector subprocess.
 * Does NOT close the VLM subprocess.
 * Idempotent — multiple calls don't throw.
 *
 * @returns {Promise<void>}
 */
export function closeFocusDetector() {
  return new Promise((resolve) => {
    // Settle all pending requests first
    settleAllPendingFocus("focus_worker_reset");

    if (!focusProc) {
      resolve();
      return;
    }

    try {
      focusProc.stdin.write(JSON.stringify({ action: "exit" }) + "\n");
    } catch (_e) {
      // ignore
    }

    setTimeout(() => {
      if (focusProc && !focusProc.killed) {
        try {
          focusProc.kill("SIGTERM");
        } catch (_e) {
          // ignore
        }
      }
      focusProc = null;
      focusAvailable = null;
      resolve();
    }, 100);
  });
}

// ═══════════════════════════════════════════════════════════════
// ─── Emotion2vec+ Subsystem (9-class emotion recognition) ────
// ═══════════════════════════════════════════════════════════════

/**
 * emotion2vec+ subprocess (#361). Runs in ~/.video-tts-env (funasr 1.4.14),
 * separate from the VLM pool (which runs in ~/.venvs/mlx-vlm). Provides
 * 9-class utterance-level emotion recognition as the auxiliary signal for
 * audio emotion fusion.
 *
 * Known bias: shock → fearful (documented in #361 票评 2026-09-25).
 * Callers consuming the `auxiliary` field should treat "恐惧/fearful" with
 * caution when the audio context suggests surprise/shock.
 */

const DEGRADED_E2V_RESULT = Object.freeze({
  labels: [],
  scores: [],
  topLabel: null,
  topScore: null,
});

/** @type {import('child_process').ChildProcess | null} */
let e2vProc = null;
let e2vAvailable = null;
let e2vGeneration = 0;
/** @type {Map<string, {resolve: Function, timer: ReturnType<typeof setTimeout>, workerGeneration: number}>} */
const e2vPending = new Map();

function spawnE2V() {
  if (!existsSync(E2V_PYTHON_BIN)) {
    console.warn(`emotion2vec not available: Python not found at ${E2V_PYTHON_BIN}`);
    e2vAvailable = false;
    return null;
  }
  if (!existsSync(E2V_SCRIPT)) {
    console.warn(`emotion2vec not available: Script not found at ${E2V_SCRIPT}`);
    e2vAvailable = false;
    return null;
  }

  e2vGeneration++;
  const myGen = e2vGeneration;

  const proc = spawn(E2V_PYTHON_BIN, [E2V_SCRIPT], {
    stdio: ["pipe", "pipe", "pipe"],
    env: { ...process.env },
  });

  let stdoutBuffer = "";
  proc.stdout.on("data", (chunk) => {
    stdoutBuffer += chunk.toString();
    const lines = stdoutBuffer.split("\n");
    stdoutBuffer = lines.pop();
    for (const line of lines) {
      if (!line.trim()) continue;
      handleE2VResponse(line, myGen);
    }
  });

  let stderrBuffer = "";
  proc.stderr.on("data", (chunk) => {
    stderrBuffer += chunk.toString();
    const lines = stderrBuffer.split("\n");
    stderrBuffer = lines.pop();
    for (const line of lines) {
      if (line.trim()) {
        console.debug(`[emotion2vec:py] ${line}`);
      }
    }
  });

  proc.on("exit", () => {
    if (e2vProc === proc) {
      e2vProc = null;
      e2vAvailable = null;
    }
    settlePendingE2V(myGen);
  });

  proc.on("error", (err) => {
    console.warn(`emotion2vec not available: ${err.message}`);
    if (e2vProc === proc) {
      e2vProc = null;
      e2vAvailable = false;
    }
    settlePendingE2V(myGen);
  });

  e2vProc = proc;
  e2vAvailable = null;
  return proc;
}

function ensureE2VProcess() {
  if (e2vProc && !e2vProc.killed && e2vProc.exitCode === null) return true;
  if (e2vAvailable === false) return false;
  return spawnE2V() !== null;
}

function handleE2VResponse(line, workerGen) {
  let response;
  try {
    response = JSON.parse(line);
  } catch {
    return;
  }

  const id = response.requestId;
  if (!id || !e2vPending.has(id)) return;

  const entry = e2vPending.get(id);
  if (entry.workerGeneration !== workerGen) return;

  clearTimeout(entry.timer);
  e2vPending.delete(id);
  e2vAvailable = true;

  if (response.error) {
    console.warn(`emotion2vec error: ${response.error}`);
    entry.resolve({ ...DEGRADED_E2V_RESULT });
  } else {
    const { error: _error, requestId: _rid, ...result } = response;
    entry.resolve(result);
  }
}

function settlePendingE2V(workerGen) {
  for (const [id, entry] of e2vPending) {
    if (entry.workerGeneration === workerGen) {
      clearTimeout(entry.timer);
      e2vPending.delete(id);
      entry.resolve({ ...DEGRADED_E2V_RESULT });
    }
  }
}

function settleAllPendingE2V() {
  for (const [id, entry] of e2vPending) {
    clearTimeout(entry.timer);
    e2vPending.delete(id);
    entry.resolve({ ...DEGRADED_E2V_RESULT });
  }
}

/**
 * Analyze audio emotion using emotion2vec+ (9-class, utterance-level).
 *
 * Returns { labels, scores, topLabel, topScore } on success, or a degraded
 * result (all null/empty) on any failure. NEVER rejects.
 *
 * @param {string} assetPath - Absolute path to the audio file.
 * @returns {Promise<{labels: string[], scores: number[], topLabel: string|null, topScore: number|null}>}
 */
export function analyzeAssetEmotion(assetPath) {
  return new Promise((resolve) => {
    if (!ensureE2VProcess()) {
      resolve({ ...DEGRADED_E2V_RESULT });
      return;
    }

    const requestId = randomUUID();
    const myGen = e2vGeneration;

    const timer = setTimeout(() => {
      if (e2vPending.has(requestId)) {
        e2vPending.delete(requestId);
        resolve({ ...DEGRADED_E2V_RESULT });
        if (e2vProc && !e2vProc.killed) {
          try {
            e2vProc.kill("SIGTERM");
          } catch (_e) {
            // ignore
          }
        }
        e2vProc = null;
        e2vGeneration++;
        settlePendingE2V(myGen);
      }
    }, E2V_RESPONSE_TIMEOUT_MS);

    e2vPending.set(requestId, { resolve, timer, workerGeneration: myGen });

    const jsonStr = JSON.stringify({ requestId, action: "analyze_emotion", path: assetPath });

    try {
      e2vProc.stdin.write(jsonStr + "\n");
    } catch (_err) {
      if (e2vPending.has(requestId)) {
        clearTimeout(timer);
        e2vPending.delete(requestId);
        resolve({ ...DEGRADED_E2V_RESULT });
      }
    }
  });
}

/**
 * Fuse MiniCPM-o coarse emotion (primary) with emotion2vec+ fine-grained
 * emotion (auxiliary) into a three-field result (#361).
 *
 * The fusion does NOT merge into a single label — both signals are preserved
 * so downstream consumers can apply their own conflict resolution.
 *
 * Agreement heuristic:
 * - "agree" — the e2v top label's English part matches the primary emotion
 * - "disagree" — they point to different emotions
 * - "unknown" — either signal is missing/degraded
 *
 * Known bias: e2v tends to classify shock as 恐惧/fearful (#361 票评).
 * This is not corrected here — the raw signals are passed through and the
 * bias is documented for downstream consumers.
 *
 * @param {string|null} primary - MiniCPM-o emotion (free-form text, e.g. "neutral")
 * @param {{topLabel: string|null, topScore: number|null}} auxiliary - e2v result
 * @returns {{primary: string|null, auxiliary: {label: string|null, score: number|null}, agreement: "agree"|"disagree"|"unknown"}}
 */
export function fuseAudioEmotion(primary, auxiliary) {
  const auxLabel = auxiliary?.topLabel ?? null;
  const auxScore = auxiliary?.topScore ?? null;

  if (!primary || !auxLabel) {
    return {
      primary: primary ?? null,
      auxiliary: { label: auxLabel, score: auxScore },
      agreement: "unknown",
    };
  }

  // Extract English part from e2v label (e.g. "中立/neutral" → "neutral")
  const auxEnglish = auxLabel.includes("/") ? auxLabel.split("/").pop() : auxLabel;

  // Case-insensitive keyword match: primary emotion contains the e2v English label
  const primaryLower = primary.toLowerCase();
  const auxLower = auxEnglish.toLowerCase();
  const agreement =
    primaryLower.includes(auxLower) || auxLower.includes(primaryLower) ? "agree" : "disagree";

  return {
    primary,
    auxiliary: { label: auxLabel, score: auxScore },
    agreement,
  };
}

function closeE2V() {
  return new Promise((resolve) => {
    settleAllPendingE2V();
    if (!e2vProc) {
      resolve();
      return;
    }
    try {
      e2vProc.stdin.write(JSON.stringify({ action: "exit" }) + "\n");
    } catch (_e) {
      // ignore
    }
    setTimeout(() => {
      if (e2vProc && !e2vProc.killed) {
        try {
          e2vProc.kill("SIGTERM");
        } catch (_e) {
          // ignore
        }
      }
      e2vProc = null;
      e2vAvailable = null;
      resolve();
    }, 100);
  });
}

// ─── Cleanup on process exit ───
// Guard against duplicate listener registration: vitest may import this module
// multiple times across test files, each adding a new 'exit' listener and
// triggering MaxListenersExceededWarning. Only register once per process.

const _exitHandlerRegistered = Symbol.for("visualAnalyzerExitHandler");

if (!process[_exitHandlerRegistered]) {
  process[_exitHandlerRegistered] = true;
  process.on("exit", () => {
    for (const worker of vlmWorkers) {
      if (worker.proc && !worker.proc.killed) {
        try {
          worker.proc.kill("SIGTERM");
        } catch (_e) {
          // ignore
        }
      }
    }
    if (focusProc && !focusProc.killed) {
      try {
        focusProc.kill("SIGTERM");
      } catch (_e) {
        // ignore
      }
    }
    if (e2vProc && !e2vProc.killed) {
      try {
        e2vProc.kill("SIGTERM");
      } catch (_e) {
        // ignore
      }
    }
  });
}
