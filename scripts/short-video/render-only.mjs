/**
 * Render-only pipeline — re-renders scenes, subtitles and the final video from
 * audio that already exists in output/{pipelineId}/audio/.
 *
 * Use it when only the visuals or the subtitle logic changed: it skips TTS and
 * forced alignment (the slow, non-deterministic steps) but runs the exact same
 * Remotion render, subtitle generation and verification as main.mjs, so what
 * it produces is representative of a full run.
 *
 * Usage:
 *   node scripts/short-video/render-only.mjs --content restraint/pt1
 *   node scripts/short-video/render-only.mjs --content deepseek --bgm
 */
import { join, dirname, resolve } from "path";
import { fileURLToPath } from "url";
import { existsSync } from "fs";
import { renderRemotion } from "./lib/render-remotion.mjs";
import { assertRemotionRenderer } from "./lib/renderer-guard.mjs";
import {
  checkFinalMedia,
  formatFinalMediaFailures,
  reportFinalMediaWarnings,
} from "./lib/final-media-gate.mjs";
import { selectBGM } from "./lib/bgm.mjs";
import { DEFAULT_BGM_VOLUME } from "./lib/post-process.mjs";
import { getDurationSync } from "./lib/tts/ffmpeg-cmd.mjs";
import { assertSubtitleTiming, regenerateSubtitles } from "./lib/subtitles/generate.mjs";
import { resolveSceneAudioPath } from "./lib/scene-audio.mjs";
import { resolveRun } from "./lib/run-history.mjs";
import { runCanonicalTextGate } from "./lib/verify-canonical-text.mjs";
import { verifySubtitles } from "./lib/verify-subtitles.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));

const args = process.argv.slice(2);
function getArg(name) {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : null;
}

