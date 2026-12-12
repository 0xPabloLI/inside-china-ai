/**
 * Asset Sourcer — Automated media asset search & download.
 *
 * Standalone tool: node scripts/short-video/lib/asset-sourcer.mjs --content <slug>
 *
 * Searches multiple sources (API + CDP + yt-dlp) for images/videos matching
 * scene-data keywords, scores candidates, downloads top matches, and outputs
 * a JSON report with recommended scene assignments.
 *
 * Candidate shape (#199 2.3): every search layer (registry articleScript CDP
 * extraction, searchApiSource parseResponse, yt-dlp, image engines, caches)
 * emits MediaCandidate-shaped objects. The producer field set is open —
 * layers add their own extras — but these are the fields downstream
 * scoring/download consumes. See @typedef MediaCandidate below.
 *
 * T05: Pre-download filter gate (threshold 20) skips obviously bad candidates
 *     before downloading. Lower than post-download threshold (30) because
 *     pre-download metadata is sparser.
 *
 * T06: Cascade order fix — pre-filter (free) runs before detectFocus (~0.5s)
 *     in analyzeAssets(), so OpenCV doesn't waste time on assets that will be
 *     skipped anyway.
 *
 * Does NOT auto-modify scene-data — the user reviews the report and manually
 * fills the `media` field in scene-data.mjs.
 *
 * @module asset-sourcer
 */

/**
 * The candidate object every search layer emits and the scoring/download
 * pipeline consumes. Producers may add extra fields; these are the ones
 * downstream code reads. Earlier JSDoc that enumerated only a subset of
 * these fields was the drift #199 2.3 called out — prefer referencing this
 * typedef in @returns (e.g. `{MediaCandidate[]}`) over re-listing fields.
 *
 * @typedef {Object} MediaCandidate
 * @property {string} title - candidate title ("" when the source had none)
 * @property {string} url - media or article URL
 * @property {"image"|"video"|"text"} type - text = article reference, not downloadable
 * @property {string} [sourceUrl] - the page the candidate was extracted from
 * @property {string} [snippet] - surrounding text from the source page
 * @property {number} [duration] - seconds (videos)
 * @property {string} [resolution] - e.g. "1920x1080"
 * @property {number} [fileSize] - bytes, when the source reports it
 * @property {number} [width] - pixels (images from metadata/focus; videos once probed in analyzeAssets)
 * @property {number} [height] - pixels (same sources as width)
 * @property {string} [source] - source/engine name that produced the candidate
 * @property {string} [id] - platform video id (yt-dlp results)
 */

import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from "fs";
import { join, dirname, basename, extname, relative, isAbsolute } from "path";
import { tmpdir } from "os";
import { fileURLToPath, pathToFileURL } from "url";
import { execFile, execFileSync } from "child_process";
import { promisify } from "util";
import { ALL_SOURCES, SOURCE_ATTRIBUTIONS, SUPPORTED_YTDLP_PLATFORMS } from "./source-registry.mjs";
import { brollSectionSpec } from "./media-window.mjs";
import { VALID_FITS } from "./media-bg.mjs";
import { allowsContainFit, hasContainBand } from "./text-slots.mjs";
import {
  getCachedResultsOrEmpty,
  getCachedSearchResults,
  getOrSearchResults,
  loadSearchResultsCache,
  saveSearchResultsCache,
} from "./search-results-cache.mjs";
// #1627 T1: phase/source timing only — never changes what is searched or chosen.
import { createSourcingTiming, writeSourcingTiming } from "./sourcing-timing.mjs";
// #1627 T2: bounded concurrency for independent sourcing jobs only.
import {
  createDownloadQueue,
  createKeyedQueue,
  createSemaphore,
  createSerialQueue,
} from "./concurrency.mjs";
import {
  selectTier3Scenes,
  IMAGE_SEARCH_ENGINES,
  BraveQuotaTracker,
  searchCdpSource,
  searchCdpVideoSource,
  normalizeCdpVideoCandidates,
} from "./progressive-search.mjs";
import { downloadCandidate } from "./download-candidate.mjs";
import { RateLimitedSkipError } from "./cdp-client.mjs";
import { buildChartAssets } from "./chart-asset.mjs";
import {
  YIELD_HISTORY_FILE,
  YIELD_REPORT_FILE,
  appendYieldHistory,
  bootstrapYieldHistory,
  buildSourceYieldReport,
  deriveBaselines,
  loadYieldHistory,
  renderSourceYieldSummary,
  selectBaselineWindow,
  strictYieldExitCode,
  writeYieldReport,
} from "./source-yield.mjs";
import {
  YTDLP_BROWSER_UA,
  ytdlpCookieSource,
  ytdlpDomain,
  ytdlpGate,
  ytdlpRecord412,
  ytdlpRecordSuccess,
  matchYtdlp412,
  endYtdlpItem,
  paceYtdlpItem,
  removeYtdlpStaleOutput,
  resolveYtdlpOutputPath,
  resolveYtdlpProxy,
  resolveYtdlpBin,
  ytdlpPacingArgs,
  ytdlpProxyEnv,
} from "./ytdlp-guard.mjs";
// Artifact schema versions (#199 2.5) — bump on breaking shape changes so
// consumers can branch. asset-analysis.json carries its own `version: 1`.
export const ASSET_REPORT_SCHEMA_VERSION = 1;
export const MEDIA_PATCH_SCHEMA_VERSION = 1;

// `yt-dlp` used to disappear into the same empty-array return as "no results".
// A missing binary is an environment failure, not a source verdict; say so
// once per process so a zero-result run is diagnosable.
let warnedMissingYtdlp = false;
function warnMissingYtdlp(error) {
  if (warnedMissingYtdlp) return;
  const missing =
    error?.code === "ENOENT" || /ENOENT|not found/i.test(String(error?.message ?? ""));
  if (!missing) return;
  warnedMissingYtdlp = true;
  console.warn(
    `⚠️  yt-dlp not found (resolved "${resolveYtdlpBin()}"). ` +
      "Set YTDLP_BIN or install yt-dlp; video searches will return 0 until fixed.",
  );
}

// #1627 T2: bounded concurrency for independent sourcing jobs. `1` restores
// the previous serial order; `2` is the measured default (spec `Phase 2`).
export const DEFAULT_SOURCING_CONCURRENCY = 2;

/**
 * Resolve the sourcing concurrency knob.
 *
 * @param {string|number|null|undefined} raw - `SHORT_VIDEO_SOURCING_CONCURRENCY`
 * @param {number} [fallback]
 * @returns {number}
 */
export function resolveSourcingConcurrency(raw, fallback = DEFAULT_SOURCING_CONCURRENCY) {
  if (raw === undefined || raw === null || raw === "") return fallback;
  const numeric = Math.floor(Number(raw));
  if (!Number.isFinite(numeric) || numeric < 1) return fallback;
  return numeric;
}

import {
  extractSceneClaims,
  claimQueryPhrases,
  extractZhKeywords,
  NO_MEDIA_TYPES as SHARED_NO_MEDIA_TYPES,
} from "./claim-keywords.mjs";
// #1353: the evergreen/news split decides both the query shape and which
// relevance question is answerable for a scene.
import { classifyClaimKind, CLAIM_KIND } from "./claim-kind.mjs";
// #1362: cross-run reuse — compare per-scene claim signatures against the
// previous media-patch.json and re-source only what changed.
import {
  DEFAULT_MAX_PER_SOURCE,
  MEDIA_PATCH_RECIPE_VERSION,
  buildReuseMetadata,
  mergePatchEntries,
  nextSearchedSceneIds,
  planPatchReuse,
  readMediaPatchFile,
  summarizeReusePlan,
} from "./media-reuse.mjs";
import { isReusedAsset } from "./used-asset-index.mjs";
// #294: the relevance verdict (bands, pool satisfiability, admission rule) is
// a leaf module shared with the B-roll gate and evaluate-stock-relevance.mjs.
import {
  DEFAULT_RELEVANCE_THRESHOLD,
  POOL_VERDICT,
  RELEVANCE_BAND,
  admissionSource,
  classifyPool,
  classifyRelevance,
  isRelevanceAdmitted,
  needsSecondPass,
} from "./relevance-verdict.mjs";

// Re-export SOURCE_ATTRIBUTIONS from source-registry (single source of truth)
export { SOURCE_ATTRIBUTIONS };

// ─── Constants ───

/**
 * Known AI company names for voiceover keyword extraction (#199 2.7).
 * Distinct from tiktok-rules.mjs's exported KNOWN_COMPANIES (display-name
 * matching against subtitle/hook text): this list is a search-keyword
 * source — mixed-case brand names fed to media search, never rendered.
 * Intentionally not unified; keep the two semantics separate.
 */
const KNOWN_COMPANIES = [
  "DeepSeek",
  "Unitree",
  "Alibaba",
  "Baidu",
  "Tencent",
  "ByteDance",
  "Huawei",
  "Xiaomi",
  "Qwen",
  "Doubao",
  "Kimi",
  "Moonshot",
  "Zhipu",
  "MiniMax",
  "SenseTime",
  "iFlytek",
  "Cambricon",
  "Horizon Robotics",
  "UBTECH",
  "Agibot",
  "Xiaomi",
  "Nio",
  "Li Auto",
  "XPeng",
  "Bilibili",
  "Douyin",
  "WeChat",
  "DingTalk",
  "Feishu",
];

/** English → Chinese company name mapping for CDP source search. */
const COMPANY_NAME_ZH = {
  didi: "滴滴",
  baidu: "百度",
  alibaba: "阿里巴巴",
  tencent: "腾讯",
  bytedance: "字节跳动",
  huawei: "华为",
  xiaomi: "小米",
  nio: "蔚来",
  xpeng: "小鹏",
  "li auto": "理想",
  "pony-ai": "小马智行",
  "pony ai": "小马智行",
  waymo: "Waymo",
  tesla: "特斯拉",
  deepseek: "深度求索",
  unitree: "宇树",
  moonshot: "月之暗面",
  zhipu: "智谱",
  minimax: "MiniMax",
  sensetime: "商汤",
  iflytek: "科大讯飞",
  cambricon: "寒武纪",
  "horizon robotics": "地平线",
  ubtech: "优必选",
  agibot: "智元",
  bilibili: "哔哩哔哩",
  douyin: "抖音",
  wechat: "微信",
  dingtalk: "钉钉",
  feishu: "飞书",
  "gac-aion": "广汽埃安",
};

/**
 * Scene types that should NOT have media assigned — re-exported from
 * claim-keywords (single source of truth).
 */
export const NO_MEDIA_TYPES = SHARED_NO_MEDIA_TYPES;

/**
 * Asset types that can carry the #294 second-pass subject check (#1360).
 * A 40-59 first-pass score is a band, not a verdict, for both kinds — a video
 * lands there for the same reason a stock image does: it is topically right
 * and not the specific thing the scene names.
 */
const SECOND_PASS_TYPES = new Set(["image", "video"]);

/** Minimum score for hook scene auto-assignment (spec D1). */
const HOOK_MIN_SCORE = 60;

/**
 * The body composition a pack declares, or null when it declares none.
 *
 * Counts the non-hook scenes' `media.fit` against `VALID_FITS` (the
 * validation-side authority — do not repeat the enum). A tie falls back to
 * cover, the historical default. Returning null instead of a default lets the
 * caller distinguish "the pack chose cover" from "the pack said nothing"; for
 * the latter the hook is composed from its own source aspect (#963).
 *
 * @param {Array} [scenes]
 * @returns {"cover" | "contain" | null}
 */
export function declaredBodyFit(scenes = []) {
  let cover = 0;
  let contain = 0;
  for (const scene of scenes ?? []) {
    if (scene?.visualType === "hook") continue;
    const fit = scene?.media?.fit;
    if (!VALID_FITS.includes(fit)) continue;
    if (fit === "contain") contain += 1;
    else cover += 1;
  }
  if (cover + contain === 0) return null;
  return contain > cover ? "contain" : "cover";
}

/**
 * The fit an auto-sourced hook must use, derived from the pack it introduces.
 *
 * The hook and the body have to be composed the same way. A `cover` hook cuts a
 * 16:9 source down to the vertical frame; a `contain` body letterboxes it whole.
 * Swapping between the two at the hook/body seam reads worse than committing to
 * either — and on the cover side of that swap most of the picture is discarded,
 * which is the outcome the hook contract was relaxed to avoid.
 *
 * The requirement is therefore read off the declared body rather than fixed.
 * Packs that declare nothing get the historical `cover` here; the allocator
 * overrides that with the hook's own aspect when no body fit is declared.
 */
export function hookRequiredFitFor(scenes = []) {
  return declaredBodyFit(scenes) ?? "cover";
}

/**
 * Minimum source width/height ratio that counts as landscape for composition.
 *
 * 1.2, not 1.0: a 6:5 or 5:4 source still loses a wide band of its sides when
 * cover-fitted into the 1080x1309 media band, so the contain default has to
 * start below the exact-square boundary.
 */
export const LANDSCAPE_MIN_ASPECT = 1.2;

/**
 * Parse a "WxH" source-resolution string (Pexels et al.) into dimensions.
 * Returns null for anything unparseable ("vertical", "720p", absent).
 *
 * @param {string} [resolution]
 * @returns {{width: number, height: number} | null}
 */
export function parseResolutionDimensions(resolution) {
  if (typeof resolution !== "string") return null;
  const match = resolution.match(/(\d+)\s*[x×]\s*(\d+)/i);
  if (!match) return null;
  const width = Number(match[1]);
  const height = Number(match[2]);
  return width > 0 && height > 0 ? { width, height } : null;
}

/**
 * Source aspect ratio (width / height), or null when the asset carries no
 * usable dimensions.
 *
 * Dimensions arrive from three places depending on the asset's stage: search
 * metadata (`resolution`, e.g. Pexels' "1920x1080"), focus detection
 * (`focusAnalysis.frame`, images), and the post-download ffprobe in
 * `analyzeAssets` (`width`/`height`, videos — persisted there so the allocator
 * can see them). The probe's values are rotation-adjusted at write time; raw
 * rotation metadata on a portrait phone clip would otherwise read as landscape.
 */
export function assetAspectRatio(asset) {
  if (!asset) return null;
  let width = Number(asset.width);
  let height = Number(asset.height);
  if (!(width > 0 && height > 0)) {
    const frame = asset.focusAnalysis?.frame;
    width = Number(frame?.width);
    height = Number(frame?.height);
  }
  if (!(width > 0 && height > 0)) {
    const dims = parseResolutionDimensions(asset.resolution);
    if (dims) {
      width = dims.width;
      height = dims.height;
    }
  }
  if (!(width > 0 && height > 0)) return null;
  return width / height;
}

/** True when the source is wide enough that cover-fitting would cut content. */
export function isLandscapeAsset(asset) {
  const ratio = assetAspectRatio(asset);
  return ratio != null && ratio >= LANDSCAPE_MIN_ASPECT;
}

/**
 * The fit an auto-sourced hook composes to, for a pack (`scenes`).
 *
 * One seam for both writers: `recommendScene` (the suggestion written into
 * asset-analysis.json) and `assignAssetsToScenes` (the binding).
 *
 * 2026-12-01 (#1661): every rendered hook picture composes to contain. Cover
 * is no longer a legal hook shape — the picture must own its band or the copy
 * strip and the burned subtitle lane land on it — so the old rule (follow the
 * declared body fit, else the source aspect) only produced bindings the final
 * media gate now rejects. The body keeps its own fit; it no longer decides the
 * hook's.
 *
 * @param {object} _asset
 * @param {Array<object>} _scenes
 * @returns {"contain"}
 */
export function plannedHookFit(_asset, _scenes = []) {
  return "contain";
}

// `hasContainBand` / `allowsContainFit` moved to lib/text-slots.mjs (#1075):
// scene-rules needs the same predicate, and importing this module from there
// would drag the search/download stack into the pre-render gate.

// ─── Pure functions ───

/**
 * Build the per-run search plan from scene-data claims only.
 *
 * Claims come from `extractSceneClaims`: an explicit `assetNeed`, or the
 * voiceover for a sourcing-eligible scene without bound media (#354). A
 * writer-supplied `searchHints` list replaces the tokenized phrases.
 *
 * The previous unowned fallback pool (meta.keyEntities companies + CLI
 * `--keywords` + voiceover-extracted names, pushed as `claimSceneId: null`)
 * was retired by #356: #297 fail-closed assignment made every result from that
 * pool permanently unassignable, so sourcing it only wasted network/compute
 * and surfaced dead rows in the catalog report. Scene-level needs now route
 * exclusively through the claim path (#354); the zh-CN video pool
 * (`pickVideoKeywordGroups` / `buildZhVideoKeywords`) is a separate,
 * bilibili-specific path and is intentionally out of scope here.
 *
 * Pure function so the "no queries available" edge is testable without
 * touching the CLI (spec #130 Scenario row 2: empty pool → graceful
 * degradation, never a hard failure — sourcerMain runs in-process from
 * main.mjs, so process.exit here would kill the whole pipeline).
 *
 * @param {Array} scenes - Scene data array
 * @returns {{queryGroups: Array<{keywords: string[], claimSceneId: number|null}>, allKeywords: string[], claimCount: number}}
 */
export function buildQueryGroups(scenes) {
  const claims = extractSceneClaims(scenes);
  const queryGroups = [];
  const zhQueryGroups = [];
  for (const claimInfo of claims) {
    // #354: explicit searchHints win; otherwise the claim text (assetNeed, or
    // the voiceover for a derived claim) is tokenized deterministically.
    const kws = claimQueryPhrases(claimInfo);
    if (kws.length === 0) continue; // all stopwords → no group for this claim
    queryGroups.push({ keywords: kws, claimSceneId: claimInfo.sceneId });
    // #185: zh pool from the scene's original-language source material
    if (claimInfo.sourceRef?.sourceText) {
      const zh = extractZhKeywords(claimInfo.sourceRef.sourceText);
      if (zh.length > 0) {
        zhQueryGroups.push({ keywords: zh, claimSceneId: claimInfo.sceneId });
      }
    }
  }
  return {
    queryGroups,
    zhQueryGroups,
    allKeywords: queryGroups.flatMap((g) => g.keywords),
    claimCount: claims.length,
  };
}

/**
 * Build the Chinese keyword pool for zh-CN video sources (Bilibili, #180).
 *
 * English claim phrases ("autonomous vehicle interior cabin") have near-zero
 * recall on Bilibili and return generic stock videos that the VLM gate then
 * rejects (didi-robotaxi-r2 baseline: 1 result per English keyword, all
 * rejected). This pool maps known companies (meta.keyEntities, via
 * extractKeywords) through COMPANY_NAME_ZH and keeps only mapped names. Empty
 * result = no zh keywords derivable — the caller falls back to the existing
 * keyword groups.
 *
 * @param {Object|null} meta - Metadata with keyEntities
 * @param {Array} scenes - Scene data array (voiceover extraction tier)
 * @returns {string[]} Deduplicated Chinese company keyword array (may be empty)
 */
export function buildZhVideoKeywords(meta, scenes) {
  const keywords = extractKeywords(scenes, meta);
  const zh = [];
  const seen = new Set();
  for (const keyword of keywords) {
    const mapped = COMPANY_NAME_ZH[keyword.toLowerCase()];
    if (!mapped) continue;
    const lower = mapped.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    zh.push(mapped);
  }
  return zh;
}

/**
 * Pick the keyword groups for one yt-dlp video source (#180).
 *
 * zh-CN sources (bilibili, locale from source-registry) search the Chinese
 * company pool instead of the English claim phrases. Empty pool → existing
 * groups (graceful degradation). Non-zh sources (youtube_search) keep the
 * existing behavior unchanged.
 *
 * @param {{locale?: string|null}} source - Flattened yt-dlp source
 * @param {Array<{keywords: string[], claimSceneId: number|null}>} queryGroups - Existing groups
 * @param {string[]} zhPool - Merged zh pool (mergeZhPools: sourceRef zh keywords lead, COMPANY_NAME_ZH fallback)
 * @returns {Array<{keywords: string[], claimSceneId: number|null}>}
 */
/**
 * Merge the #185 sourceRef-derived zh keywords with the #180 company-name
 * fallback pool (#185 D5): sourceRef terms lead (scene-specific signal),
 * unseen company names are appended (strong entity signal), duplicates
 * dropped. Either side may be null/empty.
 *
 * @param {string[]|null} refKeywords - zh keywords from scene sourceRef
 * @param {string[]|null} companyKeywords - COMPANY_NAME_ZH-mapped pool
 * @returns {string[]}
 */
export function mergeZhPools(refKeywords, companyKeywords) {
  const seen = new Set();
  const out = [];
  for (const keyword of [...(refKeywords ?? []), ...(companyKeywords ?? [])]) {
    if (seen.has(keyword)) continue;
    seen.add(keyword);
    out.push(keyword);
  }
  return out;
}

export function pickVideoKeywordGroups(source, queryGroups, zhPool) {
  if (source?.locale === "zh-CN" && zhPool && zhPool.length > 0) {
    return [{ keywords: zhPool, claimSceneId: null }];
  }
  return queryGroups;
}

/**
 * Extract keywords from scene-data or voiceover text.
 * 2-tier fallback: meta.keyEntities.companies → voiceover extraction.
 *
 * The previous CLI `--keywords` tier (#356 retired) is gone: manual keyword
 * overrides now belong on the scene's `searchHints` (claim-bound, #354), not
 * on an unowned fallback pool.
 *
 * @param {Array} scenes - Scene data array
 * @param {Object|null} meta - Metadata object with keyEntities
 * @returns {string[]} Deduplicated keyword array
 */
export function extractKeywords(scenes, meta) {
  const keywords = [];

  // Tier 1: meta.keyEntities.companies (+ Chinese names for CDP search)
  if (meta?.keyEntities?.companies && Array.isArray(meta.keyEntities.companies)) {
    keywords.push(...meta.keyEntities.companies);
    for (const company of meta.keyEntities.companies) {
      const zh = COMPANY_NAME_ZH[company.toLowerCase()];
      if (zh) keywords.push(zh);
    }
  }

  // Tier 2: Extract known company names from voiceover text
  if (keywords.length === 0 && scenes && Array.isArray(scenes)) {
    for (const scene of scenes) {
      const vo = scene?.voiceover || "";
      for (const company of KNOWN_COMPANIES) {
        if (vo.toLowerCase().includes(company.toLowerCase()) && !keywords.includes(company)) {
          keywords.push(company);
        }
      }
    }
  }

  // Deduplicate (case-insensitive, keep first occurrence's casing)
  const seen = new Set();
  const deduped = [];
  for (const kw of keywords) {
    const lower = kw.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      deduped.push(kw);
    }
  }

  return deduped;
}

/**
 * Compute the technical (non-AI) score for a candidate.
 *
 * Components:
 *   title match (0-28) + duration fitness (0-18) + size fitness (0-14) + resolution (0-10)
 *   = technical 0-70
 *
 * @param {Object} candidate - { title, type, duration?, fileSize?, resolution? }
 * @param {string} keyword - Search keyword
 * @returns {{technicalScore: number, titleScore: number, durationScore: number, sizeScore: number, resolutionScore: number}}
 */
