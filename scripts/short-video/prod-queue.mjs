#!/usr/bin/env node
/**
 * Detached production queue runner (2026-12-23 user rule).
 *
 * Why this exists: an agent-managed background task is stopped when the turn's
 * time budget ends or the session is closed. Long video production must keep
 * running after the agent replies, so launch this runner detached:
 *
 *   nohup node scripts/short-video/prod-queue.mjs \
 *     --content aiva-me7 --content intel-crescent-island \
 *     > /tmp/prod-queue-$(date +%Y%m%d-%H%M%S).log 2>&1 < /dev/null &
 *
 * It runs one slug at a time with the DEFAULT cloud TTS chain (never forces
 * TTS_ENGINE=f5-mlx), records state in output/prod-queue-status.json, makes
 * one Feishu retry after a green main run whose auto delivery did not land,
 * and continues to the next slug if one fails.
 *
 * Usage:
 *   node scripts/short-video/prod-queue.mjs --content <slug> [--content <slug> ...] [--bgm]
 */

import { spawnSync } from "node:child_process";
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = dirname(dirname(__dirname));

const args = process.argv.slice(2);
const slugs = [];
let bgm = false;
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--content") {
    const slug = args[++i];
    if (!slug) {
      console.error("--content requires a slug");
      process.exit(2);
    }
    slugs.push(slug);
  } else if (args[i] === "--bgm") {
    bgm = true;
  } else if (args[i] === "--help" || args[i] === "-h") {
    console.log("Usage: node scripts/short-video/prod-queue.mjs --content <slug> [--content <slug> ...] [--bgm]");
    process.exit(0);
  } else {
    console.error(`Unknown argument: ${args[i]}`);
    process.exit(2);
  }
}
if (slugs.length === 0) {
  console.error("At least one --content <slug> is required");
  process.exit(2);
}

const outputRoot = join(__dirname, "output");
const queueId = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
const statusPath = join(outputRoot, "prod-queue-status.json");
const state = {
  queueId,
  pid: process.pid,
  startedAt: new Date().toISOString(),
  status: "running",
  current: null,
  items: slugs.map((slug) => ({
    slug,
    state: "pending",
    runId: null,
    mainExit: null,
    delivered: false,
    feishuRetries: 0,
    logPath: null,
    error: null,
  })),
};

function writeStatus() {
  mkdirSync(outputRoot, { recursive: true });
  writeFileSync(statusPath, `${JSON.stringify(state, null, 2)}\n`);
}

function childEnv() {
  const env = {
    ...process.env,
    FEISHU_DELIVERY: "auto",
    FEISHU_DELIVERY_REQUIRED: "0",
  };
  // Production uses the default CUDA-only cloud chain (Kaggle -> Colab -> Modal).
  // Strip inherited local-engine overrides so a stale shell cannot bypass it.
  for (const key of ["TTS_ENGINE", "TTS_ALLOW_LOCAL"]) {
    if (env[key] !== undefined) {
      console.log(`[prod-queue] ignoring inherited ${key} — using the default cloud CUDA chain`);
    }
    delete env[key];
  }
  env.PATH = [
    join(homedir(), ".video-tts-env", "bin"),
    join(homedir(), ".local", "bin"),
    "/opt/homebrew/bin",
    "/usr/local/bin",
    env.PATH || "",
  ]
    .filter(Boolean)
    .join(":");
  if (!env.REMOTION_BROWSER_EXECUTABLE) {
    const chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
    if (existsSync(chrome)) env.REMOTION_BROWSER_EXECUTABLE = chrome;
  }
  return env;
}

function latestRunId(slug) {
  const runsDir = join(outputRoot, slug, "runs");
  if (!existsSync(runsDir)) return null;
  const runs = readdirSync(runsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name.startsWith("r-"))
    .map((entry) => entry.name)
    .sort();
  return runs.length ? runs[runs.length - 1] : null;
}

