// Tencent Hy Image 3.5 (Dec 17 2026). Stills-only explainer:
// the official launch banner opens the hook, the face sample covers the 2K
// and multi-reference spec, a native chart shows the internal blind-test gains
// at the peak, the transparent poster shows layered output, then CTA.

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
      path: "assets/hero-banner.jpg",
      source:
        "Tencent Hy AI Studio official Hy Image 3.5 launch banner with generated image collage (2387x1334)",
      sourceUrl: "https://aistudio.tencent.com/modelSquare/home/list?modelKey=Multimodal",
      sourceLang: "zh",
      onScreenLanguage: "en",
      textKind: "product",
      fit: "contain",
      fullWidth: true,
      cropFocus: { x: 0.5, y: 0.5 },
      animation: "ken-burns",
      upscale: false,
    },
    voiceover:
      "Tencent's Hy Image 3.5 beats its preview by more than 30 percent in internal blind tests.",
    texts: {
      badge: "CHINA AI · IMAGE MODEL",
      subject: "TENCENT HY IMAGE 3.5",
      bigNumber: "+30%",
    },
  },
  {
    id: 2,
    name: "specs",
    visualType: "narrative",
    layout: "media-bottom-bar",
    arcRole: "initial",
    narrativeRole: "T",
    retentionMechanism: "open-loop",
    mediaStrategy: "asset",
    mediaRole: "background",
    textPlacement: "outside-media",
    media: {
      type: "image",
      path: "assets/sample-face.jpg",
      source:
        "Tencent Hy Image 3.5 official sample still from Tencent QQ article: close-up portrait of a woman in sunlight (1000x667)",
      sourceUrl: "https://news.qq.com/rain/a/20261217A076VO00",
      sourceLang: "zh",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      animation: "ken-burns",
      upscale: false,
    },
    voiceover:
      "Tencent said the model handles text-to-image and image-to-image with up to five reference images at 2K.",
    texts: {
      company: "TENCENT HY IMAGE 3.5",
      action: "5 REFERENCES · 2K",
      result: "TEXT + IMAGE EDIT",
    },
  },
  {
    id: 3,
    name: "blind-test",
    visualType: "data",
    layout: "chart",
    arcRole: "peak",
    narrativeRole: "A",
    retentionMechanism: "data",
    media: null,
    voiceover:
      "Internal tests show a 27 percent image-to-image gain and a 50 percent multi-turn consistency gain.",
    texts: {
      label: "VS PREVIEW · BLIND TEST",
      subtext: "UP TO +50% · OVERALL +30%",
      source: "TENCENT OFFICIAL · DEC 17 2026",
    },
    info: {
      relationship: "magnitude",
      chart: "bar",
      data: [
        { label: "Text-to-image", value: 20 },
        { label: "Image-to-image", value: 27 },
        { label: "Multi-turn", value: 50 },
      ],
      unit: "percent",
      baseline: 0,
      sort: "none",
      highlight: "Multi-turn",
    },
  },
  {
    id: 4,
    name: "layers",
    visualType: "narrative",
    layout: "media-bottom-bar",
    arcRole: "initial",
    narrativeRole: "A",
    retentionMechanism: "loop-closure",
    mediaStrategy: "asset",
    mediaRole: "background",
    textPlacement: "outside-media",
    media: {
      type: "image",
      path: "assets/sample-transparent-poster.jpg",
      source:
        "Tencent Hy Image 3.5 official transparent-layer sample: black mascot on transparent background beside an English cowboy poster (960x597)",
      sourceUrl: "https://news.qq.com/rain/a/20261217A076VO00",
      sourceLang: "zh",
      onScreenLanguage: "en",
      textKind: "product",
      fit: "contain",
      animation: "ken-burns",
      upscale: false,
    },
    voiceover:
      "Tencent announced transparent layers, grouped image sets, and edits from boxes, brush strokes or arrows.",
    texts: {
      company: "TRANSPARENT LAYERS",
      action: "GROUPED SETS",
      result: "VISUAL POINTING",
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
      "A 2K image costs about three cents on the API. Follow China AI News for the next China image model.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "HY IMAGE 3.5 · 3 CENTS",
      action: "FOLLOW FOR MORE",
      topic: "TENCENT HY IMAGE 3.5",
    },
  },
];

export const metadata = {
  title: "Tencent Hy Image 3.5 Beats Its Preview by More Than 30% in Blind Tests",
  videoFit: 3,
  format: "explainer",
  description:
    "Tencent's Hy Image 3.5 beats its preview by more than 30% in internal blind tests.\n\nIt adds transparent layers, visual pointing and up to five references, with 2K images at about three cents each.",
  commentHook: "Is a three-cent 2K image the price that pushes AI image models into every app?",
  trendingChecked: true,
  sources: [
    "https://news.qq.com/rain/a/20261217A076VO00",
    "https://www.qbitai.com/2026/12/517675.html",
  ],
};
