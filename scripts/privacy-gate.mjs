#!/usr/bin/env node
/**
 * Privacy gate for inside-china-ai.
 *
 * Protects against committing private media / personal data:
 *   1. blocked paths (fixtures, voice samples, private avatars, .local files)
 *   2. known private blob hashes (sha256 + git blob sha1) regardless of filename
 *   3. media allowlist: every tracked image/audio/video/pdf/archive must be
 *      reviewed and registered with its sha256; edits also require re-review
 *   4. text PII patterns (phones, emails, IDs, local paths, labeled names,
 *      bank/WeChat/invoice identifiers, private keys) with a hash allowlist
 *      baseline for already-reviewed public documents
 *   5. optional history scan for blocked paths/blobs across all refs
 *
 * Usage:
 *   node scripts/privacy-gate.mjs --staged          # pre-commit
 *   node scripts/privacy-gate.mjs --all             # pre-push / CI
 *   node scripts/privacy-gate.mjs --all --history   # CI / release
 *   node scripts/privacy-gate.mjs --paths a.jpg b.md
 *   node scripts/privacy-gate.mjs --all --json
 *
 * Exit codes: 0 clean, 1 findings/blocked, 2 gate could not run (fail closed).
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { dirname, extname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CONFIG_REL = "scripts/short-video/config/privacy-gate.json";
const TEXT_SCAN_MAX_BYTES = 2 * 1024 * 1024;
const SKIP_TEXT_FILES = new Set([
  "package-lock.json",
  "pnpm-lock.yaml",
  "yarn.lock",
  "uv.lock",
  "poetry.lock",
]);

const TEXT_PATTERNS = [
  {
    id: "cn_mobile",
    label: "Chinese mobile number",
    regex: /(?<!\d)1[3-9]\d{9}(?!\d)/g,
    group: 0,
    mask: (v) => `${v.slice(0, 3)}****${v.slice(-2)}`,
  },
  {
    id: "cn_id",
    label: "Chinese ID number",
    regex: /(?<!\d)\d{17}[\dXx](?!\d)/g,
    group: 0,
    validate: (v) => validCnId(v),
    mask: (v) => `${v.slice(0, 4)}**********${v.slice(-2)}`,
  },
  {
    id: "email",
    label: "email address",
    regex: /(?<![\w.+-])[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[A-Za-z]{2,}/g,
    group: 0,
    normalize: (v) => v.toLowerCase(),
    mask: (v) => {
      const [local, domain = ""] = v.split("@");
      return `${local.slice(0, 1)}***@${domain}`;
    },
  },
  {
    id: "local_path",
    label: "local macOS user path",
    regex: /\/Users\/[A-Za-z0-9._-]+/g,
    group: 0,
    mask: () => "/Users/***",
  },
  {
    id: "name_label",
    label: "labeled personal name",
    regex:
      /(?:姓名|联系人|负责人|法定代表人|Full\s*Name|Contact\s*Person|Authorized\s*Signatory)\s*[:：=]\s*([^\n]{1,40})/gi,
    group: 1,
    mask: (v) => `${v.slice(0, 1)}${"*".repeat(Math.max(1, Math.min(v.length - 1, 8)))}`,
  },
  {
    id: "bank_account",
    label: "bank account number",
    regex:
      /(?:银行账号|银行帐号|账号|帐号|Account\s*(?:No\.?|Number)?)\s*[:：=]?\s*(\d[\d\s-]{7,30}\d)/gi,
    group: 1,
    mask: (v) => `${v.slice(0, 2)}****${v.slice(-2)}`,
  },
  {
    id: "invoice_number",
    label: "invoice number",
    regex:
      /(?:发票号|发票号码|Invoice\s*(?:No\.?|Number))\s*[:：#]?\s*([A-Za-z0-9][A-Za-z0-9-]{5,})/gi,
    group: 1,
    mask: (v) => `${v.slice(0, 2)}****${v.slice(-2)}`,
  },
  {
    id: "wechat_id",
    label: "WeChat ID",
    regex: /(?:微信号|WeChat\s*ID|wechat\s*id)\s*[:：=]?\s*([A-Za-z0-9][A-Za-z0-9_-]{4,30})/g,
    group: 1,
    mask: (v) => `${v.slice(0, 2)}****`,
  },
  {
    id: "private_key",
    label: "private key block",
    regex: /-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----/g,
    group: 0,
    mask: () => "-----BEGIN PRIVATE KEY-----",
  },
];

export function sha256Hex(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

export function gitBlobSha1(buf) {
  return createHash("sha1").update(`blob ${buf.length}\0`).update(buf).digest("hex");
}

function validCnId(id) {
  if (!/^\d{17}[\dXx]$/.test(id)) return false;
  const weights = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
  const checks = "10X98765432";
  let sum = 0;
  for (let i = 0; i < 17; i += 1) sum += Number(id[i]) * weights[i];
  return checks[sum % 11] === id[17].toUpperCase();
}

export function loadGateConfig(repoRoot = detectRepoRoot()) {
  const configPath = join(repoRoot, CONFIG_REL);
  if (!existsSync(configPath)) {
    throw new Error(`privacy gate config missing: ${configPath}`);
  }
  const config = JSON.parse(readFileSync(configPath, "utf8"));
  const allowlistPath = join(repoRoot, config.mediaAllowlist);
  const textAllowlistPath = join(repoRoot, config.textAllowlist);
  const mediaAllowlist = existsSync(allowlistPath)
    ? JSON.parse(readFileSync(allowlistPath, "utf8"))
    : { version: 1, files: {} };
  const textAllowlist = existsSync(textAllowlistPath)
    ? JSON.parse(readFileSync(textAllowlistPath, "utf8"))
    : { version: 1, entries: [] };
  return {
    ...config,
    repoRoot,
    blockedPathRegexes: (config.blockedPathPatterns || []).map((p) => new RegExp(p)),
    blockedSha256Set: new Set(config.blockedSha256 || []),
    blockedGitBlobSha1Set: new Set(config.blockedGitBlobSha1 || []),
    mediaExtSet: new Set((config.mediaExtensions || []).map((e) => e.toLowerCase())),
    mediaFiles: mediaAllowlist.files || {},
    textAllowlistSet: new Set(textAllowlist.entries || []),
  };
}

function detectRepoRoot() {
  try {
    const out = execFileSync("git", ["rev-parse", "--show-toplevel"], {
      cwd: process.cwd(),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
    if (out) return out;
  } catch {
    // fall through
  }
  return DEFAULT_REPO_ROOT;
}

function git(repoRoot, args, { encoding = "utf8" } = {}) {
  return execFileSync("git", args, {
    cwd: repoRoot,
    encoding,
    maxBuffer: 64 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function normalizeRelPath(repoRoot, p) {
  if (isAbsolute(p)) return relative(repoRoot, p).split("\\").join("/");
  return p.split("\\").join("/").replace(/^\.\//, "");
}

function isProbablyText(buf) {
  if (buf.length === 0) return true;
  const sample = buf.subarray(0, Math.min(buf.length, 8192));
  return !sample.includes(0);
}

function lineNumberAt(text, index) {
  let line = 1;
  for (let i = 0; i < index; i += 1) {
    if (text.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

export function scanText(filePath, text, allowSet) {
  const findings = [];
  if (!text || text.length === 0) return findings;
  for (const pattern of TEXT_PATTERNS) {
    pattern.regex.lastIndex = 0;
    let match;
    while ((match = pattern.regex.exec(text)) !== null) {
      if (match[0].length === 0) {
        pattern.regex.lastIndex += 1;
        continue;
      }
      const raw = (match[pattern.group] ?? match[0]).trim();
      if (!raw) continue;
      if (pattern.validate && !pattern.validate(raw)) continue;
      const normalized = (pattern.normalize ? pattern.normalize(raw) : raw).replace(/\s+/g, " ");
      const key = `${pattern.id}:${sha256Hex(Buffer.from(normalized, "utf8"))}`;
      if (allowSet.has(key)) continue;
      findings.push({
        code: `pii-${pattern.id}`,
        path: filePath,
        line: lineNumberAt(text, match.index),
        detail: `${pattern.label} "${pattern.mask(raw)}" [allowlist key: ${key}]`,
      });
    }
  }
  return findings;
}

export function validateEntry(entry, config) {
  const { path, buf } = entry;
  const findings = [];
  const normalizedPath = path.split("\\").join("/");
  const ext = extname(normalizedPath).toLowerCase();

  for (const regex of config.blockedPathRegexes) {
    if (regex.test(normalizedPath)) {
      findings.push({
        code: "blocked-path",
        path: normalizedPath,
        detail: `path matches blocked privacy pattern ${regex}`,
      });
      break;
    }
  }

  const sha256 = sha256Hex(buf);
  const blobSha1 = gitBlobSha1(buf);
  if (config.blockedSha256Set.has(sha256) || config.blockedGitBlobSha1Set.has(blobSha1)) {
    findings.push({
      code: "blocked-hash",
      path: normalizedPath,
      detail: `content hash ${sha256.slice(0, 12)}… matches a known private asset`,
    });
  }

  if (config.mediaExtSet.has(ext)) {
    const allowed = config.mediaFiles[normalizedPath];
    if (!allowed) {
      findings.push({
        code: "unreviewed-media",
        path: normalizedPath,
        detail: `media file is not in public-media-allowlist.json (sha256 ${sha256})`,
      });
    } else if (allowed !== sha256) {
      findings.push({
        code: "modified-media",
        path: normalizedPath,
        detail: `media content changed (allowlist=${String(allowed).slice(0, 12)}…, actual=${sha256.slice(0, 12)}…); review and update allowlist`,
      });
    }
  }

  if (isProbablyText(buf)) {
    const text = buf.toString("utf8");
    findings.push(...scanText(normalizedPath, text, config.textAllowlistSet));
  }
  return findings;
}

export function validateEntries(entries, config) {
  const findings = [];
  for (const entry of entries) {
    findings.push(...validateEntry(entry, config));
  }
  return findings;
}

export function collectStagedEntries(repoRoot) {
  const names = git(repoRoot, ["diff", "--cached", "--name-only", "-z", "--diff-filter=ACMR"])
    .split("\0")
    .filter(Boolean);
  return names.map((path) => {
    const buf = execFileSync("git", ["cat-file", "blob", `:${path}`], {
      cwd: repoRoot,
      maxBuffer: 128 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { path, buf };
  });
}

export function collectTrackedEntries(repoRoot) {
  const names = git(repoRoot, ["ls-files", "-z"]).split("\0").filter(Boolean);
  const entries = [];
  for (const path of names) {
    const abs = join(repoRoot, path);
    try {
      const st = statSync(abs);
      if (!st.isFile()) continue;
      entries.push({ path, buf: readFileSync(abs) });
    } catch {
      // Deleted in worktree but still tracked: skip here; history/CI checkout
      // will have the file present.
    }
  }
  return entries;
}

export function collectPathEntries(repoRoot, paths) {
  return paths.map((p) => {
    const abs = isAbsolute(p) ? p : resolve(process.cwd(), p);
    return { path: normalizeRelPath(repoRoot, abs), buf: readFileSync(abs) };
  });
}

export function scanHistory(repoRoot, config) {
  const findings = [];
  const seen = new Set();
  // Scan what can actually be fetched/pushed (HEAD, origin remote refs, tags),
  // not stale machine-local worktree branches that predate the 2026-12-18
  // history rewrite.
  const out = git(repoRoot, ["rev-list", "--objects", "HEAD", "--remotes=origin", "--tags"]);
  for (const line of out.split("\n")) {
    if (!line) continue;
    const sp = line.indexOf(" ");
    if (sp === -1) continue;
    const oid = line.slice(0, sp);
    const path = line.slice(sp + 1);
    if (!path) continue;
    for (const regex of config.blockedPathRegexes) {
      if (!regex.test(path)) continue;
      const key = `history-path:${path}`;
      if (seen.has(key)) break;
      seen.add(key);
      findings.push({
        code: "history-blocked-path",
        path,
        detail: `blocked privacy path still exists in git history (object ${oid.slice(0, 12)}…)`,
      });
      break;
    }
    if (config.blockedGitBlobSha1Set.has(oid)) {
      const key = `history-blob:${oid}`;
      if (!seen.has(key)) {
        seen.add(key);
        findings.push({
          code: "history-blocked-blob",
          path,
          detail: `known private blob ${oid.slice(0, 12)}… still reachable in git history`,
        });
      }
    }
  }
  return findings;
}

function formatFinding(f) {
  const loc = f.line ? `${f.path}:${f.line}` : f.path;
  return `  - [${f.code}] ${loc} — ${f.detail}`;
}

function parseArgs(argv) {
  const opts = { staged: false, all: false, history: false, json: false, paths: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--staged") opts.staged = true;
    else if (arg === "--all") opts.all = true;
    else if (arg === "--history") opts.history = true;
    else if (arg === "--json") opts.json = true;
    else if (arg === "--paths") {
      while (i + 1 < argv.length && !argv[i + 1].startsWith("--")) {
        i += 1;
        opts.paths.push(argv[i]);
      }
    } else if (arg === "--help" || arg === "-h") opts.help = true;
    else throw new Error(`unknown argument: ${arg}`);
  }
  return opts;
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`[privacy-gate] ${err.message}`);
    process.exit(2);
  }
  if (opts.help) {
    console.log(
      "Usage: node scripts/privacy-gate.mjs (--staged | --all | --paths <files...>) [--history] [--json]",
    );
    process.exit(0);
  }
  if (!opts.staged && !opts.all && opts.paths.length === 0 && !opts.history) {
    console.error("[privacy-gate] choose --staged, --all, --paths <files...>, or --history");
    process.exit(2);
  }

  const repoRoot = detectRepoRoot();
  let config;
  try {
    config = loadGateConfig(repoRoot);
  } catch (err) {
    console.error(`[privacy-gate] FAILED TO LOAD CONFIG (fail-closed): ${err.message}`);
    process.exit(2);
  }

  const findings = [];
  let scannedCount = 0;
  try {
    if (opts.staged) {
      const entries = collectStagedEntries(repoRoot);
      scannedCount += entries.length;
      findings.push(...validateEntries(entries, config));
    }
    if (opts.all) {
      const entries = collectTrackedEntries(repoRoot);
      scannedCount += entries.length;
      findings.push(...validateEntries(entries, config));
    }
    if (opts.paths.length > 0) {
      const entries = collectPathEntries(repoRoot, opts.paths);
      scannedCount += entries.length;
      findings.push(...validateEntries(entries, config));
    }
    if (opts.history) {
      findings.push(...scanHistory(repoRoot, config));
    }
  } catch (err) {
    console.error(`[privacy-gate] SCAN FAILED (fail-closed): ${err.message}`);
    process.exit(2);
  }

  if (opts.json) {
    console.log(JSON.stringify({ ok: findings.length === 0, scannedCount, findings }, null, 2));
  } else if (findings.length === 0) {
    console.log(
      `[privacy-gate] clean (${scannedCount} file(s) scanned${opts.history ? ", history clean" : ""})`,
    );
  } else {
    console.error(`[privacy-gate] BLOCKED — ${findings.length} finding(s):`);
    for (const f of findings.slice(0, 100)) console.error(formatFinding(f));
    if (findings.length > 100) {
      console.error(`  … and ${findings.length - 100} more`);
    }
    console.error(
      "[privacy-gate] Private media must never be committed. Reviewed public media goes into " +
        `${config.mediaAllowlist} with its sha256; reviewed text matches go into ` +
        `${config.textAllowlist} by allowlist key.`,
    );
  }
  process.exit(findings.length === 0 ? 0 : 1);
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
