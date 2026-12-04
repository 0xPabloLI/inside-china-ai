export const meta = {
  article: "china-microdrama-governance-2026-12-01",
  subject: "china-microdrama",
  pipelineId: "china-microdrama-governance",
  title: "China's Microdrama Reset: 195,000 Takedowns",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason:
      "News explainer; the real drama clips are muted so the English voiceover carries every number and the not-a-ban correction",
  },
  createdAt: "2026-12-04",
  // Eight beats: hook, the meeting, the takedown numbers, comment cleanup, the
  // not-a-ban contrast, the mechanism, the other measures, and a CTA. The
  // story has five official numbers plus one correction, so 40s is too tight.
  scenePlan: {
    minScenes: 7,
    maxScenes: 8,
    maxVoiceoverWords: 100,
    maxDurationSec: 48,
    reason:
      "Eight beats are needed to carry five official enforcement numbers and the correction that the tropes are being reduced, not banned.",
  },
  videoFit: 3,
  videoFitFormat: "news-explainer",
  assetReady: 1,
  videoFitHook:
    "A three-panel wall of real microdrama clips (CEO romance, rebirth, time travel) opens the film; the 16:9 band keeps all three genres visible.",
  videoFitEvidence:
    "assets/trope-wall-framed.mp4 4.8s 1080x760 real clips; assets/nrta-meeting.png 699x466 official NRTA meeting photo; assets/zhibi-book.mp4 4.5s 1080x608 real clip",
  assetOrderReason:
    "The three-panel clip wall has the highest motion energy and opens the film; the official meeting photo and the single drama clip follow as evidence.",
  storySpine: {
    phenomenon:
      "On 2026-12-01 the National Radio and Television Administration held a microdrama governance meeting and reported year-to-date enforcement: 195,000 title-instances taken offline, 280,000 duplicate works cleaned, 42,000 face-swap or voice-clone items removed, 959,000 promo posts cleaned, and 44 million comments removed.",
    caveat:
      "The counts are year-to-date title-instances (部次), not unique dramas. NRTA says it will sharply reduce the share of CEO romance, rebirth, revenge, sweet romance and time travel stories in rankings and recommendations; it does not ban the genres. The 42,000 figure is also title-instances, not unique people.",
    storyType: "policy-enforcement",
  },
  topics: ["china-ai", "microdrama", "short-drama", "content-regulation", "china-media"],
  keyEntities: {
    companies: ["nrta", "douyin", "hongguo", "tencent", "kuaishou"],
    people: [],
    models: [],
  },
  dataPoints: [
    "NRTA, 2026-12-01: 195,000 harmful or low-quality microdrama title-instances taken offline this year (19.5万部次).",
    "NRTA, 2026-12-01: 280,000 duplicate or homogenized works cleaned this year (28万部次).",
    "NRTA, 2026-12-01: 42,000 face-swap or voice-clone items cleaned this year (4.2万部次).",
    "NRTA, 2026-12-01: 959,000 harmful or low-quality promo posts cleaned this year (95.9万余条).",
    "NRTA, 2026-12-01: 44 million bad bullet comments removed this year (4400余万条).",
    "NRTA, 2026-12-01: platforms must sharply cut the share of CEO romance, rebirth, revenge, sweet romance and time travel titles; rankings and recommendation algorithms must not prioritize lookalike works.",
    "NRTA, 2026-12-01: cash-for-viewing ends by year-end; UGC microdramas need a dedicated upload entry and full review; minors get a mode and time locks.",
  ],
  hashtags: ["#chinaai", "#microdrama", "#chinanews", "#chinatech"],
};
