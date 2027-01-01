/**
 * Tests for trend source-degradation → Linear issue sync.
 *
 * The 2026-12-18 trend run surfaced two degradation classes only in the
 * report text: WeChat2RSS attribution loss (#1833 shape — articles pass the
 * China filter but the final sourceStats has 0 refs) and quarantined sources.
 * This module detects both and files/updates Linear issues automatically. The
 * sync is fail-open and stateful: one issue per finding, no comment on every
 * run, and legacy GitHub-era state entries migrate to their Linear issues.
 */
import { describe, it, expect, afterEach } from "vitest";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  ATTRIBUTION_LOSS_MIN_ARTICLES,
  detectTrendSourceIssues,
  isTrendSourceFindingResolved,
  syncTrendSourceIssues,
} from "../lib/source-issue-sync.mjs";

const SCRAPED_AT = "2026-12-18T22:40:38.204Z";
const CREATED_ISSUE = {
  id: "issue-uuid-1999",
  identifier: "ICA-1999",
  url: "https://linear.app/aaveapy/issue/ICA-1999/trend",
};

const tempDirs = [];
function tempStatePath() {
  const dir = mkdtempSync(join(tmpdir(), "trend-issue-sync-"));
  tempDirs.push(dir);
  return join(dir, "trend-issue-sync.json");
}
afterEach(() => {
  while (tempDirs.length) rmSync(tempDirs.pop(), { recursive: true, force: true });
});

/** Minimal in-memory Linear issue client fake. */
function fakeLinear(handlers = {}) {
  const calls = [];
  const client = {
    async findOpenIssue(token) {
      calls.push({ op: "findOpenIssue", token });
      if (handlers.findOpenIssue) return handlers.findOpenIssue(token, calls);
      return handlers.openIssue ?? null;
    },
    async createIssue({ title, description }) {
      calls.push({ op: "createIssue", title, description });
      if (handlers.createIssue) return handlers.createIssue(title, description, calls);
      return handlers.createResult ?? CREATED_ISSUE;
    },
    async postComment(issueId, body) {
      calls.push({ op: "postComment", issueId, body });
      if (handlers.postComment) return handlers.postComment(issueId, body, calls);
      return {};
    },
    async isIssueOpen(issueId) {
      calls.push({ op: "isIssueOpen", issueId });
      if (handlers.isIssueOpen) return handlers.isIssueOpen(issueId, calls);
      return handlers.issueOpen ?? true;
    },
  };
  return { client, calls };
}

