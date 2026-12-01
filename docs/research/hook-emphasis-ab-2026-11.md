# Hook Emphasis — Take Variance, DSP Treatment and 6-Hook A/B (2026-11)

> **Layer: L2 (research rationale).** 当前没有 L1 执行规则：该处理默认关闭、尚未进 `content-pipeline`。开关与回滚说明见本文件 §7 与 `scripts/short-video/lib/audio/hook-emphasis.mjs` 的模块注释；本文其余部分保存测量方法、样本与结论。

> **下游票**：#1654（全局 Hook 音频策略——本实验是其 `hook-emphasis` 分支的机械证据；盲听裁决与是否默认开启在该票内完成）。`hook-take-audition` 分支不在本轮范围，仍由 #1654 的评论跟踪。

## 1. 问题：hook 的密度随 take 漂

TTS take 是随机采样：同文本、同 instruct、同语速，重生成会得到不同的韵律、停顿与动态。成片 finalize 的 `loudnorm=I=-16:TP=-1.5:LRA=11` 只稳定整条文件的积分响度，无法让 hook 相对 body 的突出程度保持恒定。

NIO 长/短两版（2026-11-30 实拍）在同一目标下实测：

| 版本 | hook LUFS | body LUFS | hook − body | hook LRA | 整体       |
| ---- | --------- | --------- | ----------- | -------- | ---------- |
| 长版 | −16.3     | —         | —           | 2.7 LU   | −16.3 LUFS |
| 短版 | −15.9     | —         | —           | 3.9 LU   | −16.1 LUFS |

用户听到“短版更饱满”主要来自这个相对差，而不是整体 dB。单集重跑或固定 seed 被用户明确拒绝（不 scale、会把平庸 take 固化进缓存），因此本轮只做**成片后的 DSP**。

## 2. 处理方法

对已对齐的旁白轨按 hook scene 的**帧对齐 clip 边界**切分：

- hook 段 `[0, clip₁]`：`acompressor`（2:1、阈值 −18 dB、attack 5 ms、release 120 ms、knee 2.5）+ `equalizer`（3 kHz、Q 1、+2 dB）+ 计量得出的 makeup 增益；
- body 段：原样通过；
- 两段 `concat` 后进入原有的整轨 `loudnorm`。

**makeup 是测出来的，不是常数。** 压缩器的增益衰减取决于该条 take 自身的动态；固定 makeup 会让处理强度继续随 take 漂——正是本票要消除的变量。实现先测 hook 原始 LUFS，再测“压缩+EQ、无 makeup”后的 LUFS，令差值落在 `emphasisDb`（默认 +2.0 LU，处理前口径），夹在 ±12 dB 内。

边界安全：切点是 scene clip 边界，包含 0.5 s 录音缓冲，落在尾静音里，因此处理/未处理之间的电平阶跃没有可听的瞬态。

## 3. 实验装置

`scripts/short-video/hook-emphasis-ab.mjs`：

- 每个 case 用其 run 产物里的 `audio/scene-1..3.wav` + `scene-durations.json`，按 `sceneClipDuration` 补静音后拼接——与 `lib/audio/track.mjs` 的装配契约一致；
- control：两遍 loudnorm 到 −16 LUFS / −1.5 dBTP / LRA 11；
- treatment：hook-emphasis + 同一 loudnorm；
- **对齐**：两臂取较安静者，对较响者做线性衰减，使整体 LUFS 完全一致（绝对 −16 由管线自己的 read-back 门负责，不是本实验的门）；
- 测量：hook / body / 整轨的 LUFS、TP、LRA，时长差；`hookΔrel = (hook−body)treatment − (hook−body)control`。

机械门：`|ΔLUFS| ≤ 0.1`、`TP ≤ −1.0 dBTP`、`|Δduration| ≤ 0.2 s`。

## 4. 样本（6 条已发布包）

| case                | run                        | hook clip | 源 hook LUFS | makeup   |
| ------------------- | -------------------------- | --------- | ------------ | -------- |
| nio-nwm3            | `r-20261130T022726-95764e` | 4.70 s    | —            | +3.96 dB |
| nio-nwm3-short      | `r-20261130T032525-46b3dd` | 5.17 s    | −18.3        | +5.34 dB |
| tencent-hy4-cua     | `r-20261130T024110-b3d1c3` | 6.83 s    | —            | +4.60 dB |
| huawei-robooh       | `r-20261130T025134-3c2c7c` | 2.97 s    | —            | +5.22 dB |
| seres-super-factory | `r-20261125T000328-054c2c` | 5.47 s    | —            | +5.42 dB |
| tripo-h35-vast      | `r-20261128T225441-cc1454` | 4.27 s    | —            | +3.36 dB |

makeup 分散在 +3.4…+5.4 dB，正是“固定常数会失准”的直接证据。

## 5. 消融（6 条 × 4 变体，`emphasisDb = 2.0`）

| 变体                 | hookΔrel 均值 | 范围      | bodyΔ 均值 | TP 最大 |
| -------------------- | ------------- | --------- | ---------- | ------- |
| full（压缩+EQ+增益） | **+1.20 LU**  | 0.51…1.70 | −0.46 LU   | −1.50   |
| comp（压缩+增益）    | **+1.36 LU**  | 1.11…1.70 | −0.51 LU   | −1.50   |
| eq（EQ+增益）        | +0.58 LU      | 0.25…0.73 | −0.21 LU   | −1.50   |
| gain（仅增益）       | +0.61 LU      | 0.34…0.73 | −0.22 LU   | −1.50   |

结论：**压缩是有效机制**（+1.36 vs +0.61）；EQ 单独只贡献 0.58，且 full 相对 comp 少 0.16 LU——差异在测量噪声内，presence 的听感收益要靠盲听判定，机械指标不能代替。

