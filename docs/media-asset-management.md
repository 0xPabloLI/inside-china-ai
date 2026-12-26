# Media Asset Management

> Status: Active — last updated 2026-12-20
> Scope: Where to put image/video/audio files for the short-video pipeline.

## 1. Where to put new files

Place by purpose, not by file extension:

| File type                                          | Directory                                                  | Git tracked?                       | Example                                               |
| -------------------------------------------------- | ---------------------------------------------------------- | ---------------------------------- | ----------------------------------------------------- |
| Brand logo/mark/avatar                             | `scripts/short-video/assets/` (under `brand/`, `logos/`)   | ✅                                 | `deepseek.svg` → `assets/logos/`                      |
| BGM music                                          | `scripts/short-video/assets/bgm/`                          | ✅                                 | `news-cc-theme01.mp3`                                 |
| Content-specific media (rendered into video)       | `scripts/short-video/content/{slug}/assets/`               | ❌ 默认忽略                        | `unitree-demo.mp4` → `content/unitree/assets/`        |
| Native vertical pool (2C)                          | `scripts/short-video/assets/vertical/<entity>/<video_id>/` | `pool.json` ✅ / clips & frames ❌ | `agibot/yHcpwb13fhM/clip.mp4`                         |
| Private digital-human test materials (photos/audio) | 仓外私有目录（见 `PRIVATE_ASSETS_ROOT`，**绝不进 Git**） | ❌                                 | 用户人像 / 录音 / 训练视频                          |
| Public synthetic/public test fixtures               | `scripts/short-video/assets/test-fixtures/`                | ✅（需登记 allowlist）             | `public-face.jpg`（公开示例素材）                     |
| TTS reference audio (voice profile to clone)       | 仓外私有目录（如 `PRIVATE_ASSETS_ROOT/voice-samples/`）    | ❌                                 | 私有声音样本                                           |
| Experiment outputs (digital human, TTS comparison) | `scripts/short-video/experiments/`                         | ❌（仅公开数据可 tracked）         | `hallo2-test.mp4` → `experiments/digital-human/`      |

**Decision rule**: Is it rendered into a video? → `content/{slug}/assets/`. Is it a global brand asset? → `assets/`. Is it a public/reviewed test fixture? → `assets/test-fixtures/` + allowlist. Is it a private photo/voice/persona? → **outside the repo**, never git (privacy gate blocks known paths/hashes). Unsure if temporary? → `experiments/` (never private media).

`assets/` is for **global, reusable production assets only** — never dump experiment outputs or voice samples here.

### Hook 封面绑定

hook 场景的 `media.path` 相对 `content/{slug}/` 解析：全局库的 `scripts/short-video/assets/foo.jpg` **不能**直接写成 `assets/foo.jpg`（那会解析到 `content/{slug}/assets/foo.jpg`）。选定文件后**复制**进 `content/{slug}/assets/`——这是文档化路径，包内副本随包管理；`../../assets/<file>` 只是未文档化的绕行写法，不推荐。

```js
// content/{slug}/scene-data.mjs，scene 1
media: { type: "image", path: "assets/hook-cover.png", source: "...", fit: "cover", overlay: 0.7 }
```

确实要做纯文字 hook 时写 `media: null` 显式豁免。门禁语义见 `docs/content-pipeline.md` → Hook 媒体策展（#299），策展标准见 `docs/video-script-writing-guide.md` → Hook 媒体策展（#299）。

### Why content media is not tracked

`content/**/assets/` is gitignored (`.gitignore`): the files are downloaded or generated per package, and they are large binaries. A package's media is force-added only when a **test consumes the bytes or the asset is hand-made and cannot be re-sourced** — the exceptions are the whole list, and each names its consumer:

| Package            | Tracked files | Consumer                                                                                                             |
| ------------------ | ------------- | -------------------------------------------------------------------------------------------------------------------- |
| `unitree`          | 3             | `media-bg.test.mjs`, `media-zoom-render.test.mjs`, `chunker.test.mjs`                                                |
| `sensetime-latest` | 5             | `focus-smoke.test.mjs` + `fixtures/focus-golden.json`                                                                |
| `qwen4-preview`    | 2             | `render-remotion.mjs` stages `assets/qwen-{architecture,throughput}.png`; hand-made diagrams no source can reproduce |
| `dh-pilot-qwen4`   | 2             | Same two hand-made diagrams, reused by the digital-human pilot                                                       |

When you add a package whose media a test must read, or whose hand-made asset cannot be re-sourced, force-add exactly those files and add the row here.

### Video asset download: preserve and measure the sound track (2026-12-20)

Manual official video downloads go through `node scripts/short-video/fetch-video-asset.mjs --content <slug> --url <mp4-url> --out assets/<name>.mp4 [--referer <page-url>]` (`--force` overwrites, `--require-audio` exits 1 when no audio stream is confirmed). The helper saves the response bytes unchanged — no ffmpeg re-encode, no `-an` — then probes the saved file and prints `Audio: yes | none | unknown`.

