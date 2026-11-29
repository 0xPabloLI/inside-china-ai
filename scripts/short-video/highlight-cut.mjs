#!/usr/bin/env node
/**
 * highlight-cut CLI — audit a pack's beat timeline and plan a 35–45s variant
 * (#1626).
 *
 * Usage:
 *   node scripts/short-video/highlight-cut.mjs --recipe [--json]
 *   node scripts/short-video/highlight-cut.mjs --content <slug> --audit [--run <runDir>] [--json]
 *   node scripts/short-video/highlight-cut.mjs --content <slug> --plan [--run <runDir>] [--demos 3,5] [--map 2:specs] [--json]
 *
 * `--root` points at the short-video directory (default: this checkout), so a
 * pack in another checkout can be audited without copying it here.
 * `--run` points at a run directory containing `audio/scene-durations.json`;
 * without it the CLI reads `output/<slug>/latest.json` and uses that run.
 * With no measured run, durations fall back to the conservative 2.0 w/s
 * estimate and the plan says so.
 *
 * Exit codes: 0 audit/recipe/valid plan; 1 invalid plan or unreadable pack.
 * This is an authoring gate — it is not wired into render or preflight.
 */

import { existsSync, readFileSync, realpathSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  HIGHLIGHT_CUT_RECIPE,
  auditScenes,
  planHighlightCut,
  validateHighlightPlan,
} from "./lib/highlight-cut.mjs";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));

function parseArgs(args) {
  const value = (name) => {
    const index = args.indexOf(`--${name}`);
    return index >= 0 && index + 1 < args.length && !args[index + 1].startsWith("--")
      ? args[index + 1]
      : null;
  };
  return {
    recipe: args.includes("--recipe"),
    audit: args.includes("--audit"),
    plan: args.includes("--plan"),
    json: args.includes("--json"),
    content: value("content"),
    root: value("root") ?? SCRIPT_DIR,
    run: value("run"),
    demos: value("demos"),
    map: value("map"),
  };
}

function parseIdList(text) {
  if (!text) return null;
  return text
    .split(",")
    .map((part) => Number(part.trim()))
    .filter((id) => Number.isFinite(id));
}

function parseBeatMap(text) {
  if (!text) return {};
  const map = {};
  for (const part of text.split(",")) {
    const [id, beat] = part.split(":").map((value) => value?.trim());
    if (id && beat) map[Number(id)] = beat;
  }
  return map;
}

async function loadPack(root, slug) {
  const contentRoot = join(root, "content");
  if (!existsSync(contentRoot)) throw new Error(`no content directory at ${contentRoot}`);
  if (!slug) throw new Error("--content <slug> is required");
  const sceneFile = join(contentRoot, slug, "scene-data.mjs");
  if (!existsSync(sceneFile)) {
    const available = readdirSync(contentRoot, { withFileTypes: true })
      .filter((dirent) => dirent.isDirectory())
      .map((dirent) => dirent.name)
      .filter((name) => existsSync(join(contentRoot, name, "scene-data.mjs")));
    throw new Error(
      `no scene-data.mjs for ${slug}; available: ${available.slice(0, 12).join(", ")}`,
    );
  }
  const mod = await import(pathToFileURL(sceneFile).href);
  if (!Array.isArray(mod.scenes)) throw new Error(`${sceneFile} does not export a scenes array`);
  return { slug, scenes: mod.scenes, sceneFile };
}

function loadDurations(root, slug, runArg) {
  let runDir = null;
  if (runArg) {
    runDir = resolve(root, runArg);
  } else {
    const latest = join(root, "output", slug, "latest.json");
    if (existsSync(latest)) {
      try {
        const { runId } = JSON.parse(readFileSync(latest, "utf8"));
        if (runId) runDir = join(root, "output", slug, "runs", runId);
      } catch {
        runDir = null;
      }
    }
  }
  if (!runDir) return { durations: null, runDir: null };

  const file = join(runDir, "audio", "scene-durations.json");
  if (!existsSync(file)) return { durations: null, runDir };
  const rows = JSON.parse(readFileSync(file, "utf8"));
  const durations = new Map(
    rows
      .filter((row) => Number.isFinite(row?.sceneId) && Number.isFinite(row?.duration))
      .map((row) => [row.sceneId, row.duration]),
  );
  return { durations, runDir };
}

function pad(text, width) {
  const value = String(text ?? "");
  return value.length >= width ? value : value + " ".repeat(width - value.length);
}

function printTable(rows, columns) {
  const widths = columns.map((column) =>
    Math.max(column.label.length, ...rows.map((row) => String(column.value(row)).length)),
  );
  const line = (cells) => cells.map((cell, index) => pad(cell, widths[index])).join("  ");
  console.log(line(columns.map((column) => column.label)));
  console.log(line(widths.map((width) => "-".repeat(width))));
  for (const row of rows) console.log(line(columns.map((column) => column.value(row))));
}

