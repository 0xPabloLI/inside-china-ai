# 国内平台竖屏源覆盖：30 家种子 × 四平台（#1696 Phase 2B，2026-12）

> **下游票**：#1696（母 issue）/ #1707（Phase 2B）/ #1711（Phase 2C 供给层）
> **性质**：只做官方账号核实、频道级抽样和注册表补行；不下载正片、不改渲染/发布管线。
> 核查日期：2026-12-03 · 范围：30 家种子 × TikTok / 抖音 / 小红书 / B 站
> 明细：[`asset-vertical-platform-coverage-2026-12.csv`](asset-vertical-platform-coverage-2026-12.csv)

## 0. 结论先行

1. **30 家种子全部有结论**：29 家找到可用 B 站频道（27 家官方认证 + 2 家候选），1 家（Cambricon 寒武纪）没有可核实的公司官方账号，标 `needs_discovery`。
2. **新增 29 条非 YouTube 源**，远超「至少 10 家」的验收线。其中 16 家可判样本 ≥ 5 条（含 1 家 candidate），4 家达到 `P1`（原生比例 ≥ 50%）：DJI 60%、AgiBot 50%、SenseTime 60%、Fourier 50%。
3. **B 站整体偏横屏**：可判样本 ≥ 5 的 16 家里 8 家最近投稿的竖屏容器为 0；竖屏面主要集中在 DJI（6/10）、AgiBot（5/10）、SenseTime（6/10）、Fourier（5/10）、UBTECH（4/10）、Galbot（4/10）。
4. **TikTok 与抖音本轮不可用**：TikTok 返回 “Please wait...” 人机挑战；抖音网页返回 502 / JS 挑战。不是没账号，是当前网络与登录态拿不到页面，全部记 `blocked`，不猜账号。
5. **小红书被限流 + 服务端验证码**：搜索页与用户页可渲染，但 20 次/小时 CDP 导航上限在批量核查中触发；03:18 UTC 额度恢复后重试 6 家消费品牌，搜索页直接跳 `Security Verification`（Requests too frequent），0 条入库，记 `rate-limited`。
6. **B 站 API 搜索被 412 风控，改用页面 DOM**：`search.bilibili.com/upuser` + `/video?order=pubdate` 可稳定返回官方账号卡片与最近投稿；画幅用公开 `view` API 的 `dimension` 判定，不下载视频。

## 1. 平台可达性（本轮实测）

| 平台 | 可达性 | 观察 | 处理 |
| --- | --- | --- | --- |
| TikTok | blocked | 自动化 profile 打开 `@xiaomi` 持续显示 “Please wait...”，HTML 仅 1.9 KB，无 `UNIVERSAL_DATA` | 记 `blocked`，待人工登录/换网络后重试 |
| 抖音 | blocked | `douyin.com/search` 经代理返回 502；直连返回 JS challenge 空壳 | 记 `blocked`，不把空壳当无账号 |
| 小红书 | rate-limited | 搜索页与用户页可渲染，`verify-icon #company` 可判企业认证；但 CDP 本地限流 20 次/小时，重试时服务端返回 captcha | 记 `rate-limited`；0 条入库，下一轮单账号慢速补 6 家消费品牌 |
| B 站 | ok（DOM 回退） | `api.bilibili.com` 搜索接口 412；`search.bilibili.com` 页面正常 | 用页面 DOM 取官方账号与投稿，`view` API 取尺寸 |

## 2. 30 家 × 平台矩阵

