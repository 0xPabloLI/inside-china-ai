// Film World Model (Dec 2026). Five-scene demo-led cut: the official
// Necklace film opens the hook, two official project demos carry the
// world-graph and shared-3D-world beats, and a SceneWorldBench chart lands
// the +12.70-point gap.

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
      path: "assets/necklace-final.mp4",
      source:
        "Film World Model official project-page demo film The Necklace, 1920x1080, 18.7s, with source audio, captured 2026-12-22",
      sourceUrl: "https://filmworldmodel.github.io/",
      sourceLang: "en",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fullWidth: true,
      fill: "flat",
      animation: "none",
      audioMode: "source",
      volume: 0.15,
      videoStartOffsetMs: 0,
    },
    voiceover:
      "A new Chinese AI system turns a novel into a film by building the world first, scoring 88.5 on SceneWorldBench.",
    texts: {
      subject: "FILM WORLD MODEL",
      bigNumber: "88.5",
    },
  },
  {
    id: 2,
    name: "world-graph",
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
      path: "assets/o01-ours.mp4",
      source:
        "Film World Model official project-page demo O01 Ours, rural wood workshop multi-shot scene, 1920x1080, 63.2s, with source audio, captured 2026-12-22",
      sourceUrl: "https://filmworldmodel.github.io/",
      sourceLang: "en",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fill: "flat",
      animation: "none",
      audioMode: "source",
      volume: 0.15,
      videoStartOffsetMs: 0,
    },
    voiceover:
      "Huazhong University of Science and Technology and Alibaba's HappyWan team said the model builds a dynamic world graph of characters, places, and props.",
    textSafe: {
      rect: { x: 0, y: 0.45, width: 1, height: 0.3 },
      source: "manual",
    },
    texts: {
      company: "CHINA AI · FWM",
      result: "WORLD GRAPH",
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
      "The reported result beats the best baseline by 12.7 points across twenty continuous multi-shot scenes.",
    texts: {
      label: "SCENEWORLDBENCH · 6 DIMENSIONS",
      subtext: "FWM 88.53 · +12.70 PTS",
      source: "HUAZHONG UNIVERSITY · DEC 2026",
    },
    info: {
      relationship: "magnitude",
      chart: "bar",
      data: [
        { label: "Film World Model", value: 88.53 },
        { label: "FilmWorld", value: 75.83 },
        { label: "Codex", value: 74.4 },
        { label: "MovieAgent", value: 73.57 },
      ],
      unit: "points",
      baseline: 0,
      sort: "none",
      highlight: "Film World Model",
    },
  },
  {
    id: 4,
    name: "shared-world",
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
      path: "assets/m03-ours.mp4",
      source:
        "Film World Model official project-page demo M03 Ours, narrow corridor library scene, 1920x1080, 68.5s, with source audio, captured 2026-12-22",
      sourceUrl: "https://filmworldmodel.github.io/",
      sourceLang: "en",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fill: "flat",
      animation: "none",
      audioMode: "source",
      volume: 0.15,
      videoStartOffsetMs: 0,
    },
    voiceover:
      "A 3D simulator runs one shared timeline, then camera proxies guide every shot's motion, geometry, and state outcomes.",
    textSafe: {
      rect: { x: 0, y: 0.45, width: 1, height: 0.3 },
      source: "manual",
    },
    texts: {
      company: "ALIBABA HAPPYWAN",
      result: "ONE 3D WORLD",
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
      "On FilmEval-Hard, five novels adapted into ten-to-sixteen-minute films, it ranks first on every metric. Follow China AI News.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "FILM WORLD MODEL · 88.5",
      action: "FOLLOW FOR MORE",
      topic: "NOVEL TO FILM · WORLDS FIRST",
    },
  },
];

export const metadata = {
  title: "Film World Model Turns Novels Into Films by Simulating One Shared 3D World",
  videoFit: 5,
  format: "demo-led",
  description:
    "Film World Model simulates one 3D world, scoring 88.53 on SceneWorldBench, +12.70 over best.\n\nIt tops every metric on FilmEval-Hard across five novels adapted into 10-16 minute films.",
  commentHook: "Should film generation start with a shared 3D world instead of isolated shots?",
  trendingChecked: true,
  sources: [
    "https://filmworldmodel.github.io/",
    "https://mp.weixin.qq.com/s?__biz=MzIwMTE1NjQxMQ==&mid=2247668570&idx=1&sn=b00a80e1c8758dc08671f2a2a9098306",
  ],
};