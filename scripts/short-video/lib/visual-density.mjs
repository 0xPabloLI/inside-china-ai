/**
 * Visual density for culture / entertainment packs (#1746).
 *
 * The 2026-12-04 microdrama-governance film passed every gate with two motion
 * clips and three stills in 47.5s. `checkMediaDensity` only asks whether a
 * picture exists; this contract asks whether a culture story has enough real
 * shots and cutting rhythm to feel like its subject.
 *
 * `meta.visualDensity` is opt-in, but a new culture / entertainment pack must
 * declare it. Legacy packs without the field (and without a culture signal)
 * stay untouched.
 *
 *   visualDensity: {
 *     kind: "microdrama",
 *     minDistinctMotionClips: 8,
 *     maxStillRuntimeShare: 0.30,
 *     maxShotSec: 3.0,
 *     minCutsPer15s: 4,
 *     allowedStillReasons: ["official-document", "meeting-photo", "quote-card"],
 *     categoryPool: ["rebirth", "revenge", "sweet-romance", "time-travel"],
 *     clips: [
 *       { scene: 1, source: "BV19kGn67EWw 42.0-46.8", category: "CEO romance",
 *         startSec: 42.0, endSec: 46.8, montage: true },
 *       { scene: 1, source: "BV1ifoPBmEsx 31.0-35.8", category: "rebirth",
 *         startSec: 31.0, endSec: 35.8, montage: true },
 *       { scene: 6, source: "BV1Dr421n7kJ 18.5-23.0", category: "time-travel",
 *         startSec: 18.5, endSec: 23.0 },
 *     ],
 *     stills: [
 *       { scene: 2, reason: "meeting-photo" },
 *     ],
 *   }
 *
 * A clip row is one cut. A 6-9 panel trope wall is therefore 6-9 rows that all
 * point at the same scene; `source` is the distinct source video, so repeating
 * the same source never inflates `distinct`. `maxShotSec` applies only to rows
 * marked `montage: true` — a single official clip may be longer. `stills` only
 * declares why a still is acceptable; every still runtime still counts toward
 * `maxStillRuntimeShare`, so a wall of official documents cannot pass.
 */
import { getPlatformProfile } from "./platforms/index.mjs";

const WPS = getPlatformProfile("tiktok").thresholds.voiceoverEstimateWps;

const DEFAULTS = {
  minDistinctMotionClips: 8,
  maxStillRuntimeShare: 0.3,
  maxShotSec: 3,
  minCutsPer15s: 4,
  allowedStillReasons: ["official-document", "meeting-photo", "quote-card"],
  categoryPool: ["rebirth", "revenge", "sweet-romance", "time-travel", "CEO-romance"],
};

const CATEGORY_RE = /^(culture|entertainment|culture-entertainment|culture_entertainment)$/i;
const STORY_TYPE_RE =
  /\b(microdrama|short[- ]drama|film|movie|tv[- ]series|variety[- ]show|entertainment|celebrity)\b/i;

const CATEGORY = "Media";

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function fmt(value) {
  return Number(value.toFixed(1)).toString();
}

export function isCulturePack(meta = {}) {
  return cultureSignal(meta).length > 0;
}

function cultureSignal(meta = {}) {
  const category = typeof meta?.contentCategory === "string" ? meta.contentCategory.trim() : "";
  const storyType = [meta?.storyType, meta?.storySpine?.storyType]
    .filter((value) => typeof value === "string")
    .join(" ")
    .trim();
  const signals = [];
  if (CATEGORY_RE.test(category)) signals.push(`contentCategory "${category}"`);
  if (STORY_TYPE_RE.test(storyType)) signals.push(`storyType "${storyType}"`);
  return signals;
}

function fail(check, detail, fix) {
  return { level: "fail", category: CATEGORY, check, detail, fix };
}

function pass(check, detail) {
  return { level: "pass", category: CATEGORY, check, detail };
}

