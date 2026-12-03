# Article Production Guide — 文章生产指南

> **创建于**: 2026-08-25
> **被引用**: `docs/content-pipeline.md` Stage 1/2（写文章或修订文章时加载）
> **研究依据**: `docs/research/china-ai-article-pipeline-2026.md`（内容策略、Widget 设计、SEO 方法论）

## 概述

Stage 1 的文章生成不是纯总结，是 **总结 + 扩展**。Agent 从 Stage 0 共享素材出发，生成含交互 Widget 的富文章。

前置条件：Stage 0 共享素材已完成。

## 公司档案查阅（前置）

Agent 在开始写文章前，先检查 `docs/refs/company-profiles/` 下是否有内容涉及的主要公司的档案。如有，读取相关档案获取：

- 公司基本信息（创始时间、创始人、业务板块）
- AI 团队与产品线（团队名、消费品牌、企业 API、开源策略）
- 模型发布时间线、融资历史、关键人物
- 计算基础设施（芯片、出口管制、云平台）
- **Platform Context**（如有）— 公司与 TikTok / 发布平台的关联信息
- 值得提及的背景事件

当前已有档案：DeepSeek、ByteDance（含 TikTok 关系）、Moonshot/Kimi、MiniMax、Alibaba/Qwen、Baidu/ERNIE、Huawei/Ascend。

## 步骤

1. **总结核心叙事** → 拆分为 6-10 个章节
2. **对每个章节思考**：「什么交互内容能增强这段？」
3. **为每个 widget curate 数据** → 从素材提取 + 外部调研补充
4. **写 widget 组件**（如需新的）→ 注册 → 部署（**英文 only**）
5. **写 markdown 文章**（**英文**） → 在合适位置嵌入 `<!-- widget:widget-id -->` 标记
6. **（可选）加原创分析章节**（「My Take」）→ 敏感内容不添加
7. **输出 frontmatter markdown 文件** → 供 `publish-article.mjs` 消费

## Widget 定位：补充数据优先，结构化呈现次之

Widget 有两个层级，**补充数据优先**：

1. **补充数据（优先）** — 正文未展开、需从源素材其他部分或公开资料调研获得的信息：竞争对手定价对比、历史数据、融资时间线、相关报道链接。这类 Widget 带来正文没有的新信息，价值最高。
2. **结构化呈现（次之）** — 将分散在正文中的关键数据组织为可交互的表格、图表或时间线（如模型迭代对比表、财务指标卡）。允许存在，但同一篇文章中补充数据类 Widget 应占多数。

**所有 Widget 数据必须来自可验证的来源（源素材或公开资料），来源逐项可溯源；源素材未直接陈述的推断（如把系列级指标归属到单一模型）不得写入 Widget 数据。**

**Widget 适合放置的内容**：

- **新闻报道链接**：文章提到某公司裁员 → Widget 列出相关新闻报道链接和摘要
- **公开数据**：文章提到股价崩盘 → Widget 展示股价走势图和关键事件节点
- **融资时间线**：文章提到某公司估值暴涨 → Widget 展示融资轮次、金额、投资方
- **时间线**：文章提到一系列事件 → Widget 以可视化时间线呈现
- **对比数据**：文章提到多公司对比 → Widget 展示结构化对比表（含文章未提及的对比维度）
- **行业基线**：文章提到某公司 API 降价 → Widget 展示竞争对手定价对比表
- **技术规格**：文章提到某模型发布 → Widget 展示与竞品的参数量、上下文长度等规格对比
- **正文关键数据的结构化呈现**：正文含多组密集数字 → Widget 以表格/图表组织，便于交互查阅

**Widget 不适合放置的内容**：

- **文章正文的纯复述** — Widget 内容与正文逐句对应、无可视化增值时，删除它
- **无法公开验证的内部信息**
- **纯主观评价**
- **推断数据** — 源材料只给出系列级/区间级陈述时，不将其拆解归属到具体条目

### Widget 决策树

注册状态以 `src/components/widgets/registry.ts` 为唯一真值；下表只给内容类型与推荐形态，不缓存注册表。

| 章节内容                  | 推荐 Widget 类型                    |
| ------------------------- | ----------------------------------- |
| 大量文本/发言（全文概览） | 词云                                |
| 融资/投资                 | 融资时间线 + 媒体来源               |
| 定价/对比                 | 定价对比表                          |
| 人事变动                  | 人才流动卡片                        |
| 多公司关系                | 公司生态图                          |
| 新闻报道/公开事件         | 新闻链接卡片（标题+摘要+链接+日期） |
| 股价/市场数据             | 股价时间线（日期+价格+事件标注）    |
| 融资轮次                  | 融资时间线（日期+金额+估值+投资方） |
| 其他类型                  | 按六分支判断（需要新形态 → `new-dev`） |

