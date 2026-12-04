/**
 * vertical-platforms.mjs — platform adapters for the 2C vertical supply layer
 * (#1711 2C-6).
 *
 * The registry knows *which account* an entity owns; this module knows what a
 * platform *is*: how to canonicalize a profile/video URL, how to read the
 * platform's own metadata payload, what this project's harvest envelope allows,
 * and whether the platform can be harvested today or is blocked/rate-limited.
 *
 * Design rules:
 *   - Data lives in `config/vertical-platforms.json`; code stays generic.
 *   - A blocked platform is reported, never retried with captcha bypass.
 *   - Metadata parsing is pure: fixtures are enough, no network in unit tests.
 *   - `harvest: "end_to_end"` is the only mode the harvester may download from.
 *   - YouTube/TikTok metadata share yt-dlp's `-J` shape; Bilibili/Douyin/
 *     Xiaohongshu have their own payload parsers.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_PLATFORM_CONFIG_PATH = join(HERE, "..", "config", "vertical-platforms.json");

/** Preference when two sources are otherwise equal; YouTube stays the 2A mainstay. */
const PLATFORM_ORDER = Object.freeze(["youtube", "bilibili", "tiktok", "douyin", "xiaohongshu"]);

const HARVEST_MODES = Object.freeze(["end_to_end", "manual_assisted", "adapter_only", "blocked"]);
const LOGIN_MODES = Object.freeze(["none", "cookies_optional", "cookie", "cdp_profile", "manual"]);
const SESSION_METHODS = Object.freeze(["ytdlp_cookies", "cdp_profile", "manual"]);
const ACCESS_STATUSES = Object.freeze([
  "ok",
  "blocked",
  "rate_limited",
  "login_required",
  "unknown",
]);

const PLATFORM_KEYS = new Set([
  "label",
  "adapter",
  "harvest",
  "login",
  "credit_suffix",
  "rights_default",
  "source_language",
  "access",
  "constraints",
  "rate_limit",
  "session",
]);
const ACCESS_KEYS = new Set(["status", "checked_at", "reason"]);
const CONSTRAINT_KEYS = new Set([
  "source_max_seconds",
  "clip_min_seconds",
  "clip_max_seconds",
  "min_short_side",
  "max_long_side",
  "max_bitrate_bps",
  "container",
]);
const RATE_KEYS = new Set(["requests_per_hour", "min_interval_seconds"]);
const SESSION_KEYS = new Set([
  "methods",
  "cookie_source",
  "cookie_file",
  "cookie_source_env",
  "profile",
  "port",
  "manual_url",
  "takeover_hint",
]);

function fail(message) {
  throw new Error(`vertical platforms: ${message}`);
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function assertString(value, name) {
  if (typeof value !== "string" || value.trim() === "") fail(`${name} must be a non-empty string`);
}

function assertPositiveNumber(value, name) {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    fail(`${name} must be a positive number`);
  }
}

function rejectUnknownKeys(raw, allowed, name) {
  for (const key of Object.keys(raw)) {
    if (!allowed.has(key)) fail(`unknown ${name} key "${key}"`);
  }
}

/**
 * Validate the operator-facing config. Unknown keys are rejected so a typo
 * (`max_bitrate` vs `max_bitrate_bps`) cannot silently keep a default.
 */
