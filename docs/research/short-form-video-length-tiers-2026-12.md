# 短视频时长档位：<30s 单点快讯档的外部最佳实践与本管线落点（#1879）

> 2026-12-18 · web-deep-research（Standard tier，17 外部源 + 本地代码/成片实测）· 触发：#1879（用户：「有些新闻简单，可能更短；现在一条 30 秒内的都没有，是不是刻意加了限制？」）
>
> **下游票**：#1879（本票落三档口径 + scenePlan 锁场护栏；调研本身不改代码）

## 结论速览

| #   | 结论                                                                                                                                                               | 置信度                        | 依据       |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------- | ---------- |
| 1   | 代码里没有时长下限：`verify-video --tiktok` 只查 70s 上限；唯一的 30s 下限在竞赛投稿规格里，与日常管线无关                                                       | Verified（源码）              | [1][2]     |
| 2   | 「没有 <30s 成片」不是一道门，是三件事叠加：文档最低档写到 30–40s；最近 12 包全部 `minScenes: 6, maxScenes: 6`（近 30 包 18 个）；结构硬门实际把全门通过的最短片压到 ~24–28s | Verified（本地实测）          | [3][4]     |
| 3   | 新闻类 TikTok 的实测分布是「30–60s 为主（36.0%，均长 43.4s），15–30s 是稳定少数（19.6%，均长 22.5s），<15s 只有 1.7%」——短档存在且合理，但不是主档                     | High（231,623 条，平台数据）  | [5]        |
| 4   | 时长越短完播越高是普遍规律（自报数据：10–15s 10.6% → 15–25s 2.7% → 25–60s 0.6%），但「越短触达越高」不成立：100 万+ 条样本里 >60s 的中位触达 +43%、观看时长 +64% | Medium（Tier 3 数据互有冲突） | [6][7][8]  |
| 5   | 平台内部分享过的「甜点」是 21–34s（1/4 头部视频落在此区间）；新闻编辑侧的经验一致指向「前 2 秒给结果、30 秒内讲清一件事」                                       | Medium                        | [9][10][11] |
| 6   | 新闻机构的短新闻格式普遍落在 15–90s 区间（NBC News 均 23s、CBS News 30s、电视短快讯 30–90s；Yahoo News 多数 <30s；AI 快讯 20–35s 一条一论断）                     | Medium                        | [12][13][14][15] |
| 7   | 本管线现有 3–4 场、≤70 词、≤28s 的单点快讯**能通过全部 scene-data 门禁**（已加测试夹具验证）；唯一要留意的是 4 场时 `auditNarrativeArc` 的 35–65% peak 带 | Verified（测试）              | [16]       |

## 1. 问题：为什么最近一条 <30s 的都没有

| 数据                   | 结果                                                                         |
| ---------------------- | ---------------------------------------------------------------------------- |
| 最近 12 条成片实测     | 39.5–49.4s，中位 42.4s，均值 43.4s                                           |
| 过去 75 条渲染         | 最短 32.0s；30–35s 4 条，35–40s 21 条，40–45s 32 条，45–50s 14 条，50s+ 4 条；**<30s 0 条** |
| 最近 30 个包的 scenePlan | 18 个 `minScenes: 6`，最近 12 个全部 `minScenes: 6 / maxScenes: 6`、100–110 词、43–50s |
| 代码里的时长下限       | 无。`verify-video.mjs --tiktok` 只查 70s 上限，注释写明 "no minimum, no pad-to-target"；`render-subtitles.mjs` 的 `minDuration: 30` 只用于竞赛投稿规格 [1][2] |

结构硬门（`scene-rules.mjs` + `narrative.mjs`）合计：≥3 场、末场 CTA、≥2 场点名信源、≥50% 场带数字、`china`/`ai` 各 ≥2 场、每场 0.5s 录音缓冲——全门通过的最短片约 24–28s，并非不可能，只是从未有人按这个档写。

## 2. 外部证据：长度该由什么决定

**新闻垂类的长度分布（最有分量的一条）**：OpusClip 对 231,623 条 News & Politics TikTok 的分析 [5]：

| 区间      | 占比  | 平均时长 |
| --------- | ----- | -------- |
| 0–15s     | 1.7%  | 10.5s    |
| 15–30s    | 19.6% | 22.5s    |
| **30–60s** | **36.0%** | **43.4s** |
| 60–90s    | 23.3% | 73.1s    |
| 90s+      | 19.5% | 166.5s   |

→ 约 53% 的新闻类片子 ≤60s，21% 在 30s 以下。短档是真实存在的一档，但只占五分之一——对应「简单新闻短、复杂新闻长」，不是「全站都短」。

**完播 vs 触达的取舍**：

