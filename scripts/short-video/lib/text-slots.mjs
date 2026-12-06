/**
 * Text slot contract — single source of truth for dynamic text layout.
 *
 * Three consumers read this module, and they must never disagree:
 *   - Remotion scene components (what size to render / shrink to)
 *   - the content-hint character budget
 *   - the verifier (what to assert the DOM against)
 *
 * (A fourth consumer, the HTML scene templates of the retired Playwright
 * path, was removed on 2026-09-01; the archive itself was deleted on
 * 2026-09-20 — see git history.)
 *
 * Before this module existed each of those hardcoded its own sizes, which is how
 * the same scene-data ended up rendering at 64px on one path and 80px on the
 * other, and how a clipped "THAT'S THE WHOLE POIN" passed every check.
 */
import { BRAND_FONT_STACK, HEADER_SLOTS } from "./safe-zones.mjs";
import { mediaRoleOf, MEDIA_ROLE } from "./media-role.mjs";

/**
 * Per-field typography defaults.
 *
 * `shrinkPriority` decides who gives up size first when a slot's fields no
 * longer fit: lowest shrinks first, so body detail goes before the headline.
 *
 * Readability floors (#688, user decision 2026-10-23). Before this the
 * contract carried the templates' own first-draft sizes: most on-screen copy
 * rendered at 20-36px, i.e. 2-3% of the 1080px frame. Measured against the 26
 * shipped content packs (1080 real text instances), 62% sat below the
 * platform's must-read floor of 48px (~4.4% of frame width) and below this
 * repo's own brand-system type scale (Labels 22-28 / Body 28-40) — "too small"
 * was a contract property, not a shrink-ladder accident. The copy class now
 * starts at 48px and the metadata class (source / badge / attribution /
 * verified) at 40px. The floor rule is round(0.72 x preferred) (decision 46)
 * with FIVE standing exceptions the fields carry inline. Above the rule
 * (stricter): subject 64 -> 48 (rule 46), numberLabel 48 -> 36 (35), stat
 * 240 -> 180 (173). Below it (relaxed): revealText 80 -> 56 (58), bigNumber
 * 240 -> 150 (173, decision 72). Every other field satisfies the rule exactly.
 *
 * The lead class moved up with it where — and only where — the loop's
 * hierarchy-ratio rule (docs/conventions/visual-design-loop.md: adjacent
 * levels >= 1.25x) demands it: company 48 -> 60 (60 / 48 copy = 1.25), title
 * 48 -> 60, label 36 -> 60, result 56 -> 64, statCard 56 -> 64 (64 / 48
 * numberLabel = 1.33). Without these a title would sit at the SAME size as
 * its own body text. subject (64) and brand (72) were left alone: their
 * adjacent ratios already hold (badge 40 -> 64 = 1.6; brand 72 -> tagline
 * 48 = 1.5), and the hero band they share is the binding vertical constraint.
 * hero/giant anchors (hookText 78, revealText 80, bigNumber/stat 240) keep
 * their sizes; the template-derived floors on bigNumber (150, decision 72)
 * and stat (180) stand.
 *
 * Raising a preferredSize also tightens the writing budget: slotCharBudget()
 * divides the measured box width by it, so a 22 -> 48px move roughly halves
 * the chars a slot can hold. That is the intended trade — bigger type means
 * shorter copy — and the budget stays a warn-level hint; the render-time
 * TextGate remains the hard gate.
 */
export const SLOT_FIELDS = {
  // Narrative body fields
  result: { preferredSize: 64, minSize: 46, fontWeight: 900, shrinkPriority: 40 },
  company: { preferredSize: 60, minSize: 43, fontWeight: 900, shrinkPriority: 30 },
  action: { preferredSize: 48, minSize: 35, fontWeight: 700, shrinkPriority: 20 },
  context: { preferredSize: 48, minSize: 35, fontWeight: 600, shrinkPriority: 10 },
  source: {
    preferredSize: 40,
    minSize: 29,
    fontWeight: 600,
    shrinkPriority: 5,
    required: false,
    tier: "metadata",
  },

  // Hook fields
  subject: { preferredSize: 64, minSize: 48, fontWeight: 900, shrinkPriority: 35 },
  bigNumber: {
    preferredSize: 240,
    minSize: 150,
    fontWeight: 900,
    letterSpacing: -10,
    shrinkPriority: 45,
    // rough-notation circles this number; the annotation is part of the slot.
    annotationPolicy: "circle",
    maxLines: 1,
    wrapPolicy: "none",
  },
  numberLabel: { preferredSize: 48, minSize: 36, fontWeight: 800, shrinkPriority: 25 },
  hookText: { preferredSize: 78, minSize: 56, fontWeight: 900, shrinkPriority: 35 },
  revealText: { preferredSize: 80, minSize: 56, fontWeight: 900, shrinkPriority: 35 },

  // Other templates
  // A quote is the page's one argument; 48px put it BELOW the 68px burned
  // subtitle, so the loudest line on screen was the caption (v1 scene 5). The
  // gate still shrinks when a long quote cannot hold two lines at 96.
  quote: { preferredSize: 96, minSize: 69, fontWeight: 600, shrinkPriority: 35 },
  title: { preferredSize: 60, minSize: 43, fontWeight: 900, shrinkPriority: 35 },
  attribution: {
    preferredSize: 40,
    minSize: 29,
    fontWeight: 700,
    shrinkPriority: 10,
    tier: "metadata",
  },
  tagline: { preferredSize: 48, minSize: 35, fontWeight: 600, shrinkPriority: 15 },
  topic: { preferredSize: 48, minSize: 35, fontWeight: 700, shrinkPriority: 15 },
  // Focus number family: bigNumber and stat are the same concept (one giant
  // number the whole scene is about). T5 unified them at 240/180 single-line.
  stat: {
    preferredSize: 240,
    minSize: 180,
    fontWeight: 900,
    letterSpacing: -10,
    shrinkPriority: 45,
    // DataScene draws an animated circle around the number.
    annotationPolicy: "circle",
    maxLines: 1,
    wrapPolicy: "none",
  },

  // T5 registrations: fields the Remotion templates already render, now under
  // contract. Preferred sizes were the templates' current sizes at T5 and are
  // the copy/metadata readability floors as of #688; floors follow the
  // round(0.72 × preferred) rule (spec decision 46).
  badge: { preferredSize: 40, minSize: 29, fontWeight: 900, shrinkPriority: 8, tier: "metadata" },
  brand: { preferredSize: 72, minSize: 52, fontWeight: 900, shrinkPriority: 38 },
  label: { preferredSize: 60, minSize: 43, fontWeight: 700, shrinkPriority: 25 },
  subtext: { preferredSize: 48, minSize: 35, fontWeight: 600, shrinkPriority: 12 },
  detail: { preferredSize: 48, minSize: 35, fontWeight: 600, shrinkPriority: 8 },
  subtitle: { preferredSize: 48, minSize: 35, fontWeight: 700, shrinkPriority: 12 },
  note: { preferredSize: 48, minSize: 35, fontWeight: 600, shrinkPriority: 10 },
  // Contrast chip columns; each entry gates as left[i] / right[i].
  left: { preferredSize: 48, minSize: 35, fontWeight: 700, shrinkPriority: 15 },
  right: { preferredSize: 48, minSize: 35, fontWeight: 700, shrinkPriority: 15 },
  vs: { preferredSize: 48, minSize: 35, fontWeight: 900, shrinkPriority: 8 },
  verified: {
    preferredSize: 40,
    minSize: 29,
    fontWeight: 700,
    shrinkPriority: 8,
    tier: "metadata",
  },
  points: { preferredSize: 48, minSize: 35, fontWeight: 700, shrinkPriority: 15 },
  // One hook stat card, gated WHOLE: num and unit share a nowrap row, so their
  // widths compete and cannot be gated independently. The gate injects the
  // card's number size; unit/label render at fixed ratios (0.5× / 0.5×).
  statCard: { preferredSize: 64, minSize: 46, fontWeight: 900, shrinkPriority: 40 },
};

