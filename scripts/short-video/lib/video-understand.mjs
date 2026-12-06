/**
 * Video Understanding Pipeline — download → transcribe → VLM analyze.
 *
 * Given an arbitrary video URL (TikTok/YouTube/Bilibili), extracts transcript
 * (whisper.cpp ASR) and visual understanding (Qwen3-VL via visual-analyzer.mjs),
 * returning a structured JSON result.
 *
 * API:
 *   detectPlatform(url)         → "tiktok" | "youtube" | "bilibili"
 *   parseVideoMeta(url, plat)   → { platform, videoId, author, title }
 *   parseWhisperOutput(json)    → { segments, fullText }
 *   downloadVideo(url, opts)    → { videoPath, platform, videoId, author }
 *   transcribeVideo(path, opts) → { segments, fullText, guard } | null
 *   understandVideo(url, opts)  → { url, platform, author, title, duration,
 *                                    transcript, visualAnalysis, summary, status }
 *
 * Graceful degradation:
 *   - Download fails → throws (cannot continue)
 *   - whisper-cli unavailable → transcript: null + warning
 *   - VLM unavailable → visualAnalysis: DEGRADED_RESULT (existing behavior)
 *   - Both fail → status: "degraded"
 *
 * @module video-understand
 */

import { execFile, execFileSync } from "child_process";
import { homedir } from "os";
import {
  existsSync,
  writeFileSync,
  mkdirSync,
  readFileSync,
  openSync,
  readSync,
  fstatSync,
  closeSync,
} from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { promisify } from "util";
import { DEFAULT_WHISPER_CPP_MODEL_NAME } from "./asr-defaults.mjs";
import { guardTranscript } from "./asr-repetition-guard.mjs";
import { ytdlpCookieSource, ytdlpProxyEnv } from "./ytdlp-guard.mjs";

const execFileAsync = promisify(execFile);

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// ─── Constants ───

const HOME = process.env.HOME || homedir();

// Resolve whisper-cli lazily: module-level `existsSync` makes this module
// impossible to import under a mocked fs (the unit suite), and the host layout
// is not known until the call anyway.
function whisperCli() {
  return (
    process.env.WHISPER_CLI ||
    (existsSync("/opt/homebrew/bin/whisper-cli")
      ? "/opt/homebrew/bin/whisper-cli"
      : existsSync(join(HOME, ".local/bin/whisper-cli"))
        ? join(HOME, ".local/bin/whisper-cli")
        : "whisper-cli")
  );
}
// Model name from the ADR-0020 single source — the constant existed but had no
// consumers, so this path was the de-facto (drift-prone) default instead.
const WHISPER_MODEL =
  process.env.WHISPER_MODEL ||
  join(HOME, ".cache/whisper", `ggml-${DEFAULT_WHISPER_CPP_MODEL_NAME}.bin`);

function ffmpegFull() {
  return (
    process.env.FFMPEG_FULL ||
    (existsSync("/opt/homebrew/opt/ffmpeg-full/bin/ffmpeg")
      ? "/opt/homebrew/opt/ffmpeg-full/bin/ffmpeg"
      : "ffmpeg")
  );
}

/**
 * Resolve a CLI path without requiring the caller to know the host layout.
 * Absolute paths must exist; bare names are looked up on PATH.
 */
function resolveExecutable(candidate) {
  if (candidate.includes("/")) return existsSync(candidate) ? candidate : null;
  try {
    return execFileSync("which", [candidate], { encoding: "utf8" }).trim() || null;
  } catch {
    return null;
  }
}
// Bare name, resolved from PATH — same as video-downloaders.mjs. The absolute
// `/opt/homebrew/bin/yt-dlp` was pinned here and drifted out of date: at
// 2026.07.04 the TikTok extractor failed with "Unexpected response from
// webpage request" while the PATH binary (2026.08.19) extracted the same URL
// fine (measured 2026-10-16).
const YTDLP = "yt-dlp";

/**
 * Whether the whisper.cpp ASR leg can run at all (#415 ①).
 *
 * Callers that treat a transcript as verification (the TTS quality gate) must
 * distinguish "ASR is not installed" from "this take is bad" — a missing model
 * used to degrade into a warning and a silent pass.
 *
 * Existence alone is not enough (#418): a truncated download or a zero-byte
 * file passes `existsSync` and then fails deep inside the transcriber — the
 * same failure class as the corrupted faster-whisper cache. So the model must
 * also look like a ggml file: the `ggml` magic plus a plausible size.
 *
 * @returns {{ok: boolean, cli: string, cliFound: boolean, model: string,
 *            modelFound: boolean, modelUsable: boolean, modelIssue: string|null}}
 */
