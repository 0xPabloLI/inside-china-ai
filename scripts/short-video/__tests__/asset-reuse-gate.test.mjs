import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";
import { checkCrossContentAssetReuse } from "../lib/asset-reuse-gate.mjs";

let root;
let currentDir;

const scene = (id, path) => ({ id, media: { type: "video", path } });

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "asset-reuse-gate-"));

  // Old package that owns the generic footage.
  mkdirSync(join(root, "old-pack", "assets"), { recursive: true });
  writeFileSync(join(root, "old-pack", "assets", "capitol.mp4"), "SAME-CAPITOL-BYTES");
  writeFileSync(
    join(root, "old-pack", "meta.mjs"),
    'export const meta = { createdAt: "2026-12-01" };\n',
  );

  // Current package: the candidate is a byte-for-byte copy.
  currentDir = join(root, "new-pack");
  mkdirSync(join(currentDir, "assets"), { recursive: true });
  writeFileSync(join(currentDir, "assets", "capitol.mp4"), "SAME-CAPITOL-BYTES");
  writeFileSync(join(currentDir, "meta.mjs"), 'export const meta = { createdAt: "2026-12-11" };\n');

  // Unrelated package, so the index has more than one sibling.
  mkdirSync(join(root, "other-pack", "assets"), { recursive: true });
  writeFileSync(join(root, "other-pack", "assets", "unique.jpg"), "OTHER-UNIQUE-BYTES");
  writeFileSync(
    join(root, "other-pack", "meta.mjs"),
    'export const meta = { createdAt: "2026-11-20" };\n',
  );
});

afterAll(() => {
  rmSync(root, { recursive: true, force: true });
});

const run = (scenes, meta = { createdAt: "2026-12-11" }) =>
  checkCrossContentAssetReuse(scenes, {
    contentRoot: root,
    contentDirAbs: currentDir,
    slug: "new-pack",
    meta,
  });

describe("checkCrossContentAssetReuse", () => {
  it("fails an undeclared byte-identical reuse in a new pack", () => {
    const findings = run([scene(1, "assets/capitol.mp4")]);
    expect(findings).toHaveLength(1);
    expect(findings[0].level).toBe("fail");
    expect(findings[0].detail).toContain("old-pack");
    expect(findings[0].fix).toContain("meta.assetReuse");
  });

  it("warns instead of failing for packs created before the gate", () => {
    const findings = run([scene(1, "assets/capitol.mp4")], { createdAt: "2026-12-10" });
    expect(findings).toHaveLength(1);
    expect(findings[0].level).toBe("warn");
  });

  it("passes a generic reuse only with a reason, searches and fallback evidence", () => {
    const findings = run([scene(1, "assets/capitol.mp4")], {
      createdAt: "2026-12-11",
      assetReuse: {
        1: {
          reason: "No fresh generic Capitol clip cleared the relevance gate.",
          searched: ["US Capitol exterior", "Capitol Hill exterior"],
          fallback: true,
        },
      },
    });
    expect(findings).toHaveLength(1);
    expect(findings[0].level).toBe("pass");
  });

  it("fails a generic reuse that skipped the fallback declaration", () => {
    const findings = run([scene(1, "assets/capitol.mp4")], {
      createdAt: "2026-12-11",
      assetReuse: {
        1: { reason: "Lazy", searched: ["Capitol"], fallback: false },
      },
    });
    expect(findings).toHaveLength(1);
    expect(findings[0].level).toBe("fail");
    expect(findings[0].detail).toContain("fallback");
  });

  it("fails a generic reuse without search evidence", () => {
    const findings = run([scene(1, "assets/capitol.mp4")], {
      createdAt: "2026-12-11",
      assetReuse: {
        1: { reason: "No alternative", searched: [], fallback: true },
      },
    });
    expect(findings).toHaveLength(1);
    expect(findings[0].level).toBe("fail");
    expect(findings[0].detail).toContain("searched");
  });

  it("passes a same-event reuse with a reason and no search list", () => {
    const findings = run([scene(1, "assets/capitol.mp4")], {
      createdAt: "2026-12-11",
      assetReuse: {
        1: { sameEvent: true, reason: "Same Senate hearing, continued coverage." },
      },
    });
    expect(findings).toHaveLength(1);
    expect(findings[0].level).toBe("pass");
  });

  it("ignores files that are not referenced by scene data", () => {
    const findings = run([scene(1, "assets/not-used.mp4")]);
    expect(findings).toEqual([]);
  });
});
