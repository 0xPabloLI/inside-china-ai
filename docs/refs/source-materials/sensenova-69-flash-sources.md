# SenseTime SenseNova 6.9 Flash source materials

更新时间：2026-12-17  
内容包：`scripts/short-video/content/sensenova-69-flash/`

## 官方来源

- 官方发布页：`https://www.sensetime.com/cn/news/sensenova-6-9-flash-launch-20261214-1902`（2026-12-14）
- 官方文档入口（Token Plan）：`https://platform.sensenova.cn/docs`
- 小浣熊桌面端下载：`https://xiaohuanxiong.com/download`
- Seko 视频平台：`https://seko.sensetime.com/`
- 量子位实测：`https://www.qbitai.com/2026/12/517454.html`
- 新浪财经（官方评测六联图转载）：`http://finance.sina.cn/2026-12-15/detail-inkefhin7386284.d.html`

## 官方页视频（11 条 mp4，全部 16:9）

官方页 `<video src>` 依次给出 1 条主发布片（529.9 MB，未下载）与 10 条演示片；演示片已下载到本地 `/tmp/sn69/clip-01..10.mp4`，并按需裁切进 `assets/`（`assets/` 被 `.gitignore` 忽略）。

| 文件 | 时长 | 分辨率 | 原始片 | 用途 |
| --- | --- | --- | --- | --- |
| `louvre-growth.mp4` | 12.0s | 1920×1080 | 001《卢浮宫》：一片空地 → 城墙 → 城堡 → 宫殿（0–12s，原片无音轨） | scene 1 hook：空地长出卢浮宫 |
| `embodied-training.mp4` | 11.0s | 1920×1080 | 003《具身虚拟训练场》：机械臂抓杯 + 多场景蒙太奇（0–11s，原片无音轨） | scene 2：Blender 可编辑三维世界 / 机器人训练场 |
| `pelican-fish.mp4` | 12.0s | 1920×1080 | 004《鹈鹕和小鱼》Code2Video（14–26s，原片有 aac，已静音） | scene 3：代码生成视频 |

其余已下载未采用：002《环廊图书馆》24s、005《一眼万年》124s、006《时空隧道》38.5s、007 音乐 MV《Jingle Bell》60s、008 Seko 三维白模预演 90s、009 城市巡飞业务流程演示 93.7s、010 教学短片《跟着地球去旅行》120s（1280×720）。

## 静图素材

| 文件 | 尺寸 | 来源 |
| --- | --- | --- |
| `still-louvre-castle.jpg` | 1920×1080 | 001《卢浮宫》t=10s 抽帧 |
| `still-louvre-pyramid.jpg` | 1920×1080 | 001《卢浮宫》t=26s 抽帧（玻璃金字塔） |
| `still-library.jpg` | 1920×1080 | 002《环廊图书馆》t=1s 抽帧 |
| `still-embodied.jpg` | 1920×1080 | 003《具身虚拟训练场》t=2s 抽帧 |
| `still-benchmark.png` | 1080×587 | 官方页评测六联图（WorkBuddyBench / DeepSWE 1.1 / AutomationBench v1.0.6 / NL2Repo-Bench / Omniscience / CritPt v2；含中文图例，仅留档不进成片） |
| `still-rsi.png` | 1080×1260 | 官方页 RSI 训练加速信息图（含中文，仅留档不进成片） |

截取命令（示意）：

```bash
ffmpeg -ss 0 -t 12 -i /tmp/sn69/clip-01.mp4 -c:v libx264 -preset fast -crf 18 -pix_fmt yuv420p -an -movflags +faststart louvre-growth.mp4
ffmpeg -ss 0 -t 11 -i /tmp/sn69/clip-03.mp4 -c:v libx264 -preset fast -crf 18 -pix_fmt yuv420p -an -movflags +faststart embodied-training.mp4
ffmpeg -ss 14 -t 12 -i /tmp/sn69/clip-04.mp4 -c:v libx264 -preset fast -crf 18 -pix_fmt yuv420p -an -movflags +faststart pelican-fish.mp4
```

## 屏显语言说明

采用的三段视频均为纯 CG / 动画画面，无任何屏显文字或水印，scene-data 统一声明 `onScreenLanguage: "none"` + `textKind: "none"`；所有数字与主张由英文旁白、图表与卡片承担。

## 事实底座（均出自官方发布页，2026-12-14）

- 发布：日日新 SenseNova 6.9 Flash，「理解生成统一架构」，Flash 级体量。
- 三维：与 Blender 协同构建可编辑三维场景；官方演示《卢浮宫》（一座宫殿的建筑生长史）、《环廊图书馆》（可编辑 Blender 室内设计）、《具身虚拟训练场》（可交互虚拟环境，抓取/搬运/导航）。
- Code2Video：通过代码生成视频，官方演示《鹈鹕和小鱼》《一眼万年》《时空隧道》与音乐 MV《Jingle Bell》。
- 评测：DeepSWE、AutomationBench、WorkbuddyBench「领先于参数规模在 1T 以内的模型，并在部分评测中超过约 3T 参数规模的模型」；在 Flash 级模型中「全面领先」。
- 训练/推理：RSI（递归自我改进）使 Agent 模型端到端训练速度达优化前 10 倍（信息图：+900%；同等算力与时间预算下 +15%）；PD 分离异构混推 + 动态调度使集群整体 Token 吞吐达基准方案 5 倍。
- 国产芯片：摩尔线程 MTT S5000、寒武纪 MLU590、沐曦 C500 已完成专项适配与性能调优；国产芯片已承接日均万亿级 Token 在线推理；约 30% 训练时长来自推理闲置算力；目标 2027 年上半年国产芯片承载至少 80% 推理服务（并将适配华为昇腾等）。
- 定价：每百万 Token 输入 ¥1、输出 ¥4，缓存命中输入 ¥0.1（成片按 Step 0.5 币种归一化折算为 USD：$0.15 / $0.60 / $0.015）。