export function asrAvailability() {
  const cli = whisperCli();
  const cliPath = resolveExecutable(cli);
  const cliFound = Boolean(cliPath);
  const modelFound = existsSync(WHISPER_MODEL);
  const modelIssue = modelFound ? ggmlModelIssue(WHISPER_MODEL) : "missing";
  const modelUsable = modelFound && !modelIssue;
  return {
    ok: cliFound && modelUsable,
    cli: cliPath || cli,
    cliFound,
    model: WHISPER_MODEL,
    modelFound,
    modelUsable,
    modelIssue,
  };
}

/** ggml stores the magic as little-endian bytes: "lmgg" on disk = 0x67676d6c. */
const GGML_MAGIC = Buffer.from([0x6c, 0x6d, 0x67, 0x67]);
// The smallest ggml whisper model (tiny) is ~75MB; anything under this is a
// broken download, not a model.
const GGML_MIN_BYTES = 50 * 1024 * 1024;

/**
 * Inspect the first bytes and the size of a ggml model file.
 *
 * @param {string} modelPath
 * @returns {string|null} `null` when usable, else a short reason
 */
function ggmlModelIssue(modelPath) {
  let fd;
  try {
    fd = openSync(modelPath, "r");
    const { size } = fstatSync(fd);
    if (size < GGML_MIN_BYTES) return `truncated (${size} bytes)`;
    const head = Buffer.alloc(GGML_MAGIC.length);
    readSync(fd, head, 0, GGML_MAGIC.length, 0);
    if (!head.equals(GGML_MAGIC)) return "not a ggml file (bad magic)";
    return null;
  } catch (err) {
    return `unreadable (${err.code || err.message})`;
  } finally {
    if (fd !== undefined) {
      try {
        closeSync(fd);
      } catch {
        /* the fd is already unusable — nothing to release */
      }
    }
  }
}

// ─── URL Parsing & Platform Detection ───

/**
 * Detect the video platform from a URL.
 *
 * @param {string} url - Video URL
 * @returns {"tiktok" | "youtube" | "bilibili"}
 * @throws {Error} If platform cannot be detected
 */
export function detectPlatform(url) {
  if (!url || typeof url !== "string") {
    throw new Error(`Unsupported platform: ${url}`);
  }

  const lower = url.toLowerCase();

  if (
    lower.includes("tiktok.com") ||
    lower.includes("vt.tiktok.com") ||
    lower.includes("vm.tiktok.com")
  ) {
    return "tiktok";
  }

  if (lower.includes("youtube.com") || lower.includes("youtu.be")) {
    return "youtube";
  }

  if (lower.includes("bilibili.com")) {
    return "bilibili";
  }

  throw new Error(`Unsupported platform: ${url}`);
}

/**
 * Parse video metadata (videoId, author) from a URL.
 *
 * For TikTok short URLs (vt.tiktok.com/xxx), the URL should already be
 * resolved to a full URL via fetch redirect following before calling this.
 *
 * @param {string} url - Full video URL
 * @param {"tiktok" | "youtube" | "bilibili"} platform - Platform from detectPlatform
 * @returns {{platform: string, videoId: string, author: string | null, title: null}}
 */
export function parseVideoMeta(url, platform) {
  const meta = {
    platform,
    videoId: null,
    author: null,
    title: null,
  };

  if (platform === "tiktok") {
    // Match: tiktok.com/@username/video/123456
    const match = url.match(/tiktok\.com\/@([^/]+)\/video\/(\d+)/);
    if (match) {
      meta.author = match[1];
      meta.videoId = match[2];
    }
  } else if (platform === "youtube") {
    // Match: youtube.com/watch?v=ID, youtu.be/ID, youtube.com/shorts/ID
    const watchMatch = url.match(/[?&]v=([^&]+)/);
    const shortMatch = url.match(/youtu\.be\/([^?&]+)/);
    const shortsMatch = url.match(/youtube\.com\/shorts\/([^?&]+)/);

    meta.videoId =
      (watchMatch && watchMatch[1]) ||
      (shortMatch && shortMatch[1]) ||
      (shortsMatch && shortsMatch[1]) ||
      null;
  } else if (platform === "bilibili") {
    // Match: bilibili.com/video/BVxxx
    const match = url.match(/bilibili\.com\/video\/(BV\w+)/);
    if (match) {
      meta.videoId = match[1];
    }
  }

  return meta;
}

