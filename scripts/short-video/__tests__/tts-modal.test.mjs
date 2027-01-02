/**
 * CosyVoice3 Modal CUDA adapter — native per-scene speed contract.
 *
 * The Modal fallback used to build its own manifest without `speed`, so the
 * #252 pacing loop's 1.2x compensation regenerated the same 1.0x take and the
 * hook stayed below the 115 WPM floor. These tests pin the manifest contract
 * and the Modal script consumer so a fallback engine cannot silently drop
 * `scene.ttsSpeed` again.
 */
import { describe, it, expect, afterEach } from "vitest";
import { mkdtempSync, readFileSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { buildWavBuffer } from "../lib/audio/wav.mjs";
import { createCosyVoice3ModalCudaEngine } from "../lib/tts/cosyvoice3-modal-cuda.mjs";
import { ROOT_DIR } from "../lib/tts/types.mjs";

const priorProsody = process.env.TTS_PROSODY;

afterEach(() => {
  if (priorProsody === undefined) delete process.env.TTS_PROSODY;
  else process.env.TTS_PROSODY = priorProsody;
});

function makeModalExec() {
  let manifest = null;
  return {
    getManifest: () => manifest,
    execFile: async (_bin, args) => {
      const manifestPath = args[args.indexOf("--manifest-file") + 1];
      const outputPath = args[args.indexOf("--output-file") + 1];
      manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
      const wav = buildWavBuffer([0.1, -0.1, 0.2], 24000).toString("base64");
      writeFileSync(
        outputPath,
        JSON.stringify({
          engine: "CosyVoice3-Modal-CUDA",
          segments: manifest.map((s) => ({
            sceneId: s.sceneId,
            output: s.output,
            wav_b64: wav,
            rtf: 1,
          })),
        }),
      );
      return { stdout: "", stderr: "" };
    },
  };
}

describe("Modal CUDA manifest — per-scene speed parity", () => {
  it("forwards scene.ttsSpeed to the Modal manifest and leaves baseline scenes alone", async () => {
    delete process.env.TTS_PROSODY;
    const outDir = mkdtempSync(join(tmpdir(), "modal-tts-speed-"));
    const { execFile, getManifest } = makeModalExec();
    const engine = await createCosyVoice3ModalCudaEngine({
      assumeAvailable: true,
      modalBin: "/fake/modal",
      execFile,
      postProcess: async () => ({ duration: 1.25 }),
    });
    expect(engine?.name).toBe("cosyvoice3-modal-cuda");

    const results = await engine.generate(
      [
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
      ],
      outDir,
    );

    const manifest = getManifest();
    expect(manifest).toHaveLength(2);
    expect(manifest[0].speed).toBe(1.2);
    expect(manifest[1].speed).toBeUndefined();
    expect(manifest[0].instruct_text).toMatch(/<\|endofprompt\|>/);
    expect(results).toHaveLength(2);
    expect(results[0].duration).toBe(1.25);
  });

  it("the Modal Python script consumes manifest speed for both inference paths", () => {
    const py = readFileSync(join(ROOT_DIR, "modal", "cosyvoice3_cuda_modal.py"), "utf8");
    expect(py).toContain('kwargs["speed"] = t["speed"]');
    expect(py).toMatch(/inference_instruct2\([^\n]*\*\*kwargs\)/);
    expect(py).toMatch(/cosyvoice\.inference\([^\n]*\*\*kwargs\)/);
  });
});
