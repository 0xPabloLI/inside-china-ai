export const meta = {
  article: "qwen4-max-kimi-k31",
  subject: "qwen",
  pipelineId: "qwen4-max-kimi-k31",
  title: "Qwen 4 Max and Kimi K3.1 Pro Swap Places on Two Benchmarks",
  renderer: "remotion",
  createdAt: "2026-12-08",
  scenePlan: {
    minScenes: 6,
    maxScenes: 6,
    maxVoiceoverWords: 100,
    maxDurationSec: 40,
  },
  videoFit: 2,
  videoFitFormat: "chart-led",
  assetReady: 1,
  videoFitHook:
    "A two-panel chart shows Qwen 4 Max ahead on Vals Index and Kimi K3.1 Pro ahead on CKII in the same frame.",
  videoFitEvidence:
    "assets/qwenkimi-hook.png 1080x608 custom two-panel chart built from Vals Index v2.2 and CKII data; assets/alibaba-hq.jpg 1080x719 Alibaba headquarters context still; assets/qwen-logo.png 2350x1000; native charts carry the body; no motion clip.",
  storySpine: {
    phenomenon:
      "Vals Index v2.2 on 2026-12-03 put Qwen 4 Max at 61.66% and Kimi K3.1 Pro at 60.88%, a 0.78-point Qwen lead. CKII's 2026-12-04 ranking put Kimi at 49.93 and Qwen at 44.58, a 5.35-point Kimi lead. The two benchmarks weight different work: Vals weights finance, coding, legal and tax by U.S. GDP share; CKII scores Chinese knowledge-work tasks across six domains.",
    caveat:
      "The scores are not comparable across benchmarks: different tasks, materials, graders and weights. CKII's 2026-12-04 total ranking had GLM 5.4 first at 56.31 and Hy4 second at 51.08, so Kimi's lead over Qwen does not make Kimi the overall leader. Neither result proves which model is better for a specific job.",
    storyType: "benchmark comparison",
  },
  topics: [
    "china-ai",
    "qwen",
    "kimi",
    "benchmarks",
    "ai-models",
    "vals-index",
    "ckii",
  ],
  keyEntities: {
    people: [],
    companies: ["alibaba", "moonshot-ai"],
    models: ["qwen4-max", "kimi-k3.1-pro"],
  },
  dataPoints: [
    "Vals Index v2.2, updated 2026-12-03: Qwen 4 Max 61.66%; Kimi K3.1 Pro 60.88%; gap 0.78 points.",
    "Vals Index methodology: finance 8.0, coding 5.6, legal 1.2, tax 0.5; finance plus coding is 13.6 of 15.3, or 88.9% of the weight.",
    "CKII, 2026-12-04: GLM 5.4 56.31 first; Hy4 51.08 second; Kimi K3.1 Pro 49.93 third; Qwen 4 Max 44.58 fourth; Kimi-Qwen gap 5.35 points.",
    "CKII full name: Chinese Knowledge Work Intelligence Index; six scored domains: IT 25.16%, finance 25.00%, science 18.18%, management 17.56%, media 9.10%, law 5.00%.",
    "The two benchmarks use different task sets, materials, graders and weights; their scores are not directly comparable.",
  ],
  audio: {
    mode: "voice-only",
    reason: "Chart-led benchmark comparison with no usable motion audio; no BGM per user default.",
  },
  hashtags: ["#chinaai", "#ai", "#technews", "#qwen", "#kimi"],
};
