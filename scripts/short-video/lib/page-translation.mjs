/**
 * Text-layer translation contract for evidence screenshots (2026-12-02).
 *
 * The Google Translate proxy page was rejected as the primary route: it
 * fetches the page from Google's servers (so WAFs and hotlink protection fire
 * against a third party), injects its own toolbar, and mistranslates product
 * names. The replacement is to open the real page in a real browser and
 * replace only its text nodes — layout, images and referer stay the site's.
 *
 * The translator is the Agent itself (or a local model fallback), and its
 * output is a `translation.json` document stored beside the capture recipe.
 * This module is the durable half of that contract: validate the document,
 * plan replacements against the text nodes actually found, and audit the
 * result before a screenshot is allowed to be written.
 *
 * @module page-translation
 */

import { createHash } from "crypto";
import { existsSync, readFileSync } from "fs";
import { containedPath } from "./path-safety.mjs";

export const TRANSLATION_VERSION = 1;

/** A translated evidence element may keep at most this share of CJK glyphs. */
export const MAX_CJK_RATIO = 0.02;

const DOCUMENT_FIELDS = new Set([
  "version",
  "sourceUrl",
  "selector",
  "sourceLang",
  "targetLang",
  "translator",
  "translatedAt",
  "typography",
  "glossary",
  "segments",
]);

const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

const CJK_PATTERN = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g;
const PLACEHOLDER_PATTERN = /[⟦⟧]/;

const isObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);

const normalizeText = (value) => value.replace(/\s+/g, " ").trim();

const preview = (value, limit = 40) => {
  const oneLine = normalizeText(String(value));
  return oneLine.length <= limit ? oneLine : `${oneLine.slice(0, limit)}…`;
};

