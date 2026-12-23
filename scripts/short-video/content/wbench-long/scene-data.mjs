// WBench-Long (Meituan LongCat x Fudan, Dec 2026). The official project-page
// hero montage opens the hook, the official teaser grid shows the revisit
// setup, a native chart lands the memory collapse at the peak, the official
// scene grid shows the test environments, and the CTA closes.

export const scenes = [
  {
    id: 1,
    name: "hook",
    visualType: "hook",
    layout: "media-led",
    hookFamily: "question",
    arcRole: "establisher",
    narrativeRole: "S",
    retentionMechanism: "curiosity-gap",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "video",
      path: "assets/wbench-hero-a-hd.mp4",
      source:
        "WBench-Long official project page hero.mp4, first 7 seconds of the silent 14s montage, resampled 2x to 1280x768 and split into two evidence segments, captured 2026-12-20",
      sourceUrl: "https://meituan-longcat.github.io/WBench/long/",
      sourceLang: "en",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fullWidth: true,
      fill: "flat",
      animation: "none",
      audioMode: "silent-by-design",
      videoStartOffsetMs: 0,
    },
    voiceover:
      "Can a world model still remember the room after you walk through it for an hour?",
    texts: {
      badge: "CHINA AI · WORLD MODEL TEST",
      subject: "WBENCH-LONG",
      bigNumber: "60 MIN",
    },
  },
  {
    id: 2,
    name: "benchmark",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "T",
    retentionMechanism: "open-loop",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "image",
      path: "assets/teaser.png",
      source:
        "WBench-Long official project-page teaser figure, 2065x458, showing four models returning to the starting view over one hour",
      sourceUrl: "https://meituan-longcat.github.io/WBench/long/static/teaser.png",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "chart",
      fit: "contain",
      fill: "flat",
      cropFocus: { x: 0.5, y: 0.4 },
      animation: "ken-burns",
      upscale: false,
    },
    voiceover:
      "Fudan University and Meituan's LongCat team built a benchmark with 840 navigation sessions across 120 scenes.",
    texts: {
      company: "CHINA AI LABS",
      result: "840 SESSIONS",
    },
  },
  {
    id: 3,
    name: "memory-drop",
    visualType: "data",
    layout: "chart",
    arcRole: "peak",
    narrativeRole: "A",
    retentionMechanism: "data",
    media: null,
    voiceover:
      "The team said the strongest model passed 82.52% of revisits within two minutes, but only 19.39% beyond ten.",
    texts: {
      label: "REVISIT PASS RATE · STRONGEST MODEL",
      subtext: "MEMORY FADES AFTER 10 MINUTES",
      source: "WBENCH-LONG · FUDAN × MEITUAN",
    },
    info: {
      relationship: "magnitude",
      chart: "bar",
      data: [
        { label: "Within 2 min", value: 82.52 },
        { label: "Beyond 10 min", value: 19.39 },
      ],
      unit: "%",
      baseline: 0,
      sort: "none",
      highlight: "Within 2 min",
    },
  },
  {
    id: 4,
    name: "failure-modes",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "A",
    retentionMechanism: "loop-closure",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "video",
      path: "assets/wbench-hero-b-hd.mp4",
      source:
        "WBench-Long official project page hero.mp4, final 7 seconds of the silent 14s montage, resampled 2x to 1280x768 and split into two evidence segments, captured 2026-12-20",
      sourceUrl: "https://meituan-longcat.github.io/WBench/long/",
      sourceLang: "en",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fill: "flat",
      animation: "none",
      audioMode: "silent-by-design",
      videoStartOffsetMs: 0,
    },
    voiceover:
      "According to the benchmark, nearly half of 17 open-weight models hit generation limits within minutes, and control drift appears over an hour.",
    texts: {
      company: "17 OPEN MODELS",
      result: "CONTROL DRIFT",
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
      "The authors call an hour of consistent interaction an open challenge. Follow China AI News for more.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "WBENCH-LONG · 120 SCENES",
      action: "FOLLOW FOR MORE",
      topic: "WORLD MODEL BENCHMARK",
    },
  },
];

export const metadata = {
  title: "Meituan and Fudan's WBench-Long Finds World Models Forget a Room Within Minutes",
  videoFit: 4,
  format: "demo-led",
  description:
    "Can a world model still remember the room after you walk through it for an hour?\n\nWBench-Long tested 17 open-weight models over 840 sessions; the top revisit rate fell from 82.52% to 19.39%.",
  commentHook: "Would you trust a world model that forgets the room after ten minutes?",
  trendingChecked: true,
  sources: [
    "https://meituan-longcat.github.io/WBench/long/",
    "https://arxiv.org/abs/2612.05396",
    "https://github.com/meituan-longcat/WBench",
  ],
};
