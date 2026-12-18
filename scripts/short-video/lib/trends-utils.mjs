/**
 * Trend discovery utilities for China AI news monitoring.
 *
 * Pure functions — no network IO, no side effects.
 * Used by search-sources.mjs and testable in isolation.
 */

import { canonicalizeUrl } from "./url-normalizer.mjs";
import { loadCompanyRelations } from "./company-relations.mjs";

// ─── China AI filter keywords ───

// English/full Chinese aliases for these companies live in
// data/company-relations.json (the caption SSOT); derive them so a naming
// change there reaches trend filtering too.
const ROBOTICS_SSOT_ENTITIES = new Set(["unitree", "ubtech", "agibot", "fourier"]);

function ssotRoboticsAliases() {
  return loadCompanyRelations()
    .entities.filter((entity) => ROBOTICS_SSOT_ENTITIES.has(entity.entity))
    .flatMap((entity) => entity.aliases ?? []);
}

const CHINA_AI_KEYWORDS = [
  // English
  "ai",
  "artificial intelligence",
  "china ai",
  "deepseek",
  "bytedance",
  "baidu",
  "alibaba",
  "tencent",
  "huawei",
  "chip",
  "semiconductor",
  "qwen",
  "ernie",
  "kimi",
  "zhipu",
  "moonshot",
  // Chinese
  "ai",
  "人工智能",
  "大模型",
  "deepseek",
  "深度求索",
  "字节跳动",
  "百度",
  "阿里",
  "腾讯",
  "华为",
  "芯片",
  "算力",
  "智谱",
  "月之暗面",
  "kimi",
  "通义千问",
  "文心一言",
  // Self-media common expressions (TE-T1)
  "蒸馏",
  "微调",
  "推理",
  "训练",
  "开源模型",
  "智能体",
  "agent",
  "rag",
  "多模态",
  // #51 V1a: People names (Chinese)
  "梁文锋",
  "戴文渊",
  "王小川",
  "李彦宏",
  "刘庆峰",
  "朱啸虎",
  "沈向洋",
  "周杰",
  "杨植麟",
  "闫俊杰",
  // #51 V1a: People names (English)
  "Liang Wenfeng",
  "Dai Wenyuan",
  "Wang Xiaochuan",
  "Robin Li",
  "Yan Junjie",
  // #51 V1a: Company aliases (Chinese)
  "幻方",
  "百川智能",
  "零一万物",
  "商汤",
  "旷视",
  "地平线",
  "寒武纪",
  "燧原",
  "壁仞",
  "天数智芯",
  "摩尔线程",
  "芯擎",
  "思谋",
  "第四范式",
  "云从",
  "依图",
  "出门问问",
  // #51 V1a: Company aliases (English)
  "High-Flyer",
  "MiniMax",
  "Baichuan AI",
  "01.AI",
  "SenseTime",
  "Megvii",
  "Horizon Robotics",
  "Cambricon",
  "Enflame",
  "Biren",
  "Moore Threads",
  // 2026-11-16: China robotics companies. A demo headline ("Unitree H2
  // backflip") often carries no "AI" token, and a token embedded in Chinese
  // text ("对AI的") is missed by the old whole-word matcher. These are the most
  // video-ready topics in the pool. Company names keep recall up without a
  // bare "robot" / "机器人" keyword, which would also pull in non-China
  // robotics stories. The English/full Chinese aliases for Unitree, UBTECH,
  // AgiBot and Fourier are derived from company-relations.json; the short
  // forms and companies the SSOT lacks stay inline. This is a recall aid, not
  // an exhaustive registry. See trend-selection-dedup-scoring.md §4.
  "宇树",
  "智元",
  "傅利叶",
  "银河通用",
  "Galbot",
  "云深处",
  "Deep Robotics",
  "星动纪元",
  "Robot Era",
  "众擎",
  "EngineAI",
  "逐际动力",
  "LimX Dynamics",
  "松延动力",
  "达闼",
  "CloudMinds",
  ...ssotRoboticsAliases(),
  // 2026-12-01: TensorWorld / Wuyuan / TensorOrbit. The release headline
  // often names the product without an "AI" token; company/product names keep
  // the story in the China pool without accepting generic "world model" noise.
  "物原",
  "物原科技",
  "TensorWorld",
  "TensorOrbit",
  // #51 V1a: Product/Model names
  "豆包",
  "元宝",
  "文心",
  "通义",
  "混元",
  "盘古",
  "星火",
  "天工",
  "ChatGLM",
  "GLM-4",
  "Doubao",
  "Ernie Bot",
  "Hunyuan",
  "Spark Desk",
  // #51 V1a: Policy/Concept terms
  "国产替代",
  "信创",
  "新质生产力",
  "东数西算",
  "具身智能",
  "智算中心",
  "算力基础设施",
];

