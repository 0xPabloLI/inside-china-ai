/**
 * Claim Keywords — per-scene asset-claim extraction and deterministic
 * keyword generation for asset-sourcer.
 *
 * Scene-data declares visual intent via the structured `assetNeed` field
 * (the inline `[ASSET NEEDED: ...]` text annotation is deprecated — it
 * leaks into TTS if written into voiceover; scene-rules B13 guards that).
 * #354 made that field an override: every sourcing-eligible scene without
 * bound media derives a claim from its voiceover, and a writer can add
 * `searchHints` to replace the derived search phrases.
 *
 * Pure functions only — no I/O, no LLM. Same input always yields the same
 * keywords, so sourcing runs are reproducible and unit-testable.
 *
 * @module claim-keywords
 */

import { DETERMINISTIC_STRATEGIES, shouldSourceStock } from "./media-strategies.mjs";
import { isEvergreenClaim } from "./claim-kind.mjs";
import { archetypeForText, composeArchetypePhrase } from "./visual-archetypes.mjs";

/**
 * Scene types that must never receive media — single source of truth.
 * asset-sourcer imports this; do not mirror the set elsewhere.
 *
 * `cta` closes the video (text contract owns the frame) and `data` draws a
 * chart that needs every pixel it can get. `stat-reveal` was here until the
 * media-density pass (2026-11-14): its component renders an ambient
 * `MediaBackground` behind the number, dimmed by the `stat-reveal` entry in
 * `media-overlay.mjs`, so it is an eligible — not required — media scene now.
 */
export const NO_MEDIA_TYPES = new Set(["cta", "data"]);

/**
 * Whether a scene is excluded from media sourcing (#191).
 *
 * Precedence: NO_MEDIA_TYPES → explicit `media: null` ("permanently no media",
 * survives reruns) → deprecated `mediaOptOut` (legacy content, still honored).
 *
 * Layout is deliberately NOT a criterion anymore. The 2026-11-13 batch
 * measured 2–3 of 8 scenes carrying media on every pack and traced it here:
 * `hero-center` / `stacked-cards` scenes without a hand-written `assetNeed`
 * never entered sourcing, even though their components (context, contrast,
 * narrative, info-card) all render an ambient `MediaBackground`. #354 already
 * derives a claim from the voiceover for any eligible scene, and #761 still
 * rejects evidence needs on text-first layouts at preflight, so eligibility
 * can safely follow the component, not the author's declaration.
 *
 * Hooks joined the eligible set on 2026-11-14 (user ruling: the opening needs
 * imagery to hook anyone): the #299 carve-out made the hook the only
 * component-backed scene that structurally never carried media unless the
 * author hand-bound a file. The #299 *quality* contract (fit/overlay/source,
 * `hook-media.mjs`) still applies to whatever the hook binds — sourced,
 * generated, or hand-curated — and `media: null` on a hook remains the
 * deliberate CSS-only waiver.
 *
 * Strategy gating is separate (`shouldSourceStock`) — the gap ledger needs
 * `skipsMediaSourcing` to stay a pure policy predicate so it can still record
 * a stock miss on a scene later switched to generation.
 *
 * The one exception is a deterministic strategy (#1852): its picture is
 * rendered, not searched, so there is nothing to "miss" on. Leaving it sourceable
 * made the track, the gap ledger and progressive search all treat a `blender`
 * scene as an unfilled stock slot until Stage 1.5e ran — the same shape as the
 * candle carve-out above, which likewise can never be satisfied by stock.
 */
export function skipsMediaSourcing(scene) {
  if (!scene) return true;
  if (NO_MEDIA_TYPES.has(scene.visualType)) return true;
  // Native candle chart (#1405): the baked series IS the picture. Sourcing a
  // stock photo here would cover the one object the narration describes.
  if (scene.info?.chart === "candle") return true;
  // #1852: a declared render is the picture too.
  if (DETERMINISTIC_STRATEGIES.has(scene.mediaStrategy)) return true;
  if (scene.media === null) return true;
  if (scene.mediaOptOut === true) return true; // deprecated (#191)
  return false;
}

