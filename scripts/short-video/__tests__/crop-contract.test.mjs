/**
 * Landscape crop contract (#1696 Phase 3).
 *
 * A 16:9 picture rendered as `fit: "cover"` into a 9:16 frame keeps only 31.6%
 * of its width; in the 1080×1206 media band it keeps about 50%. The pipeline
 * already routes auto-sourced landscape media to `contain` (#963) and forces
 * landscape motion evidence to `media-first` (#1625), but a hand-authored
 * `cover` still ships a picture whose subject is cut. This gate makes the
 * default explicit: a landscape evidence picture that loses more than 40% of
 * its width is a WARN on legacy packs and a FAIL on packs authored after the
 * gate lands, unless `meta.cropExemptions` records a human-confirmed safe
 * region.
 */
import { describe, it, expect } from "vitest";
import { checkCropContract, MAX_LANDSCAPE_CROP_PCT } from "../lib/crop-contract.mjs";

const scene = (patch = {}) => ({
  id: 5,
  visualType: "narrative",
  layout: "media-bottom-bar",
  mediaRole: "evidence",
  media: { type: "image", path: "assets/picture.jpg", fit: "cover" },
  ...patch,
});

const dims = (id, width, height) => ({ [id]: { width, height } });
const rows = (results, check = "Landscape source crop contract") =>
  results.filter((r) => r.check === check);

describe("landscape crop contract", () => {
  it("fails a 16:9 evidence image cover-cropped into the media band", () => {
    const results = checkCropContract([scene()], {
      meta: { createdAt: "2026-12-05" },
      mediaDimensions: dims(5, 1920, 1080),
    });
    const [row] = rows(results);
    expect(row.level).toBe("fail");
    expect(row.detail).toContain("source_orientation=landscape");
    expect(row.detail).toContain("crop_mode=cover");
    expect(row.detail).toContain("crop_area_pct=49.6");
  });

  it("fails a 16:9 evidence image on a fullscreen scene", () => {
    const results = checkCropContract(
      [
        scene({
          media: { type: "image", path: "assets/picture.jpg", fit: "cover", mode: "fullscreen" },
        }),
      ],
      { meta: { createdAt: "2026-12-05" }, mediaDimensions: dims(5, 1920, 1080) },
    );
    const [row] = rows(results);
    expect(row.level).toBe("fail");
    expect(row.detail).toContain("crop_area_pct=68.4");
  });

  it("passes a contained picture", () => {
    const results = checkCropContract(
      [scene({ media: { type: "image", path: "assets/picture.jpg", fit: "contain" } })],
      { meta: { createdAt: "2026-12-05" }, mediaDimensions: dims(5, 1920, 1080) },
    );
    expect(results.filter((r) => r.level === "fail")).toHaveLength(0);
  });

  it("leaves background pictures alone", () => {
    const results = checkCropContract([scene({ mediaRole: "background" })], {
      meta: { createdAt: "2026-12-05" },
      mediaDimensions: dims(5, 1920, 1080),
    });
    expect(results).toHaveLength(0);
  });

  it("leaves portrait pictures alone", () => {
    const results = checkCropContract([scene()], {
      meta: { createdAt: "2026-12-05" },
      mediaDimensions: dims(5, 1080, 1920),
    });
    expect(results).toHaveLength(0);
  });

  it("leaves square pictures alone", () => {
    const results = checkCropContract([scene()], {
      meta: { createdAt: "2026-12-05" },
      mediaDimensions: dims(5, 1080, 1080),
    });
    expect(results).toHaveLength(0);
  });

  it("warns on a legacy pack instead of failing it", () => {
    const results = checkCropContract([scene()], {
      meta: { createdAt: "2026-12-04" },
      mediaDimensions: dims(5, 1920, 1080),
    });
    expect(rows(results)[0].level).toBe("warn");
  });

  it("accepts a 4:3 picture in the media band (crop below the threshold)", () => {
    const results = checkCropContract([scene()], {
      meta: { createdAt: "2026-12-05" },
      mediaDimensions: dims(5, 1440, 1080),
    });
    expect(results.filter((r) => r.level === "fail")).toHaveLength(0);
    expect(MAX_LANDSCAPE_CROP_PCT).toBe(40);
  });

  it("fails a 4:3 picture on a fullscreen scene", () => {
    const results = checkCropContract(
      [
        scene({
          media: { type: "image", path: "assets/picture.jpg", fit: "cover", mode: "fullscreen" },
        }),
      ],
      { meta: { createdAt: "2026-12-05" }, mediaDimensions: dims(5, 1440, 1080) },
    );
    expect(rows(results)[0].level).toBe("fail");
    expect(rows(results)[0].detail).toContain("crop_area_pct=57.8");
  });

  it("passes an explicit human-confirmed exception", () => {
    const results = checkCropContract([scene()], {
      meta: {
        createdAt: "2026-12-05",
        cropExemptions: { 5: "safe region x 0.20-0.72 confirmed by user 2026-12-05" },
      },
      mediaDimensions: dims(5, 1920, 1080),
    });
    const [row] = rows(results);
    expect(row.level).toBe("pass");
    expect(row.detail).toContain("safe region x 0.20-0.72");
  });

  it("fails an empty exception instead of silently exempting", () => {
    const results = checkCropContract([scene()], {
      meta: { createdAt: "2026-12-05", cropExemptions: { 5: "   " } },
      mediaDimensions: dims(5, 1920, 1080),
    });
    const [row] = rows(results);
    expect(row.level).toBe("fail");
    expect(row.detail).toContain("cropExemptions");
  });

  it("does not duplicate the landscape motion-evidence gate", () => {
    const results = checkCropContract(
      [
        scene({
          media: { type: "video", path: "assets/clip.mp4", fit: "cover" },
        }),
      ],
      { meta: { createdAt: "2026-12-05" }, mediaDimensions: dims(5, 1920, 1080) },
    );
    expect(rows(results)).toHaveLength(0);
  });

  it("ignores card mode (not a full-bleed window)", () => {
    const results = checkCropContract(
      [scene({ media: { type: "image", path: "assets/picture.jpg", fit: "cover", mode: "card" } })],
      { meta: { createdAt: "2026-12-05" }, mediaDimensions: dims(5, 1920, 1080) },
    );
    expect(rows(results)).toHaveLength(0);
  });

  it("ignores media-first (contain band)", () => {
    const results = checkCropContract(
      [
        scene({
          layout: "media-first",
          media: { type: "image", path: "assets/picture.jpg", fit: "cover" },
        }),
      ],
      { meta: { createdAt: "2026-12-05" }, mediaDimensions: dims(5, 1920, 1080) },
    );
    expect(rows(results)).toHaveLength(0);
  });
});
