import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  HIGHLIGHT_CUT_RECIPE,
  auditScenes,
  classifyScenes,
  planHighlightCut,
  validateHighlightPlan,
} from "../lib/highlight-cut.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const CLI = resolve(__dirname, "..", "highlight-cut.mjs");

/**
 * ERNIE 5.5 Flash Preview, measured 2026-11-29.
 * `durations` are the TTS audio seconds from the real run; the renderer adds
 * 0.5s of recording buffer per scene (docs/video-script-writing-guide.md).
 */
const scenes = [
  {
    id: 1,
    name: "hook",
    visualType: "hook",
    layout: "media-led",
    media: { type: "video", mediaRole: "evidence" },
    voiceover:
      "Baidu, China's search giant, just open-sourced a 280B model that built this temple in Blender.",
  },
  {
    id: 2,
    name: "specs",
    visualType: "data",
    layout: "hero-center",
    media: null,
    voiceover: "Fourteen billion active per token. One million token context. Apache 2.0.",
  },
  {
    id: 3,
    name: "airport",
    visualType: "narrative",
    layout: "media-bottom-bar",
    media: { type: "video", mediaRole: "evidence" },
    voiceover:
      "Baidu announced that two agents built an airport and a Boeing 747 in Blender, from code, not a model pack.",
  },
  {
    id: 4,
    name: "engine",
    visualType: "narrative",
    layout: "media-bottom-bar",
    media: { type: "video", mediaRole: "evidence" },
    voiceover: "Then a W16 engine in FreeCAD, part by part, with a working crankshaft.",
  },
  {
    id: 5,
    name: "game",
    visualType: "narrative",
    layout: "media-bottom-bar",
    media: { type: "video", mediaRole: "evidence" },
    voiceover:
      "Baidu reported that in one eleven-hour run, it wrote a complete wuxia game in C++ for Unreal Engine 5.8.",
  },
  {
    id: 6,
    name: "benchmark",
    visualType: "data",
    layout: "chart",
    media: null,
    voiceover:
      "Baidu's own numbers: 46.5 on TerminalBench, 71.2 on DeepSWE. It still trails GPT-6.1 and Claude Opus 5.5 on several.",
  },
  {
    id: 7,
    name: "caveat",
    visualType: "context",
    layout: "hero-center",
    media: null,
    voiceover:
      "It is a Preview, not the final model. The open weights are Apache 2.0, but the default repo is about 166 gigabytes.",
  },
  {
    id: 8,
    name: "cta",
    visualType: "cta",
    layout: "hero-center",
    media: null,
    voiceover: "Baidu just put a 280B builder in everyone's hands. Follow China AI News.",
  },
];

const durations = {
  1: 6.377347,
  2: 6.069342,
  3: 7.629342,
  4: 4.64,
  5: 7.618685,
  6: 11.722676,
  7: 8.589342,
  8: 5.386667,
};

describe("HIGHLIGHT_CUT_RECIPE", () => {
  it("is a 35-45s plan recipe, not a new layout or a global duration gate", () => {
    expect(HIGHLIGHT_CUT_RECIPE.targetDurationSec).toEqual({ min: 35, max: 45 });
    expect(HIGHLIGHT_CUT_RECIPE.beats.hook.keepOpeningSec).toBe(3);
    expect(HIGHLIGHT_CUT_RECIPE.beats.demo.min).toBe(2);
    expect(HIGHLIGHT_CUT_RECIPE.beats.specs.max).toBe(0);
  });
});

describe("auditScenes", () => {
  it("turns measured audio into the rendered timeline and reports density", () => {
    const audit = auditScenes(scenes, { durations });

    expect(audit.sceneCount).toBe(8);
    expect(audit.wordCount).toBe(132);
    expect(audit.measuredAudioSec).toBeCloseTo(58.033401, 5);
    expect(audit.timelineSec).toBeCloseTo(62.033401, 5);
    expect(audit.wordsPerSec).toBeCloseTo(2.2746, 3);

    const benchmark = audit.rows.find((row) => row.name === "benchmark");
    expect(benchmark.beat).toBe("benchmark");
    expect(benchmark.words).toBe(19);
    expect(benchmark.clipSec).toBeCloseTo(12.222676, 5);
    expect(benchmark.density).toBeCloseTo(1.6208, 3);
    expect(benchmark.sharePct).toBeCloseTo(19.7, 1);

    expect(audit.flags.slowBeats).toEqual([{ sceneId: 6, name: "benchmark", density: 1.6208 }]);
    expect(audit.flags.backHalfSharePct).toBeCloseTo(56.9, 1);
  });

  it("falls back to the conservative 2.0 w/s estimate without measurements", () => {
    const audit = auditScenes(scenes);

    expect(audit.measured).toBe(false);
    expect(audit.timelineSec).toBeCloseTo(132 / 2 + 8 * 0.5, 5);
    expect(audit.wordsPerSec).toBe(2);
    expect(audit.flags.slowBeats).toEqual([]);
  });
});

