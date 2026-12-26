import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import {
  DURATION_CEILING,
  checkDeclaredDurationCeiling,
  declaredDurationCeiling,
  shouldEnforceDurationCeiling,
} from "../lib/duration-ceiling.mjs";

describe("shouldEnforceDurationCeiling", () => {
  it("enforces for packs created on/after the enforcement date", () => {
    expect(shouldEnforceDurationCeiling({ createdAt: DURATION_CEILING.enforcedFrom })).toBe(true);
    expect(shouldEnforceDurationCeiling({ createdAt: "2026-12-27" })).toBe(true);
  });

  it("grandfathers packs created before the enforcement date", () => {
    expect(shouldEnforceDurationCeiling({ createdAt: "2026-12-25" })).toBe(false);
    // mureka-v9-6: 65 words, declared ≤28s, rendered 33.3s — shipped before the gate.
    expect(shouldEnforceDurationCeiling({ createdAt: "2026-12-23T09:12:00+08:00" })).toBe(false);
  });

  it("treats an undated pack as in scope (same as caption readability)", () => {
    expect(shouldEnforceDurationCeiling({})).toBe(true);
    expect(shouldEnforceDurationCeiling(null)).toBe(true);
  });
});

describe("declaredDurationCeiling", () => {
  it("returns scenePlan.maxDurationSec when declared", () => {
    expect(declaredDurationCeiling({ scenePlan: { maxDurationSec: 28 } })).toBe(28);
  });

  it("returns null when the pack declares no numeric ceiling", () => {
    expect(declaredDurationCeiling({})).toBeNull();
    expect(declaredDurationCeiling({ scenePlan: {} })).toBeNull();
    expect(declaredDurationCeiling({ scenePlan: { maxDurationSec: "28" } })).toBeNull();
    expect(declaredDurationCeiling(null)).toBeNull();
  });
});

describe("checkDeclaredDurationCeiling", () => {
  const singlePoint = (createdAt) => ({
    createdAt,
    scenePlan: { minScenes: 3, maxScenes: 4, maxVoiceoverWords: 54, maxDurationSec: 28 },
  });

  it("passes a cut that lands inside the declared ceiling", () => {
    const row = checkDeclaredDurationCeiling(singlePoint("2026-12-26"), 27.4);
    expect(row.level).toBe("pass");
    expect(row.category).toBe("Duration");
    expect(row.check).toBe("Declared scenePlan ceiling (≤28s)");
    expect(row.detail).toBe("27.4s");
  });

  it("fails the mureka-v9-6 case: 33.3s against a declared 28s ceiling", () => {
    const row = checkDeclaredDurationCeiling(singlePoint("2026-12-26"), 33.3);
    expect(row.level).toBe("fail");
    expect(row.check).toBe("Declared scenePlan ceiling (≤28s)");
    expect(row.detail).toContain("33.3s exceeds the declared 28s ceiling");
    expect(row.detail).toContain("5.3s");
    expect(row.fix).toContain("≤28s");
  });

  it("has no opinion on packs that declare no ceiling", () => {
    expect(checkDeclaredDurationCeiling({ createdAt: "2026-12-26" }, 50)).toBeNull();
  });

  it("grandfathers packs created before 2026-12-26", () => {
    expect(checkDeclaredDurationCeiling(singlePoint("2026-12-25"), 33.3)).toBeNull();
  });

  it("returns null when the measured duration is unusable", () => {
    expect(checkDeclaredDurationCeiling(singlePoint("2026-12-26"), NaN)).toBeNull();
    expect(checkDeclaredDurationCeiling(singlePoint("2026-12-26"), undefined)).toBeNull();
  });
});

describe("verify-video post-render wiring", () => {
  // Droid review on #71: a lib-level test alone stays green if a merge drops
  // the call site (same failure mode as the Feishu seam pinned in
  // notify-caption.test.mjs). Pin the call site inside the post-render block.
  const source = readFileSync(new URL("../verify-video.mjs", import.meta.url), "utf8");

  it("calls checkDeclaredDurationCeiling(meta, duration) in the post-render Duration block", () => {
    const postRenderIdx = source.indexOf("if (!preMode) {");
    const callIdx = source.indexOf("checkDeclaredDurationCeiling(meta, duration)");
    expect(postRenderIdx).toBeGreaterThan(-1);
    expect(callIdx).toBeGreaterThan(postRenderIdx);
    expect(source.indexOf("YouTube Shorts duration")).toBeLessThan(callIdx);
    expect(source.indexOf('pass("Specs", "Frame rate (23-60fps)"')).toBeGreaterThan(callIdx);
  });

  it("routes the row through fail() on fail and pass() on pass", () => {
    const callIdx = source.indexOf("checkDeclaredDurationCeiling(meta, duration)");
    const block = source.slice(callIdx, callIdx + 600);
    expect(block).toContain('declaredCeilingRow.level === "fail"');
    const failIdx = block.indexOf("fail(");
    const passIdx = block.indexOf("pass(");
    expect(failIdx).toBeGreaterThan(-1);
    expect(passIdx).toBeGreaterThan(failIdx);
    expect(block.slice(failIdx, failIdx + 200)).toContain("declaredCeilingRow.category");
    expect(block.slice(failIdx, failIdx + 200)).toContain("declaredCeilingRow.fix");
  });
});
