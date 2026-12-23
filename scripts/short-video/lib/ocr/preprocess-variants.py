#!/usr/bin/env python3
"""Build OCR enhancement variants for the post-render subtitle gate.

Tesseract on the Linux worker is sensitive to the karaoke colour sweep and to
low-contrast or busy backgrounds (a partially-filled word can disappear from
the raw crop even though the pixels are on screen). These deterministic
variants are all derived from the same extracted frame; the gate still
requires the cue's text to reach the unchanged similarity threshold in every
sample, and only failed frames are re-read.

Usage: preprocess-variants.py <out-dir> <frame.png> [<frame.png> ...]
Prints a JSON object: {"<input path>": ["<variant path>", ...]}.
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageFilter, ImageOps


def upscale_lanczos(img, factor=2):
    return img.resize((img.width * factor, img.height * factor), Image.LANCZOS)


def contrast_lanczos(gray, scale):
    arr = np.clip((np.asarray(gray, dtype=np.float32) - 128.0) * scale + 128.0, 0, 255).astype(np.uint8)
    return upscale_lanczos(Image.fromarray(arr))


def local_contrast_lanczos(gray, scale, radius=25):
    bg = gray.filter(ImageFilter.GaussianBlur(radius))
    diff = np.asarray(gray, dtype=np.float32) - np.asarray(bg, dtype=np.float32)
    arr = np.clip(128.0 + diff * scale, 0, 255).astype(np.uint8)
    return upscale_lanczos(Image.fromarray(arr))


def tight_crop(im):
    w, h = im.size
    return im.crop((round(w * 180 / 1080), round(h * 35 / 576), round(w * 930 / 1080), round(h * 235 / 576)))


def main():
    if len(sys.argv) < 3:
        raise SystemExit("usage: preprocess-variants.py <out-dir> <frame.png> [...]")
    out_dir = sys.argv[1]
    paths = sys.argv[2:]
    os.makedirs(out_dir, exist_ok=True)
    result = {}
    for path in paths:
        im = Image.open(path).convert("RGB")
        gray = ImageOps.grayscale(im)
        tight = tight_crop(im)
        tight_gray = ImageOps.grayscale(tight)
        base = os.path.splitext(os.path.basename(path))[0]
        variants = {
            "rgb2x": upscale_lanczos(im),
            "contrast2x": contrast_lanczos(gray, 2.0),
            "contrast3x": contrast_lanczos(gray, 3.0),
            "local2x": local_contrast_lanczos(gray, 2.0),
            "local4x": local_contrast_lanczos(gray, 4.0),
            "tight_rgb2x": upscale_lanczos(tight),
            "tight_contrast2x": contrast_lanczos(tight_gray, 2.0),
            "tight_contrast3x": contrast_lanczos(tight_gray, 3.0),
        }
        paths_for_frame = []
        for name, img in variants.items():
            out_path = os.path.join(out_dir, f"{base}.{name}.png")
            img.save(out_path)
            paths_for_frame.append(out_path)
        result[path] = paths_for_frame
    print(json.dumps(result))


if __name__ == "__main__":
    main()
