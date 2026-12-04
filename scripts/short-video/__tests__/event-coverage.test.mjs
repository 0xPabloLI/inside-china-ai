import { describe, expect, it } from "vitest";
import { checkEventCoverage } from "../lib/event-coverage.mjs";

const scenes = [
  { id: 1, media: { type: "video", path: "a.mp4" } },
  { id: 2, media: { type: "video", path: "b.mp4" } },
  { id: 3, media: { type: "image", path: "c.jpg" } },
  { id: 4, media: null },
];

const base = {
  minDistinctShots: 3,
  shots: [
    { scene: 1, label: "arrival" },
    { scene: 1, label: "swearing-in" },
    { scene: 2, label: "questioner" },
  ],
};

function checks(results) {
  return results.filter((r) => r.level === "fail").map((r) => r.check);
}

describe("checkEventCoverage", () => {
  it("does nothing when a non-event pack has no eventCoverage", () => {
    expect(checkEventCoverage(scenes, {})).toEqual([]);
  });

  it("fails when a long-event story type has no eventCoverage", () => {
    const results = checkEventCoverage(scenes, {
      storyType: "policy-hearing",
      scenePlan: { maxDurationSec: 40 },
    });
    expect(checks(results)).toEqual(["Event coverage is declared for an event story"]);
  });

  it("does not require a shot map for a product launch", () => {
    expect(
      checkEventCoverage(scenes, {
        storyType: "product-launch",
        scenePlan: { maxDurationSec: 40 },
      }),
    ).toEqual([]);
  });

  it("passes when every motion scene is mapped and labels are distinct", () => {
    const results = checkEventCoverage(scenes, { eventCoverage: base });
    expect(checks(results)).toEqual([]);
    expect(results[0].detail).toContain("3 shots");
  });

  it("fails when two shots reuse one label", () => {
    const eventCoverage = {
      ...base,
      shots: [
        { scene: 1, label: "arrival" },
        { scene: 1, label: "arrival" },
        { scene: 2, label: "questioner" },
      ],
    };
    expect(checks(checkEventCoverage(scenes, { eventCoverage }))).toContain(
      'Event coverage label "arrival" is unique',
    );
  });

  it("fails when a motion scene is left out of the shot map", () => {
    const eventCoverage = {
      ...base,
      shots: [
        { scene: 2, label: "questioner" },
        { scene: 2, label: "reaction" },
        { scene: 2, label: "follow-up" },
      ],
    };
    expect(checks(checkEventCoverage(scenes, { eventCoverage }))).toContain(
      "Event coverage includes motion scene 1",
    );
  });

  it("fails when the declared minimum is not met", () => {
    const eventCoverage = {
      kind: "hearing",
      minDistinctShots: 4,
      shots: [
        { scene: 1, label: "arrival" },
        { scene: 1, label: "swearing-in" },
        { scene: 2, label: "questioner" },
      ],
    };
    expect(checks(checkEventCoverage(scenes, { eventCoverage }))).toContain(
      "Event coverage has ≥4 distinct shots",
    );
  });

  it("fails when a shot points at a still or a missing scene", () => {
    const eventCoverage = {
      ...base,
      shots: [
        { scene: 1, label: "arrival" },
        { scene: 2, label: "questioner" },
        { scene: 3, label: "capitol" },
      ],
    };
    expect(checks(checkEventCoverage(scenes, { eventCoverage }))).toContain(
      "Event coverage shot 3 points at a motion scene",
    );
  });
});