/** Small English stopword list for claim tokenization — function words only. */
const STOPWORDS = new Set([
  "a",
  "an",
  "the",
  "of",
  "in",
  "on",
  "at",
  "for",
  "with",
  "and",
  "or",
  "to",
  "from",
  "by",
  "is",
  "are",
  "was",
  "were",
  "be",
  "been",
  "being",
  "this",
  "that",
  "these",
  "those",
  "it",
  "its",
  // Pronouns (#354): voiceover narration is full of them and none can be a
  // visual subject — "we build moat" must reduce to "build moat".
  "i",
  "me",
  "my",
  "we",
  "us",
  "our",
  "you",
  "your",
  "they",
  "them",
  "their",
  "he",
  "him",
  "his",
  "she",
  "her",
  "as",
  "into",
  "about",
  "over",
  "under",
  "showing",
  "show",
  "some",
  "any",
  // #635: prepositions/particles/auxiliaries the original list missed — they
  // survived tokenization and padded phrases ("robot arm picking up").
  "up",
  "down",
  "out",
  "off",
  "onto",
  "upon",
  "through",
  "throughout",
  "across",
  "along",
  "around",
  "between",
  "behind",
  "beside",
  "near",
  "next",
  "toward",
  "towards",
  "without",
  "within",
  "inside",
  "outside",
  "beyond",
  "during",
  "after",
  "before",
  "while",
  "when",
  "where",
  "which",
  "who",
  "whom",
  "whose",
  "what",
  "how",
  "then",
  "than",
  "also",
  "still",
  "both",
  "each",
  "more",
  "most",
  "very",
  "just",
  "has",
  "have",
  "had",
  "do",
  "does",
  "did",
  "not",
  "can",
  "could",
  "will",
  "would",
  "shall",
  "should",
  "may",
  "might",
  "must",
  "vs",
  "versus",
  "per",
  "via",
  "including",
  "etc",
]);

/**
 * Shot framing / composition vocabulary (#635). These words describe *how* a
 * shot is framed, never *what* it shows — a phrase cut from them ("close up
 * advanced ai") retrieves nothing, and they only displace the content words
 * that do. "center" is deliberately absent: it is half of "data center".
 */
const FRAMING_WORDS = new Set([
  "close",
  "closeup",
  "closeups",
  "split",
  "splits",
  "pane",
  "panes",
  "shot",
  "shots",
  "view",
  "views",
  "angle",
  "angles",
  "frame",
  "frames",
  "framing",
  "background",
  "backgrounds",
  "foreground",
  "overlay",
  "side",
  "sides",
  "left",
  "right",
  "top",
  "bottom",
  "middle",
  "wide",
  "aerial",
  "full",
  "body",
  "scene",
  "scenes",
  "layout",
]);

/**
 * Rendering-style and meta vocabulary (#635): production craft ("cinematic",
 * colors, lighting) and request language ("ai", "tech", "generated") that
 * carry no retrievable subject. Kept out of the token stream so they can
 * neither stand alone nor pad a phrase window.
 */
const STYLE_WORDS = new Set([
  "cinematic",
  "aesthetic",
  "quality",
  "high",
  "end",
  "contrast",
  "generated",
  "concept",
  "abstract",
  "theme",
  "tech",
  "glowing",
  "ai",
  "dates",
  "date",
  "black",
  "white",
  "red",
  "green",
  "blue",
  "yellow",
  "orange",
  "amber",
  "purple",
  "pink",
  "gold",
  "silver",
  "cyan",
  "dark",
  "light",
  "bright",
  "neon",
]);

/**
 * Generic filler (#635): quantifiers and sizes, placeholder nouns and generic
 * actions. A bare "small" or "object" query is noise in every stock library;
 * as phrase padding these words only displace the subject.
 */
const GENERIC_WORDS = new Set([
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "small",
  "large",
  "big",
  "tiny",
  "huge",
  "massive",
  "giant",
  "little",
  "multiple",
  "several",
  "various",
  "object",
  "objects",
  "thing",
  "things",
  "item",
  "items",
  "stuff",
  "work",
  "working",
  "installed",
  "connected",
]);

/**
 * The single filter set for claim keyword tokens: function words, prompt
 * craft, generic filler. Bare digits are dropped separately (quantifiers,
 * not subject matter) — a token survives as an "anchor" only when digits ride
 * with letters (H800, Qwen3, 3D) or it carries an internal capital (DeepSeek).
 */
const NON_KEYWORD_WORDS = new Set([
  ...STOPWORDS,
  ...FRAMING_WORDS,
  ...STYLE_WORDS,
  ...GENERIC_WORDS,
]);

/** Max keywords returned per claim. */
const MAX_KEYWORDS = 3;

