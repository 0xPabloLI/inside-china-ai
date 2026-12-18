// Unitree RobotSkills. The spine is one open-source skill library, three robot
// proofs, one number: the R1-D painting demo opens (a silver humanoid with a
// brush), the SKILL.md card explains how a skill plugs into an agent, the
// Chinese chess demo shows a board game played with both arms, the skills-by-
// robot chart is the data peak, the sandwich demo shows home tasks, and the
// CTA carries Unitree's own pending-validation caveat. All motion clips are cut
// from the official RobotSkills project-page demos linked from the repo README,
// captured 2026-12-17; the chess and sandwich cuts crop out the bottom agent
// terminal band.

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
      path: "assets/hook-painting.mp4",
      source:
        "Unitree RobotSkills official project page (linked from the official unitreerobotics/unitree_robotskills README): Painting on R1-D demo, 18-30s, captured 2026-12-17. Tiny English speed label x55 at the lower right is the demo's own playback-speed tag; physical reference painting only, no captions",
      sourceUrl: "https://hengguo-boop.github.io/unitree_robotskills.github.io/",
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
      "Unitree's open-source RobotSkills turns a robot into a painter. 13 skills, no training.",
    texts: {
      badge: "CHINA AI · UNITREE",
      subject: "SKILL LIBRARY",
      bigNumber: "13",
    },
  },
  {
    id: 2,
    name: "how-it-works",
    visualType: "narrative",
    layout: "stacked-cards",
    arcRole: "initial",
    narrativeRole: "T",
    retentionMechanism: "open-loop",
    media: null,
    voiceover:
      "Each skill is a SKILL.md plus code tools. Hand it to Codex or Claude Code, and the robot runs.",
    texts: {
      badge: "HOW IT WORKS",
      company: "ONE SKILL",
      action: "SKILL.MD + CODE TOOLS",
      context: "CODEX · CLAUDE CODE",
      result: "NO DATA · NO TRAINING",
      source: "UNITREE ROBOTSKILLS README · DEC 2026",
    },
  },
  {
    id: 3,
    name: "chinese-chess",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "A",
    retentionMechanism: "pattern-interrupt",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "video",
      path: "assets/chess-move.mp4",
      source:
        "Unitree RobotSkills official project page: Chinese chess on R1-D demo (Claude Fable 5.2), 2-14s, captured 2026-12-17. Cropped to the three camera views; the bottom agent-terminal band is removed. Chinese characters on the wooden chess pieces only, no overlay text",
      sourceUrl: "https://hengguo-boop.github.io/unitree_robotskills.github.io/",
      sourceLang: "en",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fill: "flat",
      animation: "none",
      audioMode: "silent-by-design",
      videoStartOffsetMs: 0,
    },
    voiceover:
      "One skill plays Chinese chess: it reads the board, picks a move, and moves the pieces.",
    texts: {
      company: "CHINESE CHESS",
      result: "READ · PICK · MOVE",
    },
  },
  {
    id: 4,
    name: "skills-by-robot",
    visualType: "data",
    layout: "chart",
    arcRole: "peak",
    narrativeRole: "A",
    retentionMechanism: "data",
    mediaStrategy: "asset",
    media: null,
    voiceover:
      "Unitree said the library lists 13 skills across 10 tasks. Six run only on R1-D, four on G1-D, two on another R1, and one navigation skill is shared.",
    texts: {
      label: "SKILLS BY ROBOT",
      subtext: "13 SKILLS · 10 TASKS · 1 SHARED",
      source: "UNITREE ROBOTSKILLS README · DEC 2026",
    },
    info: {
      relationship: "magnitude",
      chart: "column",
      data: [
        { label: "R1-D", value: 6 },
        { label: "G1-D", value: 4 },
        { label: "R1-7A", value: 2 },
        { label: "SHARED", value: 1 },
      ],
      unit: "count",
      baseline: 0,
      sort: "none",
      highlight: "R1-D",
    },
  },
  {
    id: 5,
    name: "home-tasks",
    visualType: "narrative",
    layout: "media-first",
    arcRole: "initial",
    narrativeRole: "R",
    retentionMechanism: "loop-closure",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    textPlacement: "outside-media",
    media: {
      type: "video",
      path: "assets/sandwich-make.mp4",
      source:
        "Unitree RobotSkills official project page: Sandwich making on R1-D demo (Claude Fable 5.2), 2-14s, captured 2026-12-17. Cropped to the three camera views; the bottom agent-terminal band is removed",
      sourceUrl: "https://hengguo-boop.github.io/unitree_robotskills.github.io/",
      sourceLang: "en",
      onScreenLanguage: "none",
      textKind: "none",
      fit: "contain",
      fill: "flat",
      animation: "none",
      audioMode: "silent-by-design",
      videoStartOffsetMs: 0,
    },
    voiceover:
      "It folds shirts, makes sandwiches, and tidies a bedroom.",
    texts: {
      company: "R1-D + G1-D",
      result: "HOME TASKS",
    },
  },
  {
    id: 6,
    name: "cta",
    visualType: "cta",
    layout: "hero-center",
    arcRole: "release",
    narrativeRole: "T-Tell",
    retentionMechanism: "loop-closure",
    media: null,
    voiceover:
      "Unitree said the bedroom routine still needs full hardware validation. Follow China AI News.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "13 SKILLS · NO TRAINING",
      action: "FOLLOW FOR MORE",
      topic: "UNITREE ROBOTSKILLS · DEC 2026",
    },
  },
];

export const metadata = {
  title: "Unitree RobotSkills: 13 Robot Skills and No Training Data",
  videoFit: 5,
  format: "demo-led",
  description:
    "Unitree's open-source RobotSkills turns a robot into a painter. 13 skills, no training.\n\nEach skill is a SKILL.md plus code tools. Unitree said hardware validation of the bedroom routine is pending.",
  commentHook: "Would you hand a robot a skill file and let it paint?",
  trendingChecked: true,
  sources: [
    "https://github.com/unitreerobotics/unitree_robotskills",
    "https://hengguo-boop.github.io/unitree_robotskills.github.io/",
  ],
};