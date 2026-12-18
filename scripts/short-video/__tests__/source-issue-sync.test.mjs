/**
 * Tests for trend source-degradation → GitHub issue sync.
 *
 * The 2026-12-18 trend run surfaced two degradation classes only in the
 * report text: WeChat2RSS attribution loss (#1833 shape — articles pass the
 * China filter but the final sourceStats has 0 refs) and quarantined sources.
 * This module detects both and files/updates issues automatically. The sync
 * is fail-open and stateful: one issue per finding, no comment on every run.
 */
import { describe, it, expect, afterEach } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  ATTRIBUTION_LOSS_MIN_ARTICLES,
  detectTrendSourceIssues,
  isTrendSourceFindingResolved,
  syncTrendSourceIssues,
} from "../lib/source-issue-sync.mjs";

const SCRAPED_AT = "2026-12-18T22:40:38.204Z";

const tempDirs = [];
function tempStatePath() {
  const dir = mkdtempSync(join(tmpdir(), "trend-issue-sync-"));
  tempDirs.push(dir);
  return join(dir, "trend-issue-sync.json");
}
afterEach(() => {
  while (tempDirs.length) rmSync(tempDirs.pop(), { recursive: true, force: true });
});

/**
 * Minimal gh CLI fake. `handlers.onCall(args)` may return a string to
 * override; otherwise search/issues, issue create, view and comment get
 * realistic defaults.
 */
function fakeGh(handlers = {}) {
  const calls = [];
  const runner = (args) => {
    calls.push(args);
    const override = handlers.onCall?.(args, args.join(" "));
    if (override !== undefined) return override;
    if (args[0] === "api" && args.includes("search/issues")) {
      return JSON.stringify({ items: handlers.openItems ?? [] });
    }
    if (args[0] === "issue" && args[1] === "create") {
      return "https://github.com/0xPabloLI/inside-china-ai/issues/1999";
    }
    if (args[0] === "issue" && args[1] === "view") {
      return handlers.issueState ?? "OPEN";
    }
    if (args[0] === "issue" && args[1] === "comment") return "ok";
    return "";
  };
  return { runner, calls };
}

describe("detectTrendSourceIssues", () => {
  it("builds one umbrella attribution-loss finding for every source that passed China filter but has 0 final refs", () => {
    const findings = detectTrendSourceIssues({
      perSource: {
        wechat2rss_qbitai: { collected: 20, chinaPass: 15 },
        wechat2rss_geekpark: { collected: 37, chinaPass: 9 },
        qbitai: { collected: 20, chinaPass: 8 },
      },
      urlKeptBySource: { wechat2rss_qbitai: 0, wechat2rss_geekpark: 1, qbitai: 8 },
      sourceStats: { wechat2rss_geekpark: 1, qbitai: 8 },
      scrapedAt: SCRAPED_AT,
    });

    const attribution = findings.filter((f) => f.kind === "attribution-loss");
    expect(attribution).toHaveLength(1);
    expect(attribution[0].key).toBe("attribution-loss");
    expect(attribution[0].sources).toEqual(["wechat2rss_qbitai"]);
    expect(attribution[0].title).toContain("源归因丢失");
    expect(attribution[0].title).toContain("1 个源");
    expect(attribution[0].body).toContain("wechat2rss_qbitai");
    expect(attribution[0].body).toContain("URL 去重");
    expect(attribution[0].body).toContain("write-once");
    expect(attribution[0].body).toContain("collected 20");
  });

  it("ignores healthy sources and sources below the minimum China-pass count", () => {
    const findings = detectTrendSourceIssues({
      perSource: {
        healthy: { collected: 20, chinaPass: 10 },
        tiny: { collected: 2, chinaPass: ATTRIBUTION_LOSS_MIN_ARTICLES - 1 },
      },
      urlKeptBySource: { healthy: 10, tiny: 2 },
      sourceStats: { healthy: 10 },
      scrapedAt: SCRAPED_AT,
    });
    expect(findings).toEqual([]);
  });

  it("emits one finding per quarantined source and skips pool engines", () => {
    const findings = detectTrendSourceIssues({
      perSource: {},
      urlKeptBySource: {},
      sourceStats: {},
      healthLog: {
        version: 1,
        sources: {
          weibo_hot: {
            quarantined: true,
            consecutiveZeroRuns: 30,
            quarantineReason: "dead-url",
            quarantinedAt: 1794690348961,
          },
          searxng_search: {
            quarantined: true,
            consecutiveZeroRuns: 3,
            quarantineReason: "zero-results",
          },
          ok_source: { consecutiveZeroRuns: 0 },
          "pool:serper": {
            quarantined: true,
            consecutiveZeroRuns: 3,
            quarantineReason: "zero-results",
          },
        },
      },
      zeroResultSources: [
        {
          source: "weibo_hot",
          attempts: [{ layer: "skip", reason: "quarantined" }],
          totalResults: 0,
        },
        {
          source: "searxng_search",
          attempts: [
            { layer: "api", reason: "zero-results" },
            { layer: "cdp", reason: "dead-url" },
          ],
          totalResults: 0,
        },
      ],
      scrapedAt: SCRAPED_AT,
    });

    expect(findings.map((f) => f.key).sort()).toEqual([
      "quarantined:searxng_search",
      "quarantined:weibo_hot",
    ]);
    const searxng = findings.find((f) => f.source === "searxng_search");
    expect(searxng.title).toContain("searxng_search");
    expect(searxng.title).toContain("连续 3 轮零结果");
    expect(searxng.body).toContain("api:zero-results → cdp:dead-url");
    const weibo = findings.find((f) => f.source === "weibo_hot");
    expect(weibo.body).not.toContain("skip:quarantined");
  });
});

