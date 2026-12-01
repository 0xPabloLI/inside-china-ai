#!/usr/bin/env node
/**
 * Hook take audition CLI (#1654).
 *
 * Generates N takes of one scene's line through the production TTS engine,
 * measures each take, ranks them with `lib/audio/take-audition.mjs`, and
 * writes a report plus the winning take into an output folder. Nothing in the
 * TTS cache or any existing run is touched — this is a sampling harness, and
 * promoting a winner stays a separate, deliberate step.
 *
 * Usage:
 *   node scripts/short-video/hook-take-audition.mjs \
 *     --content nio-nwm3-short [--takes 4] [--engine cosyvoice3-mlx] \
 *     [--scene 1] [--out output/_hook_take_audition]
 *
 *   --content  Slug under scripts/short-video/content/, or a path to a content folder.
 *   --engine   TTS_ENGINE value for this run ("mlx" is an alias for
 *              cosyvoice3-mlx). Omitted → normal priority chain.
 *   --scene    Scene id to audition (default: the first scene, i.e. the hook).
 *   --takes    Candidate count, clamped to 2–8 (default 4).
 *   --speed    Native speed to sample at (default: the scene's own ttsSpeed, else
 *              the speed recorded in the production take's sidecar, else 1.0).
 *   --out      Output root; a `<slug>-<timestamp>` folder is created inside.
 *   --from     Re-rank takes already on disk (e.g. a kernel's `output/` dir)
 *              instead of generating: no engine call, no cache, no GPU.
 *   --asr      Word check on every take: `auto` (default, skip with a warning
 *              when whisper is unavailable), `on` (fail when it cannot run),
 *              `off`. Catches added onset material the similarity gate misses.
 *
 * Exit code: 0 when at least one take survived the hard filters, 1 otherwise.
 *
 * Cost note: all takes go out in ONE engine batch (the scene is cloned under
 * offset ids), so a Kaggle run pushes a single kernel for the whole audition.
 * Local MLX remains the cheap loop for scorer work, but its native pace runs
 * well below the 150 WPM band (2026-12-01: 58–126 WPM), so it cannot produce a
 * competitive hook take — use it to exercise the plumbing, not to pick a winner.
 */

import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { basename, dirname, join, resolve } from "path";
import { FFMPEG_BIN } from "./lib/ffmpeg-bins.mjs";
import { realpathSync } from "fs";
import { fileURLToPath } from "url";
import { readSceneMeta } from "./lib/tts/cache.mjs";
import { postProcessBatch } from "./lib/tts/post-process.mjs";
import { resolveSilenceFloorMs } from "./lib/tts/silence-trim.mjs";
import {
  DEFAULT_TAKE_AUDITION,
  applyAsrFidelity,
  auditionExistingTakes,
  auditionTakes,
  resolveTakeCount,
} from "./lib/audio/take-audition.mjs";

const SCRIPT_DIR = fileURLToPath(new URL(".", import.meta.url));
const ENGINE_ALIASES = { mlx: "cosyvoice3-mlx", kaggle: "cosyvoice3-kaggle-cuda" };

function getArg(args, name, fallback = null) {
  const idx = args.indexOf(`--${name}`);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : fallback;
}

async function loadScenes(slug) {
  // `content/<slug>` is local data and is not part of the repo (it is
  // gitignored), so a worktree checkout has no content folder at all. Accept a
  // path to the folder as well as a slug resolved next to this script.
  const dir =
    slug.includes("/") || existsSync(resolve(slug))
      ? resolve(slug)
      : join(SCRIPT_DIR, "content", slug);
  const modPath = join(dir, "scene-data.mjs");
  const mod = await import(modPath);
  if (!Array.isArray(mod.scenes) || mod.scenes.length === 0) {
    throw new Error(`${modPath} exports no scenes`);
  }
  return { scenes: mod.scenes, dir };
}

