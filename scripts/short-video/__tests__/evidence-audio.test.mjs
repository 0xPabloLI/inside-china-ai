/**
 * Evidence source audio defaults — 2026-12-19 user ruling, 2026-12-22 update:
 * keep the clip's own sound as a whole-scene background bed under the
 * narration. A source-mode clip gets volume 0.4 (≈ −8 dB) for the whole scene,
 * ducked to 0.65 under narration (≈ 0.26 / −12 dB combined); scenes without
 * narration stay at 0.4. Packs created on/after 2026-12-23 fail preflight when
 * the effective gain is below 0.2 (inaudible).
 *
 *   - a declared default (`audioMode: "source"`) materialises that low
 *     background bed, while an authored volume/window is still honoured;
 *   - an explicit opt-out (`audioMode: "silent-by-design"`) keeps the 0-gain
 *     cut; preflight FAILS a new pack when a real audio track is muted that
 *     way (legacy packs keep the WARN; `meta.evidenceAudioExemptions` is the
 *     reviewed escape hatch), and `volume: 0` still warns;
 *   - a source file with no audio stream gets a pass row that records the
 *     fact instead of pretending a mute switch was involved.
 *
 * The probe is injected, so no test touches ffprobe or the network.
 */
import { describe, it, expect } from "vitest";
import {
  DEFAULT_DUCK_LEVEL,
  DEFAULT_SOURCE_AUDIO_FADE_SEC,
  DEFAULT_SOURCE_VOLUME,
  EVIDENCE_AUDIBLE_ENFORCED_FROM,
  EVIDENCE_AUDIO_ENFORCED_FROM,
  MIN_AUDIBLE_SOURCE_GAIN,
  effectiveSourceGain,
  evidenceAudibleEnforced,
  applyEvidenceAudioDefaults,
  checkEvidenceSourceAudio,
  evidenceAudioEnforced,
  evidenceAudioExemption,
  evidenceAudioPolicy,
} from "../lib/evidence-audio.mjs";

const scene = (media, over = {}) => ({
  id: 3,
  visualType: "narrative",
  layout: "media-first",
  mediaRole: "evidence",
  media: { type: "video", path: "assets/demo.mp4", ...media },
  ...over,
});

const videoScene = (media, over) => scene(media, over);

describe("evidence audio policy (#1560)", () => {
  it("applies to an evidence video and defaults to source", () => {
    const policy = evidenceAudioPolicy(videoScene({}));
    expect(policy.applies).toBe(true);
    expect(policy.mode).toBe("source");
    expect(policy.valid).toBe(true);
  });

  it("does not apply to an evidence image, a background video, or a pack without media", () => {
    expect(evidenceAudioPolicy(scene({ type: "image" })).applies).toBe(false);
    expect(evidenceAudioPolicy(videoScene({}, { mediaRole: "background" })).applies).toBe(false);
    expect(evidenceAudioPolicy({ id: 1, media: null }).applies).toBe(false);
  });

  it("honours silent-by-design and rejects an unknown mode", () => {
    expect(evidenceAudioPolicy(videoScene({ audioMode: "silent-by-design" })).mode).toBe(
      "silent-by-design",
    );
    const bad = evidenceAudioPolicy(videoScene({ audioMode: "muted" }));
    expect(bad.valid).toBe(false);
    expect(bad.mode).toBe(null);
  });
});

