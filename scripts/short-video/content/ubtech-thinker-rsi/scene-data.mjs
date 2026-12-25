// UBTech Thinker-RSI (Dec 20 2026). Five-scene research cut: the official
// stack-bowls three-camera simulation opens the hook, an official project frame
// carries the Thinker-WM prediction beat, a gain chart lands the benchmark
// numbers, a later project frame carries the real-robot and token-savings beat,
// and the CTA closes.

export const scenes = [
  {
    id: 1,
    name: "hook",
    visualType: "hook",
    layout: "media-led",
    hookFamily: "result-first",
    arcRole: "establisher",
    narrativeRole: "S",
    retentionMechanism: "curiosity-gap",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "video",
      path: "assets/thinker-rsi-stack-bowls.mp4",
      source:
        "UBTech Thinker-RSI official project-page stack-bowls three-camera simulation clip, 1920x1080, 35.0s, no audio stream, captured 2026-12-21",
      sourceUrl: "https://thinkercosmos.ubtrobot.com/thinker-rsi/",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "ui",
      fit: "contain",
      fullWidth: true,
      fill: "flat",
      animation: "none",
      videoStartOffsetMs: 0,
    },
    voiceover:
      "UBTech's Thinker-RSI brings recursive self-improvement to a humanoid robot's full-body control, improving itself across simulation and real hardware.",
    texts: {
      subject: "UBTECH THINKER-RSI",
      bigNumber: "44%",
    },
  },
  {
    id: 2,
    name: "world-model",
    visualType: "narrative",
    layout: "media-bottom-bar",
    arcRole: "initial",
    narrativeRole: "T",
    retentionMechanism: "open-loop",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "image",
      mode: "card",
      path: "assets/thinker-2s.jpg",
      source:
        "UBTech Thinker-RSI official project-page review-loop frame at 2s, English UI, 1920x1080, captured 2026-12-21",
      sourceUrl: "https://thinkercosmos.ubtrobot.com/thinker-rsi/",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "ui",
      fit: "contain",
      animation: "ken-burns",
      upscale: false,
    },
    stillInsteadOfVideoReason:
      "The official board names the review loop and three candidate forecasts that the performance-only clip does not show in a readable form.",
    voiceover:
      "UBTech said its Thinker-WM world model predicts six future moments of multi-view color and depth video before every action.",
    texts: {
      company: "CHINA AI · UBTECH",
      action: "THINKER-WM",
      result: "COLOR + DEPTH",
    },
  },
  {
    id: 3,
    name: "benchmark-gains",
    visualType: "data",
    layout: "chart",
    arcRole: "peak",
    narrativeRole: "A",
    retentionMechanism: "data",
    media: null,
    voiceover:
      "UBTech reported RoboColiseum jumps from fourteen percent to thirty-two, and DexJoCo rises ten points to sixty-five.",
    texts: {
      label: "BENCHMARK GAIN · RSI",
      subtext: "ROBOCOLISEUM: 14% → 32%",
      source: "UBTECH PROJECT PAGE · DEC 20 2026",
    },
    info: {
      relationship: "magnitude",
      chart: "bar",
      data: [
        { label: "RoboDojo", value: 4 },
        { label: "RoboDojo + depth", value: 16 },
        { label: "RoboColiseum", value: 18 },
        { label: "DexJoCo", value: 10 },
      ],
      unit: "pts",
      baseline: 0,
      sort: "none",
      highlight: "RoboColiseum",
    },
  },
  {
    id: 4,
    name: "real-robot",
    visualType: "narrative",
    layout: "media-bottom-bar",
    arcRole: "initial",
    narrativeRole: "A",
    retentionMechanism: "loop-closure",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "image",
      mode: "card",
      path: "assets/thinker-28s.jpg",
      source:
        "UBTech Thinker-RSI official project-page execution-review frame at 28s, English UI, 1920x1080, captured 2026-12-21",
      sourceUrl: "https://thinkercosmos.ubtrobot.com/thinker-rsi/",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "ui",
      fit: "contain",
      animation: "ken-burns",
      upscale: false,
    },
    stillInsteadOfVideoReason:
      "The official board shows the three-stage execution review and measured checkpoints that the raw clip leaves implicit.",
    voiceover:
      "UBTech said on real Walker C1 robots, grasping success climbs from six percent to forty-four. Trajectory completion reaches one hundred percent, with about ninety percent fewer tokens.",
    texts: {
      company: "WALKER C1",
      action: "REAL ROBOT",
      result: "GRASP 6% → 44%",
    },
  },
  {
    id: 5,
    name: "cta",
    visualType: "cta",
    layout: "hero-center",
    arcRole: "release",
    narrativeRole: "T-Tell",
    retentionMechanism: "loop-closure",
    media: null,
    voiceover:
      "The team calls it a step toward robots that keep improving themselves. Follow China AI News for more Chinese robotics.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "UBTECH THINKER-RSI",
      action: "FOLLOW FOR MORE",
      topic: "RECURSIVE SELF-IMPROVEMENT",
    },
  },
];

export const metadata = {
  title: "UBTech Thinker-RSI Brings Recursive Self-Improvement to Humanoid Robot Control",
  videoFit: 4,
  format: "demo-led",
  description:
    "UBTech's Thinker-RSI applies recursive self-improvement to humanoid whole-body control.\n\nIts Thinker-WM predicts six future moments, while real Walker C1 grasp success rises from 6% to 44%.",
  commentHook: "Can a robot improve its own control policy across simulation and real hardware?",
  trendingChecked: true,
  sources: [
    "https://www.qbitai.com/2026/12/518015.html",
    "https://thinkercosmos.ubtrobot.com/thinker-rsi/",
    "https://arxiv.org/abs/2612.18668",
  ],
};