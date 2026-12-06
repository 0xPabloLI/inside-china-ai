export const meta = {
  article: "ai-pace-pushback",
  subject: "china-ai",
  pipelineId: "ai-pace-pushback",
  renderer: "remotion",
  createdAt: "2026-12-06",
  // Two English page captures (OpenAI essay header, AI Brief headline) plus
  // text-only scenes. No motion asset exists for a policy forum.
  videoFit: 2,
  videoFitFormat: "document-led",
  videoFitHook:
    "Text hook: CHINA SAID NO TO THE AI SLOWDOWN, with the Hong Kong forum badge.",
  videoFitEvidence:
    "assets/openai-essay-header.png 1416x482 (title, byline, Nov 30, page capture with provenance); assets/amodei-essay-card.png 2000x1000 (official share card for Part 2); assets/aibrief-headline.png 1600x540 (headline, standfirst, Dec 3, page capture with provenance).",
  assetReady: 0,
  audio: {
    mode: "voice-only",
    reason:
      "Policy explainer: no usable event audio, and both captures are pages, not footage.",
  },
  scenePlan: {
    minScenes: 7,
    maxScenes: 7,
    maxVoiceoverWords: 100,
    maxDurationSec: 43,
    reason:
      "Seven beats: hook, OpenAI brake, Anthropic brake, Hong Kong pushback, the quote, the risk, the close.",
  },
  storySpine: {
    phenomenon:
      "On 2026-11-30 OpenAI disclosed it had paused training and evaluation of its most capable models in September at a real competitive cost, and Amodei said Anthropic delayed pretraining of its next model by at least six weeks, November to January. Days later, at the International AI Cooperation and Governance Forum at HKUST (Dec 2-3), Gao Wen of Peng Cheng Laboratory said development is paramount and rejected blanket restrictions.",
    caveat:
      "These are advisers and researchers speaking at a forum, not Chinese government policy. Neither Altman nor Amodei called for a full pause: the essays argue for pacing, and both labs disclosed slowdowns they chose themselves. Gao Wen's argument is narrower than 'no rules': he wants limits aimed at systems that exceed their design or reset their own goals. Xue Lan's warning cuts the other way and is kept in the cut.",
    storyType: "policy-debate",
  },
  topics: [
    "china-ai",
    "ai-governance",
    "frontier-ai",
    "anthropic",
    "openai",
    "hkust",
    "ai-safety",
  ],
  keyEntities: {
    companies: ["openai", "anthropic", "peng-cheng-laboratory", "tsinghua"],
    people: ["gao-wen", "xue-lan", "sam-altman", "dario-amodei"],
    models: [],
  },
  dataPoints: [
    "OpenAI essay, 2026-11-30: in September the company paused training and evaluation of its most capable models, at a real competitive cost.",
    "Amodei, We Must Pace the Frontier Part 2, 2026-11-30: pretraining of the next model delayed by at least six weeks, from November to January; no incident caused it.",
    "Amodei essay: proposes a 60 to 90 day statutory wait before a new frontier model may help build the next one; Anthropic is trialling 14 days itself.",
    "AI Brief / SCMP, 2026-12-03: Gao Wen, Peng Cheng Laboratory director, told the Hong Kong forum development is paramount, and said restrictions should target untrustworthy systems rather than development itself.",
    "AI Brief / SCMP: Xue Lan, Tsinghua AI International Governance Institute, warned labs may not know when a model crosses the line and said recursive self-improvement is already appearing in industry.",
    "AI Brief / SCMP: Gong Ke argued the pace should be set by evidence and market forces, called AI an engineering system rather than a force of nature, and asked for mandatory incident reporting.",
  ],
  hashtags: ["#chinaai", "#ai", "#technews", "#anthropic"],
};
