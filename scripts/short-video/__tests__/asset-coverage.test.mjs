/**
 * Library-level catalog coverage (#1696 Phase 3).
 *
 * The per-pack vertical gate (`vertical-harvest --coverage <slug>`) answers
 * "can this pack ship?"; this report answers "what does the library hold?".
 */
import { describe, it, expect } from "vitest";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runCli } from "../asset-gaps.mjs";
import { formatCoverage, groupOf, summarizeCatalog } from "../lib/asset-coverage.mjs";
import { orientationOf } from "../lib/media-shape.mjs";

const entry = (patch = {}) => ({
  file: "assets/company/agibot/clip-a.mp4",
  description: "AgiBot demo",
  ...patch,
});

const fixture = [
  entry({
    orientation: "vertical",
    vertical_native: true,
    on_screen_language: "zh",
    width: 1080,
    height: 1920,
  }),
  entry({
    file: "assets/company/agibot/wide.mp4",
    orientation: "horizontal",
    on_screen_language: "en",
    width: 1920,
    height: 1080,
  }),
  entry({
    file: "assets/vertical/agibot/clip-b.mp4",
    orientation: "vertical",
    vertical_native: true,
    on_screen_language: "none",
    width: 1080,
    height: 1920,
  }),
  entry({
    file: "content/unitree/robot.jpg",
    vertical_native: false,
    on_screen_language: "en",
    width: 1080,
    height: 1080,
  }),
  entry({ file: "content/unitree/legacy.jpg", width: 1920, height: 1080 }),
  entry({ file: "assets/logos/agibot.png", width: 512, height: 512 }),
];

describe("catalog coverage", () => {
  it("derives orientation from the declared field, else from dimensions", () => {
    expect(orientationOf({ orientation: "vertical", width: 1920, height: 1080 })).toBe("vertical");
    expect(orientationOf({ width: 1080, height: 1920 })).toBe("vertical");
    expect(orientationOf({ width: 1920, height: 1080 })).toBe("horizontal");
    expect(orientationOf({ width: 1080, height: 1080 })).toBe("square");
    expect(orientationOf({ width: 0, height: 1080 })).toBe("unknown");
  });

  it("folds the company and vertical pools into one company group", () => {
    expect(groupOf("assets/company/agibot/a.mp4")).toEqual({
      id: "company:agibot",
      kind: "company",
    });
    expect(groupOf("assets/vertical/agibot/a.mp4")).toEqual({
      id: "company:agibot",
      kind: "company",
    });
    expect(groupOf("content/unitree/a.jpg")).toEqual({ id: "content:unitree", kind: "content" });
    expect(groupOf("assets/logos/a.png")).toEqual({ id: "assets:logos", kind: "assets" });
  });

  it("counts native vertical, Chinese text and horizontal-only groups", () => {
    const summary = summarizeCatalog(fixture);
    expect(summary.total).toBe(6);
    expect(summary.orientation).toEqual({ vertical: 2, horizontal: 2, square: 2, unknown: 0 });
    expect(summary.nativeVertical).toBe(2);
    expect(summary.chineseText).toBe(1);

    const agibot = summary.groups.find((group) => group.id === "company:agibot");
    expect(agibot.total).toBe(3);
    expect(agibot.nativeVertical).toBe(2);
    expect(agibot.chineseText).toBe(1);
    expect(agibot.horizontalOnly).toBe(false);

    expect(summary.groups.find((group) => group.id === "assets:logos").horizontalOnly).toBe(false);
  });

  it("reports a company with only horizontal assets", () => {
    const summary = summarizeCatalog([
      entry({
        file: "assets/company/nio/a.mp4",
        orientation: "horizontal",
        width: 1920,
        height: 1080,
      }),
    ]);
    expect(summary.horizontalOnlyGroups).toEqual(["company:nio"]);
  });

  it("lists entries missing declaration fields as backfill backlog", () => {
    const summary = summarizeCatalog(fixture);
    expect(summary.backlog.map((row) => row.file)).toEqual([
      "assets/company/agibot/wide.mp4",
      "content/unitree/robot.jpg",
      "content/unitree/legacy.jpg",
      "assets/logos/agibot.png",
    ]);
    expect(summary.fieldCoverage.orientation).toBe(3);
    expect(summary.fieldCoverage.on_screen_language).toBe(4);
    expect(summary.fieldCoverage.vertical_native).toBe(3);
  });

  it("formats a human report with companies before content packs", () => {
    const lines = formatCoverage(summarizeCatalog(fixture)).join("\n");
    expect(lines).toContain("Asset coverage — 6 entries");
    expect(lines).toContain("native vertical 2");
    expect(lines.indexOf("Companies")).toBeLessThan(lines.indexOf("Content packs"));
    expect(lines).toContain("Backfill backlog: 4 entries");
  });

  it("treats null and out-of-vocabulary declarations as missing", () => {
    const summary = summarizeCatalog([
      entry({ orientation: null, on_screen_language: null, vertical_native: null }),
      entry({
        file: "assets/company/agibot/wide.mp4",
        orientation: "portrait",
        on_screen_language: "fr",
        vertical_native: "yes",
      }),
    ]);
    expect(summary.fieldCoverage).toEqual({
      orientation: 0,
      on_screen_language: 0,
      vertical_native: 0,
    });
    expect(summary.backlog).toHaveLength(2);
  });

  it("runs through asset-gaps.mjs --coverage", async () => {
    const root = mkdtempSync(join(tmpdir(), "asset-coverage-"));
    const dir = join(root, "scripts", "short-video", "assets");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, "catalog.yml"),
      [
        "---",
        "- file: assets/company/nio/clip.mp4",
        "  orientation: horizontal",
        "  on_screen_language: zh",
        "  width: 1920",
        "  height: 1080",
        "- file: assets/vertical/nio/clip.mp4",
        "  orientation: vertical",
        "  vertical_native: true",
        "  on_screen_language: none",
        "  width: 1080",
        "  height: 1920",
      ].join("\n"),
      "utf8",
    );

    const lines = [];
    const errors = [];
    const code = await runCli(["--coverage", "--json"], {
      repoRoot: root,
      stdout: (line) => lines.push(line),
      stderr: (line) => errors.push(line),
    });
    expect(code).toBe(0);
    expect(errors).toEqual([]);
    const parsed = JSON.parse(lines.join("\n"));
    expect(parsed.total).toBe(2);
    expect(parsed.groups[0]).toMatchObject({ id: "company:nio", total: 2, chineseText: 1 });
  });
});
