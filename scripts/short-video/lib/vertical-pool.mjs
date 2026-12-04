/**
 * vertical-pool.mjs — durable manifest for harvested native-vertical clips
 * (#1696 Phase 2C).
 *
 * The pool is metadata, not a download cache: clips and frames live beside it
 * under `assets/vertical/<entity>/<video_id>/` and are regenerable. A missing
 * binary must never make the manifest unreadable — `status` and `harvested_at`
 * decide whether the entry is still usable, and the harvester re-fetches stale
 * entries instead of trusting a path.
 *
 * Entry ids are `<entity_id>:<video_id>` so a re-harvest replaces its own row
 * rather than appending a duplicate. Ranking is need-aware: a clip is only
 * "reusable" when its entity matches and its text overlaps the scene need;
 * a stale or rejected row is never returned as a hit.
 */
import { createHash } from "node:crypto";
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { ON_SCREEN_LANGUAGES, TEXT_ACTIONS, TEXT_RISKS } from "./vertical-text-audit.mjs";

const POOL_VERSION = 1;
export const DEFAULT_POOL_TTL_DAYS = 14;

export const POOL_STATUS = Object.freeze({
  ACTIVE: "active",
  STALE: "stale",
  REJECTED: "rejected",
});

const STATUS_VALUES = new Set(Object.values(POOL_STATUS));
const ON_SCREEN_LANGUAGE_VALUES = new Set(ON_SCREEN_LANGUAGES);
const TEXT_RISK_VALUES = new Set(TEXT_RISKS);
const TEXT_ACTION_VALUES = new Set(TEXT_ACTIONS);

function fail(message) {
  throw new Error(`vertical pool: ${message}`);
}

function isPositiveInteger(value) {
  return Number.isInteger(value) && value > 0;
}

function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

export function entryId(entityId, videoId) {
  return `${entityId}:${videoId}`;
}

export function emptyPool() {
  return { version: POOL_VERSION, updated_at: null, entries: [] };
}

/**
 * Validate one manifest entry. Unknown extra fields are kept (the report and
 * catalog writer read `content_type`, `on_screen_language`, `text_risk`), but
 * the fields the pool ranks on are required so a hand-edited pool cannot
 * silently produce an unusable hit.
 */
function parseEntry(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) fail("entry must be an object");
  const requiredStrings = [
    "id",
    "entity_id",
    "source_id",
    "video_id",
    "source_url",
    "title",
    "rights",
    "credit",
    "harvested_at",
  ];
  for (const key of requiredStrings) {
    if (typeof raw[key] !== "string" || raw[key].trim() === "") {
      fail(`entry ${raw.id ?? "<unknown>"} is missing ${key}`);
    }
  }
  if (raw.id !== entryId(raw.entity_id, raw.video_id)) {
    fail(`entry id ${raw.id} does not match ${raw.entity_id}:${raw.video_id}`);
  }
  if (!isPositiveInteger(raw.width) || !isPositiveInteger(raw.height)) {
    fail(`entry ${raw.id} needs positive integer width/height`);
  }
  if (typeof raw.native_vertical !== "boolean") {
    fail(`entry ${raw.id} needs a boolean native_vertical`);
  }
  if (!isFiniteNumber(raw.duration_s) || raw.duration_s <= 0) {
    fail(`entry ${raw.id} needs a positive duration_s`);
  }
  if (!isFiniteNumber(raw.clip_start_s) || raw.clip_start_s < 0) {
    fail(`entry ${raw.id} needs a non-negative clip_start_s`);
  }
  if (!isFiniteNumber(raw.clip_end_s) || raw.clip_end_s <= raw.clip_start_s) {
    fail(`entry ${raw.id} needs clip_end_s > clip_start_s`);
  }
  if (!raw.files || typeof raw.files.clip !== "string" || raw.files.clip.trim() === "") {
    fail(`entry ${raw.id} needs files.clip`);
  }
  if (!Array.isArray(raw.files.frames) || raw.files.frames.length === 0) {
    fail(`entry ${raw.id} needs at least one frame in files.frames`);
  }
  if (!STATUS_VALUES.has(raw.status)) {
    fail(`entry ${raw.id} has unknown status ${raw.status}`);
  }
  if (raw.sha256 != null && !/^[a-f0-9]{64}$/.test(String(raw.sha256))) {
    fail(`entry ${raw.id} has an invalid sha256`);
  }
  if (raw.on_screen_language != null && !ON_SCREEN_LANGUAGE_VALUES.has(raw.on_screen_language)) {
    fail(`entry ${raw.id} has unknown on_screen_language ${raw.on_screen_language}`);
  }
  if (raw.text_risk != null && !TEXT_RISK_VALUES.has(raw.text_risk)) {
    fail(`entry ${raw.id} has unknown text_risk ${raw.text_risk}`);
  }
  if (raw.text_policy_action != null && !TEXT_ACTION_VALUES.has(raw.text_policy_action)) {
    fail(`entry ${raw.id} has unknown text_policy_action ${raw.text_policy_action}`);
  }
  if (
    raw.text_risk_reasons != null &&
    (!Array.isArray(raw.text_risk_reasons) ||
      raw.text_risk_reasons.some((reason) => typeof reason !== "string"))
  ) {
    fail(`entry ${raw.id} has invalid text_risk_reasons`);
  }
  if (raw.author != null && (typeof raw.author !== "string" || raw.author.trim() === "")) {
    fail(`entry ${raw.id} has an invalid author`);
  }
  if (raw.source_language != null && !ON_SCREEN_LANGUAGE_VALUES.has(raw.source_language)) {
    fail(`entry ${raw.id} has unknown source_language ${raw.source_language}`);
  }
  if (raw.platform_metadata != null) {
    const meta = raw.platform_metadata;
    if (!meta || typeof meta !== "object" || Array.isArray(meta)) {
      fail(`entry ${raw.id} has invalid platform_metadata`);
    }
    if (typeof meta.platform !== "string" || meta.platform !== raw.platform) {
      fail(`entry ${raw.id} platform_metadata.platform must match entry platform`);
    }
    if (meta.title != null && typeof meta.title !== "string") {
      fail(`entry ${raw.id} has invalid platform_metadata.title`);
    }
    if (meta.author != null && typeof meta.author !== "string") {
      fail(`entry ${raw.id} has invalid platform_metadata.author`);
    }
    if (meta.duration_s != null && (!isFiniteNumber(meta.duration_s) || meta.duration_s <= 0)) {
      fail(`entry ${raw.id} has invalid platform_metadata.duration_s`);
    }
    for (const key of ["width", "height"]) {
      if (meta[key] != null && !isPositiveInteger(meta[key])) {
        fail(`entry ${raw.id} has invalid platform_metadata.${key}`);
      }
    }
  }
  return raw;
}

