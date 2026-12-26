# Video Script Writing Guide — 短视频脚本写作指南

> **创建于**: 2026-08-13. 2026-08-27 大改：S.T.A.R.T. 定为主框架，AI Outline 降为 HITL 工具输入，新增叙事字段 `narrativeRole`/`retentionMechanism` + W7/W8/W9 自动验证。
> **被引用**: `docs/content-pipeline.md` Stage 3 Step 2-5
> **研究依据**: `docs/research/short-video-script-writing-best-practices.md`（15 源）；数据镜头与包级弧线的外部证据分级见 `docs/research/information-design-evidence-2026-11.md`（#1398）。

---

## 何时用这个文档

Agent 在 Content Pipeline 的 Stage 3 中写或改 scene-data 时按此文档操作。不适用于渲染引擎/模板/管线代码修改——那些走 Substantial Implementation Workflow。

**触发词**：用户说"写脚本"、"改脚本"、"优化 scene-data"、"重写 voiceover"、"脚本不好"

---

## Step 1: 确认前置条件

- Stage 0 素材已就绪（用户素材 + 互联网全文）
- `scene-rules.mjs` 和 `scene-templates.mjs` 的硬性规则已理解（hook 必须有 bigNumber 或 hookText，CTA 必须有 action 等）

---

## Step 2: 确定叙事类型

根据素材内容选择叙事结构：

| 内容类型          | 叙事结构                                                 | 适用场景                     |
| ----------------- | -------------------------------------------------------- | ---------------------------- |
| **深度分析**      | 钩子 → 共情 → 获得感 → 升华                              | 技术解读、行业趋势、战略分析 |
| **突发新闻**      | 事实冲击 → 背景 → 影响 → 下一步                          | 融资、发布、人事变动         |
| **政策/治理新闻** | 事件 → 账本 → 反应 → 一次证据 → 机制 → 措施 → 待验证问题 | 监管会议、执法通报、平台治理 |
| **数据对比**      | 数字冲击 → 对比 → 解读 → 结论                            | 定价、性能、市场份额         |
| **争议事件**      | 钩子 → 各方观点 → 核心矛盾 → 可能走向                    | 基准测试争议、安全辩论       |

政策/治理新闻使用 News-spine mode；完整规则见 `short-video-pipeline` Skill → News-spine mode。

---

## Step 3: 用 S.T.A.R.T. 框架搭建骨架

### 三层叠加模型

**S.T.A.R.T. 5 段为主框架**（15 源验证的创作者社区共识）。留存引擎为微观机制，在特定 scene 强制插入。AI Outline 为 **opt-in 工具输入**（默认不启用，仅用户显式点名时使用），用户从手机端拿到后按消费映射表（见下方）消费。

**AI Outline 是工具输入，不是结构参照**。Agent 按 S.T.A.R.T. 5 段设计 scene，opt-in 时可从 AI Outline 输出中提取内容建议填充到对应段。

### S.T.A.R.T. 5 段概览

| 段     | 名称      | 时间   | 职责                                                             |
| ------ | --------- | ------ | ---------------------------------------------------------------- |
| S      | Stop      | 0-5s   | Hook：shocking number / contradiction / curiosity gap / question |
| T      | Tease     | 5-8s   | Open loop：开始一个想法，不结束它                                |
| A      | Authority | 8-20s  | 引用源、数据，建立权威                                           |
| R      | Relay     | 20-50s | 揭示答案、高潮、pattern interrupt                                |
| T-Tell | Tell      | 收尾   | CTA：具体、回扣 Hook                                             |

> 时间列按 60s 片长给出参考比例；实际时长默认按 30–40s 短版缩放（用户裁决 2026-12-03），不填充到 60 秒；45–70s 的长版必须在 `meta.scenePlan` 写 `maxDurationSec` + `reason`，超过 70 秒拆集。S 段的 0-5s 是 **VO 目标带**——实测 VO 可在 4.1–6.6s（成片 clip 另加 0.5s 录制缓冲）；T 段起点跟着 hook VO 结束走，不按表内秒数硬切。
>
> **单点快讯短档（2026-12-18，#1879；2026-12-26 词数上限 70→54）**：只讲一个结果 + 一个证据 + 一个 takeaway 的新闻，走 **20–28s / 3–4 场 / 50–54 词**（`scenePlan: { minScenes: 3, maxScenes: 4, maxVoiceoverWords: 54, maxDurationSec: 28 }`）。实测口播约 2.1 词/秒，28s 装得下约 54 词；成片实测超过声明上限会被 `verify-video --tiktok` 直接 FAIL（2026-12-26 起）。这一档只保留 **S（hook）→ A/R（1–2 个事实场）→ T-Tell（CTA）**；不单设 Tease 或 Pattern Interrupt 场。S.T.A.R.T. 五段在这档里是角色标签，不要求五段各占一场。

### AI Outline 消费映射表

> **默认不启用**（2026-09-10 用户裁决）：AI Outline 是 opt-in 工具——仅当用户在对话中显式点名（如"用 TikTok AI Outline"）时才进管线。本表只在 opt-in 后消费；默认路径 Agent 直接按 S.T.A.R.T. 设计，无此表。

用户在手机端跑完 AI Outline 后，将输出抄回给 Agent。Agent 按下表消费：

| AI Outline 段           | S.T.A.R.T. 对应  | 消费规则                                      |
| ----------------------- | ---------------- | --------------------------------------------- |
| Intro suggestions       | S — Stop         | Hook 候选：对比 Agent 自己写的 hook，取更优者 |
| Core talking points     | A — Authority    | 筛选最相关 2-3 个点，指导 S3-S4 内容          |
| Highlight moment        | R — Relay (前半) | 确认 Peak scene 位置                          |
| Climatic build          | R — Relay (高潮) | 参考 S6-S7 情绪递进设计                       |
| Engagement-driven outro | T-Tell           | 参考其 CTA 角度，指导最终 scene voiceover     |

Title 和 Hashtags 直接取用（经过品牌一致性检查后）。默认（未 opt-in）时 Agent 自行按 S.T.A.R.T. 设计。

### Scene 模板（60s 长版 10-12 个 scene；默认短版取 4–6 场；单点快讯短档取 3–4 场）

以 S.T.A.R.T. 5 段为骨架。每个 scene 填写 `narrativeRole`（声明 S.T.A.R.T. 角色）和 `retentionMechanism`（声明留存机制）。留存机制只在特定 scene 叠加。默认 30–40s 短版与 20–28s 单点快讯短档不照抄这 10–12 个场次，按故事脊线取需要的场。

**字段说明**：

- `narrativeRole`: 枚举 `"S"` | `"T"` | `"A"` | `"R"` | `"T-Tell"`。声明此 scene 在 S.T.A.R.T. 中的角色。
- `retentionMechanism`: 枚举 `null` | `"open-loop"` | `"pattern-interrupt"` | `"loop-closure"` | `"curiosity-gap"` | `"approaching-closure"`。声明此 scene 的留存机制。

两个字段都是**可选的**——旧 scene-data 不填不影响渲染。新写的 scene-data 应该填。`verify-video.mjs --pre` 的 W7/W8/W9 以**编辑建议**口径检查这三项（`🧭 Editorial Suggestions`，不阻断渲染，#763）。

#### 包级弧线：`arcRole`（E/I/P/R，#1398）

`narrativeRole` 继续管 S.T.A.R.T. 的留存机制，不要拿它兼职数据视频弧线。数据镜头多的包另写 `arcRole`，取值 `"establisher"` / `"initial"` / `"peak"` / `"release"`：

- 全包**恰好一个** `peak`，按含 0.5s 录音缓冲的成片时长算，落在 35–65%。
- 包里只要有图表，至少一个图表镜要排在 `peak` 之前，或 `peak` 本身就是图表——证据先于 payoff。
- hook 镜是 `establisher`，收尾 CTA 是 `release`；中段用 `initial`。
- 旧包只有 `narrativeRole` 时，门禁给一条 fail（S/T/A/R 不编码 peak），不会自动把 `R` 当 `peak`。
- `attention.cue` 每镜最多一个；连续 3 个信息镜共用同一 `visualType:layout` 时 FAIL（2026-12-03 升级），preflight 直接阻断。`narrative-arc` 也升 FAIL（2026-12-03），弧线不合格同样阻断。

几何、图型和「何时用原生图表」见 `docs/conventions/visual-design-loop.md` → 原生信息图表；作者 API 见 `docs/specs/spec-information-layout-v2.md`。

#### Scene 1: Stop（S — Stop）

