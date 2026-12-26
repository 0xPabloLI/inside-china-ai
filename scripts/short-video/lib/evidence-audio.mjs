/**
 * #1560 — evidence source audio belongs to the content defaults, not to the
 * author's memory.
 *
 * 2026-12-19 user ruling, refreshed 2026-12-22 and raised 2026-12-27: an
 * evidence clip's own sound is a background bed, not a 0–3s showcase and not a
 * blanket mute. A source-mode clip keeps its track for the whole scene at 50%
 * gain (≈ −6 dB), ducked to 0.7 while narration is present (≈ 0.35 / −9 dB
 * combined); scenes without narration stay at 50%. The earlier 0.25/0.5 default (0.125 combined)
 * and the 0.15 "speech or lyrics" advice went inaudible once the source track
 * was already quiet, so packs created on/after 2026-12-23 FAIL preflight when
 * the effective gain is below 0.2 unless the mute is a reviewed
 * `meta.evidenceAudioExemptions` entry. Only clips with no audio track stay
 * silent; `silent-by-design` remains an explicit opt-out, but from 2026-12-20
 * preflight FAILS a new pack when a real track is muted (older packs keep the
 * WARN so shipped packs can still be re-run). A source with no audio stream
 * passes with that fact recorded.
 *
 * `media.volume: 0` is treated as an omitted value, because a zero-gain
 * "source" clip is a contradiction, not a quieter source. An authored positive
 * `volume` and an authored `audioIn` / `audioOut` window are still honoured as
 * written (a window with only its in-point keeps the rest of the clip).
 *
 * The defaults are applied where the props are built (`render-remotion.mjs`),
 * not inside `MediaBackground`: the component never learns the scene's
 * `mediaRole`, and adding a second place that resolves gain is how the
 * "declared but not in effect" class starts. Materialised props also leave a
 * verifiable artifact behind (`render/<version>/props.json`).
 *
 * Every helper here is pure except `checkEvidenceSourceAudio`, whose probe and
 * file lookup are injected so a test never spawns ffprobe.
 */
import { existsSync } from "fs";
import { isEvidenceMedia } from "./media-role.mjs";
import { mediaAbsolutePath } from "./media-bg.mjs";
import { probeMedia as realProbeMedia } from "./media-probe.mjs";

/** The only two decisions an evidence video may declare. */
export const EVIDENCE_AUDIO_MODES = ["source", "silent-by-design"];

/** Default whole-scene source gain: 50% ≈ −6 dB below the clip's own level. */
export const DEFAULT_SOURCE_VOLUME = 0.5;

/** Fade length used when an authored audio window is present. */
export const DEFAULT_SOURCE_AUDIO_FADE_SEC = 0.3;

/** Narration duck multiplier: 0.7 × 0.5 = 0.35 (≈ −9 dB) while TTS speaks. */
export const DEFAULT_DUCK_LEVEL = 0.7;

/** Packs created on/after this date fail preflight when a real track is muted. */
export const EVIDENCE_AUDIO_ENFORCED_FROM = "2026-12-20";

/**
 * 2026-12-22 user ruling: the source bed must actually be audible. Gain after
 * ducking below ~0.2 (≈ −14 dB) disappears under normalized narration on a
 * phone (the 0.15 × 0.5 = 0.075 packs were reported as silent). New packs must
 * keep the effective gain at or above this floor; when the source audio is
 * itself the evidence, prefer a light duck or `duckUnderNarration: false`.
 */
export const MIN_AUDIBLE_SOURCE_GAIN = 0.2;

/** Packs created on/after this date fail preflight on an inaudible source bed. */
export const EVIDENCE_AUDIBLE_ENFORCED_FROM = "2026-12-23";

export function evidenceAudibleEnforced(meta) {
  const createdAt = typeof meta?.createdAt === "string" ? meta.createdAt.slice(0, 10) : "";
  return createdAt >= EVIDENCE_AUDIBLE_ENFORCED_FROM;
}

/** Effective gain after the scene-level narration duck: volume × duckLevel. */
export function effectiveSourceGain(media) {
  const base =
    typeof media?.volume === "number" && media.volume > 0 ? media.volume : DEFAULT_SOURCE_VOLUME;
  const duck = media?.duckUnderNarration === false ? 1 : (media?.duckLevel ?? DEFAULT_DUCK_LEVEL);
  return base * duck;
}

/**
 * Whether the pack is new enough for the 2026-12-19 ruling to be a hard gate.
 * Packs without `meta.createdAt` are treated like every other dated gate in
 * this repo: enforced, so a missing date cannot silence the check.
 *
 * @param {object|null} meta
 * @returns {boolean}
 */
