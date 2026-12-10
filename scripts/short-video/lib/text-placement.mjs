/**
 * Text placement contract (#1750).
 *
 * The 2026-12-04 Nvidia review found two separate problems that looked like
 * one: a generic "text must not cover a face / key action" rule, and a
 * v3-specific choice to put the copy on a plate below the picture. The plate
 * is one valid implementation; it is not the universal layout. This module
 * makes the generic rule enforceable without hard-coding one template.
 *
 * Every scene that binds readable media declares where its copy lives:
 *
 *   textPlacement: "outside-media" | "lower-third" | "overlay" | "side-panel" | "full-card"
 *
 * - outside-media: copy is outside the picture rectangle (above, below, beside)
 * - lower-third:   copy sits in a bottom band over the picture
 * - overlay:       copy sits in more than one band over the picture
 * - side-panel:    copy is beside the picture (media-split)
 * - full-card:     copy is on an opaque card / no readable picture behind it
 *
 * `outside-media` and `side-panel` are structurally safe. `lower-third` and
 * `overlay` need `textSafe` evidence: a normalized canvas rect the author
 * checked against the subject. This v1 validates the declaration and the
 * layout contract; it does not run face detection per frame. That is deliberate
 * — the pipeline should not pretend a model saw every frame when it did not.
 *
 * New packs from 2026-12-05 must declare `textPlacement` on every narrative /
 * hook / fullscreen scene that binds media. Older packs keep rendering, but an
 * event story (hearing / press conference / keynote / conference) is checked
 * regardless of date: its default is outside-media, and an overlay is allowed
 * only with a valid `textSafe` rect.
 */

import { mediaRoleOf, MEDIA_ROLE } from "./media-role.mjs";
import { isMediaLedHook, resolveRenderLayout } from "./text-slots.mjs";

const TEXT_PLACEMENTS = Object.freeze([
  "outside-media",
  "lower-third",
  "overlay",
  "side-panel",
  "full-card",
]);

/** New packs must declare their placement from this date. */
export const TEXT_PLACEMENT_SINCE = "2026-12-05";

/** Story types whose default is "copy outside the picture". */
const EVENT_STORY_TYPE = /(hearing|press-conference|keynote|conference)/i;

/** True when `meta.storyType` names a long event briefing. */
export function isEventStory(meta) {
  return EVENT_STORY_TYPE.test(typeof meta?.storyType === "string" ? meta.storyType : "");
}

/**
 * True when a pack is authored on/after the text-placement cutover. A missing
 * date is an authoring fixture, not a retroactive failure.
 */
export function isNewTextPlacementPack(meta) {
  const createdAt = typeof meta?.createdAt === "string" ? meta.createdAt.slice(0, 10) : "";
  return Boolean(createdAt) && createdAt >= TEXT_PLACEMENT_SINCE;
}

/** Placements that put copy on top of the picture and therefore need evidence. */
const ON_MEDIA = new Set(["lower-third", "overlay"]);

/** Templates whose text and media can share the frame. */
const MEDIA_SURFACE_TYPES = new Set(["narrative", "hook", "fullscreen"]);

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isFiniteUnit(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1;
}

/** A scene only needs a placement when it actually draws copy. */
function hasVisibleCopy(scene) {
  const texts = scene?.texts;
  if (!isPlainObject(texts)) return false;
  return Object.entries(texts).some(([key, value]) => {
    if (key === "highlight") return false;
    if (typeof value === "string") return value.trim() !== "";
    if (Array.isArray(value)) return value.length > 0;
    if (isPlainObject(value)) {
      return Object.values(value).some((entry) => typeof entry === "string" && entry.trim() !== "");
    }
    return value !== undefined && value !== null;
  });
}

/**
 * The placement a scene's current layout already implements, independent of
 * what the author declared. This is the renderer's geometry, not a preference.
 *
 * The predicates mirror NarrativeScene / HookScene:
 * - media-bottom-bar with contain: picture ends at the text bar
 * - media-bottom-bar with cover: picture runs under the opaque text panel
 * - media-first with contain + flat: the contained picture ends above the plate
 * - media-first with blur / cover: copy sits on the media bed
 * - media-split: media left, copy right
 * - media-overlay: copy in top + bottom bands
 * - stacked-cards: opaque cards over an ambient picture
 * - media-led hook with contain: picture band, text rows outside it
 * - any other hook with media: copy over the picture
 */
