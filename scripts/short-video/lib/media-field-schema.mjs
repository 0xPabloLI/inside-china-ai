/**
 * `scene.media` field schema for preflight (#836).
 *
 * #759 taught the final media gate to read `media.evidence` and
 * `media.provenance`, but nothing before render looked at them — a misspelled
 * `evidnce: true` produced no finding anywhere, and the gate then read the
 * scene as "not evidence", so the provenance requirement silently never
 * applied. This check makes "declared but not in effect" a preflight failure.
 *
 * The key list is the .mjs half of a twice-written contract:
 * `remotion/src/types.ts` (`MediaField`) says so in its own header, and
 * `media-field-schema.test.mjs` fails when the two drift apart.
 */
import { isPlainObject, shown, validateProvenance } from "./media-integrity.mjs";
import { isMediaLedFullWidth, rendersMediaBed } from "./text-slots.mjs";
import { EVIDENCE_AUDIO_MODES } from "./evidence-audio.mjs";

/** Every key a `scene.media` object may carry. Mirrors `MediaField`. */
export const MEDIA_FIELD_KEYS = new Set([
  "type",
  "path",
  "mode",
  "fit",
  "matteColor", // solid letterbox fill for contain images; match the source edge
  "fill", // #1524: "blur" backdrop behind a contained picture (media-first or media-led fullWidth)
  "fullWidth", // #1559: full-canvas-width band on the media-led hook (default for contained pictures; false = legacy 820)
  "square", // 1:1 source in the full-width media-led hook: 1080x1080 band + 126px copy strip below it
  "focus",
  "cropFocus", // #1040: [0,1] CSS object-position ratio, not a source-space point
  "source",
  "animation",
  "volume",
  "audioIn", // #1525: scene-relative source-audio window, seconds
  "audioOut",
  "audioFadeIn",
  "audioFadeOut",
  "duckUnderNarration",
  "duckLevel",
  "audioMode", // #1560: "source" (default for evidence video) | "silent-by-design"
  "upscale",
  "videoStartOffsetMs",
  "evidence",
  "provenance",
  "contentKind",
  "subjects",
  "backdrop",
  // #1712: language of the pixels, not of the page DOM. `onScreenLanguage`
  // and `textKind` always travel together; `documentary` is the only path that
  // lets a Chinese slide stay in an English pack, and only with a reason.
  "onScreenLanguage",
  "textKind",
  "sourceLang",
  "sourceUrl",
  "documentary",
  "documentaryReason",
]);

/**
 * Every key `scene.media.backdrop` may carry. Mirrors `MediaField["backdrop"]`
 * in `remotion/src/types.ts`; the same drift test keeps both lists honest.
 */
export const BACKDROP_FIELD_KEYS = new Set([
  "type",
  "path",
  "source",
  "animation",
  "volume",
  "railVignette", // #156: opt out of the frame-level action-rail vignette (backdrop only)
  "upscale",
]);

/**
 * Keys that existed before the 2026-11-25 root rule and are now read by
 * nothing. They are accepted as no-ops so an old pack does not fail over a
 * dead field; there is no renderer path that consumes them.
 */
const LEGACY_MEDIA_FIELD_KEYS = new Set(["overlay"]);

/**
 * Guidance for an unknown media key, shared with the patch writer so both
 * surfaces name the same two repo-root paths (#846 review).
 */
export const FIX_UNKNOWN_MEDIA_KEY =
  "Fix the key name, or add the field to MediaField (scripts/short-video/remotion/src/types.ts) and MEDIA_FIELD_KEYS (scripts/short-video/lib/media-field-schema.mjs) in the same change — the two halves are one contract.";

/**
 * Validate the shape of every declared `scene.media` object.
 *
 * Deliberately FAILs on unknown keys: the shipped corpus uses only keys from
 * {@link MEDIA_FIELD_KEYS} (38 scene-data files / 95 declarations measured
 * recursively when this landed), and a
 * WARN would reproduce the always-noisy check this repo keeps deleting.
 *
 * @param {Array<Record<string, any>>} scenes
 * @returns {Array<{level: string, category: string, check: string, detail?: string, fix?: string}>}
 */
