# Kimi K3.2 Flash — source materials (captured 2026-12-23)

## Official blog
- https://www.kimi.ai/blog/kimi-k3-2-flash
  - Title: "Meet Kimi K3.2 Flash, Our First Flash Model for Everyday Work"
  - Published: 2026-12-22
  - Context: 1M tokens; native image and video input; available in Kimi Work, Kimi Code, Kimi.ai, and the Kimi app; API access and open weights promised in the coming weeks.
  - Pricing: $0.30 per million input tokens, $1.20 per million output tokens, cached input $0.006 per million tokens.
  - Chip adaptation: Huawei Ascend 950DT and T-Head Zhenwu M890.
  - Benchmark table: compares Kimi K3.2 Flash with DeepSeek V4.1 Flash 1214, MiniMax M4, GPT 6.2 Sol, and Claude Opus 5.5 across 33 tests; SWE-Marathon v1.2 row used in the chart: Kimi 48.3, DeepSeek 46.7, MiniMax 44.0, GPT 6.2 Sol 69.2, Claude Opus 5.5 72.5.

## Official media
- `scripts/short-video/content/kimi-k3-2-flash/assets/kimi-storyboards.mp4`
  - Resolved asset URL: https://statics.kimi.ai/kimi-blogs/kimi-k3-2-flash/20261221/storyboards-and-motion-graphics/hls/fallback-720p.mp4
  - 1280×720, 21.8s, **Audio: yes**; used with `audioMode: "source"`, volume 0.4, duckLevel 0.65.
- `scripts/short-video/content/kimi-k3-2-flash/assets/kimi-crm.mp4`
  - Resolved asset URL: https://statics.kimi.ai/kimi-blogs/kimi-k3-2-flash/20261221/crm-entry-masked/hls/fallback-720p.mp4
  - 1280×720, 45.0s, **Audio: none**; used with `audioMode: "silent-by-design"`.
- `scripts/short-video/content/kimi-k3-2-flash/assets/kimi-blender-city.mp4`
  - Resolved asset URL: https://statics.kimi.ai/kimi-blogs/kimi-k3-2-flash/20261221/blender-city/hls/fallback-720p.mp4
  - 1280×720, 4.9s, **Audio: none**; used with `audioMode: "silent-by-design"`.
- `scripts/short-video/content/kimi-k3-2-flash/assets/kimi-godot.mp4`
  - Resolved asset URL: https://statics.kimi.ai/kimi-blogs/kimi-k3-2-flash/20261221/godot-stages/hls/fallback-720p.mp4
  - 3104×720, 30.0s, **Audio: yes**; kept as reference (not in the cut).
- Official blog cover: https://kimi-img.kimi.ai/pub/slides/kimi-fs/managed-assets/3ef3e780-1564-4652-bc42-698e775fc476.webp
- Official benchmark table: https://kimi-img.kimi.ai/pub/slides/kimi-fs/managed-assets/83d3cb46-f214-4f02-9a2a-1e798fa53f31.webp

## Reporting
- OfficeChai, 2026-12-22: "Moonshot AI Releases Kimi K3.2 Flash, Beats DeepSeek V4.1-Flash-1214 On Most Benchmarks" — 29 of 33 tests, highest on six. https://officechai.com/ai/kimi-k3-2-flash-benchmarks/
- On The Wire, 2026-12-22: launch summary and caveats. https://onthewire.ai/article/moonshot-launches-kimi-k3-2-flash-a-cheaper-1m-context-model-and-says-open-weigh
- Sulat AI & Tech News, 2026-12-22: independent Artificial Analysis score context. https://news.sulat.com/2026/12/22/kimi-k3-2-flash/

## Vertical coverage
- Official blog exposes 16:9 video only; no vertical-aspect source found. See `vertical-gap.json`.