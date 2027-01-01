# Content Pipeline — 统一内容管线

> 创建于 2026-08-03。合并原 article-workflow.md + video pipeline 入口。
> Agent 按此文档操作。用户只需对 Agent 说一句话即可启动。

## 管线概览

```
入口 → [Stage 0 共享素材收集] → ┬─ [文章轨：Stage 1 文章草稿 → MRL-1 → Stage 2 保存 draft]
                              └─ [视频轨：Stage 3 scene-data → MRL-2 → Stage 4 视频制作] → [Stage 5: MRL-3 → ⏸️ HITL 内容包审阅 → 确认后公开文章 + TikTok] → [Stage 6 Analytics]
```

> **📚 内容状态与 RAG reindex**：Stage 1 的文章可用 `publish-article.mjs --draft` 保存为非公开 draft；draft 与 Stage 0 素材可供后续工作引用。文章公开发布、附件上传和 TikTok URL 回写都在 HITL 确认后执行。每次 `publish-article.mjs` 调用会非阻塞触发 RAG reindex；其成败不阻塞视频轨。scene-data 就绪后以及 Stage 4 有多媒体素材变更时，仍按各自触发点 reindex。
>
> **🔀 跨轨事实汇合（#431）**：HITL 前后必须回检 Article ↔ scene-data 的事实一致性，规则见 Stage 5 →「跨轨一致性回检」。

所有 stage 必经。文章不再是某个工作流的专属步骤，而是管线的必选 stage。

### Stage 0: Source Discovery & Material Gathering

管线起点。三个入口在 Stage 0 汇合，输出统一的「素材集合」（用户素材 + 互联网全文）。

> **Analytics 结论读取（必须）**：Agent 在 Stage 0 开始前，检查 `output/analytics-conclusions.md` 是否存在。如果存在，读取其中的 Hashtag 策略和内容策略结论，在后续 Stage 3 选择 hashtag 和设计内容时参考。详见 `docs/analytics-workflow.md` → Analytics → Pipeline 联动机制。

**入口 1（有素材）**：用户给 PDF/URL/文本 → Agent 读素材 → 提取 keyword → `search-sources --research --content-id <slug>` → Agent 从 `discovery.json` 挑选 URL → `web-access`/Jina 提取全文 → **每个详情页调用 `extract-media.mjs --tab <tabId> --content <slug>` 缓存媒体 URL**（SVE #114）→ 用户素材 + 全文 = Stage 0 输出

**入口 2（有话题）**：用户给话题 → `search-sources --keyword "话题" --research` → Agent 从 `discovery.json` 挑选 URL → `web-access`/Jina 提取全文 → **每个详情页调用 `extract-media.mjs --tab <tabId> --content <slug>` 缓存媒体 URL**（SVE #114）→ 全文 = Stage 0 输出

> **SVE（Single-Visit Extraction，#114）**：Agent 用 `web-access` 打开详情页后，CDP tab 已在手中。立即在该 tab 上运行 `node scripts/short-video/lib/extract-media.mjs --tab <tabId> --content <slug>`，提取页面所有图片/视频/og:image URL 并缓存到 `content/<slug>/research/media-cache.json`。asset-sourcer Phase 0b 会读此缓存，避免重复搜索。`--tab` 复用 Agent 已打开的 tab（Agent `/new` 拿到 tabId 后传给 extract-media.mjs），`--url` 则由 extract-media.mjs 自行开新 tab。

**入口 3（无输入）**：`search-sources --trend` → Agent 从 `trending-topics.json` 选话题 → 走入口 2 路线

> **源退化自动建票（2026-12-18；2027-01-01 迁到 Linear）**：trend 运行写出 `trending-topics.json` 后自动检测并同步两类源退化到 Linear issue（team `inside-china-ai` / key `ICA`，标签 `Bug` + `needs-triage`）——① 归因丢失：某源在 URL 去重前有 ≥3 条通过 `filterChinaAI` 但最终 `sourceStats` 0 条 ref（多个源合并成一张 `[trend] 源归因丢失` 票）；② 隔离源：`source-health.json` 中 `quarantined: true` 的源（按源建 `[trend] <source> 连续 N 轮零结果，已隔离` 票，`pool:*` 除外）。已存在 open 的 `[trend] ...` 票则评论刷新证据而非重开；状态存 `output/trend-issue-sync.json`，同一发现持续时不重复评论，恢复时补恢复评论；`--no-issue-sync` 或 `TREND_ISSUE_SYNC=0` 关闭。同步走 Linear MCP HTTP（复用 `~/.mcp-auth/mcp-remote-v1` 的 OAuth 凭据并自动刷新；不再调用已关闭的 GitHub Issues），Linear 不可用或凭据缺失时 fail-open，不中断 trend。

> **选题报告（#203 + videoFit）**：选话题前先按 `docs/trend-selection-dedup-scoring.md` 的去重、0-10 评分与按类阈值过滤；达到阈值的 topic 再标 `videoFit`（0-5，**按可获取的人物/企业/产品/数据等实体素材潜力计分**，官方 demo/产品页/发布会/人物照/图表/本地实体库都算，不要求已落盘）及 §4 要求的 `assetReady`/`assetEvidence`/`format`/`hook`，并输出 **News-first**（0-10 分降序，同分看 videoFit）和 **Video-ready**（videoFit 降序；入选为 videoFit≥3 且 assetReady=0，表示可备料）两条列表，写到 `scripts/short-video/output/topic-selection.md`。`videoFit` 不折进 0-10 分；生产库存分用 `lib/video-fit.mjs --content <slug>` 复核，判据见该文档 §4/§4.1；`videoFit ≤3` 且证据含官方产品页时必须先跑该文档 §4.2 的页内动态探针（`official-media-probe.mjs`），探到动态才重打分并落 `videofit-rescore-*.md` 审计。

> **Evidence 模块**：`scripts/short-video/lib/research/`（schemas、validators、workspace、brief-builder、claim-auditor、scene-claims）保留但不接入管线。`search-sources.mjs --content-id <slug> --research-run-id <id>` 输出 `discovery.json`。非阻塞审计可通过 `research-pipeline.mjs --audit-only` 手动触发（Issue #61）。
>
> **证据分组（issue #97）**：research 模式将 articles-capable 源分为三组——`direct-evidence`（关键词 capable 源，提供可搜索的 claim 证据）、`tracked-feed-context`（12 个 Wechat2RSS 固定公开 Feed，每 run 拉取一次作为 14 天窗口内的背景 context）、`environmental-signal`（homepage-only 源，登记为低优先级背景不拉取）。`discovery.json` 的 `evidenceGroups` 列出三组源名，每条 `sources[]` item 带 `sourceRole` 与真实 `collectionMethod`；`buildBrief` 将 `tracked-feed-context` 排除出 `candidateSources`，避免背景 context 污染 claim 直接证据排序。详见 `docs/archive/spec-wechat2rss-source-tracking.md`。
>
> 详细 spec 见 `docs/archive/specs/spec-research-evidence-pipeline.md`。

### Stage 0 素材预获取（必做，#293）

Stage 0 的「素材集合」不只有全文与媒体 URL。进入 Stage 1 前，Agent 必须为**本轮点名过的实体与通用概念**跑一次素材预获取——「找够素材」是 setup 的必含步骤，不是留给 Stage 3 现搜碰运气。

> **竖屏源先查注册表（#1696 Phase 2）**：`node scripts/short-video/vertical-sources.mjs --entity "<本轮实体>"`；平台能力与登录/频控状态用 `--platforms` 看。P0/P1 官方竖屏优先；P2 先抽样再定；P3 横屏按横屏用，不硬裁；未命中记 `needs_discovery`，先补账号再搜图。注册表在 `scripts/short-video/config/vertical-sources.json`，加公司只改数据、不改代码。

> **竖屏优先（2026-12-27 起强制）**：`videoFit ≥4` 或 `format` / `videoFitFormat: demo-led` 的视频包，Stage 0 默认先用原生竖屏素材——先查竖屏源注册表、再查/拉竖屏池；有官方竖屏就用竖屏，不先拿横屏替代。确实找不到官方竖屏才用横屏，并必须留下完整的 `vertical-gap.json`（见下方完成标准）。生产 preflight 的 `Vertical Priority` 检查会卡这一步：至少 1 段竖屏视频 + 3 张竖屏静帧，或有合法 accepted gap；两者都没有时，`createdAt ≥ 2026-12-27` 的新包直接 FAIL，旧包只 WARN。

> **竖屏池预取（#1696 Phase 2C）**：注册表命中 P0/P1 官方竖屏源后，先查/拉竖屏池：`node scripts/short-video/vertical-harvest.mjs --entity "<本轮实体>" --need "<场景需求>" --limit 6`。池内 14 天内 fresh 命中直接复用；不足才从官方 YouTube Shorts / B 站投稿拉 4–12s 片段（`--platform bilibili` 可强制走 B 站），逐条落 `assets/vertical/<entity>/<video_id>/`（clip + 3 帧）并写 catalog。TikTok/抖音/小红书走 `manual_assisted`：先 `--session-plan --platform <id>` 拿接管步骤，人工在自动化 Chrome profile 里登录/过挑战后，再带 `--manual-ready` 重跑；没有干净会话就返回 `manual_takeover_required`，不自动过验证码。只收官方频道、可署名 editorial 的素材，不抓 UGC、不整片下载。

> **位图语言：文字面要英文，产品实物留原样（#1712，2026-12-18 细化）**：判断只看一句：观众需不需要靠读这段中文获取信息？需要 → **文字面**（文档、公告、报告、表格、新闻截图、图表、UI、slide、海报，以及带可读中文背景板的 `event-photo`），静态图必须英文；不需要、且中文在产品、设备或包装本体上（logo、丝印、铭牌）→ **产品实物**（`textKind: "product"`），保留整图。声明字段与 FAIL/WARN 细则见 `docs/video-script-writing-guide.md` 的「素材像素语言契约」。选源顺序固定为：公司英文站 / 英文 CMS / 英文新闻稿 → 英文媒体 → 中文源；中文帖子若有英文原文，先切回原文再截。

1. **读缺口账本**（上一轮生产的回流）：`node scripts/short-video/asset-gaps.mjs --query "<公司/人物/模型/术语>"`。open 缺口是预获取优先级——它们已经让至少一个真实包空手而归。账本形状与生命周期见 `docs/media-asset-management.md` §2「素材缺口账本」。

   **库级覆盖先看一眼（#1696 Phase 3，非阻断）**：`node scripts/short-video/asset-gaps.mjs --coverage` 按公司 / 内容包列出原生竖屏条数、中文屏显素材数与 horizontal-only 组（JSON 键为 `nativeVertical` / `chineseText` / `horizontalOnlyGroups`）；本轮实体若落在 horizontal-only 组，优先补官方竖屏源而不是再拿横屏硬裁。它只报告，不改变 Stage 0 的完成判据。

2. **查库内复用**：`node scripts/rag/query.mjs "<实体或概念>" --type asset-catalog --format json`。命中 → 按 `docs/media-asset-management.md` §1 复制进 `content/<slug>/assets/`（hook 必须；全局路径不能直接写成 `media.path`），在 scene-data 里引用；不要重复下载。
3. **缺口预取**：对每个「本轮必需 + 库内无命中」的实体/概念，从官方或一手渠道预取 **1–2 条**（公司 logo/代表图、人物典型照、产品/术语图、主题特定画面）。只预取本轮素材里点名过的对象，不做整题批量下载。
4. **入库与质量底线**：全局可复用的素材放 `scripts/short-video/assets/` 并写 `catalog.yml`（description / keywords / source / license / width / height）；短边 <720p 不入全局库——包内素材交给媒体轨 1.5b 的 `autoUpscaleIfNeeded`（`lib/media-track.mjs`；`upscale: false` 完全跳过，`upscale: "resample"` 换成确定性 Lanczos 重采样——图表/截图这类带字形的素材必须走这条，Real-ESRGAN 会改写字形并丢 tile），或换高清源。写完先跑 `npm run lint:catalog` 核对声明尺寸与盘上实测（不符即红；文件缺失/probe 失败只警告），再执行 `node scripts/rag/index.mjs`（索引前跑同一校验，内容错误时拒绝写入）。

   **图片完整展示（2026-12-04 用户口径）**：任何图片都必须完整呈现，不能切成几块、拼成平铺图或重复 tiles。Real-ESRGAN 的 256px tiling 会整块丢画面（Capitol 2×2 伪影就是实例），所以 `autoUpscaleIfNeeded` 的图片默认策略已改为确定性 `resample`；视频仍默认 `sr`。`media.path` 命中 `-upscaled.(jpg|jpeg|png|webp)` 现在是 preflight FAIL——改回原图 + `upscale: false`（原图短边 ≥720px）或 `upscale: "resample"`。跟随主体的 crop 可以，切成块不行。

5. **回填账本**：新增素材满足的缺口执行 `node scripts/short-video/asset-gaps.mjs --satisfy <gap-id|need 子串> --by <catalog 路径>`。
6. **视频素材必须先落盘再定 videoFit（2026-11-20 起强制）**：凡是候选 `videoFit ≥4` 或 `format: demo-led` 的 topic，进入视频轨前必须把至少 1 段（5 分要求 2 段）真实第一方/授权 mp4 下载到 `content/<slug>/assets/`，并用 `ffprobe` 记录时长；同时落 ≥3 张（5 分要求 ≥4 张）真实静图。**手工抓官方 mp4 走 `node scripts/short-video/fetch-video-asset.mjs --content <slug> --url <mp4-url> --out assets/<name>.mp4 [--referer <page-url>]`**：它原样保存响应字节（不重编码、不抽音轨），落盘立即 ffprobe 并打印 `Audio: yes | none | unknown`。打印 `none` 时先在官网、官方视频号或 YouTube 找带音轨版本——页面上的 `<video muted>` 只表示自动播放静音，不代表文件本身无声（2026-12-20 实测 feagine 首页 `home-final-1215.mp4` 与落盘素材 MD5 一致、原片就只有视频流）；确认无音轨才写 `silent-by-design`，并把 `Audio:` 结果记进 `docs/refs/source-materials/<slug>-sources.md`。然后运行 `node scripts/short-video/lib/video-fit.mjs --content <slug>` 读实测分。只有官方 URL、DOM 里看到 `<video>`、或 `assetEvidence` 写官网首页，都不算素材，分数上限 2。hook 还在 scene 里必须标 `mediaRole:"evidence"`：hook 渲染器只画 evidence，background/card 会被丢弃，首帧回到纯文字。DOM 抽不到时查 `films.js`、播放器配置、页面 bundle 的真实视频清单（`node scripts/short-video/official-media-probe.mjs --url <页面> --official` 2026-12-18 起会自动跟 HTML 声明的 script/modulepreload bundle），不能以「页面没有 `<video>`」收工。

**完成标准**：预获取清单逐条给出 `reuse` / `prefetch` / `accepted-gap` 三态之一；`accepted-gap` 写明原因（许可、平台限制、结构性稀缺，见 #186）。静默跳过 = 未完成本步。候选为 `videoFit ≥4` 时，另需给出 `video-fit.mjs` 的实测输出；声明分高于实测 = 未完成 Stage 0，preflight 会直接 FAIL。候选为 `videoFit ≥4` 或 `format: demo-led` 时，还要跑 `node scripts/short-video/vertical-harvest.mjs --coverage <slug>`：至少 1 段竖屏视频 + 3 张竖屏静帧；不满足时必须有 `content/<slug>/vertical-gap.json`，且写全 `status: "accepted-gap"`、`reason`、`approvedBy`（或 `acceptedBy`）、至少一个实际查过的官方来源 `searched` URL 数组。只写 reason 的 gap 无效，视为 Stage 0 未完成，preflight `Vertical Priority` 同样会 FAIL。生产 preflight 对 `assetFit ≥3` 也要求非 CTA 场次媒体覆盖 ≥60%；`assetFit ≥4` 再叠加 hook evidence 与动态素材使用。

### Stage 0 视觉锚点与公司背景包（2026-12-04 用户裁决）

每个 topic 进入视频轨前，必须先写一句 **visual treatment**：这条片子靠什么真实画面成立。不要默认拿 generic stock 或纯文字卡凑；先穷尽一手视觉，再退到二创。

优先级固定为：

1. 官方 demo / launch film / 产品页里的真实 mp4；
2. 官方产品页、可交互 demo、官方账号短视频（能录屏就录 5–10s，保留来源 URL 和抓取时间）；
3. 官方产品图、创始人/团队照、工厂/办公室/客户现场图；
4. 与事件直接相关的媒体照片、发布会 slide、监管文件截图；
5. 原生数据图（chart / stat reveal）；
6. 生成式插画或抽象背景，只在以上都不可得时使用，并在 scene-data 和 source notes 标 `illustration`，不得伪装成产品实拍。

**新公司/新实体必须补背景包**：至少 1 张 logo 或产品 hero、1 张创始人/团队/办公室或工厂图、1 条官方视频或可录屏 demo、1 条所在赛道的上下文画面。没有官网的，查官方 X / LinkedIn / GitHub / 应用商店 / 发布会回放；仍没有的，写 `accepted-gap`，不要用无关城市空镜冒充。

**录屏规则**：官方页面有交互 demo 但无 mp4 时，用 Playwright 录 5–10s，选有信息量的操作窗口；中文 UI 必须改用官方英文版，或裁掉/清除中文 UI 并在 `sourceLang` / `onScreenLanguage` 记录；录屏文件、原始 URL、抓取日期写进 `docs/refs/source-materials/<slug>-sources.md`。

**最低交付**：demo-led 至少 1 段真实 motion（5 分至少 2 段）+ 3 张静帧；explainer 至少 3 张真实静帧或 1 段 motion + 2 张静帧。确实拿不到，才在 `accepted-gap` 写清平台限制、许可或结构性稀缺，并在最终报告里说明。

### Stage 0 比赛类内容：Demo 必选（2026-11-23 用户裁决）

赛事、黑客松、颁奖礼、benchmark contest 这类内容，**获奖/参赛作品 Demo 是必选素材，不是可选装饰**。舞台照只能证明“办过”，Demo 才能证明“做成了什么”。

1. **至少 1 段真实作品片段**：优先获奖片/冠军片，其次入围片、官方预告、展映片段。落到 `content/<slug>/assets/`，`ffprobe` 记时长；没有可剪片段时写 `accepted-gap`，原因必须具体（抓取失败、只有图片、版权不可用），不能静默跳过。
2. **搜索渠道顺序**：官方活动页/官方视频号 → 抖音、快手、B站、YouTube 的官方或作者账号 → 媒体报道内嵌视频 → 现场素材。抖音分享页用 `yt-dlp` 取源流；图片仍走素材搜索/官方图库。
3. **归属只写已证实的**：只有官方明确“作品—奖项—团队”对应时才写“冠军/一等奖”。对应关系未确认时写“获奖作品”“入围作品”“参赛预告”，不能把参赛预告说成获奖片，也不能凭剪辑猜团队。
4. **剪进最前可用的证据位**：包内有动态 Demo 时，Demo 先于舞台照、截图等静图，优先落在第一个媒体场景（hook 可直接用整段或 0.5–1.5s teaser）；完整 Demo 过长时主体留后段，但静态图不得排在它之前；不能用视频开场时在 `meta.assetOrderReason` 写清原因（剧透 / 事实不匹配 / 版权或原声限制）。内容通顺优先，不为了前移切断因果链；不要拿 Demo 当纯背景。保留作者署名/水印时不要裁掉。**原声是证据的一部分（2026-12-19 裁决；默认值、duck、台词/唱词处理和有效增益下限见 `docs/video-production-runbook.md` → Audio）**：素材带音轨时整段保留原声作背景床，不再只留 2–4 秒窗口。只有素材本身没有音轨才静音；确需静音写 `audioMode: "silent-by-design"` 并在 `meta.evidenceAudioExemptions`（`{ "<scene-id>": "<reason>" }`）记录经复核的原因——`meta.createdAt ≥ 2026-12-20` 的新包对「带真实音轨却 silent-by-design」preflight 直接 FAIL，旧包仍 WARN；素材无音轨时 preflight PASS 并标明 `no audio stream in the source`。
5. **落盘字段**：`media.source` 写清 URL、账号、日期、奖项状态；`videoFit` 只按已落盘、已确认的素材计分，不用“可能获奖”的片段抬分。

**完成标准**：赛事包里能指出“第几场、哪段、来源 URL、奖项状态”；如果只有参赛预告，报告里明确写“参赛预告，非获奖 Demo”。

**Preflight 门禁（2026-11-24 起）**：`verify-video.mjs --pre` 的 `CompetitionDemo` 检查会把这条规则从“文档要求”变成可失败的合同。赛事/黑客松/颁奖礼包至少要有 1 个 `media.type: "video"` + `mediaRole: "evidence"`（或路径含 demo/trailer/winner/award）场景；没有就 FAIL，不等到渲染后才发现只有舞台照。确实找不到可剪片段时，必须在 `meta.mjs` 写：

```js
competitionDemo: {
  status: "accepted-gap",
  reason: "官方页面只有图片，没有可剪片段", // 具体原因，不能空
  searched: ["官方活动页", "抖音", "B站"],
}
```

门禁只接受带具体 `reason` 的 gap；写 `status: "accepted-gap"` 但不写原因仍 FAIL。Demo 的 `media.source` 缺 URL/账号/奖项状态时 WARN，提醒归属必须写已证实的信息。

### Stage 0 Demo 切段卡（2026-11-25 用户裁决）

“有 Demo”不等于“Demo 好看”。同一部长片，切 0–8s 可能只是片头虚影，切 34–42s 才是作品本身；窗口只存在一次执行记录里，下一次重渲就会漂移。所有比赛类内容的 Demo 镜头按下面的卡执行。

