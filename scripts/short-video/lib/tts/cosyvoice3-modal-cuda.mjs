/**
 * CosyVoice3 Modal CUDA engine adapter.
 *
 * Runs CosyVoice3 on Modal A100 GPU (paid, ~$30/mo) with full CUDA emotion fidelity.
 * Fallback for when Kaggle P100 quota (30h/week) is exhausted — same CUDA EP, same
 * emotion quality as Kaggle CUDA baseline.
 *
 * Workflow:
 *   1. Build the shared CUDA manifest from scenes (text, instruct_text and
 *      per-scene speed compensation — same contract as Kaggle and Colab)
 *   2. Write manifest JSON to temp file
 *   3. Run `modal run cosyvoice3_cuda_modal.py --manifest-file ... --ref-audio ... --output-file ...`
 *   4. Parse output JSON (contains base64-encoded WAV per segment)
 *   5. Decode WAVs, post-process (resample 44.1kHz), return results
 *
 * Cost: ~$0.20-0.50/batch on A100 (first run downloads model ~10min, cached in volume after).
 * Inference: ~1-2 min for 6-8 segments on A100 (faster than Kaggle P100).
 *
 * Requirements:
 *   - Modal CLI installed + authenticated (`modal token new`)
 *   - Ref audio file at scripts/short-video/voice-samples/voice-sample-24k.wav
 *
 * License: Apache-2.0 (CosyVoice3) — commercial OK.
 */

import { execFile } from "child_process";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "fs";
import { homedir } from "os";
import { join } from "path";
import { promisify } from "util";
import { ROOT_DIR } from "./types.mjs";
import { postProcessBatch } from "./post-process.mjs";
import { buildCV3CudaManifest } from "./cosyvoice3-kaggle-cuda.mjs";
import { INSTRUCT_FORMAT, createInstructResolver } from "./instruct.mjs";
import { assertRiffWaveHeader } from "../audio/wav.mjs";

const execFileAsync = promisify(execFile);

// ── Config ──
const MODAL_SCRIPT = join(ROOT_DIR, "modal", "cosyvoice3_cuda_modal.py");
const MODAL_TIMEOUT_MS = parseInt(process.env.COSYVOICE3_MODAL_TIMEOUT_MS || "1800000", 10); // 30 min default
const CV3_REF_AUDIO = join(ROOT_DIR, "voice-samples", "voice-sample-24k.wav");

/** Locate the Modal CLI even when the pipeline PATH omits ~/.video-tts-env/bin. */
function resolveModalBin() {
  if (process.env.MODAL_CLI) return process.env.MODAL_CLI;
  for (const candidate of [
    join(homedir(), ".video-tts-env", "bin", "modal"),
    join(homedir(), ".local", "bin", "modal"),
    "/opt/homebrew/bin/modal",
    "/usr/local/bin/modal",
  ]) {
    if (existsSync(candidate)) return candidate;
  }
  return "modal";
}

// ── Emotion instructions ──
// #270: the instruct standard (Persona + Accent + Emotion + Pacing, #234) has
// ONE source — ./instruct.mjs. This adapter used to carry a 4-entry
// INSTRUCT_MAP holding the PRE-#234 wording (no persona, no "standard American
// English"), and silently resolved nothing for the five styles it lacked
// (#273 P1.3). CUDA (PyTorch) instruct format requires the <|endofprompt|>
// suffix, so the resolver is bound to the PYTORCH format.
// Exported so the Quality Gate can re-validate what this engine resolved.
export const resolveInstructForScene = createInstructResolver({
  format: INSTRUCT_FORMAT.PYTORCH,
});

/**
 * Check if Modal CLI is available and authenticated.
 * @returns {Promise<boolean>}
 */
async function isAvailable(deps = {}) {
  const modalScript = deps.modalScriptPath ?? MODAL_SCRIPT;
  const refAudio = deps.refAudioPath ?? CV3_REF_AUDIO;
  if (!existsSync(modalScript)) return false;
  if (!existsSync(refAudio)) return false;
  try {
    const execFileImpl = deps.execFile ?? execFileAsync;
    const modalBin = deps.modalBin ?? resolveModalBin();
    await execFileImpl(modalBin, ["--version"]);
    return true;
  } catch {
    return false;
  }
}

/**
 * Create CosyVoice3 Modal CUDA engine instance.
 * @param {object} [deps] - injectable seams for tests
 * @returns {Promise<TTSEngine|null>} null if not available.
 */
