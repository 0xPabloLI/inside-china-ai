#!/usr/bin/env node
/**
 * vertical-harvest.mjs — CLI for the 2C vertical supply layer (#1696).
 *
 * Usage:
 *   node scripts/short-video/vertical-harvest.mjs --entity "AgiBot" --need "factory line"
 *   node scripts/short-video/vertical-harvest.mjs --entity "AgiBot" --limit 3 --dry-run --json
 *   node scripts/short-video/vertical-harvest.mjs --entity "SenseTime" --platform bilibili --dry-run
 *   node scripts/short-video/vertical-harvest.mjs --session-plan --platform tiktok
 *   node scripts/short-video/vertical-harvest.mjs --entity "Unitree" --platform tiktok --manual-ready
 *   node scripts/short-video/vertical-harvest.mjs --entity "Huawei" --force-accept <id>,<id>
 *   node scripts/short-video/vertical-harvest.mjs --coverage agibot-funding-600b
 *
 * Exit codes: 0 answer produced (including needs_discovery / no_usable_clip),
 * 1 coverage requirement failed, 2 bad usage.
 */
import { existsSync, mkdirSync, realpathSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  DEFAULT_CLIP_SECONDS,
  DEFAULT_LIMIT,
  MAX_CANDIDATES,
  harvestEntity,
} from "./lib/vertical-harvest.mjs";
import { DEFAULT_POOL_TTL_DAYS, emptyPool, savePool } from "./lib/vertical-pool.mjs";
import { loadTextPolicy } from "./lib/vertical-text-audit.mjs";
import { buildTakeoverPlan } from "./lib/vertical-session.mjs";
import { loadPlatformConfig } from "./lib/vertical-platforms.mjs";
import { readVerticalGap, verticalPriorityRequired } from "./lib/vertical-priority.mjs";
import { DEFAULT_REGISTRY_URL, loadRegistry } from "./lib/vertical-sources.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const FFPROBE =
  process.env.FFPROBE_PATH ??
  ["/opt/homebrew/bin/ffprobe", "/usr/local/bin/ffprobe", "/usr/bin/ffprobe"].find((candidate) =>
    existsSync(candidate),
  ) ??
  "ffprobe";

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
    return Number.isFinite(value) && value > 0 ? value : fallback;
  };
  return {
    entity: flag("entity"),
    need: flag("need") ?? "",
    platform: flag("platform"),
    coverage: flag("coverage"),
    registry: flag("registry"),
    pool: flag("pool"),
    catalog: flag("catalog"),
    outputDir: flag("output-dir"),
    limit: number("limit", DEFAULT_LIMIT),
    maxCandidates: number("max-candidates", MAX_CANDIDATES),
    clipSeconds: number("clip-seconds", DEFAULT_CLIP_SECONDS),
    ttlDays: number("ttl-days", DEFAULT_POOL_TTL_DAYS),
    forceAccept: (flag("force-accept") ?? "")
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean),
    textPolicy: flag("text-policy"),
    textAudit: !args.includes("--no-text-audit"),
    refresh: args.includes("--refresh"),
    dryRun: args.includes("--dry-run"),
    manualReady: args.includes("--manual-ready"),
    sessionPlan: args.includes("--session-plan"),
    json: args.includes("--json"),
  };
};

function ensurePool(poolPath) {
  if (existsSync(poolPath)) return;
  mkdirSync(dirname(poolPath), { recursive: true });
  savePool(emptyPool(), poolPath);
}

