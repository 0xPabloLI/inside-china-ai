/**
 * Integration tests for collectFromSource's six-layer fallback chain
 * (test gap #3 of the #77 audit, implemented on the #200 deps seam).
 *
 * Chain order (#292 verdict, 2026-09-15; pool gate made explicit in #307):
 *   apiSearch → CDP (same-URL short-circuit) → googleSiteFallback
 *     → apiFallback (Bigsong direct: x_search platform bridge, mcp_grok_search
 *     independent source) → search pool (explicit poolEligible sources only —
 *     google_search; the Grok bridge is retired) → mcpFallback (dedicated
 *     platform MCPs: sogou_weixin/bilibili/weibo_hot; a pool-eligible source
 *     with an mcpFallback still lands here after an empty pool)
 *
 * Each layer runs only when the previous one produced zero results; the
 * googleSiteFallback step synthesizes a `{name}_fallback` source; pool runs
 * after the Bigsong bridge and before the Grok MCP only for pool-eligible
 * sources; x_search is NOT pool-eligible (platform-faithful chain); useCleanTitle
 * is applied after collection. These are characterization tests — the layer
 * behaviors exist; the seam makes the ORDER finally assertable.
 */
import { describe, it, expect } from "vitest";
import { collectFromSource } from "../search-sources.mjs";

function baseSource(overrides = {}) {
  return {
    name: "test_src",
    label: "Test Source",
    category: "news",
    locale: "zh-CN",
    supportsKeyword: true,
    accessMethod: { primary: "cdp" },
    needsAuth: false,
    useCleanTitle: false,
    capabilities: { articles: {} },
    ...overrides,
  };
}

/** Recorder that also captures which layers produced what. */
function harness(depsOverrides = {}, sourceOverrides = {}) {
  const events = [];
  const calls = [];
  // Wrap ALL six layers (defaults merged with overrides) so every layer call
  // is recorded — unwrapped layers would silently run the real network path.
  const merged = {
    collectApi: async () => [],
    collectCdp: async () => ({ articles: [], status: null }),
    collectBigsong: async () => [],
    collectMcp: async () => [],
    searchPoolFn: async () => ({ attempts: [], articles: [] }),
    isPoolEligibleFn: () => false,
    // #269 added the CDP pre-flight probe (probeFn defaults to a real fetch)
    // after this harness was written — sources that register a url() would
    // leak the probe to the real network (fake domains through the proxy:
    // seconds-long hangs, flaky vs the 5s test timeout). Stub fail-open, and
    // keep it OUT of the recorded `calls` sequence: the chain-order assertions
    // below characterize the SIX collection layers, not the probe side-channel.
    probeFn: async (searchUrl) => ({ searchUrl, finalUrl: null, httpStatus: null }),
    ...depsOverrides,
  };
  const deps = Object.fromEntries(
    Object.entries(merged)
      .filter(([k]) => k !== "probeFn")
      .map(([k, v]) => [
        k,
        (...args) => {
          calls.push({ fn: k, args });
          return v(...args);
        },
      ]),
  );
  deps.probeFn = merged.probeFn;
  const promise = collectFromSource(baseSource(sourceOverrides), "kw", (e) => events.push(e), deps);
  return { promise, events, calls };
}

