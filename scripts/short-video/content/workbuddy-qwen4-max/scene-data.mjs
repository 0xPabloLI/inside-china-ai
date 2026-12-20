// Tencent WorkBuddy adds Alibaba Qwen4-Max (Dec 19 2026). Stills explainer:
// the official English WorkBuddy hero opens the hook, the official workflow
// screenshot covers the integration, a native chart shows the web-development
// gap at the peak, and the user card closes on the office race before CTA.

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
      type: "image",
      path: "assets/workbuddy-official-hero.png",
      source:
        "Official English WorkBuddy homepage capture with logo, headline and product window, workbuddy.ai, 1440x1000, captured 2026-12-20",
      sourceUrl: "https://www.workbuddy.ai/",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "ui",
      fit: "contain",
      fullWidth: true,
      cropFocus: { x: 0.5, y: 0.45 },
      animation: "ken-burns",
      upscale: false,
    },
    voiceover:
      "Alibaba's Qwen4-Max just beat Tencent's own model on WorkBuddy's web coding test.",
    texts: {
      badge: "CHINA AI · OFFICE AGENTS",
      subject: "QWEN4-MAX × WORKBUDDY",
      bigNumber: "77",
    },
  },
  {
    id: 2,
    name: "built-in",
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
      path: "assets/workbuddy-official-features.png",
      source:
        "Official English WorkBuddy feature page capture showing the AI work partner workflow, workbuddy.ai, 1440x1000, captured 2026-12-20",
      sourceUrl: "https://www.workbuddy.ai/",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "ui",
      fit: "contain",
      fill: "flat",
      cropFocus: { x: 0.5, y: 0.5 },
      animation: "ken-burns",
      upscale: false,
    },
    textSafe: {
      rect: { x: 0, y: 0.45, width: 1, height: 0.3 },
      source: "manual",
    },
    voiceover:
      "Tencent said it added Qwen4-Max as a built-in model on December 19, with subscribers first while resources are tight.",
    texts: {
      company: "WORKBUDDY × QWEN",
      result: "SUBSCRIBERS FIRST",
    },
  },
  {
    id: 3,
    name: "web-bench",
    visualType: "data",
    layout: "chart",
    arcRole: "peak",
    narrativeRole: "A",
    retentionMechanism: "data",
    media: null,
    voiceover:
      "On WorkBuddy Bench, Qwen4-Max scores 77 in web development, ahead of Tencent's Hy4 at 74.1 points.",
    texts: {
      label: "WEB DEVELOPMENT · 25 MODELS",
      subtext: "QWEN4-MAX 77 · HY4 74.1",
      source: "WORKBUDDY BENCH · DEC 18 2026",
    },
    info: {
      relationship: "magnitude",
      chart: "bar",
      data: [
        { label: "Qwen4-Max", value: 77 },
        { label: "Tencent Hy4", value: 74.1 },
      ],
      unit: "points",
      baseline: 0,
      sort: "none",
      highlight: "Qwen4-Max",
    },
  },
  {
    id: 4,
    name: "office-race",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "A",
    retentionMechanism: "loop-closure",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "image",
      path: "assets/wb-mau-en.png",
      source:
        "English summary card of Analysys November 2026 China AI office monthly users: Doubao Work 86.28M, WorkBuddy 61.39M, Qwen Office 53.72M (1600x900)",
      sourceUrl: "https://www.guancha.cn/CaiJing/2026_12_19_913183.shtml",
      sourceLang: "zh",
      onScreenLanguage: "en",
      textKind: "slide",
      fit: "contain",
      fill: "flat",
      animation: "ken-burns",
      upscale: false,
    },
    voiceover:
      "According to Analysys, Qwen Office grew 88.1 percent in November, while Tencent's Hy4 still leads office tasks.",
    texts: {
      company: "CHINA AI OFFICE",
      result: "QWEN OFFICE +88.1%",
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
      "Tencent's own model may lose calls, but WorkBuddy keeps the user. Follow China AI News for the platform fight.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "QWEN4-MAX INSIDE WORKBUDDY",
      action: "FOLLOW FOR MORE",
      topic: "WORKBUDDY × QWEN4-MAX",
    },
  },
];

export const metadata = {
  title: "Tencent WorkBuddy Adds Alibaba Qwen4-Max, Which Beats Hy4 on Web Coding",
  videoFit: 3,
  format: "explainer",
  description:
    "Alibaba's Qwen4-Max just beat Tencent's own model on WorkBuddy's web coding test.\n\nTencent added Qwen4-Max as a built-in model on December 19, with subscribers first while resources are tight.",
  commentHook: "Will Tencent's own users pick Qwen4-Max over Hunyuan inside WorkBuddy?",
  trendingChecked: true,
  sources: [
    "https://www.guancha.cn/CaiJing/2026_12_19_913183.shtml",
    "https://www.workbuddy.ai/",
  ],
};
