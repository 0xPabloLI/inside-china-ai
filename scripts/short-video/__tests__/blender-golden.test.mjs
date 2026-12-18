/**
 * Golden-image self-check for the two Blender templates (#1852).
 *
 * Renders ONE preview frame per template with the real Blender binary and
 * compares it against a committed golden frame. The point is template rot: a
 * camera / light / geometry edit, a font fallback, or a Blender upgrade that
 * changes the look turns this red in a minute, before a 20–30 minute final
 * render does.
 *
 * Bound to the machine that owns the skill (M2 Pro / Blender 5.3.1): skipped
 * when the Blender binary or the skill dir is absent, which is the case on CI
 * (the suite is also listed in CI_SKIPPED_MACHINE_BOUND in vitest.config.ts).
 *
 * Refresh the goldens after an *intended* look change:
 *   BLENDER_GOLDEN_UPDATE=1 npx vitest run scripts/short-video/__tests__/blender-golden.test.mjs
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import { afterAll, describe, expect, it } from "vitest";

import { findBlenderBinary, resolveSkillDir } from "../lib/blender/render.mjs";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const GOLDEN_DIR = join(HERE, "fixtures", "blender-golden");
const BLENDER = findBlenderBinary();
const SKILL = resolveSkillDir();
const READY = Boolean(
  BLENDER && SKILL && existsSync(join(SKILL, "templates/product_turntable.json")),
);
const UPDATE = process.env.BLENDER_GOLDEN_UPDATE === "1";

// Two renders of the same frame on this machine differ by at most 1/255 on a
// handful of channels (measured 2026-12-18: text_sting 4/2,073,600 channels,
// product_turntable 84/2,073,600). A real look change lands far above these.
const MAX_MEAN_ABS_DIFF = 0.25;
const MAX_CHANNEL_DIFF = 8;

const TEXT_FONT = "/System/Library/Fonts/Hiragino Sans GB.ttc";

let tmp = null;
const workdir = () => {
  tmp ??= mkdtempSync(join(tmpdir(), "blender-golden-"));
  return tmp;
};
afterAll(() => {
  if (tmp) rmSync(tmp, { recursive: true, force: true });
});

/** Run a builder for frame 1 and return the path of its PNG. */
function renderFrame(name, script, args) {
  const out = join(workdir(), name);
  mkdirSync(out, { recursive: true });
  const res = spawnSync(
    BLENDER,
    ["-b", "-P", join(SKILL, "scripts", script), "-f", "1", "--", ...args, "--out", out],
    { encoding: "utf8", timeout: 600_000 },
  );
  expect(res.status, `${script} exited ${res.status}\n${(res.stderr ?? "").slice(-800)}`).toBe(0);
  const png = join(out, "f_0001.png");
  expect(existsSync(png), `${script} wrote no f_0001.png`).toBe(true);
  return png;
}

function expectGolden(renderedPath, goldenName) {
  const goldenPath = join(GOLDEN_DIR, goldenName);
  if (UPDATE) {
    mkdirSync(GOLDEN_DIR, { recursive: true });
    copyFileSync(renderedPath, goldenPath);
  }
  expect(
    existsSync(goldenPath),
    `missing golden ${goldenName} — run with BLENDER_GOLDEN_UPDATE=1`,
  ).toBe(true);

  const got = PNG.sync.read(readFileSync(renderedPath));
  const want = PNG.sync.read(readFileSync(goldenPath));
  expect({ width: got.width, height: got.height }).toEqual({
    width: want.width,
    height: want.height,
  });

  let sum = 0;
  let max = 0;
  for (let i = 0; i < want.data.length; i++) {
    const d = Math.abs(got.data[i] - want.data[i]);
    sum += d;
    if (d > max) max = d;
  }
  const mean = sum / want.data.length;
  expect(mean, `mean |Δ| ${mean.toFixed(3)}/255 vs ${goldenName}`).toBeLessThan(MAX_MEAN_ABS_DIFF);
  expect(max, `max channel Δ vs ${goldenName}`).toBeLessThanOrEqual(MAX_CHANNEL_DIFF);
}

describe.skipIf(!READY)("Blender golden frames (real render)", () => {
  it("text_sting — transparent 中文 gold still matches its golden", () => {
    const png = renderFrame("text-sting", "build_text_scene.py", [
      "--text",
      "开源第一",
      "--res",
      "540x960",
      "--samples",
      "16",
      "--font",
      TEXT_FONT,
      "--style",
      "gold",
    ]);
    expectGolden(png, "text-sting-540x960.png");
  }, 180_000);

  it("product_turntable — preview frame matches its golden", () => {
    const png = renderFrame("product-turntable", "build_scene.py", [
      "--config",
      join(SKILL, "templates/product_turntable.json"),
      "--mode",
      "preview",
    ]);
    expectGolden(png, "product-turntable-preview-540x960.png");
  }, 180_000);
});
