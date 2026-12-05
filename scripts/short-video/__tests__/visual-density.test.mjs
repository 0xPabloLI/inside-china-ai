/**
 * Visual-density contract (#1746).
 *
 * The 2026-12-04 microdrama-governance film passed every gate with two motion
 * clips and three stills in 47.5s. The user verdict was that a culture story
 * needs a clip montage, not minimum media coverage. `checkMediaDensity` only
 * asks whether a picture exists; this contract asks whether the cutting rhythm
 * feels like the subject.
 *
 * The spec is declared in `meta.visualDensity`; legacy packs without it (and
 * without a culture story type / category) stay untouched.
 */
import { describe, expect, it } from "vitest";
import { checkVisualDensity, isCulturePack } from "../lib/visual-density.mjs";
import { runAllSceneDataChecks } from "../lib/scene-rules.mjs";

const scene = (id, type, extra = {}) => ({
  id,
  visualType: id === 1 ? "hook" : "narrative",
  voiceover: "",
  media: type ? { type, path: `assets/s${id}.${type === "video" ? "mp4" : "jpg"}` } : null,
  ...extra,
});

const clip = (sceneId, source, extra = {}) => ({
  scene: sceneId,
  source,
  startSec: 0,
  endSec: 0.5,
  montage: true,
  ...extra,
});

const clips = (count, sceneId = 1, prefix = "clip") =>
  Array.from({ length: count }, (_, i) => clip(sceneId, `${prefix}-${i + 1}`));

const durations = (seconds) => seconds.map((duration, i) => ({ sceneId: i + 1, duration }));

const eightScenes = () => [
  scene(1, "video"),
  scene(2, "video"),
  scene(3, "image"),
  scene(4, "image"),
  scene(5, null),
  scene(6, null),
  scene(7, null),
  scene(8, null),
];

const spec = (extra = {}) => ({
  kind: "microdrama",
  clips: [...clips(9, 1), ...clips(3, 2, "beat")],
  stills: [
    { scene: 3, reason: "meeting-photo" },
    { scene: 4, reason: "official-document" },
  ],
  ...extra,
});

const failChecks = (results) => results.filter((r) => r.level === "fail").map((r) => r.check);

describe("isCulturePack", () => {
  it("detects culture categories and story types", () => {
    expect(isCulturePack({ contentCategory: "culture-entertainment" })).toBe(true);
    expect(isCulturePack({ storyType: "microdrama-review" })).toBe(true);
    expect(isCulturePack({ storySpine: { storyType: "microdrama-review" } })).toBe(true);
    expect(isCulturePack({ storyType: "policy-enforcement" })).toBe(false);
    expect(isCulturePack({ storyType: "product-launch" })).toBe(false);
  });
});

