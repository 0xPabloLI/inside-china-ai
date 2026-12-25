// Kimi K3.2 Flash (Dec 2026). Five-scene standard cut: the official
// storyboard demo opens on the model doing real work, Kimi Work shows the
// product surface, a chart carries the 29-of-33 benchmark claim and its
// caveat, the Blender demo shows visual coding, and the CTA closes on chips
// and open weights.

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
      path: "assets/kimi-storyboards.mp4",
      source:
        "Kimi K3.2 Flash official blog storyboard-skill demo, 1280x720, 21.8s, with audio, captured 2026-12-23",
      sourceUrl: "https://www.kimi.ai/blog/kimi-k3-2-flash",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "product",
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
      "China's Moonshot just launched Kimi K 3.2 Flash, a one-million-token model priced at thirty cents per million input tokens.",
    texts: {
      subject: "KIMI K3.2 FLASH",
      bigNumber: "$0.30",
    },
  },
  {
    id: 2,
    name: "product-surface",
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
      path: "assets/kimi-crm.mp4",
      source:
        "Kimi K3.2 Flash official blog Kimi Work agent demo, 1280x720, 45.0s, no audio stream, captured 2026-12-23",
      sourceUrl: "https://www.kimi.ai/blog/kimi-k3-2-flash",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "ui",
      fit: "contain",
      fill: "flat",
      animation: "none",
      audioMode: "silent-by-design",
      videoStartOffsetMs: 0,
    },
    voiceover:
      "Moonshot said it handles coding, reasoning, and agent tasks, with native image and video input.",
    textSafe: {
      rect: { x: 0, y: 0.45, width: 1, height: 0.3 },
      source: "manual",
    },
    texts: {
      company: "CHINA AI · KIMI",
      result: "1M CONTEXT",
    },
  },
  {
    id: 3,
    name: "benchmark-chart",
    visualType: "data",
    layout: "chart",
    arcRole: "peak",
    narrativeRole: "A",
    retentionMechanism: "data",
    media: null,
    voiceover:
      "Moonshot reported that Flash beats DeepSeek V4.1 Flash on twenty-nine of thirty-three tests, but it still trails frontier models on harder coding runs.",
    texts: {
      label: "SWE-MARATHON V1.2",
      subtext: "KIMI 48.3 · DEEPSEEK 46.7",
      source: "MOONSHOT · DEC 2026",
    },
    info: {
      relationship: "magnitude",
      chart: "bar",
      data: [
        { label: "Kimi K3.2 Flash", value: 48.3 },
        { label: "DeepSeek V4.1 Flash", value: 46.7 },
        { label: "MiniMax M4", value: 44.0 },
      ],
      unit: "score",
      baseline: 0,
      sort: "none",
      highlight: "Kimi K3.2 Flash",
    },
  },
  {
    id: 4,
    name: "visual-coding",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "A",
    retentionMechanism: "data",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "video",
      path: "assets/kimi-blender-city.mp4",
      source:
        "Kimi K3.2 Flash official blog Blender city visual-coding demo, 1280x720, 4.9s, no audio stream, captured 2026-12-23",
      sourceUrl: "https://www.kimi.ai/blog/kimi-k3-2-flash",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "product",
      fit: "contain",
      fill: "flat",
      animation: "none",
      audioMode: "silent-by-design",
      videoStartOffsetMs: 0,
    },
    voiceover:
      "Kimi reported in its blog that the model builds a full 3D city in Blender, with improving lighting and detail.",
    textSafe: {
      rect: { x: 0, y: 0.45, width: 1, height: 0.3 },
      source: "manual",
    },
    texts: {
      company: "CHINA AI · KIMI",
      result: "BLENDER DEMO",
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
      "Moonshot says API access and open weights are coming soon, and the model is optimized for Huawei Ascend chips. Follow China AI News.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "KIMI K3.2 FLASH · $0.30/M",
      action: "FOLLOW FOR MORE",
      topic: "K3.2 FLASH · OPEN WEIGHTS SOON",
    },
  },
];

export const metadata = {
  title: "Moonshot Launches Kimi K3.2 Flash: 1M Context at $0.30 Per Million Input Tokens",
  videoFit: 5,
  format: "demo-led",
  description:
    "Moonshot's Kimi K3.2 Flash brings 1M context at $0.30 per million input tokens.\n\nIt beats DeepSeek V4.1 Flash on 29 of 33 tests in Moonshot's own table, while frontier coding scores still lead.",
  commentHook: "Can a Flash model with 1M context make long-context agents cheap enough to run daily?",
  trendingChecked: true,
  sources: [
    "https://www.kimi.ai/blog/kimi-k3-2-flash",
    "https://officechai.com/ai/kimi-k3-2-flash-benchmarks/",
    "https://onthewire.ai/article/moonshot-launches-kimi-k3-2-flash-a-cheaper-1m-context-model-and-says-open-weigh",
  ],
};