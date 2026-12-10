/**
 * Visual components — brand system elements shared across all scenes.
 *
 * These replace the CSS classes of the retired HTML templates
 * (removed 2026-09-20, see git history)
 * with React components using safe-zones.mjs constants for positioning.
 *
 * All values are精确对照 from their templateCss() / baseStyles().
 */
import { staticFile, CanvasImage } from "remotion";
import { SLOT_FIELDS } from "../../../lib/text-slots.mjs";
import { BRAND_BAR, CANVAS, HEADER_SLOTS, COLOR, SAFE_ZONES } from "./shared";
import { TextGate } from "./text-gate";
import type { ReactNode } from "react";

// ── Background layers ──

/**
 * Radial glow — background GROUND colour, not light.
 *
 * The only remaining full-scene background decoration (#1215, 2026-11-15):
 * a corner vignette at 0.10–0.15 alpha, measured at +5.46 luminance levels
 * across a 900px area — visible as a ground tone. The 60px grid and the
 * scanline texture were retired with the frame line: each contributed at most
 * 2/255 levels, below discrimination threshold in the delivered frame. This
 * never marks a subject: a subject draws the eye through `useFocusLight`
 * (#738), which owns the soft and flash tiers.
 */
export const Glow: React.FC<{ color: "red" | "blue" }> = ({ color }) => {
  const config =
    color === "red"
      ? { top: -200, right: -200, size: 800, rgba: "rgba(239,68,68,0.15)" }
      : { bottom: -250, left: -200, size: 900, rgba: "rgba(77,139,255,0.10)" };
  return (
    <div
      style={{
        position: "absolute",
        width: config.size,
        height: config.size,
        ...(config.top !== undefined ? { top: config.top } : {}),
        ...(config.right !== undefined ? { right: config.right } : {}),
        ...(config.bottom !== undefined ? { bottom: config.bottom } : {}),
        ...(config.left !== undefined ? { left: config.left } : {}),
        background: `radial-gradient(circle, ${config.rgba} 0%, transparent 60%)`,
        borderRadius: "50%",
      }}
    />
  );
};

// ── Brand elements ──

/**
 * Channel brand bar — top-left, below the TikTok nav zone.
 *
 * `top` was 140 until 2026-10-28, which is NOT below the nav zone however the
 * comment read: a phone screenshot measured TikTok's top chrome (search bar /
 * tabs) at canvas y 69-171, and this bar's glyphs land at y 156-171 — inside
 * it. SAFE_ZONES.top (220) is the repo's own declared limit. 236 puts the bar
 * 65px clear of the chrome and 16px clear of SAFE_ZONES.top while keeping its
 * glyphs above the media band's picture in both the card and the full-bleed
 * layout, so it never lands on footage.
 */
export const BrandBar: React.FC<{
  showBrand?: boolean;
  showBriefing?: boolean;
  bleed?: boolean;
}> = ({
  showBrand = true,
  // `BRIEFING` is a header element, not a scene badge. A layout whose picture
  // starts at y=0 has no header band and must pass false; otherwise the chip
  // would sit on the footage.
  showBriefing = true,
  // Full-bleed picture: no 880px edge exists for the chip to sit on, so it
  // takes the frame's own 60px margin (see HEADER_SLOTS.briefing.bleed*).
  bleed = false,
}) => {
  const briefingRight = bleed ? HEADER_SLOTS.briefing.bleedRight : HEADER_SLOTS.briefing.right;
  // The chip centres on whatever occupies the left slot: the 60px lockup, or
  // the 78px kicker band the badge pill fills. Flex centring used to collapse
  // to the chip's own height when the lockup yielded, which put it 12.5px high.
  const briefingTop = showBrand ? HEADER_SLOTS.briefing.top : HEADER_SLOTS.briefing.topWithBadge;
  return (
    <div
      data-collision-group="header"
      style={{
        position: "absolute",
        top: HEADER_SLOTS.brand.top,
        left: HEADER_SLOTS.brand.left,
        // The chip is pinned by its own right inset; the row itself must reach
        // the frame edge so the bleed inset is not a negative offset.
        right: 0,
        display: "flex",
        alignItems: "center",
        gap: HEADER_SLOTS.gap,
      }}
    >
      {showBrand && (
        // Brand and badge are the SAME left slot (#1561): a scene that declares
        // a kicker badge yields the lockup for that scene. Drawing both is what
        // produced the ABot-World 0.5 overlap.
        <div
          data-collision-box="header.brand"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            // The lockup can land on a bright frame (the CapCut demo is a white
            // tree on snow). This is a text plate, not a picture scrim: it covers
            // only the mark and the wordmark, never the footage around them.
            background: "rgba(8,8,18,0.78)",
            padding: "6px 16px 6px 8px",
            borderRadius: 10,
          }}
        >
          <CanvasImage
            src={staticFile("assets/china-ai-news-mark-video.svg")}
            // objectFit is load-bearing, not decoration: <CanvasImage> renders a
            // <canvas> sized to the artwork's natural pixels, and a canvas defaults
            // to object-fit: fill — so a square box squashes this 648×420 mark.
            // See __tests__/canvas-image-fit-contract.test.mjs.
            style={{ width: 48, height: 48, objectFit: "contain" }}
          />
          <span
            style={{
              fontSize: 24,
              fontWeight: 900,
              color: COLOR.text,
              letterSpacing: "3px",
            }}
          >
            CHINA <span style={{ color: COLOR.brand }}>AI</span> NEWS
          </span>
        </div>
      )}
      {showBriefing && (
        <span
          data-collision-box="header.briefing"
          style={{
            // Pinned, not flex-centred: with no lockup the row was only as tall
            // as this chip, so its declared y was never honoured (measured 236
            // instead of 248.5 on the ERNIE hook).
            position: "absolute",
            right: CANVAS.width - briefingRight,
            top: briefingTop - HEADER_SLOTS.brand.top,
            fontSize: 20,
            fontWeight: 700,
            color: COLOR.textMuted,
            letterSpacing: "2px",
            padding: "5px 12px",
            background: "rgba(8,8,18,0.78)",
            border: "1px solid rgba(255,255,255,0.25)",
            borderRadius: 6,
          }}
        >
          BRIEFING
        </span>
      )}
    </div>
  );
};

