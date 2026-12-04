import { describe, it, expect } from "vitest";
import {
  actionForRisk,
  assessTextEvidence,
  auditTextFrames,
  classifyScriptLanguage,
  countScripts,
  mergeLanguage,
  mergeTextPolicy,
  rewriteCatalogLanguage,
  summarizeTextAudit,
} from "../lib/vertical-text-audit.mjs";

function frame(text, { areaShare = 0, ok = true, backend = "fake" } = {}) {
  return {
    file: `/tmp/${Math.random().toString(36).slice(2)}.jpg`,
    at: 1,
    ocr: {
      ok,
      backend,
      text,
      lines: text ? text.split("\n").map((line) => ({ text: line, confidence: 1 })) : [],
      confidence: text ? 1 : null,
      areaShare,
      error: ok ? null : "ocr failed",
    },
  };
}

const caption = "where extreme weather caused a blackout";

describe("script and language classification", () => {
  it("separates Latin, Han and empty text", () => {
    expect(classifyScriptLanguage(countScripts("Hello world"))).toBe("en");
    expect(classifyScriptLanguage(countScripts("机器人打工"))).toBe("zh");
    expect(classifyScriptLanguage(countScripts("Robot 机器人"))).toBe("mixed");
    expect(classifyScriptLanguage(countScripts(""))).toBe("none");
  });

  it("treats Latin plus another non-Han script as mixed", () => {
    expect(classifyScriptLanguage(countScripts("Robot مرحبا"))).toBe("mixed");
  });

  it("merges OCR and VLM language without picking a winner", () => {
    expect(mergeLanguage("en", "zh")).toBe("mixed");
    expect(mergeLanguage("none", "zh")).toBe("zh");
    expect(mergeLanguage("en", null)).toBe("en");
    expect(mergeLanguage("none", "none")).toBe("none");
  });
});

describe("risk assessment", () => {
  it("keeps a short logo as low risk", () => {
    const result = assessTextEvidence({ frames: [frame("OSMO"), frame("OSMO"), frame("OSMO")] });
    expect(result.on_screen_language).toBe("en");
    expect(result.text_risk).toBe("low");
    expect(result.action).toBe("allow");
  });

  it("marks three frames of burned-in captions as medium", () => {
    const result = assessTextEvidence({
      frames: [frame(caption), frame(caption), frame(caption)],
    });
    expect(result.text_risk).toBe("medium");
    expect(result.reasons).toContain("burned_in_captions");
    expect(result.action).toBe("allow");
  });

  it("marks a dense conference card as high", () => {
    const result = assessTextEvidence({
      frames: [
        frame("x".repeat(200), { areaShare: 0.2 }),
        frame("x".repeat(200), { areaShare: 0.2 }),
      ],
    });
    expect(result.text_risk).toBe("high");
    expect(result.signals.caption_area_share).toBe(0.2);
  });

  it("treats Chinese residue in an English clip as high", () => {
    const result = assessTextEvidence({
      frames: [frame("Robot 机器人打工"), frame("Robot 机器人打工")],
    });
    expect(result.on_screen_language).toBe("mixed");
    expect(result.text_risk).toBe("high");
    expect(result.reasons).toContain("chinese_residue");
  });

  it("keeps a single Chinese glyph at medium", () => {
    const result = assessTextEvidence({ frames: [frame("Robot 器")] });
    expect(result.on_screen_language).toBe("mixed");
    expect(result.text_risk).toBe("medium");
  });

  it("keeps a lone VLM ad flag at medium without a lexical term", () => {
    const result = assessTextEvidence({
      frames: [frame("AGIBOT PARTNER CONFERENCE 2026")],
      vlm: { ok: true, transcription: "AGIBOT PARTNER CONFERENCE", language: "en", ad_copy: "yes" },
    });
    expect(result.text_risk).toBe("medium");
    expect(result.signals.vlm_ad_copy).toBe("yes");
  });

  it("ignores a VLM placeholder transcription and its language guess", () => {
    const result = assessTextEvidence({
      frames: [frame("")],
      vlm: {
        ok: true,
        transcription: "...",
        language: "zh",
        burned_in_captions: "no",
        ad_copy: "no",
      },
    });
    expect(result.on_screen_language).toBe("none");
    expect(result.text_risk).toBe("none");
    expect(result.signals.vlm_language).toBeNull();
  });

  it("escalates promotional calls to action", () => {
    const result = assessTextEvidence({ frames: [frame("Link in bio — shop now")] });
    expect(result.text_risk).toBe("high");
    expect(result.reasons).toContain("promo_copy");
    expect(result.signals.promo_terms).toContain("link in bio");
  });
});

