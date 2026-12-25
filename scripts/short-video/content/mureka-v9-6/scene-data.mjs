// Mureka V9.6 (Dec 2026). Four-scene single-point short cut: the official
// platform page with the V9.6 sample playing opens the hook, the AA vocal
// leaderboard lands the 1,166 Elo proof, the official sample cards carry the
// internal-testing status, and the CTA closes on the global No. 1.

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
      path: "assets/mureka-site-demo-audio.mp4",
      source:
        "Screen capture of the official Mureka API platform V9.6 page with the Your Weather sample playing, 1280x720, 8.9s, audio muxed from the official platform sample, captured 2026-12-23",
      sourceUrl: "https://platform.mureka.ai",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "ui",
      fit: "contain",
      fullWidth: true,
      fill: "flat",
      animation: "none",
      audioMode: "source",
      volume: 0.4,
      duckUnderNarration: true,
      duckLevel: 0.65,
      videoStartOffsetMs: 0,
    },
    voiceover:
      "China's Mureka V9.6 just took global number one in AI vocals with a 1,166 Elo score.",
    texts: {
      subject: "MUREKA V9.6",
      bigNumber: "1,166",
    },
  },
  {
    id: 2,
    name: "vocal-chart",
    visualType: "data",
    layout: "chart",
    arcRole: "peak",
    narrativeRole: "A",
    retentionMechanism: "data",
    media: null,
    voiceover:
      "Artificial Analysis reported blind tests putting Mureka V9.6 at 1,166 Elo, ahead of ACE Music and Suno v6.",
    texts: {
      label: "AA-MUSIC-VOCAL V1.1",
      subtext: "MUREKA V9.6 TAKES NO. 1",
      source: "ARTIFICIAL ANALYSIS · DEC 2026",
    },
    info: {
      relationship: "magnitude",
      chart: "bar",
      data: [
        { label: "Mureka V9.6", value: 1166 },
        { label: "ACE Music v1", value: 1155 },
        { label: "Suno v6", value: 1148 },
      ],
      unit: "Elo",
      baseline: 0,
      sort: "none",
      highlight: "Mureka V9.6",
    },
  },
  {
    id: 3,
    name: "samples",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "T",
    retentionMechanism: "open-loop",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    stillInsteadOfVideoReason:
      "The still shows both official V9.6 sample cards and their English prompt descriptions side by side; the hook clip only passes across them while scrolling, so a still carries the comparison better than motion.",
    media: {
      type: "image",
      path: "assets/mureka-site-samples.jpg",
      source:
        "Official Mureka API platform V9.6 sample cards for Your Weather and Foi o Chão, 1280x720 capture, 2026-12-23",
      sourceUrl: "https://platform.mureka.ai",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "ui",
      fit: "contain",
      fill: "flat",
      cropFocus: { x: 0.5, y: 0.45 },
      animation: "ken-burns",
      upscale: false,
    },
    textSafe: {
      rect: { x: 0, y: 0.45, width: 1, height: 0.3 },
      source: "manual",
    },
    voiceover:
      "Kunlun said it improved in sixteen of seventeen vocal genres, and the model is still in internal testing.",
    texts: {
      company: "CHINA AI · MUREKA",
      result: "BETA TEST",
    },
  },
  {
    id: 4,
    name: "cta",
    visualType: "cta",
    layout: "hero-center",
    arcRole: "release",
    narrativeRole: "T-Tell",
    retentionMechanism: "loop-closure",
    media: null,
    voiceover:
      "Mureka V9.6 is coming to the full product soon. Follow China AI News.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "MUREKA V9.6 · 1,166 ELO",
      action: "FOLLOW FOR MORE",
      topic: "GLOBAL NO. 1 · AI VOCALS",
    },
  },
];

export const metadata = {
  title: "China's Mureka V9.6 Tops Global AI Vocal Chart at 1,166 Elo",
  videoFit: 4,
  format: "demo-led",
  description:
    "Mureka V9.6 tops Artificial Analysis's vocal chart at 1,166 Elo, ahead of Suno v6.\n\nKunlun Tech says the model improved in 16 of 17 vocal genres and is still in internal testing.",
  commentHook: "Can a Chinese AI music model hold the global vocal crown after Suno's latest run?",
  trendingChecked: true,
  sources: [
    "https://platform.mureka.ai",
    "https://www.cs.com.cn/ssgs/01/2026/12/22/detail_2026122210061117.html",
    "https://www.stcn.com/article/detail/4390890.html",
    "https://news.znds.com/article/70283.html",
  ],
};