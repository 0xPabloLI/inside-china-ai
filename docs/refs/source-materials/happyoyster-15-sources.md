# Alibaba HappyOyster 1.5 source materials

更新时间：2026-12-18  
内容包：`scripts/short-video/content/happyoyster-15/`

## 事实来源

- 量子位 2026-12-15：`https://www.qbitai.com/2026/12/517377.html`
- 官网 Gallery：`https://www.happyoyster.cn/gallery`（英文站 `https://www.happyoyster.com/` 同 bundle）— SPA，静态 HTML 仅 og:image；公开 JS chunk `https://g.alicdn.com/future-life-web/aorizon-world-web/0.0.150/client/assets/chunks/chunk-Dm_ah8IQ.js` 的 `Lt` 对象里列出 5 段官方 demo mp4（直接 HTTP 200，无登录）
- 凤凰科技：`https://tech.ifeng.com/c/8ysVqfsfmZU`
- 新浪财经：`http://finance.sina.cn/tech/2026-12-15/detail-inkefhin7384569.d.html`
- 腾讯新闻：`http://news.qq.com/rain/a/20261216A0AT1800`

## 官方 Gallery 视频（2026-12-18 抓取，640×356，h264 + AAC）

| 官方段落 | 本地文件 | 时长 | 内容 |
|---|---|---|---|
| Real-time Event Instructions | `assets/event-instructions.mp4` | 14.6s | 指令「一匹白马撞碎左侧的玻璃，闯入室内」→ 白马进教堂；hook 用 2-7.7s |
| Scene Switching | `assets/scene-switch.mp4` | 99.0s | 指令「实景切换为海边」→ 夜景湖边切到阳光海滩；scene 3 用 8-13.7s |
| Long-Horizon Visual Stability | `assets/sunken-reef.mp4` | 98.9s | 半沉木船沉船上行走的高处俯拍；scene 4 用开头 6.8s |
| Environmental Realism（空间记忆与物理段） | `assets/porcelain-dawn.mp4` | 52.2s | 清晨逆光白釉瓷鹿；scene 5 用开头 6.3s |
| Photorealism | `assets/jaguar.mp4` | 54.7s | 美洲豹过浅水；scene 2 用 1-7s（画面带 WASD/方向键控制 UI） |

下载源 URL 记在 `scene-data.mjs` 的 `media.source`，页面来源记在 `media.sourceUrl`。视频画面里的中文指令条是产品自身实时输入 UI，`scene-data.mjs` 按 `sourceLang: "zh" / onScreenLanguage: "zh" / textKind: "product"` 声明（中文产品视频 WARN，非 FAIL）。

## 事实口径（量子位 2026-12-15 17:41 原文）

- 阿里 ATH 发布 HappyOyster 1.5（快乐生蚝 1.5），新增实时文本指令：文本→画面约 1s，角色移动/视角控制约 0.5s（与 Genie 4 相当）。
- 3 分钟+ 720p 连续生成、音画同出；支持文本/图像/语音输入；3D 增强型时空记忆；训练时从自身生成帧继续推演抑制闪烁纹理漂移。
- 演示例子：雪地变沙漠、天上掉贝果、水中出现鱼、伸手接钥匙。
- 新用户及每日首登 200 积分；API 近期单次最长 10 分钟；官网 happyoyster.cn；1.0 于 2026-04 由 ATH 发布。
- 官方口径「全球首个主动式实时交互的开放式世界模型」。
