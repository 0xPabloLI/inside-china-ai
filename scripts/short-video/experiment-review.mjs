#!/usr/bin/env node
/**
 * Blind pairwise review packet for layout experiments (#1398).
 *
 * The packet randomizes left/right per pair, strips variant labels, and writes
 * a separate key file the reviewer never opens. Reviewers rate four dimensions
 * on 1-7 anchors and choose a preference; the exported JSON feeds the report.
 *
 * Usage:
 *   node scripts/short-video/experiment-review.mjs --manifest <path> [--out <dir>] [--seed 20260101]
 *   node scripts/short-video/experiment-review.mjs --analyze <export.json> [--analyze <more.json>]
 *     [--key <key.json>] [--labels A=old,B=new] [--out <dir>]
 *
 * `--analyze` joins the reviewer export with the key, prints the per-dimension
 * differences, preference votes and (with two or more raters) ICC(2,1), and
 * writes `report.json` next to the key unless `--out` says otherwise.
 *
 * Manifest:
 *   {
 *     "experimentId": "info-layout-v1",
 *     "title": "Native chart vs chart-card",
 *     "dimensions": [{ "key": "clarity", "label": "Clarity" }],   // optional
 *     "pairs": [
 *       {
 *         "id": "kimi-ipo",
 *         "block": "kimi-ipo",
 *         "a": { "image": "/abs/a.png" },     // or { "video": "/abs/a.mp4" }
 *         "b": { "image": "/abs/b.png" }
 *       }
 *     ]
 *   }
 *
 * Relative media paths resolve against the manifest file, so a packet can be
 * rebuilt from a committed manifest. A pair's two sides must share one media
 * kind (image vs video); a video experiment is temporal, not a stills swap.
 */

import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, extname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  analyzeBlindReview,
  formatBlindReviewReport,
  REVIEW_DIMENSIONS,
} from "./lib/blind-review-analysis.mjs";
import { seededBit } from "./lib/experiment-stats.mjs";

const __filename = fileURLToPath(import.meta.url);
const DEFAULT_SEED = 20260101;
const IMAGE_EXT = new Set([".png", ".jpg", ".jpeg", ".webp"]);
const VIDEO_EXT = new Set([".mp4", ".webm", ".mov"]);
const DIMENSION_KEY = /^[a-z][a-z0-9_]{0,31}$/;

const HTML_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

function flip(seed, experimentId, pairId) {
  return seededBit(seed, experimentId, pairId) === 1;
}

/** Exactly one of `image` / `video`, resolved against the manifest directory. */
function sideMedia(media, id, side, baseDir) {
  const image = typeof media?.image === "string" ? media.image.trim() : "";
  const video = typeof media?.video === "string" ? media.video.trim() : "";
  if (!image && !video) {
    throw new Error(`pair ${id}: missing ${side}.image (${media?.image})`);
  }
  if (image && video) {
    throw new Error(`pair ${id}: ${side} must name exactly one of image / video`);
  }
  const kind = image ? "image" : "video";
  const raw = image || video;
  const file = isAbsolute(raw) ? raw : resolve(baseDir, raw);
  const ext = extname(file).toLowerCase();
  if (!(kind === "image" ? IMAGE_EXT : VIDEO_EXT).has(ext)) {
    throw new Error(`unsupported ${kind} type: ${file}`);
  }
  if (!existsSync(file)) throw new Error(`pair ${id}: missing ${side}.${kind} (${file})`);
  return { kind, file, ext };
}

/**
 * Layout packets use the four chart dimensions; a video experiment needs its
 * own four (completeness / pace / credibility / memorability), so the manifest
 * may declare them. `key.json` stores the resolved list and the analysis reads
 * it from there — the page and the report cannot drift apart.
 */
function normalizeDimensions(input) {
  if (input === undefined) return REVIEW_DIMENSIONS;
  if (!Array.isArray(input) || input.length === 0) {
    throw new Error("manifest.dimensions must be a non-empty array when present");
  }
  if (input.length > 8) throw new Error("manifest.dimensions supports at most 8 dimensions");
  const seen = new Set();
  return input.map((entry, index) => {
    const key = String(entry?.key ?? "").trim();
    if (!DIMENSION_KEY.test(key)) {
      throw new Error(`manifest.dimensions[${index}].key must be a lowercase slug`);
    }
    if (seen.has(key)) throw new Error(`manifest.dimensions repeats ${key}`);
    seen.add(key);
    return { key, label: String(entry?.label ?? "").trim() || key };
  });
}

/**
 * Build the packet. Returns the paths plus the unblinded key (kept in `outDir`
 * for the analyst, never linked from the review page).
 */
