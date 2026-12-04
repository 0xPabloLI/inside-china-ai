// Nvidia at the Senate Banking Committee, 2026-12-03. The spine is the
// public admission that Nvidia chips are being smuggled into China, Huang's
// supply-chain explanation, and the three compliance layers Nvidia says it
// added. Personal allegations and partisan reactions are deliberately left
// out; the video stays on export controls and the company's response.

export const scenes = [
  {
    id: 1,
    name: "hook",
    visualType: "hook",
    layout: "media-led",
    hookFamily: "result-first",
    arcRole: "establisher",
    narrativeRole: "S",
    retentionMechanism: null,
    mediaStrategy: "asset",
    mediaRole: "evidence",
    media: {
      type: "video",
      path: "assets/cbs-hook-open.mp4",
      source:
        "CBS News 24/7 feed of Jensen Huang arriving at and being sworn in before the Senate Banking Committee, 2026-12-03",
      sourceUrl:
        "https://www.cbsnews.com/detroit/live-updates/jensen-huang-nvidia-testimony-senate-banking-china-ai-chips/",
      sourceLang: "en",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fullWidth: true,
      fill: "flat",
      animation: "none",
      volume: 0,
      audioMode: "silent-by-design",
    },
    voiceover:
      "Nvidia's CEO just told the Senate its chips are being smuggled into China.",
    texts: {
      badge: "CHINA AI · NVIDIA",
      subject: "CHIPS DIVERTED",
      bigNumber: "3 HRS",
    },
  },
  {
    id: 2,
    name: "hearing",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "T",
    retentionMechanism: "open-loop",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    media: {
      type: "video",
      path: "assets/cbs-banks.mp4",
      source:
        "CBS News 24/7 feed of Sen. Jim Banks questioning Jensen Huang at the Senate Banking Committee hearing, 2026-12-03",
      sourceUrl:
        "https://www.cbsnews.com/detroit/live-updates/jensen-huang-nvidia-testimony-senate-banking-china-ai-chips/",
      sourceLang: "en",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fill: "flat",
      animation: "none",
      volume: 0,
      audioMode: "silent-by-design",
    },
    voiceover:
      "AP reported three hours of testimony, after a 12-hour private session.",
    texts: {
      company: "SENATE TESTIMONY",
      result: "3 HRS PUBLIC",
    },
  },
  {
    id: 3,
    name: "admission",
    visualType: "quote",
    layout: "hero-center",
    arcRole: "initial",
    narrativeRole: "A",
    retentionMechanism: "pattern-interrupt",
    media: null,
    voiceover:
      "His answer: I do believe computers are being smuggled with our chips.",
    texts: {
      quote: "…SMUGGLED WITH OUR CHIPS.",
      source: "JENSEN HUANG · SWORN TESTIMONY",
    },
  },
  {
    id: 4,
    name: "leakage",
    visualType: "narrative",
    layout: "media-bottom-bar",
    arcRole: "peak",
    narrativeRole: "A",
    retentionMechanism: "curiosity-gap",
    mediaStrategy: "asset",
    mediaRole: "background",
    media: {
      type: "image",
      path: "assets/nvidia-gpu-server.jpg",
      source:
        "Nvidia GPUs installed in a data-center server, Harvs International resource image",
      sourceUrl: "https://www.harvsinternational.com/resources",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "product",
      fit: "cover",
      cropFocus: { x: 0.55, y: 0.45 },
      animation: "ken-burns",
    },
    voiceover:
      "Nvidia sells to server makers, not data centers. He says that chain leaks.",
    texts: {
      company: "LEAKAGE WINDOW",
      action: "",
      result: "RACK LEAK",
    },
  },
  {
    id: 5,
    name: "three-posts",
    visualType: "stat-reveal",
    layout: "hero-center",
    arcRole: "initial",
    narrativeRole: "A",
    retentionMechanism: null,
    media: null,
    voiceover:
      "Nvidia added a compliance chief, an intelligence VP, and a board security committee.",
    texts: {
      bigNumber: "3",
      label: "NEW COMPLIANCE LAYERS",
      source: "NVIDIA TESTIMONY · DEC 3",
    },
  },
  {
    id: 6,
    name: "fleet",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "R",
    retentionMechanism: "open-loop",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    media: {
      type: "video",
      path: "assets/cbs-kennedy.mp4",
      source:
        "CBS News 24/7 feed of Sen. John Kennedy questioning Jensen Huang at the Senate Banking Committee hearing, 2026-12-03",
      sourceUrl:
        "https://www.cbsnews.com/detroit/live-updates/jensen-huang-nvidia-testimony-senate-banking-china-ai-chips/",
      sourceLang: "en",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fill: "flat",
      animation: "none",
      volume: 0,
      audioMode: "silent-by-design",
    },
    voiceover:
      "It also built Fleet Intelligence to detect and prevent chip smuggling.",
    texts: {
      company: "FLEET INTELLIGENCE",
      result: "SMUGGLING WATCH",
    },
  },
  {
    id: 7,
    name: "caveat",
    visualType: "narrative",
    layout: "media-bottom-bar",
    arcRole: "initial",
    narrativeRole: "R",
    retentionMechanism: "loop-closure",
    mediaStrategy: "asset",
    mediaRole: "background",
    media: {
      type: "image",
      path: "assets/us-capitol-senate.jpg",
      source:
        "US Capitol Senate wing, Flickr image via Mungfali; building exterior, not the hearing room",
      sourceUrl: "https://mungfali.com/explore/Capitol-Hill-Senate",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "event-photo",
      fit: "cover",
      cropFocus: { x: 0.5, y: 0.6 },
      animation: "ken-burns",
      upscale: false,
    },
    voiceover:
      "Huang denies selling restricted chips to buyers he believed would divert them. AP says the probe continues.",
    texts: {
      company: "NO KNOWING SALES",
      action: "",
      result: "PROBE OPEN",
    },
  },
  {
    id: 8,
    name: "cta",
    visualType: "cta",
    layout: "hero-center",
    arcRole: "release",
    narrativeRole: "T-Tell",
    retentionMechanism: "loop-closure",
    media: null,
    voiceover:
      "Follow China AI News for the next export-control fight.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "CHIPS · COMPLIANCE · CONTROL",
      action: "FOLLOW FOR MORE",
      topic: "NVIDIA · CHINA CHIPS",
    },
  },
];

