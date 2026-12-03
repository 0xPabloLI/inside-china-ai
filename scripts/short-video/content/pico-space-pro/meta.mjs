export const meta = {
  article: "pico-space-pro",
  subject: "pico",
  pipelineId: "pico-space-pro",
  title: "PICO Space Pro: 264g and an AI World Generator",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason: "No BGM by user preference; the official launch film is silent",
  },
  createdAt: "2026-12-03",
  scenePlan: {
    minScenes: 8,
    maxScenes: 9,
    maxVoiceoverWords: 155,
    maxDurationSec: 68,
  },
  // Measured from content/pico-space-pro/assets/ on 2026-12-03:
  // one 4.0s official launch-film cut, plus six official product/lifestyle stills.
  videoFit: 4,
  videoFitFormat: "demo-led",
  assetReady: 1,
  videoFitHook:
    "The PICO Space Pro fills the frame in the official launch film, with 264g on screen at frame one.",
  videoFitEvidence:
    "assets/pico-space-pro-hook.mp4 4.0s official launch-film cut, 1920x862, silent; assets/pico-hero-square.jpg 1080x982 official product visual; assets/split.ad4004a9e2.jpg 2920x1080 official split-hardware visual; assets/pico-micro-oled-crop.jpg 1080x1080 official Micro-OLED visual, text labels cropped out; assets/pico-sensors-crop.jpg 1080x600 official sensor visual, text labels cropped out; assets/card-sofa.9b9e766295.jpg 3000x1600 official lifestyle visual; assets/card-street.6cb39074ff.jpg 1305x696 official lifestyle visual",
  storySpine: {
    phenomenon:
      "ByteDance's PICO launched the Space Pro on 2026-12-02: a 264g split headset with dual 4K Micro-OLED displays, a compute puck linked by 100 Gbps fiber, 13 sensors, under 10ms latency, Doubao with 300+ commands, and Seedance Space one-sentence 180-degree immersive video. The China first-sale price was 13,499 yuan, about $2,026 at 6.6617 CNY/USD.",
    caveat:
      "The $2,026 figure is a conversion of the China first-sale price, not an official US price. PICO's 3,000+ minutes is launch content, and the headset still depends on AI-generated video to widen the library.",
    storyType: "product-launch",
  },
  topics: ["china-ai", "pico", "bytedance", "xr", "spatial-computing", "generative-ai"],
  keyEntities: {
    companies: ["bytedance", "pico", "doubao", "seedance"],
    people: [],
    models: ["pico-space-pro", "seedance-space"],
  },
  dataPoints: [
    "PICO official product page, 2026-12-02: PICO Space Pro weighs 264g; dual Micro-OLED, 3840x3552 per eye, 3875 PPI, center clarity above 45 PPD, 90Hz, 105-degree FOV.",
    "PICO official: split architecture puts battery and compute in a separate unit; 100 Gbps fiber link, under 0.01ms transmission latency, 4.2mm cable; end-to-end latency under 10ms.",
    "PICO official: 13 sensors, including 4 DoF cameras, 2 color passthrough cameras, 2 face-tracking cameras, 4 eye-tracking cameras and 1 dToF depth sensor.",
    "PICO official: Doubao is always available by voice, supports 300+ control commands, and uses the SeedRealtime full-duplex audio-video model for real-time visual understanding.",
    "PICO official: Seedance Space is built by ByteDance Seed on Seedance 2.5, supports one-sentence 180-degree immersive video, 16K-class center clarity, and real-time 2D-to-3D conversion.",
    "PICO official: 3,000+ minutes of immersive content at launch, 1 hour per day; 900+ VR/MR games and apps.",
    "Zhidx, 2026-12-02: PICO Space Pro list price 15,999 yuan, first-sale price 13,499 yuan; ByteDance's first flagship headset in more than two years.",
    "CNY/USD 6.6617 on 2026-12-03 (Sina Finance): 13,499 yuan = about $2,026; used only for the English USD conversion.",
  ],
  hashtags: ["#chinaai", "#pico", "#bytedance", "#technews", "#chinatech"],
};
