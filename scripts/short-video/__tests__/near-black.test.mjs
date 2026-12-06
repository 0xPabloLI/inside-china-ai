import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { execFileSync } from "child_process";
import {
  NEAR_BLACK_LUMINANCE,
  evaluateNearBlackCut,
  measureNearBlackCut,
  medianOf,
  nearBlackRatio,
  nearBlackSampleFps,
} from "../lib/near-black.mjs";
import { FFMPEG_BIN, FFPROBE_BIN, binaryUsable } from "../lib/ffmpeg-bins.mjs";

/** Solid-colour PixelBuffer. */
function solid(width, height, r, g, b) {
  const data = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = 255;
  }
  return { data, width, height };
}

/** Left half one colour, right half another. */
function halves(width, height, left, right) {
  const buf = solid(width, height, ...left);
  for (let y = 0; y < height; y++) {
    for (let x = Math.floor(width / 2); x < width; x++) {
      const idx = (width * y + x) * 4;
      buf.data[idx] = right[0];
      buf.data[idx + 1] = right[1];
      buf.data[idx + 2] = right[2];
    }
  }
  return buf;
}

const CANVAS = [10, 10, 20]; // #0a0a14 — luminance ≈ 11.14
const WHITE = [255, 255, 255];

describe("nearBlackRatio", () => {
  it("counts the canvas colour as near-black at the 12/255 threshold", () => {
    expect(nearBlackRatio(solid(80, 80, ...CANVAS))).toBe(1);
  });

  it("returns 0 for a bright frame", () => {
    expect(nearBlackRatio(solid(80, 80, ...WHITE))).toBe(0);
  });

  it("returns the black share for a half-black frame", () => {
    const ratio = nearBlackRatio(halves(80, 80, CANVAS, WHITE));
    expect(ratio).toBeCloseTo(0.5, 1);
  });

  it("respects an explicit threshold", () => {
    // #0a0a14 has luminance ≈ 11.14: black under 12, not under 10.
    expect(nearBlackRatio(solid(40, 40, ...CANVAS), { threshold: 10 })).toBe(0);
    expect(nearBlackRatio(solid(40, 40, ...CANVAS), { threshold: 12 })).toBe(1);
  });

  it("uses 12/255 as the documented default", () => {
    expect(NEAR_BLACK_LUMINANCE).toBe(12);
  });
});

describe("medianOf", () => {
  it("returns the middle value for an odd count", () => {
    expect(medianOf([0.9, 0.1, 0.5])).toBe(0.5);
  });

  it("averages the two middle values for an even count", () => {
    expect(medianOf([0.2, 0.4, 0.6, 0.8])).toBeCloseTo(0.5, 6);
  });

  it("returns 0 for an empty list", () => {
    expect(medianOf([])).toBe(0);
  });
});

describe("nearBlackSampleFps", () => {
  it("turns a duration into a 10-frame interval", () => {
    expect(nearBlackSampleFps(47.1, 10)).toBeCloseTo(0.2123, 3);
    expect(nearBlackSampleFps(40, 10)).toBe(0.25);
  });

  it("throws on a zero-length cut", () => {
    expect(() => nearBlackSampleFps(0)).toThrow(/duration/);
  });
});

describe("evaluateNearBlackCut", () => {
  // #1793 v1: 81–98% per frame, average ~90%.
  const V1 = [0.97, 0.88, 0.9, 0.81, 0.93, 0.89, 0.95, 0.86, 0.9, 0.98];

  // #1793 v4 after the fix: ~72% median.
  const V4 = [0.55, 0.6, 0.72, 0.76, 0.71, 0.68, 0.77, 0.73, 0.66, 0.74];

  it("fails the black-PPT v1 cut on the median", () => {
    const verdict = evaluateNearBlackCut({ ratios: V1 });
    expect(verdict.level).toBe("fail");
    expect(verdict.detail).toContain("median 90%");
  });

  it("passes the fixed v4 cut even though its max frame is 76%", () => {
    // Median (72%) is the judgement: a single dark frame is not the defect.
    expect(evaluateNearBlackCut({ ratios: V4 }).level).toBe("pass");
  });

  it("passes a normal cut whose median sits in the 50s", () => {
    expect(
      evaluateNearBlackCut({ ratios: [0.4, 0.53, 0.61, 0.49, 0.57, 0.52, 0.44, 0.6, 0.5, 0.55] })
        .level,
    ).toBe("pass");
  });

  it("treats exactly 75% as a pass (the ceiling is strict)", () => {
    expect(evaluateNearBlackCut({ ratios: [0.75, 0.75, 0.75] }).level).toBe("pass");
  });

  it("warns, not passes, when fewer than three frames were extracted", () => {
    const verdict = evaluateNearBlackCut({ ratios: [0.9, 0.8] });
    expect(verdict.level).toBe("warn");
    expect(verdict.detail).toContain("not measurable");
  });

  it("downgrades to a warn with the documented waiver", () => {
    const verdict = evaluateNearBlackCut({ ratios: V1, waived: true });
    expect(verdict.level).toBe("warn");
    expect(verdict.detail).toContain("VIDEO_ALLOW_DARK_CUT=1");
  });

  it("reports the per-frame range and sample count", () => {
    const verdict = evaluateNearBlackCut({ ratios: V1 });
    expect(verdict.detail).toContain("10 frames");
    expect(verdict.detail).toContain("range 81–98%");
  });
});

const ffmpegReady = binaryUsable(FFMPEG_BIN) && binaryUsable(FFPROBE_BIN);

describe.skipIf(!ffmpegReady)("measureNearBlackCut (real ffmpeg)", () => {
  let dir;
  let blackVideo;
  let halfVideo;

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), "near-black-test-"));
    blackVideo = join(dir, "black.mp4");
    halfVideo = join(dir, "half.mp4");
    execFileSync(FFMPEG_BIN, [
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      "color=c=black:s=320x568:d=4",
      "-pix_fmt",
      "yuv420p",
      "-y",
      blackVideo,
    ]);
    // Left half canvas, right half white: the ratio should land near 50%.
    execFileSync(FFMPEG_BIN, [
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      "color=c=black:s=320x568:d=4",
      "-vf",
      "drawbox=x=160:y=0:w=160:h=568:color=white:t=fill",
      "-pix_fmt",
      "yuv420p",
      "-y",
      halfVideo,
    ]);
  });

  afterAll(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
  });

  it("measures an all-black cut as ~100% near-black and fails it", () => {
    const measurement = measureNearBlackCut({ videoPath: blackVideo, sampleCount: 8 });
    expect(measurement.frames).toBe(8);
    expect(measurement.median).toBeGreaterThan(0.95);
    expect(evaluateNearBlackCut({ ratios: measurement.ratios }).level).toBe("fail");
  });

  it("measures a half-black frame near 50%", () => {
    const measurement = measureNearBlackCut({ videoPath: halfVideo, sampleCount: 8 });
    expect(measurement.median).toBeGreaterThan(0.4);
    expect(measurement.median).toBeLessThan(0.6);
    expect(evaluateNearBlackCut({ ratios: measurement.ratios }).level).toBe("pass");
  });
});
