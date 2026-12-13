/**
 * Short Video Pipeline — Multi-Content Architecture
 *
 * Supports multiple content pipelines, each isolated in output/{pipelineId}/.
 * Content (scene data + visual templates) lives in content/{article}/.
 * Infrastructure (TTS, recording, assembly) is shared and content-agnostic.
 *
 * Usage:
 *   node scripts/short-video/main.mjs --content deepseek --bgm
 *   node scripts/short-video/main.mjs --content distillation/pt1 --bgm
 *   node scripts/short-video/main.mjs --content deepseek --bgm --bgm-file news-theme-yt.mp3
 *   node scripts/short-video/main.mjs --content deepseek --approve-auto   # approve the #355 chain rung
 *   node scripts/short-video/main.mjs --content deepseek --tts-plan       # print TTS cache & cost plan, exit (#953)
 *   node scripts/short-video/main.mjs --content deepseek --skip-post-verify # debug only: skip Step 6 + Feishu delivery
 *   node scripts/short-video/main.mjs              # lists available content
 *
 * Output:
 *   scripts/short-video/output/{pipelineId}/final.mp4
 */

import { writeFileSync, mkdirSync, readdirSync, existsSync, readFileSync } from "fs";
import { join, dirname, resolve, relative } from "path";
import { fileURLToPath } from "url";
import { execFileSync } from "child_process";
import { FFMPEG_BIN, binaryUsable } from "./lib/ffmpeg-bins.mjs";
import { generateTTS } from "./lib/generate-tts.mjs";
import { materializeRunAudio } from "./lib/tts-run-materialize.mjs";
import { renderRemotion, rawOutputPathFor } from "./lib/render-remotion.mjs";
import { assertRemotionRenderer } from "./lib/renderer-guard.mjs";
import {
  checkFinalMedia,
  formatFinalMediaFailures,
  reportFinalMediaWarnings,
} from "./lib/final-media-gate.mjs";
import { readReport, reportPath } from "./lib/b-roll/report.mjs";
import { assertSubtitleTiming, regenerateSubtitles } from "./lib/subtitles/generate.mjs";
import { assertDualTrackRestorable } from "./lib/subtitles/dual-track.mjs";
import { runCanonicalTextGateWithRepair } from "./lib/verify-canonical-text.mjs";
import { verifySubtitles } from "./lib/verify-subtitles.mjs";
import { verifyWithRetry, applyDriftCorrection } from "./lib/verify-retry.mjs";
import { buildCues } from "./lib/subtitles/cues.mjs";
import { renderAss } from "./lib/subtitles/ass.mjs";
import { finalizeRenderedVideo, DEFAULT_BGM_VOLUME } from "./lib/post-process.mjs";
import { selectBGM } from "./lib/bgm.mjs";
import { createProfiler } from "./lib/pipeline-profile.mjs";
import { createRun, markRun, RUN_STATUS } from "./lib/run-history.mjs";
import { createSessionId, openTtsLedger } from "./lib/tts/ledger.mjs";
import { runMediaTrack } from "./lib/media-track.mjs";
import {
  DEFAULT_AUTO_SCENE_BUDGET,
  DEFAULT_AUTO_VIDEO_BUDGET,
  parseBudgetArg,
  resolveApproveAuto,
} from "./lib/media-strategies.mjs";
import { closeAsrAnalyzer } from "./lib/asr-analyzer.mjs";
import {
  assertAvatarScene,
  assertAvatarVoiceovers,
  isAvatarDeclared,
} from "./lib/avatar-guard.mjs";
import { loadEnv } from "./lib/load-env.mjs";
import { probeFocusRuntime } from "./lib/visual-analyzer.mjs";
import { warnStaleCacheEntries } from "./lib/vlm-cache.mjs";

loadEnv(); // #287 — entry owns env loading; library modules never self-load

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// ─── CLI args ───
const args = process.argv.slice(2);
function getArg(name) {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : null;
}

function getBudgetArg(name, fallback) {
  try {
    return parseBudgetArg(args, name, fallback);
  } catch (error) {
    console.error(`❌ ${error.message}`);
    process.exit(1);
  }
}

