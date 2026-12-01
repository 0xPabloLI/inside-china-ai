/**
 * Source Registry — Single source of source definitions.
 *
 * All search sources for the content pipeline are defined here.
 * Both trend discovery (--trend) and deep research (--research) modes
 * in search-sources.mjs read from this registry.
 *
 * Each source is a pluggable collector with:
 * - name: unique identifier
 * - label: display name
 * - category: "news" | "self_media" | "general" | "international" | "last30days" | "wechat"
 * - needsAuth: whether login is required
 * - probeAuthoritative: false when the unauthenticated URL probe cannot speak
 *     for this source (#888) — its bare fetch is geo/cookie-redirected to
 *     another region's homepage while the CDP layer opens the search page.
 *     Absent means probeable. Passed into capabilities.articles and read only
 *     through isProbeAuthoritative() in lib/source-health.mjs.
 * - supportsKeyword: whether the source supports keyword search (vs homepage-only)
 * - sourceRole: evidence-group role (optional, issue #97) —
 *     "tracked-feed-context" for fixed public feeds (Wechat2RSS): fetched once
 *     per research run as background context within their freshness window,
 *     never direct evidence for a claim without explicit verification.
 *     Sources without the field default to direct-evidence or
 *     environmental-signal via groupSourcesByEvidenceRole() in search-sources.mjs.
 * - accessMethod: how this source is collected
 *     { primary: "cdp" | "api" | "mcp",
 *       notes: "human-readable description of collection method" }
 * - url(keyword): function to build search URL (keyword ignored if supportsKeyword=false)
 * - articleScript: CDP eval script to extract articles from DOM
 * - loginCheckScript: CDP eval script to check if login is needed (optional).
 *     Contract (#346): it MUST `return` one of "ok" / "need_login" / "captcha".
 *     checkLogin evaluates it as `(async function(){ ... })()` and reads the
 *     call's return value, so a script that only *evaluates* a status
 *     expression yields undefined → read as "ok" → the gate never fires.
 *     Measured 2026-10-07: xhs/douyin/tiktok_creator/x_search all had that
 *     shape, which is half of the #346 false verdict (the other half was the
 *     order — the gate now runs before the anti-bot vocabulary).
 * - useCleanTitle: whether to run cleanTitle on extracted titles
 * - harvestImages: false when the source's DOM images are never usable assets
 *     (#636, Bing news cards) — enrichWithMedia then skips the same-DOM image
 *     harvest, so no card thumbnail is cached for the asset sourcer to replay.
 *     Distinct from an absent `capabilities.images`: that says "not searched
 *     for images", this says "the article DOM's images are not assets".
 * - apiSearch: API direct-connect config (optional, Issue #34)
 *     { url(keyword), parser(responseText), authRequired, headers, paidApi }
 *     paidApi: true if the API consumes a limited credits quota (e.g. ScrapeCreators).
 *     Sources with paidApi=true are skipped by default unless --include-paid flag is passed.
 *     headers: a plain object OR a getter/function — see resolveApiHeaders().
 *       Credentials live in `capabilities.articles.{requiresApiKey, apiKeyEnv}`
 *       (#67), never in this block.
 * - googleSiteFallback: Google site: search fallback config (optional)
 * - apiSiteFallback: HTTP-native site: fallback config (optional, #358) —
 *     {url(keyword), parser(text), timeoutMs, lifecycle?} in the apiSearch
 *     shape. Built by makeSearxngSiteFallback(domain, {pathPattern}); the
 *     parser filters on result.url because `site:` is dropped by some engines.
 * - mcpFallback: MCP server fallback config (optional)
 *
 * Collection layer order (in search-sources.mjs collectFromSource):
 *   1. apiSearch (if configured) — direct API call, parse JSON/XML response
 *   2. CDP (primary for most sources)
 *   3. apiSiteFallback (HTTP site: layer, #358 — before the CDP Google layer)
 *   4. googleSiteFallback (Google site: search, if configured)
 *   5. apiFallback (Bigsong direct bridge / platform MCP, if configured)
 *   6. search pool (Serper > Brave > Tavily > Jina, #65 — pool-eligible only)
 *   7. mcpFallback (dedicated platform MCPs: sogou_weixin/weibo_hot/bilibili)
 *
 * Used by search-sources.mjs.
 */

import dns from "node:dns";
import { dirname } from "path";
import { fileURLToPath } from "url";

// Cloudflare-backed WeChat feeds resolve to both A and AAAA records; this
// machine's IPv6 route stalls on the TLS handshake while IPv4 completes.
// Prefer IPv4 for all registry-driven fetches so a dead IPv6 route cannot
// turn a working public feed into a false zero-result.
try {
  dns.setDefaultResultOrder("ipv4first");
} catch {}

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// ─── apiSearch credential seams (#269, 2026-09-23) ───

/**
 * Resolve an `apiSearch.headers` declaration into a plain object.
 *
 * Accepts an object OR a getter/function. The lazy form is not a style
 * preference: a module-scope object literal reads `process.env` at *import*
 * time, and ESM imports are evaluated before the entry point's `loadEnv()`
 * runs (#287 owns env loading at entry points). A key that lives only in
 * .env.local was therefore already missing when the object was built, so
 * `headers` froze to `{}` and the request went out unauthenticated — true in
 * `selector-health.mjs` *and* in production `search-sources.mjs`, which does
 * pass `api.headers` but received the frozen empty object.
 *
 * @param {{ headers?: object|Function }} [api]
 * @returns {object} headers to send (empty object when undeclared)
 */
export function resolveApiHeaders(api = {}) {
  const declared = typeof api.headers === "function" ? api.headers() : api.headers;
  return declared && typeof declared === "object" ? { ...declared } : {};
}

/**
 * Name of the required env var that is not set, or null when the endpoint is
 * usable. A caller that honours this can say "the probe is not authorised"
 * instead of "the endpoint is dead" — the two readings differ by orders of
 * magnitude in what they cost the reader (#269 axis 3).
 *
 * Reads `capabilities.articles`, which #67 made the authority for credentials:
 * `requiresApiKey` is derived from `apiSearch.authRequired` and `apiKeyEnv`
 * from API_KEY_ENV_MAP — the same two fields the asset layer reads, so a probe
 * cannot disagree with the pipeline about whether a key is needed.
 *
 * @param {{ requiresApiKey?: boolean, apiKeyEnv?: string|null }} [cap] - capabilities.articles
 * @returns {string|null}
 */
export function missingApiKey(cap = {}) {
  if (!cap.requiresApiKey || !cap.apiKeyEnv) return null;
  return process.env[cap.apiKeyEnv] ? null : cap.apiKeyEnv;
}

/**
 * #346: the login gate a source declares — `capabilities.articles` wins over the
 * top-level fallback (#199 rule). One resolver so the two page-gate call sites
 * (selector-health.checkSource, search-sources.collectFromCdp) and their tests
 * cannot drift apart, exactly like isProbeAuthoritative() exists for the probe
 * gate (source-health.mjs carries the same lesson for its own axis).
 *
 * @param {object} [source]
 * @returns {{needsAuth: boolean, loginCheckScript: string|null}}
 */
export function resolveLoginGate(source) {
  const cap = source?.capabilities?.articles ?? {};
  return {
    needsAuth: cap.needsAuth ?? source?.needsAuth ?? false,
    loginCheckScript: cap.loginCheckScript ?? source?.loginCheckScript ?? null,
  };
}

/**
 * Identity/credential metadata for an API image source. The Tier 3 image
 * engine pool reuses the registry's URL builder and response parser; this
 * helper supplies the remaining identity fields. Fail-closed on definition
 * bugs (missing source, non-API image channel, keyed source without an env).
 */
export function imageApiSourceMetadata(source, name = source?.name) {
  const cap = source?.capabilities?.images;
  if (!source || cap?.method !== "api") {
    throw new Error(
      `imageApiSourceMetadata: "${name ?? "<unknown>"}" must be an API image source in source-registry`,
    );
  }
  if (typeof cap.requiresApiKey !== "boolean") {
    throw new Error(
      `imageApiSourceMetadata: "${name}" must declare a boolean capabilities.images.requiresApiKey`,
    );
  }
  if (cap.requiresApiKey && (typeof cap.apiKeyEnv !== "string" || cap.apiKeyEnv.length === 0)) {
    throw new Error(`imageApiSourceMetadata: "${name}" requires capabilities.images.apiKeyEnv`);
  }
  if (cap.apiKeyEnv != null && typeof cap.apiKeyEnv !== "string") {
    throw new Error(
      `imageApiSourceMetadata: "${name}" capabilities.images.apiKeyEnv must be a string`,
    );
  }
  return {
    label: source.label,
    requiresApiKey: cap.requiresApiKey,
    apiKeyEnv: cap.apiKeyEnv ?? null,
  };
}

// ─── Google site: fallback shared pieces (#88 autogen + #309 explicit promotion) ───

/**
 * Shared Google search results extractor script.
 *
 * Selects all <h3> elements (Google search result titles) and extracts
 * the closest <a> link. No domain filter — Google `site:` search already
 * restricts results to the specified domain.
 *
 * Used by autoGenerateGoogleSiteFallback() and by the #309 explicit
 * site: fallbacks (youtube/arxiv/github/bilibili/sogou_weixin/tiktok_creator).
 * X search keeps its own explicit googleSiteFallback with domain filter.
 *
 * Declared BEFORE the source arrays: explicit fallback object literals
 * reference it by value, so it must be initialized first (TDZ).
 */
export const SHARED_GOOGLE_SITE_SEARCH_SCRIPT = `
  var results = [];
  document.querySelectorAll('h3').forEach(function(h3) {
    var a = h3.closest('a') || h3.parentElement.querySelector('a');
    if (a && a.href) {
      results.push({ title: h3.textContent.trim(), url: a.href });
    }
  });
  return results;
`;

// #309 素材契约裁决（归档 handoff §3）：site: 保真层默认窗 = 一年
// （tbs=qdr:y）。news 角色的窗口可另配 qdr:w——当前六个推广源均以素材/
// 研究契约为主，统一取默认窗。
const SITE_FALLBACK_WINDOW = "qdr:y";

/**
 * Factory for explicit #309 site: fallback configs (review 2026-09-19: one
 * construction site instead of six copy-pasted literals). Returns the same
 * shape the #88 autogen produces — minus `_autoGenerated`, which the registry
 * test keys on to tell explicit promotion from autogen.
 *
 * @param {string} domain - Platform domain for the `site:` constraint. WeChat
 *   articles pass mp.weixin.qq.com (the article-body domain Google indexes),
 *   NOT sogou.com (whose results are sogou's own search pages).
 * @returns {{ url: (keyword: string) => string, articleScript: string }}
 */
function makeGoogleSiteFallback(domain) {
  return {
    url: (keyword) =>
      `https://www.google.com/search?q=${encodeURIComponent("site:" + domain + " " + keyword)}&tbs=${SITE_FALLBACK_WINDOW}`,
    articleScript: SHARED_GOOGLE_SITE_SEARCH_SCRIPT,
  };
}

// ─── Existing news sources ───

