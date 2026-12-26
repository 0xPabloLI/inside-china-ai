# Issue Tracker: Linear

**Backend**: **Linear** — team `inside-china-ai`（key `ICA`，team id `cb41a554-a932-4e2b-948f-3f8b8e0d84c3`）。2026-12-27 从 GitHub Issues 迁入：51 条 open issue → `ICA-1`…`ICA-51`（按 GitHub 号从大到小：gh#72 → ICA-1 … gh#4 → ICA-51）；GitHub 侧全部 closed 并留 `Migrated to Linear: ICA-N` 评论，仓库 Issues 开关已关（public 仓库，issue 文本不上 GitHub）。每条迁移 issue 的描述末尾保留 `*Migrated from GitHub: 0xPabloLI/inside-china-ai#N — <url>*`，用旧号 `#N` 搜 Linear 即可反查。Workspace 为 Free 套餐（250 条 issue 上限，当前 51 条）。

**Terminology**: this document uses _issue_ exclusively for a Linear issue (`ICA-N`). _Ticket_ is reserved for the implementation tickets that `to-tickets` splits from a Spec in the S2 flow — the single definition source is `docs/DOCS-INDEX.md` §Spec/Ticket/Review Lifecycle. The two are not synonyms.

## Workflow

- **Create issue**: Linear 界面，或 Linear MCP `CreateIssue`（team `ICA`，title、description、labels、priority）
- **List issues**: `ListIssues`（按 team / state / label / assignee 过滤），或 Linear 内置视图
- **Read issue**: 打开 issue 详情，或 `GetIssue` + `ListComments` —— 正文不是完整状态，评论才是
- **Update issue**: `UpdateIssue`（按字段更新；改 description 仍是整段覆盖，见 write-once 条）
- **Comment**: `PostComment`（追加评论）；改自己的评论用 `EditComment`
- **Close issue**: state 设为 `Done`（完成）或 `Canceled`（不做 / 驳回）；重复票用 `Duplicate`
- **PRs as request surface**: off (external PRs are not triaged as issues)

## Conventions