describe("checkVisualDensity", () => {
  it("does nothing for a legacy pack without a culture signal", () => {
    expect(checkVisualDensity(eightScenes(), { storyType: "product-launch" }, {})).toEqual([]);
  });

  it("requires a declaration for a new culture pack", () => {
    const results = checkVisualDensity(
      eightScenes(),
      { contentCategory: "culture-entertainment" },
      {},
    );
    expect(failChecks(results)).toContain("Visual density is declared for a culture story");
  });

  it("passes a 40s pack with 12 distinct clips and two allowed stills", () => {
    const results = checkVisualDensity(
      eightScenes(),
      { contentCategory: "culture-entertainment", visualDensity: spec() },
      { sceneDurations: durations([5, 5, 5, 5, 5, 5, 5, 5]) },
    );
    expect(failChecks(results)).toEqual([]);
    expect(results[0].detail).toContain("12 distinct motion clips");
    expect(results[0].detail).toContain("4.5 cuts/15s");
  });

  it("fails when fewer than 8 distinct motion clips are declared", () => {
    const results = checkVisualDensity(
      eightScenes(),
      { visualDensity: { ...spec(), clips: clips(7) } },
      { sceneDurations: durations([5, 5, 5, 5, 5, 5, 5, 5]) },
    );
    const detail = results.find((r) => r.level === "fail")?.detail ?? "";
    expect(detail).toContain("need 1 more distinct motion clips");
    expect(detail).toContain("have 7, need 8");
  });

  it("counts a reused source once, even across scenes", () => {
    const rows = Array.from({ length: 12 }, (_, i) =>
      clip(i < 6 ? 1 : 2, i < 6 ? `same-${i}` : "same-source"),
    );
    const results = checkVisualDensity(
      eightScenes(),
      { visualDensity: { ...spec(), clips: rows } },
      { sceneDurations: durations([5, 5, 5, 5, 5, 5, 5, 5]) },
    );
    expect(failChecks(results)).toContain("Visual density has ≥8 distinct motion clips");
  });

  it("fails when still runtime exceeds 30%", () => {
    const results = checkVisualDensity(
      eightScenes(),
      { visualDensity: spec({ stills: [] }) },
      { sceneDurations: durations([5, 5, 10, 5, 5, 5, 5, 5]) },
    );
    expect(
      results.some(
        (r) =>
          r.level === "fail" && r.detail.includes("still runtime") && r.detail.includes("33.3%"),
      ),
    ).toBe(true);
  });

  it("counts allowed stills in the share but passes under 30%", () => {
    const results = checkVisualDensity(
      eightScenes(),
      { visualDensity: spec() },
      { sceneDurations: durations([5, 5, 5, 5, 5, 5, 5, 5]) },
    );
    expect(failChecks(results)).toEqual([]);
    expect(results[0].detail).toContain("still runtime 25%");
  });

  it("fails an unallowed still even when under the share cap", () => {
    const results = checkVisualDensity(
      eightScenes(),
      { visualDensity: spec({ stills: [{ scene: 4, reason: "official-document" }] }) },
      { sceneDurations: durations([5, 5, 2, 2, 5, 5, 5, 5]) },
    );
    expect(failChecks(results)).toContain("Visual density stills have an allowed reason");
  });

  it("fails a montage beat longer than 3s", () => {
    const rows = [...clips(9, 1), ...clips(3, 2, "beat")];
    rows[0] = clip(1, "long-beat", { startSec: 0, endSec: 4 });
    const results = checkVisualDensity(
      eightScenes(),
      { visualDensity: { ...spec(), clips: rows } },
      { sceneDurations: durations([5, 5, 5, 5, 5, 5, 5, 5]) },
    );
    expect(failChecks(results)).toContain("Visual density montage shot ≤3s");
  });

  it("fails when cuts per 15s are below 4", () => {
    const results = checkVisualDensity(
      eightScenes(),
      { visualDensity: { ...spec(), clips: clips(8) } },
      { sceneDurations: durations([7.5, 7.5, 7.5, 7.5, 7.5, 7.5, 7.5, 7.5]) },
    );
    const detail = results.find((r) => r.level === "fail")?.detail ?? "";
    expect(detail).toContain("2 cuts/15s");
    expect(detail).toContain("need 16");
  });

  it("fails a clip that points at a non-video scene", () => {
    const rows = [...clips(9, 1), ...clips(3, 2, "beat")];
    rows[0] = clip(3, "image-claim");
    const results = checkVisualDensity(
      eightScenes(),
      { visualDensity: { ...spec(), clips: rows } },
      { sceneDurations: durations([5, 5, 5, 5, 5, 5, 5, 5]) },
    );
    expect(failChecks(results)).toContain("Visual density clip points at a motion scene");
  });

  it("fails an unknown still exemption", () => {
    const results = checkVisualDensity(
      eightScenes(),
      {
        visualDensity: {
          ...spec(),
          stills: [{ scene: 3, reason: "we-ran-out-of-clips" }],
        },
      },
      { sceneDurations: durations([5, 5, 5, 5, 5, 5, 5, 5]) },
    );
    expect(failChecks(results)).toContain("Visual density still reason is allowed");
  });
});

describe("runAllSceneDataChecks — visual density integration", () => {
  it("fails a new culture pack that ships without a declaration", () => {
    const { fail } = runAllSceneDataChecks(eightScenes(), null, {
      meta: { contentCategory: "culture-entertainment" },
    });
    expect(fail.map((row) => row.check)).toContain(
      "Visual density is declared for a culture story",
    );
  });
});
