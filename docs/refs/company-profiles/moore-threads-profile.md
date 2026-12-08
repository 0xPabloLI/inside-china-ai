# Company Profile: Moore Threads (摩尔线程)

> Last updated: 2026-12-07

## Basic Info

- **Full name**: Moore Threads Technology Co., Ltd. (摩尔线程智能科技（北京）股份有限公司)
- **Founded**: 2020-06-11 (operations began October 2020)
- **Founder / Chairman / CEO**: Zhang Jianzhong (张建中), former NVIDIA global vice president and Greater China general manager
- **Type**: Fabless, full-function GPU company; listed on the SSE STAR Market
- **Ticker**: 688795.SH (listed 2025-12-05)
- **HQ**: Haidian District, Beijing
- **Employees**: 1,274 (2025 consolidated report)
- **Ownership**: no controlling shareholder; Zhang Jianzhong is the actual controller

## Products

- **MUSA**: Moore Threads Unified System Architecture, its own GPU compute / software stack, with CUDA migration tools.
- **MTT S5000**: flagship AI training and inference GPU, fourth-generation MUSA "Pinghu" architecture.
  - 80 GB memory, 1.6 TB/s bandwidth, MTLink 784 GB/s
  - FP8 dense about 1,000 TFLOPS (company figure; early press rounded to 1,024)
  - full precision FP8 to FP64
  - air-cooled OAM module and server form factors
- **MTT SGX5000**: GPU server / node for clusters.
- **KUAE (夸娥)**: large-scale intelligent compute cluster solution; 1,000-card class in 2023, 10,000-card class in 2024, 20,000-card single-cluster delivery announced December 2026.
- **Consumer / professional cards**: MTT S80, S70, S3000, X300.

## Financials

| Period | Revenue | Growth | Notes |
|---|---|---|---|
| FY2025 | RMB 1.505B | +243.37% | Gross margin 65.57%; adjusted net loss RMB 648M, narrowed 56.65% |
| H1 2026 | RMB 1.736B | +147.42% | Gross profit RMB 989M; net loss RMB 11.56M, narrowed 95.73% |
| Q3 2026 | RMB 1.552B | +1,773.92% | Net profit RMB 49.26M |
| 9M 2026 | RMB 3.289B | +319.15% | Net profit RMB 37.70M, turned positive |

- **IPO**: 70M new shares at RMB 114.28; opened at RMB 650 on 2025-12-05, market cap about RMB 305.5B at the open, a top-three STAR Market company at the time.
- **Q3 2026 R&D**: RMB 571M, +87.89% year on year.

## Competitive Position

- One of the few Chinese GPU firms shipping a full-function GPU (AI compute plus graphics, video, simulation), not an AI-only ASIC.
- The pitch is "AI factory": model-training factory, token-production factory, agent-production factory, built on KUAE clusters.
- **Gap**: MUSA is not CUDA. Day-0 model adaptations (Qwen, GLM, MiniMax, Kimi) show the software stack is moving, but the ecosystem, kernel coverage and real-world utilization still trail NVIDIA. Any video should say this, not imply parity.
- **Customer concentration and order lumpiness** are real risks for a company at this revenue scale.

## December 2026 News

- **2026-12-06**: voluntary disclosure that MTT S5000 reached **20,000 cards delivered in a single intelligent compute cluster**, and the customer-reported cluster is fully racked and powered on, mainly for LLM training. The customer ordered through OEM and distribution channels; contract value was not disclosed. This is cumulative orders for the project, not a claim that one customer bought 20,000 cards in one purchase.
- **2026-12-07**: lock-up expiry of 186M shares (39.55%); several state-owned shareholders said they would not reduce holdings. This is a market event, separate from the product milestone.

## Platform Context

> For China AI News: Moore Threads is the cleanest "domestic GPU can train at scale" story, but the honest framing is capacity and delivery, not performance parity. Pair the 20,000-card number with the Q3 revenue inflection and the CUDA-ecosystem caveat. Do not use the product page's video-generation comparison clip as if it were cluster or training footage.

## Background Asset Pack

Directory: `scripts/short-video/assets/company/moore-threads/`

| Asset | What it shows | Source |
|---|---|---|
| `row-3-1.jpg` | MTT S5000 OAM air-cooled module, black studio shot | Official product page, `mthreads.com/product/S5000` |
| `row-3-3.jpg` | MTT SGX5000 server node | Official product page |
| `row-1-5.jpg` | KUAE cluster RAS concept render | Official product page |
| `logo.png` | Moore Threads wordmark, transparent | Official site logo |
| `banner.jpg` | official abstract amber banner | Official product page |
| `drawer-1.jpg` | official MUSA / compute concept render | Official product page |

Outside the company directory, the package also uses:
- `content/moore-threads-20k-cluster/assets/zhang-jianzhong.jpg` — founder portrait, 1080×1620, supplied by Moore Threads to China News Weekly (via Sina, 2026-09-01).
- `content/moore-threads-20k-cluster/assets/moore-hq.jpg` — Beijing office building with Moore Threads signage, 1080×705 (Sohu/IPO coverage, 2025-12).

## Sources

- SSE listing announcement, 2025-12-04: https://static.sse.com.cn/disclosure/listedinfo/announcement/c/new/2025-12-04/688795_20251204_22F1.pdf
- Official about page: https://www.mthreads.com/about
- Official S5000 page: https://www.mthreads.com/product/S5000
- 2025 annual report: http://www.sse.com.cn/disclosure/listedinfo/announcement/c/new/2026-04-27/688795_20260427_CUNP.pdf
- Q3 2026 report: https://pdf.dfcfw.com/pdf/H2_AN202610281831121595_1.pdf
- Q3 2026 coverage: https://finance.sina.com.cn/roll/2026-10-28/doc-iniwuvcv5892706.shtml
- 20,000-card voluntary disclosure: https://pdf.dfcfw.com/pdf/H2_AN202612061832424341_1.pdf
- 20,000-card coverage: https://finance.sina.com.cn/roll/2026-12-06/doc-inkcfhvk7086011.shtml
- IPO open / market cap: https://m.36kr.com/p/3582111728073865
- Founder profile: https://finance.sina.com.cn/cj/2026-09-01/doc-iniqhmwh1507273.shtml
