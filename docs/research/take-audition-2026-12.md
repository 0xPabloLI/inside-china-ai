# Take Audition — 用多 take 采样替代后处理加档（2026-12）

> **Layer: L2 (research rationale).** L1 执行规则见 `docs/content-pipeline.md` 与 `docs/video-production-runbook.md` 的 `HOOK_AUDITION` 段（默认关闭）。实现见 `scripts/short-video/lib/audio/take-audition.mjs` 与 `scripts/short-video/hook-take-audition.mjs`；用法与边界以模块注释为准。

> **下游票**：#1654（全局 Hook 音频策略——`hook-emphasis` 分支已交付并默认关，本文是其 `hook-take-audition` 分支的机械证据）。pipeline 已接上但默认关闭（§9）；三条 take 的真人盲听已记录（§10），排序方向一致但词级重音仍是盲区，默认是否打开是单独的产品决定。

## 1. 为什么把杠杆从 DSP 换成 take

2026-12-01 的盲听裁决（`docs/research/hook-emphasis-ab-2026-11.md` §6）给出了两个事实：

1. **后处理加档不可辨**：2.0 dB 档听 01/02 两组，组内 A/B 全部平局（0/2 偏好），实测组内 hook 段差 ~0.8 dB、整轨对齐 ≤0.15 LU——这个量级在可辨阈之下。
2. **take 之间的差是可辨的**：同一文案的两条成片，LRA 5.5–6.8 vs 1.8–2.8 LU，跨组 hook 差 0.8–1.0 dB，用户直接说"2 比 1 效果好"。

后处理只会削动态（压缩、限幅），造不出第一条 take 本来没有的动态；而 take 是随机采样，重采样就能拿到。每集重跑 TTS 与固定 seed 两条路线已被用户明确否决（不 scale / 会把平庸 take 固化进缓存），所以取有界版本：**一次采 N 条、机器分排序、只留一条**。

## 2. 真机样本：同文案三条 Kaggle take 的方差

`nio-nwm3-short` scene 1（71 字符，speed 1.10，`cosyvoice3-kaggle-cuda`），一次 kernel push 生成三条，下载后按管线同样的 post-process（silence trim + 48 kHz）测量：

| take | duration s | WPM | LUFS | LRA | TP dBTP | crest dB | score |
| ---- | ---------- | --- | ---- | --- | ------- | -------- | ----- |
| 2    | 4.10       | 205 | −24.18 | 3.70 | −4.90 | 17.83 | 0.572 |
| 3    | 4.24       | 198 | −21.76 | 1.20 | −1.64 | 19.30 | 0.278 |
| 1    | 4.76       | 176 | −23.30 | 1.70 | −4.53 | 17.74 | −0.374 |

生产里被采纳的那条是 4.64 s / 1.1×。三条候选的时长跨度 4.10–4.76 s（±8%），LRA 1.20–3.70 LU（3 倍），说明**换 take 拿到的动态差，比 2.0 dB 后处理加档大一个量级**——这正是盲听里"02 比 01 好"的来源。

三个度量都对增益不敏感：LRA、crest（peak−RMS）、WPM 都是尺度无关量，所以不同 take 的电平差（−21.8 到 −24.2 LUFS）不会污染排序；LUFS/TP 只作信息列，排完序后仍由 finalize 的 loudnorm 统一。

## 3. 打分与硬门

score = 0.45·z(LRA) + 0.35·z(crest) + 0.20·fit(duration 贴近中位数)，z 分数在候选集内计算，因此只回答"这几条里选哪条"，不回答"这条绝对好不好"。

两条硬门直接抄管线自己的门，而不是另立标准：

- **WPM ∈ [150, 225]**（`quality-gate.mjs` 的节奏带）：低于 150 是拖，高于 225 是赶。
- **时长偏离中位数 ≤ 25%**：同文案应该落在同一位置，长 20% 意味着加停顿或整体放慢，会破坏 clip 预算。

先门后分：被门筛掉的 take 不参与 z 分数，也不参与中位数。

## 4. 生成侧的两个工程决定

**一次批处理，不是 N 次调用。** 克隆场景为 `scene.id * 1000 + n` 的偏移 id，一次 `engine.generate()` 发出全部 take。理由有三：Kaggle 一次 push 就是一个 kernel（N 次调用 = N 次 push，3 takes 约 30 分钟量级与 3 份 GPU 配额）；MLX 每次调用都重新加载模型（冷启 51 s vs 热 3.8 s）；kernel 本来就是逐场景独立采样，克隆没有改变采样行为。

**采样用生产速度，不是 1.0。** 生产 hook 常被 pacing loop 补偿到 1.1–1.2；若 audition 在 1.0 采样，候选必然比它要替换的那条慢 10–20%，全部会被 WPM 下界筛掉。CLI 的优先级是 `--speed` → `scene.ttsSpeed` → 生产 take sidecar 里的 `ttsSpeed`（新增 `readSceneMeta`）→ 1.0。

## 5. 本地 MLX 不能当生成侧代理

同一命令换 `--engine mlx`（speed 1.0）：

- 首次调用整批加载模型一次，三条 take 14.40 / 6.68 / 12.16 s；
- WPM 58 / 126 / 69，**全部低于 150 下界**，没有一条能进打分。

