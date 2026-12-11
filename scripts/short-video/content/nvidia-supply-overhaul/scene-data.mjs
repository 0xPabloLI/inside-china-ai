// Nvidia's AI-chip supply overhaul, 2026-12-10. The spine is the company's
// response to diversion: keep ownership, inspect the hardware, monitor where
// it sits, and make cloud customers name the final user. The December 10
// briefing was closed-door, so this version uses no hearing footage at all:
// an official Nvidia data-center still for the hook, Huang's official
// portrait as a labelled file photo for the statement, and official product
// and public-domain Capitol stills for the mechanics.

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
    textPlacement: "outside-media",
    media: {
      type: "image",
      path: "assets/nvidia-eos.jpg",
      source:
        "NVIDIA Eos DGX SuperPOD data-center aisle, NVIDIA Blog, 2024-02-15; official infrastructure photo, not the December 10 briefing",
      sourceUrl: "https://blogs.nvidia.com/blog/eos/",
      sourceLang: "en",
      onScreenLanguage: "none",
      textKind: "product",
      fit: "contain",
      fullWidth: true,
      cropFocus: { x: 0.5, y: 0.5 },
      animation: "ken-burns",
      upscale: false,
    },
    voiceover: "Nvidia just added four checks to its AI chip supply chain.",
    texts: {
      badge: "CHINA AI · NVIDIA",
      subject: "NEW CHECKS",
      bigNumber: "4",
    },
  },
  {
    id: 2,
    name: "statement",
    visualType: "narrative",
    layout: "media-split",
    arcRole: "initial",
    narrativeRole: "T",
    retentionMechanism: "open-loop",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "side-panel",
    media: {
      type: "image",
      path: "assets/huang-official.jpg",
      source:
        "NVIDIA official portrait of Jensen Huang; file photo, not the December 10 closed-door briefing",
      sourceUrl: "https://nvidianews.nvidia.com/bios/jensen-huang",
      sourceLang: "en",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "cover",
      cropFocus: { x: 0.5, y: 0.45 },
      animation: "ken-burns",
      upscale: false,
    },
    voiceover:
      "France24 reported Huang said in prepared remarks: compliance alone is not enough.",
    ttsSpeed: 0.9,
    texts: {
      company: "STATEMENT",
      action: "",
      result: "NOT ENOUGH",
      source: "FILE PHOTO",
    },
  },
  {
    id: 3,
    name: "blind-spot",
    visualType: "narrative",
    layout: "media-bottom-bar",
    arcRole: "peak",
    narrativeRole: "A",
    retentionMechanism: "curiosity-gap",
    mediaStrategy: "asset",
    mediaRole: "background",
    textPlacement: "outside-media",
    media: {
      type: "image",
      path: "assets/nvidia-hgx-h100.jpg",
      source:
        "NVIDIA HGX H100 system product image, NVIDIA Newsroom; official product render, not a deployed customer site",
      sourceUrl:
        "https://nvidianews.nvidia.com/multimedia/data-center-cloud/accelerated-computing-platforms",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "product",
      fit: "cover",
      cropFocus: { x: 0.5, y: 0.55 },
      animation: "ken-burns",
      upscale: false,
    },
    voiceover:
      "The gap starts at server makers. Nvidia sells the chips, then loses sight before they reach China.",
    texts: {
      company: "BLIND SPOT",
      action: "",
      result: "SERVER MAKERS",
    },
  },
  {
    id: 4,
    name: "first-three",
    visualType: "stat-reveal",
    layout: "hero-center",
    arcRole: "initial",
    narrativeRole: "A",
    retentionMechanism: null,
    media: null,
    voiceover: "Nvidia said the first three are: own, inspect, track.",
    texts: {
      bigNumber: "3",
      label: "FIRST THREE CHECKS",
      source: "NVIDIA STATEMENT · DEC 10",
    },
  },
  {
    id: 5,
    name: "fourth-check",
    visualType: "narrative",
    layout: "media-bottom-bar",
    arcRole: "initial",
    narrativeRole: "R",
    retentionMechanism: "open-loop",
    mediaStrategy: "asset",
    mediaRole: "background",
    textPlacement: "outside-media",
    media: {
      type: "image",
      path: "assets/us-capitol-west.jpg",
      source:
        "United States Capitol west front, Architect of the Capitol, public domain, via Wikimedia Commons; building exterior, not the briefing room",
      sourceUrl:
        "https://commons.wikimedia.org/wiki/File:United_States_Capitol_-_west_front.jpg",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "event-photo",
      fit: "cover",
      cropFocus: { x: 0.5, y: 0.5 },
      animation: "ken-burns",
      upscale: false,
    },
    voiceover:
      "The fourth: cloud customers must name the final user and get a U.S. license.",
    texts: {
      company: "FOURTH CHECK",
      action: "",
      result: "END USER LICENSE",
    },
  },
  {
    id: 6,
    name: "caveat",
    visualType: "info-card",
    layout: "array",
    arcRole: "initial",
    narrativeRole: "R",
    retentionMechanism: "loop-closure",
    media: null,
    ttsSpeed: 0.9,
    voiceover:
      "It is company checking, not a border. Washington still makes the final call.",
    texts: {
      title: "NOT A BORDER",
      subtitle: "WASHINGTON STILL DECIDES",
      points: ["EXPORT LICENSE", "CUSTOMS ENFORCEMENT", "COMPANY AUDITS", "FINAL CALL"],
    },
  },
  {
    id: 7,
    name: "cta",
    visualType: "cta",
    layout: "hero-center",
    arcRole: "release",
    narrativeRole: "T-Tell",
    retentionMechanism: "loop-closure",
    media: null,
    voiceover: "Follow China AI News for the next chip fight.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "CHIPS · CONTROL",
      action: "FOLLOW FOR MORE",
      topic: "NVIDIA · CHINA AI",
    },
  },
];

export const metadata = {
  title: "Nvidia Will Keep Ownership of the AI Chips It Sells",
  description:
    "Nvidia added four checks to its AI chip supply chain.\n\nHuang said compliance alone is not enough. Cloud customers must name the final user.\nFollow for more China AI news.",
  commentHook: "Can Nvidia track a chip after it leaves the cloud provider?",
  trendingChecked: true,
  sources: [
    "https://www.france24.com/en/nvidia-unveils-ai-chip-supply-overhaul-to-stop-china-diversion",
    "https://www.scmp.com/news/world/united-states-canada/article/3377643/nvidias-jensen-huang-faces-classified-capitol-hill-interview-over-ai-chip-sales-china",
  ],
};
