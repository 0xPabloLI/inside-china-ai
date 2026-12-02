/**
 * Tests for the text-layer translation contract (2026-12-02).
 *
 * Pure matching/auditing only — the browser half is covered by the real-data
 * smoke run in the delivery record.
 */
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { afterEach, describe, expect, it } from "vitest";
import {
  auditProperNouns,
  auditTranslatedText,
  loadTranslationDocument,
  normalizeTranslationDocument,
  planTranslationReplacements,
  replacePreservingWhitespace,
  translationFingerprint,
} from "../lib/page-translation.mjs";

const doc = (over = {}) => ({
  version: 1,
  sourceUrl: "https://www.qbitai.com/2026/12/514133.html",
  sourceLang: "zh-CN",
  targetLang: "en",
  translator: "agent:doubao",
  translatedAt: "2026-12-02T20:00:00+08:00",
  glossary: [
    {
      source: "量子位",
      target: "Quantum Bit",
      evidence: "https://www.qbitai.com/",
    },
  ],
  segments: [
    {
      source: "把GPT-6.2级视觉能力塞进0.5B模型！",
      target: "Packing GPT-6.2-level vision into a 0.5B model!",
    },
  ],
  ...over,
});

const workspace = () => mkdtempSync(join(tmpdir(), "page-translation-"));

let cleanup = null;
afterEach(() => {
  if (cleanup) rmSync(cleanup, { recursive: true, force: true });
  cleanup = null;
});

describe("normalizeTranslationDocument", () => {
  it("normalizes the source URL and defaults occurrences to one", () => {
    const normalized = normalizeTranslationDocument(doc());
    expect(normalized.sourceUrl).toBe("https://www.qbitai.com/2026/12/514133.html");
    expect(normalized.segments[0]).toMatchObject({
      sourceNormalized: "把GPT-6.2级视觉能力塞进0.5B模型！",
      occurrences: 1,
    });
    expect(normalized.selector).toBeNull();
    expect(normalized.typography).toBe("site");
  });

  it("keeps the optional selector so a translation cannot be reused on another element", () => {
    const normalized = normalizeTranslationDocument(doc({ selector: ".article h1" }));
    expect(normalized.selector).toBe(".article h1");
  });

  it("allows a Latin typeface override for an English view", () => {
    const normalized = normalizeTranslationDocument(doc({ typography: "latin" }));
    expect(normalized.typography).toBe("latin");
  });

  it("rejects an unknown typography instead of silently using the site font", () => {
    expect(() => normalizeTranslationDocument(doc({ typography: "comic" }))).toThrow(
      /typography must be "site" or "latin"/,
    );
  });

  it("rejects unknown top-level fields instead of silently ignoring a bypass", () => {
    expect(() => normalizeTranslationDocument(doc({ maxCjkRatio: 1 }))).toThrow(
      /unknown field\(s\): maxCjkRatio/,
    );
  });

  it("rejects a translatedAt that is not an ISO timestamp", () => {
    expect(() => normalizeTranslationDocument(doc({ translatedAt: "2026-12-02" }))).toThrow(
      /translatedAt must be an ISO timestamp/,
    );
  });

  it("rejects a document without version 1", () => {
    expect(() => normalizeTranslationDocument(doc({ version: 2 }))).toThrow(/version must be 1/);
  });

  it("rejects a sourceUrl that is not http(s)", () => {
    expect(() => normalizeTranslationDocument(doc({ sourceUrl: "file:///tmp/x" }))).toThrow(
      /sourceUrl must be an http\(s\) URL/,
    );
  });

  it("rejects a document with no segments", () => {
    expect(() => normalizeTranslationDocument(doc({ segments: [] }))).toThrow(
      /segments must be a non-empty array/,
    );
  });

  it("rejects segments that collide after whitespace normalization", () => {
    expect(() =>
      normalizeTranslationDocument(
        doc({
          segments: [
            { source: "百度    开源", target: "Baidu open source" },
            { source: "百度 开源", target: "Baidu open-sources" },
          ],
        }),
      ),
    ).toThrow(/segments repeat source/);
  });

  it("rejects an unresolved placeholder in a target", () => {
    expect(() =>
      normalizeTranslationDocument(doc({ segments: [{ source: "量子位", target: "⟦TERM_1⟧" }] })),
    ).toThrow(/unresolved placeholder/);
  });

  it("rejects a non-positive occurrence count", () => {
    expect(() =>
      normalizeTranslationDocument(
        doc({ segments: [{ source: "量子位", target: "Quantum Bit", occurrences: 0 }] }),
      ),
    ).toThrow(/occurrences must be a positive integer/);
  });

  it("requires evidence for every glossary term", () => {
    expect(() =>
      normalizeTranslationDocument(
        doc({ glossary: [{ source: "量子位", target: "Quantum Bit" }] }),
      ),
    ).toThrow(/glossary\[0\]\.evidence/);
  });

  it("rejects duplicate glossary sources", () => {
    expect(() =>
      normalizeTranslationDocument(
        doc({
          glossary: [
            { source: "量子位", target: "Quantum Bit", evidence: "https://a.example" },
            { source: "量子位", target: "QbitAI", evidence: "https://b.example" },
          ],
        }),
      ),
    ).toThrow(/glossary repeats source/);
  });

  it("rejects a segment that drifts from the verified glossary term", () => {
    expect(() =>
      normalizeTranslationDocument(
        doc({
          glossary: [{ source: "量子位", target: "QbitAI", evidence: "https://www.qbitai.com/" }],
          segments: [{ source: "量子位报道", target: "Quantum Bit reports" }],
        }),
      ),
    ).toThrow(/does not use the glossary term "QbitAI"/);
  });

  it("accepts a segment that uses the verified glossary term", () => {
    const normalized = normalizeTranslationDocument(
      doc({
        glossary: [{ source: "量子位", target: "QbitAI", evidence: "https://www.qbitai.com/" }],
        segments: [{ source: "量子位报道", target: "QbitAI reports" }],
      }),
    );
    expect(normalized.segments[0].target).toBe("QbitAI reports");
  });
});

