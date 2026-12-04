import { describe, it, expect } from "vitest";
import { mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  catalogEntriesFor,
  classifyHarvestError,
  clipWindow,
  harvestEntity,
  inferContentType,
  parseShortsListJson,
  rankCandidates,
} from "../lib/vertical-harvest.mjs";
import { loadPool } from "../lib/vertical-pool.mjs";
import { mergeTextPolicy } from "../lib/vertical-text-audit.mjs";

const W = 90;
const H = 160;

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

function matteFrame() {
  const buffer = busyFrame();
  for (let y = 0; y < H; y += 1) {
    if (y >= 32 && y < H - 32) continue;
    for (let x = 0; x < W; x += 1) {
      const offset = (y * W + x) * 3;
      buffer[offset] = 0;
      buffer[offset + 1] = 0;
      buffer[offset + 2] = 0;
    }
  }
  return buffer;
}

const registry = {
  version: 1,
  entities: [
    {
      id: "agibot",
      name: "AgiBot",
      aliases: ["AgiBot", "智元"],
      sources: [
        {
          platform: "youtube",
          handle: "@AGIBOTofficial",
          url: "https://www.youtube.com/@AGIBOTofficial",
          priority: "P1",
          native: "mixed",
          native_ratio: 0.61,
          status: "verified",
          rights: "editorial_credit",
          sample_size: 28,
          native_count: 17,
          sample_surface: "shorts",
        },
      ],
    },
    {
      id: "cambricon",
      name: "Cambricon",
      aliases: ["寒武纪"],
      sources: [],
    },
  ],
};

const listing = {
  channel: "AgiBot",
  channel_url: "https://www.youtube.com/@AGIBOTofficial",
  entries: [
    {
      id: "vid1",
      title: "AgiBot factory line robot demo",
      url: "https://www.youtube.com/watch?v=vid1",
      duration: 20,
      upload_date: "20261201",
      index: 0,
    },
    {
      id: "vid2",
      title: "Unrelated office tour",
      url: "https://www.youtube.com/watch?v=vid2",
      duration: 30,
      upload_date: "20261101",
      index: 1,
    },
    {
      id: "long1",
      title: "AgiBot full documentary",
      url: "https://www.youtube.com/watch?v=long1",
      duration: 900,
      upload_date: "20260101",
      index: 2,
    },
  ],
};

function fakeDeps({ portrait = true, matte = false, duration = 20, ocrText = "" } = {}) {
  const writes = [];
  return {
    writes,
    deps: {
      ocrFrame: async () => ({
        ok: true,
        backend: "fake",
        text: ocrText,
        lines: ocrText ? ocrText.split("\n").map((text) => ({ text, confidence: 1 })) : [],
        confidence: ocrText ? 1 : null,
        areaShare: 0,
        error: null,
      }),
      execFileSync: (command, args) => {
        if (command.endsWith("yt-dlp") && args.includes("--dump-single-json")) {
          return { status: 0, stdout: JSON.stringify(listing), stderr: "" };
        }
        if (command.endsWith("yt-dlp") && args.includes("-o")) {
          const dest = args[args.indexOf("-o") + 1];
          writeFileSync(dest, Buffer.from("fake mp4 bytes"));
          writes.push(dest);
          return { status: 0, stdout: "", stderr: "" };
        }
        if (command.endsWith("ffprobe")) {
          return {
            status: 0,
            stdout: JSON.stringify({
              streams: [{ width: portrait ? 720 : 1920, height: portrait ? 1280 : 1080 }],
              format: { duration: String(duration) },
            }),
            stderr: "",
          };
        }
        if (command.endsWith("ffmpeg")) {
          if (args.includes("rawvideo"))
            return { status: 0, stdout: matte ? matteFrame() : busyFrame(), stderr: "" };
          const dest = args[args.length - 1];
          writeFileSync(dest, Buffer.from("fake jpg"));
          return { status: 0, stdout: "", stderr: "" };
        }
        return { status: 1, stdout: "", stderr: `unexpected ${command}` };
      },
      now: () => new Date("2026-12-03T12:00:00Z"),
      log: () => {},
    },
  };
}

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), "vertical-harvest-"));
  const poolPath = join(dir, "pool.json");
  writeFileSync(poolPath, JSON.stringify({ version: 1, updated_at: null, entries: [] }));
  const catalogPath = join(dir, "catalog.yml");
  writeFileSync(catalogPath, "# test catalog\n");
  return { dir, poolPath, catalogPath };
}

