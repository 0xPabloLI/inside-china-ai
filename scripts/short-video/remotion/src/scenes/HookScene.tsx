/**
 * HookScene — the opening "hook" scene template.
 *
 * Derived from the retired hookScene() HTML template
 * (removed 2026-09-20, see git history).
 * All font sizes, colors, positions are精确对照 from its templateCss().
 *
 * Two variants: number-led (bigNumber) or claim-led (hookText + revealText).
 * Optionally renders a media background when scene.media is present.
 */
import { staticFile, CanvasImage, Interactive, useCurrentFrame, interpolate } from "remotion";
import { Circle } from "@remotion/rough-notation";
import type { MediaField, SceneData } from "../types";
import { BrandBar, BadgePill, StatCard, Slot } from "../components/visuals";
import { useFocusLight } from "../components/focus-light";
import { ScaleIn, StampIn } from "../components/animations/entrance";
import { SPACING, ANNOTATION, CANVAS, COLOR, accentColorFor } from "../components/shared";
import { NumberPulse, ScanSweep } from "../components/animations/loops";
import { MediaBackground } from "../components/MediaBackground";
import { MediaCard } from "../components/MediaCard";
import { Camera } from "../components/Camera";
import { TextGate } from "../components/text-gate";
import {
  HOOK_SUBJECT_ROW,
  hookSubjectTextWidth,
  isMediaLedHook,
} from "../../../lib/text-slots.mjs";
import { CONTAIN_MEDIA_BOTTOM, HEADER_SLOTS, SAFE_ZONES } from "../../../lib/safe-zones.mjs";
import { AnnotationCollisionAssert } from "../components/annotation-collision-gate";
import { SplitHighlight } from "../components/substring-highlight";
import { HookMediaLed } from "./HookMediaLed";
import { renderableMedia } from "../../../lib/media-role.mjs";

/**
 * The hook's media band: `{ top, height }` in canvas px.
 *
 * cover → the whole frame. That is what makes the hook punchy, and it is the
 * long-standing default.
 *
 * contain → the SAME band the body's media-bottom-bar scenes use
 * ([SAFE_ZONES.top, CONTAIN_MEDIA_BOTTOM]), anchored to the bottom of that band
 * — this scene passes `containAlign="bottom"` for exactly that reason, since
 * MediaBackground now defaults to centring (#1075). Containing into `inset: 0`
 * instead would centre the letterboxed picture on the full 1920 frame (a 16:9
 * source at 1080 wide is 608px tall, so y 656-1264), which lays the picture
 * across the text block — and it would still not match the body, so the
 * composition would jump at the t=3.4s cut.
 *
 * Extracted from the component body: inlining the ternaries pushed `HookScene`
 * past the complexity ceiling the incremental lint enforces on changed files.
 *
 * @param media - `scene.media` (null when the scene is CSS-only)
 * @returns the band's top edge and height
 */
const hookMediaBand = (
  media: { fit?: string } | null | undefined,
): { top: number; height: number } => {
  if (media?.fit !== "contain") {
    return { top: 0, height: CANVAS.height };
  }
  return {
    top: SAFE_ZONES.top,
    height: CONTAIN_MEDIA_BOTTOM - SAFE_ZONES.top,
  };
};

/**
 * The hook's three-band partition of the safe zone (y 220-1150, 930px).
 *
 * Re-derived from the band CONTENTS under the #688 type scale, measured by
 * rendering every hook scene of every content pack plus the gate fixtures
 * through a temporary box-union probe (each band's [data-text-container]
 * children, min top to max bottom). Each band's budget is its worst case, and
 * the three worst cases come from different scenes:
 *
 *   band     need (worst case)                    was   now
 *   kicker   71  badge pill (hook)                180   78
 *   hero     539 hook-logo-long: 2-line subject   550   542
 *                at 64 + bigNumber + numberLabel
 *   support  305.8 hook-logo-claim: 1 stat card   200   310
 *                at 64 (two-line 0.5em label) +
 *                two-line 40px source
 *
 * Sum 915.8 of 930 — the remaining 14.2px is the distributed slack (7 / 3 /
 * 4.2). Before the re-derivation the support band's 200px cancelled every
 * hook whose stat card carries a two-line label AND whose source wraps, and
 * the 180px kicker held a 71px pill.
 *
 * Reclaiming the budget needed three on-scale tightenings rather than a
 * shave: the badge pill's vertical padding 16 -> 12, the stat card's 16 -> 12,
 * and the source line's margin 12 -> 8 (12 was off the 8px spacing scale —
 * see docs/conventions/visual-design-loop.md).
 *
 * The three bands stay contiguous and inside the safe zone.
 */
