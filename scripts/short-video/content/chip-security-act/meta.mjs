export const meta = {
  article: "chip-security-act-2026-12-08",
  subject: "us-chip-security-act-ndaa",
  pipelineId: "chip-security-act",
  title: "US Chip Security Act: Every Advanced AI Chip Would Have to Prove Where It Is",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason:
      "Policy explainer built from stills only: the bill, the NDAA compromise text and the 22% estimate are covered by text, product renders and stock photos; no motion footage exists for a legislative text, the voiceover carries the track and no BGM is added in Stage 4",
  },
  createdAt: "2026-12-17",
  scenePlan: {
    minScenes: 6,
    maxScenes: 6,
    maxVoiceoverWords: 100,
    maxDurationSec: 46,
    reason:
      "Six scenes cover the H200 hook, what the act requires, the NDAA status (not law yet), the 22% smuggling estimate as the peak, the cost estimate plus Nvidia's reversal, and the CTA. The script is 97 words, so a 46s cap leaves room for TTS pauses without padding the story.",
  },
  videoFit: 3,
  videoFitFormat: "explainer",
  assetReady: 1,
  videoFitHook:
    "The hook opens on the NVIDIA H200 product render (1920x1080) with the bigNumber 22% and the line 'TRACK EVERY AI CHIP' landing in the first two seconds.",
  videoFitEvidence:
    "assets/h200.jpg 1920x1080 NVIDIA H200 Tensor Core GPU product render (NVIDIA via TechWire Asia); assets/wafer.jpg 1920x1280 silicon wafer in a fab (TSMC via AppleMagazine); assets/capitol.jpg 1920x1080 US Capitol west front (Wikimedia Commons); assets/capitol-west.jpg 1280x960 US Capitol west face (Ken Lund, CC BY-SA 2.0); assets/commerce.jpg 1600x1170 Herbert C. Hoover Building, US Department of Commerce HQ (Wikimedia Commons, public domain); assets/nvidia-hq.jpg 2560x1280 Nvidia Endeavor building, Santa Clara (courtesy Richard Adler via Almanac News)",
  assetOrderReason:
    "Stills-only pack: the H200 render is the strongest hook for a chip-tracking bill, the wafer shot backs the technical requirement card, the Capitol photo carries the legislative status, the 22% estimate is the stacked-card peak, and the Commerce Department photo backs the rule-writing cost and Nvidia's reversal.",
  storySpine: {
    phenomenon:
      "The Chip Security Act would require covered integrated circuit products to carry chip security mechanisms with location verification before export, reexport or in-country transfer, with a notification duty when a product turns up in a different place, is diverted to another user, or is tampered with. The December 8, 2026 FY2027 NDAA compromise text carries the Chip Security Act by name under Title CIII; unlike the original bill's on-chip location device requirement, the compromise allows on-site inspections and software-based location verification as additional means, and it still needs House and Senate passage and the president's signature. As of December 13 reports, lawmakers advanced the measure and hoped to attach it to the annual defense bill; GuruFocus reports the Institute for Progress estimate that 22% of Chinese AI computing capacity comes from smuggled chips and that a verification system could cost the government $3 million to $72 million a year. Nvidia initially opposed the measure and now backs industry-wide anti-smuggling requirements and has developed its own tracking software. The companion AI OVERWATCH section (10321) sets restricted-IC licensing thresholds and a China/Macau shipment cap.",
    caveat:
      "This is a bill in a compromise defense text, not law: it still needs House and Senate votes and a presidential signature. Location verification is not a remote kill switch, so the script never claims chips can be shut off remotely; the 22% figure is an Institute for Progress estimate cited by GuruFocus, not a US government number; the $3M-$72M annual cost range comes from the same report. The NDAA text allows inspections and software verification instead of a hardware device on every chip. Nvidia's support is framed as backing industry-wide anti-smuggling requirements, not the original bill. Photos are product render, stock wafer, Capitol and Commerce building file photos.",
    storyType: "explainer",
  },
  topics: ["china-ai", "ai-policy", "export-controls", "nvidia", "semiconductors"],
  keyEntities: {
    companies: ["nvidia"],
    people: [],
    models: [],
  },
  dataPoints: [
    "GuruFocus, 2026-12-13: US lawmakers advanced bipartisan legislation requiring location-tracking technology on advanced AI chips to curb smuggling into China; the proposed Chip Security Act would direct the Commerce Department to mandate location tracking on advanced AI chips; lawmakers hope to attach the provision to the annual defense spending bill.",
    "GuruFocus, 2026-12-13: the Institute for Progress estimates that 22% of Chinese AI computing capacity comes from smuggled chips; a proposed verification system could cost the government between $3 million and $72 million annually; NVIDIA initially opposed the measure but now backs industrywide anti-smuggling requirements and has developed its own tracking software.",
    "Chip Security Act bill text (Sen. Tom Cotton et al. draft): not later than 180 days after enactment the Secretary shall require any covered integrated circuit product to be outfitted with chip security mechanisms that implement location verification before export, reexport or in-country transfer; a notification requirement applies when a licensee obtains credible information that the product is in a location other than the specified one, has been diverted to another user, or has been tampered with, including attempts to disable, spoof or circumvent location verification.",
    "Congressional Record (2026-06-24) text of the Chip Security Act title: the Secretary shall require covered integrated circuit products exported to or within a foreign country to be secured by a chip security mechanism that enables reliable verification of whether the product has been illegally diverted to destinations of concern; proposed regulations within 270 days; assessment of secondary mechanisms within one year; report to Congress within 210 days.",
    "Seoul Economic Daily, 2026-12-09: the bipartisan NDAA agreement includes the Chip Security Act, requiring companies to put in place within one year of the law taking effect security systems capable of verifying whether advanced AI semiconductors have been illegally diverted; unlike the original bill (which required location verification devices installed on chips), on-site inspections and software-based location verification were allowed as additional means; meant to prevent remote use of US-made AI chips through third-country data centers.",
    "Sina, 2026-12-09: the FY2027 NDAA compromise text released Dec 8 puts the Chip Security Act and BLADE Act in by name under Title CIII, with AI OVERWATCH and MATCH cores as sections 10321 and 10323; House Armed Services chair Mike Rogers and Senate Armed Services chair Roger Wicker released the text; the compromise still needs House and Senate votes and presidential signature; Bloomberg reported Dec 3 that Senate Banking chair Tim Scott agreed to include the AI OVERWATCH Act, Chip Security Act and MATCH Act in the final NDAA.",
    "Topic-selection report 2026-12-14/17 (US Chip Security Act entry): 0-10 score 8.2, videoFit 3, explainer; wording must stay 'would require / not yet law', never 'chips can be switched off remotely'.",
  ],
  hashtags: ["#chinaai", "#ai", "#nvidia", "#chinatech", "#ainews"],
};
