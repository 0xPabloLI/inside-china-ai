import { describe, expect, it } from "vitest";
import {
  checkMotionFloor,
  checkMotionFloorPreflight,
  MOTION_FLOOR_START,
} from "../lib/motion-floor.mjs";

const stills = [
  { id: 1, media: { type: "image", path: "a.jpg" } },
  { id: 2, media: { type: "image", path: "b.jpg" } },
  { id: 3, media: null },
];

const motion = [...stills, { id: 4, media: { type: "video", path: "clip.mp4" } }];

const newPolicy = {
  createdAt: MOTION_FLOOR_START,
  storySpine: { storyType: "export-control-policy" },
  videoFit: 2,
  keyEntities: { people: ["jensen-huang"] },
};

function failures(results) {
  return results.filter((r) => r.level === "fail").map((r) => r.check);
}

describe("checkMotionFloor", () => {
  it("does not retroactively judge a pack created before the floor", () => {
    expect(
      checkMotionFloor(stills, {
        ...newPolicy,
        createdAt: "2026-12-11",
      }),
    ).toEqual([]);
  });

  it("compares the calendar date, not the UTC instant", () => {
    expect(
      failures(
        checkMotionFloor(stills, {
          ...newPolicy,
          createdAt: "2026-12-12T00:00:00+08:00",
        }),
      ),
    ).toContain("Motion-required story records a video search");
  });

  it("fails a new policy pack that binds only stills and records no search", () => {
    const checks = failures(checkMotionFloor(stills, newPolicy));
    expect(checks).toContain("Motion-required story records a video search");
    expect(checks).toContain("Motion-required story accepts the gap with a reason");
  });

  it("passes a new policy pack with a bound video scene", () => {
    const results = checkMotionFloor(motion, newPolicy);
    expect(failures(results)).toEqual([]);
    expect(results[0].detail).toContain("bound video scene");
  });

  it("passes a still-only pack only when both search evidence and a gap reason exist", () => {
    const results = checkMotionFloor(stills, {
      ...newPolicy,
      motionSearch: {
        searched: [
          { query: "Jensen Huang Nvidia hearing China chips", platform: "youtube", candidates: 8 },
        ],
        acceptedGap:
          "The 2026-12-10 hearing was closed-door; no licensable clip of that day exists.",
      },
    });
    expect(failures(results)).toEqual([]);
    expect(results[0].detail).toContain("1 search record");
  });

  it("still fails when a search is recorded but the gap has no reason", () => {
    const checks = failures(
      checkMotionFloor(stills, {
        ...newPolicy,
        motionSearch: { searched: [{ query: "Jensen Huang Nvidia", platform: "youtube" }] },
      }),
    );
    expect(checks).toEqual(["Motion-required story accepts the gap with a reason"]);
  });

  it("preflight downgrades the hard gate to warnings", () => {
    const results = checkMotionFloorPreflight(stills, newPolicy);
    expect(results).toHaveLength(2);
    expect(results.every((row) => row.level === "warn")).toBe(true);
    expect(results[0].check).toBe("Motion floor (pre-generation)");
    expect(results[0].detail).toContain("hard gate runs at Step 1.6");
  });

  it("matches the news vocabulary used by real packs", () => {
    for (const storyType of ["phenomenon", "release", "event", "research-breakthrough"]) {
      expect(
        failures(
          checkMotionFloor(stills, {
            ...newPolicy,
            storySpine: { storyType },
            keyEntities: { people: [] },
          }),
        ),
      ).toContain("Motion-required story records a video search");
    }
  });

  it("reads storySpine.storyType as well as meta.storyType", () => {
    expect(
      failures(
        checkMotionFloor(stills, {
          ...newPolicy,
          storySpine: undefined,
          storyType: "policy-hearing",
        }),
      ),
    ).toContain("Motion-required story records a video search");
    expect(
      checkMotionFloor(stills, {
        ...newPolicy,
        storySpine: { storyType: "product-launch" },
        storyType: "",
        keyEntities: { people: [] },
      }),
    ).toEqual([]);
  });

  it("requires motion for a people-led pack with videoFit >= 3", () => {
    expect(
      failures(
        checkMotionFloor(stills, {
          createdAt: "2026-12-12",
          storySpine: { storyType: "product-launch" },
          videoFit: 4,
          keyEntities: { people: ["jensen-huang"] },
        }),
      ),
    ).toContain("Motion-required story records a video search");
  });

  it("ignores a video media entry with no path", () => {
    const checks = failures(
      checkMotionFloor(
        [
          { id: 1, media: { type: "video", path: "" } },
          { id: 2, media: { type: "image", path: "a.jpg" } },
        ],
        newPolicy,
      ),
    );
    expect(checks).toContain("Motion-required story records a video search");
  });
});
