"""Unit tests for the 2C-5 batch VLM text worker (#1711).

The worker's model path is a local-only MLX call; these tests exercise the
JSON contract, the placeholder cleanup and every degraded branch without
loading Qwen3-VL.
"""
from __future__ import annotations

import importlib.util
import io
import json
import sys
import types
from pathlib import Path

import pytest

MODULE_PATH = Path(__file__).resolve().parents[1] / "lib" / "vertical-vlm-text.py"
SPEC = importlib.util.spec_from_file_location("vertical_vlm_text", MODULE_PATH)
worker = importlib.util.module_from_spec(SPEC)
assert SPEC.loader is not None
SPEC.loader.exec_module(worker)


def test_parse_payload_strips_fence_and_normalizes_flags():
    parsed = worker.parse_payload(
        '```json\n{"transcription": "SHOP NOW", "language": "EN", '
        '"burned_in_captions": true, "ad_copy": 1}\n```'
    )
    assert parsed == {
        "transcription": "SHOP NOW",
        "language": "en",
        "burned_in_captions": "yes",
        "ad_copy": "yes",
    }


def test_parse_payload_treats_placeholder_as_no_text():
    parsed = worker.parse_payload(
        '{"transcription": "...", "language": "zh", '
        '"burned_in_captions": "yes", "ad_copy": "yes"}'
    )
    assert parsed["transcription"] == ""
    assert parsed["language"] == "none"
    assert parsed["burned_in_captions"] == "yes"


def test_parse_payload_maps_unknown_language_to_other():
    parsed = worker.parse_payload(
        '{"transcription": "Bonjour", "language": "fr", "burned_in_captions": "no"}'
    )
    assert parsed["language"] == "other"
    assert parsed["ad_copy"] == "no"


def test_parse_payload_rejects_invalid_json():
    with pytest.raises(json.JSONDecodeError):
        worker.parse_payload("not json")


def test_engine_and_default_model_come_from_repo_config():
    assert worker.engine_name() == "qwen3-vl-moe"
    model = worker.default_model()
    assert model
    assert not model.startswith("~")


def _run(monkeypatch, capsys, stdin_text, fake_module):
    monkeypatch.setattr(sys, "argv", ["vertical-vlm-text.py"])
    monkeypatch.setattr(sys, "stdin", io.StringIO(stdin_text))
    monkeypatch.setitem(sys.modules, "vlm_analyzer", fake_module)
    assert worker.main() == 0
    return [json.loads(line) for line in capsys.readouterr().out.splitlines() if line.strip()]


def _fake_analyzer(response):
    module = types.ModuleType("vlm_analyzer")
    module.load_model = lambda _model: ("model", "processor")
    module.generate_response = lambda *_args, **_kwargs: response
    return module


def test_main_handles_bad_request_missing_image_and_success(monkeypatch, capsys, tmp_path):
    image = tmp_path / "frame.jpg"
    image.write_bytes(b"fake")
    fake = _fake_analyzer(
        '{"transcription": "机器人打工不", "language": "zh", '
        '"burned_in_captions": "yes", "ad_copy": "no"}'
    )
    rows = _run(
        monkeypatch,
        capsys,
        f'not-json\n{{"id": "missing", "image": "/no/such.jpg"}}\n'
        f'{{"id": "ok", "image": "{image}"}}\n',
        fake,
    )
    assert [row["ok"] for row in rows] == [False, False, True]
    assert rows[0]["id"] is None and "bad request" in rows[0]["error"]
    assert rows[1]["id"] == "missing" and "missing image" in rows[1]["error"]
    assert rows[2]["id"] == "ok"
    assert rows[2]["transcription"] == "机器人打工不"
    assert rows[2]["language"] == "zh"
    assert rows[2]["engine"] == "qwen3-vl-moe"


def test_main_returns_zero_without_requests(monkeypatch, capsys):
    assert _run(monkeypatch, capsys, "\n", _fake_analyzer("{}")) == []


def test_main_reports_model_load_failure(monkeypatch, capsys, tmp_path):
    image = tmp_path / "frame.jpg"
    image.write_bytes(b"fake")
    fake = types.ModuleType("vlm_analyzer")

    def fail(_model):
        raise RuntimeError("weights missing")

    fake.load_model = fail
    fake.generate_response = lambda *_args, **_kwargs: "{}"
    rows = _run(monkeypatch, capsys, f'{{"id": "a", "image": "{image}"}}\n', fake)
    assert rows[0]["ok"] is False
    assert "model load failed" in rows[0]["error"]
    assert "weights missing" in rows[0]["error"]


def test_main_reports_per_request_failure(monkeypatch, capsys, tmp_path):
    image = tmp_path / "frame.jpg"
    image.write_bytes(b"fake")
    fake = _fake_analyzer("{}")

    def fail(*_args, **_kwargs):
        raise RuntimeError("decode boom")

    fake.generate_response = fail
    rows = _run(monkeypatch, capsys, f'{{"id": "a", "image": "{image}"}}\n', fake)
    assert rows[0]["ok"] is False
    assert "decode boom" in rows[0]["error"]
