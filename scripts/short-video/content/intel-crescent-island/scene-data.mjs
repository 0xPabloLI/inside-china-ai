// Intel Crescent Island (Dec 2026). Five-scene standard explainer built from
// official D270 renders, the official product-page spec capture, and a Reuters
// data chart: report -> buyers -> valuation chart -> 2027 target -> CTA caveat.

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
      path: "assets/intel-d270-hero.png",
      source:
        "Intel official GPU D270 product-page render, 3000x1687, captured 2026-12-23",
      sourceUrl: "https://www.intel.com/content/www/us/en/products/details/discrete-gpus/data-center-gpu/d-series.html",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "product",
      fit: "contain",
      fullWidth: true,
      fill: "flat",
      cropFocus: { x: 0.5, y: 0.5 },
      animation: "ken-burns",
      upscale: false,
    },
    voiceover:
      "Reuters reported Intel won up to twenty-two billion dollars in China commitments for its Crescent Island AI chip.",
    texts: {
      subject: "CRESCENT ISLAND",
      bigNumber: "$22B",
    },
  },
  {
    id: 2,
    name: "buyers",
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
      path: "assets/intel-chip-glow.png",
      source:
        "Intel official GPU die render from the Intel GPU D-series product page, 3000x1687, captured 2026-12-23",
      sourceUrl: "https://www.intel.com/content/www/us/en/products/details/discrete-gpus/data-center-gpu/d-series.html",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "product",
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
      "Sources said ByteDance, Alibaba and Tencent committed to over two million chips, though no firm orders are placed.",
    texts: {
      company: "REUTERS · DEC 2026",
      result: "2M+ CHIPS",
    },
  },
  {
    id: 3,
    name: "valuation-chart",
    visualType: "data",
    layout: "chart",
    arcRole: "peak",
    narrativeRole: "A",
    retentionMechanism: "data",
    media: null,
    voiceover:
      "At eight to eleven thousand dollars a chip, those commitments are worth sixteen to twenty-two billion dollars.",
    texts: {
      label: "REPORTED COMMITMENT VALUE",
      subtext: "$16B TO $22B TOTAL",
      source: "REUTERS · DEC 2026",
    },
    info: {
      relationship: "magnitude",
      chart: "bar",
      data: [
        { label: "Low estimate", value: 16 },
        { label: "High estimate", value: 22 },
      ],
      unit: "$B",
      baseline: 0,
      sort: "none",
      highlight: "High estimate",
    },
  },
  {
    id: 4,
    name: "capacity",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "A",
    retentionMechanism: "data",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "image",
      path: "assets/intel-dseries-2.png",
      source:
        "Official Intel GPU D-series product page spec capture showing 480GB, 350W, 32 Xe3P cores and 256 XMX engines, 1440x900, captured 2026-12-23",
      sourceUrl: "https://www.intel.com/content/www/us/en/products/details/discrete-gpus/data-center-gpu/d-series.html",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "slide",
      fit: "contain",
      fill: "flat",
      cropFocus: { x: 0.5, y: 0.4 },
      animation: "none",
      upscale: false,
    },
    textSafe: {
      rect: { x: 0, y: 0.45, width: 1, height: 0.3 },
      source: "manual",
    },
    voiceover:
      "Intel aims for one million chips a year from the second quarter of twenty twenty-seven.",
    texts: {
      company: "INTEL GPU D-SERIES",
      result: "480GB MAX · 350W",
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
      "No firm orders yet. Follow China AI News for the ramp.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "CRESCENT ISLAND · $22B",
      action: "FOLLOW FOR MORE",
      topic: "NO FIRM ORDERS YET",
    },
  },
];

export const metadata = {
  title: "Intel Wins Up to $22B in China AI Chip Commitments for Crescent Island",
  videoFit: 3,
  format: "explainer",
  description:
    "Reuters: Intel won up to $22B in China commitments for Crescent Island AI chips.\n\nByteDance, Alibaba and Tencent are among buyers for 2M+ chips, but no firm orders are placed.",
  commentHook: "Can Intel's D270 take Nvidia's China opening before export rules or memory supply close it?",
  trendingChecked: true,
  sources: [
    "https://www.intel.com/content/www/us/en/products/details/discrete-gpus/data-center-gpu/d-series.html",
    "https://www.reuters.com/",
    "https://finance.yahoo.com/technology/ai/articles/intel-secures-22-billion-china-140400146.html",
    "https://m.economictimes.com/tech/technology/intel-wins-major-china-ai-chip-commitments-as-nvidia-falters/articleshow/136942092.cms",
  ],
};
