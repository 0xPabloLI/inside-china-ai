/**
 * Highlight-cut scene plan recipe (#1626).
 *
 * A highlight cut is a **plan-level** recipe for a 35–45s variant of an
 * existing pack: same topic, same assets, same first three seconds of hook.
 * It is deliberately not a new layout and not a global duration gate — the
 * renderer keeps drawing the layouts the full pack already uses; only the
 * beat selection, the per-beat voiceover budget and the tail compression
 * change. The default 60s+ policy in `meta.scenePlan` is untouched.
 *
 * Why a planner and not prose: the issue's own baseline shows the tail is the
 * problem (ERNIE 62.2s: benchmark 12.2s + caveat 9.1s + CTA 5.9s = 43.7%).
 * A recipe that only says "cut the tail" cannot be checked; this module turns
 * the recipe into a deterministic plan whose duration comes from the measured
 * TTS audio when a run exists, and from a conservative 2.0 w/s estimate when
 * it does not. `docs/video-script-writing-guide.md` carries the authoring
 * rules; this module is the machine-checkable half.
 *
 * Boundaries:
 * - No Scene Data field. Beat assignment is a CLI option, not new schema.
 * - No renderer or timeline change. The plan is an authoring artifact.
 * - No automatic publish. The A/B pair is produced and published through the
 *   normal content pipeline (HITL), not by this module.
 *
 * @module highlight-cut
 */

/** Words per second used by the writing guide for word-count budgets. */
export const WRITING_WORDS_PER_SEC = 2.5;

/**
 * Conservative duration estimate when no measured TTS audio exists. The
 * writing guide's 2.5 w/s is a *script* target; measured ERNIE audio runs at
 * ~2.27 w/s because TTS inserts pauses. Using 2.5 for duration would
 * systemically under-estimate a plan, so the planner uses 2.0 and says so.
 */
export const FALLBACK_WORDS_PER_SEC = 2.0;

/** Per-scene recording buffer the renderer adds to every TTS clip. */
export const SCENE_BUFFER_SEC = 0.5;

/**
 * The recipe, as data. `maxAudioSec` is the TTS audio budget *before* the
 * 0.5s recording buffer; the word target is derived from it and the measured
 * pace, not copied from the full pack.
 */
export const HIGHLIGHT_CUT_RECIPE = Object.freeze({
  id: "highlight-cut",
  version: 1,
  targetDurationSec: Object.freeze({ min: 35, max: 45 }),
  wordBudget: Object.freeze({ min: 85, max: 100, advisory: true }),
  sceneBufferSec: SCENE_BUFFER_SEC,
  fallbackWordsPerSec: FALLBACK_WORDS_PER_SEC,
  beats: Object.freeze({
    hook: Object.freeze({
      min: 1,
      max: 1,
      required: true,
      keepOpeningSec: 3,
      note: "First scene, first 3s unchanged: same asset, same opening line. Do not re-edit the hook.",
    }),
    demo: Object.freeze({
      min: 2,
      max: 2,
      required: true,
      note: "Two body demos. Keep their voiceover; if a demo is already shorter than 8s audio, leave it alone.",
    }),
    benchmark: Object.freeze({
      min: 0,
      max: 1,
      required: false,
      maxAudioSec: 4.5,
      note: "One number plus one comparison, or demote to a caption line. Never the full leaderboard.",
    }),
    caveat: Object.freeze({
      min: 0,
      max: 1,
      required: false,
      maxAudioSec: 3.5,
      note: "One limitation, one sentence. The 166GB-size class of fact belongs in the caption if it does not change the verdict.",
    }),
    cta: Object.freeze({
      min: 1,
      max: 1,
      required: true,
      maxAudioSec: 5.0,
      note: "One action, callback to the hook. No second ask.",
    }),
    specs: Object.freeze({
      min: 0,
      max: 0,
      required: false,
      note: "Drop the spec card; fold at most one number into the hook or the benchmark line.",
    }),
    other: Object.freeze({
      min: 0,
      max: 0,
      required: false,
      note: "Not part of the highlight skeleton.",
    }),
  }),
});

const NAME_PATTERNS = [
  [/^hook\b/i, "hook"],
  [/^spec(s|ification)?\b/i, "specs"],
  [/^bench(mark)?\b/i, "benchmark"],
  [/^(caveat|limitation|disclaimer)\b/i, "caveat"],
  [/^(cta|outro|close|ending)\b/i, "cta"],
];

