# timeline-qa

唱词/字幕/切点的时间轴测量、校正与校验。它不是另一套字幕系统，而是
`text-align.py` + `verify-subtitles.mjs` 那条链在**中文、带唱词、没有现成
中文强制对齐模型**时的补充：

- `text-align.py` 用 whisperx + `wav2vec2-large-960h-lv60-self` 做英文强制对齐，
  输入是已知英文文本，产出词级时间；`verify-subtitles.mjs` 再把渲染后的 `.ass`
  和这份时间对齐，80ms 容差。
- 中文歌没有等价的中文 wav2vec2 模型可直接用，Whisper 的**段落**时间又不够细。
  这个工具先用 Whisper 的**词级**时间戳做测量，再用拼音对齐解决简繁/同音字，
  用能量包络把横跨停顿的词头吸附回真实发声点；校验规则沿用同一条 80ms 预算，
  外加 cue 间隙（2 帧或 ≥0.5s）与节拍告警。

如果以后装了中文强制对齐模型（如 `jonatasgrosman/wav2vec2-large-xlsr-53-chinese-zh-cn`），
把 `transcribe_words()` 换成 `whisperx.align()` 即可，校验端不用动。

## 两个子命令

```bash
# 1. 测：从音频（原曲 wav 或成片 mp4 都行）测出每句唱词起点，产出 SRT + 切点 + timeline.json
python timeline_qa.py retime \
  --audio song.wav --lyrics lyrics.txt \
  --out build_v3/timeline_v3.json --asr-model small

# 2. 验：对成片/音轨 + 字幕 + 切点做 80ms 校验
python timeline_qa.py check \
  --audio final.mp4 --srt build_v3/v3_subs.srt \
  --cuts 2.73,5.98,9.66,13.10,16.11,21.18,24.86,27.86,30.43,34.37 \
  --out build_v3/sync_report_v3.json
```

退出码：`0` 通过，`1` 有失败项，可直接挂到 CI / 产线里。

## 测什么

| 项 | 规则 | 默认 |
|---|---|---|
| 字幕首词偏差 | 字幕起点 vs 测得的发声起点 | ≤ 80ms |
| 文本一致性 | 字幕文本 vs 该窗口 ASR 文本，按**拼音**比对（简繁/同音不算错） | ≥ 0.60，可用 `--min-sim` 调整 |
| cue 间隙 | 要么链式相接（≤2 帧），要么留 ≥0.5s；中间灰度区算违规 | fps=24 |
| 切点 | 到最近节拍的偏移，超出容差就报告 | 80ms，advisory |
| 人声/伴奏 | 语音窗与停顿窗的 RMS 差 | 6–30dB，advisory |

## 测量怎么做的

1. **多解码集成**：同一段音频用三组参数（beam 5 / beam 3+VAD / beam 8）各转一遍，
   逐句取起点中位数。单次 Whisper 在唱句边界上会有 100–200ms 的抖动，中位数能压掉
   一部分，并把 **jitter**（三次的极差）作为该句的置信度指标报出来。
2. **拼音对齐**：唱词和 ASR 文本按拼音做 Needleman–Wunsch 对齐，解决“這/这”、
   “裡/里”、“深/神”这类同音不同字带来的错位。
3. **发声段吸附**：Whisper 会把一个词横跨整段停顿（例如“夜”被拉成 23.84–25.00），
   词头就落在静音里。用 10ms 能量包络 + 自适应阈值 + 80ms 闭运算，把时间点退到它
   所在那一段连续发声的开头，或前进到下一段的开头。
4. **VAD 硬边界**：Silero VAD 判出的“静音→有声”边界比 ASR 可信，两者差 >200ms 时
   以 VAD 为准。

## 已知限制（重要）

- **唱句上的测量噪声约 ±150ms**。同一条音频、同一模型、只换解码参数，同一句的起点
  就能差 120–160ms。所以 80ms 阈值在“唱”这种连续发声、无停顿的材料上，逼近的是测量
  精度而不是剪辑精度。要真正稳定压到 80ms 以内，需要换**强制对齐器**（MFA / torchaudio
  CTC forced alignment / 中文 wav2vec2），本工具目前没有内置。
- 台词/口播（有正常停顿）上，80ms 是可达的，也是更适合用的场景。
- 唱词上 ASR 会把人名/地名听错（例如把“深圳”听成“神战”），文本相似度会掉到 0.5。
  这时看 `drift_ms` 与 `vad_start`，用 `--min-sim 0.45` 放行文本项，不要为了凑相似度改字幕。
- 节拍检测是自相关 + 相位扫描的轻量实现，只作 advisory；切点首先服从唱词起点。
- 只在 CPU / 3GB 内存的机器上验证过 `small` 模型；`large-v3` 需要更多内存。

## 目录与产出

```
timeline_qa.py            主程序（retime / check）
tests/test_timeline_qa.py 纯 numpy 单测（节拍、间隙规则、SRT、拼音相似度）
```

`retime` 产出三件：

- `*.srt` —— 校正后的字幕
- `*.json` —— 每句 start/end、诊断（asr/vad/jitter/confidence）、切点表
- `*_ffmpeg_enable.txt` —— 直接粘进 ffmpeg `overlay/drawtext` 的 `enable='between(t,a,b)'`

## 一次真实用例

`shenzhen-2026` 的 40 秒 AI 歌：v2 的 10 句字幕有 9 句早于唱词 240–700ms；用本工具
重测后 v3 的 10 句全部落在 45ms 内，cue 间隙 0 违规。记录见
`work/private/contests/shenzhen-2026/build_v3/CHANGES.md`（私有仓，不随本文件提交）。
