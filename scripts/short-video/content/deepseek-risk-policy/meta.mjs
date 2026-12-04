export const meta = {
  article: "deepseek-risk-policy-2026-12-03",
  subject: "deepseek",
  pipelineId: "deepseek-risk-policy",
  title: "DeepSeek's New Open-Weight Gate: L1, L2, L3",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason:
      "Policy explainer; no BGM by user preference, generated gate visuals are silent picture beds",
  },
  createdAt: "2026-12-04",
  // Eight beats: hook, what changed, four risk domains, the three tiers, then
  // one beat each for L1 / L2 / L3, and a CTA. The policy has no official
  // product film, so the visual spine is a generated gate system plus the
  // DeepSeek mark; every policy claim stays in native type.
  scenePlan: {
    minScenes: 7,
    maxScenes: 8,
    maxVoiceoverWords: 90,
    maxDurationSec: 45,
    reason:
      "The policy is a ladder, not a product demo: the three tiers need separate beats so L3's 'no weights without a documented margin' does not get flattened into a generic safety card.",
  },
  // One 6s motion clip + four stills clears the measured score-3 floor.
  // This is an explainer, not a demo-led launch; do not claim a higher fit.
  videoFit: 3,
  videoFitFormat: "explainer",
  assetReady: 1,
  videoFitHook:
    "A generated 6s push-in through three security gates opens the film; the gates map to L1/L2/L3.",
  videoFitEvidence:
    "assets/deepseek-gates.mp4 6.0s 1080x1920 generated gate corridor; assets/deepseek-logo.jpg 1280x720 DeepSeek mark; assets/deepseek-risk-map.jpg 1152x2047 generated four-node risk map; assets/deepseek-gate-amber.jpg 1152x2047 generated amber gate; assets/deepseek-vault.jpg 1152x2047 generated sealed vault",
  assetOrderReason:
    "The hook is the only motion clip and it opens the film; all stills are supporting evidence after it.",
  storySpine: {
    phenomenon:
      "DeepSeek published a systemic risk management policy summary in December 2026. It creates three release tiers (L1, L2, L3), four risk domains, and an AI Technology Ethics Committee that must approve open-weight releases at L2 and above.",
    caveat:
      "This is a policy summary, not a model launch. DeepSeek says it remains committed to open weights and has not published which current or future models sit in which tier. The visuals are generated illustrations of a gate system, not DeepSeek facilities or a leaked document.",
    storyType: "policy-explainer",
  },
  topics: ["china-ai", "deepseek", "open-weights", "ai-safety", "policy"],
  keyEntities: {
    companies: ["deepseek"],
    people: [],
    models: [],
  },
  dataPoints: [
    "DeepSeek policy summary, December 2026: three release tiers — L1 below the strongest open-weight reference; L2 at or above it but below the global frontier; L3 at or above the frontier.",
    "DeepSeek policy summary, December 2026: L1 can launch and publish weights; L2 needs red-line analysis, strict mitigation and explicit approval, plus safeguard-removed evaluation for open-weight releases; L3 needs a documented internal safety margin before weights can be published.",
    "DeepSeek policy summary, December 2026: four risk domains — cyber offense, chemical/biological, harmful manipulation, and loss of control.",
    "DeepSeek policy summary, December 2026: Channel A is open-weight release (currently MIT); Channel B is the web/API service.",
    "DeepSeek policy summary, December 2026: an AI Technology Ethics Committee with at least seven members must approve open-weight releases at L2 and above.",
    "Reuters/Bloomberg, 2026-12-03: DeepSeek set limits on open-weight releases of its most capable models; it says it still supports open weights.",
  ],
  hashtags: ["#chinaai", "#deepseek", "#ai", "#chinatech"],
};
