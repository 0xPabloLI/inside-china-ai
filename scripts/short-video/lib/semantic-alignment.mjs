/**
 * Semantic alignment contract (#1812).
 *
 * `timeline-qa` and `text-align.py` prove that a subtitle matches the sound.
 * They say nothing about whether the line and the picture are about the same
 * thing. The v7 Shenzhen contest cut reused v5 live footage and v6 AI shots on
 * a new time axis, and "午饭从天上来" landed on a Huaqiangbei circuit-board
 * street: every timing check was green because the picture was never part of
 * the measurement.
 *
 * This check makes the producer declare, per visual scene, what the line says
 * (`semanticIntent`), what the shot actually shows (`visualAction`), and the
 * shared noun phrase that lets a reader see both describe one event
 * (`semanticAnchor`). It is a form check, not a meaning check: it cannot prove
 * the anchor is honest, but it can stop the declaration that has no anchor at
 * all, the copy-pasted pair, and the clip that was reused without a reviewer.
 *
 * Song cuts (`meta.songCut: true`) additionally carry `lyric-shot-map.json`,
 * one row per sung line with its shot id, time range and reason, plus the
 * blind-review record. A song cut without that file cannot pass preflight.
 *
 * Rollout: song cuts and packs that opt in (`meta.semanticAlignmentGate: true`)
 * fail closed; other packs created before the boundary are untouched, and new
 * packs get one advisory row until the backlog ticket migrates them.
 */

import { existsSync, readFileSync } from "fs";
import { join } from "path";

const SEMANTIC_ALIGNMENT_GATE_DATE = "2026-12-07";

const MATCH_MODES = new Set(["literal", "contextual", "neutral"]);
const MIN_FIELD_CHARS = 4;
const MIN_REASON_CHARS = 12;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}/;

const FIELD_KEYS = [
  "semanticIntent",
  "visualAction",
  "semanticAnchor",
  "semanticMatch",
  "matchReason",
  "neutralReason",
  "reusedFrom",
];

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function nonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function shown(value) {
  if (typeof value === "string") return JSON.stringify(value);
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

// Punctuation, spaces and symbols are noise for anchor matching; CJK has no
// word boundaries, so a normalized substring is the only honest test.
function normalize(value) {
  return String(value)
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]/gu, "");
}

function visibleChars(value) {
  return normalize(value).length;
}

function containsPhrase(haystack, needle) {
  const target = normalize(needle);
  if (!target) return false;
  return normalize(haystack).includes(target);
}

/**
 * A scene is "visual" when the renderer will put a picture behind the line:
 * a bound media object, or a chart/candle surface drawn by Remotion.
 */
function sceneRendersVisual(scene) {
  if (!isPlainObject(scene)) return false;
  if (isPlainObject(scene.media)) return true;
  return scene.visualType === "chart" || Boolean(scene.chart);
}

function lyricTextFor(scene) {
  if (nonEmptyString(scene?.lyricLine)) return scene.lyricLine.trim();
  if (nonEmptyString(scene?.voiceover)) return scene.voiceover.trim();
  return null;
}

