export const meta = {
  article: "rde-robot-daily-exam-2026-12-19",
  subject: "rde-robot-daily-exam",
  pipelineId: "rde-robot-daily-exam",
  title: "Robot Daily Exam: GPT-6.3 Astra Scores 65.4 Out of 100",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason:
      "The five official Robot Daily Exam robot clips are silent screen recordings with no audio track, so the voiceover carries the track and no BGM is added",
  },
  createdAt: "2026-12-20",
  scenePlan: {
    minScenes: 4,
    maxScenes: 6,
    maxVoiceoverWords: 100,
    maxDurationSec: 40,
    reason:
      "Five scenes cover the 65.4 score hook, six ten-day scenes from Alibaba Token Foundry, Tencent and UCAS, the score gap at the peak, the code and notes rule, and the CTA; the script is 86 words.",
  },
  videoFit: 4,
  videoFitFormat: "demo-led",
  assetReady: 1,
  videoFitHook:
    "The hook opens on the official Galaxea R1 Pro housework clip from robot-daily-exam.com, with the 65.4 score card outside the picture in frame one.",
  videoFitEvidence:
    "assets/r1pro.mp4 480x600 4.5s official R1 Pro kitchen clip; assets/vega1.mp4 480x600 4.54s official Vega-1 clip; assets/mobile_aloha.mp4 480x600 4.5s official Mobile ALOHA clip; assets/franka_mobile.mp4 480x600 4.5s official Franka Mobile clip; assets/g1.mp4 480x600 4.5s official Unitree G1 clip; official leaderboard at robot-daily-exam.com (20 model-harness entries, scores out of 100, results as of 2026-12-19)",
  assetOrderReason:
    "The R1 Pro wheeled robot opens as the most recognizable embodiment of the formal ten-day exam; Vega-1 and Mobile ALOHA follow to show the multi-embodiment rule, the native score chart lands at the peak, and Franka Mobile closes the evidence before the CTA.",
  storySpine: {
    phenomenon:
      "Alibaba Token Foundry, Tencent and the University of Chinese Academy of Sciences released Robot Daily Exam on December 18, 2026. An agent acts as the robot in a simulated home, office, library, hospital, restaurant or supermarket for ten consecutive days, completing ten subtasks a day without resetting the scene. Only the code and notes the agent writes carry across days, and tasks are graded on the final state of the scene. The live official leaderboard lists 20 model-harness entries. GPT-6.3 Astra with Codex leads at 65.4 out of 100, ahead of GPT-6.2 Astra at 31.7 and GPT-6.2 Sol at 31.5; the best Chinese base model, Kimi K3.1 Pro with Codex, scores 6.6.",
    caveat:
      "All scores come from the official Robot Daily Exam leaderboard updated December 19, 2026; the December 18-19 Quantum Bit report used an earlier snapshot with GPT-6.2 Astra leading at 31.7. Scores were not independently re-run by this channel. The leaderboard shows motors mode by default and has a separate nav mode. Model harnesses affect scores, so base-model comparisons use the best listed entry for each model.",
    storyType: "benchmark-release",
  },
  topics: ["china-ai", "embodied-ai", "robotics", "benchmarks"],
  keyEntities: {
    companies: [
      "alibaba",
      "tencent",
      "university-of-chinese-academy-of-sciences",
      "openai",
      "moonshot-ai",
      "deepseek",
    ],
    people: [],
    models: ["gpt-6.2-astra", "gpt-6.2-sol", "kimi-k3.1-pro", "deepseek-v4.1-flash", "qwen4-max"],
  },
  dataPoints: [
    "Robot Daily Exam official site, 2026-12-19: six scenes (home, office, library, hospital, restaurant, supermarket), ten consecutive days per scene and ten subtasks per day with no reset; five embodiments (R1 Pro, Vega-1, G1, Mobile ALOHA, Franka Mobile).",
    "Robot Daily Exam official leaderboard, results as of 2026-12-19, motors mode: GPT-6.3 Astra / Codex 65.4; GPT-6.2 Astra / Codex 31.7; GPT-6.2 Sol / Codex 31.5; Kimi K3.1 Pro / Codex 6.6; DeepSeek V4.1 Flash / DeepSeek Harness 3.9; Qwen4 Max / Codex 3.6; 20 model-harness entries total.",
    "Quantum Bit report, 2026-12-18-19: RDE was released by Alibaba Token Foundry, Tencent and the University of Chinese Academy of Sciences; the headline says all large models score below 32 out of 100 after ten days of robot work.",
    "Robot Daily Exam official site: one Linux x64 machine with no GPU runs the Harbor tasks; agents write their own perception, navigation and grasping code, and only code and notes persist across days.",
  ],
  hashtags: ["#chinaai", "#robotics", "#embodiedai", "#ainews"],
  acronymExemptions: ["GPT", "RDE", "BENCHMARK"],
};
