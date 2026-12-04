/**
 * Editorial fixed-name glossary.
 *
 * `display` is the spelling that must survive into subtitles and on-screen
 * copy. `spoken` is what the TTS engine should read. The spoken form is
 * recorded as a TTS replacement, so restore-tokens maps the heard words back
 * to `display` instead of leaking the phonetic spelling into the video.
 *
 * Add a row here when a brand/source name is routinely misread. Keep entries
 * ASCII-safe; the boundary check is word-based.
 */
export const FIXED_NAMES = Object.freeze([
  Object.freeze({ display: "36Kr", spoken: "36 K R" }),
  Object.freeze({ display: "Rednote", spoken: "Red Note" }),
]);

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Apply every fixed-name rewrite and record it for subtitle restoration.
 *
 * @param {string} text
 * @param {(original: string, spoken: string) => string} record
 * @returns {string}
 */
export function applyFixedNames(text, record) {
  let out = String(text ?? "");
  for (const entry of FIXED_NAMES) {
    const pattern = new RegExp(`\\b${escapeRegExp(entry.display)}\\b`, "gu");
    out = out.replace(pattern, (match) => record(match, entry.spoken));
  }
  return out;
}
