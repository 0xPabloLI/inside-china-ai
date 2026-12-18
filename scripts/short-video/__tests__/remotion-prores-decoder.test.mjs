/**
 * ProRes decoder registration in the production entry (#1852).
 *
 * A Blender alpha clip can be a ProRes 4444 `.mov`. `@remotion/media`'s
 * `<Video>` refuses it in the browser — "Cannot decode … Apple ProRes, which
 * WebCodecs does not support natively … registerProresDecoder() from
 * \"@mediabunny/prores\"" — unless the entry module registers the WASM decoder
 * before `registerRoot()`. The production entry is `scripts/short-video/remotion/src/Root.tsx` (the path
 * `buildRemotionRenderArgs` / `buildStillRenderArgs` hand to the CLI); a fixture
 * entry calls its own `registerRoot()` and does not inherit it.
 *
 * Source contract, not a render: the behaviour side was smoke-tested on
 * 2026-12-18 (issue #1852, Round 10) — with the call the alpha clip renders
 * with alpha preserved, with the call commented out the WebCodecs error comes
 * back.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const REMOTION_DIR = join(ROOT, "scripts/short-video/remotion");

/** Source with comments stripped, so a comment cannot satisfy a call check. */
const codeOnly = (source) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");

describe("Remotion entry registers the ProRes decoder", () => {
  const root = readFileSync(join(REMOTION_DIR, "src/Root.tsx"), "utf8");
  const rootCode = codeOnly(root);

  it("imports registerProresDecoder from @mediabunny/prores", () => {
    expect(rootCode).toMatch(
      /import\s*\{[^}]*\bregisterProresDecoder\b[^}]*\}\s*from\s*["']@mediabunny\/prores["']/,
    );
  });

  it("calls registerProresDecoder() before registerRoot()", () => {
    const call = rootCode.indexOf("registerProresDecoder()");
    const rootCall = rootCode.lastIndexOf("registerRoot(");
    expect(call).toBeGreaterThan(-1);
    expect(rootCall).toBeGreaterThan(-1);
    expect(call).toBeLessThan(rootCall);
  });

  it("keeps @mediabunny/prores exactly pinned in the renderer package", () => {
    // Shape, not a literal: Renovate bumps this dependency on routine updates,
    // and remotion-lock-sync.test.mjs checks the pinned spec against the lock.
    const pkg = JSON.parse(readFileSync(join(REMOTION_DIR, "package.json"), "utf8"));
    expect(pkg.dependencies["@mediabunny/prores"]).toMatch(/^[^\s^~*x<>=]+$/);
  });
});
