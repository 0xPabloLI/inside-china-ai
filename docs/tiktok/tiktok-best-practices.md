# TikTok 短视频最佳实践（2025-2026）

> 数据来源：Hootsuite（2025-01, 2026-06）、Buffer（2025-10, 2025-12）、Social Media Examiner（2025-11）、Influencer Marketing Hub（2026-04）、Sprout Social（2026-02, 2026-03）、TikTok 官方（2025-06）。通过 web-access skill 抓取于 2026-08-01。
>
> 社区参考：sergebulaev/tiktok-skills（algorithm-heuristics.md, hook-formulas.md, voice-rules.md, scrub-rules.md, audit-checklist.md）。吸收于 2026-08-02。

## 算法机制

### 三大信号及权重

| 信号类型     | 权重 | 包含内容                                                   |
| ------------ | ---- | ---------------------------------------------------------- |
| **用户互动** | 最高 | 观看时长、完成率、重播、分享、评论、点赞、收藏、"不感兴趣" |
| **视频信息** | 中等 | 字幕、hashtag、音频、效果、屏幕文字、口播内容、视频长度    |
| **用户信息** | 最低 | 语言、国家、设备类型、时区                                 |

### 信号权重细分（2026 排名信号）

来源：TikTok "How TikTok recommends content" + Creator Portal + 创作者测试数据。

| 信号                             | 相对权重   | 说明                                  |
| -------------------------------- | ---------- | ------------------------------------- |
| **完成率 / 全片观看**            | 最高       | 排名器的基础；看到最后一帧            |
| **重播 / 循环**                  | 很高       | 一次重播 ≈ 一次新观看，信号"值得再看" |
| **分享（发给好友/转发）**        | 高         | 将视频注入新的关注者图谱              |
| **收藏**                         | 高         | 私密的"稍后看"信号；参考价值内容      |
| **评论**                         | 中高       | 真实评论线程信号"引发对话"            |
| **关注（从视频触发）**           | 高（长期） | 复合信号；一个关注 > 多个点赞         |
| **点赞**                         | 低         | 廉价肯定，轻量触达                    |
| **负面："<2s 划走、隐藏、举报"** | 重罚       | 快速划走是最强负面信号                |

**核心原则**：优化完成率、重播、分享、收藏，而非点赞。

### 2026 年关键变化

- **社区对齐 > 广泛传播**：niche relevance 比 broad reach 更重要
- **分享和重播**权重高于点赞
- TikTok 能**分析屏幕文字和口播内容**做分类（包括 auto-captions 和文字叠加）—称为 "Search Value"
- **不原创内容**（带水印、简单 GIF）不会推荐
- 16 岁以下创作者内容不推荐
- **60-90s 视频**现在被算法奖励（Creator Rewards Program + 高留存）— Sprout 2026
- **Qualified Views**：超过 5 秒的观看才算有效 — Sprout 2026
- 删除视频会影响账号（移除算法数据点，大量删除触发 spam 过滤）— Sprout 2026

### 触达放大器

- **强力循环**：设计最后一帧让视频干净重启。重播是将平均观看时长推过 100% 的最廉价方式。
- **趋势声音（早期使用）**：声音上升期前 1-3 天有触达加成。
- **原生文字和字幕**：屏幕文字、自动字幕、强封面都提升完成率和可达性。
- **评论回复视频**：视频回复既重启对话又给你一个免费的预热 Hook。
- **一致性和清晰 niche**：可识别的 niche 训练排名器知道给谁看你，提高每条视频的底线。

### 触达抑制器（避免）

- **慢或模糊的 Hook**：视频死亡的第一原因是第一秒没给留的理由。
- **其他平台水印**：TikTok 据报会降权带有其他平台 logo 的重新上传内容。导出干净。
- **互动诱饵**（"评论 YES"、"关注看下集"但没下集）被降权。
- **近似重复视频**：触发相似度惩罚。
- **15+ hashtag / 标签堆砌**：读起来像 spam，不买触达。
- **视频中段无聊长段**：注意力下降时剪更快或加 pattern break。

### 200-View Jail

新视频先展示给小样本观众评估质量。如果停留在 ~200 观看，说明内容质量或"包装"不够。解决方法：改进 hook、明确 niche、填充平台需求。

## Hook & 时长

| 规则            | 详情                                                    | 来源                         |
| --------------- | ------------------------------------------------------- | ---------------------------- |
| 前 3 秒决定一切 | 问问题、倒计时、预览结果                                | TikTok 官方 + Hootsuite 2026 |
| 前 6 秒 hook    | 制造悬念、惊喜或情绪                                    | TikTok 官方 2025             |
| 播放时长最重要  | 宁可 60s 高完成率，不要长视频低完成率                   | SME 2025                     |
| 60-90s 最优     | Creator Rewards Program 奖励 1min+ 视频，更高留存和 RPM | Sprout 2026                  |
| 可保存内容      | 让人想"保存稍后看" → 高完成率 + 重播                    | SME 2025                     |
| 短而精          | 快速剪辑、高密度信息                                    | Hootsuite 2025               |

### Hook 解剖：三层开场 + 时间预算

TikTok Hook 不是一个东西，而是前 1-3 秒同时开火的**三层**：

| 层              | 作用                         | 规则                                                          |
| --------------- | ---------------------------- | ------------------------------------------------------------- |
| **1. 口播线**   | 为 ~70% 开声音的观众着陆承诺 | 一口气说完；缩写+片段优于完整句；大声说数字；砍掉寒暄         |
| **2. 屏幕文字** | 为静音观众承载承诺           | 3-7 词；与口播词不同（两个角度）；无 em dash，最少标点        |
| **3. 开场画面** | 用动作/结果/意外物停住拇指   | 第一帧展示结果(T1)/张力(T8)/打断(T2)；无 logo、无问候、无慢推 |

**时间预算**：

| 节拍     | 时间     | 发生什么                   |
| -------- | -------- | -------------------------- |
| 第一帧   | 0.0s     | 画面击中（结果/张力/打断） |
| 口播线   | 0.0-1.5s | 声音承诺着陆               |
| 屏幕文字 | 0.0-2.0s | 静音承诺可读               |
| 转折     | 3.0s 前  | 建立留下去的理由           |

**循环闭合**：最后一帧和第一帧一样重要。重播 ≈ 新观看。设计结尾让第一帧第二次看起来不同。不要以"感谢观看"或 logo 结尾——那会杀死循环。

### Hook 句式模式（P1-P6 脚手架）

Agent 编写 hook 时使用 P1-P6 模式系统。模式是 _scaffold_ — 填空用于 80% 场景，独特故事可自由发挥（只要过 preflight 检查）。

| 内容类型 | 模式                                | 核心思路               |
| -------- | ----------------------------------- | ---------------------- |
| 突发新闻 | **P1** 结果先行                     | 数字/结果开头          |
| 深度分析 | **P5** 权威拆解 / **P2** 反直觉断言 | 权威信号或大胆重新定义 |
| 数据揭示 | **P1** 结果先行 / **P6** 清单承诺   | 数字先行或排名承诺     |
| 科普解释 | **P3** 好奇心缺口                   | 开缺口，结尾闭合       |

**填空模板**（P1a-P6b，口播句式 + 屏幕文字句式 + 适用场景）：见 `docs/research/tiktok-hook-patterns-best-practices.md` → "6 个核心句式模式 + 填空模板"。

**选择指引**：SKILL.md → Hook Pattern Selection（含 preflight checklist）。

### 旧版 Hook 公式（T1-T10，归档参考）

> T1-T10 是社区 skill 的原始分类。P1-P6 系统已替代其作为 agent 选择 hook 的主系统。T 编号保留用于交叉引用。

来源：sergebulaev/tiktok-skills `hook-formulas.md`。标注哪些适合新闻账号。