### Widget 适用性决策（#430 裁决，2026-11-04）

含结构化数据（财务、对比、时间线、规格、密集数字表）的章节，**必须先做适用性判断，再把结论写进文章 frontmatter 的 `widgetPlan`**。判断是必做的，出 widget 不是——把「必须判断」和「必须部署」分开是这条规则的要点，因为新建 widget 属于应用代码改动（组件 + 注册 + 构建 + 部署 + a11y 验证）。

六种结果（`status` 只能取其中之一）：

| status | 何时用 | 记录要求 | 能否嵌入 |
| --- | --- | --- | --- |
| `reused` | 已注册 widget 与本篇的实体、指标、时点、来源都相容 | `widgets` 列出嵌入的 ID，须与正文标记一致 | 是 |
| `history-only` | widget 只作为**历史快照**成立，正文也按历史叙事使用 | `widgets` + `note` 写明快照时点与用法 | 是 |
| `stale` | 已注册 widget 的数据过时或语义不符，不能充当本篇证据 | `note` 点名 widget 与不相容点 | 否 |
| `new-dev` | 没有可用 widget，需要新组件才表达得出来 | `backlog: "#<issue>"` + `note` | 否 |
| `no-visual-value` | 数据量太小或结构太简单，可视化只是复述正文 | `note` | 否 |
| `unverifiable` | 数字只有匿名信源或无法公开核验 | `note` | 否 |

```yaml
widgetPlan:
  status: new-dev
  backlog: "#1234" # 填实际的 Widget backlog 票号
  note: "Three vendors, no comparable registered view."
```

```yaml
widgetPlan:
  status: no-visual-value
  note: "Two numbers already stated in prose; a chart adds no new information."
```

**复用时效**：不设统一天数。判据是**实体、指标、时点、来源与本篇论点是否相容**——同一个数换了实体、单位或计费口径就是不相容；标明时点的历史快照可以用于历史叙事，但不能充当当前事实。共享 widget 的数据**不得为新文章静默改写**：新数据等于新 widget ID，已发布文章引用的历史口径保持不变。

**需要新 widget 时**：不阻塞本包交付。开一张标题 `Widget backlog` 的 GitHub issue（label `enhancement` + `video-automation`；首项出现时开，满了 ≤15 项另开一张），每项一个原子 widget：目标形态、要覆盖的实体/指标、首个需要它的包。widget 就绪后回嵌文章、把 `widgetPlan` 改为 `reused` 并重跑检查。

**机器检查**（MRL-1 的最后一步）：

```bash
node scripts/article/check-widget-plan.mjs --file articles/<slug>.md
```

判三件事：有表格且 0 widget 时必须有合法 `widgetPlan`；`widgets` 列表与正文标记一致；每个 `<!-- widget:ID -->` 都已在 `registry.ts` 注册。退出 0 才算 B10 PASS。标记的提取正则与渲染端 `src/components/widgets/content-splitter.ts` 同一份——渲染不认的写法，检查也不认。脚本只在「表格」这个可判定代理上强制，非表格形式的结构化数据仍按本节人工判断。

### Widget 宽度规则

文章正文约束在 `65ch`（约 620px）阅读列宽度。Widget 默认也使用 `max-w-prose`（65ch）与正文对齐，保证视觉一致。

**Breakout Widget**：少数 widget 因布局需要（如双列图表、宽矩阵）标记为 breakout，渲染时使用文章全宽（`max-w-4xl` ≈ 896px）。在 `registry.ts` 的 `BREAKOUT_WIDGETS` 集合中注册。

判断标准：

- widget 含双列并排布局（如图表 + 图例）且在 65ch 内会换行挤压 → breakout
- widget 含宽表格/矩阵且 `min-w` > 600px → breakout
- 单列、卡片列表、柱状图等 → 默认 65ch

创建新 widget 时，先按 65ch 设计；如确实需要更宽，在 `BREAKOUT_WIDGETS` 中添加 ID 并在注释中说明理由。

### 已有 Widget 注册表

唯一真值是 `src/components/widgets/registry.ts`。这份文档不再抄第二份清单——它先前只列了部分已注册 widget，和 registry 漂移过。复用前按上面的六分支判相容性：

