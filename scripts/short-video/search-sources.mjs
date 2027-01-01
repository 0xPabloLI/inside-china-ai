#!/usr/bin/env node
/**
 * China AI News — Source Search
 *
 * Unified search script with two modes:
 *   --trend    (default) Trend discovery: scrape all sources, filter for
 *              China AI, classify, deduplicate, output trending-topics.json
 *   --research Deep research: search only keyword-capable sources for a
 *              specific topic, no filtering/classification, output
 *              research-results.json grouped by source.
 *
 * Sources are defined in lib/source-registry.mjs (single source of source).
 * 62 sources total — the per-category breakdown lives in source-registry.mjs
 * (NEWS/SELF_MEDIA/INTERNATIONAL/GENERAL/LAST30DAYS/WECHAT_ACCOUNT/WECHAT_RSS/
 * TELEGRAM/STOCK arrays).
 *
 * Fallback chain (#292, 2026-09-15 verdict): apiSearch (if configured) → CDP
 * → apiSiteFallback (#358: HTTP-native site: layer — SearXNG `site:<domain>`
 * with a `result.url` host filter) → googleSiteFallback (Google site: search)
 * → apiFallback (direct Bigsong
 * bridge ≡ mcp-search-bridge backend, x_search only — platform-faithful) →
 * pool (Serper > Brave > Tavily > Jina, pool-eligible sources only) →
 * mcpFallback (Grok bridge for pool-eligible web_search sources; dedicated
 * platform MCPs like xhs/sogou_weixin/weibo_hot/bilibili go straight here).
 * x_search is NOT pool-eligible: platform-specific chain end to end, and
 * generic pool results would carry the x_search label without being X content.
 *
 * #309 (2026-09-19 verdict): material/research sources are platform-faithful
 * end to end — youtube/arxiv/github gained explicit site: fallbacks (qdr:y
 * year window) and, with threads, retired their Grok web_search fallback and
 * exited the pool; pool-eligible shrank 6→2 (google_search + mcp_grok_search).
 * threads ends at CDP (no Google index, site: N/A; live-verified 2026-09-19).
 * bilibili/sogou_weixin/tiktok_creator gained the site: layer before their
 * dedicated MCPs/API-only tail. CDP-DOM articles carry the two-tier date
 * semantics: og-meta promoted to publishedAt when present, `dateDegraded`
 * marker otherwise (no fabricated dates, fail-closed).
 * Sources with free APIs (arXiv, Reddit, HN, GitHub) use API direct-connect as first layer (Issue #34).
 *
 * Env vars for mcp-search-bridge:
 *   SEARCH_BASE_URL, SEARCH_API_KEY, SEARCH_MODEL
 *   MCP_SEARCH_BRIDGE_PATH (optional, defaults to ~/mcp-search-bridge/server.js)
 *
 * Usage:
 *   node scripts/short-video/search-sources.mjs [--keyword <kw>]           # --trend mode
 *   node scripts/short-video/search-sources.mjs --keyword "DeepSeek V4" --research
 *   node scripts/short-video/search-sources.mjs --keyword "DeepSeek" --research --include-paid
 *
 * --include-paid: enable sources that consume paid API credits (ScrapeCreators, etc.)
 *                 Skipped by default to preserve free quota.
 * --no-issue-sync: skip the post-run GitHub issue sync for source degradations
 *                 (attribution loss / quarantined sources). Enabled by default
 *                 in --trend; env TREND_ISSUE_SYNC=0 also disables it.
 *
 * Requires: Chrome Remote Debugging enabled + CDP proxy at localhost:3456
 *           (international/MCP sources work without CDP via mcp-search-bridge)
 *
 * Output:
 *   --trend:    output/trending-topics.json
 *   --research: output/research-results.json
 */

