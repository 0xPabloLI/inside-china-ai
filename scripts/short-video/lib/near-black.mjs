/**
 * Whole-cut near-black ratio (#1796).
 *
 * #1793 fixed one structural path that let a black-PPT cut ship: an evidence
 * card whose contained picture only covered 47% of the card height. But that
 * gate only knows that one shape of "mostly black". The original defect was
 * measured by hand — 81–98% of every sampled frame was near-black, average
 * ~90% — and nothing in the pipeline ever asked "how much of this delivered
 * cut is black?".
 *
 * This module is that direct measurement: sample N frames at a fixed interval
 * across the whole file, compute each frame's near-black pixel ratio
 * (luminance < 12/255, i.e. the canvas #0a0a14 and true black, not dim
 * pictures), and judge the MEDIAN frame. A median above 75% means most of the
 * cut is bare canvas — the "black-PPT" look — regardless of which layout or
 * gate produced it.
 *
 * Calibration (2026-12-06, #1793 evidence):
 *   - ai-pace-pushback v1 (the defect): 81–98% per frame, average ~90% → FAIL
 *   - ai-pace-pushback v4 (after fix): ~72% → PASS
 *   - normal packs measured for this ticket: 10–62% median
 * 75% sits between the fixed cut and the defect with room on both sides; a
 * deliberately dark brand/night cut can waive it with VIDEO_ALLOW_DARK_CUT=1
 * and a stated reason in the delivery notes.
 *
 * The median is deliberate: a cut may legitimately hold one black transition
 * or a dark CTA card; it may not spend most of its runtime there.
 */

import { execFileSync } from "child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { PNG } from "pngjs";
import { FFMPEG_BIN, FFPROBE_BIN } from "./ffmpeg-bins.mjs";
import { luminance } from "./frame-analysis.mjs";

/** Pixels at or below this luminance (0-255) count as near-black. */
export const NEAR_BLACK_LUMINANCE = 12;

/** Median frame ratio above this fails the cut. */
export const NEAR_BLACK_MEDIAN_FAIL = 0.75;

/** Fixed sample count; the interval is duration / count. */
export const NEAR_BLACK_SAMPLE_COUNT = 10;

/** Pixel sampling step (every Nth pixel in x and y). */
const SAMPLE_STEP = 4;

/**
 * Ratio of near-black pixels in one decoded frame.
 *
 * @param {{data: Uint8Array|Buffer, width: number, height: number}} buf
 * @param {{threshold?: number, step?: number}} [options]
 * @returns {number} 0-1
 */
export function nearBlackRatio(buf, { threshold = NEAR_BLACK_LUMINANCE, step = SAMPLE_STEP } = {}) {
  if (!buf?.width || !buf?.height) return 0;
  let black = 0;
  let total = 0;
  for (let y = 0; y < buf.height; y += step) {
    for (let x = 0; x < buf.width; x += step) {
      const idx = (buf.width * y + x) * 4;
      const lum = luminance(buf.data[idx], buf.data[idx + 1], buf.data[idx + 2]);
      if (lum < threshold) black++;
      total++;
    }
  }
  return total === 0 ? 0 : black / total;
}

/**
 * Median of a numeric list.
 *
 * @param {number[]} values
 * @returns {number}
 */
