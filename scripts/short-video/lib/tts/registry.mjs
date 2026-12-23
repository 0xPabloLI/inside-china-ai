/**
 * TTS engine registry — selection + delegation.
 *
 * selectEngine() tries engines in priority order (or respects TTS_ENGINE
 * env override). generateTTS() delegates to the selected engine and runs
 * subtitle alignment afterwards.
 *
 * Engine priority:
 *   1. CosyVoice3-Kaggle-CUDA (DEFAULT — P100 GPU, full emotion fidelity, Apache-2.0, ~8-10min/batch)
 *   2. CosyVoice3-Modal-CUDA (PAID FALLBACK — A100 GPU, same CUDA emotion as Kaggle, ~$0.20-0.50/batch, used when Kaggle quota exhausted)
 *   3. CosyVoice3-MLX (LOCAL FALLBACK — emotion regression vs CUDA, but fast RTF 0.64-0.87x)
 *   4. F5-TTS-MLX (BACKUP — good rhythm, natural pacing, internal duration control, CC-BY-NC)
 *
 * Manual opt-in only — NOT part of automatic fallback (user rule 2026-09-10):
 * these engines never run unless TTS_ENGINE explicitly names them:
 *   5. edge-tts (Microsoft neural TTS, no cloning)
 *   6. macOS `say` (last resort, no cloning)
 *
 * Why CUDA engines first: MPS/MLX emotion regression verified 2026-09-08 —
 * CoreML EP + float32 patches + MPS fallback did NOT close the emotion gap vs
 * CUDA. Kaggle P100 CUDA matches A100 emotion baseline exactly. Modal A100 is
 * the same CUDA EP — used when Kaggle's 30h/week quota runs out (Modal ~$30/mo).
 *
 * Why no Ascend NPU engine: the AtomGit NPU adapter produced the same
 * "slightly flat" emotion grade as MLX (ADR-0019 listening verification) while
 * being strictly worse on everything else — it needed a live session-scoped
 * Jupyter endpoint (COSYVOICE3_NPU_JUPYTER_URL/_TOKEN) and ran at RTF ~2.2x
 * against MLX's local 0.64-0.87x. A remote engine that is neither better nor
 * faster than the local one earns no slot in the chain.
 *
 * All local models run at MAX EFFORT by default (see docs/video-production-runbook.md).
 * Unified venv: ~/.video-tts-env (Python 3.12) — CosyVoice3 + F5 + whisperx all in one.
 */

import { join, basename, extname } from "path";
import { containedPath } from "../path-safety.mjs";
import { UNKNOWN } from "./ledger.mjs";
import { createRegenStaging, acceptRegenTake, cleanupRegenStaging } from "./staging.mjs";
import { hasAudioBytes } from "./audio-file.mjs";
import {
  auditionExistingTakes,
  buildTakeClones,
  isHookScene,
  measureTakeAcoustics,
  resolveHookAuditionConfig,
} from "../audio/take-audition.mjs";
import { createCosyVoice3KaggleCudaEngine } from "./cosyvoice3-kaggle-cuda.mjs";
import { createCosyVoice3ColabCudaEngine } from "./cosyvoice3-colab-cuda.mjs";
import { createCosyVoice3ModalCudaEngine } from "./cosyvoice3-modal-cuda.mjs";
import { createCosyVoice3HFZeroGPUEngine } from "./cosyvoice3-hf-zerogpu.mjs";
import { createCosyVoice3MLXEngine } from "./cosyvoice3-mlx.mjs";
import { createF5MLXEngine } from "./f5-mlx.mjs";

import { createEdgeTTSEngine } from "./edge-tts.mjs";
import { createSayEngine } from "./say.mjs";
import { runForcedAlignment, getAtempo } from "./post-process.mjs";
import {
  planTtsScenes,
  writeSceneMeta,
  writeCandidateSceneMeta,
  refreshApprovedSceneMeta,
  refreshCandidateSceneMeta,
  sceneCacheKey,
  ttsCacheEnabled,
} from "./cache.mjs";
// #953: state the spend before the batch — the plan was always computed here,
// but only its aggregate was printed, and the cost never appeared before the
// push. Same formatter as `main --tts-plan` / `verify-video --pre`.
import { buildTtsPlan, formatPendingGenerationLog } from "./plan-report.mjs";
import { planCachedPacing } from "./pacing-plan.mjs";
import {
  FAILURE_CLASS,
  partitionGateFailures,
  infraBlockError,
  markFailClosed,
  qualityGateSkipped,
} from "./failure-class.mjs";
import {
  HOOK_MIN_SPEED,
  MAX_TTS_SPEED,
  WPM_HARD_CEILING,
  WPM_COMPENSATE_BELOW,
  WPM_TARGET,
  resolveSceneSpeed,
} from "./pacing.mjs";
import { DEFAULT_SILENCE_FLOOR_MS } from "./silence-trim.mjs";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, copyFileSync } from "fs";

/**
 * #1514: substep metering for `step-1-tts`.
 *
 * The outer span (main.mjs → prof) says a cold run's TTS took ~1000 s; this
 * registry splits that span into plan / engine / post-process / verify /
 * align / write so the next optimization has evidence instead of a residual.
 * Everything here is inert without a profiler (tests, `--tts-plan`, direct
 * API callers): no new I/O, no new artifacts, no behaviour change.
 *
 * The spans are non-overlapping by construction so their sum can be compared
 * with the outer span (acceptance ≤5%). Two of them are derived, and their
 * `meta` says so rather than pretending they were measured directly:
 *   - `tts-engine` = wall around `engine.generate` MINUS the post-process
 *     segment the engine reports back (`tts-loudness`);
 *   - `tts-verify` = wall of the gate/pacing block MINUS the cache settle it
 *     contains (`tts-write`).
 */
function nowMs() {
  return performance.now();
}

/** `#1514` profiler seam: `record(name, durationMs, meta)` (see pipeline-profile). */
function recordSpan(prof, name, durationMs, meta = {}) {
  if (!prof || typeof prof.record !== "function") return;
  prof.record(name, Math.max(0, Math.round(durationMs)), meta);
}

/**
 * Read the Kaggle poll meter (`audio/.kaggle-kernel/poll-status.json`), the
 * same file `#1512` used for the queue/kernel split. Absent for local engines
 * and for cache hits — a null answer is not an error.
 *
 * A pack directory outlives its runs, so the file can be a leftover from an
 * earlier run (often a different kernel): the live batch path skips the poll
 * entirely and never overwrites it. Trust it only when it names this run's
 * kernel and was written after this run started; otherwise the ledger must say
 * `unknown` instead of copying a stale number (#1566 smoke follow-up).
 *
 * @param {string} outputDir
 * @param {{kernelId: string|null, sinceMs: number}} expected
 */
function readKagglePollMeter(outputDir, { kernelId, sinceMs }) {
  try {
    const statusPath = containedPath(outputDir, ".kaggle-kernel", "poll-status.json");
    if (!existsSync(statusPath)) return null;
    const status = JSON.parse(readFileSync(statusPath, "utf8"));
    if (kernelId && status.kernelId !== kernelId) return null;
    if (Number.isFinite(sinceMs)) {
      const updatedMs = Date.parse(status.updatedAt);
      if (!Number.isFinite(updatedMs) || updatedMs < sinceMs) return null;
    }
    const num = (v) => (Number.isFinite(v) ? v : null);
    return { queuedMs: num(status.queuedMs), kernelMs: num(status.runningMs) };
  } catch {
    return null;
  }
}

/**
 * Engine factory map. Keys are both the canonical name and TTS_ENGINE aliases.
 * @type {Record<string, () => Promise<TTSEngine|null>>}
 */
const ENGINE_FACTORIES = {
  "cosyvoice3-kaggle-cuda": createCosyVoice3KaggleCudaEngine,
  "cosyvoice3-cuda": createCosyVoice3KaggleCudaEngine,
  "cosyvoice3-colab-cuda": createCosyVoice3ColabCudaEngine,
  "cosyvoice3-hf-zerogpu": createCosyVoice3HFZeroGPUEngine,
  "cosyvoice3-modal-cuda": createCosyVoice3ModalCudaEngine,
  "cosyvoice3-mlx": createCosyVoice3MLXEngine,
  cosyvoice3: createCosyVoice3MLXEngine,
  cv3: createCosyVoice3MLXEngine,
  "f5-mlx": createF5MLXEngine,
  f5: createF5MLXEngine,

  "edge-tts": createEdgeTTSEngine,
  say: createSayEngine,
};

/**
 * Priority order for AUTOMATIC selection (no TTS_ENGINE env).
 *
 * CUDA-only on purpose (user rule 2026-12-06). The chain used to end at
 * cosyvoice3-mlx → f5-mlx, which are MLX-only engines: on Linux they are
 * unavailable, so the same pack silently ended on a different engine per
 * machine (Linux → the template-voice tail, macOS → F5). A ladder whose tail
 * depends on the host is not a ladder.
 *
 * Every engine that is not here is an explicit opt-in (`TTS_ENGINE=...`) and
 * keeps its own guard: f5-mlx needs TTS_ALLOW_LOCAL=1, edge-tts/say need
 * TTS_ALLOW_TEMPLATE_VOICE=1. When no CUDA provider is reachable the run
 * fails closed with the provider errors — it never downgrades by itself.
 */
export const PRIORITY = [
  "cosyvoice3-kaggle-cuda",
  "cosyvoice3-colab-cuda",
  "cosyvoice3-hf-zerogpu",
  "cosyvoice3-modal-cuda",
];

/**
 * Queue-timeout fallback chain. This is deliberately narrower than PRIORITY:
 * a deep Kaggle queue is an infrastructure problem, so switch to another CUDA
 * provider with the same CosyVoice3 voice; never drift to MLX/F5/edge-tts.
 * A forced TTS_ENGINE still uses this chain unless TTS_QUEUE_FALLBACK=0.
 */
const QUEUE_FALLBACKS = {
  "cosyvoice3-kaggle-cuda": [
    "cosyvoice3-colab-cuda",
    "cosyvoice3-hf-zerogpu",
    "cosyvoice3-modal-cuda",
  ],
  "cosyvoice3-cuda": [
    "cosyvoice3-colab-cuda",
    "cosyvoice3-hf-zerogpu",
    "cosyvoice3-modal-cuda",
  ],
  "cosyvoice3-colab-cuda": ["cosyvoice3-hf-zerogpu", "cosyvoice3-modal-cuda"],
  "cosyvoice3-hf-zerogpu": ["cosyvoice3-modal-cuda"],
};

/**
 * @param {string} engineName
 * @returns {string[]} engines to try after a QUEUED timeout, in order
 */
export function queueFallbackKeysFor(engineName) {
  return QUEUE_FALLBACKS[engineName] ?? [];
}

/**
 * F5 is a local backup, not a silent default. Require an explicit opt-in so a
 * batch cannot drift onto the local voice just because Kaggle/MLX were
 * unavailable — the 2026-11-22 three-video run did exactly that via a forced
 * `TTS_ENGINE=f5-mlx`. Kaggle/Modal/Colab remain the default chain.
 *
 * @param {TTSEngine} engine
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {TTSEngine}
 */
function guardF5OptIn(engine, env = process.env) {
  if ((engine.name === "f5-mlx" || engine.name === "f5") && env.TTS_ALLOW_LOCAL !== "1") {
    throw new Error(
      `TTS_LOCAL_BLOCKED: selected ${engine.name} (local F5 backup). ` +
        "The default chain is CosyVoice3-Kaggle/Colab/Modal CUDA. " +
        "Set TTS_ALLOW_LOCAL=1 only when you explicitly accept the local voice for this run.",
    );
  }
  return engine;
}

/**
 * edge-tts / say are template voices: no cloning, no emotion instruct, nothing
 * that makes the channel's voice. The runbook has called them "manual opt-in
 * only" since 2026-09-10, but the rule lived in prose — `TTS_ENGINE=edge-tts`
 * was accepted silently, and on 2026-12-05 `ai-pace-pushback` shipped on
 * en-US-BrianNeural with 7/7 approved takes while the Kaggle CosyVoice3 voice
 * was the whole point. A forced engine now needs the same explicit
 * acknowledgement F5 already has, so the downgrade cannot be accidental.
 *
 * @param {TTSEngine} engine
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {TTSEngine}
 */
function guardTemplateVoiceOptIn(engine, env = process.env) {
  const template = engine.name === "edge-tts" || engine.name === "say";
  if (template && env.TTS_ALLOW_TEMPLATE_VOICE !== "1") {
    throw new Error(
      `TTS_TEMPLATE_VOICE_BLOCKED: selected ${engine.name} (template voice, no cloning). ` +
        "The production voice is CosyVoice3-Kaggle/Colab/Modal CUDA. " +
        "Set TTS_ALLOW_TEMPLATE_VOICE=1 only when you explicitly accept the template voice for this run.",
    );
  }
  return engine;
}

/**
 * Select a TTS engine.
 *
 * If TTS_ENGINE env is set to a known engine name, try that engine first.
 * If it's unavailable (or no env override), fall back to priority order.
 *
 * @returns {Promise<TTSEngine>}
 * @throws {Error} If no engine is available, F5 is selected without
 *   `TTS_ALLOW_LOCAL=1`, or a template voice is selected without
 *   `TTS_ALLOW_TEMPLATE_VOICE=1`.
 */
