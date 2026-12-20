#!/usr/bin/env node
/**
 * fetch-video-asset.mjs — save one official video file into a content pack
 * and print its ffprobe audio status on arrival.
 *
 * Why a helper instead of bare curl: the 2026-12-19 audio ruling depends on
 * knowing whether the file on disk actually carries sound. This CLI writes
 * the response bytes unchanged (it never runs ffmpeg or strips streams), then
 * probes the saved file and prints `Audio: yes` / `Audio: none` / `Audio: unknown`.
 *
 * Usage:
 *   node scripts/short-video/fetch-video-asset.mjs \
 *     --content <slug> --url <video-url> --out assets/<name>.mp4 \
 *     [--referer <page-url>] [--force] [--require-audio]
 *
 * --out is relative to `content/<slug>/` (an absolute path inside that folder
 * is accepted too). An existing file is kept unless `--force` is passed.
 * Exit codes: 0 saved (and, with --require-audio, has audio), 1 failure.
 */

import { existsSync, realpathSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { containedPath } from "./lib/path-safety.mjs";
import {
  downloadVideoAsset,
  formatAssetProbeSummary,
  isHttpUrl,
} from "./lib/video-asset-fetch.mjs";

const BASE_DIR = dirname(fileURLToPath(import.meta.url));
const CONTENT_ROOT = resolve(join(BASE_DIR, "content"));

const HELP = `Download one video asset into a content pack and report its audio track

  node scripts/short-video/fetch-video-asset.mjs \\
    --content <slug> --url <video-url> --out assets/<name>.mp4 [options]

  --content <slug>   Content pack under scripts/short-video/content/
  --url <url>        Direct http(s) video URL (from official-media-probe or the page source)
  --out <path>       Destination inside content/<slug>/ (e.g. assets/official-demo.mp4)
  --referer <url>    Page URL to send as Referer for hotlink-protected CDNs
  --force            Overwrite an existing file
  --require-audio    Exit 1 when the saved file has no confirmed audio stream

Output prints the saved path, ffprobe resolution/duration, and:
  Audio: yes      the source track is present — keep the default quiet bed
  Audio: none     the source file has no audio stream — verify the original
                  page/account has no with-sound version before silent-by-design
  Audio: unknown  ffprobe could not measure the file; do not guess
`;

/**
 * @param {string[]} args
 * @returns {{content: string|null, url: string|null, out: string|null,
 *            referer: string|null, force: boolean, requireAudio: boolean, help: boolean}}
 */
export function parseFetchArgs(args) {
  const value = (name) => {
    const index = args.indexOf(`--${name}`);
    return index >= 0 && index + 1 < args.length && !args[index + 1].startsWith("--")
      ? args[index + 1]
      : null;
  };
  return {
    content: value("content"),
    url: value("url"),
    out: value("out"),
    referer: value("referer"),
    force: args.includes("--force"),
    requireAudio: args.includes("--require-audio"),
    help: args.includes("--help") || args.includes("-h"),
  };
}

/** Resolve a content slug under the content root and refuse escapes. */
export function resolveContentDir(slug, contentRoot = CONTENT_ROOT) {
  try {
    return containedPath(contentRoot, slug);
  } catch {
    throw new Error(`--content "${slug}" must name a pack inside ${contentRoot}`);
  }
}

/** Resolve `--out` inside the pack directory (relative or absolute-inside). */
export function resolveOutPath(contentDirAbs, out) {
  const relativeOut = isAbsolute(out) ? relative(contentDirAbs, out) : out;
  if (!relativeOut || relativeOut.startsWith("..") || isAbsolute(relativeOut)) {
    throw new Error(`--out "${out}" must stay inside ${contentDirAbs}`);
  }
  return containedPath(contentDirAbs, relativeOut.split(sep).join("/"));
}

/**
 * @param {{content: string|null, url: string|null, out: string|null,
 *          referer?: string|null, force?: boolean, requireAudio?: boolean}} options
 * @param {object} [deps] - injectable fetch/probe for tests
 * @returns {Promise<number>} process exit code
 */
export async function runFetchVideoAsset(options, deps = {}) {
  if (!options.content || !options.url || !options.out) {
    console.error(HELP);
    return 1;
  }
  if (!isHttpUrl(options.url)) {
    console.error(`fetch-video-asset: --url must be http(s), got ${JSON.stringify(options.url)}`);
    return 1;
  }

  const { contentRoot = CONTENT_ROOT, ...downloadDeps } = deps;
  let contentDirAbs;
  let outPathAbs;
  try {
    contentDirAbs = resolveContentDir(options.content, contentRoot);
    outPathAbs = resolveOutPath(contentDirAbs, options.out);
  } catch (error) {
    console.error(`fetch-video-asset: ${error.message}`);
    return 1;
  }

  if (existsSync(outPathAbs) && !options.force) {
    console.error(
      `fetch-video-asset: ${relative(process.cwd(), outPathAbs)} already exists — pass --force to overwrite`,
    );
    return 1;
  }

  let result;
  try {
    result = await downloadVideoAsset({
      url: options.url,
      outPathAbs,
      referer: options.referer ?? null,
      ...downloadDeps,
    });
  } catch (error) {
    console.error(`fetch-video-asset: ${error.message}`);
    return 1;
  }

  const summary = formatAssetProbeSummary(result.probe);
  console.log(
    `Saved ${relative(process.cwd(), result.outPathAbs) || result.outPathAbs} (${(result.bytes / 1024 / 1024).toFixed(2)} MB)`,
  );
  console.log(summary.videoLine);
  console.log(summary.audioLine);

  if (options.requireAudio && summary.hasAudio !== true) {
    console.error("✗ --require-audio: the saved file has no confirmed audio stream");
    return 1;
  }
  return 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const options = parseFetchArgs(process.argv.slice(2));
  if (options.help) {
    console.log(HELP);
    process.exit(0);
  }
  runFetchVideoAsset(options)
    .then((code) => process.exit(code))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}
