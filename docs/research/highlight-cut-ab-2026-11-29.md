# 35–45s 精华剪辑配方与 A/B 设计（#1626，2026-11-29）

> **下游票**：#1637（发布实验：ERNIE 35–45s 精华版 L1 盲评 + 近题配对）；发布数据回填前不改变默认时长策略，也不新增全局时长门禁。

## 结论

- **配方已落地**：`lib/highlight-cut.mjs` + `scripts/short-video/highlight-cut.mjs` 把「删 specs、留 2 条正文 demo、压 benchmark/caveat/CTA」变成可执行的计划，而不是一段散文；计划用实测 TTS 语速推算，不再用写稿词数猜。
- **ERNIE 的肥尾被实测确认**：62.2s 里 benchmark + caveat + CTA 占 **43.8%**（27.2s），benchmark 单镜 19.7%、语速 1.62 w/s；三条 demo 合计只占 34.4%，语速 2.43 w/s。要砍的是尾，不是证据。
- **按票面「Horyuji + wuxia game」只留 2 条 demo 会掉到 28.9s**，低于 35s 下界；必须再留一条正文 demo（airport 8.1s）才落进 37.0s。票面的「2 条最强 demo」把 hook 算成了其中一条，这是本记录订正的第一处算术。
- **同题双版 A/B 在本账号不可跑**（`#1398` 的 L2 停止裁决：同稿两版 + 第二条 ≥48h → 时效衰减是系统性偏差，平台判重与观众重叠让初始流量池不对等）。本票的 A/B 方案改为三档：L1 盲评（可行）、近题配对试点（描述性，n≥6 才有 0.031 的 exact p）、主题级随机化（唯一有功效的设计，约 20 周）。不把 3 对同题当成能出显著性的实验。

## 1. 离线审计（真实 run）

数据源：`output/ernie-55-flash-preview/runs/r-20261129T024851-42a625/audio/scene-durations.json`（TTS 音频秒数）＋ 每 scene 0.5s 录制缓冲；成片容器实测 `62.20s`，scene 时间线 **62.03s**，差 0.17s 是尾部。

| id  | scene     | beat      | words | audio | clip  | w/s  | share |
| --- | --------- | --------- | ----- | ----- | ----- | ---- | ----- |
| 1   | hook      | hook      | 15    | 6.38  | 6.88  | 2.35 | 11.1% |
| 2   | specs     | specs     | 11    | 6.07  | 6.57  | 1.81 | 10.6% |
| 3   | airport   | demo      | 20    | 7.63  | 8.13  | 2.62 | 13.1% |
| 4   | engine    | demo      | 13    | 4.64  | 5.14  | 2.80 | 8.3%  |
| 5   | game      | demo      | 19    | 7.62  | 8.12  | 2.49 | 13.1% |
| 6   | benchmark | benchmark | 19    | 11.72 | 12.22 | 1.62 | 19.7% |
| 7   | caveat    | caveat    | 22    | 8.59  | 9.09  | 2.56 | 14.7% |
| 8   | cta       | cta       | 13    | 5.39  | 5.89  | 2.41 | 9.5%  |

全片 **132 词 / 58.03s 音频 = 2.27 w/s**。三条 demo 合计 21.37s（34.4%）、52 词（2.43 w/s）；尾段三镜 27.20s（43.8%）、54 词（2.10 w/s，按音频）。场景后半段（scene 5–8）占 **56.9%** 时间线；`longScenes` 只有 benchmark（12.22s ≥ 10s）。`slowBeats` 只有 benchmark（1.62 w/s），specs 1.81 w/s 也在低密度边缘。

读法：

1. **尾段不是「词多」，是「同一件事讲太久」**。benchmark 19 词用了 11.72s，比同样 19 词的 game（7.62s）慢 54%；caveat 22 词用了 8.59s，是信息密度正常的一段。压缩 benchmark 的收益最大。
2. **三条 demo 的密度最高**，砍它们损失的是证据而不是废话。票面「3 条 demo 被拉平」是编辑判断，离线数据不支持「demo 是时长元凶」。
3. **specs 是纯删项**：11 词 6.57s，只承担 14B/1M/Apache 三个事实；折一句进 hook 或 benchmark 即可。

## 2. 配方

机器可读定义在 `HIGHLIGHT_CUT_RECIPE`，CLI：

```bash
# 看配方
node scripts/short-video/highlight-cut.mjs --recipe

# 审计一个包（自动找 output/<slug>/latest.json 的 run；没有实测就用 2.0 w/s 兜底）
node scripts/short-video/highlight-cut.mjs --content <slug> --audit

# 生成 35–45s 计划（可 --demos 3,5 指定正文 demo；--map 2:specs 覆盖 beat 判定）
node scripts/short-video/highlight-cut.mjs --content <slug> --plan
```

