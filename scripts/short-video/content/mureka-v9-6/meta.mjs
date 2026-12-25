export const meta = {
  article: "mureka-v9-6-2026-12-22",
  subject: "mureka",
  pipelineId: "mureka-v9-6",
  title: "China's Mureka V9.6 Tops Global AI Vocal Chart at 1,166 Elo",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason:
      "The official V9.6 sample plays under the hook as source audio at 0.4 volume / 0.65 duck so the model's voice is audible, while the rest of the cut is voiceover with no BGM",
  },
  createdAt: "2026-12-23",
  lengthDecision: {
    tier: "single-point",
    reason:
      "One result — Mureka V9.6 returns to No. 1 on the global AI vocal chart — with one leaderboard proof and one product-status takeaway.",
  },
  scenePlan: {
    minScenes: 3,
    maxScenes: 4,
    maxVoiceoverWords: 70,
    maxDurationSec: 28,
  },
  deliveryNotes:
    "Official Mureka platform page and hero art are 16:9/landscape; the pack uses them in a contained media band on the 9:16 canvas.",
  videoFit: 4,
  videoFitFormat: "demo-led",
  assetReady: 1,
  videoFitHook:
    "The hook opens on a real screen capture of Mureka's official V9.6 page with the Your Weather sample playing, and 1,166 as the bigNumber outside the picture in frame one.",
  videoFitEvidence:
    "assets/mureka-site-demo-audio.mp4 1280x720 8.9s screen capture of the official Mureka platform V9.6 page playing the official sample (audio muxed from platform.mureka.ai/static/assets/music/v96/your-weather.mp3); stills mureka-hero.jpg, mureka-site-top.jpg, mureka-site-samples.jpg plus official audio samples your-weather.mp3 and foi-o-chao.mp3",
  assetOrderReason:
    "The real official page capture with sample audio opens because the voice is the story's evidence; the leaderboard chart proves the Elo jump, and the official hero closes the product context.",
  storySpine: {
    phenomenon:
      "Kunlun Tech released Mureka V9.6 on 2026-12-22. On Artificial Analysis Music Arena v1.1, it ranks No. 1 on the vocal chart with 1,166 Elo, ahead of ACE Music v1 at 1,155 and Suno v6 at 1,148; it ranks No. 2 on the instrumental chart at 1,144, one point behind Suno v6. The model is in internal testing; the platform already hosts two official V9.6 samples.",
    caveat:
      "Elo intervals overlap (Mureka 1166±18, ACE 1155±16, Suno 1148±15), so the lead is within the error bars. The model is not yet fully available.",
    storyType: "model-launch",
  },
  topics: ["china-ai", "ai-music", "mureka", "kunlun-tech", "model-launch"],
  keyEntities: {
    companies: ["kunlun-tech", "mureka"],
    people: [],
    models: ["mureka-v9-6", "mureka-v9-5", "suno-v6", "ace-music-v1"],
  },
  dataPoints: [
    "Artificial Analysis AA-Music-Vocal v1.1, as of 2026-12-22: Mureka V9.6 No. 1 at 1166±18 Elo (2,726 votes), ACE Music v1 1155±16, Suno v6 1148±15.",
    "Artificial Analysis AA-Music-Instrumental v1.1, as of 2026-12-22: Mureka V9.6 No. 2 at 1144±21 Elo, one point behind Suno v6 at 1145±19.",
    "Kunlun Tech / Securities Times, 2026-12-22: Mureka V9.6 improved over V9.5 in 16 of 17 vocal genres and 15 of 17 instrumental genres; model is in internal testing.",
    "Mureka API platform, captured 2026-12-23: V9.6 official sample cards for Your Weather (99 BPM R&B) and Foi o Chão (104 BPM Brazilian house/trap/phonk).",
  ],
  hashtags: ["#chinaai", "#ainews", "#aivideo"],
  acronymExemptions: ["AI", "MUREKA", "V9.6", "ELO", "ACE", "SUNO", "RMB", "API", "BPM", "RNB"],
};