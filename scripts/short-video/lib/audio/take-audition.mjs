/**
 * Hook take audition — generate several TTS takes of the same hook line and
 * pick one by measurement instead of by luck.
 *
 * Why this exists (#1654): a TTS take is a random sample. The same text,
 * instruct and speed still produce different prosody, pauses and dynamics, so
 * the hook's density relative to the body drifts from take to take. The
 * 2026-12-01 blind verdict showed that a post-hoc DSP lift (hook-emphasis,
 * +1.2 LU relative) is below the perceptual threshold, while two cuts of the
 * same NIO source differ by 1.8–2.8 vs 5.5–6.8 LU LRA — the variance lives in
 * the take, not in the post-processing chain. Re-rolling and fixed seeds were
 * rejected as a *default* (they do not scale and freeze mediocre takes into
 * the cache); auditions are the bounded version of the same lever: sample a
 * few takes, throw most of them away before any GPU-bound render.
 *
 * How a take is judged: three signals the ear reacts to before any loudness
 * normalisation, all measured on the take itself —
 *
 *   dynamics  EBU R128 LRA. A flatter read is what "muffled/lifeless" sounds
 *             like; the NIO long version sat at 2.7 LU against the short's 3.9.
 *   punch     crest factor (peak dB − RMS dB). Higher crest reads as more
 *             attack on plosives and consonants.
 *   fit       duration closeness to the sample's own median. Same text should
 *             land in the same place; a take that is 20 % longer has either
 *             added pauses or slowed down, and both break the clip budget.
 *
 * The score is a z-score mix of those three across the candidate set, so it is
 * relative by construction: `take audition` answers "which of these takes",
 * never "is this take good in absolute terms". Two hard filters run before
 * scoring, both copied from the pipeline's own gates rather than re-invented:
 * WPM must sit inside [150, 225] (quality-gate band) and duration must not
 * drift more than 25 % from the median.
 *
 * #1666 added a third hard filter that the acoustic score cannot see: WHAT the
 * take says. The pipeline's similarity gate only proves that no expected word
 * is missing, so a take that adds a syllable ("Ineo's" for "NIO's") passes at
 * 92.9 % and would win on LRA. `applyAsrFidelity` transcribes each candidate,
 * flags added onset material, and disqualifies it before scoring — the whole
 * point of sampling alternatives is that a defective take does not have to be
 * shipped.
 *
 * Scope: this module samples and ranks. It does not mutate the TTS cache or
 * promote a take by itself. The pipeline seam is opt-in and default OFF
 * (`HOOK_AUDITION=1`, #1654): the hook's clones ride in the normal TTS batch,
 * only the selected take enters the gate, and losing takes land in
 * `_hook_audition/` for audit — never in the approved cache. The standalone
 * CLI (`scripts/short-video/hook-take-audition.mjs`) remains the way to sample
 * one scene without running the pipeline.
 *
 * @module audio/take-audition
 */

import { spawnSync } from "child_process";
import { mkdirSync } from "fs";
import { join } from "path";
import { FFMPEG_BIN, FFPROBE_BIN } from "../ffmpeg-bins.mjs";
import { parseLoudnormJson } from "./loudnorm-json.mjs";
import { measureSceneWpm } from "../tts/text-tokens.mjs";
import { assessAsrFidelity } from "../tts/asr-fidelity.mjs";

/**
 * Defaults for an audition round. `takes` is a cost dial, not a quality dial:
 * four samples already expose the spread (the 2026-11 A/B saw 1.2–1.7 LU
 * between takes of the same line), and the cap keeps a mis-typed flag from
 * turning into eight GPU batches.
 */
export const DEFAULT_TAKE_AUDITION = Object.freeze({
  takes: 4,
  minTakes: 2,
  maxTakes: 8,
  /** Duration drift beyond this share of the median disqualifies a take. */
  durationDriftLimit: 0.25,
  /** Pipeline pacing band (quality-gate.mjs): below is "too slow", above is "rushed". */
  wpmBand: Object.freeze([150, 225]),
  /** Mix of the three z-scored signals; sums to 1. */
  weights: Object.freeze({ dynamics: 0.45, punch: 0.35, fit: 0.2 }),
});

/**
 * Opt-in pipeline flag (#1654). Default OFF: the scorer has not yet passed the
 * human-preference calibration, so the production path must stay byte-for-byte
 * unchanged until the verdict. `HOOK_AUDITION=1` turns the experiment on.
 */
export const HOOK_AUDITION_ENV = "HOOK_AUDITION";
/** Take count for the opt-in pipeline audition; clamped by `resolveTakeCount`. */
export const HOOK_AUDITION_TAKES_ENV = "HOOK_AUDITION_TAKES";