describe("evidence audio defaults — quiet background bed (2026-12-19)", () => {
  it("pins the default levels: 40% whole-scene level, ducked to 65% under narration", () => {
    expect(DEFAULT_SOURCE_VOLUME).toBe(0.4);
    expect(DEFAULT_DUCK_LEVEL).toBe(0.65);
    expect(effectiveSourceGain({})).toBeCloseTo(0.26, 2);
  });

  it("gives an evidence video the whole-scene low background bed by default", () => {
    const rendered = applyEvidenceAudioDefaults(videoScene({ volume: 0 }));
    expect(rendered.media.volume).toBe(DEFAULT_SOURCE_VOLUME);
    expect(rendered.media.audioIn).toBeUndefined();
    expect(rendered.media.audioOut).toBeUndefined();
    expect(rendered.media.audioFadeIn).toBeUndefined();
    expect(rendered.media.audioFadeOut).toBeUndefined();
    expect(rendered.media.duckUnderNarration).toBe(true);
    expect(rendered.media.duckLevel).toBe(DEFAULT_DUCK_LEVEL);
  });

  it("leaves an authored window and gain alone", () => {
    const rendered = applyEvidenceAudioDefaults(
      videoScene({ volume: 0.6, audioIn: 1.2, audioOut: 4, audioFadeIn: 0.1, audioFadeOut: 0.2 }),
    );
    expect(rendered.media.volume).toBe(0.6);
    expect(rendered.media.audioIn).toBe(1.2);
    expect(rendered.media.audioOut).toBe(4);
    expect(rendered.media.audioFadeIn).toBe(0.1);
    expect(rendered.media.audioFadeOut).toBe(0.2);
    expect(rendered.media.duckUnderNarration).toBe(true);
    expect(rendered.media.duckLevel).toBe(DEFAULT_DUCK_LEVEL);
  });

  it("applies the low background level when the author omitted volume", () => {
    expect(applyEvidenceAudioDefaults(videoScene({})).media.volume).toBe(DEFAULT_SOURCE_VOLUME);
  });

  it("keeps the rest of the clip and defaults the fades when only audioIn is authored", () => {
    const rendered = applyEvidenceAudioDefaults(videoScene({ audioIn: 1.2 }));
    expect(rendered.media.audioIn).toBe(1.2);
    expect(rendered.media.audioOut).toBeUndefined();
    expect(rendered.media.audioFadeIn).toBe(DEFAULT_SOURCE_AUDIO_FADE_SEC);
    expect(rendered.media.audioFadeOut).toBe(DEFAULT_SOURCE_AUDIO_FADE_SEC);
  });

  it("hard-mutes a silent-by-design scene and drops any window", () => {
    const rendered = applyEvidenceAudioDefaults(
      videoScene({ audioMode: "silent-by-design", volume: 0, audioIn: 1, audioOut: 2 }),
    );
    expect(rendered.media.volume).toBe(0);
    expect(rendered.media.audioIn).toBeUndefined();
    expect(rendered.media.audioOut).toBeUndefined();
  });

  it("does not touch a non-evidence video (legacy 0.08 default stays)", () => {
    const original = videoScene({ volume: 0 }, { mediaRole: "background" });
    expect(applyEvidenceAudioDefaults(original)).toBe(original);
  });

  it("respects an explicit duck opt-out", () => {
    const rendered = applyEvidenceAudioDefaults(videoScene({ duckUnderNarration: false }));
    expect(rendered.media.duckUnderNarration).toBe(false);
    expect(rendered.media.duckLevel).toBeUndefined();
  });
});

