/**
 * Landscape crop contract (#1696 Phase 3).
 *
 * The platform is 9:16. A 16:9 picture drawn with `object-fit: cover` keeps
 * only 31.6% of its width on the full canvas, and about 50% in the narrative
 * media band — the subject's edges are gone before anything else can judge the
 * frame. Auto-sourcing already writes `contain` for third-party landscape media
 * (#963) and landscape motion evidence must own a `media-first` band (#1625),
 * but a hand-authored `cover` still bypasses both. This gate closes that gap:
 *
 *   - scope: evidence pictures (and any `media.mode: "fullscreen"` scene, where
 *     the picture owns the frame even when it is only background);
 *   - geometry: a landscape source (width / height >= 1.1) loses more than
 *     MAX_LANDSCAPE_CROP_PCT of its width in the target window;
 *   - enforcement: FAIL for packs authored on/after ENFORCED_FROM, WARN for
 *     legacy packs so a re-render is not retroactively blocked;
 *   - exception: `meta.cropExemptions[sceneId]` with a non-empty reason naming
 *     the human-confirmed safe region and approver. An empty string is not an
 *     exception — a declaration nothing can verify is the shape this repo keeps
 *     deleting.
 *
 * The gate never judges portrait or square sources: cover on a portrait source
 * crops the height, which is the platform's own axis and the normal case.
 * `media.mode: "card"` is a bounded window, not a full-bleed page, and is out
 * of scope. `media-first` is contain by contract (`checkMediaFirstContract`),
 * so it is skipped here to keep one failure per defect.
 *
 * Landscape motion evidence on a narrative scene (ratio >= 1.5) is already the
 * subject of #1625's `checkMotionEvidenceLayout`; this gate stays silent there
 * so a single authored mistake does not produce two FAIL rows.
 */

import { MEDIA_ROLE, mediaRoleOf } from "./media-role.mjs";
import { CANVAS, MEDIA_BAND } from "./safe-zones.mjs";

/** A picture that loses more than this share of its width is a crop defect. */
export const MAX_LANDSCAPE_CROP_PCT = 40;

/** Packs authored before this date get a WARN; new packs get a FAIL. */
export const CROP_CONTRACT_ENFORCED_FROM = "2026-12-05";

const CHECK = "Landscape source crop contract";
const CATEGORY = "Media";
const LANDSCAPE_RATIO = 1.1;

const fullFrameAspect = CANVAS.width / CANVAS.height;
const mediaBandAspect = CANVAS.width / MEDIA_BAND.bottom;

function numericSize(value) {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
}

/**
 * The aspect ratio of the window this scene draws its picture into.
 *
 * `media-bottom-bar` owns a 1080×1206 band for a cover binding; every other
 * full-bleed layout draws into the 9:16 canvas. The media-led hook has its own
 * bounded 820-wide bed and its full-width variant is contain-only, so neither
 * reaches this function as a cover crop.
 */
function targetAspectFor(scene) {
  if (scene.media?.mode === "fullscreen") {
    return { aspect: fullFrameAspect, label: `${CANVAS.width}×${CANVAS.height} canvas` };
  }
  if (scene.visualType === "narrative" && scene.layout === "media-bottom-bar") {
    return { aspect: mediaBandAspect, label: `1080×${MEDIA_BAND.bottom} media band` };
  }
  return { aspect: fullFrameAspect, label: `${CANVAS.width}×${CANVAS.height} canvas` };
}

function isOutOfScope(scene) {
  const media = scene?.media;
  if (!media || typeof media !== "object") return true;
  if (media.type !== "image" && media.type !== "video") return true;
  if ((media.fit ?? "cover") === "contain") return true;
  if (media.mode === "card") return true;
  if (scene.visualType === "narrative" && scene.layout === "media-first") return true;
  if (scene.visualType === "hook" && scene.layout === "media-led") return true;
  return false;
}

function isCoveredByMotionGate(scene, sourceRatio) {
  return (
    scene.visualType === "narrative" &&
    scene.media.type === "video" &&
    mediaRoleOf(scene) === MEDIA_ROLE.EVIDENCE &&
    sourceRatio >= 1.5 &&
    scene.layout !== "media-first"
  );
}

/**
 * @param {Array<Record<string, any>>} scenes
 * @param {{ meta?: Record<string, any> | null,
 *           mediaDimensions?: Record<string, {width: number, height: number}> | null }} [opts]
 * @returns {Array<{level: "pass"|"warn"|"fail", category: string, check: string,
 *                  detail?: string, fix?: string}>}
 */
export function checkCropContract(scenes, { meta = null, mediaDimensions = null } = {}) {
  if (!mediaDimensions) return [];

  const results = [];
  const createdAt = typeof meta?.createdAt === "string" ? meta.createdAt.slice(0, 10) : "";
  const enforce = !createdAt || createdAt >= CROP_CONTRACT_ENFORCED_FROM;
  const exemptions =
    meta?.cropExemptions && typeof meta.cropExemptions === "object" ? meta.cropExemptions : {};

  for (const scene of scenes ?? []) {
    if (isOutOfScope(scene)) continue;

    const media = scene.media;
    const role = mediaRoleOf(scene);
    const fullscreen = media.mode === "fullscreen";
    if (role !== MEDIA_ROLE.EVIDENCE && !fullscreen) continue;

    const dims = mediaDimensions[scene.id] ?? mediaDimensions[String(scene.id)];
    const width = numericSize(dims?.width);
    const height = numericSize(dims?.height);
    if (!width || !height) continue;

    const sourceRatio = width / height;
    if (sourceRatio < LANDSCAPE_RATIO) continue;
    if (isCoveredByMotionGate(scene, sourceRatio)) continue;

    const target = targetAspectFor(scene);
    const cropPct = Math.round((1 - target.aspect / sourceRatio) * 1000) / 10;
    if (cropPct <= MAX_LANDSCAPE_CROP_PCT) continue;

    const prefix = `Scene ${scene.id}`;
    const geometry = `source ${width}×${height} (${sourceRatio.toFixed(2)}:1, source_orientation=landscape) → ${target.label}, crop_mode=cover, crop_area_pct=${cropPct.toFixed(1)}`;
    const exemption = exemptions[scene.id] ?? exemptions[String(scene.id)];

    if (exemption !== undefined) {
      if (typeof exemption === "string" && exemption.trim() !== "") {
        results.push({
          level: "pass",
          category: CATEGORY,
          check: CHECK,
          detail: `${prefix}: ${geometry} — accepted by meta.cropExemptions: ${exemption.trim()}`,
        });
      } else {
        results.push({
          level: "fail",
          category: CATEGORY,
          check: CHECK,
          detail: `${prefix}: ${geometry}, but meta.cropExemptions[${JSON.stringify(String(scene.id))}] is not a non-empty string — an exception with no confirmed safe region is not an exception`,
          fix: 'Write a non-empty reason naming the confirmed safe region and approver, or switch the picture to fit:"contain".',
        });
      }
      continue;
    }

    results.push({
      level: enforce ? "fail" : "warn",
      category: CATEGORY,
      check: CHECK,
      detail: `${prefix}: ${geometry} — a landscape picture loses that much of its width to cover; the subject's edges and any on-screen labels can be cut`,
      fix: `Use fit:"contain" so the whole picture is shown, or for a confirmed intentional crop record ${JSON.stringify(String(scene.id))}: "<confirmed safe region + approver>" on meta.cropExemptions.`,
    });
  }

  return results;
}
