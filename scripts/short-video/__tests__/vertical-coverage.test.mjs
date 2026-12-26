import { describe, it, expect } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { coverageFor } from "../vertical-harvest.mjs";

function packageWith({ metadata, media }) {
  const rootDir = mkdtempSync(join(tmpdir(), "vertical-coverage-"));
  const dir = join(rootDir, "content", "demo");
  mkdirSync(join(dir, "assets"), { recursive: true });
  const lines = ["export const scenes = ["];
  media.forEach((item, index) => {
    lines.push(
      `  { id: ${index + 1}, media: { type: "${item.type}", path: "assets/${item.name}" } },`,
    );
  });
  lines.push("];");
  lines.push(`export const metadata = ${JSON.stringify(metadata)};`);
  writeFileSync(join(dir, "scene-data.mjs"), lines.join("\n"));
  for (const item of media) writeFileSync(join(dir, "assets", item.name), "x");
  return { rootDir, dir };
}

const probe = (file) => {
  const name = file.split("/").pop();
  if (name.startsWith("v")) return { ok: true, width: 1080, height: 1920 };
  if (name.startsWith("i")) return { ok: true, width: 1080, height: 1350 };
  if (name.startsWith("h")) return { ok: true, width: 1920, height: 1080 };
  return { ok: false, width: 0, height: 0, error: "missing file" };
};

async function run(fixture) {
  const lines = [];
  const code = await coverageFor({
    content: "demo",
    rootDir: fixture.rootDir,
    out: (line) => lines.push(line),
    probe,
  });
  return { code, result: JSON.parse(lines.join("\n")) };
}

describe("vertical coverage", () => {
  it("passes a demo-led package with one vertical video and three vertical stills", async () => {
    const fixture = packageWith({
      metadata: { videoFit: 4 },
      media: [
        { type: "video", name: "v1.mp4" },
        { type: "image", name: "i1.jpg" },
        { type: "image", name: "i2.jpg" },
        { type: "image", name: "i3.jpg" },
      ],
    });
    try {
      const { code, result } = await run(fixture);
      expect(code).toBe(0);
      expect(result.required).toBe(true);
      expect(result.satisfied).toBe(true);
      expect(result.verticalVideos).toBe(1);
      expect(result.verticalImages).toBe(3);
    } finally {
      rmSync(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("fails a videoFit 4 package that binds only horizontal media", async () => {
    const fixture = packageWith({
      metadata: { videoFit: 4 },
      media: [
        { type: "video", name: "h1.mp4" },
        { type: "image", name: "h2.jpg" },
        { type: "image", name: "h3.jpg" },
        { type: "image", name: "h4.jpg" },
      ],
    });
    try {
      const { code, result } = await run(fixture);
      expect(code).toBe(1);
      expect(result.required).toBe(true);
      expect(result.satisfied).toBe(false);
      expect(result.verticalVideos).toBe(0);
    } finally {
      rmSync(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("passes a package with an accepted vertical gap", async () => {
    const fixture = packageWith({
      metadata: { videoFit: 4 },
      media: [{ type: "video", name: "h1.mp4" }],
    });
    try {
      writeFileSync(
        join(fixture.dir, "vertical-gap.json"),
        JSON.stringify({
          status: "accepted-gap",
          reason: "no official vertical source",
          acceptedBy: "Pablo",
          searched: ["https://x.com/example/status/1"],
        }),
      );
      const { code, result } = await run(fixture);
      expect(code).toBe(0);
      expect(result.accepted_gap).toMatchObject({ acceptedBy: "Pablo" });
    } finally {
      rmSync(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("rejects a vertical-gap.json that only states a reason", async () => {
    const fixture = packageWith({
      metadata: { videoFit: 4 },
      media: [{ type: "video", name: "h1.mp4" }],
    });
    try {
      writeFileSync(
        join(fixture.dir, "vertical-gap.json"),
        JSON.stringify({ reason: "no official vertical source", acceptedBy: "Pablo" }),
      );
      const { code, result } = await run(fixture);
      expect(code).toBe(1);
      expect(result.accepted_gap).toBeNull();
      expect(result.gap_problems.join(" ")).toContain("searched");
    } finally {
      rmSync(fixture.rootDir, { recursive: true, force: true });
    }
  });

  it("does not gate a package below videoFit 4", async () => {
    const fixture = packageWith({
      metadata: { videoFit: 2 },
      media: [{ type: "image", name: "h1.jpg" }],
    });
    try {
      const { code, result } = await run(fixture);
      expect(code).toBe(0);
      expect(result.required).toBe(false);
    } finally {
      rmSync(fixture.rootDir, { recursive: true, force: true });
    }
  });
});
