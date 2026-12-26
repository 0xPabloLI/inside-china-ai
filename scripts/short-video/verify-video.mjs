#!/usr/bin/env node
/**
 * TikTok Best Practices Compliance Check
 *
 * Automated verification of video output against 2025-2026 TikTok best practices.
 * Runs scene-data validation in both modes, plus video/subtitle/manual checks
 * in post-render mode only.
 *
 * Usage:
 *   node verify-video.mjs --pre --content <dir>       # Pre-render: scene-data only (no video needed)
 *   node verify-video.mjs [--tiktok] --content <dir>   # Post-render: full check (video + scene-data + subtitles)
 *
 *   --pre:        pre-render mode (skip video/subtitle/manual checks) and print
 *                 the TTS cache & cost plan (#953): approved hits, per-scene
 *                 miss reasons, pacing precheck, engine-based time estimate.
 *   --tiktok:     also check TikTok's per-video duration ceiling (≤70s; no minimum)
 *   --long-form:  explicit YouTube long-form opt-in — downgrades scene-count (>10) and
 *                 voiceover-word (>180) violations from FAIL to WARN. TikTok default
 *                 keeps them as FAIL so oversized content must be split into parts.
 *   --content:    content pipeline ID (required — e.g. deepseek, kimi-sandbox)
 *
 * Exit code: 0 if all automated checks pass, 1 if any fail.
 */

