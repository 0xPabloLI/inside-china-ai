#!/usr/bin/env node
/**
 * official-sweep.mjs — the official-channel sweep record CLI (2026-12-14).
 *
 * Stage 3 asset sourcing must visit the channels that actually hold official
 * motion before a pack is allowed to settle for stills. This CLI owns the
 * record shape (`lib/official-channel-sweep.mjs`) so the writer and the
 * preflight gate cannot drift.
 *
 * Usage:
 *   node scripts/short-video/official-sweep.mjs init   --content <slug> [--json]
 *   node scripts/short-video/official-sweep.mjs record --content <slug> \
 *        --channel official-cn-social --result motion-available \
 *        --url https://... --note "B站官方号 5 分钟发布会回顾" [--json]
 *   node scripts/short-video/official-sweep.mjs check  --content <slug> [--json]
 *   node scripts/short-video/official-sweep.mjs show   --content <slug> [--json]
 *
 * Record: `scripts/short-video/content/<slug>/official-sweep.json` (tracked).
 * `record` re-derives `conclusion` from the four channel results, so a file
 * claiming `stills-only-confirmed` next to a `motion-available` channel cannot
 * be written through this tool.
 *
 * Exit codes: 0 pass / written, 1 fail (missing or incomplete record), 2 bad input.
 */

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  SWEEP_CHANNELS,
  SWEEP_RESULTS,
  applyChannelResult,
  auditSweepRecord,
  checkOfficialChannelSweep,
  emptySweepRecord,
  formatSweepSummary,
  sweepPath,
} from "./lib/official-channel-sweep.mjs";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const CONTENT_ROOT = join(SCRIPT_DIR, "content");

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) {
      args._.push(token);
      continue;
    }
    const key = token.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) {
      args[key] = true;
    } else {
      args[key] = next;
      i += 1;
    }
  }
  return args;
}

function fail(message, code = 2) {
  console.error(`BLOCKED: ${message}`);
  process.exit(code);
}

function readRecord(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function writeRecord(path, record) {
  writeFileSync(path, `${JSON.stringify(record, null, 2)}\n`);
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const contentId = typeof args.content === "string" ? args.content : "";
  if (!contentId) fail("--content <slug> is required");
  const contentDir = join(CONTENT_ROOT, contentId);
  if (!existsSync(contentDir)) fail(`content pack not found: ${contentDir}`);

  const path = sweepPath(contentDir);
  const action = ["init", "record", "check", "show"].find((name) => args[name]);

  if (action === "init") {
    if (existsSync(path)) {
      fail(
        `${path} already exists — edit it with \`record\`, or delete it first if the sweep is genuinely being redone`,
        1,
      );
    }
    writeRecord(path, emptySweepRecord(contentId));
    console.log(`wrote ${path}`);
    console.log("四个入口，按顺序查，每个都要落一行结果：");
    for (const channel of SWEEP_CHANNELS) {
      console.log(`  ${channel.id.padEnd(18)} ${channel.label} — ${channel.hint}`);
    }
    console.log(`\n结果取值：${SWEEP_RESULTS.join(" / ")}`);
    return;
  }

  if (action === "record") {
    if (!existsSync(path)) fail(`no sweep record — run \`init --content ${contentId}\` first`, 1);
    const channel = String(args.channel ?? "");
    const result = String(args.result ?? "");
    const url = String(args.url ?? "");
    const note = String(args.note ?? "");
    if (!channel || !result) fail("--channel and --result are required");
    if (!url) fail("--url is required: a result without the page you opened cannot be rechecked");
    if (!note.trim()) fail("--note is required: say what you actually saw");
    let next;
    try {
      next = applyChannelResult(readRecord(path), { channel, result, url, note });
    } catch (error) {
      fail(error.message);
    }
    writeRecord(path, next);
    console.log(formatSweepSummary(next));
    const rows = auditSweepRecord(next);
    for (const row of rows) {
      if (row.level !== "pass")
        console.log(`${row.level.toUpperCase()}: ${row.check} — ${row.detail}`);
    }
    return;
  }

  if (action === "show") {
    if (!existsSync(path)) fail(`no sweep record at ${path}`, 1);
    console.log(JSON.stringify(readRecord(path), null, 2));
    return;
  }

  // default / check — mirrors the preflight gate, pack included, so a green
  // `check` cannot disagree with what verify-video will say.
  const sceneDataPath = join(contentDir, "scene-data.mjs");
  const metaPath = join(contentDir, "meta.mjs");
  const sceneSource = existsSync(sceneDataPath) ? readFileSync(sceneDataPath, "utf8") : "";
  const metaSource = existsSync(metaPath) ? readFileSync(metaPath, "utf8") : "";
  const declaredMotion = /type:\s*["']video["']/.test(sceneSource);
  const createdAt = /createdAt:\s*["']([^"']+)["']/.exec(metaSource)?.[1] ?? null;

  const report = checkOfficialChannelSweep({
    scenes: declaredMotion ? [{ media: { type: "video" } }] : [],
    meta: { createdAt },
    contentDirAbs: contentDir,
    fileExists: existsSync,
    readFile: (file) => readFileSync(file, "utf8"),
  });
  const rows = report.rows;
  const failed = rows.filter((row) => row.level === "fail");
  if (args.json) {
    console.log(JSON.stringify({ contentId, path, ok: failed.length === 0, rows }, null, 2));
  } else {
    for (const row of rows) {
      const mark = row.level === "pass" ? "PASS" : row.level === "warn" ? "WARN" : "FAIL";
      console.log(`${mark}  ${row.check} — ${row.detail}${row.fix ? `  · fix: ${row.fix}` : ""}`);
    }
  }
  process.exit(failed.length === 0 ? 0 : 1);
}

main();
