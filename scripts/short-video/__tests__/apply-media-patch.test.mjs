/**
 * Tests for apply-media-patch.mjs — human review summary formatting.
 *
 * Spec §4.7: Output review summary as comments, NOT as copyable fields.
 * The media object keeps existing MediaField shape — no analysis or focusAnalysis.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { execSync } from "child_process";
import {
  writeFileSync,
  mkdirSync,
  rmSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
} from "fs";
import { join, dirname } from "path";
import { tmpdir } from "os";
import { fileURLToPath } from "url";
import {
  formatFocusSummary,
  formatPatchEntry,
  formatMediaPatch,
} from "../lib/review-media-patch.mjs";
import { applyAssignedMedia } from "../lib/apply-media-patch.mjs";
import * as applyLib from "../lib/apply-media-patch.mjs";
import * as reviewLib from "../lib/review-media-patch.mjs";
import {
  applyPatchesToText,
  validatePatchEntry as validateCliPatchEntry,
  detectConflict,
  listScenes,
} from "../apply-media-patch.mjs";
import { parsePatchPayload } from "../lib/media-patch-format.mjs";
import { MEDIA_FIELD_KEYS } from "../lib/media-field-schema.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const OUTPUT_DIR = join(__dirname, "..", "output");

describe("formatFocusSummary", () => {
  it("formats ok status with protected regions and saliency", () => {
    const fa = {
      status: "ok",
      errorCode: null,
      frame: { width: 1920, height: 1080, orientation: "landscape", orientationNormalized: true },
      protectedRegions: [
        {
          rect: [0.1, 0.2, 0.3, 0.4],
          kind: "face",
          confidence: null,
          confidenceKind: "not_provided",
        },
      ],
      saliency: { available: true, dispersion: 0.063, centroid: [0.5, 0.6] },
    };
    const result = formatFocusSummary(fa);
    expect(result).toContain("Focus Analysis: ok");
    expect(result).toContain("Protected Regions (1)");
    expect(result).toContain("face: [0.100, 0.200, 0.300, 0.400]");
    expect(result).toContain("Saliency: available");
    expect(result).toContain("dispersion: 0.063");
  });

  it("formats partial status (saliency unavailable but regions present)", () => {
    const fa = {
      status: "partial",
      errorCode: "saliency_compute_failed",
      protectedRegions: [
        {
          rect: [0.1, 0.2, 0.1, 0.2],
          kind: "face",
          confidence: null,
          confidenceKind: "not_provided",
        },
      ],
      saliency: { available: false, dispersion: 0.0, centroid: [0.5, 0.5] },
    };
    const result = formatFocusSummary(fa);
    expect(result).toContain("Focus Analysis: partial");
    expect(result).toContain("Protected Regions (1)");
    expect(result).toContain("Saliency: unavailable");
  });

  it("formats low_information status", () => {
    const fa = {
      status: "low_information",
      errorCode: null,
      protectedRegions: [],
      saliency: { available: true, dispersion: 0.005, centroid: [0.5, 0.5] },
    };
    const result = formatFocusSummary(fa);
    expect(result).toContain("low_information");
    expect(result).toContain("no protected regions");
  });

  it("formats degraded status with warning", () => {
    const fa = {
      status: "degraded",
      errorCode: "opencv_not_available",
      protectedRegions: [],
      saliency: { available: false, dispersion: 0.0, centroid: [0.5, 0.5] },
    };
    const result = formatFocusSummary(fa);
    expect(result).toContain("⚠️");
    expect(result).toContain("degraded");
    expect(result).toContain("opencv_not_available");
    expect(result).toContain("ignore focusAnalysis");
  });

  it("formats unsupported status for video assets", () => {
    const fa = {
      status: "unsupported",
      errorCode: "video_not_supported",
      protectedRegions: [],
      saliency: { available: false, dispersion: 0.0, centroid: [0.5, 0.5] },
    };
    const result = formatFocusSummary(fa);
    expect(result).toContain("unsupported");
    expect(result).toContain("video asset");
  });

  it("returns empty string for null input", () => {
    expect(formatFocusSummary(null)).toBe("");
    expect(formatFocusSummary(undefined)).toBe("");
  });

  it("handles missing protectedRegions gracefully", () => {
    const fa = {
      status: "ok",
      errorCode: null,
      saliency: { available: true, dispersion: 0.05, centroid: [0.5, 0.5] },
    };
    const result = formatFocusSummary(fa);
    expect(result).toContain("No protected regions detected");
  });
});

describe("formatPatchEntry — output boundary", () => {
  it("outputs media object WITHOUT analysis or focusAnalysis fields", () => {
    const entry = {
      sceneId: 3,
      sceneName: "Test Scene",
      visualType: "narrative",
      media: {
        type: "image",
        path: "content/test/img.jpg",
        animation: "fade",
        fit: "cover",
      },
      analysis: {
        focusAnalysis: {
          status: "ok",
          errorCode: null,
          protectedRegions: [
            {
              rect: [0.1, 0.2, 0.3, 0.4],
              kind: "face",
              confidence: null,
              confidenceKind: "not_provided",
            },
          ],
          saliency: { available: true, dispersion: 0.05, centroid: [0.5, 0.5] },
        },
      },
      assetScore: 85,
      source: "pexels",
      status: "assigned",
    };
    const result = formatPatchEntry(entry);

    // Should contain focus summary as comments
    expect(result).toContain("// Focus Analysis: ok");
    expect(result).toContain("// Protected Regions");

    // Should contain copyable media object
    expect(result).toContain("media: {");
    expect(result).toContain('type: "image"');
    expect(result).toContain('path: "content/test/img.jpg"');

    // Should NOT contain analysis or focusAnalysis in the media block
    // (they should only appear as comments above the media block)
    const mediaBlock = result.substring(result.indexOf("media: {"));
    expect(mediaBlock).not.toContain("focusAnalysis");
    expect(mediaBlock).not.toContain("analysis");
    expect(mediaBlock).not.toContain("protectedRegions");
  });

  it("does not include deprecated focus field in media output", () => {
    const entry = {
      sceneId: 1,
      media: { type: "image", path: "test.jpg", fit: "cover" },
      status: "assigned",
    };
    const result = formatPatchEntry(entry);
    expect(result).not.toContain("focus:");
  });

  it("returns empty string for unassigned entries", () => {
    const entry = { status: "unassigned", assetScore: 50 };
    expect(formatPatchEntry(entry)).toBe("");
  });

  it("handles entries without analysis field", () => {
    const entry = {
      sceneId: 1,
      media: { type: "image", path: "test.jpg", animation: "fade" },
      status: "assigned",
    };
    const result = formatPatchEntry(entry);
    // Should still output the media block
    expect(result).toContain("media: {");
    expect(result).toContain('path: "test.jpg"');
    // No focus summary comments
    expect(result).not.toContain("// Focus Analysis");
  });

  // VC-15: cropFocus serialization in formatPatchEntry
  it("VC-15: includes cropFocus in media output when present", () => {
    const entry = {
      sceneId: 1,
      media: { type: "image", path: "test.jpg", fit: "cover", cropFocus: { x: 0.3, y: 0.5 } },
      status: "assigned",
    };
    const result = formatPatchEntry(entry);
    expect(result).toContain("cropFocus: { x: 0.3, y: 0.5 },");
  });

  it("does NOT include cropFocus line when absent", () => {
    const entry = {
      sceneId: 1,
      media: { type: "image", path: "test.jpg", fit: "cover" },
      status: "assigned",
    };
    const result = formatPatchEntry(entry);
    expect(result).not.toContain("cropFocus");
  });

  // VC-21: videoStartOffsetMs serialization in formatPatchEntry (third formatter
  // mirror — manual patch round-trip must not silently drop the offset, #360)
  it("VC-21: includes videoStartOffsetMs in media output when present", () => {
    const entry = {
      sceneId: 1,
      media: { type: "video", path: "test.mp4", fit: "cover", videoStartOffsetMs: 5000 },
      status: "assigned",
    };
    const result = formatPatchEntry(entry);
    expect(result).toContain("videoStartOffsetMs: 5000,");
  });

  // #836: the same round-trip contract for the evidence marker and capture
  // geometry — the review copy is what gets pasted back into scene-data, so a
  // dropped declaration would silently switch the gate's requirement off.
  it("#836: includes evidence and provenance in the review copy", () => {
    const entry = {
      sceneId: 1,
      media: {
        type: "image",
        path: "test.png",
        evidence: true,
        provenance: {
          sourceUrl: "https://example.com/a",
          selector: "table",
          rect: { x: 1, y: 2, w: 3, h: 4 },
          clip: { x: 1, y: 2, w: 3, h: 4 },
          scale: 2,
        },
      },
      status: "assigned",
    };
    const result = formatPatchEntry(entry);
    expect(result).toContain("evidence: true,");
    expect(result).toContain('sourceUrl: "https://example.com/a",');
    expect(result).toContain("rect: { x: 1, y: 2, w: 3, h: 4 },");
    expect(result).toContain("scale: 2,");
  });

  it("#836: keeps an explicit evidence:false and omits an absent provenance", () => {
    const entry = {
      sceneId: 1,
      media: { type: "image", path: "test.png", evidence: false },
      status: "assigned",
    };
    const result = formatPatchEntry(entry);
    expect(result).toContain("evidence: false,");
    expect(result).not.toContain("provenance");
  });

  // droid review on PR #847: the block is pasted into an ES module, so a
  // non-numeric coordinate would be code injection, not cosmetics.
  it("#836: never emits unvalidated provenance values as code", () => {
    const entry = {
      sceneId: 1,
      media: {
        type: "image",
        path: "test.png",
        evidence: true,
        provenance: {
          sourceUrl: "https://example.com/a",
          selector: "table",
          rect: { x: "0 }, globalThis.__pwned = 1, { x: 0", y: 2, w: 3, h: 4 },
          clip: { x: 1, y: 2, w: 3, h: 4 },
          scale: 2,
        },
      },
      status: "assigned",
    };
    const result = formatPatchEntry(entry);
    const emittedCode = result
      .split("\n")
      .filter((line) => !line.trim().startsWith("//"))
      .join("\n");
    expect(emittedCode).not.toContain("__pwned");
    expect(result).toContain("INVALID provenance");
  });

  it("#836: a newline in the value cannot break out of the comment", () => {
    const result = formatPatchEntry({
      sceneId: 1,
      media: {
        type: "image",
        path: "test.png",
        evidence: true,
        provenance: {
          sourceUrl: "https://example.com/a",
          selector: "table",
          rect: { x: "1\n}); globalThis.__pwned2 = 1; //", y: 2, w: 3, h: 4 },
          clip: { x: 1, y: 2, w: 3, h: 4 },
          scale: 2,
        },
      },
      status: "assigned",
    });
    const emittedCode = result
      .split("\n")
      .filter((line) => !line.trim().startsWith("//"))
      .join("\n");
    expect(emittedCode).not.toContain("__pwned2");
    // shown() escapes the newline, so the invalid value stays on the comment line
    expect(result).toContain("\\x0a");
  });

  it("#836: an incomplete or non-finite provenance does not crash the formatter", () => {
    for (const provenance of [
      { sourceUrl: "https://example.com/a", selector: "table", scale: 2 },
      {
        sourceUrl: "https://example.com/a",
        selector: "table",
        rect: { x: 1, y: 2, w: 3, h: 4 },
        clip: { x: 1, y: 2, w: 3, h: 4 },
        scale: Number.NaN,
      },
    ]) {
      const result = formatPatchEntry({
        sceneId: 1,
        media: { type: "image", path: "test.png", provenance },
        status: "assigned",
      });
      expect(result).toContain("INVALID provenance");
      expect(result).not.toContain("provenance: {");
    }
  });

  it("#836: a non-boolean evidence marker is not emitted as code", () => {
    const result = formatPatchEntry({
      sceneId: 1,
      media: { type: "image", path: "test.png", evidence: 10n },
      status: "assigned",
    });
    expect(result).toContain("INVALID evidence");
    expect(result).not.toContain("evidence: 10");
  });

  it("VC-22: does NOT include videoStartOffsetMs line when absent", () => {
    const entry = {
      sceneId: 1,
      media: { type: "image", path: "test.jpg", fit: "cover" },
      status: "assigned",
    };
    const result = formatPatchEntry(entry);
    expect(result).not.toContain("videoStartOffsetMs");
  });

  // VC-17: crop decision in review summary
  it("VC-17: displays crop decision in semantics summary", () => {
    const entry = {
      sceneId: 1,
      media: { type: "image", path: "test.jpg", fit: "cover" },
      status: "assigned",
    };
    const analysisMap = new Map();
    analysisMap.set("test.jpg", {
      description: "A landscape photo.",
      subjects: ["landscape"],
      contentKind: "other",
      fit: "cover",
      criticalEdgeText: null,
      reason: null,
      cropDecision: {
        status: "safe",
        policy: "cover",
        cropFocus: { x: 0.3, y: 0.5 },
        reason: "Safe crop at saliency anchor",
        candidates: [],
      },
    });
    const result = formatPatchEntry(entry, analysisMap);
    expect(result).toContain("// Crop Decision: safe, cover, focus [0.3, 0.5]");
  });

  // #990: `reason` is a dead semantics field (#334 removed `## Reason` from the
  // prompt). Old artifacts still carry it; replaying one must not resurface the
  // retired field in the review summary.
  it("#990 does not render the retired `reason` field from a legacy artifact", () => {
    const entry = {
      sceneId: 1,
      media: { type: "image", path: "legacy.jpg", fit: "cover" },
      status: "assigned",
    };
    const analysisMap = new Map();
    analysisMap.set("legacy.jpg", {
      description: "A humanoid robot in a kitchen.",
      subjects: ["robot"],
      contentKind: "product_demo",
      fit: "contain",
      criticalEdgeText: "yes — bottom edge has product label text",
      reason: "Bottom edge has product label text that would be cropped.",
    });
    const result = formatPatchEntry(entry, analysisMap);
    expect(result).toContain("// Critical Edge Text: yes — bottom edge has product label text");
    expect(result).not.toContain("// Reason:");
  });
});

describe("formatMediaPatch — full output", () => {
  it("formats multiple assigned and unassigned entries", () => {
    const patches = [
      {
        sceneId: 1,
        sceneName: "Scene 1",
        visualType: "narrative",
        media: { type: "image", path: "img1.jpg", animation: "fade" },
        analysis: {
          focusAnalysis: {
            status: "ok",
            protectedRegions: [],
            saliency: { available: true, dispersion: 0.05, centroid: [0.5, 0.5] },
          },
        },
        assetScore: 90,
        source: "pexels",
        status: "assigned",
      },
      {
        sceneId: 2,
        sceneName: "Scene 2",
        visualType: "info-card",
        media: { type: "video", path: "clip1.mp4", animation: "zoom" },
        assetScore: 70,
        source: "youtube",
        status: "assigned",
      },
      {
        assetScore: 30,
        source: "pexels",
        status: "unassigned",
      },
    ];
    const result = formatMediaPatch(patches);
    expect(result).toContain("Assigned (2)");
    expect(result).toContain("Unassigned (1)");
    expect(result).toContain("Scene 1: Scene 1");
    expect(result).toContain("Scene 2: Scene 2");
  });

  it("handles empty patch array", () => {
    const result = formatMediaPatch([]);
    expect(result).toContain("(empty patch file)");
  });

  it("handles null input", () => {
    const result = formatMediaPatch(null);
    expect(result).toContain("No patches to display");
  });
});

// Scenario #16: review-media-patch.mjs --content <slug> reads output/{slug}/asset-analysis.json
describe("review-media-patch CLI --content arg (Scenario #16)", () => {
  const slug = "test-content-slug-16";
  const slugDir = join(OUTPUT_DIR, slug);
  const patchPath = join(slugDir, "media-patch.json");
  const analysisPath = join(slugDir, "asset-analysis.json");
  const scriptPath = join(__dirname, "..", "lib", "review-media-patch.mjs");

  // Setup: create output/{slug}/ with test artifacts
  beforeAll(() => {
    mkdirSync(slugDir, { recursive: true });
    writeFileSync(
      patchPath,
      JSON.stringify([
        {
          sceneId: 1,
          sceneName: "Test",
          visualType: "narrative",
          media: { type: "image", path: "assets/img.jpg", animation: "fade" },
          assetScore: 80,
          source: "pexels",
          status: "assigned",
        },
      ]),
    );
    writeFileSync(
      analysisPath,
      JSON.stringify({
        version: 1,
        assets: [{ path: "assets/img.jpg", description: "A robot", subjects: ["unitree"] }],
      }),
    );
  });

  // Cleanup
  afterAll(() => {
    rmSync(slugDir, { recursive: true, force: true });
  });

  it("reads output/{slug}/media-patch.json and output/{slug}/asset-analysis.json when --content is passed", () => {
    // Run the script with --content flag
    const result = execSync(`node "${scriptPath}" --content ${slug}`, {
      encoding: "utf8",
      cwd: join(__dirname, ".."),
    });
    // Should contain VLM Description from asset-analysis.json
    expect(result).toContain("VLM Description: A robot");
    expect(result).toContain("Subjects: unitree");
    // Should contain media from media-patch.json
    expect(result).toContain("media: {");
    expect(result).toContain('path: "assets/img.jpg"');
  });

  it("falls back to flat output/ when --content is not passed (backward compat)", () => {
    // Without --content, it reads from output/media-patch.json (flat)
    // This test just verifies the arg parsing doesn't crash on missing --content
    // and uses the flat path (which won't exist in test env, so expect error)
    expect(() => {
      execSync(`node "${scriptPath}"`, {
        encoding: "utf8",
        cwd: join(__dirname, ".."),
        stdio: "pipe",
      });
    }).toThrow(); // Throws because output/media-patch.json doesn't exist
  });
});

// ─── #192: applyAssignedMedia — patch application with mediaReject lifecycle ───

describe("applyAssignedMedia (#192)", () => {
  const makeDir = () => {
    const dir = mkdtempSync(join(tmpdir(), "apply-patch-"));
    mkdirSync(join(dir, "assets"), { recursive: true });
    writeFileSync(join(dir, "assets", "new.jpg"), "x");
    return dir;
  };

  it("applies assigned media to scenes without media", () => {
    const dir = makeDir();
    const scenes = [{ id: 1, visualType: "narrative" }];
    const r = applyAssignedMedia(
      scenes,
      [{ sceneId: 1, status: "assigned", media: { type: "image", path: "assets/new.jpg" } }],
      dir,
    );
    expect(r.applied).toBe(1);
    expect(scenes[0].media.path).toBe("assets/new.jpg");
  });

  it("clears mediaReject on successful re-assignment", () => {
    const dir = makeDir();
    const scenes = [
      {
        id: 1,
        visualType: "narrative",
        mediaReject: { reason: "irrelevant", rejected: ["assets/old.jpg"] },
      },
    ];
    const r = applyAssignedMedia(
      scenes,
      [{ sceneId: 1, status: "assigned", media: { type: "image", path: "assets/new.jpg" } }],
      dir,
    );
    expect(r.applied).toBe(1);
    expect(r.clearedRejects).toEqual([1]);
    expect(scenes[0].mediaReject).toBeUndefined();
  });

  it("does not overwrite existing media", () => {
    const dir = makeDir();
    const scenes = [
      { id: 1, visualType: "narrative", media: { type: "image", path: "assets/keep.jpg" } },
    ];
    const r = applyAssignedMedia(
      scenes,
      [{ sceneId: 1, status: "assigned", media: { type: "image", path: "assets/new.jpg" } }],
      dir,
    );
    expect(r.applied).toBe(0);
    expect(scenes[0].media.path).toBe("assets/keep.jpg");
  });

  it("#299: does not overwrite an explicit media:null waiver", () => {
    // A stale media-patch entry must not resurrect media on a deliberate
    // CSS-only hook — `media?.path` is falsy for null, so this needs its own
    // guard ahead of the path check.
    const dir = makeDir();
    const scenes = [{ id: 1, visualType: "hook", media: null }];
    const r = applyAssignedMedia(
      scenes,
      [{ sceneId: 1, status: "assigned", media: { type: "image", path: "assets/new.jpg" } }],
      dir,
    );
    expect(scenes[0].media).toBeNull();
    expect(r.applied).toBe(0);
    expect(r.skipped).toEqual([{ sceneId: 1, reason: "explicit no-media waiver" }]);
  });

  it("missing file → entry skipped, not applied", () => {
    const dir = makeDir();
    const scenes = [{ id: 1, visualType: "narrative" }];
    const r = applyAssignedMedia(
      scenes,
      [{ sceneId: 1, status: "assigned", media: { type: "image", path: "assets/missing.jpg" } }],
      dir,
    );
    expect(r.applied).toBe(0);
    expect(r.skipped).toHaveLength(1);
  });

  it("exhausted mediaReject scene (still no media) produces a fallback warning", () => {
    const dir = makeDir();
    const scenes = [
      { id: 5, visualType: "narrative", mediaReject: { rejected: ["assets/old.jpg"] } },
      { id: 6, visualType: "narrative" },
    ];
    const r = applyAssignedMedia(scenes, [], dir);
    expect(r.exhausted).toEqual([5]);
  });
});

// ─── #360 videoStartOffsetMs — validatePatchEntry (S9) ───

describe("validatePatchEntry — videoStartOffsetMs (#360 S9)", () => {
  let validatePatchEntry;
  beforeAll(async () => {
    // Root apply-media-patch.mjs (the CLI applier), not the lib/ formatter.
    const mod = await import("../apply-media-patch.mjs");
    validatePatchEntry = mod.validatePatchEntry;
  });

  const SCENES = [{ id: 1, visualType: "narrative" }];
  const entry = (media) => ({ sceneId: 1, status: "assigned", media });

  it("accepts a patch with a valid integer offset ≥ 0", () => {
    const r = validatePatchEntry(
      entry({ type: "video", path: "assets/clip.mp4", videoStartOffsetMs: 5000 }),
      SCENES,
      "/fake/content",
    );
    expect(r.valid).toBe(true);
    expect(r.errors).toHaveLength(0);
  });

  it("accepts a patch without the offset field (absent = 0)", () => {
    const r = validatePatchEntry(
      entry({ type: "video", path: "assets/clip.mp4" }),
      SCENES,
      "/fake/content",
    );
    expect(r.valid).toBe(true);
    expect(r.errors).toHaveLength(0);
  });

  it("rejects a negative offset", () => {
    const r = validatePatchEntry(
      entry({ type: "video", path: "assets/clip.mp4", videoStartOffsetMs: -1 }),
      SCENES,
      "/fake/content",
    );
    expect(r.valid).toBe(false);
    expect(r.errors.some((e) => e.includes("videoStartOffsetMs"))).toBe(true);
  });

  it("rejects a non-integer offset", () => {
    const r = validatePatchEntry(
      entry({ type: "video", path: "assets/clip.mp4", videoStartOffsetMs: 2.5 }),
      SCENES,
      "/fake/content",
    );
    expect(r.valid).toBe(false);
    expect(r.errors.some((e) => e.includes("videoStartOffsetMs"))).toBe(true);
  });

  it("rejects a non-number offset", () => {
    const r = validatePatchEntry(
      entry({ type: "video", path: "assets/clip.mp4", videoStartOffsetMs: "5000" }),
      SCENES,
      "/fake/content",
    );
    expect(r.valid).toBe(false);
    expect(r.errors.some((e) => e.includes("videoStartOffsetMs"))).toBe(true);
  });
  it("VC-23: rejects videoStartOffsetMs on image media (hard error, video-only)", () => {
    const r = validatePatchEntry(
      entry({ type: "image", path: "assets/clip.jpg", videoStartOffsetMs: 5000 }),
      SCENES,
      "/fake/content",
    );
    expect(r.valid).toBe(false);
    expect(r.errors.some((e) => e.includes("only video media supports videoStartOffsetMs"))).toBe(
      true,
    );
  });
  it("VC-24: accepts videoStartOffsetMs on video media without error", () => {
    const r = validatePatchEntry(
      entry({ type: "video", path: "assets/clip.mp4", videoStartOffsetMs: 5000 }),
      SCENES,
      "/fake/content",
    );
    expect(r.valid).toBe(true);
    expect(r.errors).toHaveLength(0);
  });
});

// ─── #1399: `upscale` gained the "resample" member ───

describe("#1399 upscale strategy survives the patch writer", () => {
  // Root apply-media-patch.mjs (the CLI applier), not the lib/ formatter.
  const validatePatchEntry = validateCliPatchEntry;
  const SCENES = [{ id: 1, visualType: "narrative" }];
  const entry = (media) => ({ sceneId: 1, status: "assigned", media });

  it('accepts the "resample" string, not just booleans', () => {
    const r = validatePatchEntry(
      entry({ type: "image", path: "assets/chart.png", upscale: "resample" }),
      SCENES,
      "/fake/content",
    );
    expect(r.errors).toEqual([]);
    expect(r.valid).toBe(true);
  });

  it("rejects an unknown strategy instead of letting it fall through to the SR path", () => {
    const r = validatePatchEntry(
      entry({ type: "image", path: "assets/chart.png", upscale: "resampl" }),
      SCENES,
      "/fake/content",
    );
    expect(r.valid).toBe(false);
    expect(r.errors.some((e) => e.includes("upscale") && e.includes("resample"))).toBe(true);
  });
});

// ─── #649: apply-media-patch ↔ review-media-patch 双实现漂移统一与 cropFocus ───

describe("#649 media patch formatting unification and cropFocus preservation", () => {
  it("exports identical formatting functions from both lib modules (single source of truth)", () => {
    expect(typeof applyLib.formatFocusSummary).toBe("function");
    expect(typeof applyLib.formatPatchEntry).toBe("function");
    expect(typeof applyLib.formatMediaPatch).toBe("function");
    expect(typeof applyLib.normalizeMediaPatch).toBe("function");

    // Both modules share the exact same underlying implementation
    expect(applyLib.formatFocusSummary).toBe(reviewLib.formatFocusSummary);
    expect(applyLib.formatPatchEntry).toBe(reviewLib.formatPatchEntry);
    expect(applyLib.formatMediaPatch).toBe(reviewLib.formatMediaPatch);
    expect(applyLib.normalizeMediaPatch).toBe(reviewLib.normalizeMediaPatch);
  });

  it("preserves cropFocus, fit, volume, and videoStartOffsetMs in formatted output", () => {
    const entry = {
      sceneId: 42,
      sceneName: "Robot Precision",
      visualType: "narrative",
      status: "assigned",
      media: {
        type: "video",
        path: "assets/robot.mp4",
        source: "unitree",
        animation: "fade",
        fit: "contain",
        cropFocus: { x: 0.42, y: 0.31 },
        volume: 0.8,
        videoStartOffsetMs: 1500,
      },
    };

    const formattedApply = applyLib.formatPatchEntry(entry);
    const formattedReview = reviewLib.formatPatchEntry(entry);

    expect(formattedApply).toBe(formattedReview);
    expect(formattedApply).toContain("cropFocus: { x: 0.42, y: 0.31 },");
    expect(formattedApply).toContain('fit: "contain",');
    expect(formattedApply).toContain("volume: 0.8,");
    expect(formattedApply).toContain("videoStartOffsetMs: 1500,");
  });

  it("produces identical review text across both entrypoints with or without asset-analysis", () => {
    const patches = [
      {
        sceneId: 1,
        sceneName: "Intro",
        visualType: "hook",
        status: "assigned",
        assetScore: 92,
        source: "pexels",
        media: {
          type: "image",
          path: "assets/intro.jpg",
          animation: "fade",
          fit: "cover",
          cropFocus: { x: 0.5, y: 0.5 },
        },
        analysis: {
          focusAnalysis: {
            status: "ok",
            protectedRegions: [{ rect: [0.2, 0.3, 0.4, 0.5], kind: "face", confidence: 0.95 }],
            saliency: { available: true, dispersion: 0.04, centroid: [0.5, 0.5] },
          },
        },
      },
      {
        sceneId: 2,
        sceneName: "Missing",
        status: "unassigned",
        assetScore: 10,
        source: "web",
      },
    ];

    // Case 1: without analysisMap (null / undefined) -> graceful degradation without VLM comments
    const textApplyNoMap = applyLib.formatMediaPatch(patches);
    const textReviewNoMap = reviewLib.formatMediaPatch(patches);
    expect(textApplyNoMap).toBe(textReviewNoMap);
    expect(textApplyNoMap).toContain("cropFocus: { x: 0.5, y: 0.5 },");
    expect(textApplyNoMap).toContain("Focus Analysis: ok");
    expect(textApplyNoMap).not.toContain("VLM Description");

    // Case 2: with analysisMap -> VLM comments included identically
    const analysisMap = new Map();
    analysisMap.set("assets/intro.jpg", {
      description: "Humanoid robot performing task",
      subjects: ["humanoid", "robot"],
      contentKind: "demo",
      fit: "contain",
      cropDecision: {
        status: "safe",
        policy: "contain",
        cropFocus: { x: 0.5, y: 0.5 },
        reason: "Centered subject",
      },
    });

    const textApplyWithMap = applyLib.formatMediaPatch(patches, analysisMap);
    const textReviewWithMap = reviewLib.formatMediaPatch(patches, analysisMap);
    expect(textApplyWithMap).toBe(textReviewWithMap);
    expect(textApplyWithMap).toContain("VLM Description: Humanoid robot performing task");
    expect(textApplyWithMap).toContain("Subjects: humanoid, robot");
    expect(textApplyWithMap).toContain("Crop Decision: safe, contain, focus [0.5, 0.5]");
  });

  it("produces byte-for-byte identical CLI stdout between apply-media-patch.mjs and review-media-patch.mjs", () => {
    const tempDir = mkdtempSync(join(tmpdir(), "media-patch-cli-test-"));
    try {
      const patchPath = join(tempDir, "media-patch.json");
      const analysisPath = join(tempDir, "asset-analysis.json");

      const patchData = {
        schemaVersion: "1.0",
        patches: [
          {
            sceneId: 3,
            sceneName: "Vision Model",
            visualType: "b-roll",
            status: "assigned",
            assetScore: 88,
            source: "local",
            media: {
              type: "image",
              path: "assets/vlm.png",
              animation: "zoom-in",
              fit: "cover",
              cropFocus: { x: 0.35, y: 0.65 },
            },
            analysis: {
              focusAnalysis: {
                status: "ok",
                protectedRegions: [{ rect: [0.1, 0.2, 0.3, 0.4], kind: "text", confidence: 0.88 }],
                saliency: { available: true, dispersion: 0.05, centroid: [0.35, 0.65] },
              },
            },
          },
        ],
      };

      const analysisData = {
        assets: [
          {
            path: "assets/vlm.png",
            description: "Neural net architecture diagram",
            subjects: ["diagram", "transformer"],
            contentKind: "architecture",
            cropDecision: {
              status: "safe",
              policy: "cover",
              cropFocus: { x: 0.35, y: 0.65 },
              reason: "Focused on core attention layers",
            },
          },
        ],
      };

      writeFileSync(patchPath, JSON.stringify(patchData, null, 2), "utf8");
      writeFileSync(analysisPath, JSON.stringify(analysisData, null, 2), "utf8");

      const applyScript = join(__dirname, "..", "lib", "apply-media-patch.mjs");
      const reviewScript = join(__dirname, "..", "lib", "review-media-patch.mjs");

      const outApply = execSync(
        `node "${applyScript}" --input "${patchPath}" --analysis "${analysisPath}"`,
        { encoding: "utf8" },
      );
      const outReview = execSync(
        `node "${reviewScript}" --input "${patchPath}" --analysis "${analysisPath}"`,
        { encoding: "utf8" },
      );

      expect(outApply).toBe(outReview);
      expect(outApply).toContain("cropFocus: { x: 0.35, y: 0.65 },");
      expect(outApply).toContain("VLM Description: Neural net architecture diagram");
      expect(outApply).toContain("Crop Decision: safe, cover, focus [0.35, 0.65]");
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});

// ─── #758: the writer must not silently drop evidence/provenance ───

describe("#758 evidence capture fields in media patches", () => {
  const provenance = (over = {}) => ({
    sourceUrl: "https://example.com/benchmark-table",
    selector: "table:nth-of-type(1)",
    rect: { x: 104, y: 923, w: 288, h: 144 },
    clip: { x: 88, y: 907, w: 320, h: 160 },
    scale: 2,
    ...over,
  });

  const media = () => ({
    type: "image",
    path: "assets/capture.png",
    evidence: true,
    provenance: provenance(),
  });

  it("formatPatchEntry emits evidence and a paste-ready provenance block", () => {
    const out = formatPatchEntry({ sceneId: 1, status: "assigned", media: media() });
    expect(out).toContain("    evidence: true,");
    expect(out).toContain("    provenance: {");
    expect(out).toContain('      sourceUrl: "https://example.com/benchmark-table",');
    expect(out).toContain('      selector: "table:nth-of-type(1)",');
    expect(out).toContain("      rect: { x: 104, y: 923, w: 288, h: 144 },");
    expect(out).toContain("      scale: 2,");
  });

  it("formatPatchEntry omits both fields when absent", () => {
    const out = formatPatchEntry({
      sceneId: 1,
      status: "assigned",
      media: { type: "image", path: "assets/plain.png" },
    });
    expect(out).not.toContain("provenance");
    expect(out).not.toContain("evidence");
  });

  it("applyPatchesToText writes both fields into scene data", () => {
    const text = [
      "export const scenes = [",
      "  {",
      "    id: 3,",
      '    visualType: "narrative",',
      '    voiceover: "hi",',
      "  },",
      "];",
      "",
    ].join("\n");
    const result = applyPatchesToText(text, [{ sceneId: 3, action: "add", media: media() }]);
    expect(result.errors).toEqual([]);
    expect(result.applied).toHaveLength(1);
    // The scene body is indented 4, so the media block's own indent is 4 and
    // its fields land at 6.
    expect(result.modifiedContent).toContain("      evidence: true,");
    expect(result.modifiedContent).toContain("      provenance: {");
    expect(result.modifiedContent).toContain('        selector: "table:nth-of-type(1)",');
    expect(result.modifiedContent).toContain("      },");
    expect(result.modifiedContent).toContain('    voiceover: "hi",');
  });

  it("replace round-trips a flat block and then a provenance block (--force re-apply)", () => {
    // The nested block is what this ticket adds; a regex that stops at the
    // first inner "}" used to leave the previous clip/scale tail behind.
    const text = [
      "export const scenes = [",
      "  {",
      "    id: 3,",
      '    visualType: "narrative",',
      "    media: {",
      '      type: "image",',
      '      path: "assets/old.png",',
      "    },",
      '    voiceover: "hi",',
      "  },",
      "];",
      "",
    ].join("\n");
    const first = applyPatchesToText(text, [{ sceneId: 3, action: "replace", media: media() }]);
    expect(first.errors).toEqual([]);
    expect(first.modifiedContent).not.toContain('path: "assets/old.png"');
    expect(first.modifiedContent).toContain("provenance: {");

    const second = applyPatchesToText(first.modifiedContent, [
      {
        sceneId: 3,
        action: "replace",
        media: { ...media(), provenance: provenance({ sourceUrl: "https://newer.example/y" }) },
      },
    ]);
    expect(second.errors).toEqual([]);
    expect(second.modifiedContent).not.toContain("https://example.com/benchmark-table");
    expect(second.modifiedContent).toContain('"https://newer.example/y"');
    expect(second.modifiedContent.match(/provenance: \{/g)).toHaveLength(1);
    expect(second.modifiedContent).toContain('    voiceover: "hi",');
    expect(second.modifiedContent.match(/\{/g)).toHaveLength(
      second.modifiedContent.match(/\}/g).length,
    );
  });

  it("replace skips braces inside comments in the old media block", () => {
    // A brace scanner that only understands strings closes the block at the
    // `}` inside the comment and leaves the old tail (brace-imbalanced) behind.
    const text = [
      "export const scenes = [",
      "  {",
      "    id: 3,",
      '    visualType: "narrative",',
      "    media: {",
      '      type: "image",',
      '      path: "assets/old.png",',
      "      // } end-of-field note",
      "      /* { block note } */",
      "    },",
      '    voiceover: "hi",',
      "  },",
      "];",
      "",
    ].join("\n");
    const result = applyPatchesToText(text, [{ sceneId: 3, action: "replace", media: media() }]);

    expect(result.errors).toEqual([]);
    expect(result.applied).toHaveLength(1);
    expect(result.modifiedContent).not.toContain('path: "assets/old.png"');
    expect(result.modifiedContent).not.toContain("end-of-field note");
    expect(result.modifiedContent).toContain("provenance: {");
    expect(result.modifiedContent).toContain('    voiceover: "hi",');
    expect(result.modifiedContent.match(/\{/g)).toHaveLength(
      result.modifiedContent.match(/\}/g).length,
    );
  });

  it("replace fallback on a one-line scene closes the media block by depth", () => {
    const text = [
      "export const scenes = [",
      '  { id: 3, visualType: "narrative", media: { type: "image", path: "assets/old.png" }, voiceover: "hi" },',
      "];",
      "",
    ].join("\n");
    const result = applyPatchesToText(text, [{ sceneId: 3, action: "replace", media: media() }]);
    expect(result.errors).toEqual([]);
    expect(result.applied).toHaveLength(1);
    expect(result.modifiedContent).toContain('path: "assets/capture.png"');
    expect(result.modifiedContent).toContain("provenance: {");
    expect(result.modifiedContent).toContain('voiceover: "hi"');
    expect(result.modifiedContent.match(/\{/g)).toHaveLength(
      result.modifiedContent.match(/\}/g).length,
    );
  });

  it("formatPatchEntry refuses to copy an invalid provenance as code", () => {
    const out = formatPatchEntry({
      sceneId: 1,
      status: "assigned",
      media: { type: "image", path: "assets/bad.png", provenance: { selector: "table" } },
    });
    expect(out).toContain("INVALID provenance");
    expect(out).not.toContain("sourceUrl: undefined");
  });

  it("rejects evidence:true without provenance", () => {
    const r = validateCliPatchEntry(
      {
        sceneId: 1,
        status: "assigned",
        media: { type: "image", path: "assets/capture.png", evidence: true },
      },
      [{ id: 1 }],
      "/fake/content",
    );
    expect(r.valid).toBe(false);
    expect(r.errors.some((e) => e.includes("provenance"))).toBe(true);
  });

  it("accepts evidence:true with a valid provenance", () => {
    const r = validateCliPatchEntry(
      { sceneId: 1, status: "assigned", media: media() },
      [{ id: 1 }],
      "/fake/content",
    );
    expect(r.valid).toBe(true);
    expect(r.errors).toEqual([]);
  });

  it.each([
    ["string", "yes"],
    ["number", 1],
    ["object", {}],
  ])("rejects a %s evidence flag", (_label, evidence) => {
    const r = validateCliPatchEntry(
      { sceneId: 1, status: "assigned", media: { ...media(), evidence } },
      [{ id: 1 }],
      "/fake/content",
    );
    expect(r.valid).toBe(false);
    expect(r.errors.some((e) => e.includes("evidence"))).toBe(true);
  });

  it.each([
    ["null", null],
    ["false", false],
  ])("accepts evidence:%s as a non-evidence declaration", (_label, evidence) => {
    const r = validateCliPatchEntry(
      {
        sceneId: 1,
        status: "assigned",
        media: { type: "image", path: "assets/capture.png", evidence },
      },
      [{ id: 1 }],
      "/fake/content",
    );
    expect(r.valid).toBe(true);
    expect(r.errors).toEqual([]);
  });

  it("rejects an invalid provenance shape", () => {
    const r = validateCliPatchEntry(
      {
        sceneId: 1,
        status: "assigned",
        media: { ...media(), provenance: provenance({ scale: 0 }) },
      },
      [{ id: 1 }],
      "/fake/content",
    );
    expect(r.valid).toBe(false);
    expect(r.errors.some((e) => e.includes("provenance.scale"))).toBe(true);
  });

  it("applyAssignedMedia preserves evidence and provenance when spreading the entry", () => {
    const dir = mkdtempSync(join(tmpdir(), "apply-patch-758-"));
    mkdirSync(join(dir, "assets"), { recursive: true });
    writeFileSync(join(dir, "assets", "capture.png"), "x");
    try {
      const scenes = [{ id: 1, visualType: "narrative" }];
      const r = applyAssignedMedia(
        scenes,
        [{ sceneId: 1, status: "assigned", media: media() }],
        dir,
      );
      expect(r.applied).toBe(1);
      expect(scenes[0].media.evidence).toBe(true);
      expect(scenes[0].media.provenance).toEqual(provenance());
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("#846 manual apply: structure-aware rewrite, evidence guard, single formatter", () => {
  const sceneFile = (body) => `export const scenes = [\n${body}\n];\n`;

  it("replaces a media block that follows a nested object (the old scene regex stopped at its close)", () => {
    const text = sceneFile(
      [
        "  {",
        '    aiVideo: { provider: "fal", clip: { start: 0 } },',
        "    id: 1,",
        "    media: {",
        '      type: "image",',
        '      path: "assets/old.png",',
        "    },",
        '    voiceover: "one",',
        "  },",
        "  {",
        "    id: 2,",
        "    media: {",
        '      type: "image",',
        '      path: "assets/second.png",',
        "    },",
        '    voiceover: "two",',
        "  },",
      ].join("\n"),
    );

    const result = applyPatchesToText(text, [
      { sceneId: 1, action: "replace", media: { type: "image", path: "assets/new.png" } },
    ]);

    expect(result.errors).toEqual([]);
    expect(result.applied).toEqual([
      { sceneId: 1, action: "replaced", media: { type: "image", path: "assets/new.png" } },
    ]);
    expect(result.modifiedContent).not.toContain("assets/old.png");
    expect(result.modifiedContent).toContain('path: "assets/second.png"');
    expect(result.modifiedContent.match(/\{/g)).toHaveLength(
      result.modifiedContent.match(/\}/g).length,
    );
    expect(listScenes(result.modifiedContent).map((scene) => scene.id)).toEqual([1, 2]);
  });

  it("replaces a block carrying nested cropFocus and backdrop objects", () => {
    const text = sceneFile(
      [
        "  {",
        "    id: 15,",
        "    media: {",
        '      type: "image",',
        '      path: "assets/old.png",',
        "      cropFocus: { x: 0.2, y: 0.8 },",
        '      backdrop: { type: "video", path: "assets/bg.mp4" },',
        "    },",
        '    voiceover: "x",',
        "  },",
      ].join("\n"),
    );

    const result = applyPatchesToText(text, [
      {
        sceneId: 15,
        action: "replace",
        media: { type: "image", path: "assets/new.png", cropFocus: { x: 0.4, y: 0.6 } },
      },
    ]);

    expect(result.errors).toEqual([]);
    expect(result.modifiedContent).not.toContain("assets/old.png");
    expect(result.modifiedContent).not.toContain("assets/bg.mp4");
    expect(result.modifiedContent).toContain("cropFocus: { x: 0.4, y: 0.6 },");
    expect(result.modifiedContent.match(/\bmedia:/g)).toHaveLength(1);
    expect(result.modifiedContent.match(/\{/g)).toHaveLength(
      result.modifiedContent.match(/\}/g).length,
    );
  });

  it("inserts before the scene's own voiceover, not one nested inside avatar", () => {
    const text = sceneFile(
      [
        "  {",
        "    id: 5,",
        '    avatar: { enabled: true, voiceover: "nested" },',
        '    voiceover: "top level",',
        "  },",
      ].join("\n"),
    );

    const result = applyPatchesToText(text, [
      { sceneId: 5, action: "add", media: { type: "image", path: "assets/new.png" } },
    ]);

    expect(result.errors).toEqual([]);
    expect(result.modifiedContent).toContain('    avatar: { enabled: true, voiceover: "nested" },');
    const mediaAt = result.modifiedContent.indexOf("    media: {");
    const topVoiceoverAt = result.modifiedContent.indexOf('    voiceover: "top level",');
    expect(mediaAt).toBeGreaterThan(-1);
    expect(mediaAt).toBeLessThan(topVoiceoverAt);
    expect(listScenes(result.modifiedContent).map((scene) => scene.id)).toEqual([5]);
  });

  it("replaces `media: null` whose trailing comment contains a comma", async () => {
    const dir = mkdtempSync(join(tmpdir(), "apply-patch-null-comment-"));
    const file = join(dir, "scene-data.mjs");
    try {
      const text = sceneFile(
        [
          "  {",
          "    id: 8,",
          "    media: null // deliberate CSS-only scene, keep it, see #191",
          '    voiceover: "x",',
          "  },",
        ].join("\n"),
      );

      const result = applyPatchesToText(text, [
        { sceneId: 8, media: { type: "image", path: "assets/new.png" } },
      ]);

      expect(result.errors).toEqual([]);
      // The comment belongs to the null declaration, so it goes with it; what
      // must not happen is its text being spliced into scene-data as code.
      expect(result.modifiedContent).not.toContain("keep it");
      expect(result.modifiedContent).not.toContain("see #191");
      writeFileSync(file, result.modifiedContent, "utf8");
      const mod = await import(`file://${file}`);
      expect(mod.scenes[0].media).toEqual({ type: "image", path: "assets/new.png" });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("rejects a falsy invalid cropFocus instead of dropping the declaration", () => {
    const text = sceneFile(["  {", "    id: 9,", '    voiceover: "x",', "  },"].join("\n"));
    const result = applyPatchesToText(text, [
      { sceneId: 9, media: { type: "image", path: "assets/a.png", cropFocus: 0 } },
    ]);

    expect(result.applied).toEqual([]);
    expect(result.errors[0]).toContain("cropFocus values must be numbers in [0, 1]");
  });

  it("rejects an unknown backdrop key instead of dropping it", () => {
    const text = sceneFile(["  {", "    id: 9,", '    voiceover: "x",', "  },"].join("\n"));
    const result = applyPatchesToText(text, [
      {
        sceneId: 9,
        media: {
          type: "video",
          path: "assets/a.mp4",
          backdrop: { type: "video", path: "assets/bg.mp4", volme: 0.05 },
        },
      },
    ]);

    expect(result.applied).toEqual([]);
    expect(result.errors[0]).toContain("media.backdrop has unknown field(s): volme");
  });

  it("replaces `media: null` instead of adding a duplicate media key", () => {
    const text = sceneFile(
      ["  {", "    id: 7,", "    media: null,", '    voiceover: "x",', "  },"].join("\n"),
    );

    const result = applyPatchesToText(text, [
      { sceneId: 7, action: "add", media: { type: "image", path: "assets/new.png" } },
    ]);

    expect(result.errors).toEqual([]);
    expect(result.modifiedContent).not.toContain("media: null");
    expect(result.modifiedContent.match(/\bmedia:/g)).toHaveLength(1);
    expect(result.modifiedContent.match(/\{/g)).toHaveLength(
      result.modifiedContent.match(/\}/g).length,
    );
  });

  describe("Evidence Media guard", () => {
    const provenance = {
      sourceUrl: "https://example.com/benchmark",
      selector: "table:nth-of-type(1)",
      rect: { x: 104, y: 923, w: 288, h: 144 },
      clip: { x: 88, y: 907, w: 320, h: 160 },
      scale: 2,
    };
    const evidenceScene = sceneFile(
      [
        "  {",
        "    id: 9,",
        "    media: {",
        '      type: "image",',
        '      path: "assets/capture.png",',
        "      evidence: true,",
        `      provenance: ${JSON.stringify(provenance)},`,
        "    },",
        '    voiceover: "x",',
        "  },",
      ].join("\n"),
    );

    it("refuses a silent overwrite (no evidence field in the patch)", () => {
      const result = applyPatchesToText(evidenceScene, [
        { sceneId: 9, action: "replace", media: { type: "image", path: "assets/new.png" } },
      ]);

      expect(result.applied).toEqual([]);
      expect(result.modifiedContent).toBe(evidenceScene);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]).toContain("Evidence Media");
      expect(result.errors[0]).toContain("media.evidence: false");
    });

    it("allows an explicit de-designation with evidence: false", () => {
      const result = applyPatchesToText(evidenceScene, [
        {
          sceneId: 9,
          action: "replace",
          media: { type: "image", path: "assets/new.png", evidence: false },
        },
      ]);

      expect(result.errors).toEqual([]);
      expect(result.modifiedContent).not.toContain("provenance");
      expect(result.modifiedContent).toContain("evidence: false,");
    });

    it("keeps the declaration when evidence: true carries a valid provenance", () => {
      const result = applyPatchesToText(evidenceScene, [
        {
          sceneId: 9,
          action: "replace",
          media: {
            type: "image",
            path: "assets/new.png",
            evidence: true,
            provenance,
          },
        },
      ]);

      expect(result.errors).toEqual([]);
      expect(result.modifiedContent).toContain('path: "assets/new.png"');
      expect(result.modifiedContent).toContain("evidence: true,");
      expect(result.modifiedContent).toContain('sourceUrl: "https://example.com/benchmark",');
    });

    it("rejects evidence: true without a valid provenance", () => {
      const result = applyPatchesToText(evidenceScene, [
        {
          sceneId: 9,
          action: "replace",
          media: { type: "image", path: "assets/new.png", evidence: true },
        },
      ]);

      expect(result.applied).toEqual([]);
      expect(result.modifiedContent).toBe(evidenceScene);
      expect(result.errors[0]).toContain("valid provenance is required");
    });

    it("rejects the ambiguous evidence: null instead of dropping the declaration", () => {
      const result = applyPatchesToText(evidenceScene, [
        {
          sceneId: 9,
          action: "replace",
          media: { type: "image", path: "assets/new.png", evidence: null },
        },
      ]);

      expect(result.applied).toEqual([]);
      expect(result.modifiedContent).toBe(evidenceScene);
      expect(result.errors[0]).toContain("media.evidence: false");
    });

    it("treats the same file with an explicit evidence change as a conflict", () => {
      const existing = { type: "image", path: "assets/a.png", evidence: true };
      expect(detectConflict({ type: "image", path: "assets/a.png" }, existing)).toBe(
        "already-applied",
      );
      expect(
        detectConflict({ type: "image", path: "assets/a.png", evidence: false }, existing),
      ).toBe("conflict");
    });

    it("still detects evidence: true when a comment trails the literal", () => {
      const commented = sceneFile(
        [
          "  {",
          "    id: 10,",
          "    media: {",
          '      type: "image",',
          '      path: "assets/capture.png",',
          "      evidence: true /* captured from the vendor page */,",
          `      provenance: ${JSON.stringify(provenance)},`,
          "    },",
          '    voiceover: "x",',
          "  },",
        ].join("\n"),
      );

      const result = applyPatchesToText(commented, [
        { sceneId: 10, action: "replace", media: { type: "image", path: "assets/new.png" } },
      ]);

      expect(result.applied).toEqual([]);
      expect(result.errors[0]).toContain("Evidence Media");
    });
  });

  it("writes every key MEDIA_FIELD_KEYS declares", () => {
    const text = sceneFile(["  {", "    id: 11,", '    voiceover: "x",', "  },"].join("\n"));
    const media = {
      type: "video",
      path: "assets/capture.mp4",
      source: "youtube",
      mode: "replace",
      fit: "contain",
      matteColor: "#ffffff",
      fill: "blur",
      fullWidth: true,
      square: true,
      focus: "left",
      animation: "fade",
      volume: 0.08,
      audioIn: 2,
      audioOut: 5.5,
      audioFadeIn: 0.4,
      audioFadeOut: 0.5,
      duckUnderNarration: true,
      duckLevel: 0.25,
      audioMode: "source",
      upscale: true,
      videoStartOffsetMs: 1500,
      cropFocus: { x: 0.3, y: 0.5 },
      evidence: false,
      provenance: {
        sourceUrl: "https://example.com/benchmark",
        selector: "table",
        rect: { x: 1, y: 2, w: 3, h: 4 },
        clip: { x: 0, y: 0, w: 9, h: 9 },
        scale: 2,
      },
      contentKind: "diagram",
      onScreenLanguage: "en",
      textKind: "product",
      sourceLang: "en",
      sourceUrl: "https://example.com/product",
      documentary: false,
      documentaryReason: "not a documentary frame",
      subjects: ["Alpha", "Beta"],
      backdrop: { type: "image", path: "assets/bg.png", volume: 0.05, upscale: true },
    };

    // Every key the schema accepts must be declared in the fixture: a new key
    // added to MEDIA_FIELD_KEYS without a sample here fails this guard, so the
    // writer cannot drift behind the schema a third time (#649/#836/#846).
    expect(Object.keys(media).sort()).toEqual([...MEDIA_FIELD_KEYS].sort());

    const result = applyPatchesToText(text, [{ sceneId: 11, media }]);

    expect(result.errors).toEqual([]);
    for (const key of MEDIA_FIELD_KEYS) {
      expect(result.modifiedContent).toMatch(new RegExp(`\\b${key}:`));
    }
    expect(result.modifiedContent).toContain('subjects: ["Alpha","Beta"],');
  });

  it('writes `upscale: "resample"` — the value every chart asset carries (#1399)', () => {
    const text = sceneFile(["  {", "    id: 12,", '    voiceover: "x",', "  },"].join("\n"));

    const result = applyPatchesToText(text, [
      {
        sceneId: 12,
        media: { type: "image", path: "assets/chart.png", upscale: "resample" },
      },
    ]);

    expect(result.errors).toEqual([]);
    expect(result.modifiedContent).toContain('upscale: "resample",');
  });

  it("rewrites a scene written on one line into importable scene-data", async () => {
    const dir = mkdtempSync(join(tmpdir(), "apply-patch-inline-"));
    const file = join(dir, "scene-data.mjs");
    try {
      const text = sceneFile(
        '  { id: 17, media: { type: "image", path: "assets/old.png" }, voiceover: "x" },',
      );
      const result = applyPatchesToText(text, [
        { sceneId: 17, media: { type: "image", path: "assets/new.png" } },
      ]);

      expect(result.errors).toEqual([]);
      expect(result.modifiedContent).not.toContain("null");
      expect(result.modifiedContent).toContain('path: "assets/new.png"');
      expect(result.modifiedContent.match(/\{/g)).toHaveLength(
        result.modifiedContent.match(/\}/g).length,
      );
      writeFileSync(file, result.modifiedContent, "utf8");
      const mod = await import(`file://${file}`);
      expect(mod.scenes[0].media).toEqual({ type: "image", path: "assets/new.png" });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("escapes patch values so scene-data stays importable", async () => {
    const dir = mkdtempSync(join(tmpdir(), "apply-patch-846-"));
    const file = join(dir, "scene-data.mjs");
    const trickyPath = 'assets/a"b\\c\nnewline.png';
    try {
      const text = sceneFile(["  {", "    id: 13,", '    voiceover: "x",', "  },"].join("\n"));
      const result = applyPatchesToText(text, [
        { sceneId: 13, action: "add", media: { type: "image", path: trickyPath } },
      ]);
      expect(result.errors).toEqual([]);
      writeFileSync(file, result.modifiedContent, "utf8");
      const mod = await import(`file://${file}`);
      expect(mod.scenes[0].media.path).toBe(trickyPath);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("reports a malformed media field as a comment instead of crashing the review copy", () => {
    const out = formatPatchEntry({
      sceneId: 1,
      status: "assigned",
      media: { type: "image", path: "assets/a.png", volume: "0.7" },
    });
    expect(out).toContain("INVALID media");
    expect(out).toContain("media: {},");
  });

  it("accepts the { schemaVersion, patches } envelope and rejects any other shape", () => {
    const entry = { sceneId: 1, action: "add", media: { type: "image", path: "a.png" } };
    expect(parsePatchPayload([entry])).toHaveLength(1);
    expect(parsePatchPayload({ schemaVersion: "1.0", patches: [entry] })).toHaveLength(1);
    expect(() => parsePatchPayload({ patches: "nope" })).toThrow(/envelope/);
    expect(() => parsePatchPayload({ schemaVersion: "1.0" })).toThrow(/envelope/);
  });

  it("rejects an unknown media key instead of dropping it silently", () => {
    const result = validateCliPatchEntry(
      {
        sceneId: 1,
        status: "assigned",
        media: { type: "image", path: "assets/a.png", evidnce: true },
      },
      [{ id: 1 }],
      "/fake/content",
    );
    expect(result.valid).toBe(false);
    expect(result.errors.some((error) => error.includes("Unknown media field"))).toBe(true);
    expect(result.errors.some((error) => error.includes("evidnce"))).toBe(true);
  });

  it("locates every scene in the real corpus, including scenes after nested objects", () => {
    const contentRoot = join(__dirname, "..", "content");
    let packs = 0;
    let scenesChecked = 0;
    const failures = [];

    for (const packName of readdirSync(contentRoot)) {
      const file = join(contentRoot, packName, "scene-data.mjs");
      if (!existsSync(file)) continue;
      const source = readFileSync(file, "utf8");
      const ids = listScenes(source).map((scene) => scene.id);
      // A pack that declares scenes but locates none is the exact failure this
      // test exists to catch, so it cannot be skipped as "no scenes here".
      if (ids.length === 0) {
        failures.push({ pack: packName, sceneId: null, errors: ["locator found no scene ids"] });
        continue;
      }
      packs++;

      for (const sceneId of ids) {
        scenesChecked++;
        const result = applyPatchesToText(source, [
          {
            sceneId,
            action: "replace",
            // evidence:false is the explicit de-designation, so the guard does
            // not mask whether the block itself was locatable.
            media: { type: "image", path: "assets/probe.png", evidence: false },
          },
        ]);
        if (result.errors.length > 0 || result.applied.length !== 1) {
          failures.push({ pack: packName, sceneId, errors: result.errors });
          continue;
        }
        if (
          listScenes(result.modifiedContent)
            .map((scene) => scene.id)
            .join(",") !== ids.join(",")
        ) {
          failures.push({ pack: packName, sceneId, errors: ["scene ids changed"] });
          continue;
        }
        const opens = result.modifiedContent.match(/\{/g)?.length ?? 0;
        const closes = result.modifiedContent.match(/\}/g)?.length ?? 0;
        if (opens !== closes) {
          failures.push({
            pack: packName,
            sceneId,
            errors: [`unbalanced braces ${opens}/${closes}`],
          });
        }
      }
    }

    // No content-count thresholds: the corpus grows and packages get archived,
    // so a fixed floor fails for reasons unrelated to the locator. Non-empty
    // output is asserted per pack above instead.
    expect(packs).toBeGreaterThan(0);
    expect(scenesChecked).toBeGreaterThanOrEqual(packs);
    expect(failures).toEqual([]);
  });
});
