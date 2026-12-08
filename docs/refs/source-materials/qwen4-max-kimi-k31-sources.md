# Qwen 4 Max vs Kimi K3.1 Pro benchmark sources

Date: 2026-12-08
Package: `scripts/short-video/content/qwen4-max-kimi-k31`

## Story

Vals Index v2.2, updated 2026-12-03, put Qwen 4 Max at 61.66% and Kimi K3.1 Pro at 60.88%, a 0.78-point Qwen lead. CKII's 2026-12-04 total ranking put Kimi at 49.93 and Qwen at 44.58, a 5.35-point Kimi lead. The two benchmarks use different tasks and weights, so the scores are not directly comparable.

## Verified facts

- Vals Index v2.2, updated 2026-12-03:
  - Claude Fable 5.2: 70.06
  - Gemini 4 Neon: 69.23
  - Qwen 4 Max: 61.66
  - Kimi K3.1 Pro: 60.88
  - Gap: 0.78 points
  - https://www.vals.ai/benchmarks/vals_index
- Vals methodology weights: finance 8.0, coding 5.6, legal 1.2, tax 0.5 (sum 15.3). Finance plus coding = 13.6 / 15.3 = 88.9%.
  - https://www.vals.ai/benchmarks/vals_index
- CKII, 2026-12-04 total ranking:
  - GLM 5.4: 56.31, first
  - Hy4: 51.08, second
  - Kimi K3.1 Pro: 49.93, third
  - Qwen 4 Max: 44.58, fourth
  - Kimi-Qwen gap: 5.35 points
  - https://finance.sina.com.cn/wm/2026-12-07/doc-inkchzeq6665787.shtml
- CKII full name: Chinese Knowledge Work Intelligence Index. Six scored domains and weights: IT 25.16%, finance 25.00%, science 18.18%, management 17.56%, media 9.10%, law 5.00%.
  - https://finance.sina.com.cn/roll/2026-11-23/doc-iniztmua8296401.shtml

## Assets

- `assets/qwenkimi-hook.png`, 1080x608. Custom two-panel chart built for this package from the Vals Index and CKII numbers above. English labels only.
- `assets/alibaba-hq.jpg`, 1080x719. Alibaba Xixi headquarters, Hangzhou. Context still for Qwen's parent company; not a benchmark image.
- `assets/qwen-logo.png`, 2350x1000. Qwen brand logo from the company asset library.

## Caveats

- The two benchmarks are not comparable. Different task sets, materials, graders and weights.
- CKII's 2026-12-04 total ranking had GLM 5.4 first and Hy4 second. The Kimi-Qwen flip does not make either model the overall leader.
- Neither result proves which model is better for a specific job.