/** Max writer-supplied search phrases per scene (#354). */
const MAX_SEARCH_HINTS = 4;

/** Words in the primary search phrase. */
const PRIMARY_PHRASE_WORDS = 4;

/** Words per supplementary phrase window. */
const PHRASE_WINDOW_WORDS = 3;

/**
 * Extract per-scene asset claims from scene-data.
 *
 * #354: every sourcing-eligible scene owns a claim. An explicit `assetNeed`
 * wins; a scene that only has narration gets a derived claim — the voiceover
 * is the claim text, and claimQueryPhrases() tokenizes it for search. The
 * derivation is on-demand, so legacy packages without `assetNeed` need no
 * backfill. Scenes that already carry bound media are not derived for: they
 * already have their asset, and a derived claim there could only produce
 * searches whose candidates assignment rejects as occupied. Generation-only
 * strategies (`b-roll`, `ai-image`) are not derived for either — the Step 1.5
 * rule says they must not buy stock, and #355 made that override win over an
 * explicit `assetNeed` too.
 *
 * @param {Array|null} scenes - Scene data array
 * @returns {Array<{sceneId: number, assetNeed: string, voiceover: string, searchHints?: string[], sourceRef?: object}>}
 */
export function extractSceneClaims(scenes) {
  if (!scenes || !Array.isArray(scenes)) return [];

  const claims = [];
  for (const scene of scenes) {
    if (!scene) continue;
    if (skipsMediaSourcing(scene)) continue;
    // #355: pure-generation overrides never buy stock, even when they carry
    // an explicit assetNeed (the #354 "dead claim" leftover).
    if (!shouldSourceStock(scene)) continue;

    const declared = typeof scene.assetNeed === "string" ? scene.assetNeed.trim() : "";
    // `media.path` is the binding test, not the object: a malformed `media: {}`
    // has no asset to protect, and other checks report the shape.
    if (!declared && scene.media?.path) continue;

    const voiceover = typeof scene.voiceover === "string" ? scene.voiceover : "";
    if (!declared && !voiceover.trim()) continue;

    const searchHints = normalizeSearchHints(scene.searchHints);
    claims.push({
      sceneId: scene.id,
      assetNeed: declared,
      voiceover,
      ...(searchHints.length > 0 ? { searchHints } : {}),
      // #185: original-language source material — zh keyword extraction
      // consumes sourceText; url/title ride along for attribution/audit.
      ...(scene.sourceRef ? { sourceRef: scene.sourceRef } : {}),
    });
  }
  return claims;
}

/**
 * Search phrases per scene, including scenes whose claim yields none (an empty
 * array). Preflight asks two questions of this one map: "does this scene have a
 * usable claim?" (media coverage) and "would a declared searchHints be read at
 * all?" (schema check) — building the claim set twice invited the two answers
 * to drift.
 *
 * @param {Array|null} scenes
 * @returns {Map<number, string[]>} sceneId → phrases
 */
export function sceneClaimPhrases(scenes) {
  const map = new Map();
  for (const claim of extractSceneClaims(scenes)) {
    map.set(claim.sceneId, claimQueryPhrases(claim));
  }
  return map;
}

/**
 * The phrase one `searchHints` entry contributes, or "" when it cannot be
 * used. Shared by the preflight validator and the runtime normalizer so the
 * two cannot disagree about what "usable" means.
 *
 * @param {unknown} hint
 * @returns {string}
 */
function usableHintPhrase(hint) {
  if (typeof hint !== "string") return "";
  if (hint.trim().split(/\s+/).length > PRIMARY_PHRASE_WORDS) return "";
  return claimToKeywords(hint)[0] ?? "";
}

/**
 * Whether a scene's `searchHints` are usable (#354): a non-empty array of at
 * most MAX_SEARCH_HINTS short phrases, each of which survives the #635
 * sanitiser without losing words. Preflight uses this so a typo
 * (`searchHints: "robot"`), a style-only phrase ("cinematic close-up"), an
 * over-long list, or a phrase longer than the primary-phrase window (which
 * would be silently truncated) cannot degrade sourcing unnoticed.
 *
 * @param {unknown} hints
 * @returns {boolean}
 */
export function isUsableSearchHints(hints) {
  if (hints === undefined) return true;
  if (!Array.isArray(hints) || hints.length === 0 || hints.length > MAX_SEARCH_HINTS) return false;
  return hints.every((hint) => usableHintPhrase(hint) !== "");
}

