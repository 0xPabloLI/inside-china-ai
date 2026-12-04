/**
 * vertical-native-regression.mjs — measure the native-vertical detector on the
 * labelled 2A census (#1711 2C-2).
 *
 * The census CSV is the ground truth: 222 Shorts sampled from ten official
 * channels, 202 judged (`native_vertical` yes/no) and 20 excluded as unknown.
 * This module owns the reusable parts: CSV → labelled rows, cache record →
 * decision, confusion matrix, threshold sweep and the flat-background
 * classification used to explain recall misses. The CLI next to it owns the
 * slow part (download + frame sampling) and keeps every clip cached so a
 * threshold can be re-evaluated without another network run.
 */
import { parseCSV } from "./analytics-utils.mjs";
import { decideNativeVertical, NATIVE_THRESHOLDS } from "./vertical-native.mjs";

/** Hard-edge vs soft-edge boundary: a letterbox jumps, a sky does not. */
export const BOUNDARY_HARD_DELTA = 24;

/**
 * Read a census/sample CSV into rows the detector can consume. `native_vertical`
 * is the human label; `unknown` rows are excluded instead of guessed.
 */
export function parseLabelledRows(csvText) {
  const { rows } = parseCSV(csvText);
  return rows
    .map((row) => {
      const label =
        row.native_vertical === "yes" ? true : row.native_vertical === "no" ? false : null;
      return {
        videoId: String(row.video_id ?? "").trim(),
        company: String(row.company ?? "").trim(),
        url: String(row.url ?? "").trim(),
        surface: String(row.surface ?? "unknown").trim() || "unknown",
        title: String(row.title ?? ""),
        label,
        csvWidth: Number(row.width) || null,
        csvHeight: Number(row.height) || null,
      };
    })
    .filter((row) => row.videoId && row.label !== null);
}

function ratio(numerator, denominator) {
  return denominator > 0 ? numerator / denominator : null;
}

function metrics({ tp, fp, fn, tn }) {
  return {
    tp,
    fp,
    fn,
    tn,
    precision: ratio(tp, tp + fp),
    recall: ratio(tp, tp + fn),
    fpRate: ratio(fp, fp + tn),
  };
}

/**
 * Two views of the same decisions:
 *   - detector: native=true counts as positive, review band included (what the
 *     pool would receive, with `needs_review` set);
 *   - auto: only native && !needsReview counts as positive (what is usable
 *     without a human contact sheet). Review-band rows are reported separately
 *     as `deferred`, never silently folded into TP or FP.
 */
export function confusionFor(records, { thresholds = {} } = {}) {
  let tp = 0;
  let fp = 0;
  let fn = 0;
  let tn = 0;
  let autoTp = 0;
  let autoFp = 0;
  let autoFn = 0;
  let autoTn = 0;
  let deferredPositive = 0;
  let deferredNegative = 0;
  const decisions = [];

  for (const record of records) {
    const decision = decideNativeVertical({
      width: record.width,
      height: record.height,
      frames: record.frames,
      thresholds,
    });
    const positive = decision.native === true;
    const autoPositive = positive && !decision.needsReview;
    if (positive && record.label) tp += 1;
    else if (positive && !record.label) fp += 1;
    else if (!positive && record.label) fn += 1;
    else tn += 1;

    if (autoPositive && record.label) autoTp += 1;
    else if (autoPositive && !record.label) autoFp += 1;
    else if (!autoPositive && record.label) autoFn += 1;
    else autoTn += 1;

    if (record.label && positive && decision.needsReview) deferredPositive += 1;
    if (!record.label && positive && decision.needsReview) deferredNegative += 1;
    decisions.push({ record, decision });
  }

  return {
    detector: metrics({ tp, fp, fn, tn }),
    auto: metrics({ tp: autoTp, fp: autoFp, fn: autoFn, tn: autoTn }),
    deferred: { positive: deferredPositive, negative: deferredNegative },
    decisions,
  };
}

/** The pre-2C-2 detector, kept explicit so every report has a real before. */
export const LEGACY_THRESHOLDS = Object.freeze({
  frameAggregation: "max",
  maxBorderShare: 0.16,
  cleanBorderShare: 0.08,
  embeddedAction: "reject",
  flatSceneException: false,
  softBoundaryMax: 12,
  mixedFrameAction: "off",
});

