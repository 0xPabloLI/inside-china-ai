/**
 * Caption push notification (#1530).
 *
 * Once verify-video passes, the publish package holds everything the user needs
 * to post a video: the caption (hashtags included), the metadata, the pinned
 * comment. Copying that text out of the chat only works when a human is in the
 * chat at that moment; an unattended run strands it on disk. This module pushes
 * it over IM instead.
 *
 * Channel: Feishu custom-bot webhook. It is the only option that needs no
 * tenant-review, no app credentials and no OAuth: one group, one URL, one
 * HTTPS POST. WeCom's "消息推送" is internal-group only and cannot reach WeChat;
 * personal WeChat has no official push API at all.
 *
 * Contract (enforced by the callers, see notify-caption.mjs and
 * verify-video.mjs):
 * - A failed send never changes a run's PASS/FAIL verdict. NOTIFY_REQUIRED=1
 *   is the only switch that turns it into an error.
 * - Idempotent per runId+platform: publish/notify-log.jsonl is the ledger, so
 *   a re-run of verify does not re-notify.
 * - The caption is forwarded verbatim. Long text is chunked, never truncated.
 */

import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createHmac } from "node:crypto";
import { dirname } from "node:path";

/** Feishu rejects request bodies larger than 20 KB (custom-bot guide). */
export const FEISHU_MAX_BODY_BYTES = 20 * 1024;
/** Leaves room for JSON envelope + sign fields inside the 20 KB body limit. */
const DEFAULT_CHUNK_BYTES = 6 * 1024;
/** Per-attempt HTTP timeout; 3 attempts stay inside the 10 s budget. */
const DEFAULT_TIMEOUT_MS = 2500;

/**
 * Resolve the notification channel from env. Empty webhook = no channel: the
 * pipeline keeps working, and the CLI explains how to finish the setup.
 */
export function resolveNotifyConfig(env = process.env) {
  const webhook = String(env.FEISHU_BOT_WEBHOOK ?? "").trim();
  const secret = String(env.FEISHU_BOT_SECRET ?? "").trim();
  return {
    channel: webhook ? "feishu" : "none",
    webhook,
    secret,
    required: env.NOTIFY_REQUIRED === "1",
  };
}

/**
 * #1562 — three notification modes, because "sent" and "not sent" are not the
 * same question as "approved".
 *
 * - `auto`: push once verify passes (the #1530 behavior).
 * - `review` (default): write `publish/notify-pending.json`, push nothing;
 *   a human runs `--approve` when the copy is cleared to go out. The default
 *   is `review` because the project rule is "confirm before sending", and the
 *   2026-11-26 MAGI-2 run was lost precisely by switching the channel off:
 *   there was no pending state and no way to push after confirming.
 * - `off`: write nothing.
 *
 * The webhook being unset is not a fourth mode: `review` still writes the
 * pending file so a later `--approve` can send once the channel exists.
 */
export const NOTIFY_MODES = ["auto", "review", "off"];
const DEFAULT_NOTIFY_MODE = "review";

export function resolveNotifyMode(env = process.env) {
  const raw = String(env.NOTIFY_MODE ?? "")
    .trim()
    .toLowerCase();
  if (!raw) return DEFAULT_NOTIFY_MODE;
  if (!NOTIFY_MODES.includes(raw)) {
    throw new Error(`notify: NOTIFY_MODE must be one of ${NOTIFY_MODES.join("|")} (got "${raw}")`);
  }
  return raw;
}

/** Name of the per-run review file, under the run's publish/ directory. */
export const NOTIFY_PENDING_FILE = "notify-pending.json";

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return "unknown size";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * Legacy run summary: metadata, the pinned comment and the package path.
 * `notifyCaption()` no longer sends it by default — the finished-video path now
 * sends a video + one caption card through `feishu-deliver.mjs`. Kept for
 * manual text-webhook runs and historical tests.
 */
