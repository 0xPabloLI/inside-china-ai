/**
 * feed-archive.mjs — per-source incremental archive for fixed public feeds (#1682).
 *
 * WeChat2RSS feeds expose only the latest 20 items and are not paginated, so a
 * trend run that skips a day loses every article that rolled out of that
 * window. This module keeps a gitignored, per-source JSON archive next to the
 * trend output. Each trend run merges the live feed into the archive (URL is
 * the identity) and returns the union inside the source's freshness window, so
 * an article seen once stays visible after it drops out of the feed.
 *
 * Failure semantics are deliberately fail-open: a missing or corrupt archive
 * degrades that run to the feed's own items, is reported as
 * `archive:missing` / `archive:corrupt`, and is rebuilt on the next successful
 * fetch. A write failure is reported as `archive:write-error` and also leaves
 * the run on the merged in-memory list. The archive never blocks trend
 * discovery.
 *
 * Scope is incremental only — never a historical backfill. Items older than
 * the source's freshness window are pruned; the archive cannot recover
 * articles that were never fetched.
 *
 * `snippet` is stored alongside the URL/title/publishedAt identity fields even
 * though the issue names only those three: filterChinaAI reads body signals,
 * and title-only replay kept 3/20 real 量子位 items versus 15/20 with the
 * bounded snippet (measured 2026-12-02). Without it the replay would be
 * invisible to the very filter the archive is meant to feed.
 */

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export const FEED_ARCHIVE_VERSION = 1;
export const FEED_ARCHIVE_DIRNAME = "feed-archive";
const DEFAULT_ARCHIVE_WINDOW_DAYS = 14;
const DEFAULT_MAX_ARCHIVE_ITEMS = 400;
const ARCHIVE_SNIPPET_CHARS = 1000;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Only the fixed public WeChat feeds have the 20-item window this solves. */
export function isArchivableFeedSource(source) {
  return source?.tracking?.provider === "wechat2rss";
}

/** Feed links may carry a `#rd`-style fragment; the article is the URL without it. */
function normalizeArchiveUrl(url) {
  const raw = typeof url === "string" ? url.trim() : "";
  if (!raw) return "";
  const hashIndex = raw.indexOf("#");
  return hashIndex >= 0 ? raw.slice(0, hashIndex) : raw;
}

/** Keep one source per file and never let a source name escape the directory. */
export function feedArchivePath(archiveDir, sourceName) {
  const safeName = String(sourceName || "").replace(/[^a-z0-9._-]+/gi, "-");
  return join(archiveDir, `${safeName}.json`);
}

function parseTime(value) {
  const ms = Date.parse(typeof value === "string" ? value : "");
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Project an article into the archive's stored shape. Identity requires a URL,
 * a title and a parseable publication date; undated entries could never pass
 * the freshness filter on replay, so they are not archived at all.
 */
function toArchiveItem(article) {
  const url = normalizeArchiveUrl(article?.url);
  const title = typeof article?.title === "string" ? article.title.trim() : "";
  const publishedAt = typeof article?.publishedAt === "string" ? article.publishedAt.trim() : "";
  if (!url || !title || parseTime(publishedAt) === null) return null;
  const snippet = typeof article?.snippet === "string" ? article.snippet.trim() : "";
  return {
    url,
    title,
    publishedAt,
    ...(snippet ? { snippet: snippet.slice(0, ARCHIVE_SNIPPET_CHARS) } : {}),
  };
}

/**
 * Read one source archive. Missing and corrupt are distinct statuses so the
 * run report can say which one happened, but both yield an empty item list —
 * the caller then falls back to the live feed only.
 *
 * @returns {{status: "ok"|"missing"|"corrupt", items: Array<{url: string, title: string, publishedAt: string, snippet?: string}>}}
 */
export function readFeedArchive(filePath) {
  if (!existsSync(filePath)) return { status: "missing", items: [] };
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(filePath, "utf8"));
  } catch {
    return { status: "corrupt", items: [] };
  }
  if (
    !parsed ||
    typeof parsed !== "object" ||
    parsed.version !== FEED_ARCHIVE_VERSION ||
    !Array.isArray(parsed.items)
  ) {
    return { status: "corrupt", items: [] };
  }
  // Individual malformed entries are skipped instead of discarding an
  // otherwise usable archive; a structurally broken envelope is corrupt above.
  return { status: "ok", items: parsed.items.map(toArchiveItem).filter(Boolean) };
}

/**
 * Persist one source archive atomically (same-directory temp + rename), so a
 * crash mid-run cannot leave a half-written JSON that the next run reads as
 * corrupt.
 */
function writeFeedArchive(filePath, { source, items, now = Date.now() } = {}) {
  mkdirSync(dirname(filePath), { recursive: true });
  const payload = {
    version: FEED_ARCHIVE_VERSION,
    source,
    updatedAt: new Date(now).toISOString(),
    items,
  };
  const tmpPath = `${filePath}.tmp-${process.pid}`;
  writeFileSync(tmpPath, JSON.stringify(payload, null, 2) + "\n", "utf8");
  renameSync(tmpPath, filePath);
}