/**
 * Normalize the writer's `searchHints` override (#354).
 *
 * Hints are already human-written search phrases, but they pass through the
 * same #635 sanitiser as claim-derived keywords: a hint that is pure style or
 * framing ("cinematic close-up") sanitises to nothing and is dropped, and a
 * long hint is cut to its primary phrase. Order is preserved — writers list
 * specific phrases first, general fallbacks after — and duplicates collapse.
 *
 * @param {unknown} hints
 * @returns {string[]} 0..MAX_SEARCH_HINTS phrases
 */
function normalizeSearchHints(hints) {
  if (!Array.isArray(hints)) return [];
  const out = [];
  const seen = new Set();
  for (const hint of hints) {
    const phrase = usableHintPhrase(hint);
    if (!phrase || seen.has(phrase)) continue;
    seen.add(phrase);
    out.push(phrase);
    if (out.length >= MAX_SEARCH_HINTS) break;
  }
  return out;
}

/**
 * Words that open a capitalised run without belonging to the name. Sentence
 * position capitalises everything, so without this "The Hang Seng TECH" would
 * be searched — and "The" is the least useful token in any index.
 */
const ENTITY_LEADING = new Set([
  "the",
  "a",
  "an",
  "in",
  "on",
  "at",
  "for",
  "and",
  "but",
  "or",
  "so",
  "no",
  "not",
  "nor",
  "never",
  "none",
  "this",
  "that",
  "these",
  "those",
  "its",
  "his",
  "her",
  "their",
  "our",
  "what",
  "when",
  "why",
  "how",
  "if",
  "as",
  "by",
  "with",
  "from",
  "to",
  "meanwhile",
  "then",
  "still",
  "inside",
  "amid",
  "after",
  "before",
  "against",
  "without",
  "over",
  "under",
  "into",
  "upon",
  "about",
  "during",
  "while",
  "versus",
  "who",
  "where",
]);

/** A name longer than this is a sentence fragment, not an entity. */
const ENTITY_MAX_WORDS = 4;

/**
 * Nouns that name the picture rather than the entity. They are stripped from
 * the end of a run because the archetype word is appended separately: keeping
 * both would search "Hang Seng TECH index chart".
 */
const ENTITY_TRAILING = new Set([
  "index",
  "indices",
  "chart",
  "graph",
  "stock",
  "stocks",
  "share",
  "shares",
  "price",
  "market",
  "sector",
]);

/**
 * Whether a token reads as part of a proper name: a capitalised word
 * ("Hang"), a camel-case brand ("DeepSeek"), or an acronym ("UBTECH", "TECH").
 */
function isNameToken(token) {
  return /^\p{Lu}/u.test(token) || /[a-z]\p{Lu}/u.test(token) || /\p{Lu}{2,}/u.test(token);
}

/** Brand-shaped: the capitalisation carries information the shape proves. */
function isBrandToken(token) {
  return /\p{Lu}{2,}/u.test(token) || /[a-z]\p{Lu}/u.test(token);
}

/**
 * Whether the surrounding text reads as a title-case headline.
 *
 * In a headline every word is capitalised, so an initial capital proves
 * nothing about being a name — the signal entityPhraseFor is built on. A run
 * extracted from such text with no brand-shaped token is a headline fragment,
 * not an entity ("Inside Huawei's Ascend Chip" was sourced as one).
 */
function isTitleCaseText(text) {
  const alphabetic = String(text)
    .split(/[^\p{L}]+/u)
    .filter(Boolean);
  if (alphabetic.length < 3) return false;
  const capitalised = alphabetic.filter((word) => /^\p{Lu}/u.test(word)).length;
  return capitalised / alphabetic.length >= 0.6;
}

/**
 * The proper-noun run a text names, or "".
 *
 * English only, and that is a deliberate limit: Chinese has no capitalisation
 * cue, so an entity there would have to come from a dictionary this module
 * does not own. A Chinese evergreen claim therefore yields no phrase and keeps
 * the tokenizer's output — the status quo, never a worse query.
 *
 * A one-word run is accepted only when the word is brand-shaped (acronym or
 * internal capital). "Robot up close" capitalises "Robot" because it starts
 * the sentence; searching `Robot chart` would be noise. The cost is honest:
 * a single-camel-less name ("Zhipu", "Unitree") is indistinguishable from a
 * sentence-initial noun, so it yields "" and the claim falls back to the
 * tokenizer — the status quo, never a worse query.
 *
 * The cap keeps the first four name tokens: a run that opens a claim ("The
 * Hang Seng TECH Index…") carries the entity in its head, and truncating the
 * tail is what stops a whole clause from becoming a query.
 *
 * @param {string|null|undefined} text
 * @returns {string}
 */
