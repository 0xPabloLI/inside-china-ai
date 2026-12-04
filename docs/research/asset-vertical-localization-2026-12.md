# 素材战略：中文素材英文化 + 原生竖屏补充（Phase 0/1）

> **下游票**：#1696（本报告是该票第一个 session 的 Phase 0/1 交付；catalog 字段、asset-gaps 报告与两道 gate 属 Phase 3，需另开实施票）
> 日期：2026-12-02 · 范围：`scripts/short-video/assets/company/*` + 4 个最近内容包（AgiBot / Huawei / NIO / Tencent）
> 审计明细：[`asset-orientation-audit-2026-12.csv`](asset-orientation-audit-2026-12.csv)

## 0. 结论先行

1. **缺口在入口，不在审美**：四家公司素材库共 33 个文件、4 条视频，**原生竖屏视频 0 条**；唯一的竖屏静帧是 AgiBot 20,000 台下线海报，且全中文。
2. **中文文字是第二道门**：17/68 个资产带中文或中英混排，集中在发布会 slide、规格图与舞台照；Tencent 全套已是英文，NIO 产品图无字，AgiBot 产品片抽帧无字。
3. **最短路径不是等竖屏**：先把已有的竖屏静帧英文化（L4，本 session 已做出 8.2s 样板），同时按 Phase 1 清单补原生竖屏源；两条腿走路。
4. **竖屏优先，但不是只做竖屏**：产品全列、工厂、舞台、左右运动 demo 用「9:16 画布 + 横屏内容块」；人物、细节、场景用 native vertical。
5. **默认值要靠数据定**：3 条同题试点（native / localized / hybrid）至少 8 组匹配后再决定 vertical-first 还是按题材混合；本 session 只准备试点，不宣布结论。

## 1. Phase 0 素材审计

### 1.1 方法

- 尺寸/时长：`ffprobe`（视频）与 `sips`（图片）；方向按 `h/w ≥ 1.1` 记竖屏、`w/h ≥ 1.1` 记横屏，其余记方形。
- `vertical_native`：竖屏且 `h/w ≥ 1.5` 记 `yes`，其余竖屏记 `suspect`；**原生**与否还需看拍摄源头，本表只做几何判定。
- 语言：逐张看片标注 `zh` / `en` / `zh+en` / `none`；视频抽 3s 帧判断。
- 来源与权利：优先取 `assets/catalog.yml` 的 `source`/`license`，缺失时取内容包 `scene-data.mjs` 的 `media.source`；两者都没有记 `未核`。

### 1.2 总量

| 口径 | 文件 | 视频 | 竖屏视频 | 竖屏静帧 | 横屏 | 方形 |
|---|---:|---:|---:|---:|---:|---:|
| 四家公司素材库 | 33 | 4 | **0** | 1（中文海报） | 27 | 5 |
| 四个内容包 | 35 | 3 | **0** | 1（同一张海报副本） | 29 | 5 |
| 合计（含公司库与包内副本） | 68 | 7 | **0** | 2 | 56 | 10 |

- 四个内容包竖屏占比 **2.9%**（1/35），横屏 82.9%，方形 14.3%。
- 68 行里带中文的资产 17 个（`zh` 14 + `zh+en` 3），占 25%；`en` 9 个，`none` 42 个，`未核` 0。

### 1.3 分公司结论

| 公司 | 文件 | 视频 | 竖屏 | 带中文资产 | 判断 |
|---|---:|---:|---:|---:|---|
| AgiBot | 12 | 3（全 1920×1080） | 1 静帧 | 2（海报、规格图） | 产品片抽帧无字、可直接用；竖屏只有海报且全中文 → 英文化后可用 |
| Huawei | 8 | 0 | 0 | 5（发布会 slide/舞台） | 全是横屏舞台照；中文 slide 需要 L2/L3 才可进英文片 |
| NIO | 7 | 0 | 0 | 2（NOMI / NWM slide） | 产品图无字可直接用；发布会 slide 中英混排 |
| Tencent | 6 | 1（1280×720） | 0 | 0 | **唯一全英文素材组**：benchmark 图与 demo 帧可直接进英文片 |

### 1.4 两个结构性问题

