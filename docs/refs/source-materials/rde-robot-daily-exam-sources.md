# Robot Daily Exam (RDE) sources

- Official site: https://www.robot-daily-exam.com (English view `?lang=en`, captured 2026-12-20)
- GitHub: https://github.com/tapeo-ai/robot-daily-exam
- arXiv: https://arxiv.org/abs/2612.15352
- Quantum Bit report: https://www.qbitai.com/2026/12/517841.html (2026-12-18/19; snapshot before the Dec 19 leaderboard update)
- Organizers named in the Quantum Bit report: Alibaba Token Foundry, Tencent, University of Chinese Academy of Sciences.

## Live facts captured 2026-12-20 (official site, results as of 2026-12-19)

- Six scenes: home, office, library, hospital, restaurant, supermarket.
- Ten consecutive days per scene, ten subtasks per day, no reset.
- Five embodiments: Galaxea R1 Pro, Dexmate Vega-1, Unitree G1, Mobile ALOHA, Franka Mobile.
- Twenty model-harness entries on the motors leaderboard.
- Top scores: GPT-6.3 Astra / Codex 65.4; GPT-6.2 Astra / Codex 31.7; GPT-6.2 Sol / Codex 31.5; Kimi K3.1 Pro / Codex 6.6; Gemini 4 Neon / Codex 4.4; DeepSeek V4.1 Flash / DeepSeek Harness 3.9; Qwen4 Max / Codex 3.6.
- Agents write their own perception, navigation and manipulation code; only code and notes persist across days; tasks are graded on the final state of the scene.

## Assets

- `assets/r1pro.mp4`, `vega1.mp4`, `mobile_aloha.mp4`, `g1.mp4`, `franka_mobile.mp4`: official demo clips from `https://www.robot-daily-exam.com/media/robots/<name>.mp4`, 480x600, 4.5s, no audio track.
- `assets/r1pro-hd.mp4`, `vega1-hd.mp4`, `mobile_aloha-hd.mp4`: deterministic 2x Lanczos resamples to 960x1200 for the render band; originals kept untouched.
- `assets/official-overview.png`, `official-leaderboard.png`, `official-robot.png`, `official-scenes.png`, `official-top.png`: English UI captures of the official site on 2026-12-20.
- Vertical gap: official clips are 4:5 rather than 9:16; contained bands accepted under the standing 2026-12-20 unattended-production authorization (`vertical-gap.json`).