export function buildSummaryText({
  slug,
  runId,
  platform,
  pinnedComment = "",
  videoPath = "",
  packageDir = "",
}) {
  const videoName = videoPath ? videoPath.split("/").pop() : "";
  let videoSize = "";
  if (videoPath && existsSync(videoPath)) {
    try {
      videoSize = formatBytes(statSync(videoPath).size);
    } catch {
      videoSize = "";
    }
  }

  const header = [
    `🎬 成片完成 · ${slug}`,
    [platform, videoName, videoSize].filter(Boolean).join(" · "),
    `run: ${runId}`,
  ]
    .filter(Boolean)
    .join("\n");

  const pinned = String(pinnedComment ?? "").trim();

  const blocks = [header];
  if (pinned) blocks.push("—— 置顶评论（发布后手动发） ——", pinned);
  if (packageDir) blocks.push("—— 发布包 ——", packageDir);

  return blocks.filter((b) => b !== "").join("\n\n");
}

/**
 * The paste-ready block — caption verbatim, then only the hashtags that are not
 * already in the caption. No emoji, no labels, no paths: whatever this block
 * contains is exactly what goes into the TikTok caption field. `notifyCaption()`
 * sends this as its only text message by default.
 */
export function buildCopyText({ caption, hashtags = [] }) {
  const base = String(caption ?? "").trim();
  const tags = (hashtags ?? [])
    .map((tag) => String(tag ?? "").trim())
    .filter(Boolean)
    .filter((tag) => !base.toLowerCase().includes(tag.toLowerCase()));
  if (tags.length === 0) return base;
  if (!base) return tags.join(" ");
  return `${base}\n\n${tags.join(" ")}`;
}

/**
 * Split text into chunks of at most `maxBytes` UTF-8 bytes, preferring to cut
 * after a newline. `chunks.join("") === text` by construction: nothing is
 * dropped or rewritten.
 */
export function chunkText(text, maxBytes = DEFAULT_CHUNK_BYTES) {
  const source = String(text ?? "");
  if (source === "") return [];
  if (!Number.isFinite(maxBytes) || maxBytes <= 0)
    throw new Error("chunkText: maxBytes must be positive");

  const chars = Array.from(source);
  const chunks = [];
  let start = 0;

  while (start < chars.length) {
    let bytes = 0;
    let index = start;
    let lastBreak = -1;
    while (index < chars.length) {
      const charBytes = Buffer.byteLength(chars[index], "utf8");
      if (bytes + charBytes > maxBytes) break;
      bytes += charBytes;
      index += 1;
      if (chars[index - 1] === "\n") lastBreak = index;
    }
    if (index === start) index = start + 1; // a single char wider than maxBytes
    // Everything left fits: take it all. Cutting at the last newline here would
    // strand the tail in a second chunk that adds nothing.
    const cut = index >= chars.length ? chars.length : lastBreak > start ? lastBreak : index;
    chunks.push(chars.slice(start, cut).join(""));
    start = cut;
  }

  return chunks;
}

/** Feishu custom-bot signature.
 *
 * The spec is easy to get backwards: the HMAC **key** is `${timestamp}\n${secret}`
 * and the **message** is empty — not `key=secret, msg=timestamp\nsecret`.
 * Verified against a live webhook on 2026-11-24 (the other reading returns
 * `code=19021 sign match fail`). `timestamp` is UNIX **seconds**.
 */
export function feishuSignature({ timestamp, secret }) {
  return createHmac("sha256", `${timestamp}\n${secret}`).digest("base64");
}

export function buildFeishuPayload({
  text,
  secret = "",
  timestamp = Math.floor(Date.now() / 1000),
}) {
  const payload = { msg_type: "text", content: { text } };
  if (secret) {
    payload.timestamp = String(timestamp);
    payload.sign = feishuSignature({ timestamp: String(timestamp), secret });
  }
  return payload;
}

/**
 * One HTTPS POST to the custom bot. Throws on any non-zero code so the retry
 * wrapper owns the policy.
 */