1. **没有原生竖屏视频**：7 条视频（公司与包内去重后 4 条），全部 16:9 或 4:3；AgiBot 官方产品片、Tencent 70s launch film 都是横屏。现在所有 9:16 成片只能靠 `contain` / crop / 版式包装，这正是 #1696 说的「横屏硬切」压力的来源。
2. **catalog 覆盖不全**：`assets/catalog.yml` 只有 37 条，`assets/company/*` 只登记了 AgiBot 12 条；Huawei / NIO / Tencent 的公司素材在 catalog 里零条目，来源只存在各自内容包的 `scene-data.mjs` 里。素材一旦被下一个包复用，`source`/`license` 就丢了——这是 Phase 3 加字段前必须先补的账。

## 2. Phase 1 Top 10 公司竖屏来源清单（v1）

> 状态口径：**有原生竖屏**＝已确认存在官方竖屏渠道；**待抽样**＝渠道已确认但未逐条看画面；**待确认**＝公开搜索未验证账号，需登录平台人工确认。
> 平台顺序按 #1696 §3：国内抖音/视频号/小红书/快手 → 海外 TikTok/Shorts/Reels → 官网 press kit。

| # | 公司 | 国内官方竖屏渠道 | 海外官方竖屏渠道 | 状态 | 下一步 |
|---|---|---|---|---|---|
| 1 | 智元 AgiBot | 微博 @智元AGIBOT（认证）；抖音/视频号/小红书待确认 | TikTok `@agibotofficial`、YouTube `@AGIBOTofficial`、IG `agibotofficial` | 有原生竖屏（海外渠道已确认） | 抽 10 条 TikTok/Shorts，统计原生竖屏比例与可复用片段 |
| 2 | 宇树 Unitree | 抖音/视频号待确认 | TikTok `@unitreerobitics`、YouTube 官方频道、Facebook | 有原生竖屏（海外渠道已确认） | 抽 10 条，重点看 G1/H2 实拍 |
| 3 | 蔚来 NIO | 抖音 @蔚来、视频号 @蔚来、小红书 @蔚来、B站 @蔚来_NIO（官方直播公告确认） | 待确认 | 有原生竖屏（国内渠道已确认） | 抽 NIO IN / 车展竖屏切条 |
| 4 | 华为 | 抖音/小红书官方账号（官方客服口径 + 余承东认证账号） | 待确认 | 待抽样 | 确认华为终端/华为中国账号矩阵，抽 10 条 |
| 5 | 腾讯 | 待确认 | 待确认 | 待确认 | 优先查 Tencent Global / 腾讯混元官方号 |
| 6 | 百度 | 待确认 | 待确认 | 待确认 | 查百度/文心官方号，重点发布会竖屏切条 |
| 7 | 字节 / 豆包 | 待确认 | 待确认 | 待确认 | 查豆包、字节跳动招聘/品牌号 |
| 8 | DeepSeek | 待确认（官方账号极少） | 待确认 | 待确认 | 先查官网/news，再查 X；不假设有抖音 |
| 9 | 月之暗面 Kimi | 待确认 | 待确认 | 待确认 | 查小红书/抖音企业号与创始人号 |
| 10 | MiniMax | 待确认 | 待确认 | 待确认 | 查海螺 AI 官方号与海外 Shorts |

**每个账号的取素材检查单**（照 #1696 §3.1–3.4 收敛为 5 条）：

1. 最近 30 天是否发过 9:16 原生视频（不是把横屏裁成竖屏）。
2. 画面里是否有可用的产品近景/人物/工厂镜头（不是纯海报轮播）。
3. 是否有官方水印/台标；能否在成片里保留 credit。
4. 是否有英文版或英文字幕；没有则走 L1–L3。
5. 授权口径：官方账号公开内容按 editorial + credit 先用；UGC 必须单独授权。

**当前可下的判断**：Top 10 里 3 家已确认有原生竖屏渠道（AgiBot / Unitree / NIO），1 家渠道确认待抽样（Huawei），6 家待确认。**这不是「没有竖屏素材」，而是「没有把竖屏入口接进产线」**——清单 v1 已经给出每个入口该查什么。

## 3. 英文化样板（1 条，已产出）

### 3.1 选材

- 源：`assets/company/agibot/agibot-20000th-robot.png`（1080×1920，`zh`）。
- 选它的原因：这是素材库里**唯一一张原生竖屏**，也正是 #1696 点名「信息密度太高、没有使用」的那张；把它救活，等于给「中文竖屏→英文竖屏」一个最小闭环。

