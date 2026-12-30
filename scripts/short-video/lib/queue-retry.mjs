/**
 * Failure classification and backoff helpers for the detached production queue.
 *
 * Content failures (TTS quality gate, TextFitError, post-render verify) are
 * deterministic: retrying the same pack only burns another TTS + render cycle,
 * so the queue stops and the operator/agent fixes the copy first. Transient
 * infrastructure failures (provider outage, queue timeout, network reset) get
 * a bounded exponential-backoff retry.
 *
 * @module queue-retry
 */

export const MAIN_RETRY_ATTEMPTS = 2;
export const MAIN_RETRY_BASE_DELAY_MS = 30_000;
export const MAIN_RETRY_MAX_DELAY_MS = 5 * 60_000;
export const FEISHU_RETRY_DELAYS_MS = [2_000, 8_000];

const DETERMINISTIC_FAILURE_PATTERNS = [
  /TTS_ACOUSTIC_HARD_BLOCK/i,
  /TTS_PACING_(?:FLOOR|HARD|COMPENSATION)_BLOCK/i,
  /post-render verification FAILED/i,
  /\[TextFitError\]/i,
  /TextFitError/i,
  /Preflight failed/i,
];

const TRANSIENT_FAILURE_PATTERNS = [
  /TTS_PROVIDER_UNAVAILABLE/i,
  /TTS_QUEUE_TIMEOUT/i,
  /\b(?:ECONNRESET|ETIMEDOUT|EAI_AGAIN|EPIPE)\b/i,
  /fetch failed/i,
  /socket hang up/i,
  /\bHTTP\s*(?:429|5\d{2})\b/i,
  /CUDA out of memory|out of memory|\bOOM\b/i,
  /Killed|SIGKILL/i,
  /kernel.*(?:timeout|failed)/i,
];

/**
 * Decide whether a failed main.mjs log looks transient. Deterministic content
 * gates win even if an earlier log line mentioned a network hiccup.
 *
 * @param {string} logText
 * @returns {boolean}
 */
export function isTransientMainFailure(logText) {
  const text = String(logText ?? "");
  if (!text.trim()) return false;
  if (DETERMINISTIC_FAILURE_PATTERNS.some((re) => re.test(text))) return false;
  return TRANSIENT_FAILURE_PATTERNS.some((re) => re.test(text));
}

/**
 * Exponential backoff delay for a 1-based attempt number.
 *
 * @param {number} attempt
 * @param {{baseDelayMs?: number, maxDelayMs?: number}} [options]
 * @returns {number} milliseconds
 */
export function backoffDelayMs(
  attempt,
  { baseDelayMs = MAIN_RETRY_BASE_DELAY_MS, maxDelayMs = MAIN_RETRY_MAX_DELAY_MS } = {},
) {
  const n = Math.max(1, Math.floor(Number(attempt) || 1));
  return Math.min(maxDelayMs, Math.max(0, baseDelayMs) * 2 ** (n - 1));
}

/** Synchronous sleep for script loops that spawn blocking children. */
export function sleepSync(ms) {
  if (ms <= 0) return;
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}
