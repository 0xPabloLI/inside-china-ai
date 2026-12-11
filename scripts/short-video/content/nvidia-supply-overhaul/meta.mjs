export const meta = {
  article: "nvidia-supply-overhaul-2026-12-10",
  subject: "nvidia",
  pipelineId: "nvidia-supply-overhaul",
  title: "Nvidia Will Keep Ownership of the AI Chips It Sells",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason:
      "News explainer; no BGM by user preference; all visuals are stills or silent product images, so the voiceover carries the track",
  },
  createdAt: "2026-12-11",
  // Hook, written statement, the server-maker blind spot, the first three
  // controls, the end-user license, the caveat, CTA. The December 10 briefing
  // was closed-door, so the package uses no hearing footage: an official Eos
  // data-center still, Huang's official portrait labelled as a file photo,
  // an official HGX product render, and a public-domain Capitol exterior.
  scenePlan: {
    minScenes: 6,
    maxScenes: 8,
    maxVoiceoverWords: 100,
    maxDurationSec: 40,
  },
  videoFit: 2,
  videoFitFormat: "explainer",
  assetReady: 1,
  videoFitHook:
    "The hook opens on NVIDIA's own Eos data-center aisle, a 1208x680 official still with a slow push; no hearing footage is used.",
  videoFitEvidence:
    "assets/nvidia-eos.jpg 1208x680 Eos DGX SuperPOD aisle; assets/huang-official.jpg 1920x1920 official Huang portrait; assets/nvidia-hgx-h100.jpg 1600x900 HGX H100 product image; assets/us-capitol-west.jpg 2560x966 Capitol west front",
  storySpine: {
    phenomenon:
      "On 2026-12-10, Nvidia outlined a supply-chain overhaul before a closed-door congressional intelligence briefing. Jensen Huang said compliance alone is not enough. Nvidia will keep ownership of the AI systems it sells, run physical inspections and location monitoring, and require cloud customers to identify final users and obtain U.S. export licenses.",
    caveat:
      "This is a company compliance program, not a government border. It does not by itself prove diversion has stopped; export licenses and customs enforcement remain government functions. The December 10 briefing was closed-door and no hearing-room footage exists, so the video uses an official Huang portrait labelled FILE PHOTO and a written-statement card; it does not present any image as the briefing room.",
    storyType: "export-control-policy",
  },
  topics: ["china-ai", "nvidia", "export-controls", "ai-chips", "semiconductors"],
  keyEntities: {
    companies: ["nvidia"],
    people: ["jensen-huang"],
    models: ["blackwell"],
  },
  dataPoints: [
    "France24, 2026-12-10: Huang made the statement in a written submission before a closed-door congressional intelligence hearing.",
    "France24, 2026-12-10: Nvidia will retain ownership of the AI systems it sells to cloud providers, conduct physical inspections and location monitoring, and require cloud providers to identify end users and obtain U.S. export licenses.",
    "Huang statement, 2026-12-10: 'Compliance alone is not enough.'",
    "SCMP, 2026-12-10: Huang faced a classified Capitol Hill interview over AI chip sales to China.",
    "Nvidia's plan has four named checks: ownership, physical inspection, location monitoring, and end-user identification with an export license.",
  ],
  hashtags: ["#chinaai", "#nvidia", "#chinatech", "#ai", "#exportcontrols"],
};
