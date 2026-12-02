# 原生竖屏源普查：十家官方 YouTube 频道（#1696 Phase 2A 扩展，2026-12）

> **下游票**：#1696（母 issue）/ #1707（Phase 2B）

> **性质**：2A 最小样本（4 家 × 10 条）的扩展版。只做来源抽样与画幅判定，不下载正片、不改采集/渲染管线。
> 抽样日期：2026-12-02 · 样本：10 家 × 最多 30 条 Shorts = 222 条
> 明细：[`asset-vertical-source-census-2026-12.csv`](asset-vertical-source-census-2026-12.csv)
> 最小样本：[`asset-vertical-source-sample-2026-12.md`](asset-vertical-source-sample-2026-12.md)（保留为方法样本）

## 0. 结论先行

1. **202 条可判 Shorts 里 177 条原生竖屏，87.6%**。25 条非原生里，绝大多数是 16:9 画面套 9:16 黑边，少数是方形/4:3 画面嵌竖框。
2. **7 家可以判 `vertical_ready`**：Huawei、BYD、Xiaomi、Alibaba、DJI 为 P0；AgiBot、Li Auto 为 P1。不是「有频道」就算 ready，必须同时满足「已核实 + 原生比例 ≥ 50% + 样本 ≥ 5」。
3. **非原生集中在两家**：AgiBot 11/28（39% 非原生），NIO 4/16（25% 非原生）。AgiBot 大量把横屏发布会/舞台片套进 9:16；NIO 是方形/横屏素材嵌竖框。
4. **NIO 的比例不差（75%），但已停更**：最新 Shorts 是 2026-06-17，因此标 `stale`，不能当现役源。
5. **Unitree、UBTECH 样本太浅**：各只有 3 条可判 Shorts（2 条原生），只能标 `verified_channel`，不能因为 67% 就判 ready。
6. **Shorts 面不等于整条 feed**：这组比例回答的是「这个账号的竖屏面有多纯」，不回答「它一周发几条竖屏」。高频长片频道仍可能以 16:9 为主。

## 1. 分家结果

| 频道     |    抽样 |    可判 |    原生 | 非原生 |  原生比例 | 最新上传   | 判定                  |
| -------- | ------: | ------: | ------: | -----: | --------: | ---------- | --------------------- |
| AgiBot   |      30 |      28 |      17 |     11 |     60.7% | 2026-11-25 | P1 · verified         |
| Huawei   |      30 |      26 |      24 |      2 |     92.3% | 2026-12-02 | P0 · verified         |
| NIO      |      17 |      16 |      12 |      4 |     75.0% | 2026-06-17 | P1 · stale            |
| Unitree  |       3 |       3 |       2 |      1 |     66.7% | 2026-11-27 | P1 · verified_channel |
| BYD      |      30 |      26 |      23 |      3 |     88.5% | 2026-11-10 | P0 · verified         |
| Li Auto  |      18 |      18 |      16 |      2 |     88.9% | 2026-11-16 | P1 · verified         |
| Xiaomi   |      30 |      30 |      29 |      1 |     96.7% | 2026-11-30 | P0 · verified         |
| Alibaba  |      30 |      27 |      27 |      0 |      100% | 2026-11-18 | P0 · verified         |
| DJI      |      30 |      25 |      25 |      0 |      100% | 2026-12-02 | P0 · verified         |
| UBTECH   |       4 |       3 |       2 |      1 |     66.7% | 2026-11-29 | P1 · verified_channel |
| **合计** | **222** | **202** | **177** | **25** | **87.6%** | —          | —                     |

「抽样」是频道 Shorts 页最近最多 30 条；「可判」是成功拿到 2 秒片段并完成画幅判定的条数；20 条因平台限制未判，按 `unknown` 排除，不计入比例。

「最新上传」来自频道 RSS（最近 15 条）与 Shorts 页元数据，不逐条回填 CSV；CSV 的 `upload_date` 仅在有元数据时填，空值不代表未上传。
CSV 的 `company` 沿用采集键 `LiAuto`；与注册表/报告的 `Li Auto` 是同一实体，join 前做一次映射。