export function evidenceAudioEnforced(meta) {
  const createdAt = typeof meta?.createdAt === "string" ? meta.createdAt.slice(0, 10) : "";
  return !createdAt || createdAt >= EVIDENCE_AUDIO_ENFORCED_FROM;
}

/**
 * Read a reviewed mute exception from `meta.evidenceAudioExemptions`.
 *
 * @param {object|null} meta
 * @param {number|string} sceneId
 * @returns {string|null}
 */
export function evidenceAudioExemption(meta, sceneId) {
  const exemptions = meta?.evidenceAudioExemptions;
  if (!exemptions || typeof exemptions !== "object" || Array.isArray(exemptions)) return null;
  const raw = exemptions[sceneId] ?? exemptions[String(sceneId)];
  return typeof raw === "string" && raw.trim() ? raw.trim() : null;
}

/**
 * Resolve the scene's declared evidence-audio policy.
 *
 * `applies` is true only for a scene whose media role is evidence and whose
 * media is a video: an evidence still has no track to keep, and a background
 * clip is atmosphere whose mix is the author's business. An unknown
 * `audioMode` is reported (`valid: false`) rather than coerced, so the schema
 * check is the only place that decides what a typo means.
 *
 * @param {object} scene
 * @returns {{applies: boolean, mode: null|"source"|"silent-by-design",
 *           declared: string|undefined, valid: boolean}}
 */
export function evidenceAudioPolicy(scene) {
  const media = scene?.media;
  if (!media || media.type !== "video" || !isEvidenceMedia(scene)) {
    return { applies: false, mode: null, declared: media?.audioMode, valid: true };
  }
  const declared = media.audioMode;
  const valid = declared === undefined || EVIDENCE_AUDIO_MODES.includes(declared);
  return {
    applies: true,
    mode: valid ? (declared ?? "source") : null,
    declared,
    valid,
  };
}

/**
 * Materialise the evidence-audio defaults onto a scene for render props.
 *
 * Returns the same object when nothing applies (a pack's scenes are passed
 * through `render-remotion` verbatim otherwise), so callers can compare
 * identity in tests and in the incremental fingerprint path.
 *
 * @param {object} scene
 * @returns {object} scene, possibly with a new `media` object
 */
export function applyEvidenceAudioDefaults(scene) {
  const { applies, mode, valid } = evidenceAudioPolicy(scene);
  if (!applies || !valid) return scene;
  const media = scene.media;

  if (mode === "silent-by-design") {
    const { audioIn, audioOut, audioFadeIn, audioFadeOut, ...rest } = media;
    return { ...scene, media: { ...rest, volume: 0, audioMode: "silent-by-design" } };
  }

  const hasWindow = media.audioIn !== undefined || media.audioOut !== undefined;
  const baseVolume =
    typeof media.volume === "number" && media.volume > 0 ? media.volume : DEFAULT_SOURCE_VOLUME;
  const duckUnderNarration = media.duckUnderNarration ?? true;
  const next = {
    ...media,
    audioMode: "source",
    volume: baseVolume,
    duckUnderNarration,
  };
  if (duckUnderNarration) {
    next.duckLevel = media.duckLevel ?? DEFAULT_DUCK_LEVEL;
  }
  if (hasWindow) {
    next.audioIn = media.audioIn ?? 0;
    next.audioOut = media.audioOut;
    next.audioFadeIn = media.audioFadeIn ?? DEFAULT_SOURCE_AUDIO_FADE_SEC;
    next.audioFadeOut = media.audioFadeOut ?? DEFAULT_SOURCE_AUDIO_FADE_SEC;
  }
  // An authored window with only its in-point keeps the whole rest of the clip;
  // writing `undefined` would survive the spread but read as "no edge" to
  // `resolveMediaAudio`, which is right — this is only about not inventing an
  // out-point the author did not write.
  if (next.audioOut === undefined) delete next.audioOut;
  return { ...scene, media: next };
}

