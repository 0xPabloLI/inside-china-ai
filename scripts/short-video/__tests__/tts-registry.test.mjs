import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// ─── Mock all engine adapter modules ───
// Each factory returns null (unavailable) by default; tests override per-scenario.

vi.mock("../lib/tts/cosyvoice3-kaggle-cuda.mjs", () => ({
  createCosyVoice3KaggleCudaEngine: vi.fn(),
}));

vi.mock("../lib/tts/cosyvoice3-modal-cuda.mjs", () => ({
  createCosyVoice3ModalCudaEngine: vi.fn(),
}));

vi.mock("../lib/tts/cosyvoice3-colab-cuda.mjs", () => ({
  createCosyVoice3ColabCudaEngine: vi.fn(),
}));

vi.mock("../lib/tts/cosyvoice3-hf-zerogpu.mjs", () => ({
  createCosyVoice3HFZeroGPUEngine: vi.fn(),
}));

vi.mock("../lib/tts/cosyvoice3-mlx.mjs", () => ({
  createCosyVoice3MLXEngine: vi.fn(),
}));

vi.mock("../lib/tts/f5-mlx.mjs", () => ({
  createF5MLXEngine: vi.fn(),
}));

vi.mock("../lib/tts/edge-tts.mjs", () => ({
  createEdgeTTSEngine: vi.fn(),
}));

vi.mock("../lib/tts/say.mjs", () => ({
  createSayEngine: vi.fn(),
}));

// Mock post-process to avoid exec calls during registry tests
vi.mock("../lib/tts/post-process.mjs", () => ({
  runWhisperAlignment: vi.fn(),
  postProcessBatch: vi.fn(),
  getAtempo: vi.fn(() => null),
}));

import {
  selectEngine,
  generateTTSWithQueueFallback,
  queueFallbackKeysFor,
} from "../lib/tts/registry.mjs";
import { createCosyVoice3KaggleCudaEngine } from "../lib/tts/cosyvoice3-kaggle-cuda.mjs";
import { createCosyVoice3ModalCudaEngine } from "../lib/tts/cosyvoice3-modal-cuda.mjs";
import { createCosyVoice3ColabCudaEngine } from "../lib/tts/cosyvoice3-colab-cuda.mjs";
import { createCosyVoice3HFZeroGPUEngine } from "../lib/tts/cosyvoice3-hf-zerogpu.mjs";
import { createCosyVoice3MLXEngine } from "../lib/tts/cosyvoice3-mlx.mjs";
import { createF5MLXEngine } from "../lib/tts/f5-mlx.mjs";

import { createEdgeTTSEngine } from "../lib/tts/edge-tts.mjs";
import { createSayEngine } from "../lib/tts/say.mjs";

// ─── Helpers ───

function mockEngine(name, info = name) {
  return { name, info, useSilenceFilter: true, resample: true, generate: vi.fn() };
}

function resetAllMocks() {
  vi.clearAllMocks();
  vi.mocked(createCosyVoice3KaggleCudaEngine).mockResolvedValue(null);
  vi.mocked(createCosyVoice3ModalCudaEngine).mockResolvedValue(null);
  vi.mocked(createCosyVoice3ColabCudaEngine).mockResolvedValue(null);
  vi.mocked(createCosyVoice3HFZeroGPUEngine).mockResolvedValue(null);
  vi.mocked(createCosyVoice3MLXEngine).mockResolvedValue(null);
  vi.mocked(createF5MLXEngine).mockResolvedValue(null);

  vi.mocked(createEdgeTTSEngine).mockResolvedValue(null);
  vi.mocked(createSayEngine).mockResolvedValue(null);
}

// ─── Tests ───

