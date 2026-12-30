#!/usr/bin/env node
/**
 * Deliver verified runs whose in-queue Feishu send could not land.
 *
 * The detached prod-queue records such runs in output/pending-deliveries.json
 * when it exits 0 but the Feishu ledger is still empty — usually because its
 * inherited lark-cli proxy token expired (99991663). Run this script in a fresh
 * tool call so lark-cli receives a fresh token; it retries in backoff order,
 * records attempts, and marks both the pending ledger and the queue status done.
 *
 * Usage:
 *   node scripts/short-video/deliver-pending.mjs [--content <slug>] [--run <runId>] [--force] [--dry-run]
 */

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnv } from "./lib/load-env.mjs";
import { readDeliveryLedger, shouldSkipDelivery } from "./lib/feishu-delivery.mjs";
import {
  isProxyTokenExpiredError,
  markPendingDelivered,
  pendingEntries,
  recordPendingDelivery,
} from "./lib/pending-deliveries.mjs";

loadEnv();

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = dirname(dirname(__dirname));
const outputRoot = join(__dirname, "output");
const pendingFile = join(outputRoot, "pending-deliveries.json");
const queueStatusFile = join(outputRoot, "prod-queue-status.json");

const args = process.argv.slice(2);
let content = null;
let runArg = null;
let force = false;
let dryRun = false;
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--content") content = args[++i] || null;
  else if (args[i] === "--run") runArg = args[++i] || null;
  else if (args[i] === "--force") force = true;
  else if (args[i] === "--dry-run") dryRun = true;
  else if (args[i] === "--help" || args[i] === "-h") {
    console.log(
      "Usage: node scripts/short-video/deliver-pending.mjs [--content <slug>] [--run <runId>] [--force] [--dry-run]",
    );
    process.exit(0);
  } else {
    console.error(`Unknown argument: ${args[i]}`);
    process.exit(2);
  }
}

function ledgerFileFor(slug) {
  return join(outputRoot, slug, "publish", "feishu-deliveries.json");
}

function messageIdsFor(slug, runId) {
  try {
    const entry = readDeliveryLedger(ledgerFileFor(slug)).deliveries[slug];
    return entry?.runId === runId && Array.isArray(entry.messageIds) ? entry.messageIds : [];
  } catch {
    return [];
  }
}

function updateQueueStatus(entry, delivered, errorText = null) {
  if (!existsSync(queueStatusFile)) return;
  try {
    const status = JSON.parse(readFileSync(queueStatusFile, "utf8"));
    // Do not race a still-running queue: only a finished/static status file is
    // updated here. The pending ledger is authoritative either way.
    if (status.current !== null && !status.finishedAt) return;
    const item = Array.isArray(status.items)
      ? status.items.find(
          (candidate) => candidate.slug === entry.slug && candidate.runId === entry.runId,
        )
      : null;
    if (!item) return;
    if (delivered) {
      item.delivered = true;
      item.state = "done";
      item.error = null;
      item.deliveryError = null;
      item.nextAction = null;
    } else if (item.state === "pending_delivery") {
      item.deliveryError = String(errorText ?? "").slice(0, 600);
    }
    if (status.items.every((candidate) => candidate.state === "done")) {
      status.status = "completed";
      status.finishedAt = status.finishedAt || new Date().toISOString();
    }
    writeFileSync(queueStatusFile, `${JSON.stringify(status, null, 2)}\n`);
  } catch (error) {
    console.warn(`[deliver-pending] queue status update skipped: ${error.message}`);
  }
}

const entries = pendingEntries(pendingFile, {
  slug: content,
  runId: runArg,
  force,
  now: new Date(),
});
if (entries.length === 0) {
  console.log("[deliver-pending] no due pending deliveries");
  process.exit(0);
}

let failures = 0;
for (const entry of entries) {
  const ledgerFile = ledgerFileFor(entry.slug);
  if (shouldSkipDelivery({ file: ledgerFile, slug: entry.slug, runId: entry.runId })) {
    markPendingDelivered(pendingFile, {
      slug: entry.slug,
      runId: entry.runId,
      messageIds: messageIdsFor(entry.slug, entry.runId),
    });
    updateQueueStatus(entry, true);
    console.log(`[deliver-pending] ${entry.slug} ${entry.runId} already delivered — marked done`);
    continue;
  }
  if (dryRun) {
    console.log(
      `[deliver-pending] would deliver ${entry.slug} run=${entry.runId} (attempt ${entry.attempts + 1})`,
    );
    continue;
  }

  const result = spawnSync(
    process.execPath,
    [join(__dirname, "feishu-deliver.mjs"), "--content", entry.slug, "--run", entry.runId],
    {
      cwd: ROOT,
      env: {
        ...process.env,
        FEISHU_DELIVERY: process.env.FEISHU_DELIVERY || "auto",
        FEISHU_DELIVERY_REQUIRED: "0",
      },
      encoding: "utf8",
      maxBuffer: 8 * 1024 * 1024,
    },
  );
  const delivered =
    result.status === 0 &&
    shouldSkipDelivery({ file: ledgerFile, slug: entry.slug, runId: entry.runId });
  if (delivered) {
    markPendingDelivered(pendingFile, {
      slug: entry.slug,
      runId: entry.runId,
      messageIds: messageIdsFor(entry.slug, entry.runId),
    });
    updateQueueStatus(entry, true);
    console.log(`[deliver-pending] DELIVERED ${entry.slug} run=${entry.runId}`);
    continue;
  }

  const detail = `${result.stderr || ""}\n${result.stdout || ""}`.trim() || `exit ${result.status}`;
  const errorText = detail.slice(-1200);
  const updated = recordPendingDelivery(pendingFile, {
    slug: entry.slug,
    runId: entry.runId,
    queueId: entry.queueId,
    logPath: entry.logPath,
    error: errorText,
  });
  updateQueueStatus(entry, false, errorText);
  failures += 1;
  const tokenExpired = isProxyTokenExpiredError(errorText);
  console.error(
    `[deliver-pending] FAILED ${entry.slug} run=${entry.runId} exit=${result.status}` +
      `${tokenExpired ? " (proxy token expired — run from a fresh tool call)" : ""}; ` +
      `next retry after ${updated.nextRetryAt}`,
  );
  console.error(errorText.split("\n").slice(-6).join("\n"));
}

process.exit(failures === 0 ? 0 : 1);
