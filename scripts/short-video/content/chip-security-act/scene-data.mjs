// US Chip Security Act: advanced AI chips would need location verification
// (NDAA FY2027 compromise text released Dec 8 2026; GuruFocus Dec 13 2026;
// Institute for Progress estimate 22% of China's AI compute from smuggled chips).
// Stills-only explainer: H200 render opens the hook, a wafer shot carries what
// the act requires, the Capitol backs the "not law yet" line, the 22% estimate
// is the stacked-card peak, the Commerce Department photo carries the cost and
// Nvidia's reversal, then CTA.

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
      path: "assets/h200.jpg",
      source: "NVIDIA H200 Tensor Core GPU product render (NVIDIA, via TechWire Asia)",
      sourceUrl: "https://techwireasia.com/11/2023/nvidia-h200-its-most-powerful-chip-yet/",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "product",
      fit: "contain",
      fullWidth: true,
      cropFocus: { x: 0.5, y: 0.5 },
      animation: "ken-burns",
      upscale: false,
    },
    voiceover: "US lawmakers moved a bill to make advanced AI chips prove where they are.",
    texts: {
      badge: "CHINA AI · CHIP TRACKING",
      subject: "TRACK EVERY AI CHIP",
      bigNumber: "22%",
    },
  },
  {
    id: 2,
    name: "what-it-requires",
    visualType: "narrative",
    layout: "media-bottom-bar",
    arcRole: "initial",
    narrativeRole: "T",
    retentionMechanism: "open-loop",
    mediaStrategy: "asset",
    mediaRole: "background",
    textPlacement: "outside-media",
    media: {
      type: "image",
      path: "assets/wafer.jpg",
      source: "Silicon wafer in a semiconductor fab (TSMC via AppleMagazine)",
      sourceUrl:
        "https://applemagazine.com/tsmcs-arizona-plants-close-the-gap-on-taiwans-chip-production/",
      sourceLang: "en",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "cover",
      animation: "ken-burns",
      upscale: false,
    },
    voiceover:
      "According to the bill text, Commerce must require chip security mechanisms that verify location and flag tampering.",
    texts: {
      company: "CHIP SECURITY ACT",
      action: "LOCATION VERIFICATION",
      result: "TAMPER REPORTS",
    },
  },
  {
    id: 3,
    name: "not-law-yet",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "A",
    retentionMechanism: "curiosity-gap",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "lower-third",
    media: {
      type: "image",
      path: "assets/capitol.jpg",
      source: "United States Capitol west front (Wikimedia Commons, 1920x1080)",
      sourceUrl:
        "https://commons.wikimedia.org/wiki/File:United_States_Capitol_west_front_edit2.jpg",
      sourceLang: "en",
      onScreenLanguage: "none",
      textKind: "none",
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
      "It sits in the defense authorization compromise, which still needs House and Senate votes and a presidential signature.",
    texts: {
      company: "FY 2027 NDAA",
      result: "NOT LAW YET",
    },
  },
  {
    id: 4,
    name: "smuggling-gap",
    visualType: "narrative",
    layout: "stacked-cards",
    arcRole: "peak",
    narrativeRole: "A",
    retentionMechanism: "curiosity-gap",
    media: null,
    voiceover:
      "The Institute for Progress estimates 22% of China's AI compute comes from smuggled chips.",
    texts: {
      badge: "HOW BIG THE GAP IS",
      company: "INSTITUTE FOR PROGRESS",
      action: "22% OF CHINA'S AI COMPUTE",
      context: "ESTIMATE: SMUGGLED CHIPS",
      result: "SMUGGLED",
      source: "GURUFOCUS · DEC 13 2026",
    },
  },
  {
    id: 5,
    name: "cost-and-nvidia",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "R",
    retentionMechanism: "loop-closure",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "lower-third",
    media: {
      type: "image",
      path: "assets/commerce.jpg",
      source:
        "Herbert C. Hoover Building, US Department of Commerce headquarters, Washington DC (Wikimedia Commons, public domain)",
      sourceUrl: "https://isfff2026.org/",
      sourceLang: "en",
      onScreenLanguage: "none",
      textKind: "none",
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
      "A verification system could cost three to seventy-two million dollars a year. Nvidia said it now backs industrywide anti-smuggling rules.",
    texts: {
      company: "COMMERCE DEPT",
      result: "$3M-$72M A YEAR",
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
    voiceover: "The act is not law yet. Follow China AI News for the final text.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "TRACK THE CHIPS?",
      action: "FOLLOW FOR MORE",
      topic: "CHIP SECURITY ACT · DEC 2026",
    },
  },
];

export const metadata = {
  title: "US Chip Security Act: Every Advanced AI Chip Would Have to Prove Where It Is",
  videoFit: 3,
  format: "explainer",
  description:
    "A US bill would make advanced AI chips prove their location after export.\n\nIt rides in the FY 2027 defense bill, which is not law yet. One estimate puts 22% of China's AI compute on smuggled chips.",
  commentHook: "Would chip location checks actually stop smuggling?",
  trendingChecked: true,
  sources: [
    "https://www.gurufocus.com/news/9254243/chip-security-act-advances-ai-chip-tracking-plan-puts-nvda-in-focus",
    "https://www.cotton.senate.gov/imo/media/doc/chips.pdf",
    "https://en.sedaily.com/world/2026/12/09/us-congress-advances-chip-3-bills-with-5-year-exemption-for",
    "https://k.sina.com.cn/article_5772303575_1580e5cd702701ig1w.html",
    "https://www.squirepattonboggs.com/media/duhoyfhb/technology-export-controls.pdf",
    "https://www.govinfo.gov/content/pkg/CREC-2026-06-24/html/CREC-2026-06-24-pt1-PgS3312-2.htm",
  ],
};
