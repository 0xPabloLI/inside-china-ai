/**
 * vertical-harvest.mjs — turn a 2A registry entry into downloadable, auditable
 * native-vertical clips (#1696 Phase 2C).
 *
 * The harvester is intentionally boring: list the channel's Shorts tab with a
 * flat playlist, rank candidates by the scene need, download a short section,
 * probe the container, sample three frames, and only then write the pool. It
 * never crawls a channel archive, never downloads a full video, and never
 * trusts a candidate whose pixels say it is a horizontal block in a portrait
 * frame.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import * as yaml from "js-yaml";
import { DEFAULT_REGISTRY_URL, loadRegistry, resolveEntity } from "./vertical-sources.mjs";
import { analyzeFrameRgb, decideNativeVertical } from "./vertical-native.mjs";
import { auditTextFrames, loadTextPolicy } from "./vertical-text-audit.mjs";
import { ocrImage } from "./vertical-ocr.mjs";
import {
  BILIBILI_METADATA_LIMIT,
  buildBilibiliClipDownloadArgs,
  buildBilibiliSpaceListArgs,
  enrichBilibiliCandidates,
  parseBilibiliSpaceFlat,
} from "./vertical-bilibili.mjs";
import {
  checkConstraints,
  creditFor,
  getPlatform,
  loadPlatformConfig,
  parseSourceUrl,
  platformAccess,
  platformPreference,
} from "./vertical-platforms.mjs";
import {
  buildTakeoverPlan,
  buildYtdlpMetadataArgs,
  cookieArgs,
  classifySessionFailure,
  enrichYtdlpCandidates,
  fetchCdpListing as fetchPlatformCdpListing,
  parseYtdlpVideoMetadata,
  probeSession as probePlatformSession,
  resolveSessionCookie,
} from "./vertical-session.mjs";
import {
  DEFAULT_POOL_TTL_DAYS,
  POOL_STATUS,
  emptyPool,
  entryId,
  loadPool,
  markStale,
  savePool,
  selectReusable,
  sha256File,
  tokenize,
  upsertEntry,
} from "./vertical-pool.mjs";
import {
  YTDLP_BROWSER_UA,
  resolveYtdlpOutputPath,
  ytdlpCookieSource,
  ytdlpPacingArgs,
  ytdlpProxyEnv,
} from "./ytdlp-guard.mjs";

export const DEFAULT_LIMIT = 6;
export const MAX_CANDIDATES = 30;
export const DEFAULT_CLIP_SECONDS = 8;
const MIN_CLIP_SECONDS = 4;
const MAX_CLIP_SECONDS = 12;
const MAX_SOURCE_SECONDS = 180;
const FRAME_COUNT = 3;
const FRAME_WIDTH = 720;
const FRAME_HEIGHT = 1280;

function execOk(result) {
  return result && result.status === 0;
}

/** yt-dlp emits warnings before the real failure; report the last ERROR line. */
function errorLine(text) {
  const lines = String(text ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  return [...lines].reverse().find((line) => line.startsWith("ERROR:")) ?? lines.at(-1) ?? "";
}

function round3(value) {
  return Math.round(value * 1000) / 1000;
}

/** yt-dlp emits seconds; also tolerate ISO-8601 duration strings from fixtures. */
function parseDuration(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const text = String(value ?? "").trim();
  if (!text) return null;
  if (/^\d+(\.\d+)?$/.test(text)) return Number(text);
  const iso = /^P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/i.exec(text);
  if (!iso) return null;
  const days = Number(iso[1] ?? 0);
  const hours = Number(iso[2] ?? 0);
  const minutes = Number(iso[3] ?? 0);
  const seconds = Number(iso[4] ?? 0);
  return days * 86400 + hours * 3600 + minutes * 60 + seconds;
}

function normalizeDate(value) {
  if (value == null) return null;
  if (typeof value === "number" && Number.isFinite(value)) {
    return new Date(value * 1000).toISOString().slice(0, 10);
  }
  const text = String(value).trim();
  if (/^\d{8}$/.test(text)) return `${text.slice(0, 4)}-${text.slice(4, 6)}-${text.slice(6, 8)}`;
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);
  const parsed = Date.parse(text);
  return Number.isNaN(parsed) ? null : new Date(parsed).toISOString().slice(0, 10);
}

/** Flat playlist entries, normalized to the fields ranking actually uses. */
function fallbackVideoUrl(platform, id) {
  if (platform === "tiktok") return `https://www.tiktok.com/video/${id}`;
  if (platform === "douyin") return `https://www.douyin.com/video/${id}`;
  if (platform === "xiaohongshu") return `https://www.xiaohongshu.com/explore/${id}`;
  return `https://www.youtube.com/watch?v=${id}`;
}

export function parseShortsListJson(text, { channelUrl = "", platform = "youtube" } = {}) {
  const raw = JSON.parse(text);
  const entries = Array.isArray(raw?.entries) ? raw.entries : [];
  const channel = raw?.channel ?? raw?.uploader ?? raw?.title ?? null;
  return {
    channel,
    channel_url: raw?.channel_url ?? channelUrl,
    entries: entries
      .map((entry, index) => ({
        video_id: entry?.id ?? null,
        title: entry?.title ?? "",
        url: entry?.url ?? (entry?.id ? fallbackVideoUrl(platform, entry.id) : null),
        duration_s: parseDuration(entry?.duration),
        published_at: normalizeDate(entry?.upload_date ?? entry?.timestamp ?? entry?.release_date),
        view_count: Number.isFinite(entry?.view_count) ? entry.view_count : null,
        index,
      }))
      .filter((entry) => entry.video_id && entry.url),
  };
}

