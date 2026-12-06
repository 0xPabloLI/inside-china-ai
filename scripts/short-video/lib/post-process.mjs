/**
 * Post-processing functions — shared between Playwright and Remotion paths.
 *
 * Extracted from assemble.mjs (T1 prefactor) so both rendering paths
 * call the same subtitle burn-in, BGM mixing, and loudness normalization.
 *
 * Each function is a pure side-effect: it reads the input file, writes the
 * output file, and returns the output path. Callers manage temp file cleanup.
 */

import { execFileSync, spawnSync } from "child_process";
import { existsSync, renameSync, unlinkSync } from "fs";
import { basename, join } from "path";
import { measureAudioDrift } from "./audio/sync.mjs";
import { writeBgmMixMarker } from "./audio/bgm-margin.mjs";
import {
  buildHookEmphasisChains,
  resolveHookEmphasis,
  planHookEmphasis,
} from "./audio/hook-emphasis.mjs";
import { parseLoudnormJson } from "./audio/loudnorm-json.mjs";
import { FFMPEG_BIN } from "./ffmpeg-bins.mjs";
import { ffmpegMeasureCmd, getDurationSync } from "./tts/ffmpeg-cmd.mjs";

export { parseLoudnormJson };

/**
 * Path to ffmpeg-full (has libass support for ASS subtitle burn-in).
 *
 * Exported for the Step 0.4 burn preflight (#394): this is the pipeline's
 * canonical "ass-capable ffmpeg", so the capability check and the actual
 * burn cannot drift apart. Non-ASS passes use `FFMPEG_BIN` instead (#1591),
 * which is why this module imports the resolver without weakening the burn
 * boundary.
 */
