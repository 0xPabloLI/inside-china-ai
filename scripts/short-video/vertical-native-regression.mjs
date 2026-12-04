#!/usr/bin/env node
/**
 * vertical-native-regression.mjs — rerun the 2A census through the current
 * native-vertical detector and print the confusion matrix (#1711 2C-2).
 *
 * Usage:
 *   node scripts/short-video/vertical-native-regression.mjs --limit 10
 *   node scripts/short-video/vertical-native-regression.mjs --json
 *   node scripts/short-video/vertical-native-regression.mjs --csv docs/research/asset-vertical-source-sample-2026-12.csv
 *
 * The cache under scripts/short-video/output/vertical-native-regression/cache/
 * stores the 4s 360p clip and the three 90×160 frame statistics per video. A
 * threshold sweep reuses those statistics; only a missing cache entry causes a
 * download. Clips are never committed (output/ is gitignored).
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { analyzeFrameRgb } from "./lib/vertical-native.mjs";
import {
  evaluateVariants,
  formatGroupTable,
  formatVariantTable,
  metricsBy,
  parseLabelledRows,
  summarizeFalseNegatives,
  summarizeFlatShare,
} from "./lib/vertical-native-regression.mjs";
import {
  YTDLP_BROWSER_UA,
  resolveYtdlpOutputPath,
  ytdlpPacingArgs,
  ytdlpProxyEnv,
} from "./lib/ytdlp-guard.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const DEFAULT_CSV = join(
  HERE,
  "..",
  "..",
  "docs",
  "research",
  "asset-vertical-source-census-2026-12.csv",
);

function resolveBinary(envKey, name, candidates) {
  if (process.env[envKey]) return process.env[envKey];
  return candidates.find((candidate) => existsSync(candidate)) ?? name;
}

function parseArgs(args) {
  const flag = (name) => {
    const index = args.indexOf(`--${name}`);
    return index >= 0 && index + 1 < args.length && !args[index + 1].startsWith("--")
      ? args[index + 1]
      : null;
  };
  const number = (name, fallback) => {
    const raw = flag(name);
    if (raw == null) return fallback;
    const value = Number(raw);
    return Number.isFinite(value) && value > 0 ? value : fallback;
  };
  return {
    csv: flag("csv") ? resolve(flag("csv")) : DEFAULT_CSV,
    cache: flag("cache"),
    report: flag("report"),
    concurrency: Math.max(1, Math.min(6, number("concurrency", 3))),
    offset: Math.max(0, number("offset", 0)),
    limit: number("limit", Infinity),
    retryFailed: args.includes("--retry-failed"),
    noDownload: args.includes("--no-download"),
    noIndex: args.includes("--no-index"),
    json: args.includes("--json"),
  };
}

function errorLine(text) {
  const lines = String(text ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  return [...lines].reverse().find((line) => line.startsWith("ERROR:")) ?? lines.at(-1) ?? "";
}

function run(command, args, options = {}) {
  return spawnSync(command, args, {
    encoding: options.encoding === undefined ? "utf8" : options.encoding,
    timeout: options.timeout ?? 240000,
    maxBuffer: options.maxBuffer ?? 64 * 1024 * 1024,
    stdio: options.stdio ?? ["ignore", "pipe", "pipe"],
  });
}

function probeSize(ffprobe, file) {
  const result = run(ffprobe, [
    "-v",
    "error",
    "-select_streams",
    "v:0",
    "-show_entries",
    "stream=width,height,duration:stream_tags=rotate:stream_side_data=rotation:format=duration",
    "-of",
    "json",
    file,
  ]);
  if (result.status !== 0)
    return { ok: false, error: errorLine(result.stderr) || "ffprobe failed" };
  try {
    const parsed = JSON.parse(result.stdout);
    const stream = parsed?.streams?.[0] ?? {};
    let width = Number(stream.width) || 0;
    let height = Number(stream.height) || 0;
    const rotation = Number(
      stream.side_data_list?.find((item) => Number.isFinite(Number(item.rotation)))?.rotation ??
        stream.tags?.rotate ??
        0,
    );
    if (Math.abs(rotation) % 180 === 90) [width, height] = [height, width];
    const duration = Number(parsed?.format?.duration ?? stream.duration ?? 0);
    return {
      ok: width > 0 && height > 0,
      width,
      height,
      duration: Number.isFinite(duration) ? duration : 0,
    };
  } catch (error) {
    return { ok: false, error: `ffprobe JSON: ${error.message}` };
  }
}

function sampleFrame(ffmpeg, { clip, at, dest, raw }) {
  const args = [
    "-v",
    "error",
    "-ss",
    String(Math.max(0, at)),
    "-i",
    clip,
    "-frames:v",
    "1",
    "-vf",
    raw ? "scale=90:160" : "scale=720:-2",
    "-pix_fmt",
    raw ? "rgb24" : "yuvj420p",
    ...(raw ? ["-f", "rawvideo"] : ["-q:v", "3"]),
    ...(raw ? ["-"] : ["-y", dest]),
  ];
  const result = run(ffmpeg, args, { encoding: raw ? null : "utf8", timeout: 60000 });
  if (result.status !== 0) return { ok: false, error: errorLine(result.stderr) };
  if (raw && result.stdout.length !== 90 * 160 * 3) {
    return { ok: false, error: `raw frame length ${result.stdout.length}` };
  }
  return { ok: true, stdout: result.stdout };
}

function downloadClip({ ytdlp, ffmpegDir, proxy, url, dest }) {
  const args = [
    "--no-playlist",
    "--no-warnings",
    "--user-agent",
    YTDLP_BROWSER_UA,
    ...ytdlpPacingArgs(),
    "-f",
    "18/best[height<=480][ext=mp4]/best[height<=480]",
    "--download-sections",
    "*0-4",
    "--force-keyframes-at-cuts",
    "--ffmpeg-location",
    ffmpegDir,
    "--retries",
    "3",
    "--fragment-retries",
    "3",
  ];
  if (proxy) args.push("--proxy", proxy);
  args.push("-o", dest, url);
  return run(ytdlp, args, { timeout: 120000 });
}

/**
 * `--download-sections` hands the fetch to ffmpeg, and ffmpeg's CDN request
 * intermittently 403s on a proxy whose egress IP rotates. DASH fragments go
 * through yt-dlp's own HTTP layer instead; fetch the whole low-res video and
 * trim locally. Only used when the 4s slice fails.
 */
