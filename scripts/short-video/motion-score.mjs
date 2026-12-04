#!/usr/bin/env node
/**
 * motion-score.mjs — measure per-clip motion energy for a content pack (#1744).
 *
 * The preflight computes the same scores automatically; this CLI is the
 * authoring view: it prints every bound clip on the shared 0-100 scale, the
 * hook-vs-best verdict, and the optional meta values to record.
 *
 * Usage:
 *   node scripts/short-video/motion-score.mjs --content <slug> [--json] [--check]
 *   node scripts/short-video/motion-score.mjs --content <slug> --window-ms 1500
 *
 * Exit codes: 0 success (and no violation), 1 with --check when the hook is
 * materially slower than the strongest clip and no reason is declared, 2 usage
 * or load failure.
 */

import { basename, dirname, join, resolve } from "path";
import { fileURLToPath } from "url";
import {
  collectMotionScores,
  evaluateHookMotion,
  HOOK_MOTION_TOLERANCE,
  MOTION_SAMPLE,
} from "./lib/motion-score.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const getArg = (name) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 && index + 1 < args.length ? args[index + 1] : null;
};

const content = getArg("content");
if (!content) {
  console.error(
    "usage: node scripts/short-video/motion-score.mjs --content <slug> [--json] [--check] [--window-ms 2000]",
  );
  process.exit(2);
}

const contentDir = join(__dirname, "content", content);
const windowMs = Number(getArg("window-ms")) || MOTION_SAMPLE.windowMs;
const json = args.includes("--json");
const check = args.includes("--check");

let scenes;
let meta = {};
try {
  const mod = await import(`file://${join(contentDir, "scene-data.mjs")}`);
  scenes = mod.scenes || mod.default?.scenes;
} catch (error) {
  console.error(`❌ cannot load content pack ${content}: ${error.message}`);
  process.exit(2);
}
try {
  const metaMod = await import(`file://${join(contentDir, "meta.mjs")}`);
  meta = metaMod.meta || {};
} catch {
  // meta.mjs is optional; the motion comparison works without it.
}
if (!Array.isArray(scenes) || scenes.length === 0) {
  console.error(`❌ ${content}: scene-data.mjs has no scenes`);
  process.exit(2);
}

const { scores, errors } = collectMotionScores(scenes, resolve(contentDir), { windowMs });
const verdict = evaluateHookMotion(scenes, meta, scores);

if (json) {
  console.log(
    JSON.stringify(
      {
        content,
        windowMs,
        sample: MOTION_SAMPLE,
        scores,
        errors,
        verdict,
      },
      null,
      2,
    ),
  );
} else {
  console.log(
    `\n🎞️  Motion score — ${content} (first ${windowMs}ms, ${MOTION_SAMPLE.fps}fps, ${MOTION_SAMPLE.width}×${MOTION_SAMPLE.height} gray)\n`,
  );
  for (const scene of scenes) {
    const entry = scores[scene.id];
    if (!entry) continue;
    const label = basename(scene.media.path);
    console.log(
      `  scene ${String(scene.id).padEnd(3)} ${label.padEnd(32)} ` +
        `${String(entry.score).padStart(3)}/100   mean ${entry.meanDiff.toFixed(2)}   cuts ${entry.cutCount}`,
    );
  }
  for (const [sceneId, message] of Object.entries(errors)) {
    console.log(`  scene ${sceneId}: unavailable — ${message}`);
  }
  if (verdict) {
    console.log(
      `\n  hook ${verdict.hookScore}/100 vs best ${verdict.maxScore}/100 ` +
        `(scene ${verdict.bestScene?.id ?? "?"}) → ratio ${verdict.ratio}`,
    );
    if (verdict.violates) {
      console.log(
        `  ⚠️  below ${HOOK_MOTION_TOLERANCE} and no declared reason — open on the stronger clip or record why not.`,
      );
    } else {
      console.log(
        `  ${verdict.reason ? `declared reason: ${verdict.reason}` : "within tolerance"}`,
      );
    }
    console.log(
      `\n  Optional record: meta.hookMotionScore = ${verdict.hookScore}; ` +
        `meta.maxMotionScore = ${verdict.maxScore};`,
    );
  } else {
    console.log(
      "\n  No hook-vs-best comparison (needs a video hook and one other renderable clip).",
    );
  }
}

if (check && verdict?.violates) process.exit(1);