describe("parse and rank candidates", () => {
  it("normalizes a flat playlist", () => {
    const parsed = parseShortsListJson(JSON.stringify(listing));
    expect(parsed.entries).toHaveLength(3);
    expect(parsed.entries[0]).toMatchObject({
      video_id: "vid1",
      duration_s: 20,
      published_at: "2026-12-01",
    });
  });

  it("ranks the need match first and drops over-long sources", () => {
    const parsed = parseShortsListJson(JSON.stringify(listing));
    const ranked = rankCandidates(parsed.entries, { need: "factory line" });
    expect(ranked.map((candidate) => candidate.video_id)).toEqual(["vid1", "vid2"]);
    expect(ranked[0].score).toBeGreaterThan(ranked[1].score);
  });

  it("penalizes already-used candidates", () => {
    const parsed = parseShortsListJson(JSON.stringify(listing));
    const ranked = rankCandidates(parsed.entries, {
      need: "factory line",
      usedIds: new Set(["vid1"]),
    });
    expect(ranked[0].video_id).toBe("vid2");
  });

  it("keeps the clip window inside the source", () => {
    expect(clipWindow(20, 8)).toEqual({ start: 0, end: 8 });
    expect(clipWindow(5, 8)).toEqual({ start: 0, end: 5 });
    expect(clipWindow(3, 8)).toBeNull();
    expect(clipWindow(20, 99)).toEqual({ start: 0, end: 12 });
  });
});

describe("harvest metadata", () => {
  it("classifies editorial buckets from the title", () => {
    expect(inferContentType("G2's 24-Hour Convenience Store Challenge")).toBe("demo");
    expect(inferContentType("Inside the factory production line")).toBe("factory");
    expect(inferContentType("Partner Conference keynote")).toBe("event");
    expect(inferContentType("AgiBot X2 launch")).toBe("product");
    expect(inferContentType("Untitled clip")).toBe("unknown");
  });

  it("separates blocks from transient download failures", () => {
    expect(classifyHarvestError("ERROR: HTTP Error 403: Forbidden")).toBe("blocked");
    expect(classifyHarvestError("ERROR: HTTP Error 429: Too Many Requests")).toBe("rate_limited");
    expect(classifyHarvestError("ERROR: Private video")).toBe("unavailable");
    expect(classifyHarvestError("ERROR: Connection reset by peer")).toBe("download_failed");
  });
});

describe("catalog entries", () => {
  it("writes one video and three image entries with vertical metadata", () => {
    const entries = catalogEntriesFor({
      title: "AgiBot factory line robot demo",
      entity_id: "agibot",
      source_url: "https://www.youtube.com/watch?v=vid1",
      rights: "editorial_credit",
      credit: "AgiBot official YouTube",
      published_at: "2026-12-01",
      harvested_at: "2026-12-03T12:00:00Z",
      clip_start_s: 0,
      clip_end_s: 8,
      width: 720,
      height: 1280,
      files: {
        clip: "assets/vertical/agibot/vid1/clip.mp4",
        frames: [
          "assets/vertical/agibot/vid1/frame-01.jpg",
          "assets/vertical/agibot/vid1/frame-02.jpg",
          "assets/vertical/agibot/vid1/frame-03.jpg",
        ],
      },
      topic_keywords: ["factory", "robot"],
    });
    expect(entries).toHaveLength(4);
    expect(entries[0]).toMatchObject({
      type: "video",
      orientation: "vertical",
      width: 720,
      height: 1280,
    });
    expect(entries.slice(1).every((entry) => entry.type === "image")).toBe(true);
  });

  it("declares the measured frame size for non-9:16 sources", () => {
    const entries = catalogEntriesFor({
      title: "10,000 units rolled off the production line",
      entity_id: "agibot",
      source_url: "https://www.youtube.com/watch?v=vid2",
      rights: "editorial_credit",
      credit: "AgiBot official YouTube",
      published_at: "2026-12-01",
      harvested_at: "2026-12-04T00:00:00Z",
      clip_start_s: 0,
      clip_end_s: 5,
      width: 880,
      height: 1920,
      frame_width: 720,
      frame_height: 1570,
      files: {
        clip: "assets/vertical/agibot/vid2/clip.mp4",
        frames: ["assets/vertical/agibot/vid2/frame-01.jpg"],
      },
      topic_keywords: ["factory"],
    });
    expect(entries[1]).toMatchObject({ type: "image", width: 720, height: 1570 });
    expect(entries[0]).toMatchObject({ type: "video", width: 880, height: 1920 });
  });
});

