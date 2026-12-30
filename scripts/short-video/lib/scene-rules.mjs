/**
 * Scene Data Validation Rules — pure functions for testable scene-data checks.
 *
 * Used by verify-video.mjs in both --pre (pre-render) and post-render modes.
 * Each function takes `scenes` (and optionally `seriesMeta`) and returns an
 * array of result objects: { level, category, check, detail?, fix? }
 *
 * level: 'pass' | 'warn' | 'fail'
 *
 * All rule constants are imported from tiktok-rules.mjs (patterns/lists) and
 * the TikTok platform profile (numeric THRESHOLDS — #219 T02 removed the
 * tiktok-rules forwarding layer, no Middle Man).
 */

import { getPlatformProfile } from "./platforms/index.mjs";
// The TTS instruct coverage check (below) is a pre-render contract, so it reads
// the standard from its single source. tts/instruct.mjs is pure data + pure
// functions (no fs/child_process) — importing it does not drag the TTS stack in.
import { hasInstructStyle, validateInstructSignature } from "./tts/instruct.mjs";
// Digit↔word conversion lives in one module (#762 review): checkLoopClose uses
// the inverse direction so a spelled CTA number and a digit dataPoints entry
// compare equal without a second lexicon.
import { numericAnchors } from "./normalize-tts-text.mjs";
import { validateSceneBeats } from "./semantic-beats.mjs";
import {
  auditCaptionReadability,
  shouldEnforceCaptionReadability,
} from "./caption-readability.mjs";
import { sanitizeHashtags } from "./hashtag-quality.mjs";
import { loadPool } from "./hashtag-pool.mjs";
// One spelling list for Step 0.5 and this advisory: whatever the auto-fix
// annotates is exactly what the verify-time net stops flagging.
import { findCurrencySpellings } from "./normalize-currency.mjs";
import {
  AI_BLACKLIST as _AI_BLACKLIST,
  DASH_PATTERN,
  DEAD_CLOSER_PATTERN,
  STRONG_WORD_PATTERN,
  WRITTEN_OPENER_PATTERN,
  SOURCE_PATTERN,
  CTA_PATTERN,
  CLICKBAIT_PATTERNS,
  WATERMARK_PATTERN,
  GREETING_PATTERN,
  NAMED_SOURCE_PATTERN,
  HOOK_SENTENCE_FAMILIES,
  HOOK_INTENSITY_PATTERN,
  HOOK_CONCRETE_FACT_PATTERN,
  HOOK_FAMILY_TESTS,
  HOOK_FAMILY_IDS,
  TARGET_KEYWORDS,
  KNOWN_COMPANIES,
} from "./tiktok-rules.mjs";
// Hook layout selection (#1480): the criteria live in their own leaf module so
// the Stage 3 CLI and this advisory share one implementation.
import { evaluateHookLayout } from "./hook-layout.mjs";

// Numeric thresholds: profile is the single source (tiktok-rules.mjs no
// longer re-exports them — #219 T02 Middle-Man removal).
const THRESHOLDS = getPlatformProfile("tiktok").thresholds;
import {
  REMOTION_SLOT_MAP,
  HOOK_MEDIA_LED_LAYOUT,
  allowsContainFit,
  assertKnownTextFields,
  rendersMediaBed,
  resolveRenderLayout,
  slotId,
  slotCharBudget,
  SLOT_FIELDS,
  textFieldValue,
} from "./text-slots.mjs";
import {
  EMPTY_FIELD,
  isEmptyField,
  isWidthProtagonist,
  layoutFocalFor,
  tierForSize,
  TYPE_TIERS,
} from "./type-scale.mjs";
import {
  FOCUS_LIGHT,
  LIGHT_PLANS,
  isLightLayoutExempt,
  lightPlanFor,
  validateLightPlan,
} from "./focus-light.mjs";
import { sceneClipFrames } from "./timeline.mjs";
import { MEDIA_DEPENDENT_LAYOUTS, NO_MEDIA_TYPES } from "./final-media-gate.mjs";
import { runIndustryFactChecks } from "./industry-facts.mjs";
import { checkSingleLineSlotFit } from "./single-line-slot-fit.mjs";
import { checkMediaFieldSchema } from "./media-field-schema.mjs";
import { checkEventCoverage } from "./event-coverage.mjs";
import { checkMotionFloorPreflight } from "./motion-floor.mjs";
import { checkVisualDensity } from "./visual-density.mjs";
import { checkTextPlacement } from "./text-placement.mjs";
import { checkTextSafeGeometry } from "./text-safe-geometry.mjs";
import { EVIDENCE_CARD } from "./safe-zones.mjs";
import { checkBarCopyFit } from "./bar-copy-fit.mjs";
import { checkMediaLanguageContract } from "./media-language.mjs";
import { checkAcronymFullName } from "./acronym-full-name.mjs";
import { checkCropContract } from "./crop-contract.mjs";
import { checkCrossContentAssetReuse } from "./asset-reuse-gate.mjs";
import { mediaRoleOf, MEDIA_ROLE, MEDIA_ROLES } from "./media-role.mjs";
import { evaluateHookMotion, HOOK_MOTION_TOLERANCE } from "./motion-score.mjs";
import { isCtaScene } from "./scene-kind.mjs";
import { assetOrderReasonOf } from "./asset-order-reason.mjs";
import { isCompactMediaScene, mediaCopyRowCount, MEDIA_COPY_LIMIT } from "./media-copy.mjs";
import { skipsMediaSourcing, sceneClaimPhrases, isUsableSearchHints } from "./claim-keywords.mjs";
import {
  MEDIA_STRATEGIES,
  DETERMINISTIC_STRATEGIES,
  IMAGE_GENERATING_STRATEGIES,
  GENERATING_STRATEGIES,
  resolveMediaPlan,
} from "./media-strategies.mjs";
import { checkHookMediaQuality } from "./hook-media.mjs";
import { headerCollisionIssues } from "./header-slots.mjs";
import { checkInfoSpec } from "./info-grammar.mjs";
import { checkChartPinContract } from "./chart-pin-contract.mjs";
import { auditNarrativeArc } from "./narrative.mjs";
import { auditAttentionBudget } from "./attention.mjs";
import { auditChartClaimAgreement } from "./chart-claim-agreement.mjs";
import { auditInfoLayoutPreference } from "./info-layout-preference.mjs";
// SSOT passthrough (#199): NO_MEDIA_TYPES is defined once in claim-keywords.mjs
// and re-exported through final-media-gate — scene-rules must not hold a copy.
export { NO_MEDIA_TYPES };

// Re-export AI_BLACKLIST to maintain public API
export const AI_BLACKLIST = _AI_BLACKLIST;

// ─── Helpers ───

function sceneTexts(scene) {
  return JSON.stringify(scene.texts || "").toLowerCase();
}

function sceneVO(scene) {
  return (scene.voiceover || "").toLowerCase();
}

/**
 * Word-boundary term match (#763). Substring matching made "illegal" satisfy
 * "legal" and turned self-consistent scenes into contradictions.
 *
 * Scans for each occurrence and checks the neighbouring characters instead of
 * building a RegExp from the term: the table is trusted, but a dynamic pattern
 * is still a ReDoS shape the security scan must not have to reason about.
 */
function isAsciiWordChar(ch) {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  return (code >= 48 && code <= 57) || (code >= 97 && code <= 122);
}

function hasTerm(haystack, term) {
  let index = haystack.indexOf(term);
  while (index !== -1) {
    const before = index === 0 ? "" : haystack[index - 1];
    const after = haystack[index + term.length];
    if (!isAsciiWordChar(before) && !isAsciiWordChar(after)) return true;
    index = haystack.indexOf(term, index + 1);
  }
  return false;
}

// ─── Check functions ───

/**
 * Short-first default (user decision 2026-12-03): new packages target 30–40s.
 * Packages created before that date keep the old 175-word / 3–10 scene rules,
 * so re-auditing an already delivered cut does not retro-fail it.
 */
const SHORT_FORM_DEFAULT_SINCE = "2026-12-03";

export function usesShortFormDefault(meta) {
  const createdAt = typeof meta?.createdAt === "string" ? meta.createdAt.slice(0, 10) : "";
  return !createdAt || createdAt >= SHORT_FORM_DEFAULT_SINCE;
}

function defaultMaxScenes(meta) {
  return usesShortFormDefault(meta) ? THRESHOLDS.maxScenes : THRESHOLDS.legacyMaxScenes;
}

function defaultMaxWords(meta) {
  return usesShortFormDefault(meta)
    ? THRESHOLDS.maxVoiceoverWords
    : THRESHOLDS.legacyMaxVoiceoverWords;
}

/**
 * Scene count should be within THRESHOLDS range per SKILL.md.
 *
 * TikTok default: out-of-range is a FAIL (blocks the pipeline until the
 * content is split into parts or --long-form is explicitly passed).
 * opts.longForm (YouTube long-form opt-in) downgrades to warn.
 */
export function checkSceneCount(scenes, opts = {}) {
  const count = scenes.length;
  const plan = opts.meta?.scenePlan ?? {};
  const min = Number.isFinite(plan.minScenes) ? plan.minScenes : THRESHOLDS.minScenes;
  const max = Number.isFinite(plan.maxScenes) ? plan.maxScenes : defaultMaxScenes(opts.meta);
  if (count >= min && count <= max) {
    return [
      {
        level: "pass",
        category: "Structure",
        check: `Scene count (${min}-${max})`,
        detail: `${count} scenes${plan.minScenes || plan.maxScenes ? " (scenePlan)" : ""}`,
      },
    ];
  }
  return [
    {
      level: opts.longForm ? "warn" : "fail",
      category: "Structure",
      check: `Scene count (${min}-${max})`,
      detail: `${count} scenes${plan.minScenes || plan.maxScenes ? " (scenePlan)" : ""}`,
      fix: opts.longForm
        ? `SKILL.md recommends ${min}-${max} scenes for this package`
        : `Split into content/<dir>/pt1, pt2... (${min}-${max} scenes each) or pass --long-form`,
    },
  ];
}

/** Scene 1 must have visualType="hook" */
export function checkHookVisualType(scenes) {
  const hook = scenes[0];
  if (hook?.visualType === "hook") {
    return [
      {
        level: "pass",
        category: "Structure",
        check: "Hook scene type",
        detail: 'visualType="hook"',
      },
    ];
  }
  return [
    {
      level: "fail",
      category: "Structure",
      check: "Hook scene type",
      detail: `visualType="${hook?.visualType}"`,
      fix: 'Set Scene 1 visualType to "hook"',
    },
  ];
}

/**
 * Hook focal contract (HookScene, remotion/src/scenes/HookScene.tsx): Scene 1 must
 * carry EXACTLY one focal — bigNumber (number-led) or hookText (claim-led).
 * Both present or both absent = fail. Legacy line1/line2 shapes carry
 * neither key, so they fail with a migration pointer (spec:
 * docs/archive/spec-hook-opening-card.md §3).
 */
export function checkHookContract(scenes) {
  const hook = scenes[0];
  if (hook?.visualType !== "hook") {
    return [
      {
        level: "pass",
        category: "Structure",
        check: "Hook focal contract",
        detail: "No hook scene",
      },
    ];
  }
  const texts = hook.texts || {};
  const hasNumber = !!(texts.bigNumber ?? "").toString().trim();
  const hasClaim = !!(texts.hookText ?? "").toString().trim();
  if (hasNumber && hasClaim) {
    return [
      {
        level: "fail",
        category: "Structure",
        check: "Hook focal contract",
        detail: "bigNumber and hookText both present",
        fix: "Keep ONE focal: texts.bigNumber (number-led) or texts.hookText (claim-led) — see the HookScene docblock in remotion/src/scenes/HookScene.tsx (docs/archive/spec-hook-opening-card.md)",
      },
    ];
  }
  if (!hasNumber && !hasClaim) {
    return [
      {
        level: "fail",
        category: "Structure",
        check: "Hook focal contract",
        detail: "missing focal",
        fix: "Add texts.bigNumber (number-led) or texts.hookText (claim-led) — see the HookScene docblock in remotion/src/scenes/HookScene.tsx (docs/archive/spec-hook-opening-card.md). Legacy line1/line2 hooks must migrate to the hookText/revealText contract",
      },
    ];
  }
  return [
    {
      level: "pass",
      category: "Structure",
      check: "Hook focal contract",
      detail: hasNumber ? "bigNumber focal" : "hookText focal",
    },
  ];
}

/** Last scene must have visualType="cta" */
export function checkCTAVisualType(scenes) {
  const cta = scenes[scenes.length - 1];
  if (cta?.visualType === "cta") {
    return [
      { level: "pass", category: "Structure", check: "CTA scene type", detail: 'visualType="cta"' },
    ];
  }
  return [
    {
      level: "fail",
      category: "Structure",
      check: "CTA scene type",
      detail: `visualType="${cta?.visualType}"`,
      fix: 'Set last scene visualType to "cta"',
    },
  ];
}

/**
 * Last CTA scene must carry the standardized action slot (end-card contract,
 * see CtaScene in remotion/src/scenes/CtaScene.tsx): texts.action is the amber stamp
 * copy that renders on the final frame. Missing action = end card without a
 * call-to-action, which the shared template would render empty.
 */
export function checkCTAActionContract(scenes) {
  const cta = scenes[scenes.length - 1];
  if (cta?.visualType !== "cta") {
    return [
      {
        level: "pass",
        category: "Structure",
        check: "CTA action contract",
        detail: "No CTA scene",
      },
    ];
  }
  const action = (cta.texts?.action ?? "").trim();
  if (action) {
    return [
      {
        level: "pass",
        category: "Structure",
        check: "CTA action contract",
        detail: "texts.action present",
      },
    ];
  }
  return [
    {
      level: "fail",
      category: "Structure",
      check: "CTA action contract",
      detail: "Last CTA scene is missing texts.action",
      fix: 'Add `action: "FOLLOW FOR MORE"` (or the series variant, e.g. "FOLLOW FOR PART 2") to the last scene\'s texts — see the CtaScene docblock in remotion/src/scenes/CtaScene.tsx',
    },
  ];
}

const SENTENCE_FAMILY_BY_ID = new Map(HOOK_SENTENCE_FAMILIES.map((f) => [f.id, f]));

/**
 * Does `voiceover` execute `familyId`? Returns the label of the marker that
 * matched, or null.
 *
 * This answers "did you write the shape you named", not "is the hook good".
 * The markers are structural on purpose: a family whose only pass condition was
 * a fixed word list would rebuild the problem it replaces — the old gate
 * accepted a number or one of 13 words, so the writer optimised for those 13.
 */
function matchHookFamily(familyId, voiceover) {
  const family = HOOK_FAMILY_TESTS[familyId];
  if (!family) return null;
  const vo = voiceover || "";
  for (const hintId of family.hints || []) {
    const hint = SENTENCE_FAMILY_BY_ID.get(hintId);
    if (hint && hint.pattern.test(vo)) return hint.label;
  }
  if (family.pattern && family.pattern.test(vo)) return family.label;
  return null;
}

/**
 * Hook must contain a compelling element.
 *
 * A declared `hookFamily` on the hook scene turns this into an execution check
 * for that family. Undeclared hooks keep the old acceptance surface and gain
 * the six family markers, so a legitimate non-number hook passes; only a hook
 * that matches nothing (or a bare nameplate like `V4.1`) fails.
 */
export function checkHookCompellingElement(scenes) {
  const hook = scenes[0];
  const hookVO = hook?.voiceover || "";
  const declared = typeof hook?.hookFamily === "string" ? hook.hookFamily.trim() : "";
  const check = "Hook has compelling element";

  if (declared) {
    const family = HOOK_FAMILY_TESTS[declared];
    if (!family) {
      return [
        {
          level: "fail",
          category: "Hook",
          check,
          detail: `unknown hookFamily "${declared}"`,
          fix: `Use one of: ${HOOK_FAMILY_IDS.join(", ")}`,
        },
      ];
    }
    const executed = matchHookFamily(declared, hookVO);
    if (executed) {
      return [
        {
          level: "pass",
          category: "Hook",
          check,
          detail: `declared ${declared}, executed (${executed})`,
        },
      ];
    }
    return [
      {
        level: "fail",
        category: "Hook",
        check,
        detail: `declared ${declared} (${family.label}) but the hook does not execute it`,
        fix: `${family.missing} — rewrite the hook to execute ${family.label}, or set hookFamily to the family you actually wrote. Do not bolt on a keyword.`,
      },
    ];
  }

  const matched = HOOK_FAMILY_IDS.filter((id) => matchHookFamily(id, hookVO));
  if (matched.length > 0 || STRONG_WORD_PATTERN.test(hookVO)) {
    return [
      {
        level: "pass",
        category: "Hook",
        check,
        detail: matched.length > 0 ? `matches ${matched.join(" / ")}` : "has strong word",
      },
    ];
  }
  return [
    {
      level: "fail",
      category: "Hook",
      check,
      detail: "no hook family marker in hook VO",
      fix: `Write one of the six families and declare it as hookFamily (${HOOK_FAMILY_IDS.join(", ")}), or use a number or strong word`,
    },
  ];
}

function sceneHasBoundMotion(scene) {
  return sceneHasBoundMedia(scene) && scene.media.type === "video";
}

/**
 * Editorial check (#1542): the strongest available motion clip should open the
 * video, not sit until the payoff. This is deliberately advisory: "attractive"
 * is a judgment call, and a motion clip can be a bad hook when it spoils the
 * reveal or contradicts the opening claim. A package may keep the clip behind
 * scenes 1-2 only when `meta.hookVisualPriorityReason` records why.
 */
export function checkHookVisualPriority(scenes, meta = {}) {
  const hook = scenes?.[0] ?? null;
  if (!hook) return [];

  const hookHasMedia = sceneHasBoundMedia(hook);
  const hookHasMotion = sceneHasBoundMotion(hook);
  // The hook renderer drops background/card media: a declared clip that is not
  // evidence is still a text-only first frame in the delivered video (#299).
  const hookRendersMotion = hookHasMotion && mediaRoleOf(hook) === MEDIA_ROLE.EVIDENCE;

  if (hookRendersMotion) {
    return [
      {
        level: "pass",
        category: "Hook",
        check: HOOK_VISUAL_PRIORITY_CHECK,
        detail: `scene ${hook.id ?? 1}: motion clip ${hook.media.path}`,
      },
    ];
  }

  // Scene 2 counts as "front": the rule is hook / first two scenes, not hook
  // alone. Only ignore CTA media — a CTA clip cannot carry the opening.
  const laterMotion = scenes
    .slice(2)
    .filter((scene) => !isCtaScene(scene) && sceneHasBoundMotion(scene));

  if (laterMotion.length === 0) {
    return [
      {
        level: "pass",
        category: "Hook",
        check: HOOK_VISUAL_PRIORITY_CHECK,
        detail: hookHasMotion
          ? "hook declares video but it is not renderable evidence; no stronger motion bound after scene 2"
          : "no motion clip bound after scene 2",
      },
    ];
  }

  const declared = assetOrderReasonOf(meta);

  if (declared) {
    return [
      {
        level: "pass",
        category: "Hook",
        check: HOOK_VISUAL_PRIORITY_CHECK,
        detail: `hook keeps motion after scene 2 with declared reason (${declared.field}): ${declared.reason}`,
      },
    ];
  }

  const firstLater = laterMotion[0];
  const hookState = hookHasMedia
    ? hookHasMotion
      ? "a video that the hook renderer drops (mediaRole is not evidence)"
      : "a still image"
    : "text-only";

  return [
    {
      level: "warn",
      category: "Hook",
      check: HOOK_VISUAL_PRIORITY_CHECK,
      detail: `scene ${hook.id ?? 1} opens on ${hookState}; the first motion clip is scene ${firstLater.id ?? "?"}`,
      fix: `Use a 0.5-1.5s teaser from that clip in scene 1-2, or add meta.hookVisualPriorityReason explaining why the clip cannot open (spoiler / fact mismatch / rights).`,
    },
  ];
}

/**
 * Motion-energy ranking (#1744): among the renderable evidence clips bound to
 * the pack, the hook should be the most dynamic one — or its high-motion
 * teaser — not merely *a* video. Measured by lib/motion-score.mjs on the same
 * 0-100 scale for every candidate.
 *
 * Advisory like the two checks above: a slow official film can be the right
 * opener when it sets up the claim, and a faster montage can spoil the reveal.
 * The author can keep the slower clip by recording `meta.assetOrderReason` (or
 * the older `meta.hookVisualPriorityReason`). `meta.hookMotionScore` /
 * `meta.maxMotionScore` are optional recorded evidence; when present, the
 * measured values stay authoritative and the declared pair is reported in the
 * detail so a stale hand-written score is visible.
 */
export function checkHookMotionEnergy(scenes, meta = {}, opts = {}) {
  const verdict = evaluateHookMotion(scenes, meta, opts.motionScores ?? {});
  if (!verdict) return [];

  const bestId = verdict.bestScene?.id ?? "?";
  const declaredPair =
    Number.isFinite(meta?.hookMotionScore) && Number.isFinite(meta?.maxMotionScore)
      ? `; declared ${meta.hookMotionScore}/${meta.maxMotionScore}`
      : "";

  if (!verdict.violates) {
    return [
      {
        level: "pass",
        category: "Hook",
        check: HOOK_MOTION_ENERGY_CHECK,
        detail:
          `hook motion ${verdict.hookScore}/100; strongest clip ${verdict.maxScore}/100 ` +
          `at scene ${bestId} (ratio ${verdict.ratio})` +
          `${verdict.reason ? `; declared reason: ${verdict.reason}` : ""}${declaredPair}`,
      },
    ];
  }

  return [
    {
      level: "warn",
      category: "Hook",
      check: HOOK_MOTION_ENERGY_CHECK,
      detail:
        `hook motion ${verdict.hookScore}/100 vs strongest clip ${verdict.maxScore}/100 ` +
        `at scene ${bestId} (ratio ${verdict.ratio} < ${HOOK_MOTION_TOLERANCE})${declaredPair}`,
      fix:
        `Use scene ${bestId}'s clip — or a 1-2s high-motion teaser from it — as the hook, ` +
        `or add meta.assetOrderReason explaining why the stronger clip cannot open ` +
        `(spoiler / fact mismatch / rights / original audio).`,
    },
  ];
}

/**
 * Asset order priority (#1621): when a pack binds both stills and motion, the
 * moving picture should open the film and stills should follow as support.
 * The user rule (2026-11-29) is "move media forward; video before image; keep
 * the narrative coherent". This check is deliberately advisory: a clip can be
 * a bad opener when it spoils the reveal or contradicts the first claim, so a
 * package may keep an image first only when `meta.assetOrderReason` records why.
 *
 * It reports the first media scene, the first video scene, and every still that
 * precedes that video. Packs with no bound video pass without owing a reason —
 * pure data/text packages must not be forced to invent motion.
 */
