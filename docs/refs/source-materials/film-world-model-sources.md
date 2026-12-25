# Film World Model — source materials (captured 2026-12-22)

## Official project page
- https://filmworldmodel.github.io/
  - Title: "Film World Model: Films as Observations of Executable Worlds"
  - Authors: Jialong Zuo et al., Huazhong University of Science and Technology; Monash University; Shanghai University; Fudan University; Cornell University; University of Science and Technology of China; HappyWan Team, Alibaba Token Hub.
  - Method: dynamic world graph → cinematic compilation into execution-observation schedules → 3D world simulator renders camera-specific proxy observations that guide shot synthesis.
  - SceneWorldBench: 20 continuous multi-shot scenes, 400 diagnostic questions, six dimensions; Film World Model 88.53/100, +12.70 over best baseline (FilmWorld 75.83; Codex 74.40; MovieAgent 73.57).
  - FilmEval-Hard: five narrative-dense novels, 10–16 minute target films; Film World Model 89.32/100, +2.96 over best baseline (FilmWorld 86.36), first on every metric.

## Official media (filmworldmodel.github.io)
- `scripts/short-video/content/film-world-model/assets/necklace-final.mp4`
  - Resolved asset URL: https://intern-data-wlcb.oss-cn-wulanchabu.aliyuncs.com/jlongzuo/filmworldmodel/project_page_videos/necklace-final.mp4
  - 1920×1080, 18.7s, **Audio: yes** (aac); used with `audioMode: "source"`, volume 0.15.
- `scripts/short-video/content/film-world-model/assets/o01-ours.mp4`
  - Resolved asset URL: https://intern-data-wlcb.oss-cn-wulanchabu.aliyuncs.com/jlongzuo/filmworldmodel/project_page_videos/o01-ours.mp4
  - 1920×1080, 63.2s, **Audio: yes** (aac); used with `audioMode: "source"`, volume 0.15.
- `scripts/short-video/content/film-world-model/assets/m03-ours.mp4`
  - Resolved asset URL: https://intern-data-wlcb.oss-cn-wulanchabu.aliyuncs.com/jlongzuo/filmworldmodel/project_page_videos/m03-ours.mp4
  - 1920×1080, 68.5s, **Audio: yes** (aac); used with `audioMode: "source"`, volume 0.15.
- Additional downloaded reference clips (not in the cut): `overview.mp4` (123s), `i05-ours.mp4` (63.2s).
- Official-frame stills: `necklace-3s.jpg`, `necklace-12s.jpg`, `o01-12s.jpg`, `o01-32s.jpg`, `m03-10s.jpg`, `m03-40s.jpg`.

## Reporting
- 新智元 (WeChat), 2026-12-20: “镜头一切，白发父亲又年轻了？华科团队提出 Film World Model，让 AI 先排一遍戏，再拍电影”
  https://mp.weixin.qq.com/s?__biz=MzIwMTE1NjQxMQ==&mid=2247668570&idx=1&sn=b00a80e1c8758dc08671f2a2a9098306

## Vertical coverage
- Official project page only exposes 16:9 demo films; no vertical-aspect source found. See `vertical-gap.json`.