export function medianOf(values) {
  if (!Array.isArray(values) || values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * ffmpeg `fps` value that yields `count` frames across `duration`.
 *
 * @param {number} duration seconds
 * @param {number} [count]
 * @returns {number}
 */
export function nearBlackSampleFps(duration, count = NEAR_BLACK_SAMPLE_COUNT) {
  if (!Number.isFinite(duration) || duration <= 0) {
    throw new Error(`cannot sample a cut with duration ${duration}`);
  }
  const frames = Math.max(1, Math.round(count));
  return Number((frames / duration).toFixed(6));
}

/**
 * Judge sampled per-frame ratios.
 *
 * @param {{ratios?: number[], threshold?: number, waived?: boolean}} [options]
 * @returns {{level: "pass"|"warn"|"fail", check: string, detail: string, fix?: string, metrics?: object}}
 */
export function evaluateNearBlackCut({
  ratios = [],
  threshold = NEAR_BLACK_MEDIAN_FAIL,
  waived = false,
} = {}) {
  const CHECK = "Whole-cut darkness";
  const pct = (value) => Math.round(value * 100);
  const median = medianOf(ratios);
  const min = ratios.length ? Math.min(...ratios) : 0;
  const max = ratios.length ? Math.max(...ratios) : 0;
  const numbers = `${ratios.length} frames · median ${pct(median)}% near-black (range ${pct(min)}–${pct(max)}%)`;

  if (waived) {
    return {
      level: "warn",
      check: CHECK,
      detail: `waived by VIDEO_ALLOW_DARK_CUT=1 — ${numbers}`,
      metrics: { median, min, max, frames: ratios.length, threshold, waived: true },
    };
  }

  if (ratios.length < 3) {
    return {
      level: "warn",
      check: CHECK,
      detail: `not measurable — only ${ratios.length} frame(s) extracted; skip is not a pass`,
      metrics: { median, min, max, frames: ratios.length, threshold },
    };
  }

  if (median > threshold) {
    return {
      level: "fail",
      check: CHECK,
      detail: `${numbers} — median above the ${pct(threshold)}% ceiling; most of the cut is bare canvas`,
      fix:
        'Replace the empty canvas with a full-bleed picture or a same-source `fill: "blur"` bed, ' +
        "or recapture the evidence taller. A deliberately dark cut must set " +
        "VIDEO_ALLOW_DARK_CUT=1 and state the reason in the delivery notes.",
      metrics: { median, min, max, frames: ratios.length, threshold },
    };
  }

  return {
    level: "pass",
    check: CHECK,
    detail: `${numbers} — under the ${pct(threshold)}% ceiling`,
    metrics: { median, min, max, frames: ratios.length, threshold },
  };
}

/**
 * Sample a rendered video and return per-frame near-black ratios.
 *
 * ffmpeg's `fps` filter picks evenly spaced frames across the whole file in
 * one decode pass; `-frames:v` caps the output when rounding produces one
 * extra frame. Frames go to a private temp dir and are removed afterwards.
 *
 * @param {object} options
 * @param {string} options.videoPath
 * @param {number} [options.sampleCount]
 * @param {string} [options.ffmpegBin]
 * @param {string} [options.ffprobeBin]
 * @returns {{duration: number, fps: number, ratios: number[], median: number, frames: number}}
 */
export function measureNearBlackCut({
  videoPath,
  sampleCount = NEAR_BLACK_SAMPLE_COUNT,
  ffmpegBin = FFMPEG_BIN,
  ffprobeBin = FFPROBE_BIN,
}) {
  const duration = Number(
    execFileSync(
      ffprobeBin,
      ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", videoPath],
      { encoding: "utf8", timeout: 30_000 },
    ).trim(),
  );
  const fps = nearBlackSampleFps(duration, sampleCount);
  const dir = mkdtempSync(join(tmpdir(), "near-black-"));
  try {
    execFileSync(
      ffmpegBin,
      [
        "-v",
        "error",
        "-i",
        videoPath,
        "-vf",
        `fps=${fps}`,
        "-frames:v",
        String(sampleCount),
        join(dir, "frame-%03d.png"),
      ],
      { timeout: 120_000 },
    );
    const files = readdirSync(dir)
      .filter((name) => /^frame-\d{3}\.png$/.test(name))
      .sort();
    const ratios = files.map((name) => {
      // `dir` is the temp directory this function just created with mkdtemp;
      // `name` matched the frame-NNN.png pattern above. Neither is user text,
      // and a bare file name cannot express `../`.
      // nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal
      const png = PNG.sync.read(readFileSync(join(dir, name)));
      return nearBlackRatio({ data: png.data, width: png.width, height: png.height });
    });
    return {
      duration,
      fps,
      ratios,
      median: medianOf(ratios),
      frames: ratios.length,
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
