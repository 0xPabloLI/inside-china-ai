// ViiTor-Resona (Dec 2026). Five-scene demo-led cut: the official
// multilingual dubbing demo opens the hook, the BGM-swap demo carries
// multi-track generation, a compute chart lands the 1% claim, a later
// segment of the dubbing demo carries one-line editing.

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
      path: "assets/resona-dub-en.mp4",
      source:
        "ViiTor-Resona official multilingual dubbing demo, English corner label replaces the original Chinese label, 1920x1080, 62.5s, with source audio, captured 2026-12-22",
      sourceUrl: "https://www.ilivedata.com/news/88",
      sourceLang: "zh",
      onScreenLanguage: "en",
      textKind: "ui",
      fit: "contain",
      fullWidth: true,
      fill: "flat",
      animation: "none",
      audioMode: "source",
      volume: 0.15,
      videoStartOffsetMs: 0,
    },
    voiceover:
      "China's new AI audio model ViiTor-Resona can redub a thirty-minute video for about one percent of the compute of mainstream video generators.",
    texts: {
      subject: "VIITOR-RESONA",
      bigNumber: "30 MIN",
    },
  },
  {
    id: 2,
    name: "multi-track",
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
      path: "assets/resona-bgm-en.mp4",
      source:
        "ViiTor-Resona official BGM-swap demo, child in bedroom, English corner label replaces the original Chinese label, 1920x1080, 30.2s, with source audio, captured 2026-12-22",
      sourceUrl: "https://www.ilivedata.com/news/88",
      sourceLang: "zh",
      onScreenLanguage: "en",
      textKind: "ui",
      fit: "contain",
      fill: "flat",
      animation: "none",
      audioMode: "source",
      volume: 0.15,
      videoStartOffsetMs: 0,
    },
    voiceover:
      "LiveData said the model reads video, emotion, and scene, then generates dialogue, music, and sound effects on separate tracks.",
    textSafe: {
      rect: { x: 0, y: 0.45, width: 1, height: 0.3 },
      source: "manual",
    },
    texts: {
      company: "CHINA AI · RESONA",
      result: "BGM IN ONE LINE",
    },
  },
  {
    id: 3,
    name: "compute-chart",
    visualType: "data",
    layout: "chart",
    arcRole: "peak",
    narrativeRole: "A",
    retentionMechanism: "data",
    media: null,
    voiceover:
      "Xinzhiyuan reported its full redubbing cost is about one percent of the cost of a mainstream video generation model.",
    texts: {
      label: "RELATIVE REDUB COMPUTE COST",
      subtext: "RESONA 1% · 30-MIN VIDEO",
      source: "XINZHIYUAN · DEC 21 2026",
    },
    info: {
      relationship: "magnitude",
      chart: "bar",
      data: [
        { label: "Mainstream video models", value: 100 },
        { label: "ViiTor-Resona", value: 1 },
      ],
      unit: "index",
      baseline: 0,
      sort: "none",
      highlight: "ViiTor-Resona",
    },
  },
  {
    id: 4,
    name: "line-edit",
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
      path: "assets/resona-dub-en.mp4",
      source:
        "ViiTor-Resona official multilingual dubbing demo, later multilingual segment, English corner label replaces the original Chinese label, 1920x1080, 62.5s, with source audio, captured 2026-12-22",
      sourceUrl: "https://www.ilivedata.com/news/88",
      sourceLang: "zh",
      onScreenLanguage: "en",
      textKind: "ui",
      fit: "contain",
      fill: "flat",
      animation: "none",
      audioMode: "source",
      volume: 0.15,
      videoStartOffsetMs: 30000,
    },
    voiceover:
      "It keeps each speaker's timbre and the original background, dubbing a single line without re-recording the scene.",
    textSafe: {
      rect: { x: 0, y: 0.45, width: 1, height: 0.3 },
      source: "manual",
    },
    texts: {
      company: "LIVEDATA · VIITOR",
      result: "ONE-LINE EDIT",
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
      "The model handles clips up to thirty minutes and outputs dialogue, music, and effects as separate tracks. Follow China AI News.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "VIITOR-RESONA · 30 MIN",
      action: "FOLLOW FOR MORE",
      topic: "AI DUBBING · SEPARATE TRACKS",
    },
  },
];

export const metadata = {
  title: "China's ViiTor-Resona Redubs 30-Minute Video for 1% of the Compute",
  videoFit: 5,
  format: "demo-led",
  description:
    "ViiTor-Resona redubs a 30-minute video for about 1% of the compute of mainstream video models.\n\nLiveData's model reads video and emotion, then generates dialogue, music, and effects on separate tracks.",
  commentHook: "Would one-line redubbing change how short dramas are localized?",
  trendingChecked: true,
  sources: [
    "https://www.ilivedata.com/news/88",
    "https://mp.weixin.qq.com/s?__biz=MzI3MTA0MTk1MA==&mid=2652750572&idx=1&sn=faf835b4bf2285546cf55affa7d463ad",
  ],
};