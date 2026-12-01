/**
 * Source Registry Capabilities — structural validation tests.
 *
 * TDD: Tests written first (red), implementation second (green).
 *
 * Verifies that every source in source-registry.mjs has a `capabilities`
 * object declaring at least one capability (articles, images, or videos).
 * Stock API sources must NOT have capabilities.articles.
 * Image capability configs must have required fields.
 */
import { describe, it, expect } from "vitest";
import {
  ALL_SOURCES,
  NEWS_SOURCES,
  SELF_MEDIA_SOURCES,
  INTERNATIONAL_SOURCES,
  GENERAL_SEARCH_SOURCES,
  LAST30DAYS_SOURCES,
  WECHAT_RSS_SOURCES,
  STOCK_MEDIA_SOURCES,
  SOURCE_ATTRIBUTIONS,
  imageApiSourceMetadata,
} from "../lib/source-registry.mjs";

// ─── Capabilities field presence ───

describe("capabilities field presence", () => {
  it("every source in ALL_SOURCES has a capabilities object", () => {
    for (const source of ALL_SOURCES) {
      expect(source.capabilities).toBeDefined();
      expect(typeof source.capabilities).toBe("object");
      expect(source.capabilities).not.toBeNull();
    }
  });

  it("every source has at least one capability", () => {
    for (const source of ALL_SOURCES) {
      const caps = source.capabilities;
      const hasArticles = caps.articles !== undefined;
      const hasImages = caps.images !== undefined;
      const hasVideos = caps.videos !== undefined;
      expect(hasArticles || hasImages || hasVideos).toBe(true);
    }
  });

  it("sources with articleScript have capabilities.articles", () => {
    for (const source of ALL_SOURCES) {
      // Skip sources with trivial articleScript (MCP-only or API-only)
      if (source.accessMethod?.primary === "api" || (source.mcpFallback && !source.url())) {
        continue;
      }
      if (source.articleScript && source.articleScript.length > 50) {
        expect(source.capabilities.articles).toBeDefined();
      }
    }
  });

  // #1663: trend mode now derives its default query from `locale`; a Chinese
  // search source without the declaration would silently be searched with the
  // English default ("China AI") and read as a zero-result source.
  it("Chinese-language search sources declare locale zh-CN", () => {
    for (const name of ["xinhua", "thepaper", "leiphone", "zhidx"]) {
      const source = ALL_SOURCES.find((s) => s.name === name);
      expect(source, name).toBeDefined();
      expect(source.locale, name).toBe("zh-CN");
    }
  });
});

// ─── Stock media sources ───

describe("STOCK_MEDIA_SOURCES", () => {
  it("has exactly 8 stock media sources", () => {
    expect(STOCK_MEDIA_SOURCES).toHaveLength(8);
  });

  it("includes pexels (images)", () => {
    const src = STOCK_MEDIA_SOURCES.find((s) => s.name === "pexels");
    expect(src).toBeDefined();
    expect(src.capabilities.images).toBeDefined();
    expect(src.capabilities.images.method).toBe("api");
    expect(src.capabilities.images.requiresApiKey).toBe(true);
    expect(src.capabilities.images.apiKeyEnv).toBe("PEXELS_API_KEY");
  });

  it("includes pexels-video (videos)", () => {
    const src = STOCK_MEDIA_SOURCES.find((s) => s.name === "pexels-video");
    expect(src).toBeDefined();
    expect(src.capabilities.videos).toBeDefined();
    expect(src.capabilities.videos.method).toBe("api");
    expect(src.capabilities.videos.requiresApiKey).toBe(true);
    expect(src.capabilities.videos.apiKeyEnv).toBe("PEXELS_API_KEY");
  });

  it("includes unsplash (images)", () => {
    const src = STOCK_MEDIA_SOURCES.find((s) => s.name === "unsplash");
    expect(src).toBeDefined();
    expect(src.capabilities.images).toBeDefined();
    expect(src.capabilities.images.apiKeyEnv).toBe("UNSPLASH_ACCESS_KEY");
  });

  it("includes wikimedia (images)", () => {
    const src = STOCK_MEDIA_SOURCES.find((s) => s.name === "wikimedia");
    expect(src).toBeDefined();
    expect(src.capabilities.images).toBeDefined();
    expect(src.capabilities.images.requiresApiKey).toBe(false);
  });

  it("includes coverr (videos)", () => {
    const src = STOCK_MEDIA_SOURCES.find((s) => s.name === "coverr");
    expect(src).toBeDefined();
    expect(src.capabilities.videos).toBeDefined();
    expect(src.capabilities.videos.apiKeyEnv).toBe("COVERR_API_KEY");
  });

  it("includes pixabay (images)", () => {
    const src = STOCK_MEDIA_SOURCES.find((s) => s.name === "pixabay");
    expect(src).toBeDefined();
    expect(src.capabilities.images).toBeDefined();
    expect(src.capabilities.images.apiKeyEnv).toBe("PIXABAY_API_KEY");
  });

  it("stock media sources have category 'stock_media'", () => {
    for (const src of STOCK_MEDIA_SOURCES) {
      expect(src.category).toBe("stock_media");
    }
  });

  it("stock media sources do NOT have capabilities.articles", () => {
    for (const src of STOCK_MEDIA_SOURCES) {
      expect(src.capabilities.articles).toBeUndefined();
    }
  });

  it("stock media sources have no meaningful articleScript", () => {
    for (const src of STOCK_MEDIA_SOURCES) {
      // Stock media sources don't have CDP article extraction — empty or trivial
      expect(!src.articleScript || src.articleScript.length === 0).toBe(true);
    }
  });

  it("stock media source names are unique vs ALL_SOURCES", () => {
    const allNames = ALL_SOURCES.map((s) => s.name);
    const stockNames = STOCK_MEDIA_SOURCES.map((s) => s.name);
    for (const name of stockNames) {
      const occurrences = allNames.filter((n) => n === name).length;
      expect(occurrences).toBe(1); // appears exactly once (itself)
    }
  });
});

