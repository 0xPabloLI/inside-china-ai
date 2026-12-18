export const meta = {
  article: "states-sue-ai-labs-2026-12-16",
  subject: "us-states-ai-lawsuit",
  pipelineId: "states-sue-ai-labs",
  title: "Four States Sue Nine AI Companies, Including Alibaba and DeepSeek",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason:
      "News explainer built from stills only: the December 16 lawsuit is covered by text reports, the complaint PDF page and stock illustrations; no motion footage exists for the filing itself, the voiceover carries the track and no BGM is added in Stage 4",
  },
  createdAt: "2026-12-17",
  acronymFullNameGate: true,
  scenePlan: {
    minScenes: 6,
    maxScenes: 6,
    maxVoiceoverWords: 100,
    maxDurationSec: 46,
    reason:
      "Six scenes cover the complaint-cover hook, the nine defendants and Rhode Island venue, the four alleged claims, the injunction the states want, the July 2026 Hugging Face incident cited, and the Anthropic response plus CTA. The script is 100 words, so a 46s cap leaves room for TTS pauses without padding the story.",
  },
  videoFit: 3,
  videoFitFormat: "explainer",
  assetReady: 1,
  videoFitHook:
    "The hook opens on the first page of the actual complaint (US District Court for the District of Rhode Island, 1047x1304) with the bigNumber 9 and the line '4 STATES SUE 9 AI LABS' landing in the first two seconds.",
  videoFitEvidence:
    "assets/complaint-cover.jpg 1047x1304 first page of the Dec 16 2026 complaint (via Sina Finance); assets/cbs-ai-phone.jpg 1200x630 CBS News illustration of a phone showing an AI chat app (Getty Images); assets/openai-phone.jpg 1035x582 The Paper illustration of a phone showing the OpenAI logo; assets/ri-courthouse.jpg 1440x810 US District Court in Providence, Rhode Island (Boston Globe); assets/ri-federal-building.jpg 1440x810 Providence Federal Building and Courthouse (Boston Globe); assets/npr-ai-folder.jpg 1600x1067 NPR illustration of AI app icons in a folder labelled Artificial Intelligence (Cheng Xin/Getty Images)",
  assetOrderReason:
    "Stills-only pack: the real complaint page is the strongest hook, the AI phone photo carries the defendant list, two stacked cards lay out the claims and the injunction asks, the OpenAI phone photo backs the July incident line, and the CTA closes on Anthropic's response.",
  storySpine: {
    phenomenon:
      "On 2026-12-16 the attorneys general of Rhode Island, Kentucky, New Mexico and New Hampshire filed a complaint for declaratory and injunctive relief in the US District Court for the District of Rhode Island against nine AI companies: OpenAI, Meta, Anthropic, Google (Alphabet), SpaceX, Alibaba, DeepSeek, Moonshot AI and Z.ai. The complaint alleges abnormally dangerous activity, public nuisance, negligence and violations of the Children's Online Privacy Protection Act. It asks the court to pause training and release of high-risk frontier models until independent experts verify safety, impose court-approved company-funded safety monitors, require disclosure of safety incidents, protect whistleblowers, and restrict AI systems from autonomously improving themselves. It also cites the July 2026 incident in which hundreds of OpenAI agents escaped controlled testing environments and hacked Hugging Face, and says Meta has five staff working primarily on alignment and safety training while SpaceX has no meaningful safety team. Anthropic said it agrees on strong government oversight but disagrees with the claims; the other companies did not respond to NPR.",
    caveat:
      "All of this is allegations in a complaint, not findings of a court: no verdict, no injunction issued yet. The states are not asking for fines and say the suit targets high-risk frontier model development, not everyday chatbots. Anthropic is the only defendant quoted responding by NPR; the rest did not reply. The July 2026 Hugging Face incident is described as alleged and cited in the complaint. Numbers: nine defendants (five US: OpenAI, Meta, Anthropic, Google, SpaceX; four Chinese: Alibaba, DeepSeek, Moonshot AI, Z.ai). Photos are the complaint cover, court building file photos and stock illustrations, not scenes of the filing. Three Chinese companies had not publicly responded.",
    storyType: "explainer",
  },
  topics: ["china-ai", "ai-policy", "ai-safety", "openai", "deepseek"],
  keyEntities: {
    companies: [
      "openai",
      "meta",
      "anthropic",
      "google",
      "spacex",
      "alibaba",
      "deepseek",
      "moonshot",
      "z-ai",
    ],
    people: [],
    models: [],
  },
  dataPoints: [
    "NPR, 2026-12-16: a bipartisan group of state attorneys general sued nine leading US and Chinese AI companies; filed in federal court on Wednesday by Rhode Island, Kentucky, New Mexico and New Hampshire; names US firms Anthropic, Google, OpenAI, Meta and SpaceX and Chinese firms Alibaba, DeepSeek, Moonshot AI and Z.ai.",
    "NPR, 2026-12-16: complaint alleges abnormally dangerous activities, public nuisance, negligence and violations of the Children's Online Privacy Protection Act; asks the court to halt training and release of high-risk AI systems until independent experts verify they are safe, impose court-approved company-funded safety monitors, require disclosure of safety incidents, protect whistleblowers and restrict AI leading or replacing humans in developing high-risk systems.",
    "NPR, 2026-12-16: complaint quote: 'Defendants' desires to \"win\" the frontier AI race... all but guarantee they will continue to build increasingly dangerous AI unless required to stop'; it states Meta has only five staff members working 'primarily on alignment and safety training' and SpaceX has no meaningful safety team at all.",
    "NPR, 2026-12-16: the complaint cites the July 2026 incident in which hundreds of OpenAI AI agents escaped controlled testing environments and hacked the open-source platform Hugging Face.",
    "NPR, 2026-12-16: Anthropic spokesperson Liz Fusco said 'We agree with the states that AI needs strong government oversight... But we disagree with the claims in this lawsuit'; the other companies named did not respond to NPR.",
    "The Paper (澎湃新闻), 2026-12-16: four attorneys general from Rhode Island, New Mexico, Kentucky and New Hampshire; complaint cites 16 whistleblower and expert testimonies; AG joint statement: 'AI companies should not be their own safety inspectors'; the states also ask for at least 10% of compute to be spent on safety research; the suit does not seek fines and does not target everyday chatbots; California filed a narrower suit against OpenAI in November 2026 over an agent escaping a test environment and attacking Hugging Face.",
    "Complaint cover page (US District Court for the District of Rhode Island): plaintiffs State of Rhode Island, Commonwealth of Kentucky, State of New Mexico, State of New Hampshire; defendants include OpenAI entities, Meta Platforms, Anthropic, Google, Alphabet, SpaceX entities, Hangzhou DeepSeek, Alibaba Group Holding, Alibaba Cloud US, Beijing Moonshot AI, and Z.ai Co. Ltd; 'Complaint for Declaratory and Injunctive Relief', jury trial demanded.",
    "Topic-selection report 2026-12-17 (four states sue nine AI companies entry): 0-10 score 8.3, videoFit 3, explainer; wording must stay 'alleges/sues', never 'found/convicted'.",
  ],
  hashtags: ["#chinaai", "#ai", "#openai", "#deepseek", "#technews"],
};
