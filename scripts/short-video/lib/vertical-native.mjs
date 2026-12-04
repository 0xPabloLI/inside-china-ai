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

/**
 * Defaults are the 2C-2 regression package (#1711): median of three frames,
 * a 16–30% human-review band, soft flat backgrounds (sky/white/black stage)
 * deferred instead of rejected, and embedded top/bottom cards deferred too.
 * The pre-2C-2 semantics remain available by passing `LEGACY_THRESHOLDS`
 * from the regression module; they are not the default any more.
 */
export const NATIVE_THRESHOLDS = Object.freeze({
  /** Flat band is considered a matte when it is this share of the frame. */
  maxBorderShare: 0.3,
  /** At or below this share the frame is treated as full-bleed. */
  cleanBorderShare: 0.16,
  /** Row/column is flat when luma std and horizontal edge energy stay below these. */
  flatStd: 8,
  flatEdge: 4,
  /** "max" keeps the legacy semantics: any sampled frame with a matte rejects.
   * "majority" reads a 3-frame sample as the video's dominant framing. */
  frameAggregation: "majority",
  /** Middle band edge energy must exceed this before an embedded block is claimed. */
  minMiddleEdge: 2,
  /** Top/bottom energy below this share of the middle is "embedded". */
  embeddedRatio: 0.45,
  /** "reject" keeps the legacy semantics; "review" defers to a contact sheet. */
  embeddedAction: "review",
  /** Treat a large flat band with a soft boundary as a scene, not a matte. */
  flatSceneException: true,
  /** Only above this share is the soft boundary read as a full-frame scene. */
  softSceneMinShare: 0.4,
  /** Max luma jump at the band/content boundary that still reads as "scene". */
  softBoundaryMax: 16,
  /** Majority aggregation with one strong matte frame is mixed framing, not clean. */
  mixedFrameAction: "review",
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

  // A flat band is not automatically a matte: a sky, a white wall or a dark
  // stage is also flat, but the transition into the subject is soft. The mean
  // luma jump at the band/content boundary is the cheapest signal that tells
  // a hard letterbox edge from a flat scene background (#1711 2C-2).
  const meanOfRows = (from, to) => {
    if (to <= from) return null;
    let sum = 0;
    for (let y = from; y < to; y += 1) sum += rows[y].mean;
    return sum / (to - from);
  };
  const meanOfCols = (from, to) => {
    if (to <= from) return null;
    let sum = 0;
    for (let x = from; x < to; x += 1) sum += cols[x].mean;
    return sum / (to - from);
  };
  const topBandMean = meanOfRows(0, top);
  const bottomBandMean = meanOfRows(height - bottom, height);
  const leftBandMean = meanOfCols(0, left);
  const rightBandMean = meanOfCols(width - right, width);
  const topBoundaryDelta =
    top > 0 && top < height ? Math.abs(rows[top - 1].mean - rows[top].mean) : 0;
  const bottomBoundaryDelta =
    bottom > 0 && bottom < height
      ? Math.abs(rows[height - bottom - 1].mean - rows[height - bottom].mean)
      : 0;
  const leftBoundaryDelta =
    left > 0 && left < width ? Math.abs(cols[left - 1].mean - cols[left].mean) : 0;
  const rightBoundaryDelta =
    right > 0 && right < width
      ? Math.abs(cols[width - right - 1].mean - cols[width - right].mean)
      : 0;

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
    topBandMean,
    bottomBandMean,
    leftBandMean,
    rightBandMean,
    topBoundaryDelta,
    bottomBoundaryDelta,
    leftBoundaryDelta,
    rightBoundaryDelta,
  };
}

/**
 * The default reads a 3-frame sample as the video's dominant framing (median),
 * because a single title card is not a letterbox. A single frame that is much
 * worse than the median is still surfaced as `mixed framing` review, so a 1s
 * intro card cannot make a clip look clean. Pass `frameAggregation: "max"` for
 * the legacy worst-case rule.
 */
