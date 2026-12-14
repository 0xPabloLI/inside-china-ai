// RayNeo iO+. The spine is the visual result first: a 32-inch full-color
// display inside 45-gram glasses. The next scenes explain the two display
// modes, the 0.15cm3 engine, the 2m image claim, and the weight, then close
// on the spring-2027 launch and the reported near-10,000-yuan price.
// All images are RayNeo launch press renders/slides published 2026-12-11
// and downloaded 2026-12-14. Chinese product UI is kept as evidence; the
// English voiceover is the only audio.

import { meta } from "./meta.mjs";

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
    ttsSpeed: 1.05,
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "image",
      path: "assets/rayneo-hero.jpg",
      source:
        "RayNeo iO+ official launch press render, Mocha tortoiseshell frame on a display stand, published 2026-12-11",
      sourceUrl: "https://finance.sina.com.cn/tech/roll/2026-12-11/doc-inkcunfi4909055.shtml",
      sourceLang: "zh",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fullWidth: true,
      fill: "flat",
      animation: "ken-burns",
    },
    voiceover:
      "Chinese AR maker RayNeo's iO Plus puts a 32-inch full-color screen into 45-gram glasses.",
    texts: {
      badge: "CHINA AI · RAYNEO",
      subject: "iO+",
      bigNumber: "45G",
    },
  },
  {
    id: 2,
    name: "screen",
    visualType: "stat-reveal",
    layout: "hero-center",
    arcRole: "initial",
    narrativeRole: "A",
    retentionMechanism: "curiosity-gap",
    mediaStrategy: "asset",
    mediaRole: "background",
    media: {
      type: "image",
      path: "assets/rayneo-optic-bg.jpg",
      source:
        "Generated abstract optic-light background, not product evidence; no product or text depicted",
      sourceLang: "unknown",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "cover",
      animation: "ken-burns",
    },
    voiceover:
      "At two meters, RayNeo says it looks like a 32-inch screen with layered depth alerts.",
    texts: {
      bigNumber: "32″",
      label: "AT 2 METERS",
      subtext: "1:1 SQUARE · DEPTH LAYERS",
      source: "RAYNEO · DEC 11",
    },
  },
  {
    id: 3,
    name: "modes-engine",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "peak",
    narrativeRole: "A",
    retentionMechanism: "open-loop",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "image",
      path: "assets/rayneo-optics-crop.jpg",
      source:
        "RayNeo iO+ official launch render, glasses with the spatial-depth notification layer, cropped above the IT Home watermark; Chinese product UI retained as evidence, published 2026-12-11",
      sourceUrl: "https://finance.sina.com.cn/tech/roll/2026-12-11/doc-inkcunfi4909055.shtml",
      sourceLang: "zh",
      onScreenLanguage: "zh",
      textKind: "product",
      fit: "contain",
      fill: "flat",
      animation: "ken-burns",
    },
    voiceover:
      "It shows full color in both eyes, or one eye for cycling. RayNeo announced a 0.15 cubic-centimeter engine that pushes 2,200 nits through a square display.",
    texts: {
      company: "TWO MODES",
      result: "0.15 CM³ · 2,200 NITS",
    },
  },
  {
    id: 4,
    name: "weight",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "R",
    retentionMechanism: "loop-closure",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "image",
      path: "assets/rayneo-weight-crop.jpg",
      source:
        "RayNeo iO+ official launch slide, 45-gram frame render, cropped to remove the Chinese caption, published 2026-12-11",
      sourceUrl: "https://finance.sina.com.cn/tech/roll/2026-12-11/doc-inkcunfi4909055.shtml",
      sourceLang: "zh",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fill: "flat",
      animation: "ken-burns",
    },
    voiceover: "The frame weighs 45 grams, with a 23-gram front and tortoiseshell finish.",
    texts: {
      company: "45G TOTAL",
      result: "23G FRONT · MOCHA",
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
      "But it arrives in spring 2027, and RayNeo CEO Li Hongwei said the price is near $1,400. Would you wear it?",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "FULL COLOR · 45G",
      action: "WOULD YOU WEAR THE SCREEN?",
      topic: "RAYNEO iO+",
    },
  },
];

export const metadata = {
  title: "RayNeo iO+: A 32-Inch Full-Color Screen in 45 Grams",
  videoFit: meta.videoFit,
  format: meta.videoFitFormat,
  description:
    "RayNeo's iO+ puts a 32-inch full-color display into 45-gram glasses.\n\nIt switches between full color in both eyes and one eye for cycling. RayNeo says it ships in spring 2027, with no final price yet.",
  commentHook: "Would you wear a 32-inch screen on your face?",
  trendingChecked: true,
  sources: [
    "https://finance.sina.com.cn/tech/roll/2026-12-11/doc-inkcunfi4909055.shtml",
    "https://view.inews.qq.com/k/20261212A02I5J00?no-redirect=1",
    "https://www.donews.com/news/detail/8/6797982.html",
    "https://www.tech360.tv/rayneo-s-io-puts-a-32in-screen-behind-a-45-gram-frame",
    "https://m.weibo.cn/detail/5375975073256186",
  ],
};
