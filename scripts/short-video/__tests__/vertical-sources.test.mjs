import { describe, it, expect } from "vitest";
import {
  listEntities,
  loadRegistry,
  normalizeKey,
  parseRegistry,
  rankSources,
  resolveEntity,
  summarizeCoverage,
} from "../lib/vertical-sources.mjs";
import { runCli } from "../vertical-sources.mjs";

const registry = loadRegistry();

describe("vertical-sources registry", () => {
  it("loads the seed registry with 30 unique entities", () => {
    expect(registry.entities).toHaveLength(30);
    expect(new Set(registry.entities.map((entity) => entity.id)).size).toBe(30);
  });

  it("has at least ten entities with a source and seven vertical-ready", () => {
    const items = listEntities(registry);
    expect(items.filter((item) => item.source_count > 0).length).toBeGreaterThanOrEqual(10);
    expect(items.filter((item) => item.coverage.vertical_ready).length).toBeGreaterThanOrEqual(7);
  });

  it("keeps every ready source verified and above the 50% native floor", () => {
    const ready = registry.entities.flatMap((entity) =>
      entity.sources
        .filter((source) => source.status === "verified" && (source.native_ratio ?? 0) >= 0.5)
        .map((source) => ({ entity, source })),
    );
    expect(ready.length).toBeGreaterThanOrEqual(7);
    for (const { source } of ready) {
      expect(source.priority).toMatch(/^P[01]$/);
      expect(source.native_count).toBeGreaterThan(0);
      expect(source.sample_size).toBeGreaterThanOrEqual(source.native_count);
    }
  });

  it("keeps native ratios and sample counts consistent", () => {
    for (const entity of registry.entities) {
      for (const source of entity.sources) {
        if (typeof source.native_ratio !== "number") continue;
        expect(source.native_ratio).toBeGreaterThanOrEqual(0);
        expect(source.native_ratio).toBeLessThanOrEqual(1);
        expect(source.sample_size).toBeGreaterThan(0);
        expect(source.native_count).toBeLessThanOrEqual(source.sample_size);
        expect(source.native_ratio).toBeCloseTo(source.native_count / source.sample_size, 2);
      }
    }
  });

  it("rejects duplicate ids", () => {
    expect(() =>
      parseRegistry({
        entities: [
          { id: "x", name: "X", aliases: [], sources: [] },
          { id: "x", name: "X2", aliases: [], sources: [] },
        ],
      }),
    ).toThrow(/duplicate/);
  });

  it("rejects a duplicate source url within one entity", () => {
    expect(() =>
      parseRegistry({
        entities: [
          {
            id: "x",
            name: "X",
            sources: [
              {
                platform: "bilibili",
                url: "https://space.bilibili.com/1",
                priority: "P2",
                status: "verified_channel",
              },
              {
                platform: "xiaohongshu",
                url: "https://space.bilibili.com/1",
                priority: "P2",
                status: "verified_channel",
              },
            ],
          },
        ],
      }),
    ).toThrow(/duplicate source url/);
  });

  it("rejects an unknown priority", () => {
    expect(() =>
      parseRegistry({
        entities: [
          {
            id: "x",
            name: "X",
            sources: [
              {
                platform: "youtube",
                url: "https://example.com",
                priority: "P9",
                status: "verified",
              },
            ],
          },
        ],
      }),
    ).toThrow(/priority/);
  });

  it("rejects a platform without an adapter", () => {
    expect(() =>
      parseRegistry({
        entities: [
          {
            id: "x",
            name: "X",
            sources: [
              {
                platform: "vimeo",
                url: "https://vimeo.com/example",
                priority: "P1",
                status: "verified",
              },
            ],
          },
        ],
      }),
    ).toThrow(/unknown platform vimeo/);
  });

  it("normalizes a platform URL and fills the handle before dedupe", () => {
    const parsed = parseRegistry({
      entities: [
        {
          id: "x",
          name: "X",
          sources: [
            {
              platform: "bilibili",
              url: "https://space.bilibili.com/630319191/",
              priority: "P1",
              status: "verified",
            },
          ],
        },
      ],
    });
    expect(parsed.entities[0].sources[0]).toMatchObject({
      url: "https://space.bilibili.com/630319191",
      handle: "630319191",
    });
  });

  it("dedupes two spellings of the same platform URL", () => {
    expect(() =>
      parseRegistry({
        entities: [
          {
            id: "x",
            name: "X",
            sources: [
              {
                platform: "bilibili",
                url: "https://space.bilibili.com/630319191/",
                priority: "P1",
                status: "verified",
              },
              {
                platform: "bilibili",
                url: "https://space.bilibili.com/630319191",
                priority: "P2",
                status: "verified",
              },
            ],
          },
        ],
      }),
    ).toThrow(/duplicate source url/);
  });
});

