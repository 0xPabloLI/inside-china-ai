#!/usr/bin/env python3
"""Build subtitle-timing.json from edge-tts WordBoundary events.

Used only when the whisperx alignment env is unavailable. Word boundaries are
taken from a fresh edge-tts synthesis of the same voice/rate, then scaled to the
duration of the post-processed audio that the pipeline actually renders.
"""
import asyncio
import json
import subprocess
from pathlib import Path

import edge_tts

ROOT = Path("/home/user/Doubao/chats/38454299320234242/inside-china-ai")
PKG = ROOT / "scripts/short-video/content/tencent-apexio"
OUT = ROOT / "scripts/short-video/output/tencent-apexio/audio"
VOICE = "en-US-BrianNeural"
RATE = "+8%"

SCENES = [
    (1, "Tencent just open sourced a robot brain that hit ninety five percent."),
    (2, "Apexio keeps perception and action always on, and wakes slow cognition only when something changes."),
    (3, "Tencent said it hit ninety five percent in a tea room, and seventy nine point four on RoboTwin."),
    (4, "Seventy four percent fewer slow brain tokens."),
    (5, "Tencent said its own chart puts independent navigation at forty two point five, below pi zero point five at sixty."),
    (6, "The architecture is open. The next test is whether it can leave the thirty-minute tea room."),
]


def duration(path: Path) -> float:
    out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
        text=True,
    ).strip()
    return float(out)


async def boundaries(text: str, raw_path: Path):
    communicate = edge_tts.Communicate(text, VOICE, rate=RATE, boundary="WordBoundary")
    words = []
    with raw_path.open("wb") as fh:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                fh.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                words.append(
                    {
                        "text": chunk["text"],
                        "start": chunk["offset"] / 1e7,
                        "end": (chunk["offset"] + chunk["duration"]) / 1e7,
                    }
                )
    return words


async def main():
    timing = []
    for scene_id, text in SCENES:
        raw = OUT / f"scene-{scene_id}-raw.mp3"
        processed = OUT / f"scene-{scene_id}.mp3"
        words = await boundaries(text, raw)
        raw_dur = duration(raw)
        proc_dur = duration(processed)
        scale = proc_dur / raw_dur if raw_dur else 1.0
        scaled = []
        for word in words:
            start = round(word["start"] * scale, 3)
            end = round(word["end"] * scale, 3)
            scaled.append({"text": word["text"], "start": start, "end": max(start, end)})
        if scaled:
            timing.append(
                {
                    "sceneId": scene_id,
                    "segments": [
                        {
                            "text": text,
                            "start": scaled[0]["start"],
                            "end": scaled[-1]["end"],
                            "words": scaled,
                        }
                    ],
                }
            )
        print(
            f"scene {scene_id}: raw {raw_dur:.3f}s processed {proc_dur:.3f}s "
            f"scale {scale:.4f} words {len(scaled)}"
        )
    (OUT / "subtitle-timing.json").write_text(json.dumps(timing, indent=2), encoding="utf-8")


if __name__ == "__main__":
    asyncio.run(main())