export function checkAssetOrderPriority(scenes, meta = {}) {
  const mediaScenes = (scenes ?? []).filter(
    (scene) => !isCtaScene(scene) && sceneHasBoundMedia(scene),
  );
  if (mediaScenes.length === 0) return [];

  const first = mediaScenes[0];
  const firstVideoIndex = mediaScenes.findIndex((scene) => scene.media.type === "video");

  if (firstVideoIndex === -1) {
    return [
      {
        level: "pass",
        category: "Assets",
        check: ASSET_ORDER_CHECK,
        detail: `first media scene ${first.id ?? "?"} is ${first.media.type}; no video bound`,
      },
    ];
  }

  const firstVideo = mediaScenes[firstVideoIndex];
  const offset =
    Number.isFinite(firstVideo.media.videoStartOffsetMs) && firstVideo.media.videoStartOffsetMs > 0
      ? ` at offset ${firstVideo.media.videoStartOffsetMs}ms`
      : "";
  const firstDetail = `first media scene ${first.id ?? "?"} is ${first.media.type}; first video is scene ${firstVideo.id ?? "?"}${offset}`;

  if (firstVideoIndex === 0) {
    return [
      {
        level: "pass",
        category: "Assets",
        check: ASSET_ORDER_CHECK,
        detail: firstDetail,
      },
    ];
  }

  const imagesBefore = mediaScenes
    .slice(0, firstVideoIndex)
    .filter((scene) => scene.media.type === "image")
    .map((scene) => scene.id ?? "?");
  const reason = assetOrderReasonOf(meta);
  const imageList = imagesBefore.length > 0 ? imagesBefore.join(", ") : "none";

  if (reason) {
    return [
      {
        level: "pass",
        category: "Assets",
        check: ASSET_ORDER_CHECK,
        detail: `${firstDetail}; image-before-video scenes ${imageList}; declared reason (${reason.field}): ${reason.reason}`,
      },
    ];
  }

  return [
    {
      level: "warn",
      category: "Assets",
      check: ASSET_ORDER_CHECK,
      detail: `${firstDetail}; image-before-video scenes ${imageList}`,
      fix: `Move the video clip to the first media scene where the claim stays coherent and stills follow as support; if it cannot move (spoiler / fact mismatch / rights / voiceover timing), add meta.assetOrderReason explaining why.`,
    },
  ];
}

/**
 * Hook layout selection (#1480): does the pack's opening layout fit what the
 * opening fact can carry? Research §6 (industry-knowledge-layer-2026-11.md)
 * rules for number-led / claim-led / media-led, judged by lib/hook-layout.mjs.
 *
 * Advisory on purpose: taste-adjacent selection is a Stage 3 editorial gate
 * (scripts/short-video/hook-layout.mjs, where the cross-pack run is also
 * judged), not a CI block.
 */
function checkHookLayoutSelection(scenes, opts = {}, meta = null) {
  const evaluated = evaluateHookLayout(scenes?.[0], {
    scenes,
    meta,
    industryContext: opts.industryContext ?? null,
    sceneDurations: opts.sceneDurations,
  });
  if (evaluated.findings.length === 0) {
    return [
      {
        level: "pass",
        category: "Hook",
        check: "Hook layout selection",
        detail: `版式 ${evaluated.layout}，其硬前提成立`,
      },
    ];
  }
  return evaluated.findings.map((finding) => ({
    level: finding.level === "fail" ? "fail" : "warn",
    category: "Hook",
    check: "Hook layout selection",
    detail: `[${finding.code}] ${finding.detail}`,
    fix: finding.fix,
  }));
}

const HOOK_VISUAL_PRIORITY_CHECK = "Hook visual priority";
const HOOK_MOTION_ENERGY_CHECK = "Hook motion energy";
const ASSET_ORDER_CHECK = "Asset order priority";

function sceneHasBoundMedia(scene) {
  return Boolean(scene?.media?.path && scene?.media?.type);
}

/**
 * Why an asset-order exception is allowed is shared with #1744 in
 * asset-order-reason.mjs: `assetOrderReason` is the #1621 umbrella field, and
 * `hookVisualPriorityReason` stays valid for packs written under #1542.
 */

/**
 * First sentence of a hook, terminator included. Splitting on `[.!?]` alone
 * would cut decimals ("V4.1", "1.3 billion") — only a terminator followed by
 * whitespace or end-of-string closes the sentence.
 */
