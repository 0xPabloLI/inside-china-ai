import { describe, expect, it } from "vitest";
import { backoffDelayMs, isTransientMainFailure } from "../lib/queue-retry.mjs";

describe("queue retry classification", () => {
  it("retries transient provider/network failures", () => {
    expect(isTransientMainFailure("TTS_PROVIDER_UNAVAILABLE: Colab expired")).toBe(true);
    expect(isTransientMainFailure("fetch failed\nECONNRESET")).toBe(true);
    expect(isTransientMainFailure("HTTP 503 Service Unavailable")).toBe(true);
    expect(isTransientMainFailure("CUDA out of memory")).toBe(true);
  });

  it("does not retry deterministic content gates even when an earlier line mentions HTTP 500", () => {
    const log =
      "TTS Live retry warning HTTP 500\n❌ Pipeline failed: TTS_ACOUSTIC_HARD_BLOCK: scene 3";
    expect(isTransientMainFailure(log)).toBe(false);
    expect(isTransientMainFailure("❌ Step 6 post-render verification FAILED")).toBe(false);
    expect(isTransientMainFailure('[TextFitError] {"slotId":"x"}')).toBe(false);
    expect(isTransientMainFailure("")).toBe(false);
  });

  it("doubles delay per attempt and respects the cap", () => {
    expect(backoffDelayMs(1, { baseDelayMs: 30_000 })).toBe(30_000);
    expect(backoffDelayMs(2, { baseDelayMs: 30_000 })).toBe(60_000);
    expect(backoffDelayMs(9, { baseDelayMs: 30_000, maxDelayMs: 300_000 })).toBe(300_000);
  });
});