配方骨架：

| beat      | 数量 | 硬约束                           | 做法                                                               |
| --------- | ---- | -------------------------------- | ------------------------------------------------------------------ |
| hook      | 1    | 首镜，前 3s 不动                 | 同素材、同开场句；只允许在 3s 后收短                               |
| demo      | 2    | 正文 demo，不含 hook             | 保留原声口播与素材；默认取口播信息量最大的两条，可用 `--demos` 改 |
| benchmark | 0–1  | 音频 ≤ 4.5s                      | 一个数 + 一个对照，或降为字幕一句；不上完整榜单                   |
| caveat    | 0–1  | 音频 ≤ 3.5s                      | 一句限制；166GB 这类体量事实若不影响结论就进 caption               |
| cta       | 1    | 音频 ≤ 5.0s                      | 一个 action，回扣 hook，不叠第二个 ask                             |
| specs     | 0    | 必须删                           | 最多把一个数字并进 hook 或 benchmark                               |
| other     | 0    | 不进骨架                         | 需要保留时用 `forceKeepIds`，但校验会报错                          |

时长算法：有实测音频时用 `plannedWords / 实测语速` 反推；没有实测时用 **2.0 w/s** 兜底（不是写稿用的 2.5 w/s——ERNIE 实测 2.27 w/s，2.5 会系统性低估）。每 scene 再加 0.5s 录制缓冲。词预算 85–100 只作 **advisory**：81 词的 ERNIE 计划估算 37.0s，按 2.5 w/s 会被误判为「太短」；duration 才是门。

ERNIE 的默认计划（`--plan` 输出）：

| id  | scene     | action   | words | clip |
| --- | --------- | -------- | ----- | ---- |
| 1   | hook      | keep     | 15    | 6.88 |
| 2   | specs     | drop     | —     | —    |
| 3   | airport   | keep     | 20    | 8.13 |
| 4   | engine    | drop     | —     | —    |
| 5   | game      | keep     | 19    | 8.12 |
| 6   | benchmark | compress | 19→7  | 4.82 |
| 7   | caveat    | compress | 22→8  | 3.62 |
| 8   | cta       | compress | 13→12 | 5.47 |

合计 **37.04s / 81 词 / 2 条 demo**，校验通过；唯一 warning 是 81 < 85 的词预算（advisory）。

两个对照方案，供下一轮盲评选：

- **票面「Horyuji + game」**：hook + game + 压缩尾 = **28.9s**，低于 35s 下界，不可作为 35–45s 版本。
- **三条 demo 全留**：hook + airport + engine + game + 压缩尾 = **42.2s / 94 词**，同时满足 35–45s 与 85–100 词。它保留全部证据，但把「3 条 demo 拉平叙事」这个编辑假设原样保留；默认仍按票面取 2 条，3 demo 版作为盲评对照，而不是默认。

## 3. A/B 设计

### 3.1 设计边界（先于方案）

`#1398` 的 2026-11-21 裁决已经判定：**同题双版 + 第二条 ≥48h 的有机配对在本账号结构性不可行**——时效衰减是系统性偏差，平台判重与观众重叠让两版初始流量池不对等；即使跑 20 对，读数也不可解释。`#1626` 票面的「3 对同题」不能按字面执行，否则重复一次已被裁决否定的设计。

### 3.2 三档方案

| 档 | 设计 | 能回答什么 | 成本 | 统计口径 |
| --- | --- | --- | --- | --- |
| **L1 盲评** | 同一批包各出 60s / 40s 两版，盲评 4 维（信息完整、节奏、可信、记忆点），≥2 位评分者 | 短版是否损失理解与可信度；值不值得进发布试点 | 每个包一次渲染 + 评分 | `experiment-review.mjs --analyze`；n<8 只出描述性结论 |
| **近题配对试点** | 6 对「同题材族、同星期/时段、同 hook 类型」的 60s vs 40s；不是同一事件 | 方向性信号；6/6 同向时 exact p=0.031 | 12 条发布，约 2–3 周 | `pairedSummary` + `pairedPermutation`/`signTest`；n=3 的 exact p=0.25，只能当描述 |
| **主题级随机化** | 每条正常发一次，按种子分 60s/40s；按题材分层 | 唯一有功效的因果估计 | `#1398` 估计：检出 +40% 需 20 条/臂，+28% 需 40 条/臂（≈20 周） | 分层配对或回归调整；预注册分析计划 |