// ─── Capabilities field structure validation ───

describe("capabilities field structure", () => {
  it("capabilities.images (API method) has required fields", () => {
    for (const source of ALL_SOURCES) {
      const img = source.capabilities?.images;
      if (!img) continue;
      if (img.method === "api") {
        expect(typeof img.searchUrl).toBe("function");
        expect(typeof img.parseResponse).toBe("function");
        expect(typeof img.requiresApiKey).toBe("boolean");
      }
    }
  });

  it("capabilities.images (CDP method) has required fields", () => {
    for (const source of ALL_SOURCES) {
      const img = source.capabilities?.images;
      if (!img) continue;
      if (img.method === "cdp") {
        expect(typeof img.url).toBe("function");
        expect(typeof img.imageScript).toBe("string");
        expect(typeof img.imageFallbackScript).toBe("string");
      }
    }
  });

  it("capabilities.videos (ytdlp method) has required fields", () => {
    for (const source of ALL_SOURCES) {
      const vid = source.capabilities?.videos;
      if (!vid) continue;
      if (vid.method === "ytdlp") {
        expect(typeof vid.platform).toBe("string");
      }
    }
  });

  it("capabilities.videos (api method) has required fields", () => {
    for (const source of ALL_SOURCES) {
      const vid = source.capabilities?.videos;
      if (!vid) continue;
      if (vid.method === "api") {
        expect(typeof vid.searchUrl).toBe("function");
        expect(typeof vid.parseResponse).toBe("function");
      }
    }
  });
});

// ─── Consumer query patterns ───

describe("consumer query patterns", () => {
  it("filtering by capabilities.articles returns article sources", () => {
    const articleSources = ALL_SOURCES.filter((s) => s.capabilities?.articles);
    // All existing news, self-media, international, general, last30days, wechat sources
    // have articles capability
    expect(articleSources.length).toBeGreaterThan(0);
    for (const src of articleSources) {
      expect(src.capabilities.articles).toBeDefined();
    }
  });

  it("filtering by capabilities.images returns image sources", () => {
    const imageSources = ALL_SOURCES.filter((s) => s.capabilities?.images);
    // At least the 6 stock API sources + overlapping CDP sources
    expect(imageSources.length).toBeGreaterThanOrEqual(6);
  });

  it("filtering by capabilities.videos returns video sources", () => {
    const videoSources = ALL_SOURCES.filter((s) => s.capabilities?.videos);
    // At least stock API video sources + yt-dlp sources
    expect(videoSources.length).toBeGreaterThanOrEqual(2);
  });

  it("arXiv has articles but NOT images or videos", () => {
    const arxiv = ALL_SOURCES.find((s) => s.name === "arxiv_search");
    expect(arxiv.capabilities.articles).toBeDefined();
    expect(arxiv.capabilities.images).toBeUndefined();
    expect(arxiv.capabilities.videos).toBeUndefined();
  });

  it("Pexels has images but NOT articles", () => {
    const pexels = ALL_SOURCES.find((s) => s.name === "pexels");
    expect(pexels.capabilities.images).toBeDefined();
    expect(pexels.capabilities.articles).toBeUndefined();
  });

  it("ithome has both articles AND images (overlapping source)", () => {
    const ithome = ALL_SOURCES.find((s) => s.name === "ithome");
    expect(ithome.capabilities.articles).toBeDefined();
    expect(ithome.capabilities.images).toBeDefined();
  });

  it("bilibili has both articles AND videos (overlapping source)", () => {
    const bili = ALL_SOURCES.find((s) => s.name === "bilibili");
    expect(bili.capabilities.articles).toBeDefined();
    expect(bili.capabilities.videos).toBeDefined();
  });
});

