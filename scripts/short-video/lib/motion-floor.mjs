/**
 * Motion floor for news, policy and people-led packs.
 *
 * A still-only cut used to pass silently: `asset-sourcer` skips scenes that
 * already have a `media.path`, so a pack that binds four JPGs never searches
 * video at all. The result is a "video" with zero motion and no record that
 * motion was ever attempted.
 *
 * This gate closes that hole for new packs only:
 *
 *   - `createdAt >= 2026-12-12` (legacy packs are not retroactively failed);
 *   - the story is news/policy/hearing/export-control/event/release/research/
 *     funding, or names people and carries a videoFit >= 3;
 *   - no scene has `media.type: "video"` with a path.
 *
 * Preflight sees the authored scene-data, where sourcing has not bound media
 * yet (`media: null` plus `assetNeed`). A hard row there would block the only
 * pass that can bind a video, so `checkMotionFloorPreflight` downgrades these
 * rows to warnings; `main.mjs` / `render-only.mjs` enforce `checkMotionFloor`
 * at Step 1.6 / Step 2, after sourcing and generation have run.
 *
 * In that case the pack must either bind motion, or record a real search and
 * an explicit gap:
 *
 *   motionSearch: {
 *     searched: [
 *       { query: "Jensen Huang Nvidia hearing China chips", platform: "youtube", candidates: 8 },
 *     ],
 *     acceptedGap: "No licensable clip of the 2026-12-10 closed-door hearing; used FILE FOOTAGE from GTC 2026 instead.",
 *   }
 *
 * `searched` is evidence that the source was tried; `acceptedGap` is the
 * editorial decision. Neither is inferred from a still being present.
 */

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** Packs created on/after this date must satisfy the motion floor. */
export const MOTION_FLOOR_START = "2026-12-12";

/** Story types where a motion-free cut is an editorial failure by default. */
const MOTION_REQUIRED_STORY_TYPE =
  /(policy|hearing|export-control|news|press-conference|keynote|investigation|event|release|phenomenon|research-breakthrough|funding)/i;

function storyTypeOf(meta) {
  const direct = typeof meta?.storyType === "string" ? meta.storyType.trim() : "";
  if (direct) return direct;
  const spine =
    typeof meta?.storySpine?.storyType === "string" ? meta.storySpine.storyType.trim() : "";
  return spine;
}

function hasMotionScene(scenes) {
  return (scenes ?? []).some(
    (scene) =>
      scene?.media?.type === "video" &&
      typeof scene.media.path === "string" &&
      scene.media.path.trim().length > 0,
  );
}

function searchRecords(meta) {
  const searched = meta?.motionSearch?.searched;
  if (!Array.isArray(searched)) return [];
  return searched.filter((entry) => {
    if (typeof entry === "string") return entry.trim().length > 0;
    if (!isPlainObject(entry)) return false;
    return ["query", "keyword", "q", "url"].some(
      (key) => typeof entry[key] === "string" && entry[key].trim().length > 0,
    );
  });
}

function acceptedGap(meta) {
  const gap = meta?.motionSearch?.acceptedGap;
  return typeof gap === "string" ? gap.trim() : "";
}

/**
 * @param {Array<{id?: number|string, media?: {type?: string, path?: string}|null}>} scenes
 * @param {object} meta - the pack's `meta.mjs` export
 * @returns {Array<{level: "pass"|"fail", category: string, check: string, detail: string, fix?: string}>}
 */
export function checkMotionFloor(scenes, meta = {}) {
  const createdAtDay = String(meta?.createdAt ?? "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(createdAtDay) || createdAtDay < MOTION_FLOOR_START) {
    return [];
  }

  const storyType = storyTypeOf(meta);
  const people = Array.isArray(meta?.keyEntities?.people) ? meta.keyEntities.people.length : 0;
  const videoFit = Number(meta?.videoFit);
  const motionStory =
    MOTION_REQUIRED_STORY_TYPE.test(storyType) ||
    (people > 0 && Number.isFinite(videoFit) && videoFit >= 3);
  if (!motionStory) return [];

  if (hasMotionScene(scenes)) {
    return [
      {
        level: "pass",
        category: "Media",
        check: "Motion floor is satisfied for a motion-required story",
        detail: `storyType "${storyType}" has at least one bound video scene`,
      },
    ];
  }

  const records = searchRecords(meta);
  const gap = acceptedGap(meta);
  const results = [];

  if (records.length === 0) {
    results.push({
      level: "fail",
      category: "Media",
      check: "Motion-required story records a video search",
      detail: `storyType "${storyType}" has no bound video scene and meta.motionSearch.searched is missing or empty`,
      fix:
        "Run a yt-dlp video search for this event/person and record it, e.g. " +
        '`motionSearch: { searched: [{ query: "...", platform: "youtube", candidates: 8 }] }`. ' +
        "Binding only stills is not evidence that motion was unavailable.",
    });
  }

  if (!gap) {
    results.push({
      level: "fail",
      category: "Media",
      check: "Motion-required story accepts the gap with a reason",
      detail: `storyType "${storyType}" has no bound video scene and meta.motionSearch.acceptedGap is missing or blank`,
      fix:
        "If the search genuinely found no usable/licensable motion, write a concrete acceptedGap " +
        "(what was searched and why it was rejected). Do not leave the gap implicit.",
    });
  }

  if (results.length === 0) {
    results.push({
      level: "pass",
      category: "Media",
      check: "Motion floor records an accepted gap",
      detail: `storyType "${storyType}" has ${records.length} search record(s); gap: ${gap}`,
    });
  }

  return results;
}

/**
 * Preflight view: the same predicate, downgraded to a warning.
 *
 * `verify-video --pre` runs before sourcing, so every authored scene still has
 * `media: null`; a hard FAIL here would stop the only pass that can bind a
 * video. The hard gate runs at Step 1.6 / Step 2 after sourcing and generation.
 *
 * @param {Array<object>} scenes
 * @param {object} meta
 * @returns {Array<object>}
 */
export function checkMotionFloorPreflight(scenes, meta = {}) {
  return checkMotionFloor(scenes, meta).map((row) =>
    row.level === "fail"
      ? {
          ...row,
          level: "warn",
          check: "Motion floor (pre-generation)",
          detail: `${row.detail} Step 1.5 sourcing may still bind a video; the hard gate runs at Step 1.6.`,
        }
      : row,
  );
}
