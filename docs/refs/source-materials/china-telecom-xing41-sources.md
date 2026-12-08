# China Telecom Xing4.1-Preview — source ledger

> Story: a central state-owned carrier open-sources a 285B model with a 1M context, trained on 8,192 Ascend 910C chips and MindSpore with no NVIDIA or CUDA.
> Collected 2026-12-07. Every number in the video traces here.

## 1. Model

- Official Hugging Face model card: https://huggingface.co/XingChen-AGI/Xing4.1-Preview
  - 285B total / 17B active per token; native 1M context; Apache-2.0; 45 layers, hidden 4,096; 256 routed experts, top-8; MLA + DeepSeek Sparse Attention.
  - 8,192 Ascend 910C chips + MindSpore; native weights in MindSpore format, converted PyTorch safetensors; vLLM / SGLang / Transformers support.
  - BF16 weights need about 8×80 GB at tensor-parallel 8.
  - Tokenizer reduces tokens 16% for agent scenarios and 23% for coding.
  - The HF metadata rail says 287B params; the model card body and deployment note say 285B. The video uses 285B, the body figure.
- Technical report: https://arxiv.org/abs/2611.22115
- Official release coverage: http://m.toutiao.com/group/7715371424633946624/
- Pandaily open-weights report: https://pandaily.com/china-telecom-xingchen-xing4-1-preview-ascend-mindspore-oss

## 2. Company / state identity

- SASAC, China Telecom H1 2026 results, 2026-08-25:
  http://www.sasac.gov.cn/n2588025/n2588124/c35808638/content.html
- China Telecom group profile / 2027 campus recruitment release, 2026-08-21:
  http://www.chinatelecom.com.cn/ct/zp/168256.html
- 2026 interim report: https://www.chinatelecom-h.com/tc/ir/report/interim2026/interim2026_06.pdf
  - H1 revenue RMB 260.5B; net profit RMB 19.6B; Tianyi Cloud RMB 61.8B; smart revenue RMB 31.1B; owned-plus-connected intelligent compute 118.8 EFLOPS.
- Q3 2026 report: http://big5.sse.com.cn/site/cht/www.sse.com.cn/disclosure/listedinfo/announcement/c/new/2026-10-23/601728_20261023_IQPK.pdf
  - Mobile 445.27M; 5G 330.39M; broadband 201.49M.
- Facts used: central SOE supervised by SASAC; one of China's three basic telecom operators; registered capital about RMB 214.05B; assets above RMB 1 trillion; Fortune Global 500 for many years; 14 consecutive A-level SASAC ratings; four listed companies.

## 3. What the video must not say

- Do not say "beats DeepSeek" or "best open model". The benchmark table is mixed and company-reported.
- Do not repeat the "93% of NVIDIA-equivalent training efficiency" claim. It is not in the official model card or the technical report; it appeared in Chinese media summaries.
- Do not call the preview a final general release.
- Do not describe the 118.8 EFLOPS as China Telecom-owned only; the official wording is "owned + connected" compute.

## 4. Asset provenance

| File | What | Source | Notes |
|---|---|---|---|
| `assets/xing41-hf-card.png` | HF model card crop, 1000×800 | `huggingface.co/XingChen-AGI/Xing4.1-Preview`, captured 2026-12-07 | English UI; 285B and 8,192 Ascend line visible |
| `assets/xing41-arch.png` | Architecture diagram, 948×754 | Technical report figure via AI coverage, 2026-11-28 | English labels; held, not bound after the 5-scene cut |
| `assets/atlas-900-a3.png` | Atlas 900 A3 SuperPoD, 750×880 | Huawei enterprise product page | Product image, not a Xing4.1 training photo |
| `assets/china-telecom-hq.jpg` | Beijing HQ, 612×408 | Getty editorial photo via CDN | Upscaled with `resample`; declared |
| `assets/china-telecom-logo.png` | China Telecom logo, 1200×343, transparent | Brand mark, SVG rendered | White ground removed |

No official China Telecom / TeleAI motion clip for Xing4.1 was available. The video is still-led, not demo-led. Do not use generic data-center b-roll and call it China Telecom's facility.
