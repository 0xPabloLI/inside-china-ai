export const meta = {
  article: "meituan-xiaomei-2026-12-21",
  subject: "meituan-xiaomei",
  pipelineId: "meituan-xiaomei",
  title: "Meituan Launches Xiaomei, a Personal Agent With a Capped AI Wallet",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason:
      "Meituan published app screenshots and brand posters, not a product film. The English voiceover is the only audio; no BGM is added.",
  },
  createdAt: "2026-12-26",
  lengthDecision: {
    tier: "standard",
    reason:
      "A consumer app launch with four distinct beats: the voice-call hook, the memory-and-permissions model, the local-services execution, and the AI wallet guardrails, then the free-download CTA.",
  },
  scenePlan: {
    minScenes: 4,
    maxScenes: 6,
    maxVoiceoverWords: 100,
    maxDurationSec: 40,
  },
  deliveryNotes:
    "Meituan's official posters and app-store screenshots carry Chinese product UI; the pack crops off the marketing headlines and keeps only the app UI as product evidence, with English overlays and voiceover carrying every claim. The 500-yuan cap comes from ifeng's launch report, not Meituan's newsroom post; the cut converts it to about $70 under the USD-only script rule.",
  videoFit: 3,
  videoFitFormat: "explainer",
  assetReady: 1,
  videoFitHook:
    "The hook opens on Meituan's official Xiaomei brand card, with XIAOMEI and 500 outside the picture in frame one.",
  videoFitEvidence:
    "official-sweep.json records stills-only across Meituan's newsroom, app-store listing, official WeChat post and press coverage. Six official or launch-sourced stills are at least 640x360: the brand card and logo, two cropped app-store screenshots, and two cropped product-UI posters.",
  assetOrderReason:
    "The brand card opens because the Meituan-Xiaomei name is the news; the memory card explains the personal-agent premise, the call screen carries live voice ordering, the capabilities screen carries local services and the wallet, and the CTA closes on availability.",
  storySpine: {
    phenomenon:
      "On 2026-12-21, Meituan launched the new Xiaomei app, a Personal Agent built around long-term memory, situational awareness and cross-time execution. With item-by-item user authorization it can connect calendars, to-dos, email and health data, then execute delivery, groceries, pharmacy, restaurant booking and queuing, errands, rides and travel inside one chat. A live voice-call mode can place orders while the user talks. Its AI wallet is a separate account with custom per-transaction and recurring limits, over-limit confirmation, and password-free payment off by default; ifeng reports an early total cap of 500 yuan. The app is free on iOS and Android.",
    caveat:
      "Xiaomei only connects third-party tools and personal data with item-by-item user permission, and the AI wallet is a controlled sub-account, not a bank account. The 500-yuan total cap is ifeng's launch report, not stated on Meituan's newsroom page. Live voice ordering, wallet limits and execution reliability are vendor claims not independently tested here.",
    storyType: "product-launch",
  },
  topics: ["china-ai", "consumer-ai", "meituan", "personal-agent", "super-app"],
  keyEntities: {
    companies: ["meituan"],
    people: [],
    models: ["xiaomei"],
  },
  dataPoints: [
    "Meituan newsroom, 2026-12-21: Xiaomei is a Personal Agent with persistent memory, situational awareness and cross-time execution; it connects calendars, to-dos, email and health data only after item-by-item user authorization.",
    "Meituan newsroom, 2026-12-21: Xiaomei executes delivery, groceries, pharmacy, restaurant booking and queuing, errands, rides and travel from chat; a live voice call can place orders while the user talks.",
    "Meituan newsroom, 2026-12-21: the AI wallet is a separate account with custom per-transaction and recurring limits, independent risk checks, second confirmation above limits, and adjustable or revocable rules.",
    "ifeng Tech, 2026-12-21: the AI wallet sets budgets, merchant scope and validity in a separate account; the early total cap is 500 yuan and password-free payment is off by default.",
    "Meituan newsroom, 2026-12-21: the new Xiaomei app is free on iOS and Android.",
  ],
  hashtags: ["#chinaai", "#ainews", "#aivideo", "#meituan"],
  acronymExemptions: ["AI", "XIAOMEI", "IPHONE", "IOS", "APP", "MEITUAN"],
};