import { existsSync, mkdirSync, realpathSync, writeFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

import { DISCOVERY_SCHEMA_VERSION } from "./lib/research/schemas.mjs";
import {
  getResearchWorkspace,
  writeResearchArtifact,
  RESEARCH_ARTIFACTS,
} from "./lib/research/workspace.mjs";

import {
  filterChinaAI,
  classifyTopic,
  deduplicateTopics,
  buildOutputJson,
  cleanTitle,
  filterRecentTrackedArticles,
  dedupByUrl,
} from "./lib/trends-utils.mjs";
import {
  ALL_SOURCES,
  DEFAULT_KEYWORDS,
  keywordForSource,
  missingApiKey,
  resolveLoginGate,
} from "./lib/source-registry.mjs";
import { writeUsedTopicsArtifact } from "./lib/used-topics.mjs";
import {
  applyFeedArchive,
  summarizeFeedArchive,
  isArchivableFeedSource,
  FEED_ARCHIVE_DIRNAME,
} from "./lib/feed-archive.mjs";
import { ensureSearxng, BENIGN_ENSURE_REASONS } from "../searxng/lifecycle.mjs";
import {
  updateSourceHealth,
  deriveZeroResultSources,
  mergeRunEntries,
  REVIEW_THRESHOLD,
  QUARANTINE_THRESHOLD,
  QUARANTINE_RECHECK_DAYS,
  // #285: judgeUrlProbe stays internal to lib/source-health.mjs — callers use
  // the source-aware wrapper so a login-gated source is never judged dead.
  judgeUrlProbeForSource,
  isProbeAuthoritative,
  planQuarantineRecheck,
  judgeRelevance,
  isQuarantined,
  clearQuarantine,
} from "./lib/source-health.mjs";
import {
  detectTrendSourceIssues,
  isTrendSourceFindingResolved,
  syncTrendSourceIssues,
} from "./lib/source-issue-sync.mjs";
import {
  deriveChannels,
  classifyChannelRisk,
  attachSourceHealth,
  summarizeChannelInventory,
  probeChannels,
} from "./lib/channel-doctor.mjs";
import {
  existsSync as _existsSync,
  readFileSync as _readFileSync,
  writeFileSync as _writeFileSync,
} from "fs";

/** Load output/source-health.json, fail-open to a fresh log (#200). */
function loadSourceHealthLog(filePath) {
  try {
    if (!_existsSync(filePath)) return null;
    const parsed = JSON.parse(_readFileSync(filePath, "utf8"));
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

/** Persist output/source-health.json — best effort, never breaks the run. */
function saveSourceHealthLog(filePath, log) {
  try {
    mkdirSync(dirname(filePath), { recursive: true });
    writeFileSync(filePath, JSON.stringify(log, null, 2) + "\n", "utf8");
  } catch (e) {
    console.warn(`⚠️  source-health.json write failed: ${e.message}`);
  }
}
import {
  createSearchResultsCache,
  loadSearchResultsCache,
  recordSearchResults,
  saveSearchResultsCache,
} from "./lib/search-results-cache.mjs";
import { callMcpTool, parseMcpResult } from "./lib/mcp-client.mjs";
import { searchX, searchXhs } from "./lib/bigsong-api.mjs";
import {
  searchPool,
  isPoolEligible,
  poolHealthEntries,
  normalizePublishedDate,
} from "./lib/search-pool.mjs";
import { loadEnv } from "./lib/load-env.mjs";
import {
  cdpNewTab,
  cdpCloseTab,
  waitForPageLoad,
  extractFromTab,
  evalInTab,
  extractWithRetry,
  rateLimitBackoffDelayMs,
  detectAntiBot,
  runPageGates,
  ensureCdpProxy,
  CDP_BASE,
  ScriptError,
} from "./lib/cdp-client.mjs";
import { ensureCdpProfileGuard } from "./lib/cdp-preflight.mjs";
import { EMBED_HOST_PLATFORMS, PAGE_DATE_META_SELECTORS } from "./lib/page-media-signals.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const OUTPUT_DIR = join(__dirname, "output");
const TREND_OUTPUT_PATH = join(OUTPUT_DIR, "trending-topics.json");
const FEED_ARCHIVE_DIR = join(OUTPUT_DIR, FEED_ARCHIVE_DIRNAME);
const RESEARCH_OUTPUT_PATH = join(OUTPUT_DIR, "research-results.json");
const CONTENT_DIR = join(__dirname, "content");
const USED_TOPICS_PATH = join(OUTPUT_DIR, "used-topics.json");
const PUBLISHED_RECORD_PATH = join(OUTPUT_DIR, "pending-analysis.json");
const TREND_ISSUE_SYNC_STATE_PATH = join(OUTPUT_DIR, "trend-issue-sync.json");

const PAGE_LOAD_WAIT_MS = 3000;

// ─── CLI args ───

const args = process.argv.slice(2);
function getArg(name) {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : null;
}
function hasFlag(name) {
  return args.includes(`--${name}`);
}

const keywordArg = getArg("keyword");
const isResearchMode = hasFlag("research");
const includePaid = hasFlag("include-paid");
const contentIdArg = getArg("content-id");
const researchRunIdArg = getArg("research-run-id");

// When --content-id is provided, output goes to content-scoped discovery.json
const isScopedMode = !!contentIdArg;

// ─── Source collection ───

let cdpAvailable = true; // Set to false if CDP proxy check fails in main()

/**
 * SVE (#114): Enrich articles with imageUrl, videoUrls, and metadata
 * extracted from the same DOM.
 *
 * Runs a single CDP eval on the still-open tab to find:
 * - <img> elements near article links (existing image enrichment)
 * - <video> src, <iframe> embeds, og:video meta (video signals)
 * - og:image, og:title, article:published_time (metadata)
 *
 * This is zero additional navigation — the tab is already open
 * from the articleScript call.
 *
 * @param {string} tabId - CDP tab ID (still open)
 * @param {Array<{title: string, url: string}>} articles - Articles from articleScript
 * @param {{harvestImages?: boolean}} [opts] - false for sources whose DOM images are never usable (#636)
 * @returns {Promise<Array>} Articles with imageUrl/hasImage/videoUrls/metadata fields added
 */
async function enrichWithMedia(tabId, articles, { harvestImages = true } = {}) {
  // #636: a source can declare its DOM images unusable (`harvestImages: false`
  // in the registry — Bing news cards expose only a CDN thumbnail or a base64
  // placeholder). The eval then skips the harvest instead of shipping an image
  // map the caller discards. The trend cache no longer feeds loadCachedImages:
  // that Phase 0 replay was retired by #356.
  const mediaScript = `
    var results = { images: {}, videos: {}, metadata: {} };
    var harvestImages = ${harvestImages};

    // Extract images near article links (existing behavior)
    if (harvestImages) {
      var links = document.querySelectorAll('a[href]');
      links.forEach(function(a) {
        var img = a.querySelector('img') || a.parentElement?.querySelector('img') || a.closest('article, .article-item, .post-item, .list-item, .kr-flow-item, .recommend-item')?.querySelector('img');
        if (img && img.src && img.src.startsWith('http')) {
          results.images[a.href] = img.src;
        }
      });
    }

    // Extract video signals from the page
    // <video> elements
    document.querySelectorAll('video[src]').forEach(function(v) {
      if (v.src) results.videos._page = results.videos._page || [];
      if (v.src && !results.videos._page.includes(v.src)) results.videos._page.push(v.src);
    });
    // <video><source> elements
    document.querySelectorAll('video source[src]').forEach(function(s) {
      if (s.src) {
        results.videos._page = results.videos._page || [];
        if (!results.videos._page.includes(s.src)) results.videos._page.push(s.src);
      }
    });
    // <iframe> embeds (YouTube, Bilibili, Douyin)
    // #945: substring list, not a regex literal — inside this template string
    // the regex's backslashes are consumed before the page ever sees them,
    // leaving "SyntaxError: Invalid regular expression flags". The hosts come
    // from the shared page-media-signals module (also used by extract-media).
    var EMBED_HOST_PLATFORMS = ${JSON.stringify(EMBED_HOST_PLATFORMS)};
    var EMBED_HOSTS = Object.keys(EMBED_HOST_PLATFORMS);
    document.querySelectorAll('iframe[src]').forEach(function(f) {
      var src = f.src || '';
      var lower = src.toLowerCase();
      var isEmbed = EMBED_HOSTS.some(function(h) { return lower.indexOf(h) !== -1; });
      if (isEmbed) {
        results.videos._page = results.videos._page || [];
        if (!results.videos._page.includes(src)) results.videos._page.push(src);
      }
    });

    // Extract metadata from <meta> tags
    var ogImage = document.querySelector('meta[property="og:image"]')?.getAttribute('content');
    var ogTitle = document.querySelector('meta[property="og:title"]')?.getAttribute('content');
    var ogVideo = document.querySelector('meta[property="og:video"]')?.getAttribute('content');
    var PAGE_DATE_SELECTORS = ${JSON.stringify(PAGE_DATE_META_SELECTORS)};
    var publishedTime = null;
    for (var i = 0; i < PAGE_DATE_SELECTORS.length && !publishedTime; i++) {
      publishedTime = document.querySelector(PAGE_DATE_SELECTORS[i])?.getAttribute('content');
    }
    if (ogImage) results.metadata.ogImage = ogImage;
    if (ogTitle) results.metadata.ogTitle = ogTitle;
    if (publishedTime) results.metadata.publishedTime = publishedTime;
    if (ogVideo) {
      results.videos._page = results.videos._page || [];
      if (!results.videos._page.includes(ogVideo)) results.videos._page.push(ogVideo);
    }

    return results;
  `;
  // #945: the media script returns an object, so it goes through the
  // value-transparent eval — extractFromTab's array narrowing would discard it.
  const mediaData = await evalInTab(tabId, mediaScript);
  if (!mediaData || typeof mediaData !== "object" || Array.isArray(mediaData)) return articles;

  var pageVideos = (mediaData.videos && mediaData.videos._page) || [];
  var metadata = mediaData.metadata || {};

  return articles.map(function (a) {
    // #636: an opted-out source carries no imageUrl at all — not from the
    // extraction script and not from the harvest — so nothing unusable can be
    // cached as topics[].images[].
    var imgUrl = harvestImages
      ? a.imageUrl || (mediaData.images && mediaData.images[a.url]) || null
      : null;
    var result = Object.assign({}, a, {
      imageUrl: imgUrl,
      hasImage: !!imgUrl,
    });
    if (pageVideos.length > 0) result.videoUrls = pageVideos.slice();
    if (Object.keys(metadata).length > 0) result.metadata = Object.assign({}, metadata);
    return result;
  });
}

/**
 * Collect articles from one source via CDP.
 *
 * Returns `{articles, status}` — status carries the non-zero-result outcome
 * ("need_login" | "captcha" | "script-error" | "cdp-timeout" | null) so the
 * collectFromSource trajectory recorder (#200) can label WHY a layer produced
 * nothing.
 * "script-error" (#308): the extraction script itself threw — no retry,
 * reported loudly, the caller's fallback chain takes over.
 * "cdp-timeout": the proxy's own eval transport failed (timeout / websocket
 * drop) — marked `transient` on ScriptError so it is not reported as a broken
 * script; the fallback chain still takes over.
 */
/**
 * CDP-DOM date semantics (#309 publishedAt two-tier ruling, 2026-09-15
 * grilling verdict): API/RSS/pool tiers must carry publishedAt (fail-closed);
 * CDP DOM extractions are the degraded tier until selectors land. Applied to
 * every article that survived the CDP layers (primary + site: fallback):
 *
 * - an articleScript-extracted publishedAt stays untouched (x_search and
 *   threads `time[datetime]` are real DOM date assertions);
 * - otherwise og-meta `article:published_time` (collected by enrichWithMedia)
 *   is promoted to the top level via normalizePublishedDate — a real date
 *   assertion from the page itself;
 * - articles still without a date get `dateDegraded: true` — fail-closed (no
 *   fabricated dates), and the marker makes "no recency assertion" explicit
 *   and auditable instead of an indistinguishable absent field.
 */
function markCdpDomDateSemantics(articles) {
  return articles.map((a) => {
    if (a.publishedAt) return a;
    const promoted = a.metadata?.publishedTime
      ? normalizePublishedDate(a.metadata.publishedTime)
      : undefined;
    if (promoted) return { ...a, publishedAt: promoted };
    return { ...a, dateDegraded: true };
  });
}

/**
 * Post-guards applied to every article batch that survived a CDP layer
 * (primary + site: fallback — review 2026-09-19: one composition so the two
 * call sites cannot drift): relevance guard first, then the #309 CDP-DOM
 * date semantics.
 */
function applyCdpPostGuards(keyword, articles, label) {
  return markCdpDomDateSemantics(applyRelevanceGuard(keyword, articles, label));
}

async function collectFromCdp(source, keyword) {
  if (!cdpAvailable) return { articles: [], status: null };
  // #67: Read from capabilities.articles with top-level fallback
  const cap = source.capabilities?.articles;
  // #1240: resolve through the shared helper — API-only sources carry a null
  // CDP url, and a throwing getter is a fail-safe null, not a layer crash.
  const url = buildSourceSearchUrl(source, keyword);
  if (!url) return { articles: [], status: null };
  console.log(`\n🔍 Scraping ${source.label} (${source.name}) via CDP...`);

  let tabId;
  try {
    tabId = await cdpNewTab(url);
    console.log(`  📑 Opened tab: ${tabId.substring(0, 12)}...`);
  } catch (e) {
    console.warn(`  ⚠️  Failed to open ${source.label}: ${e.message}`);
    return { articles: [], status: null };
  }

  // Wait for page to load
  await new Promise((r) => setTimeout(r, PAGE_LOAD_WAIT_MS));
  const loaded = await waitForPageLoad(tabId);

  if (!loaded) {
    console.warn(`  ⚠️  Page did not finish loading, attempting extraction anyway...`);
  }

  // #346: the source's own login gate runs BEFORE the generic anti-bot
  // vocabulary — a logged-out page's login panel carries anti-bot words
  // (xhs's 「获取验证码」 matches 「验证码」), so the old anti-bot-first order
  // failed this layer as a site challenge while the real instruction was
  // "log in again". #89 P2's interstitial check is unchanged, it just runs
  // after the login gate; the shared sequence lives in cdp-client.runPageGates.
  const gate = await runPageGates({ tabId, ...resolveLoginGate(source) });
  if (gate?.gate === "login") {
    // The registry's login vocabulary is closed at need_login / captcha. Any
    // other non-ok answer from a needsAuth source's own gate is still a
    // login-class failure — a session a human can restore — not a challenge.
    const status = gate.status === "captcha" ? "captcha" : "need_login";
    if (status === "captcha") {
      console.warn(`  ⚠️  ${source.label} 触发验证码，请在 Chrome 中手动通过验证码后重试`);
    } else {
      console.warn(`  ⚠️  ${source.label} requires login — CDP failed`);
    }
    await cdpCloseTab(tabId);
    return { articles: [], status };
  }
  if (gate?.gate === "anti_bot") {
    console.warn(
      `  ⚠️  ${source.label} anti-bot interstitial detected ("${gate.status}") — CDP layer fails, fallback chain takes over`,
    );
    await cdpCloseTab(tabId);
    return { articles: [], status: "anti_bot" };
  }

  // Extract articles — #89 P1: up to 3 escalating-backoff retries in
  // extractWithRetry instead of a single fixed 3s retry.
  // #308: a broken extraction script (ScriptError) stops the retry loop
  // immediately and is reported as status "script-error" — the trajectory
  // and source-health streak see it while the chain stays fail-open.
  // A transient CDP transport failure (proxy eval timeout) arrives as the
  // same ScriptError but is reported as "cdp-timeout" instead.
  // Transport failures rethrow and surface in failedSources as before.
  const articleScript = cap?.articleScript ?? source.articleScript;
  let articles;
  try {
    articles = await extractWithRetry(tabId, articleScript);
  } catch (e) {
    await cdpCloseTab(tabId);
    if (e instanceof ScriptError) {
      if (e.transient) {
        // The CDP proxy's own eval timeout / websocket drop arrives in the same
        // {error} envelope as a page-script throw — it says nothing about the
        // script, so report a transport timeout and let the chain fail open.
        console.warn(
          `  ⏱  ${source.label} CDP eval transport failed (not a broken script): ${e.message}`,
        );
        return { articles: [], status: "cdp-timeout" };
      }
      console.warn(`  🚨 ${source.label} extraction script broken (no retry, #308): ${e.message}`);
      return { articles: [], status: "script-error" };
    }
    throw e;
  }
  console.log(`  📊 Extracted ${articles.length} articles`);

  // #89 P2 (2026-09-23): the captcha *widget* is only evidence of an
  // interstitial together with an empty extraction. Consulting it in the
  // pre-flight gate above made the CDP layer fail outright on any page that
  // merely embeds a captcha container — measured on techcrunch / guancha,
  // whose search pages render results normally — so the strong answer is asked
  // for here, at the "and nothing came back either" checkpoint.
  if (articles.length === 0) {
    const domAntiBot = await detectAntiBot(tabId, { allowDomHint: true });
    if (domAntiBot) {
      await cdpCloseTab(tabId);
      console.warn(
        `  ⚠️  ${source.label} anti-bot interstitial detected ("${domAntiBot}") on an empty extraction — CDP layer fails, fallback chain takes over`,
      );
      return { articles: [], status: "anti_bot" };
    }
  }

  // R1: Extract imageUrl from the same DOM — zero additional requests.
  // The tab is still open; we run a second eval to find images alongside
  // the same article items. enrichWithImages adds imageUrl/hasImage to
  // each article that has a matching image. A source declaring
  // `harvestImages: false` opts out (#636).
  if (articles.length > 0) {
    try {
      articles = await enrichWithMedia(tabId, articles, {
        harvestImages: source.harvestImages !== false,
      });
    } catch (e) {
      // Non-fatal — articles without media still work for trend discovery.
      // #945: a ScriptError is our own generated script failing to parse or
      // run — a code defect, not a network blip — so it gets a loud prefix
      // instead of blending into the generic warning.
      if (e instanceof ScriptError) {
        console.warn(`  🚨 ${source.label} media enrichment script broken: ${e.message}`);
      } else {
        console.warn(`  ⚠️  Media enrichment failed: ${e.message}`);
      }
    }
  }

  // Close tab
  await cdpCloseTab(tabId);
  console.log("  🚪 Tab closed");

  return { articles, status: null };
}

async function collectFromApi(source, keyword) {
  // #67: Read from capabilities.articles with top-level fallback
  const api = source.capabilities?.articles?.apiSearch ?? source.apiSearch;
  if (!api) return [];

  const url = api.url(keyword || DEFAULT_KEYWORDS[0]);
  if (!url) return [];

  console.log(`  🔌 Trying API direct-connect for ${source.label}...`);

  const maxAttempts = 1 + Math.max(api.retriesOnTimeout ?? 0, api.retriesOnNetworkError ?? 1);

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const fetchOptions = {
        method: "GET",
        headers: api.headers || {},
        // api.timeoutMs lets a source opt into a longer budget (searxng_search:
        // self-hosted metasearch aggregates 200+ engines, ~10-20s per query —
        // the 15s default aborts it mid-flight and reads as network-error).
        signal: AbortSignal.timeout(api.timeoutMs ?? 15000),
      };

      const resp = await fetch(url, fetchOptions);

      if (!resp.ok) {
        // #89 P1: 429/503 mean "slow down" — back off an order of magnitude
        // longer than normal retries and try once more before giving up.
        if (resp.status === 429 || resp.status === 503) {
          const delayMs = rateLimitBackoffDelayMs();
          console.warn(
            `  ⏳ API HTTP ${resp.status} for ${source.label} — backing off ${(delayMs / 1000).toFixed(0)}s, retrying once (#89 P1)`,
          );
          await new Promise((r) => setTimeout(r, delayMs));
          const retryResp = await fetch(url, fetchOptions);
          if (retryResp.ok) {
            const text = await retryResp.text();
            const articles = api.parser(text);
            console.log(`  📊 API extracted ${articles.length} articles (after backoff)`);
            return articles;
          }
          console.warn(`  ⚠️  API still HTTP ${retryResp.status} for ${source.label} — giving up`);
          return [];
        }
        console.warn(`  ⚠️  API returned HTTP ${resp.status} for ${source.label}`);
        return [];
      }

      const text = await resp.text();
      const articles = api.parser(text);
      console.log(`  📊 API extracted ${articles.length} articles`);

      return articles;
    } catch (e) {
      const isTimeout =
        e?.name === "TimeoutError" ||
        e?.name === "AbortError" ||
        /timeout|timed out|aborted/i.test(e?.message || "");
      // Cloudflare edges occasionally reset a healthy large-body read
      // (`TypeError: fetch failed`) before the timeout. That is a transport
      // failure, not a dead source; retry it under the same budget.
      const isTransport =
        /fetch failed|ECONNRESET|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|socket hang up|network/i.test(
          e?.message || "",
        );
      console.warn(`  ⚠️  API direct-connect failed for ${source.label}: ${e.message}`);
      if ((isTimeout || isTransport) && attempt < maxAttempts) {
        console.warn(
          `  🔁 Retrying ${source.label} after ${isTimeout ? "timeout" : "network error"} (${attempt + 1}/${maxAttempts})...`,
        );
        await new Promise((r) => setTimeout(r, 3000));
        continue;
      }
      return [];
    }
  }

  return [];
}

async function collectFromMcp(source, keyword) {
  // #67: Read from capabilities.articles with top-level fallback
  const fb = source.capabilities?.articles?.mcpFallback ?? source.mcpFallback;
  if (!fb) return [];

  console.log(`  📡 Trying MCP fallback for ${source.label}...`);

  const result = await callMcpTool({
    command: fb.command,
    args: fb.args,
    toolName: fb.toolName,
    toolArgs: fb.toolArgs(keyword || DEFAULT_KEYWORDS[0]),
    timeoutMs: fb.timeoutMs || 30000,
  });

  if (!result.success) {
    console.warn(`  ⚠️  MCP fallback failed: ${result.error}`);
    return [];
  }

  const parsed = parseMcpResult(result.data);
  const articles = fb.resultMapper(parsed);
  console.log(`  📊 MCP extracted ${articles.length} articles`);

  return articles;
}

/**
 * Issue #90: direct Bigsong API fallback — same upstream as the (retired) MCP
 * bridge, minus the subprocess + JSON-RPC hop. apiFallback carries the
 * resultMapper; the search function is picked per source (xhs → dots-chat,
 * x → SEARCH_MODEL).
 *
 * #307: when apiFallback.promptTemplate is set (mcp_grok_search), the query
 * is built from the registry-owned template (explicit 7-day window, dated
 * results, wiki/review exclusion) instead of passing the raw keyword —
 * x_search keeps the raw keyword (the platform query IS the keyword).
 *
 * @param {Object} source - Source definition from source-registry
 * @param {string|null} keyword - Search keyword (null → DEFAULT_KEYWORDS[0])
 * @param {Object} apiFallback - apiFallback config (resultMapper + optional
 *   promptTemplate)
 * @returns {Array} Extracted articles, or empty array on failure
 */
async function collectFromBigsong(source, keyword, apiFallback) {
  console.log(`  🔎 Trying Bigsong API for ${source.label}...`);

  const kw = keyword || DEFAULT_KEYWORDS[0];
  const query = apiFallback.promptTemplate
    ? apiFallback.promptTemplate.buildQuery(kw, { today: new Date().toISOString().slice(0, 10) })
    : kw;
  const search = source.name === "xhs" ? searchXhs : searchX;
  const result = await search(query, apiFallback);

  if (!result.success) {
    console.warn(`  ⚠️  Bigsong API failed: ${result.error}`);
    return [];
  }

  const mapped = apiFallback.resultMapper(result.data);
  console.log(`  📊 Bigsong API extracted ${mapped.length} articles`);

  return mapped;
}

/**
 * Issue #66 Step 0.5: should CDP be skipped when the API layer returned 0?
 *
 * True when the source's CDP url points at the SAME endpoint as its API url
 * (e.g. wechat2rss_* RSS feeds, hackernews_search Algolia JSON, reddit_search
 * .json): same URL means same result, so opening a browser tab after an API
 * failure is pure waste. Sources whose CDP url is a distinct site-search page
 * (gnews, arxiv_search, github_search, ...) keep the normal fallback.
 *
 * @param {Object} source - Source definition from source-registry
 * @param {string|null} keyword - Search keyword (null → DEFAULT_KEYWORDS[0])
 * @returns {boolean} true when CDP fallback after API failure is redundant
 */
export function shouldSkipCdpOnApiFail(source, keyword) {
  // #67: Read from capabilities.articles with top-level fallback
  const cap = source?.capabilities?.articles;
  const apiSearch = cap?.apiSearch ?? source?.apiSearch;
  // #1240: an API-only source has no CDP page at all. This is a hard gate,
  // not the #66 "same endpoint, pure waste" optimisation below.
  if (apiSearch && (source?.apiOnly || cap?.apiOnly)) return true;
  const cdpUrlFn = cap?.url ?? source?.url;
  if (!apiSearch || !cdpUrlFn) return false;

  const kw = keyword || DEFAULT_KEYWORDS[0];
  let apiUrl;
  let cdpUrl;
  try {
    apiUrl = apiSearch.url(kw);
    cdpUrl = cdpUrlFn(kw);
  } catch {
    return false; // Can't prove redundancy → keep the normal fallback
  }
  return !!apiUrl && apiUrl === cdpUrl;
}

// Exported for tests/integration drivers (same pattern as shouldSkipCdpOnApiFail)
/**
 * Record one source's collected articles into the discovery-side search
 * cache (#198 Item 6). Write-side only — discovery never READS the cache
 * (news discovery needs fresh results); the downstream asset-sourcer process
 * is the consumer, via its existing 24h-TTL getOrSearchResults path.
 *
 * @param {object|null} cache - live cache envelope, or null (unscoped mode)
 * @param {object} opts
 * @param {string} opts.source - source name (asset-sourcer's cache key half)
 * @param {string|null} opts.keyword - search keyword; trend mode has none, and
 *   the cache is keyword-scoped, so null records nothing
 * @param {Array} opts.articles - collected candidates (registry articleScript
 *   shape: {title, url, type, ...}) — empty sets record nothing, matching the
 *   "failure indistinguishable from empty" policy of the cache module
 * @returns {boolean} true when the cache was modified and needs saving
 */
export function recordCollectedArticles(cache, { source, keyword, articles }) {
  if (!cache || !keyword || !articles || articles.length === 0) return false;
  return recordSearchResults(cache, { source, keyword, results: articles });
}

// ─── #269 Phase 1: dead-source detection + quarantine skip ───

/** Pre-flight probe timeout. Tunable: long enough for slow CN sites, short enough not to stall a 60-source run. */
export const DEAD_URL_PROBE_TIMEOUT_MS = 8000;

/**
 * #269 Phase 1: lightweight pre-flight probe of a source's search URL.
 *
 * HEAD first; on statuses that commonly mean "HEAD is blocked but GET works"
 * (403/405/429/501) retry once with GET before judging. Network errors fail
 * open (httpStatus null → judgeUrlProbe keeps the source alive) — the probe
 * must never break collection, only catch proven-dead URLs.
 *
 * @param {string} url - the registered search URL
 * @param {{fetchFn?: typeof fetch, timeoutMs?: number}} [opts] - fetchFn injectable (tests)
 * @returns {Promise<{httpStatus: number|null, finalUrl: string|null, error?: string}>}
 */
export async function probeSourceUrl(url, opts = {}) {
  const fetchFn = opts.fetchFn ?? fetch;
  const timeoutMs = opts.timeoutMs ?? DEAD_URL_PROBE_TIMEOUT_MS;
  const fetchOpts = (method) => ({
    method,
    redirect: "follow",
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ChinaAINews-discovery",
    },
  });
  try {
    let resp = await fetchFn(url, fetchOpts("HEAD"));
    if ([403, 405, 429, 501].includes(resp.status)) {
      resp = await fetchFn(url, fetchOpts("GET"));
    }
    return { httpStatus: resp.status, finalUrl: resp.url || url };
  } catch (e) {
    return { httpStatus: null, finalUrl: null, error: e?.message || String(e) };
  }
}

