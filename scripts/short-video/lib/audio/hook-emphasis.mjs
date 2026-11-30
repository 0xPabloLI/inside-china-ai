/**
 * Hook emphasis — a per-video DSP treatment that makes the opening hook
 * sit forward of the body without changing the video's overall loudness.
 *
 * Why this exists (#1654): a TTS take is a random sample. Even with the same
 * text, instruct and speed, a re-generation changes prosody, pauses and
 * dynamics, so the hook's density relative to the body drifts take to take
 * (NIO long vs short: hook −16.3 / −15.9 LUFS, LRA 2.7 / 3.9 LU). The shipped
 * finalize pass (`loudnorm I=-16:TP=-1.5:LRA=11`) only stabilises the WHOLE
 * file; it cannot make the hook consistently prominent. Per-episode re-rolls
 * and fixed seeds were rejected because they do not scale and would freeze
 * mediocre takes into the cache.
 *
 * What it does: split the aligned narration at the hook scene's clip boundary,
 * run the hook segment through a light compressor + presence EQ, then apply a
 * measured makeup gain that lands the hook at `emphasisDb` above its original
 * integrated loudness. The body segment is untouched. The global loudnorm that
 * follows re-normalises the whole file, so the body ends up slightly quieter —
 * that shift is the emphasis, not a loudness change.
 *
 * Why the makeup is measured instead of a constant: a compressor's gain
 * reduction depends on the take's own dynamics. A fixed makeup would make the
 * treatment's strength drift with exactly the variable this ticket is trying
 * to remove. Two short measure passes on the hook segment (before/after the
 * compressor+EQ, no makeup) turn "hook +2 LU relative" into an invariant
 * across takes.
 *
 * Boundary safety: the split point is a scene clip boundary, which includes
 * the 0.5 s recording buffer after the voiceover — i.e. it lands in trailing
 * silence, so the gain step between treated hook and untouched body has no
 * audible discontinuity to ramp.
 *
 * Default state: OFF (`HOOK_EMPHASIS=1` to enable). #1654's acceptance gate is
 * a blind A/B verdict on ≥6 real hooks; the flag is the one-key rollback that
 * lets the treatment ship before/after that verdict without changing what
 * every existing run produces. Enabling by default is a separate decision
 * recorded in the ticket.
 */

import { spawnSync } from "child_process";
import { FFMPEG_BIN } from "../ffmpeg-bins.mjs";
import { sceneClipDuration } from "../timeline.mjs";

/** Environment switch. Anything except "0"/"false"/"off" enables the treatment. */
export const HOOK_EMPHASIS_ENV = "HOOK_EMPHASIS";

/**
 * Tunables for the default treatment. Kept as data so the A/B harness can run
 * ablations without forking the filter builder.
 *
 * `emphasisDb` is the target: hook integrated loudness relative to the
 * original, measured on the hook segment alone, before the global loudnorm.
 */
export const DEFAULT_HOOK_EMPHASIS = Object.freeze({
  variant: "full",
  emphasisDb: 2.0,
  thresholdDb: -18,
  ratio: 2,
  attackMs: 5,
  releaseMs: 120,
  kneeDb: 2.5,
  presenceHz: 3000,
  presenceGainDb: 2,
  presenceQ: 1,
});

/** Variants the ablation harness can select (all still target `emphasisDb`). */
export const HOOK_EMPHASIS_VARIANTS = Object.freeze(["full", "comp", "eq", "gain"]);

/**
 * Is the treatment requested for this process?
 *
 * @param {NodeJS.ProcessEnv} [env=process.env]
 * @returns {boolean}
 */
export function hookEmphasisEnabled(env = process.env) {
  const raw = env[HOOK_EMPHASIS_ENV];
  if (raw === undefined || raw === "") return false;
  return !["0", "false", "off", "no"].includes(String(raw).trim().toLowerCase());
}

/**
 * Resolve the treatment config for a run.
 *
 * @param {NodeJS.ProcessEnv} [env=process.env]
 * @returns {object|null} null when disabled
 */
export function resolveHookEmphasis(env = process.env) {
  if (!hookEmphasisEnabled(env)) return null;
  const emphasis = Number(env.HOOK_EMPHASIS_DB);
  return {
    ...DEFAULT_HOOK_EMPHASIS,
    emphasisDb: Number.isFinite(emphasis) ? emphasis : DEFAULT_HOOK_EMPHASIS.emphasisDb,
  };
}

