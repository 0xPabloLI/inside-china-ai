# China AI News — Video Production Runbook

> The **workflow steps** (research → write scene-data → run pipeline → thumbnail → quality check) live in the `short-video-pipeline` skill. This document covers project-specific content: content standards, best practices, publishing strategy, and file locations.

## Skill Loading Matrix（按任务类型，非互斥）

| 任务                                      | 加载的 Skill                                          | 用途                                                                                                                                                                                                                          |
| ----------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 写 scene-data / 跑管线 / 发布             | `short-video-pipeline` + `brand-system`               | 管线流程 + 品牌一致性                                                                                                                                                                                                         |
| 改 `remotion/src/` React 组件代码         | `remotion-markup`（主入口 `remotion-best-practices`） | Remotion API 最佳实践：`Interactive.Div` 结构、`@remotion/media` 组件、`@remotion/transitions` 转场、`@remotion/rough-notation` 文本标注、`@remotion/effects` 视觉效果、`perceptual-scale` 动画、`calculateMetadata` 动态时长 |
| 改视频模板视觉设计（间距/排版/层次/动画） | `impeccable`                                          | `critique` 审查问题，`layout` 修间距，`typeset` 修字体，`polish` 做最终打磨                                                                                                                                                   |
| 新建场景模板                              | `frontend-design`                                     | 选择美学方向                                                                                                                                                                                                                  |

> **`remotion-markup` vs `impeccable` 分工**：`remotion-markup` 管"Remotion 代码怎么写"（API 正确用法、组件结构、转场模式、动画 timing）；`impeccable` 管"画面该怎么排"（间距节奏、视觉层次、动画多样性、可读性、AI slop 检测）。改 `remotion/src/` 时两个都加载——先 `remotion-markup` 确保 API 正确，再 `impeccable` 确保视觉质量。

## Best Practices

### Duration