describe("collectFromSource fallback chain order", () => {
  it("runs api first and stops when it returns results", async () => {
    const { promise, calls } = harness(
      { collectApi: async () => [{ title: "t", url: "u" }] },
      { apiSearch: { url: () => "https://api.test/q" } },
    );
    const articles = await promise;
    expect(articles.map((a) => a.title)).toEqual(["t"]);
    expect(calls.map((c) => c.fn)).toEqual(["collectApi"]);
  });

  it("falls through api → cdp → googleSiteFallback in order, synthesizing the fallback source", async () => {
    const { promise, calls } = harness(
      { collectCdp: async () => ({ articles: [], status: null }) },
      {
        apiSearch: { url: () => "https://api.test/q" },
        url: () => "https://search.test/q",
        googleSiteFallback: {
          url: (kw) => `https://www.google.com/search?q=site:test.test+${kw}`,
          articleScript: "return [];",
        },
      },
    );
    await promise;
    // #307: the pool gate is its own step now — consulted once after the
    // site: fallback comes up empty (default gate says not eligible).
    expect(calls.map((c) => c.fn)).toEqual([
      "collectApi",
      "collectCdp",
      "collectCdp",
      "isPoolEligibleFn",
    ]);
    // The second CDP call is the synthesized fallback source
    const fallbackSource = calls[2].args[0];
    expect(fallbackSource.name).toBe("test_src_fallback");
    expect(fallbackSource.url("kw")).toContain("site:test.test");
  });

  // #358: an api-native site: layer (SearXNG) sits between the api/CDP pair and
  // the Google CDP fallback. It exists for sources whose api endpoint refuses
  // anonymous traffic and whose CDP fallback is the SAME url (reddit_search:
  // no browser session can rescue a 403 that the Server answers pre-session).
  const apiSiteFallbackFixture = {
    site: "test.test",
    url: (kw) => `http://localhost:8888/search?q=site:test.test ${kw}`,
    parser: () => [],
    timeoutMs: 30000,
    authRequired: false,
  };

  it("#358 api 型 site: 兜底层在 CDP 跳过之后接手并短路后续层", async () => {
    const { promise, calls, events } = harness(
      {
        collectApi: async (src) =>
          src.name === "test_src_api_fallback"
            ? [{ title: "from-searxng", url: "https://www.reddit.com/r/x/comments/1/a/" }]
            : [],
      },
      {
        apiSearch: { url: (kw) => `https://api.test/q?kw=${kw}` },
        url: (kw) => `https://api.test/q?kw=${kw}`,
        // #199: this layer is read from capabilities only (it postdates the
        // rule), so the fixture declares it where enrichWithCapabilities puts
        // it in production.
        capabilities: { articles: { apiSiteFallback: apiSiteFallbackFixture } },
      },
    );
    const articles = await promise;
    expect(articles.map((a) => a.title)).toEqual(["from-searxng"]);
    expect(articles[0].source).toBe("test_src");
    // api → (cdp same-url skip, no collectCdp call) → api site: fallback → stop
    expect(calls.map((c) => c.fn)).toEqual(["collectApi", "collectApi"]);
    const fbSource = calls[1].args[0];
    expect(fbSource.name).toBe("test_src_api_fallback");
    expect(fbSource.capabilities.articles.apiSearch).toBe(apiSiteFallbackFixture);
    expect(events).toContainEqual(
      expect.objectContaining({ source: "test_src", layer: "api-site-fallback", count: 1 }),
    );
    expect(events).toContainEqual(
      expect.objectContaining({ layer: "cdp", reason: "skipped-same-url-as-api" }),
    );
  });

  it("#1240 API-only source never opens a CDP layer after an empty API", async () => {
    const { promise, calls, events } = harness(
      {},
      {
        apiOnly: true,
        apiSearch: { url: (kw) => `https://api.test/q?kw=${kw}` },
        // The registry leaves these null for apiOnly sources: no page url,
        // no extraction script, hence no CDP fallback to fall back to.
        capabilities: { articles: { apiOnly: true, url: null, articleScript: null } },
      },
    );
    const articles = await promise;
    expect(articles).toEqual([]);
    // Other downstream layers may still be consulted; the CDP layer must not.
    expect(calls.map((c) => c.fn)).not.toContain("collectCdp");
    expect(events).toContainEqual(
      expect.objectContaining({ layer: "cdp", reason: "skipped-same-url-as-api" }),
    );
  });

  it("#358 api 兜底层空结果时让位给 googleSiteFallback（顺序：api → api-site → google）", async () => {
    const { promise, calls } = harness(
      { collectCdp: async () => ({ articles: [], status: null }) },
      {
        url: () => "https://search.test/q",
        apiSearch: { url: () => "https://api.test/q" },
        capabilities: { articles: { apiSiteFallback: apiSiteFallbackFixture } },
        googleSiteFallback: {
          url: (kw) => `https://www.google.com/search?q=site:test.test+${kw}`,
          articleScript: "return [];",
        },
      },
    );
    await promise;
    expect(calls.map((c) => c.fn)).toEqual([
      "collectApi",
      "collectCdp",
      "collectApi",
      "collectCdp",
      "isPoolEligibleFn",
    ]);
    expect(calls[2].args[0].name).toBe("test_src_api_fallback");
    expect(calls[3].args[0].name).toBe("test_src_fallback");
  });

  // #292 root-cause fix: collectFromCdp reads `cap?.url ?? source.url` and
  // `cap?.articleScript ?? source.articleScript` (#199 rule — cap wins). The
  // synthesized fallback source spreads `...source` and therefore inherits the
  // ORIGINAL capabilities, which shadow the Google fallback URL/script — the
  // "Google site: fallback" silently re-scraped the original page and always
  // recorded zero-results. The synthesis must override the shadowed fields.
  it("googleSiteFallback overrides the shadowed capabilities fields (cap must not win)", async () => {
    const { promise, calls } = harness(
      { collectCdp: async () => ({ articles: [], status: null }) },
      {
        url: () => "https://search.test/q",
        googleSiteFallback: {
          url: (kw) => `https://www.google.com/search?q=site:test.test+${kw}`,
          articleScript: "return ['from-google'];",
        },
      },
      {
        // Pre-enriched source: capabilities.articles carries the original
        // url/articleScript — the shadowing trigger in production.
        capabilities: {
          articles: {
            url: (kw) => `https://original.test/q=${kw}`,
            articleScript: "return ['from-original'];",
          },
        },
      },
    );
    await promise;
    const fallbackSource = calls[1].args[0];
    const cap = fallbackSource.capabilities?.articles;
    expect((cap?.url ?? fallbackSource.url)("DeepSeek")).toContain("site:test.test");
    expect(cap?.articleScript).toBe("return ['from-google'];");
    expect(cap?.loginCheckScript).toBeNull();
    expect(cap?.needsAuth).toBe(false);
  });

  it("apiFallback carriers (x_search / mcp_grok_search #307): full chain CDP → Bigsong → end on success", async () => {
    const { promise, calls } = harness(
      {
        collectBigsong: async () => [{ title: "b", url: "u" }],
      },
      {
        apiFallback: { endpoint: "x" },
      },
    );
    const articles = await promise;
    expect(articles.map((a) => a.title)).toEqual(["b"]);
    // #292 verdict (2026-09-15) + #307 restructure: apiFallback runs at its
    // own step BEFORE the pool; the pool gate is only consulted if Bigsong
    // returned nothing, so a successful Bigsong call is never preempted by
    // generic results.
    expect(calls.map((c) => c.fn)).toEqual(["collectCdp", "collectBigsong"]);
    expect(calls.some((c) => c.fn === "searchPoolFn")).toBe(false);
    expect(calls.some((c) => c.fn === "collectMcp")).toBe(false);
  });

  // #307: pool eligibility is explicit (poolEligible flag) and no longer
  // lives inside the mcpFallback branch. This is the google_search chain
  // lock (OQ3, two-source case): CDP → pool → end — no MCP layer follows.
  it("google_search chain: poolEligible source without mcpFallback stops at the pool on empty pool", async () => {
    const { promise, calls } = harness(
      {
        searchPoolFn: async () => ({ attempts: [], articles: [] }),
        isPoolEligibleFn: () => true,
      },
      { poolEligible: true },
    );
    await promise;
    expect(calls.map((c) => c.fn)).toEqual(["collectCdp", "isPoolEligibleFn", "searchPoolFn"]);
    expect(calls.some((c) => c.fn === "collectMcp")).toBe(false);
  });

  // #305 B: the pool trajectory event carries per-engine outcomes so the run
  // fold can track pool:<engine> zero streaks in the shared ledger.
  it("pool branch records poolEngines health entries on the pool trajectory event", async () => {
    const { promise, events } = harness(
      {
        searchPoolFn: async () => ({
          attempts: [{ engine: "serper", ok: false, error: "0 results" }],
          engine: null,
          articles: [],
        }),
        isPoolEligibleFn: () => true,
      },
      { poolEligible: true },
    );
    await promise;
    const poolEvent = events.find((e) => e.layer === "pool");
    expect(poolEvent?.poolEngines).toEqual([
      { name: "pool:serper", count: 0, zeroReason: "0 results" },
    ]);
  });

  it("returns pool results directly when the pool succeeds for a poolEligible source (#307)", async () => {
    const { promise, calls } = harness(
      {
        searchPoolFn: async () => ({ attempts: [], articles: [{ title: "p", url: "u" }] }),
        isPoolEligibleFn: () => true,
      },
      { poolEligible: true },
    );
    const articles = await promise;
    expect(articles.map((a) => a.title)).toEqual(["p"]);
    expect(calls.map((c) => c.fn)).toEqual(["collectCdp", "isPoolEligibleFn", "searchPoolFn"]);
  });

  it("runs the pool before MCP for pool-eligible sources, then MCP on empty pool", async () => {
    const { promise, calls } = harness(
      {
        collectMcp: async () => [{ title: "m", url: "u" }],
        searchPoolFn: async () => ({ attempts: [], articles: [] }),
        isPoolEligibleFn: () => true,
      },
      { mcpFallback: { command: "x" } },
    );
    const articles = await promise;
    expect(articles.map((a) => a.title)).toEqual(["m"]);
    expect(calls.map((c) => c.fn)).toEqual([
      "collectCdp",
      "isPoolEligibleFn",
      "searchPoolFn",
      "collectMcp",
    ]);
  });

  it("passes news-contract opts to the pool call (#309: 7-day recency default)", async () => {
    const { promise, calls } = harness(
      {
        searchPoolFn: async () => ({ attempts: [], articles: [] }),
        isPoolEligibleFn: () => true,
      },
      { mcpFallback: { command: "x" } },
    );
    await promise;
    const poolCall = calls.find((c) => c.fn === "searchPoolFn");
    expect(poolCall.args[1]).toEqual({ news: { days: 7 } });
  });

  it("inherits the source tracking window for long-period sources (#309: 月报类 30 天)", async () => {
    const { promise, calls } = harness(
      {
        searchPoolFn: async () => ({ attempts: [], articles: [] }),
        isPoolEligibleFn: () => true,
      },
      { mcpFallback: { command: "x" }, tracking: { freshnessWindowDays: 30 } },
    );
    await promise;
    const poolCall = calls.find((c) => c.fn === "searchPoolFn");
    expect(poolCall.args[1]).toEqual({ news: { days: 30 } });
  });

  it("skips the pool for platform-specific MCP sources (direct mcpFallback)", async () => {
    const { promise, calls } = harness(
      { collectMcp: async () => [{ title: "m", url: "u" }] },
      { mcpFallback: { command: "x" } },
    );
    const articles = await promise;
    expect(articles.map((a) => a.title)).toEqual(["m"]);
    expect(calls.map((c) => c.fn)).toEqual(["collectCdp", "isPoolEligibleFn", "collectMcp"]);
  });

  it("applies useCleanTitle after collection and drops empty titles", async () => {
    const { promise } = harness(
      { collectApi: async () => [{ title: "  Title With  Spaces  ", url: "u" }] },
      { apiSearch: { url: () => "https://api.test/q" }, useCleanTitle: true },
    );
    const articles = await promise;
    expect(articles[0].title).toBe("Title With Spaces");
  });

  it("records the layer trajectory in execution order (#200 seam)", async () => {
    const { promise, events } = harness(
      {},
      { apiSearch: { url: () => "https://api.test/q" }, url: () => "https://search.test/q" },
    );
    await promise;
    expect(events.map((e) => e.layer)).toEqual(["api", "cdp"]);
    expect(events.every((e) => e.source === "test_src")).toBe(true);
    expect(events[0].reason).toBe("zero-results");
  });

  // #308: a broken extraction script surfaces as status "script-error" from
  // collectCdp — the trajectory must carry that reason (streak/quarantine
  // signal) and the chain must stay fail-open (fallback layers still run).
  it("records reason script-error from collectCdp status and keeps the fallback chain running (#308)", async () => {
    const { promise, events, calls } = harness(
      { collectCdp: async () => ({ articles: [], status: "script-error" }) },
      {
        url: () => "https://search.test/q",
        googleSiteFallback: {
          url: (kw) => `https://www.google.com/search?q=site:test.test+${kw}`,
          articleScript: "return [];",
        },
        apiFallback: { endpoint: "x" },
        mcpFallback: { command: "x" },
      },
    );
    await promise;
    const cdpEvent = events.find((e) => e.layer === "cdp");
    expect(cdpEvent.reason).toBe("script-error");
    const fbEvent = events.find((e) => e.layer === "google-fallback");
    expect(fbEvent.reason).toBe("script-error");
    // Fail-open: both CDP rounds (primary + synthesized fallback) ran, then
    // the Bigsong and MCP layers were still consulted (pool gate checked,
    // not eligible → straight to MCP).
    expect(calls.map((c) => c.fn)).toEqual([
      "collectCdp",
      "collectCdp",
      "collectBigsong",
      "isPoolEligibleFn",
      "collectMcp",
    ]);
  });
});