function checkOneScene(scene, { strict }) {
  const results = [];
  const prefix = `Semantic alignment: Scene ${scene.id}`;
  const declared = FIELD_KEYS.some((key) => hasOwn(scene, key));
  if (!declared) return { results, declared: false };

  const intent = scene.semanticIntent;
  const visual = scene.visualAction;
  const hasIntent = nonEmptyString(intent);
  const hasVisual = nonEmptyString(visual);

  if (!hasIntent) {
    results.push({
      level: "fail",
      category: "Semantic",
      check: `${prefix} semanticIntent is required`,
      detail:
        "a visual scene must say what the line is claiming before the picture can be checked against it",
      fix: "Add scene.semanticIntent (one sentence, the claim the viewer should take from this line).",
    });
  } else if (visibleChars(intent) < MIN_FIELD_CHARS) {
    results.push({
      level: "fail",
      category: "Semantic",
      check: `${prefix} semanticIntent is too short to review`,
      detail: `semanticIntent has ${visibleChars(intent)} visible characters; a label cannot be matched to a shot`,
      fix: "Write the claim as a sentence a reviewer can disagree with.",
    });
  }

  if (!hasVisual) {
    results.push({
      level: "fail",
      category: "Semantic",
      check: `${prefix} visualAction is required`,
      detail:
        "a visual scene must say what the shot actually shows, not leave the field to be inferred",
      fix: "Add scene.visualAction (what is happening on screen in this shot).",
    });
  } else if (visibleChars(visual) < MIN_FIELD_CHARS) {
    results.push({
      level: "fail",
      category: "Semantic",
      check: `${prefix} visualAction is too short to review`,
      detail: `visualAction has ${visibleChars(visual)} visible characters; the shot is still unreadable to the gate`,
      fix: "Describe the action in the shot, not the asset type.",
    });
  }

  if (hasIntent && hasVisual && normalize(intent) === normalize(visual)) {
    results.push({
      level: "fail",
      category: "Semantic",
      check: `${prefix} intent and visual are not the same sentence`,
      detail:
        "semanticIntent and visualAction are byte-identical; a claim restated as its own picture proves nothing",
      fix: "Describe the line on one side and the actual shot on the other, then name the shared anchor.",
    });
  }

  const mode = scene.semanticMatch ?? "literal";
  if (!MATCH_MODES.has(mode)) {
    results.push({
      level: "fail",
      category: "Semantic",
      check: `${prefix} semanticMatch is known`,
      detail: `semanticMatch must be one of ${[...MATCH_MODES].join(", ")}; got ${shown(scene.semanticMatch)}`,
      fix: 'Use "literal" (same event), "contextual" (declared relation) or "neutral" (B-roll that carries no claim).',
    });
    return { results, declared: true };
  }

  const anchor = scene.semanticAnchor;
  const hasAnchor = nonEmptyString(anchor);

  if (mode === "literal") {
    if (!hasAnchor) {
      results.push({
        level: "fail",
        category: "Semantic",
        check: `${prefix} literal match needs a semanticAnchor`,
        detail:
          "no shared noun phrase is declared, so the line and the shot cannot be shown to describe one event (the v7 failure was exactly this shape)",
        fix: "Add scene.semanticAnchor: the noun phrase that appears in both semanticIntent and visualAction.",
      });
    } else if (hasIntent && hasVisual) {
      const inIntent = containsPhrase(intent, anchor);
      const inVisual = containsPhrase(visual, anchor);
      if (!inIntent || !inVisual) {
        results.push({
          level: "fail",
          category: "Semantic",
          check: `${prefix} semanticAnchor appears in both fields`,
          detail: `anchor ${shown(anchor)} is ${inIntent ? "" : "not "}in semanticIntent and ${inVisual ? "" : "not "}in visualAction — the line and the shot are about different things`,
          fix: "Replace the shot with one that carries the line, or declare semanticMatch:neutral with a reason if this is intentional B-roll.",
        });
      } else if (strict) {
        results.push({
          level: "pass",
          category: "Semantic",
          check: `${prefix} literal match`,
          detail: `anchor ${shown(anchor)} appears in both the line and the shot`,
        });
      }
    }
  }

  if (mode === "contextual") {
    if (!hasAnchor) {
      results.push({
        level: "fail",
        category: "Semantic",
        check: `${prefix} contextual match needs a semanticAnchor`,
        detail: "a declared relation still needs the noun phrase it relates",
        fix: "Add scene.semanticAnchor, or use semanticMatch:neutral for a shot that carries no claim.",
      });
    } else if (
      hasIntent &&
      hasVisual &&
      !containsPhrase(intent, anchor) &&
      !containsPhrase(visual, anchor)
    ) {
      results.push({
        level: "fail",
        category: "Semantic",
        check: `${prefix} contextual anchor is present on one side`,
        detail: `anchor ${shown(anchor)} appears in neither semanticIntent nor visualAction`,
        fix: "Use the phrase the two fields actually share (symbol, place, product), or switch to neutral with a reason.",
      });
    }
    if (!nonEmptyString(scene.matchReason) || visibleChars(scene.matchReason) < MIN_REASON_CHARS) {
      results.push({
        level: "fail",
        category: "Semantic",
        check: `${prefix} contextual match carries a reason`,
        detail:
          "a contextual relation is an editorial claim; it must say why the shot supports the line",
        fix: "Add scene.matchReason (e.g. 'same factory floor, different robot arm' — the relation the gate cannot measure).",
      });
    } else if (strict) {
      results.push({
        level: "warn",
        category: "Semantic",
        check: `${prefix} contextual match is asserted, not measured`,
        detail: `anchor ${shown(anchor)} is present, but the relation rests on the declared reason`,
        fix: "A reviewer must read matchReason against the shot; prefer literal matching when the footage allows it.",
      });
    }
  }

  if (mode === "neutral") {
    if (
      !nonEmptyString(scene.neutralReason) ||
      visibleChars(scene.neutralReason) < MIN_REASON_CHARS
    ) {
      results.push({
        level: "fail",
        category: "Semantic",
        check: `${prefix} neutral shot carries a reason`,
        detail:
          "neutral B-roll is the allowed fallback, but only when the producer says why the line has no matching picture",
        fix: "Add scene.neutralReason (what the shot does for the cut, and why no claim-bearing shot exists).",
      });
    } else if (strict) {
      results.push({
        level: "pass",
        category: "Semantic",
        check: `${prefix} neutral B-roll declared`,
        detail: "the shot carries no claim, and the producer said so",
      });
    }
  }

  if (hasOwn(scene, "reusedFrom")) {
    const reuse = scene.reusedFrom;
    if (!isPlainObject(reuse)) {
      results.push({
        level: "fail",
        category: "Semantic",
        check: `${prefix} reusedFrom is an object`,
        detail: `reusedFrom must record the origin clip and its review; got ${shown(reuse)}`,
        fix: "Write { origin, reviewer, reviewedAt } for a clip reused from another cut.",
      });
    } else {
      const missing = ["origin", "reviewer", "reviewedAt"].filter(
        (key) => !nonEmptyString(reuse[key]),
      );
      if (missing.length > 0) {
        results.push({
          level: "fail",
          category: "Semantic",
          check: `${prefix} reused clip was re-reviewed on this timeline`,
          detail: `reusedFrom is missing ${missing.join(", ")}; a reused shot keeps its old match unless someone re-declares it`,
          fix: "Record origin (pack/scene/run), the reviewer and the ISO date this cut re-checked the shot against the new line.",
        });
      } else if (!ISO_DATE.test(reuse.reviewedAt)) {
        results.push({
          level: "fail",
          category: "Semantic",
          check: `${prefix} reusedFrom.reviewedAt is an ISO date`,
          detail: `reviewedAt must start with YYYY-MM-DD; got ${shown(reuse.reviewedAt)}`,
          fix: "Write the review date as 2026-12-07 (or a full ISO timestamp).",
        });
      }
    }
  }

  return { results, declared: true };
}