describe("syncTrendSourceIssues", () => {
  const attributionFinding = () =>
    detectTrendSourceIssues({
      perSource: { wechat2rss_qbitai: { collected: 20, chinaPass: 15 } },
      urlKeptBySource: { wechat2rss_qbitai: 0 },
      sourceStats: {},
      scrapedAt: SCRAPED_AT,
    })[0];

  it("creates one issue on first sighting and stays silent on later runs while the finding persists", () => {
    const statePath = tempStatePath();
    const finding = attributionFinding();
    const gh = fakeGh();
    const quiet = { log: () => {}, warn: () => {} };

    const first = syncTrendSourceIssues({
      findings: [finding],
      statePath,
      ghRunner: gh.runner,
      repo: "o/r",
      now: Date.parse("2026-12-18T23:00:00Z"),
      ...quiet,
    });

    expect(first.created).toHaveLength(1);
    expect(first.failed).toEqual([]);
    const searchCall = gh.calls.find((a) => a[0] === "api" && a.includes("search/issues"));
    expect(searchCall).toBeTruthy();
    expect(searchCall.join(" ")).toContain("[trend] 源归因丢失");
    const createCall = gh.calls.find((a) => a[0] === "issue" && a[1] === "create");
    expect(createCall).toBeTruthy();
    expect(createCall).toContain("--label");
    expect(createCall).toContain("bug");
    expect(createCall).toContain("needs-triage");
    expect(createCall[createCall.indexOf("--title") + 1]).toBe(finding.title);

    const state = JSON.parse(readFileSync(statePath, "utf8"));
    expect(state.active[finding.key]).toMatchObject({
      issue: 1999,
      kind: "attribution-loss",
      sources: ["wechat2rss_qbitai"],
    });

    const again = fakeGh();
    const second = syncTrendSourceIssues({
      findings: [finding],
      statePath,
      ghRunner: again.runner,
      repo: "o/r",
      now: Date.parse("2026-12-19T23:00:00Z"),
      ...quiet,
    });
    expect(second).toEqual({ created: [], commented: [], recovered: [], failed: [] });
    expect(again.calls).toHaveLength(0);
    const stateAfter = JSON.parse(readFileSync(statePath, "utf8"));
    expect(stateAfter.active[finding.key].lastSeenAt).toBe("2026-12-19T23:00:00.000Z");
  });

  it("comments on an existing open [trend] <source> issue instead of opening a duplicate", () => {
    const statePath = tempStatePath();
    const quarantineFinding = detectTrendSourceIssues({
      healthLog: {
        version: 1,
        sources: {
          weibo_hot: {
            quarantined: true,
            consecutiveZeroRuns: 30,
            quarantineReason: "dead-url",
          },
        },
      },
      scrapedAt: SCRAPED_AT,
    })[0];
    const gh = fakeGh({ openItems: [{ number: 1836 }] });
    const summary = syncTrendSourceIssues({
      findings: [quarantineFinding],
      statePath,
      ghRunner: gh.runner,
      repo: "o/r",
      now: Date.parse("2026-12-18T23:00:00Z"),
      log: () => {},
      warn: () => {},
    });
    expect(summary.commented).toEqual([{ key: "quarantined:weibo_hot", issue: 1836 }]);
    expect(summary.created).toEqual([]);
    expect(gh.calls.some((a) => a[0] === "issue" && a[1] === "create")).toBe(false);
    const commentCall = gh.calls.find((a) => a[0] === "issue" && a[1] === "comment");
    expect(commentCall[2]).toBe("1836");
    const body = commentCall[commentCall.indexOf("--body") + 1];
    expect(body).toContain("trend-issue-sync");
    expect(body).toContain("weibo_hot");
    const state = JSON.parse(readFileSync(statePath, "utf8"));
    expect(state.active["quarantined:weibo_hot"].issue).toBe(1836);
  });

  it("is fail-open when gh fails: the trend run is never aborted and state stays retryable", () => {
    const statePath = tempStatePath();
    const finding = attributionFinding();
    const warnings = [];
    const gh = fakeGh({
      onCall: () => {
        throw new Error("gh: not logged in");
      },
    });
    expect(() =>
      syncTrendSourceIssues({
        findings: [finding],
        statePath,
        ghRunner: gh.runner,
        repo: "o/r",
        log: () => {},
        warn: (msg) => warnings.push(msg),
      }),
    ).not.toThrow();
    const state = JSON.parse(readFileSync(statePath, "utf8"));
    expect(state.active).toEqual({});
    expect(warnings.some((w) => w.includes("not logged in"))).toBe(true);
  });

  it("stays silent when a tracked issue is closed, and posts one recovery comment once a finding resolves", () => {
    const statePath = tempStatePath();
    const finding = attributionFinding();
    const quiet = { log: () => {}, warn: () => {} };
    syncTrendSourceIssues({
      findings: [finding],
      statePath,
      ghRunner: fakeGh().runner,
      repo: "o/r",
      now: Date.parse("2026-12-18T23:00:00Z"),
      ...quiet,
    });

    // Finding still present next run: no new issue even if a human closed the
    // tracked one (closure is an explicit dismissal, not a re-file trigger).
    const gh = fakeGh({ issueState: "CLOSED" });
    const stillBroken = syncTrendSourceIssues({
      findings: [finding],
      statePath,
      ghRunner: gh.runner,
      repo: "o/r",
      now: Date.parse("2026-12-19T23:00:00Z"),
      ...quiet,
    });
    expect(stillBroken).toEqual({ created: [], commented: [], recovered: [], failed: [] });
    expect(gh.calls).toHaveLength(0);

    // Finding disappears without clear recovery evidence (e.g. source skipped):
    // keep tracking, no comment.
    const ghNoEvidence = fakeGh();
    const unresolved = syncTrendSourceIssues({
      findings: [],
      statePath,
      ghRunner: ghNoEvidence.runner,
      repo: "o/r",
      now: Date.parse("2026-12-20T23:00:00Z"),
      isResolved: () => false,
      ...quiet,
    });
    expect(unresolved).toEqual({ created: [], commented: [], recovered: [], failed: [] });
    expect(ghNoEvidence.calls).toHaveLength(0);

    // Clear recovery: source contributes refs again → recovery comment.
    const ghRecovery = fakeGh({ issueState: "OPEN" });
    const resolved = syncTrendSourceIssues({
      findings: [],
      statePath,
      ghRunner: ghRecovery.runner,
      repo: "o/r",
      now: Date.parse("2026-12-21T23:00:00Z"),
      isResolved: (entry) =>
        entry.kind === "attribution-loss" && entry.sources.includes("wechat2rss_qbitai"),
      ...quiet,
    });
    expect(resolved.recovered).toEqual([{ key: "attribution-loss", issue: 1999 }]);
    const commentCall = ghRecovery.calls.find((a) => a[0] === "issue" && a[1] === "comment");
    expect(commentCall[2]).toBe("1999");
    expect(commentCall[commentCall.indexOf("--body") + 1]).toContain("不再触发");
    const state = JSON.parse(readFileSync(statePath, "utf8"));
    expect(state.active).toEqual({});
  });
});

