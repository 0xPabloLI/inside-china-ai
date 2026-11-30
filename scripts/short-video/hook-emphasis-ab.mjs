#!/usr/bin/env node
/**
 * Hook emphasis A/B harness (#1654).
 *
 * Builds the same narration the pipeline mixes — the first three scenes'
 * voiceovers padded to their frame-aligned clip lengths — then renders:
 *
 *   control   = two-pass loudnorm to −16 LUFS / −1.5 dBTP / LRA 11
 *   treatment = hook-emphasis DSP on [0, scene-1 clip] + the same loudnorm
 *
 * Both are normalised to the same integrated loudness (the ticket's
 * requirement), then measured per segment: hook LUFS/LRA/TP, body LUFS/TP,
 * whole LUFS/TP and duration. `hookΔrel` is the number the treatment exists to
 * move: (hook − body) difference between treatment and control. Positive means
 * the hook gained emphasis relative to the body.
 *
 * Ablation: `--variants full,comp,eq,gain` reproduces the open question in the
 * ticket ("compression vs static gain/EQ, small-sample ablation first") on the
 * same six hooks. The listening pack is rendered for one variant only.
 *
 * Blind pack: each case's control/treatment are randomly (but reproducibly)
 * assigned to A/B; `key.json` holds the mapping. The listener must not read
 * `key.json` before recording verdicts; the harness prints only the pack path
 * and the verdict template path.
 *
 * Usage:
 *   node scripts/short-video/hook-emphasis-ab.mjs \
 *     [--out output/_hook_emphasis_ab] [--variants full,comp,eq,gain] \
 *     [--emphasis 2] [--pack-variant full] [--no-pack] [--cases slug:run,...]
 *
 * Exit code is 1 when any case violates the mechanical gates (whole-file
 * loudness target, TP ceiling, duration delta), 0 otherwise.
 */

import { spawnSync } from "child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "fs";
import { basename, join, resolve } from "path";
import { fileURLToPath } from "url";
import { FFMPEG_BIN } from "./lib/ffmpeg-bins.mjs";
import {
  DEFAULT_HOOK_EMPHASIS,
  buildHookEmphasisChains,
  measureHookSegment,
  planHookEmphasis,
} from "./lib/audio/hook-emphasis.mjs";
import { parseLoudnormJson } from "./lib/audio/loudnorm-json.mjs";
import { buildVoiceoverTrack } from "./lib/audio/track.mjs";
import { resolveSceneAudioInfo } from "./lib/scene-audio.mjs";
import { getDurationSync } from "./lib/tts/ffmpeg-cmd.mjs";
import { sceneClipDuration } from "./lib/timeline.mjs";

const HERE = resolve(fileURLToPath(new URL(".", import.meta.url)));
const OUTPUT_DIR = join(HERE, "output");

/** Default test set: six shipped hooks across five topics (ticket §测试集). */
const DEFAULT_CASES = [
  "nio-nwm3",
  "nio-nwm3-short",
  "tencent-hy4-cua",
  "huawei-robooh",
  "seres-super-factory",
  "tripo-h35-vast",
];

const TARGET = { i: -16, tp: -1.5, lra: 11 };
/**
 * Mechanical gates. Absolute loudness is NOT one of them: single/dynamic
 * loudnorm on real speech routinely undershoots −16 by ~0.5–1 LU when the
 * crest factor is high, and the shipped pipeline repairs that with a read-back
 * pass (`verifyFinalLoudness`). The experiment only requires the two arms to
 * be loudness-aligned with each other, which is what makes a listening verdict
 * about the hook and not about level.
 */
const GATES = { alignmentToleranceLu: 0.1, truePeakCeilingDb: -1.0, durationDeltaSeconds: 0.2 };

// ── CLI ────────────────────────────────────────────────────────────────────

