export const meta = {
  article: "ernie-55-flash-preview",
  subject: "baidu",
  pipelineId: "ernie-55-flash-highlight",
  title: "Baidu's 280B Model Builds a Temple and a Game",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason: "No BGM by user preference; official demo clips are used as silent evidence",
  },
  createdAt: "2026-11-29",
  scenePlan: {
    minScenes: 6,
    maxScenes: 6,
    maxVoiceoverWords: 100,
    maxDurationSec: 45,
  },
  // Highlight-cut variant of ernie-55-flash-preview (#1626/#1637).
  // Same assets and first 3s of hook; specs and the W16 demo are cut; the tail
  // is compressed to the measured per-beat audio budgets.
  videoFit: 5,
  videoFitFormat: "demo-led",
  assetReady: 1,
  videoFitHook:
    "Official Hōryū-ji Blender render at frame one: a timber temple and cherry trees fill the frame.",
  videoFitEvidence:
    "assets/horyuji-temple-1080.mp4 1920x1080 30fps official Hōryū-ji Blender demo; assets/boeing-airport-1080.mp4 1920x1080 30fps official airport and 747 Blender demo; assets/yunxiu-game-1080.mp4 1920x1080 30fps official Unreal Engine 5.8 wuxia game demo; assets/ernie-benchmarks-clean.jpg branded benchmark chart from Baidu's own numbers",
  storySpine: {
    phenomenon:
      "Baidu released ERNIE 5.5 Flash Preview, a 280B-parameter MoE with 14B active per token and a 1,048,576-token context. The Preview weights are Apache 2.0. Official demos show the model building a Hōryū-ji temple and an airport with a Boeing 747 in Blender, and a complete Unreal Engine 5.8 wuxia game in one 11-hour coding run.",
    caveat:
      "ERNIE 5.5 Flash Preview is an intermediate checkpoint, not the final model. Its benchmark scores are Baidu's own evaluations; on several agent benchmarks it still trails GPT-6.1 and Claude Opus 5.5. The default open-weight repo is about 166GB.",
    storyType: "model-launch",
  },
  topics: ["china-ai", "baidu", "ernie", "open-weights", "3d-modeling", "game-development"],
  keyEntities: {
    companies: ["baidu"],
    people: [],
    models: ["ernie-5-5-flash-preview"],
  },
  dataPoints: [
    "Baidu official release page and Hugging Face model card, 2026-11-23: ERNIE 5.5 Flash Preview has 280B total parameters, 14B active per token, and a 1,048,576-token context.",
    "Hugging Face model card: the Preview weights are released under Apache 2.0; the Base model remains under Baidu's own license.",
    "Baidu official release page: two agents built an airport and a Boeing 747 in Blender, from code and open assets.",
    "Baidu official release page: the model researched Hōryū-ji's site plan and built the temple complex in Blender with the Python API.",
    "Baidu official release page: in a single 11-hour coding task, the model wrote a complete third-person wuxia game in C++ on Unreal Engine 5.8.",
    "Hugging Face model card evaluation: TerminalBench 4.0 46.5, DeepSWE v1.1 71.2; Baidu notes all ERNIE scores are its own evaluations.",
    "ModelFit, 2026-11-26: the default release build is about 166GB, the FP8 build about 302GB, and BF16 about 600GB.",
  ],
  hashtags: ["#chinaai", "#baidu", "#ernie", "#openweights"],
};