function computeTechnicalScore(candidate, keyword) {
  let titleScore = 0;
  let durationScore = 0;
  let sizeScore = 0;
  let resolutionScore = 0;

  // Title match (0-28) with boundary matching (Issue #44 P2)
  const title = (candidate.title || "").toLowerCase();
  const kw = keyword.toLowerCase();
  if (hasBoundaryMatch(title, kw)) {
    titleScore = 28; // exact keyword in title (boundary-matched)
  } else if (kw.length > 3 && hasBoundaryMatch(title, kw.substring(0, Math.min(kw.length, 5)))) {
    titleScore = 14; // partial match
  }

  // Duration fitness (0-18)
  if (candidate.type === "image") {
    durationScore = 14; // images get fixed 14
  } else if (typeof candidate.duration === "number") {
    if (candidate.duration >= 3 && candidate.duration <= 8) {
      durationScore = 18;
    } else if (candidate.duration > 8 && candidate.duration <= 15) {
      durationScore = 10;
    } else if (candidate.duration > 60) {
      durationScore = 3;
    } else {
      durationScore = 3; // <3s
    }
  } else {
    durationScore = 3; // unknown duration
  }

  // File size fitness (0-14)
  const size = candidate.fileSize;
  if (typeof size === "number") {
    if (candidate.type === "image") {
      if (size < 5_000_000) sizeScore = 14;
      else if (size < 10_000_000) sizeScore = 7;
    } else {
      if (size < 20_000_000) sizeScore = 14;
      else if (size < 50_000_000) sizeScore = 7;
    }
  }

  // Resolution bonus (0-10) — case-insensitive (Issue #44 P3 fix)
  const res = candidate.resolution;
  if (res) {
    const resLower = String(res).toLowerCase();
    if (resLower.includes("1080") || resLower.includes("4k") || resLower.includes("2160")) {
      resolutionScore = 10;
    } else if (resLower.includes("720")) {
      resolutionScore = 7;
    } else {
      resolutionScore = 3;
    }
  }

  const technicalScore = titleScore + durationScore + sizeScore + resolutionScore;
  return { technicalScore, titleScore, durationScore, sizeScore, resolutionScore };
}

/**
 * Score a candidate asset (0-100).
 *
 * Score = title match (0-28) + duration fitness (0-18) + size fitness (0-14)
 *         + resolution bonus (0-10) + AI relevance (0-30)
 *         = technical (0-70) + relevance (0-30) = 0-100
 *
 * Issue #44 fixes:
 * - P1: Rebalanced so non-AI = 70, AI relevance = 30 (real influence, not capped)
 * - P1: searchKeyword provenance preserved by caller
 * - P2: Boundary matching (punctuation normalization, token/phrase boundaries)
 * - P3: 4K case-insensitive (String(res).toLowerCase())
 * - P1-1: Accepts { description, subjects } object for semantic scoring
 *
 * @param {Object} candidate - { title, type, duration?, fileSize?, resolution? }
 * @param {string} keyword - Search keyword (should be candidate.searchKeyword)
 * @param {string|{description?: string, subjects?: string[]}} [semantics] - VLM semantics
 * @returns {number} Score 0-100
 */
export function scoreCandidate(candidate, keyword, semantics) {
  // ── Technical score (0-70) ──
  const { technicalScore } = computeTechnicalScore(candidate, keyword);

  // ── Normalize semantics: accept string (backward compat) or object ──
  let description = "";
  let subjects = [];
  if (typeof semantics === "string") {
    description = semantics;
  } else if (semantics && typeof semantics === "object") {
    description = semantics.description || "";
    subjects = Array.isArray(semantics.subjects) ? semantics.subjects : [];
  }

  // ── AI relevance score (0-30) ──
  let relevanceScore = 0;
  const kwLower = keyword.toLowerCase();
  const subjectsLower = subjects.map((s) => s.toLowerCase());

  // Subjects match (0-20): case-insensitive exact match against subjects array
  if (subjectsLower.length > 0) {
    if (subjectsLower.includes(kwLower)) {
      // Full keyword exact match
      relevanceScore += 20;
    } else {
      // Per-token match for multi-word keywords
      const kwTokens = normalizeTokens(kwLower);
      if (kwTokens.length > 1) {
        let matchCount = 0;
        for (const token of kwTokens) {
          if (subjectsLower.includes(token)) {
            matchCount++;
          }
        }
        // Proportional score: (matched tokens / total tokens) * 20
        relevanceScore += Math.round((matchCount / kwTokens.length) * 20);
      }
    }
  }

  // Description match (0-10): keyword boundary match in description string
  if (description && typeof description === "string" && description.trim()) {
    const descLower = description.toLowerCase();

    // Full-phrase bonus only on boundary match (Issue #44 P2)
    if (hasBoundaryMatch(descLower, kwLower)) {
      relevanceScore += 10;
    }
  }

  // Backward compat: if semantics is a string (old behavior), also compute subjects-from-description
  // This preserves old test expectations where string was treated as description-only
  // with subjects scoring from boundary matching
  if (typeof semantics === "string" && semantics.trim()) {
    const descLower = semantics.toLowerCase();
    // Old behavior: boundary match in description gave 20 pts for "subjects"
    if (hasBoundaryMatch(descLower, kwLower)) {
      relevanceScore += 20;
    } else {
      // Per-token match against description
      const kwTokens = normalizeTokens(kwLower);
      let matchCount = 0;
      for (const token of kwTokens) {
        if (hasBoundaryMatch(descLower, token)) {
          matchCount++;
        }
      }
      relevanceScore += matchCount * 10;
    }
  }

  relevanceScore = Math.min(relevanceScore, 30);

  return Math.min(technicalScore + relevanceScore, 100);
}

/**
 * Content-evidence seam (#547): does this candidate's metadata describe what the
 * asset shows? Both pre-filter gates ask this same question before they may
 * reject a candidate — a low score caused by absent metadata is not negative
 * evidence, it is an unknown that visual judgment has to resolve.
 *
 * Three title shapes carry no content evidence:
 *   - no title at all;
 *   - attribution-only: `title` only names the author ("<author> video" written
 *     by the Pexels videos producer, or `title === author`). The author stays on
 *     the candidate for attribution, but cannot masquerade as a description;
 *   - the search keyword echoed back as the title — the old producer's fallback
 *     when the payload had no author. The query is not a description either.
 *
 * Legacy search-cache entries keep those shapes, so they are recognised the same way.
 *
 * @param {Object} candidate - { title?, author? }
 * @param {string} keyword - Search keyword
 * @returns {boolean} true when the title describes the content
 */
function hasContentEvidence(candidate, keyword) {
  const normalize = (value) =>
    typeof value === "string" ? value.trim().replace(/\s+/g, " ").toLowerCase() : "";

  const title = normalize(candidate?.title);
  if (!title) return false;

  if (title === normalize(keyword)) return false;

  const author = normalize(candidate?.author);
  if (author && (title === author || title === `${author} video`)) return false;

  return true;
}

/**
 * Pre-filter gate: assets with technicalScore < threshold are marked lowConfidence.
 *
 * The gate only has an opinion when the metadata can support one: a keyword must
 * be present and the title must describe the content (see hasContentEvidence).
 * Otherwise the score is uninformative and the asset goes to visual judgment
 * instead (hard gate, spec §3). `judgedByMetadata` reports which of the two
 * happened, so callers and artifacts can tell "passed" from "not judged".
 *
 * Assets with technicalScore < 30 are hard-skipped from VLM analysis
 * to save inference cost. This may miss assets with poor metadata but
 * visually relevant content; P7 caching layer can add retry logic.
 *
 * @param {Object} candidate - { title?, author?, type, duration?, fileSize?, resolution? }
 * @param {string} keyword - Search keyword
 * @returns {{technicalScore: number, lowConfidence: boolean, judgedByMetadata: boolean}}
 */
// T05: Pre-download filter threshold — lower than post-download (30) because
// pre-download metadata is sparser (no file size from API, resolution may be missing).
export const PRE_DOWNLOAD_FILTER_THRESHOLD = 20;

/**
 * Minimum width a downloaded image needs before it can be a content picture.
 * Same floor as `extract-media.mjs` (#1304) — the two seams must agree, or a
 * figure one accepts is thrown away by the other.
 */
const MIN_CONTENT_IMAGE_WIDTH = 600;

/** Wider than this and the shape is a leaderboard, not a photo (#1304). */
const MAX_CONTENT_ASPECT = 3;

/**
 * Shape verdict that needs no keyword.
 *
 * `lowConfidence` in `preFilterCandidate` can only fire when
 * `judgedByMetadata` is true, and that requires the keyword to appear in the
 * title. A "download our app" banner carries no keyword at all, so it took the
 * `judgedByMetadata: false` branch straight past the score gate and into the
 * VLM — measured on `baidu-token-exchange`: 304×128 and 258×258 decoration
 * images each burned a relevance call (#1304).
 *
 * Shape is the one signal that survives a keyword-less candidate. It is also
 * the only one available here: the download layer has already probed
 * width/height, so no extra I/O is spent.
 *
 * A candidate with no width is NOT rejected — an unprobed asset is "not
 * measured yet", and guessing would drop legitimate pictures.
 *
 * @param {{type?: string, width?: number, height?: number}} candidate
 * @returns {string|null} reason when the shape cannot be content, else null
 */
export function shapeRejectReason(candidate) {
  if (!candidate || candidate.type !== "image") return null;
  const width = Number(candidate.width);
  const height = Number(candidate.height);
  if (!Number.isFinite(width) || width <= 0) return null;
  if (width < MIN_CONTENT_IMAGE_WIDTH) {
    return `width ${width}px < ${MIN_CONTENT_IMAGE_WIDTH}px`;
  }
  if (Number.isFinite(height) && height > 0 && width / height > MAX_CONTENT_ASPECT) {
    return `aspect ${(width / height).toFixed(1)}:1 > ${MAX_CONTENT_ASPECT}:1`;
  }
  return null;
}

/**
 * Pre-filter a downloaded candidate before the expensive analysis phase.
 *
 * Runs two independent gates (#1304): shape first, because it needs no
 * keyword, then the keyword-evidence score. `rejectedBy` names which one
 * fired so the log and the artifact do not report a banner as a
 * "low-confidence" candidate.
 *
 * @param {object} candidate
 * @param {string} keyword
 * @returns {{technicalScore: number, lowConfidence: boolean,
 *   judgedByMetadata: boolean, rejectedBy: "shape"|"score"|null,
 *   rejectReason?: string}}
 */
export function preFilterCandidate(candidate, keyword) {
  const { technicalScore } = computeTechnicalScore(candidate, keyword);
  const PREFILTER_THRESHOLD = 30;

  const shapeReason = shapeRejectReason(candidate);
  if (shapeReason) {
    return {
      technicalScore,
      lowConfidence: true,
      judgedByMetadata: false,
      rejectedBy: "shape",
      rejectReason: shapeReason,
    };
  }

  const judgedByMetadata = !!keyword && hasContentEvidence(candidate, keyword);
  const lowConfidence = judgedByMetadata && technicalScore < PREFILTER_THRESHOLD;

  return {
    technicalScore,
    lowConfidence,
    judgedByMetadata,
    rejectedBy: lowConfidence ? "score" : null,
  };
}

// ─── Boundary matching helpers (Issue #44 P2) ───

/**
 * Normalize punctuation in text for matching.
 * Converts hyphens to spaces, removes possessive apostrophes.
 *
 * @param {string} text
 * @returns {string} Normalized text
 */
function normalizePunctuation(text) {
  return text.replace(/[''\u2019]/g, "").replace(/[-]/g, " ");
}

/**
 * Tokenize text into words (for Latin) or keep as-is (for CJK).
 *
 * @param {string} text - Already-lowercased text
 * @returns {string[]} Token array
 */
