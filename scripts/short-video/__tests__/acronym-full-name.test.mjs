import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ACRONYM_STRICT_SINCE, checkAcronymFullName } from "../lib/acronym-full-name.mjs";
import { runAllSceneDataChecks } from "../lib/scene-rules.mjs";

const NEW_PACK = { createdAt: ACRONYM_STRICT_SINCE };
const scene = (id, voiceover, texts = {}) => ({ id, voiceover, texts });
const run = (scenes, meta = NEW_PACK) => checkAcronymFullName(scenes, { meta });
const failures = (results) => results.filter((r) => r.level === "fail");
const summary = (results) =>
  results.map((r) => `${r.level}: ${r.check} :: ${r.detail ?? ""}`).join("\n");

let tempDir;
let previousWordlist;

beforeAll(() => {
  // Deterministic plain-word dictionary for the texts scan; the production
  // path reads the OS dictionary (/usr/share/dict/words on macOS).
  tempDir = mkdtempSync(join(tmpdir(), "acronym-wordlist-"));
  const file = join(tempDir, "words.txt");
  writeFileSync(
    file,
    [
      "nine",
      "defendant",
      "five",
      "from",
      "the",
      "civil",
      "complaint",
      "court",
      "district",
      "island",
      "states",
      "suit",
      "what",
      "alleges",
      "dangerous",
      "public",
      "nuisance",
      "negligence",
      "monitor",
      "disclosure",
      "childrens",
      "online",
      "privacy",
      "protection",
      "act",
      "national",
      "radio",
    ].join("\n"),
  );
  previousWordlist = process.env.SHORT_VIDEO_ACRONYM_WORDLIST;
  process.env.SHORT_VIDEO_ACRONYM_WORDLIST = file;
});

afterAll(() => {
  if (previousWordlist === undefined) delete process.env.SHORT_VIDEO_ACRONYM_WORDLIST;
  else process.env.SHORT_VIDEO_ACRONYM_WORDLIST = previousWordlist;
  rmSync(tempDir, { recursive: true, force: true });
});

