/**
 * #1663 — trend-mode keyword locale + unconfigured API sources.
 *
 * Two report defects shared one root: the run could not tell "this source was
 * never asked" from "this source was asked and returned nothing".
 *
 * - Trend mode has no keyword, so every keyword-capable source was searched
 *   with DEFAULT_KEYWORDS[0] ("AI大模型"). English API sources (Hacker News,
 *   GNews, Currents) answered zero for a Chinese query — a query mismatch that
 *   the health ledger recorded as a zero-result run.
 * - A keyed API source with no key (gnews/currents) also recorded a zero run
 *   and marched toward quarantine, as if the endpoint were dead.
 *
 * The locale helper's canonical home is now the registry (it was duplicated in
 * selector-health.mjs and source-url-sweep.mjs).
 */
import { describe, it, expect, afterEach } from "vitest";
import {
  collectFromSource,
  resolveSearchKeyword,
  healthEntryForSource,
} from "../search-sources.mjs";
import { ALL_SOURCES, keywordForSource } from "../lib/source-registry.mjs";
import { updateSourceHealth } from "../lib/source-health.mjs";

const ENV = "TEST_SOURCE_1663_MISSING_KEY";

afterEach(() => {
  delete process.env[ENV];
});

function sourceWith(overrides = {}) {
  return {
    name: "test_src",
    label: "Test Source",
    category: "news",
    locale: "en",
    supportsKeyword: true,
    accessMethod: { primary: "api" },
    needsAuth: false,
    capabilities: {
      articles: {
        apiSearch: { url: (kw) => `https://api.example.com/q?kw=${encodeURIComponent(kw)}` },
      },
    },
    ...overrides,
  };
}

/** Capture every layer's keyword without touching the network. */
async function collect(source, keyword) {
  const calls = [];
  const events = [];
  const articles = await collectFromSource(source, keyword, (e) => events.push(e), {
    collectApi: async (_source, kw) => {
      calls.push(kw);
      return [{ title: "t", url: "u" }];
    },
    collectCdp: async () => ({ articles: [], status: null }),
    collectBigsong: async () => [],
    collectMcp: async () => [],
    searchPoolFn: async () => ({ attempts: [], articles: [] }),
    isPoolEligibleFn: () => false,
    probeFn: async (searchUrl) => ({ searchUrl, finalUrl: null, httpStatus: null }),
  });
  return { articles, calls, events };
}

describe("keywordForSource (registry)", () => {
  it("uses the Chinese keyword for zh-CN sources and English otherwise", () => {
    expect(keywordForSource({ locale: "zh-CN" }, "AI大模型", "China AI")).toBe("AI大模型");
    expect(keywordForSource({ locale: "en" }, "AI大模型", "China AI")).toBe("China AI");
    expect(keywordForSource({}, "AI大模型", "China AI")).toBe("China AI");
  });

  it("returns an empty keyword for a source that takes none", () => {
    expect(keywordForSource({ supportsKeyword: false }, "AI大模型", "China AI")).toBe("");
  });
});

describe("resolveSearchKeyword", () => {
  it("keeps an explicit keyword for every locale", () => {
    expect(resolveSearchKeyword({ locale: "en" }, "讯飞")).toBe("讯飞");
    expect(resolveSearchKeyword({ locale: "zh-CN" }, "DeepSeek")).toBe("DeepSeek");
  });

  it("gives an English source the English default in trend mode", () => {
    expect(resolveSearchKeyword({ locale: "en", supportsKeyword: true })).toBe("China AI");
    expect(resolveSearchKeyword({ supportsKeyword: true })).toBe("China AI");
  });

  it("gives a Chinese source the Chinese default in trend mode", () => {
    expect(resolveSearchKeyword({ locale: "zh-CN", supportsKeyword: true })).toBe("AI大模型");
  });

  it("keeps the null fallback for a source whose URL carries no keyword", () => {
    expect(resolveSearchKeyword({ supportsKeyword: false })).toBe(null);
  });

  // Droid review finding on PR #1681: searxng's URL builders append a fixed
  // " China AI" suffix (#92 bilingual query). Without its zh-CN declaration
  // the locale default is "China AI", making trend-mode queries read
  // "China AI China AI".
  it("does not double the English qualifier searxng appends itself", () => {
    const searxng = ALL_SOURCES.find((s) => s.name === "searxng_search");
    const keyword = resolveSearchKeyword(searxng, null);
    expect(keyword).toBe("AI大模型");
    const apiUrl = searxng.apiSearch.url(keyword);
    const cdpUrl = searxng.url(keyword);
    for (const url of [apiUrl, cdpUrl]) {
      expect(url.match(/China%20AI/g) || []).toHaveLength(1);
    }
  });
});

