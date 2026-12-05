import { describe, expect, it } from "vitest";
import { TEXT_PLACEMENT_SINCE } from "../lib/text-placement.mjs";
import {
  checkTextSafeGeometry,
  focalPointOnCanvas,
  pictureContainer,
} from "../lib/text-safe-geometry.mjs";
import { CANVAS } from "../lib/safe-zones.mjs";

const mediaFirst = (patch = {}) => ({
  id: 2,
  visualType: "narrative",
  layout: "media-first",
  mediaRole: "evidence",
  media: {
    type: "image",
    path: "chart.png",
    fit: "contain",
    fill: "blur",
  },
  textPlacement: "lower-third",
  textSafe: { rect: { x: 0, y: 0.52, width: 1, height: 0.12 }, source: "manual" },
  texts: { result: "ON-DEMAND" },
  ...patch,
});

const overlay = (patch = {}) => ({
  id: 7,
  visualType: "narrative",
  layout: "media-overlay",
  mediaRole: "evidence",
  media: { type: "image", path: "face.jpg", fit: "cover", cropFocus: { x: 0.5, y: 0.5 } },
  textPlacement: "overlay",
  textSafe: { rect: { x: 0.3, y: 0.4, width: 0.4, height: 0.2 }, source: "manual" },
  texts: { result: "RACK LEAK" },
  ...patch,
});

const fails = (results) => results.filter((r) => r.level === "fail");
const warns = (results) => results.filter((r) => r.level === "warn");
const checks = (results) => results.map((r) => r.check);

describe("pictureContainer / focalPointOnCanvas", () => {
  it("maps cropFocus to the same normalized position inside a cover container", () => {
    const point = focalPointOnCanvas(overlay());
    expect(point.x).toBeCloseTo(CANVAS.width / 2, 5);
    expect(point.y).toBeCloseTo(CANVAS.height / 2, 5);
  });

  it("does not judge a contained picture's focal point", () => {
    expect(focalPointOnCanvas(mediaFirst())).toBeNull();
  });

  it("gives media-first the full canvas and media-split the left half", () => {
    expect(pictureContainer(mediaFirst())).toEqual({
      x: 0,
      y: 0,
      width: CANVAS.width,
      height: CANVAS.height,
    });
    const split = mediaFirst({ layout: "media-split", textPlacement: "side-panel" });
    expect(pictureContainer(split).width).toBe(CANVAS.width / 2);
  });
});

describe("checkTextSafeGeometry (#1750 v1.1)", () => {
  it("passes a lower-third rect that covers the media-first plate", () => {
    expect(
      fails(checkTextSafeGeometry([mediaFirst()], { createdAt: TEXT_PLACEMENT_SINCE })),
    ).toEqual([]);
  });

  it("fails the Apexio shape: rect in the subtitle lane, copy at 0.52–0.63", () => {
    const scene = mediaFirst({
      textSafe: { rect: { x: 0, y: 0.7, width: 1, height: 0.3 }, source: "manual" },
    });
    const result = checkTextSafeGeometry([scene], { createdAt: TEXT_PLACEMENT_SINCE });
    expect(checks(result)).toContain("Scene 2 textSafe rect covers the copy band");
    expect(fails(result)[0].detail).toContain("media-first plate");
  });

  it("warns instead of failing on a legacy pack", () => {
    const scene = mediaFirst({
      textSafe: { rect: { x: 0, y: 0.7, width: 1, height: 0.3 }, source: "manual" },
    });
    const result = checkTextSafeGeometry([scene], { createdAt: "2026-12-04" });
    expect(fails(result)).toEqual([]);
    expect(warns(result).map((r) => r.check)).toContain(
      "Scene 2 textSafe rect covers the copy band",
    );
  });

  it("fails an overlay whose safe rect contains the focal point", () => {
    const result = checkTextSafeGeometry([overlay()], { createdAt: TEXT_PLACEMENT_SINCE });
    expect(checks(result)).toContain("Scene 7 textSafe rect excludes the declared focal point");
  });

  it("passes an overlay whose safe rect avoids the focal point", () => {
    const scene = overlay({
      textSafe: { rect: { x: 0.05, y: 0.7, width: 0.9, height: 0.25 }, source: "manual" },
    });
    expect(fails(checkTextSafeGeometry([scene], { createdAt: TEXT_PLACEMENT_SINCE }))).toEqual([]);
  });

  it("skips scenes without a valid textSafe (v1 owns that report)", () => {
    const scene = mediaFirst({ textSafe: undefined });
    expect(checkTextSafeGeometry([scene], { createdAt: TEXT_PLACEMENT_SINCE })).toEqual([]);
  });

  it("skips copy-outside placements", () => {
    const scene = mediaFirst({
      media: { type: "image", path: "chart.png", fit: "contain", fill: "flat" },
      textPlacement: "outside-media",
      textSafe: undefined,
    });
    expect(checkTextSafeGeometry([scene], { createdAt: TEXT_PLACEMENT_SINCE })).toEqual([]);
  });

  it("reports a pass row when the declared geometry matches", () => {
    const result = checkTextSafeGeometry([mediaFirst()], { createdAt: TEXT_PLACEMENT_SINCE });
    expect(result[0].level).toBe("pass");
    expect(result[0].detail).toContain("1 on-media scene");
  });
});
