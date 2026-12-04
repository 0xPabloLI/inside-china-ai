import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  BILIBILI_METADATA_LIMIT,
  buildBilibiliClipDownloadArgs,
  buildBilibiliSpaceListArgs,
  enrichBilibiliCandidates,
  parseBilibiliSpaceFlat,
} from "../lib/vertical-bilibili.mjs";
import { harvestEntity } from "../lib/vertical-harvest.mjs";
import { loadPool } from "../lib/vertical-pool.mjs";

const W = 90;
const H = 160;

const fixture = (name) =>
  JSON.parse(
    readFileSync(new URL(`./fixtures/vertical-platforms/${name}`, import.meta.url), "utf8"),
  );

function busyFrame() {
  const buffer = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const value = (x * 7 + y * 13) % 200;
      const offset = (y * W + x) * 3;
      buffer[offset] = value;
      buffer[offset + 1] = (value * 3) % 255;
      buffer[offset + 2] = (value * 5) % 255;
    }
  }
  return buffer;
}

const bilibiliRegistry = {
  version: 1,
  entities: [
    {
      id: "sensetime",
      name: "SenseTime",
      aliases: ["SenseTime", "商汤"],
      sources: [
        {
          platform: "bilibili",
          handle: "商汤科技SenseTime",
          url: "https://space.bilibili.com/630319191",
          priority: "P1",
          native: "mixed",
          native_ratio: 0.6,
          status: "verified",
          rights: "editorial_credit",
          sample_size: 10,
          native_count: 6,
          sample_surface: "recent_uploads",
        },
      ],
    },
  ],
};

const tiktokRegistry = {
  version: 1,
  entities: [
    {
      id: "unitree",
      name: "Unitree",
      aliases: ["Unitree", "宇树"],
      sources: [
        {
          platform: "tiktok",
          handle: "@unitree",
          url: "https://www.tiktok.com/@unitree",
          priority: "P2",
          native: "mixed",
          native_ratio: 0.5,
          status: "verified",
          rights: "editorial_credit",
          sample_size: 10,
        },
      ],
    },
  ],
};

function bilibiliDeps({ downloads = [] } = {}) {
  return {
    cookieSource: "firefox:/tmp/profile",
    sleep: async () => {},
    fetchJson: async (url) => {
      if (url.includes("BV1sJxx61EbC")) return fixture("bilibili-view-portrait.json");
      if (url.includes("BV1ny1jzjEQT")) return fixture("bilibili-view-landscape.json");
      throw new Error("HTTP 412");
    },
    ocrFrame: async () => ({
      ok: true,
      backend: "fake",
      text: "",
      lines: [],
      confidence: null,
      areaShare: 0,
      error: null,
    }),
    execFileSync: (command, args) => {
      if (command.endsWith("yt-dlp") && args.includes("--dump-single-json")) {
        return {
          status: 0,
          stdout: JSON.stringify(fixture("bilibili-space-flat.json")),
          stderr: "",
        };
      }
      if (command.endsWith("yt-dlp") && args.includes("-o")) {
        const dest = args[args.indexOf("-o") + 1];
        downloads.push(dest);
        writeFileSync(dest, Buffer.from("fake bilibili mp4"));
        return { status: 0, stdout: "", stderr: "" };
      }
      if (command.endsWith("ffprobe")) {
        return {
          status: 0,
          stdout: JSON.stringify({
            streams: [{ width: 1080, height: 1920 }],
            format: { duration: "31.0", bit_rate: "4000000" },
          }),
          stderr: "",
        };
      }
      if (command.endsWith("ffmpeg")) {
        if (args.includes("rawvideo")) return { status: 0, stdout: busyFrame(), stderr: "" };
        writeFileSync(args[args.length - 1], Buffer.from("fake jpg"));
        return { status: 0, stdout: "", stderr: "" };
      }
      return { status: 1, stdout: "", stderr: `unexpected ${command}` };
    },
    now: () => new Date("2026-12-04T12:00:00Z"),
    log: () => {},
  };
}

function fixturePaths() {
  const dir = mkdtempSync(join(tmpdir(), "vertical-bilibili-"));
  const poolPath = join(dir, "pool.json");
  writeFileSync(poolPath, JSON.stringify({ version: 1, updated_at: null, entries: [] }));
  const catalogPath = join(dir, "catalog.yml");
  writeFileSync(catalogPath, "# test catalog\n");
  return { dir, poolPath, catalogPath };
}

