export const meta = {
  article: "sensenova-69-flash",
  subject: "sensetime",
  pipelineId: "sensenova-69-flash",
  title: "SenseTime SenseNova 6.9 Flash: The Louvre, 3D Worlds and Video for 15 Cents",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason:
      "The three official SenseTime demo clips are cut silent (the 3D films have no source track at all); the English voiceover carries the track and no BGM is added in Stage 4",
  },
  createdAt: "2026-12-17",
  scenePlan: {
    minScenes: 6,
    maxScenes: 6,
    maxVoiceoverWords: 100,
    maxDurationSec: 48,
    reason:
      "Six scenes cover the Louvre demo, the Blender 3D worlds, the Code2Video short, the API price chart as the data peak, the benchmark and domestic-chip claims, and the CTA. The script is 95 words, so a 48s cap leaves room for TTS pauses without padding the story.",
  },
  videoFit: 5,
  videoFitFormat: "demo-led",
  assetReady: 1,
  videoFitHook:
    "The official Louvre demo opens on an empty field and grows a medieval castle, the palace, and the glass pyramid from it; the first frames put the text-to-3D claim on screen before the voiceover names it.",
  videoFitEvidence:
    "assets/louvre-growth.mp4 1920x1080 12.0s official SenseTime launch page, 《卢浮宫》 architectural growth demo 0-12s; assets/embodied-training.mp4 1920x1080 11.0s official SenseTime launch page, 《具身虚拟训练场》 robot grasp and scene montage 0-11s; assets/pelican-fish.mp4 1920x1080 12.0s official SenseTime launch page, Code2Video 《鹈鹕和小鱼》 14-26s; four 1920x1080 stills cut from the same official clips (still-louvre-castle.jpg, still-louvre-pyramid.jpg, still-library.jpg, still-embodied.jpg) plus two official launch-page graphics (still-benchmark.png 1080x587 six-panel benchmark chart, still-rsi.png 1080x1260 RSI infographic)",
  assetOrderReason:
    "The Louvre film opens because it turns the text-to-3D claim into visible motion within the first two seconds. The embodied training ground follows as the editable-world proof, the Code2Video short shows generated video, the price chart carries the data peak, and the claims card plus CTA close.",
  storySpine: {
    phenomenon:
      "SenseTime released SenseNova 6.9 Flash on December 14, 2026. It unifies understanding and generation in one architecture, works with Blender to build editable 3D scenes (official demos include the Louvre, a ring-corridor library, and an embodied robot training ground), and writes code to generate video (Code2Video, including the short 《鹈鹕和小鱼》). SenseTime lists the API at 1 yuan per million input tokens and 4 yuan per million output tokens, with cached input at 0.1 yuan.",
    caveat:
      "The benchmark claim (DeepSWE, AutomationBench, WorkBuddyBench: ahead of models within 1T parameters, ahead of about 3T models on some tests), the 10x training speedup, the 5x cluster token throughput, and the target that domestic chips carry at least 80% of inference services in the first half of 2027 are all SenseTime's own published figures, not independently audited. The 3D films were made with Blender in the loop, not by the model alone. Prices are the official China list price; the English cut converts 1 yuan and 4 yuan to about 15 and 60 cents at the live rate.",
    storyType: "model-launch",
  },
  topics: ["china-ai", "sensetime", "sensenova", "3d-generation", "code2video", "multimodal"],
  keyEntities: {
    companies: ["sensetime"],
    people: [],
    models: ["sensenova-6.9-flash"],
  },
  dataPoints: [
    "SenseTime official news, 2026-12-14: SenseNova 6.9 Flash is a unified understanding-and-generation architecture; in Blender it builds editable 3D scenes from a text description, and it can generate video through code (Code2Video).",
    "SenseTime official news, 2026-12-14: official demos include 《卢浮宫》 (architectural growth from an empty site), 《环廊图书馆》 (editable Blender interior), 《具身虚拟训练场》 (interactive grasp, carry and navigation environments), and the Code2Video short 《鹈鹕和小鱼》.",
    "SenseTime official news, 2026-12-14: on DeepSWE, AutomationBench and WorkBuddyBench the model leads models within 1T parameters and exceeds about 3T models on some evaluations.",
    "SenseTime official news, 2026-12-14: API pricing is 1 yuan per million input tokens, 4 yuan per million output tokens, and 0.1 yuan for cached input.",
    "SenseTime official news, 2026-12-14: Moore Threads MTT S5000, Cambricon MLU590 and MetaX C500 have completed adaptation; domestic chips already carry daily trillion-level token online inference, about 30% of training hours come from idle inference compute, and the target is at least 80% of inference services on domestic chips in the first half of 2027.",
    "Topic-selection report 2026-12-16 (SenseNova 6.9 Flash entry): videoFit 5, format demo-led, hook from the official 《卢浮宫》 Blender rebuild clip; all benchmark figures are SenseTime self-reported.",
  ],
  hashtags: ["#chinaai", "#sensetime", "#sensenova", "#aivideo"],
};
