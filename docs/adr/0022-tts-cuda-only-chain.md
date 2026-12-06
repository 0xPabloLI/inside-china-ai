# 0022 — The automatic TTS chain is CUDA-only

- Status: Accepted (2026-12-06)
- Supersedes: the engine-priority decision in ADR-0019

## Context

ADR-0019 set the automatic order to Kaggle CUDA → Modal CUDA → CosyVoice3-MLX →
F5-TTS-MLX. MLX runs only on Apple Silicon, so on Linux the chain ended two rungs
earlier than on macOS. On 2026-12-05 `ai-pace-pushback` shipped on `edge-tts`
because the only fast way out of a long Kaggle queue on Linux was a template
voice; the same hole on macOS ends on F5 or `say`. Same pack, different narrator
depending on the host — and no gate could see it, because every engine in the
chain was "allowed".

## Decision

1. `PRIORITY` is exactly `cosyvoice3-kaggle-cuda → cosyvoice3-colab-cuda →
cosyvoice3-modal-cuda`.
2. When none of the three is reachable, `selectEngine()` fails closed. It never
   downgrades on its own.
3. Every other engine — `cosyvoice3-mlx`, `f5-mlx`, `edge-tts`, `say` — is an
   explicit `TTS_ENGINE` opt-in and keeps its guard: F5 needs
   `TTS_ALLOW_LOCAL=1`, edge-tts / say need `TTS_ALLOW_TEMPLATE_VOICE=1`.

## Consequences

- macOS and Linux select the same engine in the same order and fail the same way.
- MLX/F5 no longer rescue an offline run; a run with no GPU provider fails before
  spending on render, which is the intended trade (a failed run can be retried, a
  published template voice cannot be recalled).
- The local rescue path inside a `cosyvoice3-mlx` run is unchanged: it only fires
  when the main engine is already MLX, so it can never downgrade a CUDA run.
