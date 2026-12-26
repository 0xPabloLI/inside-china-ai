/**
 * CosyVoice3 Hugging Face ZeroGPU engine adapter (fallback-only, free tier).
 *
 * Calls the official Space `FunAudioLLM/Fun-CosyVoice3-0.5B` (Gradio API,
 * zero-a10g / RTX Pro 6000 Blackwell). The Space runs the same
 * `FunAudioLLM/Fun-CosyVoice3-0.5B-2512` weights as the Kaggle/Colab/Modal
 * engines, but its `instruct` dropdown only accepts dialect presets — custom
 * emotion instructs are rejected. This adapter therefore uses `zero_shot`
 * cloning with a <=10s prompt clip (first sentence of the repo voice sample),
 * which is compatible with the free tier (5 min/day, 24h reset, each call
 * capped at 200 characters).
 *
 * It is a fallback before paid Modal: any Space/quota/network/character-limit
 * failure raises `TTS_PROVIDER_UNAVAILABLE`, so the registry can advance to
 * the next CUDA provider. It never silently downgrades to F5/MLX.
 *
 * Requirements:
 *   - `gradio_client` in the Python env (`~/.video-tts-env/bin/python`)
 *   - HF token in `~/.cache/huggingface/token` or `HF_TOKEN`
 *   - repo voice sample + reference text under `scripts/short-video/voice-samples/`
 */

import { execFile } from "child_process";
import { createHash } from "crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { homedir } from "os";
import { join } from "path";
import { promisify } from "util";
import { ROOT_DIR } from "./types.mjs";
import { postProcessBatch, engineTtsText } from "./post-process.mjs";
import { resolveSilenceFloorMs } from "./silence-trim.mjs";
import { assertRiffWaveHeader } from "../audio/wav.mjs";

const execFileAsync = promisify(execFile);

const HF_HELPER = join(ROOT_DIR, "hf", "zerogpu_tts.py");
const CV3_REF_AUDIO = join(ROOT_DIR, "voice-samples", "voice-sample-24k.wav");
const CV3_REF_TEXT = join(ROOT_DIR, "voice-samples", "voice-sample-ref-text.txt");
const SPACE_ID = process.env.COSYVOICE3_ZEROGPU_SPACE || "FunAudioLLM/Fun-CosyVoice3-0.5B";
const PROMPT_CLIP_SECONDS = Number.parseFloat(
  process.env.COSYVOICE3_ZEROGPU_PROMPT_SECONDS || "7.6",
);
const ZEROGPU_TIMEOUT_MS = Number.parseInt(
  process.env.COSYVOICE3_ZEROGPU_TIMEOUT_MS || "1200000",
  10, // 20 min batch ceiling; each Space call has its own 60s GPU window
);
const MAX_TEXT_CHARS = 200;

/** First sentence of the reference transcript — matches the 7.6s prompt clip. */
export function extractFirstPromptSentence(text) {
  const trimmed = String(text ?? "").trim();
  if (!trimmed) return "";
  const match = trimmed.match(/^[\s\S]*?[.!?](?=\s|$)/);
  return (match ? match[0] : trimmed).trim();
}

function resolvePythonBin(deps = {}) {
  if (deps.pythonBin) return deps.pythonBin;
  if (process.env.COSYVOICE3_ZEROGPU_PYTHON) return process.env.COSYVOICE3_ZEROGPU_PYTHON;
  for (const candidate of [
    join(homedir(), ".video-tts-env", "bin", "python"),
    "/opt/homebrew/bin/python3",
    "/usr/local/bin/python3",
  ]) {
    if (existsSync(candidate)) return candidate;
  }
  return "python3";
}

function resolveToken() {
  if (process.env.HF_TOKEN && process.env.HF_TOKEN.trim()) return process.env.HF_TOKEN.trim();
  const tokenPath = join(homedir(), ".cache", "huggingface", "token");
  try {
    return readFileSync(tokenPath, "utf-8").trim();
  } catch {
    return "";
  }
}

function providerUnavailable(message, cause) {
  const error = new Error(message);
  error.code = "TTS_PROVIDER_UNAVAILABLE";
  if (cause) error.cause = cause;
  return error;
}