/** Slot defaults applied to every field unless the field overrides them. */
const SLOT_DEFAULTS = {
  fontFamily: BRAND_FONT_STACK,
  fontWeight: 700,
  letterSpacing: 0,
  lineHeight: 1.15,
  maxLines: 2,
  wrapPolicy: "wrap",
  annotationPolicy: "none",
  /** Frame by which entrance animations and annotations have settled. */
  settledFrame: 40,
  required: true,
  tier: "copy",
};

/**
 * Readability tiers (#688) — the floor a field's preferredSize must clear.
 *
 * `copy` is the default: everything a viewer must actually read. `metadata` is
 * for text that is context rather than message. The tier lives on the contract
 * (not in a test list) so adding a field forces its author to pick a floor, and
 * omitting the tier fails safe to the stricter one.
 */
export const READABILITY_TIERS = { copy: 48, metadata: 40 };

/**
 * Measured content-box widths, keyed by slot id.
 *
 * These are measured, not derived: `maxWidth` in the components applies to the
 * content box (no box-sizing reset in Remotion), so subtracting padding again
 * would understate the space available and shrink text that actually fits.
 */
export const MEASURED_MAX_WIDTH = {
  // media-overlay bottom band: band width 820 - 2*SPACING['2xl'] = 756,
  // minus its own horizontal padding 2*SPACING['2xl'] = 64 → content box 692.
  "narrative.media-overlay.result": 692,
  "narrative.media-overlay.context": 692,
  "narrative.media-overlay.source": 692,
  // media-overlay top band: maxWidth 820, no padding
  "narrative.media-overlay.company": 820,
  "narrative.media-overlay.action": 820,
  // media-split right column: measured content box 372 (column maxWidth
  // 420 − 2*SPACING.xl, no padding), verified by measure-slot-widths.mjs.
  "narrative.media-split.result": 372,
  "narrative.media-split.context": 372,
  "narrative.media-split.source": 372,
  "narrative.media-split.company": 372,
  "narrative.media-split.action": 372,

  // Slot-based templates: `left: SAFE_ZONES.left` + `right: SAFE_ZONES.right`
  // gives every slot a content box of 1080 - 60 - 200 = 820.
  "hook.hero-center.subject": 820,
  "hook.hero-center.bigNumber": 820,
  "hook.hero-center.numberLabel": 820,
  "hook.hero-center.hookText": 820,
  "hook.hero-center.revealText": 820,
  "hook.hero-center.source": 820,
  "stat-reveal.hero-center.bigNumber": 820,
  "stat-reveal.hero-center.numberLabel": 820,
  "stat-reveal.hero-center.source": 820,
  "cta.hero-center.subject": 820,
  "cta.hero-center.tagline": 820,
  "cta.hero-center.topic": 820,
  "callout.hero-center.title": 820,
  "callout.hero-center.quote": 820,
  "callout.hero-center.attribution": 820,

  // FullscreenMedia anchors the source label at `left: SAFE_ZONES.left` with no
  // right bound today, so a long source can run under the action rail. The
  // contract caps it at the safe-zone width; T5 makes the component honour it.
  "fullscreen.source": 820,
  // Remotion fullscreen uses the media layout; same measured cap as the HTML
  // path — T5 makes FullscreenMedia honour the right bound.
  "fullscreen.media.source": 820,

  // T5: widths for the newly registered templates. Every value below was
  // verified in a real Chromium render by measure-slot-widths.mjs (Ticket D):
  // the probe reports the constraint each gate's surroundings actually grant.
  // media-bottom-bar: the bar IS the [data-text-container]; its content box
  // (maxWidth 772 minus horizontal padding 2*SPACING.xl) measured at 724.
  "narrative.media-bottom-bar.company": 724,
  "narrative.media-bottom-bar.action": 724,
  "narrative.media-bottom-bar.result": 724,
  "narrative.media-bottom-bar.source": 724,
  // media-first (#1524): same 820 band + same padding as the bottom bar, so the
  // content box is identical; the difference is where the block sits, not how
  // wide a line may be.
  "narrative.media-first.company": 724,
  "narrative.media-first.result": 724,
  "narrative.media-first.source": 724,
  "narrative.media-overlay.badge": 820,
  // stacked-cards: card fields sit inside padded+bordered cards inside the
  // 820 band (measured 752); source renders OUTSIDE the cards, so it gets
  // the full band width.
  "narrative.stacked-cards.company": 752,
  "narrative.stacked-cards.context": 752,
  "narrative.stacked-cards.action": 752,
  "narrative.stacked-cards.result": 752,
  "narrative.stacked-cards.source": 820,
  // The badge chip sits directly in the 820 band container (the gate wraps
  // the chip, so its padding/border stay inside the slot) — measured by
  // measure-slot-widths.mjs (T9, decision 65).
  "narrative.stacked-cards.badge": 820,
  // Both hook layouts draw their kicker badge in the shared header left slot
  // (#1561) — 663px, not the full 820 band. A badge longer than this shrinks
  // inside the slot instead of growing under the BRIEFING chip.
  "hook.hero-center.badge": HEADER_SLOTS.badge.textWidth,
  "hook.hero-center.subtitle": 820,
  "hook.hero-center.subtitleHighlight": 820,
  // media-led hook: same 820 safe band; the text rows live in the letterbox
  // zones above/below the contained picture or on the cover scrim, never over
  // the picture's focal content.
  "hook.media-led.badge": HEADER_SLOTS.badge.textWidth,
  "hook.media-led.subject": 820,
  "hook.media-led.bigNumber": 820,
  "hook.media-led.numberLabel": 820,
  "hook.media-led.source": 820,
  // One stat card's content box (three flex:1 cards in the 820 support band,
  // each with its own border+padding) — measured 200.
  "hook.hero-center.statCard": 200,
  "stat-reveal.hero-center.label": 820,
  "stat-reveal.hero-center.subtext": 820,
  "cta.hero-center.brand": 820,
  // The action stamp's border+padding lives OUTSIDE the gate, so the honest
  // available width is the safe band minus that decoration — measured 736.
  "cta.hero-center.action": 736,
  "quote.hero-center.quote": 820,
  "quote.hero-center.source": 820,
  "quote.hero-center.verified": 820,
  "context.hero-center.badge": 820,
  // Context hero card content box (820 band − card padding/border) — measured 744.
  "context.hero-center.title": 744,
  "context.hero-center.context": 744,
  "context.hero-center.detail": 744,
  "contrast.hero-center.title": 820,
  "contrast.hero-center.vs": 820,
  "contrast.hero-center.note": 820,
  // Contrast chips sit in a wrapping flex row inside their card; each chip's
  // gate may span the whole card content box — measured 768.
  "contrast.hero-center.left": 768,
  "contrast.hero-center.right": 768,
  "data.hero-center.stat": 820,
  "data.hero-center.label": 820,
  "data.hero-center.subtext": 820,
  "data.hero-center.source": 820,
  "info-card.hero-center.title": 820,
  "info-card.hero-center.subtitle": 820,
  // Info card content box (820 band − card padding/border) — measured 752.
  "info-card.hero-center.points": 752,

  // #1215 information topologies. Each width is the content box the layout
  // actually grants, measured from the portrait geometry:
  // - stat-reveal set piece: full 820 band (the comparison rail is graphic).
  // - data year/source: 300px left column, 382px card content
  //   (440 − 2×28 padding − 2×1 border).
  // - contrast split: two 380px column cards, 328px content
  //   (380 − 2×24 padding − 2×2 border).
  // - context flow: 480px nodes, 430px content (480 − 2×24 − 2×1).
  // - info-card array: 820 at the top; the 5–11 card branch's content box is
  //   216px, and the other branches pass `slotWidth` explicitly at render.
  "stat-reveal.set-piece.bigNumber": 820,
  "stat-reveal.set-piece.label": 820,
  // The comparison rail gives the baseline 512px; the big number owns 820.
  "stat-reveal.set-piece.subtext": 512,
  "stat-reveal.set-piece.source": 820,
  "data.year-source.stat": 300,
  "data.year-source.label": 300,
  // 440px card − 2×28 padding − 2×1 border.
  "data.year-source.subtext": 382,
  "data.year-source.source": 820,
  "data.chart-card.stat": 392,
  // The label sits above the 440px chart, not inside it: full 820 band.
  "data.chart-card.label": 820,
  "data.chart-card.subtext": 392,
  "data.chart-card.source": 820,
  // Native chart scene: the 820 band above/below the 820×620 panel. The
  // chart's own SVG labels are checked by the info grammar, not by TextGate.
  "data.chart.label": 820,
  "data.chart.subtext": 820,
  "data.chart.source": 820,
  "contrast.split.title": 820,
  // One 380px column card minus its 26px side padding.
  "contrast.split.left": 328,
  "contrast.split.right": 328,
  "contrast.split.vs": 820,
  "contrast.split.note": 820,
  // 480px node minus its 24px side padding and 1px border.
  // The badge node is 360px wide, not the 480px causal nodes.
  "context.flow.badge": 310,
  "context.flow.title": 430,
  "context.flow.context": 430,
  "context.flow.detail": 430,
  "info-card.array.title": 820,
  "info-card.array.subtitle": 820,
  // 250px card − 2×16 padding − 2×1 border.
  "info-card.array.points": 216,
};

