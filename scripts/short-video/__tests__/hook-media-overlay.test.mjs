/**
 * Hook media overlay rule (2026-11-25 user rule; video 2026-11-30, all media
 * 2026-12-01, #1661).
 *
 * "文字不要压在图片/视频上": a hook picture may never sit under the hook's copy.
 * Only media-led + fit:"contain" gives the picture its own band — hero-center
 * draws its hero block (y 298-840) and support block (y 840-1150) across the
 * frame, a card spans y 300-986, fullscreen wins the dispatch before any
 * layout, and media-led cover fills the frame under the copy strip. The rule
 * lives in the shared hook contract (checkHookMediaQuality), so preflight and
 * every render path judge the same shape. A text-only hook (`media: null`) is
 * the other legal shape.
 */
import { describe, it, expect } from "vitest";
import { checkHookMediaQuality } from "../lib/hook-media.mjs";
import { checkHookMediaContract } from "../lib/scene-rules.mjs";

const hook = (patch = {}) => ({
  id: 1,
  visualType: "hook",
  layout: "media-led",
  mediaRole: "evidence",
  texts: { badge: "CHINA AI · DEMO", subject: "MODEL · 30S", bigNumber: "2×" },
  ...patch,
});

const media = (patch = {}) => ({
  type: "image",
  path: "assets/cover.jpg",
  source: "official key visual",
  fit: "contain",
  ...patch,
});

const overlay = (quality) => quality.failures.filter((f) => f.check === "Hook media overlay");

describe("hook media overlay", () => {
  it("passes media-led + contain still — the picture owns its band", () => {
    const m = media();
    expect(overlay(checkHookMediaQuality(m, { scene: hook({ media: m }) }))).toEqual([]);
  });

  it("passes media-led + contain clip", () => {
    const m = media({ type: "video", path: "assets/demo.mp4" });
    expect(overlay(checkHookMediaQuality(m, { scene: hook({ media: m }) }))).toEqual([]);
  });

  it("fails media-led + cover still — the copy strip lands on the picture", () => {
    const m = media({ fit: "cover" });
    const [failure] = overlay(checkHookMediaQuality(m, { scene: hook({ media: m }) }));
    expect(failure).toBeTruthy();
    expect(failure.detail).toContain("cover");
  });

  it("fails media-led + cover clip", () => {
    const m = media({ type: "video", path: "assets/demo.mp4", fit: "cover" });
    expect(overlay(checkHookMediaQuality(m, { scene: hook({ media: m }) }))).toHaveLength(1);
  });

  it("fails hero-center + cover still — the hero block and subtitles sit over it", () => {
    const m = media({ fit: "cover" });
    const scene = hook({ layout: "hero-center", media: m });
    const [failure] = overlay(checkHookMediaQuality(m, { scene }));
    expect(failure).toBeTruthy();
    expect(failure.detail).toContain("hero-center");
  });

  it("fails hero-center + contain still — the hero block still covers its middle", () => {
    const m = media();
    const scene = hook({ layout: "hero-center", media: m });
    expect(overlay(checkHookMediaQuality(m, { scene }))).toHaveLength(1);
  });

  it("fails a card-mode still — the card spans the same rows as the copy", () => {
    const m = media({ mode: "card" });
    const scene = hook({ layout: "hero-center", media: m });
    expect(overlay(checkHookMediaQuality(m, { scene }))).toHaveLength(1);
  });

  it("fails fullscreen even on a declared media-led hook — dispatch bypasses the layout", () => {
    const m = media({ mode: "fullscreen" });
    const scene = hook({ media: m });
    const [failure] = overlay(checkHookMediaQuality(m, { scene }));
    expect(failure).toBeTruthy();
    expect(failure.detail).toContain("fullscreen");
  });

  it("fails a fullscreen binding even without evidence — ShortVideo paints it before the role gate", () => {
    const m = media({ mode: "fullscreen" });
    const scene = hook({ mediaRole: "background", media: m });
    const [failure] = overlay(checkHookMediaQuality(m, { scene }));
    expect(failure).toBeTruthy();
    expect(failure.detail).toContain("fullscreen");
  });

  it("ignores a picture the hook renderer drops (non-evidence)", () => {
    const m = media({ fit: "cover" });
    const scene = hook({ layout: "hero-center", mediaRole: "background", media: m });
    expect(overlay(checkHookMediaQuality(m, { scene }))).toEqual([]);
  });

  it("surfaces as a preflight FAIL through checkHookMediaContract", () => {
    const m = media({ fit: "cover" });
    const results = checkHookMediaContract([hook({ layout: "hero-center", media: m })]);
    const failure = results.find((r) => r.level === "fail" && r.check === "Hook media overlay");
    expect(failure).toBeTruthy();
    expect(failure.fix).toContain('layout:"media-led"');
  });

  it("leaves a text-only hook alone", () => {
    const results = checkHookMediaContract([hook({ media: null })]);
    expect(results.filter((r) => r.check === "Hook media overlay")).toEqual([]);
  });
});

describe("native candle hooks stay inside the same gate (#1661 review)", () => {
  const candle = (patch = {}) =>
    hook({
      info: { relationship: "change-over-time", chart: "candle" },
      ...patch,
    });

  it("passes the one blessed shape — media-led, no raster", () => {
    const results = checkHookMediaContract([candle()]);
    expect(results.filter((r) => r.level === "fail")).toEqual([]);
    expect(results.some((r) => r.detail.includes("native candle chart"))).toBe(true);
  });

  it("fails a candle hook whose layout was edited away — the chart renders nowhere", () => {
    const results = checkHookMediaContract([candle({ layout: "hero-center" })]);
    const failure = results.find((r) => r.level === "fail");
    expect(failure).toBeTruthy();
    expect(failure.detail).toContain('layout:"media-led"');
  });

  it("fails a stale fullscreen binding — the raster wins the dispatch before the chart", () => {
    const m = media({ mode: "fullscreen" });
    const results = checkHookMediaContract([candle({ media: m })]);
    const failure = results.find((r) => r.check === "Hook media overlay" && r.level === "fail");
    expect(failure).toBeTruthy();
    expect(failure.detail).toContain("fullscreen");
  });

  it("keeps the stale-raster warning when a non-fullscreen file is bound", () => {
    const results = checkHookMediaContract([candle({ media: media() })]);
    expect(results.filter((r) => r.level === "fail")).toEqual([]);
    expect(results.some((r) => r.level === "warn" && r.detail.includes("renders instead"))).toBe(
      true,
    );
  });
});
