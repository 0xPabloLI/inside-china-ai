export const meta = {
  article: "tacbpm-sharpa-2026-12-22",
  subject: "tacbpm-sharpa",
  pipelineId: "tacbpm-sharpa",
  title: "Shanghai's Sharpa Lifts Dexterous Hand Success From 1% to 70% With a Tactile Prior",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason:
      "All three official TacBPM demo clips have no audio stream; they are silent-by-design and the voiceover carries the track with no BGM",
  },
  createdAt: "2026-12-22",
  scenePlan: {
    minScenes: 4,
    maxScenes: 6,
    maxVoiceoverWords: 100,
    maxDurationSec: 40,
    reason:
      "Five scenes carry the 1%-to-70% hook, the tactile behavior prior, the five-shape success chart, the real W01 arm-hand demo, and the unseen-shape gain CTA; the script is 92 words.",
  },
  deliveryNotes: "TacBPM uses official 16:9 project-page clips in a full-width contained band; no vertical official asset exists.",
  videoFit: 5,
  videoFitFormat: "demo-led",
  assetReady: 1,
  videoFitHook:
    "The hook opens on the official TacBPM real-hand demo, a five-finger robotic hand rotating a faceted block, with 70% as the bigNumber outside the picture in frame one.",
  videoFitEvidence:
    "assets/tacbpm-multiface.mp4 1280x720 48.0s official real-hand demo; assets/tacbpm-overview.mp4 1920x1080 71.7s official overview; assets/tacbpm-arm-seq1.mp4 1280x720 15.9s official real arm-hand demo; official-frame stills in assets/",
  assetOrderReason:
    "The real-hand faceted-block rotation owns the hook because it shows tactile contact control immediately; the overview explains the prior; the chart lands the 70% versus 1% gap; the real arm-hand clip carries the twenty-hertz deployment; the CTA closes on unseen shapes.",
  storySpine: {
    phenomenon:
      "Sharpa Robotics, headquartered in Shanghai, proposed TacBPM, a tactile-conditioned behavior prior model for dexterous reorientation. It distills multi-scale sphere specialists into a latent controller, lets downstream policies reuse the fixed tactile prior through residual latent actions, and conditions on joint history, targets, tactile contact magnitudes, and 3D contact locations. A shared policy reaches 70.00% across five object geometries where matched raw-action PPO stays near 1.00%; the sim arm-hand task scores 96.73% versus 49.24%.",
    caveat:
      "The success rates come from the authors' project page, blog, and paper; they were not independently reproduced. Official demo clips are 16:9 / 16:9-class and sit in a contained full-width band on the 9:16 canvas.",
    storyType: "research-launch",
  },
  topics: ["china-ai", "robotics", "dexterous-hand", "tactile", "sharpa"],
  keyEntities: {
    companies: ["sharpa-robotics"],
    people: [],
    models: ["tacbpm", "sharpa-wave-w01"],
  },
  dataPoints: [
    "Sharpa Robotics blog and project page, 2026-12: A shared downstream policy reaches 70.00% success across five object geometries; matched raw-action PPO stays near failure at 1.00%.",
    "Sharpa Robotics blog and project page, 2026-12: Tactile conditioning improves held-out scales and unseen shapes from 40.05% to 60.38% over a no-tactile prior.",
    "Sharpa Robotics blog and project page, 2026-12: The arm-hand Grasp-to-AnyPose simulation scores 96.73% versus 49.24% in raw action space; real deployment runs at 20 Hz without external object pose tracking.",
  ],
  hashtags: ["#chinaai", "#ainews", "#aivideo", "#robotics"],
  acronymExemptions: ["AI", "TACBPM", "PPO", "W01", "HZ", "SHARPA", "SIM"],
};