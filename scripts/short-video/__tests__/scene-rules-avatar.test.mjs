// Avatar declaration contract tests (#214 ticket 01).
// Accept/reject matrix for the optional scene.avatar foreground layer.
// Zero-impact guarantee: packages without avatar produce byte-identical
// aggregate results; declared packages get pass/warn entries instead.

import { describe, it, expect } from "vitest";
import { checkAvatarContract, runAllSceneDataChecks } from "../lib/scene-rules.mjs";
import { scenes as qwenScenes } from "../content/qwen4-preview/scene-data.mjs";
import { meta as qwenMeta } from "../content/qwen4-preview/meta.mjs";
import {
  validAvatarScene,
  generatedAvatarScene,
  unknownFieldScene,
  badPresentScene,
} from "../content/_test-fixtures/avatar-declarations/scene-data.mjs";

const seriesMeta = { seriesId: "restraint", partNumber: 1, totalParts: 3 };

// Minimal CTA scene builder for matrix cases not covered by the fixtures
const ctaScene = (avatar, voiceover) => ({
  id: 6,
  name: "cta",
  visualType: "cta",
  voiceover: voiceover ?? "Follow for more China AI news that matters.",
  texts: {
    brand: "CHINA AI NEWS",
    tagline: "DAILY CHINA AI BRIEFING",
    action: "FOLLOW FOR MORE",
  },
  ...(avatar === undefined ? {} : { avatar }),
});

describe("checkAvatarContract — zero impact (no avatar)", () => {
  it("returns [] when no scene declares avatar", () => {
    expect(checkAvatarContract(qwenScenes)).toEqual([]);
  });

  it("aggregate results for existing packages are unchanged (qwen4-preview baseline)", () => {
    const before = runAllSceneDataChecks(qwenScenes, seriesMeta, { meta: qwenMeta });
    expect(before.fail).toEqual([]);
    // Baseline counts — any unrelated check drift (added/removed check) breaks
    // these and forces a conscious update, keeping the avatar zero-impact
    // guarantee meaningful against future changes.
    // #166 layer 2: warn went 5 → 3 — the two NEGATIVE-coverage warns on
    // scenes 5/6 are gone because the constants are code-injected now.
    // #270: pass went 47 → 48 — checkInstructCoverage added one pre-render
    // check (TTS instruct coverage, single source in lib/tts/instruct.mjs).
    // #760: pass 48 → 49, warn 3 → 2 — the media coverage warning now shares
    // the sourcer's predicate, so qwen4's stacked-cards scenes (CSS-only by
    // layout choice) are intentionally waived instead of scolded.
    // #836: pass 49 → 50 — the media field schema check joined the aggregate
    // (unknown media keys / evidence flag / provenance shape).
    // #688: pass 50 → 49, warn 2 → 23 — the type-scale raise shrank every
    // slot's char budget (`slotCharBudget` derives from `preferredSize`), so
    // this pack's pre-#688 copy now trips the advisory Text width budget check
    // on 21 fields (19 from the copy-floor raise, 2 more from the lead-class
    // raise that followed). WARN-level by design: it advises shorter copy and
    // never blocks a render.
    // #763: pass 49 → 35, warn 23 → 1 — the 17 editorial-judgment checks left
    // pass/warn/fail for the `editorial` bucket (text width, loop-close, hook
    // specificity, de-AI style...). The remaining warn is the B-roll strategy
    // contract; the advice rows are still in `before.editorial`.
    // #354: pass 35 → 36 — the searchHints schema check joined the aggregate
    // (shape, retrievability, and "declared on a scene sourcing skips").
    // #355: pass 36 → 37, warn 1 → 0 — omitting mediaStrategy is the default
    // chain now, so the old "missing strategy" warn is gone and the contract
    // reports its engaged pass line instead.
    // #739: pass 37 → 38 — the empty-field gate reports one pass for the
    // pack's stat-reveal scene (240px bigNumber is hero tier); no warn joins.
    // #738: pass 38 → 39 — the protagonist-light gate reports one pass for the
    // pack's four lit scenes; no warn joins.
    // #1296: pass 39 → 40 — the media-density gate reports one pass (this pack
    // carries media on 2 of its 7 capable scenes, exactly at the floor).
    // #1398: pass 40 → 42 — the info-grammar and chart-pin preflights each
    // report one pack-level pass when the pack has no native chart / no pin.
    // 2026-11-18: pass 42 → 43 — the currency gate moved out of the editorial
    // bucket into the gate bucket, so a clean pack reports one pass line.
    // #1479: pass 43 → 44 — the industry fact gate (MRL-2) reports one pass
    // ("Industry claims traceable") when the pack quotes no untraceable claim.
    // #1580: pass 44 → 45 — the hashtag quality gate reports one pass for the
    // pack's clean manual tags (auto-derived packs get the same pass line).
    // 2026-12-02: pass 45 → 46 — the English-only caption-language gate joins
    // the aggregate and reports one pass; the currency gate kept its line.
    // 2026-12-03 (#1728): pass 46 → 48 — chart-claim and attention-budget moved
    // out of the editorial bucket into the gate bucket, so a clean pack reports
    // one pass line for each.
    // 2026-12-03 (#1737): pass 48 → 49 — narrative-arc completed the same move.
    // 2026-12-05 (#1750 v1.1): pass 49 → 50 — the fixed-bar copy-fit gate
    // reports its pass line on a pack with no narrative media bar.
    // 2026-12-30 (#79): pass 50 → 51 — the single-line slot-fit gate reports
    // one pack-level pass for the same clean fixture.
    expect(before.pass).toHaveLength(51);
    expect(before.warn).toHaveLength(0);
    expect(before.pass.map((r) => r.check)).toContain("Template contract (REMOTION_SLOT_MAP)");
  });
});