/**
 * @param {Array<Record<string, any>>} scenes
 * @param {{ meta?: Record<string, any> | null, contentDirAbs?: string | null }} [opts]
 * @returns {Array<{level: "pass"|"warn"|"fail", category: string, check: string, detail?: string, fix?: string}>}
 */
export function checkSemanticAlignment(scenes, { meta = null, contentDirAbs = null } = {}) {
  const results = [];
  const songCut = meta?.songCut === true;
  const explicit = meta?.semanticAlignmentGate;
  const activated =
    songCut ||
    explicit === true ||
    (explicit !== false &&
      typeof meta?.createdAt === "string" &&
      meta.createdAt >= SEMANTIC_ALIGNMENT_GATE_DATE);
  const strict = songCut || explicit === true;
  let undeclaredScenes = 0;
  let declaredScenes = 0;

  for (const scene of scenes ?? []) {
    if (!sceneRendersVisual(scene)) continue;
    const { results: sceneResults, declared } = checkOneScene(scene, { strict });
    if (!declared) {
      if (strict) {
        sceneResults.push({
          level: "fail",
          category: "Semantic",
          check: `Semantic alignment: Scene ${scene.id} declaration is required`,
          detail:
            "this pack renders pictures, so every visual scene must say what the line claims, what the shot shows, and the shared anchor",
          fix: "Add semanticIntent + visualAction (+ semanticAnchor, or semanticMatch:neutral with neutralReason) to the scene.",
        });
      } else if (activated) {
        undeclaredScenes += 1;
      }
      results.push(...sceneResults);
      continue;
    }
    declaredScenes += 1;
    results.push(...sceneResults);
  }

  if (undeclaredScenes > 0) {
    results.push({
      level: "warn",
      category: "Semantic",
      check: "Semantic alignment fields are not declared (advisory for this pack)",
      detail: `${undeclaredScenes} visual scene(s) carry no semanticIntent/visualAction; legacy packs are report-only until the backlog migration`,
      fix: "Declare the pair (and an anchor) when the pack is next edited; song cuts already fail closed.",
    });
  }

  if (declaredScenes > 0) {
    results.push({
      level: "pass",
      category: "Semantic",
      check: "Semantic alignment declarations",
      detail: `${declaredScenes} visual scene(s) declare intent, action and match mode`,
    });
  }

  if (songCut) {
    // The map lives next to scene-data. Preflight always passes the pack
    // directory; a direct API call without it cannot read the file, and must
    // say so instead of passing as if the map were verified.
    results.push(
      ...(contentDirAbs
        ? checkLyricShotMap(scenes, { contentDirAbs })
        : [
            {
              level: "warn",
              category: "Semantic",
              check: "Lyric shot map is not checked in this context",
              detail: "no pack directory was passed, so lyric-shot-map.json could not be read",
              fix: "Run verify-video.mjs --pre --content <pack> (preflight passes the pack directory).",
            },
          ]),
    );
  }

  return results;
}

