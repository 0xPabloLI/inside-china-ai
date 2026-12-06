# Source Materials — 中国 AI 研究者拒绝减速呼吁（2026-12-06）

> Stage 0 素材集合。选题来自 2026-12-05 trend 报告 Video-ready 第 2 条（用户口头称「第 4 条」）。
> 用途：scene-data 与 caption 的共同事实源。
> **核实状态：已核实**（2026-12-06 01:00–01:40 CST）。一手页面（OpenAI 官方 essay、Amodei 个人站 essay 分享卡）+ 二手报道（AI Brief / SCMP 摘要、36Kr、CellCog、Sulat、explainx）交叉；SCMP 域名本网络不可达（curl 000），以 AI Brief 对 SCMP 报道的转述为准，不引用未读到的原文句子。

## 1. 事件主轴

- **2026-11-30**：OpenAI 发布《People must remain in control of the future》（Sam Altman、Greg Brockman、OpenAI 署名）。文中自述：**9 月曾暂停最强模型的训练与评估**去做安全与安全工作，`at a real competitive cost`。
- **2026-11-30**：Dario Amodei 发布《We Must Pace the Frontier, Part 2》。核心动作：**把下一代模型预训练至少推迟六周**（11 月 → 次年 1 月），理由是权重安全与对齐质量；明说**没有任何安全事件触发**，若 1 月仍不满意会继续延后。文中还提出：立法层面的 **60–90 天强制等待期**（针对 RSI 限速）、外部测试、嵌入式评估员等五项原则；Anthropic 自己实验 **14 天**等待期。
- **2026-12-02 至 12-03**：International AI Cooperation and Governance Forum，香港科技大学（HKUST）。**高文**（Peng Cheng Laboratory 主任、国家 AI 战略咨询委员会成员）说 `Development is paramount`，并称不应因为某一种担心就限制 AI 发展；规则应针对**系统是否可信**，而不是发展本身。**薛澜**（清华 AI 国际治理研究院院长）警告：实验室可能不知道模型何时越界，RSI 已在产业中出现。**龚克**（中国新一代 AI 发展战略研究院执行院长）主张节奏由证据与市场力量决定，AI 是工程系统而非人类控制不了的气象力量，并主张强制事故报告。
- **重要分寸**：两人都没有主张「全面暂停」。Amodei 明确写 pacing is not pausing，并称完全停下「不可行也不可取」。视频用「brake / 减速」而非「pause」，且明确这是**专家与顾问的观点，不是中国官方政策**。

## 2. 截图资产（English UI，已过 provenance 校验）

| 文件 | 场景 | 来源 | 截图方式 | 校验 |
| --- | --- | --- | --- | --- |
| `openai-essay-header.png` 1416×482 | S2 OpenAI 自曝减速 | https://openai.com/index/people-must-remain-in-control-of-the-future/ | `capture-evidence-shot.mjs`，selector `div.relative.flex.flex-col.items-center.text-center`，viewport 860×1200，padding 24，scale 2；**需 `EVIDENCE_CAPTURE_UA` 桌面 UA**，否则 Cloudflare interstitial 返回 `Just a moment...` | `--check` OK |
| `amodei-essay-card.png` 2000×1000 | S3 Anthropic 推迟预训练 | https://darioamodei.com/post/we-must-pace-the-frontier-part-2 | 站点自带 `opengraph-image`（官方分享卡），直接下载，非截图 | 官方原图，无 provenance（非页面截取） |
| `aibrief-headline.png` 1600×540 | S4 香港论坛反弹 | https://dailyaibrief.com/news/chinese-ai-leaders-reject-pace-frontier-ai-vVsoFChQ | selector `div.pt-6.md\:pt-10`，viewport 860×1200，padding 0，scale 2 | `--check` OK |

- 三张均为**英文界面**，无中文 UI、无翻译层。
- `darioamodei.com` 的 essay 正文页在 headless 下 h1 高度固定 122.75px（分数像素），`Page.captureScreenshot` 的 clip 舍入导致 `validateProvenancePixels` 2–3px 超差（tolerance 1px），画面标题条因此改取官方 OG 卡；正文页未入 pack。

## 3. 口径与风险

1. **不是官方政策**：高文、薛澜、龚克是顾问/研究者，在论坛发言；caption 与 VO 不得写成「中国宣布」。
2. **不说「要求暂停」**：OpenAI 与 Anthropic 都是自曝已放缓内部动作，Amodei 明确反对全面暂停。
3. **数字只用来路清楚的**：六周（Amodei 自述「至少六周」）、60–90 天（其立法提案，非已生效）、14 天（Anthropic 自设实验）。
4. **高文本人主张比「不要规则」更窄**：他要把限制对准「超出原始设计参数 / 自主改目标」的系统；视频 S5 用这句做落点，避免被读成「中国反对一切监管」。

## 4. 引用链接

- https://openai.com/index/people-must-remain-in-control-of-the-future/
- https://darioamodei.com/post/we-must-pace-the-frontier-part-2
- https://dailyaibrief.com/news/chinese-ai-leaders-reject-pace-frontier-ai-vVsoFChQ
- https://36kr.com/p/4092442504167944
- https://cellcog.ai/blog/we-must-pace-the-frontier-part-2/
- https://news.sulat.com/2026/12/01/amodei-pace-frontier-part-2/
- https://explainx.ai/blog/dario-amodei-pace-frontier-part-2-six-week-pretraining-delay-november-2026