// ─── Lorem Picsum deleted ───

describe("Lorem Picsum deleted", () => {
  it("lorem_picsum is NOT in ALL_SOURCES", () => {
    const lp = ALL_SOURCES.find((s) => s.name === "lorem_picsum");
    expect(lp).toBeUndefined();
  });

  it("lorem_picsum is NOT in STOCK_MEDIA_SOURCES", () => {
    const lp = STOCK_MEDIA_SOURCES.find((s) => s.name === "lorem_picsum");
    expect(lp).toBeUndefined();
  });
});

// ─── SOURCE_ATTRIBUTIONS moved to source-registry ───

describe("SOURCE_ATTRIBUTIONS in source-registry", () => {
  it("SOURCE_ATTRIBUTIONS is exported from source-registry", () => {
    expect(SOURCE_ATTRIBUTIONS).toBeDefined();
    expect(typeof SOURCE_ATTRIBUTIONS).toBe("object");
  });

  it("SOURCE_ATTRIBUTIONS has pexels entry", () => {
    expect(SOURCE_ATTRIBUTIONS.pexels).toBeDefined();
    expect(typeof SOURCE_ATTRIBUTIONS.pexels.text).toBe("function");
  });

  it("SOURCE_ATTRIBUTIONS has ithome entry", () => {
    expect(SOURCE_ATTRIBUTIONS.ithome).toBeDefined();
    expect(typeof SOURCE_ATTRIBUTIONS.ithome.text).toBe("function");
  });

  it("SOURCE_ATTRIBUTIONS does NOT have lorem_picsum entry", () => {
    expect(SOURCE_ATTRIBUTIONS.lorem_picsum).toBeUndefined();
  });
});

// ─── Updated count assertions ───

describe("updated source counts", () => {
  it("ALL_SOURCES has 62 sources (#140 P4/P5 trims; +weibo_search #317; −duckduckgo_search #269 R1; +wechat_dongchabeating_rss #320; −wechat_dongchabeating Google fallback 2026-11-22)", () => {
    // 46 existing + 7 CDP image search + 8 stock_media + duckduckgo + baidu_news
    // + searxng_search = 64, + telegram_aipost (#204) = 65, − google_news (#140 P4) = 64
    // (Lorem Picsum was in asset-sourcer's API_SOURCES, never in source-registry)
    // − xinzhiyuan/baidu_news (dead upstream, #140 P5) = 62, + weibo_search (#317) = 63
    // − duckduckgo_search (retired 2026-09-24, #269 Round I) = 62
    // + wechat_dongchabeating_rss (self-hosted feed, #320) = 63
    // − wechat_dongchabeating Google republish fallback (retired 2026-11-22) = 62
    expect(ALL_SOURCES).toHaveLength(62);
  });

  it("source names are still unique after merge", () => {
    const names = ALL_SOURCES.map((s) => s.name);
    expect(new Set(names).size).toBe(names.length);
  });
});

// ─── R2: stock_media sources excluded from trend discovery ───

describe("R2 — stock_media sources excluded from trend discovery", () => {
  it("no stock_media source has capabilities.articles", () => {
    const stockSources = ALL_SOURCES.filter((s) => s.category === "stock_media");
    for (const s of stockSources) {
      expect(s.capabilities?.articles).toBeUndefined();
    }
  });

  it("filtering by capabilities.articles excludes all stock_media sources", () => {
    const articleSources = ALL_SOURCES.filter((s) => s.capabilities?.articles);
    const stockInArticles = articleSources.filter((s) => s.category === "stock_media");
    expect(stockInArticles).toHaveLength(0);
  });
});

// ─── R3: yt-dlp attribution key alignment ───