/**
 * Pure shape/coverage check for `lyric-shot-map.json`. Kept separate from the
 * file read so tests and the builder share one validator.
 */
export function validateLyricShotMap(map, scenes) {
  const results = [];
  const prefix = "Lyric shot map";

  if (!isPlainObject(map)) {
    return [
      {
        level: "fail",
        category: "Semantic",
        check: `${prefix} is an object`,
        detail: `lyric-shot-map.json must be a JSON object; got ${shown(map)}`,
        fix: "Run scripts/short-video/lyric-shot-map.mjs --write, then fill the review block.",
      },
    ];
  }

  if (map.version !== 1) {
    results.push({
      level: "fail",
      category: "Semantic",
      check: `${prefix} version is 1`,
      detail: `expected version:1; got ${shown(map.version)}`,
      fix: "Use the current builder output (scripts/short-video/lyric-shot-map.mjs).",
    });
  }

  const entries = Array.isArray(map.lines) ? map.lines : null;
  if (!entries || entries.length === 0) {
    return [
      ...results,
      {
        level: "fail",
        category: "Semantic",
        check: `${prefix} has one row per sung line`,
        detail: "lines[] is missing or empty; a song cut cannot be checked against an empty map",
        fix: "Build the map from scene-data, then add the blind-review record.",
      },
    ];
  }

  const lyricScenes = (scenes ?? []).filter((scene) => lyricTextFor(scene));
  const expected = new Map(lyricScenes.map((scene) => [scene.id, lyricTextFor(scene)]));
  const seen = new Set();

  for (const entry of entries) {
    if (!isPlainObject(entry)) {
      results.push({
        level: "fail",
        category: "Semantic",
        check: `${prefix} row is an object`,
        detail: `entry ${shown(entry)} is not an object`,
        fix: "Each row needs line, sceneId, startSec, endSec, anchor and reason.",
      });
      continue;
    }
    const row = `Scene ${shown(entry.sceneId)}`;

    if (!Number.isInteger(entry.sceneId)) {
      results.push({
        level: "fail",
        category: "Semantic",
        check: `${prefix} row names a scene id`,
        detail: `sceneId must be an integer; got ${shown(entry.sceneId)}`,
        fix: "Use the scene id from scene-data.mjs.",
      });
      continue;
    }
    if (seen.has(entry.sceneId)) {
      results.push({
        level: "fail",
        category: "Semantic",
        check: `${prefix} ${row} appears once`,
        detail: "the same scene has more than one row, so coverage and reason are ambiguous",
        fix: "Keep one row per sung line; split the scene if one shot carries two lines.",
      });
    }
    seen.add(entry.sceneId);

    if (!expected.has(entry.sceneId)) {
      results.push({
        level: "fail",
        category: "Semantic",
        check: `${prefix} ${row} has a sung line in scene-data`,
        detail:
          "the map lists a scene that carries no lyricLine/voiceover, or an id that does not exist",
        fix: "Rebuild the map after the scene ids change.",
      });
    } else if (
      !nonEmptyString(entry.line) ||
      normalize(entry.line) !== normalize(expected.get(entry.sceneId))
    ) {
      results.push({
        level: "fail",
        category: "Semantic",
        check: `${prefix} ${row} line matches scene-data`,
        detail: `map line ${shown(entry.line)} does not match the scene's lyric text`,
        fix: "Copy the sung line verbatim from scene-data, or fix the scene text.",
      });
    }

    if (
      !Number.isFinite(entry.startSec) ||
      !Number.isFinite(entry.endSec) ||
      !(entry.startSec >= 0) ||
      !(entry.endSec > entry.startSec)
    ) {
      results.push({
        level: "fail",
        category: "Semantic",
        check: `${prefix} ${row} time range is ordered`,
        detail: `startSec/endSec must be finite with 0 <= start < end; got ${shown(entry.startSec)}..${shown(entry.endSec)}`,
        fix: "Take the range from audio/scene-durations.json, or measure the line in timeline-qa.",
      });
    }

    const scene = lyricScenes.find((candidate) => candidate.id === entry.sceneId);
    const neutral = scene?.semanticMatch === "neutral";
    if (!nonEmptyString(entry.anchor) && !neutral) {
      results.push({
        level: "fail",
        category: "Semantic",
        check: `${prefix} ${row} names the anchor`,
        detail: "a row without its shared noun phrase cannot be reviewed for mismatch",
        fix: "Copy the scene's semanticAnchor; neutral B-roll may leave it null with a reason.",
      });
    }

    if (!nonEmptyString(entry.reason) || visibleChars(entry.reason) < MIN_REASON_CHARS) {
      results.push({
        level: "fail",
        category: "Semantic",
        check: `${prefix} ${row} records why this shot`,
        detail: "choosing the shot is the decision under review; a label is not a reason",
        fix: "Write why this picture carries the line (or why neutral B-roll is the honest fallback).",
      });
    }
  }

  const missing = [...expected.keys()].filter((id) => !seen.has(id));
  if (missing.length > 0) {
    results.push({
      level: "fail",
      category: "Semantic",
      check: `${prefix} covers every sung line`,
      detail: `no row for scene(s) ${missing.join(", ")}`,
      fix: "Rebuild the map; an unmapped line is exactly the shot nobody checked.",
    });
  }

  const review = map.review;
  if (!isPlainObject(review)) {
    results.push({
      level: "fail",
      category: "Semantic",
      check: `${prefix} carries the blind-review record`,
      detail:
        "review must record reviewer, reviewedAt and blind:true; a map nobody read is not evidence",
      fix: "Have someone who did not edit this cut read every row, then fill review.",
    });
  } else {
    if (!nonEmptyString(review.reviewer)) {
      results.push({
        level: "fail",
        category: "Semantic",
        check: `${prefix} names the reviewer`,
        detail: "review.reviewer is empty",
        fix: "Name the context/person that performed the blind mismatch review.",
      });
    }
    if (!nonEmptyString(review.reviewedAt) || !ISO_DATE.test(review.reviewedAt)) {
      results.push({
        level: "fail",
        category: "Semantic",
        check: `${prefix} records the review date`,
        detail: `review.reviewedAt must start with YYYY-MM-DD; got ${shown(review.reviewedAt)}`,
        fix: "Write the ISO date of the blind review.",
      });
    }
    if (review.blind !== true) {
      results.push({
        level: "fail",
        category: "Semantic",
        check: `${prefix} review is blind`,
        detail:
          "review.blind must be true: the reviewer must not be the context that chose the shots",
        fix: "Run the review from a context that did not assemble this timeline, then set blind:true.",
      });
    }
  }

  if (results.every((result) => result.level !== "fail")) {
    results.push({
      level: "pass",
      category: "Semantic",
      check: prefix,
      detail: `${entries.length} sung line(s) mapped and blind-reviewed`,
    });
  }

  return results;
}

