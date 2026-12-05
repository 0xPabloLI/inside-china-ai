# Microdrama visual density — reference storyboard

> Status: reference for `#1746` / `#1765`. This is a target shape, not a renderable pack.
> Nine titles are now `verified-in-pack`; the 2026-12-05 capture pass filled
> every discovery row and wrote a 3–5s excerpt per title into the consuming
> pack's gitignored `assets/`.
> Clip metadata lives in `scripts/short-video/assets/microdrama-clips/catalog.json`.
>
> **下游票**: `#1746`（visualDensity gate）、`#1765`（片段采集，已交付）。

## What the 2026-12-04 pack did

`china-microdrama-governance` was 47.5s with **2 distinct motion sources** and
**3 stills**. Preflight passed 73 / 0 FAIL. That is the failure this storyboard
replaces: a policy story about short-drama tropes used one three-panel wall and
one book-page clip, then switched to a meeting photo, a chart and a still.

## Target: 45–55s, 7-panel wall + 6 individual beats

One possible 46.5s cut. Times are target scene durations, not measured TTS.

| #   | Time      | Scene | Visual                                              | Job                                 |
| --- | --------- | ----- | --------------------------------------------------- | ----------------------------------- |
| 1   | 0.0–10.5  | hook  | 7-panel trope wall, 1.5s per panel                  | Prove the genre is the subject      |
| 2   | 10.5–12.5 | 2     | Individual clip beat (reuse wall source, new window) | Name the first trope                |
| 3   | 12.5–14.5 | 3     | Individual clip beat (new source)                   | Name the second trope               |
| 4   | 14.5–16.5 | 4     | Individual clip beat (reuse wall source, new window) | Show the cut rhythm                 |
| 5   | 16.5–20.5 | 5     | Official meeting photo — allowed still              | The enforcement meeting is real     |
| 6   | 20.5–24.5 | 6     | Native data chart                                   | 195,000 / 280,000 / 42,000          |
| 7   | 24.5–26.5 | 7     | Individual clip beat (new source)                   | The product being regulated         |
| 8   | 26.5–30.5 | 8     | Official document still — allowed still             | The policy text is the evidence     |
| 9   | 30.5–32.5 | 9     | Individual clip beat (reuse wall source)            | Genre contrast before the caveat    |
| 10  | 32.5–36.5 | 10    | Native data chart                                   | "not a ban" correction              |
| 11  | 36.5–38.5 | 11    | Individual clip beat (reuse wall source, new window) | Close the loop on the opening wall  |
| 12  | 38.5–42.5 | 12    | Official document still — allowed still             | Final measure list                  |
| 13  | 42.5–46.5 | 13    | CTA — no media                                      | One ask                             |

Metrics: **13 cuts / 46.5s = 4.2 cuts per 15s**; 12s of still runtime
(meeting photo + two documents, all allowed) = **25.8%, under the 30% cap**; **9
distinct motion sources** (7 wall + 2 new beat sources, 3 beats reuse wall
sources with different windows — the library has 9 titles, so two wall titles
also carry the new beat windows). That is the intended pass shape.

## 7-panel trope wall