describe("isTrendSourceFindingResolved", () => {
  it("treats a cleared quarantine as recovery for a source outside this run's universe", () => {
    // Quarantined source never attempted this run (paid-filtered/retired):
    // clearing the quarantine record is the only recovery evidence available.
    expect(
      isTrendSourceFindingResolved(
        { kind: "quarantined", source: "paid_source" },
        {
          healthLog: { sources: { paid_source: { consecutiveZeroRuns: 0 } } },
          collectedBySource: {},
        },
      ),
    ).toBe(true);
    expect(
      isTrendSourceFindingResolved(
        { kind: "quarantined", source: "paid_source" },
        { healthLog: { sources: {} }, collectedBySource: {} },
      ),
    ).toBe(true);
    // Still quarantined → not recovered.
    expect(
      isTrendSourceFindingResolved(
        { kind: "quarantined", source: "paid_source" },
        {
          healthLog: { sources: { paid_source: { quarantined: true } } },
          collectedBySource: {},
        },
      ),
    ).toBe(false);
  });

  it("requires collected articles for an attempted source whose quarantine was cleared", () => {
    expect(
      isTrendSourceFindingResolved(
        { kind: "quarantined", source: "weibo_hot" },
        {
          healthLog: { sources: { weibo_hot: { quarantined: false } } },
          collectedBySource: { weibo_hot: 0 },
        },
      ),
    ).toBe(false);
    expect(
      isTrendSourceFindingResolved(
        { kind: "quarantined", source: "weibo_hot" },
        {
          healthLog: { sources: { weibo_hot: { quarantined: false } } },
          collectedBySource: { weibo_hot: 5 },
        },
      ),
    ).toBe(true);
  });

  it("resolves attribution loss only when every affected source contributes refs again", () => {
    const entry = {
      kind: "attribution-loss",
      sources: ["wechat2rss_qbitai", "wechat2rss_jiqizhixin"],
    };
    expect(isTrendSourceFindingResolved(entry, { sourceStats: { wechat2rss_qbitai: 2 } })).toBe(
      false,
    );
    expect(
      isTrendSourceFindingResolved(entry, {
        sourceStats: { wechat2rss_qbitai: 2, wechat2rss_jiqizhixin: 1 },
      }),
    ).toBe(true);
  });
});
