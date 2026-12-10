import { describe, expect, it } from "vitest";
import { runAllSceneDataChecks } from "../lib/scene-rules.mjs";
import {
  TEXT_PLACEMENT_SINCE,
  checkTextPlacement,
  inferTextPlacement,
  isPlacementCompatible,
  validateTextSafe,
} from "../lib/text-placement.mjs";

const SAFE = {
  rect: { x: 0.05, y: 0.55, width: 0.9, height: 0.4 },
  source: "manual",
};

const narrative = (patch = {}) => ({
  id: 2,
  visualType: "narrative",
  layout: "media-first",
  mediaRole: "evidence",
  media: {
    type: "video",
    path: "clip.mp4",
    source: "official feed",
    fit: "contain",
    fill: "flat",
  },
  texts: { company: "SENATE", result: "3 HRS" },
  ...patch,
});

const hook = (patch = {}) => ({
  id: 1,
  visualType: "hook",
  layout: "media-led",
  mediaRole: "evidence",
  media: {
    type: "video",
    path: "clip.mp4",
    source: "official feed",
    fit: "contain",
  },
  texts: { subject: "CHIPS", bigNumber: "3" },
  ...patch,
});

const fails = (results) => results.filter((r) => r.level === "fail");
const checks = (results) => fails(results).map((r) => r.check);

describe("inferTextPlacement", () => {
  it("reads media-first contain+flat as copy outside the picture", () => {
    expect(inferTextPlacement(narrative())).toBe("outside-media");
  });

  it("reads media-first blur as a lower-third over the bed", () => {
    expect(inferTextPlacement(narrative({ media: { ...narrative().media, fill: "blur" } }))).toBe(
      "lower-third",
    );
  });

  it("reads media-bottom-bar as the opaque plate below the picture", () => {
    expect(
      inferTextPlacement(
        narrative({ layout: "media-bottom-bar", media: { type: "image", path: "a.jpg" } }),
      ),
    ).toBe("outside-media");
  });

  it("reads media-split as a side panel", () => {
    expect(inferTextPlacement(narrative({ layout: "media-split" }))).toBe("side-panel");
  });

  it("reads media-overlay as an overlay", () => {
    expect(inferTextPlacement(narrative({ layout: "media-overlay" }))).toBe("overlay");
    expect(inferTextPlacement(narrative({ visualType: "fullscreen", layout: "hero-center" }))).toBe(
      "overlay",
    );
  });

  it("reads stacked-cards as an opaque full card", () => {
    expect(inferTextPlacement(narrative({ layout: "stacked-cards" }))).toBe("full-card");
  });

  it("reads a fullscreen media mode as an overlay", () => {
    expect(
      inferTextPlacement(narrative({ media: { ...narrative().media, mode: "fullscreen" } })),
    ).toBe("overlay");
  });

  it("reads a contained media-led hook as copy outside the picture", () => {
    expect(inferTextPlacement(hook())).toBe("outside-media");
  });

  it("reads a square full-width hook as copy outside the picture", () => {
    const scene = hook({
      media: { ...hook().media, square: true, fullWidth: true },
    });
    expect(inferTextPlacement(scene)).toBe("outside-media");
  });

  it("reads a cover media-led hook as a lower-third", () => {
    expect(inferTextPlacement(hook({ media: { ...hook().media, fit: "cover" } }))).toBe(
      "lower-third",
    );
  });

  it("reads a hero-center hook with evidence media as an overlay", () => {
    expect(inferTextPlacement(hook({ layout: "hero-center" }))).toBe("overlay");
  });

  it("drops a hook's non-evidence media and reads it as a full card", () => {
    expect(inferTextPlacement(hook({ layout: "hero-center", mediaRole: "background" }))).toBe(
      "full-card",
    );
  });

  it("routes a non-evidence narrative picture to the opaque bottom bar", () => {
    expect(inferTextPlacement(narrative({ layout: "media-first", mediaRole: "background" }))).toBe(
      "outside-media",
    );
  });
});

