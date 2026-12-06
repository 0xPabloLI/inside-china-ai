/**
 * Tests for per-scene TTS native speed resolution + the measured-WPM pacing
 * feedback loop (#235 decision table → #252 redesign).
 *
 * Policy under test (#252, user-approved):
 * - Chinese scenes never speed up (236-288 chars/min is already the fast
 *   broadcast tier; #235 research).
 * - ALL English scenes baseline at 1.0 — the static hook exemption AND the
 *   static 1.2 narrative default are cancelled (#252: the static pair made
 *   narrative measure FASTER than hook, inverting the energy curve; the
 *   relative relationship is now decided by measured WPM, not static class).
 * - A per-scene `ttsSpeed` override (feedback-loop compensation, or operator)
 *   wins over everything and clamps to [1.0, 1.2] — 1.5x native loses 36%
 *   spectral flux (docs/research/voiceover-pacing-research.md §2).
 * - TTS_SPEED env stays as the operator escape hatch.
 * - planPacingResponse: measured < 135 → compensate (speed = 150/measured,
 *   clamp ≤1.2); measured > 225 → reroll (take drift ±10-20%, #234); in
 *   between → keep.
 */
import { afterEach, describe, expect, it } from "vitest";
import {
  resolveSceneSpeed,
  planPacingResponse,
  HOOK_MIN_SPEED,
  MAX_TTS_SPEED,
  WPM_TARGET,
  WPM_COMPENSATE_BELOW,
  WPM_HARD_CEILING,
} from "../lib/tts/pacing.mjs";
import { buildCV3CudaManifest } from "../lib/tts/cosyvoice3-kaggle-cuda.mjs";

const enNarrative = {
  id: 1,
  visualType: "narrative",
  voiceover: "Alibaba revealed the weights for free and the race changed forever.",
};
const enHook = {
  id: 2,
  visualType: "hook",
  voiceover: "China just dropped a model that beats GPT.",
};
const zhScene = {
  id: 3,
  visualType: "narrative",
  voiceover: "阿里巴巴刚刚开源了新模型，权重直接免费下载。",
};

afterEach(() => {
  delete process.env.TTS_SPEED;
  delete process.env.TTS_PROSODY;
});

describe("resolveSceneSpeed", () => {
  it("baselines English narrative scenes at 1.0 — compensation is measurement-driven (#252)", () => {
    // #252: the static 1.2 made Scene 2/5 of ant-lingbot-world-13b measure
    // 228/257 WPM while hook sat at 157 — the static pair is cancelled.
    expect(resolveSceneSpeed(enNarrative)).toBe(1.0);
  });

  it("keeps English hook at 1.0 — same baseline as narrative, no static exemption (#252)", () => {
    expect(resolveSceneSpeed(enHook)).toBe(1.0);
  });

  it("honors refStyle like visualType when classifying the scene", () => {
    expect(
      resolveSceneSpeed({ id: 4, refStyle: "hook", voiceover: "This model just beat GPT." }),
    ).toBe(1.0);
  });

  it("never speeds up Chinese scenes (240-300 chars/min is already the fast tier)", () => {
    expect(resolveSceneSpeed(zhScene)).toBe(1.0);
  });

  it("honors an explicit scene.ttsSpeed override (feedback-loop compensation path)", () => {
    expect(resolveSceneSpeed({ ...enNarrative, ttsSpeed: 1.15 })).toBe(1.15);
  });

  it("scene.ttsSpeed beats the TTS_SPEED env (per-scene measurement > global operator knob)", () => {
    process.env.TTS_SPEED = "1.05";
    expect(resolveSceneSpeed({ ...enNarrative, ttsSpeed: 1.2 })).toBe(1.2);
  });

  it("clamps scene.ttsSpeed to the 1.2 ceiling — 1.5x native smears transients", () => {
    expect(resolveSceneSpeed({ ...enNarrative, ttsSpeed: 1.5 })).toBe(MAX_TTS_SPEED);
  });

  it("honours an authored slow-down down to the 0.85 floor (2026-12-06)", () => {
    // #252 only ever sped a take UP, so the clamp rewrote an authored 0.88 to
    // 1.0 and the fix looked applied. The mirror of the 1.2 ceiling is 0.85.
    expect(resolveSceneSpeed({ ...enNarrative, ttsSpeed: 0.9 })).toBe(0.9);
    expect(resolveSceneSpeed({ ...enNarrative, ttsSpeed: 0.5 })).toBe(0.85);
  });

  it("ignores a non-positive ttsSpeed and falls through to baseline", () => {
    expect(resolveSceneSpeed({ ...enNarrative, ttsSpeed: 0 })).toBe(1.0);
    expect(resolveSceneSpeed({ ...enNarrative, ttsSpeed: Number.NaN })).toBe(1.0);
  });

  it("TTS_SPEED env overrides the English baseline", () => {
    process.env.TTS_SPEED = "1.15";
    expect(resolveSceneSpeed(enNarrative)).toBe(1.15);
  });

  it("TTS_SPEED env does not lift the Chinese 1.0 — no global speedup", () => {
    process.env.TTS_SPEED = "1.15";
    expect(resolveSceneSpeed(zhScene)).toBe(1.0);
  });

  it("clamps to the 1.2 ceiling — 1.5x native smears transients", () => {
    process.env.TTS_SPEED = "1.5";
    expect(resolveSceneSpeed(enNarrative)).toBe(MAX_TTS_SPEED);
  });

  it("falls back to the baseline for a scene without text", () => {
    expect(resolveSceneSpeed({ id: 5 })).toBe(1.0);
  });

  it("classifies EN prose quoting a CJK brand name as English (0.3 guard)", () => {
    const mixed = {
      id: 6,
      visualType: "narrative",
      voiceover: "Alibaba 阿里巴巴 revealed the weights — the race changed.",
    };
    // ~4/43 CJK letters → below the 0.3 guard → EN baseline applies
    expect(resolveSceneSpeed(mixed)).toBe(1.0);
  });
});