describe("evidence source audio preflight (#1560, 2026-12-19 ruling)", () => {
  const probeWithAudio = () => ({ hasAudio: true });
  const probeSilent = () => ({ hasAudio: false });
  const rows = (scenes, probe = probeWithAudio, meta = null) =>
    checkEvidenceSourceAudio({
      scenes,
      contentDirAbs: "/tmp/pack",
      meta,
      fileExists: () => true,
      probeMedia: probe,
    }).rows;
  const newPack = { createdAt: "2026-12-20" };
  const legacyPack = { createdAt: "2026-12-19" };

  it("pins the enforcement date and enforces missing createdAt dates", () => {
    expect(EVIDENCE_AUDIO_ENFORCED_FROM).toBe("2026-12-20");
    expect(evidenceAudioEnforced(newPack)).toBe(true);
    expect(evidenceAudioEnforced(legacyPack)).toBe(false);
    expect(evidenceAudioEnforced(null)).toBe(true);
  });

  it("warns when a real audio track is muted by volume: 0 (renderer falls back to 0.25)", () => {
    const found = rows([videoScene({ volume: 0 })], probeWithAudio, newPack);
    expect(found).toHaveLength(1);
    expect(found[0].level).toBe("warn");
    expect(found[0].detail).toContain("audio track");
    expect(found[0].fix).toContain("silent-by-design");
  });

  it("fails a new pack when a real audio track is declared silent-by-design", () => {
    const found = rows(
      [videoScene({ audioMode: "silent-by-design", volume: 0 })],
      probeWithAudio,
      newPack,
    );
    expect(found).toHaveLength(1);
    expect(found[0].level).toBe("fail");
    expect(found[0].detail).toContain("audio track");
    expect(found[0].fix).toContain("source");
    expect(found[0].fix).toContain("evidenceAudioExemptions");
  });

  it("keeps the legacy warn for packs created before the enforcement date", () => {
    const found = rows(
      [videoScene({ audioMode: "silent-by-design", volume: 0 })],
      probeWithAudio,
      legacyPack,
    );
    expect(found).toHaveLength(1);
    expect(found[0].level).toBe("warn");
  });

  it("passes a reviewed mute exemption on a new pack with the reason recorded", () => {
    const meta = {
      ...newPack,
      evidenceAudioExemptions: { 3: "source dialogue is under NDA clearance" },
    };
    const found = rows(
      [videoScene({ audioMode: "silent-by-design", volume: 0 })],
      probeWithAudio,
      meta,
    );
    expect(found).toHaveLength(1);
    expect(found[0].level).toBe("pass");
    expect(found[0].detail).toContain("explicit exemption");
    expect(found[0].detail).toContain("NDA clearance");
    expect(evidenceAudioExemption(meta, 3)).toBe("source dialogue is under NDA clearance");
    expect(evidenceAudioExemption(meta, 4)).toBeNull();
  });

  it("passes the default source bed as whole scene at the low default level", () => {
    const found = rows([videoScene({})], probeWithAudio, newPack);
    expect(found.map((r) => r.level)).toEqual(["pass"]);
    expect(found[0].detail).toContain("whole scene");
    expect(found[0].detail).toContain("0.4");
    expect(found[0].detail).toContain("effective 0.26");
  });

  it("records a source with no audio stream as a pass instead of a mute finding", () => {
    const found = rows([videoScene({ volume: 0 })], probeSilent, newPack);
    expect(found).toHaveLength(1);
    expect(found[0].level).toBe("pass");
    expect(found[0].detail).toContain("no audio stream");
    const silentDeclared = rows(
      [videoScene({ audioMode: "silent-by-design", volume: 0 })],
      probeSilent,
      newPack,
    );
    expect(silentDeclared).toHaveLength(1);
    expect(silentDeclared[0].level).toBe("pass");
    expect(silentDeclared[0].detail).toContain("no audio stream");
  });

  it("does not duplicate the final media gate on a missing file", () => {
    const found = checkEvidenceSourceAudio({
      scenes: [videoScene({ volume: 0 })],
      contentDirAbs: "/tmp/pack",
      meta: newPack,
      fileExists: () => false,
      probeMedia: probeWithAudio,
    }).rows;
    expect(found).toHaveLength(0);
  });

  it("passes a source scene that already carries a window", () => {
    const found = rows(
      [videoScene({ volume: 1, audioIn: 0.4, audioOut: 5.4 })],
      probeWithAudio,
      newPack,
    );
    expect(found.map((r) => r.level)).toEqual(["pass"]);
  });

  it("passes a source scene that opts out of ducking and reports no duck", () => {
    const found = rows([videoScene({ duckUnderNarration: false })], probeWithAudio, newPack);
    expect(found.map((r) => r.level)).toEqual(["pass"]);
    expect(found[0].detail).toContain("no duck");
    expect(found[0].detail).not.toContain("duck 0.65");
  });
});

describe("evidence source audio audibility (2026-12-22 ruling)", () => {
  const probeWithAudio = () => ({ hasAudio: true });
  const rows = (scenes, meta) =>
    checkEvidenceSourceAudio({
      scenes,
      contentDirAbs: "/tmp/pack",
      meta,
      fileExists: () => true,
      probeMedia: probeWithAudio,
    }).rows;

  it("pins the audibility floor and enforcement date", () => {
    expect(MIN_AUDIBLE_SOURCE_GAIN).toBe(0.2);
    expect(EVIDENCE_AUDIBLE_ENFORCED_FROM).toBe("2026-12-23");
    expect(evidenceAudibleEnforced({ createdAt: "2026-12-23" })).toBe(true);
    expect(evidenceAudibleEnforced({ createdAt: "2026-12-22" })).toBe(false);
    expect(evidenceAudibleEnforced({})).toBe(false);
  });

  it("fails a new pack when authored volume × duck drops below the audibility floor", () => {
    const found = rows(
      [videoScene({ volume: 0.15, duckUnderNarration: true, duckLevel: 0.5 })],
      { createdAt: "2026-12-23" },
    );
    expect(found).toHaveLength(1);
    expect(found[0].level).toBe("fail");
    expect(found[0].detail).toContain("effectively inaudible");
    expect(found[0].fix).toContain("duckUnderNarration: false");
  });

  it("grandfathers today's already-delivered packs", () => {
    const found = rows(
      [videoScene({ volume: 0.15, duckUnderNarration: true, duckLevel: 0.5 })],
      { createdAt: "2026-12-22" },
    );
    expect(found[0].level).toBe("pass");
  });

  it("passes a lightly ducked speech-safe bed at the floor", () => {
    const found = rows(
      [videoScene({ volume: 0.3, duckUnderNarration: true, duckLevel: 0.7 })],
      { createdAt: "2026-12-23" },
    );
    expect(found[0].level).toBe("pass");
    expect(found[0].detail).toContain("effective 0.21");
  });
});