async function isAvailable(deps = {}) {
  if (deps.available !== undefined) return Boolean(deps.available);
  if (!existsSync(HF_HELPER) || !existsSync(CV3_REF_AUDIO) || !existsSync(CV3_REF_TEXT)) {
    return false;
  }
  if (!resolveToken()) return false;
  try {
    await execFileAsync(resolvePythonBin(deps), ["-c", "import gradio_client"], {
      timeout: 15000,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Create the Hugging Face ZeroGPU CosyVoice3 adapter.
 * @param {object} [deps] - test seam (pythonBin / available / refText)
 * @returns {Promise<TTSEngine|null>}
 */
export async function createCosyVoice3HFZeroGPUEngine(deps = {}) {
  if (!(await isAvailable(deps))) return null;

  // `deps.refText` lets tests skip the local, untracked voice-samples transcript file.
  const refText = deps.refText ?? readFileSync(CV3_REF_TEXT, "utf-8");
  const promptText = extractFirstPromptSentence(refText);
  if (!promptText || promptText.length > MAX_TEXT_CHARS) {
    throw new Error(
      `HF ZeroGPU prompt text is empty or exceeds ${MAX_TEXT_CHARS} characters (${promptText.length})`,
    );
  }
  const promptHash = createHash("sha1").update(promptText).digest("hex").slice(0, 8);

  return {
    name: "cosyvoice3-hf-zerogpu",
    info: `CosyVoice3-HF-ZeroGPU (${SPACE_ID}, zero-shot ${PROMPT_CLIP_SECONDS}s clip, prompt ${promptHash})`,
    useSilenceFilter: true,
    silenceFloorMs: resolveSilenceFloorMs(),
    resample: true,
    // No `instructForScene`: the official Space only accepts dialect presets in
    // instruct mode; zero-shot cloning uses the prompt clip instead.

    async generate(scenes, outputDir) {
      const manifest = scenes.map((s) => {
        const text = s.ttsText || engineTtsText(s.voiceover);
        return { sceneId: s.id, text, output: `scene-${s.id}.wav` };
      });
      const tooLong = manifest.filter((m) => Array.from(m.text).length > MAX_TEXT_CHARS);
      if (tooLong.length > 0) {
        throw providerUnavailable(
          `HF ZeroGPU Space limits each request to ${MAX_TEXT_CHARS} characters ` +
            `(scene ${tooLong[0].sceneId} has ${Array.from(tooLong[0].text).length})`,
        );
      }

      const tempDir = join(outputDir, ".hf-zerogpu");
      mkdirSync(tempDir, { recursive: true });
      const refClipPath = join(tempDir, `ref-prompt-${PROMPT_CLIP_SECONDS}s.wav`);
      const manifestPath = join(tempDir, "manifest.json");
      const summaryPath = join(tempDir, "summary.json");
      writeFileSync(
        manifestPath,
        JSON.stringify(
          {
            space_id: SPACE_ID,
            prompt_text: promptText,
            seed: 0,
            segments: manifest,
          },
          null,
          2,
        ),
      );

      try {
        await execFileAsync(
          process.env.FFMPEG_BIN || "ffmpeg",
          [
            "-y",
            "-i",
            CV3_REF_AUDIO,
            "-t",
            String(PROMPT_CLIP_SECONDS),
            "-ar",
            "24000",
            "-ac",
            "1",
            refClipPath,
          ],
          { timeout: 30000 },
        );
      } catch (err) {
        throw providerUnavailable(
          `HF ZeroGPU could not trim reference clip: ${err?.message?.split("\n")[0] ?? err}`,
          err,
        );
      }

      console.log(
        `  📤 Running HF ZeroGPU CosyVoice3 Space (${manifest.length} segments, zero-shot ${PROMPT_CLIP_SECONDS}s prompt)...`,
      );
      try {
        const { stdout } = await execFileAsync(
          resolvePythonBin(deps),
          [
            HF_HELPER,
            "--manifest-file",
            manifestPath,
            "--ref-audio",
            refClipPath,
            "--output-dir",
            tempDir,
          ],
          {
            timeout: ZEROGPU_TIMEOUT_MS,
            maxBuffer: 50 * 1024 * 1024,
            env: { ...process.env, HF_TOKEN: resolveToken() },
          },
        );
        if (stdout) console.log(stdout.split("\n").slice(-8).join("\n"));
      } catch (err) {
        const detail = (err?.stderr || err?.stdout || err?.message || String(err))
          .trim()
          .split("\n")
          .slice(-3)
          .join(" ");
        throw providerUnavailable(`HF ZeroGPU Space call failed: ${detail.slice(0, 500)}`, err);
      }

      if (!existsSync(summaryPath)) {
        throw providerUnavailable("HF ZeroGPU helper produced no summary.json");
      }
      const summary = JSON.parse(readFileSync(summaryPath, "utf-8"));
      const failed = (summary.segments ?? []).filter((s) => s.error);
      if (failed.length > 0) {
        throw providerUnavailable(
          `HF ZeroGPU failed for ${failed.length} scene(s): ` +
            failed
              .map((f) => `scene-${f.sceneId}: ${f.error}`)
              .join("; ")
              .slice(0, 500),
        );
      }

      process.env.TTS_HIGHPASS = "0";
      process.env.TTS_DENOISE = "0";

      const results = [];
      for (const seg of summary.segments ?? []) {
        const sceneId = Number(seg.sceneId);
        if (!Number.isInteger(sceneId) || sceneId < 1 || sceneId > 9999) {
          throw providerUnavailable(
            `HF ZeroGPU returned an invalid scene id: ${JSON.stringify(seg.sceneId)}`,
          );
        }
        const sourcePath = join(tempDir, seg.output);
        if (!existsSync(sourcePath)) {
          throw providerUnavailable(`HF ZeroGPU output missing for scene ${sceneId}`);
        }
        assertRiffWaveHeader(readFileSync(sourcePath), `scene ${sceneId}`);
        const destPath = join(outputDir, `scene-${sceneId}.wav`);
        writeFileSync(destPath, readFileSync(sourcePath));
        const { duration } = await postProcessBatch(destPath, {
          useSilenceFilter: true,
          silenceFloorMs: resolveSilenceFloorMs(),
          resample: true,
          prosody: null,
        });
        results.push({ sceneId, audioPath: destPath, duration });
        console.log(`  Scene ${sceneId}: ${duration.toFixed(2)}s (HF ZeroGPU)`);
      }
      if (results.length === 0) {
        throw providerUnavailable("HF ZeroGPU returned no successful TTS results");
      }
      return results;
    },
  };
}
