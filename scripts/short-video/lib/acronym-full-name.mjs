/**
 * Acronym full-name gate (2026-12-18 user verdict).
 *
 * The 2026-12-17 `states-sue-ai-labs` video said "NPR" twice without ever
 * giving the full name. A viewer who does not already know the abbreviation
 * has to guess, so every all-caps acronym in the voiceover or in on-screen
 * copy must be spelled out somewhere in the same pack (`National Public Radio`
 * for NPR, `Children's Online Privacy Protection Act` for COPPA).
 *
 * How candidates are found:
 *   - voiceover is normal prose, so any ALL-CAPS token of 2+ letters is an
 *     acronym candidate (`OpenAI` is camel-case, so it never matches);
 *   - on-screen `texts` are written in ALL CAPS by house style, so only tokens
 *     that are NOT ordinary English words (OS dictionary + light stemming)
 *     become candidates. Brand / proper names are exempted through
 *     `meta.keyEntities`, the pack's own title / storySpine / dataPoints prose
 *     (a normal-case mention there proves it is a name, not an abbreviation),
 *     `meta.acronymExemptions`, and the shared `ACRONYM_EXEMPTIONS` list.
 *   - a token declared in `meta.acronymFullNames` (e.g. CNNIC → China Internet
 *     Network Information Center, whose official expansion does not match the
 *     initials) is always treated as an acronym: its declared full name must
 *     appear as a contiguous phrase in the voiceover or on-screen texts, and
 *     keyEntities / acronymExemptions cannot exempt it.
 *     With no dictionary on the machine the texts scan is skipped and the
 *     result carries a WARN row saying so (voiceover is still scanned).
 *
 * An expansion counts when a run of words in the pack's voiceover or texts
 * has initials spelling the acronym, skipping short joining words ("of",
 * "and", "the", ...): NRTA matches "National Radio and Television
 * Administration", COPPA matches "Children's Online Privacy Protection Act".
 *
 * Migration: packs created on/after ACRONYM_FULL_NAME_SINCE are governed
 * (FAIL); older packs produce no row at all so re-auditing legacy packs never
 * turns into retroactive noise. A legacy pack can opt in with
 * `meta.acronymFullNameGate: true`; an imported/backdated pack can opt out
 * with `false`.
 *
 * @module acronym-full-name
 */

import { existsSync, readFileSync } from "node:fs";

export const ACRONYM_FULL_NAME_SINCE = "2026-12-18";

const CHECK = "Acronyms spelled out on first mention";

/**
 * Widely understood abbreviations and unit / month abbreviations that do not
 * need a spelled-out first mention. Anything domain-specific (brands, model
 * families, benchmarks, tickers) belongs in `meta.acronymExemptions`, not here.
 */
const ACRONYM_EXEMPTIONS = new Set([
  // countries / blocs
  "US",
  "USA",
  "UK",
  "EU",
  "UN",
  // roles / finance
  "AI",
  "CEO",
  "CFO",
  "CTO",
  "COO",
  "IPO",
  "GDP",
  "CPI",
  "VAT",
  "FY",
  "VP",
  "SVP",
  "API",
  "USD",
  "HKD",
  "RMB",
  // tech / hardware
  "GPU",
  "CPU",
  "TPU",
  "LLM",
  "AGI",
  "TV",
  "PC",
  "PR",
  "HR",
  "IT",
  "ID",
  "OK",
  "EV",
  "DNA",
  "RNA",
  "RAM",
  "ROM",
  "USB",
  "URL",
  "PDF",
  "FAQ",
  "GPS",
  "LED",
  "LCD",
  "OLED",
  "MB",
  "GB",
  "TB",
  "KB",
  "KM",
  "KG",
  "CM",
  "MM",
  "KW",
  "MW",
  "GW",
  // agencies everyone knows
  "FBI",
  "CIA",
  "NASA",
  "NATO",
  // months
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "SEPT",
  "OCT",
  "NOV",
  "DEC",
  // times of day
  "AM",
  "PM",
]);

/** Short joining words skipped while matching an expansion's initials. */
const JOINERS = new Set([
  "a",
  "an",
  "the",
  "of",
  "and",
  "for",
  "to",
  "in",
  "on",
  "at",
  "by",
  "or",
  "with",
  "from",
  "de",
  "la",
  "le",
  "du",
  "da",
  "dos",
  "der",
  "von",
  "van",
  "und",
  "y",
  "e",
]);