export async function sendFeishuText({
  text,
  webhook,
  secret = "",
  fetchImpl = globalThis.fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}) {
  if (!webhook) throw new Error("feishu: webhook is empty");
  if (typeof fetchImpl !== "function") throw new Error("feishu: fetch is unavailable");

  const body = JSON.stringify(buildFeishuPayload({ text, secret }));
  const bodyBytes = Buffer.byteLength(body, "utf8");
  if (bodyBytes > FEISHU_MAX_BODY_BYTES) {
    throw new Error(`feishu: payload ${bodyBytes} bytes exceeds ${FEISHU_MAX_BODY_BYTES} bytes`);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body,
      signal: controller.signal,
    });
    const raw = await response.text();
    let parsed = null;
    try {
      parsed = JSON.parse(raw);
    } catch {
      // Non-JSON body: judge by HTTP status and surface the raw text below.
    }
    const code =
      parsed?.code ?? parsed?.StatusCode ?? parsed?.status_code ?? (response.ok ? 0 : -1);
    if (!response.ok || Number(code) !== 0) {
      const detail = parsed?.msg ?? parsed?.StatusMessage ?? String(raw).slice(0, 200);
      throw new Error(`feishu webhook rejected: HTTP ${response.status} code=${code} ${detail}`);
    }
    return { ok: true, code: 0, bytes: bodyBytes };
  } finally {
    clearTimeout(timer);
  }
}

export async function sendWithRetry({
  send,
  attempts = 3,
  delaysMs = [400, 1200],
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
}) {
  let lastError;
  let used = 0;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    used = attempt;
    try {
      await send();
      return { ok: true, attempts: attempt };
    } catch (error) {
      lastError = error;
      if (attempt < attempts) {
        const delay = delaysMs[Math.min(attempt - 1, delaysMs.length - 1)];
        await sleep(delay);
      }
    }
  }
  return { ok: false, attempts: used, error: lastError };
}

export function readNotifyLog(logPath) {
  if (!logPath || !existsSync(logPath)) return [];
  const lines = readFileSync(logPath, "utf8").split("\n");
  const entries = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    try {
      entries.push(JSON.parse(line));
    } catch {
      // A torn last line (crash mid-append) must not poison the ledger.
    }
  }
  return entries;
}

export function hasSuccessfulSend(logPath, { runId, platform }) {
  return readNotifyLog(logPath).some(
    (entry) => entry?.ok === true && entry.runId === runId && entry.platform === platform,
  );
}

export function appendNotifyLog(logPath, entry) {
  mkdirSync(dirname(logPath), { recursive: true });
  appendFileSync(logPath, `${JSON.stringify(entry)}\n`);
}

/**
 * One platform's row inside the review file. Stored verbatim so `--approve`
 * sends exactly the copy that was reviewed — it never re-reads the package
 * (which may have been re-rendered in the meantime).
 */
export function buildPendingItem({
  platform,
  caption,
  hashtags = [],
  pinnedComment = "",
  videoPath = "",
  packageDir = "",
  createdAt = new Date().toISOString(),
}) {
  return {
    platform,
    caption: String(caption ?? ""),
    hashtags: (hashtags ?? []).map((tag) => String(tag ?? "").trim()).filter(Boolean),
    pinnedComment: String(pinnedComment ?? ""),
    videoPath: String(videoPath ?? ""),
    packageDir: String(packageDir ?? ""),
    status: "pending",
    createdAt,
  };
}

/** Read a review file; a torn or missing file returns null. */
export function readPendingNotify(pendingPath) {
  if (!pendingPath || !existsSync(pendingPath)) return null;
  try {
    const parsed = JSON.parse(readFileSync(pendingPath, "utf8"));
    if (!parsed || !Array.isArray(parsed.items)) return null;
    return parsed;
  } catch {
    return null;
  }
}

/** Upsert by platform, preserving rows for other platforms. */
export function upsertPendingItem(pending, item) {
  const next = pending ?? { version: 1, slug: "", runId: "", createdAt: item.createdAt, items: [] };
  const index = next.items.findIndex((row) => row.platform === item.platform);
  if (index >= 0) next.items[index] = item;
  else next.items.push(item);
  return next;
}

