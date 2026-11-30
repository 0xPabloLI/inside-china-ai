/**
 * Scene definitions for the 35–45s highlight cut of
 * "Baidu's 280B Model Builds a Temple and a Game" (#1626/#1637).
 *
 * Same topic, same assets, same first 3s of hook. `specs` and the W16 demo
 * are cut; benchmark/caveat/CTA are rewritten to the measured per-beat budgets
 * from `highlight-cut --plan` (7 / 8 / 12 words).
 *
 * Sources: Baidu official ERNIE 5.5 Flash Preview page; Hugging Face model card;
 * ModelFit storage conversion; all benchmark scores are Baidu's own evaluations.
 */

export const scenes = [
  {
    id: 1,
    name: "hook",
    visualType: "hook",
    layout: "media-led",
    hookFamily: "result-first",
    narrativeRole: "S",
    arcRole: "establisher",
    retentionMechanism: "curiosity-gap",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    media: {
      type: "video",
      path: "assets/horyuji-temple-1080.mp4",
      source: "Baidu official ERNIE 5.5 Flash Preview page, Horyuji temple Blender demo, 12-18s",
      fit: "contain",
      fullWidth: true,
      animation: "none",
      volume: 0,
      audioMode: "silent-by-design",
    },
    voiceover:
      "Baidu, China's search giant, just open-sourced a 280B model that built this temple in Blender.",
    texts: {
      badge: "CHINA AI · OPEN WEIGHTS",
      subject: "ERNIE 5.5 FLASH",
      bigNumber: "280B",
    },
  },
  {
    id: 2,
    name: "airport",
    visualType: "narrative",
    layout: "media-first",
    narrativeRole: "A",
    arcRole: "initial",
    retentionMechanism: null,
    mediaStrategy: "asset",
    mediaRole: "evidence",
    media: {
      type: "video",
      path: "assets/boeing-airport-1080.mp4",
      source: "Baidu official ERNIE 5.5 Flash Preview page, airport and 747 Blender demo, 8-14s",
      fit: "contain",
      fill: "flat",
      animation: "none",
      volume: 0,
      audioMode: "silent-by-design",
    },
    voiceover:
      "Baidu announced that two agents built an airport and a Boeing 747 in Blender, from code, not a model pack.",
    texts: {
      company: "AIRPORT + 747",
      result: "BUILT FROM CODE",
    },
  },
  {
    id: 3,
    name: "game",
    visualType: "narrative",
    layout: "media-first",
    narrativeRole: "A",
    arcRole: "peak",
    retentionMechanism: "curiosity-gap",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    media: {
      type: "video",
      path: "assets/yunxiu-game-1080.mp4",
      source:
        "Baidu official ERNIE 5.5 Flash Preview page, Yunxiu Xing Unreal Engine 5.8 demo, 0-6s",
      fit: "contain",
      fill: "flat",
      animation: "none",
      volume: 0,
      audioMode: "silent-by-design",
    },
    voiceover:
      "Baidu reported that in one eleven-hour run, it wrote a complete wuxia game in C++ for Unreal Engine 5.8.",
    texts: {
      company: "11-HOUR RUN",
      result: "FULL WUXIA GAME",
    },
  },
  {
    id: 4,
    name: "benchmark",
    visualType: "narrative",
    layout: "media-bottom-bar",
    narrativeRole: "R",
    arcRole: "initial",
    retentionMechanism: null,
    mediaStrategy: "asset",
    mediaRole: "evidence",
    media: {
      type: "image",
      path: "assets/ernie-benchmarks-clean.jpg",
      source:
        "Baidu self-evaluation via Hugging Face model card, 2026-11-23; chart by China AI News",
      fit: "contain",
      mode: "card",
      animation: "none",
      upscale: "resample",
    },
    voiceover: "46.5 TerminalBench, 71.2 DeepSWE, still trails GPT-6.1.",
    texts: {
      company: "BAIDU SELF-EVAL",
      action: "TERMINALBENCH 46.5",
      result: "DEEPSWE 71.2",
      source: "HUGGING FACE / BAIDU",
    },
  },
  {
    id: 5,
    name: "caveat",
    visualType: "stat-reveal",
    layout: "hero-center",
    narrativeRole: "R",
    arcRole: "release",
    retentionMechanism: "loop-closure",
    media: null,
    voiceover: "Preview, not final. Apache 2.0, 166GB default repo.",
    texts: {
      bigNumber: "166GB",
      label: "DEFAULT WEIGHTS",
      subtext: "PREVIEW · APACHE 2.0",
      source: "BAIDU MODEL CARD / MODELFIT",
    },
  },
  {
    id: 6,
    name: "cta",
    visualType: "cta",
    layout: "hero-center",
    narrativeRole: "T-Tell",
    arcRole: "release",
    retentionMechanism: "loop-closure",
    media: null,
    voiceover: "Baidu put a 280B builder in your hands. Follow China AI News.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "CHINA AI, DECODED",
      action: "FOLLOW FOR MORE",
      topic: "ERNIE 5.5 FLASH PREVIEW",
    },
  },
];

export const metadata = {
  title: "Baidu's 280B Model Builds a Temple and a Game",
  description:
    "Baidu open-sourced ERNIE 5.5 Flash Preview: 280B total, 14B active, 1M context, Apache 2.0.\nOfficial demos show a Horyuji temple, an airport and 747, and a full Unreal wuxia game.",
  commentHook: "Would you run a 166GB model to build an entire game from a text prompt?",
  trendingChecked: true,
  sources: [
    "https://ernie.baidu.com/release/ernie-5-5-flash-preview/",
    "https://huggingface.co/baidu/ERNIE-5.5-Flash-Preview",
    "https://modelfit.io/blog/ernie-5-5-flash-preview-api-only-weights-soon/",
  ],
};
