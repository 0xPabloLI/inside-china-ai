# SenseNova Realita source materials

更新时间：2026-12-14  
内容包：`scripts/short-video/content/sensenova-realita/`

## 官方来源

- 官方新闻：`https://www.sensetime.com/cn/news/sensenova-realita-open-source-api-20261211-1238`（2026-12-11）
- 官方项目页：`https://www.sensenova.cn/realita`
- GitHub：`https://github.com/OpenSenseNova/SenseNova-Realita`
- 机器之心：`https://www.jiqizhixin.com/articles/2026-12-11-15`
- Pandaily：`https://pandaily.com/sensetime-sensenova-realita-real-time-interactive-digital-human`
- ComfyUI Wiki：`https://comfyui-wiki.com/ja/news/2026-12-10-sensenova-realita`

## 已下载素材

`assets/` 已被 `.gitignore` 忽略。以下文件来自 GitHub README 的官方 demo 链接，下载于 2026-12-14。原始签名 URL 有时效，仓库内只保留转码后的本地文件。

| 文件                | 规格                          | 用途                                                                     |
| ------------------- | ----------------------------- | ------------------------------------------------------------------------ |
| `skiing-hook.mp4`   | 1280×720, 6.0s, 24fps, 无音轨 | hook：官方 RefA2VA 滑雪自拍 demo，人物对镜头说话，运动最强              |
| `speaker.mp4`       | 1280×720, 8.0s, 24fps, 无音轨 | context：官方 RefA2VA 绿裙女性说话 demo，证明嘴形和表情同步             |
| `prompt-switch.mp4` | 1280×720, 8.0s, 24fps, 无音轨 | mechanism：官方 PromptSwitch demo，连续切换动作提示；中文标签已裁出画面 |
| `long-horizon.png`  | 1800×820                      | proof：官方 24 小时一致性四格对比，0h / 8h / 16h / 24h 完整展示         |
| `cartoon.mp4`       | 1280×720, 8.0s, 24fps, 无音轨 | range：官方 RefA2VA 吉卜力风角色 demo，证明非真人也能驱动               |

原始下载文件：

- `v1.mp4`：PromptSwitch，22.17s，768×1528，24fps，顶部中文动作标签与英文描述；
- `v2.mp4`：LongHorizon，24.0s，1800×820，24fps，0h/8h/16h/24h 四格；
- `v3.mp4`：RefA2VA skiing，60.42s，768×1344，24fps，无字；
- `v4.mp4`：RefA2VA illustrated，14.375s，768×1344，24fps，无字；
- `v5.mp4`：RefA2VA Polish speech，60.42s，768×1344，24fps，无字；
- `v6.mp4`：Ref2VA flower girl，21.458s，1344×768，24fps，横向，无字。

## 转码与裁切

竖屏原片按 16:9 取景，输出 1280×720，保证媒体带短边 720；只做几何裁切和缩放，不生成或改写官方画面：

```bash
ffmpeg -ss 1 -i v3.mp4 -t 6 -vf "crop=768:432:0:160,scale=1280:720" -an \
  -c:v libx264 -pix_fmt yuv420p -crf 18 -preset medium skiing-hook.mp4

ffmpeg -ss 2 -i v5.mp4 -t 8 -vf "crop=768:432:0:180,scale=1280:720" -an \
  -c:v libx264 -pix_fmt yuv420p -crf 18 -preset medium speaker.mp4

ffmpeg -ss 1 -i v1.mp4 -t 8 -vf "crop=768:432:0:180,scale=1280:720" -an \
  -c:v libx264 -pix_fmt yuv420p -crf 18 -preset medium prompt-switch.mp4

ffmpeg -ss 1 -i v4.mp4 -t 8 -vf "crop=768:432:0:180,scale=1280:720" -an \
  -c:v libx264 -pix_fmt yuv420p -crf 18 -preset medium cartoon.mp4

ffmpeg -ss 0.2 -i v2.mp4 -frames:v 1 long-horizon.png
```

`prompt-switch.mp4` 的裁切窗口从 y=180 开始，避开了原片顶部的“双手捂嘴”“双臂抱肩”等中文动作标签和底部时间码；成片里只保留人物动作，没有中文烧字。`long-horizon.png` 是官方四格对比的整图，没有二次拼贴或切块。

## 事实底座

- 官方新闻 2026-12-11：SenseNova Realita 用一张参考图加文本或音频，按 17 帧块流式生成音画同步数字人；动作提示最快每 0.71 秒切换一次。
- 官方项目页：8×RTX 5090 在 768p 达到 25.34fps，首帧延迟 1.43s；4×RTX 5090 在 544p 达到 27.77–29.94fps；同一角色可连续生成最长 24 小时。
- 官方项目页列出三种模式：Ref2VA（文本生成音视频）、RefA2V（音频驱动视频）、RefA2VA（文本加参考音色）。
- GitHub README：代码 Apache 2.0，权重单独分发；单张 RTX 5090 32GB 可用 FP8 跑 RefA2V/RefA2VA，但单卡可跑不等于单卡 24fps。
- 机器之心 2026-12-11：官方 22 秒演示里 31 个动作提示，平均 0.71 秒一次；真人、3D 卡通机器人、红色小熊猫都能从静态图说话；动作提示可把桌上红杯变蓝。
- Pandaily / QbitAI 2026-12-11：API 分 Lite 544×960 和 Pro 768×1344，价格 59/99 元每小时；这是二手报道，官方项目页没有列价格，视频里不把价格写成官方确认。

## 边界

- 这是模型/代码发布，不是消费级产品上线；视频里写“demo, not a plug-and-play anchor”。
- 24 小时、25fps、1.43s 首帧延迟都是官方特定条件；视频里不写成“所有部署都能 24 小时”或“单卡 25fps”。
- 代码 Apache 2.0，权重单独分发；不把“开源”写成“权重也 Apache 2.0”。
- API 价格只在 source doc 里标注为二手报道，成片不口播价格。
- 官方竖屏 demo 被重新取景为 16:9；这是版式适配，不改变动作、人物或官方演示内容。原片中的中文标签通过裁切移出画面，符合 issue #1854 的方向；当前 gate 仍未实现 `subtitle` 分类。

## 竖屏缺口

没有单独的 `vertical-gap.json`。官方竖屏 demo 已按 16:9 取景进入 1080×608 媒体带；`long-horizon.png` 是 1800×820 的官方四格整图，contain 后宽度 1080，短边 492，仍能读出 0h/8h/16h/24h 标签。没有把四格拆开或重排。