- **narrativeRole**: `"S"`
- **留存机制**：埋下 open loop 的种子（暗示有更深层的东西）
- **素材要求**：冲击力强的背景图/视频（公司 logo、产品画面、标志性场景）。Hook 媒体逐包人工策展：直接把文件绑定为 `scene.media`（见下文 Hook 媒体策展）；不要用 `assetNeed`——asset-sourcer 结构上跳过 hook
- **voiceover**：约 12 词（目标 4.5–5s，按 2.5 词/秒；可接受约 11–16 词，口径见 `docs/content-pipeline.md` →「hook 时长口径」）。从 4 种 hook 公式中轮换选择（见 Step 5）
- **visualType**: `"hook"`
- **时间**：0-5s（VO 目标带；实测带 4.1–6.6s，clip 另加 0.5s 缓冲）

#### Scene 2: Tease（T — Tease）

- **narrativeRole**: `"T"`
- **retentionMechanism**: `"open-loop"`（强制）
- **留存机制**：**open loop（强制）** — 开始一个想法，不结束它。闭环在 Scene 8-9 才关闭
- **素材要求**：与 Scene 1 形成对比的背景图（时间线、事件截图、对比画面）
- **voiceover**：≤15 词。必须包含一个未解悬念
- **visualType**: `"narrative"`
- **时间**：5-8s（起点跟 hook VO 结束走，不按秒硬切）

#### Scene 3-4: Authority（A — Authority）

- **narrativeRole**: `"A"`
- **留存机制**：curiosity gap — 暗示但不揭露全部
- **素材要求**：数据可视化素材（图表、数字截图、官方文件截图）。引用源 logo。素材需求写入 scene 的 `assetNeed` 字段（如 `assetNeed: "data chart or source screenshot"`）
- **voiceover**：≤25 词/scene。每句承载一个想法
- **visualType**: `"narrative"`
- **时间**：8-20s

#### Scene 5: Pattern Interrupt（留存引擎独立机制）

- **narrativeRole**: `"R"`（属于 Relay 段，但功能是中断）
- **retentionMechanism**: `"pattern-interrupt"`（强制）
- **留存机制**：**pattern interrupt（强制）** — 突然的问题、语调转换、视觉矛盾
- **素材要求**：与前几个 scene 视觉风格反差的素材（从数据切到人物、从严肃切到轻松）
- **voiceover**：3-5 词 punch line
- **visualType**: `"narrative"`（badge 标注 `"PATTERN INTERRUPT"`）
- **时间**：20-30s

#### Scene 6-7: Relay — 揭示答案（R — Relay 前半）

- **narrativeRole**: `"R"`
- **留存机制**：approaching closure — 观众感到答案要来了
- **素材要求**：产品演示截图/视频、功能画面、实际操作 GIF。**必须有视觉证据**。素材需求写入 scene 的 `assetNeed` 字段（如 `assetNeed: "product demo screenshot or GIF"`）
- **voiceover**：≤25 词/scene
- **visualType**: `"narrative"`
- **时间**：30-42s

#### Scene 8: Peak（R — Relay 高潮）

- **narrativeRole**: `"R"`
- **留存机制**：接近闭环——观众知道答案即将揭晓
- **素材要求**：最具冲击力的数字/画面/对比。这是全片情绪最高点
- **voiceover**：最短句、最重击的措辞。≤15 词
- **visualType**: `"narrative"`（badge 标注 `"PEAK"`）
- **时间**：42-50s

#### Scene 9: Loop Closure（留存引擎收尾）

- **narrativeRole**: `"R"`
- **retentionMechanism**: `"loop-closure"`（强制）
- **留存机制**：**loop closure（强制）** — 引用 Hook 中的关键词/数字，但赋予新含义
- **素材要求**：与 Hook 场景呼应的素材（同一主体的不同角度、时间线收束）
- **voiceover**：≤20 词。必须引用 Hook 中的关键词或数字
- **visualType**: `"narrative"`（badge 标注 `"LOOP CLOSURE"`）
- **时间**：50-55s

#### Scene 10: Tell（T-Tell）

- **narrativeRole**: `"T-Tell"`
- **留存机制**：如可能，用 loop-closure 式 CTA（制造重看冲动）
- **素材要求**：品牌 bar（自动渲染，无需手动指定）
- **voiceover**：≤15 词。从 3 种 CTA 公式中选择（见 Step 6）
- **visualType**: `"cta"`
- **时间**：随片长自然收尾（不填充）

#### 数据镜头的写法（#1398）

当 scene 用 `layout: "chart"` + `scene.info` 时，画面和数据由 `info.data` 决定，文案要做的是「把观众的眼睛带到同一个点」：

- **VO 点名一个锚点**：至少说出一个数据标签或数值（如 "from 35 to 50 billion"）。只说 "this chart shows the trend" 会让图表和旁白各说各话。
- **时间窗要说出来**：声明了 `info.time`，VO 就要出现对应年份或月份（如 "between January and July"）；不说就删掉 `time`，不要留一个旁白没有的声音。
- **屏上文字写读法**：`texts.label` 是标题/claim，`texts.subtext` 是一句读法（含关键数值），`texts.source` 是来源；三者都不是装饰。
- **一个 highlight**：高亮只给 VO 正在强调的那个点；其他 mark 保持中性。高亮两个等于没有高亮。
- **不要假精度**：数据是相对指数就写相对指数（`unit: "%"` 或 `INDEX`），不要把 100/50 说成精确的百分比下降。
- **不必自己写图表 spec**：关系→图型、零基线、标签上限、`clean` / `terminal` 面板都由 `lib/info-grammar.mjs` 和设计文档约束；写稿只负责数据、单位、claim 和读法。

`checkChartClaimAgreement` 是 FAIL：VO/屏上文字找不到锚点、时间窗没被点名、K 线 pin 没写单位/窗口会阻断渲染。写稿阶段就把锚点写进去，不要留到 HITL 再解释。

### 画面描述合同（锚点 / 动作 / 结果，#529）

写每个 scene 的 `assetNeed` 或视觉描述时，先回答三问，再写文案：

1. **锚点**：观众第一眼看到的具体对象是什么（实体、文件、界面、人物或一组可读的关系）。
2. **动作**：这个对象发生了什么变化（状态、空间或关系的变化）。
3. **结果**：这一拍结束时，观众得到什么可读的结果。

抽象隐喻可以用，但必须由立即可读的对象、关系、状态或空间变化承载；只有抽象材质、能量线或巨型文字的构图不成立。三问是写稿侧自检，不是新的机械门禁；渲染侧仍由既有 preflight 与媒体门禁负责。

> 来源：#529 R6②（`erduo1998-cell/erduo-broll-loop-engineering` 的「画面理解合同」，MIT，读思路档）。研究依据见 `docs/research/agent-video-skills-180-screening-2026-09.md` §R6.2。与 #733 的镜头配方卡、#735 的量化验收闸门分属写稿、分镜、渲染验收三层；渲染侧现有机械门禁仍是 preflight 与媒体门禁。

### Grounding 规则

每个概念必须先被 grounded（在之前的 scene 中建立），后面的 scene 才能引用它。维护一个 grounded concepts 列表：

```
Grounded after Scene 1: [Doubao, 382M users]
Grounded after Scene 2: [+ open loop: "why merge Feishu"]
Grounded after Scene 3: [+ Doubao Work capabilities]
...
```

如果某个 scene 引用了未 grounded 的概念，要么在前一个 scene 加 grounding，要么把它移到后面。

---

## Step 4: 应用写作风格规则

| 规则                     | 怎么做                                                        |
| ------------------------ | ------------------------------------------------------------- |
| **Write for the ear**    | 缩写（don't, can't, it's）、句子片段、口语化                  |
| **Acronyms spelled out** | 缩写/机构名首现写全称，再接简称：`National Public Radio, NPR` |
| **短句**                 | Hook 见 Scene 1 的目标带（4.5–5s）；body ≤25 词（一口气）     |
| **Vary line length**     | 在 15 词的 context 行之间插入 3-5 词 punch line               |
| **No hedging**           | 删除 maybe, sort of, kinda, perhaps                           |
| **No written openers**   | 不以 "In this video," "Today we'll" 开头                      |
| **One idea per line**    | 每个 VO 行只承载一个想法                                      |
| **No em-dashes**         | 不用 em/en/double dashes                                      |
| **No AI vocabulary**     | 不用 leverage, delve, utilize 等                              |

> **缩写首现写全称（2026-12-18 用户裁决，2026-12-26 收紧）**：voiceover 与 on-screen `texts` 里的全大写缩写，必须在它**第一次出现的同一场或更早的场次**里给出全称（按首字母匹配，跳过 of / and / the；`U.S.` / `N.R.T.A.` 这类点号写法也算）。US、AI、CEO、IPO 等常识缩写和月份缩写走白名单；品牌名、型号名、地名（如 `RHODE`、`KIMI`）这类不是缩写的全大写字必须显式写进 `meta.acronymExemptions`，`meta.keyEntities` 和正常大小写提及不再自动豁免（此收紧从 2026-12-26 创建的包生效，12/18–12/25 的已交付包保留旧逻辑避免回退失败）。preflight `Acronyms spelled out on first mention`（`checkAcronymFullName`）对 `createdAt >= 2026-12-18` 的新包 FAIL；旧包不追溯，`meta.acronymFullNameGate: true` 可主动启用。官方英文全称与缩写首字母不一致时（如 CNNIC → China Internet Network Information Center）写 `meta.acronymFullNames` 声明映射；声明后门禁强制全称在首现场或更早出现，不能靠 `keyEntities` 或 `acronymExemptions` 跳过。

