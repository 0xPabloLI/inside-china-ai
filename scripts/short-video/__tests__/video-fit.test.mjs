import { test, expect } from "vitest";

import { assetReadyFromInventory, evaluateVideoFit, scoreVideoFit } from "../lib/video-fit.mjs";

const clip = (path, duration) => ({ path, duration, width: 1080, height: 1080 });
const still = (path) => ({ path, width: 1080, height: 1080 });
const scene = (id, visualType, media = null, mediaRole = null) => ({
  id,
  visualType,
  ...(mediaRole ? { mediaRole } : {}),
  media: media ? { type: "video", ...media } : null,
});

test("score 5 needs two clips, 15 counted seconds and four stills", () => {
  const inventory = {
    videos: [clip("a.mp4", 8), clip("b.mp4", 8)],
    images: [still("1.png"), still("2.png"), still("3.png"), still("4.png")],
  };
  expect(scoreVideoFit(inventory)).toEqual({
    score: 5,
    motionClipCount: 2,
    motionSeconds: 16,
    stillCount: 4,
  });
});

test("one 120-second clip is capped and cannot buy score 5 alone", () => {
  const inventory = {
    videos: [clip("demo.mp4", 120)],
    images: [still("1.png"), still("2.png"), still("3.png"), still("4.png")],
  };
  expect(scoreVideoFit(inventory).score).toBe(4);
  expect(scoreVideoFit(inventory).motionSeconds).toBe(10);
});

test("score 2 is stills only; score 1 is one or two stills", () => {
  const three = { videos: [], images: [still("1"), still("2"), still("3")] };
  const two = { videos: [], images: [still("1"), still("2")] };
  expect(scoreVideoFit(three).score).toBe(2);
  expect(scoreVideoFit(two).score).toBe(1);
});

test("a 5 claim over a 2-still inventory fails", () => {
  const result = evaluateVideoFit({
    inventory: { videos: [], images: [still("1"), still("2"), still("3")] },
    meta: { createdAt: "2026-11-20", videoFit: 5 },
    scenes: [scene(1, "hook", { path: "1" })],
  });
  expect(result.actual).toBe(2);
  const claimRow = result.rows.find((row) => row.check.includes("claim"));
  expect(claimRow.level).toBe("fail");
});

test("videoFit 5 fails when the hook is CSS-only", () => {
  const result = evaluateVideoFit({
    inventory: {
      videos: [clip("a.mp4", 8), clip("b.mp4", 8)],
      images: [still("1"), still("2"), still("3"), still("4")],
    },
    meta: { createdAt: "2026-11-20", videoFit: 5 },
    scenes: [
      scene(1, "hook"),
      scene(2, "explainer", { path: "a.mp4", type: "video" }),
      scene(3, "demo", { path: "b.mp4", type: "video" }),
      scene(4, "why", { path: "1.png", type: "image" }),
      scene(5, "cta"),
    ],
  });
  expect(result.actual).toBe(5);
  expect(
    result.rows.find((row) => row.check.includes("hook has renderable evidence media")).level,
  ).toBe("fail");
});

test("videoFit 5 passes with motion hook, two clips used and 50% coverage", () => {
  const result = evaluateVideoFit({
    inventory: {
      videos: [clip("a.mp4", 8), clip("b.mp4", 8)],
      images: [still("1"), still("2"), still("3"), still("4")],
    },
    meta: { createdAt: "2026-11-20", videoFit: 5 },
    scenes: [
      scene(1, "hook", { path: "a.mp4", type: "video" }, "evidence"),
      scene(2, "explainer", { path: "b.mp4", type: "video" }),
      scene(3, "demo", { path: "1.png", type: "image" }),
      scene(4, "why", { path: "2.png", type: "image" }),
      scene(5, "cta"),
    ],
  });
  expect(result.actual).toBe(5);
  expect(result.rows.every((row) => row.level === "pass")).toBe(true);
});

test("videoFit 5 fails when the hook clip is bound as background (not rendered)", () => {
  const result = evaluateVideoFit({
    inventory: {
      videos: [clip("a.mp4", 8), clip("b.mp4", 8)],
      images: [still("1"), still("2"), still("3"), still("4")],
    },
    meta: { createdAt: "2026-11-20", videoFit: 5 },
    scenes: [
      scene(1, "hook", { path: "a.mp4", type: "video" }, "background"),
      scene(2, "explainer", { path: "b.mp4", type: "video" }),
      scene(3, "demo", { path: "1.png", type: "image" }),
      scene(4, "why", { path: "2.png", type: "image" }),
      scene(5, "cta"),
    ],
  });
  const hookRow = result.rows.find((row) =>
    row.check.includes("hook has renderable evidence media"),
  );
  expect(hookRow.level).toBe("fail");
  expect(hookRow.detail).toMatch(/background/);
});

