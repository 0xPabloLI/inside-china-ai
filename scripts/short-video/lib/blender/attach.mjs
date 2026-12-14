/**
 * `mediaStrategy: "blender"` — deterministic self-made media (#1852).
 *
 * The file is produced out of band (`blender -b -P build_scene.py`, see the
 * `blender-video` skill) and declared by path. Step 1.5e attaches it to
 * `scene.media` in memory, exactly like a sourcing patch or a B-roll winner:
 * scene-data is never rewritten, so a rerun starts from the declared intent.
 *
 * Why a declared path instead of an in-pipeline render: rendering needs a
 * specific machine (GPU, Blender build, fonts). Keeping the render out of the
 * pipeline means CI and any laptop can still run the build — the asset is a
 * checked-in artefact, not a runtime dependency. Auto-render from
 * `blender.template` is a later rung; the declaration shape does not change.
 *
 * Contract:
 *
 *   scene.mediaStrategy = "blender"
 *   scene.blender = {
 *     asset: "assets/blender/<name>.mp4",  // required, relative to content dir
 *     template: "product_turntable",       // optional provenance
 *     type: "video" | "image",             // optional, inferred from extension
 *     animation: "fade",                   // optional
 *     volume: 0,                           // optional, video only
 *     upscale: false,                      // optional
 *   }
 */

import { existsSync } from "node:fs";
import { extname, isAbsolute, join } from "node:path";

const VIDEO_EXT = new Set([".mp4", ".webm", ".mov"]);
const IMAGE_EXT = new Set([".png", ".jpg", ".jpeg", ".webp"]);

/** True when this media object was produced by this module (any pass, any path). */
function isBlenderSourced(media) {
  return media?.source === "blender" || media?.source?.startsWith("blender:") === true;
}

/** Scenes that opted into the deterministic rung. */
export function blenderScenes(scenes) {
  return (scenes ?? []).filter((scene) => scene?.mediaStrategy === "blender");
}

/**
 * Validate one scene's `blender` block. Returns `{ request }` or `{ error }`.
 * Pure: no filesystem access, so tests can cover it without fixtures.
 */
export function resolveBlenderRequest(scene) {
  const block = scene?.blender;
  if (!block || typeof block !== "object") {
    return { error: 'missing `blender` object (expected `{ asset: "assets/blender/<file>" }`)' };
  }
  const asset = typeof block.asset === "string" ? block.asset.trim() : "";
  if (!asset) {
    return {
      error: "missing `blender.asset` (path to the rendered file, relative to the content dir)",
    };
  }
  const ext = extname(asset).toLowerCase();
  const inferred = VIDEO_EXT.has(ext) ? "video" : IMAGE_EXT.has(ext) ? "image" : null;
  const declared = block.type === "video" || block.type === "image" ? block.type : null;
  const type = declared ?? inferred;
  if (!type) {
    return { error: `unsupported extension "${ext}" — expected mp4/webm/mov or png/jpg/webp` };
  }
  if (inferred && declared && inferred !== declared) {
    return { error: `blender.type "${declared}" disagrees with extension "${ext}"` };
  }
  const template = typeof block.template === "string" ? block.template.trim() : "";
  const animation = typeof block.animation === "string" ? block.animation : "fade";
  const upscale = block.upscale === true;
  const volume =
    type === "video" ? (typeof block.volume === "number" ? block.volume : 0) : undefined;
  return { request: { asset, type, template, animation, upscale, volume } };
}

/**
 * Attach every declared blender asset to its scene (in memory).
 *
 * @param {Array<object>} scenes mutable scene objects
 * @param {{contentDir?: string, fileExists?: (p: string) => boolean}} [opts]
 * @returns {{attached: Array, missing: Array, skipped: Array}}
 *   `missing` is a hard failure for the caller to surface — never fall back to
 *   sourcing or generation, that would hide a broken declaration.
 */
export function attachDeclaredBlenderMedia(scenes, opts = {}) {
  const contentDir = opts.contentDir ?? process.cwd();
  const fileExists = opts.fileExists ?? existsSync;
  const attached = [];
  const missing = [];
  const skipped = [];

  for (const scene of blenderScenes(scenes)) {
    // #299: an explicit media:null is a deliberate waiver — never overwrite it.
    if ("media" in scene && scene.media === null) {
      skipped.push({ id: scene.id, reason: "media:null waiver" });
      continue;
    }
    // A sourced or generated primary outranks a declared one; the render is
    // still available as the backdrop if the scene asks for it.
    const resolved = resolveBlenderRequest(scene);
    if (resolved.error) {
      missing.push({ id: scene.id, error: resolved.error });
      continue;
    }
    const { asset, type, template, animation, upscale, volume } = resolved.request;
    const abs = isAbsolute(asset) ? asset : join(contentDir, asset);
    if (!fileExists(abs)) {
      missing.push({ id: scene.id, error: `file not found: ${asset}` });
      continue;
    }
    const media = {
      type,
      path: asset,
      source: template ? `blender:${template}` : "blender",
      animation,
      upscale,
    };
    if (type === "video") media.volume = volume;
    if (scene.media) {
      // Re-running the track on the same objects (a retry inside one process)
      // must not turn the render into its own backdrop: the first pass already
      // put this file in `media`, and a second pass would make the renderer
      // paint it twice. Path equality alone is not enough — Stage 1.5b upscale
      // runs before this stage and rewrites `media.path` to its own output when
      // the declaration asked for `upscale: true`, so the guard also keys on
      // this module's provenance, which nothing else writes.
      if (scene.media.path === asset || isBlenderSourced(scene.media)) {
        skipped.push({ id: scene.id, reason: "already attached" });
        continue;
      }
      if (scene.media.backdrop) {
        skipped.push({ id: scene.id, reason: "already has media + backdrop" });
        continue;
      }
      scene.media.backdrop = media;
      attached.push({ id: scene.id, path: asset, type, landed: "backdrop" });
      continue;
    }
    scene.media = media;
    attached.push({ id: scene.id, path: asset, type, landed: "media" });
  }

  return { attached, missing, skipped };
}