function firstHookSentence(voiceover) {
  const trimmed = (voiceover || "").trim();
  if (!trimmed) return "";
  // A terminator counts when whitespace, a closing quote/bracket, or the end
  // follows it — `He said "boom." Then…` ends at the period. Known
  // abbreviations (`U.S.`, `Dr.`) do not end the sentence; a standalone
  // capital (`Model X.`) does.
  const sentenceEnd = /[.!?](?=[\s"'”’)\]]|$)/g;
  const abbreviationEnd =
    /(?:\b(?:Mr|Mrs|Ms|Dr|Prof|Inc|Ltd|Co|Corp|vs|etc|No|St|Ave|Rd|Fig|e\.g|i\.e|a\.m|p\.m)\.|(?:\b[A-Z]\.){2,})$/;
  let match;
  while ((match = sentenceEnd.exec(trimmed))) {
    const head = trimmed.slice(0, match.index + 1);
    if (abbreviationEnd.test(head)) continue;
    return head;
  }
  return trimmed;
}

/**
 * Hook opening sentence family (#1231).
 *
 * Advisory, not a gate (#763): sentence tension cannot be judged mechanically.
 * The check reports which corpus families the FIRST SENTENCE hits, and calls
 * out the two shapes the write-side rule downgrades — question-only openers
 * (4/35) and intensity words without a concrete fact behind them (4/35).
 * Source: docs/research/competitor-video-benchmarks-research.md §10.2.
 */
export function checkHookSentenceFamily(scenes) {
  const CHECK = "Hook sentence family (first sentence)";
  const CATEGORY = "Hook";
  const hook = scenes[0];
  if (hook?.visualType !== "hook") {
    return [{ level: "pass", category: CATEGORY, check: CHECK, detail: "No hook scene" }];
  }
  const vo = hook.voiceover || "";
  const opening = firstHookSentence(vo);
  const openingFamilies = HOOK_SENTENCE_FAMILIES.filter((f) => f.pattern.test(opening));
  const priority = openingFamilies.filter((f) => f.priority);
  // The fact backing an intensity word may sit in a later hook sentence (the
  // 303 shape: "just dropped a bombshell"), so the anchor search is hook-wide.
  // A named comparison ("beats GPT-5") is a concrete fact without a digit or a
  // priority family (research §10.4 P4), so it counts as backing too.
  const anchored =
    HOOK_SENTENCE_FAMILIES.some((f) => f.priority && f.pattern.test(vo)) ||
    HOOK_CONCRETE_FACT_PATTERN.test(vo);
  const questionLed = openingFamilies.some((f) => f.id === "question");
  const intensity = HOOK_INTENSITY_PATTERN.test(vo);
  const labels = openingFamilies.map((f) => f.label).join(" + ");

  if (priority.length > 0) {
    return [
      {
        level: "pass",
        category: CATEGORY,
        check: CHECK,
        detail: labels ? `首句命中 ${labels}` : "首句命中优先族",
      },
    ];
  }
  // A declared family that is actually executed is not second-guessed: the
  // three priority families came from one corpus's opener distribution, and
  // scoring every other shape down is what pushed 26/35 packs into the same
  // number-led hook. The advisory now reports the declared shape instead.
  const declaredFamily = typeof hook.hookFamily === "string" ? hook.hookFamily.trim() : "";
  if (declaredFamily && matchHookFamily(declaredFamily, vo)) {
    const family = HOOK_FAMILY_TESTS[declaredFamily];
    return [
      {
        level: "pass",
        category: CATEGORY,
        check: CHECK,
        detail: `声明 ${declaredFamily}（${family.label}）并已执行`,
      },
    ];
  }
  if (questionLed) {
    return [
      {
        level: "warn",
        category: CATEGORY,
        check: CHECK,
        detail: "首句是提问式（竞品 4/35，头三族各 9–11/35）",
        fix: "改用规模/最高级、数量锚点或 just + 事件开场；提问式只有在同句带具体数字锚点时保留（405 形状）",
      },
    ];
  }
  if (intensity && !anchored) {
    return [
      {
        level: "warn",
        category: CATEGORY,
        check: CHECK,
        detail: "强度词没有具体事实兜底（insane/massive 一类在竞品里只 4/35）",
        fix: "给强度词补一个具体事实锚点（数字、规模/最高级、just + 事件，或点名的对照如 beats GPT-5），否则删掉它",
      },
    ];
  }
  return [
    {
      level: "warn",
      category: CATEGORY,
      check: CHECK,
      detail: "首句未命中先头三族（规模/最高级、数量锚点、just + 事件）",
      fix: `两条路：把首句改成头族锚点（最大/最强/第一次、一个具体数字、[主体] just [事件]），或者写出六族中的另一族并在 hook 场景声明 hookFamily（${HOOK_FAMILY_IDS.join(", ")}）——声明后本项改判该族的执行情况，不再比较首句族分布`,
    },
  ];
}

/**
 * Hook duration against the competitor band (#1231).
 *
 * Measured on the voiceover take (`opts.sceneDurations` = post-render
 * `audio/scene-durations.json`, in voiceover seconds), not on the rendered
 * clip: the clip adds the 0.5s recording buffer (lib/timeline.mjs). Before TTS
 * the length is projected from the word count at the #252 budget rate, so the
 * write step sees the number while it can still change.
 *
 * Advisory, not a gate: the corpus p25–p75 band is 2.5s wide and long-narrative
 * accounts legitimately run 7–8s hooks (research §10.2 / §10.3).
 */
export function checkHookDuration(scenes, opts = {}) {
  const CHECK = `Hook duration (${THRESHOLDS.hookTargetMinSec.toFixed(1)}–${THRESHOLDS.hookTargetMaxSec.toFixed(1)}s target)`;
  const CATEGORY = "Hook";
  const hook = scenes[0];
  if (hook?.visualType !== "hook") {
    return [{ level: "pass", category: CATEGORY, check: CHECK, detail: "No hook scene" }];
  }
  const vo = hook.voiceover || "";
  const t = THRESHOLDS;
  const target = `${t.hookTargetMinSec}–${t.hookTargetMaxSec}s`;
  const observed = `${t.hookObservedMinSec}–${t.hookObservedMaxSec}s`;
  const wps = t.voiceoverEstimateWps;
  // Word bands are integer projections at the budget rate: the low edge is
  // ceil(min·wps) and the high edge floor(max·wps) so every word count in the
  // band still projects inside the seconds band (4.5–5.0s → 12 words;
  // 4.1–6.6s → 11–16 words).
  const wordBand = (minSec, maxSec) => {
    const lo = Math.ceil(minSec * wps);
    const hi = Math.floor(maxSec * wps);
    return lo === hi ? `约 ${lo} 词` : `约 ${lo}–${hi} 词`;
  };
  const targetWords = wordBand(t.hookTargetMinSec, t.hookTargetMaxSec);
  const acceptWords = wordBand(t.hookObservedMinSec, t.hookObservedMaxSec);

  const rows = Array.isArray(opts.sceneDurations) ? opts.sceneDurations : [];
  const row = rows.find((r) => r && Number.isFinite(r.duration) && r.sceneId === (hook.id ?? 1));
  if (row) {
    const sec = row.duration;
    if (sec >= t.hookTargetMinSec && sec <= t.hookTargetMaxSec) {
      return [
        {
          level: "pass",
          category: CATEGORY,
          check: CHECK,
          detail: `实测 ${sec.toFixed(2)}s — 目标 ${target}`,
        },
      ];
    }
    if (sec >= t.hookObservedMinSec && sec <= t.hookObservedMaxSec) {
      return [
        {
          level: "pass",
          category: CATEGORY,
          check: CHECK,
          detail: `实测 ${sec.toFixed(2)}s — 目标 ${target}，在实测带 ${observed} 内`,
        },
      ];
    }
    return [
      {
        level: "warn",
        category: CATEGORY,
        check: CHECK,
        detail: `实测 ${sec.toFixed(2)}s — 超出实测带 ${observed}（目标 ${target}）`,
        fix: `删/加 hook VO 到${targetWords}（可接受${acceptWords}；目标 ${target}），改完以 audio/scene-durations.json 复测`,
      },
    ];
  }

  const words = vo.split(/\s+/).filter(Boolean).length;
  if (words === 0) {
    return [{ level: "pass", category: CATEGORY, check: CHECK, detail: "No hook voiceover" }];
  }
  const projected = words / wps;
  const measured = `预估 ${projected.toFixed(1)}s（${words} 词 @${wps} 词/秒）`;
  if (projected >= t.hookTargetMinSec && projected <= t.hookTargetMaxSec) {
    return [
      { level: "pass", category: CATEGORY, check: CHECK, detail: `${measured} — 目标 ${target}` },
    ];
  }
  if (projected >= t.hookObservedMinSec && projected <= t.hookObservedMaxSec) {
    return [
      {
        level: "pass",
        category: CATEGORY,
        check: CHECK,
        detail: `${measured} — 目标 ${target}，在实测带 ${observed} 内`,
      },
    ];
  }
  return [
    {
      level: "warn",
      category: CATEGORY,
      check: CHECK,
      detail: `${measured} — 超出实测带 ${observed}（目标 ${target}）`,
      fix: `${projected > t.hookObservedMaxSec ? "删词" : "补词"}到${targetWords}（可接受${acceptWords}；目标 ${target}）；TTS 后以 audio/scene-durations.json 复测`,
    },
  ];
}

/** No em/en/double dashes in any scene's VO or texts */
export function checkNoEmDashes(scenes) {
  const found = [];
  for (const scene of scenes) {
    const vo = scene.voiceover || "";
    const texts = JSON.stringify(scene.texts || "");
    if (DASH_PATTERN.test(vo) || DASH_PATTERN.test(texts)) {
      found.push(scene.id);
    }
  }
  if (found.length === 0) {
    return [{ level: "pass", category: "De-AI", check: "No em/en/double dashes" }];
  }
  return [
    {
      level: "fail",
      category: "De-AI",
      check: "No em/en/double dashes",
      detail: `Found in scenes: ${found.join(", ")}`,
      fix: "Replace with space, period, or line break",
    },
  ];
}

/** No AI vocabulary blacklist words in voiceover */
export function checkNoAIVocabulary(scenes) {
  const hits = [];
  for (const scene of scenes) {
    const vo = sceneVO(scene);
    for (const word of AI_BLACKLIST) {
      if (vo.includes(word)) {
        hits.push({ scene: scene.id, word });
      }
    }
  }
  if (hits.length === 0) {
    return [{ level: "pass", category: "De-AI", check: "No AI vocabulary blacklist words" }];
  }
  const detail = hits.map((h) => `"${h.word}" (scene ${h.scene})`).join(", ");
  return [
    {
      level: "fail",
      category: "De-AI",
      check: "No AI vocabulary blacklist words",
      detail,
      fix: "Replace with spoken equivalent (leverage→use, delve→look at, etc.)",
    },
  ];
}

/** Hook must not start with written-style opener */
export function checkNoWrittenOpener(scenes) {
  const hookVO = scenes[0]?.voiceover || "";
  if (!WRITTEN_OPENER_PATTERN.test(hookVO)) {
    return [{ level: "pass", category: "De-AI", check: "Hook is spoken, not written" }];
  }
  return [
    {
      level: "fail",
      category: "De-AI",
      check: "Hook is spoken not written",
      detail: "Scene 1 opens with written-style opener",
      fix: "Open on the payoff, not a setup phrase",
    },
  ];
}

/** B4: Hook VO and on-screen text should use different words (three-tier) */
export function checkHookDiffersFromText(scenes) {
  const hook = scenes[0] || {};
  const hookVO = (hook.voiceover || "").toLowerCase();
  const hookTexts = sceneTexts(hook);
  const hookWords = hookVO.split(/\s+/).filter((w) => w.length > 3);
  if (hookWords.length === 0) {
    return [
      {
        level: "pass",
        category: "De-AI",
        check: "Hook VO differs from on-screen text",
        detail: "(no VO to compare)",
      },
    ];
  }
  const overlap = hookWords.filter((w) => hookTexts.includes(w));
  const overlapRatio = overlap.length / hookWords.length;
  if (overlapRatio >= THRESHOLDS.hookTextOverlapFailThreshold) {
    return [
      {
        level: "fail",
        category: "De-AI",
        check: "Hook VO differs from on-screen text",
        detail: `${overlap.length}/${hookWords.length} words overlap (${Math.round(overlapRatio * 100)}%)`,
        fix: "Use different words for on-screen text (different angle on same promise)",
      },
    ];
  }
  if (overlapRatio >= THRESHOLDS.hookTextOverlapWarnThreshold) {
    return [
      {
        level: "warn",
        category: "De-AI",
        check: "Hook VO vs on-screen text",
        detail: `${overlap.length}/${hookWords.length} words overlap (${Math.round(overlapRatio * 100)}%)`,
        fix: "Use different words for on-screen text (different angle on same promise)",
      },
    ];
  }
  return [
    {
      level: "pass",
      category: "De-AI",
      check: "Hook VO differs from on-screen text",
      detail: `${overlap.length}/${hookWords.length} words overlap`,
    },
  ];
}

/** Last scene must not have dead closer phrases */
export function checkNoDeadClosers(scenes) {
  const lastVO = (scenes[scenes.length - 1]?.voiceover || "").toLowerCase();
  if (!DEAD_CLOSER_PATTERN.test(lastVO)) {
    return [
      { level: "pass", category: "De-AI", check: "No dead closer ('thanks for watching' etc.)" },
    ];
  }
  return [
    {
      level: "fail",
      category: "De-AI",
      check: "No dead closer in last scene",
      detail: "Last scene ends on generic engagement bait",
      fix: "End on the loop-close line or one specific ask",
    },
  ];
}

/** B2 (partial): Hook must not start with a greeting */
export function checkNoGreeting(scenes) {
  const hookVO = (scenes[0]?.voiceover || "").toLowerCase();
  if (!hookVO) {
    return [{ level: "pass", category: "De-AI", check: "No greeting opener in hook" }];
  }
  const firstWords = hookVO.split(/\s+/).slice(0, THRESHOLDS.greetingCheckWords).join(" ");
  if (GREETING_PATTERN.test(firstWords)) {
    return [
      {
        level: "fail",
        category: "De-AI",
        check: "No greeting opener in hook",
        detail: "Hook starts with a greeting word",
        fix: "Open on the payoff, not a greeting. Cut 'hey', 'hi', 'what's up', etc.",
      },
    ];
  }
  return [{ level: "pass", category: "De-AI", check: "No greeting opener in hook" }];
}

/** SEO keywords must appear in >=2 scenes */
export function checkSEOKeywords(scenes) {
  const results = [];
  for (const kw of TARGET_KEYWORDS) {
    let count = 0;
    for (const scene of scenes) {
      const vo = sceneVO(scene);
      const texts = sceneTexts(scene);
      if (vo.includes(kw) || texts.includes(kw)) count++;
    }
    if (count >= 2) {
      results.push({
        level: "pass",
        category: "SEO",
        check: `Keyword "${kw}" in ≥2 scenes`,
        detail: `${count} scenes`,
      });
    } else {
      results.push({
        level: "fail",
        category: "SEO",
        check: `Keyword "${kw}" in ≥2 scenes`,
        detail: `${count} scenes`,
        fix: `Add "${kw}" to voiceover or on-screen text in more scenes`,
      });
    }
  }
  return results;
}

/** >=2 scenes must mention a source */
export function checkSourceAttribution(scenes) {
  let count = 0;
  for (const scene of scenes) {
    const vo = scene.voiceover || "";
    if (SOURCE_PATTERN.test(vo)) count++;
  }
  if (count >= 2) {
    return [
      {
        level: "pass",
        category: "Content",
        check: "Source attribution (≥2 scenes)",
        detail: `${count} scenes`,
      },
    ];
  }
  return [
    {
      level: "fail",
      category: "Content",
      check: "Source attribution (≥2 scenes)",
      detail: `${count} scenes`,
      fix: 'Add "Bloomberg reported..." or "Liang said..." to voiceover',
    },
  ];
}

/** >=50% of scenes should contain numbers/data points */
export function checkShareWorthyData(scenes) {
  let dataScenes = 0;
  for (const scene of scenes) {
    const vo = scene.voiceover || "";
    const texts = JSON.stringify(scene.texts || "");
    if (/\$?\d+[.,]?\d*/.test(vo + texts)) dataScenes++;
  }
  if (dataScenes >= scenes.length * 0.5) {
    return [
      {
        level: "pass",
        category: "Content",
        check: "Share-worthy data points (≥50% scenes have numbers)",
        detail: `${dataScenes}/${scenes.length} scenes`,
      },
    ];
  }
  return [
    {
      level: "fail",
      category: "Content",
      check: "Share-worthy data points",
      detail: `${dataScenes}/${scenes.length} scenes have numbers`,
      fix: "Add concrete numbers to more scenes",
    },
  ];
}

/** Total voiceover should fit the profile's duration ceiling (see maxVoiceoverWords) */
export function checkVoiceoverWordCount(scenes, opts = {}) {
  const plan = opts.meta?.scenePlan ?? {};
  const maxWords = Number.isFinite(plan.maxVoiceoverWords)
    ? plan.maxVoiceoverWords
    : defaultMaxWords(opts.meta);
  const totalWords = scenes.reduce(
    (sum, s) => sum + (s.voiceover || "").split(/\s+/).filter(Boolean).length,
    0,
  );
  if (totalWords <= maxWords) {
    return [
      {
        level: "pass",
        category: "Duration",
        check: `Total voiceover words (≤${maxWords})`,
        detail: `${totalWords} words (~${(totalWords / THRESHOLDS.voiceoverEstimateWps).toFixed(0)}s)`,
      },
    ];
  }
  return [
    {
      level: opts.longForm ? "warn" : "fail",
      category: "Duration",
      check: `Total voiceover words (≤${maxWords})`,
      detail: `${totalWords} words`,
      fix: opts.longForm
        ? `May exceed the package duration — consider trimming (limit: ${maxWords} words)`
        : `Split VO across content/<dir>/pt1, pt2... (≤${maxWords} words each) or pass --long-form`,
    },
  ];
}

/**
 * A long plan must say why (user decision 2026-12-03). The default is the
 * 30–40s short form; going longer is allowed, but only with an explicit
 * scenePlan plus a one-sentence reason, so length cannot drift back by habit.
 * Packages created before 2026-12-03 are grandfathered.
 */
export function checkScenePlanJustification(meta, opts = {}) {
  // Legacy packages keep their aggregate unchanged: this check adds no row at
  // all before the 2026-12-03 short-form default, so re-auditing an old pack
  // does not look like a new problem.
  if (!usesShortFormDefault(meta)) return [];
  const plan = meta?.scenePlan ?? {};
  const planSec = Number.isFinite(plan.maxDurationSec) ? plan.maxDurationSec : null;
  const planWords = Number.isFinite(plan.maxVoiceoverWords) ? plan.maxVoiceoverWords : null;
  const longBySec = planSec !== null && planSec > THRESHOLDS.defaultTargetDurationSec;
  const longByWords = planWords !== null && planWords > THRESHOLDS.maxVoiceoverWords;
  let rows;
  if (!longBySec && !longByWords) {
    rows = [
      {
        level: "pass",
        category: "Duration",
        check: "Short-form default (30–40s)",
        detail: `within the short default (≤${THRESHOLDS.defaultTargetDurationSec}s / ≤${THRESHOLDS.maxVoiceoverWords} words)`,
      },
    ];
  } else {
    const what = [
      planSec !== null ? `${planSec}s` : null,
      planWords !== null ? `${planWords} words` : null,
    ]
      .filter(Boolean)
      .join(" / ");
    const reason = typeof plan.reason === "string" ? plan.reason.trim() : "";
    rows =
      reason.length >= 8
        ? [
            {
              level: "pass",
              category: "Duration",
              check: "Short-form default (30–40s)",
              detail: `long plan ${what} — ${reason}`,
            },
          ]
        : [
            {
              level: opts.longForm ? "warn" : "fail",
              category: "Duration",
              check: "Short-form default (30–40s)",
              detail: `scenePlan declares ${what} without scenePlan.reason`,
              fix: `Cut to the 30–40s default (≤${THRESHOLDS.maxVoiceoverWords} words, ≤${THRESHOLDS.maxScenes} scenes), or keep the long plan and add one sentence meta.scenePlan.reason`,
            },
          ];
  }
  // A scenePlan is a gate range, not a quota (#1879): minScenes === maxScenes
  // pins the cut to one scene count — the habit that fixed the 2026-12 packs
  // at 6 scenes / 40–49s and left no <30s cut in the library. Warn, do not
  // fail: those packs stay re-auditable, while new ones are told to let the
  // story spine pick the count from a range.
  const planMinScenes = Number.isFinite(plan.minScenes) ? plan.minScenes : null;
  const planMaxScenes = Number.isFinite(plan.maxScenes) ? plan.maxScenes : null;
  if (planMinScenes !== null && planMaxScenes !== null && planMinScenes === planMaxScenes) {
    rows.push({
      level: "warn",
      category: "Duration",
      check: "Scene count plan is a range",
      detail: `scenePlan locks the cut at ${planMinScenes} scenes (minScenes = maxScenes)`,
      fix: "Declare a range instead of a single count (single-point brief: 3–4; default: 3–6) and let the story spine pick the scene count",
    });
  }
  return rows;
}

/**
 * Content-shape length decision (2026-12-22 user ruling). Every new package
 * must decide which tier the story itself calls for instead of drifting into
 * the 30–40s default by habit:
 *   - single-point: one result + one evidence + one takeaway → 20–28s short cut
 *     (3–4 scenes, ≤54 VO words since 2026-12-26 — ≤70 for 2026-12-23…25 packs,
 *     maxDurationSec 28);
 *   - standard: two or more independent beats (a launch plus several benchmarks,
 *     a timeline, a comparison) → 30–40s default;
 *   - long: genuinely needs 45–70s, with a reason.
 * The decision and its one-sentence reason live in `meta.lengthDecision`.
 * Packs created before 2026-12-23 are grandfathered (already delivered work is
 * not retro-failed); missing createdAt is treated as legacy here so test
 * fixtures and old packs keep their old result.
 */
const LENGTH_DECISION_ENFORCED_FROM = "2026-12-23";
const LENGTH_DECISION_TIERS = ["single-point", "standard", "long"];
// 2026-12-26: the single-point brief allowed up to 70 words for its 28s
// ceiling. Measured takes deliver ~2.1 words/s (0.48s/word) plus breaths and
// the tail, so 28s holds ≈54 words — mureka-v9-6 (65 words, created
// 2026-12-23) rendered to 33.3s against its own ≤28s declaration and passed
// `--pre`, because the word budget was the only number anybody checked. New
// packs declare ≤54 words; packs created before 2026-12-26 keep the 70-word
// cap so already delivered work is not retro-failed.
const SINGLE_POINT_WORD_CAP_ENFORCED_FROM = "2026-12-26";
const SINGLE_POINT_MAX_WORDS = 54;
const SINGLE_POINT_MAX_WORDS_LEGACY = 70;

function singlePointWordCap(meta) {
  const createdAt = typeof meta?.createdAt === "string" ? meta.createdAt.slice(0, 10) : "";
  return createdAt >= SINGLE_POINT_WORD_CAP_ENFORCED_FROM
    ? SINGLE_POINT_MAX_WORDS
    : SINGLE_POINT_MAX_WORDS_LEGACY;
}

function lengthDecisionEnforced(meta) {
  const createdAt = typeof meta?.createdAt === "string" ? meta.createdAt.slice(0, 10) : "";
  return Boolean(createdAt) && createdAt >= LENGTH_DECISION_ENFORCED_FROM;
}

export function checkLengthDecision(meta, opts = {}) {
  if (!lengthDecisionEnforced(meta)) return [];
  const decision = meta?.lengthDecision;
  const fail = (detail, fix) => [
    {
      level: opts.longForm ? "warn" : "fail",
      category: "Duration",
      check: "Length tier decision",
      detail,
      fix,
    },
  ];
  if (!decision || typeof decision !== "object" || Array.isArray(decision)) {
    return fail(
      "meta.lengthDecision is missing — the cut length was not chosen from the story shape",
      'Add meta.lengthDecision: { tier: "single-point" | "standard" | "long", reason: "one sentence on the content shape" }',
    );
  }
  const tier = decision.tier;
  const reason = typeof decision.reason === "string" ? decision.reason.trim() : "";
  if (!LENGTH_DECISION_TIERS.includes(tier)) {
    return fail(
      `meta.lengthDecision.tier is ${JSON.stringify(tier)} — expected one of ${LENGTH_DECISION_TIERS.join(", ")}`,
      'Set tier to "single-point" (one result + one evidence + one takeaway), "standard" (multiple beats), or "long" (requires reason)',
    );
  }
  if (reason.length < 8) {
    return fail(
      `meta.lengthDecision.reason is missing or too short for tier "${tier}"`,
      "Write one sentence explaining why the story's content shape fits this tier",
    );
  }
  const plan = meta?.scenePlan ?? {};
  if (tier === "single-point") {
    const maxSec = Number.isFinite(plan.maxDurationSec) ? plan.maxDurationSec : null;
    const maxWords = Number.isFinite(plan.maxVoiceoverWords) ? plan.maxVoiceoverWords : null;
    const minScenes = Number.isFinite(plan.minScenes) ? plan.minScenes : null;
    const maxScenes = Number.isFinite(plan.maxScenes) ? plan.maxScenes : null;
    const wordCap = singlePointWordCap(meta);
    const fitsShortCut =
      maxSec !== null &&
      maxSec <= 28 &&
      maxWords !== null &&
      maxWords <= wordCap &&
      maxScenes !== null &&
      maxScenes <= 4 &&
      minScenes !== null &&
      minScenes >= 3;
    if (!fitsShortCut) {
      return fail(
        `lengthDecision.tier is single-point, but scenePlan is not the 20–28s short cut (3–4 scenes / ≤${wordCap} words / ≤28s)`,
        `Set scenePlan: { minScenes: 3, maxScenes: 4, maxVoiceoverWords: ${wordCap}, maxDurationSec: 28 } and write the 50–${wordCap} word short script, or reclassify the tier as standard if the story has multiple beats`,
      );
    }
    return [
      {
        level: "pass",
        category: "Duration",
        check: "Length tier decision",
        detail: `single-point short cut (≤28s / ≤${wordCap} words / 3–4 scenes) — ${reason}`,
      },
    ];
  }
  if (tier === "standard") {
    const overSec = Number.isFinite(plan.maxDurationSec) && plan.maxDurationSec > 40;
    const overWords = Number.isFinite(plan.maxVoiceoverWords) && plan.maxVoiceoverWords > 100;
    const overScenes = Number.isFinite(plan.maxScenes) && plan.maxScenes > 6;
    if (overSec || overWords || overScenes) {
      return fail(
        "lengthDecision.tier is standard, but scenePlan exceeds the 30–40s default (≤40s / ≤100 words / ≤6 scenes)",
        'Use the standard scenePlan (maxDurationSec 40, maxVoiceoverWords 100, maxScenes 6) or reclassify tier as "long" with scenePlan.reason',
      );
    }
    return [
      {
        level: "pass",
        category: "Duration",
        check: "Length tier decision",
        detail: `standard 30–40s cut — ${reason}`,
      },
    ];
  }
  return [
    {
      level: "pass",
      category: "Duration",
      check: "Length tier decision",
      detail: `long cut — ${reason}`,
    },
  ];
}

/** Every voiceover line should be sayable in one breath (<=25 words per sentence) */
export function checkOneBreath(scenes) {
  const longLines = [];
  for (const scene of scenes) {
    const vo = scene.voiceover || "";
    const sentences = vo.split(/[.!?\n]+/).filter((s) => s.trim().length > 0);
    for (const sentence of sentences) {
      const wordCount = sentence.trim().split(/\s+/).length;
      if (wordCount > THRESHOLDS.maxOneBreathWords) {
        longLines.push({ scene: scene.id, words: wordCount });
      }
    }
  }
  if (longLines.length === 0) {
    return [
      {
        level: "pass",
        category: "De-AI",
        check: `All voiceover lines ≤${THRESHOLDS.maxOneBreathWords} words (one breath)`,
      },
    ];
  }
  const detail = longLines
    .slice(0, 3)
    .map((l) => `scene ${l.scene}: ${l.words}w`)
    .join(", ");
  return [
    {
      level: "warn",
      category: "De-AI",
      check: `One-breath check (≤${THRESHOLDS.maxOneBreathWords} words per sentence)`,
      detail: `${longLines.length} lines exceed 25 words (${detail})`,
      fix: "Split long lines at natural breath points",
    },
  ];
}

/**
 * Hook on-screen text should contain a company name for subject visibility.
 *
 * Company sources (in priority order):
 * 1. meta.keyEntities.companies — the video's own company list (dynamic)
 * 2. scene.texts.subject — hook template renders this field
 * 3. KNOWN_COMPANIES — hardcoded fallback (backwards compat when no meta)
 *
 * @param {Array} scenes - scene-data array
 * @param {Object} [meta] - video meta with keyEntities.companies array
 * @returns {Array} result objects
 */
export function checkSubjectVisibility(scenes, meta) {
  const hookTexts = sceneTexts(scenes[0] || {});

  // 1. Dynamic: meta.keyEntities.companies (primary source)
  const metaCompanies = meta?.keyEntities?.companies;
  if (Array.isArray(metaCompanies) && metaCompanies.length > 0) {
    const hasCompany = metaCompanies.some((c) => hookTexts.includes(c.toLowerCase()));
    if (hasCompany) {
      return [
        {
          level: "pass",
          category: "Hook",
          check: "Subject visibility in hook",
          detail: "Company name in on-screen text (from meta)",
        },
      ];
    }
  }

  // 2. Secondary: scene.texts.subject field (hook template renders this)
  if (hookTexts && scenes[0]?.texts?.subject) {
    return [
      {
        level: "pass",
        category: "Hook",
        check: "Subject visibility in hook",
        detail: "Company name in on-screen text (subject field)",
      },
    ];
  }

  // 3. Fallback: KNOWN_COMPANIES list (backwards compat when meta not passed)
  const hasKnownCompany = KNOWN_COMPANIES.some((c) => hookTexts.includes(c));
  if (hasKnownCompany) {
    return [
      {
        level: "pass",
        category: "Hook",
        check: "Subject visibility in hook",
        detail: "Company name in on-screen text",
      },
    ];
  }
  return [
    {
      level: "warn",
      category: "Hook",
      check: "Subject visibility in hook",
      detail: "No company name in hook on-screen text",
      fix: "Ensure logo + name are large enough (≥60px, white or brand color)",
    },
  ];
}

/** Series meta must be complete if present */
export function checkSeriesMeta(seriesMeta) {
  if (!seriesMeta) return [];
  if (seriesMeta.partNumber && seriesMeta.totalParts && seriesMeta.seriesId) {
    return [
      {
        level: "pass",
        category: "Series",
        check: "Series meta",
        detail: `Part ${seriesMeta.partNumber}/${seriesMeta.totalParts} of "${seriesMeta.seriesId}"`,
      },
    ];
  }
  return [
    {
      level: "fail",
      category: "Series",
      check: "Series meta",
      detail: "Missing required fields",
      fix: "Ensure partNumber, totalParts, seriesId are set",
    },
  ];
}

/** No clickbait patterns in any scene */
export function checkClickbait(scenes) {
  let count = 0;
  for (const scene of scenes) {
    const vo = scene.voiceover || "";
    if (CLICKBAIT_PATTERNS.some((p) => p.test(vo))) count++;
  }
  if (count === 0) {
    return [{ level: "pass", category: "Penalty", check: "No clickbait patterns in any scene" }];
  }
  return [
    {
      level: "fail",
      category: "Penalty",
      check: "No clickbait in any scene",
      detail: `${count} scenes contain clickbait language`,
      fix: "Rewrite to be factual but dramatic",
    },
  ];
}

/** No unverified "sources say" without attribution */
export function checkUnverifiedClaims(scenes) {
  let count = 0;
  for (const scene of scenes) {
    const vo = scene.voiceover || "";
    if (/\bsources say\b/i.test(vo) && !NAMED_SOURCE_PATTERN.test(vo)) count++;
  }
  if (count === 0) {
    return [{ level: "pass", category: "Penalty", check: "No unverified 'sources say' claims" }];
  }
  return [
    {
      level: "fail",
      category: "Penalty",
      check: "No unverified claims",
      detail: `${count} scenes use 'sources say' without attribution`,
      fix: "Replace with specific source: 'Bloomberg reported...'",
    },
  ];
}

/** No cross-platform watermark references */
export function checkNoWatermarks(scenes) {
  for (const scene of scenes) {
    const allText = JSON.stringify(scene);
    if (WATERMARK_PATTERN.test(allText)) {
      return [
        {
          level: "fail",
          category: "Penalty",
          check: "No cross-platform watermarks",
          detail: "Found platform reference in scene data",
          fix: "Remove cross-platform references",
        },
      ];
    }
  }
  return [
    {
      level: "pass",
      category: "Penalty",
      check: "No cross-platform watermark references in scene data",
    },
  ];
}

/** Voiceover lines should vary in length (not all teleprompter-uniform) */
export function checkTeleprompterRhythm(scenes) {
  const voLengths = scenes.filter((s) => s.voiceover).map((s) => s.voiceover.split(/\s+/).length);
  if (voLengths.length <= 2) {
    return [
      {
        level: "pass",
        category: "De-AI",
        check: "Voiceover line length variation",
        detail: "Too few lines to check",
      },
    ];
  }
  const avg = voLengths.reduce((a, b) => a + b, 0) / voLengths.length;
  const allSimilar = voLengths.every(
    (l) => Math.abs(l - avg) / avg < THRESHOLDS.teleprompterMaxDeviation,
  );
  if (allSimilar) {
    return [
      {
        level: "warn",
        category: "De-AI",
        check: "Teleprompter rhythm",
        detail: "All voiceover lines are similar length (~15% of each other)",
        fix: "Add a short punch line between long ones to break the rhythm",
      },
    ];
  }
  return [
    {
      level: "pass",
      category: "De-AI",
      check: "Voiceover line length variation",
      detail: "Lines vary in length (natural rhythm)",
    },
  ];
}

/** No CTA stacking (3+ CTAs in one scene) */
export function checkCTAStacking(scenes) {
  let stacks = 0;
  for (const scene of scenes) {
    const vo = scene.voiceover || "";
    const ctaCount = (vo.match(CTA_PATTERN) || []).length;
    if (ctaCount >= THRESHOLDS.ctaStackThreshold) stacks++;
  }
  if (stacks === 0) {
    return [
      {
        level: "pass",
        category: "De-AI",
        check: `No CTA stacking (≥${THRESHOLDS.ctaStackThreshold} CTAs in one scene)`,
      },
    ];
  }
  return [
    {
      level: "warn",
      category: "De-AI",
      check: "CTA stacking",
      detail: `${stacks} scenes have 3+ calls to action`,
      fix: "Use one clear ask per scene",
    },
  ];
}

/**
 * Video should target one primary goal (<=2 goal signals).
 *
 * Three explicit CTA verb categories (spec: removed "completion" category
 * which was too broad — "see", "look", "here is" are narration, not CTAs):
 * - engagement: follow, subscribe
 * - interaction: comment, tell, ask, question
 * - amplification: share, save
 */
export function checkPrimaryGoal(scenes) {
  const goalIndicators = {
    engagement: /\bfollow|subscribe\b/i,
    interaction: /\bcomment|tell|ask|question\b/i,
    amplification: /\bshare|save\b/i,
  };
  const allVO = scenes.map((s) => s.voiceover || "").join(" ");
  let goalCount = 0;
  for (const pattern of Object.values(goalIndicators)) {
    if (pattern.test(allVO)) goalCount++;
  }
  if (goalCount <= THRESHOLDS.maxGoalSignals) {
    return [
      {
        level: "pass",
        category: "De-AI",
        check: "Clear primary goal (≤2 goal signals)",
        detail: `${goalCount} goals detected`,
      },
    ];
  }
  return [
    {
      level: "warn",
      category: "De-AI",
      check: "Primary goal focus",
      detail: `${goalCount} goal signals detected`,
      fix: "Focus on one primary goal per video",
    },
  ];
}

/** Three-tier repetition: body scenes' on-screen text must not repeat a
 *  verbatim voiceover phrase (VO + subtitle + on-screen all-same = noise).
 *  Hook (scene 1) and CTA (last) are excluded — they carry their own rules. */
export function checkBodyTextVoRedundancy(scenes) {
  const minWords = THRESHOLDS.bodyTextDuplicateMinWords;
  const warns = [];

  for (let i = 1; i < scenes.length - 1; i++) {
    const scene = scenes[i];
    const vo = normalizeForCompare(scene.voiceover);
    const texts = normalizeForCompare(JSON.stringify(scene.texts || ""));
    if (!vo || !texts) continue;

    // Sliding window over VO words; any window appearing verbatim in the
    // on-screen text is a three-tier repetition.
    const words = vo.split(" ");
    for (let j = 0; j + minWords <= words.length; j++) {
      const phrase = words.slice(j, j + minWords).join(" ");
      const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (new RegExp(`\\b${escaped}\\b`).test(texts)) {
        warns.push({
          level: "warn",
          category: "De-AI",
          check: "On-screen text duplicates VO (three-tier repetition)",
          detail: `Scene ${scene.id}: "${phrase}" appears verbatim in voiceover and on-screen text`,
          fix: "Vary the wording — VO, subtitle and on-screen text should each carry different words",
        });
        break;
      }
    }
  }

  if (warns.length === 0) {
    return [
      {
        level: "pass",
        category: "De-AI",
        check: "On-screen text differs from VO (body scenes)",
      },
    ];
  }
  return warns;
}

/** Lowercase, strip punctuation/symbols, collapse whitespace for comparison. */
function normalizeForCompare(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Semantic consistency check — detects contradictions between voiceover
 * and on-screen text within the same scene.
 *
 * Uses a curated contradiction table. Both sides are matched on WORD
 * BOUNDARIES: the previous substring matching let "illegal" satisfy the
 * "legal" term, so a scene that agreed with itself could still be flagged
 * (#763).
 *
 * Pairs that need entity scope to be a contradiction are deliberately absent:
 * "up"/"down" (`up 3%` alongside `costs down` is agreement, not contradiction)
 * and "restricted"/"available" (a chip can be export-restricted and available
 * in China in the same breath). What remains flips a fact, not a direction.
 *
 * Comparison scenes (texts containing "vs"/"VS") get WARN only — antonyms
 * are expected when contrasting two different entities. Non-comparison
 * scenes get FAIL — the VO and text should agree.
 *
 * Limitations:
 * - Rule-based, not semantic understanding. May miss subtle contradictions
 *   requiring world knowledge.
 * - The Agent should still do a manual cross-reference pass before running
 *   the pipeline. This check is a safety net, not a replacement.
 */
export function checkSemanticConsistency(scenes) {
  // [voTerm, textTerm, description]
  // voTerm: if found in voiceover (case-insensitive, word-boundary)
  // textTerm: if found in on-screen text (case-insensitive, word-boundary)
  const CONTRADICTION_PAIRS = [
    ["restricted", "can buy", "VO says 'restricted' but text says 'can buy'"],
    ["export-restricted", "can buy", "VO says 'export-restricted' but text says 'can buy'"],
    ["illegal", "can buy", "VO says 'illegal' but text says 'can buy'"],
    ["not allowed", "can buy", "VO says 'not allowed' but text says 'can buy'"],
    ["banned", "can buy", "VO says 'banned' but text says 'can buy'"],
    ["banned", "legal", "VO says 'banned' but text says 'legal'"],
    ["legal", "banned", "VO says 'legal' but text says 'banned'"],
    ["legal", "illegal", "VO says 'legal' but text says 'illegal'"],
    ["clean", "accused", "VO says 'clean' but text says 'accused'"],
    ["clean", "guilty", "VO says 'clean' but text says 'guilty'"],
    ["rejected", "accepted", "VO says 'rejected' but text says 'accepted'"],
    ["rejected", "approved", "VO says 'rejected' but text says 'approved'"],
    ["raises", "lowers", "VO says 'raises' but text says 'lowers'"],
    ["raises", "cuts", "VO says 'raises' but text says 'cuts'"],
    ["increases", "decreases", "VO says 'increases' but text says 'decreases'"],
    ["open source", "closed source", "VO says 'open source' but text says 'closed source'"],
    ["closed source", "open source", "VO says 'closed source' but text says 'open source'"],
  ];

  const results = [];

  for (const scene of scenes) {
    const vo = sceneVO(scene);
    const texts = sceneTexts(scene);
    const isComparison = /\bvs\b/i.test(texts);

    for (const [voTerm, textTerm, description] of CONTRADICTION_PAIRS) {
      if (hasTerm(vo, voTerm) && hasTerm(texts, textTerm)) {
        results.push({
          level: isComparison ? "warn" : "fail",
          category: "Fact-Check",
          check: "Semantic consistency (VO vs on-screen text)",
          detail: `Scene ${scene.id}: ${description}${isComparison ? " (comparison scene — verify entities differ)" : ""}`,
          fix: "Align the on-screen text with the voiceover claim, or correct the voiceover to match the factual label",
        });
      }
    }
  }

  if (results.length === 0) {
    return [
      {
        level: "pass",
        category: "Fact-Check",
        check: "Semantic consistency (VO vs on-screen text)",
      },
    ];
  }
  return results;
}

/**
 * Loop-close: last scene should reference the hook for natural rewatch.
 *
 * Pass state (spec: when CTA contains a core number from meta.dataPoints,
 * the loop-close is achieved — the ending recontextualizes the opening).
 * Real packs write dataPoints as a string[] ("$629M Series C at a $4.3B
 * valuation"), not the {value} shape this check originally read; `dp.value`
 * was always undefined, so the pass branch was dead code for every pack
 * (#762). Both shapes are accepted and compared through numericAnchors, which
 * normalizes digit and spelled forms (scale words and decimals included) onto
 * the same values — the lexicon lives in normalize-tts-text.mjs, the module
 * that already owns digit↔word conversion.
 *
 * @param {Array} scenes - scene-data array
 * @param {Object} [meta] - video meta with optional dataPoints array
 * @returns {Array} result objects
 */
export function checkLoopClose(scenes, meta) {
  const firstVO = (scenes[0]?.voiceover || "").toLowerCase();
  const lastVO = (scenes[scenes.length - 1]?.voiceover || "").toLowerCase();

  // New: check if CTA contains any core number from meta.dataPoints
  if (Array.isArray(meta?.dataPoints)) {
    const anchors = new Set();
    for (const dp of meta.dataPoints) {
      const text = typeof dp === "string" ? dp : String(dp?.value ?? "");
      for (const anchor of numericAnchors(text)) anchors.add(anchor);
    }
    if (anchors.size > 0) {
      const hasCoreNumber = numericAnchors(lastVO).some((anchor) => anchors.has(anchor));
      if (hasCoreNumber) {
        return [
          {
            level: "pass",
            category: "De-AI",
            check: "Loop-close design",
            detail: "Last scene references hook's core data point",
          },
        ];
      }
    }
  }

  // Fallback: word matching (legacy behavior, always warn)
  const firstWords = firstVO
    .split(/\s+/)
    .filter((w) => w.length > 4)
    .slice(0, 5);
  const hasLoopClose = firstWords.some((w) => lastVO.includes(w));
  if (hasLoopClose) {
    return [
      {
        level: "warn",
        category: "De-AI",
        check: "Loop-close design",
        detail: "Last scene may reference the hook",
        fix: "Verify the last frame makes the first frame land differently on rewatch",
      },
    ];
  }
  return [
    {
      level: "warn",
      category: "De-AI",
      check: "Loop-close design",
      detail: "Last scene does not clearly reference the hook",
      fix: "End on a line that recontextualizes the opening for natural rewatch",
    },
  ];
}

/** Hook scene media contract (#299).
 *
 *  The hook is the opening 4.5–5 seconds, and asset-sourcer structurally skips it —
 *  so a missing hook file is never "a sourcing gap".  A hook must have one of:
 *
 *    (a) a manually bound `media` object (curated: fit, attribution; media is
 *        never dimmed),
 *    (b) `media: null` — an explicit CSS-only waiver, surfaced as a warning,
 *    (c) a strategy that can produce media after sourcing (b-roll /
 *        asset-then-broll / ai-image / asset-then-ai-image) — preflight warns,
 *        the final media gate enforces the landed file.
 *
 *  Anything else (`mediaStrategy` = "asset" or absent, no media) used to fail
 *  preflight — right while sourcing skipped hooks, because that gap could
 *  never fill. Since 2026-11-14 (#1342) sourcing/generation covers the
 *  opening, so it warns exactly like branch (c) and the final media gate
 *  enforces the landed file.
 */
export function checkHookMediaContract(scenes) {
  const CATEGORY = "Hook";
  const CHECK = "Hook media background";
  const hook = scenes[0];
  if (hook?.visualType !== "hook") {
    return [{ level: "pass", category: CATEGORY, check: CHECK, detail: "No hook scene" }];
  }

  // Media-led (2026-11-15): the picture IS the scene, so a media-less
  // media-led hook would decay into hero-center — the layout the author asked
  // to move away from. It still does NOT fail here when media is merely
  // unbound: preflight runs BEFORE Step 1.5, and the picture legitimately
  // arrives later (a `chart: { entity }` pin is written by asset-sourcer's
  // Phase 0a, an `assetNeed`/voiceover claim by sourcing, and the
  // GENERATING_STRATEGIES by generation). Failing here would block the one
  // mechanism that can supply the file — the same doctrine the narrative
  // media gate and final-media-gate follow. The declarations that DO fail are
  // the ones that promise the file will never arrive: `media: null` and the
  // deprecated `mediaOptOut` (both judged below, where their own branches
  // already live).

  // Native candle chart (#1405): the picture is a baked series drawn in the
  // same media band, so there is no raster file to curate and no sourcing
  // step to wait for. A pack that also bound a raster would render the chart
  // (HookMediaLed prefers it) and silently ignore the file — say so instead
  // of letting the dead binding pass as if it mattered.
  if (hook.info?.chart === "candle") {
    const results = [
      {
        level: "pass",
        category: CATEGORY,
        check: CHECK,
        detail: "native candle chart — baked series, no raster media",
      },
    ];
    // #1661 review: the chart only draws in the media-led band. A hook whose
    // layout was edited away declares a chart that never renders (the final
    // media gate already fails it as missing hook media), and a stale
    // fullscreen binding paints the raster before HookMediaLed ever sees the
    // chart — both escape this early return unless judged here.
    if (hook.layout !== HOOK_MEDIA_LED_LAYOUT) {
      results.push({
        level: "fail",
        category: CATEGORY,
        check: CHECK,
        detail: `native candle chart only renders on layout:"${HOOK_MEDIA_LED_LAYOUT}" — this hook declares layout:"${hook.layout}" and would render text-only`,
        fix: `Set layout:"${HOOK_MEDIA_LED_LAYOUT}", or remove info.chart and declare the hook's picture explicitly`,
      });
      return results;
    }
    if (hook.media?.mode === "fullscreen") {
      const quality = checkHookMediaQuality(hook.media, {
        layout: hook.layout,
        scene: hook,
      });
      for (const failure of quality.failures) {
        results.push({
          level: "fail",
          category: CATEGORY,
          check: failure.check,
          detail: failure.detail,
          fix: failure.fix,
        });
      }
      for (const warning of quality.warnings) {
        results.push({
          level: "warn",
          category: CATEGORY,
          check: warning.check,
          detail: warning.detail,
          fix: warning.fix,
        });
      }
      return results;
    }
    if (hook.media?.path) {
      results.push({
        level: "warn",
        category: CATEGORY,
        check: CHECK,
        detail: `a media file is also bound (${hook.media.path}); the native candle chart renders instead`,
        fix: "Remove the stale media binding so the hook has one declared protagonist",
      });
    }
    return results;
  }

  if (hook.media) {
    const media = hook.media;
    // The binding itself passes (media exists); quality issues are reported as
    // their own checks so the author sees exactly what to fix. The contract is
    // shared with the final media gate (hook-media.mjs) so render-only /
    // rerender paths enforce the same fit/source rules.
    const results = [
      {
        level: "pass",
        category: CATEGORY,
        check: CHECK,
        detail: `${media.type}: ${media.path}`,
      },
    ];
    const quality = checkHookMediaQuality(media, { layout: hook.layout, scene: hook });
    for (const f of quality.failures) {
      results.push({
        level: "fail",
        category: CATEGORY,
        check: f.check,
        detail: f.detail,
        fix: f.fix,
      });
    }
    for (const w of quality.warnings) {
      results.push({
        level: "warn",
        category: CATEGORY,
        check: w.check,
        detail: w.detail,
        fix: w.fix,
      });
    }
    return results;
  }

  // Explicit `media: null` is a deliberate CSS-only hook, not an omission.
  // Distinguish it from a missing `media` key: `"media" in hook` survives the
  // null value, an absent key reads as falsy too.
  //
  // On media-led this waiver contradicts the declared layout instead of
  // resolving it: the layout's whole point is the picture, and "no media ever"
  // means the scene renders hero-center — the thing the author opted away
  // from. That is a fail here and at the final gate, not a warning.
  if (hook.media === null && "media" in hook) {
    if (hook.layout === HOOK_MEDIA_LED_LAYOUT) {
      return [
        {
          level: "fail",
          category: CATEGORY,
          check: CHECK,
          detail:
            'layout:"media-led" + explicit media:null is a contradiction — the layout exists to give the picture the frame',
          fix: 'Bind the picture (a chart: { entity } pin, assetNeed/curated file) or drop layout:"media-led" and keep media:null for a CSS-only hook',
        },
      ];
    }
    return [
      {
        level: "warn",
        category: CATEGORY,
        check: CHECK,
        detail: "explicit media:null waiver — hook renders CSS-only by choice",
      },
    ];
  }

  // `mediaOptOut` predates this contract: generation (planScenes) skips
  // opt-outs, so a hook carrying it can never receive media — fail instead of
  // promising a generation that cannot happen.
  //
  // On media-led the advised `media: null` exit would be a second failure (the
  // branch above fails that combination), so the fix text must not offer it.
  if (hook.mediaOptOut === true) {
    const mediaLed = hook.layout === HOOK_MEDIA_LED_LAYOUT;
    return [
      {
        level: "fail",
        category: CATEGORY,
        check: CHECK,
        detail: mediaLed
          ? "media-led hook sets mediaOptOut:true — the deprecated flag makes generation skip the scene, so the declared layout can never get its picture"
          : "Hook sets mediaOptOut:true but has no media — mediaOptOut is deprecated and generation skips opt-outs, so the opening hook would render CSS-only",
        fix: mediaLed
          ? "Remove mediaOptOut and bind the picture (a chart: { entity } pin, an assetNeed, or a curated file) — media: null is not an exit on media-led, it fails the same contract"
          : "mediaOptOut is deprecated: bind scene.media from the curated library, or use media: null for a deliberate CSS-only hook",
      },
    ];
  }

  // A generation strategy (b-roll / asset-then-broll / ai-image /
  // asset-then-ai-image) can still produce the file after sourcing: warn at
  // preflight, enforce the landed file in the final media gate.
  if (GENERATING_STRATEGIES.has(hook.mediaStrategy)) {
    return [
      {
        level: "warn",
        category: CATEGORY,
        check: CHECK,
        detail: `Hook media will be generated after sourcing (mediaStrategy: ${hook.mediaStrategy}); the final media gate enforces the result`,
      },
    ];
  }

  return [
    {
      // WARN since 2026-11-14 (#1342 follow-up): sourcing/generation now
      // covers hooks, so an unbound default-strategy opening is a gap the
      // pipeline can fill — same treatment as the GENERATING_STRATEGIES
      // branch below. The final media gate still enforces the landed file at
      // render time, so a hook that stays empty is blocked there, not here.
      level: "warn",
      category: CATEGORY,
      check: CHECK,
      detail:
        hook.layout === HOOK_MEDIA_LED_LAYOUT
          ? "media-led hook has no media yet — sourcing (chart pin / assetNeed / voiceover claim) or generation fills it after preflight; the final media gate enforces the landed file"
          : "Hook scene has no media and no waiver — sourcing/generation covers the opening now (2026-11-14); the final media gate enforces the landed file",
      fix: 'Bind scene.media (media: { type, path: "assets/<file>", source, fit: "cover" }), declare a chart: { entity } pin or an assetNeed for sourcing, or set media: null deliberately for a CSS-only hook',
    },
  ];
}

/** Narrative scene media warning: warns when a sourcing-eligible scene has no
 *  usable search claim — no bound media, no generating strategy, and no
 *  `assetNeed` or voiceover that tokenizes into search phrases.
 *
 *  #354 made `assetNeed` an override: asset-sourcer derives a claim from the
 *  voiceover for every eligible scene without bound media, so "declares no
 *  assetNeed" is no longer a gap by itself. The remaining gap is a scene whose
 *  claim yields no query at all — sourcing cannot build a search from it, and
 *  the scene stays CSS-only unless it generates.
 *
 *  #760: shares `skipsMediaSourcing` with asset-sourcer. The two modules must
 *  agree on what counts as "intentionally no media" (media: null, CSS-only
 *  layouts, NO_MEDIA_TYPES, and the deprecated `mediaOptOut` waiver),
 *  otherwise this warning scolds scenes the sourcer skips by design. Hooks
 *  stay excluded here even though sourcing now covers them (2026-11-14):
 *  their media plan is owned by the dedicated `checkHookMediaContract`, and
 *  listing the hook here would double-warn every unbound opening. An
 *  `mediaOptOut` on a media-dependent layout is still a hard failure in
 *  final-media-gate, so realignment here does not soften the render gate.
 *  Preflight runs before Step 1.5, so a usable claim or generating strategy is
 *  a plan, not a gap — final-media-gate enforces the landed file at render
 *  time. */
function checkNarrativeMediaWarning(scenes, phrases = sceneClaimPhrases(scenes)) {
  const mediaScenes = scenes.filter(
    (s) =>
      !skipsMediaSourcing(s) &&
      s.visualType !== "hook" &&
      !GENERATING_STRATEGIES.has(s.mediaStrategy),
  );
  const missing = mediaScenes.filter(
    (s) => !s.media?.path && (phrases.get(s.id) ?? []).length === 0,
  );
  if (missing.length === 0) {
    return [
      {
        level: "pass",
        category: "Media",
        check: "Narrative scene media coverage",
        detail:
          mediaScenes.length === 0
            ? "No scenes are missing a media plan"
            : `All ${mediaScenes.length} sourcing-eligible scenes have a usable search claim`,
      },
    ];
  }
  const missingIds = missing.map((s) => s.id).join(", ");
  return [
    {
      level: "warn",
      category: "Media",
      check: "Narrative scene media coverage",
      detail: `${missing.length} scene(s) without a usable stock claim: [${missingIds}] — the voiceover has no searchable content words and no assetNeed is declared, so sourcing cannot query and the scene may stay CSS-only`,
      fix: "Declare assetNeed (and optional searchHints) for Step 1.5 sourcing, bind scene.media, choose a generating strategy (b-roll / ai-image), or set media: null for a deliberate CSS-only scene",
    },
  ];
}

/** `searchHints` schema check (#354). The field is the writer override for
 *  the search phrases derived from a scene's claim; without a preflight look a
 *  typo would behave like "no hints" and silently fall back to tokenization —
 *  the #836 failure mode applied to the new field. That includes a misspelled
 *  key (`searchHint`, `search_hints`), which would otherwise leave the field
 *  invisible to every reader. */
const HINT_KEY_VARIANTS = /^search[_-]?hints?$/i;

function checkSearchHintsSchema(scenes, phrases = sceneClaimPhrases(scenes)) {
  const declared = (scenes ?? []).filter((scene) => scene?.searchHints !== undefined);
  const findings = [];
  for (const [index, scene] of (scenes ?? []).entries()) {
    const typo = Object.keys(scene ?? {}).find(
      (key) => key !== "searchHints" && HINT_KEY_VARIANTS.test(key),
    );
    if (typo) {
      findings.push({
        level: "fail",
        category: "Media",
        check: `Search hints schema: Scene ${scene.id ?? index + 1} key is spelled searchHints`,
        detail: `unknown key "${typo}" — nothing reads it, so the hints have no effect`,
        fix: "Rename the field to searchHints.",
      });
    }
  }
  for (const scene of declared) {
    if (!phrases.has(scene.id)) {
      findings.push({
        level: "fail",
        category: "Media",
        check: `Search hints schema: Scene ${scene.id} has a claim path`,
        detail: `searchHints is declared on a scene the sourcer never claims: hook, text-first layout, media: null, bound media without an explicit assetNeed, generation-only strategy (b-roll / ai-image; an assetNeed does not open a claim), or neither voiceover nor assetNeed — nothing reads it`,
        fix: "Remove searchHints from this scene, or make it sourcing-eligible first (hooks are curated by hand; text-first layouts cannot carry evidence — see #761).",
      });
      continue;
    }
    if (!isUsableSearchHints(scene.searchHints)) {
      findings.push({
        level: "fail",
        category: "Media",
        check: `Search hints schema: Scene ${scene.id} is a usable string array (max 4)`,
        detail: `searchHints must be an array of 1-4 retrievable phrases of at most 4 words each, got ${JSON.stringify(scene.searchHints)}`,
        fix: 'Write the phrases the stock indexes can retrieve, most specific first (e.g. ["unitree h1 humanoid robot", "humanoid robot factory"]), or omit the field to keep the claim-derived phrases. Style-only words ("cinematic close-up") and phrases over 4 words do not count.',
      });
    }
  }
  if (findings.length === 0) {
    return [
      {
        level: "pass",
        category: "Media",
        check: "Search hints schema",
        detail:
          declared.length === 0
            ? "No scene declares searchHints"
            : `searchHints usable on ${declared.length} scene(s)`,
      },
    ];
  }
  return findings;
}

/**
 * Currency USD-only check: FAILS when any RMB/HKD spelling or explicit
 * currency label survives in voiceover/texts. This is the English short-video
 * rule (2026-12-02): amounts are USD by default, written with `$`, and the
 * original local amount, exchange rate and "USD VALUATION" labels are noise.
 *
 * `normalizeSceneDataWithLiveRates()` in Step 0.5 defaults to `usd-only`, so
 * fixable spellings are replaced before this gate runs. Anything left —
 * including a legacy `$62 billion (445 billion yuan)` pair, a bare `yuan`
 * amount, or an `RMB`/`USD` label — blocks the pre-flight.
 */
const CURRENCY_LABEL_PATTERN = /\b(?:USD|RMB|CNY|HKD)\b|\bUS\$/i;

function checkCurrencyUsdOnly(scenes) {
  const offenders = [];
  const seen = new Set();

  for (const scene of scenes) {
    const fields = [];
    if (typeof scene.voiceover === "string") fields.push(scene.voiceover);
    if (scene.texts && typeof scene.texts === "object") {
      for (const value of Object.values(scene.texts)) {
        if (typeof value === "string") fields.push(value);
      }
    }

    fields.forEach((text, fieldIndex) => {
      // `findCurrencySpellings` returns non-overlapping spans (￥1,200 元 counts
      // once) from the same list Step 0.5 uses.
      for (const match of findCurrencySpellings(text)) {
        const key = `${scene.id}:${fieldIndex}:${match.start}:${match.text}`;
        if (seen.has(key)) continue;
        seen.add(key);
        offenders.push({
          sceneId: scene.id,
          amount: match.text,
          reason: "local-currency",
          fixable: match.fixable !== false,
        });
      }
      if (CURRENCY_LABEL_PATTERN.test(text)) {
        const key = `${scene.id}:${fieldIndex}:label`;
        if (!seen.has(key)) {
          seen.add(key);
          offenders.push({
            sceneId: scene.id,
            amount: "currency label",
            reason: "currency-label",
            fixable: true,
          });
        }
      }
    });
  }

  if (offenders.length === 0) {
    return [
      {
        level: "pass",
        category: "Content",
        check: "Currency USD-only (no RMB/HKD or currency labels)",
      },
    ];
  }

  const first = offenders[0];
  const rest = offenders.length > 1 ? `（另有 ${offenders.length - 1} 处，见同包）` : "";
  const spelled = offenders.filter((o) => o.fixable === false);
  const spelledNote = spelled.length
    ? ` Spelled-out amount(s) cannot be auto-converted: ${spelled.map((o) => `"${o.amount}"`).join(", ")}.`
    : "";
  const labelNote =
    first.reason === "currency-label"
      ? "Remove the USD/RMB/CNY/HKD label: the $ symbol already says the amount is USD."
      : "";
  return [
    {
      level: "fail",
      category: "Content",
      check: "Currency USD-only (no RMB/HKD or currency labels)",
      detail: `Amount "${first.amount}" must be USD-only in scene ${first.sceneId}${rest}.${labelNote}${spelledNote}`,
      fix:
        "Write the amount with the $ symbol and no original currency, exchange rate or label " +
        "(e.g. $8.5 billion, not $8.5B (RMB 60B) and not USD VALUATION). " +
        "The rule is fail-closed: any RMB/HKD span or currency label blocks TTS and render.",
    },
  ];
}

/**
 * Text concatenation check: detects on-screen text fields where concatenated
 * title + titleHighlight produces two uppercase words joined without a space.
 * E.g. texts.title="STRATEGIC" + texts.titleHighlight="BACKERS" → "STRATEGICBACKERS"
 */
function checkTextConcatenation(scenes) {
  for (const scene of scenes) {
    const t = scene.texts;
    if (!t) continue;
    // Check known concatenation pairs
    const pairs = [
      ["title", "titleHighlight"],
      ["line1", "line2"],
    ];
    for (const [a, b] of pairs) {
      if (t[a] && t[b]) {
        const combined = String(t[a]) + String(t[b]);
        // Two uppercase words joined without space: ABCDEF + GHIJKL → ABCDEFGHIJKL
        // Heuristic: if both are all-caps and combined has no separator
        const aStr = String(t[a]);
        const bStr = String(t[b]);
        if (/^[A-Z]/.test(aStr) && /^[A-Z]/.test(bStr) && !/\s$/.test(aStr)) {
          // The template should add a space — if the raw data doesn't have one
          // at the boundary, the rendered output will concatenate without space
          return [
            {
              level: "warn",
              category: "De-AI",
              check: "Text concatenation spacing",
              detail: `Scene ${scene.id}: "${aStr}" + "${bStr}" may concatenate without space`,
              fix: `Add space between ${a} and ${b} in template, or add trailing space in scene-data`,
            },
          ];
        }
      }
    }
  }
  return [
    {
      level: "pass",
      category: "De-AI",
      check: "Text concatenation spacing",
    },
  ];
}

/**
 * Check the layout field only where the render layer actually reads it.
 *
 * resolveRenderLayout is the single authority (#190): narrative consumes
 * scene.layout, fullscreen forces "media", every other template forces
 * "hero-center". Requiring `layout` on those templates forced authors to write
 * a value checkTemplateContract then warned was ignored — one rule demanding
 * dead data, another scolding it (#763). Non-narrative scenes now pass whether
 * or not the field exists; a divergent value is still flagged by
 * checkTemplateContract for every template in REMOTION_SLOT_MAP.
 */
const VALID_LAYOUTS = [
  "hero-center",
  "media-first",
  "media-bottom-bar",
  "media-split",
  "media-overlay",
  "stacked-cards",
  "cta",
];
/**
 * Semantic beats contract (#733 S2) — opt-in. Scenes without `beats` are
 * skipped, so the existing corpus is unaffected; a pack that adopts the
 * schema gets the same fail-closed checks as the standalone CLI.
 */
function checkSemanticBeats(scenes) {
  const results = [];
  for (const scene of scenes) {
    if (scene?.beats === undefined || scene?.beats === null) continue;
    const { ok, errors } = validateSceneBeats(scene);
    if (ok) {
      results.push({
        level: "pass",
        category: "Structure",
        check: `Scene ${scene.id} semantic beats`,
        detail: `${scene.beats.length} beat(s) anchored and in-vocabulary`,
      });
      continue;
    }
    for (const error of errors) {
      results.push({
        level: "fail",
        category: "Structure",
        check: `Scene ${scene.id} semantic beats`,
        detail: `${error.code}: ${error.message}`,
        fix: "Fix scene.beats to match the #733 S2 contract (see docs/specs/spec-semantic-beats.md)",
      });
    }
  }
  return results;
}

function checkLayoutField(scenes) {
  const results = [];
  for (const scene of scenes) {
    const layout = scene.layout;
    if (scene.visualType !== "narrative") {
      results.push({
        level: "pass",
        category: "Structure",
        check: `Scene ${scene.id} layout field`,
        detail: layout
          ? `layout="${layout}" — ${scene.visualType} renders "${resolveRenderLayout(scene)}"`
          : `not required — ${scene.visualType} renders "${resolveRenderLayout(scene)}"`,
      });
      continue;
    }
    if (!layout) {
      results.push({
        level: "fail",
        category: "Structure",
        check: `Scene ${scene.id} layout field`,
        detail: "layout field missing (narrative reads it to pick a text-slot variant)",
        fix: `Add layout to scene ${scene.id} (one of: ${VALID_LAYOUTS.join(", ")})`,
      });
    } else if (!VALID_LAYOUTS.includes(layout)) {
      results.push({
        level: "fail",
        category: "Structure",
        check: `Scene ${scene.id} layout field`,
        detail: `invalid layout: ${layout}`,
        fix: `Use one of: ${VALID_LAYOUTS.join(", ")}`,
      });
    } else {
      results.push({
        level: "pass",
        category: "Structure",
        check: `Scene ${scene.id} layout field`,
        detail: `layout="${layout}"`,
      });
    }
  }
  return results;
}

/**
 * Template contract preflight (#190): run the render layer's
 * assertKnownTextFields against every scene BEFORE the TTS + render cycle.
 *
 * ShortVideo.tsx calls the same assert mid-render; a violation there wastes a
 * full TTS + render cycle (kimi-ipo shipped 4 categories of violations that
 * all passed this preflight and only blew up in Remotion). Layout resolution
 * goes through resolveRenderLayout so preflight and render judge the same
 * contract — hand-rolling the resolution here is how the drift started.
 */
export function checkTemplateContract(scenes) {
  const results = [];
  for (const scene of scenes) {
    // visualTypes outside the slot map belong to the dispatch whitelist
    // (checkVisualTypeWhitelist) — ShortVideo.tsx skips the assert for them too.
    if (!REMOTION_SLOT_MAP[scene.visualType]) continue;
    const layout = resolveRenderLayout(scene);
    try {
      assertKnownTextFields(scene.visualType, layout, scene.texts);
    } catch (e) {
      results.push({
        level: "fail",
        category: "Structure",
        check: `Scene ${scene.id} template contract`,
        detail: e.message,
        fix: "Fix the layout/field named above in scene-data — Remotion throws the same error mid-render, after TTS",
      });
    }
    // Non-narrative templates never read scene.layout (renderScene forces the
    // layout), so a divergent value is dead data that misleads authors.
    //
    // media-led is the exception: it is a REAL hook layout whose resolution
    // depends on whether media is bound. A bound hook renders it (so this
    // never fires); an unbound one resolves to hero-center and is already
    // reported by checkHookMediaContract with the right fix ("bind the
    // picture / declare a chart pin"). Warning "remove the layout" here would
    // tell the author to undo what docs/content-pipeline.md 8b-3 asks for.
    if (
      scene.visualType !== "narrative" &&
      typeof scene.layout === "string" &&
      scene.layout !== HOOK_MEDIA_LED_LAYOUT &&
      scene.layout !== layout
    ) {
      results.push({
        level: "warn",
        category: "Structure",
        check: `Scene ${scene.id} template contract`,
        detail: `layout="${scene.layout}" is ignored — ${scene.visualType} templates always render "${layout}"`,
        // The layout FIELD is optional outside narrative (#763): this value is
        // dead data the template never reads, so delete it or set it to what
        // the template actually renders.
        fix: `Remove scene ${scene.id} layout (${scene.visualType} never reads it) or set it to "${layout}"`,
      });
    }
  }
  if (results.length === 0) {
    results.push({
      level: "pass",
      category: "Structure",
      check: "Template contract (REMOTION_SLOT_MAP)",
    });
  }
  return results;
}

// ─── Aggregate runner ───

/**
 * Run all scene-data checks and return categorized results.
 * @param {Array} scenes - scene-data.mjs scenes array
 * @param {Object|null} seriesMeta - optional series metadata
 * @returns {{ pass: Array, warn: Array, fail: Array }}
 */
/** Retention mechanism: open loop check (W7)
 *  Checks whether the scene-data declares an open-loop retention mechanism.
 *  Skips silently when no scene has retentionMechanism field (legacy scene-data compat).
 *  Warning W7 when: S2 has narrativeRole "T" but retentionMechanism is not "open-loop",
 *  or when retentionMechanism fields exist but none is "open-loop".
 *  Pass when: at least one scene has retentionMechanism "open-loop". */
export function checkOpenLoop(scenes) {
  const hasRetentionField = scenes.some((s) => s.retentionMechanism !== undefined);
  if (!hasRetentionField) return []; // skip for legacy scene-data

  const hasOpenLoop = scenes.some((s) => s.retentionMechanism === "open-loop");
  if (hasOpenLoop) {
    const openLoopScene = scenes.find((s) => s.retentionMechanism === "open-loop");
    return [
      {
        level: "pass",
        category: "Retention",
        check: "Open loop (W7)",
        detail: `Scene ${openLoopScene.id} declares open-loop retention`,
      },
    ];
  }

  const teaseScene = scenes.find((s) => s.narrativeRole === "T");
  const detail = teaseScene
    ? `Scene ${teaseScene.id} has narrativeRole T (Tease) but retentionMechanism is "${teaseScene.retentionMechanism || "unset"}" — should be "open-loop"`
    : 'No scene declares retentionMechanism "open-loop"';
  return [
    {
      level: "warn",
      category: "Retention",
      check: "Open loop (W7)",
      detail,
      fix: 'Add retentionMechanism: "open-loop" to the Tease scene (narrativeRole: "T")',
    },
  ];
}

/** Retention mechanism: pattern interrupt check (W8)
 *  Checks whether at least one scene declares pattern-interrupt.
 *  Skips silently when no scene has retentionMechanism field (legacy scene-data compat).
 *  Warning W8 when: retentionMechanism fields exist but none is "pattern-interrupt".
 *  Pass when: at least one scene has retentionMechanism "pattern-interrupt". */
export function checkPatternInterrupt(scenes) {
  const hasRetentionField = scenes.some((s) => s.retentionMechanism !== undefined);
  if (!hasRetentionField) return []; // skip for legacy scene-data

  const hasPatternInterrupt = scenes.some((s) => s.retentionMechanism === "pattern-interrupt");
  if (hasPatternInterrupt) {
    const piScene = scenes.find((s) => s.retentionMechanism === "pattern-interrupt");
    return [
      {
        level: "pass",
        category: "Retention",
        check: "Pattern interrupt (W8)",
        detail: `Scene ${piScene.id} declares pattern-interrupt retention`,
      },
    ];
  }

  return [
    {
      level: "warn",
      category: "Retention",
      check: "Pattern interrupt (W8)",
      detail: 'No scene declares retentionMechanism "pattern-interrupt"',
      fix: 'Add retentionMechanism: "pattern-interrupt" to a mid-video scene (around S5) to break attention decay',
    },
  ];
}

/** Retention mechanism: loop closure check (W9)
 *  Checks whether the penultimate content scene (before CTA) declares loop-closure.
 *  Skips silently when no scene has retentionMechanism field (legacy scene-data compat).
 *  Warning W9 when: penultimate content scene has wrong or missing retentionMechanism.
 *  Pass when: penultimate content scene has retentionMechanism "loop-closure". */
export function checkLoopClosureNarrative(scenes) {
  const hasRetentionField = scenes.some((s) => s.retentionMechanism !== undefined);
  if (!hasRetentionField) return []; // skip for legacy scene-data

  const contentScenes = scenes.filter((s) => s.visualType !== "cta");
  if (contentScenes.length < 2) return [];

  const penultimate = contentScenes[contentScenes.length - 1];
  if (penultimate.retentionMechanism === "loop-closure") {
    return [
      {
        level: "pass",
        category: "Retention",
        check: "Loop closure (W9)",
        detail: `Scene ${penultimate.id} declares loop-closure retention`,
      },
    ];
  }

  return [
    {
      level: "warn",
      category: "Retention",
      check: "Loop closure (W9)",
      detail: `Scene ${penultimate.id} (penultimate content scene) has retentionMechanism "${penultimate.retentionMechanism || "unset"}" — should be "loop-closure"`,
      fix: 'Add retentionMechanism: "loop-closure" to the last content scene before CTA to reference the hook',
    },
  ];
}

// ─── Text width budget (contract-derived hint, spec decision 14/71) ───

// Character budgets derive from the slot contract via slotCharBudget()
// (text-slots.mjs) — MEASURED_MAX_WIDTH (real content-box widths, measured in
// Chromium) ÷ SLOT_FIELDS preferredSize. The result is a warn-level creative
// hint only: the final judgment is TextGate's real per-line geometry, so this
// check neither gates nor blocks anything.

// Fields checked per scene type; hook/cta have their own structural contracts.
const WIDTH_CHECKED_TYPES = new Set([
  "narrative",
  "stat-reveal",
  "data",
  "info-card",
  "quote",
  "context",
  "contrast",
]);

export function checkTextWidthBudget(scenes) {
  const results = [];
  for (const scene of scenes) {
    if (!WIDTH_CHECKED_TYPES.has(scene.visualType)) continue;
    // Resolve through the renderer's layout authority: data.chart has a
    // different text contract from data.hero-center, and hardcoding
    // hero-center judged the chart's wide subtext against a 31-char budget.
    const layout = resolveRenderLayout(scene);
    const declared = REMOTION_SLOT_MAP[scene.visualType]?.[layout] ?? null;
    if (!declared) continue;
    const checkable = new Set([...declared.rendered, ...declared.optional]);
    for (const field of checkable) {
      const value = scene.texts?.[field];
      if (typeof value !== "string" || value.length === 0) continue;
      // Contract rule: slotCharBudget returns null for unmeasured slots or
      // fields without a preferredSize — skip them, never guess.
      const budget = slotCharBudget({
        visualType: scene.visualType,
        layout,
        field,
      });
      if (budget == null) continue;
      if (value.length <= budget) continue;
      const slotLabel = slotId({ visualType: scene.visualType, layout, field });
      results.push({
        level: "warn",
        category: "Layout",
        check: `Text width budget — ${field} in ${scene.visualType}.${layout}`,
        detail: `${value.length} chars (contract budget ${budget} @ ${slotLabel}): "${value}"`,
        fix: `Consider shortening ${field} to ≤${budget} chars or moving to a wider layout — final judgment is the TextGate real-geometry gate.`,
      });
    }
  }
  if (results.length === 0) {
    results.push({
      level: "pass",
      category: "Layout",
      check: "Text width budget (contract-derived hint)",
    });
  }
  return results;
}

// ─── Information type scale + empty-field rule (#739) ───

const EMPTY_FIELD_TYPES = new Set(EMPTY_FIELD.visualTypes);

/**
 * Largest text object a governed scene declares, in px.
 *
 * Reads the template's own contract (`REMOTION_SLOT_MAP` for the layout the
 * renderer will resolve) so a field the template does not draw cannot make a
 * scene look full. Field values go through `textFieldValue` for the visualType
 * aliases (`data.statLabel` → `label`).
 *
 * @param {object} scene
 * @returns {{px: number, field: string}|null} null when nothing measurable renders
 */
function largestDeclaredObject(scene) {
  const layout = resolveRenderLayout(scene);
  const groups = REMOTION_SLOT_MAP[scene.visualType]?.[layout];
  if (!groups) return null;
  let largest = 0;
  let field = null;
  for (const name of [...groups.rendered, ...groups.optional]) {
    const value = textFieldValue(scene.visualType, scene.texts, name);
    if (value === undefined) continue;
    if (typeof value === "string" && value.trim() === "") continue;
    if (Array.isArray(value) && value.length === 0) continue;
    const preferred = SLOT_FIELDS[name]?.preferredSize;
    if (typeof preferred !== "number") continue;
    if (preferred > largest) {
      largest = preferred;
      field = name;
    }
  }
  return field === null ? null : { px: largest, field };
}

/**
 * Empty-field rule (#739): a governed information scene whose largest content
 * object stays under the supporting band's upper bound has no hero object —
 * the "small copy + small chip" defect the source survey names.
 *
 * Judged on the DECLARED type scale (`preferredSize`), not rendered pixels:
 * preflight runs before a frame exists, and the design sizes are the thing the
 * contract can enforce. Scenes carrying a media layer are skipped — the footage
 * is the content area's largest object, and a missing asset is the
 * final-media-gate's finding, not this rule's. `opts.sceneDurations` (the
 * post-render `audio/scene-durations.json` shape, in voiceover seconds)
 * supplies the real persistence window; the clip is what the viewer sees, so
 * the window is `sceneClipFrames()` — voiceover plus the recording buffer — not
 * the raw TTS second count. Without durations the scene itself is the window,
 * which is the same condition for every clip longer than 45 frames (voiceover
 * over ~1 s).
 *
 * Severity is FAIL since #1215 PR-C: the six infographic topologies are the
 * supported way out (layout focal object or a rendered media layer), so a
 * governed information scene with neither is a shot that cannot be written
 * any more — not named design debt. The 2026-11-14 HITL ruling fixed the
 * flip conditions (PR-B merged, real packs at zero findings, legitimate blank
 * shots unaffected); this gate is the enforcement of that ruling.
 *
 * @param {object[]} scenes
 * @param {{sceneDurations?: Array<{sceneId: number, duration: number}>}} [opts]
 * @returns {Array<{level: string, category: string, check: string, detail?: string, fix?: string}>}
 */
export function checkEmptyField(scenes, opts = {}) {
  // Tolerate a non-array payload (a legacy `{ scenes: [...] }` envelope read
  // from a persisted output dir): judge the whole shot instead of throwing.
  const rows = Array.isArray(opts.sceneDurations) ? opts.sceneDurations : [];
  const durations = new Map(
    rows
      .filter((row) => row && Number.isFinite(row.duration))
      .map((row) => [row.sceneId, row.duration]),
  );
  const failures = [];
  /** @type {Array<{px: number, field: string, frames: number|null}>} */
  const heroClear = [];
  /** Scenes carried by a layout-declared focal object (#1215). */
  let layoutHeroes = 0;
  /** Clip lengths of scenes that stay small but too short for the rule. */
  const shortSkips = [];
  let mediaHeroes = 0;
  let skipped = 0;
  /** Scenes whose own template contract already fails — not renderable, so
   * their empty-field verdict is the template gate's finding, not this one. */
  let contractSkips = 0;
  scenes.forEach((scene, index) => {
    if (!EMPTY_FIELD_TYPES.has(scene.visualType)) return;
    // A rendered media layer IS the content area's largest object (background,
    // split or bottom band — every media layout gives it a large field). The
    // rule exists to catch "small copy + small chip", not a shot carried by
    // footage; media absence is the final-media-gate's job, not this rule's.
    // Only count a layer the run will actually draw: `data`/`cta` never
    // render media (`cta`/`data` are the remaining NO_MEDIA_TYPES), and an
    // empty `media: {}` draws the CSS fallback — exempting either would
    // silence the rule without a hero. `stat-reveal` renders an ambient
    // background since the media-density pass (2026-11-14), and the #1215
    // `data.chart-card` layout draws a bound chart asset inside its card.
    const layout = resolveRenderLayout(scene);
    // A scene that cannot satisfy its own template contract will fail the
    // render before this design rule matters; report the empty-field verdict
    // only for scenes that can actually ship. The template gate owns the
    // unknown-field / missing-rendered-field findings.
    try {
      assertKnownTextFields(scene.visualType, layout, scene.texts ?? {});
    } catch {
      contractSkips += 1;
      return;
    }
    const drawsMedia =
      (scene.media?.mode === "fullscreen" ||
        !NO_MEDIA_TYPES.has(scene.visualType) ||
        layout === "chart-card") &&
      typeof scene.media?.path === "string" &&
      scene.media.path.trim() !== "";
    if (drawsMedia) {
      mediaHeroes += 1;
      return;
    }
    // #1215 width protagonist: a layout-declared object that is at least a
    // third of the canvas wide (or 8% of its area) is the shot's hero even
    // when the text layer stays in the supporting band. The declaration is
    // geometry per layout, not a template-name exemption.
    const focal = layoutFocalFor(scene.visualType, layout);
    if (isWidthProtagonist(focal)) {
      layoutHeroes += 1;
      return;
    }
    const largest = largestDeclaredObject(scene);
    if (!largest) {
      skipped += 1;
      return;
    }
    const seconds = durations.get(scene.id ?? index + 1);
    const frames = seconds === undefined || seconds === null ? null : sceneClipFrames(seconds);
    if (!isEmptyField({ largestObjectPx: largest.px, frames })) {
      if (largest.px >= EMPTY_FIELD.maxObjectPx) heroClear.push({ ...largest, frames });
      else shortSkips.push(frames);
      return;
    }
    const tier = tierForSize(largest.px);
    const persistence = frames === null ? "whole-scene persistence" : `persists ${frames} frames`;
    failures.push({
      level: "fail",
      category: "Layout",
      check: `Empty field — ${scene.visualType} ${scene.id}`,
      detail:
        `largest declared object ${largest.px}px (${largest.field}, tier ${tier ?? "none"}) ` +
        `against the ${EMPTY_FIELD.maxObjectPx}px hero line, ${persistence}`,
      fix:
        `Give the shot a hero object at the hero tier (${TYPE_TIERS.hero.min}px+: stat / bigNumber / ` +
        "full-band media) or an infographic layout with a focal object (`split` / `flow` / `array` / " +
        "`set-piece` / `year-source` / `chart-card`), and demote the small copy to supporting (#1215).",
    });
  });
  // One pass row for the whole check, not one per scene: the gate reports what
  // needs action, and a clean 29-scene pack should not add 12 rows (#763).
  // Each clause states what it actually knows — a scene skipped by the
  // persistence window did NOT clear the hero line, so it must not say so.
  if (failures.length > 0) return failures;
  const parts = [];
  if (heroClear.length > 0) {
    const smallest = heroClear.reduce((a, b) => (b.px < a.px ? b : a));
    const persistence = smallest.frames === null ? "" : `, clip ${smallest.frames} frames`;
    parts.push(
      `${heroClear.length} governed information scene(s) carry a hero object at or above the ` +
        `${EMPTY_FIELD.maxObjectPx}px hero line (smallest largest-object ${smallest.px}px ` +
        `${smallest.field}${persistence})`,
    );
  }
  if (shortSkips.length > 0) {
    parts.push(
      `${shortSkips.length} stayed under the line within the ${EMPTY_FIELD.minFrames}-frame ` +
        `window (longest clip ${Math.max(...shortSkips)} frames)`,
    );
  }
  if (layoutHeroes > 0) parts.push(`${layoutHeroes} carried by a layout focal object`);
  if (mediaHeroes > 0) parts.push(`${mediaHeroes} carried by a media layer`);
  if (skipped > 0) parts.push(`${skipped} without a measurable text object`);
  if (contractSkips > 0) parts.push(`${contractSkips} skipped (template contract fails)`);
  return [
    {
      level: "pass",
      category: "Layout",
      check: "Empty field",
      detail: parts.length > 0 ? parts.join("; ") : "no governed information scenes in this pack",
    },
  ];
}

// ─── media density (#1296) ───

/** Media scenes a pack must carry before it can render, capped by what it can
 *  physically draw: `data` / `cta` never render media and the hook is manually
 *  curated, so a pack made only of those is legitimate. */
const MEDIA_DENSITY_FLOOR = 2;

/**
 * A pack whose every media-capable scene renders text-only is the failure mode
 * behind the 2026-11-13 batch: 17 of 37 packs carried zero media and nothing
 * in the pipeline said a word (only `checkEmptyField` warned about whitespace,
 * filed as known design debt #739/#1215).
 *
 * The floor is intentionally low — two scenes out of a shot — because the gate
 * is meant to catch "nobody asked", not to prescribe a visual style. Sourcing
 * that fails legitimately (China-AI claims have no stock equivalent, judged
 * honestly at relevance 0) is supposed to land on generation, which is on by
 * default since the same change.
 *
 * @param {Array<object>} scenes
 * @param {{ meta?: object }} [opts] - `meta.mediaDensityExempt` (string reason)
 *   is the recorded way out; it lives in the content pack and goes through
 *   code review like `stockRelevanceExemption`.
 */
export function checkMediaDensity(scenes, opts = {}) {
  const CATEGORY = "Media";
  const CHECK = "Media density";
  const rows = Array.isArray(scenes) ? scenes : [];
  const capable = rows.filter((scene) => {
    if (!scene) return false;
    if (NO_MEDIA_TYPES.has(scene.visualType)) return false;
    // Hook carries media now (2026-11-14: auto-sourcing covers the opening),
    // but an explicit `media: null` waiver is still a deliberate CSS-only
    // opening — honoring it here mirrors skipsMediaSourcing.
    if (scene.visualType === "hook") return scene.media !== null;
    return true;
  });
  if (capable.length === 0) {
    return [
      {
        level: "pass",
        category: CATEGORY,
        check: CHECK,
        detail: "无可承载画面的场次（全部为 data / cta / hook）",
      },
    ];
  }

  const exempt =
    typeof opts.meta?.mediaDensityExempt === "string" ? opts.meta.mediaDensityExempt.trim() : "";
  if (exempt) {
    return [{ level: "pass", category: CATEGORY, check: CHECK, detail: `已豁免：${exempt}` }];
  }

  const withMedia = capable.filter(
    (scene) =>
      (typeof scene.media?.path === "string" && scene.media.path.trim() !== "") ||
      (typeof scene.media?.url === "string" && scene.media.url.trim() !== ""),
  );
  const required = Math.min(MEDIA_DENSITY_FLOOR, capable.length);
  const capableIds = capable.map((scene) => scene.id).join(",");
  if (withMedia.length >= required) {
    return [
      {
        level: "pass",
        category: CATEGORY,
        check: CHECK,
        detail: `${withMedia.length}/${capable.length} 场有画面（下限 ${required}）`,
      },
    ];
  }

  return [
    {
      level: "fail",
      category: CATEGORY,
      check: CHECK,
      detail:
        `整包只有 ${withMedia.length} 场有画面，可承载画面的场次为 ${capableIds}（下限 ${required}）。` +
        ` 纯文字包能一路绿灯跑到发布，这就是 2026-11-13 三条视频全空的原因。`,
      fix:
        "两步：① 若源页有图，先在 Stage 0 对每个详情页跑 `node scripts/short-video/extract-media.mjs --tab <tabId> --content <slug>`" +
        "（产出 research/media-cache.json，采购 Phase 0b 会优先用它）；② 给这些场写 `assetNeed` / `aiImage.prompt` 后重跑，" +
        "生成兜底已默认开启（预算 4 静图 / 1 视频，#1296），`--no-auto-generate` 可退出。" +
        " 三条都有正当理由时才写 `meta.mediaDensityExempt`。",
    },
  ];
}

/**
 * Preflight view of the density gate: the same predicate, downgraded to a
 * warning.
 *
 * Preflight cannot fail on this. It runs before Step 1.5, and the media it is
 * asking about is produced *inside* the run (sourcing → generation), so a hard
 * row here is a deadlock: no media → refuse to start → the only pass that could
 * create media never happens. The gate's teeth live at Step 1.6
 * (`checkFinalMedia`'s neighbour in main.mjs / render-only.mjs), after
 * generation has had its turn.
 */
export function checkMediaDensityPreflight(scenes, opts = {}) {
  return checkMediaDensity(scenes, opts).map((row) =>
    row.level === "fail"
      ? {
          ...row,
          level: "warn",
          check: "Media density (pre-generation)",
          detail: `${row.detail} 生成兜底会先补（Step 1.5d），补不上才在 Step 1.6 拦截。`,
        }
      : row,
  );
}

/**
 * Contain-band coverage (2026-12-06): a contained picture has to fill
 * the window it is given, or the window is the defect.
 *
 * The evidence card is a fixed 820×594 box; `fit:"contain"` keeps the whole
 * capture but scales it to the card's WIDTH, so a wide page slice only ever
 * covers a stripe of the height — 1416×482 covers 47%, 2000×1000 covers 69%.
 * Everything above and below that stripe is the card's own canvas, i.e. black.
 * v1 of ai-pace-pushback shipped three of these (47 / 69 / 47% coverage) and
 * measured 81-97% near-black frames; every existing gate passed because
 * `fit:"contain"` was legal, the bytes were intact and the provenance matched.
 *
 * The contract: a card whose picture covers less than 72% of the card height
 * must declare a bed — `fill:"blur"` (same-source extension, the preferred
 * answer) or `"flat"` (a deliberate screen on the canvas). The card is 820×594,
 * so 16:9 covers 78% (pass) and a 2:1 slice covers 69% (fail); 2.9:1 covers
 * 47%.
 *
 * Dimensions come from `mediaDimensions` (verify-video probes each declared
 * still). A file that does not exist yet is skipped here — this check runs
 * again from `checkFinalMedia` after sourcing, which is where a newly captured
 * asset gets measured.
 */
export function checkContainBandCoverage(scenes, { mediaDimensions = null } = {}) {
  const CHECK = "Contain-band coverage";
  const CATEGORY = "Media";
  const results = [];
  if (!mediaDimensions) return results;
  if (process.env.VIDEO_ALLOW_THIN_BAND === "1") {
    return [
      {
        level: "warn",
        category: CATEGORY,
        check: CHECK,
        detail: "waived by VIDEO_ALLOW_THIN_BAND=1 — contained pictures may leave bare canvas",
      },
    ];
  }
  const MIN_COVERAGE = 0.72;
  for (const scene of scenes || []) {
    const media = scene?.media;
    if (!media || media.type !== "image") continue;
    if (media.fit !== "contain" || media.mode !== "card") continue;
    if (resolveRenderLayout(scene) !== "media-bottom-bar") continue;
    if (media.fill === "blur" || media.fill === "flat" || media.backdrop) continue;
    const dims = mediaDimensions[scene.id] ?? mediaDimensions[String(scene.id)];
    if (!dims?.width || !dims?.height) continue;
    const aspect = dims.width / dims.height;
    const pictureHeight = Math.min(EVIDENCE_CARD.height, EVIDENCE_CARD.width / aspect);
    const coverage = pictureHeight / EVIDENCE_CARD.height;
    if (coverage >= MIN_COVERAGE) continue;
    const bare = Math.round(EVIDENCE_CARD.height - pictureHeight);
    results.push({
      level: "fail",
      category: CATEGORY,
      check: CHECK,
      detail: `Scene ${scene.id}: ${dims.width}×${dims.height} (${aspect.toFixed(2)}:1) fills ${Math.round(coverage * 100)}% of the ${EVIDENCE_CARD.width}×${EVIDENCE_CARD.height} evidence card — a ${Math.round(pictureHeight)}px strip with ${bare}px of bare canvas around it`,
      fix: `Add \`fill: "blur"\` to scene ${scene.id}'s media (same-source extension behind the capture), or recapture the evidence at 4:3 or taller`,
    });
  }
  return results;
}

/**
 * Per-scene pace spread (2026-12-06).
 *
 * The existing WPM contract is absolute: 115 floor, 225 hard ceiling, 165
 * target. A scene at 209 passes all three — and that is exactly how v1
 * shipped 209 WPM next to 116 in the same 42 seconds. Nothing compared the
 * scenes with each other, so "legal per line, jarring as a cut" had no owner.
 *
 * This gate is the video-level view, and it only runs post-render (durations
 * come from `audio/scene-durations.json`):
 *   - no BODY scene above 205 WPM — a gross-outlier sanity line just under the
 *     225 hard block, not a second intelligibility gate, and
 *   - max − min ≤ 70 WPM across the body of the cut.
 *
 * Hook, quote and CTA are excluded from the spread: they are deliberately a
 * different register (the hook is the energy peak, the quote is slower than
 * prose by design). Including them would make every well-built cut fail for
 * its own structure. Waiver: `VIDEO_ALLOW_PACE_SPREAD=1` for a deliberate
 * staccato cut, recorded in the verify output.
 */
export function checkPacingSpread(scenes, { sceneDurations = null } = {}) {
  const CHECK = "Pace spread (whole cut)";
  const CATEGORY = "Voiceover";
  const results = [];
  if (!sceneDurations || process.env.VIDEO_ALLOW_PACE_SPREAD === "1") return results;
  const durations = new Map(
    (Array.isArray(sceneDurations) ? sceneDurations : []).map((row) => [
      Number(row.sceneId ?? row.id),
      Number(row.duration),
    ]),
  );
  const rows = [];
  for (const scene of scenes || []) {
    const duration = durations.get(Number(scene.id));
    const text = String(scene?.voiceover ?? "").trim();
    if (!Number.isFinite(duration) || duration <= 0) continue;
    if (!/[a-zA-Z]/.test(text)) continue; // whitespace WPM is the EN metric only
    if (["hook", "quote", "cta"].includes(scene.visualType)) continue;
    const words = text.split(/\s+/).filter(Boolean).length;
    if (words < 5) continue;
    rows.push({ id: scene.id, words, duration, wpm: (words / duration) * 60 });
  }
  if (rows.length < 3) return results;

  const HOT = 205;
  const SPREAD = 70;
  for (const row of rows) {
    if (row.wpm <= HOT) continue;
    results.push({
      level: "fail",
      category: CATEGORY,
      check: CHECK,
      detail: `Scene ${row.id}: ${row.wpm.toFixed(0)} WPM (${row.words} words / ${row.duration.toFixed(2)}s) — gross outlier above ${HOT}`,
      fix: `Rewrite scene ${row.id} with fewer syllables, or declare \`ttsSpeed\` ≤ 0.9 (floor 0.85) so the engine actually slows — a short line at the same rate only shortens the scene`,
    });
  }
  const wpms = rows.map((row) => row.wpm);
  const min = Math.min(...wpms);
  const max = Math.max(...wpms);
  if (max - min > SPREAD) {
    const slow = rows.find((row) => row.wpm === min);
    const fast = rows.find((row) => row.wpm === max);
    results.push({
      level: "fail",
      category: CATEGORY,
      check: CHECK,
      detail: `Body pace range ${min.toFixed(0)}–${max.toFixed(0)} WPM (spread ${(max - min).toFixed(0)} > ${SPREAD}) — scene ${slow?.id} vs scene ${fast?.id} read as two different narrators`,
      fix: `Bring the fast scene down (\`ttsSpeed\`, floor 0.85) or lift the slow one; one cut should sit inside a ~70 WPM band`,
    });
  }
  if (results.length === 0) {
    results.push({
      level: "pass",
      category: CATEGORY,
      check: CHECK,
      detail: `${rows.length} EN scenes · ${min.toFixed(0)}–${max.toFixed(0)} WPM (spread ${(max - min).toFixed(0)})`,
    });
  }
  return results;
}

// ─── protagonist light (#738) ───

/**
 * Protagonist light gate (#738): does each scene light exactly one subject?
 *
 * The plans themselves are validated once (`validateLightPlan`); a plan that
 * breaks the budget also throws inside the renderer, so a `fail` row here is
 * the preflight copy of a render-time error, not a second opinion.
 *
 * The per-scene half is the content binding: a plan names contract fields
 * (`stat`, `result`, `points` …) and a pack may leave one out. What the gate
 * refuses is a shot with NO lit subject — the glare-free "small copy on a dark
 * frame" the visual review keeps naming. Candidates are in priority order
 * because some templates draw mutually exclusive heroes (the hook's number OR
 * claim); the first one the scene declares is the one the template renders, so
 * that, and only that, is the protagonist.
 *
 * A narrative card layout (`stacked-cards`) lights each card's own `result`;
 * the field is still declared, so the check holds without a per-layout branch.
 *
 * @param {object[]} scenes
 * @returns {Array<{level: string, category: string, check: string, detail?: string, fix?: string}>}
 */
export function checkFocusLight(scenes) {
  const planErrors = [];
  for (const [visualType, plan] of Object.entries(LIGHT_PLANS)) {
    for (const error of validateLightPlan(plan)) {
      planErrors.push({
        level: "fail",
        category: "Layout",
        check: `Protagonist light plan — ${visualType}`,
        detail: error,
        fix: `Fix LIGHT_PLANS.${visualType} in lib/focus-light.mjs — the renderer throws on the same budget`,
      });
    }
  }

  const warns = [];
  let governed = 0;
  let skipped = 0;
  for (const scene of scenes) {
    if (!REMOTION_SLOT_MAP[scene.visualType]) continue;
    // Fullscreen media draws no text frame: the footage is the subject and the
    // light system does not apply (final-media-gate owns that layer).
    if (scene.media?.mode === "fullscreen") {
      skipped += 1;
      continue;
    }
    // A native chart is its own protagonist (the highlighted mark carries the
    // focus); it has no text field to light, so do not demand a fake `stat`.
    if (isLightLayoutExempt(scene.visualType, resolveRenderLayout(scene))) {
      skipped += 1;
      continue;
    }
    // A template without a plan renders unlit; the contract test pins
    // LIGHT_PLANS against REMOTION_SLOT_MAP, so the missing plan fails CI
    // instead of turning every scene of the pack into a warning.
    const plan = lightPlanFor(scene.visualType);
    if (!plan) continue;
    governed += 1;
    const rendered = plan.protagonist.filter((field) => {
      const value = textFieldValue(scene.visualType, scene.texts, field);
      if (Array.isArray(value)) return value.length > 0;
      return value !== undefined && value !== null && String(value).trim() !== "";
    });
    if (rendered.length === 0) {
      warns.push({
        level: "warn",
        category: "Layout",
        check: `Protagonist light — ${scene.visualType} ${scene.id}`,
        detail:
          `no protagonist field is declared (${plan.protagonist.join(" / ")}), so the shot has ` +
          "no lit subject — the frame stays flat",
        fix: `Declare ${plan.protagonist[0]} on scene ${scene.id}, or change the template's plan if the subject moved.`,
      });
    }
  }
  if (planErrors.length > 0) return planErrors;
  if (warns.length > 0) return warns;
  return [
    {
      level: "pass",
      category: "Layout",
      check: "Protagonist light",
      detail:
        `${governed} scene(s) light one declared subject, ${Object.keys(LIGHT_PLANS).length} ` +
        `template plan(s) within budget (${FOCUS_LIGHT.maxConcurrent} focus per frame, ` +
        `${FOCUS_LIGHT.transferOffFrames}-frame extinguish)` +
        (skipped > 0 ? `; ${skipped} fullscreen/chart scene(s) skipped` : ""),
    },
  ];
}

// ─── visualType whitelist (Remotion dispatch table) ───
// The Remotion renderer dispatches on a fixed component set; an unknown
// visualType silently degrades to NarrativeScene and drops custom text
// fields (observed: "benchmark" scene rendered without its bars, qwen4-preview
// v1). The whitelist below mirrors scripts/short-video/remotion/src/ShortVideo.tsx.
const REMOTION_VISUAL_TYPES = new Set([
  "hook",
  "cta",
  "narrative",
  "data",
  "info-card",
  "quote",
  "context",
  "contrast",
  "stat-reveal",
]);

export function checkVisualTypeWhitelist(scenes, opts = {}) {
  // Remotion is the only renderer since the HTML/Playwright path was retired
  // (decision 59); the whitelist always applies. `opts` is kept for call-site
  // compatibility and no longer carries a renderer opt-out.
  void opts;
  const results = [];
  for (const scene of scenes) {
    if (REMOTION_VISUAL_TYPES.has(scene.visualType)) continue;
    results.push({
      level: "fail",
      category: "Structure",
      check: `Scene ${scene.id} visualType in Remotion dispatch table`,
      detail: `"${scene.visualType}" is not in the Remotion component set and will silently render as narrative`,
      fix: `Map scene ${scene.id} to one of: ${[...REMOTION_VISUAL_TYPES].join(", ")}.`,
    });
  }
  if (results.length === 0) {
    results.push({
      level: "pass",
      category: "Structure",
      check: "visualType whitelist (Remotion dispatch table)",
    });
  }
  return results;
}

// ─── TTS instruct coverage (#270, absorbing #273 P1.3) ───

// Every scene's style must resolve to an instruct in the single source
// (lib/tts/instruct.mjs). Two real failures motivated this gate:
//   1. #273: INSTRUCT_MAP covered only 4 of the 9 dispatched visualTypes, so
//      contrast / info-card / stat-reveal / quote / context reached the Kaggle
//      kernel with no instruct_text at all and fell into a method CosyVoice3
//      does not have ('CosyVoice3' object has no attribute 'inference').
//   2. #270: the engines that DID have a lookup carried drifting copies, so the
//      same style produced the pre-#234 read (no persona, no accent guidance)
//      depending on which engine ran. See the #270 baseline: 9/9 styles had
//      engine-divergent instruct.
// Both are decidable before any GPU time, so this fails preflight rather than
// surfacing as a TTS error or a quietly wrong accent.
export function checkInstructCoverage(scenes, opts = {}) {
  void opts;
  const results = [];

  // Contract first: the Remotion dispatch table must be covered by the standard.
  // This catches a NEW visualType at the moment it is added, before any content
  // uses it — the per-scene loop below can only see styles content already has.
  const uncoveredTypes = [...REMOTION_VISUAL_TYPES].filter((t) => !hasInstructStyle(t));
  for (const type of uncoveredTypes) {
    results.push({
      level: "fail",
      category: "TTS",
      check: `Instruct standard covers visualType "${type}"`,
      detail: `"${type}" is in the Remotion dispatch table but has no entry in lib/tts/instruct.mjs — TTS would run it without an instruct (or with a stale pre-#234 one)`,
      fix: `Add a "${type}" entry to INSTRUCT_STANDARD.styles in scripts/short-video/lib/tts/instruct.mjs (Persona + Accent + Emotion + Pacing).`,
    });
  }

  for (const scene of scenes) {
    const style = scene.refStyle || scene.visualType;
    if (!style) {
      results.push({
        level: "fail",
        category: "TTS",
        check: `Scene ${scene.id} has a TTS instruct style`,
        detail: "neither refStyle nor visualType is set, so no emotion instruct can be resolved",
        fix: `Set visualType (and refStyle if a styled reference audio is wanted) on scene ${scene.id}`,
      });
      continue;
    }
    if (!hasInstructStyle(style)) {
      results.push({
        level: "fail",
        category: "TTS",
        check: `Scene ${scene.id} TTS instruct style resolves`,
        detail: `style "${style}" has no entry in lib/tts/instruct.mjs — TTS would run this scene without an instruct`,
        fix: `Use a standard style, or add "${style}" to INSTRUCT_STANDARD.styles in scripts/short-video/lib/tts/instruct.mjs.`,
      });
      continue;
    }
    if (typeof scene.instruct === "string" && scene.instruct.trim() !== "") {
      const report = validateInstructSignature(scene.instruct);
      if (!report.ok) {
        results.push({
          level: "fail",
          category: "TTS",
          check: `Scene ${scene.id} instruct override meets the 4D standard`,
          detail: `hand-written instruct fails: ${report.hardIssues.map((i) => i.code).join(", ")}`,
          fix: `Delete scene ${scene.id}'s instruct override and rely on its style, or fix it to match lib/tts/instruct.mjs (#270).`,
        });
      }
    }
  }

  if (results.length === 0) {
    results.push({
      level: "pass",
      category: "TTS",
      check: "TTS instruct coverage (single source in lib/tts/instruct.mjs)",
    });
  }
  return results;
}

/**
 * B13: Inline [ASSET NEEDED: ...] markers must never leak into voiceover —
 * TTS would read them aloud. Asset requirements belong in the structured
 * `assetNeed` field, which asset-sourcer consumes.
 */
export function checkAssetNeedAnnotation(scenes) {
  const found = [];
  for (const scene of scenes) {
    const vo = scene.voiceover || "";
    if (/\[\s*asset\s+needed/i.test(vo)) {
      found.push(scene.id);
    }
  }
  if (found.length === 0) {
    return [{ level: "pass", category: "Structure", check: "Asset need annotation placement" }];
  }
  return [
    {
      level: "fail",
      category: "Structure",
      check: "Asset need annotation placement",
      detail: `Inline [ASSET NEEDED marker found in voiceover of scenes: ${found.join(", ")} — TTS would read it aloud`,
      fix: 'Move the asset requirement to the scene\'s `assetNeed` field (e.g. assetNeed: "architecture diagram") and remove the marker from voiceover',
    },
  ];
}

// The vocabulary lives in a leaf module so claim-keywords (#354) and the B-roll
// orchestrator can read it without cycling through scene-rules.
export {
  MEDIA_STRATEGIES,
  IMAGE_GENERATING_STRATEGIES,
  GENERATING_STRATEGIES,
} from "./media-strategies.mjs";

/**
 * True when an EXPLICIT strategy generates a static image rather than a video
 * clip. The default chain has no form until the orchestrator resolves one via
 * budget (media-strategies.selectAutoForm) — callers must branch on the
 * resolved form, not on this helper, for chain scenes (#355).
 */
export function isImageStrategy(strategy) {
  return IMAGE_GENERATING_STRATEGIES.has(strategy);
}

/**
 * Contract for the B-roll fields (`mediaStrategy` / `aiVideo.prompt`).
 * Silent for content that uses neither field, so existing scene-data is
 * never judged by a rule it does not opt into.
 */
/**
 * #191 mediaOptOut deprecation + explicit-null placement audit.
 *
 * - `mediaOptOut` is deprecated: CSS-only layouts (hero-center /
 *   stacked-cards) are auto-skipped by the sourcing filter, and
 *   `media: null` is the explicit "no media ever" declaration. The flag is
 *   still honored at runtime until removal.
 * - `media: null` on a media-dependent layout renders an empty band — warn
 *   so the deliberate contradiction stays visible at preflight.
 */
export function checkMediaOptOutDeprecation(scenes) {
  const CHECK = "mediaOptOut deprecation";
  const CATEGORY = "Media";
  const optedOut = [];
  const nullOnMediaLayout = [];
  for (const scene of scenes) {
    if (scene.mediaOptOut === true) optedOut.push(String(scene.id));
    // Hook shapes are owned by checkHookMediaContract (it fails media:null on
    // the media-led layout outright), and "the frame renders an empty band" is
    // false for a hook — HookScene drops to hero-center, never an empty frame.
    // Same single-owner rule the narrative media warning applies to hooks.
    if (
      scene.media === null &&
      MEDIA_DEPENDENT_LAYOUTS.has(scene.layout) &&
      scene.visualType !== "hook"
    ) {
      nullOnMediaLayout.push(String(scene.id));
    }
  }
  const results = [];
  if (optedOut.length > 0) {
    results.push({
      level: "warn",
      category: CATEGORY,
      check: CHECK,
      detail: `Scene(s) ${optedOut.join(", ")} set the deprecated mediaOptOut flag`,
      fix: 'Remove mediaOptOut — CSS-only layouts (hero-center / stacked-cards) are auto-skipped; for "no media ever" set media: null',
    });
  }
  if (nullOnMediaLayout.length > 0) {
    results.push({
      level: "warn",
      category: CATEGORY,
      check: CHECK,
      detail: `Scene(s) ${nullOnMediaLayout.join(", ")} set media: null on a media-dependent layout — the frame renders an empty band`,
      fix: "Use a CSS-only layout (hero-center / stacked-cards) if the scene is meant to be text-only",
    });
  }
  return results;
}

/**
 * Whether the scene renders one of the two text-first layouts (#761).
 *
 * `narrative/stacked-cards` and `contrast` (which always renders hero-center)
 * draw their text block over the full-bleed media layer. `media.mode:
 * "fullscreen"` is the exception: ShortVideo hands the scene to FullscreenMedia
 * before the layout dispatch, so the picture fills the frame with only the
 * source label on top — evidence stays readable there, whatever the layout.
 */
export function isTextFirstLayoutScene(scene) {
  if (scene.media?.mode === "fullscreen") return false;
  return resolveRenderLayout(scene) === "stacked-cards" || scene.visualType === "contrast";
}

/**
 * #761 media routing for the two text-first layouts.
 *
 * `narrative/stacked-cards` and `contrast/hero-center` render `scene.media` as
 * a full-bleed ambient background; the cards / comparison columns sit on top of
 * it. Atmosphere works there, evidence structurally does not: a chart, table or
 * screenshot behind the text block cannot be read, so the beat ships as
 * text-only while claiming it asked for a picture.
 *
 * An `assetNeed` or an `evidence: true` binding on either layout is therefore a
 * contradiction. Fail it before Step 1.5 spends money and let the author choose
 * one of three resolutions (same shape as the #299 hook contract): route the
 * beat to a media-window layout or `mode: "fullscreen"`, drop the evidence
 * intent and ship it as ambient, or drop the intent AND declare `media: null`
 * as a deliberate text-only scene.
 *
 * Scoped to these two layouts on purpose: context / info-card / hook also use
 * hero-center but DO render media; #761 is about the two that cannot show it.
 */
/**
 * Media role contract (2026-11-18, user decision B).
 *
 * `mediaRole` decides how much frame a picture may take: evidence keeps the
 * full-bleed band, background fills the frame behind the text scrims, card is
 * the bounded 820×686 window (and never a hook). The field is optional —
 * `media.evidence === true` is the default evidence signal, everything else
 * defaults to background — but when it IS declared it must not contradict the
 * media it describes.
 *
 * @param {Array<object>} scenes
 * @returns {Array<object>} findings (fail-closed)
 */
export function checkMediaRoleContract(scenes) {
  const CHECK = "Media role (evidence vs decorative)";
  const CATEGORY = "Media";
  const results = [];
  for (const scene of scenes) {
    const where = `scene ${scene.id}`;
    const role = scene.mediaRole;
    if (role != null && !MEDIA_ROLES.includes(role)) {
      results.push({
        level: "fail",
        category: CATEGORY,
        check: CHECK,
        detail: `${where} declares mediaRole "${role}" — allowed values are "evidence", "background", "card" (and legacy "decorative")`,
        fix: `Set mediaRole to "evidence", "background" or "card", or omit it and let media.evidence decide the default.`,
      });
      continue;
    }
    if (role != null && !scene.media) {
      results.push({
        level: "fail",
        category: CATEGORY,
        check: CHECK,
        detail: `${where} declares mediaRole "${role}" but has no media field`,
        fix: `Remove mediaRole, or give the scene the media it describes.`,
      });
      continue;
    }
    if (!scene.media) continue;
    if (
      (role === MEDIA_ROLE.CARD || role === MEDIA_ROLE.DECORATIVE) &&
      scene.media.evidence === true
    ) {
      results.push({
        level: "fail",
        category: CATEGORY,
        check: CHECK,
        detail: `${where} marks the same media card/decorative AND evidence:true — the two roles contradict`,
        fix: `If the picture proves the claim, use "evidence" and keep evidence:true; if it is atmosphere, drop evidence:true and use "background".`,
      });
    }
    if (
      scene.visualType === "hook" &&
      scene.layout === HOOK_MEDIA_LED_LAYOUT &&
      mediaRoleOf(scene) !== MEDIA_ROLE.EVIDENCE
    ) {
      results.push({
        level: "fail",
        category: CATEGORY,
        check: CHECK,
        detail: `${where} declares the media-led hook but its media is not evidence — the hook resolves to hero-center and the picture is dropped`,
        fix: `Promote the media to evidence (mediaRole: "evidence" with a source), or change the hook layout to hero-center / saas-triptych.`,
      });
    }
  }
  return results;
}

export function checkLayoutMediaRouting(scenes) {
  const CHECK = "Text-first layout media routing";
  const CATEGORY = "Media";
  // Single source of truth for the layouts that DO carry their own media
  // window (final-media-gate.MEDIA_DEPENDENT_LAYOUTS) — a new one cannot leave
  // this fix text stale. media-led is a HOOK layout, so it labels differently
  // from the narrative media layouts.
  const MEDIA_WINDOW_LAYOUTS = [...MEDIA_DEPENDENT_LAYOUTS]
    .map((layout) => (layout === HOOK_MEDIA_LED_LAYOUT ? `hook ${layout}` : `narrative ${layout}`))
    .join(" / ");
  const needOnTextFirst = [];
  const evidenceOnTextFirst = [];
  for (const scene of scenes) {
    if (!isTextFirstLayoutScene(scene)) continue;
    // Whitespace is not intent: a blank string sources nothing, so it cannot
    // be the contradiction this check is about.
    if (typeof scene.assetNeed === "string" && scene.assetNeed.trim() !== "") {
      needOnTextFirst.push(String(scene.id));
    }
    if (scene.media && mediaRoleOf(scene) === MEDIA_ROLE.EVIDENCE)
      evidenceOnTextFirst.push(String(scene.id));
  }

  const results = [];
  if (needOnTextFirst.length > 0) {
    results.push({
      level: "fail",
      category: CATEGORY,
      check: CHECK,
      detail: `Scene(s) ${needOnTextFirst.join(", ")} declare assetNeed on a text-first layout (stacked-cards / contrast) — that layout only shows media as a dimmed background behind the text, so the requested picture cannot be read`,
      fix: `Choose one: move the beat to a media-window layout (${MEDIA_WINDOW_LAYOUTS}, or \`media.mode: "fullscreen"\`); OR drop assetNeed and ship it as ambient (bind a background image or leave it CSS-only); OR drop assetNeed AND set media: null for a deliberate text-only scene — assetNeed alone keeps the contradiction, so media: null does not waive this check`,
    });
  }
  if (evidenceOnTextFirst.length > 0) {
    results.push({
      level: "fail",
      category: CATEGORY,
      check: CHECK,
      detail: `Scene(s) ${evidenceOnTextFirst.join(", ")} bind evidence media on a text-first layout (stacked-cards / contrast) — the text block covers the evidence, so it is neither readable nor verifiable`,
      fix: `Move the evidence beat to a layout with its own media window (${MEDIA_WINDOW_LAYOUTS}, or \`media.mode: "fullscreen"\`) — or, if the asset is decoration and not page evidence, drop \`evidence: true\` and treat it as ambient. Evidence must not become a background texture`,
    });
  }
  return results;
}

/**
 * #1075: `fit: "contain"` needs somewhere to put its letterbox.
 *
 * A contained 16:9 picture keeps its whole frame but must be placed — and the
 * only placements that work are the ones with room for it: the contain band
 * (`hook`, `narrative/media-bottom-bar`, where the picture sits on the text
 * bar) and `media.mode: "fullscreen"` (whole frame, no text block over it).
 * Every other layout draws MediaBackground inside a full-frame container
 * behind the text, so `contain` letterboxes the picture into a framed box that
 * the text block sits on top of — the "框中套框" the 2026-11-05 decision ruled
 * out. (Before #1075 it was worse: the picture was bottom-anchored at
 * y 1312–1920 and simply disappeared behind the burned subtitles. Since the
 * render default became "center" the failure is quieter — still unreadable, no
 * longer buried.)
 *
 * The allocator no longer writes such a verdict (#1075 downgrades it to cover
 * and warns), so what this check catches is a hand-authored scene-data: the
 * writer asked for "完整展示" on a layout that cannot show it. Fails rather
 * than warns on purpose — cover still ships a picture, an unreadable one is
 * the defect being reported.
 *
 * `allowsContainFit` is the same predicate the allocator uses, so the writer
 * and the gate cannot drift apart.
 */
/**
 * media-first contract (#1524).
 *
 * The layout exists to let a 16:9 source fill the frame without cropping the
 * subject or showing letterbox bars, and to shrink the copy by VOLUME (fewer
 * rows), not by type size. Those are four declarations the template cannot
 * infer, so preflight checks them explicitly:
 *   - media present (the band is the layout),
 *   - role evidence (decorative/ambient pictures are routed elsewhere),
 *   - fit "contain" + fill "blur" (the pair that removes black bars without
 *     cropping; either alone reproduces the problem this ticket fixes),
 *   - no per-row copy longer than the 32-character comfort line.
 */
export function checkMediaFirstContract(scenes) {
  const CHECK = "Media-first layout contract";
  const CATEGORY = "Media";
  const results = [];
  for (const scene of scenes || []) {
    if (scene?.visualType !== "narrative" || scene?.layout !== "media-first") continue;
    const where = `Scene ${scene.id}`;
    if (!scene.media) {
      results.push({
        level: "fail",
        category: CATEGORY,
        check: CHECK,
        detail: `${where}: layout "media-first" has no media — the picture IS the layout`,
        fix: 'Bind media (evidence), or use "media-bottom-bar" for a text-led beat.',
      });
      continue;
    }
    if (mediaRoleOf(scene) !== MEDIA_ROLE.EVIDENCE) {
      results.push({
        level: "fail",
        category: CATEGORY,
        check: CHECK,
        detail: `${where}: media-first picture is not evidence (role "${mediaRoleOf(scene)}") — it would fall back to the bounded card path at render`,
        fix: 'Promote the picture to evidence (mediaRole: "evidence" + source), or move the beat to another layout.',
      });
    }
    if (scene.media.fit !== "contain") {
      results.push({
        level: "fail",
        category: CATEGORY,
        check: CHECK,
        detail: `${where}: media-first requires fit "contain" (got "${scene.media.fit ?? "cover"}") — cover crops the sides of a 16:9 source, which is the defect the layout exists to avoid`,
        fix: 'Add fit: "contain" plus an explicit bed: fill "blur" or "flat".',
      });
    }
    if (scene.media.fill !== "blur" && scene.media.fill !== "flat") {
      results.push({
        level: "fail",
        category: CATEGORY,
        check: CHECK,
        detail: `${where}: media-first requires an explicit bed — fill "blur" (same-source extension) or "flat" (bare canvas); a contained picture with neither leaves visible letterbox bars nobody chose`,
        fix: 'Add `fill: "blur"` for a full-bleed extension, or `fill: "flat"` to let the picture read as a screen on the canvas.',
      });
    }
    if (scene.media.mode === "card") {
      results.push({
        level: "fail",
        category: CATEGORY,
        check: CHECK,
        detail: `${where}: mode "card" is not honored by media-first — the card branch only exists in media-bottom-bar / hook`,
        fix: 'Drop mode:"card", or move the beat to media-bottom-bar.',
      });
    }
    const copy = scene.texts || {};
    for (const key of ["company", "result"]) {
      const value = copy[key];
      if (typeof value === "string" && value.trim().length > 32) {
        results.push({
          level: "warn",
          category: CATEGORY,
          check: CHECK,
          detail: `${where}: texts.${key} is ${value.trim().length} chars — media-first is a short-copy layout (comfort line 32); move the detail into voiceover or drop it`,
          fix: "Shorten the row; do not shrink the type.",
        });
      }
    }
  }
  return results;
}

/**
 * Same-package media bed consistency (#1650).
 *
 * `media.fill` has two legal beds since #1634 — "blur" (same-source extension)
 * and "flat" (bare canvas) — and both are legitimate per scene: screen/UI
 * capture reads better flat, live-action or product renders tolerate blur.
 * What does not read is both in one film: the backdrop changes mid-cut and the
 * video looks like two templates stitched together. The choice stays with the
 * author; this check only notices when the package answers it both ways.
 *
 * WARN, not FAIL, and no `createdAt` gate: the bed is an aesthetic call, and a
 * package that changes bed on purpose (a chapter break) can ignore a warning.
 * Scenes without `fill` are already failed by checkMediaFirstContract /
 * checkMediaFieldSchema, so they are not counted twice here.
 *
 * @param {Array<object>} scenes
 * @returns {Array<object>}
 */
export function checkMediaBedConsistency(scenes) {
  const CHECK = "Media bed consistency";
  const CATEGORY = "Media";
  const byFill = { blur: [], flat: [] };
  for (const scene of scenes || []) {
    const media = scene?.media;
    if (!media || (media.fill !== "blur" && media.fill !== "flat")) continue;
    if (!rendersMediaBed(scene)) continue;
    byFill[media.fill].push(scene.id);
  }
  if (byFill.blur.length === 0 || byFill.flat.length === 0) return [];
  return [
    {
      level: "warn",
      category: CATEGORY,
      check: CHECK,
      detail:
        `Scenes ${byFill.flat.join(", ")} use the flat bed while ${byFill.blur.join(", ")} use blur — the backdrop changes mid-film, ` +
        `which reads as two templates; pick one bed for the package (flat for screen/UI capture, blur for live-action or rendered product shots)`,
      fix: "Unify media.fill across the package, or split the two looks into separate videos.",
    },
  ];
}

/**
 * Motion-evidence layout rule (#1625).
 *
 * A landscape (>= 1.5:1) evidence video must own the frame. Before this rule a
 * 16:9 official demo could be authored as `media-bottom-bar` +
 * `media.mode: "card"`: the renderer then shrinks it into the 820-wide
 * evidence card (~24% of the 1080x1920 canvas), which is the "视频里很多视频太
 * 小" defect the media-first layout (#1524) exists to remove. The layout was
 * available but optional; this check makes it the contract for motion evidence.
 *
 * Scope is landscape only — portrait / 4:3 motion is a separate decision, so
 * their shape is left untouched. `mode: "card"` is otherwise reserved for
 * screenshots and charts, not for motion proof.
 *
 * New packs FAIL. Packs created before 2026-11-29 are grandfathered to WARN so
 * re-running an already shipped package is not retroactively failed. An
 * intentional exception is written on `meta.mediaLayoutExemptions`
 * (`{ "<scene-id>": "<reason>" }`) and passes with the reason recorded.
 *
 * The check needs the source's real shape, which scene-data does not declare:
 * `verify-video.mjs --pre` probes every video once and passes the measured
 * dimensions in. Without a probe map the check stays silent, so authoring-only
 * unit tests and non-media consumers cannot fail on a missing environment.
 *
 * @param {Array<object>} scenes
 * @param {{meta?: object|null, mediaDimensions?: Record<string, {width: number, height: number}>|null}} [opts]
 * @returns {Array<object>}
 */
export function checkMotionEvidenceLayout(scenes, { meta = null, mediaDimensions = null } = {}) {
  const CHECK_CARD = "video evidence on card";
  const CHECK_FULL = "motion evidence not full-bleed";
  const CATEGORY = "Media";
  const ENFORCED_FROM = "2026-11-29";
  const results = [];
  if (!mediaDimensions) return results;

  const createdAt = typeof meta?.createdAt === "string" ? meta.createdAt.slice(0, 10) : "";
  const enforce = !createdAt || createdAt >= ENFORCED_FROM;
  const exemptions =
    meta?.mediaLayoutExemptions && typeof meta.mediaLayoutExemptions === "object"
      ? meta.mediaLayoutExemptions
      : {};

  for (const scene of scenes || []) {
    if (scene?.visualType !== "narrative") continue;
    if (scene?.media?.type !== "video") continue;
    if (mediaRoleOf(scene) !== MEDIA_ROLE.EVIDENCE) continue;
    const dims = mediaDimensions[scene.id] ?? mediaDimensions[String(scene.id)];
    if (!dims || !(dims.width > 0) || !(dims.height > 0)) continue;
    const ratio = dims.width / dims.height;
    if (ratio < 1.5) continue; // portrait / 4:3 motion is out of scope
    const exemption = exemptions[scene.id] ?? exemptions[String(scene.id)];
    if (typeof exemption === "string" && exemption.trim()) {
      results.push({
        level: "pass",
        category: CATEGORY,
        check: CHECK_FULL,
        detail: `Scene ${scene.id}: landscape video evidence exempt — ${exemption.trim()}`,
      });
      continue;
    }
    const layout = scene.layout ?? "media-bottom-bar";
    if (layout === "media-first") {
      results.push({
        level: "pass",
        category: CATEGORY,
        check: CHECK_FULL,
        detail: `Scene ${scene.id}: ${dims.width}x${dims.height} motion evidence owns the frame`,
      });
      continue;
    }
    const onCard = layout === "media-bottom-bar" && scene.media.mode === "card";
    results.push({
      level: enforce ? "fail" : "warn",
      category: CATEGORY,
      check: onCard ? CHECK_CARD : CHECK_FULL,
      detail: onCard
        ? `Scene ${scene.id}: ${dims.width}x${dims.height} (${ratio.toFixed(2)}:1) evidence video sits in the 820-wide card on "${layout}" instead of owning the frame`
        : `Scene ${scene.id}: ${dims.width}x${dims.height} (${ratio.toFixed(2)}:1) evidence video uses layout "${layout}" — motion evidence must be media-first`,
      fix: `Use layout "media-first" with fit:"contain" + fill:"blur" and at most company + result rows (card serves screenshots/charts only). For an intentional exception, record ${JSON.stringify(String(scene.id))}: "<reason>" on meta.mediaLayoutExemptions.`,
    });
  }
  return results;
}

/**
 * Media-page copy density (2026-11-25 user ruling).
 *
 * A full-bleed evidence page is a picture with a short caption, not a four-row
 * article. New packs are capped at two rows; the template also compacts the
 * rendered block, so a legacy pack that is re-rendered cannot silently pay for
 * rows it no longer shows. Old packs are grandfathered by meta.createdAt so a
 * re-run of an already shipped package is not retroactively failed.
 */
export function checkMediaCopyDensity(scenes, { meta } = {}) {
  const CHECK = "Media page copy density";
  const CATEGORY = "Media";
  const results = [];
  const createdAt = typeof meta?.createdAt === "string" ? meta.createdAt.slice(0, 10) : "";
  const enforcementFrom = "2026-11-25";
  const enforce = !createdAt || createdAt >= enforcementFrom;

  for (const scene of scenes || []) {
    if (!isCompactMediaScene(scene)) continue;
    const rows = mediaCopyRowCount(scene.texts);
    if (rows <= MEDIA_COPY_LIMIT) continue;
    if (!enforce) continue;
    const present = ["company", "result", "action", "source"].filter((key) => scene.texts?.[key]);
    results.push({
      level: "fail",
      category: CATEGORY,
      check: CHECK,
      detail: `Scene ${scene.id}: ${rows} copy rows (${present.join("/")}); a full-bleed evidence page reads as one picture plus 1–2 lines`,
      fix: "Keep company + result; move action/source into voiceover or the TikTok caption. The renderer already drops the extra rows.",
    });
  }
  return results;
}

/**
 * Header slot contract (#1561): the fixed top elements (BrandBar lockup,
 * BRIEFING chip, hook kicker badge) must not intersect. The render-time
 * `FixedCollisionAssert` judges the measured DOM; this cheap preflight run on
 * the DECLARED boxes catches a constants edit before a frame is rendered (and
 * before anyone wonders why a 30-minute render died).
 *
 * It also encodes the occupancy rule: a hook that declares a badge yields the
 * brand lockup, so brand∩badge is not a defect — badge∩briefing is.
 */
function checkHeaderSlots(scenes) {
  const CHECK = "Header slot contract";
  const CATEGORY = "Layout";
  const rows = [];
  const describe = (issue) =>
    `${issue.a} ∩ ${issue.b} at (${issue.aBox.x}, ${issue.aBox.y}) ${issue.aBox.width}×${issue.aBox.height} vs (${issue.bBox.x}, ${issue.bBox.y}) ${issue.bBox.width}×${issue.bBox.height}`;

  const baseIssues = headerCollisionIssues({ hasBadge: false });
  for (const issue of baseIssues) {
    rows.push({
      level: "fail",
      category: CATEGORY,
      check: CHECK,
      detail: `Declared header boxes overlap: ${describe(issue)}`,
      fix: "Adjust HEADER_SLOTS in lib/safe-zones.mjs so brand and briefing keep the 16px gap; hook badge boxes derive from the same table",
    });
  }

  for (const scene of scenes || []) {
    if (scene?.visualType !== "hook" || !scene?.texts?.badge) continue;
    const issues = headerCollisionIssues({ hasBadge: true });
    for (const issue of issues) {
      rows.push({
        level: "fail",
        category: CATEGORY,
        check: CHECK,
        detail: `Scene ${scene.id}: declared header boxes overlap: ${describe(issue)}`,
        fix: "The kicker badge slot must stop 16px before the BRIEFING chip — adjust HEADER_SLOTS.badge, never the chip's reserved width",
      });
    }
  }
  return rows;
}

export function checkContainFitBand(scenes) {
  const CHECK = "contain fit has a band";
  const CATEGORY = "Media";
  const offenders = [];
  for (const scene of scenes || []) {
    if (scene?.media?.fit !== "contain") continue;
    if (allowsContainFit(scene)) continue;
    offenders.push(String(scene.id));
  }
  if (offenders.length === 0) return [];
  return [
    {
      level: "fail",
      category: CATEGORY,
      check: CHECK,
      detail: `Scene(s) ${offenders.join(", ")} declare media.fit = "contain" on a layout with no contain band — the picture is letterboxed inside the full-frame container as a framed box under the text block, which is neither readable as evidence nor usable as an ambient background`,
      fix: 'Use fit: "cover" (the frame default) if the beat is ambient, OR move the beat to a layout that owns a contain band (narrative with layout: "media-bottom-bar", or a hook), OR set media.mode: "fullscreen" so the picture owns the frame — fullscreen has no text block, so a centred contain is legal there',
    },
  ];
}

export function checkMediaStrategyContract(scenes) {
  const CHECK = "B-roll strategy contract";
  const CATEGORY = "Media";
  const invalid = [];
  const missingPrompt = [];
  const missingBlenderAsset = [];
  const optedOut = [];
  let engaged = false;

  for (const scene of scenes) {
    // #355: omitting mediaStrategy is the default chain, not a missing
    // declaration — it is valid and needs no prompt (the chain derives one).
    if (!scene.mediaStrategy && !scene.aiVideo && !scene.aiImage) continue;
    engaged = true;
    const strategy = scene.mediaStrategy;
    if (strategy && !MEDIA_STRATEGIES.includes(strategy)) {
      invalid.push(`${scene.id}="${strategy}"`);
      continue;
    }
    // #1852: the deterministic rung has no prompt to write — its contract is a
    // declared, pre-rendered file. A missing path fails here instead of
    // surfacing as a confusing Step 1.6 media gap.
    if (DETERMINISTIC_STRATEGIES.has(strategy)) {
      const asset =
        scene.blender && typeof scene.blender.asset === "string" ? scene.blender.asset.trim() : "";
      if (!asset) missingBlenderAsset.push(scene.id);
      continue;
    }
    if (!GENERATING_STRATEGIES.has(strategy)) continue;
    if (scene.mediaOptOut === true) {
      optedOut.push(scene.id);
      continue;
    }
    if (generatingPrompt(scene) === null) {
      missingPrompt.push([
        `${scene.id} (${strategy})`,
        { image: IMAGE_GENERATING_STRATEGIES.has(strategy) },
      ]);
    }
  }

  const results = [];
  if (invalid.length > 0) {
    results.push({
      level: "fail",
      category: CATEGORY,
      check: CHECK,
      detail: `mediaStrategy on scene(s) ${invalid.join(", ")} is not a known strategy`,
      fix: `Use one of: ${MEDIA_STRATEGIES.join(" | ")} — or omit the field for the default chain (source stock, then budgeted generation); use "source-only" to keep sourcing without generation`,
    });
  }
  // #155: image strategies fail on a missing aiImage.prompt with the same
  // semantics the video strategies have for aiVideo.prompt — the detail names
  // the field so the agent knows which prompt to write.
  if (missingBlenderAsset.length > 0) {
    results.push({
      level: "fail",
      category: CATEGORY,
      check: CHECK,
      detail: `Scene(s) ${missingBlenderAsset.join(", ")} use mediaStrategy "blender" but declare no blender.asset`,
      fix: 'Add blender.asset (e.g. "assets/blender/<name>.mp4", relative to the content dir) and produce it with `node scripts/short-video/render-blender.mjs --content <pack>`, which backfills nothing else — this rung never sources or generates at pipeline time',
    });
  }
  const missingImagePrompt = missingPrompt.filter(([, entry]) => entry.image);
  const missingVideoPrompt = missingPrompt.filter(([, entry]) => !entry.image);
  if (missingImagePrompt.length > 0) {
    results.push({
      level: "fail",
      category: CATEGORY,
      check: CHECK,
      detail: `Scene(s) ${missingImagePrompt.map(([id]) => id).join(", ")} request AI image generation but have no aiImage.prompt`,
      fix: "Add aiImage.prompt using the 6-dimension template (SUBJECT / VISUAL METAPHOR / BRAND / REFERENCE / LIGHTING / NEGATIVE — the video template minus CAMERA/MOTION) — see docs/video-production-runbook.md → AI Image (T2I)",
    });
  }
  if (missingVideoPrompt.length > 0) {
    results.push({
      level: "fail",
      category: CATEGORY,
      check: CHECK,
      detail: `Scene(s) ${missingVideoPrompt.map(([id]) => id).join(", ")} request b-roll but have no aiVideo.prompt`,
      fix: "Add aiVideo.prompt using the 8-dimension template (SUBJECT / VISUAL METAPHOR / BRAND / REFERENCE / CAMERA / MOTION / LIGHTING / NEGATIVE) — see docs/video-production-runbook.md",
    });
  }
  if (optedOut.length > 0) {
    results.push({
      level: "warn",
      category: CATEGORY,
      check: CHECK,
      detail: `Scene(s) ${optedOut.join(", ")} set mediaOptOut on a generating strategy (b-roll / ai-image) — generation will be skipped`,
      fix: "mediaOptOut is deprecated (#191) — drop it to let the scene generate B-roll / ai-image, or use media: null for a deliberate no-media scene",
    });
  }
  if (results.length > 0) return results;

  return engaged
    ? [{ level: "pass", category: CATEGORY, check: CHECK, detail: "B-roll strategies valid" }]
    : [];
}

/**
 * NEGATIVE clauses the 8-dimension template treats as fixed defaults, grouped
 * by what each one guards against. Since #166 layer 2 these groups are
 * code-owned: lib/b-roll/prompt-injection.mjs injects a missing group's clause
 * at generation time, so declared prompts no longer need to carry them.
 *
 * FACE is deliberately absent: no existing prompt declares it, so requiring it
 * would warn on every scene and train the reader to ignore the warning. Add it
 * here once a real face artifact shows up in a generated clip.
 *
 * Key order is the reporting order, so a new group is a one-line change.
 */
export const NEGATIVE_GROUPS = {
  TEXT: [
    "no text",
    "no letters",
    "no words",
    "no captions",
    "no labels",
    "no writing",
    "no typography",
    "no lettering",
    "no signage",
  ],
  HANDS: ["no hands", "no hand", "no fingers", "no people", "no person"],
  ARTIFACT: ["no watermark", "no logo", "no signature", "no overlay"],
};

// Arabic numerals only — spelled-out counts ("Two parallel lanes") are a
// legitimate way to describe the number of things on screen.
const NUMERAL_PATTERN = /\d+(?:\.\d+)?/g;

// #289: the shot-direction signals a *declared* b-roll prompt is expected to
// state — a framing and/or a camera move. CAMERA / MOTION are never injected
// by code (#166 layer 2 — prompt-injection.mjs only *suggests* them via
// VISUAL_TYPE_DIMENSION_DEFAULTS), so their presence is the agent's job. A
// declared prompt that states neither is the subject-only "thin write" this
// gate warns on.
//
// Heuristic, not semantic. LIGHTING is deliberately excluded: the cited thin
// example ("futuristic AI data center with glowing server racks, cinematic
// vertical") carries a lighting word yet no shot direction, and on the real
// anthropic-distillation-7labs data a LIGHTING signal would let 4 of 7 thin
// prompts escape (measured 2026-10-18). VISUAL METAPHOR is left to the writing
// protocol — keywords cannot judge it.
export const BROLL_SHOT_SIGNALS = {
  CAMERA:
    /\b(close[- ]?up|wide shot|wide|medium shot|long shot|full shot|aerial|overhead|top[- ]?down|low angle|high angle|eye[- ]?level|macro|portrait|bust shot|framing|framed|vantage point)\b/i,
  MOTION:
    /\b(dolly|panning|pans|tracking|track|push[- ]?in|pull[- ]?out|zoom|crane|tilt|handheld|static|steady|sweep(?:ing)?|drift(?:ing)?|orbit(?:ing)?|fly[- ]?through|moving)\b/i,
};

// Word boundaries matter: a plain substring match would credit "no texture"
// with text protection.
export function coversNegativeGroup(prompt, phrases) {
  return phrases.some((phrase) => new RegExp(`\\b${phrase}\\b`, "i").test(prompt));
}

// The DECLARED prompt that will reach the generator, or null when the scene
// has no generating strategy / no declared prompt. Shared with the
// strategy-contract and prompt-dimension checks so both agree on which scenes
// they are judging. #355: a chain scene's derived prompt (assetNeed /
// voiceover) is deliberately absent — it is fallback text, not an authored
// 6/8-dimension write, and must not be warned on for being "thin". A chain
// scene's own DECLARED aiVideo/aiImage prompt is still a real generation input
// and stays in the sweep.
function generatingPrompt(scene) {
  if (!GENERATING_STRATEGIES.has(scene.mediaStrategy)) return null;
  const prompt = IMAGE_GENERATING_STRATEGIES.has(scene.mediaStrategy)
    ? scene.aiImage?.prompt
    : scene.aiVideo?.prompt;
  if (typeof prompt !== "string" || prompt.trim() === "") return null;
  return prompt;
}

/**
 * Every DECLARED prompt a scene may generate from, with its field name.
 * Explicit strategies yield exactly one; a #355 chain scene yields whichever
 * of aiVideo.prompt / aiImage.prompt the writer declared. Both are judged:
 * the chain can downgrade to the image form after the video budget is spent,
 * so checking only the currently-preferred prompt would let the prompt that
 * actually runs escape the sweep. Derived claim text is not an authored
 * 6/8-dimension write and is deliberately absent.
 */
function generatingPrompts(scene) {
  if (GENERATING_STRATEGIES.has(scene.mediaStrategy)) {
    const prompt = generatingPrompt(scene);
    if (prompt === null) return [];
    return [
      {
        prompt,
        field: IMAGE_GENERATING_STRATEGIES.has(scene.mediaStrategy)
          ? "aiImage.prompt"
          : "aiVideo.prompt",
      },
    ];
  }
  if (!resolveMediaPlan(scene).auto) return [];
  const prompts = [];
  if (typeof scene.aiVideo?.prompt === "string" && scene.aiVideo.prompt.trim() !== "") {
    prompts.push({ prompt: scene.aiVideo.prompt, field: "aiVideo.prompt" });
  }
  if (typeof scene.aiImage?.prompt === "string" && scene.aiImage.prompt.trim() !== "") {
    prompts.push({ prompt: scene.aiImage.prompt, field: "aiImage.prompt" });
  }
  return prompts;
}

/**
 * The machine-judgeable part of an opted-in b-roll prompt (#289 quality gate,
 * extending the #166 numeral sweep). Three warn-only criteria:
 *  a) stray Arabic numerals — move data values into texts;
 *  b) thin write — no framing and no camera move stated (subject-only);
 *  c) cross-scene verbatim reuse — the same normalized prompt on 2+ scenes.
 *
 * NEGATIVE group coverage is NOT checked here: since #166 layer 2 the constants
 * are injected at generation time (lib/b-roll/prompt-injection.mjs), so a
 * declared prompt without them is correct, not incomplete.
 *
 * Warn-only by design: preflight must keep exiting 0 (S21). Silent for scenes
 * that never generate (no generating strategy, or a blank prompt the contract
 * check already fails) and for clean prompts.
 */
export function checkBrollPromptDimensions(scenes) {
  const CHECK = "B-roll prompt dimensions";
  const CATEGORY = "Media";
  const results = [];
  const warn = (detail, fix) =>
    results.push({ level: "warn", category: CATEGORY, check: CHECK, detail, fix });

  // Normalized prompt → scene ids, for the cross-scene reuse sweep.
  const byPrompt = new Map();

  for (const scene of scenes) {
    const prompts = generatingPrompts(scene);
    if (prompts.length === 0) continue;
    const auto = resolveMediaPlan(scene).auto;
    for (const { prompt, field } of prompts) {
      // Explicit strategies keep their historical message shape; chain
      // scenes name the field so a two-prompt scene stays attributable.
      const subject = auto ? field : "prompt";

      // (a) numeral sweep.
      const numerals = [...new Set(prompt.match(NUMERAL_PATTERN) ?? [])];
      if (numerals.length > 0) {
        warn(
          `Scene ${scene.id} ${subject} contains Arabic numerals (${numerals.join(", ")})`,
          "Move data values into texts — T2V/T2I garbles glyphs; " +
            "an element count (e.g. '3 layers') is fine as-is",
        );
      }

      // (b) thin-write sweep — heuristic keyword probe, not a semantic read.
      const hasShotDirection = Object.values(BROLL_SHOT_SIGNALS).some((re) => re.test(prompt));
      if (!hasShotDirection) {
        warn(
          `Scene ${scene.id} ${subject} names no camera framing or camera move (subject-only thin write; heuristic)`,
          "State a framing and a camera move (e.g. 'medium shot, slow push-in'). " +
            "Protocol: docs/video-script-writing-guide.md → Declared b-roll prompt 写作协议",
        );
      }

      // (c) reuse bookkeeping.
      const key = prompt.trim().toLowerCase().replace(/\s+/g, " ");
      if (!byPrompt.has(key)) byPrompt.set(key, []);
      byPrompt.get(key).push(scene.id);
    }
  }

  // (c) emit reuse warnings once the whole pack is seen.
  for (const ids of byPrompt.values()) {
    if (ids.length < 2) continue;
    for (const id of ids) {
      warn(
        `Scene ${id} declared prompt is verbatim-reused across ${ids.length} scenes (ids: ${ids.join(", ")})`,
        "Rewrite each scene's prompt around its own subject — verbatim reuse defeats the scene→prompt adapter",
      );
    }
  }

  return results;
}

// ─── Avatar declaration contract (#214 ticket 01) ───

/**
 * Optional `scene.avatar` foreground layer (digital human). Declaration state
 * is `{}` — the generation step writes back `videoPath` after the package's
 * plan is approved. Fail-closed: an unknown key or malformed interval must be
 * caught HERE, before TTS spends money — not at render time.
 *
 * Schema (S2 spec, grill 定案 1/7):
 *   avatar: {
 *     videoPath?: string            — written back by the generation step
 *     position?: "right-card"       — default; the only rendered variant (1′)
 *     scale?: number > 0            — optional card scale override
 *     present?: [{ from, to }]      — on-screen seconds; omitted = full scene
 *   }
 */
const AVATAR_POSITIONS = ["right-card"];
const AVATAR_KEYS = ["videoPath", "position", "scale", "present"];
/** Advisory usage-strategy rows; the aggregate sends these to the editorial bucket. */
const AVATAR_USAGE_CHECK = "Avatar usage strategy";
// Present-interval overflow can only be estimated here (scene-rules runs
// pre-TTS): the platform budget rate is the established voiceover pace
// (checkVoiceoverWordCount). The generation step enforces the exact TTS
// duration; this check only catches obviously wrong declarations.
const AVATAR_WPS = THRESHOLDS.voiceoverEstimateWps;
const AVATAR_DURATION_TOLERANCE = 2;

function avatarIntervalProblems(scene, present) {
  const problems = [];
  if (!Array.isArray(present) || present.length === 0) {
    return [`present must be a non-empty array of {from, to} intervals`];
  }
  const valid = [];
  for (const iv of present) {
    if (
      iv === null ||
      typeof iv !== "object" ||
      Array.isArray(iv) ||
      typeof iv.from !== "number" ||
      typeof iv.to !== "number" ||
      !Number.isFinite(iv.from) ||
      !Number.isFinite(iv.to)
    ) {
      problems.push(`present interval ${JSON.stringify(iv)} must be {from: number, to: number}`);
      continue;
    }
    if (iv.from < 0) {
      problems.push(`present interval from=${iv.from} is negative`);
      continue;
    }
    if (iv.from >= iv.to) {
      problems.push(`present interval from=${iv.from} >= to=${iv.to}`);
      continue;
    }
    valid.push(iv);
  }
  // Overlap is order-independent: sort by `from` before comparing adjacent pairs
  const sorted = [...valid].sort((a, b) => a.from - b.from);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].from < sorted[i - 1].to) {
      problems.push(
        `present intervals overlap: [{from: ${sorted[i - 1].from}, to: ${sorted[i - 1].to}}, {from: ${sorted[i].from}, to: ${sorted[i].to}}]`,
      );
      break;
    }
  }
  if (sorted.length > 0) {
    const estSec = (scene.voiceover || "").split(/\s+/).filter(Boolean).length / AVATAR_WPS;
    const maxTo = Math.max(...sorted.map((iv) => iv.to));
    if (maxTo > estSec * AVATAR_DURATION_TOLERANCE) {
      problems.push(
        `present ends at ${maxTo}s but scene voiceover is ~${estSec.toFixed(1)}s (${AVATAR_WPS} wps estimate; exact check happens post-TTS in the generation step)`,
      );
    }
  }
  return problems;
}

/**
 * Avatar declaration contract check. Skips silently when no scene declares
 * avatar (legacy scene-data compat — zero impact on existing packages).
 */
export function checkAvatarContract(scenes) {
  const avatarScenes = scenes.filter((s) => s.avatar !== undefined);
  if (avatarScenes.length === 0) return [];

  const CHECK = "Avatar declaration contract";
  const CATEGORY = "Structure";
  const results = [];
  for (const scene of avatarScenes) {
    const avatar = scene.avatar;
    if (avatar === null || typeof avatar !== "object" || Array.isArray(avatar)) {
      results.push({
        level: "fail",
        category: CATEGORY,
        check: CHECK,
        detail: `Scene ${scene.id}: avatar must be an object, got ${avatar === null ? "null" : Array.isArray(avatar) ? "array" : typeof avatar}`,
        fix: "Write avatar: {} to declare (generation step fills videoPath), or remove the field",
      });
      continue;
    }

    const unknown = Object.keys(avatar).filter((k) => !AVATAR_KEYS.includes(k));
    if (unknown.length > 0) {
      results.push({
        level: "fail",
        category: CATEGORY,
        check: CHECK,
        detail: `Scene ${scene.id}: unknown avatar field(s): ${unknown.join(", ")} — allowed: ${AVATAR_KEYS.join(", ")}`,
        fix: "Fix the field name spelled above (fail-closed: an unknown key would otherwise be silently ignored)",
      });
      continue;
    }

    let sceneFailed = false;

    if (avatar.position !== undefined && !AVATAR_POSITIONS.includes(avatar.position)) {
      results.push({
        level: "fail",
        category: CATEGORY,
        check: CHECK,
        detail: `Scene ${scene.id}: position="${avatar.position}" is not rendered — allowed: ${AVATAR_POSITIONS.join(", ")}`,
        fix: `Remove position (defaults to "${AVATAR_POSITIONS[0]}") or set it to "${AVATAR_POSITIONS[0]}"`,
      });
      sceneFailed = true;
    }

    if (
      avatar.scale !== undefined &&
      (typeof avatar.scale !== "number" || !Number.isFinite(avatar.scale) || avatar.scale <= 0)
    ) {
      results.push({
        level: "fail",
        category: CATEGORY,
        check: CHECK,
        detail: `Scene ${scene.id}: scale must be a positive number, got ${JSON.stringify(avatar.scale)}`,
        fix: "Remove scale to use the card default, or set a positive multiplier",
      });
      sceneFailed = true;
    }

    if (
      avatar.videoPath !== undefined &&
      (typeof avatar.videoPath !== "string" || avatar.videoPath.trim() === "")
    ) {
      results.push({
        level: "fail",
        category: CATEGORY,
        check: CHECK,
        detail: `Scene ${scene.id}: videoPath must be a non-empty string, got ${JSON.stringify(avatar.videoPath)}`,
        fix: "Remove videoPath (the generation step writes it back) or set the generated file path",
      });
      sceneFailed = true;
    }

    if (avatar.present !== undefined) {
      for (const problem of avatarIntervalProblems(scene, avatar.present)) {
        results.push({
          level: "fail",
          category: CATEGORY,
          check: CHECK,
          detail: `Scene ${scene.id}: ${problem}`,
          fix: "Fix the present interval(s) — seconds within this scene's voiceover duration",
        });
        sceneFailed = true;
      }
    }

    if (!sceneFailed) {
      if (avatar.videoPath === undefined) {
        results.push({
          level: "pass",
          category: CATEGORY,
          check: CHECK,
          detail: `Scene ${scene.id}: declared, pending generation`,
        });
        results.push({
          level: "warn",
          category: CATEGORY,
          check: "Avatar pending generation",
          detail: `Scene ${scene.id}: avatar declared but no videoPath yet`,
          fix: "Run the digital-human generation CLI (plan → approve → run) for this package before rendering",
        });
      } else {
        results.push({
          level: "pass",
          category: CATEGORY,
          check: CHECK,
          detail: `Scene ${scene.id}: videoPath="${avatar.videoPath}" (file existence checked at render time)`,
        });
      }
    }
  }

  // Usage-strategy warnings (docs/research/dh-presenter-usage-strategy-research.md,
  // executed as the guide's whitelist/blacklist subset that is mechanically
  // checkable). Warn-only — the semantic judgment stays with the script agent
  // and the plan dry-run HITL, never a fail. The aggregate routes these to the
  // editorial bucket (#763): a judgment call, not a render contract.
  if (scenes[0]?.avatar !== undefined && scenes[0]?.visualType === "hook") {
    results.push({
      level: "warn",
      category: CATEGORY,
      check: AVATAR_USAGE_CHECK,
      detail: `Scene ${scenes[0].id} (hook) declares an avatar — hook is on the declaration blacklist: a face in the first seconds adds little retention (30s retention turns negative; a human-voice hook is an order of magnitude stronger)`,
      fix: "Remove this avatar declaration, or scope present to exclude the first ~3s of the hook",
    });
  }
  if (avatarScenes.length > 4) {
    results.push({
      level: "warn",
      category: CATEGORY,
      check: AVATAR_USAGE_CHECK,
      detail: `${avatarScenes.length} scenes declare avatars — the evidence-based band for a 30-60s package is 2-4 on-screen segments (AI presenter is an accent, not the channel's backbone; news-explainer has the LOWEST AI-presenter acceptance)`,
      fix: "Trim to CTA / key-payoff / data-moment scenes per the script guide's avatar strategy section",
    });
  }
  for (const scene of avatarScenes) {
    for (const iv of scene.avatar?.present ?? []) {
      if (iv.to - iv.from > 8) {
        results.push({
          level: "warn",
          category: CATEGORY,
          check: AVATAR_USAGE_CHECK,
          detail: `Scene ${scene.id}: present interval ${iv.from}-${iv.to}s holds the avatar on screen for ${(iv.to - iv.from).toFixed(0)}s continuously — evidence supports cutting away within a few seconds (pattern-interrupt cadence)`,
          fix: "Split the interval or let the background run full-bleed mid-segment",
        });
      }
    }
  }
  return results;
}

/**
 * Caption language gate (2026-12-02): the Feishu caption card is English-only,
 * with no Chinese text and no currency label. `$8.5 billion` passes; `RMB 60B`
 * and `USD VALUATION` do not. This runs pre-render so a Chinese caption cannot
 * reach the expensive render/notify path.
 */
const CAPTION_CJK_PATTERN = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/u;

function checkCaptionLanguage(seriesMeta, { meta = null } = {}) {
  const fields = [
    ["title", seriesMeta?.title],
    ["description", seriesMeta?.description],
    ["pinnedComment", seriesMeta?.pinnedComment],
    ...[
      ...(Array.isArray(seriesMeta?.hashtags) ? seriesMeta.hashtags : []),
      ...(Array.isArray(meta?.hashtags) ? meta.hashtags : []),
    ].map((tag, i) => [`hashtag ${i + 1}`, tag]),
  ];
  const cjk = fields.find(([, value]) => CAPTION_CJK_PATTERN.test(String(value ?? "")));
  if (cjk) {
    return [
      {
        level: "fail",
        category: "Caption",
        check: "Caption language (English only)",
        detail: `Field "${cjk[0]}" contains Chinese characters: ${JSON.stringify(cjk[1])}`,
        fix: "Rewrite the caption/title/hashtags in English; the Feishu caption card must not contain Chinese.",
      },
    ];
  }

  const labelled = fields.find(([, value]) => CURRENCY_LABEL_PATTERN.test(String(value ?? "")));
  if (labelled) {
    return [
      {
        level: "fail",
        category: "Caption",
        check: "Caption currency label (USD-only amounts)",
        detail: `Field "${labelled[0]}" carries a currency label: ${JSON.stringify(labelled[1])}`,
        fix: "Use the $ symbol and the USD amount only; drop USD/RMB/CNY/HKD labels and exchange-rate notes.",
      },
    ];
  }

  return [
    {
      level: "pass",
      category: "Caption",
      check: "Caption language (English only)",
    },
  ];
}

/**
 * Caption readability, checked at pre-render time from metadata.description.
 *
 * The assembled caption (with CTA + hashtags) is measured again by
 * generate-publish-package; this check catches the common cause early — a
 * manually written metadata.description that is a 400-char wall. New packs
 * fail; packs created before 2026-11-25 are grandfathered and warned so an
 * already-accepted caption is not invalidated retroactively.
 *
 * @param {object|null} seriesMeta - metadata from scene-data.mjs
 * @param {{meta?: object|null}} [opts]
 * @returns {Array<object>}
 */
function checkCaptionReadability(seriesMeta, { meta = null } = {}) {
  const description =
    typeof seriesMeta?.description === "string" ? seriesMeta.description.trim() : "";
  if (description.length === 0) return [];

  const audit = auditCaptionReadability(description);
  if (audit.issues.length === 0) {
    return [
      {
        level: "pass",
        category: "Caption",
        check: "Caption readability",
        detail: `body ${audit.metrics.bodyChars}, first block ${audit.metrics.previewChars}`,
      },
    ];
  }

  const enforce = shouldEnforceCaptionReadability(meta);
  const fails = audit.issues.filter((issue) => issue.level === "fail");
  const level = enforce && fails.length > 0 ? "fail" : "warn";
  return [
    {
      level,
      category: "Caption",
      check: "Caption readability",
      detail: audit.issues.map((issue) => issue.message).join("; "),
      fix:
        "Rewrite metadata.description: put the hook in the first 100 chars " +
        "(hard 150), keep the body under 200 (hard 300); hashtags stay 3-5.",
    },
  ];
}

/**
 * Hashtag quality gate: manual meta.hashtags must be searchable, not a
 * version string or a secondary company name. Runs before render so a bad
 * tag never reaches the expensive TTS/render path.
 */
function checkHashtagQuality(meta) {
  if (!Array.isArray(meta?.hashtags) || meta.hashtags.length === 0) {
    return [
      {
        level: "pass",
        category: "Hashtag",
        check: "Hashtag quality",
        detail: "auto-derived (no manual meta.hashtags override)",
      },
    ];
  }

  let pool;
  try {
    pool = loadPool();
  } catch (error) {
    return [
      {
        level: "fail",
        category: "Hashtag",
        check: "Hashtag quality",
        detail: `hashtag pool unavailable: ${error.message}`,
        fix: "Restore scripts/short-video/config/hashtag-pool.json before publishing",
      },
    ];
  }

  const { kept, dropped, usable } = sanitizeHashtags({
    hashtags: meta.hashtags,
    meta,
    pool,
    min: 3,
  });
  if (dropped.length === 0) {
    return [
      {
        level: "pass",
        category: "Hashtag",
        check: "Hashtag quality",
        detail: `${kept.length} manual tags backed by pool / product / category evidence`,
      },
    ];
  }
  if (usable) {
    return [
      {
        level: "warn",
        category: "Hashtag",
        check: "Hashtag quality",
        detail: `${dropped.map((issue) => issue.message).join("; ")} — auto-dropped from the publish package; ${kept.length} valid tags remain`,
        fix: "No manual edit needed; the caption generator keeps only the valid tags.",
      },
    ];
  }

  return dropped.map((issue) => ({
    level: "fail",
    category: "Hashtag",
    check: "Hashtag quality",
    detail: issue.message,
    fix:
      "Add at least 3 valid tags in content/<slug>/meta.mjs: drop version strings, " +
      "use the product tag instead of a secondary company name, and add " +
      "a sampled hashtag-pool entry for any new category tag.",
  }));
}

export function runAllSceneDataChecks(scenes, seriesMeta, opts = {}) {
  const meta = opts.meta || null;
  const avatarResults = checkAvatarContract(scenes);
  // One claim map for both checks, so "has a usable claim" and "would hints be
  // read" can never disagree about the same scene (#354 review).
  const claimPhrases = sceneClaimPhrases(scenes);
  const gateChecks = [
    ...checkSceneCount(scenes, opts),
    ...checkScenePlanJustification(meta, opts),
    ...checkLengthDecision(meta, opts),
    ...checkHookVisualType(scenes),
    ...checkHookContract(scenes),
    ...checkCTAVisualType(scenes),
    ...checkCTAActionContract(scenes),
    ...checkNoEmDashes(scenes),
    ...checkHookDiffersFromText(scenes),
    ...checkSEOKeywords(scenes),
    ...checkCaptionLanguage(opts.metadata ?? seriesMeta, { meta }),
    ...checkCaptionReadability(opts.metadata ?? seriesMeta, { meta }),
    ...checkHashtagQuality(meta),
    ...checkSourceAttribution(scenes),
    ...checkVoiceoverWordCount(scenes, opts),
    ...checkOneBreath(scenes),
    ...checkSeriesMeta(seriesMeta),
    ...checkClickbait(scenes),
    ...checkUnverifiedClaims(scenes),
    ...checkNoWatermarks(scenes),
    ...checkSemanticConsistency(scenes),
    ...checkHookMediaContract(scenes),
    ...checkNarrativeMediaWarning(scenes, claimPhrases),
    ...checkMediaDensityPreflight(scenes, { meta }),
    ...checkContainBandCoverage(scenes, { mediaDimensions: opts.mediaDimensions }),
    ...checkPacingSpread(scenes, { sceneDurations: opts.sceneDurations }),
    ...checkTextConcatenation(scenes),
    ...checkLayoutField(scenes),
    ...checkSemanticBeats(scenes),
    ...checkTemplateContract(scenes),
    ...checkInfoSpec(scenes),
    ...checkChartPinContract(scenes),
    ...auditChartClaimAgreement(scenes),
    ...auditAttentionBudget(scenes),
    ...auditNarrativeArc(scenes, opts),
    ...checkVisualTypeWhitelist(scenes, opts),
    ...checkInstructCoverage(scenes, opts),
    ...checkAssetNeedAnnotation(scenes),
    ...checkMediaFieldSchema(scenes),
    ...checkCrossContentAssetReuse(scenes, {
      contentRoot: opts.contentRoot,
      contentDirAbs: opts.contentDirAbs,
      slug: opts.contentSlug,
      meta,
    }),
    ...checkEventCoverage(scenes, meta),
    ...checkMotionFloorPreflight(scenes, meta),
    ...checkVisualDensity(scenes, meta, opts),
    ...checkTextPlacement(scenes, meta),
    ...checkTextSafeGeometry(scenes, meta),
    ...checkBarCopyFit(scenes, meta),
    ...checkSingleLineSlotFit(scenes),
    ...checkMediaLanguageContract(scenes, { meta }),
    ...checkAcronymFullName(scenes, { meta }),
    ...checkMediaFirstContract(scenes),
    ...checkMediaBedConsistency(scenes),
    ...checkMotionEvidenceLayout(scenes, { meta, mediaDimensions: opts.mediaDimensions }),
    ...checkCropContract(scenes, { meta, mediaDimensions: opts.mediaDimensions }),
    ...checkMediaCopyDensity(scenes, { meta }),
    ...checkSearchHintsSchema(scenes, claimPhrases),
    ...checkMediaStrategyContract(scenes),
    ...checkMediaOptOutDeprecation(scenes),
    ...checkLayoutMediaRouting(scenes),
    ...checkMediaRoleContract(scenes),
    ...checkContainFitBand(scenes),
    ...checkHeaderSlots(scenes),
    ...checkEmptyField(scenes, opts),
    ...checkFocusLight(scenes),
    ...checkBrollPromptDimensions(scenes),
    ...checkCurrencyUsdOnly(scenes),
    ...runIndustryFactChecks(scenes, {
      meta,
      today: opts.today,
      context: opts.industryContext,
    }),
    ...avatarResults.filter((r) => r.check !== AVATAR_USAGE_CHECK),
  ];

  // Editorial judgment (#763): assertions that need taste, context or world
  // knowledge the run cannot supply. They are reported as advice and never
  // reach pass/warn/fail, so they can't block a render or inflate the gate.
  const EDITORIAL_RUNNERS = [
    () => checkHookCompellingElement(scenes),
    () => checkHookLayoutSelection(scenes, opts, meta),
    () => checkHookVisualPriority(scenes, meta),
    () => checkHookMotionEnergy(scenes, meta, opts),
    () => checkAssetOrderPriority(scenes, meta),
    () => checkHookSentenceFamily(scenes),
    () => checkHookDuration(scenes, opts),
    () => checkShareWorthyData(scenes),
    () => checkSubjectVisibility(scenes, meta),
    () => checkTeleprompterRhythm(scenes),
    () => checkCTAStacking(scenes),
    () => checkPrimaryGoal(scenes),
    () => checkLoopClose(scenes, meta),
    () => checkBodyTextVoRedundancy(scenes),
    () => checkOpenLoop(scenes),
    () => checkPatternInterrupt(scenes),
    () => checkLoopClosureNarrative(scenes),
    () => checkTextWidthBudget(scenes),
    () => auditInfoLayoutPreference(scenes),
    () => checkNoAIVocabulary(scenes),
    () => checkNoWrittenOpener(scenes),
    () => checkNoDeadClosers(scenes),
    () => checkNoGreeting(scenes),
    () => avatarResults.filter((r) => r.check === AVATAR_USAGE_CHECK),
  ];
  const editorial = EDITORIAL_RUNNERS.flatMap((run) =>
    run().map(({ level, ...rest }) => ({ ...rest, level: "advisory", severity: level })),
  );

  return {
    pass: gateChecks.filter((r) => r.level === "pass"),
    warn: gateChecks.filter((r) => r.level === "warn"),
    fail: gateChecks.filter((r) => r.level === "fail"),
    editorial,
  };
}