/**
 * Resolve a source's registered CDP search URL (capabilities.articles.url with
 * top-level fallback, default keyword). This is the single resolution rule used
 * by collectFromCdp and the URL-health tooling; an API-only source (#1240)
 * carries no CDP url, so it resolves to null rather than opening a tab.
 *
 * @param {Object} source - source definition
 * @param {string|null} keyword
 * @returns {string|null} search URL, or null when the source has none
 */
export function buildSourceSearchUrl(source, keyword) {
  const cap = source?.capabilities?.articles;
  const urlFn = cap?.url ?? source?.url;
  if (typeof urlFn !== "function") return null;
  try {
    return urlFn(keyword || DEFAULT_KEYWORDS[0]);
  } catch {
    return null;
  }
}

/**
 * #269 Phase 1: keyword relevance guard for one scraped result set.
 *
 * A large result set (>= RELEVANCE_MIN_RESULTS) with 0 keyword hits in
 * title/url is a false positive — the demonstrated form is CDP being
 * redirected to a site homepage where articleScript's link-grab fallback
 * scrapes every link. Invalidated sets are discarded so the fallback chain
 * still runs; small or keyword-hitting sets pass untouched (no over-killing).
 * Trend mode (no keyword) always passes.
 *
 * @param {string|null} keyword
 * @param {Array<{title?: string, url?: string}>} articles
 * @param {string} sourceLabel - for the log line
 * @returns {Array} the filtered articles (same array when passing)
 */
