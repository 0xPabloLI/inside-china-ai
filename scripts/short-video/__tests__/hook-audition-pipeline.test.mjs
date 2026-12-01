/**
 * #1654 — hook take audition, wired into the TTS batch behind a default-off flag.
 *
 * The standalone CLI already samples and ranks takes; this suite pins the
 * pipeline seam:
 *
 *   - `HOOK_AUDITION` unset → the engine receives exactly the scenes it always
 *     did (one take per scene), byte-for-byte behaviour unchanged;
 *   - enabled → the hook goes out as N clones in the SAME batch as the body
 *     scenes, exactly one winner comes back under the hook's own id, and the
 *     losing takes leave the cache directory;
 *   - a ranking failure (ffmpeg missing / unreadable take) falls back to the
 *     first take instead of failing the run;
 *   - an approved hook is never re-auditioned — cache hits stay cache hits.
 *
 * The Quality Gate and aligner are mocked (as in the other registry suites);
 * measurement is injected so the test can rank without a real WAV corpus.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

vi.mock("../lib/tts/quality-gate.mjs", () => ({
  runTtsQualityGate: vi.fn(),
}));

vi.mock("../lib/tts/post-process.mjs", () => ({
  runForcedAlignment: vi.fn(),
  getAtempo: vi.fn(() => null),
}));

import { generateTTSWithEngine } from "../lib/tts/registry.mjs";
import { runTtsQualityGate } from "../lib/tts/quality-gate.mjs";
import { runForcedAlignment } from "../lib/tts/post-process.mjs";
import { planTtsScenes, sceneCacheKey, writeSceneMeta } from "../lib/tts/cache.mjs";

function hookScene() {
  return {
    id: 1,
    name: "hook",
    visualType: "hook",
    voiceover:
      "China just dropped a new world model that beats GPT on nine public benchmarks today.",
  };
}

function bodyScene() {
  return {
    id: 2,
    name: "body",
    visualType: "narrative",
    voiceover: "The result is not a single benchmark win but a cheaper way to run the model.",
  };
}

/**
 * Production-shaped fake: one write per scene, duration derived from the id so
 * the audition has a real spread to rank. Clone ids are the audition's own
 * `id * 1000 + n` convention.
 */
function makeEngine({ ext = "wav" } = {}) {
  return {
    name: "cosyvoice3-kaggle-cuda",
    info: "CosyVoice3-Kaggle-CUDA (hook audition seam test)",
    useSilenceFilter: true,
    silenceFloorMs: 250,
    calls: [],
    take: 0,
    async generate(scenes, outputDir) {
      this.calls.push(scenes.map((s) => s.id));
      return scenes.map((s) => {
        const audioPath = join(outputDir, `scene-${s.id}.${ext}`);
        writeFileSync(audioPath, `take-${s.id}-${++this.take}`);
        const cloneIndex = s.id >= 1000 ? s.id % 1000 : 1;
        return {
          sceneId: s.id,
          audioPath,
          duration: 4.0 + cloneIndex * 0.1,
        };
      });
    },
  };
}

/** take 2 is the clear winner: highest dynamics + crest, median duration. */
function measureForAudition(file) {
  const id = Number(String(file).match(/scene-(\d+)/)?.[1] ?? 0);
  const cloneIndex = id >= 1000 ? id % 1000 : 1;
  return {
    durationSec: 4.0 + cloneIndex * 0.1,
    lufs: -16,
    lra: cloneIndex === 2 ? 6 : 1,
    truePeakDb: -1.5,
    crestDb: cloneIndex === 2 ? 14 : 6,
    error: null,
  };
}

function gatePassing(wpm = 180) {
  runTtsQualityGate.mockImplementation(async (scenes, results) => ({
    passed: true,
    failedCount: 0,
    evaluations: results.map((r) => {
      const scene = scenes.find((s) => s.id === r.sceneId);
      // The hook is 15 words; derive its real WPM so the 1.1x floor does not
      // trigger a second pacing batch and mask the audition under test.
      const measured = scene?.visualType === "hook" ? Math.round((15 * 60) / r.duration) : wpm;
      return {
        sceneId: r.sceneId,
        passed: true,
        wpm: measured,
        issues: [],
        failureClass: null,
      };
    }),
  }));
}

