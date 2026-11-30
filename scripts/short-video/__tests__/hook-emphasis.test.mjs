/**
 * #1654 hook emphasis: filter-graph contracts + one real-ffmpeg measurement.
 *
 * The unit side pins the graph shape (makeup applies only to the hook branch,
 * body is untouched, concat keeps the sample count). The ffmpeg side proves
 * the measured-makeup invariant the ticket asks for: hook +~2 LU against its
 * own baseline, body unchanged, duration unchanged, true peak inside the gate.
 */
import { describe, it, expect } from "vitest";
import { execFileSync } from "child_process";
import { mkdtempSync, readFileSync, rmSync, statSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { FFMPEG_BIN, binaryUsable } from "../lib/ffmpeg-bins.mjs";
import {
  DEFAULT_HOOK_EMPHASIS,
  buildHookEmphasisChains,
  buildHookEmphasisStages,
  hookEmphasisEnabled,
  measureHookEmphasisMakeup,
  measureHookSegment,
  planHookEmphasis,
  resolveHookEmphasis,
} from "../lib/audio/hook-emphasis.mjs";
import { parseLoudnormJson } from "../lib/audio/loudnorm-json.mjs";
import { writeReport, probeDurationSeconds } from "../hook-emphasis-ab.mjs";

const LOUDNORM_JSON = (lufs, tp = -3, lra = 1) =>
  `\n${JSON.stringify({
    input_i: String(lufs),
    input_tp: String(tp),
    input_lra: String(lra),
    input_thresh: "-30",
    output_i: "-16",
    output_tp: "-1.5",
    output_lra: "1",
    output_thresh: "-26",
    normalization_type: "dynamic",
    target_offset: "0.0",
  })}\n`;

describe("hook emphasis flag (#1654)", () => {
  it("is off when unset or empty", () => {
    expect(hookEmphasisEnabled({})).toBe(false);
    expect(hookEmphasisEnabled({ HOOK_EMPHASIS: "" })).toBe(false);
  });

  it("is off for explicit off values, on for 1/true/on", () => {
    for (const off of ["0", "false", "off", "no", "OFF"]) {
      expect(hookEmphasisEnabled({ HOOK_EMPHASIS: off })).toBe(false);
    }
    for (const on of ["1", "true", "on", "yes"]) {
      expect(hookEmphasisEnabled({ HOOK_EMPHASIS: on })).toBe(true);
    }
  });

  it("resolveHookEmphasis returns null when disabled and honors HOOK_EMPHASIS_DB", () => {
    expect(resolveHookEmphasis({})).toBeNull();
    expect(resolveHookEmphasis({ HOOK_EMPHASIS: "1" }).emphasisDb).toBe(
      DEFAULT_HOOK_EMPHASIS.emphasisDb,
    );
    expect(resolveHookEmphasis({ HOOK_EMPHASIS: "1", HOOK_EMPHASIS_DB: "1.5" }).emphasisDb).toBe(
      1.5,
    );
    // Junk falls back to the default instead of producing NaN dB.
    expect(resolveHookEmphasis({ HOOK_EMPHASIS: "1", HOOK_EMPHASIS_DB: "loud" }).emphasisDb).toBe(
      DEFAULT_HOOK_EMPHASIS.emphasisDb,
    );
  });
});

describe("hook emphasis graph construction", () => {
  it("full variant carries compressor + presence EQ", () => {
    const stages = buildHookEmphasisStages({ variant: "full" });
    expect(stages).toHaveLength(2);
    expect(stages[0]).toContain("acompressor=threshold=-18dB:ratio=2");
    expect(stages[1]).toContain("equalizer=f=3000:t=q:w=1:g=2");
  });

  it("ablation variants isolate their stage", () => {
    expect(buildHookEmphasisStages({ variant: "comp" })).toHaveLength(1);
    expect(buildHookEmphasisStages({ variant: "comp" })[0]).toContain("acompressor");
    expect(buildHookEmphasisStages({ variant: "eq" })).toHaveLength(1);
    expect(buildHookEmphasisStages({ variant: "eq" })[0]).toContain("equalizer");
    expect(buildHookEmphasisStages({ variant: "gain" })).toHaveLength(0);
  });

  it("rejects an unknown variant", () => {
    expect(() => buildHookEmphasisStages({ variant: "loudness" })).toThrow(/unknown hook-emphasis/);
  });

  it("splits at the hook boundary, gains only the hook, and re-concatenates", () => {
    const chains = buildHookEmphasisChains({
      input: "[tts]",
      output: "[ttsHook]",
      hookEndSeconds: 4.8333333,
      makeupDb: 5.316,
    });
    expect(chains).toHaveLength(4);
    expect(chains[0]).toBe("[tts]asplit=2[ttsHookH][ttsHookB]");
    // Hook branch: atrim end + stages + measured makeup.
    expect(chains[1]).toContain("atrim=start=0:end=4.833333");
    expect(chains[1]).toContain("volume=5.32dB");
    expect(chains[1].endsWith("[ttsHookHt]")).toBe(true);
    // Body branch: no gain, no EQ.
    expect(chains[2]).toBe("[ttsHookB]atrim=start=4.833333,asetpts=PTS-STARTPTS[ttsHookBt]");
    expect(chains[2]).not.toContain("volume=");
    expect(chains[3]).toBe("[ttsHookHt][ttsHookBt]concat=n=2:v=0:a=1[ttsHook]");
  });

  it("refuses a non-positive boundary or a non-finite gain", () => {
    const base = { input: "[a]", output: "[b]", makeupDb: 1 };
    expect(() => buildHookEmphasisChains({ ...base, hookEndSeconds: 0 })).toThrow(/positive/);
    expect(() => buildHookEmphasisChains({ ...base, hookEndSeconds: 2, makeupDb: NaN })).toThrow(
      /finite/,
    );
  });
});

describe("hook emphasis measurement", () => {
  it("parses the loudnorm input_* block through the shared parser", () => {
    const parsed = parseLoudnormJson(LOUDNORM_JSON(-18.28, -2.3, 0.9));
    expect(parsed).toMatchObject({ lufs: -18.28, truePeakDb: -2.3, lra: 0.9 });
    expect(parseLoudnormJson("no json here")).toBeNull();
  });

  it("derives makeup so the treated hook lands emphasisDb above the source", () => {
    const calls = [];
    const run = (args) => {
      calls.push(args);
      // First call = source hook, second = processed hook (compressor only, no makeup).
      return {
        status: 0,
        stderr: calls.length === 1 ? LOUDNORM_JSON(-18.28) : LOUDNORM_JSON(-21.6),
      };
    };
    const measured = measureHookEmphasisMakeup({
      audioPath: "/tmp/hook.wav",
      hookEndSeconds: 4.833333,
      params: { emphasisDb: 2.0 },
      run,
    });
    expect(measured.makeupDb).toBe(5.32);
    expect(measured.sourceLufs).toBe(-18.28);
    expect(calls).toHaveLength(2);
    // The second call must measure the treatment stages, not a bare segment.
    expect(calls[0][calls[0].indexOf("-af") + 1]).not.toContain("acompressor");
    expect(calls[1][calls[1].indexOf("-af") + 1]).toContain("acompressor");
  });

  it("returns null instead of guessing when a measurement fails", () => {
    const failed = () => ({ status: 1, stderr: "boom" });
    expect(
      measureHookEmphasisMakeup({ audioPath: "/tmp/x.wav", hookEndSeconds: 2, run: failed }),
    ).toBeNull();
    // Loudness "-inf" (silent hook) is a valid JSON block with no finite LUFS.
    const silent = () => ({ status: 0, stderr: LOUDNORM_JSON("-inf") });
    expect(
      measureHookEmphasisMakeup({ audioPath: "/tmp/x.wav", hookEndSeconds: 2, run: silent }),
    ).toBeNull();
  });

  it("clamps pathological makeup into ±12 dB", () => {
    const calls = [];
    const run = () => {
      calls.push(1);
      return { status: 0, stderr: calls.length === 1 ? LOUDNORM_JSON(-30) : LOUDNORM_JSON(-10) };
    };
    const measured = measureHookEmphasisMakeup({
      audioPath: "/tmp/x.wav",
      hookEndSeconds: 2,
      params: { emphasisDb: 2 },
      run,
    });
    expect(measured.makeupDb).toBe(-12);
  });
});

describe("planHookEmphasis", () => {
  it("uses the scene's frame-aligned clip as the boundary", () => {
    const run = () => ({ status: 0, stderr: LOUDNORM_JSON(-18) });
    const plan = planHookEmphasis({
      audioPath: "/tmp/hook.wav",
      ttsDuration: 4.64, // 4.64 + 0.5 buffer = 5.14s → 155 frames @30fps = 5.166667s
      run,
    });
    expect(plan.endSeconds).toBeCloseTo(5.166667, 6);
    expect(plan.makeupDb).toBe(2); // identical measurements → makeup == emphasisDb
    expect(plan.params.emphasisDb).toBe(2);
  });

  it("returns null for a missing/zero voiceover duration", () => {
    const run = () => ({ status: 0, stderr: LOUDNORM_JSON(-18) });
    expect(planHookEmphasis({ audioPath: "/tmp/x.wav", ttsDuration: 0, run })).toBeNull();
    expect(planHookEmphasis({ audioPath: "/tmp/x.wav", ttsDuration: NaN, run })).toBeNull();
  });
});

describe("finalize graph integration (#1654)", () => {
  const plan = {
    endSeconds: 5.166667,
    makeupDb: 5.32,
    params: { ...DEFAULT_HOOK_EMPHASIS },
  };

  it("keeps the narration untouched when no plan is passed", async () => {
    const { buildFinalizeArgs } = await import("../lib/post-process.mjs");
    const args = buildFinalizeArgs({
      videoPath: "/tmp/in.mp4",
      assPath: null,
      bgmPath: "/tmp/bgm.mp3",
      bgmFadeOutStart: 60,
      outputPath: "/tmp/out.mp4",
    });
    const graph = args[args.indexOf("-filter_complex") + 1];
    expect(graph).not.toContain("ttsHook");
    expect(graph).toContain("[0:a][bgm]amix");
  });

  it("inserts split/trim/merge after the head trim and feeds the mix", async () => {
    const { buildFinalizeArgs } = await import("../lib/post-process.mjs");
    const args = buildFinalizeArgs({
      videoPath: "/tmp/in.mp4",
      assPath: null,
      bgmPath: "/tmp/bgm.mp3",
      bgmFadeOutStart: 60,
      audioFilter: ",atrim=start=0.02,asetpts=PTS-STARTPTS",
      outputPath: "/tmp/out.mp4",
      hookEmphasis: plan,
    });
    const graph = args[args.indexOf("-filter_complex") + 1];
    expect(graph).toContain("[0:a],atrim=start=0.02,asetpts=PTS-STARTPTS[tts]");
    expect(graph).toContain("[tts]asplit=2[ttsHookH][ttsHookB]");
    expect(graph).toContain("[ttsHookHt][ttsHookBt]concat=n=2:v=0:a=1[ttsHook]");
    expect(graph).toContain("[ttsHook][bgm]amix");
    expect(graph).toContain("loudnorm=I=-16:TP=-1.5:LRA=11[aout]");
  });

  it("works without BGM too", async () => {
    const { buildFinalizeArgs } = await import("../lib/post-process.mjs");
    const args = buildFinalizeArgs({
      videoPath: "/tmp/in.mp4",
      assPath: null,
      bgmPath: null,
      outputPath: "/tmp/out.mp4",
      hookEmphasis: plan,
    });
    const graph = args[args.indexOf("-filter_complex") + 1];
    expect(graph).toContain("[ttsHook]loudnorm=I=-16:TP=-1.5:LRA=11[aout]");
  });
});

const ffmpegUsable = binaryUsable(FFMPEG_BIN);

describe.skipIf(!ffmpegUsable)("hook emphasis on real ffmpeg (#1654)", () => {
  it("moves the hook +2 LU, leaves the body and duration alone, keeps TP ≤ -1 dBTP", () => {
    const dir = mkdtempSync(join(tmpdir(), "hook-emphasis-"));
    try {
      const input = join(dir, "narration.wav");
      const output = join(dir, "treated.wav");
      // 4s of program at a level where the compressor actually engages.
      execFileSync(FFMPEG_BIN, [
        "-y",
        "-v",
        "error",
        "-f",
        "lavfi",
        "-i",
        "sine=frequency=220:sample_rate=44100:duration=4",
        "-af",
        "volume=-12dB",
        "-ac",
        "1",
        input,
      ]);

      const hookEnd = 2;
      const makeup = measureHookEmphasisMakeup({
        audioPath: input,
        hookEndSeconds: hookEnd,
        params: { emphasisDb: 2 },
      });
      expect(makeup).not.toBeNull();

      const chains = buildHookEmphasisChains({
        input: "[0:a]",
        output: "[out]",
        hookEndSeconds: hookEnd,
        makeupDb: makeup.makeupDb,
      });
      execFileSync(FFMPEG_BIN, [
        "-y",
        "-v",
        "error",
        "-i",
        input,
        "-filter_complex",
        chains.join(";"),
        "-map",
        "[out]",
        output,
      ]);

      const source = measureHookSegment({ audioPath: input, hookEndSeconds: hookEnd });
      const treated = measureHookSegment({ audioPath: output, hookEndSeconds: hookEnd });
      const sourceBody = measureHookSegment({
        audioPath: input,
        startSeconds: hookEnd,
        hookEndSeconds: 4,
      });
      const treatedBody = measureHookSegment({
        audioPath: output,
        startSeconds: hookEnd,
        hookEndSeconds: 4,
      });
      expect(source && treated && sourceBody && treatedBody).toBeTruthy();

      // The invariant under test: hook loudness rises by ~emphasisDb.
      expect(treated.lufs - source.lufs).toBeGreaterThan(1.4);
      expect(treated.lufs - source.lufs).toBeLessThan(2.6);
      // The body branch is untouched: same integrated loudness to the 0.1 LU.
      expect(Math.abs(treatedBody.lufs - sourceBody.lufs)).toBeLessThan(0.1);

      // Same sample count → same duration (decode both, compare byte sizes).
      expect(statSync(output).size).toBe(statSync(input).size);

      // True peak stays inside the post-loudnorm gate.
      expect(treated.truePeakDb).toBeLessThanOrEqual(-1.0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("finalize hook-emphasis dispatch (#1654 review)", () => {
  const realign = {
    audioPaths: ["/nope/scene-1.wav"],
    sceneDurations: [{ sceneId: 1, duration: 4.5 }],
  };

  it("null and false disable the treatment even with HOOK_EMPHASIS=1", async () => {
    const { resolveFinalizeHookEmphasis } = await import("../lib/post-process.mjs");
    let measured = 0;
    const measure = () => {
      measured += 1;
      return { endSeconds: 1, makeupDb: 2, params: {} };
    };
    expect(
      resolveFinalizeHookEmphasis({
        hookEmphasis: null,
        realign,
        env: { HOOK_EMPHASIS: "1" },
        measure,
      }),
    ).toBeNull();
    expect(
      resolveFinalizeHookEmphasis({
        hookEmphasis: false,
        realign,
        env: { HOOK_EMPHASIS: "1" },
        measure,
      }),
    ).toBeNull();
    // The explicit switch must not even pay for a measurement pass.
    expect(measured).toBe(0);
  });

  it("undefined follows the env flag; an object is passed through as pre-planned", async () => {
    const { resolveFinalizeHookEmphasis } = await import("../lib/post-process.mjs");
    expect(resolveFinalizeHookEmphasis({ realign, env: {} })).toBeNull();

    const computed = { endSeconds: 5.1, makeupDb: 3, params: { variant: "full" } };
    expect(
      resolveFinalizeHookEmphasis({
        realign,
        env: { HOOK_EMPHASIS: "1" },
        measure: () => computed,
      }),
    ).toBe(computed);

    const planned = { endSeconds: 5.1, makeupDb: 3, params: {} };
    const passthrough = resolveFinalizeHookEmphasis({
      hookEmphasis: planned,
      realign,
      env: { HOOK_EMPHASIS: "1" },
    });
    expect(passthrough).toBe(planned);
    // The documented pre-planned shape has no sourceLufs; the log must survive it.
    expect(() => planned.sourceLufs?.toFixed(2)).not.toThrow();
  });
});

describe("harness evidence survives partial failure (#1654 review)", () => {
  it("writes report.md/json with an Errors section when a case failed", () => {
    const dir = mkdtempSync(join(tmpdir(), "hook-report-"));
    try {
      const ok = {
        slug: "ok-case",
        run: "r-1",
        variant: "full",
        hookEndSeconds: 4,
        makeupDb: 3,
        control: {
          hook: { lufs: -16.2 },
          body: { lufs: -17 },
          whole: { lufs: -16.1, truePeakDb: -1.5 },
          duration: 10,
        },
        treatment: {
          hook: { lufs: -15.8 },
          body: { lufs: -17.6 },
          whole: { lufs: -16.1, truePeakDb: -1.5 },
          duration: 10,
        },
        hookDeltaRelLu: 1.0,
        hookDeltaLu: 0.4,
        bodyDeltaLu: -0.6,
        gates: { loudnessAligned: true, truePeakOk: true, durationOk: true },
      };
      const failed = {
        slug: "bad-case",
        variant: "full",
        error: "no run with hook audio for bad-case",
        gates: { loudnessAligned: false, truePeakOk: false, durationOk: false },
      };
      writeReport({
        results: [ok, failed],
        outDir: dir,
        emphasis: 2,
        packVariant: "full",
        packDir: null,
        packError: "aac encoder missing",
      });

      const md = readFileSync(join(dir, "report.md"), "utf8");
      expect(md).toContain("## Errors");
      expect(md).toContain("no run with hook audio");
      expect(md).toContain("## Blind pack failed");
      expect(md).toContain("aac encoder missing");
      // The failed row is rendered with n/a cells instead of throwing.
      expect(md).toContain("| bad-case |");

      const json = JSON.parse(readFileSync(join(dir, "report.json"), "utf8"));
      expect(json.cases).toHaveLength(2);
      expect(json.cases.find((row) => row.slug === "bad-case").error).toMatch(/no run/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("returns null rather than 0 when a duration probe fails", () => {
    expect(probeDurationSeconds("/definitely/not/a/media/file.wav")).toBeNull();
  });
});
