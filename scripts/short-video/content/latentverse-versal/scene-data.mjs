// LatentVerse Versal. The spine is one claim: a single open robot policy that
// follows fine language and transfers to robots it never trained on. Four
// silent official demo clips carry the visual proof; the last card closes on
// the open weights and free API. All scores are company-reported benchmarks.

import { meta } from "./meta.mjs";

const DEMO_SOURCE_URL = "https://latentversetech.com/blog/versal.html";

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
      path: "assets/bottle-cap.mp4",
      source:
        "LatentVerse official Versal blog, steering demo: grasp the cap of the square water bottle, 1920x1080, 4.77s, silent, downloaded 2026-12-26",
      sourceUrl: DEMO_SOURCE_URL,
      sourceLang: "en",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fullWidth: true,
      fill: "flat",
      animation: "none",
      audioMode: "silent-by-design",
      videoStartOffsetMs: 0,
    },
    voiceover:
      "LatentVerse just open-sourced a robot model that beats Poke Aurora by 19.1 points on unseen robots.",
    texts: {
      badge: "CHINA AI · LATENTVERSE",
      subject: "VERSAL",
      bigNumber: "19.1",
    },
  },
  {
    id: 2,
    name: "steering",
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
      path: "assets/cup-handle.mp4",
      source:
        "LatentVerse official Versal blog, steering demo: grasp the cup by its handle, 1920x1080, 5.37s, silent, downloaded 2026-12-26",
      sourceUrl: DEMO_SOURCE_URL,
      sourceLang: "en",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fill: "flat",
      animation: "none",
      audioMode: "silent-by-design",
      videoStartOffsetMs: 0,
    },
    textSafe: {
      rect: { x: 0, y: 0.45, width: 1, height: 0.3 },
      source: "manual",
    },
    voiceover:
      "Ask for the cup's handle, not its body, and the gripper obeys. LatentVerse reported ninety-three point three percent on steering tests.",
    texts: {
      company: "VERSAL",
      result: "93.3% STEERING",
    },
  },
  {
    id: 3,
    name: "unseen-robots",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "peak",
    narrativeRole: "A",
    retentionMechanism: "data",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "video",
      path: "assets/lantern-upright.mp4",
      source:
        "LatentVerse official Versal blog, steering demo: place the red lantern upright instead of flat, 1260x1080, 5.85s, silent, downloaded 2026-12-26",
      sourceUrl: DEMO_SOURCE_URL,
      sourceLang: "en",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fill: "flat",
      animation: "none",
      audioMode: "silent-by-design",
      videoStartOffsetMs: 0,
    },
    textSafe: {
      rect: { x: 0, y: 0.45, width: 1, height: 0.3 },
      source: "manual",
    },
    voiceover:
      "Say upright, and the lantern stays upright, not flat. LatentVerse said it averaged fifty-two point five percent on two unseen robots.",
    texts: {
      company: "UNSEEN ROBOTS",
      result: "52.5% ZERO-SHOT",
    },
  },
  {
    id: 4,
    name: "agentic-desk",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "A",
    retentionMechanism: "loop-closure",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "video",
      path: "assets/desk-tidy.mp4",
      source:
        "LatentVerse official Versal blog, GPT-6.3-Astra + Versal agentic desk-tidying demo, 10-second window (00:05-00:15) cut from the 131.8s 1920x1080 silent clip, downloaded 2026-12-26",
      sourceUrl: DEMO_SOURCE_URL,
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "ui",
      fit: "contain",
      fill: "flat",
      animation: "none",
      audioMode: "silent-by-design",
      videoStartOffsetMs: 0,
    },
    textSafe: {
      rect: { x: 0, y: 0.45, width: 1, height: 0.3 },
      source: "manual",
    },
    voiceover:
      "With GPT-6.3-Astra, Versal cut model calls by thirty-seven percent, and lifted success on forty-two long tasks to forty point five percent.",
    texts: {
      company: "WITH GPT-6.3-ASTRA",
      result: "37% FEWER CALLS",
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
      "Three open models, including a four-billion version running at seventeen hertz, are out now. Follow China AI News.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "VERSAL · OPEN WEIGHTS",
      action: "FOLLOW FOR MORE",
      topic: "LATENTVERSE",
    },
  },
];

export const metadata = {
  title: meta.title,
  videoFit: 5,
  format: "demo-led",
  description:
    "LatentVerse released Versal, an open robot action model trained on public robot data.\n\nIt scored 52.5% zero-shot on two unseen robots, 19.1 points ahead of Poke Aurora, and follows fine-grained language steering 93.3% of the time.",
  commentHook: "Can one open robot policy steer by language across robots it never trained on?",
  trendingChecked: true,
  sources: [
    "https://latentversetech.com/blog/versal.html",
    "https://news.qq.com/rain/a/20261225A096PX00",
    "https://github.com/LatentVerseTech/Versal",
  ],
};