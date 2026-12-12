/**
 * Shared media-binary resolver.
 *
 * Kept free of top-level `existsSync` calls so modules such as
 * `ytdlp-guard.mjs` can import it without triggering filesystem probes while
 * a test is still initializing its `fs` mock. `ffmpeg-bins.mjs` owns the
 * ffmpeg-specific constants and evaluates them at import time; yt-dlp should
 * not pay that side effect just to resolve its own binary.
 *
 * @module media-binary
 */

import { existsSync } from "node:fs";

/**
 * Pick a media binary: override → preferred build / candidates if installed → PATH.
 *
 * @param {object} p
 * @param {string} p.preferred - absolute path to the preferred build
 * @param {string[]} [p.candidates=[]] - additional absolute paths, in order
 * @param {string} p.fallback - PATH-resolved command name
 * @param {string} p.envKey - override variable name
 * @param {NodeJS.ProcessEnv} [p.env=process.env]
 * @param {(path: string) => boolean} [p.exists=existsSync] - test seam
 * @returns {string}
 */
export function resolveMediaBinary({
  preferred,
  candidates = [],
  fallback,
  envKey,
  env = process.env,
  exists = existsSync,
}) {
  const override = env[envKey]?.trim();
  if (override) return override;
  for (const candidate of [preferred, ...candidates]) {
    if (candidate && exists(candidate)) return candidate;
  }
  return fallback;
}
