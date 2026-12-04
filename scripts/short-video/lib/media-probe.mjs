/**
 * Media Probe — ffprobe wrapper for video metadata extraction.
 *
 * Wraps ffprobe calls to extract structured media metadata (duration, fps,
 * audio presence, dimensions, rotation). Returns null on any failure so
 * callers can gracefully fall back to default values.
 *
 * API:
 *   probeMedia(videoPath)       → ProbeResult | null
 *   parseProbeOutput(rawOutput) → ProbeResult | null  (pure function)
 *
 * Duration-only probing (audio or video) reuses `getDurationSync` from
 * lib/tts/ffmpeg-cmd.mjs — the argv-safe ffprobe seam the render doors use.
 * Both of that file's probes (sync and async) are argv-only as of the #319
 * deferred class sweep.
 *
 * ffprobe binary: resolved by `lib/ffmpeg-bins.mjs` (#1118) — ffmpeg-full when
 * installed, else PATH. This module used to carry its own copy of that rule.
 *
 * @module media-probe
 */

import { execFileSync, spawnSync } from "child_process";
import { existsSync } from "fs";
import { FFPROBE_BIN } from "./ffmpeg-bins.mjs";

// ─── Constants ───

const ffprobeCmd = FFPROBE_BIN;

/**
 * @typedef {Object} ProbeResult
 * @property {number} durationMs - Duration in milliseconds
 * @property {number} fps - Frames per second (0 if unavailable)
 * @property {boolean} hasAudio - Whether an audio stream is present
 * @property {number} width - Video width in pixels (0 if unavailable)
 * @property {number} height - Video height in pixels (0 if unavailable)
 * @property {number} rotation - Rotation in degrees (0 if none)
 */

// ─── Pure function: parse ffprobe JSON output ───

/**
 * Parse raw ffprobe JSON output into a ProbeResult.
 *
 * Expects JSON with `streams` array and `format.duration` string.
 * Finds the first video stream for width/height/fps/rotation.
 * Checks for any audio stream to set hasAudio.
 *
 * Returns null if:
 *   - Input is null/empty/malformed
 *   - No video stream found
 *   - Duration is missing (critical for window computation)
 *
 * @param {string|null|undefined} rawOutput - Raw ffprobe JSON output
 * @returns {ProbeResult|null}
 */
export function parseProbeOutput(rawOutput) {
  if (!rawOutput || typeof rawOutput !== "string" || !rawOutput.trim()) {
    return null;
  }

  let data;
  try {
    data = JSON.parse(rawOutput);
  } catch {
    return null;
  }

  if (!data || !Array.isArray(data.streams) || data.streams.length === 0) {
    return null;
  }

  // Find first video stream
  const videoStream = data.streams.find((s) => s.codec_type === "video");
  if (!videoStream) {
    // No video stream — likely audio-only file
    return null;
  }

  // Duration is critical — must be present
  const durationStr = data.format?.duration;
  if (!durationStr) {
    return null;
  }
  const durationSec = parseFloat(durationStr);
  if (isNaN(durationSec)) {
    return null;
  }

  // Parse fps from "num/den" format (e.g., "30/1", "30000/1001")
  let fps = 0;
  const rFrameRate = videoStream.r_frame_rate;
  if (rFrameRate && typeof rFrameRate === "string") {
    const parts = rFrameRate.split("/");
    if (parts.length === 2) {
      const num = parseFloat(parts[0]);
      const den = parseFloat(parts[1]);
      if (den !== 0 && !isNaN(num) && !isNaN(den)) {
        fps = num / den;
      }
    } else if (parts.length === 1) {
      const val = parseFloat(parts[0]);
      if (!isNaN(val)) fps = val;
    }
  }

  // Check for audio stream
  const hasAudio = data.streams.some((s) => s.codec_type === "audio");

  const rotation = rotationOf(videoStream);

  return {
    durationMs: Math.round(durationSec * 1000),
    fps: Math.round(fps * 100) / 100, // round to 2 decimal places
    hasAudio,
    width: videoStream.width || 0,
    height: videoStream.height || 0,
    rotation,
  };
}

/**
 * ffprobe's display rotation for a stream.
 *
 * Codes the same rule for video and stills: tags.rotate first (older ffmpeg),
 * then side_data_list[].rotation (current). Callers that judge display shape
 * swap width/height when `isQuarterTurn(rotation)` is true.
 *
 * @param {object|null} stream
 * @returns {number} degrees
 */