export function buildReviewPacket({
  manifest,
  manifestPath,
  outDir,
  seed = DEFAULT_SEED,
  now = new Date().toISOString(),
} = {}) {
  if (!manifest || !Array.isArray(manifest.pairs) || manifest.pairs.length === 0) {
    throw new Error("manifest.pairs must contain at least one pair");
  }
  const experimentId = String(manifest.experimentId || "").trim();
  if (!experimentId) throw new Error("manifest.experimentId is required");
  const baseDir = manifestPath ? dirname(resolve(manifestPath)) : process.cwd();
  const dimensions = normalizeDimensions(manifest.dimensions);
  const destination = resolve(
    outDir || join(process.cwd(), "output", "experiments", `${experimentId}-review`),
  );
  mkdirSync(join(destination, "assets"), { recursive: true });

  const key = [];
  const pairs = [];
  for (const pair of manifest.pairs) {
    const id = String(pair.id || "").trim();
    if (!id) throw new Error("each pair needs an id");
    // The id is used in asset file names and in a querySelector in the review
    // packet. Restrict it to a slug so it cannot escape `assets/` or break out
    // of the selector string.
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$/.test(id)) {
      throw new Error(
        `pair id ${JSON.stringify(id)} must be a slug (letters, digits, dot, underscore, hyphen)`,
      );
    }
    const leftMedia = sideMedia(pair.a, id, "a", baseDir);
    const rightMedia = sideMedia(pair.b, id, "b", baseDir);
    if (leftMedia.kind !== rightMedia.kind) {
      throw new Error(`pair ${id}: a and b must share one media kind (image vs video)`);
    }
    const shouldFlip = flip(seed, experimentId, id);
    const left = shouldFlip ? rightMedia : leftMedia;
    const right = shouldFlip ? leftMedia : rightMedia;
    const leftVariant = shouldFlip ? "B" : "A";
    const rightVariant = shouldFlip ? "A" : "B";
    const leftFile = `${id}-left${left.ext}`;
    const rightFile = `${id}-right${right.ext}`;
    copyFileSync(left.file, join(destination, "assets", leftFile));
    copyFileSync(right.file, join(destination, "assets", rightFile));
    pairs.push({
      id,
      block: pair.block || id,
      kind: leftMedia.kind,
      leftMedia: `assets/${leftFile}`,
      rightMedia: `assets/${rightFile}`,
    });
    key.push({
      pairId: id,
      block: pair.block || id,
      kind: leftMedia.kind,
      left: leftVariant,
      right: rightVariant,
      leftSource: basename(left.file),
      rightSource: basename(right.file),
    });
  }

  const title = escapeHtml(manifest.title || experimentId);
  const data = JSON.stringify(pairs).replaceAll("</", "<\\/");
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title} — blind review</title>
<style>
  :root { color-scheme: dark; --bg:#111317; --panel:#1b1e24; --line:#343944; --text:#f5f5f5; --muted:#a6adba; --brand:#4d8bff; --amber:#ffb020; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--text); font: 15px/1.5 ui-sans-serif, system-ui, sans-serif; }
  header { position: sticky; top: 0; z-index: 2; padding: 16px 24px; background: rgba(17,19,23,.94); border-bottom: 1px solid var(--line); display: flex; gap: 16px; align-items: center; justify-content: space-between; }
  h1 { font-size: 18px; margin: 0; font-weight: 600; }
  main { max-width: 1320px; margin: 0 auto; padding: 24px; display: grid; gap: 24px; }
  .pair { background: var(--panel); border: 1px solid var(--line); border-radius: 14px; padding: 20px; }
  .pair h2 { font-size: 15px; margin: 0 0 12px; color: var(--muted); font-weight: 500; }
  .stills { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  .still { margin: 0; }
  .still img, .still video { width: 100%; height: min(74vh, 720px); object-fit: contain; background: #000; border-radius: 8px; border: 1px solid var(--line); }
  .still video { display: block; }
  .still figcaption { margin-top: 8px; text-align: center; color: var(--muted); font-size: 13px; }
  .questions { margin-top: 16px; display: grid; gap: 12px; }
  .preference { display: flex; gap: 18px; flex-wrap: wrap; align-items: center; padding: 12px; background: rgba(77,139,255,.08); border: 1px solid rgba(77,139,255,.28); border-radius: 8px; }
  .preference strong { font-size: 14px; }
  .preference label { cursor: pointer; }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: left; padding: 8px 6px; border-bottom: 1px solid var(--line); }
  th { color: var(--muted); font-weight: 500; font-size: 13px; }
  td:first-child { width: 36%; }
  select { background: #0e1014; color: var(--text); border: 1px solid var(--line); border-radius: 6px; padding: 5px 8px; }
  footer { max-width: 1320px; margin: 0 auto; padding: 0 24px 48px; color: var(--muted); font-size: 13px; }
  button { background: var(--brand); color: white; border: 0; border-radius: 8px; padding: 10px 16px; font-weight: 600; cursor: pointer; }
  button.secondary { background: transparent; border: 1px solid var(--line); color: var(--text); }
  .done { color: var(--amber); font-weight: 600; }
  @media (max-width: 760px) { .stills { grid-template-columns: 1fr; } .still img, .still video { height: auto; max-height: 70vh; } }
</style>
</head>
<body>
<header>
  <h1>${title} — blind review</h1>
  <div><span id="progress">0 / ${pairs.length}</span> <button id="download" class="secondary" type="button">Download JSON</button></div>
</header>
<main id="pairs"></main>
<footer>
  Rate each side independently on 1–7. Left/right order is randomized per pair; the mapping is not shown.
  Clips play in place — watch each side fully before scoring it.
  Export the JSON when finished and send it to the analyst. Do not open <code>key.json</code>.
</footer>
<script>
const PAIRS = ${data};
const DIMENSIONS = ${JSON.stringify(dimensions.map(({ key, label }) => [key, label]))};
const root = document.getElementById("pairs");
const responses = {};

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === "class") node.className = value;
    else if (key === "html") node.innerHTML = value;
    else node.setAttribute(key, value);
  }
  for (const child of children) node.append(child);
  return node;
}