test("videoFit 3 requires 60% non-CTA media coverage", () => {
  const inventory = { videos: [clip("a.mp4", 4)], images: [still("1"), still("2")] };
  const pass = evaluateVideoFit({
    inventory,
    meta: { createdAt: "2026-11-20", videoFit: 3 },
    scenes: [
      scene(1, "hook"),
      scene(2, "explainer", { path: "a.mp4", type: "video" }),
      scene(3, "demo", { path: "1.png", type: "image" }),
      scene(4, "why", { path: "2.png", type: "image" }),
      scene(5, "detail"),
      scene(6, "cta"),
    ],
  });
  expect(pass.actual).toBe(3);
  expect(pass.rows.find((row) => row.check.includes("coverage")).level).toBe("pass");

  const fail = evaluateVideoFit({
    inventory: {
      videos: [],
      images: ["1", "2", "3", "4", "5", "6"].map((name) => still(name)),
    },
    meta: { createdAt: "2026-11-20", videoFit: 3 },
    scenes: [
      scene(1, "hook"),
      scene(2, "explainer", { path: "1.png", type: "image" }),
      scene(3, "demo", { path: "2.png", type: "image" }),
      scene(4, "why"),
      scene(5, "detail"),
      scene(6, "cta"),
    ],
  });
  expect(fail.actual).toBe(3);
  expect(fail.rows.find((row) => row.check.includes("coverage")).level).toBe("fail");
});

test("a package created on the policy date must declare videoFit", () => {
  const result = evaluateVideoFit({
    inventory: {
      videos: [clip("a.mp4", 8), clip("b.mp4", 8)],
      images: [still("1"), still("2"), still("3"), still("4")],
    },
    meta: { createdAt: "2026-11-20" },
    scenes: [],
  });
  expect(result.rows.find((row) => row.check === "videoFit declared").level).toBe("fail");
});

test("assetReady is 1 only when the curated inventory clears the density floor", () => {
  expect(assetReadyFromInventory({ videos: [], images: [still("1"), still("2")] })).toBe(0);
  expect(
    assetReadyFromInventory({ videos: [], images: [still("1"), still("2"), still("3")] }),
  ).toBe(1);
  const twoStills = evaluateVideoFit({
    inventory: { videos: [], images: [still("1"), still("2")] },
    meta: { createdAt: "2026-11-21", videoFit: 1 },
    scenes: [],
  });
  expect(twoStills.assetReady).toBe(0);
  expect(twoStills.actual).toBe(1);
});

test("videoFit 5 warns when the hook is motion but not the most dynamic clip", () => {
  const result = evaluateVideoFit({
    inventory: {
      videos: [clip("a.mp4", 8), clip("b.mp4", 8)],
      images: [still("1"), still("2"), still("3"), still("4")],
    },
    meta: { createdAt: "2026-11-20", videoFit: 5 },
    scenes: [
      scene(1, "hook", { path: "a.mp4", type: "video" }, "evidence"),
      scene(2, "explainer", { path: "b.mp4", type: "video" }, "evidence"),
      scene(3, "demo", { path: "1.png", type: "image" }),
      scene(4, "why", { path: "2.png", type: "image" }),
      scene(5, "cta"),
    ],
    motionScores: { 1: { score: 10 }, 2: { score: 30 } },
  });
  const hookRow = result.rows.find((row) => row.check.includes("most dynamic"));
  expect(hookRow.level).toBe("warn");
  expect(hookRow.detail).toContain("10/100");
  expect(hookRow.fix).toContain("strongest clip");
});

test("a declared reason clears the videoFit motion warning", () => {
  const result = evaluateVideoFit({
    inventory: {
      videos: [clip("a.mp4", 8), clip("b.mp4", 8)],
      images: [still("1"), still("2"), still("3"), still("4")],
    },
    meta: {
      createdAt: "2026-11-20",
      videoFit: 5,
      assetOrderReason: "The faster montage spoils the reveal.",
    },
    scenes: [
      scene(1, "hook", { path: "a.mp4", type: "video" }, "evidence"),
      scene(2, "explainer", { path: "b.mp4", type: "video" }, "evidence"),
      scene(3, "demo", { path: "1.png", type: "image" }),
      scene(4, "why", { path: "2.png", type: "image" }),
      scene(5, "cta"),
    ],
    motionScores: { 1: { score: 10 }, 2: { score: 30 } },
  });
  const hookRow = result.rows.find((row) => row.check.includes("most dynamic"));
  expect(hookRow.level).toBe("pass");
});

