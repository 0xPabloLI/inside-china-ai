export const meta = {
  article: "nvidia-senate-hearing-2026-12-03",
  subject: "nvidia",
  pipelineId: "nvidia-senate-hearing",
  title: "Nvidia CEO: Computers With Its Chips Smuggled Into China",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason:
      "News explainer; no BGM by user preference; hearing clips are muted so the voiceover carries the track",
  },
  createdAt: "2026-12-04",
  // Hook, hearing context, the admission, Huang's supply-chain explanation,
  // the three compliance layers, Fleet Intelligence, the denial plus open probe, CTA.
  // Personal allegations and partisan reaction are deliberately excluded.
  // The hearing bed is CBS News 24/7 footage at 1080p, cropped above its
  // chyron so no broadcast lower-third enters the frame. Text sits below the
  // picture or on text-only cards; it never covers a face.
  scenePlan: {
    minScenes: 7,
    maxScenes: 8,
    maxVoiceoverWords: 100,
    maxDurationSec: 40,
  },
  // Four real cuts from the hearing feed: arrival, swearing-in, Banks Q&A,
  // Kennedy Q&A. The hook montage carries the first two in one scene.
  eventCoverage: {
    kind: "senate-hearing",
    minDistinctShots: 4,
    shots: [
      { scene: 1, label: "arrival" },
      { scene: 1, label: "swearing-in" },
      { scene: 2, label: "banks-qa" },
      { scene: 6, label: "kennedy-qa" },
    ],
  },
  videoFit: 3,
  videoFitFormat: "explainer",
  assetReady: 1,
  videoFitHook:
    "Huang is shown live at the Senate hearing arriving through the press scrum and then raising his hand to be sworn; the hook is a 1080p hearing clip, not a still or a product demo.",
  videoFitEvidence:
    "assets/cbs-hook-open.mp4 6.0s CBS News 24/7 clip: Huang arriving through the press scrum, then sworn in, cropped above the chyron; assets/cbs-banks.mp4 6.0s Sen. Jim Banks questioning Huang over a document; assets/cbs-kennedy.mp4 6.0s Sen. John Kennedy questioning Huang; assets/nvidia-gpu-server.jpg 1400x788 GPU server rack; assets/us-capitol-senate.jpg 1024x652 Capitol exterior",
  storySpine: {
    phenomenon:
      "At the Senate Banking Committee hearing on 2026-12-03, Nvidia CEO Jensen Huang said he believes computers containing Nvidia chips are being smuggled into China. He blamed the multi-step server supply chain: Nvidia sells chips to server makers, servers can sit in boxes before installation, and that creates a leakage window. Nvidia says it added a chief compliance officer, a vice president of global intelligence and a board security committee, and built Fleet Intelligence to detect and prevent smuggling. Huang also said Nvidia has not sold restricted chips to customers it believed were diverting them.",
    caveat:
      "This is a hearing, not a court finding. The smuggling statement is Huang's own stated belief, and the Senate committee says its investigation continues. Nvidia denies knowingly selling restricted chips to diverting customers. The video omits the personal allegations and partisan exchanges because they are not part of the export-control story.",
    storyType: "policy-hearing",
  },
  topics: ["china-ai", "nvidia", "export-controls", "ai-chips", "semiconductors"],
  keyEntities: {
    companies: ["nvidia"],
    people: ["jensen-huang"],
    models: ["blackwell"],
  },
  dataPoints: [
    "AP, 2026-12-03: Huang testified for more than three hours before the Senate Banking Committee, after a 12-hour closed-door interview with House lawmakers.",
    "Fox Business, 2026-12-03: when asked by Chairman Tim Scott, Huang said, 'Regretfully, I do believe that computers are being smuggled with our chips in it.'",
    "Huang written testimony, 2026-12-03: Nvidia created a Chief Compliance Officer and a Vice President of Global Intelligence; the board established a National Security and Export Control Oversight Committee.",
    "Huang written testimony, 2026-12-03: Nvidia developed and deployed Fleet Intelligence to help detect and prevent chip smuggling; Huang said no company alone can stop smuggling.",
    "Huang written testimony, 2026-12-03: 'It is my belief that NVIDIA has not sold restricted chips to any customer it believed was diverting or would divert chips to China.'",
    "AP, 2026-12-03: senators said the committee's investigation would continue; no final finding was announced at the hearing.",
  ],
  hashtags: ["#chinaai", "#nvidia", "#chinatech", "#ai"],
};