/**
 * Resolve a TikTok short URL to a full URL via fetch redirect following.
 *
 * @param {string} shortUrl - e.g. https://vt.tiktok.com/ZSVAVk4n1
 * @returns {Promise<string>} Full URL e.g. https://www.tiktok.com/@user/video/123
 */
async function resolveTikTokShortUrl(shortUrl) {
  const resp = await fetch(shortUrl, { redirect: "follow" });
  return resp.url;
}

// ─── Whisper Output Parsing ───

/**
 * Parse whisper-cli JSON output into a transcript structure.
 *
 * whisper-cli `-oj` produces:
 * { "transcription": [
 *   { "timestamps": {"from":"00:00:00,000","to":"00:00:02,500"},
 *     "offsets": {"from":0,"to":2500},
 *     "text":" Hello world" }
 * ] }
 *
 * @param {string} jsonStr - Raw JSON string from whisper-cli
 * @returns {{segments: Array<{start: number, end: number, text: string}>, fullText: string}}
 */
export function parseWhisperOutput(jsonStr) {
  if (!jsonStr) {
    return { segments: [], fullText: "" };
  }

  try {
    const data = JSON.parse(jsonStr);
    if (!data.transcription || !Array.isArray(data.transcription)) {
      return { segments: [], fullText: "" };
    }

    const segments = data.transcription.map((seg) => ({
      start: seg.offsets?.from ?? 0,
      end: seg.offsets?.to ?? 0,
      text: (seg.text || "").trim(),
    }));

    const fullText = segments
      .map((s) => s.text)
      .filter(Boolean)
      .join(" ");

    return { segments, fullText };
  } catch {
    return { segments: [], fullText: "" };
  }
}

// ─── Video Download ───

/**
 * Download a video from YouTube, Bilibili, or TikTok — all three via yt-dlp.
 * See `buildYtdlpCommand` for the per-platform flags.
 *
 * @param {string} url - Video URL
 * @param {{outputDir?: string}} [options]
 * @returns {Promise<{videoPath: string, platform: string, videoId: string, author: string|null}>}
 * @throws {Error} If download fails or platform is unsupported
 */
export async function downloadVideo(url, options = {}) {
  const outputDir = options.outputDir || "/tmp";
  mkdirSync(outputDir, { recursive: true });

  const platform = detectPlatform(url);

  // Resolve TikTok short URL
  let fullUrl = url;
  if (platform === "tiktok" && url.includes("vt.tiktok.com")) {
    fullUrl = await resolveTikTokShortUrl(url);
  }

  const meta = parseVideoMeta(fullUrl, platform);

  if (platform === "youtube" || platform === "bilibili" || platform === "tiktok") {
    const videoPath = join(outputDir, `${platform}-${meta.videoId}.mp4`);
    const args = buildYtdlpArgs(fullUrl, videoPath, platform);
    try {
      await execFileAsync(YTDLP, args);
    } catch (err) {
      throw new Error(`Download failed: ${err.message}`);
    }
    return { videoPath, ...meta };
  }

  throw new Error(`Unsupported platform: ${platform}`);
}

/**
 * Build yt-dlp argv for the supported platforms (#1598: argv, not a shell
 * line — the URL can originate from scraped page content).
 *
 * TikTok (#300 stage 2) replaced the CDP `item/detail` route, which is dead:
 * `/aweme/v1/web/item/detail/` now returns HTML instead of JSON even from a
 * signed, logged-in page, and the media CDN additionally 403s every client
 * without a Chrome fingerprint. yt-dlp's extractor solves the JS challenge
 * cookieless and returns one progressive mp4.
 *
 * @param {string} url - Full URL
 * @param {string} output - Output file path
 * @param {"youtube"|"bilibili"|"tiktok"} platform
 * @returns {string[]}
 */