/** First existing executable `name` on PATH, as an absolute path. */
function resolveFromPath(name) {
  for (const dir of String(process.env.PATH ?? "").split(":")) {
    if (!dir) continue;
    const candidate = join(dir, name);
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

export const FFMPEG_FULL =
  process.env.FFMPEG_FULL ||
  (existsSync("/opt/homebrew/opt/ffmpeg-full/bin/ffmpeg")
    ? "/opt/homebrew/opt/ffmpeg-full/bin/ffmpeg"
    : process.platform === "darwin"
      ? // macOS keeps the bare name on purpose: Homebrew's default ffmpeg has
        // no libass, so adopting it would make the burn silently wrong. Without
        // ffmpeg-full the Step 0.4 gate should fail loudly instead.
        "ffmpeg"
      : // Linux: the bare name is not a path, so existsSync can never accept it
        // and the Step 0.4 preflight rejects a libass-capable system ffmpeg.
        // Resolve the PATH entry so the probe and the burn share one binary.
        resolveFromPath("ffmpeg") || "ffmpeg");

/**
 * Default bed gain (0-1) for both local mix paths, calibrated on the shipped
 * artifact (#1043): 0.12 measured 13.7 dB below the narration on the real
 * deepseek-v41-flash-1017 render — PASS, but only 1.7 dB above the 12 dB loud
 * edge. 0.08 is −3.52 dB quieter, landing at ≈17.2 dB: the platform-attach
 * measurement (§5), 5.2 dB above the 12 dB PASS floor and inside both the
 * 12–26 dB gate band and the 15–25 dB general industry band (§4). See
 * docs/research/music-under-voice-calibration-2026-10.md §6.1.
 */
export const DEFAULT_BGM_VOLUME = 0.08;
/** Allowed |measured − target| integrated loudness drift, in LU. */
export const LOUDNESS_LU_TOLERANCE = 0.8;
/** True peak must stay at or below this (dBTP); loudnorm targets TP=-1.5. */
export const LOUDNESS_TP_CEILING_DB = -1.0;
/** Gain beyond this (either direction) makes loudnorm's linear mode unreliable. */
const LOUDNESS_LINEAR_GAIN_LIMIT = 10;

/**
 * Default runner: capture stdout+stderr without letting a failure throw.
 *
 * The binary is module state rather than a parameter: every call site passed
 * the same literal, and a `spawnSync(parameter)` shape trips Semgrep's
 * child_process command-injection rule for no real reachability gain.
 */
function runCaptured(args) {
  return spawnSync(ffmpegMeasureCmd, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

/**
 * BGM fade-out timing probe: the video's duration, or `fallback` when ffprobe
 * cannot read one (missing file, junk container, broken ffprobe).
 *
 * argv-safe shared probe (#319 deferred class sweep). The finite guard is the
 * one mix-bgm.mjs already applied: a NaN duration used to reach
 * `Math.max(NaN - 3, 1)` and poison the fade-out filter with "NaN".
 *
 * @param {string} videoPath
 * @param {number} [fallback=180]
 * @returns {number} duration in seconds
 */
function probeVideoDuration(videoPath, fallback = 180) {
  try {
    const probed = getDurationSync(videoPath);
    if (Number.isFinite(probed) && probed > 0) return probed;
  } catch {
    // fall through to the caller's default
  }
  return fallback;
}

/**
 * EBU R128 read-back of a finished file (#415 ①).
 *
 * Read-only: decodes audio, writes no output file. `exec` is injectable so the
 * measurement path is testable without ffmpeg.
 *
 * @param {string} videoPath
 * @param {{exec?: (args: string[]) => {stdout?: string, stderr?: string}}} [options]
 * @returns {{ok: boolean, lufs: number|null, truePeakDb: number|null, lra: number|null, error?: string}}
 */
export function measureLoudness(videoPath, options = {}) {
  const run = options.exec ?? runCaptured;
  const args = [
    "-hide_banner",
    "-nostdin",
    "-i",
    videoPath,
    "-af",
    "loudnorm=print_format=json",
    "-f",
    "null",
    "-",
  ];
  try {
    const out = run(args) ?? {};
    const measurement = parseLoudnormJson(`${out.stdout ?? ""}\n${out.stderr ?? ""}`);
    if (!measurement) {
      return {
        ok: false,
        lufs: null,
        truePeakDb: null,
        lra: null,
        silent: false,
        error: "could not parse loudnorm JSON",
      };
    }
    // A silent track makes loudnorm report `input_i: "-inf"`, which `num()`
    // collapses to null. The parse still succeeded, so `ok` stays true — but
    // there is no number to print or repair, and every consumer needs to know
    // that explicitly instead of discovering null mid-message (#1460).
    return { ok: true, ...measurement, silent: !Number.isFinite(measurement.lufs) };
  } catch (err) {
    return {
      ok: false,
      lufs: null,
      truePeakDb: null,
      lra: null,
      silent: false,
      error: err.message,
    };
  }
}

/**
 * Judge a measurement against the loudness target and the true-peak ceiling.
 *
 * @param {{lufs: number|null, truePeakDb: number|null}} measurement
 * @param {{target?: number, luTolerance?: number, tpCeiling?: number}} [options]
 * @returns {{ok: boolean, deltaLu: number|null, reasons: string[]}}
 */
export function verifyLoudness(measurement, options = {}) {
  const target = options.target ?? -16;
  const luTolerance = options.luTolerance ?? LOUDNESS_LU_TOLERANCE;
  const tpCeiling = options.tpCeiling ?? LOUDNESS_TP_CEILING_DB;
  const { lufs, truePeakDb } = measurement ?? {};

  if (measurement?.silent) {
    return {
      ok: false,
      deltaLu: null,
      reasons: ["audio track is silent — loudness is unmeasurable"],
    };
  }

  if (!Number.isFinite(lufs) || !Number.isFinite(truePeakDb)) {
    return { ok: false, deltaLu: null, reasons: ["loudness not measured (no read-back value)"] };
  }

  const reasons = [];
  const deltaLu = lufs - target;
  if (Math.abs(deltaLu) > luTolerance) {
    reasons.push(
      `integrated loudness ${lufs.toFixed(2)} LUFS is ${deltaLu > 0 ? "+" : ""}${deltaLu.toFixed(2)} LU ` +
        `off target ${target} (tolerance ${luTolerance} LU)`,
    );
  }
  if (truePeakDb > tpCeiling) {
    reasons.push(`true peak ${truePeakDb.toFixed(2)} dBTP above ceiling ${tpCeiling} dBTP`);
  }
  return { ok: reasons.length === 0, deltaLu, reasons };
}

/**
 * The one-line loudness read-back the finalize pass prints.
 *
 * Split out of `finalizeVideo` because it used to call `lufs.toFixed(2)` on
 * whatever the measurement carried: a silent track parses to `lufs: null`,
 * and the print — not the audio — threw a TypeError (#1460). Numbers are
 * formatted only when finite; a silent track says so in words.
 *
 * @param {object} measurement - `measureLoudness` result
 * @param {{ok?: boolean, target?: number, repaired?: boolean}} [options]
 * @returns {string}
 */
export function loudnessReadbackLine(
  measurement,
  { ok = true, target = -16, repaired = false } = {},
) {
  if (measurement?.silent) {
    return "⚠️ Loudness read-back: audio track is silent — loudness unmeasurable";
  }
  const num = (value) => (Number.isFinite(value) ? value.toFixed(2) : "?");
  const { lufs, truePeakDb, lra } = measurement ?? {};
  return (
    `${ok ? "🔊" : "⚠️"} Loudness read-back: ${num(lufs)} LUFS / TP ${num(truePeakDb)} dBTP / ` +
    `LRA ${Number.isFinite(lra) ? lra.toFixed(1) : "?"} (target ${target} LUFS` +
    `${repaired ? ", repaired in 2nd pass" : ""})`
  );
}

/**
 * Build the measured (second-pass) loudnorm argv for a repair pass.
 *
 * Video is stream-copied: only the audio is re-encoded. Linear mode is only
 * requested when the required gain stays inside loudnorm's reliable window
 * (|gain| <= 10 LU); beyond that the dynamic mode is the honest choice.
 *
 * @param {object} options
 * @returns {string[]} ffmpeg argv without the binary
 */
export function buildLoudnessRepairArgs({
  inputPath,
  outputPath,
  target = -16,
  measurement = {},
  tp = -1.5,
  lra = 11,
}) {
  const m = measurement ?? {};
  const gain = Number.isFinite(m.lufs) ? target - m.lufs : 0;
  const linear = Math.abs(gain) <= LOUDNESS_LINEAR_GAIN_LIMIT;
  const filter = [
    `loudnorm=I=${target}:TP=${tp}:LRA=${lra}`,
    `measured_I=${m.lufs}`,
    `measured_TP=${m.truePeakDb}`,
    `measured_LRA=${m.lra}`,
    `measured_thresh=${m.threshold}`,
    `offset=${Number.isFinite(m.offset) ? m.offset : 0}`,
    linear ? "linear=true" : null,
  ]
    .filter(Boolean)
    .join(":");

  return [
    "-y",
    "-hide_banner",
    "-nostdin",
    "-i",
    inputPath,
    "-af",
    filter,
    "-c:v",
    "copy",
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-ar",
    "44100",
    outputPath,
  ];
}

/**
 * Read the finalized file back and, when it drifted, repair it in place with a
 * measured second pass (then re-measure; the original is kept if the repair
 * does not land inside tolerance).
 *
 * @param {string} videoPath - finalized output file (replaced when repaired)
 * @param {{target?: number, repair?: boolean, exec?: Function}} [options]
 * @returns {{ok: boolean, measurement: object, verification: object, repaired: boolean, repairAttempted?: boolean, before?: object}}
 */
function verifyFinalLoudness(videoPath, options = {}) {
  const { target = -16, repair = true, exec } = options;
  const first = measureLoudness(videoPath, { exec });
  const verification = verifyLoudness(first, { target });

  // A silent track has nothing to repair: loudnorm's second pass would only
  // amplify noise, and `buildLoudnessRepairArgs` has no measured values to
  // seed it with. Report it through verification instead of attempting.
  if (verification.ok || !repair || !first.ok || first.silent) {
    return { ok: verification.ok, measurement: first, verification, repaired: false };
  }

  const tmp = `${videoPath}.loudfix.mp4`;
  try {
    execFileSync(
      FFMPEG_BIN,
      buildLoudnessRepairArgs({
        inputPath: videoPath,
        outputPath: tmp,
        target,
        measurement: first,
      }),
      { stdio: ["pipe", "pipe", "pipe"] },
    );
    const after = measureLoudness(tmp, { exec });
    const repairedVerification = verifyLoudness(after, { target });
    if (repairedVerification.ok) {
      renameSync(tmp, videoPath);
      return {
        ok: true,
        measurement: after,
        verification: repairedVerification,
        repaired: true,
        repairAttempted: true,
        before: first,
      };
    }
    unlinkSync(tmp);
    return {
      ok: false,
      measurement: after,
      verification: repairedVerification,
      repaired: false,
      repairAttempted: true,
      before: first,
    };
  } catch (err) {
    try {
      if (existsSync(tmp)) unlinkSync(tmp);
    } catch {}
    return {
      ok: false,
      measurement: first,
      verification: {
        ...verification,
        reasons: [...verification.reasons, `repair pass failed: ${err.message}`],
      },
      repaired: false,
      repairAttempted: true,
    };
  }
}

/**
 * Burn ASS subtitles into a video file using ffmpeg-full (libass).
 *
 * Renames videoPath → temp, burns subtitles → outputPath, deletes temp.
 * If assPath doesn't exist or is null, this is a no-op (returns videoPath).
 *
 * @param {string} videoPath - Input MP4 (no subtitles)
 * @param {string|null} assPath - ASS subtitle file, or null to skip
 * @param {string} outputPath - Output MP4 (with subtitles burned in)
 * @returns {string} Path to the output file (outputPath if burned, videoPath if skipped)
 * @public Kept as module API (asserted by post-process.test.mjs). The
 *   production render path folds subs into finalizeRenderedVideo() (#198).
 */
export function burnSubtitles(videoPath, assPath, outputPath) {
  if (!assPath || !existsSync(assPath)) {
    return videoPath;
  }

  // Move input to temp name, burn subtitles to the original output path
  const tempPath = videoPath.replace(".mp4", "-nosubs.mp4");
  renameSync(videoPath, tempPath);

  const subFilter = `ass=${assPath}`;
  execFileSync(FFMPEG_FULL, ["-y", "-i", tempPath, "-vf", subFilter, "-c:a", "copy", outputPath], {
    stdio: ["pipe", "pipe", "pipe"],
  });

  try {
    unlinkSync(tempPath);
  } catch {}

  console.log("  Subtitles burned in (FFmpeg native)");
  return outputPath;
}

/**
 * Mix background music into a video at a given volume.
 *
 * BGM starts immediately (0.1s fade-in), loops infinitely to cover videos
 * longer than the BGM file, and fades out in the last 3 seconds.
 *
 * @param {string} videoPath - Input MP4 (with voiceover audio)
 * @param {string} bgmPath - BGM audio file
 * @param {string} outputPath - Output MP4 (mixed audio)
 * @param {number} [volume=DEFAULT_BGM_VOLUME] - BGM volume (0-1)
 * @returns {string} Path to the output file
 * @public Kept as module API (asserted by post-process.test.mjs). The
 *   production render path folds BGM into finalizeRenderedVideo() (#198).
 */
export function mixBgm(videoPath, bgmPath, outputPath, volume = DEFAULT_BGM_VOLUME) {
  // BGM fade-out timing; a failed probe keeps the 180s default.
  const videoDuration = probeVideoDuration(videoPath);

  const bgmFadeOutStart = Math.max(videoDuration - 3, 1).toFixed(2);
  const filterComplex =
    `[1:a]afade=t=in:st=0:d=0.1,afade=t=out:st=${bgmFadeOutStart}:d=3,volume=${volume}[bgm];` +
    `[0:a]volume=1.0[tts];[tts][bgm]amix=inputs=2:duration=first:dropout_transition=0[aout]`;

  execFileSync(
    FFMPEG_BIN,
    [
      "-y",
      "-i",
      videoPath,
      "-stream_loop",
      "-1", // loop BGM infinitely (stopped by amix duration=first)
      "-i",
      bgmPath,
      "-filter_complex",
      filterComplex,
      "-map",
      "0:v",
      "-map",
      "[aout]",
      "-c:v",
      "copy",
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      "-ar",
      "44100",
      outputPath,
    ],
    { stdio: ["pipe", "pipe", "pipe"] },
  );

  console.log(
    `  Background music mixed in (instant start, ${Math.round(volume * 100)}% volume, looped)`,
  );
  return outputPath;
}

/**
 * Normalize audio loudness to EBU R128 target using FFmpeg loudnorm.
 *
 * Applies a single-pass loudnorm filter. For production use, a two-pass
 * approach gives more precise results, but single-pass is sufficient
 * for short-form video (30-90s) where dynamic range variation is minimal.
 *
 * @param {string} videoPath - Input MP4
 * @param {string} outputPath - Output MP4 (normalized audio)
 * @param {number} [target=-16] - Target loudness in LUFS (EBU R128 broadcast standard)
 * @returns {string} Path to the output file
 * @public Kept as module API (asserted by post-process.test.mjs). The
 *   production render path folds loudnorm into finalizeRenderedVideo() (#198).
 */
export function normalizeLoudness(videoPath, outputPath, target = -16) {
  execFileSync(
    FFMPEG_BIN,
    [
      "-y",
      "-i",
      videoPath,
      "-af",
      `loudnorm=I=${target}:TP=-1.5:LRA=11`,
      "-c:v",
      "copy",
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      outputPath,
    ],
    { stdio: ["pipe", "pipe", "pipe"] },
  );

  console.log(`  Loudness normalized to ${target} LUFS`);
  return outputPath;
}

/**
 * Build the argv for the single-pass finalize command (#198 Item 1).
 *
 * Collapses the former 4-pass chain (burnSubtitles → mixBgm →
 * normalizeLoudness → realignAudioToTimeline) into one -filter_complex pass:
 * ass burn + BGM amix + loudnorm + #176 head trim. Pure — no I/O — so the
 * filter graph composition is unit-testable without ffmpeg.
 *
 * Video handling mirrors the old chain: subtitles force one video re-encode
 * (default libx264, like burnSubtitles); without them the video stream is
 * bit-copied, as mixBgm/normalizeLoudness did.
 *
 * @param {object} options
 * @param {string} options.videoPath - Input MP4 (the raw render output)
 * @param {Array<{path: string, startFrame: number, endFrame: number}>} [options.segments]
 *   - Incremental mode: ordered parts covering the timeline. Each range is
 *   local to its file; ffmpeg trims them and concatenates in one pass. When
 *   present, `videoPath` is ignored and the video stream is re-encoded.
 * @param {number} [options.fps=30] - Frame rate used to convert segment frame
 *   ranges into atrim seconds (44100/30 is a whole number, so no drift).
 * @param {string|null} options.assPath - ASS subtitle file, or null to skip
 * @param {string|null} options.bgmPath - BGM audio file, or null to skip
 * @param {string} options.outputPath - Output MP4
 * @param {string|null} [options.audioFilter] - Head trim/pad filter prepended
 *   on the narration audio (from measureAudioDrift), or null
 * @param {number} [options.bgmFadeOutStart] - Seconds; required with bgmPath
 * @param {number} [options.bgmVolume=DEFAULT_BGM_VOLUME]
 * @param {number} [options.loudnessTarget=-16]
 * @param {{endSeconds: number, makeupDb: number, params?: object}|null}
 *   [options.hookEmphasis] - #1654 hook treatment (planned by planHookEmphasis);
 *   null keeps the narration untouched
 * @returns {string[]} ffmpeg argv (without the binary)
 */
export function buildFinalizeArgs({
  videoPath,
  segments = null,
  fps = 30,
  assPath,
  bgmPath,
  outputPath,
  audioFilter = null,
  bgmFadeOutStart,
  bgmVolume = DEFAULT_BGM_VOLUME,
  loudnessTarget = -16,
  hookEmphasis = null,
}) {
  const useSegments = Array.isArray(segments) && segments.length > 0;
  const args = ["-y"];
  if (useSegments) {
    for (const segment of segments) args.push("-i", segment.path);
  } else {
    args.push("-i", videoPath);
  }
  const useBgm = Boolean(bgmPath);
  const bgmIndex = useSegments ? segments.length : 1;
  if (useBgm) args.push("-stream_loop", "-1", "-i", bgmPath);

  const chains = [];
  let videoSource = "[0:v]";
  let audioSource = "[0:a]";

  if (useSegments) {
    for (const [index, segment] of segments.entries()) {
      chains.push(
        `[${index}:v]trim=start_frame=${segment.startFrame}:end_frame=${segment.endFrame},setpts=PTS-STARTPTS[v${index}]`,
      );
      // atrim has no frame options; seconds are exact at 30/60fps because
      // 44100/fps is a whole number of samples.
      const start = (segment.startFrame / fps).toFixed(6);
      const end = (segment.endFrame / fps).toFixed(6);
      chains.push(`[${index}:a]atrim=start=${start}:end=${end},asetpts=PTS-STARTPTS[a${index}]`);
    }
    const pairs = segments.map((_, index) => `[v${index}][a${index}]`).join("");
    chains.push(`${pairs}concat=n=${segments.length}:v=1:a=1[vcatraw][acat]`);
    // Concat inherits each input's timebase, which can land cue boundaries a
    // frame either side of where a single continuous encode puts them — subtitles
    // then appear/disappear one frame off. Normalizing to exact CFR frames keeps
    // ASS timing identical to a full render.
    chains.push(`[vcatraw]fps=${fps},settb=1/${fps}[vcat]`);
    videoSource = "[vcat]";
    audioSource = "[acat]";
  }

  if (assPath) chains.push(`${videoSource}ass=${assPath}[vout]`);

  // The TTS branch label: the source passes through untouched when there is
  // no head filter, otherwise the filter output feeds the mix.
  const ttsIn = audioFilter ? "[tts]" : audioSource;
  if (audioFilter) chains.push(`${audioSource}${audioFilter}[tts]`);
  // #1654: hook emphasis rides AFTER the head trim, because its split point is
  // a timeline boundary (the hook scene's clip length), not a position in the
  // unaligned source. The body branch is byte-identical to the untreated path.
  const hookOut = hookEmphasis ? "[ttsHook]" : null;
  if (hookEmphasis) {
    for (const chain of buildHookEmphasisChains({
      input: ttsIn,
      output: hookOut,
      hookEndSeconds: hookEmphasis.endSeconds,
      makeupDb: hookEmphasis.makeupDb,
      params: hookEmphasis.params,
    })) {
      chains.push(chain);
    }
  }
  const narration = hookOut ?? ttsIn;
  const loudnorm = `loudnorm=I=${loudnessTarget}:TP=-1.5:LRA=11`;
  if (useBgm) {
    const fade = `afade=t=in:st=0:d=0.1,afade=t=out:st=${bgmFadeOutStart.toFixed(2)}:d=3,volume=${bgmVolume}`;
    chains.push(`[${bgmIndex}:a]${fade}[bgm]`);
    chains.push(`${narration}[bgm]amix=inputs=2:duration=first:dropout_transition=0[mix]`);
    chains.push(`[mix]${loudnorm}[aout]`);
  } else {
    chains.push(`${narration}${loudnorm}[aout]`);
  }

  args.push("-filter_complex", chains.join(";"));
  if (assPath) {
    args.push("-map", "[vout]", "-map", "[aout]");
  } else if (useSegments) {
    // concat sits in the filter graph, so the video must be re-encoded.
    args.push("-map", "[vcat]", "-map", "[aout]");
  } else {
    args.push("-map", "0:v", "-map", "[aout]", "-c:v", "copy");
  }
  args.push("-c:a", "aac", "-b:a", "192k", "-ar", "44100", outputPath);
  return args;
}

/**
 * Concatenate the audio of every segment into one temporary PCM wav.
 *
 * `measureAudioDrift` cross-correlates each scene's voiceover against the
 * shipped track, so it needs a file that spans the whole timeline. In
 * incremental mode the shipped file is only assembled later in finalize, so
 * this builds a measurement-only stand-in. 44.1kHz mono is what the drift
 * measurement decodes to anyway. Caller deletes the file.
 */
export function concatSegmentsAudio({ segments, fps = 30, outputDir }) {
  const wavPath = join(outputDir, `.segments-audio-${process.pid}-${Date.now()}.wav`);
  const args = ["-y"];
  for (const segment of segments) args.push("-i", segment.path);
  const chains = segments.map(
    (segment, index) =>
      `[${index}:a]atrim=start=${(segment.startFrame / fps).toFixed(6)}:end=${(
        segment.endFrame / fps
      ).toFixed(6)},asetpts=PTS-STARTPTS[a${index}]`,
  );
  chains.push(
    `${segments.map((_, index) => `[a${index}]`).join("")}concat=n=${segments.length}:v=0:a=1[aout]`,
  );
  args.push(
    "-filter_complex",
    chains.join(";"),
    "-map",
    "[aout]",
    "-ac",
    "1",
    "-ar",
    "44100",
    "-c:a",
    "pcm_s16le",
    wavPath,
  );
  execFileSync(FFMPEG_BIN, args, { stdio: ["pipe", "pipe", "pipe"] });
  return wavPath;
}

/**
 * Resolve the hook-emphasis plan for one finalize call (#1654).
 *
 * Contract shared with buildFinalizeArgs: `null` means "no treatment", same as
 * `false`. `undefined` is the only value that consults the environment flag
 * (the production default), so an explicit null from a caller can never be
 * overridden by HOOK_EMPHASIS=1. An object is a pre-planned
 * {endSeconds, makeupDb, params} and is passed through unchanged.
 *
 * @param {object} options
 * @param {object|boolean|null|undefined} [options.hookEmphasis]
 * @param {{audioPaths?: string[], sceneDurations?: Array<{sceneId: number, duration: number}|number>}|null} [options.realign]
 * @param {number} [options.fps=30]
 * @param {NodeJS.ProcessEnv} [options.env=process.env]
 * @param {Function} [options.measure=planHookEmphasis] - injectable for tests
 * @returns {{endSeconds: number, makeupDb: number, params?: object, sourceLufs?: number}|null}
 */
export function resolveFinalizeHookEmphasis({
  hookEmphasis = undefined,
  realign = null,
  fps = 30,
  env = process.env,
  measure = planHookEmphasis,
} = {}) {
  if (hookEmphasis === false || hookEmphasis === null) return null;
  if (hookEmphasis && typeof hookEmphasis === "object") return hookEmphasis;

  const config = resolveHookEmphasis(env);
  const hookAudio = realign?.audioPaths?.[0];
  const hookEntry = realign?.sceneDurations?.[0];
  // realign.sceneDurations is [{sceneId, duration}] on both render paths;
  // accept a bare number as well, which older call sites may still pass.
  const hookDuration = typeof hookEntry === "number" ? hookEntry : hookEntry?.duration;
  if (!config || !hookAudio || hookDuration == null) return null;

  return measure({ audioPath: hookAudio, ttsDuration: hookDuration, fps, params: config });
}

/**
 * Finalize the raw render output in a single ffmpeg pass.
 *
 * Subtitle burn-in, BGM mix, loudness normalization and the #176 audio head
 * trim run as one -filter_complex command. When `realign` is supplied, the
 * head drift is measured on the input (audio decode only — the post chain
 * preserves timestamps) and folded into this pass, eliminating the separate
 * realign re-encode.
 *
 * ASS burn-in requires ffmpeg-full (libass); every pass that does not carry
 * subtitles uses the resolved decode/encode binary (`FFMPEG_BIN`), so an
 * operator override works even when PATH has no ffmpeg (#1591).
 *
 * @param {object} options
 * @param {string} options.videoPath - Input MP4 (the raw render output)
 * @param {Array<{path: string, startFrame: number, endFrame: number}>} [options.segments]
 *   - Incremental mode: ordered parts covering the timeline (see
 *   buildFinalizeArgs). `videoPath` is ignored when present.
 * @param {number} [options.fps=30]
 * @param {string|null} options.assPath - ASS subtitle file, or null to skip
 * @param {string|null} options.bgmPath - BGM audio file, or null to skip
 * @param {string} options.outputPath - Output MP4
 * @param {object|null} [options.realign] - { outputDir, sceneDurations,
 *   audioPaths } for measureAudioDrift; null to skip the head trim entirely
 * @param {number} [options.bgmVolume=DEFAULT_BGM_VOLUME]
 * @param {number} [options.loudnessTarget=-16]
 * @param {boolean} [options.loudnessReadback=true] - read the final LUFS/true
 *   peak back and repair when out of tolerance (#415 ①)
 * @param {boolean} [options.strictLoudness=false] - throw instead of warning
 *   when the read-back stays out of tolerance
 * @param {object|boolean|null} [options.hookEmphasis=undefined] - #1654 hook
 *   treatment. `undefined` resolves the env flag and plans from `realign`;
 *   `false` forces it off; an object is a pre-planned
 *   {endSeconds, makeupDb, params} (used by tests and the A/B harness).
 * @returns {string} outputPath
 */
export function finalizeRenderedVideo({
  videoPath,
  segments = null,
  fps = 30,
  assPath,
  bgmPath,
  outputPath,
  realign = null,
  bgmVolume = DEFAULT_BGM_VOLUME,
  loudnessTarget = -16,
  loudnessReadback = true,
  strictLoudness = false,
  hookEmphasis = undefined,
}) {
  const useSegments = Array.isArray(segments) && segments.length > 0;
  let audioFilter = null;
  if (realign) {
    // verifyAudioSync only needs a file whose audio track spans the timeline;
    // with segments that file does not exist yet, so concatenate the parts'
    // audio into a throwaway wav first (PCM, no codec loss).
    let measureInput = videoPath;
    let tempAudio = null;
    if (useSegments) {
      if (!realign.outputDir) throw new Error("segments realign requires outputDir");
      tempAudio = concatSegmentsAudio({ segments, fps, outputDir: realign.outputDir });
      measureInput = tempAudio;
    }
    let m;
    try {
      m = measureAudioDrift({
        videoPath: measureInput,
        outputDir: realign.outputDir,
        sceneDurations: realign.sceneDurations,
        audioPaths: realign.audioPaths,
      });
    } finally {
      if (tempAudio && existsSync(tempAudio)) unlinkSync(tempAudio);
    }
    audioFilter = m.filter;
    if (m.filter) {
      console.log(
        `  🔊 Head trim ${m.driftMsBefore.toFixed(1)}ms folded into finalize pass (#176)`,
      );
    } else if (m.driftMsBefore != null && Math.abs(m.driftMsBefore) > 20) {
      // Measurable but not corrected — surface why instead of failing silently.
      console.log(`  ⚠️ Audio drift ${m.driftMsBefore.toFixed(1)}ms NOT corrected: ${m.reason}`);
    }
  }

  const useAss = Boolean(assPath && existsSync(assPath));

  // #1654: plan the hook treatment from the first scene's voiceover. The
  // split boundary is that scene's frame-aligned clip, which is where the
  // assembled narration hands over to scene 2. Fail-open to untreated audio:
  // a missing/silent hook must not break a finalize pass, but it is logged.
  const hookPlan = resolveFinalizeHookEmphasis({ hookEmphasis, realign, fps });
  const hookWanted =
    hookEmphasis === undefined ? Boolean(resolveHookEmphasis()) : Boolean(hookEmphasis);
  if (hookPlan) {
    console.log(
      `  🎚️ Hook emphasis: +${hookPlan.makeupDb.toFixed(2)} dB over ${hookPlan.endSeconds.toFixed(2)}s ` +
        `(${hookPlan.params?.variant ?? "full"}; source ${hookPlan.sourceLufs?.toFixed(2) ?? "n/a"} LUFS)`,
    );
  } else if (hookWanted && hookEmphasis === undefined) {
    const hookAudio = realign?.audioPaths?.[0];
    console.log(
      `  ⚠️ Hook emphasis skipped: could not measure ${hookAudio ? basename(hookAudio) : "the hook scene"}`,
    );
  }

  let bgmFadeOutStart;
  if (bgmPath) {
    const durationSeconds = useSegments
      ? segments.reduce((sum, s) => sum + (s.endFrame - s.startFrame), 0) / fps
      : probeVideoDuration(videoPath);
    bgmFadeOutStart = Math.max(durationSeconds - 3, 1);
  }

  const args = buildFinalizeArgs({
    videoPath,
    segments: useSegments ? segments : null,
    fps,
    assPath: useAss ? assPath : null,
    bgmPath: bgmPath || null,
    outputPath,
    audioFilter,
    bgmFadeOutStart,
    bgmVolume,
    loudnessTarget,
    hookEmphasis: hookPlan,
  });

  const parts = [
    useAss ? "subtitles burned" : null,
    bgmPath ? "BGM mixed" : null,
    useSegments ? `${segments.length} segments concatenated` : null,
    "loudness normalized",
    audioFilter ? "head trimmed" : null,
    hookPlan ? "hook emphasized" : null,
  ].filter(Boolean);
  execFileSync(useAss ? FFMPEG_FULL : FFMPEG_BIN, args, {
    stdio: ["pipe", "pipe", "pipe"],
  });
  console.log(`  Finalized in 1 ffmpeg pass (${parts.join(" + ")})`);

  // Record what this pass did with the bed (#950). The margin check cannot
  // tell "music 35 dB down" from "no music" by level alone; this marker is
  // what separates them, and it must describe THIS file (the render path makes
  // a new versioned name per run).
  writeBgmMixMarker(outputPath, { bgmPath: bgmPath || null, volume: bgmPath ? bgmVolume : null });

  if (loudnessReadback) {
    const loudness = verifyFinalLoudness(outputPath, {
      target: loudnessTarget,
      repair: process.env.LOUDNESS_NO_REPAIR !== "1",
    });
    if (loudness.measurement?.ok) {
      console.log(
        `  ${loudnessReadbackLine(loudness.measurement, {
          ok: loudness.ok,
          target: loudnessTarget,
          repaired: loudness.repaired,
        })}`,
      );
    } else {
      console.log(
        `  ⚠️ Loudness read-back unavailable: ${loudness.measurement?.error ?? "unknown"}`,
      );
    }
    if (!loudness.ok) {
      const detail = `Loudness verification failed: ${loudness.verification.reasons.join("; ")}`;
      if (strictLoudness) throw new Error(detail);
      console.warn(`  ⚠️ ${detail}`);
    }
  }

  return outputPath;
}