describe("checkAvatarContract — accept matrix", () => {
  it("fixture: declaration state {} passes through the full aggregate chain", () => {
    const { pass, warn, fail } = runAllSceneDataChecks([validAvatarScene], seriesMeta);
    // Single-scene package triggers unrelated package-level fails — scope
    // assertions to the avatar contract itself
    expect(fail.filter((r) => r.check.startsWith("Avatar"))).toEqual([]);
    expect(pass.some((r) => r.check === "Avatar declaration contract")).toBe(true);
    expect(warn.some((r) => r.check === "Avatar pending generation")).toBe(true);
  });

  it("fixture: generated state (videoPath) has no pending warn", () => {
    const results = checkAvatarContract([generatedAvatarScene]);
    expect(results.filter((r) => r.level === "fail")).toEqual([]);
    expect(results.filter((r) => r.level === "warn")).toEqual([]);
    expect(results.some((r) => r.level === "pass" && r.detail.includes("videoPath"))).toBe(true);
  });

  it("accepts full valid declaration (position + scale) through the full aggregate chain", () => {
    const { pass, warn, fail } = runAllSceneDataChecks(
      [ctaScene({ videoPath: "assets/avatar/cta.mp4", position: "right-card", scale: 1 })],
      seriesMeta,
    );
    expect(fail.filter((r) => r.check.startsWith("Avatar"))).toEqual([]);
    expect(warn.some((r) => r.check === "Avatar pending generation")).toBe(false);
    expect(pass.some((r) => r.check === "Avatar declaration contract")).toBe(true);
  });

  it("accepts valid present intervals within estimated scene duration", () => {
    // 10-word VO → ~4.0s at 2.5wps → to=3 is inside
    const scene = ctaScene({ present: [{ from: 0, to: 3 }] });
    scene.voiceover = "Follow for more China AI news that matters today ok";
    const results = checkAvatarContract([scene]);
    expect(results.filter((r) => r.level === "fail")).toEqual([]);
    expect(results.some((r) => r.level === "pass")).toBe(true);
  });

  it("accepts out-of-order non-overlapping present intervals", () => {
    // Declaration order is author's choice — overlap is order-independent
    const scene = ctaScene({
      present: [
        { from: 2, to: 3 },
        { from: 0, to: 1 },
      ],
    });
    scene.voiceover = "Follow for more China AI news that matters today ok";
    const results = checkAvatarContract([scene]);
    expect(results.filter((r) => r.level === "fail")).toEqual([]);
  });

  it("empty voiceover with present intervals fails closed (duration unknowable pre-TTS)", () => {
    const results = checkAvatarContract([ctaScene({ present: [{ from: 0, to: 1 }] }, "")]);
    expect(results.filter((r) => r.level === "fail")).toHaveLength(1);
  });

  it("aggregate wiring: adding avatar:{} to a real package only adds contract pass + pending warn", () => {
    const before = runAllSceneDataChecks(qwenScenes, seriesMeta, { meta: qwenMeta });
    const cta = qwenScenes.find((s) => s.visualType === "cta");
    const after = runAllSceneDataChecks(
      qwenScenes.map((s) => (s === cta ? { ...s, avatar: {} } : s)),
      seriesMeta,
      { meta: qwenMeta },
    );
    expect(after.fail).toEqual(before.fail);
    expect(after.pass).toHaveLength(before.pass.length + 1);
    expect(after.warn).toHaveLength(before.warn.length + 1);
  });
});

