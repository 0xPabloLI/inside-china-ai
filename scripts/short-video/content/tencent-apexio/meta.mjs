export const meta = {
  article: "tencent-apexio",
  subject: "tencent",
  pipelineId: "tencent-apexio",
  renderer: "remotion",
  createdAt: "2026-12-05",
  // Measured from content/tencent-apexio/assets/ on 2026-12-05:
  // 11 motion clips / 96 counted seconds, 4 usable stills. The hook is the
  // real-robot bimanual grid from the official film.
  videoFit: 5,
  videoFitFormat: "demo-led",
  videoFitHook:
    "AgiBot G2 bimanual 2x2 real-robot grid from the official Apexio film (assets/apexio-bimanual-left.mp4).",
  videoFitEvidence:
    "assets/apexio-bimanual-left.mp4 8s (2x2 cameras only, benchmark header cropped); assets/apexio-tearoom.mp4 8s; assets/apexio-robotwin.mp4 8s; background clips 60s+; stills: architecture, RoboTwin chart, bimanual frame, tea-room frame. Hook uses real-robot motion and mediaRole:evidence.",
  assetReady: 1,
  assetOrderReason:
    "The bimanual 2x2 grid shows both arms and the task in frame one; the higher-motion tea-room dashboard opens on a small inset camera and reads as telemetry, not a robot.",
  audio: {
    mode: "voice-only",
    reason:
      "News explainer: the voiceover carries the story, and the official clips ship muted to avoid music-rights ambiguity.",
  },
  scenePlan: {
    minScenes: 6,
    maxScenes: 6,
    maxVoiceoverWords: 100,
    maxDurationSec: 42,
    reason:
      "Six beats: hook, architecture, benchmark, 30-minute run, navigation caveat, close.",
  },
  storySpine: {
    phenomenon:
      "Tencent Robotics X, Futian Laboratory and the Tencent Hy team released Hy-Embodied-Apexio-1.0 on December 3, 2026: an open stratified embodied architecture with an always-on perception-action tier, an on-demand cognition tier and reflexive execution.",
    caveat:
      "The 95% result is for a defined long-horizon tea-room task, not every task. Independent navigation averaged 42.5%, below pi0.5 at 60%. The benchmark and demo are Tencent's own, and the release is an architecture plus checkpoints, not a finished commercial robot.",
    storyType: "release",
  },
  topics: [
    "china-ai",
    "tencent",
    "robotics-x",
    "apexio",
    "embodied-ai",
    "open-source",
    "robot-learning",
  ],
  keyEntities: {
    companies: ["tencent", "tencent-robotics-x", "futian-laboratory"],
    people: [],
    models: ["hy-embodied-apexio-1.0"],
  },
  dataPoints: [
    "Official Apexio page, 2026-12-03: 95% success on the standard four-round long-horizon task, with 3/3 30-minute continuous runs.",
    "Official Apexio page: Cognition-Sys2 input tokens per minute fell 74% versus 5-second polling.",
    "Official Apexio page: RoboTwin 2.0 average 79.4%; real-robot bimanual average 83.3%, 16.6 points above pi0.5.",
    "Official Apexio page: action latency 7.8 to 28.1 ms across the nano, s and m PerAction cores.",
    "Official Apexio page: independent navigation average 42.5%, below pi0.5 at 60%.",
    "Official GitHub README, 2026-12-03: code and pretrained checkpoints released; the architecture is a stratified embodied AI system.",
    "Official project page: real-robot AgiBot G2 tea-room run, step 1650 to 4919, 219 seconds of continuous record.",
  ],
  hashtags: [
    "#chinaai",
    "#tencent",
    "#apexio",
    "#robotics",
    "#embodiedai",
    "#ainews",
  ],
};
