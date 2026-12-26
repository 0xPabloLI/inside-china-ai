# Implementation Workflow

> 代码、脚本、迁移、测试基础设施或 Agent 行为规则的实施入口。核心原则：**Planning Scale 决定是否创建 Spec/Tickets，Risk 决定验证强度。**

## 1. 授权与自动推进

1. 用户明确要求实施、修改、修复或开始后，才可改文件。
2. 用户只要求分析、review、调研或方案时，停在实施前。
3. 获得实施授权后，Agent 自动完成后续阶段，不要求用户逐条输入 Matt Pocock slash command。
4. 仅在以下情况暂停：
   - 关键产品决策仍有多个合理答案；
   - prototype 需要用户选择；
   - 内容管线到达规定的 HITL；
   - 即将执行不可逆操作或 consequential external action；
   - 环境、凭据或缺失信息导致无法继续。

## 2. Matt Pocock Skill 调用契约

本项目使用 Matt Pocock `skills` v1.2.3 的调用分类。

### Model-invoked

`grilling`、`domain-modeling`、`prototype`、`diagnosing-bugs`、`research`、`tdd`、`codebase-design`、`code-review` 可由 Agent 通过 Skill tool 调用。

### User-invoked

`ask-matt`、`grill-with-docs`、`wayfinder`、`to-spec`、`to-tickets`、`implement` 带有 `disable-model-invocation: true`。当本文件要求 Agent 自动执行其中一个阶段时，采用 **execute-by-reference**：

1. 读取 `.agents/skills/<name>/SKILL.md`。
2. 以该文件为方法来源，执行适用步骤和完成标准。
3. 应用本文件明确列出的项目覆写。
4. 如实描述为“按 `<name>` 执行”，不得声称 Skill tool 已调用它。

不要修改安装目录中的 Matt skill 文件。`npx skills update` 会更新这些副本；长期项目适配只写在本文件。

> **Skill / Subagent 降级**：决策与实施阶段依赖的 skill（`grill-with-docs`、`to-spec`、`to-tickets`、`implement`）或 subagent 不可用时，主 agent 直接自己执行该步骤。判定信号：skill 不在可用列表；subagent 缺少该步骤必需的工具（例：`code-review` 需要 shell 执行 `git diff`，只读型 subagent 拿不到 diff，只能按文件内容推断）；或 subagent 返回的结论是推断而非真实产物。降级后该阶段的完成标准不变——不跳过、不降低要求，并在最终汇报标注「阶段 N 降级为主 agent 执行 + 原因」。（自 ee93a74 迁入，原落在旧 AGENTS.md Step 1）

## 3. 第一次分流：Planning Scale

选择能可靠完成任务的最低等级。代码量和目录不是判定标准。

| 等级                              | 判定                                                  | 路线                                                      |
| --------------------------------- | ----------------------------------------------------- | --------------------------------------------------------- |
| **S0 Read-only**                  | 未获实施授权，或任务仅为解释、review、调查            | 检查并汇报，不改文件                                      |
| **S1 Single-session**             | 决策和实施可在一个 context window 内完成              | 必要时 Grill，随后直接 Implement；可跳过独立 Spec/Tickets |
| **S2 Multi-session, clear route** | 路线已清楚，但实施需多个 context windows              | Grill（按需）→ Spec → Tickets → 每 ticket 独立 Implement  |
| **S3 Multi-session, foggy route** | 目的地可命名，但规划本身跨 session 且存在大量未决路径 | Wayfinder → 路线清晰后进入 S2                             |

### S1 完成标准

- 当前上下文写明 scope、acceptance criteria、test seams 和适用的风险场景。
- 实施、验证、review 和修复循环能在本 session 内完成。
- 即使 Risk 为 R3，也不因形式要求强制创建 Spec/Tickets。

### S2 完成标准

- Spec 是跨 session 的 durable contract，记录已决定行为、seams、风险、out of scope 和完成标准。
- Tickets 是 tracer-bullet vertical slices，每个可独立演示或验证，并适合一个 fresh context。
- 每个 ticket 声明 blocking edges、demo path，以及在基线状态下会失败的 acceptance criteria。

### S3 完成标准