function select(name, pairId) {
  const s = el("select", { name, "data-pair": pairId });
  s.append(el("option", { value: "" }, ["—"]));
  for (let i = 1; i <= 7; i++) s.append(el("option", { value: String(i) }, [String(i)]));
  return s;
}

for (const pair of PAIRS) {
  const section = el("section", { class: "pair", "data-pair": pair.id });
  section.append(el("h2", {}, [pair.block + " · " + pair.id]));
  const stills = el("div", { class: "stills" });
  for (const [side, src] of [["left", pair.leftMedia], ["right", pair.rightMedia]]) {
    const fig = el("figure", { class: "still" });
    if (pair.kind === "video") {
      fig.append(el("video", { src, controls: "", playsinline: "", preload: "metadata" }));
    } else {
      fig.append(el("img", { src, alt: side + " still" }));
    }
    fig.append(el("figcaption", {}, [side === "left" ? "LEFT" : "RIGHT"]));
    stills.append(fig);
  }
  section.append(stills);

  const questions = el("div", { class: "questions" });
  const pref = el("div", { class: "preference" });
  pref.append(el("strong", {}, ["Which is better overall?"]));
  for (const value of ["left", "right", "tie"]) {
    const label = el("label");
    const input = el("input", { type: "radio", name: "pref-" + pair.id, value });
    label.append(input, " " + value);
    pref.append(label);
  }
  questions.append(pref);

  const table = el("table");
  const head = el("tr");
  head.append(el("th", {}, ["dimension"]), el("th", {}, ["LEFT 1–7"]), el("th", {}, ["RIGHT 1–7"]));
  table.append(head);
  for (const [key, label] of DIMENSIONS) {
    const row = el("tr");
    row.append(el("td", {}, [label]));
    const leftCell = el("td");
    const rightCell = el("td");
    leftCell.append(select(key + "-left", pair.id));
    rightCell.append(select(key + "-right", pair.id));
    row.append(leftCell, rightCell);
    table.append(row);
  }
  questions.append(table);
  section.append(questions);
  root.append(section);
}

function collect() {
  const out = { pairs: {} };
  let complete = 0;
  for (const pair of PAIRS) {
    const pref = document.querySelector('input[name="pref-' + pair.id + '"]:checked');
    const ratings = {};
    let filled = 0;
    for (const [key] of DIMENSIONS) {
      const left = document.querySelector('select[name="' + key + '-left"][data-pair="' + pair.id + '"]').value;
      const right = document.querySelector('select[name="' + key + '-right"][data-pair="' + pair.id + '"]').value;
      ratings[key] = { left: left ? Number(left) : null, right: right ? Number(right) : null };
      if (left && right) filled++;
    }
    if (pref && filled === DIMENSIONS.length) complete++;
    out.pairs[pair.id] = { block: pair.block, preference: pref ? pref.value : null, ratings };
  }
  out.complete = complete;
  out.total = PAIRS.length;
  document.getElementById("progress").textContent = complete + " / " + PAIRS.length;
  document.getElementById("progress").className = complete === PAIRS.length ? "done" : "";
  return out;
}

