<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

<!-- LOVABLE:END -->

# Repository Guidelines

## Project

- **App**: China AI News, an article and subscriber platform with an admin editor and short-video production pipeline.
- **Stack**: React 19, TypeScript, TanStack Start/Query, Supabase, TailwindCSS v4, shadcn/ui and Remotion.
- **Domain language**: read `CONTEXT.md`; domain-document layout and ADR rules are in `docs/agents/domain.md`.
- **Design system**: follow `DESIGN.md` for UI and visual work.

## Workflow Router

1. **Read-only work**: reviews, explanations, diagnosis and research do not modify files unless the user also requests implementation.
2. **Implementation authorization**: do not change files until the user explicitly asks to implement, modify, fix or begin. Once authorized, proceed automatically except at a hard gate.
3. **Implementation**: before changing code, scripts, migrations, test infrastructure or Agent behavior rules, and before high-risk, multi-session or Wayfinder work, read and follow `docs/agents/implementation-workflow.md`.
4. **UI/UX design**: load `impeccable`; use `frontend-design` for a new visual direction. UI implementation still follows the implementation workflow.
5. **Content production**: article, Scene Data, video rendering and publishing follow `docs/content-pipeline.md`; video execution details are in `docs/video-production-runbook.md`. Content production does not use the code Spec/Tickets/TDD route unless pipeline or application code changes.
6. **Agent documents**: before creating, moving, deleting, renaming or structurally changing `AGENTS.md`, `docs/`, a skill or any Agent-reached document, load `writing-for-agents` and apply `docs/DOCS-INDEX.md` placement rules.
7. **Proposals and external facts**: before recommending a code change, architecture, tool, service or model, follow `docs/agents/proposal-review.md`.
8. **Git actions**: before staging, committing, pushing, opening a PR, working across branches or changing context with unfinished work, follow `docs/agents/git-workflow.md`.
9. **Delivery**: the final report opens with the `## 产品视角` section copied verbatim from the issue's delivery-record comment on Linear (`ICA-N`; see `docs/agents/issue-tracker.md`). `node scripts/product-view-section.mjs <issue>` is GitHub-only legacy — it reads GitHub comments and is not usable for Linear issues. The PR body and the closing delivery-record comment carry the same `## 产品视角` three sentences; the PR body still has the `scripts/check-product-view.mjs` gate (pure docs and roadmap accounting included), the Linear delivery-record comment has no automated gate. Form and exemptions: `docs/agents/implementation-workflow.md` §9 steps 8–9.

## Hard Safety Gates

