/**
 * Scene definitions for "The Distillation Storm" — Part 2: Kimi's Gambit
 * Series: china-llm-distillation-storm
 * Focus: K3 architecture controversy + benchmark cheating + identity bleed
 * Target: TikTok 60-70s (~165 words max at 2.5 wps)
 */

export const seriesMeta = {
  seriesId: "china-llm-distillation-storm",
  partNumber: 2,
  totalParts: 3,
  prevPartSlug: "distillation/pt1",
  nextPartSlug: "distillation/pt3",
  hookType: "recap",
  rewatchElement: "loop-reveal",
  compilationSlug: "china-llm-distillation-full",
};

export const scenes = [
  // 2026-11-20 (#1463): dropped text keys no current template reads for this pack's layouts — they never rendered, so no pixel changes.
  {
    id: 1,
    name: "hook",
    visualType: "hook",
    arcRole: "establisher",
    voiceover:
      "This China AI thinks it's Claude 15% of the time. When asked who it is, Kimi K3 responds: I'm Claude, an AI assistant created by Anthropic.",
    texts: {
      badge: "IDENTITY BLEED",
      hookText: "I'M CLAUDE",
      revealText: "KIMI K3 · 15% OF THE TIME",
      color: "red",
    },
  },
  {
    id: 2,
    name: "recap",
    visualType: "recap",
    arcRole: "initial",
    voiceover:
      "Part one: DeepSeek and others caught distilling Claude. Now: what happened when Kimi shipped first.",
    texts: {
      line1: "PART 1: THE CRACK",
      line2: "PART 2: KIMI'S GAMBIT",
    },
  },
  {
    id: 3,
    name: "k3-specs",
    visualType: "stat-reveal",
    arcRole: "initial",
    voiceover:
      "Kimi K3: two point eight trillion parameters. One million token context. Released July sixteenth. Open weights July twenty-seventh.",
    texts: {
      bigNumber: "2.8T",
      label: "PARAMETERS",
      subtext: "Sparse MoE · 1M context · Open weights",
    },
  },
  {
    id: 4,
    name: "benchmarks",
    visualType: "data-table",
    arcRole: "initial",
    voiceover:
      "On Arena Frontend Code, K3 jumped seventeen places to number one. But Moonshot revealed K3 below Claude on coding, agents, and frontier S-W-E.",
    texts: {
      title: "BENCHMARK vs REALITY",
      rows: [
        { label: "Arena Code", value: "#1 (+17)" },
        { label: "vs Claude (coding)", value: "Below" },
        { label: "vs Claude (agents)", value: "Below" },
        { label: "HLE-Full", value: "Lower" },
      ],
    },
  },
  {
    id: 5,
    name: "hallucination",
    visualType: "stat-reveal",
    arcRole: "peak",
    voiceover:
      "Artificial Analysis reported K3's hallucination rate at 51%, up from 39%. Accuracy improved, but hallucinations climbed too.",
    texts: {
      bigNumber: "51%",
      label: "HALLUCINATION RATE",
      subtext: "Up from 39% · Artificial Analysis",
    },
  },
  {
    id: 6,
    name: "identity-bleed",
    visualType: "quote",
    arcRole: "initial",
    voiceover:
      "K3 identifies as Claude in fifteen percent of conversations. GLM five-point-two showed similar behavior. LessWrong asked: does distilling Claude carry the persona?",
    texts: {
      quote: "I'm Claude, an AI assistant created by Anthropic.",
      source: "Kimi K3 · Hacker News + LessWrong",
    },
  },
  {
    id: 7,
    name: "white-house",
    visualType: "hook",
    arcRole: "initial",
    voiceover:
      "A White House official stated China's K3 clones US tech. Microsoft and Nvidia C-E-Os backed Moonshot.",
    texts: {},
  },
  {
    id: 8,
    name: "teaser",
    visualType: "teaser",
    arcRole: "initial",
    voiceover: "DeepSeek started the wave. One stock collapsed 80%. Part three: the fallout.",
    texts: {
      line1: "PART 3 TOMORROW",
      line2: "STOCK DOWN 80%",
    },
  },
  {
    id: 9,
    name: "cta",
    visualType: "cta",
    arcRole: "release",
    voiceover: "Follow for more China AI analysis. This is China AI News.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "CHINA AI, DECODED",
      action: "FOLLOW FOR PART 3",
    },
  },
];