export async function createCosyVoice3ModalCudaEngine(deps = {}) {
  if (!deps.assumeAvailable && !(await isAvailable(deps))) return null;

  const execFileImpl = deps.execFile ?? execFileAsync;
  const postProcessImpl = deps.postProcess ?? postProcessBatch;
  const modalBin = deps.modalBin ?? resolveModalBin();
  const refAudio = deps.refAudioPath ?? CV3_REF_AUDIO;
  const modalScript = deps.modalScriptPath ?? MODAL_SCRIPT;

  return {
    name: "cosyvoice3-modal-cuda",
    info: `CosyVoice3-Modal-CUDA (A100, cloned from ${refAudio})`,
    useSilenceFilter: false,
    resample: true,
    // #244: cache-key seam — see cosyvoice3-kaggle-cuda.mjs.
    instructForScene: resolveInstructForScene,

    async generate(scenes, outputDir) {
      // One CUDA manifest contract for Kaggle, Colab and Modal: including the
      // per-scene `speed` compensation (#252) the pacing loop writes.
      const manifest = buildCV3CudaManifest(scenes);

      for (const s of scenes) {
        const instruct = resolveInstructForScene(s);
        if (instruct) {
          const style = s.refStyle || s.visualType;
          console.log(`  🎭 Scene ${s.id}: ${style} → emotion instruct (CUDA)`);
        }
      }

      // ── Prepare temp files ──
      const tempDir = join(outputDir, ".modal-run");
      mkdirSync(tempDir, { recursive: true });
      const manifestPath = join(tempDir, "manifest.json");
      const outputPath = join(tempDir, "output.json");
      writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

      // ── Run Modal script ──
      console.log(`  📤 Running Modal CosyVoice3 CUDA (${manifest.length} segments)...`);
      console.log(
        `  ⏳ Timeout: ${Math.round(MODAL_TIMEOUT_MS / 60000)}min (first run includes model download)`,
      );

      let stdout;
      let stderr;
      try {
        ({ stdout, stderr } = await execFileImpl(
          modalBin,
          [
            "run",
            modalScript,
            "--manifest-file",
            manifestPath,
            "--ref-audio",
            refAudio,
            "--output-file",
            outputPath,
          ],
          { timeout: MODAL_TIMEOUT_MS, maxBuffer: 50 * 1024 * 1024 },
        ));
      } catch (e) {
        const stderrTail = typeof e?.stderr === "string" ? e.stderr.trim().slice(-2000) : "";
        throw new Error(
          `Modal run failed: ${e.message}` +
            (stderrTail ? `\n--- modal stderr tail ---\n${stderrTail}` : "") +
            `\nCheck \`modal token new\`, Modal quota/account limits, and the script at ${modalScript}.`,
          { cause: e },
        );
      }

      if (stdout) console.log(stdout.split("\n").slice(-5).join("\n"));

      // ── Read output ──
      if (!existsSync(outputPath)) {
        if (stderr) console.error(stderr.slice(-2000));
        throw new Error("Modal script did not produce output.json");
      }
      let summary;
      try {
        summary = JSON.parse(readFileSync(outputPath, "utf-8"));
      } catch (e) {
        throw new Error(`Modal output.json is not valid JSON: ${e.message}`, { cause: e });
      }
      if (!Array.isArray(summary?.segments)) {
        throw new Error("Modal output.json is malformed: segments must be an array");
      }
      const failed = summary.segments.filter((s) => s.error);
      if (failed.length > 0) {
        console.error(
          `  ⚠️ ${failed.length} segments failed: ${failed.map((f) => `scene-${f.sceneId}`).join(", ")}`,
        );
      }

      // ── Decode WAVs + post-process ──
      process.env.TTS_HIGHPASS = "0";
      process.env.TTS_DENOISE = "0";

      const finalResults = [];
      for (const s of summary.segments) {
        if (s.error) continue;
        const sceneId = Number(s.sceneId);
        if (!Number.isInteger(sceneId) || sceneId < 1 || sceneId > 9999) {
          throw new Error(`Modal returned an invalid scene id: ${JSON.stringify(s.sceneId)}`);
        }
        if (typeof s.wav_b64 !== "string" || s.wav_b64.length === 0) {
          throw new Error(`Modal segment scene-${sceneId} is missing wav_b64`);
        }
        // nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal
        const destPath = join(outputDir, `scene-${sceneId}.wav`);
        const wavBuffer = Buffer.from(s.wav_b64, "base64");
        assertRiffWaveHeader(wavBuffer, `scene ${sceneId}`);
        writeFileSync(destPath, wavBuffer);

        const { duration } = await postProcessImpl(destPath, {
          useSilenceFilter: false,
          resample: true,
          prosody: null,
        });
        finalResults.push({ sceneId, audioPath: destPath, duration });
        console.log(`  Scene ${sceneId}: ${duration.toFixed(2)}s (RTF ${s.rtf || "?"}x)`);
      }

      if (finalResults.length === 0) {
        throw new Error("No successful TTS results from Modal CUDA");
      }

      return finalResults;
    },
  };
}
