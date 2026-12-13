# Qwen-SVG source materials

更新时间：2026-12-13  
内容包：`scripts/short-video/content/qwen-svg/`

## 官方来源

- 官方博客：`https://qwen.ai/blog?id=qwen-svg`
- GitHub：`https://github.com/QwenLM/Qwen-SVG`
- 技术报告：`https://arxiv.org/abs/2612.15631`
- 技术报告 PDF：`https://github.com/QwenLM/Qwen-SVG/blob/main/Qwen-SVG-tech-report.pdf`

## 已下载素材

`assets/` 已被 `.gitignore` 忽略。以下文件均来自 Qwen 官方博客或 GitHub README，下载于 2026-12-13。

| 文件                                    | 规格                          | 用途                                                                                     |
| --------------------------------------- | ----------------------------- | ---------------------------------------------------------------------------------------- |
| `01doreamen.mp4`                        | 1920×1080, 4.4s, 30fps, AAC   | hook：官方“哆啦A梦喝茶”场景，画面、动作、字幕、声音在同一 SVG 内；画面底部有中文台词字幕 |
| `03butterfly.mp4`                       | 1316×720, 5.0s, 30fps         | CodeVideo：蝴蝶翅膀、身体和位移的 keyframe 动画                                          |
| `codeaudio-reconstruction.mp4`          | 1080×380, 7.0s, 30fps, 无音轨 | CodeAudio：官方 GIF 转 MP4，画面直接标注 “107 rows → 73168 samples”；基础转换后的源文件  |
| `codeaudio-reconstruction-upscaled.mp4` | 2046×720, 7.0s, 30fps, 无音轨 | 场景 5 卡片的实际输入：基础文件经 Step 1.5b 自动上采样到 720 短边                        |
| `hope-and-spring-dawn.mp4`              | 1440×406, 6.0s, 30fps, 无音轨 | CodeLanguage：英文排版与中文书法共用 SVG 代码；基础转换后的源文件                        |
| `hope-and-spring-dawn-upscaled.mp4`     | 2554×720, 6.0s, 30fps, 无音轨 | 场景 4 卡片的实际输入：基础文件经 Step 1.5b 自动上采样到 720 短边                        |
| `keyframe-corridor.png`                 | 1600×900                      | 场景 2：可读的 keyframe 走廊示意图，含代码、时间轴和蝴蝶帧                               |
| `hope-card.mp4`                         | 1080×650, 6.0s, 30fps, 无音轨 | 场景 4：从官方 CodeLanguage 片段固定裁切代码 + 书法双栏，放大文字                        |
| `codeaudio-pan8.mp4`                    | 1080×650, 8.0s, 30fps, 无音轨 | 场景 5：从官方 CodeAudio 片段做代码→波形横移，放大 107 行与采样点                        |
| `tea-scene.png`                         | 1600×613                      | 备用：官方代码 + 三栏总览；代码面板缩到 1080 宽后字太小，未进成片                        |
| `02lilac.png`                           | 1024×683                      | 备选：CodeImage 渲染图                                                                   |
| `04spring.png`                          | 1744×1816                     | 备选：书法 stroke paths                                                                  |

GIF 原文件保留在 `assets/`，转 MP4 仅用于 Remotion 播放。基础转换为 `ffmpeg -i <gif> -t <sec> -vf "fps=30,scale=1080:-2:flags=lanczos" -c:v libx264 -crf 18 -pix_fmt yuv420p -an`。

基础转换把宽条 GIF 变成 1080 宽 MP4；随后 Step 1.5b 把短边 406/380 自动上采样到 720（视频默认 Real-ESRGAN），得到 2554×720 和 2046×720 两个中间文件。上采样只影响清晰度，不改变构图。

为了让 9:16 画面里的代码和波形可读，场景 4/5 从这两个 720p 中间文件做固定裁切或横移：

- `hope-card.mp4`：`ffmpeg -i hope-and-spring-dawn-upscaled.mp4 -vf "crop=1080:650:x=700:y=35" -c:v libx264 -crf 18 -pix_fmt yuv420p -an hope-card.mp4`，保留代码与书法双栏；
- `codeaudio-pan8.mp4`：`ffmpeg -i codeaudio-reconstruction-upscaled.mp4 -vf "setpts=8/7*PTS,crop=1080:650:x='(in_w-1080)*t/8':y=35" -c:v libx264 -crf 18 -pix_fmt yuv420p -an codeaudio-pan8.mp4`，7 秒源放慢到 8 秒，并从代码缓慢移到波形；
- 两个卡片都只做几何裁切/平移，没有生成或改写官方画面。

## 事实底座

- Qwen 官方博客发布于 2026-12-10。Qwen-SVG 用纯代码统一表示视觉、语言和音频：CodeImage、CodeVideo、CodeLanguage、CodeAudio。
- 官方“哆啦A梦喝茶”场景 4.4 秒：画面、动作、字幕、声音四个模态在同一个 SVG 文件里；浏览器渲染画面，JavaScript 解码音频。
- 官方博客写明：107 行代码重建 73,168 个音频采样点。
- 技术报告摘要写明：在 9 个任务上展示统一的代码生成公式；arXiv 页面标注 Qwen-Image Team，arXiv:2612.15631v1，2026-12-09。
- 官方结论同时说明：SVG 的表达能力还不足以捕捉真实世界的全部复杂度，这是初步探索，不是已落地的产品能力。

## 边界

- 这是研究 demo，不是面向消费者的产品发布；视频里不写“已上线”或“开放权重”。
- 9 个任务是论文/项目页的演示任务，不是独立第三方 benchmark；不写成“全面超越”或“通用模型”。
- “哆啦A梦”和“蜡笔小新”示例来自官方研究页，角色版权仍归原权利人；这里只作为新闻报道中的官方 demo 证据，不主张再授权。
- 官方只发布 16:9 或更宽的代码/对比画面，没有原生竖屏素材。场景 1-3 和 CTA 用 full-width contain，保留代码和并排对比，不裁切；场景 4-5 用从官方 720p 上采样片段裁出的 1080×650 证据卡，只裁代码/波形面板，不改变内容。

## 竖屏缺口

见 `scripts/short-video/content/qwen-svg/vertical-gap.json`：`status: accepted-gap`，原因是官方素材全部是横屏代码/对比画面。场景 1-3 和 CTA 保持 full-width contain；场景 4-5 只对代码/波形面板做 1080×650 证据卡裁切，不裁掉并列对比。
