/**
 * vertical-bilibili.mjs — Bilibili collector for the 2C vertical pool
 * (#1711 2C-6).
 *
 * Two public surfaces, no new API:
 *   1. a flat space listing through yt-dlp (`BilibiliSpaceVideo`), which is the
 *      only listing path that worked in 2C-6 (the space HTML is JS-rendered and
 *      the unauthenticated `arc/search` endpoint answers a 412 shell);
 *   2. the public `x/web-interface/view` endpoint for per-video metadata
 *      (title, author, duration, dimensions, publish date). 2B already used
 *      this endpoint for its census.
 *
 * The collector enriches only the first N recent uploads (`BILIBILI_METADATA_LIMIT`)
 * and paces every request; it never walks a channel archive.
 */
import {
  YTDLP_BROWSER_UA,
  ytdlpCookieSource,
  ytdlpPacingArgs,
  ytdlpProxyEnv,
} from "./ytdlp-guard.mjs";
import { parseMetadata } from "./vertical-platforms.mjs";

export const BILIBILI_VIEW_ENDPOINT = "https://api.bilibili.com/x/web-interface/view";
export const BILIBILI_METADATA_LIMIT = 12;

export function bilibiliViewUrl(bvid) {
  return `${BILIBILI_VIEW_ENDPOINT}?bvid=${encodeURIComponent(bvid)}`;
}

/** Flat playlist rows carry only an id/url; title and duration come from `view`. */
export function parseBilibiliSpaceFlat(text, { channelUrl = "" } = {}) {
  const raw = JSON.parse(text);
  const entries = Array.isArray(raw?.entries) ? raw.entries : [];
  return {
    channel: raw?.channel ?? raw?.uploader ?? null,
    channel_url: raw?.webpage_url ?? raw?.original_url ?? channelUrl,
    entries: entries
      .map((entry, index) => {
        const videoId = entry?.id ?? null;
        if (!videoId) return null;
        return {
          video_id: String(videoId),
          bvid: String(videoId),
          title: entry?.title ?? "",
          url: entry?.url ?? `https://www.bilibili.com/video/${videoId}`,
          duration_s: null,
          published_at: null,
          author: null,
          width: null,
          height: null,
          index,
          metadata_source: "flat_listing",
        };
      })
      .filter(Boolean),
  };
}

function spaceVideoUrl(channelUrl) {
  const base = String(channelUrl ?? "")
    .trim()
    .replace(/\/+$/, "");
  return /\/video$/.test(base) ? base : `${base}/video`;
}

export function buildBilibiliSpaceListArgs(
  channelUrl,
  { maxCandidates = 30, cookieSource = ytdlpCookieSource() } = {},
) {
  const proxy = ytdlpProxyEnv().http_proxy;
  const args = [];
  if (cookieSource) args.push("--cookies-from-browser", cookieSource);
  args.push(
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
  );
  if (proxy) args.push("--proxy", proxy);
  args.push(spaceVideoUrl(channelUrl));
  return args;
}

export function buildBilibiliClipDownloadArgs({
  url,
  dest,
  clipSeconds,
  cookieSource = ytdlpCookieSource(),
  ffmpegLocation = null,
}) {
  const proxy = ytdlpProxyEnv().http_proxy;
  const args = ["--no-playlist"];
  if (cookieSource) args.push("--cookies-from-browser", cookieSource);
  args.push(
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
  );
  if (ffmpegLocation) args.push("--ffmpeg-location", ffmpegLocation);
  if (proxy) args.push("--proxy", proxy);
  args.push("-o", dest, url);
  return args;
}

/**
 * One metadata request. A captcha/412/error envelope is a null result with an
 * error string, never a guessed title or size.
 */
export async function fetchBilibiliMetadata({ bvid, fetchJson, headers = {} }) {
  try {
    const payload = await fetchJson(bilibiliViewUrl(bvid), {
      headers: {
        "User-Agent": YTDLP_BROWSER_UA,
        Referer: "https://www.bilibili.com/",
        Accept: "application/json",
        ...headers,
      },
    });
    const metadata = parseMetadata("bilibili", payload);
    return metadata
      ? { ok: true, metadata }
      : { ok: false, error: "view payload carried no bilibili metadata" };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}

/**
 * Attach `view` metadata to the first `limit` flat rows. Failures stay on the
 * row (`metadata_error`) so a later candidate can still be ranked and probed.
 */
export async function enrichBilibiliCandidates(
  listing,
  {
    limit = BILIBILI_METADATA_LIMIT,
    fetchJson,
    sleep = async () => {},
    intervalMs = 1000,
    headers = {},
    log = () => {},
  } = {},
) {
  const entries = [...(listing?.entries ?? [])];
  const targets = Math.min(Math.max(0, limit), entries.length);
  let fetched = 0;
  let failed = 0;
  for (let index = 0; index < targets; index += 1) {
    const entry = entries[index];
    const result = await fetchBilibiliMetadata({
      bvid: entry.bvid ?? entry.video_id,
      fetchJson,
      headers,
    });
    if (result.ok) {
      fetched += 1;
      const metadata = result.metadata;
      entries[index] = {
        ...entry,
        title: metadata.title || entry.title,
        author: metadata.author ?? entry.author,
        published_at: metadata.published_at ?? entry.published_at,
        duration_s: metadata.duration_s ?? entry.duration_s,
        width: metadata.width ?? entry.width,
        height: metadata.height ?? entry.height,
        metadata_source: "bilibili_view",
      };
    } else {
      failed += 1;
      entries[index] = { ...entry, metadata_error: result.error };
      log(`bilibili metadata failed for ${entry.video_id}: ${result.error}`);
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
