// Physical Intelligence pi one (Dec 16 2026). Demo-led cut:
// the official pi one preview loop opens the hook, the wire-harness demo
// carries the real-task claim, a native chart shows the 413-second horizon at
// the peak, the English summary card backs throughput, then CTA.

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
      path: "assets/pi1-preview.mp4",
      source:
        "Physical Intelligence pi one official preview loop: pi one mark between two robotic arms, official PI blog, 1280x720, captured 2026-12-19",
      sourceUrl: "https://www.pi.website/blog/pi1",
      sourceLang: "en",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fullWidth: true,
      fill: "flat",
      animation: "none",
      audioMode: "silent-by-design",
      videoStartOffsetMs: 100,
    },
    voiceover:
      "Physical Intelligence built its new pi one model on Alibaba's Qwen family. It now runs tasks for almost seven minutes.",
    texts: {
      badge: "CHINA AI · EMBODIED AI",
      subject: "PI ONE ON QWEN3",
      bigNumber: "6:53",
    },
  },
  {
    id: 2,
    name: "wire-harness",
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
      path: "assets/demo-wire-harness.mp4",
      source:
        "Physical Intelligence pi one wire-harness robot demo clip via Quantum Bit, 818x491, captured 2026-12-19",
      sourceUrl: "https://www.qbitai.com/2026/12/517636.html",
      sourceLang: "zh",
      onScreenLanguage: "en",
      textKind: "ui",
      fit: "contain",
      fill: "flat",
      animation: "none",
      audioMode: "silent-by-design",
      videoStartOffsetMs: 0,
    },
    textSafe: {
      rect: { x: 0, y: 0.45, width: 1, height: 0.3 },
      source: "manual",
    },
    voiceover:
      "Physical Intelligence said that on a 23-minute wire-harness task, pi one gets more than halfway through, up from about a fifth.",
    texts: {
      company: "WIRE HARNESS TASK",
      result: "52% VS 22%",
    },
  },
  {
    id: 3,
    name: "horizon",
    visualType: "data",
    layout: "chart",
    arcRole: "peak",
    narrativeRole: "A",
    retentionMechanism: "data",
    media: null,
    voiceover:
      "On long tasks, pi one reaches a 413-second horizon. Pi 0.7 managed 39 seconds eight months ago.",
    texts: {
      label: "TASK TIME HORIZON",
      subtext: "413S VS 39S",
      source: "PHYSICAL INTELLIGENCE · DEC 16 2026",
    },
    info: {
      relationship: "magnitude",
      chart: "bar",
      data: [
        { label: "Pi 0.5", value: 8 },
        { label: "Pi 0.7", value: 39 },
        { label: "Pi 1", value: 413 },
      ],
      unit: "seconds",
      baseline: 0,
      sort: "none",
      highlight: "Pi 1",
    },
  },
  {
    id: 4,
    name: "throughput",
    visualType: "narrative",
    layout: "media-bottom-bar",
    arcRole: "initial",
    narrativeRole: "A",
    retentionMechanism: "loop-closure",
    mediaStrategy: "asset",
    mediaRole: "background",
    textPlacement: "outside-media",
    media: {
      type: "image",
      path: "assets/pi1-summary-en.png",
      source:
        "English summary card rebuilt from Physical Intelligence pi one blog and paper, Dec 16 2026 (translation view, 1600x900)",
      sourceUrl: "https://www.pi.website/blog/pi1",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "slide",
      fit: "contain",
      animation: "ken-burns",
      upscale: false,
    },
    voiceover:
      "The paper reported 30.6 successes per hour, up from 9.9 for the older model.",
    texts: {
      company: "30.6 / HOUR",
      action: "THROUGHPUT",
      result: "VS 9.9 FOR PI 0.7",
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
      "An American robot model, trained on Alibaba's Qwen family. Follow China AI News for the China links inside global AI.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "PI ONE · 413S HORIZON",
      action: "FOLLOW FOR MORE",
      topic: "PHYSICAL INTELLIGENCE · QWEN3 8B",
    },
  },
];

export const metadata = {
  title: "Physical Intelligence Builds pi one on Alibaba Qwen3 and Reaches 413-Second Tasks",
  videoFit: 4,
  format: "demo-led",
  description:
    "Physical Intelligence built pi one on Alibaba's Qwen3 8B and pushed task horizons to 413 seconds.\n\nIts paper reports 30.6 successes per hour, up from 9.9 for pi 0.7.",
  commentHook: "Should American robot labs lean more on open Chinese model backbones?",
  trendingChecked: true,
  sources: [
    "https://www.pi.website/blog/pi1",
    "https://www.qbitai.com/2026/12/517636.html",
  ],
};