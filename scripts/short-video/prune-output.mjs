#!/usr/bin/env node
/**
 * Prune old generated media under scripts/short-video/output.
 *
 * Default: dry-run, 7-day retention. `--apply` deletes.
 * Keeps publish/ artifacts, final `*-short.mp4` / `*-final.mp4`, and covers.
 * Skips competitor-benchmarks (source corpus) unless `--include-competitor`.
 *
 * Usage:
 *   node scripts/short-video/prune-output.mjs
 *   node scripts/short-video/prune-output.mjs --days 7 --apply
 *   node scripts/short-video/prune-output.mjs --root /path/to/output --apply
 */
import { readdir, stat, unlink, mkdir, writeFile } from "node:fs/promises";
import { join, relative, extname, basename, dirname, sep } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const MEDIA_EXT = new Set([".mp4", ".webm", ".mov", ".mkv", ".m4a", ".wav"]);
const KEEP_FINAL = /(-short|-final|_final)\.mp4$/i;
const KEEP_DEMO = /-full-with-audio\.mp4$/i;
const KEEP_COVER = /^cover\.(jpe?g|png|webp)$/i;
const SKIP_DIRS = new Set(["publish", "node_modules", ".git", "_prune-manifests"]);

function usage() {
  console.log(`Usage: node scripts/short-video/prune-output.mjs [options]

  --days <n>             Retention in days (default: 7)
  --root <dir>           Output root (default: scripts/short-video/output)
  --apply                Actually delete; without this only prints
  --include-competitor   Also prune competitor-benchmarks media
  --quiet                Only print summary
  -h, --help             Show this help`);
}

function parseArgs(argv) {
  const out = {
    days: 7,
    root: join(__dirname, "output"),
    apply: false,
    includeCompetitor: false,
    quiet: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--apply") out.apply = true;
    else if (arg === "--include-competitor") out.includeCompetitor = true;
    else if (arg === "--quiet") out.quiet = true;
    else if (arg === "-h" || arg === "--help") {
      usage();
      process.exit(0);
    } else if (arg === "--days") out.days = Number(argv[++i]);
    else if (arg === "--root") out.root = argv[++i];
    else throw new Error(`Unknown argument: ${arg}`);
  }
  if (!Number.isFinite(out.days) || out.days < 0)
    throw new Error("--days must be a non-negative number");
  return out;
}

async function walk(dir, out = [], opts = {}) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch (err) {
    if (err.code === "ENOENT") return out;
    throw err;
  }
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      if (!opts.includeCompetitor && entry.name === "competitor-benchmarks") continue;
      await walk(full, out, opts);
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}

function shouldPrune(rel, name, mtimeMs, cutoff) {
  if (mtimeMs >= cutoff) return false;
  const normalized = rel.split(sep).join("/");
  if (normalized.includes("/publish/")) return false;
  if (name === ".DS_Store") return false;
  if (KEEP_FINAL.test(name) || KEEP_DEMO.test(name) || KEEP_COVER.test(name)) return false;

  const ext = extname(name).toLowerCase();
  if (normalized.startsWith(".remotion-bundles/")) return true; // build cache
  if (name.toLowerCase().endsWith(".orig.mp4")) return true;
  return MEDIA_EXT.has(ext);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const root = opts.root;
  const cutoff = Date.now() - opts.days * 24 * 60 * 60 * 1000;
  const files = await walk(root, [], { includeCompetitor: opts.includeCompetitor });
  const targets = [];
  for (const fp of files) {
    let st;
    try {
      st = await stat(fp);
    } catch {
      continue;
    }
    const rel = relative(root, fp);
    if (shouldPrune(rel, basename(fp), st.mtimeMs, cutoff)) {
      targets.push({ path: fp, rel, bytes: st.size, mtime: st.mtime.toISOString() });
    }
  }
  targets.sort((a, b) => b.bytes - a.bytes);

  const totalBytes = targets.reduce((sum, t) => sum + t.bytes, 0);
  const byTop = new Map();
  for (const t of targets) {
    const top = t.rel.split(sep)[0];
    const cur = byTop.get(top) ?? { files: 0, bytes: 0 };
    cur.files += 1;
    cur.bytes += t.bytes;
    byTop.set(top, cur);
  }

  console.log(`root: ${root}`);
  console.log(`retention: ${opts.days} days`);
  console.log(`mode: ${opts.apply ? "APPLY (delete)" : "DRY-RUN"}`);
  console.log(`targets: ${targets.length} files, ${(totalBytes / 1024 / 1024).toFixed(1)} MB`);
  for (const [top, v] of [...byTop.entries()].sort((a, b) => b[1].bytes - a[1].bytes)) {
    console.log(
      `  ${(v.bytes / 1024 / 1024).toFixed(1).padStart(8)} MB  ${String(v.files).padStart(5)}  ${top}`,
    );
  }
  if (!opts.quiet) {
    console.log("\nLargest targets:");
    for (const t of targets.slice(0, 15)) {
      console.log(`  ${(t.bytes / 1024 / 1024).toFixed(1).padStart(8)} MB  ${t.rel}`);
    }
  }

  if (!opts.apply) {
    console.log("\nDry-run only. Re-run with --apply to delete.");
    return;
  }

  const manifestDir = join(root, "_prune-manifests");
  await mkdir(manifestDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const manifest = join(manifestDir, `prune-${stamp}.json`);
  await writeFile(
    manifest,
    JSON.stringify(
      { root, days: opts.days, cutoff: new Date(cutoff).toISOString(), targets },
      null,
      2,
    ),
  );

  let deleted = 0,
    deletedBytes = 0,
    failed = 0;
  for (const t of targets) {
    try {
      await unlink(t.path);
      deleted += 1;
      deletedBytes += t.bytes;
    } catch (err) {
      failed += 1;
      console.error(`FAILED ${t.rel}: ${err.message}`);
    }
  }
  console.log(
    `\nDeleted ${deleted} files, ${(deletedBytes / 1024 / 1024).toFixed(1)} MB; failed ${failed}.`,
  );
  console.log(`Manifest: ${manifest}`);
}

main().catch((err) => {
  console.error(err.stack || err.message);
  process.exit(1);
});