- Treat existing tracked and untracked changes as user work. Never overwrite, restore, move, delete, clean or include unrelated work.
- Never switch branches in the current working directory. Use a worktree for cross-branch work.
- Never run stash commands without explicit confirmation in the current chat.
- Keep secrets out of code, logs and responses. Public frontend variables and server secrets follow `docs/tanstack-lovable-conventions.md`.
- Authentication, admin gating and RLS are coordinated security boundaries. Preserve both authenticated-layout and `isAdmin` checks unless an approved design changes them together.
- Supabase schema changes live in `supabase/migrations/`; confirm before destructive or irreversible database operations.
- Consequential external actions, including publishing, messaging, deployment and remote Issue changes, require user authorization for that action; a delivery request authorizes its delivery chain (`docs/agents/git-workflow.md` §5).
- **Worktree 是会话临时目录，不是长期项目目录**：交付后用 `npm run session:stop` 回收；漏掉的用 `npm run worktree:audit` 巡检（默认 dry-run）、`npm run worktree:prune` 清理（保留策略与判据见 `docs/agents/git-workflow.md` §10）。
- The content-pipeline HITL in `docs/content-pipeline.md` is mandatory. Do not publish the article or TikTok package before explicit approval.
- **Remote GPU 优先级**：必须先试 MLX 本地 → MPS 本地 → **ZeroGPU（仅单条 ≤60s 的短任务；Free 5 min/天，首次使用后 24h 重置，当日先用掉）** → Kaggle 免费 T4/P100 16GB（30h/周，批量/长任务）→ 不够才 Modal T4（$30/月包干）→ L4 → A100 → 付费兜底 SpiderAI RTX 5090 32GB（$0.60/GPU/h，USDT 余额，仅排最后）。绝不在未试本地/Kaggle 的情况下直接用 Modal A100 或 SpiderAI；ZeroGPU 只补短任务，不替代 Kaggle。TTS 生产链为 Kaggle → Colab → HF ZeroGPU（官方 CosyVoice3 Space，zero-shot）→ Modal；Lightning AI 已移除（账号被封）。详见 `docs/research/cloud-gpu-options.md` §0 硬件路由优先级。
- **Chrome 进程与 profile 守卫**：禁止对 Chrome 用 `pkill -9`/`killall`（unclean kill 损坏 profile 数据）；禁止写入或删除 `~/Library/Application Support/Google/Chrome/` 下任何内容。CDP 连接故障的恢复阶梯：先重启仓库自有 CDP 代理（`skills/web-access/scripts/cdp-proxy.mjs`）→ 仍失败由用户优雅退出并重启 Chrome（操作细则见 `docs/selector-auto-healing.md`）。Agent 不得代替用户退出或杀 Chrome。
- **CDP 一律跑在自动化 profile `~/chrome-tiktok-profile`（端口 9229）上，开工先跑 `npm run cdp:ensure`**：它是**所有需登录态 CDP 主层源的通用自动化 profile**（微博/TikTok/Google/Bing/ithome 登录态都在里面，固定目录、每次复用）。用错 profile 不报错，只会**静默**把「登录墙」变成「这个 profile 没登录」的投影（2026-09-22 事故：weibo 被误判死源，实为 5500+ 字符真结果）——故必须是代码门禁而非文档约定。判据与启动命令见 `scripts/short-video/lib/cdp-profile-guard.mjs`，操作细则见 `docs/selector-auto-healing.md` §Chrome 安全规程。
- **TikTok 访问分 profile + 强制台账（2026-12-08 起）**：`~/chrome-tiktok-profile`（9229）只允许打开创作中心、草稿、上传页与登录页；公开内容浏览（竞品、趋势、标签、`/@xxx/video/` 页面）一律走 `~/chrome-web-profile`（9232，`npm run web:profile -- --start`；npm 只透传 `--` 之后的参数），边界判断用 `scripts/short-video/lib/tiktok-profile-guard.mjs`。**每一次**自动化访问 TikTok 都要落一行台账：`npm run tiktok:log -- add --purpose <studio-data|draft-upload|publish-verify|login|research|other> --pages <url> --account @handle --note "..."`，事后 `npm run tiktok:log -- render` 刷新 `docs/tiktok/access-log.md`。台账只记事实（谁、何时、用哪个身份、看了什么、有没有写），不据此拦截发布，也不写推测。规则来源与用途见 `docs/tiktok/tiktok-access-log.md`。

## Engineering References

- **Application architecture, routing, server functions, env/secrets, RLS, storage, email, SEO and deployment**: `docs/tanstack-lovable-conventions.md`
- **Risk and boundary scenario enumeration**: `docs/conventions/scenario-enumeration-checklist.md`
- **Scenario and evidence format**: `docs/conventions/scenario-matrix.md`
- **Media placement and lifecycle**: `docs/media-asset-management.md`
- **Video/TTS/Remotion execution, including M4A conversion and real-data commands**: `docs/video-production-runbook.md`
- **Installed skills and task-to-skill routing**: `docs/installed-skills.md`
- **Issue operations and roadmap**: `docs/agents/issue-tracker.md` and `docs/issue-roadmap.md`
- **Available tools and tool-admission process**: `docs/tools-catalog.md`
- **Model discovery, license and Apple Silicon admission**: `docs/research/model-sources-reference.md`

## Content and Video

- Default short-video platform is TikTok.
- Before Scene Data, pipeline or publishing work, load the project `short-video-pipeline` and `brand-system` skills.
- Remotion code changes use `remotion-markup` via `remotion-best-practices`; visual template changes also use `impeccable`.
- Run the preflight required by `docs/video-production-runbook.md` before starting the video pipeline. Only an explicit user exception may bypass it.
- Store new media according to `docs/media-asset-management.md`; do not use a generic root `assets/` dumping ground.