/**
 * The speed a take must be sampled at to be comparable to the one it replaces.
 *
 * Precedence mirrors the pipeline: an explicit flag (a deliberate experiment),
 * then the scene's own `ttsSpeed`, then the speed recorded on the production
 * take's sidecar (the pacing loop's compensation), then 1.0.
 */
function resolveAuditionSpeed({ explicit, scene, contentDir, slugName }) {
  if (explicit != null && explicit !== "") {
    const value = Number(explicit);
    if (!Number.isFinite(value) || value <= 0)
      throw new Error(`--speed ${explicit} is not a number`);
    return value;
  }
  const sceneSpeed = Number(scene.ttsSpeed);
  if (Number.isFinite(sceneSpeed) && sceneSpeed > 0) return sceneSpeed;
  // content/<slug> → short-video/output/<slug>/audio
  const audioDir = resolve(contentDir, "..", "..", "output", slugName, "audio");
  try {
    const meta = readSceneMeta(audioDir, scene.id);
    const metaSpeed = Number(meta?.ttsSpeed);
    if (Number.isFinite(metaSpeed) && metaSpeed > 0) return metaSpeed;
  } catch {
    /* fail-open: an unreadable sidecar just means 1.0 */
  }
  return 1.0;
}

function fmt(value, digits = 2) {
  return Number.isFinite(value) ? value.toFixed(digits) : "n/a";
}

/**
 * ASR adapter for the audition (`--asr`).
 *
 * `transcribeVideo` returns null when whisper-cli or its model is missing —
 * that is a *capability* signal, not a take defect, so it becomes `ok: false`
 * and the caller decides whether to warn (`auto`) or stop (`on`).
 */
async function makeTranscriber(mode) {
  if (mode === "off") return null;
  const { transcribeVideo } = await import("./lib/video-understand.mjs");
  // Temp dir from os.tmpdir(), not a path built from --out: whisper only needs
  // a scratch directory for audio.wav/transcript.json, and deriving it from a
  // CLI argument keeps tripping Semgrep's path-traversal taint (alerts
  // 949/950/951). The transcript text is kept in the report, so nothing is lost.
  return async (file) => {
    const outputDir = mkdtempSync(join(tmpdir(), "audition-asr-"));
    try {
      const res = await transcribeVideo(file, { outputDir, language: "en" });
      if (!res) return { ok: false, errorCode: "whisper unavailable" };
      const text = (res.fullText ?? (res.segments ?? []).map((s) => s.text).join(" ")).trim();
      if (!text) return { ok: false, errorCode: "empty transcript" };
      return { ok: true, text };
    } finally {
      rmSync(outputDir, { recursive: true, force: true });
    }
  };
}

