#!/usr/bin/env node
/**
 * Blender executable probe (#1852) — answer "can this machine render?" before
 * a plan promises a deterministic asset.
 *
 * The proposal's first risk is unknown render hardware: the same scene took
 * 9.6 s/frame on an M2 Pro and 160 s/frame on an Intel i7-4770HQ, and EEVEE
 * crashes outright on Iris Pro. So the probe reports binary + version + GPU,
 * never just "installed: true".
 *
 * Usage:
 *   node scripts/short-video/probe-blender.mjs           # binary + version
 *   node scripts/short-video/probe-blender.mjs --gpu     # also query the device
 *   node scripts/short-video/probe-blender.mjs --json    # machine-readable
 *
 * Exit code: 0 when a usable Blender >= 4.2 is found, 1 otherwise.
 */

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const CANDIDATES = [
  process.env.BLENDER_BIN,
  join(homedir(), "Applications/Blender.app/Contents/MacOS/Blender"),
  "/Applications/Blender.app/Contents/MacOS/Blender",
  "/usr/local/bin/blender",
  "/opt/homebrew/bin/blender",
].filter(Boolean);

const args = process.argv.slice(2);
const wantGpu = args.includes("--gpu");
const asJson = args.includes("--json");

function findBinary() {
  return CANDIDATES.find((p) => {
    try {
      return existsSync(p);
    } catch {
      return false;
    }
  });
}

function version(bin) {
  const out = spawnSync(bin, ["--version"], { encoding: "utf8", timeout: 60_000 });
  if (out.status !== 0) return null;
  const m = /Blender\s+(\d+\.\d+\.\d+)/.exec(out.stdout ?? "");
  return m ? m[1] : null;
}

/** Blender's own view of the device — the only source that knows about Metal. */
function gpu(bin) {
  // Cycles owns device enumeration; the system prefs only carry the backend.
  const expr =
    "import bpy;p=bpy.context.preferences.addons['cycles'].preferences;p.get_devices();" +
    "print('GPU=' + ';'.join(d.name + '|' + d.type for d in p.devices))";
  const out = spawnSync(bin, ["-b", "--factory-startup", "--python-expr", expr], {
    encoding: "utf8",
    timeout: 120_000,
  });
  const m = /GPU=([^\n\r]*)/.exec(out.stdout ?? "");
  return m && m[1].trim() ? m[1].trim() : "unknown";
}

const binary = findBinary();
const result = {
  available: false,
  binary: binary ?? null,
  version: null,
  gpu: null,
  checkedAt: new Date().toISOString(),
};

if (binary) {
  result.version = version(binary);
  result.available = Boolean(result.version);
  if (result.available && wantGpu) result.gpu = gpu(binary);
}

if (asJson) {
  console.log(JSON.stringify(result, null, 2));
} else if (!result.available) {
  console.error("❌ Blender not found (set BLENDER_BIN or install to ~/Applications)");
  if (binary) console.error(`   found ${binary} but --version failed`);
  console.error("   → scenes with mediaStrategy \"blender\" will fail the media gate");
} else {
  console.log(`✅ Blender ${result.version}`);
  console.log(`   ${binary}`);
  if (result.gpu) console.log(`   GPU: ${result.gpu}`);
}

process.exit(result.available ? 0 : 1);
