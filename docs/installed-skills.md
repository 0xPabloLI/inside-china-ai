# Installed Skills Overview

> Maintenance doc: what skills are installed, what was evaluated but not
> installed, where they come from, and how they're tracked. Update when
> adding/removing/evaluating skills.

## Sources

| Source                                           | Install method                                                   | Git tracked?             | Count |
| ------------------------------------------------ | ---------------------------------------------------------------- | ------------------------ | ----- |
| **Repo skills** (`skills/`)                      | Self-written, symlinked to `.cursor/skills/` + `.agents/skills/` | ✅ Yes (repo)            | 7     |
| **Matt Pocock skills**                           | `npx skills add mattpocock/skills`                               | ❌ No (local `.agents/`) | 22    |
| **last30days** (3rd party)                       | Symlink to `~/last30days-skill/`                                 | ❌ No                    | 1     |
| **Other 3rd party** (Vercel/Anthropic/community) | Various (`npx skills add` from other repos)                      | ❌ No                    | ~134  |
| **Total**                                        |                                                                  |                          | ~161  |

## Repo Skills (Git Tracked)

These live in `skills/` at the repo root. Symlinks in `.cursor/skills/` and
`.agents/skills/` point back to the repo source.

| Skill                  | Purpose                                                                                                   | Used by                                                                                                                                              |
| ---------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `web-deep-research`    | 8-phase deep research pipeline + web-access fetching + code verification                                  | `docs/tools-catalog.md` research routing                                                                                                             |
| `web-access`           | Chrome CDP proxy for web content retrieval (search, page loading, anti-bot)                               | web-deep-research Phase 3 dependency                                                                                                                 |
| `brand-system`         | Brand consistency enforcement for generated visual content                                                | `short-video-pipeline` skill                                                                                                                         |
| `short-video-pipeline` | Video production pipeline orchestration                                                                   | AGENTS.md "Content and Video"                                                                                                                        |
| `search-pool`          | Search Pool CLI + curl SearXNG usage (#265); search ladder single-sourced in web-access tool table (#284) | Agent search tools; `docs/tools-catalog.md`                                                                                                          |
| `open-code-review`     | OCR CLI 代码审查：B 模式（Delegation）日常 PR + A 模式（本地 Ollama）核心 PR                              | 代码审查请求；实施审查循环里改动落在安全边界（认证 / 管理员 gating / RLS / 发布路径 / shell 或命令构造）时（#406：Agent 主动步骤，不在 push 路径上） |
| `deai-writing`         | 英文写作期去 AI 味：六类模式、改写示例、返工循环；与 `scripts/lib/deai-rules.mjs` 的 gate 配套            | 写文章 / TTS 脚本 / caption 前；MRL-1 或 `deai-check` 报 B8/B9/W7/W8 时（#1721）                                                                     |

## Matt Pocock Skills

Installed via `npx skills add mattpocock/skills`. Tracked in
`.cursor/skills/skills-lock.json`. Source: `github.com/mattpocock/skills`.

The project workflow was audited against upstream **v1.2.3** at commit
`6654f6b60cd9d5be8b54c6fafe44346dabeb3b76` (verified 2026-09-01).
`skills-lock.json` tracks per-skill hashes rather than the upstream release
number, so repeat the audit after `npx skills update`.

> **2026-11-27 install-state note**: `.agents/skills/` now carries all 22
> workflow skills; every `SKILL.md` is byte-identical to the audited copy in
> `~/.agents/skills`. `skills list` may still print
> `modified (differs from the lock)` for `code-review` because the lock hash
> predates the audited upstream commit — the installed copy is the audited one.
> Refresh the lock only after a successful `npx skills update` and re-audit.

### User-invoked (`disable-model-invocation: true`)

These skills are intentionally excluded from implicit model invocation. A human
normally starts them by name. In this repository, an authorized implementation
may instead execute the relevant `SKILL.md` **by reference** under
`docs/agents/implementation-workflow.md`; this preserves the skill's method
without falsely claiming a Skill-tool invocation.

| Skill                           | Purpose                                                     |
| ------------------------------- | ----------------------------------------------------------- |
| `ask-matt`                      | Router over Matt's flows                                    |
| `grill-with-docs`               | Grilling with ADR/glossary updates in a repository          |
| `to-spec`                       | Synthesize settled conversation into a spec                 |
| `to-tickets`                    | Split a spec into tracer-bullet tickets with blocking edges |
| `implement`                     | Build an agreed scope or ticket using TDD where possible    |
| `wayfinder`                     | Multi-session planning through map and decision tickets     |
| `handoff`                       | Carry durable context across a phase or session boundary    |
| `grill-me`                      | Grilling without repository docs                            |
| `triage`                        | Issue triage state machine                                  |
| `improve-codebase-architecture` | Deepening-opportunity survey                                |
| `setup-matt-pocock-skills`      | Configure tracker, labels and domain docs                   |

### Model-invoked (no `disable-model-invocation`)

Agent may invoke these through the Skill tool when their description matches.

| Skill                        | Purpose                                             |
| ---------------------------- | --------------------------------------------------- |
| `grilling`                   | Reusable round-based interview primitive            |
| `domain-modeling`            | Build or sharpen the domain model                   |
| `prototype`                  | Runnable answer for a design or state question      |
| `tdd`                        | Red-green-refactor loop                             |
| `code-review`                | Fixed-baseline Standards + Spec review              |
| `diagnosing-bugs`            | Tight diagnosis loop for hard failures              |
| `research`                   | Bounded background research                         |
| `codebase-design`            | Deep-module design vocabulary                       |
| `writing-for-agents`         | Agent-document hierarchy and progressive disclosure |
| `resolving-merge-conflicts`  | Hunk-by-hunk conflict resolution                    |
| `git-guardrails-claude-code` | Dangerous Git command guardrails                    |

### Project execution adaptation

The canonical S0-S3 routes and stage transitions live only in
`docs/agents/implementation-workflow.md`. This inventory retains two routing
distinctions needed to choose a skill:

- Grill sharpens bounded decisions. Wayfinder is reserved for planning that
  itself spans sessions and still contains real fog; it is not a general Grill
  replacement.
- Multi-session implementation earns Spec/Tickets; single-session work does
  not create them solely for ceremony.

In the core flow, `grill-with-docs` calls model-invoked `grilling` and
`domain-modeling`; `implement` uses model-invoked `tdd` where behavior is
testable; `code-review` reviews the recorded committed baseline.

Do not edit update-managed copies under `.agents/skills/`. Put durable
repository overrides in `docs/agents/implementation-workflow.md`.

### Removed (2026-09-03)

- **145 project-level duplicate skills deleted** — `.agents/skills/` and
  `.cursor/skills/` each held full copies of skills already installed
  identically at user level (`~/.agents/skills/`). Deleted the project-level
  copies after byte-identical diff verification; skills remain available
  globally. Kept in project: the 4 repo-skill symlinks (`web-deep-research`,
  `web-access`, `brand-system`, `short-video-pipeline`), the `last30days`
  symlink, the 10 project-only TanStack Start skills (`react-start`,
  `router-core`, `router-plugin`, `start-core`, `start-server-core`,
  `virtual-file-routes`, `devtools-bidirectional`, `devtools-event-client`,
  `devtools-instrumentation`, `devtools-vite-plugin`), and `animation-porting`
  (user-level copy differs). `skills-lock.json` retained. Project skill counts:
  162 → 17 per directory.

### Removed (2026-09-02)

- **`.claude/skills/` mirror deleted** — was 173 symlinks to `.agents/skills/*`,
  duplicated `.agents/skills/` via `.cursor/skills` → `.agents/skills` symlink.
  Claude Code harness reads `.agents/skills/` directly; the mirror was redundant.
- **12 Matt experimental skills uninstalled** — `teach`, `writing-beats`,
  `writing-fragments`, `writing-shape`, `loop-me`, `wait-what`,
  `to-questionnaire`, `setup-ts-deep-modules`, `setup-pre-commit`,
  `migrate-to-shoehorn`, `wizard`, `scaffold-exercises`. Upstream marks them
  Experimental; no project reference. Removed from `.agents/skills/` and
  `skills-lock.json` (34 → 22).
- **14 system/enterprise skills uninstalled from cache** — HarmonyOS
  (`hmos-dev-pipeline`), SDD (`creating-sdd-directory`, `managing-spec/design/tasks-document`),
  bug-fix workflow (`issue-analysis`, `issue-reproduction`, `static/dynamic-root-cause-localization`,
  `patch-generation`, `codebase-structure`, `fix-build-command`), `prd`, `doc-expert`.
  Removed from `~/.codeartsdoer/cache/` + `SystemSkillStatus.txt`. Not relevant
  (React/TanStack stack, no ArkTS; Matt `diagnosing-bugs`/`to-spec` overlap).
- **Droid-side symlinks removed (2026-09-02)** — the 12 Matt experimental skills
  above were also unlinked from `~/.factory/skills/` (117 → 105). Sources in
  `~/.agents/skills/` and the `~/.claude`/`~/.cursor` symlinks were left untouched
  (Droid-only scope, user decision).

## Third-Party Skills (Non-Matt-Pocock)

### Research / Search

| Skill                     | Author / Source                                       | Purpose                                                                                      | Install            |
| ------------------------- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------ |
| `last30days`              | External (`~/last30days-skill/`)                      | 30-day trend discovery across Reddit/X/YouTube/TikTok/HN/Polymarket/GitHub                   | Symlink            |
| `source-health-four-axis` | Locally authored (`~/.agents/skills/`, agent_created) | 源健康判据手册：四条轴（URL 可达 / 真浏览器 / **抽取层** / 凭据）+ 假判决分诊 + URL 对齐审计 | Symlink (3 mounts) |

`source-health-four-axis` 是 `.agents/skills/` 里的本地自建 skill（非上游安装），**不在
`skills-lock.json` 里**——上游安装器管不到它，所以只有这里登记，否则它只活在人的记忆里。
原名 `source-health-three-axis`；2026-09-23 补第四轴（凭据）后改名，因为内容早已是四轴、
名字才是错的那个。

### Other 3rd Party (~134 skills)

Installed from various sources via `npx skills add`. Not individually tracked
in skills-lock.json. Includes: Vercel/Next.js skills, Cloudflare skills,
Anthropic frontend-design, community skills (impeccable, p7/p9/p10, etc.).

**To audit**: run `ls .cursor/skills/ | wc -l` and compare against this doc.

### Evaluated, Not Installed (Publishing / 2026-12-03)

These are cataloged for mechanism reuse, not installed. Full profile and repo
metadata live in `docs/tools-catalog.md` →「候选 Skills（项目耦合）」；the
decision record is in the Xiaohongshu repo at
`~/Documents/小红书/05-数据与复盘/发布拟人化与自动化评估-20261203.md`.

| Skill                                          | Source | Purpose                                                             | Decision                                           |
| ---------------------------------------------- | ------ | ------------------------------------------------------------------- | -------------------------------------------------- |
| `DeliciousBuding/xiaohongshu-skill`            | GitHub | XHS search/read/publish; default `ready`, explicit `--auto-publish` | Not installed; borrow the publish-state machine    |
| `leeguooooo/xhs-skill`                         | GitHub | XHS workflow with pre-publish payload gates                         | Not installed; borrow gate + post-publish readback |
| `ajaxhe/xiaolvs-skills`                        | GitHub | XHS + WeChat image-post pipeline with two confirmations             | Not installed; borrow double confirmation          |
| `JimLiu/baoyu-skills` (`baoyu-post-to-wechat`) | GitHub | WeChat API/browser publishing, `newspic` field contract             | Not installed; borrow official API fields          |
| `16Miku/wechat-auto-publishing`                | GitHub | WeChat draft + Feishu notify + manual publish                       | Not installed; borrow draft-first default          |

## MCP Servers (Alternative to Skills)

These platforms have MCP servers configured — platform-specific deploy skills
were removed (redundant with MCP):

| MCP                  | Purpose                                                                                |
| -------------------- | -------------------------------------------------------------------------------------- |
| `cloudflare`         | Workers, Pages, D1, R2, KV, etc.                                                       |
| `railway-mcp-server` | Railway deploy/service management                                                      |
| `vercel`             | Vercel deploy/preview                                                                  |
| `github`             | Issues, PRs, code search                                                               |
| `linear`             | Available integration for other contexts; this repository tracks work in GitHub Issues |
| `brave-search`       | Web search                                                                             |
| `context7`           | Library docs lookup                                                                    |
| `jina`               | Web page reading                                                                       |
| `tavily`             | Web search (limited, fallback only)                                                    |
| `mcp-search-bridge`  | X (Twitter) search                                                                     |
| `colab`              | Google Colab execution                                                                 |
| `publora`            | Social media publishing                                                                |
| `lovable`            | Lovable project sync                                                                   |

## Update Protocol

When adding a new skill:

1. Install it (symlink to `.cursor/skills/` + `.agents/skills/`)
2. Add an entry to the appropriate table above
3. If it's a repo skill, ensure it's in `skills/` and git tracked
4. If it's from Matt Pocock, `skills-lock.json` auto-updates via `npx skills`

When evaluating a skill but not installing it:

1. Add it to `Evaluated, Not Installed` above.
2. Add the full profile to `docs/tools-catalog.md` →「候选 Skills（项目耦合）」.
3. Record the decision and date; do not add it to `skills-lock.json`.

When removing a skill:

1. Delete from `.cursor/skills/`, `.agents/skills/`, and all `~/.*/skills/` symlinks
2. Remove from the table above
3. If Matt Pocock: update `skills-lock.json`
4. Check if any other skill or AGENTS.md references it

## Install Commands Reference

```bash
# Install Matt Pocock skills (choose which ones interactively)
npx skills@latest add mattpocock/skills

# Update Matt Pocock skills to latest
npx skills update

# Repo skills are already in the repo (skills/), just ensure symlinks exist:
for dir in .cursor/skills .agents/skills; do
  for s in web-deep-research web-access brand-system short-video-pipeline search-pool open-code-review deai-writing; do
    [ ! -e "${dir}/${s}" ] && ln -s "$(pwd)/skills/${s}" "${dir}/${s}"
  done
done
```