> scene-rules.mjs 已强制部分规则。此处补足 scene-rules 未覆盖的写作风格。

---

## Step 5: 优化 Hook

从 4 种 hook 公式中**轮换使用**（不要只用 shocking number）：

| 公式                | 模式                                 | 我们的领域示例                                                               | 适用内容类型 |
| ------------------- | ------------------------------------ | ---------------------------------------------------------------------------- | ------------ |
| **Shocking Number** | "[大数字] + [意外语境]"              | "$10B for AI. Not e-commerce. Not logistics. Just AI."                       | 数据驱动     |
| **Contradiction**   | "[X] 发生了，但 [X 的反面] 也是真的" | "382M users. Daily revenue under $140K."                                     | 反转/争议    |
| **Curiosity Gap**   | "别急着 [常见行为]，先看 [这个]"     | "Don't dismiss Chinese enterprise AI until you see what ByteDance just did." | 产品/分析    |
| **Question**        | "如果 [假设] 是错的呢？"             | "What if China's biggest AI bet isn't a model at all?"                       | 哲学/分析    |

> 表中示例是**句式原型**，不是时长模板：用前按 4.5–5s（约 12 词）重写；短例（如 9 词的 "$10B for AI…"）要补到目标带。完整口径见 `docs/content-pipeline.md` →「hook 时长口径」。

### 句子族优先级（#1231）

落稿时**首句至少命中一个头族**：`规模 / 最高级锚点`、`数量锚点`、`just + 事件`。`第二人称 / 祈使` 与 `反共识 / 否定` 可叠加；`提问式` 降级，只有同句带数字/规模锚点时才成立；`强度词` 只作点缀，必须有具体事实兜底。完整命中数、时长口径与验证方式见 `docs/content-pipeline.md` →「Hook 文案句式（写稿规范，#278）」的「首句句子族优先级」与「hook 时长口径」；机检只报编辑建议（`checkHookSentenceFamily` / `checkHookDuration`）。

### Hook 正反面校准表（#752）

**口径**：判据来源是**人工裁决**（#244 三轮 A/B 实听 + 陌生观众自足性），播放量只作**入选门槛**，#259 的 0:01 留存落点只作**回收对照**（该口径下我方无正例）。逐条「为何算好」按评审端轴 1–3 拆解（#752）；轴 4（首句句子族与时长，#1231）见下方「词数口径」——历史样本只作句式参照，不回溯改判。

**机检提醒（照抄前必读）**：`checkHookCompellingElement`（`scripts/short-video/lib/scene-rules.mjs`）要求 hook VO 命中 `NUMBER_PATTERN`（阿拉伯数字）或 `STRONG_WORD_PATTERN` 强词表之一；两个常量的唯一来源是 `scripts/short-video/lib/tiktok-rules.mjs`（该模块自述为规则内容 SSOT），**词表与正则不在此重抄**。该检查自 #763 起只进 `🧭 Editorial Suggestions`（advisory，不阻断），且它只判「含数字/强词」——孤立数字如 `9` 也能过，**不能当作 hook 合格的证据**；合格判定走 `docs/content-pipeline.md` → Hook 合格判据（#752 四轴；轴 4 由 #1231 增补）。#1231 另加两条同层建议：`checkHookSentenceFamily`（首句句子族）与 `checkHookDuration`（TTS 实测秒数或写稿词数预估）。本表正例校准的是**句式与轴 1–3 质量**，不是机检合规——下表 `机检` 列逐条标注，口径是跑真门禁所得；轴 4 见下方「词数口径」。

#### 正面基准 · 内部已验证（#244，2026-09-13 HITL 实听）

| 样本                                              | 原始 take 文本                                                                                                                  | 轴 1–3 拆解                                                                                                                                                                                                        | 机检                                                                |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| **303**（胜出，用户裁决「情感充沛很多」）         | DeepSeek just dropped a bombshell! V four point one Flash — brand new architecture, native multimodal. This changes everything. | 轴1 首分句 5 词即落 "bombshell"（冲突先于对象）；轴2 **N/A**（无度量数字）；轴3 锚点词 = 模型名，与 hook 屏上 `subject` 同指。非轴补记：「brand new architecture」与上代形成对照（对照质量，非数字锚点，不计轴 2） | ✗ 无阿拉伯数字（"V four point one" 为拼写）、"bombshell" 不在强词表 |
| **405**（疑问句，多内容泛化最佳；整体仍不如 303） | What if one GPU could run a world model for 1.3 billion people? Ant Group just proved it. In real time.                         | 轴1 首分句 13 词，但前 3 词已抛假设冲突；轴2 "1.3 billion people" 自带体量反差，第二句给主体；轴3 三拍短句，屏上焦点可同步                                                                                         | ✓ 含 "1.3"                                                          |

**落地改写（必读）**：303 原始 take 文本有两处机检风险——含 `—`（`checkNoEmDashes` 对 em/en/double dash 是 fail）且无阿拉伯数字/强词（见上表）。落地版把版本号写回**阿拉伯数字形式**（TTS 朗读形式由管线 Step 0.6 从版本号派生，不需要在 voiceover 里拼写）并按 #278 降级规则用句号切分：

> DeepSeek just dropped a bombshell! V4.1 Flash. Brand new architecture, native multimodal.

（断句切分的听感**未经复核**——要确认节奏按 #278 的方式实听对比。）

**词数口径（#1231 已裁决）**：旧的「Hook ≤10 词」写法作废。hook 总长按 **4.5–5s** 目标（可接受 4.1–6.6s）换算，词带与验证方式见 `docs/content-pipeline.md` →「hook 时长口径」。303（18 词 ≈ 7.2s）与 405（21 词 ≈ 8.4s）是**句式张力**的参照，不是时长模板——两者都超出可接受带；沿用它们的「提问 + 数字锚点」形状时按目标词带重写。首分句仍不设词数阈值（见 `docs/content-pipeline.md` → Hook 合格判据）。

#### 正面基准 · 外部（#300，2026-10-17 抓取快照；样本 = 各账号播放量 Top 5）

| 账号（档位）                     | 原文（ASR 首段）                                                                                          | 句子族            | 轴 1–3 拆解                                                                                                                                                                                     | 机检             |
| -------------------------------- | --------------------------------------------------------------------------------------------------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| `maverickgpt`（prompt 教程）     | China just dropped an AI model that beats GPT-5 on almost every benchmark, and nobody's talking about it. | `just` + 事件     | 轴1 首分句 13 词，但 "beats GPT-5" 即冲突；轴2 **N/A**（无度量数字）；轴3 首帧真人对镜口播，与口播锚点同指。非轴补记：对手名（GPT-5）即参照系，非数字锚点，不计轴 2                             | ✓ 含 "GPT-5"     |
| `kanekallaway`（科技新闻、分屏） | Elon is now creating the biggest building in human history, the TerraFab.                                 | 规模 / 最高级锚点 | 轴1 "biggest building in human history" 先于主体名落地；轴2 **N/A**（无度量数字）；轴3 首帧分屏（Elon 舞台 + 口播），画面与口播同指。非轴补记：最高级（biggest…in history）即参照系，非数字锚点 | ✗ 无数字、无强词 |
| `kanekallaway`                   | This is the most insane tech company in the world, ASML.                                                  | 规模 / 最高级锚点 | 轴1 悬念前置（"the most insane"）再给主体；轴2 **N/A**（无度量数字）；轴3 首帧是芯片特写而非人像——**吸收其句式，不要照搬首帧策略**（首帧策略归 #299）。非轴补记：最高级即参照系，非数字锚点     | ✗ 无数字、无强词 |
| `sineadbovell`（科技评论、口播） | What's a professor to do to, like, I don't know, prevent cheating?                                        | 提问式            | 轴1 疑问句开场，冲突藏在「提问者无解」里；轴2 **N/A**（无度量数字）；轴3 首帧真人出镜说话                                                                                                       | ✗ 无数字、无强词 |

