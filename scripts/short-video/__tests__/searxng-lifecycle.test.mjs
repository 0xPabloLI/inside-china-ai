/**
 * #1693: the lifecycle's child processes must resolve colima/docker even from
 * a restricted-but-non-empty PATH (Doubao agent shell, cron, launchd).
 * `process.env.PATH || fallback` only helped an EMPTY PATH; everything else
 * got ENOENT, which colimaRunning() read as "colima is not running".
 */
import { describe, it, expect } from "vitest";
import { buildToolPath } from "../../searxng/lifecycle.mjs";

describe("buildToolPath", () => {
  it("appends the tool directories to a restricted PATH instead of replacing it", () => {
    const path = buildToolPath("/doubao/shims:/usr/bin:/bin");
    expect(path.startsWith("/doubao/shims:/usr/bin:/bin")).toBe(true);
    expect(path.split(":")).toContain("/opt/homebrew/bin");
    expect(path.split(":")).toContain("/usr/local/bin");
  });

  it("de-duplicates directories already present in the caller's PATH", () => {
    const path = buildToolPath("/opt/homebrew/bin:/usr/bin");
    const parts = path.split(":");
    expect(parts.filter((p) => p === "/opt/homebrew/bin")).toHaveLength(1);
    expect(parts.filter((p) => p === "/usr/bin")).toHaveLength(1);
  });

  it("falls back to the tool directories when PATH is empty or missing", () => {
    for (const value of ["", undefined, null]) {
      const parts = buildToolPath(value).split(":");
      expect(parts).toContain("/opt/homebrew/bin");
      expect(parts).toContain("/usr/local/bin");
      expect(parts).toContain("/bin");
    }
  });

  it("ignores empty segments", () => {
    expect(buildToolPath("::/usr/bin::")).not.toContain("::");
  });
});