- `Audio: yes` — the source track is present; evidence scenes keep it as the default audible bed (defaults, ducking and the effective-gain floor live in `docs/video-production-runbook.md` → Audio).
- `Audio: none` — the file itself has no audio stream, not that the pipeline muted it. Check the original page, official video account, or YouTube for a version with sound before writing `audioMode: "silent-by-design"`: a `<video muted>` attribute only describes autoplay, not the file (feagine.com's `home-final-1215.mp4` is byte-identical to the landed asset and has only a video stream). Record the `Audio:` result and the URL/date in `docs/refs/source-materials/<slug>-sources.md`.
- `Audio: unknown` — ffprobe failed or is missing; do not guess a mute decision from it.

The automated download paths (`video-downloaders.mjs`: yt-dlp single-file formats, DirectHttp bytes, Douyin/XHS clip args with `-c:a aac`) already preserve audio when the source has it. Preflight enforces the rule in `lib/evidence-audio.mjs`: for packs created on/after 2026-12-20, a real audio track muted by `silent-by-design` FAILS (legacy packs WARN), unless `meta.evidenceAudioExemptions` carries a reviewed reason; a source with no audio stream gets a PASS row recording that fact.

### Native vertical pool (#1696 Phase 2C)

`scripts/short-video/assets/vertical/pool.json` is the tracked manifest of harvested native-vertical clips. Clip binaries and the three sampled frames beside each entry are gitignored and regenerable; a fresh checkout keeps the manifest and re-fetches a missing clip instead of treating it as usable.

Each entry carries `entity_id`, `video_id`, `source_url`, `files.clip` / `files.frames`, `width` / `height`, `native_vertical` + `native_confidence` + `native_evidence`, `on_screen_language`, `text_risk`, `text_risk_reasons`, `text_policy_action`, `text_audit`, `rights`, `credit`, `sha256`, `harvested_at` and `status` (`active` / `stale` / `rejected`). Freshness is 14 days; `vertical-harvest.mjs` reuses only fresh `active` entries and marks expired ones `stale` rather than deleting the row.

Before every pool write, `vertical-harvest.mjs` runs a local text audit on the same three frames the native detector sampled (`lib/vertical-text-audit.mjs`). The primary backend is macOS Vision OCR (`lib/ocr/vision-ocr.swift`, compiled on demand); the existing local Qwen3-VL stack is an optional sampler for stylized/CJK text that OCR misses. The audit writes `on_screen_language` (`en` / `zh` / `mixed` / `other` / `none`), `text_risk` (`none` / `low` / `medium` / `high`), `text_risk_reasons`, `text_policy_action` and a compact `text_audit` evidence object (per-frame chars/area/confidence/sample + signal breakdown). Thresholds and actions live in `config/vertical-text-policy.json`; the default `mode: "flag"` is mark-only — even a configured `reject` becomes `review` and the clip is still written. Only `mode: "enforce"` rejects. OCR unavailable → `unknown`; the harvester never invents a language or risk verdict.

Harvest policy: official channels only, 4–12s clip sections, no full-video downloads, no UGC, editorial credit retained. A clip whose portrait container hides a horizontal block is rejected at harvest time — the frame check, not the container, decides `native_vertical`. When a `videoFit ≥4` / `demo-led` package genuinely has no vertical source, record `content/<slug>/vertical-gap.json` with `status: "accepted-gap"`, a `reason`, `approvedBy` (or `acceptedBy`) and a non-empty `searched` array of official URLs actually checked. `vertical-harvest.mjs --coverage` and the preflight `Vertical Priority` gate share `lib/vertical-priority.mjs`: both require ≥1 native vertical video + ≥3 vertical stills or a complete accepted gap, and a bare `{ reason, approvedBy }` file is rejected. Packs created on/after 2026-12-27 FAIL preflight without either; older packs WARN.

Catalog writes one `video` entry plus three `image` entries per accepted clip. Besides the standard fields they declare `orientation: vertical`, `vertical_native: true`, `source_type: official`, `source_url`, `rights`, `on_screen_language` and `text_risk`; the global-library 720p short-side floor still applies.

### Render staging (`_staged/`)

`render-remotion.mjs` stages content media, backdrop clips and avatar clips into `scripts/short-video/assets/_staged/` before each render, and rewrites the scene paths to `_staged/<filename>`. `remotion/public/assets` is a symlink to `assets/`, so this namespace sits **inside** the curated directory: treat `_staged/` as render scratch that is gitignored and safe to delete, and keep hand-placed assets in the curated root beside it. A copy written to the curated root instead is indistinguishable from a curated asset, and the ignore rules for downloaded files (`pexels-*`, `unsplash-*`, …) do not match arbitrary filenames.

Five content copies committed before this rule landed were handled in #707; private digital-human media was later removed from git history entirely (2026-12-18) and is kept only in an out-of-repo private directory. The two hand-made Qwen diagrams are tracked inside `qwen4-preview` and `dh-pilot-qwen4`. Private media must never be tracked again; the privacy gate enforces this. Content media belongs in `content/{slug}/assets/`; after #707 no tracked content-name copy remains in the curated root (ignored download copies are covered by the source-prefix rules).

## 2. Asset Catalog & RAG

### What RAG indexes now

RAG (`scripts/rag/`) embeds **text** via `bge-m3` (1024-dim, local Ollama). Current sources: article markdown + scene-data text fields. Binary files (mp4, jpg, wav) have no text to embed.

### Asset metadata catalog (implemented 2026-08-14)

An **asset catalog** (`scripts/short-video/assets/catalog.yml`) holds text metadata for each media asset. The catalog is plain YAML — RAG indexes it via `chunkCatalog()` in `scripts/rag/lib/chunker.mjs`, enabling semantic search: `node scripts/rag/query.mjs "robot walking" --type asset-catalog` → returns the file path.

**Catalog entry format**:

```yaml
- file: assets/robot-walk.jpg
  type: image
  description: "Unitree H1 humanoid robot walking"
  source: YouTube (yt-dlp)
  license: "Unitree Robotics official"
  width: 1080
  height: 1920
  used_in: [unitree/S2, unitree/S5]
  keywords: [robot, humanoid, unitree, walking]
```

Phase 2C adds shape/provenance fields to catalog entries written by the harvester: `orientation` (`vertical` / `horizontal` / `square`), `source_language`, `on_screen_language` (`en` / `zh` / `mixed` / `other` / `none` / `unknown`), `vertical_native` (true only when the frame itself is portrait — a portrait container around a horizontal block does not count), `source_type`, `source_url`, `rights` and `captured_at`. The pool's own `pool.json` also carries `entity_id`, `video_id`, `native_confidence` / `native_evidence` and `status`; those are pool bookkeeping, not catalog fields. All catalog fields are optional on legacy entries; when `orientation` is absent the coverage report derives it from `width` / `height`, but `vertical_native` is never inferred. The 2C backfill covers the seven harvested companies; the remaining entries are listed as backlog.

`file` and `description` are required (the RAG chunker skips entries without them); `width` / `height` are **required for every new entry** (#1003), both positive integers. `npm run lint:catalog` validates the declarations; `node scripts/rag/index.mjs` runs the same check before indexing and refuses to write on errors:

- a **global-library** entry (catalog path under `assets/`, i.e. `scripts/short-video/assets/`) must be at least 720p on the short side (`DEFAULT_TARGET_SHORT_SIDE`); package-local media under `content/<slug>/assets/` has no floor — it is indexed for search and upscaled per package by `autoUpscaleIfNeeded`. An asset whose pixels are glyphs (charts, screenshots, UI captures) declares `upscale: "resample"` instead of relying on the default: the deterministic kernel adds 1.0–1.5× without inventing or dropping pixels, while the default Real-ESRGAN pass rewrites text and drops tiles (#1382, #1399);
- when the file is on disk, ffprobe must agree with the declaration; a mismatch is an error naming the file, the declared and the measured sizes;
- a missing file or an ffprobe failure is a warning, not a content verdict — the binaries are gitignored and absent on a clean checkout; `--require-files` makes missing files errors for a local pre-admission check;
- entries that predate the rule and have no readable local file are frozen in `LEGACY_CATALOG_FILES_WITHOUT_DIMENSIONS`; the list may only shrink — the validator errors once a frozen file becomes readable, so backfill the dimensions and delete the path. It also reports a frozen path that disappears from the catalog or gains dimensions.

Each entry becomes one RAG chunk with `content_type: "asset-catalog"`. The chunk text is composed from `description` + `keywords` + `file` + dimensions (when declared) + `source` + `license` + `used_in` (only present fields). Query results include `metadata.file_path`, `metadata.width` and `metadata.height` so Agent can locate the file and check its size directly.

### Library coverage report (#1696 Phase 3)

The per-pack gate (`vertical-harvest.mjs --coverage <slug>`) answers "can this pack ship with enough native vertical media?". The library-level question is separate:

```bash
node scripts/short-video/asset-gaps.mjs --coverage          # human summary
node scripts/short-video/asset-gaps.mjs --coverage --json   # machine-readable
```

It reads `assets/catalog.yml` (override with `--catalog <path>`) and reports, per company and content pack, the orientation mix, `nativeVertical`, `chineseText`, `horizontalOnlyGroups` (and each group's `horizontalOnly`), and the entries still missing `orientation` / `on_screen_language` / `vertical_native`. It is a report, not a gate: a horizontal-only group is a fact for the next sourcing round, not a build failure. The company view folds `assets/company/<entity>/` and `assets/vertical/<entity>/` into one row so the library's depth is not split across two pools.

**Why not multimodal embeddings?** Ollama supports text embedding models (e.g. `bge-m3`, `nomic-embed-text`). Multimodal models that embed images/video frames directly (e.g. CLIP, Llama-Vision-Embed) exist but require a separate embedding pipeline with image extraction from video frames. For a local-first stack with <20 assets, text-metadata catalog is the pragmatic path — the description text captures the semantic content that a vision model would extract, and `bge-m3` already runs locally. When the library grows to 1000+ assets with no human-written descriptions, revisit multimodal.

**Bootstrap plan**: Gather 20+ content assets from existing published videos (DeepSeek, distillation, restraint, light-society, Unitree — each has scenes that could use media), write catalog entries for each, then reindex. See `docs/archive/media-asset-strategy.md` §4.3 for validated asset sources.

### When to trigger RAG reindex for multimedia assets

Text assets (articles, scene-data) have auto-triggers in the content pipeline (Stage 2d, Stage 3b). Multimedia assets need a manual trigger — **Agent does this as a natural step** when assets change:

| Trigger point                                                      | What Agent does                                                                  | Command                      |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------- | ---------------------------- |
| After downloading new assets (via `asset-sourcer.mjs` or manual)   | Write catalog.yml entries (description, keywords, source, license), then reindex | `node scripts/rag/index.mjs` |
| After video pipeline completes (Stage 4 → Stage 5)                 | If assets were added/modified during production, reindex                         | `node scripts/rag/index.mjs` |
| After HITL video modification (adding/replacing assets in Stage 5) | Update catalog.yml if new assets, then reindex                                   | `node scripts/rag/index.mjs` |

**Unified flow** — text and multimedia use the same reindex mechanism (incremental by default):

- Text: `publish-article.mjs` → `triggerRagReindex()` (auto, incremental) → `index.mjs`
- Multimedia: download → write catalog.yml entry → `triggerRagReindex()` or manual `node scripts/rag/index.mjs`
- Full rebuild: `node scripts/rag/index.mjs --full`

> Incremental indexing is the default — `index.mjs` computes SHA-256 hash per chunk, compares against DB, and only embeds changed chunks. Unchanged chunks are skipped. First run embeds everything; subsequent runs only embed what changed. `triggerRagReindex()` is non-blocking — failure prints a warning and suggests manual re-run.

**Catalog entry quality**: Agent writes `description` and `keywords` when downloading assets. Description quality directly affects RAG search relevance — Agent should review and edit entries for clarity before reindexing. Do not auto-generate catalog entries from `asset-sourcer.mjs` (quality control matters).

### 素材缺口账本（#293）

`knowledge/asset-gaps.json` 是「场景声明了素材需求、sourcing 却没给到」的 durable 缺口记录。它是跨包资产：Stage 3 生产结束写入，下一轮 Stage 0 预获取读取——素材库因此逐轮增长，而不是每次从零撞运气。`output/<slug>/media-patch.json` 是 per-package 判决缓存（#1362 起同包重跑会复用 claim 未变的场景），不跨包，不能当账本。

- **写入**：`node scripts/short-video/asset-gaps.mjs --record --content <slug>`（`docs/content-pipeline.md` Stage 3 第 8d 步，必须执行）。证据来自 scene-data + `media-patch.json` + 8b 的 `stock-relevance-report.json` + Stage 4 的 `b-roll-report.json`；不重新搜索、不下载。
- **读取**：`--query "<实体,概念>"`（按需短路）或 `--list`（默认只看 open）。
- **关闭**：素材真正入库后 `--satisfy <gap-id|need 子串> --by <catalog 路径>`。已 satisfied 的缺口再次 miss 会重新 open——库里有图但 sourcing 没用上，同样是缺口。
- **归因**：`no-candidates`（什么都没搜到/下载到）、`relevance-rejected`（候选被打分但都过不了准入）、`vlm-unavailable`（工具失败，不是内容判决）、`fell-through-to-generation`（`asset-then-*` 策略或 #355 默认链的 `auto` 条目在 `b-roll-report.json` 里落到了生成：sourcing 没给出可用素材）、`unclassified`（历史产物没有 per-scene 证据）。工具失败不得写成内容判决，口径同 `lib/relevance-verdict.mjs`（#294）。
- **边界**：「要不要素材」与 sourcing 用同一个判据 `skipsMediaSourcing`（`lib/claim-keywords.mjs`）——纯生成策略（`b-roll` / `ai-image`）、`visualType: "hook"`（#299 手工策展）、`media: null`、`mediaOptOut` 与已经有 `media` 的场景都不入账：sourcing 从不尝试，记下来的缺口永远关不掉。**「声明」指显式 `assetNeed`**：#354 的 voiceover 派生认领是 best-effort 供给，不写入账本——否则每个氛围场景都会留下一条无法用素材库关闭的泛化缺口。纯生成策略的唯一例外是 8b 已经评判过该场景（报告有记录）——因判据不可满足而改成生成策略，缺口仍然保留。缺口按 need 文本去重（大小写/空白归一），同一 need 在新包再次 miss 才累加 `seenCount`，重放同一个包只刷新原因、不累加。
- **体积**：每缺口最多保留 20 条出现记录（按最近见到时间淘汰），文件不会随轮次无限增长。

### Cross-content reuse cap (asset-sourcer)

asset-sourcer 构建跨内容已用素材索引（扫描各内容包 `assets/` 的文件 sha256 + `research/media-cache.json` 的 URL，排除当前 slug），单次 sourcing 的采用素材中与历史重复的比例超过 40% 即拒绝后续重复候选——治「素材同质化」。索引纯按文件系统扫描，**不依赖 catalog.yml**（catalog 是给 RAG 语义检索用的，两者独立）。降级安全：目录缺失、JSON 损坏、单文件 hash 失败都只产生空集合，不会误判或中断。

### yt-dlp binary resolution (2026-12-12)

`asset-sourcer` 和 `video-downloaders` 的所有 yt-dlp 调用都走 `resolveYtdlpBin()`（`lib/ytdlp-guard.mjs`）。它复用 `lib/ffmpeg-bins.mjs` 的 `resolveMediaBinary()`，优先级是：`YTDLP_PATH` 覆盖 → `/opt/homebrew/bin/yt-dlp` → `/usr/local/bin/yt-dlp` → `~/.local/bin/yt-dlp` → PATH 解析的裸名。`YTDLP_PATH` 与 `vertical-harvest` / `vertical-native-regression` 共用同一个 key。GUI/Agent shell 的 PATH 可能不含 Homebrew，裸调 `yt-dlp` 会 ENOENT；旧代码把这个异常吞成 `[]`，看起来像「全网没有素材」。现在只把 spawn ENOENT 识别为二进制缺失，并在两个调用方各打一次明确警告；上游 404 的 `Not Found` 不会误报。`buildYtdlpCommand()` 仍生成用于日志/测试的 `yt-dlp ...` 字符串，实际执行使用解析后的绝对路径。

### Motion floor for news/policy/event packs (2026-12-12)

新包（`meta.createdAt >= 2026-12-12`）满足任一条件即受动效底线约束：`storyType`（读 `meta.storyType` 或 `meta.storySpine.storyType`）命中 `policy*` / `hearing` / `export-control` / `news` / `press-conference` / `keynote` / `investigation` / `event` / `release` / `phenomenon` / `research-breakthrough` / `funding`，或 `keyEntities.people` 非空且 `videoFit >= 3`。整包没有 `media.type: "video"` 的 scene 时，必须同时满足：`meta.motionSearch.searched` 至少一条非空搜索记录（建议 `{ query, platform, candidates }`），且 `meta.motionSearch.acceptedGap` 写明「搜过什么、为什么没有可用/可授权动态」。`searched` 是「确实搜过」的证据，`acceptedGap` 是编辑判决，二者不能用「已有静图」替代。

preflight 只把缺失降级为 WARN：preflight 读的是 authored scene-data，sourcing 尚未绑定媒体，硬 FAIL 会挡住唯一能补视频的 Step 1.5。硬门在 `main.mjs` 的 Step 1.6 与 `render-only.mjs` 的 Step 2，在 sourcing / 生成之后执行；两处都调用同一个 `checkMotionFloor()`。旧包不追溯。没有当日现场画面时可用同一人物/公司的 GTC、采访、旧听证等动态素材，但必须标 `FILE FOOTAGE` 和日期；通用动态优先新搜，不要直接退回静图。

### 官方渠道扫描优先（preflight 门禁，2026-12-14）

动效底线管的是「有没有记录搜过」，这条管的是**先搜哪里**。2026-12-14 的雷鸟 iO+ 包暴露了顺序问题：5 张图全部是新浪/IT之家/网易对厂商幻灯片的转载，而 12-11 19:30 的发布会直播、微博「亮点一图看」回顾、B 站官方号的发布会回顾剪辑全都没打开过；结果 `videoFit` 只能记 3，成片被迫写成 `explainer`，还要用生成背景顶替真实光学画面。`image_search` / `general_search` 永远能返回「有点像」的静态图，所以只要先走它们，官方动态就永远不会被翻到。

纯静态图包（整包没有 `media.type: "video"` 的 scene）必须在 preflight 交出 `content/<slug>/official-sweep.json`，四个入口各一行，都要有 `url`、`result`、`note`：

| 入口 ID              | 找什么                                                 |
| -------------------- | ------------------------------------------------------ |
| `official-site`      | 产品页/发布页的 hero 片、规格动效、360 旋转            |
| `official-youtube`   | 官方频道 trailer、发布会完整回放、hands-on 短片        |
| `official-cn-social` | B 站 / 微博 / 抖音官方号的发布会回放、「亮点回顾」剪辑 |
| `press-kit`          | newsroom / brand assets / media kit 的 b-roll 与产品片 |

`result` 取值：`motion-available` / `stills-only` / `no-coverage`（渠道存在但没有该产品内容）/ `no-product-page`（官网根本没上这个产品）/ `blocked`（登录墙、地区限制，`note` 写清怎么被挡）/ `unchecked`（模板默认，等同未查，直接 FAIL）。

`official-site` 是 SPA / JS 应用时，**不能只凭静态 HTML 写 `stills-only` 或 `blocked`**：先跑 `node scripts/short-video/official-media-probe.mjs --url <页面> --official`（2026-12-18 起会跟 HTML 声明的 `<script src>` / `<link rel="modulepreload">` bundle 扫媒体 URL）。探针 0 候选只说明静态层没有，还要用 CDP 打开页面看 network 有没有 `.mp4` / `.m3u8` 再下结论；`blocked` 只留给真的登录墙、地区限制或付费墙。反例：HappyOyster 1.5 的官网静态 HTML 只有一张 og:image，5 段官方 demo mp4 全在公开的 `chunk-*.js` 里，被写成 `blocked` 后整包降成了静图 explainer（2026-12-17）。

```bash
node scripts/short-video/official-sweep.mjs init   --content <slug>
node scripts/short-video/official-sweep.mjs record --content <slug> \
  --channel official-cn-social --result motion-available \
  --url https://www.bilibili.com/video/BV1xx --note "官方号 5 分钟发布会回顾"
node scripts/short-video/official-sweep.mjs check  --content <slug>
```

`record` 每次落一行并重算 `conclusion`：四个渠道都决定后自动写 `motion-available` 或 `stills-only-confirmed`；只要有一个渠道报了 `motion-available`，`conclusion` 就不可能是 `stills-only-confirmed`，门禁也会独立复核这一条并在 `fix` 里列出可用动态的地址。所以「降级为纯静态图」从一句自述变成一份可复核的账：谁查的、查了哪个页面、看到了什么。

`checkOfficialChannelSweep()` 在 `verify-video.mjs` 里与 Video-Fit Inventory 相邻执行。包内已有 video scene 的包直接豁免（已经用上动态，问题不存在）。规则 2026-12-14 定，**2026-12-15 起创建的包**（`meta.createdAt < 2026-12-15` 只 WARN）才硬拦，这样触发规则的雷鸟包不会被追溯阻断。另有一条独立判据：纯静态图包如果自己的扫描记录写着 `conclusion: "motion-available"`，等于承认「找到了片却没剪进去」，直接 FAIL——扫描的价值就在于让这种省略无法静默发生。

这条与「Motion floor」不重叠：motion floor 要求 `meta.motionSearch` 里有一条搜索证据，官方扫描要求的是**来源覆盖面**——官网、官方视频号、官方中文社媒、press kit。两个都过，才允许写 `accepted-gap`。

### Manual asset-reuse gate (preflight, 2026-12-11)

40% cap 只管自动 sourcing；手写 pack 直接 `cp` 旧包素材再写 `scene-data` 会绕过它。`checkCrossContentAssetReuse` 在 preflight 只检查**真正被 scene 引用**的文件：其字节与另一内容包 `assets/` 的文件相同即算跨内容复用；复制了但没用的文件不报。新包（`meta.createdAt >= 2026-12-11`）直接 FAIL，旧包只 WARN，避免回溯阻断重渲染。

通用素材的优先级是：**同一事件的新素材 → 新搜的通用素材 → 未用过的库素材 → 久未用的自有素材 → 最近 30 天用过的自有素材（最后兜底）**。同一事件的现场素材可以复用；通用素材必须先在 `meta.assetReuse` 里留下搜索证据：

```js
assetReuse: {
  2: {
    reason: "No fresh Capitol exterior cleared the relevance gate.",
    searched: ["US Capitol exterior", "Capitol Hill exterior"],
    fallback: true,
  },
  5: {
    sameEvent: true,
    reason: "Same Senate hearing, continued coverage; labelled as file footage.",
  },
}
```

`reason` 必填；通用素材还要至少一条非空 `searched` 和 `fallback: true`。同一事件的素材用 `sameEvent: true`，免搜索清单，但画面必须标清日期/来源。`assetReuse` 只对复用 scene 生效，不能拿来给未复用素材做批量豁免。

### 第三方横屏素材的默认构图（#963）

自动取材对第三方横屏素材（源宽高比 ≥ 1.2）写 `fit: "contain"`：画面整幅保留，底边挂在文字条上方；三行及以下文案条完全在画面外，四行文案条与画面底边有 40px 既有重叠（`CONTAIN_MEDIA_BOTTOM`，2026-10-29 契约）。依据是 2026-11-01 用户裁决「第三方横屏素材完整展示」——cover 塞进 1080×1298 媒体带只保留 16:9 源宽度的约 46%，且没有逐帧保护。竖屏/方形素材仍默认 cover（填满画幅不损失内容）；手写 pack 显式声明的 `fit` 不受影响；AI 生成的 B-roll 不经 `assignAssetsToScenes`，保持既有构图。

落点只限有 contain 带的模板：NarrativeScene 的 `media-bottom-bar` 与 HookScene。info-card / context / contrast 这类全幅背景容器没有该带，不套用这条 contain 默认——否则 contain 只会在文字块底下多出一个 letterbox 画框（修复前更糟：画面被底挂到 y 1312–1920，直接埋进字幕带）。

**图片已有的 contain 判定同样受这条约束（#1075）**：`assignAssetsToScenes` 只在 `allowsContainFit(scene)` 为真时保留 VLM/crop 给的 `contain`——即有 contain 带的布局，或 `media.mode: "fullscreen"`（整幅无文字块，居中 letterbox 合法）。其余布局降级为 `cover` 并在 `media-patch.json` 条目上记 `fitDowngraded`、产线打一条告警；`scene-rules.mjs` 的 `contain fit has a band` 检查对**手写** scene-data 里同样的组合直接 fail（提示改 cover、切 `media-bottom-bar`、或 `fullscreen`）。渲染端 `MediaBackground` 的 `containAlign` 默认 `center`，只有 HookScene 与 `media-bottom-bar` 传 `bottom`——底挂只在有带容器里才成立。两个判据同源于 `lib/text-slots.mjs` 的 `hasContainBand` / `allowsContainFit`，写入端与门禁不会分叉。

「整幅保留」指布局不裁切：入场动效仍会推镜（fade 1.05、ken-burns 1.12），折合片尾画幅约 4.8% / 10.7% 被推镜吃掉，与 B4 样片一致；这条规则管的是布局裁切，不是动效推镜。

尺寸来源：优先使用下载后的 ffprobe（视频，`width`/`height`，已按 rotation 归一到观看方向）或 focus frame（图片）；两者都没有时用取源元数据 `resolution` 兜底。三者都没有时按非横屏处理（维持 cover），不猜。`asset-analysis.json` 记录 `width`/`height`/`landscape`，作为最终 `media-patch` 里 contain/cover 选择的审计痕迹。

Hook 与正文同构：pack 自己声明了正文 `fit` 时沿用声明多数（`declaredBodyFit`；`hookRequiredFitFor` 取同一多数并回落 cover）；没有声明的 pack，hook 按自身源宽高比（横屏 contain、竖/方 cover，VLM 判 contain 时保留），不再写死 cover——把竖屏 hook 强塞进 contain 会让整个 hook 段变成窄条。`contain` 自 #1021 起对 hook 合法。

### 横屏 evidence 的全幅裁切门禁（#1696 Phase 3）

自动取材的 contain 默认（#963）只管它自己写出的 `fit`；手写 pack 仍可以用 `cover` 把一张 16:9 evidence 图塞进 9:16 画幅。`lib/crop-contract.mjs` 在 preflight 里量源尺寸并裁决：

- 只审 **evidence** 图片/视频，以及 `media.mode: "fullscreen"`（整幅画面，背景也算主角）；
- 横屏定义 `width / height >= 1.1`；竖屏/方形不审——cover 在竖屏上裁高度，是平台主轴；
- `crop_area_pct` 是 cover 后损失的源宽度百分比。`media-bottom-bar` 按 1080×1206 媒体带算，其余全幅布局按 1080×1920 算；
- **超过 40% 默认 FAIL**（16:9 进媒体带 49.6%，进全幅 68.4%；4:3 进媒体带 32.8% 放行，进全幅 57.8% FAIL）；
- `createdAt < 2026-12-05` 的旧包只 WARN，避免回溯阻断重渲染；新包 FAIL；
- 例外必须写在 `meta.cropExemptions`，值为非空字符串，注明人工确认的 safe region 与批准人：

```js
meta: {
  createdAt: "2026-12-05",
  cropExemptions: {
    7: "safe region x 0.18-0.74 y 0-1 confirmed by Pablo 2026-12-05",
  },
}
```

空字符串不算例外（门禁 FAIL 并点名）。`media.mode: "card"`、`media-first`、media-led hook 的 contain 带都不在全幅口径内。横屏 motion evidence 的布局问题由 #1625 的 `checkMotionEvidenceLayout` 单独裁决，本门禁不重复报同一处。

## 3. Key paths the codebase expects

These are environment facts — the code is the source of truth, this table is a cache for quick lookup:

| What             | Path pattern                                          | Set in                                                                      |
| ---------------- | ----------------------------------------------------- | --------------------------------------------------------------------------- |
| TTS ref audio    | `voice-samples/voice-sample-24k.wav`                  | `lib/tts/{cosyvoice3-mlx,f5-mlx}.mjs` via `ROOT_DIR`                        |
| TTS ref text     | `voice-samples/voice-sample-ref-text.txt`             | same                                                                        |
| Company logo SVG | `assets/logos/{key}.svg`                              | `remotion/src/scenes/HookScene.tsx` (staticFile)                            |
| Brand mark SVG   | `assets/china-ai-news-mark-video.svg`                 | `build-mark-svg.mjs`（生成）；`remotion/src`（CtaScene / visuals.tsx 消费） |
| BGM library      | `assets/bgm/*.mp3`                                    | `lib/bgm.mjs`                                                               |
| Content media    | `content/{slug}/assets/*`                             | `scene-data.mjs` `media.path` field                                         |
| Asset gap ledger | `knowledge/asset-gaps.json`                           | `scripts/short-video/asset-gaps.mjs` (`DEFAULT_LEDGER`)                     |
| Remotion static  | `remotion/public/assets/` (symlink → `../../assets/`) | `render-remotion.mjs` stages content media into `_staged/` at render time   |

## Design Decisions & References

- **Separation by lifecycle**: `assets/` (stable, Git-tracked) vs `experiments/` (disposable, gitignored) vs `voice-samples/` (personal, gitignored). Primary axis is lifecycle stability, not file type.
- **`voice-samples/` not under `assets/`**: TTS reference audio is an **input** (voice profile to clone), not an **asset** (rendered into video). Different lifecycle, different consumers.
- **Symlink `remotion/public/assets → ../../assets`**: Global assets auto-available to Remotion's `staticFile()`. Content-specific assets are staged into the gitignored `_staged/` subdirectory at render time by `render-remotion.mjs`.
- **Catalog over multimodal embeddings**: Text-metadata catalog works with existing `bge-m3` + `chunkMarkdown()` pipeline. Multimodal embeddings would require a separate model + image-extraction step — not worth the complexity for a local-first stack. See §2.
- **Binaries in regular Git, NOT LFS** (2026-09-05, #196 方案 B): LFS tracking was removed — the repo had drifted into a split state (old binaries committed raw, newer ones as LFS pointers) that broke fresh checkouts/worktrees and made `git lfs pull` destructive. Total media is ~7MB with slow growth; regular Git storage is the simpler, failure-mode-free home. Do NOT re-add `filter=lfs` patterns without an approved design. SVG stays as text (diffable). RAG catalog paths unaffected.
- **Reorganization history**: `assets/` cleaned on 2026-08-14 — removed 12 digital human experiment files, 16 voice samples, 2 TTS comparison files, 2 duplicate content assets, 10 junk files. TTS engine code updated from `assets/` to `voice-samples/`. See `docs/archive/media-asset-strategy.md` §4.5.

## 5. Evolution Plan: Multimodal Asset Description

> Status: Research notes — not yet implemented. Trigger when catalog exceeds ~50 entries or Agent-written descriptions become imprecise.

### Current approach and its ceiling

Agent writes catalog.yml entries (description + keywords) for each new asset. Works for <50 assets. Beyond that: (a) Agent hasn't viewed the actual video content, so descriptions are inferred from filenames and context, not visual ground truth; (b) scaling becomes a bottleneck.

### Three upgrade paths

| Path                                          | What it does                                                                                                                     | Local models                                                                      | Integration effort                                                          | When to adopt                             |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------- |
| **A. VLM-assisted description** (recommended) | VLM watches extracted frames → writes description → Agent reviews → catalog.yml → bge-m3 embedding (existing pipeline unchanged) | moondream2 (1.9GB), MiniCPM-V 8B (5GB), Llava-llama3 8B (4.7GB), Qwen2.5-VL 3B/7B | Low: add `ffmpeg` frame extraction + `ollama run` call before catalog entry | >50 assets or description quality drops   |
| **B. CLIP direct embedding**                  | CLIP encodes image → 512/768-dim vector → separate pgvector column → hybrid text+image search                                    | CLIP ViT-B/32 (350MB, ONNX), OpenCLIP ViT-L/14 (1.7GB)                            | High: new embedding pipeline, new DB column, hybrid query logic             | >200 assets, zero-human-touch pipeline    |
| **C. Unified multimodal embedding**           | One model embeds both text and images into the same vector space                                                                 | Jina CLIP v2 (text+image, 768-dim), Nomic Embed Vision (text+image)               | Medium: replaces bge-m3 for all content, single table                       | >500 assets + proven need for cross-modal |

### CLIP vs VLM — fundamental distinction

**CLIP** is a model **type** (Contrastive Language-Image Pre-training), not a single model. It maps images and text into the **same vector space** for similarity comparison. Variants: OpenAI CLIP, OpenCLIP, Chinese-CLIP, Jina CLIP. CLIP does **not** generate text — it only produces vectors.

**VLM** (Vision-Language Model) is a broader category: any model that takes images as input and produces text (or takes text+image and produces text). GPT-4o, Qwen-VL, Llava, moondream are VLMs. A large multimodal LLM's vision capabilities are VLM capabilities. CLIP is **not** a VLM — it doesn't generate text, it only embeds.

**Key difference for our use case**:

- VLM → generates description text → feeds into existing `bge-m3` text pipeline (no infra change)
- CLIP → generates image vectors directly → needs separate vector storage and hybrid query

### VLM landscape (Mac M2 Pro 32GB)

The video pipeline uses `mlx-community/Qwen3-VL-2B-Instruct-4bit` via mlx-vlm. For full benchmark comparison across 2B/4B/8B variants, community feedback, and selection rationale, see `docs/research/vlm-model-selection-benchmark.md`.

For the catalog upgrade path, any Qwen3-VL variant can be used — the 2B-4bit is recommended for its speed/memory efficiency. All variants are Apache-2.0.

### Beyond Ollama options

If Ollama models are insufficient, these run locally via `transformers` / `mlx-vlm`:

| Model                          | Runtime                       | Size   | Notes                                                              |
| ------------------------------ | ----------------------------- | ------ | ------------------------------------------------------------------ |
| **Jina CLIP v2**               | `transformers` (PyTorch/ONNX) | 600MB  | Text + image in same 768-dim space — could replace bge-m3 entirely |
| **Nomic Embed Vision**         | `transformers`                | 300MB  | Paired with nomic-embed-text — text+image unified                  |
| **OpenCLIP ViT-L/14**          | `transformers`/ONNX           | 1.7GB  | Classic CLIP, widest community support                             |
| **Llama 3.2 Vision (11B/90B)** | Ollama or `transformers`      | 7-60GB | Meta's VLM, 11B runs on M2 Pro                                     |
| **Qwen-VL-Max (cloud)**        | API only                      | —      | Alibaba's SOTA VLM, API with Chinese optimization                  |

### Decision criteria

- **Now (<50 assets)**: Agent catalog + bge-m3. No change needed.
- **50-200 assets**: Path A — Qwen3-VL-2B via mlx-vlm generates descriptions from extracted frames. Agent reviews. Pipeline: `ffmpeg` frame → VLM description → catalog.yml → bge-m3 → pgvector. Minimal infra change.
- **200+ assets**: Path B or C — CLIP/Jina-CLIP direct image embedding. Separate vector column or unified model replacement. Full automation, no human review.
- **Trigger for review**: When catalog entries >50, or when Agent descriptions are observed to be inaccurate (e.g., describing "robot walking" when video shows "robot doing backflip").
