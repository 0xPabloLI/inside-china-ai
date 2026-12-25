# TacBPM (Sharpa Robotics) — source materials (captured 2026-12-22)

## Official sources
- Project page: https://tacbpm.github.io/
  - Title: "TacBPM: A Tactile-conditioned Behavior Prior Model for Dexterous Reorientation"
  - Authors: Jie Yin, Wanli Xing, Zeyuan Zhao, Xuezhou Zhu, Zhijie Deng, Kaifeng Zhang (Sharpa Robotics).
  - Method: multi-scale sphere specialists distilled into a tactile-conditioned latent controller; downstream policies reuse the frozen prior via residual latent actions; evaluated on in-hand reorientation, commanded-axis rotation, and arm-hand Grasp-to-AnyPose.
- Paper: https://arxiv.org/abs/2609.18174
- Sharpa blog: https://www.sharpa.com/blogs/research/tacbpm-a-tactile-conditioned-behavior-prior-for-dexterous-reorientation
  - Shared downstream policy reaches 70.00% success across five object geometries; matched raw-action PPO remains near failure at 1.00% in the multi-object setting.
  - Contact-regime extrapolation: tactile conditioning improves average success from 40.05% to 60.38% over a no-tactile prior.
  - Arm-hand Grasp-to-AnyPose simulation: 96.73% average success vs 49.24% for raw action space.
  - Real deployment on Sharpa W01 22-DoF hand with 20 Hz proprioceptive and tactile feedback; no external object pose tracking.
- Company: Sharpa headquarters in Shanghai, China; manufacturing R&D in Shanghai, global business headquarters in Singapore.

## Official media (tacbpm.github.io/static/videos/tacbfp/)
- `scripts/short-video/content/tacbpm-sharpa/assets/tacbpm-multiface.mp4`
  - URL: https://tacbpm.github.io/static/videos/tacbfp/real/axis/multiface_axis.mp4
  - 1280×720, 48.0s, **Audio: none** (silent-by-design).
- `scripts/short-video/content/tacbpm-sharpa/assets/tacbpm-overview.mp4`
  - URL: https://tacbpm.github.io/static/videos/tacbfp/overview_tacbpm.mp4
  - 1920×1080, 71.7s, **Audio: none** (silent-by-design), English captions.
- `scripts/short-video/content/tacbpm-sharpa/assets/tacbpm-arm-seq1.mp4`
  - URL: https://tacbpm.github.io/static/videos/tacbfp/arm/grasp_repose_real/seq1_h264.mp4
  - 1280×720, 15.9s, **Audio: none** (silent-by-design).
- Additional reference clip: `tacbpm-multisphere.mp4` (1246×720, 60.1s), `tacbpm-arm-50goals.mp4` (1600×912, 92.8s) — not in the cut.
- Official-frame stills: `multiface-2s.jpg`, `multiface-12s.jpg`, `arm-seq1-3s.jpg`, `arm-seq1-8s.jpg`.

## Reporting
- 量子位 (WeChat), 2026-12-20: “给灵巧手装上“触觉”，抓球、转物稳定执行！五种几何形状成功率从1%跨到70%”
  https://mp.weixin.qq.com/s?__biz=MzIzNjc1NzUzMw==&mid=2247971343&idx=3&sn=f81a97325850b3d2705190cef1db7eec

## Vertical coverage
- Official project page only exposes 16:9 / 16:9-class demo clips; no vertical-aspect source found. See `vertical-gap.json`.