export const NEWS_SOURCES = [
  {
    name: "qbitai",
    label: "量子位",
    category: "news",
    locale: "zh-CN",
    supportsKeyword: false,
    accessMethod: {
      primary: "cdp",
      notes: "CDP only. Homepage scraping via DOM selectors. No public API.",
    },
    needsAuth: false,
    useCleanTitle: false,
    url: () => "https://www.qbitai.com/",
    articleScript: `
      var items = document.querySelectorAll('.article-item, .post-item, .list-item, article');
      var results = [];
      if (items.length > 0) {
        items.forEach(function(el) {
          var link = el.querySelector('a[href]');
          var title = el.querySelector('.article-item-title, .post-item-title, h2, h3, .title');
          if (link && title) {
            results.push({ title: title.textContent.trim(), url: link.href });
          }
        });
      }
      if (results.length === 0) {
        document.querySelectorAll('a[href]').forEach(function(a) {
          var text = a.textContent.trim();
          if (text.length > 10 && text.length < 200 && a.href.includes('qbitai.com')) {
            results.push({ title: text, url: a.href });
          }
        });
      }
      return results;
    `,
  },
  {
    name: "jiqizhixin",
    label: "机器之心",
    category: "news",
    locale: "zh-CN",
    supportsKeyword: true,
    accessMethod: {
      primary: "cdp",
      // #333 (2026-09-22, CDP-verified). The keyword search is broken
      // *server-side*, not merely client-rendered: the page renders
      // "抱歉，服务器内部故障了" on an HTTP 500, in a browser as well as from a
      // bare fetch — so this is not the "SPA needs JS" class #269 Phase 2 was
      // built for, and no URL rewrite can fix it.
      //
      // A working JSON listing endpoint does exist
      // (/api/article_library/articles.json?sort=time&page=1&per=12 → 200 from
      // a plain Node fetch), but it ignores every keyword parameter tried
      // (search=, keyword=, query=, search_keyword= all return byte-identical
      // bodies), i.e. it is a latest-flow, not a search. 机器之心 is already
      // ingested through wechat2rss_jiqizhixin, so re-forming this entry as a
      // listing source would duplicate coverage rather than restore a lost
      // channel. Left as-is pending that call; see #333.
      notes: "CDP search page. Keyword search broken server-side (HTTP 500); no public search API.",
    },
    needsAuth: false,
    useCleanTitle: false,
    url: (keyword) => `https://www.jiqizhixin.com/search?keywords=${encodeURIComponent(keyword)}`,
    articleScript: `
      var items = document.querySelectorAll('.article-list__item, .post-item, article, .list-item, .search-result .item');
      var results = [];
      items.forEach(function(el) {
        var link = el.querySelector('a[href]');
        var img = el.querySelector('img[src]');
        var title = el.querySelector('.article__title, h2, h3, .title');
        if (link && title) {
          results.push({ title: title.textContent.trim(), url: link.href, imageUrl: img ? img.src : null });
        }
      });
      if (results.length === 0) {
        document.querySelectorAll('a[href]').forEach(function(a) {
          var text = a.textContent.trim();
          if (text.length > 10 && text.length < 200 && a.href.includes('jiqizhixin.com')) {
            results.push({ title: text, url: a.href, imageUrl: null });
          }
        });
      }
      return results;
    `,
  },
  {
    name: "36kr",
    label: "36氪",
    category: "news",
    locale: "zh-CN",
    supportsKeyword: false,
    accessMethod: {
      primary: "cdp",
      notes: "CDP only. Homepage scraping. No public API.",
    },
    needsAuth: false,
    useCleanTitle: false,
    url: () => "https://36kr.com/",
    articleScript: `
      var items = document.querySelectorAll('.kr-flow-item, .article-item, .recommend-item, article');
      var results = [];
      if (items.length > 0) {
        items.forEach(function(el) {
          var link = el.querySelector('a[href]');
          var title = el.querySelector('.kr-flow-item-title, .article-item-title, h2, h3, .title, .pcach-name');
          if (link && title) {
            results.push({ title: title.textContent.trim(), url: link.href });
          }
        });
      }
      if (results.length === 0) {
        document.querySelectorAll('a[href]').forEach(function(a) {
          var text = a.textContent.trim();
          if (text.length > 10 && text.length < 200 && a.href.includes('36kr.com')) {
            results.push({ title: text, url: a.href });
          }
        });
      }
      return results;
    `,
  },
  {
    name: "techcrunch",
    label: "TechCrunch AI",
    category: "news",
    supportsKeyword: false,
    accessMethod: {
      primary: "cdp",
      notes: "CDP only. Category page scraping. No public API.",
    },
    needsAuth: false,
    useCleanTitle: false,
    url: () => "https://techcrunch.com/category/artificial-intelligence/",
    articleScript: `
      var items = document.querySelectorAll('article.post, article, .post-block');
      var results = [];
      if (items.length > 0) {
        items.forEach(function(el) {
          var link = el.querySelector('a[href]');
          var title = el.querySelector('h2.article__title, h2, h3, .article__title');
          if (link && title) {
            results.push({ title: title.textContent.trim(), url: link.href });
          }
        });
      }
      if (results.length === 0) {
        document.querySelectorAll('a[href]').forEach(function(a) {
          var text = a.textContent.trim();
          if (text.length > 15 && text.length < 200 && a.href.includes('techcrunch.com')) {
            results.push({ title: text, url: a.href });
          }
        });
      }
      return results;
    `,
  },
  {
    name: "bloomberg",
    label: "Bloomberg Tech",
    category: "news",
    supportsKeyword: false,
    accessMethod: {
      primary: "cdp",
      notes: "CDP only. Tech section scraping. No public API (paywall).",
    },
    needsAuth: false,
    useCleanTitle: false,
    url: () => "https://www.bloomberg.com/technology",
    articleScript: `
      var items = document.querySelectorAll('article, .story-package, .lede-package');
      var results = [];
      if (items.length > 0) {
        items.forEach(function(el) {
          var link = el.querySelector('a[href]');
          var title = el.querySelector('h3.lede-text-v2, h2, h3, .headline');
          if (link && title) {
            results.push({ title: title.textContent.trim(), url: link.href });
          }
        });
      }
      if (results.length === 0) {
        document.querySelectorAll('a[href]').forEach(function(a) {
          var text = a.textContent.trim();
          if (text.length > 15 && text.length < 200 && a.href.includes('bloomberg.com')) {
            results.push({ title: text, url: a.href });
          }
        });
      }
      return results;
    `,
  },
  {
    name: "guancha",
    label: "观察者网",
    category: "news",
    locale: "zh-CN",
    supportsKeyword: false,
    accessMethod: {
      primary: "cdp",
      notes: "CDP only. Homepage scraping. No public API.",
    },
    needsAuth: false,
    useCleanTitle: false,
    url: () => "https://www.guancha.cn/",
    articleScript: `
      var items = document.querySelectorAll('.article-list li, .content-list .item, .module-art .item, article');
      var results = [];
      if (items.length > 0) {
        items.forEach(function(el) {
          var link = el.querySelector('a[href]');
          var title = el.querySelector('h4, h3, .title, .re-title, a');
          if (link) {
            var titleText = title ? title.textContent.trim() : link.textContent.trim();
            if (titleText && titleText.length > 5 && titleText.length < 200) {
              results.push({ title: titleText, url: link.href });
            }
          }
        });
      }
      if (results.length === 0) {
        document.querySelectorAll('a[href]').forEach(function(a) {
          var text = a.textContent.trim();
          if (text.length > 10 && text.length < 200 && a.href.includes('guancha.cn')) {
            results.push({ title: text, url: a.href });
          }
        });
      }
      return results;
    `,
  },
  {
    name: "ithome",
    label: "iThome",
    category: "news",
    locale: "zh-CN",
    supportsKeyword: true,
    accessMethod: {
      primary: "cdp",
      // #331 (2026-09-22, CDP-verified). Two separate facts were tangled into
      // one "404":
      //   · the URL *shape* was simply wrong — `/search?word={kw}` is 404, and
      //     every template guess (`/search?q=`, `/search/{kw}`, `/s?q=`) failed
      //     too. Driving the site's own search box (input[name=q],
      //     placeholder 请输入关键词) lands on `/search/{kw}.html`: a path
      //     segment with an .html suffix and no query parameter at all.
      //   · that real endpoint is login-gated — `/search/{kw}.html` 302s an
      //     anonymous request to `/user-login/index.htm?url=…&tip=登录以查看搜索结果`.
      // Only the second fact needs a human. The anonymous channel is the RSS
      // feed (`/rss/`, 60 items, same-day freshness), already surfaced as a
      // feed-candidate by the sweep.
      notes:
        "CDP search page — real shape is /search/{kw}.html, login-gated for anonymous visitors.",
    },
    needsAuth: true,
    useCleanTitle: false,
    url: (keyword) => `https://www.ithome.com/search/${encodeURIComponent(keyword)}.html`,
    articleScript: `
      var items = document.querySelectorAll('.list .item, .news-list .item, .lst .item, article, .search-result .item');
      var results = [];
      items.forEach(function(el) {
        var link = el.querySelector('a[href]');
        var img = el.querySelector('img[src]');
        var title = el.querySelector('.title, h3, h2, a[title]');
        if (link) {
          var titleText = title ? title.textContent.trim() : (link.getAttribute('title') || link.textContent.trim());
          if (titleText && titleText.length > 5 && titleText.length < 200) {
            results.push({ title: titleText, url: link.href, imageUrl: img ? img.src : null });
          }
        }
      });
      if (results.length === 0) {
        document.querySelectorAll('a[href]').forEach(function(a) {
          var text = a.textContent.trim();
          if (text.length > 10 && text.length < 200 && a.href.includes('ithome.com')) {
            results.push({ title: text, url: a.href, imageUrl: null });
          }
        });
      }
      return results;
    `,
  },
  // ─── CDP image search sources (capabilities.images via CDP) ───
  // These sources have CDP_MEDIA_CAPABILITIES entries but need source definitions
  // so enrichWithCapabilities() can inject their capabilities.
  {
    name: "xinhua",
    label: "新华网页面搜索",
    category: "news",
    locale: "zh-CN",
    supportsKeyword: true,
    accessMethod: {
      primary: "cdp",
      // #333 (2026-09-22, CDP-verified). Three shapes were tried:
      //   · `www.news.cn/search/news.htm?keyword=` (the old value) → 404;
      //   · `www.news.cn/search?q=` → 200 with the term echoed, but it is the
      //     ErrorPageTemplate page, not results;
      //   · `so.news.cn/getNews` (the JSON endpoint the search page itself
      //     calls) → WAF: 403 openresty to a Node fetch even with referer and
      //     origin set, 200 + JSON inside a browser.
      // The hash route below is the page the site's own UI drives, and its
      // results render client-side, so this source only works over CDP.
      notes: "CDP search page (so.news.cn hash route). Articles + images from same DOM.",
    },
    needsAuth: false,
    useCleanTitle: false,
    url: (keyword) => `https://so.news.cn/#search/0/${encodeURIComponent(keyword)}/1/`,
    articleScript: `
      // Results live in .items (DIV.item > DIV.items > DIV.content under an
      // ant-spin container); the fallback keeps the source alive if the
      // container is renamed. Verified 2026-09-22 by driving two keywords
      // through the page: 量子计算 surfaces 量子聚力 / 潘建伟 items, 人工智能
      // surfaces 人形机器人. Note the site searches full text (searchFields=0),
      // so a hit means the term appears somewhere in the article, not in the title.
      var links = document.querySelectorAll('.items a[href*="news.cn/20"]');
      if (links.length === 0) links = document.querySelectorAll('a[href*="news.cn/20"]');
      var results = [];
      links.forEach(function(a) {
        var title = (a.getAttribute('title') || a.textContent || '').replace(/\\s+/g, ' ').trim();
        if (title.length > 5 && title.length < 200) {
          results.push({ title: title, url: a.href, imageUrl: null });
        }
      });
      return results;
    `,
  },
  {
    name: "thepaper",
    label: "澎湃新闻搜索",
    category: "news",
    locale: "zh-CN",
    supportsKeyword: true,
    accessMethod: {
      primary: "cdp",
      notes:
        "CDP search page. Articles + images from same DOM. Query param is `id=`, not `keyword=` (2026-09-23).",
    },
    needsAuth: false,
    useCleanTitle: false,
    // `?keyword=` renders the site's chrome around a **zero-result** search
    // ("找到约0个结果", 982 chars) — a 200 page that looks like a working URL and
    // is why the earlier probe only ever reached `alive-zero-results`. The real
    // param is `id=`: same page reports 找到约10000个结果 and 33 article links.
    url: (keyword) => `https://www.thepaper.cn/searchResult?id=${encodeURIComponent(keyword)}`,
    articleScript: `
      // Result links are /newsDetail_forward_<id>; the list container's class is
      // a CSP-style hash (.first__TIDm_), so anchor on the URL shape instead.
      // Titles live in the anchor text (a sibling <a> with no text carries the
      // same href and is skipped by the empty-title guard).
      var results = [];
      document.querySelectorAll('a[href*="/newsDetail_forward_"]').forEach(function(a) {
        var title = (a.textContent || '').trim() || (a.getAttribute('title') || '').trim();
        if (title && title.length > 4) {
          var el = a.closest('div, li, article') || a.parentElement;
          var img = el ? el.querySelector('img[src]') : null;
          results.push({ title: title, url: a.href, imageUrl: img ? img.src : null });
        }
      });
      return results;
    `,
  },
  {
    name: "leiphone",
    label: "雷锋网搜索",
    category: "news",
    locale: "zh-CN",
    supportsKeyword: true,
    accessMethod: {
      primary: "cdp",
      notes: "CDP search page. Articles + images from same DOM.",
    },
    needsAuth: false,
    useCleanTitle: false,
    url: (keyword) => `https://www.leiphone.com/search?s=${encodeURIComponent(keyword)}`,
    articleScript: `
      var results = [];
      // 2026-09 leiphone search DOM: result titles are a.headTit links (#140 P5 runbook).
      document.querySelectorAll('a.headTit[href*=".html"]').forEach(function(a) {
        var txt = a.textContent.trim();
        if (txt.length > 5) results.push({ title: txt, url: a.href, imageUrl: null });
      });
      return results;
    `,
  },
  // xinzhiyuan removed 2026-09-07 (#140 P5): DNS 解析 overdue.aliyun.com（主机欠费
  // 停放，站点死亡；勿重新研究，详见 docs/research/zh-source-recovery-research-2026-09.md）。
  // 公众号内容已由 wechat2rss_zhinengyuan 覆盖，信息无损失。
  {
    name: "zhidx",
    label: "智东西搜索",
    category: "news",
    locale: "zh-CN",
    supportsKeyword: true,
    accessMethod: {
      primary: "api",
      notes:
        "WordPress REST API (wp-json/wp/v2/posts, #140 P5 research) — the search page renders results via XHR that CDP scraping can't reach. CDP page kept as fallback layer.",
    },
    needsAuth: false,
    useCleanTitle: false,
    url: (keyword) => `https://zhidx.com/?s=${encodeURIComponent(keyword)}`,
    apiSearch: {
      url: (keyword) =>
        `https://www.zhidx.com/wp-json/wp/v2/posts?search=${encodeURIComponent(keyword)}&per_page=20`,
      parser: (text) => {
        const posts = JSON.parse(text);
        if (!Array.isArray(posts)) return [];
        const strip = (html) =>
          String(html || "")
            .replace(/<[^>]+>/g, "")
            .replace(/&[#\w]+;/g, " ")
            .trim();
        return posts
          .map((p) => ({
            title: strip(p?.title?.rendered),
            url: p?.link || "",
            snippet: strip(p?.excerpt?.rendered).substring(0, 200),
            publishedAt: p?.date || undefined,
          }))
          .filter((a) => a.title && a.url);
      },
      authRequired: false,
    },
    articleScript: `
      var items = document.querySelectorAll('.post-item, article, .list-item, .search-result .item');
      var results = [];
      items.forEach(function(el) {
        var link = el.querySelector('a[href]');
        var img = el.querySelector('img[src]');
        if (link) {
          results.push({ title: (el.querySelector('h2, h3, .title')?.textContent || link.textContent || '').trim(), url: link.href, imageUrl: img ? img.src : null });
        }
      });
      return results;
    `,
  },
  {
    name: "bing_news",
    label: "Bing News Search",
    category: "international",
    supportsKeyword: true,
    accessMethod: {
      primary: "cdp",
      // #636 (2026-10-15): articles only. Live probe of the real search page:
      // every card <img> is either a base64 `data:` placeholder or a Bing CDN
      // thumbnail exposed via `data-src-hq` (`//th.bing.com/th?id=…&w=234&h=132&dpr=2`
      // → 468×264, under the 720p floor), and the card DOM carries no publisher
      // original. The media channels were declared while the only URLs they
      // could yield were the ones the deleted fallback scan already excluded;
      // declaring them off is the fix, and an entry in CDP_MEDIA_CAPABILITIES
      // needs a real original-image path.
      notes: "CDP search page. Articles only — cards expose only Bing CDN thumbnails (#636).",
    },
    needsAuth: false,
    // #888 (2026-10-25): a bare Node fetch of this URL intermittently follows a
    // geo redirect to https://cn.bing.com/ (HTTP 200 → judged `redirected-home`)
    // because it carries no browser geo/session cookie, while the CDP layer
    // opens /news/search and yields 6–12 real articles. The probe has no
    // session, so its verdict is noise for this source — skip it and let CDP
    // speak. Keep the shared `redirected-home` judge untouched: other sources
    // genuinely die in that shape (#269).
    probeAuthoritative: false,
    useCleanTitle: false,
    // #636: same fact as above, for the article path. `enrichWithMedia` would
    // otherwise cache the card's <img> as topics[].images[].url; before #356
    // the asset sourcer replayed that through loadCachedImages as
    // `source: "cached"`, so the thumbnail reached the download chain. #356
    // retired that Phase 0 replay, so this is now historical context.
    harvestImages: false,
    url: (keyword) =>
      `https://www.bing.com/news/search?q=${encodeURIComponent(keyword)}&qft=interval%3d%227%22`,
    articleScript: `
      var items = document.querySelectorAll('.news-item, .tob-article, .news-card, .b_caption');
      var results = [];
      items.forEach(function(el) {
        var link = el.querySelector('a[href]');
        var title = el.querySelector('h3, h2, .title, .b_caption p');
        if (link && title) {
          results.push({ title: title.textContent.trim(), url: link.href });
        }
      });
      return results;
    `,
  },
  // baidu_news removed 2026-09-07 (#140 P5): 资讯搜索端点功能性死亡——ns 返回
  // 218 字节空壳、热词 0 结果（详见 docs/research/zh-source-recovery-research-2026-09.md，
  // 勿重新研究）。中文新闻覆盖由 wechat2rss 12 feed + sogou_weixin 承担。
];

// ─── New self-media sources (TE-T2) ───

// #314: douyin's search extractor and login gate are also used by the CDP
// video-only discovery channel (CDP_VIDEO_CAPABILITIES), so they live at
// module scope instead of inline in the source definition.
const DOUYIN_SEARCH_SCRIPT = `
      var results = [];
      // 卡片类名是 CSS-module hash（search-result-card / PtY9QFFE），DOM 一改就漂，
      // 所以只用语义锚点：视频详情链接。综合 tab 无此链接，故 url 必须带 type=video。
      document.querySelectorAll('a[href*="/video/"]').forEach(function(a) {
        // 锚文本是「时长 + 播放量 + 标题 + 话题 + 作者 + 日期」的拼接，直接取会得到
        // "04:181195Meta的Muse真的…" 这种脏标题。标题是锚内**最长的单个文本块**
        // （实测：标题 65/114/90 字符 vs 时长 5、播放量 4、作者 9）——按最长块取。
        var best = '';
        a.querySelectorAll('div, span, p').forEach(function(el) {
          var own = '';
          for (var i = 0; i < el.childNodes.length; i++) {
            if (el.childNodes[i].nodeType === 3) own += el.childNodes[i].textContent;
          }
          own = own.trim();
          if (own.length > best.length) best = own;
        });
        var title = best || (a.getAttribute('title') || a.textContent || '').trim();
        if (title && title.length > 5) results.push({ title: title, url: a.href });
      });
      return results;
    `;

// 旧的 `[class*="login"]` + 正文含「登录」在登录态下会假阳（导航里有登录相关
// 文案），改为「没有结果链接 **且** 页面在喊登录」才算未登录。
// #346: return 之前缺失 → 这个门从未生效（checkLogin 的契约见文件头）。
// #314: 结果卡是客户端水合出来的（同一类竞态见 zhihu 的 zero_results 记录）：
// 加载完成后立刻查链接会得到 0 条。强登录墙文案（登录后查看/请先登录/扫码登录）
// 仍立即判决；只有弱文案「登录账号」（登录态导航里也会出现）或正文尚无内容时，
// 先等最多 3s 让结果卡出现，再决定是否判 need_login。
const DOUYIN_LOGIN_CHECK_SCRIPT = `
      var body = document.body ? document.body.innerText : '';
      if (/登录后查看|请先登录|扫码登录/.test(body)) return 'need_login';
      var videos = document.querySelectorAll('a[href*="/video/"]').length;
      var weakLogin = /登录账号/.test(body);
      var deadline = Date.now() + 3000;
      while (videos === 0 && Date.now() < deadline) {
        await new Promise(function (r) { setTimeout(r, 500); });
        videos = document.querySelectorAll('a[href*="/video/"]').length;
      }
      return (videos === 0 && weakLogin) ? 'need_login' : 'ok'
    `;

// #1004: extracted from the xhs source definition so the CDP video-only
// channel runs the exact same login gate as the article path.
const XHS_LOGIN_CHECK_SCRIPT = `
      // #346: 未登录时页面是「登录后查看搜索结果」面板（面板里有「获取验证码」
      // 按钮——它的文案同时命中 anti-bot 词表的「验证码」，所以这个门必须先于
      // runPageGates 里的反爬检查认出面板；真因是登录态过期，不是站点挑战）。
      // return 是必需的：checkLogin 读的是这个函数的返回值（见文件头契约）。
      var body = document.body ? document.body.innerText : '';
      return (body.includes('请先登录') || body.includes('扫码登录') || body.includes('登录后查看')) ? 'need_login' : 'ok'
    `;

// #1004: the one xhs search URL, shared by the article source and the video
// capability so a route change is a one-place edit.
const XHS_SEARCH_URL = (keyword) =>
  `https://www.xiaohongshu.com/search_result?keyword=${encodeURIComponent(keyword)}&type=1`;

// #1004: 搜索结果里视频笔记带 `.play-icon`，图文笔记没有——只收视频笔记。
// 封面锚点必须是可见的 `a[href*="/search_result/"]`：它带 xsec_token（相对
// href，用 location.origin 绝对化）；隐藏的首个锚点是 /explore/{id} 且**没有**
// token，打开后落 404，不能用。id 去重，避免"图文/视频"两张卡指向同一笔记。
const XHS_VIDEO_SEARCH_SCRIPT = `
  var out = [], seen = {};
  document.querySelectorAll('section.note-item, .note-item').forEach(function (el) {
    if (!el.querySelector('.play-icon')) return;
    var a = el.querySelector('a[href*="/search_result/"]');
    if (!a) return;
    var href = a.getAttribute('href') || '';
    var m = href.match(/\\/(?:search_result|explore)\\/([0-9a-f]+)/i);
    if (!m || seen[m[1]]) return;
    seen[m[1]] = 1;
    var t = el.querySelector('.title, .note-title, .desc, .content');
    out.push({ title: t ? t.textContent.trim() : '', url: new URL(href, location.origin).href });
  });
  return out;
`;

export const SELF_MEDIA_SOURCES = [
  {
    name: "xhs",
    label: "小红书",
    category: "self_media",
    locale: "zh-CN",
    supportsKeyword: true,
    accessMethod: {
      primary: "cdp",
      // #213 方案 A: dots-chat apiFallback retired — the Bigsong backend was
      // verified unreachable twice (session-19 0/10, #209 doctor-live probe).
      // A #88 auto-generated googleSiteFallback remains as the generic backup.
      notes:
        "CDP (requires login) → auto googleSiteFallback. dots-chat apiFallback retired (#213). needsAuth=true.",
    },
    needsAuth: true,
    useCleanTitle: true,
    url: XHS_SEARCH_URL,
    loginCheckScript: XHS_LOGIN_CHECK_SCRIPT,
    articleScript: `
      var items = document.querySelectorAll('section.note-item, .note-item, .search-result-item');
      var results = [];
      if (items.length > 0) {
        items.forEach(function(el) {
          var link = el.querySelector('a[href]') || (el.tagName === 'A' ? el : null);
          var title = el.querySelector('.title, .note-title, .desc, .content');
          if (link && title) {
            results.push({ title: title.textContent.trim(), url: link.href });
          }
        });
      }
      if (results.length === 0) {
        document.querySelectorAll('a[href*="/search_result/"], a[href*="/explore/"]').forEach(function(a) {
          var text = a.textContent.trim();
          if (text.length > 5 && text.length < 200) {
            results.push({ title: text, url: a.href });
          }
        });
      }
      return results;
    `,
  },
  {
    name: "sogou_weixin",
    label: "搜狗微信",
    category: "self_media",
    locale: "zh-CN",
    supportsKeyword: true,
    accessMethod: {
      primary: "cdp",
      notes:
        "CDP → googleSiteFallback (site:mp.weixin.qq.com, qdr:y). Has captcha check. #309 (2026-09-19): site: layer added — WeChat article bodies live on mp.weixin.qq.com (the Google-indexed domain), not on sogou.com. #316 (2026-09-19): MCP fallback retired — live test: uvx server times out on MCP initialize (reproducible warm); silent-zero class.",
    },
    needsAuth: false,
    useCleanTitle: false,
    url: (keyword) => `https://weixin.sogou.com/weixin?type=2&query=${encodeURIComponent(keyword)}`,

    loginCheckScript: `
      var body = document.body ? document.body.innerText : '';
      (body.includes('请输入验证码') || document.querySelector('img[src*="captcha"]') || document.querySelector('#seccodeForm')) ? 'captcha' : 'ok'
    `,
    articleScript: `
      var items = document.querySelectorAll('.news-box .news-list li, .news-list li, .txt-box');
      var results = [];
      if (items.length > 0) {
        items.forEach(function(el) {
          var link = el.querySelector('h3 a, .txt-box h3 a, a[href]');
          var title = el.querySelector('h3, .txt-box h3');
          if (link && title) {
            results.push({ title: title.textContent.trim(), url: link.href });
          }
        });
      }
      if (results.length === 0) {
        document.querySelectorAll('h3 a[href*="mp.weixin"], a[href*="mp.weixin"]').forEach(function(a) {
          var text = a.textContent.trim();
          if (text.length > 5 && text.length < 200) {
            results.push({ title: text, url: a.href });
          }
        });
      }
      return results;
    `,
    // #309 site: promotion (2026-09-19, 用户裁决补齐): WeChat articles live on
    // mp.weixin.qq.com — site:sogou.com would return sogou's own search pages,
    // not articles.
    googleSiteFallback: makeGoogleSiteFallback("mp.weixin.qq.com"),
  },
  {
    name: "weibo_hot",
    label: "微博热搜",
    category: "self_media",
    locale: "zh-CN",
    supportsKeyword: false,
    accessMethod: {
      primary: "api",
      notes:
        "60s public hot-list API (open-source, #140 P5 research) — s.weibo.com redirects to Sina Visitor System without login. #316 (2026-09-19): MCP fallback (get_hot_search) retired — live test: the python module was never installed (ModuleNotFoundError, instant spawn death); the API layer is verified working.",
    },
    needsAuth: false,
    useCleanTitle: false,
    url: () => "https://s.weibo.com/top/summary",
    apiSearch: {
      // Fixed public feed, keyword ignored. Third-party survival risk mitigated
      // by the open-source 60s project (self-hostable) + source-health streaks.
      url: () => "https://60s.viki.moe/v2/weibo",
      parser: (text) => {
        const data = JSON.parse(text);
        if (!Array.isArray(data?.data)) return [];
        // #309 (news contract, fail-closed): a hot list has no per-item date —
        // an item's validity window IS its time on the board, so fetch time is
        // the honest publishedAt. Stamped per parse, ISO, for the freshness
        // filters (filterRecentTrackedArticles needs a Date-parseable value).
        const observedAt = new Date().toISOString();
        return data.data
          .map((item) => ({
            title: item?.title || "",
            url: item?.link || "",
            snippet: item?.hot_value ? `微博热搜 · 热度 ${item.hot_value}` : "微博热搜",
            publishedAt: observedAt,
          }))
          .filter((a) => a.title && a.url);
      },
      authRequired: false,
    },
    articleScript: `
      var items = document.querySelectorAll('td.td-02 a');
      var results = [];
      items.forEach(function(a) {
        var text = a.textContent.trim();
        if (text.length > 1 && text.length < 100) {
          results.push({ title: text, url: a.href });
        }
      });
      return results;
    `,
  },
  {
    name: "weibo_search",
    label: "微博搜索",
    category: "self_media",
    locale: "zh-CN",
    supportsKeyword: true,
    accessMethod: {
      primary: "cdp",
      notes:
        "CDP keyword search (s.weibo.com/weibo?q=, Chrome cookie channel beats the Sina Visitor System — verified 2026-09-17 with 978 cookies) → googleSiteFallback (site:weibo.com). Post cards carry relative times (09-17 inventory: 20/20 cards parseable), converted to publishedAt at fetch time in the page script (#309 two-tier ruling: fetch-time DOM date assertion).",
    },
    needsAuth: true,
    useCleanTitle: false,
    url: (keyword) => `https://s.weibo.com/weibo?q=${encodeURIComponent(keyword)}`,

    loginCheckScript: `
      var body = document.body ? document.body.innerText : '';
      var wall = body.indexOf('Visitor System') !== -1 || body.indexOf('访客系统') !== -1
        || body.indexOf('扫描二维码登录') !== -1;
      return wall ? 'need_login' : 'ok'
    `,
    articleScript: `
      function parseRelativeTime(raw) {
        var text = (raw || '').trim();
        var now = new Date();
        var m;
        m = text.match(/(\\d+)\\s*秒前/);
        if (m) return new Date(now.getTime() - parseInt(m[1], 10) * 1000);
        m = text.match(/(\\d+)\\s*分钟前/);
        if (m) return new Date(now.getTime() - parseInt(m[1], 10) * 60000);
        m = text.match(/(\\d+)\\s*小时前/);
        if (m) return new Date(now.getTime() - parseInt(m[1], 10) * 3600000);
        m = text.match(/今天\\s*(\\d{1,2}):(\\d{2})/);
        if (m) { var d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), parseInt(m[1], 10), parseInt(m[2], 10)); if (d <= now) return d; return null; }
        m = text.match(/昨天\\s*(\\d{1,2}):(\\d{2})/);
        if (m) { return new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, parseInt(m[1], 10), parseInt(m[2], 10)); }
        m = text.match(/(\\d{1,2})月(\\d{1,2})日\\s*(\\d{1,2}):(\\d{2})/);
        if (m) { var dm = new Date(now.getFullYear(), parseInt(m[1], 10) - 1, parseInt(m[2], 10), parseInt(m[3], 10), parseInt(m[4], 10)); if (dm > now) dm.setFullYear(dm.getFullYear() - 1); return dm; }
        m = text.match(/(\\d{1,2})月(\\d{1,2})日/);
        if (m) { var d2 = new Date(now.getFullYear(), parseInt(m[1], 10) - 1, parseInt(m[2], 10)); if (d2 > now) d2.setFullYear(d2.getFullYear() - 1); return d2; }
        m = text.match(/(\\d{4})-(\\d{1,2})-(\\d{1,2})/);
        if (m) return new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
        return null;
      }
      var results = [];
      var seen = {};
      var PLACEHOLDER = /还没有人评论|抢沙发|转发微博|微博视频/;
      var HOTPAGE = /weibo\\.com\\/a\\/hot\\//;
      document.querySelectorAll('.card-wrap[mid], .card-wrap[action-data]').forEach(function(card) {
        var txt = card.querySelector('.txt');
        var from = card.querySelector('.from');
        if (!txt) return;
        var content = txt.textContent.replace(/\\s+/g, ' ').trim();
        if (!content || content.length < 6 || seen[content]) return;
        if (PLACEHOLDER.test(content)) return;
        var link = card.querySelector('a[href*="weibo.com"], a[href*="weibo.cn"]');
        if (!link || HOTPAGE.test(link.href)) return;
        var item = { title: content.slice(0, 140), url: link.href, snippet: content };
        // Time element: classic markup nests it in .from > a, but the live DOM
        // (verified 2026-09-19, logged-in) renders it as a bare <a> with no
        // class — scan the card's leaf elements for time-shaped text instead.
        var timeEl = card.querySelector('.from a, .from span');
        if (!timeEl) {
          var cands = card.querySelectorAll('a, span, div');
          for (var i = 0; i < cands.length; i++) {
            var t = (cands[i].textContent || '').trim();
            if (t && t.length < 25 && cands[i].children.length === 0
                && /(\\d+\\s*(秒|分钟|小时)前)|^今天|^昨天|\\d{1,2}月\\d{1,2}日|\\d{4}-\\d{1,2}-\\d{1,2}/.test(t)) {
              timeEl = cands[i];
              break;
            }
          }
        }
        var timeRaw = timeEl ? timeEl.textContent : '';
        var d = parseRelativeTime(timeRaw);
        if (d && !isNaN(d.getTime())) item.publishedAt = d.toISOString();
        seen[content] = true;
        results.push(item);
      });
      return results;
    `,
    // Platform-faithful middle layer (#309 pattern, same shape as bilibili/sogou).
    googleSiteFallback: makeGoogleSiteFallback("weibo.com"),
  },
  {
    name: "bilibili",
    label: "B站搜索",
    category: "self_media",
    locale: "zh-CN",
    supportsKeyword: true,
    accessMethod: {
      primary: "cdp",
      notes:
        "CDP (search page) → googleSiteFallback (site:bilibili.com, qdr:y). Has 412 anti-bot intermittent issues. #309 (2026-09-19): site: layer added as the platform-faithful middle fallback. #316 (2026-09-19): MCP fallback (search_videos) retired — live test: the python module was never installed (ModuleNotFoundError, instant spawn death); chain ends at site:.",
    },
    needsAuth: false,
    useCleanTitle: true,
    url: (keyword) => `https://search.bilibili.com/all?keyword=${encodeURIComponent(keyword)}`,
    articleScript: `
      var items = document.querySelectorAll('.video-list-item, .bili-video-card, .video-item');
      var results = [];
      if (items.length > 0) {
        items.forEach(function(el) {
          var link = el.querySelector('a[href]');
          var title = el.querySelector('.bili-video-card__info--title, .title, h3, a[title]');
          if (link) {
            var titleText = title ? title.textContent.trim() : (link.getAttribute('title') || link.textContent.trim());
            if (titleText && titleText.length > 2) {
              results.push({ title: titleText, url: link.href });
            }
          }
        });
      }
      if (results.length === 0) {
        document.querySelectorAll('a[href*="//www.bilibili.com/video/"]').forEach(function(a) {
          var text = (a.getAttribute('title') || a.textContent || '').trim();
          if (text.length > 5 && text.length < 200) {
            results.push({ title: text, url: a.href });
          }
        });
      }
      return results;
    `,
    // #309 site: promotion (2026-09-19, 用户裁决补齐): platform-faithful middle
    // layer before the dedicated MCP (audit appendix A "可选" item).
    googleSiteFallback: makeGoogleSiteFallback("bilibili.com"),
  },
  {
    name: "douyin",
    label: "抖音搜索",
    category: "self_media",
    locale: "zh-CN",
    supportsKeyword: true,
    accessMethod: {
      primary: "cdp",
      notes:
        "CDP search (requires login) at /search/{kw}?type=video → desktop /video/{id} page's signed CDN tracks → 8s H.264 clip (#314, verified 2026-10-28; the old iesdouyin share page now 302s to an MSE player). needsAuth=true for search only.",
    },
    needsAuth: true,
    useCleanTitle: true,
    // `?type=video` 是必需的，不是可选参数（2026-09-23 实测）：综合 tab（默认无参数）
    // 的 20 张结果卡是纯 div + 背景图，卡内**一个 <a href> 都没有**（含 anchor 的卡
    // = 0/20），旧 articleScript 因此抽 0 条——源被判「已烂」。视频 tab 每张卡都带
    // //www.douyin.com/video/{id} → 20 条真结果。
    // 搜索框驱动回收的落点是 /jingxuan/search/{kw}?type=general（同样无 anchor），
    // 所以「驱动搜索框」在本源上只能证明 URL 可达、不能证明可抽取——`/search/{kw}`
    // 才是可用路由。复测证据见 docs/selector-auto-healing.md。
    url: (keyword) => `https://www.douyin.com/search/${encodeURIComponent(keyword)}?type=video`,

    loginCheckScript: DOUYIN_LOGIN_CHECK_SCRIPT,
    articleScript: DOUYIN_SEARCH_SCRIPT,
  },
  {
    name: "tiktok_creator",
    label: "TikTok Creator",
    category: "self_media",
    supportsKeyword: true,
    accessMethod: {
      primary: "api",
      notes:
        "API (ScrapeCreators, requires SCRAPECREATORS_API_KEY) → CDP fallback (Creator Center, requires login). Keyword search via API; CDP is homepage-only.",
    },
    needsAuth: true,
    useCleanTitle: false,
    // ScrapeCreators TikTok search API
    // API docs: https://scrapecreators.com/docs
    // Env var: SCRAPECREATORS_API_KEY (in .env.local)
    apiSearch: {
      url: (keyword) =>
        `https://api.scrapecreators.com/v1/tiktok/search/keyword?query=${encodeURIComponent(keyword)}&sort_by=relevance`,
      parser: (text) => {
        const data = JSON.parse(text);
        // Response can be { search_item_list: [{ aweme_info: {...} }] } or { data: [...] }
        const rawEntries = data.search_item_list || data.data || [];
        const results = [];
        for (const entry of rawEntries) {
          if (typeof entry !== "object") continue;
          // Items may be nested under aweme_info
          const info = entry.aweme_info || entry;
          const videoId = String(info.aweme_id || "");
          const title = info.desc || "";
          const shareUrl = info.share_url || "";
          const authorRaw = info.author;
          const authorName =
            typeof authorRaw === "object" ? authorRaw?.unique_id || "" : String(authorRaw || "");

          // Build URL: prefer share_url, fallback to constructed URL
          let url = shareUrl ? shareUrl.split("?")[0] : "";
          if (!url && authorName && videoId) {
            url = `https://www.tiktok.com/@${authorName}/video/${videoId}`;
          }

          if (title || url) {
            const stats = info.statistics || {};
            results.push({
              title: title.substring(0, 200) || `@${authorName} video ${videoId}`,
              url,
              author: authorName,
              // #309 (news contract, fail-closed): aweme create_time is unix
              // seconds — same epoch→ISO mapping as reddit/hackernews.
              publishedAt: info.create_time
                ? new Date(Number(info.create_time) * 1000).toISOString()
                : "",
              snippet: stats.play_count
                ? `${stats.play_count} views, ${stats.digg_count || 0} likes`
                : "",
            });
          }
        }
        return results.slice(0, 20);
      },
      authRequired: true,
      // ScrapeCreators: 10,000 free calls then PAYG — opt-in only (--include-paid)
      paidApi: true,
      // Lazy on purpose: see resolveApiHeaders(). The key must be read when the
      // request is built, not when this module is imported.
      get headers() {
        return process.env.SCRAPECREATORS_API_KEY
          ? {
              "x-api-key": process.env.SCRAPECREATORS_API_KEY,
              "Content-Type": "application/json",
            }
          : {};
      },
    },
    url: () => "https://www.tiktok.com/creator-center",
    loginCheckScript: `
      var body = document.body ? document.body.innerText : '';
      return (!body || body.length < 100) ? 'need_login' : 'ok'
    `,
    articleScript: `
      // TikTok Creator Center Inspiration section
      // Extract trending videos from the "灵感" (Inspiration) tab
      var items = document.querySelectorAll('[data-e2e*="trend"], [data-e2e*="inspiration"], .inspiration-item, .trend-item');
      var results = [];
      if (items.length > 0) {
        items.forEach(function(el) {
          var link = el.querySelector('a[href]');
          var title = el.querySelector('.title, [data-e2e*="title"], span');
          if (link && title) {
            var titleText = title.textContent.trim();
            if (titleText.length > 2 && titleText.length < 200) {
              results.push({ title: titleText, url: link.href });
            }
          }
        });
      }
      // Fallback: extract from the inspiration tab content
      if (results.length === 0) {
        var allLinks = document.querySelectorAll('a[href*="/video/"]');
        allLinks.forEach(function(a) {
          var text = (a.textContent || '').trim();
          if (text.length > 5 && text.length < 200) {
            results.push({ title: text, url: a.href });
          }
        });
      }
      return results;
    `,
    // #309 site: promotion (2026-09-19, 用户裁决补齐): the CDP layer is the
    // keyword-less Creator Center homepage (audit §D9) — site:tiktok.com gives
    // the source its first genuinely keyword-searchable platform-faithful layer.
    googleSiteFallback: makeGoogleSiteFallback("tiktok.com"),
  },
  {
    name: "zhihu",
    label: "知乎",
    category: "self_media",
    locale: "zh-CN",
    supportsKeyword: true,
    accessMethod: {
      primary: "cdp",
      notes: "CDP only. Search page scraping. No MCP fallback.",
    },
    needsAuth: false,
    useCleanTitle: false,
    url: (keyword) => `https://www.zhihu.com/search?type=content&q=${encodeURIComponent(keyword)}`,
    loginCheckScript: `
      var body = document.body ? document.body.innerText : '';
      (body.includes('登录') && body.includes('注册') && !body.includes('退出')) ? 'need_login' : 'ok'
    `,
    articleScript: `
      var items = document.querySelectorAll('.SearchResult-Card, .List-item, .Card.SearchResult-Card');
      var results = [];
      if (items.length > 0) {
        items.forEach(function(el) {
          var link = el.querySelector('a[href*="/question/"], a[href*="/p/"], a[href*="/answer/"]');
          var title = el.querySelector('.ContentItem-title, h2, .title');
          if (link && title) {
            results.push({ title: title.textContent.trim(), url: link.href });
          }
        });
      }
      if (results.length === 0) {
        document.querySelectorAll('a[href*="/question/"], a[href*="/p/"]').forEach(function(a) {
          var text = a.textContent.trim();
          if (text.length > 5 && text.length < 200) {
            results.push({ title: text, url: a.href });
          }
        });
      }
      return results;
    `,
  },
  {
    name: "x_search",
    label: "X (Twitter)",
    category: "self_media",
    supportsKeyword: true,
    accessMethod: {
      primary: "cdp",
      notes:
        "CDP (requires login) → googleSiteFallback (Google site:x.com, h3-based selector) → apiFallback (direct Bigsong API, #90). needsAuth=true.",
    },
    needsAuth: true,
    useCleanTitle: false,
    url: (keyword) => `https://x.com/search?q=${encodeURIComponent(keyword)}&f=live`,
    loginCheckScript: `
      var body = document.body ? document.body.innerText : '';
      var url = window.location.href;
      return (url.includes('/login') || url.includes('/i/flow/login') ||
       (body.includes('Sign in') && body.length < 500)) ? 'need_login' : 'ok'
    `,
    articleScript: `
      // SPA poll: wait for tweets to render (X uses client-side rendering).
      // Uses async + setTimeout (not busy-wait) so React can use the main thread.
      var tweets = [];
      var deadline = Date.now() + 8000;
      while (tweets.length === 0 && Date.now() < deadline) {
        tweets = document.querySelectorAll('[data-testid="tweet"]');
        if (tweets.length === 0) {
          await new Promise(function(r) { setTimeout(r, 500); });
        }
      }
      var results = [];
      tweets.forEach(function(t) {
        var textEl = t.querySelector('[data-testid="tweetText"]');
        var timeEl = t.querySelector('time');
        var link = timeEl ? timeEl.closest('a') : null;
        var userEl = t.querySelector('a[href] [dir]');
        if (textEl) {
          var text = textEl.textContent.trim();
          results.push({
            title: text.substring(0, 150) + (text.length > 150 ? '...' : ''),
            url: link ? link.href : '',
            author: userEl ? userEl.textContent.trim() : '',
            publishedAt: timeEl ? timeEl.getAttribute('datetime') : ''
          });
        }
      });
      return results;
    `,
    googleSiteFallback: {
      url: (keyword) =>
        `https://www.google.com/search?q=${encodeURIComponent("site:x.com " + keyword)}`,
      articleScript: `
        var results = [];
        document.querySelectorAll('h3').forEach(function(h3) {
          var a = h3.closest('a') || h3.parentElement.querySelector('a');
          if (a && a.href) {
            var url = a.href;
            if (url.includes('x.com') || url.includes('twitter.com')) {
              results.push({ title: h3.textContent.trim(), url: url });
            }
          }
        });
        return results;
      `,
    },
    // Issue #90: direct Bigsong API fallback — no MCP subprocess. The model
    // comes from SEARCH_MODEL env (grok-chat-fast today), which has native
    // access to X/Twitter data. Returns higher-quality results than CDP DOM
    // scraping: full tweet text, author handles, and URLs.
    apiFallback: {
      type: "http",
      resultMapper: parseTweetList,
    },
  },
];

/**
 * Shared Bigsong tweet-list parser (x_search + xhs apiFallback, #90).
 *
 * dots-chat / grok-chat-fast return numbered markdown lists with bold
 * metadata lines (**Full text**, **Author**, **URL**). Parses each numbered
 * entry into { title, url, author }.
 *
 * @param {string} text - Natural-language search result text
 * @returns {Array} Parsed tweet entries
 */
function parseTweetList(text) {
  const tweets = [];
  const lines = text.split("\n");
  let currentTweet = null;
  for (const line of lines) {
    // Match start of a tweet entry (numbered list)
    const numMatch = line.match(/^\*?(\d+)\.\s*\*\*Full text\*\*:\s*"(.+)"/i);
    if (numMatch) {
      if (currentTweet) tweets.push(currentTweet);
      currentTweet = { title: numMatch[2].substring(0, 150), url: "", author: "" };
      continue;
    }
    // Also match entries that start with a number and quote
    const altMatch = line.match(/^\*?(\d+)\.\s*"(.+)"/);
    if (altMatch && !currentTweet) {
      currentTweet = { title: altMatch[2].substring(0, 150), url: "", author: "" };
      continue;
    }
    // Extract author
    if (currentTweet) {
      const authorMatch = line.match(/\*\*Author\*\*:\s*(.+?)(?:\s*\((@[\w]+)\))?/i);
      if (authorMatch) {
        currentTweet.author = authorMatch[2] || authorMatch[1];
      }
      // Extract URL
      const urlMatch = line.match(/\*\*URL\*\*:\s*(https?:\/\/[\w./-]+)/i);
      if (urlMatch) {
        currentTweet.url = urlMatch[1];
      }
      // Also catch URLs in the text
      const inlineUrl = line.match(/(https?:\/\/(?:x\.com|twitter\.com)\/[\w./-]+)/i);
      if (inlineUrl && !currentTweet.url) {
        currentTweet.url = inlineUrl[1];
      }
    }
  }
  if (currentTweet) tweets.push(currentTweet);
  return tweets;
}

// ─── Western/English sources (from last30days default search) ───
//
// These sources are duplicated from the last30days skill's default search
// (LAST30DAYS_DEFAULT_SEARCH in ~/.config/last30days/.env) to provide
// cross-platform coverage. They may contain Chinese-language content
// relevant to China AI topics.
//
// Collection method (#309/#307/#316): CDP + explicit googleSiteFallback —
// the mcp-search-bridge MCP fallback is retired (last consumer gone 2026-09-19).
// Bigsong direct web search (mcp_grok_search) lives in GENERAL_SEARCH_SOURCES
// with its own promptTemplate + parseGrokWebSearchResult mapper.
//
// Env vars required: SEARCH_BASE_URL, SEARCH_API_KEY, SEARCH_MODEL

/**
 * mcp_grok_search resultMapper (#307 follow-up, live smoke 2026-09-19).
 *
 * The Bigsong tweet-list format (**Full text** / **URL** lines, parsed by
 * parseTweetList for x_search) is NOT what the web-search model returns —
 * unconstrained, it answers in PROSE + citations which parse to zero. The
 * template therefore pins a strict per-line contract and this mapper
 * parses exactly that:
 *
 *   1. **Title** — https://url — YYYY-MM-DD
 *
 * with a lenient fallback for numbered-bold lines carrying an inline URL
 * (date optional → no publishedAt, fail-closed downstream). Prose/NO_RESULTS
 * responses map to [] — no invention.
 *
 * @param {Array<{text?: string>}|string} items - Bigsong response payload
 * @returns {Array} Parsed articles { title, url, publishedAt? }
 */
function parseGrokWebSearchResult(items) {
  const text = Array.isArray(items) ? items[0]?.text || "" : String(items || "");
  const results = [];
  for (const line of text.split("\n")) {
    // Contract format: `1. **Title** — https://url — 2026-09-19`
    const contract = line.match(
      /^\*?\d+\.\s*\*\*(.+?)\*\*\s*[—–-]\s*(https?:\/\/\S+?)\s*[—–-]\s*(\d{4}-\d{2}-\d{2})/i,
    );
    if (contract) {
      results.push({
        title: contract[1].substring(0, 200),
        url: contract[2],
        publishedAt: contract[3],
      });
      continue;
    }
    // Lenient: numbered bold title with an inline URL (date optional)
    const bold = line.match(/^\*?\d+\.\s*\*\*(.+?)\*\*/);
    if (bold) {
      const url = line.match(/(https?:\/\/[^\s—–-]+)/);
      if (url) {
        const date = line.match(/(\d{4}-\d{2}-\d{2})/);
        results.push({
          title: bold[1].substring(0, 200),
          url: url[1],
          ...(date ? { publishedAt: date[1] } : {}),
        });
      }
    }
  }
  return results;
}

export const INTERNATIONAL_SOURCES = [
  {
    name: "youtube_search",
    label: "YouTube",
    category: "international",
    needsAuth: false,
    supportsKeyword: true,
    accessMethod: {
      primary: "cdp",
      notes:
        "CDP (search results) → googleSiteFallback (Google site:youtube.com, qdr:y). #309 (2026-09-19): pool/Grok retired — web articles violate the video material contract.",
    },
    useCleanTitle: false,
    url: (keyword) => `https://www.youtube.com/results?search_query=${encodeURIComponent(keyword)}`,
    articleScript: `
      var items = document.querySelectorAll('ytd-video-renderer, ytd-channel-renderer, .yt-simple-endpoint');
      var results = [];
      if (items.length > 0) {
        items.forEach(function(el) {
          var link = el.querySelector('a[href*="/watch"], a[href*="/channel"]');
          var title = el.querySelector('#video-title, .title, yt-formatted-string');
          if (link) {
            var titleText = title ? title.textContent.trim() : (link.getAttribute('title') || link.textContent.trim());
            if (titleText && titleText.length > 3) {
              results.push({ title: titleText, url: link.href });
            }
          }
        });
      }
      return results.slice(0, 20);
    `,
    // #309 site: promotion (2026-09-19 verdict): platform-faithful chain — the
    // pool/Grok layers returned web articles, useless for the video material
    // contract. Chain ends here when both CDP layers come up empty (fail-closed).
    googleSiteFallback: makeGoogleSiteFallback("youtube.com"),
  },
  {
    name: "arxiv_search",
    label: "arXiv",
    category: "international",
    needsAuth: false,
    supportsKeyword: true,
    accessMethod: {
      primary: "api",
      notes:
        "API (arXiv Atom XML) → CDP fallback → googleSiteFallback (site:arxiv.org, qdr:y). #309 (2026-09-19): pool/Grok retired — web articles are not paper objects.",
    },
    useCleanTitle: false,
    // arXiv API: returns Atom XML feed with <entry> elements
    apiSearch: {
      url: (keyword) =>
        `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(keyword)}&max_results=10&sortBy=submittedDate&sortOrder=descending`,
      parser: (text) => {
        const results = [];
        // Parse <entry> elements from Atom XML
        const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
        let match;
        while ((match = entryRegex.exec(text)) !== null) {
          const entry = match[1];
          const title = entry.match(/<title>([\s\S]*?)<\/title>/);
          const id = entry.match(/<id>([\s\S]*?)<\/id>/);
          const link = entry.match(/<link[^>]*rel="alternate"[^>]*href="([^"]+)"/);
          const summary = entry.match(/<summary>([\s\S]*?)<\/summary>/);
          const published = entry.match(/<published>([\s\S]*?)<\/published>/);
          if (title && (link || id)) {
            results.push({
              title: title[1].trim().replace(/\n/g, " "),
              url: link ? link[1] : id ? id[1].trim() : "",
              snippet: summary ? summary[1].trim().replace(/\n/g, " ").substring(0, 200) : "",
              publishedAt: published ? published[1].trim() : "",
            });
          }
        }
        return results;
      },
      authRequired: false,
    },
    url: (keyword) =>
      `https://arxiv.org/search/?searchtype=all&query=${encodeURIComponent(keyword)}`,
    articleScript: `
      var items = document.querySelectorAll('.arxiv-result, li.arxiv-result');
      var results = [];
      if (items.length > 0) {
        items.forEach(function(el) {
          var title = el.querySelector('.title.is-link, .title a, p.title');
          var link = el.querySelector('a[href*="/abs/"]');
          if (title && link) {
            results.push({ title: title.textContent.trim(), url: link.href });
          }
        });
      }
      if (results.length === 0) {
        document.querySelectorAll('a[href*="/abs/"]').forEach(function(a) {
          var text = a.textContent.trim();
          if (text.length > 10 && text.length < 300) {
            results.push({ title: text, url: a.href });
          }
        });
      }
      return results.slice(0, 20);
    `,
    // #309 site: promotion (2026-09-19 verdict): the pool returned generic web
    // pages, not paper objects. Chain ends here when API + CDP + site: are
    // all empty (fail-closed).
    googleSiteFallback: makeGoogleSiteFallback("arxiv.org"),
  },
  {
    name: "github_search",
    label: "GitHub",
    category: "international",
    needsAuth: false,
    supportsKeyword: true,
    accessMethod: {
      primary: "api",
      notes:
        "API (GitHub Search API, 60 req/hour without token, 5000 with GITHUB_TOKEN) → CDP fallback → googleSiteFallback (site:github.com, qdr:y). #309 (2026-09-19): pool/Grok retired — web articles are not repo objects.",
    },
    useCleanTitle: false,
    // GitHub Search API: returns JSON with items[] containing full_name, html_url, description
    apiSearch: {
      url: (keyword) =>
        `https://api.github.com/search/repositories?q=${encodeURIComponent(keyword)}&sort=updated&order=desc&per_page=10`,
      parser: (text) => {
        const data = JSON.parse(text);
        if (!data.items) return [];
        return data.items.map((item) => ({
          title: item.full_name || item.name || "",
          url: item.html_url || "",
          snippet: item.description ? item.description.substring(0, 200) : "",
          // #309 (news contract, fail-closed): pushed_at ships with the Search
          // API and was previously dropped — map it raw (already ISO 8601).
          publishedAt: item.pushed_at || "",
        }));
      },
      authRequired: false,
      // Optional: set GITHUB_TOKEN env var to increase rate limit from 60 to
      // 5000 req/hour. Lazy on purpose (see resolveApiHeaders) — a module-scope
      // read would freeze the token before loadEnv() ran. Not in
      // API_KEY_ENV_MAP: an absent token is not a broken probe, it is a lower
      // rate limit, so it must never read as "missing credential".
      get headers() {
        return process.env.GITHUB_TOKEN
          ? {
              Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
              Accept: "application/vnd.github+json",
            }
          : { Accept: "application/vnd.github+json" };
      },
    },
    url: (keyword) =>
      `https://github.com/search?q=${encodeURIComponent(keyword)}&type=repositories&s=updated&o=desc`,
    articleScript: `
      var items = document.querySelectorAll('.repo-list-item, .hx_hit-repo, div[data-testid="results-list"] > div');
      var results = [];
      if (items.length > 0) {
        items.forEach(function(el) {
          var link = el.querySelector('a[href*="/"][href]:not([href*="/search"])');
          var title = el.querySelector('h2, h3, .repo-list-name a, a.v-align-middle');
          if (link) {
            var titleText = title ? title.textContent.trim() : link.textContent.trim();
            if (titleText && titleText.length > 2) {
              results.push({ title: titleText, url: link.href });
            }
          }
        });
      }
      if (results.length === 0) {
        document.querySelectorAll('a[href^="/"][href]:not([href*="/search/"])').forEach(function(a) {
          var href = a.href;
          var text = a.textContent.trim();
          if (href.includes('github.com') && text.length > 3 && text.length < 200) {
            var path = new URL(href).pathname;
            if (path.split('/').length >= 3 && !path.includes('/settings/') && !path.includes('/notifications')) {
              results.push({ title: text, url: href });
            }
          }
        });
      }
      return results.slice(0, 20);
    `,
    // #309 site: promotion (2026-09-19 verdict): the pool returned generic web
    // pages, not repo objects. Chain ends here when API + CDP + site: are all
    // empty (fail-closed).
    googleSiteFallback: makeGoogleSiteFallback("github.com"),
  },
  {
    name: "threads_search",
    label: "Threads",
    category: "international",
    needsAuth: false,
    supportsKeyword: true,
    accessMethod: {
      primary: "cdp",
      notes:
        "CDP only (live-verified 2026-09-19: no login wall; posts carry permalinks + ISO time). #309 user verdict: no Google index (site: N/A) and falling back to other searches is meaningless for a platform source — pool/Grok removed; chain ends at CDP (fail-closed).",
    },
    useCleanTitle: false,
    url: (keyword) => `https://www.threads.net/search?q=${encodeURIComponent(keyword)}`,
    articleScript: `
      // Threads search results (live-verified 2026-09-19, no login wall):
      // each post is div[role="article"] / [data-pressable-container] with a
      // permalink anchor (…/post/<id>) and an ISO-stamped <time datetime>.
      // Quoted posts nest inside the outer post — the seen-map keeps the
      // outermost permalink only.
      var items = document.querySelectorAll('div[role="article"], [data-pressable-container]');
      var results = [];
      var seen = {};
      items.forEach(function(el) {
        var link = el.querySelector('a[href*="/post/"]');
        if (!link || !link.href || seen[link.href]) return;
        seen[link.href] = true;
        var text = (el.innerText || el.textContent || '').trim().substring(0, 200);
        if (text.length < 10) return;
        var timeEl = el.querySelector('time[datetime]');
        // Handle from the permalink itself (threads.com/@user/post/<id>) —
        // DOM anchor order proved unreliable in the live probe (author anchors
        // not always inside the post container). indexOf keeps the script free
        // of regex escapes (template literals collapse them before eval).
        var handle = '';
        var atIdx = link.href.indexOf('/@');
        if (atIdx !== -1) {
          var rest = link.href.substring(atIdx + 2);
          var postIdx = rest.indexOf('/post/');
          if (postIdx !== -1) handle = rest.substring(0, postIdx);
        }
        // publishedAt only when the page asserts one — "no date" stays
        // uniform (undefined) for the #309 date-semantics layer.
        var entry = { title: text, url: link.href, author: handle };
        if (timeEl) entry.publishedAt = timeEl.getAttribute('datetime');
        results.push(entry);
      });
      return results.slice(0, 20);
    `,
  },
  {
    name: "datacube_ai",
    label: "DataCube AI",
    category: "international",
    needsAuth: false,
    supportsKeyword: false,
    accessMethod: {
      primary: "api",
      notes:
        "API (Atom RSS feed, free, no auth). Daily AI news from 35+ sources in 8 languages. No keyword search — homepage feed only.",
    },
    useCleanTitle: false,
    // DataCube AI RSS feed: returns Atom XML with <entry> elements
    // Endpoint: /feed.xml?lang=en (also supports de, zh, fr, es, pt, ja, ko)
    apiSearch: {
      url: () => "https://www.datacubeai.space/feed.xml?lang=en",
      parser: (text) => {
        const results = [];
        const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
        let match;
        while ((match = entryRegex.exec(text)) !== null) {
          const entry = match[1];
          const title = entry.match(/<title>([\s\S]*?)<\/title>/);
          const link = entry.match(/<link[^>]*href="([^"]+)"[^>]*rel="alternate"/);
          const summary = entry.match(/<summary[^>]*>([\s\S]*?)<\/summary>/);
          const updated = entry.match(/<updated>([\s\S]*?)<\/updated>/);
          if (title && (link || title)) {
            results.push({
              title: title[1].trim().replace(/\n/g, " "),
              url: link ? link[1] : "",
              snippet: summary ? summary[1].trim().replace(/\n/g, " ").substring(0, 200) : "",
              publishedAt: updated ? updated[1].trim() : "",
            });
          }
        }
        return results;
      },
      authRequired: false,
    },
    url: () => "https://www.datacubeai.space/en",
    articleScript: `
      var results = [];
      document.querySelectorAll('article, .news-item, .post-item, [class*="article"]').forEach(function(el) {
        var link = el.querySelector('a[href]');
        var title = el.querySelector('h2, h3, .title, [class*="title"]');
        if (link && title) {
          results.push({ title: title.textContent.trim(), url: link.href });
        }
      });
      return results.slice(0, 20);
    `,
  },
  {
    name: "gnews",
    label: "GNews",
    category: "international",
    needsAuth: false,
    supportsKeyword: true,
    accessMethod: {
      primary: "api",
      notes:
        "API (gnews.io/api/v4/search, free tier 100 req/day, 12h delay). Requires GNEWS_API_KEY. Multi-language news search.",
    },
    useCleanTitle: false,
    // GNews API: returns JSON with articles[] containing title, description, url, publishedAt
    apiSearch: {
      url: (keyword) =>
        `https://gnews.io/api/v4/search?q=${encodeURIComponent(keyword)}&lang=en&max=10&apikey=${process.env.GNEWS_API_KEY || ""}`,
      parser: (text) => {
        const data = JSON.parse(text);
        if (!data.articles) return [];
        return data.articles.map((article) => ({
          title: article.title || "",
          url: article.url || "",
          snippet: article.description ? article.description.substring(0, 200) : "",
          publishedAt: article.publishedAt || "",
          author: article.source?.name || "",
        }));
      },
      authRequired: true,
      headers: {},
    },
    url: (keyword) => `https://gnews.io/search?q=${encodeURIComponent(keyword)}&lang=en`,
    articleScript: `
      var results = [];
      document.querySelectorAll('article, .news-item, [class*="article"]').forEach(function(el) {
        var link = el.querySelector('a[href]');
        var title = el.querySelector('h2, h3, .title, [class*="title"]');
        if (link && title) {
          results.push({ title: title.textContent.trim(), url: link.href });
        }
      });
      return results.slice(0, 20);
    `,
  },
  {
    name: "core_search",
    label: "CORE",
    category: "international",
    needsAuth: false,
    supportsKeyword: true,
    accessMethod: {
      primary: "api",
      notes:
        "API (api.core.ac.uk/v3, free, no auth required, 5 req/10s rate limit). World's largest open-access research papers (260M+).",
    },
    useCleanTitle: false,
    // CORE API v3: returns JSON with results[] containing title, abstract, doi, sourceFulltextUrls
    apiSearch: {
      url: (keyword) =>
        `https://api.core.ac.uk/v3/search/works/?q=${encodeURIComponent(keyword)}&limit=10`,
      parser: (text) => {
        const data = JSON.parse(text);
        if (!data.results) return [];
        return data.results.map((work) => ({
          title: work.title || "",
          url: work.doi ? `https://doi.org/${work.doi}` : work.sourceFulltextUrls?.[0] || "",
          snippet: work.abstract ? work.abstract.substring(0, 200) : "",
          publishedAt: work.publishedDate || work.depositedDate || "",
          author: work.authors?.map((a) => a.name).join(", ") || "",
        }));
      },
      authRequired: false,
    },
    url: (keyword) => `https://core.ac.uk/search?q=${encodeURIComponent(keyword)}`,
    articleScript: `
      var results = [];
      document.querySelectorAll('.search-result, [class*="result"], article').forEach(function(el) {
        var link = el.querySelector('a[href]');
        var title = el.querySelector('h2, h3, .title, [class*="title"]');
        if (link && title) {
          results.push({ title: title.textContent.trim(), url: link.href });
        }
      });
      return results.slice(0, 20);
    `,
  },
  {
    name: "openalex_search",
    label: "OpenAlex",
    category: "international",
    needsAuth: false,
    supportsKeyword: true,
    accessMethod: {
      primary: "api",
      notes:
        "API (openalex.org/api/works, free, no auth). Open catalog of 240M+ scholarly works. JSON response.",
    },
    useCleanTitle: false,
    // OpenAlex API: returns JSON with results[] containing title, doi, publication_date
    apiSearch: {
      url: (keyword) =>
        `https://api.openalex.org/works?search=${encodeURIComponent(keyword)}&per_page=10&sort=publication_date:desc`,
      parser: (text) => {
        const data = JSON.parse(text);
        if (!data.results) return [];
        return data.results.map((work) => ({
          title: work.title || work.display_name || "",
          url: work.doi || work.id || "",
          snippet: work.abstract_inverted_index
            ? Object.keys(work.abstract_inverted_index)
                .sort((a, b) => {
                  const aPos = work.abstract_inverted_index[a][0] || 0;
                  const bPos = work.abstract_inverted_index[b][0] || 0;
                  return aPos - bPos;
                })
                .join(" ")
                .substring(0, 200)
            : "",
          publishedAt: work.publication_date || "",
        }));
      },
      authRequired: false,
    },
    url: (keyword) =>
      `https://openalex.org/works?filter=default.search:${encodeURIComponent(keyword)}&sort=publication_date:desc`,
    articleScript: `
      var results = [];
      document.querySelectorAll('.search-result, .work-result, [class*="result"]').forEach(function(el) {
        var link = el.querySelector('a[href]');
        var title = el.querySelector('h2, h3, .title, [class*="title"]');
        if (link && title) {
          results.push({ title: title.textContent.trim(), url: link.href });
        }
      });
      return results.slice(0, 20);
    `,
  },
  {
    // #64: Reclassified from GENERAL_SEARCH_SOURCES — Currents is a news
    // aggregation API, not a general web search engine.
    name: "currents",
    label: "Currents",
    category: "international",
    needsAuth: false,
    supportsKeyword: true,
    accessMethod: {
      primary: "api",
      notes:
        "API (currentsapi.services/v1/search, free tier 200 req/day). Requires CURRENTS_API_KEY. Real-time global news from 50+ countries.",
    },
    useCleanTitle: false,
    // Currents API: returns JSON with news[] containing title, description, url, published
    apiSearch: {
      url: (keyword) =>
        `https://api.currentsapi.services/v1/search?keywords=${encodeURIComponent(keyword)}&language=en&limit=10&apiKey=${process.env.CURRENTS_API_KEY || ""}`,
      parser: (text) => {
        const data = JSON.parse(text);
        if (!data.news) return [];
        return data.news.map((article) => ({
          title: article.title || "",
          url: article.url || "",
          snippet: article.description ? article.description.substring(0, 200) : "",
          publishedAt: article.published || "",
          author: article.author || article.source_category?.[0] || "",
        }));
      },
      authRequired: true,
      headers: {},
    },
    url: (keyword) => `https://currentsapi.services/search?q=${encodeURIComponent(keyword)}`,
    articleScript: `
      var results = [];
      document.querySelectorAll('article, .news-item, [class*="article"]').forEach(function(el) {
        var link = el.querySelector('a[href]');
        var title = el.querySelector('h2, h3, .title, [class*="title"]');
        if (link && title) {
          results.push({ title: title.textContent.trim(), url: link.href });
        }
      });
      return results.slice(0, 20);
    `,
  },
  {
    // #64: Reclassified from GENERAL_SEARCH_SOURCES — Noozra is a news
    // aggregation API (200+ curated RSS sources), not a general web search engine.
    name: "noozra_search",
    label: "Noozra",
    category: "international",
    // #446: the key gates the API, not a login — same shape as gnews/currents.
    // needsAuth stays false so the unauthenticated probe can still judge the page.
    needsAuth: false,
    supportsKeyword: true,
    accessMethod: {
      primary: "api",
      notes:
        "API (noozra.com/api/search, free key, 100 req/day per key). Requires NOOZRA_API_KEY (Authorization: Bearer nk_...). News headlines from 200+ curated RSS sources. JSON response.",
    },
    useCleanTitle: false,
    // Noozra API: returns JSON with articles[] containing headline, url, published_at, source
    apiSearch: {
      url: (keyword) => `https://noozra.com/api/search?q=${encodeURIComponent(keyword)}&limit=10`,
      parser: (text) => {
        const data = JSON.parse(text);
        if (!data.articles) return [];
        return data.articles.map((article) => ({
          title: article.headline || "",
          url: article.url || "",
          snippet: article.description ? article.description.substring(0, 200) : "",
          publishedAt: article.published_at || "",
          author: article.source || "",
        }));
      },
      authRequired: true,
      // #446: lazy on purpose (see resolveApiHeaders) — the key lives in .env.local
      // and loadEnv() runs after this module is evaluated.
      get headers() {
        return process.env.NOOZRA_API_KEY
          ? { Authorization: `Bearer ${process.env.NOOZRA_API_KEY}` }
          : {};
      },
    },
    // #1240: noozra.com/search is disallowed by robots.txt. This source has no
    // CDP page and no DOM extraction script — the keyed API (#446) is its only
    // channel. enrichWithCapabilities keeps capabilities.articles (and its
    // apiSearch) with url/articleScript set to null; shouldSkipCdpOnApiFail
    // treats apiOnly as a hard gate so an API failure cannot open a tab.
    apiOnly: true,
  },
];