export function applyRelevanceGuard(keyword, articles, sourceLabel) {
  const verdict = judgeRelevance(keyword, articles);
  if (!verdict.invalid) return articles;
  console.warn(
    `  🚫 ${sourceLabel}: ${verdict.total} results but 0 keyword hits ("${keyword}") — discarding as false positive (#269)`,
  );
  return [];
}

/**
 * #1663: the keyword this source should be searched with.
 *
 * An explicit operator keyword wins everywhere. In trend mode (no keyword) the
 * source's locale decides the default: English engines get the English default
 * ("China AI") instead of the Chinese one, which used to read back as a
 * zero-result source (#1663: hackernews_search answered `nbHits: 0` for
 * `query=AI大模型` and had hits for `query=China AI`). A source that declares
 * `supportsKeyword: false` keeps the null fallback so its URL builder behaves
 * exactly as before.
 *
 * The relevance guard still receives the ORIGINAL keyword: trend mode has no
 * keyword by design and its large result sets must keep passing (#269).
 *
 * @param {Object} source - source definition
 * @param {string|null} keyword
 * @returns {string|null}
 */
export function resolveSearchKeyword(source, keyword) {
  if (keyword) return keyword;
  if (source?.supportsKeyword === false) return null;
  return keywordForSource(source, DEFAULT_KEYWORDS[0], DEFAULT_KEYWORDS[1]);
}

/**
 * #1663: a keyed API source whose key is absent was never asked. The run must
 * record that as `unconfigured` instead of folding it into the zero-result
 * streak that drives review/quarantine — gnews and currents sat on
 * `dead-url-recheck ×13/×8` purely because nobody had configured their keys.
 *
 * @param {Object} source - source definition
 * @returns {{name: string, missingKey: string}|null}
 */
export function unconfiguredSource(source) {
  const missingKey = missingApiKey(source?.capabilities?.articles);
  return missingKey ? { name: source.name, missingKey } : null;
}

/**
 * #1663: the source-health ledger entry for one source, or null when the run
 * cannot speak for it. An unconfigured source never enters
 * `source-health.json`: no zero run, no streak increment, no quarantine, and
 * no silent streak reset through a fallback delivery.
 *
 * Extracted from the collection loop so the invariant is testable without a
 * live run.
 *
 * @param {{name: string}} source
 * @param {{unconfigured?: boolean, count?: number, zeroReason?: string, probe?: object, recheck?: boolean}} [outcome]
 * @returns {{name: string, count: number, zeroReason?: string, probe?: object, recheck?: boolean}|null}
 */
export function healthEntryForSource(source, outcome = {}) {
  if (outcome.unconfigured) return null;
  // #1693: a local service that could not start says nothing about the
  // source's selectors — same ruling as `unconfigured`, different cause.
  if (outcome.zeroReason === "service-unavailable") return null;
  const { count = 0, zeroReason, probe, recheck } = outcome;
  return {
    name: source.name,
    count,
    ...(zeroReason ? { zeroReason } : {}),
    ...(probe ? { probe } : {}),
    ...(recheck ? { recheck: true } : {}),
  };
}