export function parsePlatformConfig(raw) {
  if (!isPlainObject(raw)) fail("config must be an object");
  if (raw.version != null && raw.version !== 1) fail(`unsupported version ${raw.version}`);
  if (!isPlainObject(raw.platforms) || Object.keys(raw.platforms).length === 0) {
    fail("platforms must be a non-empty object");
  }
  const platforms = {};
  for (const [id, value] of Object.entries(raw.platforms)) {
    if (!isPlainObject(value)) fail(`platform ${id} must be an object`);
    rejectUnknownKeys(value, PLATFORM_KEYS, `platform ${id}`);
    assertString(value.label, `${id}.label`);
    assertString(value.adapter, `${id}.adapter`);
    if (!HARVEST_MODES.includes(value.harvest)) fail(`${id}.harvest is unknown`);
    if (!LOGIN_MODES.includes(value.login)) fail(`${id}.login is unknown`);
    assertString(value.credit_suffix, `${id}.credit_suffix`);
    assertString(value.rights_default, `${id}.rights_default`);
    assertString(value.source_language, `${id}.source_language`);

    if (!isPlainObject(value.access)) fail(`${id}.access must be an object`);
    rejectUnknownKeys(value.access, ACCESS_KEYS, `platform ${id} access`);
    if (!ACCESS_STATUSES.includes(value.access.status)) fail(`${id}.access.status is unknown`);
    assertString(value.access.checked_at, `${id}.access.checked_at`);
    assertString(value.access.reason, `${id}.access.reason`);

    if (!isPlainObject(value.constraints)) fail(`${id}.constraints must be an object`);
    rejectUnknownKeys(value.constraints, CONSTRAINT_KEYS, `platform ${id} constraints`);
    for (const key of [
      "source_max_seconds",
      "clip_min_seconds",
      "clip_max_seconds",
      "min_short_side",
      "max_long_side",
      "max_bitrate_bps",
    ]) {
      assertPositiveNumber(value.constraints[key], `${id}.constraints.${key}`);
    }
    assertString(value.constraints.container, `${id}.constraints.container`);
    if (value.constraints.clip_min_seconds >= value.constraints.clip_max_seconds) {
      fail(`${id}.constraints clip_min_seconds must be < clip_max_seconds`);
    }
    if (value.constraints.min_short_side >= value.constraints.max_long_side) {
      fail(`${id}.constraints min_short_side must be < max_long_side`);
    }
    if (value.constraints.source_max_seconds < value.constraints.clip_max_seconds) {
      fail(`${id}.constraints source_max_seconds must be >= clip_max_seconds`);
    }

    if (!isPlainObject(value.rate_limit)) fail(`${id}.rate_limit must be an object`);
    rejectUnknownKeys(value.rate_limit, RATE_KEYS, `platform ${id} rate_limit`);
    assertPositiveNumber(value.rate_limit.requests_per_hour, `${id}.rate_limit.requests_per_hour`);
    assertPositiveNumber(
      value.rate_limit.min_interval_seconds,
      `${id}.rate_limit.min_interval_seconds`,
    );

    if (value.session != null) {
      if (!isPlainObject(value.session)) fail(`${id}.session must be an object`);
      rejectUnknownKeys(value.session, SESSION_KEYS, `platform ${id} session`);
      if (!Array.isArray(value.session.methods) || value.session.methods.length === 0) {
        fail(`${id}.session.methods must be a non-empty array`);
      }
      for (const method of value.session.methods) {
        if (!SESSION_METHODS.includes(method))
          fail(`${id}.session.methods has unknown "${method}"`);
      }
      for (const key of [
        "cookie_source",
        "cookie_file",
        "cookie_source_env",
        "profile",
        "manual_url",
        "takeover_hint",
      ]) {
        if (value.session[key] != null) assertString(value.session[key], `${id}.session.${key}`);
      }
      if (value.session.port != null) {
        assertPositiveNumber(value.session.port, `${id}.session.port`);
        if (!Number.isInteger(value.session.port)) fail(`${id}.session.port must be an integer`);
      }
    }

    platforms[id] = { ...value, id };
  }
  return { version: 1, updated: raw.updated ?? null, platforms };
}

export function loadPlatformConfig(path = DEFAULT_PLATFORM_CONFIG_PATH) {
  let raw;
  try {
    raw = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new Error(`vertical platforms: cannot read ${path}: ${error.message}`);
  }
  return parsePlatformConfig(raw);
}

let cachedDefault = null;
function defaultPlatformConfig() {
  if (!cachedDefault) cachedDefault = loadPlatformConfig();
  return cachedDefault;
}

function findPlatform(id, config = defaultPlatformConfig()) {
  return config.platforms[id] ?? null;
}

export function getPlatform(id, config = defaultPlatformConfig()) {
  const platform = findPlatform(id, config);
  if (!platform) fail(`unknown platform "${id}"`);
  return platform;
}

function platformIds(config = defaultPlatformConfig()) {
  return Object.keys(config.platforms);
}

export function platformPreference(id) {
  const rank = PLATFORM_ORDER.indexOf(id);
  return rank === -1 ? PLATFORM_ORDER.length : rank;
}