function writeReport({ outDir, slug, scene, engineName, result, takes, speed }) {
  const { ranked, winner, medianDurationSec } = result;
  const lines = [
    `# Hook take audition — ${slug} · scene ${scene.id} (#1654)`,
    "",
    `Generated ${new Date().toISOString()} · engine \`${engineName}\` · ${takes} take(s) requested · speed ${fmt(speed)}`,
    "",
    `Median duration: ${fmt(medianDurationSec)}s · winner: take ${winner?.index ?? "none"}`,
    "",
    "| take | duration s | WPM | LUFS | LRA | TP dBTP | crest dB | score | status |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ...ranked.map((r) => {
      const status = r.disqualified ? `disqualified — ${r.disqualified}` : "ok";
      const score = Number.isFinite(r.score) ? r.score.toFixed(3) : "n/a";
      return `| ${r.index} | ${fmt(r.durationSec)} | ${r.wpm ?? "n/a"} | ${fmt(r.lufs)} | ${fmt(
        r.lra,
      )} | ${fmt(r.truePeakDb)} | ${fmt(r.crestDb)} | ${score} | ${status} |`;
    }),
    "",
    "Score = 0.45·z(LRA) + 0.35·z(crest) + 0.20·fit(duration); z-scores are computed",
    "across this candidate set, so the score only ranks these takes against each other.",
    "",
    ...(ranked.some((r) => r.asr)
      ? [
          "## Words the takes actually said (#1666)",
          "",
          ...ranked.map((r) =>
            r.asr
              ? `- take ${r.index}: ${r.asr.ok ? `"${r.asr.text}"` : `ASR unavailable (${r.asr.errorCode})`}`
              : `- take ${r.index}: not checked`,
          ),
          "",
          "A take whose transcript shows an added leading syllable is disqualified before scoring.",
          "",
        ]
      : []),
  ];
  writeFileSync(join(outDir, "report.md"), lines.join("\n"));

  const json = {
    slug,
    sceneId: scene.id,
    engine: engineName,
    speed,
    generatedAt: new Date().toISOString(),
    requestedTakes: takes,
    medianDurationSec,
    winner: winner
      ? {
          index: winner.index,
          audioPath: winner.audioPath,
          durationSec: winner.durationSec,
          wpm: winner.wpm,
          lufs: winner.lufs,
          lra: winner.lra,
          crestDb: winner.crestDb,
          score: winner.score,
          asr: winner.asr ?? null,
        }
      : null,
    takes: ranked.map((r) => ({
      index: r.index,
      audioPath: r.audioPath,
      durationSec: r.durationSec,
      wpm: r.wpm,
      lufs: r.lufs,
      lra: r.lra,
      truePeakDb: r.truePeakDb,
      crestDb: r.crestDb,
      score: r.score,
      parts: r.parts,
      asr: r.asr ?? null,
      textIssues: r.textIssues ?? [],
      disqualified: r.disqualified,
    })),
  };
  writeFileSync(join(outDir, "report.json"), JSON.stringify(json, null, 2));
  return json;
}