document.addEventListener("change", collect);
document.getElementById("download").addEventListener("click", () => {
  const payload = {
    experimentId: ${JSON.stringify(experimentId)},
    generatedAt: ${JSON.stringify(now)},
    seed: ${Number(seed)},
    ...collect()
  };
  const blob = new Blob([JSON.stringify(payload, null, 2) + "\\n"], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = ${JSON.stringify(`${experimentId}-review-${Date.now()}.json`)};
  a.click();
  URL.revokeObjectURL(a.href);
});
collect();
</script>
</body>
</html>
`;
  writeFileSync(join(destination, "index.html"), html, "utf8");
  writeFileSync(
    join(destination, "key.json"),
    `${JSON.stringify({ experimentId, seed, dimensions, pairs: key }, null, 2)}\n`,
    "utf8",
  );
  return {
    htmlPath: join(destination, "index.html"),
    keyPath: join(destination, "key.json"),
    outDir: destination,
    pairs,
  };
}

function parseArgs(argv) {
  const options = { analyze: [] };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--manifest") options.manifest = argv[++i];
    else if (arg === "--out") options.out = argv[++i];
    else if (arg === "--seed") options.seed = Number(argv[++i]);
    else if (arg === "--analyze") options.analyze.push(argv[++i]);
    else if (arg === "--key") options.key = argv[++i];
    else if (arg === "--labels") options.labels = argv[++i];
  }
  return options;
}

/**
 * `A=legacy,B=native` → `{A: "legacy", B: "native"}`. Variant names are
 * cosmetic; the mapping that matters comes from the key file.
 */
export function parseLabels(spec) {
  const labels = {};
  if (!spec) return labels;
  for (const chunk of String(spec).split(",")) {
    const [rawKey, ...rest] = chunk.split("=");
    const key = rawKey.trim().toUpperCase();
    const value = rest.join("=").trim();
    if (!key && !value) continue;
    if (key !== "A" && key !== "B")
      throw new Error(`--labels key ${JSON.stringify(rawKey)} must be A or B`);
    if (!value) throw new Error(`--labels ${key} needs a name`);
    labels[key] = value;
  }
  return labels;
}

function defaultKeyCandidates(experimentId, exportPath) {
  return [
    join(dirname(resolve(exportPath)), "key.json"),
    join(process.cwd(), "output", "experiments", `${experimentId}-blind-review`, "key.json"),
    join(process.cwd(), "output", "experiments", `${experimentId}-review`, "key.json"),
  ];
}

function runAnalysis(options) {
  const exportPaths = options.analyze.map((file) => resolve(file));
  const exports = exportPaths.map((file) => {
    const parsed = JSON.parse(readFileSync(file, "utf8"));
    return { source: basename(file), experimentId: parsed.experimentId, pairs: parsed.pairs };
  });
  const experimentId = String(exports[0].experimentId || "").trim();
  if (!experimentId) throw new Error(`${exports[0].source}: experimentId is required`);

  let keyPath = options.key ? resolve(options.key) : null;
  if (!keyPath) {
    keyPath =
      defaultKeyCandidates(experimentId, exportPaths[0]).find((file) => existsSync(file)) ?? null;
  }
  if (!keyPath) {
    throw new Error(
      `no key.json found for ${experimentId}; pass --key <path> (the packet writes it next to index.html)`,
    );
  }
  const key = JSON.parse(readFileSync(keyPath, "utf8"));
  const report = analyzeBlindReview({ exports, key, labels: parseLabels(options.labels) });

  const outDir = options.out ? resolve(options.out) : dirname(keyPath);
  mkdirSync(outDir, { recursive: true });
  const reportPath = join(outDir, "report.json");
  writeFileSync(
    reportPath,
    `${JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        keyPath,
        exportSources: exports.map((entry) => entry.source),
        ...report,
      },
      null,
      2,
    )}\n`,
    "utf8",
  );

  process.stdout.write(formatBlindReviewReport(report));
  console.log(`✅ Report: ${reportPath}`);
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.analyze.length > 0) {
    runAnalysis(options);
    return;
  }
  if (!options.manifest)
    throw new Error("--manifest is required (or pass --analyze <export.json>)");
  const manifestPath = resolve(options.manifest);
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const result = buildReviewPacket({
    manifest,
    manifestPath,
    outDir: options.out ? resolve(options.out) : undefined,
    seed: options.seed ?? DEFAULT_SEED,
  });
  console.log(`✅ Review packet: ${result.htmlPath}`);
  console.log(`   Key (do not share with reviewers): ${result.keyPath}`);
  console.log(`   ${result.pairs.length} pairs`);
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(`❌ ${error.message}`);
    process.exit(1);
  }
}
