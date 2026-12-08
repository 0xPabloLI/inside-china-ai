# Company Profile: China Telecom (中国电信)

> Last updated: 2026-12-07

## Basic Info

- **Full name**: China Telecommunications Corporation (中国电信集团有限公司); listed operating company: China Telecom Corporation Limited (中国电信股份有限公司)
- **Nature**: central state-owned enterprise (中央企业), supervised by SASAC, the State-owned Assets Supervision and Administration Commission of the State Council
- **Role**: one of China's three basic telecommunications operators; the incumbent fixed-line operator and a national network / cloud / computing provider
- **Founded**: 2000 (group); predecessor units go back to the former Ministry of Posts and Telecommunications
- **HQ**: Beijing
- **Chairman**: Ke Ruiwen (柯瑞文)
- **Listings**: HKEX 0728, SSE 601728
- **Group scale**: registered capital about RMB 214.05B; assets above RMB 1 trillion; Fortune Global 500 every year for many years; 14 consecutive A-level ratings in SASAC's annual performance review
- **Group subsidiaries**: China Telecom Corp Ltd, China Communications Services, New Guomai Digital Culture, Beijing Cenicom (辰安科技)

## Users and Network (2026)

- Mobile subscribers: **445.27M** (Q3 2026)
- 5G network subscribers: **330.39M**
- Wireline broadband subscribers: **201.49M**
- Total connections across mobile, broadband, IPTV, IoT and fixed line: about **1.63B** (mid-2026 group figure)
- Fixed broadband about 240M, mobile about 440M, fixed line about 100M, IPTV about 150M (mid-2026 group figures; definitions differ slightly from the listed company's Q3 KPI)

## Business and AI

- **H1 2026**: operating revenue **RMB 260.5B**; service revenue RMB 244.1B; net profit **RMB 19.6B**; EBITDA RMB 74.4B; capex RMB 32.4B; free cash flow RMB 28.9B (+121.3%).
- **Tianyi Cloud (天翼云)**: H1 2026 revenue **RMB 61.8B**, +7.8%.
- **Smart / AI revenue**: H1 2026 **RMB 31.1B**, +7.1%, 12.8% of service revenue.
- **Computing**: "Xirang" (息壤) scheduling platform 2.0 supports 20+ heterogeneous chips; owned plus connected intelligent compute reaches **118.8 EFLOPS**; 20 trillion tokens of high-quality base-model training data and 500 industry datasets.
- **AI products**: Xingchen TokenHub aggregates 140+ models; TeleAgent has 3M+ users; AI service revenue topped RMB 8B by October 2026, +70% year on year; October token calls exceeded 120 trillion, 15× the start of the year.
- **AI inside the company**: 300+ AI applications, 12 categories of digital employees, more than RMB 3B of cost savings / efficiency gains this year (company figures).

## Xingchen / TeleAI

- **Lab**: XingChen AGI Lab (星辰通用人工智能实验室) under China Telecom Artificial Intelligence Technology (Beijing) Co., Ltd. (中电信人工智能科技（北京）有限公司)
- **Model line**: formerly TeleChat, now Xing (星辰). Xing4.0-29B-A4B and Xing4.0-29B-Intent preceded Xing4.1.
- **Xing4.1-Preview** (released December 2026):
  - 285B total parameters, 17B activated per token, sparse MoE
  - native 1M-token context
  - **8,192 Ascend 910C NPUs + MindSpore**, trained end to end without NVIDIA GPUs or CUDA
  - 45 layers, hidden size 4,096, 256 routed experts with top-8 activation
  - MLA + DeepSeek Sparse Attention (DSA)
  - Apache-2.0 open weights on Hugging Face / ModelScope; PyTorch safetensors conversion; vLLM, SGLang and Transformers support
  - BF16 weights need about eight 80 GB GPUs at tensor-parallel 8; NVFP4 variant available
  - vendor benchmarks put it in the same tier as DeepSeek-V4-Flash and GLM-5.3-Flash, ahead on some agent / coding tests and behind on others
- **Caveat**: "Preview" is a preview checkpoint, not a finished generally available model. The benchmark table is company-reported, not independent. The "93% of NVIDIA-equivalent training efficiency" claim circulating in Chinese media is not in the official model card; do not use it without the technical report.

## Why the State Identity Matters

- China Telecom is not a startup backed by a fund. It is a central SOE that operates national network infrastructure, a listed company with hundreds of millions of subscribers, and a cloud provider with a state-backed "national cloud" role.
- That changes the story: Xing4.1 is not only a model release, it is a **state carrier turning network and compute assets into an AI stack**. The model is the visible tip; the distribution (Tianyi Cloud, TokenHub, 445M mobile users) is the moat.
- It also means procurement, policy and national-service obligations shape decisions in ways a private lab's do not. Say that plainly; do not turn it into a patriotic slogan.

## Background Asset Pack

Directory: `scripts/short-video/content/china-telecom-xing41/assets/` plus `scripts/short-video/assets/company/china-telecom/`

| Asset | What it shows | Source |
|---|---|---|
| `xing41-hf-card.png` | Official Hugging Face model card: 8,192 Ascend 910C + MindSpore, 285B/17B, 1M context, Apache-2.0 | `huggingface.co/XingChen-AGI/Xing4.1-Preview` |
| `xing41-arch.png` | Model architecture: 45 layers, DSA + IndexShare scheduling, 42 MoE + 3 dense blocks | Technical report figure via AI coverage, 2026-11-28 |
| `atlas-900-a3.png` | Huawei Atlas 900 A3 SuperPoD, 384-NPU scale unit | Huawei enterprise product page |
| `china-telecom-logo.png` | China Telecom logo, transparent | Brand mark, 1200 px render |
| `china-telecom-hq.jpg` | Beijing headquarters exterior with China Telecom signage | Getty editorial photo, 612×408 (upscale resample for use) |

**Accepted gap**: no official China Telecom / TeleAI motion clip for Xing4.1 was available on the official pages at capture time. The video is therefore still-led with native charts, not demo-led. Do not use a generic data-center stock clip and call it China Telecom's facility.

## Sources

- Group profile / 2027 campus recruitment release, 2026-08-21: http://www.chinatelecom.com.cn/ct/zp/168256.html
- SASAC, H1 2026 results, 2026-08-25: http://www.sasac.gov.cn/n2588025/n2588124/c35808638/content.html
- 2026 interim report: https://www.chinatelecom-h.com/tc/ir/report/interim2026/interim2026_06.pdf
- Q3 2026 report: http://big5.sse.com.cn/site/cht/www.sse.com.cn/disclosure/listedinfo/announcement/c/new/2026-10-23/601728_20261023_IQPK.pdf
- IR home / Q3 KPIs: https://www.chinatelecom-h.com/en/global/home.php
- Xing4.1 HF model card: https://huggingface.co/XingChen-AGI/Xing4.1-Preview
- Xing4.1 technical report: https://arxiv.org/abs/2611.22115
- Official release coverage (Huawei Compute / CLS), 2026-12-06: https://m.weibo.cn/detail/5373132483595017
- IT之家 release / links, 2026-12-04: http://m.toutiao.com/group/7715371424633946624/
- Pandaily open-weights report, 2026-11-28: https://pandaily.com/china-telecom-xingchen-xing4-1-preview-ascend-mindspore-oss