describe("isPlacementCompatible", () => {
  it("accepts lower-third and overlay on the same on-media layout", () => {
    const scene = narrative({ layout: "media-overlay" });
    expect(isPlacementCompatible(scene, "lower-third")).toBe(true);
    expect(isPlacementCompatible(scene, "overlay")).toBe(true);
  });

  it("rejects outside-media on a layout that draws copy over the picture", () => {
    expect(isPlacementCompatible(narrative({ layout: "media-overlay" }), "outside-media")).toBe(
      false,
    );
  });

  it("rejects full-card on a full-bleed picture", () => {
    expect(isPlacementCompatible(narrative(), "full-card")).toBe(false);
  });
});

describe("validateTextSafe", () => {
  it("accepts a normalized rect", () => {
    expect(validateTextSafe(SAFE)).toEqual({ ok: true });
  });

  it("rejects missing, out-of-range, empty, or overflowing rects", () => {
    expect(validateTextSafe(undefined).ok).toBe(false);
    expect(validateTextSafe({ rect: { x: -0.1, y: 0, width: 0.5, height: 0.5 } }).ok).toBe(false);
    expect(validateTextSafe({ rect: { x: 0, y: 0, width: 0, height: 0.5 } }).ok).toBe(false);
    expect(validateTextSafe({ rect: { x: 0.8, y: 0, width: 0.3, height: 0.5 } }).ok).toBe(false);
  });

  it("rejects a missing or unknown evidence source", () => {
    expect(validateTextSafe({ ...SAFE, source: undefined }).ok).toBe(false);
    expect(validateTextSafe({ ...SAFE, source: "vibes" }).ok).toBe(false);
  });
});

describe("checkTextPlacement", () => {
  it("passes an event story whose media-first flat plate keeps copy outside", () => {
    const results = checkTextPlacement([narrative()], {
      createdAt: "2026-12-04",
      storyType: "policy-hearing",
    });
    expect(fails(results)).toEqual([]);
    expect(results[0].detail).toContain("1 media scene");
  });

  it("passes an event story with an opaque media-bottom-bar plate", () => {
    const scene = narrative({
      layout: "media-bottom-bar",
      media: { type: "image", path: "room.jpg", fit: "cover" },
    });
    expect(
      fails(checkTextPlacement([scene], { createdAt: "2026-12-04", storyType: "hearing" })),
    ).toEqual([]);
  });

  it("fails an event story whose copy sits on a blur bed without textSafe", () => {
    const scene = narrative({ id: 7, media: { ...narrative().media, fill: "blur" } });
    const result = checkTextPlacement([scene], {
      createdAt: "2026-12-04",
      storyType: "hearing",
    });
    expect(checks(result)).toContain("Scene 7 copy over media has textSafe evidence");
    expect(checks(result)).toContain("Scene 7 event story keeps copy outside the picture");
  });

  it("lets an event story override with a valid textSafe rect", () => {
    const scene = narrative({
      media: { ...narrative().media, fill: "blur" },
      textPlacement: "lower-third",
      textSafe: SAFE,
    });
    expect(
      fails(checkTextPlacement([scene], { createdAt: "2026-12-04", storyType: "hearing" })),
    ).toEqual([]);
  });

  it("fails a new pack that omits the declaration", () => {
    const result = checkTextPlacement([narrative()], { createdAt: TEXT_PLACEMENT_SINCE });
    expect(checks(result)).toContain("Scene 2 textPlacement is declared");
  });

  it("passes a new pack with a compatible declaration", () => {
    const scene = narrative({ textPlacement: "outside-media" });
    expect(fails(checkTextPlacement([scene], { createdAt: TEXT_PLACEMENT_SINCE }))).toEqual([]);
  });

  it("fails a declaration that contradicts the layout", () => {
    const scene = narrative({ layout: "media-overlay", textPlacement: "outside-media" });
    expect(checks(checkTextPlacement([scene], { createdAt: TEXT_PLACEMENT_SINCE }))).toContain(
      "Scene 2 textPlacement matches its layout",
    );
  });

  it("requires textSafe for a new-pack overlay", () => {
    const scene = narrative({ layout: "media-overlay", textPlacement: "overlay" });
    expect(checks(checkTextPlacement([scene], { createdAt: TEXT_PLACEMENT_SINCE }))).toContain(
      "Scene 2 copy over media has textSafe evidence",
    );
  });

  it("passes a new-pack overlay with textSafe", () => {
    const scene = narrative({
      layout: "media-overlay",
      textPlacement: "overlay",
      textSafe: SAFE,
    });
    expect(fails(checkTextPlacement([scene], { createdAt: TEXT_PLACEMENT_SINCE }))).toEqual([]);
  });

  it("grandfathers an old non-event pack without a declaration", () => {
    const scene = narrative({ layout: "media-overlay" });
    expect(fails(checkTextPlacement([scene], { createdAt: "2026-12-04" }))).toEqual([]);
  });

  it("rejects an unknown placement value", () => {
    const scene = narrative({ textPlacement: "over-the-face" });
    expect(checks(checkTextPlacement([scene], { createdAt: TEXT_PLACEMENT_SINCE }))).toContain(
      "Scene 2 textPlacement is a known value",
    );
  });

  it("passes a full-card declaration on stacked-cards", () => {
    const scene = narrative({ layout: "stacked-cards", textPlacement: "full-card" });
    expect(fails(checkTextPlacement([scene], { createdAt: TEXT_PLACEMENT_SINCE }))).toEqual([]);
  });

  it("checks a contained media-led hook as outside-media", () => {
    const scene = hook({ textPlacement: "outside-media" });
    expect(fails(checkTextPlacement([scene], { createdAt: TEXT_PLACEMENT_SINCE }))).toEqual([]);
  });

  it("checks a square full-width hook as outside-media", () => {
    const scene = hook({
      media: { ...hook().media, square: true, fullWidth: true },
      textPlacement: "outside-media",
    });
    expect(fails(checkTextPlacement([scene], { createdAt: TEXT_PLACEMENT_SINCE }))).toEqual([]);
  });

  it("does not check text-only scenes", () => {
    const scene = narrative({ media: null, textPlacement: "outside-media" });
    expect(checkTextPlacement([scene], { createdAt: TEXT_PLACEMENT_SINCE })).toEqual([]);
  });

  it("does not check a media-only scene with no on-screen copy", () => {
    const scene = narrative({ texts: {} });
    expect(checkTextPlacement([scene], { createdAt: TEXT_PLACEMENT_SINCE })).toEqual([]);
  });
});

