import { describe, expect, it } from "vitest";
import { checkSingleLineSlotFit } from "../lib/single-line-slot-fit.mjs";

describe("checkSingleLineSlotFit", () => {
  it("fails a bigNumber that overflows at minSize (2026-12-29 Phycoder case)", () => {
    const results = checkSingleLineSlotFit([
      {
        id: 4,
        visualType: "stat-reveal",
        layout: "hero-center",
        texts: { bigNumber: "8.1% → 75.0%" },
      },
    ]);
    expect(results).toHaveLength(1);
    expect(results[0].level).toBe("fail");
    expect(results[0].check).toContain("bigNumber in stat-reveal.hero-center");
    expect(results[0].detail).toContain("820px one-line box");
  });

  it("passes the shortened bigNumber", () => {
    const results = checkSingleLineSlotFit([
      {
        id: 4,
        visualType: "stat-reveal",
        layout: "hero-center",
        texts: { bigNumber: "8.1%→75%" },
      },
    ]);
    expect(results).toHaveLength(1);
    expect(results[0].level).toBe("pass");
  });

  it("checks data hero-center stat against its own measured width", () => {
    const results = checkSingleLineSlotFit([
      {
        id: 2,
        visualType: "data",
        layout: "hero-center",
        texts: { stat: "123456789012" },
      },
    ]);
    expect(results).toHaveLength(1);
    expect(results[0].level).toBe("fail");
    expect(results[0].check).toContain("stat in data.hero-center");
  });

  it("applies the same one-line floor to set-piece bigNumber", () => {
    const results = checkSingleLineSlotFit([
      {
        id: 3,
        visualType: "stat-reveal",
        layout: "set-piece",
        texts: { bigNumber: "8.1% → 75.0%", subtext: "baseline" },
      },
    ]);
    expect(results).toHaveLength(1);
    expect(results[0].level).toBe("fail");
    expect(results[0].check).toContain("bigNumber in stat-reveal.set-piece");
  });
});