1. **源必须是带音轨的完整片**：把完整片留在 `scripts/short-video/output/external-demos/`（或 `content/<slug>/assets/` 的 source 子目录），记录 `ffprobe` 的时长与 audio stream。**禁止**把已裁好的无声 `*-band.mp4` 当作 Demo 源；band 只是背景垫片，不是作品证据。
2. **先看片，再定切点**：用 `lib/cut-detect.mjs` 的 `detectCuts()`（ffmpeg scene 0.15）拿真实镜头切点，并按 2s 间隔抽帧看 contact sheet。切点只取实测值，不用“感觉差不多”。
3. **选段规则**：目标 6–8s（门禁硬边界 4–10s），起止落在镜头切点上；第一帧不能是黑场、台标、模糊转场或纯标题卡；段内至少有一个可读主体/作品画面稳定 ≥2s；不要从动作中间切断。音乐视觉选作品画面（例如完整构图、可读文字），电影/预告选人物或叙事镜头，不选只有日历、片头 Logo 的静帧。
4. **原声是证据的一部分**：源有音轨时，选段内整段保留原声作背景床；默认值、duck、台词/唱词处理和有效增益下限见 `docs/video-production-runbook.md` → Audio。不再要求只留 2–4 秒窗口。只有素材本身无音轨才静音；确需静音写 `audioMode: "silent-by-design"` 并在 `meta.evidenceAudioExemptions` 写原因——新包（`meta.createdAt ≥ 2026-12-20`）带真实音轨却声明 `silent-by-design` 时 preflight 直接 FAIL，旧包仍 WARN。
5. **落盘成可检查的切段卡**：`meta.demoRequired: true`，`meta.demoCuts[sceneId]` 记录 `source`、`sourceDurationSec`、`startSec`、`endSec`、`why`（必须写“画面上是什么 + 为什么不是别的段”）、`audio`、`derivedAsset`。`derivedAsset` 必须是 scene 实际播放的文件。
6. **门禁**：`verify-video --pre` 的 `Demo Cut Provenance` 检查。缺记录、窗口超出源时长、时长不在 4–10s、`audio:"source"` 却 `volume:0`、scene 与 `derivedAsset` 不一致，全部 FAIL；`startSec: 0` 只 WARN，提醒确认片头不是标题/模糊。

**示例（当前两包）**：CapCut 取完整片 `34–42s` 树段（不是 0–8s 的片头虚影）；RunningHub 取 120s trailer 的 `20–28s` 人物段（不是 0–10s 的静音日历）。两条都保留原声，并在 `meta.mjs` 留下 `demoCuts`。

### Stage 0 核实规范：权威报告与一手信源（#266）

核实权威报告（官方 PDF/白皮书/监管文件/法庭文书）时的三条硬规则：

1. **必须拿到并解析原文**。网页版与二手总结只作线索——「简报省略细节 ≠ 原文未提及」。凡核实结论涉及「官方说了/没说」，以原文为唯一判据。
2. **长 PDF 定向提取**。10MB+/百页级 PDF 禁止全文无序 dump：用 pdfplumber/pypdf 按目录或页码定位目标章节做结构化提取。
3. **中英双向对比搜索**。中文线索翻成英文关键词（专名/模型名/作者名）查权威源与一手出处；英文报告翻成中文关键词追中文传播链，定位首发渠道与引述偏差。

> **操作示范（Anthropic 威胁情报报告 2026-09-10，#266 缘起案例）**：首轮只读网页版 + The Hacker News 二手总结，误判「PLA 涉军监控 / 俄国防部凭据 / 公安维稳 / Fable cyber capabilities」等案例为夸大；后下载 154 页官方 PDF，pdfplumber 定向解析 distillation 章节（143-154 页），逐条确认全部准确；再用英文案例关键词回搜中文渠道，定位 X 中文首发帖与传播链。教训：网页版省略具体案例，只读二手材料会把官方细节误判为失实。

### Stage 0 末尾：RAG 查询（已有内容检索）

Stage 0 素材收集完成后、文章轨/视频轨分叉前，Agent 查 RAG 检索项目已有内容：

**Ollama 前置（先启动，再查询）**：RAG 依赖本地 Ollama（`bge-m3` 模型）。查询前检查服务状态，未运行则先启动，不因未运行直接跳过：

```bash
curl -s --max-time 3 http://127.0.0.1:11434/api/version || { nohup ollama serve >> /tmp/ollama.log 2>&1 & }
```

轮询同一 URL（≤15s）确认就绪后再查询。注意 `/api/version` 与 `isOllamaAvailable()` 用的 `/api/tags` 都只证明守护进程在跑，不校验 `bge-m3` 是否已安装；模型缺失或维度不符要到 embed 时才暴露。

> **降级口径（单一来源，Stage 2d / Stage 3 Step 2 引用本条）**：先完成启动尝试；仍不可用（`ollama` 缺失 / 端口不可用）或查询失败（含 `bge-m3` 未安装 / 维度不符）时才跳过，输出 `⚠️ RAG query skipped: <reason>` 并继续管线。

```bash
node scripts/rag/query.mjs "话题关键词 公司名" --type article --format json
node scripts/rag/query.mjs "话题关键词 公司名" --type source-material --format json
```

Agent 从 Stage 0 的 `discovery.json` 和素材中提炼查询词（话题关键词 + 主要公司名/实体名）。查询结果供 Stage 1（文章生成）和 Stage 3（scene-data）共享参考。

**结果消费**：

- 避免重复已有文章的角度和数据
- 融入公司背景上下文（如公司名出现时带入已有背景）
- 可选在文章中添加交叉引用（如 markdown link 到已有文章 slug）
- 不持久化查询结果——即时参考，不是管线状态

> **首次报道实体（2026-11-20 起强制）**：Stage 0 查 `docs/refs/entity-registry.yaml` 与 `scripts/short-video/lib/data/company-relations.json`。公司/模型第一次进入管线时，先在两处 SSOT 收录，再在 Stage 3 首现场景给一句定位（who + where + why it matters）。已有报道历史的实体不重复讲背景；`howToPresent()` 的低认知度实体必须带母公司或前身。规则与示例见 `docs/research/company-relations.md` →「首次报道实体的收录与背景」。

Stage 0 完成后，文章轨与视频轨基于同一素材集合并行推进：视频脚本不是文章翻译，也不等待文章公开。MRL-1 和 MRL-2 自审通过后不暂停；MRL-2 之后若实质改写了 Step 0 已确认的台词，按 MRL-2 的「改动回流守卫」补一次确认（条件触发，正常路径不发生）。人工确认点是 **HITL 内容包审阅**：用户同时审阅文章 draft、scene-data 与视频成品；确认后才公开文章、上传附件并发布 TikTok。

### 语言规则

**所有文章发布为英文。** 无论源素材是中文、英文还是其他语言，Agent 在 Stage 1b 中必须输出英文文章。源素材如为中文，Agent 在总结和扩展时翻译为英文。

**Widget 统一使用英文。** Widget 数据和 UI 文案不需要双语 toggle，直接用英文。现有 DeepSeek widget 中的 EN/中文 toggle 已于 2026-08-08 移除。

### Human-in-the-Loop (HITL) 检查点

管线设 1 个强制人工确认点。Agent 到达 HITL 检查点时 **必须暂停**，输出审阅内容，等待用户在对话中明确确认后方可继续。

| 检查点   | 位置                           | 审阅内容                                                       | 确认方式                |
| -------- | ------------------------------ | -------------------------------------------------------------- | ----------------------- |
| **HITL** | Stage 5 内部（验证后、公开前） | 视频成品 mp4 + verify-video.mjs 报告 + 文章 draft + 场景概览表 | 用户说「内容 OK，发布」 |

> **Agent 行为约束**：用户未明确确认前，Agent 不得执行 TikTok 发布。确认必须是用户主动发出（如「继续」「OK」「确认」「发布」等），Agent 不得自行假设确认。

### Machine Review Loop (MRL) — 机器自审循环

每个 HITL 检查点前，Agent **必须先运行 MRL**。MRL 是一轮纯机器自审：Agent 按检查清单逐项验证自己的输出，发现 Blocker 立即修复，然后重新验证，**循环直到 0 Blockers** 才输出 MRL 报告并进入 HITL。

```
[Agent 生成输出] → 🔄 MRL 检查
  ├─ Blocker FAIL → 修复 → 重新检查（循环）
  ├─ Blocker PASS, Warning 存在 → 输出 MRL 报告（PASS with warnings）
  └─ Blocker PASS, Warning 0 → 输出 MRL 报告（PASS）
 → ⏸️ HITL（附 MRL 报告供用户参考）
```

| MRL       | 位置                    | 检查对象                    | Blocker 数              | Warning 数   |
| --------- | ----------------------- | --------------------------- | ----------------------- | ------------ |
| **MRL-1** | Stage 1（自审，不暂停） | 文章 frontmatter + markdown | 清单见 guide            | 清单见 guide |
| **MRL-2** | Stage 3（自审，不暂停） | scene-data.mjs（每集）      | 分层见 MRL-2            | 分层见 MRL-2 |
| **MRL-3** | Stage 5 → HITL 前       | 视频成品 mp4                | `verify-video.mjs` 已有 | +内容检查    |

**MRL 报告格式**（Agent 在 HITL 输出中附带）：

```
🤖 MRL-N 报告
━━━━━━━━━━━━━━━
状态：✅ PASS（或 ✅ PASS with warnings）
Blockers：0/8 通过
Warnings：2 项（列出但不阻塞）
━━━━━━━━━━━━━━━
✅ B1 Frontmatter — 通过
✅ B2 语言 — 通过
⚠️ W1 字数 3200（建议 800-3000）
...
━━━━━━━━━━━━━━━
```

## 如何启动

三个入口均在 **Stage 0** 汇合。

### 入口 1：有源素材（PDF / 报告 / 长文 / URL）

**用户对 Agent 说**："读这个素材写一篇文章：[PDF 路径 / URL / 文本]"

Agent 从 Stage 0 开始：读素材 → 提取 keyword → 运行 `search-sources --research` → 提取全文 → 进入 Stage 1。

### 入口 2：只有话题或趋势

**用户对 Agent 说**："用「华为 AI 芯片突破」这个话题做一条内容"

Agent 从 Stage 0 开始：运行 `search-sources --keyword "话题" --research` → 提取全文 → 进入 Stage 1。

### 入口 3：无输入（趋势发现）

**用户对 Agent 说**："跑 search-sources --trend，选一个话题做内容"

Agent 从 Stage 0 开始：运行 `search-sources --trend` → 选话题 → 走入口 2 路线。

> **搜索工具有两个模式**：`search-sources.mjs --trend`（趋势发现，扫全部源）和 `search-sources.mjs --keyword "xxx" --research`（深度调研，跑所有 supportsKeyword=true 源）。
>
> **源定义在 `scripts/short-video/lib/source-registry.mjs`**：每个源标注 `accessMethod`、`supportsKeyword`、可选 `locale`、可选 `apiSearch`。新增源只需添加 collector 对象。
>
> **补充搜索源**：需要更多新闻/学术/素材 API 时，查 `docs/tools-catalog.md` → Pipeline API 补充候选。
>
> **与 RAG 的区别**：RAG（`scripts/rag/`）搜索项目已有内容，用本地 Ollama bge-m3 做语义向量搜索，零费用。search-sources 搜索实时互联网。两者不重复。

---

## Stage 1: 文章生成

> 文章生成的完整规则（Widget 决策树、Frontmatter 格式、MRL-1 检查清单、声明验证标注、源引用要求）见 **`docs/article-production-guide.md`**。本节仅保留 contract。

### 1a. 源素材读取

Agent 接收任意格式的源素材，读取并理解核心内容。

| 素材类型            | 读取方法                                      | 工具                           |
| ------------------- | --------------------------------------------- | ------------------------------ |
| PDF                 | 用 `pdf-parse` 或 `web-access` skill 读取文本 | `npm install pdf-parse` 或 CDP |
| 网页 URL            | 用 `web-access` skill (CDP) 抓取              | Chrome 后台 tab                |
| 纯文本              | 直接 `read_file`                              | 内置工具                       |
| 研究报告            | 同 PDF 或网页                                 | 同上                           |
| 社交媒体帖子        | 用 `web-access` skill 抓取                    | CDP                            |
| 话题/趋势（无素材） | Agent 用 `web-access` skill 调研              | CDP                            |

读素材后，agent 在记忆中提取：核心叙事线、关键人物/公司、数据点、引用语句、因果关系。

#### 素材存放约定

所有用户提供的原始素材文件统一存放到 `docs/refs/source-materials/`。命名建议：`<话题关键词>-<简短描述>.<ext>`。此目录纳入 git 跟踪。

### 1b. 富文章生成

**关键理念**：不是纯总结，是 **总结 + 扩展**。

Agent 从 Stage 0 共享素材出发，生成含交互 Widget 的富文章。完整的文章生产规则（Widget 决策树、宽度规则、创建新 Widget 流程、Frontmatter 格式、声明验证标注规范、MRL-1 检查清单、源引用要求、原创分析要求）见 **`docs/article-production-guide.md`**。

**Widget 设计（先判断，结论必须可回读）**：文章中包含结构化数据（财务、对比、时间线、规格）的章节，必须先做 Widget 适用性判断，六种结果之一写进文章 frontmatter 的 `widgetPlan`（分支表、复用时效与记录格式见 guide → Widget 适用性决策）。可安全复用时直接引用 `<!-- widget:xxx -->` 标记；可复用 scene-data `meta.dataPoints` / `meta.keyEntities` 作为数据源，两个轨道共用一次提取。没有可复用 widget 时**不阻塞本包交付**，按 guide 的六分支记录。MRL-1 最后一步运行 `node scripts/article/check-widget-plan.mjs --file articles/<slug>.md`，非零退出即 Blocker（B10）。

### 🔄 MRL-1: 文章自审

Agent 生成 frontmatter markdown 后，运行 MRL-1 自审循环（Blockers + Warnings 清单以 `docs/article-production-guide.md` 为唯一权威版本）。0 Blockers 后保存 article draft，与视频轨并行推进（不暂停）。

---

## Stage 2: 保存 Article Draft + Widget 准备

MRL-1 通过后，Agent 将文章保存为非公开 draft，并准备发布所需的 widget 与附件清单。公开视频工作不等待 live article URL。

### 2a. Widget 部署（如有新 widget）

如有新 widget，按 `docs/article-production-guide.md` → 创建新 Widget 流程 执行（`npm run build` + 部署 + verify-widget-a11y）。

### 2b. 保存 Article Draft（不公开）

```bash
node scripts/article/publish-article.mjs --file <path> --draft
```

脚本通过 Supabase Auth API 登录（Admin 账号），REST API 按 slug upsert。`--draft` 强制保存为不公开状态；每次调用都会非阻塞触发 `triggerRagReindex()`。HITL 确认后，使用同一文章文件且不带 `--draft` 公开发布。

### 2c. 准备源文件附件（公开操作在 Stage 5）

附件只用于**无公开 URL 的素材**（用户提供的 PDF、内部报告等）——读者没有链接可验证，所以挂文件。有公开 URL 的资料用正文链接溯源即可，不挂附件（分层规则见 `docs/article-production-guide.md` → 源引用要求）。

需要附件时：

```bash
# 上传单个文件
node scripts/article/upload-attachments.mjs --post <slug> --files <path/to/source.pdf>

# 上传多个文件
node scripts/article/upload-attachments.mjs --post <slug> --files <path1.pdf> <path2.csv> <path3.docx>
```

将文件与命令准备好；实际上传在 Stage 5 的 HITL 确认后执行。

### 2d. RAG Reindex（保存文章时自动触发）

保存文章 draft 或公开文章后，都会触发 RAG 增量重建。`publish-article.mjs` 内置 `triggerRagReindex()` 调用，发布成功后自动触发。即使自动触发失败，也不阻塞管线。

> **非阻塞**：reindex 失败不阻塞管线后续 stage。Ollama 先启动规则见 Stage 0「Ollama 前置（先启动，再查询）」；跳过时输出警告并建议手动 `node scripts/rag/index.mjs`。

### 2e. RAG 工具参考（随时可用）

> 管线在 Stage 0 末尾和 Stage 3 Step 2 已集成 RAG 查询步骤。以下 CLI 参考供 Agent 在管线任何阶段随时查询已有内容。

用语义搜索查已有内容（零费用，本地 Ollama bge-m3）：

```bash
node scripts/rag/query.mjs "DeepSeek 估值"                    # 全类型搜索
node scripts/rag/query.mjs "DeepSeek 估值" --type research    # 只搜研究文档
node scripts/rag/query.mjs "数字人" --type scene-data         # 只搜已有视频场景
node scripts/rag/query.mjs "logo" --type asset-catalog        # 只搜素材目录
```

| `content_type`    | 内容            | 来源目录                                       |
| ----------------- | --------------- | ---------------------------------------------- |
| `article`         | 已发布文章      | `articles/*.md`                                |
| `scene-data`      | 视频场景数据    | `scripts/short-video/content/*/scene-data.mjs` |
| `source-material` | 源素材文档      | `docs/refs/source-materials/`                  |
| `research`        | 研究文档        | `docs/research/`                               |
| `tiktok-ref`      | TikTok 策略参考 | `docs/refs/tiktok-skills/`                     |
| `asset-catalog`   | 素材目录        | `scripts/short-video/assets/catalog.yml`       |

`--format human` 输出可读文本；默认 JSON 供 Agent 消费。`--topics` 按 metadata.topics 过滤。`--rerank` 启用重排（需 `ollama pull bge-reranker-base`）。

---

## Stage 3: 视频脚本 + scene-data（与文章轨并行）

> **前置条件**：Stage 0 共享素材已完成。文章 draft 可作为一致性输入，但公开视频工作不以文章公开为前置条件。
>
> **公司档案**：如内容涉及已建档公司（见 `docs/refs/company-profiles/`），确保 scene-data 中的公司信息与档案一致。特别注意 ByteDance 的 Platform Context（TikTok 关系）。

从 Stage 0 共享素材、文章 draft（如已就绪）与视频叙事目标形成独立视频脚本；视频脚本不是文章翻译。

> **脚本写作方法论**：参照 `docs/video-script-writing-guide.md`（S.T.A.R.T. 主框架 + AI Outline opt-in 工具 + 留存引擎 + per-scene 素材要求）。

### 行业坐标系注入（#1479 S2）

写 hook 与全片预览表之前先跑：

`node scripts/short-video/industry-context.mjs --content <dir>`

它从 `meta.keyEntities` 与正文里解析出本 Pack 命中的账本实体，把每个实体的 `current` 事实、所属领域基线带、「首次报道」标记与超预算事实（`stale` + `ageDays` / `budgetDays`）落成 `content/<dir>/industry-context.json`（本地工件，gitignored），并在 stdout 打印可直接贴进写稿上下文的块。

- 量表数字只能取 `model_scale` 的 `current` 值：**总参**和**每 token 激活**是两个数，不能互换，也不能只写一个模糊的「参数」。
- 档位比较只读 `domains.<domain>` 的 edge / mainstream / frontier 带：端侧档不和旗舰档当同级比较（"1.3B 比旗舰 2.8T 更强" 是错句；"1.3B，比典型 14B 小 10 倍" 才是端侧叙述）。
- `stale: true` 的事实只能写 `as of <month>`，并触发一次复核；不得用现在时。
- 超期未复核的事实被阻断时转人工，不自行改数。

### Step 0: 分集评估

Agent 在生成 scene-data 前，先运行分集评估器。评估器输出 `recommendedParts`（1-5，Agent cap 为 3）。`recommendedParts > 1` 时输出分集评估报告，等待用户确认后生成 N 份 scene-data。

#### 单集包默认 standalone

`recommendedParts === 1` 的包独立成立：它的 hook、开场数字和闭环只由本包自己的素材支撑，观众不看别的包也能看懂。

**跨包连续性要用户显式授权**。默认状态下 hook 里不出现别的包的 hook 词、日期、数字或结论，闭环不回收别的包的悬念。只有用户在对话中明确要求续接（"做上一集的续集"、"Part 2"）时才按系列处理，`meta.mjs` 也才允许声明 `seriesId` / `partNumber` / `totalParts`。同一公司、同一话题的下一篇不等于续集。

#### Step 0 报告的 hook 预览（HITL）

Step 0 报告里同时给出 hook 一句 voiceover 和一句独立可理解论证（陌生观众听这一句，能否听懂发生了什么），再给分集结论。**报告发出后暂停**，等用户确认角度后才写 scene-data。

- 完成标准：报告含 hook 一句 + 独立可理解论证 + **该 hook 的四轴自评（Hook 合格判据，评审端）** + **全片脚本预览表**（每个 scene 一行，voiceover / texts / 预估秒数 / 计划素材四列填全，见下），且用户已确认。未给 hook 就写完整 scene-data = 未完成本步。
- **视觉优先级（#1542）**：预览表的「计划素材」列必须让包内第一段 motion clip 落在 scene 1–2；不能前置时，报告里写一句可复核理由，并落进 `meta.hookVisualPriorityReason`。
- **素材排序（#1621）**：同一张预览表的「计划素材」列按 video → image 排——包内有可用视频时，第一个媒体场景用视频，静图只作后续补充；同一 claim 同时有 video 和 image 证据时 video 先上。完整 demo 过长可用其 0.5–1.5s teaser 开场、主体留后段；不能用视频开场时写 `meta.assetOrderReason`（剧透 / 事实不匹配 / 版权或原声限制）。

#### 全片脚本预览表（#949）

hook 之后紧随一张覆盖全部 scene 的预览表。TTS 按 batch 计费——push、Kaggle 排队、kernel setup 与产物下载是每轮固定成本，**改一句和改十句同价**（约 8-10 分钟）；全片台词在这张表里被读完，就不会有一个错数字活到成片。

| #   | id (layout) | 预估秒数 | voiceover（逐字稿）           | texts（字段名照 `REMOTION_SLOT_MAP`：hook 用 `bigNumber` 或 `hookText` + `revealText`；narrative 用 `company` / `action` / `result`；CTA 用 `brand` / `tagline` + `action`） | 计划素材 / 证据源 |
| --- | ----------- | -------- | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| 1   | hook        | 3.5      | Nvidia 一夜之间失去最大客户。 | `hookText` 失去最大客户 · `revealText` 一夜之间                                                                                                                              | 官方博客截图      |

- **整句填，不缩写**：voiceover 列写该 scene 会念出口的全部字，texts 列写屏幕会显示的全部字——「同上」「见下」都算未完成，被省掉的那句正是本表要省的钱。
- **预估秒数从台词反推**：voiceover 长度 ÷ 对应语言的目标语速（EN 词/秒；ZH 字/分，再 ÷60 换成秒），档位只在「旁白语速预算」维护。Step 0 还没有素材时长，这个数由台词算，不由画面算。
- **计划素材 / 证据源**写 Stage 0 素材集合里的落点；尚未定案写 `待 sourcing`。
- 本表与 hook 四轴自评同一份报告、同一次确认，不单独开一次暂停。

> 多集系列策略（拆分类型、集间链接、连贯规则、合集制作、系列发布）见 **`docs/series-production-guide.md`**。

### 管线进度追踪

每次启动管线时，Agent 在 `scripts/short-video/content/{slug}/pipeline-status.json` 创建/更新该次内容的进度状态；`scripts/short-video/output/pipeline-status.json` 只保留**薄索引**，指向当前在飞内容。两层分工：

