# Xiaomi AI Glasses Pro source materials

更新时间：2026-12-14  
内容包：`scripts/short-video/content/xiaomi-ai-glasses-pro/`

## 官方来源

- 产品页：`https://www.mi.com/prod/xiaomi-ai-glasses-pro`
- 参数页：`https://www.mi.com/prod/xiaomi-ai-glasses-pro/specs`
- 介绍页：`https://www.mi.com/prod/xiaomi-ai-glasses-pro/desc`

产品页为中文页面。视频没有使用中文网页截图；所有画面来自官方产品页内嵌的演示视频。页面上的中文 UI 元素属于产品演示画面，按 `onScreenLanguage: zh` / `textKind: product` 记录；英文标题和英文旁白提供对应的英文表述。

## 已下载素材

`assets/` 已被 `.gitignore` 忽略。以下文件均来自 Xiaomi 官方产品页，下载或截取于 2026-12-14。

官方视频 base：`https://cdn.cnbj1.fds.api.mi-img.com/product-images/new-product-images/xiaomi-ai-glasses-pro_92285/videos/`

| 文件                 | 规格                          | 用途                                                                 |
| -------------------- | ----------------------------- | -------------------------------------------------------------------- |
| `10_pay.mp4`         | 1440×800, 7.64s, 25fps        | hook 与支付段：咖啡店虹膜支付，画面含支付宝二维码和“支付成功”中文 UI |
| `1_tvc_outer.mp4`    | 2560×1300, 10.2s, 25fps       | 发布语境：官方 TVC，产品特写、佩戴、山景、日落                       |
| `2_glass_4k.mp4`     | 1440×800, 14.28s, 25fps       | 第一人称 4K：骑行、雪山、经幡，画面右下角有“XIAOMI AI Glasses Pro 拍摄”水印 |
| `9_animal.mp4`       | 1440×800, 15.48s, 25fps       | 眼动追踪/识别：家庭花园，花卉识别，画面含“小爱”“学名”中文 UI        |
| `12_meeting.mp4`     | 1440×800, 7.2s, 25fps         | AI 助手：会议随拍，画面含“会议随拍”中文 UI                           |
| `still-product.jpg`  | 2560×1300                     | 官方 TVC 第 0.4 秒产品特写，支持静帧库存                             |
| `still-eye.jpg`      | 1440×800                      | 官方支付演示第 4.7 秒眼部特写，支持静帧库存                          |
| `still-firstperson.jpg` | 1440×800                   | 官方第一人称 4K 演示第 1.0 秒，支持静帧库存                          |
| `still-flower.jpg`   | 1440×800                      | 官方花卉识别演示第 9.0 秒，支持静帧库存                              |

静帧由对应官方视频用 `ffmpeg -ss <t> -frames:v 1` 抽取，没有生成、拼接或改写画面。四张静帧只用于满足 `videoFit` 的库存密度和后续备选，不进入成片时间线；成片六场都用官方视频或 CTA 文字卡。

## 事实底座

- Xiaomi 官方产品页：50MP 1/2.76 英寸传感器，4K 录制，4096×3072 静态拍摄，f/2.2，110° 视场，进光量比上一代提升 69%，10° 下倾镜头，0.7 秒疾速抓拍。
- Xiaomi 官方产品页：眼动追踪，支付宝虹膜支付，21 种语言同声传译，16 小时综合续航，8.5 小时音乐，45 分钟 4K 录制，350mAh 金沙江电池。
- Xiaomi 官方产品页限定：4K 需在小米眼镜 App 内手动开启；防抖后成片分辨率可能低于所选标称；城市伴游、会议随拍等 AI 内容由 AI 生成，可能偏差；环境感知摄像头需用户主动开启；原装透明镜片是 PA 衬片，不建议长期佩戴。
- TechNode 2026-12-11：售价 2,799 元，约 419 美元；41.5g / 42g；IP55；Wi-Fi 7；蓝牙 5.4；4GB RAM / 64GB 存储；无显示屏；中国首发，未确认全球发售。
- TechNode 2026-12-11：真实画质、发热、长时间 4K 续航、眼动追踪和虹膜支付的可靠性仍需第三方测试。

## 口径与边界

- 价格同时给人民币和美元：2,799 元是官方中国售价，约 419 美元是 TechNode 的换算口径；不写成“全球售价 419 美元”。
- “16 小时”是 Xiaomi 的综合续航标称，不是 4K 连续录制时长；视频把 4K 上限单独写成 45 分钟。
- 眼动误差“1.5 度”是 Xiaomi 的标称，限定在 1 米内；视频保留“Xiaomi rates”作为来源归属。
- “无显示屏”是产品形态，不是缺陷判断；视频把它放在发布语境里说明。
- 中国首发、全球发售未确认；视频最后用 TechNode 的表述收口，不推断海外上市时间。
- 官方演示片段含中文 UI 和水印；按产品演示画面保留，不裁掉水印，不把中文 UI 伪造成英文界面。英文旁白和英文标题承担英文观众的理解。
- 官方素材全部为 16:9 或更宽，没有原生竖屏。成片用 9:16 画布 + full-width contain，画面完整展示，不裁切主体。竖屏缺口记录在 `vertical-gap.json`。

## 竖屏缺口

见 `scripts/short-video/content/xiaomi-ai-glasses-pro/vertical-gap.json`：`status: accepted-gap`，原因是官方只发布横屏演示，没有原生竖屏素材；场景 1-5 保持 full-width contain，CTA 为文字卡。
