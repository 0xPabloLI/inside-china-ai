// ByteDance FORCE 2026. The spine is one keynote, five launches, one number:
// the Seed-World demo opens on a single image becoming a walkable world, then
// the two text models, the video model, the token scale chart as the data
// peak, the world and 3D models, and the CTA. All motion clips are cut from
// the official Volcano Engine FORCE 2026 main forum replay, captured 2026-12-17.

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
      path: "assets/hook-seedworld.mp4",
      source:
        "Volcano Engine FORCE 2026 main forum replay: Seed-World 1.0 Preview gallery-to-painting demo, official event replay page, captured 2026-12-17",
      sourceUrl: "https://www.volcengine.com/live/event/force-2612",
      sourceLang: "zh",
      onScreenLanguage: "zh",
      textKind: "product",
      fit: "contain",
      fullWidth: true,
      fill: "flat",
      animation: "none",
      audioMode: "silent-by-design",
      videoStartOffsetMs: 0,
    },
    voiceover:
      "ByteDance packed five model launches into one keynote. One lets you step inside a single picture.",
    texts: {
      badge: "CHINA AI · FORCE 2026",
      subject: "MODEL LAUNCHES",
      bigNumber: "5",
    },
  },
  {
    id: 2,
    name: "text-models",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "T",
    retentionMechanism: "open-loop",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "video",
      path: "assets/tan-dai.mp4",
      source:
        "Volcano Engine FORCE 2026 main forum replay: Volcano Engine president Tan Dai on stage, official event replay page, captured 2026-12-17",
      sourceUrl: "https://www.volcengine.com/live/event/force-2612",
      sourceLang: "zh",
      onScreenLanguage: "zh",
      textKind: "product",
      fit: "contain",
      fill: "flat",
      animation: "none",
      audioMode: "silent-by-design",
      videoStartOffsetMs: 0,
    },
    voiceover:
      "Seed 2.2 Turbo gains audio input and stronger agents. Coze 2.2 Turbo is ByteDance's first coding agent model.",
    texts: {
      company: "SEED 2.2 + COZE 2.2",
      result: "AUDIO + CODE AGENT",
    },
  },
  {
    id: 3,
    name: "video-model",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "A",
    retentionMechanism: "pattern-interrupt",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "video",
      path: "assets/seedance-kungfu.mp4",
      source:
        "Volcano Engine FORCE 2026 main forum replay: Seedance 2.6 showcase with the Jet Li kung fu short, official event replay page, captured 2026-12-17",
      sourceUrl: "https://www.volcengine.com/live/event/force-2612",
      sourceLang: "zh",
      onScreenLanguage: "zh",
      textKind: "product",
      fit: "contain",
      fill: "flat",
      animation: "none",
      audioMode: "silent-by-design",
      videoStartOffsetMs: 0,
    },
    voiceover:
      "Seedance 2.6 ships in flagship and Flash tiers. ByteDance announced it with a Jet Li kung fu short.",
    texts: {
      company: "SEEDANCE 2.6",
      result: "FLAGSHIP + FLASH",
    },
  },
  {
    id: 4,
    name: "scale",
    visualType: "data",
    layout: "chart",
    arcRole: "peak",
    narrativeRole: "A",
    retentionMechanism: "data",
    mediaStrategy: "asset",
    media: null,
    voiceover:
      "ByteDance said Doubao now handles 400 trillion tokens a day. Its trillion-token customers jumped from 100 to 500.",
    texts: {
      label: "TRILLION-TOKEN CUSTOMERS",
      subtext: "DOUBAO 400T/DAY · 6× YOY",
      source: "VOLCANO ENGINE · FORCE 2026",
    },
    info: {
      relationship: "magnitude",
      chart: "column",
      data: [
        { label: "2025", value: 100 },
        { label: "2026", value: 500 },
      ],
      unit: "count",
      baseline: 0,
      sort: "none",
      highlight: "2026",
    },
  },
  {
    id: 5,
    name: "world-model",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "R",
    retentionMechanism: "loop-closure",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "video",
      path: "assets/seedworld-demos.mp4",
      source:
        "Volcano Engine FORCE 2026 main forum replay: Seed-World 1.0 Preview demo montage, official event replay page, captured 2026-12-17",
      sourceUrl: "https://www.volcengine.com/live/event/force-2612",
      sourceLang: "zh",
      onScreenLanguage: "zh",
      textKind: "product",
      fit: "contain",
      fill: "flat",
      animation: "none",
      audioMode: "silent-by-design",
      videoStartOffsetMs: 0,
    },
    voiceover:
      "Seed-World 1.0 preview turns one image into an interactive scene. Seed3D 3.0 pushes textures up to 8K.",
    texts: {
      company: "SEED-WORLD + SEED3D",
      result: "ONE IMAGE · 8K",
    },
  },
  {
    id: 6,
    name: "cta",
    visualType: "cta",
    layout: "hero-center",
    arcRole: "release",
    narrativeRole: "T-Tell",
    retentionMechanism: "loop-closure",
    media: null,
    voiceover:
      "Video generation is just 1.4% of ByteDance's inference tokens. Follow China AI News.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "5 LAUNCHES · 400T TOKENS/DAY",
      action: "FOLLOW FOR MORE",
      topic: "BYTEDANCE · FORCE 2026",
    },
  },
];

export const metadata = {
  title: "ByteDance FORCE 2026: Five Model Launches and 400 Trillion Tokens a Day",
  videoFit: 5,
  format: "demo-led",
  description:
    "ByteDance launched five models at FORCE 2026, from Seedance 2.6 to Seed-World 1.0.\n\nDoubao now handles 400 trillion tokens a day.\nFollow for more China AI news.",
  commentHook: "Would you step inside a single image if a world model built the scene?",
  trendingChecked: true,
  sources: [
    "https://www.volcengine.com/live/event/force-2612",
    "https://docs.volcengine.com/docs/ark/model-release-announcement?lang=zh",
    "https://www.ithome.com/1/042/950.htm",
    "https://mp.weixin.qq.com/s?__biz=MTMwNDMwODQ0MQ==&mid=2653119227&idx=1&sn=519a86b31c07d03483d1f72b3bc4e4a2",
    "https://www.bilibili.com/video/BV1qrm1zZEgb/",
  ],
};