function formatReport(report, out) {
  if (report.status === "needs_discovery") {
    out(`No registered source for "${report.entity}" — needs_discovery.`);
    out("next: add an official account to scripts/short-video/config/vertical-sources.json");
    return;
  }
  if (report.status === "horizontal_only" || report.status === "no_vertical_source") {
    out(`${report.matched.name} has no harvestable vertical platform source (${report.status}).`);
    out("next: use the horizontal-inset layout or add a vertical source first.");
    return;
  }
  if (report.status === "no_platform_source") {
    out(`${report.matched.name} has no source on ${report.platform_filter}.`);
    return;
  }
  if (report.status === "manual_takeover_required") {
    const plan = report.takeover ?? {};
    out(
      `${report.matched.name}: ${plan.platform ?? "platform"} requires a human session — ${plan.reason ?? "no reason recorded"}.`,
    );
    for (const step of plan.steps ?? []) out(`  - ${step}`);
    if (plan.hint) out(`hint: ${plan.hint}`);
    out(`resume: ${plan.resume_command ?? "rerun with --manual-ready"}`);
    return;
  }
  if (report.status === "platform_blocked" || report.status === "platform_adapter_only") {
    const blocked = report.blocked ?? {};
    out(
      `${report.matched.name}: ${blocked.platform ?? "platform"} is ${blocked.access ?? "unavailable"}` +
        `${blocked.login ? ` (login: ${blocked.login})` : ""} — ${blocked.reason ?? "no reason recorded"}.`,
    );
    out("next: adapter is registered; do not retry with captcha bypass or fabricate a result.");
    return;
  }
  out(`${report.matched.name} (${report.matched.id}) — ${report.status}`);
  if (report.source) {
    const access = report.source.limits
      ? `${report.source.limits.source_max_seconds}s / ${report.source.limits.min_short_side}p short side`
      : "";
    out(
      `source: ${report.source.platform}:${report.source.handle ?? report.source.url} (${access})`,
    );
  }
  if (report.metadata)
    out(`platform metadata: ${report.metadata.fetched} fetched, ${report.metadata.failed} failed`);
  if (report.reused.length)
    out(`reused ${report.reused.length}: ${report.reused.map((entry) => entry.id).join(", ")}`);
  if (report.candidates.length) out(`candidates ${report.candidates.length}`);
  if (report.accepted.length) {
    out(`accepted ${report.accepted.length}:`);
    for (const entry of report.accepted) {
      const confidence =
        typeof entry.native_confidence === "number" ? entry.native_confidence.toFixed(2) : "n/a";
      out(
        `  - ${entry.id} ${entry.width}×${entry.height} native ${confidence}${entry.needs_review ? " (review)" : ""}`,
      );
      out(`    ${entry.file}`);
    }
  }
  if (report.rejected.length) {
    out(`rejected ${report.rejected.length}:`);
    for (const entry of report.rejected) out(`  - ${entry.video_id}: ${entry.reason}`);
  }
  if (report.error) out(`error: ${report.error}`);
  if (report.report_path) out(`report: ${report.report_path}`);
}

function probeSize(file) {
  if (!existsSync(file)) return { ok: false, width: 0, height: 0, error: "missing file" };
  const result = spawnSync(
    FFPROBE,
    [
      "-v",
      "error",
      "-select_streams",
      "v:0",
      "-show_entries",
      "stream=width,height",
      "-of",
      "json",
      file,
    ],
    { encoding: "utf8", timeout: 30000, stdio: ["ignore", "pipe", "ignore"] },
  );
  if (result.status !== 0) return { ok: false };
  try {
    const parsed = JSON.parse(result.stdout);
    const stream = parsed.streams?.[0] ?? {};
    return { ok: true, width: Number(stream.width) || 0, height: Number(stream.height) || 0 };
  } catch {
    return { ok: false, width: 0, height: 0, error: "ffprobe JSON" };
  }
}

/**
 * Coverage check for one content package. It reads scene-data (the authored
 * contract), not the pool: what matters is whether the package actually binds
 * vertical media, not whether the library happens to hold some.
 */
