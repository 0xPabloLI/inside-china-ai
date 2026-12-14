import { describe, expect, it } from "vitest";
import {
  CHANNEL_IDS,
  applyChannelResult,
  auditSweepRecord,
  checkOfficialChannelSweep,
  emptySweepRecord,
  formatSweepSummary,
} from "../lib/official-channel-sweep.mjs";

const stills = [
  { id: 1, media: { type: "image", path: "assets/hero.jpg" } },
  { id: 2, media: { type: "image", path: "assets/slide.jpg" } },
];

function levels(rows) {
  return rows.map((row) => row.level);
}

/** A record with all four channels answered; override per test. */
function completeRecord(overrides = {}) {
  const base = emptySweepRecord("rayneo-ioplus", "2026-12-14");
  return {
    ...base,
    channels: base.channels.map((entry) => ({
      ...entry,
      url: `https://example.com/${entry.channel}`,
      result: overrides[entry.channel] ?? "stills-only",
      note: "checked, only stills",
    })),
  };
}

describe("official channel sweep · record", () => {
  it("ships a template that fails until every channel is decided", () => {
    const rows = auditSweepRecord(emptySweepRecord("demo", "2026-12-14"));
    expect(rows.filter((row) => row.level === "fail")).toHaveLength(CHANNEL_IDS.length);
    expect(rows.every((row) => /还没查/.test(row.detail) || row.level === "pass")).toBe(true);
  });

  it("passes a completed stills-only sweep", () => {
    const rows = auditSweepRecord(completeRecord());
    expect(levels(rows).every((level) => level === "pass")).toBe(true);
  });

  it("fails when a channel is missing entirely", () => {
    const record = completeRecord();
    record.channels = record.channels.filter((entry) => entry.channel !== "press-kit");
    const rows = auditSweepRecord(record);
    expect(rows.some((row) => /press-kit/.test(row.detail))).toBe(true);
    expect(levels(rows)).toContain("fail");
  });

  it("fails a channel with a result but no url or note", () => {
    const record = completeRecord();
    record.channels[0].url = "";
    record.channels[1].note = "   ";
    const rows = auditSweepRecord(record);
    const fails = rows.filter((row) => row.level === "fail");
    expect(fails).toHaveLength(2);
    expect(fails.map((row) => row.detail).join(" ")).toMatch(/url|note/);
  });

  it("fails when official motion exists but the pack still calls itself stills-only", () => {
    const record = {
      ...completeRecord({ "official-cn-social": "motion-available" }),
      conclusion: "stills-only-confirmed",
    };
    const rows = auditSweepRecord(record);
    const fail = rows.find((row) => row.level === "fail");
    expect(fail?.check).toBe("Official sweep conclusion");
    expect(fail.detail).toContain("motion-available");
    expect(fail.fix).toContain("example.com/official-cn-social");
  });

  it("rejects an unknown result value", () => {
    const record = completeRecord();
    record.channels[2].result = "maybe";
    const rows = auditSweepRecord(record);
    expect(rows.some((row) => row.level === "fail" && /非法/.test(row.detail))).toBe(true);
  });
});

describe("official channel sweep · gate", () => {
  it("exempts a pack that already uses motion", () => {
    const report = checkOfficialChannelSweep({
      scenes: [{ id: 1, media: { type: "video", path: "assets/demo.mp4" } }],
      meta: { createdAt: "2026-12-20" },
      contentDirAbs: "/content/demo",
      fileExists: () => false,
      readFile: () => "",
    });
    expect(report.applies).toBe(false);
    expect(levels(report.rows)).toEqual(["pass"]);
  });

  it("fails a new stills-only pack with no record", () => {
    const report = checkOfficialChannelSweep({
      scenes: stills,
      meta: { createdAt: "2026-12-20" },
      contentDirAbs: "/content/demo",
      fileExists: () => false,
      readFile: () => "",
    });
    expect(report.applies).toBe(true);
    expect(levels(report.rows)).toEqual(["fail"]);
    expect(report.rows[0].fix).toContain("official-sweep.mjs init");
  });

  it("fails a stills-only pack whose own record admits motion was available", () => {
    const report = checkOfficialChannelSweep({
      scenes: stills,
      meta: { createdAt: "2026-12-20" },
      contentDirAbs: "/content/demo",
      fileExists: () => true,
      readFile: () =>
        JSON.stringify({
          ...completeRecord({ "official-cn-social": "motion-available" }),
          conclusion: "motion-available",
        }),
    });
    const fail = report.rows.find((row) => row.level === "fail");
    expect(fail?.check).toBe("Official sweep outcome");
    expect(fail.detail).toContain("没有任何 video scene");
  });

  it("warns rather than fails when the pack has no createdAt at all", () => {
    const report = checkOfficialChannelSweep({
      scenes: stills,
      meta: {},
      contentDirAbs: "/content/demo",
      fileExists: () => false,
      readFile: () => "",
    });
    expect(levels(report.rows)).toEqual(["warn"]);
  });

  it("only warns on a pre-policy pack so old re-renders stay possible", () => {
    const report = checkOfficialChannelSweep({
      scenes: stills,
      meta: { createdAt: "2026-11-30" },
      contentDirAbs: "/content/demo",
      fileExists: () => false,
      readFile: () => "",
    });
    expect(levels(report.rows)).toEqual(["warn"]);
  });

  it("fails on unreadable json instead of throwing", () => {
    const report = checkOfficialChannelSweep({
      scenes: stills,
      meta: { createdAt: "2026-12-20" },
      contentDirAbs: "/content/demo",
      fileExists: () => true,
      readFile: () => "{not json",
    });
    expect(levels(report.rows)).toEqual(["fail"]);
    expect(report.rows[0].detail).toContain("解析失败");
  });
});

describe("official channel sweep · record writer", () => {
  it("derives the conclusion from the channel results", () => {
    let record = emptySweepRecord("demo", "2026-12-14");
    for (const id of CHANNEL_IDS) {
      record = applyChannelResult(record, {
        channel: id,
        result: "no-coverage",
        url: `https://example.com/${id}`,
        note: "no page for this product",
      });
    }
    expect(record.conclusion).toBe("stills-only-confirmed");

    record = applyChannelResult(record, {
      channel: "official-cn-social",
      result: "motion-available",
      url: "https://www.bilibili.com/video/BV1xx",
      note: "launch recap cut, 5 min",
    });
    expect(record.conclusion).toBe("motion-available");
    expect(formatSweepSummary(record)).toContain("conclusion=motion-available");
  });

  it("stays pending while any channel is undecided", () => {
    const record = applyChannelResult(emptySweepRecord("demo"), {
      channel: "official-site",
      result: "no-product-page",
      url: "https://example.com/site",
      note: "product not listed",
    });
    expect(record.conclusion).toBeNull();
  });

  it("rejects unknown channels and results", () => {
    expect(() =>
      applyChannelResult(emptySweepRecord("demo"), {
        channel: "twitter",
        result: "stills-only",
        url: "u",
        note: "n",
      }),
    ).toThrow(/unknown channel/);
    expect(() =>
      applyChannelResult(emptySweepRecord("demo"), {
        channel: "press-kit",
        result: "probably",
        url: "u",
        note: "n",
      }),
    ).toThrow(/unknown result/);
  });
});
