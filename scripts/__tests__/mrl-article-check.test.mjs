import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { analyzeArticle } from "../mrl-article-check.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const CLI = path.join(REPO_ROOT, "scripts/mrl-article-check.mjs");
const tempDirs = [];

function makeArticle(body) {
  return `---
title: A factory on the river
slug: factory-on-the-river
excerpt: A short history of a shipyard.
published: true
---

${body}
`;
}

const CLEAN_BODY = `## The yard

The factory opened in 1899. Two hundred workers built ships there. The crane at the north gate is the last one left.

## Sources

- [Reuters](https://www.reuters.com/technology/example)
`;

function writeFixture(body) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mrl-deai-"));
  tempDirs.push(dir);
  const file = path.join(dir, "article.md");
  fs.writeFileSync(file, makeArticle(body), "utf8");
  return file;
}

afterEach(() => {
  while (tempDirs.length > 0) fs.rmSync(tempDirs.pop(), { recursive: true, force: true });
});

describe("MRL-1 de-AI checks", () => {
  it("passes a clean concrete article", () => {
    const report = analyzeArticle(makeArticle(CLEAN_BODY));
    expect(report.blockers.find((blocker) => blocker.id === "B8").status).toBe("PASS");
    expect(report.blockers.find((blocker) => blocker.id === "B9").status).toBe("PASS");
    expect(report.warnings.find((warning) => warning.id === "W7")).toBeUndefined();
    expect(report.warnings.find((warning) => warning.id === "W8")).toBeUndefined();
  });

  it("fails B9 on chatbot residue", () => {
    const report = analyzeArticle(makeArticle(`Let's dive in.\n\n${CLEAN_BODY}`));
    expect(report.blockers.find((blocker) => blocker.id === "B9").status).toBe("FAIL");
  });

  it("fails B8 on shared AI vocabulary", () => {
    const report = analyzeArticle(makeArticle(`We leverage the platform.\n\n${CLEAN_BODY}`));
    expect(report.blockers.find((blocker) => blocker.id === "B8").status).toBe("FAIL");
  });

  it("lets technical domain nouns pass B8", () => {
    const report = analyzeArticle(
      makeArticle(`The agent harness runs the model.\n\n${CLEAN_BODY}`),
    );
    expect(report.blockers.find((blocker) => blocker.id === "B8").status).toBe("PASS");
  });

  it("warns W8 on clichéd domain language", () => {
    const report = analyzeArticle(
      makeArticle(`Teams harness the power of a rich ecosystem.\n\n${CLEAN_BODY}`),
    );
    expect(report.warnings.find((warning) => warning.id === "W8")).toBeDefined();
  });

  it("warns W7 on em-dash density above 3 per 1,000 prose words", () => {
    const words = Array.from({ length: 300 }, (_, index) => `word${index}`).join(" ");
    const body = [
      "## Body",
      `${words.slice(0, 100)} — ${words.slice(100, 200)} — ${words.slice(200)}`,
      "",
      "## Sources",
      "- [Reuters](https://www.reuters.com/technology/example)",
    ].join("\n");
    const report = analyzeArticle(makeArticle(body));
    const w7 = report.warnings.find((warning) => warning.id === "W7");
    expect(w7).toBeDefined();
    expect(w7.details).toContain("per 1,000 prose words");
  });

  it("warns W8 on content-level AI patterns", () => {
    const report = analyzeArticle(
      makeArticle(`This is a testament to a pivotal moment.\n\n${CLEAN_BODY}`),
    );
    expect(report.warnings.find((warning) => warning.id === "W8")).toBeDefined();
  });

  it("does not warn W7 on a numeric range", () => {
    const report = analyzeArticle(makeArticle(`The range was 5—10 units.\n\n${CLEAN_BODY}`));
    expect(report.warnings.find((warning) => warning.id === "W7")).toBeUndefined();
  });

  it("exits 1 from the CLI when B9 fails", () => {
    const file = writeFixture(`Let's dive in.\n\n${CLEAN_BODY}`);
    const result = spawnSync(process.execPath, [CLI, "--file", file], {
      cwd: REPO_ROOT,
      encoding: "utf8",
    });
    expect(result.status).toBe(1);
    expect(result.stdout).toContain("B9 Chatbot residue");
  });

  it("exits 0 from the CLI when only warnings remain", () => {
    const file = writeFixture(CLEAN_BODY);
    const result = spawnSync(process.execPath, [CLI, "--file", file], {
      cwd: REPO_ROOT,
      encoding: "utf8",
    });
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("B8 AI vocabulary — PASS");
  });
});
