/**
 * Fixed-row copy fit — reject a bottom-bar row that would wrap before render.
 *
 * `media-bottom-bar` and `media-first` draw each row on a fixed one-line
 * height (`MEDIA_BOTTOM_BAR.rowHeights` / `MEDIA_FIRST.rowHeights`). A row
 * whose text is wider than the 724px content box wraps instead of shrinking:
 * TextGate's Fit accepts the wrapped box (its own height grew with it), and the
 * outer `overflow:hidden` container then clips it — the render dies at the
 * settled container assert, after the expensive render has already started.
 *
 * 2026-12-04 Nvidia review: `company: "FLEET INTELLIGENCE"` sat 720px against
 * the 724px box; one letter more and the scene was unrecoverable. This check
 * answers the same question in Node, with per-glyph advances measured from the
 * real brand font (`brand-font-metrics.mjs`), and FAILs with a copy fix.
 *
 * Scope is deliberately narrow: only the two layouts whose geometry is a fixed
 * row stack. The same text on `media-split`, a card or a text-only page has
 * its own container and is not judged here.
 *
 * @module bar-copy-fit
 */

import { estimateTextWidth } from "./brand-font-metrics.mjs";
import { compactMediaTexts, isCompactMediaScene } from "./media-copy.mjs";
import { MEDIA_BOTTOM_BAR, MEDIA_FIRST } from "./safe-zones.mjs";
import { MEASURED_MAX_WIDTH, SLOT_FIELDS, resolveRenderLayout, slotId } from "./text-slots.mjs";
import { isEventStory, isNewTextPlacementPack } from "./text-placement.mjs";

const CHECK = "Bar copy fits one line";

/** Rows each layout can draw, in reading order. */
const LAYOUT_ROWS = Object.freeze({
  "media-bottom-bar": ["company", "action", "result", "source"],
  "media-first": ["company", "result", "source"],
});

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * The rows the renderer will actually draw for this scene, mirroring
 * NarrativeScene: a compact evidence page keeps the two highest-signal rows;
 * `media-first` always compacts (its template calls compactMediaTexts too).
 */
export function renderedBarRows(scene) {
  if (scene?.visualType !== "narrative" || !scene.media) return [];
  const layout = resolveRenderLayout(scene);
  const allowed = LAYOUT_ROWS[layout];
  if (!allowed) return [];
  const texts = isPlainObject(scene.texts) ? scene.texts : {};
  // Compact selection uses the shared reading order (company/result first).
  const display =
    layout === "media-first" || isCompactMediaScene(scene) ? compactMediaTexts(texts) : texts;
  return allowed.filter((field) => {
    const value = display?.[field];
    return typeof value === "string" && value.trim() !== "";
  });
}

/**
 * @param {Array<Record<string, any>>} scenes
 * @param {{createdAt?: string, storyType?: string}} [meta]
 * @returns {Array<{level: "pass"|"warn"|"fail", category: string, check: string,
 *                  detail?: string, fix?: string}>}
 */
export function checkBarCopyFit(scenes, meta = {}) {
  const results = [];
  const enforce = isNewTextPlacementPack(meta) || isEventStory(meta);
  const level = enforce ? "fail" : "warn";
  let checked = 0;

  for (const scene of scenes ?? []) {
    if (scene?.visualType !== "narrative" || !scene.media) continue;
    const layout = resolveRenderLayout(scene);
    if (!LAYOUT_ROWS[layout]) continue;
    const texts = isPlainObject(scene.texts) ? scene.texts : {};

    for (const field of renderedBarRows(scene)) {
      const contract = SLOT_FIELDS[field];
      const slot = slotId({ visualType: "narrative", layout, field });
      const maxWidth = MEASURED_MAX_WIDTH[slot];
      if (!contract || !maxWidth) continue;
      checked += 1;

      const value = texts[field].trim();
      // The bar renders one line at the slot's preferred size. TextGate's
      // width check passes a wrapped line (the wrap divides the text into
      // lines that each fit), so the font never shrinks to avoid the wrap;
      // the fixed-height container then clips the extra line at settled.
      const width = estimateTextWidth(value, {
        fontSize: contract.preferredSize,
        letterSpacing: contract.letterSpacing ?? 0,
      });
      if (width <= maxWidth) continue;

      const rowHeight =
        layout === "media-first"
          ? MEDIA_FIRST.rowHeights[field]
          : MEDIA_BOTTOM_BAR.rowHeights[field];
      results.push({
        level,
        category: "Layout",
        check: `${CHECK} — ${field} in narrative.${layout}`,
        detail:
          `Scene ${scene.id} ${field} is ${Math.round(width)}px wide at ${contract.preferredSize}px ` +
          `in a ${maxWidth}px one-line row (row height ${rowHeight}px): "${value}" would wrap and ` +
          "overflow the fixed bar." +
          (level === "warn" ? " Legacy pack: fix this before re-rendering." : ""),
        fix:
          `Shorten ${field} (measure candidates with ` +
          `"node scripts/short-video/measure-text-width.mjs --slot ${slot} '<text>@${contract.preferredSize}:${contract.fontWeight}'"), ` +
          "or move this copy to a layout with its own container (media-split, stacked-cards, or a text-only scene).",
      });
    }
  }

  if (results.length === 0) {
    results.push({
      level: "pass",
      category: "Layout",
      check: CHECK,
      detail:
        checked > 0 ? `${checked} fixed-bar row(s) fit their one-line box` : "no fixed-bar rows",
    });
  }
  return results;
}