export async function selectEngine() {
  const forceEngine = process.env.TTS_ENGINE || null;

  // Try forced engine first
  if (forceEngine && ENGINE_FACTORIES[forceEngine]) {
    const engine = await ENGINE_FACTORIES[forceEngine]();
    if (engine) return guardTemplateVoiceOptIn(guardF5OptIn(engine));
    console.log(
      `  ⚠️ Forced engine "${forceEngine}" not available, falling back to priority order...`,
    );
  }

  // Try engines in priority order
  for (const key of PRIORITY) {
    const engine = await ENGINE_FACTORIES[key]();
    if (engine) return guardTemplateVoiceOptIn(guardF5OptIn(engine));
  }

  throw new Error(
    "No TTS engine available. The automatic chain is CUDA-only: install Kaggle CLI (~/.kaggle/kaggle.json), Colab ADC (colab-cli), or Modal CLI (modal token new). " +
      "Local and template voices are explicit opt-ins only — TTS_ENGINE=cosyvoice3-mlx / f5-mlx with TTS_ALLOW_LOCAL=1, or TTS_ENGINE=edge-tts / say with TTS_ALLOW_TEMPLATE_VOICE=1.",
  );
}

/**
 * Generate TTS voiceover for all scenes.
 *
 * Delegates to the selected engine, then runs subtitle alignment.
 * Scene audio is cached across runs (see ./cache.mjs): scenes whose
 * (engine, engine config, text) key already has APPROVED audio skip GPU
 * generation entirely; takes that exist but are not finally verified are
 * re-verified locally (#423). Set TTS_NO_CACHE=1 (or pass useCache:false) to
 * regenerate everything.
 *
 * @param {Array} scenes - Scene objects with {id, voiceover}
 * @param {string} outputDir - Audio output directory
 * @param {object} [options]
 * @param {boolean} [options.useCache=true] - reuse cached scene audio
 * @param {boolean} [options.runAlignment=true] - run forced alignment after TTS
 * @param {boolean} [options.keepLiveSession=false] - #1528: leave the engine's
 *   live kernel open for a following video (batch driver owns the teardown)
 * @returns {Promise<TTSResult[]>}
 */
export async function generateTTS(scenes, outputDir, options = {}) {
  // #1514: engine selection probes local CLIs and can cost seconds on a warm
  // cache hit (where nothing else is left to blame). Metered so the substep
  // sum can reconcile with the outer span on replay runs too.
  const tprof = options.prof ?? null;
  const selectStartMs = nowMs();
  let engine;
  try {
    engine = await selectEngine();
  } finally {
    recordSpan(tprof, "tts-select", nowMs() - selectStartMs, { track: "voice" });
  }
  const selectMs = nowMs() - selectStartMs;
  return generateTTSWithQueueFallback(scenes, outputDir, engine, {
    ...options,
    selectMs,
  });
}

/**
 * A provider can pass the cheap availability probe and still fail before any
 * audio exists: Colab's ADC login expired, Modal's token was revoked, or the
 * CLI vanished after selection. Those are infrastructure failures, so the
 * queue fallback chain may advance to the next CUDA provider. Keep the match
 * narrow — model/OOM/quality failures must not be swallowed.
 *
 * @param {unknown} err
 * @returns {boolean}
 */
function isProviderUnavailableError(err) {
  if (err?.code === "TTS_PROVIDER_UNAVAILABLE") return true;
  const text = `${err?.message ?? ""}\n${err?.stderr ?? ""}`;
  return /No valid default credentials|application-default login|not authenticated|Authentication required|Unauthorized|ColabRequestError|missing (?:API )?token|modal token new|ENOENT|command not found/i.test(
    text,
  );
}

/**
 * Run TTS, switching CUDA providers when the engine reports a QUEUED timeout
 * (`code: "TTS_QUEUE_TIMEOUT"`) or is unusable before generation (expired
 * Colab ADC / missing Modal auth / missing CLI). Any other failure — including
 * a quality-gate rejection or OOM — is rethrown without trying another engine,
 * so this cannot silently downgrade voice quality.
 *
 * @param {Array} scenes
 * @param {string} outputDir
 * @param {TTSEngine} engine
 * @param {object} [options]
 * @param {object} [deps] - test seam: { generate, factories, env }
 * @returns {Promise<TTSResult[]>}
 */
export async function generateTTSWithQueueFallback(
  scenes,
  outputDir,
  engine,
  options = {},
  deps = {},
) {
  const generate = deps.generate ?? generateTTSWithEngine;
  const factories = deps.factories ?? ENGINE_FACTORIES;
  const env = deps.env ?? process.env;
  const queueFallbackEnabled = env.TTS_QUEUE_FALLBACK !== "0";
  const fallbackKeys = queueFallbackEnabled ? queueFallbackKeysFor(engine.name) : [];
  let queueError = null;
  const primaryEngineName = engine.name;
  const fallbackEngines = new Map();
  // Probed lazily, only if Kaggle reaches its queue fallback mark (default:
  // the full 40min queue budget). When no fallback can run, the Kaggle poller
  // keeps waiting out the remaining queue budget instead of aborting empty.
  const queueFallbackCheck =
    fallbackKeys.length > 0
      ? async () => {
          for (const key of fallbackKeys) {
            if (fallbackEngines.has(key)) return true;
            try {
              const candidate = factories[key] ? await factories[key]() : null;
              if (candidate) {
                fallbackEngines.set(key, candidate);
                return true;
              }
            } catch (err) {
              console.warn(
                `  ⚠️ Queue fallback "${key}" probe failed: ${err?.message?.split("\n")[0] ?? err}`,
              );
            }
            console.log(`  ⚠️ Queue fallback "${key}" not available; skipping.`);
          }
          return false;
        }
      : null;

  for (const key of [primaryEngineName, ...fallbackKeys]) {
    if (key !== primaryEngineName) {
      let nextEngine = fallbackEngines.get(key) ?? null;
      if (!nextEngine) {
        try {
          nextEngine = factories[key] ? await factories[key]() : null;
        } catch (err) {
          console.warn(
            `  ⚠️ Queue fallback "${key}" probe failed: ${err?.message?.split("\n")[0] ?? err}`,
          );
        }
      }
      if (!nextEngine) {
        console.log(`  ⚠️ Queue fallback "${key}" not available; skipping.`);
        continue;
      }
      engine = nextEngine;
      console.log(
        `  🔁 TTS queue fallback: switching to ${engine.name} ` +
          `(after ${queueError?.message?.split("\n")[0] ?? "queue timeout"})`,
      );
    }

    try {
      // #1566: the ledger carries the selection cost even on a full cache hit —
      // the wrapper is the only place that knows it, the engine seam does not.
      return await generate(scenes, outputDir, engine, {
        ...options,
        ...(queueFallbackCheck ? { queueFallbackCheck } : {}),
      });
    } catch (err) {
      const queueTimeout = err?.code === "TTS_QUEUE_TIMEOUT";
      const providerUnavailable = isProviderUnavailableError(err);
      if (!queueFallbackEnabled || (!queueTimeout && !providerUnavailable)) throw err;
      queueError = err;
      console.warn(
        queueTimeout
          ? `  ⚠️ ${engine.name} exceeded its queue budget; trying the next CUDA engine...`
          : `  ⚠️ ${engine.name} is not usable before generation; trying the next CUDA engine...`,
      );
    }
  }

  throw (
    queueError ??
    new Error(
      "TTS queue fallback exhausted: no fallback engine was available after a queue timeout.",
    )
  );
}

/**
 * Replace (or append) a scene's result in the validated set — used by the
 * pacing loop when a compensation/reroll take is accepted (#252).
 */
function replaceResult(results, res) {
  const idx = results.findIndex((g) => g.sceneId === res.sceneId);
  if (idx >= 0) results[idx] = res;
  else results.push(res);
}

/**
 * Pick one hook take out of a batch's clone results (#1654).
 *
 * The clones were generated in the SAME engine batch as the body scenes, so
 * this function is the only place that turns "N takes" back into "one scene
 * result". It copies the winner onto the hook's production path, moves every
 * take into `outputDir/_hook_audition/` for audit, and returns a normal result
 * object. The winner then follows the ordinary gate → settle path: it is never
 * approved by this function, and losing takes never receive a cache sidecar.
 *
 * Fail-open is deliberate: a missing ffprobe/ffmpeg or an unreadable take must
 * degrade to "ship the first take" (the ordinary gate still judges it), not
 * abort a run that has already paid for the batch.
 *
 * @param {object} params
 * @param {object} params.hook - the hook scene
 * @param {number} params.requestedTakes - how many clones went out
 * @param {object[]} params.takeResults - engine results for the clones
 * @param {string} params.outputDir
 * @param {(file: string) => object} params.measure
 * @param {(line: string) => void} params.log
 * @param {string} params.stamp - audit folder suffix
 * @returns {object|null} a normal TTS result, or null when no audio came back
 */
function selectHookAuditionTake({
  hook,
  requestedTakes,
  takeResults,
  outputDir,
  measure,
  log,
  stamp,
}) {
  const usable = takeResults
    .filter((r) => r.audioPath && existsSync(r.audioPath))
    .sort((a, b) => Number(a.sceneId) - Number(b.sceneId));
  if (usable.length === 0) return null;

  let ranked = null;
  let fallback = null;
  try {
    ranked = auditionExistingTakes({
      scene: hook,
      files: usable.map((r) => r.audioPath),
      measure,
    });
  } catch (err) {
    fallback = "first-take";
    log(`  ⚠️ Hook audition ranking failed (${err.message}) — shipping take 1 unranked`);
  }

  const winner = ranked?.winner ?? null;
  if (!winner && !fallback) fallback = "no-eligible-take";
  const chosen = (winner && usable.find((r) => r.audioPath === winner.audioPath)) ?? usable[0];

  // Scene ids are numeric by contract. Refuse to build a path from anything
  // else instead of letting a malformed content pack steer the copy/audit
  // sinks (Semgrep path-join-resolve-traversal).
  const hookId = Number(hook.id);
  if (!Number.isInteger(hookId) || hookId <= 0) {
    log(`  ⚠️ Hook audition skipped: non-numeric hook id ${JSON.stringify(hook.id)}`);
    return null;
  }

  // Keep the chosen take's extension: production engines write .wav, but the
  // manual edge-tts/say fallbacks write .mp3. Hard-coding .wav here would
  // leave the gate probing a file that does not exist.
  const finalPath = containedPath(outputDir, `scene-${hookId}${extname(chosen.audioPath)}`);
  try {
    copyFileSync(chosen.audioPath, finalPath);
  } catch (err) {
    // Fail-open contract: if the winner cannot be materialised, let the caller
    // pay for one ordinary take instead of aborting a run that already has
    // audio on disk.
    log(`  ⚠️ Hook audition winner could not be copied (${err.message}) — falling back`);
    return null;
  }

  // Keep the losing takes for audit but out of the cache directory: a bare
  // `scene-1002.wav` would otherwise look like a production scene to tools
  // that scan the folder, and nothing may ever settle it as approved.
  const safeStamp = String(stamp ?? "run").replace(/[^0-9A-Za-z_-]/g, "-");
  const auditDir = containedPath(outputDir, "_hook_audition", `${hookId}-${safeStamp}`);
  try {
    mkdirSync(auditDir, { recursive: true });
    for (const take of usable) {
      // Move the audio result and any per-take by-product the engine wrote next
      // to it (`say` leaves `scene-<id>-raw.aiff`; production wav engines do
      // not). Prefix matching is safe because clone ids are far above scene ids.
      const prefix = `scene-${take.sceneId}`;
      const byProducts = readdirSync(outputDir).filter(
        (name) => name === basename(take.audioPath) || name.startsWith(prefix),
      );
      for (const name of new Set([...byProducts, basename(take.audioPath)])) {
        try {
          const safeName = basename(name);
          const from = containedPath(outputDir, safeName);
          if (!existsSync(from)) continue;
          renameSync(from, containedPath(auditDir, safeName));
        } catch {
          /* fail-open: a leftover take is clutter, not a reason to fail the run */
        }
      }
    }
  } catch (err) {
    log(`  ⚠️ Hook audition audit folder unavailable (${err.message}) — winners still shipped`);
  }

  return {
    sceneId: hook.id,
    audioPath: finalPath,
    duration: winner?.durationSec ?? chosen.duration,
    ...(chosen.engine ? { engine: chosen.engine } : {}),
    audition: {
      takes: requestedTakes,
      usable: usable.length,
      winnerIndex: winner?.index ?? 1,
      score: winner?.score ?? null,
      ...(fallback ? { fallback } : {}),
    },
  };
}

/**
 * #820 + #925: one warning for takes that still ship below the 150 WPM trigger
 * OR below the speed this run planned for them. Shared by the normal path and
 * the F5-fallback re-run so the two cannot drift into describing different
 * criteria (the fallback used to say "below the 150 WPM trigger" while listing
 * an in-band hook).
 */