| 文件                                  | 角色                                       | 字段                                                                                                                                                                     |
| ------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `content/{slug}/pipeline-status.json` | 唯一真值（本地运行态，gitignored，不入库） | `articleSlug`、`articleTitle`、`startedAt`、`currentStage`、`stages`（各 stage status + completedAt + mrl）、`videoParts`（各集 status + sceneData + mrl）、`nextAction` |
| `output/pipeline-status.json`         | 薄索引，gitignored，只用于发现             | `activeSlug`、`statusPath`（相对 `scripts/short-video/`）、`updatedAt`                                                                                                   |

**Agent 行为**：

- 启动新管线：先写 `content/{slug}/pipeline-status.json`，再把索引指向它；索引不复制状态，只存指针。
- 每个 stage 完成后只更新 per-slug 文件；MRL 通过后写入 `mrl` 状态；HITL 暂停时 `nextAction` 写明等待什么。
- 新 session 启动：读索引 → 读 `content/{activeSlug}/pipeline-status.json`；索引缺失时 glob `content/*/pipeline-status.json`，找到未完成管线；两者都没有才算没有在飞管线。
- 旧版 `output/pipeline-status.json`（含 `articleSlug` 的全量状态）视为 legacy：读取时兼容，下一次写入时迁到 per-slug 文件并改写为索引；`output/pipeline-status.*.json` 保留为历史归档，不自动删除。
- 迁移命令：`node scripts/short-video/pipeline-status.mjs migrate`（默认 dry-run，`--apply` 才写入）；`show` 打印当前生效状态。

**`main.mjs` 支持**：`node main.mjs --content <dir>`（如 `deepseek`、`distillation/pt1`、`restraint/pt1`；要求目录内 `meta.mjs` + `scene-data.mjs` 两者齐备）。

> **默认声明（2026-09-10 用户裁决，长期约定）**：本 Stage **默认不调用 TikTok CSI / AI Outline**。默认路径 = 自有架构（S.T.A.R.T. 主框架 + 自有 hashtag/caption 策略；TikTok 无 title 字段），Agent 静默执行、不暂停、不询问。仅当用户在对话中**显式点名**（如"用 TikTok AI Outline"、"让 TikTok 帮我写 tag/caption/分镜"）时才启用 opt-in 路径（见步骤 5）。

### 步骤

1. **读 Stage 0 素材** — 从 Stage 0 输出的素材集合（用户素材 + 互联网全文）中提取核心信息。文章 draft 如已就绪可作为一致性参考，但视频不是文章翻译。
2. **RAG 查询（已有 scene-data 检索）** — 用叙事角度 + 公司名查 RAG（命令同 Stage 0 末尾，`--type scene-data` 与 `--type article` 各一次），检索已有视频场景和文章背景。Agent 读取结果后：避免重复已有场景的叙事结构和角度；在公司名出现时融入已有背景信息到 voiceover 脚本中。**非阻塞**：Ollama 先启动规则与降级口径见 Stage 0「Ollama 前置（先启动，再查询）」；跳过时输出警告 + 继续。
3. **确定叙事类型** — 根据素材内容选择叙事结构（详见 `docs/video-script-writing-guide.md` → Step 2 叙事类型）
4. **提炼核心叙事线** — 从素材中提取 3-5 个关键点，确定每个 scene 的素材需求（详见 `docs/video-script-writing-guide.md` → Scene 模板）。素材菜单里包含**真实截图**这一项：断言建立在具体公开页面上时，该 scene 用那个页面的实拍（约定与语言规范见同文档 → 截图证据约定）
5. **AI Outline 话题描述（opt-in 旁路，默认跳过）** — **默认整步跳过**（等价于旧的"用户跳过"降级分支）：不生成话题描述、不暂停、不询问。仅当用户显式点名启用时：Agent 基于核心叙事线生成一段含具体公司名+数字+事件的话题描述（≤30 词），输出到对话中，**Agent 暂停**等用户在 TikTok 移动端 CSI → AI Outline 中输入并抄回结果。
6. **按 S.T.A.R.T. 映射表设计 scene** — 逐 scene 按叙事角色设计。每个 scene 填写 `narrativeRole`（S.T.A.R.T. 角色）和 `retentionMechanism`（留存机制），以及 voiceover、素材需求。W7 检查 open loop (S2)、W8 检查 pattern interrupt (S5)、W9 检查 loop closure (S9)；三项均为编辑建议（不阻断，见 MRL-2）。详见 `docs/video-script-writing-guide.md` → Step 3。每个 scene 的画面描述与 `assetNeed` 先过同文档 → 画面描述合同（锚点 / 动作 / 结果，#529）。
7. **不生成 title** —— TikTok 没有 title 字段。把 hook 放在 caption 第一句（≤100 chars），正文不超过 200 chars，再接 3-5 个 hashtags；不要为发布包写 `title` 字段。
8. **写 `scene-data.mjs`** — 逐 scene 写入 scene-data（新建 content dir 时见 `docs/content-scaffold-guide.md`）。**素材密度是门不是建议（#1296）**：`checkMediaDensity` 要求「可承载画面的场次」（排除 `data` / `stat-reveal` / `cta` 与人工策展的 `hook`）里至少 `min(2, 场次数)` 场带 `media`。**它不在 preflight 拦截**——preflight 跑在 Step 1.5 之前，而画面是这一趟跑出来的（采购 → 生成），在那里判 FAIL 会死锁；preflight 只报 `Media density (pre-generation)` 警告，硬拦截在 **Step 1.6**（生成之后、渲染之前）。2026-11-13 三条视频全空，就是 17/37 个包零画面却一路绿灯的结果。每个 scene 的 `media` 字段必须匹配 Step 4 确定的素材要求——未手工指定 media 的 scene 写 `assetNeed`（**密度门的达标路径**，也决定 VLM 判据）与 `searchHints`（可选，具体→泛化，最多 4 条）；不写也不会失去认领：asset-sourcer 会从 voiceover 派生 claim（#354）。asset-sourcer 按 claim 做 per-scene 搜索 + VLM 相关性审查 + 跨内容复用上限，采购按 **stock video 优先**（#355 D1a；见 `docs/video-script-writing-guide.md` → assetNeed / searchHints 约定）。**不再需要逐 scene 选 `mediaStrategy`**（#355）：缺省/`"asset"` 走同一条兜底链——采购（视频优先）→ 复用/upscale → 生成（默认 T2I 快路径；有 `aiVideo.prompt` 且视频预算允许时 T2V）→ 纯版式。只有需要覆盖时才写：`"source-only"`（只采购、绝不生成）、`"b-roll"` / `"ai-image"`（跳过采购直接生成、必须配 8 维 `aiVideo.prompt` / 6 维 `aiImage.prompt`）、`"asset-then-broll"` / `"asset-then-ai-image"`（先采购、落空再按指定形态生成）。链上自动生成的静图 prompt 依次取自 `aiImage.prompt` / `assetNeed` / voiceover；显式生成策略仍必须手写 prompt。字段契约、模板、预算与 HITL 见 `docs/video-production-runbook.md` → B-roll Generation 与 AI Image (T2I) generation。落盘时若实质改写了 Step 0 已确认的台词、数字或 scene 组成，按 MRL-2 的「改动回流守卫」先给用户看改动行。
   **手工复用同样过门（2026-12-11）**：preflight 的 `Asset reuse` 检查只审 scene 真正引用的文件；与另一内容包 `assets/` 字节相同的通用素材，必须在 `meta.assetReuse` 留下 `reason` + `searched` + `fallback: true`，同一事件才可用 `sameEvent: true`。最近 30 天用过的素材优先换新搜素材；复制了但没用的文件不触发。规则与字段：`docs/media-asset-management.md` → Manual asset-reuse gate。
   **长活动镜头覆盖（2026-12-04 用户口径）**：听证、发布会、长活动按每 40–45s **4–6 个不同真实机位**规划（wide room、subject at table、questioner/reaction、arrival、exterior），不能反复裁同一路画面。声明 `meta.eventCoverage = { kind, minDistinctShots, shots: [{ scene, label }] }`：每个 motion scene 至少要出现一次，label 必须唯一，40s+ 默认至少 4 个（更短至少 3 个）；`storyType` 含 hearing/press-conference/keynote/conference 时未声明即 FAIL（product/model launch 不强制）。`checkEventCoverage` 在 preflight 对重复 label、漏掉的 motion scene、低于声明数量直接 FAIL。拿不到多机位时在 source doc 说明，用 arrival/exterior/stills 补足，不要伪造 coverage。
   **动效底线（motion floor，2026-12-12）**：新闻/政策/听证/出口管制/事件/发布/研究突破/融资类新包，或点名 `keyEntities.people` 且 `videoFit >= 3` 的新包，不能因为已绑静图就跳过视频搜索。preflight 只 WARN（sourcing 尚未绑定媒体），硬门在 Step 1.6；字段、触发词与 `acceptedGap` 判据见 `docs/media-asset-management.md` → Motion floor。
   **yt-dlp 路径（2026-12-12）**：所有 yt-dlp 调用统一走 `resolveYtdlpBin()`，`YTDLP_PATH` 可覆盖；找不到二进制会显式告警，不再静默返回 0。规则见 `docs/media-asset-management.md` → yt-dlp binary resolution。
   **文化/娱乐包需要剪辑墙，不是最低覆盖（#1746，2026-12-04 用户口径）**：微短剧 / 电影 / 剧集 / 综艺按每 45–60s **8–12 个不同真实动态素材**规划，montage 单镜 1.5–3s，优先 6–9 格 trope wall；静帧只用于官方文件、会议照、引用卡，两个动态素材加一张图表不算视觉处理。声明 `meta.visualDensity = { kind, clips: [{ scene, source, startSec, endSec, montage }], stills: [{ scene, reason }] }`：`clips` 里一行 = 一个剪辑点，trope wall 的每一格都是一行，`source` 相同的行只算一个 distinct，复用同一素材不能凑数；`stills` 只允许 `official-document` / `meeting-photo` / `quote-card` 三种原因，声明的静帧仍计入 30% 上限。默认阈值 ≥8 distinct motion clips / 静帧占比 ≤30% / montage 单镜 ≤3s / 每 15s ≥4 剪，可在 `visualDensity` 内按题材覆盖。`checkVisualDensity` 在 preflight 与 Step 1.6 同判；新文化包（`contentCategory` 或 `storyType` 命中 culture/entertainment/microdrama/film/tv/variety）未声明即 FAIL，旧包不追溯。参考分镜与可复用片段目录见 `docs/refs/microdrama-visual-density-storyboard.md`。**政策/治理新闻例外**：当微短剧/影视题材是监管政策、执法或平台治理新闻时，按 `short-video-pipeline` Skill 的 News-spine mode 写（事件 → 账本 → 反应 → 一次证据 → 机制 → 措施 → 待验证问题）；trope wall/montage 只做一次 hook 或一次证据，不得拆成 7 个连续类型 beat。`visualDensity` 仍要声明；7 类型是完整分类时，用一面墙或一次 montage 承载，并声明 `minDistinctMotionClips: 7` + reason，不要墙和 montage 各来一次，也不要为凑剪辑数增加纯卡片场。
   8b. **VLM stock 图片相关性评判** — scene-data 写完后，对每个 `media.type === "image"` 的场景运行 VLM 相关性评判：`node scripts/short-video/evaluate-stock-relevance.mjs --content <dir>`。判据与 asset-sourcer 分配时**同一个**：claim 取 scene 的 `assetNeed`；8b 只评已绑定 `media` 的场景，这类场景不经 sourcing（#354 的 voiceover 派生只针对未绑定 media 的场景），缺省时依次退回 `aiImage.prompt` / `aiVideo.prompt` / texts，不是另拼一套文案。结论分四态：**PASS**（首评 ≥ 60）；**PASS (second-pass)**（40–59 的 borderline 经二次「画面主体」校验返回 `match`，报告中 `relevance` 仍记首评分数）；**FAIL**（low，或 borderline 的二次校验 `no_match`/失败）；**UNAVAILABLE**（无分数：分析失败或解析失败，属工具问题，先修 analyzer/引擎，不要靠换图）。**完成标准**：没有 FAIL 与 UNAVAILABLE。整包**没有一张可准入**（`Verdict: unsatisfiable`——分数存在但都过不了准入规则；只是首评上限低于阈值、却有 borderline 经二次校验放行时仍是 `satisfiable`）时，按「判据不可满足」处理——改用 `mediaStrategy: "b-roll"` / 纯版式承载，或在 `metadata.stockRelevanceExemption` 写一条**落仓库、随代码 review** 的豁免（字符串=整包；对象 `{ reason, scenes? }`，省略 `scenes` 即整包，也可给单个 scene id 或数组；非法 id 会被丢弃并告警，不会静默放宽成整包），而不是继续换图直到有一张过线。脚本无论结论如何仍以 0 退出（8b 的完成标准要不要接硬门禁、接在哪一层，是独立决策，见 #294）。**#1353 evergreen 分流**：claim 先经规则分类（`lib/claim-kind.mjs`，news=带时间锚/事件词，evergreen=无任何时间性线索；误判只向 news 倾斜、代价为零）。evergreen 且能识别视觉原型（chart/skyline/data center 等 12 个，`lib/visual-archetypes.mjs`）的场景，query 从 tokenizer 改为 `entity + archetype`（如 `DeepSeek data center`；writer `searchHints` 仍最优先）；相关性别问从「画面是否呈现事件」放宽为「画面主体是否对得上」——本脚本与 asset-sourcer 分配同样传入场景的 claimKind，首评低分段（40 以下）的候选也可经二遍主体 `match` 准入，台账记 `evergreen-subject`（`lib/relevance-verdict.mjs`）；**UNAVAILABLE（无分数）不分 kind 一律保持关闭**——那是工具结果，不是「问错了问题」，补救靠修 analyzer/引擎而非二遍。分类判 news 时行为与现状完全一致。
   8b-2. **股价/指数 K 线 chart 资产（可选；HKEX 日线改走原生 K 线，见 8b-5）** — 叙事里讲股价/指数/跌幅、且**不在 HKEX 日线口径**（非港股、盘中、需要 chart-img drawings 标注）的 scene，写 `chart: { entity: "zhipu", range?: "6M", interval?: "1D", theme?: "dark" }`（entity 用 key 或别名；`theme` 缺省即 `dark`，显式写别的值会多占一个缓存槽与一次免费额度）而不是 `assetNeed`：sourcing 最前置会用 CHART-IMG（TradingView 真实行情截图）按 `scripts/short-video/config/chart-symbols.json` 的映射取 K 线 PNG，经 relevance-verdict `chart-pin` **直接准入（免 VLM 打分）**，失败退回常规采购链。entity 必须在映射表内——scene-data 不接受自由文本 symbol（裸代码会解析到错误标的）。映射表缺实体就先加一行（key + 完整 `EXCHANGE:SYMBOL` + 别名）。**要在图上标出峰值、跌幅或方向时写 `chart.annotations`**（#1378）：数组条目**原样**进 chart-img 的 `drawings`，形状是 `{ name, input }`——图形种类写在 `name`（**没有 `type` 字段**），坐标写在 `input`；2026-11-15 实测可用三种：`{ name: "Horizontal Line", input: { price } }`、`{ name: "Trend Line", input: { startDatetime, startPrice, endDatetime, endPrice } }`（`Datetime` 后缀必需，写 `startTime`/`points` 会 422 并回显真实键名）、`{ name: "Arrow Mark Down", input: { datetime, price } }`，`override` 可带 `lineColor`/`lineWidth`。BASIC 档 studies+drawings 合计 ≤3，**第 4 条会让该场景失败并退回常规采购链**（不是静默少画一条）；标注不同即视为不同的图，不共用一次 fetch、也不共用文件名。800×600 下水平线与趋势线清晰可读，箭头叠在末几根蜡烛上不易辨认——要靠箭头讲「跌到哪」时改用水平线。需 `CHART_IMG_API_KEY`（.env.local，免费档 50 次/日、800×600、水印即归档、港股行情延迟约 15 分钟——延迟标的的 credit 会注明 "delayed quote"，不要拿它讲「此刻价格」）。**hook 上用 K 线时配 `layout: "media-led"`**（见 8b-3）。港股日线的默认路径已不是这条：写 `info.chart: "candle"` + `bake:quotes`，无水印、无 15 分钟延迟、无 API 额度（8b-5）。

   **窗口与粒度是两件事（2026-11-23 用户裁决）**：`chart.range` 是 x 轴窗口，`chart.interval` 是窗口内的 K 线粒度。单日叙事必须写 `range: "1D"` + `interval: "15m"` 或 `"1h"`；禁止 `range: "1D"` + `interval: "1D"`，那只有一根日 K，画不出日内路径。多日趋势才用 `interval: "1D"` 配合多日 `range`。`validateChartPin` 已把 `1D/1D` 判 FAIL；价格/涨跌场景必须绑定 `chart` 或 `info.chart: "candle"`，不能只靠 `stat-reveal` 的数字代替 K 线。完整“每个价格场景必须有图”的扫描仍是待接的硬门，不能因为 `1D/1D` 已拦就当成全部完成。
   8b-3. **hook 排版：`layout: "media-led"`（素材为主角，2026-11-15 用户裁决）** — hero-center hook 把 bigNumber（240px）压在媒体正中央——2026-12-01 起带素材的 hook 不再允许该形状（#1661），hero-center 只能做纯文字 hook；K 线、产品 demo 这类「素材本身即钩子」的场景会挡住焦点（zhipu 包实测：`-80%` 正好盖住 K 线的 6 月峰值）。hook 声明 `layout: "media-led"` 后层级反转：媒体带独占画面主体（contain 默认 1080×608 全宽带 @ y 300-908；`cover` 自 2026-12-01 起对 hook 素材禁用（#1661）；图片也默认全宽；显式 `media.fullWidth:false` 回旧 820×619 带 @ y 410-1029），文字全部退到图片不占的区间（顶部 badge + subject 行、底部文字条：数字锁 110px + numberLabel + source，无圆圈标注）。几何常量在 `lib/safe-zones.mjs` → `MEDIA_LED`；slot 契约 `hook.media-led.*`（`lib/text-slots.mjs`）。约束：**只支持 number-led**（hookText/revealText/stats 未注册，写了合同报错；`color` 仍是控制字段，但在这里作用于底部数字条而不是 claim 文案，缺省 amber）；**不支持 `mode: "card"`**（证据卡跨 y 300-986，会压住 badge/subject 行，合同直接 FAIL）；**`media: null` / `mediaOptOut` 也 FAIL**（与「素材为主角」自相矛盾；纯文字 hook 用 number-led / claim-led + `media: null`）——唯一例外是 `info.chart: "candle"`（原生 K 线就是主角，见 8b-5），而「暂时还没有 media」只 WARN——chart pin / assetNeed / 生成策略都在 preflight 之后才落盘，最终由 Step 1.6 的 final media gate 强制文件存在。媒体不压暗（2026-11-25 起 `MediaBackground` 没有 overlay/scrim 能力）：contain 带保持素材原亮度；文字全部在图片不占的区间。渲染组件 `remotion/src/scenes/HookMediaLed.tsx`；像素契约在 `scene-gate-render.test.mjs`（strip 角 + 媒体带下三分之一采样，证明文字条不压图、素材也没有被暗化）。**全宽带（#1559，2026-11-27；1:1 全幅 2026-12-10）**：`fit:"contain"` 的**视频**证据默认走 1080×608 全宽带（y 300-908），同源 blur 铺满整画布，badge 留在头部，subject + bigNumber 退到 y 916-1206 的 plate；所有 contained 图片也默认全宽；显式 `media.fullWidth: false` 才回旧 820 带（CapCut / RunningHub 回归基线）。`fullWidth:false` 是显式旧版式，视频会 WARN（不静默）；plate 只容 subject + bigNumber，出现 numberLabel/source 会在 preflight FAIL。**1:1 素材**走 `media.square:true` + `fullWidth:true`：picture 1080×1080 @ y0，copy strip y1080-1206，`textPlacement:"outside-media"`；画面顶到 y0 时 badge / brand / BRIEFING 整条头部都不渲染（header 安全区 y220-298 已被画面占用），只有变体真的留出 header 安全区才保留 BRIEFING，绝不在画面上叠字。**hook 不强制 freeze frame**：用 `videoStartOffsetMs` 取一个舒服的帧；full-bleed + contain 是默认，`fit:"cover"` 裁切不是 hook 的默认解。几何常量 `HOOK_MEDIA_LED_FULL` / `HOOK_MEDIA_LED_SQUARE`，判定 `isMediaLedFullWidth()` 由 schema / preflight / 渲染门禁共用。**hook 素材绝不被文字遮挡（2026-11-25 规则；视频 2026-11-30、静图 2026-12-01，#1661）**：hook 里会渲染的素材（图片/视频）只能走 `layout:"media-led"` + `fit:"contain"`——hero-center 的 hero 块（y 298-840）与 support 块（y 840-1150）、证据卡（y 300-986）、fullscreen、media-led 的 `cover` 全帧都会把文案或烧录字幕（y 1336-1520）压在画面上。shared hook contract 的 `Hook media overlay` 在 preflight 与 final media gate 两边同判，违反直接 FAIL；纯文字 hook 用 `media: null`，不要用文字压图。
   8b-3b. **hook 版式选版 + 跨期反重复（#1480，Stage 3 编辑门）** — 三种版式（number-led / claim-led / media-led，渲染规则见 8b-3）按判据选，不按写稿习惯：**number-led** 要求跨档数字且有可溯源事实（`meta.dataPoints` 或行业账本的 current 事实），`V4.1` / `GLM-6.0` / `H100` 这类型号铭牌、以及「约 / 数十倍」不算；**claim-led** 要求主张在正文 30 秒内被兑现；**media-led** 要求素材是 evidence 角色（或原生 K 线）且 provenance 可追，氛围图 / 品牌 logo 不算（声明 `layout: "media-led"` 却挂装饰图会静默回落 hero-center，判据直接 FAIL）。写完 hook 跑 `node scripts/short-video/hook-layout.mjs --content <dir>`：逐条打出版式、该版式的「何时用 / 硬前提 / 禁用」与判据结论。**跨期反重复也在这一步**：读最近 3 条已发布 Pack（`pending-analysis.json` 的发布记录 + 各自 scene-data 的版式，不另存副本），同版式连用 ≥3 次就强制换版，或给一句「为什么必须重复」作为 `--repeat-reason` 传入并在 MRL-2 / HITL 报告里写明；还没有发布记录时用 `--sequence` 按 `meta.createdAt` 看生产序列（输出会标注来源）。这是一道 Stage 3 编辑门：不进 preflight、不阻断渲染，`scene-rules.mjs` 的 `Hook layout selection` 编辑建议是同一判据的只读视图。

   8b-4. **原生数据镜头：`scene.info` + `layout: "chart"`（#1398）** — 当镜头要讲的是「2–12 个已知数值之间的关系」，用原生 SVG 图表，不要去找一张近似截图。写法：`visualType: "data"`、`layout: "chart"`、`info: { relationship, chart?, data: [{ label, value, value2?, ... }], unit, highlight?, time?, baseline?, sort?, decimals?, axisLabels? }`；`texts.label` 是图表标题/claim，`texts.subtext` 是读法，`texts.source` 必填。完整示例与关系→图型表见 `docs/specs/spec-information-layout-v2.md` §1–2；设计几何与样式见 `docs/conventions/visual-design-loop.md` → 原生信息图表。

   **三条路径先选对**：

   | 需求                                                                                                      | 写法                                                                                                           | 资产                                                     |
   | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
   | 2–12 个已知数值，关系是 magnitude / ranking / change-over-time / part-to-whole / deviation / distribution | `visualType: "data"` + `layout: "chart"` + `scene.info`                                                        | 原生 SVG，不采购                                         |
   | HKEX 日线 K 线（已收盘窗口）                                                                              | hook `layout: "media-led"` + `info.chart: "candle"`（或 `visualType: "data"` + `layout: "chart"`）             | `npm run bake:quotes -- <pack>` 的双源烘焙数据，原生 SVG |
   | 非港股 / 盘中 / 需要 chart-img 标注的行情                                                                 | `chart: { entity, range?, interval?, theme?, annotations? }`，配 `layout: "chart-card"` 或 hook 的 `media-led` | chart-img 真实截图，`chart-pin` 免 VLM                   |
   | 散点/地图/复杂标注，或没有原始数值                                                                        | `layout: "chart-card"` + `media.path`                                                                          | 真实图表 PNG                                             |

   **作者规则**：`unit` 和 `texts.source` 必填；柱状/柱形的 magnitude/ranking 从 0 起，`deviation` 必须显式 `baseline`；最多一个 `highlight`（amber），其他 mark 用品牌蓝/中性；标签直接贴在 mark 旁，不旋转；放不下就换图型（column → bar），不缩 40px 地板、不斜排。VO 至少要点名一个数据标签或数值；声明 `info.time` 时，VO 要说出对应年份/月份；K 线 pin 的 `texts.subtext` 或 `texts.source` 要写单位或窗口。`checkInfoSpec` 是 FAIL；`checkChartClaimAgreement`、`checkAttentionBudget`、`checkNarrativeArc` 也是 FAIL（2026-12-03 升级）；`auditInfoLayoutPreference` 仍是 advisory（editorial 桶），要在 HITL 报告里逐条自评。**原生图优先不是口头约定**：2026-11-17 的 6 对单人盲评中 native chart 偏好 5:0:1、clarity 6.67 vs 5.50（n=6，descriptive）；`scripts/short-video/lib/info-layout-preference.mjs` 固化该结果，`auditInfoLayoutPreference` 会在数据镜头仍用 `chart-card` 时给具名 advisory。
   8b-5. **原生 K 线：`info.chart: "candle"`（#1405）** — 港股日线一律走这条，不再买截图。`scene-data.mjs` 里声明 `info: { relationship: "change-over-time", chart: "candle", entity: "zhipu", dataFile: "data/<symbol>-daily.json", data, unit: "HK$", time: { from, to }, highlight?, credit }`，`data` 由 `readBakedCandleSeries(...)` 从包内 JSON 读入；hook 场景同时保留 `layout: "media-led"`（原生图占据 820×619 媒体带）。**Step 1 之前**跑 `npm run bake:quotes -- <dir>`：东方财富主源 + 腾讯逐根校验，任何一根任何一字段不一致即整体失败；`time.to` 必须已收盘且等于旁白引用的收盘日（多含一天就会把下一个交易日画上去，`info.data.window` 会 FAIL）。重跑同一天数据是 no-op，文件字节不变。图内**必须**印 `credit`（来源 + 时点）——`validateInfoSpec` 对缺 `credit` 的 candle 直接 FAIL，不再只是文档约定；标的只写 `entity`，ticker 由 `config/chart-symbols.json` 解析（bake 与读取共用同一张表，不在包内手抄第二份）。`texts.source` 保持短行（长行会把 hook 文本条挤出槽位）。作者 API 与几何见 `docs/specs/spec-information-layout-v2.md` §2b。

   8b-6. **全幅证据媒体页：一画面 + 1–2 行字（2026-11-25 用户裁决）** — `narrative` 的 `media-bottom-bar` / `media-first` 在 `mediaRole: "evidence"` 且不是 `mode: "card"` 时，文字只保留 `company` + `result` 两行；`action` / `source` 下沉到 voiceover 或 TikTok caption。渲染层会自动丢掉第 3 行以后，把腾出的高度还给画面；preflight 的 `Media page copy density` 对 `createdAt ≥ 2026-11-25` 的新包在声明 3+ 行时直接 FAIL，旧包按日期豁免、不要求重渲。字幕带同时下移到 y=1336–1520（`marginV` 400），内容底边仍是 1206：130px 的空白留给字幕，不再用虚化或压暗填。页捕获 `mode: "card"`、背景图、`media-split` 等文本页不受这条约束。

   **16:9 证据视频必须 media-first（2026-11-29，#1625）** — `narrative` + `mediaRole: "evidence"` 的视频源被 ffprobe 探测为横向（宽高比 ≥ 1.5）时，`media-first` 之外的任何布局（含 `media-bottom-bar` + `mode: "card"` 的 820 宽小窗）在 `createdAt ≥ 2026-11-29` 的新包直接 FAIL，旧包只 WARN。竖屏 / 4:3 视频不在本规则范围内；确有必要的例外把 `meta.mediaLayoutExemptions = { "<scene-id>": "<理由>" }` 写进 meta，preflight 会带着理由放行。

   **证据卡也要填满自己的窗口（2026-12-06，ai-pace-pushback v1 复盘）** — `mode: "card"` 的卡片是 820×594 的固定窗口，`fit: "contain"` 按**宽度**缩放：1416×482 的页头只占卡片高度的 47%，2000×1000 占 69%，余下全是 `COLOR.canvas`。v1 三个媒体场因此分别是 87/82/88% 近黑帧，而所有既有门禁都放行（字节完整、provenance 对得上、contain 合法）。现在两层同判：preflight 的 `Contain-band coverage` 用 `mediaDimensions` 实测，Step 1.6 的 `checkFinalMedia` 用 `inspectMediaFile` 的宽高复判；覆盖率 <72% 且没有 `fill: "blur"` / `"flat"` 即 FAIL。`fill` 在 `media-bottom-bar` + `mode:"card"` 上现在合法（MediaCard 就是 MediaBackground，模糊床铺满卡片）；应急豁免 `VIDEO_ALLOW_THIN_BAND=1`，只对历史包重渲使用。

   **整片语速跨度（2026-12-06）** — 单场 WPM 门只保证「听得清」（115–225），不保证「像同一个人念的」：v1 第 4 场 209 WPM、第 1/5 场 116–123，逐场都合法、连起来像换了播音员。post-render 的 `Pace spread (whole cut)` 用 `audio/scene-durations.json` 复算正文场（hook / quote / cta 按不同语域排除）：任一场 >205 WPM（225 硬阻断下的粗差线）或正文极差 >70 即 FAIL；豁免 `VIDEO_ALLOW_PACE_SPREAD=1`（刻意做断奏时在交付说明里写明）。另：`scene.ttsSpeed` 的下限从 1.0 放到 **0.85**（`MIN_TTS_SPEED`），此前作者写 0.88 会被静默夹回 1.0，看起来改了、其实没生效。

   **整片近黑占比（2026-12-06，#1796）** — 覆盖率门只认识「contain 留黑边」这一条致黑路径；交付前的 `Whole-cut darkness` 直接量整片：按 `fps=10/时长` 抽 10 帧，算每帧 luminance < 12/255 的像素占比，取**中位数**，>75% 即 FAIL。标定：ai-pace-pushback v1（缺陷版）逐帧 81–98%、均值约 90%；修后 v4 中位 72%；另测三支常规成片（mosscode-phi / tencent-hy4 / nvidia-senate）中位 53 / 51 / 62%，75% 落在已修片与缺陷片之间。单帧黑场或深色 CTA 不改判——中位数才是判据。豁免 `VIDEO_ALLOW_DARK_CUT=1`（深色品牌片、夜景实拍），须在交付说明写明理由。

   **media-first 的底板二选一：`blur` 或 `flat`（2026-11-29，#1634）** — `media-first` 与全宽 media-led hook 的 `contain` 画面必须显式声明底板，缺省直接 FAIL：`fill: "blur"` 用同源模糊把画面延伸到画布边缘；`fill: "flat"` 不画任何扩展层，画面就是画布 `#0a0a14` 上的一块屏幕（用户 2026-11-29 裁决：大屏幕不等于要给画面垫一层模糊玻璃）。两种都要求 `fit: "contain"`。**同一支片内只能选一种**：一个包里同时出现 `blur` 与 `flat` 时，preflight 的 `Media bed consistency` 会 WARN 并列出两组 scene id——底板是审美判断，管线只提示不一致，不替作者决定（#1650）。ERNIE 包的 scene 3/4/5 已按 flat 交付。

   **文字不得压人物脸 / 关键动作 / 关键信息（#1750，2026-12-04 用户裁决）** — 这是版式契约，不是某支片子的固定模板。先按素材与焦点选版，再声明 `textPlacement`：

   | 素材 / 焦点              | 文案量 | 默认版式                                                                                                    |
   | ------------------------ | ------ | ----------------------------------------------------------------------------------------------------------- |
   | 人物脸、听证、采访、宣誓 | 任意   | copy **outside-media**（`media-first` + `contain` + `flat`，或 `media-bottom-bar`）；禁止无安全区的 overlay |
   | 产品 / 模型特写          | 1–2 行 | 全幅产品 hero + 下方 short lower-third 或 `media-split` 侧栏；`lower-third` 必须给 `textSafe`               |
   | 横向视频 / 官方演示      | 1–2 行 | `media-first` + `contain` + `flat`；3–4 行改用 `media-bottom-bar` + `contain`                               |
   | 数据图 / 政策 / quote    | 任意   | `full-card` 或全屏文字；小图只做辅助，不压字                                                                |
   | 影视 / 娱乐蒙太奇        | 短句   | `outside-media` 为主；需要逐镜压字时逐镜给 `textSafe`                                                       |

   每个绑定**可读媒体**的 `narrative` / `hook` / `fullscreen` scene 声明 `textPlacement`：

   | 值              | 含义                             | 哪些布局会推断出它                                                                                                                        | 是否需要 `textSafe` |
   | --------------- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
   | `outside-media` | 文字在画面矩形之外（上、下、侧） | `media-bottom-bar`（文字在不透明独立板，任何 fit）；`media-first` + `contain` + `flat`；`media-led` hook + `contain`；`media.mode:"card"` | 否                  |
   | `side-panel`    | 文字在画面侧栏                   | `media-split`                                                                                                                             | 否                  |
   | `lower-third`   | 文字在画面下方色带               | `media-first` + `blur` / `cover`；`media-led` hook + `cover`                                                                              | 是                  |
   | `overlay`       | 文字分布在画面多个色带           | `media-overlay`；`hero-center` hook 带媒体；`fullscreen`                                                                                  | 是                  |
   | `full-card`     | 文字在不透明卡片 / 无字面媒体    | `stacked-cards`；info 模板                                                                                                                | 否                  |

   覆盖型（`lower-third` / `overlay`）必须写 `textSafe: { rect: { x, y, width, height }, source: "manual" | "focus-analysis" }`，矩形用 0–1 画布坐标，是作者核对过的无主体区域；`checkTextPlacement` 校验形状与越界，`checkTextSafeGeometry`（v1.1，2026-12-05）再校验两件几何事实：**lower-third 的矩形必须覆盖渲染器实际画字的 band**（`media-first` 的底板 / cover media-led 的 strip，坐标由 `safe-zones.mjs` 的同一函数推出），且**矩形不得包含 `cropFocus` 映射到画布后的焦点**——声明「这里没有主体」而焦点恰好落在里面，是两份声明互相矛盾，新包与事件类直接 FAIL，旧包 WARN。事件类（`storyType` 含 hearing / press-conference / keynote / conference）默认 `outside-media` 或 `side-panel`，要覆盖只能带 `textSafe`。`createdAt >= 2026-12-05` 的新包必须逐 scene 显式声明；旧包不追溯、不因此要求重渲。**这不是逐帧人脸识别**：v1.1 把「作者确认过安全区」变成与真实版式几何、真实焦点声明可对账的证据，面部框 / 主体框自动检测后续再接。

   **`media-bottom-bar` / `media-first` 的单行门槛（v1.1，2026-12-05）**：这两套版式的每个文字行都是固定行高、单行渲染（`MEDIA_BOTTOM_BAR.rowHeights` / `MEDIA_FIRST.rowHeights`）。行文本在首选字号下超过 724px 内容宽时会换行，而 TextGate 的 Fit 只看宽度、换行后自身高度变大仍算「通过」，最终在 `overflow:hidden` 的外层容器上被 `checkContainer` 判死——渲染到一半才失败。`checkBarCopyFit` 用真实品牌字体（Times New Roman Bold）的逐字 advance 表在 preflight 先算单行宽度，超宽时新包 / 事件类 FAIL、旧包 WARN（不追溯阻断重渲），并给出「缩短文案」或「换 media-split / stacked-cards / 纯文字页」的修复建议；行选择与渲染器一致（evidence 页只查 company + result，media-first 只查它实际能画的行）。争议字符串用 `node scripts/short-video/measure-text-width.mjs --slot <slot> '<text>@<size>:<weight>'` 在真 Chrome 里复核。逐字表忽略 kerning，是实测宽度的上界（约 +0–2%），所以判定是 fail-closed 而不是放过。

   **按内容类型选默认，而不是所有模板都抄 V3 的下方独立板**：听证 / 发布会 / 主题演讲用 `media-first` + `contain` + `flat`（或 `media-bottom-bar`）把文字放到画面外；产品 / 模型发布用全幅产品 hero + 下方 short lower-third 或侧栏，避开产品主体，覆盖时必须给 `textSafe`；数据 / 政策 / quote 用全屏文字卡或小图 + 文字为主（`full-card`）；影视 / 娱乐蒙太奇按镜头切换用 `outside-media`，需要压字时逐镜给安全区。9:16 的纵向空间有限，统一抄一种版式会让产品特写、数据图和 quote 都变形。

   8c. **数字人声明评估（必须执行，Agent 自主判定 + 理由义务，#256）** — scene-data 写完后，按 `docs/video-script-writing-guide.md` →「数字人（scene.avatar）使用策略」评估本包是否声明数字人：对照声明白名单（CTA / 关键论点 payoff / 程式化数据时刻）与黑名单（hook / 高情感段 / 突发新闻表述）。**决策权在脚本 Agent**：不再有 human-approve 硬门，`run` 不会因为 `approval.approved=false` 拒绝执行（`approve` 退化为可选记录）。**理由义务双向**——加与不加都必须给出理由，且结论必须同时落在两处：(1) 对话里明说「本包加/不加数字人及理由」，(2) `plan --reason "<理由>"` 把结论写进 `output/<pipelineId>/avatar-decision.json`（choice `use`/`skip` + reason）。缺理由不阻断，但 `plan`/`run` 都会打出 `[Digital Human] Decision: use|skip|UNRECORDED` 与「未记录决策理由」WARN。**完成标准**：对话中有一次明确的加/不加结论 **且** `avatar-decision.json` 已落盘（静默跳过 = 未完成此步；只有对话没有记录、或只有记录没对用户说，都按未完成算）。`plan dry-run` 的机械警告（hook 声明 / 出镜段数 / 单段时长）会拦截明显违规，但语义判断在本步。
   8d. **素材缺口回流账本（必须执行）** — 本轮 sourcing 结束后运行 `node scripts/short-video/asset-gaps.mjs --record --content <dir>`。它从 scene-data + `output/<dir>/media-patch.json` + 8b 的 `stock-relevance-report.json` + Stage 4 的 `b-roll-report.json` 推导「声明了 `assetNeed` 却没有素材」的场景，把工具失败、内容判决与「落空后改走生成」分开归因（原因码与边界见 `docs/media-asset-management.md` §2「素材缺口账本」），并入 `knowledge/asset-gaps.json`。**8b 的豁免只说明「本包可以不带这张图」，不等于素材库已有**——缺口保持 open，直到 Stage 0 真正入库并 `--satisfy`；因不可满足而把 `mediaStrategy` 改成 `b-roll` 也不会抹掉记录（8b 报告仍在）。下一轮 Stage 0 的预获取优先级由本账本决定。**完成标准**：命令输出 `Recorded N gap(s)` 或 `No asset gaps recorded`（后者也必须真的跑过）。