async function main(argv) {
  const slug = getArg(argv, "content");
  if (!slug) {
    console.error("❌ --content <slug> is required (a folder under scripts/short-video/content/)");
    return 1;
  }

  // The MLX batch script shells out to `ffprobe` for take duration, and this
  // machine keeps ffmpeg-full out of PATH (the repo always calls it by absolute
  // path). Without this every take fails after the model has already loaded.
  const ffmpegDir = dirname(FFMPEG_BIN);
  const pathParts = (process.env.PATH ?? "").split(":").filter(Boolean);
  if (!pathParts.includes(ffmpegDir)) {
    process.env.PATH = [ffmpegDir, ...pathParts].join(":");
  }

  const takes = resolveTakeCount(getArg(argv, "takes", DEFAULT_TAKE_AUDITION.takes));
  const engineArg = getArg(argv, "engine");
  if (engineArg) {
    process.env.TTS_ENGINE = ENGINE_ALIASES[engineArg] ?? engineArg;
  }

  const { scenes, dir: contentDir } = await loadScenes(slug);
  const sceneId = getArg(argv, "scene");
  const scene = sceneId ? scenes.find((s) => String(s.id) === String(sceneId)) : scenes[0];
  if (!scene) {
    console.error(`❌ scene ${sceneId} not found in ${slug}`);
    return 1;
  }

  const slugName = basename(resolve(String(slug)));
  const speed = resolveAuditionSpeed({
    explicit: getArg(argv, "speed"),
    scene,
    contentDir,
    slugName,
  });

  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const root = resolve(SCRIPT_DIR, getArg(argv, "out", "output/_hook_take_audition"));
  // `--content` may be an absolute folder path; only its last segment belongs
  // in the output name (join() would otherwise nest the whole path under root).
  const outDir = join(root, `${slugName}-${stamp}`);
  mkdirSync(outDir, { recursive: true });

  const fromDir = getArg(argv, "from");
  // Engine selection is imported late: it probes local CLIs and mounts the
  // engine factories, which a pure `--help` run (or a re-rank) should not pay
  // for — and a re-rank must not silently prefer a remote engine either.
  let engine = null;
  if (!fromDir) {
    const { selectEngine } = await import("./lib/tts/registry.mjs");
    engine = await selectEngine();
  }
  console.log(
    `🎧 Hook take audition — ${slugName} · scene ${scene.id} · speed ${fmt(speed)} · ` +
      `${engine ? engine.info : "re-ranking takes on disk"}`,
  );
  console.log(`   output: ${outDir}\n`);

  let result;
  if (fromDir) {
    // Ranking-only path: the takes were produced elsewhere (a Kaggle kernel
    // whose poll died, a hand-run probe), so replay the engine's own
    // post-process before measuring — an untrimmed 24 kHz take measures both
    // longer and quieter and would be ranked as a failed one.
    const dir = resolve(fromDir);
    const sources = readdirSync(dir)
      .filter((f) => /^scene-\d+\.wav$/.test(f))
      .sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]))
      .map((f) => join(dir, f));
    if (sources.length === 0) throw new Error(`no scene-<id>.wav takes in ${dir}`);
    console.log(`   re-ranking ${sources.length} existing take(s) from ${dir}`);
    // Work on copies: post-process rewrites its input, so ranking the source
    // directory in place would trim/resample it once per re-run and every
    // score would describe a slightly different file.
    const takeDir = join(outDir, "takes");
    mkdirSync(takeDir, { recursive: true });
    const files = sources.map((src) => {
      const dest = join(takeDir, basename(src));
      cpSync(src, dest);
      return dest;
    });
    for (const file of files) {
      await postProcessBatch(file, {
        useSilenceFilter: true,
        silenceFloorMs: resolveSilenceFloorMs(),
        resample: true,
      });
    }
    result = auditionExistingTakes({ scene, files });
    for (const c of result.ranked) {
      console.log(
        `  take ${c.index}: ${fmt(c.durationSec)}s · ${fmt(c.lra)} LRA · ${fmt(
          c.crestDb,
        )} dB crest · ${c.wpm ?? "n/a"} WPM`,
      );
    }
  } else {
    result = await auditionTakes({
      scene,
      engine,
      outputDir: outDir,
      takes,
      speed,
      log: (line) => console.log(line),
    });
  }

  const asrMode = getArg(argv, "asr", "auto");
  if (!["auto", "on", "off"].includes(asrMode)) {
    console.error(`❌ --asr must be auto | on | off (got "${asrMode}")`);
    return 1;
  }
  const transcriber = await makeTranscriber(asrMode);
  if (transcriber) {
    result = await applyAsrFidelity({
      result,
      scene,
      transcribe: transcriber,
      log: (line) => console.log(line),
    });
    const verified = result.candidates.filter((c) => c.asr?.ok).length;
    if (verified === 0) {
      const message =
        "ASR could not verify any take (whisper-cli / model unavailable) — words were not checked";
      if (asrMode === "on") {
        console.error(`\n❌ ${message}`);
        return 1;
      }
      console.warn(`\n⚠️  ${message}; re-run with --asr on to make this fatal`);
    }
  }

  const report = writeReport({
    outDir,
    slug: slugName,
    scene,
    engineName: fromDir ? "existing takes (re-ranked)" : engine.name,
    result,
    takes: fromDir ? result.candidates.length : takes,
    speed,
  });

  if (!result.winner) {
    console.error("\n❌ No take survived the hard filters — see report.md");
    return 1;
  }

  const winnerExt = basename(result.winner.audioPath).split(".").pop();
  const bestPath = join(outDir, `hook-best.${winnerExt}`);
  cpSync(result.winner.audioPath, bestPath);

  console.log(
    `\n🏆 take ${result.winner.index} — LRA ${fmt(result.winner.lra)} · crest ${fmt(
      result.winner.crestDb,
    )} dB · ${fmt(result.winner.durationSec)}s\n   best take: ${bestPath}\n   report: ${join(
      outDir,
      "report.md",
    )}`,
  );
  void report;
  return 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2))
    .then((code) => process.exit(code))
    .catch((err) => {
      console.error(`❌ ${err.message}`);
      process.exit(1);
    });
}
