// Meituan Xiaomei. The spine is a personal agent that moves from memory to
// execution, with the AI wallet as the built-in limit. Four cropped or official
// product images carry the cut; the Chinese pixels stay as product evidence and
// the English voiceover and overlays carry the story.

import { meta } from "./meta.mjs";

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
      path: "assets/brand-hero.png",
      source:
        "Meituan newsroom official Xiaomei launch card: Xiaomei, Meituan's AI assistant, 974x730, published 2026-12-21",
      sourceUrl: "https://www.meituan.com/news/NN26122228200276X",
      sourceLang: "zh",
      onScreenLanguage: "zh",
      textKind: "product",
      fit: "contain",
      fullWidth: true,
      fill: "flat",
      animation: "ken-burns",
    },
    voiceover:
      "Meituan's new assistant can order dinner during a call, with an AI wallet capped at about seventy dollars.",
    texts: {
      badge: "CHINA AI · AGENTS",
      subject: "XIAOMEI",
      bigNumber: "$70",
    },
  },
  {
    id: 2,
    name: "memory",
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
      path: "assets/memory-card.jpg",
      source:
        "Meituan official launch poster showing Xiaomei's memory card, published by ifeng Tech 2026-12-21; cropped to the phone memory card, Chinese product UI retained as evidence",
      sourceUrl: "https://tech.ifeng.com/c/8z2Db6qktcl",
      sourceLang: "zh",
      onScreenLanguage: "zh",
      textKind: "product",
      fit: "contain",
      fill: "flat",
      animation: "ken-burns",
    },
    voiceover:
      "Meituan said Xiaomei is built around long-term memory, and can connect your calendar, email and health data one permission at a time.",
    texts: {
      company: "MEITUAN",
      result: "MEMORY + ACCESS",
    },
  },
  {
    id: 3,
    name: "live-call",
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
      path: "assets/call-ui.jpg",
      source:
        "Tencent MyApp official Xiaomei listing screenshot: live voice-call screen with the yellow avatar, cropped below the promotional headline, retrieved 2026-12-26",
      sourceUrl: "https://sj.qq.com/appdetail/com.meituan.android.beam",
      sourceLang: "zh",
      onScreenLanguage: "zh",
      textKind: "product",
      fit: "contain",
      fill: "flat",
      animation: "ken-burns",
    },
    voiceover:
      "It links delivery, groceries, pharmacy, rides and restaurant bookings, and can keep ordering while you talk on a live call.",
    texts: {
      company: "LIVE VOICE CALL",
      result: "VOICE ORDERING",
    },
  },
  {
    id: 4,
    name: "ai-wallet",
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
      path: "assets/capabilities-wallet.jpg",
      source:
        "Tencent MyApp official Xiaomei listing screenshot: memory and AI wallet balance, cropped below the promotional headline and above the capabilities cards to keep the subtitle lane clear, retrieved 2026-12-26",
      sourceUrl: "https://sj.qq.com/appdetail/com.meituan.android.beam",
      sourceLang: "zh",
      onScreenLanguage: "zh",
      textKind: "product",
      fit: "contain",
      fill: "flat",
      animation: "ken-burns",
    },
    voiceover:
      "Meituan said its AI wallet is a separate account with custom limits. Over-budget purchases need confirmation, and password-free payment is off by default.",
    texts: {
      company: "AI WALLET",
      result: "$70 CAP",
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
      "Xiaomei is free on iPhone and Android. Follow China AI News for more China AI updates.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "MEITUAN XIAOMEI",
      action: "FOLLOW FOR MORE",
      topic: "IPHONE + ANDROID",
    },
  },
];

export const metadata = {
  title: meta.title,
  videoFit: 3,
  format: "explainer",
  description:
    "Meituan launched Xiaomei, a Personal Agent that orders over live voice calls, remembers routines and caps its AI wallet at about $70.\n\nIts wallet has custom limits, over-budget confirmation and password-free payment off by default.",
  commentHook: "Would you let a super-app agent spend your money with a capped wallet?",
  trendingChecked: true,
  sources: [
    "https://www.meituan.com/news/NN26122228200276X",
    "https://tech.ifeng.com/c/8z2Db6qktcl",
    "https://sj.qq.com/appdetail/com.meituan.android.beam",
  ],
};