/** Threshold variants worth measuring before touching the defaults. */
export const VARIANT_DEFS = Object.freeze([
  { id: "legacy", label: "2C 现状 max 16% / clean 8%", thresholds: LEGACY_THRESHOLDS },
  { id: "baseline", label: "2C-2 包（新默认）", thresholds: {} },
  {
    id: "threshold-only",
    label: "只提 matte 阈值 30%（clean 8%）",
    thresholds: {
      frameAggregation: "max",
      maxBorderShare: 0.3,
      cleanBorderShare: 0.08,
      flatSceneException: false,
      embeddedAction: "reject",
      mixedFrameAction: "off",
      softBoundaryMax: 12,
    },
  },
  {
    id: "band-only",
    label: "只加 16–30% 复核带（max 帧）",
    thresholds: {
      frameAggregation: "max",
      maxBorderShare: 0.3,
      cleanBorderShare: 0.16,
      flatSceneException: false,
      embeddedAction: "reject",
      mixedFrameAction: "off",
      softBoundaryMax: 12,
    },
  },
  {
    id: "median-only",
    label: "只换三帧中位数（阈值 16%）",
    thresholds: {
      frameAggregation: "majority",
      maxBorderShare: 0.16,
      cleanBorderShare: 0.08,
      flatSceneException: false,
      embeddedAction: "reject",
      mixedFrameAction: "off",
      softBoundaryMax: 12,
    },
  },
  {
    id: "median-band",
    label: "中位数 + 16–30% 复核带",
    thresholds: {
      frameAggregation: "majority",
      maxBorderShare: 0.3,
      cleanBorderShare: 0.16,
      flatSceneException: false,
      embeddedAction: "reject",
      mixedFrameAction: "off",
      softBoundaryMax: 12,
    },
  },
  {
    id: "package-no-soft",
    label: "2C-2 包去掉软场景例外",
    thresholds: { flatSceneException: false },
  },
  {
    id: "package-no-guard",
    label: "2C-2 包去掉 mixed-frame 守卫",
    thresholds: { mixedFrameAction: "off" },
  },
  {
    id: "package-clean20",
    label: "2C-2 包 clean 20%",
    thresholds: { cleanBorderShare: 0.2 },
  },
  {
    id: "package-auto-20",
    label: "2C-2 包 auto 20% + 无 mixed 守卫",
    thresholds: { cleanBorderShare: 0.2, mixedFrameAction: "off" },
  },
]);

function countAccepted(decisions) {
  let clean = 0;
  let review = 0;
  let rejected = 0;
  for (const { decision } of decisions) {
    if (!decision.native) rejected += 1;
    else if (decision.needsReview) review += 1;
    else clean += 1;
  }
  return { clean, review, rejected };
}

export function evaluateVariants(records, variants = VARIANT_DEFS) {
  return variants.map((variant) => {
    const result = confusionFor(records, { thresholds: variant.thresholds });
    return {
      id: variant.id,
      label: variant.label,
      thresholds: variant.thresholds,
      detector: result.detector,
      auto: result.auto,
      deferred: result.deferred,
      accepted: countAccepted(result.decisions),
      decisions: result.decisions,
    };
  });
}

/**
 * Flat bands split into hard-edged mattes (letterbox/pillarbox) and soft-edged
 * scene backgrounds (sky, white wall, black studio, dark stage). This is a
 * first-pass classifier; the CLI writes a contact sheet and the report records
 * the human adjudication for every FN.
 */
export function classifyFlatFrame(frame) {
  const dominantDeltas =
    frame.borderShare >= frame.sideShare
      ? [frame.topBoundaryDelta ?? 0, frame.bottomBoundaryDelta ?? 0]
      : [frame.leftBoundaryDelta ?? 0, frame.rightBoundaryDelta ?? 0];
  const maxDelta = Math.max(0, ...dominantDeltas);
  return { maxDelta, kind: maxDelta >= BOUNDARY_HARD_DELTA ? "hard-edge" : "soft-edge" };
}

export function classifyFlatBackground(frames) {
  const samples = (frames ?? []).map(classifyFlatFrame);
  const hard = samples.filter((sample) => sample.kind === "hard-edge").length;
  const soft = samples.filter((sample) => sample.kind === "soft-edge").length;
  return {
    kind: hard > soft ? "hard-matte" : soft > hard ? "flat-scene" : "mixed",
    hard,
    soft,
    maxBoundaryDelta: samples.length
      ? Number(Math.max(...samples.map((sample) => sample.maxDelta)).toFixed(2))
      : 0,
  };
}