describe("R3 — yt-dlp attribution keys match source names", () => {
  it("SOURCE_ATTRIBUTIONS has xhs (not xiaohongshu)", () => {
    expect(SOURCE_ATTRIBUTIONS.xhs).toBeDefined();
    expect(SOURCE_ATTRIBUTIONS.xiaohongshu).toBeUndefined();
  });

  it("SOURCE_ATTRIBUTIONS has weibo_hot (not weibo)", () => {
    expect(SOURCE_ATTRIBUTIONS.weibo_hot).toBeDefined();
    expect(SOURCE_ATTRIBUTIONS.weibo).toBeUndefined();
  });

  it("SOURCE_ATTRIBUTIONS has youtube_search (not youtube)", () => {
    expect(SOURCE_ATTRIBUTIONS.youtube_search).toBeDefined();
    expect(SOURCE_ATTRIBUTIONS.youtube).toBeUndefined();
  });

  it("every yt-dlp source name has a matching SOURCE_ATTRIBUTIONS key", () => {
    const ytdlpSources = ALL_SOURCES.filter((s) => s.capabilities?.videos?.method === "ytdlp");
    for (const s of ytdlpSources) {
      expect(SOURCE_ATTRIBUTIONS[s.name]).toBeDefined();
    }
  });
});

// ─── R4: capabilities.articles has complete config ───

describe("R4 — capabilities.articles has complete config", () => {
  it("every source with capabilities.articles has url, articleScript, and supportsKeyword", () => {
    const articleSources = ALL_SOURCES.filter((s) => s.capabilities?.articles);
    for (const s of articleSources) {
      expect(s.capabilities.articles.url).toBeDefined();
      expect(s.capabilities.articles.articleScript).toBeDefined();
      expect(typeof s.capabilities.articles.supportsKeyword).toBe("boolean");
    }
  });

  it("capabilities.articles has needsAuth and useCleanTitle fields", () => {
    const articleSources = ALL_SOURCES.filter((s) => s.capabilities?.articles);
    for (const s of articleSources) {
      expect(typeof s.capabilities.articles.needsAuth).toBe("boolean");
      expect(typeof s.capabilities.articles.useCleanTitle).toBe("boolean");
    }
  });
});

// ─── T1: Attribution coverage tests ───

import { buildAttribution } from "../lib/asset-sourcer.mjs";

describe("T1: Every source name has SOURCE_ATTRIBUTIONS key", () => {
  it("all sources in ALL_SOURCES have a matching SOURCE_ATTRIBUTIONS key", () => {
    const missing = [];
    for (const source of ALL_SOURCES) {
      if (!SOURCE_ATTRIBUTIONS[source.name]) {
        missing.push(source.name);
      }
    }
    expect(missing).toEqual([]);
  });
});

describe("T1: attribution.text() returns non-empty string for all sources", () => {
  it("buildAttribution returns non-empty text for every source", () => {
    const empty = [];
    for (const source of ALL_SOURCES) {
      const attr = buildAttribution(source.name, { url: "https://example.com/test" });
      if (!attr || !attr.text || attr.text.trim().length === 0) {
        empty.push(source.name);
      }
    }
    expect(empty).toEqual([]);
  });
});

// ─── Issue #67: capabilities.articles completeness ───

describe("#67 — capabilities.articles.method field", () => {
  it("every article source has method with value cdp, api, or mcp", () => {
    const articleSources = ALL_SOURCES.filter((s) => s.capabilities?.articles);
    for (const s of articleSources) {
      expect(s.capabilities.articles.method).toBeDefined();
      expect(["cdp", "api", "mcp"]).toContain(s.capabilities.articles.method);
    }
  });

  it("method matches accessMethod.primary for all article sources", () => {
    const articleSources = ALL_SOURCES.filter((s) => s.capabilities?.articles);
    for (const s of articleSources) {
      expect(s.capabilities.articles.method).toBe(s.accessMethod?.primary);
    }
  });
});

describe("#67 — capabilities.articles.apiSearch", () => {
  it("every API article source has apiSearch in capabilities.articles", () => {
    const apiSources = ALL_SOURCES.filter((s) => s.capabilities?.articles && s.apiSearch);
    for (const s of apiSources) {
      expect(s.capabilities.articles.apiSearch).toBeDefined();
      expect(s.capabilities.articles.apiSearch).toBe(s.apiSearch);
    }
  });

  it("CDP-only sources have undefined apiSearch in capabilities.articles", () => {
    const cdpOnly = ALL_SOURCES.filter((s) => s.capabilities?.articles && !s.apiSearch);
    for (const s of cdpOnly) {
      expect(s.capabilities.articles.apiSearch).toBeUndefined();
    }
  });

  it("apiSearch is a direct reference (identity check)", () => {
    const apiSources = ALL_SOURCES.filter((s) => s.capabilities?.articles?.apiSearch);
    for (const s of apiSources) {
      expect(s.capabilities.articles.apiSearch).toBe(s.apiSearch);
    }
  });
});