8d-2. **官方渠道扫描（纯静态图包必须执行，2026-12-14）** — 整包没有 `media.type: "video"` 的 scene 时，先按 `official-site` → `official-youtube` → `official-cn-social` → `press-kit` 四个入口各查一遍，用 `node scripts/short-video/official-sweep.mjs init|record|check --content <dir>` 落 `content/<dir>/official-sweep.json`；`check` 必须 exit 0（preflight 的 `checkOfficialChannelSweep` 是同一份契约）。**不得让 `image_search` / `general_search` 回答「有没有动态」**——它们永远返回静态图，雷鸟 iO+ 就是这样漏掉了发布会直播与 B 站回顾剪辑。官网是 SPA 时先跑 `official-media-probe.mjs --url <页面> --official`（会自动跟 HTML 声明的 script/modulepreload bundle），静态 HTML 0 候选不得写成 `blocked`。规则与文件格式见 `docs/media-asset-management.md` §2「官方渠道扫描优先」。

8d-3. **Motion-first 绑定（2026-12-18 起硬门禁）** — `assets/` 里有可用动态视频时，先把它们绑进非 CTA 场次；静态图只承担视频不承载的证据（图表 / 数据图 / 截图细节 / 界面细节），并在该 scene 写 `stillInsteadOfVideoReason: "<静图独有的信息>"`。`checkVideoFit` 对比库存视频与 scene 绑定：仍有未绑定视频且存在没写理由的非 CTA 静图场次时，preflight 与 render-only 直接 FAIL。理由必须说明静图独有的信息（例如图表数值、文档原文）；「静图里也有控制条或水印」不构成理由，同一画面已有动态视频时静图没有信息增量。排序 advisory `checkAssetOrderPriority` 只看第一段视频是否够早，不检查后续静图；这道门检查整包。**写完 scene-data 就运行 `node scripts/short-video/lib/video-fit.mjs --content <slug> --check` 自检**——输出 `boundMotionClipCount` / `unusedMotionClips` / `motionBindingGate`，exit 0 才算绑定达标，把修正放在 Stage 2 而不是等 preflight 拦下。`meta.createdAt < 2026-12-18` 的旧包不追溯。案例：HappyOyster 1.5 的 scene 2 用了带 WASD 控制条的猫截图，而 `assets/jaguar.mp4` 是同样带控制条的动态片段，因 scene 1 已是视频而绕过了排序 advisory。

9. **检查 TikTok Creative Center trending 标签（必须执行）** — 通过 web-access skill 打开 `https://ads.tiktok.com/creative/creativeCenter/trends/hashtag?period=7&region=US`，检查所有类别的 trending 标签。如果发现与视频内容高度相关的 trending 标签，记录到 scene-data 的 `metadata.trendingHashtags` 字段中。`generate-caption.mjs` 会自动将这些标签纳入候选。如果没有相关的 trending 标签（当前常态），在 scene-data 的 metadata 中注明 `trendingChecked: true` 即可。此步骤为**必须执行**（不是可选）。详见 `docs/tiktok/tiktok-best-practices.md` → Hashtag 策略章节。也可用 `node scripts/short-video/snapshot-trending.mjs --keywords "keyword1,keyword2"` 自动执行。

   9a. **写 Tag 前跑流量门禁（必须执行，不可静默跳过）** — 顺序固定为「snapshot 检查 → 门禁 → 写标签」，不是并列关系：完成上面的 Creative Center 检查（手动打开页面，或 `snapshot-trending.mjs` 出快照）之后，在把标签定稿写进 `meta.mjs.hashtags`、或交给 `deriveHashtags()` 自动推导之前，必须先跑门禁：

   ```bash
   node scripts/short-video/tag-preflight.mjs --content <slug>
   ```

   发布前强校验加 `--strict`（阻断项按严格口径判 FAIL）：

   ```bash
   node scripts/short-video/tag-preflight.mjs --content <slug> --strict
   ```

   **完成标准**：命令行输出 `PASS` 或 `PASS(warn)` 才算本步完成；退出码语义、逐项检查与降级口径见 `docs/tiktok/tiktok-best-practices.md` → Hashtag 策略章节「写 Tag 前门禁」。每条 WARN 都必须在本轮记录处理结论，三选一：① 刷新标签池；② 补调研（`node scripts/short-video/research-hashtags.mjs --live` 属付费渠道，需用户批准）；③ 接受 entity/brand 标签无聚合数据（grade C 仅存在性验证，允许保留）。门禁未跑、或 WARN 没有结论记录，视同本步未完成——这不是可选步骤，静默跳过 = 未完成。

### 素材 → 视频的节奏适配

| 素材          | 视频                    |
| ------------- | ----------------------- |
| 6-10 个信息点 | 10-12 个场景            |
| 详细论述      | 精简为 1-2 句 voiceover |
| 数据表格      | 数据可视化场景          |
| 引用语句      | 大字引用场景            |
| Widget        | 不出现（视频无法交互）  |

### 旁白语速预算（写稿规范，#235）

> 依据：`docs/research/voiceover-pacing-research.md`（14 源 + STFT 频谱实测）。**写稿优先于拉伸**——语速偏慢先删词提密度（删词不拉音节，行业共识级），TTS 提速只做补差且 ≤1.2×。

**写稿目标**（Step 6 设计 voiceover 时自检）：

| 语言 | 目标语速                                          | 写稿规则                                                                                                                                          |
| ---- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| EN   | ~2.7-2.8 词/秒净内容（对齐 165 wpm 目标带，见下） | filler/hedging 禁用清单：just / really / basically / actually / so 开场 / throat-clearers（"So, look…"） / 软限定词（somewhat / kind of）——逐句删 |
| ZH   | 维持现状（实测 236-288 字/分已是快节奏档）        | 不追求提速；删除口头禅与重复铺垫                                                                                                                  |

**hook 前 3 秒密度**：核心价值必须在 hook 前 3 秒点出（Meta 研究：前 3 秒传达核心价值 → 完播 +47%）。hook 不堆铺垫句。能量曲线方向（#252 调研）：hook 应是全片能量峰值、语速不慢于正文，中段衰减是流失点，cta 结尾加速属正常模式。**3s 是价值交付点，不是 hook 段长度**——hook 段本身的目标时长是 4.5–5s（口径见下节）。

