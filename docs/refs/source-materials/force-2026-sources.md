# ByteDance FORCE 2026 source materials

更新时间：2026-12-17  
内容包：`scripts/short-video/content/force-2026/`

## 官方来源

- 官方直播/回放页：`https://www.volcengine.com/live/event/force-2612`（2026-12-16 大会，回放 6 条：探展/发布主论坛 × 中文原声/AI 英文/人工英文）
- 官方模型发布公告：`https://docs.volcengine.com/docs/ark/model-release-announcement?lang=zh`
- 分论坛页：`https://docs.volcengine.com/docs/force/sub-forums?lang=zh`
- 上届回放：`https://www.volcengine.com/live/event/force-2606`
- IT之家：`https://www.ithome.com/1/042/950.htm`（2026-12-16 16:50）
- 极客公园：`https://mp.weixin.qq.com/s?__biz=MTMwNDMwODQ0MQ==&mid=2653119227&idx=1&sn=519a86b31c07d03483d1f72b3bc4e4a2`
- bilibili 快讯：`https://www.bilibili.com/video/BV1qrm1zZEgb/`
- bilibili 测评：`https://www.bilibili.com/video/BV1wFmyBiE1B/`
- AIbase：`https://www.aibase.com/news/32934`
- ZOL：`https://news.zol.com.cn/1284/12849106.html`

## 回放抓取方式

用本机 9229 CDP（`~/chrome-tiktok-profile`）+ `playwright-core` 打开官方回放页，点击回放合集里的「发布主论坛 原声回放」卡片，监听 `.m3u8` 响应拿到带时效签名的 HLS 流（`v3-livesaas.zebracdn.com/.../hls-v03a49g10000dch56hvog65vkjbqat90/.../main.m3u8`，1551 个 5s 分段，总时长 7752.17s，1920×1080，约 1098 kbps）。页面默认播放的是「何同学探展 原声回放」（3697s，1280×720）。签名 URL 有时效，仓库内只保留本地转码片段。

## 已下载素材

`assets/` 已被 `.gitignore` 忽略。以下文件均由官方主论坛回放按时间点截取，转码于 2026-12-17，均为 1920×1080 / 30fps / 无音轨。

| 文件                    | 时长  | 回放时间点        | 用途                                                                 |
| ----------------------- | ----- | ----------------- | -------------------------------------------------------------------- |
| `hook-seedworld.mp4`    | 12.0s | 5278–5290s        | hook：Seed-World 1.0 Preview 画廊→画中世界演示                       |
| `tan-dai.mp4`           | 14.0s | 5416–5430s        | scene 2：火山引擎总裁谭待台上演讲（中景）                             |
| `seedance-kungfu.mp4`   | 12.0s | 7062–7074s        | scene 3：Seedance 2.6 片单里的李连杰功夫短片                         |
| `seedworld-demos.mp4`   | 22.0s | 5289–5311s        | scene 4：Seed-World 1.0 Preview 多场景快剪（马/猫/鹈鹕/街景等）       |
| `stage-opening.jpg`     | 静图  | 300s              | 主舞台开场全景                                                       |
| `liang-rubo.jpg`        | 静图  | 780s              | 梁汝波演讲画面                                                       |
| `seed3d-slide.jpg`      | 静图  | 5100s             | Seed3D 3.0 发布 slide                                                |
| `seedance26-slide.jpg`  | 静图  | 7220s             | Seedance 2.6 正式发布 slide                                          |
| `seedance3-teaser.jpg`  | 静图  | 7618s             | Seedance 3.0 COMING SOON 预告卡（英文）                              |
| `force-finale.jpg`      | 静图  | 7680s             | 主舞台收尾全景                                                       |

截取命令（示意）：

```bash
ffmpeg -ss 5278 -t 12 -i "<main.m3u8>" -c:v libx264 -crf 18 -pix_fmt yuv420p -an hook-seedworld.mp4
ffmpeg -ss 5416 -t 14 -i "<main.m3u8>" -c:v libx264 -crf 18 -pix_fmt yuv420p -an tan-dai.mp4
ffmpeg -ss 7062 -t 12 -i "<main.m3u8>" -c:v libx264 -crf 18 -pix_fmt yuv420p -an seedance-kungfu.mp4
ffmpeg -ss 5289 -t 22 -i "<main.m3u8>" -c:v libx264 -crf 18 -pix_fmt yuv420p -an seedworld-demos.mp4
ffmpeg -ss 300 -i "<main.m3u8>" -frames:v 1 stage-opening.jpg
```

## 屏显语言说明

四段视频左上角均带官方「火山引擎 | FORCE」小水印；`seedworld-demos.mp4` 与 `hook-seedworld.mp4` 右侧/底部带演示 UI 小面板（中文）。scene-data 统一声明 `onScreenLanguage: "zh"` + `textKind: "product"`，属产品演示画面（preflight WARN，不阻断）；关键数字与主张全部由英文字幕/图表承担。中文 stage slide 静图仅作为素材留档，不进入成片画面。

## 事实底座

- 官方公告（2026-12-15/16）：`doubao-seed-2-2-turbo-261215`（Seed 系列新一代，通用 Agent/办公/多模态理解升级，新增音频输入，游戏开发/3D 建模等能力提升）、`coze-2-2-turbo-261215`（Coze 系列首款，Coding + Agent，Token 效率增强）、`doubao-seed-world-1-0-preview-261215`（实时交互世界模型，邀测；键鼠/自然语言/拖拽轨迹控制）、`doubao-seed-evolving` 更新。
- IT之家 2026-12-16：Seedance 2.6 系列含旗舰版 + Flash 版，相比 2.5 在基础表现/创意/参考/编辑/延长上升级；与李连杰合作功夫短片《寻找李连杰》；Seed3D 3.0 发布（纹理最高 8K）；Seed-World 1.0 Preview 单图理解空间、重力/流体/折射/碰撞；截至 12 月豆包大模型日均 Token >400 万亿（同比 +6 倍）；截至 11 月底字节大模型业务 ARR 突破 500 亿元；2026 H1 火山引擎 45.1% 营收份额居中国 MaaS 第一；年度累计 Token 超 1 万亿企业从 2025 年 100+ 增至 2026 年 500+；豆包工作上线不到 4 个月 DAU 破 1200 万。
- 12-17 选题报告（FORCE 条目）：梁汝波在主论坛称 Seedance 不需 HBM，用五年前搜索推荐淘汰芯片重集成，单芯片成本约 30 美元，视频生成占公司推理 Token 仅 1.4%。
- 主论坛回放画面核对（2026-12-17）：5278–5290s Seed-World 画廊→画中世界；5289–5311s Seed-World 多场景快剪；5416–5430s 谭待演讲；7062–7074s Seedance 2.6 李连杰功夫短片；7610–7640s「Seedance 3.0 COMING SOON」预告卡。

## 口径限制

ARPU/ARR/Tokens、万亿 Token 客户数、1.4% 推理占比均为字节/火山引擎在 FORCE 上自公布口径，未经独立审计。Seed-World 1.0 为邀测预览，非公开可购产品；Seed 2.2 Turbo、Coze 2.2 Turbo、Seedance 2.6 为模型发布，非消费品上架。