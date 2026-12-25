/**
 * Post-render subtitle presence gate (#1782).
 *
 * `verify-subtitles.mjs` and `timeline-qa check` validate the subtitle
 * *timeline* (ASS/SRT vs audio). They cannot see whether the burn-in actually
 * put pixels on screen: in the 2026-12-06 40s song cut the SRT passed 10/10
 * while only the first cue became visible, because ten chained PNG overlay
 * inputs collapsed to one. That failure is invisible to every timing check.
 *
 * This module samples the encoded MP4, crops the subtitle band, OCRs it, and
 * compares each cue against what the render shows. The render is the source of
 * truth; the subtitle file only supplies the expected text and cue times.
 *
 * OCR provider: macOS Vision (built-in, via a small Swift helper compiled on
 * first use) or an optional `tesseract` with `chi_sim`. No model weights are
 * downloaded and no heavy dependency is added.
 *
 * @module render-subtitles
 */

import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { FFMPEG_BIN, FFPROBE_BIN } from "./ffmpeg-bins.mjs";
import { parseAss } from "./subtitles/ass.mjs";
import { resolveOcrProvider } from "./ocr/index.mjs";

/** Default share of frame height treated as the subtitle band. */
export const DEFAULT_CROP_BOTTOM = 0.3;
/** Default normalized-text similarity a cue must reach. */
export const DEFAULT_MIN_SIMILARITY = 0.6;
/** Offset of the two samples around a cue midpoint (seconds). */
const SAMPLE_OFFSET_SECONDS = 0.1;
/** Contest-cut ffprobe contract. */
const CONTEST_SHAPE = Object.freeze({
  minWidth: 1920,
  minHeight: 1080,
  minDuration: 30,
  maxDuration: 300,
});

// ─── Subtitle parsing ───

function parseSrtTime(stamp) {
  const match = /^(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})$/.exec(stamp.trim());
  if (!match) return null;
  const [, h, m, s, ms] = match;
  return Number(h) * 3600 + Number(m) * 60 + Number(s) + Number(ms.padEnd(3, "0")) / 1000;
}

/**
 * Parse an SRT file into cues. Cue text keeps internal newlines; HTML-ish
 * styling tags are removed because they are not spoken text.
 *
 * @param {string} content
 * @returns {Array<{start: number, end: number, text: string}>}
 */
export function parseSrt(content) {
  const cues = [];
  const blocks = String(content ?? "")
    .replace(/^\uFEFF/, "")
    .replace(/\r\n/g, "\n")
    .trim()
    .split(/\n{2,}/);

  for (const block of blocks) {
    const lines = block.split("\n");
    const arrowIndex = lines.findIndex((line) => line.includes("-->"));
    if (arrowIndex === -1) continue;
    const match = /^(\d{1,2}:\d{2}:\d{2}[,.]\d{1,3})\s*-->\s*(\d{1,2}:\d{2}:\d{2}[,.]\d{1,3})/.exec(
      lines[arrowIndex].trim(),
    );
    if (!match) continue;
    const start = parseSrtTime(match[1]);
    const end = parseSrtTime(match[2]);
    if (start === null || end === null || end <= start) continue;
    const text = lines
      .slice(arrowIndex + 1)
      .join("\n")
      .replace(/<[^>]+>/g, "")
      .trim();
    cues.push({ start, end, text });
  }

  return cues;
}

/**
 * Read cues from the artifact that was burned in (.ass) or the sidecar the
 * operator hands over (.srt).
 *
 * @param {string} subtitlesPath
 * @returns {Array<{start: number, end: number, text: string}>}
 */
function loadSubtitleCues(subtitlesPath) {
  const content = readFileSync(subtitlesPath, "utf8");
  const lower = subtitlesPath.toLowerCase();
  if (lower.endsWith(".ass") || lower.endsWith(".ssa")) {
    return parseAss(content)
      .map((cue) => ({ start: cue.start, end: cue.end, text: cue.text }))
      .filter((cue) => cue.end > cue.start);
  }
  return parseSrt(content);
}

// ─── Text comparison ───

/**
 * Fold away presentation differences OCR is allowed to introduce: width
 * variants, case, punctuation, whitespace and line breaks. Letters and digits
 * in any script remain, so CJK cues are not erased.
 *
 * @param {string} text
 * @returns {string}
 */