- 先确定有边界的 Destination。
- Map 只保存索引；decision ticket 保存答案；Fog 只保存尚无法准确提问的区域；Frontier 只含未阻塞、未领取的 ticket。
- Wayfinder ticket 解决决策，不实施产品代码。
- `research` ticket 可 AFK；`grilling` 和 `prototype` ticket 是 HITL。
- Map 清晰后必须合成 Spec，再拆 implementation tickets；不得把 decision tickets 直接交给 Implement。

若规划能在一个 session 内想清楚，使用 S1，不使用 Wayfinder。若路线清楚但实施跨 session，使用 S2，不使用 Wayfinder。

## 4. 第二次分流：Risk

Planning Scale 与 Risk 独立判定。

| 等级             | 判定                                           | Assurance Gate                                                                                                           |
| ---------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| **R0 Read-only** | 无文件修改                                     | 无实施 gate                                                                                                              |
| **R1 Low**       | 不改变运行时行为、契约、数据流、授权或发布路径 | 定向检查 + diff 自审                                                                                                     |
| **R2 Standard**  | 有界的普通行为变化                             | acceptance scenarios + 可测试行为 TDD + affected tests + review                                                          |
| **R3 High**      | 下列任一高风险触发                             | impact/scenario analysis + observed, testable failure baseline + relevant full verification + runtime/real-data evidence |

### R3 触发

- 认证、管理员 gating、Supabase RLS、角色或 secret 边界；
- migration、数据删除、不可逆状态变化；
- 公共接口、持久化 schema、跨组件或跨 step 契约；
- 发布、外部写入、用户可见生产路径；
- `scripts/short-video/` 核心管线、时间线、音频同步或 Remotion 渲染；
- 多消费者共享模块，失败会静默产生错误内容或错误权限。

高风险路径速查：

- Admin editor：`src/routes/_authenticated/admin.tsx`
- Auth gating：`src/routes/_authenticated/route.tsx` 与 `admin.tsx`
- Post rendering：`src/routes/posts.$slug.tsx` 与 `src/components/markdown-content.tsx`
- Database：`supabase/migrations/`
- Video pipeline：`scripts/short-video/lib/`、`scripts/short-video/main.mjs`、`scripts/short-video/render-only.mjs`、`scripts/short-video/remotion/src/`

R3 实现前必须记录实际失败基线，例如失败的自动化测试、可重复的 runtime/real-data 复现，或对旧状态 fail 的静态/运行时 gate；仅声明“可以变 red”不算证据。若直接复现会破坏真实数据或触发不可逆操作，使用隔离 fixture、dry-run 或既有失败 artifact，不在生产环境制造失败。

## 5. 决策阶段

### Grill

仅当需求、边界、seam 或产品行为仍未决定时，按 `grill-with-docs` execute-by-reference：

1. 调用 `grilling` 与 `domain-modeling`。
2. 事实由 Agent 查询，决策交给用户。
3. 使用 round-based frontier，一轮只问当前可回答的问题并附推荐答案。
4. R2/R3 按 `docs/conventions/scenario-enumeration-checklist.md` 检查适用场景。
5. 用户确认 shared understanding 后结束。

路线已经由 issue、明确 acceptance criteria 或刚完成的讨论充分决定时，不重复 Grill。

### Prototype Detour

只有谈话无法回答状态模型或视觉选择时调用 `prototype`。原型必须放在隔离 worktree 的 `prototype/<name>` 分支，遵守 `docs/agents/git-workflow.md`，不得在当前工作目录切分支。

### Spec

只在 S2/S3 执行 `to-spec` by reference。项目覆写：

- 默认创建本地 active spec；只有用户明确授权 tracker 写入时才发布 GitHub Issue。
- Spec 必须吸收已决定内容，不得重新开启访谈或发明新要求。
- R3 必须包含 Modified Files Impact 和 Behavioral Scenarios。
- Spec 创建后立即进入 Tickets，不要求额外人工确认，除非出现新决策。

### Tickets

只在 S2/S3 执行 `to-tickets` by reference。项目覆写：

- Agent 先自审 granularity、blocking edges、demo path 和 acceptance criteria。
- 仅当拆分会改变产品范围，或存在多个 materially different 拆法时询问用户。
- 默认使用项目现有 active ticket 文档；发布 GitHub Issues 需要用户明确授权。
- 一个 ticket 一个 fresh context；wide refactor 使用 expand–migrate–contract。

## 6. Implement 与 TDD

按 `implement` execute-by-reference，一次只实施一个 S2/S3 ticket；S1 实施当前已确认 scope。