describe("#1654 hook audition pipeline seam", () => {
  let dir;

  beforeEach(() => {
    vi.clearAllMocks();
    dir = mkdtempSync(join(tmpdir(), "hook-audition-seam-"));
    delete process.env.HOOK_AUDITION;
    delete process.env.HOOK_AUDITION_TAKES;
    delete process.env.TTS_SKIP_QUALITY_GATE;
    runForcedAlignment.mockResolvedValue({ skipped: true });
    gatePassing();
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
    delete process.env.HOOK_AUDITION;
    delete process.env.HOOK_AUDITION_TAKES;
    delete process.env.TTS_SKIP_QUALITY_GATE;
  });

  it("leaves the batch untouched when the flag is off", async () => {
    const engine = makeEngine();
    const results = await generateTTSWithEngine([hookScene(), bodyScene()], dir, engine, {
      useCache: true,
      runAlignment: false,
      maxRetries: 0,
      hookAuditionMeasure: measureForAudition,
    });

    expect(engine.calls).toEqual([[1, 2]]);
    expect(results.map((r) => r.sceneId)).toEqual([1, 2]);
    expect(results.every((r) => r.audition === undefined)).toBe(true);
    expect(existsSync(join(dir, "_hook_audition"))).toBe(false);
  });

  it("samples N hook takes in the same batch and ships exactly one winner", async () => {
    process.env.HOOK_AUDITION = "1";
    process.env.HOOK_AUDITION_TAKES = "3";
    const engine = makeEngine();
    const results = await generateTTSWithEngine([hookScene(), bodyScene()], dir, engine, {
      useCache: true,
      runAlignment: false,
      maxRetries: 0,
      hookAuditionMeasure: measureForAudition,
    });

    // One engine call, clones for the hook plus the body scene — no second
    // Kaggle push just for the audition.
    expect(engine.calls).toEqual([[1001, 1002, 1003, 2]]);
    expect(results.map((r) => r.sceneId).sort()).toEqual([1, 2]);

    const hook = results.find((r) => r.sceneId === 1);
    expect(hook.audioPath).toBe(join(dir, "scene-1.wav"));
    expect(hook.duration).toBe(4.2);
    expect(hook.audition).toMatchObject({ takes: 3, winnerIndex: 2 });

    // Losing takes are audit material, not cache entries.
    expect(existsSync(join(dir, "scene-1001.wav"))).toBe(false);
    expect(existsSync(join(dir, "scene-1003.wav"))).toBe(false);
    const auditions = readdirSync(join(dir, "_hook_audition"));
    expect(auditions).toHaveLength(1);
    expect(readdirSync(join(dir, "_hook_audition", auditions[0])).sort()).toEqual([
      "scene-1001.wav",
      "scene-1002.wav",
      "scene-1003.wav",
    ]);

    // The winner was verified and promoted under the hook's normal cache key.
    const plan = planTtsScenes(dir, [hookScene(), bodyScene()], engine);
    expect(plan.approved.map((a) => a.sceneId).sort()).toEqual([1, 2]);
  });

  it("falls back to the first take when ranking cannot measure anything", async () => {
    process.env.HOOK_AUDITION = "1";
    process.env.HOOK_AUDITION_TAKES = "3";
    const engine = makeEngine();
    const results = await generateTTSWithEngine([hookScene(), bodyScene()], dir, engine, {
      useCache: true,
      runAlignment: false,
      maxRetries: 0,
      hookAuditionMeasure: () => {
        throw new Error("ffmpeg unavailable");
      },
    });

    expect(engine.calls).toEqual([[1001, 1002, 1003, 2]]);
    const hook = results.find((r) => r.sceneId === 1);
    expect(hook.duration).toBe(4.1);
    expect(hook.audition).toMatchObject({ fallback: "first-take", takes: 3 });
  });

  it("keeps the winner's extension for mp3 fallback engines", async () => {
    process.env.HOOK_AUDITION = "1";
    process.env.HOOK_AUDITION_TAKES = "3";
    const engine = makeEngine({ ext: "mp3" });
    const results = await generateTTSWithEngine([hookScene(), bodyScene()], dir, engine, {
      useCache: true,
      runAlignment: false,
      maxRetries: 0,
      hookAuditionMeasure: measureForAudition,
    });

    const hook = results.find((r) => r.sceneId === 1);
    expect(hook.audioPath).toBe(join(dir, "scene-1.mp3"));
    expect(existsSync(join(dir, "scene-1.mp3"))).toBe(true);
    expect(existsSync(join(dir, "scene-1.wav"))).toBe(false);
  });

  it("regenerates the hook normally when the audition batch returns no clone audio", async () => {
    process.env.HOOK_AUDITION = "1";
    process.env.HOOK_AUDITION_TAKES = "3";
    const engine = makeEngine();
    const originalGenerate = engine.generate.bind(engine);
    let first = true;
    engine.generate = async (scenes, outputDir) => {
      if (!first) return originalGenerate(scenes, outputDir);
      first = false;
      engine.calls.push(scenes.map((s) => s.id));
      // Simulate a kernel that dropped every clone but still returned the body.
      return scenes
        .filter((s) => s.id < 1000)
        .map((s) => {
          const audioPath = join(outputDir, `scene-${s.id}.wav`);
          writeFileSync(audioPath, `body-${s.id}`);
          return { sceneId: s.id, audioPath, duration: 4.0 };
        });
    };

    const results = await generateTTSWithEngine([hookScene(), bodyScene()], dir, engine, {
      useCache: true,
      runAlignment: false,
      maxRetries: 0,
      hookAuditionMeasure: measureForAudition,
    });

    expect(engine.calls).toEqual([[1001, 1002, 1003, 2], [1]]);
    const hook = results.find((r) => r.sceneId === 1);
    expect(hook.audioPath).toBe(join(dir, "scene-1.wav"));
    expect(hook.audition).toBeUndefined();
  });

  it("never re-auditions an approved hook", async () => {
    process.env.HOOK_AUDITION = "1";
    const engine = makeEngine();
    const hook = hookScene();
    const audioPath = join(dir, "scene-1.wav");
    writeFileSync(audioPath, "approved-hook");
    writeSceneMeta(dir, hook.id, {
      key: sceneCacheKey(engine, hook, 1.1),
      duration: 4.0,
      engine: engine.name,
      audioPath,
      ttsSpeed: 1.1,
    });
    hook.ttsSpeed = 1.1;

    await generateTTSWithEngine([hook, bodyScene()], dir, engine, {
      useCache: true,
      runAlignment: false,
      maxRetries: 0,
      hookAuditionMeasure: measureForAudition,
    });

    expect(engine.calls).toEqual([[2]]);
  });
});