function countWords(text) {
  if (typeof text !== "string" || text.trim() === "") return 0;
  return text.trim().split(/\s+/).length;
}

/** Classify each scene into the highlight skeleton's beat vocabulary. */
export function classifyScenes(scenes, beatMap = {}) {
  const list = Array.isArray(scenes) ? scenes : [];
  return list.map((scene, index) => {
    const explicit = beatMap?.[scene.id];
    if (explicit) {
      return {
        sceneId: scene.id,
        name: scene.name ?? `scene-${scene.id}`,
        beat: explicit,
        beatSource: "explicit",
      };
    }

    const name = String(scene.name ?? "");
    const byName = NAME_PATTERNS.find(([pattern]) => pattern.test(name))?.[1];
    if (byName) {
      return { sceneId: scene.id, name, beat: byName, beatSource: "name" };
    }

    if (index === 0) {
      return { sceneId: scene.id, name, beat: "hook", beatSource: "position" };
    }
    if (index === list.length - 1) {
      return { sceneId: scene.id, name, beat: "cta", beatSource: "position" };
    }
    if (
      scene.media?.type === "video" &&
      (scene.media.mediaRole === "evidence" || scene.mediaRole === "evidence")
    ) {
      return { sceneId: scene.id, name, beat: "demo", beatSource: "media" };
    }
    return { sceneId: scene.id, name, beat: "other", beatSource: "fallback" };
  });
}

function measuredMap(durations) {
  if (!durations) return null;
  if (durations instanceof Map) return durations;
  return new Map(Object.entries(durations).map(([key, value]) => [Number(key), value]));
}

function audioFor(scene, durations) {
  if (!durations) return null;
  const value = durations.get(Number(scene.id));
  return Number.isFinite(value) && value > 0 ? value : null;
}

/**
 * Audit a pack's current beat timeline. Uses measured TTS audio when every
 * scene has a duration; otherwise the conservative fallback for all scenes.
 */
export function auditScenes(scenes, opts = {}) {
  const list = Array.isArray(scenes) ? scenes : [];
  const beatMap = opts.beatMap ?? {};
  const bufferSec = opts.sceneBufferSec ?? SCENE_BUFFER_SEC;
  const durations = measuredMap(opts.durations);
  const complete = Boolean(durations) && list.every((scene) => audioFor(scene, durations) !== null);
  const classes = classifyScenes(list, beatMap);

  const rows = list.map((scene, index) => {
    const words = countWords(scene.voiceover);
    const measuredAudio = complete ? audioFor(scene, durations) : null;
    const audioSec = measuredAudio ?? words / FALLBACK_WORDS_PER_SEC;
    return {
      sceneId: scene.id,
      name: classes[index].name,
      beat: classes[index].beat,
      beatSource: classes[index].beatSource,
      words,
      audioSec,
      clipSec: audioSec + bufferSec,
      density: audioSec > 0 ? words / audioSec : 0,
    };
  });

  const measuredAudioSec = complete ? rows.reduce((sum, row) => sum + row.audioSec, 0) : null;
  const timelineSec = rows.reduce((sum, row) => sum + row.clipSec, 0);
  const wordCount = rows.reduce((sum, row) => sum + row.words, 0);
  for (const row of rows) row.sharePct = timelineSec > 0 ? (row.clipSec / timelineSec) * 100 : 0;

  // "Back half" is the second half of the scene list, not the second half of
  // the clock: the clock split is 50% by construction and cannot show whether
  // the tail is over-weighted (the ERNIE failure mode).
  const backHalfStart = Math.floor(rows.length / 2);
  const backHalfSec = rows.slice(backHalfStart).reduce((sum, row) => sum + row.clipSec, 0);

  const slowBeats = rows
    .filter((row) => row.density > 0 && row.density < 1.8)
    .map((row) => ({
      sceneId: row.sceneId,
      name: row.name,
      density: Number(row.density.toFixed(4)),
    }));

  return {
    measured: complete,
    sceneCount: rows.length,
    wordCount,
    measuredAudioSec,
    timelineSec,
    wordsPerSec: measuredAudioSec ? wordCount / measuredAudioSec : FALLBACK_WORDS_PER_SEC,
    rows,
    flags: {
      slowBeats,
      backHalfSharePct: timelineSec > 0 ? (backHalfSec / timelineSec) * 100 : 0,
      longScenes: rows.filter((row) => row.clipSec >= 10).map((row) => row.sceneId),
      tailSharePct: (() => {
        const tail = rows.filter((row) => ["benchmark", "caveat", "cta"].includes(row.beat));
        return timelineSec > 0
          ? (tail.reduce((sum, row) => sum + row.clipSec, 0) / timelineSec) * 100
          : 0;
      })(),
    },
  };
}

