import { describe, expect, it } from "vitest";
import { checkAcronymFirstUse } from "../lib/scene-rules.mjs";

const scene = (id, voiceover, texts = {}) => ({ id, voiceover, texts });

describe("checkAcronymFirstUse", () => {
  it("advises when an organization acronym arrives before its full name", () => {
    const [row] = checkAcronymFirstUse([
      scene(1, "NRTA just changed the rule."),
    ]);
    expect(row.level).toBe("advisory");
    expect(row.detail).toContain("NRTA");
  });

  it("passes when the full name precedes the acronym in the same scene", () => {
    const [row] = checkAcronymFirstUse([
      scene(
        1,
        "China's National Radio and Television Administration (NRTA) just changed the rule.",
      ),
    ]);
    expect(row.level).toBe("pass");
  });

  it("passes when the full name was established in an earlier scene", () => {
    const [row] = checkAcronymFirstUse([
      scene(1, "China's National Radio and Television Administration regulates content."),
      scene(2, "NRTA just changed the rule."),
    ]);
    expect(row.level).toBe("pass");
  });

  it("does not flag common tech acronyms", () => {
    const [row] = checkAcronymFirstUse([scene(1, "The GPU runs the LLM.")]);
    expect(row.level).toBe("pass");
  });
});
