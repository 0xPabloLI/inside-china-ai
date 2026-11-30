# Spec — Sourcing 提速：先测量，再并行（#1627）

Status: T1 delivered (#1640) · T2 delivered (2026-11-30, PR #1646) · T3 not triggered（Phase 1 实测 CDP 818.1 s = 31.1% < 60% 门槛） · Parent issue: #1627 · Planning scale: S2 · Risk: R3（`scripts/short-video/lib/asset-sourcer.mjs` 外部源、CDP 会话、下载队列、cache 写入与选片顺序）

Replay parity: #1649（固定候选池回放，`media-patch.json` 两轮逐字节一致，见文末「验证：产出中性（#1649）」）

## Problem Statement

fresh pack 单轮端到端的大头不是渲染，而是 sourcing。真实包 `minimax-h3-image`（2026-11-15）：

| 包 | 总墙钟 | `step-1.5-sourcing` | 占比 |
| --- | --- | --- | --- |
| `minimax-h3-image` | 2612.1 s | 2261.8 s | 86.6% |

同轮 b-roll 280.0 s、render 55.3 s、TTS 2.4 s（缓存命中）。sourcing 不动，其他步骤的优化对 fresh pack 的端到端收益都被压在 <13%。

当前 `asset-sourcer.mjs` 的并发拓扑（已逐段核过源码）：

| 段 | 现状 | 结论 |
| --- | --- | --- |
| `API_SOURCES` | 按 source `Promise.allSettled`，每个 source 内部按 keyword `Promise.all` | 已全并行，且无上界 |
| `YTDLP_SOURCES` | `for source → for group → for keyword`，每个 keyword 一次 `yt-dlp` 搜索（`:3825` → `:3833`） | 串行 |
| `CDP_SOURCES` | `for source → for group → for keyword`，共享 CDP 会话（`:3892` → `:3893`） | 串行，不能盲并 |
| `CDP_VIDEO_SOURCES` | 同上（`:3988` → `:3990`） | 串行，不能盲并 |
| Tier 3 | 引擎并行，每个引擎内部 keyword 串行（`:4099` 起） | 半并行 |
| 下载 | 每个循环里逐条 `await downloadAndRecord(...)`（`:3696` / `:3799` / `:3873` / `:3961` / `:4048` / `:4168`） | 串行 |

**订正**：`#1627` 正文里 `:452` / `:489` 是 keyword 构造器（`buildZhVideoKeywords` / `mergeZhPools`），不是搜索循环；API 搜索本身已经并行。不要把这两处当性能问题。

现在只有 `step-1.5-sourcing` 的总耗时，没有逐 source / 逐 keyword / 下载的耗时，因此 2261.8 s 无法归因——不知道应该并行 YTDLP、下载，还是 CDP。这是本 spec 的第一要务。

## Solution

### Phase 1 — 只补观测，不改行为

在 sourcing 结束时写 `output/<slug>/sourcing-timing.json`（原子写），schema：

```json
{
  "schemaVersion": 1,
  "runAt": "2026-11-29T07:00:00.000Z",
  "contentSlug": "minimax-h3-image",
  "totalMs": 2261800,
  "stageSumMs": 2240000,
  "unattributedMs": 21800,
  "coverage": 0.9904,
  "stages": {
    "setup": { "ms": 0, "jobs": 0, "candidates": 0, "cacheHits": 0, "sources": [] },
    "cachedMedia": { "ms": 0, "jobs": 0, "candidates": 0, "cacheHits": 0, "sources": [] },
    "chart": { "ms": 0, "jobs": 0, "candidates": 0, "cacheHits": 0, "sources": [] },
    "api": { "ms": 0, "jobs": 0, "candidates": 0, "cacheHits": 0, "sources": [] },
    "ytdlp": { "ms": 0, "jobs": 0, "candidates": 0, "cacheHits": 0, "sources": [] },
    "cdp": { "ms": 0, "jobs": 0, "candidates": 0, "cacheHits": 0, "sources": [] },
    "cdpVideo": { "ms": 0, "jobs": 0, "candidates": 0, "cacheHits": 0, "sources": [] },
    "tier3": { "ms": 0, "jobs": 0, "candidates": 0, "cacheHits": 0, "sources": [] },
    "analysis": { "ms": 0, "jobs": 0, "candidates": 0, "cacheHits": 0, "sources": [] },
    "assignment": { "ms": 0, "jobs": 0, "candidates": 0, "cacheHits": 0, "sources": [] },
    "report": { "ms": 0, "jobs": 0, "candidates": 0, "cacheHits": 0, "sources": [] }
  },
  "downloads": { "ms": 0, "count": 0, "failed": 0, "skipped": 0, "byStage": {} },
  "jobs": [
    { "stage": "cdp", "source": "baidu", "keyword": "...", "cacheHit": false, "ms": 18400, "candidates": 12 }
  ],
  "jobsTruncated": false,
  "reused": false,
  "partial": false
}
```

- `stages.*.ms` 是**顺序墙钟桶**：stage 求和 `stageSumMs` ≤ `totalMs`，缺口即 `unattributedMs`；`coverage = stageSumMs / totalMs` 是验收指标（≥ 95%）。
- `downloads` 是横切分解（时间已含在所属 stage 桶内，**不可**与 stages 相加）；`jobs[].ms` 在并行 stage 中可大于该 stage 墙钟，只作单次耗时参考。
- 每个搜索 job 记录 `cacheHit` / `candidates`；失败 job 也落一条并带 `error`。
- 用 `performance.now()` 在每段入口/出口与每个 search/download 前后打点；不改任何搜索、评分、去重、下载逻辑。
- `SHORT_VIDEO_SOURCING_METRICS=0` 可关闭（默认写；文件小，一次 run 一个）。
- 复用跳过的 run（`reused: true`）与部分复用 run（`partial: true`）也写一份，便于区分「没跑 sourcing」与「跑了但没测到」。
- 生产 profile 只读 `totalMs`，明细留在文件里；不把长数组塞进 `last-profile.json`。
- 单测：注入假时钟，断言 stage 求和与 total 的误差 ≤5%；schema 必填字段；失败 job 也落一条 `error`。

### Phase 2 — 只并行测量证明主导且彼此独立的段

1. **YTDLP 搜索池**：并发上界 `SHORT_VIDEO_SOURCING_CONCURRENCY`（默认 2，1 = 旧串行）。每个 job 独立 `yt-dlp` 进程；结果按 keyword 顺序回填，cache 写入串行化。
2. **下载队列**：同一上界；`downloadAndRecord` 前先原子预留文件名序号（`buildFilename` 的 `j+1` 不能因并发重号），失败逐条隔离，`failed` / `skipped` 计义不变。
3. **API 上界**：若测量显示 API 段已有大量 429/失败，加同一信号量（默认 4）；否则不动。
4. **CDP 默认仍串行**。只有 Phase 1 证明 CDP 段占 sourcing ≥60% 且单 keyword 平均 ≥15 s 时，才另开多 tab 研究票；本 spec 不把 CDP 并发当默认路径。

实现放在新的 `lib/concurrency.mjs`（信号量 + 串行队列），`asset-sourcer.mjs` 只改调度，不碰搜索实现。

### 质量不变量

- 候选集合、评分、去重、scene 归属不变；并发只改时序，不改选择。
- 文件名序号必须唯一；下载顺序可变，但 `assignAssetsToScenes` 仍按 score/tier 排序，最终 patch 应与串行版逐字段一致（真实包 diff）。
- search cache 的写入必须串行；`cacheHit` 行为与串行版一致。
- 单条 job 失败不取消同批其他 job；`failed` / `skipped` 条目语义不变。

## Failure & Rollback

- `SHORT_VIDEO_SOURCING_CONCURRENCY=1` 回旧串行，无需回滚代码。
- 并发下任何 `recordRateLimitSkip` 仍走原路径；限流计数升高即降档。
- 观测文件写失败只 WARN，不阻断 sourcing。

## Acceptance

- Phase 1：真实包跑一遍，`sourcing-timing.json` 的 stage 求和与 `totalMs` 误差 ≤5%；能读出 API / YTDLP / CDP / 下载四段各自占比。
- Phase 2：同一真实包 `concurrency=1` vs `2`：主导段墙钟下降 ≥25%，或明确记录负收益并保持 1；素材数量、scene 归属、`media-patch.json` 与串行版一致；`failed`/`skipped` 差值为 0；无新增限流。
- 单测：信号量上限、序号预留、cache 串行、失败隔离。
- `verify-video` 与 preflight 口径不变。

## Implementation notes（2026-11-30，T2）

- 真实源 A/B（`minimax-h3-image` 的 13 个 YouTube + 1 个 B 站搜索 job，直接调用生产搜索函数）：串行 66.3 s → 并发 2 29.6 s（−55.3%）。两轮之间 YouTube 排名本身会漂移（首条 id 5/14 不同），不能用跨轮结果逐字段相等当作并发验证；候选数量除 B 站 412 外一致。
- B 站在串行与并发两种模式下都立即触发 412 持久退避（60 min），并发不是诱因。
- 下载队列只对 HTTP 直链产生真实重叠；yt-dlp 视频下载仍是同步进程并受 #405 的 6 s item-gap pacing 约束，本票没有改动该协议（改它需要单独裁决）。
- 默认 `SHORT_VIDEO_SOURCING_CONCURRENCY=2`；`1` 回旧串行。同 URL/同目标路径的下载在队列内串行，结果按提交顺序合并，保持与串行循环相同的数组顺序。

## 验证：产出中性（#1649）

T2 的 A/B 只能证明「变快」，不能证明「产出不变」——跨轮 live 搜索排名会漂移，用跨轮 patch 差异判断并发是错的。因此补一个固定候选池回放：

- 把真实包复制成回放副本，`search-cache.json` 的 187 条条目时间戳统一钉到同一时刻，`.vlm-cache` / `.focus-cache` / `assets/` 一并复制（VLM 键含文件内容 hash、不含路径，复制后仍可命中）。
- 新增 `SHORT_VIDEO_SOURCING_CACHE_ONLY=1`：搜索只读缓存、miss 记为空集、跳过 CDP 预检，两轮的网络输入完全一致；配合 `--no-reuse` 关掉 media-patch 跨轮复用。
- A（`SHORT_VIDEO_SOURCING_CONCURRENCY=1`）与 B（默认 `2`）各跑一遍，逐字段 diff `media-patch.json`（只忽略时钟字段）。

结果（回放副本 25 条 patch）：`media-patch.json` 两轮**逐字节一致**（sha256 `e2c1ddf6`），`asset-analysis.json` 仅 `analyzedAt` 不同；两轮 job 计数完全一致（api 104 / ytdlp 14 / cdp 117 / cdpVideo 39 / tier3 42），下载 75 次（11 失败、39 跳过）也一致。

口径说明：回放副本里有 4 个 CDP keyword 原本就没有缓存条目，cache-only 下记为空集，所以这份 patch 是「固定候选池」下的产出，不代表真实包的绝对选片；它要证明的是同一份输入下并发与串行给出同一份 patch。两轮墙钟（952 s / 380 s）受首轮冷 VLM 影响，不作为提速证据（提速证据见 T2 的真实源 A/B）。

## Out of Scope

- 不改 source 列表、keyword 数量、评分阈值、VLM gate、下载去重语义。
- 不做 CDP 多 tab 并发；不把 sourcing 压到 0。
- 不改 `media-track.mjs` 的 sourcing 短路（已交付，只覆盖重跑）。

## Tickets / Sequence

1. **T1 观测**（S1 / R2）：`sourcing-timing.json` + 单测；不改行为。
2. **T2 YTDLP + 下载并发**（S2 / R3）：信号量、序号预留、cache 串行、真实包 A/B。
3. **T3 CDP 多 tab 研究**（仅当 Phase 1 证明 CDP 主导）：另开票，不阻塞 T2。

## Open Questions

- API 段当前无上界并发，是否已经在真实源上产生 429（先看 Phase 1 的 failed 计数）。
- YTDLP 两个进程并发时 cookie/代理是否互相踩；需要真实源 A/B。
- 下载并发是否与 source 搜索争抢同一带宽，导致搜索变慢（看 stage 求和）。
