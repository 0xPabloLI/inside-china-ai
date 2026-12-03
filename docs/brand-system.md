# China AI News — Brand System

> **Single source of truth** for all China AI News visual identity. The `brand-system` skill (generic) tells the agent to read this file; this file contains the actual project-specific tokens, templates, and rules.

## Brand Identity

- **Name**: China AI News
- **Tagline**: China's AI, decoded.
- **Style**: Cyber Intelligence Briefing — dark, high-density, fast-paced
- **Voice**: Authoritative but accessible. Intelligence briefing, not clickbait. No fluff.
- **Language**: English (global audience). Chinese terms romanized with context.

## Media Strategy (Route C)

The brand uses **one visual identity, two surface treatments** — same semantic meaning, different base palette per medium.

- **Video** (primary traffic): Dark cyber palette. High contrast, high impact, optimized for 15-60s attention windows. This is the **preferred** visual language — video is the main traffic source.
- **Website** (reading): Cool off-white magazine palette (`oklch(0.985 0.008 260)` background — hue 260 blue-tinted, deliberately NOT cream/warm). Optimized for long-form reading, SEO, and accessibility. Different surface, same brand.

### What's shared across both surfaces

- **Semantic color mapping**: red = threat/breaking, green = positive, blue = tech/brand, amber = caution + key data highlights + CTA. The _meaning_ is identical; the _hex value_ adapts to the surface.
- **Entity color consistency**: DeepSeek is always blue, Huawei is always red, government is always amber — in both video and web.
- **Brand name presentation**: `AI` is always emphasized in blue (`#4d8bff`), on both surfaces. The typographic treatment adapts to the surface:
  - **Video**: `CHINA AI NEWS` — uppercase, Helvetica Neue 900, sans-serif.
  - **Website**: `China AI News` — title case, Source Serif 4 (Georgia fallback), serif. The `AI` span uses the `text-brand` token (`--brand: oklch(0.62 0.19 260)`, the OKLCH equivalent of `#4d8bff`; defined in `src/styles.css`).

### Why different base palettes

A magazine-style blog and a YouTube Short have different UX constraints. Bloomberg's website is white-background magazine; Bloomberg's video is dark high-contrast data-viz. Same brand, different media, different visual density. We follow the same principle — the video palette leads, the web palette adapts for readability.

### Website Dark Mode

The website offers a user-toggleable dark mode (`ThemeToggle` component, persisted in `localStorage`, defaults to system preference). This is NOT the same as the video dark palette — it is a low-light variant of the magazine surface, optimized for the same reader in different ambient conditions.

**Physical scene**: A reader catching up on China AI dispatches at night, in a dim room, on a phone — the same reader who reads in daylight, now needs a low-light variant of the same magazine surface. Dark mode is a reading comfort feature, not an aesthetic choice.

**Shared principles (both light + dark website)**:

- Off-white foreground, never pure `#ffffff` — reduces glare on dark backgrounds (same rationale as video `#f5f5f5`)
- Blue-tinted neutrals (hue 260) throughout — no warm drift in dark mode
- Brand blue ≤10% of any surface — unchanged in dark mode
- Flat elevation by default — tonal layering (background → card → muted) conveys depth

**Dark mode palette** (defined in `src/styles.css`, `.dark` block; full token list in `DESIGN.md`):

| Token                | OKLCH                   | Semantic                          | WCAG AA           |
| -------------------- | ----------------------- | --------------------------------- | ----------------- |
| `--background`       | `oklch(0.18 0.015 260)` | Dark Ink — blue-tinted near-black | —                 |
| `--foreground`       | `oklch(0.96 0.01 260)`  | Off-white text                    | 16.75:1 vs bg     |
| `--card`             | `oklch(0.25 0.02 260)`  | Dark Card surface                 | ΔL 0.07 from bg   |
| `--muted`            | `oklch(0.31 0.02 260)`  | Code blocks, table headers        | ΔL 0.06 from card |
| `--muted-foreground` | `oklch(0.78 0.02 255)`  | Secondary text, metadata          | 9.41:1 vs bg      |
| `--border`           | `oklch(1 0 0 / 20%)`    | White at 20% opacity              | —                 |
| `--brand-foreground` | `oklch(0.78 0.15 260)`  | Brand-colored text                | 9.04:1 vs bg      |

> **Why `oklch(0.78)` for muted-foreground, not `0.7`?** The previous value (L=0.7) passed WCAG AA mathematically (7.05:1) but felt perceptually dim on a near-black background. The impeccable design audit identified this as the dark-mode equivalent of "light gray for elegance" — the most common readability failure. L=0.78 gives 9.41:1 and a perceptually brighter secondary text without approaching foreground (0.96).