export function normalizeSubtitleText(text) {
  return String(text ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

/**
 * Levenshtein distance over two rolling rows.
 *
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
function levenshteinDistance(a, b) {
  const left = [...a];
  const right = [...b];
  if (left.length === 0) return right.length;
  if (right.length === 0) return left.length;

  let previous = Array.from({ length: right.length + 1 }, (_, i) => i);
  for (let i = 1; i <= left.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= right.length; j += 1) {
      const substitution = previous[j - 1] + (left[i - 1] === right[j - 1] ? 0 : 1);
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, substitution);
    }
    previous = current;
  }
  return previous[right.length];
}

/**
 * Normalized Levenshtein similarity in [0, 1]. Empty input scores 0: a crop
 * with no text is a failure, not a vacuous match.
 *
 * @param {string} expected
 * @param {string} observed
 * @returns {number}
 */
export function textSimilarity(expected, observed) {
  const a = normalizeSubtitleText(expected);
  const b = normalizeSubtitleText(observed);
  if (a.length === 0 || b.length === 0) return 0;
  return 1 - levenshteinDistance(a, b) / Math.max(a.length, b.length);
}

/**
 * Compare a cue against OCR output. A cue may be split across OCR lines, or
 * share the band with unrelated text, so the whole block and each line are
 * candidates; the best one decides. Extra band text can lower the whole-block
 * score but cannot hide a missing cue, because every candidate still has to
 * carry the cue's own words.
 *
 * @param {string} expected
 * @param {string} observed
 * @returns {{similarity: number, candidate: string}}
 */
export function bestTextSimilarity(expected, observed) {
  const candidates = [String(observed ?? ""), ...String(observed ?? "").split(/\r?\n/)];
  let best = { similarity: 0, candidate: "" };
  for (const candidate of candidates) {
    const similarity = textSimilarity(expected, candidate);
    if (similarity > best.similarity) best = { similarity, candidate };
  }
  return best;
}

// ─── Sampling plan ───

function clamp(value, low, high) {
  return Math.min(Math.max(value, low), high);
}

/**
 * Two samples per cue, around the cue midpoint. Clamping keeps both samples
 * inside the cue even for very short cues.
 *
 * @param {Array<{start: number, end: number, text: string}>} cues
 * @param {{offsetSeconds?: number, marginSeconds?: number}} [options]
 * @returns {Array<{index: number, start: number, end: number, text: string, samples: number[]}>}
 */
export function planCueSamples(cues, options = {}) {
  const offset = options.offsetSeconds ?? SAMPLE_OFFSET_SECONDS;
  const margin = options.marginSeconds ?? 0.02;

  return (cues ?? []).map((cue, i) => {
    const midpoint = (cue.start + cue.end) / 2;
    const low = Math.min(cue.start + margin, midpoint);
    const high = Math.max(cue.end - margin, midpoint);
    return {
      index: i + 1,
      start: cue.start,
      end: cue.end,
      text: cue.text,
      samples: [clamp(midpoint - offset, low, high), clamp(midpoint + offset, low, high)],
    };
  });
}

// ─── Frame extraction & contact sheet ───

/**
 * Extract one cropped frame per planned sample.
 *
 * @param {object} p
 * @param {string} p.videoPath
 * @param {ReturnType<typeof planCueSamples>} p.plan
 * @param {string} p.outDir
 * @param {number} [p.cropBottom]
 * @param {string} [p.ffmpegBin]
 * @returns {Array<{cueIndex: number, sample: number, time: number, path: string}>}
 */
function extractSubtitleFrames({
  videoPath,
  plan,
  outDir,
  cropBottom = DEFAULT_CROP_BOTTOM,
  ffmpegBin = FFMPEG_BIN,
}) {
  mkdirSync(outDir, { recursive: true });
  const frames = [];
  const crop = cropBottom.toFixed(3);
  const offset = (1 - cropBottom).toFixed(3);

  for (const cue of plan) {
    for (let sample = 0; sample < cue.samples.length; sample += 1) {
      const time = cue.samples[sample];
      const path = join(
        outDir,
        `cue-${String(cue.index).padStart(3, "0")}-${String.fromCharCode(97 + sample)}.png`,
      );
      execFileSync(
        ffmpegBin,
        [
          "-y",
          "-hide_banner",
          "-loglevel",
          "error",
          "-ss",
          time.toFixed(3),
          "-i",
          videoPath,
          "-frames:v",
          "1",
          "-vf",
          `crop=iw:ih*${crop}:0:ih*${offset}`,
          path,
        ],
        { stdio: ["ignore", "ignore", "pipe"] },
      );
      frames.push({ cueIndex: cue.index, sample, time, path });
    }
  }

  return frames;
}

/**
 * Tile the sampled crops into one reviewable image. Frames are staged under
 * numeric names because ffmpeg's image sequence reader discards later inputs
 * whose geometry differs from the first.
 *
 * @param {object} p
 * @param {Array<{path: string}>} p.frames
 * @param {string} p.outPath
 * @param {string} [p.ffmpegBin]
 * @param {number} [p.columns]
 */
function buildContactSheet({ frames, outPath, ffmpegBin = FFMPEG_BIN, columns = 4 }) {
  if (!frames || frames.length === 0) return null;

  const rows = Math.ceil(frames.length / columns);
  const stageDir = join(dirname(outPath), ".contact-tiles");
  rmSync(stageDir, { recursive: true, force: true });
  mkdirSync(stageDir, { recursive: true });
  try {
    frames.forEach((frame, i) => {
      copyFileSync(frame.path, join(stageDir, `${String(i + 1).padStart(3, "0")}.png`));
    });
    mkdirSync(dirname(outPath), { recursive: true });
    execFileSync(
      ffmpegBin,
      [
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        join(stageDir, "%03d.png"),
        "-vf",
        `scale=360:-1,tile=${columns}x${rows}:padding=4:margin=4`,
        "-frames:v",
        "1",
        "-q:v",
        "3",
        outPath,
      ],
      { stdio: ["ignore", "ignore", "pipe"] },
    );
    return outPath;
  } finally {
    rmSync(stageDir, { recursive: true, force: true });
  }
}

// ─── ffprobe shape ───

function emptyShape() {
  return {
    width: 0,
    height: 0,
    duration: 0,
    hasAudio: false,
  };
}

/**
 * Pure contest-cut verdict over a probed shape.
 *
 * 1080p is accepted in either orientation: the contest cut is 1080x1920
 * portrait, so a literal `width >= 1920` would fail every real submission.
 *
 * @param {{width: number, height: number, duration: number, hasAudio: boolean}} shape
 * @param {typeof CONTEST_SHAPE} [contract]
 * @returns {{ok: boolean, failures: string[]}}
 */
export function evaluateContestShape(shape, contract = CONTEST_SHAPE) {
  const failures = [];
  const landscape = shape.width >= contract.minWidth && shape.height >= contract.minHeight;
  const portrait = shape.width >= contract.minHeight && shape.height >= contract.minWidth;
  if (!landscape && !portrait) {
    failures.push(
      `resolution ${shape.width}x${shape.height} below 1080p (${contract.minWidth}x${contract.minHeight} or ${contract.minHeight}x${contract.minWidth})`,
    );
  }
  if (!shape.hasAudio) failures.push("no audio stream");
  if (!(shape.duration >= contract.minDuration)) {
    failures.push(`duration ${shape.duration}s < ${contract.minDuration}s`);
  }
  if (!(shape.duration <= contract.maxDuration)) {
    failures.push(`duration ${shape.duration}s > ${contract.maxDuration}s`);
  }
  return { ok: failures.length === 0, failures };
}

/**
 * @param {string} videoPath
 * @param {{ffprobeBin?: string}} [options]
 * @returns {{width: number, height: number, duration: number, hasAudio: boolean}}
 */
function probeVideoShape(videoPath, { ffprobeBin = FFPROBE_BIN } = {}) {
  let info;
  try {
    info = JSON.parse(
      execFileSync(
        ffprobeBin,
        ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", videoPath],
        { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
      ),
    );
  } catch {
    return emptyShape();
  }

  const streams = info.streams ?? [];
  const video = streams.find((stream) => stream.codec_type === "video");
  const hasAudio = streams.some((stream) => stream.codec_type === "audio");
  const width = Number(video?.width ?? 0);
  const height = Number(video?.height ?? 0);
  const duration = Number(info.format?.duration ?? video?.duration ?? 0);
  return {
    width: Number.isFinite(width) ? width : 0,
    height: Number.isFinite(height) ? height : 0,
    duration: Number.isFinite(duration) ? duration : 0,
    hasAudio,
  };
}

// ─── Verdict ───

/**
 * Compare every cue's samples against the OCR text for that frame.
 *
 * @param {object} p
 * @param {ReturnType<typeof planCueSamples>} p.plan
 * @param {Array<{cueIndex: number, sample: number, time: number, path: string}>} p.frames
 * @param {Map<string, string | string[]>} p.ocrByPath
 * @param {number} [p.minSimilarity]
 */
export function evaluateRenderSubtitles({
  plan,
  frames,
  ocrByPath,
  minSimilarity = DEFAULT_MIN_SIMILARITY,
}) {
  const frameByCueSample = new Map(
    (frames ?? []).map((frame) => [`${frame.cueIndex}:${frame.sample}`, frame]),
  );

  const cues = (plan ?? []).map((cue) => {
    const samples = cue.samples.map((time, sample) => {
      const frame = frameByCueSample.get(`${cue.index}:${sample}`);
      const stored = frame ? (ocrByPath.get(frame.path) ?? "") : "";
      const readings = Array.isArray(stored) ? stored : [stored];
      let best = { similarity: 0, candidate: "" };
      let ocr = readings[0] ?? "";
      for (const reading of readings) {
        const scored = bestTextSimilarity(cue.text, reading);
        if (scored.similarity > best.similarity) {
          best = scored;
          ocr = reading;
        }
      }
      const { similarity, candidate } = best;
      return {
        time,
        frame: frame?.path ?? null,
        ocr,
        matched: candidate,
        similarity: Number(similarity.toFixed(4)),
        ok: similarity >= minSimilarity,
      };
    });
    const worst = samples.reduce(
      (lowest, sample) => (sample.similarity < lowest.similarity ? sample : lowest),
      samples[0] ?? { similarity: 0, ok: false },
    );
    return {
      index: cue.index,
      start: cue.start,
      end: cue.end,
      text: cue.text,
      samples,
      similarity: worst.similarity,
      ok: samples.length > 0 && samples.every((sample) => sample.ok),
    };
  });

  return {
    cues,
    passed: cues.filter((cue) => cue.ok).length,
    failed: cues.filter((cue) => !cue.ok).length,
    ok: cues.length > 0 && cues.every((cue) => cue.ok),
  };
}

function summarizeReport(report) {
  return {
    ok: report.ok,
    reason: report.reason ?? null,
    provider: report.provider,
    cueCount: report.cueCount,
    passed: report.passed,
    failed: report.failed,
    contestCut: report.contestCut,
    shape: report.shape,
    contestShape: report.contestShape,
    contactSheet: report.contactSheet,
    reportFile: report.reportFile,
    failedCues: (report.cues ?? [])
      .filter((cue) => !cue.ok)
      .map((cue) => ({
        index: cue.index,
        start: cue.start,
        end: cue.end,
        text: cue.text,
        similarity: cue.similarity,
        samples: cue.samples.map((sample) => ({
          time: sample.time,
          similarity: sample.similarity,
          ocr: sample.ocr,
        })),
      })),
  };
}

/**
 * Run the whole gate.
 *
 * @param {object} p
 * @param {string} p.videoPath
 * @param {string} p.subtitlesPath
 * @param {string} [p.outDir] Defaults to `<video dir>/render-subtitles`.
 * @param {number} [p.cropBottom]
 * @param {number} [p.minSimilarity]
 * @param {boolean} [p.contestCut]
 * @param {boolean} [p.keepFrames]
 * @param {{recognize: (paths: string[]) => Map<string, string | string[]>, recognizeCandidates?: (paths: string[]) => Map<string, string[]>, id: string}} [p.ocr]
 * @param {object} [p.deps] Test seams: extractFrames / probeShape / buildSheet / ocrProvider
 * @returns {Promise<object>} Report; `ok` is the gate verdict.
 */
export async function verifyRenderSubtitles({
  videoPath,
  subtitlesPath,
  outDir,
  cropBottom = DEFAULT_CROP_BOTTOM,
  minSimilarity = DEFAULT_MIN_SIMILARITY,
  contestCut = false,
  keepFrames = false,
  ocr,
  deps = {},
}) {
  const startedAt = new Date().toISOString();
  const out = outDir ?? join(dirname(videoPath), "render-subtitles");
  const framesDir = join(out, "frames");
  const reportFile = join(out, "report.json");

  if (!existsSync(videoPath)) throw new Error(`video not found: ${videoPath}`);
  if (!existsSync(subtitlesPath)) throw new Error(`subtitles not found: ${subtitlesPath}`);
  if (!(cropBottom > 0.05 && cropBottom < 0.9)) {
    throw new Error(`cropBottom must be in (0.05, 0.9), got ${cropBottom}`);
  }

  const probeShape = deps.probeShape ?? ((path) => probeVideoShape(path));
  const extractFrames = deps.extractFrames ?? extractSubtitleFrames;
  const buildSheet = deps.buildSheet ?? buildContactSheet;
  const resolveOcr = deps.ocrProvider ?? resolveOcrProvider;

  const shape = probeShape(videoPath);
  const contestShape = contestCut ? evaluateContestShape(shape) : { ok: true, failures: [] };
  const cues = loadSubtitleCues(subtitlesPath);
  const plan = planCueSamples(cues);

  let provider = null;
  let ocrError = null;
  if (cues.length > 0) {
    try {
      provider = ocr ?? resolveOcr();
    } catch (error) {
      ocrError = String(error?.message ?? error);
    }
  }

  const base = {
    startedAt,
    videoPath,
    subtitlesPath,
    cropBottom,
    minSimilarity,
    contestCut,
    shape,
    contestShape,
    cueCount: cues.length,
    provider: provider?.id ?? null,
  };

  if (cues.length === 0) {
    const report = {
      ...base,
      ok: false,
      reason: "no-cues",
      passed: 0,
      failed: 0,
      cues: [],
      contactSheet: null,
      reportFile,
    };
    mkdirSync(out, { recursive: true });
    writeFileSync(reportFile, `${JSON.stringify(report, null, 2)}\n`);
    return { ...report, summary: summarizeReport(report) };
  }

  if (!provider) {
    const report = {
      ...base,
      ok: false,
      reason: "ocr-unavailable",
      error: ocrError ?? "no OCR provider (macOS Vision or tesseract chi_sim) available",
      passed: 0,
      failed: cues.length,
      cues: [],
      contactSheet: null,
      reportFile,
    };
    mkdirSync(out, { recursive: true });
    writeFileSync(reportFile, `${JSON.stringify(report, null, 2)}\n`);
    return { ...report, summary: summarizeReport(report) };
  }

  const frames = extractFrames({ videoPath, plan, outDir: framesDir, cropBottom });
  const framePaths = frames.map((frame) => frame.path);
  const rawOcrByPath = provider.recognize(framePaths);
  let evaluation = evaluateRenderSubtitles({
    plan,
    frames,
    ocrByPath: rawOcrByPath,
    minSimilarity,
  });
  // Only frames whose raw reading misses the threshold are re-read with the
  // enhancement variants. The raw pass keeps the common case fast; the
  // threshold and the every-sample rule are unchanged.
  if (!evaluation.ok && typeof provider.recognizeCandidates === "function") {
    const failedPaths = [
      ...new Set(
        evaluation.cues
          .filter((cue) => !cue.ok)
          .flatMap((cue) =>
            cue.samples.filter((sample) => !sample.ok).map((sample) => sample.frame),
          )
          .filter(Boolean),
      ),
    ];
    if (failedPaths.length > 0) {
      const enhanced = provider.recognizeCandidates(failedPaths);
      const combined = new Map(rawOcrByPath);
      for (const [framePath, readings] of enhanced) {
        const raw = rawOcrByPath.get(framePath) ?? "";
        combined.set(framePath, Array.isArray(readings) ? [raw, ...readings] : readings);
      }
      evaluation = evaluateRenderSubtitles({ plan, frames, ocrByPath: combined, minSimilarity });
    }
  }
  const contactSheet = buildSheet({
    frames,
    outPath: join(out, "contact-sheet.jpg"),
  });

  const report = {
    ...base,
    ok: evaluation.ok && contestShape.ok,
    reason: evaluation.ok ? (contestShape.ok ? null : "contest-shape") : "cue-mismatch",
    passed: evaluation.passed,
    failed: evaluation.failed,
    cues: evaluation.cues,
    contactSheet,
    reportFile,
    finishedAt: new Date().toISOString(),
  };

  mkdirSync(out, { recursive: true });
  writeFileSync(reportFile, `${JSON.stringify(report, null, 2)}\n`);
  if (!keepFrames) rmSync(framesDir, { recursive: true, force: true });

  return { ...report, summary: summarizeReport(report) };
}

/**
 * Map a gate report to the CLI exit contract: 0 pass, 1 gate failure, 2 cannot
 * run. `ocr-unavailable` is the latter — a missing local backend is an
 * operational failure, not evidence that the rendered cut lacks subtitles.
 *
 * @param {{ok: boolean, reason?: string | null}} report
 * @returns {0 | 1 | 2}
 */
export function exitCodeForReport(report) {
  if (report.ok) return 0;
  return report.reason === "ocr-unavailable" ? 2 : 1;
}

export { summarizeReport };
