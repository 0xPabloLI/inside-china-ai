export const meta = {
  article: "kairos32-unitree-g1",
  subject: "kairos",
  pipelineId: "kairos32-unitree-g1",
  title: "Kairos 3.2: One Human Video Lifts Robot Coffee Pouring From 0% to 70%",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason:
      "Official robot demos are used as silent evidence; the voiceover carries the track and no BGM is added in Stage 4",
  },
  createdAt: "2026-12-13",
  videoFit: 5,
  videoFitFormat: "demo-led",
  assetReady: 1,
  videoFitHook:
    "A Unitree G1 with O6 hands pours coffee while a human demonstration plays in the inset; the first frame already shows the robot acting.",
  videoFitEvidence:
    "assets/icl-coffee-pouring-01.mp4 1280x720 12.0s official G1 coffee-pouring rollout with human-demo inset; assets/table-organization-01.mp4 960x540 33.4s official G1 table-organization rollout; assets/garment-transfer-01.mp4 960x540 25.3s official G1 whole-body garment-transfer rollout; assets/dish-stacking-01.mp4 960x540 16.3s official G1 dish-stacking rollout; assets/bottle-uprighting-01.mp4 960x540 14.6s official G1 bottle-uprighting rollout; assets/icl-context-coffee-a.mp4 960x540 14.9s official G1 in-context coffee demo with human inset",
  storySpine: {
    phenomenon:
      "ACE Robotics released Kairos 3.2, an open-source world-action model trained on 200,000 hours of egocentric video and 2.29 billion instruction-tree annotations. On a Unitree G1 with O6 hands, few-shot success rises from 46.4% to 75.0% as pretraining scales from 50K to 200K hours; coffee pouring rises from 0% with text only to 70% after one human demonstration video.",
    caveat:
      "The success rates are from the Kairos project's own evaluations, not an independent benchmark. Unitree's G1 is only the test body; this is not a Unitree product launch. The official demo clips are 16:9 and mostly 540p, so the vertical cut upscales them and does not claim native vertical capture.",
    storyType: "model-launch",
  },
  topics: ["china-ai", "embodied-ai", "humanoid-robots", "world-action-model", "kairos", "unitree"],
  keyEntities: {
    companies: ["ace-robotics", "unitree"],
    people: ["wang_xiaogang"],
    models: ["kairos_32"],
  },
  dataPoints: [
    "Kairos 3.2 project page, 2026-12: 200K hours of egocentric pretraining, 2.29B instruction-tree annotations, and 286M nodes across 48.7M demonstrations.",
    "Kairos 3.2 project page, 2026-12: G1 few-shot success rises from 46.4% at 50K hours to 75.0% at 200K hours.",
    "Kairos 3.2 project page, 2026-12: coffee pouring rises from 0% with text only to 70% with one human demonstration video; apple sweeping rises from 10% to 42%.",
    "Kairos 3.2 project page, 2026-12: one control cycle takes 162 ms on Jetson AGX Thor with batch 1 and five denoising steps, excluding VLM encoding.",
    "GitHub kairos-agi/kairos32, accessed 2026-12-13: Apache-2.0 repository; Kairos3.2-WAM-14B-Base and Generalist weights are published; Kairos-Data covers 26K+ hours.",
  ],
  hashtags: ["#chinaai", "#humanoidrobot", "#embodiedai", "#ai"],
};