// ─── General search sources ───
//
// General-purpose web search engines. These are keyword-based sources that
// search the entire web (not a specific platform). Useful for broad coverage
// in both --trend and --research modes.
//
// google_search:   Google CDP (news vertical) → REST pool last layer (#307:
//                  Grok bridge retired; explicit poolEligible)
// baidu_search:    Baidu CDP (Chinese-language search, no fallback needed)
// mcp_grok_search: Bigsong direct HTTP only (#307 — name is historical; the
//                  MCP bridge hop is gone)

export const GENERAL_SEARCH_SOURCES = [
  {
    name: "google_search",
    label: "Google Search (News)",
    category: "general",
    needsAuth: false,
    supportsKeyword: true,
    accessMethod: {
      primary: "cdp",
      notes:
        "#89 P4 整合 (#140): merged with google_news — CDP primary now points at the Google news vertical (tbm=nws, qdr:w), one Google navigation per run instead of two. #307: Grok MCP fallback retired — the REST search pool is the last layer (explicit poolEligible).",
    },
    // #307 (2026-09-19): explicit pool declaration, decoupled from the Grok
    // bridge (which is retired here — grilling ruling 5). google_search is the
    // generic engine's generic discovery fallback: pool-eligible, chain ends
    // at the pool.
    poolEligible: true,
    useCleanTitle: false,
    url: (keyword) =>
      `https://www.google.com/search?q=${encodeURIComponent(keyword)}&tbm=nws&tbs=qdr:w`,
    articleScript: `
      var results = [];
      // 2026-09 Google news vertical DOM: result blocks are div[data-ved][data-hveid]
      // with div[role="heading"] headlines — legacy div.g / h3 markup is gone (#140 P5).
      document.querySelectorAll('div[data-ved][data-hveid]').forEach(function(el) {
        var heading = el.querySelector('div[role="heading"]');
        var link = el.querySelector('a[href]');
        if (!heading || !link) return;
        var url = link.href;
        if (!url || url.indexOf('google.') !== -1) return;
        for (var i = 0; i < results.length; i++) { if (results[i].url === url) return; }
        var snippet = el.querySelector('.VwiC3b, .IsZvec, [data-sncf]');
        var img = el.querySelector('img[src]');
        results.push({
          title: heading.textContent.trim(),
          url: url,
          imageUrl: img ? img.src : null,
          snippet: snippet ? snippet.textContent.trim().substring(0, 200) : ''
        });
      });
      return results.slice(0, 20);
    `,
  },
  {
    name: "baidu_search",
    label: "百度搜索",
    category: "general",
    locale: "zh-CN",
    needsAuth: false,
    supportsKeyword: true,
    accessMethod: {
      primary: "cdp",
      notes: "CDP only. Baidu search page scraping. Chinese-language search. No MCP fallback.",
    },
    useCleanTitle: false,
    url: (keyword) => `https://www.baidu.com/s?wd=${encodeURIComponent(keyword + " AI")}`,
    articleScript: `
      var results = [];
      document.querySelectorAll('.result, .c-container, .new-pmd').forEach(function(el) {
        var link = el.querySelector('a[href]');
        var title = el.querySelector('h3, .t, .c-title');
        var snippet = el.querySelector('.c-abstract, .content-right_8Zs40, [class*="abstract"]');
        if (link && title) {
          var titleText = title.textContent.trim();
          if (titleText.length > 5) {
            results.push({
              title: titleText,
              url: link.href,
              snippet: snippet ? snippet.textContent.trim().substring(0, 200) : ''
            });
          }
        }
      });
      return results.slice(0, 20);
    `,
  },
  {
    name: "searxng_search",
    label: "SearXNG (self-hosted)",
    category: "general",
    needsAuth: false,
    supportsKeyword: true,
    // #1663: both URL builders below append the fixed English qualifier
    // ("… China AI"), so the keyword argument carries the Chinese side. This
    // declaration keeps trend mode on "AI大模型 China AI" instead of turning
    // the locale default into a second "China AI".
    locale: "zh-CN",
    accessMethod: {
      primary: "api",
      notes:
        "Self-hosted SearXNG metasearch (Docker in colima, localhost:8888; #92). JSON API primary — no API key, no per-query cost, aggregates 261 engines (live config, 2026-10-23). CDP HTML fallback for API outages. Backend engines sit behind the host proxy and may CAPTCHA/timeout; multi-engine redundancy covers.",
    },
    useCleanTitle: false,
    // JSON API (fast-first layer). Requires search.formats: [html, json]
    // in the container's settings.yml and outgoing.proxies pointing at the
    // host proxy — SearXNG's httpx client ignores proxy environment variables.
    apiSearch: {
      // Aggregates 200+ engines per query; measured 10-20s wall time even
      // after pruning chronically-failed engines (2026-09-24) — the 15s
      // default aborted it mid-flight and read as network-error.
      timeoutMs: 30000,
      url: (keyword) =>
        `http://localhost:8888/search?q=${encodeURIComponent(keyword + " China AI")}&format=json&categories=general&language=en`,
      // Shared with reddit_search's apiSiteFallback (#358) so the JSON shape
      // has one owner; this source applies no host filter (it is the layer
      // itself, not a site: delegation).
      parser: (text) => parseSearxngResults(text),
      authRequired: false,
    },
    // CDP fallback: same query against the HTML results page (simple theme).
    url: (keyword) => `http://localhost:8888/search?q=${encodeURIComponent(keyword + " China AI")}`,
    articleScript: `
      var results = [];
      document.querySelectorAll('article.result').forEach(function(el) {
        var link = el.querySelector('h3 a');
        var snippet = el.querySelector('p.content');
        if (link && link.href) {
          results.push({
            title: link.textContent.trim(),
            url: link.href,
            snippet: snippet ? snippet.textContent.trim().substring(0, 200) : ''
          });
        }
      });
      return results.slice(0, 20);
    `,
  },
  {
    name: "mcp_grok_search",
    label: "Grok Web Search",
    category: "general",
    needsAuth: false,
    supportsKeyword: true,
    accessMethod: {
      primary: "api",
      notes:
        "Bigsong direct HTTP (searchX / grok-chat-fast via SEARCH_* env), #307: the mcp-search-bridge MCP hop is retired (same upstream, minus subprocess+JSON-RPC). No CDP page. Independent fact-check/discovery source — deliberately NOT pool-eligible: its Grok-ness is the point, pool-first would bury it under Serper results.",
    },
    useCleanTitle: false,
    // No CDP page — API is the only method
    url: () => "",
    articleScript: `return [];`,
    // #307 grilling verdict 3: the query template lives in the registry as a
    // per-source field (interpolated by collectFromBigsong at call time).
    // Contract vs the old bridge toolArgs query: explicit 7-day window,
    // mandatory dated results, wiki/review-site exclusion, and the China-AI
    // focus qualifier dropped (generic web search, any topic).
    // Live smoke 2026-09-19: unconstrained, the model answers in prose +
    // citations which no list mapper can parse — so the template also pins a
    // strict per-line output contract that parseGrokWebSearchResult parses
    // (and "NO_RESULTS" as the deterministic empty answer).
    apiFallback: {
      resultMapper: parseGrokWebSearchResult,
      promptTemplate: {
        buildQuery: (keyword, { today } = {}) =>
          `Search the web for the latest news about "${keyword}" from the last 7 days (today is ${today ?? "unspecified"}). ` +
          "Only include results that carry an explicit date. List the top 10 results with title, source, URL, and date. " +
          "Exclude Wikipedia and review/comparison aggregator pages. " +
          "Output format — one result per line, exactly: `1. **Title** — https://url — YYYY-MM-DD`. No prose, no commentary. " +
          "If nothing qualifies, output exactly: NO_RESULTS",
      },
    },
  },
];

