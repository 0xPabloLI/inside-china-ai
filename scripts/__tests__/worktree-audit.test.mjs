import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { execFileSync, spawnSync } from "child_process";
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, existsSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

// worktree-audit (#1822): keep the newest N, reclaim clean worktrees whose work
// is delivered (on origin/main or a merged PR whose head is the branch tip), and
// give undelivered work a grace period. Dirty, locked, open-PR and detached
// checkouts are never candidates; --prune removes the directory but keeps the
// branch ref.

const SCRIPT = join(import.meta.dirname, "..", "worktree-audit.mjs");
const DAY = 86_400_000;

function git(cwd, ...args) {
  return execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
}

function commitAt(worktree, iso, message) {
  const env = {
    ...process.env,
    GIT_AUTHOR_DATE: iso,
    GIT_COMMITTER_DATE: iso,
  };
  execFileSync("git", ["commit", "--allow-empty", "-q", "-m", message], {
    cwd: worktree,
    env,
    encoding: "utf8",
  });
}

function isoDaysAgo(days) {
  return new Date(Date.now() - days * DAY).toISOString();
}

function runAudit(repo, args = [], extraEnv = {}) {
  const result = execFileSync("node", [SCRIPT, "--repo", repo, ...args], {
    encoding: "utf8",
    env: { ...process.env, ...extraEnv },
  });
  return result;
}

function runAuditRaw(repo, args = [], extraEnv = {}) {
  return spawnSync("node", [SCRIPT, "--repo", repo, ...args], {
    encoding: "utf8",
    env: { ...process.env, ...extraEnv },
  });
}