function rotationOf(stream) {
  let rotation = 0;
  if (stream?.tags?.rotate) {
    rotation = parseInt(stream.tags.rotate, 10) || 0;
  } else if (Array.isArray(stream?.side_data_list)) {
    for (const sideData of stream.side_data_list) {
      if (typeof sideData.rotation === "number") {
        rotation = sideData.rotation;
        break;
      }
    }
  }
  return rotation;
}

/**
 * Whether a rotation swaps the display axes.
 *
 * ffprobe reports the same quarter turn as +90 or -90 depending on the source
 * and container. `Math.abs(rotation) % 180 === 90` accepts both signs, so a
 * portrait JPEG is not classified as landscape just because its EXIF says -90.
 *
 * @param {number} rotation degrees
 * @returns {boolean}
 */
export function isQuarterTurn(rotation) {
  return Math.abs(rotation) % 180 === 90;
}

/**
 * Is a usable ffprobe reachable? `probeMedia` swallows every failure into
 * `null`, so a caller that must distinguish "this asset is broken" from "this
 * machine cannot decode anything" (the final media gate, #759) asks this first.
 * Cached: the answer does not change within a run.
 *
 * @returns {boolean}
 */
let probeToolCached;
export function probeToolAvailable() {
  if (probeToolCached !== undefined) return probeToolCached;
  let ok = false;
  try {
    ok = spawnSync(ffprobeCmd, ["-version"], { encoding: "utf8", timeout: 5000 }).status === 0;
  } catch {
    ok = false;
  }
  probeToolCached = ok;
  return ok;
}

// ─── I/O function: run ffprobe ───

/**
 * Probe a video file using ffprobe to extract metadata.
 *
 * Returns structured ProbeResult or null on any failure (file not found,
 * ffprobe error, corrupt file, etc.). Never throws.
 *
 * @param {string} videoPath - Absolute path to the video file
 * @returns {ProbeResult|null}
 */
export function probeMedia(videoPath) {
  if (!videoPath || !existsSync(videoPath)) {
    return null;
  }

  try {
    // argv form, never a shell string: a file name is data, and a path with
    // shell metacharacters must not be executed (#319 OCR video batch scan —
    // same class as #380's compile-series fix).
    const raw = execFileSync(
      ffprobeCmd,
      ["-v", "quiet", "-print_format", "json", "-show_format", "-show_streams", videoPath],
      { encoding: "utf8", timeout: 10000 },
    );
    return parseProbeOutput(raw);
  } catch {
    return null;
  }
}

/**
 * Read an image's pixel dimensions.
 *
 * `probeMedia` cannot serve this: `parseProbeOutput` requires
 * `format.duration`, which an image does not carry, so it returns null for
 * every JPEG/PNG. #1304 needs dimensions BEFORE the pre-filter — the shape
 * gate is keyword-independent and cannot lean on `resolution` (only Pexels and
 * a few others report it), while focus detection deliberately runs after that
 * gate (T06). One ffprobe per image is ~60ms against a ~45s VLM call per
 * banner that would otherwise be judged.
 *
 * Never throws. A missing or undecodable file returns null, and the caller
 * must read that as "not measured" — never as "rejected".
 *
 * Dimensions are the **display** shape: a 4032×3024 JPEG with EXIF orientation
 * 90 returns 3024×4032, matching what browsers and Remotion draw. The crop
 * gate compares source shape against the frame, so coded dimensions would
 * invert a rotated portrait into a false "landscape" verdict.
 *
 * @param {string} imagePath - absolute path to the image
 * @returns {{width: number, height: number, rotation: number}|null}
 */
export function probeImageDimensions(imagePath) {
  if (!imagePath || !existsSync(imagePath)) return null;
  try {
    const raw = execFileSync(
      ffprobeCmd,
      [
        "-v",
        "quiet",
        "-print_format",
        "json",
        "-select_streams",
        "v:0",
        "-show_streams",
        imagePath,
      ],
      { encoding: "utf8", timeout: 10000 },
    );
    return parseImageDimensionsOutput(raw);
  } catch {
    return null;
  }
}

/**
 * Pure parser for `probeImageDimensions` (#1304, EXIF shape #1753).
 *
 * @param {string} raw ffprobe JSON
 * @returns {{width: number, height: number, rotation: number}|null}
 */
export function parseImageDimensionsOutput(raw) {
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  const stream = Array.isArray(parsed?.streams) ? parsed.streams[0] : null;
  const codedWidth = Number(stream?.width);
  const codedHeight = Number(stream?.height);
  if (!(codedWidth > 0) || !(codedHeight > 0)) return null;
  const rotation = rotationOf(stream);
  const swap = isQuarterTurn(rotation);
  return {
    width: swap ? codedHeight : codedWidth,
    height: swap ? codedWidth : codedHeight,
    rotation,
  };
}