function isDelivered(slug, runId) {
  const ledgerPath = join(outputRoot, slug, "publish", "feishu-deliveries.json");
  if (!existsSync(ledgerPath)) return false;
  try {
    const ledger = JSON.parse(readFileSync(ledgerPath, "utf8"));
    const entry = ledger?.deliveries?.[slug];
    return Boolean(
      entry &&
        entry.runId === runId &&
        entry.deliveredAt &&
        Array.isArray(entry.messageIds) &&
        entry.messageIds.length > 0
    );
  } catch {
    return false;
  }
}

function tailFile(path, maxChars = 600) {
  if (!path || !existsSync(path)) return null;
  try {
    const text = readFileSync(path, "utf8");
    const tail = text.slice(-maxChars).trim();
    return tail || null;
  } catch {
    return null;
  }
}

const env = childEnv();
writeStatus();
console.log(`[prod-queue ${queueId}] start pid=${process.pid} slugs=${slugs.join(", ")}`);

let failures = 0;
for (let i = 0; i < slugs.length; i++) {
  const slug = slugs[i];
  const item = state.items[i];
  const contentDir = join(__dirname, "content", slug);
  if (!existsSync(contentDir)) {
    item.state = "failed";
    item.error = `content directory not found: ${contentDir}`;
    failures++;
    writeStatus();
    console.error(`[prod-queue] FAIL ${slug}: ${item.error}`);
    continue;
  }

  const logDir = join(outputRoot, slug, "production");
  mkdirSync(logDir, { recursive: true });
  const logPath = join(logDir, `prod-${queueId}.log`);
  item.logPath = logPath;
  item.state = "running";
  state.current = slug;
  writeStatus();

  console.log(`\n[prod-queue ${new Date().toISOString()}] === START ${slug} ===`);
  const logFd = openSync(logPath, "a");
  const mainArgs = [join(__dirname, "main.mjs"), "--content", slug, ...(bgm ? ["--bgm"] : [])];
  const mainResult = spawnSync(process.execPath, mainArgs, {
    cwd: ROOT,
    env,
    stdio: ["ignore", logFd, logFd],
  });
  closeSync(logFd);
  item.mainExit = mainResult.status;
  if (mainResult.error) item.error = `main spawn error: ${mainResult.error.message}`;

  const runId = latestRunId(slug);
  item.runId = runId;

  if (mainResult.status === 0 && runId && !isDelivered(slug, runId)) {
    // main.mjs already attempted auto delivery once; retry once per user rule.
    item.feishuRetries = 1;
    const retryArgs = [
      join(__dirname, "feishu-deliver.mjs"),
      "--content",
      slug,
      "--run",
      runId,
    ];
    const retry = spawnSync(process.execPath, retryArgs, {
      cwd: ROOT,
      env,
      encoding: "utf8",
    });
    console.log(`[prod-queue] feishu retry ${slug} run=${runId} exit=${retry.status}`);
    if (retry.stdout) console.log(retry.stdout.trim().split("\n").slice(-4).join("\n"));
    if (retry.stderr) console.error(retry.stderr.trim().split("\n").slice(-4).join("\n"));
  }

  item.delivered = Boolean(runId && isDelivered(slug, runId));
  if (mainResult.status !== 0) {
    item.state = "failed";
    item.error = item.error || tailFile(logPath);
    failures++;
  } else if (runId && !item.delivered) {
    item.state = "feishu_failed";
    item.error = "main exited 0 but Feishu ledger has no delivery for latest run after one retry";
    failures++;
  } else {
    item.state = "done";
    item.error = null;
  }
  state.current = null;
  writeStatus();
  console.log(
    `[prod-queue ${new Date().toISOString()}] === END ${slug} state=${item.state} run=${runId || "none"} mainExit=${mainResult.status} delivered=${item.delivered} ===`
  );
}

state.status = failures === 0 ? "completed" : "completed_with_failures";
state.current = null;
state.finishedAt = new Date().toISOString();
writeStatus();
console.log(
  `[prod-queue ${queueId}] finished status=${state.status} failures=${failures}/${slugs.length}`
);
process.exit(failures === 0 ? 0 : 1);