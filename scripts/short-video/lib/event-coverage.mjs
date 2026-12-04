/**
 * Event shot coverage for hearings, launches and other long events.
 *
 * A 40–45s cut of a three-hour hearing cannot show the whole event, but it
 * also should not loop the same feed window or the same two faces. The
 * editorial rule lives in skills/short-video-pipeline/SKILL.md; this check
 * makes the declaration enforceable for packs that opt in.
 *
 * `meta.eventCoverage` is opt-in: legacy packs without it are untouched.
 *
 *   eventCoverage: {
 *     kind: "senate-hearing",
 *     minDistinctShots: 4,
 *     shots: [
 *       { scene: 1, label: "arrival" },
 *       { scene: 1, label: "swearing-in" },
 *       { scene: 2, label: "banks-qa" },
 *       { scene: 6, label: "kennedy-qa" },
 *     ],
 *   }
 *
 * Each shot must point at a motion scene that exists. Every motion scene in
 * the pack must appear at least once, so a montage can carry two cuts in one
 * scene, and no video scene can be left outside the shot map.
 */

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

const EVENT_STORY_TYPE = /(hearing|press-conference|keynote|conference)/i;

export function checkEventCoverage(scenes, meta = {}) {
  const spec = meta?.eventCoverage;
  const storyType = typeof meta?.storyType === "string" ? meta.storyType : "";
  if (spec === undefined || spec === null) {
    if (EVENT_STORY_TYPE.test(storyType)) {
      return [
        {
          level: "fail",
          category: "Media",
          check: "Event coverage is declared for an event story",
          detail: `meta.storyType is "${storyType}", but meta.eventCoverage is missing`,
          fix: 'Declare eventCoverage with at least 3-4 distinct real shots, or change storyType if this is not a long event.',
        },
      ];
    }
    return [];
  }
  if (!isPlainObject(spec)) {
    return [
      {
        level: "fail",
        category: "Media",
        check: "Event coverage is an object",
        detail: `meta.eventCoverage must be an object, got ${typeof spec}`,
        fix: 'Declare `eventCoverage: { minDistinctShots, shots: [...] }`, or drop the field.',
      },
    ];
  }

  const results = [];
  const durationSec = Number(meta?.scenePlan?.maxDurationSec);
  const defaultMin = Number.isFinite(durationSec) && durationSec >= 40 ? 4 : 3;
  const min = Number.isFinite(spec.minDistinctShots) ? spec.minDistinctShots : defaultMin;
  const shots = Array.isArray(spec.shots) ? spec.shots : [];
  const motionScenes = new Map(
    (scenes ?? [])
      .filter((scene) => scene?.media?.type === "video")
      .map((scene) => [scene.id, scene]),
  );

  if (!Array.isArray(spec.shots) || shots.length === 0) {
    results.push({
      level: "fail",
      category: "Media",
      check: "Event coverage declares its shots",
      detail: "meta.eventCoverage.shots is missing or empty",
      fix: "List each real cut as { scene, label } — arrival, swearing-in, questioner, reaction.",
    });
    return results;
  }

  if (min < 2) {
    results.push({
      level: "fail",
      category: "Media",
      check: "Event coverage minimum is meaningful",
      detail: `minDistinctShots is ${min}; a multi-shot event needs at least 2`,
      fix: "Set minDistinctShots to 3–6, or drop eventCoverage for a single-source clip.",
    });
  }

  const labels = new Set();
  const coveredScenes = new Set();
  for (const [index, shot] of shots.entries()) {
    if (!isPlainObject(shot)) {
      results.push({
        level: "fail",
        category: "Media",
        check: `Event coverage shot ${index + 1} is an object`,
        detail: `got ${typeof shot}`,
        fix: "Use { scene: <id>, label: \"<short label>\" }.",
      });
      continue;
    }
    const label = typeof shot.label === "string" ? shot.label.trim() : "";
    if (!label) {
      results.push({
        level: "fail",
        category: "Media",
        check: `Event coverage shot ${index + 1} has a label`,
        detail: "label is missing or blank",
        fix: 'Name the actual setup, e.g. "arrival", "swearing-in", "banks-qa".',
      });
    } else if (labels.has(label)) {
      results.push({
        level: "fail",
        category: "Media",
        check: `Event coverage label "${label}" is unique`,
        detail: `duplicate label at shot ${index + 1}; the same setup cannot count twice`,
        fix: "Give each real setup its own label, or remove the duplicate.",
      });
    } else {
      labels.add(label);
    }

    if (!motionScenes.has(shot.scene)) {
      results.push({
        level: "fail",
        category: "Media",
        check: `Event coverage shot ${index + 1} points at a motion scene`,
        detail: `scene ${shot.scene} does not exist or has no video media`,
        fix: "Point the shot at a scene whose media.type is \"video\".",
      });
    } else {
      coveredScenes.add(shot.scene);
    }
  }

  for (const sceneId of motionScenes.keys()) {
    if (!coveredScenes.has(sceneId)) {
      results.push({
        level: "fail",
        category: "Media",
        check: `Event coverage includes motion scene ${sceneId}`,
        detail: `scene ${sceneId} is a video scene but is not in eventCoverage.shots`,
        fix: "Add a { scene, label } row for this cut, or remove the video from the scene.",
      });
    }
  }

  const distinct = labels.size;
  if (distinct < min) {
    results.push({
      level: "fail",
      category: "Media",
      check: `Event coverage has ≥${min} distinct shots`,
      detail: `${distinct} distinct shot(s) declared; the pack asks for ${min}`,
      fix: `Add ${min - distinct} more real setup(s) from the event feed, or lower minDistinctShots with a source note.`,
    });
  }

  if (results.length === 0) {
    results.push({
      level: "pass",
      category: "Media",
      check: "Event coverage declares distinct real shots",
      detail: `${distinct} shots across ${coveredScenes.size} motion scene(s)`,
    });
  }
  return results;
}
