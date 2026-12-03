export const meta = {
  article: "wuyuan-tensororbit",
  subject: "tensororbit",
  pipelineId: "wuyuan-tensororbit",
  title: "TensorOrbit: A Robot Training World in 10 Seconds",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason: "No BGM by user preference; demo GIFs carry no usable source audio",
  },
  createdAt: "2026-12-01",
  // Measured from content/wuyuan-tensororbit/assets/; official English assets added 2026-12-03:
  // 4 third-party demo clips derived from QbitAI GIFs, plus official English chart and cover, and founder portrait.
  videoFit: 4,
  videoFitFormat: "demo-led",
  assetReady: 1,
  videoFitHook:
    "A robot arm folds a cloth in six different trajectories, the opening frame of TensorOrbit's demo.",
  videoFitEvidence:
    "assets/tensororbit-fold.mp4 1080x608 15.5s six-trajectory cloth-fold demo from QbitAI; assets/tensororbit-arm.mp4 1080x608 15.4s robot arm writing and bottle transfer from QbitAI; assets/tensororbit-blind.mp4 1080x608 14.0s blind-test comparison from QbitAI; assets/tensororbit-speed-10s.mp4 1080x608 10.0s 10-second scene build vs 3h42m comparison from QbitAI; assets/tensororbit-chart-en.png 1800x740 task-success and setup-time chart from TensorWorld's official English research page; assets/tensororbit-cover-en.png 1672x941 TensorWorld official English TensorOrbit cover; assets/wu-haixu.jpg 1683x1724 founder portrait from his public profile",
  storySpine: {
    phenomenon:
      "Beijing-based TensorWorld, Chinese name Wuyuan Technology, released TensorOrbit on 2026-11-30. The company says it turns a single photo and a robot action trajectory into an interactive physics sandbox, converts 1 million real scenes into training worlds, and builds one scene in about 10 seconds. A company-run blind test preferred TensorOrbit over Cosmos 3, Kling 4.0, Seedance 2.5 and Genie 4 by 72.6% to 92.3%. The company raised more than $100 million in its first month, with Sequoia China, Cathay Capital, IDG, CDH, Ant Group, Heyu and Meituan participating.",
    caveat:
      "The 1 million scenes, 10-second build, 85% task success and blind-test results are company claims, not independent benchmarks. Wuyuan has not disclosed named paying customers, revenue or pricing. TensorOrbit is a learned physics model, not a replacement for deterministic industrial simulators, and long-horizon error accumulation and the sim-to-real gap remain open.",
    storyType: "model-launch",
  },
  topics: ["china-ai", "physical-ai", "world-model", "robotics", "tensororbit", "wuyuan"],
  keyEntities: {
    companies: ["wuyuan", "tensorworld"],
    people: ["wu_haixu"],
    models: ["tensororbit"],
  },
  dataPoints: [
    "TensorWorld official, 2026-11-30: the English TensorOrbit research page reports 85% task success vs 88% in the physical world, 47% after reconstructed simulation and 97% for direct execution; policy learning took about 2 hours vs about 3.5 hours for reconstructed simulation, with task execution about 3 minutes for TensorOrbit, reconstructed simulation and physical world.",
    "QbitAI, 2026-11-30: TensorWorld 物原科技 released TensorOrbit, a physical world simulator that takes an initial image and a robot action trajectory and predicts object motion and deformation.",
    "QbitAI, 2026-11-30: the company says TensorOrbit has converted 1 million real scenes into interactive environments and builds one scene in about 10 seconds.",
    "QbitAI, 2026-11-30: in a company comparison, TensorOrbit built one scene in 10 seconds while a GPT-6.2 Astra agent rebuilding the same scene in a traditional simulator took 3 hours 42 minutes.",
    "QbitAI, 2026-11-30: across 10 tasks, TensorOrbit reached 85% task success, versus 88% in the real world, 47% after rebuilding a scene, and 97% for direct execution; setup took about 2 hours versus 3.5 hours or days.",
    "QbitAI, 2026-11-30: in a company-run blinded comparison, reviewers preferred TensorOrbit over Cosmos 3 72.6% of the time, Kling 4.0 77.6%, Seedance 2.5 80.7%, and Genie 4 92.3%.",
    "36Kr, 2026-11: Wuyuan raised more than $100 million in its first month; the angel round was co-led by Cathay Capital and Sequoia China, and the angel+ round was co-led by Ant Group, Heyu Capital and Meituan.",
    "36Kr, 2026-11: Wuyuan was founded in July 2026 in Beijing Haidian; CEO Wu Haixu studied at Tsinghua and worked as a postdoc at MIT CSAIL.",
    "36Kr, 2026-11: Wuyuan has not disclosed named paying customers, revenue or pricing.",
  ],
  hashtags: ["#chinaai", "#tensororbit", "#robotics", "#worldmodel", "#ai"],
};
