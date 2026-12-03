// Currency gate contract (2026-12-02): English short videos are USD-only.
// The old rule accepted `$X (RMB original)` dual annotation; that produced the
// exact "USD VALUATION · RMB 60B" noise the user rejected on the AgiBot pack.

import { describe, it, expect } from "vitest";
import { runAllSceneDataChecks } from "../lib/scene-rules.mjs";

const seriesMeta = { seriesId: "restraint", partNumber: 1, totalParts: 3 };
const CHECK = "Currency USD-only (no RMB/HKD or currency labels)";

function currencyFinding(scenes) {
  const results = runAllSceneDataChecks(scenes, seriesMeta);
  return [...results.pass, ...results.warn, ...results.fail].find((r) => r.check === CHECK);
}

function sceneWith(voiceover, texts = {}) {
  return [{ id: 1, voiceover, texts }];
}

describe("currency gate", () => {
  it('fails on a bare "<n> yuan" that the normalizer missed', () => {
    const finding = currencyFinding(sceneWith("Speech costs 0.39 yuan an hour."));
    expect(finding.level).toBe("fail");
    expect(finding.detail).toContain("0.39 yuan");
  });

  it("passes a clean USD amount", () => {
    const finding = currencyFinding(sceneWith("Speech costs $0.05 an hour."));
    expect(finding.level).toBe("pass");
  });

  it("fails when a legacy dual annotation keeps the RMB original", () => {
    const finding = currencyFinding(sceneWith("Speech costs $0.05 (0.39 yuan) an hour."));
    expect(finding.level).toBe("fail");
    expect(finding.detail).toContain("0.39 yuan");
  });

  it("fails on an explicit USD/RMB currency label", () => {
    const finding = currencyFinding(
      sceneWith("Valuation: $8.5 billion.", { badge: "USD VALUATION" }),
    );
    expect(finding.level).toBe("fail");
    expect(finding.detail).toContain("currency label");
  });

  it("fails on a spelled-out amount and names it as unfixable", () => {
    const finding = currencyFinding(sceneWith("Speech costs thirty nine fen an hour."));
    expect(finding.level).toBe("fail");
    expect(finding.detail).toContain("Spelled-out amount");
    expect(finding.detail).toContain("thirty nine fen");
  });

  it("does not fire on non-currency 元 words", () => {
    const finding = currencyFinding(sceneWith("元宇宙和元素周期表都不是货币。"));
    expect(finding.level).toBe("pass");
  });
});
