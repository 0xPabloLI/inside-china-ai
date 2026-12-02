/**
 * #1682 — WeChat2RSS feed incremental archive.
 *
 * The archive is the only thing standing between a skipped trend run and
 * permanently losing articles that rolled out of the feed's 20-item window, so
 * these tests pin the four acceptance behaviours from the issue (new items,
 * duplicates, time regression, corrupt archive) plus the fail-open report
 * contract that makes a degraded run decidable from trending-topics.json.
 */

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  applyFeedArchive,
  feedArchivePath,
  isArchivableFeedSource,
  mergeFeedArchiveItems,
  readFeedArchive,
  summarizeFeedArchive,
  FEED_ARCHIVE_VERSION,
} from "../lib/feed-archive.mjs";
import { WECHAT_RSS_SOURCES } from "../lib/source-registry.mjs";

const NOW = Date.parse("2026-12-02T12:00:00+08:00");
const DAY_MS = 24 * 60 * 60 * 1000;
const SOURCE = {
  name: "wechat2rss_test",
  label: "测试号",
  tracking: { provider: "wechat2rss", freshnessWindowDays: 14 },
};

function article(url, title, publishedAt, extra = {}) {
  return { url, title, publishedAt, source: SOURCE.name, ...extra };
}

let dir;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "feed-archive-"));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("isArchivableFeedSource", () => {
  it("recognises every public WeChat2RSS registry source", () => {
    const publicFeeds = WECHAT_RSS_SOURCES.filter((source) =>
      source.name.startsWith("wechat2rss_"),
    );
    expect(publicFeeds).toHaveLength(12);
    for (const source of publicFeeds) {
      expect(isArchivableFeedSource(source)).toBe(true);
    }
  });

  it("leaves the self-hosted feed outside the public wechat2rss_* scope", () => {
    const selfHosted = WECHAT_RSS_SOURCES.find(
      (source) => source.name === "wechat_dongchabeating_rss",
    );
    expect(selfHosted).toBeTruthy();
    expect(isArchivableFeedSource(selfHosted)).toBe(false);
  });

  it("rejects sources that do not declare the wechat2rss provider", () => {
    expect(isArchivableFeedSource({ name: "qbitai", tracking: { access: "cdp" } })).toBe(false);
    expect(isArchivableFeedSource({ name: "unknown" })).toBe(false);
    expect(isArchivableFeedSource(null)).toBe(false);
  });
});

describe("mergeFeedArchiveItems", () => {
  it("appends unseen items and keeps their published order newest first", () => {
    const merged = mergeFeedArchiveItems(
      [],
      [
        article("https://mp.weixin.qq.com/s?a=1", "旧文章", "2026-11-28T10:00:00+08:00"),
        article("https://mp.weixin.qq.com/s?a=2", "新文章", "2026-12-01T10:00:00+08:00"),
      ],
      { now: NOW },
    );

    expect(merged.added).toBe(2);
    expect(merged.items.map((item) => item.title)).toEqual(["新文章", "旧文章"]);
  });

  it("does not duplicate an item already archived", () => {
    const existing = [
      {
        url: "https://mp.weixin.qq.com/s?a=1",
        title: "同一篇",
        publishedAt: "2026-11-30T10:00:00+08:00",
      },
    ];
    const merged = mergeFeedArchiveItems(
      existing,
      [article("https://mp.weixin.qq.com/s?a=1", "同一篇", "2026-11-30T10:00:00+08:00")],
      { now: NOW },
    );

    expect(merged.added).toBe(0);
    expect(merged.items).toHaveLength(1);
  });

  it("treats a URL fragment as the same article", () => {
    const existing = [
      {
        url: "https://mp.weixin.qq.com/s?a=1",
        title: "同一篇",
        publishedAt: "2026-11-30T10:00:00+08:00",
      },
    ];
    const merged = mergeFeedArchiveItems(
      existing,
      [article("https://mp.weixin.qq.com/s?a=1#rd", "同一篇", "2026-11-30T10:00:00+08:00")],
      { now: NOW },
    );

    expect(merged.added).toBe(0);
    expect(merged.items).toHaveLength(1);
  });

  it("keeps the archived entry when the feed reports an older date for the same URL", () => {
    const existing = [
      {
        url: "https://mp.weixin.qq.com/s?a=1",
        title: "原标题",
        publishedAt: "2026-12-01T10:00:00+08:00",
      },
    ];
    const merged = mergeFeedArchiveItems(
      existing,
      [article("https://mp.weixin.qq.com/s?a=1", "改过的标题", "2026-11-20T10:00:00+08:00")],
      { now: NOW },
    );

    expect(merged.items[0].title).toBe("原标题");
    expect(merged.items[0].publishedAt).toBe("2026-12-01T10:00:00+08:00");
  });

  it("accepts an unseen item whose date is older than the archive's newest (no watermark)", () => {
    const existing = [
      {
        url: "https://mp.weixin.qq.com/s?a=1",
        title: "最新",
        publishedAt: "2026-12-01T10:00:00+08:00",
      },
    ];
    const merged = mergeFeedArchiveItems(
      existing,
      [article("https://mp.weixin.qq.com/s?a=2", "补录", "2026-11-25T10:00:00+08:00")],
      { now: NOW },
    );

    expect(merged.added).toBe(1);
    expect(merged.items.map((item) => item.title)).toEqual(["最新", "补录"]);
  });

  it("prunes entries outside the freshness window and never archives them", () => {
    const stale = new Date(NOW - 20 * DAY_MS).toISOString();
    const fresh = new Date(NOW - 2 * DAY_MS).toISOString();
    const merged = mergeFeedArchiveItems(
      [{ url: "https://mp.weixin.qq.com/s?old=1", title: "过期", publishedAt: stale }],
      [
        article("https://mp.weixin.qq.com/s?old=2", "也过期", stale),
        article("https://mp.weixin.qq.com/s?new=1", "还在窗口内", fresh),
      ],
      { now: NOW, windowDays: 14 },
    );

    expect(merged.items.map((item) => item.title)).toEqual(["还在窗口内"]);
    expect(merged.added).toBe(1);
  });

  it("skips entries without a parseable publication date", () => {
    const merged = mergeFeedArchiveItems(
      [],
      [
        article("https://mp.weixin.qq.com/s?a=1", "无日期", ""),
        article("https://mp.weixin.qq.com/s?a=2", "坏日期", "not-a-date"),
      ],
      { now: NOW },
    );

    expect(merged.items).toEqual([]);
    expect(merged.added).toBe(0);
  });
});

