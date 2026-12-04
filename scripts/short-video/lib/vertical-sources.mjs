/**
 * vertical-sources.mjs — entity → vertical-source registry (#1696 Phase 2).
 *
 * The registry is data (`config/vertical-sources.json`), not code: adding a
 * company must not require touching the resolver. The resolver only answers
 * "which accounts does this entity have, and does any of them actually carry
 * native vertical?" — it never searches, downloads or trusts a candidate.
 *
 * Priority is about source fitness, not about the story:
 *   P0 official vertical mainstay (sample >= 20, native ratio >= 85%)
 *   P1 official vertical usable (ratio >= 50%, including shallow/stale accounts)
 *   P2 official channel, ratio not sampled · P3 official horizontal
 *   P4 licensed media/creator/UGC
 */
import { readFileSync } from "node:fs";
import { loadPlatformConfig, normalizeSource } from "./vertical-platforms.mjs";

export const DEFAULT_REGISTRY_URL = new URL("../config/vertical-sources.json", import.meta.url);

const PRIORITY_RANK = { P0: 0, P1: 1, P2: 2, P3: 3, P4: 4 };
const STATUS_RANK = {
  verified: 0,
  verified_channel: 1,
  stale: 2,
  candidate: 3,
};
const PRIORITY_VALUES = new Set(Object.keys(PRIORITY_RANK));
const STATUS_VALUES = new Set(Object.keys(STATUS_RANK));

/** NFKC + lowercase + strip separators; CJK stays intact. */
export function normalizeKey(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s\-_·.,，。()（）/\\]+/g, "");
}

/** A short alias such as "AI" would match half the registry; require substance. */
function isMatchableAlias(normalized) {
  const cjk = /[\u4e00-\u9fff]/.test(normalized);
  return normalized.length >= (cjk ? 2 : 3);
}

export function parseRegistry(raw, { platformConfig = loadPlatformConfig() } = {}) {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.entities)) {
    throw new Error("vertical-sources registry: expected an object with an entities array");
  }
  const ids = new Set();
  for (const entity of raw.entities) {
    if (!entity?.id || !entity?.name) {
      throw new Error("vertical-sources registry: every entity needs id and name");
    }
    if (ids.has(entity.id)) {
      throw new Error(`vertical-sources registry: duplicate entity id ${entity.id}`);
    }
    ids.add(entity.id);
    if (!Array.isArray(entity.aliases)) entity.aliases = [];
    if (!Array.isArray(entity.sources)) entity.sources = [];
    const sourceUrls = new Set();
    for (const source of entity.sources) {
      if (!source?.platform || !source?.url) {
        throw new Error(
          `vertical-sources registry: ${entity.id} has a source without platform/url`,
        );
      }
      if (!platformConfig.platforms[source.platform]) {
        throw new Error(
          `vertical-sources registry: ${entity.id} has unknown platform ${source.platform}`,
        );
      }
      // Normalize before the duplicate check: a trailing slash or a mobile host
      // must not let the same account in twice (#1711 2C-6).
      const normalized = normalizeSource(
        source.platform,
        { url: source.url, handle: source.handle },
        platformConfig,
      );
      source.url = normalized.url;
      if (!source.handle && normalized.handle) source.handle = normalized.handle;
      if (sourceUrls.has(normalized.url)) {
        throw new Error(
          `vertical-sources registry: ${entity.id} has duplicate source url ${normalized.url}`,
        );
      }
      sourceUrls.add(normalized.url);
      if (!PRIORITY_VALUES.has(source.priority)) {
        throw new Error(
          `vertical-sources registry: ${entity.id} has unknown priority ${source.priority}`,
        );
      }
      if (!STATUS_VALUES.has(source.status)) {
        throw new Error(
          `vertical-sources registry: ${entity.id} has unknown status ${source.status}`,
        );
      }
    }
  }
  return raw;
}

export function loadRegistry(url = DEFAULT_REGISTRY_URL) {
  return parseRegistry(JSON.parse(readFileSync(url, "utf8")));
}

export function rankSources(sources) {
  return [...sources].sort(
    (a, b) =>
      (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9) ||
      (STATUS_RANK[a.status] ?? 9) - (STATUS_RANK[b.status] ?? 9) ||
      (b.native_ratio ?? -1) - (a.native_ratio ?? -1),
  );
}

function isVerticalReadySource(source) {
  return (
    source.status !== "stale" &&
    (source.priority === "P0" || source.priority === "P1") &&
    source.status === "verified" &&
    (source.native_ratio ?? 0) >= 0.5 &&
    typeof source.sample_size === "number" &&
    source.sample_size >= 5
  );
}

/** Coverage is deliberately conservative: a stale or low-native source is not "ready". */
export function summarizeCoverage(sources) {
  const live = sources.filter((source) => source.status !== "stale");
  const verticalReady = live.some(isVerticalReadySource);
  const horizontalOnly =
    sources.length > 0 &&
    sources.every((source) => source.priority === "P3" || source.native === "no");
  const staleOnly = sources.length > 0 && live.length === 0;
  const platforms = {};
  for (const source of sources) {
    const bucket = (platforms[source.platform] ??= {
      count: 0,
      best_priority: null,
      vertical_ready: false,
      stale: false,
    });
    bucket.count += 1;
    if (
      bucket.best_priority == null ||
      (PRIORITY_RANK[source.priority] ?? 9) < (PRIORITY_RANK[bucket.best_priority] ?? 9)
    ) {
      bucket.best_priority = source.priority;
    }
    if (isVerticalReadySource(source)) bucket.vertical_ready = true;
    if (source.status === "stale") bucket.stale = true;
  }
  return {
    has_source: sources.length > 0,
    vertical_ready: verticalReady,
    horizontal_only: horizontalOnly,
    stale_only: staleOnly,
    needs_discovery: sources.length === 0,
    highest_priority: sources.length ? rankSources(sources)[0].priority : null,
    platforms,
  };
}

export function resolveEntity(registry, query) {
  const key = normalizeKey(query);
  const entities = registry.entities;
  let matched = null;
  let matchType = "none";

  if (key) {
    for (const entity of entities) {
      const names = [entity.name, ...entity.aliases].map(normalizeKey);
      if (names.includes(key)) {
        matched = entity;
        matchType = "exact";
        break;
      }
    }
    if (!matched) {
      for (const entity of entities) {
        const names = [entity.name, ...entity.aliases].map(normalizeKey).filter(isMatchableAlias);
        if (names.some((name) => name.includes(key) || key.includes(name))) {
          matched = entity;
          matchType = "partial";
          break;
        }
      }
    }
  }

  const sources = matched ? rankSources(matched.sources) : [];
  return {
    query: String(query ?? ""),
    matched: matched ? { id: matched.id, name: matched.name } : null,
    match_type: matchType,
    sources,
    coverage: summarizeCoverage(sources),
  };
}

export function listEntities(registry) {
  return registry.entities.map((entity) => {
    const sources = rankSources(entity.sources);
    return {
      id: entity.id,
      name: entity.name,
      source_count: sources.length,
      coverage: summarizeCoverage(sources),
      top: sources[0] ?? null,
    };
  });
}
