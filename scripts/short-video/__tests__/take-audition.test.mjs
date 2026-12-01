/**
 * #1654 hook take audition: ranking contracts + one real-ffmpeg measurement.
 *
 * The ranking side is pure: hard filters (pacing band, duration drift, missing
 * metrics) must disqualify before scoring, and the z-score mix must prefer the
 * livelier take when everything else is equal. The ffmpeg side measures a real
 * voice sample so the two-pass reader (loudnorm + astats) cannot drift into
 * "returns nulls but the report still says ok".
 */
import { describe, it, expect } from "vitest";
import { existsSync, mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { fileURLToPath } from "url";
import { binaryUsable, FFPROBE_BIN } from "../lib/ffmpeg-bins.mjs";
import { assessAsrFidelity } from "../lib/tts/asr-fidelity.mjs";
import {
  DEFAULT_TAKE_AUDITION,
  HOOK_AUDITION_ENV,
  HOOK_AUDITION_TAKES_ENV,
  auditionExistingTakes,
  applyAsrFidelity,
  auditionTakes,
  buildTakeClones,
  hookAuditionEnabled,
  isHookScene,
  measureTakeAcoustics,
  rankTakes,
  resolveHookAuditionConfig,
  resolveTakeCount,
} from "../lib/audio/take-audition.mjs";

const take = (overrides) => ({
  index: 1,
  durationSec: 5,
  wpm: 180,
  lufs: -16,
  lra: 3,
  truePeakDb: -1.5,
  crestDb: 12,
  audioPath: "/tmp/take.wav",
  ...overrides,
});

describe("resolveTakeCount (#1654)", () => {
  it("clamps into the supported range", () => {
    expect(resolveTakeCount(undefined)).toBe(DEFAULT_TAKE_AUDITION.takes);
    expect(resolveTakeCount("abc")).toBe(DEFAULT_TAKE_AUDITION.takes);
    expect(resolveTakeCount(1)).toBe(DEFAULT_TAKE_AUDITION.minTakes);
    expect(resolveTakeCount(99)).toBe(DEFAULT_TAKE_AUDITION.maxTakes);
    expect(resolveTakeCount("3")).toBe(3);
  });
});

describe("pipeline opt-in (#1654)", () => {
  it("treats every falsey spelling as OFF and unset as OFF", () => {
    expect(hookAuditionEnabled({})).toBe(false);
    expect(hookAuditionEnabled({ [HOOK_AUDITION_ENV]: "" })).toBe(false);
    expect(hookAuditionEnabled({ [HOOK_AUDITION_ENV]: "   " })).toBe(false);
    for (const value of ["0", "false", "off", "no", " OFF "]) {
      expect(hookAuditionEnabled({ [HOOK_AUDITION_ENV]: value })).toBe(false);
    }
    expect(hookAuditionEnabled({ [HOOK_AUDITION_ENV]: "1" })).toBe(true);
    expect(hookAuditionEnabled({ [HOOK_AUDITION_ENV]: "on" })).toBe(true);
  });

  it("resolves the take count only when enabled", () => {
    expect(resolveHookAuditionConfig({})).toBeNull();
    expect(resolveHookAuditionConfig({ [HOOK_AUDITION_ENV]: "1" })).toEqual({
      takes: DEFAULT_TAKE_AUDITION.takes,
    });
    expect(
      resolveHookAuditionConfig({ [HOOK_AUDITION_ENV]: "1", [HOOK_AUDITION_TAKES_ENV]: "3" }),
    ).toEqual({ takes: 3 });
  });

  it("recognises the hook by visualType/refStyle/name, never by id alone", () => {
    expect(isHookScene({ id: 1, visualType: "hook" })).toBe(true);
    expect(isHookScene({ id: 1, refStyle: "hook" })).toBe(true);
    expect(isHookScene({ id: 1, name: "hook" })).toBe(true);
    expect(isHookScene({ id: 1, visualType: "narrative" })).toBe(false);
    expect(isHookScene({ id: 1 })).toBe(false);
  });

  it("builds numeric clone ids and carries the sampled speed", () => {
    const clones = buildTakeClones({ id: 1, voiceover: "line" }, 3, 1.1);
    expect(clones.map((c) => c.id)).toEqual([1001, 1002, 1003]);
    expect(clones.every((c) => c.ttsSpeed === 1.1)).toBe(true);
    expect(clones.every((c) => c.voiceover === "line")).toBe(true);
  });
});

describe("rankTakes (#1654)", () => {
  it("disqualifies pacing outside the pipeline band", () => {
    const { ranked, winner } = rankTakes([
      take({ index: 1, wpm: 120 }),
      take({ index: 2, wpm: 180, lra: 4 }),
    ]);
    expect(ranked.find((r) => r.index === 1).disqualified).toMatch(/WPM outside/);
    expect(winner.index).toBe(2);
  });

  it("disqualifies duration drift from the median", () => {
    const { ranked } = rankTakes([
      take({ index: 1, durationSec: 5 }),
      take({ index: 2, durationSec: 5.1 }),
      take({ index: 3, durationSec: 9 }),
    ]);
    expect(ranked.find((r) => r.index === 3).disqualified).toMatch(/drifts/);
  });

  it("prefers the livelier take when pacing and duration agree", () => {
    const { winner, ranked } = rankTakes([
      take({ index: 1, lra: 2.7, crestDb: 11 }),
      take({ index: 2, lra: 5.9, crestDb: 14 }),
      take({ index: 3, lra: 3.1, crestDb: 12 }),
    ]);
    expect(winner.index).toBe(2);
    expect(ranked[0].score).toBeGreaterThan(ranked[1].score);
  });

  it("keeps failed takes in the list with the reason", () => {
    const { ranked, winner } = rankTakes([
      take({ index: 1, error: "engine returned no audio" }),
      take({ index: 2, lra: null }),
      take({ index: 3 }),
    ]);
    expect(ranked).toHaveLength(3);
    expect(ranked.find((r) => r.index === 1).disqualified).toMatch(/no audio/);
    expect(ranked.find((r) => r.index === 2).disqualified).toMatch(/missing/);
    expect(winner.index).toBe(3);
  });

  it("returns no winner when every take fails", () => {
    const { winner } = rankTakes([take({ index: 1, error: "boom" })]);
    expect(winner).toBeNull();
  });

  it("scores an all-identical set as a flat tie", () => {
    const { ranked } = rankTakes([take({ index: 1 }), take({ index: 2 })]);
    expect(ranked[0].score).toBeCloseTo(ranked[1].score, 9);
    expect(ranked[0].score).toBeCloseTo(0.2, 9); // fit only, z-scores are 0
  });
});

describe("measureTakeAcoustics (#1654)", () => {
  it("reads duration, loudness and crest off a real voice sample", () => {
    const sample = fileURLToPath(
      new URL("../voice-samples/voice-sample-24k-3s.wav", import.meta.url),
    );
    // The voice samples are local reference material (gitignored), so CI has
    // no file to measure — the metric code is still covered by the fixtures
    // above and by the real Kaggle takes in the research doc.
    if (!existsSync(sample) || !binaryUsable(FFPROBE_BIN)) return;
    const m = measureTakeAcoustics(sample);
    expect(m.error).toBeNull();
    expect(m.durationSec).toBeGreaterThan(2.5);
    expect(m.durationSec).toBeLessThan(3.5);
    expect(m.lufs).toBeLessThan(0);
    expect(m.lra).toBeGreaterThanOrEqual(0);
    expect(m.crestDb).toBeGreaterThan(0);
  });

  it("reports an error for a missing file instead of throwing", () => {
    const m = measureTakeAcoustics("/tmp/definitely-not-here.wav");
    expect(m.error).toMatch(/probe failed/);
    expect(m.lra).toBeNull();
  });
});

describe("auditionTakes orchestration (#1654)", () => {
  it("asks for every take in one batch, under distinct clone ids", async () => {
    const outDir = mkdtempSync(join(tmpdir(), "audition-"));
    const calls = [];
    const metrics = [
      { durationSec: 5, lra: 2.5, crestDb: 11, lufs: -16 },
      { durationSec: 5.2, lra: 6.0, crestDb: 14, lufs: -16 },
      { durationSec: 4.9, lra: 3.2, crestDb: 12, lufs: -16 },
    ];
    const result = await auditionTakes({
      scene: {
        id: 1,
        voiceover:
          "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen",
      },
      outputDir: outDir,
      takes: 3,
      engine: {
        async generate(scenes, dir) {
          calls.push({ scenes, dir });
          return scenes.map((s, i) => ({
            sceneId: s.id,
            audioPath: join(dir, `scene-${s.id}.wav`),
            duration: 5,
          }));
        },
      },
      measure: (file) => metrics[Number(String(file).match(/scene-(\d+)/)[1]) - 1001],
    });
    expect(calls).toHaveLength(1);
    expect(calls[0].scenes.map((s) => s.id)).toEqual([1001, 1002, 1003]);
    expect(result.winner.index).toBe(2);
    expect(result.candidates).toHaveLength(3);
    rmSync(outDir, { recursive: true, force: true });
  });

  it("records a batch failure without throwing", async () => {
    const outDir = mkdtempSync(join(tmpdir(), "audition-"));
    const result = await auditionTakes({
      scene: { id: 1, voiceover: "a b c d e f g h i j k l m n" },
      outputDir: outDir,
      takes: 2,
      engine: {
        async generate() {
          throw new Error("kaggle kernel failed");
        },
      },
      measure: () => ({ durationSec: 4, lra: 3, crestDb: 12, lufs: -16 }),
    });
    expect(result.candidates.every((c) => /kaggle kernel failed/.test(c.error))).toBe(true);
    expect(result.winner).toBeNull();
    rmSync(outDir, { recursive: true, force: true });
  });

  it("marks a take that the batch never returned", async () => {
    const outDir = mkdtempSync(join(tmpdir(), "audition-"));
    const result = await auditionTakes({
      scene: { id: 1, voiceover: "a b c d e f g h i j k l m n o p q" },
      outputDir: outDir,
      takes: 2,
      engine: {
        async generate(scenes, dir) {
          return [{ sceneId: scenes[0].id, audioPath: join(dir, "scene-1001.wav"), duration: 5 }];
        },
      },
      measure: () => ({ durationSec: 5, lra: 3, crestDb: 12, lufs: -16 }),
    });
    expect(result.candidates[1].error).toMatch(/no audio/);
    expect(result.winner.index).toBe(1);
    rmSync(outDir, { recursive: true, force: true });
  });
});

describe("auditionExistingTakes (#1654)", () => {
  it("scores takes from disk without calling an engine", () => {
    const metrics = {
      "scene-1001.wav": { durationSec: 5.0, lra: 2.0, crestDb: 12, lufs: -20 },
      "scene-1002.wav": { durationSec: 4.8, lra: 6.0, crestDb: 15, lufs: -18 },
      "scene-1003.wav": { durationSec: 5.1, lra: 1.0, crestDb: 11, lufs: -22 },
    };
    const result = auditionExistingTakes({
      scene: {
        id: 1,
        voiceover:
          "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen",
      },
      files: Object.keys(metrics),
      measure: (file) => metrics[file],
    });
    expect(result.candidates).toHaveLength(3);
    expect(result.candidates[1].cloneSceneId).toBe(1002);
    expect(result.winner.index).toBe(2);
  });

  it("disqualifies a take whose WPM falls outside the band", () => {
    const result = auditionExistingTakes({
      scene: { id: 1, voiceover: "one two three four five six seven eight nine ten" },
      files: ["scene-1001.wav", "scene-1002.wav", "scene-1003.wav"],
      measure: (file) =>
        file.endsWith("1.wav")
          ? { durationSec: 12, lra: 5, crestDb: 14, lufs: -18 }
          : { durationSec: 3, lra: 5, crestDb: 14, lufs: -18 },
    });
    expect(result.ranked.find((r) => r.index === 1).disqualified).toMatch(/pacing/);
    expect(result.winner.index).toBe(2);
  });
});

describe("ASR onset fidelity (#1666)", () => {
  const line = "NIO's new world model needs 36 times less attention compute on the car.";
  const clean = "NIO's new world model needs 36 times less attention compute on the car.";

  it("accepts a clean transcript", () => {
    expect(assessAsrFidelity(line, clean)).toEqual({ ok: true, issues: [] });
  });

  it("flags a leading vowel fused into the first word", () => {
    const verdict = assessAsrFidelity(
      line,
      "Ineo's new world model needs 36 times less attention compute on the car.",
    );
    expect(verdict.ok).toBe(false);
    expect(verdict.issues[0].code).toBe("onset-insertion");
  });

  it("flags a standalone filler before the first word", () => {
    const verdict = assessAsrFidelity(
      line,
      "A NIO's new world model needs 36 times less attention compute on the car.",
    );
    expect(verdict.ok).toBe(false);
    expect(verdict.issues[0].code).toBe("leading-filler");
  });

  it("does not flag a plausible mishearing that keeps the onset consonant", () => {
    expect(
      assessAsrFidelity(
        line,
        "Neo's new world model needs 36 times less attention compute on the car.",
      ).ok,
    ).toBe(true);
  });

  it("does not flag a Chinese line", () => {
    expect(assessAsrFidelity("英伟达发布新模型", "英伟达发布新模型").ok).toBe(true);
  });

  it("rankTakes refuses a take that said something else", () => {
    const { ranked, winner } = rankTakes([
      take({ index: 1, textIssues: [{ code: "onset-insertion", detail: "extra vowel" }] }),
      take({ index: 2, lra: 1 }),
    ]);
    expect(ranked.find((r) => r.index === 1).disqualified).toMatch(/said something else/);
    expect(winner.index).toBe(2);
  });

  it("applyAsrFidelity disqualifies the bad take and reranks", async () => {
    const scene = { id: 1, voiceover: line };
    const result = {
      candidates: [
        take({ index: 1, audioPath: "/tmp/one.wav", lra: 6 }),
        take({ index: 2, audioPath: "/tmp/two.wav", lra: 1 }),
      ],
    };
    const transcripts = {
      "/tmp/one.wav": "Ineo's new world model needs 36 times less attention compute on the car.",
      "/tmp/two.wav": clean,
    };
    const reranked = await applyAsrFidelity({
      result,
      scene,
      transcribe: async (file) => ({ ok: true, text: transcripts[file] }),
    });
    expect(reranked.candidates[0].textIssues[0].code).toBe("onset-insertion");
    expect(reranked.ranked.find((r) => r.index === 1).disqualified).toMatch(/said something else/);
    expect(reranked.winner.index).toBe(2);
  });

  it("applyAsrFidelity leaves an unverified take in the ranking", async () => {
    const scene = { id: 1, voiceover: line };
    const result = {
      candidates: [take({ index: 1, audioPath: "/tmp/one.wav" })],
    };
    const reranked = await applyAsrFidelity({
      result,
      scene,
      transcribe: async () => ({ ok: false, errorCode: "whisper unavailable" }),
    });
    expect(reranked.candidates[0].asr.ok).toBe(false);
    expect(reranked.winner.index).toBe(1);
  });
});
