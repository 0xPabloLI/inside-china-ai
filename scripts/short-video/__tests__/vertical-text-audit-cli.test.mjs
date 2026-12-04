import { describe, it, expect } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadPool, savePool } from "../lib/vertical-pool.mjs";
import { runCli } from "../vertical-text-audit.mjs";

const REAL_POOL = fileURLToPath(new URL("../assets/vertical/pool.json", import.meta.url));

describe("vertical-text-audit CLI", () => {
  it("audits a pool copy against a media root without touching the source pool", async () => {
    const dir = mkdtempSync(join(tmpdir(), "vertical-text-audit-"));
    try {
      const source = loadPool(REAL_POOL);
      const pool = { ...source, entries: [source.entries[0]] };
      const poolPath = join(dir, "pool.json");
      savePool(pool, poolPath);
      const mediaRoot = join(dir, "media");
      for (const file of pool.entries[0].files.frames) {
        const target = join(mediaRoot, file);
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, "fake frame");
      }
      const lines = [];
      const code = await runCli(
        [
          "--pool",
          poolPath,
          "--media-root",
          mediaRoot,
          "--output-dir",
          join(dir, "out"),
          "--dry-run",
        ],
        {
          ocrFrame: async () => ({
            ok: true,
            backend: "fake",
            text: "OSMO",
            lines: [{ text: "OSMO", confidence: 1 }],
            confidence: 1,
            areaShare: 0,
          }),
          stdout: (line) => lines.push(line),
        },
      );
      expect(code).toBe(0);
      expect(lines.join("\n")).toContain("language: en 1");
      expect(loadPool(poolPath).entries[0].on_screen_language).toBe(
        pool.entries[0].on_screen_language,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
