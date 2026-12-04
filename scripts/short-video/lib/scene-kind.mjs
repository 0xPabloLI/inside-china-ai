/**
 * Shared scene predicates — one definition of "this scene is a CTA".
 *
 * The same predicate had three byte-identical copies (scene-rules,
 * video-fit, motion-score) by 2026-12-04. CTA semantics decide which media may
 * carry the hook or count as the strongest clip, so a drift would change
 * editorial gates silently. Keep the definition here.
 *
 * @module scene-kind
 */

/**
 * @param {{visualType?: string, sceneType?: string}|null|undefined} scene
 * @returns {boolean}
 */
export function isCtaScene(scene) {
  return scene?.visualType === "cta" || scene?.sceneType === "cta";
}