function warnStrandedTakes(stranded) {
  if (stranded.length === 0) return;
  console.warn(
    `  ⚠️ [Pacing Loop] these takes still ship below the ${WPM_COMPENSATE_BELOW} WPM trigger ` +
      `or the speed the ladder planned for them: ` +
      `${stranded.map((s) => `scene ${s.sceneId} (${s.wpm} WPM, ${s.reason})`).join(", ")}. ` +
      `The plan's pacing target is not met — trim the script or use a speed lever ` +
      `(docs/content-pipeline.md → 旁白语速预算).`,
  );
}

/**
 * Build the #252 hard-block error: a scene still measures > 225 WPM after a
 * reroll. Fail-closed — rushed audio must not flow into rendering (#246).
 */
function pacingHardBlockError(detail) {
  return markFailClosed(
    new Error(
      `TTS_PACING_HARD_BLOCK: scene(s) exceed the ${225} WPM hard ceiling after reroll — ${detail}. ` +
        `NOT shipping rushed audio (#246/#252). Fix: trim the script for these scenes ` +
        `(docs/content-pipeline.md → 旁白语速预算 → 词密度预算), then re-run.`,
    ),
    "TTS_PACING_HARD_BLOCK",
  );
}

/**
 * #271 fail-closed: a phonetically clean but too-slow take is still below the
 * Quality-Gate WPM floor after native speed compensation. `MAX_TTS_SPEED` is
 * the spectral-flux ceiling, so no further compensation exists — the script,
 * not the take, has to change. Falling back to the original take is not an
 * option either: the gate had already rejected it.
 */
function pacingFloorBlockError(detail, failedScenes = []) {
  const err = markFailClosed(
    new Error(
      `TTS_PACING_FLOOR_BLOCK: pacing-class take(s) still measure below the minimum-acceptable ` +
        `WPM floor after native speed compensation (≤${MAX_TTS_SPEED}x) — ${detail}. ` +
        `NOT shipping slow audio (#271). Only the AUTOMATIC loop is capped at ${MAX_TTS_SPEED}x ` +
        `(quality-gate.mjs MIN_ACCEPTABLE_WPM is the floor it missed) — a block is not a dead ` +
        `end, pick a speed lever: TTS_ATEMPO env speeds the whole piece up after post-processing ` +
        `(ffmpeg atempo, pitch-preserving, NOT capped at ${MAX_TTS_SPEED}x), TTS_SPEED env lifts ` +
        `the native baseline instead (clamped to ${MAX_TTS_SPEED}x), or trim the script ` +
        `(docs/content-pipeline.md → 旁白语速预算 → 词密度预算). To ship anyway, bypass the ` +
        `gate explicitly with TTS_SKIP_QUALITY_GATE=1.`,
    ),
    "TTS_PACING_FLOOR_BLOCK",
  );
  // #704: the local-fallback gate needs to know WHICH scenes failed — the slow
  // take is repairable by another engine even though native speed is not.
  err.failedScenes = failedScenes;
  return err;
}

/**
 * #925 fail-closed: the compensation round produced NO take for a scene whose
 * SOURCE take had passed the gate.
 *
 * Before this ticket the ladder treated "no new takes" as "compensation is
 * unnecessary": it dropped the planned `ttsSpeed` and shipped the original
 * take. For a gate-PASSED source that is not a fallback, it is an unrepaired
 * take reaching rendering — a Kaggle timeout shipped a 1.0x hook
 * (unitree-h2x-guardian, 2026-10-24) with no warning anywhere in the log. An
 * index/synthesis failure means the compensated take was never made, so the
 * only honest outcome is a block; the retry work is already paid for (the
 * unchanged takes stay approved in the cache).
 *
 * Deliberately NOT `TTS_PACING_FLOOR_BLOCK`: that code opts
 * `cosyvoice3-mlx` into the F5 local fallback, and F5 speaks at its natural
 * pace without consuming `scene.ttsSpeed` — replacing a gate-passing take with
 * another engine's voice is not a repair for an infra timeout.
 */
function pacingCompensationBlockError(detail, failedScenes = []) {
  const err = markFailClosed(
    new Error(
      `TTS_PACING_COMPENSATION_BLOCK: the designed compensation take(s) were never produced — ` +
        `${detail}. NOT shipping unrepaired audio (#925): a gate-passing take that ships below ` +
        `its pacing plan is still outside the script's budget (the ${WPM_TARGET} WPM EN target ` +
        `band; hooks additionally floor at ${HOOK_MIN_SPEED}x). Usually an engine failure (kernel ` +
        `timeout, queue drop, model load error) — the unchanged takes stay approved in the cache, ` +
        `so re-running pays only for the missing scene(s). To ship anyway, bypass the gate ` +
        `explicitly with TTS_SKIP_QUALITY_GATE=1.`,
    ),
    "TTS_PACING_COMPENSATION_BLOCK",
  );
  err.failedScenes = failedScenes;
  return err;
}

/**
 * #271 fail-closed: acoustic failures (truncation, missing tokens, low
 * similarity, missing audio) survived the whole reroll budget. Audio whose
 * words cannot be trusted must never reach rendering, and it is not
 * speed-fixable, so there is nothing left to compensate — blocking is the only
 * honest outcome in both strict and non-strict mode.
 */
function acousticBlockError(failed, attempts) {
  const detail = failed
    .map((f) => `scene ${f.sceneId} (${(f.issues || []).join("; ") || "acoustic failure"})`)
    .join("; ");
  const err = markFailClosed(
    new Error(
      `TTS_ACOUSTIC_HARD_BLOCK: ${failed.length} scene(s) still fail the acoustic checks after ` +
        `${attempts} generated take(s) — ${detail}. NOT shipping audio whose words cannot be ` +
        `trusted (#271). Fix the take (re-record, or revisit the reference audio / instruct — ` +
        `see #270), or set TTS_SKIP_QUALITY_GATE=1 to bypass the gate explicitly.`,
    ),
    "TTS_ACOUSTIC_HARD_BLOCK",
  );
  // #704: structured failure scene list — the local fallback regenerates only
  // these scenes on the other engine.
  err.failedScenes = failed.map((f) => ({ sceneId: f.sceneId, issues: f.issues ?? [] }));
  return err;
}

/**
 * #704: decide whether a fail-closed Quality-Gate result may be repaired by
 * the local F5-TTS-MLX engine.
 *
 * Only the CosyVoice3-MLX main engine opts in (its bad takes are an engine
 * defect, not a script defect) and only for the two take-level blocks —
 * acoustic failures and pacing-floor failures. `TTS_PACING_HARD_BLOCK` (a
 * rushed take), infra blocks (the verifier never ran) and every non-MLX main
 * engine keep their original fail-closed semantics.
 *
 * Pure and exported so the decision is unit-testable without an engine run.
 *
 * @param {object} params
 * @param {string} [params.engineName] - the main engine's `name`
 * @param {Error} [params.err] - the fail-closed error the gate raised
 * @param {NodeJS.ProcessEnv} [params.env=process.env]
 * @returns {boolean}
 */
export function shouldAttemptLocalFallback({ engineName, err, env = process.env }) {
  return (
    engineName === "cosyvoice3-mlx" &&
    err?.failClosed === true &&
    (err.code === "TTS_ACOUSTIC_HARD_BLOCK" || err.code === "TTS_PACING_FLOOR_BLOCK") &&
    Array.isArray(err.failedScenes) &&
    err.failedScenes.length > 0 &&
    env.TTS_DISABLE_LOCAL_FALLBACK !== "1"
  );
}

/**
 * The LATEST verdict per scene, in one place (#704 + #820).
 *
 * `gateReport` is only refreshed by the re-gate at the top of the self-heal
 * loop, so a compensation/reroll accepted later in the pacing loop is recorded
 * in `verdictByScene` alone. Takes that never enter the gate at all (approved
 * cache hits, measured for the pacing ladder, #786) live only in
 * `extraEvaluations`. Loading them in that order — extras, report, recorded
 * verdicts — makes the last writer the newest truth, and both consumers judge a
 * scene by the take that is actually on disk:
 *   - `selectLocalFallbackTargets` (which scenes F5 must regenerate),
 *   - the pacing ladder itself (#820), which runs twice on the fallback path
 *     and must not re-plan a scene against its replaced take.
 *
 * @param {object} params
 * @param {object|null} [params.gateReport] - latest Quality-Gate report
 * @param {Map<number, {evaluation?: object}>} [params.verdictByScene]
 * @param {Array<{sceneId: number}>} [params.extraEvaluations]
 * @returns {Map<number, object>} sceneId → latest evaluation, newest verdict
 *   winning. A Map because both consumers want the lookup (`selectLocalFallbackTargets`
 *   asks "does this scene's latest verdict pass?") and the list; deriving one
 *   from the other twice is how the two views drift apart.
 */
function latestEvaluationsByScene({ gateReport, verdictByScene, extraEvaluations = [] }) {
  const latestByScene = new Map();
  for (const evaluation of extraEvaluations) {
    if (evaluation && evaluation.sceneId != null) {
      latestByScene.set(evaluation.sceneId, evaluation);
    }
  }
  for (const evaluation of gateReport?.evaluations ?? []) {
    if (evaluation && evaluation.sceneId != null) {
      latestByScene.set(evaluation.sceneId, evaluation);
    }
  }
  for (const [sceneId, verdict] of verdictByScene ?? []) {
    // The map key is the scene identity; stamp it on so downstream ID
    // collection cannot depend on the verdict object carrying its own copy.
    if (verdict?.evaluation) latestByScene.set(sceneId, { ...verdict.evaluation, sceneId });
  }
  return latestByScene;
}

/**
 * #704: choose the scenes the local F5-MLX fallback has to regenerate.
 *
 * The decision set is each scene's LATEST verdict, not the raw gate report —
 * see `latestEvaluationsByScene`. The overlay fixes both
 * directions: a repaired scene is not sent to F5 (a wasted minute per scene,
 * and an F5 rejection would turn a run whose audio is already repaired into a
 * fail-closed false negative), and a stale high-WPM failure does not veto a
 * take that the latest verdict has already replaced.
 *
 * The target set is the UNION of the scenes the block error names and every
 * still-rejected latest verdict — minus any scene whose LATEST verdict passes.
 * A scene with NO verdict is kept — absence of evidence is not a repair.
 *
 * `extraEvaluations` carries takes that never pass through the gate at all:
 * APPROVED cache hits, measured for the pacing ladder (#786) into
 * `cachedPacing.evaluations` rather than into `gateReport`. Without them the
 * same fail-open reopens one level up — an approved 250 WPM hook alongside an
 * acoustically failing scene would be repaired on F5 while the acoustic block
 * short-circuits the ladder that would have rerolled it. They are loaded into
 * the decision set BEFORE the report, so the report and the newer recorded
 * verdicts both still win on conflict.
 *
 * The 225 WPM hard ceiling is vetoed here across the WHOLE decision set, passed
 * or not: the acoustic block is raised BEFORE the pacing ladder runs, so a take
 * that cleared the gate can still be over 225 WPM (e.g. scene 2 at 250 WPM
 * while scene 1 blocks acoustically). The fallback would repair scene 1 and
 * never reach the ladder, shipping the rushed take. Vetoing the attempt keeps
 * the original block and the pacing-hard red line intact.
 *
 * `ok=false` (no repair attempt, original block stands) when no failing latest
 * verdict exists, when any take exceeds the hard ceiling, when any failure is
 * not take-level repairable (infra, unclassified, or pacing above the hard
 * ceiling — only a script edit helps those), or when nothing is left to
 * regenerate.
 *
 * Pure and exported so the selection is unit-testable without an engine run.
 *
 * @param {object} params
 * @param {object|null} params.gateReport - latest Quality-Gate report
 * @param {Error} [params.gateErr] - the fail-closed error the gate raised
 * @param {Map<number, {evaluation?: {passed?: boolean}}>} [params.verdictByScene]
 * @param {Array<{sceneId: number, passed?: boolean, wpm?: number}>} [params.extraEvaluations]
 *   - takes measured outside the gate (approved cache hits, #786)
 * @param {number} [params.hardCeiling=WPM_HARD_CEILING]
 * @returns {{ok: boolean, sceneIds: number[]}}
 */
