#!/usr/bin/env node
/**
 * Render a pack's `mediaStrategy: "blender"` scenes and backfill `blender.asset`
 * (#1852, proposal §9 step 3).
 *
 * This is the manual rung the pipeline deliberately does not reach for: station
 * 1.5e only *attaches* an asset that already exists, so before this CLI a human
 * had to render by hand and copy the file into place. Rendering stays out of the
 * media track because it needs a specific machine (Metal/GPU, Blender >= 4.2,
 * CJK fonts); CI has none of that.
 *
 * Usage:
 *   node scripts/short-video/render-blender.mjs --content <pack> [--scene <id>]
 *        [--force] [--dry-run] [--skill-dir <dir>] [--blender <bin>]
 *
 * Contract:
 *   - plans come from `lib/blender/render.mjs`; `--dry-run` prints exactly what
 *     would run and touches nothing;
 *   - an asset already on disk is left alone unless `--force`;
 *   - a scene whose declaration cannot produce a file is an error, never a
 *     silent skip — the media gate would otherwise report "missing" later,
 *     far from the cause;
 *   - exit 0 only when every planned scene produced its asset.
 */

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, realpathSync, renameSync } from "node:fs";
import { dirname, isAbsolute, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { findBlenderBinary, planPackRender, resolveSkillDir } from "./lib/blender/render.mjs";

const USAGE = `usage: node scripts/short-video/render-blender.mjs --content <pack> [--scene <id>]
                                              [--force] [--dry-run]
                                              [--skill-dir <dir>] [--blender <bin>]`;

function parseArgs(argv) {
  const out = {
    content: null,
    scene: null,
    force: false,
    dryRun: false,
    skillDir: null,
    blender: null,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--content") out.content = argv[++i];
    else if (a === "--scene") out.scene = argv[++i];
    else if (a === "--force") out.force = true;
    else if (a === "--dry-run") out.dryRun = true;
    else if (a === "--skill-dir") out.skillDir = argv[++i];
    else if (a === "--blender") out.blender = argv[++i];
    else if (a === "--help" || a === "-h") out.help = true;
    else throw new Error(`unknown argument: ${a}`);
  }
  return out;
}

/** main.mjs imports `./content/<pack>/scene-data.mjs`; stay identical here. */
async function loadSceneData(packDir) {
  const file = join(packDir, "scene-data.mjs");
  if (!existsSync(file)) throw new Error(`no scene data at ${file}`);
  const mod = await import(pathToFileURL(file).href);
  if (!Array.isArray(mod.default)) throw new Error(`${file} must default-export a scenes array`);
  return mod.default;
}

function formatStep(step) {
  if (step.cmd === "move") return `move ${step.from} → ${step.to}`;
  return `${step.cmd} ${step.args.map((a) => (/\s/.test(a) ? JSON.stringify(a) : a)).join(" ")}`;
}

export function runStep(step, { cwd }) {
  if (step.cmd === "move") {
    mkdirSync(dirname(step.to), { recursive: true });
    renameSync(step.from, step.to);
    return;
  }
  const res = spawnSync(step.cmd, step.args, { cwd, stdio: "inherit" });
  if (res.error) throw new Error(`${step.label}: ${res.error.message}`);
  if (res.status !== 0) throw new Error(`${step.label}: exit ${res.status}`);
}

export async function main(argv = process.argv.slice(2), deps = {}) {
  const {
    log = console.log,
    error = console.error,
    exists = existsSync,
    run = runStep,
    // Packs live beside `main.mjs` under `scripts/short-video/content/`, so the
    // default root is this script's own directory, not the repo root.
    root = import.meta.dirname,
  } = deps;

  let args;
  try {
    args = parseArgs(argv);
  } catch (err) {
    error(`❌ ${err.message}\n${USAGE}`);
    return 2;
  }
  if (args.help) {
    log(USAGE);
    return 0;
  }
  if (!args.content) {
    error(`❌ --content is required\n${USAGE}`);
    return 2;
  }

  const contentDir = isAbsolute(args.content) ? args.content : join(root, "content", args.content);
  const scenes = await loadSceneData(contentDir);
  const filtered = args.scene ? scenes.filter((s) => String(s.id) === String(args.scene)) : scenes;
  if (args.scene && filtered.length === 0) {
    error(`❌ no scene "${args.scene}" in ${args.content}`);
    return 2;
  }

  const skillDir = args.skillDir ?? resolveSkillDir({ exists });
  const blender = args.blender ?? findBlenderBinary({ exists });

  const { plans, skipped, errors } = planPackRender(filtered, {
    contentDir,
    skillDir,
    force: args.force,
    exists,
  });

  for (const s of skipped) log(`· scene ${s.id}: ${s.reason}`);
  if (errors.length > 0) {
    for (const e of errors) error(`❌ scene ${e.id}: ${e.error}`);
    return 1;
  }
  if (plans.length === 0) {
    log(
      skipped.length > 0
        ? "✅ nothing to render — every blender asset is already on disk"
        : '· no scenes declare mediaStrategy "blender"',
    );
    return 0;
  }

  // Probe before promising anything: a machine without Blender fails here with
  // one clear line instead of a half-rendered pack.
  if (!blender && !args.dryRun) {
    error("❌ Blender not found (set BLENDER_BIN or pass --blender)");
    error("   → run node scripts/short-video/probe-blender.mjs to see what is missing");
    return 1;
  }
  if (!skillDir) {
    error("❌ blender-video skill not found (set BLENDER_SKILL_DIR or pass --skill-dir)");
    return 1;
  }

  log(`Blender: ${blender ?? "(dry run)"}`);
  log(`Skill:   ${skillDir}`);

  let failed = 0;
  for (const plan of plans) {
    log(`\n▶ scene ${plan.sceneId} — ${plan.template} (${plan.kind}) → ${plan.asset}`);
    let ok = true;
    // ffmpeg writes the clip straight to `blender.asset`, so the directory has
    // to exist before the encoder runs: on a fresh pack it does not, and
    // ffmpeg says "No such file or directory" (exit 254) only after all 144
    // frames rendered. The still's `move` step creates its own parent.
    // Same per-scene catch as a failed step: a path segment occupied by a file
    // (ENOTDIR) has to be one named error, not an unhandled rejection that
    // silently skips every later scene.
    try {
      if (!args.dryRun) mkdirSync(dirname(plan.absAsset), { recursive: true });
    } catch (err) {
      error(`❌ scene ${plan.sceneId}: ${err.message}`);
      failed += 1;
      continue;
    }
    for (const step of plan.steps) {
      const shown =
        blender && step.cmd === "blender"
          ? formatStep({ ...step, cmd: blender })
          : formatStep(step);
      if (args.dryRun) {
        log(`  $ ${shown}`);
        continue;
      }
      log(`  $ ${shown}`);
      try {
        run(step.cmd === "blender" ? { ...step, cmd: blender } : step, { cwd: skillDir });
      } catch (err) {
        error(`❌ scene ${plan.sceneId}: ${err.message}`);
        failed += 1;
        ok = false;
        break;
      }
    }
    if (!args.dryRun && ok) {
      log(`  ✅ ${plan.asset}`);
    }
  }

  if (args.dryRun) {
    log("\n(dry run — nothing rendered)");
    return 0;
  }
  if (failed > 0) {
    error(`\n${failed} scene(s) failed`);
    return 1;
  }
  log("\n✅ rendered — rerun the media track so stage 1.5e attaches the assets");
  return 0;
}

// Real paths on both sides: `~/Doubao/skills` is a symlink to `~/.agents/skills`,
// so comparing the invoked path to `import.meta.url` would never match (#1852).
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(await main());
}