// ─── CDP-DOM date semantics (#309 publishedAt two-tier ruling) ───
//
// 裁决（归档 handoff §3）：publishedAt 两档制——API/RSS/pool 族 fail-closed
// 必备；CDP DOM 源在补 selector 前降级标记（不参与时效断言）。落地 = ①
// metadata.publishedTime（og meta，enrichWithMedia 已采）提升为顶层
// publishedAt（真实日期断言，经 normalizePublishedDate 归一）；② 仍无日期的
// 条目打 dateDegraded 标记——fail-closed 不造日期，标记让"无日期"显式可审计。

describe("CDP-DOM date semantics (#309 two-tier publishedAt)", () => {
  it("marks dateless CDP articles as degraded", async () => {
    const { promise } = harness({
      collectCdp: async () => ({ articles: [{ title: "t", url: "u" }], status: null }),
    });
    const articles = await promise;
    expect(articles[0].dateDegraded).toBe(true);
  });

  it("promotes metadata.publishedTime to top-level publishedAt when the article lacks one", async () => {
    const { promise } = harness({
      collectCdp: async () => ({
        articles: [
          {
            title: "t",
            url: "u",
            metadata: { publishedTime: "Wed, 10 Sep 2026 08:00:00 GMT" },
          },
        ],
        status: null,
      }),
    });
    const articles = await promise;
    expect(articles[0].publishedAt).toBe("2026-09-10T08:00:00.000Z");
    expect(articles[0].dateDegraded).toBeUndefined();
  });

  it("keeps an existing articleScript publishedAt — og meta never overwrites a DOM date", async () => {
    const { promise } = harness({
      collectCdp: async () => ({
        articles: [
          {
            title: "t",
            url: "u",
            publishedAt: "2026-09-01T00:00:00.000Z",
            metadata: { publishedTime: "Wed, 10 Sep 2025 08:00:00 GMT" },
          },
        ],
        status: null,
      }),
    });
    const articles = await promise;
    expect(articles[0].publishedAt).toBe("2026-09-01T00:00:00.000Z");
    expect(articles[0].dateDegraded).toBeUndefined();
  });

  it("marks site:-fallback results too — they are CDP DOM extractions", async () => {
    const { promise, calls } = harness(
      {
        collectCdp: (() => {
          let n = 0;
          return async () => ({
            articles: n++ === 0 ? [] : [{ title: "from-google", url: "u" }],
            status: null,
          });
        })(),
      },
      {
        url: () => "https://search.test/q",
        googleSiteFallback: {
          url: (kw) => `https://www.google.com/search?q=site:test.test+${kw}`,
          articleScript: "return [];",
        },
      },
    );
    const articles = await promise;
    expect(calls.map((c) => c.fn)).toEqual(["collectCdp", "collectCdp"]);
    expect(articles[0].dateDegraded).toBe(true);
  });

  it("site: fallback is terminal without mcpFallback — pool and MCP are never consulted", async () => {
    const { promise, calls } = harness(
      {
        collectCdp: (() => {
          let n = 0;
          return async () => ({
            articles: n++ === 0 ? [] : [{ title: "from-google", url: "u" }],
            status: null,
          });
        })(),
        isPoolEligibleFn: () => {
          throw new Error("pool gate must not be reached after site: promotion");
        },
        collectMcp: async () => {
          throw new Error("MCP must not be reached after site: promotion");
        },
        searchPoolFn: async () => {
          throw new Error("pool must not be reached after site: promotion");
        },
      },
      {
        url: () => "https://search.test/q",
        googleSiteFallback: {
          url: (kw) => `https://www.google.com/search?q=site:test.test+${kw}`,
          articleScript: "return [];",
        },
      },
    );
    const articles = await promise;
    expect(articles.map((a) => a.title)).toEqual(["from-google"]);
    expect(calls.map((c) => c.fn)).toEqual(["collectCdp", "collectCdp"]);
  });
});

