#!/usr/bin/env node
/**
 * Post-render subtitle presence gate (#1782).
 *
 * Samples the encoded MP4 — not the SRT/ASS timeline — and OCRs the bottom
 * band of two frames per cue. A cue fails when the crop has no text or its
 * normalized similarity to the expected cue is below the threshold.
 *
 * Usage:
 *   node verify-render-subtitles.mjs --video final.mp4 [--subtitles subs.ass]
 *     [--out dir] [--crop-bottom 0.3] [--min-sim 0.6] [--contest-cut]
 *     [--keep-frames] [--json]
 *
 * Exit codes:
 *   0 pass, 1 gate failure, 2 cannot run (bad args/missing files/no OCR).
 *
 * OCR: macOS Vision (built-in), optional tesseract chi_sim on Linux. Override
 * with RENDER_SUBTITLE_OCR=vision|tesseract|off.
 */

import { existsSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_CROP_BOTTOM,
  DEFAULT_MIN_SIMILARITY,
  exitCodeForReport,
  verifyRenderSubtitles,
} from "./lib/render-subtitles.mjs";

function getArg(args, name) {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : null;
}

function usage(message) {
  if (message) console.error(`❌ ${message}`);
  console.error(
    "Usage: node verify-render-subtitles.mjs --video <mp4> [--subtitles <ass|srt>] " +
      "[--out <dir>] [--crop-bottom 0.3] [--min-sim 0.6] [--contest-cut] [--keep-frames] [--json]",
  );
}

function defaultSubtitles(videoPath) {
  for (const name of ["subtitles.ass", "subtitles.srt"]) {
    const candidate = join(dirname(videoPath), name);
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

function printSample(sample) {
  const ocr = sample.ocr ? JSON.stringify(sample.ocr.replace(/\n/g, " / ")) : '""';
  return `${sample.time.toFixed(2)}s sim ${sample.similarity.toFixed(2)} ocr ${ocr}`;
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    usage();
    return 0;
  }

  const videoArg = getArg(args, "video");
  if (!videoArg) {
    usage("--video is required");
    return 2;
  }
  const videoPath = resolve(videoArg);
  if (!existsSync(videoPath)) {
    usage(`video not found: ${videoPath}`);
    return 2;
  }

  const subtitlesArg = getArg(args, "subtitles");
  const subtitlesPath = subtitlesArg ? resolve(subtitlesArg) : defaultSubtitles(videoPath);
  if (!subtitlesPath || !existsSync(subtitlesPath)) {
    usage(
      subtitlesArg
        ? `subtitles not found: ${resolve(subtitlesArg)}`
        : `no subtitles.ass/.srt beside ${videoPath}; pass --subtitles`,
    );
    return 2;
  }

  const cropBottom = getArg(args, "crop-bottom")
    ? Number.parseFloat(getArg(args, "crop-bottom"))
    : DEFAULT_CROP_BOTTOM;
  const minSimilarity = getArg(args, "min-sim")
    ? Number.parseFloat(getArg(args, "min-sim"))
    : DEFAULT_MIN_SIMILARITY;
  if (!Number.isFinite(cropBottom) || !Number.isFinite(minSimilarity)) {
    usage("--crop-bottom and --min-sim must be numbers");
    return 2;
  }

  let report;
  try {
    report = await verifyRenderSubtitles({
      videoPath,
      subtitlesPath,
      outDir: getArg(args, "out") ? resolve(getArg(args, "out")) : undefined,
      cropBottom,
      minSimilarity,
      contestCut: args.includes("--contest-cut"),
      keepFrames: args.includes("--keep-frames"),
    });
  } catch (error) {
    console.error(`❌ render-subtitle gate could not run: ${error.message}`);
    return 2;
  }

  if (args.includes("--json")) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`🎞  Render subtitle presence — ${videoPath}`);
    console.log(
      `   provider ${report.provider} · crop ${(report.cropBottom * 100).toFixed(0)}% · ` +
        `min sim ${report.minSimilarity.toFixed(2)} · ${report.cueCount} cue(s) · ` +
        `${report.shape.width}x${report.shape.height} ${report.shape.duration.toFixed(1)}s` +
        `${report.shape.hasAudio ? "" : " (no audio)"}`,
    );
    for (const cue of report.cues) {
      const mark = cue.ok ? "✅" : "❌";
      console.log(
        `   ${mark} cue ${String(cue.index).padStart(2, "0")} ${cue.start.toFixed(2)}–` +
          `${cue.end.toFixed(2)}s sim ${cue.similarity.toFixed(2)} ${JSON.stringify(cue.text)}`,
      );
      if (!cue.ok) {
        for (const sample of cue.samples) {
          console.log(`      ${sample.ok ? "·" : "✗"} ${printSample(sample)}`);
        }
      }
    }
    if (report.contestCut) {
      console.log(
        `   contest shape ${report.contestShape.ok ? "PASS" : "FAIL"} — ` +
          `${report.contestShape.failures.join("; ") || "1920x1080+, audio, 30–300s"}`,
      );
    }
    console.log(
      report.ok
        ? `✅ PASS ${report.passed}/${report.cueCount} cue(s)`
        : `❌ FAIL ${report.failed}/${report.cueCount} cue(s)` +
            `${report.reason ? ` (${report.reason})` : ""}`,
    );
    console.log(`   report ${report.reportFile}`);
    if (report.contactSheet) console.log(`   contact sheet ${report.contactSheet}`);
  }

  return exitCodeForReport(report);
}

// §12: resolve argv[1] before comparing — import.meta.url is already realpath'd,
// so a symlinked checkout would otherwise skip the CLI body and exit 0 silently.
const isCli = process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  main()
    .then((code) => {
      process.exitCode = code;
    })
    .catch((error) => {
      console.error(`❌ render-subtitle gate failed: ${error.stack ?? error.message}`);
      process.exitCode = 2;
    });
}
