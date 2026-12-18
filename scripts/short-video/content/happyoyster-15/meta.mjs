export const meta = {
  article: "happyoyster-15-2026-12-15",
  subject: "alibaba-happyoyster-15-world-model",
  pipelineId: "happyoyster-15",
  title: "Alibaba's HappyOyster 1.5 World Model Lets You Rewrite the Scene by Typing",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason:
      "Demo-led cut: the five official gallery clips are muted under the voiceover (their source tracks are ambient or near-silent); the English voiceover carries the track and no BGM is added in Stage 4",
  },
  createdAt: "2026-12-17",
  scenePlan: {
    minScenes: 6,
    maxScenes: 6,
    maxVoiceoverWords: 100,
    maxDurationSec: 46,
    reason:
      "Six scenes cover the official event-instruction clip hook, the Dec 15 launch and 0.5s controls, the official text-command scene switch, the 3+ minute 720p run as the peak, the porcelain-deer spatial-memory demo, and the CTA. The script is 97 words, so a 46s cap leaves room for TTS pauses without padding the story.",
  },
  videoFit: 5,
  videoFitFormat: "demo-led",
  assetReady: 1,
  videoFitHook:
    "The official 'Real-time Event Instructions' clip opens the hook at its 2s offset: the prompt bar appears and a white horse bursts through the cathedral window inside the 5.7s window, putting 'the scene rewrites as you type' on screen before the voiceover finishes.",
  videoFitEvidence:
    "assets/event-instructions.mp4 1280x720 14.6s official gallery clip 'Real-time Event Instructions' (2-7.7s used); assets/jaguar.mp4 1280x720 54.7s official gallery clip 'Photorealism' (1-7s used, scene 2; includes the WASD/arrow control UI); assets/scene-switch.mp4 1280x720 99.0s official gallery clip 'Scene Switching' (8-13.7s used); assets/sunken-reef.mp4 1280x720 98.9s official gallery clip 'Long-Horizon Visual Stability' (opening 6.8s used); assets/porcelain-dawn.mp4 1280x720 52.2s official gallery clip 'Environmental Realism' (opening 6.3s used); plus stills cat-text.png 1000x555, cover.png 1047x589, room.png 724x402, underwater.png 728x404, owl.png 714x396, fox.png 730x406",
  assetOrderReason:
    "The event-instruction clip opens because it shows the typed command and the horse bursting in within the first three seconds — the strongest visible proof that the model rewrites as you type. The jaguar clip (carrying the same WASD/arrow control UI) and the text-command scene-switch clip establish the control claims, the long-horizon shipwreck clip carries the 3+ minute run peak, and the porcelain-deer clip backs spatial memory before the CTA.",
  storySpine: {
    phenomenon:
      "On 2026-12-15 Alibaba's ATH unit launched HappyOyster 1.5 (快乐生蚝 1.5), a real-time world model that adds real-time text instruction control on top of movement and camera control: a text instruction gets a picture response in about 1 second, and movement or camera commands in about 0.5 seconds, which the company compares with Genie 4. It supports text, image and voice input; generates 3+ minutes of 720p video in one continuous run with audio and picture together; introduces a 3D-enhanced spatial-temporal memory that anchors scene layout and objects in one 3D coordinate system so layout and characters hold when the camera turns back; and was trained on its own generated frames to reduce flicker and texture drift. Examples in the official illustrations: turn the snow ahead into desert, drop a bagel from the sky, make fish appear in the water. The site offers 200 free credits for new users and daily first login, and the API is said to support up to 10 minutes per continuous session.",
    caveat:
      "The 1s / 0.5s response, 3+ minutes and 720p figures are Alibaba's own claims; the Genie 4 comparison is the company's. The launch illustrations and the five official gallery clips are curated official demos at 640x356 (resampled 2x to 1280x720), not independent tests. The 200 credits and 10-minute API session limit are from the Quantum Bit report of Dec 15. The model costs credits to use, so no independent test was run for this video.",
    storyType: "explainer",
  },
  topics: ["china-ai", "world-model", "alibaba", "video-generation"],
  keyEntities: {
    companies: ["alibaba"],
    people: [],
    models: ["happyoyster-1.5"],
  },
  dataPoints: [
    "Quantum Bit, 2026-12-15: Alibaba released HappyOyster 1.5 (快乐生蚝 1.5); the new version improves real-time video quality and motion and long-horizon spatial memory, and adds real-time text instruction: picture responds in about 1 second, character movement and camera control commands about 0.5 seconds, comparable to Genie 4.",
    "Quantum Bit, 2026-12-15: HappyOyster 1.5 supports text, image and voice input; can generate 3+ minutes of 720p video in one continuous run, with audio and picture together.",
    "Quantum Bit, 2026-12-15: 3D-enhanced spatial-temporal memory anchors scene structure, objects and spatial relations from different viewpoints in the same 3D coordinate system; trained to continue from its own generated frames to correct drift and suppress flicker and texture drift.",
    "Quantum Bit, 2026-12-15: example instructions include '从天上掉下一个贝果', '水中出现鱼', '伸手接住同伴抛来的钥匙', '将前方的雪地变成沙漠'; without a new instruction the characters continue and the scene advances on its own; new users and daily first login get 200 free credits on happyoyster.cn; the HappyOyster 1.5 API will support up to 10 minutes per continuous session.",
    "IT之家 / Sina, 2026-12-15: Alibaba ATH announced HappyOyster 1.5; the official position is 'the world's first proactive, real-time interactive open world model'; 1.0 launched in April 2026 from the ATH innovation unit, same team as HappyHorse; playable on happyoyster.cn.",
    "Sina / IT之家, 2026-12-15: resolution raised to 720p, continuous generation 3+ minutes; real-time text instruction added on top of movement and camera control; response 'as fast as 1 second' per the company.",
    "HappyOyster official site gallery, captured 2026-12-18 (media URLs read from the public page JS bundle): five official demo clips — jaguar 0:54 (Photorealism), sunkenReef 1:38 (Long-Horizon Visual Stability), sceneSwitch 1:39 (Scene Switching), eventInstructions 0:14 (Real-time Event Instructions), porcelainDawn 0:52 (Environmental Realism); all 640x356 with audio (resampled 2x to 1280x720 for the pack). Prompt examples in the clips include 'switch the live scene to a sunny beach with a deep blue sea and white sand' and 'a white horse smashes through the window on the left and bursts inside'.",
    "Re-check 2026-12-18 after fixing official-media-probe to scan HTML-declared JS bundles: topic-selection entry (2026-12-16/17) had recorded static probe 0 candidates and videoFit 3 / explainer; the live site now probes 10 official demo candidates (5 full clips + 5 previews), videoFit re-measured 5 / demo-led, and this pack is re-cut with all five official clips (every non-CTA scene is a motion clip).",
  ],
  hashtags: ["#chinaai", "#ai", "#alibaba", "#worldmodel", "#ainews"],
};