| 实体 | YouTube | TikTok | 抖音 | 小红书 | B 站 |
| --- | --- | --- | --- | --- | --- |
| AgiBot | ✓ @AGIBOTofficial | blocked | blocked | rate-limited | ✓ 智元AGIBOT |
| Huawei | ✓ @Huawei | blocked | blocked | rate-limited | ✓ 华为 |
| NIO | ✓ NIO | blocked | blocked | rate-limited | ✓ 蔚来_NIO |
| Unitree | ✓ @unitreerobotics | blocked | blocked | rate-limited | ✓ Unitree宇树科技 |
| BYD | ✓ @BYDGlobal | blocked | blocked | rate-limited | ✓ 比亚迪汽车 |
| Li Auto | ✓ @LiAutoGlobal | blocked | blocked | rate-limited | ✓ 理想汽车 |
| Xiaomi | ✓ @Xiaomi | blocked | blocked | rate-limited | ✓ 小米公司 |
| Alibaba | ✓ @AlibabaGroup | blocked | blocked | rate-limited | ✓ 阿里巴巴 |
| DJI | ✓ @DJI | blocked | blocked | rate-limited | ✓ DJI大疆创新 |
| UBTECH | ✓ @UBTechRobotics | blocked | blocked | rate-limited | ✓ 优必选科技 |
| Tencent | — | blocked | blocked | rate-limited | ✓ 腾讯 |
| Baidu | — | blocked | blocked | rate-limited | ✓ 百度 |
| ByteDance | — | blocked | blocked | rate-limited | ✓ 字节跳动ByteDance |
| SenseTime | — | blocked | blocked | rate-limited | ✓ 商汤科技SenseTime |
| Fourier | — | blocked | blocked | rate-limited | ✓ 傅利叶Fourier |
| Galbot | — | blocked | blocked | rate-limited | ✓ 银河通用机器人 |
| Kepler | — | blocked | blocked | rate-limited | ✓ 开普勒人形机器人 |
| Moonshot AI | — | blocked | blocked | rate-limited | ✓ Kimi智能助手 |
| Zhipu AI | — | blocked | blocked | rate-limited | ✓ 智谱AI |
| MiniMax | — | blocked | blocked | rate-limited | ✓ MiniMax_稀宇极智 |
| DeepSeek | — | blocked | blocked | rate-limited | ✓ DeepSeekHarness |
| StepFun | — | blocked | blocked | rate-limited | ✓ 阶跃星辰 |
| 01.AI | — | blocked | blocked | rate-limited | ✓ 零一万物01AI |
| Baichuan | — | blocked | blocked | rate-limited | ✓ 百川智能 |
| iFlytek | — | blocked | blocked | rate-limited | ✓ 科大讯飞 |
| Horizon Robotics | — | blocked | blocked | rate-limited | ✓ 地平线智驾技术 |
| Black Sesame | — | blocked | blocked | rate-limited | ✓ 黑芝麻智能 |
| Hesai | — | blocked | blocked | rate-limited | ✓ 禾赛科技 |
| RoboSense | — | blocked | blocked | rate-limited | ✓ RoboSense速腾聚创 |
| Cambricon | — | blocked | blocked | rate-limited | — needs_discovery |

> `blocked` = 平台页面/接口在本轮网络与登录态下不可用；`rate-limited` = 本地 CDP 限流或平台 captcha，未产出可核实行；`—` = 未找到可核实的官方账号。空单元格不等于「没有账号」。

## 3. B 站分家结果（可判样本 ≥ 5 条）

| 频道 | 粉丝 | 抽样 | 竖屏 | 原生比例 | 判定 |
| --- | ---: | ---: | ---: | ---: | --- |
| DJI大疆创新 | 170.5 万 | 10 | 6 | 60% | P1 · verified |
| 智元AGIBOT | 26.3 万 | 10 | 5 | 50% | P1 · verified |
| 商汤科技SenseTime | 2.5 万 | 10 | 6 | 60% | P1 · verified |
| 傅利叶Fourier | 1.1 万 | 10 | 5 | 50% | P1 · verified |
| 优必选科技 | 1.9 万 | 10 | 4 | 40% | P3 · verified |
| 银河通用机器人 | 1.8 万 | 10 | 4 | 40% | P3 · verified |
| 黑芝麻智能 | 1206 | 10 | 2 | 20% | P3 · verified |
| 开普勒人形机器人 | 5605 | 10 | 1 | 10% | P3 · verified |
| 蔚来_NIO | 11.3 万 | 10 | 0 | 0% | P3 · verified |
| Unitree宇树科技 | 92.2 万 | 10 | 0 | 0% | P3 · verified |
| Kimi智能助手 | — | 10 | 0 | 0% | P3 · verified |
| 地平线智驾技术 | — | 10 | 0 | 0% | P3 · verified |
| RoboSense速腾聚创 | 4938 | 10 | 0 | 0% | P3 · verified |
| 禾赛科技 | 4364 | 5 | 0 | 0% | P3 · verified |
| 字节跳动ByteDance | 574 | 7 | 0 | 0% | P3 · candidate（无平台认证标识） |