function buildYtdlpArgs(url, output, platform) {
  const args = [];

  if (platform === "youtube") {
    // Cookie source is shared with the sourcer/downloader call sites
    // (ytdlp-guard.mjs) so all three agree on one profile. It was hardcoded to
    // `chrome` here (#313) — the Keychain-backed store that raises a blocking
    // SecurityAgent prompt for this unsigned binary chain (#328).
    args.push("--cookies-from-browser", ytdlpCookieSource());
    args.push("--remote-components", "ejs:github");
  }

  if (platform === "tiktok") {
    // Cookieless: the extractor solves TikTok's JS challenge on its own, while
    // `--cookies-from-browser` adds a host-dependent failure mode (a machine
    // without that store errors out before extraction).
    //
    // Full length, long side capped at 1920. TikTok is mostly 9:16, so `height`
    // is the LONG side — a `height<=1080` filter excludes the 1080x1920 and
    // 720x1280 tracks and silently lands on 576x1024 (measured 2026-10-16).
    args.push("-f", "b[height<=1920]/b");
    args.push("--no-playlist");
    // tiktok.com is not served at all from a HK exit, and yt-dlp does not read
    // the macOS system proxy — so the resolved proxy is passed explicitly here
    // (the seam #324 established for the ffmpeg-delegated paths).
    const proxy = ytdlpProxyEnv().http_proxy;
    if (proxy) args.push("--proxy", proxy);
  }

  args.push("-o", output, url);
  return args;
}

// ─── Audio Extraction & ASR ───

/**
 * Transcribe a video file using ffmpeg + whisper-cli.
 *
 * @param {string} videoPath - Path to the video file
 * @param {{outputDir?: string, language?: string}} [options] `language` is passed
 *   to whisper-cli as `-l`; omit it to inherit whisper-cli's own default (`en`),
 *   or pass `"auto"` to let the model detect. See the `-l` note in the body.
 * @returns {Promise<{segments: Array, fullText: string, guard: object} | null>}
 *   Transcript or null on failure. `guard` records whether the repetition
 *   guard collapsed a decode loop (see lib/asr-repetition-guard.mjs).
 */
export async function transcribeVideo(videoPath, options = {}) {
  if (!existsSync(videoPath)) {
    console.warn(`  [video-understand] Video file not found: ${videoPath}`);
    return null;
  }

  const outputDir = options.outputDir || dirname(videoPath);
  const audioPath = join(outputDir, "audio.wav");
  const whisperPrefix = join(outputDir, "transcript");

  // Step 1: Extract audio (16kHz mono WAV for whisper.cpp)
  try {
    await execFileAsync(ffmpegFull(), [
      "-y",
      "-i",
      videoPath,
      "-vn",
      "-acodec",
      "pcm_s16le",
      "-ar",
      "16000",
      "-ac",
      "1",
      audioPath,
    ]);
  } catch (err) {
    console.warn(`  [video-understand] Audio extraction failed: ${err.message}`);
    return null;
  }

  // Check whisper-cli availability
  const whisperCliPath = resolveExecutable(whisperCli());
  if (!whisperCliPath) {
    console.warn(`  [video-understand] whisper-cli not found at ${whisperCli()}`);
    return null;
  }

  if (!existsSync(WHISPER_MODEL)) {
    console.warn(`  [video-understand] Whisper model not found at ${WHISPER_MODEL}`);
    return null;
  }

  // Same degradation contract, better diagnosis: a truncated or non-ggml file
  // used to reach whisper-cli and come back as an opaque load error (#418).
  const modelIssue = ggmlModelIssue(WHISPER_MODEL);
  if (modelIssue) {
    console.warn(`  [video-understand] Whisper model unusable at ${WHISPER_MODEL} (${modelIssue})`);
    return null;
  }

  // Step 2: Run whisper-cli ASR
  try {
    // -mc 0 (#418): disable the cross-segment text context. With it on, both
    // whisper.cpp and MLX Whisper fall into repetition hallucination on long
    // audio (equivalence run: repeats 17→1 / 18→4 after switching it off).
    // -l: whisper-cli's own default is `en`, not auto-detect (help reads
    // `-l LANG [en]` and its stderr prints `lang = en`). Forcing `en` on Chinese
    // audio still comes back in Chinese but mangles proper nouns — the same zh
    // clip gave "DeepSeq" under `lang = en` vs "DeepSeek" under `lang = auto`.
    // Only callers that know the language should pin it.
    const whisperArgs = [
      "-m",
      WHISPER_MODEL,
      "-f",
      audioPath,
      "-t",
      "8",
      "-fa",
      "-mc",
      "0",
      ...(options.language ? ["-l", options.language] : []),
      "-oj",
      "-of",
      whisperPrefix,
    ];
    await execFileAsync(whisperCliPath, whisperArgs);
  } catch (err) {
    console.warn(`  [video-understand] ASR failed: ${err.message}`);
    return null;
  }

  // Step 3: Parse whisper JSON output
  const whisperJsonPath = `${whisperPrefix}.json`;
  if (!existsSync(whisperJsonPath)) {
    console.warn(`  [video-understand] Whisper output not found: ${whisperJsonPath}`);
    return null;
  }

  const jsonStr = readFileSync(whisperJsonPath, "utf8");
  // Step 4: repetition guard. `-mc 0` lowers the hallucination rate but does
  // not remove it — the production whisper.cpp path was measured looping for
  // minutes on low-SNR/music spans (see lib/asr-repetition-guard.mjs). Decode
  // parameters cannot close this on either backend, so the transcript is
  // collapsed before it leaves the ASR seam; `guard` records whether it fired
  // so downstream artifacts carry the provenance.
  const parsed = parseWhisperOutput(jsonStr);
  const { segments, fullText, guard } = guardTranscript(parsed.segments, parsed.fullText);
  if (guard.changed) {
    console.warn(
      `  [video-understand] Repetition guard collapsed ASR loop(s) ` +
        `(worst run ${guard.worstRun}, ${guard.collapsedSegments} segment(s))`,
    );
  }
  return { segments, fullText, guard };
}

