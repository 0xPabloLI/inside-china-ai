/**
 * Shared English de-AI rules.
 *
 * Single source of truth for the vocabulary and prose patterns used by:
 *   - article MRL-1 (`scripts/mrl-article-check.mjs`)
 *   - the standalone scanner (`scripts/deai-check.mjs`)
 *   - short-video voice rules (`scripts/short-video/lib/tiktok-rules.mjs`
 *     re-exports `AI_VOCABULARY` as `AI_BLACKLIST`)
 *
 * The list is intentionally broader than any one content type. A word that is
 * merely formal is not automatically banned; these are the terms that show up
 * in model-generated prose far more often than in a person's first draft.
 */

// ─── Vocabulary ───

export const AI_VOCABULARY = [
  // Written-style verbs
  "leverage",
  "utilize",
  "facilitate",
  "streamline",
  "robust",
  "seamless",
  "delve",
  "navigate",
  "unlock",
  "harness",
  "foster",
  "cultivate",
  // Written-style adverbs
  "fundamentally",
  "essentially",
  "ultimately",
  "crucially",
  "notably",
  "moreover",
  "furthermore",
  // Written-style nouns
  "myriad",
  "paradigm",
  "ecosystem",
  "landscape",
  "realm",
  "tapestry",
  "journey",
  // Clichés
  "game-changer",
  "deep dive",
  "at the end of the day",
  "dive in",
  "it's not just",
  "in today's fast-paced world",
  // Greeting / filler openers
  "hey guys",
  "what's up everyone",
  "without further ado",
  // AI tool markers (safety net for LLM-assisted drafts)
  "oaicite",
  "contentreference",
  "turn0search0",
  // AI knowledge-cutoff disclaimers
  "as of my last update",
  "i cannot browse",
  // Template blanks
  "[your name]",
  "[insert hook]",
  "[brand]",
  // AI wrappers
  "certainly!",
  "sure, here is",
  "i hope this helps",
];

/**
 * Terms with a normal technical meaning in this repo's subject matter. Article
 * B8 skips them as blockers; W8 catches the clichéd phrases they appear in
 * (`harness the power`, `rich ecosystem`, `evolving landscape`, and so on).
 * Voiceover keeps the full list: a spoken script has no product-name excuse.
 */
export const ARTICLE_CONTEXTUAL_TERMS = new Set([
  "harness",
  "ecosystem",
  "landscape",
  "journey",
  "fundamentally",
]);

/** Em/en/double dash. Voice rules treat this as a blocker; articles use density. */
export const DASH_PATTERN = /\u2014|\u2013|--/;

/** Maximum decorative em dashes per 1,000 prose words in an article. */
export const EM_DASH_LIMIT = 3;

// ─── Chatbot residue (MRL-1 B9) ───

