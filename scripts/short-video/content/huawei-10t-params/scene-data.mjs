// Huawei VP Zhang Xiwei says Chinese large models will move from the
// trillion-parameter tier to 10T in 2027 (2026 Ascend Open Source Software
// Conference, Beijing, 2026-12-12). Stills-only data-reveal: Zhang's podium
// photo opens the hook, the conference stage shot carries the attribution,
// a stacked card names the six native partners, the 1T -> 10T chart is the
// data peak, the official Atlas 950 SuperPoD still backs the hardware line,
// then the CTA.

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
      path: "assets/huawei-zhang.jpg",
      source:
        "Huawei VP Zhang Xiwei speaking at the 2026 Ascend Open Source Software Conference, Beijing, Dec 12 2026 (IFeng / Ascend)",
      sourceUrl: "http://feng.ifeng.com/c/8ynma8qVdxk",
      sourceLang: "zh",
      onScreenLanguage: "zh",
      textKind: "event-photo",
      documentary: true,
      documentaryReason:
        "On-site photo of Zhang Xiwei at the podium of the Dec 12 Ascend conference; the Ascend backdrop is the evidence that he spoke there, and the English subject/number overlay carries the claim and the 10T figure.",
      fit: "contain",
      fullWidth: true,
      cropFocus: { x: 0.5, y: 0.35 },
      animation: "ken-burns",
      upscale: false,
    },
    voiceover:
      "Huawei says Chinese large models will jump from one trillion parameters to ten trillion next year.",
    texts: {
      badge: "CHINA AI · HUAWEI",
      subject: "CHINA'S MODEL PARAMS",
      bigNumber: "10T",
    },
  },
  {
    id: 2,
    name: "who-said-it",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "T",
    retentionMechanism: "open-loop",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "lower-third",
    media: {
      type: "image",
      path: "assets/huawei-stage.jpg",
      source:
        "Stage screen at the 2026 Ascend Open Source Software Conference showing Zhang Xiwei, Huawei VP and president of the computing product line (ITHome on-site photo, Dec 12 2026)",
      sourceUrl: "https://field.10jqka.com.cn/20261213/c682822607.shtml",
      sourceLang: "zh",
      onScreenLanguage: "zh",
      textKind: "event-photo",
      documentary: true,
      documentaryReason:
        "On-site stage photo is the proof of who spoke and where; the Chinese stage screen names Zhang Xiwei and his title, and the English band below gives name, rank and date.",
      fit: "contain",
      fill: "blur",
      animation: "ken-burns",
      upscale: false,
    },
    textSafe: {
      rect: { x: 0.06, y: 0.51, width: 0.71, height: 0.13 },
      source: "manual",
    },
    voiceover:
      "Zhang Xiwei, who leads Huawei's computing product line, said it at the Ascend open-source conference on December 12.",
    texts: {
      company: "ZHANG XIWEI",
      result: "HUAWEI VP",
    },
  },
  {
    id: 3,
    name: "native-partners",
    visualType: "narrative",
    layout: "stacked-cards",
    arcRole: "initial",
    narrativeRole: "A",
    retentionMechanism: "curiosity-gap",
    media: null,
    voiceover:
      "He said trillion-parameter models are already trained natively on Ascend and open-sourced, with six named partners.",
    texts: {
      badge: "NATIVE PARTNERS",
      company: "HUAWEI ASCEND",
      action: "DEEPSEEK · MINIMAX · KIMI",
      context: "GLM · SPARK · XINGCHEN",
      result: "SIX NAMED",
      source: "ASCEND CONFERENCE · DEC 12 2026",
    },
  },
  {
    id: 4,
    name: "param-jump",
    visualType: "data",
    layout: "chart",
    arcRole: "peak",
    narrativeRole: "A",
    retentionMechanism: "data",
    media: null,
    voiceover:
      "His roadmap goes from one trillion parameters in 2026 to ten trillion in 2027.",
    texts: {
      label: "MODEL PARAMS",
      subtext: "1T IN 2026 → 10T IN 2027",
      source: "HUAWEI VP ZHANG XIWEI · DEC 12 2026",
    },
    info: {
      relationship: "change-over-time",
      chart: "column",
      data: [
        { label: "2026", value: 1 },
        { label: "2027", value: 10 },
      ],
      unit: "T",
      decimals: 0,
      baseline: 0,
      sort: "none",
      highlight: "2027",
    },
  },
  {
    id: 5,
    name: "atlas-950",
    visualType: "narrative",
    layout: "media-bottom-bar",
    arcRole: "initial",
    narrativeRole: "R",
    retentionMechanism: "loop-closure",
    mediaStrategy: "asset",
    mediaRole: "background",
    textPlacement: "outside-media",
    media: {
      type: "image",
      path: "assets/atlas-950-superpod.jpg",
      source:
        "Huawei Atlas 950 SuperPoD on show at WAIC 2026, official Huawei Enterprise photo (2026-07-17)",
      sourceUrl: "https://e.huawei.com/cn/news/2026/solutions/computing/atlas-950-superpod",
      sourceLang: "zh",
      onScreenLanguage: "zh",
      textKind: "event-photo",
      documentary: true,
      documentaryReason:
        "Official on-site photo of the Atlas 950 SuperPoD cabinet; the Chinese stage labels are part of the exhibit and the English lower band carries the chip count, memory and 10T training claim.",
      fit: "cover",
      cropFocus: { x: 0.5, y: 0.55 },
      animation: "ken-burns",
      upscale: false,
    },
    voiceover:
      "Huawei's Atlas 950 SuperPoD links 1,024 chips with 256 terabytes of unified memory, built for ten-trillion-parameter training.",
    texts: {
      company: "ATLAS 950 SUPERPOD",
      action: "1,024 CHIPS · 256 TB",
      result: "BUILT FOR 10T",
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
      "Ten trillion is a forecast, not a shipped model. Follow China AI News for what ships next.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "1T → 10T IN 2027?",
      action: "FOLLOW FOR MORE",
      topic: "HUAWEI ASCEND · DEC 2026",
    },
  },
];

export const metadata = {
  title: "Huawei: Chinese Models Go From 1T to 10T Parameters in 2027",
  videoFit: 3,
  format: "data-reveal",
  description:
    "Huawei says Chinese large models will jump from one trillion parameters to ten trillion next year.\n\nA Huawei VP laid out the roadmap at the Ascend open-source conference in Beijing on December 12.",
  commentHook: "Can Huawei train a 10-trillion-parameter model without Nvidia?",
  trendingChecked: true,
  sources: [
    "http://feng.ifeng.com/c/8ynma8qVdxk",
    "https://k.sina.com.cn/article_1642634100_61e89b7404001uasf.html",
    "https://www.163.com/dy/article/LE3QNPE00511CPVM.html",
    "https://wccftech.com/huawei-vp-china-ai-scale-without-nvidia-gpus-llms-1t-to-10t-parameters-ascend-2027/",
    "https://e.huawei.com/cn/news/2026/solutions/computing/atlas-950-superpod",
    "https://field.10jqka.com.cn/20261213/c682822607.shtml",
  ],
};