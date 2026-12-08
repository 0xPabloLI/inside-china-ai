export const meta = {
  article: "qwen4-35b-a3b",
  subject: "alibaba",
  pipelineId: "qwen4-35b-a3b",
  title: "Qwen4-35B-A3B Puts a 1M-Token Context on One B300",
  renderer: "remotion",
  createdAt: "2026-12-07",
  // Measured from content/qwen4-35b-a3b/assets on 2026-12-07:
  // 0 motion clips, 4 usable stills (HF model card, vLLM architecture, logo, launch art).
  // Explainer, not a demo.
  videoFit: 2,
  videoFitFormat: "explainer",
  videoFitHook:
    "The official Hugging Face model card top section, with the 1M / 35B-A3B number below it.",
  videoFitEvidence:
    "assets/qwen4-hf-card.png 1312x920; assets/qwen4-vllm-hero.png 2400x1260; assets/qwen-logo.png 2350x1000; assets/qwen4-launch.png 640x320; no motion clip. Hook uses the HF card with textPlacement outside-media.",
  assetReady: 1,
  storySpine: {
    phenomenon:
      "Qwen4-35B-A3B is the first open-weight Qwen4 model: 35B total parameters, 3B active per token, a 20B n-gram table in host memory, and a native 1M-token context. On one B300, the FP8 checkpoint keeps a full 1M-token context in 8 GiB of four-bit sparse KV cache, versus 80 GiB for BF16 full attention, and vLLM measured 514 output tokens/s for a single request.",
    caveat:
      "The 57B Hugging Face checkpoint includes the 20.5B n-gram embedding table and a 2B multi-token-prediction module; 35B is the active model, not the file size. The 514 tokens/s figure is a single-request best case on one B300, not aggregate serving throughput. The architecture keeps KV only on the 10 sparse-attention layers; the other 30 layers use a fixed-size state.",
    storyType: "release",
  },
  topics: [
    "china-ai",
    "alibaba",
    "qwen",
    "open-weights",
    "long-context",
    "sparse-attention",
    "inference",
  ],
  keyEntities: {
    people: [],
    companies: ["alibaba", "qwen", "vllm"],
    models: ["qwen4-35b-a3b"],
  },
  dataPoints: [
    "Official Hugging Face model card: 35B total parameters, 3B activated per token, 40 layers, 10 blocks, native 1M-token context, Apache-2.0; the repository metadata lists a 57B checkpoint.",
    "vLLM day-0 post, 2026-12-04: the FP8 checkpoint has a 39.7 GB model and a 20.5 GB n-gram table; the BF16 checkpoint has 72.7 GB and 41 GB.",
    "vLLM: only the 10 Qwen Sparse Attention layers keep a KV cache, in NVFP4; the 30 Gated DeltaNet layers keep a fixed-size state. A full 1M-token context needs 8 GiB, versus 80 GiB for BF16 full attention in all 40 layers.",
    "vLLM: on one B300, the FP8 checkpoint generates 514 output tokens/s for a single request on SPEED-Bench prompts; P50 TPOT 1.91 ms, P50 TTFT 46 ms.",
    "vLLM: the 20B n-gram table is kept in pinned host memory, so the model and a full 1M-token context fit on one GPU.",
    "Official model card: Qwen4-35B-A3B uses 10 Qwen Sparse Attention layers and 30 Gated DeltaNet layers, with 256 routed experts and top-8 activation; the checkpoint is Apache-2.0.",
  ],
  audio: {
    mode: "voice-only",
    reason: "Explainer pack with no usable official motion audio; no BGM per user default.",
  },
  hashtags: ["#chinaai", "#ai", "#technews", "#qwen", "#openweights"],
};
