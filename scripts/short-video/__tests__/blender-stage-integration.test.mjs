/**
 * End-to-end wiring for `mediaStrategy: "blender"` (#1852): Stage 1.5e of the
 * media track must attach a declared render so the Step 1.6 media gate passes,
 * and a declared-but-missing render must fail that gate instead of being
 * silently backfilled by sourcing or generation.
 *
 * The unit suite (`lib/__tests__/blender-attach.test.mjs`) covers the attach
 * helper in isolation. This one runs the real track and then the real gate, so
 * the two halves are proven against each other rather than against a mock.
 */
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "fs";
import { deflateSync } from "zlib";
import { tmpdir } from "os";
import { join } from "path";
import { runMediaTrack } from "../lib/media-track.mjs";
import { checkFinalMedia } from "../lib/final-media-gate.mjs";

/**
 * A real RGBA PNG of the given size. The gate opens the bytes and enforces a
 * 64px minimum edge, so a stub file (or a 1×1) can never stand in for a render.
 */
function makePng(width = 128, height = 128) {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y += 1) {
    const row = y * (1 + width * 4);
    raw[row] = 0; // filter: none
    for (let x = 0; x < width; x += 1) {
      const p = row + 1 + x * 4;
      raw[p] = 40;
      raw[p + 1] = 90;
      raw[p + 2] = 160;
      raw[p + 3] = 255;
    }
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const PNG = makePng();

describe("#1852 blender stage → media gate", () => {
  let base;
  let contentDir;

  beforeEach(() => {
    base = mkdtempSync(join(tmpdir(), "blender-stage-"));
    contentDir = "c";
    mkdirSync(join(base, "content", contentDir, "assets", "blender"), { recursive: true });
  });

  afterEach(() => {
    rmSync(base, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  function ctx(scenes) {
    return {
      scenes,
      contentDir,
      baseDir: base,
      broll: null,
      deps: {
        sourcerMain: async () => {},
        runEvidenceCaptures: async () => ({
          manifest: false,
          captured: [],
          skipped: [],
          errors: [],
          uncovered: [],
        }),
        autoUpscaleIfNeeded: () => ({ upscaled: false }),
        closeVisualAnalyzer: async () => {},
      },
    };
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
    writeFileSync(join(base, "content", contentDir, "assets/blender/text_sting.png"), PNG);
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
    writeFileSync(join(base, "content", contentDir, "assets/blender/text_sting.png"), PNG);
    writeFileSync(join(base, "content", contentDir, "sourced.png"), PNG);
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

  it("does not source stock for a blender scene", async () => {
    writeFileSync(join(base, "content", contentDir, "assets/blender/text_sting.png"), PNG);
    const sourcer = vi.fn(async () => {});
    const c = ctx([scene()]);
    c.deps.sourcerMain = sourcer;

    await runMediaTrack(c);

    // The sourcing stage runs for the track as a whole, but a strategy whose
    // plan is sourceStock:false must not be in its work list.
    const sourced = sourcer.mock.calls.flatMap((call) => call[0]?.scenes ?? []);
    expect(sourced.some((s) => s.mediaStrategy === "blender")).toBe(false);
  });
});
