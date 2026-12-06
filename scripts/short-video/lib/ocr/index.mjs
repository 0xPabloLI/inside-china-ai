/**
 * OCR adapters for the post-render subtitle gate (#1782).
 *
 * Reuses the local Vision helper shipped for the 2C text audit (#1711):
 * `lib/ocr/vision-ocr.swift`, compiled and cached by `vertical-ocr.mjs`.
 * No image leaves the machine and no model weights are downloaded.
 *
 * The gate only needs the recognized text per frame; geometry/confidence stay
 * in `vertical-ocr.mjs`. Tesseract is the optional Linux fallback and prefers
 * `chi_sim+eng` when the language data is installed.
 *
 * @module ocr
 */

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { ocrImage } from "../vertical-ocr.mjs";

function commandExists(command) {
  const result = spawnSync(command, ["--version"], { encoding: "utf8", timeout: 5000 });
  return result.status === 0 || result.status === null;
}

function resolveTesseract(env = process.env) {
  if (env.TESSERACT_PATH) return env.TESSERACT_PATH;
  return (
    ["/opt/homebrew/bin/tesseract", "/usr/local/bin/tesseract", "/usr/bin/tesseract"].find(
      (candidate) => existsSync(candidate),
    ) ?? null
  );
}

function tesseractLanguages(binary) {
  const result = spawnSync(binary, ["--list-langs"], { encoding: "utf8", timeout: 10000 });
  const languages = String(result.stdout ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("List of available"));
  return languages;
}

function visionProvider() {
  return {
    id: "macos-vision",
    recognize(paths) {
      const results = new Map();
      for (const path of paths) {
        const result = ocrImage(path, { backend: "vision" });
        if (!result.ok) {
          throw new Error(`macOS Vision OCR failed for ${path}: ${result.error}`);
        }
        results.set(path, result.text);
      }
      return results;
    },
  };
}

function tesseractProvider(env = process.env) {
  const binary = resolveTesseract(env);
  if (!binary) return null;
  const languages = tesseractLanguages(binary);
  const language = languages.includes("chi_sim") ? "chi_sim+eng" : "eng";

  return {
    id: `tesseract:${language}`,
    recognize(paths) {
      const results = new Map();
      for (const path of paths) {
        const result = spawnSync(binary, [path, "stdout", "-l", language, "--psm", "6"], {
          encoding: "utf8",
          timeout: 60000,
          maxBuffer: 16 * 1024 * 1024,
        });
        if (result.status !== 0) {
          throw new Error(
            `tesseract OCR failed for ${path}: ${String(result.stderr ?? "").trim() || `exit ${result.status}`}`,
          );
        }
        results.set(path, String(result.stdout ?? "").trim());
      }
      return results;
    },
  };
}

/**
 * Pick a local OCR backend: explicit `RENDER_SUBTITLE_OCR` override, otherwise
 * Vision on a Mac with Swift, then tesseract. Returns `null` when no local
 * backend exists — the caller must fail closed, not skip the gate.
 *
 * @param {{platform?: NodeJS.Platform, env?: NodeJS.ProcessEnv}} [options]
 * @returns {{id: string, recognize: (paths: string[]) => Map<string, string>} | null}
 */
export function resolveOcrProvider({ platform = process.platform, env = process.env } = {}) {
  const forced = String(env.RENDER_SUBTITLE_OCR ?? "")
    .trim()
    .toLowerCase();
  if (forced === "off" || forced === "none") return null;
  if (forced === "vision") return visionProvider();
  if (forced === "tesseract") return tesseractProvider(env);

  if (platform === "darwin" && commandExists("swiftc")) return visionProvider();
  return tesseractProvider(env);
}
