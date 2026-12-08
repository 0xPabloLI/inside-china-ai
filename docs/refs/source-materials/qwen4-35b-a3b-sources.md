# Qwen4-35B-A3B — source ledger

> Story: the first open-weight Qwen4 model puts a native 1M-token context on one B300, with 8 GiB of four-bit sparse KV cache instead of 80 GiB.
> Collected 2026-12-07. Every number in the video traces here.

## 1. Primary sources

- Official Hugging Face model card: https://huggingface.co/Qwen/Qwen4-35B-A3B
  - 35B total / 3B active per token; 40 layers, 10 blocks; 256 routed experts, top-8; native 1M context; Apache-2.0.
  - Repository metadata lists a **57B** checkpoint; this includes the 20.5B n-gram embedding table and a 2B multi-token-prediction module.
- vLLM day-0 post, 2026-12-04: https://vllm-project.github.io/2026/12/04/qwen4-35b-a3b.html
  - FP8 checkpoint: 39.7 GB model + 20.5 GB n-gram table (host memory).
  - 10 Qwen Sparse Attention layers keep NVFP4 KV; 30 Gated DeltaNet layers keep a fixed-size state.
  - 1M context: 8 GiB KV vs 80 GiB for BF16 full attention in all 40 layers.
  - One B300, FP8, single request: 514 output tok/s; P50 TPOT 1.91 ms; P50 TTFT 46 ms.
- QwenCloud changelog: https://docs.qwencloud.com/changelog/models

## 2. The precise claim

The video says "1M context on one B300". That is the vLLM serving claim: with the FP8 checkpoint and the 20.5 GB n-gram table in pinned host memory, the model plus a full 1M-token context fits on one B300. It is not a claim that the BF16 checkpoint fits on any 80 GB card, and it is not a claim that 1M context runs on a consumer GPU.

## 3. What the video must not say

- Do not say "35B is the file size". The 57B checkpoint includes embeddings and the prediction module.
- Do not say "514 tokens/s is serving throughput". It is a single-request SPEED-Bench number on one B300.
- Do not say "Qwen4 beats GPT-5" or any benchmark ranking; this video is about memory and serving, not a benchmark win.

## 4. Asset provenance

| File | What | Source | Notes |
|---|---|---|---|
| `assets/qwen4-hf-card.png` | Official HF model card top section, 1312×920 | `huggingface.co/Qwen/Qwen4-35B-A3B`, captured 2026-12-07 | English UI; shows 57B metadata and Apache-2.0 |
| `assets/qwen4-vllm-hero.png` | vLLM architecture diagram, 2400×1260 | vLLM blog, 2026-12-04 | English labels |
| `assets/qwen-logo.png` | Qwen wordmark, 2350×1000 | Qwen brand asset via TechNode | White ground; used only if needed |
| `assets/qwen4-launch.png` | Qwen4 launch art, 640×320 | Qwen release coverage | Held, not bound; below the 720p still threshold |

No official Qwen4-35B-A3B motion clip was available. The video is an explainer.
