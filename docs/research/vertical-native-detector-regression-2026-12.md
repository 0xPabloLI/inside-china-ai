# 竖屏检测器 202 样本回归（#1711 2C-2，2026-12-04）

> **下游票**：#1711（2C-2 回归 / 2C-3 回填 / 2C-5 OCR / 2C-6 平台适配）、#1696（2A.1 源发现）
> **性质**：离线检测器回归。用 2A 普查的 202 条人工判样本重跑当前 2C 代码，量化阈值与复核带的前后变化；不新增第三方素材、不重抓整频道。
> **样本**：[`asset-vertical-source-census-2026-12.csv`](asset-vertical-source-census-2026-12.csv)（222 行，202 条可判：177 yes / 25 no；20 条 unknown 排除）
> **明细**：[`vertical-native-detector-regression-2026-12.csv`](vertical-native-detector-regression-2026-12.csv)（202 行逐条：legacy / 2C-2 包的 native、band、auto、max/aggregate share、FN 证据）
> **探测日期**：2026-12-04 · 缓存：`scripts/short-video/output/vertical-native-regression/cache/`

## 0. 结论先行

1. **2C 现网在 202 条上 detector P .990 / R .582，auto P .986 / R .407**。分家看，NIO 只召回 1/12、BYD 8/23、Huawei 10/24；不是“没有竖屏”，是检测器把整类画面当成了遮幅。
2. **74 条 FN 里 64 条是平色背景，占 86.5%**。按亮度分：明亮 9（白墙/白卡/亮天空）、中间调 29（天空/浅色棚）、暗调 26（黑棚/暗舞台/夜景）。这类画面的共同点是“大块平色 + 软边界”，与硬遮幅的“平色 + 跳变”是两类。
3. **只把 matte 阈值从 16% 提到 30%，auto 召回不变（.407→.407）**：多出来的 18 条只是从 reject 变成 review。**加 16–30% 复核带**才把 auto 召回推到 .582；**再加三帧中位数**推到 .695。阈值、复核带、聚合三者缺一不可。
4. **最终包 = 中位数 + 16–30% 复核带 + 软场景例外（≥40%，边界跳变 ≤16）+ embedded→review + mixed-frame 守卫**。detector P .944 / R .955，auto P .991 / R .633；auto FP 1/25（4%），review 66/202（32.7%）。
5. **代价说清楚**：review 队列从 31 增到 66；detector 层负例误收 10/25（40%），其中 9 条在 review，只有 1 条 auto（NIO 的 3:4 片子）。8 条残余 FN 里 5 条是硬/混合边界，不是平色类；平色类基本被救回。

## 1. 数据与口径

- **样本面**：202 条全部是 YouTube 官方频道 `surface=shorts`，10 个账号：AgiBot 28、Huawei 26、BYD 26、DJI 25、Alibaba 27、LiAuto 18、NIO 16、Xiaomi 30、UBTECH 3、Unitree 3。**没有第三方搜索结果样本，也没有 `videos` 品牌片**；这两类用辅助队列单独跑（§3）。
- **像素采样**：每条下载 4s 360p 片段（`-f 18 --download-sections "*0-4"`，失败回退 DASH + 本地裁 4s），抽 10% / 50% / 90% 三帧，缩到 90×160 RGB 做行/列统计。202/202 条缓存可用，0 条缺失。
- **两个视图**：
  - `detector`：`native=true` 即算正，包含 `needs_review`。这是 pool 会收到的集合。
  - `auto`：只有 `native && !needsReview` 才算正。这是不经过人工联系表就能用的集合。
  - `review` 单列，既不塞进 TP 也不塞进 FP；报告里的 `deferred.positive/negative` 是它的正负构成。
- **标签口径**：2A 的 `native_vertical` 是人工判（方法列：2s 360p clip + frame@0.6s + 人工复核）。202 条里 177 yes / 25 no。标签本身有噪声：本轮发现 4 条 `no` 在 2s 帧上是满幅竖屏（BYD `Ju09DbbrGt4`、`RUwp6E4QxuI`，Xiaomi `wO1sc9z2-9Q`，NIO `TG4Zlu0cipU` 是 3:4），其中前三条是“首帧 16:9 片头、后两帧满幅”的混合片；2A 的 0.6s 单帧把它们判成了 no。**报告保留原始标签，但在 §2/§6 标注这 4 条。**