describe("checkAvatarContract — usage-strategy warnings (research-backed, warn-only)", () => {
  const strategyWarns = (results) => results.filter((r) => r.check === "Avatar usage strategy");

  it("no strategy warnings from a compliant single CTA declaration", () => {
    const results = checkAvatarContract([ctaScene({ videoPath: "assets/scene-6.avatar.mp4" })]);
    expect(strategyWarns(results)).toEqual([]);
  });

  it("hook scene (index 0, visualType hook) declaring an avatar warns (blacklist: voice hook beats a face)", () => {
    const hook = { id: 0, name: "hook", visualType: "hook", voiceover: "x", texts: {}, avatar: {} };
    const results = checkAvatarContract([hook]);
    const warns = strategyWarns(results);
    expect(warns).toHaveLength(1);
    expect(warns[0].detail).toContain("hook");
  });

  it("a non-hook first scene with avatar does not trip the hook blacklist", () => {
    const results = checkAvatarContract([ctaScene({ videoPath: "x.mp4" })]);
    expect(strategyWarns(results)).toEqual([]);
  });

  it("more than 4 avatar scenes warns (2-4 segment band for 30-60s packages)", () => {
    const scenes = Array.from({ length: 5 }, (_, i) => ctaScene({ videoPath: "x.mp4" }, "ok")).map(
      (s, i) => ({ ...s, id: i }),
    );
    const warns = strategyWarns(checkAvatarContract(scenes));
    expect(warns.some((w) => w.detail.includes("5 scenes declare avatars"))).toBe(true);
  });

  it("present interval longer than 8s warns (pattern-interrupt cadence)", () => {
    const scene = ctaScene({ videoPath: "x.mp4", present: [{ from: 0, to: 9 }] }, "x");
    const warns = strategyWarns(checkAvatarContract([scene]));
    expect(warns).toHaveLength(1);
    expect(warns[0].detail).toContain("9s continuously");
  });

  it("an 8s interval sits inside the band (no warning)", () => {
    const scene = ctaScene({ videoPath: "x.mp4", present: [{ from: 0, to: 8 }] }, "x");
    expect(strategyWarns(checkAvatarContract([scene]))).toEqual([]);
  });
});

describe("checkAvatarContract — reject matrix (fail-closed)", () => {
  const expectFail = (avatar, detailPart) => {
    const results = checkAvatarContract([ctaScene(avatar)]);
    const fails = results.filter((r) => r.level === "fail");
    expect(fails.length).toBeGreaterThanOrEqual(1);
    expect(fails.every((r) => r.check === "Avatar declaration contract")).toBe(true);
    if (detailPart) expect(fails[0].detail).toContain(detailPart);
    return fails;
  };

  it("fixture: unknown avatar fields (typo fail-closed)", () => {
    expectFail(unknownFieldScene.avatar, "unknown avatar field(s): vedioPath");
    expectFail({ foo: 1 }, "unknown avatar field(s): foo");
  });

  it("fixture: malformed present (from >= to)", () => {
    expectFail(badPresentScene.avatar, "from=3 >= to=3");
  });

  it("rejects non-object avatar (null / array / string)", () => {
    expectFail(null, "must be an object");
    expectFail([], "must be an object");
    expectFail("assets/a.mp4", "must be an object");
  });

  it("rejects invalid position values", () => {
    expectFail({ position: "bottom-left" }, 'position="bottom-left"');
  });

  it("rejects non-positive or non-numeric scale", () => {
    expectFail({ scale: 0 }, "scale must be a positive number");
    expectFail({ scale: -1.5 }, "scale must be a positive number");
    expectFail({ scale: "big" }, "scale must be a positive number");
  });

  it("rejects malformed videoPath", () => {
    expectFail({ videoPath: "" }, "videoPath must be a non-empty string");
    expectFail({ videoPath: 42 }, "videoPath must be a non-empty string");
  });

  it("rejects malformed present: not array / empty / non-numeric fields", () => {
    expectFail({ present: "0-3" }, "non-empty array");
    expectFail({ present: [] }, "non-empty array");
    expectFail({ present: [{ from: 0 }] }, "must be {from: number, to: number}");
    expectFail({ present: [{ from: "0", to: 3 }] }, "must be {from: number, to: number}");
  });

  it("rejects from >= to and negative from", () => {
    expectFail({ present: [{ from: 5, to: 2 }] }, "from=5 >= to=2");
    expectFail({ present: [{ from: -1, to: 3 }] }, "negative");
  });

  it("rejects overlapping present intervals regardless of declaration order", () => {
    expectFail(
      {
        present: [
          { from: 0, to: 5 },
          { from: 4, to: 8 },
        ],
      },
      "overlap",
    );
    expectFail(
      {
        present: [
          { from: 4, to: 8 },
          { from: 0, to: 5 },
        ],
      },
      "overlap",
    );
  });

  it("rejects present interval far beyond estimated scene duration", () => {
    // 10-word VO → ~4.0s estimate → to=99 obviously overflows (tolerance ×2)
    const scene = ctaScene({ present: [{ from: 0, to: 99 }] });
    scene.voiceover = "Follow for more China AI news that matters today ok";
    const results = checkAvatarContract([scene]);
    const fails = results.filter((r) => r.level === "fail");
    expect(fails).toHaveLength(1);
    expect(fails[0].detail).toContain("voiceover is ~");
    expect(fails[0].detail).toContain("wps estimate");
  });

  it("rejected scenes produce no pass entries (fail-closed, not silent)", () => {
    const results = checkAvatarContract([ctaScene({ foo: 1 })]);
    expect(results.filter((r) => r.level === "pass")).toEqual([]);
  });
});