/**
 * Badge pill — hook scene badge (NOT the breaking badge). Matches
 * .s-hook .badge-pill. `fontSize` is injected by the TextGate when gated
 * (the hook scenes always pass it); the default reads the contract's `badge`
 * preferredSize so an ungated preview cannot reintroduce the 22px badge #688
 * raised away, and so a future raise moves it too.
 */
export const BadgePill: React.FC<{
  text: string;
  fontSize?: number;
  /** Set only when the pill is a fixed header element (#1561). */
  collisionId?: string;
}> = ({ text, fontSize = SLOT_FIELDS.badge.preferredSize, collisionId }) => (
  <div
    data-collision-box={collisionId}
    style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 10,
      background: COLOR.red,
      color: "white",
      // The pill is a single-line label by design. Without this it WRAPS when
      // the header slot is narrower than the text (663px, #1561) and the
      // two-line box overruns the 78px kicker band before Fit can shrink it
      // (observed: 118px tall at font 40). nowrap forces Fit to solve in width,
      // which is the dimension the slot actually constrains.
      whiteSpace: "nowrap",
      // #688: 16 -> 12 vertical. The badge pill is 71px tall at the 40px
      // metadata floor, and the hook's three bands must together fit the 930px
      // safe zone (see HookScene.HOOK_BANDS) — the pill is the only thing the
      // kicker band holds, so its padding is where that budget comes from.
      padding: "12px 48px",
      fontSize,
      fontWeight: 900,
      letterSpacing: "4px",
      borderRadius: 8,
    }}
  >
    <span
      style={{
        width: 12,
        height: 12,
        borderRadius: "50%",
        background: "white",
      }}
    />
    {text}
  </div>
);

/**
 * Stat card — matches .stat-card in templateCss().
 *
 * When `sceneId` + `index` are given (T5), the card gates WHOLE through one
 * TextGate (slot hook.hero-center.statCard[i]): num and unit share a nowrap
 * row, so their widths compete and cannot be gated apart. The gate injects
 * the number size; unit/label render at fixed ratios (0.5em / 0.5em) so the
 * fit ladder scales the whole card proportionally. The card root carries
 * data-text-container so the container assert catches a gate wider than the
 * card's actual content box (cards are flex:1 — width varies with count).
 * Without sceneId/index the card renders statically, ungated.
 * The card has no fixed height, so Fit only ever fails on WIDTH — a taller
 * label wraps and grows the card instead, which is what the #688 support band
 * is sized against (see HookScene.HOOK_BANDS).
 */
