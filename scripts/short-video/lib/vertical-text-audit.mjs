/**
 * vertical-text-audit.mjs — on-screen text audit for the 2C vertical pool
 * (#1711 2C-5).
 *
 * The pool ranks clips for an English-first vertical pipeline, so two visible
 * properties matter before a clip is written: what language the burned-in text
 * is, and how risky that text is for reuse (heavy captions, Chinese residue,
 * promotional copy). This module is the deterministic half: it turns OCR / VLM
 * observations into `on_screen_language` and `text_risk`, with every threshold
 * and action in `config/vertical-text-policy.json`.
 *
 * The default policy is mark-only (`mode: "flag"`): a high-risk clip is still
 * written to the pool, with `text_policy_action: "review"` and
 * `needs_review: true`. Switching the policy to `enforce` is what turns the
 * configured `reject` action into an actual rejection. No text verdict is ever
 * invented: OCR unavailable → `unknown`, and the caller can still write the
 * clip.
 *
 * Sampling is deliberately three frames (10% / 50% / 90%) — the same frames the
 * native-vertical detector already extracts. A caption that only exists at the
 * very start or end is a known blind spot; the report records it.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ocrImage } from "./vertical-ocr.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_TEXT_POLICY_PATH = join(HERE, "..", "config", "vertical-text-policy.json");

export const ON_SCREEN_LANGUAGES = Object.freeze(["en", "zh", "mixed", "other", "none", "unknown"]);
export const TEXT_RISKS = Object.freeze(["none", "low", "medium", "high", "unknown"]);
export const TEXT_ACTIONS = Object.freeze(["allow", "review", "reject", "unknown"]);

/**
 * Default policy. Keep this object and `config/vertical-text-policy.json` in
 * sync: the JSON is the operator-facing copy, this object is what tests and a
 * missing config fall back to. `loadTextPolicy` merges the file over it.
 */
const DEFAULT_TEXT_POLICY = Object.freeze({
  version: 1,
  mode: "flag",
  ocr: Object.freeze({ backend: "auto", minConfidence: 0.3 }),
  vlm: Object.freeze({ enabled: false, framesPerClip: 1 }),
  captions: Object.freeze({
    minCharsPerFrame: 12,
    mediumFrameShare: 0.67,
    highFrameShare: 0.67,
    mediumAreaShare: 0.04,
    highAreaShare: 0.12,
    highCharsPerFrame: 150,
  }),
  chinese: Object.freeze({ highHanChars: 4 }),
  promo: Object.freeze({
    ctaTerms: Object.freeze([
      "link in bio",
      "shop now",
      "buy now",
      "order now",
      "swipe up",
      "限时",
      "下单",
      "购买",
      "抢购",
      "领券",
      "扫码",
    ]),
    terms: Object.freeze([
      "discount",
      "promo code",
      "coupon",
      "% off",
      "free shipping",
      "book now",
      "get yours",
      "优惠",
      "折扣",
      "私信",
      "链接",
    ]),
    highWhenMatches: 2,
  }),
  actions: Object.freeze({
    none: "allow",
    low: "allow",
    medium: "allow",
    high: "review",
  }),
});

const MODES = new Set(["flag", "enforce"]);
const RISK_LEVEL = Object.freeze({ none: 0, low: 1, medium: 2, high: 3 });

function fail(message) {
  throw new Error(`vertical text policy: ${message}`);
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function mergeSection(defaults, raw, name) {
  if (raw == null) return { ...defaults };
  if (!isPlainObject(raw)) fail(`${name} must be an object`);
  return { ...defaults, ...raw };
}

function assertFinite(value, name) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    fail(`${name} must be a non-negative number`);
  }
}

function assertStringArray(value, name) {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string" || !item.trim())) {
    fail(`${name} must be a non-empty array of strings`);
  }
}

/**
 * Validate and merge a raw policy over the defaults. Unknown keys are rejected
 * so a typo (`caption` vs `captions`) cannot silently keep default behaviour.
 */
