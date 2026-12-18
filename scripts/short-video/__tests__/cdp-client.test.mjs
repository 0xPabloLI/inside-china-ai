import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

// vi.hoisted runs before vi.mock hoisting, so variables are available in mock factories
const { mockSpawn, mockHomedir, mockExistsSync, mockOpenSync, mockCloseSync, mockLstatSync } =
  vi.hoisted(() => ({
    mockSpawn: vi.fn(),
    mockHomedir: vi.fn(() => "/fake/home"),
    mockExistsSync: vi.fn(() => false),
    mockOpenSync: vi.fn(() => 999),
    mockCloseSync: vi.fn(),
    // Default: path does not exist at all (lstat throws) — not a dangling symlink.
    mockLstatSync: vi.fn(() => {
      const e = new Error("ENOENT: no such file or directory, lstat");
      e.code = "ENOENT";
      throw e;
    }),
  }));

vi.mock("node:child_process", () => ({
  spawn: (...args) => mockSpawn(...args),
}));

vi.mock("node:os", () => ({
  homedir: mockHomedir,
  hostname: () => "localhost",
  platform: () => "darwin",
}));

vi.mock("node:fs", () => ({
  existsSync: mockExistsSync,
  openSync: mockOpenSync,
  closeSync: mockCloseSync,
  lstatSync: mockLstatSync,
}));

import {
  cdpNewTab,
  cdpEval,
  cdpCloseTab,
  waitForPageLoad,
  extractFromTab,
  evalInTab,
  checkLogin,
  findCdpProxyScript,
  ensureCdpProxy,
  CDP_BASE,
  ScriptError,
  isCdpTransportError,
} from "../lib/cdp-client.mjs";

// #89 P0: the per-domain rate limiter is unit-tested separately
// (rate-limiter.test.mjs). Keep these integration tests free of real waits
// and state writes via the escape hatch.
vi.stubEnv("RATE_LIMITER_DISABLED", "1");

// ─── Helpers ───

function mockFetchResponse(data) {
  return {
    ok: true,
    status: 200,
    json: vi.fn().mockResolvedValue(data),
    text: vi.fn().mockResolvedValue(typeof data === "string" ? data : JSON.stringify(data)),
  };
}

// ─── cdpNewTab ───

describe("cdpNewTab", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("S1: creates tab via POST and returns targetId", async () => {
    global.fetch.mockResolvedValue(mockFetchResponse({ targetId: "tab_abc123" }));

    const tabId = await cdpNewTab("https://example.com");
    expect(tabId).toBe("tab_abc123");
    expect(global.fetch).toHaveBeenCalledWith(
      `${CDP_BASE}/new`,
      expect.objectContaining({
        method: "POST",
        body: "https://example.com",
      }),
    );
  });

  it("S3: URL with query params is passed as POST body without truncation", async () => {
    global.fetch.mockResolvedValue(mockFetchResponse({ targetId: "tab_xyz" }));
    const urlWithQuery = "https://xhs.com/explore/abc?xsec_token=ABC&type=normal";
    const tabId = await cdpNewTab(urlWithQuery);
    expect(tabId).toBe("tab_xyz");
    const call = global.fetch.mock.calls[0];
    expect(call[0]).toBe(`${CDP_BASE}/new`);
    expect(call[1].method).toBe("POST");
    expect(call[1].body).toBe(urlWithQuery);
  });

  it("S1b: throws when no targetId returned", async () => {
    global.fetch.mockResolvedValue(mockFetchResponse({ error: "Failed" }));

    await expect(cdpNewTab("https://example.com")).rejects.toThrow(/Failed to create tab/);
  });
});

// ─── cdpEval ───

describe("cdpEval", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns eval response JSON", async () => {
    const evalResult = { result: { value: "complete" } };
    global.fetch.mockResolvedValue(mockFetchResponse(evalResult));

    const result = await cdpEval("tab_123", "document.readyState");
    expect(result).toEqual(evalResult);
    expect(global.fetch).toHaveBeenCalledWith(
      `${CDP_BASE}/eval?target=tab_123`,
      expect.objectContaining({
        method: "POST",
        body: "document.readyState",
      }),
    );
  });
});

// ─── cdpCloseTab ───