// ─── last30days exclusive sources ───
//
// These sources are unique to the last30days skill and are not available
// in search-sources' CDP-based scraping. They are included here for
// completeness and future integration.
// Note: These currently have no CDP articleScript — they require API-based
// collection (to be implemented in a future ticket).

export const LAST30DAYS_SOURCES = [
  {
    name: "reddit_search",
    label: "Reddit",
    category: "last30days",
    needsAuth: false,
    supportsKeyword: true,
    accessMethod: {
      primary: "api",
      notes:
        "API (reddit.com/search.json, free, no auth) → apiSiteFallback (SearXNG site:reddit.com) → CDP fallback (same URL as the API, so it is skipped as redundant). #358 (2026-10-26): Reddit answers search.json with 403 + a block page to every non-browser client, so the API layer is effectively closed to us; the SearXNG layer is the only path that still yields post URLs, and its host filter is what keeps non-reddit rows out (site: is dropped by several engines).",
    },
    useCleanTitle: false,
    // Reddit JSON API: direct fetch returns JSON, no CDP needed
    apiSearch: {
      url: (keyword) =>
        `https://www.reddit.com/search.json?q=${encodeURIComponent(keyword)}&sort=new&limit=10`,
      parser: (text) => {
        const data = JSON.parse(text);
        if (!data.data || !data.data.children) return [];
        return data.data.children.map((child) => {
          const post = child.data;
          return {
            title: post.title || "",
            url: `https://reddit.com${post.permalink || ""}`,
            author: post.author || "",
            publishedAt: post.created_utc ? new Date(post.created_utc * 1000).toISOString() : "",
          };
        });
      },
      authRequired: false,
      headers: { "User-Agent": "ChinaAINews/1.0" },
    },
    // #358: HTTP-native site: layer. `pathPattern` keeps the source's post
    // contract — SearXNG happily returns subreddit listings and user pages,
    // which are reddit.com but not posts.
    apiSiteFallback: makeSearxngSiteFallback("reddit.com", {
      pathPattern: /\/r\/[^/]+\/comments\//,
    }),
    // CDP fallback: same URL, but parsed via DOM (articleScript)
    url: (keyword) =>
      `https://www.reddit.com/search.json?q=${encodeURIComponent(keyword)}&sort=new&limit=10`,
    articleScript: `
      var results = [];
      try {
        var data = JSON.parse(document.body.innerText);
        if (data.data && data.data.children) {
          data.data.children.forEach(function(child) {
            var post = child.data;
            if (post.title) {
              results.push({ title: post.title, url: "https://reddit.com" + post.permalink });
            }
          });
        }
      } catch(e) {}
      return results;
    `,
  },
  {
    name: "hackernews_search",
    label: "Hacker News",
    category: "last30days",
    needsAuth: false,
    supportsKeyword: true,
    accessMethod: {
      primary: "api",
      notes:
        "API (hn.algolia.com/api/v1/search, free, no auth) → CDP fallback. Returns JSON directly.",
    },
    useCleanTitle: false,
    // HN Algolia search API: direct fetch returns JSON
    apiSearch: {
      url: (keyword) =>
        `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(keyword)}&tags=story&hitsPerPage=10`,
      parser: (text) => {
        const data = JSON.parse(text);
        if (!data.hits) return [];
        return data.hits.map((hit) => ({
          title: hit.title || "",
          url: hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`,
          author: hit.author || "",
          publishedAt: hit.created_at_i ? new Date(hit.created_at_i * 1000).toISOString() : "",
        }));
      },
      authRequired: false,
    },
    // CDP fallback: same URL, parsed via DOM (articleScript)
    url: (keyword) =>
      `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(keyword)}&tags=story&hitsPerPage=10`,
    articleScript: `
      var results = [];
      try {
        var data = JSON.parse(document.body.innerText);
        if (data.hits) {
          data.hits.forEach(function(hit) {
            if (hit.title) {
              results.push({ title: hit.title, url: hit.url || "https://news.ycombinator.com/item?id=" + hit.objectID });
            }
          });
        }
      } catch(e) {}
      return results;
    `,
  },
  {
    name: "polymarket_search",
    label: "Polymarket",
    category: "last30days",
    needsAuth: false,
    supportsKeyword: true,
    accessMethod: {
      primary: "cdp",
      notes:
        "CDP only. 2026-09-24: /search?q= 302-redirects to /zh/predictions?q= (localized browse page); query results DO render there as overlay anchors (a[href*='/event/'], title in aria-label) — verified 56 event links after full SPA settle. Selector rewritten accordingly (#269 Round I). No public API.",
    },
    useCleanTitle: false,
    url: (keyword) => `https://polymarket.com/zh/predictions?q=${encodeURIComponent(keyword)}`,
    articleScript: `
      var results = [];
      document.querySelectorAll('a[href*="/event/"]').forEach(function(a) {
        var href = a.getAttribute("href") || "";
        var title = a.getAttribute("aria-label");
        if (!title) {
          var m = href.match(/\\/event\\/([a-z0-9-]+?)-\\d{10,}$/);
          if (m) title = m[1].replace(/-/g, " ");
        }
        if (!title || !href) return;
        results.push({
          title: title.trim(),
          url: href.indexOf("http") === 0 ? href : "https://polymarket.com" + href,
        });
      });
      return results.slice(0, 30);
    `,
  },
  {
    name: "digg_search",
    label: "Digg",
    category: "last30days",
    needsAuth: false,
    supportsKeyword: true,
    accessMethod: {
      primary: "cdp",
      notes:
        "Demoted to Google site: layer 2026-09-24 (#269 Round I): digg.com/search now 302s to /tech dropping the query param (search removed, loaded:true no chrome-error) — site search unusable. Techmeme-pattern fallback: h3 extraction + digg.com domain filter on Google SERP, qdr:y. No public API.",
    },
    useCleanTitle: false,
    url: (keyword) =>
      `https://www.google.com/search?q=${encodeURIComponent("site:digg.com " + keyword)}&tbs=qdr:y&num=20&hl=en`,
    articleScript: `
      var results = [];
      document.querySelectorAll('h3').forEach(function(h3) {
        var a = h3.closest('a') || (h3.parentElement && h3.parentElement.querySelector('a'));
        if (!a || !a.href || a.href.indexOf('digg.com') === -1) return;
        var title = h3.textContent.trim();
        if (!title) return;
        results.push({ title: title, url: a.href });
      });
      return results.slice(0, 20);
    `,
  },
  {
    name: "techmeme_search",
    label: "Techmeme",
    category: "last30days",
    needsAuth: false,
    supportsKeyword: true,
    accessMethod: {
      primary: "cdp",
      notes:
        "CDP only (Google site:techmeme.com). Techmeme has no search; uses Google site: search. No public API.",
    },
    useCleanTitle: false,
    // Techmeme doesn't have search; use Google site:techmeme.com
    url: (keyword) =>
      `https://www.google.com/search?q=${encodeURIComponent("site:techmeme.com " + keyword)}`,
    // #336: 2026-09 Google SERP DOM dropped the legacy div.g/.Gx5Zad/.fP1Qef
    // blocks (0 results across 3/3 retries); h3 remains. h3-based like
    // SHARED_GOOGLE_SITE_SEARCH_SCRIPT but keeps the techmeme.com filter and
    // falls back to the SERP snippet for permalink results whose h3 is the
    // generic site name "Techmeme" — the real headline lives in the snippet,
    // and the set (9 < RELEVANCE_MIN_RESULTS=10) never reaches the relevance
    // guard, so junk titles must be handled here.
    articleScript: `
      var results = [];
      document.querySelectorAll('h3').forEach(function(h3) {
        var a = h3.closest('a') || h3.parentElement.querySelector('a');
        if (!a || !a.href || a.href.indexOf('techmeme.com') === -1) return;
        var title = h3.textContent.trim();
        var block = a.closest('div[data-ved][data-hveid]') || a.parentElement;
        var snippet = block ? block.querySelector('.VwiC3b, [data-sncf]') : null;
        if (snippet && (!title || title === 'Techmeme')) {
          title = snippet.textContent.trim().substring(0, 200);
        }
        results.push({ title: title, url: a.href });
      });
      return results.slice(0, 20);
    `,
  },
];

// ─── Directed WeChat account monitors ───
//
// Retired 2026-11-22: #320 (2026-11-09) gave 动察Beating a direct self-hosted
// RSS feed (wechat_dongchabeating_rss in WECHAT_RSS_SOURCES). The old Google
// "来自微信公众号" republish search was kept as a fallback, but it returns
// republishes and search noise rather than the account's own articles. With
// the direct feed healthy and fresh, the fallback is removed instead of being
// silently treated as a second 动察 source.
//
// If a future account has no direct RSS path, prefer a direct feed first.
// Sogou WeChat Search has aggressive anti-bot; mp.weixin.qq.com profile_ext
// requires the WeChat client; Google site:mp.weixin.qq.com indexes very few
// articles. A Google republish search is a last resort, not a source.

// ─── WeChat RSS sources ───
// Two tracks share the RSS parser and the tracked-feed role:
// - 12 public third-party wechat2rss feeds: no WeChat account, session or API.
// - 1 self-hosted we-mp-rss feed backed by a WeChat Reading session (#320).
// The self-hosted track is local-only and read-only; its operational details
// live in accessMethod.notes and docs/tools-catalog.md.
function decodeRssText(value = "") {
  return value
    .replace(/^<!\[CDATA\[/i, "")
    .replace(/\]\]>$/i, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function getRssTag(item, tag) {
  const match = item.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\/${tag}>`, "i"));
  return match ? decodeRssText(match[1]) : "";
}

function parseWechatRss(text) {
  const results = [];
  const itemRegex = /<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi;
  let match;
  while ((match = itemRegex.exec(text)) !== null) {
    const item = match[1];
    const title = getRssTag(item, "title");
    const url = getRssTag(item, "link");
    const publishedAt = getRssTag(item, "pubDate");
    // WeChat2RSS exposes a one-line <description> (often <50 chars) and the
    // article body in <content:encoded>. Taking description first made the
    // China-AI filter blind to everything below the headline: e.g. the
    // TensorOrbit item's description is "无须传统仿真器或真机，练好后直接部署"
    // while its content:encoded is >100 KB. Use the longer field and keep
    // enough text for the filter to see company/geography and AI signals.
    const description = getRssTag(item, "description");
    const content = getRssTag(item, "content:encoded");
    const body = content.length > description.length ? content : description;
    if (!title || !url) continue;
    results.push({
      title,
      url,
      snippet: body.substring(0, 2500),
      publishedAt,
    });
  }
  return results;
}

const WECHAT_RSS_TRACKING = Object.freeze({
  provider: "wechat2rss",
  access: "public-rss",
  official: false,
  stability: "third-party",
  freshnessWindowDays: 14,
});

/**
 * Wechat2RSS returns full `content:encoded` HTML for every item. Observed
 * payloads are 0.9–4.0MB, so the generic 15s fetch budget aborts mid-body for
 * the slower feeds and the source is reported as a false zero-result. Give
 * every public WeChat RSS feed a body-read budget that covers the full feed.
 */
const WECHAT_RSS_TIMEOUT_MS = 240000;

// Wechat2RSS full `content:encoded` turns a 20-item feed into 0.9–4.0 MB.
// The public instance honors `content=0` on newer deployments and ignores it
// on older ones; both shapes parse the same. The IPv4 preference and retry
// budget below are what keep this from collapsing into a false zero-result.
function wechatRssSummaryUrl(feedUrl) {
  const sep = feedUrl.includes("?") ? "&" : "?";
  return `${feedUrl}${sep}content=0`;
}

// #320: a self-hosted we-mp-rss instance backed by a WeChat Reading session.
// The tracking shape stays the shared RSS shape; the local-only nature lives in
// accessMethod.notes and docs/tools-catalog.md rather than in unread fields.
const WECHAT_SELF_HOSTED_RSS_TRACKING = Object.freeze({
  access: "public-rss",
  official: false,
  freshnessWindowDays: 14,
});

/**
 * A failed WeChat2RSS feed should not collapse into a false zero-result.
 * The account's articles are also republished on mp.weixin.qq.com and indexed
 * by Google. It is a fallback only — it does not replace the feed when the feed works.
 */
function makeWechatAccountGoogleFallback(label, query = `"${label}"`) {
  // The exact phrase alone is deliberate: `"来自微信公众号" "<label>"` is
  // stricter but returns zero for accounts whose republished pages omit the
  // byline (verified with 字节跳动技术团队). The label-only query still
  // anchors on the account name and lets the China-AI filter do the rest.
  return {
    url: () => `https://www.google.com/search?q=${encodeURIComponent(query)}&tbs=qdr:y`,
    articleScript: SHARED_GOOGLE_SITE_SEARCH_SCRIPT,
  };
}

function createWechatRssSource(name, label, feedUrl, options = {}) {
  const summaryUrl = wechatRssSummaryUrl(feedUrl);
  return {
    name,
    label,
    category: "wechat",
    locale: "zh-CN",
    supportsKeyword: false,
    needsAuth: false,
    useCleanTitle: false,
    // Issue #97: evidence-group role — fixed public feeds are tracked context,
    // never direct evidence for a claim without explicit verification.
    sourceRole: "tracked-feed-context",
    accessMethod: {
      primary: "api",
      notes:
        options.notes ??
        "Public third-party RSS. No WeChat account, login, or official API is used by this project.",
    },
    tracking: options.tracking ?? WECHAT_RSS_TRACKING,
    apiSearch: {
      url: () => summaryUrl,
      parser: parseWechatRss,
      authRequired: false,
      // Summary-mode payloads are much smaller; keep a generous body budget
      // for a cold Cloudflare edge and the occasional slow origin.
      timeoutMs: options.timeoutMs ?? WECHAT_RSS_TIMEOUT_MS,
      // A cold Cloudflare edge can stall the first body read; one retry
      // usually lands on the warm object and avoids a false zero-result.
      retriesOnTimeout: options.retriesOnTimeout ?? 1,
    },
    googleSiteFallback:
      options.googleFallback === false
        ? null
        : makeWechatAccountGoogleFallback(label, options.googleQuery),
    url: () => summaryUrl,
    articleScript: "var results = []; return results;",
  };
}

export const WECHAT_RSS_SOURCES = [
  createWechatRssSource(
    "wechat2rss_geekpark",
    "极客公园",
    "https://wechat2rss.xlab.app/feed/1a5aec98e71c707c8ca092bc2c255b9d4bac477d.xml",
    { googleQuery: '"来自微信公众号" "极客公园"' },
  ),
  createWechatRssSource(
    "wechat2rss_bytedance_tech",
    "字节跳动技术团队",
    "https://wechat2rss.xlab.app/feed/4025ea55575daf8bfd8227e68b28d9638b073267.xml",
  ),
  createWechatRssSource(
    "wechat2rss_meituan_tech",
    "美团技术团队",
    "https://wechat2rss.xlab.app/feed/eb4d04149424a874693a51c6fdda0dba8673f5e4.xml",
  ),
  createWechatRssSource(
    "wechat2rss_jiqizhixin",
    "机器之心",
    "https://wechat2rss.xlab.app/feed/51e92aad2728acdd1fda7314be32b16639353001.xml",
  ),
  createWechatRssSource(
    "wechat2rss_zhinengyuan",
    "新智元",
    "https://wechat2rss.xlab.app/feed/ede30346413ea70dbef5d485ea5cbb95cca446e7.xml",
  ),
  createWechatRssSource(
    "wechat2rss_qbitai",
    "量子位",
    "https://wechat2rss.xlab.app/feed/7131b577c61365cb47e81000738c10d872685908.xml",
  ),
  createWechatRssSource(
    "wechat2rss_ai_cv",
    "我爱计算机视觉",
    "https://wechat2rss.xlab.app/feed/b81ffcfff1107b5265cd7e39de610dc7ca72caf4.xml",
  ),
  createWechatRssSource(
    "wechat2rss_datawhale",
    "Datawhale",
    "https://wechat2rss.xlab.app/feed/4d620d988cb21cfeefd2263207221f0dc70df9ff.xml",
  ),
  createWechatRssSource(
    "wechat2rss_tencent_tech",
    "腾讯技术工程",
    "https://wechat2rss.xlab.app/feed/9685937b45fe9c7a526dbc32e4f24ba879a65b9a.xml",
  ),
  createWechatRssSource(
    "wechat2rss_xiaomi_tech",
    "小米技术",
    "https://wechat2rss.xlab.app/feed/20bc9c3251b3c4f73d3b53aa1f1ab853d05d4cbc.xml",
  ),
  createWechatRssSource(
    "wechat2rss_alicloud_dev",
    "阿里云开发者",
    "https://wechat2rss.xlab.app/feed/c74ed6db00cfbf16f2a048a165b4453f982681f0.xml",
  ),
  createWechatRssSource(
    "wechat2rss_alibaba_tech",
    "阿里技术",
    "https://wechat2rss.xlab.app/feed/6e1f9b775f7a5841ac1a94310f0478b45a02ec01.xml",
    { googleQuery: '"来自微信公众号" "阿里技术"' },
  ),
  // #320: 动察Beating is the one account with no public feed. The 12
  // wechat2rss feeds above stay the primary WeChat track; this self-hosted
  // source fills only that gap. Local-only: the endpoint is a Docker service
  // on the operator's machine, so a probe from elsewhere fails honestly
  // instead of pretending the source is dead.
  createWechatRssSource(
    "wechat_dongchabeating_rss",
    "动察Beating（自建 RSS）",
    "http://127.0.0.1:8001/feed/MP_WXS_3921736177.xml",
    {
      tracking: WECHAT_SELF_HOSTED_RSS_TRACKING,
      timeoutMs: 15000,
      retriesOnTimeout: 0,
      googleFallback: false,
      notes:
        "Self-hosted we-mp-rss feed backed by a WeChat Reading session. Local-only, read-only, no official WeChat API.",
    },
  ),
];

// ─── Telegram public channels (issue #204) ───
//
// t.me/s/<channel> web previews are public static HTML: no token, no login,
// no CDP. Each message is a `div.tgme_widget_message` with data-post,
// an ISO `<time datetime>` and (for text posts) a `tgme_widget_message_text`
// body. Media-only posts and Telegram service messages ("Channel created",
// "Channel name was changed") carry no usable text and are skipped.

export function parseTelegramChannelHtml(text) {
  const results = [];
  if (!text || typeof text !== "string") return results;

  // Split the page into per-message regions anchored on data-post, then
  // extract fields within each region (message blocks never nest).
  const postMarker = /data-post="([^"]+)"/g;
  const posts = [];
  let match;
  while ((match = postMarker.exec(text)) !== null) {
    posts.push({ id: match[1], index: match.index });
  }

  const SERVICE_MESSAGE_RE =
    /^(?:Channel (?:created|name was changed|photo updated|comments were turned off|link was removed)|Edited \d? times?)/i;

  for (let i = 0; i < posts.length; i++) {
    const blockEnd = i + 1 < posts.length ? posts[i + 1].index : text.length;
    const block = text.slice(posts[i].index, blockEnd);
    const url = `https://t.me/${posts[i].id}`;
    const timeMatch = block.match(/<time[^>]*datetime="([^"]+)"/);
    const textStart = block.search(/<div class="tgme_widget_message_text[\s"]/);
    if (textStart === -1) continue; // media-only post — no title to extract
    const body = extractTelegramDivHtml(block, textStart);
    if (!body) continue;
    const cleaned = cleanTelegramText(body);
    if (!cleaned || SERVICE_MESSAGE_RE.test(cleaned)) continue;
    const title = cleaned.length > 160 ? `${cleaned.slice(0, 157)}...` : cleaned;
    results.push({
      title,
      url,
      snippet: cleaned.substring(0, 300),
      publishedAt: timeMatch ? timeMatch[1] : undefined,
    });
  }
  return results;
}

// Extract the inner HTML of the div whose tag opens exactly at `from`,
// walking nested <div>...</div> pairs so a nested block (spoiler, collapsable
// "more" fold) can't truncate the extraction at the first closing tag.
function extractTelegramDivHtml(html, from) {
  const openEnd = html.indexOf(">", from);
  if (openEnd === -1) return "";
  let depth = 1;
  const tagRe = /<div\b[^>]*>|<\/div>/g;
  tagRe.lastIndex = openEnd + 1;
  let tag;
  while ((tag = tagRe.exec(html)) !== null) {
    depth += tag[0].startsWith("</div>") ? -1 : 1;
    if (depth === 0) return html.slice(openEnd + 1, tag.index);
  }
  return html.slice(openEnd + 1);
}

function cleanTelegramText(html) {
  return html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

const TELEGRAM_TRACKING = Object.freeze({
  provider: "t.me",
  access: "public-rss",
  official: false,
  stability: "third-party",
  freshnessWindowDays: 14,
});

function createTelegramChannelSource(name, label, channel) {
  const previewUrl = `https://t.me/s/${channel}`;
  return {
    name,
    label,
    category: "international",
    locale: "en",
    supportsKeyword: false,
    needsAuth: false,
    useCleanTitle: false,
    // Fixed public feeds are tracked context, never direct evidence for a
    // claim without explicit verification (same role as #97 WeChat RSS).
    sourceRole: "tracked-feed-context",
    accessMethod: {
      primary: "api",
      notes:
        "Public t.me/s/ web preview page. No Telegram account, bot token, or official API is used by this project.",
    },
    tracking: TELEGRAM_TRACKING,
    apiSearch: {
      url: () => previewUrl,
      parser: parseTelegramChannelHtml,
      authRequired: false,
    },
    url: () => previewUrl,
    articleScript: "var results = []; return results;",
  };
}

// Channel admission: public preview + ≥weekly updates + AI-news relevance.
// Verified 2026-09-06. Rejected during the probe (dead or squatted handles):
// artificialintelligencenews (2016-dead), ChatGPT_News, AI_Wire, ai_revolution,
// ainear, machine_learning_news, theaiintern. ai_news_hq posts media-only
// (no extractable titles); ai_daily_news is link-dump content whose latest
// post predates the freshness window. List is config-driven — add/remove
// entries freely; a candidate only needs a live preview page.
export const TELEGRAM_SOURCES = [
  createTelegramChannelSource("telegram_aipost", "AI Post (Telegram)", "aipost"),
];

// WeChat Platform API configuration (optional, for direct article list crawling)
// Requires cookie + token from mp.weixin.qq.com login session.
// See: https://github.com/mashukui/wechat_official_account_crawler
// To enable: set env vars WX_COOKIE and WX_TOKEN, then the search-sources
// script will call the WeChat API directly for each monitored account.
export const WECHAT_API_CONFIG = {
  enabled: false,
  searchApi: "https://mp.weixin.qq.com/cgi-bin/searchbiz",
  articleApi: "https://mp.weixin.qq.com/cgi-bin/appmsgpublish",
  // env vars: WX_COOKIE, WX_TOKEN
  // Flow: search account name → get fakeid
  //
  // Verified 2026-08-04:
  //   searchbiz (search account) — ✅ works, returns fakeid + nickname
  //   appmsgpublish?sub=list — ✅ works, but ONLY for own account's publish history
  //   appmsg?action=list_ex&fakeid=xxx — ❌ DISABLED by WeChat (returns "invalid args")
  //   Conclusion: cannot fetch other accounts' article lists via platform API.
  //   There is no reliable public API for another account's article list.
};

// ─── Stock API sources (image/video) ───
//
// Stock API sources for image and video search. These sources do NOT have
// an articles capability — they are used exclusively by asset-sourcer.mjs
// for media download. They are queried via capabilities.images or
// capabilities.videos.
//
// Each source has a capabilities.images or capabilities.videos object with:
//   method: "api" (API-based search)
//   requiresApiKey: boolean
//   apiKeyEnv: string | null
//   searchUrl: (keyword, key) => string
//   parseResponse: (data, keyword) => Array
//   authHeader?: string
//   authValue?: (key) => string
//   userAgent?: string

export const STOCK_MEDIA_SOURCES = [
  {
    name: "pexels",
    label: "Pexels",
    category: "stock_media",
    needsAuth: false,
    supportsKeyword: true,
    accessMethod: {
      primary: "api",
      notes: "API (api.pexels.com, requires PEXELS_API_KEY). Image search.",
    },
    useCleanTitle: false,
    articleScript: "",
    capabilities: {
      images: {
        method: "api",
        requiresApiKey: true,
        apiKeyEnv: "PEXELS_API_KEY",
        authHeader: "Authorization",
        authValue: (key) => key,
        searchUrl: (keyword, key) =>
          `https://api.pexels.com/v1/search?query=${encodeURIComponent(keyword)}&orientation=portrait&per_page=10`,
        parseResponse: (data, keyword) => {
          const photos = (data.photos || []).map((p) => ({
            title: p.alt || keyword,
            url: p.src?.original || p.src?.large,
            type: "image",
            resolution: `${p.width}x${p.height}`,
            fileSize: undefined,
            duration: undefined,
          }));
          return photos;
        },
      },
    },
  },
  {
    name: "pexels-video",
    label: "Pexels Videos",
    category: "stock_media",
    needsAuth: false,
    supportsKeyword: true,
    accessMethod: {
      primary: "api",
      notes: "API (api.pexels.com/videos, requires PEXELS_API_KEY). Video search.",
    },
    useCleanTitle: false,
    articleScript: "",
    capabilities: {
      videos: {
        method: "api",
        requiresApiKey: true,
        apiKeyEnv: "PEXELS_API_KEY",
        authHeader: "Authorization",
        authValue: (key) => key,
        searchUrl: (keyword, key) =>
          `https://api.pexels.com/videos/search?query=${encodeURIComponent(keyword)}&orientation=portrait&per_page=10`,
        parseResponse: (data, keyword) => {
          return (data.videos || []).map((v) => {
            const files = v.video_files || [];
            const best = files.sort((a, b) => (b.width || 0) - (a.width || 0))[0];
            return {
              // #547: this endpoint returns no description — only the author. A
              // synthesised title ("<author> video", or the search keyword copied
              // in) is not content evidence: it made every Pexels video look like a
              // keyword match while the raw score stayed at 28, below the 30 gate,
              // so the whole source was structurally filtered out. The author stays
              // in `author` for attribution only.
              title: "",
              url: best?.link || undefined,
              type: "video",
              resolution: best ? `${best.width}x${best.height}` : undefined,
              fileSize: undefined,
              duration: typeof v.duration === "number" ? v.duration : undefined,
              author: v.user?.name,
            };
          });
        },
      },
    },
  },
  {
    name: "unsplash",
    label: "Unsplash",
    category: "stock_media",
    needsAuth: false,
    supportsKeyword: true,
    accessMethod: {
      primary: "api",
      notes: "API (api.unsplash.com, requires UNSPLASH_ACCESS_KEY). Image search.",
    },
    useCleanTitle: false,
    articleScript: "",
    capabilities: {
      images: {
        method: "api",
        requiresApiKey: true,
        apiKeyEnv: "UNSPLASH_ACCESS_KEY",
        authHeader: "Authorization",
        authValue: (key) => `Client-ID ${key}`,
        searchUrl: (keyword, key) =>
          `https://api.unsplash.com/search/photos?query=${encodeURIComponent(keyword)}&orientation=portrait&per_page=10`,
        parseResponse: (data, keyword) => {
          return (data.results || []).map((p) => ({
            title: p.alt_description || keyword,
            url: p.urls?.full || p.urls?.regular,
            type: "image",
            resolution: `${p.width}x${p.height}`,
            fileSize: undefined,
            duration: undefined,
          }));
        },
      },
    },
  },
  {
    name: "wikimedia",
    label: "Wikimedia Commons",
    category: "stock_media",
    needsAuth: false,
    supportsKeyword: true,
    accessMethod: {
      primary: "api",
      notes: "API (commons.wikimedia.org, free, no auth). Image search.",
    },
    useCleanTitle: false,
    articleScript: "",
    capabilities: {
      images: {
        method: "api",
        requiresApiKey: false,
        apiKeyEnv: null,
        userAgent: "ChinaAINews/1.0 (contact@china-ai.news)",
        searchUrl: (keyword, key) =>
          `https://commons.wikimedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(keyword)}&srnamespace=6&format=json&srlimit=10`,
        parseResponse: (data, keyword) => {
          return (data.query?.search || []).map((item) => ({
            title: item.title,
            url: null,
            type: "image",
            resolution: undefined,
            fileSize: undefined,
            duration: undefined,
            fileTitle: item.title,
          }));
        },
      },
    },
  },
  {
    name: "coverr",
    label: "Coverr",
    category: "stock_media",
    needsAuth: false,
    supportsKeyword: true,
    accessMethod: {
      primary: "api",
      notes: "API (api.coverr.co, requires COVERR_API_KEY). Video search.",
    },
    useCleanTitle: false,
    articleScript: "",
    capabilities: {
      videos: {
        method: "api",
        requiresApiKey: true,
        apiKeyEnv: "COVERR_API_KEY",
        authHeader: "Authorization",
        authValue: (key) => `Bearer ${key}`,
        searchUrl: (keyword, key) =>
          `https://api.coverr.co/videos?query=${encodeURIComponent(keyword)}`,
        parseResponse: (data, keyword) => {
          // #312 (2026-09-20 live probe): the legacy
          // `/mp4?token=<data.params.userToken>` download URL is dead twice
          // over — `params` is now a query-string echo (not an object), and
          // Coverr migrated to Mux hosting so the old CDN path 404s even with
          // a valid token. Free renditions are public direct URLs —
          // `cdn.coverr.co/videos/{base_filename}/{360p,720p,1080p}.mp4`
          // (verified 206 on no-auth range GETs, horizontal and vertical
          // alike; `original.mp4` is is_plus-gated and 404s). Build the
          // highest free rendition directly from `base_filename`, matching
          // the pexels-video quality-first precedent — the pipeline's 20M
          // per-candidate cap (video-downloaders `exceeds-size-limit`) is the
          // oversize guard.
          const hits = data.hits || [];
          return hits.map((v) => ({
            title: v.title || keyword,
            url: `https://cdn.coverr.co/videos/${v.base_filename}/1080p.mp4`,
            type: "video",
            resolution: v.is_vertical ? "vertical" : "horizontal",
            fileSize: undefined,
            duration: undefined,
            baseFilename: v.base_filename,
          }));
        },
      },
    },
  },
  {
    name: "pixabay",
    label: "Pixabay",
    category: "stock_media",
    needsAuth: false,
    supportsKeyword: true,
    accessMethod: {
      primary: "api",
      notes: "API (pixabay.com/api, requires PIXABAY_API_KEY). Image search.",
    },
    useCleanTitle: false,
    articleScript: "",
    capabilities: {
      images: {
        method: "api",
        requiresApiKey: true,
        apiKeyEnv: "PIXABAY_API_KEY",
        searchUrl: (keyword, key) =>
          `https://pixabay.com/api/?key=${key}&q=${encodeURIComponent(keyword)}&image_type=photo&orientation=vertical&per_page=10`,
        parseResponse: (data, keyword) => {
          return (data.hits || []).map((p) => ({
            title: p.tags || keyword,
            url: p.largeImageURL || p.webformatURL,
            type: "image",
            resolution: `${p.imageWidth}x${p.imageHeight}`,
            fileSize: undefined,
            duration: undefined,
            author: p.user,
          }));
        },
      },
    },
  },
  // ─── Open search engine image sources (Issue #110: Tier 3) ───
  //
  // These sources use open search engine image search APIs.
  // Triggered only when Tier 1 (stock API) + Tier 2 (CDP news) yield
  // insufficient results. Copyright is unverified — manual review required.
  //
  // Brave Image Search API (verified 2026-08-24):
  //   GET https://api.search.brave.com/res/v1/images/search?q=...&count=20
  //   Header: X-Subscription-Token: <API_KEY>
  //   Response: { results: [{ title, properties: { url, width, height } }] }
  //
  // SearXNG Image Search (self-hosted, localhost:8888):
  //   GET http://localhost:8888/search?q=...&format=json&categories=images
  //   Response: { results: [{ title, img_src, resolution }] }
  {
    name: "brave_image",
    label: "Brave Image Search",
    category: "stock_media",
    needsAuth: false,
    supportsKeyword: true,
    accessMethod: {
      primary: "api",
      notes:
        "API (api.search.brave.com/images, requires BRAVE_SEARCH_API_KEY). Open web image search. Copyright unverified.",
    },
    useCleanTitle: false,
    articleScript: "",
    capabilities: {
      images: {
        method: "api",
        requiresApiKey: true,
        apiKeyEnv: "BRAVE_SEARCH_API_KEY",
        authHeader: "X-Subscription-Token",
        authValue: (key) => key,
        searchUrl: (keyword, key, { count = 20 } = {}) =>
          `https://api.search.brave.com/res/v1/images/search?q=${encodeURIComponent(keyword)}&count=${count}&safesearch=strict`,
        parseResponse: (data, keyword) => {
          const results = data?.results || [];
          return results
            .filter((r) => r?.properties?.url)
            .map((r) => ({
              title: r.title || keyword,
              url: r.properties.url,
              type: "image",
              resolution:
                r.properties.width && r.properties.height
                  ? `${r.properties.width}x${r.properties.height}`
                  : undefined,
              fileSize: undefined,
              duration: undefined,
            }));
        },
      },
    },
  },
  {
    name: "searxng_image",
    label: "SearXNG Image Search",
    category: "stock_media",
    needsAuth: false,
    supportsKeyword: true,
    accessMethod: {
      primary: "api",
      notes:
        "Self-hosted SearXNG metasearch (localhost:8888). No auth needed. Copyright unverified.",
    },
    useCleanTitle: false,
    articleScript: "",
    capabilities: {
      images: {
        method: "api",
        requiresApiKey: false,
        apiKeyEnv: null,
        searchUrl: (keyword, key, { baseUrl = "http://localhost:8888" } = {}) =>
          `${baseUrl}/search?q=${encodeURIComponent(keyword)}&format=json&categories=images`,
        parseResponse: (data, keyword) => {
          const results = data?.results || [];
          return results
            .filter((r) => r?.img_src)
            .map((r) => ({
              title: r.title || keyword,
              url: r.img_src,
              type: "image",
              resolution: r.resolution || undefined,
              fileSize: undefined,
              duration: undefined,
            }));
        },
      },
    },
  },
];

// ─── CDP image extraction capabilities ───
//
// Capabilities config for sources that also have image extraction via CDP.
// These are merged into the source definitions below via enrichWithCapabilities.
// Each config has: method:"cdp", url(keyword), imageScript, imageFallbackScript

// Generic CDP video extraction shared by Chinese news CDP sources (#183):
// self-hosted <video> sources + B站/YouTube iframe embeds. Player iframes are
// converted to watch URLs here too (defense-in-depth) — normalizeCdpVideoCandidates
// on the Node side handles any embed forms this script misses.
//
// #314 (2026-10-28): the 8 news sources that used to declare this script were
// removed — a live per-site check (keyword 人工智能; 26 article pages across the
// 6 sites that returned search results) found 0 <video>/iframe players, and a
// broader probe of 12 of those pages found 0 players among all iframes too.
// jiqizhixin/zhidx returned 0 search results, so their declarations are removed
// as unverified rather than proven empty. The script still backs baidu_search's
// verified vsearch vertical.
const CDP_VIDEO_SCRIPT = `
  var results = [];
  document.querySelectorAll('video').forEach(function(v) {
    var src = v.src || (v.querySelector('source') && v.querySelector('source').src) || '';
    if (src && src.indexOf('http') === 0 && src.indexOf('data:') !== 0) {
      results.push({ title: (v.getAttribute('title') || v.textContent || '').trim().substring(0, 200), url: src, type: 'video' });
    }
  });
  document.querySelectorAll('iframe[src]').forEach(function(f) {
    var s = f.src || '';
    if (s.indexOf('player.bilibili.com') >= 0) {
      var m = s.match(/bvid=([\\w]+)/);
      if (m) results.push({ title: '', url: 'https://www.bilibili.com/video/' + m[1], type: 'video' });
    } else if (s.indexOf('youtube.com/embed/') >= 0 || s.indexOf('youtube-nocookie.com/embed/') >= 0) {
      var m2 = s.match(/embed\\/([\\w-]+)/);
      if (m2) results.push({ title: '', url: 'https://www.youtube.com/watch?v=' + m2[1], type: 'video' });
    }
  });
  return results;
`;

// ─── CDP video-only discovery (no image channel) ───
//
// #314: a separate channel from CDP_MEDIA_CAPABILITIES, because any entry in
// that map also declares `capabilities.images` unconditionally. Douyin has a
// verified video search page but no verified image discovery, so declaring it
// there would over-claim images. Declaration rule (ticket #314, user decision
// 2026-09-19): a source appears here only after an end-to-end live check —
// search yields real post links AND the download path produces a playable file.
const CDP_VIDEO_CAPABILITIES = {
  douyin: {
    method: "cdp",
    url: (keyword) => `https://www.douyin.com/search/${encodeURIComponent(keyword)}?type=video`,
    videoScript: DOUYIN_SEARCH_SCRIPT,
    needsAuth: true,
    loginCheckScript: DOUYIN_LOGIN_CHECK_SCRIPT,
    // Verified 2026-10-28: 20 real /video/ results for 人工智能 in the automation
    // profile; desktop page tracks + ffmpeg mux produce a playable mp4.
  },
  xhs: {
    method: "cdp",
    url: XHS_SEARCH_URL,
    videoScript: XHS_VIDEO_SEARCH_SCRIPT,
    needsAuth: true,
    loginCheckScript: XHS_LOGIN_CHECK_SCRIPT,
    // Candidate URLs carry short-lived xsec_token values; a cached search
    // result replayed hours later is a dead link for every note.
    cacheable: false,
    // Verified 2026-10-28: 13-14 video notes of 27 cards for 人工智能 across
    // runs (14/27 on the first), token-bearing cover links, signed mp4 via
    // resource timing, 8s H.264 clip downloaded.
  },
};

const CDP_MEDIA_CAPABILITIES = {
  // baidu_news CDP media capability removed with the source (2026-09-07,
  // #140 P5 — docs/research/zh-source-recovery-research-2026-09.md).
  // #249: baidu_search zh-CN backup media sources. The 2026-09 image
  // waterfall (verified via CDP 2026-09-11) renders each tile with a
  // data-show-ext attribute holding JSON: url (CDN thumbnail), objurl
  // (original), title, fromurl, isAd. Videos live on the tn=vsearch web
  // vertical with inline <video> players (direct mp4 on bdstatic.com) —
  // the shared CDP_VIDEO_SCRIPT extracts those plus any B站/YouTube embeds.
  baidu_search: {
    method: "cdp",
    videoScript: CDP_VIDEO_SCRIPT,
    url: (keyword) =>
      `https://image.baidu.com/search/index?tn=result&word=${encodeURIComponent(keyword)}`,
    // #249: video vertical has a dedicated URL — enrichWithCapabilities
    // prefers videoUrl over url for capabilities.videos.
    videoUrl: (keyword) => `https://www.baidu.com/s?wd=${encodeURIComponent(keyword)}&tn=vsearch`,
    imageScript: `
      var results = [];
      document.querySelectorAll('[data-show-ext]').forEach(function(el) {
        var d;
        try { d = JSON.parse(el.getAttribute('data-show-ext')); } catch (e) { return; }
        if (!d || d.isAd) return;
        var title = d.title || '';
        var sourceUrl = (typeof d.fromurl === 'string' && d.fromurl.indexOf('http') === 0) ? d.fromurl : undefined;
        var url = (typeof d.objurl === 'string' && d.objurl.indexOf('http') === 0) ? d.objurl : d.url;
        if (!url || typeof url !== 'string' || url.indexOf('http') !== 0) {
          // Tile without a usable image URL: keep the provenance as a text
          // candidate so the source still contributes context (#249).
          if (title && sourceUrl) {
            results.push({ title: title, url: sourceUrl, type: 'text', sourceUrl: sourceUrl, snippet: title.substring(0, 200) });
          }
          return;
        }
        results.push({ title: title, url: url, type: 'image', sourceUrl: sourceUrl, snippet: title.substring(0, 200) });
      });
      return results;
    `,
    imageFallbackScript: `
      var results = [];
      document.querySelectorAll('img[src]').forEach(function(img) {
        if ((img.naturalWidth > 200 || img.width > 200) && img.src.indexOf('data:') !== 0) {
          results.push({ title: img.alt || '', url: img.src, type: 'image' });
        }
      });
      return results;
    `,
  },
  qbitai: {
    method: "cdp",
    url: () => "https://www.qbitai.com/",
    imageScript: `
      var results = [];
      document.querySelectorAll('a[href*="qbitai.com"]').forEach(function(a) {
        var text = a.textContent.trim();
        if (text.length < 10 || text.length > 200) return;
        var img = a.querySelector('img[src]') || a.parentElement.querySelector('img[src]');
        if (img && !img.src.startsWith('data:') && (img.naturalWidth > 200 || img.width > 200)) {
          results.push({ title: text, url: img.src, type: 'image', sourceUrl: a.href, snippet: text.substring(0, 200) });
        } else {
          results.push({ title: text, url: a.href, type: 'text', sourceUrl: a.href, snippet: text.substring(0, 200) });
        }
      });
      return results;
    `,
    imageFallbackScript: `
      var results = [];
      document.querySelectorAll('img[src]').forEach(function(img) {
        if ((img.naturalWidth > 200 || img.width > 200) && !img.src.startsWith('data:')) {
          results.push({ title: img.alt || '', url: img.src, type: 'image' });
        }
      });
      return results;
    `,
  },
  ithome: {
    method: "cdp",
    url: (keyword) => `https://www.ithome.com/search?word=${encodeURIComponent(keyword)}`,
    imageScript: `
      var items = document.querySelectorAll('.list .item, .news-list .item, article, .search-result .item');
      var results = [];
      items.forEach(function(el) {
        var link = el.querySelector('a[href]');
        var img = el.querySelector('img[src]');
        var title = (el.querySelector('.title, h3, h2')?.textContent || link?.textContent || '').trim();
        var snippet = el.querySelector('.desc, .summary, .abstract, .excerpt, p:not(.title)');
        var snippetText = snippet ? snippet.textContent.trim().substring(0, 200) : '';
        if (link && img) {
          results.push({ title: title, url: img.src, type: 'image', sourceUrl: link.href, snippet: snippetText });
        } else if (link && title) {
          results.push({ title: title, url: link.href, type: 'text', sourceUrl: link.href, snippet: snippetText });
        }
      });
      return results;
    `,
    imageFallbackScript: `
      var imgs = document.querySelectorAll('img[src]');
      var results = [];
      imgs.forEach(function(img) {
        if (img.naturalWidth > 200 || img.width > 200) {
          results.push({ title: img.alt || '', url: img.src, type: 'image' });
        }
      });
      return results;
    `,
  },
  jiqizhixin: {
    method: "cdp",
    url: (keyword) => `https://www.jiqizhixin.com/search?keywords=${encodeURIComponent(keyword)}`,
    imageScript: `
      var items = document.querySelectorAll('.article-list__item, .post-item, article, .list-item');
      var results = [];
      items.forEach(function(el) {
        var link = el.querySelector('a[href]');
        var img = el.querySelector('img[src]');
        var title = (el.querySelector('.article__title, h2, h3, .title')?.textContent || link?.textContent || '').trim();
        var snippet = el.querySelector('.desc, .summary, .abstract, .excerpt, p:not(.title)');
        var snippetText = snippet ? snippet.textContent.trim().substring(0, 200) : '';
        if (link && img) {
          results.push({ title: title, url: img.src, type: 'image', sourceUrl: link.href, snippet: snippetText });
        } else if (link && title) {
          results.push({ title: title, url: link.href, type: 'text', sourceUrl: link.href, snippet: snippetText });
        }
      });
      return results;
    `,
    imageFallbackScript: `
      var imgs = document.querySelectorAll('img[src]');
      var results = [];
      imgs.forEach(function(img) {
        if (img.naturalWidth > 200 || img.width > 200) {
          results.push({ title: img.alt || '', url: img.src, type: 'image' });
        }
      });
      return results;
    `,
  },
  // #89 P4 整合 (#140): google_search now serves the news vertical URL, so the
  // former google_news image capability moved here (same news-vertical DOM).
  google_search: {
    method: "cdp",
    url: (keyword) =>
      `https://www.google.com/search?q=${encodeURIComponent(keyword)}&tbm=nws&tbs=qdr:w`,
    imageScript: `
      var results = [];
      // 2026-09 Google news vertical DOM (#140 P5): heading = div[role="heading"].
      document.querySelectorAll('div[data-ved][data-hveid]').forEach(function(el) {
        var heading = el.querySelector('div[role="heading"]');
        var link = el.querySelector('a[href]');
        if (!heading || !link || link.href.indexOf('google.') !== -1) return;
        for (var i = 0; i < results.length; i++) { if (results[i].sourceUrl === link.href) return; }
        var titleText = heading.textContent.trim();
        var img = el.querySelector('img[src]');
        // Thumbnails are base64 data URIs now — only http images are downloadable
        if (img && img.src && img.src.indexOf('http') === 0) {
          results.push({ title: titleText, url: img.src, type: 'image', sourceUrl: link.href, snippet: '' });
        } else {
          results.push({ title: titleText, url: link.href, type: 'text', sourceUrl: link.href, snippet: '' });
        }
      });
      return results;
    `,
    imageFallbackScript: `
      var imgs = document.querySelectorAll('img[src]');
      var results = [];
      imgs.forEach(function(img) {
        if (img.naturalWidth > 200 || img.width > 200) {
          if (!img.src.includes('gstatic') && !img.src.includes('google')) {
            results.push({ title: img.alt || '', url: img.src, type: 'image' });
          }
        }
      });
      return results;
    `,
  },
  // #636 (2026-10-15): bing_news deliberately has NO entry here. Its news
  // cards can only yield Bing CDN thumbnails (468×264) or base64 `data:`
  // placeholders — never a publisher original — so both media channels are
  // declared off rather than feeding the download chain URLs that can never
  // succeed (the 2026-10-13 run: 400 candidates, 56 `invalid-url` failures).
  // The source definition carries the probe evidence in its accessMethod
  // comment; re-adding an entry requires a real original-image path.
  xinhua: {
    method: "cdp",
    url: (keyword) => `https://www.news.cn/search/news.htm?keyword=${encodeURIComponent(keyword)}`,
    imageScript: `
      var items = document.querySelectorAll('.search-result .item, .news-list .item, article');
      var results = [];
      items.forEach(function(el) {
        var link = el.querySelector('a[href]');
        var img = el.querySelector('img[src]');
        var title = (el.querySelector('h3, h2, .title')?.textContent || link?.textContent || '').trim();
        var snippet = el.querySelector('.desc, .summary, .abstract, .excerpt, p:not(.title)');
        var snippetText = snippet ? snippet.textContent.trim().substring(0, 200) : '';
        if (link && img) {
          results.push({ title: title, url: img.src, type: 'image', sourceUrl: link.href, snippet: snippetText });
        } else if (link && title) {
          results.push({ title: title, url: link.href, type: 'text', sourceUrl: link.href, snippet: snippetText });
        }
      });
      return results;
    `,
    imageFallbackScript: `
      var imgs = document.querySelectorAll('img[src]');
      var results = [];
      imgs.forEach(function(img) {
        if (img.naturalWidth > 200 || img.width > 200) {
          results.push({ title: img.alt || '', url: img.src, type: 'image' });
        }
      });
      return results;
    `,
  },
  thepaper: {
    method: "cdp",
    url: (keyword) => `https://www.thepaper.cn/searchResult?keyword=${encodeURIComponent(keyword)}`,
    imageScript: `
      var items = document.querySelectorAll('.search-result .item, .news-list .item, article');
      var results = [];
      items.forEach(function(el) {
        var link = el.querySelector('a[href]');
        var img = el.querySelector('img[src]');
        var title = (el.querySelector('h3, h2, .title')?.textContent || link?.textContent || '').trim();
        var snippet = el.querySelector('.desc, .summary, .abstract, .excerpt, p:not(.title)');
        var snippetText = snippet ? snippet.textContent.trim().substring(0, 200) : '';
        if (link && img) {
          results.push({ title: title, url: img.src, type: 'image', sourceUrl: link.href, snippet: snippetText });
        } else if (link && title) {
          results.push({ title: title, url: link.href, type: 'text', sourceUrl: link.href, snippet: snippetText });
        }
      });
      return results;
    `,
    imageFallbackScript: `
      var imgs = document.querySelectorAll('img[src]');
      var results = [];
      imgs.forEach(function(img) {
        if (img.naturalWidth > 200 || img.width > 200) {
          results.push({ title: img.alt || '', url: img.src, type: 'image' });
        }
      });
      return results;
    `,
  },
  leiphone: {
    method: "cdp",
    url: (keyword) => `https://www.leiphone.com/search?s=${encodeURIComponent(keyword)}`,
    imageScript: `
      var items = document.querySelectorAll('.article-list .item, .post-item, article, .search-result .item');
      var results = [];
      items.forEach(function(el) {
        var link = el.querySelector('a[href]');
        var img = el.querySelector('img[src]');
        var title = (el.querySelector('h2, h3, .title')?.textContent || link?.textContent || '').trim();
        var snippet = el.querySelector('.desc, .summary, .abstract, .excerpt, p:not(.title)');
        var snippetText = snippet ? snippet.textContent.trim().substring(0, 200) : '';
        if (link && img) {
          results.push({ title: title, url: img.src, type: 'image', sourceUrl: link.href, snippet: snippetText });
        } else if (link && title) {
          results.push({ title: title, url: link.href, type: 'text', sourceUrl: link.href, snippet: snippetText });
        }
      });
      return results;
    `,
    imageFallbackScript: `
      var imgs = document.querySelectorAll('img[src]');
      var results = [];
      imgs.forEach(function(img) {
        if (img.naturalWidth > 200 || img.width > 200) {
          results.push({ title: img.alt || '', url: img.src, type: 'image' });
        }
      });
      return results;
    `,
  },
  // xinzhiyuan CDP media capability removed with the source (2026-09-07,
  // #140 P5 — docs/research/zh-source-recovery-research-2026-09.md).
  zhidx: {
    method: "cdp",
    url: (keyword) => `https://zhidx.com/?s=${encodeURIComponent(keyword)}`,
    imageScript: `
      var items = document.querySelectorAll('.post-item, article, .list-item, .search-result .item');
      var results = [];
      items.forEach(function(el) {
        var link = el.querySelector('a[href]');
        var img = el.querySelector('img[src]');
        var title = (el.querySelector('h2, h3, .title')?.textContent || link?.textContent || '').trim();
        var snippet = el.querySelector('.desc, .summary, .abstract, .excerpt, p:not(.title)');
        var snippetText = snippet ? snippet.textContent.trim().substring(0, 200) : '';
        if (link && img) {
          results.push({ title: title, url: img.src, type: 'image', sourceUrl: link.href, snippet: snippetText });
        } else if (link && title) {
          results.push({ title: title, url: link.href, type: 'text', sourceUrl: link.href, snippet: snippetText });
        }
      });
      return results;
    `,
    imageFallbackScript: `
      var imgs = document.querySelectorAll('img[src]');
      var results = [];
      imgs.forEach(function(img) {
        if (img.naturalWidth > 200 || img.width > 200) {
          results.push({ title: img.alt || '', url: img.src, type: 'image' });
        }
      });
      return results;
    `,
  },
};

// ─── yt-dlp video capabilities ───
//
// Capabilities config for sources that also have video extraction via yt-dlp.
// These are merged into the source definitions below via enrichWithCapabilities.

const YTDLP_VIDEO_CAPABILITIES = {
  bilibili: {
    method: "ytdlp",
    platform: "bilibili",
  },
  // T2: douyin, xhs, weibo_hot removed — yt-dlp does not support these platforms.
  // searchYtdlp() would silently fall through to YouTube search, producing wrong-attribution results.
  // These platforms still have capabilities.articles for trend discovery.
  // Alternative downloaders (RedNote-MCP, weibo-downloader, Douyin_TikTok_Download_API) are tracked separately.
  youtube_search: {
    method: "ytdlp",
    platform: "youtube",
  },
};

// T2: Set of platforms that searchYtdlp() actually supports.
// Any platform not in this set returns [] immediately.
// Consumed by asset-sourcer.searchYtdlp() — the single gate since #325.
export const SUPPORTED_YTDLP_PLATFORMS = new Set(["bilibili", "youtube"]);

// ─── SOURCE_ATTRIBUTIONS ───
//
// Attribution data per source. Used to generate credits for TikTok description.
// Moved from asset-sourcer.mjs to source-registry.mjs so both consumers
// (trend discovery and asset sourcer) share the same source of truth.

export const SOURCE_ATTRIBUTIONS = {
  // Chart assets (#1353 follow-up): the PNG carries a baked-in CHART-IMG.COM
  // watermark on the free tier — that IS the attribution; the credit line
  // names the data provider too. Free-tier quotes are Delayed (~15min) — the
  // text says so so a stale price on screen is not read as live data.
  "chart-img": {
    text: (a) =>
      `Chart via CHART-IMG (TradingView data)${a?.chart?.delayed ? ", delayed quote" : ""}`,
    license: "CHART-IMG Basic License (watermark)",
    logoRequired: false,
  },
  pexels: {
    text: (a) => `Photo by ${a.author || "Unknown"} from Pexels`,
    license: "Pexels License",
    logoRequired: false,
  },
  "pexels-video": {
    text: (a) => `Video by ${a.author || "Unknown"} from Pexels`,
    license: "Pexels License",
    logoRequired: false,
  },
  unsplash: {
    text: (a) => `Photo by ${a.author || "Unknown"} on Unsplash`,
    license: "Unsplash License",
    logoRequired: false,
  },
  pixabay: {
    text: () => `Source: Pixabay (https://pixabay.com)`,
    license: "Pixabay Content License",
    logoRequired: true,
  },
  wikimedia: {
    text: (a) => `${a.author || "Unknown"} via Wikimedia Commons (${a.license || "CC-BY-SA 4.0"})`,
    license: "CC-BY-SA 4.0",
    logoRequired: false,
    dynamicAttribution: true,
  },
  coverr: {
    text: () => `Video from Coverr (https://coverr.co)`,
    license: "Coverr License",
    logoRequired: false,
  },
  // R3: Key matches yt-dlp source name (youtube_search, not youtube)
  youtube_search: {
    text: (a) => `Contains footage from ${a.author || a.title || "Unknown"} (YouTube)`,
    license: "Fair use",
    logoRequired: false,
  },
  bilibili: {
    text: (a) => `Contains footage from ${a.author || "Unknown"} (B站)`,
    license: "Fair use",
    logoRequired: false,
  },
  douyin: {
    text: (a) => `Contains footage from ${a.author || "Unknown"} (抖音)`,
    license: "Fair use",
    logoRequired: false,
  },
  // R3: Keys match yt-dlp source names in capabilities.videos (xhs, weibo_hot)
  xhs: {
    text: (a) => `Contains footage from ${a.author || "Unknown"} (小红书)`,
    license: "Fair use",
    logoRequired: false,
  },
  weibo_hot: {
    text: (a) => `Contains footage from ${a.author || "Unknown"} (微博)`,
    license: "Fair use",
    logoRequired: false,
  },
  weibo_search: {
    text: (a) => `Contains footage from ${a.author || "Unknown"} (微博)`,
    license: "Fair use",
    logoRequired: false,
  },
  ithome: {
    text: () => `图片来源: IT之家 (ithome.com)`,
    license: "News copyright",
    logoRequired: false,
  },
  jiqizhixin: {
    text: () => `图片来源: 机器之心 (jiqizhixin.com)`,
    license: "News copyright",
    logoRequired: false,
  },
  xinhua: {
    text: () => `图片来源: 新华网 (news.cn)`,
    license: "News copyright",
    logoRequired: false,
  },
  thepaper: {
    text: () => `图片来源: 澎湃新闻 (thepaper.cn)`,
    license: "News copyright",
    logoRequired: false,
  },
  leiphone: {
    text: () => `图片来源: 雷锋网 (leiphone.com)`,
    license: "News copyright",
    logoRequired: false,
  },
  zhidx: {
    text: () => `图片来源: 智东西 (zhidx.com)`,
    license: "News copyright",
    logoRequired: false,
  },
  searxng_search: {
    text: (a) => `Source: ${a.sourceUrl || "SearXNG"} (via SearXNG metasearch)`,
    license: "Varies",
    logoRequired: false,
  },
  bing_news: {
    text: (a) => `Image source: ${a.sourceUrl || "Bing News"}`,
    license: "Varies",
    logoRequired: false,
  },
  // ─── WeChat RSS sources (微信公众号 RSS 转载) ───
  wechat2rss_geekpark: {
    text: () => `文章来源: 极客公园 (微信公众号)`,
    license: "News copyright",
    logoRequired: false,
  },
  wechat2rss_bytedance_tech: {
    text: () => `文章来源: 字节跳动技术团队 (微信公众号)`,
    license: "News copyright",
    logoRequired: false,
  },
  wechat2rss_meituan_tech: {
    text: () => `文章来源: 美团技术团队 (微信公众号)`,
    license: "News copyright",
    logoRequired: false,
  },
  wechat2rss_jiqizhixin: {
    text: () => `文章来源: 机器之心 (微信公众号)`,
    license: "News copyright",
    logoRequired: false,
  },
  wechat2rss_zhinengyuan: {
    text: () => `文章来源: 新智元 (微信公众号)`,
    license: "News copyright",
    logoRequired: false,
  },
  wechat2rss_qbitai: {
    text: () => `文章来源: 量子位 (微信公众号)`,
    license: "News copyright",
    logoRequired: false,
  },
  wechat2rss_ai_cv: {
    text: () => `文章来源: 我爱计算机视觉 (微信公众号)`,
    license: "News copyright",
    logoRequired: false,
  },
  wechat2rss_datawhale: {
    text: () => `文章来源: Datawhale (微信公众号)`,
    license: "News copyright",
    logoRequired: false,
  },
  wechat2rss_tencent_tech: {
    text: () => `文章来源: 腾讯技术工程 (微信公众号)`,
    license: "News copyright",
    logoRequired: false,
  },
  wechat2rss_xiaomi_tech: {
    text: () => `文章来源: 小米技术 (微信公众号)`,
    license: "News copyright",
    logoRequired: false,
  },
  wechat2rss_alicloud_dev: {
    text: () => `文章来源: 阿里云开发者 (微信公众号)`,
    license: "News copyright",
    logoRequired: false,
  },
  wechat2rss_alibaba_tech: {
    text: () => `文章来源: 阿里技术 (微信公众号)`,
    license: "News copyright",
    logoRequired: false,
  },
  // ─── Additional trend discovery / search sources ───
  qbitai: {
    text: (a) => `文章来源: 量子位 (qbitai.com)`,
    license: "News copyright",
    logoRequired: false,
  },
  "36kr": {
    text: (a) => `文章来源: 36氪 (36kr.com)`,
    license: "News copyright",
    logoRequired: false,
  },
  techcrunch: {
    text: (a) => `Article source: TechCrunch (techcrunch.com)`,
    license: "News copyright",
    logoRequired: false,
  },
  bloomberg: {
    text: (a) => `Article source: Bloomberg (bloomberg.com)`,
    license: "News copyright",
    logoRequired: false,
  },
  guancha: {
    text: (a) => `文章来源: 观察者网 (guancha.cn)`,
    license: "News copyright",
    logoRequired: false,
  },
  sogou_weixin: {
    text: (a) => `文章来源: 搜狗微信 (weixin.sogou.com)`,
    license: "News copyright",
    logoRequired: false,
  },
  tiktok_creator: {
    text: (a) => `Content source: TikTok Creator (via ScrapeCreators API)`,
    license: "Platform ToS",
    logoRequired: false,
  },
  zhihu: {
    text: (a) => `文章来源: 知乎 (zhihu.com)`,
    license: "News copyright",
    logoRequired: false,
  },
  x_search: {
    text: (a) => `Post source: X/Twitter (x.com)`,
    license: "Platform ToS",
    logoRequired: false,
  },
  arxiv_search: {
    text: (a) => `Paper source: arXiv (arxiv.org)`,
    license: "arXiv License",
    logoRequired: false,
  },
  github_search: {
    text: (a) => `Code source: GitHub (github.com)`,
    license: "Open source",
    logoRequired: false,
  },
  threads_search: {
    text: (a) => `Post source: Threads (threads.net)`,
    license: "Platform ToS",
    logoRequired: false,
  },
  datacube_ai: {
    text: (a) => `Data source: DataCube AI (datacube.ai)`,
    license: "Varies",
    logoRequired: false,
  },
  gnews: {
    text: (a) => `Article source: GNews (gnews.io)`,
    license: "Varies",
    logoRequired: false,
  },
  core_search: {
    text: (a) => `Paper source: CORE (core.ac.uk)`,
    license: "Open access",
    logoRequired: false,
  },
  openalex_search: {
    text: (a) => `Paper source: OpenAlex (openalex.org)`,
    license: "Open access",
    logoRequired: false,
  },
  google_search: {
    text: (a) => `Search source: Google Search (google.com)`,
    license: "Varies",
    logoRequired: false,
  },
  baidu_search: {
    text: (a) => `媒体来源: 百度搜索 (baidu.com)`,
    license: "Varies",
    logoRequired: false,
  },
  mcp_grok_search: {
    text: (a) => `Search source: Grok (via MCP)`,
    license: "Varies",
    logoRequired: false,
  },
  currents: {
    text: (a) => `Article source: Currents API (currentsapi.services)`,
    license: "Varies",
    logoRequired: false,
  },
  noozra_search: {
    text: (a) => `Search source: Noozra (noozra.com)`,
    license: "Varies",
    logoRequired: false,
  },
  reddit_search: {
    text: (a) => `Post source: Reddit (reddit.com)`,
    license: "Platform ToS",
    logoRequired: false,
  },
  telegram_aipost: {
    text: (a) => `Channel post: AI Post (t.me/aipost)`,
    license: "Public web preview",
    logoRequired: false,
  },
  hackernews_search: {
    text: (a) => `Post source: Hacker News (news.ycombinator.com)`,
    license: "Public domain",
    logoRequired: false,
  },
  polymarket_search: {
    text: (a) => `Data source: Polymarket (polymarket.com)`,
    license: "Varies",
    logoRequired: false,
  },
  digg_search: {
    text: (a) => `Article source: Digg (digg.com)`,
    license: "Varies",
    logoRequired: false,
  },
  techmeme_search: {
    text: (a) => `Article source: Techmeme (techmeme.com)`,
    license: "News copyright",
    logoRequired: false,
  },
  wechat_dongchabeating: {
    text: () => `文章来源: 动察Beating (微信公众号)`,
    license: "News copyright",
    logoRequired: false,
  },
  wechat_dongchabeating_rss: {
    text: () => `文章来源: 动察Beating (微信公众号)`,
    license: "News copyright",
    logoRequired: false,
  },
  // ─── Open search engine sources (Issue #110: Tier 3) ───
  brave_image: {
    text: () => `Image source: Brave Search (copyright unverified)`,
    license: "Copyright unverified — manual review required",
    logoRequired: false,
    attributionRequired: true,
  },
  searxng_image: {
    text: () => `Image source: SearXNG (copyright unverified)`,
    license: "Copyright unverified — manual review required",
    logoRequired: false,
    attributionRequired: true,
  },
};

// ─── Capabilities enrichment ───
//
// Automatically adds a `capabilities` object to each source based on its
// existing fields. Sources that have articleScript get capabilities.articles.
// Sources that are in CDP_MEDIA_CAPABILITIES get capabilities.images.
// Sources that are in YTDLP_VIDEO_CAPABILITIES get capabilities.videos.
//
// Stock API sources already have explicit capabilities and are not processed.
//
// Issue #67: capabilities.articles is the complete source of truth.
// All article-consumption fields (method, apiSearch, credentials, fallbacks)
// are direct-referenced into the capability. Top-level fields remain as
// legacy compat — mutations reflect in both because they share references.

// Hard-coded apiKeyEnv mapping for sources that require an API key.
// Other API sources have authRequired=false and get apiKeyEnv=null.
const API_KEY_ENV_MAP = {
  tiktok_creator: "SCRAPECREATORS_API_KEY",
  gnews: "GNEWS_API_KEY",
  currents: "CURRENTS_API_KEY",
  noozra_search: "NOOZRA_API_KEY",
};

// ─── #88 Part 2: Universal Google site: fallback auto-generation ───
/**
 * Sources excluded from auto-generated Google site: fallback.
 */
export const AUTOGEN_EXCLUDED_SOURCES = new Set([
  // Search engines — they ARE search, no "own domain" to site:
  "google_search",
  "bing_news",
  "baidu_search",
  "digg_search",
  "techmeme_search",
  "polymarket_search",
  // Image/asset libraries — Google site: doesn't return images
  "pexels",
  "pexels-video",
  "unsplash",
  "wikimedia",
  "coverr",
  "pixabay",
  // RSS feed — no web search needed
  "datacube_ai",
  // Hot search page, no keyword search need
  "weibo_hot",
  // #309 (2026-09-19): no Google index — site:threads.net would be a dead
  // fallback layer (douyin precedent #77). Chain ends at CDP per user verdict.
  "threads_search",
]);

/**
 * Check if a source should get auto-generated googleSiteFallback.
 *
 * Returns true if the source:
 * - Has articleScript (i.e., has capabilities.articles)
 * - Does NOT have explicit googleSiteFallback
 * - Does NOT have apiSearch (API sources don't need Google site: fallback)
 * - Does NOT have apiFallback (direct Bigsong API fallback, #90 — same rationale)
 * - Does NOT have mcpFallback (MCP is more precise than Google site:)
 * - Is NOT in the exclusion list (search engines, image libraries, etc.)
 *
 * @param {Object} source - Source definition from registry
 * @returns {boolean}
 */
export function shouldAutoGenGoogleSiteFallback(source) {
  // Guard against null/undefined source
  if (!source) return false;
  // Must have articleScript (capabilities.articles is built from it)
  if (!source.articleScript) return false;
  // Skip if explicit googleSiteFallback exists (override path)
  if (source.googleSiteFallback) return false;
  // Skip API sources — if API fails, site is down, Google won't help
  if (source.apiSearch) return false;
  // Skip direct-API fallback sources — same rationale as apiSearch (#90)
  if (source.apiFallback) return false;
  // Skip MCP sources — MCP is more precise than Google site:
  if (source.mcpFallback) return false;
  // Skip excluded sources (search engines, image libraries, special cases)
  if (AUTOGEN_EXCLUDED_SOURCES.has(source.name)) return false;
  return true;
}

/**
 * Auto-generate a googleSiteFallback config from a source's URL domain.
 *
 * Extracts the hostname from source.url(keyword) and builds a Google
 * `site:domain.com keyword` search URL with the shared h3 extractor script.
 *
 * @param {Object} source - Source definition from registry
 * @returns {Object|null} googleSiteFallback config, or null if URL unparseable
 */
export function autoGenerateGoogleSiteFallback(source) {
  let domain;
  try {
    const testKeyword = "test";
    const url = typeof source.url === "function" ? source.url(testKeyword) : source.url;
    if (!url || typeof url !== "string") return null;
    domain = new URL(url).hostname;
  } catch {
    return null;
  }
  return {
    url: (keyword) =>
      `https://www.google.com/search?q=${encodeURIComponent("site:" + domain + " " + keyword)}`,
    articleScript: SHARED_GOOGLE_SITE_SEARCH_SCRIPT,
    _autoGenerated: true,
  };
}

/**
 * #358: shared SearXNG JSON → article mapping.
 *
 * `hostFilter` exists because `site:` is advisory, not a contract: the instance
 * aggregates many engines and several drop the operator outright. Measured
 * 2026-10-26 for `site:reddit.com`: 136 rows, only 37 on reddit.com — google and
 * brave were refusing the instance at the same time. A fallback that trusted
 * the query text would have handed back futurism.com / github.com as "Reddit".
 *
 * `pathPattern` narrows to the object shape the source's contract promises
 * (reddit_search returns posts, not subreddit listings or user pages).
 *
 * @param {string} text - SearXNG JSON body
 * @param {{hostFilter?: string|null, pathPattern?: RegExp|null, limit?: number}} [opts]
 * @returns {Array<{title: string, url: string, snippet: string, publishedAt: string}>}
 */
function parseSearxngResults(text, { hostFilter = null, pathPattern = null, limit = 20 } = {}) {
  const data = JSON.parse(text);
  if (!Array.isArray(data.results)) return [];
  return data.results
    .filter((r) => r?.url && matchesSearxngSite(r.url, { hostFilter, pathPattern }))
    .slice(0, limit)
    .map((r) => ({
      title: r.title || "",
      url: r.url,
      snippet: r.content ? String(r.content).substring(0, 200) : "",
      publishedAt: r.publishedDate || "",
    }));
}

function matchesSearxngSite(rawUrl, { hostFilter, pathPattern }) {
  // Unfiltered parser (searxng_search itself): keep the pre-#358 behavior,
  // which accepted any non-empty url string. Only a delegating layer parses.
  if (!hostFilter && !pathPattern) return true;
  let u;
  try {
    u = new URL(rawUrl);
  } catch {
    return false;
  }
  if (hostFilter) {
    const host = u.hostname.toLowerCase();
    const site = hostFilter.toLowerCase();
    if (host !== site && !host.endsWith(`.${site}`)) return false;
  }
  if (pathPattern && !pathPattern.test(u.pathname)) return false;
  return true;
}

/**
 * #358: a `site:` fallback layer that speaks HTTP instead of driving a browser.
 *
 * `googleSiteFallback` is CDP-only (it navigates Google and runs an
 * articleScript), so a source with no articleScript — or one whose only dead
 * layer is HTTP — had no site: fallback at all. This is the api-shaped sibling:
 * the SearXNG JSON API with the same `{url, parser}` contract as `apiSearch`,
 * a host filter applied to `result.url`, and `lifecycle: "searxng"` so
 * consumers can start the parked container before measuring (#891).
 *
 * @param {string} site - domain the results must belong to (e.g. "reddit.com")
 * @param {{pathPattern?: RegExp|null, limit?: number}} [opts]
 * @returns {{site: string, lifecycle: string, timeoutMs: number, authRequired: boolean,
 *            url: Function, parser: Function}}
 */
function makeSearxngSiteFallback(site, { pathPattern = null, limit = 20 } = {}) {
  return {
    site,
    lifecycle: "searxng",
    // Same budget as searxng_search: 200+ engines aggregate to 10-20s.
    timeoutMs: 30000,
    authRequired: false,
    url: (keyword) =>
      `http://localhost:8888/search?q=${encodeURIComponent(`site:${site} ${keyword}`)}&format=json&categories=general&language=en`,
    parser: (text) => parseSearxngResults(text, { hostFilter: site, pathPattern, limit }),
  };
}

function enrichWithCapabilities(sources) {
  return sources.map((source) => {
    // Skip sources that already have capabilities (stock API sources)
    if (source.capabilities) return source;

    const capabilities = {};

    // R4 + #67: Articles — all article-consumption fields in capabilities.articles
    // #1240: apiOnly sources have no CDP page but still need the keyed API
    // capability. Gating solely on articleScript would drop apiSearch along
    // with the fallback and remove the source from article search entirely.
    if (source.articleScript || source.apiOnly) {
      const api = source.apiSearch;
      // #88 Part 2: Auto-generate googleSiteFallback for applicable sources
      const autoFallback = shouldAutoGenGoogleSiteFallback(source)
        ? autoGenerateGoogleSiteFallback(source)
        : null;
      capabilities.articles = {
        method: source.accessMethod?.primary || "cdp",
        supportsKeyword: source.supportsKeyword,
        // #1240: apiOnly sources have no CDP page at all. Keep url and
        // articleScript null instead of synthesising a sentinel page url;
        // shouldSkipCdpOnApiFail reads the apiOnly flag as a hard gate.
        url: source.apiOnly ? null : source.url,
        articleScript: source.apiOnly ? null : source.articleScript,
        apiOnly: !!source.apiOnly,
        loginCheckScript: source.loginCheckScript || null,
        needsAuth: source.needsAuth || false,
        // #888: per-source opt-out from the unauthenticated URL probe. Absent
        // means "probeable" — only a source with live evidence that its browser
        // path works while the bare fetch is geo/cookie-redirected may opt out.
        probeAuthoritative: source.probeAuthoritative ?? true,
        useCleanTitle: source.useCleanTitle || false,
        // API credentials (source-level, not apiSearch-level)
        apiSearch: api, // direct reference; undefined if not configured
        requiresApiKey: !!api?.authRequired,
        apiKeyEnv: API_KEY_ENV_MAP[source.name] || null,
        paidApi: !!api?.paidApi,
        // Fallback chain: explicit config takes priority, then auto-generated
        googleSiteFallback: source.googleSiteFallback || autoFallback,
        // #358: HTTP-native site: layer (SearXNG `site:<domain>`), consumed by
        // search-sources and selector-health before the CDP fallbacks.
        apiSiteFallback: source.apiSiteFallback,
        mcpFallback: source.mcpFallback,
        apiFallback: source.apiFallback,
      };
    }

    // Images: from CDP_MEDIA_CAPABILITIES
    if (CDP_MEDIA_CAPABILITIES[source.name]) {
      capabilities.images = CDP_MEDIA_CAPABILITIES[source.name];
    }

    // Videos: CDP media entries with a videoScript (#183/#249) plus the
    // video-only discovery channel (#314). One block, so the capability shape
    // and its auth metadata cannot drift between the two channels. videoUrl
    // overrides the media URL for a separate video vertical (baidu_search).
    // The login gate resolver keeps the #199 precedence: capabilities.articles
    // wins over the top-level source fields.
    const mediaCap = CDP_MEDIA_CAPABILITIES[source.name];
    const videoOnlyCap = CDP_VIDEO_CAPABILITIES[source.name];
    const cdpVideoCap = videoOnlyCap ?? (mediaCap?.videoScript ? mediaCap : null);
    if (cdpVideoCap) {
      capabilities.videos = {
        method: "cdp",
        url: cdpVideoCap.videoUrl || cdpVideoCap.url,
        videoScript: cdpVideoCap.videoScript,
        // #1004: false when candidate URLs carry short-lived credentials
        // (xhs xsec_token); the asset-sourcer then bypasses the result cache.
        cacheable: cdpVideoCap.cacheable !== false,
        ...resolveLoginGate({ ...source, capabilities }),
      };
    }

    // Videos: from YTDLP_VIDEO_CAPABILITIES
    if (YTDLP_VIDEO_CAPABILITIES[source.name]) {
      capabilities.videos = YTDLP_VIDEO_CAPABILITIES[source.name];
    }

    return { ...source, capabilities };
  });
}

// ─── All sources combined ───

const _ENRICHED_NEWS = enrichWithCapabilities(NEWS_SOURCES);
const _ENRICHED_SELF_MEDIA = enrichWithCapabilities(SELF_MEDIA_SOURCES);
const _ENRICHED_INTERNATIONAL = enrichWithCapabilities(INTERNATIONAL_SOURCES);
const _ENRICHED_GENERAL = enrichWithCapabilities(GENERAL_SEARCH_SOURCES);
const _ENRICHED_LAST30DAYS = enrichWithCapabilities(LAST30DAYS_SOURCES);
const _ENRICHED_WECHAT_RSS = enrichWithCapabilities(WECHAT_RSS_SOURCES);
const _ENRICHED_TELEGRAM = enrichWithCapabilities(TELEGRAM_SOURCES);

export const ALL_SOURCES = [
  ..._ENRICHED_NEWS,
  ..._ENRICHED_SELF_MEDIA,
  ..._ENRICHED_INTERNATIONAL,
  ..._ENRICHED_GENERAL,
  ..._ENRICHED_LAST30DAYS,
  ..._ENRICHED_WECHAT_RSS,
  ..._ENRICHED_TELEGRAM,
  ...STOCK_MEDIA_SOURCES,
];

/**
 * Credential readiness across every source that declares a required key.
 *
 * `missingApiKey()` answers the per-source question at probe time; this answers
 * the run-level one *before* any probe — are the credentials this suite needs
 * actually on this machine? Known-up-front beats discovered-late: on 2026-09-23
 * three keyed sources were reported as dead endpoints (`http_400` / `http_401`)
 * purely because the probe ran without `.env.local` loaded, and the "fix" then
 * looked like it belonged to the sources.
 *
 * Keys are read off the same `capabilities.*` fields that the probe and the
 * pipeline read (`requiresApiKey` + `apiKeyEnv`), so this cannot disagree with
 * `missingApiKey()` about which source needs what. Every capability channel is
 * walked — not just `articles`: gallery credentials live under `images`
 * (pexels/unsplash/pixabay) and stock video under `videos` (coverr), and a
 * readiness check that silently skipped a channel would be the same class of
 * blind spot it exists to remove.
 *
 * @param {Array} [sources]
 * @returns {{required: number, present: number, ready: boolean, missing: string[],
 *           entries: Array<{source: string, channel: string, env: string, present: boolean}>}}
 */
export function keyReadiness(sources = ALL_SOURCES) {
  const entries = [];
  for (const s of sources) {
    for (const [channel, cap] of Object.entries(s.capabilities ?? {})) {
      if (!cap?.requiresApiKey || !cap.apiKeyEnv) continue;
      entries.push({
        source: s.name,
        channel,
        env: cap.apiKeyEnv,
        present: Boolean(process.env[cap.apiKeyEnv]),
      });
    }
  }
  const missing = entries.filter((e) => !e.present);
  return {
    required: entries.length,
    present: entries.length - missing.length,
    ready: missing.length === 0,
    missing: [...new Set(missing.map((e) => e.env))].sort(),
    entries,
  };
}

/**
 * Default search keywords for self-media sources that require a keyword.
 */
export const DEFAULT_KEYWORDS = ["AI大模型", "China AI"];

/**
 * #1663: pick the locale-matched keyword for a source.
 *
 * Trend mode has no operator-supplied keyword, so every keyword-capable source
 * used to be searched with DEFAULT_KEYWORDS[0] ("AI大模型") — English API
 * engines (Hacker News, GNews, Currents) answered zero for a Chinese query and
 * the health ledger recorded that mismatch as a zero-result run. The rule was
 * already implemented twice (selector-health.mjs and source-url-sweep.mjs);
 * this is its canonical home so a third caller cannot drift into a third copy.
 *
 * Sources that declare `supportsKeyword: false` take no query at all and get
 * an empty string (their URL builders ignore the term anyway).
 *
 * @param {object} [source]
 * @param {string} zhKeyword
 * @param {string} enKeyword
 * @returns {string}
 */
export function keywordForSource(source, zhKeyword, enKeyword) {
  if (source?.supportsKeyword === false) return "";
  return (source?.locale ?? "en") === "zh-CN" ? zhKeyword : enKeyword;
}
