export const meta = {
  article: "moore-threads-20k-cluster",
  subject: "moore-threads",
  pipelineId: "moore-threads-20k-cluster",
  title: "Moore Threads Delivers 20,000 MTT S5000 Chips Into One Cluster",
  renderer: "remotion",
  createdAt: "2026-12-07",
  // Measured from content/moore-threads-20k-cluster/assets on 2026-12-07:
  // 0 motion clips used; 5 usable stills (S5000 module, SGX5000 server, KUAE RAS render,
  // founder portrait, HQ). Explainer, not training footage.
  videoFit: 2,
  videoFitFormat: "explainer",
  videoFitHook:
    "The official MTT SGX5000 server image with a 20,000-chip number; product-led but no fake cluster footage.",
  videoFitEvidence:
    "assets/mtt-sgx5000.jpg 3960x2640; assets/mtt-s5000-card.jpg 1980x1000; assets/kuae-cluster-ras.jpg 1180x720; assets/zhang-jianzhong.jpg 1080x1620; assets/moore-hq.jpg 1080x705; assets/moore-logo.png 520x148; no usable training clip. Hook uses the SGX5000 with textPlacement outside-media.",
  assetReady: 1,
  storySpine: {
    phenomenon:
      "Moore Threads disclosed that 20,000 MTT S5000 chips have been delivered into a single intelligent compute cluster, fully racked and powered on, mainly for large-model training. Q3 2026 revenue rose 1,773.92% year on year and the first nine months turned a net profit.",
    caveat:
      "The 20,000 figure is cumulative orders for the project, not one customer buying 20,000 cards at once; the contract value was not disclosed. Moore Threads' MUSA software stack is not CUDA, and the ecosystem and real-world utilization still trail NVIDIA.",
    storyType: "release",
  },
  topics: [
    "china-ai",
    "moore-threads",
    "domestic-gpu",
    "ai-cluster",
    "mtt-s5000",
    "ai-infrastructure",
  ],
  keyEntities: {
    companies: ["moore-threads"],
    people: ["zhang_jianzhong"],
    models: ["mtt-s5000", "mt-sgx5000", "kuae"],
  },
  dataPoints: [
    "Moore Threads voluntary disclosure, 2026-12-06: MTT S5000 reached 20,000 chips delivered in a single intelligent compute cluster; the customer-reported cluster is fully racked and powered on, mainly for large-model training.",
    "Same filing: the customer ordered through OEM and distribution channels; contract value was not disclosed. The 20,000 figure is cumulative orders for the project, not a single purchase.",
    "Official MTT S5000 page: 80 GB memory, 1.6 TB/s bandwidth, MTLink 784 GB/s, FP8 dense about 1,000 TFLOPS, fourth-generation MUSA Pinghu architecture.",
    "Q3 2026 report: revenue RMB 1.552B, +1,773.92% year on year; net profit RMB 49.26M. 9M 2026 revenue RMB 3.289B, +319.15%; net profit RMB 37.70M.",
    "FY2025: revenue RMB 1.505B, +243.37%; gross margin 65.57%; adjusted net loss RMB 648M, narrowed 56.65%.",
    "IPO: 70M new shares at RMB 114.28; opened at RMB 650 on 2025-12-05; market cap about RMB 305.5B at the open. Founder Zhang Jianzhong is former NVIDIA global vice president and Greater China general manager.",
  ],
  audio: {
    mode: "voice-only",
    reason: "Explainer pack with no usable official motion audio; no BGM per user default.",
  },
  hashtags: ["#chinaai", "#ai", "#technews", "#chinatech", "#innovation"],
};