export async function collectFromSource(source, keyword, recorder = null, deps = {}) {
  const {
    collectApi = collectFromApi,
    collectCdp = collectFromCdp,
    collectBigsong = collectFromBigsong,
    collectMcp = collectFromMcp,
    searchPoolFn = searchPool,
    isPoolEligibleFn = isPoolEligible,
    probeFn = probeSourceUrl,
    probeCache = new Map(),
    ensureSearxngFn = ensureSearxng,
  } = deps;

  // #200: per-layer outcome trajectory. Each event is
  // {source, layer, count, reason?} — count null means the layer didn't run
  // or failed structurally, and reason explains why ("zero-results",
  // "need_login", "captcha", "api-parse-error", "skipped-same-url-as-api").
  // #269 extras: "dead-url" (probe verdict), "invalid-relevance" (keyword
  // guard) — plus optional `probe`/`extracted` fields, add-only.
  // #308 extra: "script-error" (broken extraction script, no retry).
  // #1693 extra: "service-unavailable" (local sidecar could not start; the
  // source was skipped for this run, not a zero-result).
  const record = (layer, count, reason = undefined, extras = undefined) => {
    try {
      recorder?.({
        source: source.name,
        layer,
        count,
        ...(reason ? { reason } : {}),
        ...(extras ?? {}),
      });
    } catch {
      // a broken recorder must never break collection
    }
  };

  // #891: ensure right before this source is collected, not only at run start
  // (a long research run can outlive the park window). The SEARXNG_AUTO_START
  // opt-out lives inside ensureSearxng.
  // 2026-12-22: Colima itself is started on demand here — the one place that
  // is actually about to use SearXNG — instead of in the idle/park lifecycle.
  // #1693: don't swallow the outcome. A local service that cannot start is an
  // environment state ("service-unavailable"), not a dead selector: skip the
  // source for this run and keep it out of the zero-result streak, otherwise a
  // parked container the lifecycle failed to wake looks like a broken source
  // and marches the source into quarantine. Benign opt-outs
  // (auto-start-disabled / not-macos) mean "we did not try" — keep the old
  // fail-open path so a manually managed instance still gets collected.
  if (source?.name === "searxng_search") {
    const ensured = await ensureSearxngFn({ quiet: true, startColima: true }).catch((e) => ({
      ok: false,
      reason: "ensure-threw",
      error: String(e?.message || e),
    }));
    if (!ensured?.ok && !BENIGN_ENSURE_REASONS.has(ensured?.reason)) {
      record("service", null, "service-unavailable", { ensureReason: ensured?.reason });
      console.warn(
        `  🚫 ${source.label}: local SearXNG unavailable (${ensured?.reason ?? "unknown"}) — skipped this run, not counted as a zero-result`,
      );
      return [];
    }
  }

  // #1663: a keyed source with no key cannot run its API layer. Label the
  // trajectory `unconfigured` (a configuration state, not a dead selector)
  // and skip only that layer — a CDP/site fallback may still deliver. The run
  // loop keeps such a source out of the zero-result streak entirely.
  const unconfigured = unconfiguredSource(source);
  if (unconfigured) {
    console.warn(
      `  🔑 ${source.label}: ${unconfigured.missingKey} is not set — API layer skipped (unconfigured, not a zero-result run)`,
    );
    record("config", null, "unconfigured", { missingKey: unconfigured.missingKey });
  }

  // #1663: trend mode (no operator keyword) searches each source in its own
  // locale. The guard below keeps the original keyword so its documented
  // "trend mode always passes" behavior is unchanged.
  const searchKeyword = resolveSearchKeyword(source, keyword);

  // #269 Phase 1: pre-flight probe of the source's own search URL before the
  // CDP layer opens a tab. Cached per URL within the run; verdicts are judged
  // by judgeUrlProbeForSource (fail-open on network errors, and never against a
  // source the bare probe cannot speak for — login-gated #285 or
  // geo/cookie-redirected #888). A dead URL skips the CDP layer with reason
  // "dead-url" so googleSiteFallback/mcpFallback take over.
  // The verdict is a function of (source, url) but the cache is keyed by URL
  // alone: safe only because the caller-level isProbeAuthoritative() gate below
  // means a non-authoritative source never writes or reads this cache.
  async function probeSearchUrlGate() {
    const searchUrl = buildSourceSearchUrl(source, searchKeyword);
    if (!searchUrl) return null;
    if (!probeCache.has(searchUrl)) {
      const raw = await probeFn(searchUrl);
      probeCache.set(
        searchUrl,
        // #285: source-aware judging — the raw judge cannot tell a login wall
        // from a dead route, which is how #317 left the recheck path misjudging
        // auth-walled sources. Belt and braces alongside the caller-level gate.
        { searchUrl, ...raw, ...judgeUrlProbeForSource(source, { searchUrl, ...raw }) },
      );
    }
    return probeCache.get(searchUrl);
  }

  // #67: Read from capabilities.articles with top-level fallback.
  // Rule (#199 2.6): after enrichWithCapabilities() every source carries a
  // capabilities object — read `cap.x` only from here down. The `?? source.x`
  // fallbacks below exist for pre-enrich callers (registry literals, tests);
  // new code must not add more of them.
  const cap = source.capabilities?.articles;
  const apiSearch = cap?.apiSearch ?? source.apiSearch;
  const googleSiteFallback = cap?.googleSiteFallback ?? source.googleSiteFallback;
  // #358: HTTP-native site: layer (SearXNG `site:<domain>` with a host filter).
  // Capabilities-only: this layer postdates #199, so it gets no pre-enrich read.
  const apiSiteFallback = cap?.apiSiteFallback;
  const mcpFallback = cap?.mcpFallback ?? source.mcpFallback;
  const apiFallback = cap?.apiFallback ?? source.apiFallback;
  const useCleanTitle = cap?.useCleanTitle ?? source.useCleanTitle;

  // Step 0: Try API direct-connect (if configured — Issue #34). #1663: a
  // missing key means the request would go out unauthenticated and read back
  // as a source failure — skip the layer, keep the fallback chain.
  let articles = [];
  if (apiSearch && !unconfigured) {
    try {
      articles = await collectApi(source, searchKeyword);
    } catch (e) {
      record("api", null, "api-parse-error");
      throw e;
    }
    record("api", articles.length, articles.length === 0 ? "zero-results" : undefined);
  }

  // Step 0.5 (Issue #66): If API failed AND the CDP url is the same endpoint
  // as the API url, skip CDP — same URL, same result, pure browser waste.
  // Sources without an API are unaffected (shouldSkipCdpOnApiFail returns false).
  if (articles.length === 0 && !shouldSkipCdpOnApiFail(source, searchKeyword)) {
    // #269 Phase 1: pre-flight probe before Layer 1 CDP. Only meaningful when
    // CDP is actually available (otherwise the layer no-ops anyway) and only
    // for sources that register their own search URL.
    let probeVerdict = null;
    if (cdpAvailable && isProbeAuthoritative(source)) {
      // #285 (generalizing #317): an auth-walled page answers the bare probe
      // fetch with 4xx while the cookie-carrying CDP layer renders it fine
      // (s.weibo.com 404 → CDP 19/19, live-verified). #888 adds the second
      // class: a geo/cookie-redirected source (bing_news) whose bare fetch
      // bounces to another region's homepage while CDP opens the search page.
      // The probe has no session, so it can only report "no session", never
      // "no source" — skip it and let the CDP layer's own checks decide
      // (fail-open). The same predicate guards the quarantine recheck path
      // below; both live in lib/source-health.mjs so future gates cannot drift
      // apart again.
      try {
        probeVerdict = await probeSearchUrlGate();
      } catch {
        probeVerdict = null; // probe must never break collection
      }
    }
    if (probeVerdict?.dead) {
      console.warn(
        `  🚫 ${source.label} search URL is dead (${probeVerdict.reason}: ${probeVerdict.detail}) — skipping CDP layer (#269)`,
      );
      record("cdp", null, "dead-url", {
        probe: {
          at: Date.now(),
          url: probeVerdict.searchUrl,
          httpStatus: probeVerdict.httpStatus,
          finalUrl: probeVerdict.finalUrl,
          reason: probeVerdict.reason,
          detail: probeVerdict.detail,
        },
      });
    } else {
      const { articles: cdpArticles, status } = await collectCdp(source, searchKeyword);
      const extractedCount = cdpArticles.length;
      articles = applyCdpPostGuards(keyword, cdpArticles, source.label);
      const guardInvalidated = articles.length === 0 && extractedCount > 0;
      record(
        "cdp",
        articles.length,
        status ??
          (articles.length === 0
            ? guardInvalidated
              ? "invalid-relevance"
              : "zero-results"
            : undefined),
        guardInvalidated ? { extracted: extractedCount } : undefined,
      );
    }
  } else if (articles.length === 0 && apiSearch && !unconfigured) {
    // #200: same-endpoint skip — by design there is no next layer after the
    // API; the explicit reason keeps this from reading as "all layers dead".
    // #1240: API-only sources reach this branch too (no CDP layer exists);
    // the shared skip reason stays so telemetry vocabulary does not fork.
    record("cdp", null, "skipped-same-url-as-api");
  }

  // Step 1.5 (#358): HTTP-native site: fallback — SearXNG `site:<domain>` with
  // a host filter on `result.url`. This exists for the shape reddit_search has:
  // the api endpoint refuses anonymous clients outright (403 + block page) and
  // the CDP fallback is the SAME url, so no browser session can rescue it. The
  // layer is api-shaped (cheap HTTP), which is why it is not a googleSiteFallback.
  if (articles.length === 0 && apiSiteFallback?.url) {
    if (apiSiteFallback.lifecycle === "searxng") {
      // #891: a parked container is a park state, not a dead layer.
      await ensureSearxng({ quiet: true, startColima: true }).catch(() => {});
    }
    console.log(`  🛰  Trying ${apiSiteFallback.site ?? "site:"} fallback for ${source.label}...`);
    const fallbackSource = {
      ...source,
      name: source.name + "_api_fallback",
      label: source.label + " (api fallback)",
      // #292 lesson: cap wins over the spread source, so the synthesized
      // source must override capabilities.articles.apiSearch explicitly.
      capabilities: {
        ...(source.capabilities ?? {}),
        articles: { ...(cap ?? {}), apiSearch: apiSiteFallback },
      },
    };
    const raw = await collectApi(fallbackSource, searchKeyword);
    // Same relevance guard the CDP layers get: SearXNG drops `site:` on some
    // engines, so a result set can be large and entirely off-topic.
    articles = applyRelevanceGuard(keyword, raw, `${source.label} (api fallback)`);
    const apiGuardInvalidated = articles.length === 0 && raw.length > 0;
    record(
      "api-site-fallback",
      articles.length,
      articles.length === 0
        ? apiGuardInvalidated
          ? "invalid-relevance"
          : "zero-results"
        : undefined,
      apiGuardInvalidated ? { extracted: raw.length } : undefined,
    );
  }

  // Step 2: If CDP failed and CDP fallback is configured, try it
  if (articles.length === 0 && googleSiteFallback) {
    console.log(`  📡 Trying CDP fallback for ${source.label}...`);
    const fallbackSource = {
      ...source,
      name: source.name + "_fallback",
      label: source.label + " (fallback)",
      url: googleSiteFallback.url,
      articleScript: googleSiteFallback.articleScript,
      loginCheckScript: null,
      needsAuth: false,
      // #292 root-cause fix: collectFromCdp reads `cap?.url ?? source.url` and
      // `cap?.articleScript ?? source.articleScript` (#199 rule — cap wins).
      // The spread above inherits the ORIGINAL capabilities, whose url/
      // articleScript shadowed the Google fallback — the fallback silently
      // re-scraped the original page and always recorded zero-results.
      capabilities: {
        ...(source.capabilities ?? {}),
        articles: {
          ...(cap ?? {}),
          url: googleSiteFallback.url,
          articleScript: googleSiteFallback.articleScript,
          loginCheckScript: null,
          needsAuth: false,
        },
      },
    };
    const { articles: fbArticles, status } = await collectCdp(fallbackSource, searchKeyword);
    const fbExtractedCount = fbArticles.length;
    // #269 Phase 1: the fallback uses the same scrape-anything collectCdp path
    // (run-1 evidence: Google's consent/anti-bot page fed the shared script's
    // link-grab fallback → 534 junk links), so the relevance guard applies here
    // exactly as it does to the primary CDP layer.
    articles = applyCdpPostGuards(keyword, fbArticles, `${source.label} (fallback)`);
    const fbGuardInvalidated = articles.length === 0 && fbExtractedCount > 0;
    record(
      "google-fallback",
      articles.length,
      status ??
        (articles.length === 0
          ? fbGuardInvalidated
            ? "invalid-relevance"
            : "zero-results"
          : undefined),
      fbGuardInvalidated ? { extracted: fbExtractedCount } : undefined,
    );
  }

  // Step 2.5 (Issue #90): If still failed and a direct Bigsong API fallback is
  // configured, call lib/bigsong-api.mjs directly — no subprocess, no JSON-RPC.
  // Carriers (#307): x_search (platform-faithful X results, never preempted
  // by the pool) and mcp_grok_search (independent Grok web-search source,
  // query shaped by its registry promptTemplate).
  if (articles.length === 0 && apiFallback) {
    articles = await collectBigsong(source, searchKeyword, apiFallback);
    record("api-fallback", articles.length, articles.length === 0 ? "zero-results" : undefined);
  }

  // Step 3 (#307): Generic pool layer — explicit poolEligible sources only
  // (currently google_search). The gate no longer lives inside the
  // mcpFallback branch: the Grok bridge is retired from every material and
  // general source (#309/#307), so a pool-eligible source's chain ends here.
  if (articles.length === 0 && isPoolEligibleFn(source)) {
    console.log(`  🏊 Trying search pool for ${source.label}...`);
    // #309 (news contract, ruling (b), 2026-09-15): pool calls carry the
    // recency window — Serper tbs / Brave freshness / Tavily topic:"news"+
    // days; Jina skips fail-closed. Default 7 days (ruling); a source's own
    // tracking window (月报类 30 天) overrides so the engine fetch and the
    // downstream freshness filter share one bound.
    const poolResult = await searchPoolFn(searchKeyword || DEFAULT_KEYWORDS[0], {
      news: { days: source.tracking?.freshnessWindowDays ?? 7 },
    });
    for (const attempt of poolResult.attempts) {
      console.warn(`  ⚠️  Pool engine ${attempt.engine}: ${attempt.error}`);
    }
    if (poolResult.articles.length > 0) {
      articles = poolResult.articles;
      console.log(`  📊 Pool (${poolResult.engine}) extracted ${articles.length} articles`);
    }
    record("pool", articles.length, articles.length === 0 ? "zero-results" : undefined, {
      // #305 B: per-engine outcomes ride the pool trajectory event so the
      // run fold tracks pool:<engine> zero streaks in the shared ledger.
      poolEngines: poolHealthEntries(poolResult),
    });
  }

  // Step 3.5 (#307): Dedicated MCP fallbacks last — platform-specific bridges
  // (sogou_weixin/bilibili/weibo_hot) that the pool never replaces (#292).
  // No registry source pairs an mcpFallback with poolEligible today, but the
  // combination's semantics (empty pool → MCP) is chain-tested:
  // collect-from-source-chain.test.mjs "runs the pool before MCP for
  // pool-eligible sources, then MCP on empty pool".
  if (articles.length === 0 && mcpFallback) {
    articles = await collectMcp(source, searchKeyword);
    record("mcp", articles.length, articles.length === 0 ? "zero-results" : undefined);
  }

  // Step 4: Clean titles if needed
  if (useCleanTitle) {
    articles = articles.map((a) => ({
      ...a,
      title: cleanTitle(a.title || ""),
    }));
    // Filter out empty titles after cleaning
    articles = articles.filter((a) => a.title.length > 0);
  }

  // Add source name
  for (const a of articles) {
    a.source = source.name;
  }

  return articles;
}

// ─── Evidence grouping (issue #97) ───

/**
 * Partitions articles-capable sources into the three evidence groups from
 * issue #97:
 *
 * - directEvidence: keyword-capable sources (supportsKeyword or
 *   googleSiteFallback) — provide searchable evidence for claims.
 * - trackedFeedContext: fixed public feeds (sourceRole "tracked-feed-context",
 *   the 12 Wechat2RSS feeds) — fetched once per research run as background
 *   context within their freshness window, never direct evidence.
 * - environmentalSignals: remaining homepage-only sources — low-priority
 *   background, never presented as direct evidence.
 *
 * @param {Array<Object>} sources — articles-capable source definitions
 * @returns {{ directEvidence: Object[], trackedFeedContext: Object[], environmentalSignals: Object[] }}
 */
export function groupSourcesByEvidenceRole(sources) {
  const groups = { directEvidence: [], trackedFeedContext: [], environmentalSignals: [] };
  for (const source of sources || []) {
    if (source.sourceRole === "tracked-feed-context") {
      groups.trackedFeedContext.push(source);
      continue;
    }
    const cap = source.capabilities?.articles;
    const keywordCapable =
      (cap?.supportsKeyword ?? source.supportsKeyword) ||
      (cap?.googleSiteFallback ?? source.googleSiteFallback);
    if (keywordCapable) {
      groups.directEvidence.push(source);
    } else {
      groups.environmentalSignals.push(source);
    }
  }
  return groups;
}