export const StatCard: React.FC<{
  num: string;
  unit?: string;
  label?: string;
  color?: string;
  sceneId?: string;
  index?: number;
}> = ({ num, unit, label, color = COLOR.brand, sceneId, index }) => {
  const gated = sceneId !== undefined && index !== undefined;

  const numRow = (unitSize: string | number, labelNode: ReactNode): ReactNode => (
    <>
      {/* lineHeight ≥ 1.1 required: at lineHeight 1 the Chrome text rects
          report the font's natural ascent and the first line overhangs the
          line box above (negative y), which Fit reads as overflow. */}
      <div style={{ lineHeight: 1.2, color, whiteSpace: "nowrap" }}>
        {num}
        {unit && <span style={{ fontSize: unitSize, fontWeight: 700 }}>{unit}</span>}
      </div>
      {labelNode}
    </>
  );

  return (
    <div
      data-text-container
      style={{
        flex: 1,
        background: "rgba(255,255,255,0.1)",
        border: "1px solid rgba(255,255,255,0.2)",
        borderTop: `5px solid ${color}`,
        borderRadius: 14,
        // #688: 16 -> 12 vertical. Two stat cards + a two-line source is the
        // hook support band's worst case, and the card is what grows with the
        // type scale (num + a 0.5em label) — the padding is where the band's
        // budget comes from. Horizontal padding is unchanged.
        padding: "12px 20px",
        textAlign: "center",
      }}
    >
      {gated ? (
        <div style={{ display: "flex", justifyContent: "center" }}>
          <TextGate sceneId={sceneId} slotId={`hook.hero-center.statCard[${index}]`}>
            {(fontSize) => (
              <div style={{ fontSize, fontWeight: 900 }}>
                {numRow(
                  "0.5em",
                  label ? (
                    <div
                      style={{
                        // #688: 0.36em put the card's label at 20px (1.9% of the
                        // frame) — the smallest text on any screen. It is the
                        // one field the contract cannot reach: the label is
                        // derived from the card's own size, not gated, and the
                        // card's 200px box cannot hold the 40px metadata floor
                        // (0.72em) without wrapping the label to two lines and
                        // pushing 13 of the 26 shipped packs past the support
                        // band. 0.5em — the unit's own ratio — is the largest
                        // value the measured worst case absorbs: 32px at the
                        // 64px card (0.36em of the old 56px card was 20px), with
                        // the support band's real worst case at 305.8 of its
                        // 310px.
                        fontSize: "0.5em",
                        fontWeight: 700,
                        color: COLOR.textMuted,
                        letterSpacing: "1px",
                        marginTop: 8,
                      }}
                    >
                      {label}
                    </div>
                  ) : null,
                )}
              </div>
            )}
          </TextGate>
        </div>
      ) : (
        <>
          <div style={{ fontSize: SLOT_FIELDS.statCard.preferredSize, fontWeight: 900 }}>
            {numRow(
              "0.5em",
              label ? (
                <div
                  style={{
                    // Both the base and the ratios come from the contract, so
                    // the ungated preview tracks the gated render exactly. No
                    // production caller reaches this path — HookScene always
                    // passes sceneId + index.
                    fontSize: "0.5em",
                    fontWeight: 700,
                    color: COLOR.textMuted,
                    letterSpacing: "1px",
                    marginTop: 8,
                  }}
                >
                  {label}
                </div>
              ) : null,
            )}
          </div>
        </>
      )}
    </div>
  );
};

// ── Slot layout ──

/**
 * Slot container — absolute positioned band within the safe zone.
 *
 * Carries `data-text-container` so every TextGate inside asserts its drawn
 * box stays within the band (spec decision 44): Fit never sees the band's
 * fixed height, only the container assert catches vertical clipping.
 *
 * The defaults are the canonical split — kicker 220-400, hero 400-950,
 * support 950-1150 — sized for a scene whose content is one short element per
 * band. A scene whose content does not fit passes `top`/`height`;
 * `HookScene.HOOK_BANDS` is the reference (its support band is 310px, not 200,
 * because stat cards + a wrapped source need the room), and `CtaScene` /
 * `ContrastScene` do the same.
 *
 * Overrides must stay inside SAFE_ZONES (y 220-1150) and keep the bands
 * contiguous. Only the first half is enforced: TextGate's safe-zone assert
 * fails a band that leaves the zone, but nothing checks contiguity — a band
 * with a gap or an overlap renders. Verify by hand when changing a split.
 */
export const Slot: React.FC<{
  variant: "kicker" | "hero" | "support";
  align?: "center" | "start" | "end";
  /** Horizontal alignment of the slot's children. Default: centred. */
  alignX?: "center" | "start";
  top?: number;
  height?: number;
  left?: number;
  right?: number;
  children: ReactNode;
}> = ({ variant, align = "center", alignX = "center", top, height, left, right, children }) => {
  const slots = {
    kicker: { top: 220, height: 180 }, // 220-400
    hero: { top: 400, height: 550 }, // 400-950
    support: { top: 950, height: 200 }, // 950-1150
  };
  const defaults = slots[variant];
  const resolvedTop = top ?? defaults.top;
  const resolvedHeight = height ?? defaults.height;
  const resolvedLeft = left ?? SAFE_ZONES.left;
  const resolvedRight = right ?? SAFE_ZONES.right;
  const justifyContent = align === "start" ? "flex-start" : align === "end" ? "flex-end" : "center";
  return (
    <div
      data-text-container
      style={{
        position: "absolute",
        left: resolvedLeft,
        right: resolvedRight,
        top: resolvedTop,
        height: resolvedHeight,
        display: "flex",
        flexDirection: "column",
        justifyContent,
        alignItems: alignX === "start" ? "flex-start" : "center",
      }}
    >
      {children}
    </div>
  );
};
