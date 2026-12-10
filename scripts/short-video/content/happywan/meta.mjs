export const meta = {
  article: "happywan",
  subject: "alibaba",
  pipelineId: "happywan",
  title: "Alibaba's HappyWan Sells a 45-Second Scene, Not a Shot",
  renderer: "remotion",
  createdAt: "2026-12-09",
  // Measured from content/happywan/assets on 2026-12-09:
  // 4 motion clips (three 10.01s official demo reels, one 169.76s launch film),
  // 1 official launch poster, 1 Alibaba HQ still, 1 official site capture.
  // Demo-led: the first 10-second reel opens the film after a 3s offset.
  videoFit: 5,
  videoFitFormat: "demo-led",
  videoFitHook:
    "A truck backs into a city street and spills a wave of candy; a woman answers a phone inside the spill.",
  videoFitEvidence:
    "assets/happywan-truck-candy.mp4 10.01s 1080x1080; assets/happywan-winter.mp4 10.01s 1080x1080; assets/happywan-intimate.mp4 10.01s 1080x1080; assets/happywan-launch-film.mp4 169.76s 1920x1080; assets/happywan-launch-poster.jpg 700x271; assets/alibaba-hq.jpg 1080x719; official site capture 1280x900. No standalone 45s demo file; the 10s reels are official site samples.",
  assetReady: 1,
  storySpine: {
    phenomenon:
      "Alibaba launched HappyWan on 2026-12-08. The model comes from the Alibaba Token Hub (ATH) multimodal lab, led by Zheng Bo, and combines the Wan and HappyHorse teams. It generates a single clip up to 45 seconds and accepts up to 70 references: 50 images, 10 video clips and 10 audio tracks. API list prices are 0.3, 0.6 and 1.2 yuan per second at 480p, 720p and 1080p, so a 45-second 480p generation is about 13.5 yuan. ByteDance's Jianying, CapCut, Dreamina and Jimeng have also listed HappyWan, at roughly one third of Seedance 2.5's price.",
    caveat:
      "Alibaba's own launch notes say character blocking and camera movement still need work. Third-party tests report that complex fights and prompts with more than 30 reference assets can drift. A 45-second generation is one continuous output, not a guarantee that every second is usable, and it is not the longest total duration in the market: Veo 3.1 can extend to 148 seconds and Kling can be extended to two minutes. API concurrency is 5 with a queue of 500.",
    storyType: "release",
  },
  topics: [
    "china-ai",
    "alibaba",
    "happywan",
    "video-generation",
    "multimodal",
    "bytedance",
    "pricing",
  ],
  keyEntities: {
    people: ["Zheng Bo"],
    companies: ["alibaba", "happywan", "bytedance", "seedance", "kling", "google"],
    models: ["happywan", "seedance-2.5", "kling-4.0", "veo-3.1", "wan-3.0"],
  },
  dataPoints: [
    "Official HappyWan site, 2026-12-08: single generation up to 45 seconds; up to 50 image references, 10 video references and 10 audio references.",
    "Official HappyWan site copy: 45-second direct output with up to 70 reference assets, precise control, realistic texture and multiple styles.",
    "QbitAI, 2026-12-08: HappyWan combines Alibaba's Wan and HappyHorse teams under the Alibaba Token Hub (ATH) multimodal lab, led by Zheng Bo.",
    "36Kr, 2026-12-08: API list price is 0.3 yuan per second at 480p, 0.6 at 720p and 1.2 at 1080p; a 45-second 480p clip costs about 13.5 yuan.",
    "36Kr price table, 2026-12-08: Seedance 2.5 lists 0.67, 1.51 and 3.74 yuan per second; Kling 3.0 lists 0.9, 1.2 and 3.0; Veo 3.1 lists about 2.8 yuan per second and generates 8 seconds per call.",
    "36Kr, 2026-12-08: ByteDance's Jianying, CapCut, Dreamina and Jimeng have listed HappyWan; the report puts its price at about one third of Seedance 2.5.",
    "36Kr, 2026-12-08: Alibaba's launch notes acknowledge room to improve spatial consistency and character blocking; third-party tests report drift in complex fights and with more than 30 reference assets; API concurrency is 5 and queue is 500.",
  ],
  audio: {
    mode: "voice-only",
    reason: "Demo-led pack with no cleared source audio; no BGM per user default.",
  },
  hashtags: ["#chinaai", "#alibaba", "#happywan", "#aivideo", "#technews"],
};
