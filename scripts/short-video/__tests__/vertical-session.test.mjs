import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadPlatformConfig } from "../lib/vertical-platforms.mjs";
import {
  buildTakeoverPlan,
  buildYtdlpMetadataArgs,
  classifySessionFailure,
  cookieArgs,
  enrichYtdlpCandidates,
  fetchCdpListing,
  parseYtdlpVideoMetadata,
  probeSession,
  resolveSessionCookie,
} from "../lib/vertical-session.mjs";

const config = loadPlatformConfig();
const fixture = JSON.parse(
  readFileSync(new URL("./fixtures/vertical-platforms/tiktok-ytdlp.json", import.meta.url), "utf8"),
);

function fakeTabDeps(overrides = {}) {
  const calls = { closed: [], navigated: [] };
  const deps = {
    cdpNewTab: async (url) => {
      calls.navigated.push(url);
      return "tab-1";
    },
    cdpCloseTab: async (tabId) => {
      calls.closed.push(tabId);
    },
    waitForPageLoad: async () => true,
    checkLogin: async () => "ok",
    detectAntiBot: async () => null,
    evalInTab: async (tabId, script) =>
      String(script).includes("textLength")
        ? { title: "TikTok profile", textLength: 40, anchors: 8 }
        : "TikTok profile",
    sleep: async () => {},
    ...overrides,
  };
  return { deps, calls };
}

describe("session cookie resolution", () => {
  it("reads the platform cookie source from config", () => {
    const cookie = resolveSessionCookie("tiktok", config, { env: {}, exists: () => true });
    expect(cookie).toMatchObject({ kind: "browser", present: true });
    expect(cookie.value).toContain("chrome:");
    expect(cookie.value).toContain("chrome-tiktok-profile");
  });

  it("lets an env override win and records a missing profile", () => {
    const cookie = resolveSessionCookie("tiktok", config, {
      env: { YTDLP_TIKTOK_COOKIE_SOURCE: "firefox:/tmp/tiktok-profile" },
      exists: () => false,
    });
    expect(cookie).toMatchObject({
      kind: "browser",
      value: "firefox:/tmp/tiktok-profile",
      present: false,
    });
  });

  it("prefers an explicit Netscape cookie file", () => {
    const withFile = {
      ...config,
      platforms: {
        ...config.platforms,
        tiktok: {
          ...config.platforms.tiktok,
          session: { ...config.platforms.tiktok.session, cookie_file: "/tmp/tiktok.cookies.txt" },
        },
      },
    };
    expect(
      resolveSessionCookie("tiktok", withFile, {
        env: {},
        exists: (file) => file.endsWith(".txt"),
      }),
    ).toMatchObject({ kind: "file", value: "/tmp/tiktok.cookies.txt", present: true });
  });

  it("builds the matching yt-dlp argv fragment", () => {
    expect(cookieArgs({ kind: "file", value: "/tmp/x.txt" })).toEqual(["--cookies", "/tmp/x.txt"]);
    expect(cookieArgs({ kind: "browser", value: "chrome:/tmp/profile" })).toEqual([
      "--cookies-from-browser",
      "chrome:/tmp/profile",
    ]);
    expect(cookieArgs(null)).toEqual([]);
  });
});

describe("human takeover plan", () => {
  it("hands the page to a human without a captcha solver", () => {
    const plan = buildTakeoverPlan({
      platform: "tiktok",
      source: { url: "https://www.tiktok.com/@unitree" },
      config,
      entityQuery: "Unitree",
      need: "factory line",
      limit: 3,
      clipSeconds: 6,
    });
    expect(plan).toMatchObject({
      platform: "tiktok",
      status: "manual_takeover_required",
      access: "login_required",
      login: "cdp_profile",
      url: "https://www.tiktok.com/@unitree",
    });
    expect(plan.methods).toEqual(["ytdlp_cookies", "cdp_profile", "manual"]);
    expect(plan.resume_command).toContain("--manual-ready");
    expect(plan.resume_command).toContain("--platform tiktok");
    expect(plan.resume_command).toContain("'Unitree'");
    expect(plan.resume_command).toContain("'factory line'");
    expect(plan.steps.join(" ")).toContain("does not solve, bypass or replay a captcha");
  });

  it("works at platform level before a source is registered", () => {
    const plan = buildTakeoverPlan({ platform: "douyin", config });
    expect(plan.url).toBe("https://www.douyin.com/");
    expect(plan.resume_command).toContain("--platform douyin");
    expect(plan.resume_command).not.toContain("--entity");
  });
});

describe("session failure classification", () => {
  it("maps challenges, rate limits, login walls and blocks", () => {
    expect(classifySessionFailure("Please wait...")).toBe("blocked");
    expect(classifySessionFailure("Security Verification captcha")).toBe("blocked");
    expect(classifySessionFailure("HTTP Error 429: Too Many Requests")).toBe("rate_limited");
    expect(classifySessionFailure("Log in to continue")).toBe("login_required");
    expect(classifySessionFailure("HTTP Error 412: Precondition Failed")).toBe("blocked");
    expect(classifySessionFailure("socket timeout")).toBe("session_failed");
  });
});