function beatBudget(recipe, beat) {
  return recipe.beats?.[beat] ?? recipe.beats.other;
}

function takesCompression(row, recipe) {
  const budget = beatBudget(recipe, row.beat);
  return Number.isFinite(budget.maxAudioSec) && row.audioSec > budget.maxAudioSec;
}

/**
 * Build a highlight-cut plan. `opts.keepDemoIds` overrides the default demo
 * pair; `opts.forceKeepIds` is an escape hatch used by validation tests and by
 * an author who deliberately keeps a non-skeleton beat.
 */
export function planHighlightCut(scenes, opts = {}) {
  const list = Array.isArray(scenes) ? scenes : [];
  const recipe = HIGHLIGHT_CUT_RECIPE;
  const bufferSec = opts.sceneBufferSec ?? recipe.sceneBufferSec;
  const beatMap = opts.beatMap ?? {};
  const durations = measuredMap(opts.durations);
  const complete = Boolean(durations) && list.every((scene) => audioFor(scene, durations) !== null);
  const classes = classifyScenes(list, beatMap);

  const rows = list.map((scene, index) => {
    const words = countWords(scene.voiceover);
    const measuredAudio = complete ? audioFor(scene, durations) : null;
    const audioSec = measuredAudio ?? words / FALLBACK_WORDS_PER_SEC;
    return {
      sceneId: scene.id,
      name: classes[index].name,
      beat: classes[index].beat,
      beatSource: classes[index].beatSource,
      words,
      audioSec,
      clipSec: audioSec + bufferSec,
      density: audioSec > 0 ? words / audioSec : 0,
      action: "drop",
      plannedWords: 0,
      plannedAudioSec: 0,
      plannedClipSec: 0,
      reason: "",
    };
  });

  const byBeat = (beat) => rows.filter((row) => row.beat === beat);
  const keepIds = new Set(opts.forceKeepIds ?? []);
  const hookRows = byBeat("hook");
  const ctaRows = byBeat("cta");
  const benchmarkRows = byBeat("benchmark");
  const caveatRows = byBeat("caveat");
  const demoRows = byBeat("demo");

  const hook = hookRows[0] ?? rows[0] ?? null;
  const cta = ctaRows.at(-1) ?? rows.at(-1) ?? null;
  const benchmark = benchmarkRows[0] ?? null;
  const caveat = caveatRows[0] ?? null;

  let selectedDemos;
  if (Array.isArray(opts.keepDemoIds) && opts.keepDemoIds.length > 0) {
    const wanted = new Set(opts.keepDemoIds.map(Number));
    selectedDemos = demoRows.filter((row) => wanted.has(Number(row.sceneId)));
  } else {
    selectedDemos = [...demoRows]
      .sort((a, b) => b.words - a.words || a.sceneId - b.sceneId)
      .slice(0, recipe.beats.demo.min);
  }

  const selected = new Set(
    [hook, cta, benchmark, caveat, ...selectedDemos].filter(Boolean).map((row) => row.sceneId),
  );
  for (const id of keepIds) selected.add(Number(id));

  for (const row of rows) {
    if (!selected.has(row.sceneId)) {
      row.action = "drop";
      row.reason =
        row.beat === "specs"
          ? "spec card is cut; fold at most one number into the hook or benchmark line"
          : row.beat === "demo"
            ? "only two body demos survive the cut"
            : "not part of the highlight skeleton";
      continue;
    }

    if (takesCompression(row, recipe) && row.beat !== "hook" && row.beat !== "demo") {
      const budget = beatBudget(recipe, row.beat);
      const rate = complete ? row.words / row.audioSec : recipe.fallbackWordsPerSec;
      const plannedWords = Math.max(1, Math.floor(budget.maxAudioSec * rate));
      row.action = "compress";
      row.plannedWords = plannedWords;
      row.plannedAudioSec = plannedWords / rate;
      row.plannedClipSec = row.plannedAudioSec + bufferSec;
      row.reason = `${row.words} → ${plannedWords} words (${rate.toFixed(2)} w/s); rewrite to one line`;
      continue;
    }

    row.action = "keep";
    row.plannedWords = row.words;
    row.plannedAudioSec = row.audioSec;
    row.plannedClipSec = row.clipSec;
    row.reason = row.beat === "hook" ? "first 3s unchanged" : "keep voiceover and asset";
  }

  const kept = rows.filter((row) => row.action !== "drop");
  const totals = {
    durationSec: kept.reduce((sum, row) => sum + row.plannedClipSec, 0),
    words: kept.reduce((sum, row) => sum + row.plannedWords, 0),
    demoCount: kept.filter((row) => row.beat === "demo").length,
    keptScenes: kept.length,
    droppedScenes: rows.length - kept.length,
  };

  const plan = {
    slug: opts.slug ?? null,
    recipeId: recipe.id,
    recipeVersion: recipe.version,
    targetDurationSec: opts.targetDurationSec ?? recipe.targetDurationSec,
    wordBudget: recipe.wordBudget,
    measured: complete,
    rows,
    totals,
    createdAt: opts.createdAt ?? new Date().toISOString(),
  };

  const verdict = validateHighlightPlan(plan);
  plan.ok = verdict.ok;
  plan.errors = verdict.errors;
  plan.warnings = verdict.warnings;
  return plan;
}

