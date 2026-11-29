import { describe, it, expect } from "vitest";
import {
  checkAssetOrderPriority,
  checkHookVisualPriority,
  runAllSceneDataChecks,
} from "../lib/scene-rules.mjs";

const scene = (id, media, extra = {}) => ({
  id,
  visualType: "narrative",
  layout: "media-bottom-bar",
  voiceover: `Scene ${id} voiceover.`,
  media,
  ...extra,
});

const image = (id, path = `assets/still-${id}.jpg`) =>
  scene(id, { type: "image", path, source: "official still" });

const video = (id, path = `assets/demo-${id}.mp4`, extra = {}) =>
  scene(id, { type: "video", path, source: "official demo", ...extra });

const hook = (media, id = 1) => ({
  id,
  visualType: "hook",
  layout: "media-led",
  voiceover: "China's newest factory runs three thousand robots.",
  media,
});

const cta = (id = 8, media = undefined) => ({
  id,
  visualType: "cta",
  layout: "cta",
  voiceover: "Follow for the next dispatch.",
  ...(media ? { media } : {}),
});

const orderRow = (rows) => rows.find((row) => row.check === "Asset order priority");

describe("checkAssetOrderPriority", () => {
  it("warns when still images open the film and the first video lands at scene 4", () => {
    const rows = checkAssetOrderPriority(
      [
        hook({ type: "image", path: "assets/hook.jpg", source: "stage still" }),
        image(2),
        image(3),
        video(4),
        image(5),
        cta(6),
      ],
      {},
    );
    const row = orderRow(rows);
    expect(row.level).toBe("warn");
    expect(row.detail).toContain("first media scene 1 is image");
    expect(row.detail).toContain("first video is scene 4");
    expect(row.detail).toContain("scenes 1, 2, 3");
    expect(row.fix).toContain("assetOrderReason");
  });

  it("passes when the first media scene is video, even after text-only scenes", () => {
    const rows = checkAssetOrderPriority([hook(undefined), video(2), image(3), cta(4)], {});
    const row = orderRow(rows);
    expect(row.level).toBe("pass");
    expect(row.detail).toContain("first media scene 2 is video");
  });

  it("passes when the video opens the first media scene", () => {
    const rows = checkAssetOrderPriority(
      [hook({ type: "video", path: "assets/hook.mp4", source: "official demo" }), image(2), cta(3)],
      {},
    );
    const row = orderRow(rows);
    expect(row.level).toBe("pass");
    expect(row.detail).toContain("first media scene 1 is video");
  });

  it("accepts an image-before-video order when the author declares why", () => {
    const rows = checkAssetOrderPriority(
      [hook({ type: "image", path: "assets/hook.jpg", source: "stage still" }), video(4), cta(5)],
      { assetOrderReason: "The official demo reveals the result; the hook cannot spoil it." },
    );
    const row = orderRow(rows);
    expect(row.level).toBe("pass");
    expect(row.detail).toContain("declared reason");
    expect(row.detail).toContain("first video is scene 4");
  });

  it("accepts an image-before-video order when the legacy hook reason declares why", () => {
    const rows = checkAssetOrderPriority(
      [hook({ type: "image", path: "assets/hook.jpg", source: "stage still" }), video(4), cta(5)],
      { hookVisualPriorityReason: "The demo arrives with the winners; the stage still opens." },
    );
    const row = orderRow(rows);
    expect(row.level).toBe("pass");
    expect(row.detail).toContain("hookVisualPriorityReason");
  });

  it("accepts the asset-order reason in the hook visual priority advisory", () => {
    const rows = checkHookVisualPriority(
      [hook({ type: "image", path: "assets/hook.jpg" }), image(2), video(3)],
      { assetOrderReason: "The clip names the winner, so it cannot lead." },
    );
    const row = rows.find((entry) => entry.check === "Hook visual priority");
    expect(row.level).toBe("pass");
    expect(row.detail).toContain("assetOrderReason");
  });

  it("does not require motion for a pack with no bound video", () => {
    const rows = checkAssetOrderPriority(
      [hook({ type: "image", path: "assets/hook.jpg" }), image(2)],
      {},
    );
    const row = orderRow(rows);
    expect(row.level).toBe("pass");
    expect(row.detail).toContain("no video bound");
  });

  it("ignores a CTA video and a CTA scene when judging the opening order", () => {
    const rows = checkAssetOrderPriority(
      [
        hook({ type: "image", path: "assets/hook.jpg" }),
        image(2),
        cta(3, { type: "video", path: "assets/cta.mp4", source: "cta" }),
      ],
      {},
    );
    const row = orderRow(rows);
    expect(row.level).toBe("pass");
    expect(row.detail).toContain("no video bound");
  });

  it("reports the video start offset so the reader can see which frame opens", () => {
    const rows = checkAssetOrderPriority(
      [
        hook({
          type: "video",
          path: "assets/hook.mp4",
          source: "official demo",
          videoStartOffsetMs: 2000,
        }),
        image(2),
      ],
      {},
    );
    const row = orderRow(rows);
    expect(row.level).toBe("pass");
    expect(row.detail).toContain("offset 2000ms");
  });
});

describe("runAllSceneDataChecks — asset order priority integration", () => {
  it("lands in the editorial bucket, not as a gate failure", () => {
    const results = runAllSceneDataChecks(
      [hook({ type: "image", path: "assets/hook.jpg" }), image(2), video(3), cta(4)],
      null,
      { meta: {} },
    );
    const row = results.editorial.find((r) => r.check === "Asset order priority");
    expect(row.level).toBe("advisory");
    expect(row.severity).toBe("warn");
    expect(results.fail.some((r) => r.check === "Asset order priority")).toBe(false);
  });
});
