/**
 * Feishu delivery contract for short-video finishes (#1630 follow-up).
 *
 * The user's rule is intentionally narrow and mechanical:
 *   - one finished package = one video message + one English caption card
 *   - the card carries caption AND hashtags inside the same copy block
 *   - the new pair is sent first, then the previous pair for the same slug is
 *     recalled, so the group never shows two versions of the same story
 *
 * This module owns the pure parts (card shape, language gate, ledger), while
 * `feishu-deliver.mjs` owns the `lark-cli` calls. Keeping the card builder pure
 * makes the "caption + hashtags together" rule testable without the network.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { buildCopyText } from "./notify-caption.mjs";

const DELIVERY_LEDGER_VERSION = 1;
const DELIVERY_MODES = Object.freeze(["auto", "off"]);

const CJK_PATTERN = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/u;
const CURRENCY_LABEL_PATTERN = /\b(?:USD|RMB|CNY|HKD)\b|\b(?:yuan|renminbi)\b/i;

/** True when text contains any CJK character. Used by the English-only gate. */
export function containsCjk(text) {
  return CJK_PATTERN.test(String(text ?? ""));
}

/**
 * Fail closed when a publish caption is not pure English or still carries a
 * currency label. `$8.5 billion` is fine; `RMB 60B`, `USD VALUATION` and
 * `8.5 billion yuan` are not.
 */
export function assertEnglishCaption({ title, copy }) {
  const combined = `${title ?? ""}\n${copy ?? ""}`;
  if (containsCjk(combined)) {
    throw new Error("Feishu caption must be English-only (CJK characters found)");
  }
  if (CURRENCY_LABEL_PATTERN.test(combined)) {
    throw new Error(
      "Feishu caption must not carry a currency label (USD/RMB/CNY/HKD/yuan); " +
        "use the $ symbol and USD amounts only",
    );
  }
}

/**
 * Resolve the delivery switch.
 *
 * Unset means: auto when a chat id exists, off otherwise. An explicit value
 * still wins so a local/CI run can opt out with `FEISHU_DELIVERY=off`.
 */
export function resolveDeliveryConfig(env = process.env) {
  const chatId = String(env.FEISHU_CHAT_ID ?? "").trim();
  const requested = String(env.FEISHU_DELIVERY ?? "")
    .trim()
    .toLowerCase();
  if (requested && !DELIVERY_MODES.includes(requested)) {
    throw new Error(
      `FEISHU_DELIVERY must be one of ${DELIVERY_MODES.join(", ")}, got "${requested}"`,
    );
  }
  const mode = requested || (chatId ? "auto" : "off");
  const identity = String(env.FEISHU_DELIVERY_AS ?? "user").trim() || "user";
  return { mode, chatId, identity };
}

function formatCardDate(date = new Date()) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "Asia/Shanghai",
  }).format(date);
}

/**
 * Build the single Feishu card used for every finish.
 *
 * Layout:
 *   header  CHINA AI NEWS / Video brief · <date>
 *   box     ONE markdown block = caption + hashtags, exactly the text TikTok
 *           will publish. There is no title field anywhere in the pipeline.
 */
export function buildCaptionCard({ caption, hashtags = [], date = new Date() }) {
  const copy = buildCopyText({ caption, hashtags }).trim();
  if (!copy) throw new Error("Feishu caption card needs a caption");
  assertEnglishCaption({ copy });

  return {
    schema: "2.0",
    config: { update_multi: true, width_mode: "default" },
    header: {
      title: { tag: "plain_text", content: "CHINA AI NEWS" },
      subtitle: {
        tag: "plain_text",
        content: `Video brief · ${formatCardDate(date)}`,
      },
      template: "blue",
      icon: { tag: "standard_icon", token: "myai_colorful" },
    },
    body: {
      direction: "vertical",
      padding: "12px 12px 20px 12px",
      vertical_spacing: "12px",
      elements: [
        {
          tag: "interactive_container",
          width: "fill",
          has_border: true,
          border_color: "blue-100",
          corner_radius: "8px",
          background_style: "blue-50",
          padding: "12px 12px 12px 12px",
          elements: [{ tag: "markdown", content: copy }],
        },
      ],
    },
  };
}

