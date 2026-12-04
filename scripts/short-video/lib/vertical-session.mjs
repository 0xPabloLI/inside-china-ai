/**
 * vertical-session.mjs — human-assisted access for the 2C vertical supply
 * (#1711 2C-6).
 *
 * 2B measured three platform access walls:
 *   - TikTok: "Please wait..." bot challenge on the automation profile;
 *   - Douyin: 502 through the proxy, JS challenge shell on direct;
 *   - Xiaohongshu: local 20/h CDP cap, then a security-verification captcha.
 *
 * This module does not solve or bypass any challenge. It gives the harvester a
 * supported way to *hand the page to a human*, reuse the resulting browser
 * session, and fail closed when the challenge is still present.
 *
 * Two access methods are exposed:
 *   1. `ytdlp_cookies` — yt-dlp's own extractor with a user-provided cookie
 *      file or browser profile;
 *   2. `cdp_profile` — the local Chrome automation profile through the CDP
 *      proxy (bounded DOM read, no scrolling, no full-channel walk).
 *
 * Both are gated by `probeSession()`: the page must be clean before any
 * listing/download starts. A captcha/anti-bot hit returns a takeover plan.
 */
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { cdpCloseTab, cdpNewTab, detectAntiBot, evalInTab } from "./cdp-client.mjs";
import { getPlatform, parseMetadata, parseSourceUrl } from "./vertical-platforms.mjs";
import { YTDLP_BROWSER_UA } from "./ytdlp-guard.mjs";
import { shellQuote } from "./shell-quote.mjs";

const TAKEOVER_STATUS = Object.freeze({
  REQUIRED: "manual_takeover_required",
  READY: "manual_session_ready",
});

/** Login/challenge probe used only on a human-opened automation profile. */
const LOGIN_CHECK_SCRIPT = `
  return (() => {
    const title = document.title || "";
    const h1 = document.querySelector("h1")?.innerText || "";
    const body = (document.body?.innerText || "").slice(0, 5000);
    const text = [title, h1, body].filter(Boolean).join(" ");
    if (/Please wait|安全验证|人机验证|验证码|captcha|verify you are human|unusual traffic/i.test(text)) {
      return "captcha";
    }
    if (/登录后查看|请先登录|扫码登录|Log in to|Sign in to/i.test(text)) {
      return "need_login";
    }
    return "ok";
  })();
`;

const PAGE_SNAPSHOT_SCRIPT = `
  return {
    title: document.title || "",
    url: location.href || "",
    text: (document.body?.innerText || "").trim().slice(0, 300),
    textLength: (document.body?.innerText || "").trim().length,
    anchors: document.querySelectorAll("a[href]").length,
  };
`;

const PAGE_ERROR_RE =
  /can.t be reached|unexpectedly closed|\bERR_[A-Z_]+\b|无法访问|拒绝连接|连接已重置|网站无法访问/i;

function expandHome(value) {
  const text = String(value ?? "").trim();
  if (!text) return null;
  if (text === "~") return homedir();
  if (text.startsWith("~/")) return join(homedir(), text.slice(2));
  return text;
}

function browserSpec(value, exists = existsSync) {
  const text = String(value ?? "").trim();
  const match = /^(brave|chrome|chromium|edge|firefox|opera|safari|vivaldi|whale):(.+)$/i.exec(
    text,
  );
  if (!match) return null;
  const profile = expandHome(match[2]);
  return {
    kind: "browser",
    value: `${match[1].toLowerCase()}:${profile}`,
    display: `${match[1].toLowerCase()}:${profile}`,
    present: exists(profile),
  };
}

/**
 * Resolve the cookie source for one platform.
 *
 * Precedence:
 *   1. `session.cookie_file` (Netscape cookie export; no Keychain prompt);
 *   2. `<env>` override or `session.cookie_source` (yt-dlp browser spec);
 *   3. null — the platform has no session configured.
 *
 * `present` is false for a missing file; callers report it instead of passing
 * a nonexistent path to yt-dlp.
 */