describe("#1693 searxng sidecar availability", () => {
  function searxSource() {
    return baseSource({
      name: "searxng_search",
      label: "SearXNG",
      apiSearch: { url: (kw) => `http://localhost:8888/search?q=${kw}` },
    });
  }

  it("skips the source and records service-unavailable when the sidecar cannot start", async () => {
    const events = [];
    const articles = await collectFromSource(searxSource(), "kw", (e) => events.push(e), {
      ensureSearxngFn: async () => ({ ok: false, reason: "colima-not-running" }),
      collectApi: async () => {
        throw new Error("API layer must not run when the local service is down");
      },
      collectCdp: async () => {
        throw new Error("CDP layer must not run when the local service is down");
      },
      probeFn: async () => ({ httpStatus: null, finalUrl: null }),
    });
    expect(articles).toEqual([]);
    expect(events).toEqual([
      {
        source: "searxng_search",
        layer: "service",
        count: null,
        reason: "service-unavailable",
        ensureReason: "colima-not-running",
      },
    ]);
  });

  it("treats an ensure that threw as service-unavailable, not a collection failure", async () => {
    const events = [];
    const articles = await collectFromSource(searxSource(), "kw", (e) => events.push(e), {
      ensureSearxngFn: async () => {
        throw new Error("boom");
      },
      collectApi: async () => [{ title: "must-not-run", url: "https://example.test/x" }],
      probeFn: async () => ({ httpStatus: null, finalUrl: null }),
    });
    expect(articles).toEqual([]);
    expect(events[0]).toMatchObject({
      reason: "service-unavailable",
      ensureReason: "ensure-threw",
    });
  });

  it("collects normally when the sidecar is already up", async () => {
    const articles = await collectFromSource(searxSource(), "kw", null, {
      ensureSearxngFn: async () => ({ ok: true, started: false }),
      collectApi: async () => [{ title: "ok", url: "https://example.test/1" }],
      probeFn: async () => ({ httpStatus: null, finalUrl: null }),
    });
    expect(articles.map((a) => a.title)).toEqual(["ok"]);
  });

  it("still collects when auto-start is disabled (benign opt-out, #1693)", async () => {
    const events = [];
    const articles = await collectFromSource(searxSource(), "kw", (e) => events.push(e), {
      ensureSearxngFn: async () => ({ ok: false, skipped: true, reason: "auto-start-disabled" }),
      collectApi: async () => [{ title: "manually managed", url: "https://example.test/2" }],
      probeFn: async () => ({ httpStatus: null, finalUrl: null }),
    });
    expect(articles.map((a) => a.title)).toEqual(["manually managed"]);
    expect(events.some((e) => e.reason === "service-unavailable")).toBe(false);
  });
});