describe("session probe", () => {
  it("accepts a clean page and closes the tab", async () => {
    const { deps, calls } = fakeTabDeps();
    const result = await probeSession({
      platform: "tiktok",
      source: { url: "https://www.tiktok.com/@unitree" },
      config,
      deps,
    });
    expect(result).toMatchObject({ ok: true, status: "ok", title: "TikTok profile" });
    expect(calls.navigated).toEqual(["https://www.tiktok.com/@unitree"]);
    expect(calls.closed).toEqual(["tab-1"]);
  });

  it("returns a takeover result for a captcha instead of retrying", async () => {
    const { deps, calls } = fakeTabDeps({ checkLogin: async () => "captcha" });
    const result = await probeSession({
      platform: "tiktok",
      source: { url: "https://www.tiktok.com/@unitree" },
      config,
      deps,
    });
    expect(result).toMatchObject({ ok: false, status: "blocked" });
    expect(result.reason).toContain("captcha");
    expect(calls.closed).toEqual(["tab-1"]);
  });

  it("turns a login wall into login_required", async () => {
    const { deps } = fakeTabDeps({ checkLogin: async () => "need_login" });
    const result = await probeSession({
      platform: "douyin",
      source: { url: "https://www.douyin.com/user/demo" },
      config,
      deps,
    });
    expect(result).toMatchObject({ ok: false, status: "login_required" });
  });

  it("rejects a Chrome network error page instead of calling it clean", async () => {
    const { deps } = fakeTabDeps({
      evalInTab: async () => ({
        title: "www.tiktok.com",
        url: "chrome-error://chromewebdata/",
        text: "This site can’t be reached",
        textLength: 182,
        anchors: 1,
      }),
    });
    const result = await probeSession({
      platform: "tiktok",
      source: { url: "https://www.tiktok.com/@unitree" },
      config,
      deps,
    });
    expect(result).toMatchObject({ ok: false, status: "unavailable" });
  });
});

describe("CDP DOM fallback", () => {
  it("collects only video links and canonicalizes them", async () => {
    const { deps, calls } = fakeTabDeps({
      evalInTab: async (tabId, script) =>
        String(script).includes("textLength")
          ? { title: "Unitree Robotics", textLength: 120, anchors: 3 }
          : {
              title: "Unitree Robotics",
              entries: [
                {
                  url: "https://www.tiktok.com/@unitree/video/7412345678901234567?is_from_webapp=1",
                  title: "G1 warehouse shift",
                },
                { url: "https://www.tiktok.com/@unitree", title: "profile" },
                {
                  url: "https://www.tiktok.com/@unitree/video/7412345678901234567",
                  title: "duplicate",
                },
              ],
            },
    });
    const result = await fetchCdpListing({
      platform: "tiktok",
      source: { url: "https://www.tiktok.com/@unitree" },
      maxCandidates: 10,
      config,
      deps,
    });
    expect(result.ok).toBe(true);
    expect(result.listing.entries).toHaveLength(1);
    expect(result.listing.entries[0]).toMatchObject({
      video_id: "7412345678901234567",
      title: "G1 warehouse shift",
      url: "https://www.tiktok.com/@unitree/video/7412345678901234567",
      metadata_source: "cdp_dom",
    });
    expect(calls.closed).toEqual(["tab-1"]);
  });

  it("fails closed when the page still has a challenge", async () => {
    const { deps } = fakeTabDeps({ detectAntiBot: async () => "captcha" });
    const result = await fetchCdpListing({
      platform: "douyin",
      source: { url: "https://www.douyin.com/user/demo" },
      config,
      deps,
    });
    expect(result).toMatchObject({ ok: false, status: "blocked" });
  });
});

describe("per-video metadata enrichment", () => {
  it("merges platform metadata and keeps one failure on its row", async () => {
    const listing = {
      entries: [
        { video_id: "one", title: "first", url: "https://www.tiktok.com/@u/video/1" },
        { video_id: "two", title: "second", url: "https://www.tiktok.com/@u/video/2" },
      ],
    };
    const result = await enrichYtdlpCandidates(listing, {
      platform: "tiktok",
      limit: 2,
      fetchMetadata: async (entry) =>
        entry.video_id === "one"
          ? { ok: true, metadata: { ...fixture, title: "G1 warehouse shift" } }
          : { ok: false, error: "HTTP 429" },
      sleep: async () => {},
    });
    expect(result.metadata_fetched).toBe(1);
    expect(result.metadata_failed).toBe(1);
    expect(result.entries[0]).toMatchObject({
      title: "G1 warehouse shift",
      duration_s: 22.4,
      width: 1080,
      height: 1920,
      metadata_source: "ytdlp",
    });
    expect(result.entries[1].metadata_error).toBe("HTTP 429");
  });

  it("builds a single-video metadata command with cookies", () => {
    expect(
      buildYtdlpMetadataArgs({
        url: "https://www.tiktok.com/@u/video/1",
        cookie: { kind: "file", value: "/tmp/cookies.txt" },
      }),
    ).toEqual(
      expect.arrayContaining([
        "--cookies",
        "/tmp/cookies.txt",
        "--no-playlist",
        "--dump-single-json",
      ]),
    );
  });

  it("parses a yt-dlp payload through the platform parser", () => {
    expect(parseYtdlpVideoMetadata("tiktok", JSON.stringify(fixture), config)).toMatchObject({
      ok: true,
      metadata: { video_id: "7412345678901234567", height: 1920 },
    });
    expect(parseYtdlpVideoMetadata("tiktok", "{", config)).toMatchObject({ ok: false });
  });
});
