import { describe, it, expect } from "vitest";
import { checkMediaLanguageContract } from "../lib/media-language.mjs";
import { runAllSceneDataChecks } from "../lib/scene-rules.mjs";

const mediaScene = (media, id = 1) => ({
  id,
  visualType: "narrative",
  layout: "media-first",
  voiceover: "A concrete claim.",
  media,
});

const run = (media, meta = null) => checkMediaLanguageContract([mediaScene(media)], { meta });
const failures = (results) => results.filter((r) => r.level === "fail");
const warnings = (results) => results.filter((r) => r.level === "warn");
const text = (results) =>
  results.map((r) => `${r.level}: ${r.check} :: ${r.detail ?? ""}`).join("\n");

describe("media language contract (#1712)", () => {
  it("leaves a legacy scene with no language fields alone", () => {
    expect(run({ type: "image", path: "assets/legacy.jpg" })).toEqual([]);
  });

  it("FAILS a media scene in a new pack when the declaration is missing", () => {
    const results = run({ type: "image", path: "assets/new.jpg" }, { createdAt: "2026-12-03" });
    expect(text(results)).toContain("media language declaration is required");
  });

  it("FAILS provenance-only media in a new pack", () => {
    const results = run(
      {
        type: "image",
        path: "assets/new.png",
        sourceUrl: "https://example.com/source",
        sourceLang: "zh",
      },
      { createdAt: "2026-12-03" },
    );
    expect(text(results)).toContain("media language pair is required");
  });

  it("lets a documented legacy import opt out explicitly", () => {
    const results = run(
      { type: "image", path: "assets/legacy.jpg" },
      { createdAt: "2026-12-03", assetLanguageGate: false },
    );
    expect(results).toEqual([]);
  });

  it("accepts a language-neutral product picture", () => {
    const results = run({
      type: "image",
      path: "assets/product.jpg",
      onScreenLanguage: "none",
      textKind: "product",
      sourceLang: "en",
      sourceUrl: "https://example.com/product",
    });
    expect(failures(results)).toHaveLength(0);
  });

  it("FAILS a Chinese chart in an English pack, even with documentary:true", () => {
    const results = run({
      type: "video",
      path: "assets/chart.mp4",
      onScreenLanguage: "zh",
      textKind: "chart",
      sourceLang: "zh",
      sourceUrl: "https://example.com/chart",
      documentary: true,
      documentaryReason: "It is a chart from the article.",
    });
    expect(failures(results).length).toBeGreaterThan(0);
    expect(text(results)).toContain("documentary:true is not allowed");
    expect(text(results)).toContain("no Chinese chart / UI");
  });

  it("FAILS a Chinese UI video clip in an English pack", () => {
    const results = run({
      type: "video",
      path: "assets/ui.mp4",
      onScreenLanguage: "zh",
      textKind: "ui",
    });
    expect(text(results)).toContain("no Chinese chart / UI");
  });

  it("FAILS a Chinese slide still image even when declared documentary", () => {
    const results = run({
      type: "image",
      path: "assets/stage.jpg",
      onScreenLanguage: "zh",
      textKind: "slide",
      sourceLang: "zh",
      sourceUrl: "https://example.com/event",
      documentary: true,
      documentaryReason: "On-site backdrop; no official English version.",
    });
    expect(text(results)).toContain("no Chinese still text surface");
    expect(text(results)).toContain("documentary exception is limited to video");
  });

  it("FAILS a mixed-language event-photo still image", () => {
    const results = run({
      type: "image",
      path: "assets/stage.jpg",
      onScreenLanguage: "mixed",
      textKind: "event-photo",
      sourceLang: "zh",
      sourceUrl: "https://example.com/event",
    });
    expect(text(results)).toContain("no Chinese still text surface");
  });

  it("WARNs but does not fail a Chinese logo on a product real-object still", () => {
    const results = run({
      type: "image",
      path: "assets/product.jpg",
      onScreenLanguage: "zh",
      textKind: "product",
      sourceLang: "zh",
      sourceUrl: "https://example.com/product",
    });
    expect(failures(results)).toHaveLength(0);
    expect(warnings(results)).toHaveLength(1);
    expect(text(results)).toContain("product real object keeps its Chinese");
    expect(text(results)).toContain("part of the product and stays as-is");
  });

  it("PASSes an English rebuilt chart still", () => {
    const results = run({
      type: "image",
      path: "assets/chart-en.png",
      onScreenLanguage: "en",
      textKind: "chart",
      sourceLang: "en",
      sourceUrl: "https://example.com/chart",
    });
    expect(failures(results)).toHaveLength(0);
    expect(warnings(results)).toHaveLength(0);
  });

  it("WARNs on a Chinese logo in a product real-object video clip", () => {
    const results = run({
      type: "video",
      path: "assets/product.mp4",
      onScreenLanguage: "zh",
      textKind: "product",
      sourceLang: "zh",
    });
    expect(failures(results)).toHaveLength(0);
    expect(warnings(results)).toHaveLength(1);
    expect(text(results)).toContain("product real object keeps its Chinese");
  });

  it("FAILS a Chinese slide video without documentary:true", () => {
    const results = run({
      type: "video",
      path: "assets/stage.mp4",
      onScreenLanguage: "zh",
      textKind: "slide",
    });
    expect(text(results)).toContain("declared documentary exception");
  });

  it("WARNs on a Chinese slide video retained as documentary with a reason", () => {
    const results = run({
      type: "video",
      path: "assets/stage.mp4",
      onScreenLanguage: "zh",
      textKind: "slide",
      sourceLang: "zh",
      sourceUrl: "https://example.com/event",
      documentary: true,
      documentaryReason: "On-site backdrop; no official English version.",
    });
    expect(failures(results)).toHaveLength(0);
    expect(warnings(results)).toHaveLength(1);
    expect(text(results)).toContain("English overlay");
  });

  it("WARNs on a mixed-language documentary event-photo video", () => {
    const results = run({
      type: "video",
      path: "assets/stage.mp4",
      onScreenLanguage: "mixed",
      textKind: "event-photo",
      sourceLang: "zh",
      sourceUrl: "https://example.com/event",
      documentary: true,
      documentaryReason: "Press photo of the Chinese launch backdrop.",
    });
    expect(failures(results)).toHaveLength(0);
    expect(warnings(results)).toHaveLength(1);
  });

  it("FAILS documentary:true without a reason", () => {
    const results = run({
      type: "video",
      path: "assets/stage.mp4",
      onScreenLanguage: "zh",
      textKind: "slide",
      documentary: true,
    });
    expect(text(results)).toContain("documentary true carries a reason");
  });

  it("FAILS documentaryReason without documentary:true", () => {
    const results = run({
      type: "video",
      path: "assets/stage.mp4",
      onScreenLanguage: "zh",
      textKind: "slide",
      documentaryReason: "A reason without the marker.",
    });
    expect(text(results)).toContain("documentaryReason requires documentary:true");
  });

  it("FAILS one half of the onScreenLanguage / textKind pair", () => {
    const onlyLanguage = run({
      type: "image",
      path: "assets/x.png",
      onScreenLanguage: "zh",
    });
    expect(text(onlyLanguage)).toContain("declared together");

    const onlyKind = run({
      type: "image",
      path: "assets/x.png",
      textKind: "chart",
    });
    expect(text(onlyKind)).toContain("declared together");
  });

  it("FAILS textKind:'none' with a non-none language", () => {
    const results = run({
      type: "image",
      path: "assets/x.png",
      onScreenLanguage: "en",
      textKind: "none",
    });
    expect(text(results)).toContain('textKind "none" agrees');
  });

  it("FAILS onScreenLanguage:'none' with a text-bearing kind", () => {
    const results = run({
      type: "image",
      path: "assets/x.png",
      onScreenLanguage: "none",
      textKind: "chart",
    });
    expect(text(results)).toContain('onScreenLanguage "none" agrees');
  });

  it("FAILS unknown enum values instead of silently treating them as neutral", () => {
    const results = run({
      type: "image",
      path: "assets/x.png",
      onScreenLanguage: "cn",
      textKind: "chart",
      sourceLang: "chinese",
    });
    expect(text(results)).toContain("onScreenLanguage is known");
    expect(text(results)).toContain("sourceLang is known");
  });

  it("FAILS a sourceUrl that is not an http(s) URL", () => {
    const results = run({
      type: "image",
      path: "assets/x.png",
      onScreenLanguage: "en",
      textKind: "chart",
      sourceUrl: "example.com/chart",
    });
    expect(text(results)).toContain("sourceUrl is an http(s) URL");
  });

  it("WARNs when a chart came from a Chinese source even if the chart itself is English", () => {
    const results = run({
      type: "image",
      path: "assets/chart-en.png",
      onScreenLanguage: "en",
      textKind: "chart",
      sourceLang: "zh",
      sourceUrl: "https://example.cn/article",
    });
    expect(failures(results)).toHaveLength(0);
    expect(warnings(results).some((r) => r.check.includes("source-ladder-miss"))).toBe(true);
  });

  it("skips the English-only policy when meta.language is zh, but keeps shape validation", () => {
    const zhPack = run(
      {
        type: "image",
        path: "assets/chart.png",
        onScreenLanguage: "zh",
        textKind: "chart",
      },
      { language: "zh" },
    );
    expect(failures(zhPack)).toHaveLength(0);

    const badShape = run(
      {
        type: "image",
        path: "assets/chart.png",
        onScreenLanguage: "cn",
        textKind: "chart",
      },
      { language: "zh" },
    );
    expect(failures(badShape).some((r) => r.check.includes("onScreenLanguage is known"))).toBe(
      true,
    );
  });

  it("is wired into runAllSceneDataChecks so preflight and final verify share it", () => {
    const result = runAllSceneDataChecks(
      [
        mediaScene({
          type: "image",
          path: "assets/chart.png",
          onScreenLanguage: "zh",
          textKind: "chart",
        }),
      ],
      null,
      { meta: { language: "en" } },
    );
    expect(result.fail.some((r) => r.check.includes("Media language contract"))).toBe(true);
  });
});
