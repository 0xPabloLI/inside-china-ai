export const meta = {
  article: "qwen-svg",
  subject: "qwen",
  pipelineId: "qwen-svg",
  title: "Qwen-SVG: One SVG File Draws, Moves, Writes, and Speaks",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason:
      "The official demo clips are treated as visual evidence; their source tracks are muted so the English voiceover stays clean, and no BGM is added in Stage 4",
  },
  createdAt: "2026-12-13",
  scenePlan: {
    minScenes: 6,
    maxScenes: 6,
    maxVoiceoverWords: 100,
    maxDurationSec: 43,
    reason:
      "Six scenes are needed to show all four modalities plus the hook and CTA; the measured cut is 41.6s with a 38.4s voiceover, inside a 43s cap.",
  },
  videoFit: 5,
  videoFitFormat: "demo-led",
  assetReady: 1,
  videoFitHook:
    "The official 4.4-second tea scene opens on a moving cartoon whose motion, subtitles, and voice all come from one SVG file.",
  assetOrderReason:
    "The tea scene opens because it is the only official clip that carries all four modalities in one frame: picture, motion, subtitle, and a real audio track. The butterfly clip has higher frame-to-frame motion but shows only CodeVideo, so it cannot establish the four-modality claim in the first two seconds.",
  videoFitEvidence:
    "assets/01doreamen.mp4 1920x1080 4.4s official Qwen-SVG tea-scene render with a real AAC track; assets/03butterfly.mp4 1316x720 5.0s official CodeVideo butterfly animation; assets/hope-card.mp4 1080x650 6.0s official CodeLanguage code-plus-calligraphy crop; assets/codeaudio-pan8.mp4 1080x650 8.0s official CodeAudio code-to-waveform pan; assets/keyframe-corridor.png 1600x900 official keyframe diagram",
  storySpine: {
    phenomenon:
      "Alibaba's Qwen team published Qwen-SVG on December 10, 2026. The research model writes images, motion, text, and audio as one SVG document: paths and gradients for appearance, keyframes for motion, text and stroke paths for language, and quantized cosine coefficients for audio. The official tea scene runs 4.4 seconds; the blog says 107 lines of code reconstruct 73,168 audio samples, and the technical report demonstrates nine tasks.",
    caveat:
      "Qwen-SVG is a research demo, not a shipped product. Nine tasks are paper demonstrations, not an independent benchmark. The official conclusion says SVG still cannot capture the full complexity of the real world. The Doraemon demo is an official research sample; character rights remain with the original owners.",
    storyType: "research-release",
  },
  topics: ["china-ai", "generative-ai", "multimodal", "qwen", "svg", "alibaba"],
  keyEntities: {
    companies: ["alibaba", "qwen"],
    people: [],
    models: ["qwen-svg"],
  },
  dataPoints: [
    "Qwen official blog, 2026-12-10: the 4.4-second tea scene uses CodeImage, CodeVideo, CodeLanguage, and CodeAudio inside one SVG file.",
    "Qwen official blog, 2026-12-10: 107 lines of code reconstruct 73,168 audio samples; a JavaScript decoder rebuilds the waveform from quantized cosine coefficients.",
    "Qwen-SVG technical report arXiv:2612.15631v1, 2026-12-09: nine tasks demonstrate a common code-generation formulation for unified multimodal generation.",
    "Qwen official blog, 2026-12-10: the model writes images and videos with SVG paths, gradients, and animateTransform keyframes; language with text and stroke paths; audio with cosine coefficients and band energies.",
    "Qwen official blog conclusion: SVG cannot yet capture the full complexity of the real world; the work is an initial exploration.",
  ],
  hashtags: ["#chinaai", "#qwen", "#chinatech", "#ai"],
};
