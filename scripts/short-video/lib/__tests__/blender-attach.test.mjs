import { describe, test, expect } from "vitest";

import {
  attachDeclaredBlenderMedia,
  blenderScenes,
  resolveBlenderRequest,
} from "../blender/attach.mjs";

describe("#1852 blender declaration contract", () => {
  test("infers the media type from the extension", () => {
    expect(
      resolveBlenderRequest({ blender: { asset: "assets/blender/a.mp4" } }).request,
    ).toMatchObject({
      type: "video",
      animation: "fade",
      upscale: false,
      volume: 0,
    });
    expect(
      resolveBlenderRequest({ blender: { asset: "assets/blender/a.png" } }).request,
    ).toMatchObject({
      type: "image",
    });
  });

  test("a missing block or asset is an error, not a silent skip", () => {
    expect(resolveBlenderRequest({}).error).toMatch(/missing `blender` object/);
    expect(resolveBlenderRequest({ blender: {} }).error).toMatch(/missing `blender.asset`/);
    expect(resolveBlenderRequest({ blender: { asset: "  " } }).error).toMatch(
      /missing `blender.asset`/,
    );
  });

  test("unsupported extensions and type/extension conflicts are errors", () => {
    expect(resolveBlenderRequest({ blender: { asset: "a.gif" } }).error).toMatch(
      /unsupported extension/,
    );
    expect(resolveBlenderRequest({ blender: { asset: "a.png", type: "video" } }).error).toMatch(
      /disagrees with extension/,
    );
  });

  test("template becomes provenance on the source field", () => {
    const { request } = resolveBlenderRequest({
      blender: { asset: "a.mp4", template: "product_turntable" },
    });
    expect(request.template).toBe("product_turntable");
  });
});

describe("#1852 blender attach stage", () => {
  const scenesOf = () => [
    {
      id: "s1",
      mediaStrategy: "blender",
      blender: { asset: "assets/blender/a.mp4", template: "tt" },
    },
    { id: "s2" },
  ];

  test("attaches the declared file to a scene with no media", () => {
    const scenes = scenesOf();
    const res = attachDeclaredBlenderMedia(scenes, { fileExists: () => true });
    expect(res.attached).toEqual([
      { id: "s1", path: "assets/blender/a.mp4", type: "video", landed: "media" },
    ]);
    expect(scenes[0].media).toMatchObject({
      type: "video",
      path: "assets/blender/a.mp4",
      source: "blender:tt",
      animation: "fade",
      upscale: false,
      volume: 0,
    });
    expect(scenes[1].media).toBeUndefined();
  });

  test("never overwrites an explicit media:null waiver (#299)", () => {
    const scenes = [
      { id: "s1", mediaStrategy: "blender", media: null, blender: { asset: "a.mp4" } },
    ];
    const res = attachDeclaredBlenderMedia(scenes, { fileExists: () => true });
    expect(res.attached).toHaveLength(0);
    expect(res.skipped).toEqual([{ id: "s1", reason: "media:null waiver" }]);
    expect(scenes[0].media).toBeNull();
  });

  test("an existing primary takes the render as a backdrop, idempotently", () => {
    const scenes = [
      { id: "s1", mediaStrategy: "blender", media: { path: "x.png" }, blender: { asset: "a.mp4" } },
    ];
    expect(attachDeclaredBlenderMedia(scenes, { fileExists: () => true }).attached[0].landed).toBe(
      "backdrop",
    );
    expect(scenes[0].media.path).toBe("x.png");
    expect(scenes[0].media.backdrop).toMatchObject({ path: "a.mp4" });
    const again = attachDeclaredBlenderMedia(scenes, { fileExists: () => true });
    expect(again.attached).toHaveLength(0);
    expect(again.skipped[0].reason).toMatch(/backdrop/);
  });

  test("re-attaching the same render twice never makes it its own backdrop", () => {
    // Caught by a real-file run on the render machine: the second pass over the
    // same objects saw `scene.media.path` equal to the declared asset and wired
    // it in as `media.backdrop`, which would paint the render twice.
    const scenes = [
      { id: "s1", mediaStrategy: "blender", blender: { asset: "assets/blender/a.mp4" } },
    ];
    const first = attachDeclaredBlenderMedia(scenes, { fileExists: () => true });
    expect(first.attached).toHaveLength(1);
    const second = attachDeclaredBlenderMedia(scenes, { fileExists: () => true });
    expect(second.attached).toHaveLength(0);
    expect(second.skipped[0].reason).toMatch(/already attached/);
    expect(scenes[0].media.path).toBe("assets/blender/a.mp4");
    expect(scenes[0].media.backdrop).toBeUndefined();
  });

  test("an upscale rewrite between passes still counts as already attached", () => {
    // `upscale: true` lets Stage 1.5b rename media.path to its own output. The
    // path-equality guard would then miss on the next pass and wire the
    // declared render in as its own backdrop — provenance closes that hole.
    const scenes = [
      {
        id: "s1",
        mediaStrategy: "blender",
        blender: { asset: "assets/blender/a.png", upscale: true },
      },
    ];
    attachDeclaredBlenderMedia(scenes, { fileExists: () => true });
    scenes[0].media.path = "assets/blender/a-upscaled.png";
    const second = attachDeclaredBlenderMedia(scenes, { fileExists: () => true });
    expect(second.attached).toHaveLength(0);
    expect(second.skipped[0].reason).toMatch(/already attached/);
    expect(scenes[0].media.backdrop).toBeUndefined();
  });

  test("a missing file is reported, never papered over by the chain", () => {
    const scenes = scenesOf();
    const res = attachDeclaredBlenderMedia(scenes, { fileExists: () => false });
    expect(res.attached).toHaveLength(0);
    expect(res.missing).toEqual([{ id: "s1", error: "file not found: assets/blender/a.mp4" }]);
    expect(scenes[0].media).toBeUndefined();
  });

  test("blenderScenes only picks the declared strategy", () => {
    expect(
      blenderScenes([...scenesOf(), { id: "s3", mediaStrategy: "b-roll" }]).map((s) => s.id),
    ).toEqual(["s1"]);
  });
});
