/**
 * Motion-evidence layout contract (#1625, 2026-11-29).
 *
 * A 16:9 evidence video authored as `media-bottom-bar` + `mode: "card"` renders
 * in the 820-wide card: the picture owns ~24% of the frame and reads as a
 * thumbnail. The media-first layout exists (#1524); this gate makes it the
 * contract for landscape motion evidence.
 *
 * In scope: narrative + video + evidence + landscape (>= 1.5:1).
 * Out of scope: portrait / 4:3 motion (separate decision), images and charts
 * (a card is the correct window for a screenshot), legacy packs (WARN by
 * meta.createdAt), and explicit `meta.mediaLayoutExemptions` reasons.
 */
import { describe, it, expect } from "vitest";
import { checkMotionEvidenceLayout } from "../lib/scene-rules.mjs";

const scene = (patch = {}) => ({
  id: 3,
  visualType: "narrative",
  layout: "media-bottom-bar",
  mediaRole: "evidence",
  media: {
    type: "video",
    path: "assets/demo.mp4",
    fit: "contain",
    mode: "card",
  },
  texts: { company: "AIRPORT + 747", result: "BUILT FROM CODE" },
  ...patch,
});

const dims = (id, width, height) => ({ [id]: { width, height } });
const levelOf = (results, check) => results.find((r) => r.check === check)?.level;

describe("motion evidence layout", () => {
  it("fails a landscape 16:9 evidence video on a card", () => {
    const results = checkMotionEvidenceLayout([scene()], {
      meta: { createdAt: "2026-11-29" },
      mediaDimensions: dims(3, 1920, 1080),
    });
    expect(levelOf(results, "video evidence on card")).toBe("fail");
  });

  it("fails a landscape evidence video that is not media-first", () => {
    const results = checkMotionEvidenceLayout(
      [scene({ layout: "media-split", media: { type: "video", path: "assets/demo.mp4" } })],
      { meta: { createdAt: "2026-11-29" }, mediaDimensions: dims(3, 1920, 1080) },
    );
    expect(levelOf(results, "motion evidence not full-bleed")).toBe("fail");
  });

  it("passes the same clip once it is media-first", () => {
    const results = checkMotionEvidenceLayout(
      [
        scene({
          layout: "media-first",
          media: {
            type: "video",
            path: "assets/demo.mp4",
            fit: "contain",
            fill: "blur",
          },
        }),
      ],
      { meta: { createdAt: "2026-11-29" }, mediaDimensions: dims(3, 1920, 1080) },
    );
    expect(results.filter((r) => r.level === "fail")).toHaveLength(0);
  });

  it("grandfathers old packs to a warning", () => {
    const results = checkMotionEvidenceLayout([scene()], {
      meta: { createdAt: "2026-11-20" },
      mediaDimensions: dims(3, 1920, 1080),
    });
    expect(levelOf(results, "video evidence on card")).toBe("warn");
  });

  it("leaves images and charts on a card alone", () => {
    const results = checkMotionEvidenceLayout(
      [scene({ media: { type: "image", path: "assets/chart.jpg", mode: "card" } })],
      { meta: { createdAt: "2026-11-29" }, mediaDimensions: dims(3, 1920, 1080) },
    );
    expect(results.filter((r) => r.level === "fail")).toHaveLength(0);
  });

  it("leaves portrait / 4:3 motion out of scope", () => {
    const portrait = checkMotionEvidenceLayout([scene()], {
      meta: { createdAt: "2026-11-29" },
      mediaDimensions: dims(3, 1080, 1920),
    });
    expect(portrait.filter((r) => r.level === "fail")).toHaveLength(0);

    const fourThree = checkMotionEvidenceLayout([scene()], {
      meta: { createdAt: "2026-11-29" },
      mediaDimensions: dims(3, 1440, 1080),
    });
    expect(fourThree.filter((r) => r.level === "fail")).toHaveLength(0);
  });

  it("honours an explicit exemption with its reason", () => {
    const results = checkMotionEvidenceLayout([scene()], {
      meta: {
        createdAt: "2026-11-29",
        mediaLayoutExemptions: { 3: "the phone-screen capture is intentionally a card" },
      },
      mediaDimensions: dims(3, 1920, 1080),
    });
    expect(results.filter((r) => r.level === "fail")).toHaveLength(0);
    expect(results.some((r) => r.detail.includes("phone-screen capture"))).toBe(true);
  });

  it("stays silent when no probe is available", () => {
    expect(checkMotionEvidenceLayout([scene()], { meta: { createdAt: "2026-11-29" } })).toEqual([]);
  });
});
