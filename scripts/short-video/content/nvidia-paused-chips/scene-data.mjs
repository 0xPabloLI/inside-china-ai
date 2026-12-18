// Nvidia pauses China shipments of four export-legal AI chips (Reuters, 2026-12-15).
// Stills-only explainer: Nvidia logo still opens, Huang's official portrait
// carries the Reuters two-source line, a stacked card names the chips, the
// China + Hong Kong revenue chart is the data peak, the data-center still
// anchors the ByteDance / Alibaba / Tencent $35B line, then the CTA.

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
      path: "assets/nvidia-logo.jpg",
      source:
        "Nvidia logo at a booth, TechCrunch article hero (Image Credits: Li Hongbo/VCG / Getty Images), 2025; stock photo, not the December 15 report",
      sourceUrl: "https://techcrunch.com/2026/12/15/nvidia-reportedly-pauses-ai-chip-shipments-to-china/",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "product",
      fit: "contain",
      fullWidth: true,
      cropFocus: { x: 0.5, y: 0.5 },
      animation: "ken-burns",
      upscale: false,
    },
    voiceover:
      "Nvidia paused shipments of four AI chips that are legal to sell to China.",
    texts: {
      badge: "CHINA AI · NVIDIA",
      subject: "LEGAL CHIPS PAUSED",
      bigNumber: "4",
    },
  },
  {
    id: 2,
    name: "reuters-report",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "T",
    retentionMechanism: "open-loop",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "lower-third",
    media: {
      type: "image",
      path: "assets/huang-nvidia.jpg",
      source:
        "NVIDIA official portrait of Jensen Huang; file photo, not tied to the December 15 Reuters report",
      sourceUrl: "https://nvidianews.nvidia.com/bios/jensen-huang",
      sourceLang: "en",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fill: "blur",
      animation: "ken-burns",
      upscale: false,
    },
    textSafe: {
      rect: { x: 0.06, y: 0.51, width: 0.71, height: 0.13 },
      source: "manual",
    },
    voiceover:
      "Reuters reported it, citing two anonymous sources. Nvidia did not respond.",
    texts: {
      company: "REUTERS · FILE PHOTO",
      result: "2 SOURCES",
    },
  },
  {
    id: 3,
    name: "named-chips",
    visualType: "narrative",
    layout: "stacked-cards",
    arcRole: "initial",
    narrativeRole: "A",
    retentionMechanism: "curiosity-gap",
    media: null,
    voiceover:
      "Three are named: the L20, RTX Pro 5000, and RTX Pro 6000D. The fourth is unnamed.",
    texts: {
      badge: "THE PAUSED CHIPS",
      company: "NVIDIA",
      action: "L20 · RTX PRO 5000",
      context: "RTX PRO 6000D",
      result: "FOURTH UNNAMED",
      source: "REUTERS · DEC 15 2026",
    },
  },
  {
    id: 4,
    name: "china-revenue",
    visualType: "data",
    layout: "chart",
    arcRole: "peak",
    narrativeRole: "A",
    retentionMechanism: "data",
    media: null,
    voiceover:
      "Nvidia's China and Hong Kong revenue hit 11 billion dollars last quarter, up from 3 billion a year earlier.",
    texts: {
      label: "CHINA + HK REVENUE",
      subtext: "OCT 25 QTR · $11.05B VS $2.97B",
      source: "NVIDIA · QUARTER ENDED OCT 25 2026",
    },
    info: {
      relationship: "magnitude",
      chart: "column",
      data: [
        { label: "YEAR AGO", value: 2.97 },
        { label: "LAST QTR", value: 11.05 },
      ],
      unit: "B",
      prefix: "$",
      decimals: 2,
      baseline: 0,
      sort: "none",
      highlight: "LAST QTR",
    },
  },
  {
    id: 5,
    name: "waiting-buyers",
    visualType: "narrative",
    layout: "media-bottom-bar",
    arcRole: "initial",
    narrativeRole: "R",
    retentionMechanism: "loop-closure",
    mediaStrategy: "asset",
    mediaRole: "background",
    textPlacement: "outside-media",
    media: {
      type: "image",
      path: "assets/nvidia-datacenter.jpg",
      source:
        "NVIDIA Eos DGX SuperPOD data-center aisle, NVIDIA Blog, 2024-02-15; official infrastructure photo, not a customer site",
      sourceUrl: "https://blogs.nvidia.com/blog/eos/",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "product",
      fit: "cover",
      cropFocus: { x: 0.5, y: 0.5 },
      animation: "ken-burns",
      upscale: false,
    },
    voiceover:
      "Nvidia canceled its small December run of the RTX Pro 5500. ByteDance, Alibaba and Tencent had set aside over 35 billion dollars for it.",
    texts: {
      company: "WAITING FOR CHIPS",
      action: "",
      result: "OVER $35 BILLION",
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
      "The report rests on anonymous sources. Follow China AI News for the next chip fight.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "FOUR LEGAL CHIPS PAUSED",
      action: "FOLLOW FOR MORE",
      topic: "NVIDIA · DEC 2026",
    },
  },
];

export const metadata = {
  title: "Nvidia Pauses Four AI Chips It Is Allowed to Sell to China",
  videoFit: 3,
  format: "explainer",
  description:
    "Nvidia paused shipments of four AI chips that are legal to sell to China.\n\nReuters reported it, citing two anonymous sources. Nvidia did not respond.",
  commentHook: "Would Nvidia really walk away from a $35 billion China order?",
  trendingChecked: true,
  sources: [
    "https://techcrunch.com/2026/12/15/nvidia-reportedly-pauses-ai-chip-shipments-to-china/",
    "https://www.eet-china.com/mp/a546693.html",
    "https://m.huxiu.com/ainews/16998.html",
  ],
};