/**
 * Mode-based source selection for a collection run (#97 evidence groups,
 * #309 §C ruling).
 *
 * - research: direct evidence (keyword-capable) + tracked-feed context (fixed
 *   public feeds, fetched once per run) + environmental signals — the three
 *   keyword-independent background sources (weibo_hot/datacube_ai/
 *   wechat_dongchabeating) are now ALSO collected, once per run like the
 *   tracked feeds (#309 §C ruling: they were registered-but-never-fetched
 *   before). Background role unchanged — never direct evidence.
 * - trend: all articles-capable sources (env signals were always included).
 *
 * @param {boolean} isResearchMode
 * @param {Array<Object>} articlesCapableSources — sources with capabilities.articles
 * @returns {Array<Object>} sources to collect from, in collection order
 */
export function selectSourcesForRun(isResearchMode, articlesCapableSources) {
  const groups = groupSourcesByEvidenceRole(articlesCapableSources);
  return isResearchMode
    ? [...groups.directEvidence, ...groups.trackedFeedContext, ...groups.environmentalSignals]
    : articlesCapableSources;
}

/**
 * #67: true when collecting this source consumes a limited paid quota
 * (e.g. ScrapeCreators) — read from capabilities.articles with the top-level
 * apiSearch fallback so both registry shapes are honoured.
 *
 * @param {Object} source
 * @returns {boolean}
 */
function isPaidApiSource(source) {
  return !!(source?.capabilities?.articles?.paidApi ?? source?.apiSearch?.paidApi);
}

/**
 * Paid-API sources are opt-in via --include-paid: dropped from the selection
 * by default so a normal run never spends the quota.
 *
 * #424: value-returning seam. main() used to reassign the const produced by
 * selectSourcesForRun() here, which crashed every run that had a paid source
 * and no --include-paid ("Assignment to constant variable", research and
 * trend alike). Returning the filtered list instead of mutating a binding
 * lets tests drive the same implementation the CLI runs.
 *
 * @param {Array<Object>} sources — selection from selectSourcesForRun()
 * @param {boolean} includePaid — true keeps paid sources in the run
 * @returns {{ sources: Array<Object>, skipped: Array<Object> }} skipped is
 *   empty when nothing was filtered (includePaid on, or no paid source)
 */
export function filterPaidSources(sources, includePaid = false) {
  const list = sources || [];
  const kept = [];
  const skipped = [];
  for (const source of list) {
    if (!includePaid && isPaidApiSource(source)) skipped.push(source);
    else kept.push(source);
  }
  if (skipped.length === 0) return { sources: list, skipped: [] };
  return { sources: kept, skipped };
}

/**
 * Derives the collection method recorded per discovery item (issue #97).
 * Tracked public feeds report their tracking.access ("public-rss") instead of
 * the previously hardcoded "cdp" fallback.
 *
 * @param {Object|null} source — source definition (may be null)
 * @returns {string} "public-rss" | "api" | "cdp" | "mcp" (default "cdp")
 */
export function deriveCollectionMethod(source) {
  const access = source?.tracking?.access;
  if (access) return access;
  const primary = source?.accessMethod?.primary;
  if (primary) return primary;
  return "cdp";
}

/**
 * Builds the scoped discovery.json object (issue #97 evidence-group layout).
 *
 * @param {Array<Object>} articles — collected articles (each has at least url/title + source)
 * @param {Array<{name: string, reason: string}>} failedSources — per-source failure records
 * @param {Object} options
 * @param {string} options.contentId
 * @param {string} options.runId
 * @param {string|null} options.keyword
 * @param {Array<Object>} options.sources — articles-capable sources for this universe
 *   (used for evidenceGroups, per-item sourceRole, category and collectionMethod)
 * @param {Array<{source: string, layer: string, count: number|null, reason?: string}>}
 *   [options.sourceAttempts] — per-layer outcome trajectory from collectFromSource
 *   (#200); when present, discovery.sourceHealth carries the full trajectory and
 *   the zero-result source list for manual selector review
 * @returns {Object} discovery document (schema 1.1.0)
 */
export function buildDiscoveryOutput(articles, failedSources, options) {
  const { contentId, runId, keyword, sources, sourceAttempts, unconfiguredSources } = options || {};
  const groups = groupSourcesByEvidenceRole(sources || []);
  const sourceByName = new Map((sources || []).map((s) => [s.name, s]));

  const roleBySource = new Map();
  for (const s of groups.directEvidence) roleBySource.set(s.name, "direct-evidence");
  for (const s of groups.trackedFeedContext) roleBySource.set(s.name, "tracked-feed-context");
  for (const s of groups.environmentalSignals) roleBySource.set(s.name, "environmental-signal");

  // googleSiteFallback articles carry a "<name>_fallback" source (see
  // collectFromSource Step 2) — strip the suffix to resolve the real source.
  function resolveSource(articleSourceName) {
    return (
      sourceByName.get(articleSourceName) ||
      sourceByName.get(String(articleSourceName || "").replace(/_fallback$/, "")) ||
      null
    );
  }

  return {
    schemaVersion: DISCOVERY_SCHEMA_VERSION,
    contentId,
    researchRunId: runId,
    timeWindow: { days: 7, until: new Date().toISOString().slice(0, 10) },
    locale: "zh-CN",
    sources: (articles || []).map((a) => {
      const source = resolveSource(a.source);
      return {
        url: a.url || "",
        title: a.title || "",
        snippet: a.snippet || "",
        sourceName: a.source || "",
        sourceCategory: source?.category || "",
        publishedAt: a.publishedAt || null,
        collectionMethod: source ? deriveCollectionMethod(source) : "cdp",
        collectionStatus: "ok",
        sourceRole: roleBySource.get(source?.name) || null,
      };
    }),
    failedSources: (failedSources || []).map((f) => ({
      name: f.name,
      reason: f.reason || "unknown",
    })),
    // #1663: keyed sources the run could not ask. Kept separate from
    // failedSources so a missing credential never reads as a broken source.
    ...(unconfiguredSources?.length ? { unconfiguredSources } : {}),
    evidenceGroups: {
      directEvidence: groups.directEvidence.map((s) => s.name),
      trackedFeedContext: groups.trackedFeedContext.map((s) => s.name),
      environmentalSignals: groups.environmentalSignals.map((s) => s.name),
    },
    sourceCount: (articles || []).length,
    runMetadata: {
      startedAt: new Date().toISOString(),
      keyword,
      mode: "research",
    },
    ...(sourceAttempts
      ? {
          sourceHealth: {
            attempts: sourceAttempts,
            zeroResultSources: deriveZeroResultSources(sourceAttempts),
          },
        }
      : {}),
  };
}

// ─── Main ───

/** Count articles per source — funnel evidence for trend source-issue sync. */
function countArticlesBySource(articles) {
  const counts = {};
  for (const article of articles ?? []) {
    const source = article?.source;
    if (!source) continue;
    counts[source] = (counts[source] ?? 0) + 1;
  }
  return counts;
}