// "China AI" is a conjunction, not a single keyword. The old filter put
// generic AI terms ("ai", "大模型", "芯片", "agent") in the same list as China
// company names and then accepted any single hit, so a US company with "AI"
// in its headline passed. Keep the China signal separate: an article must
// match at least one China entity/geography token AND one AI token.
const CHINA_GEO_KEYWORDS = [
  "china",
  "中国",
  "国产",
  "北京",
  "上海",
  "深圳",
  "杭州",
  "广州",
  "海淀",
  "中关村",
  "清华",
  "北大",
  "粤港澳",
  "长三角",
  "香港",
  "beijing",
  "shanghai",
  "shenzhen",
  "hangzhou",
  "guangzhou",
  "haidian",
  "zhongguancun",
  "tsinghua",
  "chinese ai",
  "chinese startup",
  "chinese company",
  "chinese lab",
  "chinese team",
  "chinese model",
  "chinese firm",
];

const GENERIC_AI_KEYWORDS = new Set([
  "ai",
  "artificial intelligence",
  "人工智能",
  "大模型",
  "chip",
  "semiconductor",
  "芯片",
  "算力",
  "蒸馏",
  "微调",
  "推理",
  "训练",
  "开源模型",
  "智能体",
  "agent",
  "rag",
  "多模态",
  "具身智能",
  "智算中心",
  "算力基础设施",
]);

// The generic terms above must also live in CHINA_AI_KEYWORDS: that table stays
// the owner, this set only marks which of its entries are generic. Drift here
// would silently make a generic AI word count as a China signal, so fail loudly
// at load instead.
for (const kw of GENERIC_AI_KEYWORDS) {
  if (!CHINA_AI_KEYWORDS.includes(kw)) {
    throw new Error(`GENERIC_AI_KEYWORDS entry missing from CHINA_AI_KEYWORDS: ${kw}`);
  }
}

const CHINA_SIGNAL_KEYWORDS = [
  ...CHINA_AI_KEYWORDS.filter((kw) => !GENERIC_AI_KEYWORDS.has(kw.toLowerCase())),
  ...CHINA_GEO_KEYWORDS,
];

// ─── Classification keyword tables ───

const CATEGORY_PRIORITY = ["breaking", "data", "fermenting", "explainer"];

const CLASSIFY_KEYWORDS = {
  breaking: {
    zh: ["突发", "刚刚", "最新", "快讯", "泄露", "暂停", "宣布", "breaking"],
    en: ["breaking", "just in", "leaked", "paused", "announces", "reveals", "just announced"],
  },
  data: {
    zh: ["报告", "数据", "亿", "%", "增长", "下降", "融资", "估值", "$"],
    en: [
      "report",
      "data",
      "billion",
      "million",
      "%",
      "growth",
      "decline",
      "funding",
      "valuation",
      "$",
    ],
  },
  fermenting: {
    zh: ["解读", "分析", "深度", "背后", "评论", "发酵"],
    en: ["analysis", "deep dive", "breakdown", "explainer", "behind", "commentary"],
  },
  explainer: {
    zh: ["科普", "入门", "指南", "教程", "什么是"],
    en: ["how to", "guide", "tutorial", "what is", "101"],
  },
};

// ─── Functions ───

/**
 * Check if a title contains a keyword.
 * - Multi-word keywords: substring match
 * - Single English words: whole-word match at ASCII word boundaries, so "AI"
 *   matches "对AI的" but not "training" or "OpenAI"
 * - Chinese keywords: substring match
 */
function titleMatchesKeyword(title, kw) {
  const lowerKw = kw.toLowerCase();
  // Multi-word keyword (e.g., "china ai", "artificial intelligence")
  if (kw.includes(" ")) {
    return title.includes(lowerKw);
  }
  // Single ASCII word — split on any non-alphanumeric boundary, so CJK text
  // separates the word without a space
  if (/^[a-z0-9]+$/i.test(kw)) {
    const words = title.split(/[^a-z0-9]+/);
    return words.includes(lowerKw);
  }
  // Chinese or mixed — substring match
  return title.includes(lowerKw);
}

/**
 * Keep entries whose publication date falls within a source-local freshness window.
 * Sources without a tracking window retain their current behavior unchanged.
 */
export function filterRecentTrackedArticles(articles, tracking, now = new Date()) {
  const windowDays = tracking?.freshnessWindowDays;
  if (!Number.isFinite(windowDays) || windowDays <= 0) return articles;
  const cutoff = now.getTime() - windowDays * 24 * 60 * 60 * 1000;
  return articles.filter((article) => {
    const publishedAt = new Date(article.publishedAt).getTime();
    return Number.isFinite(publishedAt) && publishedAt >= cutoff;
  });
}

