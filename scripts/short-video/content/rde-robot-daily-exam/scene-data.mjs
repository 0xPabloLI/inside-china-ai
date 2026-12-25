// Robot Daily Exam (Dec 18 2026). Demo-led cut: four official 4:5 robot
// clips open the hook and carry the setup, a native chart lands the score gap
// at the peak, and a fifth clip closes the evidence before the CTA.

export const scenes = [
  {
    id: 1,
    name: "hook",
    visualType: "hook",
    layout: "media-led",
    hookFamily: "result-first",
    arcRole: "establisher",
    narrativeRole: "S",
    retentionMechanism: "curiosity-gap",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "video",
      path: "assets/r1pro-hd.mp4",
      source:
        "Robot Daily Exam official Galaxea R1 Pro housework clip, robot-daily-exam.com, 960x1200 resampled 2x from the 480x600 official clip, captured 2026-12-20",
      sourceUrl: "https://www.robot-daily-exam.com",
      sourceLang: "en",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fullWidth: true,
      fill: "flat",
      animation: "none",
      audioMode: "silent-by-design",
      videoStartOffsetMs: 300,
    },
    voiceover:
      "Even GPT-6.3 Astra scored just 65.4 out of 100 on the Robot Daily Exam benchmark.",
    texts: {
      badge: "CHINA AI · ROBOT BENCHMARK",
      subject: "ROBOT DAILY EXAM",
      bigNumber: "65.4",
    },
  },
  {
    id: 2,
    name: "exam-format",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "T",
    retentionMechanism: "open-loop",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "video",
      path: "assets/vega1-hd.mp4",
      source:
        "Robot Daily Exam official Dexmate Vega-1 housework clip, robot-daily-exam.com, 960x1200 resampled 2x from the 480x600 official clip, captured 2026-12-20",
      sourceUrl: "https://www.robot-daily-exam.com",
      sourceLang: "en",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fill: "flat",
      animation: "none",
      audioMode: "silent-by-design",
      videoStartOffsetMs: 200,
    },
    textSafe: {
      rect: { x: 0, y: 0.45, width: 1, height: 0.3 },
      source: "manual",
    },
    voiceover:
      "Alibaba's Token Foundry, Tencent, and the University of Chinese Academy of Sciences built it. Six scenes, ten days each, no reset.",
    texts: {
      company: "CHINA AI BENCHMARK",
      result: "6 SCENES · 10 DAYS",
    },
  },
  {
    id: 3,
    name: "score-gap",
    visualType: "data",
    layout: "chart",
    arcRole: "peak",
    narrativeRole: "A",
    retentionMechanism: "data",
    media: null,
    voiceover:
      "According to the official leaderboard, GPT-6.3 Astra scores 65.4, and China's best, Kimi K3 point one Pro, scores 6.6 points.",
    texts: {
      label: "SCORE / 100 · MOTORS MODE",
      subtext: "GPT 65.4 · KIMI K3.1 PRO 6.6",
      source: "RDE LEADERBOARD · DEC 19 2026",
    },
    info: {
      relationship: "magnitude",
      chart: "bar",
      data: [
        { label: "GPT-6.3 Astra", value: 65.4 },
        { label: "GPT-6.2 Astra", value: 31.7 },
        { label: "GPT-6.2 Sol", value: 31.5 },
        { label: "Kimi K3.1 Pro", value: 6.6 },
        { label: "DeepSeek V4.1 Flash", value: 3.9 },
        { label: "Qwen4 Max", value: 3.6 },
      ],
      unit: "points",
      baseline: 0,
      sort: "none",
      highlight: "GPT-6.3 Astra",
    },
  },
  {
    id: 4,
    name: "hard-rule",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "A",
    retentionMechanism: "open-loop",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "video",
      path: "assets/mobile_aloha-hd.mp4",
      source:
        "Robot Daily Exam official Mobile ALOHA kitchen clip, robot-daily-exam.com, 960x1200 resampled 2x from the 480x600 official clip, captured 2026-12-20",
      sourceUrl: "https://www.robot-daily-exam.com",
      sourceLang: "en",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fill: "flat",
      animation: "none",
      audioMode: "silent-by-design",
      videoStartOffsetMs: 200,
    },
    textSafe: {
      rect: { x: 0, y: 0.45, width: 1, height: 0.3 },
      source: "manual",
    },
    voiceover:
      "Tencent said agents write their own code, and carry over only notes from the day before.",
    texts: {
      company: "FIVE ROBOT BODIES",
      result: "CODE + NOTES ONLY",
    },
  },
  {
    id: 5,
    name: "cta",
    visualType: "cta",
    layout: "hero-center",
    arcRole: "release",
    narrativeRole: "T-Tell",
    retentionMechanism: "loop-closure",
    media: null,
    voiceover:
      "Even the newest GPT model misses about a third of the job. Follow China AI News for benchmarks that matter.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "BEST SCORE: 65.4 / 100",
      action: "FOLLOW FOR MORE",
      topic: "ROBOT DAILY EXAM",
    },
  },
];

export const metadata = {
  title: "Robot Daily Exam: GPT-6.3 Astra Scores 65.4 Out of 100",
  videoFit: 5,
  format: "demo-led",
  description:
    "Even GPT-6.3 Astra scored just 65.4 out of 100 on Robot Daily Exam.\n\nAlibaba Token Foundry, Tencent and UCAS built a ten-day robot work test. The best Chinese model, Kimi K3.1 Pro, scored 6.6.",
  commentHook:
    "Is a ten-day no-reset robot exam the right test for agents, or too hard to be useful?",
  trendingChecked: true,
  sources: [
    "https://www.robot-daily-exam.com",
    "https://github.com/tapeo-ai/robot-daily-exam",
    "https://www.qbitai.com/2026/12/517841.html",
  ],
};
