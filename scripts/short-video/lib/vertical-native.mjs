/**
 * vertical-native.mjs — decide whether a clip is *natively* vertical, not just
 * a 16:9 video parked inside a 9:16 canvas (#1696 Phase 2C).
 *
 * A container check alone is insufficient: the 2A census found 25 negatives
 * whose container was already 9:16 but whose pixels were a horizontal block on
 * a branded/blurred background. The frame layer therefore looks for two
 * independent signals, each on a 90×160 RGB sample:
 *
 *   1. flat bands anchored at the edges (letterbox / pillarbox / solid matte);
 *   2. a low-detail top+bottom with a high-detail middle band (embedded block).
 *
 * The detector is deliberately conservative: it reports `needs_review` instead
 * of pretending certainty on borderline frames, and the harvester keeps the
 * three sampled frames beside the clip so a human can adjudicate. Precision on
 * the 202-sample 2A set is measured by `--validate`, not assumed here.
 */

const LUMA_R = 0.2126;
const LUMA_G = 0.7152;
const LUMA_B = 0.0722;

export const NATIVE_THRESHOLDS = Object.freeze({
  /** Flat band is considered a matte when it is this share of the frame. */
  maxBorderShare: 0.16,
  /** Below this share the frame is treated as full-bleed. */
  cleanBorderShare: 0.08,
  /** Row/column is flat when luma std and horizontal edge energy stay below these. */
  flatStd: 8,
  flatEdge: 4,
  /** Middle band edge energy must exceed this before an embedded block is claimed. */
  minMiddleEdge: 2,
  /** Top/bottom energy below this share of the middle is "embedded". */
  embeddedRatio: 0.45,
  minEmbeddedBandShare: 0.3,
});

function lumaAt(buffer, offset) {
  return LUMA_R * buffer[offset] + LUMA_G * buffer[offset + 1] + LUMA_B * buffer[offset + 2];
}

/** Per-row and per-column luma statistics for one RGB24 frame. */
export function analyzeFrameRgb(buffer, width, height, thresholds = NATIVE_THRESHOLDS) {
  if (!Buffer.isBuffer(buffer) || buffer.length !== width * height * 3) {
    throw new Error("analyzeFrameRgb: buffer length does not match width×height×3");
  }
  const rows = new Array(height);
  const cols = new Array(width).fill(null).map(() => ({ sum: 0, sumSq: 0, edge: 0 }));
  for (let y = 0; y < height; y += 1) {
    let sum = 0;
    let sumSq = 0;
    let edge = 0;
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 3;
      const luma = lumaAt(buffer, offset);
      sum += luma;
      sumSq += luma * luma;
      const col = cols[x];
      col.sum += luma;
      col.sumSq += luma * luma;
      if (x > 0) {
        const previous = lumaAt(buffer, offset - 3);
        const delta = Math.abs(luma - previous);
        edge += delta;
        col.edge += delta;
      }
    }
    const mean = sum / width;
    rows[y] = {
      mean,
      std: Math.sqrt(Math.max(0, sumSq / width - mean * mean)),
      edge: edge / Math.max(1, width - 1),
    };
  }
  for (let x = 0; x < width; x += 1) {
    const col = cols[x];
    const mean = col.sum / height;
    col.mean = mean;
    col.std = Math.sqrt(Math.max(0, col.sumSq / height - mean * mean));
    col.edge = col.edge / Math.max(1, height);
    delete col.sum;
    delete col.sumSq;
  }

  const isFlatRow = (row) => row.std <= thresholds.flatStd && row.edge <= thresholds.flatEdge;
  const isFlatCol = (col) => col.std <= thresholds.flatStd && col.edge <= thresholds.flatEdge;

  let top = 0;
  while (top < height && isFlatRow(rows[top])) top += 1;
  let bottom = 0;
  while (bottom < height - top && isFlatRow(rows[height - 1 - bottom])) bottom += 1;
  let left = 0;
  while (left < width && isFlatCol(cols[left])) left += 1;
  let right = 0;
  while (right < width - left && isFlatCol(cols[width - 1 - right])) right += 1;

  const bandEnergy = (from, to) => {
    let sum = 0;
    for (let y = from; y < to; y += 1) sum += rows[y].edge;
    return sum / Math.max(1, to - from);
  };
  const top20 = bandEnergy(0, Math.max(1, Math.round(height * 0.2)));
  const middle = bandEnergy(Math.round(height * 0.3), Math.max(1, Math.round(height * 0.7)));
  const bottom20 = bandEnergy(Math.round(height * 0.8), height);
  const middleBand = middle >= thresholds.minMiddleEdge;
  const embeddedBand =
    middleBand &&
    top20 < middle * thresholds.embeddedRatio &&
    bottom20 < middle * thresholds.embeddedRatio;

  return {
    width,
    height,
    topRows: top,
    bottomRows: bottom,
    leftCols: left,
    rightCols: right,
    borderShare: (top + bottom) / height,
    sideShare: (left + right) / width,
    topEnergy: top20,
    middleEnergy: middle,
    bottomEnergy: bottom20,
    embeddedBand,
  };
}

/**
 * Worst-case aggregation across the three sampled frames. A single frame with
 * a large matte is enough to reject: a clip that is only vertical for part of
 * its duration is not a native vertical clip.
 */
export function decideNativeVertical({ width, height, frames }) {
  const list = Array.isArray(frames) ? frames.filter(Boolean) : [];
  if (!(height > width)) {
    return {
      native: false,
      confidence: 1,
      needsReview: false,
      reason: "container is not portrait",
      evidence: { width, height, frames: list },
    };
  }
  if (list.length === 0) {
    return {
      native: true,
      confidence: 0.4,
      needsReview: true,
      reason: "no frame sample — container only",
      evidence: { width, height, frames: [] },
    };
  }

  const maxBorder = Math.max(...list.map((frame) => frame.borderShare));
  const maxSide = Math.max(...list.map((frame) => frame.sideShare));
  const embeddedFrames = list.filter((frame) => frame.embeddedBand).length;
  const evidence = {
    width,
    height,
    maxBorderShare: Number(maxBorder.toFixed(4)),
    maxSideShare: Number(maxSide.toFixed(4)),
    embeddedFrames,
    frames: list,
  };

  if (maxBorder > NATIVE_THRESHOLDS.maxBorderShare || maxSide > NATIVE_THRESHOLDS.maxBorderShare) {
    return {
      native: false,
      confidence: 0.95,
      needsReview: false,
      reason: `flat matte covers ${(Math.max(maxBorder, maxSide) * 100).toFixed(1)}% of the frame`,
      evidence,
    };
  }
  if (embeddedFrames >= Math.max(2, Math.ceil(list.length / 2))) {
    return {
      native: false,
      confidence: 0.85,
      needsReview: false,
      reason: "low-detail top/bottom around a horizontal middle band",
      evidence,
    };
  }
  if (
    maxBorder <= NATIVE_THRESHOLDS.cleanBorderShare &&
    maxSide <= NATIVE_THRESHOLDS.cleanBorderShare
  ) {
    return {
      native: true,
      confidence: 0.9,
      needsReview: false,
      reason: "content fills the portrait frame",
      evidence,
    };
  }
  return {
    native: true,
    confidence: 0.5,
    needsReview: true,
    reason: "borderline matte — contact sheet review required",
    evidence,
  };
}
