# PixVerse V7 — source materials (captured 2026-12-21)

## Official media
- `scripts/short-video/content/pixverse-v7-60s/assets/pixverse-v7-official.mp4`
  - Source page: https://aishiai.com/
  - Resolved asset URL: https://media.pixverseai.cn/asset/media/aishi-website/v74/assets/video/v7-zh-20261215-avc.mp4
  - 1920×1080, 224.5s, **Audio: yes**; only the clean opening segment is used, `audioMode: "source"`.
- `scripts/short-video/content/pixverse-v7-60s/assets/pixverse-home-hero.png`
  - Source: https://pixverse.ai/en (English homepage top 1440×900 capture)
  - English UI; used as `textKind: "ui"`.
- Official-frame stills (derived from the official launch film, 1920×1080):
  `pixverse-1s.jpg`, `pixverse-3s.jpg`, `pixverse-8s.jpg`. The film has Chinese subtitles in later scenes; only clean frames without Chinese subtitles are used.

## Reporting
- 163.com, 2026-12-15: https://www.163.com/dy/article/LE71L8IN0511ABV6.html
  - Artificial Analysis text-to-video 1,209 points, rank 1; image-to-video 1,186 points, tied rank 1.
  - 60-second continuous audio-video generation in beta; native 1080p one-shot generation.
  - PixVerse OmniCore unified omni-modal architecture; sparse attention up to 99%; mixture-of-experts.
  - Generation time: 1080p 30s about 6 minutes; 1080p 60s about 14 minutes.
  - 1080p price 0.9 yuan/second, about 75% lower than peers.
- GeekPark (WeChat), 2026-12-15: “AA 双榜第一，成本降七成：PixVerse V7 摸到了视频工业化门槛”
  https://mp.weixin.qq.com/s?__biz=MTMwNDMwODQ0MQ==&mid=2653119110&idx=1&sn=039a1c8851db48b453d53a46b577bfeb

## Vertical coverage
- Official probes only exposed 16:9 film and desktop homepage; no vertical-aspect official source found. See `vertical-gap.json`.