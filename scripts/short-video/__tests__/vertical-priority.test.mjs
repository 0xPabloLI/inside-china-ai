import { describe, it, expect } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  VERTICAL_PRIORITY_ENFORCED_FROM,
  checkVerticalPriority,
  validateVerticalGap,
  verticalPriorityRequired,
} from "../lib/vertical-priority.mjs";

function fixture({ meta, scenes = [], files = [], gap = null }) {
  const root = mkdtempSync(join(tmpdir(), "vertical-priority-"));
  const contentDirAbs = join(root, "content", "demo");
  mkdirSync(join(contentDirAbs, "assets"), { recursive: true });
  for (const name of files) writeFileSync(join(contentDirAbs, "assets", name), "x");
  writeFileSync(join(contentDirAbs, "meta.mjs"), `export const meta = ${JSON.stringify(meta)};\n`);
  writeFileSync(
    join(contentDirAbs, "scene-data.mjs"),
    `export const scenes = ${JSON.stringify(scenes)};\n`,
  );
  if (gap !== null) {
    writeFileSync(join(contentDirAbs, "vertical-gap.json"), JSON.stringify(gap));
  }
  return {
    contentDirAbs,
    cleanup: () => rmSync(root, { recursive: true, force: true }),
  };
}

const probe = (file) => {
  const name = file.split("/").pop();
  if (name.startsWith("v")) return { width: 1080, height: 1920 };
  if (name.startsWith("i")) return { width: 1080, height: 1350 };
  if (name.startsWith("h")) return { width: 1920, height: 1080 };
  return null;
};

const run = ({ meta, scenes, files, gap, scanAssets = true }) => {
  const f = fixture({ meta, scenes, files, gap });
  try {
    return checkVerticalPriority({
      meta,
      scenes,
      contentDirAbs: f.contentDirAbs,
      probe,
      scanAssets,
    });
  } finally {
    f.cleanup();
  }
};

describe("vertical priority policy", () => {
  it("targets video-led packs only", () => {
    expect(verticalPriorityRequired({ videoFit: 4 })).toBe(true);
    expect(verticalPriorityRequired({ videoFit: 5, videoFitFormat: "demo-led" })).toBe(true);
    expect(verticalPriorityRequired({ videoFit: 3, videoFitFormat: "demo-led" })).toBe(true);
    expect(verticalPriorityRequired({ videoFit: 3, format: "explainer" })).toBe(false);
  });

  it("passes a new video-led pack with vertical video and three vertical stills in assets", () => {
    const result = run({
      meta: { createdAt: VERTICAL_PRIORITY_ENFORCED_FROM, videoFit: 5, videoFitFormat: "demo-led" },
      scenes: [],
      files: ["v-demo.mp4", "i-1.jpg", "i-2.jpg", "i-3.jpg", "h-hook.mp4"],
    });
    expect(result.applies).toBe(true);
    expect(result.satisfied).toBe(true);
    expect(result.verticalVideos).toBe(1);
    expect(result.verticalImages).toBe(3);
    expect(result.rows.map((r) => r.level)).toEqual(["pass"]);
  });

  it("passes a new video-led pack with a complete approved gap", () => {
    const result = run({
      meta: { createdAt: VERTICAL_PRIORITY_ENFORCED_FROM, videoFit: 5, videoFitFormat: "demo-led" },
      scenes: [],
      files: ["h-1.mp4"],
      gap: {
        status: "accepted-gap",
        reason: "official clips are 16:9 only",
        approvedBy: "Pablo",
        searched: ["https://x.com/example/status/1"],
      },
    });
    expect(result.satisfied).toBe(false);
    expect(result.acceptedGap?.approvedBy).toBe("Pablo");
    expect(result.rows.map((r) => r.level)).toEqual(["pass"]);
  });

  it("fails a new video-led pack with only horizontal assets and no gap", () => {
    const result = run({
      meta: { createdAt: VERTICAL_PRIORITY_ENFORCED_FROM, videoFit: 5, videoFitFormat: "demo-led" },
      scenes: [],
      files: ["h-1.mp4", "h-2.jpg", "h-3.jpg", "h-4.jpg"],
    });
    expect(result.satisfied).toBe(false);
    expect(result.acceptedGap).toBeNull();
    expect(result.rows.map((r) => r.level)).toEqual(["fail"]);
    expect(result.rows[0].fix).toContain("vertical-gap.json");
  });

  it("fails a gap missing searched evidence or approver", () => {
    const invalid = validateVerticalGap({
      status: "accepted-gap",
      reason: "no vertical source",
      approvedBy: "Pablo",
    });
    expect(invalid.accepted).toBe(false);
    expect(invalid.problems.join(" ")).toContain("searched");
    const noApprover = validateVerticalGap({
      status: "accepted-gap",
      reason: "no vertical source",
      searched: ["https://example.com"],
    });
    expect(noApprover.accepted).toBe(false);
  });

  it("warns rather than fails on packs created before the policy date", () => {
    const result = run({
      meta: { createdAt: "2026-12-26", videoFit: 5, videoFitFormat: "demo-led" },
      scenes: [],
      files: ["h-1.mp4"],
    });
    expect(result.rows.map((r) => r.level)).toEqual(["warn"]);
  });

  it("does not gate image/explainer packs", () => {
    const result = run({
      meta: { createdAt: VERTICAL_PRIORITY_ENFORCED_FROM, videoFit: 2, format: "explainer" },
      scenes: [],
      files: ["h-1.jpg"],
    });
    expect(result.applies).toBe(false);
    expect(result.rows.map((r) => r.level)).toEqual(["pass"]);
  });

  it("post-render mode checks bound scenes rather than unbound package assets", () => {
    const meta = {
      createdAt: VERTICAL_PRIORITY_ENFORCED_FROM,
      videoFit: 5,
      videoFitFormat: "demo-led",
    };
    const scenes = [
      { id: 1, media: { type: "video", path: "assets/h-1.mp4" } },
      { id: 2, media: { type: "image", path: "assets/h-2.jpg" } },
    ];
    const f = fixture({
      meta,
      scenes,
      files: ["h-1.mp4", "v-unused.mp4", "i-1.jpg", "i-2.jpg", "i-3.jpg"],
    });
    try {
      const result = checkVerticalPriority({
        meta,
        scenes,
        contentDirAbs: f.contentDirAbs,
        probe,
        scanAssets: false,
      });
      expect(result.satisfied).toBe(false);
      expect(result.rows.map((r) => r.level)).toEqual(["fail"]);
    } finally {
      f.cleanup();
    }
  });
});