`emphasisDb` 扫描（full）：

| emphasisDb | hookΔrel 均值 | 范围      | bodyΔ 均值 |
| ---------- | ------------- | --------- | ---------- |
| 2.0        | +1.20 LU      | 0.51…1.70 | −0.46      |
| 2.5        | +1.38 LU      | 0.64…1.88 | −0.53      |
| 3.0        | +1.56 LU      | 0.74…2.11 | −0.61      |

边际递减明显（+0.5 LU target → +0.18 rel），因为整轨 TP 门开始限制增益。默认保持 2.0。~~若盲听说“不够突出”，2.5 是无需改代码的下一档（`HOOK_EMPHASIS_DB=2.5`）。~~ **2026-12-01 复核作废**：§6 的盲听结果显示 2.0 dB 与对照不可辨，问题不在档位；加 dB 只会更明显地削动态（与短版胜出的方向相反），要更强效果走 `hook-take-audition`。

`huawei-robooh` 是唯一低于 1 LU 的样本（0.51）：其 hook 只有 2.97 s、本身密度高，是“短 hook 收益天然更小”的边界，不是失败。

## 5b. 真实成片 finalize 冒烟（同一份 raw render）

`nio-nwm3-short` 的 `r-20261130T032525-46b3dd` raw 输出走生产 finalize（字幕烧录 + #176 head trim + loudnorm read-back），只切 `HOOK_EMPHASIS`：

|      | hook LUFS | body LUFS | hook − body | 整体   | TP    |
| ---- | --------- | --------- | ----------- | ------ | ----- |
| 关闭 | −16.21    | −17.00    | +0.79       | −16.10 | −1.27 |
| 开启 | −15.80    | −17.67    | **+1.87**   | −16.11 | −1.25 |

整体响度一致（Δ0.01 LU），相对突出度 +1.08 LU；hook +0.41 dB、body −0.67 dB。这是产品验证门的「有产出差异」证据（真实产物，不是单测）。

## 6. 盲听包与裁决门

`output/_hook_emphasis_ab/pack/`：6 个 case、每 case A/B 两版（随机但可复现的分配，`key.json` 封存），`verdicts.csv` 供听者填写；两版 LUFS 已对齐，唯一设计差异是 hook 相对 body 的突出度。

判据沿用票面：胜率 ≥ 70%（6 例中 ≥ 5 例偏好 treatment）；ASR/文本不变——DSP 不改时长、不改音高、不改词序，时长差实测 0.000 s，因此“ASR 相似度不降”由结构保证而非另跑 ASR。

### 盲听结果（2026-12-01）：2.0 dB 档不可辨，不采纳为默认

听众（owner，未看 `key.json`）实际听感：01（nio-nwm3 长版）与 02（nio-nwm3-short）的组内 A/B 都听不出差别；跨组 02 明显优于 01。据此停止剩余 4 组——两端样本都不可辨时，中间档没有信息增量。

文件复核（`output/_hook_emphasis_ab/pack/`，`ffmpeg loudnorm` 实测）：

| case | A 前 5 s LUFS | B 前 5 s LUFS | 整轨 LUFS（A/B） | 整轨 LRA（A/B） |
| --- | --- | --- | --- | --- |
| 01 nio-nwm3 | −16.01 | −15.23 | −16.70 / −16.60 | 1.8 / 2.8 |
| 02 nio-nwm3-short | −14.37 | −15.16 | −17.18 / −17.32 | 6.8 / 5.5 |

组内：处理臂在 hook 段高约 0.8 dB，整轨对齐差 ≤ 0.15 LU——链路确实生效（不是打包错误），但低于可辨阈。组间：hook 差约 0.8–1.0 dB，LRA 差 1.8–2.8 LU vs 5.5–6.8 LU，量级远大于处理量，且性质不同——压缩器只会削动态，无法把长版 take 变成短版那种起伏。

结论：

- 2.0 dB 档不达 ≥5/6 判据：实际只听了 01、02 两组，组内均为平局（0/2 偏好），其余 4 组因不可辨提前停止——判据已不可达，**默认保持关闭**；
- 不靠加档补足：3.0 dB 只多 0.36 LU 相对提升，压缩参数不变时削动态更明显，与短版的优势方向相反；
- `hook-emphasis` 保留为手动可开工具，主线转 `hook-take-audition`（多 take + 机器分选，只在机器分接近时人工听）。

## 7. 现行默认与回滚

- `HOOK_EMPHASIS=1` 开启，默认**关闭**：`hookEmphasisEnabled()` 只在显式开启时返回 true；生产 finalize 未开启时逐字节维持原行为。
- 计划逻辑在 `finalizeRenderedVideo` 内：从 `realign.audioPaths[0]` + `sceneDurations[0]` 计算边界与 makeup；任何测量失败都 fail-open 到未处理音频并打印一行原因（不阻断出片）。
- 一键回滚：不设 `HOOK_EMPHASIS` 即回到原链路；开启后仍可用 `HOOK_EMPHASIS=0` 覆盖。
- 2026-12-01 盲听裁决为「2.0 dB 不可辨」，默认维持关闭；判据与实测见 §6。

## 8. 已知边界

- body 采样为 scene 2–3，不含 BGM；BGM 在 finalize 里位于 hook-emphasis 之后 `amix`，其相对电平由 #950 的 RMS 门独立约束。
- 对齐采用“较安静者为基准”的线性衰减；两臂绝对响度约 −16.5…−17.2 LUFS，绝对 −16 由管线 read-back 修复（`verifyFinalLoudness`），本实验不重复该门。
- 2.0 dB 档已判定不可辨（§6）；要更强效果应走 take 选择而非继续加 dB。`hook-take-audition` 未实现，需独立实验（票面 Open questions 未决）。
