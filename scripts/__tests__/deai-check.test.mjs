import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const CLI = path.join(REPO_ROOT, "scripts/deai-check.mjs");
const tempDirs = [];

function writeText(text) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "deai-check-"));
  tempDirs.push(dir);
  const file = path.join(dir, "text.md");
  fs.writeFileSync(file, text, "utf8");
  return file;
}

function run(args) {
  return spawnSync(process.execPath, [CLI, ...args], {
    cwd: REPO_ROOT,
    encoding: "utf8",
  });
}

afterEach(() => {
  while (tempDirs.length > 0) fs.rmSync(tempDirs.pop(), { recursive: true, force: true });
});

describe("deai-check CLI", () => {
  it("returns JSON with stable finding ids and exits 1 on a blocker", () => {
    const file = writeText("Let's dive in. We leverage the platform.");
    const result = run([file, "--json"]);
    expect(result.status).toBe(1);
    const payload = JSON.parse(result.stdout);
    expect(payload.findings.map((finding) => finding.id)).toEqual(
      expect.arrayContaining(["DEAI_CHATBOT", "DEAI_VOCAB"]),
    );
    expect(payload.summary.blockers).toBeGreaterThanOrEqual(2);
  });

  it("exits 0 on concrete prose", () => {
    const file = writeText("The factory opened in 1899. Two hundred workers built ships there.");
    const result = run([file]);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("PASS");
  });

  it("treats a dash as a blocker for voice and a warning for articles", () => {
    const file = writeText("The result was clear — and fast.");
    expect(run([file, "--profile", "voice"]).status).toBe(1);
    expect(run([file, "--profile", "article"]).status).toBe(0);
  });

  it("lets a technical noun pass article B8 but not voice", () => {
    const file = writeText("The agent harness runs the model.");
    expect(run([file, "--profile", "article"]).status).toBe(0);
    expect(run([file, "--profile", "voice"]).status).toBe(1);
  });

  it("scans a quotation in voice but not in article", () => {
    const file = writeText('The report says "we will leverage the platform."');
    expect(run([file, "--profile", "article"]).status).toBe(0);
    expect(run([file, "--profile", "voice"]).status).toBe(1);
  });

  it("prints help without reading a file", () => {
    const result = run(["--help"]);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Usage:");
  });

  it("rejects an unknown profile with exit 2", () => {
    const file = writeText("Clean prose.");
    expect(run([file, "--profile", "marketing"]).status).toBe(2);
  });
});
