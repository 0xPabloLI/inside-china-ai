/**
 * Tests for the video-asset fetch helper / CLI (2026-12-20).
 *
 * The download path must preserve the source bytes untouched and report the
 * measured audio stream; the CLI helpers must keep --out inside the pack.
 * No test touches the network or the real content tree.
 */
import { describe, it, expect, vi } from "vitest";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join, resolve } from "path";
import { fileURLToPath } from "url";
import {
  MAX_VIDEO_ASSET_BYTES,
  classifyAssetContentType,
  downloadVideoAsset,
  formatAssetProbeSummary,
  isHttpUrl,
} from "../lib/video-asset-fetch.mjs";

const CONTENT_ROOT = resolve(fileURLToPath(new URL("../content", import.meta.url)));
const loadCli = () => import("../fetch-video-asset.mjs");

const withTempDir = async (fn) => {
  const dir = mkdtempSync(join(tmpdir(), "fetch-video-asset-"));
  try {
    return await fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

describe("video asset content-type and URL guards", () => {
  it("accepts video and octet-stream responses and rejects HTML error pages", () => {
    expect(classifyAssetContentType("video/mp4").ok).toBe(true);
    expect(classifyAssetContentType("video/webm; charset=binary").ok).toBe(true);
    expect(classifyAssetContentType("application/octet-stream").ok).toBe(true);
    expect(classifyAssetContentType("").ok).toBe(true);
    expect(classifyAssetContentType("text/html").ok).toBe(false);
    expect(classifyAssetContentType("application/json").ok).toBe(false);
  });

  it("only accepts http(s) URLs", () => {
    expect(isHttpUrl("https://example.com/a.mp4")).toBe(true);
    expect(isHttpUrl("http://example.com/a.mp4")).toBe(true);
    expect(isHttpUrl("file:///tmp/a.mp4")).toBe(false);
    expect(isHttpUrl("not a url")).toBe(false);
  });
});

describe("video asset probe summary", () => {
  it("reports a real audio track as yes and explains the default bed", () => {
    const summary = formatAssetProbeSummary({
      hasAudio: true,
      width: 1920,
      height: 1080,
      durationMs: 32400,
    });
    expect(summary.hasAudio).toBe(true);
    expect(summary.videoLine).toBe("Video: 1920×1080, 32.4s");
    expect(summary.audioLine).toContain("Audio: yes");
    expect(summary.audioLine).toContain("0.25");
  });

  it("reports a source without an audio stream as none and tells the author to check the source", () => {
    const summary = formatAssetProbeSummary({
      hasAudio: false,
      width: 1280,
      height: 720,
      durationMs: 10050,
    });
    expect(summary.hasAudio).toBe(false);
    expect(summary.videoLine).toBe("Video: 1280×720, 10.1s");
    expect(summary.audioLine).toContain("Audio: none");
    expect(summary.audioLine).toContain("silent-by-design");
  });

  it("never turns a failed probe into a silent verdict", () => {
    const summary = formatAssetProbeSummary(null);
    expect(summary.hasAudio).toBeNull();
    expect(summary.audioLine).toContain("Audio: unknown");
  });
});

describe("downloadVideoAsset", () => {
  const mp4Bytes = Buffer.alloc(4096, 7);

  it("writes the response bytes unchanged and returns the injected probe", async () => {
    await withTempDir(async (dir) => {
      const outPathAbs = join(dir, "assets", "demo.mp4");
      const result = await downloadVideoAsset({
        url: "https://example.com/demo.mp4",
        outPathAbs,
        fetchFn: async () =>
          new Response(mp4Bytes, {
            status: 200,
            headers: { "content-type": "video/mp4" },
          }),
        probeMedia: () => ({ hasAudio: true, width: 1280, height: 720, durationMs: 10000 }),
      });
      expect(result.bytes).toBe(mp4Bytes.length);
      expect(result.contentType).toBe("video/mp4");
      expect(result.probe.hasAudio).toBe(true);
      expect(readFileSync(outPathAbs).equals(mp4Bytes)).toBe(true);
    });
  });

  it("sends the page Referer when provided", async () => {
    await withTempDir(async (dir) => {
      let seenHeaders = null;
      await downloadVideoAsset({
        url: "https://cdn.example.com/demo.mp4",
        outPathAbs: join(dir, "demo.mp4"),
        referer: "https://example.com/post",
        fetchFn: async (_url, init) => {
          seenHeaders = init.headers;
          return new Response(mp4Bytes, {
            status: 200,
            headers: { "content-type": "video/mp4" },
          });
        },
        probeMedia: () => null,
      });
      expect(seenHeaders.Referer).toBe("https://example.com/post");
      expect(seenHeaders["User-Agent"]).toContain("Mozilla/5.0");
    });
  });

  it("refuses an HTML response and writes nothing", async () => {
    await withTempDir(async (dir) => {
      const outPathAbs = join(dir, "demo.mp4");
      await expect(
        downloadVideoAsset({
          url: "https://example.com/demo.mp4",
          outPathAbs,
          fetchFn: async () =>
            new Response("<html>login</html>", {
              status: 200,
              headers: { "content-type": "text/html" },
            }),
          probeMedia: () => null,
        }),
      ).rejects.toThrow(/unexpected content-type text\/html/);
      expect(existsSync(outPathAbs)).toBe(false);
    });
  });

  it("surfaces HTTP failures without leaving a partial file", async () => {
    await withTempDir(async (dir) => {
      const outPathAbs = join(dir, "demo.mp4");
      await expect(
        downloadVideoAsset({
          url: "https://example.com/demo.mp4",
          outPathAbs,
          fetchFn: async () => new Response("no", { status: 403 }),
          probeMedia: () => null,
        }),
      ).rejects.toThrow(/HTTP 403/);
      expect(existsSync(outPathAbs)).toBe(false);
    });
  });

  it("enforces the size limit and removes the temporary file", async () => {
    await withTempDir(async (dir) => {
      const outPathAbs = join(dir, "demo.mp4");
      await expect(
        downloadVideoAsset({
          url: "https://example.com/demo.mp4",
          outPathAbs,
          maxBytes: 1024,
          fetchFn: async () =>
            new Response(mp4Bytes, {
              status: 200,
              headers: { "content-type": "video/mp4" },
            }),
          probeMedia: () => null,
        }),
      ).rejects.toThrow(/exceeds size limit/);
      expect(existsSync(outPathAbs)).toBe(false);
    });
    expect(MAX_VIDEO_ASSET_BYTES).toBeGreaterThan(50 * 1024 * 1024);
  });
});

describe("fetch-video-asset CLI", () => {
  it("exports its helpers without running main at import", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const before = process.exitCode;
    try {
      const mod = await loadCli();
      await new Promise((done) => setTimeout(done, 0));
      expect(typeof mod.parseFetchArgs).toBe("function");
      expect(typeof mod.resolveContentDir).toBe("function");
      expect(typeof mod.resolveOutPath).toBe("function");
      expect(typeof mod.runFetchVideoAsset).toBe("function");
      expect(log).not.toHaveBeenCalled();
      expect(error).not.toHaveBeenCalled();
      expect(process.exitCode).toBe(before);
    } finally {
      vi.restoreAllMocks();
    }
  });

  it("parses the download flags", async () => {
    const { parseFetchArgs } = await loadCli();
    expect(
      parseFetchArgs([
        "--content",
        "pi1-physical-intelligence",
        "--url",
        "https://example.com/a.mp4",
        "--out",
        "assets/a.mp4",
        "--referer",
        "https://example.com/page",
        "--force",
        "--require-audio",
      ]),
    ).toEqual({
      content: "pi1-physical-intelligence",
      url: "https://example.com/a.mp4",
      out: "assets/a.mp4",
      referer: "https://example.com/page",
      force: true,
      requireAudio: true,
      help: false,
    });
  });

  it("runs end-to-end in an isolated content root and enforces --require-audio", async () => {
    const { runFetchVideoAsset } = await loadCli();
    const bytes = Buffer.from("fake mp4 bytes");
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await withTempDir(async (root) => {
        const options = {
          content: "demo-pack",
          url: "https://example.com/demo.mp4",
          out: "assets/demo.mp4",
          force: false,
          requireAudio: true,
        };
        const silentCode = await runFetchVideoAsset(options, {
          contentRoot: root,
          fetchFn: async () =>
            new Response(bytes, { status: 200, headers: { "content-type": "video/mp4" } }),
          probeMedia: () => ({ hasAudio: false, width: 1280, height: 720, durationMs: 5000 }),
        });
        expect(silentCode).toBe(1);
        expect(existsSync(join(root, "demo-pack", "assets", "demo.mp4"))).toBe(true);
        expect(log.mock.calls.flat().join("\n")).toContain("Audio: none");
        expect(error.mock.calls.flat().join("\n")).toContain("--require-audio");

        const overwriteCode = await runFetchVideoAsset(options, {
          contentRoot: root,
          fetchFn: async () => {
            throw new Error("should not fetch without --force");
          },
          probeMedia: () => ({ hasAudio: true }),
        });
        expect(overwriteCode).toBe(1);
        expect(error.mock.calls.flat().join("\n")).toContain("already exists");

        log.mockClear();
        error.mockClear();
        const audioCode = await runFetchVideoAsset(
          { ...options, force: true },
          {
            contentRoot: root,
            fetchFn: async () =>
              new Response(bytes, { status: 200, headers: { "content-type": "video/mp4" } }),
            probeMedia: () => ({ hasAudio: true, width: 1280, height: 720, durationMs: 5000 }),
          },
        );
        expect(audioCode).toBe(0);
        expect(log.mock.calls.flat().join("\n")).toContain("Audio: yes");
        expect(error).not.toHaveBeenCalled();
      });
    } finally {
      vi.restoreAllMocks();
    }
  });

  it("keeps --content and --out inside their roots", async () => {
    const { resolveContentDir, resolveOutPath } = await loadCli();
    expect(resolveContentDir("my-pack")).toBe(resolve(CONTENT_ROOT, "my-pack"));
    for (const slug of [".", "..", "../outside", "/tmp/pack"]) {
      expect(() => resolveContentDir(slug), slug).toThrow(/must name a pack inside/);
    }
    const contentDir = resolveContentDir("my-pack");
    expect(resolveOutPath(contentDir, "assets/demo.mp4")).toBe(
      resolve(contentDir, "assets/demo.mp4"),
    );
    expect(resolveOutPath(contentDir, resolve(contentDir, "assets/abs.mp4"))).toBe(
      resolve(contentDir, "assets/abs.mp4"),
    );
    for (const out of ["../other.mp4", "/tmp/outside.mp4", "assets/../../other.mp4"]) {
      expect(() => resolveOutPath(contentDir, out), out).toThrow(/must stay inside|relative path/);
    }
  });
});
