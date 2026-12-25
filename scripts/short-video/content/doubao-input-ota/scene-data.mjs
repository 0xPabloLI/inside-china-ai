// Doubao Input Method OTA. The spine is three voice upgrades, then the flow
// fixes that remove app-switching from dictation. Official product-UI
// illustrations carry the cut; Chinese UI stays as product evidence and the
// English voiceover and overlays carry every claim.

import { meta } from "./meta.mjs";

const OFFICIAL_PAGE = "https://shurufa.doubao.com/pc";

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
      type: "image",
      path: "assets/voice-demo.png",
      source:
        "Doubao Input Method official product page voice demo: mixed Chinese-English sample '帮我 update 一下 meeting notes', 1156x1310, retrieved 2026-12-26",
      sourceUrl: OFFICIAL_PAGE,
      sourceLang: "zh",
      onScreenLanguage: "zh",
      textKind: "product",
      fit: "contain",
      fullWidth: true,
      fill: "flat",
      animation: "ken-burns",
    },
    voiceover:
      "Doubao's input method just got three upgrades: whisper voice, mixed Chinese and English, and offline mode.",
    texts: {
      badge: "CHINA AI · INPUT",
      subject: "DOUBAO INPUT",
      bigNumber: "3",
    },
  },
  {
    id: 2,
    name: "quiet-offline",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "T",
    retentionMechanism: "open-loop",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "image",
      path: "assets/full.png",
      source:
        "Doubao Input Method official product page single-click voice mode illustration, 1902x2144, retrieved 2026-12-26",
      sourceUrl: OFFICIAL_PAGE,
      sourceLang: "zh",
      onScreenLanguage: "zh",
      textKind: "product",
      fit: "contain",
      fill: "flat",
      animation: "ken-burns",
    },
    voiceover:
      "QuantumBit reported the update handles quiet desk speech and dialects, while a new offline voice model keeps dictation working without a signal.",
    texts: {
      company: "VOICE INPUT",
      result: "QUIET + OFFLINE",
    },
  },
  {
    id: 3,
    name: "organized-typing",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "peak",
    narrativeRole: "A",
    retentionMechanism: "pattern-interrupt",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "image",
      path: "assets/organize-phone.png",
      source:
        "Doubao Input Method official product page text-organizing input panel illustration, 1331x1522, retrieved 2026-12-26",
      sourceUrl: OFFICIAL_PAGE,
      sourceLang: "zh",
      onScreenLanguage: "zh",
      textKind: "product",
      fit: "contain",
      fill: "flat",
      animation: "ken-burns",
    },
    voiceover:
      "QuantumBit said long voice notes are cleaned into paragraphs, and typing now mixes Chinese and English in one line.",
    texts: {
      company: "SMART TYPING",
      result: "MIXED + ORGANIZED",
    },
  },
  {
    id: 4,
    name: "no-jump-flow",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "A",
    retentionMechanism: "loop-closure",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "image",
      path: "assets/desktop-demo.png",
      source:
        "Doubao Input Method official product page desktop document and cross-device paste illustration, 3408x1792, retrieved 2026-12-26",
      sourceUrl: OFFICIAL_PAGE,
      sourceLang: "zh",
      onScreenLanguage: "zh",
      textKind: "product",
      fit: "contain",
      fill: "flat",
      animation: "ken-burns",
    },
    voiceover:
      "On iPhone, voice input no longer jumps screens. On a computer, switching windows does not interrupt, and your word list syncs across devices.",
    texts: {
      company: "ACROSS DEVICES",
      result: "NO-JUMP VOICE",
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
      "It runs on iPhone, Android, HarmonyOS, Mac and Windows. Follow China AI News.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "DOUBAO INPUT METHOD",
      action: "FOLLOW FOR MORE",
      topic: "5 PLATFORMS",
    },
  },
];

export const metadata = {
  title: meta.title,
  videoFit: 3,
  format: "explainer",
  description:
    "Doubao's input method adds whisper voice, mixed Chinese-English, offline dictation and a no-jump voice mode on iPhone.\n\nIt also cleans long voice notes into paragraphs and syncs personal vocabulary across iPhone, Android, HarmonyOS, Mac and Windows.",
  commentHook: "Would whisper mode make voice dictation usable in an open office?",
  trendingChecked: true,
  sources: [
    "https://www.qbitai.com/2026/12/519374.html",
    "https://shurufa.doubao.com/pc",
  ],
};