describe("regression fixtures (#1750)", () => {
  it("portrait face: an opaque plate below the picture passes an event story", () => {
    const scene = narrative({
      layout: "media-bottom-bar",
      media: { type: "image", path: "face.jpg", fit: "cover" },
    });
    expect(
      fails(checkTextPlacement([scene], { createdAt: "2026-12-04", storyType: "hearing" })),
    ).toEqual([]);
  });

  it("product close-up: a side panel needs no textSafe, an overlay does", () => {
    const side = narrative({ layout: "media-split", textPlacement: "side-panel" });
    expect(fails(checkTextPlacement([side], { createdAt: TEXT_PLACEMENT_SINCE }))).toEqual([]);

    const overlay = narrative({ layout: "media-overlay", textPlacement: "overlay" });
    expect(checks(checkTextPlacement([overlay], { createdAt: TEXT_PLACEMENT_SINCE }))).toContain(
      "Scene 2 copy over media has textSafe evidence",
    );
  });

  it("landscape video: contain + flat keeps the picture and the copy apart", () => {
    const scene = narrative({ textPlacement: "outside-media" });
    expect(fails(checkTextPlacement([scene], { createdAt: TEXT_PLACEMENT_SINCE }))).toEqual([]);
  });

  it("wires the contract into runAllSceneDataChecks", () => {
    const scene = narrative({ layout: "media-overlay", textPlacement: "overlay" });
    const { fail } = runAllSceneDataChecks([scene], null, {
      meta: { createdAt: TEXT_PLACEMENT_SINCE },
    });
    expect(fail.map((r) => r.check)).toContain("Scene 2 copy over media has textSafe evidence");
  });
});
