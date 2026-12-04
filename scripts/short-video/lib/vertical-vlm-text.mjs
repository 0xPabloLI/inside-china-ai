/**
 * vertical-vlm-text.mjs — Node adapter for the local Qwen3-VL text probe
 * (#1711 2C-5).
 *
 * The Python worker (`vertical-vlm-text.py`) loads the existing local VLM
 * stack once and answers one JSON line per image. This adapter keeps the
 * process boundary boring: JSONL in, JSONL out, one failed image cannot take
 * the batch down. `vlmTextBatch` returns a Map keyed by image path so the audit
 * orchestrator can look up a frame's evidence synchronously.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const DEFAULT_CACHE = join(HERE, "..", "output", "ocr", "vlm-text-cache.json");
const CACHE_VERSION = 1;

const DEFAULT_VLM_PYTHON =
  process.env.VERTICAL_VLM_PYTHON || join(homedir(), ".venvs", "mlx-vlm", "bin", "python");

const DEFAULT_VLM_SCRIPT = join(HERE, "vertical-vlm-text.py");

function loadCache(path, enabled) {
  if (!enabled || !path || !existsSync(path)) return {};
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveCache(path, cache) {
  if (!path) return;
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(cache, null, 2)}\n`, "utf8");
}

function cacheKey(image) {
  try {
    const stat = statSync(image);
    return { mtime_ms: Math.round(stat.mtimeMs), size: stat.size, version: CACHE_VERSION };
  } catch {
    return null;
  }
}

/** Older cache entries may contain Qwen's `"..."` placeholder. */
function normalizeCachedResult(result) {
  if (!result?.ok) return result;
  const transcription = String(result.transcription ?? "").trim();
  if (/^[.。…\s-]*$/.test(transcription)) {
    return { ...result, transcription: "", language: "none" };
  }
  return result;
}

/**
 * Probe a batch of images with the local VLM.
 *
 * Results are cached by image path + mtime + size under `output/ocr`, so a
 * policy tweak or a re-run does not pay the 15-minute model bill again.
 *
 * @param {string[]} images absolute image paths
 * @param {{python?: string, script?: string, model?: string, timeoutMs?: number,
 *   maxTokens?: number, cache?: boolean, cachePath?: string}} [options]
 * @returns {Map<string, {ok: boolean, language?: string, transcription?: string,
 *   burned_in_captions?: string, ad_copy?: string, engine?: string, error?: string}>}
 */
export function vlmTextBatch(images, options = {}) {
  const unique = [...new Set(images.filter(Boolean))];
  const results = new Map();
  if (unique.length === 0) return results;

  const cachePath = options.cache === false ? null : (options.cachePath ?? DEFAULT_CACHE);
  const cache = loadCache(cachePath, options.cache !== false);
  const misses = [];
  for (const image of unique) {
    const key = cacheKey(image);
    const cached = cache[image];
    if (
      key &&
      cached &&
      cached.version === key.version &&
      cached.mtime_ms === key.mtime_ms &&
      cached.size === key.size &&
      cached.result?.ok
    ) {
      results.set(image, normalizeCachedResult(cached.result));
    } else {
      misses.push(image);
    }
  }
  if (misses.length === 0) return results;

  const python = options.python ?? DEFAULT_VLM_PYTHON;
  const script = options.script ?? DEFAULT_VLM_SCRIPT;
  if (!existsSync(python) || !existsSync(script)) {
    for (const image of misses) {
      results.set(image, {
        ok: false,
        error: `VLM runner unavailable (${!existsSync(python) ? python : script})`,
      });
    }
    return results;
  }

  const args = [script];
  if (options.model) args.push("--model", options.model);
  if (options.maxTokens) args.push("--max-tokens", String(options.maxTokens));
  const input = misses.map((image) => JSON.stringify({ id: image, image })).join("\n");
  const run = spawnSync(python, args, {
    input: `${input}\n`,
    encoding: "utf8",
    timeout: options.timeoutMs ?? 30 * 60 * 1000,
    maxBuffer: 64 * 1024 * 1024,
    stdio: ["pipe", "pipe", "pipe"],
  });

  if (run.error) {
    for (const image of misses) {
      results.set(image, { ok: false, error: `VLM spawn: ${run.error.message}` });
    }
    return results;
  }

  const lines = String(run.stdout ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  for (const line of lines) {
    try {
      const parsed = JSON.parse(line);
      if (parsed?.id) results.set(parsed.id, parsed);
    } catch {
      // A stray log line on stdout is not a result; the missing id degrades the
      // frame to OCR-only evidence.
    }
  }
  const fallbackError =
    run.status === 0
      ? "VLM produced no result"
      : String(run.stderr ?? "").trim() || `VLM exit ${run.status}`;
  for (const image of misses) {
    if (!results.has(image)) results.set(image, { ok: false, error: fallbackError });
    const result = results.get(image);
    const key = cacheKey(image);
    if (cachePath && key && result?.ok) {
      cache[image] = { ...key, result };
    }
  }
  saveCache(cachePath, cache);
  return results;
}