const HOOK_BANDS = {
  kicker: { top: 220, height: 78 },
  hero: { top: 298, height: 542 },
  support: { top: 840, height: 310 },
};

export const HookScene: React.FC<{ scene: SceneData; duration: number; contentDir?: string }> = ({
  scene,
  duration,
  contentDir,
}) => {
  const txt = scene.texts || {};
  // #1375: one accent map for both hook layouts (tokens.ts → ACCENT_COLORS);
  // hero-center paints its claim text with it, media-led paints the bigNumber.
  const color = accentColorFor(txt.color, COLOR.brand);
  const stats = Array.isArray(txt.stats) ? txt.stats : [];
  const sceneId = `hook-${scene.id}`;
  const frame = useCurrentFrame();
  const circleProgress = interpolate(frame, ANNOTATION.circle.progressRange, [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const underlineProgress = interpolate(frame, ANNOTATION.underline.progressRange, [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Decision 7: the circle annotation exists only around a SHORT number —
  // one predicate gates the box="inside" Circle, the gate's annotation
  // expectation, and the F7 collision assert so the three can never drift.
  const circleAroundNumber = !!txt.bigNumber && (txt.bigNumber as string).length <= 5;

  // #422: the logo shares the subject row, so it spends its own box and the
  // row gap before the text starts. The slot contract measures the whole band
  // (820); the subject gate may only render into what is left, or the row
  // grows past the band and the safe-zone / container assert cancels the
  // render (the bug that kept `texts.subjectLogo` unrenderable).
  const hasSubjectLogo = !!txt.subjectLogo;
  const subjectWidth = hookSubjectTextWidth({ hasLogo: hasSubjectLogo });

  // Decorative media is not rendered in a hook (media role B, 2026-11-18):
  // a hook is text-first unless the picture is proof. `isMediaLedHook` uses the
  // same predicate, so a media-led declaration on a decorative still resolves
  // to hero-center instead of a picture that carries no claim.
  const media = renderableMedia(scene) as MediaField | null;
  // See hookMediaBand above for the cover/contain split and why it matters.
  const hookBand = hookMediaBand(media);

  // #738: the focal — a number when the pack is number-led, otherwise the
  // claim — is the protagonist. Only the branch that renders asks for the
  // light, so the wireframe never lights two heroes. The claim's plan kind is
  // `shadow` (LIGHT_PLANS.hook.kindByTarget): the system still supplies it,
  // but as the hard drop shadow only, because the amber halo read as ink bleed
  // at 78px. The plan and this call stay the single source of the treatment.
  const numberLight = useFocusLight("hook", "bigNumber", duration);
  const hookTextLight = useFocusLight("hook", "hookText", duration);
  const revealLight = useFocusLight("hook", "revealText", duration);

  // Media-led dispatch (2026-11-15): the picture is the protagonist and the
  // text yields — the whole hero path below assumes the opposite hierarchy.
  // `isMediaLedHook` is the SAME predicate resolveRenderLayout judges contracts
  // with, so validation and rendering cannot drift; it also carries the
  // media guard that makes the hero-center fallback real (with no picture the
  // contract is resolved as hero-center, which is what renders). AFTER the
  // hooks above: an early return before a Hook call would make every
  // subsequent Hook conditional (rules-of-hooks).
  if (isMediaLedHook(scene)) {
    return <HookMediaLed scene={scene} duration={duration} contentDir={contentDir} />;
  }

  return (
    <Camera visualType="hook" duration={duration}>
      <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
        {media &&
          (media.mode === "card" ? (
            <MediaCard media={media} duration={duration} />
          ) : (
            <>
              <div
                style={{
                  position: "absolute",
                  top: hookBand.top,
                  left: 0,
                  right: 0,
                  height: hookBand.height,
                  overflow: "hidden",
                }}
              >
                <MediaBackground
                  media={media}
                  duration={duration}
                  contentDir={contentDir}
                  containAlign="bottom"
                />
              </div>
            </>
          ))}
        {/* Background layers — #1215 (2026-11-15) retired the 60px grid and
            the scanline texture: each contributed ≤2/255 luminance on the dark
            canvas, below discrimination threshold in the delivered frame.
            #738 removed the corner radial tint: a second key light with no
            subject. Only the sweep remains; the hook's number/claim is the
            only thing that glows.
            2026-12-06 v5: the sweep is a thin full-width light line. Over a
            centred text block it reads as a stray rule crossing the copy (the
            ai-pace-pushback hook shipped with one at y≈900), so it now runs
            only in the number-led variant — that branch has a big numeric
            subject to sweep across, and its pulse still carries motion. */}
        {txt.bigNumber && <ScanSweep duration={duration} />}
        <BrandBar showBrand={!txt.badge} bleed={!!media && media.mode !== "card"} />

        {/* Kicker slot — optional badge pill (NOT breaking badge) */}
        {txt.badge && (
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
              slotId="hook.hero-center.badge"
              slotWidth={HEADER_SLOTS.badge.width}
              fitWidth={HEADER_SLOTS.badge.textWidth}
            >
              {(fontSize) => (
                <BadgePill
                  text={txt.badge as string}
                  fontSize={fontSize}
                  collisionId="header.badge"
                />
              )}
            </TextGate>
          </Slot>
        )}

        {/* Hero slot — subject row + focal */}
        <Slot variant="hero" top={HOOK_BANDS.hero.top} height={HOOK_BANDS.hero.height}>
          {/* Subject row (logo 96px + name 64px) */}
          {(txt.subjectLogo || txt.subject) && (
            <div
              data-measure-box="subject-row"
              // Cover-frame contract: the subject is part of the claim at
              // frame 0, not an entrance reveal. Without it the thumbnail
              // shows a percentage with no product to attach it to.
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: HOOK_SUBJECT_ROW.gap,
                width: "100%",
                marginBottom: 32,
              }}
            >
              {txt.subjectLogo && (
                // Fixed-size brand mark: the wrapper owns the box so the logo
                // can never be squeezed by the text's flex claim, and so the
                // #422 probe can read its real geometry (`measure:hook-logo-row`).
                <div
                  data-measure-box="subject-logo"
                  style={{
                    flexShrink: 0,
                    width: HOOK_SUBJECT_ROW.logoSize,
                    height: HOOK_SUBJECT_ROW.logoSize,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <CanvasImage
                    src={staticFile(`assets/logos/${txt.subjectLogo}.svg`)}
                    style={{
                      width: HOOK_SUBJECT_ROW.logoSize,
                      height: HOOK_SUBJECT_ROW.logoSize,
                      // #738: the mark keeps its own colour, no halo — the
                      // frame's light is the number/claim, not the lockup's
                      // supporting mark.
                      // Brand marks are wide wordmarks (deepseek.svg is 195×41);
                      // a canvas defaults to object-fit: fill, which stretched
                      // this one to the square box. contain keeps the wordmark
                      // at its own aspect, centred in the box.
                      objectFit: "contain",
                    }}
                  />
                </div>
              )}
              {txt.subject && (
                // minWidth:0 lets the row shrink this wrapper to the reserved
                // width instead of the gate's min-content — without it a long
                // unbreakable word silently re-widens the row back out of the
                // band. Inside a plain block the gate's `width` is exact, so
                // Fit still measures the reserved width, not a flex artefact.
                <div style={{ minWidth: 0, maxWidth: subjectWidth, flexShrink: 1 }}>
                  <TextGate
                    sceneId={sceneId}
                    slotId="hook.hero-center.subject"
                    slotWidth={subjectWidth}
                  >
                    {(fontSize) => (
                      <span
                        style={{
                          fontSize,
                          fontWeight: 900,
                          color: COLOR.text,
                          letterSpacing: "4px",
                          // #738: the subject line is supporting cast — the
                          // glow belongs to the number/claim (配角默认不发光).
                        }}
                      >
                        {txt.subject as string}
                      </span>
                    )}
                  </TextGate>
                </div>
              )}
            </div>
          )}

          {/* Focal — number-led preferred (contract bigNumber 240, amber) */}
          {txt.bigNumber ? (
            <div style={{ textAlign: "center" }}>
              <TextGate
                sceneId={sceneId}
                slotId="hook.hero-center.bigNumber"
                expectAnnotation={circleAroundNumber}
              >
                {(fontSize) => (
                  <Interactive.Div
                    name="bigNumber"
                    style={{
                      fontSize,
                      fontWeight: 900,
                      color: COLOR.amber,
                      letterSpacing: "-10px",
                      // ≥ the font's natural ascent+descent (~1.1em): 0.9 made
                      // the inline text rects poke ~19px above the gate box and
                      // false-fail Fit (T5).
                      lineHeight: 1.2,
                      whiteSpace: "nowrap",
                      // #738: the number is the protagonist at its resting
                      // level — the cover frame is composed, so there is no
                      // entrance to flash on (the reveal is the event).
                      ...numberLight,
                    }}
                  >
                    <NumberPulse interval={2} color="rgba(245,158,11">
                      {circleAroundNumber ? (
                        // T10 (decision 7): box="inside" keeps the ellipse within
                        // the number's own box — the circle must never cover the
                        // subject above or the numberLabel below. F7 asserts that
                        // contract on every settled frame (assert mounted below).
                        <Circle
                          color={COLOR.amber}
                          strokeWidth={ANNOTATION.circle.strokeWidth}
                          padding={ANNOTATION.circle.padding}
                          progress={circleProgress}
                          box="inside"
                        >
                          {txt.bigNumber as string}
                        </Circle>
                      ) : (
                        (txt.bigNumber as string)
                      )}
                    </NumberPulse>
                  </Interactive.Div>
                )}
              </TextGate>
              {txt.numberLabel && (
                // Cover-frame contract: the number's meaning must be readable
                // in the TikTok thumbnail, which is frame 0. A 0.6s entrance
                // left "62%" (or "$0.05") alone on the cover and pushed the
                // label into the first playback second; the label now sits at
                // rest from frame one. The number's own pulse still carries
                // motion, and stats/source keep their stagger.
                <div>
                  <TextGate sceneId={sceneId} slotId="hook.hero-center.numberLabel">
                    {(fontSize) => (
                      <Interactive.Div
                        name="numberLabel"
                        style={{
                          fontSize,
                          fontWeight: 800,
                          color: COLOR.text,
                          letterSpacing: "3px",
                          marginTop: SPACING.lg,
                          textAlign: "center",
                        }}
                      >
                        {(txt.numberLabel as string).replace(
                          (txt.numberHighlight as string) ?? "",
                          "",
                        )}
                        {txt.numberHighlight && (
                          <span style={{ color: COLOR.red }}>{txt.numberHighlight as string}</span>
                        )}
                      </Interactive.Div>
                    )}
                  </TextGate>
                </div>
              )}
              {/* F7 (decision 7): the circle vs subject / numberLabel, each its
                own ≤2% denominator — mounted only when the circle exists. */}
              {circleAroundNumber && (
                <AnnotationCollisionAssert
                  sceneId={sceneId}
                  sourceSlotId="hook.hero-center.bigNumber"
                  targetSlotIds={[
                    ...(txt.subject ? ["hook.hero-center.subject"] : []),
                    ...(txt.numberLabel ? ["hook.hero-center.numberLabel"] : []),
                  ]}
                />
              )}
            </div>
          ) : txt.hookText ? (
            <div style={{ textAlign: "center" }}>
              {/* Focal claim — contract hookText 78, line-height 1.1 */}
              <TextGate sceneId={sceneId} slotId="hook.hero-center.hookText">
                {(fontSize) => (
                  <Interactive.Div
                    name="hookText"
                    style={{
                      fontSize,
                      fontWeight: 900,
                      color: COLOR.text,
                      letterSpacing: "2px",
                      lineHeight: 1.1,
                      // #738's system light, in its `shadow` family: on 78px
                      // serif caps the 24px + 80px amber halo reads as a brown
                      // smudge behind every glyph (the ai-pace-pushback hook
                      // shipped that way twice). The claim is already the
                      // largest object in the frame, so it keeps depth only —
                      // the hard drop shadow from LIGHT_TIERS — and the amber
                      // underline carries the accent. The number-led branch
                      // keeps its halo: a giant numeral wears one without
                      // smearing.
                      ...hookTextLight,
                    }}
                  >
                    <SplitHighlight
                      text={txt.hookText as string}
                      highlight={txt.highlight}
                      field="hookText"
                      progress={underlineProgress}
                      variant="underline"
                      color={COLOR.amber}
                    />
                  </Interactive.Div>
                )}
              </TextGate>
              {/* Focal reveal — contract revealText 80, stampIn at 0.8s */}
              {txt.revealText && (
                <StampIn delay={0.8} duration={0.5}>
                  <TextGate sceneId={sceneId} slotId="hook.hero-center.revealText">
                    {(fontSize) => (
                      <Interactive.Div
                        name="revealText"
                        style={{
                          fontSize,
                          fontWeight: 900,
                          color,
                          letterSpacing: "2px",
                          // ≥ the font's natural line box (~1.107em): at 1.05
                          // the Range rect poked 2px past BOTH edges of the
                          // element's own box at every candidate size, so Fit
                          // exhausted its ladder at the 56px floor and cancelled
                          // the render — claim-led hooks with a reveal could not
                          // render at all (#576; same trap as the bigNumber /
                          // source line-heights noted below). At 1.1 the rect sits
                          // flush inside the box (measured 0px poke at 80px).
                          lineHeight: 1.1,
                          marginTop: SPACING.xl,
                          textAlign: "center",
                          // #738: the reveal takes the focus (with the flash).
                          ...revealLight,
                        }}
                      >
                        {txt.revealText as string}
                      </Interactive.Div>
                    )}
                  </TextGate>
                </StampIn>
              )}
            </div>
          ) : null}
        </Slot>

        {/* Support slot — stats + source */}
        <Slot variant="support" top={HOOK_BANDS.support.top} height={HOOK_BANDS.support.height}>
          {stats.length > 0 && (
            <div style={{ display: "flex", gap: 24, justifyContent: "center", width: "100%" }}>
              {/* Cover-frame contract: the cards are the receipts behind the
                  claim, and frame 0 is the TikTok cover. A 0.8s SlideUp left
                  the thumbnail with a floating source line and an empty lower
                  third (v5 still, 0.2s), so the cards now rest from frame 0. */}
              {stats.map((s, i) => (
                <StatCard
                  key={i}
                  num={s.num}
                  unit={s.unit}
                  label={s.label}
                  color={i === 0 ? COLOR.amber : color}
                  sceneId={sceneId}
                  index={i}
                />
              ))}
            </div>
          )}
          {txt.source && (
            <TextGate sceneId={sceneId} slotId="hook.hero-center.source">
              {(fontSize) => (
                <div
                  style={{
                    fontSize,
                    fontWeight: 700,
                    color: COLOR.textMuted,
                    letterSpacing: "3px",
                    textAlign: "center",
                    // ≥ the font's natural ascent+descent (~1.1em): tighter
                    // line-height makes the inline text rects poke below the
                    // gate box and false-fail the settled assert (T5).
                    lineHeight: 1.2,
                    // #255: stats + source stack fills the support band almost
                    // exactly, resting the source gate flush on the band's
                    // bottom edge — which coincides with the content safe-zone
                    // bottom — so a glyph ink descent ("p" in "DeepSeek")
                    // overflowed the container by 0.277px. 8px keeps the gate
                    // off that edge (and is on the 8px spacing scale; the
                    // original 12px was not).
                    marginTop: stats.length > 0 ? 8 : 0,
                  }}
                >
                  {txt.source as string}
                </div>
              )}
            </TextGate>
          )}
        </Slot>
      </div>
    </Camera>
  );
};
