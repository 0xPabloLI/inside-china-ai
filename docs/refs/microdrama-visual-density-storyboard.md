# Microdrama visual density — reference storyboard

> Status: reference for `#1746`. This is a target shape, not a renderable pack.
> The five verified titles come from the 2026-12-04 pack research; the missing
> categories are explicit discovery rows, not invented clips.
> Clip metadata lives in `scripts/short-video/assets/microdrama-clips/catalog.json`.
>
> **下游票**: `#1746`（visualDensity gate）。片段采集跟进票见本文末。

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
| 11  | 36.5–38.5 | 11    | Individual clip beat (new source)                   | Close the loop on the opening wall  |
| 12  | 38.5–42.5 | 12    | Official document still — allowed still             | Final measure list                  |
| 13  | 42.5–46.5 | 13    | CTA — no media                                      | One ask                             |

Metrics: **13 cuts / 46.5s = 4.2 cuts per 15s**; 12s of still runtime
(meeting photo + two documents, all allowed) = **25.8%, under the 30% cap**; **10
distinct motion sources** (7 wall + 3 new beat sources, 3 beats reuse wall
sources with different windows). That is the intended pass shape.

## 7-panel trope wall

A 7-panel wall at 1.5s per panel is 10.5s, long for a hook but honest about the
subject. The first three panels must be the strongest motion, ordered by
`motionScore` (#1744); the English labels are burned at 64px so they survive the
band scale.

| Panel | Category        | Source                                     | Window       | Status        |
| ----- | --------------- | ------------------------------------------ | ------------ | ------------- |
| 1     | CEO romance     | Shen Qiao Wei Wan — `BV19kGn67EWw`          | 42.0–43.5    | verified      |
| 2     | rebirth         | Rebirth Home Day One — `BV1ifoPBmEsx`       | 31.0–32.5    | verified      |
| 3     | time travel     | Zhi Bi — `BV1Dr421n7kJ`                     | 19.5–21.0    | verified      |
| 4     | family comedy   | Shi Ba Sui Tai Nai Nai                      | 2.0–3.5      | needs source  |
| 5     | sweet romance   | Shan Hun Lao Ban                            | 5.0–6.5      | needs source  |
| 6     | revenge         | discovery queue: `复仇 短剧 预告`           | 0.0–1.5      | needs source  |
| 7     | workplace       | discovery queue: `职场 逆袭 短剧 预告`      | 0.0–1.5      | needs source  |

Panels 4–7 are **not** real links yet. Do not put them in a pack as if they were;
fill the catalog first, then copy the verified window.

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

`scripts/short-video/assets/microdrama-clips/catalog.json` carries the verified
entries and the discovery queue. The physical excerpt library (3–5s clips with
rights notes) is a content-production follow-up, not part of the code gate.
