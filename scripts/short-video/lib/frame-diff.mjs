/**
 * Raw grayscale frame differencing — the shared low-level probe used by both
 * finished-video QA (#1212) and clip motion scoring (#1744).
 *
 * @module frame-diff
 */

/** Default probe shape when a caller does not pass one. */
export const DEFAULT_FRAME_PROBE = Object.freeze({ width: 72, height: 128 });

/**
 * Mean absolute luma difference between consecutive frames.
 * Index 0 is 0 (a frame has no predecessor); index i compares i-1 → i.
 *
 * @param {Buffer} gray - raw 8-bit gray frames, concatenated
 * @param {{width:number,height:number}} [size]
 * @returns {Float64Array}
 */
export function meanAbsDiffSeries(gray, { width, height } = DEFAULT_FRAME_PROBE) {
  const frameSize = width * height;
  if (
    !Number.isInteger(frameSize) ||
    frameSize <= 0 ||
    !Buffer.isBuffer(gray) ||
    gray.length < frameSize
  ) {
    throw new Error("gray frames and a positive probe size are required");
  }
  const count = Math.floor(gray.length / frameSize);
  const series = new Float64Array(count);
  for (let i = 1; i < count; i += 1) {
    let sum = 0;
    const prev = (i - 1) * frameSize;
    const cur = i * frameSize;
    for (let k = 0; k < frameSize; k += 1) sum += Math.abs(gray[prev + k] - gray[cur + k]);
    series[i] = sum / frameSize;
  }
  return series;
}
