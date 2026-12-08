export const meta = {
  article: "deepseek-loop-ced",
  subject: "deepseek",
  pipelineId: "deepseek-loop-ced",
  title: "DeepSeek's Encoder Can Loop 8 Times Without Growing Its KV Cache",
  renderer: "remotion",
  createdAt: "2026-12-07",
  // Measured from content/deepseek-loop-ced/assets on 2026-12-07:
  // 0 motion clips, 2 usable stills from the paper (abstract + loop diagram).
  // This is an explainer, not a product demo.
  videoFit: 2,
  videoFitFormat: "explainer",
  videoFitHook:
    "The paper's abstract page plus a 1/36.8 KV-cache number; the hook is document-led, not product-led.",
  videoFitEvidence:
    "assets/deepseek-paper-abstract.png 2100x1150; assets/deepseek-loop-figure.png 2430x760; no motion clip. Hook uses the abstract page with textPlacement outside-media.",
  assetReady: 1,
  storySpine: {
    phenomenon:
      "A university paper loops an 18-layer block inside DeepSeek-V4.1-Flash's encoder eight times, keeps only the last pass's KV cache, and cuts per-token global KV to 1/36.8 of the conventional layer-by-layer cache. One 4×GB200 node fits 38 128K-token requests instead of less than one; 8K-in/1K-out throughput rises 3.6×.",
    caveat:
      "This is a research prototype from UC San Diego, Tsinghua and Nanjing University, not a DeepSeek product release. The gain comes with extra compute from repeated loops, and the paper reports 86–93% of a looped Transformer's benefit, not parity with a fully looped model.",
    storyType: "research",
  },
  topics: [
    "china-ai",
    "deepseek",
    "looped-transformer",
    "kv-cache",
    "long-context",
    "inference-efficiency",
  ],
  keyEntities: {
    people: [],
    companies: ["deepseek", "uc-san-diego", "tsinghua-university", "nanjing-university"],
    models: ["deepseek-v4.1-flash", "looped-ced"],
  },
  dataPoints: [
    "arXiv 2611.13378, Loop CED: the encoder's 18 layers are wrapped into a recurrent block and run for 8 loops; only the final loop's KV cache is kept at inference.",
    "Paper: per-token global KV cache falls to 1/36.8 of the conventional layer-by-layer cache; the looped model retains 86–93% of the looped Transformer's gain while using 1/6 of its global KV.",
    "Paper: on one 4×GB200 node, the conventional cache cannot hold one 128K-token request; the looped method fits 38 such requests.",
    "Paper: 8K-input/1K-output throughput is 3.6× higher than the conventional layer-by-layer cache baseline.",
    "Paper authors: Jiaqi Leng, Minshen Zhang, Zhaofeng Sun, Yu-Yang Qian, Peng Zhao, Hao Zhang; UC San Diego, Tsinghua University, Nanjing University.",
    "QbitAI, 2026-12-05: the paper is a research prototype and is not a DeepSeek official product release.",
  ],
  audio: {
    mode: "voice-only",
    reason: "Explainer pack with no usable official motion audio; no BGM per user default.",
  },
  hashtags: ["#chinaai", "#ai", "#technews", "#deepseek", "#chinatech"],
};