export function inferTextPlacement(scene) {
  if (!scene?.media) return "full-card";

  const layout = resolveRenderLayout(scene);

  // ShortVideo hands `media.mode: "fullscreen"` to FullscreenMedia before the
  // narrative layout dispatch; any copy renders over the full frame.
  if (scene.media.mode === "fullscreen") return "overlay";

  // NarrativeScene routes every non-evidence picture to MediaBottomBar before
  // the layout switch, so its copy is on the opaque plate no matter which
  // narrative layout the scene names.
  if (scene.visualType === "narrative" && mediaRoleOf(scene) !== MEDIA_ROLE.EVIDENCE) {
    return "outside-media";
  }

  if (scene.visualType === "narrative") {
    if (layout === "media-bottom-bar") {
      // The text bar always gets its own opaque MediaTextPanel. On contain the
      // picture ends at the bar; on cover the panel covers the picture's lower
      // part instead of laying translucent copy over it. Either way the copy
      // is not on the picture — this is the "下方独立板" shape.
      return "outside-media";
    }
    if (layout === "media-split") return "side-panel";
    if (layout === "media-first") {
      return scene.media.fit === "contain" && scene.media.fill === "flat"
        ? "outside-media"
        : "lower-third";
    }
    if (layout === "media-overlay") return "overlay";
    if (layout === "stacked-cards") return "full-card";
    // NarrativeScene's switch falls back to MediaBottomBar for an unknown
    // layout, so the copy is still on the opaque plate.
    return "outside-media";
  }

  if (scene.visualType === "hook") {
    if (isMediaLedHook(scene)) {
      // Every contained media-led hook keeps its copy outside the picture.
      // The square variant is not an exception: its 1080x1080 picture ends at
      // y=1080 and the subject/number sit in the 126px strip below it. Calling
      // that "lower-third" made the declaration contract describe an overlay
      // the renderer never drew.
      return (scene.media.fit ?? "cover") === "contain" ? "outside-media" : "lower-third";
    }
    // A hook drops non-evidence media (renderableMedia returns null), so the
    // copy lands on the canvas, not on a picture.
    if (mediaRoleOf(scene) !== MEDIA_ROLE.EVIDENCE) return "full-card";
    return "overlay";
  }

  if (scene.visualType === "fullscreen") return "overlay";

  // Info templates draw media as a card / background behind their own cards.
  return "full-card";
}

/**
 * Whether a declared placement is compatible with the renderer's geometry.
 * `lower-third` and `overlay` are interchangeable only when the layout really
 * puts copy on the picture; a layout that keeps copy outside cannot be
 * "upgraded" to an overlay by declaration alone.
 */
export function isPlacementCompatible(scene, placement) {
  const inferred = inferTextPlacement(scene);
  if (placement === inferred) return true;
  return ON_MEDIA.has(placement) && ON_MEDIA.has(inferred);
}

/**
 * Validate the shape of `textSafe`. This is the author's checked subject-free
 * region in normalized canvas coordinates (0..1), not a source-space rect.
 *
 * @returns {{ok: boolean, detail?: string}}
 */
export function validateTextSafe(textSafe) {
  if (!isPlainObject(textSafe)) {
    return { ok: false, detail: "textSafe must be an object with a rect" };
  }
  const rect = textSafe.rect;
  if (!isPlainObject(rect)) {
    return { ok: false, detail: "textSafe.rect must be an object" };
  }
  for (const key of ["x", "y", "width", "height"]) {
    if (!isFiniteUnit(rect[key])) {
      return {
        ok: false,
        detail: `textSafe.rect.${key} must be a finite number in [0, 1], got ${JSON.stringify(rect[key])}`,
      };
    }
  }
  if (rect.width <= 0 || rect.height <= 0) {
    return { ok: false, detail: "textSafe.rect width and height must be greater than 0" };
  }
  if (rect.x + rect.width > 1 + 1e-9 || rect.y + rect.height > 1 + 1e-9) {
    return { ok: false, detail: "textSafe.rect must fit inside the 0..1 canvas" };
  }
  if (textSafe.source !== "manual" && textSafe.source !== "focus-analysis") {
    return {
      ok: false,
      detail: `textSafe.source must be "manual" or "focus-analysis", got ${JSON.stringify(textSafe.source)}`,
    };
  }
  return { ok: true };
}