const WORDLIST_CANDIDATES = [
  "/usr/share/dict/words",
  "/usr/share/dict/american-english",
  "/usr/share/dict/english",
];

let dictionaryCache = { path: null, words: null };

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function lower(value) {
  return String(value).toLowerCase();
}

/**
 * Local plain-word dictionary: an explicit SHORT_VIDEO_ACRONYM_WORDLIST wins
 * (tests use a fixture), otherwise the OS dictionary. Returns null when no
 * dictionary exists on the machine; the texts scan is skipped in that case
 * rather than flagging every all-caps display word.
 */
function plainWordSet() {
  const override = process.env.SHORT_VIDEO_ACRONYM_WORDLIST;
  const paths = override ? [override] : WORDLIST_CANDIDATES;
  for (const path of paths) {
    if (!path || !existsSync(path)) continue;
    if (dictionaryCache.path === path) return dictionaryCache.words;
    try {
      const words = new Set(
        readFileSync(path, "utf8")
          .split(/\r?\n/)
          .map((word) => word.trim().toLowerCase())
          .filter((word) => /^[a-z]+$/.test(word)),
      );
      dictionaryCache = { path, words };
      return words;
    } catch {
      // unreadable dictionary: fall through to the next candidate
    }
  }
  dictionaryCache = { path: null, words: null };
  return null;
}

/** Candidate stems for a plain English word (plurals, -ed, -ing, -ly, ...). */
function wordStems(word) {
  const stems = [word];
  if (word.length > 4 && word.endsWith("ies")) stems.push(`${word.slice(0, -3)}y`);
  if (word.length > 3 && word.endsWith("ied")) stems.push(`${word.slice(0, -3)}y`);
  if (word.length > 2 && word.endsWith("s")) stems.push(word.slice(0, -1));
  if (word.length > 3 && word.endsWith("es")) stems.push(word.slice(0, -2));
  if (word.length > 3 && word.endsWith("ed")) stems.push(word.slice(0, -2), word.slice(0, -1));
  if (word.length > 4 && word.endsWith("ing")) {
    stems.push(word.slice(0, -3), `${word.slice(0, -3)}e`);
  }
  if (word.length > 4 && word.endsWith("ly")) stems.push(word.slice(0, -2));
  if (word.length > 3 && word.endsWith("er")) stems.push(word.slice(0, -2), word.slice(0, -1));
  if (word.length > 4 && word.endsWith("ers")) stems.push(word.slice(0, -1), word.slice(0, -3));
  if (word.length > 4 && word.endsWith("est")) stems.push(word.slice(0, -3), word.slice(0, -2));
  return stems;
}

function isPlainEnglishWord(token, dictionary) {
  if (!dictionary) return false;
  const word = token.toLowerCase();
  return wordStems(word).some((stem) => dictionary.has(stem));
}

/** Flatten every string inside a scene's `texts` value. */
function collectStrings(value, out) {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) for (const item of value) collectStrings(item, out);
  else if (isPlainObject(value)) for (const item of Object.values(value)) collectStrings(item, out);
  return out;
}

/** All-caps acronym tokens in one string: dotted initialisms + bare ALL-CAPS words. */
function extractAcronymTokens(text) {
  const found = [];
  const seen = new Set();
  const add = (token) => {
    if (!token || seen.has(token)) return;
    seen.add(token);
    found.push(token);
  };
  for (const match of text.matchAll(/(?<![A-Za-z0-9])(?:[A-Z]\.){2,}/g)) {
    add(match[0].replace(/\./g, "").toUpperCase());
  }
  for (const match of text.matchAll(/(?<![A-Za-z0-9])[A-Z]{2,}(?![A-Za-z0-9])/g)) {
    add(match[0]);
  }
  return found;
}