async function main() {
  const contentDir = getArg("content") || "deepseek";
  const contentPath = `./content/${contentDir}`;

  let meta, scenes;
  try {
    ({ meta } = await import(`${contentPath}/meta.mjs`));
    ({ scenes } = await import(`${contentPath}/scene-data.mjs`));
  } catch (e) {
    console.error(`❌ Failed to load content pipeline: ${contentPath}`);
    console.error(`   ${e.message}`);
    process.exit(1);
  }

  // ── Audio policy: `--bgm` is a declaration, not a silent opt-in ──
  // A render without the bed ships narration-only and every downstream check
  // still passes (2026-11-26: "sound only at the very beginning" reached the
  // user). Refuse before touching the renderer.
  {
    const { renderAudioPolicyViolation } = await import("./lib/audio-policy.mjs");
    const violation = renderAudioPolicyViolation({ meta, useBgm: args.includes("--bgm") });
    if (violation) {
      console.error(`❌ Audio policy: ${violation}\n`);
      process.exit(1);
    }
  }

  // ── Resolve the run (#1432 S3) ──
  // Explicit --run wins; otherwise the latest released run; otherwise the
  // legacy output/<slug>/ package. Legacy packs keep rendering unchanged.
  const run = resolveRun({ root: __dirname, slug: meta.pipelineId, runId: getArg("run") });
  const outputDir = run.dir;
  if (run.runId) {
    console.log(`🆔 Run: ${run.runId} (${run.source})\n`);
  }

  // #421: reproduce main.mjs's normalization chain (Step 0.5 currency +
  // Step 0.6 TTS dual-track) before anything reads the scene text. The
  // subtitle render boundary below recomputes the alignment signature from
  // this text, and it must match what main.mjs aligned against — without
  // this, unnormalized scenes would look "stale" while actually being the
  // same content.
  const { normalizeSceneDataWithLiveRates } = await import("./lib/normalize-currency.mjs");
  const { readRateReport, DEFAULT_RATES } = await import("./lib/exchange-rates.mjs");
  // Reuse the rates the audio-generating run recorded: a fresh quote could
  // change the annotated text and make the alignment signature look stale.
  const rateReport = readRateReport(join(outputDir, "currency-rates.json"));
  await normalizeSceneDataWithLiveRates(scenes, meta, {
    rates: rateReport?.rates ?? DEFAULT_RATES,
    rateSource: rateReport ? `run-artifact:${rateReport.source}` : "fallback",
  });
  const { normalizeTtsText } = await import("./lib/normalize-tts-text.mjs");
  normalizeTtsText(scenes, meta);

  // The HTML/Playwright path was retired (decision 59): Remotion is the only
  // renderer. Fail fast before any real work on attempts to opt back in.
  try {
    assertRemotionRenderer({ argv: args, meta });
  } catch (e) {
    console.error(`❌ ${e.message}`);
    process.exit(1);
  }

  const version = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const audioDir = join(outputDir, "audio");

  console.log(`🎬 Render-only (no TTS)`);
  console.log(`   Content: ${meta.title || contentDir}`);
  console.log(`   Pipeline ID: ${meta.pipelineId}`);
  console.log(`   Version: ${version}`);
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);

  // ── Step 1: Read durations from the existing voiceover ──
  // TTS engines differ in output format: edge-tts wrote .mp3, the current
  // F5/MLX/Kaggle engines write .wav. resolveSceneAudioPath reads the
  // scene's tts-meta sidecar first — legacy dirs hold a stale .mp3 beside
  // the current .wav, and the render boundary hashes this resolved path
  // (#421 review) — then falls back to probing either extension.
  const sceneData = [];
  for (const scene of scenes) {
    const audioPath = resolveSceneAudioPath(audioDir, scene.id);
    if (!audioPath) {
      console.error(
        `❌ Missing audio for scene ${scene.id} — no take found ` +
          `(checked its tts-meta sidecar, then scene-${scene.id}.mp3/.wav)`,
      );
      console.error("   Run main.mjs --content " + contentDir + " first.");
      process.exit(1);
    }

    // argv-safe shared probe (#319 OCR video batch scan): the audio path is
    // data, never a shell string.
    let duration = Number.NaN;
    try {
      duration = getDurationSync(audioPath);
    } catch {
      duration = Number.NaN;
    }
    if (!Number.isFinite(duration)) {
      console.error(`❌ Could not read duration for scene ${scene.id}`);
      process.exit(1);
    }

    sceneData.push({
      sceneId: scene.id,
      audioPath,
      duration,
    });
  }

  const totalDuration = sceneData.reduce((s, d) => s + d.duration, 0);
  console.log(`  Voiceover: ${sceneData.length} scenes, ${totalDuration.toFixed(1)}s total\n`);

  // ── Step 2: Final media gate ──
  // render-only never runs asset sourcing, so the same shared gate is called
  // here instead: a missing media file must stop the re-render, not silently
  // produce a frame with an empty middle band.
  {
    const contentDirAbs = resolve(__dirname, "content", contentDir);
    const gate = checkFinalMedia({ scenes, contentDir: contentDirAbs });
    reportFinalMediaWarnings(gate);
    if (!gate.pass) {
      console.error("❌ Step 2: Final media check FAILED\n");
      console.error(`   ${formatFinalMediaFailures(gate)}\n`);
      console.error(
        "   render-only does not source assets — bind scene.media first, or set media:null for a deliberate CSS-only hook.",
      );
      process.exit(1);
    }
    console.log("✅ Step 2: Final media check passed (all scenes have the media they need)\n");

    // #1296: same density floor as main.mjs Step 1.6. render-only never
    // sources, so a pack with no imagery can only be re-rendered text-only —
    // which is the failure this gate exists to stop.
    const { checkMediaDensity } = await import("./lib/scene-rules.mjs");
    const [density] = checkMediaDensity(scenes, { meta });
    if (density.level === "fail") {
      console.error(`❌ Step 2: ${density.check} FAILED — ${density.detail}\n`);
      console.error(`   ${density.fix}\n`);
      process.exit(1);
    }

    // Re-rendering a new news/policy pack is also the last point to catch a
    // still-only cut. render-only never sources, so the authored/patched pack
    // must already carry motion or a recorded search + accepted gap.
    const { checkMotionFloor } = await import("./lib/motion-floor.mjs");
    for (const row of checkMotionFloor(scenes, meta)) {
      if (row.level === "fail") {
        console.error(`❌ Step 2: ${row.check} FAILED — ${row.detail}\n`);
        console.error(`   ${row.fix}\n`);
        process.exit(1);
      }
    }
  }

  // The same inventory gate as verify-video: re-rendering an old package must
  // not resurrect a videoFit claim its assets cannot support. Motion scores are
  // best-effort here too, so the hook row matches verify-video's judgement.
  {
    const contentDirAbs = resolve(__dirname, "content", contentDir);
    const { checkVideoFit } = await import("./lib/video-fit.mjs");
    const { collectMotionScores } = await import("./lib/motion-score.mjs");
    const { scores: motionScores } = collectMotionScores(scenes, contentDirAbs);
    const report = checkVideoFit({
      scenes,
      meta,
      contentDirAbs,
      motionScores,
    });
    for (const row of report.rows) {
      if (row.level === "fail") {
        console.error(`❌ Step 2: VideoFit ${row.check} FAILED — ${row.detail}`);
        if (row.fix) console.error(`   ${row.fix}`);
        process.exit(1);
      }
    }
    console.log(
      `✅ Step 2: Video-fit inventory passed (claim ${report.claimed ?? "legacy"}; measured ${report.actual})\n`,
    );
  }

  // ── Step 2.5: BGM (optional) ──
  const useBGM = args.includes("--bgm");
  const bgmFileOverride = getArg("bgm-file");
  let bgmPath = null;
  if (useBGM) {
    console.log("🎵 Step 2.5: Selecting background music...\n");
    bgmPath = selectBGM(meta.pipelineId, bgmFileOverride);
    if (bgmPath) {
      console.log(
        `  🎵 BGM: ${bgmPath.split("/").pop()} (instant start, ${Math.round(DEFAULT_BGM_VOLUME * 100)}% volume, looped)\n`,
      );
    } else {
      console.log("  ⚠️  No BGM file found — skipping\n");
    }
  } else {
    console.log("🎵 Step 2.5: BGM skipped (use --bgm to enable)\n");
  }

  // ── Step 3: Re-generate subtitles from the existing alignment ──
  const sceneDurations = sceneData.map((s) => ({ sceneId: s.sceneId, duration: s.duration }));
  const subtitles = regenerateSubtitles({ outputDir, sceneDurations, scenes });
  if (subtitles) {
    console.log(`📝 Step 3: ASS generated: ${subtitles.cues.length} cues\n`);

    // ── Gate 1: Canonical Text verification (before rendering) ──
    console.log("🔍 Gate 1: Canonical Text verification...");
    runCanonicalTextGate(subtitles.timingData, scenes, meta.keyEntities, {
      label: "Gate 1",
      renderOnly: true,
    });
    console.log();
  } else {
    console.log("📝 Step 3: Subtitles skipped (no subtitle-timing.json)\n");
  }

  // ── Step 3.5: Subtitle render boundary (#421) ──
  // render-only cannot realign — a missing/corrupt/stale timing must stop the
  // re-render instead of shipping a video with no burned-in subtitles.
  try {
    assertSubtitleTiming({ scenes, ttsResults: sceneData, outputDir });
    console.log("✅ Step 3.5: Subtitle timing ready (timing + cues present and fresh)\n");
  } catch (err) {
    console.error(`❌ Step 3.5: ${err.message}`);
    console.error(
      `   Fail-closed: re-run the full pipeline (node main.mjs --content ${contentDir}) ` +
        `to realign (#421).`,
    );
    process.exit(1);
  }

  // ── Step 4: Render ──
  console.log("🔧 Step 4: Rendering final video with Remotion...\n");
  const result = renderRemotion({
    scenes,
    audioPaths: sceneData.map((sd) => sd.audioPath),
    durations: sceneData.map((sd) => sd.duration),
    outputDir,
    pipelineId: meta.pipelineId,
    contentDir: resolve(__dirname, "content", contentDir),
    subtitlesPath: subtitles?.assPath ?? null,
    bgmPath,
    version,
    subject: meta.subject,
  });

  // ── Step 5: Verify ──
  const skipVerify = args.includes("--skip-verify");
  if (skipVerify || !subtitles) {
    console.log("🔍 Step 5: Subtitle verification skipped\n");
  } else {
    console.log("🔍 Step 5: Verifying rendered subtitles against the alignment data...\n");
    const report = verifySubtitles({
      videoPath: result.path,
      assPath: subtitles.assPath,
      timingData: subtitles.timingData,
      sceneDurations,
      outputDir,
      audioPaths: sceneData.map((sd) => sd.audioPath),
    });
    if (!report.summary.passed) {
      console.error("❌ Subtitle verification failed — refusing to ship a broken video.");
      process.exit(1);
    }
  }

  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log(`✅ Render complete!`);
  console.log(`   📁 Output: ${result.path}`);
  console.log(`   ⏱  Duration: ${result.duration}`);
  console.log(`   📐 Resolution: 1080×1920 (9:16)`);
  console.log(`   🎬 Scenes: ${sceneData.length}`);
  console.log(`   🔖 Version: ${version}`);
  console.log("");
}

main().catch((err) => {
  console.error("\n❌ Render failed:", err.message);
  process.exit(1);
});
