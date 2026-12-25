// PixVerse V7 (Dec 15 2026). Demo-led cut: the clean opening of the official
// launch film carries the hook; the official English homepage capture explains
// the 60-second beta, a clean output frame carries the architecture beat, the
// generation-time chart lands the latency, and the CTA closes on price.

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
      path: "assets/pixverse-v7-official.mp4",
      source:
        "PixVerse V7 official launch film, clean opening city street segment, 1920x1080, 224.5s, with source audio, captured 2026-12-21",
      sourceUrl: "https://aishiai.com/",
      sourceLang: "en",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fullWidth: true,
      fill: "flat",
      animation: "none",
      audioMode: "source",
      videoStartOffsetMs: 0,
    },
    voiceover:
      "PixVerse V7 just hit 1,209 points on Artificial Analysis, taking first place on the text-to-video leaderboard.",
    texts: {
      subject: "PIXVERSE V7",
      bigNumber: "1,209",
    },
  },
  {
    id: 2,
    name: "sixty-seconds",
    visualType: "narrative",
    layout: "media-bottom-bar",
    arcRole: "initial",
    narrativeRole: "T",
    retentionMechanism: "open-loop",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "image",
      mode: "card",
      path: "assets/pixverse-home-hero.png",
      source:
        "PixVerse official English homepage hero capture, pixverse.ai/en, 1440x900, captured 2026-12-21",
      sourceUrl: "https://pixverse.ai/en",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "ui",
      fit: "contain",
      animation: "ken-burns",
      upscale: false,
    },
    stillInsteadOfVideoReason:
      "The official film never shows the product's 60-second beta settings; the English homepage capture is the only source that documents the launch claim in English.",
    voiceover:
      "Aishi Technology said its new model in China opens sixty-second continuous audio-video generation in beta, with native 1080p in one shot.",
    texts: {
      company: "CHINA AI · PIXVERSE V7",
      action: "60-SECOND BETA",
      result: "1080P IN ONE SHOT",
    },
  },
  {
    id: 3,
    name: "latency-chart",
    visualType: "data",
    layout: "chart",
    arcRole: "peak",
    narrativeRole: "A",
    retentionMechanism: "data",
    media: null,
    voiceover:
      "Chinese tech site 163 reported at 1080p, a thirty-second clip takes about six minutes, and a sixty-second clip takes around fourteen.",
    texts: {
      label: "GENERATION TIME · PIXVERSE V7",
      subtext: "1080P · 60S ≈ 14 MIN",
      source: "163.COM · DEC 15 2026",
    },
    info: {
      relationship: "magnitude",
      chart: "bar",
      data: [
        { label: "480p · 15s", value: 1.2 },
        { label: "480p · 30s", value: 1.7 },
        { label: "1080p · 30s", value: 6.1 },
        { label: "1080p · 60s", value: 14.1 },
      ],
      unit: "minutes",
      baseline: 0,
      sort: "none",
      highlight: "1080p · 60s",
    },
  },
  {
    id: 4,
    name: "architecture",
    visualType: "narrative",
    layout: "media-bottom-bar",
    arcRole: "initial",
    narrativeRole: "A",
    retentionMechanism: "data",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "image",
      mode: "card",
      path: "assets/pixverse-8s.jpg",
      source:
        "PixVerse V7 official launch film, clean car explosion frame at 8s, 1920x1080, captured 2026-12-21",
      sourceUrl: "https://aishiai.com/",
      sourceLang: "en",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      animation: "ken-burns",
      upscale: false,
    },
    stillInsteadOfVideoReason:
      "The launch film shows finished clips, not the internal model design; a clean frame holds the visual while the text panel carries the OmniCore architecture facts.",
    voiceover:
      "Under the hood, a unified omni-modal architecture called OmniCore uses sparse attention and a mixture-of-experts design.",
    texts: {
      company: "PIXVERSE OMNICORE",
      action: "UNIFIED OMNI-MODAL",
      result: "SPARSE ATTENTION",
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
      "PixVerse V7 lists 1080p at about $0.13 per second, roughly 75 percent cheaper than rivals. Follow China AI News for more AI video launches.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "PIXVERSE V7 · 1,209",
      action: "FOLLOW FOR MORE",
      topic: "60-SECOND CLIPS · $0.13 / SECOND",
    },
  },
];

export const metadata = {
  title: "PixVerse V7 Tops Artificial Analysis and Adds 60-Second Audio-Video Generation",
  videoFit: 4,
  format: "demo-led",
  description:
    "PixVerse V7 tops Artificial Analysis at 1,209 points with 60-second audio-video generation.\n\nAishi Technology's new model outputs native 1080p in one shot and lists 1080p at $0.13 per second.",
  commentHook: "Is 60-second native 1080p the feature that makes AI video clips usable?",
  trendingChecked: true,
  sources: [
    "https://www.163.com/dy/article/LE71L8IN0511ABV6.html",
    "https://aishiai.com/",
    "https://pixverse.ai/en",
  ],
};