/** Lowercase words with possessives trimmed, used for initials matching. */
function initialsWords(text) {
  return (text.match(/[A-Za-z][A-Za-z'’]*/g) || [])
    .map((word) => word.replace(/['’].*$/, "").toLowerCase())
    .filter(Boolean);
}

/** True when a run of words in `words` spells `acronym` by initials. */
function hasExpansion(acronym, words) {
  const target = acronym.replace(/[^A-Z]/g, "");
  if (target.length < 2) return false;
  for (let start = 0; start < words.length; start += 1) {
    let cursor = start;
    let hit = 0;
    while (cursor < words.length && hit < target.length) {
      const word = words[cursor];
      cursor += 1;
      if (JOINERS.has(word)) continue;
      if (word[0].toUpperCase() !== target[hit]) break;
      hit += 1;
    }
    if (hit === target.length) return true;
  }
  return false;
}

/** Normal-case mentions in the pack's own prose prove a word is a name. */
function properNounWords(meta) {
  const prose = [];
  if (typeof meta?.title === "string") prose.push(meta.title);
  if (isPlainObject(meta?.storySpine)) prose.push(JSON.stringify(meta.storySpine));
  if (Array.isArray(meta?.dataPoints)) {
    prose.push(meta.dataPoints.filter((item) => typeof item === "string").join(" "));
  }
  const names = new Set();
  for (const match of prose.join(" ").matchAll(/[A-Za-z][A-Za-z'’-]*/g)) {
    const word = match[0];
    if (word !== word.toUpperCase()) names.add(word.toLowerCase());
  }
  return names;
}

/** Lowercase words from meta.keyEntities (companies, people, models). */
function keyEntityWords(meta) {
  const words = new Set();
  for (const value of Object.values(meta?.keyEntities ?? {})) {
    if (!Array.isArray(value)) continue;
    for (const entity of value) {
      for (const word of lower(entity).split(/[^a-z0-9]+/)) {
        if (word.length >= 2) words.add(word);
      }
    }
  }
  return words;
}

function metaExemptionSet(meta) {
  const set = new Set();
  if (!Array.isArray(meta?.acronymExemptions)) return set;
  for (const item of meta.acronymExemptions) {
    if (typeof item === "string" && item.trim()) set.add(item.trim().toUpperCase());
  }
  return set;
}

/** Declared official expansions: acronym -> array of full-name strings. */
function declaredFullNames(meta) {
  const map = new Map();
  const source = meta?.acronymFullNames;
  if (!isPlainObject(source)) return map;
  for (const [rawKey, rawValue] of Object.entries(source)) {
    const key = String(rawKey).replace(/\./g, "").toUpperCase();
    if (!key) continue;
    const values = Array.isArray(rawValue) ? rawValue : [rawValue];
    const expansions = values
      .filter((value) => typeof value === "string" && value.trim())
      .map((value) => value.trim());
    if (expansions.length > 0) map.set(key, expansions);
  }
  return map;
}

/** True when `needle` appears as a contiguous word run inside `haystack`. */
function containsWordRun(haystack, needle) {
  if (!needle || needle.length === 0 || needle.length > haystack.length) return false;
  for (let start = 0; start + needle.length <= haystack.length; start += 1) {
    let matched = true;
    for (let offset = 0; offset < needle.length; offset += 1) {
      if (haystack[start + offset] !== needle[offset]) {
        matched = false;
        break;
      }
    }
    if (matched) return true;
  }
  return false;
}

/**
 * @param {Array<Record<string, any>>} scenes
 * @param {{ meta?: Record<string, any> | null }} [opts]
 * @returns {Array<{level: "pass"|"warn"|"fail", category: string, check: string, detail?: string, fix?: string}>}
 */
export function checkAcronymFullName(scenes, { meta = null } = {}) {
  const flag = meta?.acronymFullNameGate;
  const createdAt = typeof meta?.createdAt === "string" ? meta.createdAt.slice(0, 10) : "";
  const governed =
    flag === true || (flag !== false && Boolean(createdAt) && createdAt >= ACRONYM_FULL_NAME_SINCE);
  if (!governed) return [];

  const sceneList = Array.isArray(scenes) ? scenes : [];
  const dictionary = plainWordSet();
  const exemptions = metaExemptionSet(meta);
  const entities = keyEntityWords(meta);
  const fullNames = declaredFullNames(meta);
  const names = properNounWords(meta);

  // Every viewer-facing string, for the expansion search ("same pack").
  const packStrings = [];
  for (const scene of sceneList) {
    if (typeof scene?.voiceover === "string") packStrings.push(scene.voiceover);
    packStrings.push(...collectStrings(scene?.texts, []));
  }
  const packWords = packStrings.flatMap(initialsWords);

  const occurrences = new Map(); // token -> [{ sceneId, field }]
  const record = (text, field, sceneId, fromTexts) => {
    for (const token of extractAcronymTokens(text)) {
      if (exemptToken(token, { exemptions, entities, names, fullNames, dictionary, fromTexts })) continue;
      const list = occurrences.get(token) ?? [];
      if (!list.some((loc) => loc.sceneId === sceneId && loc.field === field)) {
        list.push({ sceneId, field });
      }
      occurrences.set(token, list);
    }
  };

  for (const scene of sceneList) {
    if (typeof scene?.voiceover === "string") record(scene.voiceover, "voiceover", scene.id, false);
    // The texts scan needs a plain-word dictionary to tell house-style ALL CAPS
    // from real acronyms; without one, skip texts instead of flagging every word.
    if (dictionary) {
      if (isPlainObject(scene?.texts)) {
        for (const [key, value] of Object.entries(scene.texts)) {
          for (const string of collectStrings(value, [])) {
            record(string, `texts.${key}`, scene.id, true);
          }
        }
      } else {
        for (const string of collectStrings(scene?.texts, [])) {
          record(string, "texts", scene.id, true);
        }
      }
    }
  }

  const unexplained = [];
  for (const [token, locations] of occurrences) {
    if (hasExpansion(token, packWords)) continue;
    const declared = fullNames.get(token);
    if (declared?.some((expansion) => containsWordRun(packWords, initialsWords(expansion)))) continue;
    unexplained.push({
      token,
      where: locations.map((loc) => `scene ${loc.sceneId} ${loc.field}`).join(", "),
      declared,
    });
  }

  const rows = [];
  if (!dictionary) {
    // Without a plain-word dictionary the texts scan is skipped (flagging every
    // all-caps display word would be worse), so say so instead of claiming
    // on-screen coverage the check never performed.
    rows.push({
      level: "warn",
      category: "Content",
      check: `${CHECK} — on-screen texts scan skipped`,
      detail:
        "No plain-word dictionary found (/usr/share/dict/words or SHORT_VIDEO_ACRONYM_WORDLIST); " +
        "on-screen texts were not scanned for acronyms.",
      fix:
        "Install an OS word list or set SHORT_VIDEO_ACRONYM_WORDLIST to a newline-separated " +
        "word list to enable the on-screen scan.",
    });
  }

  if (unexplained.length === 0) {
    const scope = dictionary ? "voiceover / on-screen text" : "voiceover";
    const suffix = dictionary ? "" : " (on-screen texts scan skipped: no plain-word dictionary)";
    rows.push({
      level: "pass",
      category: "Content",
      check: CHECK,
      detail:
        occurrences.size === 0
          ? `no all-caps acronyms in ${dictionary ? "voiceover or on-screen text" : "voiceover"}${suffix}`
          : `${occurrences.size} acronym(s) in ${scope}; every one has its full name in the pack${suffix}`,
    });
    return rows;
  }

  for (const { token, where, declared } of unexplained) {
    const declaredLabel = declared?.length
      ? ` ("${declared.join('" / "')}")`
      : "";
    const fix = declared?.length
      ? `Spell out "${declared[0]}" in the voiceover or on-screen text at or before first mention ` +
        `(meta.acronymFullNames declares this official expansion), or remove the token from ` +
        "meta.acronymFullNames if it is a brand or proper name rather than an abbreviation."
      : `Spell it out at or before first mention, e.g. "Full Name, ${token}" in the voiceover ` +
        `(or "Full Name (${token})"), or add "${token}" to meta.acronymExemptions if it is a brand ` +
        "or proper name rather than an abbreviation.";
    rows.push({
      level: "fail",
      category: "Content",
      check: `${CHECK} — ${token}`,
      detail: `"${token}" appears in ${where} but its full name${declaredLabel} never appears in the pack's voiceover or on-screen text.`,
      fix,
    });
  }
  return rows;
}

function exemptToken(token, { exemptions, entities, names, fullNames, dictionary, fromTexts }) {
  if (fullNames?.has(token)) return false;
  if (ACRONYM_EXEMPTIONS.has(token)) return true;
  if (exemptions.has(token)) return true;
  const singular = token.endsWith("S") ? token.slice(0, -1) : "";
  if (singular && (ACRONYM_EXEMPTIONS.has(singular) || exemptions.has(singular))) return true;
  const bare = singular || token;
  const lowerToken = bare.toLowerCase();
  if (entities.has(lowerToken)) return true;
  if (names.has(lowerToken)) return true;
  if (fromTexts && isPlainEnglishWord(token, dictionary)) return true;
  // plural of a keyEntities / proper name (e.g. "ANTHROPICS"? unlikely) — not needed
  return false;
}