| 公式                | 目标   | 适合新闻? | 新闻场景示例                                                           |
| ------------------- | ------ | --------- | ---------------------------------------------------------------------- |
| **T1 冷开场结果**   | 完成率 | ✅ 高频   | "DeepSeek 融了 140 亿。这是泄露的投资者会议。" 画面：大数字 + 新闻徽章 |
| **T2 模式打断**     | 完成率 | ⚠️ 偶尔   | "别再相信中国 AI 落后的叙事了。" 画面：打破的刻板印象                  |
| **T3 具体数字揭示** | 收藏   | ✅ 高频   | "47 家中国 AI 公司拿到了 20 亿美元融资。大多数人猜偏了。"              |
| **T4 开放式问题**   | 评论   | ✅ 中频   | "为什么 DeepSeek 的模型成本只有 GPT-4 的 1/20？我测试了。"             |
| **T5 共鸣点名**     | 分享   | ❌ 低适配 | （个人共鸣场景，新闻账号少用）                                         |
| **T6 大胆断言**     | 评论   | ✅ 中频   | "DeepSeek 不是创业公司。它是量化基金的秘密武器。"                      |
| **T7 清单承诺**     | 收藏   | ✅ 中频   | "5 个你不知道的中国 AI 独角兽。第 3 个让我震惊。"                      |
| **T8 故事中段切入** | 完成率 | ⚠️ 偶尔   | （深度报道场景可用，但新闻多是数据驱动）                               |
| **T9 教程冷开场**   | 收藏   | ✅ 低频   | "这是用 DeepSeek API 搭建聊天机器人的方法。第一步，现在。"             |
| **T10 趋势借力**    | 分享   | ❌ 低适配 | （trending sound 场景，新闻账号少用）                                  |

**新闻账号 Hook 模式选择**：

- **首选**：P1 结果先行（含数字的突发新闻）
- **次选**：P5 权威拆解 + P2 反直觉断言（深度分析）
- **偶尔**：P6 清单承诺 + P3 好奇心缺口
- **少用**：P4 模式打断（偏个人创作者）；T5 共鸣、T8 故事、T10 趋势（这些偏个人创作者/娱乐方向）

### 视频长度

- **没有唯一最佳长度，只有最佳完成率**。选能完整交付一个想法的最短长度。15-34s 全看完的经常打败 3 分钟看 40% 的。
- **长视频（API 1-10 分钟）** 可用于教程和深度报道，但只有在留存能撑住时。不要为了凑长度注水。
- **API 限制**：caption ≤ 2,200 chars，视频 ≤ 10 分钟，≤ 4GB，MP4/MOV/WebM，最低 23 FPS。原生 App 允许更长 caption（4,000）和更长视频（60 分钟），但发布 API 执行更严格限制。

### 声音选择

- **趋势声音是分发杠杆，不是装饰。** TikTok 按声音分组视频；在上升期借用该集群的触达。
- **趁早抓住声音。** 上升前 1-3 天声音有最大加成。到处都是时，加成消失。
- **原创音频构建 niche 资产。** 你创建的被他人复用的声音成为指向你的分发渠道。
- **匹配声音到 niche。** 强行将趋势声音贴到冲突的 niche 读起来尴尬且损失信任。

### 发布频率限制

| 限制              | 值      |
| ----------------- | ------- |
| 每天 API 发布上限 | 15-20   |
| 每分钟视频数      | 最多 2  |
| 最短视频          | 3 秒    |
| 最长视频（API）   | 10 分钟 |

间隔发布，不要批量倾倒。1-3 条优质视频/天 胜过 10 条赶制的。

### 发布时间

| 受众                 | 最佳窗口（当地时间）                                  |
| -------------------- | ----------------------------------------------------- |
| 美国通用 / 生活方式  | 周二-周四 6-9 AM 和 7-10 PM                           |
| Gen-Z / 夜猫子       | 工作日晚 8 PM-午夜                                    |
| 创作者 / B2B / 教程  | 工作日上午晚些 10 AM-1 PM                             |
| **中国 AI 新闻受众** | 美东早 7-9 AM（亚洲收盘后）/ 晚 7-10 PM（亚洲开盘前） |

TikTok 的长尾比大多数平台更长：一条好视频可以持续浮出数天或数周，所以"糟糕时间"发布很少浪费。一致性打败完美时机。

## SEO & 发现

| 规则                    | 详情                                         | 来源           |
| ----------------------- | -------------------------------------------- | -------------- |
| TikTok SEO              | 关键词放屏幕文字、口播、字幕中               | Buffer 2026    |
| 3-5 个 hashtag          | 大类 + 小众混合，避免 #FYP                   | Buffer 2026    |
| 地理标签                | 本地内容算法优先推同区域用户                 | Hootsuite 2025 |
| Creator Search Insights | 查看热门搜索 + 内容缺口                      | Hootsuite 2025 |
| Google 索引 TikTok      | TikTok 视频被 Google 索引                    | Hootsuite 2025 |
| 屏幕外关键词无效        | TikTok 官方说只有屏幕上/描述中的文字才被使用 | SME 2025       |

### Caption 和 Hashtag