describe("harvestEntity", () => {
  it("downloads, probes, samples, writes the pool and appends the catalog", async () => {
    const { dir, poolPath, catalogPath } = fixture();
    try {
      const { deps, writes } = fakeDeps();
      const report = await harvestEntity(
        {
          entityQuery: "AgiBot",
          need: "factory line",
          limit: 1,
          registry,
          poolPath,
          catalogPath,
          rootDir: dir,
          outputDir: join(dir, "output"),
          clipSeconds: 8,
        },
        deps,
      );
      expect(report.status).toBe("harvested");
      expect(report.accepted).toHaveLength(1);
      expect(report.accepted[0].id).toBe("agibot:vid1");
      expect(writes).toHaveLength(1);
      const pool = loadPool(poolPath);
      expect(pool.entries).toHaveLength(1);
      expect(pool.entries[0]).toMatchObject({
        entity_id: "agibot",
        video_id: "vid1",
        width: 720,
        height: 1280,
        frame_width: 720,
        frame_height: 1280,
        native_vertical: true,
      });
      const catalog = readFileSync(catalogPath, "utf8");
      expect(catalog).toContain("assets/vertical/agibot/vid1/clip.mp4");
      expect(catalog).toContain("orientation: vertical");
      expect(readFileSync(report.report_path, "utf8")).toContain('"status": "harvested"');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("reuses a fresh pool entry without downloading again", async () => {
    const { dir, poolPath, catalogPath } = fixture();
    try {
      const { deps, writes } = fakeDeps();
      const options = {
        entityQuery: "AgiBot",
        need: "factory line",
        limit: 1,
        registry,
        poolPath,
        catalogPath,
        rootDir: dir,
        outputDir: join(dir, "output"),
      };
      await harvestEntity(options, deps);
      const second = await harvestEntity(options, deps);
      expect(second.status).toBe("reused");
      expect(writes).toHaveLength(1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("re-downloads a pool entry whose binary disappeared", async () => {
    const { dir, poolPath, catalogPath } = fixture();
    try {
      const { deps, writes } = fakeDeps();
      const options = {
        entityQuery: "AgiBot",
        need: "factory line",
        limit: 1,
        registry,
        poolPath,
        catalogPath,
        rootDir: dir,
        outputDir: join(dir, "output"),
      };
      await harvestEntity(options, deps);
      unlinkSync(join(dir, "assets/vertical/agibot/vid1/clip.mp4"));
      const second = await harvestEntity(options, deps);
      expect(second.status).toBe("harvested");
      expect(second.accepted[0].id).toBe("agibot:vid1");
      expect(writes).toHaveLength(2);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("rejects a portrait container whose pixels are horizontal", async () => {
    const { dir, poolPath, catalogPath } = fixture();
    try {
      const { deps } = fakeDeps({ portrait: false });
      const report = await harvestEntity(
        {
          entityQuery: "AgiBot",
          need: "factory line",
          limit: 1,
          registry,
          poolPath,
          catalogPath,
          rootDir: dir,
          outputDir: join(dir, "output"),
        },
        deps,
      );
      expect(report.status).toBe("no_usable_clip");
      expect(report.rejected[0].reason).toMatch(/not portrait/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("rejects a source shorter than the 4s floor after probing", async () => {
    const { dir, poolPath, catalogPath } = fixture();
    try {
      const { deps } = fakeDeps({ duration: 3 });
      const report = await harvestEntity(
        {
          entityQuery: "AgiBot",
          need: "factory line",
          limit: 1,
          registry,
          poolPath,
          catalogPath,
          rootDir: dir,
          outputDir: join(dir, "output"),
        },
        deps,
      );
      expect(report.status).toBe("no_usable_clip");
      expect(report.rejected[0].reason).toMatch(/source shorter than 4s/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("force-accept overrides a matte false positive, keeping the review flag", async () => {
    const { dir, poolPath, catalogPath } = fixture();
    try {
      const { deps } = fakeDeps({ matte: true });
      const report = await harvestEntity(
        {
          entityQuery: "AgiBot",
          need: "factory line",
          limit: 1,
          forceAccept: ["vid1"],
          registry,
          poolPath,
          catalogPath,
          rootDir: dir,
          outputDir: join(dir, "output"),
        },
        deps,
      );
      expect(report.status).toBe("harvested");
      const pool = loadPool(poolPath);
      expect(pool.entries[0]).toMatchObject({
        video_id: "vid1",
        native_vertical: true,
        native_override: "manual",
        needs_review: true,
        native_confidence: 0.3,
      });
      expect(report.accepted[0].native_override).toBe("manual");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("force-accept still rejects a landscape container", async () => {
    const { dir, poolPath, catalogPath } = fixture();
    try {
      const { deps } = fakeDeps({ portrait: false });
      const report = await harvestEntity(
        {
          entityQuery: "AgiBot",
          need: "factory line",
          limit: 1,
          forceAccept: ["vid1"],
          registry,
          poolPath,
          catalogPath,
          rootDir: dir,
          outputDir: join(dir, "output"),
        },
        deps,
      );
      expect(report.status).toBe("no_usable_clip");
      expect(report.rejected[0].reason).toMatch(/not portrait/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("returns needs_discovery for an entity without sources", async () => {
    const { dir, poolPath, catalogPath } = fixture();
    try {
      const { deps } = fakeDeps();
      const report = await harvestEntity(
        {
          entityQuery: "寒武纪",
          registry,
          poolPath,
          catalogPath,
          rootDir: dir,
          outputDir: join(dir, "output"),
        },
        deps,
      );
      expect(report.status).toBe("needs_discovery");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("does not write on a dry run", async () => {
    const { dir, poolPath, catalogPath } = fixture();
    try {
      const { deps, writes } = fakeDeps();
      const report = await harvestEntity(
        {
          entityQuery: "AgiBot",
          need: "factory line",
          dryRun: true,
          registry,
          poolPath,
          catalogPath,
          rootDir: dir,
          outputDir: join(dir, "output"),
        },
        deps,
      );
      expect(report.status).toBe("dry_run");
      expect(report.candidates.length).toBeGreaterThan(0);
      expect(writes).toHaveLength(0);
      expect(loadPool(poolPath).entries).toHaveLength(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("records on-screen language and text risk before writing the pool", async () => {
    const { dir, poolPath, catalogPath } = fixture();
    try {
      const { deps } = fakeDeps({ ocrText: "OSMO" });
      await harvestEntity(
        {
          entityQuery: "AgiBot",
          need: "factory line",
          limit: 1,
          registry,
          poolPath,
          catalogPath,
          rootDir: dir,
          outputDir: join(dir, "output"),
        },
        deps,
      );
      const entry = loadPool(poolPath).entries[0];
      expect(entry).toMatchObject({
        on_screen_language: "en",
        text_risk: "low",
        text_policy_action: "allow",
      });
      expect(entry.text_audit.status).toBe("ok");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("marks heavy burned-in text as review while the default policy only flags", async () => {
    const { dir, poolPath, catalogPath } = fixture();
    try {
      const { deps } = fakeDeps({ ocrText: "x".repeat(500) });
      const report = await harvestEntity(
        {
          entityQuery: "AgiBot",
          need: "factory line",
          limit: 1,
          registry,
          poolPath,
          catalogPath,
          rootDir: dir,
          outputDir: join(dir, "output"),
        },
        deps,
      );
      expect(report.accepted).toHaveLength(1);
      const entry = loadPool(poolPath).entries[0];
      expect(entry).toMatchObject({ text_risk: "high", text_policy_action: "review" });
      expect(entry.needs_review).toBe(true);
      expect(entry.text_risk_reasons).toContain("burned_in_captions");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("rejects a high-risk clip only when text policy is enforced", async () => {
    const { dir, poolPath, catalogPath } = fixture();
    try {
      const { deps } = fakeDeps({ ocrText: "x".repeat(500) });
      const report = await harvestEntity(
        {
          entityQuery: "AgiBot",
          need: "factory line",
          limit: 1,
          registry,
          poolPath,
          catalogPath,
          rootDir: dir,
          outputDir: join(dir, "output"),
          textPolicy: mergeTextPolicy({
            mode: "enforce",
            actions: { none: "allow", low: "allow", medium: "review", high: "reject" },
          }),
        },
        deps,
      );
      expect(report.status).toBe("no_usable_clip");
      expect(report.rejected[0].kind).toBe("text_risk");
      expect(loadPool(poolPath).entries).toHaveLength(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("keeps the clip with unknown text fields when OCR is unavailable", async () => {
    const { dir, poolPath, catalogPath } = fixture();
    try {
      const { deps } = fakeDeps();
      deps.ocrFrame = async () => ({ ok: false, backend: "none", error: "no local OCR backend" });
      const report = await harvestEntity(
        {
          entityQuery: "AgiBot",
          need: "factory line",
          limit: 1,
          registry,
          poolPath,
          catalogPath,
          rootDir: dir,
          outputDir: join(dir, "output"),
        },
        deps,
      );
      expect(report.accepted).toHaveLength(1);
      const entry = loadPool(poolPath).entries[0];
      expect(entry).toMatchObject({
        on_screen_language: "unknown",
        text_risk: "unknown",
        text_policy_action: "unknown",
      });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