// ─── Full Pipeline ───

/**
 * Understand a video: download → transcribe → VLM analyze.
 *
 * @param {string} url - Video URL (TikTok/YouTube/Bilibili)
 * @param {{transcript?: boolean, visual?: boolean, outputDir?: string, writeFile?: boolean}} [options]
 * @returns {Promise<{url: string, platform: string, author: string|null, title: null, duration: null, transcript: object|null, visualAnalysis: object|null, summary: null, status: string}>}
 */
export async function understandVideo(url, options = {}) {
  const opts = {
    transcript: options.transcript ?? true,
    visual: options.visual ?? true,
    outputDir: options.outputDir || "/tmp",
    writeFile: options.writeFile ?? true,
  };

  const result = {
    url,
    platform: null,
    author: null,
    title: null,
    duration: null,
    transcript: null,
    visualAnalysis: null,
    summary: null,
    status: "ok",
  };

  // Step 1: Detect platform
  try {
    result.platform = detectPlatform(url);
  } catch (err) {
    result.status = "error";
    result.platform = "unknown";
    return result;
  }

  // Step 2: Download video
  let downloadResult;
  try {
    downloadResult = await downloadVideo(url, { outputDir: opts.outputDir });
  } catch (err) {
    result.status = "error";
    return result;
  }

  result.author = downloadResult.author;
  result.videoId = downloadResult.videoId;

  // Step 3: Transcribe (if requested)
  let videoPath = downloadResult.videoPath;

  if (opts.transcript) {
    try {
      result.transcript = await transcribeVideo(videoPath, {
        outputDir: opts.outputDir,
        // Source videos (TikTok/YouTube/Bilibili) are not necessarily English;
        // "auto" keeps whisper-cli's `en` default from mangling other languages.
        language: "auto",
      });
      if (result.transcript === null) {
        result.status = "degraded";
      }
    } catch (err) {
      result.status = "degraded";
    }
  }

  // Step 4: VLM analysis (if requested)
  if (opts.visual) {
    try {
      const { analyzeAssetSemantics, closeVisualAnalyzer } = await import("./visual-analyzer.mjs");
      result.visualAnalysis = await analyzeAssetSemantics(videoPath);
      await closeVisualAnalyzer();
    } catch (err) {
      result.visualAnalysis = null;
      result.status = result.status === "ok" ? "degraded" : result.status;
    }
  }

  // Step 5: Write output file
  if (opts.writeFile && opts.outputDir) {
    try {
      mkdirSync(opts.outputDir, { recursive: true });
      const outputPath = join(
        opts.outputDir,
        `${result.platform}-${downloadResult.videoId}-understanding.json`,
      );
      writeFileSync(outputPath, JSON.stringify(result, null, 2));
    } catch (err) {
      // File write failure is non-fatal
      console.warn(`  [video-understand] Failed to write output: ${err.message}`);
    }
  }

  return result;
}
