/**
 * TikTok 访问边界与台账：2026-12-08 分工（9229 只做创作中心，9232 通用浏览）。
 *
 * 纯函数测试，不写真实台账文件：只覆盖 URL 判定与 Markdown 渲染。
 */
import { describe, it, expect } from "vitest";
import { checkTikTokProfileUrl, WEB_PORT, TIKTOK_PORT } from "../lib/tiktok-profile-guard.mjs";
import { PURPOSES, renderMarkdown } from "../lib/tiktok-access-log.mjs";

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

  it("exposes the purpose enum used by the CLI", () => {
    expect(PURPOSES).toContain("studio-data");
    expect(PURPOSES).toContain("draft-upload");
    expect(PURPOSES).toContain("research");
  });
});