## Local Models (M2 Pro 32GB)

- **VLM wrapper**: `scripts/short-video/lib/qwen38_vlm_wrapper.py` — 统一封装 Qwen3.8-27B MLX + Ollama 双后端，自动切后端（video→MLX, tools→Ollama），图片自动 resize ≤512px，长视频自动分段（>8s 切分后合并）。用法：`from qwen38_vlm_wrapper import ask; ask("描述", video="path.mp4")`
- **VLM venv**: `~/.venvs/mlx-vlm/` (Python 3.12, mlx-vlm 0.7.2, mlx 0.32.2) — vlm_analyzer.py 的引擎由 `scripts/short-video/lib/vlm-model.json` 声明（默认 MiniCPM-o 4.5，frames 抽帧；Qwen3-VL-30B-A3B 通过 `--engine` 显式选择，视频原生进模型，见 `docs/video-production-runbook.md` §VLM Asset Analysis）；focus_detector.py 同 venv（cv2/PIL/numpy 齐备）
- **T2V — FastVideo (Wan1.3B)**: `scripts/short-video/lib/b-roll/mlx_wan_batch.py` — 480×832 竖屏 81f，MLX int8 量化，用于 B-roll 生成

## Web and Research

- Technical library documentation uses Context7 when available.
- Known URLs, logged-in pages, deep research, trend discovery and paid fallbacks follow the routing and cost controls in `docs/tools-catalog.md`.
- New APIs, scraping tools, model providers or services must pass the proposal and tool-admission checks before recommendation or integration.

## Session Start

1. Run `node scripts/short-video/pending-analysis.mjs list`; if any record has `status` not `"done"` and `publishedAt` more than 48 hours old, remind the user to export Analytics CSV. The command merges `content/<slug>/pending-analysis.json` with the legacy `output/pending-analysis.json`.
2. Before a new video setup (Stage 0), run `node scripts/short-video/asset-gaps.mjs --query "<本轮实体>"` and treat open gaps as prefetch priority — the asset library grows from them. See `docs/content-pipeline.md` → Stage 0 素材预获取.
3. Check for an unfinished content pipeline or a pending HITL checkpoint before starting conflicting pipeline work: read `scripts/short-video/output/pipeline-status.json` (thin index), then `scripts/short-video/content/<activeSlug>/pipeline-status.json`; if the index is absent, glob `scripts/short-video/content/*/pipeline-status.json`. Protocol: `docs/content-pipeline.md` → 管线进度追踪.
4. If the user supplied no task, offer the content entry points: “写文章（给素材）” or “做视频（给话题/跑 trends）”.

## Collaboration Preferences

- Prefer Chinese for collaboration text.
- Prefer evidence from logs, APIs, tests and runtime artifacts over speculation.
- 最终汇报等所有相关 PR 合并后再发；细则见 `docs/agents/implementation-workflow.md` §9 汇报门。
- If the user requests a plan first, stop after the plan until approval.
- Keep implementation scoped and avoid unrelated refactors.

## Agent Skills

### Harness 总览

组件地图（有哪些组件、各自解决什么问题、何时读、与 core 的移植关系）：`docs/agents/harness.md`。Session 开始或接手未完成工作时先读它。

### Issue tracker

Issues are tracked in **Linear** — team `inside-china-ai` (key `ICA`). The GitHub Issues backlog was migrated to Linear on 2026-12-27 (51 open issues → `ICA-1`…`ICA-51`) and this repo's GitHub Issues tab is disabled (public repo — issue text would be public). `docs/agents/issue-tracker.md` is the Linear workflow (states, labels, priority, write-once body, delivery record); GitHub-only mechanisms are marked legacy there. Look up the label set in `docs/agents/triage-labels.md`.

### Triage labels

See `docs/agents/triage-labels.md`.

### Domain docs

This repository uses one root `CONTEXT.md` and `docs/adr/`. See `docs/agents/domain.md`.