describe("cdpCloseTab", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("S3: closes tab without throwing", async () => {
    global.fetch.mockResolvedValue(mockFetchResponse({ ok: true }));

    await expect(cdpCloseTab("tab_123")).resolves.toBeUndefined();
    expect(global.fetch).toHaveBeenCalledWith(`${CDP_BASE}/close?target=tab_123`);
  });

  it("S3b: does not throw when fetch fails", async () => {
    global.fetch.mockRejectedValue(new Error("Connection refused"));

    await expect(cdpCloseTab("tab_123")).resolves.toBeUndefined();
  });
});

// ─── waitForPageLoad ───

describe("waitForPageLoad", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("S1: returns true when readyState is complete", async () => {
    global.fetch.mockResolvedValue(mockFetchResponse({ result: { value: "complete" } }));

    const loaded = await waitForPageLoad("tab_123");
    expect(loaded).toBe(true);
  });

  it("S1b: returns true when readyState is interactive", async () => {
    global.fetch.mockResolvedValue(mockFetchResponse({ result: { value: "interactive" } }));

    const loaded = await waitForPageLoad("tab_123");
    expect(loaded).toBe(true);
  });

  it("S1c: returns false when readyState never becomes complete", async () => {
    global.fetch.mockResolvedValue(mockFetchResponse({ result: { value: "loading" } }));

    const loaded = await waitForPageLoad("tab_123", 1); // 1 retry
    expect(loaded).toBe(false);
  });

  it("S1d: returns false when cdpEval throws", async () => {
    global.fetch.mockRejectedValue(new Error("Tab not found"));

    const loaded = await waitForPageLoad("tab_123", 1);
    expect(loaded).toBe(false);
  });
});

// ─── extractFromTab ───

describe("extractFromTab", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("S1: returns array from eval response", async () => {
    const articles = [{ title: "Article 1" }, { title: "Article 2" }];
    global.fetch.mockResolvedValue(mockFetchResponse({ result: { value: articles } }));

    const result = await extractFromTab("tab_123", "return [{title: 'Article 1'}]");
    expect(result).toHaveLength(2);
    expect(result[0].title).toBe("Article 1");
  });

  it("S1b: handles response.value directly (no result wrapper)", async () => {
    const articles = [{ title: "Direct" }];
    global.fetch.mockResolvedValue(mockFetchResponse({ value: articles }));

    const result = await extractFromTab("tab_123", "return []");
    expect(result).toHaveLength(1);
    expect(result[0].title).toBe("Direct");
  });

  it("S1c: parses JSON string response into array", async () => {
    const articles = [{ title: "Parsed" }];
    global.fetch.mockResolvedValue(
      mockFetchResponse({ result: { value: JSON.stringify(articles) } }),
    );

    const result = await extractFromTab("tab_123", "return ''");
    expect(result).toHaveLength(1);
    expect(result[0].title).toBe("Parsed");
  });

  it("S3 (#308): propagates transport errors instead of swallowing them into []", async () => {
    global.fetch.mockRejectedValue(new Error("Connection lost"));

    await expect(extractFromTab("tab_123", "return []")).rejects.toThrow("Connection lost");
  });

  it("S3b (#308): throws ScriptError when the proxy reports a page-script exception", async () => {
    // cdp-proxy /eval answers HTTP 400 {error} for a throwing page script —
    // the error text must surface as a typed ScriptError, never as a silent [].
    global.fetch.mockResolvedValue(
      mockFetchResponse({
        error: "ReferenceError: foo is not defined\n    at <anonymous>:1:1",
      }),
    );

    const err = await extractFromTab("tab_123", "return []").catch((e) => e);
    expect(err).toBeInstanceOf(ScriptError);
    expect(err.name).toBe("ScriptError");
    expect(err.message).toContain("foo is not defined");
  });

  it("S3b: returns empty array when response is not array or JSON", async () => {
    global.fetch.mockResolvedValue(mockFetchResponse({ result: { value: "some random text" } }));

    const result = await extractFromTab("tab_123", "return ''");
    expect(result).toEqual([]);
  });

  it("S3c: returns empty array when response is null", async () => {
    global.fetch.mockResolvedValue(mockFetchResponse({ result: { value: null } }));

    const result = await extractFromTab("tab_123", "return null");
    expect(result).toEqual([]);
  });

  it("wraps script in IIFE", async () => {
    global.fetch.mockResolvedValue(mockFetchResponse({ result: { value: [] } }));

    await extractFromTab("tab_123", "return []");

    const call = global.fetch.mock.calls[0];
    expect(call[1].body).toContain("(async function(){");
    expect(call[1].body).toContain("})()");
  });
});