export function selectLocalFallbackTargets({
  gateReport,
  gateErr,
  verdictByScene,
  extraEvaluations = [],
  hardCeiling = WPM_HARD_CEILING,
} = {}) {
  const latestById = latestEvaluationsByScene({ gateReport, verdictByScene, extraEvaluations });
  const evaluations = [...latestById.values()];
  // No failing latest verdict means no evidence a take-level repair is safe —
  // fail closed.
  const failedEvaluations = evaluations.filter((e) => !e.passed);
  if (failedEvaluations.length === 0) return { ok: false, sceneIds: [] };

  // All-or-nothing over the shipped set: a fallback must never become the way a
  // rushed take reaches rendering, whether that take failed the gate or passed
  // it. The re-run ladder (#820) also catches a rushed take, but only after the
  // F5 round is paid for — the veto belongs BEFORE the promotion (#246/#704).
  if (evaluations.some((e) => Number.isFinite(e.wpm) && e.wpm > hardCeiling)) {
    return { ok: false, sceneIds: [] };
  }

  const locallyRepairable = (e) => {
    if (e.failureClass === FAILURE_CLASS.ACOUSTIC) return true;
    // A missing/unmeasurable WPM is a pacing-floor case: F5 produces a new take
    // whose WPM can actually be measured. Above the hard ceiling only a script
    // edit helps, and infra/unclassified failures are not take defects.
    if (e.failureClass !== FAILURE_CLASS.PACING) return false;
    const wpm = Number(e.wpm);
    return !Number.isFinite(wpm) || wpm <= hardCeiling;
  };
  // All-or-nothing: one unrepairable failure vetoes the whole attempt — a
  // partial repair would leave that take in the shipped set.
  if (failedEvaluations.some((e) => !locallyRepairable(e))) return { ok: false, sceneIds: [] };

  // A scene the block error names may have been repaired since — the latest
  // verdict, not the error, decides whether it still needs regeneration.
  const latestVerdictPassed = (sceneId) => latestById.get(sceneId)?.passed === true;

  const sceneIds = [
    ...new Set(
      [
        ...(gateErr?.failedScenes ?? []).map((f) => f.sceneId),
        ...failedEvaluations.map((e) => e.sceneId),
      ].filter((id) => !latestVerdictPassed(id)),
    ),
  ];
  // Every failure in the report was repaired after all — there is no take left
  // to regenerate, so the caller keeps the original block.
  if (sceneIds.length === 0) return { ok: false, sceneIds: [] };
  return { ok: true, sceneIds };
}

/**
 * Merge cache hits and freshly verified takes into SCENE ORDER and run the
 * alignment tail — the single exit path of generateTTSWithEngine (#421).
 *
 * Full cache hits take this path too: subtitle-timing.json is a required
 * artifact of a voiced run, and skipping it here is exactly how a second full
 * run (10/10 hits) shipped a video with no burned-in subtitles. The aligner's
 * own signature cache (scene text + audio bytes, #198) makes a matching reuse
 * free, so running the tail unconditionally costs nothing when timing is
 * already valid. The explicit low-level `runAlignment: false` escape hatch is
 * preserved.
 *
 * @param {Array} scenes - Scene objects with {id, voiceover}
 * @param {Array} cachedResults - approved hits from planTtsScenes
 * @param {Array} verifiedResults - fresh/candidate takes this run verified
 * @param {string} outputDir - Audio output directory
 * @param {{runAlignment: boolean, useCache: boolean, keyEntities: object|null}} options
 *   `keyEntities` is the gate's declared-entity dictionary; the alignment tail
 *   hands it to the guards' verified tail cut, which re-runs the gate (#827)
 * @returns {Promise<TTSResult[]>} results in scene order
 */
async function finalizeTtsResults(
  scenes,
  cachedResults,
  verifiedResults,
  outputDir,
  { runAlignment, useCache, keyEntities = null, prof = null },
) {
  // Reassemble in scene order; drop scenes the engine skipped.
  const byId = new Map(verifiedResults.map((r) => [r.sceneId, r]));
  const merged = [];
  for (const scene of scenes) {
    const hit = cachedResults.find((r) => r.sceneId === scene.id);
    if (hit) merged.push(hit);
    else if (byId.has(scene.id)) merged.push(byId.get(scene.id));
  }

  // Run subtitle alignment for accurate timing
  if (runAlignment) {
    // #1514: the alignment tail is one python process for the whole batch, so
    // its model load amortizes across scenes — `tts-align` is that span, and
    // post-process also reports the script/guards split underneath it.
    const alignStartMs = nowMs();
    try {
      const alignment = await runForcedAlignment(scenes, merged, outputDir, { keyEntities, prof });
      // #423: the tail-cut guard trims approved audio in place — re-bind those
      // entries to the bytes actually on disk, or every later run would demote
      // the scene to a candidate over the pipeline's own cut. Unverified takes
      // (skip-gate runs) get the same treatment on their sidecar so the next
      // run measures WPM against the bytes it will re-verify.
      const cuts = alignment?.guards?.cuts ?? [];
      if (useCache && cuts.length > 0) {
        const cutIds = new Set(cuts.map((c) => c.sceneId));
        for (const r of merged) {
          if (!cutIds.has(r.sceneId)) continue;
          if (!refreshApprovedSceneMeta(outputDir, r.sceneId, { duration: r.duration })) {
            refreshCandidateSceneMeta(outputDir, r.sceneId, { duration: r.duration });
          }
        }
      }
      // #232: guards log per-scene detail during alignment; aggregate one line
      // at generation end so the HITL listening pass knows which scenes to
      // spot-check (crushed words) and that tail cuts were applied.
      const guards = alignment?.guards;
      if (
        guards &&
        (guards.cuts.length > 0 ||
          guards.crushedWords.length > 0 ||
          (guards.refusedCuts?.length ?? 0) > 0)
      ) {
        const crushedScenes = [...new Set(guards.crushedWords.map((w) => w.sceneId))];
        console.log(
          `  🛡️ Alignment guards (#232): ${guards.cuts.length} tail cut(s), ` +
            `${guards.crushedWords.length} crushed word(s)` +
            (guards.refusedCuts?.length
              ? `, ${guards.refusedCuts.length} cut(s) refused by read-back`
              : "") +
            (crushedScenes.length ? ` — spot-check scene(s) ${crushedScenes.join(", ")}` : ""),
        );
      }
    } finally {
      recordSpan(prof, "tts-align", nowMs() - alignStartMs, {
        track: "voice",
        scenes: merged.length,
        note: "alignment tail incl. guards; script/guards split recorded underneath",
      });
    }
  }

  return merged;
}

/**
 * Test/demo engines advertise "fake" in name or info; the Quality Gate (and
 * with it the pacing ladder) is skipped for them. Single source, shared with
 * the dry-run preview (#953) so the preview does not plan pacing the run skips.
 */
export function isFakeEngine(engine) {
  return Boolean(
    (engine?.name && engine.name.toLowerCase().includes("fake")) ||
    (engine?.info && engine.info.toLowerCase().includes("fake")),
  );
}

/**
 * generateTTS with an injected engine — the testable seam.
 *
 * @param {Array} scenes - Scene objects with {id, voiceover}
 * @param {string} outputDir - Audio output directory
 * @param {TTSEngine} engine
 * @param {object} [options] - see generateTTS
 * @param {(file: string) => object} [options.hookAuditionMeasure] - test seam
 *   for the audition ranker; defaults to `measureTakeAcoustics`
 * @returns {Promise<TTSResult[]>}
 */