MLX 的原生节奏系统性慢于 Kaggle（同文案生产 take 4.64 s ≈ 151 WPM），并且它不能吃 per-scene speed（引擎只在全局 speed env 上生效）。结论写进 CLI 头注释：MLX 用来跑通链路与调 scorer，选 winner 必须用生产引擎。

## 6. 本轮踩到的 Kaggle slug 陷阱（已修）

CLI 的默认输出目录是 `output/_hook_take_audition`，引擎据此推导 kernel slug。`sanitizeKaggleSlugPart` 此前保留了下划线，而 Kaggle 存 kernel 时会把 `_` 改写成 `-`、并丢掉前导下划线——于是 poll 拿 `.../_hook_take_audition-...` 去查，每 3 秒一次 `Permission 'kernels.get' was denied`，15 分钟 dead-probe 预算烧完后整轮判失败，**而 kernel 其实一直在 RUNNING 并最终 COMPLETE**。

修复：slug 只保留 `[a-z0-9-]`，下划线折叠为 `-`；回归测试钉住 `_hook_take_audition → hook-take-audition`。这也解释了为什么这轮的 take 是从 kernel 产物手工下载后用 `--from` 复排的：`--from <dir>` 就是为了"生成已经发生、但 poll 或下载失败"这种情况准备的复排入口。

## 7. 已知边界

- **scorer 的真人校准只有一组。** 2026-12-01 三条 take 的盲听（§10）验证了排序方向：C 第一与机器分一致，B 末位与其起音伪影一致；但 B 的 "less" 重音更好、C 的开口更好，说明 score 看不到词级重音。权重（.45/.35/.20）仍是先验，不据此拟合；默认保持关。
- **只听一条线。** 抽样的对象是 `scene 1`（hook）；body 场景没有 sampled，因为它们的方差对成片观感影响小、而 take 成本一样。
- **默认关闭接线。** `HOOK_AUDITION=1` 时 hook 的 N 条 take 与 body 同一批生成，只有 winner 进 Quality Gate 与 candidate staging；`HOOK_AUDITION` 未设置时路径与旧版逐字节相同（§9）。
- **单批的失败面更大。** 三条 take 同生共死：kernel 失败则一条都没有；`--from` 只能救"产物已落盘但本地拿不到"的情况。

## 8. 下一步

1. ~~用 3 条真 take 做一次小盲听，验证 scorer 的排序方向（最好 vs 最差是否一致）；若不一致，先调权重，再谈打开默认。~~ 已完成（§10）：方向一致；词级重音仍是盲区。
2. ~~若排序方向成立，把 audition 挂到 hook scene 的生成前~~ —— 已以默认关闭接线完成（§9）；默认是否打开仍是单独的产品决定，当前保持关。
3. 观察成本：一次 audition = 同一 kernel 内多几个 clone，没有第二次 push；打开前仍需在真实包上记录 token/时长差。

## 9. 默认关闭的 pipeline seam（2026-12-01）

接线点选在 `generateTTSWithEngine` 的 batch 之前，而不是独立 CLI 的另一条路径：

- **只采样 pending hook**：`planTtsScenes` 已经批准或判为 candidate 的 hook 不进 audition——`#423` 的 candidate/approved 边界不变，缓存命中仍是零 GPU。
- **同一批**：hook 被替换成 `id*1000+n` 的 clone，与 body 场景一起进同一次 `engine.generate()`；audition 不额外买一次 kernel push。
- **winner 走原验收链**：选中 take 复制回 `scene-<id>.wav`，作为普通 result 进 Quality Gate；只有 gate 通过才写 `scene-<id>.tts-meta.json`，失败则走既有 self-heal/pacing，不直接晋级。
- **输家不留缓存**：所有 take 移入 `output/<pipelineId>/audio/_hook_audition/<scene>-<runId>/`；clone 不会得到 `tts-meta`/`tts-candidate` sidecar。
- **失败回退**：ffprobe/ffmpeg 测量失败 → 用第 1 条 take 并标 `fallback: first-take`；整个 batch 没回来音频 → 才为 hook 补一次单条生成。
- **默认关**：`HOOK_AUDITION` 未设置/空/`0`/`false`/`off`/`no` 均为关；`HOOK_AUDITION_TAKES` clamp 到 2–8，默认 4。测试见 `scripts/short-video/__tests__/hook-audition-pipeline.test.mjs` 与 `take-audition.test.mjs`。

## 10. 三条 take 的真人盲听（2026-12-01）

Owner 未看 key，听 `pack-2026-12-01` 的 A/B/C（同文案、同 speed 1.10）：

- **B**：`less` 的重音更好；但 ASR 显示起音多一个 schwa（`Ineo's` / "a-NIO's"），已被 #1666 的起音门 disqualify。
- **C**：开头 `NIO` 的重音更好；**A 无优势**。
- **综合**：B 因词面伪影出局，C 对 A 有开口优势 → C 总体胜出，与机器分第一（0.572）一致；B 末位（−0.374）也与伪影一致。

含义：排序方向得到一次真人验证，但 scorer 只测 LRA / crest / fit，看不到 `less` 的词重音——B 的局部优势没有被计分。这是一次 n=1 的方向校验，不构成 L1 的「通过真人偏好校准」；因此保留先验权重，不据此调参，`HOOK_AUDITION` 继续默认关，默认是否打开是单独的产品决定。
