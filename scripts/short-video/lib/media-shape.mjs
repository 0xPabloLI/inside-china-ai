/**
 * Media shape — the one place that decides whether a source is landscape.
 *
 * The Phase 0 audit, the catalog coverage report (#1696 Phase 3) and the
 * landscape crop gate all use the same boundary. Re-encoding 1.1 in a second
 * module is how a 1.05:1 picture becomes "portrait" in one report and
 * "landscape" in the next, so the constant and the predicate live here.
 *
 * @module media-shape
 */

/** width / height at or above this is landscape; at or below its inverse is portrait. */
export const LANDSCAPE_RATIO = 1.1;

export const ORIENTATIONS = Object.freeze(["vertical", "horizontal", "square", "unknown"]);

/**
 * Coerce a declared dimension to a positive finite number, else 0.
 *
 * @param {unknown} value
 * @returns {number}
 */
export function positiveNumber(value) {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
}

/**
 * Orientation from the declared field, falling back to width/height.
 *
 * Anything within 10% of square is called square rather than pretending a
 * 1.05:1 crop is portrait. An unknown/invalid declared value (including YAML
 * null) falls through to the dimensions; `vertical_native` is never inferred
 * here — that is a source-quality claim, not a shape.
 *
 * @param {object} entry
 * @returns {"vertical"|"horizontal"|"square"|"unknown"}
 */
export function orientationOf(entry) {
  if (
    entry?.orientation === "vertical" ||
    entry?.orientation === "horizontal" ||
    entry?.orientation === "square"
  ) {
    return entry.orientation;
  }
  const width = positiveNumber(entry?.width);
  const height = positiveNumber(entry?.height);
  if (!width || !height) return "unknown";
  const ratio = width / height;
  if (ratio >= LANDSCAPE_RATIO) return "horizontal";
  if (ratio <= 1 / LANDSCAPE_RATIO) return "vertical";
  return "square";
}
