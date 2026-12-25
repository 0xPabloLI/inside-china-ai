# Mureka V9.6 — source materials (captured 2026-12-23)

## Official pages
- https://platform.mureka.ai
  - English hero: "Introducing Mureka V9.6: A Fresh Sound Every Time — A world-leading music model with fresher sound, better vocals, and precise control."
  - V9.6 Model section hosts two official samples: "Your Weather" (99 BPM psychedelic R&B, chest-to-falsetto male vocal) and "Foi o Chão" (104 BPM Brazilian house/trap/phonk).
  - Official hero art: https://platform.mureka.ai/static/webp/mureka-v96-BLMKkuSF.webp
  - Official sample audio:
    - https://platform.mureka.ai/static/assets/music/v96/your-weather.mp3 (169.2s, mean −14.6 dB)
    - https://platform.mureka.ai/static/assets/music/v96/foi-o-chao.mp3 (149.3s, mean −13.2 dB)
- https://www.mureka.ai / https://www.mureka.cn (product site, no V9.6 launch page yet)

## Official media in the package
- `scripts/short-video/content/mureka-v9-6/assets/mureka-site-demo.mp4`
  - Screen capture (CDP screencast) of the public official platform.mureka.ai V9.6 sample section, scrolling from hero to the sample cards and starting the "Your Weather" player, 1280×720, 8.9s, no native audio.
- `scripts/short-video/content/mureka-v9-6/assets/mureka-site-demo-audio.mp4`
  - Same official screen capture with the official "Your Weather" sample (from 35s) muxed as the audio track; 1280×720, 8.9s, **Audio: yes**; used with `audioMode: "source"`, volume 0.4, duckLevel 0.65.
- Stills: `mureka-hero.jpg` (official key art), `mureka-site-top.jpg`, `mureka-site-samples.jpg` (official English page captures).

## Reporting and leaderboard
- Artificial Analysis Music Arena v1.1 via Securities Times / CNINFO, 2026-12-22: AA-Music-Vocal v1.1 Mureka V9.6 1166±18 No. 1 (2,726 votes), ACE Music v1 1155±16, Suno v6 1148±15; AA-Music-Instrumental v1.1 Suno v6 1145±19 No. 1, Mureka V9.6 1144±21 No. 2.
- Kunlun Tech release via Securities Times, 2026-12-22: improved over V9.5 in 16/17 vocal genres and 15/17 instrumental genres; MusiCoT upgrade; still in internal testing, full rollout later.
- ZNDS, 2026-12-22: platform homepage already lists two V9.6 samples; model in internal testing, pricing not announced.
  https://news.znds.com/article/70283.html
- CS.com.cn, 2026-12-22: launch details and MusiCoT description.
  https://www.cs.com.cn/ssgs/01/2026/12/22/detail_2026122210061117.html
- Securities Times, 2026-12-22: AA numbers and internal-testing status.
  https://www.stcn.com/article/detail/4390890.html

## Vertical coverage
- Official Mureka assets are landscape/16:9; no vertical-aspect source found. See `vertical-gap.json`.