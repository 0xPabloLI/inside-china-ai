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
import {
  FEISHU_RETRY_DELAYS_MS,
  MAIN_RETRY_ATTEMPTS,
  backoffDelayMs,
  isTransientMainFailure,
  sleepSync,
} from "./lib/queue-retry.mjs";
import { isProxyTokenExpiredError, recordPendingDelivery } from "./lib/pending-deliveries.mjs";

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
    console.log(
      "Usage: node scripts/short-video/prod-queue.mjs --content <slug> [--content <slug> ...] [--bgm]",
    );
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
const queueId = new Date()
  .toISOString()
  .replace(/[-:]/g, "")
  .replace(/\.\d+Z$/, "Z");
const statusPath = join(outputRoot, "prod-queue-status.json");
const pendingFile = join(outputRoot, "pending-deliveries.json");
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
    mainAttempts: 0,
    delivered: false,
    feishuRetries: 0,
    deliveryError: null,
    nextAction: null,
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
      entry.messageIds.length > 0,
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
  const mainArgs = [join(__dirname, "main.mjs"), "--content", slug, ...(bgm ? ["--bgm"] : [])];
  let mainResult = null;
  for (let attempt = 1; attempt <= MAIN_RETRY_ATTEMPTS; attempt++) {
    item.mainAttempts = attempt;
    writeStatus();
    const logFd = openSync(logPath, "a");
    mainResult = spawnSync(process.execPath, mainArgs, {
      cwd: ROOT,
      env,
      stdio: ["ignore", logFd, logFd],
    });
    closeSync(logFd);
    item.mainExit = mainResult.status;
    if (mainResult.error) item.error = `main spawn error: ${mainResult.error.message}`;

    if (mainResult.status === 0) break;
    const logTail = tailFile(logPath, 24_000) || "";
    if (attempt < MAIN_RETRY_ATTEMPTS && isTransientMainFailure(logTail)) {
      const delayMs = backoffDelayMs(attempt);
      console.log(
        `[prod-queue] transient main failure ${slug} attempt ${attempt}/${MAIN_RETRY_ATTEMPTS} — retrying in ${delayMs}ms`,
      );
      writeStatus();
      sleepSync(delayMs);
      continue;
    }
    break;
  }

  const runId = latestRunId(slug);
  item.runId = runId;

  let deliveryError = null;
  if (mainResult.status === 0 && runId && !isDelivered(slug, runId)) {
    // main.mjs already attempted auto delivery once. Retry in the queue with
    // exponential backoff; a dead proxy token needs a fresh tool-call process
    // (deliver-pending.mjs), so stop same-env retries and record it instead.
    for (let retryIndex = 0; retryIndex < FEISHU_RETRY_DELAYS_MS.length; retryIndex++) {
      const delayMs = FEISHU_RETRY_DELAYS_MS[retryIndex];
      if (delayMs > 0) sleepSync(delayMs);
      item.feishuRetries = retryIndex + 1;
      const retryArgs = [join(__dirname, "feishu-deliver.mjs"), "--content", slug, "--run", runId];
      const retry = spawnSync(process.execPath, retryArgs, {
        cwd: ROOT,
        env,
        encoding: "utf8",
      });
      const retryOutput = `${retry.stderr || ""}\n${retry.stdout || ""}`.trim();
      console.log(
        `[prod-queue] feishu retry ${retryIndex + 1}/${FEISHU_RETRY_DELAYS_MS.length} ${slug} run=${runId} exit=${retry.status}`,
      );
      if (retryOutput) console.log(retryOutput.split("\n").slice(-4).join("\n"));
      if (isDelivered(slug, runId)) {
        deliveryError = null;
        break;
      }
      deliveryError = retryOutput.slice(-1200) || `feishu-deliver exit ${retry.status}`;
      if (isProxyTokenExpiredError(retryOutput)) {
        console.log(
          "[prod-queue] proxy token expired — stopping same-env Feishu retries; recording pending delivery",
        );
        break;
      }
    }
  }

  item.delivered = Boolean(runId && isDelivered(slug, runId));
  if (mainResult.status !== 0) {
    item.state = "failed";
    item.error = item.error || tailFile(logPath);
    failures++;
  } else if (runId && !item.delivered) {
    item.state = "pending_delivery";
    item.deliveryError =
      deliveryError || "main exited 0 but Feishu ledger has no delivery for latest run";
    item.error = item.deliveryError;
    item.nextAction =
      "Run `FEISHU_DELIVERY=auto FEISHU_DELIVERY_AS=user FEISHU_DELIVERY_REQUIRED=0 node scripts/short-video/deliver-pending.mjs --content " +
      slug +
      " --run " +
      runId +
      " --force` in a fresh tool call";
    recordPendingDelivery(pendingFile, {
      slug,
      runId,
      queueId,
      logPath,
      error: item.deliveryError,
    });
    failures++;
  } else {
    item.state = "done";
    item.error = null;
    item.deliveryError = null;
    item.nextAction = null;
  }
  state.current = null;
  writeStatus();
  console.log(
    `[prod-queue ${new Date().toISOString()}] === END ${slug} state=${item.state} run=${runId || "none"} mainExit=${mainResult.status} mainAttempts=${item.mainAttempts} delivered=${item.delivered} ===`,
  );
}

state.status = failures === 0 ? "completed" : "completed_with_failures";
state.current = null;
state.finishedAt = new Date().toISOString();
writeStatus();
console.log(
  `[prod-queue ${queueId}] finished status=${state.status} failures=${failures}/${slugs.length}`,
);
process.exit(failures === 0 ? 0 : 1);
