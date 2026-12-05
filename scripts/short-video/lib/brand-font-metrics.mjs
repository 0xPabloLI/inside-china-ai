/**
 * Brand-font advance widths — the Node-side width estimator for preflight.
 *
 * The on-screen copy renders in `BRAND_FONT_STACK` (Times New Roman first).
 * Preflight has no browser, so it cannot call canvas `measureText`; this table
 * is the measured substitute. Values are per-1000-em advance widths for
 * Times New Roman Bold (the weight every Remotion copy slot uses: 600–900 all
 * resolve to the family's bold face), measured in real Chrome on 2026-12-05
 * with `canvas.measureText` at 100px through the brand stack.
 *
 * Why a table instead of the existing `AVG_UPPERCASE_EM = 0.55` heuristic:
 * the fixed-height `media-bottom-bar` fails the whole render when a row wraps,
 * and a row can sit at 720px against a 724px content box. An average em is off
 * by 10–15% on real uppercase strings; per-glyph advances land within ~2% of
 * `measureText`, and they never underestimate (kerning only tightens the real
 * advance, and is ignored here). The estimator is therefore an upper bound:
 * `estimate <= limit` means the real string fits; `estimate > limit` is the
 * fail-closed verdict, with `scripts/short-video/measure-text-width.mjs` as
 * the real-Chrome tiebreaker when an author disputes it.
 *
 * Unknown characters fall back to 1000 units (one em): that is exact for CJK
 * and a safe upper bound for the Latin/symbol tail this table does not list.
 *
 * @module brand-font-metrics
 */

/** Advance widths per 1000 em, Times New Roman Bold, weight 600–900. */
const BRAND_ADVANCE_UNITS = Object.freeze({
  " ": 250,
  "!": 333,
  '"': 555,
  "#": 500,
  $: 500,
  "%": 1000,
  "&": 833,
  "'": 278,
  "(": 333,
  ")": 333,
  "*": 500,
  "+": 570,
  ",": 250,
  "-": 333,
  ".": 250,
  "/": 278,
  0: 500,
  1: 500,
  2: 500,
  3: 500,
  4: 500,
  5: 500,
  6: 500,
  7: 500,
  8: 500,
  9: 500,
  ":": 333,
  ";": 333,
  "<": 570,
  "=": 570,
  ">": 570,
  "?": 500,
  "@": 930,
  A: 722,
  B: 667,
  C: 722,
  D: 722,
  E: 667,
  F: 611,
  G: 778,
  H: 778,
  I: 389,
  J: 500,
  K: 778,
  L: 667,
  M: 944,
  N: 722,
  O: 778,
  P: 611,
  Q: 778,
  R: 722,
  S: 556,
  T: 667,
  U: 722,
  V: 722,
  W: 1000,
  X: 722,
  Y: 722,
  Z: 667,
  "[": 333,
  "\\": 278,
  "]": 333,
  "^": 581,
  _: 500,
  "`": 333,
  a: 500,
  b: 556,
  c: 444,
  d: 556,
  e: 444,
  f: 333,
  g: 500,
  h: 556,
  i: 278,
  j: 333,
  k: 556,
  l: 278,
  m: 833,
  n: 556,
  o: 500,
  p: 556,
  q: 556,
  r: 444,
  s: 389,
  t: 333,
  u: 556,
  v: 500,
  w: 722,
  x: 500,
  y: 500,
  z: 444,
  "{": 394,
  "|": 220,
  "}": 394,
  "~": 520,
  "—": 1000,
  "–": 500,
  "…": 1000,
  "×": 570,
  "·": 333,
  "’": 333,
  "“": 500,
  "”": 500,
  "→": 1000,
  "≈": 549,
  "≥": 549,
  "≤": 549,
});

/** Unknown glyph fallback: one full em (CJK width, safe for symbols). */
const UNKNOWN_ADVANCE_UNITS = 1000;

/**
 * Single-line advance width of `text` in the brand font.
 *
 * @param {string} text
 * @param {{fontSize?: number, letterSpacing?: number}} [options]
 *   `letterSpacing` is px per gap, applied between characters (CSS behaviour).
 * @returns {number} px
 */
export function estimateTextWidth(text, { fontSize = 0, letterSpacing = 0 } = {}) {
  if (typeof text !== "string" || text.length === 0) return 0;
  let units = 0;
  for (const char of text) {
    units += BRAND_ADVANCE_UNITS[char] ?? UNKNOWN_ADVANCE_UNITS;
  }
  const base = (units / 1000) * fontSize;
  const gaps = Math.max(0, [...text].length - 1) * letterSpacing;
  return base + gaps;
}
