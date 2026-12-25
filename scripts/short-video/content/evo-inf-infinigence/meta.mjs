export const meta = {
  article: "evo-inf-infinigence-2026-12-17",
  subject: "evo-inf-infinigence",
  pipelineId: "evo-inf-infinigence",
  title: "Infinigence EvoInf Open-Sources Agents That Speed Up Domestic AI Chips",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason:
      "EvoInf is a static open-source code release: GitHub repository pages and rebuilt English summary cards are stills, with no official launch video, so the voiceover carries the track and no BGM is added",
  },
  createdAt: "2026-12-20",
  scenePlan: {
    minScenes: 4,
    maxScenes: 6,
    maxVoiceoverWords: 100,
    maxDurationSec: 40,
    reason:
      "Five scenes cover the 27.1x hook, the three open agents, the speedup chart at the peak, day-one support for four domestic chips, and the CTA; the script is 96 words.",
  },
  videoFit: 3,
  videoFitFormat: "explainer",
  assetReady: 1,
  videoFitHook:
    "The hook opens on the official GitHub repository page for EvoInf-EvoKernel with the project title and file list, plus the 27.1x bigNumber outside the picture.",
  videoFitEvidence:
    "assets/github-evokernel.png, github-evoinfer.png, github-evoengine.png 1440x1000 captures of the three official infinigence GitHub repositories; assets/evo-kernel-card.png, evo-infer-card.png, evo-china-stack-card.png 1600x900 English summary cards rebuilt from the Quantum Bit report",
  assetOrderReason:
    "The EvoKernel repository names the project in frame one; EvoInfer follows to show the three-agent release, the native chart at the peak shows the reported 3.33x, 2.17x and 1.59x speedups, and the EvoEngine repository carries the four-chip adapter story before the CTA.",
  storySpine: {
    phenomenon:
      "Infinigence launched the EvoInf open-source community on December 17, 2026 and open-sourced three agent projects: EvoKernel for low-level operator optimization, EvoInfer for end-to-end inference optimization, and EvoEngine for building custom inference engines. The report says EvoKernel reached 27.1 times average speedup across nine operators, took 88 first places out of 235 tasks on NVIDIA SOL-ExecBench, and adapted to Ascend, MetaX, Hygon and Moore Threads on day one. EvoInfer reported 1.59 times faster Kimi-K3 decoding on SGLang, 3.33 times on Hygon with GLM-5.3-Flash, and up to 46% higher decode throughput after about 40 hours. EvoEngine reported 2.17 times on Wall-OSS-0.5 on Jetson Thor and cut Pi0.5 latency from 333.9 to 190.3 milliseconds. The report also says DeepSeek V4-Flash matched international optimization results at under 50% of the control model's cost, and that domestic AI chip shipment share in China reached 63.9% in H1 2026 versus about 34% for Nvidia.",
    caveat:
      "All speedups and cost claims come from Infinigence via Quantum Bit; they are vendor-reported and were not independently reproduced by this channel. The 27.1x figure is an average across nine operators, while the 1.59x, 3.33x and 2.17x figures cover different models and hardware baselines, so they are not directly comparable. The IDC share figures are cited by the report.",
    storyType: "open-source-release",
  },
  topics: ["china-ai", "ai-chips", "inference", "open-source"],
  keyEntities: {
    companies: ["infinigence", "huawei", "metax", "hygon", "moore-threads"],
    people: [],
    models: ["deepseek-v4-flash", "glm-5.3-flash", "kimi-k3", "pi0.5", "wall-oss-0.5"],
  },
  dataPoints: [
    "Quantum Bit report, 2026-12-17: Infinigence launched the EvoInf open-source community and open-sourced EvoKernel, EvoInfer and EvoEngine.",
    "Quantum Bit report, 2026-12-17: EvoKernel averaged 27.1x speedup across 9 operators and took 88 first places in 235 tasks on NVIDIA SOL-ExecBench; it adapted to Ascend, MetaX, Hygon and Moore Threads on day one.",
    "Quantum Bit report, 2026-12-17: EvoInfer reported 1.59x Kimi-K3 decode speedup on SGLang, 3.33x GLM-5.3-Flash end-to-end speedup on Hygon, and up to +46% decode throughput after about 40 hours.",
    "Quantum Bit report, 2026-12-17: EvoEngine reported 2.17x on Wall-OSS-0.5 on Jetson Thor and cut Pi0.5 latency from 333.9 ms to 190.3 ms; DeepSeek V4-Flash optimization cost was under 50% of the control model at comparable operator quality.",
    "IDC via Quantum Bit, 2026-12-17: domestic AI chip makers held about 41% of China shipments in 2025 and 63.9% in H1 2026, while Nvidia held about 34% in H1 2026.",
  ],
  hashtags: ["#chinaai", "#ai", "#opensource", "#technews"],
  acronymExemptions: ["AI", "IDC", "GLM", "BASELINE", "QBITAI"],
};