## 2. 混淆矩阵（202 条）

### 2.1 总表

| 视图 | 方案 | TP | FP | FN | TN | Precision | Recall | 负例误收 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| detector | 2C 现网（legacy） | 103 | 1 | 74 | 24 | .990 | .582 | 1/25 = 4% |
| detector | **2C-2 包** | **169** | **10** | **8** | **15** | **.944** | **.955** | 10/25 = 40% |
| auto | 2C 现网（legacy） | 72 | 1 | 105 | 24 | .986 | .407 | 1/25 = 4% |
| auto | **2C-2 包** | **112** | **1** | **65** | **24** | **.991** | **.633** | **1/25 = 4%** |

> detector 层的 40% 不是“自动发出去 40% 错片”：10 条 FP 里 9 条落在 review，只有 NIO `TG4Zlu0cipU`（360×480，3:4）是 auto。review 的代价是人工联系表，不是发布错误。

### 2.2 accepted / review / rejected 变化

| 方案 | clean（auto） | review | rejected | 合计 |
| --- | ---: | ---: | ---: | ---: |
| 2C 现网 | 73（72 TP + 1 FP） | 31（31 TP） | 98（74 FN + 24 TN） | 202 |
| **2C-2 包** | **113（112 TP + 1 FP）** | **66（57 TP + 9 FP）** | **23（8 FN + 15 TN）** | 202 |

- clean +40，review +35，rejected −75。
- 57 条真竖屏从“直接拒绝”变成“人工可复核”；只有 9 条负例占用联系表，1 条负例进入 auto。

### 2.3 分家（detector 视图）

| 公司 | 样本（yes/no） | legacy P / R | 2C-2 包 P / R | 备注 |
| --- | ---: | ---: | ---: | --- |
| AgiBot | 17/11 | 1.000 / .824 | 1.000 / 1.000 | 平色舞台/图表卡救回 |
| Alibaba | 27/0 | 1.000 / .593 | 1.000 / .926 | 2 条硬遮幅仍拒 |
| BYD | 23/3 | 1.000 / .348 | .920 / 1.000 | 2 条负例进 review |
| DJI | 25/0 | 1.000 / .680 | 1.000 / 1.000 | 全部召回 |
| Huawei | 24/2 | 1.000 / .417 | .955 / .875 | 3 条硬/混合边界仍 FN |
| LiAuto | 16/2 | 1.000 / .625 | .882 / .938 | 2 条负例进 review |
| NIO | 12/4 | .500 / .083 | .786 / .917 | 1/12 → 11/12，主要收益 |
| UBTECH | 2/1 | 1.000 / 1.000 | 1.000 / 1.000 | — |
| Unitree | 2/1 | 1.000 / 1.000 | .667 / 1.000 | 1 条负例进 review |
| Xiaomi | 29/1 | 1.000 / .793 | .966 / .966 | 1 条负例进 review |

## 3. 来源拆分

| 来源 | n | legacy detector P/R | 2C-2 包 detector P/R | 2C-2 包 auto P/R | 说明 |
| --- | ---: | ---: | ---: | ---: | --- |
| 官方 Shorts | 202 | .990 / .582 | .944 / .955 | .991 / .633 | 2A 普查主体；10 个官方频道 |
| 品牌片（Unitree `videos`） | 7 | 7/7 rejected | 7/7 rejected | — | 640×360 横屏长片，landscape 硬门禁全部拦住，FP 0 |
| 搜索结果（第三方） | 0 | — | — | — | **没有 2A 标注样本**；2A 202 全是官方频道，2C-3 的 39 条唯一拒绝也全部来自官方源。这不是“0 错误”，是数据缺口，留给 2A.1 补采样 |

### 3.1 Huawei 品牌片 4 条已知正例（2C-3 抽验）