A 7-panel wall at 1.5s per panel is 10.5s, long for a hook but honest about the
subject. The first three panels must be the strongest motion, ordered by
`motionScore` (#1744); the English labels are burned at 64px so they survive the
band scale.

| Panel | Category        | Source                                     | Window       | Excerpt (pack `assets/`)                    | Status   |
| ----- | --------------- | ------------------------------------------ | ------------ | ------------------------------------------- | -------- |
| 1     | CEO romance     | Shen Qiao Wei Wan — `BV19kGn67EWw`          | 42.0–43.5    | `microdrama-shen-qiao-wei-wan.mp4`          | verified |
| 2     | rebirth         | Rebirth Home Day One — `BV1ifoPBmEsx`       | 31.0–32.5    | `microdrama-rebirth-home-day-one.mp4`       | verified |
| 3     | time travel     | Zhi Bi — `BV1Dr421n7kJ`                     | 19.5–21.0    | `microdrama-zhi-bi.mp4`                     | verified |
| 4     | family comedy   | Shi Ba Sui Tai Nai Nai — `BV1rnshziEZm?p=1` | 24.0–25.5    | `microdrama-shi-ba-sui-tai-nai-nai.mp4`     | verified |
| 5     | family / elder  | Shan Hun Lao Ban Shi Hao Men — `BV1shUsYzEaZ` | 869.5–871.0 | `microdrama-shan-hun-lao-ban.mp4`          | verified |
| 6     | revenge         | Yin Ta Ru Shi — `BV1gZ421u7r5`              | 140.0–141.5  | `microdrama-yin-ta-ru-shi.mp4`              | verified |
| 7     | workplace       | Bei Qiang Gong Hou, Wo Sheng Zhi Le — `BV1tyGx6HEyM` | 121.0–122.5 | `microdrama-bei-qiang-gong.mp4`    | verified |

Panels 4–7 were filled by the 2026-12-05 capture pass (`#1765`). Two titles stay
out of the wall and carry the new beat windows instead: `Jia Li Jia Wai` and
`He An Lian Dui Xiang Xian Hun Hou Ai Le` — both `verified-in-pack` in the
catalog with their own excerpts.

## `meta.visualDensity` shape

```js
visualDensity: {
  kind: "microdrama",
  minDistinctMotionClips: 8,
  maxStillRuntimeShare: 0.30,
  maxShotSec: 3.0,
  minCutsPer15s: 4,
  allowedStillReasons: ["official-document", "meeting-photo", "quote-card"],
  categoryPool: ["rebirth", "revenge", "sweet-romance", "time-travel", "CEO-romance"],
  clips: [
    // one row per cut; a 7-panel wall is seven rows on scene 1
    { scene: 1, source: "BV19kGn67EWw 42.0-43.5", category: "CEO romance", startSec: 42.0, endSec: 43.5, montage: true },
    { scene: 1, source: "BV1ifoPBmEsx 31.0-32.5", category: "rebirth", startSec: 31.0, endSec: 32.5, montage: true },
    // ...
    { scene: 2, source: "BV19kGn67EWw 44.0-46.0", category: "CEO romance", startSec: 44.0, endSec: 46.0 },
    // a reused source does not add a distinct clip; it only adds a cut
  ],
  stills: [
    { scene: 5, reason: "meeting-photo" },
    { scene: 8, reason: "official-document" },
    { scene: 12, reason: "official-document" },
  ],
}
```

Rules the gate enforces:

- A row is one cut. `source` is the identity of a distinct clip; repeating it
  never increases `distinct`.
- `montage: true` rows must be `endSec - startSec <= maxShotSec` (3s default).
  A single official clip may be longer; omit `montage`.
- Every still counts toward `maxStillRuntimeShare`; an allowed reason only makes
  the still acceptable, it does not exempt the runtime.
- New culture / entertainment packs (`contentCategory` or `storyType` hit) must
  declare the object; legacy packs without it stay ungated.

## Rights and handling

- The Bilibili uploads are accessible copies of trailers/episodes, not a license.
  Treat them as documentary evidence, keep the source note, mute source audio
  under the English VO, and confirm clearance before paid distribution.
- Keep platform watermarks when they are part of the documentary record; crop
  only corner logos and burned-in subtitles when they obstruct the frame.
- Do not commit 3–5s excerpts to git. The catalog stores source + window +
  rights; captures live in the per-pack `assets/` directory (gitignored).

## Catalog and follow-up

`scripts/short-video/assets/microdrama-clips/catalog.json` carries 9
`verified-in-pack` entries and no `needs_source` rows. The 2026-12-05 pass
(`#1765`) filled the four discovery categories and wrote one 3–5s excerpt per
title into the consuming pack's gitignored `assets/`:

`microdrama-shen-qiao-wei-wan.mp4` · `microdrama-rebirth-home-day-one.mp4` ·
`microdrama-zhi-bi.mp4` · `microdrama-shi-ba-sui-tai-nai-nai.mp4` ·
`microdrama-shan-hun-lao-ban.mp4` · `microdrama-jia-li-jia-wai.mp4` ·
`microdrama-yin-ta-ru-shi.mp4` · `microdrama-bei-qiang-gong.mp4` ·
`microdrama-xian-hun-hou-ai.mp4`

The excerpts are muted, cropped per the catalog's `crop` field, 3–4s long, and
gitignored with the rest of the pack's `assets/`. The catalog remains the
source of truth for source URL, window, crop and rights note.