**默认短版（2026-12-03 用户裁决，覆盖 #263 的「不设档位」）**：新包默认按 **30–40 秒**做。全片时长仍由每个场景的 TTS 实测音频累加（`lib/timeline.mjs`），但**默认目标是短版**：写作门 `checkVoiceoverWordCount` 全片 VO 合计 **>100 词默认 FAIL**（100 = 40s × 2.5 wps），场次默认 **3–6 场**。`meta.scenePlan` 声明超出默认的 `maxDurationSec` / `maxVoiceoverWords` 时，**必须再写一句 `scenePlan.reason`**（这条故事为什么需要 >40s），否则 `checkScenePlanJustification` 直接 FAIL，`--long-form` 降级为 WARN——长版不是禁止，而是必须显式选择并留下理由。

**单点快讯短档（2026-12-18 用户裁决，#1879；2026-12-26 词数上限 70→54）**：一句话讲得清的单点快讯（一个结果 + 一个证据 + 一个 takeaway）允许 **20–28 秒**：声明 `scenePlan: { minScenes: 3, maxScenes: 4, maxVoiceoverWords: 54, maxDurationSec: 28 }`，3–4 场、50–54 词（依据：`docs/research/short-form-video-length-tiers-2026-12.md`；实测口播约 2.1 词/秒 + 气口与片尾 ≈2s，28s 装得下约 54 词，65 词实测撑到 33.3s）。`createdAt` 为 2026-12-23…25 的包沿用 70 词上限，不追溯。没有时长下限（`verify-video --tiktok` 只查上限：平台 70s + 已声明的 `scenePlan.maxDurationSec` 实测门禁，见下）——短档存在的意义是别把单点新闻撑到 40s，而不是把长故事硬压短；需要第二组数字、对比或时间线时留在默认 30–40s。

平台上限不变：`verify-video --tiktok` ≤70s PASS / 70–600s WARN 建议拆集 / >600s FAIL（TikTok 10 分钟上传限）。超过 40s 且没有声明 `scenePlan` 的成片，会在 Duration 里多一条 WARN。2026-12-03 之前创建的包沿用 175 词 / 3–10 场旧口径，不被追溯。

**实测时长硬门禁（2026-12-26）**：声明了 `scenePlan.maxDurationSec` 的包（`createdAt ≥ 2026-12-26`）在 `verify-video --tiktok` 里会把成片**实测时长**与它比较，超过即 FAIL `Declared scenePlan ceiling (≤Ns)`（实现：`lib/duration-ceiling.mjs`，修复建议是删场/收紧文案，或带 reason 重新声明上限）。此前 `--pre` 只看声明数字与词数、从不看实测：mureka-v9-6（65 词、声明 ≤28s）实测 33.3s 仍 PASS。更早的包不追溯。缺 `createdAt` 的未标注包按在范围内处理（fail-closed，与 caption 可读性同惯例）；对照地，`checkLengthDecision`（`lib/scene-rules.mjs`）对无 `createdAt` 的包整段跳过（沿用 70 词旧上限），所以未标注的单点包能过 `--pre` 的词数门禁、却在成片后被实测门禁 FAIL。

| 版本             | 体量   | 场次 | VO         | 声明                                                                                       |
| ---------------- | ------ | ---- | ---------- | ------------------------------------------------------------------------------------------ |
| 单点快讯短档     | 20–28s | 3–4  | 50–54 词   | `{ minScenes: 3, maxScenes: 4, maxVoiceoverWords: 54, maxDurationSec: 28 }`（无需 reason） |
| 默认短版（新包） | 30–40s | 3–6  | 80–100 词  | 不声明，或 scenePlan ≤40s / ≤100 词                                                        |
| 长版（必须说明） | 45–70s | 5–8  | 100–175 词 | `{ maxDurationSec: 60, maxVoiceoverWords: 140, reason: "…" }`                              |
| 超 70s           | 拆集   | —    | —          | `pt1`/`pt2`，或显式 `--long-form`                                                          |

**按内容声明的 `scenePlan`（2026-11-22，2026-12-03 改默认）**：默认门是 **3–6 场 / 100 词 / 40s**，不是每个题材的配额。内容包可以在 `meta.mjs` 声明 `scenePlan`，覆盖当前包自己的结构门：`{ minScenes, maxScenes, maxVoiceoverWords, maxDurationSec, reason }`。`scenePlan` 是**闸门范围，不是配额**：不要写 `minScenes === maxScenes` 把场次锁死（`checkScenePlanJustification` 会 WARN）——2026-12 的 12 个包全部写死 6 场，把每条都顶到了 40–49s；场次由故事脊线在范围内决定。

| 题材形态                 | scenePlan                                                                                                |
| ------------------------ | -------------------------------------------------------------------------------------------------------- |
| 单点快讯（一句话讲得清） | `{ minScenes: 3, maxScenes: 4, maxVoiceoverWords: 54, maxDurationSec: 28 }` → 20–28s、3–4 场               |
| 默认短版                 | 不声明 → 3–6 场 / 100 词 / 40s                                                                           |
| 确需长版（必须 reason）  | `{ minScenes: 5, maxScenes: 8, maxVoiceoverWords: 140, maxDurationSec: 60, reason: "…" }`，超 70s 走拆集 |

`checkSceneCount` / `checkVoiceoverWordCount` / `checkScenePlanJustification` / `verify-video --tiktok` 都先读 `meta.scenePlan`，没有再回落全局（新包 100 词 / 3–6 场；2026-12-03 前的包 175 词 / 3–10 场）。场景数仍由故事脊线决定，不按场数凑数。4 场短档需声明 `arcRole`（`auditNarrativeArc` 仅对 ≥4 场生效，peak 中位要落 35–65%）；3 场不受该审计约束。

**内容形态时长判断（2026-12-22 用户裁决，适用于 2026-12-23 起新建的包）**：不要再因为默认档是 30–40s 就习惯性写 5 场 / 100 词 / 40s；建包时先按内容形态选档，并在 `meta.mjs` 写明 `lengthDecision: { tier, reason }`：

| 内容形态判断 | tier | 体量 | `scenePlan` |
| --- | --- | --- | --- |
| **单点快讯**：一个结果 + 一个证据 + 一个 takeaway；用一句话能说清且不丢关键事实；画面通常是一段官方 demo 或一张核心图表 | `single-point` | 20–28s，3–4 场，50–54 词 | `{ minScenes: 3, maxScenes: 4, maxVoiceoverWords: 54, maxDurationSec: 28 }` |
| **默认短版**：有两个或以上独立信息节点（发布 + 多组基准/多项能力/价格；时间线；对比） | `standard` | 30–40s，3–6 场，≤100 词 | 不声明，或 `{ maxDurationSec: 40, maxVoiceoverWords: 100, maxScenes: 6 }` |
| **长版**：确需 45–70s，必须说明理由 | `long` | 45–70s | `{ maxDurationSec: 60, maxVoiceoverWords: 140, reason: "…" }` |

- **先假设单点，讲不下再升级**：如果一条新闻的主体就是「某模型/产品发布 + 一个核心数字/演示」，按 `single-point` 写 50–54 词、3–4 场；只有证据本身需要第二组数字、第二机制或时间线时才升 `standard`。`reason` 用一句话写清内容形态（例如「One benchmark result + one demo + one takeaway fit in a 50–54 word brief」/「Launch plus three benchmarks and a pricing beat are separate beats」）。
- **preflight 硬门禁**：`verify-video --pre` 的 `Length tier decision` 检查对 `createdAt ≥ 2026-12-23` 的包要求 `meta.lengthDecision` 存在、`tier` 合法、`reason` 非空，且与 `scenePlan` 一致：`single-point` 必须声明 3–4 场 / ≤54 词 / ≤28s 的短档（`createdAt` 为 2026-12-23…25 的包仍按 ≤70 词），否则 FAIL；`standard` 的 `scenePlan` 不得超过 40s/100 词/6 场；`single-point` 写成 40s 默认档会被要求二选一（改成短档，或按多节点内容改判 `standard`）。2026-12-22 及以前的包不追溯、不要求补字段。

**词密度预算（Stage 3 拦截，#252）**：行业高 WPM 靠写稿密度而非 TTS 拉速（1.2× 上限），在写稿阶段拦截比生成后重抽省远程 GPU 耗时。EN 场景自检公式：`词数 / 预估秒数`（预估秒数按该场景画面时长）。**基线预估 > 2.9 词/秒（≈175 WPM）→ 拦截并删减冗余词后再过 MRL-2**；**目标仍为 2.4-2.5 词/秒（#786 不改）**。**速度带 ≠ 密度预算**：2.9 词/秒是「写稿上限」（超过即要求删词），165 WPM 是「成片声学目标」（由停顿裁剪 + 倍率补差实现）；写稿目标**不随**声学目标一起上移——把两者同时推高会双重挤压理解资源（Rodero 2016：速度越高、可承载的信息密度必须越低），且本票没有「快则减速」支路，写密了只能越界（详见 `docs/research/speech-density-pacing-2026-10.md` 与 #786 的实测：现有文案密度下三包已落在 172-175 WPM）。理由：场景基线密度差异大（实测 127-214 WPM）时，任何静态倍率都必然把高基线场景推出上限——预算在源头抹平基线差异，残余交给 TTS 闭环。

**TTS 补差机制（#252 反馈闭环 + #786 停顿杠杆，代码层已落地，写稿无需配置）**：#235 静态分流（EN hook 1.0 / EN 其余 1.2）已**取消**——它使 narrative 实测快于 hook（ant-lingbot-world-13b：hook 157 vs 228/257 WPM，#246 能量倒挂）。现行机制分两步，顺序不可颠倒：

1. **停顿裁剪（无损，第一顺位）**：生产引擎（`cosyvoice3-kaggle-cuda`）在合成后测量每个 take 的静音区间，把**内部停顿裁到 250ms 下限**；**首尾静音原样保留**（承载场景过渡）。实现是 `lib/tts/silence-trim.mjs` 的「测量 → 合并 → 计划 → `aselect` 区间掩码」，不是 ffmpeg `silenceremove`——后者连尾部静音一起吃掉，也无法表达「只裁内部」。三个实现要点（都是真数据逼出来的，改动前先读 `speech-density-pacing-2026-10.md` §6.1）：① 测量校准 `noise=-35dB:d=0.10` 并合并间隔 ≤100ms 的相邻静音（`d=0.15` 会把停顿尾部 105ms 的渐入斜坡藏起来，计划变 225ms 实测 328ms）；② `aselect` 前必须 `asetnsamples=n=256`（WAV 解码帧是 4096 样本 = 93ms，不降粒度就切不准）；③ 裁完**回测**，`verifySilenceFloor()` 发现仍超限就按实测重切一次（最多 2 轮，日志 `✂️ Trim repaired`）。
2. **倍率补差（有上限，第二顺位）**：所有 EN 场景基线 1.0 生成 → Quality Gate 按**裁完停顿后的时长**实测 WPM → `planPacingResponses`：实测 **<150** → 该场景独立补差（`ttsSpeed` = **165/实测**，clamp ≤1.2，cache key 兼容）；实测 >225 → 换 seed 重抽一次（take 漂移 ±10-20%，#234），仍超标 → **`TTS_PACING_HARD_BLOCK` 硬阻断**；带内 keep。ZH 恒 1.0（**严禁全局统一提速**，300 字/分播音上限）；clamp ≤1.2（1.5× native 频谱通量 −36%，瞬态抹平）；逃生门 `TTS_SPEED` env 与 `TTS_SKIP_QUALITY_GATE=1`。hook 与正文的相对关系由实测涌现，**hook floor 1.1（#244）对缓存命中的成品同样生效**（#786：approved 音轨按其记录时长本地复算 WPM 后进同一把尺子，不再只判本次新生成的 take）。验收以真包逐场景实测 WPM 为准（依据：`docs/research/hook-vs-narrative-pacing-2026-09.md`、`docs/research/speech-density-pacing-2026-10.md`）。

**缓存失效语义（#786）**：停顿策略改变音频字节，因此 trim 策略（`v1` + 下限毫秒数）进 cache key；旧 approved 音轨的 key 不再匹配 → 降级为 pending → **一次性重生成**（三包约 30 场景量级）。不要用 `SCENE_META_VERSION` 代替：那只会把旧字节降级成 candidate 本地复验后再批准，等于继续用未裁剪的音频。

**Hook take audition（#1654，默认关闭）**：`HOOK_AUDITION=1` 时，**pending** 的 hook 场景会在同一次 TTS batch 里被替换成 `HOOK_AUDITION_TAKES`（默认 4，clamp 2–8）条 clone；测量（LRA / crest / duration fit）后只把 winner 写回 `scene-<id>`（保留引擎扩展名）并送进原 Quality Gate，输家移入 `audio/_hook_audition/` 留证，不写任何 cache sidecar。已 approved / candidate 的 hook 不重跑；flag 未设置时 batch 与旧路径逐字节相同。**默认保持关闭**：2026-12-01 的三条 take 盲听只验证了排序方向（C 胜出），n=1 且 scorer 看不到词级重音，不构成「通过真人偏好校准」；默认是否打开是单独产品决定（见 `docs/research/take-audition-2026-12.md` §10）。

**Gate 失败语义分流（#271，出片安全门）**：Quality Gate 的失败按家族分流——`quality-gate.mjs` 在每条 evaluation 上标注 `failureClass`，registry 据此路由：

- **pacing 类**（音素正确、仅实测 WPM **偏低**）：**同样进补差环**。原实现只规划 gate-PASS 的场景，慢 take 因此落在「自愈环」与「补差环」的缝隙里直接出片。补差后复检：通过 → 采用；仍低于下限 → **`TTS_PACING_FLOOR_BLOCK` 硬阻断**（**仅自动环**受 1.2× 频谱通量上限约束，故自动补差救不回）。pacing 类不占用重抽预算（同文本同速度重抽抬不动 WPM）。偏高一侧不在此列——Quality Gate 只把偏慢计入 issue、偏快仅作 warning，故 >225 恒为 gate-PASS，由上一段的 #252 reroll → `TTS_PACING_HARD_BLOCK` 覆盖。
- **补差轮没产出 take ≠ 无需补差（#925）**：补差/重抽整轮抛错（kernel 超时、排队掉线、模型加载失败）或只返回部分场景时，**未拿到新音频的计划场景一律 fail-closed**——源 take 已过门的补偿 → `TTS_PACING_COMPENSATION_BLOCK`（此前删掉 `ttsSpeed` 后静默发 1.0x hook：unitree-h2x-guardian 2026-10-24，日志无任何指向）；源 take 被 gate 拒过的 → 仍是 `TTS_PACING_FLOOR_BLOCK`（F5 可修）；重抽缺音频 → `TTS_PACING_HARD_BLOCK`。未变的 take 仍留在缓存里 approved，重跑只为缺失场景付费。**stranded 告警统一**：最终以低于计划速度出片的 take（`<150 WPM` 与 `#244` `<1.1x` hook 共用一个判据）在**常态路径与 F5 兜底路径**都会打印 warning，不再只在兜底路径静默。
- **硬阻断不等于锁死语速——成品语速的调节杠杆**：单场景 `scene.ttsSpeed`（native，clamp ≤1.2×）；全局 `TTS_SPEED`（native 基线，clamp ≤1.2×）；全局 **`TTS_ATEMPO`**（ffmpeg atempo，音高不变，**不受 1.2× 限制**，见 `video-production-runbook.md`）；逐场景 prosody（`TTS_PROSODY=1`，pitch/tempo/volume）。系统性上探已由 **#279** 裁决（2026-10-19：目标带 165 + 停顿 250ms 下限，实施见 **#786**），hook 文案层由 **#278** 负责。
- **acoustic 类**（截断 / 漏词 / 相似度低 / 无音频）：**禁止进补差环**（再提速只会把糊音推得更糊），走 self-heal 重抽（默认 ≤2 次）；超限 → **`TTS_ACOUSTIC_HARD_BLOCK` 硬阻断**。
- 两类硬阻断均**不受 strict/non-strict 影响**——非 strict 的 warn-and-continue 不再软化任何一类 gate 分类失败（只剩 gate 未分类的失败仍走旧语义）。唯一能绕过硬阻断的开关是 `TTS_SKIP_QUALITY_GATE=1`；`TTS_SPEED` 只改基线速度，不构成绕过。CosyVoice3-MLX 的 F5 本地兜底同样不是绕过：F5 take 会**重新跑 Quality Gate + 225 WPM 上限**，采用后**补差阶梯对合并后的 take 集重跑**（#820；F5 take 自身不消费 `scene.ttsSpeed`，补不动时会点名 warning）——见 `docs/video-production-runbook.md` → #704 段。

**TTS instruct（音色/口音）**：scene 的 emotion instruct 取自 `visualType`/`refStyle`，**写稿侧只需选标准风格**——不要写 `scene.instruct` 覆盖、不要写 instruct 文本。风格清单与四维标准（Persona + Accent + Emotion + Pacing）的唯一来源是 `scripts/short-video/lib/tts/instruct.mjs` 的 `INSTRUCT_STANDARD`；风格缺失时 pre-render gate 直接 FAIL，并指明该加哪个条目。机制选型与三层门控的理由见 `docs/archive/handoffs/tts-indian-accent-handoff.md` → 「单一来源与防回归门控（#270）」。

### Hook 文案句式（写稿规范，#278）

与上一节语速预算在**同一次写稿自检**中完成：**句式定听感节奏，密度定信息量**——密度合格而句式平淡的 hook 仍要改写。证据（#244 三轮 A/B 实听裁决，2026-09-13）：302（原文案 @1.1×）「只是快了」，303（punchy 文案 @1.1×）「情感充沛很多」——**提速救不了平淡文案**；hook 的「慢」感来自长陈述句平铺而非语速低——104 原文案纯语音段 ≈159 词/分、punchy ≈162 词/分几乎同速，听着却一个慢一个快——**WPM ≠ 听感速度**，句式改写优先于拉速。

**硬性要求**（triage 2026-09-14 裁决）：

1. **核心数据/结论带具象化对比**——"10x smaller"、"比主流模型便宜 90%"这类可验证锚点，取代"大幅提升""显著领先"式模糊表述。
2. **第一句 1.5s 内建立核心冲突**（单句 punchline）——与上一节「hook 前 3 秒点出核心价值」是同一条 hook 时间线的前后两拍：1.5s 立冲突，3s 交价值。平静陈述句开场不满足本条（#244 评审意见）。
3. **首句命中头族**（#1231，竞品 35 条语料 §10.2）：`规模 / 最高级锚点`、`数量锚点`、`just + 事件` 三族各命中 9–11/35，是头部句式；首句至少命中其中一族。**提问式降级**（4/35）——保留在备选库，且只有同句自带数字/规模锚点时才算成立（405 形状），不作默认开场。**强度词只作点缀**（4/35）——insane / massive 一类必须有具体事实兜底（数字、规模/最高级、just + 事件，或点名的对照如 "beats GPT-5"），否则删掉。
4. **hook 段目标 4.5–5s**（可接受 4.1–6.6s）——口径与写稿预估见本节末「hook 时长口径」。

**建议要求**：视角具象化——用场景化切入代替抽象陈述。

**punchy 句式元素**（按题材取用）：短句三连、感叹号、数字前置、疑问句/感叹句开场，以及标点停顿制造的重音断句。**破折号不进 scene VO/texts**——`checkNoEmDashes` 对 em/en/double dash 是 MRL-2 fail 级机检，断句与重音意图用句号、换行或短句切分表达（#278 元素列原含「破折号引导重音/断句」；机检门优先故按此降级，偏差记录见 #278 交付评论）。四种公式级模式（Shocking Number / Contradiction / Curiosity Gap / Question）与轮换规则见 `docs/video-script-writing-guide.md` → Step 5，此处不重复。

**首句句子族优先级**（#1231，`docs/research/competitor-video-benchmarks-research.md` §10.2，n=35；一条可命中多族）：

| 优先级         | 句子族            | 命中  | 形态                                                                         |
| -------------- | ----------------- | ----- | ---------------------------------------------------------------------------- |
| 头族           | 规模 / 最高级锚点 | 11/35 | "the biggest … in human history"、"the most insane …"、"strongest year ever" |
| 头族           | 数量锚点          | 11/35 | "one / five / N / 100%"、"nine of eleven"、具体金额或参数量                  |
| 头族           | `just` + 事件     | 9/35  | "[主体] just dropped / banned / beat …"                                      |
| 备选（可叠加） | 第二人称 / 祈使   | 10/35 | "Here's how you…"                                                            |
| 备选（可叠加） | 反共识 / 否定     | 6/35  | "and nobody's talking about it"                                              |
| 降级           | 提问式            | 4/35  | 仅在同句带数字/规模锚点时保留（405 形状）                                    |
| 点缀           | 强度词            | 4/35  | insane / massive 一类，必须有具体事实兜底                                    |

**hook 时长口径**（#1231，§10.2）：

- 目标 **4.5–5.0s**（竞品中位 5.0s），可接受带 **4.1–6.6s**（strict n=24 的 p25–p75）。旧口径「前 3 秒 / 0–3s」是价值交付点，不是 hook 段长度。
- 口径以 `audio/scene-durations.json` 的 hook scene **VO 秒数**为准；成片 clip = VO + 0.5s 录制缓冲（`lib/timeline.mjs`），buffer 不算进 4.5–5s。
- 写稿预估（TTS 前）：按 2.5 词/秒（#252 预算口径）→ 目标 **约 12 词**（12 词 = 4.8s），可接受 **约 11–16 词**（11 词 = 4.4s，16 词 = 6.4s）。词带端点用 ceil/floor 取整，保证带内每个词数都落在对应秒带内；TTS 后按实测秒数复测。
- 词带与竞品不同不是矛盾：竞品 hook 文案中位 **14.5 词**（IQR 10–17.75，§10.2），除以 5.0s ≈ **2.9 词/秒**（由 §10.2 的两个中位数直接换算）；我方既有包实测密度 **2.5–2.8 词/秒**（`docs/research/speech-density-pacing-2026-10.md` §1），27 条 hook 的 `output/*/audio/scene-durations.json` 复算中位 **2.54 词/秒**（2026-11-11；产物在本地 gitignored `output/`），故按 2.5 词/秒预算出的目标是约 12 词。竞品口播本身比我方快；秒数是唯一判据，词带只用于 TTS 前的写稿预估。
- 机检只报编辑建议（`checkHookSentenceFamily` / `checkHookDuration`，见 🧭 Editorial Suggestions），不阻断渲染——句子张力不可机械判定，且长叙事账号的 hook 合法地跑到 7–8s（#752 的不新增机械阻断裁决不变）。
- **验证**：新视频首周 `avgWatchTimeSec` 从现行 7s 目标提高到 **15s+**；不看完播率（分母会被时长污染）。回收时对照 #259 的 0:01 流失基线；基线数据快照在本地 gitignored `output/analytics-conclusions.md`，可核对口径以 #259 / #1231 为准。