1. 在 registry 里找候选 ID，打开 `src/components/widgets/<package>/data/` 读实际数据与数据时点；
2. 对照本篇要证明的实体、指标、时点、来源——任一项不符就记 `stale` 并在 `note` 里点名缺什么；
3. 数据时点早于本篇事件且正文按当前事实叙述 → 不相容；正文本身是历史叙事 → `history-only`。

### 创建新 Widget 流程

如果素材涉及新话题（非 DeepSeek），需要创建新 widget：

1. 先在滚动 `Widget backlog` 登记（见 Widget 适用性决策）；本包按 `new-dev` 记录交付，不等组件
2. 在 `src/components/widgets/{topic}/` 创建组件（**英文 only**）
3. 在 `src/components/widgets/{topic}/data/` 写数据文件（英文），并在组件里可见地标注数据时点（`as of <month year>`），供后续复用判断
4. 在 `src/components/widgets/registry.ts` 注册
5. 如 widget 需要超出 65ch 的宽度，在 `BREAKOUT_WIDGETS` 中添加 ID
6. `npm run build` + 部署 — Widget 是前端代码，必须打包部署后才可用
7. `node scripts/verify-widget-a11y.mjs --preview` — 发布前运行时验证（dev-only `/widgets` 预览路由）：0 FAIL 才算部署合格
8. 然后才能运行 `publish-article.mjs` 发布含该 widget 的文章；把原包的 `widgetPlan` 从 `new-dev` 改为 `reused` 并重跑 `check-widget-plan`

> Widget 数据是代码硬编码，不存数据库。这是架构约束（见 ADR-0003）。

### Widget 部署

如果 Stage 1 创建了新 widget 组件：

1. `npm run build` 构建（包括 widget 代码）
2. 访问 Lovable 编辑器 → 点击「Publish」部署
3. `npm run dev` 后运行 `node scripts/verify-widget-a11y.mjs --preview` 做发布前运行时验证
4. 不要直接用 `npx wrangler deploy`，会丢失 Lovable 注入的环境变量

> Widget 部署需要在文章发布前完成。Agent 在 Stage 1 创建 widget 后即可部署。

## Frontmatter 格式

```yaml
---
title: "Article Title"
slug: "article-slug"
excerpt: "Short description for SEO and preview"
published: true
---

# Introduction

Article body in Markdown...

<!-- widget:deepseek-cloud -->

## Section 1

More content...

<!-- widget:deepseek-funding -->

## My Take: Why this matters...

<!-- widget:deepseek-companies -->
```

含结构化数据章节但没有可嵌入的 widget 时，frontmatter 另加 `widgetPlan`（六分支与格式见 Widget 适用性决策）；模板没有它是因为只有 0-widget 的包才需要。

## 原创分析要求（可选）

文章可以包含「My Take」章节，但**不是必须的**。是否添加取决于内容性质：

- **适合添加 My Take 的情况**：技术分析、行业趋势、产品对比等非敏感话题
- **不适合添加 My Take 的情况**：涉及敏感话题、争议性事件、仍在发展中的新闻

如果添加「My Take」章节：

- 不是总结，是 agent 的原创分析
- 回答「为什么这件事重要？」
- 提供独家视角或预测
- 引用素材中的数据点支撑论点

## 源引用要求

**每条参考过的资料都必须可溯源，方式按素材类型分层：**

1. **有公开 URL 的资料**（网页文章、报道、博客）→ 文章正文用 Markdown 链接 `[文字](URL)` 注明出处，**不挂附件**（读者可点击验证，挂文件是重复存储）
2. **无公开 URL 的资料**（用户提供的 PDF、内部报告、录音转文本等）→ 通过 `upload-attachments.mjs` 上传到文章 attachments，供读者下载验证
3. **数据点引用** → 在数据附近标注来源（如「据 Bloomberg 2026 年 7 月 29 日报道」）
4. **引用语句** → 使用 Markdown 引用块 `> 原话` 并注明说话人和来源
5. **禁止域名级别链接** → 所有链接必须指向**具体文章/页面的完整 URL**，不允许只链接到域名根目录（如 ❌ `https://www.bloomberg.com`）。如果因付费墙无法获取完整 URL，改用报道相同数据的其他可访问来源

## 声明验证标注规范

当文章基于匿名/内部信源，并与公开报道交叉验证时，使用四级标注体系标注每个关键声明的验证状态。标注应**简洁、内联**，不使用大段引用块。

**四级标注：**

