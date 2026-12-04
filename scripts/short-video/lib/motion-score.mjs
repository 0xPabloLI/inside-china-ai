/**
 * Motion energy scoring — the measured half of the "most dynamic clip opens"
 * rule (#1744, docs/content-pipeline.md → 动感优先于「有视频」).
 *
 * The existing motion-first gates answer "is a video present?" and "is the
 * first media a video?". Neither answers "is it the most dynamic usable clip?".
 * This module produces one deterministic 0-100 score per clip so candidates can
 * be compared on the same scale:
 *
 *   - frame-to-frame change: 8 fps, 64x36 grayscale, mean absolute difference
 *     between consecutive frames over the first 2s (or a declared clip offset).
 *   - cut density: consecutive-frame diffs at/above a hard-cut threshold add a
 *     bounded bonus, so a fast montage outranks a slow pan with similar average
 *     change.
 *
 * The score is advisory. It never decides that a clip is *good* — only how much
 * the picture changes. A slow clip can still be the right hook when the author
 * declares why (spoiler, fact mismatch, rights, original audio), which is the
 * same escape hatch as checkHookVisualPriority / checkAssetOrderPriority.
 *
 * Calibration (2026-12-04, M4 assets, first 2s):
 *   m4-gargantua (slow ring)        meanDiff 1.01 → 10
 *   m4-code-to-everything (montage) meanDiff 1.41 → 13
 *   m4-vase (near-static)           meanDiff 0.39 →  4
 *   m4-bread (product motion)       meanDiff 5.00 → 39
 *   m4-motion-reel (fast cuts)      meanDiff 17.73 → 88
 *
 * @module motion-score
 */

import { existsSync } from "fs";
import { resolve } from "path";
import { spawnSync } from "child_process";
import { ffmpegMeasureCmd } from "./tts/ffmpeg-cmd.mjs";
import { mediaRoleOf, MEDIA_ROLE } from "./media-role.mjs";

/** Score schema version; bump when the sampling or normalization changes. */
export const MOTION_SCORE_VERSION = "motion-score-v1";

/** A hook must reach this share of the strongest clip's score. */
export const HOOK_MOTION_TOLERANCE = 0.8;

export const MOTION_SAMPLE = Object.freeze({
  width: 64,
  height: 36,
  fps: 8,
  windowMs: 2000,
  cutThreshold: 32,
});

const DEFAULT_TIMEOUT_MS = 60_000;

/**
 * Mean absolute frame difference on grayscale frames.
 *
 * Kept pure so the scoring contract is testable without decoding a video.
 * `buffer` is a concatenation of `width * height`-byte grayscale frames.
 *
 * @param {Buffer|Uint8Array} buffer
 * @param {{width?: number, height?: number, cutThreshold?: number}} [opts]
 * @returns {{frameCount: number, meanDiff: number, maxDiff: number, cutCount: number, diffs: number[]}}
 */
export function analyzeFrameDiffs(buffer, opts = {}) {
  const width = opts.width ?? MOTION_SAMPLE.width;
  const height = opts.height ?? MOTION_SAMPLE.height;
  const cutThreshold = opts.cutThreshold ?? MOTION_SAMPLE.cutThreshold;
  const frameSize = width * height;
  const frameCount = Math.floor((buffer?.length ?? 0) / frameSize);
  const diffs = [];

  for (let index = 1; index < frameCount; index += 1) {
    const previous = (index - 1) * frameSize;
    const current = index * frameSize;
    let total = 0;
    for (let pixel = 0; pixel < frameSize; pixel += 1) {
      total += Math.abs(buffer[current + pixel] - buffer[previous + pixel]);
    }
    diffs.push(total / frameSize);
  }

  if (diffs.length === 0) {
    return { frameCount, meanDiff: 0, maxDiff: 0, cutCount: 0, diffs: [] };
  }

  const meanDiff = diffs.reduce((sum, value) => sum + value, 0) / diffs.length;
  const maxDiff = Math.max(...diffs);
  const cutCount = diffs.filter((value) => value >= cutThreshold).length;
  return { frameCount, meanDiff, maxDiff, cutCount, diffs };
}

/**
 * Map frame statistics onto the shared 0-100 scale.
 *
 * The exponential curve keeps low-motion cinematic clips distinguishable
 * instead of collapsing them all to zero (1.0 and 1.4 meanDiff are different
 * candidates even though both are far from a montage). Cut density adds at most
 * 20 points so it can break ties but cannot make a static clip look dynamic.
 *
 * @param {{meanDiff?: number, cutCount?: number}} stats
 * @returns {number} integer 0-100
 */
export function motionScoreFromDiff(stats = {}) {
  const meanDiff = Math.max(0, Number(stats.meanDiff) || 0);
  const cutCount = Math.max(0, Number(stats.cutCount) || 0);
  const motion = 100 * (1 - Math.exp(-meanDiff / 10));
  const cutBonus = Math.min(cutCount, 4) * 5;
  return Math.max(0, Math.min(100, Math.round(motion + cutBonus)));
}

/**
 * Score one clip window. Throws when the clip is unreadable or yields fewer
 * than two frames — callers decide whether that is a warning or a skip.
 *
 * @param {string} videoPath
 * @param {object} [opts]
 * @param {number} [opts.startMs] - clip offset to sample from (videoStartOffsetMs)
 * @param {number} [opts.windowMs]
 * @param {number} [opts.fps]
 * @param {number} [opts.width]
 * @param {number} [opts.height]
 * @param {number} [opts.timeoutMs]
 * @returns {object}
 */