**取证边界**：原文 = 各条 ASR 首段，取自 `scripts/short-video/output/competitor-benchmarks/analysis/<账号>/<videoId>.asr.json`（gitignored 不入库）。**该目录是唯一带 ASR 侧车的目录**——`analysis-recompute/` 只有修复后的分析记录、无 ASR 文本；两目录按 `docs/research/competitor-video-benchmarks-research.md` §10 的「勿混用」纪律分工：**数字类结论**出自 `analysis-recompute/`，**ASR 原文**出自 `analysis/`。本表四条（`7580410789442440479` / `7676104609177423134` / `7666090654434413855` / `7276858408584727838`）与已知坏记录 `7599711388939980063` 无关（后者在 `analysis/` 仍是 `error: unparseable-json`，本表未引用）。句子族归类取自 §10.2（该节实例为**节选**，故与 ASR 首段并非逐字相同；族名含「锚点」二字是 §10.2 的用词，与轴 2 的「数字锚点」不是同一概念）。播放量同为抓取快照。账号赛道归属的完整校验归 **#748**（本表 4 条取自 #300 的 AI 六号，不在已落盘 5 条非赛道样本内）。

#### 反面教材（Anti-Patterns）

| 反例                                                                           | 文本                                                                                         | 病在哪                                                                                                                       | 按轴 1–3 改写                                                                 |
| ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| **302 原文案**（#244 R2 裁决「只是快了」：同 instruct、同语速下听着仍慢）      | DeepSeek just dropped V four point one Flash, with a new architecture and native multimodal. | 轴1 首分句是「发布 + 对象」顺叙，冲突没落地；轴2 **N/A**（无度量数字——「new architecture」无对照物属对照质量问题，不计轴 2） | 同上方 303 落地改写（先落冲突、版本号写阿拉伯数字形式，两处机检风险一并解决） |
| **平静陈述句开场**（#278 明令不满足）                                          | 泛指：`X 公司今天发布了 Y 模型`                                                              | 轴1 铺垫先行，1.5s 内无冲突                                                                                                  | 结果先行：把 Y 的反常之处提到第一句                                           |
| **续集式钩子 / 不自足**（Step 0 hook 预览门禁拦下的那一类，见 Stage 3 Step 0） | 泛指：承接上一条的数字/悬念，陌生观众缺前置                                                  | 陌生观众听不出「发生了什么」                                                                                                 | 本包自足：hook 只由本包素材支撑；跨包引用需用户显式授权（Stage 3 Step 0）     |
| **裸报大数字无锚点**（#278 硬性要求 1 的反面）                                 | 泛指：`它训练用了 10T tokens`                                                                | 轴2 绝对量无参照系                                                                                                           | 补锚点：10T tokens, twice what GPT-5 used.                                    |

## Hook 媒体策展（#299）

Hook 媒体是**逐包人工策展**，不靠通用搜源（`asset-sourcer` 结构上跳过 hook）。每条视频的 hook 封面必须对应本集主题（公司/产品/事件）：优先官方主视觉、模型海报、真页面截图；其次暗调、高对比、有动势的库存图/视频。

**绑定配方**：把选定文件放进 `scripts/short-video/content/{slug}/assets/`，scene 1 写 `layout: "media-led"`（图片/视频同一形状），`media` 里 `fit: "contain"`：

```js
layout: "media-led",
media: {
  type: "image",          // 或 "video"
  path: "assets/<file>",  // 相对 content/{slug}/，不是全局 assets/
  source: "<出处>",       // 归因；缺失 preflight 与最终 gate 都会 WARN
  animation: "ken-burns",
  fit: "contain",
}
```

预绑定的 `media` 优先，且不会被自动补位覆盖。

**开场顺序（#1542 + #1621）**：包内只要绑定了 motion clip，第一段必须出现在 scene 1–2，且不得排在静图之后；hook 直接使用该 clip 的整段或 0.5–1.5s teaser（完整 demo 只在装不下时长时留后段）。同一 claim 同时有 video 和 image 证据时 video 先上，静图作补充；第一个媒体场景优先动态素材。确实不能前置时在 `meta.mjs` 写 `assetOrderReason` 或 `hookVisualPriorityReason`（剧透 / 事实不匹配 / 版权或原声限制）；MRL-2 只报 editorial，不阻断渲染。

**可读性**：素材不再压暗，也没有 `overlay` 字段可写。文字要么放在独立文字带/实色面板上，要么不与素材同框。`fit` 只接受 `cover`（正文缺省）与 `contain`（`fill`/`none`/拼错值 preflight FAIL）。**hook 里会渲染的素材（图片/视频）必须 `layout: "media-led"` + `fit: "contain"`（2026-11-25 规则，2026-12-01 扩到静图，#1661）**：hero-center 的文案块、证据卡、fullscreen、以及 media-led 的 `cover` 都会让文案或烧录字幕压在画面上，`Hook media overlay` 在预检与 final media gate 直接 FAIL；纯文字 hook 写 `media: null`。正文的 `fit` 不再决定 hook：hook 一律 contain，正文按自身声明走（#963 的「hook 与正文同构」自 #1661 起作废，正文口径见 `docs/media-asset-management.md` → 第三方横屏素材的默认构图）。不要设置 `mode: "fullscreen"` 来让大字压住满屏素材：fullscreen 只用于「整屏画面 + 只有 source 标注」的拍。

**素材库现实**：`scripts/short-video/assets/` 是全局库（约 275 文件 / 297MB，含暗调通用背景），但 `catalog.yml` 目前只有 7 条、RAG 只能搜到这 7 条。完整素材库与索引是 #310，不在本票范围；手工挑图时按文件名浏览、打开确认，不要假设 RAG 能搜到。

**开场视觉优先级（#1542）/ 素材排序（#1621）**：包里有 motion clip 时，第一段必须落在 scene 1–2，且静图不得排在它之前；hook 直接使用该 clip 的整段或 0.5–1.5s teaser，完整 demo 只在装不下时长时留后段。同一 claim 同时有 video 和 image 证据时 video 先上、image 作补充。若不能前置，在 `meta.assetOrderReason` 或 `meta.hookVisualPriorityReason` 写一句可复核的理由（剧透、事实不匹配、版权/原声限制）。`checkHookVisualPriority` 与 `checkAssetOrderPriority` 只进 `🧭 Editorial Suggestions`，不阻断渲染；无视频素材的纯数据/纯文字包不强制前移。

**豁免与兜底**：纯文字 hook 写 `media: null` 显式豁免；生成兜底允许 `b-roll` / `asset-then-broll` / `ai-image` / `asset-then-ai-image`。预检与最终 media gate 的判定表只在 `docs/content-pipeline.md` → Hook 媒体策展（#299）维护，本节只给策展标准。

---

## Step 6: 优化 CTA

CTA 公式：`[Action Verb] + [What They Get]`

| 类型                | 示例                                                                    | 效果                     |
| ------------------- | ----------------------------------------------------------------------- | ------------------------ |
| ❌ 通用 CTA         | "Follow for more China AI."                                             | Dead closer，无具体收益  |
| ✅ 具体 CTA         | "Follow for Part 2: what happens when 382M users get an AI agent."      | 告诉观众关注后能得到什么 |
| ✅ Loop-closure CTA | "ByteDance put an AI agent inside every Feishu. Will your boss notice?" | 制造重看冲动             |
| ✅ Specific ask     | "Comment which Chinese AI company I should cover next."                 | 驱动评论互动             |

**规则**：CTA 回扣 Hook 的关键词或主题。系列视频 CTA 预告下一集。

**视觉约定**：CTA scene 的所有文字（brand、tagline、action、topic）必须居中对齐。`CtaScene.tsx` 中每个文字 div 都需要 `textAlign: "center"`——外层容器的对齐不会穿透到内层 block div。漏加会导致 topic 或 action 文字左对齐，破坏 end card 的视觉对称。

---

## 数字人（scene.avatar）使用策略

是否声明 `scene.avatar`（数字人主持人）由脚本 Agent 按本节策略判断，`plan dry-run` 时用户可改。

**决策权与理由义务（#256）**：判定权在脚本 Agent，不再有 human-approve 硬门——`run` 不会因为 `approval.approved=false` 拒绝执行。作为交换，**加与不加都必须给理由**：在对话里明说「本包加/不加数字人及理由」，并用 `plan --reason "<理由>"` 把结论写进 `output/<pipelineId>/avatar-decision.json`（`choice: use|skip` + `reason`）。缺理由不阻断，但 `plan`/`run` 都会打出 `[Digital Human] Decision: …` 与「未记录决策理由」WARN。**只说不记、或只记不说，都算未完成 Step 8c。**

**白/黑名单的现状与重审（2026-11-20 裁决）**：本轮**维持**下列白/黑名单，理由两条——(1) 现策略已有 85 源支撑 + 2026-09-11 评审逐条论证（hook 前 3 秒人脸效应小且 30s 转负）；(2) 决策权刚改为 Agent 自主，阈值该更保守还是可放宽，缺的是实拍数据而不是文献。重审另立 **`#1472`**（解冻条件：数字人上线包 ≥10 个，或首条数字人成片发布 ≥4 周且有 Analytics 留存）。证据基础见 `docs/research/dh-presenter-usage-strategy-research.md`（85 源，2026-09）。