function fnKind(record, decision) {
  if (!record.frames?.length) return "no-frames";
  if (!(record.height > record.width)) return "container";
  if (/^low-detail/.test(decision.reason ?? "")) return "embedded-block";
  const flat = classifyFlatBackground(record.frames);
  return flat.kind;
}

/**
 * Per-FN evidence: border shares, boundary jump and a flat-scene/hard-matte
 * label. A recall miss that is a soft-edged flat background is the class the
 * Huawei brand films exposed; an embedded 16:9 block is a true negative.
 */
export function summarizeFalseNegatives(decisions) {
  return decisions
    .filter(({ record, decision }) => record.label && !decision.native)
    .map(({ record, decision }) => {
      const frames = record.frames ?? [];
      const flat = classifyFlatBackground(frames);
      return {
        videoId: record.videoId,
        company: record.company,
        surface: record.surface,
        title: record.title,
        reason: decision.reason,
        kind: fnKind(record, decision),
        maxBorderShare: decision.evidence?.maxBorderShare ?? null,
        maxSideShare: decision.evidence?.maxSideShare ?? null,
        embeddedFrames: decision.evidence?.embeddedFrames ?? 0,
        maxBoundaryDelta: flat.maxBoundaryDelta,
        frameBorderShares: frames.map((frame) => Number(frame.borderShare.toFixed(3))),
      };
    });
}

export function summarizeFlatShare(decisions) {
  const falseNegatives = summarizeFalseNegatives(decisions);
  const count = (kind) => falseNegatives.filter((row) => row.kind === kind).length;
  return {
    falseNegatives: falseNegatives.length,
    flat: count("flat-scene"),
    hardMatte: count("hard-matte"),
    embedded: count("embedded-block"),
    container: count("container"),
    mixed: count("mixed") + count("no-frames"),
    flatShare: ratio(count("flat-scene"), falseNegatives.length),
  };
}

export function formatVariantTable(variants) {
  const lines = [
    "variant                  detector P/R   auto P/R      TP  FP  FN  TN   review/clean/reject",
  ];
  const pct = (value) => (value == null ? "n/a" : value.toFixed(3));
  for (const variant of variants) {
    const d = variant.detector;
    const a = variant.auto;
    lines.push(
      [
        variant.id.padEnd(24),
        `${pct(d.precision)}/${pct(d.recall)}`.padEnd(14),
        `${pct(a.precision)}/${pct(a.recall)}`.padEnd(14),
        String(d.tp).padStart(3),
        String(d.fp).padStart(3),
        String(d.fn).padStart(3),
        String(d.tn).padStart(3),
        `  ${variant.accepted.review}/${variant.accepted.clean}/${variant.accepted.rejected}`,
      ].join(" "),
    );
  }
  return lines.join("\n");
}

/**
 * Slice the same decisions by a record field (company, surface) without
 * re-running the detector, so every group uses exactly the same cache.
 */
export function metricsBy(decisions, keyFn) {
  const buckets = new Map();
  for (const { record, decision } of decisions) {
    const key = keyFn(record) ?? "unknown";
    const bucket = buckets.get(key) ?? { tp: 0, fp: 0, fn: 0, tn: 0 };
    const positive = decision.native === true;
    if (positive && record.label) bucket.tp += 1;
    else if (positive && !record.label) bucket.fp += 1;
    else if (!positive && record.label) bucket.fn += 1;
    else bucket.tn += 1;
    buckets.set(key, bucket);
  }
  return [...buckets.entries()]
    .map(([key, counts]) => ({ key, ...metrics(counts) }))
    .sort((a, b) => a.key.localeCompare(b.key));
}

export function formatGroupTable(groups) {
  const lines = ["group                     P/R          TP  FP  FN  TN"];
  const pct = (value) => (value == null ? "n/a" : value.toFixed(3));
  for (const group of groups) {
    lines.push(
      [
        group.key.padEnd(24),
        `${pct(group.precision)}/${pct(group.recall)}`.padEnd(12),
        String(group.tp).padStart(3),
        String(group.fp).padStart(3),
        String(group.fn).padStart(3),
        String(group.tn).padStart(3),
      ].join(" "),
    );
  }
  return lines.join("\n");
}

export { NATIVE_THRESHOLDS };
