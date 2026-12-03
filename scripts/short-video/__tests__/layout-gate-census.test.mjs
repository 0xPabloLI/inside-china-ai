import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  CENSUS_GATES,
  censusPack,
  classifyRow,
  discoverPacks,
  loadErrorEntry,
  summarize,
} from "../layout-gate-census.mjs";
import { CHECK as NARRATIVE_ARC_CHECK } from "../lib/narrative.mjs";
import { CHECK as ATTENTION_BUDGET_CHECK } from "../lib/attention.mjs";
import { CHECK as CHART_CLAIM_CHECK } from "../lib/chart-claim-agreement.mjs";

const scene = (id, extra = {}) => ({
  id,
  visualType: "data",
  layout: "set-piece",
  voiceover: `scene ${id}`,
  ...extra,
});

const chartInfo = {
  relationship: "magnitude",
  chart: "bar",
  data: [
    { label: "BEFORE", value: 3 },
    { label: "AFTER", value: 5 },
  ],
  unit: "$B",
  source: "test",
};

describe("classifyRow", () => {
  it("treats a pass row as clean", () => {
    expect(classifyRow({ level: "pass", detail: "nothing to do" })).toBe("clean");
  });

  it("buckets the narrative rows that ask for the field as adoption by their code", () => {
    expect(classifyRow({ level: "warn", code: "arc-role-missing" })).toBe("adoption");
    expect(classifyRow({ level: "warn", code: "legacy-role-only" })).toBe("adoption");
  });

  it("treats a peak the run has to measure as unmeasurable, not as a defect", () => {
    expect(classifyRow({ level: "warn", code: "peak-position-unmeasurable" })).toBe("unmeasurable");
  });

  it("keeps a real preference defect as a finding", () => {
    expect(
      classifyRow({
        level: "warn",
        detail: "Peak scene 6 sits at 69% of duration; the band is 35–65%.",
      }),
    ).toBe("finding");
  });
});

describe("censusPack", () => {
  it("collects one row per gate without letting adoption mask a defect", () => {
    const scenes = [scene(1), scene(2, { info: chartInfo }), scene(3), scene(4)];
    const rows = censusPack(scenes);
    const byGate = (gate) => rows.filter((row) => row.gate === gate);

    // Chart scenes exist, and "BEFORE"/"AFTER" never reach the voiceover.
    expect(byGate("chart-claim")).toHaveLength(1);
    expect(byGate("chart-claim")[0].kind).toBe("finding");
    // No arcRole anywhere: adoption, not a defect.
    expect(byGate("narrative-arc").map((row) => row.kind)).toEqual(["adoption"]);
    // Four consecutive data:set-piece scenes.
    expect(byGate("attention-budget")).toHaveLength(1);
    expect(byGate("attention-budget")[0].kind).toBe("finding");
  });

  it("returns nothing for a pack that satisfies all three gates", () => {
    const scenes = [
      scene(1, { visualType: "hook", arcRole: "establisher" }),
      scene(2, {
        arcRole: "initial",
        layout: "year-source",
        info: chartInfo,
        voiceover: "BEFORE was 3 billion, AFTER 5",
      }),
      scene(3, { arcRole: "peak" }),
      scene(4, { arcRole: "initial", layout: "year-source" }),
      scene(5, { visualType: "cta", arcRole: "release" }),
    ];
    expect(censusPack(scenes)).toEqual([]);
  });

  it("reports a throwing gate as a finding instead of dropping the pack", () => {
    const rows = censusPack([
      { id: 1, visualType: "data", layout: "set-piece", info: { chart: "nope" } },
    ]);
    expect(rows.some((row) => row.kind === "finding")).toBe(true);
  });
});

describe("loadErrorEntry", () => {
  it("marks a load failure once per gate and keeps it out of every gate's defect count", () => {
    const packs = [loadErrorEntry("broken", new Error("boom"))];
    const summary = summarize(packs);
    for (const row of summary) {
      expect(row.loadErrorPacks).toBe(1);
      expect(row.defectPacks).toBe(0);
      expect(row.adoptionPacks).toBe(0);
      expect(row.cleanPacks).toBe(0);
    }
    expect(packs[0].rows.every((row) => row.kind === "load-error")).toBe(true);
    expect(packs[0].loadError).toBe("boom");
  });
});

describe("summarize", () => {
  it("counts a pack once per bucket and keeps the buckets disjoint", () => {
    const packs = [
      {
        pack: "a",
        rows: [
          { gate: "chart-claim", kind: "finding" },
          { gate: "chart-claim", kind: "finding" },
          { gate: "narrative-arc", kind: "adoption" },
        ],
      },
      { pack: "b", rows: [] },
    ];
    const summary = summarize(packs);
    const chart = summary.find((row) => row.gate === "chart-claim");
    const narrative = summary.find((row) => row.gate === "narrative-arc");
    const attention = summary.find((row) => row.gate === "attention-budget");

    expect([chart.defectPacks, chart.cleanPacks, chart.findings]).toEqual([1, 1, 2]);
    expect([narrative.adoptionPacks, narrative.cleanPacks, narrative.adoptions]).toEqual([1, 1, 1]);
    expect([attention.defectPacks, attention.cleanPacks]).toEqual([0, 2]);
    for (const row of summary) {
      expect(row.packs).toBe(2);
      const buckets =
        row.defectPacks +
        row.adoptionPacks +
        row.unmeasurablePacks +
        row.loadErrorPacks +
        row.cleanPacks;
      expect(buckets).toBe(2);
    }
  });
});

describe("discoverPacks", () => {
  it("skips underscore fixtures by default and finds nested packs", () => {
    const root = mkdtempSync(join(tmpdir(), "layout-census-"));
    const write = (dir) => {
      const abs = join(root, dir);
      mkdirSync(abs, { recursive: true });
      writeFileSync(join(abs, "scene-data.mjs"), "export const scenes = [];\n");
    };
    write("real-pack");
    write("_fixture");
    write("series/pt1");

    expect(discoverPacks(root)).toEqual(["real-pack", "series/pt1"]);
    expect(discoverPacks(root, { includeFixtures: true })).toEqual([
      "_fixture",
      "real-pack",
      "series/pt1",
    ]);
  });
});

describe("CENSUS_GATES", () => {
  it("uses each gate module's own CHECK constant, so the table cannot drift", () => {
    expect(CENSUS_GATES.map((gate) => gate.key)).toEqual([
      "chart-claim",
      "narrative-arc",
      "attention-budget",
    ]);
    expect(CENSUS_GATES.map((gate) => gate.check)).toEqual([
      CHART_CLAIM_CHECK,
      NARRATIVE_ARC_CHECK,
      ATTENTION_BUDGET_CHECK,
    ]);
  });
});