function titleTokens(title) {
  return new Set(tokenize(title));
}

/**
 * A candidate is eligible when its duration is unknown (flat playlists often
 * omit it) or fits the Shorts ceiling. Ranking is need-first, then recency,
 * then a mild preference for a usable 8–60s source.
 */
export function rankCandidates(
  candidates,
  {
    need = "",
    usedIds = new Set(),
    maxCandidates = MAX_CANDIDATES,
    maxSourceSeconds = MAX_SOURCE_SECONDS,
  } = {},
) {
  const wanted = new Set(tokenize(need));
  return candidates
    .filter((candidate) => candidate.duration_s == null || candidate.duration_s <= maxSourceSeconds)
    .map((candidate) => {
      const tokens = titleTokens(candidate.title);
      let relevance = 0;
      for (const token of wanted) {
        if (tokens.has(token)) relevance += Math.min(token.length, 12);
      }
      const recency = Math.max(0, 30 - candidate.index) * 0.2;
      const duration = candidate.duration_s;
      const durationBonus =
        duration == null ? 0 : duration >= 8 && duration <= 60 ? 2 : duration < 4 ? -6 : 0;
      const usedPenalty = candidate.video_id && usedIds.has(candidate.video_id) ? 1000 : 0;
      return { ...candidate, relevance, score: relevance + recency + durationBonus - usedPenalty };
    })
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, Math.max(1, maxCandidates));
}

export function clipWindow(duration, clipSeconds) {
  const safeClip = Math.min(MAX_CLIP_SECONDS, Math.max(MIN_CLIP_SECONDS, clipSeconds));
  if (duration != null && duration < MIN_CLIP_SECONDS) return null;
  const end = duration == null ? safeClip : Math.min(duration, safeClip);
  if (end < MIN_CLIP_SECONDS) return null;
  return { start: 0, end: round3(end) };
}

function buildShortsListArgs(
  channelUrl,
  { maxCandidates = MAX_CANDIDATES, platform = "youtube", cookie = null } = {},
) {
  const base = String(channelUrl).replace(/\/+$/, "");
  const url = platform === "youtube" ? (/\/shorts$/.test(base) ? base : `${base}/shorts`) : base;
  const proxy = ytdlpProxyEnv().http_proxy;
  const args = [
    ...cookieArgs(cookie),
    "--flat-playlist",
    "--playlist-end",
    String(maxCandidates),
    "--dump-single-json",
    "--no-warnings",
    "--ignore-errors",
    "--sleep-requests",
    "1",
    "--user-agent",
    YTDLP_BROWSER_UA,
  ];
  if (proxy) args.push("--proxy", proxy);
  args.push(url);
  return args;
}

function buildClipDownloadArgs({ url, dest, clipSeconds, ffmpegLocation = null, cookie = null }) {
  const proxy = ytdlpProxyEnv().http_proxy;
  const args = [
    "--no-playlist",
    ...cookieArgs(cookie),
    "--user-agent",
    YTDLP_BROWSER_UA,
    ...ytdlpPacingArgs(),
    "-f",
    "bestvideo[height<=1920][ext=mp4]+bestaudio[ext=m4a]/best[height<=1920][ext=mp4]/best",
    "--merge-output-format",
    "mp4",
    "--download-sections",
    `*0-${clipSeconds}`,
    "--force-keyframes-at-cuts",
    "--no-update",
    "--retries",
    "5",
    "--fragment-retries",
    "5",
  ];
  if (ffmpegLocation) args.push("--ffmpeg-location", ffmpegLocation);
  if (proxy) args.push("--proxy", proxy);
  args.push("-o", dest, url);
  return args;
}

function buildFrameArgs({ clip, at, dest }) {
  return [
    "-v",
    "error",
    "-ss",
    String(Math.max(0, at)),
    "-i",
    clip,
    "-frames:v",
    "1",
    "-vf",
    `scale=${FRAME_WIDTH}:-2`,
    "-q:v",
    "3",
    "-y",
    dest,
  ];
}

function buildRawFrameArgs({ clip, at }) {
  return [
    "-v",
    "error",
    "-ss",
    String(Math.max(0, at)),
    "-i",
    clip,
    "-frames:v",
    "1",
    "-vf",
    "scale=90:160",
    "-pix_fmt",
    "rgb24",
    "-f",
    "rawvideo",
    "-",
  ];
}

/** Read rotation metadata so a phone clip coded 1920×1080 displays as 1080×1920. */
export function normalizeProbe(parsed) {
  const stream = parsed?.streams?.[0] ?? {};
  let width = Number(stream.width) || 0;
  let height = Number(stream.height) || 0;
  const sideRotation = stream.side_data_list?.find((item) =>
    Number.isFinite(Number(item.rotation)),
  )?.rotation;
  const rotation = Number(sideRotation ?? stream.tags?.rotate ?? 0);
  if (Math.abs(rotation) % 180 === 90) [width, height] = [height, width];
  const duration = Number(parsed?.format?.duration ?? stream.duration ?? 0);
  const bitRate = Number(parsed?.format?.bit_rate ?? stream.bit_rate ?? 0);
  const probe = {
    width,
    height,
    duration: Number.isFinite(duration) ? duration : 0,
  };
  // Keep the legacy shape when ffprobe did not report a bitrate; the platform
  // constraint check treats a missing value as "not measured", not as zero.
  if (Number.isFinite(bitRate) && bitRate > 0) probe.bitRate = bitRate;
  return probe;
}

