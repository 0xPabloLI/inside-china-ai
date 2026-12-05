/**
 * Text-safe geometry — turn `textSafe` from a shape into a checked claim.
 *
 * v1 (#1757) validated that an on-media scene declared a normalized rect. It
 * could not tell whether that rect described the copy the renderer actually
 * draws, or whether it contradicted the declared focal point. The 2026-12-05
 * Apexio pack showed the gap: a `lower-third` carried `y: 0.7–1.0`, while the
 * media-first plate renders the copy at y ≈ 0.52–0.63 — the evidence covered
 * empty subtitle lane, not the text.
 *
 * Two decidable checks, both against geometry the renderer owns:
 *
 * 1. **Coverage** (lower-third only): the declared safe rect must contain the
 *    copy band. `media-first` / `media-led` lower-thirds are single bands whose
 *    top and height come from the same functions the component calls.
 * 2. **Focal contradiction**: `cropFocus` is a CSS object-position ratio, so
 *    the focused source point lands at the same normalized position inside the
 *    rendered picture (0 / 0.5 / 1 are fixed points of the mapping). If that
 *    point falls inside the declared safe rect, the author claims "no subject
 *    here" while the framing says "the subject is here" — one of the two is
 *    wrong. For `overlay` layouts the declared rect is the only text geometry
 *    available (two bands cannot be covered by one rect), so this is the check.
 *
 * Enforcement follows the v1 ratchet: packs authored on/after
 * `TEXT_PLACEMENT_SINCE` and event stories get FAIL; legacy packs get WARN so a
 * re-render is not retroactively blocked. This is not face detection — it
 * compares declarations and layout geometry, and says so.
 *
 * @module text-safe-geometry
 */

import {
  CANVAS,
  MEDIA_LED,
  SAFE_ZONES,
  mediaFirstBarHeightFor,
  mediaFirstBarTopFor,
} from "./safe-zones.mjs";
import { compactMediaTexts } from "./media-copy.mjs";
import { resolveRenderLayout } from "./text-slots.mjs";
import {
  inferTextPlacement,
  isEventStory,
  isNewTextPlacementPack,
  validateTextSafe,
} from "./text-placement.mjs";

const CATEGORY = "Media";

/** Copy-band rect in canvas px, or null when the layout's band is not derivable. */
function copyBand(scene) {
  const placement = inferTextPlacement(scene);
  if (placement !== "lower-third") return null;

  if (scene.visualType === "narrative" && resolveRenderLayout(scene) === "media-first") {
    const display = compactMediaTexts(scene.texts ?? {});
    const height = mediaFirstBarHeightFor(display);
    if (height <= 0) return null;
    const top = mediaFirstBarTopFor(display);
    // Text container: left 60 + SPACING.xl 24 padding, 724 measured content.
    return { id: "media-first plate", x: 84, y: top, width: 724, height };
  }

  if (scene.visualType === "hook" && (scene.media?.fit ?? "cover") !== "contain") {
    // Cover media-led puts its strip on the footage behind an opaque panel.
    return {
      id: "media-led strip",
      x: SAFE_ZONES.left,
      y: MEDIA_LED.strip.top,
      width: CANVAS.width - SAFE_ZONES.left - SAFE_ZONES.right,
      height: MEDIA_LED.strip.height,
    };
  }

  return null;
}

/** Normalized rect (the `textSafe` coordinate space) → canvas px. */
function denormalize(rect) {
  return {
    x: rect.x * CANVAS.width,
    y: rect.y * CANVAS.height,
    width: rect.width * CANVAS.width,
    height: rect.height * CANVAS.height,
  };
}

const TOLERANCE_PX = 2;

function containsBox(outer, inner, tolerance = TOLERANCE_PX) {
  return (
    outer.x <= inner.x + tolerance &&
    outer.y <= inner.y + tolerance &&
    outer.x + outer.width >= inner.x + inner.width - tolerance &&
    outer.y + outer.height >= inner.y + inner.height - tolerance
  );
}

function containsPoint(box, point) {
  return (
    point.x >= box.x &&
    point.x <= box.x + box.width &&
    point.y >= box.y &&
    point.y <= box.y + box.height
  );
}

/**
 * The picture's container rect in canvas px — the box object-fit fills.
 * Null for layouts where the picture is a bounded card or absent.
 */
