export const meta = {
  article: "ernie-55-flash-preview",
  subject: "baidu",
  pipelineId: "ernie-55-flash-preview",
  title: "Baidu's 280B Model Builds a Temple, an Engine, and a Game",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason: "No BGM by user preference; official demo clips are used as silent evidence",
  },
  createdAt: "2026-11-29",
  scenePlan: {
    minScenes: 7,
    maxScenes: 8,
    maxVoiceoverWords: 135,
    maxDurationSec: 60,
  },
  // Measured from content/ernie-55-flash-preview/assets/ on 2026-11-29:
  // four official motion clips, normalized to 1080p/30fps, 6s each, plus one benchmark still.
  videoFit: 5,
  videoFitFormat: "demo-led",
  assetReady: 1,
  videoFitHook:
    "Official Hōryū-ji Blender render at frame one: a timber temple and cherry trees fill the frame.",
  videoFitEvidence:
    "assets/horyuji-temple-1080.mp4 1920x1080 30fps 6s official Hōryū-ji Blender demo; assets/boeing-airport-1080.mp4 1920x1080 30fps 6s official airport and 747 Blender demo; assets/w16-engine-1080.mp4 1920x1080 30fps 6s official W16 FreeCAD demo; assets/yunxiu-game-1080.mp4 1920x1080 30fps 6s official Unreal Engine 5.8 wuxia game demo; assets/ernie-benchmarks-clean.jpg 1200x675 branded benchmark chart from Baidu's own numbers; four 1080p still frames for posters and fallbacks",
  storySpine: {
    phenomenon:
      "Baidu released ERNIE 5.5 Flash Preview, a 280B-parameter MoE with 14B active per token and a 1,048,576-token context. The Preview weights are Apache 2.0. Baidu's official demos show the model building a Hōryū-ji temple and an airport with a Boeing 747 in Blender, a W16 engine in FreeCAD, and a complete Unreal Engine 5.8 wuxia game in one 11-hour coding run.",
    caveat:
      "ERNIE 5.5 Flash Preview is an intermediate checkpoint, not the final model. Baidu's benchmark scores are its own evaluations, and on several agent benchmarks it still trails GPT-6.1 Sol and Claude Opus 5.5. The default open-weight repo is about 166GB, so this is not a laptop model.",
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
    "Baidu official release page: the model built an editable W16 engine in FreeCAD, including the cylinder block, crankshaft, pistons and connecting rods.",
    "Baidu official release page: in a single 11-hour coding task, the model wrote a complete third-person wuxia game in C++ on Unreal Engine 5.8.",
    "Hugging Face model card evaluation: TerminalBench 4.0 46.5, DeepSWE v1.1 71.2; Baidu notes all ERNIE scores are its own evaluations.",
    "ModelFit, 2026-11-26: the default release build is about 166GB, the FP8 build about 302GB, and BF16 about 600GB.",
  ],
  hashtags: ["#chinaai", "#baidu", "#ernie", "#openweights"],
};