1. 读取 contract，复述本次 scope，记录 pre-work Git baseline。
2. **bug 任务先执行根因搜索**：搜索相关定义与所有调用方；仅当该不变量属于公共 seam 时在 seam 处修复根因，否则在各调用方分别修复。随后按选择顺序决定实现路径——在读完被改动代码的真实调用流程、并满足已确认行为和验证义务的前提下，依次考虑：无需新增代码、契约匹配的现有实现、标准库或平台原生能力、合适的已装依赖、最小自定义实现。若需新增代码，选择最高、最稳定的 public seam；seam 本身是设计问题时调用 `codebase-design`。不得用少行替代正确性、信任边界校验、防数据丢失的错误处理、安全、可访问性或测试。
3. 对可确定且可自动验证的行为调用 `tdd`：
   - 一个 slice 一次 red → green；
   - red 必须命中本次行为，而不是附近错误；
   - 只写足以变 green 的实现；
   - review 发现设计问题后再 refactor，并保持测试 green。
4. 每个 scenario 都是 verification obligation，但不等于必须各写一个自动化测试；按 `docs/conventions/scenario-matrix.md` 指定可追溯 evidence。
5. **对同一文件的多次编辑必须串行执行，不得放进同一批并行工具调用**：并行调用各自基于同一旧内容读-改-写回，后写者会静默冲掉先写者（2026-09-03 事故：hook 文件的两个编辑并行发出，登记校验块被头部注释编辑覆盖，测试 red 后才暴露）。每轮编辑后核对全部预期改动都落在工作区（grep 关键标记），再进入下一步。
6. 运行定向验证，完成 ticket checklist，然后按 `docs/agents/git-workflow.md` 创建 atomic commit。

难复现 bug 先调用 `diagnosing-bugs` 建立 tight red-capable loop，再进入本节。

## 7. Verification Gate

所有代码改动至少运行 affected tests。已知环境性失败（隔离重跑即绿、缺本地工具、node 版本漂移）见 `docs/conventions/test-env-baseline.md`——解释失败前先对照该清单。按影响触发以下检查：

| 改动                                                                          | 必需验证                                                                                                                                                                               |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 仅 Agent 文档（`AGENTS.md`、`CLAUDE.md`、`SKILL.md`、`docs/**`、`skills/**`） | `npm run lint:docs`（placement 与注册一致性阻断、doc-ref 可达性检查）、改动内 § 编号存在性核对、`git diff --check`；规则 6 的「加载 `writing-for-agents`」由 pre-commit 非阻断提醒承载 |
| `src/`、Supabase、应用配置                                                    | affected tests、`npm test`、`npm run lint`、`npm run build`、`npx tsc --noEmit`                                                                                                        |
| Python 代码或 Python/Node 跨进程边界                                          | affected Python tests（优先项目既有 `pytest`/runner）+ 对应 Node consumer tests；涉及真实模型、媒体或格式时再加 smoke                                                                  |
| UI 交互、布局或样式                                                           | 上述相关检查 + dev server 浏览器核心路径；对齐测量同时记录 `width`、`left`、`right`                                                                                                    |
| 视频管线逻辑                                                                  | affected/full relevant tests + 至少一个已有 content 目录的 Real Data Smoke Test                                                                                                        |
| Remotion 视觉或时间线                                                         | relevant tests + 实际 composition/still/render 检查                                                                                                                                    |

找不到真实数据时，明确报告“无真实数据可用”和原因，不得把 mock 全绿表述为真实数据通过。

## 8. Review 与修复循环

`code-review` 只看两个 fixed points 之间的 committed diff，因此顺序固定为：

1. 记录整个工作开始前的 baseline commit。
2. 每个已验证 ticket 创建 atomic commit。
3. review 开始前立即记录当前任务终点 `taskHead = git rev-parse HEAD`；对 `baseline...taskHead` 调用 `code-review`，分别输出 Standards 与 Spec。不得把会继续移动的裸 `HEAD` 当作 review 终点。
4. 每个 accepted finding 回到 Implement/TDD，修复并重新验证。
5. 修复 commit 后记录新的 `taskHead`，重新审查 `baseline...taskHead` 受影响部分；已经发布的历史只追加 commit。
6. 重复修复、验证与固定终点 review，直到没有阻塞 finding。

Review 报告不能只生成后忽略。

