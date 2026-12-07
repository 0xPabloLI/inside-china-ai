#!/usr/bin/env node
/**
 * lyric-shot-map.mjs — build and check `lyric-shot-map.json` for a song cut
 * (#1812).
 *
 * The map is the auditable form of "this line got that shot, and here is why".
 * The builder fills what scene-data already knows (line, scene id, anchor,
 * intent↔action reason) and the cut's measured durations; it leaves `review`
 * null on purpose, because the context that chose the shots cannot perform the
 * blind mismatch review.
 *
 * Usage:
 *   node scripts/short-video/lyric-shot-map.mjs --content <pack>            # print
 *   node scripts/short-video/lyric-shot-map.mjs --content <pack> --write    # write content/<pack>/lyric-shot-map.json
 *   node scripts/short-video/lyric-shot-map.mjs --content <pack> --check    # validate the written map
 *   --durations <path>   scene-durations.json (default: output/<pack>/audio/scene-durations.json)
 *   --write --reviewer <name> --reviewed-at <YYYY-MM-DD> --blind-review
 *                        stamp the review block (only after the blind read)
 *
 * Exit codes: 0 success, 1 unusable input or failed check.
 */

import { existsSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildLyricShotMap, validateLyricShotMap } from "./lib/semantic-alignment.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const CONTENT_ROOT = join(__dirname, "content");
const OUTPUT_ROOT = join(__dirname, "output");

function getArg(args, name) {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : null;
}

function readDurations(path) {
  if (!path || !existsSync(path)) return null;
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8"));
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function runCli(argv) {
  const content = getArg(argv, "content");
  if (!content) {
    console.error("❌ --content <pack> is required (directory under scripts/short-video/content)");
    return 1;
  }
  // The pack id is a directory name, never a path: `--content ../../x` would
  // otherwise read scene-data outside the pipeline (CLI hardening).
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(content)) {
    console.error(
      `❌ --content must be a single pack directory name; got ${JSON.stringify(content)}`,
    );
    return 1;
  }
  const packDir = join(CONTENT_ROOT, content);
  const scenePath = join(packDir, "scene-data.mjs");
  if (!existsSync(scenePath)) {
    console.error(`❌ ${scenePath} does not exist`);
    return 1;
  }

  const { scenes } = await import(pathToFileURL(scenePath).href);
  let meta = null;
  const metaPath = join(packDir, "meta.mjs");
  if (existsSync(metaPath)) {
    ({ meta } = await import(pathToFileURL(metaPath).href));
  }

  const durationsPath =
    getArg(argv, "durations") ?? join(OUTPUT_ROOT, content, "audio", "scene-durations.json");
  const durations = readDurations(durationsPath);

  const mapPath = join(packDir, "lyric-shot-map.json");
  const write = argv.includes("--write");

  if (argv.includes("--check")) {
    if (!existsSync(mapPath)) {
      console.error(`❌ ${mapPath} is missing — run --write first`);
      return 1;
    }
    const written = JSON.parse(readFileSync(mapPath, "utf8"));
    const results = validateLyricShotMap(written, scenes);
    const failures = results.filter((result) => result.level === "fail");
    for (const row of results.filter((result) => result.level !== "pass")) {
      console.error(`  ${row.level === "fail" ? "❌" : "⚠️ "} ${row.check} — ${row.detail ?? ""}`);
      if (row.fix) console.error(`     → FIX: ${row.fix}`);
    }
    if (failures.length > 0) {
      console.error(`\n❌ lyric-shot-map failed ${failures.length} check(s)`);
      return 1;
    }
    console.log(`✅ lyric-shot-map passes (${written.lines.length} line(s))`);
    return 0;
  }

  const map = buildLyricShotMap(scenes, {
    meta,
    pipelineId: meta?.pipelineId ?? content,
    durations,
  });

  const reviewer = getArg(argv, "reviewer");
  const reviewedAt = getArg(argv, "reviewed-at");
  if (reviewer || reviewedAt || argv.includes("--blind-review")) {
    map.review = {
      reviewer: reviewer ?? null,
      reviewedAt: reviewedAt ?? null,
      blind: argv.includes("--blind-review"),
    };
  }

  if (!durations) {
    console.error(
      `⚠️  no scene durations at ${durationsPath}; time ranges are null until the cut measures them`,
    );
  }

  const json = `${JSON.stringify(map, null, 2)}\n`;
  if (write) {
    writeFileSync(mapPath, json);
    console.log(`✅ wrote ${mapPath} (${map.lines.length} line(s))`);
    console.log(
      map.review
        ? "   review block stamped"
        : "   review is null — run the blind mismatch review, then re-stamp with --reviewer --reviewed-at --blind-review",
    );
    return 0;
  }

  process.stdout.write(json);
  return 0;
}

// realpathSync, not resolve: import.meta.url is realpath-resolved while argv[1]
// keeps the link (macOS /tmp, /var, linked worktrees) — the wrong comparison
// makes the CLI exit 0 with no output (scripts/__tests__/cli-entry-guard).
const isMainModule =
  Boolean(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMainModule) {
  runCli(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