describe("replacePreservingWhitespace", () => {
  it("keeps leading and trailing whitespace around the translated text", () => {
    expect(replacePreservingWhitespace("\n  中文  \n", "English")).toBe("\n  English  \n");
  });
});

describe("planTranslationReplacements", () => {
  it("matches collapsed whitespace and preserves the node's spacing", () => {
    const plan = planTranslationReplacements(
      ["  把GPT-6.2级视觉能力塞进0.5B模型！\n"],
      normalizeTranslationDocument(doc()).segments,
    );
    expect(plan.errors).toEqual([]);
    expect(plan.replacements).toEqual([
      { index: 0, value: "  Packing GPT-6.2-level vision into a 0.5B model!\n" },
    ]);
  });

  it("fails when the page no longer contains the source text", () => {
    const plan = planTranslationReplacements(
      ["页面已经改版"],
      normalizeTranslationDocument(doc()).segments,
    );
    expect(plan.errors).toHaveLength(1);
    expect(plan.errors[0]).toMatch(/matched 0 text node\(s\), expected 1/);
  });

  it("fails when the declared occurrence count no longer matches", () => {
    const translation = normalizeTranslationDocument(
      doc({ segments: [{ source: "量子位", target: "Quantum Bit" }] }),
    );
    const plan = planTranslationReplacements(["量子位", "量子位"], translation.segments);
    expect(plan.errors[0]).toMatch(/matched 2 text node\(s\), expected 1/);
  });

  it("replaces every occurrence when the document declares them", () => {
    const translation = normalizeTranslationDocument(
      doc({ segments: [{ source: "量子位", target: "Quantum Bit", occurrences: 2 }] }),
    );
    const plan = planTranslationReplacements(["量子位", "other", "量子位"], translation.segments);
    expect(plan.errors).toEqual([]);
    expect(plan.replacements.map((item) => item.index)).toEqual([0, 2]);
  });
});

