/**
 * HookMediaLed — the media-led hook layout (`layout: "media-led"`).
 *
 * 2026-11-15 user ruling: the hero-center hook draws the number OVER the
 * media — right for a composed cover shot, wrong for a deterministic asset
 * whose focal content is exactly what the number covered (the zhipu K-line's
 * June peak sat under the "-80%"). Media-led inverts the hierarchy: the
 * picture is the protagonist and every text row renders where the picture is
 * not.
 *
 * Two geometries:
 *
 * 1. Legacy band (default for images, explicit `fullWidth:false`):
 *    Geometry (MEDIA_LED in lib/safe-zones.mjs, content band y 220-1298):
 *      y 220-298   kicker badge pill
 *      y 306-402   subject row (optional logo + 64px name)
 *      y 410-1029  media band — `fit: "contain"` gives the picture a 820×619
 *                  box (x 60-880); `cover` fills the frame. Media is never
 *                  dimmed; text rows sit outside the band or on their own
 *                  opaque surface.
 *      y 1037-1298 text strip — number (locked 110px), numberLabel, source.
 *
 * 2. Full-width band (#1559): the default for every contained evidence
 *    picture, video or image. The 16:9 picture fills the canvas width —
 *    1080×608 at y 300-908 — with a blurred copy of the same source behind
 *    the whole canvas. The badge stays in the header; subject and number move
 *    into the strip at y 916-1206, below the picture. Nothing overlays the
 *    shot, and no 820px bed reappears. `fullWidth:false` is the explicit
 *    legacy opt-out.
 *
 * 3. Square full-bleed (`media.square: true` + `fullWidth: true`): the 1:1
 *    picture fills 1080×1080 from y=0 and the subject/number sit in the 126px
 *    strip at y 1080-1206. The picture covers the header band (y 220-298), so
 *    badge, brand and BRIEFING are all omitted. A future variant that leaves
 *    the header band clear may keep BRIEFING; it is never drawn on the shot.
 *
 * 2026-11-25 root rule: `MediaBackground` has no `overlay` / `scrimScope`
 * capability at all. The former MEDIA_LED_DIM table is gone.
 *
 * The number is deliberately `lockFontSize`d below the bigNumber contract's
 * 150px floor: the strip's vertical budget cannot hold a 150px line plus the
 * label and source rows, and in this layout the number is supporting cast.
 * The gate still runs its settled-frame asserts at the locked size — locking
 * skips Fit, not the geometry contract. The full-width plate has the same
 * budget: subject + number only; numberLabel/source fail preflight there.
 *
 * ScanSweep and the hero-center focus choreography are intentionally absent:
 * the sweep is a glow for a text protagonist, and over a deterministic chart
 * it reads as noise. The picture carries the scene.
 */
import React from "react";
import type { SceneData } from "../types";
import { BrandBar, BadgePill, Slot } from "../components/visuals";
import { useFocusLight } from "../components/focus-light";
import { SlideUp } from "../components/animations/entrance";
import { SPACING, CANVAS, COLOR, accentColorFor } from "../components/shared";
import { MediaBackground } from "../components/MediaBackground";
import { MediaTextPanel } from "../components/MediaTextPanel";
import { ChartPanel, ChartRenderer } from "../components/charts";
import { Camera } from "../components/Camera";
import { TextGate } from "../components/text-gate";
import { hookSubjectTextWidth, isMediaLedFullWidth } from "../../../lib/text-slots.mjs";
import {
  HEADER_SLOTS,
  HOOK_MEDIA_LED_FULL,
  HOOK_MEDIA_LED_SQUARE,
  MEDIA_LED,
  SAFE_ZONES,
} from "../../../lib/safe-zones.mjs";

/** Content-box width of the contain media band (SAFE_ZONES left/right). */
const MEDIA_LED_BAND_WIDTH = CANVAS.width - SAFE_ZONES.left - SAFE_ZONES.right; // 820