**定位（硬约束）**：数字人是**频道品牌符号/解读框架呈现者**——点题、解读观点、CTA。不做拟真"记者人设"，文案与视觉不得暗示是真人主播。新闻解读是 AI 主持人接受度最低的内容类型（Reuters：虚拟主播舒适度 19%），程式化/数据型时刻是可接受区（国内调查：超四成支持 AI 播快讯类）。

**声明白名单**（符合其一才考虑声明）：

1. **CTA scene**——证据最强（CTA 直视"脸"比压在 b-roll 上转化好 40%，单源实验）；默认首选
2. **关键论点/payoff 时刻**——短暂在屏点题，随后切出
3. **程式化数据时刻**——榜单、数字、快讯型 scene

**声明黑名单**（不要声明）：

1. **hook 段（4.5–5s）的前 3 秒**——人脸效应小且 30s 转负，人声 hook 效应强一个量级（前 3 秒人声 10s 留存 +24.7%）；开场交给素材+TTS
2. **高情感叙事段**——情感性时刻观众不接受 AI 面孔
3. **突发新闻表述/观点冲突段**——接受度最低档且信任风险最高

**频次与节奏**：默认档 30–40s 包内出镜段 **2-4 个**（20–28s 短档也不超过 4 个）；present 区间对齐单段 ≤3-5s 的构图变化节奏，段内"在屏 ⇄ 素材满屏"切换。注意："AI 面孔 3 秒法"的精确数字是单源传言（见调研 Key Finding #1），依据的是定性方向 + pattern interrupt 节奏，不是 3 秒阈值本身。

**优先级警示**：TTS 音色拟真度是第一杠杆（教育学 30 年研究：起作用的是声音不是形象）；数字人是第二杠杆。音色档位没达标时先优化音色，不加数字人。

**合规**：发布侧 AI 标识为硬约束（中国 2025-09-01 强制双标识；TikTok C2PA 自动标注不可移除）——由发布链路处理，脚本侧不做伪装性设计。

---

## Declared b-roll prompt 写作协议（scene→prompt 适配）

生成类 `mediaStrategy`（`b-roll`／`asset-then-broll`／`ai-image`／`asset-then-ai-image`）必须声明 `aiVideo.prompt` 或 `aiImage.prompt`（字段随策略分派）。这个 prompt 是「scene → 画面」的适配层：它看的不是 scene 的信息结构，而是**观众要看到的那段画面**。#289 质量闸（warn 级，preflight 仍 exit 0）会对**只写主体、没有镜头**的薄写和**跨 scene 逐字复用**发声。

### 8 维契约（单一事实来源 = 代码，勿在此重抄常量）

维度定义在 `docs/video-production-runbook.md` → "The 8-dimension prompt"：SUBJECT · VISUAL METAPHOR · BRAND · REFERENCE · CAMERA · MOTION · LIGHTING · NEGATIVE。**归属**（#166 layer 2，`scripts/short-video/lib/b-roll/prompt-injection.mjs`）：

- **SUBJECT / VISUAL METAPHOR / REFERENCE**——100% agent 创作（本协议覆盖）。
- **CAMERA / MOTION / LIGHTING**——agent 写；代码只**导出建议**（`VISUAL_TYPE_DIMENSION_DEFAULTS`，按 `visualType` 给 camera/motion/lighting），**从不注入**。写不出时用 `dimensionDefaultsFor(scene.visualType)` 取建议再改写成贴合本 scene 的词，不要照抄。
- **NEGATIVE / BRAND**——**代码拥有**（按缺失组去重注入 / 条件注入），**不要手写**（重复会被 `coversNegativeGroup` 去重，或让 BRAND 整段被跳过）。

### 按 visualType 写什么

先定 SUBJECT（本 scene 特有的主体，不是 scene 类型的通名），再补一条 **CAMERA 或 MOTION**（质量闸的硬信号），最后按需补 VISUAL METAPHOR / LIGHTING / REFERENCE。

`visualType` 取值很多（>`hook`/`narrative`/`data`/`stat-reveal`/`info-card`/`quote`/`context`/`contrast`/`comparison`/`cta` 等，含各包自定义值），但**镜头建议只按 7 个 canonical 桶**给（`VISUAL_TYPE_DIMENSION_DEFAULTS` 的键）；不在表内的 visualType 回落到 `narrative` 桶。重心如下：

| canonical 桶（`VISUAL_TYPE_DIMENSION_DEFAULTS` 键） | prompt 重心                                                                       |
| --------------------------------------------------- | --------------------------------------------------------------------------------- |
| `hook`                                              | 冲击力主导：单一强主体 + 快推近；避免静态平铺                                     |
| `narrative`（含所有非表内 visualType 的兜底）       | 叙事动作：一个清晰方向的动作流，镜头随之运动                                      |
| `data` / `stat-reveal`                              | 数据元素可视化：数字**不进 prompt**（移入 `texts`），画面表现"变化/增长/对比"本身 |
| `contrast` / `comparison`                           | 两侧对撞：对称构图 + `whip-pan`/分屏，用色温或明暗区分两侧                        |
| `cta`                                               | 收束：缓拉远的稳定画面，留给品牌 end card                                         |

具体 camera/motion/lighting 词面以 `VISUAL_TYPE_DIMENSION_DEFAULTS` / `dimensionDefaultsFor(scene.visualType)` 为准，改写成本 scene 的词，不要照抄。

### 反模式（质量闸会 warn，评审会打回）

1. **subject-only 薄写**：只有主体 + 风格词，没有任何镜头景别/运动（如 `data visualization dashboard, digital analytics, tech interface`）。至少写一条 CAMERA 或 MOTION。
2. **跨 scene 逐字复用**：多条 scene 用同一句 prompt（复用等于放弃适配层）。每条 prompt 必须围绕**本 scene 自己的主体**重写。
3. **手写 negative / brand**：`no text`、`no watermark`、品牌底色等由代码注入，手写属重复或覆盖。

### 可选：语义拍（`scene.beats`）

需要机器可读的“这一句在语义上是什么”时，给 scene 加 `beats`（契约见 `docs/specs/spec-semantic-beats.md`）：

```js
beats: [
  { id: "cost-drop", at: "cut task cost 62%", role: "delta", weight: "main" },
  { id: "baseline", at: "$4.43", role: "baseline", weight: "sub" },
],
```

- `at` 必须是 `voiceover` 里**只出现一次**的精确子串；重复短语补上下文。
- `role` 用 26 词新闻词表（CLI `semantic-beats --roles` 可列）；一个 scene 最多一个 `main`。
- 口播与屏幕不同词时，给 `main` 加 `screenAt: { field, text }`，显式声明要标注的屏幕片段；`field` 只能是 `narrative.result/action` 或 `hook.hookText`。
- 先跑 `semantic-beats --highlight --content <slug>` 看提案；确认后加 `--write` 才把派生行写进 Scene Data，默认不写盘。
- 不写 `beats` 的包不受影响；写了就进 pre-render gate，非法即 fail-closed。
- 选版式仍走 `shot-recipes.mjs`，`beats` 不携带 layout / recipeId。

---

## Step 7: 运行 MRL-2 自审

写完全部 scene 后，运行 `content-pipeline.md` Stage 3 的 MRL-2 检查循环（机检门 + `🧭 Editorial Suggestions` 两层，分层口径见该节）。W7 检查 open loop、W8 检查 pattern interrupt、W9 检查 loop closure；这三项属于编辑建议层——缺失不阻塞渲染，但 Agent 应在 HITL 报告里补充说明。0 Blockers 后进入 Stage 4。

---

## 诊断清单：脚本不好时检查什么

按优先级排序（最高优先级在前）：

| #   | 检查项                     | 怎么诊断                                         | 怎么修                                          |
| --- | -------------------------- | ------------------------------------------------ | ----------------------------------------------- |
| 1   | **没有 open loop**         | Scene 2 是否制造了未解悬念？                     | Scene 2 加 tease                                |
| 2   | **没有 pattern interrupt** | Scene 4-5 是否都是同质的数据陈述？               | 加一个 tonal shift                              |
| 3   | **没有 loop closure**      | 最后内容 scene 是否回扣 Hook？                   | 让收尾引用 Hook 中的关键词/数字                 |
| 4   | **Teleprompter rhythm**    | 统计每个 scene 的 VO 词数，标准差是否 <15%？     | 在 15 词行之间插入 3-5 词 punch line            |
| 5   | **Show 段没有视觉证据**    | Show scene 是否只有文字描述？                    | 找产品截图/演示视频                             |
| 6   | **Peak 不突出**            | Peak scene 视觉上和其他 narrative 一样？         | 用不同的 layout 或 badge                        |
| 7   | **通用 CTA**               | 最后一个 scene 的 CTA 是否是 "Follow for more"？ | 换成具体 ask 或 loop-closure                    |
| 8   | **Hook 只用一种公式**      | 最近几个视频的 hook 是否都是 shocking number？   | 轮换到 contradiction / curiosity gap / question |