describe("planPacingResponse (#252 measured-WPM ladder)", () => {
  // Bands after #279 (2026-10-19): <150 compensate (native 1.1-1.2),
  // 150-225 keep, >225 reroll (take drift), reroll still >225 → block.
  it("compensates a slow hook (116 WPM) with the clamped 1.2 speed", () => {
    const plan = planPacingResponse(enHook, 116);
    expect(plan.action).toBe("compensate");
    expect(plan.speed).toBe(1.2); // 165/116 = 1.42 → clamp
  });

  it("compensates a mildly slow scene with a proportional speed", () => {
    const plan = planPacingResponse(enNarrative, 140);
    expect(plan.action).toBe("compensate");
    expect(plan.speed).toBeCloseTo(165 / 140, 5); // ≈1.179 — inside the 1.1-1.2 review band
  });

  it("keeps scenes inside the keep band [150, 225]", () => {
    expect(planPacingResponse(enNarrative, 150).action).toBe("keep");
    expect(planPacingResponse(enNarrative, 165).action).toBe("keep");
    expect(planPacingResponse(enNarrative, 171).action).toBe("keep"); // CTA above target, below ceiling
    expect(planPacingResponse(enNarrative, 225).action).toBe("keep");
    // 149 is below the #279 trigger — the bottom of the 170-190 broadcast band
    // minus measurement noise.
    expect(planPacingResponse(enNarrative, 149).action).toBe("compensate");
  });

  it("rerolls a >225 scene — take drift ±10-20% is the first lever (#234)", () => {
    expect(planPacingResponse(enNarrative, 228).action).toBe("reroll");
    expect(planPacingResponse(enNarrative, 257).action).toBe("reroll");
  });

  it("never manipulates Chinese scenes — WPM is not the ZH metric", () => {
    expect(planPacingResponse(zhScene, 50).action).toBe("keep");
    expect(planPacingResponse(zhScene, 900).action).toBe("keep");
  });

  it("keeps scenes without a usable measurement (defensive)", () => {
    expect(planPacingResponse(enNarrative, Number.NaN).action).toBe("keep");
    expect(planPacingResponse(enNarrative, 0).action).toBe("keep");
    expect(planPacingResponse(enNarrative, undefined).action).toBe("keep");
  });

  it("exposes the review constants for cross-module checks", () => {
    expect(WPM_TARGET).toBe(165);
    expect(WPM_COMPENSATE_BELOW).toBe(150);
    expect(WPM_HARD_CEILING).toBe(225);
  });
});