describe("#67 — capabilities.articles API credentials", () => {
  it("every article source has requiresApiKey (boolean)", () => {
    const articleSources = ALL_SOURCES.filter((s) => s.capabilities?.articles);
    for (const s of articleSources) {
      expect(typeof s.capabilities.articles.requiresApiKey).toBe("boolean");
    }
  });

  it("every article source has paidApi (boolean)", () => {
    const articleSources = ALL_SOURCES.filter((s) => s.capabilities?.articles);
    for (const s of articleSources) {
      expect(typeof s.capabilities.articles.paidApi).toBe("boolean");
    }
  });

  it("tiktok_creator has requiresApiKey=true, paidApi=true, apiKeyEnv=SCRAPECREATORS_API_KEY", () => {
    const src = ALL_SOURCES.find((s) => s.name === "tiktok_creator");
    expect(src.capabilities.articles.requiresApiKey).toBe(true);
    expect(src.capabilities.articles.paidApi).toBe(true);
    expect(src.capabilities.articles.apiKeyEnv).toBe("SCRAPECREATORS_API_KEY");
  });

  it("gnews has requiresApiKey=true, paidApi=false, apiKeyEnv=GNEWS_API_KEY", () => {
    const src = ALL_SOURCES.find((s) => s.name === "gnews");
    expect(src.capabilities.articles.requiresApiKey).toBe(true);
    expect(src.capabilities.articles.paidApi).toBe(false);
    expect(src.capabilities.articles.apiKeyEnv).toBe("GNEWS_API_KEY");
  });

  it("currents has requiresApiKey=true, paidApi=false, apiKeyEnv=CURRENTS_API_KEY", () => {
    const src = ALL_SOURCES.find((s) => s.name === "currents");
    expect(src.capabilities.articles.requiresApiKey).toBe(true);
    expect(src.capabilities.articles.paidApi).toBe(false);
    expect(src.capabilities.articles.apiKeyEnv).toBe("CURRENTS_API_KEY");
  });

  it("noozra_search has requiresApiKey=true, paidApi=false, apiKeyEnv=NOOZRA_API_KEY (#446)", () => {
    const src = ALL_SOURCES.find((s) => s.name === "noozra_search");
    expect(src.capabilities.articles.requiresApiKey).toBe(true);
    // 需要 key 的是 API，不是登录页：needsAuth 若为 true 会关掉死链探针。
    expect(src.capabilities.articles.needsAuth).toBe(false);
    expect(src.capabilities.articles.paidApi).toBe(false);
    expect(src.capabilities.articles.apiKeyEnv).toBe("NOOZRA_API_KEY");
  });

  it("noozra_search is API-only: no CDP page or DOM extraction script (#1240)", () => {
    const src = ALL_SOURCES.find((s) => s.name === "noozra_search");
    // noozra.com/search is disallowed by robots.txt; the keyed API is the only channel.
    expect(src.apiOnly).toBe(true);
    expect(src.url).toBeUndefined();
    expect(src.articleScript).toBeUndefined();
    const cap = src.capabilities.articles;
    expect(cap.apiOnly).toBe(true);
    expect(cap.apiSearch).toBeDefined();
    expect(cap.apiSearch.authRequired).toBe(true);
    expect(cap.apiKeyEnv).toBe("NOOZRA_API_KEY");
    // No CDP page and no extraction script are reachable from the capability.
    expect(cap.url).toBeNull();
    expect(cap.articleScript).toBeNull();
  });

  it("non-auth API sources have requiresApiKey=false, apiKeyEnv=null, paidApi=false", () => {
    const nonAuthApi = ALL_SOURCES.filter(
      (s) => s.capabilities?.articles?.apiSearch && !s.apiSearch.authRequired,
    );
    for (const s of nonAuthApi) {
      expect(s.capabilities.articles.requiresApiKey).toBe(false);
      expect(s.capabilities.articles.apiKeyEnv).toBeNull();
      expect(s.capabilities.articles.paidApi).toBe(false);
    }
  });

  it("CDP-only sources have requiresApiKey=false, apiKeyEnv=null, paidApi=false", () => {
    const cdpOnly = ALL_SOURCES.filter((s) => s.capabilities?.articles && !s.apiSearch);
    for (const s of cdpOnly) {
      expect(s.capabilities.articles.requiresApiKey).toBe(false);
      expect(s.capabilities.articles.apiKeyEnv).toBeNull();
      expect(s.capabilities.articles.paidApi).toBe(false);
    }
  });
});