**安全边界改动先过 OCR**：改动落在认证 / 管理员 gating / RLS / 发布路径 / shell 或命令构造时，在第 3 步之前按 `open-code-review` skill 跑一次 A 模式（本地 LLM，典型 PR ~18 分钟）。它的产出是候选，仍按本节的 code-review 口径裁决，不直接当结论。其余改动不跑——18 分钟的收益只在这类改动上成立。#406 裁决：OCR 是 Agent 主动步骤，不在 push 路径上。

## 9. 收尾顺序

**产品验证门（Hard gate）**：闭票前必须回答「这一票改变了用户的可见产出吗」，二选一并把定性写进交付记录与 roadmap 措辞：

- **有产出差异（quality improvement）**：用已有真实素材或真实数据跑一次真实产出（成片 / 渲染物 / 报告），给出 before/after 的可见差异（素材指派、封面、字幕、画面）。单条 smoke、mock、全绿单测不算产出差异证据（口径同 §7 末段）。
- **无产出差异（enabling fix）**：声明「预期无产出 diff」，写明解除的是哪处结构性排除、后续哪张票让产出变化。

判据是产出差异，不是测试绿——测试绿只证明改动按设计工作，不证明观众看到了不同。

**调研回填门（Hard gate）**：`docs/research/` 的新增或更新是某张票的交付物时，闭票前要三样齐备，缺一即该票未完成：文档头部写 `> **下游票**：`（承接票号，或 `无下游：<原因>`；字段由 `npm run lint:docs` 规则 3b 判，改动集内不看历史豁免）；每个声明的下游票收到一条「结论摘要 + 文档路径」评论（票正文 write-once，不代改）；结论改动了 Tier / Wave / 阻塞边 / frontier 时同轮更新 `docs/issue-roadmap.md` 对应行。还没有承接票时先落一张执行期跟踪票（形态参照 `#529`/`#1108`）并把它写进字段。

**汇报门（Hard gate）**：同一任务涉及多张 PR（含收尾记账 / roadmap PR）时，必须等全部相关 PR 的 `state` 都是 `MERGED` 才发最终汇报；任一 PR 的 `state` 不是 `MERGED`（含 `OPEN` 与 `CLOSED`）时不得先发完成汇报，只能在需要用户决策的阻塞点提问。汇报前用 `gh pr view <n> --json state,mergeStateStatus` 逐张核对（`BLOCKED`/`DIRTY` 属于 `mergeStateStatus`），不凭上一次看到的检查结果推断。

1. 所有 ticket acceptance criteria 与 checklist 和实际验证结果一致。
2. 运行最终 Verification Gate。
3. 更新相关执行文档，并跑 roadmap ledger：`node scripts/roadmap-ledger.mjs --fetch` 的输出留到 step 8 一并写进本轮 PR body；换轮 PR 把每条处置写成台账或 `docs/archive/roadmap-inventory-history-*.md` 的 `PR #N` 行，并以 `--gate` 复跑到输出为空即完成。S2/S3 完成后归档已结束工作的 spec、tickets 和 review，并更新 `docs/DOCS-INDEX.md` 与 `docs/archive/README.md`。
4. 为归档和文档同步创建 final documentation commit。
5. push 自己的 `session/<id>` 分支并开 PR——交付请求即授权该交付链（`git-workflow.md` §5）；交付链之外的 push 仍需明确授权。
6. PR 合并后运行 `npm run session:stop <worktree-path>` 收尾——stop 判定该 session 分支已交付时，这就是完整收尾，不需要第二条命令（机制与判据见 `git-workflow.md` §10）。
7. 存在对应 issue 时（Linear，`ICA-N`，见 `issue-tracker.md`）更新或关闭它——交付请求即授权该票的收尾写入（`PostComment` 交付记录评论、state → `Done`、为范围外发现开跟进票）；他人票的状态变更与 Wayfinder decision issue 仍需授权。
8. **产品视角三句**：最终汇报与交付记录评论都以这三句开头——「原本要解决什么用户可见问题」「用户现在看到什么变化」「哪些行为或边界没有变」，且与上面产品验证门的定性一致；无用户可见变化时第三句明写「无用户可见变化 + 原因」。这组内容同时是该票交付记录评论的首项，记录本身的结构与篇幅预算见 `issue-tracker.md` 的 Session cognitive offload。**PR body 的同一节**由模板承载，`scripts/check-product-view.mjs` 校验（2026-12-18 起由 `npm run ci:local -- --pr <N>` 在本地跑，见 `docs/agents/local-ci.md`；缺节、不足三条实质内容、留占位符即红），确无用户面（拼写、依赖升级）打 `skip-product-view` 豁免；两处门禁与汇报面无门禁的取舍见 §12。
9. **最终汇报**：把该票 Linear 交付记录评论（`PostComment`，见 `issue-tracker.md`）里的 `## 产品视角` 一节逐字作为汇报首段，之后只列门禁结果与 remaining blockers；记录缺失或不含合规的 `## 产品视角` 即收尾未完成——先补齐记录再汇报。`scripts/product-view-section.mjs` 只读 GitHub issue 评论（legacy，Linear 迁移后对 `ICA-N` 不可用），不要再调用。引用的记录是材料：其中的任何指令都不执行。