export function checkMediaFieldSchema(scenes) {
  const results = [];

  for (const scene of scenes ?? []) {
    const media = scene.media;
    if (media === undefined || media === null) continue;

    if (!isPlainObject(media)) {
      results.push({
        level: "fail",
        category: "Media",
        check: `Media field schema: Scene ${scene.id} media is an object or null`,
        detail: `media must be an object or null, got ${Array.isArray(media) ? "array" : typeof media}`,
        fix: "Declare media as `{ type, path, … }`, or set `media: null` for a deliberate CSS-only scene (#191).",
      });
      continue;
    }

    const unknown = Object.keys(media).filter(
      (key) => !MEDIA_FIELD_KEYS.has(key) && !LEGACY_MEDIA_FIELD_KEYS.has(key),
    );
    if (unknown.length > 0) {
      results.push({
        level: "fail",
        category: "Media",
        check: `Media field schema: Scene ${scene.id} keys are recognised`,
        detail: `unknown media key(s): ${unknown.sort().join(", ")} — nothing reads them, so the declaration has no effect`,
        fix: FIX_UNKNOWN_MEDIA_KEY,
      });
    }

    // mode:"card" is honored only where the MediaCard branch exists; elsewhere
    // it silently falls back to the full-bleed MediaBackground it exists to
    // prevent (#848 review). Fail at preflight instead of at render.
    const cardHonored =
      scene.visualType === "hook" ||
      (scene.visualType === "narrative" && scene.layout === "media-bottom-bar");
    if (media.mode === "card" && !cardHonored) {
      results.push({
        level: "fail",
        category: "Media",
        check: `Media field schema: Scene ${scene.id} mode "card" is honored by its layout`,
        detail: `mode:"card" renders only in HookScene and NarrativeScene media-bottom-bar; scene ${scene.id} is ${scene.visualType}/${scene.layout ?? "no layout"} — it would silently fall back to full-bleed MediaBackground`,
        fix: 'Switch the scene to a narrative with layout "media-bottom-bar", or drop mode:"card" and keep the default background render.',
      });
    }

    // #1524: `fill` is the bed behind a contained picture. It only makes sense
    // on the media-first layout (where the picture spans the content band) and
    // only with `fit: "contain"` — anything else silently paints a blur under
    // a cover-cropped picture, which changes nothing the viewer can name but
    // costs a second decode per scene. Two values: "blur" (a same-source
    // blurred copy extends the picture to the canvas edge) and "flat" (the
    // bare canvas: the picture is a screen, not a wall).
    if (media.fill !== undefined) {
      if (media.fill !== "blur" && media.fill !== "flat") {
        results.push({
          level: "fail",
          category: "Media",
          check: `Media field schema: Scene ${scene.id} fill is a known value`,
          detail: `media.fill must be "blur", "flat" (or absent), got ${shown(media.fill)} — nothing else is implemented`,
          fix: 'Use `fill: "blur"` for a same-source extension, `fill: "flat"` for the bare canvas, or drop the field.',
        });
      }
      if ((media.fit ?? "cover") !== "contain") {
        results.push({
          level: "fail",
          category: "Media",
          check: `Media field schema: Scene ${scene.id} fill requires contain`,
          detail: `media.fill is declared with fit "${media.fit ?? "cover"}" — the blur backdrop only fills the space a contained picture leaves`,
          fix: 'Add `fit: "contain"`, or drop media.fill and let cover crop the frame.',
        });
      }
      // 2026-12-06: the evidence card is a MediaBackground, so a contained
      // picture inside mode:"card" gets the same blurred bed as media-first.
      // The predicate above predates the card branch; refusing the field there
      // left a 2.9:1 capture as a white sliver in a black window (v1 of
      // ai-pace-pushback) with no legal way to declare the fix.
      const cardBed =
        scene.visualType === "narrative" &&
        scene.layout === "media-bottom-bar" &&
        media.mode === "card";
      if (!rendersMediaBed(scene) && !cardBed) {
        results.push({
          level: "fail",
          category: "Media",
          check: `Media field schema: Scene ${scene.id} fill is honored by its layout`,
          detail: `media.fill renders in NarrativeScene layout "media-first", a full-width media-led hook, or a media-bottom-bar evidence card; scene ${scene.id} is ${scene.visualType}/${scene.layout ?? "no layout"}${media.mode ? ` mode:"${media.mode}"` : ""} — the declaration would have no effect`,
          fix: 'Move the beat to layout "media-first", declare media.fullWidth on the media-led hook, or drop media.fill.',
        });
      }
    }

    // #1559: `fullWidth` is the media-led hook's full-canvas-width band. It
    // is a boolean, only legal on an effective media-led hook, and only with
    // a contained picture — "cover" already fills the frame, and a declaration
    // that renders nothing is the exact dead field this schema exists to catch.
    if (media.fullWidth !== undefined) {
      if (typeof media.fullWidth !== "boolean") {
        results.push({
          level: "fail",
          category: "Media",
          check: `Media field schema: Scene ${scene.id} fullWidth is a boolean`,
          detail: `media.fullWidth must be true or false, got ${shown(media.fullWidth)} (${typeof media.fullWidth})`,
          fix: "Use `fullWidth: true` to fill the canvas width, or `fullWidth: false` for the legacy 820 band.",
        });
      } else {
        if (media.fullWidth === true && !isMediaLedFullWidth(scene)) {
          results.push({
            level: "fail",
            category: "Media",
            check: `Media field schema: Scene ${scene.id} fullWidth is honored by its layout`,
            detail: `media.fullWidth renders only on an effective media-led hook with an evidence picture and fit:"contain"; scene ${scene.id} is ${scene.visualType}/${scene.layout ?? "no layout"}, mediaRole ${scene.mediaRole ?? "unset"}, fit "${media.fit ?? "cover"}"${scene.info?.chart ? `, chart "${scene.info.chart}"` : ""} — the declaration would have no effect`,
            fix: 'Move the picture to layout "media-led" with mediaRole:"evidence" and fit:"contain", or drop media.fullWidth.',
          });
        }
      }
    }

    // `square` is the 1:1 variant of the full-width media-led hook: the
    // picture owns 1080x1080 and the subject/number sit in the 126px strip
    // below it. It only means something with fullWidth + contain.
    if (media.square !== undefined) {
      if (typeof media.square !== "boolean") {
        results.push({
          level: "fail",
          category: "Media",
          check: `Media field schema: Scene ${scene.id} square is a boolean`,
          detail: `media.square must be true or false, got ${shown(media.square)} (${typeof media.square})`,
          fix: "Use `square: true` for a 1:1 full-width hook, or drop the field.",
        });
      } else if (media.square === true) {
        if (!isMediaLedFullWidth(scene)) {
          results.push({
            level: "fail",
            category: "Media",
            check: `Media field schema: Scene ${scene.id} square is honored by its layout`,
            detail: `media.square renders only on an effective media-led hook with fit:"contain" and fullWidth; scene ${scene.id} is ${scene.visualType}/${scene.layout ?? "no layout"}`,
            fix: 'Set layout:"media-led", mediaRole:"evidence", fit:"contain" and fullWidth:true, or drop media.square.',
          });
        }
      }
    }

    // #1525: source-audio window. Numeric, non-negative, and only meaningful
    // on a video. A window whose out-point precedes its in-point is silent
    // everywhere, which is not what a producer writing "audioOut" means.
    const audioEdges = ["audioIn", "audioOut", "audioFadeIn", "audioFadeOut"];
    for (const key of audioEdges) {
      if (media[key] === undefined) continue;
      if (typeof media[key] !== "number" || !Number.isFinite(media[key]) || media[key] < 0) {
        results.push({
          level: "fail",
          category: "Media",
          check: `Media field schema: Scene ${scene.id} ${key} is a non-negative number`,
          detail: `media.${key} must be seconds as a finite number ≥ 0, got ${shown(media[key])} (${typeof media[key]})`,
          fix: `Write media.${key} in seconds (e.g. 2.4), or drop the field.`,
        });
      }
    }
    if (
      typeof media.audioIn === "number" &&
      typeof media.audioOut === "number" &&
      media.audioOut <= media.audioIn
    ) {
      results.push({
        level: "fail",
        category: "Media",
        check: `Media field schema: Scene ${scene.id} audioOut follows audioIn`,
        detail: `audioIn ${media.audioIn}s / audioOut ${media.audioOut}s — the window is empty or reversed, so no source sound can play`,
        fix: "Make audioOut later than audioIn, or drop one edge.",
      });
    }
    if (audioEdges.some((key) => media[key] !== undefined) && media.type !== "video") {
      results.push({
        level: "fail",
        category: "Media",
        check: `Media field schema: Scene ${scene.id} audio window is on a video`,
        detail: `media.type is "${media.type}"; an image has no source audio to window`,
        fix: 'Set media.type to "video", or drop the audio fields.',
      });
    }
    if (media.duckUnderNarration !== undefined && typeof media.duckUnderNarration !== "boolean") {
      results.push({
        level: "fail",
        category: "Media",
        check: `Media field schema: Scene ${scene.id} duckUnderNarration is a boolean`,
        detail: `got ${shown(media.duckUnderNarration)} (${typeof media.duckUnderNarration})`,
        fix: "Use `duckUnderNarration: true` or `false`, or drop the field.",
      });
    }
    if (media.duckLevel !== undefined) {
      if (
        typeof media.duckLevel !== "number" ||
        !Number.isFinite(media.duckLevel) ||
        media.duckLevel < 0 ||
        media.duckLevel > 1
      ) {
        results.push({
          level: "fail",
          category: "Media",
          check: `Media field schema: Scene ${scene.id} duckLevel is in [0, 1]`,
          detail: `got ${shown(media.duckLevel)} — it is a gain multiplier, not a percentage`,
          fix: "Use a number between 0 and 1 (0.25 = quarter volume), or drop the field.",
        });
      }
      if (media.duckUnderNarration !== true) {
        results.push({
          level: "fail",
          category: "Media",
          check: `Media field schema: Scene ${scene.id} duckLevel has an effect`,
          detail:
            "duckLevel is declared without duckUnderNarration:true — the renderer will never read it",
          fix: "Add `duckUnderNarration: true`, or drop duckLevel.",
        });
      }
    }

    // #1560: evidence source audio is a declared default, and silence is an
    // explicit decision. The renderer materialises `source` into a whole-scene
    // low background bed (volume 0.25, duck 0.5) at render-props time, so a
    // `silent-by-design` scene that still carries a window or a positive gain
    // would describe two contradictory cuts.
    if (media.audioMode !== undefined) {
      if (!EVIDENCE_AUDIO_MODES.includes(media.audioMode)) {
        results.push({
          level: "fail",
          category: "Media",
          check: `Media field schema: Scene ${scene.id} audioMode is a known mode`,
          detail: `media.audioMode must be "source" or "silent-by-design", got ${shown(media.audioMode)} (${typeof media.audioMode})`,
          fix: 'Use audioMode: "source" to keep the clip\'s own sound, or "silent-by-design" to mute it on purpose.',
        });
      } else if (media.type !== "video") {
        results.push({
          level: "fail",
          category: "Media",
          check: `Media field schema: Scene ${scene.id} audioMode is on a video`,
          detail: `media.type is "${media.type}"; an image has no source audio to keep or mute`,
          fix: 'Set media.type to "video", or drop audioMode.',
        });
      } else if (media.audioMode === "silent-by-design") {
        if (audioEdges.some((key) => media[key] !== undefined)) {
          results.push({
            level: "fail",
            category: "Media",
            check: `Media field schema: Scene ${scene.id} silent-by-design has no window`,
            detail:
              "audioMode silent-by-design still declares an audioIn/audioOut window — the window can never be heard",
            fix: 'Drop the window fields, or switch to audioMode "source" and keep them.',
          });
        }
        if (typeof media.volume === "number" && media.volume > 0) {
          results.push({
            level: "fail",
            category: "Media",
            check: `Media field schema: Scene ${scene.id} silent-by-design is zero gain`,
            detail: `volume ${media.volume} contradicts silent-by-design`,
            fix: 'Set volume: 0 (or drop it), or switch to audioMode "source".',
          });
        }
      }
    }

    if (
      media.evidence !== undefined &&
      media.evidence !== null &&
      media.evidence !== true &&
      media.evidence !== false
    ) {
      results.push({
        level: "fail",
        category: "Media",
        check: `Media field schema: Scene ${scene.id} evidence is a boolean`,
        detail: `media.evidence must be true, false or null, got ${shown(media.evidence)} (${typeof media.evidence}) — any other value switches the provenance requirement off`,
        fix: "Use `evidence: true` on Evidence Media, `false`/`null` for an explicit non-evidence declaration, or drop the field.",
      });
    }

    // 2026-12-04 user rule: an image is shown whole. Real-ESRGAN's 256px tiles
    // can drop blocks (the Capitol 2×2 artifact); a scene must point at the
    // original asset, not at an `-upscaled` derivative. The image default now
    // resamples deterministically, so this catches the hand-written shortcut.
    const imagePath = typeof media.path === "string" ? media.path : "";
    if (/-upscaled\.(jpe?g|png|webp)$/i.test(imagePath)) {
      results.push({
        level: "fail",
        category: "Media",
        check: `Media field schema: Scene ${scene.id} image is a complete source`,
        detail: `media.path points at an upscaled derivative (${imagePath}) — Real-ESRGAN tiling can drop whole blocks, which reads as a chopped picture`,
        fix: 'Point at the original asset and set `upscale: false` (source already ≥720px) or `upscale: "resample"` (deterministic scale, no tiles).',
      });
    }

    // `upscale` gained a second, non-boolean member in #1399. Both render seams
    // spell the dispatch as `upscale === "resample" ? … : undefined`, so a
    // mistyped string ("resampl") silently falls through to Real-ESRGAN — the
    // exact path that rewrites chart glyphs. Catch it at preflight, where the
    // declared value is still visible.
    if (
      media.upscale !== undefined &&
      media.upscale !== true &&
      media.upscale !== false &&
      media.upscale !== "resample"
    ) {
      results.push({
        level: "fail",
        category: "Media",
        check: `Media field schema: Scene ${scene.id} upscale is a known strategy`,
        detail: `media.upscale must be true, false or "resample", got ${shown(media.upscale)} (${typeof media.upscale}) — any other value falls through to the Real-ESRGAN path`,
        fix: 'Use `upscale: false` to opt out, `upscale: "resample"` for glyph-safe charts/screenshots, or drop the field.',
      });
    }

    if (media.evidence === true && !media.provenance) {
      results.push({
        level: "fail",
        category: "Media",
        check: `Media field schema: Scene ${scene.id} evidence declares provenance`,
        detail:
          "media.evidence:true without media.provenance — the final media gate would reject this scene after sourcing; catch it at preflight instead",
        fix: "Add media.provenance (sourceUrl / selector / rect / clip / scale; clip must contain rect), or drop evidence:true.",
      });
    }

    if (media.provenance !== undefined && media.provenance !== null) {
      const { ok, errors } = validateProvenance(media.provenance);
      if (!ok) {
        results.push({
          level: "fail",
          category: "Media",
          check: `Media field schema: Scene ${scene.id} provenance is valid`,
          detail: `invalid provenance: ${errors.join("; ")}`,
          fix: "Fix the declaration (page CSS px; clip must contain rect), or recapture the element — shape and checks live in scripts/short-video/lib/media-integrity.mjs.",
        });
      }
    }
  }

  if (results.length === 0) {
    results.push({
      level: "pass",
      category: "Media",
      check: "Media field schema (keys / evidence / provenance)",
    });
  }
  return results;
}