**题材分流**（triage 2026-09-14；题材定位与 #253 行业坐标系衔接）：

| 类型           | 重心           |
| -------------- | -------------- |
| 突发快讯型     | 速度与颠覆感   |
| 产业深度拆解型 | 反差与格局变化 |

**疑问句开场**：降级为备选（4/35），不设为默认；只有同句自带数字/规模锚点时保留（#244 R3 的 405 是这种形状，但整体仍不如 303 的 take）。

**存量口径**：只管增量内容包——历史已发布包不回改。

**边界与验收跟踪**：hook 合格与否的评审判据与正面范例库归 **#752**（评审端，见下节）；本节只管写稿端，MRL-2 的 W2（Hook 具体性，Agent 判断项）按本节判据执行。本规范的下游验证随下一真包发生——按新模板出稿并做 HITL 听感对比（303/405 基准），完播数据回收对照 #259 的 0:01 流失基线（#278 验收项 2/3）。

### Hook 合格判据（评审端，#752）

**这是评审门，不是 CI 门。** 四轴由 Agent 在 Step 0 报告与 MRL-2 自审时**逐轴自评**，任一轴 FAIL 即改写 hook 再往下走；`scene-rules.mjs` **不新增机械阻断**（理由与依据见本节末）。hook 的机检项只报编辑建议（`checkHookCompellingElement` / `checkNoWrittenOpener` / `checkHookSentenceFamily` / `checkHookDuration`，见 🧭 Editorial Suggestions），不进退出码；机械契约仍由 `checkHookContract` / `checkHookDiffersFromText` / `checkHookMediaContract` 把门（#763）。`checkHookCompellingElement` 与 `checkHookSentenceFamily` 自 #1289 起按 hook 场景声明的 `hookFamily` 判形态是否被执行（见下「六族声明」）。

| 轴                              | 检查项（逐项勾选）                                                                                                                                                                                                                                                                              | FAIL 签名                                                                                                                  |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| **1 首句冲突密度**              | hook 前 1.5s（首分句，读到第一个句读 `. ! ?` 或 `,` 为止）是否已落出**冲突/反差/冲击本身**（结果先行）？                                                                                                                                                                                        | 顺叙开场且对象是中性描述（模型名/参数/功能）——"X just released Y"；铺垫句开场（"According to…"、"In a move that…"）        |
| **2 可感知比较锚点**            | hook 里出现的每个**度量数字**（金额/参数量/跑分/人数/时长）是否在同句或紧邻分句给出参照系（`vs 对手` / `1/N 成本` / `从 X 到 Y` / 分母如 "nine of eleven" / 量级对照如 one GPU vs 1.3 billion people）？hook 无度量数字时本轴记 **N/A**，不因缺数字判 FAIL                                      | 裸报绝对量无对照（"raised $10B"、"10T tokens"）                                                                            |
| **3 三轨同频**                  | 3a 台词核心锚点词与 `texts.bigNumber` / `texts.subject` 是否指向**同一对象**（同一秒落点）？<br>3b hook media 是否满足 #299 契约（判定表与严重度见下节 `### Hook 媒体策展（#299）`；机检在 `lib/hook-media.mjs`），或显式 `media: null`？                                                       | 3a 口播讲 A、屏幕大字写 B；3b 违反 #299 契约（项与严重度按该表判，本表不重述）                                             |
| **4 首句句子族与时长**（#1231） | 4a 首句是否命中头族（规模/最高级、数量锚点、`just` + 事件），或提问式同句自带数字/规模锚点，或**声明了六族中的某一族且已按该族形态写出**（#1289，见下）？4b 强度词是否有具体事实兜底？4c hook VO 是否在 **4.5–5.0s** 目标带——TTS 前按约 12 词预估，TTS 后按 `audio/scene-durations.json` 实测？ | 4a 首句无任何头族且未声明族，或提问式无锚点，或声明了族却没执行；4b 强度词单独撑句；4c 实测/预估超出 **4.1–6.6s** 可接受带 |

**建议级（不计 FAIL）**：首拍可被陌生观众识别的新实体（公司/模型/产品/事件）≤2 个。triage 原把它列为轴 3 的硬项，本轮按 HITL「不新增机械阻断」降为建议级——一句话塞进 3 家公司是密度问题，owner 归 #235/#252。

**首分句不设词数阈值，hook 总长走时长口径**：已验证的正面样本首分句 5–13 词，任何固定词数阈值都会把 405 与外部样本判死。hook **总**长不由词数审美决定，而由 4.5–5s 目标换算（约 12 词，可接受约 11–16 词，见上节）。303/405 是**句式张力**的参照，不是时长模板——303 的 18 词按 2.5 词/秒 ≈ 7.2s、405 的 21 词 ≈ 8.4s，都落在可接受带外；沿用它们的形状时按目标词带重写。

**与既有句式库的关系**：与 P1–P6（`docs/research/tiktok-hook-patterns-best-practices.md`）不冲突。`[Company] just [verb]…` 这个**形状**本身不判 FAIL——FAIL 的是首分句落在中性对象上。P1a 的既有范例 "SenseTime just posted its strongest year ever." 首分句落的是最高级结果，过轴 1；P1 模板里的 `[specific number]` 若为裸数，另须过轴 2 锚点。

**六族声明（`hookFamily`，#1289）**：hook 场景可声明 `hookFamily`，取值 `result-first` / `contrarian-claim` / `curiosity-gap` / `pattern-interrupt` / `authority-breakdown` / `list-promise`（与 P1–P6 一一对应，定义在 `lib/tiktok-rules.mjs` 的 `HOOK_FAMILY_TESTS`）。

声明后 `checkHookCompellingElement` 判的是**这一族的形态有没有被执行**，不再是「有没有数字」。原因可核对：旧规接受「任意数字或 13 个强词」，35 个内容包里 26 个因此写成数字型；`NUMBER_PATTERN` 还让 `V4.1` 靠那个 `4` 过关——型号铭牌不是结果量，它是轴 1 禁止的中性对象开场。把 P1–P6 喂进旧机检，非数字型 **6/6 FAIL**。

- **判据是结构标记，不是词表**：对照连词（but / while / despite / proves）、开环句（here is / nobody / what happened）、祈使与第二人称、第一人称证据（I read / we went through）、可数复数、真实数量或规模最高级。换成另一份领域词表只是把 13 词白名单搬个家。
- **声明了却没执行 = FAIL**。修法是改写成本族形态，或**把声明改成你实际写的族**；补一个关键词不算修好。
- **未声明时**退化为「六族任一命中即可」，既有包不会被判红。裸铭牌 hook（"V4.1 is now available"）会 FAIL——这是 #1289 有意的收紧。
- `checkHookSentenceFamily`（轴 4a 的机检面）对已声明且已执行的族改判 pass，不再用首句族分布给非数字 hook 记劣。**这一项才是收敛的真正来源**：它不进退出码，但出现在记分牌上，写的人会照着它优化。

**轮换仍是写稿侧约定，不做机检**：相邻两条不同族（number-led / claim-led 交替只是其中一种落法），每包在 `scene-data.mjs` 头部注释写清族与理由。在拿到对照组数据前把轮换做成门禁，等于用一个未验证的假设约束写法（同 #763 的结论）。

**W2 的机械面**：W2（Hook 具体性）仍是 Agent 判断项——triage 提议把 `checkHookSpecificity` 收缩为「只保留最底线机械检查」，但该函数在代码中**不存在**（`scripts/` 与 `src/` 零命中），故 W2 无机械项可收缩，本表即其唯一判据。

**与 Step 0 的关系**：Step 0 报告给出的 hook 一句必须附本表四轴的逐轴自评（PASS / FAIL / N/A + 一句理由）；「陌生观众能否独立听懂」仍由 Step 0 的独立可理解论证项判定，不在本表重复。

**为什么不做成硬门禁**：句式张力与锚点质量不可机械判定——本仓库的门禁假阳性教训（#548/#689 家族）与判据依据（#244 HITL 实听、#300 §10.2/§10.3）不在本文重述。正反范例与逐条拆解见 `docs/video-script-writing-guide.md` → Step 5 校准表。

### Hook 媒体策展（#299）

Hook 是开头的 4.5–5 秒（目标带，见上节「hook 时长口径」），媒体**逐包人工策展**，不走通用搜源（`asset-sourcer` 结构上跳过 hook）。HITL 阶段必须三选一：

| Hook 状态  | 写法                                                                                                | 预检（`--pre`）                                                                                                                                                                                                                                                    | 最终 media gate（sourcing/生成后）                                                                                                                                                                                                                                                            |
| ---------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 已策展     | `scene.layout = "media-led"`；`scene.media = { type, path, source, fit: "contain" }`                | 通过；`fit` 为 `fill`/`none`/拼错 FAIL；`cover` 自 2026-12-01（#1661）起 FAIL——图片/视频都必须 `layout:"media-led"` + `fit:"contain"`，hero-center / `mode:"card"` / `mode:"fullscreen"` 同样 FAIL；`overlay` 已从渲染路径删除，旧包里的值被忽略；缺 `source` WARN | 文件存在且字节可用（#759：0 字节/截断/占位尺寸/声明类型与真实字节类别不符（图↔视频）即 FAIL），并过同一 fit/source 契约；声明为证据（`media.evidence: true`）时缺 `media.provenance` 亦 FAIL，且 provenance 需通过 `clip × scale` 像素对账（`composed: true` 的历史预合成图除外，记 warning） |
| 故意纯文字 | `media: null`                                                                                       | WARN（显式豁免，不阻断）                                                                                                                                                                                                                                           | 通过 + `explicit-null-on-hook` 警告                                                                                                                                                                                                                                                           |
| 生成兜底   | 不写 `media`，`mediaStrategy` 为 `b-roll` / `asset-then-broll` / `ai-image` / `asset-then-ai-image` | WARN（不阻断生成）                                                                                                                                                                                                                                                 | 文件未落地即 FAIL                                                                                                                                                                                                                                                                             |

其余情况（`mediaStrategy` 为 `asset` 或缺省、且没有 `media`）预检直接 FAIL：必须从策展库绑定 `scene.media`，或显式写 `media: null`。HITL 报告需列出 hook 媒体的来源与绑定路径。挑图标准与素材库现状见 `docs/video-script-writing-guide.md` → Hook 媒体策展；路径规则见 `docs/media-asset-management.md` → Hook 封面绑定。

已有包迁移口径：hook 没有媒体**且没有生成策略**的包，下一次预检会 FAIL；带生成策略的包预检只 WARN，由最终 media gate 判定落地文件是否可用。hook 若写了已废弃的 `mediaOptOut: true` 且没有媒体，预检直接 FAIL——改用 `media: null` 显式豁免。`info.chart: "candle"` 的原生 K 线 hook 必须 `layout: "media-led"`，且不得再绑 `mode: "fullscreen"` 的素材——K 线只在 media-led 带里绘制，fullscreen 会先被渲染器派发，把图压在烧录字幕下（#1661）。

### 开场视觉优先级（#1542，editorial）

包内只要绑定了 motion clip，第一段必须出现在 scene 1–2，且不得排在静图之后（#1621）。hook 直接使用该 clip 的整段或 0.5–1.5s teaser；完整 demo 只在时长装不下时才留到后段。若第一段视频只能放在 scene 3+，写 `meta.hookVisualPriorityReason` 或 `meta.assetOrderReason`（剧透 / 事实不匹配 / 版权或原声限制）。`videoFit = 3` 且包内没有视频素材时，静图 hook 合法。

判定由 `scene-rules.mjs` 的 `checkHookVisualPriority` 执行：只进 `🧭 Editorial Suggestions`，不进退出码。适用增量包，不回溯已发布成片。

**动感优先于「有视频」（2026-12-04 用户裁决）**：包内有多个视频候选时，hook 先选 **`motionScore` 最高**的一段，或它的 1–2s 高动感切片，而不是只选「第一段能用的官方视频」。`motionScore` 用同一尺度估计前 1.5–2s 的帧间变化 + 剪辑密度（0–100），记录在 `meta.hookMotionScore` / `meta.maxMotionScore`；hook 分数明显低于最高候选时，必须换 hook，或在 `meta.assetOrderReason` 写明不能用（spoiler / 事实错位 / 版权 / 原声限制）。M4 这类「官方电影感但慢热」的素材，不能因为它是官方片就直接占 hook。

机检（#1744）：`lib/motion-score.mjs` 以 8fps / 64×36 灰度帧差 + 硬切密度给每条 bound clip 打 0–100 分；`checkHookMotionEnergy` 在 preflight 比较 hook 与最强 clip，低于 80% 且没有 `meta.assetOrderReason` / `meta.hookVisualPriorityReason` 时进 `🧭 Editorial Suggestions`（advisory，不改退出码）；`videoFit = 5` 的 hook 行同判，降为 WARN。作者可用 `node scripts/short-video/motion-score.mjs --content <slug>` 查看每条 clip 的分数与建议的 `meta.hookMotionScore` / `meta.maxMotionScore`（`--json` 供脚本消费，`--check` 在有违规时退出 1）。

### 素材排序：video 先于 image（#1621，editorial）

2026-11-29 用户裁决：**把尽量多的图片、视频素材往前移；视频素材应优先于图片素材；在内容通顺的情况下，视频素材要尽量往前移。** 这不是「最强 demo 放 payoff」的旧规则，而是素材排序规则：同一支片里，能用动态素材讲清楚的段落不要先用静态图垫；动态素材的首现位置应尽量靠前，静态图放在它之后的补充/解释段。

- 内容通顺优先，不为了前移而切断因果链。
- 同一 claim 同时有 video 和 image 证据时，video 先上，image 作补充。
- 全片第一个媒体场景优先用动态素材；若不能用，必须在 `meta.assetOrderReason` 写明原因（spoiler / 事实错位 / 版权 / 动态素材不覆盖该 claim）。
- 没有可用动态素材的纯数据/纯文字包不强制前移，也不需要写理由（`videoFit = 3` 且无视频素材时静图 hook 合法）。

判定由 `checkAssetOrderPriority` 执行：扫描每个非 CTA 场次的 `media.type` 与 `videoStartOffsetMs`，输出首个媒体场景类型、video 首现 scene 序号与 image-before-video 清单；存在可用视频却在更晚 scene 才首现时给 `move video earlier` 建议。只进 `🧭 Editorial Suggestions`，不进退出码；`meta.assetOrderReason` 或旧的 `meta.hookVisualPriorityReason` 任一可清除。适用增量包，不回溯已发布成片。未绑定动态素材而使用静图的整包硬门见 Stage 8d-3。

### Hook 承诺-画面对账（#1206）

`verify-video` 与帧分析只判**布局**（安全区、对比度、媒体是否存在），从不判「hook 说的和画面里的是不是一回事」。2026-10-25 的 unitree 剪辑就是反例：`IT LIFTS A CAR.` 压在夜景救援片段上，全部机检通过，缺陷只能靠人工读帧发现。本节补这一层。

```bash
node scripts/short-video/verify-hook-payoff.mjs --content <dir>                  # 像素判定
node scripts/short-video/verify-hook-payoff.mjs --content <dir> --semantic       # 加 VLM 语义复核（有缓存）
node scripts/short-video/verify-hook-payoff.mjs --content <dir> --semantic --strict  # 发布前硬判
```

`--semantic` 会起本地 Qwen3-VL（首次约 1–2 分钟，结果按视频指纹 + claim 缓存到 `output/<pack>/.vlm-cache`）。VLM 不可用、超时或没有给出判定时，报告会写 `semantic check unavailable` 而不是猜一个分数——像素判定仍然有效。

| 判据                           | 判定方式                                                                                                          | 什么算缺陷                                                                             |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| 抽样帧                         | ffmpeg 取 0.0 / 0.5 / 1.0 / 2.0s；`lib/hook-payoff.mjs` 按内容区 ink 覆盖率把帧分为 picture / card / flat / black | —                                                                                      |
| Hook opens on footage          | 首帧不是 picture 时看画面何时到位                                                                                 | 1.0s 后仍停在文字卡（用文案占住开头）。0.5s 的黑卡是渲染器 fade-in，好坏成片都有，不判 |
| Hook claim readable            | 取 scene 1 的 `hookText`/`revealText`，number-led 取 `bigNumber`/`numberLabel`，都没有则回落 voiceover            | 屏幕上和口播里都没有可对账的承诺                                                       |
| Hook picture matches the claim | `--semantic` 时把同一 claim 交给 VLM，取 pass / partial / absent 的**动作级**判定（不是 #294 的主体相关度）       | 画面里有内容，但不是承诺的那个动作/结果（10-25 缺陷的签名）                            |

**默认 WARN，`--strict` 才 FAIL / exit 1。** 显式 `media: null` 的纯文字 hook 是合法选择（#299 契约只 WARN），VLM 判定也只是模型判断；默认不阻断，避免用一个假阳性杀掉合法 hook。

**写稿端判据**：hook 的 payoff 必须在**前 1.5s 内可见**——不是「画面里有相关内容」，而是承诺的动作/结果本身。2026-11-09 的 5 条视频 cohort 里 `major drop` 全部落在 1–2s，与这条判据同向（数据与新字段口径见 `docs/analytics-workflow.md` → Hook 留存 cohort；样本 <10，只作假设）。

### AI Outline 话题描述规则（Step 5 细则，仅 opt-in 时适用）

> TikTok AI Outline 仅移动端可用。输出质量取决于输入具体度——含公司名+数字时大幅提升。实测（2026-08-27）：泛输入→clickbait；具体输入→Hook/Hashtags 均可用。

**AI Outline 输出用途**：消费映射表→Step 5 scene 设计；Hashtags→对比标签池；Hook→参考改写。TikTok 没有 title 字段，AI Outline 的 Title 不进入发布包。Script 内容不用。

要求（1-2 句≤30 词、含公司名+数字+事件）与降级路径见 Step 5。

### 🔄 MRL-2: 脚本自审

Agent 写完每集 `content/<dir>/scene-data.mjs` 后，运行 MRL-2 自审循环（每集单独检查），0 Blockers 后进入 Stage 4（自审本身不暂停；若落盘实质改写了 Step 0 已确认的台词，先过本节的改动回流守卫）。

**MRL-2 检查项**：由 `verify-video.mjs --pre`（`scene-rules.mjs` → `runAllSceneDataChecks`）机器执行，Agent 在 HITL 报告中引用其输出：FAIL/WARN 项带检查名与详情，通过项按类别计数（#763 折叠，单包输出从约 80 行降到约 20 行）。输出分三层：

| 层                   | 语义                                                | 输出位置                        |
| -------------------- | --------------------------------------------------- | ------------------------------- |
| 机检门（Blockers）   | 违反即渲染契约/产物/schema 破裂，必须修             | `❌ FAIL` / `⚠️ WARN` 行 + FIX  |
| 编辑建议（advisory） | 需要品味/上下文/世界知识，**不进退出码、不算 WARN** | `🧭 Editorial Suggestions` 区块 |
| Agent 判断项         | 机器无法判定，Agent 自评                            | HITL 报告                       |

机检门只保留机械不变量：结构、模板契约、媒体几何、字幕/成片、schema、预算与合规黑名单。**编辑建议**覆盖 hook 数字/强词锚点、开场视觉优先级（#1542）、数据点密度、循环闭合、开环/中断/闭环声明、行长度节奏、CTA 堆叠、单一目标、文本宽度预算、去 AI 词、口语化开场、dead closer、问候语、**USD-only 金额**、头像使用策略——这些项**不阻断**，Agent 仍须在 HITL 报告里逐条自评。完整清单与阈值见 `scene-rules.mjs` 的 `gateChecks` / `EDITORIAL_RUNNERS`；hook 四轴的判据见 Stage 3 → Hook 文案句式（#278，写稿端）与 Hook 合格判据（#752，评审端；轴 4 由 #1231 增补）。分类依据与逐项处置见 #763 交付评论。

**行业事实门（#1479 S2）**：`runIndustryFactChecks` 在 gate bucket 里，对提及账本职实体的句子判三类——总参/激活混用、端侧档对旗舰档、stale 事实现在时（无 `as of`），以及无法溯源的量表数字；FAIL 行给出检查名与 FIX。事实由 `industry-knowledge.json` live 读取，`content/<dir>/industry-context.json` 只提供实体列表，不作为事实源。

**缩写首现写全称（2026-12-18 用户裁决，2026-12-26 收紧）**：`checkAcronymFullName` 在 gate bucket 里，扫每包 voiceover 与 on-screen `texts` 里的全大写缩写（`U.S.` / `N.R.T.A.` 这类点号形式也算），要求全称展开按首字母匹配（跳过 of / and / the 等连接词）出现在该缩写**首现场或更早场次**，或命中白名单（`ACRONYM_EXEMPTIONS`：US / AI / CEO / IPO / GPU / 月份等）或 `meta.acronymExemptions`（品牌、型号、地名等不是缩写的全大写字）。`createdAt >= 2026-12-26` 的包不再用 `meta.keyEntities` 或 `title` / `storySpine` / `dataPoints` 的正常大小写词自动豁免，所有全大写专名必须显式进 `meta.acronymExemptions`；12/18–12/25 的包保留旧的宽松路径，避免已交付包重渲染被追溯失败。`texts` 靠本机拼写词典把全大写版式里的普通英文词剔掉（找不到词典时跳过 texts 扫描并发一行 WARN 说明，voiceover 照扫）。`createdAt >= 2026-12-18` 的新包漏全称 FAIL；旧包不追溯、不产生行（`meta.acronymFullNameGate: true` 可主动启用，`false` 可豁免导入包）。官方英文全称与缩写首字母不一致时（如 `CNNIC` → `China Internet Network Information Center`），在 `meta.acronymFullNames` 里声明 `{ CNNIC: "China Internet Network Information Center" }`；声明后该缩写强制按缩写检查，`keyEntities` 与 `acronymExemptions` 都不能再豁免，全称必须作为连续短语出现在首现场或更早的 voiceover/texts。写稿口径见 `docs/video-script-writing-guide.md` → Step 4 与 `skills/short-video-pipeline/SKILL.md` 的 Acronyms checklist。

