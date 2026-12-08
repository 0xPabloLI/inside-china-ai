/**
 * TikTok 访问边界与台账：2026-12-08 分工（9229 只做创作中心，9232 通用浏览）。
 *
 * 纯函数测试，不写真实台账文件：只覆盖 URL 判定与 Markdown 渲染。
 */
import { describe, it, expect } from "vitest";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readFileSync, rmSync } from "node:fs";
import { checkTikTokProfileUrl, WEB_PORT, TIKTOK_PORT } from "../lib/tiktok-profile-guard.mjs";
import { isTikTokUrl } from "../lib/tiktok-url.mjs";
import { PURPOSES, renderMarkdown, recordAutoAccess } from "../lib/tiktok-access-log.mjs";

describe("checkTikTokProfileUrl", () => {
  it("allows the creator center and its APIs", () => {
    for (const url of [
      "https://www.tiktok.com/tiktokstudio/content",
      "https://www.tiktok.com/tiktokstudio/upload?lang=en",
      "https://www.tiktok.com/tiktok/creator/manage/item_list/v1/?aid=1988",
      "https://www.tiktok.com/tiktok/creator/draft/list/v1/",
      "https://www.tiktok.com/api/v1/web/project/get/ab/",
      "https://www.tiktok.com/login",
    ]) {
      expect(checkTikTokProfileUrl(url).allowed, url).toBe(true);
    }
  });

  it("blocks public browsing", () => {
    for (const url of [
      "https://www.tiktok.com/@chinaainews/video/7716317664691506452",
      "https://www.tiktok.com/foryou",
      "https://www.tiktok.com/search?q=china%20ai",
      "https://www.tiktok.com/tag/chinaai",
      "https://www.tiktok.com/",
      "https://example.com/",
    ]) {
      expect(checkTikTokProfileUrl(url).allowed, url).toBe(false);
    }
  });

  it("normalizes bare tiktok.com host", () => {
    expect(checkTikTokProfileUrl("https://tiktok.com/tiktokstudio/content").allowed).toBe(true);
  });

  it("rejects malformed URLs", () => {
    expect(checkTikTokProfileUrl("not a url").allowed).toBe(false);
  });

  it("keeps the two profiles on distinct ports", () => {
    expect(TIKTOK_PORT).toBe(9229);
    expect(WEB_PORT).toBe(9232);
  });
});

describe("isTikTokUrl", () => {
  it("matches tiktok.com and its subdomains", () => {
    for (const url of [
      "https://www.tiktok.com/tiktokstudio/content",
      "https://tiktok.com/@chinaainews/video/1",
      "https://m.tiktok.com/",
      "https://www.tiktok.com/tiktok/creator/manage/item_list/v1/",
    ]) {
      expect(isTikTokUrl(url), url).toBe(true);
    }
  });

  it("does not match lookalikes or junk", () => {
    for (const url of [
      "https://example.com/tiktok.com",
      "https://nottiktok.com/",
      "https://tiktok.com.evil.dev/",
      "not a url",
      "",
    ]) {
      expect(isTikTokUrl(url), url).toBe(false);
    }
  });
});

describe("recordAutoAccess", () => {
  it("appends one auto row to the given path without throwing", () => {
    const path = join(tmpdir(), `tiktok-auto-log-${process.pid}-${Date.now()}.jsonl`);
    try {
      const rec = recordAutoAccess("https://www.tiktok.com/tiktokstudio/content", { path });
      expect(rec.purpose).toBe("other");
      expect(rec.note).toContain("auto");
      expect(rec.writes).toBe(false);
      const rows = readFileSync(path, "utf8").trim().split("\n");
      expect(rows.length).toBe(1);
      expect(JSON.parse(rows[0]).pages[0]).toContain("tiktokstudio");
    } finally {
      rmSync(path, { force: true });
    }
  });

  it("swallows write failures", () => {
    const rec = recordAutoAccess("https://www.tiktok.com/", { path: "/dev/null/nope/x.jsonl" });
    expect(rec).toBeNull();
  });
});

describe("renderMarkdown", () => {
  it("renders a row per record with escapes", () => {
    const md = renderMarkdown([
      {
        ts: "2026-12-08T10:00:00+08:00",
        actor: "agent",
        purpose: "studio-data",
        account: "@chinaainews",
        port: 9229,
        writes: false,
        result: "ok",
        pages: ["https://www.tiktok.com/tiktokstudio/content", "https://www.tiktok.com/a|b"],
        note: "核对 0 播",
      },
    ]);
    expect(md).toContain("| 时间 |");
    expect(md).toContain("@chinaainews");
    expect(md).toContain("studio-data");
    expect(md).toContain("a\\|b");
    expect(md.split("\n").filter((l) => l.startsWith("| 2026-")).length).toBe(1);
  });

  it("escapes HTML metacharacters in every cell", () => {
    const md = renderMarkdown([
      {
        ts: "2026-12-08T10:00:00+08:00",
        actor: "agent",
        purpose: "other",
        account: "@x",
        pages: ["https://www.tiktok.com/?q=<script>"],
        note: '<img src=x onerror="alert(1)">',
      },
    ]);
    expect(md).toContain("&lt;script&gt;");
    expect(md).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
    expect(md).not.toContain("<img src=x");
  });

  it("exposes the purpose enum used by the CLI", () => {
    expect(PURPOSES).toContain("studio-data");
    expect(PURPOSES).toContain("draft-upload");
    expect(PURPOSES).toContain("research");
  });
});