// Reading the body made publisher boilerplate part of the signal: a WeChat
// account's dateline ("北京") and self-promotion ("量子位 | 公众号 QbitAI")
// can satisfy the China check for a recruiting post. Drop the obvious
// non-news titles before either signal is read.
const NON_GENERIC_AI_KEYWORDS = CHINA_AI_KEYWORDS.filter(
  (kw) => !GENERIC_AI_KEYWORDS.has(kw.toLowerCase()),
);

const NON_NEWS_TITLE_PATTERNS = [
  // Publisher self-promotion only: a generic "招聘工程师" headline can be a
  // real industry hiring story ("字节跳动为AI实验室招聘工程师"), so the media
  // brand has to lead the title for the recruiting pattern to fire.
  /^(量子位|机器之心|新智元|极客公园|智东西|36氪|QbitAI|AI科技评论)[^。！!]{0,12}(招聘|诚聘|招人|招募)(编辑|作者|记者|运营|工程师|实习生)?[！!。]?$/,
  /加入我们|简历投递|欢迎投递/,
  /^(直播预告|活动预告|活动报名|嘉宾阵容|活动议程|议程速览)/,
];

function isNonNewsTitle(title = "") {
  return NON_NEWS_TITLE_PATTERNS.some((re) => re.test(title.trim()));
}

/**
 * Filter articles to only those related to China AI: a China signal AND an AI
 * signal. Signals are read from title, snippet, summary and description, so a
 * caller passing title-only articles gets stricter results than one passing
 * body-bearing ones. Entity names count for the AI leg only when they appear in
 * the title; generic AI words count anywhere.
 *
 * @param {Array} articles - Array of { title, source, url, snippet?, summary?, description? }
 * @returns {Array} Filtered articles
 */
export function filterChinaAI(articles) {
  return articles.filter((article) => {
    if (isNonNewsTitle(article.title)) return false;
    // Read the title plus any snippet the source returned. A title-only check
    // drops Chinese stories whose headline names the product but not "AI",
    // and lets foreign AI companies through on the single "AI" token.
    const title = (article.title || "").toLowerCase();
    const text = [article.title, article.snippet, article.summary, article.description]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    const hasChina = CHINA_SIGNAL_KEYWORDS.some((kw) => titleMatchesKeyword(text, kw));
    // Entity tokens ("deepseek", "qwen", ...) sit in both lists, so a passing
    // body mention could satisfy the China and AI legs at once ("OpenAI's new
    // model ... outperforming China's DeepSeek"). Generic AI words count
    // anywhere; entity names only count in the title, where the story is
    // actually about them.
    const hasGenericAI = [...GENERIC_AI_KEYWORDS].some((kw) => titleMatchesKeyword(text, kw));
    const hasEntityAI = NON_GENERIC_AI_KEYWORDS.some((kw) => titleMatchesKeyword(title, kw));
    if (!hasChina || !(hasGenericAI || hasEntityAI)) return false;
    // #1683: a passing keyword is not enough — the story has to be ABOUT the
    // Chinese thing. "American fund backs European startup using DeepSeek"
    // carries a China token while its subject is foreign. Unknown subjects stay
    // in (fail-open): the cost of a stray topic is a bad pitch, the cost of a
    // dropped one is a lost story.
    return classifySubjectCountry(article) !== "foreign";
  });
}

// ─── #1683: subject country ───

/**
 * Model/product names are objects, not actors. "using DeepSeek" describes a
 * tool; a model-only China signal never makes the story Chinese, while a
 * company/geography/person at the head of the title does.
 */
const CN_MODEL_SUBJECT_KEYWORDS = [
  "deepseek",
  "深度求索",
  "qwen",
  "通义千问",
  "通义",
  "ernie",
  "文心一言",
  "文心",
  "kimi",
  "豆包",
  "doubao",
  "元宝",
  "混元",
  "hunyuan",
  "glm-4",
  "chatglm",
  "盘古",
  "星火",
  "天工",
  "ernie bot",
  "spark desk",
];

/** Chinese actors: companies, people, geography and policy terms. */
const CN_ACTOR_KEYWORDS = CHINA_SIGNAL_KEYWORDS.filter(
  (kw) => !CN_MODEL_SUBJECT_KEYWORDS.includes(kw.toLowerCase()),
);

const FOREIGN_GEO =
  "(?:u\\.s\\.?|us|american|european|eu|japanese|korean|indian|british|uk|german|french|israeli|saudi|emirati|canadian|australian)";