function downloadFullClip({ ytdlp, ffmpegDir, proxy, url, dest }) {
  const args = [
    "--no-playlist",
    "--no-warnings",
    "--user-agent",
    YTDLP_BROWSER_UA,
    ...ytdlpPacingArgs(),
    "-f",
    "bv*[height<=480][ext=mp4]+ba[ext=m4a]/b[height<=480]",
    "--merge-output-format",
    "mp4",
    "--ffmpeg-location",
    ffmpegDir,
    "--retries",
    "3",
    "--fragment-retries",
    "3",
  ];
  if (proxy) args.push("--proxy", proxy);
  args.push("-o", dest, url);
  return run(ytdlp, args, { timeout: 180000 });
}

function trimClip(ffmpeg, source, dest) {
  return run(
    ffmpeg,
    [
      "-v",
      "error",
      "-ss",
      "0",
      "-t",
      "4",
      "-i",
      source,
      "-c",
      "copy",
      "-avoid_negative_ts",
      "make_zero",
      "-y",
      dest,
    ],
    { timeout: 60000 },
  );
}

function loadStats(path) {
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
}

function collectOne(row, context) {
  const dir = join(context.cache, row.videoId);
  mkdirSync(dir, { recursive: true });
  const statsPath = join(dir, "stats.json");
  const cached = loadStats(statsPath);
  if (cached?.ok) return { ...cached, cached: true };
  if (cached && !cached.ok && !context.retryFailed) return { ...cached, cached: true };

  const clip = join(dir, "clip.mp4");
  if (!context.noDownload) {
    let download = downloadClip({
      ytdlp: context.ytdlp,
      ffmpegDir: dirname(context.ffmpeg),
      proxy: context.proxy,
      url: row.url,
      dest: clip,
    });
    if (download.status !== 0 || !existsSync(clip)) {
      const full = join(dir, "full.mp4");
      const fullDownload = downloadFullClip({
        ytdlp: context.ytdlp,
        ffmpegDir: dirname(context.ffmpeg),
        proxy: context.proxy,
        url: row.url,
        dest: full,
      });
      const produced = existsSync(full) ? full : resolveYtdlpOutputPath(full);
      if (fullDownload.status === 0 && produced) {
        const trim = trimClip(context.ffmpeg, produced, clip);
        if (trim.status === 0 && existsSync(clip)) download = { status: 0, stderr: "" };
      }
    }
    const produced = existsSync(clip) ? clip : resolveYtdlpOutputPath(clip);
    if (download.status !== 0 || !produced) {
      const record = {
        version: 1,
        videoId: row.videoId,
        company: row.company,
        surface: row.surface,
        ok: false,
        error: errorLine(download.stderr) || "download failed",
        attempted_at: new Date().toISOString(),
      };
      writeFileSync(statsPath, `${JSON.stringify(record, null, 2)}\n`, "utf8");
      return record;
    }
  }
  const clipFile = existsSync(clip) ? clip : resolveYtdlpOutputPath(clip);
  if (!clipFile) {
    return {
      version: 1,
      videoId: row.videoId,
      company: row.company,
      surface: row.surface,
      ok: false,
      error: "clip missing (--no-download)",
    };
  }

  const probe = probeSize(context.ffprobe, clipFile);
  if (!probe.ok) {
    const record = { version: 1, videoId: row.videoId, ok: false, error: probe.error };
    writeFileSync(statsPath, `${JSON.stringify(record, null, 2)}\n`, "utf8");
    return record;
  }
  const points = [0.1, 0.5, 0.9].map((fraction) =>
    Math.min(Math.max(0, probe.duration * fraction), Math.max(0, probe.duration - 0.1)),
  );
  const frames = [];
  for (let index = 0; index < points.length; index += 1) {
    const at = points[index];
    const raw = sampleFrame(context.ffmpeg, {
      clip: clipFile,
      at,
      dest: join(dir, `frame-0${index + 1}.jpg`),
      raw: true,
    });
    if (!raw.ok) {
      const record = {
        version: 1,
        videoId: row.videoId,
        ok: false,
        error: `frame ${index + 1}: ${raw.error}`,
      };
      writeFileSync(statsPath, `${JSON.stringify(record, null, 2)}\n`, "utf8");
      return record;
    }
    frames.push({ at: Number(at.toFixed(3)), stats: analyzeFrameRgb(raw.stdout, 90, 160) });
    sampleFrame(context.ffmpeg, {
      clip: clipFile,
      at,
      dest: join(dir, `frame-0${index + 1}.jpg`),
      raw: false,
    });
  }
  const record = {
    version: 1,
    videoId: row.videoId,
    company: row.company,
    surface: row.surface,
    title: row.title,
    url: row.url,
    ok: true,
    width: probe.width,
    height: probe.height,
    duration: probe.duration,
    frames: frames.map((frame) => frame.stats),
    sampled_at: points.map((point) => Number(point.toFixed(3))),
    collected_at: new Date().toISOString(),
  };
  writeFileSync(statsPath, `${JSON.stringify(record, null, 2)}\n`, "utf8");
  return record;
}