export function resolveSessionCookie(
  platform,
  config,
  { env = process.env, exists = existsSync } = {},
) {
  const descriptor = getPlatform(platform, config);
  const session = descriptor.session;
  if (!session) return null;

  if (session.cookie_file) {
    const file = expandHome(session.cookie_file);
    return { kind: "file", value: file, display: file, present: exists(file) };
  }

  const envKey =
    session.cookie_source_env ?? `YTDLP_${String(platform).toUpperCase()}_COOKIE_SOURCE`;
  const raw = env[envKey] || session.cookie_source;
  if (!raw) return null;

  const browser = browserSpec(raw, exists);
  if (browser) return browser;

  const file = expandHome(raw);
  return { kind: "file", value: file, display: file, present: exists(file) };
}

/** yt-dlp argv fragment for a resolved cookie source. */
export function cookieArgs(cookie) {
  if (!cookie?.value) return [];
  if (cookie.kind === "file") return ["--cookies", cookie.value];
  return ["--cookies-from-browser", cookie.value];
}

function pageUrl(platform, sourceUrl, config) {
  const parsed = parseSourceUrl(platform, sourceUrl, config);
  return parsed?.canonical_url ?? sourceUrl;
}

/**
 * Build the human handoff. The command never runs a challenge solver; it only
 * tells the operator where to log in and how to resume the same bounded run.
 */
export function buildTakeoverPlan({
  platform,
  source = null,
  config,
  entityQuery = "",
  need = "",
  limit = 6,
  clipSeconds = 8,
} = {}) {
  const descriptor = getPlatform(platform, config);
  const session = descriptor.session ?? {};
  const url = source?.url ?? session.manual_url ?? null;
  const profile = session.profile ? expandHome(session.profile) : null;
  const cookie = resolveSessionCookie(platform, config);
  const args = ["node", "scripts/short-video/vertical-harvest.mjs"];
  if (entityQuery) args.push("--entity", shellQuote(entityQuery));
  args.push(
    "--platform",
    platform,
    "--limit",
    String(limit),
    "--clip-seconds",
    String(clipSeconds),
    "--manual-ready",
  );
  if (need) args.push("--need", shellQuote(need));

  return {
    platform,
    status: TAKEOVER_STATUS.REQUIRED,
    access: descriptor.access.status,
    login: descriptor.login,
    methods: session.methods ?? [],
    url,
    profile,
    port: session.port ?? null,
    cookie: cookie ? { kind: cookie.kind, display: cookie.display, present: cookie.present } : null,
    reason: descriptor.access.reason,
    steps: [
      `Open ${url ?? "the platform profile"} in the automation Chrome profile${profile ? ` (${profile})` : ""}.`,
      "Log in or complete the challenge manually. This pipeline does not solve, bypass or replay a captcha.",
      `Confirm the profile page is visible, then rerun: ${args.join(" ")}`,
      `The rerun probes the page first and only harvests when it is clean, within ${descriptor.rate_limit.requests_per_hour}/h and ${descriptor.rate_limit.min_interval_seconds}s spacing.`,
    ],
    hint: session.takeover_hint ?? null,
    resume_command: args.join(" "),
    note: "Human session only; no captcha bypass and no fabricated metadata.",
  };
}

/** Map a yt-dlp/CDP failure to the access vocabulary Stage 0 understands. */
export function classifySessionFailure(message) {
  const text = String(message ?? "");
  if (/Please wait|challenge|captcha|安全验证|验证码|人机/i.test(text)) return "blocked";
  if (/\b429\b|too many requests|rate.?limit/i.test(text)) return "rate_limited";
  if (/login|log in|sign in|登录/i.test(text)) return "login_required";
  if (/\b403\b|\b412\b|forbidden|blocked by server/i.test(text)) return "blocked";
  return "session_failed";
}

/**
 * Fail closed for the manual gate: a missing/unknown answer is not "clean".
 * cdp-client's checkLogin is deliberately fail-open for unattended scraping;
 * a human-assisted run must not inherit that default.
 */
async function strictCheckLogin(tabId, script) {
  try {
    const value = await evalInTab(tabId, script);
    return typeof value === "string" && value ? value : "unknown";
  } catch {
    return "unknown";
  }
}

/**
 * Wait for either readable content or a challenge signal. `interactive` is not
 * enough on SPA profiles: TikTok reports readyState=interactive with an empty
 * body, which used to look "clean". Fail closed after the budget.
 */