export const metadata = {
  title: "Nvidia CEO: Computers With Its Chips Smuggled Into China",
  description:
    "Huang told the Senate computers with Nvidia chips are being smuggled into China.\n\nNvidia added three compliance layers. He denies knowingly selling to diverting buyers.\nFollow for more China AI news.",
  commentHook:
    "Can Nvidia actually track a chip after it leaves the server maker?",
  trendingChecked: true,
  sources: [
    "https://www.banking.senate.gov/hearings/protecting-americas-ai-advantage-oversight-of-us-export-controls",
    "https://www.banking.senate.gov/imo/media/doc/huang_testimony_12-3-26.pdf",
    "https://apnews.com/article/nvidia-huang-senate-hearing-12fa076ae441296b2a8f456869eb0a30",
    "https://www.foxbusiness.com/politics/huang-believes-computers-nvidia-chips-being-smuggled-china",
    "https://www.cbsnews.com/detroit/live-updates/jensen-huang-nvidia-testimony-senate-banking-china-ai-chips/",
    "https://www.cnbc.com/video/2026/12/03/sen-warren-to-jensen-huang-have-you-been-questioned-about-chip-smuggling.html",
    "https://www.usatoday.com/story/news/politics/2026/12/03/jensen-huang-senate-grilling-takeaways/93073167007/",
  ],
};