---

## 与现有规则的关系

| 规则来源                                                     | 管什么          | 和本指南的关系                                            |
| ------------------------------------------------------------ | --------------- | --------------------------------------------------------- |
| `scene-rules.mjs`                                            | 硬性结构检查    | **不替代**——本指南在 scene-rules 之上提供叙事方法论       |
| `scene-templates.mjs`                                        | 视觉模板实现    | **不替代**——本指南指导写什么文字，模板决定怎么渲染        |
| `tiktok-rules.mjs`                                           | TikTok 平台规则 | **不替代**——本指南关注叙事质量，tiktok-rules 关注平台合规 |
| `content-pipeline.md` Stage 3                                | 操作流程        | **被引用**——本指南是 Stage 3 Step 2-5 的方法论            |
| `docs/research/short-video-script-writing-best-practices.md` | 研究依据        | **引用**——本指南是研究结论的操作化                        |

---

## Design Decisions & References

- **为什么不创建独立 skill**：按 `writing-for-agents` 原则，新 skill 如果 model-invoked 会永久占 context load。此文档作为 disclosed reference 被 `content-pipeline.md` 引用，agent 只在 Stage 3 时加载。
- **S.T.A.R.T. 为主框架的原因**：15 源验证的创作者社区共识最高框架。AI Outline 来自 TikTok 官方 Creator Search Insights（2026-08-27 实测验证），是平台数据的工具化输出，作为 **opt-in 工具输入**消费（默认不启用）——opt-in 时 Agent 拿到用户抄回的 AI Outline 后按消费映射表提取内容建议，而非用其结构替代 S.T.A.R.T.。
- **为什么每个 scene 有素材要求**：之前 scene 的 media 字段是事后填充的——先写 voiceover 再找图。现在每个 scene 在设计时就定义素材需求，让脚本驱动素材收集，而不是素材适配脚本。

**assetNeed / searchHints 约定（Stage 3 默认实践，#354）**：每个 sourcing-eligible scene 默认拥有认领供给——asset-sourcer 对没有绑定 `media.path`、且不是纯生成策略（`b-roll` / `ai-image`）的场景，在缺省 `assetNeed` 时从 voiceover 派生 claim（claim 文本就是该 scene 的 voiceover 本身，不另造英文描述；查询词由确定性分词给出，best-effort）。因此 `assetNeed` 是**覆盖**而不是供给开关：显式写 `assetNeed: "一句英文视觉描述"` 仍然决定 VLM 的相关性判据（比分词器更懂画面），不写也不会再掉进「无认领 → fail-closed」；存量包不需要回填，派生按需发生。

`searchHints?: string[]`：写稿时由你从 voiceover 提炼的英文检索短语（它是**覆盖**，可以不完全取自 voiceover，但必须与 claim 同指），按**具体 → 泛化**排序（如 `["unitree h1 humanoid robot", "humanoid robot factory", "warehouse automation"]`），最多 4 条、每条最多 4 个词。asset-sourcer 用它们替换 claim 分词出来的查询短语（顺序即尝试顺序；VLM 仍按 claim 打分）。只放宽、不过窄；不要写纯风格词（`cinematic` / `dark blue`）或裸泛用词（`robot` / `object`）——preflight 的 `Search hints schema` 会 FAIL 掉不可用的条目（拼写错误、非数组、空列表、超过 4 条、单条超过 4 个词、分词后无法检索的短语），也会 FAIL 掉写在「没有认领路径」的场景上的 `searchHints`（hook / 文本优先版式 / `media: null` / 已绑定媒体且无显式 `assetNeed` / 纯生成策略（`b-roll` / `ai-image`，即使写了 `assetNeed` 也不采购）/ 既无 voiceover 也无 `assetNeed`——声明了也没有任何东西读它），以及字段名拼错（`searchHint` / `search_hints`）。

素材标注不要写进 voiceover（TTS 会读出来，scene-rules B13 会 FAIL）。VLM 判的是**画面主体是不是 claim 要的那类东西**（公司 / 产品 / 人物 / 地点 / 物体），不要求拍出旁白里的抽象事件（融资、战略调整、招聘计划）；外语界面文字不算负面证据，官方中文 UI 截图反而是强证据。40–59 分属 borderline，会再跑一次「画面主体」二度校验，`match` 才准入；分数缺失或解析失败记 UNAVAILABLE，属工具问题、先修 analyzer 而不是换图。宁缺毋滥：scene 保持纯 CSS 是合法结果（见 `docs/content-pipeline.md` → 8b）。

**版式与素材职责（Stage 3 必填实践，#761）**：`narrative/stacked-cards` 与 `contrast/hero-center` 是**文本优先版式**——`scene.media` 只作为全幅背景垫在文字块下面（不再压暗），证据类素材（图表、表格、页面截图、必须看清的官方图）放进去会被卡片或对比栏遮住，等于没给。因此这两个版式**禁止声明 `assetNeed`，也禁止绑定 `media.evidence: true`**；preflight 的 `Text-first layout media routing` 会直接 FAIL，并给出三选一修法。需要证据的拍必须路由到有独立媒体视窗的版式：`narrative` 用 `media-first` / `media-bottom-bar` / `media-split` / `media-overlay`，整屏素材用 `visualType: "fullscreen"` 或 `media.mode: "fullscreen"`（后者绕过版式，文字只剩 source 标注）。只要氛围的拍删掉 `assetNeed`、绑定一张 stock/实拍背景（或保持纯 CSS）即可；确定不要素材就**同时**删掉 `assetNeed` 并写 `media: null`——只写 `media: null` 不解除门禁。判据是「这一拍是否真的要让观众读清一张图」，不是素材文件名听起来像不像图表。

**contain 只写在有带的版式上（Stage 3 必填实践，#1075）**：`media.fit: "contain"` 的语义是「整幅保留、画面坐在文字条上」，只有在**有 contain 带**的地方成立——`narrative` 的 `media-bottom-bar` / `media-first`、`hook`，以及 `media.mode: "fullscreen"`（整幅画面、没有文字块压在上面，居中 letterbox 合法）。info-card / context / contrast，以及 `narrative` 的 `media-split` / `media-overlay` / `stacked-cards` 都在全幅容器里把画面垫在文字块下面：contain 会让画面 letterbox 到文字块以下、扎进字幕带。preflight 的 `contain fit has a band` 对这类组合直接 FAIL，修法与上一条同形（改 `cover`、把拍路由到 `media-bottom-bar`、或走 `fullscreen`）。自动取材同样受约束：VLM 给出的 contain 判定落在无带版式时会降级为 `cover`，并在产线日志里打一条降级告警——画面仍出，只是被裁。

**media-first：画面优先、文案减量（Stage 3 选版，2026-11-24 #1524）**：当一拍的主角是一条 16:9 的证据片（冠军作品、预告片、官方演示），必须整幅看清、不能裁主体，而文案只剩一句结果时，用 `narrative` + `layout: "media-first"`。画面铺满整幅 0–1920：16:9 完整画面停在上三分之一（约 300–908），同源 blur 填满其余区域；文案块最多 2 行（company + result，201px），压在 1005–1206 的平色条上（无渐变、无阴影）；字幕在 1336–1520，1520–1920 留给平台 UI。硬前提：`mediaRole: "evidence"`、`fit: "contain"`、`fill: "blur"` 三件套同时写——`fill: "blur"` 用同一素材的模糊副本填满 contain 留下的空间，既不出黑边也不裁主体；`texts` 允许 `company` / `result` / `source`，但 full-bleed 页只渲染前两行，超过 2 行新包 preflight 直接 FAIL。它是「文案内容变少」，不是「同样多的字缩小字号」：需要三行以上叙事、badge 或页捕获的拍请改走 `media-split` / 文本页。

**媒体层没有压暗能力（Stage 3 硬规则，2026-11-25）**：`MediaBackground` 不接受 `overlay`、`scrimScope`、`railVignette`、`railAlpha`；`MediaScrims` 组件与 `lib/media-overlay.mjs` 已删除。`MediaCard`、证据带、`media-split` 单侧窗口只负责显示素材，不负责给文字让路。需要文字的地方用 `MediaTextPanel` 实色面板，或把素材放进独立 band/card；不要给图片或视频加任何方向的阴影、暗角、渐变或平色压暗。这不是「把 overlay 调小」，是渲染路径里不再有 dim 层。

