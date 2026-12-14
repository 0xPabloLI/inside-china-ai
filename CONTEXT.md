# China AI News

A content/blog platform covering China's AI industry, with an admin editor, interactive article widgets, a short video pipeline, and an email newsletter system.

## Content

**Article**: The content itself — a frontmatter markdown file with title, slug, excerpt, and body. Exists before publication as a draft and after publication as the source of a Post. The pipeline script `publish-article.mjs` publishes an Article to create or update a Post.
_Avoid_: Draft (too narrow — an Article is an Article whether drafted or published)

**Post**: The database entity representing a published Article on the website. A Post has an id, slug, status, content, and attachments. An Article becomes a Post when published via the pipeline.
_Avoid_: Article, entry, blog post (use Post for the database row; use Article for the content file)

**Frontmatter**: YAML metadata block at the top of an Article file, containing `title`, `slug`, `excerpt`, and `published` flag. Consumed by `publish-article.mjs` to create or update a Post.
_Avoid_: Metadata, header

**Source Material**: A raw input file (PDF, report, transcript, URL content) used by the content pipeline to generate an Article. Stored in `docs/refs/source-materials/`.
_Avoid_: Source file, reference (too generic)

**Attachment**: A file uploaded to a Post's storage path (`{postId}/{fileName}`) and listed on the article page for readers to download. Tracked in the `post_attachments` table.
_Avoid_: Media, file (too generic)

## Widgets

**Widget**: An interactive React component embedded inside a Post's markdown content via an HTML comment marker (e.g., `<!-- widget:deepseek-talent -->`). Each widget is a self-contained component with its own hardcoded data. Widgets are registered in a central registry and lazy-loaded on demand.
_Avoid_: Dashboard (legacy term from the standalone HTML prototype), embed, block

**Widget Marker**: An HTML comment in the post's markdown content that signals the renderer to insert a specific widget at that position. Format: `<!-- widget:<name> -->`.
_Avoid_: Tag, shortcode, directive

**Widget Registry**: A TypeScript module (`src/components/widgets/registry.ts`) that maps widget names to lazy-loaded React components. Adding a new widget = create the component + add one line to the registry. The article page and editor dropdown read from this registry.
_Avoid_: Plugin system, widget manager

**Content Splitter**: The logic in the article page that parses post content for widget markers, splits the markdown into segments, and renders alternating Markdown content and Widget components.
_Avoid_: Parser, renderer (those are too generic)

**Data Package**: A named grouping of widgets that share a common data source (e.g., `deepseek` widgets all use data from the DeepSeek investor meeting). Widget names use a `package:view` convention (e.g., `deepseek:talent`), though single-name widgets without a package prefix are also valid.
_Avoid_: Dataset, module

## Subscribers & Newsletters

**Subscriber**: A person who provided their email to receive newsletters. Stored in the `subscribers` table. Anyone can subscribe; only admins can view or remove subscribers.
_Avoid_: Member, contact, user (use Subscriber for email list entries)

**Newsletter**: An email campaign — content, subject line, and optional scheduling. Created by an admin, dispatched to all Subscribers. Stored in the `newsletters` table with status `draft` / `scheduled` / `sent` / `failed`.
_Avoid_: Email, campaign, blast

**Newsletter Send**: A single delivery record for one recipient within a Newsletter dispatch. Tracked in the `newsletter_sends` table with per-recipient status (`sent` / `failed` / `suppressed`).
_Avoid_: Delivery, send log

**Suppression List**: The set of email addresses blocked from receiving Newsletters due to bounces, complaints, or unsubscribes. Managed by Lovable's email infrastructure and synced via email events.
_Avoid_: Blocklist, deny list

## Video Pipeline

**Scene**: A single visual segment in a short video, with a `visualType` (hook, content, cta), voiceover text, on-screen texts, and duration. A video is composed of 8-12 Scenes.
_Avoid_: Shot, frame, clip

**Scene Data**: A `.mjs` file (`scene-data.mjs` or `scene-data-ptN.mjs`) containing all Scene definitions for one video. Written by the agent from an Article, consumed by the video pipeline (`main.mjs`).
_Avoid_: Script, storyboard (too generic)

