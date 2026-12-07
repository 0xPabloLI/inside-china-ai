import { describe, it, expect } from "vitest";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  buildLyricShotMap,
  checkLyricShotMap,
  checkSemanticAlignment,
  validateLyricShotMap,
} from "../lib/semantic-alignment.mjs";
import { runAllSceneDataChecks } from "../lib/scene-rules.mjs";

const mediaScene = (overrides = {}) => ({
  id: 1,
  visualType: "narrative",
  layout: "media-led",
  voiceover: "A concrete claim about the shot.",
  media: { type: "video", path: "assets/clip.mp4", source: "test" },
  ...overrides,
});

const alignedScene = (overrides = {}) =>
  mediaScene({
    lyricLine: "午饭从天上来",
    semanticIntent: "无人机把午饭送到写字楼天台",
    visualAction: "无人机悬停在天台上空投下午餐",
    semanticAnchor: "无人机",
    ...overrides,
  });

const failures = (results) => results.filter((r) => r.level === "fail");
const levels = (results) => results.map((r) => `${r.level}: ${r.check}`).join("\n");

const withPack = (files, run) => {
  const dir = mkdtempSync(join(tmpdir(), "semantic-alignment-"));
  try {
    for (const [name, body] of Object.entries(files)) {
      writeFileSync(join(dir, name), JSON.stringify(body, null, 2));
    }
    return run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

const reviewedMap = (scenes, durations) => {
  const map = buildLyricShotMap(scenes, { durations });
  map.review = { reviewer: "context-b", reviewedAt: "2026-12-07", blind: true };
  return map;
};

describe("semantic alignment contract (#1812)", () => {
  it("leaves a legacy pack with no declarations alone", () => {
    const results = checkSemanticAlignment([mediaScene()], { meta: { createdAt: "2026-11-01" } });
    expect(results).toEqual([]);
  });

  it("fails a song cut whose visual scene declares nothing", () => {
    const results = checkSemanticAlignment([mediaScene()], { meta: { songCut: true } });
    const fail = failures(results);
    expect(fail).toHaveLength(1);
    expect(fail[0].check).toContain("declaration is required");
  });

  it("keeps a new non-song pack advisory until the backlog migration", () => {
    const results = checkSemanticAlignment([mediaScene()], { meta: { createdAt: "2026-12-07" } });
    expect(failures(results)).toHaveLength(0);
    expect(results.some((r) => r.level === "warn" && /advisory/.test(r.check))).toBe(true);
  });

  it("fails closed when a pack opts in explicitly", () => {
    const results = checkSemanticAlignment([mediaScene()], {
      meta: { createdAt: "2026-11-01", semanticAlignmentGate: true },
    });
    expect(failures(results).length).toBeGreaterThan(0);
  });

  it("passes a literal match whose anchor is in both fields", () => {
    const results = checkSemanticAlignment([alignedScene()], { meta: { songCut: true } });
    expect(failures(results)).toHaveLength(0);
    expect(results.some((r) => r.level === "pass" && /literal match/.test(r.check))).toBe(true);
  });

  it("fails the v7 regression: 午饭从天上来 on a Huaqiangbei street shot", () => {
    // Transcribed from the v7 Shenzhen contest mix: the line was carried by a
    // reused circuit-board street shot, and every timing gate was green.
    const v7 = mediaScene({
      lyricLine: "午饭从天上来",
      semanticIntent: "午饭从天上来",
      visualAction: "华强北电路板招牌与街道夜景",
      semanticAnchor: "无人机午餐",
    });
    const results = checkSemanticAlignment([v7], { meta: { songCut: true } });
    const fail = failures(results);
    expect(fail.length).toBeGreaterThan(0);
    expect(levels(results)).toContain("semanticAnchor appears in both fields");
  });

  it("fails a literal scene with no anchor at all", () => {
    const scene = alignedScene({ semanticAnchor: undefined });
    const fail = failures(checkSemanticAlignment([scene], { meta: { songCut: true } }));
    expect(fail.map((r) => r.check).join("\n")).toContain("literal match needs a semanticAnchor");
  });

  it("fails intent and visual when they are the same sentence", () => {
    const scene = alignedScene({ visualAction: "无人机把午饭送到写字楼天台" });
    const fail = failures(checkSemanticAlignment([scene], { meta: { songCut: true } }));
    expect(fail.map((r) => r.check).join("\n")).toContain("not the same sentence");
  });

  it("accepts a contextual match only with a reason, and says it is asserted", () => {
    const scene = alignedScene({
      semanticMatch: "contextual",
      semanticAnchor: "午餐",
      matchReason: "同一栋写字楼的天台，机器人臂不同但场景一致",
    });
    const results = checkSemanticAlignment([scene], { meta: { songCut: true } });
    expect(failures(results)).toHaveLength(0);
    expect(levels(results)).toContain("contextual match is asserted");

    const withoutReason = checkSemanticAlignment(
      [alignedScene({ semanticMatch: "contextual", semanticAnchor: "午餐" })],
      { meta: { songCut: true } },
    );
    expect(
      failures(withoutReason)
        .map((r) => r.check)
        .join("\n"),
    ).toContain("contextual match carries a reason");
  });

  it("accepts neutral B-roll only with a reason", () => {
    const neutral = alignedScene({
      semanticMatch: "neutral",
      semanticAnchor: undefined,
      neutralReason: "这一句只是过渡，没有可对应的真实画面",
    });
    expect(failures(checkSemanticAlignment([neutral], { meta: { songCut: true } }))).toHaveLength(
      0,
    );

    const silent = alignedScene({ semanticMatch: "neutral", semanticAnchor: undefined });
    expect(
      failures(checkSemanticAlignment([silent], { meta: { songCut: true } })).map((r) => r.check),
    ).toContain("Semantic alignment: Scene 1 neutral shot carries a reason");
  });

  it("requires a reused clip to record who re-reviewed it on this timeline", () => {
    const complete = alignedScene({
      reusedFrom: { origin: "v6/scene-3", reviewer: "editor", reviewedAt: "2026-12-07" },
    });
    expect(failures(checkSemanticAlignment([complete], { meta: { songCut: true } }))).toHaveLength(
      0,
    );

    const incomplete = alignedScene({ reusedFrom: { origin: "v6/scene-3" } });
    const fail = failures(checkSemanticAlignment([incomplete], { meta: { songCut: true } }));
    expect(fail.map((r) => r.check).join("\n")).toContain("reused clip was re-reviewed");
  });
});

describe("lyric shot map (#1812)", () => {
  const scenes = [
    alignedScene({ id: 1 }),
    alignedScene({
      id: 2,
      voiceover: "电路板上的城市醒来",
      semanticIntent: "华强北的电子市场从清晨开始运转",
      visualAction: "华强北电子市场的柜台与人群",
      semanticAnchor: "华强北",
    }),
  ];
  const durations = [
    { sceneId: 1, duration: 3.2 },
    { sceneId: 2, duration: 2.8 },
  ];

  it("fails a song cut with no map file", () => {
    withPack({}, (dir) => {
      const results = checkLyricShotMap(scenes, { contentDirAbs: dir });
      expect(failures(results).map((r) => r.check)).toContain("Song cut has a lyric shot map");
    });
  });

  it("builds a complete map and passes once the blind review is stamped", () => {
    withPack({}, (dir) => {
      const map = reviewedMap(scenes, durations);
      expect(map.lines).toHaveLength(2);
      expect(map.lines[0].startSec).toBe(0);
      expect(map.lines[1].startSec).toBeCloseTo(3.2);

      const uncontrolled = buildLyricShotMap(scenes, { durations });
      expect(failures(validateLyricShotMap(uncontrolled, scenes)).map((r) => r.check)).toContain(
        "Lyric shot map carries the blind-review record",
      );

      writeFileSync(join(dir, "lyric-shot-map.json"), JSON.stringify(map));
      expect(failures(checkLyricShotMap(scenes, { contentDirAbs: dir }))).toHaveLength(0);
    });
  });

  it("fails when a sung line has no row", () => {
    const map = reviewedMap(scenes, durations);
    map.lines.pop();
    const fail = failures(validateLyricShotMap(map, scenes));
    expect(fail.map((r) => r.check).join("\n")).toContain("covers every sung line");
  });

  it("fails when a row's line no longer matches scene-data", () => {
    const map = reviewedMap(scenes, durations);
    map.lines[0].line = "午饭从天上掉下来";
    const fail = failures(validateLyricShotMap(map, scenes));
    expect(fail.map((r) => r.check).join("\n")).toContain("line matches scene-data");
  });

  it("fails a review that is not declared blind", () => {
    const map = reviewedMap(scenes, durations);
    map.review.blind = false;
    const fail = failures(validateLyricShotMap(map, scenes));
    expect(fail.map((r) => r.check)).toContain("Lyric shot map review is blind");
  });

  it("fails rows with no measured time range", () => {
    const map = reviewedMap(scenes, null);
    const fail = failures(validateLyricShotMap(map, scenes));
    expect(fail.map((r) => r.check).join("\n")).toContain("time range is ordered");
  });

  it("is wired into runAllSceneDataChecks for song cuts", () => {
    withPack({}, (dir) => {
      const { fail } = runAllSceneDataChecks(scenes, null, {
        meta: { songCut: true, pipelineId: "test-song" },
        contentDirAbs: dir,
      });
      expect(fail.map((r) => r.check).join("\n")).toContain("Song cut has a lyric shot map");
    });
  });
});
