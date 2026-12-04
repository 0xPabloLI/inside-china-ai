export const meta = {
  article: "minimax-m4",
  subject: "minimax",
  pipelineId: "minimax-m4",
  title: "MiniMax M4: 3T Parameters, Domestic Chips, 1M Context",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason: "No BGM by user preference; official M4 showcase clips are used as silent picture beds",
  },
  createdAt: "2026-12-04",
  // Seven short beats are needed to show the model, the generated visuals, the
  // interactive build, the domestic silicon and the overseas price in one cut.
  scenePlan: {
    minScenes: 6,
    maxScenes: 7,
    maxVoiceoverWords: 95,
    maxDurationSec: 45,
    reason:
      "The launch has four separate proof points (scale, generated film, interactive build, domestic silicon) plus price and caveat; seven short beats keep each claim visual instead of stacking it in a card.",
  },
  // Four official MiniMax M4 showcase clips plus one edited official interactive
  // build and one generated silicon illustration. The hook is video-led.
  videoFit: 4,
  videoFitFormat: "demo-led",
  assetReady: 1,
  videoFitHook:
    "MiniMax's official M4 film opens on the Endurance passing Gargantua; 3T lands on frame one.",
  videoFitEvidence:
    "assets/m4-gargantua.mp4 25.0s 1920x810 official M4 film; assets/m4-code-to-everything.mp4 6.1s 1080x1350 derived from official M4 films; assets/m4-vase.mp4 20.0s 1440x810 official M4 film; assets/m4-apollo-crop.jpg 1080x669 edited from MiniMax's official M4 interactive Apollo build; assets/m4-chip.jpg 1373x1717 generated illustration",
  storySpine: {
    phenomenon:
      "MiniMax launched M4 on 2026-12-03 with 2.74 trillion total parameters, 66 billion active per token, a one-million-token context, and MiniMax Code. The official showcase includes code-generated films, playable 3D scenes and interactive sites.",
    caveat:
      "MiniMax says the weights will be opened after internal and third-party safety reviews; at capture time they were not downloadable. The chip claim is MiniMax's own statement, and the official showcase is curated launch material, not independent testing.",
    storyType: "product-launch",
  },
  topics: ["china-ai", "minimax", "m4", "coding-model", "domestic-chips"],
  keyEntities: {
    companies: ["minimax", "huawei", "alibaba"],
    people: [],
    models: ["minimax-m4", "minimax-code"],
  },
  dataPoints: [
    "IT Home, 2026-12-03: MiniMax M4 has 2.74 trillion total parameters, 66 billion active per token, and a 1M context window.",
    "IT Home, 2026-12-03: M4 uses MSA2 and MFlashKV; MiniMax says KV capacity falls to one quarter and prefill/decode throughput rises 4.48x and 8x.",
    "IT Home, 2026-12-03: MiniMax says M4 was trained and served on Huawei Ascend 950DT and Pingtouge Zhenwu M890 supernodes.",
    "IT Home, 2026-12-03: overseas API price is $0.80 per million input tokens and $3.10 per million output tokens.",
    "MiniMax official showcase, captured 2026-12-04: M4 generates films, interactive sites and playable scenes; the Apollo lunar rover is a single-file interactive build.",
    "MiniMax, 2026-12-03: the company says it will continue opening the weights after internal and third-party safety reviews; weights were not downloadable at capture time.",
  ],
  hashtags: ["#chinaai", "#minimax", "#ai", "#chinatech"],
};