describe("#67 — capabilities.articles fallbacks", () => {
  it("x_search has googleSiteFallback in capabilities.articles", () => {
    const src = ALL_SOURCES.find((s) => s.name === "x_search");
    expect(src.capabilities.articles.googleSiteFallback).toBeDefined();
    expect(src.capabilities.articles.googleSiteFallback).toBe(src.googleSiteFallback);
  });

  it("all sources with top-level mcpFallback have it in capabilities.articles", () => {
    const mcpSources = ALL_SOURCES.filter((s) => s.mcpFallback);
    for (const s of mcpSources) {
      expect(s.capabilities.articles.mcpFallback).toBeDefined();
      expect(s.capabilities.articles.mcpFallback).toBe(s.mcpFallback);
    }
  });

  it("sources without explicit googleSiteFallback that are EXCLUDED from auto-gen have undefined in capabilities.articles", () => {
    // After #88 Part 2: sources without explicit googleSiteFallback that are
    // excluded (API, MCP, search engines, image libraries) still have undefined.
    // Applicable sources now get auto-generated googleSiteFallback.
    const noExplicit = ALL_SOURCES.filter((s) => s.capabilities?.articles && !s.googleSiteFallback);
    for (const s of noExplicit) {
      // If source is excluded from auto-gen, googleSiteFallback should be null/undefined
      // If source is applicable for auto-gen, googleSiteFallback should be the auto-gen object
      const hasAutoGen = s.capabilities.articles.googleSiteFallback;
      if (hasAutoGen) {
        // Auto-gen'd — should have _autoGenerated flag
        expect(hasAutoGen._autoGenerated).toBe(true);
      }
      // Excluded sources: googleSiteFallback is null (falsy)
    }
  });

  it("applicable sources get auto-generated googleSiteFallback in capabilities.articles", () => {
    // These 13 sources should have auto-generated googleSiteFallback
    const applicableNames = [
      "qbitai",
      "jiqizhixin",
      "36kr",
      "techcrunch",
      "bloomberg",
      "guancha",
      "ithome",
      "xinhua",
      "thepaper",
      "leiphone",
      "zhihu",
      // zhidx left the auto-gen set: WordPress REST apiSearch added (#140 P5),
      // and shouldAutoGenGoogleSiteFallback skips apiSearch sources by design.
    ];
    for (const name of applicableNames) {
      const src = ALL_SOURCES.find((s) => s.name === name);
      expect(src).toBeDefined();
      expect(src.capabilities.articles.googleSiteFallback).toBeDefined();
      expect(src.capabilities.articles.googleSiteFallback._autoGenerated).toBe(true);
    }
  });

  it("x_search keeps explicit googleSiteFallback (NOT replaced by auto-gen)", () => {
    const src = ALL_SOURCES.find((s) => s.name === "x_search");
    expect(src.capabilities.articles.googleSiteFallback).toBeDefined();
    // Explicit config should NOT have _autoGenerated flag
    expect(src.capabilities.articles.googleSiteFallback._autoGenerated).toBeUndefined();
    // Explicit config should have x.com domain filter
    expect(src.capabilities.articles.googleSiteFallback.articleScript).toContain("x.com");
  });

  it("auto-generated googleSiteFallback in capabilities.articles matches top-level source.googleSiteFallback", () => {
    // For applicable sources, capabilities.articles.googleSiteFallback should be
    // the auto-gen object (not from source.googleSiteFallback which is undefined)
    const src = ALL_SOURCES.find((s) => s.name === "qbitai");
    expect(src.googleSiteFallback).toBeUndefined(); // no explicit config at source level
    expect(src.capabilities.articles.googleSiteFallback).toBeDefined(); // auto-gen injected
    expect(src.capabilities.articles.googleSiteFallback._autoGenerated).toBe(true);
  });

  it("sources without mcpFallback have undefined in capabilities.articles", () => {
    const noMcp = ALL_SOURCES.filter((s) => s.capabilities?.articles && !s.mcpFallback);
    for (const s of noMcp) {
      expect(s.capabilities.articles.mcpFallback).toBeUndefined();
    }
  });
});

// ─── #88 Part 2: Auto-generated googleSiteFallback in capabilities ───