async function waitForPageContent(tabId, deps) {
  let snapshot = null;
  for (let attempt = 0; attempt < 10; attempt += 1) {
    try {
      snapshot = await deps.evalInTab(tabId, PAGE_SNAPSHOT_SCRIPT);
    } catch {
      snapshot = null;
    }
    let login = "unknown";
    try {
      login = await deps.checkLogin(tabId, LOGIN_CHECK_SCRIPT);
    } catch {
      login = "unknown";
    }
    if (login !== "ok") return { login, snapshot };
    if (
      PAGE_ERROR_RE.test(String(snapshot?.text ?? "")) ||
      String(snapshot?.url ?? "").startsWith("chrome-error://")
    ) {
      return { login: "unavailable", snapshot };
    }
    if ((snapshot?.textLength ?? 0) >= 20 || (snapshot?.anchors ?? 0) > 0) {
      return { login, snapshot };
    }
    if (attempt < 9) await deps.sleep(1000);
  }
  return { login: "unknown", snapshot };
}

async function pageGate(tabId, deps, knownLogin = null) {
  const login = knownLogin ?? (await deps.checkLogin(tabId, LOGIN_CHECK_SCRIPT));
  if (login !== "ok") {
    return {
      status:
        login === "captcha" ? "blocked" : login === "unknown" ? "unavailable" : "login_required",
      reason: `page gate: ${login}`,
    };
  }
  const antiBot = await deps.detectAntiBot(tabId);
  if (antiBot) return { status: "blocked", reason: `anti-bot: ${antiBot}` };
  return null;
}

/**
 * Probe the source page in the human-opened automation profile. Returns
 * `{ok:true}` only when the page is clean; any challenge is a takeover result.
 */