export function pictureContainer(scene) {
  if (!scene?.media) return null;
  if (scene.media.mode === "card") return null;
  if (scene.media.mode === "fullscreen") {
    return { x: 0, y: 0, width: CANVAS.width, height: CANVAS.height };
  }
  if (scene.visualType === "narrative") {
    const layout = resolveRenderLayout(scene);
    if (layout === "media-split") {
      return { x: 0, y: 0, width: CANVAS.width / 2, height: CANVAS.height };
    }
    if (layout === "media-first") {
      return { x: 0, y: 0, width: CANVAS.width, height: CANVAS.height };
    }
    if (layout === "media-overlay") {
      return { x: 0, y: 0, width: CANVAS.width, height: CANVAS.height };
    }
    // media-bottom-bar / fallback: the picture band stops at the content
    // bottom; the bar owns its own opaque plate below it.
    return { x: 0, y: 0, width: CANVAS.width, height: CANVAS.height - SAFE_ZONES.bottom };
  }
  if (scene.visualType === "hook") {
    const fullWidth = scene.media.fullWidth === true;
    if (fullWidth) {
      return { x: 0, y: 0, width: CANVAS.width, height: CANVAS.height };
    }
    if ((scene.media.fit ?? "cover") === "contain") {
      const width = CANVAS.width - SAFE_ZONES.left - SAFE_ZONES.right;
      return {
        x: SAFE_ZONES.left,
        y: MEDIA_LED.mediaTop,
        width,
        height: MEDIA_LED.strip.top - 8 - MEDIA_LED.mediaTop,
      };
    }
    return { x: 0, y: 0, width: CANVAS.width, height: CANVAS.height };
  }
  return { x: 0, y: 0, width: CANVAS.width, height: CANVAS.height };
}

/**
 * Canvas position of the declared focal point for a `cover` picture.
 *
 * `cropFocus` is a CSS object-position ratio (see crop-decision.mjs): the
 * focused source point is a fixed point of the mapping and therefore lands at
 * the same normalized position inside the container. Contain pictures are not
 * judged — their whole source is visible and the vertical anchor comes from
 * the layout, not the crop hint.
 *
 * @returns {{x: number, y: number}|null}
 */
export function focalPointOnCanvas(scene) {
  if (!scene?.media) return null;
  if ((scene.media.fit ?? "cover") !== "cover") return null;
  const box = pictureContainer(scene);
  if (!box) return null;
  const focus = scene.media.cropFocus;
  const x = typeof focus?.x === "number" ? focus.x : 0.5;
  const y = typeof focus?.y === "number" ? focus.y : 0.5;
  return { x: box.x + x * box.width, y: box.y + y * box.height };
}

function fail(scene, check, detail, fix) {
  return { level: "fail", category: CATEGORY, check: `Scene ${scene.id} ${check}`, detail, fix };
}

function warn(scene, check, detail, fix) {
  return { level: "warn", category: CATEGORY, check: `Scene ${scene.id} ${check}`, detail, fix };
}

/**
 * @param {Array<Record<string, any>>} scenes
 * @param {{createdAt?: string, storyType?: string}} [meta]
 * @returns {Array<{level: string, category: string, check: string, detail?: string, fix?: string}>}
 */
export function checkTextSafeGeometry(scenes, meta = {}) {
  const results = [];
  const enforce = isNewTextPlacementPack(meta) || isEventStory(meta);
  const emit = enforce ? fail : warn;
  let checked = 0;

  for (const scene of scenes ?? []) {
    if (!scene?.media) continue;
    if (!["narrative", "hook", "fullscreen"].includes(scene.visualType)) continue;
    const placement = scene.textPlacement ?? inferTextPlacement(scene);
    if (placement !== "lower-third" && placement !== "overlay") continue;
    const safe = validateTextSafe(scene.textSafe);
    if (!safe.ok) continue; // v1 already reports the missing/invalid declaration
    checked += 1;

    // 1. Coverage: the claimed safe region must contain the band the renderer
    //    actually draws the copy in.
    const band = copyBand(scene);
    if (band) {
      const claimed = denormalize(scene.textSafe.rect);
      if (!containsBox(claimed, band)) {
        results.push(
          emit(
            scene,
            "textSafe rect covers the copy band",
            `declared rect x ${claimed.x.toFixed(0)}–${(claimed.x + claimed.width).toFixed(0)}, ` +
              `y ${claimed.y.toFixed(0)}–${(claimed.y + claimed.height).toFixed(0)} does not contain the ` +
              `${band.id} (x ${band.x.toFixed(0)}–${(band.x + band.width).toFixed(0)}, ` +
              `y ${band.y.toFixed(0)}–${(band.y + band.height).toFixed(0)}).`,
            "Declare the rect the copy actually occupies (the safe region must cover the whole copy band), or move the copy out of the picture.",
          ),
        );
      }
    }

    // 2. Focal contradiction: the declared "no subject here" region must not
    //    contain the declared focal point.
    const focal = focalPointOnCanvas(scene);
    if (focal) {
      const claimed = denormalize(scene.textSafe.rect);
      if (containsPoint(claimed, focal)) {
        results.push(
          emit(
            scene,
            "textSafe rect excludes the declared focal point",
            `cropFocus maps to canvas (${focal.x.toFixed(0)}, ${focal.y.toFixed(0)}), inside the ` +
              `declared safe rect (x ${claimed.x.toFixed(0)}–${(claimed.x + claimed.width).toFixed(0)}, ` +
              `y ${claimed.y.toFixed(0)}–${(claimed.y + claimed.height).toFixed(0)}).`,
            "Move the safe rect off the subject, correct cropFocus, or choose a copy-outside layout.",
          ),
        );
      }
    }
  }

  if (results.length === 0 && checked > 0) {
    results.push({
      level: "pass",
      category: CATEGORY,
      check: "Text-safe geometry",
      detail: `${checked} on-media scene(s) declare geometry consistent with the layout and focal point`,
    });
  }
  return results;
}
