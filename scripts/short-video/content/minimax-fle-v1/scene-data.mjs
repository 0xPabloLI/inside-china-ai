// MiniMax Finance Last Exam v1.0 (Dec 18 2026). Stills-only explainer:
// the English gated-score card opens the hook, the exam-design card explains
// the test, a native chart shows the 49.8 to 27.6 gated drop at the peak,
// the vertical-gain card closes on detailed instructions, then CTA.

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
      path: "assets/fle-gated-scores-en.png",
      source:
        "English chart card rebuilt from Quantum Bit's Finance Last Exam report: eight models, gated brief score, 40-point mark (translation view, 1600x900)",
      sourceUrl: "https://www.qbitai.com/2026/12/517972.html",
      sourceLang: "zh",
      onScreenLanguage: "en",
      textKind: "chart",
      fit: "contain",
      fullWidth: true,
      cropFocus: { x: 0.5, y: 0.5 },
      animation: "ken-burns",
      upscale: false,
    },
    voiceover:
      "MiniMax built a finance exam with 40 experts. All eight models missed 40 points.",
    texts: {
      badge: "CHINA AI · FINANCE EXAM",
      subject: "MINIMAX FINANCE EXAM",
      bigNumber: "0/8",
    },
  },
  {
    id: 2,
    name: "exam-design",
    visualType: "narrative",
    layout: "media-bottom-bar",
    arcRole: "initial",
    narrativeRole: "T",
    retentionMechanism: "open-loop",
    mediaStrategy: "asset",
    mediaRole: "background",
    textPlacement: "outside-media",
    media: {
      type: "image",
      path: "assets/fle-exam-design-en.png",
      source:
        "English summary card rebuilt from Quantum Bit's Finance Last Exam report: 40 experts, 28 tasks, 1,346 checks, 89 hard gates (translation view, 1600x900)",
      sourceUrl: "https://www.qbitai.com/2026/12/517972.html",
      sourceLang: "zh",
      onScreenLanguage: "en",
      textKind: "slide",
      fit: "contain",
      animation: "ken-burns",
      upscale: false,
    },
    voiceover:
      "The report said the exam spans five finance verticals, with 28 tasks, 1,346 expert checks and 89 hard gates.",
    texts: {
      company: "FINANCE LAST EXAM",
      action: "5 VERTICALS · 28 TASKS",
      result: "89 HARD GATES",
    },
  },
  {
    id: 3,
    name: "gated-average",
    visualType: "data",
    layout: "chart",
    arcRole: "peak",
    narrativeRole: "A",
    retentionMechanism: "data",
    media: null,
    voiceover:
      "MiniMax reported the gates cut the average frontier score from 49.8 to 27.6 points.",
    texts: {
      label: "AVERAGE SCORE · 8 MODELS",
      subtext: "GATED 27.6 VS 49.8",
      source: "MINIMAX × QUANTUM BIT · DEC 18 2026",
    },
    info: {
      relationship: "magnitude",
      chart: "bar",
      data: [
        { label: "Ungated brief", value: 49.8 },
        { label: "Gated brief", value: 27.6 },
      ],
      unit: "points",
      baseline: 0,
      sort: "none",
      highlight: "Gated brief",
    },
  },
  {
    id: 4,
    name: "detailed-briefs",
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
      path: "assets/fle-vertical-gains-en.png",
      source:
        "English chart card rebuilt from Quantum Bit's Finance Last Exam report: gated score gain by vertical under detailed briefs (translation view, 1600x900)",
      sourceUrl: "https://www.qbitai.com/2026/12/517972.html",
      sourceLang: "zh",
      onScreenLanguage: "en",
      textKind: "chart",
      fit: "contain",
      animation: "ken-burns",
      upscale: false,
    },
    voiceover:
      "Detailed instructions lift gated scores by about 20 points in insurance, consulting and risk.",
    texts: {
      company: "BRIEF VS DETAILED",
      action: "GATED SCORE GAIN",
      result: "UP TO +21.1 PTS",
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
      "MiniMax M4 leads open models at 18.4, still far below 40. Follow China AI News for the next benchmark.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "MINIMAX M4 · 18.4 GATED",
      action: "FOLLOW FOR MORE",
      topic: "MINIMAX FINANCE LAST EXAM",
    },
  },
];

export const metadata = {
  title: "MiniMax Finance Last Exam: All Eight Frontier Models Miss 40 Points",
  videoFit: 3,
  format: "explainer",
  description:
    "MiniMax's Finance Last Exam stumps all eight frontier models below 40 points.\n\nGates cut the average score from 49.8 to 27.6. MiniMax M4 leads open models at 18.4.",
  commentHook: "Should finance benchmark scores count before a model clears real hard gates?",
  trendingChecked: true,
  sources: [
    "https://www.qbitai.com/2026/12/517972.html",
    "https://www.tmtpost.com/8245482.html",
  ],
};