### 3.2 转换阶梯

按 #1696 §4.1 记 **L4（海报重构）+ L1（英文配音）**：

1. **OCR/定位**：人工读图 + 亮度连通域定位三块文字（日期、两行标题、单位「台」），得到像素包围盒。
2. **擦除**：对字形掩膜做 `cv2.inpaint`（TELEA，半径 4），保留数字「20000」；再叠一层顶部渐变 scrim，压掉擦除痕迹并给英文标题一个可读底。
3. **英文重排**：Arial Bold，日期 38px + 字距 7，标题 70px 两行，单位 30px 右对齐；层级与原文一致（日期→标题→大数字→单位）。
4. **动效**：1080×1920、30fps、8.2s，1.00→1.03 慢推，首尾 0.3–0.4s 淡入淡出。
5. **配音**：英文一句（AgiBot 20,000th general-purpose embodied robot rolled off the line），macOS `say -v Samantha` 占位；生产替换为项目 TTS。
6. **混音**：VO + `assets/bgm/news-cc-blue-loop.mp3`（0.10），末段 1s 淡出。

### 3.3 QA 结果

- 画面无中文残留（逐帧抽检 0.5/2/4/6/7.6s）；英文不出画布（平台右侧 UI 安全区未模拟，`UNITS` 落在右缘 3% 内）；输出 1080×1920 / 8.2s / 2.6MB。
- 音量：mean −22.4 dB、max −7.3 dB（未做 loudnorm；生产应进 −16 LUFS）。
- 本地产物：`scripts/short-video/output/asset-localization-sample/agibot-20000th-en-9x16.mp4`（不入库，随本轮交付附件发送）。

### 3.4 已知边界

- 大数字保留原图「20000」，没有重绘成「20,000」；英文单位的字重比原「台」略轻。
- 擦除区域上方（地球边缘）有一条柔化痕迹，靠 scrim 压住；4K 放大检查仍可见。
- 配音是系统 TTS 占位，不是项目音色；发布前必须换生产 TTS 并过响度门。
- 版权：AgiBot 官方海报，editorial + credit；对外发布前需确认 credit 行写法。

### 3.5 这条样板证明了什么

- 不需要重拍、不需要等新素材：**一张原本不可用的中文竖屏海报，1 小时内可以变成可播的 8s 9:16 英文资产**。
- 但它只解决「静帧→短镜头」；真正的 15–40s 竖屏成片仍然需要 Phase 1 的原生竖屏视频源，或 hybrid 版式。

## 4. 三条试点方案

共同约束：同题材、同脚本骨架、同长度（35s ±3s）、同一周发布；每条只改「画面来源 + 版式」，不改 hook 与信息顺序。

### 试点 A：AgiBot 20,000 台下线（硬件里程碑）

- Hook：`20,000 humanoid robots. One production line.`
- 脚本骨架：数字钩子 → 下线日期/工厂 → A3 Ultra 产品能力 → 谁在买（工业场景）→ 一句判断。
- 三版：
  - **A-native**：AgiBot TikTok/抖音竖屏实拍（产线、机器人列队、近景），9:16 全屏。
  - **B-localized**：本报告第 3 节样板 + 英文规格图（spec 图重排）+ 官方横屏产品片做插入镜头。
  - **C-hybrid**：16:9 lineup 产品片做 framed contain，上方竖屏标题、下方数据条（20,000 units / Sept 24, 2026）。
- 素材缺口：A-native 需要 3–5 条官方竖屏片段；B 已有样板；C 已有全部横屏素材。
- 预估工时：A 2h（找源+剪）、B 3h（样板已含 1h）、C 1.5h。

### 试点 B：NIO NWM 3.0（软件/发布会）

- Hook：`NIO says its world model 3.0 fixes the three hard problems.`
- 脚本骨架：三个挑战（时延/数据规模/复杂场景）→ 官方说法 → 与同行口径对比 → 一句判断。
- 三版：
  - **A-native**：NIO 抖音/小红书 NIO IN 竖屏切条（人物 + slide）。
  - **B-localized**：`nio-in-nwm.jpg` 中文 slide 做 L3 擦除 + 英文重排；配音英文。
  - **C-hybrid**：16:9 舞台照 + 竖屏三行「Latency / Data scale / Complex scenes」对照卡。
- 素材缺口：A 需抽 5 条 NIO 官方竖屏；B 需重排一张 slide；C 已有。
- 预估工时：A 2h、B 3h、C 1.5h。