describe("worktree-audit (#1822)", () => {
  let root;
  let repo;
  let wtRoot;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "worktree-audit-"));
    repo = join(root, "repo");
    wtRoot = join(root, "wt");
    mkdirSync(repo);
    mkdirSync(wtRoot);
    git(repo, "init", "-q", "--initial-branch=main");
    git(repo, "config", "user.email", "test@example.com");
    git(repo, "config", "user.name", "test");
    writeFileSync(join(repo, "README.md"), "init\n");
    git(repo, "add", "README.md");
    git(repo, "commit", "-q", "-m", "init");
    // A local stand-in for origin/main: the audit only reads this ref.
    git(repo, "update-ref", "refs/remotes/origin/main", "HEAD");
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  function addWorktree(name, daysAgo) {
    const path = join(wtRoot, name);
    git(repo, "worktree", "add", "-q", "-b", name, path, "HEAD");
    if (daysAgo !== null) commitAt(path, isoDaysAgo(daysAgo), `work on ${name}`);
    return path;
  }

  it("dry-run lists delivered worktrees beyond the retention window and removes nothing", () => {
    const paths = [];
    for (let i = 0; i < 4; i += 1) paths.push(addWorktree(`w${i}`, 3 + i));

    const out = runAudit(repo, ["--keep", "1", "--max-age-days", "14", "--summary"]);

    // Newest is w3 (3 days ago); the other three are delivered only if their PR
    // merged — none here — so age decides: all younger than 14 days are kept.
    expect(out).toContain("keep newest");
    expect(out).toContain("keep young");
    expect(out).toContain("dry-run: nothing to prune");
    for (const path of paths) expect(existsSync(path)).toBe(true);
  });

  it("--prune removes an old clean worktree but keeps its branch ref", () => {
    const old = addWorktree("old", 30);
    addWorktree("fresh", 1);
    const tip = git(old, "rev-parse", "HEAD");

    const out = runAudit(repo, ["--keep", "1", "--max-age-days", "14", "--prune"]);

    expect(out).toContain("pruned 1");
    expect(existsSync(old)).toBe(false);
    expect(git(repo, "rev-parse", "--verify", "refs/heads/old")).toBe(tip);
    expect(git(repo, "worktree", "list")).not.toContain(old);
  });

  it("counts only linked worktrees against --keep, not the main checkout", () => {
    const older = addWorktree("older", 30);
    const newest = addWorktree("newest", 1);
    const tip = git(newest, "rev-parse", "HEAD");
    const fakeGh = installFakeGh(root, {
      merged: [{ headRefName: "newest", headRefOid: tip, number: 11 }],
      open: [],
    });

    const out = runAudit(repo, ["--keep", "1", "--max-age-days", "14", "--prune"], {
      PATH: `${fakeGh}:${process.env.PATH}`,
    });

    // With one slot, the newest linked worktree is protected even though its
    // PR is already merged; the older one is reclaimed.
    expect(out).toContain("keep newest");
    expect(out).toContain("pruned 1");
    expect(existsSync(newest)).toBe(true);
    expect(existsSync(older)).toBe(false);
  });

  it("cleans stale worktree records even when no checkout is removed", () => {
    const stale = addWorktree("stale", 5);
    rmSync(stale, { recursive: true, force: true });

    const out = runAudit(repo, ["--keep", "9", "--max-age-days", "14", "--prune"]);

    expect(out).toContain("stale record");
    expect(out).toContain("pruned 0");
    expect(out).toContain("stale records cleaned 1");
    expect(git(repo, "worktree", "list")).not.toContain(stale);
  });

  it("reports a failed git worktree prune and exits 2", () => {
    const stale = addWorktree("stale-fail", 5);
    rmSync(stale, { recursive: true, force: true });
    const bin = installFailingPruneGit(root);

    const result = runAuditRaw(repo, ["--keep", "9", "--prune"], {
      PATH: `${bin}:${process.env.PATH}`,
    });

    expect(result.status).toBe(2);
    expect(result.stderr).toContain("git worktree prune failed");
  });

  it("keeps a dirty worktree even when it is old and beyond the window", () => {
    const dirty = addWorktree("dirty", 30);
    addWorktree("fresh", 1);
    writeFileSync(join(dirty, "untracked.txt"), "work in progress\n");

    const out = runAudit(repo, ["--keep", "1", "--max-age-days", "14", "--prune"]);

    expect(out).toContain("keep dirty");
    expect(existsSync(dirty)).toBe(true);
    expect(out).toContain("pruned 0");
  });

  it("keeps a worktree whose branch has an open PR, however old", () => {
    const open = addWorktree("open-pr", 30);
    addWorktree("fresh", 1);
    const fakeGh = installFakeGh(root, {
      merged: [],
      open: [{ headRefName: "open-pr", number: 9 }],
    });

    const out = runAudit(repo, ["--keep", "1", "--max-age-days", "14", "--prune"], {
      PATH: `${fakeGh}:${process.env.PATH}`,
    });

    expect(out).toContain("keep open PR");
    expect(existsSync(open)).toBe(true);
  });

  it("reclaims a young worktree whose merged PR head is exactly the branch tip", () => {
    const delivered = addWorktree("delivered", 1);
    addWorktree("fresh", 0);
    const tip = git(delivered, "rev-parse", "HEAD");
    const fakeGh = installFakeGh(root, {
      merged: [{ headRefName: "delivered", headRefOid: tip, number: 7 }],
      open: [],
    });

    const out = runAudit(repo, ["--keep", "1", "--max-age-days", "14", "--prune"], {
      PATH: `${fakeGh}:${process.env.PATH}`,
    });

    expect(out).toContain("pruned 1");
    expect(existsSync(delivered)).toBe(false);
    expect(git(repo, "rev-parse", "--verify", "refs/heads/delivered")).toBe(tip);
  });

  it("does not treat a merged PR as delivery when its head moved past this tip", () => {
    const stale = addWorktree("stale", 1);
    addWorktree("fresh", 0);
    const fakeGh = installFakeGh(root, {
      merged: [{ headRefName: "stale", headRefOid: "0".repeat(40), number: 8 }],
      open: [],
    });

    const out = runAudit(repo, ["--keep", "1", "--max-age-days", "14", "--prune"], {
      PATH: `${fakeGh}:${process.env.PATH}`,
    });

    expect(out).toContain("keep young");
    expect(existsSync(stale)).toBe(true);
  });

  it("never prunes the main worktree", () => {
    addWorktree("fresh", 0);
    const out = runAudit(repo, ["--keep", "0", "--max-age-days", "0", "--prune"]);
    expect(out).toContain("main");
    expect(existsSync(repo)).toBe(true);
  });
});

// installFailingPruneGit — a PATH-first `git` that fails only on
// `worktree prune`, so the audit's other git calls still hit the real binary.
function installFailingPruneGit(root) {
  const bin = join(root, "bin-git");
  mkdirSync(bin, { recursive: true });
  const realGit = execFileSync("which", ["git"], { encoding: "utf8" }).trim();
  const wrapper = join(bin, "git");
  writeFileSync(
    wrapper,
    `#!/bin/bash\nif [ "$3" = "worktree" ] && [ "$4" = "prune" ]; then\n  echo "fatal: cannot prune worktree records" >&2\n  exit 1\nfi\nexec "${realGit}" "$@"\n`,
  );
  execFileSync("chmod", ["+x", wrapper]);
  return bin;
}

// installFakeGh — a PATH-first `gh` returning the two list payloads the audit
// reads. Writes a shell wrapper plus JSON files; any other call returns [].
function installFakeGh(root, { merged, open }) {
  const bin = join(root, "bin");
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(root, "merged.json"), JSON.stringify(merged));
  writeFileSync(join(root, "open.json"), JSON.stringify(open));
  const gh = join(bin, "gh");
  writeFileSync(
    gh,
    `#!/bin/bash\ncase "$*" in\n  *"--state merged"*) cat "${root}/merged.json" ;;\n  *"--state open"*) cat "${root}/open.json" ;;\n  *) echo "[]" ;;\nesac\n`,
  );
  execFileSync("chmod", ["+x", gh]);
  return bin;
}