import { readFileSync, existsSync, readdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { execFileSync } from "child_process";
import { FFPROBE_BIN } from "./lib/ffmpeg-bins.mjs";
import { evaluateNearBlackCut, measureNearBlackCut } from "./lib/near-black.mjs";
import { runAllSceneDataChecks, usesShortFormDefault } from "./lib/scene-rules.mjs";
import { checkDeclaredDurationCeiling } from "./lib/duration-ceiling.mjs";
import {
  auditCaptionReadability,
  shouldEnforceCaptionReadability,
} from "./lib/caption-readability.mjs";
import { readReport, summarizeBrollReport } from "./lib/b-roll/report.mjs";
import { mediaAbsolutePath, validateMedia } from "./lib/media-bg.mjs";
import { isQuarterTurn, probeImageDimensions, probeMedia } from "./lib/media-probe.mjs";
import { collectMotionScores } from "./lib/motion-score.mjs";
import { resolveOutputVideo } from "./lib/assemble.mjs";
import { expectedBedFromPolicy, resolveAudioMode } from "./lib/audio-policy.mjs";
import {
  buildWindowsFromTiming,
  evaluateBgmMargin,
  expectedBedFor,
  measureBgmMargin,
} from "./lib/audio/bgm-margin.mjs";
import { getPlatformProfile, listPlatformProfiles } from "./lib/platforms/index.mjs";
import { packageFilePaths } from "./lib/platforms/generate-publish-package.mjs";
import { loadEnv } from "./lib/load-env.mjs";
import { resolveRun } from "./lib/run-history.mjs";
import { resolveDeliveryConfig } from "./lib/feishu-delivery.mjs";

// #287: the entry owns env loading. The TTS preview selects engines by
// TTS_ENGINE / TTS_NO_CACHE / TTS_SKIP_QUALITY_GATE, so a standalone --pre
// must see the same .env.local main.mjs loads (main-run children inherit it).
loadEnv();

// Caption constraints come from the TikTok platform profile (#219 ticket 01)
const tiktokProfile = getPlatformProfile("tiktok");
const CAPTION_MAX_CHARS = tiktokProfile.caption.maxLength;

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
const preMode = args.includes("--pre");
const checkTikTok = args.includes("--tiktok");
const longForm = args.includes("--long-form");

const SCENE_DATA_PATH = join(__dirname, "content", contentDir, "scene-data.mjs");
const META_PATH = join(__dirname, "content", contentDir, "meta.mjs");
const CONTENT_DIR_ABS = join(__dirname, "content", contentDir);

// Load meta.mjs first to get the real pipelineId (main.mjs uses meta.pipelineId for output dir)
let meta = null;
try {
  const metaMod = await import(`file://${META_PATH}`);
  meta = metaMod.meta || null;
} catch {}
const pipelineId = meta?.pipelineId || contentDir.replace(/\//g, "-");

// #253 S2: the pack's industry-context.json (written by industry-context.mjs)
// rides along so the MRL-2 fact gate reuses the same entity list the writer saw.
// The ledger itself is re-read live by the gate — this file is never trusted as
// the fact source.
const INDUSTRY_CONTEXT_PATH = join(__dirname, "content", contentDir, "industry-context.json");
let industryContext = null;
if (existsSync(INDUSTRY_CONTEXT_PATH)) {
  try {
    industryContext = JSON.parse(readFileSync(INDUSTRY_CONTEXT_PATH, "utf8"));
  } catch {
    // unreadable copy: the gate still runs off the live ledger
  }
}

const run = preMode
  ? // --pre judges the authored state; no run has written anything yet, and a
    // leftover run must not stand in for it (#1305).
    null
  : resolveRun({ root: __dirname, slug: pipelineId, runId: getArg("run") });

const OUTPUT_DIR = preMode ? join(__dirname, "output", pipelineId) : run.dir;
/**
 * #1305: the scenes the renderer actually used.
 *
 * `scene-data.mjs` is the authored state and every `media` in it is null —
 * sourcing and generation bind media in memory during the run. Judging the
 * authored array produced `Empty field` warnings on scenes that carried a
 * picture on screen. Post-render reads this file when it exists; `--pre`
 * never does (no run has resolved anything yet, and a leftover file from an
 * earlier run must not stand in for this one).
 */
const RESOLVED_SCENES_PATH = join(OUTPUT_DIR, "scenes.resolved.json");
const SUBTITLE_TIMING_PATH = join(OUTPUT_DIR, "audio", "subtitle-timing.json");
// Written by lib/subtitles/generate.mjs after TTS; read by the empty-field
// persistence window (#739) and the BGM mix measurement (#950).
const SCENE_DURATIONS_PATH = join(OUTPUT_DIR, "audio", "scene-durations.json");

// Build file prefix: subject-pipelineId if different, else just pipelineId
const subject = meta?.subject;
let filePrefix = pipelineId;
if (subject && subject !== pipelineId) filePrefix = `${subject}-${pipelineId}`;
const VIDEO_PATH = resolveOutputVideo(OUTPUT_DIR, filePrefix);

// ─── Results tracking ───
const results = {
  pass: [],
  warn: [],
  fail: [],
  manual: [],
  advisory: [],
};

function pass(category, check, detail = "") {
  results.pass.push({ category, check, detail });
  console.log(`  ✅ ${check}${detail ? ` — ${detail}` : ""}`);
}

function fail(category, check, detail, fix = "") {
  results.fail.push({ category, check, detail, fix });
  console.log(`  ❌ ${check}${detail ? ` — ${detail}` : ""}`);
  if (fix) console.log(`     → FIX: ${fix}`);
}

function warn(category, check, detail, fix = "") {
  results.warn.push({ category, check, detail, fix });
  console.log(`  ⚠️  ${check}${detail ? ` — ${detail}` : ""}`);
  if (fix) console.log(`     → FIX: ${fix}`);
}

function manual(category, check, detail = "") {
  results.manual.push({ category, check, detail });
  console.log(`  👤 [MANUAL] ${check}${detail ? ` — ${detail}` : ""}`);
}

// ─── Mode banner ───
console.log(`\n${preMode ? "🔍 Pre-Render" : "📹 Post-Render"} Verification — ${contentDir}`);
console.log("─".repeat(50));

// ─── Meta data checks (shared: pre-render + post-render) ───
console.log("\n📋 Meta Data Checks");
console.log("─".repeat(50));

if (!meta) {
  fail(
    "Meta",
    "meta.mjs loads",
    "File not found or no meta export",
    `Create meta.mjs in content/${contentDir}/`,
  );
} else {
  // Required existing fields
  const requiredFields = ["subject", "pipelineId", "article"];
  for (const field of requiredFields) {
    if (meta[field]) {
      pass("Meta", `meta.${field} exists`, String(meta[field]));
    } else {
      fail("Meta", `meta.${field} exists`, "Missing", `Add '${field}' to meta.mjs`);
    }
  }

  // Required extended fields (WP-6)
  const extendedFields = ["createdAt", "topics", "keyEntities", "dataPoints"];
  for (const field of extendedFields) {
    if (meta[field]) {
      const detail = Array.isArray(meta[field])
        ? `${meta[field].length} items`
        : typeof meta[field] === "object"
          ? Object.keys(meta[field]).join(", ")
          : String(meta[field]);
      pass("Meta", `meta.${field} exists (extended)`, detail);
    } else {
      warn(
        "Meta",
        `meta.${field} exists (extended)`,
        "Missing",
        `Add '${field}' to meta.mjs (WP-6 extended field)`,
      );
    }
  }

  // Series fields (required if seriesId present)
  if (meta.seriesId) {
    const seriesFields = ["seriesId", "partNumber", "totalParts"];
    for (const field of seriesFields) {
      if (meta[field] !== undefined) {
        pass("Meta", `meta.${field} exists (series)`, String(meta[field]));
      } else {
        warn(
          "Meta",
          `meta.${field} exists (series)`,
          "Missing",
          `Add '${field}' to meta.mjs (series content)`,
        );
      }
    }
  }

  // keyEntities sub-structure validation
  if (meta.keyEntities) {
    const entityKeys = ["companies", "people", "models"];
    for (const key of entityKeys) {
      if (Array.isArray(meta.keyEntities[key])) {
        pass("Meta", `meta.keyEntities.${key} is array`, `${meta.keyEntities[key].length} items`);
      } else {
        fail(
          "Meta",
          `meta.keyEntities.${key} is array`,
          "Missing or not array",
          `Add '${key}: []' to keyEntities in meta.mjs`,
        );
      }
    }
  }
}

// ─── Post-render: Video file + specs ───
if (!preMode) {
  console.log("\n📹 Video File Checks");
  console.log("─".repeat(50));

  if (!existsSync(VIDEO_PATH)) {
    fail(
      "File",
      "Video file exists",
      `${VIDEO_PATH} not found`,
      "Run the pipeline first: node scripts/short-video/main.mjs --bgm",
    );
    printSummary();
    process.exit(1);
  }
  pass("File", "Video file exists", VIDEO_PATH);

  // ── Video specs (ffprobe) ──
  console.log("\n📐 Video Specifications");
  console.log("─".repeat(50));

  let videoInfo;
  try {
    // argv, never a shell string (#319 deferred class sweep).
    const raw = execFileSync(
      FFPROBE_BIN,
      [
        "-i",
        VIDEO_PATH,
        "-show_entries",
        "format=duration",
        "-show_entries",
        "stream=width,height,codec_name,r_frame_rate",
        "-v",
        "quiet",
        "-of",
        "json",
      ],
      { encoding: "utf8" },
    );
    videoInfo = JSON.parse(raw);
  } catch {
    fail("Specs", "ffprobe can read video", "ffprobe failed", `Ensure ${FFPROBE_BIN} is installed`);
    printSummary();
    process.exit(1);
  }

  const duration = parseFloat(videoInfo.format?.duration || "0");
  const stream = videoInfo.streams?.[0] || {};
  const width = stream.width;
  const height = stream.height;
  const frameRate = stream.r_frame_rate;

  pass("Specs", "Video duration readable", `${duration.toFixed(1)}s`);

  if (width === 1080 && height === 1920) {
    pass("Specs", "Resolution 1080×1920 (9:16)", `${width}×${height}`);
  } else {
    fail(
      "Specs",
      "Resolution 1080×1920 (9:16)",
      `Got ${width}×${height}`,
      "Check the Remotion composition size (remotion/src/Root.tsx)",
    );
  }

  if (checkTikTok) {
    const ceiling = tiktokProfile.thresholds.maxDurationSec;
    const shortCeiling = tiktokProfile.thresholds.defaultTargetDurationSec;
    const planCeiling = Number.isFinite(meta?.scenePlan?.maxDurationSec)
      ? meta.scenePlan.maxDurationSec
      : null;
    if (duration <= ceiling) {
      pass("Duration", `TikTok duration (≤${ceiling}s, content-driven)`, `${duration.toFixed(1)}s`);
      // 2026-12-03: the default is the 30–40s short form. A longer cut is
      // allowed only with a declared plan; warn so drift stays visible.
      if (
        usesShortFormDefault(meta) &&
        duration > shortCeiling &&
        !(planCeiling !== null && planCeiling > shortCeiling)
      ) {
        warn(
          "Duration",
          `Short-form default (≤${shortCeiling}s)`,
          `${duration.toFixed(1)}s exceeds the 30–40s default without a declared scenePlan`,
          `Cut a scene, or declare meta.scenePlan { maxDurationSec, reason } for an intentional long cut`,
        );
      }
    } else if (duration <= 600) {
      warn(
        "Duration",
        `TikTok duration (≤${ceiling}s, content-driven)`,
        `${duration.toFixed(1)}s > ${ceiling}s (within TikTok 10min limit) — consider splitting into parts`,
        "Split into parts (Step 0): keep each part under the ceiling instead of trimming to a target",
      );
    } else {
      fail(
        "Duration",
        "TikTok max (600s/10min)",
        `${duration.toFixed(1)}s > 600s`,
        "MUST shorten — exceeds TikTok 10-minute upload limit.",
      );
    }
  } else {
    if (duration <= 180) {
      pass("Duration", "YouTube Shorts duration (≤180s)", `${duration.toFixed(1)}s`);
    } else {
      fail(
        "Duration",
        "YouTube Shorts duration (≤180s)",
        `${duration.toFixed(1)}s > 180s`,
        "Cut scenes to reduce duration",
      );
    }
  }

  // 2026-12-26: a declared scenePlan.maxDurationSec is a ceiling the rendered
  // cut must actually meet — nothing until now compared the measured mp4 with
  // the declaration (mureka-v9-6: 65 words, declared ≤28s, rendered 33.3s, PASS).
  const declaredCeilingRow = checkDeclaredDurationCeiling(meta, duration);
  if (declaredCeilingRow) {
    if (declaredCeilingRow.level === "fail") {
      fail(
        declaredCeilingRow.category,
        declaredCeilingRow.check,
        declaredCeilingRow.detail,
        declaredCeilingRow.fix,
      );
    } else {
      pass(declaredCeilingRow.category, declaredCeilingRow.check, declaredCeilingRow.detail);
    }
  }

  const fps = frameRate ? eval(frameRate) : 0;
  if (fps >= 23 && fps <= 60) {
    pass("Specs", "Frame rate (23-60fps)", `${fps.toFixed(1)}fps`);
  } else {
    fail(
      "Specs",
      "Frame rate (23-60fps)",
      `${fps.toFixed(1)}fps`,
      "Check assemble.mjs output settings",
    );
  }
}

// ─── Scene data checks (shared: pre-render + post-render) ───
console.log("\n📝 Scene Data Checks");
console.log("─".repeat(50));

let scenes, seriesMeta;
let contentMetadata = null;
let sceneSource = "scene-data.mjs";
// #1305: prefer the resolved snapshot in post-render mode. A malformed or
// empty file is not fatal — fall through to the authored state rather than
// fail a verification run over a cache artifact.
if (!preMode && existsSync(RESOLVED_SCENES_PATH)) {
  try {
    const resolved = JSON.parse(readFileSync(RESOLVED_SCENES_PATH, "utf8"));
    if (Array.isArray(resolved?.scenes) && resolved.scenes.length > 0) {
      scenes = resolved.scenes;
      sceneSource = "scenes.resolved.json";
      pass(
        "Scene Data",
        "Resolved scenes load",
        `${scenes.length} scenes from ${sceneSource} (run ${resolved.version ?? "unknown"})`,
      );
    }
  } catch (e) {
    fail(
      "Scene Data",
      "Resolved scenes load",
      e.message,
      "Re-run main.mjs, or delete the stale scenes.resolved.json",
    );
  }
}
try {
  // Always import the authored module: it also carries `seriesMeta`, which the
  // resolved snapshot does not (it is a run artifact, not series data). Only
  // the scene array is replaced by the resolved one.
  const mod = await import(`file://${SCENE_DATA_PATH}`);
  if (!scenes) scenes = mod.scenes || mod.default?.scenes;
  seriesMeta = mod.seriesMeta || null;
  contentMetadata = mod.metadata || mod.default?.metadata || null;
} catch (e) {
  fail("Scene Data", "scene-data.mjs loads", e.message, "Fix syntax errors in scene-data.mjs");
  if (!scenes) {
    printSummary();
    process.exit(1);
  }
}

if (!scenes || scenes.length === 0) {
  fail("Scene Data", "Scenes array exists", "No scenes found", "Define scenes[] in scene-data.mjs");
  printSummary();
  process.exit(1);
}

pass("Scene Data", "Scenes array exists", `${scenes.length} scenes`);

// Run all scene-data validation rules from lib/scene-rules.mjs
// #739: the empty-field persistence window reads real scene lengths only in
// post-render mode, where this run's audio artifacts exist. Preflight runs
// before TTS and judges the whole shot; a stale file from an earlier run must
// not stand in for durations this run has not produced yet.
let sceneDurations = null;
if (!preMode && existsSync(SCENE_DURATIONS_PATH)) {
  try {
    const parsed = JSON.parse(readFileSync(SCENE_DURATIONS_PATH, "utf8"));
    // Legacy envelope: output dirs persist across runs, and older artifacts
    // carry `{ scenes: [...] }` — normalize like resolveSceneAudioInfo
    // (lib/scene-audio.mjs) so a post-render verify never dies on the shape.
    sceneDurations = Array.isArray(parsed) ? parsed : (parsed?.scenes ?? null);
  } catch {
    /* unreadable: fall back to whole-shot persistence; the audio gate names the artifact */
  }
}
// #1625: the motion-evidence layout rule needs the source's real shape —
// scene-data declares the file but not whether it is 16:9. One ffprobe per
// declared video (~60ms) keeps the shape verdict at preflight instead of
// trusting an authored convention. A missing/unreadable file is reported by
// the media background checks; this map simply leaves it unmeasured.
// #1696 Phase 3: stills need the same measurement for the landscape crop
// contract (a 16:9 hero photo in a cover band is the defect, not only video).
const mediaDimensions = {};
for (const scene of scenes) {
  const media = scene?.media;
  if ((media?.type !== "video" && media?.type !== "image") || !media.path) continue;
  const absolute = mediaAbsolutePath(media.path, CONTENT_DIR_ABS);
  if (media.type === "image") {
    const still = probeImageDimensions(absolute);
    if (still?.width && still?.height) mediaDimensions[scene.id] = still;
    continue;
  }
  const probe = probeMedia(absolute);
  if (!probe?.width || !probe?.height) continue;
  mediaDimensions[scene.id] = isQuarterTurn(probe.rotation)
    ? { width: probe.height, height: probe.width }
    : { width: probe.width, height: probe.height };
}

// #1744: one short decode per bound clip gives all hook candidates the same
// 0-100 motion scale. A missing or unreadable clip is already the media gate's
// finding; here it only removes that candidate from the comparison.
const { scores: motionScores, errors: motionScoreErrors } = collectMotionScores(
  scenes,
  CONTENT_DIR_ABS,
);
for (const [sceneId, message] of Object.entries(motionScoreErrors)) {
  warn(
    "Hook",
    "motion score unavailable",
    `scene ${sceneId}: ${message}`,
    "Check the clip path or codec; the hook ranking skips this candidate until it decodes.",
  );
}

const sceneResults = runAllSceneDataChecks(scenes, seriesMeta, {
  longForm,
  meta,
  metadata: contentMetadata,
  sceneDurations,
  industryContext,
  mediaDimensions,
  motionScores,
  contentRoot: join(__dirname, "content"),
  contentDirAbs: CONTENT_DIR_ABS,
  contentSlug: contentDir,
});

// Passing checks collapse to one line per category: the gate is read for what
// needs action, not for a 60-line wall of ✅ (#763). Failures and warnings keep
// their full row + fix.
const passesByCategory = new Map();
for (const r of sceneResults.pass) {
  const list = passesByCategory.get(r.category) || [];
  list.push(r);
  passesByCategory.set(r.category, list);
}
for (const [category, rows] of passesByCategory) {
  const names = rows.length <= 3 ? ` (${rows.map((r) => r.check).join(", ")})` : "";
  console.log(`  ✅ ${category} — ${rows.length} checks passed${names}`);
}
results.pass.push(...sceneResults.pass);
for (const r of sceneResults.warn) {
  console.log(`  ⚠️  ${r.check}${r.detail ? ` — ${r.detail}` : ""}`);
  if (r.fix) console.log(`     → FIX: ${r.fix}`);
  results.warn.push(r);
}
for (const r of sceneResults.fail) {
  console.log(`  ❌ ${r.check}${r.detail ? ` — ${r.detail}` : ""}`);
  if (r.fix) console.log(`     → FIX: ${r.fix}`);
  results.fail.push(r);
}

// Editorial judgment checks (#763): advice, never a gate. They do not change
// the exit code and are not counted as warnings — only the items that would
// have flagged are printed, so the block stays short.
if (sceneResults.editorial.length > 0) {
  const advice = sceneResults.editorial.filter((r) => r.severity !== "pass");
  const clean = sceneResults.editorial.length - advice.length;
  console.log("\n🧭 Editorial Suggestions (advisory — does not block)");
  console.log("─".repeat(50));
  console.log(`  ${clean}/${sceneResults.editorial.length} reviewed clean by the mechanical pass`);
  for (const a of advice) {
    console.log(`  💡 ${a.check}${a.detail ? ` — ${a.detail}` : ""}`);
    if (a.fix) console.log(`     → CONSIDER: ${a.fix}`);
  }
  results.advisory.push(...advice);
}

// ─── TTS cache & cost plan (pre-render only, #953) ───
// The preflight runs before Step 1, which is exactly the decision point the
// author is at: "should I edit one more line, and what does that cost?".
// Planning is local (no GPU, no writes; engine selection runs local CLI
// version probes); the scenes are cloned and normalized the same way
// main.mjs normalizes them, so cache keys match the real run without
// mutating the authored data the checks above just judged.
if (preMode) {
  console.log("");
  // ── Audio policy declaration ──
  // Without an explicit mode a render can lose its bed silently; the render
  // entries now refuse that combination, and the pack has to say which one it
  // is. Legacy packs default to "bed" (warn), a bad value is a hard fail.
  {
    const mode = resolveAudioMode(meta);
    if (!mode.valid) {
      fail(
        "Audio",
        "audio.mode declaration",
        `"${mode.declaredValue}" is not one of bed / voice-only`,
        'Set meta.audio.mode to "bed" or "voice-only"',
      );
    } else if (!mode.declared) {
      warn(
        "Audio",
        "audio.mode declaration",
        'meta.audio.mode missing — treated as "bed"; the render will require --bgm',
        'Add meta.audio = { mode: "bed" } (or "voice-only" with the reason in the ticket)',
      );
    } else {
      pass("Audio", "audio.mode declaration", mode.mode);
    }
  }
  if (!meta?.pipelineId) {
    // main.mjs derives output/<meta.pipelineId> and cannot run without it;
    // pricing a fallback dir here would describe a different run.
    warn(
      "TTS",
      "Cache & cost plan skipped",
      "meta.pipelineId missing — main.mjs cannot derive its output directory",
      "Add pipelineId to meta.mjs",
    );
  } else {
    try {
      const { previewTtsPlan } = await import("./lib/tts/preview.mjs");
      const { formatTtsPlan } = await import("./lib/tts/plan-report.mjs");
      const { report } = await previewTtsPlan({
        scenes,
        meta,
        audioDir: join(OUTPUT_DIR, "audio"),
      });
      console.log(formatTtsPlan(report));
    } catch (e) {
      // Non-blocking: content checks stay usable on a machine without a TTS
      // engine. `main.mjs --tts-plan` fails instead — it was asked for the plan
      // specifically, while --pre only prints one alongside its checks.
      warn(
        "TTS",
        "Cache & cost plan unavailable",
        e.message,
        "Fix TTS engine availability (TTS_ENGINE / kaggle.json / ~/.video-tts-env) to preview the spend",
      );
    }
  }
}

// ─── Media background checks (shared: pre-render + post-render) ───
const scenesWithMedia = scenes.filter((s) => s.media);
if (scenesWithMedia.length > 0) {
  console.log("\n🖼️ Media Background Checks");
  console.log("─".repeat(50));

  for (const scene of scenesWithMedia) {
    const mediaResult = validateMedia(scene.media, CONTENT_DIR_ABS);
    if (mediaResult.valid) {
      pass("Media", `Scene ${scene.id} media valid`, `${scene.media.type}: ${scene.media.path}`);
    } else {
      for (const err of mediaResult.errors) {
        fail("Media", `Scene ${scene.id} media error`, err);
      }
    }
    for (const w of mediaResult.warnings) {
      warn("Media", `Scene ${scene.id} media warning`, w);
    }
  }
} else {
  pass("Media", "No media backgrounds (all CSS)", "");
}

// ─── Evidence source audio (#1560) ───
// The render default keeps an evidence clip's own track; the one shape that
// actually ships silence is an explicit `silent-by-design` mute. Only a probe
// can tell "the source had nothing to keep" from "someone muted a real track",
// so this check reads the file — a missing file stays the final media gate's
// finding. New packs (createdAt ≥ 2026-12-20) FAIL on a muted real track;
// legacy packs keep the WARN.
{
  const { checkEvidenceSourceAudio } = await import("./lib/evidence-audio.mjs");
  const report = checkEvidenceSourceAudio({
    scenes,
    contentDirAbs: CONTENT_DIR_ABS,
    meta,
  });
  if (report.rows.length > 0) {
    console.log("\n🔊 Evidence Source Audio");
    console.log("─".repeat(50));
    for (const row of report.rows) {
      if (row.level === "fail") fail("Audio", row.check, row.detail, row.fix);
      else if (row.level === "warn") warn("Audio", row.check, row.detail, row.fix);
      else pass("Audio", row.check, row.detail);
    }
  }
}

// ─── Video-fit inventory gate (shared: pre-render + post-render) ───
// videoFit is no longer an editorial label. It is measured from the curated
// assets/ package: motion clip count and counted seconds buy the score, and a
// declared score above the measurement fails. The 2026-11-20 baseline: Phai
// declared video-fit with 3 stills / 0 clips; DeepSeek with 2 stills / 0 clips.
{
  const { checkVideoFit } = await import("./lib/video-fit.mjs");
  const report = checkVideoFit({
    scenes,
    meta,
    contentDirAbs: CONTENT_DIR_ABS,
    motionScores,
  });
  console.log("\n🎯 Video-Fit Inventory");
  console.log("─".repeat(50));
  for (const row of report.rows) {
    if (row.level === "pass") pass("VideoFit", row.check, row.detail);
    else if (row.level === "warn") warn("VideoFit", row.check, row.detail, row.fix);
    else fail("VideoFit", row.check, row.detail, row.fix);
  }
}

// ─── Vertical priority gate (shared: pre-render + post-render, 2026-12-27) ───
// Video-led packs need native vertical media or a complete approved gap.
// Pre-render scans assets/ (authored scene media is still null); post-render
// checks only media bound to resolved scenes so an unused vertical clip cannot
// pass a horizontal cut.
{
  const { checkVerticalPriority } = await import("./lib/vertical-priority.mjs");
  const report = checkVerticalPriority({
    scenes,
    meta,
    contentDirAbs: CONTENT_DIR_ABS,
    scanAssets: preMode,
    probe: (file, type) => {
      if (type === "image") {
        const p = probeImageDimensions(file);
        return p ? { width: p.width, height: p.height } : null;
      }
      const p = probeMedia(file);
      if (!p) return null;
      return isQuarterTurn(p.rotation || 0)
        ? { width: p.height, height: p.width }
        : { width: p.width, height: p.height };
    },
  });
  if (report.applies) {
    console.log("\n📱 Vertical Priority");
    console.log("─".repeat(50));
    for (const row of report.rows) {
      if (row.level === "pass") pass("Vertical", row.check, row.detail);
      else if (row.level === "warn") warn("Vertical", row.check, row.detail, row.fix);
      else fail("Vertical", row.check, row.detail, row.fix);
    }
  }
}

// ─── Official channel sweep (shared: pre-render + post-render) ───
// A stills-only pack has to prove it looked where official motion lives —
// vendor site, official YouTube, official Chinese social, press kit — before
// settling for reposted stills. RayNeo shipped five reposts of a slide deck
// while the launch livestream and the Bilibili recap sat unopened, and the
// whole cost landed in videoFit and the cut's format.
{
  const { checkOfficialChannelSweep } = await import("./lib/official-channel-sweep.mjs");
  const report = checkOfficialChannelSweep({
    scenes,
    meta,
    contentDirAbs: CONTENT_DIR_ABS,
    fileExists: existsSync,
    readFile: (path) => readFileSync(path, "utf8"),
  });
  console.log("\n🔎 Official Channel Sweep");
  console.log("─".repeat(50));
  for (const row of report.rows) {
    if (row.level === "pass") pass("Sweep", row.check, row.detail);
    else if (row.level === "warn") warn("Sweep", row.check, row.detail, row.fix);
    else fail("Sweep", row.check, row.detail, row.fix);
  }
}

// ─── Demo cut provenance (shared: pre-render + post-render) ───
// A contest pack can "have a demo" and still ship the wrong 8 seconds of it.
// meta.demoCuts fixes the chosen window to the scene, and this gate makes the
// choice survive re-renders instead of living in an agent's memory.
{
  const { checkDemoCuts } = await import("./lib/demo-cut.mjs");
  const report = checkDemoCuts({
    scenes,
    meta,
    contentDirAbs: CONTENT_DIR_ABS,
    repoRoot: join(__dirname, "..", ".."),
    fileExists: existsSync,
  });
  if (report.rows.length > 0) {
    console.log("\n🎞️ Demo Cut Provenance");
    console.log("─".repeat(50));
    for (const row of report.rows) {
      if (row.level === "pass") pass("DemoCut", row.check, row.detail);
      else if (row.level === "warn") warn("DemoCut", row.check, row.detail, row.fix);
      else fail("DemoCut", row.check, row.detail, row.fix);
    }
  }
}

// ─── Competition demo gate (shared: pre-render + post-render) ───
// 2026-11-23 user ruling: event/hackathon/awards coverage must carry the
// work itself, not only stage photos. Docs alone did not prevent a pack from
// shipping stills-only; this gate makes the omission visible before render.
{
  const { checkCompetitionDemo } = await import("./lib/competition-demo.mjs");
  const report = checkCompetitionDemo({ scenes, meta });
  console.log("\n🏁 Competition Demo");
  console.log("─".repeat(50));
  for (const row of report.rows) {
    if (row.level === "pass") pass("CompetitionDemo", row.check, row.detail);
    else if (row.level === "warn") warn("CompetitionDemo", row.check, row.detail, row.fix);
    else fail("CompetitionDemo", row.check, row.detail, row.fix);
  }
}

// ─── B-roll stage summary (shared: pre-render + post-render) ───
// The report is keyed by content dir — the same path generate-broll.mjs and
// main.mjs Step 1.5d write to, unlike the pipelineId output dir above. B-roll
// winners live in memory at render time, so this block, not the media checks,
// is what HITL sees about generated clips. Silent when nothing ran.
const brollLines = summarizeBrollReport(
  readReport(join(__dirname, "output", contentDir, "b-roll-report.json")),
  {
    fileExists: (file) => existsSync(join(CONTENT_DIR_ABS, "assets", "b-roll", file)),
  },
);
if (brollLines.length > 0) {
  console.log("\n🎬 B-roll Checks");
  console.log("─".repeat(50));
  for (const line of brollLines) {
    if (line.level === "pass") pass("B-roll", line.check, line.detail);
    else warn("B-roll", line.check, line.detail, line.fix);
  }
}

// ─── Post-render: Subtitle checks ───
if (!preMode) {
  console.log("\n🔤 Subtitle Checks");
  console.log("─".repeat(50));

  if (existsSync(SUBTITLE_TIMING_PATH)) {
    const timing = JSON.parse(readFileSync(SUBTITLE_TIMING_PATH, "utf8"));
    const scenesWithSubs = timing.filter((t) => t.segments && t.segments.length > 0).length;
    const totalScenesExceptCTA = scenes.length - 1;

    if (scenesWithSubs >= totalScenesExceptCTA) {
      pass(
        "Subtitles",
        "All scenes have subtitle timing",
        `${scenesWithSubs}/${totalScenesExceptCTA} scenes`,
      );
    } else {
      fail(
        "Subtitles",
        "All scenes have subtitle timing",
        `${scenesWithSubs}/${totalScenesExceptCTA} scenes`,
        "Re-run text-align.py",
      );
    }

    const scene1Timing = timing.find((t) => t.sceneId === 1 || t.sceneId === scenes[0].id);
    if (scene1Timing && scene1Timing.segments && scene1Timing.segments.length > 0) {
      pass("Subtitles", "Scene 1 (hook) has subtitles", `${scene1Timing.segments.length} chunks`);
    } else {
      fail(
        "Subtitles",
        "Scene 1 (hook) has subtitles",
        "No timing for Scene 1",
        "Re-run text-align.py — Scene 1 should not be skipped",
      );
    }
  } else {
    fail(
      "Subtitles",
      "subtitle-timing.json exists",
      "File not found",
      "Run text-align.py after TTS generation",
    );
  }
}

// ─── Post-render: BGM mix margin (#950) ───
// Whole-mix LUFS cannot see a relative level: the 2026-10-25 post passed the
// loudness gate at −16.67 LUFS while its bed sat 22.2 dB under the narration
// and the user heard it as too light. This measures the bed against the voice
// in the shipped file, using the same frame-aligned timing the subtitles use.
if (!preMode) {
  console.log("\n🎚️  Audio Mix Checks");
  console.log("─".repeat(50));

  const timingPath = SUBTITLE_TIMING_PATH;
  const durationsPath = SCENE_DURATIONS_PATH;
  const marginFix =
    "Adjust bgmVolume (finalizeRenderedVideo / mix-bgm) or pick another track, " +
    "then re-run the mix — target 12–26 dB below the narration";

  if (!existsSync(timingPath) || !existsSync(durationsPath)) {
    warn(
      "Audio",
      "BGM under voice",
      "timing artifacts missing — mix not measured",
      "Run the pipeline through TTS alignment so audio/subtitle-timing.json and audio/scene-durations.json exist",
    );
  } else {
    try {
      const windows = buildWindowsFromTiming(
        JSON.parse(readFileSync(timingPath, "utf8")),
        JSON.parse(readFileSync(durationsPath, "utf8")),
      );
      const measurement = measureBgmMargin({ videoPath: VIDEO_PATH, windows });
      // The pack's declaration outranks the mix marker: legacy packs resolve to
      // "bed", so an artifact that lost its bed cannot pass on marker absence
      // (2026-11-26: a narration-only cut passed because no marker existed).
      const expectBed = meta ? expectedBedFromPolicy(meta) : expectedBedFor(VIDEO_PATH);
      const verdict = evaluateBgmMargin(measurement, { expectBed });
      const numbers = measurement.ok
        ? ` (speech ${measurement.speechRmsDb.toFixed(1)} dBFS / bed ${measurement.bgmOnlyRmsDb.toFixed(1)} dBFS over ${measurement.pauseWindows} pauses)`
        : "";
      const detail = `${verdict.reasons.join("; ")}${numbers}`;

      if (verdict.status === "pass") {
        pass("Audio", "BGM under voice", detail);
      } else if (verdict.status === "warn") {
        warn("Audio", "BGM under voice", detail, marginFix);
      } else if (verdict.status === "fail") {
        fail("Audio", "BGM under voice", detail, marginFix);
      } else {
        warn(
          "Audio",
          "BGM under voice",
          `not measurable — ${verdict.reasons.join("; ")}`,
          "Check that the audio track decodes and that this render matches the current timing data",
        );
      }
    } catch (err) {
      warn(
        "Audio",
        "BGM under voice",
        `not measurable — ${err.message}`,
        "Check that the audio track decodes and that this render matches the current timing data",
      );
    }
  }
}

// ─── Post-render: Remotion frame analysis (automated visual verification) ───
if (!preMode && results.fail.length === 0) {
  const isRemotion = meta?.renderer === "remotion";
  if (isRemotion && existsSync(VIDEO_PATH)) {
    console.log("\n🖼️ Remotion Frame Analysis");
    console.log("─".repeat(50));
    try {
      // argv, never a shell string (#319 deferred class sweep): the content id
      // and the resolved video path are data.
      execFileSync(
        process.execPath,
        [
          join(__dirname, "verify-remotion-frames.mjs"),
          "--content",
          contentDir,
          "--video",
          VIDEO_PATH,
        ],
        { stdio: "inherit" },
      );
      pass("Frames", "Frame analysis passed", "");
    } catch {
      fail(
        "Frames",
        "Frame analysis passed",
        "Frame analysis reported failures (see output above)",
        "Fix layout issues in Remotion components or scene-data",
      );
    }
  }
}

// ─── Post-render: Whole-cut darkness (#1796) ───
// The frame analysis above looks at one midpoint per scene for layout faults;
// it never asks how much of the delivered cut is bare canvas. This samples the
// whole file so the black-PPT class is caught regardless of which layout or
// gate produced it.
if (!preMode && existsSync(VIDEO_PATH)) {
  console.log("\n🌑 Whole-cut Darkness");
  console.log("─".repeat(50));
  try {
    const measurement = measureNearBlackCut({ videoPath: VIDEO_PATH });
    const verdict = evaluateNearBlackCut({
      ratios: measurement.ratios,
      waived: process.env.VIDEO_ALLOW_DARK_CUT === "1",
    });
    if (verdict.level === "pass") {
      pass("Frames", verdict.check, verdict.detail);
    } else if (verdict.level === "warn") {
      warn("Frames", verdict.check, verdict.detail, verdict.fix);
    } else {
      fail("Frames", verdict.check, verdict.detail, verdict.fix);
    }
  } catch (err) {
    warn(
      "Frames",
      "Whole-cut darkness",
      `not measurable — ${err.message}`,
      "Check that ffmpeg can decode the rendered video",
    );
  }
}

// ─── Post-render: Manual items ───
if (!preMode) {
  console.log("\n👤 Manual Items (Cannot Automate)");
  console.log("─".repeat(50));

  // Derive primary entity for dynamic examples
  const rawCompany = meta?.keyEntities?.companies?.[0];
  const exampleEntity = rawCompany
    ? rawCompany
        .split("_")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ")
    : "[company]";
  manual(
    "Publish",
    "No title field",
    `TikTok has no title field. Put the hook in the first sentence of the caption.\n` +
      `  Example: "${exampleEntity}'s breakthrough reveals China's AI strategy."\n` +
      `  Then add support and a call to action in the same caption block.`,
  );
  manual(
    "Publish",
    "Description (with SEO keywords)",
    `Write in TikTok description field. 2-3 sentences.\n` +
      `  Include: topic summary + "China AI" + "${exampleEntity}" + call to action\n` +
      `  Example: "A breakthrough in ${exampleEntity}'s strategy.\n` +
      `  Follow for more China AI deep dives."\n` +
      `  Put hashtags at the end of description, NOT in title`,
  );
  manual(
    "Publish",
    "3-5 hashtags (broad + niche)",
    `Add at end of description in TikTok. Use 3-5 only.\n` +
      `  Broad: #chinaai #ai #technews\n` +
      `  Niche: #${(rawCompany || "company").replace(/_/g, "")} #chinatech\n` +
      `  Don't: #fyp #foryou (too generic, doesn't help discovery)\n` +
      `  Don't: more than 5 hashtags (looks spammy)`,
  );
  manual(
    "Publish",
    "Location tag (optional)",
    `The CDP web path has no Location control, and the successful manual posts\n` +
      `  did not tag one either (user-confirmed 2026-11-01) — treat it as optional,\n` +
      `  not a CDP regression. If a post genuinely needs one: export the mp4,\n` +
      `  upload it in the phone app and add Location before Post — a Studio draft\n` +
      `  does not sync to the app, and that route drops the caption/sound/AIGC\n` +
      `  choices prepared on the web.`,
  );
  manual(
    "Publish",
    "In-app editing (app-only)",
    `The CDP path prepares a pre-rendered video and cannot add a\n` +
      `  native sticker/effect. The "algorithm bonus" is unmeasured; if you want\n` +
      `  it, upload the exported mp4 in the phone app — a Studio draft does not\n` +
      `  sync there, and the web caption/sound/AIGC choices are redone. The\n` +
      `  driver prints the exact coverage diff for the run.`,
  );
  manual(
    "Publish",
    "AIGC label (if AI voice used)",
    `The CDP driver toggles this automatically and fails closed if the switch\n` +
      `  does not read back on. For manual app publishing:\n` +
      `  In TikTok post screen → toggle "AI-generated content" ON.\n` +
      `  Why: TikTok requires labeling AI content. Not labeling = penalty.\n` +
      `  This adds a small "AI-generated" badge to the video.`,
  );
  manual(
    "Publish",
    "Trending audio",
    `The CDP driver attaches the calibrated bed automatically (--sound); this\n` +
      `  item is for manual app publishing. In TikTok post screen → tap "Add\n` +
      `  sound" → search trending sounds.\n` +
      `  Pick a trending sound that fits the mood (tech/serious).\n` +
      `  Set volume: original audio at 100%, trending sound at 5-10%.\n` +
      `  Why: trending audio boosts discoverability.\n` +
      `  Don't: replace the voiceover with music.`,
  );
  manual(
    "Publish",
    "Pinned comment (with article link)",
    `After publishing:\n` +
      `  1. Write a comment with the full article URL (when domain is live)\n` +
      `  2. Long-press the comment → "Pin comment"\n` +
      // #429: never synthesize a "{entity}-news" slug here — a fabricated URL
      // is how the 2026-09-30 dead-link incident reached the operator. The
      // real slug comes from the article (scene-data metadata.articleUrl).
      `  Example: "Full article: https://chinaai.news/posts/<article-slug>"\n` +
      `  Why: drives traffic to website + increases engagement.`,
  );
  manual(
    "Publish",
    "Reply to comments (first hour)",
    `After publishing, stay active for 60 minutes:\n` +
      `  - Reply to every comment in first hour\n` +
      `  - Ask follow-up questions to spark conversation\n` +
      `  - This loops the video (comment = replay) = more watch time\n` +
      `  Why: first-hour engagement signals algorithm to push further.`,
  );
  manual(
    "Publish",
    "Post at off-peak hours",
    `Check TikTok analytics → Followers → Activity.\n` +
      `  Post when your audience is LEAST active (counterintuitive).\n` +
      `  Why: less competition = algorithm more likely to test your video.\n` +
      `  If no analytics yet: try 2-4 PM or 10 PM-12 AM (off-peak for most).`,
  );
}

// ─── Summary ───
function printSummary() {
  console.log("\n" + "=".repeat(60));
  console.log(`${preMode ? "PRE-RENDER" : "POST-RENDER"} VERIFICATION SUMMARY`);
  console.log("=".repeat(60));
  console.log(`  ✅ PASS:   ${results.pass.length}`);
  console.log(`  ⚠️  WARN:    ${results.warn.length}`);
  console.log(`  ❌ FAIL:   ${results.fail.length}`);
  if (results.advisory.length > 0) {
    console.log(`  🧭 ADVICE: ${results.advisory.length} (editorial, non-blocking)`);
  }
  if (!preMode) {
    console.log(`  👤 MANUAL: ${results.manual.length}`);
  }

  if (results.fail.length > 0) {
    console.log("\n❌ FAILED CHECKS (must fix before proceeding):");
    for (const f of results.fail) {
      console.log(`  • [${f.category}] ${f.check}`);
      if (f.fix) console.log(`    → ${f.fix}`);
    }
    if (preMode) {
      console.log("\n⚠️  AGENT: Fix the issues above in scene-data.mjs, then re-run:");
      console.log(`   node verify-video.mjs --pre --content ${contentDir}`);
    } else {
      console.log("\n⚠️ AGENT: Analyze each failure, fix the root cause in scene-data/pipeline,");
      console.log("   re-run the relevant pipeline step, then re-run verify-video.mjs.");
      console.log("   Do NOT ask the user to fix code issues. Do NOT publish until 0 failures.");
    }
  } else {
    console.log("\n✅ All automated checks passed!");
    if (!preMode) {
      console.log("\n👤 Manual publishing checklist (present to user):");
      console.log("─".repeat(60));
      for (const m of results.manual) {
        console.log(`\n  [ ] ${m.check}`);
        if (m.detail) console.log(m.detail);
      }
      console.log("\n" + "─".repeat(60));
      console.log("Copy the above checklist. Complete each item when publishing on TikTok.");
    } else {
      console.log("   Ready to run the pipeline.");
    }
  }

  // ── Warning summary (spec D6): surface all warnings in one block for HITL review ──
  if (results.warn.length > 0) {
    console.log("\n⚠️  WARNINGS (review before publishing):");
    for (const w of results.warn) {
      console.log(`  • [${w.category}] ${w.check}${w.detail ? ` — ${w.detail}` : ""}`);
      if (w.fix) console.log(`    → FIX: ${w.fix}`);
    }
  }
  console.log("=".repeat(60));
}

printSummary();

// ─── Post-render: Auto-generate publish packages if all checks pass ───
if (!preMode && results.fail.length === 0) {
  console.log("\n📝 Generating platform publish packages...");
  try {
    // argv, never a shell string (#319 deferred class sweep): the content id is
    // data. `contentDir` cannot be null here — the script exits above when
    // --content is missing.
    const captionArgs = [join(__dirname, "generate-caption.mjs"), "--content", contentDir];
    // Pin the verifier's run explicitly: generate-caption must not re-resolve
    // `latest` and land the package beside a different render (#1432 S4).
    if (run?.runId) captionArgs.push("--run", run.runId);
    execFileSync(process.execPath, captionArgs, { stdio: "inherit" });

    // B6 per-platform (#219 T02): each platform's caption is checked against
    // ITS profile limit, at ITS publish/{platform}/ path. The path is inside
    // the run that was just verified, not the slug root.
    for (const profile of listPlatformProfiles()) {
      const paths = packageFilePaths({
        outputRoot: OUTPUT_DIR,
        profile,
      });
      if (!existsSync(paths.caption)) continue;
      const captionContent = readFileSync(paths.caption, "utf8");
      const maxChars = profile.caption.maxLength;
      if (captionContent.length > maxChars) {
        fail(
          "Caption",
          `[${profile.platform}] Caption length ≤ ${maxChars.toLocaleString("en-US")} chars`,
          `${captionContent.length} chars`,
          "Trim caption content — remove redundant sentences or hashtags",
        );
      } else {
        pass(
          "Caption",
          `[${profile.platform}] Caption length ≤ ${maxChars.toLocaleString("en-US")} chars`,
          `${captionContent.length} chars`,
        );
      }

      // The platform maximum is the API's limit, not the reader's. Check the
      // assembled caption here too, so a hand-edited caption cannot bypass the
      // generator's readability gate. Pre-2026-11-25 packs are grandfathered.
      const readability = auditCaptionReadability(captionContent);
      if (shouldEnforceCaptionReadability(meta)) {
        const fails = readability.issues.filter((issue) => issue.level === "fail");
        if (fails.length > 0) {
          fail(
            "Caption",
            `[${profile.platform}] Caption readability`,
            fails.map((issue) => issue.message).join("; "),
            "Put the hook in the first 100 chars (hard 150) and keep the body under 200 (hard 300)",
          );
        } else {
          pass(
            "Caption",
            `[${profile.platform}] Caption readability`,
            `body ${readability.metrics.bodyChars}, first block ${readability.metrics.previewChars}`,
          );
        }
      } else if (readability.issues.length > 0) {
        warn(
          "Caption",
          `[${profile.platform}] Caption readability (grandfathered pack)`,
          readability.issues.map((issue) => issue.message).join("; "),
          "Shorten the body when this caption is next regenerated",
        );
      }
    }
  } catch (e) {
    fail(
      "Caption",
      "Caption generation succeeded",
      e.message,
      `Check scene-data.mjs for issues that cause invalid caption (caption > ${CAPTION_MAX_CHARS}, hashtag count out of range, or first block/body over the readability caps)`,
    );
  }
}

// ─── Post-render: deliver video + caption card to Feishu (#1630) ───
// The finished pair goes out automatically: video first, then one English card
// whose copy block contains caption + hashtags. `feishu-deliver.mjs` records the
// message ids and recalls the previous pair for this slug. Best-effort by
// default so a missing chat channel cannot flip a green verification red; set
// `FEISHU_DELIVERY_REQUIRED=1` (or pass --require-notify) to make it fatal.
if (!preMode && results.fail.length === 0) {
  let deliveryMode = "off";
  try {
    deliveryMode = resolveDeliveryConfig().mode;
  } catch (e) {
    console.warn(`⚠️  [Feishu] invalid delivery config: ${e.message}`);
  }
  if (deliveryMode === "auto") {
    console.log("\n📲 Delivering video + caption card to Feishu...");
    try {
      const deliveryArgs = [join(__dirname, "feishu-deliver.mjs"), "--content", contentDir];
      if (run?.runId) deliveryArgs.push("--run", run.runId);
      execFileSync(process.execPath, deliveryArgs, { stdio: "inherit" });
    } catch (e) {
      if (
        args.includes("--require-notify") ||
        process.env.NOTIFY_REQUIRED === "1" ||
        process.env.FEISHU_DELIVERY_REQUIRED === "1"
      ) {
        fail(
          "Feishu delivery",
          "Video + caption card delivered",
          e.message,
          "Fix FEISHU_CHAT_ID / lark-cli / network, or unset FEISHU_DELIVERY_REQUIRED to downgrade this to a warning",
        );
      } else {
        console.warn(`⚠️  [Feishu] delivery skipped: ${e.message}`);
      }
    }
  } else {
    console.log("\n⏭️  Feishu delivery off (FEISHU_DELIVERY=off)");
  }
}

process.exit(results.fail.length > 0 ? 1 : 0);
