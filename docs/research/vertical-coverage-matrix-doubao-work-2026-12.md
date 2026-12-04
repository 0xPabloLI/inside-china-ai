# 真实新闻实体竖屏覆盖矩阵：Doubao Work（2026-12-04）

> **下游票**：#1711（2C-3 回填 / 2C-5 OCR / 2C-6 平台适配）、#1696（2A.1 源发现）

> **性质**：单篇已发布文章的实体级覆盖判定。只做注册表查询、官方频道与第三方 Shorts 的存在性发现；**本轮不下载任何素材、不写 pool**。
> 样本文章：[`articles/doubao-work-bytedance-enterprise-agent.md`](../../articles/doubao-work-bytedance-enterprise-agent.md)（2026-12-03 发布，避开 `content/agibot-funding-600b`）
> 明细：[`vertical-coverage-matrix-doubao-work-2026-12.csv`](vertical-coverage-matrix-doubao-work-2026-12.csv)
> 探测日期：2026-12-04 · 探测面：YouTube（registry + 官方频道 `/shorts` + Shorts 搜索）

## 0. 结论先行

1. **8 个新闻实体里只有 1 个 `vertical_ready`（Alibaba）**。其余 7 个都是缺口，且缺口不是一个类型：`needs_discovery` 2、`platform_gap` 2、`third_party_gap` 2、`horizontal_only` 1。
2. **叙事主体恰好全在缺口侧**：全文 60 行里 ByteDance 出现 15 次、Doubao 17 次、Feishu 16 次（Lark 另 5 次），三家没有一家能直接命中竖屏源；唯一 ready 的 Alibaba 只出现 1 次（竞品提及），Tencent 也只有 1 次。这说明「按已回填公司数」衡量覆盖率会系统性高估这篇稿子的可供给性。
3. **最便宜的补口是 Lark 与 Tencent**：两家官方 YouTube 都已有 Shorts 面（Lark 5+ 条客户故事/教程，Tencent Global 5 条 AI 主题），只差 2A.1 抽样判定，不需要新账号发现。
4. **Doubao 与 Volcano Engine 只能走第三方**：官方无 YouTube 面，第三方创作者/新闻 Shorts 存在，但授权、署名、中文烧字三项都未清，属于 §9 政策问题，不是采集问题。
5. **QuestMobile 不该找素材**：它是数据源（MAU 引用），没有视频面；正确路径是图表，不是 b-roll。

## 1. 样本与方法

- **样本选择**：取 `articles/` 中最近一次内容提交的已发布文章（`doubao-work-bytedance-enterprise-agent`，2026-12-03）。文章讲 ByteDance 的企业 Agent 产品 Doubao Work，横跨母公司、产品、平台、竞品与数据源，适合压测「实体跟随新闻」的覆盖理念。
- **实体提取**：正文出现的全部公司/机构名；产品名归并到母公司/品牌（`Doubao Work` → Doubao/ByteDance，`Qianwen Office` → Alibaba，`WorkBuddy` → Tencent）。人名（赵奇、谢欣）不计入实体。
- **registry 查询**：`node scripts/short-video/vertical-sources.mjs --entity "<name>" --json`，覆盖判定用 `vertical_ready` / `horizontal_only` / `needs_discovery` 三个既有字段。
- **官方频道发现**：对 registry 未覆盖的实体，用 `yt-dlp --flat-playlist` 探测候选 handle 的 `/shorts` 页（最多 5 条），只读标题与频道名，不下载。
- **第三方发现**：YouTube Shorts 搜索（`sp=EgIYAQ`）取前 4 条，记录频道与标题；只判「是否存在」，不判像素原生、不下载。
- **判定口径**：`vertical_ready` 只给 registry 已核实、原生比例 ≥50%、样本 ≥5 的源；发现到但未抽样的官方频道一律记 `needs_discovery`，不提前升格。

## 2. 实体矩阵

| #   | 实体                       | 文中角色               | registry                                        | 官方视频面（发现）                                                       | 第三方竖屏（发现）                                                                                               | 判定              | 缺口与下一步                                                               |
| --- | -------------------------- | ---------------------- | ----------------------------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- | ----------------- | -------------------------------------------------------------------------- |
| 1   | ByteDance                  | 母公司 / 叙事主体      | `bytedance`（B 站 P3 candidate）                | `@ByteDance` 官方频道存在；Shorts 面仅 1 条（2025 校招），无可用竖屏供给 | 未见系统性第三方竖屏                                                                                             | `horizontal_only` | 官方只有长片；用 Doubao/Feishu/Lark 产品素材替代。2A.1 复核是否值得保留 P3 |
| 2   | Doubao（豆包）             | 产品品牌 / 叙事主体    | 未注册                                          | 无官方 YouTube：`@DoubaoAI` 是吃播创作者、`@Doubao` 是葡语创作者         | 4 条中文创作者 Shorts（AI产品狙击手 kzhu、旭哥笔记、卷不动的一修哥等）；容器竖屏、像素原生未验；中文烧字；无授权 | `third_party_gap` | 官方只在 CN 平台（2C-6）；第三方需 §9 授权政策 + 2C-5 OCR                  |
| 3   | Feishu（飞书）             | 平台 / 叙事主体        | 未注册                                          | `@Feishu` 频道存在但 0 视频；官方视频面只在 CN                           | 国际版 Lark 官方 Shorts 5+ 条；第三方教程 Shorts 存在                                                            | `platform_gap`    | 用 Lark 官方替代；飞书 CN 平台账号留 2C-6                                  |
| 4   | Lark                       | 国际版平台             | 未注册                                          | `@LarkSuite` 官方，Shorts 5+ 条（Tanamera/MIFX 客户故事、Base 教程）     | —                                                                                                                | `needs_discovery` | 2A.1 抽样（预期 P1/P2）；与 Feishu 共用素材                                |
| 5   | Volcano Engine（火山引擎） | 云平台                 | 未注册                                          | 无 YouTube 频道（`@VolcanoEngine`/`@volcengine` 均 404）                 | 4 条第三方新闻 Shorts（UON News EV、CHINA CASE、ShanghaiEye、DEV-WRAP）；新闻授权未清                            | `third_party_gap` | §9 第三方政策；或 2C-6 抖音/B 站官方号                                     |
| 6   | Tencent                    | 竞品（WorkBuddy）      | `tencent`（B 站 P2 verified_channel，0/1 竖屏） | `@TencentGlobal` 官方，Shorts 5 条（AI 信任主题）                        | —                                                                                                                | `needs_discovery` | 2A.1 抽样；B 站 0/1 不足，不能当竖屏源                                     |
| 7   | Alibaba                    | 竞品（Qianwen Office） | `alibaba`（P0 `@AlibabaGroup`，27/27）          | 已核实原生竖屏                                                           | —                                                                                                                | `vertical_ready`  | 可直接用                                                                   |
| 8   | QuestMobile                | 数据源（MAU）          | 未注册                                          | `@QuestMobile` 占位频道 0 视频                                           | Shorts 搜索无相关结果（返回 Questrade 等无关内容）                                                               | `platform_gap`    | 数据走图表（chart-claim-agreement），不做素材                              |