/** One row per platform for CLI/Stage 0: capability, access, limits. */
export function listPlatforms(config = defaultPlatformConfig()) {
  return platformIds(config).map((id) => {
    const platform = getPlatform(id, config);
    return {
      id,
      label: platform.label,
      adapter: platform.adapter,
      harvest: platform.harvest,
      login: platform.login,
      access: platform.access.status,
      checked_at: platform.access.checked_at,
      reason: platform.access.reason,
      harvestable: platform.harvest === "end_to_end" && platform.access.status === "ok",
      manual_assisted: platform.harvest === "manual_assisted",
      session: platform.session ?? null,
      rate_limit: platform.rate_limit,
      constraints: platform.constraints,
    };
  });
}

export function platformAccess(id, config = defaultPlatformConfig()) {
  const platform = getPlatform(id, config);
  return {
    platform: id,
    adapter: platform.adapter,
    harvest: platform.harvest,
    login: platform.login,
    access: platform.access.status,
    checked_at: platform.access.checked_at,
    reason: platform.access.reason,
    harvestable: platform.harvest === "end_to_end" && platform.access.status === "ok",
    manual_assisted: platform.harvest === "manual_assisted",
    session: platform.session ?? null,
  };
}

// ─── URL / handle normalization ───

function parseHttpUrl(raw) {
  try {
    const url = new URL(String(raw ?? "").trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url;
  } catch {
    return null;
  }
}

function bareHost(hostname) {
  return String(hostname ?? "")
    .toLowerCase()
    .replace(/^www\./, "")
    .replace(/^m\./, "");
}

function hostMatches(hostname, hosts) {
  const host = bareHost(hostname);
  return hosts.some((candidate) => host === candidate || host.endsWith(`.${candidate}`));
}

function segments(pathname) {
  return String(pathname ?? "")
    .split("/")
    .filter(Boolean)
    .map((part) => {
      try {
        return decodeURIComponent(part);
      } catch {
        return part;
      }
    });
}

function firstSegment(pathname) {
  return segments(pathname)[0] ?? null;
}

function parseYouTubeUrl(url) {
  const host = bareHost(url.hostname);
  if (host === "youtu.be") {
    const id = firstSegment(url.pathname);
    if (!id) return null;
    return {
      kind: "video",
      video_id: id,
      handle: null,
      canonical_url: `https://www.youtube.com/watch?v=${id}`,
    };
  }
  if (!hostMatches(url.hostname, ["youtube.com"])) return null;
  const parts = segments(url.pathname);
  if (parts[0]?.startsWith("@") && parts[0].length > 1) {
    const handle = `@${parts[0].slice(1)}`;
    return {
      kind: "profile",
      handle,
      canonical_url: `https://www.youtube.com/${handle}`,
    };
  }
  if (["channel", "c", "user"].includes(parts[0]) && parts[1]) {
    return {
      kind: "profile",
      handle: parts[1],
      canonical_url: `https://www.youtube.com/${parts[0]}/${parts[1]}`,
    };
  }
  if (parts[0] === "watch") {
    const id = url.searchParams.get("v");
    if (!id) return null;
    return {
      kind: "video",
      video_id: id,
      handle: null,
      canonical_url: `https://www.youtube.com/watch?v=${id}`,
    };
  }
  if (parts[0] === "shorts" && parts[1]) {
    return {
      kind: "video",
      video_id: parts[1],
      handle: null,
      canonical_url: `https://www.youtube.com/shorts/${parts[1]}`,
    };
  }
  return null;
}

function parseBilibiliUrl(url) {
  const host = bareHost(url.hostname);
  const parts = segments(url.pathname);
  if (host === "space.bilibili.com") {
    const mid = parts[0] && /^\d+$/.test(parts[0]) ? parts[0] : null;
    if (!mid) return null;
    return {
      kind: "profile",
      handle: mid,
      canonical_url: `https://space.bilibili.com/${mid}`,
    };
  }
  if (host === "b23.tv") {
    const code = parts[0] ?? null;
    if (!code) return null;
    return {
      kind: "short_link",
      handle: null,
      canonical_url: `https://b23.tv/${code}`,
    };
  }
  if (!hostMatches(url.hostname, ["bilibili.com"])) return null;
  if (parts[0] === "video" && parts[1]) {
    const id = parts[1].replace(/\/+$/, "");
    return {
      kind: "video",
      video_id: id,
      handle: null,
      canonical_url: `https://www.bilibili.com/video/${id}`,
    };
  }
  if (parts[0] === "space" && parts[1] && /^\d+$/.test(parts[1])) {
    return {
      kind: "profile",
      handle: parts[1],
      canonical_url: `https://space.bilibili.com/${parts[1]}`,
    };
  }
  return null;
}

function parseTikTokUrl(url) {
  const host = bareHost(url.hostname);
  if (!hostMatches(url.hostname, ["tiktok.com"])) return null;
  if (host === "vm.tiktok.com" || host === "vt.tiktok.com") {
    const code = firstSegment(url.pathname);
    if (!code) return null;
    return { kind: "short_link", handle: null, canonical_url: `https://${host}/${code}` };
  }
  const parts = segments(url.pathname);
  const handlePart = parts.find((part) => part.startsWith("@") && part.length > 1);
  const handle = handlePart ? `@${handlePart.slice(1)}` : null;
  const videoAt = parts.indexOf("video");
  if (videoAt >= 0 && parts[videoAt + 1]) {
    const id = parts[videoAt + 1];
    return {
      kind: "video",
      video_id: id,
      handle,
      canonical_url: handle
        ? `https://www.tiktok.com/${handle}/video/${id}`
        : `https://www.tiktok.com/video/${id}`,
    };
  }
  if (handle) {
    return { kind: "profile", handle, canonical_url: `https://www.tiktok.com/${handle}` };
  }
  return null;
}

function parseDouyinUrl(url) {
  const host = bareHost(url.hostname);
  if (!hostMatches(url.hostname, ["douyin.com", "iesdouyin.com"])) return null;
  if (host === "v.douyin.com") {
    const code = firstSegment(url.pathname);
    if (!code) return null;
    return { kind: "short_link", handle: null, canonical_url: `https://v.douyin.com/${code}` };
  }
  const parts = segments(url.pathname);
  if (parts[0] === "user" && parts[1]) {
    return {
      kind: "profile",
      handle: parts[1],
      canonical_url: `https://www.douyin.com/user/${parts[1]}`,
    };
  }
  const videoId =
    parts[0] === "video" && parts[1]
      ? parts[1]
      : parts[0] === "share" && parts[1] === "video" && parts[2]
        ? parts[2]
        : null;
  if (videoId) {
    return {
      kind: "video",
      video_id: videoId,
      handle: null,
      canonical_url: `https://www.douyin.com/video/${videoId}`,
    };
  }
  return null;
}

function parseXiaohongshuUrl(url) {
  if (!hostMatches(url.hostname, ["xiaohongshu.com"])) return null;
  const parts = segments(url.pathname);
  if (parts[0] === "user" && parts[1] === "profile" && parts[2]) {
    return {
      kind: "profile",
      handle: parts[2],
      canonical_url: `https://www.xiaohongshu.com/user/profile/${parts[2]}`,
    };
  }
  const noteId =
    parts[0] === "explore" && parts[1]
      ? parts[1]
      : parts[0] === "discovery" && parts[1] === "item" && parts[2]
        ? parts[2]
        : null;
  if (noteId) {
    const token = url.searchParams.get("xsec_token");
    const canonical = token
      ? `https://www.xiaohongshu.com/explore/${noteId}?xsec_token=${encodeURIComponent(token)}`
      : `https://www.xiaohongshu.com/explore/${noteId}`;
    return { kind: "note", video_id: noteId, handle: null, canonical_url: canonical };
  }
  return null;
}

/**
 * Canonicalize a profile/video URL for one platform. Returns null when the URL
 * is not an http(s) URL or does not belong to that platform.
 */
export function parseSourceUrl(platform, rawUrl, config = defaultPlatformConfig()) {
  getPlatform(platform, config);
  const url = parseHttpUrl(rawUrl);
  if (!url) return null;
  const parsed =
    platform === "youtube"
      ? parseYouTubeUrl(url)
      : platform === "bilibili"
        ? parseBilibiliUrl(url)
        : platform === "tiktok"
          ? parseTikTokUrl(url)
          : platform === "douyin"
            ? parseDouyinUrl(url)
            : platform === "xiaohongshu"
              ? parseXiaohongshuUrl(url)
              : null;
  if (!parsed) return null;
  return { platform, ...parsed };
}

/** Platform-native handle form: `@name` for YouTube/TikTok, bare id elsewhere. */
export function normalizeHandle(platform, rawHandle) {
  getPlatform(platform);
  const text = String(rawHandle ?? "").trim();
  if (!text) return null;
  if (platform === "youtube") {
    if (text.startsWith("@")) return `@${text.slice(1)}`;
    if (/^UC[\w-]{20,}$/.test(text)) return text;
    return `@${text}`;
  }
  if (platform === "tiktok") return `@${text.replace(/^@+/, "")}`;
  return text.replace(/^@+/, "");
}

/**
 * Normalize one registry row: canonical URL when the URL is understood, and a
 * handle derived from the URL only when the row does not already name one.
 */
export function normalizeSource(
  platform,
  { url = null, handle = null } = {},
  config = defaultPlatformConfig(),
) {
  getPlatform(platform, config);
  const parsed = url ? parseSourceUrl(platform, url, config) : null;
  return {
    platform,
    kind: parsed?.kind ?? null,
    handle: normalizeHandle(platform, handle ?? parsed?.handle ?? null),
    url: parsed?.canonical_url ?? String(url ?? "").trim(),
    video_id: parsed?.video_id ?? null,
  };
}

// ─── Platform metadata parsers ───

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function positive(value) {
  const number = toNumber(value);
  return number != null && number > 0 ? number : null;
}

function dateFromEpoch(value, { unit = "auto" } = {}) {
  let number = toNumber(value);
  if (number == null || number <= 0) return null;
  if (unit === "ms" || (unit === "auto" && number > 1e12)) number = Math.round(number / 1000);
  if (number > 1e12) number = Math.round(number / 1000);
  const date = new Date(number * 1000);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}

function normalizeUploadDate(value) {
  if (value == null) return null;
  if (typeof value === "number") return dateFromEpoch(value);
  const text = String(value).trim();
  if (/^\d{8}$/.test(text)) return `${text.slice(0, 4)}-${text.slice(4, 6)}-${text.slice(6, 8)}`;
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);
  const parsed = Date.parse(text);
  return Number.isNaN(parsed) ? null : new Date(parsed).toISOString().slice(0, 10);
}

