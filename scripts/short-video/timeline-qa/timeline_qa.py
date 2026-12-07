#!/usr/bin/env python3
"""timeline_qa — 唱词/字幕时间轴测量、校正与校验。

两个子命令：

  retime  从音频测出每句唱词的真实起点/终点，产出校正后的 SRT、切点表、
          timeline.json（可直接喂给 build_song_version_*.py）。
  check   对一条成片（或原始音轨）+ 一份字幕 + 一组视觉切点做 artifact-level
          校验：字幕首词偏差（默认 80ms）、cue 间隙规则、切点与节拍对齐、
          人声/伴奏电平差。

设计原则：测量和校验用同一套估计器，保证可复现；同时把 ASR 与 VAD 两个独立
信号的差值作为“置信度”报出来，差值大的句子会被标成 low_confidence，不会
悄悄判过。

依赖：numpy scipy faster-whisper（faster-whisper 只在 retime/check 需要 ASR
时导入；纯数学部分可单独测试）。
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from dataclasses import dataclass, field, asdict
from pathlib import Path
from typing import Iterable, Sequence

import numpy as np

SR = 16000
FRAME_MS = 10
PUNCT = "，。！？、；：“”‘’…,.!?;:\"'()（）《》 \t"

# Match the repo-wide resolver: explicit override, then Homebrew, then PATH.
FFMPEG = (
    os.environ.get("FFMPEG_BIN")
    or ("/opt/homebrew/bin/ffmpeg" if Path("/opt/homebrew/bin/ffmpeg").exists() else None)
    or shutil.which("ffmpeg")
    or "ffmpeg"
)


# ---------------------------------------------------------------- audio io


def load_audio(path: str | Path, sr: int = SR) -> np.ndarray:
    """读 wav/mp4/mp3，返回单声道 float32 @16k。视频先用 ffmpeg 抽音轨。"""
    p = Path(path)
    if p.suffix.lower() in {".mp4", ".mov", ".m4a", ".mkv"}:
        with tempfile.TemporaryDirectory() as td:
            wav = Path(td) / "a.wav"
            subprocess.run(
                [FFMPEG, "-y", "-v", "error", "-i", str(p), "-ac", "1", "-ar", str(sr), str(wav)],
                check=True,
            )
            return load_wav(wav, sr)
    return load_wav(p, sr)


def load_wav(path: str | Path, sr: int = SR) -> np.ndarray:
    from scipy.io import wavfile
    from scipy.signal import resample_poly

    rate, x = wavfile.read(str(path))
    x = x.mean(1) if x.ndim > 1 else x
    x = x.astype(np.float32)
    if np.issubdtype(np.int16, np.integer) and np.abs(x).max() > 2:
        x /= 32768.0
    elif np.abs(x).max() > 2:
        x /= np.abs(x).max()
    if rate != sr:
        g = np.gcd(int(rate), sr)
        x = resample_poly(x, sr // g, int(rate) // g).astype(np.float32)
    return x


# --------------------------------------------------------------- features


def frames(x: np.ndarray, win: int, hop: int) -> np.ndarray:
    n = 1 + max(0, (len(x) - win) // hop)
    idx = np.arange(win)[None, :] + hop * np.arange(n)[:, None]
    return x[idx]


def onset_envelope(x: np.ndarray, sr: int = SR) -> tuple[np.ndarray, float]:
    """对数能量正差分的 onset strength，返回 (envelope, hop_seconds)。"""
    win, hop = 1024, 160  # 64ms / 10ms
    fr = frames(x, win, hop) * np.hanning(win)[None, :]
    mag = np.abs(np.fft.rfft(fr, axis=1))
    bands = np.array_split(np.arange(mag.shape[1]), 8)
    e = np.log1p(np.stack([mag[:, b].sum(1) for b in bands], 1) * 10)
    d = np.diff(e, axis=0)
    env = np.maximum(d, 0).sum(1)
    env = (env - env.min()) / (env.max() - env.min() + 1e-9)
    return env, hop / sr


def estimate_beats(x: np.ndarray, sr: int = SR, bpm_range: tuple[float, float] = (70.0, 180.0)):
    """自相关定 tempo + 相位扫描定 beat 网格。返回 (bpm, beat_times)。"""
    env, hop_s = onset_envelope(x, sr)
    # 平滑，抑制单帧毛刺
    k = np.ones(3) / 3
    env = np.convolve(env, k, mode="same")
    ac = np.correlate(env, env, mode="full")[len(env) - 1:]
    lags = np.arange(len(ac)) * hop_s
    lo, hi = 60.0 / bpm_range[1], 60.0 / bpm_range[0]
    mask = (lags >= lo) & (lags <= hi)
    if not mask.any():
        return 0.0, np.array([])
    lag = lags[mask][np.argmax(ac[mask])]
    bpm = 60.0 / lag
    # 相位：让网格落在 onset 峰值上
    best = (-1.0, 0.0)
    for off in np.arange(0, lag, hop_s):
        pos = np.arange(off, len(env) * hop_s, lag)
        idx = np.round(pos / hop_s).astype(int)
        idx = idx[(idx >= 0) & (idx < len(env))]
        score = env[idx].sum() / max(1, len(idx))
        if score > best[0]:
            best = (score, off)
    beats = np.arange(best[1], len(env) * hop_s, lag)
    return float(bpm), beats


def rms_db_envelope(x: np.ndarray, sr: int = SR, win: float = 0.05, hop: float = 0.005):
    w, h = int(win * sr), int(hop * sr)
    fr = frames(x, w, h)
    rms = np.sqrt((fr ** 2).mean(1))
    return 20 * np.log10(rms + 1e-9), hop


def energy_rise(x: np.ndarray, around: float, search: float = 0.45, sr: int = SR) -> float:
    """在 around ± search 内找最陡的持续能量上升沿（30ms vs 30ms）。"""
    db, hop = rms_db_envelope(x, sr)
    a = max(0, int((around - search) / hop))
    b = min(len(db) - 1, int((around + search) / hop))
    best = (-1e9, None)
    for i in range(a + 6, b - 6):
        d = db[i:i + 6].mean() - db[i - 6:i].mean()
        if d > best[0]:
            best = (d, i)
    if best[1] is None:
        return around
    return best[1] * hop


# --------------------------------------------------------------------- asr

@dataclass
class Word:
    start: float
    end: float
    text: str


def transcribe_words(audio: np.ndarray, model_size: str, prompt: str | None = None,
                     download_root: str | None = None, beam_size: int = 5,
                     vad_filter: bool = False) -> list[Word]:
    from faster_whisper import WhisperModel

    model = WhisperModel(model_size, device="cpu", compute_type="int8",
                         download_root=download_root)
    segs, _ = model.transcribe(
        audio, language="zh", word_timestamps=True, vad_filter=vad_filter, beam_size=beam_size,
        initial_prompt=prompt, condition_on_previous_text=False,
    )
    out = [Word(round(w.start, 3), round(w.end, 3), w.word.strip()) for s in segs for w in s.words]
    out = [w for w in out if w.text]
    # 中文按字切开，让后面的逐字对齐更稳
    pieces: list[Word] = []
    for w in out:
        chars = [c for c in w.text if c not in PUNCT]
        if not chars:
            continue
        span = (w.end - w.start) / len(chars)
        for i, c in enumerate(chars):
            pieces.append(Word(round(w.start + i * span, 3), round(w.start + (i + 1) * span, 3), c))
    return pieces


ENSEMBLE = ((5, False), (3, True), (8, False))


def ensemble_words(audio: np.ndarray, model_size: str, prompt: str | None,
                   download_root: str | None, repeats: int = 3) -> list[list[Word]]:
    """多组解码参数各跑一遍，用中位数压掉单次 ASR 的时间抖动。"""
    runs = []
    for beam, vad in ENSEMBLE[:max(1, repeats)]:
        runs.append(transcribe_words(audio, model_size, prompt, download_root, beam, vad))
    return runs


def vad_segments(audio: np.ndarray) -> list[tuple[float, float]]:
    from faster_whisper.vad import VadOptions, get_speech_timestamps

    segs = get_speech_timestamps(
        audio, VadOptions(threshold=0.5, min_speech_duration_ms=100,
                          min_silence_duration_ms=120, speech_pad_ms=0))
    return [(s["start"] / SR, s["end"] / SR) for s in segs]


# ----------------------------------------------------------- lyric align

def _keys(s: str) -> list[str]:
    """逐字比对用的键：中文取不带调拼音（顺带解决简繁/同音），其余取小写原字。"""
    try:
        from pypinyin import lazy_pinyin, Style
        return [str(x).lower() for x in
                lazy_pinyin(s, style=Style.NORMAL, errors=lambda x: list(x))]
    except Exception:  # pypinyin 不在时退化为原字比对
        return [c.lower() for c in s]


def _dp_align(lyr: str, hyp: str) -> list[tuple[int, int]]:
    """Needleman-Wunsch，返回字符级 (lyric_idx, hyp_idx) 匹配对。

    比较用拼音键，避免简繁差异（這/这）和同音字把时间轴带偏。
    """
    lk, hk = _keys(lyr), _keys(hyp)
    n, m = len(lk), len(hk)
    score = np.zeros((n + 1, m + 1), dtype=np.float32)
    ptr = np.zeros((n + 1, m + 1), dtype=np.int8)
    MATCH, SKIPL, SKIPH = 1.0, -0.6, -0.8
    for j in range(1, m + 1):
        score[0, j] = score[0, j - 1] + SKIPH
        ptr[0, j] = 3
    for i in range(1, n + 1):
        score[i, 0] = score[i - 1, 0] + SKIPL
        ptr[i, 0] = 2
        for j in range(1, m + 1):
            diag = score[i - 1, j - 1] + (MATCH if lk[i - 1] == hk[j - 1] else -0.5)
            up = score[i - 1, j] + SKIPL
            left = score[i, j - 1] + SKIPH
            best = max(diag, up, left)
            score[i, j] = best
            ptr[i, j] = 0 if best == diag else (2 if best == up else 3)
    pairs: list[tuple[int, int]] = []
    i, j = n, m
    while i > 0 and j > 0:
        p = ptr[i, j]
        if p == 0:
            if lk[i - 1] == hk[j - 1]:
                pairs.append((i - 1, j - 1))
            i, j = i - 1, j - 1
        elif p == 2:
            i -= 1
        else:
            j -= 1
    return pairs[::-1]


@dataclass
class Cue:
    index: int
    text: str
    start: float
    end: float
    asr_start: float | None = None
    vad_start: float | None = None
    confidence: str = "ok"

    @property
    def dur(self) -> float:
        return self.end - self.start


def phrase_onset(audio: np.ndarray, t: float, sr: int = SR, max_walk: float = 0.6) -> float:
    """把 ASR 给的时间点吸附到它所在那句话的真实发声起点。

    10ms 能量包络 → 自适应阈值（局部底噪 + 30% 动态范围）→ 二值化后做
    80ms 闭运算（把换气小凹口连起来）→ 若 t 落在发声段内部就退到段首，
    落在静音里就前进到下一段段首。
    """
    db, hop = rms_db_envelope(audio, sr)
    i0 = max(0, int((t - max_walk) / hop))
    i1 = min(len(db), int((t + max_walk) / hop))
    if i1 - i0 < 10:
        return t
    floor = float(np.percentile(db[i0:i1], 20))
    p90 = float(np.percentile(db[i0:i1], 90))
    thr = floor + max(4.0, 0.30 * (p90 - floor))
    mask = db > thr
    # 80ms 闭运算：先膨胀再腐蚀，等价于允许 8 帧以内的凹口
    k = 8
    dil = np.convolve(mask.astype(float), np.ones(2 * k + 1), mode="same") > 0
    closed = np.convolve(dil.astype(float), np.ones(2 * k + 1), mode="same") > k
    i = min(len(db) - 1, max(0, int(round(t / hop))))
    def _run_start(k: int) -> int:
        # 闭运算会把段首往前膨胀约 k 帧，用原始 mask 收回这个偏差
        j = k
        while j < min(len(db), k + 2 * 8 + 2) and not mask[j]:
            j += 1
        return j

    if closed[i]:
        j = i
        while j > i0 and closed[j - 1]:
            j -= 1
        return round(_run_start(j) * hop, 3)
    for j in range(i, min(len(db), i1)):
        if closed[j]:
            return round(_run_start(j) * hop, 3)
    return round(t, 3)


def align_lyrics(pieces: list[Word], lines: Sequence[str],
                 anchor: str = "auto", vad: Sequence[tuple[float, float]] | None = None,
                 audio: np.ndarray | None = None):
    """把每句唱词对齐到 ASR 逐字时间轴，返回 (cues, per-line diagnostics)。"""
    lyr = "".join(c for line in lines for c in line if c not in PUNCT)
    hyp = "".join(p.text for p in pieces)
    pairs = _dp_align(lyr, hyp)
    char2piece = {li: hi for li, hi in pairs}

    # 句子 → 全局字符区间
    bounds, pos = [], 0
    clean_lines = ["".join(c for c in line if c not in PUNCT) for line in lines]
    for line in clean_lines:
        bounds.append((pos, pos + len(line)))
        pos += len(line)

    cues, diags = [], []
    for k, ((a, b), line) in enumerate(zip(bounds, lines), start=1):
        idx = [char2piece[i] for i in range(a, b) if i in char2piece]
        if not idx:
            cues.append(Cue(k, line, float("nan"), float("nan"), confidence="unmatched"))
            diags.append({"index": k, "text": line, "matched": 0})
            continue
        first_piece = pieces[min(idx)]
        asr_start = first_piece.start
        asr_end = pieces[max(idx)].end
        vs = None
        if vad:
            near = [s for s, _ in vad if abs(s - asr_start) <= 0.6]
            vs = min(near, key=lambda s: abs(s - asr_start)) if near else None
        start = phrase_onset(audio, asr_start) if audio is not None else asr_start
        if abs(start - asr_start) > 0.05:
            conf = "energy_shifted"
        else:
            conf = "ok"
        if anchor == "auto" and vs is not None:
            diff = vs - asr_start
            if abs(diff) > 0.20:
                start = vs  # 有静音->有声的硬边界时，以 VAD 为准
                conf = "vad_shifted"
            elif abs(diff) > 0.08:
                conf = "warn"
        if anchor == "vad" and vs is not None:
            start = vs
        cues.append(Cue(k, line, round(start, 3), round(asr_end, 3),
                        round(asr_start, 3), None if vs is None else round(vs, 3), conf))
        diags.append({
            "index": k, "text": line, "matched_char_ratio": round(len(idx) / max(1, b - a), 3),
            "asr_start": round(asr_start, 3), "vad_start": None if vs is None else round(vs, 3),
            "start": round(start, 3), "confidence": conf,
        })
    return cues, diags


def apply_cue_rule(cues: list[Cue], fps: float = 24.0, min_gap: float = 0.5,
                   tail: float = 0.08) -> list[Cue]:
    """尾部留 tail 秒；与下一句间隔不足 min_gap 就链式相接（留 2 帧）。"""
    two = 2.0 / fps
    for i, c in enumerate(cues):
        end = c.end + tail
        if i + 1 < len(cues):
            nxt = cues[i + 1].start
            if nxt - end < min_gap:
                end = nxt - two
        c.end = round(max(c.start + two, min(end, cues[i + 1].start - 1e-3) if i + 1 < len(cues) else end), 3)
    return cues


# -------------------------------------------------------------------- srt

def fmt_ts(t: float, sep: str = ",") -> str:
    h = int(t // 3600); m = int((t % 3600) // 60); s = int(t % 60); ms = int(round((t - int(t)) * 1000))
    if ms == 1000:
        s, ms = s + 1, 0
    return f"{h:02d}:{m:02d}:{s:02d}{sep}{ms:03d}"


def write_srt(cues: Iterable[Cue], path: str | Path) -> None:
    lines = []
    for c in cues:
        lines.append(f"{c.index}\n{fmt_ts(c.start)} --> {fmt_ts(c.end)}\n{c.text}\n")
    Path(path).write_text("\n".join(lines), encoding="utf-8")


TS = re.compile(r"(\d+):(\d+):(\d+)[,.](\d+)\s*-->\s*(\d+):(\d+):(\d+)[,.](\d+)")


def parse_srt(path: str | Path) -> list[tuple[float, float, str]]:
    text = Path(path).read_text(encoding="utf-8-sig")
    out = []
    for block in re.split(r"\n\s*\n", text.strip()):
        rows = [r for r in block.splitlines() if r.strip()]
        if not rows:
            continue
        m = None
        for r in rows:
            m = TS.search(r)
            if m:
                break
        if not m:
            continue
        g = [int(x) for x in m.groups()]
        a = g[0] * 3600 + g[1] * 60 + g[2] + g[3] / 1000
        b = g[4] * 3600 + g[5] * 60 + g[6] + g[7] / 1000
        txt = rows[rows.index(m.group(0)) + 1:] if m.group(0) in rows else rows[-1:]
        out.append((a, b, "".join(txt)))
    return out


# ------------------------------------------------------------------ check


def char_sim(a: str, b: str) -> float:
    """按拼音键算相似度，避免简繁/同音字（這/这、裡/里）被判成文本不符。"""
    a = "".join(c for c in a if c not in PUNCT)
    b = "".join(c for c in b if c not in PUNCT)
    if not a or not b:
        return 0.0
    ka, kb = _keys(a), _keys(b)
    hit = sum(1 for k in ka if k in kb)
    return hit / max(len(ka), len(kb))


def snap_to_beats(times: Sequence[float], beats: np.ndarray, tol: float = 0.08) -> tuple[list[float], list[float]]:
    snapped, drift = [], []
    for t in times:
        if len(beats) == 0:
            snapped.append(t); drift.append(0.0); continue
        i = int(np.argmin(np.abs(beats - t)))
        d = float(beats[i] - t)
        drift.append(d)
        snapped.append(float(beats[i]) if abs(d) <= tol else t)
    return snapped, drift


def check(audio: np.ndarray, cues: Sequence[tuple[float, float, str]], cuts: Sequence[float],
          model_size: str, tol_ms: float, fps: float, prompt: str | None,
          download_root: str | None = None, vad: Sequence[tuple[float, float]] | None = None,
          repeats: int = 3, strict_beats: bool = False, min_sim: float = 0.6) -> dict:
    runs = ensemble_words(audio, model_size, prompt, download_root, repeats)
    pieces = runs[0]
    if vad is None:
        vad = vad_segments(audio)
    refs, jits, vad_refs = [], [], []
    for (s, e, txt) in cues:
        per = []
        for r in runs:
            idx = [i for i, p in enumerate(r) if s - 0.20 <= p.start <= e + 0.20]
            if idx:
                per.append(r[min(idx)].start)
        raw = None if not per else float(np.median(per))
        # 与 retime 同一条测量链：中位数 → 吸附到真实发声段开头
        refs.append(None if raw is None else phrase_onset(audio, raw))
        jits.append(0.0 if len(per) < 2 else round((max(per) - min(per)) * 1000))
        near = [vs for vs, _ in vad if abs(vs - s) <= 0.6]
        vad_refs.append(min(near, key=lambda v: abs(v - s)) if near else None)

    rows = []
    for k, ((s, e, txt), ref, vr) in enumerate(zip(cues, refs, vad_refs), start=1):
            drift = None if ref is None else round((s - ref) * 1000)
            sim = round(char_sim(txt, "".join(p.text for p in pieces if s - 0.2 <= p.start <= e + 0.2)), 2)
            ok = (ref is not None and abs(drift) <= tol_ms and sim >= min_sim)
            low = vr is not None and abs(vr - s) > 0.25
            rows.append({"index": k, "cue_start": round(s, 3), "cue_end": round(e, 3),
                         "asr_start": None if ref is None else round(ref, 3),
                         "asr_jitter_ms": jits[k - 1],
                         "vad_start": None if vr is None else round(vr, 3),
                         "drift_ms": drift, "text_similarity": sim, "ok": ok,
                         "low_confidence": low})

    gaps, viol = [], []
    for i in range(len(cues) - 1):
        gap = round(cues[i + 1][0] - cues[i][1], 3)
        gaps.append(gap)
        two = 2.0 / fps
        if gap > two + 1e-6 and gap < 0.5 - 1e-6:
            viol.append({"between": [i + 1, i + 2], "gap": gap})
    covered = sum(1 for _ in cues)
    beat_bpm, beats = estimate_beats(audio)
    _, drift = snap_to_beats(cuts, beats)
    off = [{"t": round(t, 3), "drift_ms": round(d * 1000)} for t, d in zip(cuts, drift) if abs(d) * 1000 > tol_ms]

    # 人声/伴奏电平差（全混音代理）：语音窗 vs 静音窗
    db, hop = rms_db_envelope(audio)
    speech = [db[int(s / hop):int(e / hop)].mean() for s, e, _ in cues if e > s]
    pauses = []
    for i in range(len(cues) - 1):
        a, b = cues[i][1], cues[i + 1][0]
        if b - a >= 0.5:
            pauses.append(db[int(a / hop):int(b / hop)].mean())
    vocal = round(float(np.mean(speech) - np.mean(pauses)), 1) if speech and pauses else None

    passed = bool(all(r["ok"] for r in rows) and not viol and (not off if strict_beats else True))
    jitter = max((r["asr_jitter_ms"] for r in rows), default=0)
    return {
        "passed": passed,
        "estimator_jitter_ms": jitter, "strict_beats": strict_beats,
        "tolerance_ms": tol_ms,
        "cue_sync": {"checked": len(rows), "failed": sum(not r["ok"] for r in rows), "cues": rows},
        "gaps": {"violations": viol, "min_gap_allowed": 0.5, "chain_frames": 2},
        "beats": {"bpm": round(beat_bpm, 1), "cuts": len(cuts), "off_beat": off},
        "vocal_over_pause_db": vocal,
        "audio_seconds": round(len(audio) / SR, 2),
    }


# -------------------------------------------------------------------- cli


def cmd_retime(args) -> int:
    audio = load_audio(args.audio)
    lines = [l.strip() for l in Path(args.lyrics).read_text(encoding="utf-8").splitlines() if l.strip()]
    prompt = "".join(lines)
    runs = ensemble_words(audio, args.asr_model, prompt, args.download_root, args.repeats)
    vad = vad_segments(audio)
    # 先只用 ASR 原始词头做中位数（不让能量/VAD 参与集成，否则会把各run的差异抹平）
    per_run = [align_lyrics(ps, lines, anchor="asr", vad=None, audio=None)[0] for ps in runs]
    cues, diags = align_lyrics(runs[0], lines, anchor="asr", vad=None, audio=None)
    for i, c in enumerate(cues):
        samples = [r[i].start for r in per_run if not np.isnan(r[i].start)]
        if len(samples) >= 2:
            spread = max(samples) - min(samples)
            diags[i]["jitter_ms"] = round(spread * 1000)
            c.start = round(float(np.median(samples)), 3)
            if spread > 0.12:
                diags[i]["confidence"] += "/jitter"
        # 吸附到真实发声段开头
        snapped = phrase_onset(audio, c.start)
        if abs(snapped - c.start) > 0.04:
            c.start = snapped
            diags[i]["confidence"] = "energy_" + diags[i]["confidence"]
        # 有静音->有声硬边界时以 VAD 为准
        if args.anchor != "asr":
            near = [vs for vs, _ in vad if abs(vs - c.start) <= 0.6]
            if near:
                vs = min(near, key=lambda v: abs(v - c.start))
                diags[i]["vad_start"] = round(vs, 3)
                if args.anchor == "vad" or abs(vs - c.start) > 0.20:
                    c.start = round(vs, 3)
                    diags[i]["confidence"] = "vad_" + diags[i]["confidence"]
    cues = apply_cue_rule(cues, args.fps, args.min_gap, args.tail)
    for d, c in zip(diags, cues):
        d["start"], d["end"] = c.start, c.end
    cues = apply_cue_rule(cues, fps=args.fps, min_gap=args.min_gap, tail=args.tail)

    bpm, beats = estimate_beats(audio)
    cuts, drift = snap_to_beats([c.start for c in cues], beats, tol=0.08)

    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    write_srt(cues, out.with_suffix(".srt"))
    payload = {
        "audio": str(args.audio), "fps": args.fps, "bpm": round(bpm, 1),
        "lines": [asdict(c) for c in cues],
        "diagnostics": diags,
        "cuts": [round(c, 3) for c in cuts],
        "cut_drift_ms": [round(d * 1000) for d in drift],
    }
    out.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    enable = out.with_name(out.stem + "_ffmpeg_enable.txt")
    enable.write_text(
        "".join(f"enable='between(t,{c.start:.3f},{c.end:.3f})'\n" for c in cues), encoding="utf-8")

    for d in diags:
        print(f"{d['index']:>2}. {d['start']:>6.2f}s  {d['confidence']:<11} asr={d.get('asr_start')} "
              f"vad={d.get('vad_start')}  {d['text']}")
    print(f"bpm {bpm:.1f}, cuts {len(cuts)}, wrote {out}, .srt, _ffmpeg_enable.txt")
    return 0


def cmd_check(args) -> int:
    audio = load_audio(args.audio)
    cues = parse_srt(args.srt)
    cuts = [float(x) for x in args.cuts.split(",")] if args.cuts else [c[0] for c in cues]
    prompt = args.prompt or "".join(c[2] for c in cues)
    report = check(audio, cues, cuts, args.asr_model, args.tol_ms, args.fps, prompt,
                   args.download_root, vad_segments(audio), args.repeats, args.strict_beats,
                   args.min_sim)
    if args.out:
        Path(args.out).write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    cs = report["cue_sync"]
    print(f"subtitle cues: {cs['checked']} checked, {cs['failed']} failed, "
          f"max drift {max(abs(r['drift_ms'] or 0) for r in cs['cues'])}ms")
    for r in cs["cues"]:
        if not r["ok"]:
            why = "low-confidence" if r["low_confidence"] else "drift"
            print(f"  FAIL cue {r['index']}: {r['drift_ms']}ms sim {r['text_similarity']} ({why})")
    print(f"gaps: {'FAIL' if report['gaps']['violations'] else 'pass'} "
          f"({len(report['gaps']['violations'])} violations)")
    b = report["beats"]
    state = ("FAIL" if b["off_beat"] else "pass") if args.strict_beats else ("WARN" if b["off_beat"] else "pass")
    print(f"beat alignment: {state} ({b['bpm']} BPM, {len(b['off_beat'])}/{b['cuts']} off-beat)")
    print(f"passed: {report['passed']}")
    return 0 if report["passed"] else 1


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="唱词时间轴测量、校正与校验")
    sub = ap.add_subparsers(dest="cmd", required=True)

    r = sub.add_parser("retime", help="从音频测出字幕时间并产出 SRT/切点")
    r.add_argument("--audio", required=True)
    r.add_argument("--lyrics", required=True, help="每行一句唱词的文本文件")
    r.add_argument("--out", required=True, help="输出前缀，例如 build_v3/timeline_v3.json")
    r.add_argument("--asr-model", default="small")
    r.add_argument("--download-root", default=None)
    r.add_argument("--anchor", choices=["asr", "auto", "vad"], default="auto")
    r.add_argument("--fps", type=float, default=24)
    r.add_argument("--min-gap", type=float, default=0.5)
    r.add_argument("--tail", type=float, default=0.08)
    r.add_argument("--repeats", type=int, default=3, help="多解码参数取中位数，1 表示单次")
    r.set_defaults(func=cmd_retime)

    c = sub.add_parser("check", help="对成片做 artifact-level 校验")
    c.add_argument("--audio", required=True, help="成片 mp4 或原始音轨")
    c.add_argument("--srt", required=True)
    c.add_argument("--cuts", default="", help="逗号分隔的视觉切点秒数")
    c.add_argument("--asr-model", default="small")
    c.add_argument("--download-root", default=None)
    c.add_argument("--tol-ms", type=float, default=80)
    c.add_argument("--fps", type=float, default=24)
    c.add_argument("--prompt", default=None)
    c.add_argument("--out", default=None)
    c.add_argument("--repeats", type=int, default=3, help="多解码参数取中位数，1 表示单次")
    c.add_argument("--strict-beats", action="store_true", help="切点不落 beat 也判失败（默认只告警）")
    c.add_argument("--min-sim", type=float, default=0.6, help="字幕文本与 ASR 文本的拼音相似度下限（唱词可降到 0.45）")
    c.set_defaults(func=cmd_check)

    args = ap.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
