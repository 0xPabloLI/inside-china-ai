// TacBPM (Dec 2026). Five-scene demo-led cut: the official real-hand
// faceted-block rotation opens the hook, the overview explains the tactile
// prior, a chart lands 70% versus 1%, the real arm-hand demo carries the
// twenty-hertz deployment, and the CTA closes on unseen shapes.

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
      path: "assets/tacbpm-multiface.mp4",
      source:
        "TacBPM official project-page real-hand demo, Sharpa W01 rotating a faceted block, 1280x720, 48.0s, no audio stream, captured 2026-12-22",
      sourceUrl: "https://tacbpm.github.io/",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "ui",
      fit: "contain",
      fullWidth: true,
      fill: "flat",
      animation: "none",
      audioMode: "silent-by-design",
      videoStartOffsetMs: 0,
    },
    voiceover:
      "A Chinese AI robotics team just taught a tactile hand to rotate five shapes, lifting success from one percent to seventy.",
    texts: {
      subject: "TACBPM",
      bigNumber: "70%",
    },
  },
  {
    id: 2,
    name: "tactile-prior",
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
      path: "assets/tacbpm-overview.mp4",
      source:
        "TacBPM official project-page overview video with English captions, 1920x1080, 71.7s, no audio stream, captured 2026-12-22",
      sourceUrl: "https://tacbpm.github.io/",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "slide",
      fit: "contain",
      fill: "flat",
      animation: "none",
      audioMode: "silent-by-design",
      videoStartOffsetMs: 0,
    },
    voiceover:
      "Sharpa Robotics said TacBPM distills simple sphere tasks into a tactile behavior prior that new policies reuse.",
    textSafe: {
      rect: { x: 0, y: 0.45, width: 1, height: 0.3 },
      source: "manual",
    },
    texts: {
      company: "CHINA AI · TACBPM",
      result: "TACTILE PRIOR",
    },
  },
  {
    id: 3,
    name: "shape-chart",
    visualType: "data",
    layout: "chart",
    arcRole: "peak",
    narrativeRole: "A",
    retentionMechanism: "data",
    media: null,
    voiceover:
      "Sharpa reported a shared policy hits seventy percent across five object geometries, while matched raw-action PPO stays near one percent.",
    texts: {
      label: "FIVE OBJECT GEOMETRIES",
      subtext: "TACBPM 70% · RAW PPO 1%",
      source: "SHARPA · DEC 2026",
    },
    info: {
      relationship: "magnitude",
      chart: "bar",
      data: [
        { label: "TacBPM", value: 70 },
        { label: "Raw-action PPO", value: 1 },
      ],
      unit: "percent",
      baseline: 0,
      sort: "none",
      highlight: "TacBPM",
    },
  },
  {
    id: 4,
    name: "real-arm",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "A",
    retentionMechanism: "data",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "video",
      path: "assets/tacbpm-arm-seq1.mp4",
      source:
        "TacBPM official project-page real arm-hand Grasp-to-AnyPose demo, Sharpa W01 on robot arm, 1280x720, 15.9s, no audio stream, captured 2026-12-22",
      sourceUrl: "https://tacbpm.github.io/",
      sourceLang: "en",
      onScreenLanguage: "en",
      textKind: "product",
      fit: "contain",
      fill: "flat",
      animation: "none",
      audioMode: "silent-by-design",
      videoStartOffsetMs: 0,
    },
    voiceover:
      "The real Sharpa hand runs at twenty hertz without external object tracking; in simulation, the arm-hand task scores almost ninety-seven percent.",
    textSafe: {
      rect: { x: 0, y: 0.45, width: 1, height: 0.3 },
      source: "manual",
    },
    texts: {
      company: "SHARPA WAVE W01",
      result: "96.73% ARM-HAND",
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
      "Tactile conditioning lifts unseen shapes from forty to sixty percent, the team reports. Follow China AI News for more robotics.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "TACBPM · 1% → 70%",
      action: "FOLLOW FOR MORE",
      topic: "TACTILE PRIOR · FIVE SHAPES",
    },
  },
];

export const metadata = {
  title: "Shanghai's Sharpa Lifts Dexterous Hand Success From 1% to 70% With a Tactile Prior",
  videoFit: 5,
  format: "demo-led",
  description:
    "Sharpa's TacBPM lifts dexterous-hand success on five shapes from 1% to 70%, per the team's test.\n\nA tactile prior lets one policy reuse contact skills; the real W01 hand runs at 20 Hz without external tracking.",
  commentHook: "Can a reusable tactile prior make dexterous hands practical?",
  trendingChecked: true,
  sources: [
    "https://tacbpm.github.io/",
    "https://www.sharpa.com/blogs/research/tacbpm-a-tactile-conditioned-behavior-prior-for-dexterous-reorientation",
    "https://arxiv.org/abs/2609.18174",
  ],
};