import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { harvestEntity } from "../lib/vertical-harvest.mjs";

const fixture = JSON.parse(
  readFileSync(new URL("./fixtures/vertical-platforms/tiktok-ytdlp.json", import.meta.url), "utf8"),
);

const registry = {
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
          priority: "P1",
          native: "portrait",
          native_ratio: 1,
          status: "verified",
          rights: "editorial_credit",
          sample_size: 10,
          native_count: 10,
          sample_surface: "profile",
        },
      ],
    },
  ],
};

function tempPool() {
  const dir = mkdtempSync(join(tmpdir(), "vertical-manual-"));
  const poolPath = join(dir, "pool.json");
  writeFileSync(poolPath, JSON.stringify({ version: 1, updated_at: null, entries: [] }));
  return { dir, poolPath };
}

function fakeDeps({
  probe = { ok: true, status: "ok" },
  listError = null,
  cdp = null,
  calls = [],
} = {}) {
  return {
    calls,
    d: {
      execFileSync: (command, args) => {
        calls.push({ command, args });
        if (args.includes("--flat-playlist")) {
          if (listError) {
            const error = new Error(`Command failed: ${listError}`);
            error.status = 1;
            error.stderr = `ERROR: ${listError}`;
            throw error;
          }
          return {
            status: 0,
            stdout: JSON.stringify({
              entries: [
                {
                  id: "7412345678901234567",
                  title: "G1 warehouse shift",
                  url: "https://www.tiktok.com/@unitree/video/7412345678901234567",
                },
              ],
            }),
            stderr: "",
          };
        }
        if (args.includes("--dump-single-json")) {
          return { status: 0, stdout: JSON.stringify(fixture), stderr: "" };
        }
        return { status: 1, stdout: "", stderr: "unexpected command" };
      },
      probeSession: async () => probe,
      fetchCdpListing: async () => cdp ?? { ok: false, status: "blocked", reason: "captcha" },
      resolveCookie: () => null,
      sleep: async () => {},
      now: () => new Date("2026-12-04T12:00:00Z"),
      log: () => {},
    },
  };
}

function run({ deps, poolPath, manualReady, platform = "tiktok", sources = registry }) {
  return harvestEntity(
    {
      entityQuery: "Unitree",
      platform,
      registry: sources,
      manualReady,
      dryRun: true,
      limit: 1,
      maxCandidates: 2,
      clipSeconds: 6,
      poolPath,
      rootDir: "/tmp/vertical-manual-root",
      catalogPath: "/tmp/vertical-manual-catalog.yml",
    },
    deps,
  );
}

describe("manual-assisted harvest", () => {
  it("returns a takeover plan when the human session is not confirmed", async () => {
    const { dir, poolPath } = tempPool();
    const { d, calls } = fakeDeps();
    const report = await run({ deps: d, poolPath, manualReady: false });
    expect(report.status).toBe("manual_takeover_required");
    expect(report.session).toBeNull();
    expect(report.takeover).toMatchObject({
      platform: "tiktok",
      status: "manual_takeover_required",
    });
    expect(report.takeover.resume_command).toContain("--manual-ready");
    expect(calls).toEqual([]);
    expect(dir).toContain("vertical-manual-");
  });

  it("harvests after a clean probe and enriches metadata", async () => {
    const { poolPath } = tempPool();
    const { d, calls } = fakeDeps();
    const report = await run({ deps: d, poolPath, manualReady: true });
    expect(report.status).toBe("dry_run");
    expect(report.session).toMatchObject({ ok: true, status: "ok" });
    expect(report.listing_source).toBe("ytdlp");
    expect(report.metadata).toEqual({ fetched: 1, failed: 0 });
    expect(report.candidates[0]).toMatchObject({
      video_id: "7412345678901234567",
      duration_s: 22.4,
      width: 1080,
      height: 1920,
    });
    expect(calls.some(({ args }) => args.includes("--flat-playlist"))).toBe(true);
    expect(
      calls.some(
        ({ args }) => args.includes("--dump-single-json") && !args.includes("--flat-playlist"),
      ),
    ).toBe(true);
  });

  it("does not let a blocked manual platform shadow a working automated source", async () => {
    const { poolPath } = tempPool();
    const mixed = {
      version: 1,
      entities: [
        {
          id: "unitree",
          name: "Unitree",
          aliases: ["Unitree"],
          sources: [
            {
              platform: "youtube",
              handle: "@UnitreeRobotics",
              url: "https://www.youtube.com/@UnitreeRobotics",
              priority: "P1",
              native: "portrait",
              native_ratio: 1,
              status: "verified",
              rights: "editorial_credit",
              sample_size: 10,
              native_count: 10,
              sample_surface: "shorts",
            },
            registry.entities[0].sources[0],
          ],
        },
      ],
    };
    let probes = 0;
    const { d } = fakeDeps();
    d.probeSession = async () => {
      probes += 1;
      return { ok: false, status: "blocked", reason: "captcha" };
    };
    const report = await run({
      deps: d,
      poolPath,
      manualReady: true,
      platform: null,
      sources: mixed,
    });
    expect(report.status).toBe("dry_run");
    expect(report.source.platform).toBe("youtube");
    expect(report.session).toBeNull();
    expect(probes).toBe(0);
  });

  it("stops at a captcha instead of retrying the list", async () => {
    const { poolPath } = tempPool();
    const { d, calls } = fakeDeps({
      probe: { ok: false, status: "blocked", reason: "page gate: captcha" },
    });
    const report = await run({ deps: d, poolPath, manualReady: true });
    expect(report.status).toBe("manual_takeover_required");
    expect(report.blocked).toMatchObject({ access: "blocked", reason: "page gate: captcha" });
    expect(calls).toEqual([]);
  });

  it("falls back to the first-screen DOM when yt-dlp is challenged", async () => {
    const { poolPath } = tempPool();
    const { d } = fakeDeps({
      listError: "Please wait... bot challenge",
      cdp: {
        ok: true,
        listing: {
          entries: [
            {
              video_id: "7412345678901234567",
              title: "G1 warehouse shift",
              url: "https://www.tiktok.com/@unitree/video/7412345678901234567",
              duration_s: null,
              metadata_source: "cdp_dom",
            },
          ],
        },
      },
    });
    const report = await run({ deps: d, poolPath, manualReady: true });
    expect(report.status).toBe("dry_run");
    expect(report.listing_source).toBe("cdp_dom");
    expect(report.cdp).toMatchObject({ status: "ok", entries: 1 });
    expect(report.candidates[0]).toMatchObject({
      video_id: "7412345678901234567",
      height: 1920,
      metadata_source: "ytdlp",
    });
  });

  it("returns takeover when neither yt-dlp nor CDP is clean", async () => {
    const { poolPath } = tempPool();
    const { d } = fakeDeps({
      listError: "Please wait... bot challenge",
      cdp: { ok: false, status: "blocked", reason: "anti-bot: captcha" },
    });
    const report = await run({ deps: d, poolPath, manualReady: true });
    expect(report.status).toBe("manual_takeover_required");
    expect(report.blocked).toMatchObject({ access: "blocked", reason: "anti-bot: captcha" });
    expect(report.takeover.steps.length).toBeGreaterThan(0);
  });
});
