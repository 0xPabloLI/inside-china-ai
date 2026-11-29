export const meta = {
  article: "capcut-hub-music-hackathon",
  subject: "capcut",
  pipelineId: "capcut-hub-music-hackathon",
  title: "CapCut Put AI Music Videos on a Live Stage in Three Hours",
  renderer: "remotion",
  createdAt: "2026-11-23",
  // Measured from content/capcut-hub-music-hackathon/assets/ on 2026-11-23:
  // 5 usable stills plus the 8s award-winning demo (1280x720).
  videoFit: 3,
  videoFitFormat: "demo-led",
  demoRequired: true,
  demoCuts: {
    1: {
      source: "scripts/short-video/output/external-demos/capcut-wasiyou-full-with-audio.mp4",
      sourceDurationSec: 292.79,
      startSec: 34,
      endSec: 42,
      why: "34–42s 是整幅树与文字排版的稳定镜头，原声完整；0–8s 只是片头虚影与灰雾，不能当作品 Demo。成片 hook 从 2s 起播（跳过片头灰雾），用动态素材开场。",
      audio: "source",
      derivedAsset: "assets/capcut-winner-demo-with-audio.mp4",
    },
  },
  assetReady: 1,
  videoFitHook:
    "An award-winning AI music visual opens the film with 3 HRS; the live stage and 20+ creator teams land in scene two.",
  videoFitEvidence:
    "assets/capcut-stage.jpg 1080x656; assets/capcut-group.jpg 1440x960; assets/capcut-work.jpg 1080x598; assets/capcut-kawa.jpg 1080x704; assets/capcut-roundtable.jpg 1080x656; assets/capcut-winner-demo.mp4 1280x720 8s (award-winning Was I You, Were You Me). Hook opens with the award-winning demo (scene 1); the live stage still supports the setup and winners scenes.",
  storySpine: {
    phenomenon:
      "CapCut Hub and WaytoAGI / ACE-CON ran the first AI x music visual hackathon in Beijing on November 20 and 21. More than 20 creator teams had a few hours to build music videos and live stage visuals for real bands; some work ran on the main stage that night.",
    caveat:
      "The event proves a production path, not a finished art form. The roundtable said the hard parts remain music sync, a coherent story and human taste; the tool only removes the technical barrier.",
    storyType: "event",
  },
  topics: ["china-ai", "capcut", "jianying", "ai-music-video", "hackathon", "live-visuals"],
  keyEntities: {
    companies: ["capcut", "waytoagi", "ace-con"],
    people: [],
    models: ["seedance-2-5"],
  },
  dataPoints: [
    "QbitAI, 2026-11-21: CapCut ran an AI x music visual hackathon with real bands and real songs; creators used CapCut Hub to make MV and live stage visuals in a few hours.",
    "QbitAI: the event had more than 20 creator teams across four tracks: guofeng, sensory sound, Mandopop and rock.",
    "QbitAI: the four track winners were Xu Heng's team, Rudy, Shibuya Gal and Oli666.",
    "QbitAI: CapCut Hub supports 4K output, enough for the event's main stage screen.",
    "QbitAI: the roundtable included WaytoAGI founder AJ, White Paper band vocalist Liu Jiahui, Berlin Story guitarist OD and Communication University of China professor Ai Shengying; they said music sync, story and taste still matter most.",
    "Official Douyin event page: the event ran November 20-21 at the Beijing National Convention Center; WaytoAGI and ACE-CON co-founded it, CapCut Hub was the exclusive tool.",
  ],
  audio: { mode: "bed" },
  hashtags: ["#chinaai", "#capcut", "#aivideo", "#aimusicvideo", "#hackathon"],
};