async function main() {
  const mode = isResearchMode ? "research" : "trend";
  console.log(`📡 China AI News Source Search — ${mode} mode`);
  console.log("=".repeat(60));

  // R2: Select sources based on mode — only sources with capabilities.articles
  // This excludes stock_media sources (Pexels, Unsplash, etc.) which only have
  // capabilities.images/videos and should not be used for article/trend discovery.
  // Issue #97: research mode routes sources into evidence groups — direct
  // evidence (keyword-capable) plus tracked-feed context (fixed public feeds,
  // fetched once per run) are collected. #309 §C ruling: environmental signals
  // (keyword-independent background: weibo_hot/datacube_ai/wechat_dongchabeating)
  // are now collected too — once per run, same cadence as the tracked feeds —
  // while keeping their background role (never direct evidence) in the artifact.
  const articlesCapableSources = ALL_SOURCES.filter((s) => s.capabilities?.articles);
  const selectedSources = selectSourcesForRun(isResearchMode, articlesCapableSources);

  // Filter out paid-API sources unless --include-paid is passed
  // #67: Read paidApi from capabilities.articles with top-level fallback
  // #424: filterPaidSources returns the list — the old code reassigned the
  // const above and crashed every run with a paid source and no --include-paid.
  const { sources, skipped: skippedPaidSources } = filterPaidSources(selectedSources, includePaid);
  if (skippedPaidSources.length > 0) {
    const names = skippedPaidSources.map((s) => s.name).join(", ");
    console.log(`  💰 Skipping ${skippedPaidSources.length} paid-API source(s): ${names}`);
    console.log(`     Use --include-paid to enable them.`);
  }

  const sourceBreakdown = {
    news: sources.filter((s) => s.category === "news").length,
    self_media: sources.filter((s) => s.category === "self_media").length,
    international: sources.filter((s) => s.category === "international").length,
    general: sources.filter((s) => s.category === "general").length,
    last30days: sources.filter((s) => s.category === "last30days").length,
    wechat: sources.filter((s) => s.category === "wechat").length,
  };
  console.log(`  Sources: ${sources.length} (${JSON.stringify(sourceBreakdown)})`);
  if (keywordArg) {
    console.log(`  Keyword: ${keywordArg}`);
  }
  if (isResearchMode && !keywordArg) {
    console.error("❌ --research mode requires --keyword");
    process.exit(1);
  }

  // Check CDP proxy availability
  // CDP is required for most sources, but MCP-only sources (e.g. mcp_grok_search)
  // and API-based sources (e.g. reddit_search, hackernews_search) can work without it.
  // #116: Auto-start CDP proxy if not running. Graceful degradation on failure.
  //
  // Step 0.1 first. main.mjs runs the profile guard before calling us, but this
  // module is also runnable on its own (`node search-sources.mjs …`) and the
  // guard used to live *inside* `ensureCdpOrExit` — so the standalone path went
  // straight to `ensureCdpProxy()`, which picks whichever Chrome its port
  // discovery finds. Using the wrong profile does not error; it silently turns
  // real results into "login wall". Idempotent, so the main.mjs path pays
  // nothing for it.
  console.log("\n🔌 Checking CDP proxy...");
  await ensureCdpProfileGuard();
  cdpAvailable = await ensureCdpProxy();
  if (!cdpAvailable) {
    const mcpOrApiSources = sources.filter(
      (s) => s.accessMethod?.primary === "mcp" || s.apiSearch,
    ).length;
    if (mcpOrApiSources === sources.length) {
      console.log("  ⚠️  CDP proxy not available, but all sources are MCP/API-based — continuing");
    } else {
      console.warn("  ⚠️  CDP proxy could not be started. CDP sources will be skipped.");
      console.warn("     To enable: open Chrome and visit chrome://inspect/#remote-debugging");
      console.warn("     Or run: node ~/.agents/skills/web-access/scripts/check-deps.mjs");
    }
  }

  // Collect from selected sources
  const allArticles = [];
  // Per-source pre-dedup article counts for trend source-issue detection
  // (attribution-loss evidence, lib/source-issue-sync.mjs).
  const collectedBySource = {};
  const failedSources = []; // { name, reason } — issue #97 real failure reasons
  const resultsBySource = {}; // For research mode

  // #198 Item 6: in scoped mode, discovery records collected candidates to
  // the content-local search-cache.json so the asset-sourcer process reuses
  // them instead of re-opening the same CDP tab per source+keyword.
  const searchCachePath = contentIdArg
    ? join(__dirname, "content", contentIdArg, "search-cache.json")
    : null;
  const searchCache = searchCachePath ? loadSearchResultsCache(searchCachePath) : null;
  let searchCacheDirty = false;

  // #200: per-layer trajectory + cross-run zero-result streak. Thrown
  // failures still land in failedSources below; health tracking covers the
  // silent class — sources that complete but return nothing.
  const sourceAttempts = [];
  const healthRunEntries = [];
  // #1682: per-source feed-archive outcomes, folded into trending-topics.json.
  const archiveReports = [];
  // #1663: sources that never ran for lack of a key. They stay out of
  // source-health.json entirely — no zero run, no streak, no quarantine.
  const unconfiguredSources = [];

  // #269 Phase 1: load the health log BEFORE the loop so quarantined sources
  // can be skipped, and keep one shared per-run probe cache across sources.
  const healthLogPath = join(OUTPUT_DIR, "source-health.json");
  const prevHealthLog = loadSourceHealthLog(healthLogPath);
  const runNow = Date.now();
  const probeCache = new Map();

  for (const source of sources) {
    // #1876: this iteration is the source's one recheck attempt after the
    // quarantine window — a zero result must refresh quarantinedAt so the next
    // recheck waits another QUARANTINE_RECHECK_DAYS instead of firing every run.
    let supervisedRecheck = false;
    // #1663: keyed source with no key — its API layer cannot run, so this
    // source's outcome is a configuration gap, not a zero result. The
    // fallback chain still runs (a site/CDP layer may deliver); the health
    // ledger entry is suppressed below so the streak never accrues.
    const unconfigured = unconfiguredSource(source);
    if (unconfigured) {
      unconfiguredSources.push(unconfigured);
    }

    // #269 Phase 1: quarantine gate — quarantined sources are skipped outright
    // until a manual clear (delete the entry/flag in source-health.json) or a
    // passing probe recheck after QUARANTINE_RECHECK_DAYS (one per run).
    const qState = isQuarantined(prevHealthLog?.sources?.[source.name], runNow);
    if (!unconfigured && qState.quarantined && !qState.recheckDue) {
      console.log(
        `⏭️  Skipping ${source.name} — quarantined since ${new Date(prevHealthLog.sources[source.name].quarantinedAt).toISOString().slice(0, 10)} (${prevHealthLog.sources[source.name].quarantineReason ?? "zero-results"}, #269)`,
      );
      sourceAttempts.push({
        source: source.name,
        layer: "skip",
        count: null,
        reason: "quarantined",
      });
      continue;
    }
    if (!unconfigured && qState.quarantined && qState.recheckDue) {
      // #1663: the recheck must probe the same locale-matched URL the
      // collection would have used, or an English source is probed with a
      // Chinese query and re-read as dead.
      const searchUrl = buildSourceSearchUrl(source, resolveSearchKeyword(source, keywordArg));
      const recheck = await planQuarantineRecheck({ source, searchUrl, probeFn: probeSourceUrl });
      if (recheck.action === "skip") {
        console.log(
          `⏭️  Skipping ${source.name} — quarantine recheck probe still dead (${recheck.verdict.detail}, #269)`,
        );
        sourceAttempts.push({
          source: source.name,
          layer: "probe-recheck",
          count: null,
          reason: "dead-url-recheck",
          probe: recheck.probe,
        });
        healthRunEntries.push({
          name: source.name,
          count: 0,
          zeroReason: "dead-url-recheck",
          probe: recheck.probe,
          // #1876: failed recheck restarts the QUARANTINE_RECHECK_DAYS window
          recheck: true,
        });
        continue;
      }
      if (recheck.releaseNow) {
        clearQuarantine(prevHealthLog, source.name);
        console.log(
          `✅ ${source.name} quarantine recheck probe passed (${recheck.verdict.detail}) — re-enabling (#269)`,
        );
      } else {
        // #285: the source is login-gated, so no probe ran and there is no
        // verdict to trust. #888 extends the same branch to a declared
        // probe-unauthoritative source (bare fetch geo/cookie-redirected).
        // #1671 extends it again to an API-primary source: its registered CDP
        // page is only a fallback, so a 404/403 there cannot condemn the API.
        // Spend the recheck window on one supervised collection instead — a
        // real result clears the quarantine via updateSourceHealth, another
        // zero keeps it. Releasing preemptively would hand every such source a
        // free streak reset each cycle.
        supervisedRecheck = true;
        console.log(
          `🔓 ${source.name} cannot be judged by the bare probe (${recheck.verdict.detail}) — running one supervised attempt; a result clears the quarantine, another zero keeps it`,
        );
      }
    }

    try {
      const feedArticles = await collectFromSource(
        source,
        keywordArg,
        (e) => sourceAttempts.push(e),
        { probeCache },
      );
      // #1682: trend runs replay WeChat RSS items that already fell out of the
      // feed's 20-item window. Research mode stays feed-only — its per-topic
      // queries are not what the archive exists to bridge.
      let collectedArticles = feedArticles;
      if (!isResearchMode && isArchivableFeedSource(source)) {
        const { articles: archivedArticles, report } = applyFeedArchive({
          source,
          articles: feedArticles,
          archiveDir: FEED_ARCHIVE_DIR,
          now: runNow,
        });
        collectedArticles = archivedArticles;
        archiveReports.push(report);
        if (report.status !== "ok") {
          console.warn(
            `  🗄️  archive:${report.status} for ${source.name} — this run uses the live feed only (archive will be rebuilt)`,
          );
        } else if (report.added > 0) {
          console.log(
            `  🗄️  ${source.name}: archived +${report.added} new item(s), ${report.visible} visible in window (#1682)`,
          );
        }
      }
      const articles = filterRecentTrackedArticles(collectedArticles, source.tracking);
      collectedBySource[source.name] = articles.length;
      if (
        recordCollectedArticles(searchCache, {
          source: source.name,
          keyword: keywordArg,
          articles: collectedArticles,
        })
      ) {
        searchCacheDirty = true;
      }
      allArticles.push(...articles);
      // #269: persist this source's probe verdict (if any) into its health record.
      const probeEvent = [...sourceAttempts]
        .reverse()
        .find((e) => e.source === source.name && e.probe);
      // #308: label zero runs with the trajectory's last recorded reason
      // ("script-error", "zero-results", "invalid-relevance", ...).
      // #1682: health judges the live feed, not the archive replay. A feed
      // that returns nothing stays a zero-result run even when the archive
      // can still fill the trend output — otherwise a dead feed would look
      // healthy forever behind its own cache.
      const zeroReason =
        feedArticles.length === 0
          ? [...sourceAttempts].reverse().find((e) => e.source === source.name && e.reason)?.reason
          : undefined;
      // #1663: an unconfigured source never ran its API layer, so this run
      // says nothing about the source's health — leave the ledger untouched
      // (a fallback delivery must not silently reset a real streak either).
      // #1693: same ruling when `zeroReason` is service-unavailable (the
      // local sidecar never came up).
      const healthEntry = healthEntryForSource(source, {
        unconfigured: Boolean(unconfigured),
        count: feedArticles.length,
        zeroReason,
        probe: probeEvent?.probe,
        recheck: supervisedRecheck,
      });
      if (healthEntry) healthRunEntries.push(healthEntry);
      if (isResearchMode) {
        resultsBySource[source.name] = {
          label: source.label,
          category: source.category,
          count: articles.length,
          articles: articles.map((a) => ({ title: a.title, url: a.url, snippet: a.snippet || "" })),
        };
      }
    } catch (e) {
      console.warn(`  ⚠️  ${source.label} failed: ${e.message}`);
      failedSources.push({ name: source.name, reason: e.message || "unknown" });
    }
  }

  // #305 B: fold pool engine outcomes into the same ledger — one entry per
  // engine per run (the pool may serve several sources per run;
  // mergeRunEntries keeps one call's delivery from double-counting another
  // call's zero). pool:<engine> records share the streak/quarantine
  // vocabulary with CDP sources and are observability-only — nothing skips
  // collection based on them.
  healthRunEntries.push(...mergeRunEntries(sourceAttempts.flatMap((e) => e.poolEngines ?? [])));

  // #200: persist the streak log and surface review candidates.
  const healthLog = updateSourceHealth(prevHealthLog, healthRunEntries);
  saveSourceHealthLog(healthLogPath, healthLog);
  const zeroResultSources = deriveZeroResultSources(sourceAttempts);
  if (zeroResultSources.length > 0) {
    const detail = zeroResultSources
      .map(
        (z) =>
          `${z.source} (${z.attempts.map((a) => a.layer + (a.reason ? `:${a.reason}` : "")).join(" → ")})`,
      )
      .join(", ");
    console.warn(`⚠️  Zero-result sources: ${detail}`);
  }
  const reviewCandidates = Object.entries(healthLog.sources)
    .filter(([, v]) => v.consecutiveZeroRuns >= REVIEW_THRESHOLD)
    .map(([name, v]) => `${name} ×${v.consecutiveZeroRuns}`);
  if (reviewCandidates.length > 0) {
    console.warn(
      `⚠️  Selector review suggested (${REVIEW_THRESHOLD}+ consecutive zero-result runs): ${reviewCandidates.join(", ")}`,
    );
  }
  // #269 Phase 1: newly quarantined sources will be skipped by the next run.
  const newlyQuarantined = Object.entries(healthLog.sources)
    .filter(([name, v]) => v.quarantined && !prevHealthLog?.sources?.[name]?.quarantined)
    .map(([name]) => name);
  if (newlyQuarantined.length > 0) {
    console.warn(
      `⛔  Newly quarantined (skipped from the next run, ${QUARANTINE_THRESHOLD}+ failing runs; delete the entry in source-health.json or wait ${QUARANTINE_RECHECK_DAYS}d for the probe recheck to clear): ${newlyQuarantined.join(", ")}`,
    );
  }

  console.log(`\n📊 Total articles scraped: ${allArticles.length}`);
  if (failedSources.length > 0) {
    console.warn(`⚠️  Failed sources: ${failedSources.map((f) => f.name).join(", ")}`);
  }
  if (unconfiguredSources.length > 0) {
    console.warn(
      `🔑 Unconfigured sources (missing key, NOT counted as zero-result runs): ${unconfiguredSources
        .map((u) => `${u.name} (${u.missingKey})`)
        .join(", ")}`,
    );
  }
  if (searchCacheDirty && saveSearchResultsCache(searchCachePath, searchCache)) {
    console.log("  💾 Search results cached for asset sourcing (24h TTL, #198)");
  }

  // #63: URL-level dedup — eliminate cross-source URL redundancy
  const beforeDedup = allArticles.length;
  // Pre-URL-dedup China-filter pass per source: attribution-loss detection
  // (lib/source-issue-sync.mjs) compares this with the final sourceStats, so
  // a source whose articles all disappear in URL dedup is still caught.
  const preDedupChinaPassBySource = isResearchMode
    ? {}
    : countArticlesBySource(filterChinaAI(allArticles));
  const dedupedArticles = dedupByUrl(allArticles);
  const urlKeptBySource = isResearchMode ? {} : countArticlesBySource(dedupedArticles);
  allArticles.length = 0;
  allArticles.push(...dedupedArticles);
  const removedCount = beforeDedup - allArticles.length;
  if (removedCount > 0) {
    console.log(
      `🔗 URL dedup: ${beforeDedup} → ${allArticles.length} (${removedCount} duplicates removed)`,
    );
  }

  if (isResearchMode) {
    // ── Scoped mode: output discovery.json to content workspace ──
    if (isScopedMode) {
      const runId = researchRunIdArg || `run-${new Date().toISOString().replace(/[:.]/g, "-")}`;
      // Issue #97: evidenceGroups covers the full articles-capable universe so
      // the artifact registers environmental-signal background sources even
      // though they are not fetched in research mode.
      const discovery = buildDiscoveryOutput(allArticles, failedSources, {
        contentId: contentIdArg,
        runId,
        keyword: keywordArg,
        sources: articlesCapableSources,
        sourceAttempts,
        unconfiguredSources,
      });

      writeResearchArtifact(contentIdArg, runId, RESEARCH_ARTIFACTS.DISCOVERY, discovery);
      const workspacePath = getResearchWorkspace(contentIdArg);
      const discoveryPath = join(workspacePath, RESEARCH_ARTIFACTS.DISCOVERY);

      console.log(`\n📁 Discovery written: ${discoveryPath}`);
      console.log(`   Content ID: ${contentIdArg}`);
      console.log(`   Run ID: ${runId}`);
      console.log(`   Total sources: ${discovery.sourceCount}`);
      console.log(`   Failed sources: ${failedSources.length}`);
      return;
    }

    // ── Research mode (legacy): output raw results grouped by source ──
    const output = {
      keyword: keywordArg,
      mode: "research",
      timestamp: new Date().toISOString(),
      totalArticles: allArticles.length,
      sourceCount: sources.length,
      failedSources: failedSources.map((f) => f.name),
      results: resultsBySource,
    };

    if (!existsSync(OUTPUT_DIR)) {
      mkdirSync(OUTPUT_DIR, { recursive: true });
    }
    writeFileSync(RESEARCH_OUTPUT_PATH, JSON.stringify(output, null, 2) + "\n", "utf8");

    console.log(`\n📁 Output written: ${RESEARCH_OUTPUT_PATH}`);
    console.log(`   Total articles: ${output.totalArticles}`);
    for (const [name, info] of Object.entries(resultsBySource)) {
      if (info.count > 0) {
        console.log(`   • ${info.label}: ${info.count} articles`);
      }
    }
    return;
  }

  // ── Trend mode: filter, classify, deduplicate ──

  // Filter for China AI topics
  const filtered = filterChinaAI(allArticles);
  console.log(`🔍 China AI related: ${filtered.length}`);

  // Classify
  const classified = filtered.map((a) => ({
    ...a,
    category: classifyTopic(a.title),
  }));

  // Log classification summary
  const categoryCounts = {};
  for (const a of classified) {
    categoryCounts[a.category] = (categoryCounts[a.category] || 0) + 1;
  }
  console.log(`🏷️  Classification: ${JSON.stringify(categoryCounts)}`);

  // Deduplicate
  const deduplicated = deduplicateTopics(classified);
  console.log(`🔁 After dedup: ${deduplicated.length} unique topics`);

  // Build output. #1663: sourceStats is post-filter/post-dedup by
  // construction, so the earlier counts ride alongside it as a funnel instead
  // of letting "0 topics" read as "nothing was fetched".
  const output = buildOutputJson(deduplicated, {
    funnel: {
      fetchedCount: beforeDedup,
      afterChinaFilterCount: filtered.length,
      afterDedupCount: deduplicated.length,
    },
    // #1682: archive outcome rides the same report as the funnel, so a source
    // that fell back to its live feed only is visible without reading logs.
    feedArchive: summarizeFeedArchive(archiveReports),
  });

  // Warn if fewer than 5 topics
  if (output.totalTopics < 5) {
    console.warn(`⚠️  Only ${output.totalTopics} topics found (minimum 5 recommended)`);
  }

  // Write output
  if (!existsSync(OUTPUT_DIR)) {
    mkdirSync(OUTPUT_DIR, { recursive: true });
  }
  writeFileSync(TREND_OUTPUT_PATH, JSON.stringify(output, null, 2) + "\n", "utf8");

  console.log(`\n📁 Output written: ${TREND_OUTPUT_PATH}`);
  console.log(`   Total topics: ${output.totalTopics}`);
  console.log(
    `   Funnel: ${beforeDedup} fetched → ${filtered.length} China AI → ${deduplicated.length} topics`,
  );
  console.log(`   Topic sources (post-filter/dedup): ${JSON.stringify(output.sourceStats)}`);

  // Exclusion material for the selection step: which topics already exist as
  // content packages, so they never re-enter the Video-ready shortlist.
  // Fail-open — a broken package must not abort trend discovery.
  const used = await writeUsedTopicsArtifact({
    contentDir: CONTENT_DIR,
    publishedRecordPath: PUBLISHED_RECORD_PATH,
    outPath: USED_TOPICS_PATH,
  });
  if (used.ok) {
    console.log(`\n🗂️  Used topics written: ${used.outPath}`);
    console.log(
      `   已建包 ${used.count} 个（published ${used.publishedCount} 个）— 选题时按 slug/topics 排除`,
    );
  } else {
    console.warn(`⚠️  Used-topics artifact skipped: ${used.reason}`);
  }

  // Print top topics per category
  for (const [cat, topics] of Object.entries(output.topics)) {
    if (topics.length > 0) {
      console.log(`\n  📌 ${cat.toUpperCase()} (${topics.length}):`);
      for (const t of topics.slice(0, 3)) {
        console.log(`     • ${t.title}`);
      }
      if (topics.length > 3) {
        console.log(`     ... and ${topics.length - 3} more`);
      }
    }
  }

  // Auto-file/update Linear issues for source degradations (2026-12-18;
  // tracker migrated from GitHub Issues to Linear on 2026-12-27):
  // attribution loss (sources that pass the China filter but contribute 0
  // refs) and quarantined sources. Enabled by default in trend mode;
  // --no-issue-sync or TREND_ISSUE_SYNC=0 opts out. Fail-open: a Linear
  // MCP/auth failure must never abort trend discovery.
  if (!hasFlag("no-issue-sync") && process.env.TREND_ISSUE_SYNC !== "0") {
    try {
      const findings = detectTrendSourceIssues({
        perSource: Object.fromEntries(
          Object.entries(collectedBySource).map(([name, collected]) => [
            name,
            { collected, chinaPass: preDedupChinaPassBySource[name] ?? 0 },
          ]),
        ),
        urlKeptBySource,
        sourceStats: output.sourceStats,
        healthLog,
        zeroResultSources,
        scrapedAt: output.scrapedAt,
      });
      const syncSummary = await syncTrendSourceIssues({
        findings,
        statePath: TREND_ISSUE_SYNC_STATE_PATH,
        isResolved: (entry) =>
          isTrendSourceFindingResolved(entry, {
            sourceStats: output.sourceStats,
            healthLog,
            collectedBySource,
          }),
      });
      const actions =
        syncSummary.created.length + syncSummary.commented.length + syncSummary.recovered.length;
      if (actions === 0 && syncSummary.failed.length === 0) {
        console.log(
          `\n🎫 Source issue sync: no new actions (${findings.length} current finding(s))`,
        );
      }
    } catch (error) {
      console.warn(`⚠️  Source issue sync skipped: ${error.message}`);
    }
  }
}

