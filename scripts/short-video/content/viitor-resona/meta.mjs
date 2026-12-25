export const meta = {
  article: "viitor-resona-2026-12-22",
  subject: "viitor-resona",
  pipelineId: "viitor-resona",
  title: "China's ViiTor-Resona Redubs 30-Minute Video for 1% of the Compute",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason:
      "Both official demo clips carry source audio and play it at a quiet bed under the voiceover; no BGM is added",
  },
  createdAt: "2026-12-22",
  scenePlan: {
    minScenes: 4,
    maxScenes: 6,
    maxVoiceoverWords: 100,
    maxDurationSec: 40,
    reason:
      "Five scenes carry the 30-minute redub hook, the multi-track generation, the 1%-compute chart, the one-line edit demo, and the track-separation CTA; the script is 92 words.",
  },
  deliveryNotes: "ViiTor-Resona uses official 16:9 demo clips with their corner labels replaced by English labels; no vertical official asset exists.",
  videoFit: 5,
  videoFitFormat: "demo-led",
  assetReady: 1,
  videoFitHook:
    "The hook opens on the official ViiTor-Resona multilingual dubbing demo, a period-costume dialogue scene, with 30 MIN as the bigNumber outside the picture in frame one.",
  videoFitEvidence:
    "assets/resona-dub-en.mp4 1920x1080 62.5s official dubbing demo with source audio; assets/resona-bgm-en.mp4 1920x1080 30.2s official BGM-swap demo with source audio; official-frame stills in assets/",
  assetOrderReason:
    "The multilingual dubbing demo opens because it shows the model's headline audio-visual sync in motion immediately; the BGM swap carries multi-track generation; the chart lands the compute claim; a later segment of the dubbing demo carries the one-line edit; the CTA closes on track separation.",
  storySpine: {
    phenomenon:
      "Yunshang Qulü (LiveData) released ViiTor-Resona, an audio-video generation and editing model that takes video and instructions as input, understands character actions, emotion, and scene, and generates or edits dialogue, background music, and ambient sound effects. It supports videos up to 30 minutes, separates dialogue, music, and sound effects into tracks, preserves speaker timbre and background in local line edits, and handles multilingual dubbing and sync repair.",
    caveat:
      "The 30-minute limit, track separation, and one-line editing come from LiveData's launch page; the 1%-of-mainstream-compute claim comes from Xinzhiyuan's coverage, not independent benchmarking. All official demos are 16:9 and sit in a contained full-width band on the 9:16 canvas.",
    storyType: "model-launch",
  },
  topics: ["china-ai", "ai-audio", "viitor-resona", "livedata", "aivideo"],
  keyEntities: {
    companies: ["livedata", "viitor"],
    people: [],
    models: ["viitor-resona"],
  },
  dataPoints: [
    "LiveData launch page, 2026-12-03: ViiTor-Resona processes videos up to 30 minutes, generates dialogue, BGM and sound effects, and separates them into independent tracks.",
    "LiveData launch page, 2026-12-03: The model edits a single line while keeping the original speaker's timbre, emotion, and background audio, and detects out-of-sync dialogue for redubbing.",
    "Xinzhiyuan, 2026-12-21: The full redubbing compute cost is about 1% of a mainstream video generation model's.",
  ],
  hashtags: ["#chinaai", "#aivideo", "#ainews"],
  acronymExemptions: ["AI", "BGM", "VIITOR", "RESONA", "LIVEDATA", "XINZHIYUAN", "MIN"],
};