### 试点 C：Huawei RoboOH 2.0（开源 OS 发布）

- Hook：`Huawei just gave robots an operating system.`
- 脚本骨架：发布事实 → RoboOH 2.0 是什么 → 生态数字（OpenHarmony 贡献）→ 对开发者的意义 → 一句判断。
- 三版：
  - **A-native**：华为官方抖音/视频号发布会竖屏切条。
  - **B-localized**：`huawei-robooh-launch.png` + `huawei-openharmony-stats.jpg` 两张中文 slide 做 L3 遮挡/擦除 + 英文数字卡。
  - **C-hybrid**：16:9 发布会全景 + 竖屏数字条（1.5B+ lines / 14,530 contributors）。
- 素材缺口：A 需确认华为官方竖屏账号；B 需要两张 slide 的英文重排；C 已有。
- 预估工时：A 2h（含找号）、B 3.5h、C 1.5h。

### 试点判定

- 每组至少 8 条匹配视频，看 **3s 留存 / 完播 / 收藏** 的中位数，不看单条爆款。
- 若 A 相对 C 的中位数高 ≥10%，默认 vertical-first；若差距 <10%，按题材混合（产品全列/舞台用 C，人物/细节用 A）。
- 若 B 接近 A，说明中英文化路线可规模化；若 B 明显低于 A，优先投资原生英文竖屏，而不是批量翻译。
- 成本口径：每条记录「素材获取人时 + 制作人时 + 授权费」，与数据一起进结论。

## 5. 下一步建议

### 5.1 本周（Phase 1 收尾）

1. 按第 2 节清单，给 Top 10 每家公司抽 10 条竖屏，填「原生竖屏比例 / 可用片段数 / 授权口径」三列。
2. 从 AgiBot / NIO / Huawei 三家各锁 3–5 条 A-native 源，确认可下载、可 credit。
3. 建立素材请求模板（9:16 b-roll + 英文素材包 + 发布会竖屏切条），先发 AgiBot / NIO 两家 PR 联系人。

### 5.2 Phase 3（另开实施票，不在本 session）

- `catalog.yml` 增加 `orientation` / `source_language` / `on_screen_language` / `vertical_native` / `source_type` / `source_url` / `rights` / `captured_at`（#1696 Phase 3 已落地，写入方 `vertical-harvest.mjs` 的 `catalogEntriesFor`；2C backfill 覆盖 7 家已采集公司）。
- `asset-gaps.mjs` 增加按公司/题材统计（#1696 Phase 3 已落地，`--coverage [--catalog] [--json]`）：JSON 键为 `nativeVertical`、`chineseText`、`horizontalOnlyGroups`，每组另有 `horizontalOnly`。
- 渲染检查增加 `source_orientation` / `crop_mode` / `crop_area_pct`；9:16 成片横屏全幅裁切超阈值默认 FAIL，除非显式 `intentional_crop` 且人工确认 safe region（#1696 Phase 3 已落地 `crop-contract.mjs`；实现里的人工例外键是 `meta.cropExemptions[sceneId]`）。
- 英文成片增加「中文残留」OCR 抽帧 gate。

### 5.3 需要用户拍板的 5 件事（#1696 §9）

| 问题 | 建议默认 |
|---|---|
| 首发平台优先级 | TikTok 第一；同资产再剪 Reels/Shorts，不单独重做 |
| UGC 授权策略 | 先用官方账号 editorial + credit；UGC 只做「授权后转载」，不批量抓 |
| 是否为重要公司定制竖屏拍摄 | 试点数据出来前不拍；出数据后每季度 1–2 家 |
| 官方英文素材拿不到时是否默认英文化 | 是，但只对官方/自有素材；UGC 不默认翻译 |
| 翻译后是否客户/PR 复核 | 引语与数字必须复核；其余走内部 QA gate |

## 6. 关联

- 母票：#1696
- 构图能力：#119（Vertical Image Cropping Pipeline）——本报告不重做构图引擎
- 审计明细：`docs/research/asset-orientation-audit-2026-12.csv`
- 样板产物：`scripts/short-video/output/asset-localization-sample/agibot-20000th-en-9x16.mp4`
- AgiBot 交付 run：`scripts/short-video/output/agibot-funding-600b/runs/r-20261202T062715-da776d/`
