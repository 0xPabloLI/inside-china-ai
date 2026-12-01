/**
 * ASR fidelity — catch words the take ADDED, not only words it dropped (#1666).
 *
 * Why this is separate from the similarity score: `computeTokenSimilarity`
 * divides matches by `max(expected, heard)`, so an extra word is diluted by
 * the length of the line. A 13-word hook with one added syllable still scores
 * 13/14 = 92.9%, far above the 75% gate, and the critical-token / tail guards
 * only look for missing words. The 2026-12-01 NIO audition found a take whose
 * first word was rendered as "Ineo's" (an extra schwa fused to "NIO's"); the
 * gate passed it with zero warnings.
 *
 * What is detectable from text alone, at high precision:
 *
 *   - a standalone filler token before the first expected word
 *     (`a NIO's…`, `uh NIO's…`);
 *   - a leading vowel fused into the first word
 *     (`Ineo's` / `anio's` for `NIO's`).
 *
 * Both are onset-only on purpose. Whisper spells proper nouns loosely
 * ("Neo's" for "NIO's"), and a general "unknown token" rule would reject clean
 * takes on recognition variance; the onset position has no such excuse,
 * because the first word is the one word the ASR always hears from silence.
 *
 * @module tts/asr-fidelity
 */

import { tokenize } from "./text-tokens.mjs";

/** Standalone hesitation/articles that never belong before a hook's first word. */
const LEADING_FILLERS = new Set(["a", "an", "uh", "um", "er", "ah", "eh", "hmm", "mm"]);

const VOWELS = new Set(["a", "e", "i", "o", "u"]);

/** Lowercase, strip punctuation and a possessive `'s`, keep letters/digits. */
export function normalizeSpokenWord(word) {
  return String(word ?? "")
    .toLowerCase()
    .replace(/[’']s$/, "")
    .replace(/[^a-z0-9]/g, "");
}

/** Levenshtein distance, iterative two-row form. */
function editDistance(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = row;
  }
  return prev[b.length];
}

/**
 * Does `heard` look like `expected` with one or two vowel letters glued to the
 * front? "inyos" → strip "i" → "nyos" ≈ "nios" (distance 1); "aneos" → strip
 * "a" → "neos" ≈ "nios" (distance 1). A genuine mishearing that changes the
 * first consonant ("neos" for "nios") is NOT flagged: it does not start with a
 * vowel when the expected word does not.
 */
function isVowelOnsetExtension(expected, heard) {
  if (!expected || !heard) return false;
  if (VOWELS.has(expected[0]) || !VOWELS.has(heard[0])) return false;
  for (const strip of [1, 2]) {
    const rest = heard.slice(strip);
    if (rest.length < 2) continue;
    if (rest[0] !== expected[0] && editDistance(rest, expected) > 1) continue;
    if (editDistance(rest, expected) <= 1) return true;
  }
  return false;
}

/**
 * Compare what was asked for against what ASR heard, looking only for added
 * onset material.
 *
 * @param {string} expectedText - scene voiceover / ttsText
 * @param {string} asrText - whisper transcript
 * @returns {{ok: boolean, issues: Array<{code: string, detail: string}>}}
 */
export function assessAsrFidelity(expectedText, asrText) {
  const expectedTokens = tokenize(expectedText);
  const heardTokens = tokenize(asrText);
  if (expectedTokens.length === 0 || heardTokens.length === 0) {
    return { ok: true, issues: [] };
  }

  const expectedFirst = normalizeSpokenWord(expectedTokens[0]);
  const heardFirst = normalizeSpokenWord(heardTokens[0]);
  if (!expectedFirst || !heardFirst || !/[a-z]/.test(expectedFirst)) {
    return { ok: true, issues: [] };
  }
  if (heardFirst === expectedFirst) return { ok: true, issues: [] };

  const second = heardTokens.length > 1 ? normalizeSpokenWord(heardTokens[1]) : "";

  // `a NIO's …` / `uh NIO's …` — a separate token before the expected word.
  if (LEADING_FILLERS.has(heardFirst) && second === expectedFirst) {
    return {
      ok: false,
      issues: [
        {
          code: "leading-filler",
          detail: `heard "${heardFirst}" before the first word "${expectedFirst}"`,
        },
      ],
    };
  }

  // `Ineo's …` — the filler fused into the first word. `Inyo's` also lands
  // here because whisper spells the vowel it heard into the word.
  if (isVowelOnsetExtension(expectedFirst, heardFirst)) {
    return {
      ok: false,
      issues: [
        {
          code: "onset-insertion",
          detail: `first word "${expectedFirst}" heard as "${heardFirst}" (extra leading vowel)`,
        },
      ],
    };
  }

  return { ok: true, issues: [] };
}
