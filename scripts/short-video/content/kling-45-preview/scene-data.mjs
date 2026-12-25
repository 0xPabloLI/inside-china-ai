// Kling 4.5 Preview (Dec 2026). Five-scene demo-led cut: the official offroad
// hero clip opens the hook, two official hero clips carry the capability beats,
// a LibTV Arena chart lands the 1,175-point rank, and the CTA closes on price.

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
      path: "assets/kling-v45-offroad.mp4",
      source:
        "Kling 4.5 official homepage hero demo, desert offroad car chase, 1920x1080, 10.0s, captured 2026-12-21",
      sourceUrl: "https://klingai.com/",
      sourceLang: "en",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fullWidth: true,
      fill: "flat",
      animation: "none",
      audioMode: "silent-by-design",
      videoStartOffsetMs: 0,
    },
    voiceover:
      "Kling 4.5 Preview just took first place on LibTV Arena with 1,175 points, over fifty ahead of Seedance 2.5.",
    texts: {
      subject: "KLING 4.5 PREVIEW",
      bigNumber: "1,175",
    },
  },
  {
    id: 2,
    name: "long-clips",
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
      path: "assets/kling-v45-animated.mp4",
      source:
        "Kling 4.5 official homepage hero demo, animated performer, 1920x1080, 5.0s, with source audio, captured 2026-12-21",
      sourceUrl: "https://klingai.com/",
      sourceLang: "en",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fill: "flat",
      animation: "none",
      audioMode: "source",
      videoStartOffsetMs: 0,
    },
    voiceover:
      "Kuaishou said the new model doubles prompts to 16,000 tokens and stretches one generation to forty-five seconds.",
    textSafe: {
      rect: { x: 0, y: 0.45, width: 1, height: 0.3 },
      source: "manual",
    },
    texts: {
      company: "CHINA AI · KLING 4.5",
      result: "45-SECOND CLIPS",
    },
  },
  {
    id: 3,
    name: "arena-chart",
    visualType: "data",
    layout: "chart",
    arcRole: "peak",
    narrativeRole: "A",
    retentionMechanism: "data",
    media: null,
    voiceover:
      "GeekPark reported Higgsfield Arena's animation board ranks it first at 1,116 points, with a 72.7 percent blind-test win rate.",
    texts: {
      label: "LIBTV ARENA · TEXT-TO-VIDEO",
      subtext: "KLING 4.5 · 1,175 PTS · NO.1",
      source: "GEEKPARK · DEC 17 2026",
    },
    info: {
      relationship: "magnitude",
      chart: "bar",
      data: [
        { label: "Kling 4.5 Preview", value: 1175 },
        { label: "Seedance 2.5", value: 1122.4 },
      ],
      unit: "points",
      baseline: 0,
      sort: "none",
      highlight: "Kling 4.5 Preview",
    },
  },
  {
    id: 4,
    name: "official-demo",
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
      path: "assets/kling-v45-stone-giant.mp4",
      source:
        "Kling 4.5 official homepage hero demo, stone giant in a city, 1920x1080, 7.6s, with source audio, captured 2026-12-21",
      sourceUrl: "https://klingai.com/",
      sourceLang: "en",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fill: "flat",
      animation: "none",
      audioMode: "source",
      videoStartOffsetMs: 0,
    },
    voiceover:
      "The official demo leans into animation, character performance, fast motion, and huge scenes, from a desert car chase to a stone giant.",
    textSafe: {
      rect: { x: 0, y: 0.45, width: 1, height: 0.3 },
      source: "manual",
    },
    texts: {
      company: "KLING OFFICIAL FILM",
      result: "LARGE SCENES",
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
      "During launch, Kling 4.5 Preview starts at about two cents per second. Follow China AI News for more Chinese model launches.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "KLING 4.5 PREVIEW · 1,175",
      action: "FOLLOW FOR MORE",
      topic: "45-SECOND CLIPS · FROM $0.02 / SECOND",
    },
  },
];

export const metadata = {
  title: "Kling 4.5 Preview Tops LibTV Arena at 1,175 Points With 45-Second Clips",
  videoFit: 5,
  format: "demo-led",
  description:
    "Kling 4.5 Preview tops LibTV Arena at 1,175 points, with 45-second clips and 16,000-token prompts.\n\nKuaishou's new video model also leads Higgsfield Arena's animation board at 1,116 points.",
  commentHook: "Can Kling 4.5 Preview turn 45-second clips into a real production tool?",
  trendingChecked: true,
  sources: [
    "https://mp.weixin.qq.com/s?__biz=MTMwNDMwODQ0MQ==&mid=2653119363&idx=1&sn=74c1ad11173212e678a3a47834cf511a",
    "https://klingai.com/",
  ],
};