function numberSetting(spec, key, fallback) {
  const value = spec[key];
  if (value === undefined) return { value: fallback };
  if (!Number.isFinite(value)) {
    return { error: `${key} must be a finite number, got ${JSON.stringify(value)}` };
  }
  return { value };
}

function sceneDuration(scene, measured) {
  const row = measured.get(scene?.id);
  if (row !== undefined) return row;
  const words =
    typeof scene?.voiceover === "string" ? scene.voiceover.split(/\s+/).filter(Boolean).length : 0;
  return words > 0 ? words / WPS : 0;
}

export function checkVisualDensity(scenes, meta = {}, opts = {}) {
  const spec = meta?.visualDensity;

  if (spec === undefined || spec === null) {
    if (isCulturePack(meta)) {
      return [
        fail(
          "Visual density is declared for a culture story",
          `contentCategory "${meta?.contentCategory ?? ""}" / storyType "${meta?.storySpine?.storyType ?? meta?.storyType ?? ""}" needs meta.visualDensity`,
          "Declare visualDensity with at least 8 distinct motion clips (or a kind-specific minimum), a trope-wall clip map, and allowed still reasons.",
        ),
      ];
    }
    return [];
  }

  if (!isPlainObject(spec)) {
    return [
      fail(
        "Visual density is an object",
        `meta.visualDensity must be an object, got ${typeof spec}`,
        "Declare `visualDensity: { clips: [...], stills: [...] }`, or drop the field for a non-culture pack.",
      ),
    ];
  }

  const results = [];
  const minDistinct = numberSetting(
    spec,
    "minDistinctMotionClips",
    DEFAULTS.minDistinctMotionClips,
  );
  const maxStillShare = numberSetting(spec, "maxStillRuntimeShare", DEFAULTS.maxStillRuntimeShare);
  const maxShotSec = numberSetting(spec, "maxShotSec", DEFAULTS.maxShotSec);
  const minCutsPer15 = numberSetting(spec, "minCutsPer15s", DEFAULTS.minCutsPer15s);

  for (const [key, setting] of Object.entries({
    minDistinctMotionClips: minDistinct,
    maxStillRuntimeShare: maxStillShare,
    maxShotSec,
    minCutsPer15s: minCutsPer15,
  })) {
    if (setting.error) {
      results.push(
        fail(`Visual density ${key} is a number`, setting.error, `Use a finite number for ${key}.`),
      );
    }
  }
  if (results.length > 0) return results;

  if (minDistinct.value < 2) {
    results.push(
      fail(
        "Visual density minimum is meaningful",
        `minDistinctMotionClips is ${minDistinct.value}; a montage needs at least 2`,
        "Set minDistinctMotionClips to 8 for a 45-60s culture pack, or lower it only with a source note.",
      ),
    );
  }
  if (maxStillShare.value < 0 || maxStillShare.value > 1) {
    results.push(
      fail(
        "Visual density still share is a fraction",
        `maxStillRuntimeShare is ${maxStillShare.value}; use 0-1`,
        "Set maxStillRuntimeShare to 0.30 (30%) or a tighter share.",
      ),
    );
  }
  if (maxShotSec.value <= 0) {
    results.push(
      fail(
        "Visual density shot cap is positive",
        `maxShotSec is ${maxShotSec.value}`,
        "Set maxShotSec to 3.0 for montage beats.",
      ),
    );
  }
  if (minCutsPer15.value <= 0) {
    results.push(
      fail(
        "Visual density cut rate is positive",
        `minCutsPer15s is ${minCutsPer15.value}`,
        "Set minCutsPer15s to 4.",
      ),
    );
  }
  if (results.length > 0) return results;

  const rows = Array.isArray(scenes) ? scenes : [];
  const sceneById = new Map(
    rows.filter((scene) => scene?.id != null).map((scene) => [scene.id, scene]),
  );
  const allowedReasons = new Set(
    Array.isArray(spec.allowedStillReasons)
      ? spec.allowedStillReasons.filter((reason) => typeof reason === "string" && reason.trim())
      : DEFAULTS.allowedStillReasons,
  );

  const clipRows = Array.isArray(spec.clips) ? spec.clips : [];
  if (clipRows.length === 0) {
    results.push(
      fail(
        "Visual density declares its clips",
        "meta.visualDensity.clips is missing or empty",
        "List every real cut as { scene, source, startSec, endSec, montage }. A 6-9 panel trope wall is 6-9 rows.",
      ),
    );
    return results;
  }

  const rowsPerScene = new Map();
  for (const row of clipRows) {
    if (!isPlainObject(row)) continue;
    const key = row.scene;
    rowsPerScene.set(key, (rowsPerScene.get(key) ?? 0) + 1);
  }

  const sources = new Set();
  for (const [index, row] of clipRows.entries()) {
    const label = `clip ${index + 1}`;
    if (!isPlainObject(row)) {
      results.push(
        fail(
          `Visual density ${label} is an object`,
          `got ${typeof row}`,
          'Use { scene: <id>, source: "<clip id>", startSec, endSec }.',
        ),
      );
      continue;
    }

    const scene = sceneById.get(row.scene);
    if (!scene || scene.media?.type !== "video") {
      results.push(
        fail(
          "Visual density clip points at a motion scene",
          `${label} points at scene ${JSON.stringify(row.scene)}, which does not exist or has no video media`,
          'Point each clip at a scene whose media.type is "video".',
        ),
      );
    }

    let source = typeof row.source === "string" ? row.source.trim() : "";
    if (!source && scene && rowsPerScene.get(row.scene) === 1) {
      source = String(scene.media?.sourceUrl ?? scene.media?.path ?? "").trim();
    }
    if (!source) {
      results.push(
        fail(
          "Visual density clip names its source",
          `${label} has no source; a reused still or unnamed file cannot count as a distinct clip`,
          "Give every row a source id (URL, BV id or file name). Rows from one source count once.",
        ),
      );
    } else {
      sources.add(source.toLowerCase());
    }

    const start = Number(row.startSec);
    const end = Number(row.endSec);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
      results.push(
        fail(
          "Visual density clip has a real shot length",
          `${label} startSec=${JSON.stringify(row.startSec)} endSec=${JSON.stringify(row.endSec)}`,
          "Set startSec/endSec to the actual source window, end > start.",
        ),
      );
      continue;
    }

    if (row.montage === true && end - start > maxShotSec.value + 1e-6) {
      results.push(
        fail(
          `Visual density montage shot ≤${fmt(maxShotSec.value)}s`,
          `${label} is ${fmt(end - start)}s (${source || "unnamed"}); montage beats cap at ${fmt(maxShotSec.value)}s`,
          `Trim this beat to ${fmt(maxShotSec.value)}s or less, or mark a single official clip as montage: false.`,
        ),
      );
    }
  }

  const stillRows = Array.isArray(spec.stills) ? spec.stills : [];
  const exemptStills = new Set();
  for (const [index, row] of stillRows.entries()) {
    const label = `still ${index + 1}`;
    if (!isPlainObject(row)) {
      results.push(
        fail(
          `Visual density ${label} is an object`,
          `got ${typeof row}`,
          'Use { scene: <id>, reason: "meeting-photo" }.',
        ),
      );
      continue;
    }
    const scene = sceneById.get(row.scene);
    if (!scene || scene.media?.type !== "image") {
      results.push(
        fail(
          "Visual density still points at an image scene",
          `${label} points at scene ${JSON.stringify(row.scene)}, which does not exist or is not an image`,
          "Only an image scene can be declared as an allowed still.",
        ),
      );
      continue;
    }
    const reason = typeof row.reason === "string" ? row.reason.trim() : "";
    if (!allowedReasons.has(reason)) {
      results.push(
        fail(
          "Visual density still reason is allowed",
          `${label} reason "${reason}" is not in [${[...allowedReasons].join(", ")}]`,
          "Use official-document / meeting-photo / quote-card, or supply the still as motion.",
        ),
      );
      continue;
    }
    exemptStills.add(scene.id);
  }

  const stillScenes = rows.filter((scene) => scene?.media?.type === "image");
  const unallowedStills = stillScenes.filter((scene) => !exemptStills.has(scene.id));
  if (unallowedStills.length > 0) {
    results.push(
      fail(
        "Visual density stills have an allowed reason",
        `scenes ${unallowedStills.map((scene) => scene.id).join(", ")} are stills without an allowed reason`,
        "Declare each still in `stills` as official-document / meeting-photo / quote-card, or replace it with a motion clip.",
      ),
    );
  }

  const measured = new Map();
  for (const row of Array.isArray(opts.sceneDurations) ? opts.sceneDurations : []) {
    if (row && Number.isFinite(row.duration) && row.sceneId != null) {
      measured.set(row.sceneId, row.duration);
    }
  }

  let totalSec = 0;
  for (const scene of rows) totalSec += sceneDuration(scene, measured);
  if (!(totalSec > 0)) {
    const planned = Number(meta?.scenePlan?.maxDurationSec);
    totalSec = Number.isFinite(planned) && planned > 0 ? planned : 0;
  }
  if (!(totalSec > 0)) {
    results.push(
      fail(
        "Visual density can measure the runtime",
        "no scene durations and no scenePlan.maxDurationSec",
        "Give scenes voiceover text (pre-TTS estimate) or declare scenePlan.maxDurationSec.",
      ),
    );
    return results;
  }

  let stillRuntime = 0;
  for (const scene of stillScenes) {
    stillRuntime += sceneDuration(scene, measured);
  }

  const distinct = sources.size;
  const cuts = clipRows.length;
  const stillShare = stillRuntime / totalSec;
  const cutsPer15 = (cuts / totalSec) * 15;

  if (distinct < minDistinct.value) {
    const need = minDistinct.value - distinct;
    const pool = Array.isArray(spec.categoryPool)
      ? spec.categoryPool.filter((item) => typeof item === "string" && item.trim())
      : DEFAULTS.categoryPool;
    results.push(
      fail(
        `Visual density has ≥${minDistinct.value} distinct motion clips`,
        `need ${need} more distinct motion clips (have ${distinct}, need ${minDistinct.value}); next categories: ${pool.join(" / ")}`,
        "Add real clips from the missing categories, not another crop of the same source or a still with a move.",
      ),
    );
  }

  if (stillShare > maxStillShare.value + 1e-9) {
    results.push(
      fail(
        `Visual density still runtime ≤${fmt(maxStillShare.value * 100)}%`,
        `still runtime ${fmt(stillShare * 100)}% (${fmt(stillRuntime)}s of ${fmt(totalSec)}s) exceeds ${fmt(maxStillShare.value * 100)}%`,
        "Convert the weakest still to a motion clip. An allowed reason explains a still; it does not exempt it from the 30% cap.",
      ),
    );
  }

  if (cutsPer15 < minCutsPer15.value - 1e-9) {
    const needed = Math.ceil((minCutsPer15.value * totalSec) / 15);
    results.push(
      fail(
        `Visual density cuts ≥${fmt(minCutsPer15.value)} per 15s`,
        `${fmt(cutsPer15)} cuts/15s in ${fmt(totalSec)}s; need ${needed} cuts (have ${cuts})`,
        "Build the trope wall as 6-9 short panels and add individual beats; a long single clip does not add cuts.",
      ),
    );
  }

  if (results.length === 0) {
    results.push(
      pass(
        "Visual density matches the culture contract",
        `${distinct} distinct motion clips, ${cuts} cuts in ${fmt(totalSec)}s (${fmt(cutsPer15)} cuts/15s), still runtime ${fmt(stillShare * 100)}%`,
      ),
    );
  }
  return results;
}
