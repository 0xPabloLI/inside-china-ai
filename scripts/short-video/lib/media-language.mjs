/**
 * Media language contract (#1712, updated 2026-12-18).
 *
 * The page-capture translation path (#1706) only reaches DOM text. A downloaded
 * chart, UI crop, press photo, document page or conference slide carries its
 * language in the pixels, so the renderer cannot translate it and the
 * page-capture receipt cannot see it. This check makes the producer declare
 * what language the picture itself contains.
 *
 * English-pack policy (2026-12-18):
 *
 *   The test is one question: does the viewer need to READ this Chinese to
 *   get the information? Text surfaces must be English; product real objects
 *   keep their Chinese.
 *
 *   - Text surfaces (`chart` / `ui` / `slide` / `event-photo`) MUST be
 *     English. A still (`media.type !== "video"`) with `onScreenLanguage`
 *     zh / mixed FAILS for every `textKind` except `product`, with no
 *     documentary exception. Use the official English source, a text-layer
 *     translated capture (translation.json), or an English rebuild; if none
 *     is possible, drop the shot.
 *   - Product real objects (`textKind: "product"`) KEEP their Chinese. A logo,
 *     silkscreen or nameplate on the product / device / packaging is part of
 *     the object. A Chinese product still reports a WARN (confirm it is not a
 *     text surface) and does not fail; keep the whole picture intact and
 *     never crop or erase the logo. Add an English overlay when the Chinese
 *     carries a claim the viewer must read.
 *   - Video footage keeps the #1712 rules: Chinese chart / UI FAILS; a Chinese
 *     slide / event photo is allowed only as a declared documentary exception
 *     (`documentary: true` + `documentaryReason`) with English annotation, and
 *     a Chinese product label in video is a WARN.
 *
 * Legacy scenes that declare none of these fields are left alone. New
 * declarations opt in, and a partial declaration (one half of the pair) is
 * itself a failure: a field nothing reads is the exact dead-declaration shape
 * `media-field-schema.mjs` exists to catch.
 */

const ON_SCREEN_LANGUAGES = new Set(["en", "zh", "none", "mixed"]);
const TEXT_KINDS = new Set(["ui", "chart", "slide", "event-photo", "product", "none"]);
const SOURCE_LANGUAGES = new Set(["en", "zh", "other", "unknown"]);

const DOCUMENTARY_TEXT_KINDS = new Set(["slide", "event-photo"]);
const DATA_TEXT_KINDS = new Set(["chart", "ui"]);

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function shown(value) {
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "bigint") return `${value}n`;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function nonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

