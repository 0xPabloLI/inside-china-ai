"""Tests for competitor-vlm-worker engine videoInput dispatch."""

import importlib.util
from pathlib import Path

MODULE_PATH = Path(__file__).resolve().parents[1] / "lib" / "competitor-vlm-worker.py"
SPEC = importlib.util.spec_from_file_location("competitor_vlm_worker", MODULE_PATH)
worker = importlib.util.module_from_spec(SPEC)
assert SPEC.loader is not None
SPEC.loader.exec_module(worker)


def test_default_config_uses_frames_engine():
    engine, _model = worker.resolve_engine_and_model()
    assert worker.va.video_input_for(engine) == worker.va.VIDEO_INPUT_FRAMES


def test_frames_engine_extracts_images_not_native_video(monkeypatch):
    calls = {}

    monkeypatch.setattr(
        worker.va, "video_input_for",
        lambda engine: worker.va.VIDEO_INPUT_FRAMES,
    )
    monkeypatch.setattr(
        worker.va, "_extract_minicpm_frames",
        lambda processor, path, fps, max_frames: (
            ["frame0.jpg", "frame1.jpg"], {"frameCount": 2},
        ),
    )
    monkeypatch.setattr(
        worker.va, "generate_response",
        lambda model, processor, engine=None, image_paths=None,
        prompt_text=None, video_path=None, max_tokens=None: (
            calls.update({
                "engine": engine,
                "image_paths": image_paths,
                "video_path": video_path,
                "prompt_text": prompt_text,
                "max_tokens": max_tokens,
            }) or "raw"
        ),
    )

    text = worker.generate_video_text(
        "model", "processor", "minicpm", "/tmp/clip.mp4", "PROMPT", 6000,
    )

    assert text == "raw"
    assert calls == {
        "engine": "minicpm",
        "image_paths": ["frame0.jpg", "frame1.jpg"],
        "video_path": None,
        "prompt_text": "PROMPT",
        "max_tokens": 6000,
    }


def test_native_engine_keeps_video_path(monkeypatch):
    calls = {}

    monkeypatch.setattr(
        worker.va, "video_input_for",
        lambda engine: worker.va.VIDEO_INPUT_NATIVE,
    )

    def fail_extract(*_args, **_kwargs):
        raise AssertionError("native engine must not extract frames")

    monkeypatch.setattr(worker.va, "_extract_minicpm_frames", fail_extract)
    monkeypatch.setattr(
        worker.va, "generate_response",
        lambda model, processor, engine=None, image_paths=None,
        prompt_text=None, video_path=None, max_tokens=None: (
            calls.update({
                "engine": engine,
                "image_paths": image_paths,
                "video_path": video_path,
                "max_tokens": max_tokens,
            }) or "raw"
        ),
    )

    text = worker.generate_video_text(
        "model", "processor", "qwen3-vl-moe", "/tmp/clip.mp4", "PROMPT", 6000,
    )

    assert text == "raw"
    assert calls == {
        "engine": "qwen3-vl-moe",
        "image_paths": None,
        "video_path": "/tmp/clip.mp4",
        "max_tokens": 6000,
    }