| video_id | 片名 | legacy | 2C-2 包 | 关键证据 |
| --- | --- | --- | --- | --- |
| `LuL05gTB6TE` | Research on the Rooftops | reject 28.7% | **review** | 三帧 border 28.7/30.0/0，天空软边界（Δ 7.7） |
| `wa4qjjVlJQQ` | Meet the new HUAWEI MateBook | reject 19.4% | **review** | 三帧 18.1/19.4/26.3，暗底软边界（Δ 3.7） |
| `I1ml3l6x6YY` | Huawei brand film | reject 29.4% | **review** | 2C-3 报告 29.4%，16–30 band |
| `S8bk47Xk5A4` | Shining a Light on Energy Inclusion | reject 51.9% | **review** | 51.9% 软边界（Δ 3.2），软场景例外 |

- 4/4 从拒绝变 review，auto 仍然 0；这是“宁可人工看，不自动放”的预期。
- 反例 `2Vu6v_X4K-U`（51.9%，Δ 63.9）是硬边 16:9 块，仍 reject；`--force-accept` 只在人工确认后放行。

## 4. FN 与平色背景

### 4.1 legacy 的 74 条 FN

| 类别 | 数量 | 占 FN | 判据 |
| --- | ---: | ---: | --- |
| 平色背景（flat-scene） | **64** | **86.5%** | 主带边界跳变 ≤24，2/3 帧软边 |
| 硬遮幅（hard-matte） | 5 | 6.8% | 主带边界跳变 >24 |
| embedded 横块 | 5 | 6.8% | top/bottom 低细节 + 中部高细节 |
| container / mixed | 0 | 0 | — |

平色 64 条按主带平均亮度分三桶（启发式，已抽样目检）：

| 桶 | 数量 | 典型画面 | 例子 |
| --- | ---: | --- | --- |
| 明亮 ≥180 | 9 | 白墙 / 白卡 / 亮天空 | NIO `q27O6Av0K5w`（白底字幕卡 “Is 60 truly the age to retire?”）、Xiaomi `2QXZ2-m4690`（IFA 白底海报）、DJI `R0eqNzm_N4o`（企鹅/冰面） |
| 中间调 80–179 | 29 | 天空 / 浅色棚 / 灰底 | Huawei `LuL05gTB6TE`（日落天空）、`YkLte-A8x3s`（41.3% 天空）、NIO `j6AtZsRtV-4`（蓝底） |
| 暗调 <80 | 26 | 黑棚 / 暗舞台 / 夜景 | AgiBot `yHcpwb13fhM`（暗舞台）、Xiaomi `zSCY-jLnpHM`（黑色开箱）、Huawei `S8bk47Xk5A4`（暗水底） |

> 三桶是亮度启发式，不是内容语义分类；用于说明“平色不是一种颜色”，而不是给每条片子贴内容标签。抽样目检的接触表在 `scripts/short-video/output/vertical-native-regression/cache/` 的 `frame-*.jpg`。

### 4.2 2C-2 包剩余的 8 条 FN

| 类别 | 数量 | 明细 |
| --- | ---: | --- |
| 平色（分类器判软） | 6 | `w5U16a47ogU` 34.4%（Δ 11.2，唯一纯软，差 0.6pp 没进 40% 例外）；`8l8kIx7BVg8` 51.3%（Δ 86.7，混合）；`1oEjlg0CA6o` 74.4%（Δ 32.4）；`qQHJt2mAbsw` 31.9%（Δ 59.4）；`v6-xQxTm4to` 66.9%（Δ 41.0）；`KhREV2xzuoY` 67.5%（Δ 31.2） |
| 硬遮幅 | 2 | `2Vu6v_X4K-U` 50.6%（Δ 63.9）；`peJh_i-krgk` 80.6%（Δ 44.6） |

- 6 条“平色”里 5 条的最大边界跳变 ≥31，实际是硬边/混合片；**纯软平色只剩 `w5U16` 一条**，34.4% 低于 `softSceneMinShare=40%`。
- 没有把 `softSceneMinShare` 降到 0.34 去救这一条：全量 202 上 0.34 只多 1 TP、0 FP、review +1，但这是单样本拟合，收益不足以为它改门槛；留作已知近失。