/**
 * The filter stages that shape the hook, excluding makeup gain.
 *
 * @param {object} [params]
 * @param {string} [params.variant="full"] - which stages to include
 * @returns {string[]} ffmpeg filter strings, in order
 */
export function buildHookEmphasisStages({
  variant = DEFAULT_HOOK_EMPHASIS.variant,
  thresholdDb = DEFAULT_HOOK_EMPHASIS.thresholdDb,
  ratio = DEFAULT_HOOK_EMPHASIS.ratio,
  attackMs = DEFAULT_HOOK_EMPHASIS.attackMs,
  releaseMs = DEFAULT_HOOK_EMPHASIS.releaseMs,
  kneeDb = DEFAULT_HOOK_EMPHASIS.kneeDb,
  presenceHz = DEFAULT_HOOK_EMPHASIS.presenceHz,
  presenceGainDb = DEFAULT_HOOK_EMPHASIS.presenceGainDb,
  presenceQ = DEFAULT_HOOK_EMPHASIS.presenceQ,
} = {}) {
  if (!HOOK_EMPHASIS_VARIANTS.includes(variant)) {
    throw new Error(
      `unknown hook-emphasis variant "${variant}" (expected ${HOOK_EMPHASIS_VARIANTS.join(" / ")})`,
    );
  }
  const stages = [];
  if (variant === "full" || variant === "comp") {
    stages.push(
      `acompressor=threshold=${thresholdDb}dB:ratio=${ratio}:attack=${attackMs}:release=${releaseMs}:knee=${kneeDb}`,
    );
  }
  if (variant === "full" || variant === "eq") {
    stages.push(`equalizer=f=${presenceHz}:t=q:w=${presenceQ}:g=${presenceGainDb}`);
  }
  return stages;
}

/**
 * Filter graph chains that treat `[0, hookEndSeconds]` and leave the rest.
 *
 * Input is a labelled audio stream; output is a new labelled stream of the
 * same sample count. `makeupDb` is applied only to the hook segment.
 *
 * @param {object} options
 * @param {string} options.input - input label, e.g. "[tts]"
 * @param {string} options.output - output label, e.g. "[ttsOut]"
 * @param {number} options.hookEndSeconds - hook clip boundary
 * @param {number} options.makeupDb - gain applied to the treated hook
 * @param {object} [options.params] - stage tunables (see buildHookEmphasisStages)
 * @returns {string[]} filter_complex chains (without trailing semicolons)
 */
export function buildHookEmphasisChains({ input, output, hookEndSeconds, makeupDb, params = {} }) {
  const end = Number(hookEndSeconds);
  if (!Number.isFinite(end) || end <= 0) {
    throw new Error(`hook emphasis needs a positive hookEndSeconds, got ${hookEndSeconds}`);
  }
  const gain = Number(makeupDb);
  if (!Number.isFinite(gain)) {
    throw new Error(`hook emphasis needs a finite makeupDb, got ${makeupDb}`);
  }
  const at = end.toFixed(6);
  const stages = buildHookEmphasisStages(params);
  const hookChain = [
    `atrim=start=0:end=${at}`,
    "asetpts=PTS-STARTPTS",
    ...stages,
    `volume=${gain.toFixed(2)}dB`,
  ].join(",");
  const tag = output.replace(/^\[|\]$/g, "");

  return [
    `${input}asplit=2[${tag}H][${tag}B]`,
    `[${tag}H]${hookChain}[${tag}Ht]`,
    `[${tag}B]atrim=start=${at},asetpts=PTS-STARTPTS[${tag}Bt]`,
    `[${tag}Ht][${tag}Bt]concat=n=2:v=0:a=1${output}`,
  ];
}

/**
 * The raw filter chains for measuring one segment's integrated loudness.
 *
 * @param {string} path - audio file
 * @param {number|null} endSeconds - atrim end, or null for the whole file
 * @param {string[]} [stages] - filters applied before measurement
 * @param {number} [startSeconds=0] - atrim start
 * @returns {string[]}
 */
function measureArgs(path, endSeconds, stages = [], startSeconds = 0) {
  const filters = [];
  if (endSeconds != null) {
    filters.push(
      `atrim=start=${Number(startSeconds).toFixed(6)}:end=${Number(endSeconds).toFixed(6)}`,
      "asetpts=PTS-STARTPTS",
    );
  }
  filters.push(...stages, "loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json");
  return ["-hide_banner", "-nostats", "-i", path, "-af", filters.join(","), "-f", "null", "-"];
}

