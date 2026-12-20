/**
 * Download one official video asset without touching its streams.
 *
 * The 2026-12-19 audio ruling only helps when the file on disk still has its
 * original sound. A manual `curl` / browser save gives no signal at all about
 * whether the downloaded mp4 carries an audio track, so this helper writes the
 * response bytes unchanged and immediately probes the result with ffprobe.
 *
 * It never re-encodes or strips streams: `-an` here would be the exact bug the
 * preflight gate is meant to catch. The caller decides what to do with
 * `probe.hasAudio`; the CLI surfaces it as a loud line and can refuse a
 * silent file with `--require-audio`.
 *
 * @module video-asset-fetch
 */
import { createWriteStream, mkdirSync, renameSync, unlinkSync } from "fs";
import { dirname } from "path";
import { Readable, Transform } from "stream";
import { pipeline } from "stream/promises";
import { probeMedia as realProbeMedia } from "./media-probe.mjs";

/** Largest official film we will download in one go (a 39MB homepage film fits easily). */
export const MAX_VIDEO_ASSET_BYTES = 300 * 1024 * 1024;

/** Browser-like User-Agent for sites whose CDN refuses bare Node/curl requests. */
export const VIDEO_ASSET_USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

/** @param {string} value */
export function isHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Decide whether a response content-type is plausible for a video download.
 * Missing headers are accepted (some object stores omit them); HTML/JSON
 * error pages are rejected before they can be saved as an `.mp4`.
 *
 * @param {string} contentType
 * @returns {{ok: boolean, detail: string}}
 */
export function classifyAssetContentType(contentType) {
  const type = String(contentType || "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  if (!type) return { ok: true, detail: "missing content-type" };
  if (
    type.startsWith("video/") ||
    type === "application/octet-stream" ||
    type === "binary/octet-stream" ||
    type === "application/mp4"
  ) {
    return { ok: true, detail: type };
  }
  return { ok: false, detail: `unexpected content-type ${type}` };
}

/**
 * Human-readable probe summary for the CLI (pure, so tests can pin wording).
 *
 * @param {{hasAudio?: boolean, width?: number, height?: number, durationMs?: number}|null} probe
 * @returns {{hasAudio: boolean|null, videoLine: string, audioLine: string}}
 */
export function formatAssetProbeSummary(probe) {
  if (!probe) {
    return {
      hasAudio: null,
      videoLine: "Video: probe unavailable (ffprobe failed or binary missing)",
      audioLine:
        "Audio: unknown — run ffprobe on the saved file before writing scene-data or audioMode",
    };
  }
  const resolution =
    probe.width > 0 && probe.height > 0 ? `${probe.width}×${probe.height}` : "resolution unknown";
  const duration = Number.isFinite(probe.durationMs)
    ? `${(probe.durationMs / 1000).toFixed(1)}s`
    : "duration unknown";
  return {
    hasAudio: Boolean(probe.hasAudio),
    videoLine: `Video: ${resolution}, ${duration}`,
    audioLine: probe.hasAudio
      ? "Audio: yes — evidence clips keep it by default (volume 0.25, ducked to 0.5 under narration)"
      : 'Audio: none — the file has no audio stream; check the original page/account for a with-sound version before writing audioMode: "silent-by-design"',
  };
}

/**
 * Download a video URL to `outPathAbs` byte-for-byte, then probe it.
 *
 * @param {object} options
 * @param {string} options.url
 * @param {string} options.outPathAbs
 * @param {string} [options.referer] - page URL for hotlink-protected CDNs
 * @param {string} [options.userAgent]
 * @param {typeof fetch} [options.fetchFn]
 * @param {(abs: string) => object|null} [options.probeMedia]
 * @param {number} [options.maxBytes]
 * @param {number} [options.timeoutMs]
 * @returns {Promise<{outPathAbs: string, bytes: number, contentType: string, probe: object|null}>}
 */
export async function downloadVideoAsset({
  url,
  outPathAbs,
  referer = null,
  userAgent = VIDEO_ASSET_USER_AGENT,
  fetchFn = globalThis.fetch,
  probeMedia = realProbeMedia,
  maxBytes = MAX_VIDEO_ASSET_BYTES,
  timeoutMs = 120000,
}) {
  if (!isHttpUrl(url)) {
    throw new Error(`url must be http(s), got ${JSON.stringify(url)}`);
  }
  if (!outPathAbs) {
    throw new Error("outPathAbs is required");
  }

  const headers = {
    "User-Agent": userAgent,
    Accept: "video/*,*/*;q=0.8",
  };
  if (referer) headers.Referer = referer;

  const resp = await fetchFn(url, {
    headers,
    redirect: "follow",
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!resp.ok) {
    throw new Error(`download failed: HTTP ${resp.status}`);
  }
  const contentType = resp.headers?.get?.("content-type") || "";
  const typeCheck = classifyAssetContentType(contentType);
  if (!typeCheck.ok) {
    throw new Error(`download refused: ${typeCheck.detail}`);
  }
  if (!resp.body) {
    throw new Error("download failed: empty response body");
  }

  mkdirSync(dirname(outPathAbs), { recursive: true });
  const tmp = `${outPathAbs}.${process.pid}-${Date.now()}.tmp`;
  let bytes = 0;
  try {
    const source =
      typeof resp.body.getReader === "function"
        ? Readable.fromWeb(resp.body)
        : Readable.from(resp.body);
    const counter = new Transform({
      transform(chunk, _encoding, callback) {
        bytes += chunk.length;
        if (bytes > maxBytes) {
          callback(
            new Error(
              `download exceeds size limit (${(maxBytes / 1024 / 1024).toFixed(0)} MB) — use curl or raise the limit`,
            ),
          );
          return;
        }
        callback(null, chunk);
      },
    });
    await pipeline(source, counter, createWriteStream(tmp));
    renameSync(tmp, outPathAbs);
  } catch (error) {
    try {
      unlinkSync(tmp);
    } catch {
      // Nothing was written, or the rename already consumed it.
    }
    throw error;
  }

  const probe = probeMedia(outPathAbs);
  return { outPathAbs, bytes, contentType, probe };
}