/** yt-dlp `-J` shape, shared by YouTube and TikTok. */
function parseYtdlpMetadata(payload) {
  const data = Array.isArray(payload?.entries) ? payload.entries[0] : payload;
  if (!data || typeof data !== "object") return null;
  const id = data.id ?? null;
  if (!id) return null;
  return {
    video_id: String(id),
    title: data.title ?? "",
    author: data.uploader ?? data.channel ?? data.creator ?? null,
    published_at:
      normalizeUploadDate(data.upload_date ?? data.release_date) ?? dateFromEpoch(data.timestamp),
    duration_s: positive(data.duration),
    width: positive(data.width),
    height: positive(data.height),
    source_url: data.webpage_url ?? data.original_url ?? null,
    extracted_from: "ytdlp",
  };
}

/** Bilibili `x/web-interface/view` payload. `dimension.rotate` is display rotation. */
function parseBilibiliMetadata(payload) {
  if (!payload || typeof payload !== "object") return null;
  if (payload.code != null && Number(payload.code) !== 0) return null;
  const data = payload.data ?? payload;
  if (!data || typeof data !== "object" || !data.bvid) return null;
  let width = positive(data.dimension?.width);
  let height = positive(data.dimension?.height);
  const rotate = toNumber(data.dimension?.rotate) ?? 0;
  if (Math.abs(rotate) % 180 === 90) [width, height] = [height, width];
  return {
    video_id: String(data.bvid),
    title: data.title ?? "",
    author: data.owner?.name ?? (data.owner?.mid != null ? String(data.owner.mid) : null),
    published_at: dateFromEpoch(data.pubdate),
    duration_s: positive(data.duration),
    width,
    height,
    source_url: `https://www.bilibili.com/video/${data.bvid}`,
    extracted_from: "bilibili_view",
  };
}