const CHATBOT_PATTERNS = [
  { label: "Let's dive in", pattern: /\blet['’]s dive in\b/i },
  { label: "Let's explore", pattern: /\blet['’]s explore\b/i },
  { label: "Let's break it down", pattern: /\blet['’]s break (?:it|this) down\b/i },
  { label: "Great question", pattern: /\bgreat question\b/i },
  { label: "You're absolutely right", pattern: /\byou['’]re absolutely right\b/i },
  { label: "As an AI", pattern: /\bas an ai\b/i },
  { label: "As a language model", pattern: /\bas a language model\b/i },
  { label: "I cannot browse", pattern: /\bi cannot browse\b/i },
  { label: "Knowledge-cutoff disclaimer", pattern: /\bas of my last (?:update|knowledge)\b/i },
  { label: "I hope this helps", pattern: /\bi hope this helps\b/i },
  { label: "In this article, we will", pattern: /\bin this (?:article|piece),? (?:we|i) will\b/i },
  { label: "Needless to say", pattern: /\bneedless to say\b/i },
  { label: "It's worth noting that", pattern: /\bit['’]s worth noting that\b/i },
  { label: "Honestly?", pattern: /\bhonestly\s*\?/i },
  { label: "To be honest", pattern: /\bto be honest\b/i },
];

// ─── Content-level AI patterns (MRL-1 W8) ───

const CONTENT_PATTERNS = [
  { label: "Pivotal moment", pattern: /\b(?:pivotal|defining|critical|crucial) moment\b/i },
  { label: "Stands as", pattern: /\bstands? as (?:a|an|the)\b/i },
  { label: "Serves as", pattern: /\bserves? as (?:a|an|the)\b/i },
  { label: "Testament to", pattern: /\bis a testament to\b/i },
  {
    label: "Significance verb",
    pattern: /\b(?:underscores?|showcases?|epitomizes?|symbolizes?)\b/i,
  },
  {
    label: "Shallow -ing analysis chain",
    pattern:
      /\b(?:symbolizing|reflecting|showcasing)\b[\s\S]{0,100}?\b(?:symbolizing|reflecting|showcasing)\b/i,
  },
  {
    label: "Highlights the importance",
    pattern:
      /\b(?:highlights?|reflects?) the (?:importance|significance|shift|rise|power|promise)\b/i,
  },
  { label: "Not only ... but also", pattern: /\bnot only\b[\s\S]{0,120}?\bbut also\b/i },
  {
    label: "Unnamed expert attribution",
    pattern:
      /\b(?:experts|analysts|industry observers|observers|critics)\s+(?:believe|say|argue|note|suggest|agree)\b/i,
  },
  {
    label: "Future-of framing",
    pattern: /\b(?:the )?(?:future|world|landscape|realm) of\b/i,
  },
  {
    label: "Revolutionary language",
    pattern:
      /\b(?:game[- ]changer|revolutioniz(?:e|es|ing)|unlock(?:s|ed|ing)? the (?:potential|power))\b/i,
  },
  {
    label: "At the forefront",
    pattern: /\b(?:at the forefront of|in an era of|as we (?:move|head) forward)\b/i,
  },
  {
    label: "Summary closer",
    pattern: /\b(?:the bottom line|in conclusion|to sum up|all in all)\b/i,
  },
  { label: "More than just", pattern: /\bmore than just\b/i },
  {
    label: "It's not just ... it's",
    pattern: /\b(?:it['’]s|it is) not (?:about|just)\b[\s\S]{0,80}?\bit['’]s\b/i,
  },
  {
    label: "A [adjective] tapestry/landscape/ecosystem",
    pattern:
      /\b(?:a|an) (?:powerful|rich|vibrant|dynamic|complex|fascinating) (?:tapestry|landscape|ecosystem|journey)\b/i,
  },
  {
    label: "Harness the power",
    pattern:
      /\bharness(?:es|ing)?\s+(?:the\s+)?(?:power|potential|benefits?|data|ai|artificial intelligence|llms?|models?|technology|capabilities)\b/i,
  },
  {
    label: "Rich ecosystem",
    pattern: /\b(?:rich|vibrant|thriving|growing|evolving|entire|whole)\s+ecosystem\b/i,
  },
  {
    label: "Evolving landscape",
    pattern: /\b(?:evolving|changing|shifting|digital|media|business|technological)\s+landscape\b/i,
  },
  {
    label: "Journey cliché",
    pattern:
      /\b(?:embark(?:ing)?\s+on\s+(?:a|the)\s+journey|journey\s+of\s+(?:discovery|transformation|innovation)|on\s+(?:this|the)\s+journey)\b/i,
  },
  {
    label: "Fundamentally changes",
    pattern: /\bfundamentally\s+(?:changes?|transforms?|alters?|reshapes?|redefines?)\b/i,
  },
];

// ─── Helpers ───

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function termPattern(term) {
  const escaped = escapeRegExp(term);
  // Terms that begin or end with punctuation (template blanks, "certainly!")
  // cannot use \b on that side.
  const left = /^[a-z0-9]/i.test(term) ? "\\b" : "";
  const right = /[a-z0-9]$/i.test(term) ? "\\b" : "";
  return new RegExp(`${left}${escaped}${right}`, "i");
}

function matchTerms(text, terms, options = {}) {
  const hits = [];
  const substring = options.substring === true;
  const haystack = substring ? text.toLowerCase() : text;
  for (const term of terms) {
    if (substring) {
      const index = haystack.indexOf(term.toLowerCase());
      if (index !== -1) {
        hits.push({ term, index, evidence: text.slice(index, index + term.length) });
      }
      continue;
    }
    const match = termPattern(term).exec(text);
    if (match) {
      hits.push({ term, index: match.index, evidence: match[0] });
    }
  }
  return hits.sort((a, b) => a.index - b.index);
}

function matchPatterns(text, patterns) {
  const hits = [];
  for (const { label, pattern } of patterns) {
    const match = pattern.exec(text);
    if (match) {
      hits.push({ label, index: match.index, evidence: match[0].replace(/\s+/g, " ").trim() });
    }
  }
  return hits.sort((a, b) => a.index - b.index);
}

/** Remove code and HTML comments; keep quotations. */
function stripCodeAndComments(text) {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]*`/g, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
}

/**
 * Remove material that is quoted or not prose. A direct quote is source
 * material, not the author's voice, so article vocabulary and content checks
 * skip it. Fenced code, inline code, HTML comments, and block quotes go too.
 */
function stripQuoted(text) {
  return (
    stripCodeAndComments(text)
      .replace(/^\s*>.*$/gm, " ")
      // Quotes can wrap across lines; bound the span so an unpaired mark cannot
      // swallow the rest of the article.
      .replace(/"[^"]{0,2000}?"/g, " ")
      .replace(/“[^”]{0,2000}?”/g, " ")
  );
}

/**
 * Remove material that is not prose before measuring em-dash density.
 * Exempt: frontmatter, fenced code, HTML comments, inline code, tables,
 * block quotes, direct quotes, headings, and the Sources section (the guide
 * exempts the `Media — Title` citation form). Voiceover keeps quotations:
 * the speaker still says those words.
 */
export function proseForDensity(text, options = {}) {
  const keepQuotes = options.keepQuotes === true;
  let prose = keepQuotes ? stripCodeAndComments(text) : stripQuoted(text);
  prose = prose.replace(/^---\n[\s\S]*?\n---/, "");
  prose = prose.split(/^#{2,}\s+Sources\b/m)[0];
  const lineFilter = keepQuotes ? /^\s*(?:[|#]|\d+\.\s)/ : /^\s*(?:[|>#]|\d+\.\s)/;
  return prose
    .split("\n")
    .filter((line) => !lineFilter.test(line))
    .filter((line) => !/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line))
    .join("\n");
}

export function emDashDensity(text, options = {}) {
  const prose = proseForDensity(text, options);
  const words = prose.split(/\s+/).filter((word) => /[a-z0-9]/i.test(word)).length;
  // A numeric range (5—10) is a range, not a decorative dash.
  const countable = prose.replace(/(\d)\s*[\u2014\u2013]\s*(\d)/g, "$1-$2");
  // DASH_PATTERN is non-global because .test() consumes it in the voice rules;
  // rebuild a global copy here so every dash is counted, not just the first.
  const count = [...countable.matchAll(new RegExp(DASH_PATTERN.source, "g"))].length;
  return { words, count, per1000: words === 0 ? 0 : (count / words) * 1000 };
}

// ─── Scanner ───

/**
 * Scan one piece of English prose.
 *
 * @param {string} text
 * @param {{ profile?: "article" | "voice" }} [options]
 * @returns {Array<{id: string, severity: "blocker" | "warning", category: string,
 *   message: string, evidence: string, index: number, details?: object}>}
 */
export function scanDeAi(text, options = {}) {
  const profile = options.profile || "article";
  const scanText = profile === "voice" ? stripCodeAndComments(text) : stripQuoted(text);
  // Curly apostrophes are common in model output; they must not evade terms
  // stored with a straight apostrophe.
  const vocabularyText = scanText.replace(/[\u2018\u2019]/g, "'");
  const vocabulary =
    profile === "article"
      ? AI_VOCABULARY.filter((term) => !ARTICLE_CONTEXTUAL_TERMS.has(term))
      : AI_VOCABULARY;
  const findings = [];

  // Voiceover uses the same substring semantics as the pipeline's
  // checkNoAIVocabulary, so a preflight cannot pass a script the gate rejects.
  for (const hit of matchTerms(vocabularyText, vocabulary, { substring: profile === "voice" })) {
    findings.push({
      id: "DEAI_VOCAB",
      severity: "blocker",
      category: "vocabulary",
      message: `AI vocabulary: "${hit.term}". Name the thing or use the plain verb.`,
      evidence: hit.evidence,
      index: hit.index,
    });
  }

  for (const hit of matchPatterns(scanText, CHATBOT_PATTERNS)) {
    findings.push({
      id: "DEAI_CHATBOT",
      severity: "blocker",
      category: "chatbot residue",
      message: `Chatbot residue: ${hit.label}. Delete it and state the point.`,
      evidence: hit.evidence,
      index: hit.index,
    });
  }

  if (profile === "article") {
    for (const hit of matchPatterns(scanText, CONTENT_PATTERNS)) {
      findings.push({
        id: "DEAI_CONTENT_PATTERN",
        severity: "warning",
        category: "content pattern",
        message: `Content-level AI pattern: ${hit.label}. Replace the significance claim with a fact.`,
        evidence: hit.evidence,
        index: hit.index,
      });
    }
  }

  const density = emDashDensity(text, { keepQuotes: profile === "voice" });
  const dashOverLimit = profile !== "voice" && density.per1000 > EM_DASH_LIMIT;
  if (density.count > 0 && (profile === "voice" || dashOverLimit)) {
    findings.push({
      id: "DEAI_EMDASH",
      severity: profile === "voice" ? "blocker" : "warning",
      category: "em dash",
      message:
        profile === "voice"
          ? `Em/en dash or double dash found (${density.count}). Voiceover must use a period or a line break.`
          : `Em-dash density ${density.per1000.toFixed(1)} per 1,000 prose words (${density.count} in ${density.words}). Limit is ${EM_DASH_LIMIT.toFixed(1)}.`,
      evidence: `${density.count} dash(es) / ${density.words} words`,
      index: 0,
      details: density,
    });
  }

  // Residue phrases also live in AI_VOCABULARY for the voice pipeline. Do not
  // report the same span twice when a chatbot pattern already names it.
  const chatbotFindings = findings.filter((finding) => finding.id === "DEAI_CHATBOT");
  const deduped = findings.filter((finding) => {
    if (finding.id !== "DEAI_VOCAB") return true;
    const end = finding.index + finding.evidence.length;
    return !chatbotFindings.some((chatbot) => {
      const chatbotEnd = chatbot.index + chatbot.evidence.length;
      return finding.index < chatbotEnd && chatbot.index < end;
    });
  });

  return deduped.sort((a, b) => a.index - b.index || a.id.localeCompare(b.id));
}

export function hasBlocker(findings) {
  return findings.some((finding) => finding.severity === "blocker");
}
