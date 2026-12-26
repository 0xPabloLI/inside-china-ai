/**
 * Vertical-first preflight gate (2026-12-27 user ruling).
 *
 * The package factory already had a vertical-source registry and a native
 * vertical harvest pool, but the rule lived only in Stage 0 prose. A pack could
 * arrive with four 16:9 official clips and no vertical-gap record (latentverse-
 * versal, 2026-12-26) and still pass preflight. This gate makes the same rule
 * machine-checkable: a video-led pack must either put at least one vertical
 * video and three vertical stills into the package, or carry a complete
 * approved vertical-gap.json explaining what was searched and why no official
 * vertical source exists.
 *
 * Pre-render checks both scene media and the package `assets/` directory:
 * generated packs have media: null until the sourcing step runs, so assets/
 * records what Stage 0 actually fetched. Post-render passes
 * `scanAssets: false` and judges only media bound to resolved scenes, so a
 * vertical clip downloaded but ignored on screen cannot satisfy the gate.
 */

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { extname, join, resolve } from "node:path";

export const VERTICAL_PRIORITY_ENFORCED_FROM = "2026-12-27";

const REQUIRED_VERTICAL_VIDEOS = 1;
const REQUIRED_VERTICAL_IMAGES = 3;

const VIDEO_EXTENSIONS = new Set([".mp4", ".mov", ".m4v", ".webm"]);
const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

/** Video-led packs are the ones that need native vertical footage. */
export function verticalPriorityRequired(meta) {
  return (
    Number(meta?.videoFit) >= 4 ||
    meta?.format === "demo-led" ||
    meta?.videoFitFormat === "demo-led"
  );
}

/** Packs before the policy date WARN instead of blocking re-renders. */
export function verticalPriorityEnforced(meta) {
  const createdAt = typeof meta?.createdAt === "string" ? meta.createdAt.slice(0, 10) : "";
  return !createdAt || createdAt >= VERTICAL_PRIORITY_ENFORCED_FROM;
}

/**
 * Validate the content of `vertical-gap.json`. A blank file or a bare
 * `{ "reason": "..." }` is not an accepted gap: the record must state the
 * reason, who approved it, and at least one official URL that was searched.
 *
 * @returns {{accepted: boolean, problems: string[]}}
 */
export function validateVerticalGap(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { accepted: false, problems: ["not a JSON object"] };
  }
  const problems = [];
  if (raw.status !== undefined && raw.status !== "accepted-gap") {
    problems.push(`status=${String(raw.status)} (expected accepted-gap)`);
  }
  if (!String(raw.reason ?? "").trim()) problems.push("reason");
  const approver = String(raw.approvedBy ?? raw.acceptedBy ?? "").trim();
  if (!approver) problems.push("approvedBy");
  const searched = Array.isArray(raw.searched)
    ? raw.searched.filter((url) => typeof url === "string" && url.trim())
    : [];
  if (searched.length === 0) problems.push("searched");
  return { accepted: problems.length === 0, problems };
}

/** Read and validate `<contentDirAbs>/vertical-gap.json`. */
export function readVerticalGap(contentDirAbs) {
  const path = join(contentDirAbs, "vertical-gap.json");
  if (!existsSync(path)) {
    return { present: false, accepted: false, gap: null, problems: [] };
  }
  try {
    const gap = JSON.parse(readFileSync(path, "utf8"));
    const verdict = validateVerticalGap(gap);
    return { present: true, accepted: verdict.accepted, gap, problems: verdict.problems };
  } catch (error) {
    return { present: true, accepted: false, gap: null, problems: [`JSON: ${error.message}`] };
  }
}

function mediaTypeForFile(file) {
  const ext = extname(file).toLowerCase();
  if (VIDEO_EXTENSIONS.has(ext)) return "video";
  if (IMAGE_EXTENSIONS.has(ext)) return "image";
  return null;
}

function walkFiles(dir, out = []) {
  if (!existsSync(dir)) return out;
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(path, out);
    else if (entry.isFile()) out.push(path);
  }
  return out;
}

function collectCandidates({ scenes, contentDirAbs, scanAssets }) {
  const candidates = new Map();
  const add = (file, type, source) => {
    if (!file || !type) return;
    const key = `${type}:${resolve(file)}`;
    if (!candidates.has(key)) candidates.set(key, { file: resolve(file), type, source });
  };
  for (const scene of scenes ?? []) {
    const media = scene?.media;
    if (!media?.path || !media?.type) continue;
    if (media.type !== "video" && media.type !== "image") continue;
    add(resolve(contentDirAbs, media.path), media.type, "scene");
  }
  if (scanAssets) {
    const assetsDir = join(contentDirAbs, "assets");
    for (const file of walkFiles(assetsDir)) {
      add(file, mediaTypeForFile(file), "asset");
    }
  }
  return [...candidates.values()];
}

