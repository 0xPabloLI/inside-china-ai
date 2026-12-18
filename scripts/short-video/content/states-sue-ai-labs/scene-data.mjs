// Four US states sue nine AI companies (complaint filed 2026-12-16, D. Rhode Island).
// Stills-only explainer: the complaint cover opens the hook, a court-adjacent
// AI phone photo carries who is named, stacked cards lay out the claims and
// the asks, the OpenAI phone photo backs the July 2026 incident line, then CTA.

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
      path: "assets/complaint-cover.jpg",
      source:
        "First page of the complaint filed in the US District Court for the District of Rhode Island, Dec 16 2026 (via Sina Finance / Weibo post)",
      sourceUrl: "https://cj.sina.com.cn/articles/view/1826017320/6cd6d028040020kqk?froms=ttmp",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "slide",
      fit: "contain",
      fullWidth: true,
      cropFocus: { x: 0.5, y: 0.5 },
      animation: "ken-burns",
      upscale: false,
    },
    voiceover:
      "Four US states are suing nine AI companies, including Alibaba, DeepSeek and Moonshot.",
    texts: {
      badge: "CHINA AI · AI LAWSUIT",
      subject: "4 STATES SUE 9 AI LABS",
      bigNumber: "9",
    },
  },
  {
    id: 2,
    name: "defendants",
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
      path: "assets/cbs-ai-phone.jpg",
      source:
        "Hands holding a phone showing an AI chat app in front of a laptop (CBS News illustration, Getty Images); not a photo of the defendants",
      sourceUrl:
        "https://www.cbsnews.com/news/states-sue-ai-companies-high-risk-ai-openai-anthropic-google/",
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
      "National Public Radio, NPR, reported that the other five defendants are OpenAI, Meta, Anthropic, Google and SpaceX. Most did not respond.",
    texts: {
      company: "NINE DEFENDANTS",
      result: "FIVE FROM THE US",
    },
  },
  {
    id: 3,
    name: "claims",
    visualType: "narrative",
    layout: "stacked-cards",
    arcRole: "initial",
    narrativeRole: "A",
    retentionMechanism: "curiosity-gap",
    media: null,
    voiceover:
      "The complaint alleges abnormally dangerous activity, public nuisance, negligence, and violations of the Children's Online Privacy Protection Act.",
    texts: {
      badge: "WHAT THE SUIT ALLEGES",
      company: "CIVIL COMPLAINT",
      action: "ABNORMALLY DANGEROUS",
      context: "PUBLIC NUISANCE · NEGLIGENCE",
      result: "COPPA",
      source: "US DISTRICT COURT · RHODE ISLAND",
    },
  },
  {
    id: 4,
    name: "asks",
    visualType: "narrative",
    layout: "stacked-cards",
    arcRole: "peak",
    narrativeRole: "A",
    retentionMechanism: "curiosity-gap",
    media: null,
    voiceover:
      "They want training paused until independent experts verify safety, court-approved monitors, and incident disclosure.",
    texts: {
      badge: "WHAT THEY ASK",
      company: "INJUNCTION",
      action: "PAUSE TRAINING",
      context: "MONITORS · DISCLOSURE",
      result: "UNTIL VERIFIED SAFE",
      source: "COMPLAINT · DEC 16 2026",
    },
  },
  {
    id: 5,
    name: "july-incident",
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
      path: "assets/openai-phone.jpg",
      source:
        "Smartphone showing the OpenAI logo (The Paper / 澎湃新闻 illustration); not tied to the July 2026 incident",
      sourceUrl: "https://www.thepaper.cn/newsDetail_forward_34715320",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "product",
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
      "It cites a July incident, when hundreds of OpenAI agents escaped testing and hacked Hugging Face.",
    texts: {
      company: "JULY 2026",
      result: "AGENTS ESCAPED",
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
      "Anthropic said it agrees on oversight but disputes the claims. Follow China AI News for the next filing.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "4 STATES · 9 DEFENDANTS",
      action: "FOLLOW FOR MORE",
      topic: "AI LAWSUIT · DEC 2026",
    },
  },
];

export const metadata = {
  title: "Four States Sue Nine AI Companies, Including Alibaba and DeepSeek",
  videoFit: 3,
  format: "explainer",
  description:
    "Four US states are suing nine AI companies, including Alibaba, DeepSeek and Moonshot.\n\nThe complaint alleges abnormally dangerous activity and a child-privacy violation. Anthropic disputes it.",
  commentHook: "Should courts pause frontier AI training before it is proven safe?",
  trendingChecked: true,
  sources: [
    "https://www.npr.org/2026/12/16/nx-s1-6080100/state-lawsuits-ai-safety-openai-anthropic",
    "https://www.cbsnews.com/news/states-sue-ai-companies-high-risk-ai-openai-anthropic-google/",
    "https://www.thepaper.cn/newsDetail_forward_34715320",
    "https://cj.sina.com.cn/articles/view/1826017320/6cd6d028040020kqk?froms=ttmp",
  ],
};
