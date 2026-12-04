import { describe, it, expect } from "vitest";
import {
  BOUNDARY_HARD_DELTA,
  VARIANT_DEFS,
  classifyFlatBackground,
  classifyFlatFrame,
  confusionFor,
  evaluateVariants,
  formatVariantTable,
  parseLabelledRows,
  summarizeFalseNegatives,
  summarizeFlatShare,
} from "../lib/vertical-native-regression.mjs";

function frame({
  border = 0,
  side = 0,
  embedded = false,
  topDelta = 0,
  bottomDelta = 0,
  leftDelta = 0,
  rightDelta = 0,
} = {}) {
  return {
    borderShare: border,
    sideShare: side,
    embeddedBand: embedded,
    topBoundaryDelta: topDelta,
    bottomBoundaryDelta: bottomDelta,
    leftBoundaryDelta: leftDelta,
    rightBoundaryDelta: rightDelta,
  };
}

function record({
  id = "vid1",
  label = true,
  width = 720,
  height = 1280,
  frames = [frame()],
  company = "AgiBot",
  surface = "shorts",
} = {}) {
  return {
    videoId: id,
    company,
    surface,
    title: id,
    label,
    width,
    height,
    frames,
  };
}

describe("parseLabelledRows", () => {
  it("keeps judged rows and drops unknown rows", () => {
    const csv = [
      "company,platform,account,surface,video_id,url,title,width,height,native_vertical",
      'AgiBot,YouTube,@AGIBOTofficial,shorts,a1,https://youtu.be/a1,"Hello, world",360,640,yes',
      "AgiBot,YouTube,@AGIBOTofficial,shorts,a2,https://youtu.be/a2,Unknown,360,640,unknown",
      "Unitree,YouTube,@unitreerobotics,videos,v1,https://youtu.be/v1,Brand film,1920,1080,no",
    ].join("\n");
    const rows = parseLabelledRows(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      videoId: "a1",
      company: "AgiBot",
      surface: "shorts",
      label: true,
      title: "Hello, world",
    });
    expect(rows[1]).toMatchObject({ videoId: "v1", surface: "videos", label: false });
  });
});

describe("confusionFor", () => {
  it("counts TP/FP/FN/TN on clean and matted frames", () => {
    const records = [
      record({ id: "tp", label: true, frames: [frame()] }),
      record({ id: "tn", label: false, frames: [frame({ border: 0.4, topDelta: 80 })] }),
      record({ id: "fn", label: true, frames: [frame({ border: 0.4, topDelta: 80 })] }),
      record({ id: "fp", label: false, frames: [frame()] }),
    ];
    const result = confusionFor(records);
    expect(result.detector).toMatchObject({ tp: 1, fp: 1, fn: 1, tn: 1 });
    expect(result.detector.precision).toBe(0.5);
    expect(result.detector.recall).toBe(0.5);
    expect(result.auto).toMatchObject({ tp: 1, fp: 1, fn: 1, tn: 1 });
  });

  it("keeps review-band rows out of the auto view but reports them", () => {
    const records = [
      record({ id: "review-tp", label: true, frames: [frame({ border: 0.2 })] }),
      record({ id: "review-fp", label: false, frames: [frame({ border: 0.2 })] }),
    ];
    const result = confusionFor(records);
    expect(result.detector).toMatchObject({ tp: 1, fp: 1, fn: 0, tn: 0 });
    expect(result.auto).toMatchObject({ tp: 0, fp: 0, fn: 1, tn: 1 });
    expect(result.deferred).toEqual({ positive: 1, negative: 1 });
  });

  it("rejects a landscape container before looking at pixels", () => {
    const result = confusionFor([
      record({ id: "landscape", label: false, width: 1920, height: 1080, frames: [frame()] }),
    ]);
    expect(result.detector.tn).toBe(1);
  });
});

