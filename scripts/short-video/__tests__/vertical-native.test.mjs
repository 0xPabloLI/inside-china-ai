import { describe, it, expect } from "vitest";
import {
  NATIVE_THRESHOLDS,
  analyzeFrameRgb,
  decideNativeVertical,
} from "../lib/vertical-native.mjs";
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

  it("measures the boundary jump of a hard letterbox", () => {
    const letterboxed = frame((x, y) => (y < H * 0.25 || y > H * 0.75 ? [0, 0, 0] : busy(x, y)));
    const stats = analyzeFrameRgb(letterboxed, W, H);
    expect(stats.borderShare).toBeGreaterThan(0.45);
    expect(stats.topBoundaryDelta).toBeGreaterThan(24);
    expect(stats.bottomBoundaryDelta).toBeGreaterThan(24);
  });

  it("keeps a soft flat background below the hard-edge mark", () => {
    // A flat sky above a textured scene whose row mean is similar: the band is
    // just as flat as a letterbox, but the transition does not jump.
    const textured = (x, y) => {
      const value = 150 + ((x * 7 + y * 13) % 60);
      return [value, value, value];
    };
    const sky = frame((x, y) => {
      if (y < 24 || y >= H - 24) return [180, 180, 180];
      return textured(x, y);
    });
    const stats = analyzeFrameRgb(sky, W, H);
    expect(stats.borderShare).toBeGreaterThan(0.25);
    expect(stats.topBoundaryDelta).toBeLessThan(24);
    expect(stats.bottomBoundaryDelta).toBeLessThan(24);
  });
});

describe("decideNativeVertical", () => {
  it("ships the 2C-2 regression package as the default", () => {
    expect(NATIVE_THRESHOLDS).toMatchObject({
      frameAggregation: "majority",
      maxBorderShare: 0.3,
      cleanBorderShare: 0.16,
      embeddedAction: "review",
      flatSceneException: true,
      softBoundaryMax: 16,
      mixedFrameAction: "review",
    });
  });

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

  it("defers a portrait container with a low-detail embedded band", () => {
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
    expect(result.native).toBe(true);
    expect(result.needsReview).toBe(true);
    expect(result.band).toBe("review");
    const legacy = decideNativeVertical({
      width: 720,
      height: 1280,
      frames: [stats, stats, stats],
      thresholds: { embeddedAction: "reject" },
    });
    expect(legacy.native).toBe(false);
    expect(legacy.reason).toMatch(/horizontal middle band/);
  });

  it("marks a container-only sample for review instead of pretending certainty", () => {
    const result = decideNativeVertical({ width: 720, height: 1280, frames: [] });
    expect(result.native).toBe(true);
    expect(result.needsReview).toBe(true);
    expect(result.confidence).toBeLessThan(0.5);
  });

  it("honours an injected matte ceiling without changing the default", () => {
    // Pillarbox: the top/bottom bands stay busy, so the embedded rule does not
    // fire and the matte ceiling is the only thing under test.
    const stats = analyzeFrameRgb(
      frame((x, y) => (x < W * 0.2 || x >= W * 0.8 ? [0, 0, 0] : busy(x, y))),
      W,
      H,
    );
    const strict = decideNativeVertical({
      width: 720,
      height: 1280,
      frames: [stats, stats, stats],
    });
    expect(strict.native).toBe(false);
    expect(strict.band).toBe("reject");
    const loose = decideNativeVertical({
      width: 720,
      height: 1280,
      frames: [stats, stats, stats],
      thresholds: { maxBorderShare: 0.55 },
    });
    expect(loose.native).toBe(true);
    expect(loose.band).toBe("review");
    expect(loose.needsReview).toBe(true);
  });

  it("can reject an embedded band when the legacy action is requested", () => {
    const embedded = frame((x, y) => {
      if (y < H * 0.3 || y > H * 0.7) {
        const value = 80 + Math.round(x * 0.6 + y * 0.2);
        return [value, value, value];
      }
      return busy(x, y);
    });
    const stats = analyzeFrameRgb(embedded, W, H);
    const review = decideNativeVertical({
      width: 720,
      height: 1280,
      frames: [stats, stats, stats],
    });
    expect(review.native).toBe(true);
    expect(review.needsReview).toBe(true);
    expect(review.band).toBe("review");
    const reject = decideNativeVertical({
      width: 720,
      height: 1280,
      frames: [stats, stats, stats],
      thresholds: { embeddedAction: "reject" },
    });
    expect(reject.native).toBe(false);
  });

  it("reads a large soft flat band as a scene instead of a matte by default", () => {
    const textured = (x, y) => {
      const value = 150 + ((x * 7 + y * 13) % 60);
      return [value, value, value];
    };
    const soft = analyzeFrameRgb(
      frame((x, y) => (y < 40 || y >= H - 40 ? [180, 180, 180] : textured(x, y))),
      W,
      H,
    );
    expect(soft.borderShare).toBeGreaterThan(0.45);
    const scene = decideNativeVertical({ width: 720, height: 1280, frames: [soft, soft, soft] });
    expect(scene.native).toBe(true);
    expect(scene.band).toBe("review");
    const legacy = decideNativeVertical({
      width: 720,
      height: 1280,
      frames: [soft, soft, soft],
      thresholds: { flatSceneException: false },
    });
    expect(legacy.native).toBe(false);
  });

  it("reads a one-frame title insert as mixed framing, not clean", () => {
    const matte = analyzeFrameRgb(
      frame((x, y) => (y < H * 0.25 || y > H * 0.75 ? [0, 0, 0] : busy(x, y))),
      W,
      H,
    );
    const clean = analyzeFrameRgb(
      frame((x, y) => [(x + y) % 200, (x * 2) % 200, (y * 2) % 200]),
      W,
      H,
    );
    const worstCase = decideNativeVertical({
      width: 720,
      height: 1280,
      frames: [clean, matte, clean],
      thresholds: { frameAggregation: "max", maxBorderShare: 0.16, cleanBorderShare: 0.08 },
    });
    expect(worstCase.native).toBe(false);
    const majority = decideNativeVertical({
      width: 720,
      height: 1280,
      frames: [clean, matte, clean],
      thresholds: { frameAggregation: "majority" },
    });
    expect(majority.native).toBe(true);
    expect(majority.band).toBe("review");
    expect(majority.reason).toMatch(/mixed framing/);
    expect(majority.evidence.maxFrameShare).toBeGreaterThan(0.45);
    const unguarded = decideNativeVertical({
      width: 720,
      height: 1280,
      frames: [clean, matte, clean],
      thresholds: { frameAggregation: "majority", mixedFrameAction: "off" },
    });
    expect(unguarded.band).toBe("clean");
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