/** Douyin item detail (`aweme_detail`): duration and create_time are epoch/ms. */
function parseDouyinMetadata(payload) {
  const data =
    payload?.aweme_detail ??
    payload?.aweme ??
    payload?.data?.aweme_detail ??
    payload?.data ??
    payload ??
    null;
  if (!data || typeof data !== "object") return null;
  const id = data.aweme_id ?? data.awemeId ?? data.item_id ?? null;
  if (!id) return null;
  const video = data.video ?? {};
  let duration = positive(video.duration ?? data.duration);
  if (duration != null && duration > 1000) duration /= 1000;
  return {
    video_id: String(id),
    title: data.desc ?? data.title ?? "",
    author: data.author?.nickname ?? data.author?.unique_id ?? null,
    published_at: dateFromEpoch(data.create_time ?? data.createTime),
    duration_s: duration,
    width: positive(video.width ?? video.play_addr?.width),
    height: positive(video.height ?? video.play_addr?.height),
    source_url: `https://www.douyin.com/video/${id}`,
    extracted_from: "douyin_aweme",
  };
}

/** Xiaohongshu note detail: `video.duration` is milliseconds on the web payload. */
function parseXiaohongshuMetadata(payload) {
  const data =
    payload?.note ??
    payload?.note_card ??
    payload?.data?.note ??
    payload?.data?.note_card ??
    payload?.data ??
    payload ??
    null;
  if (!data || typeof data !== "object") return null;
  const id = data.note_id ?? data.noteId ?? data.id ?? null;
  if (!id) return null;
  const video = data.video ?? {};
  const stream = video.media?.stream?.h264?.[0] ?? video.media?.stream?.[0] ?? {};
  const image = data.image ?? data.image_list?.[0] ?? {};
  let duration = positive(video.duration ?? data.duration);
  if (duration != null && duration > 1000) duration /= 1000;
  return {
    video_id: String(id),
    title: data.title ?? data.desc ?? "",
    author: data.user?.nickname ?? data.user?.nick_name ?? null,
    published_at: dateFromEpoch(data.time ?? data.create_time ?? data.publish_time, {
      unit: data.time ? "ms" : "auto",
    }),
    duration_s: duration,
    width: positive(video.width ?? stream.width ?? image.width),
    height: positive(video.height ?? stream.height ?? image.height),
    source_url: `https://www.xiaohongshu.com/explore/${id}`,
    extracted_from: "xiaohongshu_note",
  };
}

