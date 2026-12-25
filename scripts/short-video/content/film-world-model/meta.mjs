export const meta = {
  article: "film-world-model-2026-12-22",
  subject: "film-world-model",
  pipelineId: "film-world-model",
  title: "Film World Model Turns Novels Into Films by Simulating One Shared 3D World",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason:
      "All three official demo clips carry source audio and play it at a quiet bed under the voiceover; no BGM is added",
  },
  createdAt: "2026-12-22",
  scenePlan: {
    minScenes: 4,
    maxScenes: 6,
    maxVoiceoverWords: 100,
    maxDurationSec: 40,
    reason:
      "Five scenes carry the 88.5 SceneWorldBench hook, the dynamic world graph, the +12.70-point chart, the shared 3D simulator demo, and the FilmEval-Hard first-place finish; the script is 96 words.",
  },
  deliveryNotes: "Film World Model uses official 16:9 project-page demo films in a full-width contained band; no vertical official asset exists.",
  videoFit: 5,
  videoFitFormat: "demo-led",
  assetReady: 1,
  videoFitHook:
    "The hook opens on the official Film World Model cinematic demo The Necklace, a multi-shot period interior, with 88.5 as the bigNumber outside the picture in frame one.",
  videoFitEvidence:
    "assets/necklace-final.mp4 1920x1080 18.7s official project demo; assets/o01-ours.mp4 1920x1080 63.2s official demo; assets/m03-ours.mp4 1920x1080 68.5s official demo; official-frame stills in assets/",
  assetOrderReason:
    "The Necklace opens because it shows clean multi-shot cinematic continuity at a glance; the rural workshop and narrow-corridor films carry the persistent-world claims; the chart lands the benchmark gap; the CTA closes on the FilmEval-Hard sweep.",
  storySpine: {
    phenomenon:
      "A Huazhong University of Science and Technology team with Alibaba's HappyWan Team proposed Film World Model, which reformulates novel-to-film generation as coupled world execution and observation. It builds a dynamic world graph of evolving entity states and relations, compiles global visual designs and scene-level execution-observation schedules, and runs a 3D world simulator whose camera-specific proxy observations guide every synthesized shot. It scores 88.53 on SceneWorldBench, 12.70 points above the best baseline, and 89.32 on FilmEval-Hard, ranking first on every metric.",
    caveat:
      "Benchmark scores and the six-dimension setup come from the authors' project page and paper; they were not independently measured. All official demo films are 16:9 and sit in a contained full-width band on the 9:16 canvas.",
    storyType: "research-launch",
  },
  topics: ["china-ai", "ai-video", "world-model", "film-generation", "hust", "alibaba"],
  keyEntities: {
    companies: ["huazhong-university", "alibaba", "happywan"],
    people: [],
    models: ["film-world-model", "sceneworldbench", "filmeval-hard"],
  },
  dataPoints: [
    "Film World Model project page, 2026-12: SceneWorldBench spans 20 continuous multi-shot scenes and 400 diagnostic questions across six dimensions; Film World Model scores 88.53/100, 12.70 points above the best baseline.",
    "Film World Model project page, 2026-12: On FilmEval-Hard, five narrative-dense novels with 10-16 minute target films, Film World Model scores 89.32/100 and ranks first on every metric.",
    "Film World Model project page, 2026-12: The method builds a dynamic world graph, compiles execution-observation schedules, and renders camera-specific 3D proxy observations to guide shot synthesis.",
  ],
  hashtags: ["#chinaai", "#filmworldmodel", "#aivideo", "#worldmodel"],
  acronymExemptions: [
    "AI", "3D", "FWM", "PTS", "HUST", "SCENEWORLDBENCH", "FILMEVAL", "HARD",
    "FILM", "WORLD", "MODEL", "HAPPYWAN", "ALIBABA", "HUAZHONG",
  ],
};