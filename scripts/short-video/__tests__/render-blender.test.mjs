import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { main, runStep } from "../render-blender.mjs";
import { planPackRender, planSceneRender, renderKindFor } from "../lib/blender/render.mjs";

const dirs = [];
function tempDir() {
  const dir = mkdtempSync(join(tmpdir(), "render-blender-"));
  dirs.push(dir);
  return dir;
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

/** A skill dir with the two builders and one template. */
function skillFixture(templates = ["product_turntable"]) {
  const dir = tempDir();
  mkdirSync(join(dir, "scripts"), { recursive: true });
  mkdirSync(join(dir, "templates"), { recursive: true });
  writeFileSync(join(dir, "scripts/build_scene.py"), "# fixture\n");
  writeFileSync(join(dir, "scripts/build_text_scene.py"), "# fixture\n");
  const fps = { product_turntable: 25 };
  for (const t of templates) {
    writeFileSync(join(dir, "templates", `${t}.json`), JSON.stringify({ fps: fps[t] ?? 24 }));
  }
  return dir;
}

const content = () => tempDir();

describe("renderKindFor", () => {
  it("treats text_sting as a still and every json template as a clip", () => {
    expect(renderKindFor("text_sting")).toBe("still");
    expect(renderKindFor("product_turntable")).toBe("clip");
  });
});

describe("planSceneRender — still", () => {
  const scene = (block) => ({ id: 3, mediaStrategy: "blender", blender: block });

  it("renders one frame and places it at the declared asset", () => {
    const contentDir = content();
    const skillDir = skillFixture();
    const out = planSceneRender(
      scene({
        asset: "assets/blender/sting.png",
        template: "text_sting",
        text: "开源第一",
        samples: 48,
      }),
      { contentDir, skillDir },
    );
    const { plan } = out;
    expect(plan.kind).toBe("still");
    const render = plan.steps[0];
    expect(render.args).toContain("-f");
    expect(render.args[render.args.indexOf("-f") + 1]).toBe("1");
    expect(render.args[render.args.indexOf("--text") + 1]).toBe("开源第一");
    expect(render.args[render.args.indexOf("--samples") + 1]).toBe("48");
    expect(plan.steps[1]).toMatchObject({
      cmd: "move",
      from: join(plan.framesDir, "f_0001.png"),
      to: join(contentDir, "assets/blender/sting.png"),
    });
  });

  it("refuses a still without text", () => {
    const out = planSceneRender(
      scene({ asset: "assets/blender/sting.png", template: "text_sting" }),
      { contentDir: content(), skillDir: skillFixture() },
    );
    expect(out.error).toContain("blender.text");
  });

  it("refuses a non-PNG target instead of writing a mislabeled file", () => {
    const out = planSceneRender(
      scene({ asset: "assets/blender/sting.mp4", template: "text_sting", text: "x" }),
      { contentDir: content(), skillDir: skillFixture() },
    );
    expect(out.error).toContain("PNG");
  });
});

describe("planSceneRender — still template defaults", () => {
  const scene = (block) => ({ id: 3, mediaStrategy: "blender", blender: block });
  const stillTemplate = (skillDir, json) =>
    writeFileSync(join(skillDir, "templates/text_sting.json"), JSON.stringify(json));

  it("reads resolution / samples / font / style from templates/text_sting.json", () => {
    const skillDir = skillFixture();
    stillTemplate(skillDir, {
      name: "text_sting",
      kind: "still",
      resolution: [1080, 1920],
      samples: 24,
      alpha: true,
      style: "gold",
      font: "/fonts/test.ttc",
    });
    const { plan } = planSceneRender(
      scene({ asset: "assets/blender/sting.png", template: "text_sting", text: "开源第一" }),
      { contentDir: content(), skillDir },
    );
    const args = plan.steps[0].args;
    expect(args[args.indexOf("--res") + 1]).toBe("1080x1920");
    expect(args[args.indexOf("--samples") + 1]).toBe("24");
    expect(args[args.indexOf("--font") + 1]).toBe("/fonts/test.ttc");
    expect(args[args.indexOf("--style") + 1]).toBe("gold");
    expect(args).not.toContain("--opaque");
  });

  it("lets the declaration override the template defaults", () => {
    const skillDir = skillFixture();
    stillTemplate(skillDir, { resolution: [1080, 1920], samples: 24, font: "/fonts/test.ttc" });
    const { plan } = planSceneRender(
      scene({
        asset: "assets/blender/sting.png",
        template: "text_sting",
        text: "x",
        resolution: "540x960",
        samples: 48,
        font: "/fonts/override.ttc",
      }),
      { contentDir: content(), skillDir },
    );
    const args = plan.steps[0].args;
    expect(args[args.indexOf("--res") + 1]).toBe("540x960");
    expect(args[args.indexOf("--samples") + 1]).toBe("48");
    expect(args[args.indexOf("--font") + 1]).toBe("/fonts/override.ttc");
  });

  it("passes --opaque only when the template says alpha is off", () => {
    const skillDir = skillFixture();
    stillTemplate(skillDir, { resolution: [540, 960], samples: 16, alpha: false });
    const { plan } = planSceneRender(
      scene({ asset: "assets/blender/sting.png", template: "text_sting", text: "x" }),
      { contentDir: content(), skillDir },
    );
    expect(plan.steps[0].args).toContain("--opaque");
  });

  it("keeps the old built-in defaults when the skill ships no text_sting.json", () => {
    const { plan } = planSceneRender(
      scene({ asset: "assets/blender/sting.png", template: "text_sting", text: "x" }),
      { contentDir: content(), skillDir: skillFixture() },
    );
    const args = plan.steps[0].args;
    expect(args[args.indexOf("--res") + 1]).toBe("1080x1920");
    expect(args[args.indexOf("--samples") + 1]).toBe("32");
    expect(args).not.toContain("--font");
    expect(args).not.toContain("--style");
  });
});

describe("planSceneRender — clip", () => {
  const scene = (block) => ({ id: 7, mediaStrategy: "blender", blender: block });

  it("renders the frame sequence then encodes an mp4 at the asset path", () => {
    const contentDir = content();
    const skillDir = skillFixture();
    const { plan } = planSceneRender(
      scene({ asset: "assets/blender/turntable.mp4", template: "product_turntable" }),
      { contentDir, skillDir },
    );
    expect(plan.steps).toHaveLength(2);
    const [render, encode] = plan.steps;
    expect(render.args).toContain("-a");
    expect(render.args[render.args.indexOf("--config") + 1]).toBe(
      join(skillDir, "templates/product_turntable.json"),
    );
    expect(encode.cmd).toBe("ffmpeg");
    // fps follows the template, not the declaration: build_scene.py cannot override it.
    expect(encode.args[encode.args.indexOf("-framerate") + 1]).toBe("25");
    expect(encode.args.at(-1)).toBe(join(contentDir, "assets/blender/turntable.mp4"));
    expect(encode.args[encode.args.indexOf("-crf") + 1]).toBe("16");
  });

  it("refuses a declared fps that the builder cannot honour", () => {
    const out = planSceneRender(scene({ asset: "a.mp4", template: "product_turntable", fps: 30 }), {
      contentDir: content(),
      skillDir: skillFixture(),
    });
    expect(out.error).toContain("blender.fps 30");
    expect(out.error).toContain("25 fps");
  });

  it("names the missing template rather than rendering nothing", () => {
    const out = planSceneRender(scene({ asset: "a.mp4", template: "no_such_template" }), {
      contentDir: content(),
      skillDir: skillFixture(),
    });
    expect(out.error).toContain("unknown template");
    expect(out.error).toContain("templates/no_such_template.json");
  });
});

describe("planSceneRender — guards", () => {
  const scene = (block) => ({ id: 1, mediaStrategy: "blender", blender: block });

  it("skips an asset already on disk, and re-renders it under --force", () => {
    const contentDir = content();
    const skillDir = skillFixture();
    mkdirSync(join(contentDir, "assets/blender"), { recursive: true });
    writeFileSync(join(contentDir, "assets/blender/sting.png"), "x");
    const block = { asset: "assets/blender/sting.png", template: "text_sting", text: "x" };

    expect(planSceneRender(scene(block), { contentDir, skillDir })).toMatchObject({
      skip: expect.stringContaining("already on disk"),
    });
    expect(planSceneRender(scene(block), { contentDir, skillDir, force: true }).plan?.kind).toBe(
      "still",
    );
  });

  it("reports a declaration with no template instead of inventing one", () => {
    const out = planSceneRender(scene({ asset: "a.png" }), {
      contentDir: content(),
      skillDir: skillFixture(),
    });
    expect(out.error).toContain("blender.template");
  });
});

describe("planPackRender", () => {
  it("only looks at scenes that declare the blender strategy", () => {
    const scenes = [
      { id: 1, mediaStrategy: "asset" },
      {
        id: 2,
        mediaStrategy: "blender",
        blender: { asset: "a.png", template: "text_sting", text: "x" },
      },
      { id: 3 },
    ];
    const { plans, errors } = planPackRender(scenes, {
      contentDir: content(),
      skillDir: skillFixture(),
    });
    expect(plans.map((p) => p.sceneId)).toEqual([2]);
    expect(errors).toEqual([]);
  });
});

describe("main", () => {
  function pack(sceneList) {
    const root = tempDir();
    const contentDir = join(root, "content", "pack");
    mkdirSync(contentDir, { recursive: true });
    writeFileSync(
      join(contentDir, "scene-data.mjs"),
      `export default ${JSON.stringify(sceneList)};\n`,
    );
    return { root, contentDir };
  }

  // `exists` also decides "asset already on disk", so a blanket `true` would
  // silently turn every scene into a skip. Only the toolchain is present here.
  const toolchainOnly = () => (p) => p.includes("blender-video") || p.includes("Blender.app");

  it("prints the exact commands in --dry-run and renders nothing", async () => {
    const { root } = pack([
      {
        id: 1,
        mediaStrategy: "blender",
        blender: { asset: "assets/blender/a.png", template: "text_sting", text: "开源第一" },
      },
    ]);
    const lines = [];
    const calls = [];
    const code = await main(["--content", "pack", "--dry-run"], {
      root,
      log: (l) => lines.push(l),
      error: (l) => lines.push(`ERR ${l}`),
      exists: toolchainOnly(),
      run: (step) => calls.push(step),
    });
    expect(code).toBe(0);
    expect(calls).toEqual([]);
    expect(lines.join("\n")).toContain("--text 开源第一");
    expect(lines.join("\n")).toContain("(dry run — nothing rendered)");
  });

  it("fails the pack when a declaration cannot produce a file", async () => {
    const { root } = pack([
      { id: 5, mediaStrategy: "blender", blender: { asset: "a.png", template: "text_sting" } },
    ]);
    const errors = [];
    const code = await main(["--content", "pack", "--dry-run"], {
      root,
      log: () => {},
      error: (l) => errors.push(l),
      exists: toolchainOnly(),
      run: () => {},
    });
    expect(code).toBe(1);
    expect(errors.join("\n")).toContain("scene 5");
    expect(errors.join("\n")).toContain("blender.text");
  });

  it("creates the asset directory before the encoder runs (fresh pack)", async () => {
    const skillDir = skillFixture();
    const { root } = pack([
      {
        id: 3,
        mediaStrategy: "blender",
        blender: { asset: "assets/blender/clip.mp4", template: "product_turntable" },
      },
    ]);
    // A real ffmpeg would fail with exit 254 if the directory were missing, so
    // record whether it exists at the moment the encoder is invoked.
    const encoderSawDir = [];
    const code = await main(
      ["--content", "pack", "--skill-dir", skillDir, "--blender", "/fake/blender"],
      {
        root,
        log: () => {},
        error: () => {},
        run: (step) => {
          if (step.cmd !== "ffmpeg") return;
          encoderSawDir.push(existsSync(dirname(step.args.at(-1))));
        },
      },
    );
    expect(code).toBe(0);
    expect(encoderSawDir).toEqual([true]);
  });

  it("reports a directory-creation failure per scene and still renders the next", async () => {
    const skillDir = skillFixture();
    const { root, contentDir } = pack([
      {
        id: 3,
        mediaStrategy: "blender",
        blender: { asset: "assets/blender/clip.mp4", template: "product_turntable" },
      },
      {
        id: 4,
        mediaStrategy: "blender",
        blender: { asset: "assets/other/clip.mp4", template: "product_turntable" },
      },
    ]);
    // A file where the asset directory has to go makes mkdirSync throw ENOTDIR.
    mkdirSync(join(contentDir, "assets"), { recursive: true });
    writeFileSync(join(contentDir, "assets/blender"), "not a directory");
    const encoded = [];
    const errors = [];
    const code = await main(
      ["--content", "pack", "--skill-dir", skillDir, "--blender", "/fake/blender"],
      {
        root,
        log: () => {},
        error: (l) => errors.push(l),
        run: (step) => {
          if (step.cmd === "ffmpeg") encoded.push(step.args.at(-1));
        },
      },
    );
    expect(code).toBe(1);
    expect(errors.join("\n")).toContain("scene 3");
    expect(encoded).toEqual([join(contentDir, "assets/other/clip.mp4")]);
  });

  it("says nothing needs doing when every asset is present", async () => {
    const { root } = pack([
      {
        id: 1,
        mediaStrategy: "blender",
        blender: { asset: "a.png", template: "text_sting", text: "x" },
      },
    ]);
    const lines = [];
    const code = await main(["--content", "pack"], {
      root,
      log: (l) => lines.push(l),
      error: (l) => lines.push(`ERR ${l}`),
      exists: () => true,
      run: () => {},
    });
    expect(code).toBe(0);
    expect(lines.join("\n")).toContain("nothing to render");
  });
});

describe("runStep", () => {
  it("moves the frame into place, creating the asset directory", () => {
    const dir = tempDir();
    const from = join(dir, "frames/f_0001.png");
    mkdirSync(join(dir, "frames"), { recursive: true });
    writeFileSync(from, "png");
    const to = join(dir, "assets/blender/sting.png");

    runStep({ cmd: "move", from, to }, { cwd: dir });

    expect(existsSync(to)).toBe(true);
  });
});
