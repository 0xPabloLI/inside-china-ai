# Unitree RobotSkills source materials

更新时间：2026-12-17  
内容包：`scripts/short-video/content/unitree-robotskills/`

## 官方来源

- 官方仓库：`https://github.com/unitreerobotics/unitree_robotskills`（Apache-2.0，default 分支 `main`，README 抓取于 2026-12-17，本地副本 `/tmp/rs-readme.md`）
- 官方项目页（README 内 "Project Page" 徽章链接）：`https://hengguo-boop.github.io/unitree_robotskills.github.io/`（HTML 副本 `/tmp/rs-page.html`、`/tmp/rs-data.js`）
- README 内完整演示 YouTube：`https://www.youtube.com/watch?v=-fgTYV2K5ZQ`（本机网络不可达，未下载）

## 事实口径（README，2026-12-17）

- 一句话："Unitree RobotSkills is Unitree's official open-source skill library for its robots."
- 一个 skill = `SKILL.md` + code tools；接到 agent（DeepSeek-Harness、Claude Code、Codex 等）即运行；"with no data collection and no model training"。
- README 徽章与 Highlights：**13 skills across 10 kinds of task**；支持 R1-D / R1-7a / G1-D；模型家族 DeepSeek、Qwen、Claude、GPT。
- 分机器人（README skills 表逐行数）：R1-D 专属 6（r1d-draw、r1d-chess、r1d-sandwich、r1d-tidy-bedroom、r1d-microwave-bread、r1d-fold-clothes），G1-D 专属 4（g1d-draw、g1d-chess、g1d-gomoku、g1d-fold-cloth），R1-7a 2（r17a-marker-sort、r17a-bathroom-tidy），共用导航 1（g1d-r1d-navigation，R1-D / G1-D）。
- 限定原文："Demos are sped up, and part of the waiting time for model reasoning and network requests has been trimmed."；"End-to-end hardware validation of the combined bedroom routine is pending."
- 安全：运行需人在旁，手边有硬件急停或断电方式。
- 注：12-12 提交 `8385ad7a` 曾把 R1-D 折衣服算入后计 18 项；12-14 `981ca83e` 合并 R1-D 六项家务为 r1d-tidy-bedroom 后 README 现为 13 项 / 10 类任务。12-14 选题报告里的「18 项技能 / 15 类任务」是旧口径，成片按 13/10 写。

## 官方演示视频（项目页 assets，17 条 mp4，全部 16:9 1920×1080）

GitHub API raw 下载（`https://api.github.com/repos/hengguo-boop/unitree_robotskills.github.io/contents/assets/<file>?ref=main` + `Accept: application/vnd.github.raw`）到 `/tmp/rs2/`：

| 文件 | 时长 | 分辨率 | 音轨 | 备注 |
| --- | --- | --- | --- | --- |
| `demo_draw_r1d.mp4` | 60.0s | 1920×1080 | 无 | R1-D 绘画（Claude Fable 5.2）：三视角，左下为实体画板，右上基准画；右下角有极小 `x55` 倍速标记 |
| `demo_chess_r1d.mp4` | 40.0s | 1920×1080 | aac | R1-D 中国象棋（Claude Fable 5.2）：三视角 + 底部 agent 终端文字带（含中文）；留档 `/tmp/rs2/demo_chess_r1d.mp4` |
| `demo_gomuku_r1d.mp4` | 90.3s | 1920×1080 | — | R1-D 五子棋 |
| `demo_sandwich_r1d.mp4` | 19.5s | 1920×1080 | 无 | R1-D 做三明治（Claude Fable 5.2）：三视角 + 底部英文终端带 + 右下 `68x · pauses cut` 胶囊 |
| `demo_microwave_bread.mp4` | 30.0s | 1920×1080 | — | R1-D 微波炉热面包 |
| `demo_navigation.mp4` | — | 1920×1080 | — | R1-D 导航 |
| `demo_marker_sort.mp4` | 27.1s | 1920×1080 | — | R1-7a 整理马克笔 |
| `demo_fold_cloth_g1d.mp4` | 9.6s | 1920×1080 | — | G1-D 折衣服：四视角 + 底部 `plan: est …` 带 + `30x · pauses cut` |
| `demo_draw.mp4` / `demo_gomoku.mp4` / `demo_chess.mp4` | — | 1920×1080 | — | G1-D 系列 |
| `launch.mp4` | 177.2s | 1920×1080 | aac | 中文发布片（B 站风格，画面内中文字幕），未采用 |
| 其余（open_curtain / bottle_bin / laundry / shoes / pillow / quilt / bathroom_tidy / fold_cloth_r1d / tidy_bedroom） | — | — | — | 项目页列表中的其他演示，未下载 |

裁剪入包：

| 文件 | 时长 | 分辨率 | 原始与裁切 | 用途 |
| --- | --- | --- | --- | --- |
| `assets/hook-painting.mp4` | 12.0s | 1920×1080 | `demo_draw_r1d.mp4` 18–30s，无音轨 | scene 1 hook：机器人拿画笔给雪山刷黄颜料 |
| `assets/chess-move.mp4` | 12.0s | 1920×760 | `demo_chess_r1d.mp4` 2–14s，`crop=1920:760:0:0` 去掉底部终端带，`-an` | scene 3：读盘、选步、双臂落子 |
| `assets/sandwich-make.mp4` | 12.0s | 1920×876 | `demo_sandwich_r1d.mp4` 2–14s，`crop=1920:876:0:0` 去掉底部终端带，`-an` | scene 5：烤面包、夹生菜、装盘 |

## 静图素材

| 文件 | 尺寸 | 来源 |
| --- | --- | --- |
| `still-painting.jpg` | 1920×1080 | `demo_draw_r1d.mp4` t=24s 抽帧 |
| `still-chess.jpg` | 1920×760 | `demo_chess_r1d.mp4` t=8s 抽帧（已裁终端带） |
| `still-sandwich.jpg` | 1920×876 | `demo_sandwich_r1d.mp4` t=10s 抽帧（已裁终端带） |
| `still-architecture.png` | 2400×1772 | 官方仓库 `assets/architecture.png`（英文架构图，可读，仅作资产清单静图，不进成片） |