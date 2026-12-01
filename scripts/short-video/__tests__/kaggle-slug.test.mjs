/**
 * Tests for Kaggle kernel slug resolution (#267).
 *
 * Behaviour under test (issue #267, adopted option B — semantic derivation):
 *  - with no COSYVOICE3_KAGGLE_SLUG env, the slug derives from the content id
 *    (`cosyvoice3-cuda-<contentId>`) so parallel pipelines never share a slug —
 *    the old hardcoded "cosyvoice3-cuda-batch" default made a forgotten env
 *    silently cross-contaminate kernels (same slug = overwrite, not queue, #250);
 *  - an explicitly set env slug still wins (behaviour preserved);
 *  - content ids are sanitized to the Kaggle slug charset (lowercase, digits, `-`;
 *    `_` is NOT valid — Kaggle rewrites it to `-`, which used to make every
 *    status probe 404, see #1654)
 *    and truncated to the Kaggle limit while staying unique per pipeline;
 *  - neither env nor content id available → fail-fast with a message that
 *    references the #250 queueing mechanism and the env name.
 *
 * Pure function tests — no Kaggle calls.
 */
import { describe, expect, it } from "vitest";
import { join } from "path";
import { ROOT_DIR } from "../lib/tts/types.mjs";
import {
  deriveContentIdFromOutputDir,
  resolveKernelSlug,
} from "../lib/tts/cosyvoice3-kaggle-cuda.mjs";

describe("deriveContentIdFromOutputDir", () => {
  it("derives the pipeline id from an output/<pipelineId>/audio dir", () => {
    expect(deriveContentIdFromOutputDir(join(ROOT_DIR, "output", "deepseek", "audio"))).toBe(
      "deepseek",
    );
  });

  it("keeps the full nested content id (output/<article>/pt1/audio) — tail-only derivation would re-introduce cross-contamination (#267 review)", () => {
    expect(
      deriveContentIdFromOutputDir(
        join(ROOT_DIR, "output", "anthropic-distillation-7labs", "pt1", "audio"),
      ),
    ).toBe("anthropic-distillation-7labs/pt1");
  });

  it("falls back to the dir basename when it is not under the output root", () => {
    expect(deriveContentIdFromOutputDir("/tmp/some-output-dir")).toBe("some-output-dir");
  });

  it("strips a regeneration staging dir (#423) — a reroll must reuse the pipeline's slug, not push a new kernel", () => {
    expect(
      deriveContentIdFromOutputDir(
        join(ROOT_DIR, "output", "deepseek", "audio", ".regen-staging-1234-1700000000000"),
      ),
    ).toBe("deepseek");
    expect(
      deriveContentIdFromOutputDir(
        join(
          ROOT_DIR,
          "output",
          "anthropic-distillation-7labs",
          "pt1",
          "audio",
          ".regen-staging-1234-1700000000000",
        ),
      ),
    ).toBe("anthropic-distillation-7labs/pt1");
  });
});

describe("resolveKernelSlug", () => {
  it("derives distinct slugs for distinct content ids when env is unset (red baseline: old code reused one default slug)", () => {
    const a = resolveKernelSlug({ envSlug: undefined, contentId: "deepseek" });
    const b = resolveKernelSlug({ envSlug: undefined, contentId: "alibaba-ai-megabet" });
    expect(a).toBe("cosyvoice3-cuda-deepseek");
    expect(b).toBe("cosyvoice3-cuda-alibaba-ai-megabet");
    expect(a).not.toBe(b);
  });

  it("distinct nested pipelines with the same tail segment never share a slug", () => {
    const a = resolveKernelSlug({ contentId: "anthropic-distillation-7labs/pt1" });
    const b = resolveKernelSlug({ contentId: "some-other-article/pt1" });
    expect(a).not.toBe(b);
  });

  it("prefers an explicitly set env slug (behaviour preserved)", () => {
    expect(resolveKernelSlug({ envSlug: "my-custom-slug", contentId: "deepseek" })).toBe(
      "my-custom-slug",
    );
  });

  it("treats a whitespace-only env slug as unset", () => {
    expect(resolveKernelSlug({ envSlug: "   ", contentId: "deepseek" })).toBe(
      "cosyvoice3-cuda-deepseek",
    );
  });

  it("never emits an underscore — Kaggle rewrites it, so the ref would 404 forever", () => {
    // Regression: the take-audition run (#1654) used `output/_hook_take_audition`
    // as its dir, the poll asked for `.../_hook_take_audition-...`, and every
    // status probe came back "Permission 'kernels.get' was denied" for the
    // whole run while the kernel itself was happily RUNNING.
    const slug = resolveKernelSlug({ contentId: "_hook_take_audition" });
    expect(slug).toBe("cosyvoice3-cuda-hook-take-audition");
    expect(slug).not.toContain("_");
  });

  it("sanitizes uppercase, spaces and special characters", () => {
    expect(resolveKernelSlug({ contentId: "DeepSeek V4.1 Flash!" })).toBe(
      "cosyvoice3-cuda-deepseek-v4-1-flash",
    );
  });

  it("keeps existing dashes and folds underscores into them", () => {
    // Kaggle stores `a_b` as `a-b`; a ref that keeps the underscore 404s.
    expect(resolveKernelSlug({ contentId: "ant-lingbot_world-13b" })).toBe(
      "cosyvoice3-cuda-ant-lingbot-world-13b",
    );
  });

  it("truncates overlong ids to the Kaggle slug limit and stays unique", () => {
    const longA = "a".repeat(80) + "-tail-a";
    const longB = "a".repeat(80) + "-tail-b";
    const slugA = resolveKernelSlug({ contentId: longA });
    const slugB = resolveKernelSlug({ contentId: longB });
    expect(slugA.length).toBeLessThanOrEqual(50);
    expect(slugB.length).toBeLessThanOrEqual(50);
    expect(slugA.startsWith("cosyvoice3-cuda-")).toBe(true);
    expect(slugA).not.toBe(slugB);
    // deterministic: same id → same slug
    expect(resolveKernelSlug({ contentId: longA })).toBe(slugA);
  });

  it("throws (fail-fast) when neither env nor content id is available", () => {
    expect(() => resolveKernelSlug({})).toThrow(/COSYVOICE3_KAGGLE_SLUG/);
    expect(() => resolveKernelSlug({})).toThrow(/#250/);
    expect(() => resolveKernelSlug({ contentId: "  " })).toThrow(/COSYVOICE3_KAGGLE_SLUG/);
  });
});
