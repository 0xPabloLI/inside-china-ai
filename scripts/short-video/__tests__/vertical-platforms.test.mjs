import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_PLATFORM_CONFIG_PATH,
  checkConstraints,
  creditFor,
  listPlatforms,
  loadPlatformConfig,
  normalizeHandle,
  normalizeSource,
  parseMetadata,
  parsePlatformConfig,
  parseSourceUrl,
  platformAccess,
  platformPreference,
} from "../lib/vertical-platforms.mjs";

const fixture = (name) =>
  JSON.parse(
    readFileSync(new URL(`./fixtures/vertical-platforms/${name}`, import.meta.url), "utf8"),
  );

const config = loadPlatformConfig();

describe("vertical platform config", () => {
  it("registers the four 2C-6 platforms plus YouTube", () => {
    expect(listPlatforms(config).map((platform) => platform.id)).toEqual([
      "youtube",
      "bilibili",
      "tiktok",
      "douyin",
      "xiaohongshu",
    ]);
  });

  it("keeps ingest limits explicit for every platform", () => {
    for (const platform of Object.values(config.platforms)) {
      expect(platform.constraints.source_max_seconds).toBeGreaterThan(0);
      expect(platform.constraints.clip_min_seconds).toBeLessThan(
        platform.constraints.clip_max_seconds,
      );
      expect(platform.constraints.min_short_side).toBeLessThanOrEqual(
        platform.constraints.max_long_side,
      );
      expect(platform.rate_limit.requests_per_hour).toBeGreaterThan(0);
    }
  });

  it("records manual-assisted access instead of pretending it is fully automated", () => {
    expect(platformAccess("bilibili", config)).toMatchObject({
      harvest: "end_to_end",
      access: "ok",
      harvestable: true,
    });
    expect(platformAccess("tiktok", config)).toMatchObject({
      harvest: "manual_assisted",
      access: "login_required",
      manual_assisted: true,
      harvestable: false,
    });
    expect(platformAccess("douyin", config)).toMatchObject({
      harvest: "manual_assisted",
      access: "login_required",
      manual_assisted: true,
    });
    expect(platformAccess("xiaohongshu", config)).toMatchObject({
      harvest: "manual_assisted",
      access: "rate_limited",
      manual_assisted: true,
    });
  });

  it("rejects a typo instead of silently keeping a default", () => {
    const raw = JSON.parse(readFileSync(DEFAULT_PLATFORM_CONFIG_PATH, "utf8"));
    raw.platforms.bilibili.constraints.max_bitrate = 1;
    expect(() => parsePlatformConfig(raw)).toThrow(/unknown platform bilibili constraints key/);
  });

  it("orders platform preference YouTube first for ties", () => {
    expect(platformPreference("youtube")).toBeLessThan(platformPreference("bilibili"));
    expect(platformPreference("bilibili")).toBeLessThan(platformPreference("tiktok"));
  });
});

describe("URL and handle normalization", () => {
  it("canonicalizes a Bilibili space URL and extracts the mid", () => {
    expect(parseSourceUrl("bilibili", "https://space.bilibili.com/630319191/?spm=1")).toEqual({
      platform: "bilibili",
      kind: "profile",
      handle: "630319191",
      canonical_url: "https://space.bilibili.com/630319191",
    });
  });

  it("canonicalizes a Bilibili video URL and drops tracking params", () => {
    expect(
      parseSourceUrl(
        "bilibili",
        "https://www.bilibili.com/video/BV1sJxx61EbC/?spm_id_from=333.999",
      ),
    ).toMatchObject({
      kind: "video",
      video_id: "BV1sJxx61EbC",
      canonical_url: "https://www.bilibili.com/video/BV1sJxx61EbC",
    });
  });

  it("canonicalizes TikTok profile and video URLs", () => {
    expect(parseSourceUrl("tiktok", "https://www.tiktok.com/@unitree?lang=en")).toMatchObject({
      kind: "profile",
      handle: "@unitree",
      canonical_url: "https://www.tiktok.com/@unitree",
    });
    expect(
      parseSourceUrl("tiktok", "https://www.tiktok.com/@unitree/video/7412345678901234567"),
    ).toMatchObject({
      kind: "video",
      video_id: "7412345678901234567",
      handle: "@unitree",
    });
  });

  it("canonicalizes Douyin profile, video, and share URLs", () => {
    expect(
      parseSourceUrl("douyin", "https://www.douyin.com/user/MS4wLjABAAAAabc?previous_page=app"),
    ).toMatchObject({
      kind: "profile",
      handle: "MS4wLjABAAAAabc",
      canonical_url: "https://www.douyin.com/user/MS4wLjABAAAAabc",
    });
    expect(
      parseSourceUrl("douyin", "https://www.douyin.com/video/7412345678901234567"),
    ).toMatchObject({ kind: "video", video_id: "7412345678901234567" });
    expect(parseSourceUrl("douyin", "https://v.douyin.com/iAbCdEf")).toMatchObject({
      kind: "short_link",
      canonical_url: "https://v.douyin.com/iAbCdEf",
    });
  });

  it("canonicalizes Xiaohongshu profile and keeps xsec_token on a note", () => {
    expect(
      parseSourceUrl(
        "xiaohongshu",
        "https://www.xiaohongshu.com/user/profile/5f0c1a2b3d4e5f60718293a?xsec_token=old",
      ),
    ).toMatchObject({
      kind: "profile",
      handle: "5f0c1a2b3d4e5f60718293a",
      canonical_url: "https://www.xiaohongshu.com/user/profile/5f0c1a2b3d4e5f60718293a",
    });
    expect(
      parseSourceUrl(
        "xiaohongshu",
        "https://www.xiaohongshu.com/explore/66f0c1a2b3d4e5f60718293a?xsec_token=ABC",
      ),
    ).toMatchObject({
      kind: "note",
      video_id: "66f0c1a2b3d4e5f60718293a",
      canonical_url: "https://www.xiaohongshu.com/explore/66f0c1a2b3d4e5f60718293a?xsec_token=ABC",
    });
  });

  it("returns null for a URL from another platform", () => {
    expect(parseSourceUrl("bilibili", "https://www.youtube.com/@AGIBOTofficial")).toBeNull();
  });

  it("normalizes handles to the platform convention", () => {
    expect(normalizeHandle("youtube", "AGIBOTofficial")).toBe("@AGIBOTofficial");
    expect(normalizeHandle("youtube", "@AGIBOTofficial")).toBe("@AGIBOTofficial");
    expect(normalizeHandle("youtube", "UCabcdefghijklmnopqrstuv")).toBe("UCabcdefghijklmnopqrstuv");
    expect(normalizeHandle("tiktok", "unitree")).toBe("@unitree");
    expect(normalizeHandle("bilibili", "@商汤科技SenseTime")).toBe("商汤科技SenseTime");
  });

  it("fills a missing handle from the URL but keeps a display handle", () => {
    expect(
      normalizeSource("bilibili", { url: "https://space.bilibili.com/630319191" }, config),
    ).toMatchObject({ handle: "630319191", url: "https://space.bilibili.com/630319191" });
    expect(
      normalizeSource(
        "bilibili",
        { url: "https://space.bilibili.com/630319191", handle: "商汤科技SenseTime" },
        config,
      ),
    ).toMatchObject({ handle: "商汤科技SenseTime" });
  });
});

