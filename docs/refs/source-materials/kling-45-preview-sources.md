# Kling 4.5 Preview — source materials (captured 2026-12-21)

## Official media (klingai.com → kling.ai)
- `scripts/short-video/content/kling-45-preview/assets/kling-v45-offroad.mp4`
  - Source: https://klingai.com/ (redirects to https://kling.ai)
  - Resolved asset URL: https://p4-kling.klingai.com/kcdn/cdn-kcdn112452/kling-homepage-aio/hero-v45-intro-zh-offroad.a85aaea4f4b51228.mp4
  - 1920×1080, 10.0s, **Audio: none** (silent-by-design allowed).
- `scripts/short-video/content/kling-45-preview/assets/kling-v45-animated.mp4`
  - Source: https://klingai.com/
  - Resolved asset URL: https://p4-kling.klingai.com/kcdn/cdn-kcdn112452/kling-homepage-aio/hero-v45-animated-performer.9e3c8188db1eb76c.mp4
  - 1920×1080, 5.0s, **Audio: yes**; used with `audioMode: "source"`.
- `scripts/short-video/content/kling-45-preview/assets/kling-v45-stone-giant.mp4`
  - Source: https://klingai.com/
  - Resolved asset URL: https://p4-kling.klingai.com/kcdn/cdn-kcdn112452/kling-homepage-aio/hero-v45-stone-giant.f8117f4dd64e9769.mp4
  - 1920×1080, 7.6s, **Audio: yes**; used with `audioMode: "source"`.
- Official-frame stills (derived from the three official clips above, 1920×1080):
  `kling-offroad-2s.jpg`, `kling-offroad-85s.jpg`, `kling-animated-1s.jpg`, `kling-stone-2s.jpg`.

## Reporting
- GeekPark (WeChat), 2026-12-17: “动画 SOTA、双榜登顶，可灵先交卷了”
  https://mp.weixin.qq.com/s?__biz=MTMwNDMwODQ0MQ==&mid=2653119363&idx=1&sn=74c1ad11173212e678a3a47834cf511a
  - LibTV Arena text-to-video: Kling 4.5 Preview 1,175, Seedance 2.5 1,122.4.
  - 45-second single generation (up from 30s), 16,000-token prompts (up from 8,000).
  - Higgsfield Arena animation: 1,116 points, 72.7% blind-test win rate.
  - Promotional price: 0.11 yuan/second.

## Vertical coverage
- Official probes only exposed 16:9 hero films; no vertical-aspect official source found. See `vertical-gap.json`.