export const meta = {
  article: "wbench-long-2026-12-17",
  subject: "wbench-long",
  pipelineId: "wbench-long",
  title: "Meituan and Fudan's WBench-Long Finds World Models Forget a Room Within Minutes",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason:
      "The official project page carries one silent 14-second montage that opens the video as evidence; no official soundtrack or launch film was found, so the voiceover carries the track and no BGM is added",
  },
  createdAt: "2026-12-20",
  scenePlan: {
    minScenes: 4,
    maxScenes: 6,
    maxVoiceoverWords: 100,
    maxDurationSec: 40,
    reason:
      "Five scenes carry the one-hour question, the benchmark design, the revisit-memory data peak, the failure modes, and the CTA; the script is 87 words.",
  },
  videoFit: 4,
  videoFitFormat: "demo-led",
  assetReady: 1,
  videoFitHook:
    "The hook opens on the official WBench-Long hero.mp4 montage from the project page, showing the hour-long navigation worlds with the 60-minute bigNumber outside the picture.",
  videoFitEvidence:
    "assets/wbench-hero-hd.mp4 1280x768 resampled from the official 640x384 silent project-page hero clip; assets/teaser.png, decay.png, scenes.jpg, sessions.png, revisits.jpg official project-page stills",
  assetOrderReason:
    "The official hero montage shows the worlds first; the teaser grid shows four models returning to the start at eight timestamps; the native chart at the peak lands the memory collapse; the scene grid shows the 120 environments before the CTA.",
  storySpine: {
    phenomenon:
      "Fudan University and the Meituan LongCat team published WBench-Long, a benchmark for interactive world models from one minute to one hour. It has 840 first-person navigation sessions across 120 scenes, with durations from one minute to sixty minutes and 15 metrics, and evaluates 17 open-weight models. The strongest model passed 82.52% of revisits within two minutes but only 19.39% beyond ten minutes. Nearly half of the 17 models reached their native generation limits within minutes; 6 of 9 models that generated continuously for an hour showed a statistically significant rise in rotation error, and optical flow confirmed a loss of turn direction in 3. The authors describe sustained control and spatial memory as open challenges.",
    caveat:
      "The official project page labels its results as an evaluation of 17 open-weight models under its own WBench-Long protocol; the revisit pass rates and failure counts are benchmark results, not independent third-party tests. The hero clip is a 14-second silent montage from the official project page, upscaled 2x for 720p presentation.",
    storyType: "open-source-release",
  },
  topics: ["china-ai", "world-models", "benchmark", "open-source"],
  keyEntities: {
    companies: ["meituan", "fudan-university", "longcat"],
    people: [
      "Kaining Ying",
      "Hengrui Hu",
      "Siyu Ren",
      "Fengjiao Chen",
      "Xuezhi Cao",
      "Henghui Ding",
    ],
    models: ["WorldCrafter", "AlayaWorld", "WorldPlay2", "Zing-0.5", "HelixWorld", "Lyra 2.0"],
  },
  dataPoints: [
    "Official WBench-Long project page, 2026-12-18: 840 first-person navigation sessions across 120 scenes, 1 to 60 minutes per session, 17 open-weight models and 15 metrics.",
    "Official WBench-Long project page: the strongest model passed 82.52% of revisits within 2 minutes but only 19.39% beyond 10 minutes.",
    "Official WBench-Long project page: nearly half of 17 models reach their native generation limits within minutes; 6 of 9 hourly continuous models show statistically significant rotation-error rise, and 3 lose turn direction on optical flow.",
  ],
  hashtags: ["#chinaai", "#ai", "#futuretech", "#technews"],
  acronymExemptions: ["AI", "WBENCH"],
};