export function checkLyricShotMap(scenes, { contentDirAbs = null } = {}) {
  if (!contentDirAbs) {
    return [
      {
        level: "fail",
        category: "Semantic",
        check: "Lyric shot map is verifiable",
        detail: "song cut preflight needs the pack directory to read lyric-shot-map.json",
        fix: "Run verify-video.mjs --pre --content <pack> so the pack directory is passed through.",
      },
    ];
  }
  // `contentDirAbs` is the pack directory verify-video resolved from --content;
  // the appended name is a fixed literal, and the read is side-effect free.
  // nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal
  const mapPath = join(contentDirAbs, "lyric-shot-map.json");
  if (!existsSync(mapPath)) {
    return [
      {
        level: "fail",
        category: "Semantic",
        check: "Song cut has a lyric shot map",
        detail:
          "lyric-shot-map.json is missing; without it no line→shot decision was ever recorded",
        fix: "Run node scripts/short-video/lyric-shot-map.mjs --content <pack> --write, then complete the review block.",
      },
    ];
  }
  let map;
  try {
    map = JSON.parse(readFileSync(mapPath, "utf8"));
  } catch (error) {
    return [
      {
        level: "fail",
        category: "Semantic",
        check: "Lyric shot map parses",
        detail: `${mapPath}: ${error.message}`,
        fix: "Fix the JSON; a damaged map must not pass as an empty one.",
      },
    ];
  }
  return validateLyricShotMap(map, scenes);
}

