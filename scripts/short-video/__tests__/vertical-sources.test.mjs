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

  it("has at least ten entities with a source and two vertical-ready", () => {
    const items = listEntities(registry);
    expect(items.filter((item) => item.source_count > 0).length).toBeGreaterThanOrEqual(10);
    expect(items.filter((item) => item.coverage.vertical_ready).length).toBe(2);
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
    const result = resolveEntity(registry, "腾讯");
    expect(result.matched?.id).toBe("tencent");
    expect(result.coverage.needs_discovery).toBe(true);
  });

  it("does not call a stale source vertical-ready", () => {
    const result = resolveEntity(registry, "NIO");
    expect(result.coverage.stale_only).toBe(true);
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
});