export function scoreMotionWindow(videoPath, opts = {}) {
  if (!videoPath || !existsSync(videoPath)) {
    throw new Error(`motion score: file not found: ${videoPath}`);
  }
  const width = opts.width ?? MOTION_SAMPLE.width;
  const height = opts.height ?? MOTION_SAMPLE.height;
  const fps = opts.fps ?? MOTION_SAMPLE.fps;
  const windowMs = opts.windowMs ?? MOTION_SAMPLE.windowMs;
  const startMs = Math.max(0, Number(opts.startMs) || 0);
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const filter = `fps=${fps},scale=${width}:${height},format=gray`;

  // -ss before -i is a fast seek; the window is short and the score compares
  // candidates sampled the same way, so keyframe landing is acceptable.
  const result = spawnSync(
    ffmpegMeasureCmd,
    [
      "-hide_banner",
      "-loglevel",
      "error",
      "-ss",
      (startMs / 1000).toFixed(3),
      "-t",
      (windowMs / 1000).toFixed(3),
      "-i",
      videoPath,
      "-vf",
      filter,
      "-an",
      "-sn",
      "-dn",
      "-f",
      "rawvideo",
      "-pix_fmt",
      "gray",
      "-",
    ],
    { maxBuffer: 64 * 1024 * 1024, timeout: timeoutMs },
  );
  if (result.error) throw result.error;
  if (result.status !== 0) {
    const tail = String(result.stderr ?? "")
      .trim()
      .split("\n")
      .slice(-3)
      .join(" | ");
    throw new Error(`motion score: ffmpeg failed (${result.status}): ${tail}`);
  }

  const stats = analyzeFrameDiffs(result.stdout, { width, height });
  if (stats.frameCount < 2) {
    throw new Error(`motion score: fewer than 2 frames decoded from ${videoPath}`);
  }
  return {
    schemaVersion: MOTION_SCORE_VERSION,
    path: videoPath,
    startMs,
    windowMs,
    fps,
    width,
    height,
    frameCount: stats.frameCount,
    meanDiff: Number(stats.meanDiff.toFixed(2)),
    maxDiff: Number(stats.maxDiff.toFixed(2)),
    cutCount: stats.cutCount,
    score: motionScoreFromDiff(stats),
  };
}

function scoreEntry(value) {
  if (Number.isFinite(value)) return { score: value };
  if (value && Number.isFinite(value.score)) return value;
  return null;
}

function sceneMotionScore(scene, motionScores) {
  if (!scene?.media?.path || !motionScores) return null;
  return scoreEntry(motionScores[scene.id]) ?? scoreEntry(motionScores[scene.media.path]);
}

function isCta(scene) {
  return scene?.visualType === "cta" || scene?.sceneType === "cta";
}

function isRenderableEvidenceVideo(scene) {
  return (
    !isCta(scene) && scene?.media?.type === "video" && mediaRoleOf(scene) === MEDIA_ROLE.EVIDENCE
  );
}

/**
 * Compare the hook's motion score with the strongest renderable evidence clip.
 *
 * Returns `null` when the comparison cannot be made: no scores, a hook that is
 * not a renderable evidence video (checkHookVisualPriority owns that case), or
 * no second clip to compare against.
 *
 * @param {Array} scenes
 * @param {object} meta
 * @param {Record<string, number|object>} motionScores - keyed by scene id or media path
 * @returns {null|{hookScore: number, maxScore: number, ratio: number, bestScene: object, reason: string|null, violates: boolean}}
 */
export function evaluateHookMotion(scenes, meta = {}, motionScores = {}) {
  const hook = scenes?.[0] ?? null;
  if (!hook || !isRenderableEvidenceVideo(hook)) return null;
  const hookEntry = sceneMotionScore(hook, motionScores);
  if (!hookEntry) return null;

  const candidates = (scenes ?? [])
    .filter(isRenderableEvidenceVideo)
    .map((scene) => ({ scene, entry: sceneMotionScore(scene, motionScores) }))
    .filter(({ entry }) => entry);

  if (candidates.length < 2) return null;

  const best = candidates.reduce((winner, current) =>
    current.entry.score > winner.entry.score ? current : winner,
  );
  const maxScore = best.entry.score;
  if (maxScore <= 0) return null;

  const ratio = hookEntry.score / maxScore;
  const declared =
    typeof meta?.assetOrderReason === "string" && meta.assetOrderReason.trim()
      ? meta.assetOrderReason.trim()
      : typeof meta?.hookVisualPriorityReason === "string" && meta.hookVisualPriorityReason.trim()
        ? meta.hookVisualPriorityReason.trim()
        : null;

  return {
    hookScore: hookEntry.score,
    maxScore,
    ratio: Number(ratio.toFixed(2)),
    bestScene: best.scene,
    reason: declared,
    violates: ratio < HOOK_MOTION_TOLERANCE && !declared,
  };
}

/**
 * Score every bound video scene in a content pack.
 *
 * Failures are collected, not thrown: a missing fixture or an unreadable clip
 * is already reported by the media gates, and an advisory check must not turn
 * it into a second, less actionable failure.
 *
 * @param {Array} scenes
 * @param {string} contentDirAbs
 * @param {object} [opts]
 * @returns {{scores: Record<string, object>, errors: Record<string, string>}}
 */
export function collectMotionScores(scenes, contentDirAbs, opts = {}) {
  const scores = {};
  const errors = {};
  for (const scene of scenes ?? []) {
    if (scene?.media?.type !== "video" || !scene.media.path) continue;
    const absolute = resolve(contentDirAbs, scene.media.path);
    try {
      scores[scene.id] =
        scoreMotionWindow(absolute, {
          startMs: scene.media.videoStartOffsetMs ?? 0,
          ...opts,
        }) ?? null;
    } catch (error) {
      errors[scene.id] = error.message;
    }
  }
  return { scores, errors };
}
