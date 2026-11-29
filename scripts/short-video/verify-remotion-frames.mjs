#!/usr/bin/env node
/**
 * Remotion Frame Analysis — pixel-based layout verification for rendered videos.
 *
 * Extracts key frames (one per scene, at scene midpoint) from the rendered MP4
 * via ffmpeg, analyzes each frame for safe-zone compliance, content presence,
 * and render integrity using lib/frame-analysis.mjs (pure functions).
 *
 * Since Remotion renders to pixels not DOM, we analyze the actual rendered
 * output. (This replaced the DOM-based verify-scene-dom.mjs gate when the
 * HTML/Playwright render path was retired — archive removed 2026-09-20,
 * see git history.)
 *
 * Usage:
 *   node verify-remotion-frames.mjs --content <dir> [--video <path>]
 *
 *   --content:  content pipeline ID (required — e.g. deepseek, unitree-ipo)
 *   --video:    path to rendered MP4 (optional — auto-detected if not given)
 *
 * Exit code: 0 if all checks pass, 1 if any fail.
 */

import { execFileSync } from "child_process";
import { existsSync, readdirSync, mkdirSync, rmSync, createReadStream } from "fs";
import { join, dirname } from "path";
import { FFPROBE_BIN } from "./lib/ffmpeg-bins.mjs";
import { resolveSceneAudio } from "./lib/audio/sync.mjs";
import { fileURLToPath } from "url";
import { PNG } from "pngjs";
import {
  HOOK_MEDIA_LED_FULL,
  MEDIA_BAND,
  SAFE_ZONES,
  mediaFirstBarTopFor,
  mediaBottomBarTopFor,
} from "./lib/safe-zones.mjs";
import { isMediaLedFullWidth } from "./lib/text-slots.mjs";
import { FPS, sceneTimeline, scheduleTotalFrames, TRANSITION_FRAMES } from "./lib/timeline.mjs";
import { resolveRun } from "./lib/run-history.mjs";
import { resolveOutputVideo } from "./lib/assemble.mjs";
import { runFrameAnalysis, checkFinalFrameHasContent } from "./lib/frame-analysis.mjs";
import { extractFramesAtIndexes } from "./lib/frame-extract.mjs";
import { getDurationSync } from "./lib/tts/ffmpeg-cmd.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// ─── Parse args ───
const args = process.argv.slice(2);
function getArg(name) {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : null;
}

const contentDir = getArg("content");
if (!contentDir) {
  const available = readdirSync(join(__dirname, "content"), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);
  console.error("❌ --content flag is required. Available content:");
  available.forEach((d) => console.error(`   - ${d}`));
  process.exit(1);
}