describe("acronym full-name gate", () => {
  it("FAILS an unexplained voiceover acronym (the NPR regression)", () => {
    const results = run([
      scene(
        2,
        "NPR reported that the other five defendants are OpenAI, Meta, Anthropic, Google and SpaceX. Most did not respond to NPR.",
      ),
    ]);
    const failed = failures(results);
    expect(failed).toHaveLength(1);
    expect(failed[0].detail).toContain("NPR");
    expect(failed[0].detail).toContain("scene 2 voiceover");
    expect(failed[0].fix).toContain("acronymExemptions");
  });

  it("passes when the first mention carries the full name", () => {
    const results = run([
      scene(
        2,
        "National Public Radio, NPR, reported that the other five defendants are OpenAI, Meta, Anthropic, Google and SpaceX. Most did not respond to NPR.",
      ),
    ]);
    expect(failures(results)).toHaveLength(0);
    expect(summary(results)).toContain("pass");
  });

  it("FAILS when the full name only appears after the acronym's first scene", () => {
    const results = run([
      scene(2, "NPR reported that five companies face the suit."),
      scene(5, "National Public Radio said the complaint was filed on Wednesday."),
    ]);
    const failed = failures(results);
    expect(failed).toHaveLength(1);
    expect(failed[0].detail).toContain("NPR");
    expect(failed[0].detail).toContain("scene 2 voiceover");
  });

  it("passes when the full name appears in an earlier scene", () => {
    const results = run([
      scene(1, "National Public Radio led the report."),
      scene(2, "NPR reported that five companies face the suit."),
    ]);
    expect(failures(results)).toHaveLength(0);
  });

  it("accepts an on-screen expansion in the acronym's first scene", () => {
    const results = run([
      scene(2, "The filing names five companies.", {
        source: "NATIONAL PUBLIC RADIO",
        badge: "NPR",
      }),
    ]);
    const failed = failures(results);
    // NATIONAL PUBLIC RADIO is ordinary title-case copy in ALL CAPS; the
    // all-caps acronym badge still gets its initials matched from the scene.
    expect(failed).toHaveLength(0);
  });

  it("matches expansion initials across joining words (NRTA)", () => {
    const results = run([
      scene(
        3,
        "The National Radio and Television Administration met platforms in Beijing. NRTA said the rules take effect in January.",
      ),
    ]);
    expect(failures(results)).toHaveLength(0);
  });

  it("exempts common abbreviations such as US and AI", () => {
    const results = run([scene(1, "Four US states are suing nine AI companies.")], NEW_PACK);
    expect(failures(results)).toHaveLength(0);
  });

  it("exempts plural forms of exempt abbreviations (GPUs)", () => {
    const results = run([scene(2, "The order covers GPUS and AI chips.")]);
    expect(failures(results)).toHaveLength(0);
  });

  it("does not read inside brand camel-case (OpenAI)", () => {
    const results = run([scene(5, "Hundreds of OpenAI agents escaped testing.")]);
    expect(failures(results)).toHaveLength(0);
  });

  it("lets a pack declare one-off exemptions in meta.acronymExemptions", () => {
    const results = run([scene(6, "Anthropic and the NOMI team declined to comment.")], {
      ...NEW_PACK,
      acronymExemptions: ["NOMI"],
    });
    expect(failures(results)).toHaveLength(0);
  });

  it("flags an all-caps acronym in scene texts when the pack never spells it out", () => {
    const results = run([
      scene(3, "The complaint alleges negligence and violations of a children's privacy law.", {
        result: "COPPA",
      }),
    ]);
    const failed = failures(results);
    expect(failed).toHaveLength(1);
    expect(failed[0].detail).toContain("COPPA");
    expect(failed[0].detail).toContain("scene 3 texts.result");
  });

  it("passes a texts acronym once the voiceover carries the full name", () => {
    const results = run([
      scene(
        3,
        "The complaint alleges negligence and violations of the Children's Online Privacy Protection Act.",
        { result: "COPPA" },
      ),
    ]);
    expect(failures(results)).toHaveLength(0);
  });

  it("does not treat ordinary all-caps display copy as acronyms", () => {
    const results = run(
      [
        scene(2, "Five from the US.", {
          company: "NINE DEFENDANTS",
          result: "FIVE FROM THE US",
          source: "US DISTRICT COURT · RHODE ISLAND",
        }),
      ],
      {
        ...NEW_PACK,
        storySpine: { phenomenon: "Rhode Island, Kentucky and New Mexico filed the suit." },
        acronymExemptions: ["RHODE"],
      },
    );
    expect(failures(results)).toHaveLength(0);
  });

  it("requires an explicit exemption for all-caps proper names instead of accepting keyEntities silently", () => {
    const blocked = run([scene(2, "The filing names five companies.", { company: "OPENAI" })], {
      ...NEW_PACK,
      keyEntities: { companies: ["openai"] },
    });
    expect(failures(blocked).map((r) => r.detail)).toEqual([expect.stringContaining("OPENAI")]);

    const allowed = run([scene(2, "The filing names five companies.", { company: "OPENAI" })], {
      ...NEW_PACK,
      keyEntities: { companies: ["openai"] },
      acronymExemptions: ["OPENAI"],
    });
    expect(failures(allowed)).toHaveLength(0);
  });

  it("does not let keyEntities hide an unexplained acronym such as CNNIC", () => {
    const results = run(
      [scene(1, "More than half of China uses generative AI. CNNIC counts 711 million users.")],
      {
        ...NEW_PACK,
        keyEntities: { companies: ["cnnic"] },
      },
    );
    const failed = failures(results);
    expect(failed).toHaveLength(1);
    expect(failed[0].detail).toContain("CNNIC");
    expect(failed[0].fix).toContain("acronymFullNames");
  });

  it("keeps packs created 12/18–12/25 on the earlier lenient path (no retroactive failures)", () => {
    const legacyGoverned = {
      ...NEW_PACK,
      createdAt: "2026-12-19",
      keyEntities: { companies: ["openai"] },
    };
    const results = run(
      [scene(2, "The filing names five companies.", { company: "OPENAI" })],
      legacyGoverned,
    );
    expect(failures(results)).toHaveLength(0);
  });

  it("reads dotted initialisms (U.S. exempt, N.R.T.A. enforced)", () => {
    const exempt = run([scene(1, "The U.S. filed the suit.")]);
    expect(failures(exempt)).toHaveLength(0);
    const flagged = run([scene(1, "The N.R.T.A. met platforms.")]);
    expect(failures(flagged)[0]?.detail).toContain("NRTA");
  });

  it("skips legacy packs created before the cutover (no retroactive noise)", () => {
    const results = run([scene(2, "NPR reported five companies face the suit.")], {
      createdAt: "2026-12-17",
    });
    expect(results).toEqual([]);
  });

  it("enforces a legacy pack that opts in with meta.acronymFullNameGate: true", () => {
    const results = run([scene(2, "NPR reported five companies face the suit.")], {
      createdAt: "2026-12-17",
      acronymFullNameGate: true,
    });
    expect(failures(results)).toHaveLength(1);
  });

  it("lets an imported pack opt out with meta.acronymFullNameGate: false", () => {
    const results = run([scene(2, "NPR reported five companies face the suit.")], {
      createdAt: NEW_PACK.createdAt,
      acronymFullNameGate: false,
    });
    expect(results).toEqual([]);
  });

  it("is wired into runAllSceneDataChecks so preflight and final verify share it", () => {
    const result = runAllSceneDataChecks(
      [scene(2, "NPR reported five companies face the suit.")],
      null,
      { meta: NEW_PACK },
    );
    expect(result.fail.some((r) => r.check.includes("Acronyms spelled out"))).toBe(true);
  });

  it("enforces a declared official full name when the initials do not match (CNNIC)", () => {
    const meta = {
      ...NEW_PACK,
      keyEntities: { companies: ["cnnic"] },
      acronymExemptions: ["CNNIC"],
      acronymFullNames: { CNNIC: "China Internet Network Information Center" },
    };
    const missing = run(
      [scene(1, "More than half of China uses generative AI. CNNIC counts 711 million users.")],
      meta,
    );
    const failed = failures(missing);
    expect(failed).toHaveLength(1);
    expect(failed[0].detail).toContain("CNNIC");
    expect(failed[0].detail).toContain("China Internet Network Information Center");

    const explained = run(
      [
        scene(
          1,
          "More than half of China uses generative AI. The China Internet Network Information Center counts 711 million users.",
        ),
        scene(2, "CNNIC also reported total netizens."),
      ],
      meta,
    );
    expect(failures(explained)).toHaveLength(0);
  });

  it("still requires the declared expansion to be a full contiguous name", () => {
    const meta = {
      ...NEW_PACK,
      acronymFullNames: { CNNIC: "China Internet Network Information Center" },
    };
    const partial = run(
      [scene(1, "CNNIC counts 711 million users. The information center is in Beijing.")],
      meta,
    );
    expect(failures(partial)).toHaveLength(1);
  });

  it("warns and reports honest coverage when no wordlist exists to scan on-screen texts", () => {
    const saved = process.env.SHORT_VIDEO_ACRONYM_WORDLIST;
    process.env.SHORT_VIDEO_ACRONYM_WORDLIST = join(tempDir, "missing-wordlist.txt");
    try {
      const results = run([scene(1, "Plain sentence here.", { banner: "COPPA VIOLATION FOUND" })]);
      expect(failures(results)).toHaveLength(0);
      const warnRow = results.find((r) => r.level === "warn");
      expect(warnRow?.check).toContain("on-screen texts scan skipped");
      expect(warnRow?.detail).toContain("SHORT_VIDEO_ACRONYM_WORDLIST");
      const passRow = results.find((r) => r.level === "pass");
      expect(passRow?.detail).toContain("voiceover");
      expect(passRow?.detail).toContain("on-screen texts scan skipped");
      expect(passRow?.detail).not.toContain("voiceover or on-screen text");

      const voiceFail = run([scene(2, "NPR reported five companies face the suit.")]);
      expect(failures(voiceFail).map((r) => r.detail)).toEqual([expect.stringContaining("NPR")]);
      expect(voiceFail.some((r) => r.level === "warn")).toBe(true);
    } finally {
      if (saved === undefined) delete process.env.SHORT_VIDEO_ACRONYM_WORDLIST;
      else process.env.SHORT_VIDEO_ACRONYM_WORDLIST = saved;
    }
  });
});
