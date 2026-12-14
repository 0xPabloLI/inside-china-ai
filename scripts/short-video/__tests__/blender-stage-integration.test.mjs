/**
 * End-to-end wiring for `mediaStrategy: "blender"` (#1852): Stage 1.5e of the
 * media track must attach a declared render so the Step 1.6 media gate passes,
 * a declared-but-missing render must fail that gate instead of being quietly
 * backfilled, and no stage before 1.5e may spend a sourcing budget on a
 * deterministic scene.
 *
 * The unit suite (`lib/__tests__/blender-attach.test.mjs`) covers the attach
 * helper in isolation. This one runs the real track and then the real gate, so
 * the two halves are proven against each other rather than against a mock.
 */
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { PNG } from "pngjs";
import { runMediaTrack } from "../lib/media-track.mjs";
import { checkFinalMedia } from "../lib/final-media-gate.mjs";
import { skipsMediaSourcing } from "../lib/claim-keywords.mjs";
import { baseDeps, brollStub, makeContentTree, trackCtx } from "./media-track-harness.mjs";

/**
 * A real RGBA PNG. The gate opens the bytes and rejects any image edge under
 * 64px, so a placeholder file would exercise the wrong branch — pngjs is the
 * repo's fixture encoder for exactly this (see final-media-gate.test.mjs).
 */
const PNG_BYTES = PNG.sync.write(
  Object.assign(new PNG({ width: 128, height: 128 }), { data: Buffer.alloc(128 * 128 * 4, 180) }),
);

describe("#1852 blender stage → media gate", () => {
  let base;
  let contentDir;

  beforeEach(() => {
    base = mkdtempSync(join(tmpdir(), "blender-stage-"));
    contentDir = makeContentTree(base);
  });

  afterEach(() => {
    rmSync(base, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  function writeAsset(name = "text_sting.png") {
    const dir = join(base, "content", contentDir, "assets", "blender");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, name), PNG_BYTES);
    return `assets/blender/${name}`;
  }

  function ctx(scenes, over = {}) {
    return trackCtx({
      baseDir: base,
      contentDir,
      scenes,
      broll: brollStub(),
      deps: baseDeps(),
      ...over,
    });
  }

  function scene(overrides = {}) {
    return {
      id: 1,
      visualType: "narrative",
      voiceover: "v",
      mediaStrategy: "blender",
      blender: { asset: "assets/blender/text_sting.png", template: "text_sting" },
      ...overrides,
    };
  }

  it("attaches the declared render and clears the final media gate", async () => {
    writeAsset();
    const scenes = [scene()];

    await runMediaTrack(ctx(scenes));

    expect(scenes[0].media).toMatchObject({
      type: "image",
      path: "assets/blender/text_sting.png",
      source: "blender:text_sting",
      upscale: false,
    });

    const gate = checkFinalMedia({ scenes, contentDir: join(base, "content", contentDir) });
    expect(gate.pass).toBe(true);
    expect(gate.failures).toEqual([]);
  });

  it("leaves a missing render unattached so the gate fails on it", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const scenes = [scene({ blender: { asset: "assets/blender/absent.png" } })];

    await runMediaTrack(ctx(scenes));

    expect(scenes[0].media).toBeUndefined();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("file not found"));

    const gate = checkFinalMedia({ scenes, contentDir: join(base, "content", contentDir) });
    expect(gate.pass).toBe(false);
    expect(gate.failures.map((f) => f.reason)).toContain("missing-media");
  });

  it("keeps the render as a backdrop when the scene already has primary media", async () => {
    writeAsset();
    writeFileSync(join(base, "content", contentDir, "sourced.png"), PNG_BYTES);
    const scenes = [scene({ media: { type: "image", path: "sourced.png" } })];

    await runMediaTrack(ctx(scenes));

    expect(scenes[0].media.path).toBe("sourced.png");
    expect(scenes[0].media.backdrop).toMatchObject({
      path: "assets/blender/text_sting.png",
      source: "blender:text_sting",
    });
    const gate = checkFinalMedia({ scenes, contentDir: join(base, "content", contentDir) });
    expect(gate.pass).toBe(true);
  });

  it("never stock-sources a blender scene", async () => {
    // `broll: null` on purpose: with a b-roll module present its own
    // `shouldSourceStock` would mask this, and the exclusion under test is the
    // track's own `skipsMediaSourcing` filter. The second scene keeps the
    // assertion honest — a default strategy with no media does reach the
    // sourcer, so a broken filter shows up as two calls, not one.
    const sourcer = vi.fn(async () => {});
    const blender = scene();
    const plain = { id: 2, visualType: "narrative", voiceover: "w" };
    expect(skipsMediaSourcing(blender)).toBe(true);
    expect(skipsMediaSourcing(plain)).toBe(false);

    const c = ctx([blender, plain], { broll: null, deps: baseDeps({ sourcerMain: sourcer }) });

    await runMediaTrack(c);

    expect(sourcer).toHaveBeenCalledTimes(1);
  });
});