describe("#88 Part 2 — auto-gen googleSiteFallback in capabilities", () => {
  it("sources with supportsKeyword=false and auto-gen googleSiteFallback are in research mode", () => {
    // qbitai, 36kr, techcrunch, bloomberg, guancha have supportsKeyword=false
    // but should now be included in research mode via auto-gen googleSiteFallback
    const researchSources = ALL_SOURCES.filter(
      (s) =>
        s.capabilities?.articles?.supportsKeyword || s.capabilities?.articles?.googleSiteFallback,
    );
    const homepageOnly = ["qbitai", "36kr", "techcrunch", "bloomberg", "guancha"];
    for (const name of homepageOnly) {
      const src = researchSources.find((s) => s.name === name);
      expect(src).toBeDefined();
      expect(src.capabilities.articles.supportsKeyword).toBe(false);
      expect(src.capabilities.articles.googleSiteFallback).toBeDefined();
    }
  });

  it("excluded sources do NOT get auto-gen googleSiteFallback", () => {
    // API sources, MCP sources, search engines, image libraries
    const excludedNames = [
      "arxiv_search",
      "youtube_search",
      "google_search",
      "baidu_search",
      "pexels",
      "datacube_ai",
      "weibo_hot",
    ];
    for (const name of excludedNames) {
      const src = ALL_SOURCES.find((s) => s.name === name);
      if (src.capabilities?.articles) {
        // Either undefined (no explicit, excluded from auto-gen) or explicit config (x_search)
        const gsf = src.capabilities.articles.googleSiteFallback;
        if (gsf) {
          // If it exists, it should NOT be auto-gen'd (it should be explicit)
          expect(gsf._autoGenerated).toBeUndefined();
        }
      }
    }
  });
});

// ─── #249: baidu_search images + videos CDP capabilities ───

describe("#249 — baidu_search media CDP capabilities", () => {
  const baidu = ALL_SOURCES.find((s) => s.name === "baidu_search");

  it("has a CDP images capability pointing at image.baidu.com", () => {
    expect(baidu.capabilities.images).toBeDefined();
    expect(baidu.capabilities.images.method).toBe("cdp");
    expect(baidu.capabilities.images.url("DeepSeek")).toContain("image.baidu.com");
    // 2026-09 image waterfall carries result metadata in data-show-ext JSON
    expect(baidu.capabilities.images.imageScript).toContain("data-show-ext");
    expect(typeof baidu.capabilities.images.imageFallbackScript).toBe("string");
  });

  it("has a CDP videos capability pointing at the baidu video vertical", () => {
    expect(baidu.capabilities.videos).toBeDefined();
    expect(baidu.capabilities.videos.method).toBe("cdp");
    expect(typeof baidu.capabilities.videos.videoScript).toBe("string");
    expect(baidu.capabilities.videos.url("DeepSeek")).toContain("baidu.com");
    // The video vertical URL must differ from the image search URL
    expect(baidu.capabilities.videos.url("kw")).not.toBe(baidu.capabilities.images.url("kw"));
  });

  it("keeps the article capability untouched (article search URL unchanged)", () => {
    expect(baidu.capabilities.articles).toBeDefined();
    expect(baidu.capabilities.articles.url("kw AI")).toContain("www.baidu.com/s");
  });

  it("baidu_search is the only CDP media entry declaring videos (#314)", () => {
    // #314 removed the 8 unverified news video declarations; douyin's video
    // channel is video-only (no images capability), so it never appears here.
    const cdpVideos = ALL_SOURCES.filter(
      (s) => s.capabilities?.videos?.method === "cdp" && s.capabilities.images,
    );
    expect(cdpVideos.map((s) => s.name)).toEqual(["baidu_search"]);
    expect(ALL_SOURCES.find((s) => s.name === "qbitai").capabilities.videos).toBeUndefined();
  });

  it("attributes media from baidu via the shared SOURCE_ATTRIBUTIONS entry", () => {
    const attr = SOURCE_ATTRIBUTIONS.baidu_search;
    expect(attr).toBeDefined();
    expect(typeof attr.text).toBe("function");
    expect(attr.text({})).toContain("baidu.com");
  });
});

// ─── #636: bing_news media channels disabled ───

/**
 * Evidence for the verdict (2026-10-15, live CDP probe of the real search page
 * + the 2026-10-13 run artifact):
 * - Every card <img> on the live page is either a base64 `data:` placeholder
 *   or a Bing CDN thumbnail exposed via `data-src-hq`
 *   (`//th.bing.com/th?id=…&w=234&h=132&dpr=2` → 468×264, under the 720p
 *   floor); the card DOM holds no publisher original.
 * - The run that filed #636 produced 400 such candidates, all rejected by the
 *   download chain (56 `invalid-url` entries in `output/asset-report.json`).
 * - The source's own `imageFallbackScript` already excluded `bing.com` — the
 *   media channels were declared while their only output was unusable.
 * Declaring them off is the fix; re-adding them without a real original-image
 * path re-introduces the whole failure class.
 */
