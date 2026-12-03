/**
 * Naming contract for per-render audio staging (#1714).
 *
 * Lives in its own module because both the render door and the still-frame
 * diagnostic tool need to agree on what a staging namespace looks like; deriving
 * the prefix twice already produced a review finding (raw slug vs normalized
 * slug, and dash-prefix overmatch between sibling packs like `deepseek` and
 * `deepseek-huawei-cluster`).
 */

/**
 * Version of the audio staging contract. Bump whenever the namespace layout or
 * the cleanup semantics change: the incremental manifest records this string,
 * and a mismatch forces one full render instead of reusing frames whose
 * narration was staged under a different contract.
 */
export const AUDIO_STAGING_SCHEME = "public-audio-namespace@1";

/** mkdtempSync appends exactly six random [A-Za-z0-9] characters. */
const MKDTEMP_SUFFIX_LENGTH = 6;

/**
 * Directory prefix for one pipeline's staging namespaces, trailing dash
 * included. Sanitizes the id so it cannot introduce path separators, and caps
 * its length so a long slug does not push the unique suffix out of sight.
 *
 * @param {string} [pipelineId]
 * @returns {string}
 */
export function audioStagingPrefix(pipelineId) {
  const slug = String(pipelineId ?? "render")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(0, 40);
  return `${slug || "render"}-`;
}

/**
 * True only for `<prefix><6 random chars>` — not for a longer sibling slug that
 * happens to share the dash boundary (`deepseek-huawei-cluster-abc123` must not
 * match prefix `deepseek-`).
 *
 * @param {string} name - directory name under public/audio
 * @param {string} prefix - result of audioStagingPrefix()
 * @returns {boolean}
 */
export function isAudioStagingNamespace(name, prefix) {
  return (
    typeof name === "string" &&
    name.startsWith(prefix) &&
    name.length === prefix.length + MKDTEMP_SUFFIX_LENGTH
  );
}
