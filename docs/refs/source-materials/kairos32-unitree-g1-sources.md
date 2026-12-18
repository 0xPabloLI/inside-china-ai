# Kairos 3.2 / Unitree G1 source materials

更新时间：2026-12-13  
内容包：`scripts/short-video/content/kairos32-unitree-g1/`

## 官方来源

- 项目页：`https://kairos-agi.github.io/kairos32_website/`
- GitHub：`https://github.com/kairos-agi/kairos32`
- 技术报告：`https://arxiv.org/abs/2612.00978`
- Hugging Face：`https://huggingface.co/collections/ACERobotics/kairos32`
- 发布稿（上海公司确认）：`https://www.media-outreach.com/news/china/2026/12/09/507327/ace-robotics-open-sources-kairos-3-2-a-world-action-model-that-learns-zero-shot-and-in-context-robot-skills-from-egocentric-human-data/`

## 已下载素材

`assets/` 已被 `.gitignore` 忽略，以下为本地素材清单。全部来自官方项目页 `static/videos/` 与 `static/posters/`，下载于 2026-12-13。

| 文件 | 规格 | 用途 |
| --- | --- | --- |
| `icl-coffee-pouring-01.mp4` | 1280×720, 12.0s | hook：G1 倒咖啡，带 human-demo 小窗 |
| `table-organization-01.mp4` | 960×540, 33.4s | 场景 2：桌面整理 |
| `garment-transfer-01.mp4` | 960×540, 25.3s | 场景 5：全身衣物转移 |
| `dish-stacking-01.mp4` | 960×540, 16.3s | 备选 |
| `bottle-uprighting-01.mp4` | 960×540, 14.6s | 备选 |
| `icl-context-coffee-a.mp4` | 960×540, 14.9s | 场景 4：one-human-demo 倒咖啡 |
| 5 张 poster | 854×480 | 备用静帧 |

## 竖屏缺口

官方页和 README 只发布 16:9 MP4 与 16:9 poster，没有原生竖屏素材。`vertical-gap.json` 记录为 `accepted-gap`，成片用 full-width contain，不裁掉机器人动作。

## 事实边界

- Kairos 3.2 是 ACE Robotics（大晓机器人，上海）发布的模型；Unitree G1 + O6 只是官方测试平台，不是宇树发布。
- 20 万小时 egocentric pretraining；2.29B instruction-tree annotations；286M nodes / 48.7M demonstrations。
- G1 few-shot 46.4%→75.0%（50K→200K h）；coffee pouring 0%→70%（one human video）；apple sweeping 10%→42%。
- 162 ms/control cycle on Jetson AGX Thor；成功率为项目自评，不是独立 benchmark。