/**
 * Measured group budgets: the vertical content-box height a multi-field band
 * may occupy before the group gate starts shrinking fields (T9, decision 68).
 *
 * Like the widths above these are constraints the surroundings grant, not the
 * content's own height — keyed by the group id the template puts on its
 * `data-text-group` band. Current calibration (media-overlay, safe zone
 * y ∈ [220, 1150]):
 *   - bottom band 312 — the same four-row ceiling media-bottom-bar's bar caps
 *     at (MEDIA_BOTTOM_BAR.textBarHeight), anchored at y=1150;
 *   - top band 618 — from the safe-zone top (220) down to the bottom band's
 *     highest possible top edge (1150 − 312 = 838), so the two overlay bands
 *     can never overlap.
 */
const MEASURED_MAX_HEIGHT = {
  "narrative.media-overlay.top-band": 618,
  "narrative.media-overlay.bottom-band": 312,
};

/**
 * Hook subject row geometry (#422).
 *
 * `texts.subjectLogo` renders a logo in the SAME flex row as the subject gate,
 * so the row's budget is shared: the logo's box and the row gap are already
 * spent before the text starts. The slot contract measures the BAND (820); the
 * text may only use what is left.
 *
 * Sizes are the row's current design (brand-system.md's logo ≥120px target is
 * a #291 redesign question, not this fix's scope).
 */
