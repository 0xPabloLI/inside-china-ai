# DeepSeek risk policy — source notes

Package: `scripts/short-video/content/deepseek-risk-policy/`
Video: `DeepSeek's New Open-Weight Gate: L1, L2, L3`
Captured: 2026-12-04

## What the policy says

DeepSeek published a **DeepSeek AI Systemic Risk Management Policy Summary** dated December 2026. It is a release framework, not a model launch.

- **L1**: below the strongest open-weight reference model. DeepSeek may launch the service and publish the weights.
- **L2**: at or above the strongest open-weight reference, but below the global frontier. Requires red-line analysis, strict mitigation, and explicit approval. For Channel A (open-weight release), DeepSeek also requires safeguard-removed evaluation and considers staged release.
- **L3**: at or above the global frontier. Requires red-line analysis. DeepSeek may not publish weights unless it has an internally documented safety margin.
- **Four risk domains**: cyber offense, chemical/biological risk, harmful manipulation, loss of control.
- **Two channels**: Channel A is open-weight release (currently MIT); Channel B is the web/API service. All models proposed for open release are evaluated after service-layer guardrails are removed.
- **AI Technology Ethics Committee**: at least seven members. Open-weight releases at L2 and above require committee approval.
- DeepSeek says it remains committed to open weights; the policy is not a blanket closure. It has not published which current or future models sit in which tier. Already-published MIT weights remain available.

Sources:
- Official transparency center: `https://www.deepseek.com/en/transparency` (lists model cards and technical reports; no direct policy link at capture time)
- Official policy PDF URL: `https://fe-static.deepseek.com/chat/transparency/b1175a43248a48eecf814aea5f31a97ee12a229b3f11fc782d68e3d89424752e.pdf`
  - At capture, `curl` returned HTTP 404 / `NoSuchKey`; the text was read through the cached `web_fetch` result. Do not present this URL as a live downloadable PDF without rechecking.
- Reuters via AOL: `https://www.aol.com/articles/chinas-deepseek-sets-limits-open-152118000.html`
- Bloomberg: `https://www.bloomberg.com/news/articles/2026-12-03/deepseek-may-limit-open-source-releases-citing-safety-issues`
- C114: `https://www.c114pro.com/ainews/220620.html`
- PYMNTS: `https://www.pymnts.com/news/artificial-intelligence/2026/deepseek-may-halt-open-weight-release-of-frontier-models-over-cyber-risks/`

## Visual assets

- `assets/deepseek-logo.jpg` — DeepSeek brand mark (1280×720), from official site / press image. Used as the company mark, not as a policy document.
- `assets/deepseek-gates-wide.jpg` / `.mp4` — generated illustration, 2026-12-04. A conceptual three-gate data-center corridor mapping to L1/L2/L3. **Not** a DeepSeek facility.
- `assets/deepseek-risk-map.jpg` — generated illustration, four-node risk map. **Not** a DeepSeek document.
- `assets/deepseek-gate-amber.jpg` — generated illustration, L2 checkpoint. **Not** a DeepSeek facility.
- `assets/deepseek-vault.jpg` — generated illustration, L3 sealed vault. **Not** a DeepSeek facility.

No official DeepSeek policy video or animation was found on `deepseek.com` or the transparency page; the official PDF was not downloadable at capture. The film therefore uses native type for every policy claim and generated illustrations only as visual metaphor. It does not fabricate a document screenshot.

## Fact discipline

- Do not say DeepSeek is closing all open weights. The policy keeps open weights and adds gates.
- Do not assign a specific current model to L2 or L3; DeepSeek has not published those tier assignments.
- L3 is a release tier for models at or above the global frontier, not a claim that DeepSeek currently has one.
- The hook's “gate” is a metaphor for the policy; the generated gates are illustration.