### 2.1 汇总

| 判定              |  数量 | 实体                   |
| ----------------- | ----: | ---------------------- |
| `vertical_ready`  |     1 | Alibaba                |
| `needs_discovery` |     2 | Lark、Tencent          |
| `horizontal_only` |     1 | ByteDance              |
| `platform_gap`    |     2 | Feishu、QuestMobile    |
| `third_party_gap` |     2 | Doubao、Volcano Engine |
| **合计**          | **8** | —                      |

- **按实体命中率**：1/8 = 12.5%。
- **按叙事权重**：三家主体（ByteDance/Doubao/Feishu）命中 0；两个竞品里 Alibaba 命中、Tencent 缺口；数据源不适用。
- **缺口可修性**：2 家只差抽样（Lark/Tencent）；2 家只差平台接线（Feishu 走 Lark 替代；QuestMobile 走图表）；2 家只差授权政策（Doubao/Volcano Engine）；1 家结构性无竖屏（ByteDance 官方）。

## 3. 对后续工作的输入

### 3.1 2A.1（源发现与抽样）

1. **Lark `@LarkSuite`**：官方描述与 larksuite.com 一致，Shorts 面有客户故事与产品教程，按 P1/P2 候选抽样 10 条，重点判「9:16 容器内是否嵌 16:9 客户访谈」。
2. **Tencent `@TencentGlobal`**：Shorts 面是 AI 信任主题的剧情短片，叙事可用性高于企业宣传片；抽样时注意演员肖像与品牌 logo。
3. **ByteDance `@ByteDance`**：Shorts 面仅 1 条招聘片，建议维持 P3，不投入抽样。

### 3.2 2C-6（国内平台适配）

- Feishu、Doubao、Volcano Engine 的官方视频面只在 CN 平台（飞书/豆包/火山引擎官网、抖音、B 站）。这三家是 2C-6 的优先级，不是 2C-3 的缺口。
- 注意 #1707 已记录 TikTok/抖音 `blocked`、小红书 `rate-limited`；2C-6 开工前先确认平台可达性。

### 3.3 第三方政策（§9）

- Doubao 的第三方 Shorts 以中文 AI 创作者为主，内容质量参差、烧字重；Volcano Engine 的第三方 Shorts 是新闻号二次剪辑。
- 两者都需要先定：授权方式（书面/平台私信/CC）、署名格式、二次剪辑是否接受、中文素材英文化的成本上限。**政策未定前不入 pool**。

### 3.4 2C-5（OCR / text risk）

- 本矩阵里的第三方中文 Shorts 是 OCR 抽检的高优先级样本；官方 Lark/Tencent 素材以英文为主，风险低。

## 4. 边界

- 只探测 YouTube；TikTok / 抖音 / 小红书 / B 站未做（2C-6）。
- 「Shorts 存在」不等于「原生竖屏」：本轮不下载，像素级画幅判定留给 2A.1 抽样。
- 频道归属按 handle、频道名与描述判断；YouTube 无统一认证 API，`@LarkSuite` / `@TencentGlobal` / `@ByteDance` 的官方性仍待 2A.1 复核。
- 第三方「可行性」只到存在性与授权门槛，不代表可直接使用。
- 本矩阵不改变 registry；新发现的 handle 需走 2A.1 的核实与写表流程。

## 5. 相邻实体（非中国 AI 主体，仅记录）

| 实体            | 官方频道          | Shorts 面                  | 判定              | 说明                                                   |
| --------------- | ----------------- | -------------------------- | ----------------- | ------------------------------------------------------ |
| Slack           | `@SlackHQ`        | 有（Keynote Reactions 等） | `needs_discovery` | 文中作为 Feishu 的对标；非中国 AI 实体，不进 2A.1 队列 |
| Microsoft Teams | `@MicrosoftTeams` | 有（产品技巧类）           | `needs_discovery` | 同上                                                   |
| TikTok          | `@TikTok`         | 有（平台官方）             | `needs_discovery` | 发布平台本身；不作为新闻实体素材                       |
| TechCrunch      | `@TechCrunch`     | 有（Disrupt 片段）         | `needs_discovery` | 文中引用媒体，不是叙事主体                             |

> 相邻实体只做完整性记录；它们的缺口不进入本轮的优先级排序。