describe("auditTranslatedText", () => {
  const segments = normalizeTranslationDocument(doc()).segments;

  it("passes fully English text that keeps the numbers", () => {
    const audit = auditTranslatedText("Packing GPT-6.2-level vision into a 0.5B model!", segments);
    expect(audit.ok).toBe(true);
    expect(audit.cjkRatio).toBe(0);
  });

  it("fails when untranslated Chinese remains", () => {
    const audit = auditTranslatedText(
      "Packing GPT-6.2-level vision into a 0.5B model! 百度开源",
      segments,
    );
    expect(audit.ok).toBe(false);
    expect(audit.errors.join(" ")).toMatch(/still contains \d+ CJK character/);
  });

  it("fails when a quantity is dropped", () => {
    const audit = auditTranslatedText("Packing GPT vision into a small model!", segments);
    expect(audit.ok).toBe(false);
    expect(audit.errors.join(" ")).toMatch(/drops number\(s\) from .*6\.2, 0\.5/);
  });

  it("fails on unresolved placeholder residue", () => {
    const audit = auditTranslatedText("Packing ⟦TERM_1⟧ into a 0.5B model!", segments);
    expect(audit.ok).toBe(false);
    expect(audit.errors.join(" ")).toMatch(/unresolved placeholder/);
  });
});

describe("auditProperNouns", () => {
  it("flags the fabricated product name from the Google-mirror sample", () => {
    const normalized = normalizeTranslationDocument(doc());
    expect(
      auditProperNouns("Baidu's new open-source project, Volume, has gone viral!", normalized),
    ).toEqual(["Volume"]);
  });

  it("allows names present in the source text", () => {
    const normalized = normalizeTranslationDocument(doc());
    expect(auditProperNouns("Packing GPT-6.2-level vision into a 0.5B model!", normalized)).toEqual(
      [],
    );
  });

  it("requires a glossary entry for a legitimate name used mid-sentence", () => {
    const normalized = normalizeTranslationDocument(doc());
    expect(
      auditProperNouns("Packing GPT-6.2-level vision by Baidu into a small model", normalized),
    ).toEqual(["Baidu"]);
  });

  it("accepts the verified glossary spelling of that name", () => {
    const normalized = normalizeTranslationDocument(
      doc({
        glossary: [{ source: "百度", target: "Baidu", evidence: "https://www.baidu.com/" }],
        segments: [{ source: "百度开源新作", target: "Baidu's open-source newcomer" }],
      }),
    );
    expect(
      auditProperNouns("An open-source newcomer called Baidu is shipping models", normalized),
    ).toEqual([]);
  });

  it("treats each block-level line as a new sentence", () => {
    expect(
      auditProperNouns("First line of the summary\nSecond line of the body\nThird line here", {
        segments: [],
        glossary: [],
      }),
    ).toEqual([]);
  });

  it("does not treat a colon label as a proper noun", () => {
    const normalized = normalizeTranslationDocument(
      doc({
        glossary: [{ source: "量子位", target: "QbitAI", evidence: "https://www.qbitai.com/" }],
        segments: [{ source: "量子位", target: "QbitAI" }],
      }),
    );
    expect(auditProperNouns("Yishui 2026-12-01 17:25:58 Source: QbitAI", normalized)).toEqual([]);
  });
});

describe("translationFingerprint", () => {
  it("is stable for the same document and changes when a target changes", () => {
    const first = normalizeTranslationDocument(doc());
    const second = normalizeTranslationDocument(doc());
    expect(translationFingerprint(first)).toBe(translationFingerprint(second));

    const edited = normalizeTranslationDocument(
      doc({
        segments: [{ source: "把GPT-6.2级视觉能力塞进0.5B模型！", target: "Different wording" }],
      }),
    );
    expect(translationFingerprint(edited)).not.toBe(translationFingerprint(first));
  });
});

describe("loadTranslationDocument", () => {
  it("reads a document inside the pack", () => {
    const root = workspace();
    cleanup = root;
    writeFileSync(join(root, "scene-3.json"), JSON.stringify(doc()), "utf8");
    expect(loadTranslationDocument(root, "scene-3.json").targetLang).toBe("en");
  });

  it("refuses a path that escapes the pack", () => {
    const root = workspace();
    cleanup = root;
    expect(() => loadTranslationDocument(root, "../outside.json")).toThrow(/outside/);
  });

  it("names the missing file", () => {
    const root = workspace();
    cleanup = root;
    expect(() => loadTranslationDocument(root, "missing.json")).toThrow(/does not exist/);
  });
});
