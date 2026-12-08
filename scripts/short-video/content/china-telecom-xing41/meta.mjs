export const meta = {
  article: "china-telecom-xing41",
  subject: "china-telecom",
  pipelineId: "china-telecom-xing41",
  title: "China Telecom's Xing4.1: A 285B Open Model Trained Without NVIDIA",
  renderer: "remotion",
  createdAt: "2026-12-07",
  // Measured from content/china-telecom-xing41/assets on 2026-12-07:
  // 0 motion clips, 5 usable stills (HF card, architecture, Atlas 900 A3, HQ, logo).
  // Explainer; the HQ is 612x408 and needs resample.
  videoFit: 2,
  videoFitFormat: "explainer",
  videoFitHook:
    "The official Hugging Face model card crop with 285B / 17B / 1M and the 8,192 Ascend line visible.",
  videoFitEvidence:
    "assets/xing41-hf-card.png 1000x800; assets/atlas-900-a3.png 750x880; assets/china-telecom-hq.jpg 612x408; assets/xing41-arch.png 948x754 and assets/china-telecom-logo.png 1200x343 held; no motion clip. Hook uses the HF card with textPlacement outside-media; HQ declares upscale resample.",
  assetReady: 1,
  storySpine: {
    phenomenon:
      "China Telecom's XingChen lab released Xing4.1-Preview: 285B total parameters, 17B active per token, a native 1M-token context, and Apache-2.0 weights. It was trained on 8,192 Ascend 910C chips with Huawei's MindSpore framework, with no NVIDIA GPUs and no CUDA. China Telecom is a central state-owned enterprise supervised by SASAC and one of China's three basic telecom operators.",
    caveat:
      "Xing4.1-Preview is a preview checkpoint, not a final general release. Its benchmark table is company-reported and not independently verified. The 93% training-efficiency claim circulating in Chinese media is not in the official model card; do not repeat it as fact.",
    storyType: "release",
  },
  topics: [
    "china-ai",
    "china-telecom",
    "state-owned-enterprise",
    "ascend",
    "mindspore",
    "open-weights",
    "ai-infrastructure",
  ],
  keyEntities: {
    people: [],
    companies: ["china-telecom", "huawei", "xingchen-lab"],
    models: ["xing4.1-preview", "atlas-900-a3"],
  },
  dataPoints: [
    "Official Hugging Face model card: Xing4.1-Preview has 285B total parameters and 17B activated per token, native 1M-token context, Apache-2.0 weights.",
    "Model card: trained on 8,192 Ascend 910C chips with the MindSpore framework; native weights are MindSpore format, with converted PyTorch safetensors; BF16 weights need about 8×80 GB GPUs at tensor-parallel 8.",
    "Model card: 45 layers, hidden size 4,096, 256 routed experts with top-8 activation; MLA + DeepSeek Sparse Attention; tokenizer reduces tokens 16% for agent scenarios and 23% for coding.",
    "Technical report arXiv 2611.22115; company benchmark table compares Xing4.1-Preview with DeepSeek-V4-Flash-0731, GLM-5.3-Flash, DeepSeek-V4.1-Flash-1017 and GLM-5.3. Scores are mixed, not a clean sweep.",
    "SASAC / China Telecom 2026 interim results: China Telecom is a central state-owned enterprise supervised by SASAC and one of China's three basic telecom operators; H1 2026 revenue RMB 260.5B, net profit RMB 19.6B, Tianyi Cloud RMB 61.8B, smart revenue RMB 31.1B, owned-plus-connected intelligent compute 118.8 EFLOPS.",
    "China Telecom Q3 2026: mobile subscribers 445.27M, 5G network subscribers 330.39M, wireline broadband 201.49M.",
    "China Telecom group profile: registered capital about RMB 214.05B; assets above RMB 1 trillion; Fortune Global 500 for many consecutive years; 14 consecutive A-level SASAC performance ratings.",
  ],
  audio: {
    mode: "voice-only",
    reason: "Explainer pack with no usable official motion audio; no BGM per user default.",
  },
  hashtags: ["#chinaai", "#ai", "#technews", "#chinatech", "#huawei"],
};
