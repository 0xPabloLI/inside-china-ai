export const meta = {
  article: "unitree-robotskills",
  subject: "unitree",
  pipelineId: "unitree-robotskills",
  title: "Unitree RobotSkills: 13 Robot Skills and No Training Data",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason:
      "The three official demo clips are cut silent: two have no source track and the chess clip's source track is an uncontrolled on-scene recording that is dropped in the cut. The English voiceover carries the track and no BGM is added in Stage 4",
  },
  createdAt: "2026-12-17",
  scenePlan: {
    minScenes: 6,
    maxScenes: 6,
    maxVoiceoverWords: 100,
    maxDurationSec: 48,
    reason:
      "Six scenes cover the R1-D painting demo hook, what a skill is, the Chinese chess demo, the skills-by-robot chart as the data peak, the sandwich demo for home tasks, and the validation caveat plus CTA. The script is 98 words, so a 48s cap leaves room for TTS pauses without padding the story.",
  },
  videoFit: 5,
  videoFitFormat: "demo-led",
  assetReady: 1,
  videoFitHook:
    "The official Painting on R1-D demo opens on a silver humanoid holding a brush over a whiteboard and dabbing yellow paint onto a mountain outline; the first frames put the 'robot painter' claim on screen before the voiceover names it.",
  videoFitEvidence:
    "assets/hook-painting.mp4 1920x1080 12.0s official RobotSkills project-page demo 'Painting on R1-D' (Claude Fable 5.2) 18-30s; assets/chess-move.mp4 1920x760 12.0s official 'Chinese chess on R1-D' demo 2-14s, bottom agent-terminal band cropped out; assets/sandwich-make.mp4 1920x876 12.0s official 'Sandwich making on R1-D' demo 2-14s, bottom terminal band cropped out; three stills cut from the same official clips (still-painting.jpg 1920x1080, still-chess.jpg 1920x760, still-sandwich.jpg 1920x876) plus the official architecture diagram still-architecture.png 2400x1772 from the unitreerobotics/unitree_robotskills README",
  assetOrderReason:
    "The painting demo opens because it turns the 'robot painter' claim into visible motion within the first two seconds. The chess demo and the home-task sandwich demo follow as the two proof clips, with the skills-by-robot chart between them as the data peak, then the validation caveat and CTA close.",
  storySpine: {
    phenomenon:
      "Unitree published RobotSkills as an official open-source skill library for its robots. A skill is a SKILL.md plus code tools; connected to an agent harness such as Codex, Claude Code or DeepSeek-Harness (and models from the DeepSeek, Qwen, Claude and GPT families), the robot runs the task with no data collection and no model training. The README lists 13 skills across 10 kinds of task for R1-D, R1-7a and G1-D, including painting, Chinese chess, Gomoku, sandwich making, folding cloth, microwave bread heating, bedroom and bathroom tidying, marker sorting and navigation.",
    caveat:
      "All counts (13 skills, 10 task kinds, the per-robot split) come from Unitree's own README on 2026-12-17 and were not independently audited. The README states that the demos are sped up and that part of the model-reasoning and network wait time has been trimmed, and that end-to-end hardware validation of the combined bedroom routine is pending. The project videos are 16:9 with agent-terminal overlays; the cut silences them and crops the terminal band out of the chess and sandwich clips. Model names are the ones the demo page lists for each clip.",
    storyType: "release",
  },
  topics: ["china-ai", "unitree", "robotskills", "humanoid-robot", "embodied-ai", "open-source"],
  keyEntities: {
    companies: ["unitree"],
    people: [],
    models: [],
  },
  dataPoints: [
    "Unitree RobotSkills README (github.com/unitreerobotics/unitree_robotskills), captured 2026-12-17: 'Unitree RobotSkills is Unitree's official open-source skill library for its robots', Apache-2.0 licensed.",
    "README, captured 2026-12-17: a skill consists of a SKILL.md and its code tools; connect it to an agent such as Codex or Claude Code and the robot runs; 'with no data collection and no model training'.",
    "README, captured 2026-12-17: 13 skills across 10 kinds of task, for R1-D, R1-7a and G1-D; supports the DeepSeek-Harness, Claude Code and Codex agent harnesses and DeepSeek, Qwen, Claude, GPT model families.",
    "README skills table, captured 2026-12-17: R1-D has 6 robot-specific skills (painting, Chinese chess, sandwich making, tidy the bedroom, microwave bread heating, shirt folding), G1-D has 4 (painting, Chinese chess, Gomoku, shirt folding), R1-7a has 2 (marker sorting, bathroom counter tidy), and 1 navigation skill (g1d-r1d-navigation) is shared by R1-D and G1-D.",
    "README, captured 2026-12-17: 'Demos are sped up, and part of the waiting time for model reasoning and network requests has been trimmed.' 'End-to-end hardware validation of the combined bedroom routine is pending.'",
    "README safety section, captured 2026-12-17: running a skill needs a person beside the robot with a hardware emergency stop or a way to cut power within reach.",
    "Topic-selection report 2026-12-14 (Unitree RobotSkills entry): videoFit 5, format demo-led, hooks from the official project-page demos; the report's '18 skills across 15 tasks' figure was the 12-12 count before the README merged the R1-D household tasks; the live README on 2026-12-17 lists 13 skills across 10 task kinds.",
  ],
  hashtags: ["#chinaai", "#unitree", "#humanoidrobot"],
};