**浅样本（1–3 条，标 `verified_channel`）**：华为 2/2、理想汽车 2/1、小米公司 3/0、比亚迪汽车 3/0、阿里巴巴 1/0、腾讯 1/0、百度 1/0。样本不足 5 条，不升 `P1`、不判 `vertical_ready`。

**零样本（标 `verified_channel`/`candidate`）**：智谱AI、阶跃星辰、零一万物01AI、科大讯飞、DeepSeekHarness（官方 Harness 子账号，仅 1 条视频）、百川智能（无平台认证标识，candidate）。

**needs_discovery**：Cambricon 寒武纪。B 站同名 `寒武纪` 是个人知识 UP 主（257 条视频，简介“把最精彩的知识分享给大家”），不是公司官方号；未发现公司认证账号。

## 4. 注册表变更

`scripts/short-video/config/vertical-sources.json` 为 29 家新增 `platform: "bilibili"` 行，字段包括：

- `handle` / `url` / `priority` / `native` / `status` / `rights: editorial_credit`
- `last_checked: 2026-12-03`
- 有样本时：`native_ratio` / `sample_size` / `native_count` / `sample_surface: recent_uploads`
- `notes` 写明官方认证依据、抽样条数与竖屏条数；浅样本明确“样本不足 5 条，仅作频道级可用”；candidate 明确“不进 ready”

优先级规则沿用 `lib/vertical-sources.mjs`：

- `P1`：`status=verified` + `sample_size ≥ 5` + `native_ratio ≥ 50%`
- `P3`：`status=verified` + 样本足够 + 原生比例 < 50%
- `P2`：官方频道但样本不足 5 条 / 无样本
- `candidate`：品牌同名但无平台认证标识，不参与 `vertical_ready`

## 5. 风险与下一步

1. **TikTok/抖音要先解决登录与网络**：当前 automation profile 对 TikTok 是人机挑战、抖音是 502/JS 挑战。先把人工登录态跑通，再按同一方法补账号；本轮不猜 handle。
2. **小红书单账号慢速补跑 6 家消费品牌**：Xiaomi / Huawei / DJI / NIO / Li Auto / BYD。搜索页已验证能读 `verify-icon #company`，但批量请求会同时触发本地 20 次/小时上限与平台 captcha；下一轮先等 IP 冷却，单账号、单请求间隔 ≥30s 逐家核实，仍被 captcha 就记 `needs_discovery`，不猜账号。
3. **B 站只作补充，不作竖屏主力**：有样本的 16 家里只有 4 家 ≥ 50%，且多为“发布会/产品片套竖框”。Stage 0 选源时 B 站行只应在无 TikTok/抖音源时兜底，不能替代 2A 的 YouTube P0/P1。
4. **寒武纪走官网/发布会素材**：B 站无官方号，后续优先官网新闻稿与发布会视频，或授权媒体源（P4）。
5. **DeepSeek/字节跳动是边缘源**：DeepSeekHarness 是官方 Harness 子账号，字节跳动ByteDance 无认证标识；两者都只作 `candidate`/`verified_channel`，不进 ready。

## 6. 验收对照（#1707）

- [x] 30 家种子每家都有结论：29 家已核实/候选源，1 家 `needs_discovery`（Cambricon）。
- [x] 至少 10 家实体新增非 YouTube 源：29 家新增 B 站源。
- [x] 每个新增源有 `last_checked` 和抽样依据：CSV 与 `notes` 逐条记录。
- [x] 无样本/浅样本标 `verified_channel`，不标 `ready`：7 家浅样本 + 5 家零样本 `verified_channel` + 2 家 candidate 均未进 `vertical_ready`。
- [x] `vertical-sources.mjs --entity` 对新平台行可用：CLI 直接打印 `bilibili` 行；测试覆盖 DJI 双平台与 ByteDance candidate。
- [x] 测试覆盖：多平台行、重复 URL 拒绝、`needs_discovery` 不误判 ready。
- [x] 不下载正片、不改渲染/发布：只读页面 DOM + `view` API 元数据。