/** Validate a plan against the recipe. Pure; safe to call twice. */
export function validateHighlightPlan(plan) {
  const errors = [];
  const warnings = [];
  if (!plan || !Array.isArray(plan.rows)) {
    return { ok: false, errors: ["plan has no rows"], warnings };
  }

  const kept = plan.rows.filter((row) => row.action !== "drop");
  const hooks = kept.filter((row) => row.beat === "hook");
  const demos = kept.filter((row) => row.beat === "demo");
  const specs = kept.filter((row) => row.beat === "specs");
  const benchmarks = kept.filter((row) => row.beat === "benchmark");
  const caveats = kept.filter((row) => row.beat === "caveat");
  const ctas = kept.filter((row) => row.beat === "cta");

  if (hooks.length !== 1) errors.push(`plan needs exactly one hook, found ${hooks.length}`);
  if (kept[0] !== hooks[0]) errors.push("the hook must be the first kept scene");
  if (demos.length < 2) errors.push(`plan needs at least two demos, found ${demos.length}`);
  if (demos.length > 2)
    errors.push(`plan keeps more than two demos: ${demos.map((row) => row.name).join(", ")}`);
  if (specs.length > 0)
    errors.push(`specs beat must be dropped, kept: ${specs.map((row) => row.name).join(", ")}`);
  if (benchmarks.length > 1) errors.push("plan keeps more than one benchmark beat");
  if (caveats.length > 1) errors.push("plan keeps more than one caveat beat");
  if (ctas.length !== 1) errors.push(`plan needs exactly one CTA, found ${ctas.length}`);

  for (const row of kept) {
    const budget = HIGHLIGHT_CUT_RECIPE.beats[row.beat];
    if (Number.isFinite(budget?.maxAudioSec) && row.plannedAudioSec > budget.maxAudioSec + 1e-9) {
      errors.push(
        `${row.name}: ${row.plannedAudioSec.toFixed(2)}s audio exceeds ${budget.maxAudioSec}s`,
      );
    }
  }

  const { min, max } = plan.targetDurationSec ?? HIGHLIGHT_CUT_RECIPE.targetDurationSec;
  if (plan.totals.durationSec < min || plan.totals.durationSec > max) {
    errors.push(`plan is ${plan.totals.durationSec.toFixed(1)}s, outside ${min}-${max}s`);
  }

  const budget = plan.wordBudget ?? HIGHLIGHT_CUT_RECIPE.wordBudget;
  if (plan.totals.words < budget.min || plan.totals.words > budget.max) {
    warnings.push(
      `word budget ${budget.min}-${budget.max} is advisory: plan has ${plan.totals.words} words; ` +
        "measured TTS pace is slower than the 2.5 w/s writing rate, so duration is the gate",
    );
  }
  if (!plan.measured) {
    warnings.push("no measured TTS durations; duration uses the conservative 2.0 w/s estimate");
  }

  return { ok: errors.length === 0, errors, warnings };
}