export function parsePool(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) fail("expected an object");
  if (raw.version !== POOL_VERSION) fail(`unsupported version ${raw.version}`);
  if (!Array.isArray(raw.entries)) fail("expected an entries array");
  if (raw.updated_at != null && Number.isNaN(Date.parse(raw.updated_at))) {
    fail("updated_at is not an ISO date");
  }
  const ids = new Set();
  for (const entry of raw.entries) {
    parseEntry(entry);
    if (ids.has(entry.id)) fail(`duplicate entry ${entry.id}`);
    ids.add(entry.id);
  }
  return raw;
}

export function loadPool(path) {
  return parsePool(JSON.parse(readFileSync(path, "utf8")));
}

/** Atomic write: a crash leaves the previous manifest, never a half-written one. */
export function savePool(pool, path, { now = () => new Date() } = {}) {
  parsePool(pool);
  const next = { ...pool, updated_at: now().toISOString() };
  const tmp = `${path}.tmp-${process.pid}-${Date.now()}`;
  writeFileSync(tmp, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  renameSync(tmp, path);
  pool.updated_at = next.updated_at;
  return next;
}

export function isFresh(entry, { now = Date.now(), ttlDays = DEFAULT_POOL_TTL_DAYS } = {}) {
  const harvested = Date.parse(entry.harvested_at);
  if (Number.isNaN(harvested)) return false;
  return now - harvested <= ttlDays * 24 * 60 * 60 * 1000;
}

/** Stale is a view state, not a destructive rewrite: the caller decides to refresh. */
export function markStale(pool, { now = Date.now(), ttlDays = DEFAULT_POOL_TTL_DAYS } = {}) {
  let changed = 0;
  for (const entry of pool.entries) {
    if (entry.status === POOL_STATUS.ACTIVE && !isFresh(entry, { now, ttlDays })) {
      entry.status = POOL_STATUS.STALE;
      changed += 1;
    }
  }
  return changed;
}

const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "at",
  "by",
  "for",
  "from",
  "in",
  "of",
  "on",
  "or",
  "the",
  "to",
  "with",
]);

export function tokenize(text) {
  return String(text ?? "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
}

/**
 * Need overlap uses the same token set for title and keywords. Longer tokens
 * weigh more because a two-letter match ("ai") is not evidence of relevance.
 */
function relevanceScore(entry, need) {
  const wanted = new Set(tokenize(need));
  if (wanted.size === 0) return 0;
  const haystack = new Set([
    ...tokenize(entry.title),
    ...(entry.topic_keywords ?? []).flatMap(tokenize),
  ]);
  let score = 0;
  for (const token of wanted) {
    if (!haystack.has(token)) continue;
    score += Math.min(token.length, 12);
  }
  return score;
}

export function rankEntries(entries, need = "") {
  return [...entries]
    .map((entry) => ({ entry, relevance: relevanceScore(entry, need) }))
    .sort((a, b) => {
      const relevance = b.relevance - a.relevance;
      if (relevance !== 0) return relevance;
      const confidence = (b.entry.native_confidence ?? 0) - (a.entry.native_confidence ?? 0);
      if (confidence !== 0) return confidence;
      const harvested = Date.parse(b.entry.harvested_at) - Date.parse(a.entry.harvested_at);
      if (harvested !== 0) return harvested;
      return String(a.entry.id).localeCompare(String(b.entry.id));
    })
    .map(({ entry, relevance }) => ({ ...entry, relevance }));
}

/**
 * Reusable hits are fresh, active, same entity. Entries with zero relevance
 * are still returned when the pool has nothing better — a generic clip of the
 * named company is more useful than no clip, and the caller sees `relevance`.
 */
export function selectReusable(
  entries,
  {
    entityId,
    need = "",
    limit = 6,
    now = Date.now(),
    ttlDays = DEFAULT_POOL_TTL_DAYS,
    isAvailable = () => true,
  } = {},
) {
  const candidates = entries.filter(
    (entry) =>
      entry.entity_id === entityId &&
      entry.status === POOL_STATUS.ACTIVE &&
      entry.native_vertical === true &&
      isFresh(entry, { now, ttlDays }) &&
      isAvailable(entry),
  );
  return rankEntries(candidates, need).slice(0, Math.max(0, limit));
}

/** Replace by id, or by the same clip path (a re-downloaded video). */
export function upsertEntry(pool, entry) {
  parseEntry(entry);
  const index = pool.entries.findIndex(
    (candidate) => candidate.id === entry.id || candidate.files.clip === entry.files.clip,
  );
  if (index >= 0) {
    pool.entries[index] = entry;
    return "replaced";
  }
  pool.entries.push(entry);
  return "inserted";
}

export function sha256File(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}
