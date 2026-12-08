// DeepSeek Looped CED. Angle: a university paper, not a DeepSeek product.
// Facts checked against arXiv 2611.13378 and QbitAI, 2026-12-05.

export const scenes = [
  {
    id: 1,
    name: "hook",
    visualType: "hook",
    layout: "media-led",
    hookFamily: "result-first",
    narrativeRole: "S",
    arcRole: "establisher",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    media: {
      type: "image",
      path: "assets/deepseek-paper-abstract.png",
      source: "arXiv 2611.13378, page 1 abstract, rendered 2026-12-07",
      sourceUrl: "https://arxiv.org/pdf/2611.13378",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "ui",
      fit: "contain",
      upscale: "resample",
      animation: "none",
    },
    textPlacement: "outside-media",
    voiceover:
      "A new paper loops an 18-layer block inside DeepSeek V4.1-Flash eight times, keeping one key-value cache.",
    texts: {
      subject: "CHINA AI",
      bigNumber: "1/36.8",
      color: "amber",
    },
  },
  {
    id: 2,
    name: "paper",
    visualType: "narrative",
    layout: "media-bottom-bar",
    narrativeRole: "T",
    arcRole: "initial",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    media: {
      type: "image",
      path: "assets/deepseek-loop-figure.png",
      source: "arXiv 2611.13378, looped encoder figure, rendered 2026-12-07",
      sourceUrl: "https://arxiv.org/pdf/2611.13378",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "chart",
      fit: "contain",
      mode: "card",
      fill: "blur",
      upscale: "resample",
      animation: "none",
    },
    textPlacement: "outside-media",
    voiceover:
      "The authors reported a university research prototype, not a DeepSeek product launch.",
    texts: {
      company: "UNIVERSITY PAPER",
      action: "NOT A PRODUCT",
      result: "V4.1 ENCODER",
      source: "ARXIV 2611.13378",
    },
  },
  {
    id: 3,
    name: "kv",
    visualType: "data",
    layout: "chart",
    narrativeRole: "A",
    arcRole: "peak",
    media: null,
    voiceover:
      "Per token, the global key-value memory falls to about 2.7 percent of the standard memory footprint.",
    texts: {
      label: "GLOBAL KEY-VALUE CACHE PER TOKEN",
      subtext: "36.8× LESS CACHE",
      source: "ARXIV 2611.13378",
    },
    info: {
      relationship: "magnitude",
      chart: "column",
      data: [
        { label: "STANDARD", value: 36.8 },
        { label: "LOOPED", value: 1 },
      ],
      unit: "×",
      baseline: 0,
      sort: "desc",
      highlight: "LOOPED",
      decimals: 1,
    },
  },
  {
    id: 4,
    name: "requests",
    visualType: "stat-reveal",
    layout: "hero-center",
    narrativeRole: "A",
    arcRole: "initial",
    media: null,
    voiceover:
      "One node with four Nvidia Blackwell superchips fits 38 requests at 128,000 tokens. The old cache fits none.",
    texts: {
      bigNumber: "38",
      label: "128,000-TOKEN REQUESTS ON 4×GB200",
      subtext: "OLD METHOD: LESS THAN 1",
      source: "ARXIV 2611.13378",
    },
  },
  {
    id: 5,
    name: "caveat",
    visualType: "narrative",
    layout: "stacked-cards",
    narrativeRole: "R",
    arcRole: "release",
    media: null,
    voiceover:
      "The paper reported three point six times throughput on 8,000-token inputs, but it is still research.",
    texts: {
      badge: "THE CAVEAT",
      company: "RESEARCH PROTOTYPE",
      action: "3.6× THROUGHPUT",
      context: "8K IN / 1K OUT",
      result: "NOT A PRODUCT RELEASE",
      source: "ARXIV 2611.13378",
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
    voiceover: "Loop depth without growing the cache. Follow China AI News.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "CHINA AI, DECODED",
      action: "FOLLOW FOR MORE",
      topic: "DEEPSEEK · LOOPED CED",
    },
  },
];

export const metadata = {
  title: "DeepSeek's Encoder Can Loop 8 Times Without Growing Its Key-Value Cache",
  description:
    "A paper loops DeepSeek V4.1-Flash's encoder 8 times, cutting KV cache to 1/36.8.\n\nA 4×GB200 node fits 38 128K requests, not one. It is a university prototype, not a DeepSeek product.",
  commentHook:
    "Looping depth without growing the KV cache: does this solve long context, or just move the cost to compute?",
  trendingChecked: true,
  sources: [
    "https://arxiv.org/pdf/2611.13378",
    "https://www.qbitai.com/2026/12/515552.html",
  ],
};