function probeShape(probe, file, type) {
  if (typeof probe !== "function") return null;
  try {
    const result = probe(file, type);
    if (!result || result.ok === false) return null;
    const width = Number(result.width);
    const height = Number(result.height);
    if (!(width > 0) || !(height > 0)) return null;
    return { width, height };
  } catch {
    return null;
  }
}

/**
 * Measure native-vertical coverage in a package.
 *
 * @param {object} input
 * @param {Array} input.scenes
 * @param {string} input.contentDirAbs
 * @param {(file: string, type: "video"|"image") => ({width:number,height:number}|null)} input.probe
 * @param {boolean} [input.scanAssets=true]
 */
export function measureVerticalCoverage({ scenes, contentDirAbs, probe, scanAssets = true }) {
  const candidates = collectCandidates({ scenes, contentDirAbs, scanAssets });
  let verticalVideos = 0;
  let verticalImages = 0;
  let totalVideos = 0;
  let totalImages = 0;
  const media = [];
  for (const item of candidates) {
    const shape = probeShape(probe, item.file, item.type);
    const vertical = Boolean(shape && shape.height > shape.width);
    if (item.type === "video") {
      totalVideos += 1;
      if (vertical) verticalVideos += 1;
    } else if (item.type === "image") {
      totalImages += 1;
      if (vertical) verticalImages += 1;
    }
    media.push({ ...item, width: shape?.width ?? null, height: shape?.height ?? null, vertical });
  }
  return {
    verticalVideos,
    verticalImages,
    totalVideos,
    totalImages,
    satisfied:
      verticalVideos >= REQUIRED_VERTICAL_VIDEOS && verticalImages >= REQUIRED_VERTICAL_IMAGES,
    media,
  };
}

/**
 * Preflight / post-render gate. Returns the same `{level, check, detail, fix}`
 * row shape used by verify-video's other checks.
 */
export function checkVerticalPriority({ meta, scenes, contentDirAbs, probe, scanAssets = true }) {
  if (!verticalPriorityRequired(meta)) {
    return {
      applies: false,
      required: false,
      satisfied: false,
      acceptedGap: null,
      verticalVideos: 0,
      verticalImages: 0,
      rows: [
        {
          level: "pass",
          check: "Vertical priority",
          detail: "非视频主导包（videoFit<4 且非 demo-led），不要求竖屏覆盖",
        },
      ],
    };
  }

  const coverage = measureVerticalCoverage({ scenes, contentDirAbs, probe, scanAssets });
  const gap = readVerticalGap(contentDirAbs);
  const base = {
    applies: true,
    required: true,
    satisfied: coverage.satisfied,
    acceptedGap: gap.accepted ? gap.gap : null,
    verticalVideos: coverage.verticalVideos,
    verticalImages: coverage.verticalImages,
    totalVideos: coverage.totalVideos,
    totalImages: coverage.totalImages,
  };
  const evidence = `${coverage.verticalVideos} 段竖屏视频 / ${coverage.verticalImages} 张竖屏静帧（共 ${coverage.totalVideos} 段视频、${coverage.totalImages} 张图）`;

  if (coverage.satisfied) {
    return {
      ...base,
      rows: [
        {
          level: "pass",
          check: "Vertical priority",
          detail: `竖屏优先已落实：${evidence}`,
        },
      ],
    };
  }

  if (gap.accepted) {
    const approver = String(gap.gap.approvedBy ?? gap.gap.acceptedBy ?? "").trim();
    return {
      ...base,
      rows: [
        {
          level: "pass",
          check: "Vertical priority",
          detail: `已记录 accepted vertical gap（批准人 ${approver}）：${gap.gap.reason}`,
        },
      ],
    };
  }

  const enforced = verticalPriorityEnforced(meta);
  const legacy = !enforced ? `（旧包 ${String(meta?.createdAt ?? "无 createdAt")}，仅告警）` : "";
  const gapDetail = gap.present
    ? `vertical-gap.json 不完整：缺少 ${gap.problems.join("、")}`
    : "没有 vertical-gap.json";
  const row = {
    level: enforced ? "fail" : "warn",
    check: "Vertical priority",
    detail: `${gapDetail}；当前只有 ${evidence}${legacy}`,
    fix:
      "先按 Stage 0 查官方竖屏源并跑 `vertical-harvest.mjs --coverage <slug>`：放入至少 1 段竖屏视频 + 3 张竖屏静帧；" +
      "确实没有官方竖屏时，写 `vertical-gap.json`（status: accepted-gap、reason、approvedBy、searched 至少一个官方 URL）。",
  };
  return { ...base, rows: [row] };
}