function normalizeTokens(text) {
  const normalized = normalizePunctuation(text);
  return normalized.split(/[\s,.!?;:()'"/]+/).filter((t) => t.length > 0);
}

/**
 * Check if keyword appears in text with proper token/phrase boundaries.
 *
 * For Latin text: checks that the match is surrounded by non-alphanumeric chars
 * (or start/end of string). Prevents "AI" matching "train" or "painting".
 *
 * For CJK text: uses includes() directly (no word boundaries in CJK).
 *
 * @param {string} text - The text to search in (already lowercased)
 * @param {string} keyword - The keyword to search for (already lowercased)
 * @returns {boolean}
 */
function hasBoundaryMatch(text, keyword) {
  if (!text || !keyword) return false;

  const normalizedText = normalizePunctuation(text);
  const normalizedKeyword = normalizePunctuation(keyword);

  // Check if keyword contains CJK characters — use includes() for CJK
  if (/[\u4e00-\u9fff\u3040-\u30ff]/.test(keyword)) {
    return normalizedText.includes(normalizedKeyword);
  }

  // Latin text: use word boundary matching
  // Escape regex special chars in the keyword
  const escaped = normalizedKeyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`(?:^|[\\s,.!?;:()'"/])${escaped}(?:$|[\\s,.!?;:()'"/])`);
  return regex.test(normalizedText);
}

/**
 * Content kind → preferred scene visualType mapping.
 * Assets with a known contentKind prefer scenes of the matching type.
 * Unknown contentKind values fall through to the current greedy logic.
 */
const CONTENT_KIND_PREFERENCE = {
  product_demo: "narrative",
  talking_head: "quote",
};

/**
 * Recommend a scene for an asset based on visualType and contentKind.
 *
 * If asset.contentKind has a preferred visualType (see CONTENT_KIND_PREFERENCE),
 * scenes of that type are scanned first. If all preferred-type scenes are taken,
 * falls through to the current greedy logic.
 *
 * @param {Object} asset - { type, contentKind? }
 * @param {Array} scenes - Scene data array
 * @returns {{ sceneId: number, animation: string, plannedFit?: string } | null}
 */
export function recommendScene(asset, scenes) {
  // Determine preferred visualType from contentKind (P1-1 fix)
  const preferredVt = asset.contentKind ? CONTENT_KIND_PREFERENCE[asset.contentKind] : undefined;

  // Helper: check if a scene can be recommended
  function tryScene(scene) {
    const vt = scene.visualType;
    if (NO_MEDIA_TYPES.has(vt)) return null;
    if (scene.media) return null;

    // #1030: the SAME seam the allocator uses. `recommendScene` writes
    // `asset.recommendedAnimation` into asset-analysis.json, which becomes an
    // auto-fill suggestion in media-patch.json — a second set of hardcoded
    // presets here used to disagree with what assignAssetsToScenes would
    // actually write (e.g. a chart recommended as `ken-burns` on a hook).
    // The allocator remains authoritative for `fit`: only it knows whether a
    // hook composes to `contain`, and it re-runs the seam on the resolved fit.
    const animation = selectAnimationForAsset(asset);

    // 2026-11-25: recommendations no longer carry an overlay. Media is never
    // dimmed at the render stage; a layout that needs copy over footage must
    // move the copy onto its own opaque surface.
    if (vt === "hook") {
      const fit = plannedHookFit(asset, scenes);
      return { sceneId: scene.id, animation, plannedFit: fit };
    }
    if (vt === "narrative") {
      return { sceneId: scene.id, animation };
    }
    if (vt === "info-card") {
      return { sceneId: scene.id, animation };
    }
    if (vt === "quote") {
      return { sceneId: scene.id, animation };
    }
    if (vt === "context" || vt === "contrast") {
      return { sceneId: scene.id, animation };
    }
    return null;
  }

  // Pass 1: if there's a preferred visualType, scan for it first
  if (preferredVt) {
    for (const scene of scenes) {
      if (scene.visualType !== preferredVt) continue;
      const rec = tryScene(scene);
      if (rec) return rec;
    }
  }

  // Pass 2: fall through to current greedy logic (all eligible scenes)
  for (const scene of scenes) {
    const rec = tryScene(scene);
    if (rec) return rec;
  }

  return null;
}

/**
 * #357 — Default animation preset for VIDEO assets.
 *
 * The `zoom` preset (MediaBackground) is a CONTAINER-level scale: entrance
 * 1.3 → 1.0, exit 1.0 → 1.15, applied on top of fit:"cover". On a video that
 * costs three things at once: (a) the asset's own camera motion gets an
 * artificial second motion stacked on it, (b) the frame is cropped twice —
 * at 1.3 the viewer sees only ~77% of the already cover-cropped picture — and
 * (c) the crop window drifts every frame, by up to 30%, away from the VLM
 * cropFocus that was computed for a STATIC crop.
 *
 * Video therefore defaults to `fade` (1.0 → 1.05 gentle push + entrance
 * fade-in) — the same endpoint the renderer already degrades
 * `ken-burns + video` to (`resolvePreset()` in MediaBackground.tsx keeps the
 * two sides in step).
 *
 * `fade` is NOT motionless: it still pushes 1.0 → 1.05 and drifts -30px on
 * exit, so it cuts the crop-window drift from 30% to ~5% instead of removing
 * it. `none` is the only zero-motion preset — and it was rejected, because
 * MediaBackground holds `none` at a constant `baseVolume`, dropping the 4-stop
 * volume envelope and hard-cutting a video's audio at every scene boundary.
 * Going to `none` therefore means decoupling the audio envelope from the
 * preset first. Rendered-still comparison: the #357 delivery record.
 *
 * Images keep ken-burns: for a still asset the container motion is the only
 * motion there is.
 */
const VIDEO_ANIMATION = "fade";

/**
 * #1030 — Content-aware animation: the single seam that decides what the
 * allocator writes into `scene.media.animation`.
 *
 * A talking head / interview clip already carries its own motion; stacking a
 * container preset on it only double-crops the frame. `none` is the one
 * motionless preset, and it is now safe because MediaBackground no longer ties
 * the video audio fade envelope to the preset (see the volume block there).
 *
 * Charts, screenshots and `fit: "contain"` images must not be pushed: the
 * 1.0 → 1.12 ken-burns scale would move axis labels / edge text out of frame.
 * An unknown or malformed VLM `contentKind` (the model sometimes returns a
 * whole sentence) deliberately falls through to the default instead of being
 * guessed at — fail-safe, not fail-closed.
 *
 * @param {Object} asset - sourced asset ({ type, contentKind?, fit? })
 * @param {string} [resolvedFit] - the fit the allocator actually wrote for
 *   this media field (a hook may resolve to contain even when asset.fit is not)
 * @returns {"none"|"fade"|"ken-burns"}
 */
export const TALKING_HEAD_CONTENT_KIND = "talking_head";
export const STATIC_IMAGE_CONTENT_KINDS = new Set(["chart", "text_screenshot"]);

export function selectAnimationForAsset(asset, resolvedFit = asset?.fit) {
  if (asset?.type === "video") {
    return asset?.contentKind === TALKING_HEAD_CONTENT_KIND ? "none" : VIDEO_ANIMATION;
  }
  if (STATIC_IMAGE_CONTENT_KINDS.has(asset?.contentKind) || resolvedFit === "contain") {
    return "fade";
  }
  return "ken-burns";
}

/**
 * Volume recommendation per visualType + media type.
 * Based on §4.6 research: product demos louder, narrated clips quieter.
 */
const VOLUME_RECOMMENDATIONS = {
  narrative: { video: 0.1 }, // product demo — motor sounds add realism
  quote: { video: 0.04 }, // text focus — minimize competing audio
  "info-card": { video: 0.08 }, // default level
  context: { video: 0.08 }, // same information density as info-card
  contrast: { video: 0.06 }, // two-column comparison: keep the VoiceOver forward
  // image: no volume (images have no audio)
};

/**
 * Normalize an asset path for the media-patch.json — always returns a relative path.
 *
 * If the path is already relative, it passes through unchanged.
 * If the path is absolute, it is resolved relative to contentDir.
 * If the result escapes contentDir (starts with `..`), an Error is thrown
 * to prevent path traversal.
 *
 * @param {string} assetPath - The asset path (relative or absolute)
 * @param {string} contentDir - The content directory to resolve against
 * @returns {string} Relative path safe for scene-data
 * @throws {Error} If the normalized path escapes contentDir
 */
export function normalizePathForPatch(assetPath, contentDir) {
  if (!assetPath) return assetPath;
  if (!isAbsolute(assetPath)) return assetPath;

  const rel = relative(contentDir, assetPath);

  // Path escape guard — if result starts with `..`, the path is outside contentDir
  if (rel.startsWith("..")) {
    throw new Error(
      `Path escape detected: "${assetPath}" resolves to "${rel}" which is outside contentDir "${contentDir}"`,
    );
  }

  return rel;
}

/**
 * Canonical relevance source recorded in assigned entries. #297: VLM is the
 * admission judgment for scored candidates — the token-overlap fallback path
 * is retired. "chart-pin" (#1353 follow-up) is the deterministic exception:
 * a curated-map chart asset is admitted without a VLM judgment, so its patch
 * record must not claim the VLM as its source.
 */
export const RELEVANCE_SOURCE = {
  VLM: "vlm",
  CHART_PIN: "chart-pin",
};

/**
 * Build the flat relevance field group carried by assigned patch entries.
 * Keeps the four fields (relevanceScore / relevanceSource / relevanceReason /
 * reused) as a single construction site instead of hand-written primitives.
 * NOTE: `reason || null` (not `??`) — a falsy reason is normalized to null,
 * preserving the historical `asset.relevanceReason || null` semantics.
 *
 * #294 adds two optional audit fields: `band` (pass/borderline) and
 * `admittedBy` ("score" | "second-pass"). They are omitted when absent so the
 * historical four-key shape stays byte-identical for callers that do not
 * pass them.
 *
 * @param {Object} params
 * @param {number} params.score - relevanceScore
 * @param {string} params.source - RELEVANCE_SOURCE member
 * @param {string|null} params.reason - relevanceReason (falsy → null)
 * @param {boolean} params.reused - reused flag
 * @param {string} [params.band] - relevanceBand
 * @param {string} [params.admittedBy] - relevanceAdmittedBy
 * @returns {{relevanceScore: number, relevanceSource: string, relevanceReason: string|null, reused: boolean, relevanceBand?: string, relevanceAdmittedBy?: string}}
 */
export function makeRelevance({ score, source, reason, reused, band, admittedBy }) {
  const entry = {
    relevanceScore: score,
    relevanceSource: source,
    relevanceReason: reason || null,
    reused,
  };
  if (band) entry.relevanceBand = band;
  if (admittedBy) entry.relevanceAdmittedBy = admittedBy;
  return entry;
}

/**
 * Whether the scene's `mediaReject` ledger (#192) rejects this asset.
 * Matching: exact string always; basename fallback for LOCAL PATHS only —
 * two unrelated CDN URLs sharing a basename must not both be rejected.
 * Users reject from scene-data where they see the assigned path; the
 * asset report exposes URLs.
 */
function isRejectedFor(asset, scene) {
  const rejected = scene?.mediaReject?.rejected;
  if (!Array.isArray(rejected) || rejected.length === 0) return false;
  const candidates = [asset.url, asset.path].filter(Boolean).map(String);
  return rejected.some((entry) =>
    candidates.some((c) => c === entry || (!c.includes("://") && basename(c) === basename(entry))),
  );
}

/**
 * #1030 — Source tier for same-type candidates.
 *
 * The VLM relevance gate already decided the asset is on-topic; what is left
 * is an evidentiary preference: a first-party / vertical-newsroom source (or
 * a locally curated evidence capture) should outrank a generic royalty-free
 * library asset when both clear the gate.
 *
 * The tier is DERIVED FROM `ALL_SOURCES[].category` in source-registry.mjs.
 * CONTEXT.md is explicit that the registry is the single source of truth for
 * source metadata; a second hand-maintained name list here would silently
 * drift the moment a source is added (and would demote that new source to the
 * unknown tier without anyone noticing).
 *
 *   Tier 2 — first-party / vertical reporting / evidence
 *            news, international, wechat, self_media, last30days
 *   Tier 1 — generic search aggregation + unregistered/unknown sources
 *   Tier 0 — generic royalty-free stock libraries (category `stock_media`)
 */
const SOURCE_TIER_BY_CATEGORY = {
  stock_media: 0,
  general: 1,
};
const FIRST_PARTY_TIER = 2;
const UNKNOWN_TIER = 1;

/** Cached/local evidence carries no registry row — it is first-party by definition. */
const LOCAL_EVIDENCE_SOURCES = new Set(["cached", "cached-media"]);

const SOURCE_TIERS = new Map(
  ALL_SOURCES.map((source) => [
    source.name,
    SOURCE_TIER_BY_CATEGORY[source.category] ?? FIRST_PARTY_TIER,
  ]),
);

export function sourceTierRank(asset) {
  const source = String(asset?.source || asset?.from || "").toLowerCase();
  if (LOCAL_EVIDENCE_SOURCES.has(source)) return FIRST_PARTY_TIER;
  return SOURCE_TIERS.get(source) ?? UNKNOWN_TIER;
}

/**
 * Batch-assign downloaded assets to scenes using greedy matching.
 *
 * Assets are sorted by score descending. Each asset is assigned to the
 * first available scene (no existing media, visualType not in NO_MEDIA_TYPES).
 * Deduplicates by asset path — same file won't be assigned twice.
 *
 * Assets that can't be assigned (no available scene, no path, duplicate path)
 * are included in the result with status: "unassigned".
 *
 * Relevance-gated assignment (spec #130 D6/D7 + #297) — the only mode:
 *   - claim binding: assets with `claimSceneId` only enter their bound scene
 *     and must carry a VLM `relevanceScore` >= threshold (missing → fail-closed)
 *   - #294 verdicts: a 40-59 score is admitted only when the second-pass
 *     subject check returned `match` (`asset.relevanceCheck`). A null score is
 *     reported as `unavailable` (tool outcome), never as a low content score;
 *     rejections also carry the scene's `poolVerdict` / `poolCeiling`, so a
 *     pool whose ceiling is below the bar reads as unsatisfiable (escalate to
 *     B-roll/human) instead of "this image was judged irrelevant"
 *   - #297 fail-closed: assets without a claim binding are never assigned —
 *     VLM relevance is claim-mode-only, so no relevance judgment exists to
 *     admit them and token overlap must not substitute. Slots stay empty;
 *     mediaStrategy "asset-then-broll" fills them downstream (B-roll/layout)
 *   - cross-content reuse cap: a reused asset is rejected when accepting it
 *     would push reused/total above opts.reusedCap (default 0.4); rejection
 *     happens before scene search so it never consumes a scene slot
 *   - composition (#963): on scenes that have the contain band (narrative
 *     media-bottom-bar / media-first, hook), third-party landscape sources (aspect >=
 *     LANDSCAPE_MIN_ASPECT) are written with fit:"contain" so cover cannot
 *     crop them. Portrait/square sources keep cover, and layouts without the
 *     band (info-card/context/contrast backgrounds) keep their existing fit —
 *     the landscape default is not applied there. A hook follows the pack's
 *     declared body majority when there is one; otherwise its own source aspect
 *   - assigned entries carry relevanceScore/relevanceSource/relevanceReason/reused
 *
 * @param {Array} assets - Downloaded assets (each must have score, type, path)
 * @param {Array} scenes - Scene data array
 * @param {Object} [opts] - Gated-mode options
 * @param {number} [opts.relevanceThreshold] - Relevance threshold (default DEFAULT_RELEVANCE_THRESHOLD = 60)
 * @param {{hashes: Set<string>, urls: Set<string>}} [opts.usedIndex] - Used-asset index (buildUsedAssetIndex)
 * @param {number} [opts.reusedCap=0.4] - Max reused share of accepted assets
 * @returns {Array<{ sceneId?: number, sceneName?: string, visualType?: string,
 *   media?: Object, assetScore: number, source: string, attribution?: Object,
 *   status: "assigned" | "unassigned", reason?: string,
 *   relevanceScore?: number, relevanceSource?: string, relevanceReason?: string,
 *   reused?: boolean }>}
 */
export function assignAssetsToScenes(assets, scenes, opts = {}) {
  if (!assets || assets.length === 0) return [];

  // #297: main() reads --relevance-threshold over this; omitting
  // opts.relevanceThreshold falls back to the shared bar so the un-gated
  // legacy mode cannot resurface.
  const threshold =
    typeof opts.relevanceThreshold === "number"
      ? opts.relevanceThreshold
      : DEFAULT_RELEVANCE_THRESHOLD;
  const reusedCap = typeof opts.reusedCap === "number" ? opts.reusedCap : 0.4;
  // A hook composes to contain regardless of the body's declared fit (#1661);
  // `plannedHookFit` is the single seam for both writers.
  const hookFitFor = (asset) => plannedHookFit(asset, scenes);

  // #294: satisfiability belongs to the scene's candidate pool, not to one
  // asset. Computed before the loop so a rejection reason can name the pool
  // ceiling instead of implying the image itself was judged irrelevant. The
  // candidates carry their subject check, so a borderline-but-matched sibling
  // makes the pool satisfiable rather than "ceiling 50 — unsatisfiable".
  const poolCandidates = new Map();
  for (const asset of assets) {
    if (asset?.claimSceneId == null) continue;
    const candidates = poolCandidates.get(asset.claimSceneId) ?? [];
    candidates.push(asset);
    poolCandidates.set(asset.claimSceneId, candidates);
  }
  // #1353: the pool verdict must use the same admission rule as assignment —
  // an evergreen scene whose only candidate came in via `evergreen-subject`
  // is satisfiable, not "ceiling N — unsatisfiable".
  const poolFor = (sceneId, claimKind) =>
    classifyPool(poolCandidates.get(sceneId) ?? [], { threshold, claimKind });

  // Sort videos ahead of images, then by score descending (#355 D1a: the
  // sourcing rung is stock-video-first — "有视频就选视频，不选图片" — with the
  // VLM gate still deciding whether the clip is admitted; a rejected video
  // leaves the scene free for its image sibling).
  // #1030: source tier breaks ties BETWEEN candidates of the SAME type, ahead
  // of the technical score. It deliberately does NOT outrank the type key —
  // letting a Tier-2 image jump a Tier-0 video would reverse the #355 D1a
  // decision, which is a separate HITL call, not this ticket's scope.
  const sorted = [...assets].sort(
    (a, b) =>
      (b.type === "video" ? 1 : 0) - (a.type === "video" ? 1 : 0) ||
      sourceTierRank(b) - sourceTierRank(a) ||
      (b.score || 0) - (a.score || 0),
  );

  // Track assigned scene IDs and asset paths
  const assignedSceneIds = new Set();
  const assignedPaths = new Set();
  const result = [];

  // Online reused-cap counters (gated mode)
  let acceptedTotal = 0;
  let acceptedReused = 0;

  const detectReused = (asset) => {
    if (typeof asset.reused === "boolean") return asset.reused;
    if (!opts.usedIndex) return false;
    return isReusedAsset({ url: asset.url, filePath: asset.absPath }, opts.usedIndex);
  };

  const unassignedEntry = (asset, reason, extra = {}) => {
    const entry = {
      assetScore: asset.score || 0,
      source: asset.source || asset.from || "unknown",
      attribution: asset.attribution || null,
      status: "unassigned",
    };
    // #293: keep the claim binding on rejections. The gap ledger derives
    // which scene stayed empty from these entries, and a rejection without
    // its scene can only be reported as "unclassified".
    if (asset.claimSceneId != null) entry.claimSceneId = asset.claimSceneId;
    if (reason) {
      entry.reason = reason;
      entry.path = asset.path; // audit trail for gated rejections
    }
    return { ...entry, ...extra };
  };

  for (const asset of sorted) {
    // Article references from the news-vertical search (Google news etc.) are
    // pushed into allAssets with path:null / status:"text-only" by design —
    // they are citation candidates, not media. Emitting them as unassigned
    // patch entries made the 2026-11-14 zhipu ledger read "63 sourced, 0
    // assigned" when only 27 were ever pictures; drop them here so the patch
    // counts media outcomes only.
    if (!asset.path && asset.status === "text-only") continue;
    // Skip assets without a path (can't assign without knowing file location)
    if (!asset.path) {
      result.push(unassignedEntry(asset));
      continue;
    }

    // Skip duplicate paths (first occurrence already assigned)
    if (assignedPaths.has(asset.path)) {
      result.push(unassignedEntry(asset, "duplicate asset path"));
      continue;
    }

    const isVideo = asset.type === "video";
    const landscape = isLandscapeAsset(asset);
    const reused = detectReused(asset);

    // Online reused cap — reject before scene search so a rejected reused
    // asset never consumes a scene slot.
    if (reused && (acceptedReused + 1) / (acceptedTotal + 1) > reusedCap) {
      result.push(
        unassignedEntry(
          asset,
          `cross-content reuse cap exceeded (${Math.round(reusedCap * 100)}%)`,
        ),
      );
      continue;
    }

    // ── Claim binding: per-scene sourced assets never spill to other scenes ──
    if (asset.claimSceneId != null) {
      const target = scenes.find((s) => s.id === asset.claimSceneId);
      // #1353: the scene's own kind, so both the pool verdict and the admission
      // rule ask the question the second pass was allowed to answer. Same
      // input as the trigger above (assetNeed/voiceover/sourceRef), so the
      // three cannot disagree.
      const claimKind = target ? classifyClaimKind(target) : CLAIM_KIND.NEWS;
      const pool = poolFor(asset.claimSceneId, claimKind);
      const band = classifyRelevance(asset.relevanceScore, { threshold });
      let reason = null;
      let relevanceExtra = null;
      if (!target) {
        reason = `claim scene ${asset.claimSceneId} not found`;
      } else if (!isRelevanceAdmitted(asset, { threshold, claimKind })) {
        // #294: keep the three outcomes distinct. A missing score is a tool
        // failure, not evidence about the image; a borderline score may have
        // been closed by the second-pass subject check; and a scene whose
        // whole pool sits under the bar is unsatisfiable, not "unmet".
        relevanceExtra = {
          relevanceBand: band,
          poolVerdict: pool.verdict,
          poolCeiling: pool.ceiling,
        };
        if (asset.relevanceCheck) relevanceExtra.relevanceCheck = asset.relevanceCheck;
        if (band === RELEVANCE_BAND.UNAVAILABLE) {
          reason =
            "VLM relevance unavailable (analysis failed or score unparseable) — fail-closed, not a content verdict (宁缺毋滥)";
          reason +=
            pool.verdict === POOL_VERDICT.UNAVAILABLE
              ? "; scene pool unavailable (no parseable score) — escalate to B-roll/human"
              : `; scene pool ceiling ${pool.ceiling} (other candidates scored)`;
        } else {
          reason = `VLM relevance ${asset.relevanceScore} below threshold ${threshold} (${band})`;
          // #1360: once a check ran, its outcome is the fact to report —
          // including a failed check (null verdict), which is "unavailable",
          // not "never attempted". #1353 widens the trigger to the low band
          // for evergreen scenes, so the outcome is reported for any band
          // below a pass, not just borderline.
          if (asset.relevanceCheck) {
            reason += `; second-pass subject check: ${asset.relevanceCheck.verdict ?? "unavailable"}`;
          }
          if (pool.verdict === POOL_VERDICT.UNSATISFIABLE) {
            reason += `; scene pool ceiling ${pool.ceiling} — unsatisfiable, escalate to B-roll/human`;
          }
        }
      } else if (isRejectedFor(asset, target)) {
        reason = `scene ${target.id} mediaReject rejected this asset`;
      } else if (
        assignedSceneIds.has(target.id) ||
        target.media ||
        NO_MEDIA_TYPES.has(target.visualType)
      ) {
        reason = `claim scene ${target.id} unavailable (occupied/manual media/no-media type)`;
      } else if (target.visualType === "hook" && (asset.score || 0) < HOOK_MIN_SCORE) {
        reason = `hook gates not met (score>=${HOOK_MIN_SCORE})`;
      }

      if (reason) {
        result.push(unassignedEntry(asset, reason, relevanceExtra ?? {}));
        continue;
      }

      const vt = target.visualType;
      const containBand = hasContainBand(target);
      // #1075: a `contain` verdict may only be written where the renderer has
      // somewhere to put the letterbox (a band, or a text-free fullscreen
      // frame). Anywhere else the picture would sit inside a full-frame
      // container behind the text block, so the verdict degrades to cover.
      const containAllowed = allowsContainFit(target);
      const containDowngraded = asset.fit === "contain" && !containAllowed;
      const admittedBy = admissionSource(asset, { threshold, claimKind });
      const media = {
        type: asset.type,
        path: asset.path,
        source: asset.source || asset.from || undefined,
        // #1030: animation is assigned below, once media.fit is resolved, so
        // a hook that composes to `contain` is seen by the content-aware seam.
        // #1305: scrim from the shared table, and written at the SAME point —
        // its value depends on media.fit (media-led: 0.15 contain / 0.5 cover),
        // so computing it in this literal would judge a fit that is not set yet.
      };
      // Composition default (#963): a third-party landscape source is shown
      // whole (contain) where the renderer has the contain band. Cover into
      // the 1080x1309 media band keeps only ~46% of a 16:9 source's width, and
      // the user's 2026-10-26/2026-11-01 decision is that third-party content
      // must survive intact. Portrait/square sources keep cover (filling the
      // frame costs them no content). A hook is composed from the pack's
      // declared body, or from its own source aspect when there is none.
      if (vt === "hook") {
        media.fit = hookFitFor(asset);
      } else if (landscape && containBand) {
        // Deliberately `containBand`, not `containAllowed`: #963 decided that a
        // third-party landscape source goes contain only where a band exists,
        // and a fullscreen scene is cover under that same decision (the picture
        // fills the frame). The fullscreen exemption in `allowsContainFit`
        // protects a verdict that already exists; it does not extend the
        // default.
        media.fit = "contain";
      } else if (asset.fit && !isVideo) {
        // Images keep the VLM/crop verdict (cover or contain). #1075: except
        // `contain` on a layout with no band — there it degrades to cover and
        // cropFocus still applies. Videos are decided by the landscape rule
        // above; portrait/square keep cover, so a portrait contain verdict is
        // intentionally not applied (#963 scope).
        media.fit = containDowngraded ? "cover" : asset.fit;
      }
      // #1030 / #357: single content-aware seam for every written animation.
      // A talking head keeps its own motion (`none`); charts, screenshots and
      // contained images stay still (`fade`); cover stills keep ken-burns.
      media.animation = selectAnimationForAsset(asset, media.fit);
      if (asset.cropFocus) media.cropFocus = asset.cropFocus;
      // chartEntry's upscale opt-out must survive into scene.media — the
      // render-stage safety net reads media.upscale, not the entry (#1382:
      // Real-ESRGAN drops tiles on line-art charts). A string value is a
      // strategy request (`"resample"` = deterministic kernel, #1399); `false`
      // stays the full opt-out.
      if (asset.upscale === false) media.upscale = false;
      else if (typeof asset.upscale === "string") media.upscale = asset.upscale;
      if (isVideo && VOLUME_RECOMMENDATIONS[vt]) media.volume = VOLUME_RECOMMENDATIONS[vt].video;

      result.push({
        sceneId: target.id,
        sceneName: target.name,
        visualType: vt,
        media,
        analysis: asset.focusAnalysis ? { focusAnalysis: asset.focusAnalysis } : undefined,
        assetScore: asset.score || 0,
        source: asset.source || asset.from || "unknown",
        attribution: asset.attribution || null,
        status: "assigned",
        // A contain verdict with no band to land in (the hook's composition
        // fit goes through hookFitFor instead, so a hook never reaches this).
        ...(containDowngraded ? { fitDowngraded: true } : {}),
        ...makeRelevance({
          score: asset.relevanceScore,
          // A chart-pin asset carries no VLM judgment; recording source "vlm"
          // next to admittedBy "chart-pin" would contradict the audit trail.
          source: admittedBy === "chart-pin" ? RELEVANCE_SOURCE.CHART_PIN : RELEVANCE_SOURCE.VLM,
          reason: asset.relevanceReason,
          reused,
          band,
          admittedBy,
        }),
        ...(asset.relevanceCheck ? { relevanceCheck: asset.relevanceCheck } : {}),
      });
      assignedSceneIds.add(target.id);
      assignedPaths.add(asset.path);
      acceptedTotal++;
      if (reused) acceptedReused++;
      continue;
    }

    // ── #297 fail-closed: no claim binding → no VLM relevance ──
    // Contract + incident rationale live in the JSDoc above; the slot is
    // left empty for mediaStrategy "asset-then-broll" to fill downstream.
    result.push(
      unassignedEntry(
        asset,
        "no claim binding — no VLM relevance available, fail-closed (宁缺毋滥)",
      ),
    );
    continue;
  }

  return result;
}

/**
 * Convert a keyword to a filename-safe slug.
 *
 * @param {string} keyword
 * @returns {string} Slugified keyword
 */
export function slugifyKeyword(keyword) {
  if (!keyword) return "";
  // Remove possessive apostrophes, then remove non-alphanumeric/CJK chars
  return keyword
    .replace(/['']/g, "")
    .replace(/[^\w\u4e00-\u9fff\u3040-\u30ff]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
}

/**
 * Build a filename from source, keyword, index, and extension.
 *
 * @param {string} source - Source name (e.g., "ithome")
 * @param {string} keyword - Search keyword
 * @param {number} index - Asset index (1-based)
 * @param {string} ext - File extension without dot (e.g., "jpg")
 * @returns {string} Filename like "ithome-unitree-01.jpg"
 */
export function buildFilename(source, keyword, index, ext) {
  const slug = slugifyKeyword(keyword);
  const paddedIndex = String(index).padStart(2, "0");
  return `${source}-${slug}-${paddedIndex}.${ext}`;
}

/**
 * Build the JSON report structure.
 *
 * @param {string} content - Content slug
 * @param {string[]} keywords - Searched keywords
 * @param {Array} assets - Downloaded assets
 * @param {Array} failed - Failed sources
 * @param {Array} skipped - Skipped sources
 * @param {Object} [extra] - Optional extra fields (e.g., { aiAnalysis })
 * @returns {Object} Report object
 */
export function buildReport(content, keywords, assets, failed, skipped, extra = {}) {
  const report = {
    schemaVersion: ASSET_REPORT_SCHEMA_VERSION,
    searchedAt: new Date().toISOString(),
    content,
    keywords,
    totalAssets: assets.length,
    assets,
    failed,
    skipped,
  };
  if (extra.aiAnalysis) {
    report.aiAnalysis = extra.aiAnalysis;
  }
  return report;
}

// ─── AI Analysis integration ───

/**
 * Analyze downloaded assets using the VLM in a single semantic merge call.
 *
 * Pipeline phases (T06 fix: pre-filter before focus detection):
 *   Phase 1: Pre-filter (free) — rebalanced scoreCandidate technical score (0-70)
 *             Assets with technicalScore < 30 → hard gate, skip detectFocus + VLM
 *   Phase 2: Focus detection (OpenCV, ~0.5s/asset) → closeFocusDetector
 *             Only runs on assets that survived pre-filter
 *   Phase 3a: VLM deep analysis — single analyzeAssetSemantics call per asset
 *             Stores: description, subjects, contentKind, fit, criticalEdgeText
 *   Phase 3b: Semantic re-scoring — uses VLM subjects + description for relevance
 *
 * Does NOT call closeVisualAnalyzer() — the caller is responsible for closing
 * the VLM process after all phases are complete.
 *
 * Writes asset-analysis.json artifact to outputDir/{contentSlug}/ (if both provided).
 * If contentSlug is not provided, writes to outputDir/ directly (backward compat).
 *
 * @param {Array} assets - Downloaded assets (each must have path and type)
 * @param {Object} [opts] - Options
 * @param {string} [opts.outputDir] - Base directory to write asset-analysis.json
 * @param {string} [opts.contentSlug] - Content slug for artifact isolation
 * @param {string} [opts.model] - VLM model ID (for artifact metadata)
 * @returns {Promise<Array<{path: string, description: string, success: boolean, analysisTimeMs: number}>>}
 */
/**
 * Run an async fn over items with bounded concurrency (#189).
 * Results keep input order regardless of completion order.
 * Individual failures propagate to Promise.all — callers wrap per-item
 * errors inside fn (Phase 3a degrades per asset instead of rejecting).
 *
 * @template T, R
 * @param {T[]} items
 * @param {number} limit
 * @param {(item: T, index: number) => Promise<R>} fn
 * @returns {Promise<R[]>}
 */
async function mapWithConcurrency(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  const workerLoop = async () => {
    while (true) {
      const i = next++;
      if (i >= items.length) return;
      results[i] = await fn(items[i], i);
    }
  };
  const workerCount = Math.max(1, Math.min(limit, items.length));
  await Promise.all(Array.from({ length: workerCount }, workerLoop));
  return results;
}

/**
 * #414 window plan — pure. Mirrors `bench/keyframe/window_plan.py::plan_windows`
 * with `cuts = []` (production has no cut detector, so boundary snapping
 * degenerates to the equal split).
 *
 * Returns [{ window: {startMs, endMs, sampleFps} }] in plan order, contiguous
 * and covering [0, durationMs]. The caller emits `window` (singular) when the
 * plan is a single entry, `windows` otherwise.
 *
 * Invariants (pinned by tests):
 *   - L_i / (b_i − 1) ≤ gapFloor for every window (the ≤8 s blind-spot line);
 *   - ceil(L_i × sampleFps) === b_i (extract_frames emits exactly the budget);
 *   - Σ budgets never truncates coverage: the plan spans [0, dur] with no gap.
 *
 * @param {number} durationMs - probed duration, > 0
 * @param {{budgetMax:number, gapFloor:number, minSpacing:number, minBudget:number, spanMaxMs:number}} cfg
 */
export function buildWindowPlan(durationMs, cfg) {
  const { budgetMax, gapFloor, minSpacing, minBudget, spanMaxMs } = cfg;
  if (!(durationMs > 0)) return [];
  // Math.round semantics for positive values (half away from zero), matching
  // the Python mirror's _js_round.
  const jsRound = (x) => Math.floor(x + 0.5);
  const n = Math.max(1, Math.ceil(durationMs / spanMaxMs - 1e-9));
  // Equal-split edges in ms; pin the ends so the plan covers [0, dur] exactly.
  const edgeMs = Array.from({ length: n + 1 }, (_, i) => Math.round((durationMs * i) / n));
  edgeMs[0] = 0;
  edgeMs[n] = durationMs;
  return Array.from({ length: n }, (_, i) => {
    const startMs = edgeMs[i];
    const endMs = edgeMs[i + 1];
    const lengthS = (endMs - startMs) / 1000;
    const floorB = Math.max(
      minBudget,
      Math.min(budgetMax, Math.ceil(lengthS / gapFloor - 1e-9) + 1),
    );
    const capB = Math.max(floorB, Math.min(budgetMax, Math.floor(lengthS / minSpacing + 1e-9) + 1));
    const proportional = jsRound((budgetMax * n * lengthS) / (durationMs / 1000));
    const budget = Math.max(floorB, Math.min(capB, proportional));
    return { budget, window: { startMs, endMs, sampleFps: budget / lengthS } };
  });
}

export async function analyzeAssets(assets, opts = {}) {
  const {
    analyzeAssetSemantics,
    detectFocus,
    closeFocusDetector,
    getVlmModelId,
    getVlmVideoInput,
  } = await import("./visual-analyzer.mjs");
  const { probeMedia, probeImageDimensions } = await import("./media-probe.mjs");

  if (!assets || assets.length === 0) return [];

  const outputDir = opts.outputDir || null;
  const modelId = opts.model || getVlmModelId();
  const contentDir = opts.contentDir || null;
  const contentSlug = opts.contentSlug || null;
  // Claims map: sceneId -> { voiceover, assetNeed } — claim-bound assets are
  // analyzed with the scene-claim prompt so the VLM judges relevance.
  const claimsMap = new Map(
    (Array.isArray(opts.claims) ? opts.claims : []).map((c) => [c.sceneId, c]),
  );

  // ── Phase 1: Pre-filter (free — runs before expensive focus detection) ──
  // T06 fix: move pre-filter before detectFocus so OpenCV doesn't waste 0.5s
  // on assets that will be skipped anyway.
  //
  // #1304: the shape gate reads real pixel dimensions, and at this point most
  // images have none — `resolution` only exists on sources that report it
  // (Pexels and friends), and focus detection deliberately runs after this
  // gate. One ffprobe per image (~60ms) buys the shape verdict; leaving it
  // unmeasured costs a ~45s VLM call per banner, which is what the 2026-11-13
  // batch did. A file that cannot be probed stays unmeasured and is kept.
  for (const asset of assets) {
    if (asset.type !== "image") continue;
    if (asset.width > 0 && asset.height > 0) continue;
    // Semgrep flags this `join` as path traversal. The input is not
    // attacker-controlled: `asset.path` is written by our own download layer
    // (`buildFilename`) and `contentDir` is the CLI's `--content` slug, which
    // must name a real directory under `content/` for the run to have started.
    // Phase 2 below resolves the identical expression, so suppressing keeps
    // the two call sites byte-identical instead of inventing a second scheme.
    // nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal
    const absPath =
      contentDir && !isAbsolute(asset.path) ? join(contentDir, asset.path) : asset.path;
    const dims = probeImageDimensions(absPath);
    if (dims) {
      asset.width = dims.width;
      asset.height = dims.height;
    }
  }
  const analyzableAssets = [];
  for (const asset of assets) {
    if (!asset.path) continue;
    const keyword = asset.searchKeyword || "";
    const { technicalScore, lowConfidence, judgedByMetadata, rejectedBy, rejectReason } =
      preFilterCandidate(asset, keyword);
    asset.technicalScore = technicalScore;
    asset.lowConfidence = lowConfidence;
    // #547: false means the metadata could not judge this asset, so the score is
    // uninformative and the VLM decides. The artifact keeps that verdict so a
    // reader does not mistake a sub-threshold score for "passed the gate".
    asset.judgedByMetadata = judgedByMetadata;
    // #1304: name which gate fired — "low-confidence" and "decoration-shaped"
    // are different findings and a reader triaging the artifact needs to know.
    if (rejectedBy) {
      asset.rejectedBy = rejectedBy;
      if (rejectReason) asset.rejectReason = rejectReason;
    }
    if (lowConfidence) {
      console.log(
        rejectedBy === "shape"
          ? `  ⏭️  Skipping decoration-shaped asset (pre-filter): ${asset.path} (${rejectReason})`
          : `  ⏭️  Skipping low-confidence asset (pre-filter): ${asset.path} (score: ${technicalScore})`,
      );
    } else {
      if (!judgedByMetadata && technicalScore < PRE_DOWNLOAD_FILTER_THRESHOLD) {
        console.log(
          `  🔍 Metadata can't judge this asset (score: ${technicalScore}) — kept for visual judgment: ${asset.path}`,
        );
      }
      analyzableAssets.push(asset);
    }
  }

  // Guard: if all assets are lowConfidence, skip focus detection + VLM entirely
  if (analyzableAssets.length === 0) {
    console.log("  ⏭️  All assets failed pre-filter — skipping focus detection + VLM");
  }

  // #963: seed dimensions from search metadata before the real measurements
  // overwrite them (focus frame for images, ffprobe for videos). The artifact
  // and the composition rule both read width/height; a source that only
  // reported `resolution` should not audit as null — including rows the
  // pre-filter skipped, which still appear in asset-analysis.json.
  for (const asset of assets) {
    if (asset.width > 0 && asset.height > 0) continue;
    const dims = parseResolutionDimensions(asset.resolution);
    if (dims) {
      asset.width = dims.width;
      asset.height = dims.height;
    }
  }

  // ── Phase 2: Focus detection (medium cost ~0.5s/asset) — only for survivors ──
  // Resolve relative paths using contentDir when provided (P0-1 fix).
  // Results are content-addressed cached (#100): key = source fingerprint +
  // analyzer version. Degraded results (transient dependency/read failures)
  // are not cached so a rerun retries detection.
  if (analyzableAssets.length > 0) {
    const { computeFocusCacheKey, getCachedFocusResult, writeCachedFocusResult } =
      await import("./focus-cache.mjs");
    const focusCacheDir = contentDir ? join(contentDir, ".focus-cache") : null;
    const focusCacheDisabled = process.env.FOCUS_CACHE_DISABLED === "1";
    try {
      for (const asset of analyzableAssets) {
        if (!asset.path) continue;
        const absPath =
          contentDir && !isAbsolute(asset.path) ? join(contentDir, asset.path) : asset.path;
        let focus = null;
        let focusKey = null;
        if (focusCacheDir && !focusCacheDisabled) {
          try {
            focusKey = await computeFocusCacheKey({ filePath: absPath });
            const cached = getCachedFocusResult(focusCacheDir, focusKey);
            if (cached) {
              focus = cached.data;
              console.log(`  💾 Focus cache hit: ${absPath}`);
            }
          } catch {
            // Cache read problems never block detection (unreadable file → miss)
          }
        }
        if (!focus) {
          const focusStart = Date.now();
          focus = await detectFocus(absPath);
          // Failure policy (#100): never pin a transient degraded result.
          if (focusCacheDir && !focusCacheDisabled && focus?.status !== "degraded" && focusKey) {
            writeCachedFocusResult(focusCacheDir, focusKey, {
              data: focus,
              meta: { durationMs: Date.now() - focusStart },
            });
          }
        }
        asset.focusAnalysis = focus;
        // #963: record the analyzer's own frame dimensions for images so the
        // composition rule and the artifact have real numbers even when the
        // search metadata omitted resolution.
        if (asset.type === "image" && focus?.frame?.width > 0 && focus?.frame?.height > 0) {
          asset.width = focus.frame.width;
          asset.height = focus.frame.height;
        }
      }
    } finally {
      await closeFocusDetector();
    }
  }

  // ── Phase 2.5: Probe video assets + compute time windows (#414 window plan) ──
  // For video assets only: call probeMedia to get duration, then build the
  // #414 window plan (mirrors bench/keyframe/window_plan.py::plan_windows,
  // the #391 recall-knee design that replaced the #360 duration tiers).
  //
  // The plan is a FRAMES-mode device (#542 L2): it exists to bound how much
  // video a frame-extracting engine sees per call. A native-video engine
  // (videoInput="native", the configured default) consumes the file itself —
  // mlx_vlm samples it at the processor's declared fps/frame cap — so the
  // plan is not built and no window/windows reach the analyzer. The Q&A bench
  // measured that switch on the full 276-question set: native+transcript
  // 83.0% vs the loader grid's 83.0% (McNemar p=1.000) and +6.9pp over the
  // production-shaped MiniCPM arm (p=0.0094). The code below is kept for
  // frames-mode engines (--engine minicpm).
  //
  // Window count: n = ceil(D / 248) — a single VLM call can hold the 8 s
  // blind-spot floor only while its window is ≤ (BUDGET_MAX − 1) × GAP_FLOOR
  // = 31 × 8 s; the even in-window grid spaces points by L/(b−1), so the span
  // cap must subtract the closing endpoint. Internal boundaries are equal
  // splits: production has no cut detector, so the bench's cut-snapping
  // degenerates to the equal split (the #414 geometry acceptance holds for the
  // equal-split + budget combination either way).
  //
  // Per-window budget: b_i = clamp(round(BUDGET_MAX × n × L_i / D), floor_i, cap_i)
  //   floor_i = max(MIN_BUDGET, min(BUDGET_MAX, ceil(L_i / GAP_FLOOR) + 1))
  //     — the +1 is what makes L/(b−1) ≤ GAP_FLOOR hold when the floor binds;
  //   cap_i   = max(floor_i, min(BUDGET_MAX, floor(L_i / MIN_SPACING) + 1))
  //     — duration-aware cap (#18.1.1): keeps in-window cadence ≥ 1.0 s so a
  //       short asset is not over-sampled into near-duplicate frames; the 8 s
  //       floor wins whenever the two conflict (a denser grid beats a blind
  //       spot). MIN_SPACING = 1.0 s is the sweep's "free" point: recall and
  //       blind spot unchanged, redundancy back to uniform_32's level.
  //
  // The budget is realised as sampleFps = b_i / L_i, so the window object
  // shape stays {startMs, endMs, sampleFps} and extract_frames emits exactly
  // b_i frames (n = ceil(span × fps)).
  //
  // ≤248 s → n = 1: emits `window` (singular), not `windows` — structure
  // preserved from the #360 single-window shape (S1).
  // probeMedia failure / missing duration → default 8s single window (S4
  // fail-open, unchanged behavior, no throw).
  const DEFAULT_WINDOW_END_MS = 8000; // matches MAX_VIDEO_SECONDS in vlm_analyzer.py
  const DEFAULT_SAMPLE_FPS = 1.0;
  const BUDGET_MAX = 32; // per-window frame budget (#391 recall knee)
  const GAP_FLOOR = 8; // max blind spot inside a window, seconds
  const MIN_SPACING = 1.0; // duration-aware cap: min in-window cadence, seconds
  const MIN_BUDGET = 4;
  const WINDOW_SPAN_MAX_MS = (BUDGET_MAX - 1) * GAP_FLOOR * 1000; // 248 s

  const framesMode = getVlmVideoInput() === "frames";

  for (const asset of analyzableAssets) {
    if (asset.type !== "video") continue;

    const absPath =
      contentDir && !isAbsolute(asset.path) ? join(contentDir, asset.path) : asset.path;

    const probe = probeMedia(absPath);
    const durationMs = probe?.durationMs;

    // #963: persist the probed dimensions independently of duration — the
    // allocator is pure and cannot probe, and the composition default has to
    // know whether the source is landscape. probeMedia reports the stream's
    // stored width/height, so swap a 90°/270° rotation to the orientation a
    // viewer actually sees; otherwise a portrait phone clip reads as landscape.
    if (probe?.width > 0 && probe?.height > 0) {
      const rotated = Math.abs(probe.rotation ?? 0) % 180 === 90;
      asset.width = rotated ? probe.height : probe.width;
      asset.height = rotated ? probe.width : probe.height;
    }

    if (durationMs > 0) {
      // #360: persist the probed duration (previously computed then discarded)
      asset.durationMs = durationMs;
      // #542 L3: the probe's audio fact gates transcription (a silent asset
      // has nothing to decode). Only persisted when the probe actually said
      // something — undefined keeps the fail-open "try anyway" path.
      if (typeof probe?.hasAudio === "boolean") {
        asset.hasAudio = probe.hasAudio;
      }
      if (!framesMode) continue; // native engine — no window plan (#542 L2)
      const plan = buildWindowPlan(durationMs, {
        budgetMax: BUDGET_MAX,
        gapFloor: GAP_FLOOR,
        minSpacing: MIN_SPACING,
        minBudget: MIN_BUDGET,
        spanMaxMs: WINDOW_SPAN_MAX_MS,
      });
      if (plan.length === 1) {
        // n = 1 — single window covering [0, dur], same shape as before
        asset.window = plan[0].window;
      } else {
        asset.windows = plan.map((w) => w.window);
      }
    } else if (framesMode) {
      // probeMedia failed — use default window, sourceMode will be "degraded"
      asset.window = { startMs: 0, endMs: DEFAULT_WINDOW_END_MS, sampleFps: DEFAULT_SAMPLE_FPS };
    }
  }

  // ── Phase 3a: VLM semantic analysis (concurrent, cache-backed — #189) ──
  const report = [];

  const { getVlmConcurrency } = await import("./visual-analyzer.mjs");
  const { computeCacheKey, getCachedResult, writeCachedResult } = await import("./vlm-cache.mjs");

  const vlmConcurrency = Math.max(1, getVlmConcurrency());
  const cacheDir = contentDir ? join(contentDir, ".vlm-cache") : null;
  const cacheDisabled = process.env.VLM_CACHE_DISABLED === "1";

  const analyzeOne = async (asset, i) => {
    // Resolve to absolute path for VLM subprocess, keeping asset.path relative (P0-1 fix)
    const absPath =
      contentDir && !isAbsolute(asset.path) ? join(contentDir, asset.path) : asset.path;

    const startTime = Date.now();
    console.log(`  🔍 Analyzing: ${absPath}... (${i + 1}/${analyzableAssets.length})`);

    const claimInfo = asset.claimSceneId != null ? claimsMap.get(asset.claimSceneId) : null;
    // Crop hint (#198 Item 3): a prior cropFocus (adopted asset) wins, else
    // the Phase 2 saliency centroid when it would anchor the Phase 3b crop —
    // so the VLM judges fit/criticalEdgeText on the framing the viewer will
    // actually see instead of a center crop the crop decision may override.
    const { saliencyCropHint } = await import("./crop-decision.mjs");
    const cropHint = asset.cropFocus ?? saliencyCropHint(asset.focusAnalysis);

    // A1 transcript (#542 L3): ASR text is prompt content for video assets.
    // It is the one lever that survived every Q&A-bench ablation (+3.6pp on
    // the native arm, p=0.087 over the 276-question set), so the semantics
    // call carries it. Fail-open: a missing whisper-cli/model or a failed
    // decode leaves it null and the analysis runs on vision alone — a
    // transcript is an upgrade, never a gate. Silent assets are skipped from
    // the probe's own `hasAudio` (stock b-roll has no speech to decode).
    let transcript = null;
    let transcriptGuard = null;
    if (asset.type === "video" && asset.hasAudio !== false) {
      const { transcribeVideo } = await import("./video-understand.mjs");
      // Per-asset temp dir: concurrent analyzeOne calls must not clobber each
      // other's audio.wav/transcript.json (ADR-0020 pattern, same as the TTS
      // quality gate). Nothing here is needed after the prompt is built.
      const asrDir = mkdtempSync(join(tmpdir(), "asset-sourcer-asr-"));
      try {
        const asr = await transcribeVideo(absPath, { outputDir: asrDir });
        if (asr?.fullText) {
          transcript = asr.fullText;
          transcriptGuard = asr.guard ?? null;
        }
      } catch (err) {
        console.warn(`  ⚠️  Transcription failed for ${absPath}: ${err.message}`);
      } finally {
        rmSync(asrDir, { recursive: true, force: true });
      }
    }

    // #360: segmented assets (>30s tier) carry a multi-window plan instead of
    // a single window — the Python side loops + merges. #542 L2: a
    // native-video engine gets no window/windows at all (Phase 2.5 skips the
    // plan for it), so this collapses to claim/crop/transcript.
    const analyzeOpts = {
      ...(asset.windows ? { windows: asset.windows } : asset.window ? { ...asset.window } : {}),
      ...(claimInfo ? { claim: claimInfo } : {}),
      ...(cropHint ? { cropFocus: cropHint } : {}),
      ...(transcript ? { transcript } : {}),
    };
    const hasAnalyzeOpts = Object.keys(analyzeOpts).length > 0;

    // Cache lookup (#189): key = promptVersion + model + file fingerprint + window/claim.
    // Key is computed once and reused for the write below (avoids hashing twice).
    // #360: the multi-window plan is key material too (S5 — a different plan
    // is a different temporal coverage, never a stale hit).
    let semantics = null;
    let cacheHit = false;
    let cacheKey = null;
    if (cacheDir && !cacheDisabled) {
      try {
        cacheKey = await computeCacheKey({
          filePath: absPath,
          model: modelId,
          window: asset.window,
          windows: asset.windows,
          claim: claimInfo,
          cropFocus: cropHint ?? null,
          transcript,
        });
        const cached = getCachedResult(cacheDir, cacheKey);
        if (cached) {
          semantics = cached.data;
          cacheHit = true;
          console.log(
            `  💾 Cache hit: ${absPath} (model=${cached.meta.model || "unknown"}, analyzed ${cached.meta.generatedAt || "unknown"})`,
          );
        }
      } catch {
        // Cache read problems never block analysis (unreadable file → miss)
      }
    }

    if (!cacheHit) {
      let success = false;
      try {
        // Pass window opts for video assets; omit for images (backward compat)
        semantics = hasAnalyzeOpts
          ? await analyzeAssetSemantics(absPath, analyzeOpts)
          : await analyzeAssetSemantics(absPath);
        success = !!(semantics.description && semantics.description.length > 0);
      } catch (err) {
        console.warn(`  ⚠️  Analysis failed for ${absPath}: ${err.message}`);
        semantics = {
          description: "",
          subjects: [],
          contentKind: null,
          fit: null,
          criticalEdgeText: null,
          relevance: null,
          relevanceReason: null,
          subjectMatch: null,
          subjectMatchReason: null,
        };
      }
      // Persist successful raw VLM output; failed/degraded runs are not cached
      // so a rerun retries inference instead of pinning the degraded result.
      // #100: entries use the unified envelope — meta records model, duration,
      // escalation and versions for observability (acceptance: scheduling
      // order visible in logs/meta).
      if (cacheDir && !cacheDisabled && success && cacheKey) {
        // writeCachedResult warns-and-continues on file errors and refuses
        // non-ok results internally, so no caller-side error handling.
        writeCachedResult(cacheDir, cacheKey, {
          data: { ...semantics },
          meta: {
            model: modelId,
            durationMs: Date.now() - startTime,

            sourceMode: semantics.sourceMode ?? null,
          },
        });
      }
    }

    // ── Phase 3a-2: second-pass subject check (#294, #1360) ──
    // A 40-59 first-pass score is not a verdict: the claim prompt asks whether
    // the asset depicts the claim's specific event, which a topically correct
    // stock image cannot do. Ask the narrower, answerable question once —
    // "is the visible subject the thing the scene is about?" — and record the
    // answer. Only an explicit `match` can admit the asset downstream; a
    // failed or unparseable check is recorded as a null verdict (closed).
    // #1360: videos take the same path. "A video's score is already a
    // whole-clip judgment" was true and irrelevant — a whole-clip judgment is
    // exactly what lands a topically-right clip at 40-59, so the exclusion
    // turned the borderline band into a dead end for every video candidate.
    // No window is forwarded: with none, BOTH engines already read the whole
    // asset — the native engine samples the file itself, and the frames engine
    // goes through mlx_vlm's resolve_video_inputs (uniform across the clip,
    // subsampled to max_frames). A window would cut that coverage down to one
    // slice, and on the native engine it would drop the call to frame stills
    // (#542 L2). The check stays ONE verdict over the asset, never per window.
    let relevanceCheck = null;
    if (
      claimInfo &&
      SECOND_PASS_TYPES.has(asset.type) &&
      // #1353: an evergreen claim has no event to depict, so the subject check
      // is the right question at every band below a pass — not only in 40–59.
      needsSecondPass(
        { relevanceScore: semantics.relevance },
        { claimKind: classifyClaimKind(claimInfo) },
      )
    ) {
      let checkSemantics = null;
      let checkError = null;
      let checkKey = null;
      if (cacheDir && !cacheDisabled) {
        try {
          checkKey = await computeCacheKey({
            filePath: absPath,
            model: modelId,
            claim: claimInfo,
            cropFocus: cropHint ?? null,
            relevanceCheck: true,
          });
          const cached = getCachedResult(cacheDir, checkKey);
          if (cached) {
            checkSemantics = cached.data;
            console.log(`  💾 Subject-check cache hit: ${absPath}`);
          }
        } catch {
          // Cache read problems never block the check (unreadable file → miss)
        }
      }
      if (!checkSemantics) {
        try {
          checkSemantics = await analyzeAssetSemantics(absPath, {
            claim: claimInfo,
            relevanceCheck: true,
            ...(cropHint ? { cropFocus: cropHint } : {}),
          });
          // Only a committed verdict is cacheable — a degraded response is a
          // tool failure, and a rerun should retry rather than pin it.
          if (cacheDir && !cacheDisabled && checkKey && checkSemantics?.subjectMatch) {
            writeCachedResult(cacheDir, checkKey, {
              data: { ...checkSemantics },
              meta: {
                model: modelId,
                durationMs: Date.now() - startTime,
                sourceMode: null,
              },
            });
          }
        } catch (err) {
          console.warn(`  ⚠️  Subject check failed for ${absPath}: ${err.message}`);
          checkError = err?.message ?? String(err);
          checkSemantics = null;
        }
      }
      relevanceCheck = checkSemantics?.subjectMatch
        ? {
            verdict: checkSemantics.subjectMatch,
            // #990: `subjectMatchReason` is the #294 check's own explanation.
            // Pre-rename .vlm-cache entries still carry it as `reason`; reading
            // that legacy key here keeps cached explanations alive without
            // reviving the retired semantics field (no cache bump needed — the
            // verdict and every decision field are unchanged).
            reason: checkSemantics.subjectMatchReason ?? checkSemantics.reason ?? null,
          }
        : {
            verdict: null,
            reason:
              checkError ?? checkSemantics?.error ?? "subject check returned no parseable verdict",
          };
      console.log(
        `  🔎 Subject check: ${absPath} → ${relevanceCheck.verdict ?? "unavailable"}${relevanceCheck.reason ? ` (${relevanceCheck.reason})` : ""}`,
      );
    }

    // Store VLM fields on asset (replaces old aiDescription/aiFit/aiFitReason)
    asset.description = semantics.description;
    asset.subjects = semantics.subjects;
    asset.contentKind = semantics.contentKind;
    asset.fit = semantics.fit;
    asset.criticalEdgeText = semantics.criticalEdgeText;
    // #990: the retired image-semantics `reason` is no longer stored — #334
    // folded its explanation into criticalEdgeText.
    // Relevance gate inputs — null relevance means fail-closed downstream.
    // NOTE: `relevance` is the VLM output contract (visual-analyzer.mjs /
    // vlm_analyzer.py); `relevanceScore` is the asset/entry contract consumed
    // by assignAssetsToScenes + makeRelevance. Mapping stays here on purpose.
    asset.relevanceScore = semantics.relevance ?? null;
    asset.relevanceReason = semantics.relevanceReason ?? null;
    // #294: the second-pass verdict lives beside the score, never replacing
    // it — the numeric score stays the first pass's honest reading, and the
    // patch entry records which path admitted the asset.
    if (relevanceCheck) {
      asset.relevanceCheck = relevanceCheck;
    }
    // Store window and sourceMode for video assets (T6; #360 adds windows)
    if (semantics.window) {
      asset.window = semantics.window;
    }
    if (semantics.windows) {
      asset.windows = semantics.windows;
    }
    if (semantics.sourceMode) {
      asset.sourceMode = semantics.sourceMode;
    }
    // A1 provenance (#542 L3): transcriptChars comes back from the Python side
    // (proof the transcript reached the prompt, not just the request) and the
    // guard report records whether the ASR repetition guard fired. Recorded on
    // every video asset — null means "no transcript in this analysis", which
    // is a fact a reviewer needs, not a gap to infer.
    if (asset.type === "video") {
      asset.transcriptChars = semantics.transcriptChars ?? null;
      asset.transcriptGuard = transcriptGuard;
    }

    const analysisTimeMs = Date.now() - startTime;

    return {
      path: absPath,
      description: semantics.description,
      success: cacheHit ? true : !!(semantics.description && semantics.description.length > 0),
      analysisTimeMs,
    };
  };

  const reportEntries = await mapWithConcurrency(analyzableAssets, vlmConcurrency, analyzeOne);
  report.push(...reportEntries);

  // ── Phase 3b: Crop Decision (deterministic geometry) ──
  // For each landscape image asset, evaluate 9:16 cover crop candidates
  // using focus detection data. Select best safe crop or fall back to contain.
  const { selectBestCrop, TARGET_ASPECT } = await import("./crop-decision.mjs");

  for (const asset of analyzableAssets) {
    if (asset.type !== "image") continue; // video crop not supported

    // Need focusAnalysis.frame to determine aspect ratio
    const focus = asset.focusAnalysis;
    if (!focus?.frame?.width || !focus?.frame?.height) continue;

    const sourceAspect = focus.frame.width / focus.frame.height;
    // #1040: shared with Phase 3a's saliencyCropHint so both stages solve for
    // the same 9:16 framing instead of each owning a copy of the ratio.
    const targetAspect = TARGET_ASPECT;

    // Only run crop decision for landscape images (source wider than target)
    if (sourceAspect <= targetAspect) continue;

    const decision = selectBestCrop({
      sourceAspect,
      targetAspect,
      protectedRegions: focus.protectedRegions || [],
      saliency: focus.saliency || { available: false, dispersion: 0, centroid: [0.5, 0.5] },
      frame: focus.frame,
    });

    asset.cropDecision = decision;

    if (decision.status === "safe" && decision.cropFocus) {
      asset.cropFocus = decision.cropFocus;
      // Only override fit to "cover" if VLM didn't already say "contain"
      // (VLM's "contain" based on seeing the cropped image takes priority)
      if (!asset.fit || asset.fit !== "contain") {
        asset.fit = "cover";
      }
    } else if (decision.status === "unsafe") {
      asset.fit = "contain";
    }
    // indeterminate → leave cropFocus and fit unset (defaults apply)
  }

  // ── Write asset-analysis.json artifact ──
  // P1-3: isolate by content slug — write to outputDir/{contentSlug}/ when both provided
  if (outputDir) {
    const artifactDir = contentSlug ? join(outputDir, contentSlug) : outputDir;
    const artifact = {
      version: 1,
      analyzedAt: new Date().toISOString(),
      model: modelId,
      assets: assets
        .filter((a) => a.path)
        .map((a) => ({
          path: a.path,
          type: a.type,
          searchKeyword: a.searchKeyword || null,
          technicalScore: a.technicalScore || null,
          lowConfidence: a.lowConfidence || false,
          // #547: false = the metadata could not judge this asset (no keyword, or
          // no descriptive title); the score is uninformative and the VLM decides.
          judgedByMetadata: a.judgedByMetadata ?? null,
          // #1304: which pre-filter gate dropped this candidate, and why. Both
          // rejections write `lowConfidence: true`, so without this pair the
          // artifact reads "low confidence" for a 304×128 banner — a different
          // finding with a different fix. null = survived the pre-filter.
          rejectedBy: a.rejectedBy ?? null,
          rejectReason: a.rejectReason ?? null,
          description: a.description || "",
          subjects: a.subjects || [],
          contentKind: a.contentKind || null,
          fit: a.fit || null,
          // #963: the source dimensions the allocator saw. They decide the
          // landscape default, so the artifact has to record them — otherwise
          // a surprising `contain`/`cover` in media-patch has no audit trail.
          width: a.width ?? null,
          height: a.height ?? null,
          landscape: isLandscapeAsset(a),
          criticalEdgeText: a.criticalEdgeText || null,
          // #990: the retired image-semantics `reason` key is not written.
          relevanceScore: a.relevanceScore ?? null,
          relevanceReason: a.relevanceReason ?? null,
          focusAnalysis: a.focusAnalysis || null,
          cropDecision: a.cropDecision || null,
          cropFocus: a.cropFocus || null,
          durationMs: a.durationMs ?? null, // #360: probed duration persisted
          window: a.window || null,
          windows: a.windows || null, // #360: multi-window plan (segmented)
          sourceMode: a.sourceMode || null,
          // #542 L3: A1 transcript provenance (null = analysis ran without one)
          transcriptChars: a.transcriptChars ?? null,
          transcriptGuard: a.transcriptGuard ?? null,
        })),
    };

    const artifactPath = join(artifactDir, "asset-analysis.json");
    const dir = dirname(artifactPath);
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }
    writeFileSync(artifactPath, JSON.stringify(artifact, null, 2) + "\n", "utf8");
  }

  return report;
}

// ─── API Source search & download ───

/**
 * Search an API source for candidates.
 *
 * @param {Object} source - Source definition { name, searchUrl, authHeader, parseResponse }
 * @param {string} keyword - Search keyword
 * @param {string|null} apiKey - API key (null = skip)
 * @returns {Promise<Array>} Candidates array
 */
export async function searchApiSource(source, keyword, apiKey) {
  if (source.requiresApiKey && !apiKey) {
    return [];
  }

  const headers = {};
  if (source.authHeader && apiKey) {
    headers[source.authHeader] = source.authValue ? source.authValue(apiKey) : apiKey;
  }
  if (source.userAgent) {
    headers["User-Agent"] = source.userAgent;
  }

  const url = source.searchUrl(keyword, apiKey);
  try {
    const resp = await fetch(url, { headers });
    if (!resp.ok) return [];
    const data = await resp.json();
    return source.parseResponse(data, keyword);
  } catch {
    return [];
  }
}

/**
 * Download an asset from a URL.
 *
 * @param {string} url - Direct download URL
 * @param {string} destPath - Destination file path
 * @param {Object} [headers] - Optional request headers
 * @returns {Promise<{success: boolean, path?: string, error?: string}>}
 */
export async function downloadAsset(url, destPath, headers = {}) {
  try {
    // Check if file already exists
    if (existsSync(destPath)) {
      return { success: true, path: destPath, skipped: true };
    }

    const resp = await fetch(url, { headers });
    if (!resp.ok) {
      return { success: false, error: `HTTP ${resp.status}` };
    }

    const buffer = Buffer.from(await resp.arrayBuffer());

    // Check file size — reject if <1KB (likely corrupt)
    if (buffer.length < 1024) {
      return { success: false, error: "File too small (<1KB), likely corrupt" };
    }

    // Ensure directory exists
    const dir = dirname(destPath);
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }

    writeFileSync(destPath, buffer);
    return { success: true, path: destPath };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

// ─── yt-dlp search & download ───

/**
 * Parse yt-dlp --print search output into video candidates.
 *
 * Template: `%(id)s\t%(title)s\t%(duration)s` with REAL tab separators
 * (yt-dlp 2026.07.04 emits the template's `\t` literally, #180 — the old
 * parser split on tabs and every candidate degenerated into id=<whole line>,
 * url=<...>\t<title> garbage, title=""). Missing fields print as "NA".
 * Lines without a real tab separator (legacy literal-`\t` output) are
 * skipped rather than smuggled into the id.
 *
 * @param {string|null} output - Raw yt-dlp stdout
 * @param {string} platform - "bilibili" or "youtube"
 * @returns {MediaCandidate[]}
 */
export function parseYtdlpSearchOutput(output, platform) {
  if (!output || typeof output !== "string") return [];
  const lines = output.trim().split("\n").filter(Boolean);
  const out = [];
  for (const line of lines) {
    const parts = line.split("\t");
    if (parts.length < 2) continue; // no real separator — legacy/garbage line
    const id = parts[0];
    if (!id || id === "NA") continue;
    // Rejoin middle fields so titles containing a real tab keep their text
    // (the old parser's one robustness win worth keeping).
    const rawTitle = parts.length > 3 ? parts.slice(1, -1).join("\t") : parts[1];
    const rawDuration = parts[parts.length - 1];
    const title = rawTitle === "NA" ? "" : rawTitle;
    const duration = Number.parseFloat(rawDuration);
    const url =
      platform === "bilibili"
        ? `https://www.bilibili.com/video/${id}`
        : `https://www.youtube.com/watch?v=${id}`;
    out.push({
      title,
      url,
      ...(Number.isFinite(duration) ? { duration } : {}),
      type: "video",
      id,
    });
  }
  return out;
}

/**
 * Build the yt-dlp argv shared by the sync and async search paths.
 *
 * @param {string} keyword
 * @param {"youtube"|"bilibili"} platform
 * @returns {string[]}
 */
export function buildYtdlpSearchArgs(keyword, platform) {
  const searchUrl = platform === "bilibili" ? `bilisearch:${keyword}` : `ytsearch10:${keyword}`;
  // Bilibili flat entries carry no title in yt-dlp 2026.07.04 (id/url only,
  // #180) — the relevance gate would reject every candidate on an empty title.
  // Non-flat search with an item cap returns real titles/durations at ~3s.
  const modeArgs =
    platform === "bilibili" ? ["--playlist-items", "1-6", "--no-warnings"] : ["--flat-playlist"];
  const proxy = resolveYtdlpProxy();
  return [
    "--cookies-from-browser",
    ytdlpCookieSource(),
    "--user-agent",
    YTDLP_BROWSER_UA,
    ...modeArgs,
    ...(proxy ? ["--proxy", proxy] : []),
    "--print",
    "%(id)s\t%(title)s\t%(duration)s",
    searchUrl,
  ];
}

/**
 * Search for videos using yt-dlp.
 *
 * @param {string} keyword - Search keyword
 * @param {string} platform - "youtube" or "bilibili"
 * @returns {Array} Candidates array
 */
export function searchYtdlp(keyword, platform) {
  // T2: Guard against unsupported platforms.
  // Previously, non-bilibili platforms silently fell through to YouTube search,
  // producing videos with wrong source attribution (e.g., YouTube videos labeled as xhs).
  // The whitelist lives in the registry (#325 consolidated a private duplicate).
  if (!SUPPORTED_YTDLP_PLATFORMS.has(platform)) {
    return [];
  }

  // Persistent 412 backoff (#ytdlp-guard): bilibili 412s are a rate-limit
  // penalty that outlives sessions — skip the call entirely while penalized.
  const domain = ytdlpDomain(platform, "search");
  if (ytdlpGate(domain)) {
    return [];
  }

  try {
    // argv, never a shell string: `keyword` is externally-derived text (it
    // comes from scene-data claims, which are distilled from scraped news), so
    // a headline carrying shell metacharacters must not reach a shell. Same
    // treatment #319's sweep gave the other measurement paths.
    const output = execFileSync(resolveYtdlpBin(), buildYtdlpSearchArgs(keyword, platform), {
      encoding: "utf8",
      timeout: 120000,
    });

    const candidates = parseYtdlpSearchOutput(output, platform);
    ytdlpRecordSuccess(domain);
    return candidates;
  } catch (e) {
    // 412 = upstream rate-limit penalty (yt-dlp #5083/#14830) — record it so
    // every yt-dlp call for this domain (this session or the next) backs off.
    if (matchYtdlp412(e)) {
      ytdlpRecord412(domain);
    }
    warnMissingYtdlp(e);
    return [];
  }
}

const execFileAsync = promisify(execFile);

/**
 * Async twin of {@link searchYtdlp} for the bounded search pool (#1627 T2).
 *
 * `execFileSync` blocks the event loop, so a semaphore around it could not
 * overlap two searches. Every gate, argv and parse step is shared with the
 * sync path; only the process wait is asynchronous.
 *
 * @param {string} keyword
 * @param {"youtube"|"bilibili"} platform
 * @returns {Promise<Array>}
 */
export async function searchYtdlpAsync(keyword, platform) {
  if (!SUPPORTED_YTDLP_PLATFORMS.has(platform)) {
    return [];
  }

  const domain = ytdlpDomain(platform, "search");
  if (ytdlpGate(domain)) {
    return [];
  }

  try {
    const { stdout } = await execFileAsync(
      resolveYtdlpBin(),
      buildYtdlpSearchArgs(keyword, platform),
      {
        encoding: "utf8",
        timeout: 120000,
        maxBuffer: 16 * 1024 * 1024,
      },
    );
    const candidates = parseYtdlpSearchOutput(stdout, platform);
    ytdlpRecordSuccess(domain);
    return candidates;
  } catch (e) {
    if (matchYtdlp412(e)) {
      ytdlpRecord412(domain);
    }
    warnMissingYtdlp(e);
    return [];
  }
}

/**
 * Download a video clip using yt-dlp.
 *
 * @param {string} url - Video URL
 * @param {string} destPath - Destination file path
 * @returns {{ success: boolean, path?: string, error?: string }}
 */
export function downloadYtdlp(url, destPath) {
  // Check if file already exists
  if (existsSync(destPath)) {
    return { success: true, path: destPath, skipped: true };
  }

  // Persistent 412 backoff — cache hits above still work during a penalty.
  const domain = ytdlpDomain(url);
  if (ytdlpGate(domain)) {
    return { success: false, error: `yt-dlp 412 backoff active for ${domain} — skipped` };
  }

  // Ensure directory exists
  const dir = dirname(destPath);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }

  // argv, never a shell string: `url` is externally-derived (it comes out of
  // search results parsed from yt-dlp's own output), so it must not reach a
  // shell. Same treatment as searchYtdlp above (#319's argv direction).
  //
  // #324: --download-sections delegates the fetch to ffmpeg, which reads only
  // a lowercase http_proxy. Pass the proxy to yt-dlp, and (#329) put it in the
  // child env as well so the ffmpeg leg does not depend on upstream repeating
  // the injection; the probe in ytdlp-guard's tests pins the yt-dlp→ffmpeg hop.
  const proxyEnv = ytdlpProxyEnv();
  const proxy = proxyEnv.http_proxy;
  const args = [
    // #328: every platform reads the firefox plaintext cookie store, so the
    // Keychain-backed chrome store (and its blocking prompt) is off the path.
    "--cookies-from-browser",
    ytdlpCookieSource(),
    "--user-agent",
    YTDLP_BROWSER_UA,
    "-f",
    "best[height<=720][ext=mp4]/best[height<=720]/bestvideo[height<=720]+bestaudio/best",
    "--max-filesize",
    "20M",
    "--download-sections",
    brollSectionSpec(),
    // #405: measured serial pacing shared with the video-downloaders adapter
    // and the bench downloader (`YTDLP_PACING` in ytdlp-guard.mjs).
    ...ytdlpPacingArgs(),
    // #324: --download-sections delegates the fetch to ffmpeg, which only
    // reads a lowercase http_proxy — hand yt-dlp the proxy explicitly.
    ...(proxy ? ["--proxy", proxy] : []),
    "-o",
    destPath,
    url,
  ];

  // #323 review: clear stale suffixed siblings (orphaned `<dest>.mp4.webm`
  // from pre-fix failed runs) so the resolver only sees THIS run's output.
  removeYtdlpStaleOutput(destPath);

  // #405: serial gap between downloads in this process. The first item never
  // waits; gate hits and cache hits above return before this (no request).
  paceYtdlpItem();

  try {
    execFileSync(resolveYtdlpBin(), args, {
      encoding: "utf8",
      timeout: 120000,
      stdio: ["pipe", "pipe", "pipe"],
      env: { ...process.env, ...proxyEnv },
    });

    // #323: yt-dlp appends the real container extension when the -o template's
    // extension doesn't match the final format (webm-only source lands at
    // `<dest>.mp4.webm`) — resolve the actual output before declaring loss.
    const produced = resolveYtdlpOutputPath(destPath);
    if (!produced) {
      return { success: false, error: "yt-dlp completed but file not found" };
    }

    const stat = statSync(produced);
    if (stat.size < 1024) {
      return { success: false, error: "Downloaded file too small (<1KB)" };
    }

    ytdlpRecordSuccess(domain);
    return { success: true, path: produced };
  } catch (e) {
    const stderr = e.stderr?.toString()?.substring(0, 200) ?? "";
    warnMissingYtdlp(e);
    // 412 penalty box — record before the generic classifications below.
    if (matchYtdlp412(e)) {
      ytdlpRecord412(domain);
      return { success: false, error: `yt-dlp 412 rate limit (${domain}) — backoff recorded` };
    }
    // Detect login requirement
    if (stderr.toLowerCase().includes("login")) {
      return { success: false, error: "needs auth" };
    }
    return { success: false, error: e.message?.substring(0, 200) || "yt-dlp failed" };
  } finally {
    // #405: the gap is measured from completion, and a failed attempt still
    // spent requests upstream — stamp it so the next item paces.
    endYtdlpItem();
  }
}

// ─── Source definitions (imported from source-registry) ───
//
// API_SOURCES, YTDLP_SOURCES, CDP_SOURCES, and SOURCE_ATTRIBUTIONS are now
// derived from source-registry.mjs capabilities. The source-registry is the
// single source of truth; these arrays are backward-compatible adapters that
// flatten capabilities.images / capabilities.videos into the flat shape
// expected by searchApiSource(), searchCdpSource(), and searchYtdlp().

/**
 * Flatten a source's capabilities.images (API method) into the flat shape
 * expected by searchApiSource().
 */
function flattenImageApiSource(source) {
  const cap = source.capabilities.images;
  return {
    name: source.name,
    label: source.label,
    type: "image",
    requiresApiKey: cap.requiresApiKey,
    apiKeyEnv: cap.apiKeyEnv,
    authHeader: cap.authHeader,
    authValue: cap.authValue,
    userAgent: cap.userAgent,
    searchUrl: cap.searchUrl,
    parseResponse: cap.parseResponse,
  };
}

/**
 * Flatten a source's capabilities.videos (API method) into the flat shape
 * expected by searchApiSource().
 */
function flattenVideoApiSource(source) {
  const cap = source.capabilities.videos;
  return {
    name: source.name,
    label: source.label,
    type: "video",
    requiresApiKey: cap.requiresApiKey,
    apiKeyEnv: cap.apiKeyEnv,
    authHeader: cap.authHeader,
    authValue: cap.authValue,
    userAgent: cap.userAgent,
    searchUrl: cap.searchUrl,
    parseResponse: cap.parseResponse,
  };
}

/**
 * Flatten a source's capabilities.images (CDP method) into the flat shape
 * expected by searchCdpSource().
 */
function flattenCdpImageSource(source) {
  const cap = source.capabilities.images;
  return {
    name: source.name,
    label: source.label,
    url: cap.url,
    imageScript: cap.imageScript,
    imageFallbackScript: cap.imageFallbackScript,
  };
}

/**
 * Flatten a source's capabilities.videos (ytdlp method) into the flat shape
 * expected by searchYtdlp() and downloadYtdlp().
 */
function flattenYtdlpVideoSource(source) {
  const cap = source.capabilities.videos;
  return {
    name: source.name,
    label: source.label,
    platform: cap.platform,
    locale: source.locale || null,
    type: "video",
    cookieRequired: cap.cookieRequired || false,
  };
}

/**
 * API source definitions — derived from source-registry capabilities.
 * Sources with capabilities.images.method === "api" are image API sources.
 * Sources with capabilities.videos.method === "api" are video API sources.
 * Lorem Picsum is excluded (deleted — returns random images).
 */
export const API_SOURCES = ALL_SOURCES.filter(
  (s) =>
    (s.capabilities?.images?.method === "api" || s.capabilities?.videos?.method === "api") &&
    s.name !== "lorem_picsum",
).map((s) => {
  if (s.capabilities.images) return flattenImageApiSource(s);
  return flattenVideoApiSource(s);
});

/**
 * yt-dlp source definitions — derived from source-registry capabilities.
 * Sources with capabilities.videos.method === "ytdlp".
 */
export const YTDLP_SOURCES = ALL_SOURCES.filter(
  (s) => s.capabilities?.videos?.method === "ytdlp",
).map(flattenYtdlpVideoSource);

/**
 * CDP source definitions — derived from source-registry capabilities.
 * Sources with capabilities.images.method === "cdp".
 */
export const CDP_SOURCES = ALL_SOURCES.filter((s) => s.capabilities?.images?.method === "cdp").map(
  flattenCdpImageSource,
);

/**
 * CDP video source definitions — derived from source-registry capabilities.
 * Sources with capabilities.videos.method === "cdp" (#183).
 */
export const CDP_VIDEO_SOURCES = ALL_SOURCES.filter(
  (s) => s.capabilities?.videos?.method === "cdp" && s.capabilities.videos.videoScript,
).map((s) => ({
  name: s.name,
  label: s.label,
  url: s.capabilities.videos.url,
  videoScript: s.capabilities.videos.videoScript,
  // #314: carry auth metadata so the video search path runs the same login
  // gate as the article path (douyin).
  needsAuth: !!s.capabilities.videos.needsAuth,
  loginCheckScript: s.capabilities.videos.loginCheckScript || null,
  // #1004: false when candidate URLs carry short-lived credentials (xhs
  // xsec_token) — a cached result set is stale on the next run.
  cacheable: s.capabilities.videos.cacheable !== false,
}));

/**
 * Union of every source the run can consult, with its media capabilities.
 *
 * This is the SSOT for source yield assertions (#779): it derives from the
 * same arrays the search phases execute, so a newly registered source cannot
 * silently miss its yield assertion. `conditional` is true only when EVERY
 * phase that contributes the source is Tier 3 (i.e. it is not also an
 * API/CDP/yt-dlp source) — a Tier-3-only engine legitimately does not run
 * when Tier 1+2 already cover the scenes.
 *
 * @returns {Array<{source: string, capabilities: Array<"image"|"video">, conditional: boolean}>}
 */
export function buildExpectedYieldSources() {
  const bySource = new Map();
  const add = (source, capability, tier3 = false) => {
    if (!source) return;
    const entry = bySource.get(source) || { capabilities: new Set(), onlyTier3: true };
    if (capability === "image" || capability === "video") entry.capabilities.add(capability);
    if (!tier3) entry.onlyTier3 = false;
    bySource.set(source, entry);
  };

  for (const source of API_SOURCES) add(source.name, source.type);
  for (const source of YTDLP_SOURCES) add(source.name, "video");
  for (const source of CDP_SOURCES) add(source.name, "image");
  for (const source of CDP_VIDEO_SOURCES) add(source.name, "video");
  for (const engine of IMAGE_SEARCH_ENGINES) add(engine.name, "image", true);

  return [...bySource.entries()]
    .map(([source, entry]) => ({
      source,
      capabilities: ["image", "video"].filter((capability) => entry.capabilities.has(capability)),
      conditional: entry.onlyTier3,
    }))
    .sort((a, b) => (a.source < b.source ? -1 : a.source > b.source ? 1 : 0));
}

/**
 * Build attribution object for an asset.
 *
 * For sources with `dynamicAttribution: true` (e.g., Wikimedia), the `attributionRequired`
 * field is determined per-asset based on the file's license. CC-BY and CC-BY-SA require
 * attribution; Public Domain does not. The `licenseInfo` from `fetchWikimediaLicense()`
 * should be passed as `asset.licenseInfo`.
 */
export function buildAttribution(source, asset) {
  const attr = SOURCE_ATTRIBUTIONS[source];
  if (!attr) return null;

  // For dynamic-attribution sources, determine attributionRequired from license info
  let attributionRequired = attr.logoRequired; // Static sources: logoRequired implies attribution
  let license = attr.license;

  if (attr.dynamicAttribution && asset.licenseInfo) {
    // Use per-file license data
    license = asset.licenseInfo.license || license;
    // CC-BY, CC-BY-SA, CC-BY-ND, CC-BY-NC, CC-BY-NC-SA all require attribution
    // Public Domain, CC0 do not
    const licLower = license.toLowerCase();
    attributionRequired =
      asset.licenseInfo.attributionRequired ||
      licLower.includes("cc-by") ||
      licLower.includes("cc by") ||
      licLower.includes("gfdl") ||
      (licLower.includes("cc") && !licLower.includes("cc0") && !licLower.includes("public domain"));
  }

  return {
    text: attr.text({ ...asset, license }),
    source,
    author: asset.author || asset.licenseInfo?.author || undefined,
    license,
    url: asset.sourceUrl || asset.url || undefined,
    logoRequired: attr.logoRequired,
    attributionRequired,
  };
}

// ─── T04 (#56): Cached-image flow ───

/**
 * Regex to detect logos, avatars, icons, placeholders, spinners, and data URI
 * images in image URLs. Case-insensitive match on common non-content image
 * patterns; `data:image` covers WeChat 1x1 SVG placeholders whose
 * viewBox-derived naturalWidth defeats pixel filters (#128).
 */
const LOGO_ICON_REGEX =
  /logo|avatar|icon|placeholder|spinner|favicon|badge|button|sprite|data:image/i;

/**
 * Check if a URL points to a logo, avatar, icon, or other non-content image.
 *
 * @param {string} url - Image URL to check
 * @returns {boolean} true if URL matches logo/icon pattern
 */
export function isLogoOrIcon(url) {
  if (!url || typeof url !== "string") return true;
  return LOGO_ICON_REGEX.test(url);
}

/**
 * Check if a title contains any of the given keywords.
 * Case-insensitive substring match.
 *
 * @param {string} title - Article/source title
 * @param {string[]} keywords - Keywords to match
 * @returns {boolean} true if any keyword appears in title
 */
export function hasKeywordMatch(title, keywords) {
  if (!title || !keywords || keywords.length === 0) return false;
  const lower = title.toLowerCase();
  return keywords.some((kw) => lower.includes(kw.toLowerCase()));
}

/**
 * Load cached image URLs from trending-topics.json.
 *
 * Reads the trending-topics.json file produced by trend discovery (Stage 1),
 * extracts images from topics whose title matches any of the given keywords.
 * Images are filtered to exclude logos/icons.
 *
 * Scenario #6: File doesn't exist → returns empty array, normal search proceeds.
 *
 * @param {string} filePath - Path to trending-topics.json
 * @param {string[]} keywords - Asset search keywords to match against topic titles
 * @returns {Array<{url: string, sourceArticle: string|null, sourceTitle: string}>}
 */
/**
 * Normalize a Stage 1 cached image for the Stage 4 score, filter, and
 * attribution pipeline. The trend topic title supplies the only reliable
 * relevance metadata for a cached URL, while the article URL remains
 * provenance rather than an asset source identifier.
 */
export function toCachedImageCandidate(candidate) {
  return {
    ...candidate,
    title: candidate?.sourceTitle || candidate?.title || "",
    source: "cached",
    type: "image",
  };
}

export function loadCachedImages(filePath, keywords) {
  if (!filePath || !existsSync(filePath)) return [];
  if (!keywords || keywords.length === 0) return [];

  try {
    const content = readFileSync(filePath, "utf8");
    const data = JSON.parse(content);
    const results = [];

    // Iterate all topic categories
    const categories = data.topics || {};
    for (const category of Object.values(categories)) {
      if (!Array.isArray(category)) continue;
      for (const topic of category) {
        // Check if topic title matches any keyword
        if (!hasKeywordMatch(topic.title, keywords)) continue;

        // Extract images from topic
        const images = topic.images || [];
        for (const img of images) {
          if (!img.url) continue;
          // Filter out logos/icons (scenario #7)
          if (isLogoOrIcon(img.url)) continue;

          results.push({
            url: img.url,
            sourceArticle: img.sourceArticle || null,
            sourceTitle: topic.title,
          });
        }
      }
    }

    return results;
  } catch (e) {
    // #199 2.4: silent [] here used to hide a corrupt/renamed-schema cache —
    // trend discovery (trends-utils.mjs buildOutputJson) owns this file's
    // shape (topics[].images[].{url, sourceArticle}); surface why it was unusable.
    console.warn(`⚠️  trending-topics.json unreadable, ignoring cached images: ${e.message}`);
    return [];
  }
}

/**
 * SVE (#114): Normalize a cached media candidate from media-cache.json
 * for the score, filter, and download pipeline.
 *
 * The sourceTitle (from metadata.ogTitle or topic title) supplies the
 * relevance metadata, while sourceArticle is provenance.
 */
export function toCachedMediaCandidate(candidate) {
  return {
    ...candidate,
    title: candidate?.sourceTitle || candidate?.title || "",
    source: "cached-media",
    type: candidate?.type || "image",
  };
}

/**
 * SVE (#114): Load cached media from a media-cache.json file.
 *
 * Reads entries from detail-page media extraction (extract-media.mjs),
 * filters by keyword match on metadata.ogTitle or sourceUrl context,
 * and returns a flat array of image + video candidates.
 *
 * File missing → empty array. Malformed → empty array. No keyword
 * match → empty array. All gracefully degrading.
 *
 * @param {string} filePath - Path to media-cache.json
 * @param {string[]} keywords - Keywords to filter entries by
 * @returns {MediaCandidate[]}
 */
export function loadCachedMedia(filePath, keywords) {
  if (!filePath || !existsSync(filePath)) return [];
  if (!keywords || keywords.length === 0) return [];

  try {
    const content = readFileSync(filePath, "utf8");
    const data = JSON.parse(content);
    const results = [];

    const entries = Array.isArray(data.entries) ? data.entries : [];
    for (const entry of entries) {
      // Check if entry matches any keyword
      const matchText = [entry?.metadata?.ogTitle || "", entry?.sourceUrl || ""].join(" ");
      if (!hasKeywordMatch(matchText, keywords)) continue;

      // Extract images
      const images = Array.isArray(entry.images) ? entry.images : [];
      for (const img of images) {
        if (!img || !img.url) continue;
        if (isLogoOrIcon(img.url)) continue;
        results.push({
          url: img.url,
          type: "image",
          sourceArticle: entry.sourceUrl || null,
          sourceTitle: entry.metadata?.ogTitle || "",
        });
      }

      // Extract videos
      const videos = Array.isArray(entry.videos) ? entry.videos : [];
      for (const vid of videos) {
        if (!vid || !vid.url) continue;
        results.push({
          url: vid.url,
          type: "video",
          sourceArticle: entry.sourceUrl || null,
          sourceTitle: entry.metadata?.ogTitle || "",
        });
      }

      // Extract og:image as additional image candidate
      if (entry.metadata?.ogImage) {
        if (!isLogoOrIcon(entry.metadata.ogImage)) {
          results.push({
            url: entry.metadata.ogImage,
            type: "image",
            sourceArticle: entry.sourceUrl || null,
            sourceTitle: entry.metadata?.ogTitle || "",
          });
        }
      }
    }

    return results;
  } catch {
    return [];
  }
}

/**
 * Generate a credits section for TikTok description.
 *
 * Includes assets where:
 * - `logoRequired=true` (e.g., Pixabay API terms require showing their logo)
 * - OR `attributionRequired=true` (e.g., Wikimedia CC-BY/CC-BY-SA requires attribution)
 *
 * Sources with neither flag (Pexels, Unsplash, Coverr, YouTube, news sites) are
 * tracked internally in `output/asset-report.json` but not surfaced to TikTok.
 */
export function buildCreditsSection(assets) {
  const lines = [];
  const seen = new Set();
  for (const a of assets) {
    if (!a.attribution) continue;
    // Include if logo required OR attribution required (CC-BY etc.)
    if (!a.attribution.logoRequired && !a.attribution.attributionRequired) continue;
    const key = a.attribution.source + (a.attribution.author || "");
    if (seen.has(key)) continue;
    seen.add(key);
    lines.push(a.attribution.text);
  }
  if (lines.length === 0) return "";
  return "\n\n--- Credits ---\n" + lines.join("\n") + "\n--- /Credits ---";
}

/**
 * Fetch license metadata for a Wikimedia Commons file.
 * Uses the imageinfo API with iiprop=extmetadata to get license, author, etc.
 *
 * @param {string} fileTitle - File title like "File:Example.jpg"
 * @returns {Promise<{license: string, author: string, attributionRequired: boolean, licenseUrl: string} | null>}
 */
export async function fetchWikimediaLicense(fileTitle) {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(fileTitle)}&prop=imageinfo&iiprop=extmetadata&format=json`;
  try {
    const resp = await fetch(url, {
      headers: { "User-Agent": "ChinaAINews/1.0 (contact@china-ai.news)" },
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    const pages = data.query?.pages || {};
    const firstPage = Object.values(pages)[0];
    const ext = firstPage?.imageinfo?.[0]?.extmetadata;
    if (!ext) return null;
    return {
      license: ext.LicenseShortName?.value || "Unknown",
      author: ext.Artist?.value?.replace(/<[^>]+>/g, "").trim() || undefined,
      attributionRequired: ext.AttributionRequired?.value === "true",
      licenseUrl: ext.LicenseUrl?.value || undefined,
    };
  } catch {
    return null;
  }
}

// ─── CDP search & download ───

/**
 * Check if CDP proxy is available.
 *
 * @returns {Promise<boolean>}
 */
export async function checkCdpAvailable() {
  try {
    const resp = await fetch("http://localhost:3456/targets");
    return resp.ok;
  } catch {
    return false;
  }
}

// searchCdpSource moved to progressive-search.mjs (#112) — imported at top.

// ─── Env / API key loading ───

/**
 * Load .env.local file and return key-value map.
 * Uses dotenv-style parsing (KEY=VALUE, # comments, quotes).
 *
 * @param {string} envPath - Path to .env.local
 * @returns {Object} Key-value map
 */
export function loadEnvLocal(envPath) {
  const env = {};
  if (!existsSync(envPath)) return env;

  const content = readFileSync(envPath, "utf8");
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const eqIdx = trimmed.indexOf("=");
    if (eqIdx < 0) continue;

    const key = trimmed.substring(0, eqIdx).trim();
    let value = trimmed.substring(eqIdx + 1).trim();
    // Strip quotes
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    env[key] = value;
  }

  return env;
}

/**
 * Get an API key from environment.
 *
 * @param {Object} env - Environment map
 * @param {string} keyName - Env variable name
 * @returns {string|null}
 */
export function getApiKey(env, keyName) {
  return env?.[keyName] || null;
}

// ─── URL dedup helpers (cross-phase Single Visit Extraction) ───

/**
 * Check if a URL has already been downloaded in this run.
 * Returns true if the URL is in the Set — caller should skip the download.
 *
 * @param {string} url - Candidate image/video URL
 * @param {Set<string>} downloadedUrls - Runtime set of already-downloaded URLs
 * @returns {boolean} true if URL was already downloaded (should skip)
 */
export function shouldSkipUrl(url, downloadedUrls) {
  if (!url || typeof url !== "string") return false;
  return downloadedUrls.has(url);
}

/**
 * Mark a URL as downloaded. Called after a successful download so that
 * subsequent phases don't re-download the same URL.
 *
 * @param {string} url - Successfully downloaded URL
 * @param {Set<string>} downloadedUrls - Runtime set to add to
 * @returns {void}
 */
export function markDownloaded(url, downloadedUrls) {
  if (url && typeof url === "string") {
    downloadedUrls.add(url);
  }
}

// ─── Phase download helpers (shared across search phases) ───
// Unify the duplicated download-loop structure in main(): every search phase
// (cached, cached-media, API, yt-dlp, CDP, Tier 3) repeated the preFilter →
// URL dedup → download → tri-branch record pattern. Behavior is line-for-line
// equivalent to the original hand-written branches.

/**
 * Pre-download filter gate. Records a skip when the candidate's technicalScore
 * is below PRE_DOWNLOAD_FILTER_THRESHOLD *and* the metadata describes the content
 * (same hasContentEvidence judgment as the post-download gate, #547). A low score
 * from absent metadata must not discard the candidate before the VLM has seen it.
 *
 * @param {Object} candidate - Candidate to score
 * @param {string} keyword - Keyword used for scoring (searchKeyword || primaryKeyword)
 * @param {string} sourceName - Source label recorded in skipped entries
 * @param {Array} skipped - Skip record array (mutated)
 * @returns {boolean} true when the candidate should be skipped
 */
export function shouldSkipByPreFilter(candidate, keyword, sourceName, skipped) {
  const { technicalScore: preScore, lowConfidence } = preFilterCandidate(candidate, keyword);
  if (lowConfidence && preScore < PRE_DOWNLOAD_FILTER_THRESHOLD) {
    skipped.push({ source: sourceName, reason: `pre-download filter (score: ${preScore})` });
    return true;
  }
  return false;
}

/**
 * Cross-phase URL dedup gate. Records a skip when the candidate URL was
 * already downloaded by an earlier phase.
 *
 * @param {Object} candidate - Candidate with .url
 * @param {Set<string>} downloadedUrls - Runtime downloaded-URL set
 * @param {string} sourceName - Source label recorded in skipped entries
 * @param {Array} skipped - Skip record array (mutated)
 * @returns {boolean} true when the candidate should be skipped
 */
export function shouldSkipByDedup(candidate, downloadedUrls, sourceName, skipped) {
  if (downloadedUrls.has(candidate.url)) {
    skipped.push({ source: sourceName, reason: "URL already downloaded" });
    return true;
  }
  return false;
}

/**
 * #249: Handle a rate-limited CDP search failure.
 *
 * The rate limiter (rate-limiter.mjs) now skips navigations whose hourly-cap
 * wait exceeds SKIP_WAIT_MS instead of blocking — cdpNewTab surfaces that as
 * RateLimitedSkipError and the CDP search helpers rethrow it. This helper
 * records "which source skipped which keyword" into the media report's
 * skipped list and logs a visible line; the caller then continues with the
 * next source.
 *
 * @param {unknown} err - Error caught around the search call
 * @param {Object} ctx
 * @param {string} ctx.sourceName - Source name recorded in skipped entries
 * @param {string} ctx.keyword - Keyword that was being searched
 * @param {Array} ctx.skipped - Skip record array (mutated on true)
 * @param {Console} [ctx.logger] - Console seam (tests)
 * @returns {boolean} true when err was a rate-limit skip (recorded), false
 *   otherwise (caller must handle err itself)
 */
export function recordRateLimitSkip(err, { sourceName, keyword, skipped, logger = console } = {}) {
  const isSkip = err instanceof RateLimitedSkipError || err?.name === "RateLimitedSkipError";
  if (!isSkip) return false;
  const domain = err.domain || "domain";
  skipped.push({
    source: sourceName,
    keyword,
    reason: `rate limited (${domain}) — skipped, other sources continue`,
  });
  logger.warn(`  ⏭️  ${sourceName}: rate limited for "${keyword}" — skipped, trying other sources`);
  return true;
}

/**
 * Render a candidate URL for the report.
 *
 * A `data:` URI carries its entire payload inside the string (#636: Bing news
 * cards lazy-load base64 thumbnails), so the report keeps the scheme and media
 * type only — enough to name the shape, without a base64 body in every line.
 *
 * @param {string} url
 * @returns {string}
 */
function reportableUrl(url) {
  if (typeof url !== "string" || !url.startsWith("data:")) return url;
  const comma = url.indexOf(",");
  return comma === -1 ? "data:" : `${url.slice(0, comma)},…`;
}

/**
 * Download a scored candidate and record the outcome (success / skipped /
 * failed). Shared tri-branch record logic for every search phase in main().
 *
 * @param {Object} candidate - Scored candidate ({ url, score, type, ... })
 * @param {Object} opts
 * @param {string} opts.destPath - Absolute destination path
 * @param {string} opts.contentDir - Content dir (passed to downloadCandidate)
 * @param {string} opts.label - Console prefix (e.g. "cached", source name)
 * @param {string} opts.sourceName - Source label recorded in skipped/failed
 * @param {string} opts.keyword - Keyword recorded in failed entries
 * @param {Set<string>} opts.downloadedUrls - Marked on success
 * @param {Array} opts.allAssets - Successful entries (mutated)
 * @param {Array} opts.failed - Hard failures (mutated)
 * @param {Array} opts.skipped - Skips (mutated)
 * @param {Object} [opts.downloadOpts] - Extra downloadCandidate options (e.g. headers)
 * @param {Function} [opts.onDownloaded] - Async hook before push (e.g. Wikimedia license)
 * @returns {Promise<void>}
 */
export async function downloadAndRecord(candidate, opts) {
  const { destPath, contentDir, label, sourceName, keyword } = opts;
  const dl = await downloadCandidate(candidate, {
    destPath,
    contentDir,
    ...(opts.downloadOpts || {}),
  });
  if (dl.success) {
    opts.downloadedUrls.add(candidate.url);
    const entry = {
      ...candidate,
      path: dl.path,
      status: dl.skipped ? "already exists" : "downloaded",
    };
    if (opts.onDownloaded) await opts.onDownloaded(entry, candidate);
    opts.allAssets.push(entry);
    console.log(`    ✅ ${label}: ${basename(destPath)} (score: ${candidate.score})`);
  } else if (dl.skipped) {
    // #636: the URL belongs here too — `non-http-url` is a skip, so without it
    // the report names a reason that no candidate shape can be matched to.
    opts.skipped.push({
      source: sourceName,
      url: reportableUrl(candidate.url),
      reason: dl.error,
    });
    console.log(`    ⏭️  ${label}: ${dl.error}`);
  } else {
    // #636: the failing URL belongs in the entry — without it a report line
    // says "invalid-url" (or any other reason) but not which candidate shape
    // the download chain rejected, which is what forced a re-probe.
    opts.failed.push({
      source: sourceName,
      keyword,
      url: reportableUrl(candidate.url),
      error: dl.error,
    });
    console.log(`    ❌ ${label}: ${dl.error}`);
  }
}

// ─── Main orchestrator ───

/**
 * Persist the optional search cache without letting a filesystem failure abort
 * the already completed media collection.
 */
export function persistSearchResultsCache(searchCachePath, searchCache, logger = console) {
  const cacheSave = saveSearchResultsCache(searchCachePath, searchCache);
  if (cacheSave.success) {
    logger.log(`\n💾 Search cache updated: ${searchCachePath}`);
  } else {
    logger.warn(`\n⚠️  Search cache was not saved: ${cacheSave.error}`);
  }
  return cacheSave;
}

/**
 * Main entry point.
 *
 * Usage: node asset-sourcer.mjs --content unitree [--max-per-source 3] [--no-reuse]
 *
 * `options.contentRoot` / `options.outputRoot` are a test seam (hermetic
 * fixtures); production callers omit them. They do not change the CLI
 * contract or the resolved paths of a normal run.
 *
 * @param {string[]} [args]
 * @param {{contentRoot?: string, outputRoot?: string}} [options]
 */
export async function main(args = process.argv.slice(2), options = {}) {
  // Parse CLI args
  const getArg = (name) => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 && i + 1 < args.length ? args[i + 1] : null;
  };

  const contentSlug = getArg("content");
  const maxPerSource = parseInt(getArg("max-per-source") || String(DEFAULT_MAX_PER_SOURCE), 10);
  const relevanceThreshold = parseFloat(
    getArg("relevance-threshold") || String(DEFAULT_RELEVANCE_THRESHOLD),
  );
  // #779: the yield cutoff is captured at run start so a slow run's own
  // artifacts can never be read back as its baseline.
  const runStartedAt = new Date().toISOString();
  // Only the standalone runner turns drops into a non-zero exit; in-process
  // callers (media-track) stay non-blocking regardless of this flag.
  const strictYield = args.includes("--strict-yield");
  // #1627 T2: one knob for the independent-job pools; `1` is the serial
  // fallback from the spec's Rollback section.
  const sourcingConcurrency = resolveSourcingConcurrency(
    process.env.SHORT_VIDEO_SOURCING_CONCURRENCY,
  );

  // #1627 T1: wall-clock attribution for the sourcing step. Collection is
  // additive (no search/scoring/download behaviour changes) and the file write
  // only warns, so a metrics failure can never fail a run.
  const sourcingTiming = createSourcingTiming({
    enabled: process.env.SHORT_VIDEO_SOURCING_METRICS !== "0",
  });
  sourcingTiming.start("setup");

  if (!contentSlug) {
    console.error(
      "Usage: node asset-sourcer.mjs --content <slug> [--max-per-source <n>] [--strict-yield] [--no-reuse]",
    );
    process.exit(1);
  }

  const __filename = fileURLToPath(import.meta.url);
  const __dirname = dirname(__filename);
  const contentRoot = options.contentRoot ?? join(__dirname, "..", "content");
  const outputRoot = options.outputRoot ?? join(__dirname, "..", "output");
  const contentDir = join(contentRoot, contentSlug);
  const assetsDir = join(contentDir, "assets");
  const outputPath = join(outputRoot, "asset-report.json");
  const yieldHistoryPath = join(outputRoot, YIELD_HISTORY_FILE);
  const sourcingSettings = { relevanceThreshold, maxPerSource };

  // #779: seed the baseline ledger from run artifacts that predate this
  // feature, so the first run asserts against real history. Runs before any
  // phase writes, and only reads artifacts older than runStartedAt.
  const yieldBootstrap = bootstrapYieldHistory({
    outputDir: outputRoot,
    historyPath: yieldHistoryPath,
    before: runStartedAt,
  });
  if (!yieldBootstrap.ok) {
    console.warn(`⚠️  Source yield baseline bootstrap skipped: ${yieldBootstrap.error}`);
  } else if (yieldBootstrap.bootstrapped) {
    console.log(`  Source yield: bootstrapped ${yieldBootstrap.entries} historical run record(s)`);
  }

  console.log("🎬 Asset Sourcer");
  console.log("=".repeat(60));
  console.log(`  Content: ${contentSlug}`);

  // Load scene-data if available
  let scenes = [];
  let meta = null;
  const sceneDataPath = join(contentDir, "scene-data.mjs");
  if (existsSync(sceneDataPath)) {
    try {
      const module = await import(pathToFileURL(sceneDataPath).href);
      scenes = module.scenes || [];
      meta = module.meta || null;
      console.log(`  Scene-data: ${scenes.length} scenes loaded`);
    } catch (e) {
      console.warn(`  ⚠️  Failed to load scene-data: ${e.message}`);
    }
  } else {
    console.log("  Scene-data: not found (no claims — zh video pool / CSS fallback apply)");
  }

  // Load meta from separate meta.mjs if not exported by scene-data
  if (!meta) {
    const metaPath = join(contentDir, "meta.mjs");
    if (existsSync(metaPath)) {
      try {
        const metaModule = await import(pathToFileURL(metaPath).href);
        meta = metaModule.meta || null;
      } catch (e) {
        console.warn(`  ⚠️  Failed to load meta.mjs: ${e.message}`);
      }
    }
  }

  // ── Cross-run reuse (#1362) ──
  // The media track is deterministic for unchanged claims. A failed voice
  // track (TTS queue timeout) must not throw away the sourced assignment:
  // matching claim signatures reuse the previous verdicts (assigned *and*
  // unassigned), and only changed/new scenes are searched again. `--no-reuse`
  // forces a full re-source; a changed assignment recipe invalidates every
  // verdict through MEDIA_PATCH_RECIPE_VERSION.
  const patchDir = contentSlug ? join(outputRoot, contentSlug) : outputRoot;
  let sourcingTimingFlushed = false;
  /**
   * Write the timing artifact once (any return path), never throwing.
   *
   * @param {{reused?: boolean, partial?: boolean}} [extra]
   */
  const flushSourcingTiming = (extra = {}) => {
    if (sourcingTimingFlushed) return;
    sourcingTimingFlushed = true;
    const data = sourcingTiming.finish({ contentSlug, runAt: runStartedAt, ...extra });
    writeSourcingTiming(patchDir, data);
  };
  /**
   * #1627 T1: `downloadAndRecord` with a timing probe. Outcome is read from the
   * arrays the call already mutates, so the download paths stay untouched.
   *
   * @param {string} stage
   * @param {object} candidate
   * @param {object} opts
   */
  const recordTimedDownload = async (stage, candidate, opts) => {
    if (!sourcingTiming.enabled) return downloadAndRecord(candidate, opts);
    const began = sourcingTiming.now();
    const failedBefore = opts.failed.length;
    const skippedBefore = opts.skipped.length;
    await downloadAndRecord(candidate, opts);
    const failed = opts.failed.length > failedBefore;
    sourcingTiming.recordDownload({
      stage,
      ms: sourcingTiming.now() - began,
      ok: !failed,
      skipped: !failed && opts.skipped.length > skippedBefore,
    });
  };
  const patchPath = join(patchDir, "media-patch.json");
  const previousPatchRaw = readMediaPatchFile(patchPath);
  const reusePlan = planPatchReuse({
    scenes,
    rawPatch: previousPatchRaw,
    contentDirAbs: contentDir,
    settings: sourcingSettings,
    force: args.includes("--no-reuse"),
  });
  console.log(`  Reuse: ${summarizeReusePlan(reusePlan)}`);

  /**
   * Persist the patch with the metadata that makes the next run reusable.
   *
   * @param {Array<object>} entries
   * @param {Iterable<number>} searchedSceneIds
   */
  const writeMediaPatch = (entries, searchedSceneIds) => {
    mkdirSync(patchDir, { recursive: true });
    writeFileSync(
      patchPath,
      JSON.stringify(
        {
          schemaVersion: MEDIA_PATCH_SCHEMA_VERSION,
          reuse: buildReuseMetadata({
            signatures: reusePlan.signatures,
            searchedSceneIds,
            settings: sourcingSettings,
          }),
          patches: entries,
        },
        null,
        2,
      ) + "\n",
      "utf8",
    );
  };

  if (reusePlan.signatures.size > 0 && reusePlan.stale.length === 0) {
    const removedCount = reusePlan.removedSceneIds.length;
    if (removedCount > 0) {
      // Removing a claim scene leaves its assigned entry and signature behind;
      // prune both so the artifact keeps matching the current pack.
      const mergedPatches = mergePatchEntries({
        scenes,
        previousPatches: reusePlan.previousPatches,
        freshPatches: [],
        reusableSceneIds: reusePlan.reusable.map((entry) => entry.sceneId),
      });
      writeMediaPatch(mergedPatches, nextSearchedSceneIds(reusePlan));
      console.log(
        `♻️  Sourcing skipped: ${reusePlan.reusable.length} scene claim(s) unchanged — pruned ${removedCount} removed claim scene(s) from media-patch.json\n`,
      );
    } else {
      console.log(
        `♻️  Sourcing skipped: ${reusePlan.reusable.length} scene claim(s) unchanged — reusing media-patch.json\n`,
      );
    }
    flushSourcingTiming({ reused: true });
    return { reused: true, reuse: reusePlan, sourceYield: null, strictYield };
  }

  const staleSceneIds = new Set(reusePlan.stale.map((entry) => entry.sceneId));
  const scenesForSourcing = scenes.filter((scene) => staleSceneIds.has(scene.id));

  // Per-scene claims (explicit assetNeed or voiceover-derived, #354). The
  // company-entity fallback pool was retired by #356 (was fail-closed by
  // #297 and only wasted network/compute).
  // Claim-bound candidates are tagged with claimSceneId so they can only be
  // assigned to the scene they were sourced for (spec #130 D3/D7).
  // #1362: a partial reuse run only searches the scenes whose claim changed.
  const { queryGroups, zhQueryGroups, allKeywords, claimCount } =
    buildQueryGroups(scenesForSourcing);
  // #185: international image/API sources append the zh sourceRef groups
  // after the en groups (engines handle CJK; no locale field on these).
  const sourceGroups = [...queryGroups, ...zhQueryGroups];
  // #180: Chinese company pool for zh-CN video sources (bilibili). Empty when
  // no company maps — pickVideoKeywordGroups then keeps the existing groups.
  // #185: video zh pool = scene sourceRef zh keywords (scene-specific, lead)
  // + COMPANY_NAME_ZH company names (fallback). Empty sourceRef pool →
  // company names only (previous behavior unchanged).
  const zhVideoKeywords = mergeZhPools(
    zhQueryGroups.flatMap((g) => g.keywords),
    buildZhVideoKeywords(meta, scenesForSourcing),
  );
  const sceneClaims = extractSceneClaims(scenesForSourcing);
  const primaryKeyword = queryGroups[0]?.keywords[0] || "asset";
  console.log(
    `  Claims: ${claimCount} scene(s) (assetNeed or voiceover-derived) → ${queryGroups.length} query group(s)`,
  );
  console.log(`  Keywords: ${allKeywords.join(", ") || "(none)"}`);

  if (allKeywords.length === 0) {
    // Graceful degradation (spec #130 Scenario row 2): scenes render with
    // CSS fallback instead of aborting the in-process pipeline run.
    console.warn("⚠️  No search queries available (no usable claims).");
    console.warn(
      "   Scenes will render with CSS fallback. Add assetNeed/searchHints to scene-data for per-scene sourcing.",
    );
    // #1362: keep the patch consistent with the current claims. Reused
    // verdicts survive; entries for scenes that no longer carry a claim are
    // dropped (a full run would drop them too). An unloadable/empty
    // scene-data is not evidence that the claims vanished, so keep the
    // previous patch instead of wiping it.
    if (previousPatchRaw && scenes.length > 0) {
      const mergedPatches = mergePatchEntries({
        scenes,
        previousPatches: reusePlan.previousPatches,
        freshPatches: [],
        reusableSceneIds: reusePlan.reusable.map((entry) => entry.sceneId),
      });
      writeMediaPatch(mergedPatches, nextSearchedSceneIds(reusePlan));
      console.log(`   Media patch updated: ${patchPath} (${mergedPatches.length} entries)\n`);
    }
    flushSourcingTiming();
    return { reused: false, reuse: reusePlan, sourceYield: null, strictYield };
  }

  // Load environment
  const envPath = join(__dirname, "..", "..", "..", ".env.local");
  const env = loadEnvLocal(envPath);

  const searchCachePath = join(contentDir, "search-cache.json");
  const searchCache = loadSearchResultsCache(searchCachePath);
  let searchCacheDirty = false;
  // #1649: replay from a pinned cache and never fall back to the network. Two
  // runs then differ only by the behaviour under test (sourcing concurrency),
  // instead of by live search ranking drift.
  const searchCacheOnly = process.env.SHORT_VIDEO_SOURCING_CACHE_ONLY === "1";
  const resolveSearchResults = (sourceName, keyword, search) =>
    searchCacheOnly
      ? getCachedResultsOrEmpty(searchCache, { source: sourceName, keyword })
      : getOrSearchResults(searchCache, { source: sourceName, keyword, search });
  if (searchCacheOnly) {
    console.log("  Search cache: replay-only (live search disabled)");
  }
  console.log(`  Search cache: ${searchCache.entries.length} entries loaded`);

  // A working CDP connection is required only when at least one CDP query is
  // not already cached. This lets fully cached runs proceed without Chrome.
  const cdpSearchRequired =
    !searchCacheOnly &&
    CDP_SOURCES.some((source) =>
      allKeywords.some(
        (keyword) =>
          !getCachedSearchResults(searchCache, {
            source: source.name,
            keyword,
          }),
      ),
    );
  if (cdpSearchRequired) {
    const cdpAvailable = await checkCdpAvailable();
    if (!cdpAvailable) {
      console.error("❌ CDP proxy not available at localhost:3456");
      console.error("   Enable Chrome Remote Debugging + start web-access skill proxy.");
      process.exit(1);
    }
    console.log("  ✅ CDP proxy available");
  } else {
    console.log("  ✅ CDP search results available from cache");
  }
  sourcingTiming.stop("setup");

  const allAssets = [];
  const failed = [];
  const skipped = [];

  // URL-level dedup across all phases (API, yt-dlp, CDP, zh video, claim groups).
  // Prevents re-downloading the same image URL when different search
  // phases return overlapping results (Single Visit Extraction principle).
  const downloadedUrls = new Set();

  // #1627 T2: downloads are independent jobs. The queue keeps one URL or one
  // destination path from being written by two tasks at once and merges each
  // batch back into the target arrays in submission order, so a concurrent
  // phase leaves the report order a serial loop would have produced.
  const downloadQueue = createDownloadQueue({
    concurrency: sourcingConcurrency,
    downloadedUrls,
    execute: (candidate, opts) => recordTimedDownload(opts.stage, candidate, opts),
  });
  // Search-cache persistence is a single-writer resource. `writeFileSync` is
  // already serial; routing saves through one queue keeps that invariant
  // explicit when the search pool finishes in a different order.
  const cacheWriteQueue = createSerialQueue();

  // ── Phase 0a: chart-img assets (#1353 follow-up) ──
  // Scenes may declare `chart: { entity: "zhipu", range?: "6M", ... }` — the
  // curated symbol map resolves the entity and the deterministic PNG is
  // fetched BEFORE web search, pinned to its scene (claimSceneId) and admitted
  // past the VLM gate via relevance-verdict "chart-pin". One scene's failure
  // falls through to normal web sourcing; a missing CHART_IMG_API_KEY skips
  // the phase entirely.
  const chartApiKey = getApiKey(env, "CHART_IMG_API_KEY");
  sourcingTiming.start("chart");
  if (!chartApiKey) {
    console.log("  Chart assets: no CHART_IMG_API_KEY — phase skipped");
  } else {
    try {
      const { assets: chartAssets, failures: chartFailures } = await buildChartAssets(
        scenesForSourcing,
        {
          assetsDir,
          apiKey: chartApiKey,
          mapPath: join(__dirname, "..", "config", "chart-symbols.json"),
        },
      );
      if (chartAssets.length > 0) {
        allAssets.push(...chartAssets);
        console.log(`\n📈 Chart assets: ${chartAssets.length} fetched (scenes pinned)`);
      }
      for (const failure of chartFailures) {
        skipped.push({ source: "chart-img", sceneId: failure.sceneId, reason: failure.error });
      }
    } catch (err) {
      // Map malformed / fetch layer unusable — the phase is optional, web
      // sourcing still runs for those scenes.
      console.warn(
        `⚠️  Chart asset phase failed (falling through to web sourcing): ${err.message}`,
      );
      skipped.push({ source: "chart-img", reason: err.message });
    }
  }
  sourcingTiming.stop("chart");

  // ── Phase 0b: Cached media from detail pages (SVE #114) ──
  // NOTE: the prior Phase 0 (cached trend images from trending-topics.json,
  // claimSceneId:null) was retired by #356 — #297 fail-closed assignment on
  // that pool, so it only wasted network/compute and surfaced dead rows in the
  // catalog report. Scene-level needs now route through the claim path (#354);
  // the shared dedup helpers (shouldSkipUrl/markDownloaded) below are unchanged.
  // Reads media-cache.json produced by extract-media.mjs during Stage 0.
  // Contains images + videos extracted from article detail pages that the
  // Agent already opened. Reuses existing score/filter/download pipeline.
  const mediaCachePath = join(contentDir, "research", "media-cache.json");
  sourcingTiming.start("cachedMedia");
  const cachedMedia = loadCachedMedia(mediaCachePath, allKeywords);
  if (cachedMedia.length > 0) {
    console.log(`\n🎬  Cached media (from detail pages): ${cachedMedia.length} found`);
    const scoredMedia = cachedMedia
      .map((c) => {
        const candidate = toCachedMediaCandidate(c);
        return {
          ...candidate,
          score: scoreCandidate(candidate, primaryKeyword),
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, maxPerSource);

    for (let j = 0; j < scoredMedia.length; j++) {
      const candidate = scoredMedia[j];
      if (!candidate.url) continue;

      // No pre-download filter in this phase (metadata is sparse) — dedup only
      if (shouldSkipByDedup(candidate, downloadedUrls, "cached-media", skipped)) continue;

      const ext = candidate.type === "video" ? "mp4" : "jpg";
      const filename = buildFilename("cached-media", primaryKeyword, j + 1, ext);
      const destPath = join(assetsDir, filename);
      downloadQueue.schedule({
        candidate,
        opts: {
          stage: "cachedMedia",
          destPath,
          contentDir,
          label: "cached-media",
          sourceName: "cached-media",
          keyword: primaryKeyword,
          downloadedUrls,
          allAssets,
          failed,
          skipped,
        },
      });
    }
  } else {
    console.log("\n🎬  No cached media found in media-cache.json");
  }
  await downloadQueue.drain();
  sourcingTiming.stop("cachedMedia");

  // ── API sources (parallel) ──
  console.log("\n📡 API sources:");
  sourcingTiming.start("api");
  const apiResults = await Promise.allSettled(
    API_SOURCES.map(async (source) => {
      const apiKey = source.apiKeyEnv ? getApiKey(env, source.apiKeyEnv) : null;
      const missingApiKey = source.requiresApiKey && !apiKey;
      let skippedForMissingApiKey = false;

      const candidates = await Promise.all(
        sourceGroups.flatMap((group) =>
          group.keywords.map(async (keyword) => {
            const jobBegan = sourcingTiming.now();
            const result = await resolveSearchResults(source.name, keyword, () =>
              searchApiSource(source, keyword, apiKey),
            );
            sourcingTiming.recordJob({
              stage: "api",
              source: source.name,
              keyword,
              ms: sourcingTiming.now() - jobBegan,
              cacheHit: result.cacheHit,
              candidates: result.results.length,
            });
            if (result.cacheHit) {
              console.log(`  ♻️  ${source.label} cache hit: "${keyword}"`);
            } else if (missingApiKey) {
              skippedForMissingApiKey = true;
            } else if (result.results.length > 0) {
              searchCacheDirty = true;
              saveSearchResultsCache(searchCachePath, searchCache);
              console.log(`  💾 ${source.label} search cached: "${keyword}"`);
            }
            return result.results.map((c) => ({
              ...c,
              searchKeyword: keyword,
              claimSceneId: group.claimSceneId,
            }));
          }),
        ),
      );
      if (skippedForMissingApiKey) {
        skipped.push({ source: source.name, reason: "no API key" });
      }
      const flat = candidates.flat();
      return flat.map((c) => ({ ...c, source: source.name }));
    }),
  );

  for (let i = 0; i < apiResults.length; i++) {
    const result = apiResults[i];
    if (result.status === "fulfilled") {
      const candidates = result.value;
      // Score and sort
      const scored = candidates
        .map((c) => ({ ...c, score: scoreCandidate(c, c.searchKeyword || primaryKeyword) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, maxPerSource);

      // Download — T05: pre-download filter gate (threshold 20)
      for (let j = 0; j < scored.length; j++) {
        const candidate = scored[j];
        const keyword = candidate.searchKeyword || primaryKeyword;

        // T05: Skip candidates with technicalScore < 20 before downloading
        // (runs before the URL guard — original ordering preserved)
        if (shouldSkipByPreFilter(candidate, keyword, candidate.source, skipped)) continue;

        const ext = candidate.type === "video" ? "mp4" : "jpg";
        const filename = buildFilename(candidate.source, keyword, j + 1, ext);
        const destPath = join(assetsDir, filename);

        if (candidate.url) {
          // Skip if this URL was already downloaded by a prior phase
          if (shouldSkipByDedup(candidate, downloadedUrls, candidate.source, skipped)) continue;

          const headers = {};
          if (candidate.source === "wikimedia") {
            headers["User-Agent"] = "ChinaAINews/1.0 (contact@china-ai.news)";
          }

          // For Wikimedia assets, fetch per-file license metadata after download
          const onDownloaded = async (entry) => {
            if (candidate.source === "wikimedia" && candidate.fileTitle) {
              const licenseInfo = await fetchWikimediaLicense(candidate.fileTitle);
              if (licenseInfo) {
                entry.licenseInfo = licenseInfo;
                entry.author = licenseInfo.author || entry.author;
                console.log(
                  `    📄 License: ${licenseInfo.license}, attribution: ${licenseInfo.attributionRequired}`,
                );
              }
            }
          };

          downloadQueue.schedule({
            candidate,
            opts: {
              stage: "api",
              destPath,
              contentDir,
              label: candidate.source,
              sourceName: candidate.source,
              keyword,
              downloadOpts: { headers },
              onDownloaded,
              downloadedUrls,
              allAssets,
              failed,
              skipped,
            },
          });
        }
      }
    } else {
      failed.push({
        source: API_SOURCES[i].name,
        keyword: primaryKeyword,
        error: result.reason?.message || "API error",
      });
    }
  }
  await downloadQueue.drain();
  sourcingTiming.stop("api");

  // ── yt-dlp sources (bounded parallel search, #1627 T2) ──
  console.log("\n🎬 yt-dlp sources:");
  sourcingTiming.start("ytdlp");
  const ytdlpJobs = [];
  for (const source of YTDLP_SOURCES) {
    // #180: zh-CN sources (bilibili) route to the Chinese company pool;
    // other sources keep the shared keyword groups.
    for (const { keywords: groupKeywords, claimSceneId } of pickVideoKeywordGroups(
      source,
      queryGroups,
      zhVideoKeywords,
    )) {
      for (const keyword of groupKeywords) {
        ytdlpJobs.push({ source, keyword, claimSceneId });
      }
    }
  }

  // Same-key jobs share a queue so a repeated keyword still reads the cache
  // the first job wrote (the serial loop got that ordering for free); distinct
  // keywords and platforms overlap up to `sourcingConcurrency`. Search results
  // are collected before scoring so the download loop below stays in the
  // original job order.
  const ytdlpSearchQueue = createKeyedQueue();
  const ytdlpSearchPool = createSemaphore(sourcingConcurrency);
  const ytdlpSearches = await Promise.all(
    ytdlpJobs.map(async (job) => {
      try {
        const outcome = await ytdlpSearchQueue.run(`${job.source.name}\u0000${job.keyword}`, () =>
          ytdlpSearchPool.run(async () => {
            console.log(`  🔍 ${job.source.label} search: "${job.keyword}"...`);
            const jobBegan = sourcingTiming.now();
            // `1` keeps the previous synchronous `execFileSync` path verbatim.
            const searchFn = sourcingConcurrency === 1 ? searchYtdlp : searchYtdlpAsync;
            const result = await resolveSearchResults(job.source.name, job.keyword, () =>
              searchFn(job.keyword, job.source.platform),
            );
            const ms = sourcingTiming.now() - jobBegan;
            if (!result.cacheHit && result.results.length > 0) {
              // Inside the key queue: a duplicate job behind this one must see
              // the fresh entry, exactly like the serial loop did.
              await cacheWriteQueue.run(() => {
                searchCacheDirty = true;
                return saveSearchResultsCache(searchCachePath, searchCache);
              });
            }
            return { result, ms };
          }),
        );
        return { job, result: outcome.result, ms: outcome.ms };
      } catch (error) {
        // One broken job loses its own candidates, never the phase.
        console.error(
          `  ⚠️  ${job.source.label} search failed (${job.keyword}): ${error?.message || error}`,
        );
        return { job, result: { results: [], cacheHit: false }, ms: 0 };
      }
    }),
  );

  for (const { job, result, ms } of ytdlpSearches) {
    const { source, keyword, claimSceneId } = job;
    sourcingTiming.recordJob({
      stage: "ytdlp",
      source: source.name,
      keyword,
      ms,
      cacheHit: result.cacheHit,
      candidates: result.results.length,
    });
    const candidates = result.results;
    if (!result.cacheHit && candidates.length > 0) {
      console.log("     Live search result queued for cache");
    } else if (result.cacheHit) {
      console.log("     Reused cached search result");
    }
    console.log(`     Found ${candidates.length} candidates`);

    const scored = candidates
      .map((c) => ({
        ...c,
        searchKeyword: keyword,
        claimSceneId,
        score: scoreCandidate(c, keyword),
        source: source.name,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, maxPerSource);

    for (let j = 0; j < scored.length; j++) {
      const candidate = scored[j];

      // T05: Skip candidates with technicalScore < 20 before downloading
      if (shouldSkipByPreFilter(candidate, keyword, source.name, skipped)) continue;

      // Skip if this URL was already downloaded by a prior phase
      if (shouldSkipByDedup(candidate, downloadedUrls, source.name, skipped)) continue;

      const filename = buildFilename(source.name, keyword, j + 1, "mp4");
      const destPath = join(assetsDir, filename);

      downloadQueue.schedule({
        candidate,
        opts: {
          stage: "ytdlp",
          destPath,
          contentDir,
          label: source.name,
          sourceName: source.name,
          keyword,
          downloadedUrls,
          allAssets,
          failed,
          skipped,
        },
      });
    }
  }
  await downloadQueue.drain();
  sourcingTiming.stop("ytdlp");

  // ── CDP sources (serial) ──
  console.log("\n📰 CDP sources (Chinese news sites):");
  sourcingTiming.start("cdp");
  for (const { keywords: groupKeywords, claimSceneId } of queryGroups) {
    for (const source of CDP_SOURCES) {
      for (const keyword of groupKeywords) {
        console.log(`  🔍 ${source.label} search: "${keyword}"...`);
        // #249: a rate-limited source is skipped (not awaited) — the search
        // throws RateLimitedSkipError when the limiter skips the navigation.
        const jobBegan = sourcingTiming.now();
        let result;
        try {
          result = await resolveSearchResults(source.name, keyword, () =>
            searchCdpSource(source, keyword),
          );
        } catch (err) {
          sourcingTiming.recordJob({
            stage: "cdp",
            source: source.name,
            keyword,
            ms: sourcingTiming.now() - jobBegan,
            error: err.message,
          });
          if (!recordRateLimitSkip(err, { sourceName: source.name, keyword, skipped })) throw err;
          continue; // next source keeps searching this keyword
        }
        sourcingTiming.recordJob({
          stage: "cdp",
          source: source.name,
          keyword,
          ms: sourcingTiming.now() - jobBegan,
          cacheHit: result.cacheHit,
          candidates: result.results.length,
        });
        const candidates = result.results;
        if (!result.cacheHit && candidates.length > 0) {
          searchCacheDirty = true;
          saveSearchResultsCache(searchCachePath, searchCache);
          console.log("     Live search result queued for cache");
        } else if (result.cacheHit) {
          console.log("     Reused cached search result");
        }
        console.log(`     Found ${candidates.length} candidates`);

        const scored = candidates
          .map((c) => ({
            ...c,
            searchKeyword: keyword,
            claimSceneId,
            score: scoreCandidate(c, keyword),
            source: source.name,
          }))
          .sort((a, b) => b.score - a.score)
          .slice(0, maxPerSource);

        for (let j = 0; j < scored.length; j++) {
          const candidate = scored[j];
          if (!candidate.url) continue;

          // T3 updated: text candidates are article references, not downloadable images.
          // Add them directly as article sources (no file download needed).
          if (candidate.type === "text") {
            allAssets.push({
              ...candidate,
              path: null,
              status: "text-only",
            });
            console.log(
              `    📄 ${source.name}: text article "${candidate.title}" (score: ${candidate.score})`,
            );
            continue;
          }

          // T05: Skip candidates with technicalScore < 20 before downloading
          if (shouldSkipByPreFilter(candidate, keyword, source.name, skipped)) continue;

          // Skip if this URL was already downloaded by a prior phase
          if (shouldSkipByDedup(candidate, downloadedUrls, source.name, skipped)) continue;

          const filename = buildFilename(source.name, keyword, j + 1, "jpg");
          const destPath = join(assetsDir, filename);

          const headers = {};
          if (source.name === "qbitai") {
            headers["Referer"] = "https://www.qbitai.com/";
          }

          downloadQueue.schedule({
            candidate,
            opts: {
              stage: "cdp",
              destPath,
              contentDir,
              label: source.name,
              sourceName: source.name,
              keyword,
              downloadOpts: { headers },
              downloadedUrls,
              allAssets,
              failed,
              skipped,
            },
          });
        }
      }
    }
  }

  await downloadQueue.drain();
  if (searchCacheDirty) {
    await cacheWriteQueue.run(() => persistSearchResultsCache(searchCachePath, searchCache));
  }
  sourcingTiming.stop("cdp");

  // ── CDP video sources (serial, #183) ──
  // Chinese news CDP sources embed B站/YouTube videos (player iframes) and
  // occasionally self-hosted <video> files. Embeds are normalized to canonical
  // watch URLs; platform candidates download via yt-dlp, direct sources via HTTP.
  if (CDP_VIDEO_SOURCES.length > 0) {
    console.log("\n🎬 CDP video sources:");
    sourcingTiming.start("cdpVideo");
    for (const source of CDP_VIDEO_SOURCES) {
      for (const { keywords: groupKeywords, claimSceneId } of queryGroups) {
        for (const keyword of groupKeywords) {
          console.log(`  🎬 ${source.label} video search: "${keyword}"...`);
          // #249: rate-limited source → record skip, continue with next source
          const jobBegan = sourcingTiming.now();
          let result;
          try {
            // #1004: sources whose candidates carry short-lived credentials
            // (xhs xsec_token) skip the cache — replaying a 24h-old result set
            // would turn every note into `note unreachable`. In replay mode
            // (#1649) they must not go live either, so they read the cache.
            result =
              source.cacheable === false && !searchCacheOnly
                ? { cacheHit: false, results: await searchCdpVideoSource(source, keyword) }
                : await resolveSearchResults(source.name, `video:${keyword}`, () =>
                    searchCdpVideoSource(source, keyword),
                  );
          } catch (err) {
            sourcingTiming.recordJob({
              stage: "cdpVideo",
              source: source.name,
              keyword,
              ms: sourcingTiming.now() - jobBegan,
              error: err.message,
            });
            if (!recordRateLimitSkip(err, { sourceName: source.name, keyword, skipped })) throw err;
            continue;
          }
          sourcingTiming.recordJob({
            stage: "cdpVideo",
            source: source.name,
            keyword,
            ms: sourcingTiming.now() - jobBegan,
            cacheHit: result.cacheHit,
            candidates: result.results.length,
          });
          const candidates = result.results;
          if (source.cacheable !== false && !result.cacheHit && candidates.length > 0) {
            searchCacheDirty = true;
            await cacheWriteQueue.run(() => saveSearchResultsCache(searchCachePath, searchCache));
          }

          const scored = normalizeCdpVideoCandidates(candidates, source.name, keyword)
            .map((c) => ({
              ...c,
              searchKeyword: keyword,
              claimSceneId,
              score: scoreCandidate(c, keyword),
            }))
            .sort((a, b) => b.score - a.score)
            .slice(0, maxPerSource);

          for (let j = 0; j < scored.length; j++) {
            const candidate = scored[j];
            if (shouldSkipByPreFilter(candidate, keyword, source.name, skipped)) continue;
            if (shouldSkipByDedup(candidate, downloadedUrls, source.name, skipped)) continue;

            const filename = buildFilename(source.name, keyword, j + 1, "mp4");
            const destPath = join(assetsDir, filename);

            if (candidate.platform) {
              // Embed-derived watch URL — reuse the proven yt-dlp download path.
              // Routed through the queue (sync executor) so this entry keeps
              // its submission position beside the HTTP downloads.
              downloadQueue.schedule({
                candidate,
                opts: {
                  stage: "cdpVideo",
                  destPath,
                  contentDir,
                  label: source.label,
                  sourceName: source.name,
                  keyword,
                  downloadedUrls,
                  allAssets,
                  failed,
                  skipped,
                },
                execute: (cand, taskOpts) => {
                  const downloadBegan = sourcingTiming.now();
                  const dl = downloadYtdlp(cand.url, taskOpts.destPath);
                  sourcingTiming.recordDownload({
                    stage: "cdpVideo",
                    ms: sourcingTiming.now() - downloadBegan,
                    ok: dl.success === true,
                  });
                  if (dl.success) {
                    downloadedUrls.add(cand.url);
                    taskOpts.allAssets.push({ ...cand, path: dl.path, status: "downloaded" });
                    console.log(
                      `    ✅ ${source.label}: ${basename(taskOpts.destPath)} (yt-dlp, score: ${cand.score})`,
                    );
                  } else {
                    taskOpts.failed.push({
                      source: source.name,
                      keyword,
                      url: cand.url,
                      error: dl.error,
                    });
                    console.log(`    ❌ ${source.label}: ${dl.error}`);
                  }
                },
              });
            } else {
              downloadQueue.schedule({
                candidate,
                opts: {
                  stage: "cdpVideo",
                  destPath,
                  contentDir,
                  label: source.label,
                  sourceName: source.name,
                  keyword,
                  downloadedUrls,
                  allAssets,
                  failed,
                  skipped,
                },
              });
            }
          }
        }
      }
    }
  }
  await downloadQueue.drain();
  sourcingTiming.stop("cdpVideo");

  // ── Tier 3: Progressive (Open Search Engine) Image Search ──
  // Issue #110/#112 + #1361: the pool (brave_image, searxng_image,
  // google_images, bing_images, duckduckgo_images, tavily_images) runs when the
  // relevance gate left a scene without media — not when the download count was
  // below the scene count. A run that downloaded 27 candidates and assigned
  // none used to read as sufficient and never searched (#1361, 2026-11-15
  // zhipu-valuation). Engines run in parallel, keywords serial within each
  // engine; results are copyright-unverified, so attribution marks them for
  // manual review. Cost stays bounded by one retry (MAX_TIER3_PASSES) plus each
  // engine's own quota / container guardrails.
  let tier3Ran = false;
  let tier3Passes = 0;

  /**
   * Run one Tier-3 pass over the query groups of `sceneIds`.
   * Mutates allAssets / failed / skipped, like the Tier 1/2 loops.
   *
   * @param {number[]} sceneIds - scenes the gate left without media
   * @returns {Promise<boolean>} whether any engine was actually searched
   */
  async function runTier3Pass(sceneIds) {
    sourcingTiming.start("tier3");
    const groups = sourceGroups.filter((group) => sceneIds.includes(group.claimSceneId));
    if (groups.length === 0) {
      console.log("  ⏭️  Tier 3: no query groups carry the unsatisfied scenes — nothing to search");
      sourcingTiming.stop("tier3");
      return false;
    }
    console.log("\n🔍 Tier 3: Progressive Search (open search engine images):");
    console.log(
      `   ${allAssets.length} assets from Tier 1+2; scenes without media: ${sceneIds.join(", ")} (${groups.length} query groups)`,
    );

    const tier3QuotaTracker = new BraveQuotaTracker();

    // Engines in parallel (Promise.allSettled), each engine internally serial on keywords
    // to avoid anti-bot rate limiting from the same engine.
    const tier3Results = await Promise.allSettled(
      IMAGE_SEARCH_ENGINES.map(async (source) => {
        const apiKey = source.apiKeyEnv ? getApiKey(env, source.apiKeyEnv) : null;
        const missingApiKey = source.requiresApiKey && !apiKey;
        if (missingApiKey) {
          return { skipped: { source: source.name, reason: "no API key" }, assets: [], failed: [] };
        }

        const engineAssets = [];
        const engineFailed = [];

        for (const { keywords: groupKeywords, claimSceneId } of groups) {
          keywordLoop: for (const keyword of groupKeywords) {
            console.log(`  🔍 ${source.label} search: "${keyword}"...`);
            // #249: rate-limited engine → record skip; remaining keywords of
            // the same engine hit the same hourly cap, so stop the engine.
            const jobBegan = sourcingTiming.now();
            let result;
            try {
              result = await resolveSearchResults(source.name, keyword, () =>
                source.search(keyword, { apiKey, quotaTracker: tier3QuotaTracker }),
              );
            } catch (err) {
              sourcingTiming.recordJob({
                stage: "tier3",
                source: source.name,
                keyword,
                ms: sourcingTiming.now() - jobBegan,
                error: err.message,
              });
              if (
                !recordRateLimitSkip(err, {
                  sourceName: source.name,
                  keyword,
                  skipped: engineFailed,
                })
              ) {
                throw err;
              }
              break keywordLoop;
            }
            sourcingTiming.recordJob({
              stage: "tier3",
              source: source.name,
              keyword,
              ms: sourcingTiming.now() - jobBegan,
              cacheHit: result.cacheHit,
              candidates: result.results.length,
            });
            const candidates = result.results;
            if (!result.cacheHit && candidates.length > 0) {
              console.log(`     Found ${candidates.length} candidates`);
            } else if (result.cacheHit) {
              console.log(`     ♻️  Cache hit: ${candidates.length} candidates`);
            } else {
              console.log(`     Found ${candidates.length} candidates`);
            }

            const scored = candidates
              .map((c) => ({
                ...c,
                searchKeyword: keyword,
                claimSceneId,
                score: scoreCandidate(c, keyword),
                source: source.name,
              }))
              .sort((a, b) => b.score - a.score)
              .slice(0, maxPerSource);

            for (let j = 0; j < scored.length; j++) {
              const candidate = scored[j];
              if (!candidate.url) continue;

              // Tier 3 records every non-download outcome (pre-filter, dedup,
              // skip, hard failure) into engineFailed — merged into failed later.
              if (shouldSkipByPreFilter(candidate, keyword, source.name, engineFailed)) continue;
              if (shouldSkipByDedup(candidate, downloadedUrls, source.name, engineFailed)) continue;

              const filename = buildFilename(source.name, keyword, j + 1, "jpg");
              const destPath = join(assetsDir, filename);

              downloadQueue.schedule({
                candidate,
                opts: {
                  stage: "tier3",
                  destPath,
                  contentDir,
                  label: source.name,
                  sourceName: source.name,
                  keyword,
                  downloadedUrls,
                  allAssets: engineAssets,
                  failed: engineFailed,
                  skipped: engineFailed,
                },
              });
            }
          }
        }

        return { assets: engineAssets, failed: engineFailed, cacheDirty: true };
      }),
    );

    // The engines search in parallel; their downloads now share the bounded
    // queue too, so drain before merging the engine-local buffers.
    await downloadQueue.drain();

    // Merge parallel results back into allAssets, failed, skipped
    for (const result of tier3Results) {
      if (result.status === "fulfilled") {
        const { skipped: skippedEntry, assets, failed: failedEntries } = result.value;
        if (skippedEntry) {
          skipped.push(skippedEntry);
          console.log(`  ⏭️  ${skippedEntry.source}: skipped (no API key)`);
        }
        allAssets.push(...assets);
        failed.push(...failedEntries);
        if (result.value.cacheDirty) {
          searchCacheDirty = true;
          saveSearchResultsCache(searchCachePath, searchCache);
        }
      } else {
        console.log(`  ❌ Engine failed: ${result.reason?.message || "unknown error"}`);
      }
    }

    if (searchCacheDirty) {
      persistSearchResultsCache(searchCachePath, searchCache);
    }
    console.log(`   Tier 3 complete: ${allAssets.length} total assets now`);
    sourcingTiming.stop("tier3");
    return true;
  }

  // ── AI Analysis (before each assignment pass) ──
  // Runs on every asset that has not been analyzed yet: the first pass covers
  // Tier 1+2, a quality-triggered Tier-3 pass (#1361) adds only its own new
  // downloads. `.vlm-cache` keys on content, so an asset that was analyzed in a
  // previous run is a cache hit, not a second VLM call.
  let aiAnalysis = [];
  const analyzedAssets = new Set();
  // Flipped when a batch fails: null scores are "unavailable", never
  // "unsatisfiable" (#294), so a broken analyzer must not trigger a search.
  let analysisAvailable = true;

  async function analyzePendingAssets() {
    // Chart-pinned assets carry no VLM score by design (relevance-verdict
    // "chart-pin"); feeding them through the analyzer would burn a VLM call and
    // could attach a spurious low score next to an admission rule that ignores it.
    const pending = allAssets.filter(
      (asset) => asset.chartPin !== true && !analyzedAssets.has(asset),
    );
    if (pending.length === 0) return;
    console.log("\n🤖 AI Analysis:");
    // P0-1 fix: pass contentDir to analyzeAssets instead of mutating asset.path
    // asset.path stays relative; analyzeAssets resolves to absolute internally
    try {
      const batch = await analyzeAssets(pending, {
        outputDir: join(__dirname, "..", "output"),
        contentDir,
        contentSlug,
        claims: sceneClaims,
      });
      aiAnalysis = aiAnalysis.concat(batch ?? []);
      // Re-score assets with VLM description (Phase 2c: semantic scoring)
      for (const asset of pending) {
        analyzedAssets.add(asset);
        if (asset.description) {
          const kw = asset.searchKeyword || primaryKeyword;
          asset.score = scoreCandidate(asset, kw, {
            description: asset.description,
            subjects: asset.subjects || [],
          });
        }
      }
    } catch (err) {
      // No VLM verdict means the gate cannot judge anything: record the batch
      // as attempted and stop the caller from spending a search on null scores.
      for (const asset of pending) analyzedAssets.add(asset);
      analysisAvailable = false;
      console.warn(`⚠️  AI analysis layer not available: ${err.message}`);
    } finally {
      // Release the ~2GB VLM process between passes — analyzeAssets no longer
      // closes it itself, and a Tier-3 network phase must not keep it resident.
      try {
        const { closeVisualAnalyzer } = await import("./visual-analyzer.mjs");
        await closeVisualAnalyzer();
      } catch {
        // ignore close errors
      }
    }
  }

  // ── Add scene recommendations + attribution, normalize paths ──
  // Exactly once per asset: normalization rewrites `path` in place, so running
  // it a second time on the same asset would strip another path segment.
  const preparedAssets = new WeakSet();
  function prepareAssetsForPatch() {
    for (const asset of allAssets) {
      if (preparedAssets.has(asset)) continue;
      preparedAssets.add(asset);
      const rec = recommendScene(asset, scenes);
      if (rec) {
        asset.recommendedScene = rec.sceneId;
        asset.recommendedAnimation = rec.animation;
        if (rec.plannedFit) asset.recommendedFit = rec.plannedFit;
      }
      // Build attribution
      asset.attribution = buildAttribution(asset.source || asset.from, asset);
      // P0-1 fix: normalize any absolute paths back to relative before writing
      // patch. absPath is kept for hash-based reuse detection during assignment.
      if (asset.path) {
        asset.absPath = asset.path;
        asset.path = normalizePathForPatch(asset.path, contentDir);
      }
    }
  }

  // Relevance-gated assignment (spec #130 D6/D7 + #297): claim-bound assets
  // need VLM relevance >= threshold; unbound fallback-pool assets fail closed
  // (slot left empty for B-roll/layout); cross-content reuse capped at 40%.
  let usedAssetIndex = null;
  try {
    usedAssetIndex = buildUsedAssetIndex({
      contentRoot: join(__dirname, "..", "content"),
      currentSlug: contentSlug,
    });
  } catch (e) {
    console.warn(`⚠️  Used-asset index unavailable (${e.message}) — reuse cap inactive`);
  }

  // ── Gate → quality-triggered Tier-3 retry (#1361) ──
  // The trigger reads the gate's own verdict, not the download count: a scene
  // still without media after assignment means the search never found the
  // subject, which is exactly what the open engines are for. One retry keeps
  // the cost bounded, and the retry re-runs assignment over the full asset set,
  // so it can never leave a slot worse than it already was.
  const MAX_TIER3_PASSES = 1;
  let patches = [];
  for (;;) {
    sourcingTiming.start("analysis");
    await analyzePendingAssets();
    sourcingTiming.stop("analysis");
    sourcingTiming.start("assignment");
    prepareAssetsForPatch();
    patches = assignAssetsToScenes(allAssets, scenes, {
      relevanceThreshold: relevanceThreshold,
      usedIndex: usedAssetIndex,
    });
    sourcingTiming.stop("assignment");
    // #1362: only the re-sourced scenes may trigger a Tier-3 pass. Reused
    // scenes carry their previous verdict (assigned or unassigned); asking
    // again would re-run the open engines for a package whose claims did not
    // change.
    const gap = selectTier3Scenes(scenesForSourcing, patches);
    if (!gap.trigger) {
      console.log(
        `\n✅ Tier 3 not needed: ${gap.assigned}/${gap.needed} scenes needing media assigned`,
      );
      break;
    }
    if (tier3Passes >= MAX_TIER3_PASSES) {
      console.warn(
        `⚠️  Tier 3 ran ${tier3Passes}× and ${gap.sceneIds.length} scene(s) are still without media (${gap.sceneIds.join(", ")}) — leaving them to B-roll/human`,
      );
      break;
    }
    if (!analysisAvailable) {
      console.warn(
        "⚠️  Tier 3 skipped: the analysis layer failed, so no scene has a verdict to escalate from",
      );
      break;
    }
    console.log(
      `\n🔍 Tier 3 (#1361 quality trigger): ${gap.assigned}/${gap.needed} scenes assigned, ${gap.sceneIds.length} unsatisfied (${gap.sceneIds.join(", ")})`,
    );
    let searched = false;
    try {
      searched = await runTier3Pass(gap.sceneIds);
    } catch (err) {
      // A broken retry must not discard the Tier 1+2 sourcing that already
      // succeeded: keep the assignment above and let B-roll/human fill the gap.
      sourcingTiming.stop("tier3");
      console.warn(`⚠️  Tier 3 pass failed: ${err.message} — keeping the Tier 1+2 assignment`);
      break;
    }
    if (!searched) break;
    tier3Passes += 1;
    tier3Ran = true;
  }
  const assignedEntries = patches.filter((p) => p.status === "assigned");
  // #1075: a contain verdict that had nowhere to land is a silent quality loss
  // unless it is said out loud — the picture still ships, only cropped.
  const fitDowngrades = assignedEntries.filter((p) => p.fitDowngraded);
  if (fitDowngrades.length > 0) {
    const where = fitDowngrades.map((p) => `scene ${p.sceneId} (${p.visualType})`).join(", ");
    console.warn(
      `⚠️  ${fitDowngrades.length} 个 contain 判定改为 cover 渲染：目标模板没有 contain 带（contain 会把画面 letterbox 到文字/字幕带下方）— ${where}`,
    );
  }
  const reusedCount = assignedEntries.filter((p) => p.reused === true).length;
  const reuseStats = {
    threshold: relevanceThreshold,
    assigned: assignedEntries.length,
    reusedCount,
    freshCount: assignedEntries.length - reusedCount,
    reusedRatio: assignedEntries.length ? reusedCount / assignedEntries.length : 0,
    perSource: assignedEntries.reduce((acc, p) => {
      const s = p.source || "unknown";
      acc[s] = (acc[s] || 0) + 1;
      return acc;
    }, {}),
  };

  // Mirror the reused flag back onto report assets (spec #130 D8)
  for (const entry of assignedEntries) {
    if (entry.media?.path) {
      const asset = allAssets.find((a) => a.path === entry.media.path);
      if (asset) asset.reused = entry.reused === true;
    }
  }

  // ── Write report ──
  sourcingTiming.start("report");
  const creditsText = buildCreditsSection(allAssets);
  const report = buildReport(contentSlug, allKeywords, allAssets, failed, skipped, { aiAnalysis });
  report.credits = creditsText;
  report.reuseStats = reuseStats;
  report.reuse = {
    recipe: MEDIA_PATCH_RECIPE_VERSION,
    reusableScenes: reusePlan.reusable.length,
    resourcedScenes: reusePlan.stale.length,
    stale: reusePlan.stale.map(({ sceneId, reason }) => ({ sceneId, reason })),
  };
  // #1362: a partial run sources one or two scenes, so its report covers only
  // those scenes. Overwriting the whole-package asset-report.json with that
  // subset would silently replace the last full report; keep the old one.
  const partialReuseRun = reusePlan.reusable.length > 0 && reusePlan.stale.length > 0;
  const outputDir = dirname(outputPath);
  if (!existsSync(outputDir)) {
    mkdirSync(outputDir, { recursive: true });
  }
  if (partialReuseRun) {
    console.log("   Report: skipped (partial reuse run — keeping whole-package report)");
  } else {
    writeFileSync(outputPath, JSON.stringify(report, null, 2) + "\n", "utf8");
  }
  // #1362: keep reused verdicts, replace only the scenes this run sourced.
  const mergedPatches = mergePatchEntries({
    scenes,
    previousPatches: reusePlan.previousPatches,
    freshPatches: patches,
    reusableSceneIds: reusePlan.reusable.map((entry) => entry.sceneId),
  });
  // Defensive: also normalize media.path in patches
  for (const patch of mergedPatches) {
    if (patch.media?.path) {
      patch.media.path = normalizePathForPatch(patch.media.path, contentDir);
    }
  }
  // P1-3: isolate media-patch.json by content slug. Envelope (#199 2.5) plus
  // the #1362 reuse metadata so the next run can skip unchanged claims.
  writeMediaPatch(mergedPatches, nextSearchedSceneIds(reusePlan));
  const assignedCount = mergedPatches.filter((p) => p.status === "assigned").length;
  const unassignedCount = mergedPatches.filter((p) => p.status === "unassigned").length;
  sourcingTiming.stop("report");

  console.log("\n" + "=".repeat(60));
  console.log(`📊 Summary:`);
  console.log(`   Total assets: ${allAssets.length}`);
  console.log(`   Failed: ${failed.length}`);
  console.log(`   Skipped: ${skipped.length}`);
  console.log(`   Report: ${partialReuseRun ? "skipped (partial reuse run)" : outputPath}`);
  console.log(
    `   Media patch: ${patchPath} (${assignedCount} assigned, ${unassignedCount} unassigned)`,
  );

  // #1362: a partial run sources one or two scenes. Comparing its asset count
  // with whole-package baselines would manufacture a source-yield drop (#779),
  // so this run does not write the report or feed the history.
  if (partialReuseRun) {
    console.log(
      "   Source yield: skipped (partial reuse run — whole-package baselines do not apply)",
    );
    if (strictYield) {
      console.warn(
        "⚠️  --strict-yield not asserted: a partial reuse run has no whole-package baseline",
      );
    }
    flushSourcingTiming({ partial: true });
    return { sourceYield: null, strictYield, reuse: reusePlan, partial: true };
  }

  // ── Source yield assertion (#779) — additive, non-blocking by default ──
  // Runs after media-patch.json is written; the history cutoff is runStartedAt,
  // so this run's artifacts can never feed its own baseline.
  const history = loadYieldHistory(yieldHistoryPath);
  const baselines = deriveBaselines(history, { before: runStartedAt });
  const priorRuns = selectBaselineWindow(history, { before: runStartedAt }).length;
  const sourceYield = buildSourceYieldReport({
    contentSlug,
    runAt: runStartedAt,
    expectedSources: buildExpectedYieldSources(),
    assets: allAssets,
    skipped,
    failed,
    baselines,
    tier3Ran,
    priorRuns,
  });
  const reportSave = writeYieldReport(join(patchDir, YIELD_REPORT_FILE), sourceYield);
  if (!reportSave.ok) {
    console.warn(`⚠️  Source yield report not saved: ${reportSave.error}`);
  }
  for (const line of renderSourceYieldSummary(sourceYield)) console.log(line);
  if (strictYield && sourceYield.drops.length > 0) {
    console.warn(
      `⚠️  --strict-yield: ${sourceYield.drops.length} source yield drop(s) fail a standalone run`,
    );
  }
  const historySave = appendYieldHistory(yieldHistoryPath, sourceYield);
  if (!historySave.ok) {
    console.warn(`⚠️  Source yield history not saved: ${historySave.error}`);
  }
  flushSourcingTiming();
  return { sourceYield, strictYield, reuse: reusePlan };
}

// Auto-run if called directly
const isMainModule =
  Boolean(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMainModule) {
  main()
    .then((result) => {
      if (strictYieldExitCode(result?.sourceYield, result?.strictYield) === 1) {
        process.exitCode = 1;
      }
    })
    .catch((e) => {
      console.error(`❌ ${e.message}`);
      process.exit(1);
    });
}