export function isHttpUrl(value) {
  if (!nonEmptyString(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * @param {Array<Record<string, any>>} scenes
 * @param {{ meta?: Record<string, any> | null }} [opts]
 * @returns {Array<{level: "pass"|"warn"|"fail", category: string, check: string, detail?: string, fix?: string}>}
 */
export function checkMediaLanguageContract(scenes, { meta = null } = {}) {
  const results = [];
  // The pipeline's default output is English. A Chinese-language pack can opt
  // out with meta.language: "zh" without losing the shape checks below.
  const englishPack = (meta?.language ?? "en") !== "zh";
  // New packs must declare the contract on every media scene; historical packs
  // stay report-only until they are migrated. `createdAt` is the migration
  // boundary, with an explicit flag for a backdated or imported pack.
  const explicitGate = meta?.assetLanguageGate;
  const declarationsRequired =
    englishPack &&
    (explicitGate === true ||
      (explicitGate !== false &&
        typeof meta?.createdAt === "string" &&
        meta.createdAt >= "2026-12-03"));

  for (const scene of scenes ?? []) {
    const media = scene?.media;
    if (!isPlainObject(media)) continue;

    const declared = [
      "onScreenLanguage",
      "textKind",
      "sourceLang",
      "sourceUrl",
      "documentary",
      "documentaryReason",
    ].some((key) => hasOwn(media, key));
    const hasLanguageField = hasOwn(media, "onScreenLanguage") || hasOwn(media, "textKind");
    const prefix = `Media language contract: Scene ${scene.id}`;
    // Anything that is not a video clip is a still image for the language
    // contract (a missing type fails closed as a still).
    const isStill = media.type !== "video";

    if (!declared) {
      if (declarationsRequired) {
        results.push({
          level: "fail",
          category: "Media",
          check: `${prefix} media language declaration is required`,
          detail:
            "new English packs must declare onScreenLanguage + textKind on every media scene (plus sourceLang / sourceUrl where known)",
          fix: "Declare the pair on media, or set meta.assetLanguageGate:false only for a documented legacy import.",
        });
      }
      continue;
    }

    // A new pack cannot satisfy the contract with provenance alone: sourceUrl
    // without the language pair is exactly the declaration shape the gate was
    // added to stop.
    if (declarationsRequired && !hasLanguageField) {
      results.push({
        level: "fail",
        category: "Media",
        check: `${prefix} media language pair is required`,
        detail:
          "sourceUrl / sourceLang alone do not say what language the pixels carry; declare onScreenLanguage + textKind",
        fix: "Add onScreenLanguage and textKind to the media object.",
      });
    }

    if (hasOwn(media, "onScreenLanguage") && !ON_SCREEN_LANGUAGES.has(media.onScreenLanguage)) {
      results.push({
        level: "fail",
        category: "Media",
        check: `${prefix} onScreenLanguage is known`,
        detail: `media.onScreenLanguage must be one of ${[...ON_SCREEN_LANGUAGES].join(", ")}; got ${shown(media.onScreenLanguage)}`,
        fix: "Use en / zh / none / mixed, or drop the field on a legacy scene.",
      });
    }

    if (hasOwn(media, "textKind") && !TEXT_KINDS.has(media.textKind)) {
      results.push({
        level: "fail",
        category: "Media",
        check: `${prefix} textKind is known`,
        detail: `media.textKind must be one of ${[...TEXT_KINDS].join(", ")}; got ${shown(media.textKind)}`,
        fix: "Use ui / chart / slide / event-photo / product / none, or drop the field on a legacy scene.",
      });
    }

    if (hasOwn(media, "sourceLang") && !SOURCE_LANGUAGES.has(media.sourceLang)) {
      results.push({
        level: "fail",
        category: "Media",
        check: `${prefix} sourceLang is known`,
        detail: `media.sourceLang must be one of ${[...SOURCE_LANGUAGES].join(", ")}; got ${shown(media.sourceLang)}`,
        fix: "Use en / zh / other / unknown, or drop the field.",
      });
    }

    if (hasOwn(media, "sourceUrl") && !isHttpUrl(media.sourceUrl)) {
      results.push({
        level: "fail",
        category: "Media",
        check: `${prefix} sourceUrl is an http(s) URL`,
        detail: `media.sourceUrl must be an http(s) URL when declared; got ${shown(media.sourceUrl)}`,
        fix: "Write the public page URL (https://…), or drop sourceUrl and keep media.source as the human label.",
      });
    }

    if (hasOwn(media, "documentary") && typeof media.documentary !== "boolean") {
      results.push({
        level: "fail",
        category: "Media",
        check: `${prefix} documentary is a boolean`,
        detail: `media.documentary must be true or false; got ${shown(media.documentary)} (${typeof media.documentary})`,
        fix: "Use `documentary: true` only for a slide / event photo video that must stay in its original language, or drop the field.",
      });
    }

    if (hasOwn(media, "documentaryReason") && !nonEmptyString(media.documentaryReason)) {
      results.push({
        level: "fail",
        category: "Media",
        check: `${prefix} documentaryReason is a non-empty string`,
        detail: `media.documentaryReason must explain why the original-language picture is retained; got ${shown(media.documentaryReason)}`,
        fix: "Write a short editorial reason (e.g. on-site backdrop, no official English version), or drop the field.",
      });
    }

    if (media.documentary === true && !nonEmptyString(media.documentaryReason)) {
      results.push({
        level: "fail",
        category: "Media",
        check: `${prefix} documentary true carries a reason`,
        detail:
          "documentary:true is an editorial exception; it must name why the original-language picture stays",
        fix: "Add media.documentaryReason with the editorial reason.",
      });
    }

    if (nonEmptyString(media.documentaryReason) && media.documentary !== true) {
      results.push({
        level: "fail",
        category: "Media",
        check: `${prefix} documentaryReason requires documentary:true`,
        detail: "a reason with documentary:false/absent is a dead declaration",
        fix: "Set documentary:true, or remove documentaryReason.",
      });
    }

    if (media.documentary === true && !DOCUMENTARY_TEXT_KINDS.has(media.textKind)) {
      results.push({
        level: "fail",
        category: "Media",
        check: `${prefix} documentary is limited to slide / event-photo`,
        detail: `documentary:true is not allowed for textKind ${shown(media.textKind)}; charts and UI must use an official English source or be rebuilt in English`,
        fix: "Remove documentary:true and replace the picture, or use textKind slide / event-photo if the picture really is an on-site documentary frame.",
      });
    }

    if (media.documentary === true && isStill) {
      results.push({
        level: "fail",
        category: "Media",
        check: `${prefix} documentary exception is limited to video`,
        detail: `media.type ${shown(media.type)} cannot carry documentary:true; every static image in an English pack must be English`,
        fix: "Drop documentary and use an official English source, a text-layer translated capture, or an English rebuild; keep documentary only for a video clip that must stay original.",
      });
    }

    if (hasOwn(media, "onScreenLanguage") !== hasOwn(media, "textKind")) {
      results.push({
        level: "fail",
        category: "Media",
        check: `${prefix} onScreenLanguage and textKind are declared together`,
        detail:
          "the gate needs both: onScreenLanguage says what language is visible, textKind says whether a documentary exception is even possible",
        fix: "Declare both fields on the media object, or drop both on a legacy scene.",
      });
    }

    if (media.textKind === "none" && media.onScreenLanguage !== "none") {
      results.push({
        level: "fail",
        category: "Media",
        check: `${prefix} textKind "none" agrees with onScreenLanguage`,
        detail: `textKind is "none" but onScreenLanguage is ${shown(media.onScreenLanguage)}`,
        fix: 'Use onScreenLanguage:"none" for a picture with no readable text, or name the text kind.',
      });
    }

    if (
      media.onScreenLanguage === "none" &&
      media.textKind !== "none" &&
      media.textKind !== "product"
    ) {
      results.push({
        level: "fail",
        category: "Media",
        check: `${prefix} onScreenLanguage "none" agrees with textKind`,
        detail: `onScreenLanguage is "none" but textKind is ${shown(media.textKind)}`,
        fix: 'Use textKind:"none" for a text-free picture, or declare the language that is actually visible.',
      });
    }

    // A data surface or an on-site frame needs an auditable source ladder. The
    // language fields can still be correct while the provenance is missing;
    // warn rather than fail so a legacy migration is report-only.
    if (["chart", "ui", "slide", "event-photo"].includes(media.textKind)) {
      if (!nonEmptyString(media.sourceUrl)) {
        results.push({
          level: "warn",
          category: "Media",
          check: `${prefix} sourceUrl is recorded`,
          detail: `textKind ${shown(media.textKind)} has no sourceUrl; the official-English-source check cannot be audited`,
          fix: "Add media.sourceUrl (the public page the picture came from) to the declaration.",
        });
      }
      if (!SOURCE_LANGUAGES.has(media.sourceLang)) {
        results.push({
          level: "warn",
          category: "Media",
          check: `${prefix} sourceLang is recorded`,
          detail: `textKind ${shown(media.textKind)} has no sourceLang; the source ladder cannot tell a Chinese page from an English one`,
          fix: "Add media.sourceLang (en / zh / other / unknown).",
        });
      }
    }

    if (!englishPack) continue;

    if (media.onScreenLanguage === "zh" || media.onScreenLanguage === "mixed") {
      if (media.textKind === "product") {
        results.push({
          level: "warn",
          category: "Media",
          check: `${prefix} product real object keeps its Chinese`,
          detail: `onScreenLanguage ${shown(media.onScreenLanguage)} on a ${isStill ? "still" : "video"} product real-object picture; a logo, silkscreen or device label is part of the product and stays as-is`,
          fix: "Keep the whole picture intact: do not crop or erase the logo. If the Chinese carries a claim the viewer must read, add an English overlay.",
        });
      } else if (isStill) {
        results.push({
          level: "fail",
          category: "Media",
          check: `${prefix} English pack has no Chinese still text surface`,
          detail: `onScreenLanguage ${shown(media.onScreenLanguage)} on a still ${shown(media.textKind)} image; text surfaces in an English pack must be English (a product real object uses textKind "product" and stays intact)`,
          fix: "Use the official English source, a text-layer translated capture (translation.json), or rebuild the graphic in English; if none is possible, drop the shot. Never crop a logo or other real object to dodge this check.",
        });
      } else if (DATA_TEXT_KINDS.has(media.textKind)) {
        results.push({
          level: "fail",
          category: "Media",
          check: `${prefix} English pack has no Chinese chart / UI`,
          detail: `onScreenLanguage ${shown(media.onScreenLanguage)} on a ${media.textKind} picture; an English title over it does not make the data surface English`,
          fix: "Use the official English source, or rebuild the chart / UI with English labels.",
        });
      } else if (DOCUMENTARY_TEXT_KINDS.has(media.textKind)) {
        if (media.documentary !== true) {
          results.push({
            level: "fail",
            category: "Media",
            check: `${prefix} Chinese slide / event photo is a declared documentary exception`,
            detail: `onScreenLanguage ${shown(media.onScreenLanguage)} on a ${media.textKind} picture without documentary:true`,
            fix: "If the original-language frame is the point, set documentary:true + documentaryReason and add English annotation for the claim and numbers.",
          });
        } else {
          results.push({
            level: "warn",
            category: "Media",
            check: `${prefix} documentary Chinese slide carries English annotation`,
            detail: `onScreenLanguage ${shown(media.onScreenLanguage)} is retained as documentary; the English overlay must cover the core claim and key numbers, not just repeat a generic label`,
            fix: "Add or verify the English lower-third / side panel; translate the numbers the viewer needs, or rebuild the slide as an English summary card.",
          });
        }
      }
    }

    if (media.sourceLang === "zh" && DATA_TEXT_KINDS.has(media.textKind)) {
      results.push({
        level: "warn",
        category: "Media",
        check: `${prefix} source-ladder-miss`,
        detail: `sourceLang is zh on a ${media.textKind} picture; the source ladder requires checking the official English site / English CMS / English press release before using a Chinese page`,
        fix: `Use the official English source and record its sourceUrl, or document why no English source exists.`,
      });
    }
  }

  return results;
}