**原片原声背景床（Stage 3 音频，#1525 / #1560）**：有音轨的外部证据片默认整段保留原声、压低当背景床；默认音量、duckLevel、台词/唱词处理、有效增益下限和 `silent-by-design` 门禁以 `docs/video-production-runbook.md` → Audio 为准。需要局部原声可写 `audioIn` / `audioOut`（相对这一拍开头的秒数；fade 默认 0.3s）；窗口只控制听感，不改变 `videoStartOffsetMs` 决定的画面起点。原片对白与配乐若已混成一条轨，管线不做 stem 分离，只能整条压低；原片是音乐驱动时优先停掉项目 BGM，避免两层音乐打架。确需静音还要在 `meta.evidenceAudioExemptions` 记原因。手工抓官方 mp4 用 `node scripts/short-video/fetch-video-asset.mjs --content <slug> --url <mp4-url> --out assets/<name>.mp4 [--referer <page-url>]`，落盘即打印 `Audio: yes | none | unknown`；`none` 只说明文件本身没有音频流，先回源确认没有带音轨版本再静音。

**镜头配方卡（Stage 3 选版入口，#733 S1）**：渲染层能画 22 种 `visualType/layout` 组合，过去只能从 `scenes/` 组件里逐个反推这一拍该用哪种。现在这套组合有可寻址的卡面：`node scripts/short-video/shot-recipes.mjs --list` 列出 22 张（含何时用、硬前提、别用它），`--card <visualType/layout>` 看单张的文本槽、文本优先/contain 带属性与真实样张，`--check` 校验卡面齐全、样张在真实包里确实渲染该组合。卡面的 id、文本槽与版式属性都从 `REMOTION_SLOT_MAP` / `resolveRenderLayout` / #761 / #1075 的判据派生，改渲染契约不补卡面会直接 `--check` 红；只有编辑说明是手写的。两张 hook 卡只登记渲染契约，开场选哪版仍走 `hook-layout` 的四条判据（#1480），不在卡面里重复。语义拍（SHOTBOOK 式拍层）不在这一层，属 #733 S2。

**精华剪辑（highlight-cut，35–45s 变体，#1626）**：这是**计划层**配方，不是新 layout，也不是全局时长门禁。同选题、同素材、同 hook 前 3s，只重选拍与压缩尾段：hook（1，前 3s 不动）→ 2 条正文 demo → benchmark（音频 ≤4.5s，一个数＋一个对照，或降字幕）→ caveat（≤3.5s，一句限制）→ CTA（≤5.0s，一个 action）；specs 整拍删掉，最多把一个数字并进 hook 或 benchmark。默认 60s+ 的 `meta.scenePlan` 不动，精华版是独立包，不污染已发布成片。`node scripts/short-video/highlight-cut.mjs --content <slug> --audit` 用实测 TTS 时长打印每拍词数/语速/占比，`--plan` 生成计划并用 35–45s 下界校验；没有实测 run 时用 2.0 w/s 兜底（写稿的 2.5 w/s 会低估成片时长）。词预算 85–100 只作 advisory，duration 才是门。ERNIE 62.2s 的实测结论、2-demo vs 3-demo 的对照与 A/B 设计边界见 `docs/research/highlight-cut-ab-2026-11-29.md`；同题双版有机配对按 `#1398` 的 L2 裁决不可跑，别把 3 对同题当显著实验。

**mediaStrategy 约定（Stage 3 默认实践，#355）**：**不需要逐 scene 选策略**。省略 `mediaStrategy`（或沿用旧值 `"asset"`）就走统一兜底链：采购（stock video 优先）→ 复用/upscale → 生成（默认 T2I + ken-burns；写了 `aiVideo.prompt` 且视频预算允许时 T2V）→ 纯版式。链上生成默认**每次运行 4 个场景 / 1 条 T2V**，且必须先出 plan、由用户确认后才花 GPU（`--approve-auto`）。字段只作覆盖：`"source-only"`（只采购、绝不生成，旧 `"asset"` 的语义）、`"b-roll"` / `"ai-image"`（跳过采购直接生成）、`"asset-then-broll"` / `"asset-then-ai-image"`（先采购、落空再按指定形态生成）。显式生成策略必须配 prompt，字段随策略分派——T2I 两值用 `aiImage.prompt`（6 维），其余用 `aiVideo.prompt`（8 维）；链上自动生成的静图 prompt 依次取自 `aiImage.prompt` / `assetNeed` / voiceover，所以把 `assetNeed` 写具体也等于给生成 rung 一个更好的主体。preflight 的 **B-roll strategy contract** 只校验显式值：未知值 FAIL、显式生成缺 prompt FAIL；省略 `mediaStrategy` 不再 WARN。

**截图证据约定（Stage 3 素材选项，2026-10-14 用户裁决）**：某个 scene 的断言建立在某个具体公开页面上时——官方变更日志、当事人帖子、第三方归档、监管文件——该 scene 的素材就是这个页面的**真实截图**：「谁主张、谁出示」。它是素材菜单里的一项，不是优先规则：非证据 scene（分析、对比、收尾）照旧走 CSS 或 stock，用不用截图由 Agent 按脚本判断。真实截图不重构、不伪造产品页面；示意图只在明确风格化时使用，且不与截图混用。

- **语言规范（2026-12-02 用户裁决，取代旧口径）**：截图必须落在英文形态上。先看站点有没有英文版：有英文路由（`/en`、`?lang=en`）、语言开关，或在 `Accept-Language: en-US` 下自动进英文页的，直接截英文版。没有英文版就做「文本层翻译」：`capture-evidence-shot.mjs` 打开真实原页（真实 IP、真实 referer），按 `translation.json` 只替换目标元素内的文本节点再截图——版式、图片防盗链、页面 referer 都保持站点原样，也不注入翻译工具栏。**不要交中文界面截图。** 中文帖子若有英文原文，仍先切回原文再截（见下条）。译文属「翻译视图」，不是站点自述的英文版：`catalog.yml` 的 source 与 `docs/refs/source-materials/<slug>-sources.md` 要写原页面 URL + `translation.json` 路径 + 抓取日期。机器翻译把产品名、公司名、模型名译错时，优先改截官方英文页或英文帖子；两条路都走不通，这一拍换英文素材或交回用户裁决，不要硬用中文界面。
- **译文契约与校验（2026-12-02）**：翻译由上层 Agent 产出（主力），本机 Qwen 兜底（同样产出 `translation.json`，不绕过校验），规模化后接 Qwen-MT；Google 翻译镜像只在原页打不开且用户知情时作最后备用，不写进默认链路——它由 Google 服务器代取页面，会继承 WAF 拦截、丢掉站点 referer（图片裂图），还会把标题里的形容语误当成产品名。`translation.json` 放在 `content/<slug>/` 下，配方用 `"translation": "translations/scene-3.json"` 引用；字段：`version: 1`、`sourceUrl`（必须与配方 url 完全一致）、`selector`（可选；写了就必须与配方 selector 一致，防止一份译文被复用到别的元素）、`sourceLang` / `targetLang`、`translator`、`translatedAt`（ISO 时间戳）、`typography`（可选 `site` / `latin`，默认 `site`；`latin` 把捕获元素换成拉丁 sans 字体，避免中文字体回退把连字符显示得过宽；英文视图建议 `latin`，需要严格保留站点字体时用 `site`）、`glossary[]`（每项 `source` / `target` / `evidence` 官方英文名出处 URL）、`segments[]`（`source` / `target` / 可选 `occurrences`，默认 1）。翻译前先提术语表候选，专名必须在公司英文站、GitHub 或官方文档核实并带出处；模型只能提名，不能拍板。核实指打开 `evidence` URL 并看到该英文名出现在页面正文，只填 URL 不算核实。术语表不是备注：某个 `segment.source` 命中词条时，它的 `target` 必须包含词条译文，否则整份译文被拒绝。译文里也不得出现原文和术语表都没有的专名——2026-12-02 的 Google 镜像把“卷疯了”译成产品名 “Volume” 就是这么混进来的；命中即拒绝，新专名先补术语表并带官方出处。捕获时逐条匹配文本节点：匹配数必须等于 `occurrences`，整段译文可见文本的 CJK 占比不得超过 2%，原文里的数字必须全部出现在译文中，不得残留 `⟦⟧` 占位符；任一不满足即硬失败、不写文件。`segments` 对应单个文本节点：跨 `<a>` / `<strong>` 的句子按节点拆成多条。捕获成功会在 PNG 旁写 `<name>.translation-receipt.json`，记录译文 sha256、selector、应用段数与高度变化；`--check` 校验回执，`translation.json` 改过或回执缺失会自动重捕，不必手动 `--force`；CLI 同时打印 `height before→after`，英文换行造成的高度变化可见。页面改版导致 source 对不上时重做译文。
- **素材像素语言契约（2026-12-03，#1712；2026-12-18 细化）**：page capture 的文本层翻译只覆盖 DOM 文本，下载的图表、UI 裁图、新闻配图、发布会 slide、文档页的语言在像素里。英文包绑定这类位图时，`media` 必须成对声明 `onScreenLanguage`（`en` / `zh` / `none` / `mixed`）与 `textKind`（`ui` / `chart` / `slide` / `event-photo` / `product` / `none`），并按需写 `sourceLang`（`en` / `zh` / `other` / `unknown`）与 `sourceUrl`。判断只看一句：**观众需不需要靠读这段中文获取信息？** 需要 → **文字面**；不需要、且它是产品/设备/包装本体 → **产品实物**。
  - **文字面（`chart` / `ui` / `slide` / `event-photo`）必须英文**：静态图 `onScreenLanguage` 为 `zh` / `mixed` 直接 FAIL，没有 `documentary` 例外；按“官方英文源 → 文本层翻译视图 → 重制英文卡片（标注译文/摘要，不冒充官方原页）”解决，三条都走不通就撤掉这一拍；上屏的只能是英文版。`event-photo` 指带可读中文背景板/屏幕的现场照片，同样适用。
  - **产品实物（`textKind: "product"`）保留整图**：产品、设备、包装本体上的 logo、机身丝印、铭牌随原图出现；`onScreenLanguage` 为 `zh` / `mixed` 只报 WARN 确认不是文字面，不阻断；需要观众读懂时用英文字幕/花字说明。**禁止裁切或擦除 logo。**
  - **视频纪录片例外**：`documentary: true` + `documentaryReason` 仅用于视频；中文 `chart` / `ui` 视频仍 FAIL，中文 `slide` / `event-photo` 视频需声明 + 英文标注，preflight 给 WARN 交人工复核；中文 `product` 视频 WARN。
  - **存量与豁免**：存量包未声明这些字段时不触发（迁移只报告不阻塞）；`meta.createdAt >= 2026-12-03` 或显式 `meta.assetLanguageGate: true` 的新包，每个有媒体的 scene 都必须声明，漏声明即 FAIL（backdated/import 包用 `meta.assetLanguageGate: false` 显式豁免）。`sourceLang: "zh"` 的图表/UI 另报 `source-ladder-miss`，提示先查官方英文源。新包从 Stage 0 起先查官方英文站 / 英文 CMS / 英文新闻稿，再退到英文媒体、中文源，选中位图时把来源与语言一起落进 scene-data。中文内容包用 `meta.language: "zh"` 关闭英文专有门禁，但字段形状仍校验。
