// CNNIC AI adoption (Dec 2026). Six-scene standard data explainer built from
// text-free crops of the CNNIC report posters plus a Xinhua smart factory photo:
// 50.6% headline -> total netizens -> 40-plus shift -> AI shopping -> industry
// penetration -> CTA.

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
      path: "assets/crop-ai-rows.jpg",
      source:
        "User-pictogram rows from the CNNIC 58th report data graphic republished by 163.com, cropped text-free, 700x366, captured 2026-12-24",
      sourceUrl: "https://www.163.com/",
      sourceLang: "zh",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fullWidth: true,
      fill: "flat",
      cropFocus: { x: 0.5, y: 0.5 },
      animation: "ken-burns",
      upscale: false,
    },
    voiceover:
      "More than half of China now uses generative AI. The China Internet Network Information Center counts seven hundred eleven million users.",
    texts: {
      subject: "CNNIC REPORT",
      bigNumber: "50.6%",
    },
  },
  {
    id: 2,
    name: "netizens",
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
      path: "assets/crop-xinhua-illustration.jpg",
      source:
        "Text-free illustration band cropped from the Xinhua poster for the 58th China Internet Development Status Report, 1078x450, captured 2026-12-24",
      sourceUrl: "https://app.xinhuanet.com/news/article.html?articleId=2026122335d7169227924c0491cdca50cda2eb37",
      sourceLang: "zh",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fill: "flat",
      cropFocus: { x: 0.5, y: 0.5 },
      animation: "ken-burns",
      upscale: false,
    },
    textSafe: {
      rect: { x: 0, y: 0.45, width: 1, height: 0.3 },
      source: "manual",
    },
    voiceover:
      "CNNIC said China has one point one three billion netizens, with generative AI users up one hundred nine million in a year.",
    texts: {
      company: "CNNIC 58TH REPORT",
      result: "1.13B NETIZENS",
    },
  },
  {
    id: 3,
    name: "age-shift",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "peak",
    narrativeRole: "A",
    retentionMechanism: "data",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "image",
      path: "assets/crop-thepaper-farmer.jpg",
      source:
        "Text-free rural phone-user illustration cropped from The Paper graphic on the 58th CNNIC report, 750x538, captured 2026-12-24",
      sourceUrl: "https://www.thepaper.cn/",
      sourceLang: "zh",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fill: "flat",
      cropFocus: { x: 0.5, y: 0.5 },
      animation: "ken-burns",
      upscale: false,
    },
    textSafe: {
      rect: { x: 0, y: 0.45, width: 1, height: 0.3 },
      source: "manual",
    },
    voiceover:
      "Nearly thirty-six percent of generative AI users are forty or older, up five point four percentage points.",
    texts: {
      company: "CNNIC · AGE SHIFT",
      result: "35.7% ARE 40+",
    },
  },
  {
    id: 4,
    name: "shopping",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "A",
    retentionMechanism: "data",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "image",
      path: "assets/crop-cctv-phone.jpg",
      source:
        "Text-free phone-in-hand band cropped from the CCTV News poster on the 58th CNNIC report, 1080x380, captured 2026-12-24",
      sourceUrl: "https://news.cctv.com/",
      sourceLang: "zh",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fill: "flat",
      cropFocus: { x: 0.5, y: 0.45 },
      animation: "ken-burns",
      upscale: false,
    },
    textSafe: {
      rect: { x: 0, y: 0.45, width: 1, height: 0.3 },
      source: "manual",
    },
    voiceover:
      "About one hundred ninety-one million netizens, sixteen point nine percent, use AI to help shop.",
    texts: {
      company: "CNNIC · CONSUMER AI",
      result: "191M SHOP WITH AI",
    },
  },
  {
    id: 5,
    name: "industry",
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
      path: "assets/xinhua-factory.jpg",
      source:
        "Xinhua photo of robotic arms at a Chinese smart factory, 1200x800, published with the CNNIC report coverage, captured 2026-12-24",
      sourceUrl: "https://app.xinhuanet.com/news/article.html?articleId=2026122335d7169227924c0491cdca50cda2eb37",
      sourceLang: "zh",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fill: "flat",
      cropFocus: { x: 0.5, y: 0.5 },
      animation: "ken-burns",
      upscale: false,
    },
    textSafe: {
      rect: { x: 0, y: 0.45, width: 1, height: 0.3 },
      source: "manual",
    },
    voiceover:
      "CNNIC said AI penetration across key industries has passed eighty percent.",
    texts: {
      company: "CNNIC · INDUSTRY",
      result: "80%+ INDUSTRY AI",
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
      "Generative AI is now half of China. Follow China AI News.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "CNNIC · 711M AI USERS",
      action: "FOLLOW FOR MORE",
      topic: "50.6% OF CHINA",
    },
  },
];

export const metadata = {
  title: "China Internet Network Information Center: Half of China Now Uses Generative AI",
  videoFit: 3,
  format: "explainer",
  description:
    "China Internet Network Information Center (CNNIC): 711 million people in China now use generative AI, or 50.6% of the population.\n\n191 million use AI for shopping decisions; 35.7% of AI users are 40 or older.",
  commentHook: "What changes when more than half of China's population uses generative AI every year?",
  trendingChecked: true,
  sources: [
    "https://app.xinhuanet.com/news/article.html?articleId=2026122335d7169227924c0491cdca50cda2eb37",
    "http://news.youth.cn/jsxw/202612/t20261223_17029867.htm",
    "https://www.gov.cn/yaowen/liebiao/202612/content_7089584.htm",
  ],
};