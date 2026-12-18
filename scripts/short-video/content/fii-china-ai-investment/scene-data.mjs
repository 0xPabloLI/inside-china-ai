// FII Institute Capital in Motion Index: China AI & software investment +333%
// to $34.6B in Jan-Aug 2026, ahead of the EU ($20.2B), far behind the US ($662.2B).
// (SCMP Dec 16 2026; FII Institute press release Dec 16 2026; Startup Fortune.)
// Chart-led explainer: Shanghai skyline hook with the +333% number, a column
// chart of the $8B to $34.6B jump, the EU/US comparison on the SSE building,
// the $54.8B tech-sector peak card, the index caveat on the SCMP graphic, CTA.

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
      path: "assets/lujiazui-night.jpg",
      source:
        "Lujiazui financial district skyline at night, Shanghai (VCG stock photo via search, 800x534)",
      sourceUrl: "https://www.vcg.com/creative-image/153001867",
      sourceLang: "en",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fullWidth: true,
      cropFocus: { x: 0.5, y: 0.5 },
      animation: "ken-burns",
      upscale: false,
    },
    voiceover:
      "China's AI and software deals more than quadrupled this year, to 34.6 billion dollars.",
    texts: {
      badge: "CHINA AI · CAPITAL",
      subject: "AI DEALS UP 4X",
      bigNumber: "+333%",
    },
  },
  {
    id: 2,
    name: "the-jump",
    visualType: "data",
    layout: "chart",
    arcRole: "initial",
    narrativeRole: "T",
    retentionMechanism: "data",
    media: null,
    voiceover:
      "According to the FII Institute's new Capital in Motion Index, the figure covers the first eight months of 2026.",
    texts: {
      label: "CHINA AI & SOFTWARE DEALS",
      subtext: "$8B IN 2025 → $34.6B IN 2026",
      source: "FII INSTITUTE · DEC 16 2026",
    },
    info: {
      relationship: "change-over-time",
      chart: "column",
      data: [
        { label: "2025", value: 8 },
        { label: "2026", value: 34.6 },
      ],
      unit: "B",
      prefix: "$",
      decimals: 1,
      baseline: 0,
      sort: "none",
      highlight: "2026",
    },
  },
  {
    id: 3,
    name: "vs-eu-and-us",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "A",
    retentionMechanism: "open-loop",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "lower-third",
    media: {
      type: "image",
      path: "assets/sse-building.jpg",
      source: "Shanghai Stock Exchange building, Pudong (CFP via CGTN, 1964x1105)",
      sourceUrl:
        "https://news.cgtn.com/news/2024-10-04/Foreign-investors-bullish-on-Chinese-assets-1xqhftsdrIQ/p.html",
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
      "SCMP reported the EU drew 20.2 billion dollars over the same period. The United States drew 662 billion, about 19 times China's total.",
    texts: {
      company: "SAME EIGHT MONTHS",
      result: "US IS 19X CHINA",
    },
  },
  {
    id: 4,
    name: "tech-tops-finance",
    visualType: "narrative",
    layout: "stacked-cards",
    arcRole: "peak",
    narrativeRole: "A",
    retentionMechanism: "curiosity-gap",
    media: null,
    voiceover:
      "Count chips and hardware, and China's wider tech sector took in 54.8 billion dollars, overtaking financial services.",
    texts: {
      badge: "WHEN CHIPS COUNT",
      company: "CHINA TECH SECTOR",
      action: "$54.8B IN DEALS",
      context: "AI + SOFTWARE + HARDWARE",
      result: "TOPS FINANCE",
      source: "FII INSTITUTE · DEC 16 2026",
    },
  },
  {
    id: 5,
    name: "what-the-index-counts",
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
      path: "assets/scmp-index.jpg",
      source:
        "SCMP infographic: China's AI & software deals +333% (SCMP via Pravda EN, upscaled 2x to 960x636)",
      sourceUrl: "https://news-pravda.com/eu/2026/12/16/2797962.html",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "chart",
      fit: "contain",
      animation: "ken-burns",
      upscale: false,
    },
    voiceover:
      "The index includes domestic deals and deals announced but not yet closed, and the tally stops at the end of August.",
    texts: {
      company: "WHAT IT COUNTS",
      action: "DOMESTIC + ANNOUNCED",
      result: "JAN TO AUG 2026",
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
    voiceover: "The full-year picture is not in yet. Follow China AI News for the next index.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "FOLLOW THE CAPITAL",
      action: "FOLLOW FOR MORE",
      topic: "FII INDEX · DEC 2026",
    },
  },
];

export const metadata = {
  title: "China's AI and Software Deals More Than Quadrupled to $34.6 Billion in Eight Months",
  videoFit: 3,
  format: "chart-led",
  description:
    "China's AI and software deals jumped 333% to $34.6 billion in the first eight months of 2026.\n\nThe EU drew $20.2 billion; the US drew $662.2 billion. Add chips and hardware, and tech tops finance.",
  commentHook: "Is China's AI funding boom a turnaround, or mostly domestic money moving?",
  trendingChecked: true,
  sources: [
    "https://www.scmp.com/tech/tech-trends/article/3378322/chinas-ai-investment-quadruples-2026-overtakes-finance-top-sector-capital",
    "https://fii-institute.org/press/global-investment-rises-33-despite-fewer-deals-fii-institutes-capital-in-motion-index-reveals/",
    "https://startupfortune.com/chinas-ai-and-software-investment-jumps-333-to-346-billion-new-index-shows/",
    "https://news-pravda.com/eu/2026/12/16/2797962.html",
  ],
};
