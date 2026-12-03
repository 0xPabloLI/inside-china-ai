import { describe, it, expect } from "vitest";
import { runAllSceneDataChecks } from "../lib/scene-rules.mjs";

function captionFindings(metadata, meta = {}) {
  const results = runAllSceneDataChecks([], metadata, { meta });
  return [...results.pass, ...results.warn, ...results.fail].filter(
    (f) => f.check.startsWith("Caption language") || f.check.startsWith("Caption currency label"),
  );
}

describe("caption language gate", () => {
  it("passes a pure English caption", () => {
    const findings = captionFindings({
      title: "AgiBot Raises Again",
      description: "AgiBot raised at an $8.5 billion valuation.",
      hashtags: ["#agibot", "#chinaai"],
    });
    expect(findings).toHaveLength(1);
    expect(findings[0].level).toBe("pass");
  });

  it("fails Chinese in the caption", () => {
    const findings = captionFindings({
      title: "AgiBot Raises Again",
      description: "智元完成新融资。",
      hashtags: ["#agibot"],
    });
    expect(findings[0].level).toBe("fail");
    expect(findings[0].detail).toContain("description");
  });

  it("fails a currency label in the caption", () => {
    const findings = captionFindings({
      title: "AgiBot Raises Again",
      description: "AgiBot raised at an RMB 60B valuation.",
      hashtags: ["#agibot"],
    });
    expect(findings[0].level).toBe("fail");
    expect(findings[0].check).toContain("currency label");
  });
});