/** The single copy block a reader should select. Used by tests and audits. */
export function cardCopyBlock(card) {
  const elements = card?.body?.elements ?? [];
  const container = elements.find((el) => el.tag === "interactive_container");
  const block = container?.elements?.find((el) => el.tag === "markdown");
  return block?.content ?? "";
}

const HASHTAG_TOKEN = /#[A-Za-z0-9_]+/g;

/**
 * Hard gate for the one-block contract. The caption card is the user's
 * copy-paste surface: the exact TikTok caption + every hashtag must live in
 * the same markdown block, with nothing in a sibling element. TikTok has no
 * title, so a headline in the card is itself a regression (2026-12-04 Nvidia
 * split-hashtag card; 2026-12-05 Tencent floating headline).
 */
export function assertCaptionCardLayout(card, { caption = "", hashtags = [] } = {}) {
  const elements = card?.body?.elements ?? [];
  const containers = elements.filter((el) => el.tag === "interactive_container");
  if (containers.length !== 1) {
    throw new Error(
      `Caption card needs exactly one interactive_container copy block (found ${containers.length})`,
    );
  }
  const copy = cardCopyBlock(card).trim();
  if (!copy) throw new Error("Caption card copy block is empty");

  const outsideElements = elements.filter((el) => el !== containers[0]);
  const outside = JSON.stringify(outsideElements);
  const outsideTags = outside.match(HASHTAG_TOKEN) ?? [];
  if (outsideTags.length > 0) {
    throw new Error(
      `Caption card must not put hashtags outside the single copy block (found ${outsideTags.join(", ")})`,
    );
  }
  if (outsideElements.length > 0) {
    throw new Error(
      `Caption card must not put content outside the single copy block (found ${outsideElements.length} sibling element(s))`,
    );
  }

  const base = String(caption ?? "").trim();
  if (base && !copy.includes(base)) {
    throw new Error("Caption card copy block must contain the full caption");
  }
  const missing = (hashtags ?? [])
    .map((tag) => String(tag ?? "").trim())
    .filter(Boolean)
    .filter((tag) => !copy.includes(tag));
  if (missing.length > 0) {
    throw new Error(`Caption card copy block is missing hashtags: ${missing.join(", ")}`);
  }
  return copy;
}

export function readDeliveryLedger(file) {
  if (!existsSync(file)) {
    return { version: DELIVERY_LEDGER_VERSION, deliveries: {} };
  }
  const parsed = JSON.parse(readFileSync(file, "utf8"));
  if (!parsed || typeof parsed !== "object" || typeof parsed.deliveries !== "object") {
    throw new Error(`Invalid Feishu delivery ledger at ${file}`);
  }
  return {
    version: parsed.version ?? DELIVERY_LEDGER_VERSION,
    deliveries: parsed.deliveries ?? {},
  };
}

/**
 * Persist the latest message ids for a slug and return the record it replaced.
 * The caller sends the new pair first; only after both sends succeed should it
 * write this record, so a failed send never strands the old version.
 */