// Actors that can own a story about USING or FUNDING a Chinese model.
// nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp
const FOREIGN_MARKET_ACTOR_RE = new RegExp(
  `^(?:the\\s+)?${FOREIGN_GEO}\\s+(?:[a-z0-9&.'-]+\\s+){0,2}(?:fund|investor|investors|vc|firm|company|startup|bank|media|newspaper|magazine|analyst|analysts|researchers?|developers?|customers?|users?)\\b`,
  "i",
);

const FOREIGN_COMPANY_RE =
  /^(?:the\s+)?(?:openai|google|alphabet|meta|facebook|microsoft|nvidia|apple|amazon|anthropic|mistral|xai|samsung|tesla|intel|amd|qualcomm|softbank|a16z|sequoia|y combinator|ibm|oracle|salesforce|adobe|deepmind|stability ai|midjourney)\b/i;

// Regulators/courts make the Chinese model the story ("European regulator
// clears DeepSeek"), so they never condemn it.
// nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp
const FOREIGN_AUTHORITY_RE = new RegExp(
  `^(?:the\\s+)?(?:${FOREIGN_GEO}\\s+)?(?:regulator|regulators|government|ministry|court|parliament|commission|senate|congress|lawmakers?|white house|commerce department|department of justice|doj|antitrust)\\b`,
  "i",
);

// Chinese headlines put the actor first without a space: 美国基金投资了…
const CN_FOREIGN_ACTOR_RE =
  /^(?:美国|欧洲|欧盟|日本|韩国|印度|英国|德国|法国|以色列|沙特|阿联酋|加拿大|澳大利亚)[^，。！？]{0,6}(?:基金|风投|投资者|公司|机构|媒体|分析师|研究员|开发者|用户)/;

// Same carve-out in Chinese: 监管机构 contains 机构, so the actor regex above
// would otherwise condemn "美国监管机构调查DeepSeek" — the exact story the
// English authority list exists to keep.
const CN_FOREIGN_AUTHORITY_RE =
  /^(?:美国|欧洲|欧盟|日本|韩国|印度|英国|德国|法国|以色列|沙特|阿联酋|加拿大|澳大利亚)[^，。！？]{0,6}(?:监管机构|监管|法院|政府|议会|委员会|反垄断|国会|参议院|众议院|白宫|司法部)/;