function parseArgs(argv) {
  const opts = {
    out: join(OUTPUT_DIR, "_hook_emphasis_ab"),
    variants: ["full", "comp", "eq", "gain"],
    emphasis: DEFAULT_HOOK_EMPHASIS.emphasisDb,
    packVariant: "full",
    pack: true,
    cases: DEFAULT_CASES.map((slug) => ({ slug, run: null })),
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = () => {
      const value = argv[++i];
      if (value === undefined) throw new Error(`${arg} needs a value`);
      return value;
    };
    if (arg === "--out") opts.out = resolve(next());
    else if (arg === "--variants")
      opts.variants = next()
        .split(",")
        .map((v) => v.trim());
    else if (arg === "--emphasis") opts.emphasis = Number(next());
    else if (arg === "--pack-variant") opts.packVariant = next();
    else if (arg === "--no-pack") opts.pack = false;
    else if (arg === "--cases") {
      opts.cases = next()
        .split(",")
        .map((entry) => {
          const [slug, run] = entry.split(":");
          return { slug: slug.trim(), run: run?.trim() || null };
        });
    } else if (arg === "--help" || arg === "-h") {
      console.log(
        "usage: node scripts/short-video/hook-emphasis-ab.mjs [--out DIR] [--variants a,b] " +
          "[--emphasis DB] [--pack-variant NAME] [--no-pack] [--cases slug:run,...]",
      );
      process.exit(0);
    } else {
      throw new Error(`unknown argument ${arg}`);
    }
  }
  return opts;
}

// ── Media helpers ──────────────────────────────────────────────────────────

