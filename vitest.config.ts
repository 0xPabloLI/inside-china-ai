import { defineConfig } from "vitest/config";
import { resolve } from "path";

// CI bridge (2026-09-14): some suites cannot run on a pristine CI checkout —
// they shell out to `npx remotion still` (remotion is not a root dependency),
// expect the local CDP proxy / Chrome on port 3456, reference local venvs, or
// hardcode this machine's absolute paths. This is the same env-bound failure
// class docs/conventions/test-env-baseline.md documents for worktrees. CI
// skips them until they are made hermetic; remove the env gate as each suite
// gains fixture independence.
const CI_SKIP_ENV_BOUND = process.env.VITEST_CI_SKIP_ENV_BOUND === "1";

// Suites that need repo-tracked media but a generated env: currently the
// research pipeline (mid-refactor on the parallel search-sources track).
const CI_SKIPPED_SUITES = ["scripts/short-video/__tests__/research/**"];

// Suites bound to this machine: local services (CDP proxy), local venvs, or
// local-only tooling. Each entry cites its binding.
//
// This list is the exclusion for the `Lint, typecheck, test` job only — it is
// applied when VITEST_CI_SKIP_ENV_BOUND=1, which that job sets and the
// `pixel-render` job does not. A render suite that moves into `pixel-render`
// (#1087) therefore stays listed here as long as the quality job cannot run it,
// and its comment names the job that does.
//
// #1087 step ③ moved five more render suites into `pixel-render` and measured
// the four that stayed. Two of them were first unbound and then put back, because
// CI disproved the guess that they were only ffmpeg-bound:
// `avatar-frame-audit` was first excluded for failing at collection (it imported
// through `skills/web-access/scripts/cdp-proxy.mjs`, a symlink into the then
// uninitialised `skills/shared` submodule). #466 initialised that submodule, and
// the suite then failed on the runner for a different reason: its audit path
// consumed the hardcoded `/opt/homebrew/opt/ffmpeg-full/bin/{ffmpeg,ffprobe}`
// constants from `lib/upscale.mjs`, which the runner does not have. #1118 fixed
// that binding at the seam (`lib/ffmpeg-bins.mjs` resolves decode/probe binaries
// to PATH when ffmpeg-full is absent) instead of skipping the suite, so it now
// runs here. `finalize-render`'s real-ffmpeg integration case asserts a
// loudnorm/drift result the runner's ffmpeg does not reproduce.
// `contrast-media-render` and `scene-gate-render` were the last two render
// suites outside `pixel-render`: the scene-gate fixture they both drive bound a
// `pexels-*` photo that .gitignore keeps out of the repo, so a clean checkout
// rendered a 404. #1093 replaced it with a file the suites generate at start,
// so they run there too. Every remaining entry is a real binding; verify before
// removing one.
const CI_SKIPPED_MACHINE_BOUND = [
  "scripts/short-video/__tests__/audio-diagnostics.test.mjs", // full-build ffmpeg behaviors
  "scripts/short-video/__tests__/blender-golden.test.mjs", // Blender.app + local skill; skips itself when absent
  "scripts/short-video/__tests__/avatar-card-render.test.mjs", // npx remotion still; runs in `pixel-render` (#1087)
  "scripts/short-video/__tests__/finalize-render.test.mjs", // real-ffmpeg integration asserts runner-specific output
  "scripts/short-video/__tests__/fixed-collision-render.test.mjs", // npx remotion still; runs in `pixel-render` (#1561)
  "scripts/short-video/__tests__/focus-smoke.test.mjs", // ~/.video-tts-env venv
  "scripts/short-video/__tests__/infra-paths.test.mjs", // local path assumptions
  "scripts/short-video/__tests__/official-fit-render.test.mjs", // npx remotion still; runs in `pixel-render` (#1087)
  "scripts/short-video/__tests__/renderer-guard.test.mjs", // spawns pipeline process
  "scripts/short-video/__tests__/media-start-offset.test.mjs", // npx remotion still; runs in `pixel-render` (#1087)
  "scripts/short-video/__tests__/media-focus-render.test.mjs", // npx remotion still (#952); runs in `pixel-render` (#1087)
  "scripts/short-video/__tests__/media-zoom-render.test.mjs", // npx remotion still; runs in `pixel-render` (#1087)
  "scripts/short-video/__tests__/contrast-media-render.test.mjs", // npx remotion still (#761); runs in `pixel-render` (#1093)
  "scripts/short-video/__tests__/scene-gate-render.test.mjs", // npx remotion still; runs in `pixel-render` (#1093)
  "scripts/short-video/__tests__/render-determinism.test.mjs", // npx remotion still (#734); runs in `pixel-render`
  "scripts/short-video/__tests__/test-f5-duration.test.mjs", // python subprocess (baseline doc)
  "scripts/short-video/__tests__/text-gate-render.test.mjs", // npx remotion still; runs in `pixel-render` (#1087)
  "scripts/short-video/__tests__/tiktok-video-details.test.mjs", // external fetch
  "scripts/short-video/__tests__/tts-kaggle-batch.test.mjs", // local model assets
];