describe("platform metadata parsers", () => {
  it("reads Bilibili view metadata and its portrait dimensions", () => {
    expect(parseMetadata("bilibili", fixture("bilibili-view-portrait.json"))).toMatchObject({
      platform: "bilibili",
      video_id: "BV1sJxx61EbC",
      title: "灵犀X2 便利店 24 小时无人值守挑战",
      author: "商汤科技SenseTime",
      duration_s: 31,
      width: 1080,
      height: 1920,
      extracted_from: "bilibili_view",
    });
  });

  it("swaps Bilibili dimensions when rotate is 90", () => {
    const payload = fixture("bilibili-view-portrait.json");
    payload.data.dimension = { width: 1920, height: 1080, rotate: 90 };
    expect(parseMetadata("bilibili", payload)).toMatchObject({ width: 1080, height: 1920 });
  });

  it("returns null for a Bilibili error envelope", () => {
    expect(parseMetadata("bilibili", { code: -412, message: "请求被拦截" })).toBeNull();
  });

  it("reads yt-dlp metadata for TikTok and YouTube", () => {
    const tiktok = parseMetadata("tiktok", fixture("tiktok-ytdlp.json"));
    expect(tiktok).toMatchObject({
      platform: "tiktok",
      video_id: "7412345678901234567",
      author: "Unitree Robotics",
      duration_s: 22.4,
      width: 1080,
      height: 1920,
      published_at: "2026-11-20",
    });
    expect(parseMetadata("youtube", fixture("tiktok-ytdlp.json"))).toMatchObject({
      platform: "youtube",
      video_id: "7412345678901234567",
    });
  });

  it("reads Douyin aweme duration in milliseconds", () => {
    expect(parseMetadata("douyin", fixture("douyin-aweme.json"))).toMatchObject({
      platform: "douyin",
      video_id: "7412345678901234567",
      author: "宇树科技",
      duration_s: 18.3,
      width: 1080,
      height: 1920,
      extracted_from: "douyin_aweme",
    });
  });

  it("reads Xiaohongshu note duration in milliseconds and stream dimensions", () => {
    expect(parseMetadata("xiaohongshu", fixture("xiaohongshu-note.json"))).toMatchObject({
      platform: "xiaohongshu",
      video_id: "66f0c1a2b3d4e5f60718293a",
      author: "银河通用机器人",
      duration_s: 24.5,
      width: 1080,
      height: 1920,
      extracted_from: "xiaohongshu_note",
    });
  });
});

describe("platform ingest constraints", () => {
  it("accepts a 1080×1920 31s Bilibili clip", () => {
    expect(
      checkConstraints(
        "bilibili",
        { duration_s: 31, width: 1080, height: 1920, bitrate_bps: 4_000_000 },
        config,
      ),
    ).toMatchObject({ ok: true, violations: [] });
  });

  it("names every violation instead of returning a bare false", () => {
    const result = checkConstraints(
      "bilibili",
      { duration_s: 301, width: 640, height: 3840, bitrate_bps: 20_000_000 },
      config,
    );
    expect(result.ok).toBe(false);
    expect(result.violations.join(" | ")).toContain("duration 301.0s > 300s");
    expect(result.violations.join(" | ")).toContain("short side 640px < 720px");
    expect(result.violations.join(" | ")).toContain("long side 3840px > 1920px");
    expect(result.violations.join(" | ")).toContain("bitrate 20000kbps > 12000kbps");
  });

  it("uses the platform's own duration envelope", () => {
    expect(
      checkConstraints("youtube", { duration_s: 181, width: 1080, height: 1920 }, config).ok,
    ).toBe(false);
    expect(
      checkConstraints("bilibili", { duration_s: 181, width: 1080, height: 1920 }, config).ok,
    ).toBe(true);
  });
});

describe("platform credit", () => {
  it("names the platform a clip came from", () => {
    expect(creditFor("bilibili", "SenseTime", config)).toBe("SenseTime official Bilibili");
    expect(creditFor("youtube", "AgiBot", config)).toBe("AgiBot official YouTube");
  });
});
