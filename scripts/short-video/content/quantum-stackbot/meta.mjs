export const meta = {
  article: "quantum-stackbot",
  subject: "quantum-stackbot",
  pipelineId: "quantum-stackbot",
  title: "China's AI Robot Builds 100 Quantum Stacks",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason: "No BGM by user preference; the scientific figures are silent",
  },
  createdAt: "2026-12-03",
  scenePlan: {
    minScenes: 7,
    maxScenes: 8,
    maxVoiceoverWords: 140,
    maxDurationSec: 65,
  },
  // Measured from content/quantum-stackbot/assets/ on 2026-12-03:
  // six high-resolution arXiv figure crops and one lab photograph, no motion clips.
  videoFit: 3,
  videoFitFormat: "figure-led",
  assetReady: 1,
  videoFitHook:
    "The opening frame shows a 0–5° fan of 100 robot-stacked heterostructures, with 200h and 100 stacks on screen.",
  videoFitEvidence:
    "assets/twist-fan-hook3.jpg 1080x810 arXiv Fig. 4a stack fan; assets/afm-moire.jpg 1080x990 arXiv Fig. 4c AFM moiré; assets/stackbot-16x9.jpg 1080x608 arXiv Fig. 1a lab robot photo; assets/flake-vision.jpg 1080x759 arXiv Fig. 2b YOLO detection; assets/device-array-16x9.jpg 1080x608 arXiv Fig. 4d device array; assets/phase-map-16x9.jpg 1080x608 arXiv Fig. 4h dV/dI map",
  storySpine: {
    phenomenon:
      "Shanxi University, with Xiamen University and the Liaoning Academy of Materials, built an AI-driven robot that assembles h-BN encapsulated twisted bilayer graphene. In about 200 hours it produced roughly 100 heterostructures; 44 magic-angle transfer attempts led to 16 measured devices and 9 superconducting devices, a 56.25% success rate. The arXiv paper reports 52.4% of stacks within 0.1° twist accuracy and 49.5% within 2 μm lateral placement.",
    caveat:
      "This is a laboratory result, not a production line. Nine of sixteen measured devices superconducting means repeatability, not one hero device, is the next problem.",
    storyType: "research-breakthrough",
  },
  topics: [
    "china-ai",
    "quantum-materials",
    "twisted-bilayer-graphene",
    "robotics",
    "materials-science",
    "nature-sensors",
  ],
  keyEntities: {
    companies: ["shanxi-university", "xiamen-university", "liaoning-academy-of-materials"],
    people: [],
    models: ["quantum-stackbot"],
  },
  dataPoints: [
    "Xinhua, 2026-12-02: the AI-driven two-dimensional quantum material stacking robot ran about 200 hours and prepared about 100 h-BN encapsulated twisted bilayer graphene heterostructures.",
    "Xinhua, 2026-12-02: 44 magic-angle transfer attempts, 16 devices measured at low temperature, 9 showed superconductivity, a 56.25% success rate.",
    "Nature Sensors, 2026-12-01 online: the AI-driven robotic system for two-dimensional hetero-assemblies was developed by Shanxi University with Xiamen University and the Liaoning Academy of Materials.",
    "arXiv 2605.20420: about 52.4% of stacks achieved twist-angle accuracy better than 0.1°; about 49.5% achieved lateral placement error below 2 μm.",
    "arXiv 2605.20420: the system combines YOLO flake detection, a Continuous Refinement Model, Newton's ring tracking, a XYZ-xyz-θ-Zoptical-T stage, a PDMS stamp, and SAC reinforcement learning for temperature and stamp motion.",
    "arXiv 2605.20420: the dV/dI map at 50 mK shows a superconducting pocket in the magic-angle device.",
  ],
  hashtags: ["#chinaai", "#quantum", "#robotics", "#technews", "#chinatech"],
};
