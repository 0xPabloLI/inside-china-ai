# ASR Onset Fidelity — 词面门要能查「多说」，不只查「没说」（2026-12）

> **Layer: L2 (research rationale).** 行为契约落在 `scripts/short-video/lib/tts/asr-fidelity.mjs` 与 `quality-gate.mjs`、`lib/audio/take-audition.mjs` 的注释里；本文只记录证据、判据和边界。

> **下游票**：#1666（ASR 词面门放过起音多音节；audition 无 ASR）——本 PR 交付并闭票。#1654（全局 Hook 音频策略）是同一条线的父票。

## 1. 问题：75% 相似度挡不住一个音节

`evaluateSceneTts` 的判据是 `matches / max(expectedTokens.length, asrUnits)`，阈值 `MIN_TEXT_SIMILARITY = 0.75`；另外只查 critical number 与 tail word 是否**缺失**。也就是说，词面门证明的是「该说的没少」，不是「没多说」。

对一条 13 词的 hook，多一个起音只把相似度从 100% 拉到 **13/14 = 92.9%**，仍然远高于 0.75。2026-12-01 的 `nio-nwm3-short` audition 里，`scene-1001`（4.76 s）被 whisper 转成 **“Ineo's new world model…”**；用真实 gate 跑这条 take，返回 `passed: true`、`similarity: 0.9286`、零 warning。

生产里已采纳的那条（`output/nio-nwm3-short/audio/scene-1.wav`，4.64 s）转写为 **“Inyo's …”**，说明这不是 audition 才有的：同类起音填充已经进过一条成片。

## 2. 这个音从哪来

三条 take 的文本、speed（1.10）、instruct 完全相同，只有一条出现；送给引擎的文本就是原句 `NIO's new world model needs 36 times less attention compute on the car.`，没有前置冠词、没有 SSML。可复现的证据只支持到「零样本克隆的采样噪声」这一层：

- CosyVoice 以 prompt 音频的句尾为条件续写新句，偶尔会在句首吐一个弱化元音；首词 `NIO` 是缩写，G2P 会拆成字母/子词，声学上下文更弱，比普通单词更容易触发。
- 同参数 1/3 命中，说明不是文本或参数错误；没有 seed 控制，也无法在生成侧稳定复现或禁止。

结论：**生成侧拦不住，只能在验收侧查出来**。这与「每集重跑 TTS」「固定 seed」两条已被否决的路线一致——不追求让模型不出错，而是让错的那条不被选中/不被放行。

## 3. 检测器：只查句首，高精度优先

`assessAsrFidelity(expectedText, asrText)` 只做两个判据，都限定在**第一个词**：

| code              | 触发                                                                               | 例子                                     |
| ----------------- | ---------------------------------------------------------------------------------- | ---------------------------------------- |
| `leading-filler`  | ASR 第一个 token 是独立填充词，第二个 token 才是期望首词                           | `A NIO's…` / `uh NIO's…`                 |
| `onset-insertion` | 期望首词是辅音开头，ASR 首词以元音开头，去掉 1–2 个前导元音后与期望首词编辑距离 ≤1 | `Ineo's` / `Inyo's` / `anio's` ← `NIO's` |

不在首词做通用「未知 token」检查，是因为 whisper 拼写专名本来就松：`Neo's` 对 `NIO's` 是正常识别方差，若按未知词判红，会把干净 take 大量误杀。句首没有这个借口——第一个词是从静音里出来的，多一个音节就是多一个音节。

## 4. 接线：pipeline 硬门 + audition 硬筛

- **pipeline**：`evaluateSceneTts` 在 ASR 回写后跑检测器，命中即写入 `Onset artifact [code]: detail`，`failureClass = acoustic` → 走既有的 reroll 预算；reroll 用尽仍失败则 fail-closed。不新增开关，因为它修正的是「门本该拦住」的缺陷。
- **audition**：`applyAsrFidelity({result, scene, transcribe})` 对每条候选转写、标注 `asr` / `textIssues`，再交给 `rankTakes`；带 `textIssues` 的 take 在打分前被 disqualify（`said something else — …`），不参与 z 分数与中位数。
- **CLI**：`--asr auto|on|off`，默认 `auto`。`auto` 在 whisper 不可用时只警告「words were not checked」并继续；`on` 把不可用变成退出 1；`off` 完全跳过。ASR **失败**从不 disqualify——未验证是报告事实，不是 take 缺陷。

## 5. 真机证据

### 5.1 三条 take 重排（`--from`，真 whisper large-v3-turbo）

```
take 2: 4.10s · 3.50 LRA · 17.45 dB crest · 205 WPM
take 3: 4.24s · 1.10 LRA · 18.75 dB crest · 198 WPM
take 1: 4.76s · 1.60 LRA · 17.27 dB crest · 176 WPM
take 1: ✗ first word "nio" heard as "ineo" (extra leading vowel)
take 2: ✓ words "NIO's new world model needs 36 times less attention compute on the car."
take 3: ✓ words "NIO's new world model needs 36 times less attention compute on the car"
winner: take 2
```

带起音的 take 1 正是原来机器分末位（−0.374）的那条：上一轮它没赢是运气，这一轮它是被明确排除。

### 5.2 生产 take 现在会被拦

同一 gate 跑 `output/nio-nwm3-short/audio/scene-1.wav`：

```
passed: false
issues: ["Onset artifact [onset-insertion]: first word \"nio\" heard as \"inyo\" (extra leading vowel)"]
similarity: 0.9285714285714286
failureClass: acoustic
```

### 5.3 误杀检查

对 4 个内容包、8 条已批准 take（`abot-world-05` 1–2、`agibot-aima-linksoul` 1–2、`ant-lingbot-world-13b` 1–2、`nio-nwm3-short` 1–2）跑 `assessAsrFidelity`：**7 条通过，1 条命中，命中的正是已知的 nio hook**。样本还小，但至少当前阈值没有对普通英文首词开火。

## 6. 边界

- **只查句首。** 句中多一个词、或把 `less` 念成 `less-a`，当前检测器看不见；这类需要词级对齐 + 能量，另开票。
- **依赖 ASR 拼写。** 首词被 whisper 拼得面目全非（既不是 `NIO's` 也不是元音前缀）时不会命中；这是为低误杀付的代价。
- **不改生成侧。** 模型仍会采样出这个音；本层只保证它不被选中、不被放行。
- **audition 的 ASR 是可选能力。** 无 whisper 的机器（CI）只能验证打分，不能验证词面；`--asr on` 才能在缺能力时 fail-closed。

## 7. 下一步

1. 用一次真人盲听确认「有起音的 take 比干净 take 差」——目前只有 ASR 与用户对这一条的描述，还没有配对偏好数据。
2. 若句中多词成为反复问题，再做词级对齐检测；不要在句首规则上继续堆特例。
3. 观察 pipeline reroll 成本：一次 acoustic 重跑 = 一次 TTS 调用；若 hook 场景频繁命中，需要把检测器前置到 audition（先筛再生成）而不是只靠 reroll。