- **Workflow states**（team `ICA`）：`Backlog`（未排期）→ `Todo`（排期后可开工）→ `In Progress` → `In Review` → `Done`；`Canceled` = 不做，`Duplicate` = 重复。新 issue 默认 `Backlog`。
- **Labels**（完整说明与类别见 `triage-labels.md`）：`Bug` / `Feature` / `Improvement` 是类别标签；`needs-triage` / `needs-info` / `ready-for-agent` / `ready-for-human` / `dormant` 是状态标签；另有 `video-automation`、`phase-2` / `phase-3` / `phase-5`、`op`、`wayfinder:map`、`comments-unread`。每条已 triage 的 issue 恰好一个类别标签 + 一个状态标签。
- **Priority**：用 Linear 原生 priority 字段（`Urgent` / `High` / `Medium` / `Low`；未定 = 无 priority），分别对应迁移前的 `P0` / `P1` / `P2` / `P3`。只用于指导 open backlog 的 pick-up 顺序。
- One issue = one atomic task or bug (scanner batches are the exception — see Scanner & Audit Intake Contract: one deliverable batch, not one atomic task).
- Link related issues by identifier `ICA-N`（Linear 自动识别成链接）；迁移前的旧 `#N` 仍是 GitHub 号，不要混用。
- **Check the model-decision history before triaging or claiming a frontier issue**: an issue's premise can be stale — a model/approach named in the body may already have been demoted or superseded by a later user verdict recorded in `docs/research/` tables and inventory lines (2026-09-11 lesson: #221 proposed testing InfiniteTalk on NPU three days after the user confirmed 表情偏僵 → demoted to backup, then SoulX-FlashTalk won best talking body; issue triage and frontier pick both validated environment feasibility but nobody re-checked whether the model line was still wanted — the session worked through preparation before the user caught it). Before starting work on an issue that recommends a specific model/tool, grep `docs/research/` for that name's current verdict (✅ 最佳 / 备选 / ❌ 否决).
- **Issue body is write-once**: the body is authored at issue creation and never rewritten. Even though `UpdateIssue` is field-based, a description edit replaces the whole text — so state written elsewhere gets clobbered (2026-09-10 lesson: evidence handoff to an open issue went in as a comment for exactly this reason). Delivery records go in the closing comment (see Session cognitive offload); new evidence for an open issue owned by another session goes in a comment too — appending never overwrites.
- **Body states the problem, not the plan**: undecided implementation directions go in an Open Questions section ("decided at implementation time"), and missing prerequisite facts get their own line (e.g. "first probe X at pickup"). Triage only validates the problem and assigns priority; the approach is chosen when the issue is picked up, against evidence gathered then (grilling/spec first if needed). Write-once makes a pre-authored option menu expensive to walk back — it takes a corrective comment (2026-09-12 lesson: #269 opened with a three-option "供 triage 裁决" menu that needed a same-day clarifying comment).
- **Read the comments before claiming**: an issue's body alone is not its full state — cross-session evidence, delivery records and user decisions accumulate in comments. A comment unread is a decision re-litigated. Read the whole thread (`ListComments` / issue 详情页) before claiming; the body notice (below) says so in every new issue, and migrated bodies carry the same notice from the GitHub era. **Claim = 读完全部评论后，把自己设为 assignee 并把 state 改为 `In Progress`**；并发 session 跳过已有 assignee 的票。GitHub 时代的一步认领脚本 `scripts/claim-issue.sh` 与 CI 自动 `comments-unread` 已停用 —— 没有自动信号时，读评论靠人（见 §Legacy）。
- Close issues via state → `Done`（commit / PR 里引用 `ICA-N` 会建立关联；不再有 `fixes #N` 自动闭票）。关闭前在 issue 上留交付记录评论；关闭后清掉状态标签（`ready-for-agent` / `needs-triage` / `needs-info` / `ready-for-human` / `dormant`），保留类别标签。不做的票用 `Canceled` + 理由评论（`wontfix` 标签不存在）。
- **Pickup queries only look at open states** — `ListIssues` 过滤 `Backlog` / `Todo` / `In Progress` / `In Review`（Linear 默认隐藏 Done / Canceled）。Done / Canceled 的票永远不是 pick-up 候选。

### Body notice

Every issue body opens with this fixed block, written once at creation and never edited:

> **正文是创建时的规格（write-once，永不改写）。** 当前状态、跨 session 证据与交付记录都在评论里——读票必须读评论，只读正文会把已决策的问题重新问一遍。

Identical in every issue and never rewritten, so the notice itself cannot race. Issues created before this rule carry no notice — for those, the read-the-thread rule still applies.

## Scanner & Audit Intake Contract

扫描器产出（OCR、Semgrep、droid-review、一次性审计）分四态，各有唯一落点。混装是 #319 从 19 条发现长成 181 条长期账本的根因：issue 的生命周期被「扫描覆盖进度」而不是「缺陷是否修完」决定。#319 已闭（2026-10-13），无存量待拆；本契约从下一份报告起适用。

| 态 | 落点 | 生命周期 |
| --- | --- | --- |
| **Finding Report** — 原始候选 + 逐条裁决 | 入仓报告 `docs/reviews/<scanner>[-<scope>]-<kind>-<date>.md`（`kind` = `scan` / `audit` / `review`，与现有 `ocr-*-scan-*`、`*-audit-*` 同形），头部带四字段 `工具` / `范围` / `日期` / `裁决状态`（`未裁决` / `部分吸收` / `已吸收`），并在 `docs/DOCS-INDEX.md` 的 `reviews/` 表登记；一次性试验（不留存结论）可放 `.scratch/`（gitignored）或 PR 评论 | active 到裁决完成、对应 issue（如有）全闭；`裁决状态：已吸收` 即移入归档，按 `docs/DOCS-INDEX.md` §Spec/Ticket/Review Lifecycle 归档（含 `docs/archive/README.md`） |
| **Ruling** — 真/假阳性 + 证据 | 报告内联逐条写；对应 issue 的评论只留汇总 | 与报告同寿命 |
| **Batch Issue** — 可交付修复批 | Linear issue（team `ICA`），标签按 `triage-labels.md` | 开票即冻结：只含已确认真阳性、同一模块且同批可修完的条目，单个 issue ≤ 15 个可勾选原子项（批次上限） |
| **Coverage Gap** — 未扫、漏扫或扫不动的区域 | 未扫区域登记进 `docs/conventions/coverage-matrix.md`；扫描器自身的缺陷（漏扫脚本、正则误报、跑不完）另开扫描器 / 测试基础设施 issue | 覆盖缺口不拆 issue，也不写进批次 issue：它是事实，不是工作项，真去扫时更新矩阵并落报告；工具缺陷才是工作项 |

裁决由执行该次扫描的 session 逐条落。

**入口顺序**：全量扫描按 1、2、3、5；增量审查走 4，过滤（2）与冻结（3）照用。

1. 先落报告、逐条裁决，再决定开不开 issue；同一步把本次扫到的范围与仍未扫到的范围登记进 `docs/conventions/coverage-matrix.md`。假阳性留在报告或既有排除名单（`knip.json`、eslint allowlist 等），不进批次 issue 的分母。完成判据：报告里每条候选都有 true/false 裁决与证据，覆盖矩阵有了本次扫描的行。
2. 只为「已确认真阳性 + 可直接动手」的条目开批次 issue；聚合与上限见上表，其余真阳性留在报告里待下一批。完成判据：issue checklist 的每一项都能直接动手改代码。
3. 后续扫描的新增项进新报告，需要实施时另开批次 issue。完成判据：issue body 的条目集合与开票时一致（冻结规则见上表）。
4. 增量路径（OCR A/B 模式、per-PR 审查）通常只有几条：裁决与证据放 PR review，真阳性直接开 issue，不强制单独报告；同一批超过批次上限时升级为报告。完成判据：PR review 里每条 finding 都有裁决，真阳性的 issue 已开。
5. 报告内所有候选裁决完、对应 issue 全闭后，把头部 `裁决状态` 改成 `已吸收` 并归档；未裁决的报告留在 `docs/reviews/`，避免「归档 = 已处理」的误读。完成判据：报告已按生命周期归档，`docs/DOCS-INDEX.md`、`docs/archive/README.md` 与覆盖矩阵的文件路径已同步。

**门禁**：`npm run lint:docs` 判**新增或改动**的 `docs/reviews/` 报告，三条 FAIL：

- `review-report-name` — 文件名须合 `<scanner>[-<scope>]-<kind>-<YYYY-MM-DD>.md`：日期是真实日历日，kind（`scan` / `audit` / `review`）之前须有扫描器名；kind 与日期之间可再有描述词（存量 `ponytail-adoption-review-brief-2026-09-04.md` 合法）。
- `review-report-header` — 头部（前 40 行，与 `docs/research/` 下游票字段同宽）须有四字段，空值不算填写，只有标签没有值的表头行也不算。除上表的 `工具` / `范围` / `日期` / `裁决状态`，也接受 `Tool` / `Scope` / `Date` / `Ruling`（英文大小写不敏感，但须成词——`**ReviewDate**` 不算日期）。
- `review-report-unarchived` — `裁决状态` 取值为 `已吸收`（或 `absorbed`，可带括号备注）却仍在 `docs/reviews/`。判定按取值而非子串：`未裁决（已吸收 0 条）` 不是已吸收；**头部**内出现多个状态时，任一处写 `已吸收` 即按已吸收处理。正文里的状态字样不参与判定——契约读的是头部字段，正文是证据。

`部分吸收` 不触发归档：它意味着仍有未吸收的发现，报告要留在可检索位置，归档会读成「已处理」——正是本契约第 5 步要避免的误读。

存量报告不回溯，与 `docs/research/` 的下游票字段同一套棘轮；门禁只判形态，判不了裁决真假，真假仍由执行扫描的 session 落并留证据。

## Wayfinding operations

Wayfinder is only for S3 work defined in `docs/agents/implementation-workflow.md`. Its map and decision issues live in Linear (team `ICA`) — the wayfinder skill calls them "decision tickets"; they are child issues on this tracker, not implementation tickets. Creating, editing, assigning, labelling or closing them requires user authorization for those remote writes. Without authorization, prepare a local draft or stop at the gate; do not claim that a tracker map exists.

### Map and decision issues

- Create one map issue labelled `wayfinder:map`. Its body holds Destination, Notes, Decisions so far, Not yet specified and Out of scope. It is an index, not a duplicate store of issue detail.
- Create one child issue per answerable decision, sized for one context. Add exactly one type label: `wayfinder:research`, `wayfinder:prototype`, `wayfinder:grilling` or `wayfinder:task`（迁移只带了 `wayfinder:map`；这四个类型标签需要时在 Linear team `ICA` 建一次）。
- Keep the normal category/state labels from `triage-labels.md`. `research` or well-specified `task` issues may be `ready-for-agent`; HITL `grilling` and `prototype` issues are not AFK work.
- Fog stays in the map's Not yet specified section until it can be phrased as a decision question. Do not create vague placeholder issues.
- Claim an issue before work: 读完全部评论，设为 assignee，state → `In Progress`。Concurrent sessions skip assigned issues.

Linear has native sub-issues and blocking relations (`parent` / `blockedBy`) — prefer them. If a supported surface cannot set them, use this body fallback:

```markdown
Parent map: ICA-<n>
Blocked by: ICA-<n>, ICA-<n>
```

Use `Blocked by: None` for an edge-free issue. In fallback mode, find children by their Parent map link and calculate the **frontier** as open, unassigned children whose listed blockers are all in a closed state (`Done` / `Canceled`).

### Resolving the map

1. Choose one frontier issue and claim it.
2. Record the decision, evidence and implications in that issue; the decision has one detailed home.
3. Close the issue, then add only a one-line linked gist under the map's Decisions so far.
4. Promote newly answerable fog into decision issues and recalculate the frontier.
5. When fog is empty and no unresolved decision issue remains, synthesize the resulting route into the S2 Spec/Tickets flow. Do not hand decision issues directly to implementation.

## Querying current state

Run `ListIssues` filtered by team `ICA` and the state you want (or open the Linear views). Do not cache issue lists in this file — they go stale. The tracker is the source of truth.

## Session cognitive offload

The tracker is the session's external memory: a fresh session must be able to reconstruct everything from durable sources alone — never from a conversation. Before ending a session, every state the work produced has one offload home, and none of it may remain conversation-only:

| Produced state                                                                                                                                                                                                                | Home                                                                                     | Done when                                                                                                                                   |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Per-issue delivery record (product impact — the user-visible problem it solved, what the user now sees, and which behaviour or boundary did not change; then a `## 交付摘要` section; structure and budget: 「交付记录的结构与预算」) | Closing comment on the Linear issue (`PostComment`), **opening with the marker `交付记录` / `Delivery record` and carrying a `## 产品视角` section** | A reader who never saw the session can see what changed for users (or why nothing did), and resume or audit the work from the comment plus the homes it points to |
| Roadmap state (tier, wave, blockers, labels)                                                                                                                                                                                  | `docs/issue-roadmap.md` tier/wave rows（**legacy**：仍是 GitHub 号口径，见 §Legacy）        | `docs/issue-roadmap.md` 的表格与 Linear 当前 open 票一致（旧 `#N` 按每条 issue 的迁移行换算成 `ICA-N`）                                        |
| Session narrative (what ran, in order)                                                                                                                                                                                        | the ticket's closing comment + the pilot-log entry; the inventory line atop `docs/issue-roadmap.md` carries round + ticket + PR/squash sha + product-gate verdict + frontier | The next session's "Last inventory" is the newest line and names the frontier                                                               |
| Commit provenance                                                                                                                                                                                                             | `Session-Id` trailer + pilot-log registration                                            | `git log --all --format=...trailers` resolves every session commit                                                                          |
| User decisions and constraints that outlive the task                                                                                                                                                                          | `docs/issue-roadmap.md` inventory, or agent memory for cross-task preferences            | The next session does not re-ask a decided question                                                                                         |
| Research conclusion and its downstream consumer (the doc, the ticket that will act on it, and any roadmap change it forces)                                                                                                   | Research doc header `> **下游票**：` + a comment on **each** declared issue + the roadmap row when tier/blockers change | The doc names every consumer by number, each named issue carries the conclusion comment, and the roadmap row matches the conclusion — `npm run lint:docs` rule 3b reads the field |

Completion criterion: close the terminal and imagine a colleague opens a fresh one — if they would need to ask you anything the tracker already could have answered, the offload is incomplete.

### 交付记录的结构与预算

产品视角三句按读的人写，不设字数上限——它是全篇唯一被完整读完的部分。三句之后接 `## 交付摘要`，固定四行、每行一句、合计 ≤600 字符：

- 改动：<一句话，细节归 diff 与 PR body>
- 证据：<测试数字 + 一条真机/真实数据结果，细目归测试与 CI>
- 机制：<一句，细节归 runbook 或代码注释>
- 遗留：<一句，没有就写「无」；真正 N/A 的条件分支写在这里>

超出这四行的内容各有归宿：变更清单归 diff 与 PR body、验收细目归测试与 CI、机制细节归 L1 文档、逐步实现理由归 commit message、review 往返留在 PR 讨论串（那里就是它的发生地，线程持久，抄一份只是多一个会漂移的副本）。四行成节不是排版偏好：`scripts/product-view-section.mjs` 的 `extractSection` 按标题切到下一个**同级或更高级**标题为止，更深的 `###` 会被并进本节——所以证据与明细放在记录自己的 `##` 标题下；并进 `## 产品视角` 会让整段记录被渲染进最终汇报，产品视角反而被淹没。

The final report quotes the record's product-view section instead of restating it (same 三句 + `## 产品视角` shape; the reader is the user, not the diff).

**GitHub 时代的机器兜底已随迁移停用**：`issue-tracker-signals.yml` 在 issue 关闭时校验 `交付记录` 标记与 `## 产品视角` 并按需打 `delivery-record-missing` / `product-view-missing` ledger，`scripts/product-view-section.mjs <N>` 读 GitHub 评论——这些都不再运行（见 §Legacy）。交付记录仍按上面结构写；缺记录、缺产品视角不再有 CI 提醒，靠写的人与读的人。

## Legacy: GitHub Issues 时代（2026-12-27 前）

以下只认 GitHub Issues，随迁移停用；保留在仓里，不再执行：

- `scripts/claim-issue.sh` — GitHub 一步认领脚本（打印 body + comments、assign、清 `comments-unread`）。Linear 认领 = 读评论 + 设 assignee + state `In Progress`。
- `.github/workflows/issue-tracker-signals.yml`（workflow 已 disabled）— `comments-unread` / `delivery-record-missing` / `product-view-missing` 的自动打标与 ledger。
- `scripts/issue-tracker-ledger.mjs`、`scripts/roadmap-ledger.mjs`、`scripts/product-view-section.mjs` — 均走 `gh` / GitHub issue 号。
- `docs/issue-roadmap.md` — `#N` 仍是 GitHub 号，`gh issue list --state open` 口径失效。
- 其他历史细节（GraphQL timeout workaround、`gh issue list --label ...` 清扫、`#N` 时代的审计记录）见 git 历史与 `docs/archive/`。

## Roadmap & execution order

→ **[`docs/issue-roadmap.md`](../issue-roadmap.md)** — 仍按 GitHub 号码（`#N`）记录 open issues 的 Wave / Tier 与依赖；Linear 迁移后尚未重排，`#N` ↔ `ICA-N` 用每条 Linear issue 描述末尾的 `Migrated from GitHub: ...#N` 行对照。在重排之前，Linear 才是 issue 的实时状态源。