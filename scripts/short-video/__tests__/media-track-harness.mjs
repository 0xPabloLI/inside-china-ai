/**
 * Shared harness for the media-track suites (#1852 review, P2).
 *
 * `runMediaTrack` takes its stages through `deps`, and every suite that drives
 * it has to hand over the same four seams. Two copies of that object drift the
 * moment the DI surface changes, so the factory lives here and both
 * `media-track.test.mjs` and `blender-stage-integration.test.mjs` import it.
 *
 * The tmp-dir lifecycle stays with each suite: vitest's `afterEach` needs a
 * handle it owns, and a helper that hides the directory makes failures harder
 * to inspect.
 */
import { mkdirSync } from "fs";
import { join } from "path";

/** The `content/c` layout the track expects under `baseDir`. */
export function makeContentTree(baseDir, contentDir = "c") {
  mkdirSync(join(baseDir, "content", contentDir), { recursive: true });
  return contentDir;
}

/**
 * Default DI seams. NOTE: `runBrollStage` is intentionally absent — the module
 * prefers `deps.runBrollStage` over the broll module's own, so a stage under
 * test must come from the broll stub to be observable.
 */
export function baseDeps(over = {}) {
  return {
    sourcerMain: async () => {},
    runEvidenceCaptures: async () => ({
      manifest: false,
      captured: [],
      skipped: [],
      errors: [],
      uncovered: [],
    }),
    autoUpscaleIfNeeded: () => ({ upscaled: false }),
    closeVisualAnalyzer: async () => {},
    ...over,
  };
}

/** Broll stub whose sourcing filter accepts everything, unless overridden. */
export function brollStub(overrides = {}) {
  return {
    shouldSourceStock: () => true,
    scenesRequiringGeneration: () => [],
    runBrollStage: async () => ({ counts: { generated: 0 } }),
    ...overrides,
  };
}

/**
 * The ctx object `runMediaTrack` consumes, with `contentDir`/`baseDir` wired.
 * `deps` is passed through untouched: a suite that omits it exercises the
 * module's own fallback to the real stage imports, and defaulting it here would
 * silently replace that path with stubs.
 */
export function trackCtx({ baseDir, contentDir = "c", scenes = [], broll = null, deps } = {}) {
  return { scenes, contentDir, baseDir, broll, deps };
}
