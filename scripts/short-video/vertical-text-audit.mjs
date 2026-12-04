#!/usr/bin/env node
/**
 * vertical-text-audit.mjs — backfill `on_screen_language` / `text_risk` for the
 * 2C vertical pool (#1711 2C-5).
 *
 * The harvester audits text before every pool write; this CLI exists for the
 * clips that were already in the pool before the audit existed. It reads the
 * manifest, runs OCR on the three sampled frames (and optionally one VLM frame
 * per clip), writes the verdict back into the same entries, and prints the
 * language / risk distribution. Media lives under `--media-root` so the audit
 * can run against an existing download worktree without copying binaries.
 *
 * Usage:
 *   node scripts/short-video/vertical-text-audit.mjs \
 *     --media-root /path/to/scripts/short-video \
 *     --vlm --output-dir scripts/short-video/output/vertical-text-audit
 *
 * Defaults: pool `scripts/short-video/assets/vertical/pool.json`, policy
 * `scripts/short-video/config/vertical-text-policy.json`, OCR only (no VLM).
 * Exit: 0 answer produced, 2 bad usage.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ocrImage } from "./lib/vertical-ocr.mjs";
import { loadPool, savePool } from "./lib/vertical-pool.mjs";
import {
  DEFAULT_TEXT_POLICY_PATH,
  auditTextFrames,
  loadTextPolicy,
  rewriteCatalogLanguage,
  summarizeTextAudit,
} from "./lib/vertical-text-audit.mjs";
import { vlmTextBatch } from "./lib/vertical-vlm-text.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));

const parseArgs = (args) => {
  const flag = (name) => {
    const index = args.indexOf(`--${name}`);
    return index >= 0 && index + 1 < args.length && !args[index + 1].startsWith("--")
      ? args[index + 1]
      : null;
  };
  const number = (name, fallback) => {
    const raw = flag(name);
    if (raw == null) return fallback;
    const value = Number(raw);
    return Number.isFinite(value) && value >= 0 ? value : fallback;
  };
  return {
    pool: flag("pool"),
    mediaRoot: flag("media-root"),
    policy: flag("policy"),
    outputDir: flag("output-dir"),
    catalog: flag("catalog"),
    entity: flag("entity"),
    limit: number("limit", 0),
    vlm: args.includes("--vlm"),
    vlmFrames: number("vlm-frames", 1),
    dryRun: args.includes("--dry-run"),
    json: args.includes("--json"),
  };
};

function framePath(mediaRoot, file) {
  return resolve(mediaRoot, file);
}

function sampleFrames(entry, mediaRoot) {
  return (entry.files?.frames ?? []).map((file, index) => ({
    file: framePath(mediaRoot, file),
    display: file,
    at: null,
    index,
  }));
}

function middleFrame(frames) {
  if (!frames.length) return null;
  return frames[Math.floor((frames.length - 1) / 2)];
}

function csvEscape(value) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function writeCsv(path, rows) {
  const header = [
    "entity",
    "video_id",
    "title",
    "on_screen_language",
    "text_risk",
    "text_policy_action",
    "caption_risk",
    "chinese_risk",
    "promo_risk",
    "caption_frame_share",
    "caption_area_share",
    "han_chars",
    "promo_terms",
    "vlm_language",
    "reasons",
  ];
  const lines = [header.join(",")];
  for (const row of rows) {
    const signals = row.signals ?? {};
    lines.push(
      [
        row.entity_id,
        row.video_id,
        row.title,
        row.on_screen_language,
        row.text_risk,
        row.text_policy_action,
        signals.caption_risk,
        signals.chinese_risk,
        signals.promo_risk,
        signals.caption_frame_share,
        signals.caption_area_share,
        signals.han_chars,
        (signals.promo_terms ?? []).join("|"),
        signals.vlm_language,
        (row.reasons ?? []).join("|"),
      ]
        .map(csvEscape)
        .join(","),
    );
  }
  writeFileSync(path, `${lines.join("\n")}\n`, "utf8");
}

export async function runCli(args, opts = {}) {
  const out = opts.stdout ?? ((line) => console.log(line));
  const options = parseArgs(args);
  const poolPath = options.pool
    ? resolve(options.pool)
    : join(HERE, "assets", "vertical", "pool.json");
  const mediaRoot = options.mediaRoot ? resolve(options.mediaRoot) : HERE;
  const policyPath = options.policy ? resolve(options.policy) : DEFAULT_TEXT_POLICY_PATH;
  const outputDir = options.outputDir
    ? resolve(options.outputDir)
    : join(HERE, "output", "vertical-text-audit");
  if (!existsSync(poolPath)) {
    console.error(`no pool at ${poolPath}`);
    return 2;
  }

  const policy = options.vlm
    ? { ...loadTextPolicy(policyPath), vlm: { enabled: true, framesPerClip: options.vlmFrames } }
    : loadTextPolicy(policyPath);
  const pool = loadPool(poolPath);
  if (pool.entries.length === 0) {
    console.error(`pool is empty: ${poolPath}`);
    return 2;
  }

  let selected = pool.entries.filter((entry) => entry.status !== "rejected");
  if (options.entity) selected = selected.filter((entry) => entry.entity_id === options.entity);
  if (options.limit > 0) selected = selected.slice(0, options.limit);

  const audited = [];
  const skipped = [];
  const vlmTargets = [];
  const framesById = new Map();
  for (const entry of selected) {
    const frames = sampleFrames(entry, mediaRoot);
    const missing = frames.filter((frame) => !existsSync(frame.file));
    if (missing.length) {
      skipped.push({ id: entry.id, reason: `missing ${missing.length}/${frames.length} frame(s)` });
      continue;
    }
    framesById.set(entry.id, frames);
    if (options.vlm) {
      const target = middleFrame(frames);
      if (target) vlmTargets.push(target.file);
    }
  }

  const vlmResults = options.vlm
    ? vlmTextBatch(vlmTargets, { timeoutMs: opts.vlmTimeoutMs })
    : new Map();
  const rows = [];
  for (const entry of selected) {
    const frames = framesById.get(entry.id);
    if (!frames) continue;
    const audit = await auditTextFrames({
      frames,
      policy,
      ocrFrame: opts.ocrFrame ?? ocrImage,
      vlmFrame: options.vlm ? (file) => vlmResults.get(file) : null,
      now: opts.now,
    });
    entry.on_screen_language = audit.on_screen_language;
    entry.text_risk = audit.text_risk;
    entry.text_risk_reasons = audit.reasons;
    entry.text_policy_action = audit.action;
    entry.text_audit = audit.audit;
    if (audit.action === "review") entry.needs_review = true;
    rows.push({
      id: entry.id,
      entity_id: entry.entity_id,
      video_id: entry.video_id,
      title: entry.title,
      on_screen_language: entry.on_screen_language,
      text_risk: entry.text_risk,
      text_policy_action: entry.text_policy_action,
      reasons: entry.text_risk_reasons,
      signals: audit.signals,
      frames: audit.frames,
    });
    audited.push(entry);
  }

  if (!options.dryRun && audited.length) {
    savePool(pool, poolPath, { now: opts.now ?? (() => new Date()) });
    if (options.catalog) {
      const catalogPath = resolve(options.catalog);
      if (existsSync(catalogPath)) {
        const values = new Map(audited.map((entry) => [entry.id, entry.on_screen_language]));
        writeFileSync(
          catalogPath,
          rewriteCatalogLanguage(readFileSync(catalogPath, "utf8"), values),
          "utf8",
        );
      }
    }
  }

  const distribution = summarizeTextAudit(audited, { policy });
  const report = {
    generated_at: new Date().toISOString(),
    pool: poolPath,
    media_root: mediaRoot,
    policy_path: policyPath,
    policy,
    vlm: Boolean(options.vlm),
    audited: audited.length,
    skipped,
    distribution,
    entries: rows,
  };
  mkdirSync(outputDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const reportPath = join(outputDir, `vertical-text-audit-${stamp}.json`);
  const csvPath = join(outputDir, `vertical-text-audit-${stamp}.csv`);
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  writeCsv(csvPath, rows);
  report.report_path = reportPath;
  report.csv_path = csvPath;

  if (options.json) {
    out(JSON.stringify(report, null, 2));
  } else {
    out(
      `audited ${audited.length}/${selected.length}${skipped.length ? `, skipped ${skipped.length}` : ""}`,
    );
    out(`language: ${formatCounts(distribution.languages)}`);
    out(`risk: ${formatCounts(distribution.risks)}`);
    out(`action: ${formatCounts(distribution.actions)}`);
    for (const skip of skipped) out(`  skipped ${skip.id}: ${skip.reason}`);
    out(`report: ${reportPath}`);
    out(`csv: ${csvPath}`);
  }
  return 0;
}

function formatCounts(counts) {
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([key, value]) => `${key} ${value}`)
    .join(", ");
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await runCli(process.argv.slice(2));
}