export const HOOK_SUBJECT_ROW = { logoSize: 96, gap: 24 };

/**
 * Content-box width the hook subject text actually has to render into.
 *
 * Single source for the scene component and the contract test — the component
 * must not re-derive the subtraction, or the two drift and the row overflows
 * the band again (which is exactly what cancelled the render in #422).
 *
 * @param {{hasLogo?: boolean}} [opts]
 * @returns {number}
 */
export function hookSubjectTextWidth({ hasLogo = false } = {}) {
  const band = MEASURED_MAX_WIDTH["hook.hero-center.subject"];
  if (!band) {
    throw new Error(
      "hook.hero-center.subject has no measured width — measure the band before deriving the logo row",
    );
  }
  return hasLogo ? band - HOOK_SUBJECT_ROW.logoSize - HOOK_SUBJECT_ROW.gap : band;
}

/**
 * Resolve a band's group contract. Throws rather than guessing, exactly like
 * `getSlot` does for unmeasured widths.
 *
 * @param {string} groupId
 * @param {{maxHeight?: number}} [overrides] fixture-only budget override
 * @returns {{groupId: string, maxHeight: number}}
 */
export function getGroup(groupId, overrides = {}) {
  const maxHeight = overrides.maxHeight ?? MEASURED_MAX_HEIGHT[groupId];
  if (maxHeight === undefined) {
    throw new Error(
      `Group ${groupId} has no measured maxHeight — measure the band's vertical ` +
        "budget and add it to MEASURED_MAX_HEIGHT (do not derive it from padding maths)",
    );
  }
  return { groupId, maxHeight };
}

/** Layout the Remotion narrative template has always fallen back to. */
export const DEFAULT_NARRATIVE_LAYOUT = "media-bottom-bar";

/** The hook layout where the MEDIA is the protagonist and text yields. */
export const HOOK_MEDIA_LED_LAYOUT = "media-led";

/**
 * Whether `scene` renders the media-led hook layout.
 *
 * One predicate for both consumers, because they must never disagree: the
 * renderer (HookScene, which dispatches to HookMediaLed) and the contract
 * resolution (resolveRenderLayout, which decides whose texts are judged).
 * #190's whole point is that validation and rendering read the same layout;
 * two prose-coupled copies of `layout === … && scene.media` are exactly the
 * drift this function removes.
 *
 * A picture must be BOUND: with no picture the hook renders hero-center, and
 * claiming media-led there would judge its claim texts against a map that
 * registers none of them. A native candle chart IS that picture (#1405): the
 * baked series draws in the media band, so the hook has a protagonist even
 * though no raster file exists.
 *
 * @param {{visualType?: string, layout?: string, media?: object|null,
 *          info?: {chart?: string}}} [scene]
 * @returns {boolean}
 */
export function isMediaLedHook(scene) {
  if (scene?.visualType !== "hook" || scene?.layout !== HOOK_MEDIA_LED_LAYOUT) return false;
  // 2026-11-18 (media role B): a decorative still/capture cannot claim the
  // media-led hook; only evidence media (or a real chart pin) may.
  if (scene?.info?.chart === "candle") return true;
  return Boolean(scene?.media) && mediaRoleOf(scene) === MEDIA_ROLE.EVIDENCE;
}

/**
 * Whether the media-led hook renders the full-width band (#1559).
 *
 * Default: a contained VIDEO evidence picture fills the canvas width (1080×608)
 * with the same-source blur behind it. This is the "official demo" case the
 * ticket names — the old 820×619 bed showed a 16:9 clip as a 820×461 strip with
 * black margins on both sides.
 *
 * An IMAGE keeps the legacy 820 band unless it declares `media.fullWidth: true`
 * (the regression baseline for CapCut / RunningHub, the two shipped image
 * hooks). `fullWidth: false` is the explicit legacy opt-out for either type;
 * preflight warns on a contained VIDEO that takes it, so the choice is visible
 * rather than silent.
 *
 * The native candle chart never takes this branch: it draws its own baked
 * series in the 820 band and has no raster picture to fill.
 *
 * @param {{visualType?: string, layout?: string, media?: object|null, info?: object}} scene
 * @returns {boolean}
 */
export function isMediaLedFullWidth(scene) {
  if (!isMediaLedHook(scene)) return false;
  const media = scene?.media;
  if (!media || media.mode === "card") return false;
  if ((media.fit ?? "cover") !== "contain") return false;
  if (media.fullWidth === false) return false;
  return media.fullWidth === true || media.type === "video";
}

/**
 * Whether a scene's layout actually renders the `media.fill` bed (#1524/#1634).
 *
 * Two layouts paint a contained picture on a bed: the narrative `media-first`
 * frame, and the full-width media-led hook. `checkMediaFieldSchema` fails a
 * `fill` declared anywhere else as a dead field, so every other consumer — the
 * same-package consistency warning (#1650) included — must use this one
 * predicate rather than re-deriving it.
 */
export function rendersMediaBed(scene) {
  return (
    (scene?.visualType === "narrative" && scene?.layout === "media-first") ||
    isMediaLedFullWidth(scene)
  );
}

/**
 * Visual types whose template owns more than one information layout (#1215).
 * `stat-reveal`, `data`, `contrast`, `context` and `info-card` consume
 * `scene.layout`; the remaining templates do not (narrative has its own set,
 * hook only the media-led variant, cta/quote are single-layout).
 */
export const INFO_LAYOUT_TYPES = new Set([
  "stat-reveal",
  "data",
  "contrast",
  "context",
  "info-card",
]);