describe("detectTrendSourceIssues", () => {
  it("builds one umbrella attribution-loss finding for every source that passed China filter but has 0 final refs", async () => {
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
    expect(attribution[0].body).toContain("Linear issue + comments");
    expect(attribution[0].body).toContain("collected 20");
  });

  it("ignores healthy sources and sources below the minimum China-pass count", async () => {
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

  it("emits one finding per quarantined source and skips pool engines", async () => {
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

  it("creates one Linear issue on first sighting and stays silent on later runs while the finding persists", async () => {
    const statePath = tempStatePath();
    const finding = attributionFinding();
    const linear = fakeLinear();
    const quiet = { log: () => {}, warn: () => {} };

    const first = await syncTrendSourceIssues({
      findings: [finding],
      statePath,
      client: linear.client,
      now: Date.parse("2026-12-18T23:00:00Z"),
      ...quiet,
    });

    expect(first.created).toEqual([
      { key: "attribution-loss", issue: "ICA-1999", url: CREATED_ISSUE.url },
    ]);
    expect(first.failed).toEqual([]);
    expect(linear.calls[0]).toEqual({ op: "findOpenIssue", token: "源归因丢失" });
    const createCall = linear.calls.find((c) => c.op === "createIssue");
    expect(createCall.title).toBe(finding.title);
    expect(createCall.description).toBe(finding.body);

    const state = JSON.parse(readFileSync(statePath, "utf8"));
    expect(state.active[finding.key]).toMatchObject({
      issue: "ICA-1999",
      issueId: "issue-uuid-1999",
      issueUrl: CREATED_ISSUE.url,
      kind: "attribution-loss",
      sources: ["wechat2rss_qbitai"],
    });

    const again = fakeLinear();
    const second = await syncTrendSourceIssues({
      findings: [finding],
      statePath,
      client: again.client,
      now: Date.parse("2026-12-19T23:00:00Z"),
      ...quiet,
    });
    expect(second).toEqual({ created: [], commented: [], recovered: [], failed: [] });
    expect(again.calls).toHaveLength(0);
    const stateAfter = JSON.parse(readFileSync(statePath, "utf8"));
    expect(stateAfter.active[finding.key].lastSeenAt).toBe("2026-12-19T23:00:00.000Z");
  });

  it("comments on an existing open [trend] <source> Linear issue instead of opening a duplicate", async () => {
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
    const linear = fakeLinear({
      openIssue: {
        id: "issue-uuid-1836",
        identifier: "ICA-1836",
        url: "https://linear.app/aaveapy/issue/ICA-1836/trend",
      },
    });
    const summary = await syncTrendSourceIssues({
      findings: [quarantineFinding],
      statePath,
      client: linear.client,
      now: Date.parse("2026-12-18T23:00:00Z"),
      log: () => {},
      warn: () => {},
    });
    expect(summary.commented).toEqual([{ key: "quarantined:weibo_hot", issue: "ICA-1836" }]);
    expect(summary.created).toEqual([]);
    expect(linear.calls.some((c) => c.op === "createIssue")).toBe(false);
    const commentCall = linear.calls.find((c) => c.op === "postComment");
    expect(commentCall.issueId).toBe("issue-uuid-1836");
    expect(commentCall.body).toContain("trend-issue-sync");
    expect(commentCall.body).toContain("weibo_hot");
    const state = JSON.parse(readFileSync(statePath, "utf8"));
    expect(state.active["quarantined:weibo_hot"]).toMatchObject({
      issue: "ICA-1836",
      issueId: "issue-uuid-1836",
    });
  });

  it("is fail-open when Linear fails: the trend run is never aborted and state stays retryable", async () => {
    const statePath = tempStatePath();
    const finding = attributionFinding();
    const warnings = [];
    const failingClient = {
      async findOpenIssue() {
        throw new Error("Linear MCP HTTP 503");
      },
    };
    const summary = await syncTrendSourceIssues({
      findings: [finding],
      statePath,
      client: failingClient,
      log: () => {},
      warn: (msg) => warnings.push(msg),
    });
    expect(summary.failed).toHaveLength(1);
    const state = JSON.parse(readFileSync(statePath, "utf8"));
    expect(state.active).toEqual({});
    expect(warnings.some((w) => w.includes("Linear MCP HTTP 503"))).toBe(true);
  });

  it("stays silent when a tracked issue is closed, and posts one recovery comment once a finding resolves", async () => {
    const statePath = tempStatePath();
    const finding = attributionFinding();
    const quiet = { log: () => {}, warn: () => {} };
    await syncTrendSourceIssues({
      findings: [finding],
      statePath,
      client: fakeLinear().client,
      now: Date.parse("2026-12-18T23:00:00Z"),
      ...quiet,
    });

    // Finding still present next run: no new issue even if a human closed the
    // tracked one (closure is an explicit dismissal, not a re-file trigger).
    const stillHere = fakeLinear({ issueOpen: false });
    const stillBroken = await syncTrendSourceIssues({
      findings: [finding],
      statePath,
      client: stillHere.client,
      now: Date.parse("2026-12-19T23:00:00Z"),
      ...quiet,
    });
    expect(stillBroken).toEqual({ created: [], commented: [], recovered: [], failed: [] });
    expect(stillHere.calls).toHaveLength(0);

    // Finding disappears without clear recovery evidence (e.g. source skipped):
    // keep tracking, no comment.
    const noEvidence = fakeLinear();
    const unresolved = await syncTrendSourceIssues({
      findings: [],
      statePath,
      client: noEvidence.client,
      now: Date.parse("2026-12-20T23:00:00Z"),
      isResolved: () => false,
      ...quiet,
    });
    expect(unresolved).toEqual({ created: [], commented: [], recovered: [], failed: [] });
    expect(noEvidence.calls).toHaveLength(0);

    // Clear recovery: source contributes refs again → recovery comment on the
    // Linear issue (UUID target, not the human identifier).
    const resolvedRun = fakeLinear({ issueOpen: true });
    const resolved = await syncTrendSourceIssues({
      findings: [],
      statePath,
      client: resolvedRun.client,
      now: Date.parse("2026-12-21T23:00:00Z"),
      isResolved: (entry) =>
        entry.kind === "attribution-loss" && entry.sources.includes("wechat2rss_qbitai"),
      ...quiet,
    });
    expect(resolved.recovered).toEqual([{ key: "attribution-loss", issue: "ICA-1999" }]);
    expect(resolvedRun.calls[0]).toEqual({ op: "isIssueOpen", issueId: "issue-uuid-1999" });
    const commentCall = resolvedRun.calls.find((c) => c.op === "postComment");
    expect(commentCall.issueId).toBe("issue-uuid-1999");
    expect(commentCall.body).toContain("不再触发");
    const state = JSON.parse(readFileSync(statePath, "utf8"));
    expect(state.active).toEqual({});
  });

  it("skips the recovery comment when the Linear issue is already closed and clears state", async () => {
    const statePath = tempStatePath();
    const finding = attributionFinding();
    const quiet = { log: () => {}, warn: () => {} };
    await syncTrendSourceIssues({
      findings: [finding],
      statePath,
      client: fakeLinear().client,
      now: Date.parse("2026-12-18T23:00:00Z"),
      ...quiet,
    });
    const closedRun = fakeLinear({ issueOpen: false });
    const summary = await syncTrendSourceIssues({
      findings: [],
      statePath,
      client: closedRun.client,
      now: Date.parse("2026-12-21T23:00:00Z"),
      isResolved: () => true,
      ...quiet,
    });
    expect(summary).toEqual({ created: [], commented: [], recovered: [], failed: [] });
    expect(closedRun.calls.map((c) => c.op)).toEqual(["isIssueOpen"]);
    const state = JSON.parse(readFileSync(statePath, "utf8"));
    expect(state.active).toEqual({});
  });

  it("migrates a legacy GitHub-era state entry to its Linear issue during recovery", async () => {
    const statePath = tempStatePath();
    writeFileSync(
      statePath,
      JSON.stringify({
        version: 1,
        active: {
          "quarantined:reddit_search": {
            issue: 13,
            issueUrl: "https://github.com/0xPabloLI/inside-china-ai/issues/13",
            kind: "quarantined",
            source: "reddit_search",
          },
        },
      }),
    );
    const linear = fakeLinear({
      openIssue: {
        id: "issue-uuid-45",
        identifier: "ICA-45",
        url: "https://linear.app/aaveapy/issue/ICA-45/trend",
      },
    });
    const summary = await syncTrendSourceIssues({
      findings: [],
      statePath,
      client: linear.client,
      now: Date.parse("2026-12-31T23:00:00Z"),
      isResolved: () => true,
      log: () => {},
      warn: () => {},
    });
    expect(summary.recovered).toEqual([{ key: "quarantined:reddit_search", issue: "ICA-45" }]);
    expect(linear.calls.map((c) => c.op)).toEqual(["findOpenIssue", "isIssueOpen", "postComment"]);
    expect(linear.calls[0].token).toBe("reddit_search");
    expect(linear.calls[2].issueId).toBe("issue-uuid-45");
    expect(linear.calls[2].body).toContain("reddit_search");
    const state = JSON.parse(readFileSync(statePath, "utf8"));
    expect(state.active).toEqual({});
  });

  it("keeps a legacy GitHub-era entry for manual review when recovery finds no matching Linear issue", async () => {
    const statePath = tempStatePath();
    writeFileSync(
      statePath,
      JSON.stringify({
        version: 1,
        active: {
          "quarantined:reddit_search": {
            issue: 13,
            issueUrl: "https://github.com/0xPabloLI/inside-china-ai/issues/13",
            kind: "quarantined",
            source: "reddit_search",
          },
        },
      }),
    );
    const linear = fakeLinear();
    const warnings = [];
    const summary = await syncTrendSourceIssues({
      findings: [],
      statePath,
      client: linear.client,
      now: Date.parse("2026-12-31T23:00:00Z"),
      isResolved: () => true,
      log: () => {},
      warn: (w) => warnings.push(w),
    });
    expect(summary).toEqual({ created: [], commented: [], recovered: [], failed: [] });
    expect(linear.calls).toEqual([{ op: "findOpenIssue", token: "reddit_search" }]);
    expect(warnings.some((w) => w.includes("manual review"))).toBe(true);
    const state = JSON.parse(readFileSync(statePath, "utf8"));
    expect(state.active["quarantined:reddit_search"]).toMatchObject({
      issue: 13,
      legacyLookupMissedAt: "2026-12-31T23:00:00.000Z",
    });
  });

  it("keeps a legacy active entry retryable when lookup throws, then stops searching after a miss", async () => {
    const statePath = tempStatePath();
    const finding = attributionFinding();
    writeFileSync(
      statePath,
      JSON.stringify({
        version: 1,
        active: {
          [finding.key]: {
            issue: 23,
            kind: "attribution-loss",
            sources: ["wechat2rss_qbitai"],
          },
        },
      }),
    );
    const failing = fakeLinear({
      findOpenIssue: () => {
        throw new Error("Linear MCP HTTP 503");
      },
    });
    const first = await syncTrendSourceIssues({
      findings: [finding],
      statePath,
      client: failing.client,
      now: Date.parse("2026-12-31T23:00:00Z"),
      log: () => {},
      warn: () => {},
    });
    expect(first.failed).toEqual([{ key: finding.key, error: "Linear MCP HTTP 503" }]);
    expect(JSON.parse(readFileSync(statePath, "utf8")).active[finding.key].issueId).toBeUndefined();

    const missing = fakeLinear();
    const second = await syncTrendSourceIssues({
      findings: [finding],
      statePath,
      client: missing.client,
      now: Date.parse("2027-01-01T00:00:00Z"),
      log: () => {},
      warn: () => {},
    });
    expect(second.failed).toEqual([]);
    expect(missing.calls).toEqual([{ op: "findOpenIssue", token: "源归因丢失" }]);
    expect(JSON.parse(readFileSync(statePath, "utf8")).active[finding.key]).toMatchObject({
      issue: 23,
      legacyLookupMissedAt: "2027-01-01T00:00:00.000Z",
    });

    const quiet = fakeLinear();
    await syncTrendSourceIssues({
      findings: [finding],
      statePath,
      client: quiet.client,
      now: Date.parse("2027-01-02T00:00:00Z"),
      log: () => {},
      warn: () => {},
    });
    expect(quiet.calls).toEqual([]);
  });

  it("keeps state and reports failure when recovery isIssueOpen throws; accepts missing statePath", async () => {
    const statePath = tempStatePath();
    writeFileSync(
      statePath,
      JSON.stringify({
        version: 1,
        active: {
          "quarantined:reddit_search": {
            issue: "ICA-45",
            issueId: "issue-uuid-45",
            kind: "quarantined",
            source: "reddit_search",
          },
        },
      }),
    );
    const linear = fakeLinear({
      isIssueOpen: () => {
        throw new Error("Linear MCP HTTP 503");
      },
    });
    const summary = await syncTrendSourceIssues({
      findings: [],
      statePath,
      client: linear.client,
      isResolved: () => true,
      log: () => {},
      warn: () => {},
    });
    expect(summary.failed).toEqual([
      { key: "quarantined:reddit_search", error: "Linear MCP HTTP 503" },
    ]);
    expect(
      JSON.parse(readFileSync(statePath, "utf8")).active["quarantined:reddit_search"],
    ).toBeDefined();

    await expect(
      syncTrendSourceIssues({
        findings: [],
        client: fakeLinear().client,
        log: () => {},
        warn: () => {},
      }),
    ).resolves.toEqual({ created: [], commented: [], recovered: [], failed: [] });
  });

  it("rejects an existing Linear issue without a readable identifier", async () => {
    const statePath = tempStatePath();
    const linear = fakeLinear({ openIssue: { id: "issue-uuid-x", identifier: null } });
    const summary = await syncTrendSourceIssues({
      findings: [attributionFinding()],
      statePath,
      client: linear.client,
      log: () => {},
      warn: () => {},
    });
    expect(summary.failed[0].error).toContain("no id/identifier");
    expect(linear.calls.some((c) => c.op === "postComment")).toBe(false);
  });

  it("updates a legacy state entry to the Linear issue when the finding is still active", async () => {
    const statePath = tempStatePath();
    const finding = attributionFinding();
    writeFileSync(
      statePath,
      JSON.stringify({
        version: 1,
        active: {
          [finding.key]: {
            issue: 23,
            issueUrl: "https://github.com/0xPabloLI/inside-china-ai/issues/23",
            kind: "attribution-loss",
            sources: ["wechat2rss_qbitai"],
            firstSeenAt: "2026-12-25T22:44:55.053Z",
            lastSeenAt: "2026-12-26T23:30:44.452Z",
          },
        },
      }),
    );
    const linear = fakeLinear({
      openIssue: {
        id: "issue-uuid-41",
        identifier: "ICA-41",
        url: "https://linear.app/aaveapy/issue/ICA-41/trend",
      },
    });
    const summary = await syncTrendSourceIssues({
      findings: [finding],
      statePath,
      client: linear.client,
      now: Date.parse("2026-12-31T23:00:00Z"),
      log: () => {},
      warn: () => {},
    });
    expect(summary).toEqual({ created: [], commented: [], recovered: [], failed: [] });
    expect(linear.calls).toEqual([{ op: "findOpenIssue", token: "源归因丢失" }]);
    const state = JSON.parse(readFileSync(statePath, "utf8"));
    expect(state.active[finding.key]).toMatchObject({
      issue: "ICA-41",
      issueId: "issue-uuid-41",
      issueUrl: "https://linear.app/aaveapy/issue/ICA-41/trend",
      firstSeenAt: "2026-12-25T22:44:55.053Z",
      lastSeenAt: "2026-12-31T23:00:00.000Z",
    });
  });
});

describe("isTrendSourceFindingResolved", () => {
  it("treats a cleared quarantine as recovery for a source outside this run's universe", async () => {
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

  it("requires collected articles for an attempted source whose quarantine was cleared", async () => {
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

  it("resolves attribution loss only when every affected source contributes refs again", async () => {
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
