// China's AI advisers reject the slowdown: Gao Wen at a Hong Kong governance
// forum, days after OpenAI and Anthropic each disclosed a self-imposed brake.
// Facts checked 2026-12-06 against the OpenAI essay, Amodei's Part 2 coverage
// (36Kr / CellCog / Sulat / explainx) and the AI Brief write-up of the SCMP
// report. Both screenshots are English-language page captures (Cloudflare on
// openai.com needs a normal desktop UA, see EVIDENCE_CAPTURE_UA).

export const scenes = [
  {
    id: 1,
    name: "hook",
    visualType: "hook",
    layout: "hero-center",
    hookFamily: "result-first",
    narrativeRole: "S",
    arcRole: "establisher",
    retentionMechanism: "open-loop",
    media: null,
    voiceover:
      "Six weeks. Anthropic pushed its next model back. China's advisers say keep building.",
    texts: {
      badge: "AI FORUM · HONG KONG",
      subject: "CHINA AI ADVISERS",
      hookText: "CHINA SAID NO TO THE AI SLOWDOWN",
    },
  },
  {
    id: 2,
    name: "openai-brake",
    visualType: "narrative",
    layout: "media-bottom-bar",
    narrativeRole: "T",
    arcRole: "initial",
    retentionMechanism: "pattern-interrupt",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    assetNeed:
      "OpenAI's November 30 essay header, showing the byline and the date next to the title",
    media: {
      type: "image",
      path: "assets/openai-essay-header.png",
      mode: "card",
      source: "OpenAI, People must remain in control of the future, 2026-11-30",
      sourceUrl:
        "https://openai.com/index/people-must-remain-in-control-of-the-future/",
      onScreenLanguage: "en",
      textKind: "ui",
      sourceLang: "en",
      fit: "contain",
      upscale: false,
      animation: "none",
      evidence: true,
      provenance: {
        sourceUrl:
          "https://openai.com/index/people-must-remain-in-control-of-the-future/",
        selector: "div.relative.flex.flex-col.items-center.text-center",
        rect: { x: 99.656, y: 152, w: 660.672, h: 193.219 },
        clip: { x: 75.656, y: 128, w: 708.672, h: 241.219 },
        scale: 2,
      },
    },
    textPlacement: "outside-media",
    voiceover:
      "OpenAI said it paused training its top models in September, at a real competitive cost.",
    texts: {
      company: "OPENAI · NOV 30",
      action: "SEPTEMBER PAUSE",
      result: "TOP MODELS PAUSED",
    },
  },
  {
    id: 3,
    name: "anthropic-brake",
    visualType: "narrative",
    layout: "media-bottom-bar",
    narrativeRole: "A",
    arcRole: "initial",
    retentionMechanism: "curiosity-gap",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    assetNeed:
      "The official share card for Amodei's essay We Must Pace the Frontier, Part 2",
    media: {
      type: "image",
      path: "assets/amodei-essay-card.png",
      mode: "card",
      source: "Dario Amodei, We Must Pace the Frontier Part 2, share card, 2026-11-30",
      sourceUrl: "https://darioamodei.com/post/we-must-pace-the-frontier-part-2",
      onScreenLanguage: "en",
      textKind: "slide",
      sourceLang: "en",
      fit: "contain",
      upscale: false,
      animation: "none",
    },
    textPlacement: "outside-media",
    voiceover:
      "Anthropic moved its next model to January and wants a 60 to 90 day wait.",
    texts: {
      company: "AMODEI · NOV 30",
      action: "ESSAY PART 2",
      result: "60 TO 90 DAY WAIT",
    },
  },
  {
    id: 4,
    name: "hk-forum",
    visualType: "narrative",
    layout: "media-bottom-bar",
    narrativeRole: "R",
    arcRole: "peak",
    retentionMechanism: "pattern-interrupt",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    assetNeed:
      "AI Brief headline capture: Chinese AI leaders reject OpenAI and Anthropic calls to pace frontier AI",
    media: {
      type: "image",
      path: "assets/aibrief-headline.png",
      mode: "card",
      source: "AI Brief, Chinese AI leaders reject OpenAI and Anthropic calls to pace frontier AI, 2026-12-03",
      sourceUrl:
        "https://dailyaibrief.com/news/chinese-ai-leaders-reject-pace-frontier-ai-vVsoFChQ",
      onScreenLanguage: "en",
      textKind: "ui",
      sourceLang: "en",
      fit: "contain",
      upscale: false,
      animation: "none",
      evidence: true,
      provenance: {
        sourceUrl:
          "https://dailyaibrief.com/news/chinese-ai-leaders-reject-pace-frontier-ai-vVsoFChQ",
        selector: "div.pt-6.md\\:pt-10",
        rect: { x: 24, y: 88, w: 800, h: 270.594 },
        clip: { x: 24, y: 88, w: 800, h: 270.594 },
        scale: 2,
      },
    },
    textPlacement: "outside-media",
    voiceover:
      "At a Hong Kong forum this week, the head of Peng Cheng Laboratory rejected the premise.",
    texts: {
      company: "GAO WEN · HK FORUM",
      action: "REJECTED THE CALL",
      result: "KEEP BUILDING",
    },
  },
  {
    id: 5,
    name: "quote",
    visualType: "quote",
    layout: "hero-center",
    narrativeRole: "A",
    arcRole: "initial",
    retentionMechanism: "open-loop",
    media: null,
    voiceover:
      "Development is paramount, he said. Rules should target trust, not pace.",
    texts: {
      quote: "Development is paramount.",
      source: "GAO WEN · PENG CHENG LAB · DEC 2",
    },
  },
  {
    id: 6,
    name: "risk",
    visualType: "info-card",
    layout: "array",
    narrativeRole: "R",
    arcRole: "release",
    retentionMechanism: "loop-closure",
    media: null,
    voiceover:
      "Xue Lan warned labs may not know when a model crosses the line. Self-improvement is already here.",
    texts: {
      title: "THE RISK",
      subtitle: "XUE LAN · TSINGHUA",
      points: [
        "LABS CANNOT SEE THE LINE",
        "RECURSION IS ALREADY HERE",
      ],
    },
  },
  {
    id: 7,
    name: "cta",
    visualType: "cta",
    layout: "hero-center",
    narrativeRole: "T-Tell",
    arcRole: "release",
    media: null,
    voiceover: "Six weeks was the brake. China's answer was build. We cover that gap.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "CHINA AI, DECODED",
      action: "FOLLOW FOR MORE",
      topic: "HONG KONG AI FORUM",
    },
  },
];

export const metadata = {
  description:
    "China's AI advisers said no to the slowdown days after OpenAI and Anthropic braked.\n\nGao Wen at a Hong Kong forum: development is paramount. Xue Lan warns labs may miss the line.",
  commentHook:
    "OpenAI and Anthropic each slowed their own frontier work. China's advisers say the brakes are the wrong call. Who is right on pacing?",
  trendingChecked: true,
  sources: [
    "https://openai.com/index/people-must-remain-in-control-of-the-future/",
    "https://dailyaibrief.com/news/chinese-ai-leaders-reject-pace-frontier-ai-vVsoFChQ",
    "https://36kr.com/p/4092442504167944",
    "https://cellcog.ai/blog/we-must-pace-the-frontier-part-2/",
    "https://news.sulat.com/2026/12/01/amodei-pace-frontier-part-2/",
  ],
};