export async function coverageFor({ content, rootDir, out = console.log, probe = probeSize }) {
  const contentDir = join(rootDir, "content", content);
  const scenePath = join(contentDir, "scene-data.mjs");
  if (!existsSync(scenePath)) {
    console.error(`coverage: no scene-data at ${scenePath}`);
    return 2;
  }
  const module = await import(`${pathToFileURL(scenePath).href}?t=${Date.now()}`);
  const scenes = Array.isArray(module.scenes) ? module.scenes : [];
  const metadata = module.metadata ?? {};
  const gap = readVerticalGap(contentDir);
  const acceptedGap = gap.accepted ? gap.gap : null;

  const scenesWith = [];
  let verticalVideos = 0;
  let verticalImages = 0;
  let totalVideos = 0;
  let totalImages = 0;
  for (const scene of scenes) {
    const media = scene?.media;
    if (!media?.path || !media?.type) continue;
    const file = resolve(contentDir, media.path);
    const size = probe(file);
    const vertical = size.ok && size.height > size.width;
    if (media.type === "video") {
      totalVideos += 1;
      if (vertical) verticalVideos += 1;
    } else if (media.type === "image") {
      totalImages += 1;
      if (vertical) verticalImages += 1;
    }
    scenesWith.push({
      scene: scene.id ?? null,
      type: media.type,
      path: media.path,
      width: size.width ?? null,
      height: size.height ?? null,
      vertical,
      error: size.error ?? null,
    });
  }

  const required = verticalPriorityRequired(metadata);
  const satisfied = verticalVideos >= 1 && verticalImages >= 3;
  const result = {
    content,
    required,
    satisfied,
    accepted_gap: acceptedGap,
    gap_problems: gap.problems,
    verticalVideos,
    verticalImages,
    totalVideos,
    totalImages,
    scenes: scenesWith,
  };
  out(JSON.stringify(result, null, 2));
  if (required && !satisfied && !acceptedGap) return 1;
  return 0;
}

export async function runCli(args, opts = {}) {
  const out = opts.stdout ?? ((line) => console.log(line));
  const options = parseArgs(args);
  const rootDir = opts.rootDir ?? HERE;
  if (options.coverage) {
    return coverageFor({ content: options.coverage, rootDir, out });
  }
  if (options.sessionPlan) {
    if (!options.platform) {
      console.error("usage: vertical-harvest.mjs --session-plan --platform <id> [--entity <name>]");
      return 2;
    }
    const plan = buildTakeoverPlan({
      platform: options.platform,
      config: loadPlatformConfig(),
      entityQuery: options.entity ?? "",
      need: options.need,
      limit: options.limit,
      clipSeconds: options.clipSeconds,
    });
    if (!plan.methods.length || !plan.url) {
      console.error(`platform ${options.platform} has no manual session plan`);
      return 2;
    }
    if (options.json) out(JSON.stringify(plan, null, 2));
    else {
      out(`${plan.platform}: ${plan.access} / ${plan.login}`);
      for (const step of plan.steps) out(`  - ${step}`);
      if (plan.hint) out(`hint: ${plan.hint}`);
      out(`resume: ${plan.resume_command}`);
    }
    return 0;
  }
  if (!options.entity) {
    console.error(
      "usage: vertical-harvest.mjs --entity <name> [--need <text>] [--platform <id>] | --session-plan --platform <id> | --coverage <content-slug>",
    );
    return 2;
  }
  const poolPath = options.pool
    ? resolve(options.pool)
    : join(rootDir, "assets", "vertical", "pool.json");
  const catalogPath = options.catalog
    ? resolve(options.catalog)
    : join(rootDir, "assets", "catalog.yml");
  ensurePool(poolPath);

  const report = await harvestEntity(
    {
      entityQuery: options.entity,
      need: options.need,
      platform: options.platform,
      limit: options.limit,
      maxCandidates: options.maxCandidates,
      clipSeconds: options.clipSeconds,
      forceAccept: options.forceAccept,
      manualReady: options.manualReady,
      textAudit: options.textAudit,
      textPolicy: options.textPolicy ? loadTextPolicy(resolve(options.textPolicy)) : null,
      refresh: options.refresh,
      dryRun: options.dryRun,
      registry: loadRegistry(options.registry ? resolve(options.registry) : DEFAULT_REGISTRY_URL),
      poolPath,
      catalogPath,
      rootDir,
      outputDir: options.outputDir
        ? resolve(options.outputDir)
        : join(rootDir, "output", "vertical-harvest"),
      ttlDays: options.ttlDays,
    },
    opts.deps,
  );
  if (options.json) out(JSON.stringify(report, null, 2));
  else formatReport(report, out);
  return 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await runCli(process.argv.slice(2));
}
