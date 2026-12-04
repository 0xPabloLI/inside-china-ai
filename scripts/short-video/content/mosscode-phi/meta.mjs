export const meta = {
  article: "mosscode-phi",
  subject: "mosscode",
  pipelineId: "mosscode-phi",
  title: "MossCode PHI: A Watch That Splits Into Three",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason:
      "No BGM by user preference; official MossCode product films are used as silent prototype renders",
  },
  createdAt: "2026-12-04",
  // Three physical modes plus the funding and the pre-launch caveat.
  scenePlan: {
    minScenes: 6,
    maxScenes: 7,
    maxVoiceoverWords: 100,
    maxDurationSec: 40,
  },
  videoFit: 4,
  hookVisualPriorityReason:
    "The official hero image shows the detached dial and screenless band in one frame; the 16:9 side-profile film is unreadable at thumbnail scale.",
  videoFitFormat: "demo-led",
  assetReady: 1,
  videoFitHook:
    "The official hero still shows the detached dial and screenless band in one frame; 9.9G and the three-mode idea land on frame one.",
  videoFitEvidence:
    "assets/phi-band.mp4 1920x1080 25fps 5.0s H.264 official charging/sleep render; assets/phi-bike.mp4 770x1080 30fps 5.0s H.264 official bike-mode render; assets/phi-funding-hero.jpg 1440x892 official product hero; assets/phi-funding-bg.jpg 1080x1920 blurred/darkened official product render; assets/phi-cycling.jpg 1560x2752 official cycling campaign still",
  storySpine: {
    phenomenon:
      "MossCode, a Shenzhen wearable startup founded in 2024, raised a Pre-A round led by rednote with Sequoia China joining. Its first product, PHI, is a modular sports watch: a screenless 9.9-gram band stays on the wrist, while a detachable dial turns the system into a GPS watch or a handlebar bike computer. The company says the full watch lasts up to 15 days, the band up to five days, and bike navigation up to 25 hours. PHI is in closed beta and planned for a Q1 2027 overseas launch.",
    caveat:
      "PHI is pre-launch. The official films are marketing renders, not an independent demo or a retail unit. The 15-day and 25-hour figures are vendor claims. The 1.54-inch display is listed at 1,500 nits on MossCode's own page; a third-party article says 2,000 nits, so this cut uses the official 1,500-nit figure and avoids the conflict.",
    storyType: "product-funding",
  },
  topics: ["china-ai", "mosscode", "phi", "wearables", "sports-tech", "funding"],
  keyEntities: {
    companies: ["mosscode", "rednote", "sequoia-china", "luxshare"],
    people: [],
    models: ["MossCode PHI", "Mentat AI"],
  },
  dataPoints: [
    "36Kr, 2026-12-02: MossCode completed a Pre-A round of several hundred million yuan, led by rednote, with Sequoia China joining and existing investors XVC and Crystal Stream adding.",
    "36Kr, 2026-12-02: MossCode was founded in 2024; PHI has completed engineering validation, is in closed beta, and is planned for a Q1 2027 launch. Luxshare manufactures the first product.",
    "MossCode official hybrid-training page, captured 2026-12-04: the screenless Band weighs 9.9g and tracks heart rate, HRV and sleep continuously; the full watch is rated at up to 15 days, the Band at up to 5 days.",
    "MossCode official cycling page, captured 2026-12-04: the Dial becomes a bike computer with offline maps, dual-band GNSS, ANT+ and Bluetooth sensor support; bike navigation is rated at up to 25 hours. The display is a 1.54-inch AMOLED at 1,500 nits.",
    "Tencent News / Shenzhen Bay, 2026-12-02: PHI has three modes (watch, 9.9g band, bike computer), a 5-day band battery, reverse charging from the dial, and a planned Q1 2027 overseas launch.",
    "MossCode official beta page, captured 2026-12-04: Beta Round 2 is open; the current beta version is a work in progress and may have bugs or performance issues.",
  ],
  hashtags: ["#chinaai", "#mosscode", "#chinatech", "#funding"],
};
