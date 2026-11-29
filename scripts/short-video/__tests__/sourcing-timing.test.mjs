import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  SOURCING_TIMING_FILE,
  SOURCING_TIMING_SCHEMA_VERSION,
  createSourcingTiming,
  writeSourcingTiming,
} from "../lib/sourcing-timing.mjs";
import { main } from "../lib/asset-sourcer.mjs";

const dirs = [];

const makeDir = () => {
  const dir = mkdtempSync(join(tmpdir(), "sourcing-timing-"));
  dirs.push(dir);
  return dir;
};

/** A clock that returns the scripted values in order (last value repeats). */
const scriptedClock = (values) => {
  let index = 0;
  return () => {
    const value = values[Math.min(index, values.length - 1)];
    index += 1;
    return value;
  };
};

afterEach(() => {
  while (dirs.length > 0) rmSync(dirs.pop(), { recursive: true, force: true });
});

describe("createSourcingTiming", () => {
  it("returns null when disabled and writes nothing", () => {
    const timing = createSourcingTiming({ enabled: false, now: scriptedClock([0, 999]) });
    timing.start("api");
    timing.stop("api");
    timing.recordJob({ stage: "api", source: "serper", ms: 10 });
    expect(timing.finish({ contentSlug: "x" })).toBeNull();
  });

  it("sums sequential stage buckets and reports coverage", () => {
    // t0, start api, stop api, start ytdlp, stop ytdlp, finish
    const timing = createSourcingTiming({
      now: scriptedClock([0, 0, 100, 100, 400, 400]),
    });
    timing.start("api");
    timing.stop("api");
    timing.start("ytdlp");
    timing.stop("ytdlp");
    const data = timing.finish({ contentSlug: "demo", runAt: "2026-11-29T00:00:00.000Z" });

    expect(data.schemaVersion).toBe(SOURCING_TIMING_SCHEMA_VERSION);
    expect(data.contentSlug).toBe("demo");
    expect(data.totalMs).toBe(400);
    expect(data.stageSumMs).toBe(400);
    expect(data.unattributedMs).toBe(0);
    expect(data.coverage).toBe(1);
    expect(data.stages.api.ms).toBe(100);
    expect(data.stages.ytdlp.ms).toBe(300);
  });

  it("keeps an unattributed gap visible instead of stretching a stage", () => {
    // t0, start api, stop api, finish (10 ms of untracked work)
    const timing = createSourcingTiming({ now: scriptedClock([0, 0, 90, 100]) });
    timing.start("api");
    timing.stop("api");
    const data = timing.finish({ contentSlug: "demo" });

    expect(data.stageSumMs).toBe(90);
    expect(data.unattributedMs).toBe(10);
    expect(data.coverage).toBe(0.9);
  });

  it("closes a stage left open at finish", () => {
    const timing = createSourcingTiming({ now: scriptedClock([0, 0, 250]) });
    timing.start("cdp");
    const data = timing.finish({ contentSlug: "demo" });

    expect(data.stages.cdp.ms).toBe(250);
    expect(data.stageSumMs).toBe(250);
    expect(data.totalMs).toBe(250);
  });

  it("aggregates search jobs per stage and per source", () => {
    const timing = createSourcingTiming({ now: () => 0 });
    timing.recordJob({
      stage: "api",
      source: "serper",
      keyword: "robot",
      ms: 120,
      candidates: 8,
    });
    timing.recordJob({
      stage: "api",
      source: "serper",
      keyword: "humanoid",
      ms: 80,
      cacheHit: true,
      candidates: 3,
    });
    timing.recordJob({
      stage: "api",
      source: "tavily",
      keyword: "robot",
      ms: 40,
      error: "429",
    });
    const data = timing.finish({ contentSlug: "demo" });

    expect(data.stages.api.jobs).toBe(3);
    expect(data.stages.api.candidates).toBe(11);
    expect(data.stages.api.cacheHits).toBe(1);
    expect(data.stages.api.sources).toEqual([
      { source: "serper", jobs: 2, ms: 200, candidates: 11, cacheHits: 1 },
      { source: "tavily", jobs: 1, ms: 40, candidates: 0, cacheHits: 0 },
    ]);
    expect(data.jobs).toHaveLength(3);
    expect(data.jobs[2].error).toBe("429");
  });

  it("keeps downloads out of the stage sum and splits failed from skipped", () => {
    const timing = createSourcingTiming({ now: () => 0 });
    timing.recordDownload({ stage: "api", ms: 300, ok: true });
    timing.recordDownload({ stage: "api", ms: 100, ok: false });
    timing.recordDownload({ stage: "cdp", ms: 50, skipped: true });
    const data = timing.finish({ contentSlug: "demo" });

    expect(data.stageSumMs).toBe(0);
    expect(data.downloads.count).toBe(3);
    expect(data.downloads.ms).toBe(450);
    expect(data.downloads.failed).toBe(1);
    expect(data.downloads.skipped).toBe(1);
    expect(data.downloads.byStage.api).toEqual({ ms: 400, count: 2, failed: 1, skipped: 0 });
    expect(data.downloads.byStage.cdp).toEqual({ ms: 50, count: 1, failed: 0, skipped: 1 });
  });

  it("returns the same payload on repeated finish", () => {
    const timing = createSourcingTiming({ now: scriptedClock([0, 5, 5]) });
    timing.start("api");
    const first = timing.finish({ contentSlug: "demo" });
    const second = timing.finish({ contentSlug: "demo" });
    expect(second).toBe(first);
  });
});