- **Caption ≤ 2,200 chars（API）**。这是平台上限，不是读者上限；feed 只露首屏那一段，后面折进 “more”。
- **首屏（第一条可见行）≤ 100 chars，硬上限 150。** 2026-09 的实测口径：TikTok 在约 70–100 chars 处折叠（[postlia](https://postlia.com/blog/tiktok-caption-length)、[1kreach](https://1kreach.com/blog/caption-first-lines-2026-125-character-preview-decides-anyone-reads)）。钩子、主体、最重要的数字必须在折线前说完。
- **正文（hashtag 行之前）≤ 200 chars，硬上限 300。** 50–150 是短文案甜区，150–500 适合教程/解释；新闻类默认走短文案（[typecount](https://typecount.com/blog/tiktok-caption-character-limit)）。长尾搜索价值交给标题、hashtag 和置顶评论，不靠正文堆。需要长说明时，先写短首屏，再用换行分段，不要写成一块 400 字的墙。
- **3-5 个 hashtag，混合 reach**。1 个大类、1-2 个 niche 定义、1-2 个视频特定。堆砌在 2026 无效。
- **Caption 可以引导评论。** Caption 里的具体问题（"哪个让你最惊讶？"）赚取评论线程，反馈触达。

> **门禁（2026-11-25 起）**：`generate-caption.mjs` / `verify-video.mjs` 对 `createdAt ≥ 2026-11-25` 的新包执行硬门：首屏 >150 或正文 >300 = FAIL；100/200 以上只 WARN。旧包按 `createdAt` 豁免，不追溯改已验收 caption。判定器只有一个：`scripts/short-video/lib/caption-readability.mjs`。

### Hashtag 策略（2026-08-08 调研定稿，2026-08-25 更新）

> 数据来源：tiktokhashtags.com（TikTok API 缓存数据）、TikTok Creative Center（trending 标签）、TikTok 搜索（竞品成功案例分析）、竞品情报库（`docs/research/tiktok-competitor-intelligence.md`）。
> 实体→hashtag 映射库（60+ 实体，7 层级）：`docs/research/china-ai-hashtag-mapping.md`。代码实现：`scripts/short-video/lib/caption-utils.mjs` → `ENTITY_HASHTAG_MAP`。
> 机器可读的流量数据以标签池 JSON 为唯一事实源（SSOT）；本节下方的人工策展表格是参考视图，数值、状态与新鲜度以标签池为准。
> **选标签的操作口径（角色分类、每条视频顺序、刷新时钟）见 [`hashtag-playbook.md`](hashtag-playbook.md)。** 本节保留调研背景、数据表和渠道；两处冲突时，以 playbook 的角色规则为准。

#### 核心原则

1. **3-5 个标签，偏少不偏多** — CapCut/TikTok 官方推荐
2. **错误标签 → 错误受众 → 快速划走 → 完播率下降 → 算法降权** — 比不打标签还差
3. **宁可少打，不可打错** — 不相关的 trending 标签有害无益

#### SSOT 标签池

机器可读的标签数据统一收在标签池 JSON 中（一条标签一条记录），不再散落在散文表格、硬编码数组和记忆里：

```text
scripts/short-video/config/hashtag-pool.json
```

每条记录字段：

| 字段 | 含义 |
| --- | --- |
| `tag` | 标签本体（含 `#`） |
| `kind` | `traffic` / `niche` / `entity` / `brand` / `trending` / `meta` |
| `views` / `posts` | 浏览量 / 帖子数（整数或 `null`） |
| `avgViewsPerPost` | 均帖浏览；仅 views 与 posts 都存在时按 `views/posts` 推导，不估算 |
| `status` | `ok` / `low-volume` / `saturated` / `unverified` / `deprecated` / `blacklisted` |
| `grade` | `A`：views+posts 已采样且新鲜；`B`：部分数据或偏旧；`C`：无数值，仅存在性验证 |
| `sampledAt` | 本条数据采样日期 |
| `source` | 数据来源（对应池内 `sources` 条目 id） |

辅助字段：`viewsText` / `postsText` 保留来源原始人类可读字符串；`url`、`notes` 记录出处与备注。池内另有 `blacklist`（黑名单标签，门禁直接 FAIL）与 `evergreen`（常驻标签）。

阈值不写死在代码里：新鲜度阈值集中在池 JSON 的 `thresholds` 段，改阈值改 JSON，不改代码（见下「数据新鲜度阈值」）。

#### 写 Tag 前门禁

任何标签写进 `meta.mjs.hashtags`、或交给 `deriveHashtags()` 之前，必须先跑门禁（content-pipeline.md Stage 3 Step 9a）：

```bash
node scripts/short-video/tag-preflight.mjs --content <slug>
```

发布前强校验：

```bash
node scripts/short-video/tag-preflight.mjs --content <slug> --strict
```

可选参数（契约原样）：`--platform tiktok`、`--json`、`--pool <path>`、`--snapshot <path>`、`--out <path>`。

门禁读取：① 标签池 JSON；② 最新的 trending 快照（`scripts/short-video/output/trending-snapshots/trending-YYYY-MM-DD.json`，可用 `--snapshot` 指定）；③ `meta.mjs` + `scene-data.mjs`，经 `deriveHashtags()` 得到基线集（遵守平台 profile 上限，TikTok 3–5 个）。

输出：先打印基线集，再给出排序后的 3–5 候选列表：`tag | kind | views/posts/avg | grade | verdict (keep/add/drop)` + 理由。

**退出码语义**：

| 退出码 | 含义 |
| --- | --- |
| 0 | 默认模式通过（可带 WARN，管线继续） |
| 1 | `--strict` 下有阻断项失败；未加 `--strict` 也直接 FAIL：出现黑名单标签、标签数超出平台 profile 上下限 |
| 2 | 硬错误：标签池缺失/损坏、内容 slug 缺失、scene-data 无法加载 |

**逐项检查与严重度**：

| 检查项 | 默认模式 | `--strict` |
| --- | --- | --- |
| 标签池年龄 > poolWarnDays / > poolFailDays | WARN / WARN | WARN / FAIL |
| trending 快照缺失 | WARN | WARN（降级，不失败） |
| 快照年龄 > snapshotWarnDays / > snapshotFailDays | WARN / WARN | WARN / FAIL |
| 单标签数据年龄 > tagWarnDays / > tagFailDays | WARN / WARN | WARN / FAIL |
| traffic / niche 标签 grade C（无数值） | WARN | FAIL |
| entity / brand 标签 grade C（仅存在性） | WARN（允许） | WARN（允许） |
| 标签不在池中 | WARN「unverified, add via research」 | FAIL |
| 快照有匹配标签但不在候选内 | WARN「consider metadata.trendingHashtags」 | WARN |

每条 WARN 必须在本轮记录处理结论：刷新标签池 / 补调研 / 接受 entity-brand 无聚合数据。静默跳过门禁 = 未完成。

#### 发布前二次校验（#1580）

`tag-preflight` 管「写进 `meta.mjs` 之前」。写死的 `meta.hashtags` 仍可能绕过策略，所以 `verify-video --pre` 与 `generate-publish-package` 会在发布前再跑一遍同一套 `lib/hashtag-quality.mjs`：

- 通过：标签池条目（非 blacklisted/deprecated）、主主体或第一公司、声明过的模型产品、`CATEGORY_ALLOWLIST` 里的真实受众类目。
- 拒绝：版本号（`#glm54`、`#v4`）、次级公司名、未声明品牌、活动名——这些没有搜索分类意图。
- 处置：通过后仍 ≥3 个标签时，坏标签自动丢弃并写入 `metadataJson.hashtagStrategy.droppedTags`（WARN）；过滤后不足 3 个则 FAIL，必须回 `meta.mjs` 补可搜索标签。

#### 数据新鲜度阈值

阈值与池 JSON `thresholds` 段一一对应；调整阈值只改 JSON，不改代码：

| 维度 | WARN 阈值 | FAIL 阈值（`--strict`） | JSON 字段 |
| --- | --- | --- | --- |
| 标签池整体年龄 | > 45 天 | > 90 天 | `poolWarnDays` / `poolFailDays` |
| trending 快照年龄 | > 7 天 | > 30 天 | `snapshotWarnDays` / `snapshotFailDays` |
| 单标签数据年龄 | > 60 天 | > 120 天 | `tagWarnDays` / `tagFailDays` |

快照缺失不按年龄判：见上表「trending 快照缺失」行，降级为 pool-only 继续。

#### 刷新与降级

**标签池维护 CLI**：

```bash
node scripts/short-video/tag-pool.mjs validate [--pool <path>] [--json]
# exit 0 = valid（允许带 warning）| exit 1 = invalid | exit 2 = 文件缺失/无法解析

node scripts/short-video/tag-pool.mjs show --tag "#ainews" [--pool <path>] [--json]
# 打印 kind, views, posts, avgViewsPerPost, status, grade, sampledAt, ageDays；exit 1 = 标签不在池中

node scripts/short-video/tag-pool.mjs ingest --from <research.json> [--dry-run] [--pool <path>]
```

`ingest` 合并调研结果到池中：绝不把非空值覆盖成 `null`，绝不编造数字；写入时更新 `pool.updatedAt` 与 `sources`，逐条打印 `old → new` 差异。先用 `--dry-run` 预览差异，确认后再落盘。

**调研渠道**：

- `node scripts/short-video/research-hashtags.mjs --tags deepseek,qwen --live` 走 Apify 远端批量查询，属**付费渠道**（免费额度 $5/月）；`--live` 启用远端请求前需用户批准，默认 dry-run。
- 免费渠道：TikTok `/tag/{hashtag}` 页面、HashtagRadar（tiktokhashtags.com），经 web-access CDP 打开（见下方「Hashtag 数据获取渠道」表）。

**降级策略**：

- trending 快照拿不到 → 降级为 pool-only，WARN，继续；不阻断本轮。
- 标签池缺失/损坏 → 硬停（退出码 2），按上面的维护命令先修复/刷新池子；不允许静默跳过门禁。

#### 2026-11-22 大盘标签二次复核

用同一个 TikTok 官方 `/api/challenge/detail` 口径，在已登录的自动化 profile 里二次采样，对照 2026-11-21 首次采样与仓库 2026-08 旧值：

| 标签 | 2026-11-21 官方 | 2026-11-22 官方 | 变化 | 仓库 2026-08 旧值 | 结论 |
| --- | --- | --- | --- | --- | --- |
| `#ainews` | 666,161,468 / 85,811 | 666,340,183 / 85,933 | +0.03% / +0.14% | 68.7M / 8.9K | 10 倍差来自旧缓存，不是一夜增长 |
| `#technews` | 6,580,695,052 / 366,742 | 6,584,489,354 / 367,092 | +0.06% / +0.10% | 1B / 78.4K | 同上；官方口径稳定 |

判据：两次官方采样相隔约 12 小时，`#ainews` 和 `#technews` 的 views/posts 都只变动 0.1% 量级。HashtagRadar 的 2026-08 缓存值明显落后，不能当增长曲线；对外只用官方 API 的当前计数，不把 10 倍差写成“涨了 10 倍”。

#### 平台扩展边界（暂不启用）

当前标签池只服务 TikTok（`platform: "tiktok"`，3–5 个标签）。抖音、小红书、YouTube Shorts 暂不扩池，避免把不同平台的计数口径混进同一张表。

以后扩展时，沿用同一套边界：每个平台一份独立 pool 或在记录上加 `platform` 维度；平台专属 profile 负责标签数量上限和禁止标签；`tag-preflight.mjs --platform <name>` 只在对应 profile 存在时才接受该平台。没有平台 profile 时不得用 TikTok 的 pool 代跑其他平台。

#### 标签池

**广泛触达标签**（`broad`，可选 0–1 个；不默认全带）：

| 标签        | 浏览量 | 帖子数 | 均帖浏览 | 说明                                       |
| ----------- | ------ | ------ | -------- | ------------------------------------------ |
| `#ainews`   | 666M   | 85.9K  | 7,754    | **最佳 ROI**：低竞争、高精准、内容完全吻合；2026-11-22 官方二次复核 |
| `#technews` | 6.6B   | 367K   | 17,937   | 科技新闻专用，受众精准；2026-11-22 官方二次复核 |
| `#news`     | —      | —      | —        | 2026-08-25 新增：竞品情报 3/16 使用        |

**账号常驻标签**（`evergreen`，内容确属 China AI / AI news 时带 1–2 个）：

| 标签       | 说明                      |
| ---------- | ------------------------- |
| `#chinaai` | 品牌 niche 标签，内容确属 China AI 时携带 |
| `#ainews`  | AI 新闻栏目标签；已列入上方 broad，按本条内容决定是否占用触达位 |

**辅助流量标签**（自动补位用，根据内容选 0-1 个）：

| 标签                      | 说明                                                    |
| ------------------------- | ------------------------------------------------------- |
| `#ai`                     | 2026-08-25 提升：竞品 9/16 使用，从"可选"提升为补位候选 |
| `#artificialintelligence` | 2026-08-25 新增：竞品 4/16 使用，比 #ai 更精准          |

**垂直/实体标签**（`topic`，仅当本条视频讲到该实体/事件时带 1-2 个）：

| 标签          | 浏览量 | 匹配关键词                                               |
| ------------- | ------ | -------------------------------------------------------- |
| `#deepseek`   | 1.3B   | deepseek, 深度求索                                       |
| `#chatgpt`    | 8.3B   | openai, gpt, chatgpt                                     |
| `#openai`     | 1.5B   | openai                                                   |
| `#bytedance`  | —      | bytedance, 字节跳动                                      |
| `#alibaba`    | —      | alibaba, 阿里, 阿里云                                    |
| `#qwen`       | —      | qwen, 通义, 通义千问（2026-08-25 新增，独立于 #alibaba） |
| `#tencent`    | —      | tencent, 腾讯, hunyuan                                   |
| `#baidu`      | —      | baidu, 百度, ernie, 文心                                 |
| `#nvidia`     | —      | nvidia, 黄仁勋                                           |
| `#kimi`       | —      | moonshot, kimi, 月之暗面                                 |
| `#huawei`     | —      | huawei, 华为, pangu, 盘古                                |
| `#zhipu`      | —      | zhipu, 智谱                                              |
| `#glm`        | —      | glm, GLM（2026-11-16 公司+模型双锚，独立于 #zhipu）      |
| `#futuretech` | 2.9B   | future, 未来, 前沿                                       |
| `#chinanews`  | —      | china, chinese, 中国                                     |
| `#opensource` | —      | open source, 开源                                        |

**排除/限制自动候选的标签**（调研后决定）：

| 标签                     | 排除原因                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `#techtok` (41.6B)       | 内容太杂（手机壳、PC装机、游戏），引来错误受众                                                                                                                                                                                                                                                                                                                                                                    |
| `#technology` (34.2B)    | 同上，竞争极大（140万帖），内容被淹没                                                                                                                                                                                                                                                                                                                                                                             |
| `#chinatech`             | tiktokhashtags.com 无数据，TikTok 标签页内容很少                                                                                                                                                                                                                                                                                                                                                                  |
| `#madeinchina`           | 内容偏制造/产品，不是 AI 科技                                                                                                                                                                                                                                                                                                                                                                                     |
| `#creatorsearchinsights` | **不自动候选，但不黑名单**（2026-08-26 决策；2026-10-11 复测更新）：它是元标签（告知 TikTok 内容来源于 Creator Search Insights），不是内容标签；Buffer 和 TikTok 官方都推荐使用。`BLACKLISTED_HASHTAGS` 中已移除——`deriveHashtags()` 不会自动加入它；Agent 在使用 CSI 发现内容 gap 时手动通过 `metadata.hashtags` 加入。**2026-10-11 复测（去重后 11 条视频）：带它 6 条平均 298 播放 vs 不带 5 条平均 313（约 5% 差，落在噪声内；播放最高的 651 恰恰带了它）。原先的「-48%（使用 112 vs 不使用 216）」是 2 vs 3 样本的产物，已作废。结论：带上无害、别指望它给量；唯一要守的是"标签必须准确描述本条视频"。** |

#### TikTok Creative Center Trending 检查

**每周做一次趋势扫描**（通过 web-access skill），不是每条视频都全量重查：

1. 打开 `https://ads.tiktok.com/creative/creativeCenter/trends/hashtag?period=7&region=US`
2. 检查**所有类别**的 trending 标签（不只 Tech & Electronics）
3. 如果发现 trending 标签与视频内容高度相关 → 写入 `metadata.trendingHashtags` 字段，`deriveHashtags()` 会自动将其纳入候选（最多 1 个，优先替换最低优先级的垂直标签）
4. 如果没有相关的 → 继续用 curated 标签池，在 metadata 中注明 `trendingChecked: true`

> **注意**：截至 2026-08-08，7天/30天/90天 trending 中 Tech & Electronics 类别均为 0 个标签。Trending 被娱乐、游戏、购物主导。但这不意味着以后不会出现——重大 AI 事件时可能有科技标签上榜。

#### Hashtag 数据获取渠道

Hashtag 策略的数据来源分**运行时**（每周趋势扫描 + 单条视频候选校验）和**调研期**（定期更新标签池时执行）两个层面：

**运行时渠道**（每周趋势扫描；单条视频只对候选标签做单标签校验）：

| 渠道                   | 方式                              | 费用 | 用途                                   |
| ---------------------- | --------------------------------- | ---- | -------------------------------------- |
| TikTok Creative Center | web-access CDP 打开 trending 页面 | 免费 | 发现与视频内容高度相关的 trending 标签 |

**调研期渠道**（定期更新 `ENTITY_HASHTAG_MAP` + `CORE_TRAFFIC_HASHTAGS` 数据时使用）：

| 渠道                              | 方式                                       | 费用              | 用途                                      |
| --------------------------------- | ------------------------------------------ | ----------------- | ----------------------------------------- |
| TikTok `/tag/{hashtag}` 页面      | web-access CDP 直接打开                    | 免费              | 验证 hashtag 是否存在 + 查看浏览量/帖子数 |
| HashtagRadar (tiktokhashtags.com) | web-access CDP 打开 `/hashtag/{tag}/` 页面 | 免费              | 查看浏览量/帖子数/均帖浏览量/相关标签     |
| Apify TikTok Hashtag Scraper      | API 调用                                   | 免费额度（$5/月） | 批量查多个 hashtag 的 views/posts/related |

**CDP fallback 原则**：所有需要 JS 渲染的页面都用 web-access CDP（有登录态/cookie，能执行 JS）。`web_fetch` 和 `curl` 对 TikTok 页面无效（反爬 + JS 渲染）。

**Apify 整合方式**（Free plan 每月 $5 credit，适合批量查询）：

```bash
# JS 客户端已实现：scripts/short-video/lib/apify-client.mjs
# CLI 入口：scripts/short-video/research-hashtags.mjs
# 用法：node scripts/short-video/research-hashtags.mjs --tags deepseek,qwen --live
# 默认 dry-run 模式， --live 启用远端请求
# 需要 APIFY_TOKEN 环境变量（见 .env.local.example）
# Apify Actor: clockworks~tiktok-scraper（参考实现见 docs/refs/tiktok-skills/lib/apify_client.py）
# 输出：output/hashtag-research/<date>.json
# 免费额度覆盖约 500 次/月查询，足够季度更新
```

**Hashtag 库定期更新流程**见 `docs/analytics-workflow.md` → Hashtag 库维护。

#### 代码实现

- SSOT 标签池：配置文件在 `scripts/short-video/config/` 下的 `hashtag-pool.json`；加载/校验/查询/新鲜度/ingest 由 `lib/hashtag-pool.mjs` 承担；池维护 CLI（validate / show / ingest）为 `tag-pool.mjs`。
- 写标签前门禁：`tag-preflight.mjs`（命令、退出码与检查项见上「写 Tag 前门禁」）。
- 标签池定义：`scripts/short-video/lib/caption-utils.mjs` → `CORE_TRAFFIC_HASHTAGS` + `ENTITY_HASHTAG_MAP` + `PAD_CANDIDATES` + `BLACKLISTED_HASHTAGS`
- 自动推导：`deriveHashtags()` 函数 — 总是包含 `#ainews` + `#chinaai`，根据内容匹配实体标签（`keyEntities.companies` + 归一到 SSOT 品牌白名单的 `keyEntities.models`，公司+模型双锚），不足时用 `PAD_CANDIDATES`（#ai → #artificialintelligence → #news）补位，黑名单标签自动过滤；未收录的模型品牌不输出，避免版本号垃圾标签
- 分类输出：`classifyHashtags()` 函数 — 将最终标签分类为 traffic/brand/vertical/trending，返回 `selectionMode`（auto/manual）
- 输出分类：`generate-caption.mjs` → `tiktok-metadata.json` 中的 `hashtagStrategy` 字段（含 `selectionMode`）
- Apify 调研客户端：`scripts/short-video/lib/apify-client.mjs` → `createApifyClient()` + `fetchHashtagVideos()`（默认 dry-run， `--live` 启用远端请求）
- 调研 CLI 入口：`scripts/short-video/research-hashtags.mjs` — `--tags`、`--live`、`--max-items`、`--max-cost`，输出到 `output/hashtag-research/<date>.json`
- 竞品情报库：`docs/research/tiktok-competitor-intelligence.md` — 16 条竞品爆款 + 自有视频 analytics
- Analytics 联动：`docs/analytics-workflow.md` → Hashtag 效果追踪 + Analytics → Pipeline 联动机制

### 发布设置（platformSettings.tiktok）

- **viewerSetting 实际必需。** 用 `PUBLIC_TO_EVERYONE` 获取触达。`SELF_ONLY` 是端到端测试草稿的安全方式。
- **已知布尔反转 bug**。allowComments/allowDuet/allowStitch 可能映射到 TikTok 的 `disable_*` 标志，所以布尔值可能反转。用 `SELF_ONLY` 草稿测试后再信任。
- **commercialContent 披露**。如果视频推广品牌或付费合作，设置 `commercialContent` + `brandOrganic`（自有品牌）或 `brandedContent`（付费）。仅 `commercialContent` 会被拒绝。
- **未审核 App 只能发 PRIVATE**。发布 App 通过 TikTok 审核前，所有帖子强制 `SELF_ONLY`。

## 内容策略

### 通用策略

| 策略               | 详情                                 | 来源                    |
| ------------------ | ------------------------------------ | ----------------------- |
| 填补需求           | 看同领域什么火了，做你的版本填需求   | SME 2025                |
| 签名风格           | 让人一眼认出（固定开场、颜色、场景） | Buffer 2026             |
| 系列内容           | 围绕一个主题做系列                   | Buffer 2026             |
| 回答 FAQ           | 从评论区挖掘问题做成视频             | Hootsuite 2025          |
| 趋势变体           | 跟趋势但加自己的风格                 | Hootsuite 2025          |
| 真实性 > 精致度    | TikTok 文化偏好真实、随意的内容      | Buffer 2026 + Hootsuite |
| 应用内编辑         | 在 TikTok/CapCut 内编辑，算法优先推  | Google AI + Buffer      |
| Pattern Interrupts | 快速切换、文字叠加、动态转场         | Google AI               |
| 字幕和视觉元素     | 增加可达性 + 参与度                  | Hootsuite 2025          |

### 新闻账号专用策略

社区 skill 的内容策略偏个人创作者。以下是适配 China AI News 的等价方案：

#### 内容支柱（替代个人 Creator Pillar）

| 支柱         | 占比 | 说明                       | Hook 模式                  |
| ------------ | ---- | -------------------------- | -------------------------- |
| **突发新闻** | 40%  | 融资、政策、重大事件首发   | P1 结果先行                |
| **深度分析** | 30%  | 拆解事件背景、影响、因果链 | P5 权威拆解、P2 反直觉断言 |
| **数据揭示** | 20%  | 排行榜、对比、可视化数据   | P1 结果先行、P6 清单承诺   |
| **科普解释** | 10%  | AI 概念解释、技术原理      | P3 好奇心缺口、P5 权威拆解 |

#### 文章转视频工作流（替代 tt-repurposer）

社区 skill 的 Repurposer 将 LinkedIn/blog 转为 TikTok 脚本。我们的等价方案：

1. **提取骨架**：从素材中提取唯一的核心事实/数字/因果链。不要保留所有文字，只保留点。
2. **打开就给结果**：TikTok 第一秒决定。先给结果，不是背景。原文的开头几乎永远活不下来。
3. **重新设计 Hook**：用 P1/P2/P3/P5 模式 + 填空模板写前三秒。
4. **每行一口气说完**：改写每句让它能一口气说出。缩写、片段、短句。如果一口气读不完，砍。
5. **砍掉书面化痕迹**：去掉"据报道"→改为"Bloomberg 报道"；去掉"值得注意的是"→砍掉；去掉书面从句→改短。
6. **加趋势角度（可选）**：如果当前有 trending 话题可以关联，加入。不强求。

#### 新闻趋势发现（替代 tt-trend-mapper）

社区 skill 的 Trend Mapper 将 trending sound 适配到 niche。新闻账号不需要跟 trending sound，但需要监控哪些 China AI 话题正在热：

| 监控渠道                         | 检查什么                       | 频率 |
| -------------------------------- | ------------------------------ | ---- |
| X/Twitter                        | #ChinaAI #DeepSeek 热门帖      | 每日 |
| 36氪 / 量子位 / 机器之心         | 头条文章                       | 每日 |
| TechCrunch / Bloomberg / Reuters | China AI 标签                  | 每日 |
| TikTok 搜索                      | "China AI" 搜索热度 + 热门视频 | 每周 |
| 天眼查 / 企查查                  | 融资事件                       | 每周 |

**决策框架**：

- 话题正在爆发（24h 内多源报道）→ **立即做突发新闻**（P1 Hook，30-40s；单点快讯可走 20-28s 短档，3–4 场 / ≤70 词）
- 话题持续发酵（48h+ 多角度分析出现）→ **做深度分析**（P5/P2 Hook，40s 默认；45-70s 需 `scenePlan.reason`）
- 有排行榜/对比数据可用 → **做数据揭示**（P1/P6 Hook，30-40s）
- 话题冷却但有科普价值 → **做解释视频**（P3 Hook，40s 默认；45-70s 需 `scenePlan.reason`）

#### 内容日历（替代 tt-content-planner）

社区 skill 的 Content Planner 按支柱混合做周计划。新闻账号的事件驱动特性意味着无法完全预排，但仍可建立节奏：

| 周       | 突发新闻              | 深度分析      | 数据揭示        | 科普         |
| -------- | --------------------- | ------------- | --------------- | ------------ |
| 频率     | 2-3 条/周（事件驱动） | 1-2 条/周     | 1 条/周         | 0-1 条/月    |
| 制作窗口 | 事件发生后 6h 内      | 事件后 24-48h | 周末/数据发布日 | 无事件空闲时 |
| 时长目标 | 20-28s（单点）/ 30-40s      | 40s（45-70s 需 reason） | 30-40s         | 40s（45-70s 需 reason） |

**Hook 批处理**：社区 skill 的 hook-batching 概念对新闻账号意味着——在无突发新闻时，预先准备好 3-5 个常青话题的 scene-data 草稿（独角兽榜单、技术原理解释、行业对比），事件来时只需改 Hook 即可快速发布。

#### 品牌账号设置（替代 tt-profile-optimizer）

社区 skill 的 Profile Optimizer 针对个人创作者。品牌账号适配：

| 要素                | 品牌账号建议                                                               |
| ------------------- | -------------------------------------------------------------------------- |
| **头像**            | 品牌 logo（纯图标版 `china-ai-news-mark.svg`），高对比，小圆内可读         |
| **名称（可搜索）**  | "China AI News" — 名称字段被 TikTok 搜索索引                               |
| **用户名**          | @chinaainews — 短、可说、无乱数字                                          |
| **Bio（80 chars）** | "China AI news, data, and analysis. Follow for what Western media misses." |
| **链接**            | 1k 粉以下：Bio 引导 + 置顶视频评论区放链接。1k+：放官网链接                |
| **置顶视频**        | 前 3 条 = 最佳证明：1 条突发新闻、1 条深度分析、1 条数据揭示               |
| **定位语**          | "We cover what Western media misses about China AI" — 所有内容服务这句话   |

#### 竞品情报（替代 tt-audience-insights）

社区 skill 用 Apify 付费服务读 TikTok 数据。免费等价方案：

| 监控对象         | 方法                                                            | 频率 |
| ---------------- | --------------------------------------------------------------- | ---- |
| 竞品 TikTok 账号 | 手动搜索 "China AI" / "Chinese tech" 相关账号，看哪些视频播放高 | 每周 |
| 热门 hashtag     | TikTok 搜索 "China AI" 看推荐 hashtag                           | 每周 |
| 高播放视频结构   | 看竞品爆款的前 3 秒、时长、字幕风格                             | 每月 |
| 评论区需求       | 看竞品评论区高频问题 → 做成视频                                 | 每月 |

## 语音规则与去 AI 味

来源：sergebulaev/tiktok-skills `voice-rules.md` + `scrub-rules.md`。适配 TTS 语音合成场景。

### 硬规则

1. **无 em dash（`—`）、en dash（`—`）、双 dash（`--`）** 在口播或屏幕文字中。2026 年最大 AI 痕迹，屏幕上读起来像错字。用 `..` 或换行代替。
2. **写口语，不写书面语。** 缩写、短句、句子片段。如果你不会对朋友大声说出来，砍掉。
3. **大写品牌名**（DeepSeek、Bloomberg、TikTok）。小写品牌名读起来像粗心。
4. **具体数字胜过形容词。** "3 次尝试"胜过"几次尝试"。"47 分钟"胜过"很久"。Hook 里一个具体数字赚观看。
5. **一个视频一个想法。** 30 秒承载一个承诺。两个想法意味着两个视频。
6. **说 Hook，不要埋它。** 第一句口播和第一条屏幕文字都在前 1-3 秒。

### 口播脚本规则

- **大声朗读后再信任它。** 页面上看着没问题但说出来结巴的句子，上镜头也会结巴。砍掉让你结巴的从句。
- **砍掉寒暄。** "Hey guys, so today..." 是三秒无用。直接打开给结果或张力。
- **句子片段是好事。** "No tripod. No mic. One light." 读起来像真人，不像提词器。
- **一口气一行。** 如果一行需要两口气，在自然呼吸处拆分。TikTok 的节奏比你以为的快。
- **说出数字。** "two point four times" 说出来比屏幕上闪 "2.4x" 但没配音更有力。

### 词汇黑名单

> 机器判据以 `scripts/lib/deai-rules.mjs` 的 `AI_VOCABULARY` 为准（视频侧 re-export 为 `AI_BLACKLIST`）。下表是按口播场景分类的视图，增删词先改代码，再同步这张表。

口播或 caption 中**永不使用**：

| 类别        | 黑名单词                                                                                                                  |
| ----------- | ------------------------------------------------------------------------------------------------------------------------- |
| AI 工具标记 | `oaicite`, `contentReference`, `turn0search0`, `:contentReference[...]`                                                   |
| AI 知识截止 | "As of my last update", "I cannot browse"                                                                                 |
| AI 模板     | `[Your Name]`, `[insert hook]`, `[brand]`                                                                                 |
| AI 包装语   | "Certainly!", "Sure, here is", "I hope this helps"                                                                        |
| 书面化动词  | leverage, utilize, facilitate, streamline, robust, seamless, delve, navigate, unlock, harness, foster, cultivate          |
| 书面化副词  | fundamentally, essentially, ultimately, crucially, notably, moreover, furthermore                                         |
| 书面化名词  | landscape, ecosystem, paradigm, realm, tapestry, journey, myriad                                                          |
| 陈词滥调    | "It's not just X, it's Y", "In today's fast-paced world", "game-changer", "deep dive", "at the end of the day", "dive in" |
| 开场废话    | "Hey guys", "what's up everyone", "In this video, I will...", "without further ado", "don't forget to like and subscribe" |
| 死板收尾    | "thanks for watching", "What do you think?", "Drop your thoughts below", "Let me know in the comments"                    |

### 词汇替换表

| AI 词                                    | 说成                |
| ---------------------------------------- | ------------------- |
| leverage                                 | use                 |
| utilize                                  | use                 |
| facilitate                               | help / run          |
| streamline                               | speed up / simplify |
| robust                                   | solid               |
| seamless                                 | smooth              |
| delve into                               | look at / get into  |
| navigate                                 | handle / deal with  |
| unlock                                   | get / open up       |
| harness                                  | use                 |
| foster                                   | build               |
| fundamentally / essentially / ultimately | （直接删掉）        |
| in order to                              | to                  |

### 口语化修复（文字 humanizer 容易漏的部分）

| 痕迹                                          | 修复                                                                |
| --------------------------------------------- | ------------------------------------------------------------------- |
| 完整语法句                                    | 缩写+片段："It is important to note that" → "and here is the thing" |
| 完美三段式（"faster, cheaper, easier"）       | 打破：保留两个，一个具体化                                          |
| 提词器节奏（每行长度相近）                    | 在长行之间加一句短拳                                                |
| 需要两口气说的行                              | 在自然呼吸处拆分                                                    |
| 被动语态（"mistakes were made"）              | 改主动："i messed up the first take"                                |
| 堆叠对冲（"I think maybe it could possibly"） | 一个自信断言                                                        |
| Hook 和屏幕文字完全相同                       | 改写一个成不同角度                                                  |

### 回填目录（Pass 3 指纹）

在去 AI 味后回填至少前两项（内容允许时）：

- **1 个具体数字** 在 Hook 中（"47 minutes", "3 takes", "$12"）
- **1 个命名实体**（真实工具、App、人名、地点）
- **1 个第一人称具体细节**（"the third take", "my 2am edit"）
- **说话者的真实语调**（他们的俚语、节奏）。如有声音样本则匹配。

**永不编造数字或细节。** 如果脚本需要一个但用户没给，问。

### 朗读测试（最后执行）

以 TikTok 节奏（比你以为的快）大声朗读最终脚本。标记任何：

- 唯一口气到末尾就断气的行
- 读结巴的从句
- 听到一个你永远不会对朋友说的词

如果一行没通过朗读测试，它就不合格，不管页面上看着多干净。

## 发布策略

| 规则            | 详情                                     | 来源           |
| --------------- | ---------------------------------------- | -------------- |
| 3-5 次/周       | Buffer 数据显示的最佳频率                | Buffer 2026    |
| 非高峰时段      | 竞争少，算法更容易推                     | Google AI      |
| 发布后前 1 小时 | 立即回复评论，增加互动信号               | Hootsuite 2025 |
| 视频寿命        | 大部分观看集中在前几天，偶尔 30 天后复活 | SME 2025       |
| 两个账号策略    | 一个休闲刷、一个专注研究领域内容         | SME 2025       |

## TikTok 官方创意最佳实践（2025-06）

| 原则         | 详情                                           |
| ------------ | ---------------------------------------------- |
| TikTok first | 用声音/音乐、竖屏 9:16、≥720P、UI 安全区域内   |
| 真实性       | DIY 或不过度精修风格，匹配 UGC 调性            |
| 趋势         | 用趋势、meme、challenge 制作新内容             |
| Hook         | 前 6 秒制造悬念/惊喜/情绪，前 3 秒引入内容主张 |
| 文字叠加     | 每秒 5-10 词，提供上下文                       |
| 转场效果     | 用贴纸、图形、转场保持参与度                   |
| 强 CTA       | 引导观众思考、感受或行动                       |
| 多样化素材   | 每个 ad group 3-5 个不同创意                   |

## 拍摄前审计清单（阈值化）

来源：sergebulaev/tiktok-skills `audit-checklist.md`。阈值明确，可重复执行。

### Blocker（任一 = FAIL）

| #   | 检查项            | 阈值                                          | 自动化                                   |
| --- | ----------------- | --------------------------------------------- | ---------------------------------------- |
| B1  | Em/en/double dash | 口播或屏幕文字中存在任何                      | ✅ 代码                                  |
| B2  | 结果前有开场      | 问候语（hey/hi/hello/what's up 等）           | ✅ 代码（问候语）; ⚠️ agent（logo/慢推） |
| B3  | 书面非口播 Hook   | "In this video I will.." 式开头               | ✅ 代码                                  |
| B4  | Hook == 屏幕文字  | ≥80% 词汇重叠 = FAIL；50-80% = WARN           | ✅ 代码（三级）                          |
| B5  | 未兑现承诺        | Hook 承诺了视频从不展示的结果                 | ⚠️ agent 判断                            |
| B6  | Caption 长度      | > 2,200 chars（含 hashtag）                   | ✅ generate-caption.mjs                  |
| B7  | AI 词汇           | 任何黑名单词（~40 个，见 `tiktok-rules.mjs`） | ✅ 代码                                  |
| B8  | 商业披露          | commercialContent=true 但品牌标志均 false     | 发布时 API 设置                          |
| B9  | 死板收尾          | 以"thanks for watching"/"subscribe"结尾       | ✅ 代码                                  |
| B10 | Caption 可读性    | 首屏 >150 chars 或正文 >300 chars（新包）     | ✅ caption-readability + verify-video B6 |

### Warning（标记修复建议，不 fail）

| #      | 检查项          | 阈值                               | 自动化                              |
| ------ | --------------- | ---------------------------------- | ----------------------------------- |
| ~~W1~~ | ~~Hook 无数字~~ | ~~零个可放数字的地方未放~~         | **已升级为 Blocker**（代码为 FAIL） |
| W2     | Hashtag 数量    | 6 个或更多，或任何句中 hashtag     | ✅ generate-caption.mjs（限制 3-5） |
| W3     | 无循环闭合      | 最后一帧不重启视频                 | ✅ 代码（WARN）                     |
| W4     | 提词器节奏      | 所有行长度在 ~15% 内               | ✅ 代码（WARN）                     |
| W5     | 空三段式        | 无具体项的 rule-of-three           | ⚠️ agent only（不可自动化）         |
| W6     | 两口气行        | 任何无法一口气说完的行             | ✅ 代码（WARN，≤25 词）             |
| W7     | CTA 堆叠        | 3 个或更多行动号召                 | ✅ 代码（WARN）                     |
| W8     | viewerSetting   | 未设，或在未审核 App 上声称 public | 发布时设置                          |
| W9     | 无主要目标      | 同时追完成率+收藏+评论+分享        | ✅ 代码（WARN，>2 goal signals）    |
| W10    | Caption 软上限  | 首屏 >100 chars 或正文 >200 chars  | ✅ 代码（WARN，新包硬门在 150/300） |

### 评分

- **任一 blocker 存在**：FAIL。先返回 blocker，提供自动改写选项。
- **无 blocker，有 warning**：PASS WITH WARNINGS。按对完成率的影响排序列出 warning 及修复。
- **无 blocker，无 warning**：PASS。加 info 注释和长度/循环注释。

## 不推荐内容（Hootsuite 2026 + Sprout 2026）

- 带水印的内容、简单 GIF
- "Like-for-like" 假互动（互相点赞交换）
- 16 岁以下创作者
- 引导用户离开平台的 Live 内容
- 仇恨言论、危险活动、虚假信息等

## TikTok 统计数据（Sprout Social 2026）

- 月活用户：19.9 亿（全球第五大社交平台）
- 2025 年下载量：6.44 亿次（第一）
- 日均使用时长：所有社交 App 中最高
- 参与率：3.73%（所有社交平台最高，其他平台 <1%）
- 最大用户群：25-34 岁（35.3%），其次 18-24 岁（30.7%）
- 美国月活用户：1.36 亿
- 72% 的 Gen Z 有 TikTok 账号

## 技术规格

- 分辨率：1080×1920（9:16 竖屏）
- 帧率：23fps 推荐，最高 60fps
- 最短 3 秒，最长 10 分钟（上传可达 60 分钟）
- 格式：MP4、MOV、WebM

## 账号健康管理

> 来源：TikTok Creator Portal + Sprout Social 2026 + 自媒体实战方法论（乱码老师 × 小川，2026-08-05）。账号健康是长期增长的基础——算法会记录每条内容的表现并影响后续触达。

### 为什么账号健康重要

TikTok 算法为每个账号建立「内容质量画像」。连续发布低完成率/低互动的视频会拉低账号的整体推荐权重，导致后续视频即使质量好也难以获得初始流量池推荐。反之，稳定发布高质量内容会积累「信任分」，获得更宽容的初始流量池和更快的算法学习速度。

### 核心指标监控

| 指标                 | 健康范围         | 危险信号                 | 数据来源         |
| -------------------- | ---------------- | ------------------------ | ---------------- |
| **完成率**           | ≥50%（60s 视频） | <30%                     | TikTok Analytics |
| **平均观看时长**     | ≥视频时长 50%    | <25%                     | TikTok Analytics |
| **分享率**           | ≥1% of views     | <0.3%                    | TikTok Analytics |
| **收藏率**           | ≥0.5% of views   | <0.1%                    | TikTok Analytics |
| **关注转化率**       | ≥0.5% of views   | 0（连续 5 条无新增关注） | TikTok Analytics |
| **For You 流量占比** | ≥60%             | <30%（算法不推荐）       | TikTok Analytics |

### 账号健康红线

来自自媒体实战方法论 + TikTok 官方指南的综合：

| 红线                   | 原因                                       | 后果                               |
| ---------------------- | ------------------------------------------ | ---------------------------------- |
| **不发低质量内容**     | 算法记录「这条没人看」→ 拉低账号权重       | 后续好内容也难获推荐               |
| **不批量删除视频**     | 删除移除算法数据点；大量删除触发 spam 过滤 | 账号被限流或 shadowban             |
| **不搬运/带水印内容**  | TikTok 不推荐非原创内容                    | 视频零推荐，严重时封号             |
| **不刷量/买粉**        | 假互动数据污染算法学习                     | 算法无法识别真实受众，推荐越来越偏 |
| **不发后立即删重发**   | 算法记忆「这是差内容」即使重编辑也被压制   | 重发版本同样被限流                 |
| **不频繁切换内容方向** | 算法需要一致性来学习受众画像               | 方向跳跃 = 每次从零开始学习        |

### 账号健康维护策略

1. **宁缺毋滥**：如果视频质量不达标，不发比发好。AI 生产产能大不代表应该多发——算法需要时间消化每条内容的数据（3-5 条/周优于每日发）
2. **内容一致性**：保持同一个 niche（China AI），让算法稳定学习受众画像。偶尔的实验性内容不应超过总量的 20%
3. **发布节奏稳定**：固定频率发布（如每周 3-5 条），让算法建立预期。突然断更或暴量发布都会影响推荐
4. **互动维护**：回复评论（前 1 小时内的回复权重最高），回复评论视频可重启对话
5. **数据复盘周期**：每 2 周导出 TikTok Analytics 数据，检查完成率和 For You 占比趋势。连续 3 条完成率 <30% 应暂停发布，分析原因
6. **不删差视频**：如果视频表现不好，让它自然沉底。删除会移除算法数据点并可能触发 spam 过滤。更好的做法是分析原因，下一条改进

### 与管线的集成

- **HITL-3 质量门控**：`content-pipeline.md` HITL-3 已集成——Agent 在视频质量不达标时应建议用户不发布
- **发布后追踪**：`scripts/short-video/publish-tiktok.mjs` 发布后按 slug 写 `content/{slug}/pending-analysis.json`（legacy `output/pending-analysis.json` 仍被读取），Agent 在后续 session 用 `pending-analysis.mjs list` 检查发布后 48h 的表现数据
- **元素迭代法**：`video-production-runbook.md` 的 Element Iteration Method 提供科学的 A/B 测试方法论，避免盲目试错
- **账号健康检查**：Agent 在 Session Start Checklist 中应提醒用户定期检查 TikTok Analytics 中的完成率和 For You 占比趋势

## Shadowban 完整指南

> 来源：Followchain (2024-10) + Google AI Overview (2026-08) + 自媒体实战方法论。补充于 2026-08-08。

### 什么是 Shadowban

Shadowban = 视频不出现在 For You 页，但账号看似正常。新视频获得 **0 播放** 或播放量从正常水平**暴跌到 0**。

### 检测方法

| 方法               | 操作                                                          | 判断                                                                 |
| ------------------ | ------------------------------------------------------------- | -------------------------------------------------------------------- |
| **看新视频播放**   | 发布后等 24h                                                  | 持续 0 播放 = 可能被 ban；50-300 播放 = **没被 ban**，只是内容不够好 |
| **不常见标签测试** | 用一个不常见 hashtag（如 #test13579）发视频，让朋友搜索该标签 | 搜不到 = 被 ban；搜得到 = 没被 ban                                   |

### 被 Ban 的五大原因

| 原因             | 详细说明                                         | 预防                          |
| ---------------- | ------------------------------------------------ | ----------------------------- |
| **操作过快**     | 关注/点赞/评论/分享/上传速度太快，算法判定为 bot | 像正常人一样使用，不批量操作  |
| **低质量内容**   | 转发内容、几乎无编辑、无吸引力                   | 发布前与 FYP 上的内容对比质量 |
| **违反社区准则** | 危险内容、非法内容、图形内容等                   | 仔细阅读 Community Guidelines |
| **购买假数据**   | 买粉丝/赞/评论/分享                              | 绝不购买任何虚假互动          |
| **使用 VPN**     | VPN 改变地理位置，算法检测后限制分发             | 不使用 VPN，用本地网络        |

### 修复方法

| 方法                    | 说明                                                                       | 适用场景                 |
| ----------------------- | -------------------------------------------------------------------------- | ------------------------ |
| **等待**                | Shadowban 通常持续 1-2 周后自动解除                                        | 首次被 ban，违规不严重   |
| **继续正常发布**        | 继续发高质量内容 + 正常互动 FYP，向算法证明不是 bot                        | 等待期间                 |
| **提交 Support Ticket** | Profile > Menu > Settings and privacy > Report a problem > Submit a report | 等待 2 周未解除          |
| **换设备 + 新 SIM 卡**  | Shadowban 可能绑定 SIM 卡，需新手机+新 SIM 才能彻底解除                    | SIM 卡被拉黑（永久 ban） |
| **创建新号**            | 在新设备上用新 SIM 创建新 TikTok 账号                                      | 旧号无法挽回             |

### Shadowban vs 200-View Jail

| 状态              | 播放量           | 原因              | 解决                  |
| ----------------- | ---------------- | ----------------- | --------------------- |
| **Shadowban**     | **0 播放**       | 账号被标记        | 等待/换设备           |
| **200-View Jail** | **100-200 播放** | 内容质量/包装不够 | 改进 Hook、明确 niche |
| **正常**          | **500+ 播放**    | 算法正常分发      | 继续优化              |

## 新号养号全流程

> 来源：Google AI Overview (EN+CN, 2026-08) + IpStar + 360° Uniquizer + Conbersa + TokPortal。补充于 2026-08-08。

### 核心原理

养号 = 在发布内容前，向算法证明你是真人，并训练算法对账号打上正确的垂直标签。TikTok 对新号的风控强度是成熟账号的 **23 倍**（TikTok Creator Academy 数据）。

### 养号周期

| 账号类型       | 养号周期     |
| -------------- | ------------ |
| 新注册账号     | **7-14 天**  |
| 购买的历史账号 | **5-7 天**   |
| 严格风控区域   | **10-14 天** |

### 三阶段方案

#### Phase 1：环境搭建与纯浏览（Day 1-2）

**环境准备**（注册前）：

| 项目      | 要求                                       |
| --------- | ------------------------------------------ |
| 网络      | IP 归属地与目标运营国一致，不使用高风险 IP |
| 设备      | 干净设备，独特硬件指纹，本地运营商连接     |
| SIM 卡    | 拔掉手机 SIM 卡（或用目标国原生卡）        |
| 定位      | 关闭定位服务                               |
| 语言/时区 | 调整为目标国家标准                         |
| 多账号    | 一台设备一个账号                           |

**Day 1-2 操作**：

- 完善头像、昵称、Bio 简介（关键词优化，**不放联系方式**）
- 每天 15-20 分钟浏览 FYP，让视频自然播放或自然滑过
- **不互动**：不点赞、不评论、不编辑资料

#### Phase 2：垂直训练与轻度互动（Day 3-5）

- 搜索垂直关键词（如 "China AI"、"DeepSeek"、"Chinese tech"）
- 完整观看同类视频，让算法明确兴趣标签
- 每天点赞 5-10 个相关帖子，收藏 2-3 个，关注 2-3 个头部大号
- 更新头像（如有需要），写干净的、关键词优化的 Bio
- **仍不发视频**

#### Phase 3：完播与试探发布（Day 6-7+）

- 继续有机浏览，在竞品/垂直视频下留几条有思考的评论
- 关注 3-5 个同领域头部大号，模仿他们的互动频率
- **首次发布**：直接从手机 app 发布第一条原创、高完播率视频
- 监控流量：观察是否能突破 200-500 初始流量池
- 逐步加量：首条有播放后逐步增加发布频率

### 养号期间禁忌

| 禁忌                         | 原因               |
| ---------------------------- | ------------------ |
| 不在简介留联系方式           | 营销行为触发风控   |
| 不在评论区发广告             | 同上               |
| 不短时间高强度自动点赞       | 类 bot 行为        |
| 不使用被封过的设备直接注册   | 设备指纹关联       |
| 每天刷视频时间分散在早/中/晚 | 模拟真人使用节奏   |
| 不频繁切换 IP/网络           | 地理一致性         |
| 简介 1000 粉后才加链接       | 过早加链接触发风控 |