/**
 * The layout the render layer actually uses for `scene` — the resolution
 * ShortVideo.tsx's renderScene performs before assertKnownTextFields.
 *
 * Narrative consumes scene.layout; hook consumes it ONLY for the media-led
 * variant (media-led hook, 2026-11-15: the picture is the protagonist and the
 * number yields — see HookMediaLed). Since #1215 the five information
 * templates (`INFO_LAYOUT_TYPES`) also consume `scene.layout`, defaulting to
 * "hero-center"; their new variants are registered in REMOTION_SLOT_MAP.
 * Every other template renders "hero-center" regardless of what scene-data
 * says. Contract validation (preflight and render) must resolve through this
 * function so both sides judge the same contract (#190).
 *
 * The media-led branch is conditional on `scene.media` because that is
 * literally what HookScene dispatches on: with no media the component renders
 * hero-center, so resolving media-led there would judge the fallback's texts
 * against a contract that registers none of them (claim fields → "Unknown text
 * field" mid-render). Resolution must match the renderer, not the intent —
 * both read the same predicate ({@link isMediaLedHook}).
 *
 * @param {{visualType: string, layout?: string, media?: object|null}} scene
 * @returns {string}
 */
export function resolveRenderLayout(scene) {
  if (scene.visualType === "narrative") {
    return scene.layout ?? DEFAULT_NARRATIVE_LAYOUT;
  }
  if (scene.visualType === "fullscreen") return "media";
  if (isMediaLedHook(scene)) return HOOK_MEDIA_LED_LAYOUT;
  if (INFO_LAYOUT_TYPES.has(scene.visualType)) return scene.layout ?? "hero-center";
  return "hero-center";
}

/**
 * Whether the scene's renderer has the contain band (#963).
 *
 * Only NarrativeScene's `media-bottom-bar` and `media-first` variants and
 * HookScene place a contained picture in a dedicated band. InfoCard /
 * Context / Contrast draw MediaBackground in a full-frame container, where
 * contain letterboxes the picture somewhere inside the frame — those scenes
 * keep cover rather than inherit a band they do not have. The layout is read
 * through resolveRenderLayout (the render-side authority) so a narrative with
 * media-split/media-overlay is not mistaken for the bottom-bar variant.
 *
 * Lives here (not in asset-sourcer.mjs) because both sides of the #1075
 * contract need it: the allocator decides whether it may WRITE `contain`, and
 * scene-rules decides whether a declared `contain` is legal. One predicate,
 * so the writer and the gate cannot disagree.
 *
 * @param {{visualType?: string, layout?: string}} scene
 * @returns {boolean}
 */
export function hasContainBand(scene) {
  if (!scene) return false;
  if (scene.visualType === "hook") return true;
  const layout = scene.visualType === "narrative" ? resolveRenderLayout(scene) : null;
  return layout === DEFAULT_NARRATIVE_LAYOUT || layout === "media-first";
}

/**
 * Whether `fit: "contain"` is legal on this scene at all (#1075).
 *
 * `fullscreen` is the second legal home: ShortVideo hands the scene to
 * FullscreenMedia before layout dispatch, so the picture occupies the whole
 * frame with no text block over it — a centred letterbox costs nothing and
 * crops nothing. That is the one place without a band where contain still
 * means what #963 decided it means ("third-party content survives intact").
 * Everywhere else a contained picture sits inside a full-frame container
 * behind a text block, which is the "框里套框" the 2026-11-05 decision ruled
 * out — those scenes get cover.
 *
 * @param {{visualType?: string, layout?: string, media?: {mode?: string}}} scene
 * @returns {boolean}
 */
export function allowsContainFit(scene) {
  if (!scene) return false;
  if (scene.media?.mode === "fullscreen") return true;
  return hasContainBand(scene);
}

/**
 * `HTML_SLOT_MAP`/`htmlSlotsFor()` were removed on 2026-09-02 with the
 * retired Playwright renderer (decision 59) — they had zero remaining
 * consumers in the live pipeline.
 *
 * Field classification for every Remotion template, by visualType + layout.
 *
 * Four categories per layout (spec decision 50):
 *   rendered            — always present; gated whenever it renders
 *   optional            — may be absent; gated whenever it renders
 *   control             — steer rendering (highlights, opt-outs), never gated
 *   intentionallyOmitted — the template deliberately does not render these
 *
 * Every rendered/optional field must carry a SLOT_FIELDS entry and a measured
 * width; the contract tests enforce both. This map is the single authority for
 * "which fields does a template know about" — anything else in a scene-data
 * texts block is a typo the render layer must reject (decision 51).
 */