describe("resolveEntity", () => {
  it("matches an English alias exactly", () => {
    const result = resolveEntity(registry, "AgiBot");
    expect(result.matched).toEqual({ id: "agibot", name: "AgiBot" });
    expect(result.match_type).toBe("exact");
    expect(result.coverage.vertical_ready).toBe(true);
  });

  it("matches a Chinese alias exactly", () => {
    expect(resolveEntity(registry, "智元").matched?.id).toBe("agibot");
    expect(resolveEntity(registry, "蔚来").matched?.id).toBe("nio");
  });

  it("normalizes case and spaces", () => {
    expect(normalizeKey("  A G I B O T ")).toBe("agibot");
    expect(resolveEntity(registry, "agibot").matched?.id).toBe("agibot");
  });

  it("returns needs_discovery for an unknown entity", () => {
    const result = resolveEntity(registry, "FooBar");
    expect(result.matched).toBeNull();
    expect(result.sources).toEqual([]);
    expect(result.coverage.needs_discovery).toBe(true);
  });

  it("returns needs_discovery for a known entity without an account", () => {
    const result = resolveEntity(registry, "寒武纪");
    expect(result.matched?.id).toBe("cambricon");
    expect(result.coverage.needs_discovery).toBe(true);
  });

  it("does not call a stale source vertical-ready", () => {
    const coverage = summarizeCoverage([
      { priority: "P1", status: "stale", native_ratio: 0.75, sample_size: 10, native_count: 8 },
    ]);
    expect(coverage.stale_only).toBe(true);
    expect(coverage.vertical_ready).toBe(false);
  });

  it("resolves an entity with both YouTube and Bilibili rows", () => {
    const result = resolveEntity(registry, "DJI");
    expect(result.matched?.id).toBe("dji");
    const platforms = new Set(result.sources.map((source) => source.platform));
    expect(platforms.has("youtube")).toBe(true);
    expect(platforms.has("bilibili")).toBe(true);
    expect(result.coverage.vertical_ready).toBe(true);
    expect(result.coverage.platforms.youtube).toMatchObject({ count: 1, vertical_ready: true });
    expect(result.coverage.platforms.bilibili).toMatchObject({ count: 1, vertical_ready: true });
  });

  it("keeps a candidate platform channel out of ready", () => {
    const result = resolveEntity(registry, "ByteDance");
    expect(result.matched?.id).toBe("bytedance");
    expect(result.coverage.has_source).toBe(true);
    expect(result.coverage.vertical_ready).toBe(false);
  });

  it("does not call a low-native source vertical-ready", () => {
    const result = resolveEntity(registry, "Unitree");
    expect(result.coverage.has_source).toBe(true);
    expect(result.coverage.vertical_ready).toBe(false);
  });
});

describe("ranking and coverage fixtures", () => {
  it("sorts P0 before P1 before P2 and verified before stale", () => {
    const ranked = rankSources([
      { priority: "P2", status: "verified_channel", native_ratio: null },
      { priority: "P0", status: "stale", native_ratio: 0.9 },
      { priority: "P0", status: "verified", native_ratio: 0.6 },
      { priority: "P1", status: "verified", native_ratio: 0.8 },
    ]);
    expect(ranked.map((source) => `${source.priority}:${source.status}`)).toEqual([
      "P0:verified",
      "P0:stale",
      "P1:verified",
      "P2:verified_channel",
    ]);
  });

  it("does not call a shallow sample vertical-ready", () => {
    const shallow = summarizeCoverage([
      { priority: "P1", status: "verified", native_ratio: 0.8, sample_size: 3 },
    ]);
    expect(shallow.vertical_ready).toBe(false);
    const unsampled = summarizeCoverage([
      { priority: "P1", status: "verified", native_ratio: 0.8 },
    ]);
    expect(unsampled.vertical_ready).toBe(false);
    const deepEnough = summarizeCoverage([
      { priority: "P1", status: "verified", native_ratio: 0.8, sample_size: 10 },
    ]);
    expect(deepEnough.vertical_ready).toBe(true);
  });

  it("marks an all-horizontal set as horizontal_only", () => {
    const coverage = summarizeCoverage([
      { priority: "P3", status: "verified", native_ratio: 0, native: "no" },
    ]);
    expect(coverage.horizontal_only).toBe(true);
    expect(coverage.vertical_ready).toBe(false);
  });
});

describe("CLI", () => {
  it("prints a readable answer for an entity", async () => {
    const lines = [];
    const code = await runCli(["--entity", "AgiBot"], { stdout: (line) => lines.push(line) });
    expect(code).toBe(0);
    expect(lines.join("\n")).toContain("AgiBot (agibot)");
    expect(lines.join("\n")).toContain("vertical_ready=true");
    expect(lines.join("\n")).toContain("17/28 shorts");
  });

  it("prints a Bilibili row for an entity with a domestic source", async () => {
    const lines = [];
    const code = await runCli(["--entity", "DJI"], { stdout: (line) => lines.push(line) });
    expect(code).toBe(0);
    expect(lines.join("\n")).toContain("bilibili");
    expect(lines.join("\n")).toContain("DJI大疆创新");
    expect(lines.join("\n")).toContain("6/10 recent_uploads");
  });

  it("prints needs_discovery instead of failing", async () => {
    const lines = [];
    const code = await runCli(["--entity", "FooBar"], { stdout: (line) => lines.push(line) });
    expect(code).toBe(0);
    expect(lines.join("\n")).toContain("needs_discovery: true");
  });

  it("rejects a missing entity flag with exit 2", async () => {
    const code = await runCli([], { stdout: () => {} });
    expect(code).toBe(2);
  });

  it("prints platform adapters with access and rate limit", async () => {
    const lines = [];
    const code = await runCli(["--platforms"], { stdout: (line) => lines.push(line) });
    expect(code).toBe(0);
    const text = lines.join("\n");
    expect(text).toContain("bilibili · end_to_end · access ok");
    expect(text).toContain("tiktok · manual_assisted · access login_required");
    expect(text).toContain("xiaohongshu · manual_assisted · access rate_limited");
    expect(text).toContain("20/h");
  });
});
