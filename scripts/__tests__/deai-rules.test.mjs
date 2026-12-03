import { describe, expect, it } from "vitest";
import {
  AI_VOCABULARY,
  ARTICLE_CONTEXTUAL_TERMS,
  DASH_PATTERN,
  EM_DASH_LIMIT,
  emDashDensity,
  proseForDensity,
  scanDeAi,
} from "../lib/deai-rules.mjs";
import { AI_BLACKLIST } from "../short-video/lib/tiktok-rules.mjs";

describe("shared de-AI rules", () => {
  it("uses one vocabulary list for articles and voice", () => {
    expect(AI_BLACKLIST).toBe(AI_VOCABULARY);
    expect(AI_BLACKLIST.length).toBeGreaterThanOrEqual(40);
    for (const word of ["leverage", "utilize", "delve", "seamless", "robust", "journey"]) {
      expect(AI_BLACKLIST).toContain(word);
    }
  });

  it("flags AI vocabulary as a blocker", () => {
    const findings = scanDeAi("We leverage the platform to unlock growth.", { profile: "article" });
    const vocab = findings.filter((finding) => finding.id === "DEAI_VOCAB");
    expect(vocab.length).toBeGreaterThanOrEqual(2);
    expect(vocab.map((finding) => finding.evidence)).toEqual(
      expect.arrayContaining(["leverage", "unlock"]),
    );
    expect(vocab.every((finding) => finding.severity === "blocker")).toBe(true);
  });

  it("flags chatbot residue as a blocker", () => {
    const findings = scanDeAi("Let's dive in. I hope this helps.", { profile: "article" });
    const chatbot = findings.filter((finding) => finding.id === "DEAI_CHATBOT");
    expect(chatbot.length).toBeGreaterThanOrEqual(2);
    expect(chatbot.every((finding) => finding.severity === "blocker")).toBe(true);
  });

  it("flags content-level patterns as warnings in article mode", () => {
    const findings = scanDeAi("This is a testament to a pivotal moment.", {
      profile: "article",
    });
    const patterns = findings.filter((finding) => finding.id === "DEAI_CONTENT_PATTERN");
    expect(patterns.length).toBeGreaterThanOrEqual(2);
    expect(patterns.every((finding) => finding.severity === "warning")).toBe(true);
  });

  it("leaves concrete prose alone", () => {
    const text =
      "The factory opened in 1899. Two hundred workers built ships there. " +
      "A crane still stands at the north gate.";
    expect(scanDeAi(text, { profile: "article" })).toEqual([]);
  });

  it("keeps domain nouns out of article B8 but blocks them in voice", () => {
    for (const term of ARTICLE_CONTEXTUAL_TERMS) {
      const text = `The ${term} belongs to the product, not the prose.`;
      expect(
        scanDeAi(text, { profile: "article" }).filter((finding) => finding.id === "DEAI_VOCAB"),
      ).toEqual([]);
      expect(
        scanDeAi(text, { profile: "voice" }).filter((finding) => finding.id === "DEAI_VOCAB"),
      ).not.toEqual([]);
    }
  });

  it("warns on the clichéd use of a contextual term", () => {
    const findings = scanDeAi("Teams harness the power of a rich ecosystem.", {
      profile: "article",
    });
    const warnings = findings.filter((finding) => finding.id === "DEAI_CONTENT_PATTERN");
    expect(warnings.map((warning) => warning.evidence)).toEqual(
      expect.arrayContaining(["harness the power", "rich ecosystem"]),
    );
  });

  it("warns on a shallow -ing analysis chain", () => {
    const findings = scanDeAi(
      "This is symbolizing a new era, reflecting years of work, and showcasing progress.",
      { profile: "article" },
    );
    expect(
      findings.some(
        (finding) =>
          finding.id === "DEAI_CONTENT_PATTERN" &&
          finding.message.includes("Shallow -ing analysis chain"),
      ),
    ).toBe(true);
  });

  it("does not scan direct quotations or code in article mode", () => {
    const text =
      'The report says "we will leverage the platform."\n\n' +
      "```\nlet's dive in\n```\n\n" +
      "The factory opened in 1899.";
    expect(scanDeAi(text, { profile: "article" })).toEqual([]);
  });

  it("exempts quoted speech that wraps across lines in article mode", () => {
    const straight = 'He said "we plan to\nleverage the data" before leaving.';
    const curly = "He said “we plan to\nleverage the data” before leaving.";
    expect(scanDeAi(straight, { profile: "article" })).toEqual([]);
    expect(scanDeAi(curly, { profile: "article" })).toEqual([]);
  });

  it("scans quotations in voice mode because the speaker says them", () => {
    const text = 'The report says "we will leverage the platform."';
    expect(
      scanDeAi(text, { profile: "voice" }).filter((finding) => finding.id === "DEAI_VOCAB"),
    ).not.toEqual([]);
    expect(emDashDensity('He said "a — b."', { keepQuotes: true }).count).toBe(1);
    expect(emDashDensity('He said "a — b."').count).toBe(0);
  });

  it("matches curly apostrophes in shared vocabulary entries", () => {
    for (const profile of ["article", "voice"]) {
      expect(
        scanDeAi("What’s up everyone.", { profile }).filter(
          (finding) => finding.id === "DEAI_VOCAB",
        ),
      ).not.toEqual([]);
      expect(
        scanDeAi("It’s not just a phone; it’s a platform.", { profile }).filter(
          (finding) => finding.id === "DEAI_VOCAB",
        ),
      ).not.toEqual([]);
    }
  });

  it("uses the pipeline's substring semantics for voice phrases", () => {
    const text = "Let me dive into the data.";
    expect(
      scanDeAi(text, { profile: "voice" }).filter((finding) => finding.id === "DEAI_VOCAB"),
    ).not.toEqual([]);
    expect(
      scanDeAi(text, { profile: "article" }).filter((finding) => finding.id === "DEAI_VOCAB"),
    ).toEqual([]);
  });

  it("reports residue phrases once, as chatbot findings", () => {
    const findings = scanDeAi("I hope this helps. As of my last update, I cannot browse.", {
      profile: "article",
    });
    expect(findings.filter((finding) => finding.id === "DEAI_CHATBOT")).toHaveLength(3);
    expect(findings.filter((finding) => finding.id === "DEAI_VOCAB")).toEqual([]);
  });

  it("counts every dash in prose, not just the first", () => {
    const text = "A — B — C — D.\n\n## Sources\n\nMedia — Title";
    expect(emDashDensity(text).count).toBe(3);
    expect(proseForDensity(text)).not.toContain("Media");
  });

  it("does not count a numeric range as a decorative dash", () => {
    const text = "The range was 5—10 units. The result was clear — and fast.";
    expect(emDashDensity(text).count).toBe(1);
  });

  it("exempts tables, quotes, headings, and code from density", () => {
    const text = [
      "# Heading — not prose",
      "| A | B — C |",
      "> A quote — with a dash",
      "---",
      "```",
      "code — dash",
      "```",
      "One sentence — two dashes — here.",
    ].join("\n");
    expect(emDashDensity(text).count).toBe(2);
  });

  it("makes a dash a blocker for voice and a warning for articles", () => {
    expect(EM_DASH_LIMIT).toBe(3);
    const text = "The result was clear — and fast.";
    expect(scanDeAi(text, { profile: "voice" }).find((f) => f.id === "DEAI_EMDASH").severity).toBe(
      "blocker",
    );
    expect(
      scanDeAi(text, { profile: "article" }).find((f) => f.id === "DEAI_EMDASH").severity,
    ).toBe("warning");
  });

  it("keeps the shared dash pattern non-global for .test() consumers", () => {
    expect(DASH_PATTERN.global).toBe(false);
    expect(DASH_PATTERN.test("a — b")).toBe(true);
    expect(DASH_PATTERN.test("a - b")).toBe(false);
  });
});