| 标记 | 含义       | 使用场景                               | 格式                                       |
| ---- | ---------- | -------------------------------------- | ------------------------------------------ |
| ✅   | 公开源验证 | 有可靠公开信息支持                     | `*(✅ Verified: [source](url))*`           |
| ⚠️   | 部分验证   | 公开信息部分支持，或有细节差异         | `*(⚠️ Partially verified: 简要说明)*`      |
| ❌   | 未验证     | 无公开信息支持（可能为非公开内部信息） | `*(❌ Unverified: 简要说明)*`              |
| 🔴   | 矛盾       | 公开信息与素材声明不一致               | `*(🔴 Contradicts public data: 简要说明)*` |

**使用规则：**

1. **标注位置**：放在声明所在段落的末尾，用斜体括号包裹
2. **简洁原则**：每条标注不超过 1-2 句话，包含来源链接（如有）
3. **不使用大段引用块**：避免 `> ✅ **Verified**: [长段落]` 的格式，改用内联标注
4. **文末汇总**：文章末尾附 Verification Summary 表（统计各类标注数量 + 整体评估）
5. **适用范围**：所有基于匿名信源、内部记录、行业传闻的文章。纯公开报道的文章不需要标注。

## 🔄 MRL-1: 文章自审

Agent 生成 frontmatter markdown 后，**先运行 MRL-1 自审循环**；0 Blockers 后保存 article draft，并与视频轨并行推进。

**写作期规则**：动笔前加载 `skills/deai-writing/SKILL.md`。gate 报 B8/B9/W7/W8 时按同一 skill 重写整句，不做同义词替换。

**机器检查**：

```bash
node scripts/mrl-article-check.mjs --file articles/<slug>.md
node scripts/deai-check.mjs <file> [--profile article|voice]
```

`mrl-article-check` 对 B8/B9 退出 1，对 W7/W8 只输出 warning；W9 仍由人工判断。独立扫描器用于文章草稿、TTS 脚本或其他英文文本，blocker 存在时退出 1。

**Blockers（任一 FAIL = 必须修复后重新检查）：**

| #   | 检查项           | 阈值 / 规则                                                                                                                                                 | 修复方式                      |
| --- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| B1  | Frontmatter 格式 | 必须有 `title`, `slug`, `excerpt`, `published: true`                                                                                                        | 补全缺失字段                  |
| B2  | 语言             | 文章 body 必须为英文（不允许中文字符出现在正文中，中文人名/公司名除外）                                                                                     | 翻译中文段落为英文            |
| B3  | Widget 注册      | 所有 `<!-- widget:xxx -->` 的 ID 必须在 `registry.ts` 中已注册                                                                                              | 修正 ID 或创建+注册新 widget  |
| B3a | Widget 可视化    | Widget 必须使用图表、图形等可视化方式呈现，纯文本链接列表不通过（至少使用柱状图、矩阵、流程图等任一）                                                       | 重设计 widget 为可视化形式    |
| B4  | 源引用           | 每个数据点（金额、日期、比例、引用语）必须有内联来源标注（媒体名+日期 或 URL）                                                                              | 补充来源                      |
| B5  | 链接完整性       | 所有 URL 必须指向具体文章/页面，禁止域名根链接（如 ❌ `https://bloomberg.com`）                                                                             | 替换为完整 URL 或换可访问来源 |
| B6  | 声明验证标注     | 如使用匿名/内部信源，每个关键声明必须有 ✅/⚠️/❌/🔴 标注。Inline 标注是未来结构化 evidence 数据的来源（#61）；audit 非阻塞，仅输出 warning                  | 补充标注                      |
| B7  | My Take 门控     | 如话题标记为敏感/争议性，不得包含 My Take 章节                                                                                                              | 删除 My Take                  |
| B8  | AI 词汇          | 不得出现 `scripts/lib/deai-rules.mjs` 的 `AI_VOCABULARY`（与视频 `AI_BLACKLIST` 同一份）；机器判据为 `DEAI_VOCAB`。文章扫描跳过 5 个技术语境常用词（`harness` / `ecosystem` / `landscape` / `journey` / `fundamentally`），它们的陈词滥调用法交给 W8；视频仍按全表硬拦 | 按 `skills/deai-writing/SKILL.md` 重写整句，不用同义词替换 |
| B9  | Chatbot 残留     | 正文出现对话体残留（"Let's dive in" / "I hope this helps" / "Great question" 类）、拟人开场（"Honestly?..." / "To be honest"）、空泛过渡（"It's worth noting that" / "Needless to say"）、知识截止免责声明；机器判据为 `DEAI_CHATBOT`。为无人提出的反对意见辩护仍需人工判断 | 删除残留，直接陈述论点        |
| B10 | Widget 决策记录  | 含表格且 0 个 `<!-- widget:ID -->` 时，frontmatter 必须有合法 `widgetPlan`。判据：`check-widget-plan` 退出 0（见 Widget 适用性决策 → 机器检查；B3 的注册判据同在该脚本内） | 补 `widgetPlan` 或嵌入合格 widget |

