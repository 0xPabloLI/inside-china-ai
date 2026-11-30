/**
 * Same-package media bed consistency (#1650, 2026-11-30).
 *
 * `media.fill` has two legal beds since #1634: "blur" (a same-source extension
 * to the canvas edge) and "flat" (the bare canvas). Both are legitimate per
 * scene — screen capture reads better flat, live-action or rendered product
 * shots tolerate blur — but one film that uses both reads as two templates
 * stitched together, because the backdrop changes mid-cut.
 *
 * The check is a WARN by design: choosing the bed is an aesthetic call, and a
 * package that changes bed on purpose can ignore a warning. These tests pin
 * what counts (only scenes whose layout actually renders the bed) and what the
 * message has to name (both scene-id groups).
 */
import { describe, it, expect } from "vitest";
import { checkMediaBedConsistency, runAllSceneDataChecks } from "../lib/scene-rules.mjs";
import { HOOK_MEDIA_LED_LAYOUT } from "../lib/text-slots.mjs";

const media = (patch = {}) => ({
  type: "video",
  path: "assets/demo.mp4",
  source: "official demo",
  fit: "contain",
  volume: 0,
  ...patch,
});

const scene = (id, fill, patch = {}) => ({
  id,
  visualType: "narrative",
  layout: "media-first",
  mediaRole: "evidence",
  media: media({ fill }),
  texts: { company: "FOUR TRACKS", result: "4 WINNING TEAMS" },
  ...patch,
});

const hook = (id, fill) => ({
  id,
  visualType: "hook",
  layout: HOOK_MEDIA_LED_LAYOUT,
  mediaRole: "evidence",
  media: media({ fill, fullWidth: true }),
  texts: { subject: "MAGI-2", bigNumber: "30S" },
});

const levels = (results) => results.map((r) => r.level);

describe("media bed consistency", () => {
  it("stays silent when every scene uses the same bed", () => {
    expect(
      checkMediaBedConsistency([scene(3, "flat"), scene(4, "flat"), scene(5, "flat")]),
    ).toEqual([]);
    expect(checkMediaBedConsistency([scene(3, "blur"), scene(4, "blur")])).toEqual([]);
  });

  it("warns when one film mixes flat and blur, naming both groups", () => {
    const results = checkMediaBedConsistency([
      scene(3, "flat"),
      scene(4, "blur"),
      scene(5, "flat"),
    ]);
    expect(levels(results)).toEqual(["warn"]);
    expect(results[0].check).toBe("Media bed consistency");
    expect(results[0].detail).toContain("Scenes 3, 5 use the flat bed");
    expect(results[0].detail).toContain("4 use blur");
  });

  it("ignores scenes whose fill is not declared (already failed elsewhere)", () => {
    const undeclared = scene(4, undefined);
    delete undeclared.media.fill;
    expect(checkMediaBedConsistency([scene(3, "flat"), undeclared])).toEqual([]);
  });

  it("ignores a fill on a layout that does not render the bed", () => {
    const card = scene(4, "blur", {
      layout: "media-bottom-bar",
      media: media({ fill: "blur", mode: "card" }),
    });
    expect(checkMediaBedConsistency([scene(3, "flat"), card])).toEqual([]);
  });

  it("counts a full-width media-led hook as a bed-bearing scene", () => {
    const results = checkMediaBedConsistency([hook(1, "blur"), scene(4, "flat")]);
    expect(levels(results)).toEqual(["warn"]);
    expect(results[0].detail).toContain("1 use blur");
  });

  it("is wired into the preflight aggregate", () => {
    const results = runAllSceneDataChecks([scene(3, "flat"), scene(4, "blur")], {}, {});
    expect(results.warn.some((r) => r.check === "Media bed consistency")).toBe(true);
  });
});
