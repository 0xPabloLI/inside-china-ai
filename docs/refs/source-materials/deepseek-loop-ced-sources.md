# DeepSeek Looped CED — source ledger

> Story: a university paper loops an 18-layer block inside DeepSeek-V4.1-Flash's encoder eight times, keeps only the final loop's KV cache, and cuts per-token global KV to 1/36.8.
> Collected 2026-12-07. Every number in the video traces here.

## 1. Primary document

- arXiv 2611.13378, *Looping Deeper Without Growing the KV Cache: Recurrent Depth for Causal Encoder–Decoders*.
- PDF: https://arxiv.org/pdf/2611.13378
- Authors: Jiaqi Leng, Minshen Zhang, Zhaofeng Sun, Yu-Yang Qian, Peng Zhao, Hao Zhang (UC San Diego / Tsinghua / Nanjing University).
- Local renders: `/tmp/loop.pdf`; page crops in `scripts/short-video/content/deepseek-loop-ced/assets/`.

Key numbers used:

| Claim | Paper location / reading |
|---|---|
| DeepSeek-V4.1-Flash 552B encoder, 18 layers wrapped into a recurrent block, 8 loops | Abstract / method |
| Per-token global KV cache 1/36.8 of conventional layer-by-layer cache | Abstract / results |
| One 4×GB200 node fits 38 128K-token requests; conventional cache fits less than one | Results |
| 8K-in / 1K-out throughput 3.6× | Results |
| 86–93% of looped Transformer gain retained, with 1/6 of its global KV | Results |

## 2. Secondary coverage

- QbitAI, 2026-12-05: https://www.qbitai.com/2026/12/515552.html
  - Frames it as a paper, not an official DeepSeek release.
  - Adds the 4×GB200 / 38-request and 3.6× throughput readings.

## 3. What the video must not say

- Do **not** say "DeepSeek released a new model". It is a research prototype from university authors.
- Do **not** say "no extra compute". The loops trade compute for KV-cache memory.
- Do **not** call the 1/36.8 figure an end-to-end serving cost; it is per-token global KV.

## 4. Asset provenance

| File | What | Source | Notes |
|---|---|---|---|
| `assets/deepseek-paper-abstract.png` | Page 1 abstract crop, 2100×1150 | arXiv PDF, rendered 2026-12-07 at 300 dpi | English; no translation needed |
| `assets/deepseek-loop-figure.png` | Looped-encoder figure crop, 2430×760 | arXiv PDF, page 2, 300 dpi | English labels |
| `assets/deepseek-paper-method.png` | Method-section crop, 2100×1150 | arXiv PDF, page 2, 300 dpi | Held as third still for inventory; not bound to a scene |

No official motion clip exists for this paper. The video is an explainer, not a demo.