// ─── evalInTab (#945) ───

describe("evalInTab", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("S945a (#945): returns a null result as null, not as the proxy envelope", async () => {
    // Both proxy shapes: the proxy's own { value } answer and a CDP
    // passthrough { result: { value } }.
    global.fetch.mockResolvedValue(mockFetchResponse({ value: null }));
    expect(await evalInTab("tab_123", "return null")).toBeNull();

    global.fetch.mockResolvedValue(mockFetchResponse({ result: { value: null } }));
    expect(await evalInTab("tab_123", "return null")).toBeNull();
  });

  it("S945b (#945): returns an object value unchanged instead of narrowing it to []", async () => {
    const media = {
      images: { "https://publisher.example/a": "https://publisher.example/a.jpg" },
      videos: { _page: ["https://video.example/1.mp4"] },
      metadata: { ogImage: "https://publisher.example/og.jpg" },
    };
    global.fetch.mockResolvedValue(mockFetchResponse({ value: media }));

    const result = await evalInTab("tab_123", "return {}");
    expect(result).toEqual(media);
  });

  it("S945c (#945): parses a JSON-stringified object (proxy serialization)", async () => {
    const media = { images: {}, videos: {}, metadata: { publishedTime: "2026-10-15T00:00:00Z" } };
    global.fetch.mockResolvedValue(mockFetchResponse({ value: JSON.stringify(media) }));

    const result = await evalInTab("tab_123", "return {}");
    expect(result).toEqual(media);
  });

  it("S945d (#945): leaves a non-JSON string as-is", async () => {
    global.fetch.mockResolvedValue(mockFetchResponse({ value: "some random text" }));

    expect(await evalInTab("tab_123", "return ''")).toBe("some random text");
  });

  it("S945e (#945): returns undefined for a script that returned undefined", async () => {
    // CDP's RemoteObject for undefined carries no value field, so the proxy
    // answers with its raw result envelope.
    global.fetch.mockResolvedValue(
      mockFetchResponse({ result: { type: "undefined", description: "undefined" } }),
    );

    expect(await evalInTab("tab_123", "return undefined")).toBeUndefined();
  });

  it("S945f (#945): throws ScriptError when the page script throws", async () => {
    global.fetch.mockResolvedValue(
      mockFetchResponse({ error: "SyntaxError: Invalid regular expression flags" }),
    );

    const err = await evalInTab("tab_123", "return {}").catch((e) => e);
    expect(err).toBeInstanceOf(ScriptError);
    expect(err.message).toContain("Invalid regular expression flags");
    expect(err.transient).toBe(false);
  });

  it("marks a proxy eval timeout as a transient ScriptError, not a broken script", async () => {
    // cdp-proxy answers a timed-out sendCDP with HTTP 500 {error:"CDP 命令超时: Runtime.evaluate"}
    // — same envelope as a page-script throw, but the script is not at fault.
    global.fetch.mockResolvedValue(mockFetchResponse({ error: "CDP 命令超时: Runtime.evaluate" }));

    const err = await evalInTab("tab_123", "return []").catch((e) => e);
    expect(err).toBeInstanceOf(ScriptError);
    expect(err.transient).toBe(true);
    expect(err.message).toContain("CDP 命令超时");
  });

  it("classifies only proxy transport errors as transient", () => {
    expect(isCdpTransportError("CDP 命令超时: Runtime.evaluate")).toBe(true);
    expect(isCdpTransportError("WebSocket 未连接")).toBe(true);
    expect(isCdpTransportError("连接失败")).toBe(true);
    expect(isCdpTransportError("ReferenceError: foo is not defined")).toBe(false);
    expect(isCdpTransportError("")).toBe(false);
    expect(isCdpTransportError(undefined)).toBe(false);
  });
});

// The array contract the 17 CDP article scripts depend on stays with
// extractFromTab even though evalInTab now returns the raw value.
describe("extractFromTab keeps its array narrowing (#945)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("S945g (#945): narrows an object return value to []", async () => {
    global.fetch.mockResolvedValue(mockFetchResponse({ value: { images: {} } }));

    expect(await extractFromTab("tab_123", "return {}")).toEqual([]);
  });
});

// ─── checkLogin ───

