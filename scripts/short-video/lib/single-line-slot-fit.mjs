/**
 * One-line slot fit — reject copy that cannot fit even at `minSize` before TTS.
 *
 * `bigNumber` and `stat` declare `maxLines: 1` / `wrapPolicy: "none"`. TextGate
 * shrinks from `preferredSize` down to `minSize` and then cancels the render;
 * it never wraps or shrinks below the floor. A value wider than the slot's
 * measured content box at `minSize` therefore has no legal render, yet the
 * character-budget hint only looks at `preferredSize` and never blocks.
 *
 * 2026-12-29 Phycoder scene 4: "8.1% → 75.0%" was 975px at the slot's 150px
 * floor against an 820px box, so TTS + render ran before `TextFitError`.
 * This check uses the same upper-bound brand-font advance table as the fixed
 * bar check and FAILs preflight with the exact shortened copy candidate.
 *
 * @module single-line-slot-fit
 */

import { estimateTextWidth } from "./brand-font-metrics.mjs";
import {
  MEASURED_MAX_WIDTH,
  SLOT_FIELDS,
  remotionSlotsFor,
  resolveRenderLayout,
  slotId,
  textFieldValue,
} from "./text-slots.mjs";

const CHECK = "Single-line slot fits at minSize";

function isOneLineNoWrap(contract) {
  return contract?.maxLines === 1 && contract?.wrapPolicy === "none";
}

/**
 * @param {Array<Record<string, any>>} scenes
 * @returns {Array<{level: "pass"|"fail", category: string, check: string,
 *                  detail?: string, fix?: string}>}
 */
export function checkSingleLineSlotFit(scenes = []) {
  const results = [];
  let checked = 0;

  for (const scene of scenes ?? []) {
    if (!scene?.visualType) continue;
    const layout = resolveRenderLayout(scene);
    let groups;
    try {
      groups = remotionSlotsFor(scene.visualType, layout);
    } catch {
      // An unknown template/layout is reported by checkTemplateContract.
      continue;
    }
    for (const field of [...groups.rendered, ...groups.optional]) {
      const contract = SLOT_FIELDS[field];
      if (!isOneLineNoWrap(contract)) continue;
      const value = textFieldValue(scene.visualType, scene.texts, field);
      if (typeof value !== "string" || value.trim() === "") continue;
      const slot = slotId({ visualType: scene.visualType, layout, field });
      const maxWidth = MEASURED_MAX_WIDTH[slot];
      if (!maxWidth) continue;
      const minSize = contract.minSize ?? contract.preferredSize;
      checked += 1;

      const text = value.trim();
      const width = estimateTextWidth(text, {
        fontSize: minSize,
        letterSpacing: contract.letterSpacing ?? 0,
      });
      if (width <= maxWidth) continue;

      results.push({
        level: "fail",
        category: "Layout",
        check: `${CHECK} — ${field} in ${scene.visualType}.${layout}`,
        detail:
          `Scene ${scene.id} ${field} is ${Math.round(width)}px wide at the ${minSize}px ` +
          `minimum against a ${maxWidth}px one-line box: "${text}". TextGate cannot shrink ` +
          "below minSize and will cancel the render after TTS.",
        fix:
          `Shorten ${field} so it fits ${maxWidth}px at ${minSize}px ` +
          `(verify with: node scripts/short-video/measure-text-width.mjs --slot ${slot} ` +
          `'<text>@${minSize}:${contract.fontWeight ?? 900}:${contract.letterSpacing ?? 0}').`,
      });
    }
  }

  if (results.length === 0) {
    results.push({
      level: "pass",
      category: "Layout",
      check: CHECK,
      detail:
        checked > 0
          ? `${checked} single-line slot(s) fit at minSize`
          : "no single-line no-wrap slots",
    });
  }
  return results;
}