export async function generateTTSWithEngine(scenes, outputDir, engine, options = {}) {
  const { useCache = ttsCacheEnabled(), runAlignment = true } = options;
  // #1514: opt-in substep metering. Absent for every caller that does not
  // bring a profiler (tests, --tts-plan, direct API use) — no new overhead.
  const tprof = options.prof ?? null;
  const voice = { track: "voice" };
  /** Wall around the cache plan, closed before the full-cache-hit early return. */
  const planStartMs = nowMs();
  /** Wall around the primary batch, and the post-process segment it reports. */
  let engineWallMs = 0;
  let loudnessMs = 0;
  /** Wall of the gate's regeneration rounds (self-heal + pacing), not verify. */
  let retryEngineMs = 0;
  /** #1566: gate/settle walls, hoisted so the ledger exit can read them. */
  let verifyWallMs = 0;
  let writeWallMs = 0;
  const runStartMs = nowMs();
  /** Epoch start, only for comparing `poll-status.json` timestamps (`nowMs` is monotonic). */
  const runWallStartMs = Date.now();
  /**
   * #1566 TTS lane ledger. A side channel: absent for every caller that did
   * not bring a handle (tests, previews, direct API use); a failed write is
   * swallowed by the handle itself and never becomes a TTS failure.
   */
  const ledger = options.ledger ?? null;
  const ledgerBase = {
    runId: options.runId ?? null,
    sessionId: options.sessionId ?? null,
    provider: engine.name ?? UNKNOWN,
    engineInfo: engine.info ?? null,
    pipelineId: options.pipelineId ?? null,
    contentDir: options.contentDir ?? null,
    batchIndex: options.batchIndex ?? null,
    sessionReused: options.sessionReused ?? null,
  };
  let ledgerStarted = false;

  const atempo = getAtempo();
  // #270: hand the Quality Gate the SELECTED engine's instruct resolver so it
  // re-validates the exact instruct this engine produced — a hand-rolled engine
  // map shows up here instead of shipping silently. Merged once so every gate
  // call site (initial, self-heal, re-gate, pacing re-gate) sees it.
  const qualityGateOptions = {
    ...options.qualityGateOptions,
    instructForScene: engine.instructForScene ?? null,
  };
  console.log(`  TTS engine: ${engine.info}`);
  // Log actual post-processing based on engine config
  const steps = [];
  if (engine.useSilenceFilter) {
    // #786: internal pauses are capped (measured range mask), not
    // silenced-removed — the tail silence has to survive.
    steps.push(`pause cap ≤${engine.silenceFloorMs ?? DEFAULT_SILENCE_FLOOR_MS}ms`);
  }
  if (engine.resample) steps.push("resample 44.1kHz");
  if (atempo) steps.push(`atempo ${atempo}x`);
  // loudnorm is always applied at video assembly stage
  steps.push("loudnorm (at assembly)");
  console.log(`  Post-process: ${steps.join(" + ")}`);

  // Split into approved hits, candidates and pending scenes (#198 Item 2,
  // #423). Results must be reassembled in scene order — callers index-align
  // ttsResults to scenes.
  let toGenerate = scenes;
  let cachedResults = [];
  let candidateResults = [];
  let candidateSpeedById = new Map();
  /** @type {ReturnType<typeof planTtsScenes>|null} */
  let plan = null;
  if (useCache) {
    plan = planTtsScenes(outputDir, scenes, engine);
    if (plan.approved.length > 0) {
      console.log(
        `  💾 TTS cache: ${plan.approved.length}/${scenes.length} scenes reused (TTS_NO_CACHE=1 to force)`,
      );
    }
    if (plan.candidates.length > 0) {
      console.log(
        `  ♻️ TTS candidates: ${plan.candidates.length}/${scenes.length} take(s) await local ` +
          `re-verification (no GPU): ${plan.candidates.map((c) => `scene ${c.sceneId} (${c.reason})`).join("; ")}`,
      );
    }
    cachedResults = plan.approved.map(
      ({ sceneId, audioPath, duration, ttsSpeed, durationMethod }) => ({
        sceneId,
        audioPath,
        duration,
        ...(durationMethod ? { durationMethod } : {}),
        // #786: the speed that produced the take on disk. The pacing ladder needs
        // it to tell "already at 1.1x" from "still at 1.0x" — dropping it here is
        // how a cached 1.0x hook kept being re-compensated (or never was).
        ttsSpeed,
        cached: true,
      }),
    );
    // The cached take's speed joins the scene so resolveSceneSpeed() sees what
    // is actually on disk (hook floor / key resolution) instead of the 1.0
    // baseline a fresh scene object starts with.
    for (const hit of plan.approved) {
      const scene = scenes.find((s) => s.id === hit.sceneId);
      if (scene && Number.isFinite(hit.ttsSpeed)) scene.ttsSpeed = hit.ttsSpeed;
    }
    candidateSpeedById = new Map(plan.candidates.map((c) => [c.sceneId, c.ttsSpeed]));
    candidateResults = plan.candidates.map(({ sceneId, audioPath, duration, durationMethod }) => ({
      sceneId,
      audioPath,
      duration,
      ...(durationMethod ? { durationMethod } : {}),
    }));
    toGenerate = plan.pending;
  }

  const skipQualityGate = options.skipQualityGate ?? (isFakeEngine(engine) || qualityGateSkipped());

  // #1654: opt-in hook take audition. Only a hook that is actually PENDING is
  // sampled — an approved or candidate take is never re-auditioned, so the
  // cache/approval boundary (#423) is unchanged. The clones ride in the SAME
  // engine batch as the body scenes: one kernel push, not N.
  //
  // Default OFF. The scorer has not passed the human-preference calibration
  // yet, so `HOOK_AUDITION` must stay unset for production; when it is, this
  // block is a no-op and the batch is exactly `toGenerate`.
  const hookAudition = resolveHookAuditionConfig();
  const hookAuditionScene = hookAudition ? toGenerate.find(isHookScene) : null;
  const hookAuditionClones = hookAuditionScene
    ? buildTakeClones(hookAuditionScene, hookAudition.takes, resolveSceneSpeed(hookAuditionScene))
    : null;
  const pendingBatch = hookAuditionClones
    ? toGenerate.flatMap((scene) =>
        scene.id === hookAuditionScene.id ? hookAuditionClones : [scene],
      )
    : toGenerate;

  // Everything this run must (re-)verify: fresh generations plus candidates
  // whose audio already exists on disk (#423).
  const verifyScenes = [
    ...toGenerate,
    ...candidateResults.map((r) => scenes.find((s) => s.id === r.sceneId)).filter(Boolean),
  ];

  // #786: approved takes never enter `verifyScenes`, so the pacing ladder used
  // to see only freshly generated scenes — a hook approved at 1.0x stayed at
  // 1.0x forever (v41-flash-1017: `ttsSpeed:1`, 163 WPM, `9/10 scenes reused`).
  // Measure cached takes from their recorded duration (no ASR, no GPU) and let
  // the same ladder judge them. A skip-gate run keeps the old behaviour: the
  // operator asked for no quality decisions at all.
  const cachedPacing = skipQualityGate ? null : await planCachedPacing(scenes, cachedResults);
  const cachedNeedsRepair =
    !!cachedPacing && (cachedPacing.compensations.length > 0 || cachedPacing.rerolls.length > 0);
  const planMs = nowMs() - planStartMs;
  recordSpan(tprof, "tts-plan", planMs, {
    ...voice,
    scenes: scenes.length,
    cacheHits: cachedResults.length,
    candidates: candidateResults.length,
    pending: toGenerate.length,
  });

  /** #1566: one run.start per attempt, before any GPU work — a crash keeps the identity. */
  const startLedger = () => {
    if (!ledger || ledgerStarted) return;
    ledgerStarted = true;
    ledger.runStart({
      ...ledgerBase,
      scenes: scenes.length,
      cacheHits: cachedResults.length,
      pending: toGenerate.length,
      candidates: candidateResults.length,
      quota: { kaggleWeekly: UNKNOWN, modalMonthly: UNKNOWN, colab: UNKNOWN },
    });
  };

  /**
   * #1566: one run.end with the honest facts this host observed. Kernel
   * telemetry is provider-supplied (absent ⇒ unknown); queue/running come from
   * the poll meter the Kaggle adapter already writes; synth comes from per-scene
   * `genTime` in the kernel summary. Nothing here is inferred.
   */
  const finishLedger = (results, finalizeMs) => {
    if (!ledger || !ledgerStarted) return;
    const round1 = (value) => (Number.isFinite(value) ? Math.round(value * 10) / 10 : UNKNOWN);
    /** Phase walls are milliseconds inside this function; the ledger stores seconds. */
    const sec = (ms) => round1(ms / 1000);
    const telemetry =
      typeof engine.getSessionTelemetry === "function" ? engine.getSessionTelemetry() : null;
    const meter = readKagglePollMeter(outputDir, {
      kernelId: telemetry?.kernelId ?? null,
      sinceMs: runWallStartMs,
    });
    const sceneGen = (results ?? [])
      .filter((result) => Number.isFinite(result.genTime))
      .map((result) => ({
        sceneId: result.sceneId,
        seconds: round1(result.genTime),
        audioSec: round1(result.duration),
        rtf: Number.isFinite(result.rtf) ? result.rtf : UNKNOWN,
      }));
    const synthSec =
      sceneGen.length > 0
        ? round1(sceneGen.reduce((total, row) => total + row.seconds, 0))
        : UNKNOWN;
    ledger.runEnd({
      ...ledgerBase,
      status: "ok",
      scenes: scenes.length,
      cacheHits: cachedResults.length,
      pending: toGenerate.length,
      seconds: (nowMs() - runStartMs) / 1000,
      phases: {
        select: Number.isFinite(options.selectMs) ? sec(options.selectMs) : UNKNOWN,
        plan: sec(planMs),
        engine: toGenerate.length > 0 ? sec(engineWallMs) : 0,
        loudness: sec(loudnessMs),
        retry: sec(retryEngineMs),
        verify: skipQualityGate ? 0 : sec(verifyWallMs),
        write: sec(writeWallMs),
        finalize: sec(finalizeMs),
        total: sec(nowMs() - runStartMs),
      },
      kernel: {
        provider: engine.name ?? UNKNOWN,
        kernelId: telemetry?.kernelId ?? UNKNOWN,
        requestId: telemetry?.requestId ?? UNKNOWN,
        batchIndex: telemetry?.batchIndex ?? options.batchIndex ?? UNKNOWN,
        sessionReused: telemetry?.sessionReused ?? options.sessionReused ?? UNKNOWN,
        queuedSec: Number.isFinite(meter?.queuedMs) ? round1(meter.queuedMs / 1000) : UNKNOWN,
        runningSec: Number.isFinite(meter?.kernelMs) ? round1(meter.kernelMs / 1000) : UNKNOWN,
        loadSec: telemetry?.loadSec ?? UNKNOWN,
        sessionLoadSec: telemetry?.sessionLoadSec ?? UNKNOWN,
        synthSec,
      },
      sceneGen,
      quota: { kaggleWeekly: UNKNOWN, modalMonthly: UNKNOWN, colab: UNKNOWN },
    });
  };

  if (verifyScenes.length === 0 && !cachedNeedsRepair) {
    // #421: full cache hit — skip generation AND re-verification, but route
    // through the shared finalize so the alignment tail still runs. Returning
    // `cachedResults` here is how the second run of a pipeline silently lost
    // its subtitles.
    startLedger();
    const finalizeStartMs = nowMs();
    const finalResults = await finalizeTtsResults(scenes, cachedResults, [], outputDir, {
      runAlignment,
      useCache,
      keyEntities: qualityGateOptions.keyEntities,
      prof: tprof,
    });
    finishLedger(finalResults, nowMs() - finalizeStartMs);
    return finalResults;
  }

  // The primary round writes DIRECTLY into the audio dir, unlike the regen
  // rounds below (#423): `toGenerate` holds only scenes with no reusable take
  // on disk (approved scenes are never regenerated), so there is nothing to
  // protect; engines derive per-pipeline identity from this path (Kaggle slug,
  // #267) and keep per-call bookkeeping under it (`.kaggle-kernel`, #420).
  //
  // #953: state the spend BEFORE the batch. The plan already knew which scenes
  // missed and why; printing it only after generation (or only as an aggregate)
  // is how a one-line edit silently bought a full cold start.
  startLedger();
  if (toGenerate.length > 0) {
    const spendReport = buildTtsPlan({ engine, scenes, plan, useCache });
    for (const line of formatPendingGenerationLog(spendReport)) console.log(line);
  }
  if (hookAuditionClones) {
    console.log(
      `  🎧 Hook audition: scene ${hookAuditionScene.id} × ${hookAuditionClones.length} take(s) ` +
        `in the same batch (HOOK_AUDITION=1)`,
    );
  }
  let generatedResults = [];
  if (toGenerate.length > 0) {
    const engineStartMs = nowMs();
    generatedResults = await engine.generate(pendingBatch, outputDir, {
      // #1514: the engine reports its own local post-process segment back, so
      // the remainder (push / queue / kernel / download) can be stated as its
      // own span instead of being folded into "engine returned".
      onSpan: (name, durationMs) => {
        if (name === "tts-loudness") loudnessMs += durationMs;
      },
      ...(options.queueFallbackCheck ? { queueFallbackCheck: options.queueFallbackCheck } : {}),
    });
    engineWallMs = nowMs() - engineStartMs;
    const telemetry =
      typeof engine.getSessionTelemetry === "function" ? engine.getSessionTelemetry() : null;
    const meter = readKagglePollMeter(outputDir, {
      kernelId: telemetry?.kernelId ?? null,
      sinceMs: runWallStartMs,
    });
    const engineExclusiveMs = engineWallMs - loudnessMs;
    recordSpan(tprof, "tts-engine", engineExclusiveMs, {
      ...voice,
      scenes: pendingBatch.length,
      derivation: "engine wall − post-process",
      engineWallMs: Math.round(engineWallMs),
      queueMs: meter?.queuedMs ?? null,
      kernelMs: meter?.kernelMs ?? null,
    });
    recordSpan(tprof, "tts-loudness", loudnessMs, { ...voice, scenes: pendingBatch.length });

    if (hookAuditionClones) {
      const cloneIds = new Set(hookAuditionClones.map((clone) => String(clone.id)));
      const takeResults = generatedResults.filter((r) => cloneIds.has(String(r.sceneId)));
      const otherResults = generatedResults.filter((r) => !cloneIds.has(String(r.sceneId)));
      const stamp = String(options.runId ?? Date.now()).replace(/[^0-9A-Za-z_-]/g, "-");
      const winner = selectHookAuditionTake({
        hook: hookAuditionScene,
        requestedTakes: hookAuditionClones.length,
        takeResults,
        outputDir,
        measure: options.hookAuditionMeasure ?? measureTakeAcoustics,
        log: (line) => console.log(line),
        stamp,
      });
      if (winner) {
        // Keep the contract that every caller (gate, finalize) receives the
        // run's results in scene order; the audition batch returned body scenes
        // before the hook clone winner.
        generatedResults = [...otherResults, winner].sort((a, b) => a.sceneId - b.sceneId);
        console.log(
          `  🎧 Hook audition: take ${winner.audition.winnerIndex}/${winner.audition.usable} selected` +
            (winner.audition.fallback ? ` (${winner.audition.fallback})` : ""),
        );
      } else {
        // No clone audio at all (engine drop / download failure): fall back to
        // the ordinary single take. This is the only path that pays a second
        // batch, and it is the path that would have been the whole run before
        // the audition existed.
        console.warn(
          `  ⚠️ Hook audition returned no usable take — regenerating scene ${hookAuditionScene.id} normally`,
        );
        const [fallback] = await engine.generate([hookAuditionScene], outputDir, {});
        generatedResults = [...otherResults, ...(fallback ? [fallback] : [])].sort(
          (a, b) => a.sceneId - b.sceneId,
        );
      }
    }
  }

  // ── Step: TTS Quality Gate & Self-Healing Loop (#225, #230) ──
  // Candidates join the same verification path as fresh takes: their audio
  // exists, so the gate + pacing ladder re-check them locally (no GPU).
  let validatedResults = [...generatedResults, ...candidateResults];

  // Native speed that produced each take on disk, keyed by the RESULT object.
  // Settling must key the cache on the take that EXISTS — keying by scene id
  // would let a compensation override (applied after the original take was
  // generated) label the original take with a key it can never hit (#423).
  const speedByResult = new Map();
  for (const res of validatedResults) {
    const scene = scenes.find((s) => s.id === res.sceneId);
    if (!scene) continue;
    // A candidate carries the speed that produced the take on disk (#252) —
    // re-promotion must keep it, or a compensated take gets relabelled 1.0x.
    const fromPlan = candidateSpeedById.get(res.sceneId);
    speedByResult.set(res, Number.isFinite(fromPlan) ? fromPlan : resolveSceneSpeed(scene));
  }

  // #423: sceneId → {result, evaluation} for the take currently on disk. Every
  // gate run refreshes it; an ACCEPTED reroll/compensation take replaces its
  // entry (a failed replacement never does — the original take's verdict
  // stands). Settling reads this map: passed → approved, else candidate.
  const verdictByScene = new Map();
  const recordVerdicts = (results, evaluations) => {
    for (const ev of evaluations ?? []) {
      const result = results.find((r) => r.sceneId === ev.sceneId);
      if (result) verdictByScene.set(ev.sceneId, { result, evaluation: ev });
    }
  };

  /** Write one take's trust state: approved when verified, else candidate. */
  const settleTake = (result, evaluation, fallbackReason) => {
    const scene = scenes.find((s) => s.id === result.sceneId);
    if (!scene) return;
    const speed = speedByResult.get(result) ?? resolveSceneSpeed(scene);
    // #704: the cache identity belongs to the take that EXISTS on disk — a
    // local-fallback take was produced by f5-mlx, so its key and meta must name
    // f5-mlx, not the main engine that failed it. This is provenance, not a
    // cross-run hit path: the next run plans against the MAIN engine's key, so
    // an F5 fallback take is never reused as an MLX hit (a different timbre
    // cannot be pinned into the cache for good).
    const takeEngine = result.engine ?? engine;
    const meta = {
      key: sceneCacheKey(takeEngine, scene, speed),
      duration: result.duration,
      engine: takeEngine.name,
      // #1599: keep how the duration was obtained on the take's sidecar — an
      // estimate is a timeline risk the next run must be able to see.
      ...(result.durationMethod ? { durationMethod: result.durationMethod } : {}),
      ...(result.fallbackFrom ? { fallbackFrom: result.fallbackFrom } : {}),
      // #1654: provenance for an audition-selected take. It does NOT enter the
      // cache key — the key remains engine+text+speed, so a same-content re-run
      // can still reuse the approved take. The field is only a trace of how
      // this take was chosen.
      ...(result.audition ? { audition: result.audition } : {}),
      audioPath: result.audioPath,
      ttsSpeed: speed,
    };
    if (evaluation?.passed) {
      if (!writeSceneMeta(outputDir, result.sceneId, meta)) {
        // Only reachable when the audio file is gone — the gate flags that as
        // a missing-audio failure, so surface the mismatch instead of letting
        // a "passed" take disappear from the cache silently.
        console.warn(
          `  ⚠️ Scene ${result.sceneId}: approved take has no audio at ${result.audioPath} — ` +
            `cache entry not written`,
        );
      }
    } else {
      writeCandidateSceneMeta(outputDir, result.sceneId, {
        ...meta,
        reason: evaluation ? `gate-failed:${evaluation.failureClass || "unknown"}` : fallbackReason,
      });
    }
  };

  /**
   * Settle every take the run holds (idempotent; last verdict wins). A take
   * with no verdict at all — the gate itself errored before evaluating it —
   * is recorded as an unverified candidate, not left meta-less: the bytes are
   * on disk, so the next run must re-verify them locally instead of paying
   * for them again.
   */
  const settleTakes = () => {
    if (!useCache) return;
    for (const res of validatedResults) {
      const verdict = verdictByScene.get(res.sceneId);
      settleTake(res, verdict?.evaluation ?? null, "gate-error");
    }
  };

  /** Settle takes the gate never evaluated (skipped / fake engine). */
  const settleTakesAsCandidates = (reason) => {
    if (!useCache) return;
    for (const res of validatedResults) settleTake(res, null, reason);
  };

  // #704: the LATEST gate report, hoisted out of the gate block so the local
  // fallback sees every scene the gate currently rejects — not just the
  // scene(s) the (earlier) block error happened to name.
  let gateReport = null;
  // Self-heal round counter (#271). Lives outside the gate block because the
  // pacing ladder can also run AFTER the local fallback (#820), and its
  // fail-closed messages report how many take rounds the run paid for.
  let attempt = 1;

  // #786: a repaired scene may have started from an approved cache hit.
  // finalizeTtsResults prefers the cache hit, so the stale entry must go once
  // the replacement take is accepted — otherwise the run would ship the old
  // audio after paying to regenerate it.
  const dropCachedHit = (sceneId) => {
    cachedResults = cachedResults.filter((r) => r.sceneId !== sceneId);
  };

  /**
   * #1514: regenerate a scene batch inside the gate loop (self-heal / pacing)
   * with the same metering as the primary round. `tts-engine-retry` is
   * subtracted from `tts-verify`, or a run whose gate bought a second cold
   * kernel would report that kernel's minutes as verification cost.
   */
  const runRetryBatch = async (batch) => {
    const startMs = nowMs();
    try {
      return await batch;
    } finally {
      const wallMs = nowMs() - startMs;
      retryEngineMs += wallMs;
      recordSpan(tprof, "tts-engine-retry", wallMs, {
        ...voice,
        engineWallMs: Math.round(wallMs),
        note: "gate-loop regeneration batch (wall incl. engine post-process)",
      });
    }
  };

  /**
   * The #252/#271 pacing ladder, re-entrant since #820.
   *
   * Plans repairs from the LATEST verdicts (`gateReport` overlaid with
   * `verdictByScene` and the cached-take measurements), regenerates the
   * affected scenes on the MAIN engine into staging, and accepts only takes
   * that pass the gate. The normal flow calls it once; the local-fallback path
   * calls it AGAIN after replacing the failing takes, because the fail-closed
   * block that triggered the fallback had short-circuited the ladder — a scene
   * that PASSED the gate below the compensation trigger would otherwise ship
   * at its measured speed (#820).
   *
   * Re-entrancy rules:
   *  - takes the local fallback produced are EXCLUDED from planning: F5 speaks
   *    at its natural pace and never consumes `scene.ttsSpeed`, so a
   *    compensation plan for one could only hand the scene back to the engine
   *    that just failed it;
   *  - an accepted compensation records its take AND its speed, so a second run
   *    short-circuits ("already at X") instead of paying for the same take
   *    twice;
   *  - the #271 fail-closed invariant reads the LATEST verdicts, not the raw
   *    report: after a fallback the report still names the repaired scenes, and
   *    judging those as unplanned would block a run whose audio is already
   *    fixed.
   *
   * @returns {Promise<{stranded: Array<{sceneId: number, wpm: number, reason: string}>}>}
   *   `stranded` = takes that still ship below the speed this run planned for
   *   them, each with the reason the ladder could not lift it. Both callers
   *   warn (#820 fallback path, #925 normal path).
   */
  const runPacingLadder = async () => {
    const { planPacingResponses, planPacingResponse } = await import("./pacing.mjs");
    const { runTtsQualityGate } = await import("./quality-gate.mjs");

    // #786: cached approved takes join the ladder with their measured WPM —
    // otherwise the finished hook (#244 floor) and the >225 ceiling only ever
    // applied to takes generated in this very run.
    const latest = latestEvaluationsByScene({
      gateReport,
      verdictByScene,
      extraEvaluations: cachedPacing?.evaluations ?? [],
    });
    const fallbackTakeIds = new Set(
      validatedResults.filter((r) => r.fallbackFrom).map((r) => r.sceneId),
    );
    // F5 takes leave the planning set entirely: they are not planned for, so
    // they must not be judged for having no plan either (the #271 invariant
    // below reads this same set).
    const planningEvaluations = [...latest.values()].filter((e) => !fallbackTakeIds.has(e.sceneId));
    const pacing = planPacingResponses(
      [...verifyScenes, ...(cachedPacing?.scenes ?? [])],
      planningEvaluations,
    );
    for (const note of pacing.advisory) {
      console.warn(`  💬 [Pacing] ${note}`);
    }

    // #271 fail-closed invariant: every gate-failed pacing-class scene that
    // reaches this point must own a repair plan. One the ladder could not
    // plan (e.g. no usable WPM measurement) would otherwise ship the take the
    // gate already rejected.
    const plannedIds = new Set([...pacing.compensations, ...pacing.rerolls].map((p) => p.scene.id));
    const unplanned = planningEvaluations.filter(
      (e) => !e.passed && e.failureClass === FAILURE_CLASS.PACING && !plannedIds.has(e.sceneId),
    );
    if (unplanned.length > 0) {
      throw pacingFloorBlockError(
        unplanned
          .map((e) => `scene ${e.sceneId} (${e.wpm ?? "unknown"} WPM, no repair plan)`)
          .join("; "),
        unplanned.map((e) => ({ sceneId: e.sceneId })),
      );
    }

    // #423: a PASSING take is shippable by definition, so the loop never
    // regenerates it at a speed it already meets (or below). This is the
    // candidate path: its bytes were generated at a recorded speed (e.g. a
    // 1.2x hook) and the ladder's floor must not "compensate" it down to a
    // slower take at GPU cost. A gate-REJECTED take is excluded — it has to
    // be repaired or fail closed, never kept.
    // Speed of the take that currently ships, per scene — that is what lets
    // "already at 1.1x" short-circuit instead of re-compensating every run
    // (#786: cached approved takes carry their recorded speed). Kept up to date
    // as this ladder accepts takes, so one map serves three readers: the
    // short-circuit below, the #786 hook-floor warning, and the #925 stranded
    // readout at the end.
    const shippedSpeedByScene = new Map(
      cachedResults.filter((r) => Number.isFinite(r.ttsSpeed)).map((r) => [r.sceneId, r.ttsSpeed]),
    );
    for (const res of validatedResults) {
      const speed = speedByResult.get(res);
      if (Number.isFinite(speed)) shippedSpeedByScene.set(res.sceneId, speed);
    }
    const compensationsToRun = [];
    // #820 + #925: why a take still ships below the ladder's plan — surfaced
    // as the "stranded" warning by both callers.
    const strandReasons = new Map();
    for (const c of pacing.compensations) {
      const current = shippedSpeedByScene.get(c.scene.id);
      if (c.originalPassed !== false && Number.isFinite(current) && c.speed <= current + 1e-9) {
        console.log(
          `  ⏭️ [Pacing Loop] Scene ${c.scene.id} take already at ${current.toFixed(2)}x ` +
            `(planned ${c.speed.toFixed(2)}x) — keeping the verified take`,
        );
        strandReasons.set(c.scene.id, `already at ${current.toFixed(2)}x`);
        continue;
      }
      compensationsToRun.push(c);
    }

    const regenScenes = [
      ...compensationsToRun.map((c) => {
        c.scene.ttsSpeed = c.speed; // consumed by resolveSceneSpeed → engine manifest + cache key
        return c.scene;
      }),
      ...pacing.rerolls.map((r) => r.scene),
    ];
    if (regenScenes.length > 0) {
      const summary = [
        ...compensationsToRun.map(
          (c) =>
            `scene ${c.scene.id} ${c.measuredWpm}→${Math.round(c.measuredWpm * c.speed)} WPM @ ${c.speed.toFixed(2)}x`,
        ),
        ...pacing.rerolls.map(
          (r) => `scene ${r.scene.id} ${r.measuredWpm} WPM > ${WPM_HARD_CEILING} → reroll`,
        ),
      ].join("; ");
      console.log(
        `  🔁 [Pacing Loop] Regenerating ${regenScenes.length} scene(s) from measured WPM: ${summary}`,
      );

      let regenResults = [];
      // #423: compensation/reroll takes regenerate into staging; only an
      // accepted take is promoted into the audio directory.
      const pacingStaging = createRegenStaging(outputDir);
      try {
        try {
          regenResults = await runRetryBatch(engine.generate(regenScenes, pacingStaging));
        } catch (err) {
          console.warn(`  ⚠️ [Pacing Loop] Regeneration error: ${err.message}`);
        }

        // #925: a planned scene with NO result is an infrastructure failure,
        // not a verdict that the repair was unnecessary. The loop below only
        // sees what came back, so the missing set is computed first and judged
        // after the returned takes. Dropping the override before any throw
        // keeps settleTakes keyed on the take actually on disk (1.0x).
        const returnedIds = new Set(regenResults.map((res) => res.sceneId));
        const unwrittenCompensationIds = new Set();
        const missingRerolls = pacing.rerolls.filter((r) => !returnedIds.has(r.scene.id));
        for (const c of compensationsToRun) {
          if (!returnedIds.has(c.scene.id)) delete c.scene.ttsSpeed;
        }

        if (regenResults.length > 0) {
          const regenGate = await runTtsQualityGate(regenScenes, regenResults, qualityGateOptions);
          for (const res of regenResults) {
            const evalRes = regenGate.evaluations.find((e) => e.sceneId === res.sceneId);
            const scene = regenScenes.find((s) => s.id === res.sceneId);
            const rerolled = pacing.rerolls.find((r) => r.scene.id === res.sceneId);
            const compensation = compensationsToRun.find((c) => c.scene.id === res.sceneId);
            if (rerolled) {
              const measured = evalRes?.wpm ?? rerolled.measuredWpm;
              if (evalRes?.passed && measured <= WPM_HARD_CEILING) {
                acceptRegenTake(outputDir, res);
                dropCachedHit(res.sceneId);
                replaceResult(validatedResults, res);
                verdictByScene.set(res.sceneId, { result: res, evaluation: evalRes });
                const speed = resolveSceneSpeed(scene);
                speedByResult.set(res, speed);
                shippedSpeedByScene.set(res.sceneId, speed);
                console.log(
                  `  ✅ [Pacing Loop] Scene ${res.sceneId} reroll healed: ${measured} WPM ≤ ${WPM_HARD_CEILING}`,
                );
              } else {
                throw pacingHardBlockError(
                  `scene ${res.sceneId} still measures ${measured} WPM after a reroll ` +
                    `(first take ${rerolled.measuredWpm} WPM)`,
                );
              }
            } else if (evalRes?.passed) {
              acceptRegenTake(outputDir, res);
              dropCachedHit(res.sceneId);
              replaceResult(validatedResults, res);
              verdictByScene.set(res.sceneId, { result: res, evaluation: evalRes });
              const speed = resolveSceneSpeed(scene);
              speedByResult.set(res, speed);
              shippedSpeedByScene.set(res.sceneId, speed);
              console.log(`  ✅ [Pacing Loop] Scene ${res.sceneId} compensated take accepted`);
            } else if (compensation && compensation.originalPassed === false) {
              // #271: the compensated take still fails AND the take it would
              // replace had already been rejected by the gate — nothing
              // shippable is left, so fail closed rather than fall back. Report
              // the family the COMPENSATED take actually failed in: a 1.2x take
              // can come back truncated, and "trim the script" is the wrong
              // remedy for that.
              if (evalRes?.failureClass === FAILURE_CLASS.ACOUSTIC) {
                throw acousticBlockError(
                  [
                    {
                      sceneId: res.sceneId,
                      issues: evalRes.issues?.length ? evalRes.issues : ["acoustic failure"],
                    },
                  ],
                  attempt + 1,
                );
              }
              throw pacingFloorBlockError(
                `scene ${res.sceneId} measured ${compensation.measuredWpm} WPM, compensated at ` +
                  `${compensation.speed.toFixed(2)}x → still failing ` +
                  `(${evalRes?.issues?.join(", ") || "gate fail"})`,
                [{ sceneId: res.sceneId }],
              );
            } else if (
              compensation &&
              evalRes?.failureClass === FAILURE_CLASS.ACOUSTIC &&
              !hasAudioBytes(res.audioPath)
            ) {
              // #925: the engine returned an entry but no audio bytes reached
              // the staging dir (download failed / kernel wrote nothing). The
              // gate reports that as an acoustic failure, yet this is not a
              // synthesized-take verdict — it is the same "take was never
              // produced" infra failure as a missing result. Route it to the
              // missing-take block, not to the #252 fall-back-to-old-take path.
              delete scene.ttsSpeed;
              unwrittenCompensationIds.add(compensation.scene.id);
              console.warn(
                `  ⚠️ [Pacing Loop] Scene ${res.sceneId} produced no audio bytes — ` +
                  `treating the compensation round as failed`,
              );
            } else {
              // #252: a compensation of a gate-PASSED take may fall back to it —
              // that take is shippable by definition. Drop the override so the
              // cache meta stays consistent with the audio actually shipped.
              delete scene.ttsSpeed;
              strandReasons.set(res.sceneId, "the compensated take was rejected by the gate");
              console.warn(
                `  ⚠️ [Pacing Loop] Scene ${res.sceneId} compensation take failed the gate ` +
                  `(${evalRes?.issues?.join(", ") || "unknown"}) — keeping the original take`,
              );
              // #786: say it out loud when the take we fall back to is below
              // the #244 hook floor. This is the one path where a finished
              // hook can still ship under 1.1x: the floor asked for a faster
              // take, the faster take failed the gate, and the approved audio
              // is all we have. Next run retries (the cache hit keeps its 1.0x
              // speed, so the ladder asks again), but the log must not read
              // like a normal fallback.
              const shipped = shippedSpeedByScene.get(res.sceneId);
              if (
                (scene.refStyle || scene.visualType) === "hook" &&
                Number.isFinite(shipped) &&
                shipped < HOOK_MIN_SPEED
              ) {
                console.warn(
                  `  ⚠️ [Pacing Loop] Scene ${res.sceneId} is a hook and ships at ` +
                    `${shipped.toFixed(2)}x, below the ${HOOK_MIN_SPEED}x floor — ` +
                    `the only faster take was rejected by the gate`,
                );
              }
            }
          }
        }

        // #925 fail-closed: the round could not produce every planned take.
        // A rerolled scene keeps its >225 audio, and a compensation of a
        // gate-REJECTED take has no shippable fallback — both were already
        // blocks. New here: a compensation of a gate-PASSED take with no new
        // audio no longer ships at the speed the plan rejected.
        const missingCompensations = compensationsToRun.filter(
          (c) => !returnedIds.has(c.scene.id) || unwrittenCompensationIds.has(c.scene.id),
        );
        if (missingRerolls.length > 0) {
          throw pacingHardBlockError(
            missingRerolls
              .map((r) => `scene ${r.scene.id} (${r.measuredWpm} WPM, reroll produced no audio)`)
              .join("; "),
          );
        }
        const unfixable = missingCompensations.filter((c) => c.originalPassed === false);
        if (unfixable.length > 0) {
          throw pacingFloorBlockError(
            unfixable
              .map(
                (c) => `scene ${c.scene.id} (${c.measuredWpm} WPM, compensation produced no audio)`,
              )
              .join("; "),
            unfixable.map((c) => ({ sceneId: c.scene.id })),
          );
        }
        if (missingCompensations.length > 0) {
          throw pacingCompensationBlockError(
            missingCompensations
              .map(
                (c) =>
                  `scene ${c.scene.id} (${c.measuredWpm} WPM → ${c.speed.toFixed(2)}x, ` +
                  `gate-passing source take would ship unrepaired)`,
              )
              .join("; "),
            missingCompensations.map((c) => ({ sceneId: c.scene.id })),
          );
        }
      } finally {
        cleanupRegenStaging(pacingStaging);
      }
    }

    // #820 + #925: what still ships below what the ladder planned for it, and
    // why — computed from the FINAL verdicts so an accepted compensation clears
    // its scene. Membership is the union of two readouts of the same failure:
    // the take still measures below the 150 WPM trigger (#820), or it ships
    // below the speed the plan asked for — the #244 hook floor compensates an
    // ENTIRELY in-band hook, and that case used to be invisible here (#925).
    const finalEvaluations = latestEvaluationsByScene({
      gateReport,
      verdictByScene,
      extraEvaluations: cachedPacing?.evaluations ?? [],
    });
    const sceneById = new Map(
      [...verifyScenes, ...(cachedPacing?.scenes ?? [])].map((s) => [s.id, s]),
    );
    const stranded = [];
    for (const evaluation of finalEvaluations.values()) {
      if (evaluation?.passed !== true || !Number.isFinite(evaluation.wpm)) continue;
      const scene = sceneById.get(evaluation.sceneId);
      if (!scene) continue;
      const plan = planPacingResponse(scene, evaluation.wpm);
      if (plan.action !== "compensate") continue;
      const belowTrigger = evaluation.wpm < WPM_COMPENSATE_BELOW;
      const shipped = shippedSpeedByScene.get(evaluation.sceneId);
      const belowPlannedSpeed = !Number.isFinite(shipped) || shipped < plan.speed - 1e-9;
      if (!belowTrigger && !belowPlannedSpeed) continue;
      const res = validatedResults.find((r) => r.sceneId === evaluation.sceneId);
      const reason = res?.fallbackFrom
        ? `${res.engine?.name ?? "local-fallback"} take — that engine speaks at its natural pace`
        : (strandReasons.get(evaluation.sceneId) ?? "no further compensation available");
      stranded.push({ sceneId: evaluation.sceneId, wpm: evaluation.wpm, reason });
    }
    return { stranded };
  };

  /**
   * #704: repair fail-closed CosyVoice3-MLX takes on the local F5-MLX engine.
   *
   * The repair targets are the UNION of the block error's scenes and every
   * still-rejected scene in the latest verdicts (gate report overlaid with
   * `verdictByScene`), MINUS scenes whose latest verdict passes — see
   * selectLocalFallbackTargets(), which owns that decision. The acoustic block
   * is raised BEFORE the pacing loop runs, so a run can hold an acoustic
   * failure on one scene and an uncompensated pacing-floor failure on another;
   * regenerating only the acoustic scene would let the slow take ship
   * (fail-open). The verdict overlay matters for the other direction: the
   * pacing loop repairs scene-by-scene, and `gateReport` is stale for any
   * compensation accepted after its last re-gate — re-generating a scene that
   * is already fixed burns a minute and can turn a repaired run into a block.
   *
   * All targets are regenerated into staging. The fallback takes are accepted
   * ONLY when every one of them passes the same Quality Gate AND stays at or
   * below the WPM hard ceiling. The block that got us here fired BEFORE the
   * pacing ladder could apply the 225 ceiling to the whole set, so a take that
   * already passed the gate can still be over it; that veto must happen here
   * (inside selectLocalFallbackTargets) or a repaired run would ship a rushed
   * take. Once the takes are promoted, the pacing ladder RE-RUNS over the
   * merged set (#820): the block had short-circuited it, and a scene that
   * passed the gate below the compensation trigger would otherwise ship at its
   * measured speed. Any failure (unrepairable failure family, engine
   * unavailable, short batch, rejected take, exception) returns false and the
   * caller rethrows the original block; a fail-closed error from the ladder
   * re-run propagates instead, because it names the take that actually blocks
   * now (defensive: the promotion criteria above leave no failing take for the
   * re-run to block on). This path can rescue a run — it must never weaken the
   * fail-closed contract.
   *
   * Approved cache hits never enter `gateReport`; their WPM lives in
   * `cachedPacing.evaluations` (#786). They join the decision set too, or a
   * rushed approved take would be exempt from the 225 veto exactly like a
   * rushed freshly-gated one (#704).
   *
   * @param {Error} gateErr - the fail-closed error from the gate block
   * @returns {Promise<boolean>} true when replacement takes were accepted
   * @throws {Error} a fail-closed error raised by the ladder re-run — it
   *   replaces the original block (see above)
   */
  const attemptLocalFallback = async (gateErr) => {
    // Reachable only when the main engine is already cosyvoice3-mlx (a forced
    // TTS_ENGINE=cosyvoice3-mlx), so it can never downgrade a CUDA run: the
    // automatic chain is CUDA-only since 2026-12-06.
    if (!shouldAttemptLocalFallback({ engineName: engine.name, err: gateErr })) return false;

    // #704: the LATEST verdicts decide which failures are still real — a scene
    // repaired by an accepted compensation is not a fallback target.
    const { ok, sceneIds } = selectLocalFallbackTargets({
      gateReport,
      gateErr,
      verdictByScene,
      extraEvaluations: cachedPacing?.evaluations ?? [],
    });
    if (!ok) return false;

    const failedSceneIds = new Set(sceneIds);
    const fallbackScenes = verifyScenes.filter((s) => failedSceneIds.has(s.id));
    if (fallbackScenes.length === 0) return false;

    let fallbackEngine = null;
    try {
      fallbackEngine = await createF5MLXEngine();
    } catch (err) {
      console.warn(
        `  ⚠️ [TTS Local Fallback] f5-mlx init failed: ${err.message} — keeping the original block`,
      );
      return false;
    }
    if (!fallbackEngine) {
      console.warn(
        `  ⚠️ [TTS Local Fallback] f5-mlx is not available — keeping the original block. ` +
          `Install F5-TTS-MLX in ~/.video-tts-env, or set TTS_DISABLE_LOCAL_FALLBACK=1 to skip the attempt.`,
      );
      return false;
    }

    const staging = createRegenStaging(outputDir);
    try {
      let fallbackResults = [];
      try {
        fallbackResults = await fallbackEngine.generate(fallbackScenes, staging);
      } catch (err) {
        console.warn(
          `  ⚠️ [TTS Local Fallback] f5-mlx generation failed: ${err.message} — keeping the original block`,
        );
        return false;
      }

      // Every failed scene must come back — a short batch is not a repair.
      const returnedIds = new Set(fallbackResults.map((r) => r.sceneId));
      const covered =
        returnedIds.size === failedSceneIds.size &&
        [...failedSceneIds].every((id) => returnedIds.has(id));
      if (!covered) {
        console.warn(
          `  ⚠️ [TTS Local Fallback] f5-mlx returned ${returnedIds.size}/${failedSceneIds.size} ` +
            `scene(s) (${[...returnedIds].join(", ") || "none"}) — keeping the original block`,
        );
        return false;
      }

      const { runTtsQualityGate } = await import("./quality-gate.mjs");
      // F5 has no instruct resolver — never reuse the main engine's (#270).
      const fallbackGateOptions = {
        ...qualityGateOptions,
        instructForScene: fallbackEngine.instructForScene ?? null,
      };
      const fallbackGate = await runTtsQualityGate(
        fallbackScenes,
        fallbackResults,
        fallbackGateOptions,
      );

      // All-or-nothing: one rejected fallback take promotes nothing, and the
      // original fail-closed error stands.
      //
      // #704: the pacing ladder has NOT run on the acoustic path (the block is
      // raised before it), and a fallback take never passes through it either.
      // The ceiling therefore belongs in the acceptance criterion: an F5 take
      // that clears the gate but still speaks over 225 WPM is rushed audio
      // (#246) and must not be promoted.
      const rejected = fallbackResults.filter((res) => {
        const evalRes = fallbackGate.evaluations.find((e) => e.sceneId === res.sceneId);
        return !evalRes?.passed || (Number.isFinite(evalRes.wpm) && evalRes.wpm > WPM_HARD_CEILING);
      });
      if (rejected.length > 0) {
        for (const res of rejected) {
          const evalRes = fallbackGate.evaluations.find((e) => e.sceneId === res.sceneId);
          if (evalRes?.passed) {
            // Only the hard-ceiling clause can reject a passing evaluation.
            console.warn(
              `  ❌ [TTS Local Fallback] Scene ${res.sceneId} f5-mlx take passed the gate but ` +
                `measures ${evalRes.wpm} WPM (> ${WPM_HARD_CEILING} hard ceiling) — not promoting`,
            );
          } else {
            console.warn(
              `  ❌ [TTS Local Fallback] Scene ${res.sceneId} f5-mlx take rejected: ` +
                `${(evalRes?.issues ?? []).join("; ") || "no evaluation"}`,
            );
          }
        }
        console.warn(`  ⚠️ [TTS Local Fallback] no take promoted — keeping the original block`);
        return false;
      }

      // The takes are ACCEPTED here (they passed the fallback gate above), so
      // they are promoted and recorded before the ladder re-run: the re-run
      // plans over the merged set, and a scene F5 just repaired must not be
      // planned against the take it replaced. A re-run that then fails closed
      // aborts a run whose repaired audio is already on disk — deliberate: the
      // take passed every criterion this path owns, and the per-engine cache key
      // keeps it from being reused by the next (main-engine) run.
      for (const res of fallbackResults) {
        const evalRes = fallbackGate.evaluations.find((e) => e.sceneId === res.sceneId);
        acceptRegenTake(outputDir, res);
        // Cache identity follows the take's REAL engine (see settleTake).
        res.engine = fallbackEngine;
        res.fallbackFrom = engine.name;
        // F5 speaks at its natural pace — scene.ttsSpeed is not consumed.
        res.ttsSpeed = 1.0;
        replaceResult(validatedResults, res);
        verdictByScene.set(res.sceneId, { result: res, evaluation: evalRes });
        speedByResult.set(res, 1.0);
      }

      console.warn(
        `\n  🚨 [TTS Local Fallback] ${engine.name} failed for scene(s) ` +
          `${fallbackResults.map((r) => r.sceneId).join(", ")} — regenerated with ` +
          `${fallbackEngine.name} and accepted. Voice may differ from the rest of the video.`,
      );

      // #820: the fail-closed block short-circuited the pacing ladder, and the
      // fallback just replaced the takes that caused it. Re-run the ladder over
      // the merged set — a scene that PASSED the gate below the compensation
      // trigger (the surviving scenes) must still be compensated, or block with
      // an explicit reason. The fallback's own takes are excluded inside the
      // ladder: F5 speaks at its natural pace and never consumes scene.ttsSpeed.
      attempt += 1; // the F5 round is another generated-take round
      const { stranded } = await runPacingLadder();
      warnStrandedTakes(stranded);
      return true;
    } catch (err) {
      // #820: a fail-closed error from the ladder re-run is the CURRENT reason
      // the run cannot proceed — the original block names takes the fallback
      // already repaired, so it must not mask it.
      if (err?.failClosed) throw err;
      console.warn(
        `  ⚠️ [TTS Local Fallback] unexpected error: ${err.message} — keeping the original block`,
      );
      return false;
    } finally {
      cleanupRegenStaging(staging);
    }
  };

  if (!skipQualityGate) {
    // #1514: `tts-verify` = this block minus the cache settle it owns; the
    // settle is recorded as `tts-write`. Both close in the block's finally so
    // an aborted run (hard block / gate error) still shows where time went.
    const verifyStartMs = nowMs();
    let cacheWriteMs = 0;
    try {
      const { runTtsQualityGate } = await import("./quality-gate.mjs");
      gateReport = await runTtsQualityGate(verifyScenes, validatedResults, qualityGateOptions);
      recordVerdicts(validatedResults, gateReport.evaluations);

      // If any scene failed Quality Gate and retry is enabled
      const maxRetries = options.maxRetries ?? parseInt(process.env.TTS_RETRY_COUNT || "2", 10);
      // `attempt` lives outside the gate block — the pacing ladder reads it too
      // (#820), and both paths must see the same count.
      // #271: pacing-class failures do NOT consume the reroll budget. A reroll
      // regenerates the same text at the same speed, so it cannot lift WPM — it
      // only burns remote GPU time. Those takes belong to the compensation loop
      // below.
      // #415 ①: infra failures are non-retryable for the same reason — the
      // verifier itself is down, so a reroll cannot change the verdict.
      const isRetryable = (e) =>
        !e.passed &&
        e.failureClass !== FAILURE_CLASS.PACING &&
        e.failureClass !== FAILURE_CLASS.INFRA;
      while (!gateReport.passed && attempt <= maxRetries) {
        const failedSceneIds = new Set(
          gateReport.evaluations.filter(isRetryable).map((e) => e.sceneId),
        );
        if (failedSceneIds.size === 0) break; // only pacing-class left → compensation loop
        console.warn(
          `\n  🔄 [TTS Self-Healing Loop] Attempt ${attempt}/${maxRetries}: Regenerating ${failedSceneIds.size} failed scene(s)...`,
        );
        const retryScenes = verifyScenes.filter((s) => failedSceneIds.has(s.id));

        let retryResults = [];
        // #423: rerolls regenerate into staging — a take that fails the gate
        // must not overwrite the audio already on disk. The cleanup is in a
        // `finally`: a gate crash must not leave paid bytes in a staging dir
        // inside the audio output.
        const retryStaging = createRegenStaging(outputDir);
        try {
          try {
            retryResults = await runRetryBatch(engine.generate(retryScenes, retryStaging));
          } catch (err) {
            console.warn(`  ⚠️ Retry generation error: ${err.message}`);
          }

          if (retryResults.length > 0) {
            const retryGate = await runTtsQualityGate(
              retryScenes,
              retryResults,
              qualityGateOptions,
            );
            for (const res of retryResults) {
              const evalRes = retryGate.evaluations.find((e) => e.sceneId === res.sceneId);
              if (evalRes && evalRes.passed) {
                acceptRegenTake(outputDir, res);
                const idx = validatedResults.findIndex((g) => g.sceneId === res.sceneId);
                if (idx >= 0) validatedResults[idx] = res;
                else validatedResults.push(res);
                verdictByScene.set(res.sceneId, { result: res, evaluation: evalRes });
                const scene = scenes.find((s) => s.id === res.sceneId);
                if (scene) speedByResult.set(res, resolveSceneSpeed(scene));
              }
            }
          }
        } finally {
          cleanupRegenStaging(retryStaging);
        }

        gateReport = await runTtsQualityGate(verifyScenes, validatedResults, qualityGateOptions);
        recordVerdicts(validatedResults, gateReport.evaluations);
        if (gateReport.passed) {
          console.log(`  🎉 [TTS Self-Healing Loop] All scenes healed and passed Quality Gate!`);
          break;
        }
        attempt++;
      }

      if (!gateReport.passed) {
        const {
          failed,
          infra: infraFailed,
          acoustic: acousticFailed,
          pacing: pacingFailed,
        } = partitionGateFailures(gateReport.evaluations);

        // #415 ①: an unverifiable run stops here. The gate never checked the
        // words, so no take-level repair can make it green — and the reroll
        // budget above is already skipped for this family.
        if (infraFailed.length > 0) {
          throw infraBlockError(infraFailed);
        }

        // #271: acoustic failures get the reroll budget above; once it is spent
        // there is no take worth shipping, so this blocks in BOTH strict and
        // non-strict mode. The old warn-and-continue path here is exactly how a
        // take whose words were wrong reached rendering (#271 现象).
        if (acousticFailed.length > 0) {
          throw acousticBlockError(acousticFailed, attempt);
        }

        // #271: pacing-class failures are handed to the compensation loop below
        // — warn-and-continue is deliberately not used for them either. Only
        // failures the gate did not classify keep the legacy #225 semantics.
        if (pacingFailed.length === 0) {
          const failSummary = failed
            .map((f) => `Scene ${f.sceneId} (${(f.issues || []).join(", ")})`)
            .join("; ");
          const msg = `TTS Quality Gate failed after ${attempt} attempt(s): ${failSummary}`;
          if (options.strictQualityGate || process.env.TTS_STRICT_QUALITY_GATE === "1") {
            throw new Error(msg);
          } else {
            console.warn(`  ⚠️ ${msg} (Continuing in non-strict mode)`);
          }
        } else {
          console.log(
            `  ➡️ [TTS Quality Gate] ${pacingFailed.length} pacing-class scene(s) ` +
              `(slow but phonetically clean) routed to the speed-compensation loop (#271)`,
          );
        }
      }

      // ── Pacing feedback loop (#252 + #271): measured WPM drives repair ──
      // The #235 static pair (hook 1.0 / non-hook 1.2) inverted the energy
      // curve (#246: hook 157 vs narrative 228/257 WPM) and let Scene 5 ship
      // at 257 WPM as a mere warning. Now: gate-passed scenes are classified
      // by MEASURED WPM — below 150 → compensate with scene.ttsSpeed (clamp
      // ≤1.2); above 225 → one reroll (take drift ±10-20%, #234) then HARD
      // BLOCK; in between → keep. #271 extends the same ladder to gate-FAILED
      // pacing-class takes that the loop used to skip outright — that gap is
      // how a slow take shipped with no compensation at all. The ladder itself
      // is hoisted above the gate block (#820): the local-fallback path re-runs
      // it after replacing the failing takes.
      const { stranded } = await runPacingLadder();
      // #925: the normal path now reports stranded takes too (the fallback path
      // always did, #820). A run that never fell back could still end with an
      // in-band hook below its 1.1x floor — the compensation take was rejected
      // — and that used to be a single muted per-scene line.
      warnStrandedTakes(stranded);
    } catch (gateErr) {
      if (gateErr?.failClosed) {
        // #252/#271 acceptance: hard blocks are never downgraded to
        // warning-and-continue (#246 shipped 257 WPM; #271 shipped unrepaired
        // slow takes). `markFailClosed` is the only producer of these errors,
        // so the marker is the whole test. They supersede non-strict mode; the
        // operator escape hatch is TTS_SKIP_QUALITY_GATE=1, which skips the
        // gate block above.
        //
        // #704: CosyVoice3-MLX is the one engine whose bad takes are an engine
        // defect rather than a script defect — the failed scenes get ONE
        // regeneration on the local F5-MLX engine. When that succeeds the run
        // continues (missing-audio guard + finalize below); when it does not,
        // the original block stands untouched.
        if (!(await attemptLocalFallback(gateErr))) throw gateErr;
      } else if (options.strictQualityGate || process.env.TTS_STRICT_QUALITY_GATE === "1") {
        throw gateErr;
      } else {
        console.warn(`  ⚠️ TTS Quality Gate encountered error: ${gateErr.message}`);
      }
    } finally {
      // #423: settle the trust state of every take the run evaluated — on the
      // success path and on every abort path (hard block, unexpected error).
      // A run that dies after paying for GPU takes must leave them
      // re-verifiable, never invisible.
      // #1514: the settle is the `tts-write` substep, not part of verify.
      const settleStartMs = nowMs();
      try {
        settleTakes();
      } catch (err) {
        console.warn(`  ⚠️ TTS cache settle failed: ${err.message}`);
      } finally {
        cacheWriteMs = nowMs() - settleStartMs;
        writeWallMs = cacheWriteMs;
      }
      verifyWallMs = nowMs() - verifyStartMs - cacheWriteMs - retryEngineMs;
      recordSpan(tprof, "tts-verify", verifyWallMs, {
        ...voice,
        scenes: verifyScenes.length,
        attempts: attempt,
        cachedCandidates: candidateResults.length,
        retryEngineMs: Math.round(retryEngineMs),
        derivation: "gate block wall − cache settle − regeneration batches",
      });
      recordSpan(tprof, "tts-write", cacheWriteMs, {
        ...voice,
        scenes: validatedResults.length,
        writes: validatedResults.length,
        note: "cache sidecar settle only; audio materialization happens after step-1-tts",
      });
      // #1515: the verification block is the last consumer that can ask the
      // engine for another take (gate retry / pacing ladder / local fallback
      // all run above). Once it exits — green, hard block or error — the live
      // kernel must stop instead of idling out its timeout and burning quota.
      // #1528: a batch driver serving several videos keeps it open instead and
      // owns the teardown after the last pack.
      if (!options.keepLiveSession) {
        try {
          await engine.endLiveSession?.();
        } catch (err) {
          console.warn(`  ⚠️ [TTS Live] session close failed: ${err.message}`);
        }
      }
    }
  }

  // Cache trust settling (#423) lives with the verification block above:
  //   - `settleTakes()` runs in the block's finally and writes the
  //     approved/candidate state of every evaluated take on every exit path;
  //   - a run whose gate was skipped (fake engine / TTS_SKIP_QUALITY_GATE=1)
  //     never evaluated anything, so its takes are recorded as candidates —
  //     usable, explicitly unverified, re-checked by the next run.
  // Settling happens BEFORE the missing-audio guard below: that guard throws
  // on an incomplete run, and a skip-gate run that aborts there must still
  // leave the takes it paid for re-verifiable, not meta-less.
  if (skipQualityGate) {
    const settleStartMs = nowMs();
    try {
      settleTakesAsCandidates("gate-skipped");
    } catch (err) {
      console.warn(`  ⚠️ TTS cache settle failed: ${err.message}`);
    } finally {
      // #1514: a skip-gate run has no verify substep; its whole local tail is
      // the candidate settle, recorded here so the sum still reconciles.
      writeWallMs = nowMs() - settleStartMs;
      recordSpan(tprof, "tts-write", writeWallMs, {
        ...voice,
        scenes: validatedResults.length,
        writes: validatedResults.length,
        note: "skip-gate candidate settle",
      });
    }
    // A skip-gate run never retries, so a live kernel would idle for nothing.
    if (!options.keepLiveSession) {
      try {
        await engine.endLiveSession?.();
      } catch (err) {
        console.warn(`  ⚠️ [TTS Live] session close failed: ${err.message}`);
      }
    }
  }

  // ── Missing-audio fail-closed guard (#241) ──
  // A scene that ends up with NO audio after generation + self-heal retries
  // must not be silently dropped: the video would render with a missing
  // voiceover segment (ant-lingbot-world-13b run: kernel timeout → non-strict
  // skip). Audio-present quality-gate failures keep the existing strict/
  // non-strict semantics above; absence of audio is always fatal unless the
  // operator explicitly opts out with TTS_ALLOW_PARTIAL_TTS=1.
  if (process.env.TTS_ALLOW_PARTIAL_TTS !== "1") {
    const generatedIds = new Set(validatedResults.map((r) => r.sceneId));
    const missing = verifyScenes.filter((s) => !generatedIds.has(s.id));
    if (missing.length > 0) {
      throw new Error(
        `TTS produced no audio for scene(s) ${missing.map((s) => s.id).join(", ")} ` +
          `after generation and self-heal retries. NOT continuing — a partial render ` +
          `would silently drop voiceover. Fix the failing scene(s) (retry, shorten the ` +
          `text, or set TTS_ENGINE) or set TTS_ALLOW_PARTIAL_TTS=1 to accept a partial run.`,
      );
    }
  }

  // Scene-order merge + alignment tail — shared with the full-cache-hit path
  // above so both exits of this function can never drift apart again (#421).
  const finalizeStartMs = nowMs();
  const finalResults = await finalizeTtsResults(
    scenes,
    cachedResults,
    validatedResults,
    outputDir,
    {
      runAlignment,
      useCache,
      keyEntities: qualityGateOptions.keyEntities,
      prof: tprof,
    },
  );
  finishLedger(finalResults, nowMs() - finalizeStartMs);
  return finalResults;
}
