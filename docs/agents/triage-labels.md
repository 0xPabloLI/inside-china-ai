# Triage Labels

The triage skill uses five canonical roles. Label strings match role names.

> **2026-12-27：issue 已迁到 Linear（team `inside-china-ai`，key `ICA`）。** 下面这些是 GitHub Issues 时代的标签契约——`closed-label-guard` / `delivery-record-guard` 等 legacy 测试仍按本文的 Priority Labels / State Labels / Signal Labels (machine-managed) 三节校验已停用的 `issue-tracker-signals.yml`，所以这几节保持原样、不要删改。**Linear 实际用法看文末「Linear 现状」**（标签为 `Bug` / `Feature` / `Improvement` 等，优先级改用 Linear 原生 priority 字段）。

## Category Labels

| Label         | Meaning                    |
| ------------- | -------------------------- |
| `bug`         | Something is broken        |
| `enhancement` | New feature or improvement |

## Priority Labels

Set during triage. Exactly one per triaged issue; guides pick-up order for
human and agent work.

| Label | Meaning                                                      |
| ----- | ------------------------------------------------------------ |
| `P0`  | Blocks publishing or the live site — drop everything         |
| `P1`  | Breaks a core pipeline path with a workaround; fix this week |
| `P2`  | Normal backlog work; fix in planned order                    |
| `P3`  | Nice-to-have; pick up when idle or batch with related work   |

## State Labels

| Label             | Meaning                                  |
| ----------------- | ---------------------------------------- |
| `needs-triage`    | Maintainer needs to evaluate             |
| `needs-info`      | Waiting on reporter for more information |
| `ready-for-agent` | Fully specified, ready for an AFK agent  |
| `ready-for-human` | Needs human implementation               |
| `wontfix`         | Will not be actioned                     |
| `dormant`         | Parked — 暂不做，等前置解锁（2026-09-20 补登记：此前是**既成事实标签**，本表长期未定义却在 ~25 张 open 票上使用；闭票时按 state 标签一并剥离） |

## Signal Labels (machine-managed)

| Label             | Meaning                                                                                                                                                                 |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `comments-unread` | Auto-set by CI whenever a comment lands on an **open** issue; cleared by whichever session incorporates the new state. Not a triage state — exempt from the rule below. |
| `delivery-record-missing` | Auto-set by CI on **close** when no user comment carries the `交付记录` / `Delivery record` marker (#315). Self-clearing: a later user comment with the marker — or an explicit waiver (`无需交付记录`) — removes it (event or daily recheck). The missing-record ledger: `gh issue list --label delivery-record-missing --state closed`. |
| `product-view-missing` | Auto-set by CI on **close** when the delivery record exists but has no `## 产品视角` section holding three substantive units (#810 follow-up, one judgement shared with the PR-body gate). Also set when a record is backfilled late without the section. Self-clearing on a later record that carries a compliant section, or on a `无需交付记录` waiver. The ledger: `gh issue list --label product-view-missing --state closed`. |

## Triage Flow

```
New issue → needs-triage (needs evaluation)
          → needs-info (waiting for clarification)
          → ready-for-agent (agent-pickable)
          → wontfix (won't fix)

needs-triage + clarified → ready-for-agent / ready-for-human
needs-info + reporter replies → needs-triage
```

## Conventions

- Every triaged issue carries exactly one category label and one state label. Once prioritized, it also carries exactly one priority label (`P0`–`P3`). **Signal labels** (machine-managed, above) are exempt — they carry mechanical state, not triage status.
- Clear `comments-unread` once you have read the ticket's comments and incorporated the new state (roadmap row / delivery record / your own work). Labels are removed by PUTting the remaining set, per the DELETE workaround in `issue-tracker.md`.
- `ready-for-agent` requires: (1) fully specified with acceptance criteria, (2) correct priority, (3) actionable by an agent without further human input.
- `wontfix` issues should be closed with an explanation comment.
- Closing an issue removes all state labels, priority labels (`P0`–`P3`), and signal labels (`comments-unread`), leaving only its category label (see `issue-tracker.md`). Priority labels apply strictly to open backlog issues to guide pick-up order.
- `delivery-record-missing` and `product-view-missing` are applied **after** close by CI (#315, #810 follow-up) and are the signal labels that persist on closed tickets — the delivery-record ledgers, not triage state; they survive the closing label sweep by design. Backfill the delivery record, or its product-view section, anytime.

## Linear 现状（2026-12-27 起）

迁移后的真实标签集合（workspace 级：`Bug` / `Feature` / `Improvement` / `needs-triage` / `op`；team `ICA` 级：`needs-info` / `ready-for-agent` / `ready-for-human` / `dormant` / `comments-unread` / `wayfinder:map` / `video-automation` / `phase-2` / `phase-3` / `phase-5`）：

- **类别**：`bug` → `Bug`；`enhancement` → `Improvement`（个别新功能票用 `Feature`）。
- **优先级**：不再用标签，改用 Linear 原生 priority 字段：`P0` → `Urgent`，`P1` → `High`，`P2` → `Medium`，`P3` → `Low`；未定 = 无 priority。
- **状态标签**：`needs-triage` / `needs-info` / `ready-for-agent` / `ready-for-human` / `dormant` 原样保留；`wontfix` 改为 Linear state `Canceled` + 理由评论。
- **工作流状态**（team `ICA`）：`Backlog` → `Todo` → `In Progress` → `In Review` → `Done`；另有 `Canceled`、`Duplicate`。
- **Signal labels**：`comments-unread` 随迁移带过来了（CI 自动打标已停用，需要时手动用）；`delivery-record-missing` / `product-view-missing` 未迁移，CI ledger 随 `issue-tracker-signals.yml` 停用（见 `issue-tracker.md` §Legacy）。
- **Triage flow**：`needs-triage` → `needs-info` / `ready-for-agent` / `ready-for-human`；不做 → `Canceled`。其余约定沿用上文（一条 issue 一个类别标签 + 一个状态标签；`ready-for-agent` 需完整规格 + 正确优先级 + 可无人工推进；关闭后清掉状态标签、保留类别标签）。
