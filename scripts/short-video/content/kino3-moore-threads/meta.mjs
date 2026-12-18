export const meta = {
  article: "kino3-moore-threads-post-training-2026-12-11",
  subject: "moore-threads-xuanjia-kino3",
  pipelineId: "kino3-moore-threads",
  title: "32 Chinese GPUs Took a 33-Billion-Parameter Video Model Through Full Post-Training",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason:
      "Engineering-result explainer built from stills only: the full MTT S5000 official product render (Moore Threads logo kept), the English rebuilds of the Kino 3.0 launch poster and the training before/after figure, plus the official product-page visual; no motion footage exists for a post-training run, so the voiceover carries the track and no BGM is added in Stage 4",
  },
  createdAt: "2026-12-17",
  scenePlan: {
    minScenes: 6,
    maxScenes: 6,
    maxVoiceoverWords: 108,
    maxDurationSec: 48,
    reason:
      "Six scenes cover the 33.1B / 32-GPU hook, who and where (Moore Threads, Xuanjia, Wuxi), how post-training works, the VAE block time and retry-rate numbers as the peak, the validation-scale caveat with the before/after figure, and the CTA. The script is 102 words, so a 48s cap leaves room for TTS pauses without padding the story.",
  },
  videoFit: 3,
  videoFitFormat: "explainer",
  assetReady: 1,
  videoFitHook:
    "The hook opens on the full official MTT S5000 OAM module render (1980x1080, Moore Threads logo intact) with the bigNumber 33.1B and the line 'TRAINED ON 32 GPUs' landing in the first two seconds.",
  videoFitEvidence:
    "assets/s5000-official.jpg 1980x1080 Moore Threads MTT S5000 OAM compute module, official mthreads.com product render (Moore Threads logo on the housing kept intact; real-world product picture); assets/s5000-card.jpg 724x480 MTT S5000 card photo with name card (Beijing gov / ncsti.gov.cn); assets/kino-launch-en.png 1600x900 English summary card rebuilt from the Xuanjia Kino 3.0 launch poster (via Xinhua Daily Finance); assets/kino-before-after-en.png 1600x900 English rebuild of the Kino 3.0 training before/after comparison (via Eastmoney); assets/kino-ui.jpg 1080x608 Kino AI tool UI screenshot (via Toutiao); assets/musa-stack.jpg 1600x1888 Moore Threads official product-page visual (mthreads.com)",
  assetOrderReason:
    "Stills-only pack: the full official S5000 render is the hook for a domestic-chip story, the English Kino 3.0 launch card names the model in scene 2, the two stacked cards carry the post-training mechanics and the numbers, the English before/after comparison backs the caveat, then the CTA.",
  storySpine: {
    phenomenon:
      "Moore Threads and Xuanjia Technology said they completed post-training adaptation and phased validation of Xuanjia's Kino 3.0 video model for physical-world modeling at the Wuxi (Huishan) domestic computing center, using MTT S5000 accelerators and the MUSA software stack (Securities Times / Sina Tech, Dec 10-11, 2026). On a cluster of four machines with 32 cards they ran full-parameter reinforcement post-training on a video diffusion backbone of about 33.1 billion parameters, covering candidate video generation, reward scoring, parameter updates, checkpoint recovery and read-back. On the VAE computation, an INT8 matrix-multiplication bottleneck was worked around with a block-accumulation path, and a representative compute block fell from 32.69 seconds to 2.83 seconds with the same output. Xuanjia said the reward-driven post-training cut Kino 3.0's rejection rate from an industry-typical 50% to under 5%. Sina Tech framed the four-machine, 32-card run as validation-scale rather than a production base model, and cautioned that a lower rejection rate does not by itself show that physical understanding improved. Xuanjia was founded in 2013 by a Tsinghua team and released Kino 3.0 on Dec 4, 2026 (Xinhua Daily Finance).",
    caveat:
      "This is post-training (reinforcement fine-tuning), not training a model from scratch; the run is validation-scale on 32 cards, not a production base model. The 32.69s to 2.83s VAE figure is one representative compute block, not end-to-end generation time. The 50% to under 5% retry-rate figure is Xuanjia's own claim, and Sina Tech notes a lower retry rate does not prove better physics understanding. Both companies announced the result jointly; no independent benchmark was published.",
    storyType: "explainer",
  },
  topics: ["china-ai", "semiconductors", "video-generation", "domestic-gpu", "china-markets"],
  keyEntities: {
    companies: ["moore-threads", "xuanjia"],
    people: [],
    models: ["kino-3.0"],
  },
  dataPoints: [
    "Securities Times / People's Finance, 2026-12-10: Moore Threads and Xuanjia Technology, at the Wuxi (Huishan) domestic computing center and on MTT S5000 cards plus the MUSA stack, completed post-training adaptation and phased validation of Xuanjia's Kino 3.0 video model for physical-world modeling.",
    "Securities Times, 2026-12-10: on a four-machine, 32-card MTT S5000 cluster the two companies ran full-parameter reinforcement post-training of an about 33.1-billion-parameter video diffusion backbone, covering video generation, reward scoring, parameter update, and checkpoint saving and verification.",
    "Sina Tech via ZAKER, 2026-12-11: the model generates multiple candidate videos per batch; a scoring system gives feedback on action completion, object-interaction plausibility and character consistency, and parameters update from that feedback; the team archived paired original and post-trained videos and verified cross-machine checkpoint recovery and per-card parameter updates in an RDMA environment.",
    "Sina Tech via ZAKER, 2026-12-11: to work around an INT8 matrix-multiplication bottleneck in the video VAE, the team used a block-accumulation path while keeping the original quantized weights and scaling factors; a representative compute block went from 32.69 seconds to 2.83 seconds with identical output.",
    "Pandaily, 2026-12-12: Xuanjia said reward-driven post-training reduced Kino 3.0's rejection rate (share of generations discarded and retried) from an industry-typical 50% to under 5%; Sina Tech cautioned that a lower rejection rate does not by itself show improved physical understanding.",
    "Pandaily, 2026-12-12: the four-machine, 32-card run was described as validation-scale rather than a production base model; Xuanjia Technology was founded in 2013 by a Tsinghua University team and develops the Kino series of video models.",
    "Xinhua Daily Finance, 2026-12-07: Xuanjia closed a B round of over 200 million yuan at a valuation above 2 billion yuan; Kino 3.0 launched on Dec 4, 2026 with subject consistency, cross-view consistency and reference-action generation; priced per second at 720p 0.4 yuan, 1080p 0.6 yuan, 2K 1.0 yuan.",
    "Topic-selection report 2026-12-14/17 (video queue #10): 0-10 score 7.8, videoFit 3, explainer; not training from scratch and not a single-card result; rejection-rate figure is a company claim.",
  ],
  hashtags: ["#chinaai", "#ai", "#technews", "#ainews"],
};