/** Header row: brand/BRIEFING + optional badge, rendered only when clear of the picture. */
const HookHeader: React.FC<{
  badge?: string;
  sceneId: string;
  clear: boolean;
  bleed: boolean;
}> = ({ badge, sceneId, clear, bleed }) => {
  if (!clear) return null;
  return (
    <>
      <BrandBar showBrand={!badge} showBriefing={clear} bleed={bleed} />
      {badge && (
        <Slot
          variant="kicker"
          alignX="start"
          top={HEADER_SLOTS.badge.top}
          height={HEADER_SLOTS.badge.height}
          left={HEADER_SLOTS.badge.left}
          right={CANVAS.width - (HEADER_SLOTS.badge.left + HEADER_SLOTS.badge.width)}
        >
          {/* No entrance on the badge: the hook's first frame is the TikTok
              cover, and StampIn's 2x overshoot clips the pill's left edge
              against the 60px safe margin on frame 0. */}
          <TextGate
            sceneId={sceneId}
            slotId="hook.media-led.badge"
            slotWidth={HEADER_SLOTS.badge.width}
            fitWidth={HEADER_SLOTS.badge.textWidth}
          >
            {(fontSize) => (
              <BadgePill text={badge} fontSize={fontSize} collisionId="header.badge" />
            )}
          </TextGate>
        </Slot>
      )}
    </>
  );
};

/** Full-width picture layer: same-source blur behind, sharp 1080-wide band in front. */
const FullWidthMediaLayer: React.FC<{
  media: NonNullable<SceneData["media"]>;
  duration: number;
  contentDir?: string;
  pictureTop: number;
  pictureHeight: number;
}> = ({ media, duration, contentDir, pictureTop, pictureHeight }) => (
  <>
    {media.fill !== "flat" && (
      <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
        <MediaBackground
          media={{ ...media, fill: "blur" as const }}
          duration={duration}
          contentDir={contentDir}
          fillOnly
        />
      </div>
    )}
    <div
      style={{
        position: "absolute",
        top: pictureTop,
        left: 0,
        width: CANVAS.width,
        height: pictureHeight,
        overflow: "hidden",
      }}
    >
      <MediaBackground media={media} duration={duration} contentDir={contentDir} />
    </div>
  </>
);

/** Legacy 820 band: contained picture in its own box, or cover with an opaque copy panel. */
const LegacyMediaLayer: React.FC<{
  media: NonNullable<SceneData["media"]>;
  contain: boolean;
  duration: number;
  contentDir?: string;
  band: { top: number; height: number };
}> = ({ media, contain, duration, contentDir, band }) =>
  contain ? (
    <div
      style={{
        position: "absolute",
        top: band.top,
        left: SAFE_ZONES.left,
        width: MEDIA_LED_BAND_WIDTH,
        height: band.height,
        overflow: "hidden",
      }}
    >
      {/* The picture owns this band and is never dimmed; every text
        row sits outside it. */}
      <MediaBackground media={media} duration={duration} contentDir={contentDir} />
    </div>
  ) : (
    <>
      <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
        <MediaBackground media={media} duration={duration} contentDir={contentDir} />
      </div>
      {/* Cover puts the strip ON the footage; give the copy its own
          opaque surface instead of darkening the picture. */}
      <MediaTextPanel
        top={MEDIA_LED.strip.top}
        bottom={MEDIA_LED.strip.top + MEDIA_LED.strip.height}
      />
    </>
  );

/** True when the picture's top edge leaves the header band (y 220-298) clear. */
function headerClearsPicture(
  hasMedia: boolean,
  fullWidth: boolean,
  contain: boolean,
  pictureTop: number,
  bandTop: number,
): boolean {
  const start = !hasMedia ? bandTop : fullWidth ? pictureTop : contain ? bandTop : 0;
  return start >= HEADER_SLOTS.badge.top + HEADER_SLOTS.badge.height;
}

