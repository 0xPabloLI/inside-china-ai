export const meta = {
  article: "nvidia-mellanox-deal",
  subject: "nvidia",
  pipelineId: "nvidia-mellanox-deal",
  title: "Nvidia's $6.9B Mellanox Deal Had a Non-Public China Condition",
  renderer: "remotion",
  createdAt: "2026-12-08",
  scenePlan: {
    minScenes: 7,
    maxScenes: 7,
    maxVoiceoverWords: 100,
    maxDurationSec: 40,
  },
  videoFit: 4,
  videoFitFormat: "explainer",
  assetReady: 1,
  videoFitHook:
    "Jensen Huang at the Senate hearing, with the $6.9B Mellanox deal and the non-public condition on screen.",
  videoFitEvidence:
    "assets/cbs-hook-open.mp4 6.0s 1080x608 CBS News hearing clip of Huang arriving and being sworn in; assets/nvidia-mellanox-ib.jpg 1200x630 official NVIDIA Mellanox InfiniBand product image; assets/deepseek-v3-page1.png 595x842 first page of the DeepSeek-V3 technical report.",
  storySpine: {
    phenomenon:
      "Nvidia agreed to buy Mellanox for $6.9 billion in 2019. China's antitrust approval in 2020 came with non-public conditions; TechCrunch reported one condition said Mellanox's critical technology would not be moved to the United States. DeepSeek later trained V3 on export-approved H800 chips, using eight 400G InfiniBand CX7 links per node to offset slower GPU-to-GPU bandwidth. The V3 training run cost just under $6 million.",
    caveat:
      "The agreement is non-public. TechCrunch's account is reporting, not a court finding, and Nvidia did not respond to TechCrunch's request for comment. The video does not claim the Mellanox condition was the only reason DeepSeek caught up; it shows one documented link in a wider export-control story.",
    storyType: "export-control explainer",
  },
  topics: [
    "china-ai",
    "nvidia",
    "mellanox",
    "infiniband",
    "export-controls",
    "deepseek",
    "ai-chips",
  ],
  keyEntities: {
    people: ["jensen-huang"],
    companies: ["nvidia", "mellanox", "deepseek"],
    models: ["deepseek-v3"],
  },
  dataPoints: [
    "NVIDIA press release, 2019-03-11: NVIDIA agreed to acquire Mellanox for $125 per share in cash, an enterprise value of about $6.9 billion.",
    "TechCrunch, 2026-12-07: China's antitrust regulators approved the Mellanox deal only after several non-public provisions; one said Mellanox's critical technology would not be moved to the United States.",
    "DeepSeek-V3 technical report, arXiv 2412.19437: each node had eight 400G InfiniBand CX7 NICs to mitigate the H800 bandwidth deficit.",
    "TechCrunch, 2026-12-07: DeepSeek V3 trained for just under $6 million; the report lists 2.788M H800 GPU hours and a $5.576M training cost.",
    "TechCrunch, 2026-12-07: Nvidia did not respond to a request for comment.",
  ],
  audio: {
    mode: "voice-only",
    reason: "Explainer with silent hearing b-roll; no BGM per user default.",
  },
  hashtags: ["#chinaai", "#ai", "#technews", "#nvidia", "#chinatech"],
};
