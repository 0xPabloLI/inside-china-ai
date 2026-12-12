import { describe, expect, it, vi } from "vitest";

const { execFileSyncMock } = vi.hoisted(() => ({ execFileSyncMock: vi.fn() }));

vi.mock("node:child_process", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, execFileSync: (...args) => execFileSyncMock(...args) };
});
vi.mock("child_process", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, execFileSync: (...args) => execFileSyncMock(...args) };
});

import { downloadYtdlpAdapter } from "../lib/video-downloaders.mjs";

describe("yt-dlp missing-binary warning on the download path", () => {
  it("warns when downloadYtdlpAdapter hits a spawn ENOENT", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const err = new Error("spawn yt-dlp ENOENT");
    err.code = "ENOENT";
    execFileSyncMock.mockImplementation(() => {
      throw err;
    });

    try {
      const res = downloadYtdlpAdapter("https://www.youtube.com/watch?v=abc");
      expect(res.status).toBe("failed");
      const missing = warn.mock.calls.filter((call) =>
        String(call[0]).includes("yt-dlp not found"),
      );
      expect(missing).toHaveLength(1);
      expect(String(missing[0][0])).toContain("YTDLP_PATH");
    } finally {
      warn.mockRestore();
    }
  });
});