export const REMOTION_SLOT_MAP = {
  narrative: {
    // `mediaOptOut` is deliberately absent from every texts list below: it is
    // a scene-level field (scene-rules, final-media-gate and the b-roll
    // orchestrator all read scene.mediaOptOut), not a text (decision 66).
    "media-bottom-bar": {
      // `action` is legal copy, but a full-bleed evidence page compacts the
      // rendered block to company + result (lib/media-copy.mjs). Card/backdrop
      // pages keep the four-row block.
      rendered: ["company", "action", "result"],
      control: ["highlight"],
      optional: ["source"],
      intentionallyOmitted: [],
    },
    // Media-first (#1524, 2026-11-24): the picture owns the content band and
    // the copy is deliberately SMALLER IN VOLUME, not smaller in type. Only
    // three rows exist here; `action`/`context`/`badge` are omitted so a scene
    // that still carries the old four-row stack fails preflight and Render
    // instead of quietly shrinking 60px type into a 256px box.
    "media-first": {
      rendered: ["result"],
      control: ["highlight"],
      optional: ["company", "source"],
      intentionallyOmitted: ["action", "context", "badge"],
    },
    "media-overlay": {
      rendered: ["company", "action", "result"],
      control: ["highlight"],
      optional: ["context", "source", "badge"],
      intentionallyOmitted: [],
    },
    "media-split": {
      rendered: ["company", "action", "result"],
      control: ["highlight"],
      optional: ["context", "source"],
      intentionallyOmitted: [],
    },
    "stacked-cards": {
      // Cards read label/value from company+context and action+result.
      rendered: ["company", "context", "action", "result"],
      control: ["highlight"],
      optional: ["source", "badge"],
      intentionallyOmitted: [],
    },
  },
  hook: {
    "hero-center": {
      // Mutually exclusive variants: exactly one renders per scene, so none is
      // "always present" — all go to optional and each is gated when present.
      rendered: [],
      // `stats` is a structural container: each card gates whole as
      // statCard[i] (num+unit share a nowrap row and cannot gate apart).
      // `highlight` (T8) is structured — { field, text } — and only annotates
      // a fragment of hookText when its field targets that claim.
      control: ["subjectLogo", "numberHighlight", "color", "stats", "highlight"],
      optional: [
        "subject",
        "bigNumber",
        "numberLabel",
        "hookText",
        "revealText",
        "source",
        "badge",
        "statCard",
      ],
      intentionallyOmitted: [],
    },
    // Media-led hook (2026-11-15): the picture is the protagonist. Number-led
    // only — the claim-led focal (hookText/revealText) has no registered slot
    // here, so a claim hook in media-led fails the contract instead of
    // silently rendering an ungated claim over the picture.
    //
    // `color` stays a control field, but it steers a DIFFERENT element than in
    // hero-center: there it paints the claim text, here it paints the strip's
    // bigNumber (HookMediaLed → accentColorFor, default amber). Both consumers
    // read the same ACCENT_COLORS map in tokens.ts, so a declared color is
    // honoured rather than accepted-and-ignored (#1375 review).
    "media-led": {
      rendered: [],
      control: ["numberHighlight", "color"],
      optional: ["subject", "bigNumber", "numberLabel", "source", "badge"],
      intentionallyOmitted: [],
    },
  },
  "stat-reveal": {
    "hero-center": {
      rendered: ["bigNumber"],
      control: [],
      optional: ["label", "subtext", "source"],
      intentionallyOmitted: [],
    },
    // #1215: the number is a set piece — count-up landing, a comparison
    // rail (subtext is the required baseline) and the conclusion below.
    "set-piece": {
      rendered: ["bigNumber"],
      control: [],
      optional: ["label", "subtext", "source"],
      intentionallyOmitted: [],
    },
  },
  cta: {
    "hero-center": {
      rendered: ["brand", "tagline"],
      control: ["brandHighlight"],
      optional: ["action", "topic"],
      intentionallyOmitted: [],
    },
  },
  quote: {
    "hero-center": {
      rendered: ["quote"],
      control: [],
      optional: ["source", "verified"],
      intentionallyOmitted: [],
    },
  },
  context: {
    "hero-center": {
      rendered: ["title", "context"],
      control: ["titleHighlight"],
      optional: ["badge", "detail"],
      intentionallyOmitted: [],
    },
    // #1215: badge → title → context → detail as causal nodes, top to bottom.
    flow: {
      rendered: ["title"],
      control: ["titleHighlight"],
      optional: ["badge", "context", "detail"],
      intentionallyOmitted: [],
    },
  },
  contrast: {
    "hero-center": {
      // left/right are string arrays; each entry gates as left[i] / right[i].
      rendered: ["title", "left", "right"],
      control: ["noteHighlight"],
      optional: ["vs", "note"],
      intentionallyOmitted: [],
    },
    // #1215: left/right columns with the first entry as the column lead.
    split: {
      rendered: ["title", "left", "right"],
      control: ["noteHighlight"],
      optional: ["vs", "note"],
      intentionallyOmitted: [],
    },
  },
  data: {
    "hero-center": {
      rendered: ["stat"],
      // `circle` toggles the animated annotation ring, not a text. The scene
      // field is spelled statLabel in scene-data; the contract field is
      // `label` (same typography family as stat-reveal's label).
      control: ["circle"],
      optional: ["label", "subtext", "source"],
      intentionallyOmitted: [],
    },
    // #1215: a 96px year/number, an institution pill and a ≥240px card.
    "year-source": {
      rendered: ["stat"],
      control: [],
      optional: ["label", "subtext", "source"],
      intentionallyOmitted: [],
    },
    // #1215: a framed chart card. Text is optional — a bound chart asset is
    // the content; `label` names the institution, `subtext` the reading.
    "chart-card": {
      rendered: [],
      control: [],
      optional: ["stat", "label", "subtext", "source"],
      intentionallyOmitted: [],
    },
    // #1398: a native SVG chart panel. The chart is the content; the title,
    // reading and source are all optional text slots around it.
    chart: {
      rendered: [],
      control: [],
      optional: ["label", "subtext", "source"],
      intentionallyOmitted: [],
    },
  },
  "info-card": {
    "hero-center": {
      rendered: ["title", "subtitle", "points"],
      control: ["titleHighlight"],
      optional: [],
      intentionallyOmitted: [],
    },
    // #1215: points as a staggered card array + a dot matrix for the count.
    array: {
      rendered: ["title", "points"],
      control: ["titleHighlight"],
      optional: ["subtitle"],
      intentionallyOmitted: [],
    },
  },
  fullscreen: {
    media: {
      rendered: [],
      control: [],
      optional: ["source"],
      intentionallyOmitted: [],
    },
  },
};

/**
 * Fields the renderer actually wires to `SplitHighlight` (#733 S2).
 *
 * This is the single authority for both T8 and the beat→highlight bridge:
 * `NarrativeScene` annotates result/action, `HookScene` annotates hookText.
 * A `texts.highlight` pointing anywhere else passes the shape/substring check
 * but renders no annotation (13/59 shipped highlights were dead data).
 */
const HIGHLIGHT_TARGET_FIELDS = Object.freeze({
  narrative: Object.freeze(["result", "action"]),
  hook: Object.freeze(["hookText"]),
});

/**
 * Annotatable string fields for a resolved visualType + layout. Filters the
 * wired list through the layout's rendered/optional slots so a hook layout
 * without `hookText` cannot accept a dead target.
 *
 * @param {string} visualType
 * @param {string} layout
 * @returns {string[]}
 */
export function annotatableTextFields(visualType, layout) {
  const wired = HIGHLIGHT_TARGET_FIELDS[visualType] ?? [];
  if (wired.length === 0) return [];
  const groups = remotionSlotsFor(visualType, layout);
  const available = new Set([...groups.rendered, ...groups.optional]);
  return wired.filter((field) => available.has(field));
}

/**
 * scene-data text keys that map to a differently spelled contract field.
 * DataScene's `statLabel` renders through the `label` slot (the large label
 * under a focus number), same typography family as stat-reveal's label.
 */
const FIELD_ALIASES = {
  data: { statLabel: "label" },
};