/**
 * Build the map from scene-data. Durations come from
 * `output/<pack>/audio/scene-durations.json` ([{ sceneId, duration }]); without
 * them the rows still exist but the time range is null, so the validator fails
 * until the cut actually measures the lines. `review` starts null on purpose:
 * the builder cannot review its own cut.
 */
export function buildLyricShotMap(
  scenes,
  { meta = null, pipelineId = null, durations = null } = {},
) {
  const byScene = new Map();
  for (const entry of durations ?? []) {
    if (isPlainObject(entry) && Number.isFinite(entry.duration)) {
      byScene.set(entry.sceneId, entry.duration);
    }
  }

  let cursor = 0;
  let timingComplete = byScene.size > 0;
  const lines = [];
  for (const scene of scenes ?? []) {
    const line = lyricTextFor(scene);
    if (!line) continue;
    const duration = byScene.get(scene.id);
    if (!Number.isFinite(duration)) timingComplete = false;
    lines.push({
      line,
      sceneId: scene.id,
      startSec: timingComplete ? cursor : null,
      endSec: timingComplete ? cursor + duration : null,
      anchor: scene.semanticAnchor ?? null,
      reason: nonEmptyString(scene.semanticIntent)
        ? `${scene.semanticIntent.trim()}${nonEmptyString(scene.visualAction) ? ` ↔ ${scene.visualAction.trim()}` : ""}`
        : null,
    });
    if (Number.isFinite(duration)) cursor += duration;
  }

  return {
    version: 1,
    pack: pipelineId ?? meta?.pipelineId ?? null,
    generatedFrom: "scene-data.mjs",
    lines,
    review: null,
  };
}