describe("TTS Engine Registry — selectEngine()", () => {
  beforeEach(() => {
    resetAllMocks();
    delete process.env.TTS_ENGINE;
    delete process.env.TTS_ALLOW_LOCAL;
    delete process.env.TTS_ALLOW_TEMPLATE_VOICE;
  });

  afterEach(() => {
    delete process.env.TTS_ENGINE;
    delete process.env.TTS_ALLOW_LOCAL;
    delete process.env.TTS_ALLOW_TEMPLATE_VOICE;
  });

  // S1: Kaggle CUDA available, no TTS_ENGINE set → Uses Kaggle CUDA (default)
  it("S1: selects CosyVoice3-Kaggle-CUDA when available and no TTS_ENGINE env", async () => {
    const kaggle = mockEngine("cosyvoice3-kaggle-cuda", "CosyVoice3-Kaggle-CUDA (default)");
    vi.mocked(createCosyVoice3KaggleCudaEngine).mockResolvedValue(kaggle);

    const engine = await selectEngine();

    expect(engine.name).toBe("cosyvoice3-kaggle-cuda");
    expect(engine).toBe(kaggle);
    expect(createCosyVoice3MLXEngine).not.toHaveBeenCalled();
  });

  // S2: Kaggle CUDA unavailable, Modal CUDA available → Falls back to Modal CUDA
  it("S2: falls back to CosyVoice3-Modal-CUDA when Kaggle CUDA unavailable", async () => {
    vi.mocked(createCosyVoice3KaggleCudaEngine).mockResolvedValue(null);
    const modal = mockEngine("cosyvoice3-modal-cuda", "CosyVoice3-Modal-CUDA (A100)");
    vi.mocked(createCosyVoice3ModalCudaEngine).mockResolvedValue(modal);

    const engine = await selectEngine();

    expect(engine.name).toBe("cosyvoice3-modal-cuda");
    expect(engine).toBe(modal);
    expect(createCosyVoice3MLXEngine).not.toHaveBeenCalled();
  });

  // S2a (2026-12-06): local engines left the automatic chain. MLX exists only
  // on Apple Silicon, so including it made Linux and macOS end on different
  // engines for the same pack. With CUDA unavailable the run fails closed.
  it("S2a: never falls back to CosyVoice3-MLX — local engines are opt-in only", async () => {
    vi.mocked(createCosyVoice3KaggleCudaEngine).mockResolvedValue(null);
    vi.mocked(createCosyVoice3ModalCudaEngine).mockResolvedValue(null);
    vi.mocked(createCosyVoice3MLXEngine).mockResolvedValue(mockEngine("cosyvoice3-mlx"));

    await expect(selectEngine()).rejects.toThrow(/No TTS engine available/);
    expect(createCosyVoice3MLXEngine).not.toHaveBeenCalled();
    expect(createF5MLXEngine).not.toHaveBeenCalled();
  });

  // S2c: Kaggle + Modal + MLX unavailable, F5-MLX available → F5 only with
  // explicit opt-in. A silent fallback is exactly how the 2026-11-22 batch
  // ended up on the local voice.
  // S2c (2026-12-06): even with the local opt-in, F5 stays out of the
  // AUTOMATIC chain. The opt-in governs a forced TTS_ENGINE=f5-mlx (S2c-forced
  // below), not a silent downgrade after the CUDA providers fail.
  it("S2c: TTS_ALLOW_LOCAL=1 does not re-enter the automatic chain", async () => {
    vi.mocked(createCosyVoice3KaggleCudaEngine).mockResolvedValue(null);
    vi.mocked(createCosyVoice3ModalCudaEngine).mockResolvedValue(null);
    vi.mocked(createCosyVoice3MLXEngine).mockResolvedValue(null);
    vi.mocked(createF5MLXEngine).mockResolvedValue(mockEngine("f5-mlx", "F5-TTS-MLX (backup)"));

    process.env.TTS_ALLOW_LOCAL = "1";

    await expect(selectEngine()).rejects.toThrow(/No TTS engine available/);
    expect(createF5MLXEngine).not.toHaveBeenCalled();
  });

  it("S2c-block: refuses F5-MLX without TTS_ALLOW_LOCAL=1", async () => {
    vi.mocked(createF5MLXEngine).mockResolvedValue(mockEngine("f5-mlx", "F5-TTS-MLX (backup)"));
    process.env.TTS_ENGINE = "f5-mlx";

    await expect(selectEngine()).rejects.toThrow(/TTS_LOCAL_BLOCKED/);
  });

  // S2f: edge-tts is a template voice (no cloning). Forcing it used to be
  // accepted silently — that is how ai-pace-pushback shipped on BrianNeural
  // on 2026-12-05 while Kaggle CosyVoice3 was the intended voice.
  it("S2f: refuses a forced edge-tts without TTS_ALLOW_TEMPLATE_VOICE=1", async () => {
    vi.mocked(createEdgeTTSEngine).mockResolvedValue(
      mockEngine("edge-tts", "edge-tts (en-US-BrianNeural)"),
    );
    process.env.TTS_ENGINE = "edge-tts";

    await expect(selectEngine()).rejects.toThrow(/TTS_TEMPLATE_VOICE_BLOCKED/);
  });

  it("S2f-optin: accepts edge-tts when TTS_ALLOW_TEMPLATE_VOICE=1", async () => {
    const edge = mockEngine("edge-tts", "edge-tts (en-US-BrianNeural)");
    vi.mocked(createEdgeTTSEngine).mockResolvedValue(edge);
    process.env.TTS_ENGINE = "edge-tts";
    process.env.TTS_ALLOW_TEMPLATE_VOICE = "1";

    const engine = await selectEngine();

    expect(engine.name).toBe("edge-tts");
    expect(engine).toBe(edge);
  });

  it("S2f-say: refuses a forced say without TTS_ALLOW_TEMPLATE_VOICE=1", async () => {
    vi.mocked(createSayEngine).mockResolvedValue(mockEngine("say", "macOS say"));
    process.env.TTS_ENGINE = "say";

    await expect(selectEngine()).rejects.toThrow(/TTS_TEMPLATE_VOICE_BLOCKED/);
  });

  // S2e: `npu` is no longer an engine name at all. The registry must not even
  // attempt it as a forced engine (the old code called the adapter and logged
  // "Forced engine ... not available" before falling back) — it resolves
  // straight through the priority chain.
  it("S2e: TTS_ENGINE=npu is not a known engine — no forced attempt, priority resolves", async () => {
    vi.mocked(createCosyVoice3KaggleCudaEngine).mockResolvedValue(
      mockEngine("cosyvoice3-kaggle-cuda"),
    );
    const log = vi.spyOn(console, "log").mockImplementation(() => {});

    process.env.TTS_ENGINE = "npu";
    const engine = await selectEngine();

    expect(engine.name).toBe("cosyvoice3-kaggle-cuda");
    expect(log.mock.calls.flat().join(" ")).not.toMatch(/Forced engine/);
    log.mockRestore();
  });

  // S3: TTS_ENGINE=f5-mlx → Uses F5 regardless of priority
  it("S3: uses F5-MLX when TTS_ENGINE=f5-mlx, even if Kaggle CUDA available", async () => {
    vi.mocked(createCosyVoice3KaggleCudaEngine).mockResolvedValue(
      mockEngine("cosyvoice3-kaggle-cuda"),
    );
    vi.mocked(createCosyVoice3MLXEngine).mockResolvedValue(mockEngine("cosyvoice3-mlx"));
    const f5 = mockEngine("f5-mlx", "F5-TTS-MLX (forced)");
    vi.mocked(createF5MLXEngine).mockResolvedValue(f5);

    process.env.TTS_ENGINE = "f5-mlx";
    process.env.TTS_ALLOW_LOCAL = "1";
    const engine = await selectEngine();

    expect(engine.name).toBe("f5-mlx");
    expect(engine).toBe(f5);
    expect(createCosyVoice3KaggleCudaEngine).not.toHaveBeenCalled();
  });

  // S4: No engine available → Throws error with install hints
  it("S4: throws error with install hints when no engine available", async () => {
    await expect(selectEngine()).rejects.toThrow(/No TTS engine available/);
    await expect(selectEngine()).rejects.toThrow(/Kaggle CLI/);
    await expect(selectEngine()).rejects.toThrow(/Modal CLI/);
    await expect(selectEngine()).rejects.toThrow(/Colab ADC/);
    // The hint must not send an operator to engines the chain cannot select.
    await expect(selectEngine()).rejects.toThrow(/TTS_ALLOW_LOCAL=1/);
  });

  // S3b: TTS_ENGINE=edge-tts forces edge-tts even when Kaggle CUDA available.
  // The template-voice ack is the price of forcing it (S2f).
  it("S3b: uses edge-tts when TTS_ENGINE=edge-tts, even if Kaggle CUDA available", async () => {
    vi.mocked(createCosyVoice3KaggleCudaEngine).mockResolvedValue(
      mockEngine("cosyvoice3-kaggle-cuda"),
    );
    vi.mocked(createCosyVoice3MLXEngine).mockResolvedValue(mockEngine("cosyvoice3-mlx"));
    const edge = mockEngine("edge-tts", "edge-tts (Microsoft)");
    vi.mocked(createEdgeTTSEngine).mockResolvedValue(edge);

    process.env.TTS_ENGINE = "edge-tts";
    process.env.TTS_ALLOW_TEMPLATE_VOICE = "1";
    const engine = await selectEngine();

    expect(engine.name).toBe("edge-tts");
    expect(createCosyVoice3KaggleCudaEngine).not.toHaveBeenCalled();
  });

  // S3d: Forced engine unavailable → falls back to the CUDA priority order
  it("S3d: falls back to the CUDA chain when the forced engine is unavailable", async () => {
    vi.mocked(createF5MLXEngine).mockResolvedValue(null);
    const kaggle = mockEngine("cosyvoice3-kaggle-cuda");
    vi.mocked(createCosyVoice3KaggleCudaEngine).mockResolvedValue(kaggle);
    vi.mocked(createCosyVoice3MLXEngine).mockResolvedValue(mockEngine("cosyvoice3-mlx"));

    process.env.TTS_ENGINE = "f5-mlx";
    process.env.TTS_ALLOW_LOCAL = "1";
    const engine = await selectEngine();

    expect(engine.name).toBe("cosyvoice3-kaggle-cuda");
    expect(createF5MLXEngine).toHaveBeenCalled();
    expect(createCosyVoice3KaggleCudaEngine).toHaveBeenCalled();
    expect(createCosyVoice3MLXEngine).not.toHaveBeenCalled();
  });

  // S2b: automatic chain is Kaggle CUDA → Colab CUDA → Modal CUDA, then FAILS
  // CLOSED. Local (mlx/f5) and template (edge/say) engines are manual opt-in
  // only (user rule 2026-12-06) — the loop must never reach them.
  it("S2b: automatic chain stops after the CUDA providers and throws", async () => {
    vi.mocked(createCosyVoice3KaggleCudaEngine).mockResolvedValue(null);
    vi.mocked(createCosyVoice3ModalCudaEngine).mockResolvedValue(null);
    vi.mocked(createCosyVoice3MLXEngine).mockResolvedValue(null);
    vi.mocked(createF5MLXEngine).mockResolvedValue(null);

    vi.mocked(createEdgeTTSEngine).mockResolvedValue(mockEngine("edge-tts", "edge"));
    vi.mocked(createSayEngine).mockResolvedValue(mockEngine("say", "macOS say"));

    await expect(selectEngine()).rejects.toThrow(/No TTS engine available/);

    expect(createCosyVoice3KaggleCudaEngine).toHaveBeenCalled();
    expect(createCosyVoice3ModalCudaEngine).toHaveBeenCalled();
    // Manual-only engines stay out of the automatic fallback loop.
    expect(createCosyVoice3MLXEngine).not.toHaveBeenCalled();
    expect(createF5MLXEngine).not.toHaveBeenCalled();

    expect(createEdgeTTSEngine).not.toHaveBeenCalled();
    expect(createSayEngine).not.toHaveBeenCalled();
  });
});

