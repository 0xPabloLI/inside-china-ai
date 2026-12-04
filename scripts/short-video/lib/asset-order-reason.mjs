/**
 * One recorded reason clears every asset-order advisory.
 *
 * `assetOrderReason` is the #1621 umbrella field; `hookVisualPriorityReason`
 * stays valid for packs written under #1542. The precedence and trimming rules
 * live here so a new field is added once, not re-implemented by each check.
 *
 * @module asset-order-reason
 */

/**
 * @param {object|null|undefined} meta
 * @returns {{reason: string, field: string}|null}
 */
export function assetOrderReasonOf(meta) {
  for (const field of ["assetOrderReason", "hookVisualPriorityReason"]) {
    const value = typeof meta?.[field] === "string" ? meta[field].trim() : "";
    if (value) return { reason: value, field };
  }
  return null;
}