**建议**：先做 L1 盲评（1 个包也能做，n=1 对 × 多评分者只作描述），再决定是否投入 6 对近题试点；不直接跳到 20 周随机化。

### 3.3 指标与裁决

- **主指标**：`avgWatchTimeSec`（绝对秒数）。缩短片长会改变完播率分母，完播率单指标不可裁决（`#259`/`#263` 已裁）。
- **共同主指标**：`totalPlayTimeSec`（views × avgWatchTimeSec）——它同时吃观看深度和分发量；但 views 受流量池影响，必须和 `videoViews` 一起报，不能单独宣称「总观看时长提升」。
- **次要**：完播率、2s/3s 留存、shares/saves、follower conversion。2s/3s 留存用于检查「短版是否只是把流失点前移」。
- **护栏**：views/impressions 不得显著低于对照；若短版 avgWatchTime 升、views 降，按总播放时长和涨粉裁决，不按单一比值。
- **决策规则**：6 对里至少 5 对同向才进入「候选策略」；6/6 同向才可报 exact p=0.031。未达则明确写「缩短不成立/证据不足」，不设默认时长，不做门禁。
- **预注册**：配对表、指标、排除规则（异常流量、审核延迟）、分析脚本版本在看到数据前写进 `experiments/highlight-cut-1626/experiment.json`；未预注册的对比只作探索。

### 3.4 数据缺口

- 现有 `tiktok-video-details-*.json` 不含视频时长字段；分析时必须用 `runId → video` 映射回 run 的 `manifest.json` 或成片 ffprobe，不能只手抄标题。
- `analytics-export.json` 的 `avgWatchTime` 多为 null；A/B 前要先确认 CSV 导出包含该列，否则主指标无法算。
- 发布回执/`publish-log.jsonl` 能把 `videoId` 绑到 run，是本实验的连接键；先在 1 条试点上验证这条链，再跑 6 对。

## 4. 未验证与限制

- **没有渲染 40s 版本，也没有发布数据**：本记录完成的是离线审计、配方、计划与 A/B 设计，符合票面「无法发布时至少完成离线审查和 A/B 方案」的验收；真实留存结论待发布回填。
- **词预算 85–100 与实测语速不一致**：2.27 w/s 下 37s 约 84 词，81 词的 ERNIE 计划是正常的；把词预算当硬门会误杀。已在 CLI 里降为 advisory。
- **「2 条最强 demo」的算术**：票面把 hook 的 Horyuji 算进 2 条 demo；按正文 demo 计，2 条正文 demo 才落进 35–45s，1 条只有 28.9s。下一轮盲评要同时测 2-demo 与 3-demo 两版，避免把「少一条 demo」误当成长度效应。
- **L1 盲评未执行**：需要先渲染短版；渲染与发布走内容管线 HITL，不在本 session 自动执行。

## 5. L1 执行状态（2026-11-30）

短版已按 §2 配方渲染，L1 包已就绪，等待评分者；未发布，无留存结论。

- **成片**：`ernie-55-flash-highlight` 39.4s / 81 词 / 6 镜，run `r-20261129T133047-f811e2`；verify 0 error / 0 warning，preflight 67 PASS / 0 WARN / 0 FAIL。39.4s 落在 35–45s 带内，比 37.04s 计划长 2.4s；按 2.27 w/s 的实测语速，81 词本身就把下界顶到约 36s。
- **预注册**：`scripts/short-video/experiments/highlight-cut-1626/experiment.json`（在看评分前写入）。L1 的维度、配对与媒体路径在同一文件；6 对近题试点的配对规则、主/次指标、排除规则一并登记，但发布仍需逐次 HITL 批准。
- **盲评工具**：`experiment-review.mjs` 支持视频配对（`{ "video": ... }`）与逐实验维度；`key.json` 存维度，`--analyze` 按同一组维度出描述性报告。HTML 里两条片子左右随机、同页可播。
- **包**：`output/experiments/highlight-cut-1626-review/index.html`（`key.json` 同目录，勿给评分者）。重建命令在 experiment.json 的 `l1.packetCommand`；媒体路径相对该文件解析，清了 `output/` 后需先按配方重渲染。
- **状态**：awaiting ≥2 raters。1 对 × 2 人只够看方向与评分者一致性，不产生 p 值；6 对试点与发布未启动。
- **仍未做**：3-demo 42.2s 变体（§4 的混杂控制）未渲染，登记为后续；本轮只回答「2-demo 39.4s vs 62.2s 控制」。
