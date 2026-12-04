# MiniMax M4 sources and asset provenance

Captured 2026-12-04 for `scripts/short-video/content/minimax-m4/`.

## Editorial facts

- IT Home, 2026-12-03: MiniMax M4 has 2.74 trillion total parameters, 66 billion active per token, a 1M context, native multimodality, MSA2 and MFlashKV. It says KV capacity falls to one quarter, prefill throughput rises 4.48x and decoding 8x. It says M4 was trained and served on Huawei Ascend 950DT and Pingtouge Zhenwu M890 supernodes. Overseas API price is $0.80 per million input tokens and $3.10 per million output tokens. Domestic API price is RMB 5 / 20 per million tokens and is deliberately not shown in the English video.
  - https://m.ithome.com/html/1036619.htm
- MiniMax official transparency page for the open-weights commitment and safety-review wording:
  - https://www.minimaxi.com/
  - https://agent.minimaxi.com/
- MiniMax's M4 showcase is the source for the code-generated films and the interactive Apollo build. It labels the cards `MiniMax M4` and shows the outputs as `video` or `site`.
  - https://agent.minimaxi.com/ (captured 2026-12-04)

## Media assets

| File | Source | Notes |
|---|---|---|
| `assets/m4-gargantua.mp4` | agent.minimaxi.com M4 card `Endurance Skims Gargantua` (captured 2026-12-04) | Official M4 card `Endurance Skims Gargantua`; 25.0s, 1920x810. Hook uses the official picture bed with no source audio. |
| `assets/m4-vase.mp4` | agent.minimaxi.com M4 card `The Trojan Horse on a Vase` (captured 2026-12-04) | Official M4 card `The Trojan Horse on a Vase`; 20.0s, 1440x810. Used in the derived montage. |
| `assets/m4-code-to-everything.mp4` | Derived from the two official M4 films above | 6.1s, 1080x1350; crossfade montage built for this pack. No added text. |
| `assets/m4-apollo-crop.jpg` | agent.minimaxi.com M4 card `Apollo Lunar Rover` poster (captured 2026-12-04) | Official M4 card `Apollo Lunar Rover` poster. The poster's Chinese control panel and labels were removed with an image edit for the English cut; the rover and terrain remain from the official frame. |
| `assets/m4-chip.jpg` | Generated with `image_gen`, 2026-12-04 | Illustration only; no product logo and no claim that this is the exact 950DT or M890 package. |

## Caveats

- The weights were not downloadable at capture time. The video says "weights are not out yet" and MiniMax's safety-review commitment is in the source notes, not presented as an already-open release.
- The chip statement is MiniMax's own launch claim, relayed by IT Home. It is not independent benchmarking.
- The Apollo build is a curated official showcase, not an independent reproduction.
- The official showcase cards carry Chinese UI on some interactive pages. This pack only uses the cinematic M4 films and an edited Apollo frame with the Chinese UI removed; no Chinese chart, UI or slide is shipped in the English video.