/** Title subject = the first clause, where the actor sits. */
function subjectHead(text, maxLength = 60) {
  const raw = String(text || "")
    .trim()
    .replace(/^[「『“"'(（[]+/, "")
    // Time/filler openers are not the subject: "刚刚，Meta 爆改…" is a Meta story.
    .replace(/^(?:刚刚|最新|突发|独家|重磅|快讯|今天|今日)[，,：:！!\s]+/, "");
  const clause = raw.split(/[：:｜|—–,，。！？!?;；]/)[0] || raw;
  return clause.slice(0, maxLength).trim();
}

/**
 * Candidate subject spans, in reading order. Chinese feeds format headlines as
 * 媒体名：标题; the publisher before the colon is not the actor, so the clause
 * after the colon is tried when the first one names nobody.
 */
function subjectCandidates(text) {
  const raw = String(text || "").trim();
  const head = subjectHead(raw);
  const colon = raw.search(/[：:]/);
  if (colon < 0) return [head];
  const tail = subjectHead(raw.slice(colon + 1));
  return tail && tail !== head ? [head, tail] : [head];
}

/**
 * Keyword containment, delegating to the module's single matcher: English
 * keywords match on word boundaries (an "ai" hit inside "said" would otherwise
 * look like a subject), Chinese on substring. Reusing titleMatchesKeyword keeps
 * the gate from growing a second, drifting copy of that rule.
 */
function hasKeyword(text, keywords) {
  return keywords.some((keyword) => titleMatchesKeyword(text, keyword));
}

/**
 * Decide whether a story's subject is Chinese, foreign or neither (#1683).
 *
 * Reads the title's actor first; the first body sentence may only CONFIRM a
 * Chinese subject — a foreign actor there never removes the article, because a
 * body first sentence routinely opens with the publisher or a source
 * ("OpenAI said ... Chinese researchers built it").
 *
 * @param {Object} article - { title, snippet?, summary?, description? }
 * @returns {"cn" | "foreign" | "unknown"}
 */
export function classifySubjectCountry(article = {}) {
  const title = String(article.title || "");
  const titleLower = title.toLowerCase();
  // Any Chinese actor in the headline outranks a foreign lead-in: Chinese
  // headlines often open with a hook clause ("物理智能进入Scaling时间！物原科技…")
  // and put the actor after it. The foreign verdict therefore stays narrow:
  // the headline must LEAD with the foreign actor and name no Chinese actor.
  if (hasKeyword(titleLower, CN_ACTOR_KEYWORDS)) return "cn";

  const head = subjectHead(title);
  const headIsModel = hasKeyword(head.toLowerCase(), CN_MODEL_SUBJECT_KEYWORDS);

  // Publisher prefixes (媒体名：标题) are not the subject — but only fall back to
  // the post-colon clause when the first clause names nobody. A model-led
  // headline ("DeepSeek开源周：美国用户暴涨") must stay cn, not be condemned by
  // the foreign actor named after the colon.
  const candidates = headIsModel ? [head] : subjectCandidates(title);
  for (const candidate of candidates) {
    if (CN_FOREIGN_AUTHORITY_RE.test(candidate) || FOREIGN_AUTHORITY_RE.test(candidate)) {
      return "unknown";
    }
    if (CN_FOREIGN_ACTOR_RE.test(candidate)) return "foreign";
    if (FOREIGN_COMPANY_RE.test(candidate) || FOREIGN_MARKET_ACTOR_RE.test(candidate)) {
      return "foreign";
    }
  }
  if (headIsModel) return "cn";

  const body = [article.snippet, article.summary, article.description].filter(Boolean).join(" ");
  const firstSentence = subjectHead((body.split(/[。！？!?]/)[0] || "").split(/\.\s/)[0], 80);
  if (hasKeyword(firstSentence.toLowerCase(), CN_ACTOR_KEYWORDS)) return "cn";
  return "unknown";
}

/**
 * Classify a topic title into one of 4 categories.
 * Priority: breaking > data > fermenting > explainer.
 * Defaults to "fermenting" if no keywords match.
 *
 * @param {string} title - Article title
 * @returns {"breaking" | "data" | "fermenting" | "explainer"}
 */
export function classifyTopic(title) {
  const lower = title.toLowerCase();

  for (const category of CATEGORY_PRIORITY) {
    const { zh, en } = CLASSIFY_KEYWORDS[category];
    const allKeywords = [...zh, ...en];
    if (allKeywords.some((kw) => lower.includes(kw.toLowerCase()))) {
      return category;
    }
  }

  // T10: default to fermenting
  return "fermenting";
}

/**
 * Normalize a numeric token so "$1.4B" and "1.4 billion" compare alike.
 *
 * #1355: the previous rule replaced the WHOLE token with "NUM" whenever it
 * contained a digit. A spaceless Chinese headline is one token, so
 * 「中国拟新增23项AI技术出口管制」和「英伟达第三季度营收570亿美元」both collapsed
 * to the literal {"NUM"} — identical token sets, so two unrelated stories
 * merged (and, because containment is 1.0 for a one-token set, they also
 * swallowed every other digit-bearing headline in the run).
 *
 * Now only a token that *is* a number (with an optional unit suffix) becomes
 * "NUM"; a token that merely contains digits keeps its words and normalizes
 * the digits in place.
 */
function normalizeNumericToken(token) {
  if (/^[0-9][0-9.,]*[a-z%]*$/.test(token)) return "NUM";
  return /[0-9]/.test(token) ? token.replace(/[0-9]+(?:\.[0-9]+)?/g, "NUM") : token;
}

/**
 * Tokenize a title into a set of normalized tokens.
 * Numbers are normalized to "NUM" so "$1.4B" and "1.4 billion" tokenize identically.
 */
function tokenize(s) {
  return new Set(
    s
      .toLowerCase()
      .replace(/[^\w\s\u4e00-\u9fff]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length > 0)
      .map(normalizeNumericToken),
  );
}

/**
 * Calculate Jaccard similarity between two title strings.
 * Numbers are normalized to "NUM" so "$1.4B" ≈ "1.4 billion".
 *
 * @param {string} a - First title
 * @param {string} b - Second title
 * @returns {number} Similarity score [0, 1]
 */
function jaccardSimilarity(a, b) {
  const setA = tokenize(a);
  const setB = tokenize(b);

  let intersection = 0;
  for (const w of setA) {
    if (setB.has(w)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * A one-token title shorter than this is an entity label ("deepseek",
 * "openai"), not a topic statement.
 */
const MIN_SINGLE_TOKEN_CHARS = 10;

/**
 * Whether containment may judge a pair at all.
 *
 * #1355: containment divides by the *shorter* set, so a one-token title scores
 * 1.0 against every title that contains the word — "DeepSeek" swallowed
 * "DeepSeek V5 或将成为首个完全基于国产芯片预训练的顶级大模型". A short single
 * token is an entity name and is only ever merged on exact/Jaccard equality;
 * a long single token is a spaceless Chinese sentence (tokenize() cannot split
 * it) and carries enough information to stay comparable.
 */
function isContainmentComparable(tokenSet) {
  if (tokenSet.size >= 2) return true;
  const [only] = tokenSet;
  // A title that is nothing but a normalized number is not an entity label;
  // this keeps the documented "$1.4B" ≈ "1.4 billion" equivalence.
  if (only === "NUM") return true;
  return typeof only === "string" && only.length >= MIN_SINGLE_TOKEN_CHARS;
}

/**
 * Calculate containment coefficient: what fraction of the shorter
 * title's tokens appear in the longer title.
 * If the shorter title is a subset of the longer, returns 1.0.
 */
function containment(a, b) {
  const setA = tokenize(a);
  const setB = tokenize(b);
  const [shorter, longer] = setA.size <= setB.size ? [setA, setB] : [setB, setA];
  if (shorter.size === 0) return 0;
  if (!isContainmentComparable(shorter)) return 0;
  let intersection = 0;
  for (const w of shorter) {
    if (longer.has(w)) intersection++;
  }
  return intersection / shorter.size;
}

/**
 * Record one contributing article on the topic's refs.
 *
 * A ref is keyed by (url, source): the same page reported by two sources keeps
 * two refs, so `sources` still lists both and `sourceStats` does not go down.
 * When the same page arrives twice with different titles (feed re-titles, CDP
 * markup vs API text), the ref keeps the longer title — that is the title the
 * topic may adopt, so the pairing must not be dropped on the floor.
 *
 * @param {Object} topic - topic whose refs are extended
 * @param {{title: string, url: string, source: string}} article
 */
function recordRef(topic, article) {
  const existingRef = topic.refs.find(
    (ref) => ref.url === article.url && ref.source === article.source,
  );
  if (existingRef) {
    if (article.title.length > existingRef.title.length) {
      existingRef.title = article.title;
    }
    return;
  }
  topic.refs.push({ title: article.title, url: article.url, source: article.source });
}

/**
 * Re-derive `sources` and `urls` from `refs` so the flat arrays always agree
 * with the per-article pairs.
 *
 * `urls[0]` is the url the surviving title came from: readers of the brief use
 * it as the citation for that title, and before #1355 it was whichever article
 * arrived first, which is how a topic ended up citing an unrelated page.
 * `urls` stays de-duplicated even when two sources contribute the same page.
 *
 * @param {Object} topic - mutated in place
 */
function syncTopicMembership(topic) {
  const titled = topic.refs.filter((ref) => ref.title === topic.title);
  const rest = topic.refs.filter((ref) => ref.title !== topic.title);
  topic.urls = [...new Set([...titled, ...rest].map((ref) => ref.url))];
  topic.sources = [...new Set(topic.refs.map((ref) => ref.source))];
}

/**
 * Deduplicate articles by title similarity.
 * Articles with >= 80% Jaccard similarity are merged, and so are articles whose
 * shorter title is fully contained in the longer one (see `containment`).
 * Merged topics keep the longest title, and keep every contributing article as
 * a `{ title, url, source }` ref so the title↔url pairing survives the merge
 * (#1355). `sources` / `urls` are derived from `refs`, with `urls[0]` pointing
 * at the article the surviving title came from.
 *
 * @param {Array} articles - Array of { title, source, url, summary?, snippet? }
 * @returns {Array} Deduplicated articles with { title, sources[], urls[], refs[], summary? };
 *   `summary` is absent when no contributing article carried an excerpt
 */
export function deduplicateTopics(articles) {
  const JACCARD_THRESHOLD = 0.8;
  const CONTAINMENT_THRESHOLD = 0.9;
  const result = [];

  for (const article of articles) {
    let merged = false;
    for (const existing of result) {
      const sim = jaccardSimilarity(article.title, existing.title);
      const cont = containment(article.title, existing.title);
      if (sim >= JACCARD_THRESHOLD || cont >= CONTAINMENT_THRESHOLD) {
        // Merge into existing: record the article's own title/url/source pair
        // before the topic title can be replaced by a longer one.
        recordRef(existing, article);
        // Keep longer title
        if (article.title.length > existing.title.length) {
          existing.title = article.title;
        }
        // A topic may be assembled from a title-only source first and a
        // body-bearing source second. Keep the longest excerpt so the brief
        // and the next-stage scorer see what the article actually says.
        const incomingSummary = article.summary || article.snippet || "";
        if (incomingSummary.length > (existing.summary || "").length) {
          existing.summary = incomingSummary;
        }
        syncTopicMembership(existing);
        merged = true;
        break;
      }
    }
    if (!merged) {
      const refs = [{ title: article.title, url: article.url, source: article.source }];
      const summary = article.summary || article.snippet || "";
      result.push({
        title: article.title,
        sources: [article.source],
        urls: [article.url],
        refs,
        category: article.category,
        ...(summary ? { summary } : {}),
      });
    }
  }

  return result;
}

/**
 * Build the final output JSON structure.
 *
 * @param {Array} articles - Array of { title, source, url, category, summary?, snippet? }
 * @param {Object} [opts]
 * @param {{fetchedCount: number, afterChinaFilterCount: number, afterDedupCount: number}} [opts.funnel]
 *   #1663: the run's fetch → China-filter → dedup counts. `sourceStats` only
 *   describes the final topics, so without this a zero-topic run is
 *   indistinguishable from a run that never fetched anything.
 * @param {{sources: Array, warnings: string[]}} [opts.feedArchive]
 *   #1682: per-source incremental-archive outcome. A source whose archive was
 *   missing/corrupt still ran (fail-open), but the reader needs to know the
 *   replay buffer was absent, not that the feed itself was healthy.
 * @returns {Object} { scrapedAt, totalTopics, funnel?, feedArchive?, sourceStats, topics: { breaking, fermenting, data, explainer } }
 */
/**
 * Neutralize third-party body text before it reaches the topic JSON the content
 * agent reads. Entity decoding can leave literal markup ("<script>") and
 * markdown/link syntax survives decoding, so both are stripped here rather than
 * trusted downstream.
 *
 * @param {string} text
 * @returns {string}
 */
function sanitizeExcerpt(text) {
  return text
    .replace(/<[^>]*>/g, " ")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildOutputJson(articles, opts = {}) {
  const sourceStats = {};
  const topics = {
    breaking: [],
    fermenting: [],
    data: [],
    explainer: [],
  };

  for (const article of articles) {
    // Count sources (handle both singular source and plural sources array)
    const sources = article.sources || [article.source].filter(Boolean);
    for (const src of sources) {
      if (sourceStats[src] === undefined) {
        sourceStats[src] = 0;
      }
      sourceStats[src]++;
    }

    // Group by category (re-classify if missing)
    const category = article.category || classifyTopic(article.title);
    if (topics[category]) {
      const topicEntry = {
        title: article.title,
        sources: article.sources || [article.source],
        urls: article.urls || [article.url],
        // #1355: the merge keeps every contributing article's own title next to
        // its url, so a reader (or the brief) can tell which page said what
        // instead of trusting `urls[0]`. `urls[0]` is the url whose title won.
        refs:
          article.refs ||
          [{ title: article.title, url: article.url, source: article.source }].filter(
            (ref) => ref.url,
          ),
        keywords: extractKeywords(article.title),
        // Bounded excerpt for the next-stage brief; WeChat bodies can be
        // thousands of characters and the topic JSON is read on every run.
        summary: sanitizeExcerpt((article.summary || article.snippet || "").substring(0, 500)),
      };

      // T03 (#55): Extract imageUrl from article for cross-stage image caching.
      // NOTE: the asset sourcer's Phase 0 read of these cached URLs via
      // loadCachedImages() was retired by #356 (unowned fallback pool) — this
      // entry shape is retained but has no production caller from the sourcer.
      if (article.imageUrl) {
        topicEntry.images = [
          {
            url: article.imageUrl,
            sourceArticle: article.url || (article.urls && article.urls[0]) || null,
          },
        ];
      }

      // SVE (#114): Extract videoUrls from article for cross-stage video caching
      if (Array.isArray(article.videoUrls) && article.videoUrls.length > 0) {
        topicEntry.videos = article.videoUrls.map((url) => ({
          url,
          sourceArticle: article.url || (article.urls && article.urls[0]) || null,
        }));
      }

      // SVE (#114): Extract metadata (og:image, og:title, published_time) for
      // cross-stage enrichment
      if (article.metadata) {
        topicEntry.metadata = { ...article.metadata };
      }

      // #1683: the selection agent reviews the subject call instead of
      // re-deriving it from the headline. Always derived here — filterChinaAI
      // runs classifySubjectCountry but stays side-effect free, so no earlier
      // stage stamps the field.
      topicEntry.subjectCountry = classifySubjectCountry(article);

      topics[category].push(topicEntry);
    }
  }

  return {
    scrapedAt: new Date().toISOString(),
    totalTopics: articles.length,
    ...(opts?.funnel ? { funnel: opts.funnel } : {}),
    ...(opts?.feedArchive ? { feedArchive: opts.feedArchive } : {}),
    sourceStats,
    topics,
  };
}

/**
 * Extract China AI keywords from a title for the "keywords" field.
 *
 * Substring matching is intentional here: model names carry version suffixes
 * ("Qwen3", "DeepSeekV3", "KimiK2") and plurals ("agents"), and the filter's
 * stricter boundary matcher would drop them. The filter uses boundaries to
 * avoid "ai" matching "training"; keyword tagging keeps the broader recall.
 *
 * @param {string} title
 * @returns {string[]} Array of matched keywords
 */
function extractKeywords(title) {
  const lower = title.toLowerCase();
  const matched = [];
  for (const kw of CHINA_AI_KEYWORDS) {
    if (lower.includes(kw.toLowerCase()) && !matched.includes(kw)) {
      matched.push(kw);
    }
  }
  return matched;
}

// ─── TE-T1: cleanTitle ───

/**
 * Emoji regex — covers main Unicode emoji ranges.
 * Includes: emoticons, symbols & pictographs, transport & map, flags, etc.
 */
const EMOJI_REGEX =
  /[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{FE00}-\u{FE0F}\u{1F1E6}-\u{1F1FF}\u{1F200}-\u{1F251}]/gu;

/**
 * Clean a title from self-media platforms.
 *
 * - Removes emoji
 * - Removes #hashtag# format (XHS style)
 * - Removes 【】brackets and their content (Bilibili style)
 * - Collapses multiple spaces into one
 * - Trims leading/trailing whitespace
 * - Truncates to 200 characters
 * - Returns empty string for null/undefined/empty input
 *
 * @param {string|null|undefined} title - Raw title from social platform
 * @returns {string} Cleaned title
 */
export function cleanTitle(title) {
  if (!title || typeof title !== "string") {
    return "";
  }

  let cleaned = title;

  // Remove emoji
  cleaned = cleaned.replace(EMOJI_REGEX, "");

  // Remove #hashtag# format (XHS style: #topic# pairs)
  // Repeatedly remove paired #...# until no more matches
  let prev;
  do {
    prev = cleaned;
    cleaned = cleaned.replace(/#[^#\s]+#/g, "");
  } while (cleaned !== prev);
  // Remove remaining lone # characters (trailing/leading/orphans)
  cleaned = cleaned.replace(/#/g, "");

  // Remove 【】brackets and their content (Bilibili style)
  cleaned = cleaned.replace(/【[^】]*】/g, "");

  // Collapse multiple spaces into one
  cleaned = cleaned.replace(/\s+/g, " ");

  // Trim leading/trailing whitespace
  cleaned = cleaned.trim();

  // Truncate to 200 characters
  if (cleaned.length > 200) {
    cleaned = cleaned.substring(0, 200);
  }

  return cleaned;
}

// ─── #63: dedupByUrl ───

// WeChat article URLs carry their identity in the query string
// (`/s?__biz=...&mid=...&idx=...&sn=...`). The default canonicalizeUrl strips
// the query, which collapses every WeChat article from every feed onto
// `https://mp.weixin.qq.com/s` — URL dedup then keeps one survivor and drops
// the rest (#1833/#1835: 12 WeChat feeds fetched, 1 ref left). For this host
// only the four identity params are the canonical key, so tracking copies of
// one article still collapse while two different articles stay distinct.
const WECHAT_ARTICLE_HOST = "mp.weixin.qq.com";
const WECHAT_IDENTITY_PARAMS = ["__biz", "mid", "idx", "sn"];

function canonicalDedupUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.hostname.toLowerCase() === WECHAT_ARTICLE_HOST) {
      const identity = new URLSearchParams();
      for (const key of WECHAT_IDENTITY_PARAMS) {
        if (parsed.searchParams.has(key)) identity.set(key, parsed.searchParams.get(key));
      }
      if (identity.toString()) {
        return `https://${WECHAT_ARTICLE_HOST}${parsed.pathname}?${identity.toString()}`;
      }
      // `/s/<token>` short links carry the identity in the path — fall through
      // to the shared canonicalizer (which keeps the path).
    }
  } catch {
    // not an absolute URL — canonicalizeUrl handles the raw value
  }
  return canonicalizeUrl(rawUrl);
}

/**
 * Deduplicate articles by canonical URL.
 *
 * Uses `canonicalizeUrl()` from url-normalizer.mjs (VDL #75) to normalize
 * URLs before comparison. Articles with empty/undefined URLs are kept
 * (not deduped against each other). WeChat article URLs (`mp.weixin.qq.com`)
 * keep their identity query params — without them every article collapses
 * onto `/s` (#1833/#1835).
 *
 * When multiple articles share the same canonical URL, only the first
 * one is kept. The `source` field is NOT merged — URL dedup is exact
 * (same URL = same article); cross-URL semantic dedup is handled by
 * `deduplicateTopics()` downstream.
 *
 * @param {Array<{url?: string}>} articles
 * @returns {Array} Deduplicated array (first occurrence wins)
 */
export function dedupByUrl(articles) {
  const seen = new Set();
  const result = [];

  for (const article of articles) {
    const canonical = canonicalDedupUrl(article.url);

    // Empty canonical URL — keep article, don't add to seen set
    if (!canonical) {
      result.push(article);
      continue;
    }

    if (!seen.has(canonical)) {
      seen.add(canonical);
      result.push(article);
    }
  }

  return result;
}
