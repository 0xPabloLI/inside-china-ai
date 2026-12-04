/**
 * vertical-ocr.mjs — local OCR adapters for the 2C text audit (#1711 2C-5).
 *
 * No third-party API: the primary backend is macOS Vision (VNRecognizeText),
 * compiled from `lib/ocr/vision-ocr.swift` on first use; the fallback is a
 * local `tesseract` binary when one is installed. Both are local processes, so
 * the audit runs offline and the clip never leaves the machine.
 *
 * `ocrImage` never throws: a missing compiler, a missing binary or a bad image
 * returns `{ok: false, error}`. The caller writes `unknown` instead of
 * inventing a language verdict.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, renameSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const VISION_SOURCE = join(HERE, "ocr", "vision-ocr.swift");
const VISION_BIN = process.env.VISION_OCR_BIN || join(HERE, "..", "output", "ocr", "vision-ocr");

function run(command, args, { input, timeout = 60000, maxBuffer = 16 * 1024 * 1024 } = {}) {
  return spawnSync(command, args, {
    input,
    encoding: "utf8",
    timeout,
    maxBuffer,
    stdio: ["pipe", "pipe", "pipe"],
  });
}

function commandExists(command) {
  const result = spawnSync(command, ["--version"], { encoding: "utf8", timeout: 5000 });
  return result.status === 0 || result.status === null;
}

function resolveTesseract() {
  if (process.env.TESSERACT_PATH) return process.env.TESSERACT_PATH;
  return (
    ["/opt/homebrew/bin/tesseract", "/usr/local/bin/tesseract", "/usr/bin/tesseract"].find(
      (candidate) => existsSync(candidate),
    ) ?? null
  );
}

/** Compile the Swift helper once; a stale source triggers a recompile. */
function ensureVisionBinary() {
  if (process.env.VISION_OCR_BIN && existsSync(process.env.VISION_OCR_BIN)) {
    return process.env.VISION_OCR_BIN;
  }
  if (existsSync(VISION_BIN) && existsSync(VISION_SOURCE)) {
    try {
      if (statSync(VISION_BIN).mtimeMs >= statSync(VISION_SOURCE).mtimeMs) return VISION_BIN;
    } catch {
      // fall through to a rebuild
    }
  }
  if (!existsSync(VISION_SOURCE)) throw new Error(`missing Vision OCR source: ${VISION_SOURCE}`);
  mkdirSync(dirname(VISION_BIN), { recursive: true });
  const temp = `${VISION_BIN}.tmp-${process.pid}`;
  const compile = run("swiftc", ["-O", VISION_SOURCE, "-o", temp], { timeout: 120000 });
  if (compile.status !== 0) {
    throw new Error(`swiftc failed: ${String(compile.stderr ?? "").trim() || "unknown error"}`);
  }
  renameSync(temp, VISION_BIN);
  return VISION_BIN;
}

function normalizeLines(lines, backend) {
  const cleaned = (Array.isArray(lines) ? lines : [])
    .map((line) => ({
      text: String(line?.text ?? "").trim(),
      confidence: Number.isFinite(Number(line?.confidence)) ? Number(line.confidence) : null,
      x: Number(line?.x) || 0,
      y: Number(line?.y) || 0,
      w: Number(line?.w) || 0,
      h: Number(line?.h) || 0,
    }))
    .filter((line) => line.text);
  const text = cleaned.map((line) => line.text).join("\n");
  const confidences = cleaned.map((line) => line.confidence).filter((value) => value != null);
  const area = cleaned.reduce((sum, line) => sum + Math.max(0, line.w) * Math.max(0, line.h), 0);
  return {
    ok: true,
    backend,
    text,
    lines: cleaned,
    confidence: confidences.length
      ? confidences.reduce((sum, value) => sum + value, 0) / confidences.length
      : null,
    areaShare: Math.min(1, area),
    error: null,
  };
}

function ocrWithVision(file) {
  const binary = ensureVisionBinary();
  const result = run(binary, [file], { timeout: 60000 });
  if (result.status !== 0) {
    return {
      ok: false,
      backend: "macos-vision",
      text: "",
      lines: [],
      confidence: null,
      areaShare: null,
      error: String(result.stderr ?? "").trim() || `vision exit ${result.status}`,
    };
  }
  try {
    return normalizeLines(JSON.parse(result.stdout).lines, "macos-vision");
  } catch (error) {
    return {
      ok: false,
      backend: "macos-vision",
      text: "",
      lines: [],
      confidence: null,
      areaShare: null,
      error: `vision JSON: ${error.message}`,
    };
  }
}

function ocrWithTesseract(file) {
  const binary = resolveTesseract();
  if (!binary) {
    return {
      ok: false,
      backend: "tesseract",
      text: "",
      lines: [],
      confidence: null,
      areaShare: null,
      error: "tesseract not installed",
    };
  }
  const result = run(binary, [file, "stdout", "-l", "eng", "--psm", "6"], { timeout: 60000 });
  if (result.status !== 0) {
    return {
      ok: false,
      backend: "tesseract",
      text: "",
      lines: [],
      confidence: null,
      areaShare: null,
      error: String(result.stderr ?? "").trim() || `tesseract exit ${result.status}`,
    };
  }
  const lines = String(result.stdout ?? "")
    .split(/\r?\n/)
    .map((text) => ({ text, confidence: null, x: 0, y: 0, w: 0, h: 0 }))
    .filter((line) => line.text.trim());
  return normalizeLines(lines, "tesseract");
}

function detectOcrBackend() {
  if (process.platform === "darwin" && commandExists("swiftc")) return "vision";
  if (resolveTesseract()) return "tesseract";
  return "none";
}

/**
 * OCR one frame. Backends: `auto` (Vision → tesseract), `vision`, `tesseract`,
 * `none`. `auto` picks Vision on a Mac with Swift, local tesseract elsewhere.
 */
export function ocrImage(file, { backend = "auto" } = {}) {
  if (!file) {
    return {
      ok: false,
      backend: "none",
      text: "",
      lines: [],
      confidence: null,
      areaShare: null,
      error: "no file",
    };
  }
  if (backend === "none") {
    return {
      ok: false,
      backend: "none",
      text: "",
      lines: [],
      confidence: null,
      areaShare: null,
      error: "OCR disabled by policy",
    };
  }
  if (!existsSync(file)) {
    return {
      ok: false,
      backend: backend === "auto" ? detectOcrBackend() : backend,
      text: "",
      lines: [],
      confidence: null,
      areaShare: null,
      error: `missing frame: ${file}`,
    };
  }
  const resolved = backend === "auto" ? detectOcrBackend() : backend;
  try {
    if (resolved === "vision") {
      const vision = ocrWithVision(file);
      if (vision.ok) return vision;
      // A Mac with a broken toolchain still has a usable fallback if tesseract
      // happens to be installed; keep Vision's error when it does not.
      const fallback = resolveTesseract() ? ocrWithTesseract(file) : null;
      return fallback?.ok ? { ...fallback, backend: "tesseract" } : vision;
    }
    if (resolved === "tesseract") return ocrWithTesseract(file);
  } catch (error) {
    return {
      ok: false,
      backend: resolved,
      text: "",
      lines: [],
      confidence: null,
      areaShare: null,
      error: error.message,
    };
  }
  return {
    ok: false,
    backend: "none",
    text: "",
    lines: [],
    confidence: null,
    areaShare: null,
    error: "no local OCR backend",
  };
}
