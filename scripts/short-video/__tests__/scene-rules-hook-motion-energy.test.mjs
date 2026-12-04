import { describe, it, expect } from "vitest";
import { checkHookMotionEnergy, runAllSceneDataChecks } from "../lib/scene-rules.mjs";

const videoScene = (id, path, extra = {}) => ({
  id,
  visualType: "narrative",
  layout: "media-bottom-bar",
  voiceover: "The picture moves.",
  media: { type: "video", path, source: "official clip" },
  mediaRole: "evidence",
  ...extra,
});

const hook = (path, extra = {}) => ({
  ...videoScene(1, path),
  visualType: "hook",
  layout: "media-led",
  ...extra,
});

const cta = (id = 9) => ({
  id,
  visualType: "cta",
  layout: "cta",
  voiceover: "Follow for the next dispatch.",
});

const motionRow = (rows) => rows.find((row) => row.check === "Hook motion energy");

describe("checkHookMotionEnergy", () => {
  it("warns when the hook is measurably slower than a later clip", () => {
    const rows = checkHookMotionEnergy(
      [hook("assets/gargantua.mp4"), videoScene(3, "assets/montage.mp4")],
      {},
      { motionScores: { 1: { score: 10 }, 3: { score: 13 } } },
    );
    const row = motionRow(rows);
    expect(row.level).toBe("warn");
    expect(row.detail).toContain("10/100");
    expect(row.detail).toContain("scene 3");
    expect(row.fix).toContain("assetOrderReason");
  });

  it("passes when the hook is the strongest clip", () => {
    const row = motionRow(
      checkHookMotionEnergy(
        [hook("assets/montage.mp4"), videoScene(3, "assets/gargantua.mp4")],
        {},
        { motionScores: { 1: { score: 42 }, 3: { score: 10 } } },
      ),
    );
    expect(row.level).toBe("pass");
    expect(row.detail).toContain("ratio 1");
  });

  it("passes when a declared reason keeps the slower hook", () => {
    const row = motionRow(
      checkHookMotionEnergy(
        [hook("assets/gargantua.mp4"), videoScene(3, "assets/montage.mp4")],
        { hookVisualPriorityReason: "The montage spoils the reveal." },
        { motionScores: { 1: { score: 10 }, 3: { score: 30 } } },
      ),
    );
    expect(row.level).toBe("pass");
    expect(row.detail).toContain("declared reason");
  });

  it("stays silent when only one clip is bound", () => {
    expect(
      checkHookMotionEnergy([hook("assets/only.mp4")], {}, { motionScores: { 1: { score: 10 } } }),
    ).toEqual([]);
  });

  it("stays silent for a text-only or image hook", () => {
    expect(checkHookMotionEnergy([{ id: 1, visualType: "hook", media: null }], {}, {})).toEqual([]);
  });

  it("ignores motion bound to CTA and background scenes", () => {
    const rows = checkHookMotionEnergy(
      [
        hook("assets/gargantua.mp4"),
        videoScene(2, "assets/bg.mp4", { mediaRole: "background" }),
        videoScene(3, "assets/cta.mp4", { visualType: "cta" }),
      ],
      {},
      { motionScores: { 1: { score: 10 }, 2: { score: 90 }, 3: { score: 90 } } },
    );
    expect(rows).toEqual([]);
  });

  it("reports declared meta scores alongside the measured pair", () => {
    const row = motionRow(
      checkHookMotionEnergy(
        [hook("assets/gargantua.mp4"), videoScene(3, "assets/montage.mp4")],
        { hookMotionScore: 10, maxMotionScore: 13 },
        { motionScores: { 1: { score: 10 }, 3: { score: 13 } } },
      ),
    );
    expect(row.detail).toContain("declared 10/13");
  });
});

describe("runAllSceneDataChecks — motion energy integration", () => {
  it("surfaces the warning as editorial advice, never as a gate failure", () => {
    const results = runAllSceneDataChecks(
      [hook("assets/gargantua.mp4"), videoScene(3, "assets/montage.mp4"), cta()],
      null,
      {
        meta: { videoFit: 5, createdAt: "2026-12-04" },
        motionScores: { 1: { score: 10 }, 3: { score: 13 } },
      },
    );
    const row = results.editorial.find((item) => item.check === "Hook motion energy");
    expect(row.level).toBe("advisory");
    expect(row.severity).toBe("warn");
    expect(results.fail.some((item) => item.check === "Hook motion energy")).toBe(false);
  });
});