export function catalogEntriesFor(entry) {
  const common = {
    source: `${entry.credit} (${entry.source_url})`,
    license: "Official channel — editorial use with credit; commercial reuse requires permission",
    orientation: "vertical",
    source_language: entry.source_language ?? "en",
    on_screen_language: entry.on_screen_language ?? "unknown",
    vertical_native: true,
    source_type: "official",
    source_url: entry.source_url,
    rights: entry.rights,
    captured_at: entry.published_at ?? entry.harvested_at,
  };
  const keywords = [...new Set([...(entry.topic_keywords ?? []), entry.entity_id])];
  const entries = [
    {
      file: entry.files.clip,
      type: "video",
      description: `${entry.title} — native vertical clip (${entry.clip_end_s - entry.clip_start_s}s)`,
      ...common,
      width: entry.width,
      height: entry.height,
      used_in: [],
      keywords,
    },
  ];
  entry.files.frames.forEach((file, index) => {
    entries.push({
      file,
      type: "image",
      description: `${entry.title} — native vertical frame ${index + 1}`,
      ...common,
      // `scale=720:-2` preserves the source aspect, so a 880×1920 clip yields
      // 720×1570 frames, not 720×1280. The pool entry carries the measured
      // frame size; the constant is only the 9:16 default (#1711 2C-3).
      width: entry.frame_width ?? FRAME_WIDTH,
      height: entry.frame_height ?? FRAME_HEIGHT,
      used_in: [],
      keywords,
    });
  });
  return entries;
}

function formatCatalogBlock(entries, { header } = {}) {
  const body = yaml.dump(entries, { lineWidth: -1, noRefs: true, sortKeys: false });
  const banner = header ? `\n# --- ${header} ---\n` : "\n";
  return `${banner}${body}`;
}

function appendCatalog(catalogPath, entries, { header } = {}) {
  const existing = readFileSync(catalogPath, "utf8");
  const separator = existing.endsWith("\n") ? "" : "\n";
  writeFileSync(
    catalogPath,
    `${existing}${separator}${formatCatalogBlock(entries, { header })}`,
    "utf8",
  );
}

function resolveBinary(envKey, name, candidates) {
  if (process.env[envKey]) return process.env[envKey];
  return candidates.find((candidate) => existsSync(candidate)) ?? name;
}

const defaultDeps = {
  execFileSync: (command, args, options) => spawnSync(command, args, options),
  ytdlp: resolveBinary("YTDLP_PATH", "yt-dlp", [
    "/opt/homebrew/bin/yt-dlp",
    "/usr/local/bin/yt-dlp",
  ]),
  ffmpeg: resolveBinary("FFMPEG_PATH", "ffmpeg", [
    "/opt/homebrew/bin/ffmpeg",
    "/usr/local/bin/ffmpeg",
  ]),
  ffprobe: resolveBinary("FFPROBE_PATH", "ffprobe", [
    "/opt/homebrew/bin/ffprobe",
    "/usr/local/bin/ffprobe",
  ]),
  ocrFrame: ocrImage,
  vlmFrame: null,
  cookieSource: null,
  fetchJson: async (url, options) => {
    const response = await fetch(url, options);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  },
  resolveCookie: resolveSessionCookie,
  probeSession: probePlatformSession,
  fetchCdpListing: fetchPlatformCdpListing,
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, Math.max(0, ms))),
  now: () => new Date(),
  log: () => {},
};

function runChecked(deps, command, args, options) {
  const execOptions = {
    timeout: options?.timeout ?? 180000,
    maxBuffer: options?.maxBuffer ?? 64 * 1024 * 1024,
    stdio: options?.stdio ?? ["ignore", "pipe", "pipe"],
  };
  if (options?.encoding !== null) execOptions.encoding = options?.encoding ?? "utf8";
  return deps.execFileSync(command, args, execOptions);
}

/** execFileSync throws on a non-zero exit; the report needs the failure row. */
function tryRunChecked(deps, command, args, options) {
  try {
    return runChecked(deps, command, args, options);
  } catch (error) {
    return {
      status: typeof error.status === "number" ? error.status : 1,
      stdout: error.stdout ?? "",
      stderr: error.stderr ?? error.message,
    };
  }
}

/**
 * Probe one downloaded clip. A failed probe is a rejection reason, not an
 * exception: the report must say why a candidate did not become a pool entry.
 */
function probeClip(deps, file) {
  const result = runChecked(deps, deps.ffprobe, [
    "-v",
    "error",
    "-select_streams",
    "v:0",
    "-show_entries",
    "stream=width,height,duration:stream_tags=rotate:stream_side_data=rotation:format=duration",
    "-of",
    "json",
    file,
  ]);
  if (!execOk(result)) {
    return { ok: false, error: errorLine(result.stderr) || "ffprobe failed" };
  }
  try {
    const parsed = JSON.parse(result.stdout);
    const normalized = normalizeProbe(parsed);
    return { ok: normalized.width > 0 && normalized.height > 0, ...normalized };
  } catch (error) {
    return { ok: false, error: `ffprobe JSON: ${error.message}` };
  }
}

function sampleFrames(deps, { clip, duration, dir, videoId }) {
  const frames = [];
  const points = [0.1, 0.5, 0.9].map((fraction) =>
    Math.min(Math.max(0, duration * fraction), Math.max(0, duration - 0.1)),
  );
  for (let index = 0; index < points.length; index += 1) {
    const dest = join(dir, `frame-0${index + 1}.jpg`);
    const result = runChecked(
      deps,
      deps.ffmpeg,
      buildFrameArgs({ clip, at: points[index], dest }),
      {
        timeout: 60000,
      },
    );
    if (!execOk(result)) {
      return { ok: false, error: `frame ${index + 1}: ${errorLine(result.stderr)}` };
    }
    const raw = runChecked(deps, deps.ffmpeg, buildRawFrameArgs({ clip, at: points[index] }), {
      timeout: 60000,
      encoding: null,
      stdio: ["ignore", "pipe", "pipe"],
    });
    if (!execOk(raw) || raw.stdout.length !== 90 * 160 * 3) {
      return { ok: false, error: `frame ${index + 1} analysis: ${errorLine(raw.stderr)}` };
    }
    frames.push({
      file: dest,
      at: round3(points[index]),
      stats: analyzeFrameRgb(raw.stdout, 90, 160),
    });
  }
  // Frames keep the source aspect (`scale=720:-2`), so their real height is
  // source-dependent. Measure it once and let the catalog declare the truth
  // instead of assuming 9:16.
  const probe = probeClip(deps, frames[0].file);
  return {
    ok: true,
    frames,
    frameSize: probe.ok ? { width: probe.width, height: probe.height } : null,
  };
}