/** Clamp a requested take count into the supported range. */
export function resolveTakeCount(value, config = DEFAULT_TAKE_AUDITION) {
  const n = Number(value);
  if (!Number.isFinite(n)) return config.takes;
  return Math.min(config.maxTakes, Math.max(config.minTakes, Math.round(n)));
}

/**
 * Is the treatment requested for this process? Mirrors `hookEmphasisEnabled`:
 * unset, empty/whitespace, 0, false, off and no are all OFF; any other value
 * turns it on. The explicit OFF vocabulary keeps an operator from enabling it
 * with `HOOK_AUDITION=0` or `HOOK_AUDITION=false`.
 *
 * @param {NodeJS.ProcessEnv} [env=process.env]
 * @returns {boolean}
 */
export function hookAuditionEnabled(env = process.env) {
  const raw = env[HOOK_AUDITION_ENV];
  const value = String(raw ?? "")
    .trim()
    .toLowerCase();
  if (value === "") return false;
  return !["0", "false", "off", "no"].includes(value);
}

/**
 * Resolve the pipeline audition config for a run.
 *
 * @param {NodeJS.ProcessEnv} [env=process.env]
 * @returns {{takes: number}|null} null when disabled
 */
export function resolveHookAuditionConfig(env = process.env) {
  if (!hookAuditionEnabled(env)) return null;
  return { takes: resolveTakeCount(env[HOOK_AUDITION_TAKES_ENV]) };
}

/**
 * The production convention for the first scene: `visualType` (or `refStyle`)
 * is `hook`. `name` is accepted as a fallback for hand-built scenes that omit
 * both; production scene data always carries one of the two role fields.
 *
 * @param {object} scene
 * @returns {boolean}
 */
export function isHookScene(scene) {
  if (!scene) return false;
  const role = scene.visualType ?? scene.refStyle;
  if (typeof role === "string" && role.trim().toLowerCase() === "hook") return true;
  return typeof scene.name === "string" && scene.name.trim().toLowerCase() === "hook";
}

/**
 * Clone one scene under distinct numeric ids so a batch engine samples several
 * takes in ONE call. The `id * 1000 + n` offset is the audition's long-standing
 * convention: it keeps clone ids numeric (Kaggle matches scene ids by strict
 * equality) and far away from production scene ids (1–99).
 *
 * @param {object} scene
 * @param {number} count
 * @param {number} [speed] - native speed to sample at; omitted keeps the scene's own
 * @returns {object[]}
 */
export function buildTakeClones(scene, count, speed) {
  const n = resolveTakeCount(count);
  const sampleSpeed = Number.isFinite(speed) ? speed : undefined;
  return Array.from({ length: n }, (_, i) => ({
    ...scene,
    id: Number(scene.id) * 1000 + i + 1,
    ...(sampleSpeed ? { ttsSpeed: sampleSpeed } : {}),
  }));
}

/**
 * Read EBU R128 loudness and crest factor off one take.
 *
 * Two ffmpeg passes on purpose: `loudnorm` reports integrated loudness, LRA and
 * true peak, `astats` reports peak/RMS per channel plus an Overall block. A
 * single pass cannot provide both, and re-deriving LRA from astats samples
 * would be a second implementation of the metric that already drifts elsewhere.
 *
 * @param {string} audioPath
 * @returns {{durationSec: number|null, lufs: number|null, lra: number|null, truePeakDb: number|null, crestDb: number|null, error: string|null}}
 */
