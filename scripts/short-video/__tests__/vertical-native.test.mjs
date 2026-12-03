import { describe, it, expect } from "vitest";
import { analyzeFrameRgb, decideNativeVertical } from "../lib/vertical-native.mjs";
import { normalizeProbe } from "../lib/vertical-harvest.mjs";

const W = 90;
const H = 160;

function frame(fn) {
  const buffer = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const [r, g, b] = fn(x, y);
      const offset = (y * W + x) * 3;
      buffer[offset] = r;
      buffer[offset + 1] = g;
      buffer[offset + 2] = b;
    }
  }
  return buffer;
}

const busy = (x, y) => {
  const value = (x * 7 + y * 13) % 200;
  return [value, (value * 3) % 255, (value * 5) % 255];
};

describe("analyzeFrameRgb", () => {
  it("sees a full-bleed frame as clean", () => {
    const stats = analyzeFrameRgb(frame(busy), W, H);
    expect(stats.borderShare).toBeLessThan(0.05);
    expect(stats.sideShare).toBeLessThan(0.05);
    expect(stats.embeddedBand).toBe(false);
  });

  it("measures a letterbox matte", () => {
    const letterboxed = frame((x, y) => (y < H * 0.25 || y > H * 0.75 ? [0, 0, 0] : busy(x, y)));
    const stats = analyzeFrameRgb(letterboxed, W, H);
    expect(stats.borderShare).toBeGreaterThan(0.45);
  });

  it("measures a pillarbox matte", () => {
    const pillarboxed = frame((x, y) => (x < W * 0.2 || x > W * 0.8 ? [0, 0, 0] : busy(x, y)));
    const stats = analyzeFrameRgb(pillarboxed, W, H);
    expect(stats.sideShare).toBeGreaterThan(0.35);
  });

  it("flags a low-detail top/bottom around a busy middle as embedded", () => {
    // Smooth horizontal gradients: row std above the flat threshold, edge
    // energy below it — the shape of a 16:9 block on a branded background.
    const embedded = frame((x, y) => {
      if (y < H * 0.3 || y > H * 0.7) {
        const value = 80 + Math.round(x * 0.6 + y * 0.2);
        return [value, value, value];
      }
      return busy(x, y);
    });
    const stats = analyzeFrameRgb(embedded, W, H);
    expect(stats.embeddedBand).toBe(true);
  });
});

describe("decideNativeVertical", () => {
  it("rejects a horizontal container before looking at frames", () => {
    const result = decideNativeVertical({ width: 1920, height: 1080, frames: [] });
    expect(result.native).toBe(false);
    expect(result.reason).toMatch(/not portrait/);
  });

  it("accepts a clean portrait frame set", () => {
    const stats = analyzeFrameRgb(frame(busy), W, H);
    const result = decideNativeVertical({
      width: 720,
      height: 1280,
      frames: [stats, stats, stats],
    });
    expect(result.native).toBe(true);
    expect(result.confidence).toBeGreaterThanOrEqual(0.9);
    expect(result.needsReview).toBe(false);
  });

  it("rejects a portrait container with a letterboxed frame", () => {
    const stats = analyzeFrameRgb(
      frame((x, y) => (y < H * 0.25 || y > H * 0.75 ? [0, 0, 0] : busy(x, y))),
      W,
      H,
    );
    const result = decideNativeVertical({
      width: 720,
      height: 1280,
      frames: [stats, stats, stats],
    });
    expect(result.native).toBe(false);
    expect(result.reason).toMatch(/matte/);
  });

  it("rejects a portrait container with a low-detail embedded band", () => {
    const stats = analyzeFrameRgb(
      frame((x, y) => {
        if (y < H * 0.3 || y > H * 0.7) {
          const value = 80 + Math.round(x * 0.6 + y * 0.2);
          return [value, value, value];
        }
        return busy(x, y);
      }),
      W,
      H,
    );
    const result = decideNativeVertical({
      width: 720,
      height: 1280,
      frames: [stats, stats, stats],
    });
    expect(result.native).toBe(false);
    expect(result.reason).toMatch(/horizontal middle band/);
  });

  it("marks a container-only sample for review instead of pretending certainty", () => {
    const result = decideNativeVertical({ width: 720, height: 1280, frames: [] });
    expect(result.native).toBe(true);
    expect(result.needsReview).toBe(true);
    expect(result.confidence).toBeLessThan(0.5);
  });
});

describe("normalizeProbe", () => {
  it("swaps coded dimensions when rotation is 90 degrees", () => {
    const parsed = {
      streams: [{ width: 1920, height: 1080, side_data_list: [{ rotation: -90 }] }],
      format: { duration: "20.5" },
    };
    expect(normalizeProbe(parsed)).toEqual({ width: 1080, height: 1920, duration: 20.5 });
  });
});