**Warnings（列出但不阻塞 HITL）：**

| #   | 检查项         | 阈值                                                                                                                                                                                    |
| --- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| W1  | 正文字数       | < 800 或 > 2500 词                                                                                                                                                                      |
| W2  | Excerpt 长度   | > 160 字符                                                                                                                                                                              |
| W3  | Widget 数量    | > 5 个（可能信息过载）                                                                                                                                                                  |
| W4  | 章节数量       | < 6 或 > 10                                                                                                                                                                             |
| W5  | SEO 关键词     | slug 或 excerpt 中缺少核心关键词（当前关键词集按 DeepSeek 文章调校，仅 warning，不阻塞）                                                                                                |
| W6  | 无 Widget      | 非表格形式的结构化数据章节（财务/对比/时间线/规格叙述）0 个 Widget 且 `widgetPlan` 未覆盖 — Agent 应补判断记录；表格形式由 B10 机器判                                                                                       |
| W7  | Em-dash 密度   | 正文散文段装饰性 em-dash（—）> 3 个/千词（prose words）；机器判据为 `DEAI_EMDASH`。直接引语、表格、标题、代码、数字区间（`5—10`）与 Sources 列表「媒体 — 标题」引用格式豁免                                                                                            |
| W8  | 内容层 AI 套路 | 拔高意义（"pivotal moment" 类）、二元对比、浅层 -ing 分析串（symbolizing/reflecting/showcasing）、销售腔、无信源模糊归因（"Experts believe" 类）以及 `harness the power` / `rich ecosystem` / `evolving landscape` / `journey of discovery` / `fundamentally changes` 等上下文陈词；机器判据为 `DEAI_CONTENT_PATTERN`，只报 warning。name-dropping、同一实体同义换名、连续短句假高潮仍由编辑判断 |
| W9  | 信息密度       | 出现整段无新事实、新数据或新分析的段落（判定：逐句问「这句提供了什么前文没有的信息」，答不出的句子删除）                                                                                |

**扫描边界**：B8/B9/W8 检查作者自己的散文，不检查直接引语、block quote、代码块、行内代码和 HTML 注释；W7 同样跳过这些区域。引语中的原话若要保留，不要为了过 gate 改写引语。双引号/中文引号内的内容一律按引语处理；不要用引号包住自己的陈词来绕过 gate。视频口播不同：引语会被读出来，所以 voice profile 仍扫描引语。

**W8 覆盖边界**：`DEAI_CONTENT_PATTERN` 只覆盖可正则化的子集；name-dropping、同一实体同义换名、连续短句假高潮、为无人提出的反对意见辩护，仍由编辑逐段判断。警告不是放行，也不是必须改；先判断它是不是真的陈词。

**循环流程**：Agent 逐项检查 → 发现 Blocker → 按 `skills/deai-writing/SKILL.md` 重写（不是删词）→ 从 B1 重新检查 → 全部 Blocker PASS → 输出 MRL-1 报告 → **保存 article draft，并继续与视频轨并行推进（不暂停）**。

> 如有新 widget，Agent 仍需提示用户需要 `npm run build` + 部署后才能发布（这是部署依赖，非审阅检查点）。

## Design Decisions & References

| Topic                        | Reference                                                    | Content                                                                      |
| ---------------------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| Article humanize patterns    | `docs/research/article-humanize-patterns-2026-09-04.md` (L2) | MRL-1 B9/W7/W8/W9 与 W1 阈值（3000→2500）的模式来源、10 篇语料实测与阈值推导 |
| De-AI writing skill          | `skills/deai-writing/SKILL.md`                               | 写作期规则、六类模式、改写示例与返工循环；gate 失败时按此 skill 重写    |
| Article pipeline research    | `docs/research/china-ai-article-pipeline-2026.md` (L2)       | Content strategy, widget design, SEO methodology                             |
| Widget registry architecture | ADR-0003                                                     | Widget registry as extension point                                           |
| Widget embedding mechanism   | ADR-0001                                                     | HTML comment markers for inline embedding                                    |
| Widget breakout layout       | ADR-0017                                                     | Breakout widget width rules                                                  |
