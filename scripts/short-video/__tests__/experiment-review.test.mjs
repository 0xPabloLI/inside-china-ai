import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { buildReviewPacket } from "../experiment-review.mjs";

const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl1sAAAAASUVORK5CYII=",
  "base64",
);
// The packet copies clips without probing them, so a few bytes with an .mp4
// extension are enough to exercise the video path.
const TINY_MP4 = Buffer.from("00000018667479706d703432000000006d70343269736f6d", "hex");

const dirs = [];
function fixture() {
  const dir = mkdtempSync(join(tmpdir(), "review-packet-"));
  dirs.push(dir);
  const a = join(dir, "a.png");
  const b = join(dir, "b.png");
  writeFileSync(a, TINY_PNG);
  writeFileSync(b, TINY_PNG);
  return {
    dir,
    manifest: {
      experimentId: "info-layout-v1",
      title: "Native chart vs chart-card",
      pairs: [
        { id: "kimi-ipo", block: "kimi-ipo", a: { image: a }, b: { image: b } },
        { id: "deepinfer", block: "deepinfer", a: { image: a }, b: { image: b } },
      ],
    },
  };
}

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("buildReviewPacket", () => {
  it("writes an HTML packet and a separate unblinding key", () => {
    const { dir, manifest } = fixture();
    const result = buildReviewPacket({ manifest, outDir: join(dir, "out"), seed: 7 });
    expect(result.pairs).toHaveLength(2);
    const html = readFileSync(result.htmlPath, "utf8");
    const key = JSON.parse(readFileSync(result.keyPath, "utf8"));
    expect(html).toContain("Clarity");
    expect(html).toContain("Credibility");
    expect(html).toContain("Memorability");
    expect(html).toContain("Visual hierarchy");
    expect(html).toContain("kimi-ipo-left.png");
    expect(html).not.toContain("leftVariant");
    expect(key.pairs).toHaveLength(2);
    expect(key.pairs[0].left).toMatch(/^[AB]$/);
    expect(key.pairs[0].right).not.toBe(key.pairs[0].left);
  });

  it("is deterministic for the same seed", () => {
    const { dir, manifest } = fixture();
    const one = buildReviewPacket({ manifest, outDir: join(dir, "one"), seed: 9 });
    const two = buildReviewPacket({ manifest, outDir: join(dir, "two"), seed: 9 });
    expect(one.pairs).toEqual(two.pairs);
    expect(JSON.parse(readFileSync(one.keyPath, "utf8")).pairs).toEqual(
      JSON.parse(readFileSync(two.keyPath, "utf8")).pairs,
    );
  });

  it("rejects a missing image", () => {
    const { dir, manifest } = fixture();
    manifest.pairs[0].a.image = join(dir, "nope.png");
    expect(() => buildReviewPacket({ manifest, outDir: join(dir, "out") })).toThrow(
      /missing a.image/,
    );
  });

  it("rejects an unsupported image type", () => {
    const { dir, manifest } = fixture();
    const gif = join(dir, "a.gif");
    writeFileSync(gif, "GIF89a");
    manifest.pairs[0].a.image = gif;
    expect(() => buildReviewPacket({ manifest, outDir: join(dir, "out") })).toThrow(
      /unsupported image/,
    );
  });

  it("rejects an empty pair list", () => {
    expect(() => buildReviewPacket({ manifest: { experimentId: "x", pairs: [] } })).toThrow(
      /at least one/,
    );
  });

  it("rejects a pair id that could escape the asset directory", () => {
    const { dir, manifest } = fixture();
    manifest.pairs[0].id = "../escape";
    expect(() => buildReviewPacket({ manifest, outDir: join(dir, "out") })).toThrow(/slug/);
  });

  it("builds a video pair and stores its kind in the key", () => {
    const dir = mkdtempSync(join(tmpdir(), "review-video-"));
    dirs.push(dir);
    const short = join(dir, "short.mp4");
    const long = join(dir, "long.mp4");
    writeFileSync(short, TINY_MP4);
    writeFileSync(long, TINY_MP4);
    const manifest = {
      experimentId: "highlight-cut-1626",
      title: "35–45s highlight vs 60s control",
      dimensions: [
        { key: "completeness", label: "Completeness" },
        { key: "pace", label: "Pace" },
        { key: "credibility", label: "Credibility" },
        { key: "memorability", label: "Memorability" },
      ],
      pairs: [{ id: "ernie-55", block: "ernie-55", a: { video: long }, b: { video: short } }],
    };
    const result = buildReviewPacket({ manifest, outDir: join(dir, "out"), seed: 11 });
    const html = readFileSync(result.htmlPath, "utf8");
    const key = JSON.parse(readFileSync(result.keyPath, "utf8"));
    expect(html).toContain('el("video"');
    expect(html).toContain('"kind":"video"');
    expect(html).toContain("ernie-55-left.mp4");
    expect(html).toContain("Completeness");
    expect(html).toContain("Pace");
    expect(html).not.toContain("Visual hierarchy");
    expect(key.dimensions.map((dimension) => dimension.key)).toEqual([
      "completeness",
      "pace",
      "credibility",
      "memorability",
    ]);
    expect(key.pairs[0].kind).toBe("video");
    expect(key.pairs[0].leftSource).toMatch(/^(short|long)\.mp4$/);
  });

  it("resolves relative media against the manifest file", () => {
    const { dir, manifest } = fixture();
    manifest.pairs[0].a = { image: "a.png" };
    manifest.pairs[0].b = { image: "b.png" };
    const result = buildReviewPacket({
      manifest,
      manifestPath: join(dir, "review-manifest.json"),
      outDir: join(dir, "out"),
      seed: 3,
    });
    expect(result.pairs).toHaveLength(2);
  });

  it("rejects a pair whose sides mix image and video", () => {
    const { dir, manifest } = fixture();
    const clip = join(dir, "b.mp4");
    writeFileSync(clip, TINY_MP4);
    manifest.pairs[0].b = { video: clip };
    expect(() => buildReviewPacket({ manifest, outDir: join(dir, "out") })).toThrow(
      /share one media kind/,
    );
  });

  it("rejects an unsupported video type", () => {
    const { dir, manifest } = fixture();
    const gif = join(dir, "a.mkv");
    writeFileSync(gif, "matroska");
    manifest.pairs[0].a = { video: gif };
    manifest.pairs[0].b = { video: gif };
    expect(() => buildReviewPacket({ manifest, outDir: join(dir, "out") })).toThrow(
      /unsupported video/,
    );
  });

  it("rejects malformed dimension declarations", () => {
    const { dir, manifest } = fixture();
    manifest.dimensions = [{ key: "Pace" }];
    expect(() => buildReviewPacket({ manifest, outDir: join(dir, "out") })).toThrow(
      /lowercase slug/,
    );
    manifest.dimensions = [{ key: "pace" }, { key: "pace" }];
    expect(() => buildReviewPacket({ manifest, outDir: join(dir, "out") })).toThrow(/repeats/);
  });
});
