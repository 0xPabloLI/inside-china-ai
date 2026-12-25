export const meta = {
  article: "latentverse-versal-2026-12-25",
  subject: "latentverse-versal",
  pipelineId: "latentverse-versal",
  title: "LatentVerse Open-Sources Versal, a Robot Model That Steers by Language",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason:
      "All four official demo clips have no audio stream. The English voiceover is the only audio; no BGM is added.",
  },
  createdAt: "2026-12-26",
  lengthDecision: {
    tier: "standard",
    reason:
      "A model launch with four distinct beats: the zero-shot lead, fine-grained language steering, unseen-robot transfer, and the dual-system agent result, followed by the open weights and API CTA.",
  },
  scenePlan: {
    minScenes: 4,
    maxScenes: 6,
    maxVoiceoverWords: 100,
    maxDurationSec: 40,
  },
  deliveryNotes:
    "LatentVerse's official demo clips are 16:9 and silent; the pack contains them in a full-width band on the 9:16 canvas and adds English overlays for the key scores. All numbers are company-reported benchmarks.",
  videoFit: 5,
  videoFitFormat: "demo-led",
  assetReady: 1,
  videoFitHook:
    "The hook opens on LatentVerse's official bottle-cap steering clip: a black gripper closes on the cap of a clear water bottle, with VERSAL and 19.1 outside the picture in frame one.",
  videoFitEvidence:
    "assets/bottle-cap.mp4, cup-handle.mp4, lantern-upright.mp4 and desk-tidy.mp4 are four 1920x1080-or-taller official clips without audio, 4.8 to 10 seconds each, downloaded from latentversetech.com on 2026-12-26; four official stills (hero-poster.jpg, desk-still.jpg, ml-still.jpg, corpus-still.jpg) sit alongside them.",
  assetOrderReason:
    "The bottle-cap clip opens because one-word steering is visible in a single grasp; the cup-handle clip carries fine language control, the lantern clip carries upright-versus-flat steering, the desk clip carries the long-horizon agentic run, and the CTA closes on open weights.",
  storySpine: {
    phenomenon:
      "On 2026-12-25, LatentVerse (潜界科技) released Versal, a generalist robot action model trained entirely on public robot data. It ships in 4B, 9B and 16B configurations with open weights and a free API supporting over 40 robot embodiments. On 22 real tasks, Versal scored 92.7% zero-shot on YAM; on two robots unseen in pretraining, Tianji and LimX, the same checkpoint averaged 52.5%, 19.1 points above Poke Aurora's 33.4%. It also followed fine-grained steering instructions 93.3% of the time, and paired with GPT-6.3-Astra on 42 RoboDojo tasks it lifted success from 35.7% to 40.5% while cutting model calls from 40.3 to 25.3.",
    caveat:
      "All results are company-reported from its own technical report; the 52.5% unseen-robot average still means about half of tested tasks fail, and each task was run only ten times per robot. The 93.3% steering score comes from 30 controlled trials. Open weights do not remove hardware, calibration or safety-validation work for deployment.",
    storyType: "product-launch",
  },
  topics: ["china-ai", "robotics", "embodied-ai", "open-source", "latentverse"],
  keyEntities: {
    companies: ["latentverse"],
    people: [],
    models: ["versal", "gpt-6.3-astra", "poke-aurora"],
  },
  dataPoints: [
    "LatentVerse official blog, 2026-12-25: Versal is released in 4B, 9B and 16B configurations with open weights and a free API supporting over 40 robot embodiments; the open corpus spans 21,446 hours before cleaning and 11,521 hours after cleaning.",
    "LatentVerse official blog, 2026-12-25: zero-shot on 22 real tasks, Versal scores 92.7% on YAM, 50.9% on Tianji and 54.1% on LimX; the two unseen-robot average is 52.5% versus 33.4% for Poke Aurora, a 19.1-point lead.",
    "LatentVerse official blog and Machine Heart, 2026-12-25: on 30 fine-grained steering trials across a bottle, cup and lantern, Versal succeeds 28 times, or 93.3%, versus 53.3% for Poke Aurora and 46.7% for Dream-1.",
    "LatentVerse official blog, 2026-12-25: paired with GPT-6.3-Astra on 42 RoboDojo tasks and 126 episodes, success rises from 35.7% to 40.5%, VLM calls fall from 40.3 to 25.3 per run, and average simulation time drops from 205.0s to 146.6s.",
  ],
  hashtags: ["#chinaai", "#ainews", "#aivideo", "#robotics"],
  acronymExemptions: ["AI", "GPT", "VERSAL", "LATENTVERSE", "POKE", "AURORA", "ASTRA"],
};