export function mergeTextPolicy(raw = {}) {
  if (!isPlainObject(raw)) fail("policy must be an object");
  const allowed = new Set([
    "version",
    "mode",
    "ocr",
    "vlm",
    "captions",
    "chinese",
    "promo",
    "actions",
  ]);
  for (const key of Object.keys(raw)) {
    if (!allowed.has(key)) fail(`unknown key "${key}"`);
  }
  if (raw.version != null && raw.version !== 1) fail(`unsupported version ${raw.version}`);
  if (raw.mode != null && !MODES.has(raw.mode)) fail(`unknown mode "${raw.mode}"`);

  const policy = {
    version: 1,
    mode: raw.mode ?? DEFAULT_TEXT_POLICY.mode,
    ocr: mergeSection(DEFAULT_TEXT_POLICY.ocr, raw.ocr, "ocr"),
    vlm: mergeSection(DEFAULT_TEXT_POLICY.vlm, raw.vlm, "vlm"),
    captions: mergeSection(DEFAULT_TEXT_POLICY.captions, raw.captions, "captions"),
    chinese: mergeSection(DEFAULT_TEXT_POLICY.chinese, raw.chinese, "chinese"),
    promo: mergeSection(DEFAULT_TEXT_POLICY.promo, raw.promo, "promo"),
    actions: mergeSection(DEFAULT_TEXT_POLICY.actions, raw.actions, "actions"),
  };

  if (
    policy.ocr.backend != null &&
    !["auto", "vision", "tesseract", "none"].includes(policy.ocr.backend)
  ) {
    fail(`unknown ocr.backend "${policy.ocr.backend}"`);
  }
  assertFinite(policy.ocr.minConfidence, "ocr.minConfidence");
  if (typeof policy.vlm.enabled !== "boolean") fail("vlm.enabled must be a boolean");
  assertFinite(policy.vlm.framesPerClip, "vlm.framesPerClip");
  for (const key of [
    "minCharsPerFrame",
    "mediumFrameShare",
    "highFrameShare",
    "mediumAreaShare",
    "highAreaShare",
    "highCharsPerFrame",
  ]) {
    assertFinite(policy.captions[key], `captions.${key}`);
  }
  for (const key of ["mediumFrameShare", "highFrameShare", "mediumAreaShare", "highAreaShare"]) {
    if (policy.captions[key] > 1) fail(`captions.${key} must be <= 1`);
  }
  if (policy.captions.mediumFrameShare > policy.captions.highFrameShare) {
    fail("captions.mediumFrameShare must be <= captions.highFrameShare");
  }
  if (policy.captions.mediumAreaShare > policy.captions.highAreaShare) {
    fail("captions.mediumAreaShare must be <= captions.highAreaShare");
  }
  assertFinite(policy.chinese.highHanChars, "chinese.highHanChars");
  assertStringArray(policy.promo.ctaTerms, "promo.ctaTerms");
  assertStringArray(policy.promo.terms, "promo.terms");
  assertFinite(policy.promo.highWhenMatches, "promo.highWhenMatches");
  for (const [risk, action] of Object.entries(policy.actions)) {
    if (!(risk in RISK_LEVEL)) fail(`actions.${risk} is not a risk level`);
    if (!["allow", "review", "reject"].includes(action)) {
      fail(`actions.${risk} must be allow / review / reject`);
    }
  }
  return policy;
}

export function loadTextPolicy(path = DEFAULT_TEXT_POLICY_PATH) {
  let raw;
  try {
    raw = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return mergeTextPolicy({});
    throw new Error(`vertical text policy: cannot read ${path}: ${error.message}`);
  }
  return mergeTextPolicy(raw);
}

export function countScripts(text) {
  const source = String(text ?? "");
  const latin = (source.match(/\p{Script=Latin}/gu) ?? []).length;
  const han = (source.match(/\p{Script=Han}/gu) ?? []).length;
  const letters = (source.match(/\p{L}/gu) ?? []).length;
  return {
    chars: source.replace(/\s+/g, "").length,
    letters,
    latin,
    han,
    other: letters - latin - han,
  };
}

/** Script-only language; VLM language is merged separately. */
export function classifyScriptLanguage(counts) {
  const { latin, han, other } = counts;
  if (latin + han + other === 0) return "none";
  if (han > 0 && latin === 0 && other === 0) return "zh";
  if (han === 0 && other === 0 && latin > 0) return "en";
  if (han === 0 && latin === 0 && other > 0) return "other";
  return "mixed";
}

/**
 * Merge the script verdict with the VLM's own language label. Contradictions
 * are evidence of mixed on-screen text, not a reason to pick a winner.
 */