/**
 * Read a contract field's value from a scene's texts, resolving visualType
 * aliases (`data.statLabel` renders through the `label` slot).
 *
 * Consumers that walk REMOTION_SLOT_MAP need the same alias resolution the
 * renderer and `assertKnownTextFields` use; without it a data scene's label
 * looks absent to the contract and the empty-field check (#739) under-reads
 * the scene's largest object.
 *
 * @param {string} visualType
 * @param {Record<string, unknown>|undefined} texts
 * @param {string} field - contract field name (post-alias)
 * @returns {unknown} the declared value, or undefined when absent
 */
export function textFieldValue(visualType, texts, field) {
  const t = texts ?? {};
  if (t[field] !== undefined && t[field] !== null) return t[field];
  const aliases = FIELD_ALIASES[visualType] ?? {};
  for (const [key, aliased] of Object.entries(aliases)) {
    if (aliased !== field) continue;
    if (t[key] !== undefined && t[key] !== null) return t[key];
  }
  return undefined;
}

/**
 * Reject text fields a template does not know about (spec decision 51).
 *
 * A typo'd field would otherwise be silently ignored — the template renders
 * the fields it knows and drops the rest, which is exactly how bad copy used
 * to ship. Unknown fields make the render fail with the field name and a
 * registration pointer; `getSlot` produces that error for fields missing from
 * SLOT_FIELDS, the fallback throw covers fields that exist but were never
 * declared for this template.
 *
 * @param {string} visualType
 * @param {string} layout
 * @param {Record<string, unknown>} [texts]
 */
export function assertKnownTextFields(visualType, layout, texts) {
  const groups = remotionSlotsFor(visualType, layout);
  const known = new Set([...groups.rendered, ...groups.optional, ...groups.control]);
  // #1524: intentionallyOmitted is a CONTRACT statement, not a synonym for
  // "unknown but tolerated". A media-first scene that still carries `action`
  // would draw nothing and read as a shorter version of the same script — the
  // exact silent downgrade this layout exists to prevent. Fail it by name.
  const omitted = new Set(groups.intentionallyOmitted ?? []);
  const aliases = FIELD_ALIASES[visualType] ?? {};
  const t = texts ?? {};
  // Rendered fields are contract-promised: the template draws them
  // unconditionally, so absent data would ship a hollow scene (T9, spec
  // audit of the T5 claim). Only ABSENCE fails — an empty string or empty
  // array present under its key stays a deliberate "render nothing" (#34).
  const missing = groups.rendered.filter(
    (field) => textFieldValue(visualType, t, field) === undefined,
  );
  if (missing.length > 0) {
    throw new Error(
      `Rendered text field(s) ${missing.map((f) => `"${f}"`).join(", ")} missing from ` +
        `scene-data texts for visualType "${visualType}" (layout "${layout}") — the ` +
        "template renders them unconditionally; add the data or move the field to optional",
    );
  }
  for (const key of Object.keys(t)) {
    const field = aliases[key] ?? key;
    if (omitted.has(field)) {
      throw new Error(
        `Text field "${key}" is intentionally omitted by layout "${layout}" ` +
          `(${visualType}) — this template does not draw it, so the declaration ` +
          `would silently shorten the scene. Remove the field, or move the beat ` +
          `to a layout that renders it.`,
      );
    }
    if (known.has(field)) continue;
    // Report the field by name, never by slot id: a SLOT_FIELDS entry with no
    // rendered slot for this layout used to reach getSlot() and fail with
    // "Slot <id> has no measured maxWidth", which reads like a measurement
    // gap and hid the real cause (this layout does not read the field).
    const hint = SLOT_FIELDS[field]
      ? "this layout does not render it (no slot has a measured width here) — remove it from scene-data or move the copy to a rendered field"
      : "declare it in REMOTION_SLOT_MAP or remove it from scene-data";
    throw new Error(
      `Unknown text field "${key}" for visualType "${visualType}" (layout "${layout}") — ${hint}`,
    );
  }
  // T8: `highlight` is structured — { field, text }. The renderer splits the
  // named field's copy around `text` and annotates ONLY that fragment; a
  // fragment that is not a substring of the field would silently render no
  // annotation (the old world wrapped the WHOLE field instead), so the render
  // fails with the offending data. The target field must itself be a known
  // string text — unknown names are caught by the key loop above, arrays
  // (stats/left/…) are not annotatable.
  const h = t.highlight;
  if (h !== undefined && h !== null) {
    if (
      typeof h !== "object" ||
      Array.isArray(h) ||
      typeof h.field !== "string" ||
      h.field === "" ||
      typeof h.text !== "string" ||
      h.text === ""
    ) {
      throw new Error(
        `highlight must be { field, text } — the texts field holding the copy and the ` +
          `exact substring to annotate (visualType "${visualType}", layout "${layout}"); ` +
          `got ${JSON.stringify(h)}`,
      );
    }
    const target = t[h.field];
    if (typeof target !== "string") {
      throw new Error(
        `highlight.field "${h.field}" is not a string text in this scene's texts ` +
          `(visualType "${visualType}", layout "${layout}") — set it, or point the ` +
          "highlight at the field that carries the copy",
      );
    }
    if (!target.includes(h.text)) {
      throw new Error(
        `highlight.text ${JSON.stringify(h.text)} is not a substring of texts.${h.field} ` +
          `${JSON.stringify(target)} (visualType "${visualType}", layout "${layout}") — ` +
          "the fragment must appear in the field verbatim",
      );
    }
    const annotatable = annotatableTextFields(visualType, layout);
    if (!annotatable.includes(h.field)) {
      throw new Error(
        `highlight.field "${h.field}" is not annotated by the renderer for visualType ` +
          `"${visualType}" (layout "${layout}") — it accepts only ` +
          `${annotatable.length > 0 ? annotatable.map((f) => `"${f}"`).join(", ") : "nothing"}; ` +
          "a highlight on any other field renders no annotation, so remove it or move the copy",
      );
    }
  }
}

/**
 * Build a slot id.
 *
 * @param {{visualType: string, layout?: string, field: string, index?: number}} parts
 * @returns {string}
 */