// 2026-12-18 HappyOyster layout: scene 2 kept a cat still while assets/jaguar.mp4
// sat unbound. Motion-first scoring passed because one clip already opened.
const happyoysterInventory = {
  videos: [
    clip("assets/event-instructions.mp4", 8),
    clip("assets/scene-switch.mp4", 12),
    clip("assets/sunken-reef.mp4", 12),
    clip("assets/porcelain-dawn.mp4", 12),
    clip("assets/jaguar.mp4", 12),
  ],
  images: [
    still("assets/1.png"),
    still("assets/2.png"),
    still("assets/3.png"),
    still("assets/4.png"),
    still("assets/5.png"),
  ],
};
const happyoysterScenes = (scene2Media) => [
  scene(1, "hook", { path: "assets/event-instructions.mp4" }, "evidence"),
  scene(2, "narrative", scene2Media),
  scene(3, "narrative", { path: "assets/scene-switch.mp4" }),
  scene(4, "narrative", { path: "assets/sunken-reef.mp4" }),
  scene(5, "narrative", { path: "assets/porcelain-dawn.mp4" }),
  scene(6, "cta"),
];
const unusedClipRow = (result) =>
  result.rows.find((row) => row.check.includes("unused motion clips"));

test("an unused motion clip with an unexplained non-CTA still fails", () => {
  const result = evaluateVideoFit({
    inventory: happyoysterInventory,
    meta: { createdAt: "2026-12-18", videoFit: 5 },
    scenes: happyoysterScenes({ path: "assets/cat-text.png", type: "image" }),
  });
  expect(result.boundMotionClipCount).toBe(4);
  expect(result.unusedMotionClips).toEqual(["jaguar.mp4"]);
  const row = unusedClipRow(result);
  expect(row.level).toBe("fail");
  expect(row.detail).toContain("jaguar.mp4");
  expect(row.detail).toContain("scene 2");
});

test("binding the unused clip to the still scene clears the gate", () => {
  const result = evaluateVideoFit({
    inventory: happyoysterInventory,
    meta: { createdAt: "2026-12-18", videoFit: 5 },
    scenes: happyoysterScenes({ path: "assets/jaguar.mp4", type: "video" }),
  });
  expect(result.boundMotionClipCount).toBe(5);
  expect(result.unusedMotionClips).toEqual([]);
  expect(unusedClipRow(result).level).toBe("pass");
});

test("a still that carries evidence motion cannot explain passes with stillInsteadOfVideoReason", () => {
  const scenes = happyoysterScenes({ path: "assets/cat-text.png", type: "image" });
  scenes[1] = {
    ...scenes[1],
    stillInsteadOfVideoReason: "The benchmark chart plots numbers no camera footage carries.",
  };
  const result = evaluateVideoFit({
    inventory: happyoysterInventory,
    meta: { createdAt: "2026-12-18", videoFit: 5 },
    scenes,
  });
  expect(result.unusedMotionClips).toEqual(["jaguar.mp4"]);
  expect(unusedClipRow(result).level).toBe("pass");
  expect(unusedClipRow(result).detail).toContain("stillInsteadOfVideoReason");
});

test("the unused motion clip gate starts on the 2026-12-18 policy date", () => {
  const result = evaluateVideoFit({
    inventory: happyoysterInventory,
    meta: { createdAt: "2026-12-17", videoFit: 5 },
    scenes: happyoysterScenes({ path: "assets/cat-text.png", type: "image" }),
  });
  expect(unusedClipRow(result).level).toBe("pass");
});

test("each non-CTA still needs its own reason while a motion clip stays unused", () => {
  const scenes = happyoysterScenes({ path: "assets/cat-text.png", type: "image" });
  scenes[1] = { ...scenes[1], stillInsteadOfVideoReason: "Benchmark chart data." };
  scenes[3] = scene(4, "narrative", { path: "assets/second-chart.png", type: "image" });
  const result = evaluateVideoFit({
    inventory: happyoysterInventory,
    meta: { createdAt: "2026-12-18", videoFit: 5 },
    scenes,
  });
  const row = unusedClipRow(result);
  expect(row.level).toBe("fail");
  expect(row.detail).toContain("scene 4");
  expect(row.detail).not.toContain("scene 2");
});

test("absolute asset inventory paths match relative scene media paths", () => {
  const result = evaluateVideoFit({
    inventory: {
      videos: [clip("/tmp/pack/assets/a.mp4", 8), clip("/tmp/pack/assets/b.mp4", 8)],
      images: [
        still("/tmp/pack/assets/1.png"),
        still("/tmp/pack/assets/2.png"),
        still("/tmp/pack/assets/3.png"),
        still("/tmp/pack/assets/4.png"),
      ],
    },
    meta: { createdAt: "2026-12-18", videoFit: 5 },
    scenes: [
      scene(1, "hook", { path: "assets/a.mp4" }, "evidence"),
      scene(2, "narrative", { path: "assets/b.mp4" }),
      scene(3, "narrative", { path: "assets/1.png", type: "image" }),
      scene(4, "cta"),
    ],
  });
  expect(result.boundMotionClipCount).toBe(2);
  expect(result.unusedMotionClips).toEqual([]);
});
