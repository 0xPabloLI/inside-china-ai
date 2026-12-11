#!/usr/bin/env node
/**
 * worktree-audit.mjs — inventory the linked worktrees and reclaim the stale ones.
 *
 * Why: every writing session gets its own worktree (`npm run session:start`),
 * but `session:stop` only removes the one it is pointed at, and only when that
 * one is clean. Sessions that end without a stop (crashed shell, forgotten
 * terminal, parallel experiment) leave a full checkout plus node_modules behind
 * — 20 worktrees ≈ 3.1 GB on 2026-12-08 (#1822).
 *
 * Policy (defaults):
 *   - the newest --keep (5) linked worktrees are always kept; the main checkout
 *     and stale records do not consume a slot;
 *   - among the rest, a worktree is a prune candidate only when it is
 *     clean (no tracked or untracked changes), unlocked, not detached, not the
 *     main worktree, not the one running this command, has no open PR, and is
 *     either already delivered (its commits are on origin/main, or a merged PR
 *     whose head is exactly this tip) or idle for more than --max-age-days
 *     (14) — delivered work is reclaimed at once, undelivered work gets the
 *     grace period;
 *   - --prune removes candidates with `git worktree remove` (never `rm -rf`),
 *     then always runs `git worktree prune`, so records whose directory already
 *     vanished are cleaned too; the branch ref is preserved, so an unmerged
 *     branch stays discoverable after its checkout is gone.
 *
 * Usage:
 *   node scripts/worktree-audit.mjs [--repo <dir>] [--keep 5] [--max-age-days 14]
 *                                   [--prune] [--dry-run] [--summary]
 *
 * Exit: 0 = success, 1 = usage / not a git repo, 2 = a removal failed.
 */

import { execFileSync, spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_KEEP = 5;
const DEFAULT_MAX_AGE_DAYS = 14;
const DAY_MS = 86_400_000;
const USAGE =
  "usage: node scripts/worktree-audit.mjs [--repo <dir>] [--keep 5] [--max-age-days 14] [--prune] [--dry-run] [--summary]";

function parseArgs(argv) {
  const options = {
    repo: process.cwd(),
    keep: DEFAULT_KEEP,
    maxAgeDays: DEFAULT_MAX_AGE_DAYS,
    prune: false,
    dryRun: false,
    summary: false,
  };
  const int = (name, value) => {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 0) {
      console.error(`[worktree] ${name} must be a non-negative integer, got: ${value}`);
      process.exit(1);
    }
    return n;
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    switch (arg) {
      case "--repo":
        options.repo = argv[++i] ?? "";
        break;
      case "--keep":
        options.keep = int("--keep", argv[++i]);
        break;
      case "--max-age-days":
        options.maxAgeDays = int("--max-age-days", argv[++i]);
        break;
      case "--prune":
        options.prune = true;
        break;
      case "--dry-run":
        options.dryRun = true;
        break;
      case "--summary":
        options.summary = true;
        break;
      case "-h":
      case "--help":
        console.log(USAGE);
        process.exit(0);
        break;
      default:
        console.error(`[worktree] unknown argument: ${arg}\n${USAGE}`);
        process.exit(1);
    }
  }
  if (options.prune && options.dryRun) {
    console.error("[worktree] --prune and --dry-run are mutually exclusive");
    process.exit(1);
  }
  return options;
}

function git(repo, args) {
  const result = spawnSync("git", ["-C", repo, ...args], {
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
  });
  if (result.status !== 0) return null;
  return result.stdout.trim();
}

function realOrResolved(path) {
  try {
    return realpathSync(path);
  } catch {
    return resolve(path);
  }
}