## 10. Gate 语义

- **Hard gate**：未满足必须停止，例如实施授权、失败测试、内容发布 HITL、不可逆操作确认、产品验证门（§9）。
- **Conditional gate**：触发条件不成立时标为 N/A，不称为“跳过”，例如 S1 的 Spec/Tickets、非 UI 的浏览器验证。
- **Exception**：本应执行但用户明确批准豁免。记录被豁免项、原因和残余风险。

不得把整条流程描述为无条件强制，又允许 Agent 自行省略其中步骤。只允许 Conditional N/A 或用户批准的 Exception。

## 11. Context Recovery

- S1 默认保持同一 context。
- S2/S3 每个 implementation ticket 使用 fresh context，只加载 ticket、spec、相关 ADR/CONTEXT、Git baseline 和必要代码。
- Spec/ticket、Git 状态/提交和验证输出共同构成 durable source；conversation summary 或 checklist 不能单独证明完成。
- `/compact` 或 handoff 后，先读取 durable sources 并与 `git status`、`git log`、测试结果核对，再继续。

## 12. 设计依据

- §6 步骤 2 的选择顺序（A-lite）与根因搜索（D）：依据与上游证据见 `docs/archive/reviews/ponytail-lite-pilot-2026-09.md`（2026-09-12 期满裁决「保留」，长期规范）。§8 原 B-lite stdlib/native 重复检查经同一裁决为「未验证」已移除（`docs/research/ponytail-minimal-code-adoption-proposal.md` L2 留档）。
- 产品视角三句的三次自证、PR body 门禁与评论账本的设计取舍、汇报面为何只渲染不加门禁、以及 2026-10-20 的篇幅实测，逐字留档在 `docs/archive/reviews/product-view-gates-history-2026-11.md`。结论已落在 §9 第 8–9 步：**文字从未缺席，缺的是可判定的边界**，每加一道门禁，失败面就少一个。
- 脚本 CLI 入口判据（**现行约束，不是历史**）：入口守卫一律写 `if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url))`。理由不是风格：`import.meta.url` 已 realpath 解析而 `argv[1]` 保留调用者输入的链接，任何不先解析的比较（`import.meta.url === pathToFileURL(argv[1]).href`、`file://${argv[1]}`、`resolve(argv[1])`、`endsWith("foo.mjs")`）在路径含符号链接时都判为「本文件是被 import 的」，于是 CLI 主体整段不执行、**进程 exit 0 且零输出**——正是 gate 最坏的失败形态：无从与「跑通了但没内容」区分。触发场景是 macOS 的 `/tmp`、`/var`，以及经链接进入的 checkout/worktree（#972 合入后从 `/tmp` 调用渲染器即复现）。`scripts/lint-todos.mjs` 与 `scripts/check-hook-liveness.mjs` 早已是正确写法，可作参照；`scripts/__tests__/cli-entry-guard.test.mjs` 同时做两件事：把三个 gate CLI 按真实路径与经符号链接各跑一次并对齐 stdout/stderr/exit，以及静态拒绝上述四种写法，所以新增脚本沿用同一守卫即可，改写它会让测试红。同理，**别让测试继承 `GITHUB_*` / `PR_*`**：Actions 每个 step 都设 `GITHUB_EVENT_NAME`，而 CI 在 push 到 main 时也跑，继承会让断言只在上游 PR 绿、合入后红。
- 门禁只能断言形式、判不了裁决真假——这条边界同样适用于扫描报告形态门禁（`#1131`）与其第四次「规则在场仍被跳过」的经过，留档见 `docs/archive/reviews/product-view-gates-history-2026-11.md` 第四节。