export function measureTakeAcoustics(audioPath) {
  // The binary is a module constant, never a caller argument: semgrep's
  // child_process rule (and the pipeline's own no-shell rule) treats a
  // binary passed through a function parameter as a command-injection seam.
  const ffmpeg = FFMPEG_BIN;
  const out = {
    durationSec: null,
    lufs: null,
    lra: null,
    truePeakDb: null,
    crestDb: null,
    error: null,
  };

  // FFPROBE_BIN, not the `ffprobe` the TTS timer shells out to: CI has
  // ffmpeg-full installed but not on PATH, and a bare `ffprobe` there turns
  // this into "probe failed" for every take.
  try {
    const raw = spawnSync(
      FFPROBE_BIN,
      ["-i", audioPath, "-show_entries", "format=duration", "-v", "quiet", "-of", "csv=p=0"],
      { encoding: "utf-8" },
    );
    if (raw.status !== 0) throw new Error(String(raw.stderr ?? "").trim() || `exit ${raw.status}`);
    out.durationSec = Number.parseFloat(String(raw.stdout).trim());
    if (!Number.isFinite(out.durationSec)) throw new Error("unparseable duration");
  } catch (err) {
    out.error = `probe failed: ${err.message}`;
    return out;
  }

  const loud = spawnSync(
    ffmpeg,
    [
      "-hide_banner",
      "-nostats",
      "-i",
      audioPath,
      "-af",
      "loudnorm=print_format=json",
      "-f",
      "null",
      "-",
    ],
    { encoding: "utf-8" },
  );
  const parsed = parseLoudnormJson(`${loud.stdout ?? ""}${loud.stderr ?? ""}`);
  if (!parsed) {
    out.error = "loudnorm produced no JSON block";
    return out;
  }
  out.lufs = parsed.lufs;
  out.lra = parsed.lra;
  out.truePeakDb = parsed.truePeakDb;

  const stats = spawnSync(
    ffmpeg,
    ["-hide_banner", "-nostats", "-i", audioPath, "-af", "astats=metadata=0", "-f", "null", "-"],
    { encoding: "utf-8" },
  );
  const text = `${stats.stdout ?? ""}${stats.stderr ?? ""}`;
  // astats prints one block per channel, then an `Overall` block; the last
  // occurrence of each label is therefore the whole-file figure.
  const peak = lastNumber(text, /Peak level dB:\s*(-?[\d.]+)/g);
  const rms = lastNumber(text, /RMS level dB:\s*(-?[\d.]+)/g);
  if (peak !== null && rms !== null) out.crestDb = peak - rms;

  if (out.lufs === null || out.lra === null) out.error = "loudness metrics unavailable";
  return out;
}