async function mapWithConcurrency(items, concurrency, worker) {
  const results = new Array(items.length);
  let next = 0;
  async function runWorker() {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await worker(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, runWorker));
  return results;
}

function toRows(records, labelled, missing) {
  return records
    .map((record, index) => {
      if (!record?.ok) {
        missing.push({
          videoId: labelled[index].videoId,
          company: labelled[index].company,
          error: record?.error ?? "not collected",
        });
        return null;
      }
      return {
        ...labelled[index],
        width: record.width,
        height: record.height,
        frames: record.frames,
      };
    })
    .filter(Boolean);
}

function csvEscape(value) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function decisionsCsv(baselineDecisions, legacyDecisions = []) {
  const legacyById = new Map(
    legacyDecisions.map(({ record, decision }) => [record.videoId, decision]),
  );
  const header = [
    "video_id",
    "company",
    "url",
    "title",
    "surface",
    "label_native",
    "legacy_native",
    "legacy_band",
    "legacy_max_border_share",
    "baseline_native",
    "baseline_band",
    "baseline_needs_review",
    "baseline_auto",
    "baseline_max_border_share",
    "baseline_aggregate_share",
    "baseline_max_frame_share",
    "baseline_embedded_frames",
    "baseline_reason",
    "frame_border_shares",
  ];
  const lines = [header.join(",")];
  for (const { record, decision } of baselineDecisions) {
    const legacy = legacyById.get(record.videoId);
    lines.push(
      [
        record.videoId,
        record.company,
        record.url,
        record.title,
        record.surface,
        record.label ? "yes" : "no",
        legacy?.native ? "yes" : "no",
        legacy?.band ?? "",
        legacy?.evidence?.maxBorderShare ?? "",
        decision.native ? "yes" : "no",
        decision.band ?? "",
        decision.needsReview ? "yes" : "no",
        decision.native && !decision.needsReview ? "yes" : "no",
        decision.evidence?.maxBorderShare ?? "",
        decision.evidence?.aggregateBorderShare ?? "",
        decision.evidence?.maxFrameShare ?? "",
        decision.evidence?.embeddedFrames ?? "",
        decision.reason ?? "",
        (record.frames ?? []).map((frame) => frame.borderShare.toFixed(3)).join("|"),
      ]
        .map(csvEscape)
        .join(","),
    );
  }
  return `${lines.join("\n")}\n`;
}

