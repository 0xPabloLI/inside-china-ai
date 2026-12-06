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
  // Fourteen beats: a seven-panel wall, seven individual genre beats, the
  // meeting, two number scenes, the not-a-ban correction, the other measures,
  // and a CTA. The re-cut trades a single 4.8s three-panel hook for a 10.5s
  // wall that builds one genre at a time, then keeps the real clips on screen
  // between the official numbers.
  scenePlan: {
    minScenes: 14,
    maxScenes: 14,
    maxVoiceoverWords: 105,
    maxDurationSec: 55,
    reason:
      "Fourteen beats are needed to give seven genres individual clip beats and still carry five official enforcement numbers plus the not-a-ban correction.",
  },
  videoFit: 3,
  videoFitFormat: "news-explainer",
  assetReady: 1,
  videoFitHook:
    "A seven-panel wall of real microdrama clips builds one genre at a time and holds on all seven; the 4:3 wall fills the 820×619 hook band.",
  videoFitEvidence:
    "assets/trope-wall-7panel-hold.mp4 12.5s 1640x1238 real clips; assets/nrta-meeting.png 699x466 official NRTA meeting photo; seven individual beats from the 9-clip microdrama-clips catalog.",
  assetOrderReason:
    "The seven-panel clip wall has the highest motion energy and opens the film; the individual genre beats keep the real product on screen between the official numbers.",
  visualDensity: {
    kind: "microdrama",
    minDistinctMotionClips: 8,
    maxStillRuntimeShare: 0.3,
    maxShotSec: 3,
    minCutsPer15s: 4,
    allowedStillReasons: ["official-document", "meeting-photo", "quote-card"],
    categoryPool: [
      "CEO romance",
      "rebirth",
      "time travel",
      "family comedy",
      "family / elder romance",
      "family / period comeback",
      "revenge",
      "workplace comeback",
      "sweet romance",
    ],
    clips: [
      // Scene 1 — the seven-panel wall builds one panel every 1.5s.
      {
        scene: 1,
        source: "shen-qiao-wei-wan",
        category: "CEO romance",
        startSec: 42.0,
        endSec: 43.5,
        montage: true,
      },
      {
        scene: 1,
        source: "rebirth-home-day-one",
        category: "rebirth",
        startSec: 31.0,
        endSec: 32.5,
        montage: true,
      },
      {
        scene: 1,
        source: "zhi-bi",
        category: "time travel",
        startSec: 19.5,
        endSec: 21.0,
        montage: true,
      },
      {
        scene: 1,
        source: "shi-ba-sui-tai-nai-nai",
        category: "family comedy",
        startSec: 23.8,
        endSec: 25.3,
        montage: true,
      },
      {
        scene: 1,
        source: "xian-hun-hou-ai",
        category: "sweet romance",
        startSec: 72.0,
        endSec: 73.5,
        montage: true,
      },
      {
        scene: 1,
        source: "yin-ta-ru-shi",
        category: "revenge",
        startSec: 139.5,
        endSec: 141.0,
        montage: true,
      },
      {
        scene: 1,
        source: "bei-qiang-gong",
        category: "workplace comeback",
        startSec: 120.0,
        endSec: 121.5,
        montage: true,
      },

      // Individual beats — four reuse a wall source on a new window, two add
      // sources the wall does not carry.
      {
        scene: 2,
        source: "shen-qiao-wei-wan",
        category: "CEO romance",
        startSec: 44.0,
        endSec: 45.5,
        montage: true,
      },
      {
        scene: 3,
        source: "rebirth-home-day-one",
        category: "rebirth",
        startSec: 33.0,
        endSec: 34.5,
        montage: true,
      },
      {
        scene: 4,
        source: "zhi-bi",
        category: "time travel",
        startSec: 21.5,
        endSec: 23.0,
        montage: true,
      },
      {
        scene: 7,
        source: "jia-li-jia-wai",
        category: "family comedy",
        startSec: 138.0,
        endSec: 139.5,
        montage: true,
      },
      {
        scene: 9,
        source: "yin-ta-ru-shi",
        category: "revenge",
        startSec: 141.0,
        endSec: 142.5,
        montage: true,
      },
      {
        scene: 10,
        source: "shan-hun-lao-ban",
        category: "family / elder romance",
        startSec: 871.0,
        endSec: 872.5,
        montage: true,
      },
      {
        scene: 12,
        source: "bei-qiang-gong",
        category: "workplace comeback",
        startSec: 122.0,
        endSec: 123.5,
        montage: true,
      },
    ],
    stills: [
      // The only still: the official NRTA meeting photo is the record of the
      // 2026-12-01 meeting, not decoration.
      { scene: 5, reason: "meeting-photo" },
    ],
  },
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