/**
 * Parse the JSON block loudnorm prints (input_* are the measured values).
 *
 * @param {string} stderr
 * @returns {{lufs: number|null, truePeakDb: number|null, lra: number|null}|null}
 */
export function parseHookLoudness(stderr) {
  const match = String(stderr ?? "").match(/\{[^{}]*"input_i"[\s\S]*?\}/);
  if (!match) return null;
  let data;
  try {
    data = JSON.parse(match[0]);
  } catch {
    return null;
  }
  const num = (value) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  };
  return { lufs: num(data.input_i), truePeakDb: num(data.input_tp), lra: num(data.input_lra) };
}

/**
 * Measure a hook segment, optionally through the treatment stages.
 *
 * @param {object} options
 * @param {string} options.audioPath
 * @param {number} options.hookEndSeconds
 * @param {number} [options.startSeconds=0] - window start (0 = the hook itself)
 * @param {string[]} [options.stages]
 * @param {(args: string[]) => {status: number|null, stderr: string}} [options.run]
 * @returns {{lufs: number|null, truePeakDb: number|null, lra: number|null}|null}
 */
export function measureHookSegment({
  audioPath,
  hookEndSeconds,
  startSeconds = 0,
  stages = [],
  run = defaultRun,
}) {
  const result = run(measureArgs(audioPath, hookEndSeconds, stages, startSeconds));
  if (result.status !== 0) return null;
  return parseHookLoudness(result.stderr);
}

/**
 * default runner: capture stderr without throwing, so callers can fall back.
 *
 * @param {string[]} args
 */
function defaultRun(args) {
  return spawnSync(FFMPEG_BIN, args, { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
}

/**
 * Compute the makeup gain that lands the treated hook `emphasisDb` above the
 * source hook's integrated loudness.
 *
 * Returns `null` when either measurement fails (silent hook, missing file) so
 * the caller can skip the treatment instead of guessing a gain.
 *
 * @param {object} options
 * @param {string} options.audioPath - the narration audio the hook is cut from
 * @param {number} options.hookEndSeconds
 * @param {object} [options.params]
 * @param {typeof defaultRun} [options.run]
 * @returns {{makeupDb: number, sourceLufs: number, processedLufs: number}|null}
 */
export function measureHookEmphasisMakeup({
  audioPath,
  hookEndSeconds,
  params = {},
  run = defaultRun,
}) {
  const stages = buildHookEmphasisStages(params);
  const source = measureHookSegment({ audioPath, hookEndSeconds, run });
  if (!source || source.lufs == null) return null;
  const processed = measureHookSegment({ audioPath, hookEndSeconds, stages, run });
  if (!processed || processed.lufs == null) return null;

  const emphasisDb = Number(params.emphasisDb ?? DEFAULT_HOOK_EMPHASIS.emphasisDb);
  const raw = source.lufs + emphasisDb - processed.lufs;
  const makeupDb = Math.round(Math.max(-12, Math.min(12, raw)) * 100) / 100;
  return { makeupDb, sourceLufs: source.lufs, processedLufs: processed.lufs };
}

/**
 * Resolve everything the finalize graph needs, from a real narration file.
 *
 * @param {object} options
 * @param {string} options.audioPath - first scene's voiceover (the hook)
 * @param {number} options.ttsDuration - first scene's voiceover duration
 * @param {number} [options.fps=30] - frame rate used for the clip boundary
 * @param {object} [options.params]
 * @param {typeof defaultRun} [options.run]
 * @returns {{endSeconds: number, makeupDb: number, params: object, sourceLufs: number, processedLufs: number}|null}
 */
export function planHookEmphasis({ audioPath, ttsDuration, fps = 30, params = {}, run }) {
  const tts = Number(ttsDuration);
  if (!Number.isFinite(tts) || tts <= 0) return null;
  const endSeconds = sceneClipDuration(tts, fps);
  const measured = measureHookEmphasisMakeup({
    audioPath,
    hookEndSeconds: endSeconds,
    params,
    run,
  });
  if (!measured) return null;
  return {
    endSeconds: Math.round(endSeconds * 1e6) / 1e6,
    makeupDb: measured.makeupDb,
    params: { ...DEFAULT_HOOK_EMPHASIS, ...params },
    sourceLufs: measured.sourceLufs,
    processedLufs: measured.processedLufs,
  };
}
