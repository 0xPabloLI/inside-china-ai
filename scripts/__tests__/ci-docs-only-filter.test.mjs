/**
 * CI docs-only path filter (2026-12-18).
 *
 * `Pixel render contracts` is the one job that skips on path: a change whose
 * every path is on the docs-only whitelist (docs/** + root README.md /
 * CHANGELOG.md) cannot affect a render, because the render sources and
 * suites only mention docs/ in comments (test-env-baseline.md, 路径过滤).
 *
 * The tripwires: the classifier is fail-closed (anything it cannot prove
 * docs-only stays "false"), and the workflow keeps the required check
 * satisfiable — job-level `if` on a `changes` job, never a workflow-level
 * paths filter, with a `needs.result` guard so a failed classifier runs the
 * full job instead of skipping it.
 */
import { describe, it, expect, afterEach } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { parse } from "yaml";

const ROOT = join(import.meta.dirname, "..", "..");
const SCRIPT = join(ROOT, ".github", "scripts", "classify-docs-only.sh");
const CI = parse(readFileSync(join(ROOT, ".github", "workflows", "ci.yml"), "utf8"));

const dirs = [];
afterEach(() => {
  while (dirs.length) rmSync(dirs.pop(), { recursive: true, force: true });
});

function newRepo() {
  const dir = mkdtempSync(join(tmpdir(), "docs-only-"));
  dirs.push(dir);
  const git = (...args) => execFileSync("git", args, { cwd: dir, encoding: "utf8" }).trim();
  git("init", "-q");
  git("config", "user.email", "ci@users.noreply.github.com");
  git("config", "user.name", "CI Runner");
  mkdirSync(join(dir, "src"));
  mkdirSync(join(dir, "docs"));
  writeFileSync(join(dir, "src", "app.ts"), "export const x = 1;\n");
  writeFileSync(join(dir, "docs", "guide.md"), "# guide\n");
  writeFileSync(join(dir, "README.md"), "base\n");
  writeFileSync(join(dir, "CHANGELOG.md"), "# changelog\n");
  git("add", ".");
  git("commit", "-q", "-m", "base");
  return { dir, git, base: git("rev-parse", "HEAD") };
}

function classify(dir, ...args) {
  return execFileSync("bash", [SCRIPT, ...args], { cwd: dir, encoding: "utf8" }).trim();
}

function changedRepo(change) {
  const repo = newRepo();
  change(repo);
  repo.git("add", "-A");
  repo.git("commit", "-q", "-m", "change");
  return repo;
}

describe("classify-docs-only.sh", () => {
  it("returns true when every change is docs/**, root README.md or CHANGELOG.md", () => {
    const repo = changedRepo(({ dir }) => {
      writeFileSync(join(dir, "docs", "guide.md"), "# guide v2\n");
      writeFileSync(join(dir, "docs", "new.md"), "# new\n");
      writeFileSync(join(dir, "README.md"), "base v2\n");
      writeFileSync(join(dir, "CHANGELOG.md"), "# changelog v2\n");
    });
    expect(classify(repo.dir, repo.base)).toBe("true");
  });

  it("returns false as soon as one path is outside the whitelist", () => {
    const repo = changedRepo(({ dir }) => {
      writeFileSync(join(dir, "docs", "guide.md"), "# guide v2\n");
      writeFileSync(join(dir, "src", "app.ts"), "export const x = 2;\n");
    });
    expect(classify(repo.dir, repo.base)).toBe("false");
  });

  it("returns false for a source-only change", () => {
    const repo = changedRepo(({ dir }) => {
      writeFileSync(join(dir, "src", "app.ts"), "export const x = 2;\n");
    });
    expect(classify(repo.dir, repo.base)).toBe("false");
  });

  it("keeps the whitelist to the repo root (nested README or AGENTS.md is not docs-only)", () => {
    const nested = changedRepo(({ dir }) => {
      mkdirSync(join(dir, "scripts"));
      writeFileSync(join(dir, "scripts", "README.md"), "# nested\n");
    });
    expect(classify(nested.dir, nested.base)).toBe("false");

    const agents = changedRepo(({ dir }) => {
      writeFileSync(join(dir, "AGENTS.md"), "# agents\n");
    });
    expect(classify(agents.dir, agents.base)).toBe("false");
  });

  it("counts deletions: a removed docs page stays docs-only, a removed source file does not", () => {
    const docs = changedRepo(({ dir }) => rmSync(join(dir, "docs", "guide.md")));
    expect(classify(docs.dir, docs.base)).toBe("true");

    const source = changedRepo(({ dir }) => rmSync(join(dir, "src", "app.ts")));
    expect(classify(source.dir, source.base)).toBe("false");
  });

  it("keeps a rename's removed source path visible (--no-renames)", () => {
    const withinDocs = changedRepo(({ git }) => git("mv", "docs/guide.md", "docs/renamed.md"));
    expect(classify(withinDocs.dir, withinDocs.base)).toBe("true");

    const outOfDocs = changedRepo(({ git }) => git("mv", "src/app.ts", "docs/app.md"));
    expect(classify(outOfDocs.dir, outOfDocs.base)).toBe("false");
  });

  it("is fail-closed: empty diff, unknown base and missing base all return false", () => {
    const repo = newRepo();
    // HEAD === base: an empty diff is not a proven docs-only change.
    expect(classify(repo.dir, repo.base)).toBe("false");
    expect(classify(repo.dir, "0".repeat(40))).toBe("false");
    expect(classify(repo.dir)).toBe("false");
  });
});

