/**
 * Download one official video asset without touching its streams.
 *
 * The 2026-12-19 audio ruling only helps when the file on disk still has its
 * original sound. A manual `curl` / browser save gives no signal at all about
 * whether the downloaded mp4 carries an audio track, so this helper reuses
 * `downloadDirectHttp` (bytes untouched, content-type/size guarded), writes the
 * bytes to the pack and immediately probes the result with ffprobe.
 *
 * It never re-encodes or strips streams: `-an` here would be the exact bug the
 * preflight gate is meant to catch. The caller decides what to do with
 * `probe.hasAudio`; the CLI surfaces it as a loud line and can refuse a
 * silent file with `--require-audio`.
 *
 * @module video-asset-fetch
 */
import { mkdirSync, renameSync, unlinkSync, writeFileSync } from "fs";
import { dirname } from "path";
import { probeMedia as realProbeMedia } from "./media-probe.mjs";
import { downloadDirectHttp } from "./video-downloaders.mjs";
import { isHttpUrl } from "./media-language.mjs";
import { YTDLP_BROWSER_UA } from "./ytdlp-guard.mjs";

export { isHttpUrl };

/** Largest official film we will download in one go (a 39MB homepage film fits easily). */
export const MAX_VIDEO_ASSET_BYTES = 300 * 1024 * 1024;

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
  userAgent = YTDLP_BROWSER_UA,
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

  const result = await downloadDirectHttp(url, {
    fetchFn,
    headers,
    maxBytes,
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (result.status !== "downloaded") {
    const reason = result.reason || "download failed";
    if (reason === "non-media-mime") {
      throw new Error(
        `download refused: unexpected content-type ${result.mimeType || "non-media response"}`,
      );
    }
    if (reason === "exceeds-size-limit") {
      throw new Error(
        `download exceeds size limit (${(maxBytes / 1024 / 1024).toFixed(0)} MB) — use curl or raise the limit`,
      );
    }
    if (reason.startsWith("http-")) {
      throw new Error(`download failed: HTTP ${reason.slice(5)}`);
    }
    throw new Error(`download failed: ${reason}`);
  }
  if (result.mimeType?.startsWith("image/")) {
    throw new Error(`download refused: unexpected content-type ${result.mimeType}`);
  }
  if (!result.buffer) {
    throw new Error("download failed: empty response body");
  }

  mkdirSync(dirname(outPathAbs), { recursive: true });
  const tmp = `${outPathAbs}.${process.pid}-${Date.now()}.tmp`;
  try {
    writeFileSync(tmp, result.buffer);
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
  return {
    outPathAbs,
    bytes: result.byteLength,
    contentType: result.mimeType || "",
    probe,
  };
}
