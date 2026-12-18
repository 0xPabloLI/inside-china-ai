export const meta = {
  article: "huawei-10t-params-2026-12-12",
  subject: "huawei",
  pipelineId: "huawei-10t-params",
  title: "Huawei: Chinese Models Go From 1T to 10T Parameters in 2027",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason:
      "Data-reveal explainer built from stills only: the December 12 conference is covered by text reports and on-site photos, and the official Atlas 950 SuperPoD page carries photos only; the voiceover carries the track and no BGM is added in Stage 4",
  },
  createdAt: "2026-12-17",
  scenePlan: {
    minScenes: 6,
    maxScenes: 6,
    maxVoiceoverWords: 100,
    maxDurationSec: 46,
    reason:
      "Six scenes cover the 1T to 10T forecast hook, who said it and where, the six native partners already trained on Ascend, the 1T to 10T chart as the data peak, the Atlas 950 SuperPoD hardware line, and the CTA cautioning that 10T is a forecast. The script is 98 words, so a 46s cap leaves room for TTS pauses without padding the story.",
  },
  videoFit: 3,
  videoFitFormat: "data-reveal",
  assetReady: 1,
  videoFitHook:
    "The hook opens on a photo of Huawei VP Zhang Xiwei at the Ascend podium (1016x677) with the bigNumber 10T and the line 'BY 2027 · HUAWEI FORECAST' landing before the voiceover finishes its first sentence.",
  videoFitEvidence:
    "assets/huawei-zhang.jpg 1016x677 Zhang Xiwei at the 2026 Ascend Open Source Software Conference podium (IFeng/Ascend on-site photo); assets/huawei-stage.jpg 1440x1084 stage screen naming Zhang Xiwei and his title (ITHome on-site photo); assets/atlas-950-superpod.jpg 1000x636 official Huawei Enterprise photo of the Atlas 950 SuperPoD at WAIC 2026; assets/huawei-zhang-mic.jpg 720x405 Zhang Xiwei speaking (Sohu); assets/ascend-950dt-slide.jpg 1024x576 Ascend 950DT keynote slide (ComputerBase/Huawei); assets/ascend-keynote.jpg 800x500 Huawei Connect 2025 keynote (Huawei official, file photo)",
  assetOrderReason:
    "Stills-only pack: Zhang's podium photo hooks the 10T number, the stage photo proves who said it and where, the stacked card names the six native partners, the 1T to 10T chart is the data peak, the official Atlas 950 SuperPoD still backs the hardware line, and the CTA closes on the forecast caveat.",
  storySpine: {
    phenomenon:
      "At the 2026 Ascend Open Source Software Conference in Beijing on 2026-12-12, Huawei vice president and computing product line president Zhang Xiwei said Chinese large-model parameter counts will accelerate from the trillion (T) tier toward 10T in 2027. He said trillion-parameter advanced models have already been trained natively on Ascend and open-sourced, and that Ascend supernodes are becoming a common choice for domestic model training and inference. Huawei listed six native partners: DeepSeek, MiniMax, Kimi, Zhipu GLM, iFlytek Spark and China Telecom Xingchen; DeepSeek production inference is deployed on Ascend 950DT, and MiniMax M4 cut KV-cache size through chip-model co-design. Huawei will push fused operators, parallel acceleration and system stability, and work with PyTorch, Triton, vLLM, SGLang and verl. Its official Atlas 950 SuperPoD page lists 1,024 chips, 1 EFLOPS FP8, 2 EFLOPS FP4, 256 TB of unified memory and 3-microsecond RTT, positioned for ten-trillion-parameter training and inference.",
    caveat:
      "10T is Zhang's forecast for 2027, not a released model: no 10T model exists and no completion date was given. Parameter count is not a measure of model quality. The six partners are named as native-cooperation partners, not as proof that each runs a 1T model on Ascend. The 1T and 10T on the chart map to the current trillion-parameter tier and the 2027 target Zhang described, not to measured model sizes. The Atlas 950 SuperPoD specs come from Huawei's July 2026 WAIC product page, not from the December 12 speech. Photos are on-site event photos and official Huawei stills; the keynote still is a 2025 file photo, not the December 12 conference. Huawei has said chip supply remains a constraint.",
    storyType: "data-reveal",
  },
  topics: ["china-ai", "huawei", "ascend", "ai-chips", "large-language-models"],
  keyEntities: {
    companies: ["huawei", "deepseek", "minimax", "moonshot", "zhipu", "iflytek", "china-telecom"],
    people: [],
    models: ["ascend-950dt", "atlas-950-superpod"],
  },
  dataPoints: [
    "IFeng, 2026-12-13: at the 2026 Ascend Open Source Software Conference in Beijing on Dec 12, Huawei VP and computing product line president Zhang Xiwei said Ascend will accelerate native innovation and support next-generation 10T-class model pretraining; Huawei embraces Triton, PyTorch, vLLM, SGLang and verl; the article carries an on-site photo of Zhang at the podium.",
    "Sina Tech / Kuai Technology, 2026-12-14: Zhang Xiwei said domestic large-model parameter counts will accelerate from the T tier toward 10T in 2027; ascendant supernodes are becoming a common choice for training and inference; a T-tier advanced model has already been trained natively on Ascend and open-sourced; DeepSeek, MiniMax, Kimi, Zhipu GLM, iFlytek Spark and China Telecom Xingchen are native partners; DeepSeek production inference runs on Ascend 950DT; MiniMax M4 cut KV-cache demand via chip-model co-design; Huawei has said chip supply remains a constraint.",
    "ITHome via 10jqka, 2026-12-13: MiniMax M4 with Ascend cut KV capacity per token by 4x via MSA2 and MFlashKV; Kimi K3.1 Pro finished 0-day inference adaptation on Ascend supernodes; China Telecom Xing4.1-Preview was designed around Ascend supernodes; the on-site photo shows the stage screen naming Zhang Xiwei and his title.",
    "CCTest, 2026-12-13: the 10T figure is an anticipated industry trend for 2027, not a scale already achieved, and parameter count alone does not measure model quality; external developers account for more than 70% of CANN monthly active developers and contribute more than half its code; Ascend works with more than 90 AI communities.",
    "Huawei Enterprise (official), 2026-07-17: Atlas 950 SuperPoD, the industry's largest supernode, offers 1,024 cards, 1 EFLOPS FP8, 2 EFLOPS FP4, 256 TB unified memory addressing and 3-microsecond RTT, built for ten-trillion-parameter training and inference; the page carries the on-site WAIC photo.",
    "Wccftech, 2026-12-13: Zhang Xiwei made the 1T to 10T forecast at the Dec 12 conference, reported by Jiemian; no 10T model has been released.",
    "Topic-selection report 2026-12-17 (Huawei 1T to 10T entry): 0-10 score 8.5, videoFit 3, data-reveal; the claim is a roadmap judgment, not a released 10T model.",
  ],
  hashtags: ["#chinaai", "#huawei", "#ascend", "#chinatech", "#ai"],
};