export const HookMediaLed: React.FC<{
  scene: SceneData;
  duration: number;
  contentDir?: string;
}> = ({ scene, duration, contentDir }) => {
  const txt = scene.texts || {};
  const sceneId = `hook-media-led-${scene.id}`;
  const numberLight = useFocusLight("hook", "bigNumber", duration);
  // The subject row is text-only: `subjectLogo` is NOT registered by the
  // media-led slot contract (assertKnownTextFields rejects it), so reserving
  // the logo's width here would be dead code that silently narrows the row.
  const subjectWidth = hookSubjectTextWidth();
  // `texts.color` steers the number here: media-led registers no claim text
  // for hero-center's accent to paint, and the strip's number is the only
  // coloured copy. Default amber; an unknown key falls back instead of
  // rendering undefined (#1375 review — accepted-but-ignored steering).
  const numberColor = accentColorFor(txt.color, COLOR.amber);

  // Media is never dimmed (2026-11-25 root rule). The contain branch puts the
  // picture in its own band; the cover branch fills the frame but carries no
  // contrast scrim. A layout that needs copy over footage must move the copy to
  // its own opaque surface instead of darkening the picture.
  const media = scene.media ?? null;
  const contain = scene.media?.fit === "contain";
  const fullWidth = isMediaLedFullWidth(scene);
  const square = fullWidth && media?.square === true;
  const geometry = square ? HOOK_MEDIA_LED_SQUARE : HOOK_MEDIA_LED_FULL;
  const pictureTop = geometry.pictureTop;
  const pictureHeight = geometry.pictureHeight;
  const stripTop = geometry.stripTop;
  const stripBottom = geometry.stripBottom;
  // The header is a reserved band (badge y 220-298, brand/BRIEFING y 236-296).
  // It may render only when the picture starts below it. A 1:1 full-bleed
  // picture starts at y=0, so HappyWan-style square hooks drop the whole header
  // rather than drawing a chip on the footage. The user's rule is "keep
  // BRIEFING when there is room; omit it when there is not", not "always
  // suppress it".

  // Contain legacy: the picture owns [mediaTop .. strip.top - 8]; the 8px gap
  // keeps the picture's bottom edge clear of the strip's first text row.
  const mediaBand = {
    top: MEDIA_LED.mediaTop,
    height: MEDIA_LED.strip.top - 8 - MEDIA_LED.mediaTop,
  };
  const headerClear = headerClearsPicture(
    Boolean(media),
    fullWidth,
    contain,
    pictureTop,
    mediaBand.top,
  );

  // ─── Copy rows, shared by both geometries ───
  // TextGate needs a [data-text-container] ancestor for its container-overflow
  // assert; each branch supplies one, these elements stay position-free.
  const subjectNode = txt.subject ? (
    <div style={{ minWidth: 0, maxWidth: subjectWidth, flexShrink: 1, textAlign: "center" }}>
      <TextGate sceneId={sceneId} slotId="hook.media-led.subject" slotWidth={subjectWidth}>
        {(fontSize) => (
          <span
            style={{
              fontSize,
              fontWeight: 900,
              color: COLOR.text,
              letterSpacing: "4px",
            }}
          >
            {txt.subject as string}
          </span>
        )}
      </TextGate>
    </div>
  ) : null;

  const numberNode = txt.bigNumber ? (
    <TextGate
      sceneId={sceneId}
      slotId="hook.media-led.bigNumber"
      lockFontSize={MEDIA_LED.numberSize}
      expectAnnotation={false}
    >
      {(fontSize) => (
        <div
          style={{
            fontSize,
            fontWeight: 900,
            color: numberColor,
            letterSpacing: "-4px",
            lineHeight: 1.2,
            whiteSpace: "nowrap",
            // The gate's content box is the full 820 band; without this the
            // number hugs its left edge while the label and source below
            // centre (measured on the first fixture render).
            textAlign: "center",
            ...numberLight,
          }}
        >
          {txt.bigNumber as string}
        </div>
      )}
    </TextGate>
  ) : null;

  const labelNode = txt.numberLabel ? (
    <SlideUp delay={0.6} duration={0.5}>
      <TextGate sceneId={sceneId} slotId="hook.media-led.numberLabel">
        {(fontSize) => (
          <div
            style={{
              fontSize,
              fontWeight: 800,
              color: COLOR.text,
              letterSpacing: "3px",
              marginTop: SPACING.md,
              textAlign: "center",
            }}
          >
            {(txt.numberLabel as string).replace((txt.numberHighlight as string) ?? "", "")}
            {txt.numberHighlight && (
              <span style={{ color: COLOR.red }}>{txt.numberHighlight as string}</span>
            )}
          </div>
        )}
      </TextGate>
    </SlideUp>
  ) : null;

  const sourceNode = txt.source ? (
    <TextGate sceneId={sceneId} slotId="hook.media-led.source">
      {(fontSize) => (
        <div
          style={{
            fontSize,
            fontWeight: 700,
            color: COLOR.textMuted,
            letterSpacing: "3px",
            textAlign: "center",
            lineHeight: 1.2,
            marginTop: SPACING.sm,
          }}
        >
          {txt.source as string}
        </div>
      )}
    </TextGate>
  ) : null;

  // Square full-bleed hook: the picture is 1080×1080 at y=0, so the only
  // copy surface left inside the content safe box is the 126px strip directly
  // below it. Subject and number share one row there; nothing is drawn over
  // the footage and the brand/badge lockups are suppressed for this variant.
  const squareCopyLayer = (
    <div
      data-text-container
      style={{
        position: "absolute",
        left: SAFE_ZONES.left,
        right: SAFE_ZONES.right,
        top: stripTop,
        height: stripBottom - stripTop,
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 24,
        overflow: "hidden",
      }}
    >
      {txt.subject && (
        <div style={{ minWidth: 0, maxWidth: 520, flexShrink: 1 }}>
          <TextGate
            sceneId={sceneId}
            slotId="hook.media-led.subject"
            slotWidth={520}
            lockFontSize={72}
          >
            {(fontSize) => (
              <span
                style={{
                  fontSize,
                  fontWeight: 900,
                  color: COLOR.text,
                  letterSpacing: "4px",
                  whiteSpace: "nowrap",
                }}
              >
                {txt.subject as string}
              </span>
            )}
          </TextGate>
        </div>
      )}
      {txt.bigNumber && (
        <div style={{ width: 240, flexShrink: 0 }}>
          <TextGate
            sceneId={sceneId}
            slotId="hook.media-led.bigNumber"
            slotWidth={240}
            lockFontSize={60}
            expectAnnotation={false}
          >
            {(fontSize) => (
              <div
                style={{
                  fontSize,
                  fontWeight: 900,
                  color: numberColor,
                  letterSpacing: "-3px",
                  lineHeight: 1.1,
                  whiteSpace: "nowrap",
                  textAlign: "center",
                }}
              >
                {txt.bigNumber as string}
              </div>
            )}
          </TextGate>
        </div>
      )}
    </div>
  );

  // ─── Full-width media layer (#1559) ───
  // Same-source blur across the entire canvas; the sharp picture renders in a
  // 1080×608 container that a 16:9 source fills edge to edge. The plate below
  // is a flat translucent bed over the blur, not a dim over the picture.
  // `fill:"flat"` keeps the bare canvas instead: the picture reads as a screen
  // and no blurred duplicate of the subject fills the copy/subtitle lanes.
  const fullWidthMediaLayer = media ? (
    <FullWidthMediaLayer
      media={media}
      duration={duration}
      contentDir={contentDir}
      pictureTop={pictureTop}
      pictureHeight={pictureHeight}
    />
  ) : null;

  const legacyMediaLayer = media ? (
    <LegacyMediaLayer
      media={media}
      contain={contain}
      duration={duration}
      contentDir={contentDir}
      band={mediaBand}
    />
  ) : null;

  return (
    <Camera visualType="hook" duration={duration}>
      <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
        {/* `mode:"card"` has no branch here on purpose: the evidence card spans
          y 300-986, straight through the badge and subject rows. The contract
          rejects it (checkHookMediaQuality → "Hook media mode"), so the
          renderer must not quietly accept what the gate refuses. */}
        {scene.info?.chart === "candle" ? (
          // Native K-line (#1405): the baked series replaces the chart-img
          // screenshot. Same band, same geometry (820 wide, 619 tall) — the
          // panel letterboxes the 620-unit viewBox by 0.16%, which is why
          // nothing clips at the strip edge.
          <div
            style={{
              position: "absolute",
              top: mediaBand.top,
              left: SAFE_ZONES.left,
              width: MEDIA_LED_BAND_WIDTH,
              height: mediaBand.height,
              overflow: "hidden",
            }}
          >
            <ChartPanel height={mediaBand.height}>
              <ChartRenderer info={scene.info} />
            </ChartPanel>
          </div>
        ) : fullWidth ? (
          fullWidthMediaLayer
        ) : (
          legacyMediaLayer
        )}
        {/* Header: kept only when the picture starts below the header band.
            Full-width 16:9 starts at y=300, so brand + BRIEFING render;
            square starts at y=0, so the whole header is omitted. This is a
            geometry decision, not a `square` special case. */}
        <HookHeader
          badge={txt.badge}
          sceneId={sceneId}
          clear={headerClear}
          bleed={!!media && (fullWidth || !contain)}
        />

        {fullWidth ? (
          square ? (
            <>
              <div
                style={{
                  position: "absolute",
                  top: stripTop,
                  left: 0,
                  right: 0,
                  height: stripBottom - stripTop,
                  background: `rgba(10,10,20,${HOOK_MEDIA_LED_SQUARE.textBedAlpha})`,
                }}
              />
              {squareCopyLayer}
            </>
          ) : (
            <>
              {/* Copy plate below the picture: flat alpha over the blur fill. */}
              <div
                style={{
                  position: "absolute",
                  top: stripTop,
                  left: 0,
                  right: 0,
                  height: stripBottom - stripTop,
                  background: `rgba(10,10,20,${HOOK_MEDIA_LED_FULL.textBedAlpha})`,
                }}
              />
              <div
                data-text-container
                style={{
                  position: "absolute",
                  left: SAFE_ZONES.left,
                  right: SAFE_ZONES.right,
                  top: stripTop,
                  height: stripBottom - stripTop,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: SPACING.sm,
                  overflow: "hidden",
                }}
              >
                {subjectNode}
                {numberNode}
                {labelNode}
                {sourceNode}
              </div>
            </>
          )
        ) : (
          <>
            {/* Subject row — the same 820 band hero-center measures; no logo
              support in v1 (media-led is chart/photo-led, logo lockups keep
              hero-center). */}
            {txt.subject && (
              <div
                data-text-container
                style={{
                  position: "absolute",
                  left: SAFE_ZONES.left,
                  right: SAFE_ZONES.right,
                  top: MEDIA_LED.subject.top,
                  height: MEDIA_LED.subject.height,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {subjectNode}
              </div>
            )}

            {/* Text strip — number (supporting cast, locked), label, source. */}
            <div
              data-text-container
              style={{
                position: "absolute",
                left: SAFE_ZONES.left,
                right: SAFE_ZONES.right,
                top: MEDIA_LED.strip.top,
                height: MEDIA_LED.strip.height,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "flex-start",
              }}
            >
              {numberNode}
              {labelNode}
              {sourceNode}
            </div>
          </>
        )}
      </div>
    </Camera>
  );
};
