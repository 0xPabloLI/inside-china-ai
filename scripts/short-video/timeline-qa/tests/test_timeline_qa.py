"""timeline_qa 的纯数学单测：不依赖 faster-whisper / pypinyin 也能跑。"""
import sys
import tempfile
from pathlib import Path

import numpy as np
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import timeline_qa as tq  # noqa: E402


def test_fmt_ts_rounding():
    assert tq.fmt_ts(0) == "00:00:00,000"
    assert tq.fmt_ts(12.3456) == "00:00:12,346"
    assert tq.fmt_ts(3661.5) == "01:01:01,500"


def test_srt_roundtrip():
    cues = [tq.Cue(1, "第一句", 1.0, 2.5), tq.Cue(2, "第二句", 3.0, 4.25)]
    with tempfile.TemporaryDirectory() as td:
        p = Path(td) / "a.srt"
        tq.write_srt(cues, p)
        back = tq.parse_srt(p)
    assert len(back) == 2
    assert back[0][0] == pytest.approx(1.0) and back[1][1] == pytest.approx(4.25)
    assert "第一句" in back[0][2]


def test_cue_rule_chains_small_gaps_and_keeps_big_ones():
    cues = [tq.Cue(1, "a", 0.0, 1.0), tq.Cue(2, "b", 1.2, 2.0), tq.Cue(3, "c", 3.0, 3.5)]
    out = tq.apply_cue_rule(cues, fps=24, min_gap=0.5, tail=0.08)
    # 1.0 → 1.2 只有 0.2s，必须链式接到 1.2 - 2/24
    assert out[0].end == pytest.approx(1.2 - 2 / 24, abs=1e-3)
    # 2.0 → 3.0 有 1s，保留自然结尾 + tail
    assert out[1].end == pytest.approx(2.08, abs=1e-3)


def _click_track(bpm=120, seconds=8.0, sr=tq.SR):
    n = int(seconds * sr)
    x = np.zeros(n, dtype=np.float32)
    step = int(sr * 60 / bpm)
    for i in range(0, n, step):
        x[i:i + 40] = 1.0
    return x


def test_beat_tracker_finds_tempo():
    x = _click_track(bpm=120)
    bpm, beats = tq.estimate_beats(x)
    assert 116 <= bpm <= 124
    assert len(beats) >= 10


def test_phrase_onset_jumps_from_silence():
    sr = tq.SR
    x = np.zeros(3 * sr, dtype=np.float32)
    x[int(2.0 * sr):] = 0.5 * np.sin(2 * np.pi * 220 * np.arange(len(x) - int(2.0 * sr)) / sr)
    assert tq.phrase_onset(x, 1.4, max_walk=0.8) == pytest.approx(2.0, abs=0.06)


def test_pinyin_similarity_ignores_traditional_mix():
    try:
        import pypinyin  # noqa: F401
    except ImportError:
        pytest.skip("pypinyin 未安装")
    assert tq.char_sim("夜里，货轮把深圳运往世界", "夜裡貨輪把深圳運往世界") >= 0.95
    assert tq.char_sim("这就是深圳", "這就") < 0.9
