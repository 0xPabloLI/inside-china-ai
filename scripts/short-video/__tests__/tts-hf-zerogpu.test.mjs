import { describe, expect, it } from "vitest";
import {
  createCosyVoice3HFZeroGPUEngine,
  extractFirstPromptSentence,
} from "../lib/tts/cosyvoice3-hf-zerogpu.mjs";

describe("HF ZeroGPU CosyVoice3 adapter", () => {
  it("takes the first sentence of the reference transcript as the prompt text", () => {
    const text =
      "In May 2026, DeepSeek founder Liang Wenfeng held a closed-door meeting with the company's investors. He gave a lengthy presentation followed by an extended Q&A session.";
    expect(extractFirstPromptSentence(text)).toBe(
      "In May 2026, DeepSeek founder Liang Wenfeng held a closed-door meeting with the company's investors.",
    );
  });

  it("returns null when unavailable", async () => {
    await expect(createCosyVoice3HFZeroGPUEngine({ available: false })).resolves.toBeNull();
  });

  it("exposes a zero-shot engine without the custom instruct hook", async () => {
    const engine = await createCosyVoice3HFZeroGPUEngine({
      available: true,
      refText:
        "In May 2026, DeepSeek founder Liang Wenfeng held a closed-door meeting with the company's investors. He gave a lengthy presentation followed by an extended Q&A session.",
    });
    expect(engine?.name).toBe("cosyvoice3-hf-zerogpu");
    expect(engine?.instructForScene).toBeUndefined();
    expect(engine?.info).toMatch(/zero-shot 7\.6s clip/);
  });
});