- **抓取**：**默认走 `capture-evidence-shot.mjs`**（Playwright + 系统 Chrome，用 `EVIDENCE_CAPTURE_CHANNEL` / `EVIDENCE_CAPTURE_EXECUTABLE` 指定浏览器）。它只适用于公开页面；需要登录态、站点经验或页面交互时，才退回 `web-access` CDP（自动化 profile）手动路径——手动路径先读站点经验（`~/.cache/web-access/site-patterns/<domain>.md`，本机有就读），没有就按通用模式操作并把验证过的事实写回去。
- **隔离与裁切**：确定性路径由 `selector` 隔离目标元素，工具按元素边界加 `padding` 裁切并记录 `rect` / `clip`；不要手动隐藏兄弟节点，也不要按固定高度裁切。只有手动路径才需要隐藏浏览者界面元素（导航、译文行、悬浮按钮）并回到页面顶部，裁切点落在元素边界上——卡片高度差异很大，按固定高度裁切必然把配图或视频切一半。
- **确定性捕获**：截图配方写进 `content/<slug>/evidence-captures.json`（纯数据文件，不是模块），按 scene id 键控 `url` / `selector` / `translation` / `padding` / `viewport` / `deviceScaleFactor` / `waitUntil` / `timeoutMs`，不要手写几何。最小形状：`{ "3": { "url": "https://…", "selector": "table" } }`，其余字段取默认值（padding 16 / scale 2 / viewport 1280×900 / waitUntil load / timeout 30000ms）；未知字段直接报错，不会静默忽略。配方里的 url / selector / deviceScaleFactor 会与 scene-data 已声明的 provenance 对账，不一致即拒绝；one-off 捕获后把同一组 url / selector 写进 JSON，否则 `--check` 会报 no capture recipe。`media.evidence: true` 的 scene 没有配方条目就是缺口：pack 模式与 `--check` 都以 exit 1 报「no capture recipe」，历史预合成图用 `composed: true` 声明豁免。新页面先跑 `node scripts/short-video/capture-evidence-shot.mjs --url <http(s)> --selector <sel> --output scripts/short-video/content/<slug>/assets/<name>.png`（`--output` 相对当前工作目录解析，不是相对 pack；需要英文化时加 `--translation <file>`）取得第一份 provenance block，粘进 scene-data 的 `media.provenance`，并设 `media.evidence: true`。
- **重捕获与校验**：`node scripts/short-video/capture-evidence-shot.mjs --content <slug> [--scene <id>]` 只补缺失文件；`--force` 全量重截；`--check` 不开浏览器，只校验文件字节与已声明几何，并在 plan 阶段检查 `translation.json` 是否存在、契约是否合法、`sourceUrl` 是否与配方同一页面。漂移检测只在 producer 真正运行时发生（文件缺失，或显式 `--force`）：已存在的文件在 final gate 只与它自己的声明对账（`clip × scale` vs 实际像素），不会重新打开页面——要确认实时页面是否已经变了，必须 `--force`。Stage 1.5a 在 stock sourcing 之前运行，`media.evidence: true` 的 scene 永不回退到 stock；一份坏配方只报错并继续捕获其余 scene，不会拖垮整批。
- **硬失败**：选择器命中 0 个或多个、页面重定向到别的 URL、实测几何与声明漂移超过 0.5px，都直接失败——不写文件，打印可粘贴的新 provenance block，重录后更新 scene-data。缺文件或捕获失败由 final media gate 拦截，不会用 stock 顶替。
- **手工截图的证据边界**：手工路径截出的图无法携带 producer 验证的 provenance，不得标 `media.evidence: true`，也不要为它手写 provenance；它可以作为非证据插图使用，但不能充当「页面实证」。
- **不做预合成**：不要手工拼 880×814 画布，构图交给布局的 `fit` 与安全区（#663/#668）。`composed: true` 只用于历史预合成证据图并跳过像素对账——新捕获不得设置。
- **落档**：截图写入 `content/<slug>/assets/`，在共享的 `scripts/short-video/assets/catalog.yml` 补条目（source 写 URL + 抓取日期，license 写「editorial/evidence use」；目录是 RAG 索引的输入，写错位置截图进不了语义检索），并在 `docs/refs/source-materials/<slug>-sources.md` 记录抓取方式与每个数字的页面口径。

**asset-sourcer 当前限制（2026-09-03 实测）**：

- 中文新闻 CDP 源（如量子位 `qbitai`）`supportsKeyword=false` 且未在 `CDP_MEDIA_CAPABILITIES` 中注册 → asset-sourcer 无法按关键词搜索这些源，只能全量抓取最新文章列表
- `claimToKeywords` 从 `assetNeed`（或 #354 派生的 voiceover）生成英文视觉概念短语，不包含中文产品名/公司名 → 搜不到中文新闻站点的官方图片
- 量子位等站点图片有 Referer 保护，下载链路不发送 Referer header → 403 AccessDenied
- **手动 fallback**：从量子位文章手动下载图片时加 `-H "Referer: https://www.qbitai.com/"` header；下载后放入 `content/<topic>/assets/` 并在 scene-data 的 `media` 字段手动绑定
- **改进方向**（未实现）：给中文新闻 CDP 源添加 `supportsKeyword=true` + 搜索 URL；`claimToKeywords` 融合 scene 的公司实体中文名；下载链路按源域名添加 Referer header

**视频素材搜索限制（2026-09-03 实测）**：

- 抖音、小红书、微博的 yt-dlp 下载被禁用（`YTDLP_VIDEO_CAPABILITIES` 只允许 bilibili 和 youtube）→ 中文社交平台视频无法自动获取
- 中文新闻 CDP 源只有 `imageScript`，没有 `videoScript` → 无法从新闻站点抓取视频
- Pexels/Coverr/YouTube/B站 搜英文关键词返回通用 stock 视频，VLM 相关性审查通常全部拒绝
- **当前状态**：视频素材几乎只能靠手动提供。中文新闻事件视频需用户手动下载后放入 `content/<topic>/assets/` 并在 scene-data `media` 字段绑定
- **改进方向**（未实现）：给中文新闻 CDP 源添加 `videoScript`；按平台政策启用抖音/小红书 MCP 视频下载
- **研究报告 vs 操作指南**：研究报告是 "为什么"，本指南是 "怎么做"。两者互补。