describe("writeSourcingTiming", () => {
  it("writes a parseable sourcing-timing.json atomically", () => {
    const dir = makeDir();
    const timing = createSourcingTiming({ now: scriptedClock([0, 0, 50, 50]) });
    timing.start("api");
    timing.stop("api");
    const data = timing.finish({ contentSlug: "demo", runAt: "2026-11-29T00:00:00.000Z" });
    const result = writeSourcingTiming(dir, data, { log: () => {}, warn: () => {} });

    expect(result.ok).toBe(true);
    const saved = JSON.parse(readFileSync(join(dir, SOURCING_TIMING_FILE), "utf8"));
    expect(saved).toMatchObject({
      schemaVersion: SOURCING_TIMING_SCHEMA_VERSION,
      contentSlug: "demo",
      totalMs: 50,
      stageSumMs: 50,
    });
    expect(saved.stages.api.ms).toBe(50);
  });

  it("warns and returns an error instead of throwing when the write fails", () => {
    const dir = makeDir();
    const blocked = join(dir, "not-a-dir");
    writeFileSync(blocked, "x");
    const warnings = [];
    const result = writeSourcingTiming(
      blocked,
      { coverage: 1 },
      {
        log: () => {},
        warn: (message) => warnings.push(message),
      },
    );

    expect(result.ok).toBe(false);
    expect(result.error).toBeTruthy();
    expect(warnings).toHaveLength(1);
  });

  it("skips cleanly when there is no payload", () => {
    expect(writeSourcingTiming(makeDir(), null)).toEqual({ ok: false, skipped: true });
  });
});

describe("asset-sourcer wiring (#1627 T1)", () => {
  const makePackage = () => {
    const root = makeDir();
    const contentRoot = join(root, "content");
    const outputRoot = join(root, "output");
    const pkg = join(contentRoot, "demo");
    mkdirSync(pkg, { recursive: true });
    // No assetNeed / searchHints → no searchable claims: the run returns
    // through the graceful-degradation path without touching the network.
    writeFileSync(
      join(pkg, "scene-data.mjs"),
      'export const meta = { title: "demo" };\nexport const scenes = [{ id: 1, name: "lead" }];\n',
    );
    return { contentRoot, outputRoot };
  };

  it("writes sourcing-timing.json on the no-claims early return", async () => {
    const { contentRoot, outputRoot } = makePackage();
    const result = await main(["--content", "demo"], { contentRoot, outputRoot });

    expect(result.reused).toBe(false);
    const saved = JSON.parse(readFileSync(join(outputRoot, "demo", SOURCING_TIMING_FILE), "utf8"));
    expect(saved).toMatchObject({
      schemaVersion: SOURCING_TIMING_SCHEMA_VERSION,
      contentSlug: "demo",
      reused: false,
    });
    expect(saved.stages.setup.ms).toBeGreaterThanOrEqual(0);
    expect(saved.coverage).toBeGreaterThan(0.9);
  });

  it("writes nothing when SHORT_VIDEO_SOURCING_METRICS=0", async () => {
    const previous = process.env.SHORT_VIDEO_SOURCING_METRICS;
    process.env.SHORT_VIDEO_SOURCING_METRICS = "0";
    try {
      const { contentRoot, outputRoot } = makePackage();
      await main(["--content", "demo"], { contentRoot, outputRoot });
      expect(existsSync(join(outputRoot, "demo", SOURCING_TIMING_FILE))).toBe(false);
    } finally {
      if (previous === undefined) delete process.env.SHORT_VIDEO_SOURCING_METRICS;
      else process.env.SHORT_VIDEO_SOURCING_METRICS = previous;
    }
  });
});