export function writePendingNotify(pendingPath, pending) {
  mkdirSync(dirname(pendingPath), { recursive: true });
  writeFileSync(pendingPath, `${JSON.stringify(pending, null, 2)}\n`);
}

/**
 * Send the reviewed rows. Rows already approved (or already in the ledger for
 * this runId+platform) are left alone, so a repeated `--approve` is idempotent.
 * A failed row stays pending: the review file is the source of truth, not a
 * claim that everything went out.
 */
export async function approvePendingNotify({
  pendingPath,
  logPath,
  config = resolveNotifyConfig(),
  platforms = [],
  force = false,
  fetchImpl = globalThis.fetch,
  sleep,
}) {
  const pending = readPendingNotify(pendingPath);
  if (!pending) {
    return { ok: false, reason: "no-pending", results: [], pending: null };
  }
  const wanted = platforms.length > 0 ? new Set(platforms) : null;
  const results = [];
  for (const item of pending.items) {
    if (item.status === "approved") {
      results.push({ platform: item.platform, ok: true, skipped: true, reason: "approved" });
      continue;
    }
    if (wanted && !wanted.has(item.platform)) continue;
    const result = await notifyCaption({
      slug: pending.slug,
      runId: pending.runId,
      platform: item.platform,
      caption: item.caption,
      hashtags: item.hashtags,
      pinnedComment: item.pinnedComment,
      videoPath: item.videoPath,
      packageDir: item.packageDir,
      logPath,
      config,
      force,
      fetchImpl,
      sleep,
    });
    if (result.ok) {
      item.status = "approved";
      item.approvedAt = new Date().toISOString();
    }
    results.push({ platform: item.platform, ...result });
  }
  writePendingNotify(pendingPath, pending);
  const failed = results.filter((row) => !row.ok).length;
  const sent = results.filter((row) => row.ok && !row.skipped).length;
  return {
    ok: failed === 0,
    reason: failed === 0 ? "approved" : "send-failed",
    results,
    sent,
    pending,
  };
}

/**
 * Build → chunk → send → ledger. Returns a result object instead of throwing:
 * the caller decides whether a failure is a warning or an error.
 */
export async function notifyCaption({
  slug,
  runId,
  platform,
  caption,
  hashtags = [],
  pinnedComment = "",
  videoPath = "",
  packageDir = "",
  singleText = null,
  logPath,
  config = resolveNotifyConfig(),
  force = false,
  fetchImpl = globalThis.fetch,
  sleep,
}) {
  if (config.channel === "none") {
    return { ok: false, skipped: true, reason: "no-channel" };
  }
  if (!force && logPath && hasSuccessfulSend(logPath, { runId, platform })) {
    return { ok: true, skipped: true, reason: "duplicate", channel: config.channel };
  }

  const messages = singleText
    ? [String(singleText)]
    : [buildCopyText({ caption, hashtags })].filter((message) => message && message.trim() !== "");
  const chunks = messages.flatMap((message) => chunkText(message));
  const chars = messages.reduce((sum, message) => sum + message.length, 0);
  let attempts = 0;

  for (const chunk of chunks) {
    const result = await sendWithRetry({
      send: () =>
        sendFeishuText({
          text: chunk,
          webhook: config.webhook,
          secret: config.secret,
          fetchImpl,
        }),
      sleep,
    });
    attempts += result.attempts;
    if (!result.ok) {
      const error = result.error?.message ?? String(result.error);
      if (logPath) {
        appendNotifyLog(logPath, {
          at: new Date().toISOString(),
          slug,
          runId,
          platform,
          channel: config.channel,
          ok: false,
          attempts,
          error,
        });
      }
      return { ok: false, channel: config.channel, attempts, error, chunks: chunks.length };
    }
  }

  if (logPath) {
    appendNotifyLog(logPath, {
      at: new Date().toISOString(),
      slug,
      runId,
      platform,
      channel: config.channel,
      ok: true,
      attempts,
      parts: messages.length,
      chunks: chunks.length,
      chars,
    });
  }

  return {
    ok: true,
    channel: config.channel,
    attempts,
    parts: messages.length,
    chunks: chunks.length,
    chars,
  };
}