export function mergeLanguage(scriptLanguage, vlmLanguage) {
  const a = scriptLanguage === "none" || scriptLanguage === "unknown" ? null : scriptLanguage;
  const b =
    vlmLanguage == null || vlmLanguage === "none" || vlmLanguage === "unknown" ? null : vlmLanguage;
  if (!a && !b) return "none";
  if (!a) return b;
  if (!b) return a;
  if (a === b) return a;
  return "mixed";
}

function maxRisk(...risks) {
  return risks.reduce((best, risk) => (RISK_LEVEL[risk] > RISK_LEVEL[best] ? risk : best), "none");
}

function frameShareOf(frames, policy) {
  if (!frames.length) return 0;
  const minChars = policy.captions.minCharsPerFrame;
  const withText = frames.filter(
    (frame) => (frame.ocr?.text ?? "").replace(/\s+/g, "").length >= minChars,
  ).length;
  return withText / frames.length;
}

function captionRisk(frames, vlm, policy) {
  const usable = frames.filter((frame) => frame.ocr?.ok);
  const share = frameShareOf(usable, policy);
  const chars = usable.reduce(
    (sum, frame) => sum + (frame.ocr?.text ?? "").replace(/\s+/g, "").length,
    0,
  );
  const averageChars = usable.length ? chars / usable.length : 0;
  const areaShare = usable.reduce((best, frame) => Math.max(best, frame.ocr?.areaShare ?? 0), 0);
  const burnedIn =
    vlm?.ok &&
    vlm.burned_in_captions === "yes" &&
    String(vlm.transcription ?? "").replace(/\s/g, "").length >= policy.captions.minCharsPerFrame;
  const anyText = chars > 0;
  if (!anyText && !burnedIn) return { risk: "none", share, averageChars, areaShare };
  if (areaShare >= policy.captions.highAreaShare)
    return { risk: "high", share, averageChars, areaShare };
  if (
    share >= policy.captions.highFrameShare &&
    averageChars >= policy.captions.highCharsPerFrame
  ) {
    return { risk: "high", share, averageChars, areaShare };
  }
  if (burnedIn || areaShare >= policy.captions.mediumAreaShare) {
    return { risk: "medium", share, averageChars, areaShare };
  }
  if (
    share >= policy.captions.mediumFrameShare &&
    averageChars >= policy.captions.minCharsPerFrame
  ) {
    return { risk: "medium", share, averageChars, areaShare };
  }
  return { risk: anyText ? "low" : "none", share, averageChars, areaShare };
}

function chineseRisk(counts, policy) {
  if (counts.han === 0) return "none";
  const hanShare = counts.han / Math.max(1, counts.han + counts.latin);
  if (counts.han >= policy.chinese.highHanChars) return "high";
  if (counts.han >= 2 && hanShare >= 0.5) return "high";
  return "medium";
}

function promoRisk(text, vlm, policy) {
  const haystack = String(text ?? "").toLowerCase();
  const cta = policy.promo.ctaTerms.filter((term) => haystack.includes(term.toLowerCase()));
  const promo = policy.promo.terms.filter((term) => haystack.includes(term.toLowerCase()));
  const terms = [...new Set([...cta, ...promo])];
  const vlmAd = vlm?.ok && (vlm.ad_copy === "yes" || vlm.ad_copy === true);
  if (cta.length > 0) return { risk: "high", terms };
  if (promo.length >= policy.promo.highWhenMatches) return { risk: "high", terms };
  // VLM alone is a weak promoter: brand/product cards routinely read as "ad"
  // to a vision model. It needs a lexical term to escalate, otherwise it only
  // marks medium.
  if (promo.length === 1) return { risk: vlmAd ? "high" : "medium", terms };
  if (vlmAd) return { risk: "medium", terms };
  return { risk: "none", terms };
}

/**
 * Pure assessment over already-collected OCR / VLM evidence.
 *
 * @param {{frames: Array<{file: string, at?: number, ocr: object}>, vlm?: object, policy?: object}} input
 */