describe("TTS queue fallback", () => {
  const queueTimeout = () =>
    Object.assign(new Error("Kaggle kernel waiting for 8m — exceeded queue timeout"), {
      code: "TTS_QUEUE_TIMEOUT",
      queueFallback: true,
    });

  it("switches Kaggle → Colab on a QUEUED timeout", async () => {
    const calls = [];
    const kaggle = mockEngine("cosyvoice3-kaggle-cuda");
    const colab = mockEngine("cosyvoice3-colab-cuda");
    const generate = vi.fn(async (_scenes, _dir, engine) => {
      calls.push(engine.name);
      if (engine.name === "cosyvoice3-kaggle-cuda") throw queueTimeout();
      return [{ sceneId: 1, audioPath: "colab.wav" }];
    });
    const factories = {
      "cosyvoice3-colab-cuda": vi.fn(async () => colab),
      "cosyvoice3-modal-cuda": vi.fn(async () => mockEngine("cosyvoice3-modal-cuda")),
    };

    const result = await generateTTSWithQueueFallback(
      [],
      "/tmp/out",
      kaggle,
      {},
      {
        generate,
        factories,
        env: { TTS_QUEUE_FALLBACK: "1" },
      },
    );

    expect(calls).toEqual(["cosyvoice3-kaggle-cuda", "cosyvoice3-colab-cuda"]);
    expect(factories["cosyvoice3-modal-cuda"]).not.toHaveBeenCalled();
    expect(result[0].audioPath).toBe("colab.wav");
  });

  it("tries Modal if Colab is unavailable", async () => {
    const calls = [];
    const modal = mockEngine("cosyvoice3-modal-cuda");
    const generate = vi.fn(async (_scenes, _dir, engine) => {
      calls.push(engine.name);
      if (engine.name === "cosyvoice3-kaggle-cuda") throw queueTimeout();
      return [{ sceneId: 1, audioPath: "modal.wav" }];
    });

    const result = await generateTTSWithQueueFallback(
      [],
      "/tmp/out",
      mockEngine("cosyvoice3-kaggle-cuda"),
      {},
      {
        generate,
        factories: {
          "cosyvoice3-colab-cuda": vi.fn(async () => null),
          "cosyvoice3-modal-cuda": vi.fn(async () => modal),
        },
        env: { TTS_QUEUE_FALLBACK: "1" },
      },
    );

    expect(calls).toEqual(["cosyvoice3-kaggle-cuda", "cosyvoice3-modal-cuda"]);
    expect(result[0].audioPath).toBe("modal.wav");
  });

  it("tries Modal when Colab fails on expired ADC credentials", async () => {
    const calls = [];
    const modal = mockEngine("cosyvoice3-modal-cuda");
    const generate = vi.fn(async (_scenes, _dir, engine) => {
      calls.push(engine.name);
      if (engine.name === "cosyvoice3-kaggle-cuda") throw queueTimeout();
      if (engine.name === "cosyvoice3-colab-cuda") {
        throw new Error(
          "Colab run failed (T4): No valid default credentials found. To authenticate, run: gcloud auth application-default login",
        );
      }
      return [{ sceneId: 1, audioPath: "modal.wav" }];
    });

    const result = await generateTTSWithQueueFallback(
      [],
      "/tmp/out",
      mockEngine("cosyvoice3-kaggle-cuda"),
      {},
      {
        generate,
        factories: {
          "cosyvoice3-colab-cuda": vi.fn(async () => mockEngine("cosyvoice3-colab-cuda")),
          "cosyvoice3-modal-cuda": vi.fn(async () => modal),
        },
        env: { TTS_QUEUE_FALLBACK: "1" },
      },
    );

    expect(calls).toEqual([
      "cosyvoice3-kaggle-cuda",
      "cosyvoice3-colab-cuda",
      "cosyvoice3-modal-cuda",
    ]);
    expect(result[0].audioPath).toBe("modal.wav");
  });

  it("does not fall back when TTS_QUEUE_FALLBACK=0", async () => {
    const generate = vi.fn(async () => {
      throw queueTimeout();
    });
    const factories = {
      "cosyvoice3-colab-cuda": vi.fn(async () => mockEngine("cosyvoice3-colab-cuda")),
    };

    await expect(
      generateTTSWithQueueFallback(
        [],
        "/tmp/out",
        mockEngine("cosyvoice3-kaggle-cuda"),
        {},
        {
          generate,
          factories,
          env: { TTS_QUEUE_FALLBACK: "0" },
        },
      ),
    ).rejects.toThrow(/exceeded queue timeout/);
    expect(factories["cosyvoice3-colab-cuda"]).not.toHaveBeenCalled();
  });

  it("does not fall back on a non-queue failure", async () => {
    const generate = vi.fn(async () => {
      throw new Error("TTS_ACOUSTIC_HARD_BLOCK");
    });
    const factories = {
      "cosyvoice3-colab-cuda": vi.fn(async () => mockEngine("cosyvoice3-colab-cuda")),
    };

    await expect(
      generateTTSWithQueueFallback(
        [],
        "/tmp/out",
        mockEngine("cosyvoice3-kaggle-cuda"),
        {},
        {
          generate,
          factories,
          env: { TTS_QUEUE_FALLBACK: "1" },
        },
      ),
    ).rejects.toThrow(/TTS_ACOUSTIC_HARD_BLOCK/);
    expect(factories["cosyvoice3-colab-cuda"]).not.toHaveBeenCalled();
  });

  it("advances past Colab Unauthorized to the next CUDA provider", async () => {
    const modal = mockEngine("cosyvoice3-modal-cuda");
    const generate = vi.fn(async (_scenes, _out, engine) => {
      if (engine.name === "cosyvoice3-kaggle-cuda") throw queueTimeout();
      if (engine.name === "cosyvoice3-colab-cuda") {
        throw new Error(
          "ColabRequestError: Failed to issue request GET https://colab.research.google.com/tun/m/assign: Unauthorized",
        );
      }
      return [{ sceneId: 1, audioPath: "modal.wav" }];
    });
    const calls = [];
    const wrap = (name, engine) => ({
      ...engine,
      generate: vi.fn(async (scenes, out) => {
        calls.push(name);
        return generate(scenes, out, engine);
      }),
    });
    const kaggle = wrap("cosyvoice3-kaggle-cuda", mockEngine("cosyvoice3-kaggle-cuda"));
    const result = await generateTTSWithQueueFallback(
      [],
      "/tmp/out",
      kaggle,
      {},
      {
        generate: async (scenes, out, engine) => engine.generate(scenes, out),
        factories: {
          "cosyvoice3-colab-cuda": vi.fn(async () =>
            wrap("cosyvoice3-colab-cuda", mockEngine("cosyvoice3-colab-cuda")),
          ),
          "cosyvoice3-hf-zerogpu": vi.fn(async () => null),
          "cosyvoice3-modal-cuda": vi.fn(async () => wrap("cosyvoice3-modal-cuda", modal)),
        },
        env: { TTS_QUEUE_FALLBACK: "1" },
      },
    );
    expect(calls).toEqual([
      "cosyvoice3-kaggle-cuda",
      "cosyvoice3-colab-cuda",
      "cosyvoice3-modal-cuda",
    ]);
    expect(result[0].audioPath).toBe("modal.wav");
  });

  it("falls back from HF ZeroGPU to Modal when the Space is unavailable", async () => {
    const modal = mockEngine("cosyvoice3-modal-cuda");
    const generate = vi.fn(async (_scenes, _out, engine) => {
      if (engine.name === "cosyvoice3-hf-zerogpu") {
        const err = new Error("HF ZeroGPU Space call failed: quota exceeded");
        err.code = "TTS_PROVIDER_UNAVAILABLE";
        throw err;
      }
      return [{ sceneId: 1, audioPath: "modal.wav" }];
    });
    const calls = [];
    const result = await generateTTSWithQueueFallback(
      [],
      "/tmp/out",
      mockEngine("cosyvoice3-hf-zerogpu"),
      {},
      {
        generate: async (scenes, out, engine) => {
          calls.push(engine.name);
          return generate(scenes, out, engine);
        },
        factories: { "cosyvoice3-modal-cuda": vi.fn(async () => modal) },
        env: { TTS_QUEUE_FALLBACK: "1" },
      },
    );
    expect(calls).toEqual(["cosyvoice3-hf-zerogpu", "cosyvoice3-modal-cuda"]);
    expect(result[0].audioPath).toBe("modal.wav");
  });

  it("maps only CUDA providers as queue fallbacks", () => {
    expect(queueFallbackKeysFor("cosyvoice3-kaggle-cuda")).toEqual([
      "cosyvoice3-colab-cuda",
      "cosyvoice3-hf-zerogpu",
      "cosyvoice3-modal-cuda",
    ]);
    expect(queueFallbackKeysFor("cosyvoice3-colab-cuda")).toEqual([
      "cosyvoice3-hf-zerogpu",
      "cosyvoice3-modal-cuda",
    ]);
    expect(queueFallbackKeysFor("cosyvoice3-hf-zerogpu")).toEqual(["cosyvoice3-modal-cuda"]);
    expect(queueFallbackKeysFor("f5-mlx")).toEqual([]);
  });
});