describe("checkLogin", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("S4: returns 'ok' when no loginCheckScript provided", async () => {
    const result = await checkLogin("tab_123", null);
    expect(result).toBe("ok");
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("S4b: returns 'need_login' when script returns it", async () => {
    global.fetch.mockResolvedValue(mockFetchResponse({ result: { value: "need_login" } }));

    const result = await checkLogin("tab_123", "return 'need_login'");
    expect(result).toBe("need_login");
  });

  it("S4c: returns 'captcha' when script returns it", async () => {
    global.fetch.mockResolvedValue(mockFetchResponse({ result: { value: "captcha" } }));

    const result = await checkLogin("tab_123", "return 'captcha'");
    expect(result).toBe("captcha");
  });

  it("S4d: returns 'ok' when eval throws", async () => {
    global.fetch.mockRejectedValue(new Error("Tab closed"));

    const result = await checkLogin("tab_123", "return 'ok'");
    expect(result).toBe("ok");
  });

  it("wraps loginCheckScript in IIFE", async () => {
    global.fetch.mockResolvedValue(mockFetchResponse({ result: { value: "ok" } }));

    await checkLogin("tab_123", "return 'ok'");

    const call = global.fetch.mock.calls[0];
    expect(call[1].body).toContain("(async function(){");
    expect(call[1].body).toContain("})()");
  });

  it("#346: evalFn seam runs the script and reads its return value", async () => {
    // The seam is what lets the registry contract test call the REAL checkLogin
    // against a sandboxed page script instead of re-implementing the wrapper.
    const seen = [];
    const status = await checkLogin(
      "tab_123",
      "var body='hi'; return body === 'hi' ? 'need_login' : 'ok'",
      {
        evalFn: async (tabId, wrapped) => {
          seen.push({ tabId, wrapped });
          return { result: { value: "need_login" } };
        },
      },
    );
    expect(status).toBe("need_login");
    expect(seen[0].tabId).toBe("tab_123");
    expect(seen[0].wrapped).toContain("(async function(){");
  });

  it("#346: an expression-statement script yields 'ok' — the dead-gate shape", async () => {
    // Regression anchor for the half of #346 that was not about ordering: the
    // four registry gates only *evaluated* a status expression, so the IIFE
    // returned undefined and the `|| "ok"` fallback silenced the gate.
    const status = await checkLogin("tab_123", "var body='请先登录'; body ? 'need_login' : 'ok'", {
      evalFn: async (_tabId, wrapped) => ({
        result: { value: await new Function(`return ${wrapped}`)() },
      }),
    });
    expect(status).toBe("ok");
  });
});

// ─── findCdpProxyScript ───

describe("findCdpProxyScript", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("S3: returns null when no candidate path exists", () => {
    mockExistsSync.mockReturnValue(false);
    mockHomedir.mockReturnValue("/fake/home");

    const result = findCdpProxyScript();
    expect(result).toBeNull();
  });

  it("S3b: returns path when cdp-proxy.mjs found only in the global skill dir", () => {
    const fakeHome = "/fake/home";
    mockHomedir.mockReturnValue(fakeHome);
    const expectedPath = `${fakeHome}/.agents/skills/web-access/scripts/cdp-proxy.mjs`;
    mockExistsSync.mockImplementation((p) => p === expectedPath);

    const result = findCdpProxyScript();
    expect(result).toBe(expectedPath);
  });

  it("S3c: dangling repo-local symlink (uninitialized submodule) → null + loud error, never the stale global fallback", () => {
    // skills → submodule (2026-09-27): skills/web-access is a symlink into the
    // skills/shared submodule. Without `git submodule update --init` (fresh
    // clone, CI) it dangles. Falling through to the global ~/.agents copy would
    // silently launch a stale proxy — the 2026-09-23 divergence failure mode.
    const repoLink = join(
      dirname(fileURLToPath(import.meta.url)),
      "..",
      "..",
      "..",
      "skills",
      "web-access",
      "scripts",
      "cdp-proxy.mjs",
    );
    const globalPath = join(
      "/fake/home",
      ".agents",
      "skills",
      "web-access",
      "scripts",
      "cdp-proxy.mjs",
    );
    mockHomedir.mockReturnValue("/fake/home");
    mockLstatSync.mockImplementation((p) => {
      if (p === repoLink) return { isSymbolicLink: () => true };
      const e = new Error("ENOENT");
      e.code = "ENOENT";
      throw e;
    });
    // The global copy exists — the guard must still refuse it.
    mockExistsSync.mockImplementation((p) => p === globalPath);
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = findCdpProxyScript();

    expect(result).toBeNull();
    expect(errSpy).toHaveBeenCalledWith(expect.stringContaining("dangling symlink"));
  });

  it("prefers the repo-local copy when both exist (2026-09-23 divergence fix)", () => {
    // The two copies are not the same file. The repo's own copy carries this
    // repo's proxy fixes (#273 concurrency guard, #308 exceptionDetails-first);
    // ~/.agents/skills holds whatever the global skill install last left there
    // (measured 2026-09-23: 105 diff lines apart). Global-first meant the
    // health-check and production paths silently launched a *stale* proxy while
    // cdp-preflight launched the current one — same repo, two proxies.
    const fakeHome = "/fake/home";
    mockHomedir.mockReturnValue(fakeHome);
    const globalPath = `${fakeHome}/.agents/skills/web-access/scripts/cdp-proxy.mjs`;
    // Built with the same join() composition the module uses, so the `..`
    // segments match literally.
    const libDir = join(dirname(fileURLToPath(import.meta.url)), "..", "lib");
    const repoLocal = join(
      libDir,
      "..",
      "..",
      "..",
      "skills",
      "web-access",
      "scripts",
      "cdp-proxy.mjs",
    );
    mockExistsSync.mockImplementation((p) => p === globalPath || p === repoLocal);

    expect(findCdpProxyScript()).toBe(repoLocal);
  });
});