describe("resolve-base.sh", () => {
  const RESOLVE = join(ROOT, ".github", "scripts", "resolve-base.sh");

  function resolve(dir, env = {}) {
    return execFileSync("bash", [RESOLVE], {
      cwd: dir,
      encoding: "utf8",
      env: { ...process.env, EVENT_NAME: "", PR_BASE: "", PUSH_BEFORE: "", ...env },
    }).trim();
  }

  it("returns the PR base on pull_request events and the before-sha on pushes", () => {
    const repo = newRepo();
    expect(resolve(repo.dir, { EVENT_NAME: "pull_request", PR_BASE: repo.base })).toBe(repo.base);
    expect(
      resolve(repo.dir, {
        EVENT_NAME: "push",
        PUSH_BEFORE: repo.base,
        PR_BASE: "1".repeat(40),
      }),
    ).toBe(repo.base);
  });

  it("falls back to HEAD^ for a push whose before-sha is all zeros", () => {
    const repo = changedRepo(({ dir }) => {
      writeFileSync(join(dir, "docs", "guide.md"), "# guide v2\n");
    });
    expect(resolve(repo.dir, { EVENT_NAME: "push", PUSH_BEFORE: "0".repeat(40) })).toBe(repo.base);
  });

  it("exits non-zero when BASE cannot be resolved (callers decide fail-open vs fail-closed)", () => {
    const repo = newRepo();
    expect(() =>
      resolve(repo.dir, { EVENT_NAME: "pull_request", PR_BASE: "0".repeat(40) }),
    ).toThrow();
    // No event inputs and no HEAD^ in a single-commit repo: nothing to derive.
    expect(() => resolve(repo.dir, { EVENT_NAME: "push" })).toThrow();
  });
});

describe("ci.yml docs-only wiring", () => {
  const CI_TEXT = readFileSync(join(ROOT, ".github", "workflows", "ci.yml"), "utf8");

  it("declares a changes job whose docs_only output comes from the classifier script", () => {
    const job = CI.jobs.changes;
    expect(job).toBeTruthy();
    expect(job.outputs?.docs_only).toContain("steps.classify.outputs.docs_only");
    const step = job.steps.find((s) => s.id === "classify");
    expect(step, "changes job has no classify step").toBeTruthy();
    expect(String(step.run)).toContain('.github/scripts/classify-docs-only.sh "$BASE"');
  });

  it("keeps one copy of the BASE-resolve recipe: every step goes through resolve-base.sh", () => {
    expect(CI_TEXT).not.toContain("git-auth-header.sh");
    const calls = CI_TEXT.split(".github/scripts/resolve-base.sh").length - 1;
    expect(calls).toBe(3); // incremental lint, Doc hierarchy lint, docs-only classifier
  });

  it("makes pixel-render depend on changes and skip only on a proven docs-only diff", () => {
    const job = CI.jobs["pixel-render"];
    expect(job.needs).toBe("changes");
    const condition = String(job.if);
    expect(condition).toContain("needs.changes.outputs.docs_only != 'true'");
    // Fail-closed: a failed classifier runs the full job instead of skipping.
    expect(condition).toContain("needs.changes.result != 'success'");
    expect(condition).toContain("!cancelled()");
  });

  it("leaves the other jobs unconditional and keeps workflow-level path filters off", () => {
    // quality runs lint:docs; a job-level `if` is what the required-check
    // ruleset accepts — workflow-level filters leave required checks Pending.
    expect(CI.jobs.quality.if).toBeUndefined();
    expect(CI.jobs.quality.needs).toBeUndefined();
    expect(CI.jobs.security.if).toBeUndefined();
    expect(CI.jobs.security.needs).toBeUndefined();
    expect(CI.on.pull_request?.paths).toBeUndefined();
    expect(CI.on.pull_request?.["paths-ignore"]).toBeUndefined();
  });
});
