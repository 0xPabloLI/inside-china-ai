/**
 * Measured-duration ceiling for a declared `scenePlan.maxDurationSec`.
 *
 * `verify-video --pre` only sees the numbers a pack declares plus word counts —
 * it never measures the cut. The single-point tier allowed ≤70 words for its
 * 28s ceiling; mureka-v9-6 (65 words, created 2026-12-23) rendered to 33.3s
 * against its own 28s ceiling and `verify-video --tiktok` still reported PASS
 * because nothing compared the measured length with the declaration.
 *
 * Since 2026-12-26 a pack that declares `scenePlan.maxDurationSec` must come
 * in at or under it: the rendered mp4 is measured and a cut over its own
 * ceiling FAILs. Packs created before 2026-12-26 were authored under the old
 * word-budget-only contract and are grandfathered (not retro-failed) — same
 * convention as caption-readability.
 */

export const DURATION_CEILING = Object.freeze({
  enforcedFrom: "2026-12-26",
});

/**
 * Packs created on/after the enforcement date (or undated) are held to the
 * declared ceiling. Older packs keep the word-budget-only contract.
 *
 * @param {object|null} [meta] - meta.mjs shape
 * @returns {boolean}
 */
export function shouldEnforceDurationCeiling(meta) {
  const createdAt = typeof meta?.createdAt === "string" ? meta.createdAt.slice(0, 10) : "";
  return createdAt === "" || createdAt >= DURATION_CEILING.enforcedFrom;
}

/**
 * The declared `scenePlan.maxDurationSec`, or null when the pack declares none.
 *
 * @param {object|null} [meta] - meta.mjs shape
 * @returns {number|null}
 */
export function declaredDurationCeiling(meta) {
  const ceiling = meta?.scenePlan?.maxDurationSec;
  return Number.isFinite(ceiling) ? ceiling : null;
}

/**
 * Compare the measured cut length with the pack's own declared ceiling.
 * Returns null when the gate does not apply (grandfathered pack, no declared
 * ceiling, or no measurable duration); otherwise one row shaped like the
 * pass/fail helpers in verify-video.mjs.
 *
 * @param {object|null} meta - meta.mjs shape
 * @param {number} durationSec - measured duration of the rendered mp4
 * @returns {{level: "pass"|"fail", category: string, check: string, detail: string, fix?: string}|null}
 */
export function checkDeclaredDurationCeiling(meta, durationSec) {
  if (!shouldEnforceDurationCeiling(meta)) return null;
  const ceiling = declaredDurationCeiling(meta);
  if (ceiling === null || !Number.isFinite(durationSec)) return null;
  const check = `Declared scenePlan ceiling (≤${ceiling}s)`;
  if (durationSec <= ceiling) {
    return { level: "pass", category: "Duration", check, detail: `${durationSec.toFixed(1)}s` };
  }
  return {
    level: "fail",
    category: "Duration",
    check,
    detail: `${durationSec.toFixed(1)}s exceeds the declared ${ceiling}s ceiling by ${(durationSec - ceiling).toFixed(1)}s`,
    fix: `Trim the cut to ≤${ceiling}s (tighten the script or drop a scene), or re-declare scenePlan.maxDurationSec with its reason if the longer cut is intentional — never ship past the ceiling the pack itself declares`,
  };
}
