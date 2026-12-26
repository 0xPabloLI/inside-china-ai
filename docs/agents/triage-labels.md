# Triage Labels

The triage skill uses five canonical roles. Label strings match role names.

> **2026-12-27：issue 已迁到 Linear（team `inside-china-ai`，key `ICA`）。** 标签按 Linear 侧命名（workspace 标签 `Bug` / `Feature` / `Improvement` / `needs-triage` / `op`；team `ICA` 标签 `needs-info` / `ready-for-agent` / `ready-for-human` / `dormant` / `comments-unread` / `wayfinder:map` / `video-automation` / `phase-2` / `phase-3` / `phase-5`）；GitHub 旧标签（`bug` / `enhancement` / `P0`–`P3` / `wontfix` 与三个 signal label）不再存在。优先级改用 Linear 原生 priority 字段。

## Category Labels

| Label         | Meaning                                                      |
| ------------- | ------------------------------------------------------------ |
| `Bug`         | Something is broken                                          |
| `Feature`     | New feature                                                  |
| `Improvement` | Improvement to an existing feature or behaviour（迁移前的 `enhancement` 多数落这里） |

## Priority

Linear 原生 priority 字段（不是标签）。每个已 triage 的 open issue 一个值，未定则留空（No priority）。迁移对应：`P0` → `Urgent`，`P1` → `High`，`P2` → `Medium`，`P3` → `Low`。

| Priority | Meaning                                                      |
| -------- | ------------------------------------------------------------ |
| `Urgent` | Blocks publishing or the live site — drop everything         |
| `High`   | Breaks a core pipeline path with a workaround; fix this week |
| `Medium` | Normal backlog work; fix in planned order                    |
| `Low`    | Nice-to-have; pick up when idle or batch with related work   |

## State Labels

| Label             | Meaning                                  |
| ----------------- | ---------------------------------------- |
| `needs-triage`    | Maintainer needs to evaluate             |
| `needs-info`      | Waiting on reporter for more information |
| `ready-for-agent` | Fully specified, ready for an AFK agent  |
| `ready-for-human` | Needs human implementation               |
| `dormant`         | Parked — 暂不做，等前置解锁                |

`wontfix` 不再有对应标签：用 Linear state `Canceled` + 理由评论。

## Workflow states (Linear team ICA)

`Backlog` → `Todo` → `In Progress` → `In Review` → `Done`；另有 `Canceled`（不做）、`Duplicate`（重复票）。State 管进度，上表标签管「谁来接」——两套都可同时存在。

## Signal Labels (legacy)

`comments-unread` 是迁移带来的 team 标签，可手动使用（读过评论并吸收了新状态后摘掉）；GitHub CI 的自动打标已停用。GitHub 时代的 `delivery-record-missing` / `product-view-missing` 未迁移到 Linear —— 它们的 CI ledger 随 `issue-tracker-signals.yml` 停用（见 `issue-tracker.md` §Legacy）。

## Triage Flow

```
New issue（默认 Backlog）→ needs-triage (needs evaluation)
          → needs-info (waiting for clarification)
          → ready-for-agent (agent-pickable)
          → ready-for-human (needs human)
          → Canceled (won't fix)

needs-triage + clarified → ready-for-agent / ready-for-human
needs-info + reporter replies → needs-triage
```

## Conventions

- Every triaged issue carries exactly one category label and one state label. Once prioritized, it also carries exactly one Linear priority (`Urgent` / `High` / `Medium` / `Low`；未定留空).
- Clear `comments-unread` once you have read the ticket's comments and incorporated the new state (roadmap row / delivery record / your own work).
- `ready-for-agent` requires: (1) fully specified with acceptance criteria, (2) correct priority, (3) actionable by an agent without further human input.
- Rejected / wontfix issues close as `Canceled` with an explanation comment.
- Closing an issue (`Done` / `Canceled`) removes all state labels, leaving only its category label. Priority applies strictly to open backlog issues to guide pick-up order.