describe("buildCV3CudaManifest per-scene speed (#252)", () => {
  it("emits no static speed for baseline scenes — measurement decides", () => {
    const manifest = buildCV3CudaManifest([enNarrative, enHook, zhScene]);
    expect(manifest[0].speed).toBeUndefined();
    expect(manifest[1].speed).toBeUndefined();
    expect(manifest[2].speed).toBeUndefined();
  });

  it("emits the compensation speed when a scene carries ttsSpeed", () => {
    const compensated = { ...enNarrative, ttsSpeed: 1.2 };
    const manifest = buildCV3CudaManifest([compensated]);
    expect(manifest[0].speed).toBe(1.2);
  });

  it("prosody opt-in keeps precedence over the pacing default", () => {
    process.env.TTS_PROSODY = "1";
    const manifest = buildCV3CudaManifest([enHook, enNarrative]);
    // hook profile tempo 1.06; narrative has no profile → no speed at all
    expect(manifest[0].speed).toBe(1.06);
    expect(manifest[1].speed).toBeUndefined();
  });
});

describe("hook speed floor (#244, 2026-09-13 HITL verdict)", () => {
  // Three A/B rounds (output/_hook_ab_test{,2,3}) measured with real ears:
  // 1.0x hooks read slow AND carry the ref-audio accent residue; 1.1x takes
  // read energetic and clean. The floor is a policy decision by the user —
  // a finished hook never ships at 1.0. Upper bound is unchanged: 1.1x of a
  // measured 205+ WPM hook would break the 225 hard ceiling, so those keep.
  it("exposes the floor constant", () => {
    expect(HOOK_MIN_SPEED).toBe(1.1);
  });

  it("compensates an in-band hook to the 1.1 floor instead of keeping", () => {
    const plan = planPacingResponse(enHook, 150);
    expect(plan.action).toBe("compensate");
    expect(plan.speed).toBe(1.1);
  });

  it("keeps the floor for a fast-but-legal hook whose 1.1x stays under the ceiling", () => {
    const plan = planPacingResponse(enHook, 204); // 204 × 1.1 = 224.4 ≤ 225
    expect(plan.action).toBe("compensate");
    expect(plan.speed).toBe(1.1);
  });

  it("keeps a hook whose 1.1x would break the 225 hard ceiling", () => {
    expect(planPacingResponse(enHook, 205).action).toBe("keep"); // 205 × 1.1 = 225.5
    expect(planPacingResponse(enHook, 220).action).toBe("keep");
  });

  it("reroll precedence is unchanged for a >225 hook", () => {
    expect(planPacingResponse(enHook, 230).action).toBe("reroll");
  });

  it("still compensates a genuinely slow hook toward 150 WPM, not just the floor", () => {
    const plan = planPacingResponse(enHook, 116);
    expect(plan.action).toBe("compensate");
    expect(plan.speed).toBe(1.2); // 165/116 = 1.42 → clamp; floor is not a ceiling
  });

  it("does not floor non-hook scenes — the narrative keep band is unchanged", () => {
    expect(planPacingResponse(enNarrative, 150).action).toBe("keep");
    expect(planPacingResponse(enNarrative, 204).action).toBe("keep");
  });

  it("honors refStyle like visualType when applying the floor", () => {
    expect(
      planPacingResponse({ ...enNarrative, visualType: "narrative", refStyle: "hook" }, 150).action,
    ).toBe("compensate");
  });

  it("is a floor, not a target — TTS_SPEED above 1.1 is not pulled down", () => {
    process.env.TTS_SPEED = "1.15";
    const plan = planPacingResponse(enHook, 150);
    expect(plan.action).toBe("compensate");
    expect(plan.speed).toBe(1.15); // max(1.1, env 1.15) — the floor never downgrades an operator override
  });

  it("clamps an extreme operator override at the 1.2 ceiling", () => {
    process.env.TTS_SPEED = "1.5";
    const plan = planPacingResponse(enHook, 150);
    expect(plan.speed).toBe(1.2); // max(1.1, clamped 1.5→1.2)
  });
});