describe("collectFromSource trend-mode locale", () => {
  it("searches an English API source with the English keyword", async () => {
    const { calls } = await collect(sourceWith(), null);
    expect(calls).toEqual(["China AI"]);
  });

  it("searches a Chinese API source with the Chinese keyword", async () => {
    const { calls } = await collect(sourceWith({ locale: "zh-CN" }), null);
    expect(calls).toEqual(["AI大模型"]);
  });

  it("does not rewrite an explicit keyword", async () => {
    const { calls } = await collect(sourceWith(), "DeepSeek");
    expect(calls).toEqual(["DeepSeek"]);
  });
});

describe("unconfigured API sources (#1663)", () => {
  it("skips a keyed source with no key instead of running a zero-result attempt", async () => {
    delete process.env[ENV];
    const source = sourceWith({
      name: "gnews",
      capabilities: {
        articles: {
          requiresApiKey: true,
          apiKeyEnv: ENV,
          apiOnly: true,
          apiSearch: { url: (kw) => `https://api.example.com/q?kw=${kw}` },
        },
      },
    });
    const { articles, calls, events } = await collect(source, null);

    expect(articles).toEqual([]);
    expect(calls).toEqual([]);
    expect(events).toContainEqual(
      expect.objectContaining({ layer: "config", reason: "unconfigured", missingKey: ENV }),
    );
    expect(events.some((e) => e.layer === "api" || e.layer === "cdp")).toBe(false);
  });

  it("runs normally once the key is present", async () => {
    process.env[ENV] = "test-key";
    const source = sourceWith({
      name: "gnews",
      capabilities: {
        articles: {
          requiresApiKey: true,
          apiKeyEnv: ENV,
          apiSearch: { url: (kw) => `https://api.example.com/q?kw=${kw}` },
        },
      },
    });
    const { calls } = await collect(source, null);
    expect(calls).toEqual(["China AI"]);
  });
});

describe("healthEntryForSource", () => {
  it("returns no ledger entry for an unconfigured source", () => {
    expect(healthEntryForSource({ name: "gnews" }, { unconfigured: true, count: 0 })).toBe(null);
  });

  it("returns no ledger entry when a local service was unavailable (#1693)", () => {
    expect(
      healthEntryForSource(
        { name: "searxng_search" },
        { count: 0, zeroReason: "service-unavailable" },
      ),
    ).toBe(null);
  });

  it("keeps the ordinary zero and delivery entries", () => {
    expect(
      healthEntryForSource({ name: "36kr" }, { count: 0, zeroReason: "zero-results" }),
    ).toEqual({
      name: "36kr",
      count: 0,
      zeroReason: "zero-results",
    });
    expect(healthEntryForSource({ name: "qbitai" }, { count: 4 })).toEqual({
      name: "qbitai",
      count: 4,
    });
  });

  it("carries the recheck flag only when the run spent a recheck window (#1876)", () => {
    expect(
      healthEntryForSource(
        { name: "weibo_hot" },
        { count: 0, zeroReason: "zero-results", recheck: true },
      ),
    ).toEqual({
      name: "weibo_hot",
      count: 0,
      zeroReason: "zero-results",
      recheck: true,
    });
    expect(
      healthEntryForSource(
        { name: "weibo_hot" },
        { count: 0, zeroReason: "zero-results", recheck: false },
      ),
    ).toEqual({
      name: "weibo_hot",
      count: 0,
      zeroReason: "zero-results",
    });
  });

  it("leaves an existing zero streak untouched", () => {
    let log = updateSourceHealth(null, [{ name: "gnews", count: 0 }], { now: 1000 });
    log = updateSourceHealth(
      log,
      [healthEntryForSource({ name: "gnews" }, { unconfigured: true, count: 0 })].filter(Boolean),
      { now: 2000 },
    );
    expect(log.sources.gnews.consecutiveZeroRuns).toBe(1);
  });
});