export async function probeSession({ platform, source, config, deps = {} } = {}) {
  const d = {
    cdpNewTab,
    cdpCloseTab,
    checkLogin: strictCheckLogin,
    detectAntiBot,
    evalInTab,
    sleep: async (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    now: () => new Date(),
    ...deps,
  };
  const url = source?.url ?? getPlatform(platform, config).session?.manual_url ?? null;
  if (!url) return { ok: false, status: "unknown", reason: "no source URL" };

  let tabId = null;
  try {
    tabId = await d.cdpNewTab(url);
    const readiness = await waitForPageContent(tabId, d);
    if (readiness.login !== "ok") {
      const pageError = String(readiness.snapshot?.url ?? "").startsWith("chrome-error://");
      return {
        ok: false,
        status:
          readiness.login === "captcha"
            ? "blocked"
            : readiness.login === "need_login"
              ? "login_required"
              : "unavailable",
        reason: pageError
          ? `page error: ${readiness.snapshot.url}`
          : `page gate: ${readiness.login}`,
        checked_at: d.now().toISOString(),
      };
    }
    const gate = await pageGate(tabId, d, readiness.login);
    if (gate) return { ok: false, ...gate };
    return {
      ok: true,
      status: "ok",
      title: readiness.snapshot?.title || null,
      checked_at: d.now().toISOString(),
    };
  } catch (error) {
    return { ok: false, status: "unavailable", reason: error.message };
  } finally {
    if (tabId) {
      try {
        await d.cdpCloseTab(tabId);
      } catch {
        // A tab that is already gone is not a harvest failure.
      }
    }
  }
}

function listingScript(platform, maxCandidates) {
  const pattern =
    platform === "xiaohongshu"
      ? String.raw`/\/explore\/[0-9a-f]{24}/i`
      : String.raw`/\/video\/\d+/`;
  return `
    (() => {
      const max = ${Math.max(1, Math.min(100, Number(maxCandidates) || 30))};
      const pattern = ${pattern};
      const seen = new Set();
      const entries = [];
      for (const anchor of document.querySelectorAll("a[href]")) {
        const href = anchor.href || "";
        if (!pattern.test(href) || seen.has(href)) continue;
        seen.add(href);
        entries.push({
          url: href,
          title: (anchor.getAttribute("aria-label") || anchor.innerText || "").trim(),
        });
        if (entries.length >= max) break;
      }
      return { title: document.title || "", entries };
    })()
  `;
}

/**
 * Bounded DOM fallback: read the first screen of a profile page through CDP,
 * collect only video/note links, and stop. No scroll loop, no archive walk.
 */
export async function fetchCdpListing({
  platform,
  source,
  maxCandidates = 30,
  config,
  deps = {},
} = {}) {
  const d = {
    cdpNewTab,
    cdpCloseTab,
    checkLogin: strictCheckLogin,
    detectAntiBot,
    evalInTab,
    sleep: async (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    ...deps,
  };
  let tabId = null;
  try {
    tabId = await d.cdpNewTab(source.url);
    const readiness = await waitForPageContent(tabId, d);
    if (readiness.login !== "ok") {
      const pageError = String(readiness.snapshot?.url ?? "").startsWith("chrome-error://");
      return {
        ok: false,
        status:
          readiness.login === "captcha"
            ? "blocked"
            : readiness.login === "need_login"
              ? "login_required"
              : "unavailable",
        reason: pageError
          ? `page error: ${readiness.snapshot.url}`
          : `page gate: ${readiness.login}`,
      };
    }
    const gate = await pageGate(tabId, d, readiness.login);
    if (gate) return { ok: false, ...gate };
    const raw = await d.evalInTab(tabId, listingScript(platform, maxCandidates));
    const items = Array.isArray(raw?.entries) ? raw.entries : [];
    const entries = [];
    const seen = new Set();
    for (const item of items) {
      const parsed = parseSourceUrl(platform, item?.url, config);
      if (!parsed || parsed.kind === "profile" || parsed.kind === "short_link") continue;
      const id = parsed.video_id ?? parsed.canonical_url;
      if (seen.has(id)) continue;
      seen.add(id);
      entries.push({
        video_id: parsed.video_id,
        title: String(item?.title ?? "").trim(),
        url: parsed.canonical_url,
        duration_s: null,
        published_at: null,
        author: null,
        width: null,
        height: null,
        index: entries.length,
        metadata_source: "cdp_dom",
      });
    }
    return {
      ok: true,
      listing: {
        channel: typeof raw?.title === "string" ? raw.title : null,
        channel_url: pageUrl(platform, source.url, config),
        entries,
        metadata_source: "cdp_dom",
      },
    };
  } catch (error) {
    return { ok: false, status: classifySessionFailure(error.message), reason: error.message };
  } finally {
    if (tabId) {
      try {
        await d.cdpCloseTab(tabId);
      } catch {
        // ignore
      }
    }
  }
}

/** yt-dlp argv for one video's metadata; no playlist, no download. */
export function buildYtdlpMetadataArgs({ url, cookie = null, timeout = 20 } = {}) {
  return [
    "--no-playlist",
    "--dump-single-json",
    "--no-warnings",
    "--socket-timeout",
    String(timeout),
    "--user-agent",
    YTDLP_BROWSER_UA,
    ...cookieArgs(cookie),
    url,
  ];
}

/**
 * Attach per-video metadata to the first N listing rows. Failures stay on the
 * row so ranking and later candidates survive one bad request.
 */
export async function enrichYtdlpCandidates(
  listing,
  {
    platform,
    limit = 6,
    fetchMetadata,
    sleep = async () => {},
    intervalMs = 1000,
    log = () => {},
  } = {},
) {
  const entries = [...(listing?.entries ?? [])];
  const targets = Math.min(Math.max(0, limit), entries.length);
  let fetched = 0;
  let failed = 0;
  for (let index = 0; index < targets; index += 1) {
    const entry = entries[index];
    const result = await fetchMetadata(entry);
    if (result?.ok && result.metadata) {
      fetched += 1;
      const metadata = result.metadata;
      entries[index] = {
        ...entry,
        title: metadata.title || entry.title,
        author: metadata.author ?? entry.author,
        published_at: metadata.published_at ?? entry.published_at,
        duration_s: metadata.duration_s ?? metadata.duration ?? entry.duration_s,
        width: metadata.width ?? entry.width,
        height: metadata.height ?? entry.height,
        metadata_source: metadata.extracted_from ?? "ytdlp",
      };
    } else {
      failed += 1;
      entries[index] = { ...entry, metadata_error: result?.error ?? "metadata failed" };
      log(`${platform} metadata failed for ${entry.video_id}: ${entries[index].metadata_error}`);
    }
    if (index < targets - 1) await sleep(intervalMs);
  }
  return {
    ...listing,
    entries,
    metadata_fetched: fetched,
    metadata_failed: failed,
  };
}

/** Parse one yt-dlp `-J` payload for the platform, or return a failure row. */
export function parseYtdlpVideoMetadata(platform, text, config) {
  try {
    const metadata = parseMetadata(platform, JSON.parse(text), config);
    return metadata
      ? { ok: true, metadata }
      : { ok: false, error: "payload carried no platform metadata" };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}
