// Feagine Fi-1-Preview (Dec 17 2026). Explainer cut with one official film:
// the homepage brand film opens the hook on a gripper and cube, the English
// summary card explains the 36B model, a native chart at the peak shows the
// LIBERO-Pro 2.0 gap, the cost card covers the H20 economics, then CTA.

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
      path: "assets/home-final.mp4",
      source:
        "Feagine official homepage brand film: soft robotic gripper descending toward a small cube on a dark surface, feagine.com, 1920x1080, captured 2026-12-19",
      sourceUrl: "https://feagine.com/",
      sourceLang: "en",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fullWidth: true,
      fill: "flat",
      animation: "none",
      audioMode: "silent-by-design",
      videoStartOffsetMs: 22000,
    },
    voiceover:
      "Feagine's new Fi-1-Preview scores 86.5 percent on LIBERO-Pro 2.0, first place on the robot disturbance benchmark.",
    texts: {
      badge: "CHINA AI · ROBOTICS",
      subject: "FEAGINE FI-1-PREVIEW",
      bigNumber: "86.5%",
    },
  },
  {
    id: 2,
    name: "36b-model",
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
      path: "assets/fi1-summary-en.png",
      source:
        "English summary card rebuilt from Feagine launch coverage via Quantum Bit: 36B physical VLM, zero-shot transfer, 86.5% LIBERO-Pro 2.0 (translation view, 1600x900)",
      sourceUrl: "https://www.qbitai.com/2026/12/517829.html",
      sourceLang: "zh",
      onScreenLanguage: "en",
      textKind: "slide",
      fit: "contain",
      animation: "ken-burns",
      upscale: false,
    },
    voiceover:
      "Feagine said the 36-billion-parameter vision-language model moves across robot bodies and tasks with zero-shot control.",
    texts: {
      company: "FEAGINE FI-1-PREVIEW",
      action: "36B PHYSICAL VLM",
      result: "ZERO-SHOT CONTROL",
    },
  },
  {
    id: 3,
    name: "benchmark",
    visualType: "data",
    layout: "chart",
    arcRole: "peak",
    narrativeRole: "A",
    retentionMechanism: "data",
    media: null,
    voiceover:
      "It leads second place Noe-O-Preview by 4.2 points, with CloudRobo-WM third at 80.7 points.",
    texts: {
      label: "LIBERO-PRO 2.0 DISTURBANCE",
      subtext: "FEAGINE FI-1 · 86.5% · RANK 1",
      source: "QUANTUM BIT · DEC 17 2026",
    },
    info: {
      relationship: "magnitude",
      chart: "bar",
      data: [
        { label: "Fi-1-Preview", value: 86.5 },
        { label: "Noe-O-Preview", value: 82.3 },
        { label: "CloudRobo-WM", value: 80.7 },
        { label: "Lingbot-VA", value: 75.0 },
        { label: "MolmoAct2", value: 72.1 },
      ],
      unit: "percent",
      baseline: 0,
      sort: "none",
      highlight: "Fi-1-Preview",
    },
  },
  {
    id: 4,
    name: "cost",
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
      path: "assets/fi1-cost-en.png",
      source:
        "English cost card rebuilt from Feagine launch coverage via Quantum Bit: one NVIDIA H20, 52 seconds, $0.029 per task, under $0.010 batched (translation view, 1600x900)",
      sourceUrl: "https://www.qbitai.com/2026/12/517829.html",
      sourceLang: "zh",
      onScreenLanguage: "en",
      textKind: "slide",
      fit: "contain",
      animation: "ken-burns",
      upscale: false,
    },
    voiceover:
      "Feagine said one NVIDIA H20 runs a task in 52 seconds for about 3 cents; batching cuts it below a cent.",
    texts: {
      company: "ONE NVIDIA H20",
      action: "52S PER TASK",
      result: "$0.029 / TASK",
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
      "A 36-billion-parameter model with a free API after approval. Follow China AI News for more Chinese robotics.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "FEAGINE FI-1-PREVIEW · 86.5%",
      action: "FOLLOW FOR MORE",
      topic: "LIBERO-PRO 2.0 · 36B MODEL",
    },
  },
];

export const metadata = {
  title: "Feagine Fi-1-Preview Tops LIBERO-Pro 2.0 at 86.5% With a 36B Robot Model",
  videoFit: 3,
  format: "explainer",
  description:
    "Feagine's Fi-1-Preview tops LIBERO-Pro 2.0 at 86.5% and runs one task on one H20 for $0.029.\n\nThe 36B physical vision-language model handles cross-body tasks zero-shot, according to Feagine.",
  commentHook: "Can a 36B robot model win on price as well as benchmark scores?",
  trendingChecked: true,
  sources: [
    "https://www.qbitai.com/2026/12/517829.html",
    "https://feagine.com/",
  ],
};