describe("threshold variants", () => {
  const records = [
    record({ id: "clean", label: true, frames: [frame()] }),
    record({ id: "matte-25", label: true, frames: [frame({ border: 0.25 })] }),
    record({ id: "negative-35", label: false, frames: [frame({ border: 0.35 })] }),
  ];

  it("moves a 25% flat scene from reject to review in the 2C-2 package", () => {
    const legacy = evaluateVariants(records, [
      VARIANT_DEFS.find((variant) => variant.id === "legacy"),
    ])[0];
    expect(legacy.detector).toMatchObject({ tp: 1, fn: 1, tn: 1 });
    const baseline = evaluateVariants(records, [
      VARIANT_DEFS.find((variant) => variant.id === "baseline"),
    ])[0];
    expect(baseline.detector).toMatchObject({ tp: 2, fn: 0, tn: 1 });
    expect(baseline.auto).toMatchObject({ tp: 1, fn: 1 });
    expect(baseline.accepted).toEqual({ clean: 1, review: 1, rejected: 1 });
  });

  it("defers mixed framing instead of auto-accepting a one-frame matte", () => {
    const mixed = record({
      id: "mixed",
      frames: [frame(), frame({ border: 0.5 }), frame()],
    });
    const guarded = evaluateVariants(
      [mixed],
      [VARIANT_DEFS.find((variant) => variant.id === "baseline")],
    )[0];
    expect(guarded.detector).toMatchObject({ tp: 1, fp: 0, fn: 0, tn: 0 });
    expect(guarded.auto).toMatchObject({ tp: 0, fp: 0, fn: 1, tn: 0 });
    expect(guarded.accepted).toEqual({ clean: 0, review: 1, rejected: 0 });
    const unguarded = evaluateVariants(
      [mixed],
      [VARIANT_DEFS.find((variant) => variant.id === "package-no-guard")],
    )[0];
    expect(unguarded.accepted).toEqual({ clean: 1, review: 0, rejected: 0 });
  });
});

describe("flat-background classification", () => {
  it("marks a hard boundary as a matte and a soft one as a scene", () => {
    expect(classifyFlatFrame(frame({ topDelta: BOUNDARY_HARD_DELTA + 1 })).kind).toBe("hard-edge");
    expect(classifyFlatFrame(frame({ topDelta: BOUNDARY_HARD_DELTA - 1 })).kind).toBe("soft-edge");
  });

  it("classifies a frame set by majority", () => {
    const result = classifyFlatBackground([
      frame({ topDelta: 60 }),
      frame({ topDelta: 3 }),
      frame({ topDelta: 2 }),
    ]);
    expect(result.kind).toBe("flat-scene");
    expect(result.soft).toBe(2);
    expect(result.hard).toBe(1);
  });

  it("summarizes the FN split and the flat share", () => {
    const records = [
      record({ id: "scene", label: true, frames: [frame({ border: 0.35, topDelta: 3 })] }),
      record({ id: "matte", label: true, frames: [frame({ border: 0.4, topDelta: 80 })] }),
      record({
        id: "embedded",
        label: true,
        frames: [frame({ embedded: true }), frame({ embedded: true }), frame()],
      }),
      record({ id: "landscape", label: true, width: 1920, height: 1080, frames: [frame()] }),
    ];
    const { decisions } = confusionFor(records, { thresholds: { embeddedAction: "reject" } });
    const falseNegatives = summarizeFalseNegatives(decisions);
    expect(falseNegatives.map((row) => row.kind)).toEqual([
      "flat-scene",
      "hard-matte",
      "embedded-block",
      "container",
    ]);
    expect(summarizeFlatShare(decisions)).toMatchObject({
      falseNegatives: 4,
      flat: 1,
      hardMatte: 1,
      embedded: 1,
      container: 1,
      mixed: 0,
      flatShare: 0.25,
    });
  });
});

describe("formatVariantTable", () => {
  it("prints one row per variant", () => {
    const variants = evaluateVariants([record()], VARIANT_DEFS.slice(0, 2));
    const table = formatVariantTable(variants);
    expect(table.split("\n")).toHaveLength(3);
    expect(table).toContain("legacy");
    expect(table).toContain("baseline");
  });
});
