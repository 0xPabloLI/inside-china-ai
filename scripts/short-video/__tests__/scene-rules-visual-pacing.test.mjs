/**
 * Contain-band coverage + whole-cut pace spread (2026-12-06).
 *
 * Both gates answer the same complaint from v1 of ai-pace-pushback: every
 * scene was legal on its own, the cut was still bad. The first asks whether a
 * contained capture fills the evidence window it is given; the second asks
 * whether seven scenes read at one pace.
 */
import { describe, it, expect, afterEach } from "vitest";
import { checkContainBandCoverage, checkPacingSpread } from "../lib/scene-rules.mjs";

const mediaScene = (media, id = 2) => ({
  id,
  visualType: "narrative",
  layout: "media-bottom-bar",
  media: { type: "image", mode: "card", fit: "contain", path: "assets/x.png", ...media },
});

describe("checkContainBandCoverage", () => {
  const dims = (width, height) => ({ 2: { width, height } });

  it("fails a wide capture that leaves most of the card bare", () => {
    // 1416×482 = 2.94:1 → 279px of 594 = 47%
    const rows = checkContainBandCoverage([mediaScene({})], {
      mediaDimensions: dims(1416, 482),
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].level).toBe("fail");
    expect(rows[0].detail).toContain("47%");
    expect(rows[0].fix).toContain('fill: "blur"');
  });

  it("passes the same capture once it declares a blur bed", () => {
    const rows = checkContainBandCoverage([mediaScene({ fill: "blur" })], {
      mediaDimensions: dims(1416, 482),
    });
    expect(rows).toHaveLength(0);
  });

  it("passes a 16:9 still (78% coverage) without a bed", () => {
    const rows = checkContainBandCoverage([mediaScene({})], {
      mediaDimensions: dims(1600, 900),
    });
    expect(rows).toHaveLength(0);
  });

  it("skips when the file has not been measured yet", () => {
    expect(checkContainBandCoverage([mediaScene({})], { mediaDimensions: null })).toHaveLength(0);
  });

  it("does not judge layouts outside media-bottom-bar", () => {
    const scene = mediaScene({});
    scene.layout = "stacked-cards";
    expect(checkContainBandCoverage([scene], { mediaDimensions: dims(1416, 482) })).toHaveLength(0);
  });
});

describe("checkPacingSpread", () => {
  const scene = (id, voiceover) => ({ id, voiceover });

  afterEach(() => {
    delete process.env.VIDEO_ALLOW_PACE_SPREAD;
  });

  it("fails the v1 shape: one 209 WPM scene among slow neighbours", () => {
    const scenes = [
      scene(1, "one two three four five six seven eight nine ten"),
      scene(2, "one two three four five six seven eight nine ten"),
      scene(3, "one two three four five six seven eight nine ten"),
      scene(
        4,
        "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen",
      ),
    ];
    // 16 words in 4.6s = 209 WPM; 10 words in 5.8s = 103 WPM
    const durations = [
      { sceneId: 1, duration: 5.8 },
      { sceneId: 2, duration: 5.8 },
      { sceneId: 3, duration: 5.8 },
      { sceneId: 4, duration: 4.6 },
    ];
    const rows = checkPacingSpread(scenes, { sceneDurations: durations });
    expect(rows.some((row) => row.level === "fail" && row.detail.includes("209 WPM"))).toBe(true);
    expect(rows.some((row) => row.detail.includes("spread"))).toBe(true);
  });

  it("passes a cut that sits inside the band", () => {
    const scenes = [1, 2, 3, 4].map((id) =>
      scene(id, "one two three four five six seven eight nine ten"),
    );
    const durations = [1, 2, 3, 4].map((sceneId) => ({ sceneId, duration: 5.0 }));
    const rows = checkPacingSpread(scenes, { sceneDurations: durations });
    expect(rows).toHaveLength(1);
    expect(rows[0].level).toBe("pass");
    expect(rows[0].detail).toContain("120–120 WPM");
  });

  it("is a no-op before durations exist", () => {
    expect(checkPacingSpread([scene(1, "a b c d e f")], { sceneDurations: null })).toHaveLength(0);
  });

  it("honours the documented waiver", () => {
    process.env.VIDEO_ALLOW_PACE_SPREAD = "1";
    const scenes = [1, 2, 3].map((id) =>
      scene(id, "one two three four five six seven eight nine ten"),
    );
    const durations = [
      { sceneId: 1, duration: 5.0 },
      { sceneId: 2, duration: 2.0 },
      { sceneId: 3, duration: 5.0 },
    ];
    expect(checkPacingSpread(scenes, { sceneDurations: durations })).toHaveLength(0);
  });
});
