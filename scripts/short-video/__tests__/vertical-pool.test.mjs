import { describe, it, expect } from "vitest";
import {
  DEFAULT_POOL_TTL_DAYS,
  POOL_STATUS,
  emptyPool,
  entryId,
  isFresh,
  loadPool,
  markStale,
  parsePool,
  rankEntries,
  savePool,
  selectReusable,
  upsertEntry,
} from "../lib/vertical-pool.mjs";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const now = new Date("2026-12-03T12:00:00Z");

function entry(overrides = {}) {
  const base = {
    id: entryId("agibot", "vid1"),
    entity_id: "agibot",
    source_id: "youtube:@AGIBOTofficial",
    video_id: "vid1",
    source_url: "https://www.youtube.com/watch?v=vid1",
    title: "AgiBot factory line demo",
    published_at: "2026-12-01",
    duration_s: 20,
    clip_start_s: 0,
    clip_end_s: 8,
    files: {
      clip: "assets/vertical/agibot/vid1/clip.mp4",
      frames: ["assets/vertical/agibot/vid1/frame-01.jpg"],
    },
    width: 720,
    height: 1280,
    native_vertical: true,
    native_confidence: 0.9,
    content_type: "demo",
    on_screen_language: "unknown",
    text_risk: "unknown",
    topic_keywords: ["factory", "robot"],
    rights: "editorial_credit",
    credit: "AgiBot official YouTube",
    sha256: "a".repeat(64),
    harvested_at: "2026-12-02T00:00:00Z",
    status: POOL_STATUS.ACTIVE,
  };
  return { ...base, ...overrides };
}

describe("vertical pool schema", () => {
  it("creates an empty pool with version 1", () => {
    expect(emptyPool()).toEqual({ version: 1, updated_at: null, entries: [] });
  });

  it("accepts a valid entry and rejects a mismatched id", () => {
    expect(parsePool({ version: 1, entries: [entry()] }).entries).toHaveLength(1);
    expect(() => parsePool({ version: 1, entries: [entry({ id: "agibot:other" })] })).toThrow(
      /does not match/,
    );
  });

  it("rejects duplicate entry ids", () => {
    expect(() => parsePool({ version: 1, entries: [entry(), entry()] })).toThrow(/duplicate/);
  });

  it("rejects unknown text audit enum values", () => {
    expect(() => parsePool({ version: 1, entries: [entry({ on_screen_language: "fr" })] })).toThrow(
      /on_screen_language/,
    );
    expect(() => parsePool({ version: 1, entries: [entry({ text_risk: "severe" })] })).toThrow(
      /text_risk/,
    );
    expect(() =>
      parsePool({ version: 1, entries: [entry({ text_policy_action: "block" })] }),
    ).toThrow(/text_policy_action/);
  });

  it("rejects a non-portrait entry without explicit native=false", () => {
    expect(() =>
      parsePool({
        version: 1,
        entries: [entry({ width: 1280, height: 720, native_vertical: false })],
      }),
    ).not.toThrow();
    expect(() =>
      parsePool({ version: 1, entries: [entry({ native_vertical: undefined })] }),
    ).toThrow(/native_vertical/);
  });

  it("writes and reads back an atomic manifest", () => {
    const dir = mkdtempSync(join(tmpdir(), "vertical-pool-"));
    try {
      const path = join(dir, "pool.json");
      const pool = emptyPool();
      upsertEntry(pool, entry());
      savePool(pool, path, { now: () => now });
      const loaded = loadPool(path);
      expect(loaded.updated_at).toBe(now.toISOString());
      expect(loaded.entries).toHaveLength(1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("freshness and reuse", () => {
  it("treats an entry older than the TTL as stale", () => {
    expect(isFresh(entry(), { now: now.getTime() })).toBe(true);
    const old = entry({ harvested_at: "2026-11-01T00:00:00Z" });
    expect(isFresh(old, { now: now.getTime(), ttlDays: DEFAULT_POOL_TTL_DAYS })).toBe(false);
    const pool = { version: 1, entries: [old] };
    expect(markStale(pool, { now: now.getTime() })).toBe(1);
    expect(pool.entries[0].status).toBe(POOL_STATUS.STALE);
  });

  it("only returns fresh active entries for the same entity", () => {
    const entries = [
      entry({ id: entryId("agibot", "vid1"), harvested_at: "2026-12-02T00:00:00Z" }),
      entry({ id: entryId("agibot", "vid2"), video_id: "vid2", status: POOL_STATUS.STALE }),
      entry({ id: entryId("huawei", "vid3"), entity_id: "huawei", video_id: "vid3" }),
    ];
    const hits = selectReusable(entries, {
      entityId: "agibot",
      need: "factory",
      now: now.getTime(),
    });
    expect(hits.map((hit) => hit.video_id)).toEqual(["vid1"]);
  });

  it("does not reuse an entry whose clip is missing from disk", () => {
    const entries = [entry()];
    expect(
      selectReusable(entries, { entityId: "agibot", need: "factory", now: now.getTime() }),
    ).toHaveLength(1);
    expect(
      selectReusable(entries, {
        entityId: "agibot",
        need: "factory",
        now: now.getTime(),
        isAvailable: () => false,
      }),
    ).toHaveLength(0);
  });

  it("ranks need overlap above recency and native confidence", () => {
    const entries = [
      entry({
        id: entryId("agibot", "a"),
        video_id: "a",
        title: "Robot lineup",
        native_confidence: 0.9,
      }),
      entry({
        id: entryId("agibot", "b"),
        video_id: "b",
        title: "Factory line robot demo",
        native_confidence: 0.6,
      }),
    ];
    const ranked = rankEntries(entries, "factory line");
    expect(ranked[0].video_id).toBe("b");
    expect(ranked[0].relevance).toBeGreaterThan(0);
  });
});
