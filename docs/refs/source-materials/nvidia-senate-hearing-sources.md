# Nvidia Senate Hearing: Chips Diverted to China

> Last updated: 2026-12-04

## Why this story

Nvidia CEO Jensen Huang appeared before the Senate Banking, Housing, and Urban Affairs Committee on 2026-12-03 for a public hearing titled "Protecting America's AI Advantage: Oversight of U.S. Export Controls." The news hook is his public statement that he believes computers containing Nvidia chips are being smuggled into China. The video stays on the export-control story, the supply-chain explanation, and Nvidia's stated compliance response. It deliberately leaves out the personal allegations, partisan exchanges, and the president's comments.

## Verified facts used

- Hearing date and venue: 2026-12-03, Senate Banking Committee, Hart Senate Office Building. Hearing title: "Protecting America's AI Advantage: Oversight of U.S. Export Controls." Source: committee hearing page.
- Duration: Huang testified for more than three hours, after a 12-hour closed-door interview with House lawmakers. Source: AP, 2026-12-03.
- Admission: when asked by Chairman Tim Scott, Huang said, "Regretfully, I do believe that computers are being smuggled with our chips in it." Source: Fox Business, 2026-12-03.
- Supply-chain explanation: Nvidia sells high-end processors to computer manufacturers, which assemble servers and sell them to data centers and cloud providers; servers can sit in shipping boxes before installation, creating a window for hardware to go missing. Source: Fox Business, 2026-12-03.
- Compliance posts: Nvidia created a Chief Compliance Officer and a Vice President of Global Intelligence; the board established a National Security and Export Control Oversight Committee. Source: Huang written testimony, 2026-12-03.
- Fleet Intelligence: Nvidia says it developed and deployed the technology to help detect and prevent chip smuggling; Huang said no company alone can stop smuggling. Source: Huang written testimony, 2026-12-03.
- Denial: "It is my belief that NVIDIA has not sold restricted chips to any customer it believed was diverting or would divert chips to China." Source: Huang written testimony, 2026-12-03.
- Investigation status: senators said the committee's investigation would continue; no final finding was announced at the hearing. Source: AP, 2026-12-03.

## Editorial caveats

- "Smuggled" is Huang's stated belief, not a court finding or an independent audit.
- Nvidia denies knowingly selling restricted chips to customers it believed were diverting them.
- The hearing is politically charged. The cut avoids the affair, the suspected-spy allegation, the resignation/reinstatement fight, and partisan attacks because they are not needed for the export-control story.
- The video says "3 HRS" for the public hearing and "12-hour private session" for the House interview. Both are reported, not estimated.

## Visual treatment

The committee page still has no archived video. The usable 1080p feed is CBS News 24/7's live page, which embeds a 12:22 HLS reel. Its first ~230s contain the hearing arrival, swearing-in, and Q&A; the rest is studio coverage and other tech news. The cut uses four distinct real shots, not repeated crops of one setup:

- `assets/cbs-hook-open.mp4` — 1080x608, 6.0s. Two-shot hook montage: Huang walking through the hearing-room press scrum (1.5s), then raising his hand to be sworn in (4.5s). Cropped above the CBS chyron.
- `assets/cbs-banks.mp4` — 1080x608, 6.0s. Sen. Jim Banks questioning Huang while holding a document; Huang listens at the witness table. Scene 2, picture above a flat text plate.
- `assets/cbs-kennedy.mp4` — 1080x516, 6.0s. Sen. John Kennedy questioning Huang; Huang answers. Scene 6, picture above a flat text plate.
- `assets/nvidia-gpu-server.jpg` — Harvs International resource image, Nvidia GPUs inside a data-center server, 1400x788. Supply-chain explainer; full image, no tiling.
- `assets/us-capitol-senate.jpg` — US Capitol Senate wing, Flickr image via Mungfali, 1024x652. Investigation-continues card; full image, no tiling.

All three CBS clips are silent by design; the voiceover carries the audio. `videoFit: 3`. No text is drawn over a face: the hook and body put the picture above a flat text plate or on text-only cards. `meta.eventCoverage` declares the four shots (arrival, swearing-in, Banks Q&A, Kennedy Q&A), so the preflight gate fails if a label repeats or a motion scene is left out.

## Production record

- Content pack: `scripts/short-video/content/nvidia-senate-hearing/`
- Run: `r-20261204T103114-a50fa1`
- Pipeline: F5-TTS-MLX, English voice, 1080x1920, burned karaoke subtitles, no BGM.
- Status: v3 rendered 2026-12-04; 42.0s; CBS 1080p cut with four real shots.
- Superseded: `r-20261204T080134-dec0f7` (still-led explainer) and `r-20261204T093355-4887c8` (v2 CNBC cut), both recalled from the delivery group.

## Delivery

- Feishu group: Inside China AI · 成片交付
- Video message: `om_x100b7e1d332b58a0df1a3b6ee3ac282`
- Caption card: `om_x100b7e1d317d24b0ddea0e686c7bf8f`
- Delivered: 2026-12-04T10:37:47Z
- Recalled old pair: `om_x100b7e130dddbca4b08c591fd2ddc29` (video), `om_x100b7e130deab0a8c466f430cbf89bf` (card) — v1 still-led explainer.
- Pending recall: v2 pair `om_x100b7e1cee1a38b0c13e64737817fb6` (video), `om_x100b7e1cec6eacacb09f6cdaea68952` (card); kept until the user confirms.

## Sources

- US Senate Banking Committee hearing page: https://www.banking.senate.gov/hearings/protecting-americas-ai-advantage-oversight-of-us-export-controls
- Huang written testimony (PDF): https://www.banking.senate.gov/imo/media/doc/huang_testimony_12-3-26.pdf
- AP, "Takeaways from a combative Senate hearing for Nvidia CEO Jensen Huang": https://apnews.com/article/nvidia-huang-senate-hearing-12fa076ae441296b2a8f456869eb0a30
- CBS News live page with the 12:22 hearing feed: https://www.cbsnews.com/detroit/live-updates/jensen-huang-nvidia-testimony-senate-banking-china-ai-chips/
- CBS HLS master: https://prod.vodvideo.cbsnews.com/cbsnews/vr/hls/5016701_hls/master.m3u8
- CNBC, "Sen. Warren to Jensen Huang: Have you been questioned about chip smuggling?": https://www.cnbc.com/video/2026/12/03/sen-warren-to-jensen-huang-have-you-been-questioned-about-chip-smuggling.html
- Fox Business, "Huang believes computers with Nvidia chips are being smuggled into China": https://www.foxbusiness.com/politics/huang-believes-computers-nvidia-chips-being-smuggled-china
- USA Today, "Senators grill Jensen Huang about Nvidia chips in China: 6 takeaways": https://www.usatoday.com/story/news/politics/2026/12/03/jensen-huang-senate-grilling-takeaways/93073167007/
- CGTN, "Nvidia CEO stresses company's full compliance with US policy": https://news.cgtn.com/news/2026-12-04/Nvidia-CEO-stresses-company-s-full-compliance-with-US-policy-1SAQZbSVPFe/p.html
