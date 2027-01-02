/**
 * CosyVoice3 Modal CUDA adapter — native per-scene speed contract and
 * fail-closed guards.
 *
 * The Modal fallback used to build its own manifest without `speed`, so the
 * #252 pacing loop's 1.2x compensation regenerated the same 1.0x take and the
 * hook stayed below the 115 WPM floor. These tests pin the manifest contract,
 * the Modal script consumer, and the adapter's failure boundaries.
 */
import { describe, it, expect, afterEach, beforeEach } from "vitest";
import { mkdtempSync, readFileSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { buildWavBuffer } from "../lib/audio/wav.mjs";
import { createCosyVoice3ModalCudaEngine } from "../lib/tts/cosyvoice3-modal-cuda.mjs";
import { ROOT_DIR } from "../lib/tts/types.mjs";

const priorProsody = process.env.TTS_PROSODY;
const priorSpeed = process.env.TTS_SPEED;
const WAV_B64 = buildWavBuffer([0.1, -0.1, 0.2], 24000).toString("base64");
const MODAL_SCRIPT_PATH = join(ROOT_DIR, "modal", "cosyvoice3_cuda_modal.py");
const REF_AUDIO_PATH = join(ROOT_DIR, "voice-samples", "voice-sample-24k.wav");

beforeEach(() => {
  delete process.env.TTS_PROSODY;
  delete process.env.TTS_SPEED;
});

afterEach(() => {
  if (priorProsody === undefined) delete process.env.TTS_PROSODY;
  else process.env.TTS_PROSODY = priorProsody;
  if (priorSpeed === undefined) delete process.env.TTS_SPEED;
  else process.env.TTS_SPEED = priorSpeed;
});

const scenes = [
  {
    id: 1,
    voiceover: "China AI Daily Brief, a hook that needs speed compensation.",
    visualType: "hook",
    ttsSpeed: 1.2,
  },
  {
    id: 2,
    voiceover: "A narrative scene that does not need compensation.",
    visualType: "narrative",
  },
];

function successPayload(manifest) {
  return {
    engine: "CosyVoice3-Modal-CUDA",
    segments: manifest.map((s) => ({
      sceneId: s.sceneId,
      output: s.output,
      wav_b64: WAV_B64,
      rtf: 1,
    })),
  };
}

function makeModalExec({ onRun } = {}) {
  let manifest = null;
  return {
    getManifest: () => manifest,
    execFile: async (_bin, args) => {
      if (args[0] === "--version") return { stdout: "modal 0.0-test", stderr: "" };
      const manifestPath = args[args.indexOf("--manifest-file") + 1];
      const outputPath = args[args.indexOf("--output-file") + 1];
      manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
      if (onRun) return onRun({ manifest, outputPath, args });
      writeFileSync(outputPath, JSON.stringify(successPayload(manifest)));
      return { stdout: "", stderr: "" };
    },
  };
}

async function makeEngine(deps = {}) {
  const engine = await createCosyVoice3ModalCudaEngine({
    assumeAvailable: true,
    modalBin: "/fake/modal",
    postProcess: async () => ({ duration: 1.25 }),
    ...deps,
  });
  expect(engine?.name).toBe("cosyvoice3-modal-cuda");
  return engine;
}

function newOutDir() {
  return mkdtempSync(join(tmpdir(), "modal-tts-speed-"));
}

describe("Modal CUDA manifest — per-scene speed parity", () => {
  it("forwards scene.ttsSpeed to the Modal manifest and leaves baseline scenes alone", async () => {
    const outDir = newOutDir();
    const { execFile, getManifest } = makeModalExec();
    const engine = await makeEngine({ execFile });

    const results = await engine.generate(scenes, outDir);

    const manifest = getManifest();
    expect(manifest).toHaveLength(2);
    expect(manifest[0].speed).toBe(1.2);
    expect(manifest[1].speed).toBeUndefined();
    expect(manifest[0].instruct_text).toMatch(/<\|endofprompt\|>/);
    expect(results).toHaveLength(2);
    expect(results[0].duration).toBe(1.25);
  });

  it("the Modal Python script consumes manifest speed and always uses inference_instruct2", () => {
    const py = readFileSync(MODAL_SCRIPT_PATH, "utf8");
    expect(py).toContain("DEFAULT_INSTRUCT = (");
    expect(py).toContain("speed?");
    expect(py).toContain('kwargs["speed"] = t["speed"]');
    expect(py).toMatch(/for j in cosyvoice\.inference_instruct2\(t\["text"\], instruct, ref_path, \*\*kwargs\):/);
    expect(py).not.toContain("cosyvoice.inference(");
  });
});

describe("Modal CUDA adapter — availability and failure boundaries", () => {
  it("returns null when the modal script or ref audio is missing", async () => {
    const deps = { modalBin: "/fake/modal", execFile: async () => ({ stdout: "", stderr: "" }) };
    const missingScript = await createCosyVoice3ModalCudaEngine({
      ...deps,
      modalScriptPath: "/no/such/cosyvoice3_cuda_modal.py",
      refAudioPath: REF_AUDIO_PATH,
    });
    expect(missingScript).toBeNull();
    const missingRef = await createCosyVoice3ModalCudaEngine({
      ...deps,
      modalScriptPath: MODAL_SCRIPT_PATH,
      refAudioPath: "/no/such/ref.wav",
    });
    expect(missingRef).toBeNull();
    const rejectedProbe = await createCosyVoice3ModalCudaEngine({
      modalBin: "/fake/modal",
      modalScriptPath: MODAL_SCRIPT_PATH,
      refAudioPath: REF_AUDIO_PATH,
      execFile: async () => {
        throw new Error("modal not authenticated");
      },
    });
    expect(rejectedProbe).toBeNull();
  });

  it("surfaces stderr diagnostics when modal run fails", async () => {
    const engine = await makeEngine({
      execFile: async () => {
        const error = new Error("Command failed");
        error.stderr = "expired token: run modal token new";
        throw error;
      },
    });
    await expect(engine.generate(scenes, newOutDir())).rejects.toThrow(
      /Modal run failed: Command failed[\s\S]*expired token/,
    );
  });

  it("fails closed when output.json is missing, malformed, or has invalid segments", async () => {
    const missing = await makeEngine({
      execFile: makeModalExec({ onRun: async () => ({ stdout: "", stderr: "" }) }).execFile,
    });
    await expect(missing.generate(scenes, newOutDir())).rejects.toThrow(
      "Modal script did not produce output.json",
    );

    const malformedJson = await makeEngine({
      execFile: makeModalExec({
        onRun: async ({ outputPath }) => {
          writeFileSync(outputPath, "{not json");
          return { stdout: "", stderr: "" };
        },
      }).execFile,
    });
    await expect(malformedJson.generate(scenes, newOutDir())).rejects.toThrow(/not valid JSON/);

    const badSegments = await makeEngine({
      execFile: makeModalExec({
        onRun: async ({ outputPath }) => {
          writeFileSync(outputPath, JSON.stringify({ segments: null }));
          return { stdout: "", stderr: "" };
        },
      }).execFile,
    });
    await expect(badSegments.generate(scenes, newOutDir())).rejects.toThrow(
      /segments must be an array/,
    );

    const missingWav = await makeEngine({
      execFile: makeModalExec({
        onRun: async ({ outputPath }) => {
          writeFileSync(
            outputPath,
            JSON.stringify({ segments: [{ sceneId: 1, output: "scene-1.wav" }] }),
          );
          return { stdout: "", stderr: "" };
        },
      }).execFile,
    });
    await expect(missingWav.generate(scenes, newOutDir())).rejects.toThrow(/missing wav_b64/);

    const allErrors = await makeEngine({
      execFile: makeModalExec({
        onRun: async ({ outputPath }) => {
          writeFileSync(
            outputPath,
            JSON.stringify({ segments: [{ sceneId: 1, error: "boom" }] }),
          );
          return { stdout: "", stderr: "" };
        },
      }).execFile,
    });
    await expect(allErrors.generate(scenes, newOutDir())).rejects.toThrow(
      "No successful TTS results from Modal CUDA",
    );
  });

  it("skips failed segments and returns each successful segment", async () => {
    let outDir;
    const engine = await makeEngine({
      execFile: makeModalExec({
        onRun: async ({ outputPath }) => {
          writeFileSync(
            outputPath,
            JSON.stringify({
              segments: [
                { sceneId: 1, error: "boom" },
                { sceneId: 2, wav_b64: WAV_B64, rtf: 1 },
              ],
            }),
          );
          return { stdout: "", stderr: "" };
        },
      }).execFile,
    });
    outDir = newOutDir();
    const results = await engine.generate(scenes, outDir);
    expect(results).toEqual([
      { sceneId: 2, audioPath: join(outDir, "scene-2.wav"), duration: 1.25 },
    ]);
  });
});