export function assessTextEvidence({ frames = [], vlm = null, policy = DEFAULT_TEXT_POLICY } = {}) {
  const usable = frames.filter((frame) => frame.ocr?.ok);
  const vlmOk = Boolean(vlm?.ok);
  if (usable.length === 0 && !vlmOk) {
    return {
      status: "unavailable",
      on_screen_language: "unknown",
      text_risk: "unknown",
      reasons: [],
      action: "unknown",
      signals: {},
      frames: frames.map(compactFrame),
      vlm: vlm ? compactVlm(vlm) : null,
    };
  }

  const ocrText = usable.map((frame) => frame.ocr.text ?? "").join("\n");
  const vlmText = vlmOk ? (vlm.transcription ?? "") : "";
  const vlmHasText = String(vlmText).replace(/[.。…\s-]/g, "").length > 0;
  // A VLM that answered with "..." did not transcribe anything; its language
  // and caption flags are then a guess, not evidence. Only let it speak when it
  // produced text or OCR already proved there is text on screen.
  const effectiveVlm = vlmOk && (vlmHasText || ocrText.trim().length > 0) ? vlm : null;
  const counts = countScripts(`${ocrText}\n${vlmText}`);
  const scriptLanguage = classifyScriptLanguage(counts);
  const language = mergeLanguage(scriptLanguage, vlmHasText ? effectiveVlm?.language : null);

  const caption = captionRisk(frames, effectiveVlm, policy);
  const chinese = chineseRisk(counts, policy);
  const promo = promoRisk(`${ocrText}\n${vlmText}`, effectiveVlm, policy);
  const risk = maxRisk(caption.risk, chinese, promo.risk);
  const reasons = [];
  // Keep only the signals that actually drive the final level. A medium promo
  // flag on a high-caption clip is still recorded in `signals.promo_risk`, but
  // it should not read as the reason the clip is high.
  if (caption.risk === risk) reasons.push("burned_in_captions");
  if (chinese === risk) reasons.push("chinese_residue");
  if (promo.risk === risk) reasons.push("promo_copy");

  const signals = {
    ocr_frames: usable.length,
    total_chars: counts.chars,
    han_chars: counts.han,
    latin_chars: counts.latin,
    other_chars: counts.other,
    caption_frame_share: round3(caption.share),
    caption_avg_chars: Math.round(caption.averageChars),
    caption_area_share: round3(caption.areaShare),
    caption_risk: caption.risk,
    chinese_risk: chinese,
    promo_risk: promo.risk,
    promo_terms: promo.terms,
    vlm_language: effectiveVlm ? (effectiveVlm.language ?? null) : null,
    vlm_burned_in_captions: effectiveVlm ? (effectiveVlm.burned_in_captions ?? null) : null,
    vlm_ad_copy: effectiveVlm ? (effectiveVlm.ad_copy ?? null) : null,
  };

  return {
    status: usable.length === frames.length && frames.length > 0 ? "ok" : "partial",
    on_screen_language: language,
    text_risk: risk,
    reasons,
    action: actionForRisk(risk, policy),
    signals,
    frames: frames.map(compactFrame),
    vlm: vlm ? compactVlm(vlm) : null,
  };
}

function round3(value) {
  return Math.round(value * 1000) / 1000;
}

function compactFrame(frame) {
  const ocr = frame.ocr ?? {};
  return {
    file: frame.display ?? frame.file ?? null,
    at: frame.at ?? null,
    ok: Boolean(ocr.ok),
    backend: ocr.backend ?? null,
    chars: (ocr.text ?? "").replace(/\s+/g, "").length,
    lines: Array.isArray(ocr.lines) ? ocr.lines.length : 0,
    confidence: typeof ocr.confidence === "number" ? round3(ocr.confidence) : null,
    area_share: typeof ocr.areaShare === "number" ? round3(ocr.areaShare) : null,
    sample: String(ocr.text ?? "")
      .replace(/\s+/g, " ")
      .slice(0, 160),
    error: ocr.error ?? null,
  };
}

function compactVlm(vlm) {
  return {
    ok: Boolean(vlm.ok),
    engine: vlm.engine ?? null,
    language: vlm.language ?? null,
    burned_in_captions: vlm.burned_in_captions ?? null,
    ad_copy: vlm.ad_copy ?? null,
    transcription: String(vlm.transcription ?? "").slice(0, 300),
    error: vlm.error ?? null,
  };
}

/** `flag` mode downgrades a configured reject to review — mark-only by default. */
export function actionForRisk(risk, policy = DEFAULT_TEXT_POLICY) {
  if (risk === "unknown") return "unknown";
  const configured = policy.actions[risk] ?? "review";
  if (policy.mode === "enforce") return configured;
  return configured === "reject" ? "review" : configured;
}