const isHttpUrl = (value) => {
  if (typeof value !== "string" || value.trim() === "") return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

const requireString = (value, label, fail) => {
  if (typeof value !== "string" || value.trim() === "") {
    fail(`${label} must be a non-empty string`);
  }
  return value;
};

/**
 * Validate and normalize one `translation.json` document.
 *
 * Errors are thrown with the document path in the prefix, because a pack can
 * hold several translation files and the operator needs to know which one is
 * broken.
 *
 * @param {unknown} raw - parsed JSON
 * @param {{where?: string}} [options]
 * @returns {object} normalized document
 */
export function normalizeTranslationDocument(raw, { where = "translation document" } = {}) {
  const fail = (message) => {
    throw new Error(`${where}: ${message}`);
  };

  if (!isObject(raw)) fail("must be an object");
  const unknown = Object.keys(raw).filter((key) => !DOCUMENT_FIELDS.has(key));
  if (unknown.length > 0) {
    fail(
      `unknown field(s): ${unknown.sort().join(", ")} — allowed: ${[...DOCUMENT_FIELDS].join(", ")}`,
    );
  }
  if (raw.version !== TRANSLATION_VERSION) {
    fail(`version must be ${TRANSLATION_VERSION}, got ${JSON.stringify(raw.version)}`);
  }
  if (!isHttpUrl(raw.sourceUrl)) {
    fail(`sourceUrl must be an http(s) URL, got ${JSON.stringify(raw.sourceUrl)}`);
  }
  const sourceUrl = new URL(raw.sourceUrl).href;
  const selector =
    raw.selector === undefined ? null : requireString(raw.selector, "selector", fail);

  const sourceLang = requireString(raw.sourceLang, "sourceLang", fail);
  const targetLang = requireString(raw.targetLang, "targetLang", fail);
  const translator = requireString(raw.translator, "translator", fail);

  if (
    typeof raw.translatedAt !== "string" ||
    !ISO_TIMESTAMP.test(raw.translatedAt) ||
    Number.isNaN(Date.parse(raw.translatedAt))
  ) {
    fail(`translatedAt must be an ISO timestamp, got ${JSON.stringify(raw.translatedAt)}`);
  }

  // "site" preserves the page's own typeface (default). "latin" switches the
  // captured element to a Latin sans stack, which avoids CJK-font fallback
  // glyphs (wide hyphens) in an otherwise English view.
  const typography = raw.typography === undefined ? "site" : raw.typography;
  if (typography !== "site" && typography !== "latin") {
    fail(`typography must be "site" or "latin", got ${JSON.stringify(raw.typography)}`);
  }

  const glossaryRaw = raw.glossary === undefined ? [] : raw.glossary;
  if (!Array.isArray(glossaryRaw)) fail("glossary must be an array when present");
  const glossarySeen = new Set();
  const glossary = glossaryRaw.map((entry, index) => {
    if (!isObject(entry)) fail(`glossary[${index}] must be an object`);
    const source = requireString(entry.source, `glossary[${index}].source`, fail);
    const target = requireString(entry.target, `glossary[${index}].target`, fail);
    if (!isHttpUrl(entry.evidence)) {
      fail(
        `glossary[${index}].evidence must be an http(s) URL to the official name ` +
          `(company site, GitHub, docs), got ${JSON.stringify(entry.evidence)}`,
      );
    }
    const key = normalizeText(source);
    if (glossarySeen.has(key)) fail(`glossary repeats source ${JSON.stringify(source)}`);
    glossarySeen.add(key);
    return { source, target, evidence: new URL(entry.evidence).href };
  });

  if (!Array.isArray(raw.segments) || raw.segments.length === 0) {
    fail("segments must be a non-empty array");
  }
  const segmentSeen = new Set();
  const segments = raw.segments.map((entry, index) => {
    if (!isObject(entry)) fail(`segments[${index}] must be an object`);
    const source = requireString(entry.source, `segments[${index}].source`, fail);
    const target = requireString(entry.target, `segments[${index}].target`, fail);
    if (PLACEHOLDER_PATTERN.test(target)) {
      fail(`segments[${index}].target still contains an unresolved placeholder`);
    }
    const occurrences = entry.occurrences === undefined ? 1 : entry.occurrences;
    if (!Number.isInteger(occurrences) || occurrences <= 0) {
      fail(
        `segments[${index}].occurrences must be a positive integer, got ` +
          `${JSON.stringify(entry.occurrences)}`,
      );
    }
    const sourceNormalized = normalizeText(source);
    if (segmentSeen.has(sourceNormalized)) {
      fail(`segments repeat source ${JSON.stringify(preview(source))}`);
    }
    segmentSeen.add(sourceNormalized);
    return { source, sourceNormalized, target, occurrences };
  });

  // A glossary that is not enforced is only decoration. When a term occurs in
  // a segment, that segment's target must use the verified English name —
  // this is what stops cross-batch drift like "QbitAI" vs "Quantum Bit".
  for (const term of glossary) {
    const termSource = normalizeText(term.source);
    for (const segment of segments) {
      if (segment.sourceNormalized.includes(termSource) && !segment.target.includes(term.target)) {
        fail(
          `segment "${preview(segment.source)}" does not use the glossary term ` +
            `"${term.target}" for ${JSON.stringify(term.source)}`,
        );
      }
    }
  }

  return {
    version: TRANSLATION_VERSION,
    sourceUrl,
    selector,
    sourceLang,
    targetLang,
    translator,
    translatedAt: raw.translatedAt,
    typography,
    glossary,
    segments,
  };
}

/**
 * Stable fingerprint of a normalized document.
 *
 * A screenshot is only as good as the translation it was captured with. The
 * receipt written beside the PNG records this hash, so `--check` can tell
 * "captured with the current translation" from "translation edited later".
 *
 * @param {object} doc - normalized translation document
 * @returns {string} sha256 hex
 */
export function translationFingerprint(doc) {
  return createHash("sha256").update(JSON.stringify(doc)).digest("hex");
}

/**
 * Read and normalize a translation document inside a content pack.
 *
 * @param {string} contentDirAbs - absolute content pack directory
 * @param {string} relativePath - recipe's `translation` value
 * @returns {object} normalized document
 */
export function loadTranslationDocument(contentDirAbs, relativePath) {
  const abs = containedPath(contentDirAbs, relativePath);
  if (!existsSync(abs)) {
    throw new Error(
      `translation file ${relativePath} does not exist in the content pack (${contentDirAbs})`,
    );
  }
  return readTranslationDocument(abs);
}

/**
 * Read and normalize a translation document from an absolute path (one-off mode).
 *
 * @param {string} absPath
 * @returns {object}
 */
export function readTranslationDocument(absPath) {
  if (!existsSync(absPath)) {
    throw new Error(`translation file ${absPath} does not exist`);
  }
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(absPath, "utf8"));
  } catch (error) {
    throw new Error(`${absPath} is not valid JSON: ${error.message}`);
  }
  return normalizeTranslationDocument(parsed, { where: absPath });
}

/**
 * Keep a text node's leading/trailing whitespace so inline spacing survives.
 *
 * @param {string} original - original node value
 * @param {string} target - translated text
 * @returns {string}
 */
export function replacePreservingWhitespace(original, target) {
  const match = /^(\s*)([\s\S]*?)(\s*)$/.exec(original);
  if (!match) return target;
  return `${match[1]}${target}${match[3]}`;
}

/**
 * Match translation segments against the text nodes actually present.
 *
 * A segment that matches the wrong number of nodes is a failure, not a
 * best-effort replacement: the page probably changed, or the translator
 * invented text that is not on the page. Replacing one of five occurrences
 * would leave a half-translated element that still screenshots.
 *
 * @param {string[]} nodeValues - text node values, in document order
 * @param {Array<{source: string, sourceNormalized: string, target: string, occurrences: number}>} segments
 * @returns {{replacements: Array<{index: number, value: string}>, errors: string[]}}
 */