**USD-only 金额（Step 0.5 自动换算 + 回检硬门禁，2026-12-02 用户裁决）**：英文短视频的金额默认全部用美元，**不显示人民币/港币原价、金额、汇率或币种标注**。`lib/normalize-currency.mjs` 在 TTS 之前把人民币/港币金额直接替换为 `$X`（`currencyMode: "usd-only"`，生产默认），不再保留 `$X (原写法)`。支持 `¥1200` / `￥1,200` / `12.4 billion yuan` / `0.39 yuan`（裸数字，无 magnitude 词）/ `67.7B RMB` / `3,500 亿元` / `3500 亿人民币` / `120 万元` / `500 万人民币` / `500 人民币` / `1,200 元`，港币侧 `HK$454` / `80B HKD` / `2,526 Hong Kong dollars` / `2,980 港币`；中文数字（「三亿五千万」）与英文拼写数字（「thirty nine fen」）不自动转换，回检会把它们标为 unfixable 并拦下。汇率**每个生成音频的 run 取一次**（`open.er-api.com`，8s 超时）：成功把 rates / source / providerTime / fetchedAt 写进 `meta.currencyRates`、落盘 `output/<id>/currency-rates.json`，并打一行 `USD-only` 日志；失败回退 `0.14` / `0.13`（`fallback: true` + `fallback` 警告），绝不中断渲染。`render-only` / `rerender` / `realign-render` / `tts-only` 复用该文件里的 rates（文件缺失则用常量），不再新取，保证与音频对齐时的文本逐字一致。回检 `checkCurrencyUsdOnly` 在 **gate bucket** 里（`check` 名 `Currency USD-only (no RMB/HKD or currency labels)`），**任何残留的人民币/港币写法、`USD VALUATION` / `RMB` / `CNY` / `HKD` 标签都会让 preflight 失败并挡住 TTS 与渲染**；`$8.5 billion` 是合法写法，`$8.5B (RMB 60B)` 不是。`--skip-preflight` 仍可绕过，但属于已知例外，不是默认路径。边界：汇率变动后要换数字，必须重跑生成音频的那一轮（`main` / `rerender-full`），只重渲染不改音频。

信息类 scene 另有一条**空场判据**（`checkEmptyField`，#739）：`data` / `stat-reveal` / `contrast` / `info-card` / `context` 的最大已声明文本对象低于 110px、且持续超过 45 帧 → **FAIL**（镜头没有主角，只有小字与小 chip）。渲染 `media` 层的镜头不判：素材本身就是内容区最大物体（`data`/`stat-reveal` 不渲染媒体，声明了也照判），缺素材归 `final-media-gate`。竖屏三档与阈值来源见 `docs/conventions/visual-design-loop.md` → Type scale，单一真源是 `lib/type-scale.mjs`；post-render 用 `audio/scene-durations.json` 换算成含 0.5s 录音缓冲的 clip 帧数，preflight 在 TTS 之前以整镜为窗口。

**版式拓扑（#1215 PR-B，2026-11-16）**：五种信息模板现在读 `scene.layout ?? "hero-center"`。文本侧主角不再必须靠媒体：声明以下布局之一即可由布局 focal object 通过空场判据——`stat-reveal.set-piece`、`data.year-source`、`data.chart-card`、`contrast.split`、`context.flow`、`info-card.array`。几何与字段表见 `docs/conventions/visual-design-loop.md` → 2026-11-16 版式拓扑；`LAYOUT_FOCAL` 是唯一真源，判据为宽度 ≥360px 或面积 ≥8%。已违反模板契约的旧 scene 不再重复报空场 finding；真实包复测为 0 条。PR-C（2026-11-16）已把空场判据从 WARN 翻成 FAIL，四个 PR-B 之前创建的包同轮完成布局迁移。

镜头里的**光**另有判据（`checkFocusLight`，#738）：两层光（主角柔光 / 3–6 帧白闪）、主角必带光、一帧内重点 ≤1、转移灭灯 8 帧。主角由模板显式声明（`lib/focus-light.mjs` 的 `LIGHT_PLANS`，不作自动判定）；某镜的主角字段没声明 → **WARN**（镜头没有受光主体，整帧平掉），plan 本身违反预算 → **FAIL**（渲染端 `resolveLightTimeline()` 抛同一个错）。全屏 media 镜头不判（画面就是主体）。背景 corner tint 是底色、不是光，也是唯一保留的全场景装饰：画框结构线于 2026-11-14 随 `#1215` PR-A 退役，60px 网格与扫描线纹理于 2026-11-15 因实测仅贡献 ≤2/255 亮度级一并退役（源码契约见 `__tests__/decorative-layer-contrast.test.mjs`）。规则与来源见 `docs/conventions/visual-design-loop.md` → 主角光。

**画面角色（`mediaRole`，2026-11-18 裁决 B，2026-11-19 细分三档）**：`mediaRole: "evidence" | "background" | "card"` 决定画面能占多少版面。**evidence** 保留全屏/媒体带；**background** 铺满画面、垫在文字块之下（媒体本身不压暗；默认给 AI 生成图、stock、泛用插画，避免卡片悬在空黑里像贴纸）；**card** 只进有界卡片窗（`MediaCard`，820×686），给“有完整主体、不能被裁、但不是证据”的图。hook 只认 evidence，background/card 一律不渲染（text-first）。字段可省：省略时 `media.evidence === true` 判为 evidence，其余一律 background。显式 `card`/legacy `decorative` 与 `evidence:true` 矛盾、或在 `media-led` hook 上挂非 evidence，都会被 `checkMediaRoleContract` FAIL。重要性无法只靠元数据判断：真实第一方素材写 `mediaRole: "evidence"` 提升，需要完整主体的写 `"card"`。

**contain 的 letterbox 用 `media.matteColor` 填图源边缘色**（浅色图表填白、深色 UI 填黑、产品图取底色）；不填会落回品牌暗色 matte，在白底图上重新变成“阴影”。

`media` 对象另有一条 schema 检查（`lib/media-field-schema.mjs`，check 名以 `Media field schema:` 开头，#836）：**未知键即 FAIL**（拼错 `evidnce` 不会静默关掉 evidence 强制）、`evidence` 只接受 `true`/`false`/`null`、`evidence: true` 必须同时声明 `provenance`、声明了 `provenance` 就先跑 `validateProvenance()`（clip ⊇ rect）。允许的键集合是 `remotion/src/types.ts` 里 `MediaField` 的 .mjs 镜像，两边由单测钉住——加字段必须同改两处。

**文本溢出双层防线**（spec 决策 14/71，T11 同步）：

1. **字符预算 = 提示级（advisory）**：`checkTextWidthBudget`（`scene-rules.mjs`）从文本槽契约推导预算——`slotCharBudget()`（`lib/text-slots.mjs`）用实测内容盒宽度 ÷ `SLOT_FIELDS.preferredSize` 计算，不手写字符锚点；未实测的槽位直接跳过（不猜测）。超预算只进入 `🧭 Editorial Suggestions` 创作提示（建议缩短或换布局），**不阻断、不算 WARN**（#763）。仅覆盖文本槽契约声明的字段。
2. **几何验证门槛 = 渲染时硬门**：真实判定交给 Remotion 渲染期的 TextGate（`remotion/src/` + `lib/text-geometry.mjs`）——逐行、逐样式 run 的真实几何 + ink 外溢检查，`minSize` 触底仍超即 `cancelRender`（`[TextFitError]`），文案必须改写而非静默缩到不可读。
3. **单行不换行槽位预检 = preflight 硬门（2026-12-30）**：`bigNumber` / `stat` 声明 `maxLines: 1` + `wrapPolicy: "none"`，没有换行退路。`checkSingleLineSlotFit`（`lib/single-line-slot-fit.mjs`）用与固定条相同的真实品牌字体 advance 表，按 `minSize` 算宽度；对 `MEASURED_MAX_WIDTH` 已声明的槽位（`stat-reveal.hero-center/set-piece.bigNumber`、`data.hero-center.stat` 等）在 `minSize` 仍超宽时 preflight 直接 FAIL，不再等 TTS + Remotion 跑到 `TextFitError` 才失败（2026-12-29 Phycoder `8.1% → 75.0%` 975px > 820px 事故）。未实测的槽位跳过，不猜宽度；文案缩短后重跑 `verify-video --pre`。

**Step 0 已确认文案的改动回流守卫（#949）**：MRL-2 通过即可进 Stage 4，但从预览表到落盘的 `scene-data.mjs` 之间台词还会变——词密度预算要删词、claim 校验要改数字、素材落空要换论断。**实质改写了用户已确认的场景论断、数字，或增删了 scene** 时，Agent 在跑 `main.mjs`（TTS / B-roll GPU 任务）之前，把预览表对应行与改后文本并列给用户确认；标点、断句与笔误级修正直接进。判据是「这句话用户是否已经读过」，不是改了几行。用户打回就改文案、重列改动行直到确认，未经确认的改写不进 GPU 阶段。比对的基线是 Step 0 报告里那张表；跨 session 续跑时先重述该表再比。

### 3b. RAG Reindex（scene-data 就绪后自动触发）

```bash
node scripts/rag/index.mjs
```

> **非阻塞**：reindex 失败不阻塞 Stage 4 视频制作。Agent 输出警告并建议手动重跑。

---

## Stage 4: 视频制作

> **前置条件**：Stage 3 已完成（MRL-2 通过）。

`short-video-pipeline` skill 自动加载，`brand-system` skill 同时加载控制视觉一致性。

```bash
node scripts/short-video/main.mjs                    # TTS → Remotion 渲染 → 合成（不含 BGM）
```

> **改文案前先看 TTS 成本（#953）**：改一条场景文本会让该场景的缓存失效，重跑就要为它付一整轮 TTS 批成本（Kaggle 冷启动 ~8-10 min + 每场景 ~15 s）。改稿前先跑 `node scripts/short-video/main.mjs --content <dir> --tts-plan`（零副作用：不启动 GPU、不写文件；引擎探测是本地 CLI 版本检查，可能要几秒）：它列出已命中/待生成场景、每个场景 miss 的原因、待生成字数与按引擎的耗时估算，并预检已命中音轨的 pacing。**把多处修改合并进同一轮**——多跑一轮就要再付一次冷启动。`verify-video --pre` 与真实运行开始前打印的是同一份计划。

> **Step 1.5 证据截图**：媒体轨在 asset sourcing 之前，按 `content/<slug>/evidence-captures.json` 重捕获缺失的证据截图（手动入口 `capture-evidence-shot.mjs`）；`media.evidence: true` 的 scene 不参与 stock 搜索。配方、失败语义与落档约定见 `docs/video-script-writing-guide.md` §截图证据约定。

> **Step 1.5 跨 run 复用（#1362）**：`output/<slug>/media-patch.json` 记录每个 claim 场景的签名（claim 文本 + 影响分派的 scene 字段）与上次实际搜索过的场景。同包重跑（例如 voice 轨被 Kaggle 排队超时打断后恢复）时，claim 未变的场景直接复用上一轮的 assigned / unassigned 判决，只重搜 claim 变化的场景；全部未变时整段 sourcing 跳过（日志 `♻️ Sourcing skipped: …`，实测 <1s）。短路只在上一轮至少成功分配过一个文件时成立，且 VLM/工具故障留下的 fail-closed 判决不参与复用（会重搜）；assignment / relevance / query 规则变化时 bump `lib/media-reuse.mjs` 的 `MEDIA_PATCH_RECIPE_VERSION`，令旧判决整体失效；`asset-sourcer.mjs --content <slug> --no-reuse` 强制全量重搜。部分复用 run 不写 `source-yield-report.json` 与 `asset-report.json`（整包基线/报告不适用于单场景重搜），`asset-analysis.json` 也只覆盖本次重搜的候选（复用场景不重跑 VLM）。

> **Step 1.5d 兜底链 HITL（#355）**：sourcing 落空后，缺省链会尝试生成；这条隐式路径默认**不花钱**。先跑 `node scripts/short-video/generate-broll.mjs --content <dir> --plan`，把 `output/<dir>/media-chain-plan.json`（每 scene 的形态、prompt 来源、预算与跳过原因）给用户确认；用户确认后才在 `main.mjs` 加 `--approve-auto`（可配 `--auto-budget N` / `--video-budget N`，默认 4 个链场景 / 1 条 T2V）。显式 `b-roll` / `ai-image` 等覆盖不受此门限制。未经确认时管线照常跑，但链场景只写 plan、不生成。

> **BGM 不在 Stage 4 自动添加**。视频先以纯 VO 产出，BGM 在 Stage 5 HITL 确认后通过 `mix-bgm.mjs` 独立混入。

视频制作的技术细节（TTS 引擎、渲染参数、文件位置）见 `docs/video-production-runbook.md`。

> **Tier 3 图片搜索池（#112）**：asset-sourcer 在 Tier 1（stock API）+ Tier 2（CDP 新闻源）**通过 relevance gate 后仍有场景拿不到素材**时触发 Tier 3 开放搜索引擎图片搜索——触发读的是分派结果（`selectTier3Scenes`），不是下载数量（#1361：27 个候选、0 分配曾被数量条件判为「足够」，五家引擎全部 not-run）；只搜未满足场景的 query，每轮最多重试一次（`MAX_TIER3_PASSES`）；成本上限 = 这一次重试 + 只搜缺图场景的关键词，各引擎的配额/容器生命周期不变（`BraveQuotaTracker` 仍是每次 run 的内存计数，跨 run 的月度配额不在代码内强制；SearXNG 容器 park 见 #891）。引擎注册表在 `scripts/short-video/lib/progressive-search.mjs` → `IMAGE_SEARCH_ENGINES`（其中 `brave_image`/`searxng_image` 的 label/凭据/URL/parser 派生自 `source-registry.mjs`，SSOT；pool 只保留传输层：quota、错误吞掉），按序运行：Brave Image（`BRAVE_SEARCH_API_KEY`，无 key 跳过）→ SearXNG Image（localhost:8888，不可用跳过）→ Google Images（CDP `tbm=isch`）→ Bing Images（CDP，`a.iusc` murl 全分辨率）→ DuckDuckGo Images（纯 fetch，vqd token + `i.js` JSON，无 CDP）→ Tavily Images（`TAVILY_API_KEY`，`include_images` 兜底，末位）。引擎间 `Promise.allSettled` 并行、同引擎内关键词串行（防反爬；CDP 域名级限流由 `cdpNewTab` 的 rate-limiter 承担）。结果与 Brave/SearXNG 同管道：preFilter → 去重 → 下载 → 版权未验证标注；新增资产只过增量的 VLM 分析，随后整包重新分派一次。新增引擎改 `IMAGE_SEARCH_ENGINES`，不动 asset-sourcer；调整 `brave_image`/`searxng_image` 的身份/凭据/URL/解析改 `source-registry.mjs`。

> **源产出基线断言（#779）**：每次 run 结束时写 `output/<slug>/source-yield-report.json`（每源 contributed＝本轮进入素材池的 image/video 数，text-only 与 `cached-media` 不计；连同 skipped/failed 对照基线），并追加一行到 `output/source-yield-history.jsonl`（仅期望源，含 0）。
> 基线规则＝最近 **10 次**历史 run 中的**最低正贡献**（0 视为未观测、不计入；纯算术、可由持久化数据重算，无网络/模型调用）；ledger 为空时首次 run 从既有 `output/asset-report.json` 与各包 `output/<slug>/media-patch.json` bootstrap。
> 跌破基线（含 0）时打印非阻塞 `⚠️ [SOURCE-YIELD-DROP] <source>: actual <n> < baseline <b> — <原因>`；独立运行加 `--strict-yield` 才以退出码 1 失败，`media-track` 内调用保持不阻断。

> **云 GPU 资源**：当需要跑 CUDA 模型时，使用云 GPU 资源 pool。优先级和 fallback 规则见 `docs/research/digital-human-test-progress.md` → 「云 GPU 资源 Pool 与 Fallback」章节。

### 4b. RAG Reindex（多媒体素材）

视频制作完成后，如本管线下载了新素材或修改了 `assets/catalog.yml`，触发 RAG 增量重建。详见 `docs/media-asset-management.md` §2。

---

## Stage 5: 视频验证 + 平台发布（TikTok 为当前默认实例）

> **前置条件**：Stage 4 已完成（视频已制作）。
>
> **两个身份，不要混淆**：TikTok 在管线中有两个身份——**输入端情报来源**（Stage 2/3 的 Creative Center trending 检查、AI Outline、`docs/tiktok/tiktok-best-practices.md` 写作规范）与**发布端 Profile**（`lib/platforms/tiktok.mjs` 声明的发布包规则、发布方式与 HITL）。发布端由平台 Profile 驱动：新平台接入只增一份 Profile 与发布入口，不改输入端做法（输入端方法是否复用另行立项）。

### 🔄 MRL-3: 视频自审（HITL 前置）

```bash
node scripts/short-video/verify-video.mjs --tiktok  # 全量合规检查 = MRL-3；--tiktok 追加时长检查（默认 30–40s，单点快讯短档 ≤28s，平台上限 ≤70s）
```

> `main.mjs` 渲染完成后会默认自动调用上面的 Step 6（`--tiktok --content <id> --run <runId>`），所以正常跑完整管线不需要再手动补跑；只有调试时才用 `--skip-post-verify`（或已有的 `--skip-verify`）跳过，跳过时不会生成平台包，也不会触发飞书交付。

> Post-render 全部检查 PASS 后，verify-video.mjs 自动生成各平台发布包到 `output/{pipelineId}/publish/{platform}/`（内核产物原地不动），并按各平台 Profile 的 caption 上限逐平台校验（#219 T02）。
>
> **Caption 可读性门（2026-11-25 起）**：新包按首屏/正文硬门校验，旧包按 `createdAt` 豁免、不追溯改已验收 caption。规则、阈值和判定器见 `scripts/short-video/lib/caption-readability.mjs` 与 `docs/tiktok/tiktok-best-practices.md` → Caption 和 Hashtag。

> **成片交付（#1630，2026-12-02 用户裁决；2026-12-18 修订：取代 2026-10-14「每轮交付必开」，只走飞书、不在本机 `open` 视频文件）**：同一个 post-render seam 在 verify 全 PASS 后调用 `feishu-deliver.mjs`，把该 run 的**成片视频 + 英文 caption 卡**直接发到 `FEISHU_CHAT_ID` 指定的飞书群（「Inside China AI · 成片交付」）；每轮 verify PASS 都会自动发送并撤回该 slug 上一版（一轮里的中间重渲同样如此），用户就在飞书里看片。**不再发两条文本、不再等人工确认**：① 视频消息；② 一张 Card 2.0 英文卡，卡片正文只有一个可复制块，内容是 `caption 原文 + metadata.hashtags`，**caption 与 hashtags 必须在同一块里**，不得拆成独立标签块。`feishu-deliver.mjs` 发送前调用 `assertCaptionCardLayout`：不是 `buildCaptionCard` 产出的单容器结构、hashtags 出现在 copy block 之外、或 copy block 漏掉任一 tag，都直接拒绝发送；2026-12-04 Nvidia 卡把 hashtags 单独放一块，就是这条门禁要拦的回归。新视频与新卡发送成功后，`feishu-deliver.mjs` 读 `output/{pipelineId}/publish/feishu-deliveries.json`，把同一 `pipelineId` 上一版的两条消息自动撤回；发送失败不写 ledger、也不撤回旧版。默认 `FEISHU_DELIVERY=auto`（有 `FEISHU_CHAT_ID` 时）；`FEISHU_DELIVERY=off` 关闭，`off`（含未设 `FEISHU_CHAT_ID` 时的默认）下脚本打印 skipped 并 exit 0 但不发送——HITL 确认交付前先核对跳过原因与这两个配置。字幕/标签仍按平台 Profile 校验；`NOTIFY_MODE` / `notify-caption.mjs` 仅保留为旧文本通道，verify 不再调用。手动重发：`node scripts/short-video/feishu-deliver.mjs --content <dir> --run <runId>`；只预览不发：`--dry-run`；强制重发同一 run：`--force`；不撤回旧版：`--no-recall`。投递失败默认只 WARN、不改 verify 的 PASS/FAIL；`FEISHU_DELIVERY_REQUIRED=1` 或 `--require-notify` 时升级为 FAIL。长驻队列进程里的 lark-cli 代理 token 可能过期（code 99991663）：`prod-queue.mjs` 会把已验证未落账的 run 记进 `output/pending-deliveries.json`（queue item `state: pending_delivery`），在新鲜 tool call 里跑 `node scripts/short-video/deliver-pending.mjs --force` 即可用新 token 补发并按退避记录重试，不重渲染、不重复发已有 ledger 的 run。
>
> **成片字幕像素门禁（#1782）**：`feishu-deliver.mjs` 发送前先跑 `verify-render-subtitles`——每条 cue 在时长内抽 2 帧、裁底部 30% 做 OCR，任一 cue 无文字或归一化相似度 <0.6 即 FAIL；FAIL 时视频与卡片都不发，也不撤回上一版（撤回只在发送成功后执行）。手动运行：`node scripts/short-video/verify-render-subtitles.mjs --video <mp4> [--subtitles <ass|srt>] [--contest-cut]`，报告与 contact sheet 落在成片旁的 `render-subtitles/`。
>
> **Caption 英文与币种门（2026-12-02）**：`checkCaptionLanguage` 在 preflight 里拦三种情况：① caption/title/hashtags 出现中文；② 出现 `USD` / `RMB` / `CNY` / `HKD` 币种标签；③ 金额仍带人民币/港币原价。飞书 caption 卡只允许英文与 `$` 金额。旧的 `notify-caption` 三态（`review` / `auto` / `off`）与 `notify-pending.json` 文档保留给历史包，不再作为成片交付默认路径。

> **Verify-retry loop**（`lib/verify-retry.mjs`）：Step 6 字幕验证失败后，自动分类失败类型并尝试对应修复。每次修复后重新验证，只接受严格减少 error 数的修复，否则回滚。`--max-retries N`（默认 2）控制重试上限。两类情况**不消耗重试预算**、一次 verify 后直接 fail-closed（#818）：分类不可重试（`unknown` / `audio-sync-skipped` / `subtitle-alignment`，各自带原因入日志），或修复根本没跑成（返回 `success:false` 或抛异常——磁盘未变，复验只会得到同一份报告）。详见 `docs/archive/spec-verify-retry-loop.md`。

**MRL-3 Blockers**（verify-video.mjs 已覆盖）：视频文件有效、**时长默认 30–40s（2026-12-03 用户裁决；单点快讯短档 20–28s，2026-12-18 #1879；超过 40s 且未声明 `scenePlan` 记 WARN，长版必须带 `scenePlan.reason`）、平台上限 ≤70s（超过 70s 只 WARN 建议拆分，>600s FAIL）、声明了 `scenePlan.maxDurationSec` 的包实测时长超过该上限即 FAIL（2026-12-26 起，`lib/duration-ceiling.mjs`）**、分辨率/码率/编码合规、字幕文件存在且时间轴对齐、无黑屏/空帧、**BGM 与旁白的相对电平**（成品实测，PASS 12–26 dB 低于旁白；本地混过 BGM 的成品若纯 BGM 窗读数 ≤ −50 dBFS 或比值越出 10–32 dB 则 FAIL，期望值来自 `audio/bgm-mix.json` 标记；#950）。