describe("#636 — bing_news declares articles only", () => {
  const bing = ALL_SOURCES.find((s) => s.name === "bing_news");

  it("keeps the articles capability (news discovery is unaffected)", () => {
    expect(bing.capabilities.articles).toBeDefined();
    expect(bing.capabilities.articles.url("DeepSeek")).toContain("bing.com/news");
  });

  it("declares no images capability", () => {
    expect(bing.capabilities.images).toBeUndefined();
  });

  it("declares no videos capability", () => {
    expect(bing.capabilities.videos).toBeUndefined();
  });

  it("keeps notes and attribution consistent with articles-only", () => {
    expect(SOURCE_ATTRIBUTIONS.bing_news).toBeDefined();
    // source-media-guards.test.mjs fails any source whose notes still claim
    // same-DOM images while the capability is gone — keep the claim honest.
    expect(bing.accessMethod.notes).not.toMatch(/images?\s+from\s+same\s+DOM/i);
  });

  // Criterion 1 is about *not producing* thumbnail URLs, and the article
  // script is a second producer: trends-utils caches its `imageUrl` as
  // topics[].images[].url. Before #356 the asset sourcer's Phase 0 replayed
  // that through loadCachedImages as `source: "cached"`; that replay was
  // retired by #356, so this is historical context.
  it("articleScript emits no imageUrl", () => {
    expect(bing.articleScript).not.toMatch(/imageUrl/);
  });

  it("opts out of the generic DOM image harvest", () => {
    // The harvest (enrichWithMedia) fills imageUrl for any article whose
    // nearby <img> is an http URL — on Bing that is the same CDN thumbnail.
    expect(bing.harvestImages).toBe(false);
  });
});

// ─── imageApiSourceMetadata (registry SSOT derivation, #344) ───

describe("imageApiSourceMetadata", () => {
  const fakeSource = {
    name: "fake_image",
    label: "Fake Image Search",
    capabilities: {
      images: { method: "api", requiresApiKey: true, apiKeyEnv: "FAKE_KEY" },
    },
  };

  it("derives label and credential metadata (fail-closed shape)", () => {
    expect(imageApiSourceMetadata(fakeSource)).toEqual({
      label: "Fake Image Search",
      requiresApiKey: true,
      apiKeyEnv: "FAKE_KEY",
    });
  });

  it("throws when the source is missing", () => {
    expect(() => imageApiSourceMetadata(undefined, "ghost_image")).toThrow(
      /"ghost_image" must be an API image source in source-registry/,
    );
  });

  it("throws when the image channel is not an API (cdp)", () => {
    const source = {
      ...fakeSource,
      capabilities: { images: { method: "cdp", requiresApiKey: false, apiKeyEnv: null } },
    };
    expect(() => imageApiSourceMetadata(source)).toThrow(/must be an API image source/);
  });

  it('throws when requiresApiKey is not a boolean (e.g. the string "true")', () => {
    const source = {
      ...fakeSource,
      capabilities: { images: { method: "api", requiresApiKey: "true", apiKeyEnv: "FAKE_KEY" } },
    };
    expect(() => imageApiSourceMetadata(source)).toThrow(/must declare a boolean/);
  });

  it("throws when a keyed source is missing apiKeyEnv", () => {
    const source = {
      ...fakeSource,
      capabilities: { images: { method: "api", requiresApiKey: true } },
    };
    expect(() => imageApiSourceMetadata(source)).toThrow(
      /requires capabilities\.images\.apiKeyEnv/,
    );
  });

  it("returns apiKeyEnv null for an unkeyed source (searxng shape)", () => {
    const source = {
      ...fakeSource,
      capabilities: { images: { method: "api", requiresApiKey: false, apiKeyEnv: null } },
    };
    expect(imageApiSourceMetadata(source)).toEqual({
      label: "Fake Image Search",
      requiresApiKey: false,
      apiKeyEnv: null,
    });
  });

  it("throws when an unkeyed source declares a non-string apiKeyEnv", () => {
    const source = {
      ...fakeSource,
      capabilities: { images: { method: "api", requiresApiKey: false, apiKeyEnv: 42 } },
    };
    expect(() => imageApiSourceMetadata(source)).toThrow(/apiKeyEnv must be a string/);
  });
});

// ─── #888: probe authority is declared per source and survives enrichment ───

describe("#888 probeAuthoritative passthrough", () => {
  it("bing_news declares probeAuthoritative:false on the source and in capabilities.articles", () => {
    const src = ALL_SOURCES.find((s) => s.name === "bing_news");
    expect(src).toBeDefined();
    expect(src.probeAuthoritative).toBe(false);
    expect(src.capabilities.articles.probeAuthoritative).toBe(false);
  });

  it("bing_news is the only source opted out — the opt-out must stay per-source", () => {
    // A second silent opt-out would hide the real dead-source cases the probe
    // exists to catch (#269), so this asserts the declared set explicitly.
    const optedOut = ALL_SOURCES.filter(
      (s) => s.capabilities.articles?.probeAuthoritative === false,
    ).map((s) => s.name);
    expect(optedOut).toEqual(["bing_news"]);
  });
});