export function planTranslationReplacements(nodeValues, segments) {
  const replacements = [];
  const errors = [];
  const used = new Set();

  for (const segment of segments) {
    const hits = [];
    nodeValues.forEach((value, index) => {
      if (typeof value === "string" && normalizeText(value) === segment.sourceNormalized) {
        hits.push(index);
      }
    });
    if (hits.length !== segment.occurrences) {
      errors.push(
        `"${preview(segment.source)}" matched ${hits.length} text node(s), expected ` +
          `${segment.occurrences} — the page changed or the translation does not belong to it`,
      );
      continue;
    }
    for (const index of hits) {
      if (used.has(index)) {
        errors.push(`text node ${index} is claimed by more than one segment`);
        continue;
      }
      used.add(index);
      replacements.push({
        index,
        value: replacePreservingWhitespace(nodeValues[index], segment.target),
      });
    }
  }

  return { replacements, errors };
}

/**
 * Audit translated text before it is allowed into a screenshot.
 *
 * Catches the failure modes seen in the 2026-12-02 sample: untranslated
 * Chinese left behind by a failed batch, dropped quantities (0.5B), and
 * placeholder residue from a glossary pass.
 *
 * @param {string} text - visible text of the translated element
 * @param {Array<{source: string, target: string}>} segments
 * @param {{maxCjkRatio?: number}} [options]
 * @returns {{ok: boolean, cjkRatio: number, errors: string[]}}
 */
export function auditTranslatedText(text, segments, { maxCjkRatio = MAX_CJK_RATIO } = {}) {
  const errors = [];
  const visible = String(text).replace(/\s+/g, "");
  const cjkCount = (visible.match(CJK_PATTERN) ?? []).length;
  const cjkRatio = visible.length === 0 ? 0 : cjkCount / visible.length;
  if (cjkRatio > maxCjkRatio) {
    errors.push(
      `translated element still contains ${cjkCount} CJK character(s) ` +
        `(${(cjkRatio * 100).toFixed(1)}% > ${(maxCjkRatio * 100).toFixed(1)}%) — ` +
        "translate every visible text node in the capture",
    );
  }

  for (const segment of segments) {
    const numbers = segment.source.match(/\d+(?:[.,]\d+)*/g) ?? [];
    const missing = numbers.filter((number) => !visible.includes(number));
    if (missing.length > 0) {
      errors.push(
        `translated text drops number(s) from "${preview(segment.source)}": ${missing.join(", ")}`,
      );
    }
  }

  if (PLACEHOLDER_PATTERN.test(String(text))) {
    errors.push("translated element still contains an unresolved placeholder");
  }

  return { ok: errors.length === 0, cjkRatio, errors };
}

/** Capitalized words that are ordinary English, not evidence of a new name. */
const COMMON_CAPITALIZED = new Set([
  "English",
  "Chinese",
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
]);

/**
 * Flag proper nouns the translation introduced out of nowhere.
 *
 * The 2026-12-02 Google-mirror sample rendered "卷疯了" as a product called
 * "Volume" — English text, correct numbers, and still a fabricated fact. This
 * audit builds the allowed vocabulary from the source text and the verified
 * glossary; any other mid-sentence capitalized word is a failure that asks for
 * either a glossary entry with an official source or a corrected translation.
 *
 * Sentence-initial capitals are exempt (ordinary sentence casing), so this
 * catches names embedded in a sentence, not every capitalized word.
 *
 * @param {string} text - visible translated text
 * @param {{segments: Array<{source: string}>, glossary?: Array<{target: string}>}} doc
 * @returns {string[]} unknown proper nouns
 */
