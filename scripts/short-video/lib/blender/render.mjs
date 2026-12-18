/**
 * Auto-render plan for `mediaStrategy: "blender"` (#1852, proposal §9 step 3).
 *
 * The declaration stays the contract: a scene names a template, this module
 * turns that into the exact commands that produce `blender.asset`, and the CLI
 * (`scripts/short-video/render-blender.mjs`) runs them. Nothing here executes —
 * planning is pure, so the dry run and the tests never need Blender.
 *
 * Two render kinds, because the skill ships two builders:
 *
 *   still  `text_sting` → build_text_scene.py, one frame, PNG with alpha
 *   clip   any `templates/<name>.json` → build_scene.py frames → ffmpeg mp4
 *
 * The bpy side lives in the skill (`~/.agents/skills/blender-video`), never
 * here: this repo consumes artefacts, and duplicating scene-building code would
 * put Metal/Blender-version assumptions in CI's path.
 */
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { extname, isAbsolute, join, relative } from "node:path";

/** Frames land here under the content dir; never inside the asset path. */
const FRAMES_DIR = "output/blender-frames";

/** FFmpeg defaults mirror the skill's own documented encode. */
const ENCODE = {
  crf: "16",
  preset: "slow",
  pixFmt: "yuv420p",
};

/** Where a Blender binary may live — shared with `probe-blender.mjs`. */
function blenderBinaryCandidates(env = process.env) {
  return [
    env.BLENDER_BIN,
    join(homedir(), "Applications/Blender.app/Contents/MacOS/Blender"),
    "/Applications/Blender.app/Contents/MacOS/Blender",
    "/usr/local/bin/blender",
    "/opt/homebrew/bin/blender",
  ].filter(Boolean);
}

export function findBlenderBinary({ env = process.env, exists = existsSync } = {}) {
  return blenderBinaryCandidates(env).find((p) => exists(p)) ?? null;
}

/** Where the skill may live, in the order a machine usually has it. */
function skillDirCandidates(env = process.env) {
  return [
    env.BLENDER_SKILL_DIR,
    join(homedir(), ".agents/skills/blender-video"),
    join(homedir(), "Doubao/skills/blender-video"),
  ].filter(Boolean);
}

export function resolveSkillDir({ env = process.env, exists = existsSync } = {}) {
  for (const dir of skillDirCandidates(env)) {
    if (exists(join(dir, "scripts/build_scene.py"))) return dir;
  }
  return null;
}

/** The one template that renders as a still instead of a clip. */
export function renderKindFor(template) {
  return template === "text_sting" ? "still" : "clip";
}

/** A template's `[w, h]` (or "WxH") as the builder's `--res` value. */
function resolutionArg(value) {
  if (Array.isArray(value) && value.length === 2 && value.every((n) => Number(n) > 0)) {
    return `${Math.round(value[0])}x${Math.round(value[1])}`;
  }
  if (typeof value === "string" && /^\d+x\d+$/i.test(value.trim())) {
    return value.trim().toLowerCase();
  }
  return null;
}

/**
 * Defaults of a still template (`templates/<name>.json`) when the skill ships
 * one. Before `text_sting.json` existed the still branch carried its own
 * literals, so a skill without the file still renders with the same fallbacks.
 */
function readStillTemplate(skillDir, template) {
  const p = join(skillDir, "templates", `${template}.json`);
  if (!existsSync(p)) return null;
  try {
    const json = JSON.parse(readFileSync(p, "utf8"));
    return json && typeof json === "object" ? json : null;
  } catch {
    return null;
  }
}

/**
 * Turn one scene declaration into a render plan.
 *
 * @returns {{plan: object}|{skip: string}|{error: string}}
 */