describe("Bilibili listing", () => {
  it("parses the flat space listing into candidate rows", () => {
    const listing = parseBilibiliSpaceFlat(JSON.stringify(fixture("bilibili-space-flat.json")), {
      channelUrl: "https://space.bilibili.com/630319191",
    });
    expect(listing.entries).toHaveLength(2);
    expect(listing.entries[0]).toMatchObject({
      video_id: "BV1sJxx61EbC",
      url: "https://www.bilibili.com/video/BV1sJxx61EbC",
      metadata_source: "flat_listing",
    });
  });

  it("builds a flat listing request with cookies and a bounded page", () => {
    const args = buildBilibiliSpaceListArgs("https://space.bilibili.com/630319191", {
      maxCandidates: 12,
      cookieSource: "firefox:/tmp/profile",
    });
    expect(args).toContain("--cookies-from-browser");
    expect(args).toContain("--flat-playlist");
    expect(args[args.indexOf("--playlist-end") + 1]).toBe("12");
    expect(args[args.length - 1]).toBe("https://space.bilibili.com/630319191/video");
  });

  it("bounds metadata enrichment to the requested rows", async () => {
    const listing = parseBilibiliSpaceFlat(JSON.stringify(fixture("bilibili-space-flat.json")), {
      channelUrl: "https://space.bilibili.com/630319191",
    });
    let calls = 0;
    const enriched = await enrichBilibiliCandidates(listing, {
      limit: 1,
      fetchJson: async () => {
        calls += 1;
        return fixture("bilibili-view-portrait.json");
      },
      sleep: async () => {},
    });
    expect(calls).toBe(1);
    expect(enriched.metadata_fetched).toBe(1);
    expect(enriched.metadata_failed).toBe(0);
    expect(enriched.entries[0]).toMatchObject({
      title: "灵犀X2 便利店 24 小时无人值守挑战",
      author: "商汤科技SenseTime",
      width: 1080,
      height: 1920,
      metadata_source: "bilibili_view",
    });
    expect(enriched.entries[1].metadata_source).toBe("flat_listing");
  });

  it("keeps a metadata failure on the row instead of guessing", async () => {
    const listing = parseBilibiliSpaceFlat(JSON.stringify(fixture("bilibili-space-flat.json")), {
      channelUrl: "https://space.bilibili.com/630319191",
    });
    let calls = 0;
    const enriched = await enrichBilibiliCandidates(listing, {
      limit: 2,
      fetchJson: async (url) => {
        calls += 1;
        if (url.includes("BV1sJxx61EbC")) return fixture("bilibili-view-portrait.json");
        throw new Error("HTTP 412");
      },
      sleep: async () => {},
    });
    expect(calls).toBe(2);
    expect(enriched.metadata_fetched).toBe(1);
    expect(enriched.metadata_failed).toBe(1);
    expect(enriched.entries[1].metadata_error).toContain("HTTP 412");
    expect(enriched.entries.length).toBeLessThanOrEqual(BILIBILI_METADATA_LIMIT);
  });

  it("builds a clipped download that caps the long side at 1920", () => {
    const args = buildBilibiliClipDownloadArgs({
      url: "https://www.bilibili.com/video/BV1sJxx61EbC",
      dest: "/tmp/clip.mp4",
      clipSeconds: 8,
      cookieSource: "firefox:/tmp/profile",
      ffmpegLocation: "/opt/homebrew/bin",
    });
    expect(args).toContain("--download-sections");
    expect(args[args.indexOf("--download-sections") + 1]).toBe("*0-8");
    expect(args[args.indexOf("-f") + 1]).toContain("height<=1920");
    expect(args).toContain("--cookies-from-browser");
    expect(args[args.indexOf("-o") + 1]).toBe("/tmp/clip.mp4");
  });
});

describe("Bilibili end-to-end harvest", () => {
  it("lists, reads platform metadata, rejects landscape early, and writes a Bilibili entry", async () => {
    const { dir, poolPath, catalogPath } = fixturePaths();
    try {
      const downloads = [];
      const report = await harvestEntity(
        {
          entityQuery: "SenseTime",
          platform: "bilibili",
          limit: 2,
          registry: bilibiliRegistry,
          poolPath,
          catalogPath,
          rootDir: dir,
          outputDir: join(dir, "output"),
          clipSeconds: 8,
        },
        bilibiliDeps({ downloads }),
      );
      expect(report.status).toBe("harvested");
      expect(report.source).toMatchObject({
        platform: "bilibili",
        handle: "商汤科技SenseTime",
        priority: "P1",
      });
      expect(report.metadata).toEqual({ fetched: 2, failed: 0 });
      expect(report.accepted).toHaveLength(1);
      expect(report.rejected.map((item) => item.reason)).toContain(
        "metadata not portrait (2560×1440)",
      );
      expect(downloads).toHaveLength(1);

      const pool = loadPool(poolPath);
      expect(pool.entries).toHaveLength(1);
      expect(pool.entries[0]).toMatchObject({
        entity_id: "sensetime",
        platform: "bilibili",
        source_id: "bilibili:630319191",
        video_id: "BV1sJxx61EbC",
        author: "商汤科技SenseTime",
        source_language: "zh",
        credit: "SenseTime official Bilibili",
        rights: "editorial_credit",
        width: 1080,
        height: 1920,
        platform_metadata: {
          platform: "bilibili",
          author: "商汤科技SenseTime",
          duration_s: 31,
          width: 1080,
          height: 1920,
          extracted_from: "bilibili_view",
        },
      });
      const catalog = readFileSync(catalogPath, "utf8");
      expect(catalog).toContain("orientation: vertical");
      expect(catalog).toContain("source_language: zh");
      expect(catalog).toContain("SenseTime official Bilibili");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("reports a blocked platform without invoking a download", async () => {
    const { dir, poolPath, catalogPath } = fixturePaths();
    try {
      let calls = 0;
      const deps = bilibiliDeps();
      deps.execFileSync = () => {
        calls += 1;
        return { status: 1, stdout: "", stderr: "should not run" };
      };
      const report = await harvestEntity(
        {
          entityQuery: "Unitree",
          platform: "tiktok",
          limit: 1,
          registry: tiktokRegistry,
          poolPath,
          catalogPath,
          rootDir: dir,
          outputDir: join(dir, "output"),
        },
        deps,
      );
      expect(report.status).toBe("manual_takeover_required");
      expect(report.blocked).toMatchObject({
        platform: "tiktok",
        access: "login_required",
        harvest: "manual_assisted",
        login: "cdp_profile",
      });
      expect(report.blocked.reason).toMatch(/captcha|bot challenge|human login/i);
      expect(report.takeover.steps.length).toBeGreaterThan(0);
      expect(calls).toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