describe("classifyScenes", () => {
  it("classifies by name and video-evidence media", () => {
    const beats = classifyScenes(scenes);
    expect(beats.map((row) => row.beat)).toEqual([
      "hook",
      "specs",
      "demo",
      "demo",
      "demo",
      "benchmark",
      "caveat",
      "cta",
    ]);
  });

  it("honours an explicit beat map over the heuristic", () => {
    const beats = classifyScenes(scenes, { 3: "caveat" });
    expect(beats.find((row) => row.sceneId === 3).beat).toBe("caveat");
    expect(beats.find((row) => row.sceneId === 3).beatSource).toBe("explicit");
  });
});

describe("planHighlightCut", () => {
  const plan = planHighlightCut(scenes, { durations, slug: "ernie-55-flash-preview" });

  it("keeps the hook and the two demos that carry the most spoken information", () => {
    expect(plan.rows.filter((row) => row.action === "keep").map((row) => row.name)).toEqual([
      "hook",
      "airport",
      "game",
    ]);
    expect(plan.rows.filter((row) => row.action === "drop").map((row) => row.name)).toEqual([
      "specs",
      "engine",
    ]);
  });

  it("compresses benchmark, caveat and CTA to their per-beat audio budgets", () => {
    const byName = Object.fromEntries(plan.rows.map((row) => [row.name, row]));
    expect(byName.benchmark.action).toBe("compress");
    expect(byName.benchmark.plannedWords).toBe(7);
    expect(byName.benchmark.plannedClipSec).toBeCloseTo(4.8189, 4);
    expect(byName.caveat.plannedWords).toBe(8);
    expect(byName.caveat.plannedClipSec).toBeCloseTo(3.6234, 4);
    expect(byName.cta.plannedWords).toBe(12);
    expect(byName.cta.plannedClipSec).toBeCloseTo(5.4723, 4);
  });

  it("lands inside the 35-45s band with the recipe's beat skeleton", () => {
    expect(plan.totals.durationSec).toBeCloseTo(37.04, 1);
    expect(plan.totals.words).toBe(81);
    expect(plan.totals.demoCount).toBe(2);
    expect(plan.ok).toBe(true);
  });

  it("can force a different demo pair", () => {
    const forced = planHighlightCut(scenes, { durations, keepDemoIds: [3, 4] });
    expect(
      forced.rows
        .filter((row) => row.action === "keep" && row.beat === "demo")
        .map((row) => row.name),
    ).toEqual(["airport", "engine"]);
  });

  it("uses the 2.0 w/s fallback when no measured durations exist", () => {
    const fallback = planHighlightCut(scenes);
    expect(fallback.totals.durationSec).toBeCloseTo(43.0, 1);
    expect(fallback.measured).toBe(false);
    expect(fallback.ok).toBe(true);
  });
});

describe("validateHighlightPlan", () => {
  const plan = planHighlightCut(scenes, { durations });

  it("accepts the ERNIE-shaped plan and reports the advisory word gap", () => {
    const verdict = validateHighlightPlan(plan);
    expect(verdict.ok).toBe(true);
    expect(verdict.errors).toEqual([]);
    expect(verdict.warnings.join("\n")).toMatch(/word budget/i);
  });

  it("rejects a plan with fewer than two demos", () => {
    const short = planHighlightCut(scenes, { durations, keepDemoIds: [3] });
    const verdict = validateHighlightPlan(short);
    expect(verdict.ok).toBe(false);
    expect(verdict.errors.join("\n")).toMatch(/two demos/i);
  });

  it("rejects a plan outside the duration band", () => {
    const short = planHighlightCut(scenes, {
      durations,
      keepDemoIds: [3, 4],
      targetDurationSec: { min: 40, max: 45 },
    });
    const verdict = validateHighlightPlan(short);
    expect(verdict.ok).toBe(false);
    expect(verdict.errors.join("\n")).toMatch(/outside 40-45s/i);
  });

  it("rejects a plan that keeps the specs beat", () => {
    const forced = planHighlightCut(scenes, { durations, forceKeepIds: [2] });
    const verdict = validateHighlightPlan(forced);
    expect(verdict.ok).toBe(false);
    expect(verdict.errors.join("\n")).toMatch(/specs/i);
  });
});

describe("highlight-cut CLI", () => {
  it("prints the recipe through the real entry point", () => {
    const result = spawnSync(process.execPath, [CLI, "--recipe", "--json"], { encoding: "utf8" });
    expect(result.status).toBe(0);
    const recipe = JSON.parse(result.stdout);
    expect(recipe.targetDurationSec).toEqual({ min: 35, max: 45 });
    expect(recipe.beats.demo.min).toBe(2);
  });
});
