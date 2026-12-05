import { describe, expect, it } from "vitest";
import { estimateTextWidth } from "../lib/brand-font-metrics.mjs";
import { checkBarCopyFit, renderedBarRows } from "../lib/bar-copy-fit.mjs";

const narrative = (patch = {}) => ({
  id: 4,
  visualType: "narrative",
  layout: "media-bottom-bar",
  mediaRole: "background",
  media: { type: "image", path: "room.jpg", fit: "cover" },
  texts: { company: "LEAKAGE WINDOW", result: "RACK LEAK" },
  ...patch,
});

const fails = (results) => results.filter((r) => r.level === "fail");
const checks = (results) => fails(results).map((r) => r.check);

describe("estimateTextWidth", () => {
  it("matches real Chrome measurements within 2%", () => {
    // Measured 2026-12-05 in the brand stack: 675px and 720px.
    expect(estimateTextWidth("FLEET INTELLIGENCE", { fontSize: 60 })).toBeCloseTo(675, -1);
    expect(estimateTextWidth("FLEET INTELLIGENCE", { fontSize: 64 })).toBeCloseTo(720, -1);
    // Measured 741px at 60px; the per-glyph sum is a slight upper bound.
    const squeeze = estimateTextWidth("SUPPLY CHAIN SQUEEZE", { fontSize: 60 });
    expect(squeeze).toBeGreaterThan(735);
    expect(squeeze).toBeLessThan(752);
  });

  it("falls back to one em for unknown glyphs (CJK)", () => {
    expect(estimateTextWidth("中", { fontSize: 48 })).toBe(48);
  });

  it("applies letter spacing between characters", () => {
    expect(estimateTextWidth("II", { fontSize: 100, letterSpacing: 10 })).toBeCloseTo(87.8, 1);
  });
});

describe("renderedBarRows", () => {
  it("keeps all four rows on a background bar", () => {
    expect(
      renderedBarRows(
        narrative({ texts: { company: "A", action: "B", result: "C", source: "D" } }),
      ),
    ).toEqual(["company", "action", "result", "source"]);
  });

  it("compacts a full-bleed evidence bar to the two highest-signal rows", () => {
    expect(
      renderedBarRows(
        narrative({
          mediaRole: "evidence",
          texts: { company: "A", action: "B", result: "C", source: "D" },
        }),
      ),
    ).toEqual(["company", "result"]);
  });

  it("keeps only the rows media-first can draw", () => {
    expect(
      renderedBarRows(
        narrative({
          layout: "media-first",
          mediaRole: "evidence",
          media: { type: "image", path: "chart.png", fit: "contain", fill: "flat" },
          texts: { company: "A", action: "B", result: "C" },
        }),
      ),
    ).toEqual(["company", "result"]);
  });
});

describe("checkBarCopyFit (#1750 long single-line label)", () => {
  const ENFORCED = { createdAt: "2026-12-05" };

  it("fails a company row that would wrap in the 724px bar", () => {
    const scene = narrative({ texts: { company: "SUPPLY CHAIN SQUEEZE", result: "RACK LEAK" } });
    const result = checkBarCopyFit([scene], ENFORCED);
    expect(checks(result)).toContain(
      "Bar copy fits one line — company in narrative.media-bottom-bar",
    );
    expect(result.find((r) => r.level === "fail").detail).toContain("would wrap");
  });

  it("warns instead of failing a legacy pack", () => {
    const scene = narrative({ texts: { company: "SUPPLY CHAIN SQUEEZE", result: "RACK LEAK" } });
    const result = checkBarCopyFit([scene], { createdAt: "2026-12-04" });
    expect(fails(result)).toEqual([]);
    expect(result.find((r) => r.level === "warn").detail).toContain("before re-rendering");
  });

  it("passes the Nvidia company row that sat 4px inside the box", () => {
    const scene = narrative({
      texts: { company: "FLEET INTELLIGENCE", result: "SMUGGLING WATCH" },
    });
    expect(fails(checkBarCopyFit([scene], ENFORCED))).toEqual([]);
  });

  it("does not judge rows the compact bar never draws", () => {
    const scene = narrative({
      mediaRole: "evidence",
      texts: {
        company: "LEAKAGE WINDOW",
        action: "A VERY LONG ACTION LINE THAT WOULD NEVER FIT THE BAR AT ALL",
        result: "RACK LEAK",
      },
    });
    expect(fails(checkBarCopyFit([scene], ENFORCED))).toEqual([]);
  });

  it("fails a long media-first result", () => {
    const scene = narrative({
      layout: "media-first",
      mediaRole: "evidence",
      media: { type: "image", path: "chart.png", fit: "contain", fill: "flat" },
      texts: { result: "THIS RESULT LINE IS FAR TOO LONG FOR ONE FIXED ROW" },
    });
    expect(checks(checkBarCopyFit([scene], ENFORCED))).toContain(
      "Bar copy fits one line — result in narrative.media-first",
    );
  });

  it("ignores other layouts and text-only scenes", () => {
    expect(fails(checkBarCopyFit([narrative({ layout: "media-split" })], ENFORCED))).toEqual([]);
    expect(fails(checkBarCopyFit([narrative({ media: null })], ENFORCED))).toEqual([]);
  });

  it("reports a pass row when there is nothing to judge", () => {
    expect(checkBarCopyFit([], ENFORCED)[0].level).toBe("pass");
  });
});