async function main(argv) {
  const options = parseArgs(argv);
  const csvPath = options.csv;
  const cache = options.cache
    ? resolve(options.cache)
    : join(HERE, "output", "vertical-native-regression", "cache");
  const outDir = join(HERE, "output", "vertical-native-regression");
  mkdirSync(cache, { recursive: true });
  mkdirSync(outDir, { recursive: true });

  const labelled = parseLabelledRows(readFileSync(csvPath, "utf8")).slice(
    options.offset,
    options.offset + options.limit,
  );
  const context = {
    cache,
    retryFailed: options.retryFailed,
    noDownload: options.noDownload,
    ytdlp: resolveBinary("YTDLP_PATH", "yt-dlp", [
      "/opt/homebrew/bin/yt-dlp",
      "/usr/local/bin/yt-dlp",
    ]),
    ffmpeg: resolveBinary("FFMPEG_PATH", "ffmpeg", [
      "/opt/homebrew/bin/ffmpeg",
      "/usr/local/bin/ffmpeg",
    ]),
    ffprobe: resolveBinary("FFPROBE_PATH", "ffprobe", [
      "/opt/homebrew/bin/ffprobe",
      "/usr/local/bin/ffprobe",
    ]),
    proxy: ytdlpProxyEnv().http_proxy ?? null,
  };

  process.stderr.write(
    `[regression] ${labelled.length} labelled rows · cache ${cache} · yt-dlp ${context.ytdlp}\n`,
  );
  let done = 0;
  const records = await mapWithConcurrency(labelled, options.concurrency, async (row) => {
    const record = collectOne(row, context);
    done += 1;
    if (done % 10 === 0 || done === labelled.length) {
      process.stderr.write(`[regression] ${done}/${labelled.length}\n`);
    }
    return record;
  });

  const missing = [];
  const rows = toRows(records, labelled, missing);
  const variants = evaluateVariants(rows);
  const legacy = variants.find((variant) => variant.id === "legacy");
  const baseline = variants.find((variant) => variant.id === "baseline");
  const falseNegatives = summarizeFalseNegatives(baseline.decisions);
  const flatShare = summarizeFlatShare(baseline.decisions);
  const legacyFalseNegatives = summarizeFalseNegatives(legacy.decisions);
  const legacyFlatShare = summarizeFlatShare(legacy.decisions);
  const report = {
    csv: csvPath,
    cohort: csvPath.split(/[\\/]/).pop(),
    offset: options.offset,
    generated_at: new Date().toISOString(),
    labelled: labelled.length,
    collected: rows.length,
    missing,
    variants: variants.map(({ decisions, ...variant }) => ({
      ...variant,
      by_company: metricsBy(decisions, (record) => record.company),
      by_surface: metricsBy(decisions, (record) => record.surface),
    })),
    baseline_false_negatives: falseNegatives,
    baseline_flat_share: flatShare,
    legacy_false_negatives: legacyFalseNegatives,
    legacy_flat_share: legacyFlatShare,
    tools: {
      yt_dlp: run(context.ytdlp, ["--version"]).stdout?.trim() ?? null,
      ffmpeg: run(context.ffmpeg, ["-version"]).stdout?.split("\n")[0] ?? null,
    },
  };

  const stamp = report.generated_at.replace(/[:.]/g, "-");
  const reportPath = options.report
    ? resolve(options.report)
    : join(outDir, `report-${stamp}.json`);
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  if (!options.noIndex) {
    writeFileSync(join(outDir, "latest.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
    writeFileSync(
      join(outDir, "decisions.csv"),
      decisionsCsv(baseline.decisions, legacy.decisions),
      "utf8",
    );
  }

  if (options.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    return 0;
  }
  process.stdout.write(`\n${formatVariantTable(variants)}\n\n`);
  process.stdout.write(
    `${formatGroupTable(metricsBy(baseline.decisions, (record) => record.company))}\n\n`,
  );
  process.stdout.write(
    `2C-2 FN ${falseNegatives.length}: flat-scene ${flatShare.flat} · hard-matte ${flatShare.hardMatte} · embedded ${flatShare.embedded} · container ${flatShare.container} · mixed ${flatShare.mixed} (flat share ${(flatShare.flatShare * 100).toFixed(1)}%)\n`,
  );
  process.stdout.write(
    `legacy FN ${legacyFalseNegatives.length}: flat-scene ${legacyFlatShare.flat} · hard-matte ${legacyFlatShare.hardMatte} · embedded ${legacyFlatShare.embedded} · container ${legacyFlatShare.container} · mixed ${legacyFlatShare.mixed} (flat share ${(legacyFlatShare.flatShare * 100).toFixed(1)}%)\n`,
  );
  if (missing.length) {
    process.stdout.write(
      `missing ${missing.length}: ${missing.map((row) => row.videoId).join(", ")}\n`,
    );
  }
  process.stdout.write(`report ${reportPath}\n`);
  return 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}
