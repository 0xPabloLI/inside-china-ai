export const meta = {
  article: "sensenova-realita",
  subject: "sensetime",
  pipelineId: "sensenova-realita",
  title: "SenseNova Realita: One Photo, 24 Hours of Live Digital Human",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason:
      "The official demo clips are visual evidence; their source tracks are muted so the English voiceover stays clean, and no BGM is added in Stage 4",
  },
  createdAt: "2026-12-14",
  scenePlan: {
    minScenes: 6,
    maxScenes: 6,
    maxVoiceoverWords: 100,
    maxDurationSec: 44,
    reason:
      "Six scenes carry the hook, the open-source context, the prompt-switch mechanism, the 24-hour proof, the speed and cartoon range, and the caveat plus CTA. The script is 91 words, so a 44s cap leaves room for TTS pauses without padding the story.",
  },
  videoFit: 5,
  videoFitFormat: "demo-led",
  assetReady: 1,
  assetOrderReason:
    "The skiing demo opens because it is the strongest motion proof that one still image becomes a speaking, moving character. The 24-hour comparison is a four-panel still and cannot carry the first two seconds; it appears later as the consistency proof.",
  storySpine: {
    phenomenon:
      "SenseTime published SenseNova Realita on December 11, 2026. The model takes one reference image plus text or audio and streams a lip-synced digital human in 17-frame blocks. Official demos show prompt switches every 0.71 seconds, a 24-hour continuous run, and a 768p benchmark at about 25 fps on eight RTX 5090s.",
    caveat:
      "The 24-hour run, 25 fps, and 1.43-second first-frame latency are official benchmark conditions, not universal numbers for every deployment. The code is Apache 2.0; the weights are distributed separately. The API is aimed at enterprise trials, not a plug-and-play consumer product.",
    storyType: "model-release",
  },
  topics: ["china-ai", "digital-human", "video-generation", "sensetime", "real-time"],
  keyEntities: {
    companies: ["sensetime"],
    people: [],
    models: ["sensenova-realita"],
  },
  dataPoints: [
    "SenseTime official news, 2026-12-11: SenseNova Realita takes one reference image plus text or audio and generates a lip-synced digital human in 17-frame blocks.",
    "SenseTime project page: eight RTX 5090s reach 25.34 fps at 768p with a 1.43-second first-frame latency; four RTX 5090s reach 27.77 to 29.94 fps at 544p.",
    "SenseTime project page: the same character can stream for up to 24 hours with face, clothing, and background consistency.",
    "GitHub README: the code is Apache 2.0 and the weights are distributed separately; one RTX 5090 32GB can run RefA2V or RefA2VA in FP8, but single-card support does not mean single-card 24 fps.",
    "Machine Heart, 2026-12-11: the official 22-second prompt-switch demo uses 31 motion prompts, an average of 0.71 seconds per prompt; the model also drives a 3D cartoon robot and a red panda from stills.",
    "Pandaily and QbitAI, 2026-12-11: the API is reported in Lite 544x960 and Pro 768x1344 tiers at 59 and 99 RMB per hour; the official project page does not list prices, so the price is secondary reporting.",
  ],
  hashtags: ["#chinaai", "#sensetime", "#aivideo", "#videogen"],
};