// ─── ensureCdpProxy ───

describe("ensureCdpProxy", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", vi.fn());
    mockSpawn.mockReset();
    mockExistsSync.mockReturnValue(false); // default: not found
    mockHomedir.mockReturnValue("/fake/home");
    mockOpenSync.mockReturnValue(999);
    mockCloseSync.mockReturnValue(undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("S1: returns true immediately when proxy already running", async () => {
    global.fetch.mockResolvedValue(mockFetchResponse([{ targetId: "tab_1" }]));

    const result = await ensureCdpProxy({ maxRetries: 1, intervalMs: 0 });
    expect(result).toBe(true);
    expect(mockSpawn).not.toHaveBeenCalled();
  });

  it("S1b: returns true when /targets returns non-ok but /health says connected", async () => {
    // /targets returns error but proxy process is running (edge case)
    global.fetch.mockResolvedValue({ ok: false, status: 502, json: () => Promise.resolve({}) });

    const result = await ensureCdpProxy({ maxRetries: 1, intervalMs: 0 });
    expect(result).toBe(false); // Can't verify proxy is actually working
  });
  it("S3: returns false when cdp-proxy.mjs not found in any path", async () => {
    global.fetch.mockRejectedValue(new Error("ECONNREFUSED"));
    mockExistsSync.mockReturnValue(false);
    mockHomedir.mockReturnValue("/fake/home");

    const result = await ensureCdpProxy({ maxRetries: 1, intervalMs: 0 });
    expect(result).toBe(false);
    expect(mockSpawn).not.toHaveBeenCalled();
  });

  it("S4: returns false when proxy starts but health check times out", async () => {
    global.fetch.mockRejectedValue(new Error("ECONNREFUSED"));
    mockHomedir.mockReturnValue("/fake/home");
    mockExistsSync.mockReturnValue(true);

    const mockChild = {
      unref: vi.fn(),
      on: vi.fn(),
      pid: 12345,
    };
    mockSpawn.mockReturnValue(mockChild);

    const result = await ensureCdpProxy({ maxRetries: 2, intervalMs: 0 });
    expect(result).toBe(false);
    expect(mockSpawn).toHaveBeenCalledTimes(1);
  });

  it("S2: spawns proxy and returns true when /targets becomes available", async () => {
    let callCount = 0;
    global.fetch.mockImplementation(() => {
      callCount++;
      if (callCount === 1) throw new Error("ECONNREFUSED");
      return Promise.resolve(mockFetchResponse([{ targetId: "tab_1" }]));
    });

    mockHomedir.mockReturnValue("/fake/home");
    mockExistsSync.mockReturnValue(true);

    const mockChild = { unref: vi.fn(), on: vi.fn(), pid: 12345 };
    mockSpawn.mockReturnValue(mockChild);

    const result = await ensureCdpProxy({ maxRetries: 5, intervalMs: 0 });
    expect(result).toBe(true);
    expect(mockSpawn).toHaveBeenCalledTimes(1);
  });
});