export function slotId({ visualType, layout, field, index }) {
  const resolvedLayout =
    layout ?? (visualType === "narrative" ? DEFAULT_NARRATIVE_LAYOUT : "hero-center");
  return `${visualType}.${resolvedLayout}.${field}${index === undefined ? "" : `[${index}]`}`;
}

/** Split `visualType.layout.field[index]` back into its parts. */
export function parseSlotId(id) {
  const match = /^([^.]+)\.([^.]+)\.([^[\]]+)(\[(\d+)\])?$/.exec(id);
  if (!match) {
    throw new Error(`Malformed slot id: ${id}`);
  }
  return {
    visualType: match[1],
    layout: match[2],
    field: match[3],
    index: match[5] === undefined ? undefined : Number(match[5]),
  };
}

/**
 * Resolve a slot's contract: field defaults, slot defaults and the measured
 * width, with any per-slot overrides applied last.
 *
 * Throws rather than guessing: an unmeasured width silently produces a slot
 * that either never shrinks or always shrinks.
 *
 * @param {string} id
 * @param {Partial<Record<string, unknown>>} [overrides]
 * @returns {Record<string, unknown>}
 */
export function getSlot(id, overrides = {}) {
  const { field, visualType, layout, index } = parseSlotId(id);
  const fieldDefaults = SLOT_FIELDS[field];
  if (!fieldDefaults) {
    throw new Error(
      `Unknown text field "${field}" (slot ${id}) — add it to SLOT_FIELDS before rendering it`,
    );
  }

  // Indexed slots (left[0], points[2], …) share their base field's width:
  // every entry of a repeated field renders in the same container.
  let maxWidth = MEASURED_MAX_WIDTH[id];
  if (!maxWidth && index !== undefined) {
    maxWidth = MEASURED_MAX_WIDTH[`${visualType}.${layout}.${field}`];
  }
  if (!maxWidth) {
    throw new Error(
      `Slot ${id} has no measured maxWidth — measure the container's content box ` +
        "and add it to MEASURED_MAX_WIDTH (do not derive it from padding maths)",
    );
  }

  const slot = {
    ...SLOT_DEFAULTS,
    ...fieldDefaults,
    container: id,
    maxWidth,
    maxHeight: null,
    ...overrides,
  };

  // rough-notation wraps its text in an inline-block with white-space:pre, so
  // annotated text can never wrap — it has to shrink instead.
  if (slot.annotationPolicy && slot.annotationPolicy !== "none") {
    slot.maxLines = 1;
    slot.wrapPolicy = "none";
  }

  return slot;
}

/**
 * Candidate sizes to try, from `preferredSize` down to the hard floor.
 *
 * The ladder stops dead at `minSize` — there is deliberately no "one more
 * notch" escape (an earlier draft allowed `minSize * 0.9`). Text that does not
 * fit at the floor is a content problem: callers must fail the render and let
 * the copy be rewritten, not quietly render something unreadable.
 *
 * T12 keeps this lattice as the fallback: remotion/src/components/
 * official-fit.ts may reorder it around an official layout-utils seed via
 * fitCandidatesFromSeed (same sizes, better probe order).
 *
 * @param {{preferredSize: number, minSize: number}} slot
 * @param {number} [step]
 * @returns {number[]}
 */
export function fitCandidates(slot, step = 2) {
  const sizes = [];
  for (let size = slot.preferredSize; size > slot.minSize; size -= step) {
    sizes.push(size);
  }
  sizes.push(slot.minSize);
  return sizes;
}

// Approximates the uppercase advance width of the serif fallback face
// (≈0.55em, wider than the sans design metrics). It only converts measured
// pixels into an advisory char count; being off does not create false
// security — the TextGate geometry layer still fails real overflow.
const AVG_UPPERCASE_EM = 0.55;

/**
 * Advisory character budget for a slot, derived from the slot contract
 * (MEASURED_MAX_WIDTH real content-box width ÷ SLOT_FIELDS preferredSize, per
 * spec decision 14/71). Single source for the content-hint budget in
 * scene-rules.mjs — do not rebuild the width/size arithmetic at call sites.
 *
 * Returns null when the slot has no measured width or the field declares no
 * preferredSize: callers must skip the field, never guess.
 *
 * @param {{visualType: string, layout?: string, field: string}} parts
 * @returns {number|null}
 */
export function slotCharBudget({ visualType, layout, field }) {
  const id = slotId({ visualType, layout, field });
  const maxWidth = MEASURED_MAX_WIDTH[id];
  if (!maxWidth) return null;
  const preferredSize = SLOT_FIELDS[field]?.preferredSize;
  if (!preferredSize) return null;
  return Math.floor(maxWidth / (preferredSize * AVG_UPPERCASE_EM));
}

/**
 * Order slots by who gives up size first (lowest shrinkPriority first).
 *
 * @param {string[]} ids
 * @returns {string[]}
 */
export function shrinkOrder(ids) {
  return [...ids].sort((a, b) => {
    const pa = SLOT_FIELDS[parseSlotId(a).field]?.shrinkPriority ?? Number.MAX_SAFE_INTEGER;
    const pb = SLOT_FIELDS[parseSlotId(b).field]?.shrinkPriority ?? Number.MAX_SAFE_INTEGER;
    return pa - pb;
  });
}

/**
 * Field classification of a Remotion template.
 *
 * With `layout` omitted, returns the whole layout map for the visualType.
 *
 * @param {string} visualType
 * @param {string} [layout]
 * @returns {Record<string, string[]> | Record<string, Record<string, string[]>>}
 */
export function remotionSlotsFor(visualType, layout) {
  const layouts = REMOTION_SLOT_MAP[visualType];
  if (!layouts) {
    throw new Error(
      `No Remotion slot mapping for visualType "${visualType}" — declare it in ` +
        "REMOTION_SLOT_MAP so the contract covers every field the template renders",
    );
  }
  if (layout !== undefined) {
    const groups = layouts[layout];
    if (!groups) {
      throw new Error(
        `No Remotion slot mapping for layout "${layout}" of visualType "${visualType}" — ` +
          "declare it in REMOTION_SLOT_MAP",
      );
    }
    return groups;
  }
  return layouts;
}