function printRecipe(recipe) {
  console.log(`# ${recipe.id} recipe v${recipe.version}`);
  console.log(
    `target ${recipe.targetDurationSec.min}-${recipe.targetDurationSec.max}s; ` +
      `word budget ${recipe.wordBudget.min}-${recipe.wordBudget.max} (advisory); ` +
      `buffer ${recipe.sceneBufferSec}s/scene`,
  );
  console.log("");
  const rows = Object.entries(recipe.beats).map(([beat, value]) => ({ beat, ...value }));
  printTable(rows, [
    { label: "beat", value: (row) => row.beat },
    { label: "min", value: (row) => row.min },
    { label: "max", value: (row) => row.max },
    {
      label: "maxAudio",
      value: (row) => (Number.isFinite(row.maxAudioSec) ? `${row.maxAudioSec}s` : "—"),
    },
    { label: "note", value: (row) => row.note },
  ]);
}

function printAudit(audit, slug, runDir) {
  console.log(`# highlight-cut audit — ${slug}`);
  console.log(
    `${audit.timelineSec.toFixed(2)}s timeline, ${audit.sceneCount} scenes, ${audit.wordCount} words, ` +
      `${audit.wordsPerSec.toFixed(2)} w/s${audit.measured ? ` (measured ${runDir})` : " (2.0 w/s estimate)"}`,
  );
  console.log("");
  printTable(audit.rows, [
    { label: "id", value: (row) => row.sceneId },
    { label: "name", value: (row) => row.name },
    { label: "beat", value: (row) => row.beat },
    { label: "words", value: (row) => row.words },
    { label: "audio", value: (row) => row.audioSec.toFixed(2) },
    { label: "clip", value: (row) => row.clipSec.toFixed(2) },
    { label: "w/s", value: (row) => row.density.toFixed(2) },
    { label: "share", value: (row) => `${row.sharePct.toFixed(1)}%` },
  ]);
  console.log("");
  console.log(
    `flags: backHalf ${audit.flags.backHalfSharePct.toFixed(1)}%, ` +
      `tail(benchmark+caveat+cta) ${audit.flags.tailSharePct.toFixed(1)}%, ` +
      `slow ${audit.flags.slowBeats.map((row) => `${row.name}=${row.density.toFixed(2)}`).join(", ") || "none"}` +
      (audit.flags.longScenes.length ? `, long scenes ${audit.flags.longScenes.join(", ")}` : ""),
  );
}

function printPlan(plan) {
  console.log(`# highlight-cut plan — ${plan.slug ?? "(unnamed pack)"}`);
  console.log(
    `${plan.totals.durationSec.toFixed(2)}s (target ${plan.targetDurationSec.min}-${plan.targetDurationSec.max}s), ` +
      `${plan.totals.words} words (budget ${plan.wordBudget.min}-${plan.wordBudget.max}, advisory), ` +
      `${plan.totals.demoCount} demos, keep ${plan.totals.keptScenes}/${plan.rows.length}`,
  );
  console.log("");
  printTable(plan.rows, [
    { label: "id", value: (row) => row.sceneId },
    { label: "name", value: (row) => row.name },
    { label: "beat", value: (row) => row.beat },
    { label: "action", value: (row) => row.action },
    {
      label: "words",
      value: (row) => (row.action === "drop" ? "—" : `${row.words}→${row.plannedWords}`),
    },
    {
      label: "clip",
      value: (row) => (row.action === "drop" ? "—" : row.plannedClipSec.toFixed(2)),
    },
    { label: "reason", value: (row) => row.reason },
  ]);
  console.log("");
  for (const warning of plan.warnings) console.log(`warning: ${warning}`);
  for (const error of plan.errors) console.log(`error: ${error}`);
  console.log(plan.ok ? "ok" : "FAILED");
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.recipe) {
    if (args.json) {
      console.log(JSON.stringify(HIGHLIGHT_CUT_RECIPE, null, 2));
    } else {
      printRecipe(HIGHLIGHT_CUT_RECIPE);
    }
    return;
  }

  if (!args.audit && !args.plan) {
    console.error(
      "usage: highlight-cut.mjs --recipe | --content <slug> --audit | --content <slug> --plan " +
        "[--run <runDir>] [--demos 3,5] [--map 2:specs] [--root <short-video dir>] [--json]",
    );
    process.exitCode = 1;
    return;
  }

  try {
    const { scenes } = await loadPack(args.root, args.content);
    const { durations, runDir } = loadDurations(args.root, args.content, args.run);
    const beatMap = parseBeatMap(args.map);

    if (args.audit) {
      const audit = auditScenes(scenes, { durations, beatMap });
      if (args.json) console.log(JSON.stringify({ slug: args.content, runDir, audit }, null, 2));
      else printAudit(audit, args.content, runDir);
      return;
    }

    const plan = planHighlightCut(scenes, {
      slug: args.content,
      durations,
      beatMap,
      keepDemoIds: parseIdList(args.demos),
    });
    if (args.json) console.log(JSON.stringify(plan, null, 2));
    else printPlan(plan);
    if (!validateHighlightPlan(plan).ok) process.exitCode = 1;
  } catch (error) {
    console.error(`error: ${error.message}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
