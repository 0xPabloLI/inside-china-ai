# MossCode PHI — source notes (2026-12-04)

## What it is

MossCode (苔源) is a Shenzhen wearable startup founded in 2024. Its first product, **MossCode PHI**, is a modular sports watch: a screen-bearing **Dial** and a screenless sensor **Band** that can be worn together as a full GPS watch, worn alone as a 9.9g band, or clipped to handlebars as a bike computer.

Status: engineering validation complete, closed beta, **pre-launch**. Target first overseas launch **Q1 2027**. Manufacturing partner **Luxshare Precision (立讯精密)**.

## Funding

- **2026-12-02**: several hundred million RMB Pre-A round.
- Led by **rednote** (official all-lowercase English brand; Chinese name Xiaohongshu). **Sequoia China** joined. Existing investors **XVC** and **清流资本** increased their positions.
- 36Kr report: https://36kr.com/p/4091600353917572

The English cut deliberately omits the RMB amount: no reliable USD conversion was available, and the channel's English videos use USD only.

## Product claims used in the cut

| Claim | Value | Source |
|---|---|---|
| Band weight | 9.9 g | Official product pages; Tencent/Shenzhen Bay |
| Full watch battery | 15 days | Official product pages |
| Band-only battery | 5 days | Official product pages; Tencent/Shenzhen Bay |
| Bike navigation battery | 25 hours | Official product pages; Tencent/Shenzhen Bay |
| Display | 1.54-inch AMOLED, 1500 nits | Official product pages |
| Positioning | Dual-band GNSS, offline maps | Official product pages |
| Sensors | ANT+/Bluetooth, heart rate, HRV, sleep | Official product pages |

Official pages:
- https://mosscode.ai
- https://www.mosscode.ai/pages/hybrid-training-guide
- https://www.mosscode.ai/pages/cycling-bike-touring
- https://mosscode.ai/pages/be-the-1st-to-experience-mosscode-phi

## Conflict / caveat

Third-party Wellworthy writes **2000 nits**, while MossCode's own pages write **1500 nits**. This cut uses the official 1500 figure and does not repeat the conflict on screen. Wellworthy: https://wellworthy.com/mosscode-built-a-modular-sports-watch-that-doubles-as-a-bike-computer/

## Visual assets

All motion is from MossCode's own Shopify product pages. These are **marketing renders**, not independent hands-on footage. The cut labels the product **prototype / pre-launch** and never says "tested" or "reviewed".

| Local file | Source | Technical |
|---|---|---|
| `assets/phi-band.mp4` | `06-cyc-523d4985.mp4`, official cycling page | 1920×1080, 25fps, 5.0s |
| `assets/phi-bike.mp4` | `09-hyb-40473e02.mp4`, official hybrid-training page | 770×1080, 30fps, 5.0s |
| `assets/phi-funding-hero.jpg` | official `Frame_1948758531...jpg` | 1440×892 |
| `assets/phi-funding-bg.jpg` | derived from official about-page product render, blurred/darkened for the funding card | 1080×1920 |
| `assets/phi-cycling.jpg` | official `DSC09451_1_1.jpg` | 1560×2752 |
| `assets/mosscode-logo.png` | official `Logo.png` | 250×144 |

Original CDN URLs are recorded in the batch task notes and in `meta.mjs` / `scene-data.mjs` source fields.

## Final cut

- Latest run: `r-20261204T071643-8dc253`, 39.0s, 1080×1920, 7 scenes. This is the official-name rednote cut; it replaces the earlier Xiaohongshu (`r-20261204T054212-43352f`) and two-word Red Note (`r-20261204T070326-f564e8`) cuts.
- Scene 2 funding card: text-first `info-card` with a blurred/darkened crop of the official about-page product render as background. The earlier plan used a second product still or a third motion clip; both competed with the card copy, so the final cut keeps the card legible.
- Motion: `phi-band.mp4` (band/charger/sleep) and `phi-bike.mp4` (dial on bars). Hook and caveat use official stills. `videoFit: 4` (2 motion clips, 10s; 3 stills).
- Delivered to Feishu at 2026-12-04 15:21 CST: video `om_x100b7e12d0de44b0b0e86b520f5ac80`, card `om_x100b7e12d0eb2cb4c045c8a0e52c6ac`. The two-word Red Note pair was recalled.
- Brand handling: on-screen and caption use the official one-word, all-lowercase **`rednote`**; the funding card uses `REDNOTE` as an uppercase typographic treatment.

## Editorial decisions
- **No founder name or photo.** Public content must not carry real names, phone numbers, or addresses without explicit authorization. The cut uses product, logo, and campaign imagery instead.
- **No RMB amount.** English videos use USD only; no reliable conversion was available.
- **Prototype framing.** Every product claim is attributed to MossCode or 36Kr. The cut says "still a prototype" and "launch is Q1 2027".
- **Correct domain.** `mosscode.com` is a parked page. The official site is `https://mosscode.ai`.
- **English UI.** The official product screens read "Ride / Go" in English; no Chinese UI appears in the selected clips.