export default defineConfig({
  resolve: {
    alias: {
      "@": resolve(__dirname, "src"),
    },
  },
  test: {
    environment: "node",
    // #891: tests must never start the local SearXNG container.
    env: { SEARXNG_AUTO_START: "0" },
    include: [
      "src/**/*.test.{ts,tsx}",
      "scripts/**/*.test.{ts,tsx,mjs}",
      // #273: the CDP proxy concurrency scheduler lives in skills/web-access
      // (it guards the proxy process, which is skill-owned), so its tests live
      // beside it. Pure logic — no proxy, no Chrome — hence CI-safe.
      "skills/**/*.test.{ts,tsx,mjs}",
    ],
    // `experiments/` holds vendored spike repos (e.g. fastvideo-spike). Nothing
    // under the pipeline imports them, and their own suites were never ours to
    // keep green — including them just buries real failures in noise.
    exclude: [
      "**/node_modules/**",
      "scripts/short-video/experiments/**",
      // skills/web-access, skills/search-pool and skills/web-deep-research are
      // symlinks into the skills/shared submodule. The include above matches
      // both spellings, so once the submodule is checked out every skill test
      // would be collected twice (#466). Keep the submodule path as the single
      // collection root.
      "skills/web-access/**",
      "skills/search-pool/**",
      "skills/web-deep-research/**",
      ...(CI_SKIP_ENV_BOUND ? [...CI_SKIPPED_SUITES, ...CI_SKIPPED_MACHINE_BOUND] : []),
    ],
    // Timing/load-sensitive suites (real ffmpeg audio, worker-pool timers)
    // flake under full-parallel load — isolation re-runs stay green
    // (docs/conventions/test-env-baseline.md). One CI-only retry preserves
    // local signal without masking it.
    retry: process.env.CI ? 1 : 0,
    // Cap file-parallel workers: the short-video suite spawns real ffmpeg
    // (audio diagnostics/track tests) and headless Chromium (DOM gates);
    // running one worker per core saturates the machine and causes rare,
    // non-deterministic ffmpeg failures under `vitest run` (seen 2026-08-08:
    // audio-diagnostics 1/976 failed in a full run, green standalone).
    maxWorkers: 4,
    minWorkers: 1,
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary"],
      // Local output lives inside the gitignored agent scratchpad — the root
      // .gitignore has no coverage/ entry and carries unrelated WIP.
      reportsDirectory: ".scratch/coverage",
      thresholds: {
        // Ratchet, re-based 2026-09-14 when the CI env-bound exclusion list
        // grew (VITEST_CI_SKIP_ENV_BOUND=1 remeasured:
        // 71.36/70.55/72.99/65.8 in .scratch/coverage/coverage-summary.json).
        // Under a stable exclusion set, raise — never lower.
        lines: 71,
        statements: 70,
        functions: 72.5,
        branches: 65.5,
      },
    },
  },
});