describe("readFeedArchive", () => {
  it("reports a missing archive instead of creating one", () => {
    const path = feedArchivePath(dir, "wechat2rss_missing");
    expect(readFeedArchive(path)).toEqual({ status: "missing", items: [] });
    expect(existsSync(path)).toBe(false);
  });

  it("reports malformed JSON as corrupt", () => {
    const path = feedArchivePath(dir, "wechat2rss_broken");
    writeFileSync(path, "{ this is not json", "utf8");
    expect(readFeedArchive(path).status).toBe("corrupt");
  });

  it("reports a wrong envelope as corrupt", () => {
    const path = feedArchivePath(dir, "wechat2rss_shape");
    writeFileSync(path, JSON.stringify({ version: FEED_ARCHIVE_VERSION, items: "nope" }), "utf8");
    expect(readFeedArchive(path).status).toBe("corrupt");
  });
});

describe("applyFeedArchive", () => {
  it("creates the archive on the first run and reports missing", () => {
    const result = applyFeedArchive({
      source: SOURCE,
      articles: [article("https://mp.weixin.qq.com/s?a=1", "第一篇", "2026-12-01T10:00:00+08:00")],
      archiveDir: dir,
      now: NOW,
    });

    expect(result.report.status).toBe("missing");
    expect(result.report.archived).toBe(0);
    expect(result.report.added).toBe(1);
    expect(result.report.visible).toBe(1);
    expect(readFeedArchive(feedArchivePath(dir, SOURCE.name)).items).toHaveLength(1);
  });

  it("replays an item that dropped out of the second feed window", () => {
    const first = [
      article("https://mp.weixin.qq.com/s?a=1", "仍在窗口", "2026-12-01T10:00:00+08:00"),
      article("https://mp.weixin.qq.com/s?a=2", "掉出窗口", "2026-11-30T10:00:00+08:00"),
    ];
    applyFeedArchive({ source: SOURCE, articles: first, archiveDir: dir, now: NOW });

    // Second run: the feed slid one item down — the older article is gone.
    const second = applyFeedArchive({
      source: SOURCE,
      articles: [
        article("https://mp.weixin.qq.com/s?a=3", "新来的", "2026-12-02T10:00:00+08:00"),
        article("https://mp.weixin.qq.com/s?a=1", "仍在窗口", "2026-12-01T10:00:00+08:00"),
      ],
      archiveDir: dir,
      now: NOW,
    });

    expect(second.report.status).toBe("ok");
    expect(second.report.added).toBe(1);
    expect(second.articles.map((item) => item.title)).toEqual(["新来的", "仍在窗口", "掉出窗口"]);
  });

  it("fails open to the live feed when the archive is corrupt and rebuilds it", () => {
    const path = feedArchivePath(dir, SOURCE.name);
    writeFileSync(path, "{{{", "utf8");

    const result = applyFeedArchive({
      source: SOURCE,
      articles: [
        article("https://mp.weixin.qq.com/s?a=1", "只取最新", "2026-12-01T10:00:00+08:00"),
      ],
      archiveDir: dir,
      now: NOW,
    });

    expect(result.report.status).toBe("corrupt");
    expect(result.articles).toHaveLength(1);
    expect(result.articles[0].title).toBe("只取最新");
    expect(readFeedArchive(path)).toEqual({
      status: "ok",
      items: [
        {
          url: "https://mp.weixin.qq.com/s?a=1",
          title: "只取最新",
          publishedAt: "2026-12-01T10:00:00+08:00",
        },
      ],
    });
  });

  it("does not rewrite the archive when the feed fetch failed", () => {
    const path = feedArchivePath(dir, SOURCE.name);
    const seeded = applyFeedArchive({
      source: SOURCE,
      articles: [article("https://mp.weixin.qq.com/s?a=1", "已有", "2026-12-01T10:00:00+08:00")],
      archiveDir: dir,
      now: NOW,
    });
    const before = readFileSync(path, "utf8");

    const failed = applyFeedArchive({
      source: SOURCE,
      articles: [],
      archiveDir: dir,
      now: NOW + DAY_MS,
    });

    expect(failed.articles.map((item) => item.title)).toEqual(["已有"]);
    expect(failed.report.visible).toBe(1);
    expect(readFileSync(path, "utf8")).toBe(before);
    expect(seeded.report.status).toBe("missing");
  });

  it("keeps live-feed enrichment (imageUrl) and replays only the archived fields", () => {
    applyFeedArchive({
      source: SOURCE,
      articles: [article("https://mp.weixin.qq.com/s?old=1", "旧文", "2026-11-30T10:00:00+08:00")],
      archiveDir: dir,
      now: NOW,
    });

    const result = applyFeedArchive({
      source: SOURCE,
      articles: [
        article("https://mp.weixin.qq.com/s?new=1", "新文", "2026-12-02T10:00:00+08:00", {
          imageUrl: "https://example.com/cover.jpg",
        }),
      ],
      archiveDir: dir,
      now: NOW,
    });

    const live = result.articles.find((item) => item.title === "新文");
    const replayed = result.articles.find((item) => item.title === "旧文");
    expect(live.imageUrl).toBe("https://example.com/cover.jpg");
    expect(replayed).toEqual({
      url: "https://mp.weixin.qq.com/s?old=1",
      title: "旧文",
      publishedAt: "2026-11-30T10:00:00+08:00",
      source: SOURCE.name,
    });
  });

  it("fails open when the archive cannot be written", () => {
    // A regular file where the archive directory should go makes mkdir throw
    // ENOTDIR; the source must still deliver its live items.
    writeFileSync(join(dir, "blocker"), "not a directory", "utf8");

    const result = applyFeedArchive({
      source: SOURCE,
      articles: [
        article("https://mp.weixin.qq.com/s?a=1", "写不进去", "2026-12-01T10:00:00+08:00"),
      ],
      archiveDir: join(dir, "blocker", "nested"),
      now: NOW,
    });

    expect(result.articles.map((item) => item.title)).toEqual(["写不进去"]);
    expect(result.report.writeError).toBeTruthy();
    expect(summarizeFeedArchive([result.report]).warnings).toContain(
      `archive:write-error ${SOURCE.name}`,
    );
  });

  it("replays the bounded snippet so the China-AI filter still sees body signals", () => {
    applyFeedArchive({
      source: SOURCE,
      articles: [
        article("https://mp.weixin.qq.com/s?a=1", "这次更新很有意思", "2026-12-01T10:00:00+08:00", {
          snippet: "阿里云发布新一代 Qwen 大模型，面向开发者开放。",
        }),
      ],
      archiveDir: dir,
      now: NOW,
    });

    const result = applyFeedArchive({ source: SOURCE, articles: [], archiveDir: dir, now: NOW });
    expect(result.articles[0].snippet).toContain("Qwen");
  });
});

describe("summarizeFeedArchive", () => {
  it("returns null when no archivable source ran", () => {
    expect(summarizeFeedArchive([])).toBeNull();
    expect(summarizeFeedArchive(undefined)).toBeNull();
  });

  it("lists archive:missing and archive:corrupt as literal report warnings", () => {
    const summary = summarizeFeedArchive([
      { source: "wechat2rss_ok", status: "ok", archived: 20, added: 2, visible: 22 },
      { source: "wechat2rss_new", status: "missing", archived: 0, added: 20, visible: 20 },
      { source: "wechat2rss_bad", status: "corrupt", archived: 0, added: 5, visible: 5 },
    ]);

    expect(summary.sources).toHaveLength(3);
    expect(summary.warnings).toEqual([
      "archive:missing wechat2rss_new",
      "archive:corrupt wechat2rss_bad",
    ]);
  });
});
