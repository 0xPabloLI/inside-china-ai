/**
 * Persistent pending-delivery ledger for long-running production queues.
 *
 * A detached `prod-queue` process can outlive the agent tool-call proxy token
 * that `lark-cli` needs. Retrying inside that dead environment cannot refresh
 * the token (Feishu code 99991663: "Temporary proxy token expired; start a new
 * tool call"). Instead the queue records the verified run here; a fresh tool
 * call runs `scripts/short-video/deliver-pending.mjs`, which retries with the
 * fresh token, records retry attempts with exponential backoff, and updates
 * both the pending ledger and prod-queue-status.json on success.
 *
 * @module pending-deliveries
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export const PENDING_DELIVERY_VERSION = 1;
export const PENDING_RETRY_BASE_MS = 60_000;
export const PENDING_RETRY_MAX_MS = 30 * 60_000;

/** Whether an error is the death of the long-lived tool-call proxy token. */
export function isProxyTokenExpiredError(value) {
  const message = String(value?.message ?? value ?? "");
  if (!message) return false;
  return /\b99991663\b/.test(message) || /Temporary proxy token expired/i.test(message);
}

export function readPendingLedger(file) {
  if (!existsSync(file)) {
    return { version: PENDING_DELIVERY_VERSION, entries: [] };
  }
  const parsed = JSON.parse(readFileSync(file, "utf8"));
  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.entries)) {
    throw new Error(`Invalid pending delivery ledger at ${file}`);
  }
  return {
    version: parsed.version ?? PENDING_DELIVERY_VERSION,
    entries: parsed.entries,
  };
}

function writePendingLedger(file, ledger) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(ledger, null, 2)}\n`);
}

function findEntry(ledger, slug, runId) {
  return ledger.entries.find((entry) => entry.slug === slug && entry.runId === runId) ?? null;
}

function isoAfter(now, delayMs) {
  return new Date(now.getTime() + delayMs).toISOString();
}

export function retryDelayForAttempt(attempt) {
  const n = Math.max(1, Math.floor(Number(attempt) || 1));
  return Math.min(PENDING_RETRY_MAX_MS, PENDING_RETRY_BASE_MS * 2 ** (n - 1));
}

/**
 * Record or bump one failed delivery attempt. Attempt 1 gets the base backoff;
 * each later failure doubles the delay up to the cap.
 */
export function recordPendingDelivery(
  file,
  {
    slug,
    runId,
    queueId = null,
    logPath = null,
    error = null,
    now = new Date(),
    baseDelayMs = PENDING_RETRY_BASE_MS,
    maxDelayMs = PENDING_RETRY_MAX_MS,
  },
) {
  if (!slug) throw new Error("recordPendingDelivery: slug is required");
  if (!runId) throw new Error("recordPendingDelivery: runId is required");
  const ledger = readPendingLedger(file);
  const timestamp = new Date(now).toISOString();
  let entry = findEntry(ledger, slug, runId);
  if (!entry) {
    entry = {
      slug,
      runId,
      queueId,
      logPath,
      status: "pending",
      attempts: 1,
      createdAt: timestamp,
      lastAttemptAt: timestamp,
      lastError: error ? String(error) : null,
      deliveredAt: null,
      messageIds: [],
      nextRetryAt: null,
    };
    ledger.entries.push(entry);
  } else {
    if (queueId) entry.queueId = queueId;
    if (logPath) entry.logPath = logPath;
    entry.status = "pending";
    entry.attempts = Math.max(0, Number(entry.attempts) || 0) + 1;
    entry.lastAttemptAt = timestamp;
    entry.lastError = error ? String(error) : null;
  }
  const delay = Math.min(
    maxDelayMs,
    Math.max(0, baseDelayMs) * 2 ** Math.max(0, entry.attempts - 1),
  );
  entry.nextRetryAt = isoAfter(new Date(now), delay);
  writePendingLedger(file, ledger);
  return entry;
}

/** Mark a run delivered; idempotent when already marked. */
export function markPendingDelivered(file, { slug, runId, messageIds = [], now = new Date() }) {
  const ledger = readPendingLedger(file);
  const entry = findEntry(ledger, slug, runId);
  if (!entry) return null;
  entry.status = "delivered";
  entry.deliveredAt = new Date(now).toISOString();
  entry.messageIds = [...new Set(messageIds.filter(Boolean))];
  entry.nextRetryAt = null;
  entry.lastError = null;
  writePendingLedger(file, ledger);
  return entry;
}

/** Pending entries eligible right now, optionally narrowed by slug/runId. */
export function pendingEntries(
  file,
  { slug = null, runId = null, force = false, now = new Date(), includeBackoff = false } = {},
) {
  const ledger = readPendingLedger(file);
  const nowMs = new Date(now).getTime();
  return ledger.entries.filter((entry) => {
    if (entry.status === "delivered") return false;
    if (slug && entry.slug !== slug) return false;
    if (runId && entry.runId !== runId) return false;
    if (force || includeBackoff) return true;
    if (!entry.nextRetryAt) return true;
    const due = Date.parse(entry.nextRetryAt);
    return !Number.isFinite(due) || due <= nowMs;
  });
}