function fail(scene, check, detail, fix) {
  return { level: "fail", category: "Media", check: `Scene ${scene.id} ${check}`, detail, fix };
}

/**
 * Check text placement declarations and the safe-rect evidence they require.
 *
 * @param {Array<object>} scenes
 * @param {{createdAt?: string, storyType?: string}} [meta]
 * @returns {Array<{level: string, category: string, check: string, detail?: string, fix?: string}>}
 */
export function checkTextPlacement(scenes, meta = {}) {
  const results = [];
  const createdAt = typeof meta?.createdAt === "string" ? meta.createdAt.slice(0, 10) : "";
  // No meta date means an authoring fixture or a caller that did not pass the
  // pack meta; do not turn that into a retroactive failure. Real packs carry
  // meta.createdAt.
  const isNewPack = Boolean(createdAt) && createdAt >= TEXT_PLACEMENT_SINCE;
  const eventStory = isEventStory(meta);
  let declaredCount = 0;
  let checkedCount = 0;

  for (const scene of scenes ?? []) {
    if (!scene || !MEDIA_SURFACE_TYPES.has(scene.visualType) || !scene.media) continue;
    if (!hasVisibleCopy(scene)) continue;
    checkedCount += 1;

    const declared = scene.textPlacement;
    if (declared !== undefined) {
      if (!TEXT_PLACEMENTS.includes(declared)) {
        results.push(
          fail(
            scene,
            "textPlacement is a known value",
            `got ${JSON.stringify(declared)}`,
            `Use one of: ${TEXT_PLACEMENTS.join(" | ")}.`,
          ),
        );
        continue;
      }
      declaredCount += 1;
      if (!isPlacementCompatible(scene, declared)) {
        results.push(
          fail(
            scene,
            "textPlacement matches its layout",
            `declared "${declared}", but ${scene.visualType}/${resolveRenderLayout(scene)} renders "${inferTextPlacement(scene)}"`,
            `Use "${inferTextPlacement(scene)}", or change the layout so the copy really sits where you declared.`,
          ),
        );
        continue;
      }
    }

    const placement = declared ?? inferTextPlacement(scene);
    const onMedia = ON_MEDIA.has(placement);
    const enforce = isNewPack || eventStory || declared !== undefined;

    if (enforce && onMedia) {
      const safe = validateTextSafe(scene.textSafe);
      if (!safe.ok) {
        results.push(
          fail(
            scene,
            "copy over media has textSafe evidence",
            safe.detail,
            'Add `textSafe: { rect: { x, y, width, height }, source: "manual" }` — the normalized canvas rect you checked against the subject. Or move the copy outside the picture.',
          ),
        );
      }
    }

    // An event story defaults to copy outside the picture. An overlay is
    // allowed only when the author supplied the same safe-rect evidence.
    if (eventStory && !["outside-media", "side-panel"].includes(placement)) {
      if (!onMedia || !validateTextSafe(scene.textSafe).ok) {
        results.push(
          fail(
            scene,
            "event story keeps copy outside the picture",
            `storyType is "${meta.storyType}", inferred placement is "${placement}"`,
            'Use layout "media-first" + fit:"contain" + fill:"flat", "media-bottom-bar" + contain, "media-split", or declare a valid textSafe rect for the overlay.',
          ),
        );
      }
    }

    // New packs must make the call explicit; old packs are not retro-failed.
    if (isNewPack && declared === undefined) {
      results.push(
        fail(
          scene,
          "textPlacement is declared",
          `new packs from ${TEXT_PLACEMENT_SINCE} must declare where the copy sits; this scene would infer "${placement}"`,
          `Add textPlacement: "${placement}" after checking the frame, or choose a layout whose placement you want.`,
        ),
      );
    }
  }

  if (results.length === 0 && checkedCount > 0 && (isNewPack || eventStory || declaredCount > 0)) {
    results.push({
      level: "pass",
      category: "Media",
      check: "Text placement is declared and compatible",
      detail: `${checkedCount} media scene(s); ${declaredCount} declared explicitly`,
    });
  }
  return results;
}
