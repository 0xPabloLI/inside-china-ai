# ViiTor-Resona — source materials (captured 2026-12-22)

## Official launch page
- https://www.ilivedata.com/news/88
  - Title: "ViiTor-Resona 正式发布：从语音生成走向音视频联合理解与多轨声音生成"
  - Publisher: 云上曲率 (LiveData)
  - Date: 2026-12-03
  - Claims: videos up to 30 minutes; generates dialogue, background music, and ambient effects with joint audio-video understanding; output split into speaker / music / SFX tracks; local line editing preserves speaker timbre, emotion, and background; demos cover multilingual dubbing, line rewrite, Mandarin-to-Sichuan accent, American-to-London accent, BGM swap, and sync repair.

## Official media (ilivedata.com/news/88, viitor-browser-upload-cos.livedata.top)
- `scripts/short-video/content/viitor-resona/assets/resona-dub-en.mp4`
  - Source: official "多语种配音-效果展示" demo (62.5s, 1920×1080, **Audio: yes**).
  - Processing: original yellow Chinese corner label covered with an English "AI DUBBING" label; audio copied.
- `scripts/short-video/content/viitor-resona/assets/resona-bgm-en.mp4`
  - Source: official "换背景音-修改后" demo (30.2s, 1920×1080, **Audio: yes**).
  - Processing: original yellow Chinese corner label covered with an English "BGM SWAP" label; audio copied.
- Original Chinese-labelled downloads kept for reference: `resona-dub.mp4`, `resona-line-edit.mp4`, `resona-bgm.mp4`, `resona-sync.mp4` (not used in the cut).
- Official-frame stills: `dub-5s.jpg`, `dub-25s.jpg`, `bgm-8s.jpg`, `bgm-18s.jpg`.

## Reporting
- 新智元 (WeChat), 2026-12-21: “业内首次！国产AI读懂30分钟长视频，声音随意改，视频创作彻底变天”
  https://mp.weixin.qq.com/s?__biz=MzI3MTA0MTk1MA==&mid=2652750572&idx=1&sn=faf835b4bf2285546cf55affa7d463ad
  - Reports the full redubbing compute cost is about 1% of a mainstream video generation model's; 30-minute video end-to-end handling; AI short-drama sync repair.

## Vertical coverage
- Official page only exposes 16:9 demo clips; no vertical-aspect source found. See `vertical-gap.json`.