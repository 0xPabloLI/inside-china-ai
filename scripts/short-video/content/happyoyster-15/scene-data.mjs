// Alibaba ATH HappyOyster 1.5 world model (launched 2026-12-15): real-time
// text instructions with ~1s picture response, ~0.5s movement/camera control,
// 3+ minutes of 720p video with audio, 3D-enhanced spatial memory.
// Demo-led cut: five official site-gallery clips (found in the public JS
// bundle on 2026-12-18) carry the hook, launch/controls, text control, run
// length and spatial memory. The cat screenshot is no longer used in scenes
// because the jaguar clip has the same WASD/arrow control overlay and moves.
// The clips are 16:9 640x356, so they sit in contain bands with blur fill.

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
      path: "assets/event-instructions.mp4",
      source:
        "HappyOyster 1.5 official gallery clip 'Real-time Event Instructions': prompt 'A white horse smashes through the window on the left and bursts inside', then the white horse enters the cathedral (official site demo, 0:14, 640x356, captured 2026-12-18; padded to 640x360 and resampled 2x to 1280x720 with Lanczos for the 720p pipeline; raw file in assets/_source/). Chinese prompt bar is the product's own live instruction UI",
      sourceUrl: "https://www.happyoyster.cn/gallery",
      sourceLang: "zh",
      onScreenLanguage: "zh",
      textKind: "product",
      fit: "contain",
      fullWidth: true,
      fill: "blur",
      animation: "none",
      audioMode: "silent-by-design",
      videoStartOffsetMs: 2000,
    },
    voiceover:
      "Alibaba's new world model rewrites the scene as you type, answering in about a second.",
    texts: {
      badge: "CHINA AI · WORLD MODEL",
      subject: "TEXT EDITS, LIVE",
      bigNumber: "1s",
    },
  },
  {
    id: 2,
    name: "launch",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "T",
    retentionMechanism: "open-loop",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "lower-third",
    media: {
      type: "video",
      path: "assets/jaguar.mp4",
      source:
        "HappyOyster 1.5 official gallery clip 'Photorealism': a jaguar walks through a forest stream (official site demo, 0:54, 640x356, captured 2026-12-18; opening 6s used; padded to 640x360 and resampled 2x to 1280x720 with Lanczos; raw file in assets/_source/). The WASD and arrow-key overlay is the product's own movement and camera control UI",
      sourceUrl: "https://www.happyoyster.cn/gallery",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "product",
      fit: "contain",
      fill: "blur",
      animation: "none",
      audioMode: "silent-by-design",
      videoStartOffsetMs: 1000,
    },
    textSafe: {
      rect: { x: 0.06, y: 0.51, width: 0.71, height: 0.13 },
      source: "manual",
    },
    voiceover:
      "Alibaba said the model launched on December 15, with movement and camera commands answering in about half a second.",
    texts: {
      company: "HAPPYOYSTER 1.5",
      result: "0.5s CONTROLS",
    },
  },
  {
    id: 3,
    name: "text-commands",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "A",
    retentionMechanism: "curiosity-gap",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "lower-third",
    media: {
      type: "video",
      path: "assets/scene-switch.mp4",
      source:
        "HappyOyster 1.5 official gallery clip 'Scene Switching': typed instruction 'switch the live scene to a sunny beach with a deep blue sea and white sand' cuts the live scene from a night lakeside camp to a sunny beach (official site demo, 1:39, 640x356, captured 2026-12-18; 8-14s used; padded to 640x360 and resampled 2x to 1280x720 with Lanczos; raw file in assets/_source/). Chinese prompt bar is the product's own live instruction UI",
      sourceUrl: "https://www.happyoyster.cn/gallery",
      sourceLang: "zh",
      onScreenLanguage: "zh",
      textKind: "product",
      fit: "contain",
      fill: "blur",
      animation: "none",
      audioMode: "silent-by-design",
      videoStartOffsetMs: 8000,
    },
    textSafe: {
      rect: { x: 0.06, y: 0.51, width: 0.71, height: 0.13 },
      source: "manual",
    },
    voiceover:
      "Type that the snow should become desert, and the model works out what changes next.",
    texts: {
      company: "HAPPYOYSTER 1.5",
      result: "TYPE → NEW SCENE",
    },
  },
  {
    id: 4,
    name: "run-length",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "peak",
    narrativeRole: "A",
    retentionMechanism: "curiosity-gap",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "lower-third",
    media: {
      type: "video",
      path: "assets/sunken-reef.mp4",
      source:
        "HappyOyster 1.5 official gallery clip 'Long-Horizon Visual Stability': high-angle shot of a young man in a white shirt and dark shorts walking along a half-submerged wooden shipwreck (official site demo, 1:38, 640x356, captured 2026-12-18; opening 6.8s used; padded to 640x360 and resampled 2x to 1280x720 with Lanczos; raw file in assets/_source/)",
      sourceUrl: "https://www.happyoyster.com/",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "product",
      fit: "contain",
      fill: "blur",
      animation: "none",
      audioMode: "silent-by-design",
      videoStartOffsetMs: 0,
    },
    textSafe: {
      rect: { x: 0.06, y: 0.51, width: 0.71, height: 0.13 },
      source: "manual",
    },
    voiceover:
      "It can generate over three minutes of 720p video in one run, with sound and picture together.",
    texts: {
      company: "ONE CONTINUOUS RUN",
      result: "3+ MIN · 720P",
    },
  },
  {
    id: 5,
    name: "spatial-memory",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "R",
    retentionMechanism: "loop-closure",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "lower-third",
    media: {
      type: "video",
      path: "assets/porcelain-dawn.mp4",
      source:
        "HappyOyster 1.5 official gallery clip 'Environmental Realism' from the spatial-memory and physics section: white-glazed porcelain deer statue in grass with crackle glaze, backlit by golden morning sun (official site demo, 0:52, 640x356, captured 2026-12-18; opening 6.3s used; padded to 640x360 and resampled 2x to 1280x720 with Lanczos; raw file in assets/_source/)",
      sourceUrl: "https://www.happyoyster.com/",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "product",
      fit: "contain",
      fill: "blur",
      animation: "none",
      audioMode: "silent-by-design",
      videoStartOffsetMs: 0,
    },
    textSafe: {
      rect: { x: 0.06, y: 0.51, width: 0.71, height: 0.13 },
      source: "manual",
    },
    voiceover:
      "Alibaba said a new 3D spatial memory keeps layout and characters consistent when the camera turns back.",
    texts: {
      company: "3D SPATIAL MEMORY",
      result: "STAYS CONSISTENT",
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
      "The 720p and one-second figures are Alibaba's own. Follow China AI News for independent tests.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "WORLD MODELS GO LIVE",
      action: "FOLLOW FOR MORE",
      topic: "HAPPYOYSTER 1.5 · DEC 2026",
    },
  },
];

export const metadata = {
  title: "Alibaba's HappyOyster 1.5 World Model Lets You Rewrite the Scene by Typing",
  videoFit: 5,
  format: "demo-led",
  description:
    "Alibaba's HappyOyster 1.5 world model lets you type and change the scene in about a second.\n\nAlibaba says it runs 3+ minutes of 720p with audio. Those figures are the company's own.",
  commentHook: "Would you rather prompt a video or steer it live?",
  trendingChecked: true,
  sources: [
    "https://www.happyoyster.cn/gallery",
    "https://www.happyoyster.com/",
    "https://www.qbitai.com/2026/12/517377.html",
    "https://tech.ifeng.com/c/8ysVqfsfmZU",
    "http://finance.sina.cn/tech/2026-12-15/detail-inkefhin7384569.d.html",
    "http://news.qq.com/rain/a/20261216A0AT1800",
  ],
};