/** Newest run directory that carries scene-1/2 audio and durations. */
function latestRun(slug) {
  const runsDir = join(OUTPUT_DIR, slug, "runs");
  if (!existsSync(runsDir)) return null;
  const runs = readdirSync(runsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
    .reverse();
  for (const run of runs) {
    const dir = join(runsDir, run);
    if (
      existsSync(join(dir, "audio", "scene-1.wav")) &&
      existsSync(join(dir, "audio", "scene-2.wav")) &&
      existsSync(join(dir, "audio", "scene-durations.json"))
    ) {
      return dir;
    }
  }
  return null;
}

function ff(args, label) {
  const result = spawnSync(FFMPEG_BIN, args, { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
  if (result.status !== 0) {
    throw new Error(`${label} failed (ffmpeg ${result.status}):\n${result.stderr.slice(-1200)}`);
  }
  return result;
}

/**
 * Duration via the shared probe. `getDurationSync` throws when ffprobe cannot
 * read a file; returning null (not 0) keeps "unmeasured" from looking like a
 * perfect |Δduration| = 0 gate pass.
 */
export function probeDurationSeconds(path) {
  try {
    const value = getDurationSync(path);
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

/** EBU R128 measurement (input_*) of a whole file or [start,end] window. */
function measureLoudness(path, endSeconds = null) {
  const filters = [];
  if (endSeconds != null) {
    filters.push(`atrim=start=0:end=${endSeconds.toFixed(6)}`, "asetpts=PTS-STARTPTS");
  }
  filters.push(`loudnorm=I=${TARGET.i}:TP=${TARGET.tp}:LRA=${TARGET.lra}:print_format=json`);
  const result = spawnSync(
    FFMPEG_BIN,
    ["-hide_banner", "-nostats", "-i", path, "-af", filters.join(","), "-f", "null", "-"],
    { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 },
  );
  const parsed = parseLoudnormJson(`${result.stdout ?? ""}\n${result.stderr ?? ""}`);
  if (!parsed) return null;
  return {
    lufs: parsed.lufs,
    truePeakDb: parsed.truePeakDb,
    lra: parsed.lra,
    thresh: parsed.threshold,
    offset: parsed.offset,
  };
}

/**
 * Two-pass loudnorm: pass 1 measures the file, pass 2 normalises linearly
 * against the measurement. Far closer to the target than a single dynamic
 * pass, which is why both arms can be compared at "the same LUFS".
 */
function normalizeLoudness(inputPath, outputPath) {
  const measured = measureLoudness(inputPath);
  if (!measured || measured.lufs == null) {
    throw new Error(`could not measure ${basename(inputPath)} for loudnorm`);
  }
  const af =
    `loudnorm=I=${TARGET.i}:TP=${TARGET.tp}:LRA=${TARGET.lra}` +
    `:measured_I=${measured.lufs}:measured_TP=${measured.truePeakDb}` +
    `:measured_LRA=${measured.lra}:measured_thresh=${measured.thresh}` +
    `:offset=${measured.offset}:linear=true`;
  ff(
    ["-y", "-v", "error", "-i", inputPath, "-af", af, "-c:a", "pcm_s16le", outputPath],
    "loudnorm",
  );
}

/**
 * Bring both arms to the same integrated loudness by attenuating the louder
 * one. Attenuation only, so neither true peak can rise past what loudnorm
 * already bounded. Returns the common LUFS.
 */
function alignLoudness(controlPath, treatmentPath) {
  const control = measureLoudness(controlPath);
  const treatment = measureLoudness(treatmentPath);
  if (control?.lufs == null || treatment?.lufs == null) {
    throw new Error("cannot align loudness: a measurement came back empty");
  }
  const common = Math.min(control.lufs, treatment.lufs);
  const apply = (path, measured) => {
    const gain = common - measured.lufs;
    if (Math.abs(gain) < 0.01) return;
    const temp = `${path}.align.wav`;
    ff(
      [
        "-y",
        "-v",
        "error",
        "-i",
        path,
        "-af",
        `volume=${gain.toFixed(2)}dB`,
        "-c:a",
        "pcm_s16le",
        temp,
      ],
      "loudness alignment",
    );
    renameSync(temp, path);
  };
  apply(controlPath, control);
  apply(treatmentPath, treatment);
  return common;
}

/**
 * Assemble scenes 1–3 of a run into the narration track finalize would see.
 *
 * Delegates to `buildVoiceoverTrack` (the same padded-PCM contract finalize
 * uses) and `resolveSceneAudioInfo` (the shared reader that accepts both the
 * array and legacy {scenes:[...]} shapes and recorded takes). No second
 * ffmpeg assembly copy: if the pipeline's contract changes, this follows.
 *
 * @param {{runDir: string, outPath: string}} options
 * @returns {{clips: number[], hookEnd: number, bodyEnd: number, hookAudio: string, hookTtsDuration: number}}
 */
function assembleNarration({ runDir, outPath }) {
  const audioDir = join(runDir, "audio");
  const scenes = [1, 2, 3].map((sceneId) => {
    const info = resolveSceneAudioInfo(audioDir, sceneId);
    if (!info) throw new Error(`no voiceover/duration for scene ${sceneId} in ${audioDir}`);
    return { sceneId, ...info };
  });
  const clips = scenes.map((scene) => sceneClipDuration(scene.duration));

  buildVoiceoverTrack({
    sceneAudioPaths: scenes.map((scene) => scene.audioPath),
    ttsDurations: scenes.map((scene) => scene.duration),
    outputPath: outPath,
  });

  return {
    clips,
    hookEnd: clips[0],
    bodyEnd: clips.reduce((sum, value) => sum + value, 0),
    hookAudio: scenes[0].audioPath,
    hookTtsDuration: scenes[0].duration,
  };
}

// ── Case rendering ─────────────────────────────────────────────────────────

function renderCase({ slug, run, variant, emphasis, workDir }) {
  const runDir = run ? join(OUTPUT_DIR, slug, "runs", run) : latestRun(slug);
  if (!runDir || !existsSync(runDir)) throw new Error(`no run with hook audio for ${slug}`);

  const narration = join(workDir, `${slug}-narration.wav`);
  const info = assembleNarration({ runDir, outPath: narration });

  const control = join(workDir, `${slug}-control.wav`);
  normalizeLoudness(narration, control);

  const plan = planHookEmphasis({
    audioPath: info.hookAudio,
    ttsDuration: info.hookTtsDuration,
    params: { ...DEFAULT_HOOK_EMPHASIS, variant, emphasisDb: emphasis },
  });
  if (!plan) throw new Error(`hook emphasis could not be planned for ${slug}`);

  const pre = join(workDir, `${slug}-${variant}-pre.wav`);
  ff(
    [
      "-y",
      "-v",
      "error",
      "-i",
      narration,
      "-filter_complex",
      buildHookEmphasisChains({
        input: "[0:a]",
        output: "[out]",
        hookEndSeconds: plan.endSeconds,
        makeupDb: plan.makeupDb,
        params: plan.params,
      }).join(";"),
      "-map",
      "[out]",
      "-c:a",
      "pcm_s16le",
      pre,
    ],
    `hook emphasis (${variant})`,
  );
  const treatment = join(workDir, `${slug}-${variant}.wav`);
  normalizeLoudness(pre, treatment);
  rmSync(pre, { force: true });

  const alignedLufs = alignLoudness(control, treatment);

  const hookOf = (path) => measureHookSegment({ audioPath: path, hookEndSeconds: info.hookEnd });
  const bodyOf = (path) =>
    measureHookSegment({
      audioPath: path,
      startSeconds: info.hookEnd,
      hookEndSeconds: info.bodyEnd,
    });

  const controlHook = hookOf(control);
  const controlBody = bodyOf(control);
  const treatedHook = hookOf(treatment);
  const treatedBody = bodyOf(treatment);
  const controlWhole = measureLoudness(control);
  const treatedWhole = measureLoudness(treatment);
  const controlDuration = probeDurationSeconds(control);
  const treatedDuration = probeDurationSeconds(treatment);

  const relative = (hook, body) =>
    hook?.lufs != null && body?.lufs != null ? hook.lufs - body.lufs : null;
  const controlRel = relative(controlHook, controlBody);
  const treatedRel = relative(treatedHook, treatedBody);

  const gates = {
    loudnessAligned:
      treatedWhole?.lufs != null &&
      controlWhole?.lufs != null &&
      Math.abs(treatedWhole.lufs - controlWhole.lufs) <= GATES.alignmentToleranceLu,
    truePeakOk:
      treatedWhole?.truePeakDb != null && treatedWhole.truePeakDb <= GATES.truePeakCeilingDb,
    durationOk:
      controlDuration != null &&
      treatedDuration != null &&
      Math.abs(treatedDuration - controlDuration) <= GATES.durationDeltaSeconds,
  };

  return {
    slug,
    run: basename(runDir),
    variant,
    hookEndSeconds: Number(info.hookEnd.toFixed(6)),
    alignedLufs,
    makeupDb: plan.makeupDb,
    sourceHookLufs: plan.sourceLufs,
    control: {
      hook: controlHook,
      body: controlBody,
      whole: controlWhole,
      duration: controlDuration,
      hookRelBodyLu: controlRel,
    },
    treatment: {
      hook: treatedHook,
      body: treatedBody,
      whole: treatedWhole,
      duration: treatedDuration,
      hookRelBodyLu: treatedRel,
    },
    hookDeltaRelLu: controlRel != null && treatedRel != null ? treatedRel - controlRel : null,
    hookDeltaLu:
      controlHook?.lufs != null && treatedHook?.lufs != null
        ? treatedHook.lufs - controlHook.lufs
        : null,
    bodyDeltaLu:
      controlBody?.lufs != null && treatedBody?.lufs != null
        ? treatedBody.lufs - controlBody.lufs
        : null,
    gates,
    files: { control, treatment },
  };
}

// ── Blind listening pack ───────────────────────────────────────────────────

/** Deterministic PRNG so re-running the harness keeps the same A/B mapping. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function writeBlindPack({ results, packDir }) {
  const rand = mulberry32(1654);
  mkdirSync(packDir, { recursive: true });
  const key = {
    createdAt: new Date().toISOString(),
    note: "Do not read before verdicts.",
    cases: [],
  };

  results.forEach((result, index) => {
    const id = String(index + 1).padStart(2, "0");
    const treatmentFirst = rand() < 0.5;
    const mapping = treatmentFirst
      ? { A: "treatment", B: "control" }
      : { A: "control", B: "treatment" };
    const label = `${id}-${result.slug}`;
    for (const side of ["A", "B"]) {
      const source = result.files[mapping[side]];
      const target = join(packDir, `${label}-${side}.m4a`);
      ff(
        ["-y", "-v", "error", "-i", source, "-c:a", "aac", "-b:a", "192k", "-ar", "44100", target],
        `pack encode ${label}-${side}`,
      );
    }
    key.cases.push({ case: label, slug: result.slug, ...mapping });
  });

  writeFileSync(join(packDir, "key.json"), JSON.stringify(key, null, 2));
  writeFileSync(
    join(packDir, "verdicts.csv"),
    "case,preference(A/B/tie),confidence(1-5),notes\n" +
      key.cases.map((c) => `${c.case},,,\n`).join(""),
  );
  writeFileSync(
    join(packDir, "README.md"),
    [
      "# Hook emphasis blind pack (#1654)",
      "",
      "Each case has the same voiceover under two treatments:",
      "- A / B — one is the current pipeline (control), one has the hook treatment.",
      "- Versions are loudness-aligned to −16 LUFS; the only intended difference is how forward the hook sits.",
      "",
      "Listen on headphones or a phone speaker, one case at a time. Fill `verdicts.csv`:",
      "`preference` = A, B or tie; `confidence` 1–5. Do not open `key.json` until the sheet is full.",
      "",
      "Pass bar: treatment preferred in ≥5 of 6 cases (≥70%) with no ASR/text change;",
      "otherwise the treatment is rejected or retuned.",
      "",
    ].join("\n"),
  );
  return { key, dir: packDir };
}

// ── Report ─────────────────────────────────────────────────────────────────

const fmt = (value, digits = 2) => (value == null ? "n/a" : Number(value).toFixed(digits));

export function writeReport({ results, outDir, emphasis, packVariant, packDir, packError = null }) {
  const byVariant = new Map();
  for (const result of results) {
    if (!byVariant.has(result.variant)) byVariant.set(result.variant, []);
    byVariant.get(result.variant).push(result);
  }

  const lines = [
    "# Hook emphasis A/B — mechanical report (#1654)",
    "",
    `Generated ${new Date().toISOString()} · emphasis target +${emphasis} LU · ` +
      `gates: |ΔLUFS(control↔treatment)| ≤ ${GATES.alignmentToleranceLu}, ` +
      `TP ≤ ${GATES.truePeakCeilingDb} dBTP, |Δduration| ≤ ${GATES.durationDeltaSeconds}s`,
    "",
    "Both arms are loudness-aligned to the quieter of the two by attenuation (absolute −16 is the " +
      "pipeline's own read-back gate, not this experiment's). `hookΔrel` = (hook − body) difference " +
      "between treatment and control. Positive = the hook gained prominence relative to the body. " +
      "`hookΔ` / `bodyΔ` are absolute segment deltas.",
    "",
  ];

  for (const [variant, rows] of byVariant) {
    lines.push(`## Variant: ${variant}`, "");
    lines.push(
      "| case | makeup dB | hookΔrel LU | hookΔ LU | bodyΔ LU | whole LUFS | TP dBTP | Δduration s | gates |",
      "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    );
    for (const row of rows) {
      const gate = Object.entries(row.gates ?? {})
        .filter(([, ok]) => !ok)
        .map(([name]) => name);
      // Failed rows carry only slug/variant/error/gates; optional chaining keeps
      // one bad case from wiping the whole run's evidence (#1654 review).
      const durationDelta =
        row.treatment?.duration != null && row.control?.duration != null
          ? row.treatment.duration - row.control.duration
          : null;
      lines.push(
        `| ${row.slug} | ${fmt(row.makeupDb)} | ${fmt(row.hookDeltaRelLu)} | ${fmt(
          row.hookDeltaLu,
        )} | ${fmt(row.bodyDeltaLu)} | ${fmt(row.treatment?.whole?.lufs)} | ${fmt(
          row.treatment?.whole?.truePeakDb,
        )} | ${fmt(durationDelta, 3)} | ${gate.length ? gate.join(", ") : "PASS"} |`,
      );
    }
    const deltas = rows.map((r) => r.hookDeltaRelLu).filter((v) => v != null);
    const mean = deltas.reduce((s, v) => s + v, 0) / (deltas.length || 1);
    lines.push(
      "",
      `Mean hookΔrel: **${fmt(mean)} LU** over ${deltas.length} cases · ` +
        `all gates ${rows.every((r) => Object.values(r.gates ?? {}).every(Boolean)) ? "PASS" : "FAIL"}`,
      "",
    );
  }

  const errored = results.filter((row) => row.error);
  if (errored.length) {
    lines.push("## Errors", "");
    for (const row of errored) {
      lines.push(`- **${row.slug} / ${row.variant}**: ${row.error}`);
    }
    lines.push("");
  }

  if (packError) {
    lines.push("## Blind pack failed", "", `- ${packError}`, "");
  }

  if (packDir) {
    lines.push(
      "## Blind pack",
      "",
      `- Pack: \`${packDir}\` (variant **${packVariant}**)`,
      "- `verdicts.csv` for the listener, `key.json` stays sealed until the sheet is full.",
      "- Pass bar: ≥5/6 cases preferred (≥70%), ASR/text unchanged (the DSP never alters words).",
      "",
    );
  }

  const md = lines.join("\n");
  writeFileSync(join(outDir, "report.md"), md);
  writeFileSync(
    join(outDir, "report.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        emphasisDb: emphasis,
        target: TARGET,
        gates: GATES,
        packVariant,
        packDir: packDir || null,
        packError,
        cases: results.map(({ files, ...rest }) => rest),
      },
      null,
      2,
    ),
  );
  return md;
}

// ── Main ───────────────────────────────────────────────────────────────────

function main(argv) {
  const opts = parseArgs(argv);
  const workDir = join(opts.out, "work");
  mkdirSync(workDir, { recursive: true });

  console.log(
    `🎚️  Hook emphasis A/B — ${opts.cases.length} hooks × ${opts.variants.length} variants`,
  );
  const results = [];
  for (const variant of opts.variants) {
    for (const testCase of opts.cases) {
      process.stdout.write(`  ${variant.padEnd(5)} ${testCase.slug.padEnd(22)} `);
      try {
        const result = renderCase({
          slug: testCase.slug,
          run: testCase.run,
          variant,
          emphasis: opts.emphasis,
          workDir,
        });
        results.push(result);
        console.log(
          `hookΔrel ${fmt(result.hookDeltaRelLu)} LU · whole ${fmt(
            result.treatment.whole?.lufs,
          )} LUFS · TP ${fmt(result.treatment.whole?.truePeakDb)}`,
        );
      } catch (error) {
        console.log(`FAILED — ${error.message.split("\n")[0]}`);
        results.push({
          slug: testCase.slug,
          variant,
          error: error.message,
          gates: { loudnessAligned: false, truePeakOk: false, durationOk: false },
        });
      }
    }
  }

  let pack = null;
  let packError = null;
  if (opts.pack) {
    const packRows = results.filter((r) => r.variant === opts.packVariant && r.files);
    if (packRows.length) {
      try {
        pack = writeBlindPack({ results: packRows, packDir: join(opts.out, "pack") });
      } catch (error) {
        // A failed encode must not cost the run its measurements: report the
        // pack failure and still write report.md/json from `results`.
        packError = error.message.split("\n")[0];
        console.log(`  ⚠️ blind pack failed: ${packError}`);
      }
    }
  }

  writeReport({
    results,
    outDir: opts.out,
    emphasis: opts.emphasis,
    packVariant: opts.packVariant,
    packDir: pack?.dir ?? null,
    packError,
  });

  // Keep the normalised WAVs the pack was cut from: they are the evidence
  // behind report.json, while `pre` intermediates are disposable.
  const failed = results.filter((r) => r.error || !Object.values(r.gates || {}).every(Boolean));
  console.log(`\n📄 ${join(opts.out, "report.md")}`);
  if (pack) console.log(`🎧 ${join(pack.dir, "verdicts.csv")}`);
  if (failed.length) {
    console.log(`❌ ${failed.length}/${results.length} case-variant rows failed a gate or errored`);
    return 1;
  }
  console.log(`✅ all ${results.length} case-variant rows passed the mechanical gates`);
  return 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(main(process.argv.slice(2)));
}