export function entityPhraseFor(text) {
  const raw = String(text ?? "");
  if (!raw.trim()) return "";
  const tokens = raw
    .split(/\s+/u)
    .map((token) =>
      token
        .replace(/^[^\p{L}\p{N}]+/u, "")
        .replace(/[\u2019']s$/u, "")
        .replace(/[^\p{L}\p{N}]+$/u, ""),
    )
    .filter(Boolean);

  let best = [];
  let run = [];
  const flush = () => {
    while (run.length > 0 && ENTITY_LEADING.has(run[0].toLowerCase())) run.shift();
    if (run.length > best.length) best = run.slice();
    run = [];
  };
  for (const token of tokens) {
    if (!isNameToken(token)) {
      flush();
      continue;
    }
    if (run.length < ENTITY_MAX_WORDS) run.push(token);
  }
  flush();

  while (best.length > 1 && ENTITY_TRAILING.has(best[best.length - 1].toLowerCase())) {
    best.pop();
  }
  if (best.length === 0) return "";
  // A run whose only name evidence is initial capitals is untrustworthy in
  // title-case text (see isTitleCaseText) and, per the single-word rule
  // below, in sentence-case text too — so require a brand-shaped token
  // whenever the surrounding text does not vouch for the capitals.
  const hasBrand = best.some((token) => isBrandToken(token));
  if (!hasBrand && isTitleCaseText(raw)) return "";
  const brandShaped = isBrandToken(best[0]);
  if (best.length === 1 && !brandShaped) return "";
  return best.join(" ");
}

/**
 * The `entity + archetype` search phrase an evergreen claim should be sourced
 * with, or [] when the claim is not evergreen or the pair cannot be found.
 *
 * #1353: this is the phrase the writer would have typed by hand. It replaces
 * the tokenized phrases rather than joining them — "hang seng tech" and
 * "Hang Seng TECH chart" retrieve different pictures, and paying for both is
 * exactly the wasted-network path #356 spent a ticket retiring.
 *
 * Entity and archetype must come from the **same field** (preference order:
 * assetNeed, voiceover, source title). Pairing across fields sourced a
 * self-contradictory query — the assetNeed declared an index chart while a
 * passing mention of data centers in the narration decided the archetype and
 * the query asked for "Hang Seng TECH data center".
 *
 * @param {{assetNeed?: string, voiceover?: string, searchHints?: string[], sourceRef?: object}|null|undefined} claim
 * @returns {string[]} 0 or 1 phrase
 */
export function evergreenQueryPhrases(claim) {
  if (!claim || !isEvergreenClaim(claim)) return [];
  const fields = [claim.assetNeed, claim.voiceover, claim.sourceRef?.title].filter(
    (part) => typeof part === "string" && part.trim(),
  );
  for (const field of fields) {
    const entity = entityPhraseFor(field);
    if (!entity) continue;
    const archetype = archetypeForText(field);
    if (!archetype) continue;
    const phrase = composeArchetypePhrase(entity, archetype);
    if (phrase) return [phrase];
  }
  return [];
}

/**
 * The search phrases a claim contributes to sourcing.
 *
 * A writer-supplied `searchHints` list replaces the deterministic tokenization
 * of the claim text: the writer knows which phrases the stock indexes can
 * retrieve. Without hints, the explicit `assetNeed` — or, for a derived claim,
 * the scene's voiceover — is tokenized by claimToKeywords, so the #635 rules
 * still keep a style phrase like "cinematic close-up" from becoming a query.
 *
 * #1353 inserts one branch above that fallback: an evergreen claim with an
 * identifiable archetype is searched by `entity + archetype`, because
 * tokenizing a standing fact yields the event-shaped phrase that retrieves the
 * wrong pictures. Writer hints still outrank it.
 *
 * @param {{assetNeed?: string, voiceover?: string, searchHints?: string[], sourceRef?: object}|null|undefined} claim
 * @returns {string[]}
 */
export function claimQueryPhrases(claim) {
  if (!claim) return [];
  if (Array.isArray(claim.searchHints) && claim.searchHints.length > 0) return claim.searchHints;
  const evergreen = evergreenQueryPhrases(claim);
  if (evergreen.length > 0) return evergreen;
  return claimToKeywords(claim.assetNeed || claim.voiceover || "");
}

/**
 * Tokenize text into keyword content words (lowercase, punctuation stripped,
 * function/prompt-craft/generic words dropped, bare digits dropped).
 *
 * @param {string} text
 * @returns {string[]}
 */
function tokenizeClaimWords(text) {
  if (!text || typeof text !== "string") return [];
  return (
    text
      .toLowerCase()
      // Contractions are function words, not tokens: stripping the apostrophe
      // to a space turned "they'd" into "they d" and "couldn't" into "couldn t",
      // and those fragments consumed phrase slots. Voiceover-derived claims
      // (#354) hit this constantly; curated assetNeed text mostly did not.
      .replace(/\b(can|won)['’]t\b/gu, (_, stem) => (stem === "can" ? "can not" : "will not"))
      .replace(/\b(\p{L}+)n['’]t\b/gu, "$1 not")
      // Possessives are part of the noun: "Unitree's" must not become "unitree s".
      .replace(/['’](?:s|d|ll|re|ve|m)\b/gu, "")
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .split(/\s+/)
      // A single letter is never a subject ("s", "d", "t" left by an
      // unexpanded contraction); digits are quantifiers, never subjects.
      .filter((t) => t.length > 1 && !/^\d+$/u.test(t) && !NON_KEYWORD_WORDS.has(t))
  );
}

/**
 * Anchor words — the only tokens allowed to stand alone as a query: model and
 * serial identifiers (H800, Qwen3, 3D) and brand-style tokens with an internal
 * capital (DeepSeek, iPhone). Capitalization alone is never a cue: an
 * all-caps token has no lowercase letter to distinguish a brand from shouted
 * filler, so it is not an anchor — "ROBOT" / "HAND" cannot leak back in as
 * bare queries, and acronyms such as "GPU" only survive inside a phrase.
 * Sentence-start capitalization is ignored for the same reason ("Robot",
 * "Split"); brand coverage is no longer provided by a caller fallback pool —
 * #356 retired the unowned company-entity pool, so brands must surface through
 * a scene's own claim (assetNeed / searchHints / voiceover), not this filter.
 * Returns lowercase forms to match the token stream.
 *
 * @param {string} claim - Raw claim text (casing intact)
 * @returns {Set<string>}
 */
function anchorWords(claim) {
  const anchors = new Set();
  for (const raw of claim.split(/\s+/)) {
    const bare = raw.replace(/['’]s\b/giu, "").replace(/[^\p{L}\p{N}]/gu, "");
    if (!bare || /^\d+$/u.test(bare)) continue; // bare numbers are quantifiers
    const hasLowercase = /[a-z]/.test(bare);
    if (/[0-9]/u.test(bare) || (hasLowercase && /[A-Z]/u.test(bare.slice(1)))) {
      anchors.add(bare.toLowerCase());
    }
  }
  return anchors;
}

/**
 * Keep the first occurrence of each token. A claim that names the same word
 * twice ("humanoid robot arm or robot hand") must not echo it into the phrase
 * ("humanoid robot arm robot").
 *
 * @param {string[]} tokens
 * @returns {string[]}
 */
function dedupeTokens(tokens) {
  const seen = new Set();
  const out = [];
  for (const token of tokens) {
    if (seen.has(token)) continue;
    seen.add(token);
    out.push(token);
  }
  return out;
}

/**
 * Chinese stopword characters — grams containing any of these are dropped.
 * Single characters keep the filter cheap (no word segmentation needed).
 */
const ZH_STOPWORD_CHARS = new Set([
  "的",
  "了",
  "在",
  "是",
  "和",
  "与",
  "及",
  "对",
  "为",
  "等",
  "把",
  "将",
  "从",
  "被",
  "其",
  "这",
  "那",
  "也",
  "就",
  "都",
  "而",
  "或",
  "并",
  "以",
  "个",
  "很",
  "到",
  "说",
  "称",
]);

/**
 * Extract Chinese search keywords from original-language source text
 * (#185, approved direction B: no translation round-trip).
 *
 * No segmentation library (tool-admission avoided): punctuation splits the
 * text into runs, then 2-4 character n-grams are scored by frequency.
 * Grams containing stopword characters, digits or latin letters are
 * dropped. Deterministic order: frequency desc, then first appearance.
 * Grams must repeat ≥2 times — single-occurrence n-grams are noise.
 *
 * @param {string} text - Original Chinese source text (scene.sourceRef.sourceText)
 * @param {{limit?: number}} [opts]
 * @returns {string[]} Up to `limit` Chinese keywords (may be empty — callers
 *   fall back to the existing keyword pools)
 */
export function extractZhKeywords(text, opts = {}) {
  if (!text || typeof text !== "string") return [];
  const limit = Math.max(1, Math.round(opts.limit ?? 8));
  const runs = text.split(/[\s。！？；：，、“”‘’《》（）()\[\]【】—…·]+/).filter(Boolean);
  const freq = new Map();
  const firstPos = new Map();
  let pos = 0;
  for (const run of runs) {
    for (let len = 2; len <= 4; len++) {
      for (let i = 0; i + len <= run.length; i++) {
        const gram = run.slice(i, i + len);
        if (/[\dA-Za-z]/.test(gram)) continue;
        let bad = false;
        for (const ch of gram) {
          if (ZH_STOPWORD_CHARS.has(ch)) {
            bad = true;
            break;
          }
        }
        if (bad) continue;
        freq.set(gram, (freq.get(gram) || 0) + 1);
        if (!firstPos.has(gram)) firstPos.set(gram, pos);
        pos++;
      }
    }
  }
  // Greedy substring dedup: a gram contained in an already-kept (higher or
  // equal frequency) gram is the same concept — keep the longer form only.
  const ranked = [...freq.entries()]
    .filter(([, count]) => count >= 2)
    .sort(
      (a, b) =>
        b[1] - a[1] ||
        b[0].length - a[0].length || // equal frequency: prefer the longer gram
        firstPos.get(a[0]) - firstPos.get(b[0]),
    );
  const kept = [];
  for (const [gram] of ranked) {
    if (kept.some((k) => k.includes(gram))) continue;
    kept.push(gram);
    if (kept.length >= limit) break;
  }
  return kept;
}

/**
 * Convert an asset-claim description into deterministic search keywords.
 *
 * #635 policy — a keyword must be a retrievable image-search phrase, not a
 * bag of tokens:
 * - prompt-craft vocabulary (framing, style, colors, "ai") and generic filler
 *   (quantifiers, sizes, placeholders such as "object") never enter the token
 *   stream. The color/lighting entries are a deliberate blunt trade: in this
 *   pipeline's claims they are always grading ("dark blue tech aesthetic"),
 *   and dropping them keeps style phrases like "blue night" from consuming a
 *   query slot — a future subject that genuinely needs a color belongs in
 *   these lists' curation, not in a special case;
 * - the primary phrase is the first N content words, with repeated words
 *   collapsed;
 * - remaining tokens are grouped into phrase windows. A window qualifies when
 *   it has ≥2 words or is a single anchor word, so a bare generic word never
 *   becomes a query;
 * - when the claim leaves no usable phrase (all filtered, or a single
 *   non-anchor word), the scene yields no claim keywords and the caller's
 *   pool takes over — fail-closed beats a noisy query.
 *
 * Scope boundary: this function only decides *what to search with* when the
 * writer has not supplied `searchHints` (#354); the VLM still scores
 * candidates against the untouched claim text (#294 owns relevance judgment).
 *
 * @param {string} claim - Asset-need description
 * @returns {string[]} Keyword array (0..3 entries; each is a ≥2-word phrase or an anchor)
 */
export function claimToKeywords(claim) {
  if (!claim || typeof claim !== "string") return [];

  const tokens = dedupeTokens(tokenizeClaimWords(claim));
  if (tokens.length === 0) return [];
  const anchors = anchorWords(claim);
  if (tokens.length === 1) {
    return anchors.has(tokens[0]) ? [tokens[0]] : [];
  }

  const keywords = [tokens.slice(0, PRIMARY_PHRASE_WORDS).join(" ")];
  for (
    let i = PRIMARY_PHRASE_WORDS;
    i < tokens.length && keywords.length < MAX_KEYWORDS;
    i += PHRASE_WINDOW_WORDS
  ) {
    const window = tokens.slice(i, i + PHRASE_WINDOW_WORDS);
    const qualifies = window.length >= 2 || (window.length === 1 && anchors.has(window[0]));
    if (!qualifies) break;
    keywords.push(window.join(" "));
  }
  return keywords;
}
