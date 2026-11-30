/**
 * EBU R128 loudnorm JSON block parser.
 *
 * `loudnorm=print_format=json` prints one JSON object to stderr per pass. The
 * block carries both the MEASURED values of the analysed file (`input_*`) and
 * the values a second pass would produce (`output_*`). Callers that read back
 * a finished file want the measured ones; the predicted output is exposed as
 * `predicted*` for callers that build a measured second pass without
 * re-measuring.
 *
 * Lives here (not in post-process.mjs) because three layers need it: finalize
 * read-back, hook-emphasis measurement (#1654), and the A/B harness. Keeping
 * one copy means the tolerance logic cannot drift between them.
 */

/**
 * @param {string|null|undefined} text - ffmpeg stdout+stderr noise
 * @returns {{lufs: number|null, truePeakDb: number|null, lra: number|null, threshold: number|null, offset: number|null, predictedLufs: number|null, predictedTruePeakDb: number|null, raw: object}|null}
 */
export function parseLoudnormJson(text) {
  const src = String(text ?? "");
  const match = src.match(/\{[^{}]*"input_i"[\s\S]*?\}/);
  if (!match) return null;

  let data;
  try {
    data = JSON.parse(match[0]);
  } catch {
    return null;
  }

  const num = (value) => {
    if (value === undefined || value === null || value === "") return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  };

  return {
    lufs: num(data.input_i),
    truePeakDb: num(data.input_tp),
    lra: num(data.input_lra),
    threshold: num(data.input_thresh),
    offset: num(data.target_offset),
    predictedLufs: num(data.output_i),
    predictedTruePeakDb: num(data.output_tp),
    raw: data,
  };
}