const pipelineId = contentDir.replace(/\//g, "-");
const OUTPUT_DIR = resolveRun({ root: __dirname, slug: pipelineId, runId: getArg("run") }).dir;
const SCENE_DATA_PATH = join(__dirname, "content", contentDir, "scene-data.mjs");
const META_PATH = join(__dirname, "content", contentDir, "meta.mjs");

// Auto-detect video path if not provided
let videoPath = getArg("video");
if (!videoPath) {
  let filePrefix = pipelineId;
  try {
    const metaMod = await import(`file://${META_PATH}`);
    const meta = metaMod.meta || null;
    const subject = meta?.subject;
    if (subject && subject !== pipelineId) filePrefix = `${subject}-${pipelineId}`;
  } catch {}
  videoPath = resolveOutputVideo(OUTPUT_DIR, filePrefix);
}

// ─── Results tracking ───
const results = { pass: 0, warn: 0, fail: 0 };

function logResult(r) {
  const icon = r.level === "pass" ? "✅" : r.level === "warn" ? "⚠️" : "❌";
  console.log(`  ${icon} ${r.check}${r.detail ? ` — ${r.detail}` : ""}`);
  results[r.level]++;
}

// ─── Banner ───
console.log(`\n🖼️ Remotion Frame Analysis — ${contentDir}`);
console.log("─".repeat(50));

// ─── Check video exists ───
if (!existsSync(videoPath)) {
  console.error(`❌ Video not found: ${videoPath}`);
  console.error(
    `   Run the pipeline first: node scripts/short-video/main.mjs --content ${contentDir}`,
  );
  process.exit(1);
}
console.log(`  Video: ${videoPath}`);

// ─── Load scene data ───
let scenes, durations;
try {
  const mod = await import(`file://${SCENE_DATA_PATH}`);
  scenes = mod.scenes || mod.default?.scenes;
} catch (e) {
  console.error(`❌ Failed to load scene-data: ${e.message}`);
  process.exit(1);
}

if (!scenes || scenes.length === 0) {
  console.error("❌ No scenes found in scene-data.mjs");
  process.exit(1);
}

// Load durations from audio files (same logic as render-remotion.mjs)
const audioDir = join(OUTPUT_DIR, "audio");
try {
  durations = scenes.map((scene) => {
    const audioPath = resolveSceneAudio(audioDir, scene.id);
    if (!audioPath) return 5; // fallback
    // argv-safe shared probe (#319 deferred class sweep).
    return getDurationSync(audioPath) || 5;
  });
} catch {
  // Fallback: use uniform 5s durations
  durations = scenes.map(() => 5);
  console.log("  ⚠️  Could not load audio durations, using 5s fallback");
}

console.log(`  Scenes: ${scenes.length}, FPS: ${FPS}`);
console.log();

// ─── Create temp dir for frame PNGs ───
const tempDir = join(OUTPUT_DIR, ".frame-analysis");
mkdirSync(tempDir, { recursive: true });

// ─── Extract and analyze frames ───
let failed = 0;

// Shared schedule: sample where each scene's VISUAL actually is, which is the
// same place its audio and subtitles start (timeline option A2).
const schedule = sceneTimeline(
  scenes.map((scene, i) => ({ sceneId: scene.id ?? i + 1, duration: durations[i] ?? 5 })),
  { transitionOverlap: TRANSITION_FRAMES },
);
const totalFrames = scheduleTotalFrames(schedule);

// Clamp last frame to actual video frame count (TTS audio may be shorter than
// scene duration budgets, so the rendered video can have fewer frames than the
// schedule predicts — #MRL-3 final-frame false-fail).
let actualFrames = totalFrames;
try {
  // argv, never a shell string (#319 deferred class sweep): the rendered
  // video path is data.
  const probe = execFileSync(
    FFPROBE_BIN,
    [
      "-v",
      "error",
      "-count_frames",
      "-select_streams",
      "v:0",
      "-show_entries",
      "stream=nb_read_frames",
      "-of",
      "csv=p=0",
      videoPath,
    ],
    { encoding: "utf8", timeout: 60_000 },
  ).trim();
  const n = parseInt(probe, 10);
  if (Number.isFinite(n) && n > 0) actualFrames = n;
} catch {
  /* fall back to schedule total */
}

// Extract ALL target frames (scene midpoints + final frame) in ONE ffmpeg
// pass (#198 Item 5). The per-frame `select=eq(n,X)` spawn used to decode the
// whole video once per scene; eq(n,X) index semantics are unchanged.
const lastFrame = Math.min(totalFrames, actualFrames) - 1;
const midFrames = scenes.map((scene, i) => {
  const entry = schedule[i];
  return entry.visualStartFrames + Math.floor(entry.visualFrames / 2);
});
const { byFrame: extractedFrames } = await extractFramesAtIndexes({
  videoPath,
  frames: [...midFrames, lastFrame],
  outDir: tempDir,
  nameFor: (f) => `frame-${f}.png`,
});

for (let i = 0; i < scenes.length; i++) {
  const scene = scenes[i];
  const midFrame = midFrames[i];

  console.log(`Scene ${scene.id} (${scene.name || "scene"}): frame ${midFrame}`);

  const framePath = extractedFrames.get(midFrame);
  if (!framePath) {
    console.log(`  ⚠️  Frame extraction failed for scene ${scene.id} (frame ${midFrame})`);
    results.warn++;
    continue;
  }

  // Parse PNG → PixelBuffer
  let buf;
  try {
    buf = await new Promise((resolve, reject) => {
      createReadStream(framePath)
        .pipe(new PNG())
        .on("parsed", function (data) {
          resolve({ data, width: this.width, height: this.height });
        })
        .on("error", reject);
    });
  } catch (e) {
    console.log(`  ⚠️  PNG parsing failed for scene ${scene.id}: ${e.message?.slice(0, 100)}`);
    results.warn++;
    continue;
  }

  // Run analysis. The media-band fill check probes the TOP of a band, which is
  // only unambiguous where no chrome or copy lives: media-bottom-bar clips the
  // picture at MEDIA_BAND.bottom and keeps its text in the lower half. The hook
  // paints full-frame media under the brand bar and badge, and every other
  // layout (context/cta, card mode) has no full-bleed picture to measure, so
  // both are left unprobed rather than reported as a pass they did not earn.
  // #952: the check is fit-aware — a scene that declares fit:"contain" asked
  // for the letterbox, so it passes by declaration instead of warning about it.
  // #1524: media-first paints a full-canvas picture (0 → 1920) with the copy
  // on a flat plate at 950–1206; the picture may run under the platform chrome,
  // and there is no letterbox at MEDIA_BAND.bottom to probe.
  // 2026-11-25: media-bottom-bar is the same declaration now that the picture
  // is no longer dimmed — the band is full-bleed through y 1298, so it runs
  // under the action rail too. Skip the region checks; text checks look only
  // at the opaque copy panel. Neither layout uses darkening as a gate.
  const isMediaFirst = scene.layout === "media-first";
  // #1559 full-width media-led hook: the picture is the 1080-wide 16:9 band
  // (300..908), the copy lives on the plate below it. That is the same
  // full-bleed contract as media-first — the picture runs under the platform
  // chrome, and the only text that must stay in the safe box is the plate.
  const isHookFullWidth = isMediaLedFullWidth(scene);
  const isMediaBottomBar =
    scene.layout === "media-bottom-bar" && scene.media && scene.media.mode !== "card";
  const mediaBandBottom = isMediaBottomBar ? MEDIA_BAND.bottom : null;
  const textRegion = isMediaFirst
    ? { top: mediaFirstBarTopFor(scene.texts ?? {}), bottom: MEDIA_BAND.bottom }
    : isHookFullWidth
      ? { top: HOOK_MEDIA_LED_FULL.stripTop, bottom: MEDIA_BAND.bottom }
      : isMediaBottomBar
        ? { top: mediaBottomBarTopFor(scene.texts ?? {}), bottom: MEDIA_BAND.bottom }
        : null;
  const analysisResults = runFrameAnalysis(buf, SAFE_ZONES, {
    mediaBandBottom,
    mediaBandFit: scene.media?.fit ?? "cover",
    // In a band layout the picture ends at y=820 and the text panel covers the
    // action-rail band below it. Running the full rail check here measured the
    // black panel plus 180px of picture and reported a shadow-shaped fail;
    // the rail check is a full-frame-media check (2026-11-23).
    skipRightRail: scene.layout === "media-bottom-bar",
    mediaBandFill: scene.media?.fill ?? null,
    // Full-bleed media under the platform chrome is the declaration, not a
    // defect; the pixel text checks look only at the copy panel.
    skipSafeZoneChecks: isMediaFirst || isHookFullWidth || isMediaBottomBar,
    textRegion,
  });
  for (const r of analysisResults) {
    logResult(r);
  }

  const sceneFails = analysisResults.filter((r) => r.level === "fail");
  if (sceneFails.length > 0) {
    failed++;
  }

  console.log();
}

// ─── Last frame: the CTA must hold to the very last frame ───
console.log(
  `Final frame (${lastFrame}/${Math.min(totalFrames, actualFrames)}): CTA must still be on screen`,
);

const lastFramePath = extractedFrames.get(lastFrame);
if (!lastFramePath) {
  console.log(`  ❌ Final frame extraction failed (frame ${lastFrame})`);
  results.fail++;
  failed++;
}

if (lastFramePath) {
  const buf = await new Promise((resolve, reject) => {
    createReadStream(lastFramePath)
      .pipe(new PNG())
      .on("parsed", function (data) {
        resolve({ data, width: this.width, height: this.height });
      })
      .on("error", reject);
  });
  const tailResult = checkFinalFrameHasContent(buf, SAFE_ZONES);
  logResult(tailResult);
  if (tailResult.level === "fail") failed++;
}

console.log();

// ─── Cleanup ───
try {
  rmSync(tempDir, { recursive: true, force: true });
} catch {}

// ─── Summary ───
console.log("=".repeat(50));
console.log("FRAME ANALYSIS SUMMARY");
console.log("=".repeat(50));
console.log(`  ✅ PASS: ${results.pass}`);
console.log(`  ⚠️  WARN: ${results.warn}`);
console.log(`  ❌ FAIL: ${results.fail}`);

if (results.fail > 0) {
  console.log("\n❌ Frame analysis FAILED — fix layout issues in Remotion components.");
} else {
  console.log("\n✅ All frame checks passed!");
}
console.log("=".repeat(50));

process.exit(results.fail > 0 ? 1 : 0);