async function main() {
  // ── Load content pipeline ──
  const contentDir = getArg("content");
  if (!contentDir) {
    const available = readdirSync(join(__dirname, "content"), { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name);
    console.error("❌ --content flag is required. Available content:");
    available.forEach((d) => console.error(`   - ${d}`));
    process.exit(1);
  }
  const contentPath = `./content/${contentDir}`;

  let meta, scenes;
  try {
    const metaMod = await import(`${contentPath}/meta.mjs`);
    meta = metaMod.meta;
    const dataMod = await import(`${contentPath}/scene-data.mjs`);
    scenes = dataMod.scenes;
  } catch (e) {
    console.error(`❌ Failed to load content pipeline: ${contentPath}`);
    console.error(`   ${e.message}`);
    console.error(`   Ensure content/${contentDir}/ has meta.mjs + scene-data.mjs`);
    process.exit(1);
  }

  if (!scenes || !Array.isArray(scenes) || scenes.length === 0) {
    console.error(`❌ No valid scenes array in content/${contentDir}/scene-data.mjs`);
    process.exit(1);
  }

  // ── --tts-plan: zero side-effect spend preview (#953) ──
  // Planning is local (no GPU, no writes; engine selection runs local CLI
  // version probes), so it runs BEFORE the CDP/ASR/ASS preflights, the
  // profiler and the output-directory creation: the flag must answer "what
  // will this edit cost?" without requiring the environment a real run needs.
  // Normalization mirrors Steps 0.5/0.6 on a clone — cache keys are computed
  // from the normalized spoken text.
  if (args.includes("--tts-plan")) {
    try {
      const { previewTtsPlan } = await import("./lib/tts/preview.mjs");
      const { formatTtsPlan } = await import("./lib/tts/plan-report.mjs");
      const audioDir = join(__dirname, "output", meta.pipelineId, "audio");
      const { report } = await previewTtsPlan({ scenes, meta, audioDir });
      console.log(formatTtsPlan(report));
      console.log("\n   (preview only — nothing was generated or written)\n");
      process.exit(0);
    } catch (e) {
      console.error(`❌ --tts-plan failed: ${e.message}`);
      process.exit(1);
    }
  }

  // ── Audio policy: `--bgm` is a declaration, not a silent opt-in ──
  {
    const { renderAudioPolicyViolation } = await import("./lib/audio-policy.mjs");
    const violation = renderAudioPolicyViolation({
      meta,
      useBgm: process.argv.includes("--bgm"),
    });
    if (violation) {
      console.error(`❌ Audio policy: ${violation}\n`);
      process.exit(1);
    }
  }

  // ── Run allocation (#1432 S2) ──
  // Every artifact this process produces lands under
  // output/<slug>/runs/<runId>/, and the manifest entry is appended BEFORE
  // the first preflight: a run that dies at a gate must be recorded as failed,
  // not disappear (D3 — a failed run never moves latest).
  const run = createRun({ root: __dirname, slug: meta.pipelineId, contentDir });
  const outputDir = run.dir;
  console.log(`🆔 Run ${run.runId} → ${relative(__dirname, outputDir)}`);
  // #1566: the run-level TTS lane ledger sits beside the pack's runs, not in
  // the run dir — a failed attempt must stay queryable after the run closes.
  const ttsSessionId = createSessionId({ provider: "tts" });
  const ttsLedger = openTtsLedger({
    dir: join(__dirname, "output", meta.pipelineId),
    onError: (error) => console.warn(`⚠️  TTS ledger write failed: ${error.message}`),
  });
  process.on("exit", (code) => {
    if (code === 0) return;
    try {
      markRun({
        root: __dirname,
        slug: meta.pipelineId,
        runId: run.runId,
        status: RUN_STATUS.FAILED,
        meta: { exitCode: code },
      });
    } catch {
      // Never mask the failure that triggered the exit.
    }
    ttsLedger.runFail({
      runId: run.runId,
      sessionId: ttsSessionId,
      pipelineId: meta.pipelineId,
      contentDir,
      error: `process exited with code ${code}`,
    });
  });

  // ── Version number (timestamp-based, for output file naming) ──
  const version = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);

  // ── Step profiler (#225) — wall-clock per step; written on process exit
  // (happy path and failure paths alike) into the run directory
  const profiler = createProfiler({
    outputDir,
    version,
  });
  const prof = {
    mark: profiler.mark,
    end: profiler.end,
    wrap: profiler.wrap,
    runParallel: profiler.runParallel,
  };

  // ── Renderer guard ──
  // The HTML/Playwright path was retired (decision 59): Remotion is the only
  // renderer. Fail fast before any real work on attempts to opt back in.
  // #321: guarded BEFORE the CDP preflight — refusing a retired flag must not
  // require the CDP proxy to be reachable (offline test runs, CI runners).
  try {
    assertRemotionRenderer({ argv: args, meta });
  } catch (e) {
    console.error(`❌ ${e.message}`);
    process.exit(1);
  }

  // ── Step 0.2: CDP preflight (hard gate — fail fast, never degrade) ──
  // Without the CDP proxy the CDP-backed media sources cannot search and the
  // video ships without background media (2026-09-08/09 incidents). Check is
  // the FIRST thing the pipeline does; on failure the process exits here so
  // no time is wasted on a run that would produce a degraded video anyway.
  prof.mark("step-0.2-cdp-gate");
  {
    const { ensureCdpOrExit } = await import("./lib/cdp-preflight.mjs");
    await ensureCdpOrExit();
  }
  prof.end("step-0.2-cdp-gate");

  // ── Step 0.3: ASR preflight (hard gate — fail before the TTS spend) ──
  // The quality gate word-verifies every take with whisper.cpp ASR and fails
  // closed as INFRA when the model is missing (#415 ①) — but only AFTER the
  // remote-GPU TTS batch. Checking at pipeline start turns "burned a batch,
  // then INFRA" into "refused to start, with the fix hint" (#418).
  prof.mark("step-0.3-asr-gate");
  {
    const { ensureAsrOrExit } = await import("./lib/asr-preflight.mjs");
    ensureAsrOrExit();
  }
  prof.end("step-0.3-asr-gate");

  // ── Step 0.4: ASS burn preflight (hard gate — fail before the render spend) ──
  // Voiced runs burn subtitles with the `ass` filter at the very end of the
  // pipeline, using ffmpeg-full (PATH ffmpeg has no libass). On 2026-10-04 the
  // run burned TTS + a full Remotion render before dying at that burn (#394).
  // Visual-only runs have nothing to burn → N/A.
  prof.mark("step-0.4-ass-gate");
  {
    const { ensureAssBurnOrExit } = await import("./lib/ffmpeg-preflight.mjs");
    ensureAssBurnOrExit({ scenes });
  }
  prof.end("step-0.4-ass-gate");

  // ── Step 0.5: Currency normalization (CNY/HKD → USD dual-annotation) ──
  // Auto-inserts $X (original) format before TTS runs, enforcing the currency
  // rule by code. Non-blocking: if it fails, scenes pass through unchanged.
  prof.mark("step-0.5-currency");
  try {
    const { normalizeSceneDataWithLiveRates } = await import("./lib/normalize-currency.mjs");
    const { readFreshRateReport } = await import("./lib/exchange-rates.mjs");
    const ratesFile = join(outputDir, "currency-rates.json");
    // #1528: reuse the recent report instead of always fetching. `tts-only
    // --run` prewarms audio with these rates; a live quote that moved would
    // change the rate-annotated text, fail the cache key and throw away that
    // prewarm. Reusing also means we must NOT rewrite the file here — a
    // rewritten fetchedAt would make stale rates look fresh forever.
    const cached = readFreshRateReport(ratesFile);
    await normalizeSceneDataWithLiveRates(scenes, meta, {
      rates: cached?.rates,
      rateSource: cached ? `run-artifact:${cached.source}` : undefined,
      ratesFile: cached ? null : ratesFile,
    });
    console.log("💱 Step 0.5: Currency normalization complete (CNY/HKD → USD dual-annotation)\n");
  } catch (e) {
    console.warn(`⚠️  Currency normalization skipped: ${e.message}\n`);
  }
  prof.end("step-0.5-currency");

  // ── Step 0.6: TTS text normalization (version numbers, decimals, dates) ──
  // Rewrites voiceover-only fields so TTS reads "V four point one" instead of
  // "v four [pause] one". On-screen texts are left untouched.
  prof.mark("step-0.6-tts-normalize");
  try {
    const { normalizeTtsText } = await import("./lib/normalize-tts-text.mjs");
    normalizeTtsText(scenes, meta);
    console.log("🔤 Step 0.6: TTS text normalization complete (versions/decimals/dates)\n");
  } catch (e) {
    console.warn(`⚠️  TTS text normalization skipped: ${e.message}\n`);
  }
  prof.end("step-0.6-tts-normalize");

  console.log(`🎬 Short Video Pipeline`);
  console.log(`   Content: ${meta.title || contentDir}`);
  console.log(`   Pipeline ID: ${meta.pipelineId}`);
  console.log(`   Version: ${version}`);
  console.log(`   Renderer: Remotion (React → frame-by-frame)`);
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);

  // ── #992: report reclaimable VLM cache entries at run start ──
  // A prompt-version bump makes every older entry unreachable; reclaiming is
  // an explicit command because a concurrent run may still be writing.
  warnStaleCacheEntries(join(__dirname, "content", contentDir, ".vlm-cache"));

  // ── Avatar instrumentation (#214 ticket 02, presence pass) ──
  // Presence + readability ONLY, to abort before TTS spend when the clip is
  // gone or unreadable. Generation is a separate CLI (lands with #214 T3) and is
  // never triggered from main.mjs, so a declaration still awaiting generation is
  // reported below and left for the render's fail-closed staging — the
  // TTS → digital-human → render workflow needs that window. The duration
  // invariant (#272: a clip must cover its scene's voiceover) cannot be judged
  // here because no voiceover exists yet; it is enforced after Step 1 and again
  // at render staging. lib/avatar-guard.mjs is the single implementation.
  const avatarScenes = scenes.filter(isAvatarDeclared);
  const avatarContentDir = resolve(__dirname, "content", contentDir);
  if (avatarScenes.length > 0) {
    for (const scene of avatarScenes) {
      if (!scene.avatar.videoPath) continue; // pending generation: enforced at staging
      try {
        assertAvatarScene({ scene, contentDir: avatarContentDir });
      } catch (err) {
        console.error(`❌ ${err.message}`);
        console.error(`   Fail-closed: the render will not silently drop the digital human.`);
        process.exit(1);
      }
    }
    const pending = avatarScenes.filter((s) => !s.avatar.videoPath).length;
    console.log(
      `🧑‍💼 Avatar declared on ${avatarScenes.length} scene(s)` +
        (pending ? ` (${pending} pending generation — render will fail-closed)` : ""),
    );
    console.log("");
  }

  // ── Pre-Render Verification (validates scene-data against SKILL.md rules) ──
  const skipPreflight = process.argv.includes("--skip-preflight");
  if (!skipPreflight) {
    console.log("🔍 Step 0: Pre-Render Verification...\n");
    prof.mark("step-0-preflight");
    try {
      // argv, never a shell string (#319 deferred class sweep): the content id
      // is data.
      execFileSync(
        process.execPath,
        [join(__dirname, "verify-video.mjs"), "--pre", "--content", contentDir],
        { stdio: "inherit" },
      );
    } catch {
      console.error(
        "\n❌ Pre-Render Verification FAILED — fix the issues above before running the pipeline.",
      );
      console.error("   (Use --skip-preflight to bypass, not recommended)");
      process.exit(1);
    }
    prof.end("step-0-preflight");
    console.log();
  }

  // ── Prerequisite checks ──
  const hasFfmpeg = binaryUsable(FFMPEG_BIN);
  if (!hasFfmpeg) {
    console.error(
      `❌ FFmpeg is required but not found at ${FFMPEG_BIN}. Install with: brew install ffmpeg`,
    );
    process.exit(1);
  }

  // ── Focus detector dependency check (optional, warning only) ──
  // detectFocus() gracefully degrades if the runtime is incomplete, so this is
  // a warning, not a hard failure. The probe is the same one the focus tests
  // use and it targets the interpreter the subprocess spawns (#396) — probing a
  // second venv is how "tests green / production degraded" stayed invisible.
  const focusScript = join(__dirname, "lib", "focus_detector.py");
  if (existsSync(focusScript)) {
    const focusRuntime = probeFocusRuntime();
    if (!focusRuntime.ok) {
      console.warn(
        `⚠️  Focus detector unavailable on ${focusRuntime.pythonBin} — focus detection will be skipped (degraded mode).`,
      );
      if (focusRuntime.detail) console.warn(`   ${focusRuntime.detail.split("\n")[0]}`);
      console.warn("   Install: pip install -r scripts/short-video/lib/requirements-focus.txt");
    }
  }

  // ── B-roll module (optional) ──
  // Loaded once so both the Step 1.5 sourcing filter and the Step 1.5d stage
  // share it. A load failure only disables B-roll; the pipeline keeps running.
  let broll = null;
  try {
    broll = await import("./lib/b-roll/orchestrator.mjs");
  } catch (e) {
    console.warn(`⚠️  B-roll stage unavailable: ${e.message}\n`);
  }

  // ── Output directories ──
  // This run's audio lives in the run dir; generation still writes into the
  // shared content-addressed cache at output/<slug>/audio (#198) so re-runs
  // and gate repairs hit approved takes instead of paying for a fresh batch.
  // The takes used by this run are materialized into the run dir below.
  const ttsCacheDir = join(__dirname, "output", meta.pipelineId, "audio");
  const audioDir = join(outputDir, "audio");
  mkdirSync(ttsCacheDir, { recursive: true });
  mkdirSync(audioDir, { recursive: true });

  // ── Voice ∥ Media tracks (#225 optimization 1) ──
  // The media track (sourcing 1.5 → patch 1.5c → upscale 1.5b → B-roll 1.5d,
  // now in lib/media-track.mjs) only touches scene media fields; the voice
  // track (TTS, Step 1) only reads scene text. No shared mutable state, so
  // both run concurrently. The media gate (1.6) runs after the join: it
  // needs the final media state the media track produces.
  console.log("⚡ Tracks: [media: sourcing→patch→upscale→broll] ∥ [voice: TTS]\n");
  console.log("📝 Step 1: Generating TTS voiceover (parallel with media track)...\n");
  let ttsResults;
  // allSettled semantics, not all: on a voice-track failure the media track
  // still runs to its natural end. runParallel closes each profile span at
  // that branch's own settle — not at the join, which would make the faster
  // track report the slower track's duration (#623).
  const [mediaDone, ttsDone] = await prof.runParallel([
    {
      name: "media-track",
      fn: () =>
        runMediaTrack({
          scenes,
          contentDir,
          baseDir: __dirname,
          broll,
          prof,
          // #355: the chain's implicit generation rung is bounded by the
          // per-content budgets. #1296: it is ON by default — a run that
          // forgot a flag used to ship text-only video. `--no-auto-generate`
          // is the explicit opt-out; the plan is still printed before any GPU
          // starts (lib/media-track.mjs Stage 1.5d).
          mediaChain: {
            approveAuto: resolveApproveAuto(args),
            autoBudget: getBudgetArg("auto-budget", DEFAULT_AUTO_SCENE_BUDGET),
            videoBudget: getBudgetArg("video-budget", DEFAULT_AUTO_VIDEO_BUDGET),
          },
        }),
      meta: { track: "media" },
    },
    {
      name: "step-1-tts",
      // #689: the gate may only near-miss-rescue names the author declared.
      // #1514: the profiler rides along so the span carries its own substeps
      // (plan / engine / post-process / verify / align / write) in profile-*.json.
      fn: () =>
        generateTTS(scenes, ttsCacheDir, {
          qualityGateOptions: { keyEntities: meta.keyEntities },
          prof,
          // #1566: identity + ledger; the registry writes the run's lane facts.
          ledger: ttsLedger,
          runId: run.runId,
          sessionId: ttsSessionId,
          pipelineId: meta.pipelineId,
          contentDir,
        }),
      meta: { track: "voice" },
    },
  ]);
  if (mediaDone.status === "rejected") {
    // The track's own contract is never-reject (every stage has its own
    // try/catch); reaching here means an unexpected bug — surface it but
    // keep a TTS failure authoritative for the abort below.
    console.warn(`⚠️  Media track crashed unexpectedly: ${mediaDone.reason?.message}\n`);
  }
  if (ttsDone.status === "rejected") throw ttsDone.reason;
  ttsResults = ttsDone.value;

  // ── Materialize this run's audio into the run directory (#1432 S2, #1531) ──
  // The TTS cache is shared across runs; the run directory must be
  // self-contained so a re-render reads this run's bytes even after the cache
  // changes. #1432 moved the takes only; the sidecars and the alignment pair
  // are the same contract and move with them (#1531 — a cache-hit run used to
  // reach Step 4.5 with no subtitle-timing.json and fail closed).
  materializeRunAudio({
    results: ttsResults,
    cacheDir: ttsCacheDir,
    audioDir,
    log: (line) => console.log(line),
  });

  // ── Step 1.6: Final media gate ──
  // Runs after the join: sourcing (1.5), patch application (1.5c), upscale
  // (1.5b) and B-roll generation (1.5d) have all had their turn.
  // Preflight cannot do this: it runs before Step 1.5 and would block sourcing.
  {
    const contentDirAbs = resolve(__dirname, "content", contentDir);
    prof.mark("step-1.6-media-gate", { track: "media" });
    const gate = checkFinalMedia({ scenes, contentDir: contentDirAbs });
    reportFinalMediaWarnings(gate);
    if (!gate.pass) {
      // #986: Step 1.6 is the hard gate. Name each scene's generation rung and
      // how it ended, then hand the operator the recovery paths — the
      // "non-won never blocks" line belongs to verify-video, not to this gate.
      const brollReport = readReport(reportPath(join(__dirname, "output", contentDir)));
      console.error("❌ Step 1.6: Final media check FAILED\n");
      console.error(`   ${formatFinalMediaFailures(gate, { scenes, brollReport, contentDir })}\n`);
      console.error("   Missing media would render an empty band or a CSS-only hook frame.");
      console.error(
        "   Supply the media (bind scene.media), or set media:null for a deliberate CSS-only hook.",
      );
      process.exit(1);
    }
    prof.end("step-1.6-media-gate");
    console.log("✅ Step 1.6: Final media check passed (all scenes have the media they need)\n");

    // #1296: the density floor gets its teeth here, not at preflight. Sourcing
    // (1.5), patching (1.5c) and generation (1.5d) have all had their turn, so
    // a pack that still carries no imagery is a decision — and a text-only
    // video is exactly what shipped on 2026-11-13 (17 of 37 packs are empty).
    const { checkMediaDensity } = await import("./lib/scene-rules.mjs");
    const [density] = checkMediaDensity(scenes, { meta });
    if (density.level === "fail") {
      console.error(`❌ Step 1.6: ${density.check} FAILED — ${density.detail}\n`);
      console.error(`   ${density.fix}\n`);
      process.exit(1);
    }

    // #1746: culture / entertainment packs need a clip montage, not minimum
    // media coverage. Preflight judges the declared contract; Step 1.6 is the
    // last chance after sourcing and generation have bound the real scenes.
    const { checkVisualDensity } = await import("./lib/visual-density.mjs");
    const visualDensity = checkVisualDensity(scenes, meta);
    for (const row of visualDensity) {
      if (row.level === "fail") {
        console.error(`❌ Step 1.6: ${row.check} FAILED — ${row.detail}\n`);
        console.error(`   ${row.fix}\n`);
        process.exit(1);
      }
    }

    // News/policy packs may not ship still-only just because a still was
    // already bound. Preflight only warns (sourcing has not run yet); here,
    // after sourcing and generation, the pack must have motion or a recorded
    // search + accepted gap.
    const { checkMotionFloor } = await import("./lib/motion-floor.mjs");
    for (const row of checkMotionFloor(scenes, meta)) {
      if (row.level === "fail") {
        console.error(`❌ Step 1.6: ${row.check} FAILED — ${row.detail}\n`);
        console.error(`   ${row.fix}\n`);
        process.exit(1);
      }
    }

    // #1305: persist the resolved scenes. `verify-video` imports
    // `scene-data.mjs`, the AUTHORED state, where every `media` is null —
    // sourcing (1.5), patching (1.5c) and generation (1.5d) all bind media in
    // memory. So the post-render checks judged a pack that never existed and
    // reported `Empty field` on scenes whose picture was on screen. Writing
    // the resolved array gives the verifier the same input the renderer used.
    // `verify-video --pre` still reads the authored state: no run has resolved
    // anything at that point, and a stale file must not stand in for it.
    // Every other writer keys on `meta.pipelineId` (see outputDir above);
    // verify-video resolves OUTPUT_DIR the same way.
    const resolvedScenesPath = join(outputDir, "scenes.resolved.json");
    mkdirSync(dirname(resolvedScenesPath), { recursive: true });
    writeFileSync(
      resolvedScenesPath,
      JSON.stringify(
        {
          schemaVersion: 1,
          slug: contentDir,
          version,
          resolvedAt: new Date().toISOString(),
          scenes,
        },
        null,
        2,
      ) + "\n",
      "utf8",
    );
    console.log(`   📄 Resolved scenes → ${relative(__dirname, resolvedScenesPath)}\n`);
  }

  // ── Step 2: Validate every scene received a TTS result ──
  for (const scene of scenes) {
    const tts = ttsResults.find((t) => t.sceneId === scene.id);
    if (!tts) throw new Error(`No TTS result for scene ${scene.id}`);
  }
  const totalDuration = ttsResults.reduce((s, t) => s + t.duration, 0);
  const ttsCached = ttsResults.filter((r) => r.cached).length;
  console.log(
    `\n  Total voiceover: ${totalDuration.toFixed(1)}s` +
      (ttsCached ? ` (${ttsCached}/${scenes.length} from cache)` : "") +
      "\n",
  );

  // ── Step 2.5: Avatar clip ↔ voiceover consistency (#272) ──
  // Regenerating TTS does NOT invalidate a scene's avatar clip (avatar.videoPath
  // carries no link to the audio that produced it), so a clip generated for an
  // older take keeps declaring itself valid. The pilot shipped a 5.00s clip
  // against a 7.24s voiceover and every existing check passed — they only asked
  // whether the file existed. This is the first point where the CURRENT
  // voiceover duration is known; render staging enforces the same contract again
  // so render-only / rerender / realign runs cannot skip it.
  {
    const declaredClips = scenes.filter((s) => isAvatarDeclared(s) && s.avatar.videoPath);
    if (declaredClips.length > 0) {
      const voiceoverSecById = new Map(ttsResults.map((t) => [t.sceneId, t.duration]));
      try {
        assertAvatarVoiceovers({
          scenes: declaredClips,
          voiceoverSecById,
          contentDir: avatarContentDir,
        });
      } catch (err) {
        console.error(`❌ Step 2.5: ${err.message}`);
        console.error(
          `   Fail-closed: a clip shorter than its voiceover renders stale lip-sync, so this run stops here (#272).`,
        );
        process.exit(1);
      }
      console.log(
        `✅ Step 2.5: ${declaredClips.length} avatar clip(s) cover their scene's voiceover\n`,
      );
    }
  }

  // ── Step 3: Select background music (optional, --bgm flag) ──
  const useBGM = process.argv.includes("--bgm");
  const bgmFileOverride = getArg("bgm-file");
  let bgmPath = null;
  if (useBGM) {
    console.log("🎵 Step 3: Selecting background music...\n");
    prof.mark("step-3-bgm");
    bgmPath = selectBGM(meta.pipelineId, bgmFileOverride);
    prof.end("step-3-bgm");
    if (bgmPath) {
      console.log(`  🎵 BGM: ${bgmPath.split("/").pop()}`);
      console.log(
        `     (instant start, ${Math.round(DEFAULT_BGM_VOLUME * 100)}% volume, auto-looped)\n`,
      );
    } else {
      console.log("  ⚠️  No BGM file found — skipping\n");
    }
  } else {
    console.log("🎵 Step 3: BGM skipped (use --bgm to enable)\n");
  }

  // ── Step 4: Generate ASS subtitles from word-level timing ──
  prof.mark("step-4-subtitles");
  const sceneDurations = ttsResults.map((r) => ({ sceneId: r.sceneId, duration: r.duration }));
  const subtitles = regenerateSubtitles({ outputDir, sceneDurations, scenes });
  if (subtitles) {
    console.log(`  📝 ASS generated: ${subtitles.cues.length} cues`);

    // ── Gate 1: Canonical Text verification (before rendering) ──
    console.log("  🔍 Gate 1: Canonical Text verification...");
    const audioDir = join(outputDir, "audio");
    prof.mark("step-4-gate1-canonical");
    const gateResult = await runCanonicalTextGateWithRepair(
      subtitles.timingData,
      scenes,
      meta.keyEntities,
      {
        label: "Gate 1",
        realignFn: async () => {
          const { runForcedAlignment } = await import("./lib/tts/post-process.mjs");
          // #827: the repair realigns and re-cuts, so its verified read-back
          // needs the same declared-entity dictionary the gate got.
          await runForcedAlignment(scenes, ttsResults, audioDir, {
            force: true,
            keyEntities: meta.keyEntities,
          });
        },
        reloadTimingFn: () => {
          const timingPath = join(audioDir, "subtitle-timing.json");
          return JSON.parse(readFileSync(timingPath, "utf8"));
        },
      },
    );
    // Update subtitles.timingData with repaired timing (if repair occurred).
    // The ASS above was rendered from the PRE-repair timing, so it must be
    // rebuilt too: otherwise the repair fixes the timing while the stale ASS
    // still burns the spoken form into the render ("GPT-5.6" shipped as
    // "GPT-five"), and only Step 6's post-render check catches it — after a
    // full render.
    if (gateResult.timingData) {
      subtitles.timingData = gateResult.timingData;
      const rebuilt = regenerateSubtitles({ outputDir, sceneDurations, scenes });
      if (rebuilt) {
        subtitles.assPath = rebuilt.assPath;
        subtitles.cues = rebuilt.cues;
      }
    }
    prof.end("step-4-gate1-canonical");
    console.log();
  }
  prof.end("step-4-subtitles");

  // ── Step 4.5: Subtitle render boundary (#421) ──
  // Step 4 above can legitimately end with `subtitles === null` when TTS was
  // a full cache hit and timing never existed; Gate 1 above already spent its
  // one repair attempt. From here on, a voiced run without valid timing/cues
  // must stop instead of rendering a video with no burned-in subtitles.
  try {
    assertSubtitleTiming({ scenes, ttsResults, outputDir });
    console.log("✅ Step 4.5: Subtitle timing ready (timing + cues present and fresh)\n");
  } catch (err) {
    console.error(`❌ Step 4.5: ${err.message}`);
    console.error(
      "   Fail-closed: a voiced video without burned-in subtitles is not shippable (#421).",
    );
    // #1531: name both ends of the handoff. A run that cannot show its own
    // timing is a pipeline bug, not something to hand-patch per video.
    console.error("   Run is not self-contained: TTS stage did not hand off subtitle timing.");
    console.error(`   producer: ${ttsCacheDir}/subtitle-timing.json`);
    console.error(`   consumer: ${join(audioDir, "subtitle-timing.json")}`);
    process.exit(1);
  }

  // ── Step 5: Render final video ──
  console.log("🔧 Step 5: Rendering final video with Remotion...\n");
  prof.mark("step-5-render");
  const result = renderRemotion({
    scenes,
    audioPaths: ttsResults.map((t) => t.audioPath),
    durations: ttsResults.map((t) => t.duration),
    outputDir,
    pipelineId: meta.pipelineId,
    contentDir: resolve(__dirname, "content", contentDir),
    subtitlesPath: subtitles?.assPath ?? null,
    bgmPath,
    version,
    subject: meta.subject,
  });
  prof.end("step-5-render");

  // ── Step 6: Verify subtitles with auto-retry (optional, --skip-verify to skip) ──
  const skipVerify = process.argv.includes("--skip-verify");
  const maxRetries = parseInt(getArg("max-retries") ?? "2", 10);
  if (skipVerify) {
    console.log("🔍 Step 6: Subtitle verification skipped (--skip-verify)\n");
  } else if (!subtitles) {
    console.log("🔍 Step 6: Subtitle verification skipped (no subtitles generated)\n");
  } else {
    prof.mark("step-6-verify", { maxRetries });
    console.log(
      "🔍 Step 6: Verifying rendered subtitles with auto-retry (max-retries=" +
        maxRetries +
        ")...\n",
    );

    // Repair dispatch: maps failure categories to repair actions.
    // The loop passes the artifact it will re-verify (#870), so repairs work on
    // the current path instead of the constants captured at render time.
    const repairFn = (category, report, { videoPath: repairVideoPath, assPath: repairAssPath }) => {
      const findBaseAndBurn = () => {
        // Incremental renders have no single raw: their frames live in the
        // segments recorded on the manifest. Re-finalize those with the
        // corrected ASS, exactly as the render door did.
        if (result.mode !== "full" && result.segments?.length) {
          const usable = result.segments.every((segment) => existsSync(segment.path));
          if (usable) {
            finalizeRenderedVideo({
              videoPath: null,
              segments: result.segments,
              assPath: repairAssPath,
              bgmPath,
              outputPath: repairVideoPath,
              realign: {
                outputDir,
                sceneDurations,
                audioPaths: ttsResults.map((t) => t.audioPath),
              },
            });
            return { success: true, videoPath: repairVideoPath, assPath: repairAssPath };
          }
        }
        // The full-render path keeps the RAW render output as the repair base.
        // Rebuild the shipped file from it with the corrected ASS — the full
        // single-pass chain (subs + BGM + loudnorm + #176 head trim), not a
        // bare re-burn, so the repaired artifact matches the shipped recipe.
        const rawPath = rawOutputPathFor(repairVideoPath);
        if (!existsSync(rawPath)) return null;
        finalizeRenderedVideo({
          videoPath: rawPath,
          assPath: repairAssPath,
          bgmPath,
          outputPath: repairVideoPath,
          realign: {
            outputDir,
            sceneDurations,
            audioPaths: ttsResults.map((t) => t.audioPath),
          },
        });
        return { success: true, videoPath: repairVideoPath, assPath: repairAssPath };
      };

      if (category === "audio-sync-drift") {
        // Extract per-scene drift from report and compensate subtitle cues
        const driftMap = {};
        for (const s of report.audioSync?.scenes ?? []) {
          if (!s.ok) driftMap[s.sceneId] = s.drift;
        }
        const cues = applyDriftCorrection(
          buildCues(subtitles.timingData, sceneDurations),
          driftMap,
        );
        // Both Step 6 repair paths rewrite the .ass directly; the invariant has
        // to run here too or the guard is only as wide as generateSubtitles.
        assertDualTrackRestorable({ scenes, timingData: subtitles.timingData });
        writeFileSync(repairAssPath, renderAss(cues), "utf8");
        return findBaseAndBurn() ?? { success: false };
      }

      if (category === "cue-gaps") {
        const cues = buildCues(subtitles.timingData, sceneDurations);
        assertDualTrackRestorable({ scenes, timingData: subtitles.timingData });
        writeFileSync(repairAssPath, renderAss(cues), "utf8");
        return findBaseAndBurn() ?? { success: false };
      }

      // `subtitle-alignment` has no repair here on purpose: it is classified
      // non-retryable in verify-retry.mjs (#818) because the check compares the
      // .ass against the timing it was generated from, so re-running alignment
      // cannot change the verdict. The loop stops before this dispatch.
      return { success: false };
    };

    const { report: finalReport, videoPath: verifiedVideoPath } = await verifyWithRetry({
      verifyFn: ({ videoPath, assPath }) =>
        verifySubtitles({
          videoPath,
          assPath,
          timingData: subtitles.timingData,
          sceneDurations,
          outputDir,
          audioPaths: ttsResults.map((t) => t.audioPath),
        }),
      repairFn,
      maxRetries,
      videoPath: result.path,
      assPath: subtitles.assPath,
    });

    if (!finalReport.summary.passed) {
      console.error(
        "❌ Subtitle verification failed after " +
          maxRetries +
          " retries — refusing to ship a broken video.",
      );
      process.exit(1);
    }

    // Adopt the accepted video path: the completion banner reads result.path.
    result.path = verifiedVideoPath;
    prof.end("step-6-verify");
  }

  // ── Step 6: Mandatory post-render gate + Feishu delivery ──
  // `main.mjs` used to stop after its own subtitle check, leaving the platform
  // package + Feishu seam to a separate `verify-video.mjs` call. A render could
  // therefore look complete while never reaching Feishu. Run the full gate here
  // by default so the completion banner means verified, packaged, and (when
  // FEISHU_DELIVERY=auto) delivered — not merely rendered.
  const skipPostVerify = skipVerify || process.argv.includes("--skip-post-verify");
  if (skipPostVerify) {
    console.warn(
      `⚠️  Step 6 skipped (${skipVerify ? "--skip-verify" : "--skip-post-verify"}): platform packages and Feishu delivery are not produced.`,
    );
  } else {
    console.log("\n🔍 Step 6: Post-render verification + Feishu delivery...\n");
    prof.mark("step-6-post-verify");
    try {
      execFileSync(
        process.execPath,
        [
          join(__dirname, "verify-video.mjs"),
          "--tiktok",
          "--content",
          contentDir,
          "--run",
          run.runId,
        ],
        { stdio: "inherit" },
      );
    } catch {
      try {
        markRun({
          root: __dirname,
          slug: meta.pipelineId,
          runId: run.runId,
          status: RUN_STATUS.FAILED,
          meta: { failure: "post-render verification failed" },
        });
      } catch {
        // Never mask the verification failure.
      }
      console.error("\n❌ Step 6 post-render verification FAILED — this run is not shipped.");
      process.exit(1);
    }
    prof.end("step-6-post-verify");
  }

  // ── Run bookkeeping (#1432 S2) — only a shipped artifact set moves latest.
  markRun({
    root: __dirname,
    slug: meta.pipelineId,
    runId: run.runId,
    status: RUN_STATUS.RENDERED,
    artifacts: {
      video: relative(outputDir, result.path),
      subtitles: subtitles ? relative(outputDir, subtitles.assPath) : null,
      scenes: "scenes.resolved.json",
      profile: `profile-${version}.json`,
      audioDir: "audio",
      ...(skipPostVerify ? {} : { publish: "publish" }),
    },
    // #1566: pointer from the run to the TTS lane record.
    meta: { ttsSessionId, postVerify: skipPostVerify ? "skipped" : "passed" },
  });

  profiler.summary();
  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log(`✅ Pipeline complete!`);
  console.log(`   🆔 Run: ${run.runId}`);
  console.log(`   📁 Output: ${result.path}`);
  console.log(`   ⏱  Duration: ${result.duration}`);
  console.log(`   📐 Resolution: 1080×1920 (9:16)`);
  console.log(`   🎬 Scenes: ${scenes.length}`);
  console.log(`   🏷  Pipeline: ${meta.pipelineId}`);
  console.log(`   🔖 Version: ${version}`);
  console.log("");

  // #254: the pipeline leaves live handles behind (the resident ASR worker
  // child process at minimum), so node never exits on its own and background
  // runs accumulate zombie processes. Close what we own gracefully, then
  // force the exit — the deferred exitCode keeps stdout flushing a beat.
  closeAsrAnalyzer();
  console.log("Exiting main.mjs...");
  setTimeout(() => process.exit(0), 300).unref();
}

main().catch((err) => {
  console.error("\n❌ Pipeline failed:", err.message);
  if (err.stderr) console.error(err.stderr.toString());
  process.exit(1);
});