export function auditProperNouns(text, { segments, glossary = [] } = {}) {
  const allowed = new Set();
  for (const segment of segments) {
    for (const word of segment.source.match(/[A-Za-z][A-Za-z0-9.-]*/g) ?? []) {
      allowed.add(word.toLowerCase());
    }
  }
  for (const term of glossary) {
    for (const word of term.target.match(/[A-Za-z][A-Za-z0-9.-]*/g) ?? []) {
      allowed.add(word.toLowerCase());
    }
  }
  for (const word of COMMON_CAPITALIZED) allowed.add(word.toLowerCase());

  const unknown = new Set();
  const isAllowed = (token) => {
    const lower = token.toLowerCase();
    if (allowed.has(lower)) return true;
    // A hyphenated compound built on a known name is not a new name:
    // source "GPT-6.2" may become "GPT-6.2-level" in English.
    for (const known of allowed) {
      if (known.length > 1 && lower.startsWith(`${known}-`)) return true;
    }
    return false;
  };
  // Newlines separate block-level text (headline, summary, paragraph) just as
  // sentence punctuation does; without this, the first word of every paragraph
  // after an unpunctuated block looks like a fabricated name.
  const sentences = String(text).split(/(?<=[.!?。！？])\s+|\n+/);
  for (const sentence of sentences) {
    const matches = [...sentence.matchAll(/[A-Z][A-Za-z0-9.-]{2,}/g)];
    matches.forEach((match, index) => {
      if (index === 0) return;
      const after = sentence.slice(match.index + match[0].length);
      // A label ("Source:", "Author:") is UI chrome, not a proper noun.
      if (after.trimStart().startsWith(":")) return;
      if (!isAllowed(match[0])) unknown.add(match[0]);
    });
  }
  return [...unknown];
}

/**
 * Apply a translation document to one element in an open page.
 *
 * Browser-side work is limited to collecting text nodes and writing new
 * values back. Matching and auditing stay in Node so they are unit-testable
 * and produce the same errors the CLI reports.
 *
 * @param {import("@playwright/test").Page} page
 * @param {string} selector
 * @param {object} doc - normalized translation document
 * @returns {Promise<{applied: number, cjkRatio: number}>}
 */
export async function applyTranslationToPage(page, selector, doc) {
  // Wait for webfonts before collecting and measuring: fallback-font metrics
  // would otherwise leak into the line breaks and the height delta.
  await page.evaluate(() =>
    Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 3000))]),
  );

  const collected = await page.evaluate((targetSelector) => {
    const root = document.querySelector(targetSelector);
    if (!root) return { error: `selector ${targetSelector} matched no element` };
    const matches = document.querySelectorAll(targetSelector);
    if (matches.length !== 1) {
      return { error: `selector ${targetSelector} matched ${matches.length} elements` };
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA"].includes(parent.tagName)) {
          return NodeFilter.FILTER_REJECT;
        }
        return node.nodeValue && node.nodeValue.trim()
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_REJECT;
      },
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    window.__evidenceTranslationNodes = nodes;
    return { values: nodes.map((node) => node.nodeValue) };
  }, selector);

  if (collected.error) throw new Error(collected.error);

  const plan = planTranslationReplacements(collected.values, doc.segments);
  if (plan.errors.length > 0) {
    throw new Error(`translation does not match the page: ${plan.errors.join("; ")}`);
  }

  await page.evaluate((replacements) => {
    const nodes = window.__evidenceTranslationNodes ?? [];
    for (const { index, value } of replacements) {
      if (nodes[index]) nodes[index].nodeValue = value;
    }
  }, plan.replacements);

  // The pixels are English now, so the document must say so. Without this the
  // page still claims lang="zh-CN", which changes hyphenation, screen-reader
  // pronunciation and any browser feature keyed off the document language.
  const direction = /^(ar|he|fa|ur)(-|$)/i.test(doc.targetLang) ? "rtl" : "ltr";
  await page.evaluate(
    ({ lang, dir }) => {
      document.documentElement.lang = lang;
      document.documentElement.dir = dir;
    },
    { lang: doc.targetLang, dir: direction },
  );

  if (doc.typography === "latin") {
    await page.evaluate((targetSelector) => {
      const root = document.querySelector(targetSelector);
      if (!root) return;
      const textTags = new Set([
        "P",
        "H1",
        "H2",
        "H3",
        "H4",
        "SPAN",
        "A",
        "EM",
        "STRONG",
        "LI",
        "DIV",
        "BLOCKQUOTE",
      ]);
      for (const element of [root, ...root.querySelectorAll("*")]) {
        if (textTags.has(element.tagName)) {
          element.style.fontFamily = 'Arial, "Helvetica Neue", Helvetica, sans-serif';
        }
      }
    }, selector);
  }

  // Let the new strings reflow and the webfonts settle before measuring.
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  await page.evaluate(() =>
    Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 3000))]),
  );

  const text = await page.evaluate(
    (targetSelector) => document.querySelector(targetSelector)?.innerText ?? "",
    selector,
  );
  const audit = auditTranslatedText(text, doc.segments);
  const unknownNouns = auditProperNouns(text, doc);
  if (unknownNouns.length > 0) {
    audit.ok = false;
    audit.errors.push(
      `translation introduces proper noun(s) not present in the source or glossary: ` +
        `${unknownNouns.join(", ")} — add a verified glossary entry or fix the name`,
    );
  }
  if (!audit.ok) {
    throw new Error(`translation audit failed: ${audit.errors.join("; ")}`);
  }

  return { applied: plan.replacements.length, cjkRatio: audit.cjkRatio };
}