## 2. 方法

1. 取每个频道 `/shorts` 页最近最多 30 条，记录 `id / title / url`。
2. 每条下载 **2 秒 360p 片段**，抽 `0.6s` 一帧；`ffprobe` 记录真实容器尺寸。
3. 人工复核 10 张接触表，判「画面是否填满 9:16 容器」：
   - 原生竖屏：9:16 容器，画面主体填满高度与宽度，无大面积黑边/横屏嵌块。
   - 非原生：16:9 画面套黑边、方形/4:3 画面嵌竖框、或 9:16 画布内嵌横屏视频块。
4. 对 20 条下载失败的样本，只用缩略图做辅助判断，不进入比例；宁可少算，不猜。

## 3. 读法

- **P0 只给「高比例 + 足够样本 + 活跃」**：Huawei、BYD、Xiaomi、Alibaba、DJI。Li Auto 比例够但样本 18 条，降为 P1；AgiBot 比例 60.7%，也降为 P1。
- **NIO 先别接**：比例 75% 看着可用，但停更 5 个多月；要用先确认账号是否迁移到中文平台。
- **Unitree / UBTECH 别挖 archive**：Shorts 池只有 3 条，继续翻历史不如走手机竖拍/授权 UGC；它们的 16:9 长片按横屏用。
- **AgiBot 要逐条验**：它的竖屏面里混了大量横屏发布会/舞台片套框；用之前先看 `native_vertical`，不要只看频道。
- **Alibaba/DJI 的 100% 是 Shorts 面**：并不代表它们只发竖屏；长片仍以 16:9 为主，需要横屏时照常取长片。

## 4. 注册表变更

`scripts/short-video/config/vertical-sources.json` 为 10 家已核实频道补了：

- `native_ratio`：Shorts 面原生比例（0–1）。
- `sample_size`：可判样本数；`native_count`：其中原生条数。
- `sample_surface: "shorts"`：明确比例的口径；CLI 用它在 `(native/sample <surface>)` 后缀里显示。
- `priority` / `status` / `last_checked` / `notes`：按上表更新。

`vertical_ready` 是保守判定：`P0/P1` + `status=verified` + `native_ratio ≥ 0.5` + **数值型 `sample_size ≥ 5`**（缺 `sample_size` 视为未抽样，不 ready）。因此当前是 **7 家 ready**，NIO（stale）、Unitree/UBTECH（样本不足）不算。

## 5. 边界

- 只抽 **YouTube Shorts 面**，没有抽 TikTok/抖音/小红书/B 站；这四处的账号扩展是 Phase 2B（#1707）。
- 没有逐条 OCR，`on_screen_language` 只按标题粗判；中文烧字/UI 仍要在使用前人工看片。
- 权利只做频道级判断：官方频道、`editorial + credit`；商用/广告/整条搬运仍需书面许可。
- 20 条 `unknown`（9%）可能改变单家比例几个点，但不改变 P0/P1 的分层；下次补采时优先补这些。
- 没有下载正片；2 秒片段只用于判画幅，画质不代表正片。

## 6. 下一步

1. **2B（#1707）**：TikTok / 抖音 / 小红书 / B 站，先补 30 家种子里没有 YouTube 源的 20 家，再给已有源加平台行。
2. **2C**：把注册表接进 Stage 0 的实际选源/下载，而不是只做查询；这一步会动采集链路，单独开票。
3. **补采**：20 条 `unknown` 重试；AgiBot 的 11 条非原生样本可作为「横屏套竖框」负例，留在 CSV 里防止后续误判。

## 7. 证据

- 明细 CSV：`docs/research/asset-vertical-source-census-2026-12.csv`（222 行）
- 最小样本报告：`docs/research/asset-vertical-source-sample-2026-12.md`
- 注册表：`scripts/short-video/config/vertical-sources.json`
- 父 issue：#1696；2B：#1707