export function decideNativeVertical({ width, height, frames, thresholds = {} }) {
  const limits = { ...NATIVE_THRESHOLDS, ...thresholds };
  const list = Array.isArray(frames) ? frames.filter(Boolean) : [];
  if (!(height > width)) {
    return {
      native: false,
      confidence: 1,
      needsReview: false,
      band: "reject",
      reason: "container is not portrait",
      evidence: { width, height, frames: list },
    };
  }
  if (list.length === 0) {
    return {
      native: true,
      confidence: 0.4,
      needsReview: true,
      band: "review",
      reason: "no frame sample — container only",
      evidence: { width, height, frames: [] },
    };
  }

  const maxBorder = Math.max(...list.map((frame) => frame.borderShare));
  const maxSide = Math.max(...list.map((frame) => frame.sideShare));
  const perFrameShare = list.map((frame) => Math.max(frame.borderShare, frame.sideShare));
  const maxFrameShare = Math.max(0, ...perFrameShare);
  const sortedShares = [...perFrameShare].sort((a, b) => a - b);
  const aggregateShare =
    limits.frameAggregation === "majority"
      ? sortedShares[Math.floor((sortedShares.length - 1) / 2)]
      : sortedShares.at(-1);
  const embeddedFrames = list.filter((frame) => frame.embeddedBand).length;
  const dominantDeltas = list.map((frame) =>
    frame.borderShare >= frame.sideShare
      ? Math.max(frame.topBoundaryDelta ?? 0, frame.bottomBoundaryDelta ?? 0)
      : Math.max(frame.leftBoundaryDelta ?? 0, frame.rightBoundaryDelta ?? 0),
  );
  const softFlatScene =
    limits.flatSceneException === true &&
    aggregateShare >= limits.softSceneMinShare &&
    dominantDeltas.every((delta) => delta <= limits.softBoundaryMax);
  const evidence = {
    width,
    height,
    maxBorderShare: Number(maxBorder.toFixed(4)),
    maxSideShare: Number(maxSide.toFixed(4)),
    maxFrameShare: Number(maxFrameShare.toFixed(4)),
    aggregateBorderShare: Number(aggregateShare.toFixed(4)),
    frameAggregation: limits.frameAggregation,
    dominantBoundaryDeltaMax: Number(Math.max(0, ...dominantDeltas).toFixed(2)),
    embeddedFrames,
    frames: list,
  };

  if (aggregateShare > limits.maxBorderShare) {
    if (softFlatScene) {
      return {
        native: true,
        confidence: 0.45,
        needsReview: true,
        band: "review",
        reason: "large soft flat background — contact sheet review required",
        evidence,
      };
    }
    return {
      native: false,
      confidence: 0.95,
      needsReview: false,
      band: "reject",
      reason: `flat matte covers ${(aggregateShare * 100).toFixed(1)}% of the frame`,
      evidence,
    };
  }
  // Median says clean, but one sampled frame is a strong matte: the clip is
  // mixed (title card / intro letterbox / cut), not a clean native vertical.
  // Auto-accepting it would ship a clip whose first second is a black bar.
  if (
    limits.mixedFrameAction === "review" &&
    limits.frameAggregation === "majority" &&
    maxFrameShare > limits.maxBorderShare
  ) {
    return {
      native: true,
      confidence: 0.45,
      needsReview: true,
      band: "review",
      reason: "mixed framing — one sampled frame is letterboxed",
      evidence,
    };
  }
  if (embeddedFrames >= Math.max(2, Math.ceil(list.length / 2))) {
    if (limits.embeddedAction === "review") {
      return {
        native: true,
        confidence: 0.45,
        needsReview: true,
        band: "review",
        reason: "low-detail top/bottom — contact sheet review required",
        evidence,
      };
    }
    return {
      native: false,
      confidence: 0.85,
      needsReview: false,
      band: "reject",
      reason: "low-detail top/bottom around a horizontal middle band",
      evidence,
    };
  }
  if (aggregateShare <= limits.cleanBorderShare) {
    return {
      native: true,
      confidence: 0.9,
      needsReview: false,
      band: "clean",
      reason: "content fills the portrait frame",
      evidence,
    };
  }
  return {
    native: true,
    confidence: 0.5,
    needsReview: true,
    band: "review",
    reason: "borderline matte — contact sheet review required",
    evidence,
  };
}
