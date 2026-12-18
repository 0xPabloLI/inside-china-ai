export const meta = {
  article: "nvidia-paused-chips-2026-12-15",
  subject: "nvidia",
  pipelineId: "nvidia-paused-chips",
  title: "Nvidia Pauses Four AI Chips It Is Allowed to Sell to China",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason:
      "News explainer built from stills only: no usable motion was found for the December 15 report (Reuters and TechCrunch carry text and still photos); the voiceover carries the track and no BGM is added in Stage 4",
  },
  createdAt: "2026-12-17",
  scenePlan: {
    minScenes: 6,
    maxScenes: 6,
    maxVoiceoverWords: 100,
    maxDurationSec: 46,
    reason:
      "Six scenes cover the pause hook, the Reuters two-source attribution, the three named chips, the China and Hong Kong revenue chart as the data peak, the canceled RTX Pro 5500 and the $35B buyers, and the CTA. The script is 99 words, so a 46s cap leaves room for TTS pauses without padding the story.",
  },
  videoFit: 3,
  videoFitFormat: "explainer",
  assetReady: 1,
  videoFitHook:
    "The hook opens on a stock photo of the Nvidia logo (TechCrunch hero, 1024x683) with a slow push, and the bigNumber 4 lands before the voiceover names the chips.",
  videoFitEvidence:
    "assets/nvidia-logo.jpg 1024x683 TechCrunch article hero (Li Hongbo/VCG / Getty Images, stock photo); assets/huang-nvidia.jpg 1920x1920 NVIDIA official portrait of Jensen Huang (FILE PHOTO); assets/nvidia-datacenter.jpg 1208x680 NVIDIA Eos DGX SuperPOD aisle (official infrastructure photo); assets/nvidia-hgx.jpg 1600x900 NVIDIA HGX H100 product render (NVIDIA Newsroom); assets/us-capitol.jpg 2560x966 US Capitol west front (Architect of the Capitol, public domain); assets/us-commerce.jpg 960x702 Herbert C. Hoover Building, US Department of Commerce (Wikimedia Commons, author APK)",
  assetOrderReason:
    "Stills-only pack: the logo hook establishes the company, the Huang file photo carries the Reuters attribution, the stacked card names the chips, the revenue chart is the data peak, the data-center still anchors the buyers line, and the CTA closes.",
  storySpine: {
    phenomenon:
      "On 2026-12-15 Reuters reported, citing two anonymous sources, that Nvidia told Chinese customers it is pausing shipments of four AI chips it is permitted to sell to China under current US export rules. Reuters named three: the L20, the RTX Pro 5000 and the RTX Pro 6000D; the fourth was not disclosed. Nvidia also canceled small December shipments of its newly developed RTX Pro 5500, which had been expected to start commercial delivery in Q1 2027. Reuters reported in October that ByteDance, Alibaba and Tencent had ordered more than 3 million RTX Pro 5500 cards with a sticker value above $35 billion. Nvidia's revenue from mainland China and Hong Kong customers was $11.05 billion in the quarter ended October 25, 2026, versus $2.97 billion a year earlier.",
    caveat:
      "The pause is reported through two anonymous sources; Nvidia did not respond to requests for comment when the story ran, and Reuters did not say why the pause happened or how long it will last. The fourth paused chip is unnamed, and the RTX Pro 5500 December batch is a separate cancellation, not one of the four. The $35 billion is the sticker value of reported orders, not confirmed revenue. The revenue figures are from Nvidia's reported quarter, and the 'quarter' and 'year ago' labels on the chart map to the quarter ended October 25, 2026 and the year-earlier quarter. Photos are stock or file images (Nvidia logo via TechCrunch, Huang official portrait, Eos data-center photo, HGX render, US Capitol, Commerce building) and are not scenes from the December 15 report.",
    storyType: "explainer",
  },
  assetReuse: {
    2: {
      reason:
        "No fresh photo exists for the December 15 Reuters report itself: Reuters and TechCrunch carry text plus stock photos, and Nvidia issued no image. The official NVIDIA portrait of Jensen Huang is the only attributable image for the attribution line; a fresh generic search returned only re-crops of the same portrait.",
      searched: [
        "nvidia jensen huang december 2026 photo",
        "nvidia china chip pause reuters photo",
        "Jensen Huang NVIDIA portrait official",
      ],
      fallback: true,
    },
    5: {
      reason:
        "The buyers line (ByteDance, Alibaba, Tencent and the RTX Pro 5500) has no event photo; press coverage uses the same NVIDIA product and data-center renders. A fresh generic search returned only the same NVIDIA infrastructure photos. The official Eos data-center still is used as a background band.",
      searched: [
        "nvidia data center aisle photo",
        "rtx pro 5500 photo",
        "bytedance alibaba tencent nvidia chips photo",
      ],
      fallback: true,
    },
  },
  topics: ["china-ai", "nvidia", "export-controls", "ai-chips", "semiconductors"],
  keyEntities: {
    companies: ["nvidia"],
    people: [],
    models: ["l20", "rtx-pro-5000", "rtx-pro-6000d", "rtx-pro-5500"],
  },
  dataPoints: [
    "Reuters, 2026-12-15 (via TechCrunch): Nvidia is pausing shipments of some AI chips to China even though it is permitted to sell them under current US export-control laws; sources spoke on condition of anonymity and Nvidia did not immediately respond to a request for comment.",
    "TechCrunch, 2026-12-15: Nvidia will suspend sales of four chips, including the L20, RTX Pro 5000 and RTX Pro 6000D; the fourth is not named.",
    "TechCrunch, 2026-12-15: Nvidia told customers it canceled plans to ship small numbers of its newly developed RTX Pro 5500 chip in December, in part because the system's computing power would have exceeded US export-control limits; ByteDance, Alibaba and Tencent had collectively prepared more than $35 billion for the RTX Pro 5500 cards.",
    "EET-China, 2026-12-15, citing Nvidia financials: revenue from mainland China and Hong Kong customers was $11.05 billion in the quarter ended 2026-10-25, versus $2.97 billion a year earlier (about 3.7 times).",
    "EET-China, 2026-12-15: Reuters said in October that ByteDance, Alibaba and Tencent had ordered more than 3 million RTX Pro 5500 cards with a sticker value above $35 billion; commercial delivery had been expected from Q1 2027.",
    "Caixin (Weibo), 2026-12-16: multiple sources confirmed Nvidia notified Chinese customers of the pause covering the L20, RTX Pro 5000 and RTX Pro 6000D; a cloud-industry source said the products had already paused before the November 16 BIS rules; Nvidia had not responded as of publication.",
    "Topic-selection report 2026-12-16 (Nvidia pause entry): 0-10 score 8.9, videoFit 3, explainer; anonymous-sourced, Nvidia did not respond, must not be written as an official announcement.",
  ],
  hashtags: ["#chinaai", "#nvidia", "#chinatech", "#ai"],
};
