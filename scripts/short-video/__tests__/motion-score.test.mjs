import { describe, it, expect } from "vitest";
import {
  analyzeFrameDiffs,
  evaluateHookMotion,
  motionScoreFromDiff,
  MOTION_SCORE_VERSION,
} from "../lib/motion-score.mjs";

const W = 4;
const H = 2;
const frame = (value) => Buffer.alloc(W * H, value);
const stack = (...frames) => Buffer.concat(frames);

describe("analyzeFrameDiffs", () => {
  it("returns zero change for identical frames", () => {
    const stats = analyzeFrameDiffs(stack(frame(10), frame(10), frame(10)), {
      width: W,
      height: H,
    });
    expect(stats.frameCount).toBe(3);
    expect(stats.meanDiff).toBe(0);
    expect(stats.maxDiff).toBe(0);
    expect(stats.cutCount).toBe(0);
  });

  it("measures a hard cut as both a large diff and a cut", () => {
    const stats = analyzeFrameDiffs(stack(frame(0), frame(255)), {
      width: W,
      height: H,
      cutThreshold: 32,
    });
    expect(stats.meanDiff).toBe(255);
    expect(stats.cutCount).toBe(1);
  });

  it("averages gradual change without counting it as a cut", () => {
    const stats = analyzeFrameDiffs(stack(frame(0), frame(10), frame(20)), {
      width: W,
      height: H,
      cutThreshold: 32,
    });
    expect(stats.meanDiff).toBe(10);
    expect(stats.cutCount).toBe(0);
    expect(stats.diffs).toEqual([10, 10]);
  });

  it("needs two frames to produce a diff", () => {
    const stats = analyzeFrameDiffs(stack(frame(10)), { width: W, height: H });
    expect(stats.frameCount).toBe(1);
    expect(stats.meanDiff).toBe(0);
  });
});

describe("motionScoreFromDiff", () => {
  it("keeps zero motion at zero", () => {
    expect(motionScoreFromDiff({ meanDiff: 0, cutCount: 0 })).toBe(0);
  });

  it("separates slow cinematic clips instead of collapsing them to zero", () => {
    const slow = motionScoreFromDiff({ meanDiff: 1.01, cutCount: 0 });
    const faster = motionScoreFromDiff({ meanDiff: 1.41, cutCount: 0 });
    expect(slow).toBeGreaterThan(0);
    expect(faster).toBeGreaterThan(slow);
  });

  it("rewards cut density and stays bounded at 100", () => {
    const montage = motionScoreFromDiff({ meanDiff: 30, cutCount: 6 });
    expect(montage).toBe(100);
  });
});

const video = (id, path, extra = {}) => ({
  id,
  visualType: "narrative",
  voiceover: "The picture moves.",
  media: { type: "video", path },
  mediaRole: "evidence",
  ...extra,
});

const hook = (path, extra = {}) => ({
  ...video(1, path),
  visualType: "hook",
  ...extra,
});

describe("evaluateHookMotion", () => {
  const scores = {
    1: { score: 10 },
    3: { score: 13 },
  };

  it("flags a hook materially slower than the strongest bound clip", () => {
    const verdict = evaluateHookMotion(
      [hook("assets/slow.mp4"), video(3, "assets/fast.mp4")],
      {},
      scores,
    );
    expect(verdict.hookScore).toBe(10);
    expect(verdict.maxScore).toBe(13);
    expect(verdict.ratio).toBe(0.769);
    expect(verdict.violates).toBe(true);
  });

  it("accepts a declared reason for keeping the slower clip", () => {
    const verdict = evaluateHookMotion(
      [hook("assets/slow.mp4"), video(3, "assets/fast.mp4")],
      { assetOrderReason: "The fast montage spoils the reveal." },
      scores,
    );
    expect(verdict.violates).toBe(false);
    expect(verdict.reason).toContain("spoils");
  });

  it("passes when the hook is the strongest clip", () => {
    const verdict = evaluateHookMotion(
      [hook("assets/fast.mp4"), video(3, "assets/slow.mp4")],
      {},
      { 1: { score: 42 }, 3: { score: 13 } },
    );
    expect(verdict.violates).toBe(false);
    expect(verdict.maxScore).toBe(42);
  });

  it("does not compare against a single clip", () => {
    expect(evaluateHookMotion([hook("assets/only.mp4")], {}, { 1: { score: 20 } })).toBeNull();
  });

  it("ignores background and CTA clips", () => {
    const verdict = evaluateHookMotion(
      [
        hook("assets/slow.mp4"),
        video(2, "assets/bg.mp4", { mediaRole: "background" }),
        video(3, "assets/cta.mp4", { visualType: "cta" }),
      ],
      {},
      { 1: { score: 10 }, 2: { score: 90 }, 3: { score: 90 } },
    );
    expect(verdict).toBeNull();
  });

  it("returns null when no scores were measured", () => {
    expect(
      evaluateHookMotion([hook("assets/slow.mp4"), video(3, "assets/fast.mp4")], {}, {}),
    ).toBeNull();
  });

  it("keeps the displayed ratio on the same side of the boundary as the verdict", () => {
    const verdict = evaluateHookMotion(
      [hook("assets/slow.mp4"), video(3, "assets/fast.mp4")],
      {},
      { 1: { score: 39 }, 3: { score: 49 } },
    );
    expect(verdict.violates).toBe(true);
    expect(verdict.ratio).toBe(0.796);
    expect(String(verdict.ratio)).not.toBe("0.8");
  });
});

describe("schema", () => {
  it("pins the score schema version", () => {
    expect(MOTION_SCORE_VERSION).toBe("motion-score-v1");
  });
});