## 5. 阈值 / 复核带决策

### 5.1 消融（202 条，detector / auto）

| 方案 | detector P / R | auto P / R | auto FP | clean / review / reject | 读法 |
| --- | ---: | ---: | ---: | ---: | --- |
| legacy（max 16 / clean 8） | .990 / .582 | .986 / .407 | 1 | 73 / 31 / 98 | 基线 |
| 只提 matte 阈值 30（clean 8） | .992 / .684 | .986 / .407 | 1 | 73 / 49 / 80 | **auto 不动**；只把 18 条从 reject 挪到 review |
| 只加 16–30 复核带（max 帧） | .992 / .684 | .990 / .582 | 1 | 104 / 18 / 80 | auto +31 TP；band 是 auto 的主要杠杆 |
| 只换三帧中位数（16） | .969 / .695 | .971 / .576 | 3 | 105 / 22 / 75 | 单独有 gain，但 auto FP 3 |
| 中位数 + 16–30 带 | .959 / .785 | .969 / .695 | 4 | 127 / 18 / 57 | 叠加后 auto R .695，FP 4 |
| 2C-2 包去软场景 | .947 / .904 | .991 / .633 | 1 | 113 / 56 / 33 | 软场景 +9 TP（.904→.955） |
| 2C-2 包去 mixed 守卫 | .944 / .955 | .969 / .695 | 4 | 127 / 52 / 23 | 守卫 −11 auto TP，换掉 3 条 auto FP |
| **2C-2 包（最终）** | **.944 / .955** | **.991 / .633** | **1** | **113 / 66 / 23** | 选定 |
| 2C-2 包 clean 20 | .944 / .955 | .991 / .650 | 1 | 116 / 63 / 23 | +3 auto TP，但带变成 20–30，违背 16–30 口径，不取 |
| 2C-2 包 auto 20 + 无守卫 | .944 / .955 | .969 / .718 | 4 | 131 / 48 / 23 | auto 最高，但 4/25 = 16% 负例误收，超过 ≤10% 的线，不取 |

### 5.2 决策

1. **两者都要，但顺序不是“先调阈值”**：matte 阈值 16→30 只改变 reject/review 的分界，auto 召回不动；真正把 auto 从 .407 推到 .633 的是“16–30 review 带 + 三帧中位数 + mixed 守卫”的组合。
2. **中位数不是“放宽”**：它救回单帧片头/黑场造成的假遮幅（NIO 1/12→11/12 的主要来源），但单帧强遮幅仍由 `mixedFrameAction:"review"` 拦住，不会 auto 放行。
3. **软场景例外只处理“平色 + 软边界”**：≥40% 且主带 Δ ≤16 → review；<40% 或硬边 → 仍 reject。`softBoundaryMax` 从 12 提到 16，是为了覆盖白卡/暗舞台的亮度渐变；20 不再增益且多 1 FP，故停在 16。
4. **embedded → review**：2C 现网把“上下低细节、中部高细节”直接 reject；这类很多是竖屏图表卡/字幕卡（如 AgiBot `RQKtbXZHpE8`），review 比 reject 合理。
5. **force-accept 仍是人工兜底**：只对“容器竖屏 + flat matte/low-detail”且人工指定的 video 生效；本轮 auto 统计不含任何 force-accept 条目。

## 6. 对 2C-3 回填 cohort 的影响

2C-3 的最新报告按 `video_id` 去重后是 **42 accepted + 39 rejected**（旧口径 44 含重复跑）。39 条唯一拒绝：