- SocialBu 自家已发布视频：<7s 完播 32.1%、7–10s 17.5%、10–15s 10.6%、15–25s 2.7%、25–60s 0.6%（自报、样本未知，只看趋势）[8]；
- Buffer 1.1M 条 TikTok：5–10s 中位观看 3.1s / 触达 194；10–30s 触达 256；30–60s 观看 6.9s / 触达 302；>60s 观看 11.3s / 触达 432.5，且 >60s 触达比 30–60s 高 43.2%、比 10–30s 高 70.3% [6]；
- Socialinsider：按互动看 2 分钟最佳、<15s 次之；按观看量看长视频有累积 watch time 优势 [7]；
- WIRED 2022 引 TikTok 内部数据：推荐长度 21–34s，1/4 头部视频落在此区间 [9]。

结论：**短不等于更容易爆**。它换到的是完播率（同样 8s 平均观看，底片 28s 的完播率是 43s 的 1.5 倍）和「不凑时长的信息密度」；代价是总观看时长（TikTok 排序最看重的信号之一）会下降。所以短档只适合「一句话讲得清」的新闻，不能当默认。

**新闻编辑侧的口径**：

- Reuters Institute：电视新闻改编的 social 短快讯 "30 to 90 second roundups" 仍是主流格式，但必须按平台改 [13]；
- NBC News 平均 23s、CBS News 30s（2021 样本）[12]；
- Yahoo News：多数内容 <30s，配全字幕 [14]；
- 央视《联播一瞬》：开头 2 秒扔结果，时长严格压缩，剔除无效铺垫，复盘看 2 秒跳出率与 5 秒完播 [11]；
- 共青团中央抖音的传播研究发现「30 秒以内显著优于 60 秒以上」；浙江广电的复盘则提醒「不是越短越好，低于 7 秒容易被判无价值」[10]；
- AI/科技快讯类创作者配方：one claim + one proof point + one takeaway，20–35 秒 [15]；
- 2025 年 Metricool 短视频报告：平均观看时长降到 3.75s（同比 −20%）——第一屏决定一切，长度只对留下来的人有意义 [17]。

**对本账号的含义**：英文口播 2.5–2.8 词/秒、hook 4.5–5s、CTA 3–4s 是固定成本（`docs/content-pipeline.md` 的 hook 口径），因此 3 场 = hook + 1 个事实场 + CTA ≈ 16–20s，4 场 ≈ 22–28s。单点快讯的合理落点就是 **20–28s / 3–4 场 / 50–70 词**，而不是硬压 15s。

## 3. 落地建议（#1879 实现）

| 档位            | 体量   | 场次 | VO 词数   | 声明                                                                             |
| --------------- | ------ | ---- | --------- | -------------------------------------------------------------------------------- |
| 单点快讯短档    | 20–28s | 3–4  | 50–70     | `{ minScenes: 3, maxScenes: 4, maxVoiceoverWords: 70, maxDurationSec: 28 }`      |
| 默认短版        | 30–40s | 3–6  | 80–100    | 不声明（或 ≤40s / ≤100 词）                                                      |
| 长版（必须说明）| 45–70s | 5–8  | 100–175   | `{ maxDurationSec, maxVoiceoverWords, reason }`                                  |
| >70s            | 拆集   | —    | —         | `pt1` / `pt2` 或 `--long-form`                                                   |

选用判据：**只有一个「结果 + 一个证据 + 一个 takeaway」**（单点快讯）才走短档；需要第二组数字、对比或时间线 → 默认 30–40s；需要三条并列事实 → 长版（写 reason）。

护栏：

- `checkScenePlanJustification` 新增一条 WARN：`minScenes === maxScenes` 时提示「scenePlan 是闸门不是配额」——最近 12 包正是被这个锁死 6 场的写法顶到 40–49s。不升 FAIL 的原因：12-03～12-18 已产出的 12 个包要可复核，不为写法追溯失败。
- 3 场短档不受 `auditNarrativeArc` 约束（<4 场不适用，直接 pass）；4 场需声明 `arcRole`，并把 peak 放在 35–65% 区间（实测 5.5/5/7/4.5s 的组合 peak 在 63.6% 可过）。
- 无时长下限，`verify-video` 不区分 25s 与 40s 的 pass 口径。

## 4. 局限

- 新闻垂类数据来自 OpusClip 用户 clips（剪辑工具产物，天然偏短片段），不等于「纯原创新闻账号」的分布；Buffer 的全站数据包含所有品类。
- SocialBu 的完播分桶是自报且样本量未知，只用来验证方向，不进阈值。
- 本账号的 8 条历史数据（截至 11/13）只有 8.4s 平均观看 / 3.6% 完播，不足以对短档做 A/B 样本；上短档后应按条记完播与 avg watch（`pending-analysis` 台账）再决定是否扩量。
- 外部没有「AI 科技新闻号」的公开分档数据；20–28s 区间是从平台甜点（21–34s）与新闻短快讯区间（15–30s）夹出来的，属于编辑判断，不是定理。

## 参考来源