> **Why 20% border opacity, not 10%?** At 10%, the `/60` modifier used by most components yields 6% effective white — contrast ratio 1.15:1, essentially invisible. At 20%, `/60` yields 12% — still subtle but perceptible (1.38:1). Structural borders should be visible; decorative dividers remain subtle via the `/60` and `/40` modifiers.

> **Why ΔL 0.07 between background and card?** The previous ΔL of 0.04 was below the perceptible threshold (~0.05). Cards blended into the background, making the page feel "all black." ΔL 0.07 is above the threshold while maintaining the flat-elevation principle.

**Content rules (dark mode overrides)**:

- Blockquote text uses `--foreground` (not `--muted-foreground`) — blockquote is content, not metadata
- Prose line-height increases from 1.75 to 1.85 — light text on dark backgrounds needs more breathing room (impeccable brand register guidance)

## Color Tokens (Video)

All tokens below are for **video and thumbnail surfaces**. The website uses its own OKLCH palette in `src/styles.css` — see Media Strategy above for why they differ.

Consistent color coding across all content — same entity always same color.

### Core

| Token      | Hex       | Semantic                                                                              |
| ---------- | --------- | ------------------------------------------------------------------------------------- |
| `--blue`   | `#4d8bff` | Protagonist, tech, brand                                                              |
| `--red`    | `#ef4444` | Threat, breaking, negative                                                            |
| `--amber`  | `#f59e0b` | Warning, caution; **also: key data highlights & CTA** (highest visibility on dark bg) |
| `--green`  | `#34d399` | Positive, advantage, success                                                          |
| `--purple` | `#6d4eff` | Neutral data, secondary                                                               |
| `--cyan`   | `#22d3ee` | Technical concept                                                                     |

### Text