function lastNumber(text, pattern) {
  let match;
  let value = null;
  while ((match = pattern.exec(text)) !== null) value = Number(match[1]);
  return Number.isFinite(value) ? value : null;
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function zScores(values) {
  const finite = values.filter((v) => Number.isFinite(v));
  if (finite.length < 2) return values.map(() => 0);
  const mean = finite.reduce((a, b) => a + b, 0) / finite.length;
  const variance = finite.reduce((a, b) => a + (b - mean) ** 2, 0) / finite.length;
  const sd = Math.sqrt(variance);
  if (!Number.isFinite(sd) || sd < 1e-6) return values.map(() => 0);
  return values.map((v) => (Number.isFinite(v) ? (v - mean) / sd : 0));
}

/**
 * Rank audition candidates.
 *
 * Each entry is `{index, durationSec, wpm, lufs, lra, truePeakDb, crestDb,
 * audioPath, error?}`. Entries without metrics (or with a hard-filter
 * failure) keep their place in the output but carry `disqualified` plus the
 * reason, so the report can say *why* a take was dropped instead of silently
 * shortening the list.
 *
 * @param {Array<object>} entries
 * @param {{config?: object, weights?: object}} [options]
 * @returns {{ranked: Array<object>, winner: object|null, medianDurationSec: number|null}}
 */
export function rankTakes(entries, options = {}) {
  const config = { ...DEFAULT_TAKE_AUDITION, ...(options.config ?? {}) };
  const weights = { ...config.weights, ...(options.weights ?? {}) };
  const [minWpm, maxWpm] = config.wpmBand;

  const usable = entries.filter(
    (e) => !e.error && Number.isFinite(e.durationSec) && Number.isFinite(e.lra) && !e.missing,
  );
  const med = median(usable.map((e) => e.durationSec));

  const rows = entries.map((entry) => {
    const row = { ...entry, score: null, parts: null, disqualified: null };
    if (entry.error) {
      row.disqualified = entry.error;
      return row;
    }
    if (!Number.isFinite(entry.durationSec) || !Number.isFinite(entry.lra)) {
      row.disqualified = "missing duration or LRA";
      return row;
    }
    // #1666: a take that says extra words is not a candidate at any score.
    // The pipeline gate only proves nothing is missing; a leading syllable
    // costs a 13-word hook 7% similarity and sails through at 92.9%.
    if (Array.isArray(entry.textIssues) && entry.textIssues.length > 0) {
      row.disqualified = `said something else — ${entry.textIssues
        .map((issue) => issue.detail)
        .join("; ")}`;
      return row;
    }
    if (Number.isFinite(entry.wpm) && (entry.wpm < minWpm || entry.wpm > maxWpm)) {
      row.disqualified = `pacing ${Math.round(entry.wpm)} WPM outside ${minWpm}–${maxWpm}`;
      return row;
    }
    if (med && Math.abs(entry.durationSec - med) / med > config.durationDriftLimit) {
      row.disqualified = `duration ${entry.durationSec.toFixed(2)}s drifts >${Math.round(
        config.durationDriftLimit * 100,
      )}% from median ${med.toFixed(2)}s`;
      return row;
    }
    return row;
  });

  const scored = rows.filter((r) => !r.disqualified);
  const zLra = zScores(scored.map((r) => r.lra));
  const zCrest = zScores(scored.map((r) => r.crestDb));
  scored.forEach((row, i) => {
    const fit = sortedFit(row.durationSec, med, config.durationDriftLimit);
    row.parts = { dynamics: zLra[i], punch: zCrest[i], fit };
    row.score = weights.dynamics * zLra[i] + weights.punch * zCrest[i] + weights.fit * fit;
  });

  const ranked = [...rows].sort((a, b) => {
    if (a.disqualified && !b.disqualified) return 1;
    if (b.disqualified && !a.disqualified) return -1;
    return (b.score ?? -Infinity) - (a.score ?? -Infinity);
  });

  const winner = ranked.find((r) => !r.disqualified) ?? null;
  return { ranked, winner, medianDurationSec: med };
}

/** 1 at the median, linearly down to 0 at the drift limit. */
function sortedFit(durationSec, med, limit) {
  if (!med || !Number.isFinite(durationSec)) return 0;
  const drift = Math.abs(durationSec - med) / med;
  return Math.max(0, 1 - drift / limit);
}

/**
 * Sample `takes` takes of one scene and rank them.
 *
 * All takes are requested in ONE engine call by cloning the scene under
 * distinct ids (`id*1000 + n`). That matters for cost and for fidelity:
 *
 *   - a Kaggle run is one kernel push per engine call, so N takes would
 *     otherwise mean N pushes; one batch keeps the audition in the same cost
 *     class as a normal scene batch;
 *   - a local MLX run reloads the model per call (51 s cold, 3.8 s warm in the
 *     2026-12-01 smoke), which a batch amortises;
 *   - the kernel already generates every scene from its own random seed, so a
 *     batch is exactly how the pipeline samples takes — the clones do not
 *     change the sampling behaviour.
 *
 * `generate` and `measure` are injected so the orchestration is testable
 * without a GPU (the same seam hook-emphasis uses for its loudnorm passes).
 *
 * @param {object} params
 * @param {object} params.scene - hook scene ({id, voiceover/ttsText, ...})
 * @param {{generate: (scenes: object[], dir: string) => Promise<object[]>}} params.engine
 * @param {string} params.outputDir - audition root; takes land in one subdirectory
 * @param {number} [params.takes]
 * @param {number} [params.speed] - native TTS speed to sample at; defaults to whatever
 *   the scene itself carries (`scene.ttsSpeed`). Production hooks are often
 *   compensated to 1.1–1.2 by the pacing loop, and a take sampled at 1.0 is not
 *   comparable to the take it would replace.
 * @param {(file: string) => object} [params.measure]
 * @param {(line: string) => void} [params.log]
 * @returns {Promise<{candidates: object[], ranked: object[], winner: object|null, medianDurationSec: number|null}>}
 */
export async function auditionTakes(params) {
  const {
    scene,
    engine,
    outputDir,
    takes,
    speed,
    measure = measureTakeAcoustics,
    log = () => {},
  } = params;
  const count = resolveTakeCount(takes);
  const takeDir = join(outputDir, "takes");
  mkdirSync(takeDir, { recursive: true });

  // Offset ids keep clones distinguishable in the engine's output names while
  // staying numeric (the Kaggle summary matches scene ids by strict equality).
  const clones = buildTakeClones(scene, count, speed);

  const candidates = clones.map((clone, i) => ({
    index: i + 1,
    cloneSceneId: clone.id,
    audioPath: null,
    durationSec: null,
    wpm: null,
    error: null,
  }));

  let results = [];
  try {
    results = (await engine.generate(clones, takeDir)) ?? [];
  } catch (err) {
    for (const entry of candidates) entry.error = `engine batch failed: ${err.message}`;
    log(`  batch failed — ${err.message}`);
    return { ...rankTakes(candidates), candidates };
  }

  for (const entry of candidates) {
    const res =
      results.find((r) => String(r.sceneId) === String(entry.cloneSceneId)) ??
      results[entry.index - 1];
    if (!res?.audioPath) {
      entry.error = "engine returned no audio for this take";
      log(`  take ${entry.index}: no audio`);
      continue;
    }
    entry.audioPath = res.audioPath;
    const metrics = measure(res.audioPath) ?? {};
    Object.assign(entry, {
      durationSec: metrics.durationSec ?? res.duration ?? null,
      lufs: metrics.lufs ?? null,
      lra: metrics.lra ?? null,
      truePeakDb: metrics.truePeakDb ?? null,
      crestDb: metrics.crestDb ?? null,
      error: metrics.error ?? null,
    });
    if (Number.isFinite(entry.durationSec)) {
      entry.wpm = Math.round(measureSceneWpm(scene, entry.durationSec));
    }
    log(
      `  take ${entry.index}: ${fmt(entry.durationSec)}s · ${fmt(entry.lra)} LRA · ` +
        `${fmt(entry.crestDb)} dB crest · ${entry.wpm ?? "n/a"} WPM`,
    );
  }

  const rankedResult = rankTakes(candidates);
  return { ...rankedResult, candidates };
}

/**
 * Measure and rank takes that already exist on disk.
 *
 * The generation half of the audition is the expensive half (a Kaggle kernel
 * push, or a minute of local model load), so the ranking must not be tied to
 * it: a run whose download or poll failed can still be scored, and a re-run of
 * the scorer after a weight change costs one ffmpeg pass per take.
 *
 * @param {object} params
 * @param {object} params.scene
 * @param {string[]} params.files - one audio file per take, in take order
 * @param {(file: string) => object} [params.measure]
 * @returns {{candidates: object[], ranked: object[], winner: object|null, medianDurationSec: number|null}}
 */
export function auditionExistingTakes({ scene, files, measure = measureTakeAcoustics }) {
  const candidates = files.map((file, i) => {
    const entry = {
      index: i + 1,
      cloneSceneId: Number(String(file).match(/scene-(\d+)/)?.[1] ?? NaN),
      audioPath: file,
      durationSec: null,
      wpm: null,
      error: null,
    };
    const metrics = measure(file) ?? {};
    Object.assign(entry, {
      durationSec: metrics.durationSec ?? null,
      lufs: metrics.lufs ?? null,
      lra: metrics.lra ?? null,
      truePeakDb: metrics.truePeakDb ?? null,
      crestDb: metrics.crestDb ?? null,
      error: metrics.error ?? null,
    });
    if (Number.isFinite(entry.durationSec)) {
      entry.wpm = Math.round(measureSceneWpm(scene, entry.durationSec));
    }
    return entry;
  });
  return { ...rankTakes(candidates), candidates };
}

/**
 * Verify WHAT each candidate says, then re-rank with text failures applied.
 *
 * Split from `auditionTakes` on purpose: generation and measurement must stay
 * usable without an ASR stack (CI has no whisper model, and a scorer-only
 * re-run should not pay for transcription). The caller decides whether ASR
 * runs and what an unavailable ASR means — this function only records the
 * verdict per take and reranks.
 *
 * A take whose transcript shows added onset material is disqualified, not
 * merely warned: the whole point of auditioning is to throw the bad sample
 * away while alternatives exist. ASR *failures* (no binary, no model, empty
 * transcript) never disqualify — an unverified take is a report line, and the
 * CLI decides whether that is fatal.
 *
 * @param {object} params
 * @param {{candidates: object[], ranked: object[], winner: object|null, medianDurationSec: number|null}} params.result
 * @param {object} params.scene
 * @param {(file: string, entry: object) => Promise<{ok: boolean, text?: string, errorCode?: string}>} params.transcribe
 * @param {(line: string) => void} [params.log]
 * @returns {Promise<object>} the re-ranked audition result
 */
export async function applyAsrFidelity({ result, scene, transcribe, log = () => {} }) {
  const expectedText = scene.ttsText || scene.voiceoverTts || scene.voiceover || "";
  const candidates = result.candidates ?? [];

  for (const entry of candidates) {
    if (!entry.audioPath || entry.error) continue;
    let asr;
    try {
      asr = await transcribe(entry.audioPath, entry);
    } catch (err) {
      asr = { ok: false, errorCode: `asr_error: ${err.message}` };
    }
    if (!asr?.ok) {
      entry.asr = { ok: false, errorCode: asr?.errorCode ?? "asr_failed" };
      log(`  take ${entry.index}: ASR unavailable — words not verified`);
      continue;
    }
    const fidelity = assessAsrFidelity(expectedText, asr.text);
    entry.asr = { ok: true, text: asr.text, fidelity };
    entry.textIssues = fidelity.issues;
    log(
      fidelity.ok
        ? `  take ${entry.index}: ✓ words "${asr.text}"`
        : `  take ${entry.index}: ✗ ${fidelity.issues.map((issue) => issue.detail).join("; ")}`,
    );
  }

  const ranked = rankTakes(candidates);
  return { ...ranked, candidates };
}

function fmt(value) {
  return Number.isFinite(value) ? value.toFixed(2) : "n/a";
}
