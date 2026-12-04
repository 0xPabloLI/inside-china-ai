#!/usr/bin/env python3
"""vertical-vlm-text.py — batch VLM text probe for the 2C vertical pool (#1711 2C-5).

Reads JSON lines from stdin: {"id": "...", "image": "/abs/path.jpg"}
Writes one JSON line per request:

  {"id": "...", "ok": true, "engine": "qwen3-vl-moe",
   "transcription": "...", "language": "en|zh|mixed|other|none",
   "burned_in_captions": "yes|no", "ad_copy": "yes|no", "raw": "..."}

Uses the repository's existing local VLM stack (`vlm_analyzer.load_model` /
`generate_response`, engine declared in `vlm-model.json`) — no third-party API.
The model is loaded once for the whole batch; a batch of 42 images amortizes
the ~11s load. This is the sampling leg: OCR catches most text cheaply, VLM
catches stylized/CJK text that Vision misses.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

PROMPT = """Transcribe every visible text element in this vertical video frame, preserving line breaks. Then classify:
- language: en / zh / mixed / other / none
- burned_in_captions: yes/no (large subtitle-style text burned into the video)
- ad_copy: yes/no (promotional call-to-action, discount, shop/link/order wording)
Answer in JSON only, no markdown, no explanation:
{"transcription": "...", "language": "...", "burned_in_captions": "yes|no", "ad_copy": "yes|no"}"""


def default_model() -> str:
    with open(os.path.join(HERE, "vlm-model.json"), encoding="utf-8") as handle:
        config = json.load(handle)
    engine = config.get("engine", "qwen3-vl-moe")
    return os.path.expanduser(config["engines"][engine]["modelId"])


def engine_name() -> str:
    with open(os.path.join(HERE, "vlm-model.json"), encoding="utf-8") as handle:
        return json.load(handle).get("engine", "qwen3-vl-moe")


def parse_payload(raw: str) -> dict:
    text = (raw or "").strip()
    text = re.sub(r"^```(?:json)?\s*", "", text)
    text = re.sub(r"\s*```$", "", text)
    start, end = text.find("{"), text.rfind("}")
    if start >= 0 and end > start:
        text = text[start : end + 1]
    payload = json.loads(text)
    transcription = str(payload.get("transcription", "")).strip()
    # Qwen sometimes answers `"transcription": "..."` when it saw no legible
    # text. Treat the placeholder as empty so its language guess cannot leak
    # into the pool as a real verdict.
    if re.fullmatch(r"[.。…\s\-]*", transcription):
        transcription = ""
    language = str(payload.get("language", "none")).strip().lower()
    if not transcription:
        language = "none"
    if language not in {"en", "zh", "mixed", "other", "none"}:
        language = "other"
    def yes_no(value) -> str:
        return "yes" if str(value).strip().lower() in {"yes", "true", "1"} else "no"
    return {
        "transcription": transcription,
        "language": language,
        "burned_in_captions": yes_no(payload.get("burned_in_captions")),
        "ad_copy": yes_no(payload.get("ad_copy")),
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", default=os.environ.get("VERTICAL_VLM_MODEL") or default_model())
    parser.add_argument("--max-tokens", type=int, default=600)
    args = parser.parse_args()

    requests = []
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            requests.append(json.loads(line))
        except json.JSONDecodeError as error:
            print(json.dumps({"id": None, "ok": False, "error": f"bad request: {error}"}), flush=True)
    if not requests:
        return 0

    try:
        from vlm_analyzer import generate_response, load_model

        model, processor = load_model(args.model)
    except Exception as error:  # noqa: BLE001 - fail open, one line per request
        for request in requests:
            print(
                json.dumps(
                    {"id": request.get("id"), "ok": False, "engine": engine_name(),
                     "error": f"model load failed: {error}"},
                    ensure_ascii=False,
                ),
                flush=True,
            )
        return 0

    for request in requests:
        request_id = request.get("id")
        image = request.get("image")
        if not image or not os.path.exists(image):
            print(
                json.dumps(
                    {"id": request_id, "ok": False, "engine": engine_name(),
                     "error": f"missing image: {image}"},
                    ensure_ascii=False,
                ),
                flush=True,
            )
            continue
        try:
            raw = generate_response(
                model, processor, image_paths=[image], prompt_text=PROMPT,
                max_tokens=args.max_tokens,
            )
            payload = parse_payload(raw)
            print(
                json.dumps(
                    {"id": request_id, "ok": True, "engine": engine_name(), "raw": raw, **payload},
                    ensure_ascii=False,
                ),
                flush=True,
            )
        except Exception as error:  # noqa: BLE001 - the caller records the failure
            print(
                json.dumps(
                    {"id": request_id, "ok": False, "engine": engine_name(),
                     "error": str(error)},
                    ensure_ascii=False,
                ),
                flush=True,
            )
    return 0


if __name__ == "__main__":
    sys.exit(main())
