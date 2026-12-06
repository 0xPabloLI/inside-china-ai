// Tencent Apexio-1.0: open stratified embodied architecture, 2026-12-03.
// Angle: the robot brain stays on; cognition wakes on demand. Motion-first:
// the official real-robot grid opens, then the architecture, the benchmark,
// the 30-minute run, the navigation caveat and the open-source close.

export const scenes = [
  {
    id: 1,
    name: "hook",
    visualType: "hook",
    layout: "media-led",
    hookFamily: "result-first",
    narrativeRole: "S",
    arcRole: "establisher",
    retentionMechanism: "open-loop",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    assetNeed:
      "AgiBot G2 bimanual real-robot grid from the official Apexio film, showing both arms working in a tea room",
    media: {
      type: "video",
      path: "assets/apexio-bimanual-left.mp4",
      source: "Tencent Robotics X / Futian Laboratory / Tencent Hy official Apexio film",
      sourceUrl:
        "https://tairos.tencent.com/openSourceModels/hy-embodied-apexio-1.0",
      onScreenLanguage: "en",
      textKind: "ui",
      sourceLang: "en",
      fit: "contain",
      animation: "none",
      overlay: 0.5,
      volume: 0,
      audioMode: "silent-by-design",
      upscale: false,
    },
    textPlacement: "outside-media",
    voiceover:
      "Tencent just open sourced a robot brain that hit ninety five percent.",
    texts: {
      badge: "CHINA AI · TENCENT",
      subject: "APEXIO-1.0",
      bigNumber: "95%",
    },
  },
  {
    id: 2,
    name: "architecture",
    visualType: "narrative",
    layout: "media-first",
    narrativeRole: "T",
    arcRole: "initial",
    retentionMechanism: "open-loop",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    media: {
      type: "image",
      path: "assets/apexio-architecture.png",
      source: "Official Apexio architecture diagram, Tencent Hy GitHub",
      sourceUrl:
        "https://github.com/Tencent-Hunyuan/Hy-Embodied-Apexio-1.0/blob/main/docs/images/report/2-architecture.png",
      onScreenLanguage: "en",
      textKind: "chart",
      sourceLang: "en",
      fit: "contain",
      fill: "blur",
      upscale: false,
      animation: "none",
      overlay: 0,
    },
    textPlacement: "lower-third",
    textSafe: {
      rect: { x: 0, y: 0.7, width: 1, height: 0.3 },
      source: "manual",
    },
    voiceover:
      "Apexio keeps perception and action always on, and wakes slow cognition only when something changes.",
    texts: {
      result: "ON-DEMAND",
    },
  },
  {
    id: 3,
    name: "benchmark",
    visualType: "data",
    layout: "chart",
    narrativeRole: "A",
    arcRole: "peak",
    retentionMechanism: "curiosity-gap",
    media: null,
    voiceover:
      "Tencent said it hit ninety five percent in a tea room, and seventy nine point four on RoboTwin.",
    texts: {
      label: "SUCCESS RATE",
      subtext: "TENCENT'S OWN NUMBERS",
      source: "TENCENT APEXIO · DEC 2026",
    },
    info: {
      relationship: "magnitude",
      chart: "bar",
      data: [
        { label: "TEA ROOM", value: 95 },
        { label: "ROBOTWIN 2.0", value: 79.4 },
      ],
      unit: "%",
      baseline: 0,
      sort: "none",
      highlight: "TEA ROOM",
      decimals: 1,
    },
  },
  {
    id: 4,
    name: "run",
    visualType: "narrative",
    layout: "media-first",
    narrativeRole: "R",
    arcRole: "initial",
    retentionMechanism: "pattern-interrupt",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    media: {
      type: "video",
      path: "assets/apexio-tearoom.mp4",
      source: "Official Apexio 30-minute tea-room run, Tencent Robotics X",
      sourceUrl:
        "https://tairos.tencent.com/openSourceModels/hy-embodied-apexio-1.0",
      onScreenLanguage: "en",
      textKind: "ui",
      sourceLang: "en",
      fit: "contain",
      fill: "blur",
      animation: "none",
      overlay: 0.5,
      volume: 0,
      audioMode: "silent-by-design",
      upscale: false,
    },
    textPlacement: "lower-third",
    textSafe: {
      rect: { x: 0, y: 0.7, width: 1, height: 0.3 },
      source: "manual",
    },
    voiceover:
      "Seventy four percent fewer slow brain tokens.",
    texts: {
      company: "30 MIN · 0 RESETS",
      result: "-74% SYS2 TOKENS",
    },
  },
  {
    id: 5,
    name: "navigation-caveat",
    visualType: "data",
    layout: "chart",
    narrativeRole: "R",
    arcRole: "release",
    retentionMechanism: "loop-closure",
    media: null,
    voiceover:
      "Tencent said its own chart puts independent navigation at forty two point five, below pi zero point five at sixty.",
    texts: {
      label: "INDEPENDENT NAVIGATION",
      subtext: "AVERAGE SUCCESS RATE",
      source: "TENCENT APEXIO · DEC 2026",
    },
    info: {
      relationship: "magnitude",
      chart: "bar",
      data: [
        { label: "APEXIO", value: 42.5 },
        { label: "PI 0.5", value: 60 },
      ],
      unit: "%",
      baseline: 0,
      sort: "none",
      highlight: "APEXIO",
      decimals: 1,
    },
  },
  {
    id: 6,
    name: "cta",
    visualType: "cta",
    layout: "hero-center",
    narrativeRole: "T-Tell",
    arcRole: "release",
    media: null,
    voiceover:
      "The architecture is open. The next test is whether it can leave the thirty-minute tea room.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "CHINA AI, DECODED",
      action: "FOLLOW FOR MORE",
      topic: "TENCENT APEXIO",
    },
  },
];

export const metadata = {
  description:
    "Apexio hit 95% in a 30-minute tea-room task.\n\nTencent's robot brain keeps perception on and wakes cognition only when needed.",
  commentHook:
    "Apexio keeps a robot's perception loop always on and wakes the slow brain only when needed. Is that the right architecture for long-horizon robots?",
  trendingChecked: true,
  sources: [
    "https://tairos.tencent.com/openSourceModels/hy-embodied-apexio-1.0",
    "https://github.com/Tencent-Hunyuan/Hy-Embodied-Apexio-1.0",
    "https://huggingface.co/collections/tencent/hy-embodied-apexio-10",
    "https://www.qbitai.com/2026/12/514888.html",
  ],
};