/** Parse `git worktree list --porcelain` into one object per checkout. */
export function parseWorktreeList(porcelain) {
  return porcelain
    .split(/\n\n+/)
    .map((block) => {
      const entry = {
        path: "",
        head: null,
        branch: null,
        detached: false,
        locked: false,
        prunable: false,
      };
      for (const line of block.split("\n")) {
        if (line.startsWith("worktree ")) entry.path = line.slice("worktree ".length);
        else if (line.startsWith("HEAD ")) entry.head = line.slice("HEAD ".length);
        else if (line.startsWith("branch ")) {
          entry.branch = line.slice("branch ".length).replace(/^refs\/heads\//, "");
        } else if (line === "detached") entry.detached = true;
        else if (line.startsWith("locked")) entry.locked = true;
        else if (line.startsWith("prunable")) entry.prunable = true;
      }
      return entry;
    })
    .filter((entry) => entry.path);
}

function describeSize(sizeKb) {
  if (!Number.isFinite(sizeKb) || sizeKb <= 0) return "?";
  if (sizeKb >= 1024 * 1024) return `${(sizeKb / 1024 / 1024).toFixed(1)}G`;
  if (sizeKb >= 1024) return `${Math.round(sizeKb / 1024)}M`;
  return `${sizeKb}K`;
}

function inspect(repo, entry, now, originRef, pullRequests) {
  const lastCommitMs = entry.prunable ? null : git(entry.path, ["log", "-1", "--format=%ct"]);
  const commitMs = lastCommitMs ? Number(lastCommitMs) * 1000 : null;
  const ageDays = commitMs ? Math.floor((now - commitMs) / DAY_MS) : null;
  const status = entry.prunable
    ? null
    : git(entry.path, ["status", "--porcelain", "--untracked-files=normal"]);
  const dirty = status ? status.split("\n").filter(Boolean).length : 0;
  let sizeKb = null;
  if (!entry.prunable) {
    try {
      const du = execFileSync("du", ["-sk", entry.path], { encoding: "utf8" });
      sizeKb = Number(du.trim().split(/\s+/)[0]);
    } catch {
      sizeKb = null;
    }
  }
  let onMain = null;
  if (entry.head && originRef) {
    const probe = spawnSync("git", [
      "-C",
      repo,
      "merge-base",
      "--is-ancestor",
      entry.head,
      originRef,
    ]);
    if (probe.status === 0) onMain = true;
    else if (probe.status === 1) onMain = false;
  }
  // Tip-bound merged PR: squash merges leave no ancestry edge, so the branch
  // tip must equal the merged PR head to count as delivered (same criterion as
  // session:stop's ref_delivered). A stale PR whose head moved on never
  // authorises pruning a newer tip.
  const mergedPr = entry.branch ? pullRequests.mergedByBranch.get(entry.branch) : null;
  const delivered =
    onMain === true || (mergedPr?.headRefOid != null && mergedPr.headRefOid === entry.head);
  const openPr = entry.branch ? pullRequests.openBranches.has(entry.branch) : false;
  return { ...entry, commitMs, ageDays, dirty, sizeKb, onMain, mergedPr, delivered, openPr };
}

/** One bulk query each for merged and open PRs; gh being absent degrades to ancestry. */
function loadPullRequests(repo) {
  const query = (args) => {
    const result = spawnSync("gh", args, { cwd: repo, encoding: "utf8" });
    if (result.status !== 0) return null;
    try {
      return JSON.parse(result.stdout);
    } catch {
      return null;
    }
  };
  const merged = query([
    "pr",
    "list",
    "--state",
    "merged",
    "--limit",
    "500",
    "--json",
    "headRefName,headRefOid,number",
  ]);
  const open = query([
    "pr",
    "list",
    "--state",
    "open",
    "--limit",
    "100",
    "--json",
    "headRefName,number",
  ]);
  const mergedByBranch = new Map();
  for (const pr of merged ?? []) {
    if (pr.headRefName) mergedByBranch.set(pr.headRefName, pr);
  }
  return {
    mergedByBranch,
    openBranches: new Set((open ?? []).map((pr) => pr.headRefName).filter(Boolean)),
    ghAvailable: merged !== null && open !== null,
  };
}

/** Decide what happens to each worktree, newest first. Pure enough to unit test. */
export function planAction(entry, rank, options, mainPath, currentPath) {
  if (entry.path === mainPath) return "main";
  if (entry.path === currentPath) return "keep-current";
  if (entry.prunable) return "prunable";
  if (rank < options.keep) return "keep-newest";
  if (entry.detached) return "keep-detached";
  if (entry.locked) return "keep-locked";
  if (entry.dirty > 0) return "keep-dirty";
  if (entry.openPr) return "keep-open-pr";
  if (entry.delivered) return "candidate";
  if (entry.ageDays === null) return "keep-unknown";
  if (entry.ageDays <= options.maxAgeDays) return "keep-young";
  return "candidate";
}

const STATUS_LABEL = {
  main: "main",
  "keep-current": "keep current",
  "keep-newest": "keep newest",
  prunable: "stale record",
  "keep-detached": "keep detached",
  "keep-locked": "keep locked",
  "keep-dirty": "keep dirty",
  "keep-open-pr": "keep open PR",
  "keep-unknown": "keep unknown",
  "keep-young": "keep young",
  candidate: "PRUNE",
  pruned: "pruned",
  failed: "FAILED",
};

function main() {
  const options = parseArgs(process.argv.slice(2));
  const top = git(options.repo, ["rev-parse", "--show-toplevel"]);
  if (!top) {
    console.error(`[worktree] not a git repository: ${options.repo}`);
    process.exit(1);
  }

  const porcelain = git(top, ["worktree", "list", "--porcelain"]);
  if (!porcelain) {
    console.error("[worktree] git worktree list failed");
    process.exit(1);
  }
  const repoRoot = realOrResolved(top);
  const commonDir = git(repoRoot, ["rev-parse", "--git-common-dir"]);
  const mainPath = commonDir ? realOrResolved(dirname(resolve(repoRoot, commonDir))) : repoRoot;
  const currentPath = realOrResolved(repoRoot);
  const originRef = git(repoRoot, ["rev-parse", "--verify", "refs/remotes/origin/main"])
    ? "refs/remotes/origin/main"
    : null;
  const now = Date.now();
  const pullRequests = loadPullRequests(repoRoot);

  const entries = parseWorktreeList(porcelain)
    .map((entry) => inspect(repoRoot, entry, now, originRef, pullRequests))
    .sort((a, b) => (b.commitMs ?? 0) - (a.commitMs ?? 0) || a.path.localeCompare(b.path));

  let pruned = 0;
  let failed = 0;
  let stalePruned = 0;
  let pruneFailed = false;
  const counts = {};
  const candidates = [];
  // Rank only live linked worktrees: the main checkout and stale records must
  // not eat one of the --keep slots (#1842).
  let linkedRank = -1;
  entries.forEach((entry) => {
    const rankable = entry.path !== mainPath && !entry.prunable;
    if (rankable) linkedRank += 1;
    let action = planAction(entry, rankable ? linkedRank : -1, options, mainPath, currentPath);
    if (action === "candidate") {
      candidates.push(entry);
      if (options.prune) {
        const removal = spawnSync("git", ["-C", repoRoot, "worktree", "remove", entry.path], {
          encoding: "utf8",
        });
        if (removal.status === 0) {
          action = "pruned";
          pruned += 1;
        } else {
          action = "failed";
          failed += 1;
          entry.error = (removal.stderr || "").trim();
        }
      }
    }
    entry.action = action;
    counts[action] = (counts[action] ?? 0) + 1;
  });

  if (options.prune) {
    // Always run: even with zero candidates, records whose checkout directory
    // vanished are only cleared by `git worktree prune` (#1842).
    const pruneResult = spawnSync("git", ["-C", repoRoot, "worktree", "prune", "-v"], {
      encoding: "utf8",
    });
    if (pruneResult.status !== 0) {
      pruneFailed = true;
      const detail = (pruneResult.stderr || pruneResult.error?.message || "").trim();
      console.error(
        `[worktree] git worktree prune failed${detail ? `: ${detail.split("\n")[0]}` : ""}`,
      );
    }
    stalePruned = (pruneResult.stderr ?? "")
      .split("\n")
      .filter((line) => line.startsWith("Removing worktrees/")).length;
  }

  const totalKb = entries.reduce((sum, entry) => sum + (entry.sizeKb ?? 0), 0);
  const linked = entries.filter((entry) => entry.path !== mainPath).length;
  console.log(
    `[worktree] ${entries.length} worktrees (${linked} linked, ${describeSize(totalKb)}) — ${repoRoot}`,
  );
  console.log(
    `[worktree] policy: keep newest ${options.keep} linked · prune clean delivered work, or idle > ${options.maxAgeDays}d, with no open PR`,
  );
  if (!pullRequests.ghAvailable) {
    console.log("[worktree] gh unavailable — merged-PR and open-PR checks skipped (ancestry only)");
  }

  if (!options.summary) {
    const header = ["STATUS", "AGE", "DIRTY", "MERGED", "PR", "SIZE", "BRANCH", "PATH"];
    const rows = entries.map((entry) => {
      const age = entry.ageDays === null ? "-" : `${entry.ageDays}d`;
      const merged = entry.delivered ? "yes" : entry.onMain === null ? "-" : "no";
      return [
        STATUS_LABEL[entry.action] ?? entry.action,
        age,
        String(entry.dirty),
        merged,
        entry.openPr ? "open" : "-",
        describeSize(entry.sizeKb),
        entry.branch ?? "(detached)",
        entry.path,
      ];
    });
    const widths = header.map((cell, i) =>
      Math.max(cell.length, ...rows.map((row) => String(row[i]).length)),
    );
    const line = (cells) => cells.map((cell, i) => String(cell).padEnd(widths[i])).join("  ");
    console.log(`[worktree] ${line(header)}`);
    for (const row of rows) console.log(`[worktree] ${line(row)}`);
  }

  for (const entry of candidates) {
    if (entry.action === "failed") {
      console.log(
        `[worktree] could not remove ${entry.path}${entry.error ? ` — ${entry.error.split("\n")[0]}` : ""}`,
      );
    }
  }

  const summary = Object.entries(counts)
    .filter(([, n]) => n > 0)
    .map(([action, n]) => `${n} ${STATUS_LABEL[action] ?? action}`)
    .join(" · ");
  console.log(`[worktree] ${summary}`);
  if (options.prune) {
    console.log(
      `[worktree] pruned ${pruned}, failed ${failed}, stale records cleaned ${stalePruned}; branch refs kept (only the checkouts were removed)`,
    );
  } else {
    console.log(
      candidates.length > 0
        ? `[worktree] dry-run: ${candidates.length} candidate(s); re-run with --prune to remove them`
        : "[worktree] dry-run: nothing to prune",
    );
  }
  process.exit(failed > 0 || pruneFailed ? 2 : 0);
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