/**
 * Normalize one platform's metadata payload. Returns null when the payload does
 * not carry a video id — a captcha shell or an error envelope is not metadata.
 */
export function parseMetadata(platform, payload, config = defaultPlatformConfig()) {
  getPlatform(platform, config);
  const parsed =
    platform === "bilibili"
      ? parseBilibiliMetadata(payload)
      : platform === "douyin"
        ? parseDouyinMetadata(payload)
        : platform === "xiaohongshu"
          ? parseXiaohongshuMetadata(payload)
          : parseYtdlpMetadata(payload);
  return parsed ? { platform, ...parsed } : null;
}

/**
 * This project's ingest envelope, not the platform's upload ceiling. Every
 * violation is named so a rejection report stays auditable.
 */
export function checkConstraints(platform, media = {}, config = defaultPlatformConfig()) {
  const limits = getPlatform(platform, config).constraints;
  const violations = [];
  const duration = toNumber(media.duration_s);
  if (duration != null && duration > limits.source_max_seconds) {
    violations.push(`duration ${duration.toFixed(1)}s > ${limits.source_max_seconds}s`);
  }
  const width = toNumber(media.width);
  const height = toNumber(media.height);
  if (width && height && Math.min(width, height) < limits.min_short_side) {
    violations.push(`short side ${Math.min(width, height)}px < ${limits.min_short_side}px`);
  }
  if (width && height && Math.max(width, height) > limits.max_long_side) {
    violations.push(`long side ${Math.max(width, height)}px > ${limits.max_long_side}px`);
  }
  const bitrate = toNumber(media.bitrate_bps);
  if (bitrate != null && bitrate > limits.max_bitrate_bps) {
    violations.push(
      `bitrate ${Math.round(bitrate / 1000)}kbps > ${limits.max_bitrate_bps / 1000}kbps`,
    );
  }
  return { ok: violations.length === 0, violations, limits };
}

export function creditFor(platform, entityName, config = defaultPlatformConfig()) {
  const descriptor = getPlatform(platform, config);
  return `${entityName} ${descriptor.credit_suffix}`;
}