// ─── Channel doctor (#209) ───
// One-command inventory of every articles-capable source's access channels,
// cross-run health, and (with --doctor-live) cheap HTTP probes of API
// channels. Browser channels are never probed here — they need a logged-in
// CDP session and belong to real discovery runs, whose per-layer
// trajectories already feed discovery.sourceHealth (#200).
async function runChannelDoctor() {
  const live = hasFlag("doctor-live");
  const articlesCapable = ALL_SOURCES.filter((s) => s.capabilities?.articles);
  const healthLogPath = join(OUTPUT_DIR, "source-health.json");
  let inventory = attachSourceHealth(
    articlesCapable.map((s) => ({
      name: s.name,
      label: s.label,
      category: s.category,
      riskClass: classifyChannelRisk(s),
      channels: deriveChannels(s),
    })),
    loadSourceHealthLog(healthLogPath),
  );
  inventory = await Promise.all(inventory.map((entry) => probeChannels(entry, { live })));

  const summary = summarizeChannelInventory(inventory);
  console.log(
    `\n🩺 Channel Doctor — ${inventory.length} articles-capable sources${live ? " (live probes)" : ""}`,
  );
  console.log("=".repeat(60));
  for (const entry of inventory) {
    const health = entry.health.review
      ? ` ⚠️ ${entry.health.consecutiveZeroRuns} zero-result runs`
      : "";
    const probes = entry.probes
      .filter((p) => p.status !== "unprobed")
      .map((p) => `${p.type}:${p.status}${p.blocked ? "(blocked)" : ""}`)
      .join(", ");
    const chain = entry.channels.map((c) => `${c.primary ? "*" : ""}${c.type}`).join(" → ");
    console.log(
      `  [${entry.riskClass}] ${entry.name}: ${chain}${health}${probes ? ` | ${probes}` : ""}`,
    );
  }
  console.log("=".repeat(60));
  console.log(`  Totals: ${JSON.stringify(summary.totals)}`);
  if (summary.review.length > 0) {
    console.log(
      `  ⚠️ Review (≥${REVIEW_THRESHOLD} zero-result runs): ${summary.review.join(", ")}`,
    );
  }

  const reportPath = join(OUTPUT_DIR, "channel-health.json");
  try {
    _writeFileSync(
      reportPath,
      JSON.stringify(
        { generatedAt: new Date().toISOString(), live, summary, sources: inventory },
        null,
        2,
      ) + "\n",
      "utf8",
    );
    console.log(`  📁 Report written: ${reportPath}`);
  } catch (e) {
    console.warn(`⚠️  channel-health.json write failed: ${e.message}`);
  }
}

// Auto-run only when invoked directly as a CLI script (same pattern as
// asset-sourcer.mjs). Required so tests can import collectFromSource /
// shouldSkipCdpOnApiFail without triggering a live discovery run.
const isMainModule =
  Boolean(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMainModule) {
  loadEnv(); // #287 — the CLI entry owns env loading; the library never self-loads
  if (hasFlag("doctor")) {
    runChannelDoctor().catch((e) => {
      console.error(`❌ ${e.message}`);
      process.exit(1);
    });
  } else {
    main().catch((e) => {
      console.error(`❌ ${e.message}`);
      process.exit(1);
    });
  }
}