/**
 * Preflight findings for evidence videos that carry real audio.
 *
 * The gate is deliberately narrow:
 *   - only evidence videos (see `evidenceAudioPolicy`);
 *   - only when the file is on disk and the probe says an audio stream exists
 *     (a missing file is the final media gate's finding, and a probe failure
 *     is "not measured", never "no audio");
 *   - the 2026-12-19 default expects the source track as a quiet background
 *     bed, so muting a real track warns with the default values in the fix;
 *     for packs created on/after 2026-12-20 the `silent-by-design` mute is a
 *     FAIL, with a reviewed `meta.evidenceAudioExemptions` escape hatch;
 *   - `volume: 0` in source mode still only warns, because the renderer
 *     materialises the default 0.25 gain instead of shipping silence;
 *   - a source with no audio stream passes with that fact recorded, and a
 *     source scene that already carries a window or the default bed passes.
 *
 * @param {object} options
 * @param {Array<object>} options.scenes
 * @param {string} options.contentDirAbs - absolute pack directory
 * @param {object|null} [options.meta] - pack meta (for createdAt + exemptions)
 * @param {(abs: string) => {hasAudio?: boolean}|null} [options.probeMedia]
 * @param {(abs: string) => boolean} [options.fileExists]
 * @returns {{rows: Array<{level: string, check: string, detail: string, fix?: string}>}}
 */
export function checkEvidenceSourceAudio({
  scenes,
  contentDirAbs,
  meta = null,
  probeMedia = realProbeMedia,
  fileExists = existsSync,
}) {
  const rows = [];
  const enforce = evidenceAudioEnforced(meta);
  for (const scene of scenes ?? []) {
    const policy = evidenceAudioPolicy(scene);
    if (!policy.applies || !policy.valid) continue;
    const media = scene.media;
    if (!media.path) continue;
    const abs = mediaAbsolutePath(media.path, contentDirAbs);
    if (!fileExists(abs)) continue;
    const probe = probeMedia(abs);
    if (!probe) continue;

    const check = `Scene ${scene.id} evidence source audio`;
    if (!probe.hasAudio) {
      rows.push({
        level: "pass",
        check,
        detail: "no audio stream in the source — stays silent by source, not by a mute switch",
      });
      continue;
    }
    if (policy.mode === "silent-by-design") {
      const exemption = evidenceAudioExemption(meta, scene.id);
      if (exemption) {
        rows.push({
          level: "pass",
          check,
          detail: `real audio track muted — explicit exemption: ${exemption}`,
        });
        continue;
      }
      rows.push({
        level: enforce ? "fail" : "warn",
        check,
        detail:
          "silent-by-design declared, but the source has an audio track — the 2026-12-19 default keeps it as a low background bed under the narration",
        fix: `Drop audioMode (or set "source") to render the whole scene at volume ${DEFAULT_SOURCE_VOLUME}, ducked to ${DEFAULT_DUCK_LEVEL} under narration; if the track truly must stay muted, add ${JSON.stringify(String(scene.id))}: "<reason>" to meta.evidenceAudioExemptions (reviewed exception).`,
      });
      continue;
    }
    if (media.volume === 0) {
      rows.push({
        level: "warn",
        check,
        detail: `the source has an audio track, but media.volume is 0 — source mode ignores zero gain and falls back to the default low background bed (volume ${DEFAULT_SOURCE_VOLUME}, ducked to ${DEFAULT_DUCK_LEVEL} under narration)`,
        fix: 'Drop media.volume to use the default background bed, or set audioMode: "silent-by-design" if the track must stay muted.',
      });
      continue;
    }
    const window =
      media.audioIn !== undefined || media.audioOut !== undefined
        ? `${media.audioIn ?? 0}s–${media.audioOut ?? "end"}s`
        : "whole scene";
    const duck =
      media.duckUnderNarration === false
        ? "no duck"
        : `duck ${media.duckLevel ?? `default ${DEFAULT_DUCK_LEVEL}`}`;
    const effective = effectiveSourceGain(media);
    if (evidenceAudibleEnforced(meta) && effective < MIN_AUDIBLE_SOURCE_GAIN) {
      rows.push({
        level: "fail",
        check,
        detail: `source audio is effectively inaudible (volume ${media.volume ?? `default ${DEFAULT_SOURCE_VOLUME}`} × ${duck} = ${effective.toFixed(3)}, below ${MIN_AUDIBLE_SOURCE_GAIN})`,
        fix:
          `Raise media.volume to ${DEFAULT_SOURCE_VOLUME} and duckLevel to ${DEFAULT_DUCK_LEVEL} ` +
          `(effective ${(DEFAULT_SOURCE_VOLUME * DEFAULT_DUCK_LEVEL).toFixed(2)}), or set duckUnderNarration: false ` +
          `when the source sound is itself evidence; if the track has speech or lyrics, keep the effective gain ≥${MIN_AUDIBLE_SOURCE_GAIN} instead of dropping to 0.15.`,
      });
      continue;
    }
    rows.push({
      level: "pass",
      check,
      detail: `source placed (${window}, volume ${media.volume ?? `default ${DEFAULT_SOURCE_VOLUME}`}, ${duck}, effective ${effective.toFixed(2)})`,
    });
  }
  return { rows };
}