export function recordDelivery(
  file,
  { slug, runId, chatId, messageIds, deliveredAt, pendingRecall = [] },
) {
  if (!slug) throw new Error("recordDelivery: slug is required");
  if (!Array.isArray(messageIds) || messageIds.length === 0) {
    throw new Error("recordDelivery: messageIds must be a non-empty array");
  }
  const ledger = readDeliveryLedger(file);
  const previous = ledger.deliveries[slug] ?? null;
  ledger.deliveries[slug] = {
    runId: runId ?? null,
    chatId,
    messageIds: [...messageIds],
    deliveredAt: deliveredAt ?? new Date().toISOString(),
    pendingRecall: [...new Set(pendingRecall.filter(Boolean))],
  };
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(ledger, null, 2)}\n`);
  return previous;
}

/** Clear recalled ids from the pending queue after a successful delete. */
export function markRecalled(file, slug, messageIds) {
  const ledger = readDeliveryLedger(file);
  const entry = ledger.deliveries[slug];
  if (!entry) return;
  const done = new Set(messageIds);
  entry.pendingRecall = (entry.pendingRecall ?? []).filter((id) => !done.has(id));
  writeFileSync(file, `${JSON.stringify(ledger, null, 2)}\n`);
}

/** Every old id that should be recalled, including a failed-recall backlog. */
export function recallCandidates(previous) {
  if (!previous) return [];
  return [...new Set([...(previous.messageIds ?? []), ...(previous.pendingRecall ?? [])])];
}

/** Skip a rerun of the same run unless the operator explicitly forces it. */
export function shouldSkipDelivery({ file, slug, runId, force = false }) {
  if (force) return false;
  const previous = readDeliveryLedger(file).deliveries[slug];
  return Boolean(previous && runId && previous.runId === runId);
}

/** Stable idempotency key that stays under Feishu's 50-character ceiling. */
export function deliveryIdempotencyKey({ slug, runId, kind }) {
  const raw = `${slug}-${runId ?? "legacy"}-${kind}`;
  return raw.length <= 50 ? raw : `${raw.slice(0, 41)}-${hash8(raw)}`;
}

function hash8(value) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

// ─── lark-cli transient failure retry ───
//
// 2026-12-17 night: 7 of 11 finished videos failed Feishu delivery inside the
// pipeline on a one-off lark-cli error (`HTTP 500: Internal Server Error`
// from `im files create`, or non-JSON stdout from the upload call) and had to
// be re-delivered by hand. Every lark-cli write is safe to repeat:
// `im files/images create` just uploads a fresh key, and `im +messages-send`
// carries an idempotency key, so a retry can never double-post.

const LARK_RETRY_ATTEMPTS = 3;
const LARK_RETRY_BASE_DELAY_MS = 500;

/**
 * Whether a lark-cli failure looks transient (server 5xx/429, network hiccup,
 * timed-out command, garbled stdout). A 4xx / auth / bad-argument error is a
 * real failure and must surface on the first attempt.
 */
export function isRetryableLarkFailure(error) {
  const message = String(error?.message ?? error ?? "");
  if (!message) return false;
  if (/non-JSON output/i.test(message)) return true;
  if (/"type"\s*:\s*"network"/.test(message)) return true;
  if (/"subtype"\s*:\s*"server_error"/.test(message)) return true;
  if (/\bHTTP\s*(?:429|5\d{2})\b/.test(message)) return true;
  if (/\b(?:ETIMEDOUT|ECONNRESET|ECONNREFUSED|EAI_AGAIN|EPIPE|socket hang up)\b/i.test(message))
    return true;
  return false;
}

function syncSleep(ms) {
  // feishu-deliver.mjs is a synchronous CLI script around execFileSync — block
  // this thread between attempts rather than turning the whole module async.
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/**
 * Run one lark-cli call with exponential backoff on transient failures.
 * `runner`, `sleep` and `onRetry` are injectable for tests.
 */
export function runLarkWithRetry(
  runner,
  {
    attempts = LARK_RETRY_ATTEMPTS,
    baseDelayMs = LARK_RETRY_BASE_DELAY_MS,
    sleep = syncSleep,
    onRetry,
  } = {},
) {
  const maxAttempts = Math.max(1, attempts);
  for (let attempt = 1; ; attempt += 1) {
    try {
      return runner();
    } catch (error) {
      if (attempt >= maxAttempts || !isRetryableLarkFailure(error)) throw error;
      const delayMs = baseDelayMs * 2 ** (attempt - 1);
      onRetry?.({ attempt, maxAttempts, delayMs, error });
      sleep(delayMs);
    }
  }
}