/** Coarse editorial bucket from the title; unknown is honest, not a guess. */
export function inferContentType(title) {
  const text = String(title ?? "");
  if (/demo|challenge|24[- ]?hour|test/i.test(text)) return "demo";
  if (/factory|production|line|warehouse|logistics/i.test(text)) return "factory";
  if (/conference|summit|keynote|stage|festival|event/i.test(text)) return "event";
  if (/launch|unveil|product|preview/i.test(text)) return "product";
  return "unknown";
}

/** Stage 0 needs to tell a block from a transient failure. */
export function classifyHarvestError(message) {
  const text = String(message ?? "");
  if (
    /\b403\b|\b412\b|forbidden|blocked by server|Please wait|challenge|captcha|安全验证/i.test(text)
  ) {
    return "blocked";
  }
  if (/\b429\b|too many requests|rate.?limit/i.test(text)) return "rate_limited";
  if (/private|unavailable|removed/i.test(text)) return "unavailable";
  return "download_failed";
}

function safeName(value) {
  return (
    String(value)
      .replace(/[^a-zA-Z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "clip"
  );
}

function toCatalogPath(rootDir, absolute) {
  return relative(rootDir, absolute).split("\\").join("/");
}

const HARVEST_PRIORITY_RANK = Object.freeze({ P0: 0, P1: 1, P2: 2, P3: 3, P4: 4 });

/**
 * Platform eligibility is not the same as registry priority:
 *   - YouTube keeps the 2A rule (verified, P0/P1, or P2 after a 5-clip sample);
 *   - Bilibili accepts verified/verified_channel P0–P2 rows from 2B, because
 *     the harvester re-checks every clip's pixels anyway;
 *   - adapter-only platforms are never downloaded from, even when a row exists.
 */
function isHarvestableSource(source, platformConfig, { manualReady = false } = {}) {
  const platform = platformConfig?.platforms?.[source.platform];
  if (!platform) return false;
  const automated = platform.harvest === "end_to_end" && platform.access.status === "ok";
  const manual =
    platform.harvest === "manual_assisted" &&
    manualReady &&
    ["ok", "login_required", "rate_limited"].includes(platform.access.status);
  if (!automated && !manual) return false;
  if (source.status !== "verified" && source.status !== "verified_channel") return false;
  if (source.priority === "P3" || source.priority === "P4") return false;
  if (source.platform === "youtube") {
    if (source.status !== "verified") return false;
    const sampled = (source.native_ratio ?? 0) >= 0.5 && (source.sample_size ?? 0) >= 5;
    return (
      source.priority === "P0" || source.priority === "P1" || (source.priority === "P2" && sampled)
    );
  }
  if (source.platform === "bilibili") {
    return source.priority === "P0" || source.priority === "P1" || source.priority === "P2";
  }
  return manual;
}

/** Priority first, then YouTube before Bilibili, then the measured native ratio. */
function rankHarvestSources(sources, platformConfig) {
  return [...sources].sort(
    (a, b) =>
      (HARVEST_PRIORITY_RANK[a.priority] ?? 9) - (HARVEST_PRIORITY_RANK[b.priority] ?? 9) ||
      platformPreference(a.platform) - platformPreference(b.platform) ||
      (b.native_ratio ?? -1) - (a.native_ratio ?? -1),
  );
}

function blockedReport(source, platformConfig) {
  const access = platformAccess(source.platform, platformConfig);
  return {
    platform: source.platform,
    handle: source.handle ?? null,
    url: source.url,
    access: access.access,
    login: access.login,
    adapter: access.adapter,
    harvest: access.harvest,
    checked_at: access.checked_at,
    reason: access.reason,
  };
}

/**
 * Core harvest loop. Dependencies are injected so tests can run the whole
 * candidate → probe → frames → pool path without touching YouTube.
 */
export async function harvestEntity(options, deps = {}) {
  const d = { ...defaultDeps, ...deps };
  const {
    entityQuery,
    need = "",
    limit = DEFAULT_LIMIT,
    maxCandidates = MAX_CANDIDATES,
    clipSeconds = DEFAULT_CLIP_SECONDS,
    refresh = false,
    dryRun = false,
    forceAccept = [],
    textAudit = true,
    textPolicy = null,
    platform = null,
    manualReady = false,
    platformConfig = loadPlatformConfig(),
    registry = loadRegistry(DEFAULT_REGISTRY_URL),
    poolPath,
    catalogPath,
    rootDir,
    outputDir,
    ttlDays = DEFAULT_POOL_TTL_DAYS,
  } = options;
  const now = d.now();
  const started = Date.now();
  const resolution = resolveEntity(registry, entityQuery);
  const report = {
    entity: entityQuery,
    need,
    platform_filter: platform,
    started_at: now.toISOString(),
    status: "started",
    matched: resolution.matched,
    sources: resolution.sources.map((source) => ({
      platform: source.platform,
      handle: source.handle ?? null,
      url: source.url,
      priority: source.priority,
      status: source.status,
      native_ratio: source.native_ratio ?? null,
    })),
    coverage: resolution.coverage,
    blocked: null,
    session: null,
    takeover: null,
    listing_source: null,
    reused: [],
    candidates: [],
    accepted: [],
    rejected: [],
    timings_ms: {},
    pool: null,
  };

  if (!resolution.matched || resolution.sources.length === 0) {
    report.status = "needs_discovery";
    report.finished_at = d.now().toISOString();
    return report;
  }

  const platformSources = platform
    ? resolution.sources.filter((source) => source.platform === platform)
    : resolution.sources;
  if (platform && platformSources.length === 0) {
    report.status = "no_platform_source";
    report.finished_at = d.now().toISOString();
    return report;
  }

  const manualSources = platformSources.filter(
    (source) => platformConfig.platforms[source.platform]?.harvest === "manual_assisted",
  );
  const manualSource = manualSources[0] ?? null;
  const automatedSources = platformSources.filter((source) =>
    isHarvestableSource(source, platformConfig, { manualReady: false }),
  );
  let manualProbe = null;
  if (manualReady && manualSource && automatedSources.length === 0) {
    manualProbe = await d.probeSession({
      platform: manualSource.platform,
      source: manualSource,
      config: platformConfig,
    });
    report.session = manualProbe;
    if (!manualProbe.ok) {
      report.status = "manual_takeover_required";
      report.blocked = {
        ...blockedReport(manualSource, platformConfig),
        access: manualProbe.status ?? "login_required",
        reason: manualProbe.reason ?? blockedReport(manualSource, platformConfig).reason,
      };
      report.takeover = buildTakeoverPlan({
        platform: manualSource.platform,
        source: manualSource,
        config: platformConfig,
        entityQuery,
        need,
        limit,
        clipSeconds,
      });
      report.finished_at = d.now().toISOString();
      return report;
    }
  }

  const harvestable = platformSources.filter((source) =>
    isHarvestableSource(source, platformConfig, { manualReady: manualProbe?.ok === true }),
  );
  if (harvestable.length === 0) {
    if (manualSource) {
      report.status = "manual_takeover_required";
      report.blocked = blockedReport(manualSource, platformConfig);
      report.takeover = buildTakeoverPlan({
        platform: manualSource.platform,
        source: manualSource,
        config: platformConfig,
        entityQuery,
        need,
        limit,
        clipSeconds,
      });
      report.finished_at = d.now().toISOString();
      return report;
    }
    const blocked = platformSources
      .map((source) => ({ source, access: platformAccess(source.platform, platformConfig) }))
      .find(({ access }) => ["blocked", "rate_limited", "login_required"].includes(access.access));
    if (blocked) {
      report.status = "platform_blocked";
      report.blocked = blockedReport(blocked.source, platformConfig);
      report.finished_at = d.now().toISOString();
      return report;
    }
    const adapterOnly = platformSources
      .map((source) => ({ source, access: platformAccess(source.platform, platformConfig) }))
      .find(({ access }) => access.harvest === "adapter_only");
    if (adapterOnly) {
      report.status = "platform_adapter_only";
      report.blocked = blockedReport(adapterOnly.source, platformConfig);
      report.finished_at = d.now().toISOString();
      return report;
    }
    report.status = resolution.coverage.horizontal_only ? "horizontal_only" : "no_vertical_source";
    report.finished_at = d.now().toISOString();
    return report;
  }

  const source = rankHarvestSources(harvestable, platformConfig)[0];
  const sourcePlatform = getPlatform(source.platform, platformConfig);
  const sourceCookie = d.resolveCookie(source.platform, platformConfig);
  const sourceLimits = sourcePlatform.constraints;
  report.source = {
    platform: source.platform,
    handle: source.handle ?? null,
    url: source.url,
    priority: source.priority,
    status: source.status,
    limits: sourceLimits,
  };

  const pool = loadPool(poolPath);
  if (markStale(pool, { now: now.getTime(), ttlDays }) > 0) {
    savePool(pool, poolPath, { now: d.now });
  }
  const entryAvailable = (entry) =>
    [entry.files.clip, ...entry.files.frames].every((file) => existsSync(join(rootDir, file)));
  const reused = refresh
    ? []
    : selectReusable(pool.entries, {
        entityId: resolution.matched.id,
        need,
        limit,
        now: now.getTime(),
        ttlDays,
        isAvailable: entryAvailable,
      });
  report.reused = reused.map((entry) => ({
    id: entry.id,
    file: entry.files.clip,
    relevance: entry.relevance,
  }));

  if (!refresh && reused.length >= limit) {
    report.status = "reused";
    report.finished_at = d.now().toISOString();
    report.timings_ms.total = Date.now() - started;
    return report;
  }

  const remaining = Math.max(0, limit - reused.length);
  const listStarted = Date.now();
  let listing;
  try {
    let listResult;
    if (source.platform === "bilibili") {
      listResult = tryRunChecked(
        d,
        d.ytdlp,
        buildBilibiliSpaceListArgs(source.url, {
          maxCandidates,
          cookieSource: d.cookieSource ?? ytdlpCookieSource(),
        }),
        { timeout: 180000, maxBuffer: 64 * 1024 * 1024 },
      );
    } else {
      listResult = tryRunChecked(
        d,
        d.ytdlp,
        buildShortsListArgs(source.url, {
          maxCandidates,
          platform: source.platform,
          cookie: sourceCookie,
        }),
        { timeout: 180000, maxBuffer: 64 * 1024 * 1024 },
      );
    }
    report.timings_ms.list = Date.now() - listStarted;
    if (!execOk(listResult)) {
      const message = errorLine(listResult.stderr) || "yt-dlp listing failed";
      if (sourcePlatform.harvest === "manual_assisted") {
        const fallback = await d.fetchCdpListing({
          platform: source.platform,
          source,
          maxCandidates,
          config: platformConfig,
        });
        report.cdp = fallback.ok
          ? { status: "ok", entries: fallback.listing?.entries?.length ?? 0 }
          : { status: fallback.status ?? "failed", reason: fallback.reason ?? null };
        if (fallback.ok && (fallback.listing?.entries?.length ?? 0) > 0) {
          listing = fallback.listing;
          report.listing_source = "cdp_dom";
        } else {
          report.status = "manual_takeover_required";
          report.blocked = {
            ...blockedReport(source, platformConfig),
            access: fallback.status ?? classifySessionFailure(message),
            reason: fallback.reason ?? message,
          };
          report.takeover = buildTakeoverPlan({
            platform: source.platform,
            source,
            config: platformConfig,
            entityQuery,
            need,
            limit,
            clipSeconds,
          });
          report.finished_at = d.now().toISOString();
          return report;
        }
      } else {
        report.status =
          classifyHarvestError(message) === "blocked" ? "platform_blocked" : "list_failed";
        if (report.status === "platform_blocked") {
          report.blocked = {
            ...blockedReport(source, platformConfig),
            access: "blocked",
            reason: message,
          };
        } else {
          report.error = message;
        }
        report.finished_at = d.now().toISOString();
        return report;
      }
    }
    if (listing) {
      report.listing_source = report.listing_source ?? "cdp_dom";
    } else if (source.platform === "bilibili") {
      const flat = parseBilibiliSpaceFlat(listResult.stdout, { channelUrl: source.url });
      const metadataStarted = Date.now();
      listing = await enrichBilibiliCandidates(flat, {
        limit: Math.min(maxCandidates, BILIBILI_METADATA_LIMIT),
        fetchJson: d.fetchJson,
        sleep: d.sleep,
        intervalMs:
          (platformConfig.platforms.bilibili?.rate_limit?.min_interval_seconds ?? 1) * 1000,
        log: d.log,
      });
      report.timings_ms.metadata = Date.now() - metadataStarted;
      report.metadata = {
        fetched: listing.metadata_fetched,
        failed: listing.metadata_failed,
      };
      report.listing_source = "bilibili_view";
    } else {
      listing = parseShortsListJson(listResult.stdout, {
        channelUrl: source.url,
        platform: source.platform,
      });
      report.listing_source = "ytdlp";
    }
    if (source.platform !== "bilibili" && source.platform !== "youtube" && listing) {
      const metadataStarted = Date.now();
      const metadataLimit = Math.min(maxCandidates, 6);
      listing = await enrichYtdlpCandidates(listing, {
        platform: source.platform,
        limit: metadataLimit,
        fetchMetadata: (entry) => {
          const result = tryRunChecked(
            d,
            d.ytdlp,
            buildYtdlpMetadataArgs({ url: entry.url, cookie: sourceCookie }),
            {
              timeout: 60000,
              maxBuffer: 16 * 1024 * 1024,
            },
          );
          if (!execOk(result)) return { ok: false, error: errorLine(result.stderr) };
          return parseYtdlpVideoMetadata(source.platform, result.stdout, platformConfig);
        },
        sleep: d.sleep,
        intervalMs: (sourcePlatform.rate_limit?.min_interval_seconds ?? 5) * 1000,
        log: d.log,
      });
      report.timings_ms.metadata = Date.now() - metadataStarted;
      report.metadata = {
        fetched: listing.metadata_fetched,
        failed: listing.metadata_failed,
      };
    }
  } catch (error) {
    report.timings_ms.list = Date.now() - listStarted;
    report.status = "list_failed";
    report.error = error.message;
    report.finished_at = d.now().toISOString();
    return report;
  }

  // A missing binary is a refetch candidate, not a used one: a fresh checkout
  // must be able to re-download the same video instead of skipping it forever.
  const usedIds = new Set(
    pool.entries
      .filter((entry) => entry.entity_id === resolution.matched.id && entryAvailable(entry))
      .map((entry) => entry.video_id),
  );
  // `--force-accept` narrows the run to explicitly named videos whose only
  // failure was the pixel matte test. Recall misses on flat brand backgrounds
  // are adjudicated by a human contact sheet (2C-3 gap notes); orientation and
  // the rest of the pipeline stay enforced.
  const forcedIds = forceAccept.map((id) => String(id).trim()).filter(Boolean);
  const ranked = forcedIds.length
    ? forcedIds
        .map((videoId) => listing.entries.find((candidate) => candidate.video_id === videoId))
        .filter(Boolean)
    : rankCandidates(listing.entries, {
        need,
        usedIds,
        maxCandidates,
        maxSourceSeconds: sourceLimits.source_max_seconds,
      }).slice(0, Math.max(remaining * 3, remaining + 4));
  report.candidates = ranked.map((candidate) => ({
    video_id: candidate.video_id,
    title: candidate.title,
    author: candidate.author ?? null,
    duration_s: candidate.duration_s,
    width: candidate.width ?? null,
    height: candidate.height ?? null,
    relevance: candidate.relevance,
    score: round3(candidate.score),
    metadata_source: candidate.metadata_source ?? null,
    used: usedIds.has(candidate.video_id),
  }));

  if (dryRun) {
    report.status = "dry_run";
    report.finished_at = d.now().toISOString();
    report.timings_ms.total = Date.now() - started;
    return report;
  }

  const accepted = [];
  let downloaded = 0;
  for (const candidate of ranked) {
    if (accepted.length >= remaining) break;
    // Bilibili's view metadata arrives before the download. Reject an obviously
    // horizontal upload there so a 4K landscape video never burns bandwidth.
    if (candidate.width && candidate.height && !(candidate.height > candidate.width)) {
      report.rejected.push({
        video_id: candidate.video_id,
        reason: `metadata not portrait (${candidate.width}×${candidate.height})`,
      });
      continue;
    }
    const window = clipWindow(candidate.duration_s, clipSeconds);
    if (!window) {
      report.rejected.push({ video_id: candidate.video_id, reason: "source shorter than 4s" });
      continue;
    }

    const dir = join(rootDir, "assets", "vertical", resolution.matched.id, candidate.video_id);
    mkdirSync(dir, { recursive: true });
    const target = join(dir, "clip.mp4");
    const downloadStarted = Date.now();
    try {
      rmSync(target, { force: true });
      const downloadArgs =
        source.platform === "bilibili"
          ? buildBilibiliClipDownloadArgs({
              url: candidate.url,
              dest: target,
              clipSeconds: window.end,
              ffmpegLocation: d.ffmpeg ? dirname(d.ffmpeg) : null,
              cookieSource: d.cookieSource ?? ytdlpCookieSource(),
            })
          : buildClipDownloadArgs({
              url: candidate.url,
              dest: target,
              clipSeconds: window.end,
              ffmpegLocation: d.ffmpeg ? dirname(d.ffmpeg) : null,
              cookie: sourceCookie,
            });
      const download = runChecked(d, d.ytdlp, downloadArgs, {
        timeout: 240000,
        maxBuffer: 32 * 1024 * 1024,
        stdio: ["ignore", "pipe", "pipe"],
      });
      downloaded += 1;
      d.log(`downloaded ${candidate.video_id} (${Date.now() - downloadStarted}ms)`);
      if (!execOk(download)) {
        const message = errorLine(download.stderr);
        report.rejected.push({
          video_id: candidate.video_id,
          kind: classifyHarvestError(message),
          reason: `download failed: ${message}`,
        });
        rmSync(dir, { recursive: true, force: true });
        continue;
      }
    } catch (error) {
      report.rejected.push({
        video_id: candidate.video_id,
        kind: classifyHarvestError(error.message),
        reason: `download failed: ${error.message}`,
      });
      rmSync(dir, { recursive: true, force: true });
      continue;
    }

    const produced = resolveYtdlpOutputPath(target);
    if (!produced) {
      report.rejected.push({ video_id: candidate.video_id, reason: "download produced no file" });
      rmSync(dir, { recursive: true, force: true });
      continue;
    }
    if (produced !== target) {
      report.rejected.push({
        video_id: candidate.video_id,
        reason: `unexpected container ${produced.slice(target.length)}`,
      });
      rmSync(dir, { recursive: true, force: true });
      continue;
    }

    const probeStarted = Date.now();
    const probe = probeClip(d, target);
    report.timings_ms.probe = (report.timings_ms.probe ?? 0) + (Date.now() - probeStarted);
    if (!probe.ok) {
      report.rejected.push({
        video_id: candidate.video_id,
        reason: `probe: ${probe.error ?? "unreadable"}`,
      });
      rmSync(dir, { recursive: true, force: true });
      continue;
    }
    if (!(probe.height > probe.width)) {
      report.rejected.push({
        video_id: candidate.video_id,
        reason: `container not portrait (${probe.width}×${probe.height})`,
      });
      rmSync(dir, { recursive: true, force: true });
      continue;
    }
    // The Shorts listing often omits duration, so clipWindow() cannot catch a
    // source shorter than the 4s floor. Re-check after probing (#1711 2C-3).
    if (probe.duration < MIN_CLIP_SECONDS) {
      report.rejected.push({
        video_id: candidate.video_id,
        reason: `source shorter than ${MIN_CLIP_SECONDS}s (${probe.duration.toFixed(2)}s)`,
      });
      rmSync(dir, { recursive: true, force: true });
      continue;
    }
    const limits = checkConstraints(
      source.platform,
      {
        duration_s: probe.duration,
        width: probe.width,
        height: probe.height,
        bitrate_bps: probe.bitRate,
      },
      platformConfig,
    );
    if (!limits.ok) {
      report.rejected.push({
        video_id: candidate.video_id,
        reason: `platform limits: ${limits.violations.join("; ")}`,
        limits: limits.limits,
      });
      rmSync(dir, { recursive: true, force: true });
      continue;
    }

    const sample = sampleFrames(d, {
      clip: target,
      duration: probe.duration,
      dir,
      videoId: candidate.video_id,
    });
    if (!sample.ok) {
      report.rejected.push({ video_id: candidate.video_id, reason: sample.error });
      rmSync(dir, { recursive: true, force: true });
      continue;
    }
    const native = decideNativeVertical({
      width: probe.width,
      height: probe.height,
      frames: sample.frames.map((frame) => frame.stats),
    });
    const forcedCandidate = forcedIds.includes(candidate.video_id);
    const overrideEligible =
      forcedCandidate &&
      !native.native &&
      probe.width < probe.height &&
      /^(flat matte|low-detail top\/bottom)/.test(native.reason ?? "");
    if (!native.native && !overrideEligible) {
      report.rejected.push({
        video_id: candidate.video_id,
        reason: native.reason,
        confidence: native.confidence,
        evidence: native.evidence,
      });
      rmSync(dir, { recursive: true, force: true });
      continue;
    }

    // Text audit runs before the pool write: the same three frames the native
    // detector already sampled are enough to say what language the burned-in
    // text is in and how risky it is. Defaults to mark-only; an enforced policy
    // is the only thing that turns a configured reject into a rejection.
    const policy = textPolicy ?? loadTextPolicy();
    const text = textAudit
      ? await auditTextFrames({
          frames: sample.frames.map((frame) => ({
            file: frame.file,
            display: toCatalogPath(rootDir, frame.file),
            at: frame.at,
          })),
          policy,
          ocrFrame: d.ocrFrame,
          vlmFrame: d.vlmFrame,
        })
      : {
          status: "disabled",
          on_screen_language: "unknown",
          text_risk: "unknown",
          reasons: [],
          action: "unknown",
          audit: { status: "disabled" },
        };
    if (policy.mode === "enforce" && text.action === "reject") {
      report.rejected.push({
        video_id: candidate.video_id,
        kind: "text_risk",
        reason: `text risk ${text.text_risk}: ${text.reasons.join(", ") || "policy"}`,
      });
      rmSync(dir, { recursive: true, force: true });
      continue;
    }

    const clipPath = toCatalogPath(rootDir, target);
    const framePaths = sample.frames.map((frame) => toCatalogPath(rootDir, frame.file));
    const frameSize = sample.frameSize ?? {
      width: FRAME_WIDTH,
      height: Math.round((FRAME_WIDTH * probe.height) / probe.width / 2) * 2,
    };
    const platformDescriptor = getPlatform(source.platform, platformConfig);
    const platformHandle =
      parseSourceUrl(source.platform, source.url, platformConfig)?.handle ??
      source.handle ??
      source.url;
    const entry = {
      id: entryId(resolution.matched.id, candidate.video_id),
      entity_id: resolution.matched.id,
      source_id: `${source.platform}:${platformHandle}`,
      platform: source.platform,
      video_id: candidate.video_id,
      source_url: candidate.url,
      title: candidate.title,
      published_at: candidate.published_at,
      duration_s: round3(probe.duration),
      clip_start_s: window.start,
      clip_end_s: round3(Math.min(probe.duration, window.end)),
      files: { clip: clipPath, frames: framePaths },
      width: probe.width,
      height: probe.height,
      frame_width: frameSize.width,
      frame_height: frameSize.height,
      native_vertical: true,
      native_confidence: overrideEligible ? 0.3 : native.confidence,
      native_evidence: overrideEligible
        ? `${native.reason}; manual override (--force-accept) after contact-sheet review`
        : native.evidence,
      needs_review: overrideEligible ? true : native.needsReview || text.action === "review",
      ...(overrideEligible ? { native_override: "manual" } : {}),
      content_type: inferContentType(candidate.title),
      on_screen_language: text.on_screen_language ?? "unknown",
      text_risk: text.text_risk ?? "unknown",
      text_risk_reasons: text.reasons ?? [],
      text_policy_action: text.action ?? "unknown",
      text_audit: text.audit ?? { status: text.status ?? "unknown" },
      topic_keywords: [...new Set([...tokenize(candidate.title), ...tokenize(need)])].slice(0, 12),
      author: candidate.author ?? null,
      source_language: platformDescriptor.source_language,
      platform_metadata: {
        platform: source.platform,
        author: candidate.author ?? null,
        title: candidate.title ?? "",
        published_at: candidate.published_at ?? null,
        duration_s: candidate.duration_s ?? round3(probe.duration),
        width: candidate.width ?? probe.width,
        height: candidate.height ?? probe.height,
        source_url: candidate.url,
        extracted_from: candidate.metadata_source ?? "listing",
      },
      rights: source.rights ?? platformDescriptor.rights_default,
      credit: creditFor(source.platform, resolution.matched.name, platformConfig),
      sha256: sha256File(readFileSync(target)),
      harvested_at: d.now().toISOString(),
      status: POOL_STATUS.ACTIVE,
    };
    const duplicate = pool.entries.find(
      (candidateEntry) => candidateEntry.sha256 === entry.sha256 && candidateEntry.id !== entry.id,
    );
    if (duplicate) {
      report.rejected.push({
        video_id: candidate.video_id,
        reason: `duplicate clip sha256 of ${duplicate.id}`,
      });
      rmSync(dir, { recursive: true, force: true });
      continue;
    }
    upsertEntry(pool, entry);
    savePool(pool, poolPath, { now: d.now });
    appendCatalog(catalogPath, catalogEntriesFor(entry), {
      header: `vertical pool: ${resolution.matched.id}/${candidate.video_id} (${d.now().toISOString().slice(0, 10)})`,
    });
    accepted.push(entry);
    report.accepted.push({
      id: entry.id,
      platform: entry.platform,
      file: entry.files.clip,
      frames: entry.files.frames,
      width: entry.width,
      height: entry.height,
      author: entry.author,
      native_confidence: entry.native_confidence,
      needs_review: entry.needs_review,
      native_override: entry.native_override ?? null,
      content_type: entry.content_type,
      on_screen_language: entry.on_screen_language,
      text_risk: entry.text_risk,
      text_policy_action: entry.text_policy_action,
    });
  }

  report.status = accepted.length > 0 ? "harvested" : "no_usable_clip";
  report.downloaded = downloaded;
  report.finished_at = d.now().toISOString();
  report.timings_ms.total = Date.now() - started;
  report.pool = {
    total: pool.entries.length,
    entity: pool.entries.filter((entry) => entry.entity_id === resolution.matched.id).length,
  };

  if (outputDir) {
    mkdirSync(outputDir, { recursive: true });
    const stamp = now.toISOString().replace(/[:.]/g, "-");
    const reportPath = join(outputDir, `${safeName(resolution.matched.id)}-${stamp}.json`);
    writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
    report.report_path = reportPath;
  }
  return report;
}
