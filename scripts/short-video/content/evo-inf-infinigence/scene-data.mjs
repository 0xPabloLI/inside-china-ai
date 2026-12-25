// Infinigence EvoInf (Dec 17 2026). Stills explainer: the official EvoKernel
// GitHub page opens the hook, the official EvoInfer repo covers the three
// open agents, a native chart lands the reported speedups at the peak, and
// the EvoEngine repo carries the four-chip adapter story before the CTA.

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
      type: "image",
      path: "assets/github-evokernel.png",
      source:
        "Official GitHub repository page for infinigence/EvoInf-EvoKernel showing title, README summary and repository files, 1440x1000, captured 2026-12-20",
      sourceUrl: "https://github.com/infinigence/EvoInf-EvoKernel",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "ui",
      fit: "contain",
      fullWidth: true,
      cropFocus: { x: 0.5, y: 0.4 },
      animation: "ken-burns",
      upscale: false,
    },
    voiceover:
      "A new open-source agent claims a 27.1 times average speedup across nine low-level operators.",
    texts: {
      badge: "CHINA AI · COMPUTE STACK",
      subject: "EVOINF · EVOKERNEL",
      bigNumber: "27.1x",
    },
  },
  {
    id: 2,
    name: "three-agents",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "T",
    retentionMechanism: "open-loop",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "image",
      path: "assets/github-evoinfer.png",
      source:
        "Official GitHub repository page for infinigence/EvoInf-EvoInfer, 1440x1000, captured 2026-12-20",
      sourceUrl: "https://github.com/infinigence/EvoInf-EvoInfer",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "ui",
      fit: "contain",
      fill: "flat",
      cropFocus: { x: 0.5, y: 0.4 },
      animation: "ken-burns",
      upscale: false,
    },
    voiceover:
      "On December 17, Infinigence launched EvoInf and open-sourced three agents for kernels, inference, and custom engines.",
    texts: {
      company: "CHINA AI INFRA",
      result: "THREE OPEN AGENTS",
    },
  },
  {
    id: 3,
    name: "speedups",
    visualType: "data",
    layout: "chart",
    arcRole: "peak",
    narrativeRole: "A",
    retentionMechanism: "data",
    media: null,
    voiceover:
      "According to the report, EvoInfer delivers 1.59 times faster Kimi-K3 decoding, and up to 3.33 times on Hygon.",
    texts: {
      label: "REPORTED SPEEDUP · X BASELINE",
      subtext: "UP TO 3.33X ON HYGON",
      source: "QBITAI / EVOINF · DEC 17 2026",
    },
    info: {
      relationship: "magnitude",
      chart: "bar",
      data: [
        { label: "Kimi-K3 decode", value: 1.59 },
        { label: "Wall-OSS on Thor", value: 2.17 },
        { label: "GLM-5.3 on Hygon", value: 3.33 },
      ],
      unit: "x",
      baseline: 0,
      sort: "none",
      highlight: "GLM-5.3 on Hygon",
    },
  },
  {
    id: 4,
    name: "four-chips",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "A",
    retentionMechanism: "loop-closure",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "image",
      path: "assets/github-evoengine.png",
      source:
        "Official GitHub repository page for infinigence/EvoInf-EvoEngine, 1440x1000, captured 2026-12-20",
      sourceUrl: "https://github.com/infinigence/EvoInf-EvoEngine",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "ui",
      fit: "contain",
      fill: "flat",
      cropFocus: { x: 0.5, y: 0.4 },
      animation: "ken-burns",
      upscale: false,
    },
    voiceover:
      "Infinigence said it adapted Ascend, MetaX, Hygon and Moore Threads on day one, with up to 4.2 times faster GLM serving.",
    texts: {
      company: "FOUR CHINA CHIPS",
      result: "DAY ONE SUPPORT",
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
      "DeepSeek V4-Flash matched top operator results at under half the cost. Follow China AI News for the China stack.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "EVOINF · 27.1X OPERATOR SPEEDUP",
      action: "FOLLOW FOR MORE",
      topic: "EVOINF OPEN SOURCE",
    },
  },
];

export const metadata = {
  title: "Infinigence EvoInf Open-Sources Agents That Speed Up Domestic AI Chips",
  videoFit: 3,
  format: "explainer",
  description:
    "A new open-source agent claims a 27.1 times average speedup across nine low-level operators.\n\nInfinigence's EvoInf released three agents and adapted four domestic chips on day one.",
  commentHook:
    "Can agent-written kernels close the domestic chip software gap faster than human teams?",
  trendingChecked: true,
  sources: [
    "https://www.qbitai.com/2026/12/517805.html",
    "https://github.com/infinigence/EvoInf-EvoKernel",
    "https://github.com/infinigence/EvoInf-EvoInfer",
    "https://github.com/infinigence/EvoInf-EvoEngine",
  ],
};