/**
 * Collect OCR (and optionally VLM) evidence for the sampled frames.
 *
 * `ocrFrame` / `vlmFrame` are injected so tests never need macOS Vision or a
 * 30B model. Failures stay inside the audit: one bad frame degrades the audit
 * to `partial`, it never aborts the harvest.
 */
export async function auditTextFrames({
  frames = [],
  policy = DEFAULT_TEXT_POLICY,
  ocrFrame = ocrImage,
  vlmFrame = null,
  now = () => new Date(),
} = {}) {
  const frameResults = [];
  for (const frame of frames) {
    let ocr;
    try {
      ocr = await ocrFrame(frame.file, { backend: policy.ocr.backend });
    } catch (error) {
      ocr = { ok: false, error: error.message, backend: policy.ocr.backend };
    }
    frameResults.push({ ...frame, ocr });
  }

  let vlm = null;
  if (policy.vlm.enabled && typeof vlmFrame === "function" && frames.length > 0) {
    const count = Math.max(0, Math.min(frames.length, Math.floor(policy.vlm.framesPerClip)));
    const middle = Math.floor((frames.length - 1) / 2);
    const targets = [];
    for (let index = 0; index < count; index += 1) {
      const target = frames[Math.min(frames.length - 1, middle + index)];
      if (target && !targets.some((item) => item.file === target.file)) targets.push(target);
    }
    for (const target of targets) {
      try {
        const result = await vlmFrame(target.file);
        if (result?.ok) {
          vlm = result;
          break;
        }
        vlm = result ?? null;
      } catch (error) {
        vlm = { ok: false, error: error.message };
      }
    }
  }

  const assessment = assessTextEvidence({ frames: frameResults, vlm, policy });
  return {
    ...assessment,
    audit: {
      status: assessment.status,
      policy_version: policy.version,
      mode: policy.mode,
      ocr_backend: frameResults.find((frame) => frame.ocr?.ok)?.ocr?.backend ?? null,
      vlm_engine: vlm?.engine ?? null,
      sampled_at: now().toISOString(),
      // Keep the tracked manifest compact: the signal summary plus one text
      // sample is enough to re-check a verdict; per-frame boxes stay in the
      // CLI report (gitignored output), not in pool.json.
      text_sample: frameResults
        .map((frame) => frame.ocr?.text ?? "")
        .concat(vlm?.transcription ?? "")
        .join(" ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 200),
      signals: assessment.signals,
      vlm: assessment.vlm
        ? {
            language: assessment.vlm.language,
            burned_in_captions: assessment.vlm.burned_in_captions,
            ad_copy: assessment.vlm.ad_copy,
          }
        : null,
    },
  };
}

/** Distribution used by the backfill CLI and tests. */
export function summarizeTextAudit(entries, { policy = DEFAULT_TEXT_POLICY } = {}) {
  const languages = {};
  const risks = {};
  const actions = {};
  let unknownLanguage = 0;
  let unknownRisk = 0;
  for (const entry of entries) {
    const language = entry.on_screen_language ?? "unknown";
    const risk = entry.text_risk ?? "unknown";
    languages[language] = (languages[language] ?? 0) + 1;
    risks[risk] = (risks[risk] ?? 0) + 1;
    if (language === "unknown") unknownLanguage += 1;
    if (risk === "unknown") unknownRisk += 1;
    const action = entry.text_policy_action ?? actionForRisk(risk, policy);
    actions[action] = (actions[action] ?? 0) + 1;
  }
  return { total: entries.length, languages, risks, actions, unknownLanguage, unknownRisk };
}

/**
 * Rewrite only the `on_screen_language` lines inside `# --- vertical pool:
 * <entity>/<video> ---` blocks of catalog.yml. Used by the backfill CLI so the
 * derived index does not stay `unknown` after the pool learned the answer.
 * `values` is a Map keyed by pool entry id (`<entity>:<video>`).
 */
export function rewriteCatalogLanguage(text, values) {
  let current = null;
  return String(text ?? "")
    .split("\n")
    .map((line) => {
      const header = line.match(/^# --- vertical pool: ([^ ]+) \(/);
      if (header) current = header[1].replace("/", ":");
      if (current && values.has(current) && /^  on_screen_language: /.test(line)) {
        return `  on_screen_language: ${values.get(current)}`;
      }
      return line;
    })
    .join("\n");
}