| 旧拒绝原因 | 数量 | 2C-2 包下的去向 |
| --- | ---: | --- |
| flat matte 16–30% | 17 | **review**（含 Huawei `LuL05gTB6TE` 24.4、`wa4qjjVlJQQ` 27.5、`I1ml3l6x6YY` 29.4） |
| low-detail top/bottom | 2 | **review**（Huawei `wj8WNM1WHhc`、`7QdoPK6dUIo`） |
| flat matte >30% | 19 | 默认仍 reject；其中 3 条软场景转 review：Huawei `S8bk47Xk5A4` 51.9、`YkLte-A8x3s` 41.9、`w5U16a47ogU` 40.6 |
| 720p 短边不足 | 1 | reject（硬门禁，不变） |

- **至少 22/39（56%）** 是阈值/聚合/embedded 造成的假拒绝，不是真横屏；42 accepted 不变。
- 估算：accepted 42 + review 22 = 64，rejected 17（19 >30 里扣掉 3 条软场景，再加 1 条 720p）。其余 >30 条目未逐条验边界，22 是下界，17 是上界。
- 这解释了 2C-3 报告里“Huawei 自动只收 4/18、Alibaba 6/15”的观感：大部分不是素材横屏，是检测器把平色/band 当成了拒绝。

## 7. 实现与验证

- `scripts/short-video/lib/vertical-native.mjs`
  - 默认改为 `frameAggregation:"majority"`、`maxBorderShare:0.30`、`cleanBorderShare:0.16`、`embeddedAction:"review"`、`flatSceneException:true`、`softBoundaryMax:16`、`mixedFrameAction:"review"`。
  - 新增 `maxFrameShare` 证据字段；单帧 >30% 而中位数 ≤30% 时 → `mixed framing` review。
  - legacy 语义保留在 `LEGACY_THRESHOLDS`（显式传参），不靠默认值。
- `scripts/short-video/lib/vertical-native-regression.mjs`：变体表改为 legacy / baseline / threshold-only / band-only / median-only / median-band / package-no-soft / package-no-guard / package-clean20 / package-auto-20；回归报告同时输出 legacy 与 2C-2 包的 FN 分类。
- `scripts/short-video/vertical-native-regression.mjs`：202 条缓存可续跑；`decisions.csv` 同时带 legacy 与 baseline 两套列。
- 测试：`npx vitest run scripts/short-video/__tests__/vertical-native.test.mjs scripts/short-video/__tests__/vertical-harvest.test.mjs scripts/short-video/__tests__/vertical-native-regression.test.mjs` → 44 passed。
- lint：`npm run lint:mjs`、`npm run lint:catalog`（PR 前跑）。

### 7.1 复现

```bash
# 全量跑（首次下载 202 条 4s 360p；已缓存则秒级）
node scripts/short-video/vertical-native-regression.mjs

# 只用缓存重算（不下载）
node scripts/short-video/vertical-native-regression.mjs --no-download
```

辅助队列用同一 CLI 的 `--csv` 参数：Huawei 4 条已知正例见 §3.1，Unitree 7 条品牌片见 §3；两份临时 CSV 只在 /tmp，不入库。

## 8. 边界与风险

- **2A 标签是单帧人工判**：0.6s 帧遇到片头/黑场会把混合片判成 no；本轮 4 条 `no` 实测为满幅/3:4，已标注，不据此改标签。
- **4s 开头采样**：所有片段从 0s 起抽 4s，片头字幕卡会拉高 border；`mixedFrameAction` 就是为这个采样偏差加的保护，不是素材本身的属性。
- **360p 低清**：行/列统计对压缩噪声不敏感，但极暗/极亮画面的边界跳变会被压缩抹平；后续 720p 源上应复测 `softBoundaryMax`。
- **搜索结果缺口**：202 与 2C-3 都没有第三方搜索样本；本报告不能给出“搜索结果源”的 precision/recall，只能给官方 Shorts + 品牌片两类。
- **review 队列成本**：66/202（32.7%）需要人工联系表；如果 2C-5 OCR 能自动读画面文字，可把“白卡/图表卡”进一步自动化，但不在本票范围。
- **不碰**：`narrative.mjs`、`chart-claim-agreement.mjs`、`attention.mjs`、`layout-gate-census.mjs`、`content/agibot-funding-600b/*`；2C-5 OCR、2C-6 B 站/抖音另开 session。