**Part**: A single video in a multi-part series. When an Article is too rich for one 60s video, it splits into Parts (max 3). Each Part has its own Scene Data file. Published with `Part X/Y` labels.
_Avoid_: Episode (use Episode only when referencing the evaluator's internal concept)

**Series**: A collection of Parts sharing a `seriesMeta` block (part number, total parts, prev/next part slugs). Published over 1-3 days with inter-episode linking (pinned comments, hashtags).
_Avoid_: Playlist, collection

**Trend**: A trending topic discovered by scanning news media, social platforms, and monitored accounts via `search-sources.mjs --trend`. Used as input to the content pipeline when no Source Material is provided.
_Avoid_: Topic (too generic), keyword

**Source Registry**: The single source of truth for all source definitions in `source-registry.mjs`. Contains 59 sources (news, self-media, western, stock APIs, video platforms, WeChat RSS). Each source has an optional `capabilities` object declaring what data types it provides (`articles`, `images`, `videos`) and how (CDP scripts, API config, yt-dlp platform). Consumers query by capability: `search-sources.mjs` filters `capabilities.articles`, `asset-sourcer.mjs` filters `capabilities.images` / `capabilities.videos`. Adding a source = adding one object with capabilities; no code changes in consumers.
_Avoid_: Feed, scraper

**Capabilities**: An optional field on each source in the Source Registry, declaring what data types the source can provide and the access method for each. Shape: `{ articles?: {...}, images?: {...}, videos?: {...} }`. A source can have one, two, or all three capabilities (e.g., 8 of the 9 CDP search sources have `articles` + `images`; Pexels has `images` + `videos`; arXiv and `bing_news` have `articles` only — the latter's cards yield only Bing CDN thumbnails, #636). For dual-capability CDP sources, `extractScript` returns `{ url: articleUrl, imageUrl }` for trend discovery, while `capabilities.images.primaryScript` returns `{ url: imageUrl, type: 'image' }` for asset sourcing — same DOM, different field semantics.
_Avoid_: Source config, source flags

**News Contract (新闻契约)**: The collection discipline for sources serving trend/news discovery — every result must be news with a defensible time: pool/API calls carry news parameters and map `publishedAt` (fail-closed for API/RSS/pool sources; CDP DOM sources degraded until selectors land), with a default 7-day recency window (30 for long-cycle sources). Ruled in the source-chain rework grilling (2026-09-15); execution in #309.
_Avoid_: Search source (the old single-contract abstraction), news filter

**Material Contract (素材契约)**: The acquisition discipline for sources serving video material — platform-faithful acquisition anchored on a contentId: site: fallback (default year window) + capability routing (yt-dlp/cobalt/direct/CDP adapter), chained after the topic is chosen. A source can serve both contracts; the query role, not the source, picks the contract.
_Avoid_: Footage pipeline, asset search (too generic)

**Evidence Media (证据素材)**: A Scene's media that carries the asserted fact itself — a real capture of the source page (model card, benchmark table, pricing page) — rather than illustrating it. Declared with `media.evidence: true`; preflight fails the Scene when the key names, `evidence` value or declared `provenance` are malformed, and the Final Media Gate fails it when the Capture Provenance is absent. `assetNeed` stays a search-query string and is never the marker.
_Avoid_: Illustration, background image, screenshot (names the artifact, not the role)

**Capture Provenance (采集凭据)**: The geometry a capture claims to have produced — `media.provenance` with `sourceUrl`, `selector`, `rect` (the element), `clip` (what was actually captured) and `scale`; the clip must contain the rect, which is what makes a mid-glyph cut decidable at intake — for a capture that recorded it. A declaration is not a measurement: nothing yet reconciles these numbers with the pixels on disk, which is #758's producer side. Field shape and checks: `lib/media-integrity.mjs`. It is geometry, not attribution: `media.source` stays the on-screen credit.
_Avoid_: Metadata, source note, watermark

## TTS & Voice

**TTS Engine Adapter**: A module in `lib/tts/` that implements a common interface (`isAvailable()`, `generate()`, `info`) for a specific TTS provider. Registered in `registry.mjs` via `ENGINE_FACTORIES` and selected by `PRIORITY` order or `TTS_ENGINE` env override. Current automatic chain (CUDA-only, ADR-0022): CosyVoice3-Kaggle-CUDA (default) → CosyVoice3-Colab-CUDA → CosyVoice3-Modal-CUDA, then fail closed. CosyVoice3-MLX, F5-TTS-MLX, edge-tts and macOS `say` are explicit `TTS_ENGINE` opt-ins, never auto-selected.
_Avoid_: TTS provider, voice generator

**Reference Voice**: The paired WAV audio sample + matching transcript used by the CosyVoice3 engines and F5-TTS-MLX for zero-shot voice cloning. All videos use the same Reference Voice for brand consistency. Format (24kHz mono WAV) and path details: `docs/video-production-runbook.md` → TTS Engine Configuration.
_Avoid_: Voice sample, ref audio (use Reference Voice for the paired audio+text)

**Max Effort**: The highest-quality configuration for a TTS engine (CosyVoice3 CUDA: `instruct_text` per `visualType`; CosyVoice3-MLX: `speed=1.0` + `instruct_text`; F5-TTS-MLX: `steps=32`/`cfg_strength=3.0`/`wps=2.8`/`method='rk4'`). Parameters and rationale: `docs/video-production-runbook.md` → TTS Engine Configuration.
_Avoid_: High quality, max settings (too generic)

## VLM & Asset Analysis

**VLM** (Vision-Language Model): A local AI model (Qwen3-VL-8B-Instruct-8bit via mlx-vlm) that describes images and videos, and analyzes how to fit landscape assets into vertical canvas. Runs as a persistent Python subprocess (`vlm_analyzer.py`) managed by `visual-analyzer.mjs`. See ADR-0009.
_Avoid_: Vision model, image analyzer (too generic)

**Asset Claim**: A scene's visual need, declared as the structured `assetNeed` field in Scene Data. Since #354 the field is an override: every sourcing-eligible scene without bound media derives a claim from its voiceover on demand, so legacy packages need no backfill. `searchHints` (up to four English phrases, most specific first) optionally replaces the claim's tokenized search phrases; the VLM still judges candidates against the claim text. asset-sourcer sources candidates bound to the scene (`claimSceneId`), and only the claim-bound pool is assignable. The inline `[ASSET NEEDED: ...]` text annotation is deprecated — scene-rules B13 fails if it leaks into voiceover.
_Avoid_: Asset need annotation, [ASSET NEEDED] marker

**Media Fallback Chain (素材兜底链)**: The single default ladder every media-eligible Scene follows since #355: claimed stock (stock video first, D1a) → external news video → library reuse / upscale → AI generation (T2I fast path; T2V only when the Scene declares `aiVideo.prompt` and the per-run video budget allows it) → pure layout for CSS-only Scenes. `mediaStrategy` is an override, not a required per-scene choice: absent or the legacy `"asset"` means the chain, `"source-only"` keeps the old source-only behaviour, and the explicit generating values skip or precede sourcing. `"blender"` (#1852) is a produced asset sitting at the same level as the generating values, never above sourcing: it is an explicit per-scene declaration (`auto: false`, never a chain fallback), it neither sources nor generates, Step 1.5e attaches the declared `blender.asset`, and a missing file fails the media gate rather than falling back. Choosing it over a generating value is a fit call — exactness and repeatability vs. variety and cost. Implicit generation is bounded per run (default 4 Scenes / 1 T2V clip per content-package invocation) and HITL-gated by `--approve-auto`; the authorization artifact is the **Media Chain Plan** (`output/<slug>/media-chain-plan.json`). Rungs 1-3 are the existing sourcing/reuse/upscale pipeline; the chain adds their video-over-image ordering and the generation rung. Content-aware animation selection (D6) and per-visualType/source-tier tuning are deferred to #1030.

**Relevance Gate**: The fail-closed check that an asset must pass before entering media-patch. A claim-bound asset is banded by the VLM `Relevance` score against the scene's claim (the declared `assetNeed`, or the narration for a derived claim): `pass` (≥ 60, default) admits; `borderline` (40–59) admits only when a second-pass subject check returns `match`; `low` stays closed; `unavailable` (analysis failed, or the score could not be parsed) is a tool outcome, not a verdict about the image, and also stays closed. A null score is never read as "irrelevant", and the retired token-overlap fallback (#297) admits nothing. When no candidate in a scene's pool is admissible the pool is `unsatisfiable`: escalate to B-roll/human rather than pick the least-bad photo. No media → Scene renders with CSS fallback — 宁缺毋滥.
_Avoid_: Relevance filter (it gates assignment, not search results)

**Used-Asset Index**: A cross-content index of media already used by previous content packages (file sha256 under `content/*/assets/` + canonicalized URLs from `research/media-cache.json`, current slug excluded). asset-sourcer caps reused assets at 40% of what gets assigned per run. Degrades to empty sets on missing dirs or broken caches.
_Avoid_: Asset dedup cache, media-cache (that name belongs to the per-content research cache)

**Asset Fit Analysis**: A VLM operation that determines whether a landscape image should use `cover` (crop) or `contain` (letterbox) in a 9:16 canvas. The VLM sees a 9:16-cropped version of the image (when landscape) and outputs `{fit, criticalEdgeText}`; since #334 the explanation lives in `criticalEdgeText` and the retired separate `reason` field is no longer written (#990). The `focus` field is deprecated; crop positioning is handled by Crop Decision.
_Avoid_: Crop analysis, aspect ratio check

**Crop Decision**: A deterministic evaluation of whether a 9:16 cover crop from a candidate focus point preserves all Protected Regions. Produces a `CropDecision` object: `{ status: "safe"|"unsafe"|"indeterminate", policy: "cover"|"contain", cropFocus: {x,y}|null, reason, candidates }`. `cropFocus.{x,y}` is a normalized `[0,1]` **CSS `object-position` ratio** (0 = left/top-aligned, 0.5 = centred, 1 = right/bottom), not a source-space focus point; `sourceFocusToObjectPosition()` in `crop-decision.mjs` is the single `f → p` conversion seam, applied by producers (`selectBestCrop`, `saliencyCropHint`) before writing. `resolveObjectPosition()` only formats an existing ratio as a CSS string. Written to `asset-analysis.json` for human review before `scene-data` mutation. See `docs/archive/spec-vertical-cropping.md` and issue #1040.
_Avoid_: Crop analysis (too generic — use Crop Decision for the contract), fit analysis

**Focus Detection**: A deterministic, lightweight spatial analysis performed by OpenCV (Haar Cascade face detection + Spectral Residual saliency) via a dedicated Python subprocess (`focus_detector.py`). Complements the VLM's semantic analysis. Runs as Phase 2 (after pre-filter Phase 1, before VLM Phase 3) in `analyzeAssets()` — only on assets that survived the free pre-filter gate. **Never rejects** — returns schema-complete degraded results on failure. See ADR-0015.
_Avoid_: Focus analysis, spatial analysis (too generic)

**Protected Region**: A normalized bounding box `[x, y, w, h]` (all in [0, 1]) identifying an area in a source image that should not be covered by text overlays. Currently produced only for faces (`kind: "face"`). Written to `media-patch.json`'s `analysis.focusAnalysis` field for human review.
_Avoid_: Focus box, face box (too narrow — future kinds include body, text, object)

**Saliency Map**: A heatmap of visual attention computed via Spectral Residual algorithm. Summarized as `dispersion` (variance-based concentration, 0 = uniform, 1 = focal point) and `centroid` (weighted center of attention, `[cx, cy]`). Always computed as a soft signal, independent of face detection results.
_Avoid_: Heatmap, attention map

## Rendering

**Remotion**: A React-based video rendering framework used as the primary rendering engine. Renders frames deterministically via server-side rendering (frame-accurate). Replaces Playwright screencast recording. See ADR-0010.
_Avoid_: Video framework, renderer (too generic)

**Playwright Recording** (retired): Previous HTML/CSS + Playwright `page.screencast()` renderer; retired (decision 59, #147), tooling removed on 2026-09-20 (recoverable from git history). `renderer-guard.mjs` fails fast on the retired flag; Remotion is the only renderer.
_Avoid_: Browser recording, screencast

**Scene Component**: A Remotion React component that renders one scene type (HookScene, ContentScene, NarrativeScene, DataScene, QuoteScene, CtaScene). Each maps to a `visualType` in Scene Data. See ADR-0010.
_Avoid_: Scene template, scene renderer

## Infrastructure

**Unified Venv**: A single Python 3.12 virtual environment at `~/.video-tts-env` containing F5-TTS-MLX, CosyVoice3-MLX, whisperx, and mlx-vlm. Replaces 3-4 separate venvs. See ADR-0011.
_Avoid_: Python env, venv (too generic — use Unified Venv for this specific shared environment)

**Collection Layer**: The access method hierarchy for a source in the Source Registry: API → CDP → HTTP site: layer (SearXNG, #358) → CDP fallback (Google site: search) → Bigsong direct / REST pool / dedicated MCP, per source declaration (#307: the Grok MCP bridge is retired; pool eligibility and the Bigsong bridge are explicit per-source flags). Each source defines its own `accessMethod` with primary and fallbacks. See ADR-0013.
_Avoid_: Access method, fetch strategy

## Content Pipeline

**HITL Checkpoint**: A mandatory human-review gate in the content pipeline. The agent must pause, output the review content, and wait for explicit user confirmation before proceeding. One checkpoint: HITL (Video成品审阅), after MRL-3 passes and before publishing. The user reviews the video, article, and scene-data together.
_Avoid_: Review, approval (too generic)

**MRL** (Machine Review Loop): An automated self-review cycle that runs before each HITL Checkpoint. The agent checks its output against a Blocker/Warning checklist, fixes all Blockers, and loops until 0 Blockers before presenting to the user.
_Avoid_: Lint, validation (those are too narrow)

**Pipeline Status**: Two JSON files: `scripts/short-video/content/{slug}/pipeline-status.json` is the source of truth for one run's current stage, per-stage completion, MRL results and next action; `scripts/short-video/output/pipeline-status.json` is a thin, gitignored index (`activeSlug` / `statusPath` / `updatedAt`) pointing at the active slug.
_Avoid_: Progress tracker, state file

**Pending Analysis**: A JSON record written when the TikTok publish step runs — for the default `manual-guide` method at guide-generation time (publishedAt is the best available estimate of the actual publish moment; `publishMethod: "manual-guide"`, no Publora postGroupId), for the closed-by-default `api` method after scheduling. The source of truth is `scripts/short-video/content/{slug}/pending-analysis.json`; the legacy `scripts/short-video/output/pending-analysis.json` is still read, and `pending-analysis.mjs list` merges both. It records that analytics data is not yet available. Checked at session start; the reminder to export the analytics CSV fires only while `status` is not `"done"` AND >48h have passed since publish — a completed record (`status: "done"`, set in step ⑤ of `docs/analytics-workflow.md`) never re-triggers the prompt (2026-09-20 false-positive fix: sessions kept prompting for an analysis finished on 2026-08-27).
_Avoid_: Analytics tracker, metrics file

## RAG Pipeline

**Embedding**: A vector representation of text content, generated by bge-m3 (1024 dimensions) via Ollama. Used for semantic similarity search. Stored in the `content_embeddings` table's `embedding` column.
_Avoid_: Vector, feature (too generic)

**Chunk**: A semantically coherent unit of content that gets its own Embedding. Typically one `##` section of a markdown file or one Scene's voiceover + visual text. Identified by the tuple `(content_type, source_id, chunk_index)`.
_Avoid_: Segment, fragment (too generic)

**Vector Search**: Retrieving content by computing cosine similarity between a query Embedding and stored Embeddings. Performed by the `match_content` PostgreSQL RPC function. Returns results above a similarity threshold (default 0.7).
_Avoid_: Semantic search, similarity search (those describe the concept; Vector Search is the implementation)

**Reranker**: An optional second-stage ranking model (bge-reranker-base) that reorders Vector Search results for higher precision. Disabled by default; enabled via the `--rerank` CLI flag. Gated on Golden Query evaluation results.
_Avoid_: Re-ranker, second-pass

**Golden Query**: A hand-curated test query with known expected results, used to evaluate retrieval quality. Stored in `docs/refs/rag-eval/golden-queries.yaml`. The evaluation script (`scripts/rag/eval.mjs`) runs all Golden Queries and reports top-5 hit rate.
_Avoid_: Test query, benchmark query

**Orphan Cleanup**: A post-indexing step that deletes Embeddings whose `source_id` no longer corresponds to any content file. Runs once at the end of a full rebuild. Ensures deleted articles or removed source materials don't leave stale Embeddings.
_Avoid_: Garbage collection, prune