export function planSceneRender(scene, opts = {}) {
  const { contentDir, skillDir, force = false, exists = existsSync } = opts;
  const block = scene?.blender;
  if (!block || typeof block !== "object") return { error: "missing `blender` object" };

  const asset = typeof block.asset === "string" ? block.asset.trim() : "";
  if (!asset) return { error: "missing `blender.asset`" };
  const template = typeof block.template === "string" ? block.template.trim() : "";
  if (!template) return { error: "missing `blender.template` — nothing to render from" };

  const absAsset = isAbsolute(asset) ? asset : join(contentDir, asset);
  if (exists(absAsset) && !force) return { skip: `already on disk: ${asset}` };

  const kind = renderKindFor(template);
  const framesDir = join(contentDir, FRAMES_DIR, String(scene.id));
  const res = block.resolution ?? null;

  if (kind === "still") {
    const text = typeof block.text === "string" ? block.text.trim() : "";
    if (!text) return { error: "missing `blender.text` — the still template renders a string" };
    const ext = extname(asset).toLowerCase();
    if (ext !== ".png") return { error: `text_sting writes PNG; asset is "${ext}"` };
    // Like a clip template, `templates/text_sting.json` owns the defaults.
    const defaults = readStillTemplate(skillDir, template) ?? {};
    const samples = block.samples ?? (Number(defaults.samples) > 0 ? Number(defaults.samples) : 32);
    const stillRes = res ?? resolutionArg(defaults.resolution) ?? "1080x1920";
    const font = block.font ?? (typeof defaults.font === "string" ? defaults.font : null);
    const style = typeof defaults.style === "string" ? defaults.style : null;
    const opaque = defaults.alpha === false;
    return {
      plan: {
        sceneId: scene.id,
        kind,
        template,
        asset,
        absAsset,
        framesDir,
        steps: [
          {
            label: `Blender still "${text}"`,
            cmd: "blender",
            args: [
              "-b",
              "-P",
              join(skillDir, "scripts/build_text_scene.py"),
              "-f",
              "1",
              "--",
              "--text",
              text,
              "--out",
              framesDir,
              "--res",
              stillRes,
              "--samples",
              String(samples),
              ...(font ? ["--font", font] : []),
              ...(style ? ["--style", style] : []),
              ...(opaque ? ["--opaque"] : []),
            ],
          },
          // The builder writes `f_0001.png`; the declaration names the final file.
          { label: "place frame", cmd: "move", from: join(framesDir, "f_0001.png"), to: absAsset },
        ],
      },
    };
  }

  const templatePath = join(skillDir, "templates", `${template}.json`);
  if (!exists(templatePath)) {
    return {
      error: `unknown template "${template}" — expected ${relative(skillDir, templatePath)} in the skill`,
    };
  }
  // The template owns the frame rate: `build_scene.py` has no `--fps`, so encoding
  // at anything else silently retimes the clip (a 24-frame, 1 s render played at
  // 12 fps became a 2 s slow-motion shot on the first real run).
  let templateFps = 24;
  try {
    const json = JSON.parse(readFileSync(templatePath, "utf8"));
    if (Number(json.fps) > 0) templateFps = Number(json.fps);
  } catch {
    // A malformed template is the builder's problem; fps falls back and the
    // render itself will report it.
  }
  if (block.fps != null && Number(block.fps) !== templateFps) {
    return {
      error: `blender.fps ${block.fps} disagrees with ${template}.json (${templateFps} fps) — the builder cannot change fps, so encode at the template's rate`,
    };
  }
  const fps = Number(block.fps ?? templateFps);
  const steps = [
    {
      label: `Blender clip "${template}"`,
      cmd: "blender",
      args: [
        "-b",
        "-P",
        join(skillDir, "scripts/build_scene.py"),
        "-a",
        "--",
        "--config",
        templatePath,
        "--out",
        framesDir,
        "--mode",
        "final",
        ...(res ? ["--res", res] : []),
        ...(block.samples ? ["--samples", String(block.samples)] : []),
        ...(block.duration ? ["--duration", String(block.duration)] : []),
        ...(block.orbit ? ["--orbit", String(block.orbit)] : []),
      ],
    },
    {
      label: "encode mp4",
      cmd: "ffmpeg",
      args: [
        "-y",
        "-framerate",
        String(fps),
        "-i",
        join(framesDir, "f_%04d.png"),
        "-c:v",
        "libx264",
        "-preset",
        ENCODE.preset,
        "-crf",
        ENCODE.crf,
        "-pix_fmt",
        ENCODE.pixFmt,
        "-movflags",
        "+faststart",
        absAsset,
      ],
    },
  ];
  return { plan: { sceneId: scene.id, kind, template, asset, absAsset, framesDir, steps } };
}

/**
 * Plan every blender scene in a pack.
 *
 * @returns {{plans: Array, skipped: Array<{id: any, reason: string}>, errors: Array<{id: any, error: string}>}}
 */
export function planPackRender(scenes, opts = {}) {
  const plans = [];
  const skipped = [];
  const errors = [];
  for (const scene of scenes ?? []) {
    if (scene?.mediaStrategy !== "blender") continue;
    const out = planSceneRender(scene, opts);
    if (out.plan) plans.push(out.plan);
    else if (out.skip) skipped.push({ id: scene.id, reason: out.skip });
    else errors.push({ id: scene.id, error: out.error });
  }
  return { plans, skipped, errors };
}