**MRL-3 内容补充检查**（Agent 手动执行）：

- TTS 音频时长与 voiceover 估算一致（±5s）
- 字幕文本与 scene-data voiceover 一致（无 Whisper 识别误差导致的 "deep seeks" vs "DeepSeek's"）
- 品牌元素（logo、配色）符合 brand-system 规范

### ⏸️ HITL: 内容包成品审阅检查点

MRL-3 通过后，Agent **暂停**，执行以下步骤：

1. **输出 MRL-3 报告**（verify-video.mjs 合规报告 + 内容补充检查结果）
2. **确认成片已交付到飞书**（见 Stage 5「成片交付」）——被跳过或发送失败时按该节核对配置并手动重发
3. **输出文章 draft 预览**（文章 markdown 全文）
4. **输出场景概览表**
5. **提示用户审阅要点**：实际观看视频检查整体观感、TTS 语音、字幕、视觉动画、Hook/CTA、有无渲染问题、文章内容准确性、脚本叙事合理性
6. **输出跨轨一致性回检**（#431，必须）：用一行固定字段给出 `跨轨回检：PASS | CHANGED | SKIP` + 受影响轨道（文章 / 视频 / 两者）+ 重审版本（文章 draft 版本或 scene-data 改动摘要），差异逐项列出。判据、触发点与免检条件见本节末「跨轨一致性回检」。
7. **输出 TikTok 发布前最佳实践提醒** — 完整清单见 `docs/tiktok/tiktok-best-practices.md`。每次必输出。**CDP 默认路径**已由 `tiktok-upload-prep.mjs` 自动完成 AIGC 标签、BGM/音量、Caption/Hashtag 与发布；提醒只列仍需人工的项（Pinned Comment、首小时回复、监控数据），并注明**地理标签默认不做**（用户 2026-11-01 确认历史未使用；需要时导出成片传到手机（AirDrop/云盘），在 App 内重新上传并补 Location——网页 Studio 草稿不会同步到 App，且这条路会丢掉网页端已填的文案/音乐/AIGC 标记）。脚本结束会打印本次 11 步覆盖差。

   **📦 发布包**（Agent 从 generate-caption.mjs 输出中读取，直接给用户复制粘贴）：

   ```
   📋 Caption（复制粘贴到 TikTok 发布界面）
   [读取 output/{pipelineId}/publish/tiktok/tiktok-caption.txt 内容，原样输出]

   📌 Pinned Comment（发布后在评论区手动发这条，然后长按置顶）
   [读取 output/{pipelineId}/publish/tiktok/tiktok-pinned-comment.txt 内容，原样输出]
   ```

   > **置顶评论只出 commentHook（用户决定 2026-10-13）**：`metadata.articleUrl` 留空，置顶评论与 Caption 因此不带链接。这是「网站就绪前先不引流」的落地方式。要恢复引流：在该内容的 scene-data 填回 `articleUrl`，重跑 `generate-caption.mjs`（`lib/caption-utils.mjs` → `derivePinnedComment`：无 url 时只返回 hook）。

8. **BGM 与发布 — 用户确认后一条龙，不再单独问 BGM**（用户决定 2026-10-25：_"我觉得以后的pipeline是不是也可以改成：我确认之后，你直接去TikTok加上背景音乐，直接发布就好了。"_）

   **新默认路径**：HITL 用户确认「视频 OK」后，Agent 不停下来问配乐，直接：
   a. 用 `scripts/short-video/tiktok-upload-prep.mjs` 上传，**自动挂 Breaking News (Voxie)**，音量按下面红线设好并回读校验
   b. 同一次运行里打上 **AIGC 标记**（脚本第 5 步，fail-closed）
   c. 存成 Studio 草稿（`--save-draft`），**不点发布**——公开那一下由用户人工点击（#1181 裁决 2026-11-13）

   **音量红线**：播报必须压过音乐，用默认的 `--volume-db -15`。滑杆读数与「相对播报的 dB」不是同一个量（实测滑杆 −20 dB = 音乐比播报低 22.2 dB，用户听感判定偏轻），设完必须**回读滑杆值**确认（脚本已 fail-closed），不能只看脚本报的 dB 数。推导、测量方法与出处见 `docs/research/music-under-voice-calibration-2026-10.md`。

   > 旧行为（2026-10-24 及以前）：输出 A/B/C 选项等用户选。**已废弃**——不要在 HITL 里再问配乐问题。

   > 备选音源（仅当用户点名要别的音乐）：CC-BY BGM 池 `lib/bgm.mjs` → `selectBGM`，混流用 `mix-bgm.mjs`；TikTok 曲库别的曲子改 `--sound` / `--sound-owner` 参数。

   **发布前的输入形态（#1013，2026-10-30 起；#1288 加固 2026-11-13；2026-11-19 收紧）**：脚本的每一步输入都按人类形态走——Bézier 轨迹、真实系统剪贴板 + 可信 `Cmd+V`（失败重试一次后中止，不再自动逐字输入）、带内分布采样、进入路径预热（3–8 条 feed item）与 profile 级节奏节流（每日 ≤3 次、间隔 5–10min，失败重跑不计数）。视频文件不再走 CDP `setFiles`：脚本点击可见触发元素，打开真实 macOS NSOpenPanel，在 Go to folder 里写入绝对路径并点 Open，页面回读文件名/字节数/SHA-256 与本地指纹比对，任一不一致即中止。`--no-warmup` / `--type-caption` 是显式退出口；`--no-throttle` / `--skip-review` 已移除。每一步（含「已审阅」判定）追加到 `output/{id}/publish/tiktok/publish-log.jsonl`。细节、日志读法与三项判据的离线复演见 `docs/manual-ops.md`「发布前的输入形态」与「行为分布与节奏节流」，契约见 `docs/tiktok/humanization-contract.md`。

9. **等待用户公开** — 草稿存好后，Agent 报告草稿位置并把「公开」这一步交给用户（#1181：自动路径只到草稿，公开点击由人做）。不要替用户点发布，也不要在 HITL 里二次确认配乐。

> **视频/脚本修改时的自动更新规则**：如果用户在 HITL 阶段要求修改视频或 scene-data，Agent 修改完成并重新渲染视频后，必须自动重新运行 `generate-caption.mjs` 以更新 Caption 和 Pinned Comment，然后重新输出发步包。

> **跨轨一致性回检（#431）**：文章轨与视频轨并行、文章在叙事骨架锁定前写完（#95 裁决），因此发布包不能只靠 Caption 重跑，还要做一次事实汇合。**触发点**：① 首次 HITL 输出审阅包前；② HITL 中改视频 / scene-data / 旁白 / hook 版式 / `subject` / 数字后、重渲染前；③ HITL 后文章有改动时。**判据**：比对 Article 与 scene-data 共有事实的**主体、数值、单位、时点、限定条件、归属来源、核心结论**七项；允许文章有更多背景、视频用不同结构和措辞，视频不是文章的翻译。**输出**：按上面第 6 项的固定字段给出 `跨轨回检`，差异逐项列出。**免检**：仅字体 / 版式 / 动效 / 发音别名且显示文本与事实未变时记 `SKIP` + 「无语义影响」，不重写文章，Caption 仍按上条重跑。**旧批准失效**：任何改变已审内容的修改都要更新受影响产物与验证记录，再由用户审阅当前版本，不能沿用旧批准发布修改后的包。**验收场景**：纯布局改动、发音别名但显示文本不变、同数字换实体、单位 / 币种换算、事实纠错、多 Part 仅改一集、文章先就绪 / 视频先就绪。**边界**：`meta.dataPoints` 与文章数字集合的自动比对只可作编辑建议（`🧭 Editorial Suggestions`），不作硬门禁——背景数字、日期、约数与单位换算会造成误报，同一数字属于不同实体又会漏报；语义一致性仍由 Agent 判断。

> **质量门控**：视频质量不达标时，Agent 应建议用户不发布而非强行发布。发布低质量内容会损害账号健康（见 `docs/tiktok/tiktok-best-practices.md` 账号健康管理章节）。

> **Content Publishing Red Lines**：不为发而发（低质量内容杀账号）；不一次用完所有素材（拆分多集更有价值）；不在低 ROI 内容上耗费过多时间（>2 pipeline reruns 需 flag）；不重新发布表现不佳的素材（算法记住 bad asset）。

### 发布（HITL 确认后执行）

#### 5a. 公开文章 + 上传源文件附件

```bash
node scripts/article/publish-article.mjs --file <path>
node scripts/article/upload-attachments.mjs --post <slug> --files <path1> [<path2> ...]
```

公开发布使用与 Stage 2 相同的文章文件，但不带 `--draft`。文章公开完成后再发布 TikTok。

#### 5b. TikTok 发布（HITL 后默认 `cdp` 准备草稿；公开由用户点击）

```bash
# HITL 批准后的默认路径：Studio 网页 CDP 一次做完（挂 sound + 音量 + AIGC + 出口探测），存成草稿
node scripts/short-video/tiktok-upload-prep.mjs --video <mp4> --content <id> --save-draft
# 需要在同一会话里保留已挂 music 的编辑器、由用户当场点发布时：不带 --save-draft（草稿会丢 music）
node scripts/short-video/tiktok-upload-prep.mjs --video <mp4> --content <id>
# 人工回退：生成 App 内发布指南（profile.publishMethod 仍是 manual-guide 安全档；这个入口不会自动走 cdp）
node scripts/short-video/publish-tiktok.mjs --video <video-path> --content <pipelineId> --slug <slug>
```

> **公开点击归人（#1181 裁决 2026-11-13）**：CDP 网页路径降级为「仅存草稿」——自动路径只把成片存成 Studio 草稿，**公开那一下由用户人工点击**。`--publish` 会在打开浏览器前非零退出并指向 `--save-draft`；不做全退役（AIGC、挂 sound、音量、草稿全部保留）。依据是时序事实：两条 CDP 发布（10/25、11/1）0 播放发生在前，11/8 App 发布 438 播放发生在后，间隔 7 天，且 0 播放时账号已运行约 6 周——排除「新号冷启动」。裁决**不**宣称网页通道已被证明降权（11/12 评论指出的样本混杂仍成立），只是取可逆的一侧。
>
> **出口地理探测（#964；2026-11-19 起硬门禁）**：上传前脚本在自动化浏览器里探测出口国家，与 `--expect-region`（默认 `HK`，自动化 profile 的实测落地）比对；不一致、探测超时或 `loc=XX` 在打开上传页前直接中止。2026-10-25 的首条 CDP 发布出口在东京（Zouter/AS205548），随后 0 播放——门禁就是为了在草稿交到操作者手里之前抓住这种漂移。
>
> **覆盖差（#964）**：脚本结束时按 profile 的 `manualGuide.steps` 打印 ✅ 自动完成 / 🔁 网页替代 / ⏳ 待执行 / ⚠️ 未覆盖。`publish` 现在固定记为「未覆盖——公开由人工完成」；草稿会丢掉已挂 music（`draft-lost`）。Location 记为「两条路都没做」（历史成功的手动发布也未填，用户 2026-11-01 确认），in-app editing 为 App 专有，置顶评论与首小时互动为发布后手机补做。

> **文章链接 readiness 门（#429，2026-10-19 落地）**：发布脚本在生成指南前，对**最终实际出链**做一次可达性判定（`lib/article-url-readiness.mjs`，所有走链接的消费面——manual guide 的 `{slug}` URL 与 pinned comment——共用同一 seam；纯 Caption builder 不引入网络）。两段式契约：**制包期**（`generate-caption.mjs`）只校验 origin/语法/`/posts/<slug>` 形状（草稿文章合法 404，不在此拦截）；**终检期**（本步，文章已公开后）发真实请求，HEAD 405/501 用有限 GET 复核，跨站 redirect 不算过。失败政策（用户裁决 2026-10-19，分级处置）：**确定不可达**（404/410/错 origin）→ **阻断**（退出非零，附诊断；修根因——重发文章或修 slug——后重跑）；**unknown**（reset/超时/TLS/429/可疑 403/5xx/401，含站点自身报错——非内容 bug 不卡视频）→ **自动降级**：pinned comment 去掉「Full analysis」承诺、指南不再带 URL 行、包内文件同步改写保持一致，并大声警告。降级时若检测到内容 CTA 口播了「全文在置顶评论」承诺（音频已渲染无法改），额外 🚨 警告由人工临场决定（用户裁决 2026-10-19：警告后照发，不阻断）。`--slug` 缺失时指南**不再合成** `{entity}-news` 假 URL（无 slug 即无 URL 行）。

> **每平台独立发布 HITL（#219 T03）**：发布是外部不可逆动作，逐平台设确认门。TikTok 的 Profile 启用 **`manual-guide`（人工回退档）与 `cdp`（HITL 后默认路径；#964 用户裁决 2026-11-01）**，`api` 仍关闭——`manual-guide` 由用户按 checklist 在 App 内人工执行（确认点=执行清单本身），`cdp` 由 `tiktok-upload-prep.mjs` 在 HITL 批准后准备到草稿/编辑器（挂 sound + 音量 + AIGC），**公开点击由用户完成**（#1181）。**声明与执行由 #951 接上**：驱动开工前调用 `resolvePublishMethod(tiktokProfile, { method: CDP_PUBLISH_METHOD })`，从 profile 删掉 `cdp` 就真的关掉该路径，不再是「注释写着 fail closed、代码照跑」；AIGC 标签同理读 `aiDisclosure.required`——非 dry-run 的 `--no-aigc` 会被拒（需 `--confirm-unlabeled` 显式承担）。`tiktokProfile.publishMethod` 字段仍是 `manual-guide` 安全档（`resolvePublishMethod` 的默认值）；Agent 在 HITL 后的默认路径是 `tiktok-upload-prep.mjs` 的 `cdp` 驱动，`publish-tiktok.mjs` 保持人工指南入口。Publora `--auto` API 路径保留但默认关闭（`--auto` 会 fail-closed），启用需逐平台授权 + 沙盒验证。发布后手动回写 URL：
>
> ```bash
> node scripts/article/set-tiktok-url.mjs --slug <slug> --url <tiktok-url>
> ```

#### 发布后验证

访问 `/posts/{slug}` 确认：文章显示正常、widget 渲染正确、源素材附件完整、TikTok embed 正常显示。

### ⏸️ 用户手工操作检查点

发布后需要用户在 TikTok App 中手动完成：pinned comment、回复评论。AIGC 标签由 `tiktok-upload-prep.mjs` 自动完成；背景音乐在准备到编辑器的那次运行里自动挂上（存成草稿会丢，公开前需重挂）；公开点击本身也由用户完成（#1181）。地理标签默认不做（历史成功的手动发布也未填，用户 2026-11-01 确认；网页路径没有该控件），需要时导出成片传到手机（AirDrop/云盘），在 App 内重新上传并补 Location——网页 Studio 草稿不会同步到 App。完整清单见 `docs/manual-ops.md` 的「每次发布视频时」部分。

发布步骤运行时，`manual-guide` 档在生成发布指南时写入 `content/{slug}/pending-analysis.json`（`publishedAt` 取指南生成时刻，为真实发布时间的最佳估计；`postGroupId` 为 null），`api` 档在排期成功后写入同一位置；没有 `--slug`/`--content` 的 standalone 发布继续写 legacy `output/pending-analysis.json`。**`cdp` 草稿档不写**：草稿没有 `publishedAt`，按存草稿时刻起算 48h 会给一个可能永远不会公开的帖子启动 Analytics 提醒（#1181）。用户人工公开后，若要启用 48h 提醒，按 `manual-guide` 流程生成一次指南，或手工补记该文件。Analytics 是独立工作流，见 `docs/analytics-workflow.md`。

> **run 绑定与回执（#1432 S4/S5，2026-11-19）**：发布产物按 run 隔离，回执写在 run 内而不是 slug 根。
>
> - **布局**：`output/<slug>/runs/<runId>/publish/{platform}/` 放 caption/metadata/pinned-comment；`output/<slug>/runs/<runId>/publish/receipt.json` 放本次发布尝试的回执（`runId`、`publishMethod`、`state`、`postGroupId`、`publishedAt`）。`pending-analysis.json` 仍是每 slug 一条活动记录，但新增 `runId` 字段；同 slug 两次 run 的 `postGroupId` 不会再互相覆盖——回执按 run 留档。
> - **发布命令**：`tiktok-upload-prep.mjs` / `publish-tiktok.mjs` 均接受 `--run <runId>`；不传时按 `--video` 路径里的 `runs/<runId>/` 自动推断，再退到 `latest`。从旧 run 拷出的成片不会错配新 run 的 caption。
> - **回执状态**：`manual-guide` → `guide`；`cdp` 存草稿 → `draft`，保留编辑器 → `prepared`；Publora `--auto` → `draft` / `scheduled` / `published`。只有 `api` 的 `published` 会把 run 状态推进到 `published` 并移动 `latest`；指南/草稿不改变渲染状态。
> - **审计与维护**（默认 dry-run，`--apply` 才写）：
>
> ```bash
> node scripts/short-video/run-history.mjs list --slug <slug>
> node scripts/short-video/run-history.mjs receipts --slug <slug>
> node scripts/short-video/run-history.mjs migrate --slug <slug> --apply   # 把 legacy output/<slug>/ 采纳为 run（硬链接，原树保留）
> node scripts/short-video/run-history.mjs prune --slug <slug> --run <runId> --apply
> ```
>
> - **prune 保护**：`latest` 指向、`status=running`、存在任意发布回执、被 `pending-analysis` 的 `runId` 引用、目标 run 不在 manifest —— 任一命中即拒绝删除。策略是 keep-all，prune 只做显式清理。

> **真机农场研究的归属（#1186，2026-11-13）**：`Git-Agni/prod-FARM-IOS-Core`（Apache-2.0）与 `gethandler.ai/tiktok-iphone-farm` 的三条做法里，PC 网页发布路径承接第一条，另两条属真机 App 路径。
>
> **幂等已实现**：`resolveUploadPrepAction()` 是终止动作的单一契约（存草稿 / 交给操作者），草稿未确认时脚本要求先查 Studio Drafts 再重跑；改发布链时沿用这条 at-most-once 语义，见 `tiktok-upload-prep.mjs:2257` 的 `pollFor(DRAFT_STATE)`。
>
> **PC 已有对应层**：行为模型表服务于真机养号刷 feed，PC 输入形态由 `lib/human-input.mjs` 提供；坐标点击 + 截图校验服务于永不静止的真机 feed，Studio 上传页是静态表单，PC 用 `humanClickElement()` 的 DOM 可达性判据。
>
> `classifyPublishSettle` 已随 `#1181`（2026-11-13 草稿化）退役；`Git-Agni/prod-FARM-IOS-Core` 的完整评估仍只在 #1183，解锁时重做。

---

## 检查点总结

| 检查点                   | 位置                           | 类型       | 谁操作 | 必须？               |
| ------------------------ | ------------------------------ | ---------- | ------ | -------------------- |
| **🔄 MRL-1** 文章自审    | Stage 1（自审，不暂停）        | 机器循环   | Agent  | ✅ 必须              |
| 新 widget 部署           | Stage 2（文章准备时）          | 人工操作   | 用户   | 仅当有新 widget      |
| **🔄 MRL-2** 脚本自审    | Stage 3（自审，不暂停）        | 机器循环   | Agent  | ✅ 必须              |
| 📚 RAG reindex（多媒体） | Stage 4b（视频制作后）         | 脚本执行   | Agent  | 仅当有多媒体素材变更 |
| **🔄 MRL-3** 视频自审    | Stage 5 → HITL 前              | 机器循环   | Agent  | ✅ 必须              |
| **🔄 跨轨一致性回检**    | Stage 5 → HITL 前 + 每次修改后 | Agent 判断 | Agent  | ✅ 必须（#431）      |
| **HITL** 内容包成品审阅  | Stage 5 内部（验证后、公开前） | 人工确认   | 用户   | ✅ 必须              |
| 文章公开发布 + 附件上传  | Stage 5（HITL 确认后）         | 脚本执行   | Agent  | ✅ 必须              |
| TikTok 发布 + URL 保存   | Stage 5 HITL 确认后            | 脚本执行   | Agent  | ✅ 必须              |
| TikTok 手工操作          | Stage 5 之后                   | 人工操作   | 用户   | ✅ 必须              |
| Analytics 导出           | 独立工作流                     | 人工操作   | 用户   | 按需                 |

---

## Design Decisions & References

| Topic                          | Reference                                                         | Content                                                                                                                                              |
| ------------------------------ | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Article production rules       | `docs/article-production-guide.md` (L1)                           | Widget decision tree, Frontmatter format, MRL-1 checklist, claim verification, source citation                                                       |
| Script writing methodology     | `docs/video-script-writing-guide.md` (L1)                         | S.T.A.R.T. primary framework + AI Outline opt-in tool + retention engine, per-scene asset requirements, hook/CTA formulas, W7/W8/W9 narrative checks |
| Multi-video series             | `docs/series-production-guide.md` (L1)                            | Split strategy, inter-episode linking, compilation, series publishing                                                                                |
| New content scaffold           | `docs/content-scaffold-guide.md` (L1)                             | Directory structure, file templates, CSS overflow checklist, visual style                                                                            |
| Video production workflow      | `docs/video-production-runbook.md` (L1)                           | TTS engines, rendering, publishing strategy, file paths                                                                                              |
| Media asset management         | `docs/media-asset-management.md` (L1)                             | Asset placement rules, catalog & RAG integration, reindex trigger matrix                                                                             |
| TikTok best practices          | `docs/tiktok/tiktok-best-practices.md` (L2)                       | Signal weights, voice rules, hook formulas, audit checklist                                                                                          |
| Analytics workflow             | `docs/analytics-workflow.md` (L1)                                 | TikTok Analytics, CSV export, A/B testing, optimization loop                                                                                         |
| Script writing research        | `docs/research/short-video-script-writing-best-practices.md` (L2) | 15+ sources — psychological retention engines, hook formulas                                                                                         |
| Multi-video splitting research | `docs/research/multi-video-splitting-best-practices.md` (L2)      | 15 sources — TikTok algorithm analysis, episode linking                                                                                              |
| Article pipeline research      | `docs/research/china-ai-article-pipeline-2026.md` (L2)            | Content strategy, widget design, SEO                                                                                                                 |
