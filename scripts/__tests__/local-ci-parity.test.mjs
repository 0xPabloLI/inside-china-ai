/**
 * local-ci parity (2026-12-18).
 *
 * `scripts/local-ci.sh` mirrors `.github/workflows/ci.yml` while the remote
 * `CI` workflow is disabled (billing-blocked while the repo is private; see
 * docs/agents/local-ci.md). The script is the merge gate now, so a step the
 * workflow adds must not silently drop out of the local run: this test pins
 * the pixel-render suite list, the quality-job commands and the `ci:local`
 * package script against the workflow.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";

const ROOT = join(import.meta.dirname, "..", "..");
const CI = parse(readFileSync(join(ROOT, ".github", "workflows", "ci.yml"), "utf8"));
const LOCAL = readFileSync(join(ROOT, "scripts", "local-ci.sh"), "utf8");
const PKG = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
const JOB = { quality: "quality", pixel: "pixel-render", security: "security" };

function jobRuns(job) {
  return (CI.jobs?.[JOB[job]]?.steps ?? [])
    .filter((s) => typeof s.run === "string")
    .map((s) => s.run)
    .join("\n");
}

describe("local-ci parity with .github/workflows/ci.yml", () => {
  it("the ci:local package script runs scripts/local-ci.sh", () => {
    expect(PKG.scripts["ci:local"]).toBe("bash scripts/local-ci.sh");
  });

  it("runs the same 10 pixel-render suites as the workflow", () => {
    const workflowSuites = [
      ...new Set(jobRuns("pixel").matchAll(/scripts\/short-video\/__tests__\/[\w.-]+\.test\.mjs/g)),
    ].map((m) => m[0]);
    expect(workflowSuites).toHaveLength(10);

    const localSuites = [
      ...new Set(LOCAL.matchAll(/scripts\/short-video\/__tests__\/[\w.-]+\.test\.mjs/g)),
    ].map((m) => m[0]);
    expect(localSuites.sort()).toEqual([...workflowSuites].sort());
  });

  it("runs every npm script the quality job runs", () => {
    const scripts = new Set(
      [...jobRuns("quality").matchAll(/npm run ([\w:-]+)/g)].map((m) => m[1]),
    );
    expect(scripts.size).toBeGreaterThanOrEqual(8);
    for (const name of scripts) {
      expect(LOCAL, `missing npm run ${name}`).toContain(`npm run ${name}`);
    }
  });

  it("runs every npx command the quality job runs", () => {
    const quality = jobRuns("quality");
    for (const cmd of ["npx eslint", "npx tsc --noEmit", "npx vitest run --coverage", "npx knip"]) {
      expect(quality, `workflow no longer has ${cmd}`).toContain(cmd);
      expect(LOCAL, `missing ${cmd}`).toContain(cmd);
    }
  });

  it("runs the privacy gate in both the workflow and local CI", () => {
    expect(jobRuns("quality")).toContain("node scripts/privacy-gate.mjs --all");
    expect(LOCAL).toContain("node scripts/privacy-gate.mjs --all --history");
  });

  it("keeps the docs-only skip classifier shared with the workflow", () => {
    expect(readFileSync(join(ROOT, ".github", "workflows", "ci.yml"), "utf8")).toContain(
      "classify-docs-only.sh",
    );
    expect(LOCAL).toContain("classify-docs-only.sh");
  });

  it("runs the Semgrep scan and the false-positive filter", () => {
    expect(jobRuns("security")).toContain("semgrep scan --config p/default");
    expect(LOCAL).toContain("semgrep scan --config p/default");
    expect(LOCAL).toContain("filter-semgrep-fps.py");
  });

  it("can report the three main-merge-gate status contexts", () => {
    for (const ctx of ["Lint, typecheck, test", "Semgrep SAST", "Pixel render contracts"]) {
      expect(LOCAL, `missing status context ${ctx}`).toContain(ctx);
    }
    expect(LOCAL).toContain("--report");
    expect(LOCAL).toContain("/statuses/");
  });
});