| #  | 来源 | 关键数据 | URL |
| -- | ---- | -------- | --- |
| 1 | `scripts/short-video/verify-video.mjs`（本地源码） | Duration 只查 70s 上限；注释 "no minimum, no pad-to-target" | — |
| 2 | `scripts/short-video/lib/render-subtitles.mjs`（本地源码） | `CONTEST_SHAPE` minDuration 30：仅竞赛投稿规格 | — |
| 3 | `docs/research/competitor-video-benchmarks-research.md`（本地） | 竞品 35 条：median 71.6s（p25 41.1 / p75 95.4），≤20s 仅 3 条；strict 54.8s | — |
| 4 | `scripts/short-video/output/analytics-conclusions.md`（本地，未入库，2026-11-13 快照） | 8 条有数据视频：median 播放 333、平均观看 8.4s、完播 3.6%、主要流失 1s | — |
| 5 | OpusClip — Best Time to Post News & Politics Content on TikTok (2026-04-02) | 231,623 条 news & politics clips 时长分布（15–30s 19.6%，30–60s 36.0% 等） | https://www.opus.pro/research/best-time-news-politics-tiktok |
| 6 | Buffer — Longer TikToks Get More Views (2025-03-17) | 1.1M 条：>60s 触达 +43.2% / 观看 +63.8%；10–30s 触达 256 vs 30–60s 302；分布 10–30s 33.7% | https://buffer.com/resources/longer-tiktoks-get-more-views-data/ |
| 7 | Socialinsider — TikTok engagement by video length | 2 分钟互动最佳、<15s 次之；观看量看总 watch time | https://www.socialinsider.io/blog/author/phoebe/rss/ |
| 8 | SocialBu — How Long Should TikTok Videos Be? (2026) | 自报完播分桶：<7s 32.1% … 15–25s 2.7%、25–60s 0.6% | https://socialbu.com/blog/ideal-lenghth-of-tiktok-videos |
| 9 | Statusphere — How Long Should Social Media Videos Be | 引 WIRED 2022：TikTok 内部推荐 21–34s；引 2.83M 视频分析：娱乐 18–31s / 教育 42–54s | https://brands.joinstatus.com/how-long-should-influencer-videos-be |
| 10 | 济南大学学报（社科版）— 主流媒体短视频传播力影响因素 | 共青团中央抖音：30 秒以内显著优于 60 秒以上 | https://journal.ujn.edu.cn/rc-pub/front/front-article/download/126884460/lowqualitypdf/ |
| 11 | 央视 象舞指数 —《联播一瞬》(2026-12-11) | 开头 2 秒扔结果；时长严格压缩；复盘看 2 秒跳出率、5 秒完播 | https://xwzs.cctv.com/2026/12/11/ARTIi4zkOcNYaCc1PKbfg8K5261211.shtml |
| 12 | Testing the waters: TikTok's potential for television news | NBC News 均 23s / CBS News 30s（2021 样本，检索命中页） | http://www.shturl.cc/05be6d739d75b46f50683c11dcc1b84e |
| 13 | Reuters Institute — Becoming bilingual (2025-05) | 电视新闻改 social 的短快讯：30–90s roundups | https://reutersinstitute.politics.ox.ac.uk/sites/default/files/2025-05/RISJ%20Fellows%20Project_Nevena_HT25.pdf |
| 14 | Web Content Development — Yahoo on TikTok | Yahoo News 多数内容 <30s，配字幕 | https://www.webcontentdevelopment.com/yahoo-on-tiktok-what-we-can-learn-from-this-brand-strategy/ |
| 15 | ReelsBuilder AI — Physical AI Short Form Video (2026-12-09) | AI 快讯：one claim + one proof + one takeaway，20–35s | https://reelsbuilder.ai/blog/physical-ai-video-playbook-turn-tech-news-into-viral-shorts |
| 16 | `scripts/short-video/__tests__/scene-rules.test.mjs`（本地，新增夹具） | 3 场/4 场 ≤70 词 ≤28s 全部 scene-data 门禁 0 fail | — |
| 17 | Metricool — State of Short Video Report 2025 | 平均观看时长 4.72s → 3.75s（−20%） | https://metricool.com/wp-content/uploads/The-State-of-Short-Video-Report-2025-ES.pdf |
| 18 | 浙江省广电 — 探索媒体短视频摄制的规律 | 「时长不是越短越好，<7s 易被判无价值」 | https://zjjcmspublic.oss-cn-hangzhou-zwynet-d01-a.internet.cloud.zj.gov.cn/jcms_files/jcms1/web3214/site/attach/0/1aac957d6f37448aac641e7496df2695.pdf |
| 19 | Reuters Institute — How Publishers are Learning to Create and Distribute News on TikTok (2022-12) | 出版商 TikTok 新闻实践总览；短视频对深度的约束 | https://reutersinstitute.politics.ox.ac.uk/sites/default/files/2022-12/Newman_How_Publishers_are_Learning_to_Create_and%20Distribute_News_on_TikTok.pdf |
| 20 | RJI 2026-03 — The New Tactics of TikTok Journalism | 10 家新闻编辑部的解释性短视频做法 | https://rjionline.org/wp-content/uploads/sites/2/2026/03/How-TikTok-is-Redefining-News-Kaia-Tran-March-2026-RJI.pdf |