| Token     | Hex       | Usage                                                |
| --------- | --------- | ---------------------------------------------------- |
| `--white` | `#f5f5f5` | Headlines (off-white, reduces glare vs pure #ffffff) |
| `--sec`   | `#cbd5e1` | Labels, descriptions                                 |
| `--muted` | `#475569` | Footnotes                                            |
| `--dim`   | `#94a3b8` | Source lines, attribution, de-emphasized metadata    |

> Remotion token names map to this table: `COLOR.text` → `--white`, `COLOR.textMuted` → `--sec`, `COLOR.textDim` → `--dim`（`scripts/short-video/remotion/src/tokens.ts`）。

### Background

Base: `#0a0a14`. Cards: `rgba(255,255,255,0.06)`. Borders: `rgba(255,255,255,0.08)`.

> **Why `#f5f5f5` not `#ffffff`?** Pure white on a near-black background creates harsh glare that causes eye fatigue during extended viewing. `#f5f5f5` is visually indistinguishable from white but reduces glare — a standard dark-mode design practice (AlmostZero 2025, AdminLTE 2026).
>
> **Why amber for key data & CTA?** Yellow/amber is the most luminous color visible to the human eye (peak photoreceptor sensitivity ~570nm). On dark backgrounds it has maximum contrast and is the standard for high-visibility data highlighting (Bloomberg Terminal's amber-on-black scheme). Research shows yellow/amber is the most effective color for stopping scroll in feeds and driving CTA engagement (Instagram Growth Coach, visioncrafter.yt — 2025-2026).

## Typography

Font stack: `'Times New Roman', Times, serif`（**衬线渲染基准**）

> 渲染环境缺 Helvetica Neue，所有已发布视频实际以浏览器默认衬线（Times）渲染并多次通过 HITL。自 2026-08 起（spec #130），衬线栈在 `safe-zones.mjs` `BRAND_FONT_STACK` 显式声明、由 Remotion 根容器消费（原 Playwright base-styles 消费方已随 HTML 路径退役）——字体可用性不再可能悄悄改变成片外观。`scene-rules` 的文本宽度预算按衬线校准。原 Helvetica Neue sans 栈作废；若未来做品牌升级换开源 sans（如 Inter），需重校宽度预算（见 backlog）。

| Context      | Size     | Weight  | Spacing          |
| ------------ | -------- | ------- | ---------------- |
| Headlines    | 48-80px  | 800-900 | 2-5px            |
| Body         | 48px     | 600-800 | normal           |
| Labels       | 40px     | 700     | 2-3px, uppercase |
| Data anchors | 64-240px | 900     | tight            |

> **Readability floor (#688, 2026-10-23).** The single source of truth for slot sizes is `SLOT_FIELDS` in `scripts/short-video/lib/text-slots.mjs` (`preferredSize` → `minSize`); this table is its summary. The floor rule is `round(0.72 × preferred)` (decision 46) with **five standing exceptions** the fields carry inline: `subject` 64 → 48, `numberLabel` 48 → 36 and `stat` 240 → 180 sit **above** the rule (stricter than 46 / 35 / 173), while `revealText` 80 → 56 and `bigNumber` 240 → 150 sit **below** it (relaxed; bigNumber's is decision 72). Every other field satisfies the rule exactly. Sizes here are _preferred_ sizes — `TextGate` may still step a field down to its floor when the copy does not fit the 820px content box, and a field that cannot fit even at the floor cancels the render.
>
> Consequence for copy: the char budget (`slotCharBudget`) is derived from the contract, so a size raise shrinks the characters a slot can hold. `scene-rules` reports over-budget fields as advisory (`🧭 Editorial Suggestions`, non-blocking, #763) — shorten the copy, never shrink the type back down.

## Subtitle Specification (Video)

Burned-in subtitles via FFmpeg ASS filter (libass). Karaoke-style word-by-word highlighting using `\kf` tags. All values in actual pixels (PlayResX=1080, PlayResY=1920).

| Property           | Value                                                                                                     |
| ------------------ | --------------------------------------------------------------------------------------------------------- |
| Font               | Helvetica Neue                                                                                            |
| Font size          | 68px (larger than TikTok native ~60px em, ≈3.5% of frame height; 72px measured infeasible, #1228)        |
| Weight             | Bold                                                                                                      |
| Primary color      | Dispatch Blue (#4d8bff, ASS: &H00FF8B4D) — spoken words                                                   |
| Secondary color    | White (#F5F5F5, ASS: &H00F5F5F5) — unspoken words                                                         |
| Outline            | Black, 3px (ASS: &H66000000, semi-transparent)                                                            |
| Shadow             | 0px (subtitles use outline only; 1px ASS shadow removed 2026-11-22)                                      |
| Position           | Bottom-center (Alignment=2), in the lower third below the content band                                    |
| Margin from bottom | 400px (cue bottom edge y=1520, 156px above the measured TikTok caption top)                               |
| Margins L/R        | 110/250 (left-shifted to match content band center; cue right edge x=830, clears the action rail by 50px) |
| Max lines          | 2 (`SUBTITLE_LANE.maxLines`; a *third* line FAILS the run — a two-line cue is a rescue merge, not a licence) |
| Background         | None (transparent, text outline only)                                                                     |
| Style              | Karaoke `\kt` + `\kf` (word-by-word highlight, absolute per-word anchors)                                 |
| Timing             | wav2vec2 forced alignment (`text-align.py`), per-word timestamps                                          |
| Generation         | `lib/subtitles/` (JS, see docs/video-production-runbook.md)                                               |

Subtitle values have two single sources: the **look** (karaoke colour pair, family/weight, outline/shadow, glyph spacing) lives in `SUBTITLE_STYLE` (`scripts/short-video/lib/subtitles/style-tokens.mjs`), and **position/size** (font size, bottom-centre alignment, the three margins) lives in `SUBTITLE_LANE` (`scripts/short-video/lib/safe-zones.mjs`). The two palette hexes are declared once in `scripts/short-video/lib/video-palette.mjs`, which the composition's `COLOR` also imports. `lib/subtitles/ass.mjs` only serialises them — never hardcode either. The subtitle lane (y=1336–1520, two lines reserved since `#230`) is structurally separated from the content band (ends y=1206), so burned subtitles never overlap scene text; a wrapped cue may sit over full-bleed media, which is why the lane is filled with an outline rather than a panel.

ASS Style line (pinned by `scripts/short-video/__tests__/subtitle-tokens.test.mjs`):

```
Style: Default,Helvetica Neue,68,&H00FF8B4D,&H00F5F5F5,&H66000000,&H66000000,-1,0,0,0,100,100,0,0,1,3,1,2,110,250,500,1
```

## Background Layers

This section governs **Remotion video scenes only**. `scripts/youtube-thumbnail.html`
is a separate HTML surface with its own grid/scanline texture, out of scope here.

Five of the nine scene templates paint a corner ground tone; four paint no
full-scene background layer at all:

1. **Glow-Red** — radial gradient top-right, `rgba(239,68,68,0.15)`
2. **Glow-Blue** — radial gradient bottom-left, `rgba(77,139,255,0.10)`

`<Glow>` is a ground tone, not light: it never marks a subject. It appears in
Context / InfoCard / Cta / Contrast / Narrative. Hook keeps only its blue
`scan-sweep`; Data, Quote and StatReveal paint no background layer.

**Retired, do not re-add** (`#1215`): the 3px `FrameGlow` structure line
(2026-11-14), then `GridBg` (alpha 0.015) and `Scanlines` (alpha 0.008) on
2026-11-15. Those two contributed at most 2 of 255 luminance levels — below
discrimination threshold regardless of playback resolution. A static source
contract (`__tests__/decorative-layer-contrast.test.mjs`) rejects plain numeric
`rgba` literals below alpha 0.02 under `remotion/src`; interpolated rgba alpha
expressions still need a manual check. Measurements and the ruling are on
#1215. Subject light is separate; see
`docs/conventions/visual-design-loop.md` → 主角光.

## Animation Library

Entrances are spring-driven. Values live in `MOTION` in `scripts/short-video/remotion/src/tokens.ts`; primitives are in `scripts/short-video/remotion/src/components/animations/entrance.tsx`.

| Preset    | Spring config             | Use                                    |
| --------- | ------------------------- | -------------------------------------- |
| `heading` | damping 200, stiffness 20 | Headlines, titles, focal blocks        |
| `item`    | damping 180, stiffness 15 | Cards, list items, per-line/word units |
| `accent`  | damping 250, stiffness 12 | Big numbers, stamps, verdicts          |

Primitives: `FadeIn`, `SlideUp`, `SlideDown`, `SlideLeft`, `SlideRight`, `ScaleIn`, `StampIn`, `SlideUpFromBottom`, plus `StaggerLines` / `StaggerWords` groups. `opacity: 0` initial; no CSS transitions, no wall-clock — motion is a pure function of the frame.

Stagger spacing: `MOTION.stagger.line` 80ms per line, `MOTION.stagger.word` 55ms per word. Both sit inside the 0.3–0.7s authored window and read as one gesture.

Camera + hold: `<Camera>` applies one sub-perceptual pull (scale 1.006 → 1, 3px drift → 0) to the composition layer only, settles at `settleByFrame()`, and holds identity. The hold window is 30–45 frames (`HOLD`): hook 30, data/stat-reveal/cta 45, others 45. Hook and CTA get no transform. Media layers keep their own bezier motion (`MediaBackground`); `loops.tsx` stays spring-free.

## Color Usage Guide (60-30-10 Principle)

Based on TikTok color best practices research (2025-2026):

| Role           | Ratio | Color                                           | Usage                             |
| -------------- | ----- | ----------------------------------------------- | --------------------------------- |
| **Dominant**   | 60%   | `#0a0a14` (dark bg)                             | Background, negative space        |
| **Supporting** | 30%   | `#f5f5f5` text + blue/red/green semantic colors | Headlines, body, entity colors    |
| **Accent**     | 10%   | `#f59e0b` amber                                 | Key numbers, CTA, data highlights |

- **Red** `#ef4444` → breaking news badges, threat/negative entities, danger stamps
- **Amber** `#f59e0b` → big numbers in Hook, CTA "FOLLOW FOR MORE" (standard end-card action), key data points (Bloomberg amber-on-black pattern)
- **Blue** `#4d8bff` → brand color, tech/protagonist entities, structural elements
- **Green** `#34d399` → positive outcomes, advantages
- **White** `#f5f5f5` → general text, titles (never pure `#ffffff`)

## Subject Visibility (Company Logo & Name Sizing)

> **Rule**: Viewers must be able to identify WHO the video is about within the first 3 seconds. The company logo + name must be large enough to read at thumbnail scale in a feed.

### Sizing Rules

| Context                                      | Logo (SVG container) | Company Name (text)    | Weight | Color                           | Rationale                                                                                                                                                                                                                                                                                                                                        |
| -------------------------------------------- | -------------------- | ---------------------- | ------ | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Hook scene (Scene 1)**                     | ≥ 120px (ships 96px) | ≥ 80px (ships 64px)    | 900    | `--white` with brand-color glow | First 3s = 70% of completion. Logo must be readable at feed thumbnail size (~200px wide on phone). 120px on 1080px canvas = ~22px at thumbnail scale — minimum for recognition. `HOOK_SUBJECT_ROW` ships 96px today (the 96 + 24px gap is what the subject's width budget reserves); the 120px target is a #291 redesign item, not what renders. |
| **Featured scenes** (company is the topic)   | ≥ 100px              | ≥ 48px                 | 800    | `--white` or entity color       | Mid-video reinforcement. Slightly smaller is OK since viewer already committed.                                                                                                                                                                                                                                                                  |
| **Comparison scenes** (company vs another)   | ≥ 80px               | ≥ 40px                 | 800    | Entity color                    | Two logos side by side, each can be slightly smaller.                                                                                                                                                                                                                                                                                            |
| **Channel brand bar** (top-left, all scenes) | 48px                 | 24px ("CHINA AI NEWS") | 900    | `--white`, "AI" in `--blue`     | Channel identity, not subject. Small and consistent — doesn't compete with content.                                                                                                                                                                                                                                                              |

### Placement Rules

1. **Hook scene**: Logo + name in a centered row as the first element of the **hero slot** (y 298–840 top; nothing above y 220 — the kicker slot 220–298 holds the badge). Appears at 0.3s (slideUp delay).
2. **Featured scenes**: Logo can be centered or top-aligned, depending on layout. Name below or beside logo.
3. **Never use muted gray** (`--muted` / `#475569`) for the subject company name — use `--white` or the entity's semantic color.
4. **Drop shadow**: Logo SVG gets `filter: drop-shadow(0 0 25-30px rgba(brand-color, 0.3))` for depth on dark background.

### Entity Color Mapping

Same as color tokens — each company has a consistent semantic color:

| Entity   | Color | Token               |
| -------- | ----- | ------------------- |
| DeepSeek | Blue  | `--blue` `#4d8bff`  |
| Huawei   | Red   | `--red` `#ef4444`   |
| Zhipu    | Blue  | `--blue` `#4d8bff`  |
| Baidu    | Blue  | `--blue` `#4d8bff`  |
| Alibaba  | Amber | `--amber` `#f59e0b` |
| Tencent  | Green | `--green` `#34d399` |

### Compliance Check

`verify-video.mjs` checks subject visibility in `checkSubjectVisibility()` (from `lib/scene-rules.mjs`):

- **Editorial advice** when no known company name appears in Scene 1's on-screen text (`🧭 Editorial Suggestions`, advisory — it does not enter the WARN count, #763)
- The advice is non-blocking (scene may use logo-only design), but if flagged, the logo MUST meet the ≥120px sizing rule above

## Content Patterns

- **Data anchors**: oversized numbers (64-240px) as focal points — amber for Hook, semantic color elsewhere
- **Quotes**: left-border accent color, italic, keyword highlighted
- **Verdicts**: full-width stamp with text-shadow glow
- **Color coding**: consistent — same entity always same color across all scenes

## Layout Safety (Safe Zones & Watermark)

TikTok overlays (caption, like/comment buttons, bottom progress bar) can cover content. All scenes must respect these safe zones — enforced at render time by TextGate in `scripts/short-video/remotion/src/` + `lib/text-geometry.mjs` (slot geometry FAIL-gate wired into the Remotion renderer). The former DOM verifier (`verify-scene-dom.mjs`) was retired with the HTML render path (decision 59; archive deleted 2026-09-20, see git history).

Calibrated against real FYP playback screenshots cross-checked with 2026 research. Full calibration history and OCR evidence: `docs/research/safe-zone-calibration-log.md`.

| Zone   | Inset (px, 1080×1920 canvas) | Content edge | Meaning                                                                                                       |
| ------ | ---------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------- |
| Top    | 220                          | y ≥ 220      | Below this: top tabs/search overlays stay clear. Brand chrome (brandBar top:236) is exempt.                    |
| Right  | 200                          | x ≤ 880      | Right action rail (y≈655–1775). Content edge; the chip stays here on card layouts.                           |
| Bottom | 714                          | y ≤ 1206     | Bottom UI: caption, progress bar; also clears the subtitle lane (two lines since `#230`)                      |
| Left   | 60                           | x ≥ 60       | Left margin (no overlay, but content breathes here)                                                           |

Content band: **x ∈ [60, 880] (width 820px), y ∈ [220, 1206]**. The subtitle lane sits below it (y=1336–1520, two lines, left-shifted to x∈[110,830]); the TikTok caption UI starts at the measured y≈1676.

Enforcement semantics (top / bottom band crossing → FAIL; right band crossing x > 880 → FAIL when the element's bottom is inside the action rail y > 640, WARN above it) are implemented by TextGate/text-geometry on the Remotion side.

Reference implementation: `lib/safe-zones.mjs` (SAFE_ZONES / SUBTITLE_LANE / WATERMARK_POS constants — the single source of truth every other layer derives from).

### Header Anchor (BRIEFING chip)

The BRIEFING chip is chrome, so it follows the picture's right edge rather than one fixed x:

- **Card layouts** — right edge 880, flush with the card's top-right corner, the strongest line in the body.
- **Full-bleed hooks** — right edge 1020, the 60px frame margin mirroring the badge's left margin. A full-bleed picture has no 880 edge; a chip there sat against a 663px badge with 200px of dead frame to its right. At y 220–298 it is above the action rail (starts y≈655), so it clears the rail.
- **Vertically** — the chip centres on whichever left element owns the slot: the 60px brand lockup, or the 78px badge band when a hook badge yields the lockup.

Source of truth: `HEADER_SLOTS.briefing` in `lib/safe-zones.mjs` (`right`, `bleedRight`, `topWithBadge`); locked by `__tests__/header-slots.test.mjs`. `BrandBar` takes `bleed`, which the hook layouts set when their picture spans the frame.

### Watermark Rule

**Retired.** No watermark ships: the HTML-path `baseStyles().withWatermark()`
injector went with the HTML renderer (2026-09-20), and the unused Remotion
`Watermark` component was removed in `#1215` (2026-11-15). `WATERMARK_POS`
and the frame-analysis exempt region remain as geometry constants only.

### Bottom Elements Strategy

- **No content anchor below y = 1206** (`1920 − SAFE_ZONES.bottom`). Critical copy, numbers, CTAs, and labels must sit above it, clear of the subtitle lane.
- If a scene has a bottom slot, use the shared fade-to-black (Remotion 场景组件的共享渐隐) — not a local footer element.

## Scene Layout Templates

9 layout patterns for **1080×1920 vertical mobile video** scenes. CSS-animated, timed to TTS duration. All scenes must be 9:16 — never horizontal.

> **Slot system (mandatory).** Every scene composes its content into fixed vertical slots — never a hand-rolled full-screen `flex` with `justify-content: space-between` (that pattern stretched scenes into three islands with dead space and pushed content into the subtitle lane). Remotion scenes use `<Slot>` from `remotion/src/components/visuals.tsx`; the default split is `kicker` 220–400, `hero` 400–950, `support` 950–1206. Slot edges derive from `SAFE_ZONES`, so a scene either fits the grid or TextGate refuses to ship it.
>
> A template whose own content needs a different split overrides the band's `top`/`height` in the scene component — `HOOK_BANDS` in `HookScene.tsx`, the hero/support pair in `CtaScene.tsx`, and `ContrastScene.tsx`'s single full-safe-zone band. Bands must stay inside `SAFE_ZONES` and stay contiguous; `lib/scene-layout.mjs` still carries the original HTML-path split for the retired `sceneFrame()` and is not the live source.

> **Vertical-stacking rule (mandatory for comparisons).** Any comparison / contrast / VS scene must stack its items **vertically** (A on top, VS divider in the middle, B on the bottom) — never place two or more cards **side by side** in a horizontal row. A 1080-wide portrait frame cannot fit a landscape two-column layout without shrinking text to unreadable sizes or overflowing the right safe zone. Reference: `bytedance-distillation` S6/S7/S8.（原 `scene-drift.test.mjs` 守卫已随 HTML 路径退役，现由 `remotion/src/` 场景组件的纵向结构本身保证）

### 1. Hook Scene

**Standard: the shared HookScene opening card** (`remotion/src/scenes/HookScene.tsx`, spec: `docs/archive/spec-hook-opening-card.md`). Scene 1 of every new video must delegate to HookScene — fixed skeleton, data-driven slots, zero hand-written offsets. Old hand-written hooks (deepseek / distillation / restraint) migrate when next revisited.

Slot composition (1080×1920; bands re-derived by #688 from the band contents at the new type scale — `HOOK_BANDS` in `HookScene.tsx`):

```
kicker (220–298)     [badge]    optional red pill (BREAKING) — red urgency
hero   (298–840)     [subject]  optional logo 96px + name 64px/900
                     [focal]    REQUIRED, exactly one of:
                       A number-led: bigNumber (amber 300px glow)
                                     + numberLabel (highlight wraps .hl)
                       B claim-led:  hookText (frame-1, no delay)
                                     + revealText (1.5s stampIn payoff)
support (840–1150)   [stats]    optional stat cards (staggered 1.3s+)
                     [source]   optional source line (2.1s)
```

The support band grew 200 → 310px because the copy it holds did: the `source` line went 20 → 40px and now wraps to two lines, and the stat card's label went 0.36em → 0.5em of the card (20 → 32px at the 64px card). Measured on the real packs, the worst case is 305.8px of stat card + source. The kicker band gave up the difference — it only ever holds the badge pill (71px) — and the badge pill's vertical padding went 16 → 12px. The three bands' worst cases sum to 915.8 of the 930px safe zone, so the split is tight but not over-subscribed.

- Background layers: blue `scan-sweep` only — no corner tint (#738 removed it as a second key light); the 60px grid and scanline textures were retired in `#1215`
- Animation contract: badge 0.2s → subject / bigNumber / numberLabel **frame 0** (the cover frame must carry the claim) → hookText **frame 1** (thumbnail carries the claim) → revealText 0.8s → stats 0.8s+ → source 1.3s
- Delta contract: a negative delta must show both direction and baseline on the cover (`-62%` + `TASK COST VS QWEN3.8-MAX`); a bare `62%` reads as an amount, not a drop.
- Amber-dominant numbers + red accent badge follow the 60-30-10 doctrine; `glowPulse` is a blue-only keyframe, so non-blue reveal colors get a static same-color glow instead
- Data contract: `badge` / `subject` / `subjectLogo` (logo registry key into `assets/logos/`) / `bigNumber`+`numberLabel` / `hookText`+`revealText` / `stats[]` / `source` / `color` — see the `hookScene()` docblock. Focal is mandatory and exclusive, enforced FAIL-level by `checkHookContract`

### 2. Timeline Scene

Sequential events. Vertical line, colored dots.

- Title at top (sec, 42px, letter-spacing 3px)
- Vertical gradient line (blue → purple → amber → red)
- Events stagger slideLeft, 0.7-1.2s apart
- Each event: date (colored, 28px) + description (white, 40px)
- Dot color escalates: blue → purple → amber → red(filled)

### 3. Comparison/Contrast Scene

**Vertical stack** (see the vertical-stacking rule). Items stack top-to-bottom across the full content band.

- Title (white, 48px, 900) in the kicker slot
- Items stacked vertically in the hero slot: negative items first (red border), resolution/positive item last (green border)
- Each row: name left, stat right-aligned; stagger slideLeft
- Conclusion / punchline box in the support slot (e.g. a green "CLEAN" stamp)
- Optional quote box: left-border accent (blue), italic, keyword highlighted

### 4. Data Visualization Scene

Two chart paths, one visual grammar:

- **Native chart** (`visualType: "data"`, `layout: "chart"`, `scene.info`): SVG drawn from 2–12 data points (distribution 5–12; other chart types 2–10). This is the default when the numbers are known and the relationship is magnitude / ranking / change-over-time / part-to-whole / deviation / distribution.
- **Real chart asset** (`data.chart-card` + `media.path`, or `scene.chart` K-line pin): a real screenshot/PNG for market candles, scatter, maps, or annotated charts that cannot be drawn from `info.data`. Keep the existing 440×300 framed card treatment; do not redraw a real chart by hand.

Native chart grammar:

- **Panel**: 820×620 content box; `clean` is the default — `rgba(245,245,245,0.04)` ground, 1px `rgba(245,245,245,0.12)` border, 12px radius, no grid. `terminal` (3px white border, black ground, #4A4A4A grid) exists only as an A/B variant, never the default.
- **Type**: title `texts.label` 60px; labels 40px; values 40px; source 40px. 40px is the metadata floor — do not shrink a label to fit; switch column → bar instead.
- **Labels**: direct labels at the mark, unit attached to the value, no rotated labels, no legend at the far edge. FT Visual Vocabulary / Datawrapper grammar; the source line is mandatory.
- **Baseline**: bar/column magnitude and ranking start at zero. `deviation` may use an explicit non-zero baseline; never imply a zero baseline that is not there.
- **Color**: one amber highlight for the point of interest; all other marks use brand blue / neutral. Negative values red, positive green. No gradient fills, no 3D, no pie, no radar.
- **Motion**: one entrance cue per chart — bars grow from the baseline, line draws once, proportion segments reveal once. No ambient loop, no decorative particles.
- **Source**: `texts.source` must be visible; a chart without attribution is not publishable.

`checkInfoSpec` enforces the mechanical contract (relationship/chart match, data bounds, unit/source, one highlight, zero baseline). `checkChartClaimAgreement` and `checkAttentionBudget` are blocking FAIL gates (2026-12-03); `checkNarrativeArc` and `auditInfoLayoutPreference` remain advisory and are reported in the HITL review. Geometry and authoring rules live in `docs/conventions/visual-design-loop.md` → 原生信息图表; the external evidence and its grades are in `docs/research/information-design-evidence-2026-11.md`.

The native-first default is also backed by the 2026-11-17 L1 blind review: 6 pairs, one rater, native chart preferred **5 / legacy 0 / tie 1**, clarity **6.67 vs 5.50**. With n=6 the result is descriptive, not a statistical verdict; it is encoded in `scripts/short-video/lib/info-layout-preference.mjs` and surfaced by `auditInfoLayoutPreference`. `chart-card` remains correct for a real screenshot, a custom annotation, or a relationship native charts cannot draw.

**Deprecated treatment**: gradient bar fills, price labels inside bars, and 3-column stat rows are not part of the native chart grammar; use the chart types above, or `data.year-source` for a text-led composition.

### 5. VS Card Scene

Direct comparison. Two entities head-to-head — **stacked vertically** (A on top, VS divider mid, B on bottom), never side by side.

- Title (white, 48px, 900) in the kicker slot
- Card A (top, e.g. green border) → VS divider (mid) → Card B (bottom, e.g. red border), all in the hero slot
- VS divider: 56–80px circle or inline "VS" text (muted)
- Prediction/verdict stamp in the support slot: colored border, stampIn animation

### 6. Staircase/Progression Scene

Steps to a goal. Bottom-to-top.

- Title (white, 44px, 800)
- Steps in `column-reverse`, increasing right margin (0→200px)
- Color-coded status: done (green), current (blue + glow), next (amber), future (muted)
- Badge labels: DONE / NOW / NEXT
- Arrow text below pointing to next bottleneck

### 7. Talent/Flow Scene

People movement. Quote + flow rows.

- Title (white, 48px, 900)
- Quote box at top: red left-border, bold, keyword highlighted
- "CORE RESEARCHERS ALREADY GONE:" label
- Flow rows: person name (400px width) → arrow → company (colored)
- Stagger slideLeft, 0.3s apart
- Conclusion line at bottom (green)

### 8. Three-Factor Scene

Numbered analysis cards.

- Title (white, 48px, 900, centered)
- Three numbered cards, colored left borders (red, amber, purple)
- Each card: large number (80px) + title (40px) + description (30px)
- Stagger slideLeft, 0.7s apart

### 9. CTA Scene

Brand closer — the single shared CtaScene component (`remotion/src/scenes/CtaScene.tsx`), routed through the slot system. No URL (testing phase).

- **Hero slot (335–885)**: brand logo (160×104 `CanvasImage` box) → brand name `CHINA AI NEWS` (72px, 900, "AI" in blue) → tagline `CHINA AI, DECODED` (48px, sec)
- **Support slot (885–1150)**: action stamp `FOLLOW FOR MORE →` (amber stampBox) → optional series `topic` teaser
- Fade-to-black at end (0.8s before duration ends)

## Implementation

The CSS implementation of these specs lives in:

- `scripts/short-video/lib/safe-zones.mjs` — **single source of truth** for safe-zone + subtitle-lane geometry (font size, alignment, margins, watermark) constants. Every other layer (slot layout, subtitle ASS, TextGate) derives from these values; never hardcode them elsewhere.
- `scripts/short-video/lib/subtitles/style-tokens.mjs` — **single source of truth** for the burned cue's look (karaoke colour pair, family/weight, outline/shadow, glyph spacing). Its brand/text hexes come from `lib/video-palette.mjs`, shared with the composition's `COLOR`. `lib/subtitles/ass.mjs` only serialises it; ASS colour words are derived from sRGB hex, never authored by hand.
- `scripts/short-video/lib/text-slots.mjs` — **single source of truth** for every slot's font size, floor, max lines and shrink priority (`SLOT_FIELDS`).
- `scripts/short-video/remotion/src/components/visuals.tsx` — the live `Slot` band container (`kicker` / `hero` / `support`); scene components override `top`/`height` when their own content needs a different split.
- `scripts/short-video/lib/scene-layout.mjs` — **retired**: the fixed slot grid of the deleted HTML path (`SLOTS`, `slotCss()`, `sceneFrame()`). No production consumer since decision 59; kept only for its own unit test. Do not read band geometry from it.
- `scripts/short-video/remotion/src/` — Remotion scene components (hook/cta/narrative/…); scene building blocks live in `components/`. Display copy comes from `scene-data.mjs`.
- `scripts/youtube-thumbnail.html` — thumbnail HTML/CSS

### Enforcement (how the standard is applied to every video)

1. **Constants single source** — `safe-zones.mjs` geometry is test-locked (`safe-zones.test.mjs`), and the cue's look is locked by `subtitle-tokens.test.mjs` (style row + palette binding); editing either turns the suite red.
2. **Data-level preflight** — `verify-video.mjs --pre --content <dir>` runs before the pipeline (SKILL.md hard rules) and blocks non-compliant scene data.
3. **Render-level geometry gate** — TextGate (`remotion/src/` + `lib/text-geometry.mjs`) enforces slot geometry (safe zones, overflow, word-break) in the Remotion renderer, failing the build before frames render.

When changing brand specs, update this file first, then update the implementation files to match.

## Design Decisions & References

| Topic                 | Reference                                       | Content                                                        |
| --------------------- | ----------------------------------------------- | -------------------------------------------------------------- |
| Safe zone calibration | `docs/research/safe-zone-calibration-log.md`    | FYP screenshot evidence, OCR measurements, calibration history |
| TikTok color scheme   | `docs/research/tiktok-color-scheme-research.md` | Dark vs bright palette engagement comparison                   |