/**
 * Merge existing archive entries with the current feed.
 *
 * - URL identity: a duplicate never overwrites the stored entry, so a later
 *   feed response cannot regress a title or move publishedAt backwards.
 * - No watermark: an unseen item is accepted even when its date is older than
 *   the archive's newest entry (feeds can lag or backfill).
 * - Window pruning: entries outside the source's freshness window are dropped
 *   on every merge, which bounds the file without a separate compaction job.
 *
 * @param {Array} existingItems — items from readFeedArchive().items
 * @param {Array} incomingArticles — live feed articles
 * @param {{now?: number, windowDays?: number, maxItems?: number}} [opts]
 * @returns {{items: Array, added: number}}
 */
export function mergeFeedArchiveItems(existingItems, incomingArticles, opts = {}) {
  const now = Number.isFinite(opts.now) ? opts.now : Date.now();
  const windowDays = Number.isFinite(opts.windowDays)
    ? opts.windowDays
    : DEFAULT_ARCHIVE_WINDOW_DAYS;
  const maxItems = Number.isFinite(opts.maxItems) ? opts.maxItems : DEFAULT_MAX_ARCHIVE_ITEMS;
  const cutoff = now - windowDays * DAY_MS;

  const merged = new Map();
  for (const item of existingItems || []) {
    const normalized = toArchiveItem(item);
    if (!normalized || parseTime(normalized.publishedAt) < cutoff) continue;
    if (!merged.has(normalized.url)) merged.set(normalized.url, normalized);
  }

  let added = 0;
  for (const article of incomingArticles || []) {
    const normalized = toArchiveItem(article);
    if (!normalized || parseTime(normalized.publishedAt) < cutoff) continue;
    if (merged.has(normalized.url)) continue;
    merged.set(normalized.url, normalized);
    added += 1;
  }

  const items = [...merged.values()]
    .sort(
      (a, b) => parseTime(b.publishedAt) - parseTime(a.publishedAt) || a.url.localeCompare(b.url),
    )
    .slice(0, maxItems);
  return { items, added };
}

/**
 * Apply the archive around one source collection.
 *
 * Returns the run-visible article list: live feed objects win for URLs still in
 * the feed (their image/video enrichment is preserved), archive entries fill in
 * the ones that already rolled out of the 20-item window. The archive is only
 * written after a non-empty fetch — a failed fetch must not rewrite state or
 * look like a successful observation.
 *
 * @param {{source: Object, articles: Array, archiveDir: string, now?: number}} args
 * @returns {{articles: Array, report: {source: string, status: string, archived: number, added: number, visible: number, writeError?: string}}}
 */
export function applyFeedArchive({ source, articles, archiveDir, now = Date.now() }) {
  const filePath = feedArchivePath(archiveDir, source?.name);
  const windowDays =
    Number.isFinite(source?.tracking?.freshnessWindowDays) &&
    source.tracking.freshnessWindowDays > 0
      ? source.tracking.freshnessWindowDays
      : DEFAULT_ARCHIVE_WINDOW_DAYS;
  const archive = readFeedArchive(filePath);
  const merged = mergeFeedArchiveItems(archive.status === "ok" ? archive.items : [], articles, {
    now,
    windowDays,
  });

  let writeError;
  if (Array.isArray(articles) && articles.length > 0) {
    try {
      writeFeedArchive(filePath, { source: source?.name, items: merged.items, now });
    } catch (error) {
      // A read-only/offline output directory must not fail the source — the
      // run already has the merged list in memory.
      writeError = error?.message || String(error);
    }
  }

  const liveByUrl = new Map();
  for (const article of articles || []) {
    const url = normalizeArchiveUrl(article?.url);
    if (url && !liveByUrl.has(url)) liveByUrl.set(url, article);
  }

  return {
    articles: merged.items.map((item) => {
      const live = liveByUrl.get(item.url);
      return live ? { ...live } : { ...item, source: source?.name };
    }),
    report: {
      source: source?.name,
      status: archive.status,
      archived: archive.items.length,
      added: merged.added,
      visible: merged.items.length,
      ...(writeError ? { writeError } : {}),
    },
  };
}

/**
 * Fold per-source reports into the `feedArchive` block of trending-topics.json.
 * `warnings` carries the literal `archive:missing` / `archive:corrupt` /
 * `archive:write-error` tokens so a reader can grep the report instead of
 * knowing each source by name.
 */
export function summarizeFeedArchive(reports = []) {
  const list = (reports || []).filter(Boolean);
  if (list.length === 0) return null;
  const warnings = [];
  for (const report of list) {
    if (report.status !== "ok") warnings.push(`archive:${report.status} ${report.source}`);
    if (report.writeError) warnings.push(`archive:write-error ${report.source}`);
  }
  return { sources: list, warnings };
}