describe("policy actions", () => {
  it("flag mode downgrades a configured reject to review", () => {
    const policy = mergeTextPolicy({ actions: { high: "reject" } });
    expect(policy.mode).toBe("flag");
    expect(actionForRisk("high", policy)).toBe("review");
  });

  it("enforce mode applies the configured reject", () => {
    const policy = mergeTextPolicy({ mode: "enforce", actions: { high: "reject" } });
    expect(actionForRisk("high", policy)).toBe("reject");
  });

  it("rejects unknown policy keys instead of silently ignoring a typo", () => {
    expect(() => mergeTextPolicy({ caption: {} })).toThrow(/unknown key/);
    expect(() => mergeTextPolicy({ mode: "block" })).toThrow(/unknown mode/);
  });
});

describe("auditTextFrames", () => {
  it("returns unknown when every OCR call fails", async () => {
    const result = await auditTextFrames({
      frames: [{ file: "/tmp/a.jpg", at: 1 }],
      ocrFrame: async () => ({ ok: false, backend: "none", error: "unavailable" }),
    });
    expect(result.status).toBe("unavailable");
    expect(result.on_screen_language).toBe("unknown");
    expect(result.text_risk).toBe("unknown");
    expect(result.action).toBe("unknown");
  });

  it("lets VLM recover a Chinese caption that OCR missed", async () => {
    const policy = mergeTextPolicy({ vlm: { enabled: true, framesPerClip: 1 } });
    const result = await auditTextFrames({
      frames: [{ file: "/tmp/a.jpg", at: 1 }],
      policy,
      ocrFrame: async () => ({ ok: true, backend: "fake", text: "", lines: [], areaShare: 0 }),
      vlmFrame: async () => ({
        ok: true,
        engine: "qwen3-vl-moe",
        transcription: "机器人打工",
        language: "zh",
        burned_in_captions: "yes",
        ad_copy: "no",
      }),
    });
    expect(result.on_screen_language).toBe("zh");
    expect(result.text_risk).toBe("high");
    expect(result.audit.vlm_engine).toBe("qwen3-vl-moe");
  });
});

describe("catalog language rewrite", () => {
  it("only rewrites on_screen_language inside the matching vertical block", () => {
    const text = [
      "# --- vertical pool: agibot/vid1 (2026-12-04) ---",
      "- file: assets/vertical/agibot/vid1/clip.mp4",
      "  on_screen_language: unknown",
      "# --- vertical pool: agibot/vid2 (2026-12-04) ---",
      "- file: assets/vertical/agibot/vid2/clip.mp4",
      "  on_screen_language: unknown",
    ].join("\n");
    const updated = rewriteCatalogLanguage(text, new Map([["agibot:vid1", "mixed"]]));
    expect(updated).toContain("  on_screen_language: mixed");
    expect(updated.match(/on_screen_language: unknown/g)).toHaveLength(1);
  });
});

describe("distribution", () => {
  it("counts language, risk and actions", () => {
    const summary = summarizeTextAudit([
      { on_screen_language: "en", text_risk: "low", text_policy_action: "allow" },
      { on_screen_language: "mixed", text_risk: "high", text_policy_action: "review" },
      { on_screen_language: "unknown", text_risk: "unknown" },
    ]);
    expect(summary.total).toBe(3);
    expect(summary.languages).toMatchObject({ en: 1, mixed: 1, unknown: 1 });
    expect(summary.risks).toMatchObject({ low: 1, high: 1, unknown: 1 });
    expect(summary.unknownRisk).toBe(1);
  });
});