**DEFAULT: 30–40s** (user decision 2026-12-03); a single-point news item may use the **20–28s short news cut** (user decision 2026-12-18, #1879); a 45–70s long cut needs `scenePlan.reason`. Never exceed 70s (TikTok cap, `verify-video --tiktok`). Tier table, exact `scenePlan` declarations and writing gates: `docs/content-pipeline.md` → 旁白语速预算；evidence: `docs/research/short-form-video-length-tiers-2026-12.md`.

### Hook-First Design

The first 3 seconds determine 70% of completion rate; the hook segment itself targets 4.5–5s (`docs/content-pipeline.md` → hook 时长口径). Rules:

- **First frame**: visually striking — bold text, breaking news badge, or large number
- **First sentence**: must deliver the core hook, not a setup
- **No slow fades** on the hook scene — start at full impact
- **No logo-only open** — the brand comes at the CTA, not the opener

#### First Frame Best Practices (TikTok / YouTube Shorts / Reels)

| Principle              | Rule                                                                       | Why                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ---------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **One core message**   | First frame conveys ONE number/word/claim, not a menu                      | Users scroll at ~1 per second; multi-item frames read as "too much work"                                                                                                                                                                                                                                                                                                                                                                       |
| **Text ≥ 48px**        | Readability tier 48px (metadata 40px) on a 1080×1920 canvas; titles ≥ 60px | 48px is the platform must-read line (4.4% of frame width) and the minimum `preferredSize` a copy-class field may declare (`READABILITY_TIERS` in `lib/text-slots.mjs`, raised to this by #688). It is not a hard render floor: `TextGate`'s shrink ladder may still step a field down to its `minSize` (copy 35 / metadata 29) when the copy does not fit, and cancels the render if it cannot fit even there — so write copy that fits at 48. |
| **Upper 2/3 rule**     | Critical content above y=1206 (safe-zone bottom edge)                      | Below y=1206 sits the subtitle lane (y=1336–1520, two lines) + TikTok caption UI (measured top y≈1676)                                                                                                                                                                                                                                                                                                                                         |
| **No dead space**      | Fill the full 1920px height — no > 200px gaps                              | Blank zones signal "no content" → scroll past                                                                                                                                                                                                                                                                                                                                                                                                  |
| **Bold color blocks**  | Use solid-color areas (not gradients) for contrast                         | Gradients compress poorly at thumbnail size; solid blocks pop                                                                                                                                                                                                                                                                                                                                                                                  |
| **Asymmetric layout**  | Offset the main element left or right of center                            | Centered layouts read as "AI-generated"; asymmetry feels human-designed                                                                                                                                                                                                                                                                                                                                                                        |
| **Scan line / motion** | Subtle continuous animation (scan sweep, pulse)                            | A static frame in autoplay feed looks like a still image, not a video                                                                                                                                                                                                                                                                                                                                                                          |
| **Max 2 stat cards**   | Don't stack 3+ data points on the hook frame                               | Users can't parse 3+ numbers in 1 second; 2 is the limit                                                                                                                                                                                                                                                                                                                                                                                       |

**Standard hook template**: Scene 1 MUST use the shared HookScene opening card (`remotion/src/scenes/HookScene.tsx`) — fixed skeleton (badge → subject → focal → stats/source in the `HookScene.tsx` `HOOK_BANDS` grid; sizes from `lib/text-slots.mjs`), two focal variants (number-led `bigNumber` / claim-led `hookText`+`revealText`). The focal is mandatory and exclusive, enforced FAIL-level by `checkHookContract`. Data contract in the HookScene docblock (spec: `docs/archive/spec-hook-opening-card.md`). The claim or number renders on frame 1 with no animation delay — the thumbnail itself must carry the hook.

### Silent Autoplay

85% of social media videos start muted. The video must be compelling without sound:

- Burned-in subtitles on all scenes except CTA (hook scene now included)
- Visual data anchors (big numbers, colored bars) that convey meaning without audio
- If the hook only makes sense with sound, rework it

#### Subtitle Best Practices

Subtitle spec (font, color, position, timing, ASS style line) lives in `docs/brand-system.md` → Subtitle Specification. Two single sources back it: the look (colour pair, family/weight, stroke, glyph spacing) in `lib/subtitles/style-tokens.mjs` — brand/text hexes from `lib/video-palette.mjs`, shared with the composition — and size/alignment/margins in `SUBTITLE_LANE` (`lib/safe-zones.mjs`); never hardcode either.

### Pacing

- Scene changes every 6-12 seconds (attention drops after 12s without visual change)
- Within each scene, CSS animations provide staggered visual reveals
- TTS internal pauses capped at **250 ms** (head/tail silence preserved) by `lib/tts/silence-trim.mjs` on the production engine (#786); the old `silenceremove` (pauses >0.25s → 0.08s) is retired — it also trimmed the trailing silence

### Audio

- TTS at full volume
- BGM off by default (TikTok/Reels auto-add their own). Enable with `--bgm` flag: procedural cyber-ambient with an 8% bed gain (`DEFAULT_BGM_VOLUME` in `lib/post-process.mjs`), fades in 2s, fades out last 3s
- All audio 192k AAC, 44100Hz
- External source sound (#1525 / #1560; defaults raised 2026-12-27): an evidence video with an audio track keeps its own sound as a whole-scene background bed by default — `audioMode: "source"`, `volume: 0.5` (≈ −6 dB), `duckUnderNarration: true`, `duckLevel: 0.7` (effective 0.35 ≈ −9 dB combined in scenes that carry narration; scenes without a TTS track stay at 0.5). The 2026-12-27 raise responds to voice-only cuts where the 0.26 bed was nearly inaudible under narration; narration loudness itself is unchanged. Ducking is scene-level: while a scene has a TTS track, the whole scene stays ducked (pauses included). Omit `audioIn` / `audioOut` for the whole scene, or author them (scene-relative seconds; `audioFadeIn` / `audioFadeOut` default 0.3s) when only part of the clip should be heard. An authored positive `volume` is honoured as written; keep the effective gain (`volume × duckLevel`) ≥ `0.2` (≈ −14 dB): packs created on/after 2026-12-23 FAIL preflight below that floor. When the source track contains speech or lyrics, lower the duck (still keeping the effective gain ≥ `0.2`) or set `duckUnderNarration: false` on the scene where the source sound is itself the evidence (e.g. dubbing/BGM demos). `"silent-by-design"` is only for clips with no audio track or a track that truly must stay muted; preflight FAILS a pack created on/after 2026-12-20 when a real track is muted and keeps the WARN for older packs, unless the mute is a reviewed `meta.evidenceAudioExemptions` entry. `volume: 0` in source mode only warns because the renderer materialises 0.5; a source with no audio stream passes with that fact recorded. Download manual official mp4s with `node scripts/short-video/fetch-video-asset.mjs --content <slug> --url <mp4-url> --out assets/<name>.mp4 [--referer <page-url>]` so the audio track is measured on arrival. The gain/window is a per-frame gate in the Remotion mix, not a separate ffmpeg pass; no stem separation, so a mixed dialogue+music track ducks as a whole.

### Mobile-First Vertical (9:16)

**Resolution: 1080×1920.** This is the universal vertical format:

- TikTok: 1080×1920 (9:16), 5-10min max
- YouTube Shorts: 1080×1920 (9:16), 3min max
- Instagram Reels: 1080×1920 (9:16), 90s max

**Design rules for vertical:**

- Content flows top-to-bottom in a natural reading order
- Never put critical info below y=1206 (`1920 − SAFE_ZONES.bottom`): the burned-subtitle lane (y=1336–1520, two lines reserved since `#230`) and TikTok caption UI live there — see Layout Safety in `docs/brand-system.md`
- Use absolute positioning with explicit `top:` values — not flex centering (which can shift with dynamic content)
- Test at thumbnail size: if text is unreadable at 240×426 (1/4 scale), it's too small

### Cloud GPU Batch-Running

> 批量经验（启动开销摊销、结果尽早落盘、失败隔离，Modal/Kaggle/Colab 通用）：`docs/research/cloud-gpu-options.md` → "Batch-Running 经验"。

## Pipeline Execution (#225)

- **Step 0.2 CDP hard gate**（2026-09-09）: `main.mjs` 的第一步是 `lib/cdp-preflight.mjs` 的 `ensureCdpOrExit()`——探测 `localhost:3456/targets`；不通则自动拉起 `skills/web-access/scripts/cdp-proxy.mjs`（detached，日志 `output/cdp-proxy.log`）并轮询 ≤12s；仍不通 `process.exit(1)`。**禁止降级**：CDP 不可用时产出无背景媒体的视频（2026-09-08/09 事故），宁可早失败。代理通但 Chrome 调试端口（9222）不可达时给出用户操作指引——Agent 永远不代替用户重启 Chrome（AGENTS.md 守卫）。
- **Step 0.3 ASR hard gate**（2026-10-09, #418）: CDP 门禁之后立即跑 `lib/asr-preflight.mjs` 的 `ensureAsrOrExit()`——whisper.cpp cli 或 ggml 模型缺失即 `process.exit(1)`，打印缺失路径与修复指引。此前缺模型的唯一信号是 `transcribeVideo` 的 warn + null，而质检门禁的 ASR 腿按 INFRA 关闭（#415 ①）发生在远程 GPU TTS 批次**之后**——本门禁把同一判决移到烧钱之前。两个显式 opt-out 降级为 warning 并打印原因：`TTS_QUALITY_ALLOW_NO_ASR=1`（渲染未校验）、`TTS_SKIP_QUALITY_GATE=1`（整门禁关闭）。
- **Step 0.4 ASS 烧录 hard gate**（2026-10-12, #394）: ASR 门禁之后跑 `lib/ffmpeg-preflight.mjs` 的 `ensureAssBurnOrExit()`——有旁白（任一 scene 带 `voiceover`/`ttsText`）就必须确认烧字幕的二进制带 libass，否则 `process.exit(1)`。判据是**管线真正消费的那个二进制**（`post-process.mjs` 导出的 `FFMPEG_FULL`，即 `/opt/homebrew/opt/ffmpeg-full/bin/ffmpeg`）的 `-filters` 列表里有 `ass` 行；PATH 上的 ffmpeg 合法地没有 libass，探测 PATH 会「通过」而烧录照旧失败（`ffmpeg -h filter=ass` 在无 libass 时也返回 0，实测 2026-10-12——filter 列表是唯一可靠判据）。2026-10-04 事故：管线烧完 TTS + 整段 Remotion 渲染，最后死在字幕烧录上（#394）。纯视觉 run（无旁白）无需烧字幕 → 记 N/A 直接放行。
- **并行轨**：`main.mjs` 媒体轨（Step 1.5a evidence captures → 1.5 sourcing → 1.5c media-patch → 1.5b upscale → 1.5d B-roll，`lib/media-track.mjs`）与语音轨（Step 1 TTS）由 `profiler.runParallel`（`Promise.allSettled`）并发跑，join 后过 1.6 media gate 再进字幕/渲染/verify。数据依赖：媒体轨只写 scene 媒体字段、TTS 只读 scene 文本——无共享可变状态。失败语义不变：媒体轨每阶段 warn 不阻塞；TTS 失败仍中止管线。每条轨道的 span 在自身 settle 时收尾，summary 标 `[parallel]` 的即这两条轨道级 span；`step-1.5*` 子步骤与父 span 同样重叠（不标注）——两类重叠里的百分比只作单行读数，不相加。
- **步骤耗时 profile**：每次 run 结束（含失败路径）自动写 `output/<pipelineId>/profile-<version>.json`（另有稳定名 `last-profile.json`），并在末尾打印按耗时排序的 summary；失败时未结束 step 记 `unfinished: true`。管线提速决策以 profile 证据为准。
- **sourcing run 级短路（#228）**：同一内容包 claims 未变时，第二轮起跳过整个 Step 1.5 sourcing（zhipu-valuation 实测该步占单轮 96% 墙钟）。判据是 `output/<slug>/sourcing-state.json` 里的 search plan 摘要（`buildQueryGroups` 的 keyword groups + `claimSceneId` + zh pool）与当前 scenes 一致，且 `media-patch.json` 仍在、所有 assigned 文件的磁盘副本都在；跳过时 1.5c 照常应用补丁，1.6 media gate 仍把关。`assetNeed` / `searchHints` / 派生 claim 的口播改动、补丁缺失、assigned 文件被删都会回落全量 sourcing。外网候选需要刷新时用 `SHORT_VIDEO_FORCE_SOURCING=1` 强制重搜（不清状态，下一轮仍可短路）。诊断：`node scripts/short-video/sourcing-state.mjs --content <slug>`。
- **TTS 缓存**（#198；#423 候选/已批准信任边界）：scene 音频按 `(engine, engine.info, text)` 键跨 run 复用，forced alignment 按 `(text + 音频字节)` 签名复用（ttsText 变化会触发重对齐）；`TTS_NO_CACHE=1` 强制冷跑（重生成全部音频）。只有**已批准**（`scene-N.tts-meta.json`：过了完整质检链、`metaVersion` 当前、绑定音频 sha256 字节摘要）才跳过 GPU；磁盘上存在但未最终验收的 take（质检失败、ASR 不可用、`TTS_SKIP_QUALITY_GATE=1`、旧格式 meta）记为**候选**（`scene-N.tts-candidate.json`），下一轮走本地 ASR 复检（不重生成），通过后原子晋级。首轮生成直写 `audio/`（只生成无可用 take 的场次，且引擎身份/工作目录就在该路径上）；自愈 reroll 与 pacing 补偿轮改写 per-run staging，只有被接受的 take 才晋级——失败 take 不会覆盖既有音频。硬阻断（acoustic/pacing/infra）语义不变。
- **Hook take audition（#1654，默认关闭）**：`HOOK_AUDITION=1` 时，pending hook 在同一次 TTS batch 里生成 `HOOK_AUDITION_TAKES` 条 clone（默认 4，clamp 2–8），按 LRA/crest/duration 排序后只把 winner 复制回 `scene-<id>`（保留引擎扩展名）并进原 Quality Gate；输家移入 `audio/_hook_audition/<scene>-<runId>/`，不写 cache sidecar。approved/candidate hook 不重跑；测量失败回退第 1 条，整个 batch 无音频才补一次单条生成。**未设置时路径与旧版逐字节相同**——默认保持关闭：2026-12-01 的三条 take 盲听只验证了排序方向（C 胜出），n=1 且 scorer 看不到词级重音，不构成「通过真人偏好校准」；默认是否打开是单独产品决定（`docs/research/take-audition-2026-12.md` §10）。
- **TTS 识别方差（#689）**：门禁承认四类“听写形态差”证据，但仍以 expected 行为准——（1）相邻 2/3 个 ASR token 的无空格拼接恰好等于某个 expected token（`Deep Seek` → `deepseek`；宽 3 覆盖 `sing a pore` → `singapore`），expected 行本身即声明，不要求词典；（2）含字母的连字符 expected 词被 ASR 合并（`re-run` → `rerun`；纯数字 `3-5` 不合并，`3-5` ≠ `35`）；（3）near-miss 只对 protected name 生效：`meta.keyEntities` 中且**本集脚本确实出现**的名字，或脚本里的结构性专名（首字母后含大写、字母+数字单词、全大写缩写如 `LIBERO`/`PEAR`），约束为长度 ≥6、长度差 [-2,+1]、共同前缀 ≥ max(5,len-2)、候选不得是严格前缀、编辑距离 ≤2；（4）phonetic near-miss（2026-12-30）：上述 protected name 长度 ≥4 时再按辅音骨架（`ph→f`、`ch→k`、`sh→s`、`gn→n`、去元音并合并连续重复辅音）匹配，长度差 ≤4 且非严格前缀即可认作同名听写变体（`PhysAlign`→`Fisiline`、`PhysUniBench`→`Fizzuni Bench`、`LIBERO`→`Libro`、`PEAR`→`Pierre`）。严格前缀（`DeepSee`）、缺半词（`Deep`）、未声明小写词与错前缀 join（`Deep Sink`）仍失败。句尾小数带句号（`24.31.`）按普通十进制展开，不再因标点被正则漏掉而误报缺词。证据 join 在 similarity 分母折叠为一个 ASR unit，额外/幻觉词仍逐个计数；命中只写 `Recognition variance [split|near-miss|phonetic|merged]` 警告（失败 take 的日志也会打印），不改变 issues/硬阻断。`main.mjs` 与 `rerender-full.mjs` 都把 `meta.keyEntities` 传给门禁；**trim 回读（#827）同样带上该词典**——`generateTTSWithEngine` → `finalizeTtsResults` → `runForcedAlignment` → `runAlignmentGuards` → `verifyTrimmedTake` 逐层透传，`main.mjs` 的 realign 修复点（Gate 1）与 `realign-render.mjs` 一并传入（Step 6 曾有一处，随 #818 删除——`subtitle-alignment` 不可自修，见 `lib/verify-retry.mjs` 的不可重试集合）。此前 trim 回读不带词典：声明过的小写品牌被 ASR 听成 near-miss 时会判 truncation、拒切尾部静音（fail-safe，只是少裁一段尾音）；现在回读拿到同一份 `keyEntities`（该词典是当前唯一会改变裁决的 option，其余门禁 option 走各自默认值）。
- **长任务执行方式**：asset sourcing 全量 40+ 分钟，Agent 会话里**不要前台 `bash` 跑**（工具超时会杀进程）——用 `nohup ... > log 2>&1 &` 后台运行 + 轮询日志；搜索缓存已改为逐次增量落盘（见故障模式表），进程被杀也保留已完成搜索。
- **Detached production queue（2026-12-23 用户规则；2026-12-30 失败闭环加固）**：整条串行队列用 `nohup node scripts/short-video/prod-queue.mjs --content <slug> --content <slug2> > /tmp/prod-queue-$(date +%Y%m%d-%H%M%S).log 2>&1 < /dev/null &` 启动；它是唯一生产入口，子进程环境强制移除 `TTS_ENGINE` / `TTS_ALLOW_LOCAL`，按默认云链 `CosyVoice3-Kaggle-CUDA → Colab → Modal` 跑。状态落 `scripts/short-video/output/prod-queue-status.json`，每条日志在 `output/<slug>/production/prod-<queueId>.log`；单条失败继续下一条。main 失败先分类：deterministic 内容门（`TTS_ACOUSTIC_HARD_BLOCK`、pacing block、post-render verify FAIL、`TextFitError`）不烧二次 GPU，必须改内容包→`verify-video --pre`→重新入队；网络/云 provider 等 transient 失败按 30s 指数退避自动重试一次（`lib/queue-retry.mjs`）。main 绿灯但飞书未落账时，队列内按 2s/8s 退避重试两次；若遇到 lark-cli 代理 token 过期（code 99991663，长进程内无法刷新），立即停止同环境重试，写 `output/pending-deliveries.json` 并把 item 标为 `pending_delivery`。此时必须在**新的 tool call**里执行 `FEISHU_DELIVERY=auto FEISHU_DELIVERY_AS=user FEISHU_DELIVERY_REQUIRED=0 node scripts/short-video/deliver-pending.mjs --force [--content <slug>] [--run <runId>]`，用新 token 补发并自动回写 pending ledger / queue status（失败按 60s 起指数退避记录 `nextRetryAt`）。完成判据：`prod-queue-status.json` 的 `status` 为 `completed`，或为 `completed_with_failures` 且每条失败原因已记录；`pending_delivery` 未清空不算交付完成。

### 多管线并行运行（#273）

2026-09-12 制作 4 集系列时并行跑 4 个 `main.mjs` 的实测结论（完整经验见 issue #273）。

**最优策略（默认）——先串行建立缓存，再并行吃缓存**：

```bash
# Step 1: 串行跑第一集（建立 asset cache，TTS 也完整跑一遍）
node scripts/short-video/main.mjs --content series/pt1
# Step 2: 其余各集并行（asset cache 命中跳过 sourcing；TTS 各内容独立仍需生成）
node scripts/short-video/main.mjs --content series/pt2 &
node scripts/short-video/main.mjs --content series/pt3 &
node scripts/short-video/main.mjs --content series/pt4 &
```

**各阶段并行安全性**：

| 阶段                       | 能否并行      | 依据                                                                                               |
| -------------------------- | ------------- | -------------------------------------------------------------------------------------------------- |
| TTS（Kaggle）              | ✅            | kernel slug 从 content id 派生（#267），互不覆盖；免费档单 GPU 会话自动排队（#250 的 QUEUED 预算） |
| CDP 搜索（asset sourcing） | ✅（#273 起） | proxy 内置并发守卫（见下），不再要求串行                                                           |
| Remotion 渲染 / 本地 VLM   | ⚠️ 争资源     | 可并行但抢 CPU/GPU，建议 ≤2 并发                                                                   |
| Asset cache                | ⚠️ 首次串行   | 逐次增量落盘，并发写同一关键词有竞争；先串行跑一集可建立缓存                                       |

**CDP proxy 并发守卫（#273 P0.2）**：`skills/web-access/scripts/cdp-proxy.mjs` 用 `lib` 侧调度器限制在飞浏览器操作数，超出排队，排队超限或超时以 **503** 拒绝（`code: CDP_PROXY_QUEUE_FULL` / `CDP_PROXY_QUEUE_TIMEOUT`），而不是把压力推给单个 Chrome（2026-09-12 四管线并行曾把 proxy 压到 SIGTERM，所有管线的 CDP 源同时失效）。同一 tab（target）的被占用期间，针对它的请求排队而不是交错导航状态。`cdp-client.mjs` 把这两个 503 映射为 `RateLimitedSkipError`——调用方按「本源暂时耗尽，走 fallback 链」处理，**不要当成源永久失效**。参数：`CDP_PROXY_MAX_CONCURRENCY`（默认 3）、`CDP_PROXY_MAX_QUEUED`（默认 8）、`CDP_PROXY_QUEUE_TIMEOUT_MS`（默认 30000）；`/health` 会带 `scheduler` 统计。

### 双轨朗读文本（TTS spoken vs display）

用户决策（2026-09-09）：**朗读可以改写，字幕/画面必须保持原文**。实现为三字段契约（`lib/normalize-tts-text.mjs`）：

- `scene.voiceover` — 显示轨，永不被改写。字幕、审查、文章都用它。
- `scene.voiceoverTts` — 内容生产时**手工标注的朗读形式**（语义在源头确定："0910" 是日期还是门牌号只有作者知道）。优先于规则。
- `scene.ttsText` / `scene.ttsReplacements` — Step 0.6 兜底产物：正则规则（版本号/小数/日期）派生朗读形式并记录 `{original, spoken[]}` 替换对。**不写回 voiceover**。

数据流：TTS manifest 与 forced alignment（text-align.py）读 `ttsText`（wav2vec2 词典无数字 token，必须用朗读形式才能对齐）；`lib/subtitles/restore-tokens.mjs` 在对齐结果落盘前把 spoken 词序列按**整空白 token** 映射回 `original` 显示 token。字幕因此显示 "V4.1 / 0910"，朗读读 "V four point one / September tenth"。

**还原契约（#753）**：改写与还原共用同一边界原语（`TOKEN_HEAD` / `TOKEN_SUFFIX` / `TOKEN_END` / `TOKEN_END_NO_UNIT`），复合词整体改写、整体还原 —— `V3.2-Speciale` 记录的是一条 `V3.2-Speciale → [V, three, point, two-Speciale]`，而不是只改前半段；只改前半段会让口头词与 `-Speciale` 粘成一个 token，从此永远还原不回去（这正是 "GPT-5.6" 被烧成 "GPT-five" 的成因）。匹配顺序统一走 `orderReplacements`（最长 run 优先），静态检查与运行时还原共用同一实现，否则 `2` 会抢走 `2030` 的 `two`。

`restore-tokens` 自身仍是软失败（匹配不上保留 spoken），**但渲染边界不再容忍它**：`lib/subtitles/dual-track.mjs#assertDualTrackRestorable` 在写 `.ass` 之前做三重检查 —— 静态（每条 replacement 必须能在本场景自己的 `ttsText` 里被消费）、动态（还原后的 timing 不得残留 spoken run）与词数守恒（`#817`：`ttsText` 的有效词 token 数必须等于 `voiceover` 的词数加上各 replacement 的净增减，还原后的 timing 展开词数必须等于 `voiceover`；这两条能抓住「规则吞掉/重复一个替换对之外的词」这类前两条全静默的丢词缺陷），任一不满足即抛错，`generateSubtitles` / `regenerateSubtitles` 及各条 `.ass` 直写路径（`main.mjs` Step 4/6、`render-only`、`realign-render`、`rerender-full`）都已接上。无法映射的场景在 Step 0.6 按**场景**回退到显示轨并 warn（整包回退会让一行坏文本关掉全片归一化）；`voiceoverTts` 作者手写轨的词数漂移只 warn 不阻断（作者拥有该行）。纯 cue 场景（无 voiceover 文本）必须显式传 `skipDualTrackCheck: true`，漏传 `scenes` 会直接报错而不是静默放行。

### 字幕最短显示时长（0.8s）是目标而非门禁（#1228）

`MIN_DURATION` 只在语流有间隙时成立：`layoutCues` 把每页结束时间夹在「下一页起点 − 2 帧」的天花板内，连续朗读时 1–2 词的页物理上停不满 0.8s。**不要把 under-0.8s 条数当回归门**；有效信号是**最短页 <0.25s** 或 **under-0.5s 占比 >10%**，出现时先降 TTS 语速（目标 ≤2.8 词/秒）或缩短句长，不放宽 `MIN_DURATION`（2026-11-11 裁决）。机制推导、三包实测与软限扫描见 [`research/subtitle-min-duration-68px.md`](research/subtitle-min-duration-68px.md)。

### 已知故障模式与固化措施（2026-09-08/09 修复清单）

修复固化在代码与本文档，不依赖会话记忆。回归时按表定位。

| #   | 故障                                                                                                                                               | 固化位置                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | HookScene `<Circle>` 遮住 bigNumber                                                                                                                | `remotion/src/components/shared.ts` ANNOTATION.circle（strokeWidth:3 + padding）；HookScene 显式传参                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 2   | TTS 读错版本号/小数/日期（"V four [停] one"）                                                                                                      | 双轨文本（上文节）+ `lib/normalize-tts-text.mjs` + kernel 前端限制认知                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 2b  | 连字符/斜杠复合词只改前半段 → 口语形烧进成片字幕（"GPT-5.6" → "GPT-five"）                                                                         | `#753`：整 token 边界原语（复合词整体改写）+ `lib/subtitles/dual-track.mjs` 静态/动态不变量 + 渲染边界 fail-closed（上文「还原契约」）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 2c  | 规则吞掉/重复 replacement 之外的一个词 → 还原后字幕少/多一个词（"Submit by 0910." → "Submit 0910."），前三条不变量全静默                           | `#817`：`dual-track.mjs` 词数守恒（静态 + 还原后动态）+ Step 0.6 单场景回退（上文「还原契约」）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 3   | sourcing 跳过所有 assetNeed 场景                                                                                                                   | `lib/claim-keywords.mjs` skipsMediaSourcing 的 `&& !scene.assetNeed` 守卫                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 4   | TTS prosody/speed 偏离认可基线                                                                                                                     | adapter 默认 `prosody:null`+无 speed，`TTS_PROSODY=1` opt-in；kernel `torch.manual_seed(20260907)`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 5   | 重叠字幕 chunk 被丢弃                                                                                                                              | `text-align.py` group_chunks 重叠合并（never `continue`）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 7   | media-patch.json 缺 `type` 字段 → 图片被当视频加载                                                                                                 | 每个条目必须 `"type":"image"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | "video"`；`remotion/src/components/MediaBackground.tsx:206` 按 type 分派 |
| 8   | 亮背景图透过 overlay 进右侧安全区                                                                                                                  | media-patch 条目加 `"overlay":0.88`（亮图/图表类）；frame analysis 右安全区阈值                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 9   | sourcing 被杀后搜索缓存全丢（"0 entries loaded"）                                                                                                  | `lib/asset-sourcer.mjs` 5 处搜索后立即 `saveSearchResultsCache()` 增量落盘                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 10  | Kaggle kernel 每次全量下载模型（10+ min）                                                                                                          | kernel metadata `dataset_sources` 含 `xPabloLI/cosyvoice3-model`；kernel 先查 `/kaggle/input/cosyvoice3-model/cosyvoice3.yaml` 再 symlink，HF 下载仅作 fallback                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 10b | kernel 冷启动把 wetext 的 21 分钟下载算进推理预算（10 场景作业只剩 154s 余量，必撞 1800s 内层超时）                                                | `dataset_sources` 含 `xPabloLI/cosyvoice3-wetext`；kernel 先把快照落到 `~/.cache/modelscope/hub/pengzhendong/wetext`，再把 `wetext==0.0.4` 内的那一次 `snapshot_download("pengzhendong/wetext")` 短路到本地；加载/合成预算分开计（`Loaded in` 为分界），子进程输出流式落日志，超时也能看出死在哪一阶段（#804）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 11  | CDP 中途才检查/静默降级                                                                                                                            | Step 0.2 CDP hard gate（上文节）；asset-sourcer CDP 不可用即 `process.exit(1)`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 11b | ASR 模型缺失要烧完 TTS 批次才发现（warn + null 不算门禁）                                                                                          | Step 0.3 ASR hard gate（上文节，`lib/asr-preflight.mjs`）；质检 ASR 腿 INFRA fail-closed（#415 ①）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 11c | 烧完 TTS + Remotion 才死在字幕烧录（ffmpeg 无 libass）                                                                                             | Step 0.4 ASS hard gate（上文节，`lib/ffmpeg-preflight.mjs`）；探测 `post-process.mjs` 消费的 `FFMPEG_FULL` 的 `-filters`，有旁白即 fail-closed（#394）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 11d | `export HF_HUB_OFFLINE=0` 想拉权重却被硬编码 flag 静默覆盖                                                                                         | 三处 TTS/对齐 spawn（F5 / CosyVoice3-MLX / 对齐）统一走 `lib/tts/offline-env.mjs`：默认离线、显式 env 优先（`TRANSFORMERS_OFFLINE` 只对 transformers 消费者生效，两值冲突时 `HF_HUB_OFFLINE` 优先）。其中**真正从 HF 缓存取权重的两处**（F5 的 vocos、对齐的 wav2vec2）缺缓存时打印缺失模型与一次性拉取命令；CV3 的权重在本地 `--model-dir`，其唯一 HF 依赖（S3TokenizerV3）由 spawn 前的 `ensureS3Tokenizer()` 单独报错（#394）                                                                                                                                                                                                                                                                                                                                                                                      |
| 12  | CosyVoice3-Kaggle 偶发印度口音/音素拖长/WPM骤降                                                                                                    | Kaggle 环境固化（`onnxruntime-gpu==1.20.0` + commit `074ca6d`）+ 四维 Prompt 规范（Persona+美音+情绪+节奏）+ TTS Quality Gate 自愈（#234）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 13  | TTS Quality Gate 版本号/小数 Token 错配导致相似度假阳性扣分                                                                                        | `quality-gate.mjs` 实现 `buildExpandedAsrTokenSet` 及 `point` 音素桥接映射，实现 100% 语义匹配 (#234)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 14  | MRL-3 帧审计 final frame 提取越界误报 FAIL                                                                                                         | `verify-remotion-frames.mjs` ffprobe 实测帧数 clamp lastFrame（scheduleTotalFrames 按预算算，TTS 音频短于预算时渲染帧数更少；4d6ebd4）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 15  | Agent 嫌 f5-mlx 慢自行降级 edge-tts（声音机械）                                                                                                    | `lib/tts/registry.mjs` PRIORITY 收敛为 CUDA-only（kaggle → colab → modal，随后 fail closed）；MLX / F5 / edge / say 仅 TTS_ENGINE 人工指定，F5 需 `TTS_ALLOW_LOCAL=1`，edge/say 需 `TTS_ALLOW_TEMPLATE_VOICE=1`（2026-12-06）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 16  | yt-dlp 读 YouTube cookie 触发 Keychain 弹窗，无人值守时挂到 120s timeout                                                                           | 全部调用点走 `lib/ytdlp-guard.mjs` 的 `ytdlpCookieSource()`：**firefox 明文 cookie 库，不经过 Keychain，无弹窗**。逃生舱 `YTDLP_FIREFOX_PROFILE`（#328）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 17  | yt-dlp 自选 firefox profile 选到空库 → search 静默 0 结果                                                                                          | 同一 resolver **固定 profile 绝对路径**，按「Install 级 Default → Profile 级 Default → 其余」排序候选并跳过空 `cookies.sqlite`（#328）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 18  | 小写 `http_proxy` 没进 ffmpeg 子进程 → `--download-sections` 段直连、CDN 超时（`ffmpeg exited with code 196`）                                     | `lib/ytdlp-guard.mjs#ytdlpProxyEnv()` 展开进两处 ffmpeg 委派 spawn 的子进程 env（`asset-sourcer.downloadYtdlp` / `video-downloaders.downloadYtdlpAdapter`），不再依赖上游 FFmpegFD 的 `--proxy` 注入；真实 yt-dlp → stub ffmpeg 探针守最后一跳（#329，需本机有 yt-dlp；无该二进制时 skip）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 18b | 系统代理只有 SOCKS → ffmpeg 段仍走直连                                                                                                             | 上游硬限（2026-09-25 裁决，不造 SOCKS→HTTP 桥）：`resolveYtdlpProxy` 每进程一次性 warn，点名 SOCKS 端点并提示改用 `http_proxy` 的 HTTP 出口；`parseScutilProxy` 为该判决暴露 `SOCKS` 条目（#329；原先那层 `host:port` 字符串包装 `parseMacSystemProxy` 已在 #1064 随最后一个调用者一起删除）。哪个端口在代理由 `scripts/lib/proxy-port.mjs` 的逐端口探针决定，不看 `<Proto>Enable`（#1064）                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 18c | 小写 `http_proxy`（或大写 `HTTP_PROXY`/`https_proxy`/`HTTPS_PROXY`）本身是 SOCKS URL → ffmpeg 段不经过该代理（失败或退回直连），运行看起来走了代理 | 同一判决的第二条触发路径（#978）：`resolveYtdlpProxy` 在两条 env 分支上识别 `socks`/`socks4`/`socks4a`/`socks5`/`socks5h` scheme（斜杠数容错）并每进程一次性 warn，点名**实际生效的那个变量**（大写分支按 `https_proxy > HTTP_PROXY > HTTPS_PROXY` 的优先级归因）。端点采用**默认不打印**策略——值里出现 `@` 即打 `<credentials-redacted proxy URL>`，只有在无 `@`、无路径、无空白、长度 ≤300 且 host 是 IPv4/IPv6/`localhost`/纯字母点分域名时才打印 `host[:port]`；纯字母 `username.password` 与 `proxy.corp` 形状不可区分，属已知窄交易。去重槽与 18b 独立。路由不变（不改写成 HTTP 代理出口、不造 SOCKS→HTTP 桥）。实测 ffmpeg 8.1.2（真监听器 + 真源站）：`http_proxy=http://<listener>` 产生 1 次 accept、源站 0 命中；`socks5://` 与 `socks5h://` 均 0 次 accept、源站各命中 1 次 ⇒ SOCKS scheme 被绕过而非尝试 |

## Content Standards

- **Information density**: every scene delivers a concrete fact or insight, not filler
- **Causal flow**: scenes build on each other — cause → effect → implication
- **Source attribution**: mention sources in voiceover ("Bloomberg reported...", "Liang said...")
- **No clickbait**: hooks are factual but dramatic, not misleading
- **English voiceover**: global audience. Chinese names romanized.

## Brand Voice

- **Tone**: Intelligence briefing. Authoritative, fast, no fluff.
- **Pace**: CosyVoice3-Kaggle-CUDA (default cloud chain; cloned voice + emotion instruct, speed=1.0). Fallback engines below.
- **Visual**: Cyber Intelligence Briefing — dark ground with a corner glow; no grid or scanline texture (#1215)
- **Colors**: Consistent entity-color mapping across all videos. Amber `#f59e0b` used for key data highlights (Hook scene big numbers) and CTA prompts (FOLLOW FOR MORE — the standard end-card action) for maximum visibility on dark backgrounds. White text uses `#f5f5f5` (not pure `#ffffff`) to reduce dark-mode glare.

## TTS Engine Configuration

> **Environment pins (#231)**: local `~/.video-tts-env` reproduce with
> `pip install -r scripts/short-video/requirements-tts-local.txt`
> (torch 2.9.0 / torchaudio 2.9.0 / torchvision 0.24.0 — the 2026-09-08
> wav2vec2 alignment crash came from drift). Remotion renders need **arm64
> Node ≥ 22** (`.nvmrc`; x64 Node lacks the @rspack arm64 binding).
> Kaggle offline installs: build the wheels dataset once with
> `scripts/short-video/kaggle/build-wheels-dataset.sh` and attach
> `xpabloli/cosyvoice3-wheels` in the kernel metadata — the kernel then
> installs via `pip --no-index --find-links` and skips the ~10min online
> install + drift risk (no mount → online path unchanged). The pins in that
> kernel track the image's interpreter — Kaggle moved to Python 3.13
> (2026-10), and a pin with no cp313 wheel kills the run during the
> dependency install, before any inference. The kernel file is the single
> source for which versions those are and why.
>
> **Preinstalled environment (#1520)**: `xpabloli/cosyvoice3-site-packages`
> carries that wheelhouse already installed, so a cold kernel can skip the
> 211–309s `pip install` entirely. The kernel compares the mounted
> `manifest.json` with `scripts/short-video/kaggle/site-packages-manifest.json`
> (exact distribution names/versions + archive size), expands the
> `site-packages.tar.zst` envelope with the image's `zstandard` module when
> Kaggle kept it compressed, and proves `import torch` in a `python -S` child
> that cannot see the image's
> site-packages; only then does it put the tree on `sys.path`. A missing
> mount, manifest drift, a changed archive or a failed probe falls back to the
> wheelhouse install — the fast path cannot fail a run. Rebuild with
> `scripts/short-video/kaggle/push-site-packages-build.sh` and paste the
> printed manifest into the repo before landing the dataset attachment.
>
> **Text frontend snapshot (#804)**: `xpabloli/cosyvoice3-wetext` rides along
> for the same reason. `wetext==0.0.4` calls
> `snapshot_download("pengzhendong/wetext")` on the first `Normalizer()`, and
> on a cold container that download measured **1265.2s** — but it was not the
> main cost (see the mmap note below). The kernel seeds
> `~/.cache/modelscope/hub/pengzhendong/wetext` from
> the mount and short-circuits that single call, so the network is off the
> load path. No mount → it still downloads (warned, not fail-closed).
>
> **Never symlink a safetensors directory out of `/kaggle/input` (#804)**: the
> dominant cold-start cost is `Qwen2ForCausalLM`, which `load_hyperpyyaml`
> builds from `CosyVoice-BlankEN/` and transformers reads **through mmap**. With
> that directory symlinked to the read-only dataset mount, page faults measured
> **0.6MB/s — 988MB took 1658s** and blew the 1800s load budget. Sequential
> reads on the same mount are healthy (`flow.pt` 1.33GB via `torch.load` =
> 47MB/s, `speech_tokenizer_v3.onnx` 969MB = 34MB/s), which is why only the
> mmapped tree is copied (`localised CosyVoice-BlankEN/ (992MB in 14.3s,
69.5MB/s)`) and the 5GB of `torch.load` weights stay symlinked. After the fix:
> `Loaded in 141.1s`, 10 scenes synthesised in 65s.

> **Max Effort Rule** (2026-08-14): All local TTS models MUST run at max effort by default.
> If the machine cannot handle max effort (MPS OOM, excessive RTF),
> the agent must explicitly notify the user and mark the run as degraded.

| Priority | Engine                     | Max Effort Parameters                                            | Venv / Runtime                       | Notes                                                                                                                                                                                                                                                           |
| -------- | -------------------------- | ---------------------------------------------------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1        | **CosyVoice3-Kaggle-CUDA** | instruct_text per visualType, `<\|endofprompt\|>` suffix         | Kaggle CLI + `~/.kaggle/kaggle.json` | **DEFAULT** (ADR-0019). Apache-2.0. P100 GPU, full emotion fidelity. ~8-10min/batch. Free 30h/week.                                                                                                                                                             |
| 2        | **CosyVoice3-Colab-CUDA**  | instruct_text per visualType, `<\|endofprompt\|>` suffix         | Colab CLI + ADC credentials          | **FREE FALLBACK**. T4, same CUDA emotion as Kaggle. Cold VM ~10min pip per run; model is a 9.7GB HF snapshot unless `COSYVOICE3_COLAB_MODEL_CACHE_URL` (pinned commit URL) + `COSYVOICE3_COLAB_MODEL_CACHE_SHA256` point at the prebuilt 5.4GB archive (#1537). |
| 3        | **CosyVoice3-Modal-CUDA**  | instruct_text per visualType, `<\|endofprompt\|>` suffix         | Modal CLI + `modal token new`        | **PAID FALLBACK**. A100 GPU, same CUDA emotion as Kaggle. ~$0.20-0.50/batch, used when Kaggle 30h/week runs out.                                                                                                                                                |
| —        | **CosyVoice3-MLX**         | speed=1.0, instruct_text per visualType                          | `~/.video-tts-env` (Python 3.12)     | **OPT-IN, Apple Silicon only**. Not in the automatic chain (2026-12-06). Model: `~/models/cosyvoice3-mlx`                                                                                                                                                       |
| —        | **F5-TTS-MLX**             | **steps=32, cfg_strength=3.0**, method='rk4', wps=2.8, speed=1.0 | `~/.video-tts-env` (Python 3.12)     | **OPT-IN only** (`TTS_ENGINE=f5-mlx` + `TTS_ALLOW_LOCAL=1`). Last local resort; never auto-selected.                                                                                                                                                            |
| —        | edge-tts                   | en-US-BrianNeural                                                | npm                                  | Manual opt-in only (`TTS_ENGINE=edge-tts` + `TTS_ALLOW_TEMPLATE_VOICE=1`). Network-dependent, retry 3x; no voice cloning. Template voice only.                                                                                                                  |
| —        | macOS say                  | Daniel, 190 wpm                                                  | built-in                             | Manual opt-in only (`TTS_ENGINE=say` + `TTS_ALLOW_TEMPLATE_VOICE=1`). Last resort; no voice cloning                                                                                                                                                             |

> Ranks 1-5 are the automatic chain (`lib/tts/registry.mjs` → `PRIORITY`); the
> loop fails closed after rank 4 and never reaches edge-tts / say on its own
> (user rule 2026-09-10). Engines evaluated and rejected are recorded in
> ADR-0019 (`Why no NPU engine`).

### TTS cache & cost preview (#953)

Before editing scene text, ask the planner what the edit will cost. Planning is
local only — no GPU, no network, no writes:

```bash
node scripts/short-video/main.mjs --content <dir> --tts-plan
```

Choosing the engine runs local CLI version probes (`kaggle`/`modal`/venv), so
expect seconds rather than milliseconds. `main.mjs` Step 0 also runs
`verify-video.mjs --pre`, which prints the same block; if no TTS engine is
available `--tts-plan` exits non-zero (the plan was the request), while
`--pre` prints a warning and still finishes its content checks.
`generateTTSWithEngine()` prints the pending-only version right before
`engine.generate()` — so the cost is visible at the decision point, not after
the batch.

The report lists approved hits, every scene that will regenerate with the
reason it missed (`text-changed` / `missing-audio` / `missing-meta` /
`engine-changed` / `speed-changed` / `corrupt-meta`), the pending character
count, a pacing precheck over approved takes, and a static time estimate:

| Engine                      | Estimate basis                                                                       |
| --------------------------- | ------------------------------------------------------------------------------------ |
| CosyVoice3-Kaggle-CUDA      | ~8-10 min cold start + ~15 s/scene (batch baseline, runbook table above)             |
| CosyVoice3-Modal-CUDA       | same CUDA batch shape as Kaggle — **no measured Modal baseline**, order-of-magnitude |
| CosyVoice3-MLX / F5-TTS-MLX | estimated speech duration × documented RTF (0.64-0.87× / 1.78×), model load excluded |
| edge-tts / say              | `time unknown` — no published baseline; never an invented number                     |

Queue time and retries are not included. **Batch script edits into one round**:
every extra round pays the full cold start; the marginal cost of one more edit
inside the same round is near zero. Cache semantics, pacing and engines are
unchanged by the preview — it reads the same planner the run uses.

> **CosyVoice3-MLX model directory (#327)**: defaults to
> `~/models/cosyvoice3-mlx`; an existing `~/.cosyvoice3-mlx-model` is
> auto-detected. Before moving the model, update or remove
> `COSYVOICE3_MLX_MODEL_DIR` in `.env.local` — an explicit value is used as-is
> and bypasses the legacy probe. Then run
> `mkdir -p ~/models && mv ~/.cosyvoice3-mlx-model ~/models/cosyvoice3-mlx`.

### TTS lane ledger (#1566)

Every TTS attempt that belongs to a run leaves an append-only JSONL trail, so
"why did this take cost 12 minutes?" is a query instead of log archaeology:

- **run level** — `output/<pipelineId>/tts-ledger.jsonl`: `run.start`
  (provider/engine info, scenes, approved cache hits, pending), `run.end`
  (phase walls + a `kernel` block + per-scene `genTime`), `run.fail`;
- **session level** — `output/tts-sessions.jsonl`: `session.start`,
  one `session.pack` per pack (same `sessionId`, ascending `batchIndex`), and
  one `session.end`. That is the only place a batch can show "N packs shared
  one warm kernel".

`run.json.meta.ttsSessionId` points a run at its session. The ledger is a side
channel: it never gates a render, and `tts-verify` / `render-only` never read
it. Anything the host cannot observe is written as `unknown` — Kaggle weekly
quota, Modal monthly spend, a reused pack's own model load — never estimated.
`queuedSec` / `runningSec` come from the Kaggle poll meter, `loadSec` from the
kernel's own `Loaded in <s>s` log line, `synthSec` from the kernel summary's
per-scene `genTime`.

Query it (read-only, no GPU):

```bash
node scripts/short-video/tts-ledger.mjs                     # all packs, sessions + runs
node scripts/short-video/tts-ledger.mjs --content <dir>     # one pack
node scripts/short-video/tts-ledger.mjs --run <runId>       # one run, full facts
node scripts/short-video/tts-ledger.mjs --provider cosyvoice3-kaggle-cuda --since 2026-11-01
node scripts/short-video/tts-ledger.mjs --json              # machine-readable
```

**M4A → WAV conversion**: M4A is not readable by Python audio libraries (`soundfile`/`torchaudio`/`librosa` are libsndfile-based) — `LibsndfileError: Format not recognised` means an M4A was passed. Convert first, matching the ref-audio spec (24 kHz mono):

```bash
ffmpeg -i input.m4a -ar 24000 -ac 1 output.wav
```

**F5-TTS-MLX** (BACKUP):

- Voice cloning via reference audio + reference text (zero-shot)
- Ref audio: `voice-samples/voice-sample-24k.wav`（24kHz mono WAV）
- Ref text: `voice-samples/voice-sample-ref-text.txt`（必须精确匹配 ref audio）
- Model: `lucasnewman/f5-tts-mlx` (HF cache, 1.3GB)
- **缓存加载必须离线**：`huggingface_hub` 加载模型前默认向 HF 发 etag 检查请求（确认本地缓存是否最新）。
  该请求走系统代理，曾出现连接建立后 9 分钟零数据流动的挂死（qwen4-preview, 2026-08-29）——
  推理本身是纯本地的，卡死的只是「查更新」。B-roll 生成与 VLM 分析的子进程已默认注入
  `HF_HUB_OFFLINE=1`（`lib/b-roll/runner.mjs` + `lib/visual-analyzer.mjs`，设 `HF_HUB_OFFLINE=0` 可退出），
  无需手动 export。
  **2026-10-12 起 TTS/对齐三处 spawn 同样自带该策略**（#394）：F5 批次
  （`lib/tts/f5-mlx.mjs`）、CosyVoice3-MLX 批次（`lib/tts/cosyvoice3-mlx.mjs`）、
  强制对齐（`lib/tts/post-process.mjs`）统一走 `lib/tts/offline-env.mjs` 的 `offlineEnvPrefix()`——
  **默认离线，显式 env 优先**：`export HF_HUB_OFFLINE=0` 即可让这条 spawn 联网
  （故意拉取/升级权重时用）。对齐 spawn 另写 `TRANSFORMERS_OFFLINE`，取值与
  `HF_HUB_OFFLINE` 同一个（huggingface_hub 把两者取或，写死一个会静默压掉操作者的另一个）；
  `HF_HUB_DISABLE_XET=1` 仍无条件注入（xet 传输绕过，与离线策略无关）。
  此前 flag 是硬编码进 shell 字符串的，操作者 `export HF_HUB_OFFLINE=0` 会被静默覆盖——
  2026-09-27 事故里缺失的 vocos 权重因此拿不回来，且失败信息不说这件事。
  症状识别：main.mjs 停在 "Loading F5-TTS-MLX model" 超过 3 分钟且 `nettop` 显示零流量。

- Duration: `estimate_target_seconds(text)` — CJK chars / 4.5 + Latin words / 2.8 + punctuation × 0.15s
- Internal `duration` parameter controls audio length precisely → **no atempo needed**
- Post-processing: **pause trimming DISABLED** (F5 keeps its natural pauses). Only resample (44.1kHz) applied.
- **Prosody DISABLED** — rubberband introduces mechanical artifacts on F5's natural output.

> Engine selection rationale, alternatives survey, and historical experiments: ADR-0008, ADR-0019, `docs/research/voice-cloning-solutions-m2-pro.md`

**Per-Scene Prosody Enhancement**（基于 `visualType`，FFmpeg `rubberband` 滤镜）:

> **⚠️ CUDA 认可基线（2026-09-09）**: 用户认可的 P100 emotion 样本
> （`scripts/short-video/assets/tts-comparison/cosyvoice3-kaggle-p100-cuda/`，2026-09-07 验证）
> 是**纯 instruct2 输出**——无 inference `speed`、无 rubberband。两层叠加会改变音色/语速，
> 偏离认可声音（hook 口音漂移、CTA 与认可版不一致的根因）。CosyVoice3-Kaggle-CUDA 默认
> 关闭此表（kernel `torch.manual_seed(20260907)` 固定采样）；需要时显式 `TTS_PROSODY=1`
> opt-in。全局语速用 `TTS_ATEMPO`（不改音高）。
> 推理调用基线：`inference_instruct2(text, instruct_text, ref_path, stream=False)`，
> instruct 用**单一来源** `lib/tts/instruct.mjs`（`INSTRUCT_STANDARD`，#270），
> PyTorch/CUDA 引擎经 `createInstructResolver({ format: PYTORCH })` 自动带 `<|endofprompt|>` 后缀；
> 各 adapter 不再自带 instruct 表。

| visualType | Pitch  | Tempo  | Volume | Label                            |
| ---------- | ------ | ------ | ------ | -------------------------------- |
| `hook`     | +4%    | +6%    | +15%   | hook (urgent/energetic + louder) |
| `data`     | -2%    | -2%    | 0%     | data (authoritative)             |
| `quote`    | 0%     | -3%    | 0%     | quote (deliberate/emphasis)      |
| `cta`      | -2%    | -5%    | 0%     | cta (warm/inviting)              |
| 其他       | 无变化 | 无变化 | 无变化 | baseline                         |

- 参数推导：`docs/research/voice-prosody-hook-optimization.md`

**Post-Processing** (applied to all engines):

| Processing                                     | F5  | Qwen | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ---------------------------------------------- | --- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `silenceremove`                                | OFF | —    | **RETIRED (#786)** — also trimmed the tail silence. Replaced by the measured pause cap below.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| internal-pause cap ≤250ms (`silence-trim.mjs`) | OFF | ON   | Production CUDA engine (`useSilenceFilter`): internal pauses capped at 250ms, head/tail silence bit-identical. Engine declares `silenceFloorMs`; the value enters the cache key. Measured → merged → `aselect` mask → **re-measured**, with up to 2 repair passes when the delivered pause is still over the cap (`✂️ Trim repaired` in the log; `⚠️ Pause cap not fully delivered` means the cap lost). Floor lever: `TTS_SILENCE_FLOOR_MS` (default 250; the documented downgrade step to 300 when a pack sounds rushed) — it enters the cache key, so moving it regenerates the affected takes. Also on for `edge-tts` / `say`. |
| highpass (80Hz)                                | ON  | ON   | Removes low-frequency hum. Disable: `TTS_HIGHPASS=0`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| afftdn denoise (nr=5)                          | ON  | ON   | Removes noise floor. Disable: `TTS_DENOISE=0`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| rubberband prosody                             | OFF | ON   | Per-scene pitch+tempo. F5 disabled (mechanical artifacts).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| atempo                                         | OFF | OFF  | Post-hoc speed change. Causes mechanical voice. **NEVER use with F5**.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| resample (44.1kHz)                             | ON  | ON   | Standardize sample rate for assembly                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

**Force engine**: `export TTS_ENGINE=cosyvoice3-mlx` / `f5-mlx` / `edge-tts` / `say`

**F5 必须显式 opt-in（2026-11-22）**: `selectEngine()` 选中 `f5-mlx` 时，如果 `TTS_ALLOW_LOCAL !== "1"`，直接抛 `TTS_LOCAL_BLOCKED`，不会静默降级到本地 F5。默认链仍是 Kaggle → Colab → Modal CUDA；只有明确接受本地音色时才 `export TTS_ALLOW_LOCAL=1`。2026-11-22 三条片因命令里强制 `TTS_ENGINE=f5-mlx` 走了本地引擎，新增这道门就是防止同类误选。

**模板音色必须显式 opt-in（2026-12-06）**: `selectEngine()` 选中 `edge-tts` / `say` 时，如果 `TTS_ALLOW_TEMPLATE_VOICE !== "1"`，直接抛 `TTS_TEMPLATE_VOICE_BLOCKED`。「仅人工指定」这条规则此前只写在文档里，代码对 `TTS_ENGINE=edge-tts` 一路放行：2026-12-05 的 `ai-pace-pushback` 就是 7/7 条 `approved` 的 `en-US-BrianNeural` take，缓存命中之后每次重跑都继续复用它，Kaggle CosyVoice3 一次都没被调用。现在强制模板音色必须同时给 `TTS_ALLOW_TEMPLATE_VOICE=1`，缓存 key 里带着引擎名，换回 CUDA 会重新生成。

**CosyVoice3-MLX 本地兜底（#704）**: 主引擎是 `cosyvoice3-mlx` 时，声学失败（`TTS_ACOUSTIC_HARD_BLOCK`）或 pacing-floor 失败（`TTS_PACING_FLOOR_BLOCK`）后，只对失败的 scene 自动用 `f5-mlx` 重生成（已通过的 take 不动）。fallback take 必须全部通过 Quality Gate 且不超过 225 WPM 硬上限才采用（阻断发生在 pacing 阶梯之前，上限无法由阶梯施加，改在采用判据里独立执行）。若本次 run 的任一 take（含已通过门禁的与缓存命中的）超过 225 WPM，兜底整体放弃并保持原阻断——超速 take 不能借兜底放行；fallback take 自身超限同样拒绝提升。**采用后 pacing 补偿阶梯对合并后的 take 集重跑（#820）**：阻断把阶梯短路了，不重跑的话，一个 gate-PASS 但实测 <150 WPM 的场景（或未达 1.1x hook floor 的 hook）会以原速出片；重跑照常规划它们的补差（在主引擎上重生成加速 take）。重跑排除 F5 take 自身（F5 按自然语速生成、不消费 `scene.ttsSpeed`，hook 1.1x 等加速对它是空操作），并复用第一轮已接受的补偿（日志 `⏭️ … take already at X`，同一 take 不重复付费）；重跑后仍有 take 低于其**计划速度**时打印显眼 warning 并列出 scene、WPM 与原因（如 `f5-mlx take — that engine speaks at its natural pace`、`already at 1.18x`），不静默出片——判据统一覆盖 `<150 WPM` 慢速场景与 `#244` `<1.1x` hook floor（#925），且**常态路径（未触发兜底时）同样打印**该 warning。重跑中某条补差 take 若仍不合格，按 #252 语义**保留原 take**（它已通过门禁）并把它记进 stranded warning——不抛阻断。真正 fail-closed 的重跑错误会**取代**原阻断。gate 类错误在采用判据下不可达（提升前已对全体 take 过门禁并对 225 上限整体否决），但 **#925 的 `TTS_PACING_COMPENSATION_BLOCK` 是可达路径**：重跑里幸存场景的补差轮若整轮失败（kernel 超时 / 部分返回 / 返回但无音频字节），即使 F5 take 已提升落盘，本轮仍以「补差未产出」中止——有意为之：否则就是在修好一条 take 之后，又静默发出一条未按计划提速的 take；重跑只为缺失场景付费（其余 take 已 approved，F5 take 缓存 key 按 F5 计算、下一次主引擎 run 不复用它）。meta 记录 `engine: f5-mlx` / `fallbackFrom: cosyvoice3-mlx`（缓存 key 按 F5 计算）；这两项只是 provenance，不是跨 run 命中路径——下一次 run 仍按**主引擎** key 尝试 MLX，不会把 F5 take 当成 MLX 命中或跨 run 复用（避免不同音色被永久锁进缓存；F5 兜底成本每次重付）；F5 按自然语速生成（`ttsSpeed: 1.0`），**音色可能与全片不同**，采用时日志会打印显眼警告。兜底失败、不可用或只回来部分 scene 时保持原 fail-closed 错误。`TTS_DISABLE_LOCAL_FALLBACK=1` 关闭该兜底；pacing-hard（>225 WPM）、infra 失败与非 MLX 主引擎不兜底。`COSYVOICE3_SEED` 固定 MLX 每场景种子，但缓存命中时仍按既有 key 复用已批准 take；要真正复现生成需配合 `TTS_NO_CACHE=1`。

**多管线并行与 Kaggle 排队协调（#250）**:

- Kaggle 免费层同时只允许 **1 个 GPU session 运行**。多条 `main.mjs` 管线并行时，kernel slug **默认从 content id 派生**（`cosyvoice3-cuda-<pipelineId>`，#267），每条管线自动获得独立 kernelId，**无需手动设置**；`COSYVOICE3_KAGGLE_SLUG` env 可显式覆盖。若既无 env 又无法派生 content id，会 fail-fast 报错（防串台——共用 slug 会互相覆盖 kernel 源码而不是排队）。第二个 kernel push 后进入 `QUEUED` 排队等待前一个结束，这是**预期行为**，不是卡死。
- **push 前槽位预检（#1354）**：push 前先 `kaggle kernels list --mine --sort-by dateRun`（status 不在 list 里，2.2.4 的 JSON 只有 ref/title/lastRunTime）再对目标与近期 kernel 逐个 `kaggle kernels status`。**同一 slug 仍 RUNNING/QUEUED 时先等**（`COSYVOICE3_KAGGLE_SLOT_WAIT_MS`，默认 10min，独立于 40min 排队预算），到时仍不结束就 fail-closed 并明确报「Not pushing it again」——重推会给同一个队列再叠一个版本，越重试越慢。**别的自家 kernel 占槽只警告不等待**，因为排在它后面就是排队预算的设计用途。**目标已在列表里但 status 读不到**时重试一次，仍读不到也 fail-closed（可能是 #250 的 QUEUED 404，重推有叠加风险）；列表本身失败才 fail-open（网络抖动不该挡住 push，全新 slug 的 404 也按可推处理）。**自己留下的 QUEUED 孤儿默认直接回收（#1785）**：预算内目标 slug 仍 QUEUED 时，`kaggle kernels delete <slug> -y` 删掉再 push——QUEUED 不占 GPU、不产出任何东西，留着只会让之后每一次同 slug 的 push 都卡在预检里（中断的运行就是这么把下一轮堵死的）；RUNNING 永不删除（可能仍在写产物），仍按上面的 fail-closed 处理。`COSYVOICE3_KAGGLE_RECLAIM_STALE=0` 可关闭自动回收。
- 轮询显式区分 `QUEUED` / `RUNNING` / `UNKNOWN`（CLI 非零退出，如 QUEUED 期间 404，不算 kernel 失败，继续等待）：日志形如 `[Kaggle] Kernel Status: QUEUED (waiting in line 3m0s, queue budget 40min)`。
- **每次状态探测都有超时（#808）**：`kaggle kernels status` 整条链路（kaggle 2.2.4 → kagglesdk `Session.send()` → `merge_environment_settings`，全包无 `timeout`）本身**没有任何 HTTP 超时**，`promisify(exec)` 也默认 `timeout: 0`。半死连接会让那次 exec **永久不返回**：循环不再迭代、日志彻底静默、进程还活着，而 kernel 其实已经 COMPLETE 却没被取走（2026-10-20 实测，白烧一整轮 GPU）。现在每次探测由 `COSYVOICE3_KAGGLE_PROBE_TIMEOUT_MS`（默认 60s，SIGKILL）兜住，失败时**保持最后已知相位**（不重置 RUNNING 计时）并打印 `status probe failed (n in a row, Xm/min budget) — staying RUNNING`；死探测累计超过 `COSYVOICE3_KAGGLE_PROBE_FAILURE_BUDGET_MS`（默认 15min）则 fail-closed，错误里直接给出 `kaggle kernels status` / `kaggle kernels output` 的手动取件命令——**别盲目重跑，重跑会再烧一个 GPU session**。瞬时失败（404 那种秒级返回）几乎不消耗这个预算，排队仍由上面的排队预算裁决。
- 超时独立计量：排队预算 `COSYVOICE3_KAGGLE_QUEUE_TIMEOUT_MS`（默认 40min，前序任务约 10-15min + 启动 ~5min，勿设过低）；排队的 fallback 预算 `COSYVOICE3_KAGGLE_QUEUE_FALLBACK_MS`（默认等于 40min 总排队预算，不再 8min 早切；设为更小的值才是显式提前切换，0 关闭提前切换但总排队超时仍交给 registry fallback）；RUNNING 后运行预算 `COSYVOICE3_KAGGLE_TIMEOUT_MS`（默认 30min，#241：20min 会被慢速 torch/模型下载误杀，纯推理 10 scene 仅 ~64s）。
- 排队超时**自动 fallback 到 Colab → HF ZeroGPU → Modal**（同一 CosyVoice3 CUDA 系模型/音色，不切 F5/MLX）：registry 认 `code: "TTS_QUEUE_TIMEOUT"`（排队超时），也认 provider 在生成前不可用（Colab ADC 过期、返回 Unauthorized、Modal token 失效、CLI 消失、HF Space/额度/200 字限制失败；`TTS_PROVIDER_UNAVAILABLE` 或认证/ENOENT 错误文本）。排队 40min 总预算到点前不切走（QUEUED 不耗 Kaggle GPU 配额），到点先惰性探测 fallback 是否可用，再切换；若都不可用，则继续等满 40min 后按最后 provider 错误 fail-closed。质量门失败、RUNNING 超时、模型错误仍原样抛出，不静默降级；provider 认证/不可用失败会继续沿同一 CUDA 链切换，不会直接终止。`TTS_QUEUE_FALLBACK=0` 可关闭并回到人工决策。切走后原 Kaggle kernel 可能仍在队列里；下一次同 slug 的运行会按 #1785 自动回收这个 QUEUED 孤儿（RUNNING 不删），不需要人工去 Kaggle 页面清理。
- **超时取证归因（#1354）**：队列/运行超时先落 `output/{id}/audio/.kaggle-kernel/kaggle-queue-attribution.json`，再按证据措辞报错——目标 kernel 相位与计时、近期自家 kernel 的状态、RUNNING kernel 的 `kaggle kernels logs` 进度（含 kernel 心跳），以及 `kaggle kernels list` 的 `lastRunTime`。三分结论 `congestion` / `quota` / `stuck`（RUNNING 仍在打日志则记 `slow`）都标 `confidence: observed|inferred`；**Kaggle 不提供排队原因、队列位置或剩余配额**，所以结论是分类推断，不是 Kaggle 返回的事实。旧文案「Another kernel holds Kaggle's single free-tier GPU session」只在「自家 kernel QUEUED」这一个观察上断言原因；生产路径（带 `attributionFile`）已改为按证据措辞，无该参数的旧调用保留原文案以兼容。`kaggle kernels logs` 只对 RUNNING kernel 取（QUEUED 时可能回放上一个版本的日志）。
- **kernel 墙钟自尽（#1354）**：kernel 脚本顶部有 90min 全局预算（`KERNEL_WALL_CLOCK_BUDGET_SEC`，正常 batch ~5-10min；推理子进程最坏 ~45min + setup ~15-20min）和 60s 心跳（`KERNEL_HEARTBEAT phase=… elapsed=…s`）。预算到点用 `os._exit(1)` 结束进程，不再占着唯一 GPU 会话烧到 9-12h 上限；心跳让宿主即使拿不到状态也能确认「kernel 还活着、当前在哪一段」，而不是从 push 到上限整段静默（它是存活证据，不证明主线程仍在推进）。setup 阶段也标 `KERNEL_PHASE`，卡在 pip / clone / model 时能直接看出停在哪一段。
- 排队/运行状态同时写入 `output/{id}/audio/.kaggle-kernel/poll-status.json`（`{phase, queuedMs, runningMs, probeFailures, probeFailureMs, lastProbeError, updatedAt}`，超时后附 `timedOut` 与 `attribution.{cause,confidence,evidenceFile}`），push 的版本号与排队起点写入同目录 `kaggle-run-evidence.json`；后台跑管线时可随时查看进度，轮询静默时先看这里的 `probeFailureMs` / `lastProbeError` 是否在涨。

**批量 push 与失败语义（#241）**:

- **一次 push 生成全部 scene**：`cosyvoice3-kaggle-cuda` 的 `generate()` 把所有待生成 scene 组装进一个 manifest，单次 `kaggle kernels push` 携带（kernel 启动 + 依赖安装 + 模型加载 ~5min 是主导成本，纯推理 10 scene 仅 ~64s）。cache 命中的 scene 不进 manifest（#198）。
- **自愈重试粒度**：Quality Gate 只挂个别 scene 时，registry 只把这些失败 scene 交给引擎，不重刷整包。**pacing 类失败不占用重抽预算**（#271）：同文本、同速度重抽抬不动实测 WPM，只烧远程 GPU，它们直接进补差环。
- **常驻内核复用（#1515）**：默认模式下，第一次 push 的 kernel 在 batch 1 完成后**不退出**——模型常驻，宿主用一只 secret GitHub gist 作控制面下发 `{action:"retry", sceneIds, speeds}`；kernel 只合成本批 scene，并以**无损 FLAC** 经 `kaggle kernels logs -f` 回传，宿主解码后校验 FLAC sha256 与 kernel 侧 PCM sha256 再晋级。实测重试 `tts-engine-retry` 从 406.3/333.5s 降到 **63.9/67.6/71.5s**（2 个包、3 次真实重试，中位 67.6s；其中 gist 传播实测约 27s；证据见 `docs/research/tts-live-kernel-reuse-2026-11-23.md`）。控制面不可用、PATCH 失败或流断裂时自动回退到经典 COMPLETE + `kaggle kernels output`（同一个 kernel，不重推）；回退路径的产物身份/覆盖/完整性门与原路径完全一致。验证块退出（绿灯、hard block、异常）时 registry 调 `endLiveSession()` 发 stop；kernel 最迟在空闲超时（`TTS_KAGGLE_LIVE_IDLE_SEC`，默认 300s）自尽，不会空转到 3h 墙钟。关掉：`TTS_KAGGLE_LIVE=0`。控制 gist 只放 scene id 与 speed，不含文案；它是 secret 而非真私有，但泄露也只是一批 scene 编号。
- **缺音频 fail-closed**：scene 在生成 + 自愈重试后仍无音频（kernel 段失败/超时跳过）→ 管线报错中止，绝不静默缺段渲染。显式接受缺段需 `TTS_ALLOW_PARTIAL_TTS=1`。有音频但 Gate 不过则按 **#271 语义分流**：pacing 类先补差、补差仍不合格 → `TTS_PACING_FLOOR_BLOCK`；acoustic 类 → `TTS_ACOUSTIC_HARD_BLOCK`。两类硬阻断都不受 strict/non-strict 影响，唯一能绕过它们的开关是 `TTS_SKIP_QUALITY_GATE=1`（CosyVoice3-MLX 的 F5 本地兜底不算绕过：F5 take 会重新跑 Quality Gate + 225 WPM 上限，见本节 #704 段）；分流机制见 `docs/content-pipeline.md` → Gate 失败语义分流（阈值与 1.2× 上限见同节 #252 段）。
- **补差轮同样 fail-closed（#925）**：pacing 阶梯的重生成整轮抛错（kernel 30min 超时、排队掉线、模型加载失败）或只返回部分场景时，未拿到新音频的计划场景**一律阻断**——源 take 已过门的补偿 → `TTS_PACING_COMPENSATION_BLOCK`（旧实现只删 `ttsSpeed` 然后放行，2026-10-24 unitree-h2x-guardian 的 1.0x hook 就是这样发出去的）；源 take 被 gate 拒过的 → `TTS_PACING_FLOOR_BLOCK`；重抽缺音频 → `TTS_PACING_HARD_BLOCK`。已通过的 take 仍是 approved 缓存，重跑只重推缺的那几个 scene。日志出现该阻断时**不要跳过质量门重跑**：先看 `.kaggle-kernel/poll-status.json`，再按上文超时预算重跑。
- **下载产物身份与新鲜度（#420）**：每次 `generate()` 下载到本次调用独立的 staging（`output/{id}/audio/.kaggle-kernel/downloads/<requestId>/`）并带 `--force`，随后核对 kernel summary 回显的 requestId、scene 覆盖与 wav 完整性（RIFF/WAVE）才晋级到 `audio/`；不匹配即 fail-closed，既有音频不被改动。旧共享目录 `.kaggle-kernel/kaggle-output` 不再被读取，也不再需要「跑前手动 `rm -rf` 该目录」的恢复操作。
- **本地初版快速验证（可选工作流）**：粗排字幕/节奏时可用 `TTS_ENGINE=cosyvoice3-mlx` 本地秒级出全片音频（RTF 0.64x，emotion 略降）做初版检查；最终成片仍用默认 Kaggle CUDA 保证 emotion 质量（ADR-0019）。

### Reference Audio Format (M4A → WAV)

不要把 `.m4a` 参考音频直接传给本管线的 Python 音频读取路径。`soundfile` 和部分 `librosa`/TTS 路径会落到 libsndfile，并在这里拒绝 M4A。先转换为 24 kHz、mono、PCM 16-bit WAV：

```bash
ffmpeg -y -i input.m4a -ar 24000 -ac 1 -c:a pcm_s16le \
  scripts/short-video/voice-samples/voice-sample-24k.wav
```

用 `ffprobe` 确认 `codec_name=pcm_s16le`、`sample_rate=24000`、`channels=1`。`LibsndfileError: Format not recognised` 通常表示输入仍是 M4A，或文件不是有效的 WAV。

**Subtitle alignment**: Uses `text-align.py` (wav2vec2 forced alignment) — NOT Whisper recognition. We already know the text (from scene-data.mjs), so we align known text to known audio directly. Output: `output/{pipelineId}/audio/subtitle-timing.json`.

**Alignment output is a draft (#529)**: `subtitle-timing.json` clearing the structural gates (cue count, #421 render boundary, Step 6 end-to-end drift) proves the file is well-formed and roughly in sync — not that every word landed where it sounds. Forced aligners drift late by seconds when one transcript meets repeated audio (MFA on retake-heavy footage, R6.3 in `docs/research/agent-video-skills-180-screening-2026-09.md`); our script-driven TTS has no retakes, so the risk is far lower, but the discipline still applies: **spot-check cues against the burned-in video before publishing** (a handful per video, weighted to scenes whose text or audio changed) and keep any precision claim honest — report measured facts (cue count, Step 6 drift ms), never upgrade them to "word-accurate".

**对齐缺缓存诊断（#394）**: 对齐 spawn 同样默认离线（`HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1`，由 `lib/tts/offline-env.mjs` 生成），缓存缺 `facebook/wav2vec2-large-960h-lv60-self` 时 whisperx 会把真实原因吞掉、只报 `could not be found in huggingface or torchaudio`。`lib/tts/offline-model-hints.mjs` 识别该签名（以及 huggingface_hub 的 `LocalEntryNotFoundError` / `offline mode is enabled`），打印缺失模型与一次性拉取命令。诊断文本读 `error.stdout`——三处 spawn 都带 `2>&1`，exec 的 `stderr` 是空的（2026-10-12 实测）。对齐失败仍是「warn + skip」不阻塞，但渲染边界（#421）会 fail-closed：没有有效 timing 就不渲染。

**Subtitle render boundary (#421)**: every render entry point (`main.mjs` Step 4.5, `render-only.mjs` Step 3.5, `rerender.mjs`, `rerender-full.mjs`, `realign-render.mjs`) re-checks the timing immediately before rendering and **fails closed** (exit 1, no render) when `subtitle-timing.json` is missing, unreadable, stale against the current scene text + audio bytes (#198 signature), or yields zero cues. A full TTS cache hit still runs the alignment tail, so the second run of an unchanged pipeline reuses valid timing instead of skipping alignment. `render-only.mjs` cannot realign — when it refuses, re-run `main.mjs --content <id>` to regenerate timing, then re-render.

### ASR 调用规范（运行时裁决 / 模型档位 / 跨段上下文 / 幻觉护栏 / 计时与内存）

适用范围：`video-understand.mjs`（视频理解转写）与 `tts/quality-gate.mjs`（回读质检）——
两者都走 whisper.cpp，模型 `~/.cache/whisper/ggml-large-v3-turbo.bin`（ADR-0020 的
max-effort 下限）。**字幕对齐不走 ASR**（见上一段的 wav2vec2 强制对齐），不受本节影响。
模型缺失的处置（2026-10-09 起，不再是「静默降级」）：管线入口有 Step 0.3 硬门禁
（见 Pipeline Execution），质检门禁的 ASR 腿按 INFRA fail-closed（#415 ①）；
`transcribeVideo` 自身保留 null + warning 的降级契约，供独立工具 `understandVideo`
的调用方自行判死。

**① 档位（2026-09-29 实测，4 段真实素材）**

| 档位                         | 相对速度 | 音乐/歌唱段表现                           |
| ---------------------------- | -------- | ----------------------------------------- |
| `large-v3-turbo`（当前默认） | 快约 2×  | **易陷入重复幻觉**（同一句实测连吐 8 次） |
| `large-v3`（完整）           | 慢约 2×  | 保守：同一段只输出 4 个词（主动放弃）     |

**② 必须关闭跨段上下文**

Whisper 是自回归解码，默认把「已生成的文本」作为解码条件（whisper.cpp 的
`--max-context`、MLX 的 `condition_on_previous_text`）。好处是术语拼写前后一致；
代价是**错一次会被回喂并自我强化成循环**。实测（同音频同模型）关闭后重复次数
从 17/18 降到 1/4：

```bash
whisper-cli -m ~/.cache/whisper/ggml-large-v3-turbo.bin -f audio.wav -l en \
  --max-context 0 -oj -of out
```

**③ 什么时候才开上下文**：纯语音、无音乐/掌声、长录音且需术语一致的场合（讲座、
访谈），并接受偶发重复风险。**含音乐/音效的短视频素材 → 关闭。**

**④ 已知幻觉形态（质检排查用）**：音乐或静音段的重复循环；结尾吐出
"Thank you."/"请订阅" 之类（静音段幻觉）；turbo 档更明显。若回读质检出现
「相似度异常高但词数暴增」，先算重复 n-gram 再怀疑文本本身。

**④b 重复护栏（2026-10-10 接线）**：ctx-off 只降低概率，所以**两个转写出口都过护栏**
——`lib/asr-repetition-guard.mjs`（JS，whisper.cpp 出口：`transcribeVideo` 的返回值多一个
`guard` 字段）与 `lib/asr_repetition_guard.py`（Python，装载层出口：
`transcript.repetition_guard`）。护栏改写过文本时，出口会打 warning / 在结果里留痕，
事后能分辨哪份转写被动过。

**判据（2026-10-10 扩展）**：周期感知的连续循环 —— 单元长度 ≤16 词、连续重复
≥6 次、跨度 ≥18 词即收敛（保留首次出现 + `[重复×N已收敛]` 标记）；`worst_run`
取**所有** n-gram 的最大连续次数，不再是最高频那一个。

护栏刻意保守（宁可漏报也不误伤真实口语），**实测边界不要当成更强的保证**
（148 份真实转写：145 份 MLX ctx-off 语料 + 3 份 whisper.cpp 生产输出）：

| 形态                                                                                                                                                                             | 行为                                                                                |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| 单 token 循环（Kampung ×26、go ×56、norge ×71、Wow. ×29）                                                                                                                        | **收敛**                                                                            |
| 多词短语循环（"I'm not sure if I can do this." ×14、"Stay in the corner." ×23、德语 "Es war ein sehr schwieriger Tag für die Flieger." ×8、whisper.cpp 冒烟的 "One is red," ×7） | **收敛**；扩展后 17/148 份被改写（旧判据 10/148，全是单 token）                     |
| 跨度 <18 词的连续重复（真内容 "Goal!" ×10、"Bang," ×14；"Thank you." ×8）                                                                                                        | **不动**（即使 `contaminated=true`）——保守不对称                                    |
| 交错多短语循环（whisper.cpp 生产实测的 FEMA 循环：488s 内 17 段只有 4 种文本）                                                                                                   | **判得出、收不了**：`contaminated=true` 而文本不变；根因是低信噪/音乐段（VAD 领域） |

四条边界都用测试钉在 `scripts/short-video/__tests__/asr-repetition-guard.test.mjs`
（含 Python ↔ JS 跨语言向量对照，防止两个实现漂移）。扩展后的规则在 148 份
真实转写上做过逐份人工复核：17 份改动全部是解码循环（多段同文本 / 单段内
同短语连排），零误伤。

**⑤ 运行时裁决（2026-10-09, #418）**：**生产转写唯一运行时 = whisper.cpp**（本节调用口径，
ADR-0020 §2 首选）；MLX 只存在于 bench 实验轴（`bench/keyframe/`：`asr_batch.py` 批量转写、
`asr_timing_matrix.py` 计时/内存四格、`asr_equivalence.py` 词级差异率），**不接生产**
（登记于 `docs/research/model-sources-reference.md` §ASR 速查）。三条历史路径的处置：

| 路径                                                                 | 处置                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| whisper.cpp（`video-understand.mjs` → 质检回读 + `understandVideo`） | 生产唯一转写运行时；Step 0.3 自检门禁（见 Pipeline Execution）                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| WhisperX/faster-whisper（`asr-analyzer.mjs` 窗口化网关，#98 契约）   | **无生产转写消费者**：`main.mjs` 只 import `closeAsrAnalyzer` 做收尾，`transcribeAudioWindow` 无测试外调用者 —— 故保持 dormant。损坏的模型缓存已删（2026-10-09 用户批准）；缺失现在报 `model_load_failed`，不再是 `Invalid string length`（实测：`HF_HUB_OFFLINE=1 ~/.video-tts-env/bin/python3 scripts/short-video/lib/asr_worker.py` 对缺失 snapshot 返回 `model_load_failed: Cannot find an appropriate cached snapshot folder ...`）。接消费者时先裁决「修/重下模型」还是「改走 whisper.cpp」 |
| wav2vec2（`text-align.py`）                                          | 强制对齐，不是 ASR——不动                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

**⑥ 计时与内存四格（2026-10-09 空机实测）**：4 视频（音频均值 78s）、ctx-off、每格 2 次。
原始数据 `.scratch/keyframe-bench/asr_timing_matrix.json`——**下表每个数字都是该文件
`summary.cells` 里的键**（口径定义在同档 `summary.definitions`，逐次记录在 `results`），
机器负载快照与 `metal_evidence` 一并留存。同配置的前一次 run
（`asr_timing_matrix.run1-1940.json`）与下表各格相差 ≤6%，内存与 Metal 峰值逐格相同。

| 引擎/档位                       | 单次转写·冷进程（中位 / 最快）    | 进程内首次（含加载） | 常驻（warm） | 峰值内存                       |
| ------------------------------- | --------------------------------- | -------------------- | ------------ | ------------------------------ |
| whisper.cpp `turbo`（生产默认） | **4.30s** / 3.60s                 | 不适用（每次新进程） | 不适用       | RSS **1.95GB**                 |
| whisper.cpp `large-v3`          | 8.95s / 6.18s（音乐段单次 28.6s） | 不适用               | 不适用       | RSS **4.11GB**                 |
| MLX `turbo`                     | 4.69s / 4.16s                     | 3.27s                | **2.87s**    | RSS 1.82GB · Metal 峰值 2.52GB |
| MLX `large-v3`                  | 8.80s / 5.90s                     | 7.09s                | **6.11s**    | RSS 3.59GB · Metal 峰值 3.99GB |

**读法（三列口径不同，不可混着比）**：

- **`single_call_s_*` 才是生产形态**：一次转写、冷进程。cpp 的每次 `wall_s` 本来就是一次；
  MLX 的 `wall_s` 覆盖同一进程里的 run1+run2 **两次**转写，所以单次值 = `wall_s - run2_s`
  （= 解释器启动 + run1）。**本表此前把 MLX 的两次墙钟和 cpp 的单次墙钟并列**（写 8.33s），
  得出「MLX 慢 62%」——那是口径混用；修正后是**持平**：turbo 4.30s vs 4.69s（cpp 快 9%），
  large-v3 8.95s vs 8.80s（持平）。前一 run（`single_call_s_median` 4.21 / 4.57 / 8.97 / 8.98）
  独立复现同一结论。用中位而非均值：每格首条含一次性 Metal 冷编译（MLX 首条启动实测 6.89s，
  其余 1.36-1.82s）。
- MLX 的固定开销是**实测**的：`mlx_startup_s_median` = `wall_s - run1_s - run2_s`，
  turbo 1.52s / large-v3 1.48s。它在 78s 音频上不足以拉开差距，但**音频越长占比越小**，
  所以「MLX 每次新进程一定更慢」这个说法不成立——长音频对照见 ⑨。
- MLX 的 **常驻 2.87s** 相对 cpp 的单次计算量（`cpp_compute_s_mean` = 4.22s，即
  `cli_timings.total_ms - load_ms`，与 MLX 的 warm 同为「模型驻留、无进程开销」口径）
  有约 1.47× 优势，兑现条件是常驻（新增 NDJSON worker + venv 依赖），而 TTS 才是墙钟主导
  → 收益不抵新增的运行时复杂度，**故不切换**。
- 内存同量级：turbo ≈2GB、large-v3 ≈3.6-4.1GB。口径不同：cpp 是进程 RSS（含 mmap 权重），
  MLX 是 `mx.metal.get_peak_memory()` 的 Metal 峰值。
- 内存读数用**运行期轮询子进程 RSS**（`ps -o rss=` @0.15s）：`/usr/bin/time -l` 对同一份 MLX
  运行给出过 351MB vs 1707MB 的矛盾读数，已弃用。轮询分辨率 0.15s，短任务峰值可能低估，
  但四格同口径、横向可比。

**⑦ backend 事实（纠正）**：生产命令**不带 `--no-gpu`** → whisper.cpp 默认走 Metal
（`-t 8` 只控制 CPU 线程数，不等于禁用 GPU）。矩阵里 cpp **16/16 次**调用都打出
`ggml_metal_device_init`（`metal_used` 由 stderr 取证，不是推断），MLX 侧 **8/8** 由子进程
回报 `Device(gpu, 0)`。「cpp 走 CPU 不抢 GPU」的说法不成立——两个运行时都占 GPU，差别只在
cpp 的占用随进程结束。

**⑧ 等价性：同模型 ≠ 同输出（2026-10-09 复测，ctx-off 生产口径）**。此前那份等价性数字
（2026-09-29，sim 0.55-0.76）是**默认上下文**下测的，量的是重复幻觉而不是运行时差异；
2026-10-09 的结论是「ctx-off 必要但不充分」，所以按生产口径重测：两边都关跨段上下文、
同一批音频、同权重（turbo）。原始数据 `.scratch/keyframe-bench/asr_equiv_ctxoff.json`
（含两侧全文，可人工复核差异是同义改写还是漏内容）：

| 素材                       | 词序列相似度 | 词级差异率 | 每百词改动 | 最大重复 n-gram（cpp / MLX） |
| -------------------------- | ------------ | ---------- | ---------- | ---------------------------- |
| `-O6mJ0VBTc4`（英语讲述）  | 1.0000       | **0%**     | 0.0        | 2 / 2                        |
| `-ApL8d6tX5U`              | 0.9121       | **8.8%**   | 13.7       | 2 / 2                        |
| `026dzf-vc5g`              | 0.8372       | **16.3%**  | 22.2       | 9 / 7                        |
| `-qTAeVGl_e8`（音乐/歌唱） | 0.4741       | **52.6%**  | 76.7       | 4 / 6                        |
| **均值**                   | 0.8059       | **19.4%**  | —          | —                            |

结论三条：

1. **同模型不同运行时不是逐词等价的**：纯语音段可以完全一致（0%），音乐段差到 52.6%，
   均值 19.4%。**两侧输出不可混用**（换运行时 = 换转写结果，质检基线随之漂移）。
2. **ctx-off 压住了大循环但没压干净**：最大重复 n-gram 仍有 9 次（cpp，`026dzf-vc5g`）——
   与 2026-10-09 评论一致；差异集中在**循环触发点不同**的段落，这也解释了音乐段为何差最大。
   解码层参数在两个后端都不存在，护栏只能放在解码之后（后端无关的重复护栏见 #418 评论）。
3. 因此「换运行时」不能用「同模型、输出一样」来论证；本票的裁决（生产保持 whisper.cpp）
   建立在**计时/内存 + 不可混用**两条证据上，而不是建立在等价性上。

**⑨ 与外部 benchmark 的对照：本机结论不普适（2026-10-09 追加）**。网上主流结论与我们的
四格相反——[Bill Mill](https://notes.billmill.org/dev_blog/2026/01/updated_my_mlx_whisper_vs._whisper.cpp_benchmark.html)
（M1 Ultra，同 turbo 权重，hyperfine 10 次）测出 **mlx-whisper 快 2.03×**；`anvanvan/mac-whisper-speedtest`
（M4 24GB）mlx 1.02s vs cpp 1.23s；而 whisper.cpp #1598（M1）反过来是 **cpp+CoreML 快于 MLX**。
我们的机器是 **M2 Pro / 12 核 CPU / 19 核 GPU / 32GB**。为此补测了更长的音频（原始数据
`.scratch/keyframe-bench/long_audio_373s.json`、`long_audio_174min.json`、`crossover_592_876.json`、
`decoder_interleaved.json`）：

| 音频长度                        | whisper.cpp   | mlx-whisper        | 谁快                                   |
| ------------------------------- | ------------- | ------------------ | -------------------------------------- |
| 64–93s（四格，空机，每格 8 次） | 4.30s（中位） | 4.69s（中位）      | cpp 1.09×（两轮独立复现）              |
| 373s（6.2 分钟）                | 14.3 / 14.4s  | 13.8 / 19.1s       | **无可靠差异**（同一配置两轮抖动 38%） |
| 592s                            | 41.4 / 44.9s  | 39.7 / 36.3s       | MLX 略快，噪声内                       |
| 876s                            | 31.9 / 34.1s  | 53.1 / 60.6s       | **cpp 1.6–1.9×**                       |
| 1046s（17.4 分钟）              | 57.1s         | ~43.6s（单次口径） | MLX 1.31×（仅 1 轮）                   |

**只有第一行可信**（空机、每格 8 次、两轮独立复现）；下面四行是同一台机器上、
分辨率不足的测量，**不作为结论**。876s 与 1046s 两行方向相反（前者 cpp 快 1.6–1.9×，
后者 MLX 快 1.31×）就是噪声的直接证据——差异来自 cpp 解码耗时的方差，不是运行时优劣。
原因如实记录：

1. **测量期间机器不空**（并行 session 的 Playwright，load 5.1→9.4；四格那轮是 2.9→3.3）。
   同一配置两次跑出 49.7s 与 80.6s（差 62%），单次值已被噪声淹没。
2. **cpp 的解码耗时本身高方差**：同一段 10–15 分钟音频，`batchd` 在 7.5s–43.6s 之间跳
   （取决于温度回退/循环触发），这会同时污染「谁快」和交叉点位置。

可以确定的只有两条：**外部那个 2× 优势在本机复现不出来**（最好的情况也只是 MLX 略快，
且被噪声覆盖），以及**差异的方向与 GPU 宽度一致**——M1 Ultra 的 GPU 核数是我们（19）的
2.5–3.4 倍、带宽 4 倍，MLX 对 GPU 宽度更敏感。已排除两个更省事的解释：**不是 `-fa`**
（核对他用的 revision `679bdb53`，`flash_attn` 默认值同样是 `true`），**也不是版本代差**。
顺带证伪一个候选优化：关掉 beam search（`-bs 1 -bo 1`）交错实测只有 **1.08×**（噪声内），
词级差异 0.8%——**不采用**。

**对裁决的影响**：不变（生产仍是 whisper.cpp），但**理由要换**——不是「MLX 慢 62%」（那是
⑥ 已修的口径混用），而是「生产长度上持平 + cpp 无 Python/venv 依赖 + 门禁已按它建成」。

**长音频重测条件（2026-10-10 裁决）**：本表的结论只在生产长度（64–93s）成立，而上面暴露的
三个测量陷阱必须由协议防住。**触发条件**（不触发就不测）：出现真实的长音频批处理负载——
平均音频 >10 分钟，或 ASR 总时长与 TTS/渲染同量级（今天 ASR ≈5s/视频、TTS 主导 → 未触发）。
触发后按以下协议，每条对应本轮一次真实踩坑：

| 协议要求                                                    | 防的是                                                    |
| ----------------------------------------------------------- | --------------------------------------------------------- |
| 空机守卫：记录 `load_avg`，>4 中止改期                      | 本轮 5.1→9.4 的污染（同配置跑出 49.7s vs 80.6s）          |
| **每进程只做一次转写**，两侧口径逐字节对齐                  | ⑥ 的 8.33s 错误：MLX 的两次转写被拿去和 cpp 单次并列      |
| cpp / mlx 交错执行                                          | 热漂移与负载漂移                                          |
| 每侧 ≥5 次，报**中位数 + IQR**，不用均值                    | 每格首条含一次性 Metal 冷编译（6.89s vs 其余 1.36–1.82s） |
| 同时记录 cpp 的 `batchd`                                    | 同段音频 7.1–43.6s 的摆动；落在摆动内的「胜利」不是胜利   |
| 两个长度（~5 分钟 / ~15 分钟）                              | 交叉点与长度相关，单点不能外推                            |
| **决策规则：两侧 IQR 不重叠才算差异**；重叠即维持现状并记录 | 给「持平」一个明确结论，而不是靠 1.31× 这种单轮数字       |

**范围提醒**：真触发时要比的是**部署 vs 部署**——cpp 一次性进程 vs `whisper-server`（brew 已装）
vs MLX 常驻 worker，而不是 ⑥ 的进程 vs 进程。那是一个新实验，不是本节的重复。

**⑩ CoreML / ANE encoder 的收益上限（2026-10-09 实测占比）**：CoreML 与 ANEForge 都**只加速
encoder**，所以先量 encoder 占多少。whisper-cli 自报计时（turbo、ctx-off）：

| 音频                 | encode 占比             | 解码侧（batchd+sample）占比        | 理论上限（encoder 归零） |
| -------------------- | ----------------------- | ---------------------------------- | ------------------------ |
| 78s（四格均值，n=8） | **43%**（2.05 / 4.75s） | 未记录（该轮只抓了 encode/decode） | 1.75×                    |
| 373s                 | **56%**（7.95 / 14.2s） | —                                  | 2.3×                     |
| 1046s                | **37%**（21.3 / 57.4s） | 58%                                | 1.6×                     |

占比算法：`cli_timings.encode_ms ÷ cli_timings.total_ms`（whisper-cli 自报，逐次记录在产物
`results[].cli_timings`；78s 行取四格那轮 8 次的均值，373s/1046s 行见
`long_audio_373s.json` / `long_audio_174min.json`）。

结论：**收益有天花板，而且上游数据不支持「CoreML 比我们现在的 Metal encoder 更快」**——

1. encoder 占 37–56%，所以任何「只加速 encoder」的方案上限就是 1.6–2.3×；
2. 上游唯一一组 CoreML / Metal 同机 per-call 对比（[ANEForge PR #3905](https://github.com/ggml-org/whisper.cpp/pull/3905)，
   M5 Pro，fp16）里 **CoreML 反而比 Metal 慢约 2×**（medium 236ms vs 120ms，tiny 11.2ms vs 7.3ms）。
   README 那句「more than x3 faster」的基准是 **CPU-only，不是 Metal**——本机 `-ng` 实测
   CPU-only 慢到跑不完（1046s 音频 550s 被中止，Metal 同一段 57s），所以那个倍数不能外推；
3. 真正比 Metal 快的是 **ANEForge**，但 per-call 也只有 1.0–1.3×（tiny 1.3×、small 1.0×、
   medium 1.0×），折算到总时长约 **1.0–1.1×**，且要走 Apple 私有 API（上游自述 research path）。

代价（无论走哪条路）：`WHISPER_COREML=1` 是**编译期**开关（brew 无此选项，本机 `otool -L`
确认当前 `whisper-cli` 不含 CoreML 框架）、需为每个模型生成 `.mlmodelc`、且本机**没有
Xcode.app**（`xcrun coremlc` 不存在）。**故不引入**：ASR 不是墙钟瓶颈（TTS 才是），每视频
ASR 只有约 5s。若将来 ASR 成为瓶颈，先测 `-bs 1`（本机实测仅 1.08×，已证伪）与 ANEForge，
再考虑 CoreML。护栏与重测条件见 `docs/research/keyframe-extraction-research.md` §17.5。

**⑪ 语言默认值不是 auto-detect（2026-10-09 实测，纠正此前说法）**：whisper-cli 的
`-l LANG` 默认是 **`en`**（help 写 `-l LANG [en]`，stderr 实测打 `lang = en`）——
**不传 `-l` 就是强制英文，不是自动检测**。此前把 `transcribeVideo` 描述成「靠自动检测」是错的。
实测后果：中文音频**仍然返回中文**（多语模型不会翻成英文），但**专有名词退化**——同一段中文
素材（`_mlx-vs-kaggle-ab/mlx-narrative-calm-zh_000.wav`），`lang = en` 出 `DeepSeq`，
`lang = auto` 出 `DeepSeek`（自动检测 p = 0.998）。修复按调用方语义分开，**唯一的生产调用者
行为不变**：

| 调用方                             | 语言口径         | 说明                                                                                                           |
| ---------------------------------- | ---------------- | -------------------------------------------------------------------------------------------------------------- |
| TTS 质检回读（`quality-gate.mjs`） | `-l en`          | 英文配音本来就该用 en；原先靠「默认恰好是 en」，现在显式钉住（`languageHint` 此前只是被塞进 `meta`、从未生效） |
| `understandVideo`（任意来源视频）  | `-l auto`        | TikTok/YouTube/Bilibili 不保证英文；该路径目前 dormant（无生产调用者），接消费者时即正确                       |
| `transcribeVideo` 其他调用         | 不传 → 继承 `en` | 新增 `options.language`，不传则与修复前逐字节同命令                                                            |

验证：`video-understand.test.mjs` 新增 2 条（变异检查确认有判别力：注入变异体后新测试失败，
还原后逐字节一致）；真实中文素材冒烟（同一 wav 两种口径的文本对照，见上）；
short-video 全量 **3952 passed**（191 文件，无回归）。

## VLM Asset Analysis

The pipeline uses two independent Python subprocesses managed by `visual-analyzer.mjs`:

1. **Focus detector** (`focus_detector.py`, OpenCV) — fast spatial analysis (~180ms/image, <1s startup, ~200MB peak)
2. **VLM** (`vlm_analyzer.py`, engine declared in `lib/vlm-model.json`) — semantic analysis (~20-30s/image, ~100-120s/video, 12-17s model load)

Two-phase execution: Phase 1 `detectFocus()` batch → `closeFocusDetector()` (releases ~200MB) → Phase 2 `describeImage/Video()` + `analyzeFit()` → `closeVisualAnalyzer()` (releases ~11GB).

Graceful degradation: if Python or model unavailable, returns empty strings. Pipeline continues with keyword-only matching.

Video analysis timeout: 180s (`RESPONSE_TIMEOUT_MS`).

> Decisions: ADR-0009 (VLM), ADR-0015 (Focus detection). Alternatives survey: `docs/research/asset-focus-detection-alternatives.md`

### 引擎与视频输入（#542 L1/L2，2026-10-10）

`lib/vlm-model.json` 是引擎的单一真值源，两个进程同读（`vlm_analyzer.py` 加载权重、
`vlm-model.mjs` 出缓存键材料），改引擎只改这一个文件：

| 引擎                       | `videoInput` | `concurrency` | 说明                                                                                                                                   |
| -------------------------- | ------------ | ------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| **`minicpm`（默认）**      | `frames`     | 2             | MiniCPM-o 4.5 4bit（5GB）。无原生视频支持，调用方抽帧（`extract_frames`）；支持 ASR/音频。                                             |
| `qwen3-vl-moe`             | `native`     | 1             | Qwen3-VL-30B-A3B-Instruct-4bit（17GB）。显式 `--engine` 选用；**视频文件直接进模型**，由 mlx-vlm 按处理器的 `fps=2.0 / max_frames=768` 自采样（阈值 384s）。 |
| `qwen3-vl-thinking`        | `native`     | 1             | 同上，推理链版；已裁决不用（短档回退率未知）。                                                                                         |

`concurrency` = **这台机器能同时装几个该引擎的实例**，即 VLM 进程池大小
（`VLM_CONCURRENCY` 环境变量仍可覆盖，用于实验）。它必须跟着引擎走：
2026-10-10 实测两个 Qwen 实例（34GB）在 32GB 机器上触发 Metal
`kIOGPUCommandBufferCallbackErrorOutOfMemory`，**第二个 worker 的 warmup 死掉、
两个分析一起静默降级成空描述**——默认值 2 是给 5GB 引擎定的，换引擎必须同时换它。

`videoInput` 是能力声明，不是引擎名推断：**Node 侧按它决定要不要建分窗计划**
（`asset-sourcer.mjs` Phase 2.5 只在 `frames` 时构建），**Python 侧按它决定分派**
（原生视频 vs 抽帧）。两侧都在加载时 fail-fast，缺值或非法值直接报错——静默默认会
重建这个字段要消灭的漂移。

**分窗计划（#414/#531）对 `native` 引擎不参与**：`window`/`windows` 是给抽帧引擎
限定每次调用看多少视频的设备；原生引擎自己采样，生产路径上不再有窗。分窗代码保留
（`frames` 引擎 + bench 契约），不是死代码。

`sourceMode` 记录模型实际看到了什么：`native`（视频文件直进）/ `frames`（ffmpeg 抽帧，
窗口请求或 `frames` 引擎）/ `degraded`（分析失败）。

### 语义 Prompt 契约（#334，2026-10-27）

- **`## Fit` 是单词判定**（`cover` / `contain`），不再让模型预测「会不会被放进 9:16 画布」。
  先输出 `## Critical Edge Text`，Fit 由它推导；单独的 `## Reason` 已移除，解释合并进
  Critical Edge Text——media patch 展示的正是这个字段。
- **claim 模式只去掉重复的 Reason**，保留 `Description` / `Subjects` / `Content Kind`：
  `Subjects` 进 `scoreCandidate` 的分数（hook gate 读这个分数），`Content Kind` 进
  `asset-analysis.json` 与 media-patch 评审。图像另有 Critical Edge Text / Fit；视频没有 Fit。
- **claim 上下文是任务前的 preamble**（scene narration + desired visual），不是 `##`
  section：放成 section 会被模型当输出填成散文/游离分数，或把标签回声进 `## Fit` 导致
  枚举解析失败。
- **`asset-analysis.json` 不再写 `reason`**（#990）：`#334` 之后该字段恒 null，写进 artifact
  只会让评审把「模型没给」读成「契约丢了」。解释仍在 `Critical Edge Text`；`#294` 二次主体
  检查自己的 `## Reason` 走 IPC 的 `subjectMatchReason`（旧缓存条目按 legacy `reason` 读），
  不写 artifact，评审摘要也不再打印 `// Reason:`。
- **改 prompt 必须同步 bump `VLM_CACHE_PROMPT_VERSION`**（`lib/vlm-cache.mjs`），否则旧
  缓存继续服务旧答案形状。当前 `v6-2026-10-27`（以该文件顶部为准）。
- **bump 之后回收旧条目（#992）**：`node scripts/short-video/prune-vlm-cache.mjs` 默认只报告、
  `--apply` 才删（`--content <slug>` / `--dir <cache-dir>` 可限范围）；只删 `meta.promptVersion`
  不匹配的 `{64-hex}.json`，当前版本、`.tmp`、无法解析与其他文件保留。时机是 bump 后的下一次 run
  前、且无并行 run 写同一个包；run 启动时只告警可回收条数，不会自动删除。
- **prompt 体积是门禁项（#991）**：图片 base 从 #334 前的 1079 字符涨到 1446（**+34.0%**）。
  两块规则合计 783 字符（`_CRITICAL_EDGE_RULE` 380 + `_FIT_RULE` 403），它们替换掉旧的
  Reason 段落，净增 367 字符。**决定是接受该体积、不压缩**：
  收敛回 `1079 × 1.05 = 1133` 要砍掉约 40% 规则文本，而那正是让 Fit 由边缘证据推导、不再
  cover/contain 摇摆的映射；省下的每次几百字符换不回已付的实测代价。上限锁在
  `__tests__/test_semantics_prompt_budget.py`——逐常量 + 两种 claim 组合（固定 claim 样本：
  image base 1446 / image claim 2136 / video base 534 / video claim 1351），**只能变小不能变大**，
  失败信息点名超限常量与超出字符数。以后要再往 prompt 里加解释，先跑绿这条门禁或重新裁决。
- **relevance 判分是旁白级支撑（#1449，2026-11-19）**：人工 GT 的「可用」口径是
  **旁白层面的同类主体/场景/机制支撑**，不是 assetNeed 的精确主体。首轮与二次主体检查都
  明确接受 generic / different-brand 实例、事件发生地（舞台、机房）和机制示意；logo-only、
  风格化海报或抽象 CGI 记 0-30；`Desired visual` 标为 `(optional)`，只是偏好而非唯一标准。
  阈值与 40–59 二阶段保持 #294 的 60 / 40–59 不变（本票不调阈值）。
  退化输出（token 重复或缺少 `## Relevance`）由 `run_vlm_inference_with_retry` 重试一次，
  仍退化则抛错按工具失败处理，不伪装成内容判定；`max_tokens` 提到 1600 以容纳长图的多段
  输出。改 prompt 已同步 bump `VLM_CACHE_PROMPT_VERSION` 到 `v7-2026-11-19`。
  同一套 102 条人工 GT 复评：FPR 9.8%（6/61）、FNR 19.5%（8/41）、accuracy 86.3%，
  退化/空分 0 例（旧 prompt 为 6 例）；分群与人脸子集见
  `docs/research/vlm-relevance-accuracy-test-design.md` §5.5。

### A1 转写接线（#542 L3，2026-10-10）

**视频资产的 ASR 转写随 prompt 一起进语义分析**——这是 Q&A bench 里唯一活下来的
质量杠杆（原生臂 +3.6pp，p=0.087，n=276）。链路：

```
asset-sourcer Phase 3a
  → transcribeVideo(absPath)          whisper.cpp（-mc 0 ctx-off + 重复护栏），
                                      每个资产一个 mkdtemp 目录，跑完即删
  → opts.transcript                   空串/失败 → 不带（fail-open）
  → visual-analyzer.mjs               request.transcript 直传
  → vlm_analyzer.build_semantics_prompt(is_video, claim, transcript)
  → vlm-cache.computeCacheKey         转写 sha256 进键 + PROMPT_VERSION bump
```

- **口径与 bench 逐字一致**：转写头 `视频的语音转写（可能不完整、可能有错）：`、
  截断 2000 字符、位置在任务描述**之前**（bench `block` 模式）。测量臂用的就是这个
  形状，生产复刻它而不是另发明一个。跨文件等式由 `__tests__/test_transcript_prompt.py`
  钉住（Python 侧常量 == `bench_prompt.ASR_HEAD` / `DEFAULT_MAX_CHARS`）。
- **探测到无音轨就跳过**：`probeMedia.hasAudio === false` 的资产不转写（stock b-roll
  本来就没话）；`hasAudio` 未知时仍然尝试，失败即回落纯视觉。
- **进 prompt 的是护栏收敛后的文本**：`transcribeVideo` 的出口已经过重复护栏
  （见 §ASR ④b），所以循环段被替换成「首次出现 + `[重复×N已收敛]` 标记」，标记本身
  也会进 prompt。这是**刻意保留**的差异（bench 的对照臂喂的是未收敛文本）：污染转写
  的唯一去处是下游，把 14 次重复原样喂给模型既虚增 prompt 又误导；标记让模型知道
  这里发生过收敛。标记的去留（剥离 vs 保留）属于 #540「下游处置」一轴的待判项。
- **产物留痕**：`asset.transcriptChars`（Python 回传的**实际进 prompt** 字符数，
  null = 本次分析没有转写）、`asset.transcriptGuard`（护栏报告）；两者都进
  `asset-analysis.json`。缺转写是**事实**，不是要靠推断的缺口。
- **图像不受影响**：无音频通道，传了也忽略。

### 统一视频装载层（#417）

`lib/video_loader.py` 是帧/音轨/转写唯一的解码入口：三份产物共享同一时间轴
（帧时刻 ⊂ 音频段边界 ⊆ 转写段边界），模型格式由适配器决定。

```python
from video_loader import load_video, to_text_interleaved, to_minicpm_units

r = load_video("/abs/clip.mp4", {
    "frame_times": [0.0, 1.0, 2.0],   # 绝对秒；来自 window plan / 选帧层（装载层不选帧）
    "want_audio": True,               # 16k 单声道 wav 段 = 帧时刻链 [t_i, t_{i+1})
    "asr": {"engine": "mlx", "model": "whisper-large-v3-mlx",
            "condition_on_previous_text": False},
    "asr_runner": engine,             # 注入 seam：返回 {language, text, segments}
    "cache_dir": "output/<slug>/.vlm-cache",
})
to_text_interleaved(r)                # prompt 用的转写文本（缺失时 ""）
to_minicpm_units(r)                   # 官方「1 帧 + 1 段音频」单元，≤64 帧
```

- **音频只有两种出口**：wav 段（单元适配器）与转写文本（prompt）。**不做波形直喂**——
  #391 实测纯视觉 67.0% → 原声直喂 50.0%（−17pp，p=2.5e-06）；转写文本 73.2%
  （单臂 p=0.087、四方法合并 p=3.9e-05）。单元路线实测无增益且慢 5-10×，保留作引擎契约。
- **转写一律 ctx-off**（见上一节 ②）：MLX `condition_on_previous_text=False`、
  whisper.cpp `--max-context 0`。
- **转写出装载层前过重复护栏**：`transcript.repetition_guard` 记录是否被判污染/
  是否被改写（段级与整篇分别收敛，见上一节 ④b 的实测边界）；loader 版本因此
  升到 3（v1 无护栏、v2 只收单 token 循环，两者的缓存都不复用）。
- **引擎缺失或抛错不炸装载**：`transcript.status ∈ {unavailable, no_audio,
not_requested}` + 原因；放行与否由调用方门禁决定（INFRA 语义，与
  `tts/quality-gate.mjs` 一致）。
- **缓存 key** = sha256(loader 版本, 视频内容 hash, 帧时刻集合, want_audio, audio_sr,
  ASR 规格) → `{cache_dir}/{key}/{manifest.json, frames/, audio/, transcript.json}`；
  帧集合或 ASR 开关一变 key 必变，同 key 重跑不重解码。
- **生产抽帧已走装载层**：`vlm_analyzer.extract_frames` 把 `-vf fps=` 网格交给
  loader，算术网格走单次 `fps=` 解码快路径（30s 素材三种窗口形态实测 JPEG
  SHA-256 逐帧等同旧命令）。末点 `t == duration` 取片尾最后一帧；越界时刻按
  ffprobe 时长夹取。

单测：`scripts/short-video/__tests__/test_video_loader.py`（S1/S4/S5/S6/S7 + 适配器）。

#### 装载层的生产归宿（#542 L4）

引擎切到 `native` 之后，**装载层在生产上零调用者**：唯一的生产调用链是
`vlm_analyzer.extract_frames`（窗口/抽帧路径）→ `load_video`，而该路径只在带窗请求
时走到（任何引擎，uniform 策略；`frames` 引擎的无窗请求走 mlx_vlm 或 ffmpeg
scene-detect，均不经装载层）；转写由 JS 侧 `transcribeVideo`（whisper.cpp）负责，
不经装载层。装载层保留为 `frames` 引擎（`--engine minicpm`）的契约路径，不删；
逐 API 的生产调用者审计与保留理由见
[`keyframe-extraction-research.md` §Q41㉕](research/keyframe-extraction-research.md)。

## B-roll Generation (FastVideo MLX)

Scene-matched generated media, on-device. Default tier `fastmetal-5b` — FastVideo `FastMetal-5B-QAD` (Wan2.2 TI2V 5B, #298); the legacy `fastmetal-1.3b` (`FastMetal-1.3B-QAD`) is a **manual** escape hatch: set `BROLL_MODEL=fastmetal-1.3b` before the run. There is no runtime failover between tiers — a 5B timeout or non-zero exit fails every job in that batch (`runner.mjs` `failAll`), and a scene is re-attempted only by rerunning the stage on whichever tier `BROLL_MODEL` selects. A 1.3B retry would also need the other prompt family (#922) and costs 240s per clip vs 600s for the 5B (`MODEL_TIERS`), so the switch stays an explicit operator decision. Per-tier drivers, parameters, and time estimates are declared in `lib/b-roll/runner.mjs` `MODEL_TIERS` — the code is the source of truth.

**#355 — one default chain, overrides optional.** A scene that omits `mediaStrategy` (or keeps the legacy `"asset"`) follows the same ladder: claimed stock (stock video first, #301/D1a) → external news video → library reuse / upscale → generation (T2I fast path by default; T2V only with a declared motion prompt and video budget) → pure layout for CSS-only scenes. The field is now an override, not a required per-scene choice. Rungs 1-3 are the existing Step 1.5 sourcing → cross-content reuse cap → upscale pipeline; this ticket adds the video-over-image ordering and the generation rung/gate, not a rewrite of supply (supply structure is #310's slice). Strict stock-vs-news tier ordering and per-visualType tuning remain open (#1030):

| Field            | Value                   | Effect                                                                                               |
| ---------------- | ----------------------- | ---------------------------------------------------------------------------------------------------- |
| `mediaStrategy`  | absent or `"asset"`     | **default chain** — source, then budgeted generation if sourcing leaves the scene empty              |
|                  | `"source-only"`         | source stock only; never generate (the old `"asset"` semantics)                                      |
|                  | `"b-roll"`              | skip sourcing, generate 2 video candidates                                                           |
|                  | `"asset-then-broll"`    | source first; generate video only if the scene ended up without media                                |
|                  | `"ai-image"`            | skip sourcing, generate 2 static-image candidates (T2I, #155 — see below)                            |
|                  | `"asset-then-ai-image"` | source first; generate an image only if the scene ended up without media                             |
|                  | `"blender"`             | produced asset, a peer of the overrides above (#1852) — no sourcing, no generation; 1.5e attaches it |
| `aiVideo.prompt` | string                  | required for explicit video strategies; auto-selects T2V in the chain when present                   |
| `aiImage.prompt` | string                  | required for explicit image strategies — 6 dimensions (video template minus CAMERA/MOTION)           |

The chain's generation rung derives its still prompt from `assetNeed` (explicit or #354-derived), then the voiceover, when no `aiImage.prompt` is declared; the VLM gate judges candidates against that same text. A chain scene with no prompt text at all cannot generate and stops at the layout rung.

**HITL budget gate (the chain's precondition, D5).** Implicit generation spends GPU, so it is bounded and approved:

- `node generate-broll.mjs --content <dir> --plan` writes `output/<dir>/media-chain-plan.json` and prints the plan without probing dependencies or generating.
- **Approval defaults to ON since #1296** (`main.mjs`): a run that forgot a flag used to leave every chain scene at `approval-required` and ship text-only, which is how `baidu-token-exchange` and `zhipu-valuation` went out with no imagery on 2026-11-13. Pass `--no-auto-generate` to go back to "ask me first"; a leftover `--approve-auto` is still accepted but cannot override the opt-out. `generate-broll.mjs` keeps its explicit `--approve-auto` (it is the standalone, spend-only entrypoint). Explicit overrides (`b-roll` / `ai-image` / …) never needed it.
- Spend is still bounded and visible: the plan is printed before any GPU starts, and per-run caps (one content-package invocation) default to **4 chain scenes** and **1 chain T2V clip**; the rest fall back to T2I (then budget-skipped). Each rerun is a new run. Override with `--auto-budget N` / `--video-budget N`. Rationale: T2I is ~30s per candidate; one T2V clip is ~10-20 min, so a 20-scene chain without caps would be hours of GPU.
- The plan records every scene's decision (`generate` / `approval-required` / `budget-skipped` / `skip`), form, prompt source, and the budgets in force. The report's `auto` entries also carry `form` and `promptSource`.

`verify-video.mjs --pre` enforces the explicit contract (rule `B-roll strategy contract` in `lib/scene-rules.mjs`): an unknown strategy value FAILs, a video strategy with a missing or blank `aiVideo.prompt` FAILs, an image strategy with a missing or blank `aiImage.prompt` FAILs, and `mediaOptOut: true` on a generating scene WARNs and skips — a deliberate CSS-only scene is a choice, not an error. Omitting `mediaStrategy` no longer WARNs: it is the default chain. The hook is the exception: a hook with no media and `mediaOptOut: true` FAILs (the flag is deprecated there — write `media: null` for a deliberate CSS-only hook), and hooks never enter the implicit chain (they are curated per package, #299).

**Produced media, beside generation — not above sourcing (#1852).** `mediaStrategy: "blender"` declares a file rendered out of band (`blender -b -P`, skill `blender-video`): Step 1.5e attaches `blender.asset` — a path relative to the content dir, e.g. `assets/blender/turntable.mp4` — to `scene.media` in memory, with `blender.template` kept as provenance (`source: "blender:<template>"`). Nothing is sourced and nothing is generated, because the declaration itself says stock cannot carry this picture — not because a produced file outranks one. Treat it as a peer of the generating overrides: it is never chosen for a scene that did not ask for it (`auto: false`), it is never a fallback step in the chain, and picking between it and `b-roll` / `ai-image` is a fit decision — Blender for exactness and repeatability (crisp type, a real product angle, the same frame every render, no model drift), generation for variety, footage-like motion and shots that do not need exactness. The exclusion sits in `skipsMediaSourcing` next to the candle carve-out, so a `blender` scene is also never an unfilled stock slot in the asset-gap ledger — a gap there could only be closed by hand, which is the trap `media: null` is excluded for. A declaration without `blender.asset` FAILs preflight, and a declared file that is not on disk is reported by Stage 1.5e and then fails the media gate — the chain never silently backfills it. Probe the render machine before planning one: `node scripts/short-video/probe-blender.mjs --gpu --json` reports binary, version and the device Blender actually sees. Feasibility depends on that hardware (9.6 s/frame 1080×1920/48spp on an M2 Pro vs 160 s/frame on an Intel i7-4770HQ, where EEVEE crashes).

**Producing the file** — `node scripts/short-video/render-blender.mjs --content <pack> [--scene <id>] [--force] [--dry-run]`. It reads the pack's scene data, plans every `mediaStrategy: "blender"` scene from its `blender` block, and only then touches disk:

| `blender.template`                       | Kind  | Builder                          | Output                                                                   |
| ---------------------------------------- | ----- | -------------------------------- | ------------------------------------------------------------------------ |
| `text_sting`                             | still | `build_text_scene.py`, one frame | PNG with alpha at `blender.asset` (must be `.png`); needs `blender.text` |
| any `templates/<name>.json` in the skill | clip  | `build_scene.py` frame sequence  | mp4 encoded from the frames (`libx264`, CRF 16)                          |

Optional overrides on the block: `resolution` (`"1080x1920"`), `samples`, `duration`, `orbit`, `font`. Frame rate is **not** an override — the template owns it (`build_scene.py` has no `--fps`), and a declaration whose `fps` disagrees with the template is rejected rather than encoded at the wrong rate, which silently retimes the clip. The asset on disk wins — an existing file is skipped unless `--force`, so a hand-tuned render is never clobbered. `--dry-run` prints the exact commands and renders nothing; the skill dir comes from `BLENDER_SKILL_DIR` or `~/.agents/skills/blender-video`, the binary from `BLENDER_BIN` or the usual install paths. Rendering stays a manual rung on purpose: it needs Metal/GPU, Blender ≥ 4.2 and CJK fonts, none of which CI has. After it finishes, rerun the media track so Stage 1.5e attaches the new files. `text_sting`'s defaults live in the skill's `templates/text_sting.json` (1080×1920, 32 spp, gold, Hiragino Sans GB); the block can still override `resolution` / `samples` / `font`, and a skill without the file falls back to the same values. A golden-image self-check (`scripts/short-video/__tests__/blender-golden.test.mjs`) renders one preview frame per template and compares it against `scripts/short-video/__tests__/fixtures/blender-golden/` (mean |Δ| < 0.25/255, max ≤ 8); it skips where Blender or the skill is absent, and `BLENDER_GOLDEN_UPDATE=1` refreshes the goldens after an intended look change.

**Transparent output on the Remotion side (smoke test, 2026-12-18).** Three transparent carriers were rendered through the production entry (`scripts/short-video/remotion/src/Root.tsx` → `ShortVideo`, one `mode: "fullscreen"` scene): a `.png` with alpha (`<Img>`), a ProRes 4444 `.mov` (`<Video>`), and a VP9 `.webm` with alpha (`<Video>`). All three keep alpha — the transparent corner samples the scene canvas, an opaque pixel samples the source colour. The PNG and the WebM decode out of the box; the WebM must be encoded from the RGBA PNG sequence with `libvpx-vp9 -pix_fmt yuva420p -auto-alt-ref 0` (ffprobe's `pix_fmt` still reads `yuv420p`; the alpha is in the `alpha_mode=1` side data — check with `alphaextract`). ProRes needs `@mediabunny/prores` registered by the composition entry before `registerRoot()` — both the dependency and `registerProresDecoder()` in `Root.tsx` are in place; without it `<Video>` fails with the WebCodecs error, and an entry that calls its own `registerRoot()` (the render-test fixtures) does not inherit the registration. See `docs/proposals/proposal-blender-deterministic-media.md` §9 step 4.

**Where it runs**: Step 1.5d of `main.mjs`, after upscale. A 480×832 clip trips the "short side < 720" rule, so the assigned media carries `upscale: false` — that covers both upscale boundaries (Step 1.5b and `render-remotion.mjs`'s copy-to-`public/` step), and a generated clip never reaches Real-ESRGAN. Standalone entrypoint: `node scripts/short-video/generate-broll.mjs --content <dir>` (`--help` lists the flags; `--force` regenerates past the cache, `--scene <id>` targets one scene while iterating on a prompt).

**Non-destructive**: a gated winner is assigned to `scene.media` in memory. `scene-data.mjs` is never rewritten, so every rerun starts from the same declared intent and a content dir shows no diff from the stage alone.

**Report**: `output/<contentDir>/b-roll-report.json` — per scene the strategy (chain entries say `auto`), resolved `form`, `promptSource`, `promptHash`, `round`, status, every candidate with its score and the VLM's reason, and the winner. It is the agent's iteration input. Two gates read it, and they do not have the same authority:

- `verify-video.mjs` renders it as the `B-roll Checks` block, the readable B-roll summary HITL reviews; a scene short of `won` is a **warning** there and does not block publishing on its own.
- `main.mjs` Step 1.6 (`lib/final-media-gate.mjs`) is the **hard** gate. A media-dependent layout (`media-first` / `media-overlay` / `media-bottom-bar` / `media-split`, plus `media-led` — a hook layout, so a non-hook scene declaring it also lands here) that still has no `scene.media` after sourcing, patch, upscale and generation exits 1 with `missing-media`; the run never reaches render or `verify-video.mjs`. The hook is enforced the same way (`missing-hook-media`), and `layout: "media-led"` + `media: null` fails as `explicit-null-on-media-led-hook` instead of passing as a CSS-only waiver.

When Step 1.6 fails, the error adds each scene's declared strategy or b-roll report status when known, then lists the three recovery paths: rerun the pipeline (Step 1.5 re-enters sourcing for chain / asset-then-\* scenes and generation for b-roll / ai-image scenes); rewrite the prompt and regenerate with `node scripts/short-video/generate-broll.mjs --content <dir> --scene <id>` (`--approve-auto` for a chain scene; `BROLL_MODEL=fastmetal-1.3b` switches tier manually); or move the scene to a CSS-only layout (`hero-center` / `stacked-cards`) when it does not need media.

### Tier parameters

`MODEL_TIERS` in `lib/b-roll/runner.mjs` declares each tier's driver, resolution, frames, decoder, and time estimate — the code is the source of truth. What it cannot say is why the legacy 1.3B parameters are fixed:

| Parameter (fastmetal-1.3b) | Reason                                                                         |
| -------------------------- | ------------------------------------------------------------------------------ |
| 480×832, 81 frames, 16fps  | portrait native — the spike's landscape clips lost both edges to the 9:16 crop |
| int8                       | baked into the checkpoint; there is no runtime quantization flag to set        |
| `taehv` decode             | the decoder that fits this footprint                                           |
| 3-step DMD `1000,757,522`  | the distilled schedule; the full one blows the time budget                     |
| `maxSequenceLength 512`    | the prompt's token budget — a longer prompt truncates silently                 |

Timing: `fastmetal-5b` measured 459–595 s per clip on M2 Pro (the CLI estimate prints 600); the legacy `fastmetal-1.3b` measured ≈235 s per clip on M3 Max (estimate 240).

**Tier B** — refine pass, `wan-vae`, full-precision DiT — OOMs on M3 Max. Quality gains come from the prompt, not from these knobs.

In `mlx_wan_batch.py` every job denoises before anything decodes: `taehv` calls `mx.clear_cache()`, which evicts the compiled DiT, so interleaving decode would re-trace per clip. Preserve that ordering.

### Dependencies

| Env var                | Default                                                                                                    |
| ---------------------- | ---------------------------------------------------------------------------------------------------------- |
| `FASTVIDEO_REPO`       | `scripts/short-video/experiments/fastvideo-spike/repo` (gitignored checkout)                               |
| `FASTVIDEO_PYTHON`     | probes `repo/.venv/bin/python3`, then `~/.video-tts-env/bin/python3`                                       |
| `BROLL_MODEL_ROOT`     | unset → HF cache snapshot of `FastMetal-1.3B-QAD` (1.3B driver only — the 5B driver has no `--model-root`) |
| `BROLL_MLX_CHECKPOINT` | unset → discovered under `BROLL_MODEL_ROOT`                                                                |

The repo-local venv is the working interpreter — `~/.video-tts-env` lacks `cloudpickle`. A `FASTVIDEO_PYTHON` you set yourself is honored as given, with no fallback. When a dependency is missing the stage prints `⚠️ B-roll skipped: …` and the pipeline continues without generated media.

**Checkpoint (5B, default)** — `FastVideo/FastMetal-5B-QAD`, ships pre-quantized (no runtime quantization flag). Its HF-cache snapshot carries `text_encoder/` config only, and the `taew2_2` decoder weights come from raw.githubusercontent.com at runtime — outside `HF_HUB_OFFLINE`'s reach, so prefetch them once for offline runs (see the #298 eval report).

**Checkpoint (1.3B)** — `FastVideo/FastMetal-1.3B-QAD`: DMD2-distilled 1.3B Wan 2.1 with an INT8 quantization-aware-trained DiT, **Apache-2.0**, so generated clips need no license review before publishing. The `FastWan2.1-T2V-1.3B-Diffusers` named as its base is **lineage only** — the full-precision weights it was distilled from; this pipeline loads the MLX-packed DiT, never those. The weights live in neither the repo checkout nor the venv: the batch script resolves them from the Hugging Face cache through the repo's **current `main` revision**. Opted-in network means an upstream push silently turns a warm cache into a fresh 1.5 GB download in the middle of a run — pipeline runs are offline by default (`HF_HUB_OFFLINE=1`, see TTS section) and fail fast on a missing weight instead; opting out restores the online check, which is also how a deliberate model upgrade fetches the new revision. Two things that cost a session to learn:

- Keep the cache where it is (`~/.cache/huggingface/hub`). The spike's `--model-root /tmp/fastmetal_model` is gone the next boot — and the run does not say so, it just starts fetching.
- If that fetch hangs, it is the `xet` transport, not the network (observed: frozen at 142 KB for 14 minutes while plain HTTP pulled 3 MB/s). Re-fetch over HTTP, then rerun: `HF_HUB_DISABLE_XET=1 python -c "from huggingface_hub import snapshot_download; snapshot_download('FastVideo/FastMetal-1.3B-QAD')"`.

**Pinning them** — left unset, every batch re-resolves the cache snapshot, which costs a `GET /revision/main` and re-downloads silently on a cache miss. Both vars are checked before the batch starts — `BROLL_MODEL_ROOT` for existence, `BROLL_MLX_CHECKPOINT` for a packed DiT (`mlx_dit.json` + `mlx_dit.safetensors`) — and a failed check prints `⚠️ B-roll skipped: …` while the pipeline continues. Pin the checkpoint alone and the text encoder / VAE still come from the cache; pin the root as well to take those off the network too. Passing `--mlx-checkpoint` also drops `transformer/*` from resolution — the raw DiT weights a packed checkpoint makes unnecessary.

The batch script's stdout streams through `generate-broll.mjs` and Step 1.5d as it runs (child launched with `PYTHONUNBUFFERED=1`), so a stalled download and a slow denoise look different: `content/<dir>/assets/b-roll/` appears once job 1 starts.

### The 8-dimension prompt

SUBJECT · VISUAL METAPHOR · BRAND · REFERENCE · CAMERA · MOTION · LIGHTING · NEGATIVE — one clause each. A prompt that only names a subject reproduces the spike's failure mode: generic glow, unrelated to the narration.

Text belongs to the caption layer: `scene.texts` carries numbers and names, and the clip behind it carries none — T2V models garble glyphs. Keep the whole prompt inside the 512-token budget.

**Code-owned dimensions (#166 layer 2)**: `lib/b-roll/prompt-injection.mjs` composes the prompt that reaches the generator. The agent declares SUBJECT / VISUAL METAPHOR / BRAND / REFERENCE / CAMERA / MOTION / LIGHTING; the code appends what is fixed:

- **NEGATIVE** — always injected. Semantic groups missing from the declared prompt are appended (`no text` / `no hands` / `no watermark`), so agents stop hand-writing them. Existing clauses are never duplicated.
- **BRAND** — the `#0a0a14` dark base and blue-cyan tech palette, plus the subject entity's accent color (DeepSeek blue, Huawei red, Alibaba/Qwen amber, Tencent green — `docs/brand-system.md` → Entity Color Mapping), appended only when the declared prompt does not already art-direct the scene (its own background/palette/color words win).
- **CAMERA / MOTION / LIGHTING** — advisory defaults per `visualType` are exported (`dimensionDefaultsFor`); copy them into the prompt, override freely — never force-injected.
- **Budget** — the composed prompt must stay under a 480-token estimate (encoder truncates at 512, silently, tail-first). Over-budget scenes are refused before any GPU time with a `token-budget` reason in the report. On the video path the limit comes from the family template (`getPromptTemplate(familyId).maxPromptTokens`), and the refusal reason names the family and the overshoot.

The report entry records both surfaces: `prompt` (declared) and `generationPrompt` (composed). `verify-video.mjs --pre` still sweeps the declared prompt for Arabic numerals and warns without blocking (check `B-roll prompt dimensions`) — a data value belongs in `texts`, though an element count (`3 layers`) is a legitimate thing to write. SUBJECT / VISUAL METAPHOR / REFERENCE stay 100% on the agent — they are the ones a template cannot write for you.

### Agent prompt-iteration protocol

The agent rewrites prompts; a human does not. After any run leaves a scene short of `won`:

1. Read the scene's report entry — the declared prompt, the composed `generationPrompt`, both candidate scores, and the VLM reason.
2. Attack the dimension the reason points at: off-topic → SUBJECT / VISUAL METAPHOR; watermark or garbled text → check `generationPrompt` actually carries the NEGATIVE clauses (and shorten the prompt if they were budget-truncated); static or flat → CAMERA / MOTION / LIGHTING (defaults live in `lib/b-roll/prompt-injection.mjs`).
3. Re-run `generate-broll.mjs --content <dir> --scene <id>` and read the report again.
4. `round` counts generations per scene. Past 3 the entry becomes `escalated` and the stage refuses to spend more time on it — surface the escalated scene, its candidates and scores to the user. The refusal is keyed on the report entry, so `--force` does not reset it: only removing that scene's key from `output/<dir>/b-roll-report.json` (or deleting the report) allows another attempt, and that reset needs the user's approval.

### AI Image (T2I) generation — Boogu Image Turbo (#155)

Static-image counterpart of the video path above, for scenes that need a picture with no stock equivalent (architecture diagrams, throughput visuals, abstract concepts — the assets `qwen-architecture.png` / `qwen-throughput.png` were hand-made precisely because sourcing returns nothing on-topic for these). Strategies `ai-image` / `asset-then-ai-image` (see table at the top of this chapter) run through the same orchestrator, the same VLM gate, the same `b-roll-report.json`, and land winners in the same `content/<dir>/assets/b-roll/` directory — as `scene-<id>-seed<seed>.png`.

**Backend**: mflux's **Boogu Image Turbo** (Boogu `Boogu-Image-0.1-Turbo`, 10B, **Apache-2.0**; CUHK + HKUST, arXiv:2607.13125), run locally on MLX with 4-bit quantization. Measured at **~364 s per 832×1216 image on M2 Pro 32GB**. Selected via 6-model VLM comparison on 2026-09-20 (see `docs/research/local-image-gen-models-2026.md`). **One switch selects the whole backend (#1028)**: `AI_IMAGE_BACKEND` is resolved through `IMAGE_BACKEND_SPECS` in `lib/b-roll/t2i-runner.mjs` and decides the mflux CLI the dependency probe looks for, the default checkpoint, the default step count and whether `--negative-prompt` is forwarded. `MFLUX_BIN` / `AI_IMAGE_MODEL` / `AI_IMAGE_STEPS` remain explicit overrides, and an unknown backend key fails closed (same ruling as `BROLL_MODEL` in #922) instead of silently generating with Boogu. Fallback路线 (no separate admission needed — same local-model rule): **Z-Image base** (`mflux-z-image` → `mflux-generate-z-image` + built-in `z-image` = `Tongyi-MAI/Z-Image`, 50 steps) and **SD3.5** (`sd3.5` → `mflux-generate-sd3.5` + `stabilityai/stable-diffusion-3.5-medium`, 20 steps). Local mflux **0.20.0** (checked 2026-11-09) ships neither that CLI nor an SD3.5 built-in model, so the SD3.5 key is wired but **not runnable on this machine**: probing fails closed and the image leg is skipped until an mflux build with SD3.5 support is installed. Its checkpoint/steps come from the #1028 triage proposal and are **not locally verified**. The runner forwards shared generic flags only (`--steps` via `AI_IMAGE_STEPS`; no `--guidance`), so a model-specific CFG recipe is not reproducible through the pipeline. `AI_IMAGE_MODEL=z-image-turbo` is guidance-distilled and would silently drop `--negative-prompt`; use it only with an explicit `AI_IMAGE_STEPS=9` and no negative-prompt expectation.

**Negative prompt reality (the load-bearing backend fact)**: Boogu Turbo is guidance-distilled — CFG is disabled, so mflux accepts `--negative-prompt` on this path but never encodes it. The runner therefore passes `--negative-prompt` **only** to backends declaring `supportsNegativePrompt: true` in `IMAGE_BACKEND_SPECS` (`mflux-z-image`, `sd3.5`) and omits it on the Turbo default. The NEGATIVE clauses still ride the composed prompt (`composeImagePrompt` injects them exactly as on the video side), where they act whenever a CFG backend is selected; on Turbo, quality is backstopped by the VLM relevance gate — a bad candidate simply fails the gate and costs a round, which is the accepted trade-off.

**The 6-dimension prompt**: the 8-dimension video template minus CAMERA and MOTION — SUBJECT · VISUAL METAPHOR · BRAND · REFERENCE · LIGHTING · NEGATIVE. A still has no camera move and no motion, so those two agent dimensions disappear; everything else (code-owned BRAND/NEGATIVE injection, entity accent color, art-direction skip, numeral sweep via `checkBrollPromptDimensions`) behaves identically, composed by `composeImagePrompt` in `lib/b-roll/prompt-injection.mjs` on top of `scene.aiImage.prompt` (or, on the #355 default chain, the prompt derived from `assetNeed` / voiceover).

**Budget**: the composed image prompt reuses the same conservative 480-token estimate. Boogu's text encoder (a Qwen3 LLM) has a far larger native context than UMT5's 512, but mflux exposes no per-model sequence constant to pin — the shared fail-safe budget over-estimates and holds for every current and future backend, and image prompts are short diagram descriptions anyway. Over-budget scenes are refused before any GPU time (`token-budget` reason in the report).

**Dependencies**:

| Env var                              | Default                                                                                                                                               |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AI_IMAGE_BACKEND`                   | `mflux-boogu` (also `mflux-z-image`, `sd3.5`; unknown → fail-closed)                                                                                  |
| `MFLUX_BIN`                          | explicit override; otherwise probes `~/.video-t2i-env/bin/<binName>` → `~/.video-tts-env/bin/…` → PATH, where `<binName>` comes from the backend spec |
| `AI_IMAGE_MODEL`                     | explicit override; backend default: `Boogu/Boogu-Image-0.1-Turbo` / `z-image` / `stabilityai/stable-diffusion-3.5-medium`                             |
| `AI_IMAGE_WIDTH` / `AI_IMAGE_HEIGHT` | 832 / 1216 (portrait, matching the 9:16 frame)                                                                                                        |
| `AI_IMAGE_STEPS`                     | explicit override; backend default: 4 (Boogu Turbo) / 50 (Z-Image base) / 20 (SD3.5, unverified)                                                      |

Install mflux in its **own venv** — `python3 -m venv ~/.video-t2i-env && ~/.video-t2i-env/bin/pip install mflux` (or `uv tool install mflux`). mflux's dependency floor (`huggingface-hub>=1.1.6`, `pillow>=12.3`, `torch`) conflicts with the TTS pins in the shared `~/.video-tts-env` (`mlx-audio` needs `transformers<5`, `pillow<12`), which is why the probe order prefers the dedicated venv; putting it in the shared venv breaks TTS. First run downloads the checkpoint to the HF cache — like the video runner, the child defaults to `HF_HUB_OFFLINE=1`, so a deliberate first download or model upgrade runs with `HF_HUB_OFFLINE=0`. When the binary is missing the stage prints `⚠️ B-roll skipped: …` for the image kind only and the pipeline continues; video generation on the same run is unaffected (each backend kind probes and fails independently). #1028: the probe uses `IMAGE_BACKEND_SPECS[backend].binName` and never falls back to another backend's CLI; pointing `MFLUX_BIN` at a different CLI is an explicit operator choice. A **missing dependency** only skips the image kind (video generation on the same run is unaffected); an **unknown `AI_IMAGE_BACKEND` is a configuration error** and refuses the whole run (#922 ruling), so a silent fallback can never produce images from a backend nobody selected.

**Landing**: an image winner assigns `scene.media` with `type: "image"`, `source` derived from the checkpoint that ran — the backend default from `IMAGE_BACKEND_SPECS`, overridden by `AI_IMAGE_MODEL`, default on `mflux-boogu` = `"AI-generated (mflux Boogu Turbo)"`; the model→label map is `IMAGE_MODEL_SOURCE_LABELS` in `lib/b-roll/t2i-runner.mjs`, and an unmapped checkpoint labels itself rather than borrowing another model's name — `animation: "ken-burns"` on the chain's automatic T2I winner (#355 D1b), `"fade"` for an explicit `ai-image` override (diagrams/data stills do not get a slow zoom), `upscale: false` (832×1216 clears the short-side < 720 heuristic, but an env-overridden smaller size must never reach Real-ESRGAN), and no `volume` — a still has nothing to attenuate. A winner under existing media lands as `media.backdrop`, exactly like the video path. Cache/round/escalation semantics are shared with video: same `promptHash` over the composed image prompt, same 3-round escalation, same `decideCache` reuse. `b-roll-report.json` stores the same label in `winner.source`; a cached winner keeps the label of the backend that generated it, while pre-#985 image entries (no source, or the video tier label) are re-labelled from the current backend on reuse — so a rerun fixes old reports without regenerating.

## Logo Handling

**Video-grade brand mark**: `scripts/short-video/assets/china-ai-news-mark-video.svg` — viewBox'd, brand-palette fills (`#4d8bff`/`#ef4444`), generated **idempotently** by `scripts/short-video/build-mark-svg.mjs` from `china-ai-news-mark.svg`. Change the mark → edit the source SVG, then re-run the builder. Used in two places:

- **Brand bar** (top-left on opener/mid scenes): 48px, in `brandBar()`
- **CTA scene**: 160×104 centered in the hero slot — rendered by the shared CtaScene end card (`remotion/src/scenes/CtaScene.tsx`), never hand-rolled

> The former standalone **Watermark** (55px, `opacity: 0.35`, `WATERMARK_POS`) was retired in `#1215`; `WATERMARK_POS` remains only as geometry for the frame-analysis exempt region. No scene ships a watermark.
>
> Logo asset creation (PNG→SVG conversion, posterize, vtracer) is a branding task, documented in `docs/brand-system.md`.

## Publishing Strategy

### Platform adaptations

| Platform        | Max Duration | Optimal  | Action                                                    |
| --------------- | ------------ | -------- | --------------------------------------------------------- |
| YouTube Shorts  | 3min         | 60-170s  | Upload full video + custom thumbnail                      |
| TikTok          | 10min        | **≤70s** | Split into parts above the ceiling (content-driven)       |
| Instagram Reels | 90s          | 15-30s   | Upload full video if ≤90s; otherwise create shortened cut |

**Cross-platform default**: length follows the content. YouTube Shorts gets the full version; TikTok takes one part per ≤70s ceiling (split rather than compress).

### Title & Cover Strategy

TikTok doesn't have a separate cover image — the first frame of the video IS the cover. The hook scene's first frame is already governed by First Frame Best Practices above. The title (caption first line ≤60 chars) is the SEO signal for the algorithm.

**Agent should design the title explicitly in scene-data** (via `metadata.title`), not rely on `generate-caption.mjs` auto-derivation. `generate-caption.mjs` uses `metadata.title` when available (see `deriveTitle()` in `caption-utils.mjs`).

**Hashtag 手动覆盖**：在 `meta.mjs` 中设置 `hashtags` 数组（3-5 个）可锁定 hashtag 输出，跳过自动推导。`generate-caption.mjs` 读取 `meta.mjs.hashtags`（非空时优先于 `keyEntities` 自动匹配）。锁定模式下 trending hashtags 不隐式注入——如需 trending tag，手动加入数组。未设置时 `deriveHashtags()` 从 `keyEntities.companies` 自动匹配 + `keyEntities.models` 的**品牌名**匹配（公司+模型双锚，如 `zhipu` + `glm`）+ 默认流量标签。模型名先归一到 SSOT `modelBrand: true` 白名单品牌（`qwen3.8-flash-next` → `#qwen`、`deepseek_v4.1-flash` → `#deepseek`）；未收录的品牌（如 `gpt_5_5`、`lingbot-world-2-13b`，后者虽是公司实体 matchKey 但非模型品牌）**不出标签**——版本号做 hashtag 只会引来错误受众。标签总数仍受平台 profile 上限（TikTok 3–5）截断，模型标签与次级公司标签同级，可被 trending 标签替换，主公司标签不可替换。

**手动覆盖前同样必须跑流量门禁**：在 `meta.mjs` 里锁定 `hashtags` 数组不是免检——写死数组之前先跑：

```bash
node scripts/short-video/tag-preflight.mjs --content <slug>
```

发布前强校验：

```bash
node scripts/short-video/tag-preflight.mjs --content <slug> --strict
```

Hy4 当前 5 标签手动覆盖（`#chinaai`、`#tencent`、`#hy4`、`#openweights`、`#ainews`）示例：

```bash
node scripts/short-video/tag-preflight.mjs --content tencent-hy4
```

预期判定：5 个标签数量合规；`#hy4` / `#openweights` 可能为 grade C（仅存在性验证，entity/brand 类允许 WARN 保留）；`#ainews` / `#chinaai` / `#tencent` 应带浏览量/帖子数数值。若 `#hy4` 整体不在池中，默认模式 WARN、`--strict` FAIL，输出消息会给出修复命令。既有事实不变：override 模式下 trending hashtags 不隐式注入——如需 trending tag，手动加入数组；门禁的候选建议不会自动改写锁定数组。

> Enforcement: `verify-video.mjs` runs automated checks after every video — do NOT publish until all checks pass. Post-render PASS 也会自动生成各平台发布包到 `output/{pipelineId}/publish/{platform}/` 并按各平台 Profile 上限校验（#219）。TikTok best practices, analytics, series strategy and scaffold guides: see "Design Decisions & References" at the bottom.

## File Locations

### Skills (2)

| Skill                  | Path                                             | Role                                                                 |
| ---------------------- | ------------------------------------------------ | -------------------------------------------------------------------- |
| `short-video-pipeline` | `~/.catpaw/skills/short-video-pipeline/SKILL.md` | Workflow steps + Defaults + Architecture reference                   |
| `brand-system`         | `~/.catpaw/skills/brand-system/SKILL.md`         | Brand methodology — reads `docs/brand-system.md` and enforces tokens |

### Docs (2)

| Doc           | Path                               | Role                                                                                        |
| ------------- | ---------------------------------- | ------------------------------------------------------------------------------------------- |
| Video runbook | `docs/video-production-runbook.md` | ← **THIS FILE** — best practices, publishing strategy, file inventory, optimization lessons |
| Brand system  | `docs/brand-system.md`             | Color tokens, typography, animation library, 9 scene templates, media strategy (Route C)    |

### AGENTS.md (1)

| Section          | Path                                | Role                                                                       |
| ---------------- | ----------------------------------- | -------------------------------------------------------------------------- |
| Content Pipeline | `AGENTS.md` → `## Content Pipeline` | Entry point — tells agent to load skills + read this file for optimization |

### Code — Pipeline

```text
scripts/short-video/
├── main.mjs                # Pipeline orchestrator (--content, --bgm, --skip-verify, --max-retries)
├── render-only.mjs         # Re-render from existing audio (no TTS) — fast visual/subtitle iteration
├── replay-render.mjs       # Replay one recorded render from its manifest (no TTS/alignment/gates)
├── still-frame.mjs         # One-frame still through the same props/manifest contract (--content/--frame)
├── tts-only.mjs             # TTS-only driver (Step 0.5/0.6: voice gen + alignment + gate) — no render
├── tts-batch.mjs            # Multi-pack TTS on one warm Kaggle kernel (--content ... ×N, #1528)
├── generate-broll.mjs      # Standalone B-roll generation entrypoint (--help)
├── verify-subtitles.mjs    # CLI wrapper — subtitle verification
├── text-align.py           # wav2vec2 forced alignment (known text → audio)
├── lib/                    # Shared infrastructure (content-agnostic)
│   ├── tts/                # TTS engine registry + adapters
│   │   ├── registry.mjs    # Engine selector (Kaggle-CUDA > Modal-CUDA > CosyVoice3-MLX > F5-MLX)
│   │   └── post-process.mjs # Audio post-processing (internal-pause cap + prosody)
│   ├── timeline.mjs        # Frame-exact scene durations + offsets (single source of truth)
│   ├── subtitles/          # cues.mjs (chunking + Netflix timing) / ass.mjs (\kt anchors, 1ms) / generate.mjs
│   ├── assemble.mjs        # Output-path resolution for the final video (rendering lives in render-remotion.mjs)
│   ├── render-remotion.mjs # Remotion render driver (React → frame-by-frame → final MP4)
│   ├── render-manifest.mjs # props.json + manifest.json per render; command builders; replay plan
│   ├── renderer-guard.mjs  # Fails fast on the retired --playwright flag / meta.renderer opt-out
│   ├── generate-bgm.mjs    # Procedural cyber-ambient BGM
│   ├── verify-retry.mjs    # Verify-retry loop: classify failure → repair → re-verify (--max-retries)
│   │                       #   `subtitle-alignment` / `unknown` / `audio-sync-skipped` do not retry (#818): no repair can change the verdict, so the loop stops and fails closed
│   ├── b-roll/             # Generated B-roll (FastVideo MLX)
│   │   ├── orchestrator.mjs # Route by mediaStrategy, cache + rounds, batch, gate, assign winner
│   │   ├── runner.mjs      # spawn the MLX batch + Tier A defaults + dependency probe
│   │   ├── mlx_wan_batch.py # Python batch runner (denoise all, decode last)
│   │   ├── gate.mjs        # VLM relevance gate (threshold 60, fail-closed)
│   │   └── report.mjs      # b-roll-report.json read/write, promptHash, round rules
│   └── audio/              # Gapless master (track.mjs) + FFT onset sync (sync.mjs, >80ms drift = FAIL) + FAIL diagnostics (diagnostics.mjs)
├── content/                # One dir per article (meta.mjs + scene-data.mjs required)
├── assets/logos/           # Company logos
├── voice-samples/          # TTS ref audio/text (gitignored, personal)
└── output/                 # Pipeline outputs (isolated per pipelineId)
    └── {pipelineId}/
        ├── audio/          # TTS audio + subtitle-timing.json
        ├── video/          # Remotion-rendered MP4 (single renderer)
        ├── subtitles.ass   # ASS subtitle file
        ├── verification-report.json # Subtitle verification report
        └── {pipelineId}-short.mp4  # Final video
```

### Key Paths & Environment

| Item             | Path / Value                               | Notes                                                                    |
| ---------------- | ------------------------------------------ | ------------------------------------------------------------------------ |
| ffmpeg-full      | `/opt/homebrew/opt/ffmpeg-full/bin/ffmpeg` | Contains libass (subtitle burn-in). Plain ffmpeg lacks subtitles filter. |
| Unified TTS venv | `~/.video-tts-env` (Python 3.12)           | F5-TTS-MLX + CosyVoice3-MLX (`mlx-audio`) + whisperx                     |

## Running the Pipeline

### Pre-render Gate

启动主管线前先验证 Scene Data：

```bash
node scripts/short-video/verify-video.mjs --pre --content <dir>
```

`main.mjs` 会在 Step 0 再执行同一检查，失败时拒绝继续。只有用户明确批准本次例外时才可传 `--skip-preflight`。Preflight 位于素材自动补全之前，因此可自动修复的缺媒体只产生待处理信号；素材处理后的 Step 1.6 final media gate 才对最终缺失执行 hard FAIL。

**横屏 evidence 裁切门禁（#1696 Phase 3）**：preflight 现在会 probe 图片/视频的真实宽高。evidence 横屏源（宽高比 ≥1.1）以 `cover` 进入 9:16 画幅、损失超过 40% 源宽度时：`createdAt >= 2026-12-05` 的包 FAIL，旧包 WARN。16:9 进 1080×1206 媒体带损失 49.6%，进全幅损失 68.4%；4:3 进媒体带 32.8% 放行、进全幅 57.8% 不通过。默认修法是 `fit: "contain"`；确实要裁，就在 `meta.cropExemptions` 里按 scene id 写非空的人工确认（safe region + 批准人），空字符串仍 FAIL。`media-first`、`media.mode: "card"` 与 media-led hook 不在口径内，横屏 motion evidence 的布局由 #1625 的 `checkMotionEvidenceLayout` 单独裁决。

**手工素材复用门禁（2026-12-11）**：`Asset reuse` 检查 scene 真正引用的文件是否与另一内容包 `assets/` 字节相同。通用素材必须先搜新素材；确实回退时在 `meta.assetReuse[scene]` 写 `reason`、`searched`、`fallback: true`，同一事件写 `sameEvent: true` 并在画面里标日期/来源。`createdAt >= 2026-12-11` 的包未声明即 FAIL，旧包 WARN；最近 30 天用过的素材会在 finding 里点名。完整字段见 `docs/media-asset-management.md` → Manual asset-reuse gate。

**K 线包先烘焙行情（#1405）**：scene 写了 `info.chart: "candle"` 的包，必须在 preflight 之前跑 `npm run bake:quotes -- <dir>`（东方财富主源 + 腾讯逐根校验，窗口必须已收盘）。数据文件缺失时 `data` 为空，`checkInfoSpec` 以 `info.data` 点数不足直接 FAIL，提示就是这条命令；**不要**为了让 preflight 过而手填行情数字，也不要退回 chart-img 截图。同一窗口重跑是 no-op（文件字节不变），所以渲染前再跑一次没有成本。

```bash
# DeepSeek video (default content)
node scripts/short-video/main.mjs --content deepseek --bgm

# Distillation pt1
node scripts/short-video/main.mjs --content distillation/pt1 --bgm

# Skip BGM
node scripts/short-video/main.mjs --content deepseek

# Skip subtitle verification (fast iteration)
node scripts/short-video/main.mjs --content deepseek --bgm --skip-verify

# Set max retry attempts for subtitle verification (default 2)
node scripts/short-video/main.mjs --content deepseek --max-retries 3

# Standalone subtitle verification (output-dir enables the end-to-end audio sync check)
node scripts/short-video/verify-subtitles.mjs <video.mp4> <subtitles.ass> <subtitle-timing.json> <scene-durations.json> [output-dir]

# Re-render without re-running TTS (visual or subtitle changes only)
node scripts/short-video/render-only.mjs --content restraint/pt1

# TTS-only — Step 0.5/0.6 (voice gen + alignment + quality gate) with no render.
# Diagnose engine speed, or pre-generate the audio cache the full pipeline reuses
# (writes output/<pipelineId>/audio, the same key main.mjs reads; pipelineId
# falls back to --content when meta.pipelineId is unset).
node scripts/short-video/tts-only.mjs --content deepseek
# equivalent npm script:
npm run video:tts -- --content deepseek

# TTS 提前做、渲染后置（#1528）：--run 建一个自包含 run（音频 + sidecar +
# subtitle-timing 对 + currency-rates.json），之后可在任意机器只渲染。
# run 停在 status=running（未出片，不移动 latest），渲染时显式 --run。
node scripts/short-video/tts-only.mjs --content deepseek --run
node scripts/short-video/render-only.mjs --content deepseek --run <runId>

# 多条视频共用一次内核（#1528）：一个 Kaggle 会话里逐包跑完整 TTS 流程
# （缓存规划/门禁/节奏阶梯/对齐/落 run 都在原地），第 2 条起作为同一内核的
# 后续 batch，跨包 scene 的文本随控制通道下发；单条失败只标记该 run，
# 不拖住其它包；内核空闲上限在批模式下抬到 1800s，收尾由驱动负责。
node scripts/short-video/tts-batch.mjs --content a --content b --content c

# 汇率报告（output/<id>/currency-rates.json）在 24h 内由 main.mjs 与 tts-only
# 共同复用（expired 才重新取价）：同一段文本因此算出同一个缓存 key，预生成的
# 音频不会被一次「汇率动了」的全流程跑变成全部 miss。tts-only 在缓存缺失时
# 取价一次并回写该文件。#1528

# Debug re-render tools — accept --content like main.mjs (bare runs default to
# deepseek-v41-flash; an unknown dir fails fast with the available list)
node scripts/short-video/rerender.mjs [--content <dir>]        # media-patch + render (no TTS)
node scripts/short-video/rerender-full.mjs [--content <dir>]   # normalize → TTS → align → render
node scripts/short-video/realign-render.mjs [--content <dir>]  # forced realign + render (no TTS)
```

### Render artifacts 与重放（#1412）

每次渲染（`main.mjs` / `render-only.mjs` / `rerender*.mjs` / `realign-render.mjs` / `still-frame.mjs`）都把这一场的输入落盘：

- `output/<pipelineId>/render/<version>/props.json` — Remotion 实际读的那份 props，命令只用 `--props=<绝对路径>` 指过来，不再内联 JSON
- `output/<pipelineId>/render/<version>/manifest.json` — 同一场的 `command` argv、输出路径、字幕/BGM 输入、props sha256，以及这场 finalize 的取舍（是否删 raw、头尾对齐用的场景窗与音频文件名）

渲染失败时错误信息给出 manifest 路径与一条可粘贴的重放命令（不再截断成 200 字符）：

```bash
node scripts/short-video/replay-render.mjs --manifest <manifest> --plan   # 先看缺什么
node scripts/short-video/replay-render.mjs --manifest <manifest>          # 真重放
```

重放跳过 TTS、对齐与门禁，重跑同一份 props 与同一 finalize（loudnorm + 头尾对齐），产出与直跑一致；`--plan` 只打印计划、不渲染。finalize 的取舍不是重算的，而是读 manifest 里记录的 `finalize`：要不要删 raw、头尾对齐用哪几个场景窗，都由当初那次渲染决定。

`remotion/public/audio/` 的副本在成功渲染后会被删，重放会从 `output/<id>/audio/`（或用 `--audio-dir` 指定的目录）拷回；staged 素材、音频、字幕或 BGM 缺任何一项都说明这一场已无法原样复现，`replay-render.mjs` 会点名缺哪一项并 exit 1，而不是渲染一个不同的文件（少一段音频就等于少了头尾对齐，成品会有几毫秒到几十毫秒的差别）。`_staged` 素材缺失时重跑一次该内容的渲染即可。

manifest 是磁盘上的数据，重放把它当不可信输入：`--props` / 输出路径必须是本场 manifest 自己目录树里的（props 在 manifest 目录，raw/final 在 `output/<id>/`，素材与音频必须落在 `remotion/public/` 内），命令也不是照抄记录的那条 argv，而是按 manifest 重建后再与记录逐字比对——多一个 `--browser-executable`、多一个 `--props=` 都会拒绝。props 的字节数与 sha256 都对不上就拒绝重放。

still 的 manifest 带 `kind: "still"`，重放只重出那一帧，不跑 finalize、也不删图；still 默认写到 `output/<id>/render/still-<frame>/frame-<frame>.png`，`--out` 只允许落在 `output/<id>/` 内，否则重放读不到它。

### 增量渲染（#228 ③）

渲染默认按场景复用上一版的帧，不重画整条片子。判据是 manifest 里的场景指纹（scene JSON、duration、音频字节、素材字节、相邻 `visualType`）与合成层指纹（`remotion/src/**` 除 fixtures、`package.json`、`remotion.config.ts`）；任何一项证明不了「没变」就回落全量，并写 `incremental.fallbackReason`。

- 只在场景边界切；脏场景的窗口是 `[offset, offset + clipFrames + 10)`，前后转场带都归它。干净区间从上一版 raw/part 按旧时间线偏移裁出。
- 无画面变化（只改 ASS/BGM）→ 0 帧光栅，只跑一次 finalize。
- 缓存按 `output/<id>/render/` 保留最近 2 版；part 在 `render/<version>/parts/`。`SHORT_VIDEO_FORCE_FULL_RENDER=1` 强制全量且不写缓存。
- 真实包实测（`workbuddy-computer-use`，9 场景/1725 帧）：全量 69.5–72.4 s；改 1 场景 20.3 s；改 2 个不相邻场景 32.7 s；无变化重跑 10.1 s。
- 画面门：增量 vs 整片重渲 All ≥0.999、最低帧 ≥0.985（现有 `full raw → full final` 自身最低 0.9844，0.995 不可达），切点前后 2 帧人工抽查。要更严的画面一致性就设 `SHORT_VIDEO_FORCE_FULL_RENDER=1`。
- 增量 manifest 没有单一 raw，`replay-render.mjs --plan` 会明确报 blocked：重放会重渲整片，不适用；要复现请重跑管线。Step 6 字幕修复走 segments 重新 finalize，不退回 raw。

### Pipeline Steps

| Step | Action                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Output                                                   |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| 1    | Generate TTS voiceover (automatic CUDA chain: Kaggle → Colab → Modal)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | `output/{id}/audio/scene-*.mp3` + `subtitle-timing.json` |
| 1.6  | **Final media gate — hard FAIL** after sourcing/patch/upscale/b-roll: media layouts must have their media, and a file that exists must also be a usable asset — format read from bytes (not the extension), decodable to end, ≥64px per edge, image↔video class matching `media.type`; a video the probe cannot read fails closed, and when ffprobe itself is unreachable the rejection says so (`probe-unavailable`) rather than blaming the asset. A usable file's declared `media.provenance` is then validated (one finding per scene, most specific first); Evidence Media (`media.evidence: true`) must declare one (#759); a marker that is neither `true` nor absent fails as `invalid-evidence-flag` rather than switching the requirement off. Since #758 the declaration is also reconciled with the file's real pixels — `clip × scale` must equal the PNG dimensions or the scene fails as `provenance-pixel-mismatch`; the legacy opt-out `provenance.composed: true` (hand-composed banner) skips that reconciliation and is reported as a `composed-provenance` warning instead of passing silently. Field shape and thresholds: `lib/media-integrity.mjs` | `lib/final-media-gate.mjs` failure list                  |
| 2    | Validate every scene received a TTS result                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | fail-fast on missing voiceover                           |
| 3    | Generate BGM (optional, `--bgm`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `output/{id}/bgm.mp3`                                    |
| 4    | Generate ASS subtitles                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `output/{id}/subtitles.ass`                              |
| 4.5  | **Subtitle render boundary — hard FAIL (#421)**: immediately before render, a voiced run must have a fresh `subtitle-timing.json` (signature over scene text + audio bytes) yielding ≥1 cue; missing/corrupt/stale → exit 1, no render                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `lib/subtitles/generate.mjs` failure message             |
| 5    | Render the final video with Remotion (React → frame-by-frame, 1080×1920): TextGate geometry gate (safe zones / container overflow / glyph ink / annotation bounds, `cancelRender` with `[TextFitError]`) runs during this render, then ASS burn-in / BGM mix / loudness norm                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `output/{id}/{id}-v{version}-short.mp4`                  |
| 6    | Verify subtitles with auto-retry (auto, `--skip-verify` to skip, `--max-retries N` default 2); categories whose repair cannot change the verdict stop after one verify instead of burning the budget (#818); the re-check reads the artifact the repair returned, and only an accepted repair's paths are kept and carried on (#870)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `output/{id}/verification-report.json`                   |

### QA Final Review — post-render, independent (#735)

Runs **after** `verify-video.mjs` (MRL-3) is green and **before** the Stage 5 HITL checkpoint. The gate is the report's exit code: `--report` returns 0 only for a complete packet whose independent reviewer cited every declared frame and left no P0/P1. It is deliberately not wired into `main.mjs` — option A is a process increment, not another render-time gate. Quantitative thresholds (static-segment length, high-saturation debris index, vertical-format calibration) are out of scope until a real pack is calibrated.

```bash
node scripts/short-video/qa-final-review.mjs --content <id> --video <finished-short.mp4> --implementer <session-id>   # add --reset-review only to start a new review
# Hand review-request.md + sheets/*.jpg to a reviewer that did NOT implement this pack.
node scripts/short-video/qa-final-review.mjs --content <id> --report <final-review.json>
node scripts/short-video/qa-final-review.mjs --content <id> --reproduce <frame>  # optional remotion still
node scripts/short-video/qa-final-review.mjs --content <id> --plan-only          # declaration only, writes nothing
```

`--content` accepts the same nested pack ids as `main.mjs` (for example `restraint/pt1`); every segment must be a plain path segment, so `..` and absolute paths are rejected. `output/{id}/qa/` follows the same nesting. Before extracting, the CLI clears stale `.fe-*.png` and `frame-*.png` files from that directory: a killed run must never let an old take's stills be renamed onto the current declared frames.

`output/{id}/qa/` holds the packet (`acceptance-frames.json`, `frames/frame-<n>.png`, `sheets/sheet-NN.jpg`, `review-request.md`), the reviewer's `final-review.json`, and the separate `review-ledger.json` that outlives packet rebuilds.

**Contract.** Each scene declares two acceptance frames as fixed offsets (entry +15 / exit −15 relative frames), resolved to absolute frame numbers through `scripts/short-video/lib/timeline.mjs` — the same source as the composition and the subtitle track. A TTS retake moves the absolute numbers without invalidating the declaration. Sheets are 3×4 tiles (geometry lives in `SHEET_LAYOUT` / `TILE_SIZE` in `scripts/short-video/lib/qa-final-review.mjs`) and carry no burned-in labels, so `review-request.md` maps `r1c1 → frame N → scene and voiceover claim`. The surveyed `contact_sheet.py` is PolyForm Noncommercial; the tiling here is a fresh ffmpeg `tile` call, not a copy.

**Independence and rounds.** `--implementer` and the cumulative `rounds` live in `review-ledger.json`, a file the packet rebuild never overwrites; `--report` compares the report's implementer against it and requires `round = rounds.length + 1`. A report must also carry the packet's `packetVersion` (incremented on every rebuilt packet), so a report written for an older render cannot be reused after a P0/P1 fix. `--report` rejects self-review, frame numbers outside the declaration, findings without evidence, a report that fails to list every declared frame in `reviewedFrames`, a `pass` verdict carrying P0/P1, and a round that does not advance the ledger. P0/P1 requires a fix and a rebuilt packet, capped at three rounds; the third round still holding P0/P1 stops delivery. The CLI exits non-zero for `fix-required`, `exhausted` and `invalid`. Only a complete packet (all stills + all sheets on disk) can be reviewed; a failed extraction leaves the old manifest marked incomplete. `--reset-review` is the explicit human action that starts a fresh ledger.

**Gotchas.** Frames come from the finished MP4 in one ffmpeg pass: the review judges what the viewer sees. `--reproduce <frame>` re-renders a single declared frame through `still-frame.mjs` when a finding needs the composition's own still — that tool refuses to run without a prior full render's staged assets. If the finished video is shorter than the scene timeline (the frame-count drift in the troubleshooting table), extraction fails closed instead of silently reviewing a subset. After a TTS retake, rebuild the packet with `--video` — `--report` compares the report against the saved declaration and refuses a stale one.

**Completion criterion**: every declared frame has a still, every sheet exists, `--report` exits 0 with `reviewedFrames` covering the declaration and no P0/P1, and the report was written by a context that did not implement the pack.

### Version Numbers

Every pipeline run generates a **versioned output file**: `{pipelineId}-v{YYYY-MM-DDTHH-MM-SS}-short.mp4`.

A **latest copy** (`{pipelineId}-short.mp4`) is NOT created — the versioned file is the canonical output; the unversioned name only appears as a fallback when resolving outputs produced before versioning existed.

```bash
# List all versions, newest first
ls -lt output/restraint-pt1/restraint-pt1-v*-short.mp4

# Check creation time of latest
stat -f "%Sm" output/restraint-pt1/restraint-pt1-short.mp4
```

### Gapless Audio Track

The final video's audio is ONE continuous track: scene clips are encoded video-only (`-an`); voiceovers are padded with real silence to frame-aligned clip lengths and concatenated into a PCM master (`voiceover.wav`). End-to-end sync verification runs in Step 6 (cross-correlation FFT, >80ms drift = FAIL). Failure diagnostics bundle auto-dropped on FAIL.

> Root cause analysis, fix implementation, and diagnostics format: `docs/research/audio-drift-fix.md`

### Running in Background (MANDATORY for TTS)

F5-TTS-MLX model loading + TTS generation (steps=32) takes 12-15 minutes, and full pipeline runs 15-20 minutes.
Agent commands have a 3-minute timeout for foreground execution. **Always run the pipeline in background:**

```bash
# ✅ Correct — background execution, no timeout
node scripts/short-video/main.mjs --content restraint/pt1 --bgm 2>&1 | tee /tmp/pipeline.log &

# ❌ Wrong — foreground, will timeout after 3 minutes
node scripts/short-video/main.mjs --content restraint/pt1 --bgm
```

After starting, poll progress with `cat /tmp/pipeline.log | tail -30` at 2-minute intervals.
Do NOT start a second pipeline while the first is still running — check `ps aux | grep main.mjs` first.

---

## Incident Learnings (2026-11-21)

These were learned from the Tencent Hy4 / WeChat RSS runs and should be treated as defaults:

- **A scene's on-screen text and voiceover must be changed together.** `render-only` reuses cached audio; if you only edit `scene-data.mjs` text, the old VO stays. After regenerating `audio/scene-N.wav`, update `audio/scene-durations.json`, then run `realign-render` — do not use plain `render-only`.
- **BGM is opt-in.** `--bgm` is a render-only option and is skipped by default. Never add it unless the user explicitly asks.
- **Local file first.** Deliver the local output path; a CDN link alone is not acceptable.
- **WeChat2RSS on this Mac needs IPv4-first DNS.** `wechat2rss.xlab.app` has A/AAAA records and the local IPv6 TLS path can stall. `dns.setDefaultResultOrder("ipv4first")` is required.
- **WeChat2RSS feeds can be very slow/large.** Use `WECHAT_RSS_TIMEOUT_MS=240000`, append `content=0`, and retry both timeouts and transport errors (`fetch failed`, `ECONNRESET`, `EAI_AGAIN`, socket hang-up). `tencent_tech` can take ~214s; that is slow, not dead.
- **License claims need the full relationship, not just a negation.** Tencent Hy License 1.0 is _derived from Apache 2.0_ but is _not Apache_; its real delta is Section 10's separate license for large MaaS. Do not reduce it to "Not Apache."
- **TTS queue fallback:** Kaggle CUDA waits the full 40min queue budget (`COSYVOICE3_KAGGLE_QUEUE_TIMEOUT_MS`; `COSYVOICE3_KAGGLE_QUEUE_FALLBACK_MS` now defaults to the same value instead of 8min) and the registry then tries Colab → HF ZeroGPU → Modal with the same CosyVoice3 family/voice. Hugging Face ZeroGPU uses the official `FunAudioLLM/Fun-CosyVoice3-0.5B` Space in zero-shot mode with a 7.6s prompt clip (first sentence of the reference transcript); the Space rejects custom emotion instructs and caps each request at 200 characters / 5 GPU-minutes per day, so any such failure is classified `TTS_PROVIDER_UNAVAILABLE` and advances to Modal. Lightning AI is removed from the pool (account banned, CLI HTTP 410). `TTS_QUEUE_FALLBACK=0` disables it. Queue timeouts (`code: "TTS_QUEUE_TIMEOUT"`) and pre-generation provider failures (expired Colab ADC, revoked Modal token, missing CLI) advance the chain; quality-gate/RUNNING/OOM failures never switch engines. If every fallback is unusable, the run fails with the last provider error; `CosyVoice3-MLX` remains a manual macOS fallback. Colab availability also probes the control plane (`https://colab.research.google.com`, 3s, cached per process): on macOS it resolves the local proxy and uses `curl -x`; the CLI run receives the same proxy env, while Modal stays direct. A host with the CLI and ADC installed but no Google egress (the cloud VM allows Kaggle/Modal/Feishu only) reports Colab unavailable instead of selecting the rank-2 link and dying at `colab run`. `COSYVOICE3_COLAB_SKIP_PROBE=1` bypasses the probe. The registry checks fallback availability lazily at the queue fallback mark (default 40min); if no fallback can run, Kaggle keeps waiting out its full queue budget. Modal and Colab binaries are also resolved from `~/.video-tts-env/bin` and `~/.local/bin`, independent of the caller PATH.

---

## Design Decisions & References

When modifying rules in this file, consult these reference docs for root cause and rationale:

| Topic                           | Reference                                                             | Content                                                                      |
| ------------------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| TTS engine selection            | ADR-0019, ADR-0008, `docs/research/voice-cloning-solutions-m2-pro.md` | Engine comparison, alternatives survey                                       |
| Audio drift fix                 | `docs/research/audio-drift-fix.md`                                    | Root cause analysis, fix implementation, sync verification, diagnostics      |
| BGM under voice calibration     | `docs/research/music-under-voice-calibration-2026-10.md` (L2)         | Two-scale derivation, PASS band, #1043 bed-gain retune and re-measurement    |
| Subtitle min duration (0.8s)    | `docs/research/subtitle-min-duration-68px.md` (L2)                    | Ceiling mechanism, three-pack measurements, SOFT_PX sweep, speech-rate bound |
| Per-scene prosody (pitch/tempo) | `docs/research/voice-prosody-hook-optimization.md`                    | 15 sources, per-parameter rationale, research citations                      |
| TikTok best practices           | `docs/tiktok/tiktok-best-practices.md`                                | Signal weights, voice rules, hook formulas, audit checklist                  |
| A/B testing methodology         | `docs/tiktok/ab-testing-methodology.md`                               | Element iteration method, single-variable testing philosophy                 |
| Multi-video splitting           | `docs/series-production-guide.md` (L1)                                | Episode splitting strategy, inter-episode linking, compilation               |
| New content scaffold            | `docs/content-scaffold-guide.md` (L1)                                 | Directory structure, file templates, CSS overflow checklist                  |
| Analytics & optimization        | `docs/analytics-workflow.md` (L1)                                     | Analytics export, A/B test tracking, optimization loop                       |
| Brand visual identity           | `docs/brand-system.md`                                                | Color tokens, typography, animation library, scene templates                 |
