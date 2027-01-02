# Changelog

## [3.1.2](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v3.1.1...tanstack_start_ts-v3.1.2) (2027-01-02)


### Bug Fixes

* **tts:** pass per-scene speed through Modal CUDA manifest ([#84](https://github.com/0xPabloLI/inside-china-ai/issues/84)) ([d4d27f2](https://github.com/0xPabloLI/inside-china-ai/commit/d4d27f2b20a2f1e93ccedcbd1f58a7353d074b5c))

## [3.1.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v3.1.0...tanstack_start_ts-v3.1.1) (2027-01-01)


### Bug Fixes

* **short-video:** codify Trend failure recovery and preflight fit ([#79](https://github.com/0xPabloLI/inside-china-ai/issues/79)) ([b5341c7](https://github.com/0xPabloLI/inside-china-ai/commit/b5341c70f8e27da045a85e9426b33555f8ca8875))
* **short-video:** sync trend source issues to Linear ([#81](https://github.com/0xPabloLI/inside-china-ai/issues/81)) ([b343068](https://github.com/0xPabloLI/inside-china-ai/commit/b343068eca8646aa7ef43e9897dbe15a80043463))

## [3.1.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v3.0.1...tanstack_start_ts-v3.1.0) (2026-12-27)


### Features

* **short-video:** detached production queue and default cloud TTS rule ([e359e9c](https://github.com/0xPabloLI/inside-china-ai/commit/e359e9c43af71e62a2ab36a3a6867b43b0ab59f7))
* **short-video:** on-demand Colima, content-shape length tier, audible source audio ([ee26e0f](https://github.com/0xPabloLI/inside-china-ai/commit/ee26e0f817a1f6b5d118eedc142a9d646e3b5bd3))
* **tts:** wait full Kaggle queue, add HF ZeroGPU fallback, drop Lightning AI ([864f850](https://github.com/0xPabloLI/inside-china-ai/commit/864f8506ef2320a0fb3f4194e85df139d1123502))


### Bug Fixes

* **deps:** update minor and patch updates ([#28](https://github.com/0xPabloLI/inside-china-ai/issues/28)) ([1f8ac9e](https://github.com/0xPabloLI/inside-china-ai/commit/1f8ac9e289dc5704ea1ea2343612610c5f1feb1c))
* **deps:** update typescript to ^7.0.0 ([#73](https://github.com/0xPabloLI/inside-china-ai/issues/73)) ([02f9ef8](https://github.com/0xPabloLI/inside-china-ai/commit/02f9ef8b3c249b8a057b7066bfa5901b9d1915b6))
* **searxng:** retry colima start in launchd session when agent shell lacks VM entitlement ([9f3316a](https://github.com/0xPabloLI/inside-china-ai/commit/9f3316adc762d9d4e5f699bc424dcc16ccdb3ce1))
* **short-video:** cap single-point at 54 words and gate measured duration ([#71](https://github.com/0xPabloLI/inside-china-ai/issues/71)) ([6efe44e](https://github.com/0xPabloLI/inside-china-ai/commit/6efe44e9c092bb153bff37e0c11c4f57430015f1))
* **short-video:** close acronym full-name gate loopholes ([94bc0b5](https://github.com/0xPabloLI/inside-china-ai/commit/94bc0b5cbb957b9dfcf55c01b9241deb8c7fd531))
* **short-video:** close acronym full-name gate loopholes ([fa2921d](https://github.com/0xPabloLI/inside-china-ai/commit/fa2921d7c284ed8f443c331e74e5c6920f1149f3))
* **short-video:** enforce declared official acronym expansions ([17fecc7](https://github.com/0xPabloLI/inside-china-ai/commit/17fecc7d75a74cfb9b313d9502e43ef5e807d203))
* **short-video:** enforce declared official acronym expansions ([ff1e09d](https://github.com/0xPabloLI/inside-china-ai/commit/ff1e09ddd07dfd785e088708102af4ddfac1f007))
* **short-video:** spell out CNNIC in cnnic-ai-adoption ([1457f67](https://github.com/0xPabloLI/inside-china-ai/commit/1457f67fc54abd687f1d07eb78670fc86b274e4b))
* **short-video:** spell out CNNIC in cnnic-ai-adoption ([b761766](https://github.com/0xPabloLI/inside-china-ai/commit/b76176656c5628c4aec91e22dd2b00ee20a6ae55))
* **short-video:** unexport internal ACRONYM_FULL_NAME_SINCE constant ([#29](https://github.com/0xPabloLI/inside-china-ai/issues/29)) ([878b9bc](https://github.com/0xPabloLI/inside-china-ai/commit/878b9bc0c47a05c52b34d87c98e1f3fbfe2e92d5))
* **tts:** restore Colab proxy and Modal CLI fallback discovery ([62355b6](https://github.com/0xPabloLI/inside-china-ai/commit/62355b6f6ee9b3b1c48a3102b67c2d0184a9a817))

## [3.0.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v3.0.0...tanstack_start_ts-v3.0.1) (2026-12-20)


### Bug Fixes

* **short-video:** enforce source-audio gate and probe video downloads ([#10](https://github.com/0xPabloLI/inside-china-ai/issues/10)) ([d89f027](https://github.com/0xPabloLI/inside-china-ai/commit/d89f027df5a0deffbeabd9ade11c19b219f5bd64))

## [3.0.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v2.15.1...tanstack_start_ts-v3.0.0) (2026-12-19)


### ⚠ BREAKING CHANGES

* **short-video:** drop the title field from publish packages

### Features

* **assets:** add company b-roll library and AgiBot research ([e5a6d85](https://github.com/0xPabloLI/inside-china-ai/commit/e5a6d85702c8ff9b8bdd4a36658799b94a245a70))
* **blender:** text_sting template defaults + golden-frame self-check ([#1905](https://github.com/0xPabloLI/inside-china-ai/issues/1905)) ([19e87b2](https://github.com/0xPabloLI/inside-china-ai/commit/19e87b254306f97c99bbcdf19cc36be51aaef3a7))
* **ci:** upgrade Node baseline to 26 and pin poll handoff clock ([#1548](https://github.com/0xPabloLI/inside-china-ai/issues/1548)) ([5015f35](https://github.com/0xPabloLI/inside-china-ai/commit/5015f359acfcb741824cff37787a300b36bd17c0))
* **content:** add four packs and media-first rewrites ([#1579](https://github.com/0xPabloLI/inside-china-ai/issues/1579)) ([2d91e23](https://github.com/0xPabloLI/inside-china-ai/commit/2d91e23784b4d7025c31b9825a1afb3719334f60))
* **content:** add shared de-AI gate and writing skill ([#1729](https://github.com/0xPabloLI/inside-china-ai/issues/1729)) ([7254b9c](https://github.com/0xPabloLI/inside-china-ai/commit/7254b9cf24eec437e20c5e33839804f2d00cea4c))
* **content:** media-first + native audio windows for the two legacy packs ([#1524](https://github.com/0xPabloLI/inside-china-ai/issues/1524) [#1525](https://github.com/0xPabloLI/inside-china-ai/issues/1525)) ([#1558](https://github.com/0xPabloLI/inside-china-ai/issues/1558)) ([4f39e01](https://github.com/0xPabloLI/inside-china-ai/commit/4f39e0199cf3621a6683a942f946e4fe6d9f6302))
* **evidence:** capture English text-layer translations for screenshots ([ae462c9](https://github.com/0xPabloLI/inside-china-ai/commit/ae462c9b812bcd2ccb50608713c1ee97b591e494))
* **microdrama:** 7-panel wall + 14-cut 47s cut ([#1771](https://github.com/0xPabloLI/inside-china-ai/issues/1771)) ([#1789](https://github.com/0xPabloLI/inside-china-ai/issues/1789)) ([8b23f58](https://github.com/0xPabloLI/inside-china-ai/commit/8b23f58cc1dd5936e0e2b2067869d75a3c12ce3c))
* **notify:** push caption + hashtags to Feishu bot after verify ([#1530](https://github.com/0xPabloLI/inside-china-ai/issues/1530)) ([6d3bc2a](https://github.com/0xPabloLI/inside-china-ai/commit/6d3bc2a07b4a04a3fa2d0745cadaf7b54877821f))
* **notify:** split run summary and paste-ready caption into two messages ([#1530](https://github.com/0xPabloLI/inside-china-ai/issues/1530)) ([3f9ddd8](https://github.com/0xPabloLI/inside-china-ai/commit/3f9ddd83af5f0621517ee07f69020c1d0e032225))
* **qc:** gate whole-cut near-black ratio in post-render verify ([#1796](https://github.com/0xPabloLI/inside-china-ai/issues/1796)) ([#1802](https://github.com/0xPabloLI/inside-china-ai/issues/1802)) ([5c2b8b5](https://github.com/0xPabloLI/inside-china-ai/commit/5c2b8b5a2487b3b29ae82846c19301badca629a6))
* **remotion:** register ProRes decoder and verify all three transparent carriers ([#1852](https://github.com/0xPabloLI/inside-china-ai/issues/1852)) ([#1894](https://github.com/0xPabloLI/inside-china-ai/issues/1894)) ([d74a68a](https://github.com/0xPabloLI/inside-china-ai/commit/d74a68a331bb2a667d9eeaea6458f11060e92bbe))
* **render:** incremental Remotion renders by dirty scene ([#228](https://github.com/0xPabloLI/inside-china-ai/issues/228) ③) ([#1523](https://github.com/0xPabloLI/inside-china-ai/issues/1523)) ([c6ad0b2](https://github.com/0xPabloLI/inside-china-ai/commit/c6ad0b2efb3c5d37778cbcb7d83bdd8f93d14ce3))
* **scripts:** audit and reclaim stale session worktrees ([#1822](https://github.com/0xPabloLI/inside-china-ai/issues/1822)) ([#1831](https://github.com/0xPabloLI/inside-china-ai/issues/1831)) ([0a9e615](https://github.com/0xPabloLI/inside-china-ai/commit/0a9e615b8114f99df737122109bef010437c22ff))
* **security:** add fail-closed privacy gate ([#1906](https://github.com/0xPabloLI/inside-china-ai/issues/1906)) ([8b92b86](https://github.com/0xPabloLI/inside-china-ai/commit/8b92b865a9b76cbab0f896c892515b8340e2e646))
* **short-video:** [#1528](https://github.com/0xPabloLI/inside-china-ai/issues/1528) R1+R2 —— tts-only 自包含 run + 单内核跨包 TTS 批量 ([#1565](https://github.com/0xPabloLI/inside-china-ai/issues/1565)) ([84617c3](https://github.com/0xPabloLI/inside-china-ai/commit/84617c39d34d151ed8a6ae2f6b4a46fcabaa1497))
* **short-video:** [#1562](https://github.com/0xPabloLI/inside-china-ai/issues/1562) 成片通知三态 review/auto/off + --approve 补推 ([#1569](https://github.com/0xPabloLI/inside-china-ai/issues/1569)) ([b66e21b](https://github.com/0xPabloLI/inside-china-ai/commit/b66e21b35aedb542ca5229a030c758045f8cab03))
* **short-video:** 2C-2 detector regression + flat-background review band ([#1711](https://github.com/0xPabloLI/inside-china-ai/issues/1711)) ([#1745](https://github.com/0xPabloLI/inside-china-ai/issues/1745)) ([56766d1](https://github.com/0xPabloLI/inside-china-ai/commit/56766d1f57abf5d2148d3ab99ecc55249c4f71db))
* **short-video:** 2C-5 vertical text audit + 42-clip OCR backfill ([#1711](https://github.com/0xPabloLI/inside-china-ai/issues/1711)) ([#1747](https://github.com/0xPabloLI/inside-china-ai/issues/1747)) ([8f03b67](https://github.com/0xPabloLI/inside-china-ai/commit/8f03b672e4c3cdc782a5ed689aebeb63b52949e9))
* **short-video:** add 20–28s single-point news cut tier ([#1879](https://github.com/0xPabloLI/inside-china-ai/issues/1879)) ([#1886](https://github.com/0xPabloLI/inside-china-ai/issues/1886)) ([a810ee7](https://github.com/0xPabloLI/inside-china-ai/commit/a810ee70c1a9804426e505d4108bd7bc9e671a41))
* **short-video:** add asset-order advisory and open CapCut with its demo ([#1621](https://github.com/0xPabloLI/inside-china-ai/issues/1621)) ([#1622](https://github.com/0xPabloLI/inside-china-ai/issues/1622)) ([2488fd6](https://github.com/0xPabloLI/inside-china-ai/commit/2488fd6da0c95ddb1fc75acae57422e37b326c60))
* **short-video:** add authoring-time motion binding check ([#1904](https://github.com/0xPabloLI/inside-china-ai/issues/1904)) ([f8c9ef2](https://github.com/0xPabloLI/inside-china-ai/commit/f8c9ef223aed1971a9bb3fcd9620e139594fb59f))
* **short-video:** add blender as a deterministic mediaStrategy ([#1852](https://github.com/0xPabloLI/inside-china-ai/issues/1852)) ([2529a7d](https://github.com/0xPabloLI/inside-china-ai/commit/2529a7d74a26e0746b7a2876d1fe8c70fc47933d))
* **short-video:** add hook visual priority editorial check ([#1542](https://github.com/0xPabloLI/inside-china-ai/issues/1542)) ([#1544](https://github.com/0xPabloLI/inside-china-ai/issues/1544)) ([7ded198](https://github.com/0xPabloLI/inside-china-ai/commit/7ded198b25aee996950649ee0f9150c50ecdbb75))
* **short-video:** add per-stage sourcing timing probe ([#1627](https://github.com/0xPabloLI/inside-china-ai/issues/1627) T1) ([#1640](https://github.com/0xPabloLI/inside-china-ai/issues/1640)) ([76061ab](https://github.com/0xPabloLI/inside-china-ai/commit/76061ab33478b39fdb518c043bebc639702e33c7))
* **short-video:** add SenseNova Realita content package ([a6b704e](https://github.com/0xPabloLI/inside-china-ai/commit/a6b704ee408b0409cfb50d1fdd3493433c00acad))
* **short-video:** add SenseNova Realita content package ([8fb0e48](https://github.com/0xPabloLI/inside-china-ai/commit/8fb0e48b7e0333df86396f5eca720b4070a84dd9))
* **short-video:** add tag pool, video-fit gate and three TikTok packages ([b394f48](https://github.com/0xPabloLI/inside-china-ai/commit/b394f482aee44b7ef96bb471caa2c8b3f5656764))
* **short-video:** add text-safe media placement contract ([#1757](https://github.com/0xPabloLI/inside-china-ai/issues/1757)) ([b341a07](https://github.com/0xPabloLI/inside-china-ai/commit/b341a07c80e5f8f5aaaec7a68aebaaa21fbaab56))
* **short-video:** add underline legibility evidence and blind-review kit ([#733](https://github.com/0xPabloLI/inside-china-ai/issues/733) S2) ([#1506](https://github.com/0xPabloLI/inside-china-ai/issues/1506)) ([d9ab0c9](https://github.com/0xPabloLI/inside-china-ai/commit/d9ab0c91e9742dcde8c8ca52c992ac94efba6254))
* **short-video:** auto-file GitHub issues for trend source degradations ([#1899](https://github.com/0xPabloLI/inside-china-ai/issues/1899)) ([630d4d0](https://github.com/0xPabloLI/inside-china-ai/commit/630d4d088a8c0a64aa90d1cdbd869fa75674f36a))
* **short-video:** backfill seven vertical cohorts + news-entity coverage matrix ([#1711](https://github.com/0xPabloLI/inside-china-ai/issues/1711)) ([#1743](https://github.com/0xPabloLI/inside-china-ai/issues/1743)) ([c64f2ed](https://github.com/0xPabloLI/inside-china-ai/commit/c64f2ed4029a6b832ea517037c7fea13820964c0))
* **short-video:** blender as a deterministic mediaStrategy ([28e1061](https://github.com/0xPabloLI/inside-china-ai/commit/28e10614581120a0a03fa0f12674f5e3f3a5529a))
* **short-video:** blind-review video pairs and highlight pre-registration ([#1644](https://github.com/0xPabloLI/inside-china-ai/issues/1644)) ([fbdc808](https://github.com/0xPabloLI/inside-china-ai/commit/fbdc808d7e38bf884452266fd33490d799fcc040))
* **short-video:** bound sourcing concurrency for yt-dlp search and downloads ([#1627](https://github.com/0xPabloLI/inside-china-ai/issues/1627) T2) ([#1646](https://github.com/0xPabloLI/inside-china-ai/issues/1646)) ([ac1fdf9](https://github.com/0xPabloLI/inside-china-ai/commit/ac1fdf9bfcdc919cc7f4d0cfee21c33d33d628c2))
* **short-video:** census the three advisory layout gates over every pack ([#1730](https://github.com/0xPabloLI/inside-china-ai/issues/1730)) ([00d51cc](https://github.com/0xPabloLI/inside-china-ai/commit/00d51cc27b1fb1b387ab762a08c003cd22e4b122))
* **short-video:** default to 30-40s cuts and publish local main backlog ([f9d2a0c](https://github.com/0xPabloLI/inside-china-ai/commit/f9d2a0c8f693c7a0a917e430cb8cbbcdb41ab327))
* **short-video:** default to 30-40s cuts and publish local main backlog ([#1717](https://github.com/0xPabloLI/inside-china-ai/issues/1717)) ([f9d2a0c](https://github.com/0xPabloLI/inside-china-ai/commit/f9d2a0c8f693c7a0a917e430cb8cbbcdb41ab327))
* **short-video:** default to 30-40s cuts, require a reason for longer plans ([d0377ab](https://github.com/0xPabloLI/inside-china-ai/commit/d0377aba661e5eda700ed6aaab5660bf062ed0c8))
* **short-video:** dry-run beat to highlight derivation ([#733](https://github.com/0xPabloLI/inside-china-ai/issues/733) S2) ([#1499](https://github.com/0xPabloLI/inside-china-ai/issues/1499)) ([96f8824](https://github.com/0xPabloLI/inside-china-ai/commit/96f8824889c377e7c5f911d9b95d82290166b435))
* **short-video:** enforce USD-only captions and auto-deliver to Feishu ([9c842bd](https://github.com/0xPabloLI/inside-china-ai/commit/9c842bdb121eecf8fa9c151b921cde60ca1824e0))
* **short-video:** evidence clips keep their own sound by default ([#1560](https://github.com/0xPabloLI/inside-china-ai/issues/1560)) ([#1576](https://github.com/0xPabloLI/inside-china-ai/issues/1576)) ([f3b4ae5](https://github.com/0xPabloLI/inside-china-ai/commit/f3b4ae56c0121dc0392d639bfeb33927e7485496))
* **short-video:** explicit write-back for beat highlight ([#733](https://github.com/0xPabloLI/inside-china-ai/issues/733) S2) ([#1503](https://github.com/0xPabloLI/inside-china-ai/issues/1503)) ([1f9c90d](https://github.com/0xPabloLI/inside-china-ai/commit/1f9c90d7858eaea2508fbc2f457f4e17784474ce))
* **short-video:** fail preflight when an acronym has no full name ([#1882](https://github.com/0xPabloLI/inside-china-ai/issues/1882)) ([0ab1268](https://github.com/0xPabloLI/inside-china-ai/commit/0ab12688776c3d96e57479fd70f80fa8c204f74e))
* **short-video:** fail-closed audio policy gate ([#1555](https://github.com/0xPabloLI/inside-china-ai/issues/1555)) ([#1556](https://github.com/0xPabloLI/inside-china-ai/issues/1556)) ([38d72e2](https://github.com/0xPabloLI/inside-china-ai/commit/38d72e2c763d0c1f9fd3aa98fd0739adc7bd19f0))
* **short-video:** full-width media-led hook band ([#1559](https://github.com/0xPabloLI/inside-china-ai/issues/1559)) ([#1573](https://github.com/0xPabloLI/inside-china-ai/issues/1573)) ([5b05d3b](https://github.com/0xPabloLI/inside-china-ai/commit/5b05d3b011cc403b33c0d6f89e2e09a4fcd130a6))
* **short-video:** gate asset reuse and drop hearing footage from Nvidia pack ([aaa1216](https://github.com/0xPabloLI/inside-china-ai/commit/aaa12169de598cbc541fda455826f4ab47f2eaa2))
* **short-video:** gate delivery on rendered subtitle pixels ([#1782](https://github.com/0xPabloLI/inside-china-ai/issues/1782)) ([#1797](https://github.com/0xPabloLI/inside-china-ai/issues/1797)) ([2b26ea0](https://github.com/0xPabloLI/inside-china-ai/commit/2b26ea07a2afe06350d09e41236ae223639ed271))
* **short-video:** gate line↔shot semantic alignment ([#1812](https://github.com/0xPabloLI/inside-china-ai/issues/1812)) ([#1813](https://github.com/0xPabloLI/inside-china-ai/issues/1813)) ([4cf4831](https://github.com/0xPabloLI/inside-china-ai/commit/4cf4831f66368992ebd58b61997453e03fd041a2))
* **short-video:** gate manual cross-content asset reuse ([2164795](https://github.com/0xPabloLI/inside-china-ai/commit/2164795c158224c7182862626ece26e668a18dc4))
* **short-video:** gate stills-only packs on an official channel sweep ([#1865](https://github.com/0xPabloLI/inside-china-ai/issues/1865)) ([02d188b](https://github.com/0xPabloLI/inside-china-ai/commit/02d188bc30a7a979bf8e8981b8ed7ac7a677b3d5))
* **short-video:** highlight-cut recipe and 35-45s planner ([#1626](https://github.com/0xPabloLI/inside-china-ai/issues/1626)) ([#1635](https://github.com/0xPabloLI/inside-china-ai/issues/1635)) ([8c74c82](https://github.com/0xPabloLI/inside-china-ai/commit/8c74c8270ec805850335b738f746ba1b0d4a2f69))
* **short-video:** hook take audition — sample N takes, rank by measurement ([#1654](https://github.com/0xPabloLI/inside-china-ai/issues/1654)) ([524cded](https://github.com/0xPabloLI/inside-china-ai/commit/524cdedb74895b9139b2ac9fe929ca7b355ff415))
* **short-video:** keep every hook picture clear of text — gate covers images, 11 packs migrated ([#1661](https://github.com/0xPabloLI/inside-china-ai/issues/1661)) ([#1668](https://github.com/0xPabloLI/inside-china-ai/issues/1668)) ([1cb7090](https://github.com/0xPabloLI/inside-china-ai/commit/1cb70909f8a7de16115412f866063469b61f7499))
* **short-video:** keep source audio as quiet background bed ([#3](https://github.com/0xPabloLI/inside-china-ai/issues/3)) ([e25d942](https://github.com/0xPabloLI/inside-china-ai/commit/e25d9428fef6e588d15bd2cc0b6654fa6a55b52a))
* **short-video:** landscape crop gate and catalog coverage report ([#1696](https://github.com/0xPabloLI/inside-china-ai/issues/1696) Phase 3) ([#1753](https://github.com/0xPabloLI/inside-china-ai/issues/1753)) ([09f9d12](https://github.com/0xPabloLI/inside-china-ai/commit/09f9d124de6704775359f794434ccaf7b58b9313))
* **short-video:** log every automated TikTok access and split browsing profile ([#1824](https://github.com/0xPabloLI/inside-china-ai/issues/1824)) ([382f5af](https://github.com/0xPabloLI/inside-china-ai/commit/382f5af0db1e4e6f4947ef6edcc10045d6b4ce29))
* **short-video:** make text-safe contract geometric and reject wrapping bars ([#1750](https://github.com/0xPabloLI/inside-china-ai/issues/1750)) ([#1760](https://github.com/0xPabloLI/inside-china-ai/issues/1760)) ([3792955](https://github.com/0xPabloLI/inside-china-ai/commit/3792955dba8b54be9db1d680bb526c0f79d36dad))
* **short-video:** measured hook-emphasis DSP behind a flag + 6-hook A/B ([#1654](https://github.com/0xPabloLI/inside-china-ai/issues/1654)) ([9377339](https://github.com/0xPabloLI/inside-china-ai/commit/937733966b974df4328f0e6a618ba1f1a39d326a))
* **short-video:** native vertical pool + harvest CLI ([#1711](https://github.com/0xPabloLI/inside-china-ai/issues/1711)) ([#1741](https://github.com/0xPabloLI/inside-china-ai/issues/1741)) ([fa7a08a](https://github.com/0xPabloLI/inside-china-ai/commit/fa7a08ac8ebe572994c2213b27ea90feed226cbc))
* **short-video:** promote chart-claim/attention gates, backfill arcRole ([#1728](https://github.com/0xPabloLI/inside-china-ai/issues/1728)) ([904c18a](https://github.com/0xPabloLI/inside-china-ai/commit/904c18a6e3dd7f739365bbf75b81f9bc5ecb7331))
* **short-video:** promote narrative-arc to FAIL with chart-at-peak exception ([#1737](https://github.com/0xPabloLI/inside-china-ai/issues/1737)) ([#1740](https://github.com/0xPabloLI/inside-china-ai/issues/1740)) ([7998b88](https://github.com/0xPabloLI/inside-china-ai/commit/7998b887947b86b27385b2748a24c84c0cb8eff0))
* **short-video:** publish-time hashtag quality gate with category allowlist ([#1580](https://github.com/0xPabloLI/inside-china-ai/issues/1580)) ([#1618](https://github.com/0xPabloLI/inside-china-ai/issues/1618)) ([eea1f04](https://github.com/0xPabloLI/inside-china-ai/commit/eea1f046e4c5dc0c4ef697a02085d00e42212a31))
* **short-video:** rank hook by measured motion energy ([#1744](https://github.com/0xPabloLI/inside-china-ai/issues/1744)) ([#1756](https://github.com/0xPabloLI/inside-china-ai/issues/1756)) ([2ba3dc6](https://github.com/0xPabloLI/inside-china-ai/commit/2ba3dc6531aeaf766c358ade9df5b8f9a34b7a8f))
* **short-video:** render blender assets from the declaration ([#1852](https://github.com/0xPabloLI/inside-china-ai/issues/1852)) ([83097f6](https://github.com/0xPabloLI/inside-china-ai/commit/83097f606f25f82a3ac1f6c1c86bb72c6c3f5500))
* **short-video:** require English stills and keep Chinese logos on products ([#1903](https://github.com/0xPabloLI/inside-china-ai/issues/1903)) ([dd563ea](https://github.com/0xPabloLI/inside-china-ai/commit/dd563ea68d87f370a8edf3794339cc168614cd5d))
* **short-video:** screenAt bridge + reject dead highlight fields ([#733](https://github.com/0xPabloLI/inside-china-ai/issues/733) S2) ([#1501](https://github.com/0xPabloLI/inside-china-ai/issues/1501)) ([2a93333](https://github.com/0xPabloLI/inside-china-ai/commit/2a93333bc225bd65613919cf0c819f3e5fce966c))
* **short-video:** select the TikTok upload file through macOS NSOpenPanel ([#1453](https://github.com/0xPabloLI/inside-china-ai/issues/1453)) ([a1137f1](https://github.com/0xPabloLI/inside-china-ai/commit/a1137f19a4ba267d71987afcd387a3fb6d8fb6b9))
* **short-video:** semantic beat schema + validation for [#733](https://github.com/0xPabloLI/inside-china-ai/issues/733) S2 ([#1496](https://github.com/0xPabloLI/inside-china-ai/issues/1496)) ([6c258d6](https://github.com/0xPabloLI/inside-china-ai/commit/6c258d606d7c4175b3c6404a39f2a171e12d7b9a))
* **short-video:** translate evidence screenshots at the text layer ([#1706](https://github.com/0xPabloLI/inside-china-ai/issues/1706)) ([1af1c9d](https://github.com/0xPabloLI/inside-china-ai/commit/1af1c9d315935b2f5e1e6cccc7bcc5de255e1858))
* **short-video:** visual density gate for culture packs ([#1746](https://github.com/0xPabloLI/inside-china-ai/issues/1746)) ([#1763](https://github.com/0xPabloLI/inside-china-ai/issues/1763)) ([973a34f](https://github.com/0xPabloLI/inside-china-ai/commit/973a34f784a7e3ecaf15b6c546b229ed52e72453))
* **short-video:** whole-image media, event shot coverage, and one-block captions ([#1751](https://github.com/0xPabloLI/inside-china-ai/issues/1751)) ([4337d76](https://github.com/0xPabloLI/inside-china-ai/commit/4337d763e94490bd28ae2eef62d47c91f65ec0ed))
* **short-video:** wire hook take audition behind HOOK_AUDITION ([#1654](https://github.com/0xPabloLI/inside-china-ai/issues/1654)) ([#1676](https://github.com/0xPabloLI/inside-china-ai/issues/1676)) ([18bdae4](https://github.com/0xPabloLI/inside-china-ai/commit/18bdae41ae996c69f796e1217716eb18b6e59c84))
* **short-video:** 同一支片内底板一致，blur/flat 混用给 WARN ([#1650](https://github.com/0xPabloLI/inside-china-ai/issues/1650)) ([#1653](https://github.com/0xPabloLI/inside-china-ai/issues/1653)) ([32ee048](https://github.com/0xPabloLI/inside-china-ai/commit/32ee048e8f49482e2377d0f621c734d8dcb22f00))
* **short-video:** 实体 → 竖屏源注册表（最小版） ([#1704](https://github.com/0xPabloLI/inside-china-ai/issues/1704)) ([02ef0ff](https://github.com/0xPabloLI/inside-china-ai/commit/02ef0ff7baeacf76b057b6c436fd1e58ecc07bff))
* **short-video:** 证据视频平底（fill: "flat"），去掉模糊玻璃面 ([#1634](https://github.com/0xPabloLI/inside-china-ai/issues/1634)) ([#1636](https://github.com/0xPabloLI/inside-china-ai/issues/1636)) ([5f2b64a](https://github.com/0xPabloLI/inside-china-ai/commit/5f2b64a34a44ee9b887e467fcaf0ad81e0f2b7b9))
* **sources:** add 29 domestic Bilibili channels for 30 seed entities ([#1707](https://github.com/0xPabloLI/inside-china-ai/issues/1707)) ([#1716](https://github.com/0xPabloLI/inside-china-ai/issues/1716)) ([d31ec55](https://github.com/0xPabloLI/inside-china-ai/commit/d31ec55cff313566d65596dd437e261075db6b5d))
* **sources:** census ten official YouTube shorts for vertical ratio ([#1709](https://github.com/0xPabloLI/inside-china-ai/issues/1709)) ([deebc5a](https://github.com/0xPabloLI/inside-china-ai/commit/deebc5a35e6a4becf6ca5fea69849b61da3987b4))
* **topic:** probe official product pages for dynamic videoFit evidence ([#1583](https://github.com/0xPabloLI/inside-china-ai/issues/1583)) ([7ee9e98](https://github.com/0xPabloLI/inside-china-ai/commit/7ee9e98c923b09e3ea869d9af57010dd7221e29c))
* **trends:** archive WeChat RSS feed items across runs ([#1682](https://github.com/0xPabloLI/inside-china-ai/issues/1682)) ([#1690](https://github.com/0xPabloLI/inside-china-ai/issues/1690)) ([29b0d34](https://github.com/0xPabloLI/inside-china-ai/commit/29b0d34312e13b90b864b2c05cb9bf6522c88732))
* **trends:** carry WeChat article bodies into the topic pool ([#1675](https://github.com/0xPabloLI/inside-china-ai/issues/1675)) ([2d1e44e](https://github.com/0xPabloLI/inside-china-ai/commit/2d1e44e0b13fc048105e6f4225fc6693e7be4fef))
* **trends:** gate trend topics by subject country ([#1683](https://github.com/0xPabloLI/inside-china-ai/issues/1683)) ([b0f3ca3](https://github.com/0xPabloLI/inside-china-ai/commit/b0f3ca37efab10bf9847944d3f651bf91fa6a7e2))
* **tts:** per-run and per-session lane ledger ([#1566](https://github.com/0xPabloLI/inside-china-ai/issues/1566)) ([#1602](https://github.com/0xPabloLI/inside-china-ai/issues/1602)) ([8754068](https://github.com/0xPabloLI/inside-china-ai/commit/87540680b79a36255c34c00f6fd44fb1c8617335))
* **tts:** prebuild the Colab model cache and keep long runs alive ([#1537](https://github.com/0xPabloLI/inside-china-ai/issues/1537)) ([#1613](https://github.com/0xPabloLI/inside-china-ai/issues/1613)) ([10d5aaa](https://github.com/0xPabloLI/inside-china-ai/commit/10d5aaaa259ae7b146dec70944b9927a945270e9))
* **tts:** reuse a prebuilt site-packages dataset to skip cold pip install ([#1520](https://github.com/0xPabloLI/inside-china-ai/issues/1520)) ([#1521](https://github.com/0xPabloLI/inside-china-ai/issues/1521)) ([d2c465a](https://github.com/0xPabloLI/inside-china-ai/commit/d2c465ac2736a848164ded89333f8449b4a9f140))
* **tts:** reuse a warm Kaggle kernel for gate retries ([#1515](https://github.com/0xPabloLI/inside-china-ai/issues/1515)) ([#1518](https://github.com/0xPabloLI/inside-china-ai/issues/1518)) ([e880d93](https://github.com/0xPabloLI/inside-china-ai/commit/e880d93ae5efdff743823eddcd529bd9312f94d6))
* **tts:** step-1-tts 八子步计时，实测重试冷启占尾巴 58%（[#1514](https://github.com/0xPabloLI/inside-china-ai/issues/1514)） ([#1516](https://github.com/0xPabloLI/inside-china-ai/issues/1516)) ([b7f4d5f](https://github.com/0xPabloLI/inside-china-ai/commit/b7f4d5f27d5c9a815643ef32359459a1046a1464))
* **vertical:** platform adapters for Bilibili/Douyin/TikTok/Xiaohongshu ([#1711](https://github.com/0xPabloLI/inside-china-ai/issues/1711) 2C-6) ([#1748](https://github.com/0xPabloLI/inside-china-ai/issues/1748)) ([2863011](https://github.com/0xPabloLI/inside-china-ai/commit/286301191b09f326505a8d67ac77e3c999810374))
* **video:** add Xiaomi AI Glasses Pro short-video package ([eaa2ad7](https://github.com/0xPabloLI/inside-china-ai/commit/eaa2ad78bff2b96ac8a6c97bd36aece1736fdba2))
* **video:** close [#733](https://github.com/0xPabloLI/inside-china-ai/issues/733) with amber underline and topic profiles ([#1509](https://github.com/0xPabloLI/inside-china-ai/issues/1509)) ([018cfc4](https://github.com/0xPabloLI/inside-china-ai/commit/018cfc41bca16e8b578758e7ce822eb8548ace08))
* **video:** enforce shadow-free cards and competition demos ([#1538](https://github.com/0xPabloLI/inside-china-ai/issues/1538)) ([c0ddb69](https://github.com/0xPabloLI/inside-china-ai/commit/c0ddb69ad8f15d13d2abc548b2228b162dbf7609))
* **video:** gate bitmap language in English packs ([#1712](https://github.com/0xPabloLI/inside-china-ai/issues/1712)) ([#1713](https://github.com/0xPabloLI/inside-china-ai/issues/1713)) ([97c5703](https://github.com/0xPabloLI/inside-china-ai/commit/97c5703de414116aa4dbcd2032ce1a0bd92a41db))
* **video:** media-first 版式——画面铺满画幅、文案减量 ([#1529](https://github.com/0xPabloLI/inside-china-ai/issues/1529)) ([e34612b](https://github.com/0xPabloLI/inside-china-ai/commit/e34612b9df0fc99d9471ab584cf0c093b25e0091)), refs [#1524](https://github.com/0xPabloLI/inside-china-ai/issues/1524)
* **video:** RayNeo iO+ short + glasses hashtag fix ([#1861](https://github.com/0xPabloLI/inside-china-ai/issues/1861)) ([a8f83ca](https://github.com/0xPabloLI/inside-china-ai/commit/a8f83ca4f33bf1f77094b56a10c83d09481c0f56))
* **video:** Xiaomi AI Glasses Pro short ([aef3f1a](https://github.com/0xPabloLI/inside-china-ai/commit/aef3f1ae3e7d175de10a307efdc1802156a5e301))
* **video:** 原片原声窗口与旁白 ducking ([#1533](https://github.com/0xPabloLI/inside-china-ai/issues/1533)) ([413942c](https://github.com/0xPabloLI/inside-china-ai/commit/413942c31aaa2524ba610162d36500ec19bb4bc0)), refs [#1524](https://github.com/0xPabloLI/inside-china-ai/issues/1524) [#1525](https://github.com/0xPabloLI/inside-china-ai/issues/1525)


### Bug Fixes

* **api:** require a server-only cron secret for public hooks ([#1600](https://github.com/0xPabloLI/inside-china-ai/issues/1600)) ([#1608](https://github.com/0xPabloLI/inside-china-ai/issues/1608)) ([27e2a27](https://github.com/0xPabloLI/inside-china-ai/commit/27e2a2759563098353d8d891579100bd17c50586))
* **audio:** route decode and measurement through FFMPEG_BIN ([#1582](https://github.com/0xPabloLI/inside-china-ai/issues/1582)) ([#1587](https://github.com/0xPabloLI/inside-china-ai/issues/1587)) ([a3ad028](https://github.com/0xPabloLI/inside-china-ai/commit/a3ad028a1ec3a1ce2b3a6c64392d60b4b884b34f))
* **content:** replace AI vocabulary in Doubao article ([#1723](https://github.com/0xPabloLI/inside-china-ai/issues/1723)) ([#1731](https://github.com/0xPabloLI/inside-china-ai/issues/1731)) ([3d86416](https://github.com/0xPabloLI/inside-china-ai/commit/3d864160681fd6d7f19285bf0c36a4bb27e297bc))
* **deps:** patch cross-spawn and ws security advisories ([#1725](https://github.com/0xPabloLI/inside-china-ai/issues/1725)) ([798b4f2](https://github.com/0xPabloLI/inside-china-ai/commit/798b4f290399cb4d9229c9845ee21b619b7d26d4))
* **deps:** update minor and patch updates ([#1734](https://github.com/0xPabloLI/inside-china-ai/issues/1734)) ([834b7d1](https://github.com/0xPabloLI/inside-china-ai/commit/834b7d13233976b7ea70807d80274c386fded6ae))
* **hook:** claim-led hook reads as one headline, not a smeared slide ([067ec5f](https://github.com/0xPabloLI/inside-china-ai/commit/067ec5ff17833cb9c8e01108cde0bce8e386b5ad))
* **hook:** claim-led hook reads as one headline, not a smeared slide ([7b53ec3](https://github.com/0xPabloLI/inside-china-ai/commit/7b53ec3691e6c3179ff777a9f914fd53c0a72380))
* **light:** claim takes a shadow-only light family, not a scene-local copy ([05f24e8](https://github.com/0xPabloLI/inside-china-ai/commit/05f24e8f6bb17989a4714fd4714d081e20887f99))
* **notify:** load .env.local at CLI entry, use Feishu's real sign spec ([#1530](https://github.com/0xPabloLI/inside-china-ai/issues/1530)) ([e4b0891](https://github.com/0xPabloLI/inside-china-ai/commit/e4b0891ba484a0a823246bcfaa16e011d7422659))
* **qc:** gate contain-band coverage and whole-cut pace spread; fix quote size, deco dots, black card ([725dff7](https://github.com/0xPabloLI/inside-china-ai/commit/725dff77a9c7e959189da415c179e7c35b9971d6))
* **qc:** 证据卡覆盖率 + 整片语速极差硬门; 修引言字号/装饰点/黑边 ([9de9d62](https://github.com/0xPabloLI/inside-china-ai/commit/9de9d62bf0ea384cf2f61ce2b63755a5e6cf869f)), refs [#1793](https://github.com/0xPabloLI/inside-china-ai/issues/1793)
* **scripts:** worktree-audit keep 名额不含 main，--prune 无条件清 stale 记录 ([#1842](https://github.com/0xPabloLI/inside-china-ai/issues/1842)) ([#1843](https://github.com/0xPabloLI/inside-china-ai/issues/1843)) ([18a1e6e](https://github.com/0xPabloLI/inside-china-ai/commit/18a1e6e5612c3ec0f38f80e83afa01bcda3e58e8))
* **security:** place the urllib suppression on its own line ([427fb63](https://github.com/0xPabloLI/inside-china-ai/commit/427fb63f50f706274dc29a4ae1d9a5789f163f78))
* **security:** remove hardcoded HMAC key and gate the cache URL ([2e74d0f](https://github.com/0xPabloLI/inside-china-ai/commit/2e74d0fde1fc14e8afccd3f47843415f62da7439))
* **short-video:** align recovered gates with the 71-entity ledger ([4bb266a](https://github.com/0xPabloLI/inside-china-ai/commit/4bb266abcd8a47c0b85f20f29092c59e7e80c844))
* **short-video:** auto-run Step 6 so Feishu delivery cannot be skipped ([44e9986](https://github.com/0xPabloLI/inside-china-ai/commit/44e99865b737bd6c2b0e7f7435a524eb95e257cd))
* **short-video:** catch added onset syllables in the ASR word gate ([#1666](https://github.com/0xPabloLI/inside-china-ai/issues/1666)) ([#1667](https://github.com/0xPabloLI/inside-china-ai/issues/1667)) ([4972ba7](https://github.com/0xPabloLI/inside-china-ai/commit/4972ba7bedccae6e3b4664b01010e8ba3024e9d5))
* **short-video:** create the blender asset directory before encoding ([#1852](https://github.com/0xPabloLI/inside-china-ai/issues/1852)) ([8711a43](https://github.com/0xPabloLI/inside-china-ai/commit/8711a43765d8b2b4efabd55f78b97c4a0c961872))
* **short-video:** drop subtitle shadow and cap F5 PCM peaks ([8dd079f](https://github.com/0xPabloLI/inside-china-ai/commit/8dd079f20af23a3e57f40a648b99918ae46bdcff))
* **short-video:** fail F5 batch on full-scale PCM clipping ([e82285d](https://github.com/0xPabloLI/inside-china-ai/commit/e82285dcf0f115880f829c046fceb6fcc7c7eda2))
* **short-video:** follow page script bundles in official media probe ([#1877](https://github.com/0xPabloLI/inside-china-ai/issues/1877)) ([302cd8b](https://github.com/0xPabloLI/inside-china-ai/commit/302cd8b3980827acf2bf1073ce6096a67a07be87))
* **short-video:** gate unused motion clips beside non-CTA stills ([#1902](https://github.com/0xPabloLI/inside-china-ai/issues/1902)) ([da6e607](https://github.com/0xPabloLI/inside-china-ai/commit/da6e6073a5c6b3486f2801d996cf809eb3cb996e))
* **short-video:** header mutual-exclusion slots and general fixed-element collision gate ([#1561](https://github.com/0xPabloLI/inside-china-ai/issues/1561)) ([6cf0fef](https://github.com/0xPabloLI/inside-china-ai/commit/6cf0fef805ba354131ae5cc2efe8ccc19c14cd3d))
* **short-video:** hook full-bleed + copy outside the shot ([#1840](https://github.com/0xPabloLI/inside-china-ai/issues/1840)) ([cedd94a](https://github.com/0xPabloLI/inside-china-ai/commit/cedd94a912a47fc642473cc0cfed8ad01d78b1ac))
* **short-video:** keep asset-reuse constants internal ([b0b0d2f](https://github.com/0xPabloLI/inside-china-ai/commit/b0b0d2f06de362fd5aae1163a514bd33cb8e8b48))
* **short-video:** keep frame extraction ffmpeg-tolerant and preserve Part n/N ([10d321b](https://github.com/0xPabloLI/inside-china-ai/commit/10d321bfa0b49445347835aebd35ca6e2f29bc3d))
* **short-video:** keep legacy packs' aggregate unchanged by the reason gate ([6ce2000](https://github.com/0xPabloLI/inside-china-ai/commit/6ce20003fb65edaf468f98f4c16001e1411d26b9))
* **short-video:** key the already-attached guard on provenance, not just path ([#1852](https://github.com/0xPabloLI/inside-china-ai/issues/1852)) ([b8a9d1b](https://github.com/0xPabloLI/inside-china-ai/commit/b8a9d1b6a02a7aa4ea7b0a49eb588abdcb4d35e7))
* **short-video:** land local content backlog ([#1720](https://github.com/0xPabloLI/inside-china-ai/issues/1720)) ([df078ff](https://github.com/0xPabloLI/inside-china-ai/commit/df078fff3513d25a4001ede510055d3193f8ab6e))
* **short-video:** make the blender sourcing exclusion a real predicate ([#1852](https://github.com/0xPabloLI/inside-china-ai/issues/1852)) ([d522af9](https://github.com/0xPabloLI/inside-china-ai/commit/d522af9d19df3b4a32275799c4a966f46250427c))
* **short-video:** materialize TTS sidecars and alignment into the run dir ([#1531](https://github.com/0xPabloLI/inside-china-ai/issues/1531)) ([#1550](https://github.com/0xPabloLI/inside-china-ai/issues/1550)) ([8f421b4](https://github.com/0xPabloLI/inside-china-ai/commit/8f421b4fd332d015d91e4337c2e461b7d84657ec))
* **short-video:** pin the BRIEFING chip to its slot and the frame edge on full-bleed hooks ([066d619](https://github.com/0xPabloLI/inside-china-ai/commit/066d619e2f29b5368002c6ec0faec01350bc467c))
* **short-video:** repair trend source attribution and delivery retries ([#1885](https://github.com/0xPabloLI/inside-china-ai/issues/1885)) ([6dbd1bd](https://github.com/0xPabloLI/inside-china-ai/commit/6dbd1bd04304143b468b2c20cb9b1810a1c6a48b))
* **short-video:** require media-first for landscape 16:9 evidence video ([#1625](https://github.com/0xPabloLI/inside-china-ai/issues/1625)) ([#1630](https://github.com/0xPabloLI/inside-china-ai/issues/1630)) ([b022ca7](https://github.com/0xPabloLI/inside-china-ai/commit/b022ca75f2d152bd3369cddad387ebe71893234b))
* **short-video:** resolve colima under restricted PATH and record service-unavailable ([#1693](https://github.com/0xPabloLI/inside-china-ai/issues/1693)) ([bd1565f](https://github.com/0xPabloLI/inside-china-ai/commit/bd1565f9d61adc216f8cd9efee5b4bdcc7673726))
* **short-video:** resolve ffmpeg-full from PATH on Linux ([330c63c](https://github.com/0xPabloLI/inside-china-ai/commit/330c63cdf2957bba07270fe9e7be1e896f54344b))
* **short-video:** resolve ffmpeg-full from PATH on Linux ([bf3a72c](https://github.com/0xPabloLI/inside-china-ai/commit/bf3a72c6ed23965218db703f9c5ebb2c8c9e9d42))
* **short-video:** resolve the Linux ffmpeg-full from PATH ([263b43b](https://github.com/0xPabloLI/inside-china-ai/commit/263b43b27f43946ceadfae9901879290cdd9c1bd))
* **short-video:** resolve yt-dlp path and require motion search for news packs ([#1848](https://github.com/0xPabloLI/inside-china-ai/issues/1848)) ([041ec13](https://github.com/0xPabloLI/inside-china-ai/commit/041ec1316433da94b5ca799fe030279cd13829de))
* **short-video:** restore kaggle CLI call and cover the build-poll gates ([#1652](https://github.com/0xPabloLI/inside-china-ai/issues/1652)) ([53e2fec](https://github.com/0xPabloLI/inside-china-ai/commit/53e2fec23357b9cd90b4defb73992e367f05e091))
* **short-video:** restore the caption notify seam dropped by the [#1531](https://github.com/0xPabloLI/inside-china-ai/issues/1531) merge ([#1530](https://github.com/0xPabloLI/inside-china-ai/issues/1530)) ([#1553](https://github.com/0xPabloLI/inside-china-ai/issues/1553)) ([b444e14](https://github.com/0xPabloLI/inside-china-ai/commit/b444e1469f017c4fca7832772995c33627b342e9))
* **short-video:** return exit 2 when subtitle OCR is unavailable ([#1805](https://github.com/0xPabloLI/inside-china-ai/issues/1805)) ([#1806](https://github.com/0xPabloLI/inside-china-ai/issues/1806)) ([0a9c634](https://github.com/0xPabloLI/inside-china-ai/commit/0a9c634950410331d40a7b751c5f880d0af4f4be))
* **short-video:** run on Linux, and keep TTS on CUDA when the Kaggle queue stalls ([ad5f927](https://github.com/0xPabloLI/inside-china-ai/commit/ad5f927ef3ac532768633a319e1da2471befd63a))
* **short-video:** run post-render Step 6 from main ([6add987](https://github.com/0xPabloLI/inside-china-ai/commit/6add9871c7d3d1a2917adf242b47687114a39db2))
* **short-video:** scope card scrims to the card, not the canvas ([1503e47](https://github.com/0xPabloLI/inside-china-ai/commit/1503e47c6c0b26fce1c8e3d2009434e4132ff116))
* **short-video:** stop a re-attached render from becoming its own backdrop ([#1852](https://github.com/0xPabloLI/inside-china-ai/issues/1852)) ([f495a25](https://github.com/0xPabloLI/inside-china-ai/commit/f495a25a72c377e5d206799d7ca1df1281581f18))
* **short-video:** stop a re-attached render from becoming its own backdrop ([#1852](https://github.com/0xPabloLI/inside-china-ai/issues/1852)) ([cfba0e6](https://github.com/0xPabloLI/inside-china-ai/commit/cfba0e6bc03ea7aa5a97c5b6f6fce9fc7cd94f3f))
* **short-video:** stop the CDP page probe from condemning API-primary sources ([#1671](https://github.com/0xPabloLI/inside-china-ai/issues/1671)) ([3e8c553](https://github.com/0xPabloLI/inside-china-ai/commit/3e8c553f1a762a10142028148e4742c54d127cdb))
* **trends:** distinguish unconfigured sources and locale-match trend queries ([#1663](https://github.com/0xPabloLI/inside-china-ai/issues/1663)) ([#1681](https://github.com/0xPabloLI/inside-china-ai/issues/1681)) ([3ede851](https://github.com/0xPabloLI/inside-china-ai/commit/3ede85134f7e804e472df178f9fa248e081b3dbb))
* **tts:** block edge-tts / say unless the template voice is explicitly accepted ([7fd563d](https://github.com/0xPabloLI/inside-china-ai/commit/7fd563d31afcd5bdca3b5099f3fa0c6c750d17d1))
* **tts:** block template voices without an explicit opt-in ([2e5ab65](https://github.com/0xPabloLI/inside-china-ai/commit/2e5ab656ddbc4200d614965c126d1bd49306c81f))
* **tts:** fresh-probe gate before deleting a queued kernel; drop dead deps seams ([299a915](https://github.com/0xPabloLI/inside-china-ai/commit/299a9150e86ed9e8ffca690cca31c67e89b82d19))
* **tts:** ignore stale Kaggle poll-status in the lane ledger ([#1566](https://github.com/0xPabloLI/inside-china-ai/issues/1566)) ([#1605](https://github.com/0xPabloLI/inside-china-ai/issues/1605)) ([75dd2f5](https://github.com/0xPabloLI/inside-china-ai/commit/75dd2f525e157136bd16248caba766046e52f835))
* **tts:** measure say/edge-tts duration through FFPROBE_BIN ([#1599](https://github.com/0xPabloLI/inside-china-ai/issues/1599)) ([9964c2f](https://github.com/0xPabloLI/inside-china-ai/commit/9964c2ff67096b8c5c2bb18847e832373f31285f))
* **tts:** reclaim orphan QUEUED kernels and probe Colab reachability ([#1785](https://github.com/0xPabloLI/inside-china-ai/issues/1785)) ([4e5bcd9](https://github.com/0xPabloLI/inside-china-ai/commit/4e5bcd96b3a7f08a9f0129dedb691d16492d9845))
* **tts:** 回收遗留 QUEUED 内核 + Colab 控制面探测 ([efe4f54](https://github.com/0xPabloLI/inside-china-ai/commit/efe4f54e8b6db22518f959e790d3933aab3da5fe))
* **video:** close the [#1591](https://github.com/0xPabloLI/inside-china-ai/issues/1591) PATH boundary and audit leftovers ([#1594](https://github.com/0xPabloLI/inside-china-ai/issues/1594)) ([39dca43](https://github.com/0xPabloLI/inside-china-ai/commit/39dca430c3e6f043df4dfe2041b13ce22f13e9b5))
* **video:** keep media cards free of frame scrim gradients ([#1535](https://github.com/0xPabloLI/inside-china-ai/issues/1535)) ([b594856](https://github.com/0xPabloLI/inside-china-ai/commit/b5948561f07b64d794742e71e49b5d4a4f18fae6)), refs [#1524](https://github.com/0xPabloLI/inside-china-ai/issues/1524)
* **video:** namespace audio staging per render ([#1714](https://github.com/0xPabloLI/inside-china-ai/issues/1714)) ([#1715](https://github.com/0xPabloLI/inside-china-ai/issues/1715)) ([6e0207f](https://github.com/0xPabloLI/inside-china-ai/commit/6e0207fb00ce22383b2868080dfd236e03419746))
* **video:** remove media dimming at the render root ([#1540](https://github.com/0xPabloLI/inside-china-ai/issues/1540)) ([#1541](https://github.com/0xPabloLI/inside-china-ai/issues/1541)) ([b40137c](https://github.com/0xPabloLI/inside-china-ai/commit/b40137c825bec1a443888384af2f2940a2264cc9))
* **video:** route shell execution through argv and one quoting seam ([#1598](https://github.com/0xPabloLI/inside-china-ai/issues/1598)) ([#1609](https://github.com/0xPabloLI/inside-china-ai/issues/1609)) ([7c4c16c](https://github.com/0xPabloLI/inside-china-ai/commit/7c4c16c931deea1c98fae8ec066f50b2cb48c98a))
* **video:** route verify/QA/BGM media calls through the ffmpeg resolver ([#1590](https://github.com/0xPabloLI/inside-china-ai/issues/1590)) ([afd94b4](https://github.com/0xPabloLI/inside-china-ai/commit/afd94b413cf08572dc11dbf56b316845cdbb6067))


### Performance Improvements

* **remotion:** use &lt;Img&gt; for the primary image, 73s→55s on a real pack ([#1495](https://github.com/0xPabloLI/inside-china-ai/issues/1495)) ([3d7f5b8](https://github.com/0xPabloLI/inside-china-ai/commit/3d7f5b8c8d40a33c56356bfb3b71b8a7c386bc74))


### Reverts

* **short-video:** remove semantic alignment gate ([#1813](https://github.com/0xPabloLI/inside-china-ai/issues/1813)) ([f544f81](https://github.com/0xPabloLI/inside-china-ai/commit/f544f811475c035984d4c4ddc219791f8289b110))
* **video:** keep render browser flag out of content pack ([11860ae](https://github.com/0xPabloLI/inside-china-ai/commit/11860ae703285a1d77392624e58d4bf98fc1a858))


### Code Refactoring

* **short-video:** drop the title field from publish packages ([cbcc890](https://github.com/0xPabloLI/inside-china-ai/commit/cbcc89020eb11870437e3e9bee624dfb5605cb9a))

## [2.15.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v2.15.0...tanstack_start_ts-v2.15.1) (2026-12-18)


### Bug Fixes

* **deps:** update minor and patch updates ([#1734](https://github.com/0xPabloLI/inside-china-ai/issues/1734)) ([6be54d6](https://github.com/0xPabloLI/inside-china-ai/commit/6be54d6d43a71ee7e4d91a34ca04c330d3ee9ec6))

## [2.15.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v2.14.0...tanstack_start_ts-v2.15.0) (2026-12-18)


### Features

* **short-video:** add 20–28s single-point news cut tier ([#1879](https://github.com/0xPabloLI/inside-china-ai/issues/1879)) ([#1886](https://github.com/0xPabloLI/inside-china-ai/issues/1886)) ([2c693d1](https://github.com/0xPabloLI/inside-china-ai/commit/2c693d1baff4eee4c823b493d75e86fc204416d8))


### Bug Fixes

* **short-video:** create the blender asset directory before encoding ([#1852](https://github.com/0xPabloLI/inside-china-ai/issues/1852)) ([1aa2208](https://github.com/0xPabloLI/inside-china-ai/commit/1aa22085bf81f992cfe59c729096813e695cc7ab))
* **short-video:** repair trend source attribution and delivery retries ([#1885](https://github.com/0xPabloLI/inside-china-ai/issues/1885)) ([587d105](https://github.com/0xPabloLI/inside-china-ai/commit/587d105f0e7a854e73771eff3026024464acfbcc))

## [2.14.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v2.13.1...tanstack_start_ts-v2.14.0) (2026-12-18)


### Features

* **short-video:** fail preflight when an acronym has no full name ([#1882](https://github.com/0xPabloLI/inside-china-ai/issues/1882)) ([23d873c](https://github.com/0xPabloLI/inside-china-ai/commit/23d873c9cef78c62c304babbab5ee996bb75facb))

## [2.13.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v2.13.0...tanstack_start_ts-v2.13.1) (2026-12-18)


### Bug Fixes

* **short-video:** follow page script bundles in official media probe ([#1877](https://github.com/0xPabloLI/inside-china-ai/issues/1877)) ([3ab62d3](https://github.com/0xPabloLI/inside-china-ai/commit/3ab62d307748277b025cb712e976235816e7f194))

## [2.13.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v2.12.1...tanstack_start_ts-v2.13.0) (2026-12-15)


### Features

* **short-video:** render blender assets from the declaration ([#1852](https://github.com/0xPabloLI/inside-china-ai/issues/1852)) ([3b9ef2a](https://github.com/0xPabloLI/inside-china-ai/commit/3b9ef2ab0449b5701fe790d28944e017759edda7))

## [2.12.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v2.12.0...tanstack_start_ts-v2.12.1) (2026-12-14)


### Bug Fixes

* **short-video:** key the already-attached guard on provenance, not just path ([#1852](https://github.com/0xPabloLI/inside-china-ai/issues/1852)) ([89666f2](https://github.com/0xPabloLI/inside-china-ai/commit/89666f2106d1914928992cf3d3d2f97620255633))
* **short-video:** stop a re-attached render from becoming its own backdrop ([#1852](https://github.com/0xPabloLI/inside-china-ai/issues/1852)) ([1192ec2](https://github.com/0xPabloLI/inside-china-ai/commit/1192ec295443ad42b57d2f9c0ac4df8be0055b69))

## [2.12.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v2.11.1...tanstack_start_ts-v2.12.0) (2026-12-14)


### Features

* **short-video:** gate stills-only packs on an official channel sweep ([#1865](https://github.com/0xPabloLI/inside-china-ai/issues/1865)) ([2449858](https://github.com/0xPabloLI/inside-china-ai/commit/244985876148ed579ee5e325855076c6d01f1e89))

## [2.11.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v2.11.0...tanstack_start_ts-v2.11.1) (2026-12-14)


### Bug Fixes

* **short-video:** make the blender sourcing exclusion a real predicate ([#1852](https://github.com/0xPabloLI/inside-china-ai/issues/1852)) ([69586ef](https://github.com/0xPabloLI/inside-china-ai/commit/69586efa7972826944cb11dea93cc616091dbd49))

## [2.11.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v2.10.0...tanstack_start_ts-v2.11.0) (2026-12-14)


### Features

* **video:** RayNeo iO+ short + glasses hashtag fix ([#1861](https://github.com/0xPabloLI/inside-china-ai/issues/1861)) ([e8115fb](https://github.com/0xPabloLI/inside-china-ai/commit/e8115fb6d7c2a3e27bd84d313aafd79b50ccb014))

## [2.10.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v2.9.0...tanstack_start_ts-v2.10.0) (2026-12-14)


### Features

* **short-video:** add blender as a deterministic mediaStrategy ([#1852](https://github.com/0xPabloLI/inside-china-ai/issues/1852)) ([21a5846](https://github.com/0xPabloLI/inside-china-ai/commit/21a5846f6fe28c412c3025f12bb9a82ddce34651))
* **short-video:** blender as a deterministic mediaStrategy ([461075a](https://github.com/0xPabloLI/inside-china-ai/commit/461075aef52cc793f230215288b46e97ca98274a))

## [2.9.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v2.8.0...tanstack_start_ts-v2.9.0) (2026-12-14)


### Features

* **video:** add Xiaomi AI Glasses Pro short-video package ([f90e9e4](https://github.com/0xPabloLI/inside-china-ai/commit/f90e9e4a103d7f43250b457923c86bafa19626c1))
* **video:** Xiaomi AI Glasses Pro short ([48de8ab](https://github.com/0xPabloLI/inside-china-ai/commit/48de8abff2ef9e38cd7d702a07f2d226b9eb2d1a))


### Reverts

* **video:** keep render browser flag out of content pack ([eaad104](https://github.com/0xPabloLI/inside-china-ai/commit/eaad10475a35300e1e3ef497dc5704f769256212))

## [2.8.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v2.7.2...tanstack_start_ts-v2.8.0) (2026-12-13)


### Features

* **short-video:** add SenseNova Realita content package ([d52a6e1](https://github.com/0xPabloLI/inside-china-ai/commit/d52a6e14cddd3c038096ef3df1a938ce34541a8e))
* **short-video:** add SenseNova Realita content package ([6e4966c](https://github.com/0xPabloLI/inside-china-ai/commit/6e4966cb0e433b6233b77950f8d8904fe831c832))

## [2.7.2](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v2.7.1...tanstack_start_ts-v2.7.2) (2026-12-13)


### Bug Fixes

* **short-video:** auto-run Step 6 so Feishu delivery cannot be skipped ([dc64059](https://github.com/0xPabloLI/inside-china-ai/commit/dc6405910d37c2af847dea7f1d227a7d057f5ee7))
* **short-video:** run post-render Step 6 from main ([8dc3820](https://github.com/0xPabloLI/inside-china-ai/commit/8dc3820034fffd297d433c570ac6d480dd58df1f))

## [2.7.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v2.7.0...tanstack_start_ts-v2.7.1) (2026-12-12)


### Bug Fixes

* **short-video:** resolve yt-dlp path and require motion search for news packs ([#1848](https://github.com/0xPabloLI/inside-china-ai/issues/1848)) ([bac3f48](https://github.com/0xPabloLI/inside-china-ai/commit/bac3f48082dae7556c124495f8ac69757426ce87))

## [2.7.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v2.6.1...tanstack_start_ts-v2.7.0) (2026-12-11)


### Features

* **short-video:** gate asset reuse and drop hearing footage from Nvidia pack ([4ca7414](https://github.com/0xPabloLI/inside-china-ai/commit/4ca7414c22d703776eb653fd06e9a1837169be20))
* **short-video:** gate manual cross-content asset reuse ([f1a546c](https://github.com/0xPabloLI/inside-china-ai/commit/f1a546c07cfd96c20af76e36ccd84c21c23c7235))


### Bug Fixes

* **short-video:** keep asset-reuse constants internal ([c8c1107](https://github.com/0xPabloLI/inside-china-ai/commit/c8c110758ef86bf06d9b7a1c263e7ec7d1994f75))

## [2.6.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v2.6.0...tanstack_start_ts-v2.6.1) (2026-12-11)


### Bug Fixes

* **scripts:** worktree-audit keep 名额不含 main，--prune 无条件清 stale 记录 ([#1842](https://github.com/0xPabloLI/inside-china-ai/issues/1842)) ([#1843](https://github.com/0xPabloLI/inside-china-ai/issues/1843)) ([3bbb75a](https://github.com/0xPabloLI/inside-china-ai/commit/3bbb75a584bda580244a3be690a52bfb9a191ce1))
* **short-video:** hook full-bleed + copy outside the shot ([#1840](https://github.com/0xPabloLI/inside-china-ai/issues/1840)) ([123ce1a](https://github.com/0xPabloLI/inside-china-ai/commit/123ce1a60bd12a0ac251947bc95abef7f1316f7c))

## [2.6.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v2.5.0...tanstack_start_ts-v2.6.0) (2026-12-08)


### Features

* **scripts:** audit and reclaim stale session worktrees ([#1822](https://github.com/0xPabloLI/inside-china-ai/issues/1822)) ([#1831](https://github.com/0xPabloLI/inside-china-ai/issues/1831)) ([fad4bbc](https://github.com/0xPabloLI/inside-china-ai/commit/fad4bbcb59c42ba988e2b4c8999518d68a7fba61))

## [2.5.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v2.4.1...tanstack_start_ts-v2.5.0) (2026-12-08)


### Features

* **short-video:** log every automated TikTok access and split browsing profile ([#1824](https://github.com/0xPabloLI/inside-china-ai/issues/1824)) ([db31616](https://github.com/0xPabloLI/inside-china-ai/commit/db316161e05c48c9895a3ddc1160eaf56183e2ec))

## [2.4.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v2.4.0...tanstack_start_ts-v2.4.1) (2026-12-08)


### Reverts

* **short-video:** remove semantic alignment gate ([#1813](https://github.com/0xPabloLI/inside-china-ai/issues/1813)) ([4e3122e](https://github.com/0xPabloLI/inside-china-ai/commit/4e3122ef080ed602544faf77e1ebfc76138f0847))

## [2.4.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v2.3.1...tanstack_start_ts-v2.4.0) (2026-12-07)


### Features

* **short-video:** gate line↔shot semantic alignment ([#1812](https://github.com/0xPabloLI/inside-china-ai/issues/1812)) ([#1813](https://github.com/0xPabloLI/inside-china-ai/issues/1813)) ([debfad9](https://github.com/0xPabloLI/inside-china-ai/commit/debfad90b2e759c5b835240205b7ff7666b83cc1))

## [2.3.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v2.3.0...tanstack_start_ts-v2.3.1) (2026-12-06)


### Bug Fixes

* **short-video:** return exit 2 when subtitle OCR is unavailable ([#1805](https://github.com/0xPabloLI/inside-china-ai/issues/1805)) ([#1806](https://github.com/0xPabloLI/inside-china-ai/issues/1806)) ([675d0f8](https://github.com/0xPabloLI/inside-china-ai/commit/675d0f8ba5a0407cc6e3d8b46ed42730f68786b9))

## [2.3.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v2.2.0...tanstack_start_ts-v2.3.0) (2026-12-06)


### Features

* **qc:** gate whole-cut near-black ratio in post-render verify ([#1796](https://github.com/0xPabloLI/inside-china-ai/issues/1796)) ([#1802](https://github.com/0xPabloLI/inside-china-ai/issues/1802)) ([2585621](https://github.com/0xPabloLI/inside-china-ai/commit/2585621182b16da971ea95a42e2b391e15868a31))

## [2.2.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v2.1.1...tanstack_start_ts-v2.2.0) (2026-12-06)


### Features

* **short-video:** gate delivery on rendered subtitle pixels ([#1782](https://github.com/0xPabloLI/inside-china-ai/issues/1782)) ([#1797](https://github.com/0xPabloLI/inside-china-ai/issues/1797)) ([03b878d](https://github.com/0xPabloLI/inside-china-ai/commit/03b878d078b0db1b278d0905c53240e92117fb6d))


### Bug Fixes

* **hook:** claim-led hook reads as one headline, not a smeared slide ([bcd46e6](https://github.com/0xPabloLI/inside-china-ai/commit/bcd46e643508b20f44dc1806f5a4e54b6584985f))
* **hook:** claim-led hook reads as one headline, not a smeared slide ([2874971](https://github.com/0xPabloLI/inside-china-ai/commit/2874971eea3f1514be07b2759e2595b97b86d1a0))
* **light:** claim takes a shadow-only light family, not a scene-local copy ([d4078a7](https://github.com/0xPabloLI/inside-china-ai/commit/d4078a794dd4adbaa15067c28cde78894ee90d17))

## [2.1.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v2.1.0...tanstack_start_ts-v2.1.1) (2026-12-06)


### Bug Fixes

* **qc:** gate contain-band coverage and whole-cut pace spread; fix quote size, deco dots, black card ([f7557a2](https://github.com/0xPabloLI/inside-china-ai/commit/f7557a251c585ef6b05a8fb195e798b5c316ba40))
* **qc:** 证据卡覆盖率 + 整片语速极差硬门; 修引言字号/装饰点/黑边 ([501d666](https://github.com/0xPabloLI/inside-china-ai/commit/501d6665c5b6387988bf46168e8bc6337bf8400e)), closes [#1793](https://github.com/0xPabloLI/inside-china-ai/issues/1793)

## [2.1.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v2.0.3...tanstack_start_ts-v2.1.0) (2026-12-06)


### Features

* **microdrama:** 7-panel wall + 14-cut 47s cut ([#1771](https://github.com/0xPabloLI/inside-china-ai/issues/1771)) ([#1789](https://github.com/0xPabloLI/inside-china-ai/issues/1789)) ([582e4f6](https://github.com/0xPabloLI/inside-china-ai/commit/582e4f62804f38467966c898d10da9db4e53fb3d))

## [2.0.3](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v2.0.2...tanstack_start_ts-v2.0.3) (2026-12-06)


### Bug Fixes

* **tts:** fresh-probe gate before deleting a queued kernel; drop dead deps seams ([d161543](https://github.com/0xPabloLI/inside-china-ai/commit/d1615434fdf8776e77c400daa75cd765f3a1758a))
* **tts:** reclaim orphan QUEUED kernels and probe Colab reachability ([#1785](https://github.com/0xPabloLI/inside-china-ai/issues/1785)) ([98db19b](https://github.com/0xPabloLI/inside-china-ai/commit/98db19bf2cb33f38e4df095ffdd1f0f591d86cf2))
* **tts:** 回收遗留 QUEUED 内核 + Colab 控制面探测 ([03f6c1b](https://github.com/0xPabloLI/inside-china-ai/commit/03f6c1bf8a0ac1b0028fc375ce930799c614c1c9))

## [2.0.2](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v2.0.1...tanstack_start_ts-v2.0.2) (2026-12-06)


### Bug Fixes

* **short-video:** resolve ffmpeg-full from PATH on Linux ([37a3516](https://github.com/0xPabloLI/inside-china-ai/commit/37a351651a8cd8c8984e89952ccaadd840b9d986))
* **short-video:** resolve ffmpeg-full from PATH on Linux ([37e948e](https://github.com/0xPabloLI/inside-china-ai/commit/37e948e59adfe67bfd36fa0be0095a15e483daff))
* **short-video:** resolve the Linux ffmpeg-full from PATH ([60aa25d](https://github.com/0xPabloLI/inside-china-ai/commit/60aa25d0ecf6c84e187169de4c891eddb8a0415d))

## [2.0.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v2.0.0...tanstack_start_ts-v2.0.1) (2026-12-06)


### Bug Fixes

* **tts:** block edge-tts / say unless the template voice is explicitly accepted ([bd1e231](https://github.com/0xPabloLI/inside-china-ai/commit/bd1e23113e781d26626fdc83fab72b0ee4577b35))

## [2.0.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.150.0...tanstack_start_ts-v2.0.0) (2026-12-06)


### ⚠ BREAKING CHANGES

* **short-video:** drop the title field from publish packages

### Bug Fixes

* **short-video:** keep frame extraction ffmpeg-tolerant and preserve Part n/N ([97cb4d3](https://github.com/0xPabloLI/inside-china-ai/commit/97cb4d34438836ef7d619a917aae289847819f7c))
* **short-video:** run on Linux, and keep TTS on CUDA when the Kaggle queue stalls ([660bb5f](https://github.com/0xPabloLI/inside-china-ai/commit/660bb5faae60d9b36404d7a8b2f2ce2601e590f9))


### Code Refactoring

* **short-video:** drop the title field from publish packages ([6c915df](https://github.com/0xPabloLI/inside-china-ai/commit/6c915df7c1fef63e67c01f0068dce7c301e1717a))

## [1.150.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.149.0...tanstack_start_ts-v1.150.0) (2026-12-05)


### Features

* **short-video:** visual density gate for culture packs ([#1746](https://github.com/0xPabloLI/inside-china-ai/issues/1746)) ([#1763](https://github.com/0xPabloLI/inside-china-ai/issues/1763)) ([163b939](https://github.com/0xPabloLI/inside-china-ai/commit/163b9391f650b0df44aba9d2a0e9c6bda1accb8f))

## [1.149.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.148.0...tanstack_start_ts-v1.149.0) (2026-12-05)


### Features

* **short-video:** add text-safe media placement contract ([#1757](https://github.com/0xPabloLI/inside-china-ai/issues/1757)) ([aa932f1](https://github.com/0xPabloLI/inside-china-ai/commit/aa932f19c1e4ee06f8d8c80badd6b58ed415450e))
* **short-video:** make text-safe contract geometric and reject wrapping bars ([#1750](https://github.com/0xPabloLI/inside-china-ai/issues/1750)) ([#1760](https://github.com/0xPabloLI/inside-china-ai/issues/1760)) ([5d52704](https://github.com/0xPabloLI/inside-china-ai/commit/5d52704514406adbdbc77da627133008e13f7737))
* **short-video:** rank hook by measured motion energy ([#1744](https://github.com/0xPabloLI/inside-china-ai/issues/1744)) ([#1756](https://github.com/0xPabloLI/inside-china-ai/issues/1756)) ([9bd8fb7](https://github.com/0xPabloLI/inside-china-ai/commit/9bd8fb770a91147d5c25a6413c66e24e5dbc98b2))

## [1.148.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.147.0...tanstack_start_ts-v1.148.0) (2026-12-04)


### Features

* **short-video:** landscape crop gate and catalog coverage report ([#1696](https://github.com/0xPabloLI/inside-china-ai/issues/1696) Phase 3) ([#1753](https://github.com/0xPabloLI/inside-china-ai/issues/1753)) ([843057e](https://github.com/0xPabloLI/inside-china-ai/commit/843057ed40d1ab778dae9d1fec9b6dc97b13587a))

## [1.147.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.146.0...tanstack_start_ts-v1.147.0) (2026-12-04)


### Features

* **short-video:** whole-image media, event shot coverage, and one-block captions ([#1751](https://github.com/0xPabloLI/inside-china-ai/issues/1751)) ([be7238c](https://github.com/0xPabloLI/inside-china-ai/commit/be7238ceb2918f7f44411a48fb1d4acb0b95909e))

## [1.146.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.145.0...tanstack_start_ts-v1.146.0) (2026-12-04)


### Features

* **short-video:** 2C-2 detector regression + flat-background review band ([#1711](https://github.com/0xPabloLI/inside-china-ai/issues/1711)) ([#1745](https://github.com/0xPabloLI/inside-china-ai/issues/1745)) ([f5c7beb](https://github.com/0xPabloLI/inside-china-ai/commit/f5c7bebee0de767e833a35f8b6aafdca6668a420))
* **short-video:** 2C-5 vertical text audit + 42-clip OCR backfill ([#1711](https://github.com/0xPabloLI/inside-china-ai/issues/1711)) ([#1747](https://github.com/0xPabloLI/inside-china-ai/issues/1747)) ([c3cdf87](https://github.com/0xPabloLI/inside-china-ai/commit/c3cdf8774d594e06fb821173a5da1d1c47845176))
* **short-video:** backfill seven vertical cohorts + news-entity coverage matrix ([#1711](https://github.com/0xPabloLI/inside-china-ai/issues/1711)) ([#1743](https://github.com/0xPabloLI/inside-china-ai/issues/1743)) ([74f33e7](https://github.com/0xPabloLI/inside-china-ai/commit/74f33e7d703ec147751afabc2bfa7c116e411e52))
* **short-video:** native vertical pool + harvest CLI ([#1711](https://github.com/0xPabloLI/inside-china-ai/issues/1711)) ([#1741](https://github.com/0xPabloLI/inside-china-ai/issues/1741)) ([3565469](https://github.com/0xPabloLI/inside-china-ai/commit/35654691ba9cf7554d3b04b7420801e784463fdf))
* **short-video:** promote narrative-arc to FAIL with chart-at-peak exception ([#1737](https://github.com/0xPabloLI/inside-china-ai/issues/1737)) ([#1740](https://github.com/0xPabloLI/inside-china-ai/issues/1740)) ([f1f7330](https://github.com/0xPabloLI/inside-china-ai/commit/f1f73306106dd0217c66845885381c2a2d313dd8))
* **vertical:** platform adapters for Bilibili/Douyin/TikTok/Xiaohongshu ([#1711](https://github.com/0xPabloLI/inside-china-ai/issues/1711) 2C-6) ([#1748](https://github.com/0xPabloLI/inside-china-ai/issues/1748)) ([309b49e](https://github.com/0xPabloLI/inside-china-ai/commit/309b49ec9fd0dc598b44a3171b39e82d6883c170))

## [1.145.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.144.0...tanstack_start_ts-v1.145.0) (2026-12-03)


### Features

* **short-video:** promote chart-claim/attention gates, backfill arcRole ([#1728](https://github.com/0xPabloLI/inside-china-ai/issues/1728)) ([4cb9793](https://github.com/0xPabloLI/inside-china-ai/commit/4cb97937cbc29d5365e17dff10bb979258ace0d2))

## [1.144.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.143.2...tanstack_start_ts-v1.144.0) (2026-12-03)


### Features

* **content:** add shared de-AI gate and writing skill ([#1729](https://github.com/0xPabloLI/inside-china-ai/issues/1729)) ([4d34170](https://github.com/0xPabloLI/inside-china-ai/commit/4d34170357061f8b3241e40699c1e80750f6a467))
* **short-video:** census the three advisory layout gates over every pack ([#1730](https://github.com/0xPabloLI/inside-china-ai/issues/1730)) ([e3e611e](https://github.com/0xPabloLI/inside-china-ai/commit/e3e611e3b5880eb3287e614cd93bb4b1bdbb5735))


### Bug Fixes

* **content:** replace AI vocabulary in Doubao article ([#1723](https://github.com/0xPabloLI/inside-china-ai/issues/1723)) ([#1731](https://github.com/0xPabloLI/inside-china-ai/issues/1731)) ([ec0c209](https://github.com/0xPabloLI/inside-china-ai/commit/ec0c209d5490a1b214eb97745017bc1bba69a938))

## [1.143.2](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.143.1...tanstack_start_ts-v1.143.2) (2026-12-03)


### Bug Fixes

* **deps:** patch cross-spawn and ws security advisories ([#1725](https://github.com/0xPabloLI/inside-china-ai/issues/1725)) ([b14975e](https://github.com/0xPabloLI/inside-china-ai/commit/b14975eeddcedb15af6ee92a79ffc2b224b8ea5c))

## [1.143.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.143.0...tanstack_start_ts-v1.143.1) (2026-12-03)


### Bug Fixes

* **short-video:** land local content backlog ([#1720](https://github.com/0xPabloLI/inside-china-ai/issues/1720)) ([c30a5d3](https://github.com/0xPabloLI/inside-china-ai/commit/c30a5d3d48f71c922f65f76f891d69f8eccf59a5))

## [1.143.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.142.0...tanstack_start_ts-v1.143.0) (2026-12-03)


### Features

* **sources:** add 29 domestic Bilibili channels for 30 seed entities ([#1707](https://github.com/0xPabloLI/inside-china-ai/issues/1707)) ([#1716](https://github.com/0xPabloLI/inside-china-ai/issues/1716)) ([6ab30e7](https://github.com/0xPabloLI/inside-china-ai/commit/6ab30e7ae176e58c0c6e4ee5449e6f1e2c63cfca))

## [1.142.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.141.0...tanstack_start_ts-v1.142.0) (2026-12-03)


### Features

* **short-video:** default to 30-40s cuts and publish local main backlog ([7c652e7](https://github.com/0xPabloLI/inside-china-ai/commit/7c652e7863e5b560e3a6e220c3a7eda590a370df))
* **short-video:** default to 30-40s cuts and publish local main backlog ([#1717](https://github.com/0xPabloLI/inside-china-ai/issues/1717)) ([7c652e7](https://github.com/0xPabloLI/inside-china-ai/commit/7c652e7863e5b560e3a6e220c3a7eda590a370df))


### Bug Fixes

* **short-video:** keep legacy packs' aggregate unchanged by the reason gate ([02b7e55](https://github.com/0xPabloLI/inside-china-ai/commit/02b7e55cbc73d3beb9046220c04171742ac93d6b))

## [1.141.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.140.0...tanstack_start_ts-v1.141.0) (2026-12-03)


### Features

* **short-video:** translate evidence screenshots at the text layer ([#1706](https://github.com/0xPabloLI/inside-china-ai/issues/1706)) ([e2897a8](https://github.com/0xPabloLI/inside-china-ai/commit/e2897a8b448e1e7dc1c4efa8a24ac90ab34ac20e))
* **sources:** census ten official YouTube shorts for vertical ratio ([#1709](https://github.com/0xPabloLI/inside-china-ai/issues/1709)) ([c4c99a1](https://github.com/0xPabloLI/inside-china-ai/commit/c4c99a1a261edd046f21ac5f1d83809fffd90e5f))
* **video:** gate bitmap language in English packs ([#1712](https://github.com/0xPabloLI/inside-china-ai/issues/1712)) ([#1713](https://github.com/0xPabloLI/inside-china-ai/issues/1713)) ([cd7aaeb](https://github.com/0xPabloLI/inside-china-ai/commit/cd7aaeb3758e7e65c8091a8512b5b5f2294a0a65))


### Bug Fixes

* **video:** namespace audio staging per render ([#1714](https://github.com/0xPabloLI/inside-china-ai/issues/1714)) ([#1715](https://github.com/0xPabloLI/inside-china-ai/issues/1715)) ([2cc542f](https://github.com/0xPabloLI/inside-china-ai/commit/2cc542f35d50215cb04890e82e36fe225477514f))

## [1.140.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.139.0...tanstack_start_ts-v1.140.0) (2026-12-02)


### Features

* **short-video:** 实体 → 竖屏源注册表（最小版） ([#1704](https://github.com/0xPabloLI/inside-china-ai/issues/1704)) ([4fb3b37](https://github.com/0xPabloLI/inside-china-ai/commit/4fb3b3773b90f27a0156948ed69e914cbba4e07d))

## [1.139.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.138.0...tanstack_start_ts-v1.139.0) (2026-12-02)


### Features

* **trends:** archive WeChat RSS feed items across runs ([#1682](https://github.com/0xPabloLI/inside-china-ai/issues/1682)) ([#1690](https://github.com/0xPabloLI/inside-china-ai/issues/1690)) ([a49722e](https://github.com/0xPabloLI/inside-china-ai/commit/a49722ec128972f243a60e5b154d8413f4f08fa1))


### Bug Fixes

* **short-video:** resolve colima under restricted PATH and record service-unavailable ([#1693](https://github.com/0xPabloLI/inside-china-ai/issues/1693)) ([84b4cb4](https://github.com/0xPabloLI/inside-china-ai/commit/84b4cb4f857b597e938bfe66fedd7f0964b6e395))

## [1.138.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.137.1...tanstack_start_ts-v1.138.0) (2026-12-02)


### Features

* **trends:** gate trend topics by subject country ([#1683](https://github.com/0xPabloLI/inside-china-ai/issues/1683)) ([15ac9f5](https://github.com/0xPabloLI/inside-china-ai/commit/15ac9f51fe32ab4acfc62a11af709292d1d29b80))

## [1.137.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.137.0...tanstack_start_ts-v1.137.1) (2026-12-01)


### Bug Fixes

* **trends:** distinguish unconfigured sources and locale-match trend queries ([#1663](https://github.com/0xPabloLI/inside-china-ai/issues/1663)) ([#1681](https://github.com/0xPabloLI/inside-china-ai/issues/1681)) ([9d9f10e](https://github.com/0xPabloLI/inside-china-ai/commit/9d9f10e4a1c61337d9a2333e6c99d96369d8d45d))

## [1.137.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.136.0...tanstack_start_ts-v1.137.0) (2026-12-01)


### Features

* **short-video:** wire hook take audition behind HOOK_AUDITION ([#1654](https://github.com/0xPabloLI/inside-china-ai/issues/1654)) ([#1676](https://github.com/0xPabloLI/inside-china-ai/issues/1676)) ([aad15b5](https://github.com/0xPabloLI/inside-china-ai/commit/aad15b5347197ee7007033aa9b5f6a227841e6fc))

## [1.136.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.135.1...tanstack_start_ts-v1.136.0) (2026-12-01)


### Features

* **trends:** carry WeChat article bodies into the topic pool ([#1675](https://github.com/0xPabloLI/inside-china-ai/issues/1675)) ([90f2b60](https://github.com/0xPabloLI/inside-china-ai/commit/90f2b608a3b13b686c84b5e2649ea74081b2630c))

## [1.135.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.135.0...tanstack_start_ts-v1.135.1) (2026-12-01)


### Bug Fixes

* **short-video:** stop the CDP page probe from condemning API-primary sources ([#1671](https://github.com/0xPabloLI/inside-china-ai/issues/1671)) ([01d228a](https://github.com/0xPabloLI/inside-china-ai/commit/01d228a4d2802502aa08adfede9371b25240d3b0))

## [1.135.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.134.0...tanstack_start_ts-v1.135.0) (2026-12-01)


### Features

* **short-video:** keep every hook picture clear of text — gate covers images, 11 packs migrated ([#1661](https://github.com/0xPabloLI/inside-china-ai/issues/1661)) ([#1668](https://github.com/0xPabloLI/inside-china-ai/issues/1668)) ([020b217](https://github.com/0xPabloLI/inside-china-ai/commit/020b2178f8df98107fbd915b964a4af9d389a998))


### Bug Fixes

* **short-video:** catch added onset syllables in the ASR word gate ([#1666](https://github.com/0xPabloLI/inside-china-ai/issues/1666)) ([#1667](https://github.com/0xPabloLI/inside-china-ai/issues/1667)) ([0a37118](https://github.com/0xPabloLI/inside-china-ai/commit/0a3711813ab1fd97d31f505cbd9dcee3112fc2e9))

## [1.134.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.133.0...tanstack_start_ts-v1.134.0) (2026-12-01)


### Features

* **short-video:** hook take audition — sample N takes, rank by measurement ([#1654](https://github.com/0xPabloLI/inside-china-ai/issues/1654)) ([ab78ca7](https://github.com/0xPabloLI/inside-china-ai/commit/ab78ca7793cea35a8b2e69994e79e5bbc67e8e50))

## [1.133.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.132.1...tanstack_start_ts-v1.133.0) (2026-12-01)


### Features

* **short-video:** measured hook-emphasis DSP behind a flag + 6-hook A/B ([#1654](https://github.com/0xPabloLI/inside-china-ai/issues/1654)) ([c19e36a](https://github.com/0xPabloLI/inside-china-ai/commit/c19e36a12586950bb31d39d17e4e7cb03f961d4f))

## [1.132.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.132.0...tanstack_start_ts-v1.132.1) (2026-11-30)


### Bug Fixes

* **short-video:** restore kaggle CLI call and cover the build-poll gates ([#1652](https://github.com/0xPabloLI/inside-china-ai/issues/1652)) ([beca4b6](https://github.com/0xPabloLI/inside-china-ai/commit/beca4b6643c2e48dfd358a3f84703e828765d171))

## [1.132.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.131.0...tanstack_start_ts-v1.132.0) (2026-11-30)


### Features

* **short-video:** 同一支片内底板一致，blur/flat 混用给 WARN ([#1650](https://github.com/0xPabloLI/inside-china-ai/issues/1650)) ([#1653](https://github.com/0xPabloLI/inside-china-ai/issues/1653)) ([49126eb](https://github.com/0xPabloLI/inside-china-ai/commit/49126eb2cf42ae629442e8241f4e7f94898f1dbe))

## [1.131.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.130.0...tanstack_start_ts-v1.131.0) (2026-11-30)


### Features

* **short-video:** bound sourcing concurrency for yt-dlp search and downloads ([#1627](https://github.com/0xPabloLI/inside-china-ai/issues/1627) T2) ([#1646](https://github.com/0xPabloLI/inside-china-ai/issues/1646)) ([e090279](https://github.com/0xPabloLI/inside-china-ai/commit/e090279c465e98862f2b5c9c2087c24cbcdf423d))

## [1.130.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.129.0...tanstack_start_ts-v1.130.0) (2026-11-30)


### Features

* **short-video:** blind-review video pairs and highlight pre-registration ([#1644](https://github.com/0xPabloLI/inside-china-ai/issues/1644)) ([7c91d4a](https://github.com/0xPabloLI/inside-china-ai/commit/7c91d4a6aec677b7b3c0aef5b51929e56007c523))

## [1.129.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.128.0...tanstack_start_ts-v1.129.0) (2026-11-29)


### Features

* **short-video:** add per-stage sourcing timing probe ([#1627](https://github.com/0xPabloLI/inside-china-ai/issues/1627) T1) ([#1640](https://github.com/0xPabloLI/inside-china-ai/issues/1640)) ([0d6b5aa](https://github.com/0xPabloLI/inside-china-ai/commit/0d6b5aa7924954ec3dbafecc3d7b0361bc91c194))

## [1.128.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.127.2...tanstack_start_ts-v1.128.0) (2026-11-29)


### Features

* **short-video:** highlight-cut recipe and 35-45s planner ([#1626](https://github.com/0xPabloLI/inside-china-ai/issues/1626)) ([#1635](https://github.com/0xPabloLI/inside-china-ai/issues/1635)) ([e4b8fb0](https://github.com/0xPabloLI/inside-china-ai/commit/e4b8fb0d015aa8417bc70a2448af0d6f562b43c5))
* **short-video:** 证据视频平底（fill: "flat"），去掉模糊玻璃面 ([#1634](https://github.com/0xPabloLI/inside-china-ai/issues/1634)) ([#1636](https://github.com/0xPabloLI/inside-china-ai/issues/1636)) ([386e2eb](https://github.com/0xPabloLI/inside-china-ai/commit/386e2eb75d381e567789da6aafa27c5d6661f7f2))

## [1.127.2](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.127.1...tanstack_start_ts-v1.127.2) (2026-11-29)


### Bug Fixes

* **short-video:** require media-first for landscape 16:9 evidence video ([#1625](https://github.com/0xPabloLI/inside-china-ai/issues/1625)) ([#1630](https://github.com/0xPabloLI/inside-china-ai/issues/1630)) ([43708e9](https://github.com/0xPabloLI/inside-china-ai/commit/43708e90bcf9e4f6d3bac33df02c146c22b7b390))

## [1.127.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.127.0...tanstack_start_ts-v1.127.1) (2026-11-29)


### Bug Fixes

* **api:** require a server-only cron secret for public hooks ([#1600](https://github.com/0xPabloLI/inside-china-ai/issues/1600)) ([#1608](https://github.com/0xPabloLI/inside-china-ai/issues/1608)) ([101c180](https://github.com/0xPabloLI/inside-china-ai/commit/101c180d5b51086ec58b01e57ab52bfa4cb3dd7e))

## [1.127.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.126.0...tanstack_start_ts-v1.127.0) (2026-11-29)


### Features

* **short-video:** add asset-order advisory and open CapCut with its demo ([#1621](https://github.com/0xPabloLI/inside-china-ai/issues/1621)) ([#1622](https://github.com/0xPabloLI/inside-china-ai/issues/1622)) ([cf60f4d](https://github.com/0xPabloLI/inside-china-ai/commit/cf60f4d38738ecb2624e7728d80151ff8bfe4506))

## [1.126.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.125.0...tanstack_start_ts-v1.126.0) (2026-11-29)


### Features

* **short-video:** publish-time hashtag quality gate with category allowlist ([#1580](https://github.com/0xPabloLI/inside-china-ai/issues/1580)) ([#1618](https://github.com/0xPabloLI/inside-china-ai/issues/1618)) ([4660337](https://github.com/0xPabloLI/inside-china-ai/commit/46603371dd718df74f476e0983912a24e75be1af))

## [1.125.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.124.3...tanstack_start_ts-v1.125.0) (2026-11-28)


### Features

* **tts:** prebuild the Colab model cache and keep long runs alive ([#1537](https://github.com/0xPabloLI/inside-china-ai/issues/1537)) ([#1613](https://github.com/0xPabloLI/inside-china-ai/issues/1613)) ([1c83492](https://github.com/0xPabloLI/inside-china-ai/commit/1c834928a4a9ed3116b95b851fd3deddd748edb9))

## [1.124.3](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.124.2...tanstack_start_ts-v1.124.3) (2026-11-28)


### Bug Fixes

* **tts:** measure say/edge-tts duration through FFPROBE_BIN ([#1599](https://github.com/0xPabloLI/inside-china-ai/issues/1599)) ([7798f08](https://github.com/0xPabloLI/inside-china-ai/commit/7798f081e5bedf3dfb946e8d7f70337df0f17b96))

## [1.124.2](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.124.1...tanstack_start_ts-v1.124.2) (2026-11-28)


### Bug Fixes

* **video:** route shell execution through argv and one quoting seam ([#1598](https://github.com/0xPabloLI/inside-china-ai/issues/1598)) ([#1609](https://github.com/0xPabloLI/inside-china-ai/issues/1609)) ([03ece53](https://github.com/0xPabloLI/inside-china-ai/commit/03ece534d463af66a05367f9fa89f23f1a435f9e))

## [1.124.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.124.0...tanstack_start_ts-v1.124.1) (2026-11-28)


### Bug Fixes

* **tts:** ignore stale Kaggle poll-status in the lane ledger ([#1566](https://github.com/0xPabloLI/inside-china-ai/issues/1566)) ([#1605](https://github.com/0xPabloLI/inside-china-ai/issues/1605)) ([7966821](https://github.com/0xPabloLI/inside-china-ai/commit/796682196ddd461ca0a0c0bb76db28797305758d))

## [1.124.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.123.2...tanstack_start_ts-v1.124.0) (2026-11-28)


### Features

* **tts:** per-run and per-session lane ledger ([#1566](https://github.com/0xPabloLI/inside-china-ai/issues/1566)) ([#1602](https://github.com/0xPabloLI/inside-china-ai/issues/1602)) ([88a963c](https://github.com/0xPabloLI/inside-china-ai/commit/88a963c98acd77073cf60fde414b4a6b08ce4566))

## [1.123.2](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.123.1...tanstack_start_ts-v1.123.2) (2026-11-27)


### Bug Fixes

* **video:** close the [#1591](https://github.com/0xPabloLI/inside-china-ai/issues/1591) PATH boundary and audit leftovers ([#1594](https://github.com/0xPabloLI/inside-china-ai/issues/1594)) ([c3e100a](https://github.com/0xPabloLI/inside-china-ai/commit/c3e100a76d182000ad1af6e09d26ae091adae06e))

## [1.123.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.123.0...tanstack_start_ts-v1.123.1) (2026-11-27)


### Bug Fixes

* **audio:** route decode and measurement through FFMPEG_BIN ([#1582](https://github.com/0xPabloLI/inside-china-ai/issues/1582)) ([#1587](https://github.com/0xPabloLI/inside-china-ai/issues/1587)) ([dcafce3](https://github.com/0xPabloLI/inside-china-ai/commit/dcafce33512df9043bc8e68a365d4c7f0b5b4621))
* **video:** route verify/QA/BGM media calls through the ffmpeg resolver ([#1590](https://github.com/0xPabloLI/inside-china-ai/issues/1590)) ([6be743f](https://github.com/0xPabloLI/inside-china-ai/commit/6be743fd268ed5701c1e23906ab3b6aa16620a96))

## [1.123.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.122.0...tanstack_start_ts-v1.123.0) (2026-11-27)


### Features

* **topic:** probe official product pages for dynamic videoFit evidence ([#1583](https://github.com/0xPabloLI/inside-china-ai/issues/1583)) ([b90127d](https://github.com/0xPabloLI/inside-china-ai/commit/b90127d85e02287bd20131ee26397fbaae5b1f6e))

## [1.122.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.121.0...tanstack_start_ts-v1.122.0) (2026-11-27)


### Features

* **content:** add four packs and media-first rewrites ([#1579](https://github.com/0xPabloLI/inside-china-ai/issues/1579)) ([919bb70](https://github.com/0xPabloLI/inside-china-ai/commit/919bb7052c6593f42728afb7a676ffbfd8fafed8))

## [1.121.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.120.0...tanstack_start_ts-v1.121.0) (2026-11-27)


### Features

* **short-video:** evidence clips keep their own sound by default ([#1560](https://github.com/0xPabloLI/inside-china-ai/issues/1560)) ([#1576](https://github.com/0xPabloLI/inside-china-ai/issues/1576)) ([f62a28e](https://github.com/0xPabloLI/inside-china-ai/commit/f62a28ee083ebf7ae8754981499af0072aa7f4ea))

## [1.120.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.119.1...tanstack_start_ts-v1.120.0) (2026-11-27)


### Features

* **short-video:** full-width media-led hook band ([#1559](https://github.com/0xPabloLI/inside-china-ai/issues/1559)) ([#1573](https://github.com/0xPabloLI/inside-china-ai/issues/1573)) ([5f769f7](https://github.com/0xPabloLI/inside-china-ai/commit/5f769f75fbd3a9d313dbd0e9ec8e86e9387058cb))

## [1.119.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.119.0...tanstack_start_ts-v1.119.1) (2026-11-26)


### Bug Fixes

* **short-video:** header mutual-exclusion slots and general fixed-element collision gate ([#1561](https://github.com/0xPabloLI/inside-china-ai/issues/1561)) ([b6d51c7](https://github.com/0xPabloLI/inside-china-ai/commit/b6d51c7437959805ebd18eaf1fe77544e6f1b5e1))

## [1.119.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.118.0...tanstack_start_ts-v1.119.0) (2026-11-26)


### Features

* **short-video:** [#1562](https://github.com/0xPabloLI/inside-china-ai/issues/1562) 成片通知三态 review/auto/off + --approve 补推 ([#1569](https://github.com/0xPabloLI/inside-china-ai/issues/1569)) ([1393d46](https://github.com/0xPabloLI/inside-china-ai/commit/1393d4636c1cd571c3fbb653bf25082a306bf825))

## [1.118.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.117.0...tanstack_start_ts-v1.118.0) (2026-11-26)


### Features

* **short-video:** [#1528](https://github.com/0xPabloLI/inside-china-ai/issues/1528) R1+R2 —— tts-only 自包含 run + 单内核跨包 TTS 批量 ([#1565](https://github.com/0xPabloLI/inside-china-ai/issues/1565)) ([b07e43b](https://github.com/0xPabloLI/inside-china-ai/commit/b07e43b0b9f8615dd440678813498d6bc549dcac))

## [1.117.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.116.0...tanstack_start_ts-v1.117.0) (2026-11-26)


### Features

* **content:** media-first + native audio windows for the two legacy packs ([#1524](https://github.com/0xPabloLI/inside-china-ai/issues/1524) [#1525](https://github.com/0xPabloLI/inside-china-ai/issues/1525)) ([#1558](https://github.com/0xPabloLI/inside-china-ai/issues/1558)) ([73c93e8](https://github.com/0xPabloLI/inside-china-ai/commit/73c93e8e7431688b876d92e468b4b0b6285c396a))

## [1.116.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.115.2...tanstack_start_ts-v1.116.0) (2026-11-26)


### Features

* **short-video:** fail-closed audio policy gate ([#1555](https://github.com/0xPabloLI/inside-china-ai/issues/1555)) ([#1556](https://github.com/0xPabloLI/inside-china-ai/issues/1556)) ([f645e2d](https://github.com/0xPabloLI/inside-china-ai/commit/f645e2d6fe65da5c4d39103a6db6cec63d432f23))

## [1.115.2](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.115.1...tanstack_start_ts-v1.115.2) (2026-11-26)


### Bug Fixes

* **short-video:** restore the caption notify seam dropped by the [#1531](https://github.com/0xPabloLI/inside-china-ai/issues/1531) merge ([#1530](https://github.com/0xPabloLI/inside-china-ai/issues/1530)) ([#1553](https://github.com/0xPabloLI/inside-china-ai/issues/1553)) ([8d7b243](https://github.com/0xPabloLI/inside-china-ai/commit/8d7b2439551933fbf2ca6fee63a3271dc5135171))

## [1.115.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.115.0...tanstack_start_ts-v1.115.1) (2026-11-26)


### Bug Fixes

* **short-video:** materialize TTS sidecars and alignment into the run dir ([#1531](https://github.com/0xPabloLI/inside-china-ai/issues/1531)) ([#1550](https://github.com/0xPabloLI/inside-china-ai/issues/1550)) ([844bd70](https://github.com/0xPabloLI/inside-china-ai/commit/844bd70191d4f7caeccb894df623e7ec10647c06))

## [1.115.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.114.0...tanstack_start_ts-v1.115.0) (2026-11-26)


### Features

* **ci:** upgrade Node baseline to 26 and pin poll handoff clock ([#1548](https://github.com/0xPabloLI/inside-china-ai/issues/1548)) ([464e151](https://github.com/0xPabloLI/inside-china-ai/commit/464e151c0cc0c517110c1d52cfca059a1cb805ab))

## [1.114.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.113.0...tanstack_start_ts-v1.114.0) (2026-11-26)


### Features

* **short-video:** select the TikTok upload file through macOS NSOpenPanel ([#1453](https://github.com/0xPabloLI/inside-china-ai/issues/1453)) ([5bbf27d](https://github.com/0xPabloLI/inside-china-ai/commit/5bbf27d5a9156d885e9f250c20d7183a8c2149aa))


### Bug Fixes

* **security:** place the urllib suppression on its own line ([903520e](https://github.com/0xPabloLI/inside-china-ai/commit/903520eebcd3ca854bd74ee5ab393c4fcea796d5))
* **security:** remove hardcoded HMAC key and gate the cache URL ([dbc330d](https://github.com/0xPabloLI/inside-china-ai/commit/dbc330d335b86a920d9dea22cc466836196f3e1a))

## [1.113.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.112.1...tanstack_start_ts-v1.113.0) (2026-11-25)


### Features

* **short-video:** add hook visual priority editorial check ([#1542](https://github.com/0xPabloLI/inside-china-ai/issues/1542)) ([#1544](https://github.com/0xPabloLI/inside-china-ai/issues/1544)) ([cf17355](https://github.com/0xPabloLI/inside-china-ai/commit/cf17355263ebe97e04db1832d46307ebc34a3209))

## [1.112.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.112.0...tanstack_start_ts-v1.112.1) (2026-11-25)


### Bug Fixes

* **video:** remove media dimming at the render root ([#1540](https://github.com/0xPabloLI/inside-china-ai/issues/1540)) ([#1541](https://github.com/0xPabloLI/inside-china-ai/issues/1541)) ([db424c2](https://github.com/0xPabloLI/inside-china-ai/commit/db424c235fc59e6ae895ab6d4c37c8126b0c30e1))

## [1.112.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.111.1...tanstack_start_ts-v1.112.0) (2026-11-24)


### Features

* **video:** enforce shadow-free cards and competition demos ([#1538](https://github.com/0xPabloLI/inside-china-ai/issues/1538)) ([e04f92f](https://github.com/0xPabloLI/inside-china-ai/commit/e04f92f867b8dc57f3eb8444c7815ba9e8817497))

## [1.111.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.111.0...tanstack_start_ts-v1.111.1) (2026-11-24)


### Bug Fixes

* **video:** keep media cards free of frame scrim gradients ([#1535](https://github.com/0xPabloLI/inside-china-ai/issues/1535)) ([967a9c2](https://github.com/0xPabloLI/inside-china-ai/commit/967a9c2eebd312a1bb685270c8d91bd3898a3e0f)), closes [#1524](https://github.com/0xPabloLI/inside-china-ai/issues/1524)

## [1.111.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.110.0...tanstack_start_ts-v1.111.0) (2026-11-24)


### Features

* **video:** 原片原声窗口与旁白 ducking ([#1533](https://github.com/0xPabloLI/inside-china-ai/issues/1533)) ([abcf797](https://github.com/0xPabloLI/inside-china-ai/commit/abcf7972feae6736ddb264d5a7786c1bb93befe9)), closes [#1524](https://github.com/0xPabloLI/inside-china-ai/issues/1524) [#1525](https://github.com/0xPabloLI/inside-china-ai/issues/1525)

## [1.110.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.109.0...tanstack_start_ts-v1.110.0) (2026-11-24)


### Features

* **video:** media-first 版式——画面铺满画幅、文案减量 ([#1529](https://github.com/0xPabloLI/inside-china-ai/issues/1529)) ([cfcdf19](https://github.com/0xPabloLI/inside-china-ai/commit/cfcdf19e5a91f59da747e9145a4ac96d7862d706)), closes [#1524](https://github.com/0xPabloLI/inside-china-ai/issues/1524)

## [1.109.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.108.0...tanstack_start_ts-v1.109.0) (2026-11-24)


### Features

* **render:** incremental Remotion renders by dirty scene ([#228](https://github.com/0xPabloLI/inside-china-ai/issues/228) ③) ([#1523](https://github.com/0xPabloLI/inside-china-ai/issues/1523)) ([0b573ab](https://github.com/0xPabloLI/inside-china-ai/commit/0b573abce81cc2304f3e7060bad00c1dc07cc55c))

## [1.108.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.107.0...tanstack_start_ts-v1.108.0) (2026-11-24)


### Features

* **tts:** reuse a prebuilt site-packages dataset to skip cold pip install ([#1520](https://github.com/0xPabloLI/inside-china-ai/issues/1520)) ([#1521](https://github.com/0xPabloLI/inside-china-ai/issues/1521)) ([3dccb4b](https://github.com/0xPabloLI/inside-china-ai/commit/3dccb4bd592708349df0b8d9ae8f80d838f5f56f))

## [1.107.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.106.0...tanstack_start_ts-v1.107.0) (2026-11-23)


### Features

* **tts:** reuse a warm Kaggle kernel for gate retries ([#1515](https://github.com/0xPabloLI/inside-china-ai/issues/1515)) ([#1518](https://github.com/0xPabloLI/inside-china-ai/issues/1518)) ([f21aa64](https://github.com/0xPabloLI/inside-china-ai/commit/f21aa64382166d6495e1d893557188f57bee14a5))

## [1.106.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.105.0...tanstack_start_ts-v1.106.0) (2026-11-23)


### Features

* **tts:** step-1-tts 八子步计时，实测重试冷启占尾巴 58%（[#1514](https://github.com/0xPabloLI/inside-china-ai/issues/1514)） ([#1516](https://github.com/0xPabloLI/inside-china-ai/issues/1516)) ([ece93a4](https://github.com/0xPabloLI/inside-china-ai/commit/ece93a4c4c52b4110b262c3bb7675d9b99a46d80))

## [1.105.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.104.0...tanstack_start_ts-v1.105.0) (2026-11-22)


### Features

* **video:** close [#733](https://github.com/0xPabloLI/inside-china-ai/issues/733) with amber underline and topic profiles ([#1509](https://github.com/0xPabloLI/inside-china-ai/issues/1509)) ([1177d19](https://github.com/0xPabloLI/inside-china-ai/commit/1177d19b0e2c44d08ec636e199cb9c7b4c5c1a7c))

## [1.104.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.103.0...tanstack_start_ts-v1.104.0) (2026-11-22)


### Features

* **short-video:** add underline legibility evidence and blind-review kit ([#733](https://github.com/0xPabloLI/inside-china-ai/issues/733) S2) ([#1506](https://github.com/0xPabloLI/inside-china-ai/issues/1506)) ([e893794](https://github.com/0xPabloLI/inside-china-ai/commit/e89379417bf38a748c44b64f81765d3cb672a523))

## [1.103.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.102.0...tanstack_start_ts-v1.103.0) (2026-11-22)


### Features

* **short-video:** explicit write-back for beat highlight ([#733](https://github.com/0xPabloLI/inside-china-ai/issues/733) S2) ([#1503](https://github.com/0xPabloLI/inside-china-ai/issues/1503)) ([267503d](https://github.com/0xPabloLI/inside-china-ai/commit/267503ddaf75518434c823cc037ae02c711598f6))

## [1.102.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.101.0...tanstack_start_ts-v1.102.0) (2026-11-22)


### Features

* **short-video:** screenAt bridge + reject dead highlight fields ([#733](https://github.com/0xPabloLI/inside-china-ai/issues/733) S2) ([#1501](https://github.com/0xPabloLI/inside-china-ai/issues/1501)) ([f67006c](https://github.com/0xPabloLI/inside-china-ai/commit/f67006c7746e41eb6503c80a6f5ffdf275e56b84))

## [1.101.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.100.0...tanstack_start_ts-v1.101.0) (2026-11-22)


### Features

* **short-video:** dry-run beat to highlight derivation ([#733](https://github.com/0xPabloLI/inside-china-ai/issues/733) S2) ([#1499](https://github.com/0xPabloLI/inside-china-ai/issues/1499)) ([136de4e](https://github.com/0xPabloLI/inside-china-ai/commit/136de4ed50b244488583ff614a744976f8ad6e99))

## [1.100.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.99.1...tanstack_start_ts-v1.100.0) (2026-11-21)


### Features

* **short-video:** semantic beat schema + validation for [#733](https://github.com/0xPabloLI/inside-china-ai/issues/733) S2 ([#1496](https://github.com/0xPabloLI/inside-china-ai/issues/1496)) ([2c3b0da](https://github.com/0xPabloLI/inside-china-ai/commit/2c3b0da128190d61ce757705265a02a69c13d405))


### Performance Improvements

* **remotion:** use &lt;Img&gt; for the primary image, 73s→55s on a real pack ([#1495](https://github.com/0xPabloLI/inside-china-ai/issues/1495)) ([bc65ca0](https://github.com/0xPabloLI/inside-china-ai/commit/bc65ca055225dc69b890e571ad68a986889d43d6))

## [1.99.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.99.0...tanstack_start_ts-v1.99.1) (2026-11-21)


### Performance Improvements

* **short-video:** skip sourcing when the search plan is unchanged ([#228](https://github.com/0xPabloLI/inside-china-ai/issues/228)) ([#1491](https://github.com/0xPabloLI/inside-china-ai/issues/1491)) ([00b1fb4](https://github.com/0xPabloLI/inside-china-ai/commit/00b1fb475ac9c7c6b2a8a36b53fc99a0e739f310))

## [1.99.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.98.0...tanstack_start_ts-v1.99.0) (2026-11-21)


### Features

* **short-video:** shot recipe cards derived from the render contract ([#733](https://github.com/0xPabloLI/inside-china-ai/issues/733) S1) ([#1488](https://github.com/0xPabloLI/inside-china-ai/issues/1488)) ([b66e561](https://github.com/0xPabloLI/inside-china-ai/commit/b66e5618096161845df8d6929d7a5eee1b402feb))

## [1.98.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.97.0...tanstack_start_ts-v1.98.0) (2026-11-21)


### Features

* **short-video:** hook 版式选版判据 + 跨期反重复 ([#1480](https://github.com/0xPabloLI/inside-china-ai/issues/1480)) ([#1485](https://github.com/0xPabloLI/inside-china-ai/issues/1485)) ([796cd8f](https://github.com/0xPabloLI/inside-china-ai/commit/796cd8fc161a0301c968d3390ead84edfbf2f6f3))

## [1.97.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.96.0...tanstack_start_ts-v1.97.0) (2026-11-21)


### Features

* **short-video:** industry context injection + MRL-2 fact gate ([#1479](https://github.com/0xPabloLI/inside-china-ai/issues/1479)) ([#1483](https://github.com/0xPabloLI/inside-china-ai/issues/1483)) ([7933168](https://github.com/0xPabloLI/inside-china-ai/commit/7933168401bce779bbfa4a08737e537e71d4e5e4))

## [1.96.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.95.0...tanstack_start_ts-v1.96.0) (2026-11-21)


### Features

* **short-video:** land the industry knowledge data layer ([#1478](https://github.com/0xPabloLI/inside-china-ai/issues/1478)) ([#1481](https://github.com/0xPabloLI/inside-china-ai/issues/1481)) ([48da850](https://github.com/0xPabloLI/inside-china-ai/commit/48da85060ff41cd9f90e4bc3014c3f2d709bc13b))

## [1.95.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.94.5...tanstack_start_ts-v1.95.0) (2026-11-20)


### Features

* **short-video:** give the avatar decision to the agent, record the reason ([#256](https://github.com/0xPabloLI/inside-china-ai/issues/256)) ([#1473](https://github.com/0xPabloLI/inside-china-ai/issues/1473)) ([ffad9ff](https://github.com/0xPabloLI/inside-china-ai/commit/ffad9ffe088bb1826737a4fb6dc1a72e392b43d7))

## [1.94.5](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.94.4...tanstack_start_ts-v1.94.5) (2026-11-20)


### Bug Fixes

* **subtitles:** treat CJK tokens as CJK when joining and breaking ([#1466](https://github.com/0xPabloLI/inside-china-ai/issues/1466)) ([#1467](https://github.com/0xPabloLI/inside-china-ai/issues/1467)) ([cf18389](https://github.com/0xPabloLI/inside-china-ai/commit/cf183893b70d839832d27caffc0322a9f4f45ee0))

## [1.94.4](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.94.3...tanstack_start_ts-v1.94.4) (2026-11-20)


### Bug Fixes

* **short-video:** drop dead text keys and name the real gate error ([#1463](https://github.com/0xPabloLI/inside-china-ai/issues/1463)) ([#1464](https://github.com/0xPabloLI/inside-china-ai/issues/1464)) ([e2ab892](https://github.com/0xPabloLI/inside-china-ai/commit/e2ab89263f7b38d795452d56ed7289e346adae92))

## [1.94.3](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.94.2...tanstack_start_ts-v1.94.3) (2026-11-20)


### Bug Fixes

* **short-video:** survive a silent track and retire dead text keys ([#1460](https://github.com/0xPabloLI/inside-china-ai/issues/1460)) ([#1461](https://github.com/0xPabloLI/inside-china-ai/issues/1461)) ([acdd0bd](https://github.com/0xPabloLI/inside-china-ai/commit/acdd0bd9a66dfddbed0f29e3166fe9710ea25cd3))

## [1.94.2](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.94.1...tanstack_start_ts-v1.94.2) (2026-11-20)


### Bug Fixes

* **subtitles:** merge crowded cue pairs across two lines ([#230](https://github.com/0xPabloLI/inside-china-ai/issues/230)) ([#1458](https://github.com/0xPabloLI/inside-china-ai/issues/1458)) ([dd1db52](https://github.com/0xPabloLI/inside-china-ai/commit/dd1db524981564fcf2cb13964d1b5ecb341b49ac))

## [1.94.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.94.0...tanstack_start_ts-v1.94.1) (2026-11-19)


### Bug Fixes

* **video:** calibrate relevance gate to narration-level support ([#1449](https://github.com/0xPabloLI/inside-china-ai/issues/1449)) ([#1454](https://github.com/0xPabloLI/inside-china-ai/issues/1454)) ([22162cb](https://github.com/0xPabloLI/inside-china-ai/commit/22162cb5caaf0a51e65a3d23cad86ac7dca85a69))

## [1.94.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.93.0...tanstack_start_ts-v1.94.0) (2026-11-19)


### Features

* **short-video:** add Qwen4-Max pack and consume blind-review preference ([350f62e](https://github.com/0xPabloLI/inside-china-ai/commit/350f62e9281c6b3d95fa010fd2c565cef3acc2f4))

## [1.93.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.92.0...tanstack_start_ts-v1.93.0) (2026-11-19)


### Features

* **search:** keep a bounded zero history in the source health log ([#322](https://github.com/0xPabloLI/inside-china-ai/issues/322)) ([#1450](https://github.com/0xPabloLI/inside-china-ai/issues/1450)) ([effa8b7](https://github.com/0xPabloLI/inside-china-ai/commit/effa8b7d7796b00f4e08c7467f79e09945079f67))

## [1.92.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.91.0...tanstack_start_ts-v1.92.0) (2026-11-19)


### Features

* **short-video:** bind publish receipts and migrate legacy runs ([#1432](https://github.com/0xPabloLI/inside-china-ai/issues/1432) S4/S5) ([#1446](https://github.com/0xPabloLI/inside-china-ai/issues/1446)) ([e012e08](https://github.com/0xPabloLI/inside-china-ai/commit/e012e0845e2ac3501e46caf71c9102132c0055fd))

## [1.91.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.90.0...tanstack_start_ts-v1.91.0) (2026-11-19)


### Features

* **short-video:** write run artifacts under runs/&lt;runId&gt; and read them back ([#1432](https://github.com/0xPabloLI/inside-china-ai/issues/1432) S2/S3) ([#1443](https://github.com/0xPabloLI/inside-china-ai/issues/1443)) ([0c31431](https://github.com/0xPabloLI/inside-china-ai/commit/0c3143182ba46f073a8989a730887b74ee8e98e9))

## [1.90.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.89.0...tanstack_start_ts-v1.90.0) (2026-11-19)


### Features

* **short-video:** add run-scoped artifact history core ([#1432](https://github.com/0xPabloLI/inside-china-ai/issues/1432)) ([#1441](https://github.com/0xPabloLI/inside-china-ai/issues/1441)) ([619d53e](https://github.com/0xPabloLI/inside-china-ai/commit/619d53ed92c9f04df11a59e5e03cc12ab629f899))

## [1.89.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.88.0...tanstack_start_ts-v1.89.0) (2026-11-19)


### Features

* **session:** WIP snapshot before start and closeout ([#1436](https://github.com/0xPabloLI/inside-china-ai/issues/1436)) ([d616660](https://github.com/0xPabloLI/inside-china-ai/commit/d6166605845967d5d32fcae03bbfddd1ad7d98fe))


### Bug Fixes

* **colab-tts:** make the cold-VM kernel actually synthesize ([dda4c39](https://github.com/0xPabloLI/inside-china-ai/commit/dda4c396b1199c810e3f71a8d0aea76d3ab4e683))
* **colab-tts:** make the cold-VM kernel actually synthesize ([1aaf427](https://github.com/0xPabloLI/inside-china-ai/commit/1aaf427d72baebf966811f2cd3f3ecb264073da9))
* **tts:** keep Colab artifacts inside the output root ([5666894](https://github.com/0xPabloLI/inside-china-ai/commit/5666894a6d0d348ab06d944f8c1e4eb9a35db656))
* **tts:** raise Colab kernel silence timeout to 15 minutes ([86aa241](https://github.com/0xPabloLI/inside-china-ai/commit/86aa241b90ebd8e808093edaa2a642de98516e14))
* **tts:** register the Colab engine factory ([3020dbc](https://github.com/0xPabloLI/inside-china-ai/commit/3020dbcae1cb3f9c60584b6761dd24df008d6087))

## [1.88.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.87.0...tanstack_start_ts-v1.88.0) (2026-11-18)


### Features

* **short-video:** trend selection excludes already-built packages ([107c7ed](https://github.com/0xPabloLI/inside-china-ai/commit/107c7ed858cb8d447f132333150eccb0e9bdf4a3))
* **short-video:** trend selection excludes already-built packages ([9a711e9](https://github.com/0xPabloLI/inside-china-ai/commit/9a711e985d577bb8e489d0132f8693621f476b82))

## [1.87.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.86.0...tanstack_start_ts-v1.87.0) (2026-11-17)


### Features

* **short-video:** enforce the L2 matched-pair protocol ([#1398](https://github.com/0xPabloLI/inside-china-ai/issues/1398)) ([#1428](https://github.com/0xPabloLI/inside-china-ai/issues/1428)) ([dee2872](https://github.com/0xPabloLI/inside-china-ai/commit/dee28720b49080e6431aa6b506c486a24d49f122))
* **short-video:** isolate pending analysis per slug ([#462](https://github.com/0xPabloLI/inside-china-ai/issues/462) Stage 2) ([#1425](https://github.com/0xPabloLI/inside-china-ai/issues/1425)) ([f01f027](https://github.com/0xPabloLI/inside-china-ai/commit/f01f027523b9b6309acfa0739485f61418ae7ef8))

## [1.86.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.85.1...tanstack_start_ts-v1.86.0) (2026-11-17)


### Features

* **short-video:** isolate pipeline status per slug ([#462](https://github.com/0xPabloLI/inside-china-ai/issues/462) Stage 1) ([#1421](https://github.com/0xPabloLI/inside-china-ai/issues/1421)) ([e16cc5c](https://github.com/0xPabloLI/inside-china-ai/commit/e16cc5c155c720060e3ce85482f9b4d925fc1132))

## [1.85.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.85.0...tanstack_start_ts-v1.85.1) (2026-11-17)


### Bug Fixes

* **short-video:** currency dual-annotation covers Chinese amounts and live rates ([#1415](https://github.com/0xPabloLI/inside-china-ai/issues/1415)) ([#1418](https://github.com/0xPabloLI/inside-china-ai/issues/1418)) ([65f3c68](https://github.com/0xPabloLI/inside-china-ai/commit/65f3c68ee097bddbf7389454e4c7ac3cc289c65a))

## [1.85.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.84.0...tanstack_start_ts-v1.85.0) (2026-11-17)


### Features

* **short-video:** [#1412](https://github.com/0xPabloLI/inside-china-ai/issues/1412) render commands carry a props path, failures replay ([#1414](https://github.com/0xPabloLI/inside-china-ai/issues/1414)) ([1a000bc](https://github.com/0xPabloLI/inside-china-ai/commit/1a000bc6a680aa4e0ee0b2cc7c300ab9b875ceed))

## [1.84.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.83.1...tanstack_start_ts-v1.84.0) (2026-11-17)


### Features

* **short-video:** self-render candles from baked HKEX closes ([#1405](https://github.com/0xPabloLI/inside-china-ai/issues/1405)) ([#1411](https://github.com/0xPabloLI/inside-china-ai/issues/1411)) ([3d8c339](https://github.com/0xPabloLI/inside-china-ai/commit/3d8c3397c8ef435b75dda49d442f2d5c844630e3))

## [1.83.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.83.0...tanstack_start_ts-v1.83.1) (2026-11-17)


### Bug Fixes

* **short-video:** unify zhipu-valuation drawdown at 85% ([#1394](https://github.com/0xPabloLI/inside-china-ai/issues/1394)) ([#1409](https://github.com/0xPabloLI/inside-china-ai/issues/1409)) ([58ec555](https://github.com/0xPabloLI/inside-china-ai/commit/58ec55594c3347ed08332a5c30e5fc8b84869406))

## [1.83.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.82.0...tanstack_start_ts-v1.83.0) (2026-11-17)


### Features

* **short-video:** [#1398](https://github.com/0xPabloLI/inside-china-ai/issues/1398) blind-review analysis joins exports with the key ([#1407](https://github.com/0xPabloLI/inside-china-ai/issues/1407)) ([0004db8](https://github.com/0xPabloLI/inside-china-ai/commit/0004db8fafd2e3c964fc1092b83319f61ba29ba6))
* **short-video:** [#1398](https://github.com/0xPabloLI/inside-china-ai/issues/1398) information layout v2 — native charts, narrative gates, evidence docs ([#1402](https://github.com/0xPabloLI/inside-china-ai/issues/1402)) ([42e9044](https://github.com/0xPabloLI/inside-china-ai/commit/42e904477f1be6e3d62f66e0d0fe1d5e9cf5421f))

## [1.82.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.81.0...tanstack_start_ts-v1.82.0) (2026-11-17)


### Features

* **upscale:** 确定性重采样——带字形素材不再喂给 Real-ESRGAN ([#1400](https://github.com/0xPabloLI/inside-china-ai/issues/1400)) ([8fd7572](https://github.com/0xPabloLI/inside-china-ai/commit/8fd75728b5bd6a62e5109024f949e9e23c4e6c95))

## [1.81.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.80.0...tanstack_start_ts-v1.81.0) (2026-11-16)


### Features

* **short-video:** [#1215](https://github.com/0xPabloLI/inside-china-ai/issues/1215) PR-C empty-field gate fail + pack migration ([#1393](https://github.com/0xPabloLI/inside-china-ai/issues/1393)) ([b030be7](https://github.com/0xPabloLI/inside-china-ai/commit/b030be7f8fb6e7bac0c234688be02173634ab020))
* **short-video:** add videoFit triage and robotics trend keywords ([6794d14](https://github.com/0xPabloLI/inside-china-ai/commit/6794d1434a0120037480f1dc03780d272c9c151d))
* **short-video:** add videoFit triage and robotics trend keywords ([d798bb3](https://github.com/0xPabloLI/inside-china-ai/commit/d798bb3e3ba7c52b9f560fba89a166e7f6d11cbe))


### Bug Fixes

* **short-video:** address review findings ([e507f12](https://github.com/0xPabloLI/inside-china-ai/commit/e507f1294b96e16aa9d9bef85a3fdc1779dbab44))
* **short-video:** avoid dynamic keyword regex ([85be3a7](https://github.com/0xPabloLI/inside-china-ai/commit/85be3a788fa5708bfcfef656324fab4c4cdece24))

## [1.80.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.79.0...tanstack_start_ts-v1.80.0) (2026-11-16)


### Features

* **short-video:** [#1215](https://github.com/0xPabloLI/inside-china-ai/issues/1215) PR-B information layout topologies ([#1391](https://github.com/0xPabloLI/inside-china-ai/issues/1391)) ([48b19e4](https://github.com/0xPabloLI/inside-china-ai/commit/48b19e426010a313164919a8aa21f794ca5597ef))

## [1.79.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.78.0...tanstack_start_ts-v1.79.0) (2026-11-16)


### Features

* **caption:** 公司名+模型品牌双标签自动派生（SSOT 白名单） ([#1389](https://github.com/0xPabloLI/inside-china-ai/issues/1389)) ([be55595](https://github.com/0xPabloLI/inside-china-ai/commit/be555959ad9d5d6e24a2ed9c94570f3a600df7f0))

## [1.78.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.77.1...tanstack_start_ts-v1.78.0) (2026-11-16)


### Features

* **short-video:** [#1362](https://github.com/0xPabloLI/inside-china-ai/issues/1362) reuse media-patch across runs when claims are unchanged ([#1385](https://github.com/0xPabloLI/inside-china-ai/issues/1385)) ([0670d05](https://github.com/0xPabloLI/inside-china-ai/commit/0670d05ef04264e014b82713578b239cd7ee20db))

## [1.77.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.77.0...tanstack_start_ts-v1.77.1) (2026-11-16)


### Bug Fixes

* **sourcing:** chart 资产防 Real-ESRGAN tile 丢失 + fetch 水合探针 ([#1382](https://github.com/0xPabloLI/inside-china-ai/issues/1382)) ([36b411b](https://github.com/0xPabloLI/inside-china-ai/commit/36b411bbabe87d4da524459c038da5008aaa91e0))

## [1.77.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.76.0...tanstack_start_ts-v1.77.0) (2026-11-16)


### Features

* **short-video:** [#1354](https://github.com/0xPabloLI/inside-china-ai/issues/1354) Kaggle 排队取证归因、push 前槽位预检与 kernel 墙钟自尽 ([#1383](https://github.com/0xPabloLI/inside-china-ai/issues/1383)) ([16cf564](https://github.com/0xPabloLI/inside-china-ai/commit/16cf564e1e86e69cdf2ce7b986d40708c5965af2))

## [1.76.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.75.0...tanstack_start_ts-v1.76.0) (2026-11-15)


### Features

* **short-video:** pass chart.annotations through as chart-img drawings ([#1378](https://github.com/0xPabloLI/inside-china-ai/issues/1378)) ([748bbfe](https://github.com/0xPabloLI/inside-china-ai/commit/748bbfe49d60aea5aa1c4e82eeb39cd159379cc7))
* **short-video:** pass chart.annotations through as chart-img drawings ([#1379](https://github.com/0xPabloLI/inside-china-ai/issues/1379)) ([748bbfe](https://github.com/0xPabloLI/inside-china-ai/commit/748bbfe49d60aea5aa1c4e82eeb39cd159379cc7))
* **video:** [#1353](https://github.com/0xPabloLI/inside-china-ai/issues/1353) evergreen/news claim 分流——常青场景的 query 派生与相关性别问分叉 ([#1380](https://github.com/0xPabloLI/inside-china-ai/issues/1380)) ([5465edc](https://github.com/0xPabloLI/inside-china-ai/commit/5465edc29c86a21764a988b2155cc0970d7a851f))

## [1.75.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.74.3...tanstack_start_ts-v1.75.0) (2026-11-15)


### Features

* **video:** hook media-led 布局——素材为主角、文字不挡焦点 ([#1375](https://github.com/0xPabloLI/inside-china-ai/issues/1375)) ([4614063](https://github.com/0xPabloLI/inside-china-ai/commit/4614063b612dcdff28308504879e7bd1998dc617))

## [1.74.3](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.74.2...tanstack_start_ts-v1.74.3) (2026-11-15)


### Bug Fixes

* **trends:** keep title↔url pairing through dedup, stop numeric over-merge ([#1373](https://github.com/0xPabloLI/inside-china-ai/issues/1373)) ([46c9027](https://github.com/0xPabloLI/inside-china-ai/commit/46c902733c648d837ac9e85cffee29a0e16e400f))

## [1.74.2](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.74.1...tanstack_start_ts-v1.74.2) (2026-11-15)


### Bug Fixes

* **sourcing:** trigger Tier 3 on the relevance gate's verdict, not the downloaded count ([#1361](https://github.com/0xPabloLI/inside-china-ai/issues/1361)) ([#1370](https://github.com/0xPabloLI/inside-china-ai/issues/1370)) ([c4c4e70](https://github.com/0xPabloLI/inside-china-ai/commit/c4c4e70bb21de48b3acbcaf0d1df34c7d390eff2))

## [1.74.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.74.0...tanstack_start_ts-v1.74.1) (2026-11-15)


### Bug Fixes

* **sourcing:** run the [#294](https://github.com/0xPabloLI/inside-china-ai/issues/294) second-pass subject check on borderline videos ([#1360](https://github.com/0xPabloLI/inside-china-ai/issues/1360)) ([9265322](https://github.com/0xPabloLI/inside-china-ai/commit/92653227d6293387417815ec018ef4e5ab784708))

## [1.74.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.73.3...tanstack_start_ts-v1.74.0) (2026-11-15)


### Features

* **sourcing:** CHART-IMG K线 chart 资产——实体→symbol 映射表 + v2 免费档接入 + chart-pin 准入 ([#1365](https://github.com/0xPabloLI/inside-china-ai/issues/1365)) ([94ae1b5](https://github.com/0xPabloLI/inside-china-ai/commit/94ae1b54c3024aee7658c905e724aca84c2d8849))

## [1.73.3](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.73.2...tanstack_start_ts-v1.73.3) (2026-11-14)


### Bug Fixes

* **b-roll:** company names from the shared vocab never enter derived clauses ([#1349](https://github.com/0xPabloLI/inside-china-ai/issues/1349)) ([b11ae7e](https://github.com/0xPabloLI/inside-china-ai/commit/b11ae7e1820b60e1a8b566e69a90a3240cd152e7))

## [1.73.2](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.73.1...tanstack_start_ts-v1.73.2) (2026-11-14)


### Bug Fixes

* **short-video:** unbound default-strategy hook is a fillable gap — warn, not fail ([#1344](https://github.com/0xPabloLI/inside-china-ai/issues/1344)) ([de25dc1](https://github.com/0xPabloLI/inside-china-ai/commit/de25dc1b25d000186c253608c3bdd75b14403002))

## [1.73.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.73.0...tanstack_start_ts-v1.73.1) (2026-11-14)


### Bug Fixes

* **media:** record which pre-filter gate dropped a candidate ([#1304](https://github.com/0xPabloLI/inside-china-ai/issues/1304)) ([#1339](https://github.com/0xPabloLI/inside-china-ai/issues/1339)) ([066caa4](https://github.com/0xPabloLI/inside-china-ai/commit/066caa4c73736b7ac96781a0ec3333af69f053ef))
* **short-video:** hook imagery, HKD dual-annotation, patch ledger, stat-reveal scrim ([#1342](https://github.com/0xPabloLI/inside-china-ai/issues/1342)) ([009d36b](https://github.com/0xPabloLI/inside-china-ai/commit/009d36b0fb701fb30d83832ae5055bbea27b3a2d))

## [1.73.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.72.4...tanstack_start_ts-v1.73.0) (2026-11-14)


### Features

* **short-video:** pairwise relevance arm + result ([#541](https://github.com/0xPabloLI/inside-china-ai/issues/541)) ([#1336](https://github.com/0xPabloLI/inside-china-ai/issues/1336)) ([dbfdd05](https://github.com/0xPabloLI/inside-china-ai/commit/dbfdd058ec2c31c5409662edb0126c32949c7d04))

## [1.72.4](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.72.3...tanstack_start_ts-v1.72.4) (2026-11-14)


### Bug Fixes

* **b-roll:** never let brand tokens or acronyms into derived visual clauses ([#1324](https://github.com/0xPabloLI/inside-china-ai/issues/1324)) ([#1334](https://github.com/0xPabloLI/inside-china-ai/issues/1334)) ([50fcd64](https://github.com/0xPabloLI/inside-china-ai/commit/50fcd64d1a737443a77230ef9fbec0d84592a7fd))

## [1.72.3](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.72.2...tanstack_start_ts-v1.72.3) (2026-11-14)


### Bug Fixes

* **b-roll:** remove stale T2I output before the spawn ([#1324](https://github.com/0xPabloLI/inside-china-ai/issues/1324)) ([#1330](https://github.com/0xPabloLI/inside-china-ai/issues/1330)) ([6cfa94d](https://github.com/0xPabloLI/inside-china-ai/commit/6cfa94d73c0017269fc6b86e9e0e39bdb13fdaa6))

## [1.72.2](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.72.1...tanstack_start_ts-v1.72.2) (2026-11-14)


### Bug Fixes

* **b-roll:** exclude market/screen nouns from derived visual clauses ([#1324](https://github.com/0xPabloLI/inside-china-ai/issues/1324)) ([#1327](https://github.com/0xPabloLI/inside-china-ai/issues/1327)) ([a462a87](https://github.com/0xPabloLI/inside-china-ai/commit/a462a87d1ffb0f73b0deac8ef84a57adc5c0c202))

## [1.72.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.72.0...tanstack_start_ts-v1.72.1) (2026-11-14)


### Bug Fixes

* **b-roll:** derive voiceover prompts as visual scene clauses ([#1324](https://github.com/0xPabloLI/inside-china-ai/issues/1324)) ([#1325](https://github.com/0xPabloLI/inside-china-ai/issues/1325)) ([fd9da55](https://github.com/0xPabloLI/inside-china-ai/commit/fd9da55575eaf5fdc7682c4d1263b9549a4573b3))

## [1.72.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.71.0...tanstack_start_ts-v1.72.0) (2026-11-14)


### Features

* **media:** let every drawable scene carry a picture ([#1322](https://github.com/0xPabloLI/inside-china-ai/issues/1322)) ([7b5ec3f](https://github.com/0xPabloLI/inside-china-ai/commit/7b5ec3f64310dfcd21f892bc2897e8e21418efa4))

## [1.71.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.70.0...tanstack_start_ts-v1.71.0) (2026-11-14)


### Features

* **qa:** mechanical thresholds for the finished-video scan ([#1212](https://github.com/0xPabloLI/inside-china-ai/issues/1212)) ([#1319](https://github.com/0xPabloLI/inside-china-ai/issues/1319)) ([5089b1b](https://github.com/0xPabloLI/inside-china-ai/commit/5089b1b228b556f62e4b77aa392dabc368c456e0))

## [1.70.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.69.4...tanstack_start_ts-v1.70.0) (2026-11-13)


### Features

* **widgets:** ship the GameFeel score-vs-price widget ([#1189](https://github.com/0xPabloLI/inside-china-ai/issues/1189)) ([#1317](https://github.com/0xPabloLI/inside-china-ai/issues/1317)) ([8b0ff6c](https://github.com/0xPabloLI/inside-china-ai/commit/8b0ff6cf330264112a07d729aceabde4c05799a3))


### Bug Fixes

* **media:** give full-frame media a rail vignette ([#1315](https://github.com/0xPabloLI/inside-china-ai/issues/1315)) ([ba85c1d](https://github.com/0xPabloLI/inside-china-ai/commit/ba85c1d4ec3705db793595d76ec69ea3a430634b))
* **remotion:** keep stat ellipses inside their own box ([#1314](https://github.com/0xPabloLI/inside-china-ai/issues/1314)) ([d04616f](https://github.com/0xPabloLI/inside-china-ai/commit/d04616fc759627497cae69dc62aae271c0e2ce6b))

## [1.69.4](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.69.3...tanstack_start_ts-v1.69.4) (2026-11-13)


### Bug Fixes

* **media:** probe image dimensions, and grade the scrim for the subtitle lane ([#1312](https://github.com/0xPabloLI/inside-china-ai/issues/1312)) ([bf59cf3](https://github.com/0xPabloLI/inside-china-ai/commit/bf59cf3d9bbfb822e5c42be0ace9ff0b4a80108e))

## [1.69.3](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.69.2...tanstack_start_ts-v1.69.3) (2026-11-13)


### Bug Fixes

* **media:** reject decoration shapes before the VLM spends a call ([#1309](https://github.com/0xPabloLI/inside-china-ai/issues/1309)) ([6c80625](https://github.com/0xPabloLI/inside-china-ai/commit/6c80625feb9fe594288220d39218bc9a63b502b6))

## [1.69.2](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.69.1...tanstack_start_ts-v1.69.2) (2026-11-13)


### Bug Fixes

* **media:** drop page furniture, and let the picture carry the shot ([#1306](https://github.com/0xPabloLI/inside-china-ai/issues/1306)) ([8e91d0e](https://github.com/0xPabloLI/inside-china-ai/commit/8e91d0e705a6e1a3681c1b5b443558897e3c318d))

## [1.69.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.69.0...tanstack_start_ts-v1.69.1) (2026-11-13)


### Bug Fixes

* **b-roll:** ask the subject question as a second gate pass ([#1301](https://github.com/0xPabloLI/inside-china-ai/issues/1301)) ([6cde7ee](https://github.com/0xPabloLI/inside-china-ai/commit/6cde7ee7cfaab938c78522eca8170118380bc5fd))

## [1.69.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.68.0...tanstack_start_ts-v1.69.0) (2026-11-13)


### Features

* **short-video:** 素材密度成为 preflight 门，生成兜底默认开启 ([#1298](https://github.com/0xPabloLI/inside-china-ai/issues/1298)) ([7b823aa](https://github.com/0xPabloLI/inside-china-ai/commit/7b823aa06f68e4b04de5170a77d34ccb68f26337))

## [1.68.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.67.0...tanstack_start_ts-v1.68.0) (2026-11-13)


### Features

* **short-video:** distribute publish behaviour and gate pacing ([#1288](https://github.com/0xPabloLI/inside-china-ai/issues/1288)) ([#1295](https://github.com/0xPabloLI/inside-china-ai/issues/1295)) ([0b1ded1](https://github.com/0xPabloLI/inside-china-ai/commit/0b1ded133241566ddddd8695e748eefcd400d0b4))

## [1.67.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.66.0...tanstack_start_ts-v1.67.0) (2026-11-13)


### Features

* **short-video:** hook 机检按声明的族判执行，不再只认数字与强词 ([#1291](https://github.com/0xPabloLI/inside-china-ai/issues/1291)) ([93983f4](https://github.com/0xPabloLI/inside-china-ai/commit/93983f4c398c1e10f14b5b0ec96899e05c179759))

## [1.66.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.65.0...tanstack_start_ts-v1.66.0) (2026-11-13)


### Features

* **short-video:** relevance 半自动标注与评测脚手架 + v6 设计文档重写 ([#541](https://github.com/0xPabloLI/inside-china-ai/issues/541)) ([#1285](https://github.com/0xPabloLI/inside-china-ai/issues/1285)) ([1cb1983](https://github.com/0xPabloLI/inside-china-ai/commit/1cb1983ebbb26b2974db87ce1445f8f040836df8))

## [1.65.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.64.0...tanstack_start_ts-v1.65.0) (2026-11-13)


### Features

* **publish:** stop the CDP path at a draft, refuse automated public publish ([#1181](https://github.com/0xPabloLI/inside-china-ai/issues/1181)) ([#1283](https://github.com/0xPabloLI/inside-china-ai/issues/1283)) ([2de2776](https://github.com/0xPabloLI/inside-china-ai/commit/2de27761c481604e50aad1628f89a1ef914b74b8))

## [1.64.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.63.0...tanstack_start_ts-v1.64.0) (2026-11-13)


### Features

* **short-video:** share the measured yt-dlp pacing across adapters and bench ([#405](https://github.com/0xPabloLI/inside-china-ai/issues/405)) ([#1280](https://github.com/0xPabloLI/inside-china-ai/issues/1280)) ([d6500b3](https://github.com/0xPabloLI/inside-china-ai/commit/d6500b3b2437ab7d7b9a556af3bfcf29d89c06e3))


### Bug Fixes

* **short-video:** run focus detection on YuNet in the production interpreter ([#396](https://github.com/0xPabloLI/inside-china-ai/issues/396)) ([#1281](https://github.com/0xPabloLI/inside-china-ai/issues/1281)) ([61e46ba](https://github.com/0xPabloLI/inside-china-ai/commit/61e46ba86b6e1364f82f43fffcbd18392f68ae6c))

## [1.63.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.62.5...tanstack_start_ts-v1.63.0) (2026-11-13)


### Features

* **short-video:** search orthogonality bench + pilot conclusion ([#457](https://github.com/0xPabloLI/inside-china-ai/issues/457)) ([#1277](https://github.com/0xPabloLI/inside-china-ai/issues/1277)) ([c07ef2a](https://github.com/0xPabloLI/inside-china-ai/commit/c07ef2a29de998950da173477881d6e83df3b11c))

## [1.62.5](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.62.4...tanstack_start_ts-v1.62.5) (2026-11-12)


### Bug Fixes

* **short-video:** guard hashtag tracker against caption fan-out ([#1179](https://github.com/0xPabloLI/inside-china-ai/issues/1179)) ([#1269](https://github.com/0xPabloLI/inside-china-ai/issues/1269)) ([d6a5481](https://github.com/0xPabloLI/inside-china-ai/commit/d6a5481059978c0d80b83bcd1bdbfb71280cdf18))

## [1.62.4](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.62.3...tanstack_start_ts-v1.62.4) (2026-11-12)


### Bug Fixes

* **short-video:** align canary date verdict with the Round CLXXVIII ruling ([#1264](https://github.com/0xPabloLI/inside-china-ai/issues/1264)) ([f102469](https://github.com/0xPabloLI/inside-china-ai/commit/f1024696c15c0a1eca98e929350c5a617cd0586b))

## [1.62.3](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.62.2...tanstack_start_ts-v1.62.3) (2026-11-12)


### Bug Fixes

* **short-video:** split canary date-coverage into drift vs upstream shape ([#416](https://github.com/0xPabloLI/inside-china-ai/issues/416), [#1121](https://github.com/0xPabloLI/inside-china-ai/issues/1121)) ([#1260](https://github.com/0xPabloLI/inside-china-ai/issues/1260)) ([16b4740](https://github.com/0xPabloLI/inside-china-ai/commit/16b474097e62109727f8d0503afa2f3ba1cfb338))

## [1.62.2](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.62.1...tanstack_start_ts-v1.62.2) (2026-11-12)


### Bug Fixes

* **short-video:** retire Noozra robots-disallowed CDP fallback ([#1240](https://github.com/0xPabloLI/inside-china-ai/issues/1240)) ([#1257](https://github.com/0xPabloLI/inside-china-ai/issues/1257)) ([6353568](https://github.com/0xPabloLI/inside-china-ai/commit/6353568c65b05d5105adbe94dc77e8e26ee5c038))

## [1.62.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.62.0...tanstack_start_ts-v1.62.1) (2026-11-12)


### Performance Improvements

* **web-access:** fanout three families concurrently ([#467](https://github.com/0xPabloLI/inside-china-ai/issues/467)) ([#1249](https://github.com/0xPabloLI/inside-china-ai/issues/1249)) ([463fc3e](https://github.com/0xPabloLI/inside-china-ai/commit/463fc3eadb678eb85e96bf6697116de905a8256f))

## [1.62.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.61.0...tanstack_start_ts-v1.62.0) (2026-11-11)


### Features

* **short-video:** add hook payoff check and retention cohort report ([#1206](https://github.com/0xPabloLI/inside-china-ai/issues/1206)) ([#1246](https://github.com/0xPabloLI/inside-china-ai/issues/1246)) ([f67af4f](https://github.com/0xPabloLI/inside-china-ai/commit/f67af4f69022b83ce5cd0bc997286adb5b563872))

## [1.61.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.60.1...tanstack_start_ts-v1.61.0) (2026-11-11)


### Features

* **short-video:** raise burned subtitle to 68px and re-derive safe zones ([#1228](https://github.com/0xPabloLI/inside-china-ai/issues/1228)) ([#1243](https://github.com/0xPabloLI/inside-china-ai/issues/1243)) ([db68f13](https://github.com/0xPabloLI/inside-china-ai/commit/db68f138f4e32439644032da69b75e177760ff13))

## [1.60.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.60.0...tanstack_start_ts-v1.60.1) (2026-11-11)


### Bug Fixes

* **short-video:** require NOOZRA_API_KEY for noozra_search ([#446](https://github.com/0xPabloLI/inside-china-ai/issues/446)) ([#1239](https://github.com/0xPabloLI/inside-china-ai/issues/1239)) ([1ccb3ec](https://github.com/0xPabloLI/inside-china-ai/commit/1ccb3ecca3ad626e4fc09060636cc0352db7ede4))

## [1.60.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.59.1...tanstack_start_ts-v1.60.0) (2026-11-11)


### Features

* **short-video:** hook sentence families and 4.5–5s duration band ([#1231](https://github.com/0xPabloLI/inside-china-ai/issues/1231)) ([#1235](https://github.com/0xPabloLI/inside-china-ai/issues/1235)) ([32c7bdc](https://github.com/0xPabloLI/inside-china-ai/commit/32c7bdc7854fd331727e8a402247a114be651faa))

## [1.59.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.59.0...tanstack_start_ts-v1.59.1) (2026-11-11)


### Bug Fixes

* **short-video:** make fetch-page's CDP layer return page text ([#1022](https://github.com/0xPabloLI/inside-china-ai/issues/1022)) ([#1226](https://github.com/0xPabloLI/inside-china-ai/issues/1226)) ([57b4933](https://github.com/0xPabloLI/inside-china-ai/commit/57b493321c67628b9483b9519edf6ac68f0252bd))

## [1.59.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.58.0...tanstack_start_ts-v1.59.0) (2026-11-10)


### Features

* **short-video:** light the protagonist instead of the whole frame ([#738](https://github.com/0xPabloLI/inside-china-ai/issues/738)) ([#1220](https://github.com/0xPabloLI/inside-china-ai/issues/1220)) ([cb69029](https://github.com/0xPabloLI/inside-china-ai/commit/cb69029ed922f6a199a308a37588a1ea39791289))

## [1.58.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.57.0...tanstack_start_ts-v1.58.0) (2026-11-10)


### Features

* **short-video:** three-tier type scale + empty-field gate ([#739](https://github.com/0xPabloLI/inside-china-ai/issues/739)) ([#1216](https://github.com/0xPabloLI/inside-china-ai/issues/1216)) ([b0c8a03](https://github.com/0xPabloLI/inside-china-ai/commit/b0c8a0309bb08e1b03c73384fc43263da89bae37))

## [1.57.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.56.0...tanstack_start_ts-v1.57.0) (2026-11-10)


### Features

* **short-video:** frame-numbered QA final review loop ([#735](https://github.com/0xPabloLI/inside-china-ai/issues/735)) ([#1211](https://github.com/0xPabloLI/inside-china-ai/issues/1211)) ([00d6bbd](https://github.com/0xPabloLI/inside-china-ai/commit/00d6bbd687b888f17900df0784bb572e733fa4f2))

## [1.56.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.55.1...tanstack_start_ts-v1.56.0) (2026-11-09)


### Features

* **short-video:** wire the self-hosted 动察 RSS feed ([#320](https://github.com/0xPabloLI/inside-china-ai/issues/320)) ([#1203](https://github.com/0xPabloLI/inside-china-ai/issues/1203)) ([5ffedbc](https://github.com/0xPabloLI/inside-china-ai/commit/5ffedbc66c0c0d9d11313a7b59f2b75bb9001714))

## [1.55.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.55.0...tanstack_start_ts-v1.55.1) (2026-11-09)


### Bug Fixes

* **short-video:** make AI_IMAGE_BACKEND select the whole T2I backend ([#1028](https://github.com/0xPabloLI/inside-china-ai/issues/1028)) ([428f45b](https://github.com/0xPabloLI/inside-china-ai/commit/428f45b4ae4308c155bdfee4975785e02dd8ea74))

## [1.55.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.54.0...tanstack_start_ts-v1.55.0) (2026-11-09)


### Features

* **short-video:** qwen4-gamefeel pack, content-driven duration, Kaggle TTS fix ([#1196](https://github.com/0xPabloLI/inside-china-ai/issues/1196)) ([ddc3838](https://github.com/0xPabloLI/inside-china-ai/commit/ddc3838ad5aba3b19964551e7d5976afef4f7c2c))

## [1.54.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.53.7...tanstack_start_ts-v1.54.0) (2026-11-09)


### Features

* **short-video:** reclaim orphaned .vlm-cache entries ([#992](https://github.com/0xPabloLI/inside-china-ai/issues/992)) ([#1188](https://github.com/0xPabloLI/inside-china-ai/issues/1188)) ([1b95a4b](https://github.com/0xPabloLI/inside-china-ai/commit/1b95a4bcb05178c5a416834b5480a86bb46d38db))

## [1.53.7](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.53.6...tanstack_start_ts-v1.53.7) (2026-11-08)


### Bug Fixes

* **short-video:** retire the dead VLM semantics reason field ([#990](https://github.com/0xPabloLI/inside-china-ai/issues/990)) ([#1171](https://github.com/0xPabloLI/inside-china-ai/issues/1171)) ([af8dedd](https://github.com/0xPabloLI/inside-china-ai/commit/af8dedde5a064fe105eecc0e0d8eb00032e0a260))

## [1.53.6](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.53.5...tanstack_start_ts-v1.53.6) (2026-11-07)


### Bug Fixes

* **short-video:** state the SOCKS verdict for lowercase http_proxy ([#978](https://github.com/0xPabloLI/inside-china-ai/issues/978)) ([#1167](https://github.com/0xPabloLI/inside-china-ai/issues/1167)) ([7851194](https://github.com/0xPabloLI/inside-china-ai/commit/785119459909d9bd1b275b4424f7dca2c91b9598))

## [1.53.5](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.53.4...tanstack_start_ts-v1.53.5) (2026-11-06)


### Bug Fixes

* **video:** keep contain fit inside its band and centre it elsewhere ([#1075](https://github.com/0xPabloLI/inside-china-ai/issues/1075)) ([#1153](https://github.com/0xPabloLI/inside-china-ai/issues/1153)) ([d523ff9](https://github.com/0xPabloLI/inside-china-ai/commit/d523ff9bc79c78b414debb6b198446b2e69eb255))

## [1.53.4](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.53.3...tanstack_start_ts-v1.53.4) (2026-11-05)


### Bug Fixes

* **video:** retune local BGM bed gain to 0.08 ([#1043](https://github.com/0xPabloLI/inside-china-ai/issues/1043)) ([#1149](https://github.com/0xPabloLI/inside-china-ai/issues/1149)) ([9a8e416](https://github.com/0xPabloLI/inside-china-ai/commit/9a8e4166c2b13fed2e7592ee9ede81a62d5dea42))

## [1.53.3](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.53.2...tanstack_start_ts-v1.53.3) (2026-11-05)


### Bug Fixes

* **video:** content-aware animation, source tiers and context/contrast volume ([#1030](https://github.com/0xPabloLI/inside-china-ai/issues/1030)) ([#1146](https://github.com/0xPabloLI/inside-china-ai/issues/1146)) ([a49e36a](https://github.com/0xPabloLI/inside-china-ai/commit/a49e36aece0a3929bbb01a17ee7c38fb46254771))

## [1.53.2](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.53.1...tanstack_start_ts-v1.53.2) (2026-11-05)


### Bug Fixes

* **video:** align cropFocus with CSS object-position ratio ([#1040](https://github.com/0xPabloLI/inside-china-ai/issues/1040)) ([#1143](https://github.com/0xPabloLI/inside-china-ai/issues/1143)) ([0928ec7](https://github.com/0xPabloLI/inside-china-ai/commit/0928ec7918a1c27f753e5ea7c2afbd2161dc7604))

## [1.53.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.53.0...tanstack_start_ts-v1.53.1) (2026-11-05)


### Bug Fixes

* **build+deps:** repair both [#981](https://github.com/0xPabloLI/inside-china-ai/issues/981) baseline regressions ([#1142](https://github.com/0xPabloLI/inside-china-ai/issues/1142)) ([2cbd884](https://github.com/0xPabloLI/inside-china-ai/commit/2cbd8849b6f7e77a4e39cc8aa4067b5c32eaecd4))
* **deps:** update minor and patch updates ([#981](https://github.com/0xPabloLI/inside-china-ai/issues/981)) ([45ac103](https://github.com/0xPabloLI/inside-china-ai/commit/45ac103c51e74cb9615a8dfe0406065f0034b5b5))

## [1.53.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.52.0...tanstack_start_ts-v1.53.0) (2026-11-05)


### Features

* **video:** motion tokens, spring entrances and hold-aware camera ([#1138](https://github.com/0xPabloLI/inside-china-ai/issues/1138)) ([2fa7f01](https://github.com/0xPabloLI/inside-china-ai/commit/2fa7f01029339e2a5dc59d413615433fbc3e0200))

## [1.52.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.51.6...tanstack_start_ts-v1.52.0) (2026-11-04)


### Features

* **article:** gate zero-widget articles on a recorded decision ([#430](https://github.com/0xPabloLI/inside-china-ai/issues/430)) ([#1129](https://github.com/0xPabloLI/inside-china-ai/issues/1129)) ([326006d](https://github.com/0xPabloLI/inside-china-ai/commit/326006dc7a784cd6e87ae51d53ba6537de663241))

## [1.51.6](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.51.5...tanstack_start_ts-v1.51.6) (2026-11-03)


### Bug Fixes

* **short-video:** resolve decode/probe ffmpeg to PATH when ffmpeg-full is absent ([#1122](https://github.com/0xPabloLI/inside-china-ai/issues/1122)) ([db30ab1](https://github.com/0xPabloLI/inside-china-ai/commit/db30ab1c56bd811aba66cc56152ae19d74f46a2e))

## [1.51.5](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.51.4...tanstack_start_ts-v1.51.5) (2026-11-03)


### Bug Fixes

* **competitor-benchmarks:** verify who a handle is before sampling it ([#748](https://github.com/0xPabloLI/inside-china-ai/issues/748)) ([#1114](https://github.com/0xPabloLI/inside-china-ai/issues/1114)) ([5c8ce91](https://github.com/0xPabloLI/inside-china-ai/commit/5c8ce910e701c1bbc7dfb81d14e75fc32f5d2955))

## [1.51.4](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.51.3...tanstack_start_ts-v1.51.4) (2026-11-02)


### Bug Fixes

* **publish:** name which side failed when the publish click times out ([#1106](https://github.com/0xPabloLI/inside-china-ai/issues/1106)) ([#1111](https://github.com/0xPabloLI/inside-china-ai/issues/1111)) ([ddd4165](https://github.com/0xPabloLI/inside-china-ai/commit/ddd41652b1d61f491be041f77b16abaaceb59b7b))

## [1.51.3](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.51.2...tanstack_start_ts-v1.51.3) (2026-11-02)


### Bug Fixes

* **short-video:** apply the clip edit before 保存草稿 so --save-draft works ([#1102](https://github.com/0xPabloLI/inside-china-ai/issues/1102)) ([#1103](https://github.com/0xPabloLI/inside-china-ai/issues/1103)) ([2d58b9f](https://github.com/0xPabloLI/inside-china-ai/commit/2d58b9f5b6ea8efc807cebae7c869d614082a208))

## [1.51.2](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.51.1...tanstack_start_ts-v1.51.2) (2026-11-02)


### Performance Improvements

* **short-video:** render every still through one bundle and one browser ([#1097](https://github.com/0xPabloLI/inside-china-ai/issues/1097)) ([#1099](https://github.com/0xPabloLI/inside-china-ai/issues/1099)) ([67cc835](https://github.com/0xPabloLI/inside-china-ai/commit/67cc83526d1615eef57ab04aa98ff6e48b472e1f))

## [1.51.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.51.0...tanstack_start_ts-v1.51.1) (2026-11-01)


### Bug Fixes

* **short-video:** compose the Unitree H2-X pack as contain ([#963](https://github.com/0xPabloLI/inside-china-ai/issues/963)) ([#1083](https://github.com/0xPabloLI/inside-china-ai/issues/1083)) ([247af14](https://github.com/0xPabloLI/inside-china-ai/commit/247af14283bc20ced4ee3ca4acd35296c6a07b30))

## [1.51.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.50.0...tanstack_start_ts-v1.51.0) (2026-11-01)


### Features

* **publish:** gate TikTok CDP publish on browser egress and print coverage diff ([#1080](https://github.com/0xPabloLI/inside-china-ai/issues/1080)) ([d792fff](https://github.com/0xPabloLI/inside-china-ai/commit/d792ffff3d410154039d2437cb42ecde626384d2)), closes [#964](https://github.com/0xPabloLI/inside-china-ai/issues/964)

## [1.50.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.49.1...tanstack_start_ts-v1.50.0) (2026-10-31)


### Features

* **video:** compose third-party landscape media as contain ([#963](https://github.com/0xPabloLI/inside-china-ai/issues/963)) ([#1076](https://github.com/0xPabloLI/inside-china-ai/issues/1076)) ([e18ec25](https://github.com/0xPabloLI/inside-china-ai/commit/e18ec25d58e156dfa6dd24bdbd641f8cd26873c8))

## [1.49.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.49.0...tanstack_start_ts-v1.49.1) (2026-10-31)


### Bug Fixes

* **video:** 空格没落地就不许按退格，打字校验不再少吃一个字符 ([#1013](https://github.com/0xPabloLI/inside-china-ai/issues/1013)) ([#1068](https://github.com/0xPabloLI/inside-china-ai/issues/1068)) ([4af3389](https://github.com/0xPabloLI/inside-china-ai/commit/4af33892165e824fc5cbf0def10b2ace9b8ea09f))

## [1.49.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.48.0...tanstack_start_ts-v1.49.0) (2026-10-31)


### Features

* **competitor:** shot-cut second time source for collapsed timelines ([#1069](https://github.com/0xPabloLI/inside-china-ai/issues/1069)) ([c1f86d6](https://github.com/0xPabloLI/inside-china-ai/commit/c1f86d628c44ae64d017ec53c215dc81bd514a8c))

## [1.48.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.47.0...tanstack_start_ts-v1.48.0) (2026-10-31)


### Features

* **scripts:** resolve the proxy port per invocation instead of pinning 7890 ([#1062](https://github.com/0xPabloLI/inside-china-ai/issues/1062)) ([13611d6](https://github.com/0xPabloLI/inside-china-ai/commit/13611d639589becfadaaee82302314e178f1f98a))

## [1.47.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.46.1...tanstack_start_ts-v1.47.0) (2026-10-31)


### Features

* **tts:** surface the TTS cache plan and cost before the batch ([#953](https://github.com/0xPabloLI/inside-china-ai/issues/953)) ([1a0675b](https://github.com/0xPabloLI/inside-china-ai/commit/1a0675b5b96cff8102775f66a063dfd1b64505fa))

## [1.46.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.46.0...tanstack_start_ts-v1.46.1) (2026-10-31)


### Bug Fixes

* **video:** 按「输入延迟」而不是「标签页可见」判节流，并加自愈 ([#1013](https://github.com/0xPabloLI/inside-china-ai/issues/1013)) ([#1053](https://github.com/0xPabloLI/inside-china-ai/issues/1053)) ([0406ddb](https://github.com/0xPabloLI/inside-china-ai/commit/0406ddbc8f06198ee40d73b041fdd5e2f1976676))

## [1.46.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.45.1...tanstack_start_ts-v1.46.0) (2026-10-31)


### Features

* **video:** give the platform profile's publish declarations real consumers ([#951](https://github.com/0xPabloLI/inside-china-ai/issues/951)) ([#1054](https://github.com/0xPabloLI/inside-china-ai/issues/1054)) ([f533339](https://github.com/0xPabloLI/inside-china-ai/commit/f53333974b01c617160bd1facd8a0926f5d47f02))

## [1.45.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.45.0...tanstack_start_ts-v1.45.1) (2026-10-31)


### Bug Fixes

* **deps:** overrides minimatch 到 11.0.3，解掉阻塞所有 push 的 GHSA-g3hv-75wg-m249 ([#1051](https://github.com/0xPabloLI/inside-china-ai/issues/1051)) ([6f701d8](https://github.com/0xPabloLI/inside-china-ai/commit/6f701d84d49d4a56455c21700ba8e2ee29ed6baa))

## [1.45.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.44.0...tanstack_start_ts-v1.45.0) (2026-10-30)


### Features

* **video:** CDP 发布路径改用人类输入形态（轨迹/逐字/抖动/审阅/预热）([#1013](https://github.com/0xPabloLI/inside-china-ai/issues/1013)) ([eecc993](https://github.com/0xPabloLI/inside-china-ai/commit/eecc993c48499301216f1fd1bec2a62491b8ba03))

## [1.44.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.43.2...tanstack_start_ts-v1.44.0) (2026-10-30)


### Features

* **video:** artifact-level BGM mix margin measurement and gate ([#950](https://github.com/0xPabloLI/inside-china-ai/issues/950)) ([#1045](https://github.com/0xPabloLI/inside-china-ai/issues/1045)) ([4825232](https://github.com/0xPabloLI/inside-china-ai/commit/482523294d0a2e13d6d046ef4b0ce48e1f939a7a))

## [1.43.2](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.43.1...tanstack_start_ts-v1.43.2) (2026-10-30)


### Bug Fixes

* **short-video:** 压低内容堆叠、画面底挂、收窄右侧渐变晕 ([#1021](https://github.com/0xPabloLI/inside-china-ai/issues/1021)) ([e21c066](https://github.com/0xPabloLI/inside-china-ai/commit/e21c066303b704b77a30200b736a8e4b6d577098))

## [1.43.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.43.0...tanstack_start_ts-v1.43.1) (2026-10-30)


### Bug Fixes

* **video:** make Step 1.6 media failures actionable ([#986](https://github.com/0xPabloLI/inside-china-ai/issues/986)) ([#1037](https://github.com/0xPabloLI/inside-china-ai/issues/1037)) ([b763312](https://github.com/0xPabloLI/inside-china-ai/commit/b7633123691621559aacac7f29eb095d51fb05a1))

## [1.43.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.42.0...tanstack_start_ts-v1.43.0) (2026-10-30)


### Features

* **media:** validate catalog.yml dimensions against declarations and disk ([#1003](https://github.com/0xPabloLI/inside-china-ai/issues/1003)) ([#1034](https://github.com/0xPabloLI/inside-china-ai/issues/1034)) ([87c1f8c](https://github.com/0xPabloLI/inside-china-ai/commit/87c1f8cdac5162ed69dc2d74863e8def598e51e2))

## [1.42.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.41.2...tanstack_start_ts-v1.42.0) (2026-10-30)


### Features

* **media:** unified fallback chain with budgeted HITL generation ([#355](https://github.com/0xPabloLI/inside-china-ai/issues/355)) ([#1031](https://github.com/0xPabloLI/inside-china-ai/issues/1031)) ([e95ed99](https://github.com/0xPabloLI/inside-china-ai/commit/e95ed99dbd21bd94bee59773c3f350ee7a9b4ee4))

## [1.41.2](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.41.1...tanstack_start_ts-v1.41.2) (2026-10-29)


### Bug Fixes

* **b-roll:** derive image provenance from the T2I checkpoint that ran ([#1026](https://github.com/0xPabloLI/inside-china-ai/issues/1026)) ([a158f36](https://github.com/0xPabloLI/inside-china-ai/commit/a158f36293e82e73c046b0b49c77cca1cd7ad0de))

## [1.41.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.41.0...tanstack_start_ts-v1.41.1) (2026-10-29)


### Bug Fixes

* **media:** restore CDP media enrichment with a parseable script and object-preserving eval ([#945](https://github.com/0xPabloLI/inside-china-ai/issues/945)) ([#1023](https://github.com/0xPabloLI/inside-china-ai/issues/1023)) ([788534d](https://github.com/0xPabloLI/inside-china-ai/commit/788534dfefb97c75e60fd3637e6e01d3b830d3d7))

## [1.41.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.40.1...tanstack_start_ts-v1.41.0) (2026-10-28)


### Features

* **media:** derive claims from voiceover; assetNeed/searchHints become overrides ([#354](https://github.com/0xPabloLI/inside-china-ai/issues/354)) ([#1018](https://github.com/0xPabloLI/inside-china-ai/issues/1018)) ([40f178f](https://github.com/0xPabloLI/inside-china-ai/commit/40f178f6d1031aeb267b71d0dd73070a53e804a9))

## [1.40.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.40.0...tanstack_start_ts-v1.40.1) (2026-10-28)


### Bug Fixes

* **deps:** bump seroval and @hono/node-server to clear OSV findings ([#1016](https://github.com/0xPabloLI/inside-china-ai/issues/1016)) ([8cf8d4a](https://github.com/0xPabloLI/inside-china-ai/commit/8cf8d4a141a642f54ba51e32afc066373a469101))

## [1.40.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.39.0...tanstack_start_ts-v1.40.0) (2026-10-28)


### Features

* **sources:** declare xhs as a verified video source ([#1004](https://github.com/0xPabloLI/inside-china-ai/issues/1004)) ([#1009](https://github.com/0xPabloLI/inside-china-ai/issues/1009)) ([930e42f](https://github.com/0xPabloLI/inside-china-ai/commit/930e42fe9adf6686d37daf5df1ed8df335c10a59))

## [1.39.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.38.0...tanstack_start_ts-v1.39.0) (2026-10-28)


### Features

* **sources:** douyin video discovery + honest CDP video declarations ([#314](https://github.com/0xPabloLI/inside-china-ai/issues/314)) ([#1005](https://github.com/0xPabloLI/inside-china-ai/issues/1005)) ([180921d](https://github.com/0xPabloLI/inside-china-ai/commit/180921dd611257d7e0d67ba6d52601a192795472))

## [1.38.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.37.0...tanstack_start_ts-v1.38.0) (2026-10-27)


### Features

* **short-video:** keep unsatisfied stock needs in a gap ledger ([#293](https://github.com/0xPabloLI/inside-china-ai/issues/293)) ([#999](https://github.com/0xPabloLI/inside-china-ai/issues/999)) ([62d3087](https://github.com/0xPabloLI/inside-china-ai/commit/62d308704a3336e2a2245b690ec24bbdfa56de88))

## [1.37.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.36.0...tanstack_start_ts-v1.37.0) (2026-10-27)


### Features

* **short-video:** admit a borderline asset only on its subject check, and name pool failure ([#294](https://github.com/0xPabloLI/inside-china-ai/issues/294)) ([a345b90](https://github.com/0xPabloLI/inside-china-ai/commit/a345b900f1ca56937b254743c30e03fa3187babb))
* **short-video:** judge the visible subject, then re-check borderline assets ([#294](https://github.com/0xPabloLI/inside-china-ai/issues/294)) ([9366aac](https://github.com/0xPabloLI/inside-china-ai/commit/9366aacbef8d46769bf96914ac1e9f505e443947))
* **short-video:** make stock relevance a verdict system, not a single threshold ([#294](https://github.com/0xPabloLI/inside-china-ai/issues/294)) ([cee187b](https://github.com/0xPabloLI/inside-china-ai/commit/cee187b69acd353f07b1354a5556f6e9ce8d4a37))
* **short-video:** one module for relevance bands, pool verdict and admission ([#294](https://github.com/0xPabloLI/inside-china-ai/issues/294)) ([886a17b](https://github.com/0xPabloLI/inside-china-ai/commit/886a17bc0cafe17bdb730584e49eb4138dc58236))
* **short-video:** report four relevance states and a pool verdict in step 8b ([#294](https://github.com/0xPabloLI/inside-china-ai/issues/294)) ([5ab45ac](https://github.com/0xPabloLI/inside-china-ai/commit/5ab45acdebde6283cfe66ec7c86a5365eb87d336))


### Bug Fixes

* **short-video:** let admission decide satisfiability everywhere ([#294](https://github.com/0xPabloLI/inside-china-ai/issues/294)) ([a3b0f37](https://github.com/0xPabloLI/inside-china-ai/commit/a3b0f37cd9c7b4585eed207bf3467514eef47628))

## [1.36.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.35.0...tanstack_start_ts-v1.36.0) (2026-10-27)


### Features

* **vlm:** compact claim prompt and single-word fit rule ([#334](https://github.com/0xPabloLI/inside-china-ai/issues/334)) ([#987](https://github.com/0xPabloLI/inside-china-ai/issues/987)) ([894a612](https://github.com/0xPabloLI/inside-china-ai/commit/894a6127a229569c28ece0036917815c7fc3915b))

## [1.35.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.34.3...tanstack_start_ts-v1.35.0) (2026-10-27)


### Features

* **short-video:** wire per-family T2V prompt budgets into b-roll generation ([#922](https://github.com/0xPabloLI/inside-china-ai/issues/922)) ([d63c955](https://github.com/0xPabloLI/inside-china-ai/commit/d63c9556b7159deeebf204d15492407fda694c49))


### Bug Fixes

* **short-video:** review follow-ups for [#922](https://github.com/0xPabloLI/inside-china-ai/issues/922) wiring ([8b10237](https://github.com/0xPabloLI/inside-china-ai/commit/8b102379825729c000e4f6d47bd3dd600d5ddb18))

## [1.34.3](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.34.2...tanstack_start_ts-v1.34.3) (2026-10-26)


### Bug Fixes

* **ytdlp:** own the ffmpeg child's http_proxy ([#329](https://github.com/0xPabloLI/inside-china-ai/issues/329)) ([#979](https://github.com/0xPabloLI/inside-china-ai/issues/979)) ([a0242a1](https://github.com/0xPabloLI/inside-china-ai/commit/a0242a1bcf5fde1d77b33d440ca7849fa88d26bc))

## [1.34.2](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.34.1...tanstack_start_ts-v1.34.2) (2026-10-26)


### Bug Fixes

* **scripts:** give every CLI the entry guard that survives a symlink ([#976](https://github.com/0xPabloLI/inside-china-ai/issues/976)) ([8bf2d74](https://github.com/0xPabloLI/inside-china-ai/commit/8bf2d74407539d2be5fc2b3baffca6c7fa27c110))

## [1.34.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.34.0...tanstack_start_ts-v1.34.1) (2026-10-26)


### Bug Fixes

* **gates:** run the gate CLIs when the invoked path goes through a symlink ([#974](https://github.com/0xPabloLI/inside-china-ai/issues/974)) ([17d0336](https://github.com/0xPabloLI/inside-china-ai/commit/17d0336c1511e01fcb271f92b2e44acbcc37619e))

## [1.34.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.33.1...tanstack_start_ts-v1.34.0) (2026-10-26)


### Features

* **gates:** render the final report's product view instead of retyping it ([#972](https://github.com/0xPabloLI/inside-china-ai/issues/972)) ([f0acde7](https://github.com/0xPabloLI/inside-china-ai/commit/f0acde7ed6ef0fce3c033e6757e2e3bcef58a1e5))

## [1.33.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.33.0...tanstack_start_ts-v1.33.1) (2026-10-26)


### Bug Fixes

* **short-video:** endpoint_blocked verdict + SearXNG site: fallback for reddit ([#358](https://github.com/0xPabloLI/inside-china-ai/issues/358)) ([#967](https://github.com/0xPabloLI/inside-china-ai/issues/967)) ([75fb270](https://github.com/0xPabloLI/inside-china-ai/commit/75fb270439b982b21287d644c5947b211bf6e291))

## [1.33.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.32.0...tanstack_start_ts-v1.33.0) (2026-10-26)


### Features

* **gates:** require the product-view three sentences in the closing comment, not just the PR body ([#966](https://github.com/0xPabloLI/inside-china-ai/issues/966)) ([5ad6a94](https://github.com/0xPabloLI/inside-china-ai/commit/5ad6a94b2434c011d4aa7bce8317d4f4072ef872))

## [1.32.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.31.6...tanstack_start_ts-v1.32.0) (2026-10-26)


### Features

* **selector-health:** runtime --alert issue deduplication and recovery sync ([#353](https://github.com/0xPabloLI/inside-china-ai/issues/353)) ([#962](https://github.com/0xPabloLI/inside-china-ai/issues/962)) ([8dd9e6b](https://github.com/0xPabloLI/inside-china-ai/commit/8dd9e6b6c0f6e77cec0d039e30e69b4b88893ffd))

## [1.31.6](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.31.5...tanstack_start_ts-v1.31.6) (2026-10-26)


### Bug Fixes

* **short-video:** render media at cover, gate the media band, disclose AIGC, calibrate BGM ([#960](https://github.com/0xPabloLI/inside-china-ai/issues/960)) ([10321a0](https://github.com/0xPabloLI/inside-china-ai/commit/10321a0d3b14f8f3d61cdc7be22cb25232932980))

## [1.31.5](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.31.4...tanstack_start_ts-v1.31.5) (2026-10-25)


### Bug Fixes

* **deps:** scan the nested remotion lockfile and clear its five advisories ([#910](https://github.com/0xPabloLI/inside-china-ai/issues/910)) ([#946](https://github.com/0xPabloLI/inside-china-ai/issues/946)) ([7222741](https://github.com/0xPabloLI/inside-china-ai/commit/72227416b0884f0158826fa3172135fd0772ee8e))

## [1.31.4](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.31.3...tanstack_start_ts-v1.31.4) (2026-10-25)


### Bug Fixes

* **short-video:** stop the bare URL probe from killing bing_news on geo redirects ([#888](https://github.com/0xPabloLI/inside-china-ai/issues/888)) ([#942](https://github.com/0xPabloLI/inside-china-ai/issues/942)) ([84297f3](https://github.com/0xPabloLI/inside-china-ai/commit/84297f3782d6e653df89609afce903a6d33cad7e))

## [1.31.3](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.31.2...tanstack_start_ts-v1.31.3) (2026-10-25)


### Bug Fixes

* **short-video:** re-verify the artifact a repair produced and adopt its paths ([#870](https://github.com/0xPabloLI/inside-china-ai/issues/870)) ([#939](https://github.com/0xPabloLI/inside-china-ai/issues/939)) ([c0e8849](https://github.com/0xPabloLI/inside-china-ai/commit/c0e88494882dfa45bf9d64a1cdb9f4a21855ada2))

## [1.31.2](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.31.1...tanstack_start_ts-v1.31.2) (2026-10-25)


### Bug Fixes

* **tts:** fail closed when the pacing compensation round produces no take ([#925](https://github.com/0xPabloLI/inside-china-ai/issues/925)) ([#935](https://github.com/0xPabloLI/inside-china-ai/issues/935)) ([074a68c](https://github.com/0xPabloLI/inside-china-ai/commit/074a68cb1c5dceab7bd4c7d30e1aaf6a243b7e60))

## [1.31.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.31.0...tanstack_start_ts-v1.31.1) (2026-10-24)


### Bug Fixes

* **remotion:** render contrast media and route evidence off text-first layouts ([#761](https://github.com/0xPabloLI/inside-china-ai/issues/761)) ([#919](https://github.com/0xPabloLI/inside-china-ai/issues/919)) ([4845d3b](https://github.com/0xPabloLI/inside-china-ai/commit/4845d3be50057d482a40bfd302a26e5325ccaa82))

## [1.31.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.30.1...tanstack_start_ts-v1.31.0) (2026-10-24)


### Features

* **b-roll:** per-family T2V prompt templates ([#757](https://github.com/0xPabloLI/inside-china-ai/issues/757)) ([#916](https://github.com/0xPabloLI/inside-china-ai/issues/916)) ([d3983f2](https://github.com/0xPabloLI/inside-china-ai/commit/d3983f2951d49360f66e939e9004ccc85ce4ba21))

## [1.30.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.30.0...tanstack_start_ts-v1.30.1) (2026-10-24)


### Bug Fixes

* **tts:** mirror whole-dollar amounts on the quality gate's heard side ([#914](https://github.com/0xPabloLI/inside-china-ai/issues/914)) ([afe93c5](https://github.com/0xPabloLI/inside-china-ai/commit/afe93c52be64a79d19cd49d4e92121f75eb1de84)), closes [#908](https://github.com/0xPabloLI/inside-china-ai/issues/908)

## [1.30.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.29.0...tanstack_start_ts-v1.30.0) (2026-10-23)


### Features

* **short-video:** raise the whole type scale to the readability floors ([#688](https://github.com/0xPabloLI/inside-china-ai/issues/688)) ([793eaf8](https://github.com/0xPabloLI/inside-china-ai/commit/793eaf85f157291a2e05760932705f201cc0df37))

## [1.29.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.28.7...tanstack_start_ts-v1.29.0) (2026-10-23)


### Features

* **asset-sourcer:** per-source yield baseline assertion ([fbee7ed](https://github.com/0xPabloLI/inside-china-ai/commit/fbee7ed6d43c074fa73705bea24327796f2d8046))
* **searxng:** park idle container and cap its resources ([#891](https://github.com/0xPabloLI/inside-china-ai/issues/891)) ([#896](https://github.com/0xPabloLI/inside-china-ai/issues/896)) ([74374af](https://github.com/0xPabloLI/inside-china-ai/commit/74374af5a233568775c572e1a8bd184896073435))


### Bug Fixes

* **asset-sourcer:** count nested patch media, dedupe bootstrap, single drop print ([9ceaff8](https://github.com/0xPabloLI/inside-china-ai/commit/9ceaff86ce175ce1c8f1159a858d59e796810a53))
* **asset-sourcer:** make formatSourceYieldDropLine module-internal (knip) ([f6c579c](https://github.com/0xPabloLI/inside-china-ai/commit/f6c579c5ce6d4c188cfd2d4416d8a1ab35f82d05))

## [1.28.7](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.28.6...tanstack_start_ts-v1.28.7) (2026-10-23)


### Bug Fixes

* **deps:** update minor and patch updates to v4.0.536 ([#894](https://github.com/0xPabloLI/inside-china-ai/issues/894)) ([ad9c9d8](https://github.com/0xPabloLI/inside-china-ai/commit/ad9c9d82744044ef8c5239f3fa519b3cdf405b10))

## [1.28.6](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.28.5...tanstack_start_ts-v1.28.6) (2026-10-23)


### Bug Fixes

* **short-video:** single-source image-engine definitions in registry ([#344](https://github.com/0xPabloLI/inside-china-ai/issues/344)) ([#887](https://github.com/0xPabloLI/inside-china-ai/issues/887)) ([27e6027](https://github.com/0xPabloLI/inside-china-ai/commit/27e60278a93c2ca2bd73e15796c257abe30b9ff6))

## [1.28.5](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.28.4...tanstack_start_ts-v1.28.5) (2026-10-23)


### Bug Fixes

* **session:** 嵌套 session 的 hooks 锚定主 checkout，交付前 fail-closed 自检 ([#864](https://github.com/0xPabloLI/inside-china-ai/issues/864)) ([#882](https://github.com/0xPabloLI/inside-china-ai/issues/882)) ([afe0826](https://github.com/0xPabloLI/inside-china-ai/commit/afe0826bed12e83ee3815a4bfb234145b37a3d66))

## [1.28.4](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.28.3...tanstack_start_ts-v1.28.4) (2026-10-23)


### Bug Fixes

* **short-video:** make apply-media-patch rewrite structure-aware ([#846](https://github.com/0xPabloLI/inside-china-ai/issues/846)) ([#875](https://github.com/0xPabloLI/inside-china-ai/issues/875)) ([18624d7](https://github.com/0xPabloLI/inside-china-ai/commit/18624d71e490c0ed2181fb69534107bff8eea621))

## [1.28.3](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.28.2...tanstack_start_ts-v1.28.3) (2026-10-22)


### Bug Fixes

* **short-video:** stop the Step 6 subtitle-alignment retry from spinning ([#818](https://github.com/0xPabloLI/inside-china-ai/issues/818)) ([#869](https://github.com/0xPabloLI/inside-china-ai/issues/869)) ([96013fc](https://github.com/0xPabloLI/inside-china-ai/commit/96013fc56a6b1e6c52bf0abb8e9526d7cb39d09c))

## [1.28.2](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.28.1...tanstack_start_ts-v1.28.2) (2026-10-22)


### Bug Fixes

* **tts:** thread keyEntities into the alignment-guards trim read-back ([#827](https://github.com/0xPabloLI/inside-china-ai/issues/827)) ([#863](https://github.com/0xPabloLI/inside-china-ai/issues/863)) ([d2378bd](https://github.com/0xPabloLI/inside-china-ai/commit/d2378bd9174a4991d15738bb2cc421a6145640a5))

## [1.28.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.28.0...tanstack_start_ts-v1.28.1) (2026-10-22)


### Bug Fixes

* **tts:** re-run the pacing ladder after the MLX→F5 fallback promotes takes ([#820](https://github.com/0xPabloLI/inside-china-ai/issues/820)) ([ac96dd5](https://github.com/0xPabloLI/inside-china-ai/commit/ac96dd51b4a647592a93461a76154c52fdb5480d))

## [1.28.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.27.0...tanstack_start_ts-v1.28.0) (2026-10-22)


### Features

* **short-video:** native evidence card layout for raw page captures ([#848](https://github.com/0xPabloLI/inside-china-ai/issues/848)) ([#856](https://github.com/0xPabloLI/inside-china-ai/issues/856)) ([811e844](https://github.com/0xPabloLI/inside-china-ai/commit/811e844c4c3d22d3270259c4e5519c7677fb87ce))

## [1.27.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.26.0...tanstack_start_ts-v1.27.0) (2026-10-22)


### Features

* **short-video:** deterministic evidence captures ([#758](https://github.com/0xPabloLI/inside-china-ai/issues/758)) ([#850](https://github.com/0xPabloLI/inside-china-ai/issues/850)) ([5848088](https://github.com/0xPabloLI/inside-china-ai/commit/58480889245974f9b957ec6cc88780bc8d4b6b0e))

## [1.26.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.25.7...tanstack_start_ts-v1.26.0) (2026-10-22)


### Features

* **short-video:** validate the media field schema at preflight ([#836](https://github.com/0xPabloLI/inside-china-ai/issues/836)) ([#847](https://github.com/0xPabloLI/inside-china-ai/issues/847)) ([bd79301](https://github.com/0xPabloLI/inside-china-ai/commit/bd79301e96a960e1d72d08f8dfc31e7f6e4065a9))

## [1.25.7](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.25.6...tanstack_start_ts-v1.25.7) (2026-10-21)


### Bug Fixes

* **preflight:** warn only when a scene has no media intent ([#760](https://github.com/0xPabloLI/inside-china-ai/issues/760)) ([#840](https://github.com/0xPabloLI/inside-china-ai/issues/840)) ([bb26a35](https://github.com/0xPabloLI/inside-china-ai/commit/bb26a3521d2ea24880530f5e898666c8e6046b4a))
* **short-video:** loop-close PASS 分支读取真实的 string[] dataPoints ([#762](https://github.com/0xPabloLI/inside-china-ai/issues/762)) ([#839](https://github.com/0xPabloLI/inside-china-ai/issues/839)) ([7d3909b](https://github.com/0xPabloLI/inside-china-ai/commit/7d3909b4bb8a10c8efe130293fcd0437d6de8eef))

## [1.25.6](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.25.5...tanstack_start_ts-v1.25.6) (2026-10-21)


### Bug Fixes

* **short-video:** unify scene audio resolution across render and digital-human ([#566](https://github.com/0xPabloLI/inside-china-ai/issues/566)) ([#834](https://github.com/0xPabloLI/inside-china-ai/issues/834)) ([e0607e7](https://github.com/0xPabloLI/inside-china-ai/commit/e0607e70aae5fbf9153924c6716f1f72fe0deb42))

## [1.25.5](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.25.4...tanstack_start_ts-v1.25.5) (2026-10-21)


### Bug Fixes

* **short-video:** verify media bytes and provenance at the final media gate ([#759](https://github.com/0xPabloLI/inside-china-ai/issues/759)) ([#831](https://github.com/0xPabloLI/inside-china-ai/issues/831)) ([2338517](https://github.com/0xPabloLI/inside-china-ai/commit/2338517fed0662191809238617b3d6fb6163e185))

## [1.25.4](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.25.3...tanstack_start_ts-v1.25.4) (2026-10-21)


### Bug Fixes

* **short-video:** preserve leading symbols in restored subtitle tokens ([#816](https://github.com/0xPabloLI/inside-china-ai/issues/816)) ([#829](https://github.com/0xPabloLI/inside-china-ai/issues/829)) ([1394c9c](https://github.com/0xPabloLI/inside-china-ai/commit/1394c9ca29591f021d7f1e4e9084b8dc99269f8e))

## [1.25.3](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.25.2...tanstack_start_ts-v1.25.3) (2026-10-21)


### Bug Fixes

* **tts:** recognize split/near-miss brand names in the gate ([#689](https://github.com/0xPabloLI/inside-china-ai/issues/689)) ([#825](https://github.com/0xPabloLI/inside-china-ai/issues/825)) ([b530c9c](https://github.com/0xPabloLI/inside-china-ai/commit/b530c9cee787816813f10d0dc5c2c1e8ee29a204))

## [1.25.2](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.25.1...tanstack_start_ts-v1.25.2) (2026-10-21)


### Bug Fixes

* **short-video:** stabilize MLX TTS with seeds and F5 fallback ([#704](https://github.com/0xPabloLI/inside-china-ai/issues/704)) ([#819](https://github.com/0xPabloLI/inside-china-ai/issues/819)) ([c756f80](https://github.com/0xPabloLI/inside-china-ai/commit/c756f80c1554aa162fae73cb722acbd743ba74b0))

## [1.25.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.25.0...tanstack_start_ts-v1.25.1) (2026-10-20)


### Bug Fixes

* **short-video:** keep the dual-track spoken form out of burned-in subtitles ([#753](https://github.com/0xPabloLI/inside-china-ai/issues/753)) ([#814](https://github.com/0xPabloLI/inside-china-ai/issues/814)) ([b38098e](https://github.com/0xPabloLI/inside-china-ai/commit/b38098eeb1e3f095ee3258e323b8d36766f1b63c))

## [1.25.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.24.2...tanstack_start_ts-v1.25.0) (2026-10-20)


### Features

* **agents:** check the product-view three sentences on the PR body ([#811](https://github.com/0xPabloLI/inside-china-ai/issues/811)) ([5f44c6a](https://github.com/0xPabloLI/inside-china-ai/commit/5f44c6adeee5b3479376c24347eecf7e38fb06e9))

## [1.24.2](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.24.1...tanstack_start_ts-v1.24.2) (2026-10-20)


### Bug Fixes

* **kaggle:** pre-seed the wetext snapshot so cold start stops eating the inference budget ([#804](https://github.com/0xPabloLI/inside-china-ai/issues/804)) ([#806](https://github.com/0xPabloLI/inside-china-ai/issues/806)) ([99583ae](https://github.com/0xPabloLI/inside-china-ai/commit/99583aeebeb526ebf06f0ce82193983b7b06aa13))

## [1.24.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.24.0...tanstack_start_ts-v1.24.1) (2026-10-20)


### Bug Fixes

* **short-video:** independent parallel track timing in profile ([#623](https://github.com/0xPabloLI/inside-china-ai/issues/623)) ([#801](https://github.com/0xPabloLI/inside-china-ai/issues/801)) ([f016be0](https://github.com/0xPabloLI/inside-china-ai/commit/f016be07d9caed4f67337199daf12af7bd509db9))

## [1.24.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.23.0...tanstack_start_ts-v1.24.0) (2026-10-20)


### Features

* **short-video:** curated hook media contract ([#299](https://github.com/0xPabloLI/inside-china-ai/issues/299)) ([#798](https://github.com/0xPabloLI/inside-china-ai/issues/798)) ([7eb3f02](https://github.com/0xPabloLI/inside-china-ai/commit/7eb3f023a7a5c1577f96246e1815189ab51797e7))

## [1.23.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.22.4...tanstack_start_ts-v1.23.0) (2026-10-19)


### Features

* **pacing:** cap internal pauses at 250ms and let the hook floor reach cached takes ([#786](https://github.com/0xPabloLI/inside-china-ai/issues/786)) ([#790](https://github.com/0xPabloLI/inside-china-ai/issues/790)) ([c0f1670](https://github.com/0xPabloLI/inside-china-ai/commit/c0f1670572496c5f4c189a62854d20e60dbc817c))

## [1.22.4](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.22.3...tanstack_start_ts-v1.22.4) (2026-10-19)


### Bug Fixes

* **deps:** update minor and patch updates ([#788](https://github.com/0xPabloLI/inside-china-ai/issues/788)) ([f170fab](https://github.com/0xPabloLI/inside-china-ai/commit/f170fab1b13412e6eb74d30bb9be2df9bcc81aa9))

## [1.22.3](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.22.2...tanstack_start_ts-v1.22.3) (2026-10-19)


### Bug Fixes

* **publish:** gate the publish chain on article link readiness ([#429](https://github.com/0xPabloLI/inside-china-ai/issues/429)) ([#783](https://github.com/0xPabloLI/inside-china-ai/issues/783)) ([4ef1dfd](https://github.com/0xPabloLI/inside-china-ai/commit/4ef1dfd83f41938fc94561d1a83436eea5a1a225))

## [1.22.2](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.22.1...tanstack_start_ts-v1.22.2) (2026-10-18)


### Bug Fixes

* **asset-sourcer:** stop treating absent metadata as negative evidence ([#547](https://github.com/0xPabloLI/inside-china-ai/issues/547)) ([#769](https://github.com/0xPabloLI/inside-china-ai/issues/769)) ([7aa2259](https://github.com/0xPabloLI/inside-china-ai/commit/7aa22595f236bfbd11497d7cab317c803af49f7e))

## [1.22.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.22.0...tanstack_start_ts-v1.22.1) (2026-10-18)


### Bug Fixes

* **subtitles:** clause-aware sentence ends + clause-split fallback ([#746](https://github.com/0xPabloLI/inside-china-ai/issues/746)) ([8be67af](https://github.com/0xPabloLI/inside-china-ai/commit/8be67af5ec5cd25e8ded262eb1d0f3fe10ca8647))
* **subtitles:** clause-aware sentence ends + clause-split fallback ([#746](https://github.com/0xPabloLI/inside-china-ai/issues/746)) ([51706f3](https://github.com/0xPabloLI/inside-china-ai/commit/51706f324231d4bf547c3f497f1f71294bfc0f76))

## [1.22.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.21.1...tanstack_start_ts-v1.22.0) (2026-10-18)


### Features

* **content:** add the deepseek-v41-flash-1017 pack, article and source material ([6051fa2](https://github.com/0xPabloLI/inside-china-ai/commit/6051fa2f54a7daa6d2cca65c88948d521661f15f))
* **widget:** add the deepseek-1017 benchmark widget ([fdd1edd](https://github.com/0xPabloLI/inside-china-ai/commit/fdd1eddc1147e269483ae9b51649a1abfbd2c327))


### Bug Fixes

* **deepseek-1017:** widen the version-prefix cap and fix the article timeline ([788a4c0](https://github.com/0xPabloLI/inside-china-ai/commit/788a4c024d90d6922008f142b5c876b8fa542531))
* **short-video:** keep hyphenated model versions intact across the spoken/display split ([6ddc0cf](https://github.com/0xPabloLI/inside-china-ai/commit/6ddc0cf51110a961ee4f3a75d1c87250dbadb065))
* **widget:** use the text-xs token for the benchmark category chip ([da257cc](https://github.com/0xPabloLI/inside-china-ai/commit/da257cc820fad0c94862c6007161bd8de1207229))

## [1.21.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.21.0...tanstack_start_ts-v1.21.1) (2026-10-17)


### Bug Fixes

* **competitor-benchmark:** 修复拆解的两处静默失真（[#729](https://github.com/0xPabloLI/inside-china-ai/issues/729) [#730](https://github.com/0xPabloLI/inside-china-ai/issues/730)） ([#741](https://github.com/0xPabloLI/inside-china-ai/issues/741)) ([c09ebb7](https://github.com/0xPabloLI/inside-china-ai/commit/c09ebb775361fb30c6d95e920438a21714867545))

## [1.21.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.20.23...tanstack_start_ts-v1.21.0) (2026-10-17)


### Features

* **short-video:** batch competitor breakdown to schema v1 ([#300](https://github.com/0xPabloLI/inside-china-ai/issues/300)) ([b76c2ee](https://github.com/0xPabloLI/inside-china-ai/commit/b76c2ee3e69b8b4369a8484925fe02e11dc4a482))
* **short-video:** batch competitor breakdown to schema v1 ([#300](https://github.com/0xPabloLI/inside-china-ai/issues/300)) ([5284e21](https://github.com/0xPabloLI/inside-china-ai/commit/5284e21de9e6e7c2c6a5bc32cccdf64ba5299a58))


### Bug Fixes

* **short-video:** guard manifest path segments and scope --limit to real analyses ([#300](https://github.com/0xPabloLI/inside-china-ai/issues/300)) ([04331cc](https://github.com/0xPabloLI/inside-china-ai/commit/04331cc1bacf464233ea76a8b3c676514feed04d))

## [1.20.23](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.20.22...tanstack_start_ts-v1.20.23) (2026-10-17)


### Bug Fixes

* **short-video:** route TikTok downloads through yt-dlp ([#300](https://github.com/0xPabloLI/inside-china-ai/issues/300)) ([ec38431](https://github.com/0xPabloLI/inside-china-ai/commit/ec38431452cd870a386812b5e59e6ef31e47d3f8))
* **short-video:** TikTok 下载改走 yt-dlp，竞品视频批量抓取落地 ([#300](https://github.com/0xPabloLI/inside-china-ai/issues/300)) ([d8acc1b](https://github.com/0xPabloLI/inside-china-ai/commit/d8acc1b447542fae15fb8da7ebb1661bdafcc8a8))
* **short-video:** 修 droid-review 的两条 P1 + 加固 handle 路径 ([#300](https://github.com/0xPabloLI/inside-china-ai/issues/300)) ([49bf13c](https://github.com/0xPabloLI/inside-china-ai/commit/49bf13c34d7e9464eeafbe21af56d425aa7fc831))

## [1.20.22](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.20.21...tanstack_start_ts-v1.20.22) (2026-10-16)


### Bug Fixes

* **short-video:** 渲染暂存落到 assets/_staged/，不再污染策展目录 ([#708](https://github.com/0xPabloLI/inside-china-ai/issues/708)) ([23406ff](https://github.com/0xPabloLI/inside-china-ai/commit/23406ffa8341340253621054d3daa198eaf7aea9))

## [1.20.21](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.20.20...tanstack_start_ts-v1.20.21) (2026-10-16)


### Bug Fixes

* **session:** session:start 自动补齐 worktree 的依赖与本地构件 ([#701](https://github.com/0xPabloLI/inside-china-ai/issues/701)) ([1e813f0](https://github.com/0xPabloLI/inside-china-ai/commit/1e813f052cbfbdcef5878d733c2295e3e4468c1f))

## [1.20.20](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.20.19...tanstack_start_ts-v1.20.20) (2026-10-16)


### Bug Fixes

* **tts:** 引擎自动链改为 MLX 优先于 NPU（用户裁决 2026-10-16） ([#696](https://github.com/0xPabloLI/inside-china-ai/issues/696)) ([5da3641](https://github.com/0xPabloLI/inside-china-ai/commit/5da3641612034bf93614fe590f410cba06b34cc0))

## [1.20.19](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.20.18...tanstack_start_ts-v1.20.19) (2026-10-16)


### Bug Fixes

* **video:** [#357](https://github.com/0xPabloLI/inside-china-ai/issues/357) 视频素材不再默认使用容器 zoom 预设 ([#690](https://github.com/0xPabloLI/inside-china-ai/issues/690)) ([d66a57d](https://github.com/0xPabloLI/inside-china-ai/commit/d66a57dd368547ba2ff033aee253b03d44bf6e7c))
* **video:** [#425](https://github.com/0xPabloLI/inside-china-ai/issues/425) media-track 跳过显式 upscale: false 媒体 ([#694](https://github.com/0xPabloLI/inside-china-ai/issues/694)) ([477739a](https://github.com/0xPabloLI/inside-china-ai/commit/477739acbeac7a49b3747750629a118eebb59e6c))

## [1.20.18](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.20.17...tanstack_start_ts-v1.20.18) (2026-10-15)


### Bug Fixes

* **short-video:** recover Kaggle outputs per file when the batch download is cut ([#581](https://github.com/0xPabloLI/inside-china-ai/issues/581)) ([#684](https://github.com/0xPabloLI/inside-china-ai/issues/684)) ([7f41b7a](https://github.com/0xPabloLI/inside-china-ai/commit/7f41b7afa6e7ea44a4da656549a2ed6a13a57c7e))

## [1.20.17](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.20.16...tanstack_start_ts-v1.20.17) (2026-10-15)


### Bug Fixes

* **short-video:** converge bing_news to articles-only and name download failures ([#636](https://github.com/0xPabloLI/inside-china-ai/issues/636)) ([960b6e9](https://github.com/0xPabloLI/inside-china-ai/commit/960b6e90faf9ac0e40a21c011c3d8616bdd12f88))

## [1.20.16](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.20.15...tanstack_start_ts-v1.20.16) (2026-10-15)


### Bug Fixes

* **short-video:** emit phrase queries instead of fragmented single words ([#635](https://github.com/0xPabloLI/inside-china-ai/issues/635)) ([#676](https://github.com/0xPabloLI/inside-china-ai/issues/676)) ([ead658e](https://github.com/0xPabloLI/inside-china-ai/commit/ead658ecaf2c0e485a7958ae7e7a72e1e99a0c47))

## [1.20.15](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.20.14...tanstack_start_ts-v1.20.15) (2026-10-15)


### Bug Fixes

* **short-video:** spoken track 数字进对齐器 + 尾切回读验证（重放到 [#629](https://github.com/0xPabloLI/inside-china-ai/issues/629) 门禁之上） ([f750757](https://github.com/0xPabloLI/inside-china-ai/commit/f7507577ae74d659e5b5318f00f4b6ec5e4bd947))
* **short-video:** spoken-track cardinals + verified tail cut (re-land b23d554a over the [#629](https://github.com/0xPabloLI/inside-china-ai/issues/629) gate) ([95a7f5c](https://github.com/0xPabloLI/inside-china-ai/commit/95a7f5caaf000cb13b3522ef8c498bb55ff683e7))
* **short-video:** 超 trillion 量级的整数不再拼出丢量级的词（droid-review） ([5fef88c](https://github.com/0xPabloLI/inside-china-ai/commit/5fef88c56fef5694e31bc913e57d5c23af369678))

## [1.20.14](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.20.13...tanstack_start_ts-v1.20.14) (2026-10-15)


### Bug Fixes

* **short-video:** 公司 logo 不再被压扁——CanvasImage 补 objectFit ([3d45dcc](https://github.com/0xPabloLI/inside-china-ai/commit/3d45dcc4e6c7ac8a00bcb664242d3f02f4c11db8))
* **short-video:** 就地修改素材不再被资产缓存吞掉——三处复制点改为按 stat 重放 ([7092b66](https://github.com/0xPabloLI/inside-china-ai/commit/7092b66f24ee02661c29afe9f12bf58b74527949))
* **short-video:** 资产重放判定加 mtime 容差，消除每渲必拷的抖动 ([854b4fa](https://github.com/0xPabloLI/inside-china-ai/commit/854b4fab3313a66efa6e18be0037e5d081321d96))

## [1.20.13](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.20.12...tanstack_start_ts-v1.20.13) (2026-10-14)


### Bug Fixes

* **hooks:** hook liveness becomes a gate; OCR becomes an agent step ([#406](https://github.com/0xPabloLI/inside-china-ai/issues/406)) ([#660](https://github.com/0xPabloLI/inside-china-ai/issues/660)) ([f63f825](https://github.com/0xPabloLI/inside-china-ai/commit/f63f825b06a70546f2e79446b9d66410162b4ca2))

## [1.20.12](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.20.11...tanstack_start_ts-v1.20.12) (2026-10-14)


### Bug Fixes

* **deps:** update minor and patch updates to v4.0.534 ([#654](https://github.com/0xPabloLI/inside-china-ai/issues/654)) ([32acd86](https://github.com/0xPabloLI/inside-china-ai/commit/32acd86f46d90fb74686fa523a96aa24edc4e0d8))
* **session:** stop 不再把已被并行 gc 扫掉的分支报成「保留（未交付）」([#651](https://github.com/0xPabloLI/inside-china-ai/issues/651)) ([5e4f51d](https://github.com/0xPabloLI/inside-china-ai/commit/5e4f51da49243da8008631e2d451a05a7ab5c962))

## [1.20.11](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.20.10...tanstack_start_ts-v1.20.11) (2026-10-14)


### Bug Fixes

* **short-video:** yt-dlp 走 firefox 固定 profile + 尾裁切门禁 + asset-sourcer 消除命令注入 ([#640](https://github.com/0xPabloLI/inside-china-ai/issues/640)) ([0a45432](https://github.com/0xPabloLI/inside-china-ai/commit/0a45432ec12010f9935c9cee9d57b61ba95b5c9a))

## [1.20.10](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.20.9...tanstack_start_ts-v1.20.10) (2026-10-14)


### Bug Fixes

* **short-video,seo:** sweep the deferred shell-string + inline JSON-LD class ([#319](https://github.com/0xPabloLI/inside-china-ai/issues/319) tier 2) ([#638](https://github.com/0xPabloLI/inside-china-ai/issues/638)) ([68725ee](https://github.com/0xPabloLI/inside-china-ai/commit/68725ee5e7861a7ff68483a7a90c34d514a9884e))

## [1.20.9](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.20.8...tanstack_start_ts-v1.20.9) (2026-10-13)


### Bug Fixes

* **ocr:** [#319](https://github.com/0xPabloLI/inside-china-ai/issues/319) M/L batch — adjudicate 127 findings, fix 14 real ones ([#319](https://github.com/0xPabloLI/inside-china-ai/issues/319)) ([#630](https://github.com/0xPabloLI/inside-china-ai/issues/630)) ([359b718](https://github.com/0xPabloLI/inside-china-ai/commit/359b71850e6042c3f6b255610bddf9da153d57ae))

## [1.20.8](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.20.7...tanstack_start_ts-v1.20.8) (2026-10-13)


### Bug Fixes

* **ci:** filter the remaining documented test-fixture false positives ([#625](https://github.com/0xPabloLI/inside-china-ai/issues/625)) ([d438bdf](https://github.com/0xPabloLI/inside-china-ai/commit/d438bdfce0dec5741e182951669d646694850eae))

## [1.20.7](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.20.6...tanstack_start_ts-v1.20.7) (2026-10-13)


### Bug Fixes

* **scripts:** stop gc's namespace globs from pathname-expanding ([#626](https://github.com/0xPabloLI/inside-china-ai/issues/626)) ([74f68b2](https://github.com/0xPabloLI/inside-china-ai/commit/74f68b2774213f78d89c81c121a8faa5af29e507))

## [1.20.6](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.20.5...tanstack_start_ts-v1.20.6) (2026-10-13)


### Bug Fixes

* **security:** [#319](https://github.com/0xPabloLI/inside-china-ai/issues/319) OCR urgent batch — bound attachments, escape JSON-LD, argv-safe probes ([#618](https://github.com/0xPabloLI/inside-china-ai/issues/618)) ([9abbac1](https://github.com/0xPabloLI/inside-china-ai/commit/9abbac1082afbad3d6bf3ff12ffa89b8f068930c))

## [1.20.5](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.20.4...tanstack_start_ts-v1.20.5) (2026-10-12)


### Bug Fixes

* **lint:** give .mjs real correctness rules and stop CI's incremental gate scanning nothing ([#447](https://github.com/0xPabloLI/inside-china-ai/issues/447)) ([#614](https://github.com/0xPabloLI/inside-china-ai/issues/614)) ([440d374](https://github.com/0xPabloLI/inside-china-ai/commit/440d3746d0ead7634e5432e97e8e11dfef54f879))

## [1.20.4](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.20.3...tanstack_start_ts-v1.20.4) (2026-10-12)


### Bug Fixes

* **session:** close the gc residuals — TOCTOU, local-main-only, semgrep noise ([#610](https://github.com/0xPabloLI/inside-china-ai/issues/610)) ([5eed182](https://github.com/0xPabloLI/inside-china-ai/commit/5eed18204516c6beeeea9a131092f69cbdfc6278))

## [1.20.3](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.20.2...tanstack_start_ts-v1.20.3) (2026-10-12)


### Bug Fixes

* govern [#319](https://github.com/0xPabloLI/inside-china-ai/issues/319) OCR medium/low batch — static legal dates + derived concat list path ([#608](https://github.com/0xPabloLI/inside-china-ai/issues/608)) ([0e54168](https://github.com/0xPabloLI/inside-china-ai/commit/0e54168fe872a702aff182865efc224e7cd21e1a))

## [1.20.2](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.20.1...tanstack_start_ts-v1.20.2) (2026-10-12)


### Bug Fixes

* **session:** refresh origin/main before the stop delivery verdict ([b5fa241](https://github.com/0xPabloLI/inside-china-ai/commit/b5fa2415e6e0d8512ea28e58b79ec40ae1dc3442))

## [1.20.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.20.0...tanstack_start_ts-v1.20.1) (2026-10-12)


### Bug Fixes

* **session:** stop delivery proof, closeout fallback, honest hint ([5ead6e0](https://github.com/0xPabloLI/inside-china-ai/commit/5ead6e095bcdedcf797fc25d1b4fa3ac4ed4f0c0))

## [1.20.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.19.0...tanstack_start_ts-v1.20.0) (2026-10-12)


### Features

* **session:** gc PR-delivered criterion — close the post-merge drift gap ([67b34f9](https://github.com/0xPabloLI/inside-china-ai/commit/67b34f94f8135c4e15001a05b266998ddb513f45))

## [1.19.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.18.3...tanstack_start_ts-v1.19.0) (2026-10-12)


### Features

* **session:** gc subcommand — post-delivery sync + content-verified branch cleanup ([#591](https://github.com/0xPabloLI/inside-china-ai/issues/591)) ([aa0bcb4](https://github.com/0xPabloLI/inside-china-ai/commit/aa0bcb4a5fa791631d818461e9bbdfbbea8a3a61))


### Bug Fixes

* **article:** converge update outcome in the 2xx-no-representation branch ([#426](https://github.com/0xPabloLI/inside-china-ai/issues/426) follow-up) ([#593](https://github.com/0xPabloLI/inside-china-ai/issues/593)) ([28c6d68](https://github.com/0xPabloLI/inside-china-ai/commit/28c6d6881b5822c4e89d4dbb88e9c59e6badae48))
* **supabase:** harvest Lovable's preview-auth set reconciliation from lovable-sync ([e99e263](https://github.com/0xPabloLI/inside-china-ai/commit/e99e263f9ae73b68e67bb36949758f2780b52dce))

## [1.18.3](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.18.2...tanstack_start_ts-v1.18.3) (2026-10-12)


### Bug Fixes

* **deps:** update minor and patch updates to v4.0.533 ([#594](https://github.com/0xPabloLI/inside-china-ai/issues/594)) ([6dab2e5](https://github.com/0xPabloLI/inside-china-ai/commit/6dab2e56e030c7d9ed7022c7c1c5e7f9c21e29fd))

## [1.18.2](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.18.1...tanstack_start_ts-v1.18.2) (2026-10-12)


### Bug Fixes

* **article:** idempotent Supabase writes — bounded retry, slug reconciliation, sanitized errors ([#589](https://github.com/0xPabloLI/inside-china-ai/issues/589)) ([9677518](https://github.com/0xPabloLI/inside-china-ai/commit/96775184f1e5e4f166bd29064cb0509b3c64eb40))

## [1.18.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.18.0...tanstack_start_ts-v1.18.1) (2026-10-12)


### Bug Fixes

* **short-video:** paid-API filter crash — value-returning seam, mode matrix, offline CLI smoke ([#424](https://github.com/0xPabloLI/inside-china-ai/issues/424)) ([#586](https://github.com/0xPabloLI/inside-china-ai/issues/586)) ([fe69019](https://github.com/0xPabloLI/inside-china-ai/commit/fe690190f8bed96e86207a9a8675bacc89710546))

## [1.18.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.17.3...tanstack_start_ts-v1.18.0) (2026-10-12)


### Features

* **short-video:** offline env override, cache-miss diagnosis and the Step 0.4 ASS gate ([#394](https://github.com/0xPabloLI/inside-china-ai/issues/394)) ([#582](https://github.com/0xPabloLI/inside-china-ai/issues/582)) ([66a119d](https://github.com/0xPabloLI/inside-china-ai/commit/66a119d89f32dec3e4934bc5ec89939d440f3bb7))

## [1.17.3](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.17.2...tanstack_start_ts-v1.17.3) (2026-10-11)


### Bug Fixes

* **short-video:** raise the claim reveal line-height so claim-led hooks render ([#576](https://github.com/0xPabloLI/inside-china-ai/issues/576)) ([#578](https://github.com/0xPabloLI/inside-china-ai/issues/578)) ([c215905](https://github.com/0xPabloLI/inside-china-ai/commit/c2159052f6bb4b863df9cffa14b018edf1dadba9))

## [1.17.2](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.17.1...tanstack_start_ts-v1.17.2) (2026-10-11)


### Bug Fixes

* **short-video:** reserve the logo row width so a hook can render its subjectLogo ([#422](https://github.com/0xPabloLI/inside-china-ai/issues/422)) ([edb04f3](https://github.com/0xPabloLI/inside-china-ai/commit/edb04f35e3d86ac24d034e984e33b0b981a1131d))

## [1.17.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.17.0...tanstack_start_ts-v1.17.1) (2026-10-11)


### Bug Fixes

* **deps:** migrate recharts 3, react-day-picker 10 and zod 4 ([#570](https://github.com/0xPabloLI/inside-china-ai/issues/570)) ([ff0b818](https://github.com/0xPabloLI/inside-china-ai/commit/ff0b818a9ae587e496c07cb30f3ed6e239b091ed))

## [1.17.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.16.0...tanstack_start_ts-v1.17.0) (2026-10-11)


### Features

* **short-video:** parametrize the debug re-render tools with --content ([#567](https://github.com/0xPabloLI/inside-china-ai/issues/567)) ([b11f237](https://github.com/0xPabloLI/inside-china-ai/commit/b11f237674ef6a968b9956e197d7355f385bbb75))

## [1.16.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.15.3...tanstack_start_ts-v1.16.0) (2026-10-11)


### Features

* **short-video:** keyed upsert for the hashtag tracker so cycles stop stacking snapshots ([#565](https://github.com/0xPabloLI/inside-china-ai/issues/565)) ([f4070d8](https://github.com/0xPabloLI/inside-china-ai/commit/f4070d8d57e356e81b225ded10c7556014839963))

## [1.15.3](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.15.2...tanstack_start_ts-v1.15.3) (2026-10-11)


### Bug Fixes

* **short-video:** align on full TTS cache hits and fail closed at the subtitle render boundary ([#421](https://github.com/0xPabloLI/inside-china-ai/issues/421)) ([#561](https://github.com/0xPabloLI/inside-china-ai/issues/561)) ([ab3a699](https://github.com/0xPabloLI/inside-china-ai/commit/ab3a699e25858be38e15df361f8ac7d59fcb04ab))

## [1.15.2](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.15.1...tanstack_start_ts-v1.15.2) (2026-10-11)


### Bug Fixes

* **tts:** digit+unit merge aliases so heard "720p" satisfies expected "720 P" ([#548](https://github.com/0xPabloLI/inside-china-ai/issues/548)) ([#554](https://github.com/0xPabloLI/inside-china-ai/issues/554)) ([c019626](https://github.com/0xPabloLI/inside-china-ai/commit/c019626b8db638b271050825ae2d019b2f1ee136))

## [1.15.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.15.0...tanstack_start_ts-v1.15.1) (2026-10-11)


### Bug Fixes

* **tts:** candidate/approved cache trust boundary so paid takes survive aborted runs ([#423](https://github.com/0xPabloLI/inside-china-ai/issues/423)) ([#551](https://github.com/0xPabloLI/inside-china-ai/issues/551)) ([5473f14](https://github.com/0xPabloLI/inside-china-ai/commit/5473f14923b1afe2d76a02c13805b23df92ce520))

## [1.15.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.14.0...tanstack_start_ts-v1.15.0) (2026-10-10)


### Features

* **short-video:** Qwen native video path + A1 transcript ([#542](https://github.com/0xPabloLI/inside-china-ai/issues/542)), and a period-aware ASR repetition guard ([#418](https://github.com/0xPabloLI/inside-china-ai/issues/418)) ([#543](https://github.com/0xPabloLI/inside-china-ai/issues/543)) ([7597492](https://github.com/0xPabloLI/inside-china-ai/commit/75974927bdc8e2900b7804e223898d6a9cfeb562))

## [1.14.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.13.0...tanstack_start_ts-v1.14.0) (2026-10-09)


### Features

* **short-video:** wire the ASR repetition guard into both transcript exits ([#418](https://github.com/0xPabloLI/inside-china-ai/issues/418)) ([#536](https://github.com/0xPabloLI/inside-china-ai/issues/536)) ([1810f2a](https://github.com/0xPabloLI/inside-china-ai/commit/1810f2a20624917d76f33ffa662550d9facdc07d))

## [1.13.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.12.0...tanstack_start_ts-v1.13.0) (2026-10-09)


### Features

* **short-video:** [#414](https://github.com/0xPabloLI/inside-china-ai/issues/414) replace the [#360](https://github.com/0xPabloLI/inside-china-ai/issues/360) duration tiers with the window plan ([a4d6613](https://github.com/0xPabloLI/inside-china-ai/commit/a4d66130e5658e474050f7d1827c8a6a9a23fe08))
* **short-video:** [#414](https://github.com/0xPabloLI/inside-china-ai/issues/414) replace the [#360](https://github.com/0xPabloLI/inside-china-ai/issues/360) duration tiers with the window plan ([56d870c](https://github.com/0xPabloLI/inside-china-ai/commit/56d870c24e3974250b3c637afc3bc5be9791dfd4))

## [1.12.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.11.11...tanstack_start_ts-v1.12.0) (2026-10-09)


### Features

* **asr:** [#418](https://github.com/0xPabloLI/inside-china-ai/issues/418) Step 0.3 ASR 自检门禁——模型缺失在 TTS 花费前硬失败 ([9840f07](https://github.com/0xPabloLI/inside-china-ai/commit/9840f0750d97aad56e789603d9da014a6873a7df))
* **bench:** [#418](https://github.com/0xPabloLI/inside-china-ai/issues/418) ASR 运行时计时矩阵——四格 {turbo,large-v3}×{cpp,MLX} + 峰值内存 ([6472e25](https://github.com/0xPabloLI/inside-china-ai/commit/6472e2589dbe1ddb2cc9c23e434ecf11c8d48a93))


### Bug Fixes

* **asr:** [#418](https://github.com/0xPabloLI/inside-china-ai/issues/418) ADR-0020 单一真值源落到实处——cpp 模型路径/元数据改由常量派生 ([16f86fa](https://github.com/0xPabloLI/inside-china-ai/commit/16f86fa37e4a4a5e73dde3937b545c1589a0a996))
* **asr:** [#418](https://github.com/0xPabloLI/inside-china-ai/issues/418) 复核修复——opt-out 单一真值源 + 模型完整性自检 ([299d21f](https://github.com/0xPabloLI/inside-china-ai/commit/299d21f92b93cd4fc2945755c342432a2a50e552))
* **bench:** [#418](https://github.com/0xPabloLI/inside-china-ai/issues/418) 计时矩阵口径自述属实 + summary 聚合 + Metal 实测；补等价性 harness ([67a8906](https://github.com/0xPabloLI/inside-china-ai/commit/67a890653a1e8cc3ea77964523742f6a3ad7794c))

## [1.11.11](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.11.10...tanstack_start_ts-v1.11.11) (2026-10-09)


### Bug Fixes

* **kaggle:** bind the wheelhouse dataset to the record in git ([#521](https://github.com/0xPabloLI/inside-china-ai/issues/521)) ([7f2fc75](https://github.com/0xPabloLI/inside-china-ai/commit/7f2fc75c6a0693fcfe0a595b5cc48f009892ee4a))
* **kaggle:** bind the wheelhouse dataset to the record in git ([#521](https://github.com/0xPabloLI/inside-china-ai/issues/521)) ([f12014a](https://github.com/0xPabloLI/inside-china-ai/commit/f12014a627a38e649d2b7c6638a3d3783e46926c))
* **kaggle:** compare wheel sizes, not just names, and cap only the report ([#521](https://github.com/0xPabloLI/inside-china-ai/issues/521)) ([0bcc261](https://github.com/0xPabloLI/inside-china-ai/commit/0bcc2613c794105eea741bc8656f7348dc71fdfa))
* **kaggle:** correct the --no-run claim, keep the manifest JSON key-sorted ([#521](https://github.com/0xPabloLI/inside-china-ai/issues/521)) ([94ed633](https://github.com/0xPabloLI/inside-china-ai/commit/94ed6332f77b203b859e1da7e985e35808056a0f))
* **kaggle:** pin the CLI the build carrier installs ([#521](https://github.com/0xPabloLI/inside-china-ai/issues/521)) ([353ada5](https://github.com/0xPabloLI/inside-china-ai/commit/353ada5f96ff58d06c40e9fac366a779271222d1))

## [1.11.10](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.11.9...tanstack_start_ts-v1.11.10) (2026-10-09)


### Bug Fixes

* **kaggle:** build the sdist-only deps into wheels for the offline mount ([#231](https://github.com/0xPabloLI/inside-china-ai/issues/231)) ([9ab6a41](https://github.com/0xPabloLI/inside-china-ai/commit/9ab6a413a21996dee1cc5c884869301f552b137a))
* **kaggle:** download openai-whisper as an sdist in the wheelhouse ([#231](https://github.com/0xPabloLI/inside-china-ai/issues/231)) ([68830c9](https://github.com/0xPabloLI/inside-china-ai/commit/68830c9601483124e4eea31efa1d80493b9decce))
* **kaggle:** fail the wheelhouse build closed, and stop it building host wheels ([#231](https://github.com/0xPabloLI/inside-china-ai/issues/231)) ([b8c7916](https://github.com/0xPabloLI/inside-china-ai/commit/b8c79164b8a7a168d055e6ef1ed96d8985760e77))
* **kaggle:** fetch the sdist-only deps by URL and stop trusting the CLI's exit code ([#231](https://github.com/0xPabloLI/inside-china-ai/issues/231)) ([ce2a647](https://github.com/0xPabloLI/inside-china-ai/commit/ce2a64766418b8b78231b5283cdcbf817dcd502a))
* **kaggle:** key the push check on the CLI's terminal lines ([#231](https://github.com/0xPabloLI/inside-china-ai/issues/231)) ([2801c5c](https://github.com/0xPabloLI/inside-china-ai/commit/2801c5c99d09f2489ab37e90cf4df380e02bb8a0))
* **kaggle:** parse setuptools' bracketed requirements in the completeness check ([#231](https://github.com/0xPabloLI/inside-china-ai/issues/231)) ([f7f350b](https://github.com/0xPabloLI/inside-china-ai/commit/f7f350baea1a2174c0e43e382a37f10db8605406))
* **kaggle:** re-pin the TTS kernel for the Python 3.13 image ([#231](https://github.com/0xPabloLI/inside-china-ai/issues/231)) ([b5c9eeb](https://github.com/0xPabloLI/inside-china-ai/commit/b5c9eebecbe46b02f358312ea047f9474a9b9286))
* **kaggle:** re-pin the TTS kernel for the Python 3.13 image + offline wheels dataset ([#231](https://github.com/0xPabloLI/inside-china-ai/issues/231)) ([5defafe](https://github.com/0xPabloLI/inside-china-ai/commit/5defafe0d1a2ea5b1dcf78e2ef99036c713d90c9))
* **kaggle:** read the push log from a file, not a pipe ([#231](https://github.com/0xPabloLI/inside-china-ai/issues/231)) ([250fcfa](https://github.com/0xPabloLI/inside-china-ai/commit/250fcfa8a5bae3fd8e4951eeea1205c362200306))
* **kaggle:** restore the `+` Kaggle strips from wheel filenames on mount ([#231](https://github.com/0xPabloLI/inside-china-ai/issues/231)) ([375d016](https://github.com/0xPabloLI/inside-china-ai/commit/375d016b38a1d5b94040cbe78b614de0f7f3d839))

## [1.11.9](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.11.8...tanstack_start_ts-v1.11.9) (2026-10-09)


### Bug Fixes

* **tts:** bind Kaggle downloads to the requesting run ([#420](https://github.com/0xPabloLI/inside-china-ai/issues/420)) ([ffb5943](https://github.com/0xPabloLI/inside-china-ai/commit/ffb5943d688cff796fb87fe01171f69c700d93da))
* **tts:** bind Kaggle downloads to the requesting run ([#420](https://github.com/0xPabloLI/inside-china-ai/issues/420)) ([0a0b211](https://github.com/0xPabloLI/inside-china-ai/commit/0a0b21196554d2060b911a1f1e05a54615d83587))
* **tts:** close the review findings on the Kaggle artifact gate ([#420](https://github.com/0xPabloLI/inside-china-ai/issues/420)) ([78bb33a](https://github.com/0xPabloLI/inside-china-ai/commit/78bb33a19481bb1b30e953ae8b0c1ec2e7be67d9))

## [1.11.8](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.11.7...tanstack_start_ts-v1.11.8) (2026-10-08)


### Bug Fixes

* **deps:** restore emnapi optional entries pruned from the lockfile ([dce274f](https://github.com/0xPabloLI/inside-china-ai/commit/dce274fc70bd939bc5cfb8d9ed8d4d0269744121))
* **deps:** update minor and patch updates ([#505](https://github.com/0xPabloLI/inside-china-ai/issues/505)) ([d7c8601](https://github.com/0xPabloLI/inside-china-ai/commit/d7c8601b54cdc283eeaa8e7a28e77ec06e5be7dc))
* **deps:** update minor and patch updates to v4.0.532 ([#507](https://github.com/0xPabloLI/inside-china-ai/issues/507)) ([865875f](https://github.com/0xPabloLI/inside-china-ai/commit/865875f685d0172c548e836b46024d639c2ec4e5))
* **sources:** run the login gate before the anti-bot vocabulary ([#346](https://github.com/0xPabloLI/inside-china-ai/issues/346)) ([5cbc327](https://github.com/0xPabloLI/inside-china-ai/commit/5cbc327f177c0e1e5ebf10ab6adedc6ba4501271))
* **sources:** run the login gate before the anti-bot vocabulary ([#346](https://github.com/0xPabloLI/inside-china-ai/issues/346)) ([939d53a](https://github.com/0xPabloLI/inside-china-ai/commit/939d53aa0e8047848cfde2379b217cdbc0154dcc))
* **ui:** resolve the five react-hooks v7 compiler violations for real ([14cb997](https://github.com/0xPabloLI/inside-china-ai/commit/14cb9976d67409949d3a79bad251adecd8c2fdf4))
* **ui:** resolve the five react-hooks v7 compiler violations for real ([e6c15d4](https://github.com/0xPabloLI/inside-china-ai/commit/e6c15d4016659bdd739ecfc9de6154ffd4b6173f))

## [1.11.7](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.11.6...tanstack_start_ts-v1.11.7) (2026-10-06)


### Bug Fixes

* **deps:** update minor and patch updates to v4.0.530 ([#490](https://github.com/0xPabloLI/inside-china-ai/issues/490)) ([5f3724b](https://github.com/0xPabloLI/inside-china-ai/commit/5f3724b42ac6665ea72bbfd1dcce63b517f9bc02))

## [1.11.6](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.11.5...tanstack_start_ts-v1.11.6) (2026-10-06)


### Bug Fixes

* **deps:** update dependency [@lovable](https://github.com/lovable).dev/email-js to v0.3.1 ([#487](https://github.com/0xPabloLI/inside-china-ai/issues/487)) ([d2a8474](https://github.com/0xPabloLI/inside-china-ai/commit/d2a8474f6a9545964e379487d8c7e6e8eb4e059d))

## [1.11.5](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.11.4...tanstack_start_ts-v1.11.5) (2026-10-06)


### Bug Fixes

* **deps:** update dependency [@lovable](https://github.com/lovable).dev/mcp-js to v3 ([7ee76c3](https://github.com/0xPabloLI/inside-china-ai/commit/7ee76c3bf764245b21f716bab5b3239f646caf56))
* **deps:** update dependency [@lovable](https://github.com/lovable).dev/mcp-js to v3 ([1472d59](https://github.com/0xPabloLI/inside-china-ai/commit/1472d59916231a257f1e810f3688c3ff1afe5b39))
* **deps:** update dependency lucide-react to v1 ([f74cfea](https://github.com/0xPabloLI/inside-china-ai/commit/f74cfea3e28cdeb4a9ac220db3117a71c385655a))
* **deps:** update dependency lucide-react to v1 ([b2971d2](https://github.com/0xPabloLI/inside-china-ai/commit/b2971d2732a02891626c4a81692aaf4de35bb996))
* **lint:** keep react-hooks v7 compiler rules at warn + resync bun.lock ([7676784](https://github.com/0xPabloLI/inside-china-ai/commit/767678488b4138296fa764adfc1fc33ab0f3c384))

## [1.11.4](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.11.3...tanstack_start_ts-v1.11.4) (2026-10-04)


### Bug Fixes

* **lint:** writing-for-agents 门禁收敛触发面并整批压成一条 WARN ([5a1c485](https://github.com/0xPabloLI/inside-china-ai/commit/5a1c485abe6e9e22ef1284f0d510152c8a932ab4))
* **rag,lint:** reindex import + gate noise; add Pixelle-Video survey ([a04cd29](https://github.com/0xPabloLI/inside-china-ai/commit/a04cd29e3bcf1f9646662c08ed77baa723d6a81b))
* **rag:** js-yaml v5 无 default export，reindex 一直在模块加载期就崩 ([d905cf8](https://github.com/0xPabloLI/inside-china-ai/commit/d905cf87dae8fb75e147989665e97b4dfa0a98af))

## [1.11.3](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.11.2...tanstack_start_ts-v1.11.3) (2026-10-03)


### Bug Fixes

* **deps:** update minor and patch updates ([#449](https://github.com/0xPabloLI/inside-china-ai/issues/449)) ([3ad4bda](https://github.com/0xPabloLI/inside-china-ai/commit/3ad4bda5a09ef4ba6ff34d063a9ce6108953cf1d))

## [1.11.2](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.11.1...tanstack_start_ts-v1.11.2) (2026-10-01)


### Bug Fixes

* **bench:** PR [#443](https://github.com/0xPabloLI/inside-china-ai/issues/443) review — relevance parse sentinel, per-question resume keys, degraded-pair exclusion ([316e41b](https://github.com/0xPabloLI/inside-china-ai/commit/316e41b3c2cfa1949304384883899f605a549204))

## [1.11.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.11.0...tanstack_start_ts-v1.11.1) (2026-09-30)


### Bug Fixes

* **ci:** checkout 递归初始化 submodule，并让引用门禁不再谎报 ([b119951](https://github.com/0xPabloLI/inside-china-ai/commit/b11995146bb456ee40c15938dce6737421f64687))
* **lint:** 清掉 knip 打到的两处——多余 export 与未登记的 colima ([e44e456](https://github.com/0xPabloLI/inside-china-ai/commit/e44e456dea7ce6ee1da96c457ccfdbe271eabf58))


### Reverts

* **ci:** 撤回 submodules 初始化——私有子模块拿不到凭据就不能开 ([2e6532b](https://github.com/0xPabloLI/inside-china-ai/commit/2e6532b474e452d01a412ae70e4d19f7d3bc46ef))

## [1.11.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.10.0...tanstack_start_ts-v1.11.0) (2026-09-30)


### Features

* **bench:** [#414](https://github.com/0xPabloLI/inside-china-ai/issues/414) duration-aware per-window budget cap (min_spacing 1.0s) + Round T bookkeeping ([63b1607](https://github.com/0xPabloLI/inside-china-ai/commit/63b16076ddcb82f5080246bc9d8765b7d636a753))
* **bench:** [#414](https://github.com/0xPabloLI/inside-china-ai/issues/414) duration-aware per-window budget cap (min_spacing 1.0s) + Round T bookkeeping ([#439](https://github.com/0xPabloLI/inside-china-ai/issues/439)) ([63b1607](https://github.com/0xPabloLI/inside-china-ai/commit/63b16076ddcb82f5080246bc9d8765b7d636a753))
* **bench:** [#414](https://github.com/0xPabloLI/inside-china-ai/issues/414) 时长感知每窗上限定档 1.0s（扫参：召回不变、冗余回到 uniform_32 水平） ([b93ab7c](https://github.com/0xPabloLI/inside-china-ai/commit/b93ab7c5090c806f56af1927106db4ee335bacba))

## [1.10.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.9.1...tanstack_start_ts-v1.10.0) (2026-09-30)


### Features

* **loader:** [#417](https://github.com/0xPabloLI/inside-china-ai/issues/417) ticket-2c 装载层运行手册 + 官方单元 QA 臂 ([9bbf6e8](https://github.com/0xPabloLI/inside-china-ai/commit/9bbf6e874aec225fd5265f9e9cfcbf51e174fcb0))
* **short-video:** [#414](https://github.com/0xPabloLI/inside-china-ai/issues/414)/[#415](https://github.com/0xPabloLI/inside-china-ai/issues/415)/[#417](https://github.com/0xPabloLI/inside-china-ai/issues/417) keyframe windows, quality gates, unified video loader ([8a2bc2f](https://github.com/0xPabloLI/inside-china-ai/commit/8a2bc2f0bbcb5c467e95f890ca3baed92a13e855))
* **short-video:** [#414](https://github.com/0xPabloLI/inside-china-ai/issues/414)/[#415](https://github.com/0xPabloLI/inside-china-ai/issues/415)/[#417](https://github.com/0xPabloLI/inside-china-ai/issues/417) keyframe windows, quality gates, unified video loader ([#436](https://github.com/0xPabloLI/inside-china-ai/issues/436)) ([8a2bc2f](https://github.com/0xPabloLI/inside-china-ai/commit/8a2bc2f0bbcb5c467e95f890ca3baed92a13e855))


### Bug Fixes

* **short-video:** [#415](https://github.com/0xPabloLI/inside-china-ai/issues/415) review 两条：空转写必须走 INFRA + CPS 不计换行 ([88e3cc6](https://github.com/0xPabloLI/inside-china-ai/commit/88e3cc68ffc952cf58ea3a4fb940d3185351eb7f))
* **short-video:** [#415](https://github.com/0xPabloLI/inside-china-ai/issues/415) 响度回读去掉 spawnSync 的 bin 形参（Semgrep 新告警） ([e1bf196](https://github.com/0xPabloLI/inside-china-ai/commit/e1bf1968a154d5dced99ce15663f7f7ab2300538))
* **short-video:** [#415](https://github.com/0xPabloLI/inside-china-ai/issues/415)/[#417](https://github.com/0xPabloLI/inside-china-ai/issues/417) review 三条：INFRA 未标 fail-closed、bench 续跑偏置、时间戳进位 ([f1d3e2a](https://github.com/0xPabloLI/inside-china-ai/commit/f1d3e2a8b6bd154a4b2f6281b6eeb38cdf003045))

## [1.9.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.9.0...tanstack_start_ts-v1.9.1) (2026-09-30)


### Bug Fixes

* **deepseek-harness-desktop:** 订正 metadata.articleUrl 为真实域名 chinaai.news ([ca00f11](https://github.com/0xPabloLI/inside-china-ai/commit/ca00f1112de355f914c4b60466b11b0d366284df))
* **domain:** 清除误写的 chinaainews.com，全站引用统一为 chinaai.news ([48092cd](https://github.com/0xPabloLI/inside-china-ai/commit/48092cddb510ff688483091c0c652fff032138f5))

## [1.9.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.8.0...tanstack_start_ts-v1.9.0) (2026-09-30)


### Features

* **bench:** [#391](https://github.com/0xPabloLI/inside-china-ai/issues/391) 描述评分按用户裁决改口径（主报 METEOR/ROUGE-L + no-pend CIDEr） ([85acf5d](https://github.com/0xPabloLI/inside-china-ai/commit/85acf5d4cbcf9bbaf15ebc295464eb0d12f8da37))


### Bug Fixes

* **bench:** [#391](https://github.com/0xPabloLI/inside-china-ai/issues/391) QA unified denominator, caption metrics, research §17 ([4fdbef6](https://github.com/0xPabloLI/inside-china-ai/commit/4fdbef604d850e7dc696ad567e15e16c7b90ad82))
* **bench:** [#391](https://github.com/0xPabloLI/inside-china-ai/issues/391) 空选帧必须记分母（统一 276 题，不静默跳题） ([a72cf8b](https://github.com/0xPabloLI/inside-china-ai/commit/a72cf8bd87ea6f34228c9d7abaa3d72a36613e8b))
* **bench:** [#432](https://github.com/0xPabloLI/inside-china-ai/issues/432) review — select() 抛错与合法空选帧分开记账；无输出行不进 parser_check ([40f2e59](https://github.com/0xPabloLI/inside-china-ai/commit/40f2e59788a6d302720d5a35bc0f48380143c254))

## [1.8.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.7.0...tanstack_start_ts-v1.8.0) (2026-09-30)


### Features

* **bench:** [#391](https://github.com/0xPabloLI/inside-china-ai/issues/391) B'' —— 按 MiniCPM-o 官方 omni 规格装载（帧+音频段交织） ([480b47d](https://github.com/0xPabloLI/inside-china-ai/commit/480b47d10a958ea8904adca835b3f3c3743a2fca))
* **bench:** [#391](https://github.com/0xPabloLI/inside-china-ai/issues/391) KFS 适配器全方法 + 题对去重；QA 管线加音频臂（VM_AUDIO=1） ([685e597](https://github.com/0xPabloLI/inside-china-ai/commit/685e597514284639f4c7263b1ef6a1214febe99b))
* **bench:** [#391](https://github.com/0xPabloLI/inside-china-ai/issues/391) QA 臂加 tiered_v5 —— 几何口径已证明它修的是真缺陷 ([1b6bdb8](https://github.com/0xPabloLI/inside-china-ai/commit/1b6bdb86eae3f34a9a99b5dc64c094f2f970b0e2))
* **bench:** [#391](https://github.com/0xPabloLI/inside-china-ai/issues/391) QA 臂转写目录可切（VM_ASR_DIR，为 ctx-off 复跑准备） ([5780337](https://github.com/0xPabloLI/inside-china-ai/commit/578033713ed1d65f9bc0309f3ccec53be1beb043))
* **bench:** [#391](https://github.com/0xPabloLI/inside-china-ai/issues/391) 官方单元格式的 QA 臂 + 转写文本四种喂法对照 ([7e1fb94](https://github.com/0xPabloLI/inside-china-ai/commit/7e1fb9477ed9535bf764d5a4bcbfed4ccff632c3))
* **bench:** [#391](https://github.com/0xPabloLI/inside-china-ai/issues/391) 官方单元臂改用**官方代码**产出的输入（user 质疑成立） ([8dc2b2f](https://github.com/0xPabloLI/inside-china-ai/commit/8dc2b2fe509ecc46f11111765c7dd0851c90e6b4))
* **bench:** [#391](https://github.com/0xPabloLI/inside-china-ai/issues/391) 按「能测尽测」补齐所有方法的口径覆盖 ([5d7674a](https://github.com/0xPabloLI/inside-china-ai/commit/5d7674a7d667b56181ff91b3ee33b31771451e08))
* **bench:** [#391](https://github.com/0xPabloLI/inside-china-ai/issues/391) 描述质量评测链（ActivityNet Captions per-event + pycocoevalcap） ([2034f86](https://github.com/0xPabloLI/inside-china-ai/commit/2034f8638a71a3a2df1549a974a954ea0ac17acd))
* **bench:** [#391](https://github.com/0xPabloLI/inside-china-ai/issues/391) 转写脚本入 git（ctx-off 默认、可续跑、输出目录可切） ([1af482a](https://github.com/0xPabloLI/inside-china-ai/commit/1af482acc72fb547d63b481501dc70d62e97d391))


### Bug Fixes

* **bench:** [#391](https://github.com/0xPabloLI/inside-china-ai/issues/391) QA 臂四处静默失败（后缀剥离/方法缺失/超预算/零行 rc=0） ([42cccb6](https://github.com/0xPabloLI/inside-china-ai/commit/42cccb62d9dcd5e44fbfd896c84ccd46bd7ec02b))
* **bench:** [#391](https://github.com/0xPabloLI/inside-china-ai/issues/391) 修我的两处 bug（kffocus 缺 budget 形参、第三方臂的环境依赖）+ 预计算选帧模式 ([28cb45d](https://github.com/0xPabloLI/inside-china-ai/commit/28cb45d496adc2f0c5167a18b67f1244ec3e03c9))
* **bench:** [#391](https://github.com/0xPabloLI/inside-china-ai/issues/391) 描述基准改为事件窗内选帧（修 cap 协议偏差） ([a85959b](https://github.com/0xPabloLI/inside-china-ai/commit/a85959b26edbb6e220f8d4adc0adb2b35f1aaba2))
* **bench:** [#391](https://github.com/0xPabloLI/inside-china-ai/issues/391) 描述生成脚本三处 bug（启动即崩，修完才跑起来） ([235d85d](https://github.com/0xPabloLI/inside-china-ai/commit/235d85db426a8673c18906dae97d236f6c0f3548))
* **bench:** [#419](https://github.com/0xPabloLI/inside-china-ai/issues/419) review — KFS 适配器四条（K 预算 / 零帧臂 / 死表达式 / 汇总合并） ([126b7c9](https://github.com/0xPabloLI/inside-china-ai/commit/126b7c9ad91de92686670e768fa3f93adf3f5dc1))
* **bench:** [#419](https://github.com/0xPabloLI/inside-china-ai/issues/419) review — omni 单元脚本三条（陈旧帧 / ffprobe 重复 / 死导入） ([901f542](https://github.com/0xPabloLI/inside-china-ai/commit/901f542dd9c6454ad713ce4234e58c4fae265352))
* **bench:** [#419](https://github.com/0xPabloLI/inside-china-ai/issues/419) review — QA 臂三条（音频缓存投毒 / 双喂法误标 / 死代码） ([91957b0](https://github.com/0xPabloLI/inside-china-ai/commit/91957b003f3c3ea315ddf52182ff8e146d9156b1))
* **bench:** [#419](https://github.com/0xPabloLI/inside-china-ai/issues/419) review — 描述脚本两条（临时帧 finally 清理 / 时长探测入 try） ([eb213bf](https://github.com/0xPabloLI/inside-china-ai/commit/eb213bfe47d47896616ef942e9569f73088331cf))

## [1.7.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.6.1...tanstack_start_ts-v1.7.0) (2026-09-28)


### Features

* **bench:** [#391](https://github.com/0xPabloLI/inside-china-ai/issues/391) tiered v5 盲区修复 + TAKSF/LVNet-TSC 入表 + 预算扫描 + KFS-Bench 接入 ([efd6324](https://github.com/0xPabloLI/inside-china-ai/commit/efd63243a48beb20c130ebfd38485546e27b1b67))


### Bug Fixes

* **bench:** [#412](https://github.com/0xPabloLI/inside-china-ai/issues/412) review 两条 P3 —— eval.py 失败不再被记成成功、LVNet/KFFocus 显式守预算 ([8405c7d](https://github.com/0xPabloLI/inside-china-ai/commit/8405c7d3b120d9ca8b7419cb964ea965173979db))

## [1.6.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.6.0...tanstack_start_ts-v1.6.1) (2026-09-28)


### Bug Fixes

* **docs,content:** [#410](https://github.com/0xPabloLI/inside-china-ai/issues/410) review 四条：尾换行 / skill 名 / SHA 引用 / Boogu 峰值口径 ([2d33cdc](https://github.com/0xPabloLI/inside-china-ai/commit/2d33cdc0adc71e5d7bf0c99d39c59cb7f1826989))

## [1.6.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.5.1...tanstack_start_ts-v1.6.0) (2026-09-28)


### Features

* **bench:** [#391](https://github.com/0xPabloLI/inside-china-ai/issues/391) tiered v3 平坦段密度保底（L6）+ batch3 测试台 ([958a5a6](https://github.com/0xPabloLI/inside-china-ai/commit/958a5a6b40c5366b9e99805a3b370ce440e00cd2))
* **bench:** [#391](https://github.com/0xPabloLI/inside-china-ai/issues/391) unitree GT 终裁采纳三机制共识（用户授权代理裁决） ([6af4138](https://github.com/0xPabloLI/inside-china-ai/commit/6af4138165569f54b36e186699044bf0e3d01b50))
* **bench:** [#391](https://github.com/0xPabloLI/inside-china-ai/issues/391) 全方法统一测试台（批次一 CPU-only 十法横评） ([28cb428](https://github.com/0xPabloLI/inside-china-ai/commit/28cb42834fd21863827b97fd1c0f53a07d297078))
* **bench:** [#391](https://github.com/0xPabloLI/inside-china-ai/issues/391) 判据研究与 tiered 选帧器实证（bench-only） ([d0120cb](https://github.com/0xPabloLI/inside-china-ai/commit/d0120cb98dfce3304cd4e530a97d39399c560c78))
* **bench:** [#391](https://github.com/0xPabloLI/inside-china-ai/issues/391) 四方法入 harness（SLICE/InfoShot/K-frames/KFFocus）+ slice 进 QA 臂 ([7f7037f](https://github.com/0xPabloLI/inside-china-ai/commit/7f7037fe97f5b8180579621254ccc9e18a8d9ccc))
* **bench:** [#391](https://github.com/0xPabloLI/inside-china-ai/issues/391) 并入 KFS-Bench 三因子判据 + 修 tiered 两处缺陷 ([f4c197f](https://github.com/0xPabloLI/inside-china-ai/commit/f4c197fa220d093dcf331d1762d48db8fca02388))
* **bench:** [#391](https://github.com/0xPabloLI/inside-china-ai/issues/391) 批次二 embedding 选择器 + tiered 第二切点信号 ([519545f](https://github.com/0xPabloLI/inside-china-ai/commit/519545fbc47136770c0fba0371b8784f5c1fdbde))
* **bench:** [#391](https://github.com/0xPabloLI/inside-china-ai/issues/391) 真 SigLIP embedding 复测 + Video-MME QA 评测管线 ([2ef4017](https://github.com/0xPabloLI/inside-china-ai/commit/2ef40172a0a2bd9140f57c2db8a37a1e8e612aec))


### Bug Fixes

* **bench:** [#391](https://github.com/0xPabloLI/inside-china-ai/issues/391) SigLIP 臂走 PIL processor，坐实 tvF 根因非环境玄学 ([2ba5017](https://github.com/0xPabloLI/inside-china-ai/commit/2ba5017fef76d6aa921d4b4d5e81e3a6c4e96447))
* **bench:** [#391](https://github.com/0xPabloLI/inside-china-ai/issues/391) 逐条修 PR [#407](https://github.com/0xPabloLI/inside-china-ai/issues/407) bot review 的 6 条 thread（每条都先证伪/证实再改） ([e164cd4](https://github.com/0xPabloLI/inside-china-ai/commit/e164cd4b61c5bc7238d2d76a100ae96329a99fd9))

## [1.5.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.5.0...tanstack_start_ts-v1.5.1) (2026-09-27)


### Bug Fixes

* **#399:** 处理 droid-review 5 条（P1 cdp 悬空符号链接守卫 + P2/P3 文档与登记对齐） ([5f3e2d4](https://github.com/0xPabloLI/inside-china-ai/commit/5f3e2d4fbc2a08c4cb74a495f3fef68f27c49747))
* **lock:** 恢复 CI 已验证锁基线，仅摘除根 ws 声明（保留传递条目） ([535d713](https://github.com/0xPabloLI/inside-china-ai/commit/535d713e461fe89ca60782bbedd01837171060f5))

## [1.5.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.4.1...tanstack_start_ts-v1.5.0) (2026-09-27)


### Features

* **#391:** frame_strategy uniform/scene switch + bench matrix + YuNet side-by-side eval ([0b756ca](https://github.com/0xPabloLI/inside-china-ai/commit/0b756caef8656f61c56daf343c9c36ce9eceb8c0))
* **#391:** VLM keyframe selection experiment — frame_strategy uniform/scene + bench matrix + YuNet eval ([75541f1](https://github.com/0xPabloLI/inside-china-ai/commit/75541f1e4f867756ced4b3faec0484e64f858b3d))


### Bug Fixes

* **#391:** yunet_compare probe_duration error containment — skip bad asset, don't abort the loop (droid-review P2) ([85a3e5f](https://github.com/0xPabloLI/inside-china-ai/commit/85a3e5fdef5e59d8cd24250c96c6f7a42dd33e0b))

## [1.4.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.4.0...tanstack_start_ts-v1.4.1) (2026-09-26)


### Bug Fixes

* **#360:** leftover minors — offset video-only hard error, S8 render warning, closeE2V coverage ([95cd977](https://github.com/0xPabloLI/inside-china-ai/commit/95cd9776b498da1903216fed1814956e84716bd8))
* **#360:** leftover minors — offset video-only hard error, S8 render warning, closeE2V coverage ([cb4ca23](https://github.com/0xPabloLI/inside-china-ai/commit/cb4ca232f7db762a59a956d8bf20b662f8b57cd5))

## [1.4.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.3.0...tanstack_start_ts-v1.4.0) (2026-09-26)


### Features

* **#360:** long-video preprocessing — VLM tiered segmentation + videoStartOffsetMs schema/render ([a41dfcb](https://github.com/0xPabloLI/inside-china-ai/commit/a41dfcb9c969ed762c050bca03f47b493fb50506))
* **#360:** ticket-1 — VLM 时长分级分段分析 + durationMs 落盘 + 缓存 key 纳入窗口参数 ([1126956](https://github.com/0xPabloLI/inside-china-ai/commit/1126956b02b12ee38aa733a0317ea0c57cc59173))
* **#360:** ticket-2 — MediaField.videoStartOffsetMs 双写 schema + 渲染起播 offset + patch 校验 ([ef17f46](https://github.com/0xPabloLI/inside-china-ai/commit/ef17f462c1fd5315b42fb60f58b2d98e9fb1223a))


### Bug Fixes

* **#360:** review-media-patch formatPatchEntry emits videoStartOffsetMs — third formatter mirror (droid-review P3) ([d6d897e](https://github.com/0xPabloLI/inside-china-ai/commit/d6d897e874fda03938f48f21f6795848be43f9a8))

## [1.3.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.2.2...tanstack_start_ts-v1.3.0) (2026-09-26)


### Features

* **#361:** 全模态 VLM 引擎接入（MiniCPM-o 4.5 + emotion2vec+） ([021d7c4](https://github.com/0xPabloLI/inside-china-ai/commit/021d7c43bcf0e4243b7d36810c45632ea655d02e))


### Bug Fixes

* **#361:** resolve review findings — minicpm frame pass-through, &lt;|SOA&gt; regex, engine default from vlm-model.json ([5791058](https://github.com/0xPabloLI/inside-china-ai/commit/57910585b5536146aff44d3149775eb75aef0614))

## [1.2.2](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.2.1...tanstack_start_ts-v1.2.2) (2026-09-26)


### Bug Fixes

* **video:** compile-series argv execution removes shell path injection ([#319](https://github.com/0xPabloLI/inside-china-ai/issues/319)) ([5be83ad](https://github.com/0xPabloLI/inside-china-ai/commit/5be83ad938c58a44113f2b9f034236989fc4ac90))
* **video:** compile-series 改 argv 数组执行，消除 shell 路径注入（[#319](https://github.com/0xPabloLI/inside-china-ai/issues/319) OCR High） ([008bb2f](https://github.com/0xPabloLI/inside-china-ai/commit/008bb2ff727463c66f39742c988e0ed175a8e3fe))

## [1.2.1](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.2.0...tanstack_start_ts-v1.2.1) (2026-09-26)


### Bug Fixes

* **ci:** notify 兜底判别器改为 gate 日志优先（droid review P1） ([ccb7c12](https://github.com/0xPabloLI/inside-china-ai/commit/ccb7c12163293f1af12601c2ad1b06aaf306b77d)), closes [#339](https://github.com/0xPabloLI/inside-china-ai/issues/339)
* **ci:** seo-monitor 失败时评论不再失明（指出失败步骤 + 带出日志尾部） ([04b1d44](https://github.com/0xPabloLI/inside-china-ai/commit/04b1d4463d1726529a7e07bb800db28e3e184d9d))

## [1.2.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.1.0...tanstack_start_ts-v1.2.0) (2026-09-25)


### Features

* **#298:** FastMetal-5B-QAD B-roll T2V 评测——5B 全门通过胜出 + 评测框架落地 ([77ccc8a](https://github.com/0xPabloLI/inside-china-ai/commit/77ccc8a3d8a1ec682e3896504f5ec85073c95f5c))
* **#298:** 生产端口——5B 批量驱动 + runner tier 体系，B-roll 默认模型切换 FastMetal-5B ([d9b3fc4](https://github.com/0xPabloLI/inside-china-ai/commit/d9b3fc457ec772e60b5bd8116eee76229ee738ef))


### Bug Fixes

* **#298:** PR 评审线程修复——真实 P2 bug ×4 + eval 脚本去硬编码 + 元数据对齐 ([0ac2cdd](https://github.com/0xPabloLI/inside-china-ai/commit/0ac2cdd5c7c9284631f91ae4ee553dc5a2676570))
* **#298:** taehv 解码器探针降级为警告——CI/新机无缓存不再误判依赖缺失 ([d953a6d](https://github.com/0xPabloLI/inside-china-ai/commit/d953a6d79a83b96e12b159aeb2975c79705cc4ac))
* **#298:** 评审修复——编码器根守卫 + probe 用已解析 tier + 文档对齐 ([dabf5b3](https://github.com/0xPabloLI/inside-china-ai/commit/dabf5b3cf95c9bb8bf93cdcebc6512fc72565422))
* **vlm:** single source of truth for the VLM model id — vlm-model.json ([#351](https://github.com/0xPabloLI/inside-china-ai/issues/351)) ([b05c01f](https://github.com/0xPabloLI/inside-china-ai/commit/b05c01fe31b35efcac846700adae386eeedbe8e4))
* **vlm:** 补 getVlmModelId 真实调用测试——修复 CI 覆盖率棘轮（functions 72.46% &lt; 72.5%） ([5b342a1](https://github.com/0xPabloLI/inside-china-ai/commit/5b342a152a9417a559bd3e7acd2f8f5607dd1bd7))

## [1.1.0](https://github.com/0xPabloLI/inside-china-ai/compare/tanstack_start_ts-v1.0.0...tanstack_start_ts-v1.1.0) (2026-09-25)


### Features

* **#155:** aiImage 静态图生成 T2I 路径（Z-Image Turbo 默认后端） ([35fb416](https://github.com/0xPabloLI/inside-china-ai/commit/35fb41694210e3921b1c0d440b63ce2413f4879e))
* **#166:** B-roll 八维 prompt 常量注入（第二层） ([5ab4953](https://github.com/0xPabloLI/inside-china-ai/commit/5ab495329b875c636bd14cac91a0253ddec795af))
* **#179:** AMD ROCm CosyVoice3 测试脚本 + 阿里云 PAI-DSW backup 记录 ([7c6e362](https://github.com/0xPabloLI/inside-china-ai/commit/7c6e362f73f8bb1b277b26cb41869ef7907e4b18))
* **#179:** NPU TTS 适配 + Kaggle CUDA E2E 修复 —— CosyVoice3 引擎优先级定稿 ([74dfcf5](https://github.com/0xPabloLI/inside-china-ai/commit/74dfcf5d5f8f5dc07eae18942ee90e79581d048e))
* **#179:** 新增 Modal CUDA 引擎 + fallback 顺序调整 —— 先保证 CUDA emotion ([c4f87d1](https://github.com/0xPabloLI/inside-china-ai/commit/c4f87d120f7963be8a1173ab9475677e109ce03c))
* **#214 T2:** AvatarCard 前景卡片层（右中竖卡 + present 裁切 + fail-closed staging） ([8f61596](https://github.com/0xPabloLI/inside-china-ai/commit/8f61596dd233f46771d2a4aac8cfcd5d19f45903))
* **#214 T3:** 生成编排 CLI plan dry-run — 静音边界分段 + 费用预估 + 质量档授权门 ([bec0118](https://github.com/0xPabloLI/inside-china-ai/commit/bec01189531bbceb7ef25d93933b335e0010e566))
* **#214 T4:** 生成编排 run/resume — 远端任务状态机 + 2x 超分回写 + report ([5ce3adf](https://github.com/0xPabloLI/inside-china-ai/commit/5ce3adf4a9be3e29d075cde26795322c67c37aee))
* **#214 T5:** 帧审计三道关卡 — safe-zone 侵入指名 + 唇动存在 + 音画同步 ([cfe39ef](https://github.com/0xPabloLI/inside-china-ai/commit/cfe39ef8f4f1799e8a2bb8ecae080bf6276c9c9c))
* **#219:** 平台 Profile 模型与加载器 + TikTok Profile 落地（ticket 01） ([b4cb55d](https://github.com/0xPabloLI/inside-china-ai/commit/b4cb55d18ee2c8cc2f35756b7c18377d29f91e5a))
* **#225:** 优化点 1——媒体轨与语音轨并行（Promise.all join 后过 1.6 gate） ([f022ca6](https://github.com/0xPabloLI/inside-china-ai/commit/f022ca68aab91e4ded011e6711724ccd6d3537f5))
* **#225:** 步骤耗时 profiler 落地——main.mjs 全链路打点 ([161cda4](https://github.com/0xPabloLI/inside-china-ai/commit/161cda4b800aab4c01b5a9fd6afe6c3b71f52e53))
* **#226:** search-pool 集成 web-access/web-deep-research + NPU 适配成果 + 多轮调研文档 ([59a787e](https://github.com/0xPabloLI/inside-china-ai/commit/59a787eb339b5e7a9667a7d7be6e82043d912450))
* **#269:** CDP 自动化 profile 落代码级守卫 + 登录态复测 + 微信登录工具固化 ([55307bd](https://github.com/0xPabloLI/inside-china-ai/commit/55307bd1839be3d0d4a6585bf52105b118b70488))
* **#269:** 清扫 CLI 加 --out，防同日重跑覆盖证据 ([9677961](https://github.com/0xPabloLI/inside-china-ai/commit/9677961501ad73fe0d47fc7838c697374d434db8))
* **#269:** 清扫覆盖面扩到 55 源 + listing 源分类器修正 ([9392756](https://github.com/0xPabloLI/inside-china-ai/commit/9392756bcae6265ac250baa5e51b1e3fcb903638))
* **#269:** 逐源修复方法论 + 搜索 URL 全量清扫工具 ([fcdf917](https://github.com/0xPabloLI/inside-china-ai/commit/fcdf917da2b6f4c91f3982fd5dea34b3c3b04b07))
* **#309:** live probes + news-contract shortest path — parser dates, pool toArticle ISO, engine news params ([96021da](https://github.com/0xPabloLI/inside-china-ai/commit/96021dadd83f4e52fda8247d0bea3b4f2c09830b))
* **api:** add /api/health liveness endpoint ([7c0c585](https://github.com/0xPabloLI/inside-china-ai/commit/7c0c585576448b1e9868401df4f03965583ead8a))
* **b-roll:** [#240](https://github.com/0xPabloLI/inside-china-ai/issues/240) 批内 prompt 预编码 warm-up——每批 1 次 UMT5 加载 + 失败隔离固化 ([d0d9ac7](https://github.com/0xPabloLI/inside-china-ai/commit/d0d9ac7b69a64d357d3cfbd640fcf9c3b747e7c3))
* **b-roll:** [#249](https://github.com/0xPabloLI/inside-china-ai/issues/249) 限流源跳过换源（cap 等待 &gt;15s → skip）+ 百度图片/视频 backup 源 ([62053bb](https://github.com/0xPabloLI/inside-china-ai/commit/62053bb179d0a98423a8d963317c8a3e861fb7de))
* **b-roll:** switch T2I default to Boogu Image Turbo (Apache 2.0) ([d727428](https://github.com/0xPabloLI/inside-china-ai/commit/d727428a00975df28c1866c2cc19ed2797aec172))
* **cdp:** guard the proxy against concurrent pipeline load ([#273](https://github.com/0xPabloLI/inside-china-ai/issues/273) P0.2) ([8e8dd90](https://github.com/0xPabloLI/inside-china-ai/commit/8e8dd907e6c90344bedfc7c9bb951e80148f36d7))
* **ci:** delivery-record ledger — label state machine + recheck + sweep ([#315](https://github.com/0xPabloLI/inside-china-ai/issues/315)) ([ed19fe9](https://github.com/0xPabloLI/inside-china-ai/commit/ed19fe9e5634120bcfa2879bfe2af26b2dd8cb10))
* **dh:** presenter face 默认化 + 卡片描边/淡入 + [#224](https://github.com/0xPabloLI/inside-china-ai/issues/224) 半身像立票 ([accc064](https://github.com/0xPabloLI/inside-china-ai/commit/accc06428768a92dd6ef1fff68a072db6c7fb6ab))
* **dh:** run --force 一步清两处状态强制重生成 ([#233](https://github.com/0xPabloLI/inside-china-ai/issues/233)) ([1732086](https://github.com/0xPabloLI/inside-china-ai/commit/1732086c83edc8a30d39a8c6417f5b2359925630))
* **dh:** 使用策略调研结论落码 — plan 警告三件套 + guide 策略节 ([6e99638](https://github.com/0xPabloLI/inside-china-ai/commit/6e99638a9e7a3cc4c6affb481e27fa098afbe16a))
* **env:** TTS/渲染环境固化——wheels Dataset 快速路径 + 锁版 + .nvmrc ([#231](https://github.com/0xPabloLI/inside-china-ai/issues/231) 部分) ([997ec35](https://github.com/0xPabloLI/inside-china-ai/commit/997ec35a7ab9a6adde59001ed31b7f66ba688392))
* **guards:** three machine guards for tracker + test hygiene ([#321](https://github.com/0xPabloLI/inside-china-ai/issues/321)) ([0d5663d](https://github.com/0xPabloLI/inside-china-ai/commit/0d5663df696f1cc01fe81b9f90edd694a9c1a6b2))
* **health:** selector-health --fallback 巡检 + chrome-error 网络层定界（[#337](https://github.com/0xPabloLI/inside-china-ai/issues/337)） ([b733d91](https://github.com/0xPabloLI/inside-china-ai/commit/b733d91eff67788dc22f6da66c1c903f8e7ac554))
* **knowledge:** 公司关系图谱 SSOT——68 实体数据层接管 hashtag/实体色/写稿表述 ([#248](https://github.com/0xPabloLI/inside-china-ai/issues/248)) ([e2d1563](https://github.com/0xPabloLI/inside-china-ai/commit/e2d15631df6c50f0d06c9fb9e2d8a63235b0eeb1))
* **logging:** structured logger with centralized secret scrubbing ([71d9da2](https://github.com/0xPabloLI/inside-china-ai/commit/71d9da2ea7976b10f9a684f01fa6d1947609fad0))
* **preflight:** fail on missing TTS instruct coverage ([#273](https://github.com/0xPabloLI/inside-china-ai/issues/273) P1.3, [#270](https://github.com/0xPabloLI/inside-china-ai/issues/270)) ([511c176](https://github.com/0xPabloLI/inside-china-ai/commit/511c1767184511dc5dd87cecc20bf51c9f18d40d))
* **publish:** [#219](https://github.com/0xPabloLI/inside-china-ai/issues/219) T02 发布包生成器 Profile 化 + publish/{platform}/ 目录迁移 ([087395b](https://github.com/0xPabloLI/inside-china-ai/commit/087395b90e458ba8aa9b29c89702fac5ce4dd3a9))
* **publish:** [#219](https://github.com/0xPabloLI/inside-china-ai/issues/219) T03 发布器 Profile 化——设置/manual guide 单源 + 发布 HITL 门 ([34911d1](https://github.com/0xPabloLI/inside-china-ai/commit/34911d1543877c4ede01db71e5f218c83603f3bc))
* **remotion:** assetNeed 显式媒体覆盖 CSS-only 布局 + circle 标注参数化 ([fa40d33](https://github.com/0xPabloLI/inside-china-ai/commit/fa40d3318b1aa41bae106d7d710d623e7daa148b))
* **research:** fetch the 3 environmentalSignals in research mode ([#309](https://github.com/0xPabloLI/inside-china-ai/issues/309) §C) ([d0f2ea0](https://github.com/0xPabloLI/inside-china-ai/commit/d0f2ea0bfbd80f3a017acf808ad04cf720ec5f63))
* **scripts:** unified entry-point env loader lib/load-env.mjs ([#287](https://github.com/0xPabloLI/inside-china-ai/issues/287)) ([9090484](https://github.com/0xPabloLI/inside-china-ai/commit/90904843aa5ab421ee307ea3c90512d397ccbc96))
* **search-pool:** 搜索池消费方式从 MCP 常驻改为 skill + 按需 CLI ([#265](https://github.com/0xPabloLI/inside-china-ai/issues/265)) ([948bb02](https://github.com/0xPabloLI/inside-china-ai/commit/948bb02c00a7a79f7ec68f00ed140a7af9ecc343))
* **search:** add weibo_search keyword source via CDP ([#317](https://github.com/0xPabloLI/inside-china-ai/issues/317)) ([32d173e](https://github.com/0xPabloLI/inside-china-ai/commit/32d173e64d58f5e9a308e60fe810156ba3cae728))
* **search:** promote site: fallbacks, retire Grok bridge from material sources ([#309](https://github.com/0xPabloLI/inside-china-ai/issues/309)) ([bc34f67](https://github.com/0xPabloLI/inside-china-ai/commit/bc34f675522cc5faf4c1fedf500f7d782e9a6ed5))
* **search:** retire Grok MCP bridge — Bigsong direct + explicit pool eligibility ([#307](https://github.com/0xPabloLI/inside-china-ai/issues/307)) ([2f97be9](https://github.com/0xPabloLI/inside-china-ai/commit/2f97be912a98e616ff07dae31635e87a72109c5b))
* **search:** 死源检测 + 跳过标记——源 URL 前置探针、关键词相关性护栏、quarantine 生命周期 ([#269](https://github.com/0xPabloLI/inside-china-ai/issues/269) Phase 1) ([57b05ec](https://github.com/0xPabloLI/inside-china-ai/commit/57b05ec61fbffbbb810a68f8821f192a322b1244))
* **sources:** pool parse-drop alert and engine zero streaks ([#305](https://github.com/0xPabloLI/inside-china-ai/issues/305)) ([e73bb6b](https://github.com/0xPabloLI/inside-china-ai/commit/e73bb6b19b282cf41bc2dbe0961bfe7b4fa71e3e))
* **sourcing:** persistent 412 backoff guard for the yt-dlp channel ([319dd8c](https://github.com/0xPabloLI/inside-china-ai/commit/319dd8c0410eb9a8c23a1a7d377acda71b2a8fd6))
* **tracker:** claim-issue.sh 强制读评论 gate + 业界调研 ([#258](https://github.com/0xPabloLI/inside-china-ai/issues/258)) ([f50f9f9](https://github.com/0xPabloLI/inside-china-ai/commit/f50f9f924430a9260e1bf86c31d44a89c0f000d3))
* **tts:** [#232](https://github.com/0xPabloLI/inside-china-ai/issues/232) 对齐守卫——尾词后硬切 + crushed-word sanity ([4a4b139](https://github.com/0xPabloLI/inside-china-ai/commit/4a4b139844a1490e08fd1c0506b15f1cc63c1e5d))
* **tts:** [#235](https://github.com/0xPabloLI/inside-china-ai/issues/235) 旁白语速落地第一片——per-scene native speed 补差 + 缓存 key ([4a0a57b](https://github.com/0xPabloLI/inside-china-ai/commit/4a0a57bd7772ce49f24c7f68b2ece3f7ba8a99a6))
* **tts:** [#241](https://github.com/0xPabloLI/inside-china-ai/issues/241) Kaggle 批量 push 契约固化 + RUNNING 预算 30min + 缺音频 fail-closed ([3cc96e2](https://github.com/0xPabloLI/inside-china-ai/commit/3cc96e23ad735e5c12d9a986b3aaf490badf00a1))
* **tts:** [#244](https://github.com/0xPabloLI/inside-china-ai/issues/244) hook anchor instruct 全后端替换 + instruct 进缓存 key ([bffcf33](https://github.com/0xPabloLI/inside-china-ai/commit/bffcf33ed280e8eb545480d55ef1c6d9991ecc58))
* **tts:** [#244](https://github.com/0xPabloLI/inside-china-ai/issues/244) hook speed floor 1.1——带内 hook 补差，1.0 禁出成品 ([9773f84](https://github.com/0xPabloLI/inside-china-ai/commit/9773f84f99c3aabbddb576b54b32900afb937ed4))
* **tts:** ASR 升级 max-effort 默认 + whisper.cpp 后端 + 罗马数字版本号等价匹配 ([#251](https://github.com/0xPabloLI/inside-china-ai/issues/251)) ([3aa1aa7](https://github.com/0xPabloLI/inside-china-ai/commit/3aa1aa70e1cda63b0a48ee61b13b650bc3e6b981))
* **tts:** Kaggle kernel 按 slug 排队协调——QUEUED/RUNNING 分相轮询 + 独立排队超时 ([#250](https://github.com/0xPabloLI/inside-china-ai/issues/250)) ([3435cc7](https://github.com/0xPabloLI/inside-china-ai/commit/3435cc7360e1584d4a1a478a93577ebd0b514ee7))
* **tts:** make the TTS instruct standard a single source every engine inherits ([#270](https://github.com/0xPabloLI/inside-china-ai/issues/270)) ([3d9f616](https://github.com/0xPabloLI/inside-china-ai/commit/3d9f616e95947ab6d6c0f02f74f6c0e827c613c3))
* **tts:** measured-WPM pacing feedback loop, cancel hook/narrative static pair ([#252](https://github.com/0xPabloLI/inside-china-ai/issues/252)) ([a2edec5](https://github.com/0xPabloLI/inside-china-ai/commit/a2edec563295439ab7952aa50ffc0d972e9ac28d))
* **tts:** re-validate the resolved instruct at the Quality Gate ([#270](https://github.com/0xPabloLI/inside-china-ai/issues/270)) ([e75a583](https://github.com/0xPabloLI/inside-china-ai/commit/e75a583729a89581fd4957e3aa84011bc9535cfd))
* **tts:** 四维 Prompt 标准 + Quality Gate 复合 Token 解包对齐 100% 词准 ([#234](https://github.com/0xPabloLI/inside-china-ai/issues/234)) ([7a61629](https://github.com/0xPabloLI/inside-china-ai/commit/7a61629f8b51bf36c5b9550655593f63b6c17f0a))
* **vlm:** qwen38_vlm_wrapper 长视频分段分析（&gt;8s 自动切分合并） ([bbf7bc1](https://github.com/0xPabloLI/inside-china-ai/commit/bbf7bc1700c24eac250b4ea19206d2def2e61749))


### Bug Fixes

* **#155:** review findings —— IMAGE_GENERATING_STRATEGIES 单源导入 + 图像策略文案对齐 ([5dc368a](https://github.com/0xPabloLI/inside-china-ai/commit/5dc368a311844fde72c98b908d5ea301c0d98f19))
* **#155:** 图像策略报告/CLI 提示词对齐 —— 摘要 fix 命名 aiImage.prompt(6 维)+ Step 1.5d/help 文案补 T2I ([3321f48](https://github.com/0xPabloLI/inside-china-ai/commit/3321f48685e7006b696c7ea64414a9076a2d5e33))
* **#155:** 撤回 qwen4-preview fixture scene 11 —— 顶破 6-10 场景 preflight 上限 ([c68f717](https://github.com/0xPabloLI/inside-china-ai/commit/c68f71737b253451f1bd9b8939594d4e6d2f215d))
* **#214 T6b/T6c:** 帧审计真机校准 + E2E 收官 —— 三关实测定性重校准全绿 ([030fba9](https://github.com/0xPabloLI/inside-china-ai/commit/030fba9c0a1f064946d337181c647b677ce2703e))
* **#214 T6:** Kaggle 挂载约定漂移 —— 数据集挂在 /kaggle/input/datasets/ 下 ([d46981f](https://github.com/0xPabloLI/inside-china-ai/commit/d46981f4443d83713f45c3a8d68990712ad5f7aa))
* **#214 T6:** kernel 模板占位符只替换了 docstring 处 —— 代码行原样上天 ([9ed18e6](https://github.com/0xPabloLI/inside-china-ai/commit/9ed18e6a3ec47ed1e1a1ea76fdc528c535e37220))
* **#214 T6:** unit kernel 缺 sys.path.insert(0, CUSTOM_DIR) ([63eaf4e](https://github.com/0xPabloLI/inside-china-ai/commit/63eaf4ec1a8f72d46d3ea07729527eb8a9b1d2e5))
* **#214 T6:** v52 kernel 三连修 —— 上游漂移补丁 + OOM 语义恢复 + 输出列表污染 ([4e442b3](https://github.com/0xPabloLI/inside-china-ai/commit/4e442b346b144c36a2f72ee9e536eb8bdff02399))
* **#219:** review fixes——shape 校验补齐 cover/video 数值 + 收敛导出面 + 文档漂移锚 ([7fd04f4](https://github.com/0xPabloLI/inside-china-ai/commit/7fd04f4a32cfc2a68a8904c8db50078ba6d5c541))
* **#225:** dh-pilot-qwen4 数字人照片修正回写 + scene-10 重生成资产 ([18726af](https://github.com/0xPabloLI/inside-china-ai/commit/18726af7da6386dd264c32ce0edf084c83883871))
* **#225:** review findings——缓存标记透传 + 失败路径计时保真 + DI 收敛 ([295fb53](https://github.com/0xPabloLI/inside-china-ai/commit/295fb5316ce774eef9f8b3fb0fcfa07b50ec38ea))
* **#225:** scene-7 声明 refStyle=data——A/B 实证 data instruct 完整念出数字句 ([e8508bb](https://github.com/0xPabloLI/inside-china-ai/commit/e8508bbf46d39462532ee31dac906b33daf15c40))
* **#269:** cdp-wx-login 参数解析支持 `--source <key>` 空格形式 ([06302f6](https://github.com/0xPabloLI/inside-china-ai/commit/06302f6ec6eabae9885cbdf7812b4ab217f22c3e))
* **#269:** douyin / thepaper 源修复 + 反爬假阳生产缺陷 + 补「抽取层」第三轴 ([6751ac7](https://github.com/0xPabloLI/inside-china-ai/commit/6751ac7e81c6b14ade37ee06aeeeb48d391e0590))
* **#269:** selector-health 判决修正——SPA 水合竞态与晚到反爬插页不再造成假判决 ([4f943b0](https://github.com/0xPabloLI/inside-china-ai/commit/4f943b04104506b5b8fb1dd45e8058bdb24f9d18))
* **#269:** 四轴定案——抽取层优先 + 驱动搜索框回收 registry 行 + 探针无路由分诊 ([2bc41b8](https://github.com/0xPabloLI/inside-china-ai/commit/2bc41b8a9c6e65da4f6996471971c1b4842c8e27))
* **#269:** 探针判据分词汇表 + CDP 二轮复检（[#331](https://github.com/0xPabloLI/inside-china-ai/issues/331)/[#333](https://github.com/0xPabloLI/inside-china-ai/issues/333) 落地） ([bdfc2ce](https://github.com/0xPabloLI/inside-china-ai/commit/bdfc2ced72b5e92b1cd0cef81c6ef10e8e9b32b8))
* **#269:** 清扫 CLI 加载 .env.local（loadEnv + --env 覆盖） ([7d3073e](https://github.com/0xPabloLI/inside-china-ai/commit/7d3073ee582d887bb32b8ec881b21811e5c51708))
* **#269:** 轴 3 的凭据入口补齐——api 源不再「没给 key」被判成端点已死 ([7c24926](https://github.com/0xPabloLI/inside-china-ai/commit/7c249260e3cacb6e12a76cd2d78d268907e2bde2))
* **#308:** surface CDP extraction script errors — proxy passthrough, ScriptError, script-error trajectory ([b28bdbf](https://github.com/0xPabloLI/inside-china-ai/commit/b28bdbffbc60a34302a1b2c6a9ab3af666886169))
* **analytics:** pending-analysis.json 在 manual-guide 档落笔，修复发布后永不写入的断链 ([#260](https://github.com/0xPabloLI/inside-china-ai/issues/260)) ([91747ec](https://github.com/0xPabloLI/inside-china-ai/commit/91747ec9c45fd1146b84fa09f362873c88234db6))
* **analytics:** tiktok-video-details 去 locale 硬编码 + 零产出 fail-loud ([d3f9782](https://github.com/0xPabloLI/inside-china-ai/commit/d3f978206adfc27c2f23702320ecc342d6cbbcd8))
* **assets:** gated assignment fail-closed — unbound fallback assets never assigned ([#297](https://github.com/0xPabloLI/inside-china-ai/issues/297)) ([a4ce959](https://github.com/0xPabloLI/inside-china-ai/commit/a4ce959e7fb40cded09468e13d7ba8ef6face778))
* **assets:** read youtube yt-dlp downloads' cookies from Chrome ([#313](https://github.com/0xPabloLI/inside-china-ai/issues/313)) ([9760bda](https://github.com/0xPabloLI/inside-china-ai/commit/9760bdabe77dfa6cefdd9f0e3ec46af0fda8235b))
* **assets:** rebuild coverr download URL from free rendition direct links ([#312](https://github.com/0xPabloLI/inside-china-ai/issues/312)) ([bfaf4da](https://github.com/0xPabloLI/inside-china-ai/commit/bfaf4daff4f1978832d81312446f0e6d2adc544b))
* **ci:** generate route tree before type check ([d2c4405](https://github.com/0xPabloLI/inside-china-ai/commit/d2c4405f3d3416c19b3f80807e0bd7722afaa3a2))
* **ci:** grandfather pre-cutoff closures out of the delivery-record ledger ([#315](https://github.com/0xPabloLI/inside-china-ai/issues/315)) ([5507c66](https://github.com/0xPabloLI/inside-china-ai/commit/5507c6627e34b1446df7c052afee4c077083f633))
* **ci:** install ffmpeg for audio test suites ([2ba4140](https://github.com/0xPabloLI/inside-china-ai/commit/2ba41403e88552b93bbe38576a3b8b5223f7b903))
* **ci:** read event name via context.eventName inside github-script ([bfb2264](https://github.com/0xPabloLI/inside-china-ai/commit/bfb22641ff0e70f830ec1ec8ce42670651875839))
* **ci:** remove dup hasRecord in recheck — compile gate added ([#315](https://github.com/0xPabloLI/inside-china-ai/issues/315)) ([cac72eb](https://github.com/0xPabloLI/inside-china-ai/commit/cac72eb24fdec2072a755fc44dbb18e61a59b0c7))
* **ci:** run quality job on macOS arm64 to match the dev platform ([34f7721](https://github.com/0xPabloLI/inside-china-ai/commit/34f77210e8f82ded9d5807f80626e27687c37a85))
* **ci:** sync package-lock with [@emnapi](https://github.com/emnapi) entries so npm ci works ([ba86840](https://github.com/0xPabloLI/inside-china-ai/commit/ba86840c9de56f1804fcdc34aaa6f63748136a01))
* **ci:** use npm install instead of npm ci ([b9768c5](https://github.com/0xPabloLI/inside-china-ai/commit/b9768c57e8b160e84fc6916211eda70f276e1e10))
* **ci:** 文档门禁的轮换豁免正则是死代码——真实行形态从来没被匹配过 ([4e9d09e](https://github.com/0xPabloLI/inside-china-ai/commit/4e9d09e13fed003d5b523f9b6b3603e6a6fc994f))
* **ci:** 清 knip finding——删 playwright-core + 配置化 remotion 包 + 收敛过时 ignore ([c62ec34](https://github.com/0xPabloLI/inside-china-ai/commit/c62ec340d3bd756c263fa3d167ea66fdfeaf2c6b)), closes [#330](https://github.com/0xPabloLI/inside-china-ai/issues/330)
* claim gate assigns explicit login with read-back assertion ([#311](https://github.com/0xPabloLI/inside-china-ai/issues/311)) ([3ece3c4](https://github.com/0xPabloLI/inside-china-ai/commit/3ece3c4e1718f1fd3c8485d6f9f72aa0b07b745a))
* **content:** add mediaStrategy + aiVideo.prompt to all anthropic-distillation scenes ([7c49803](https://github.com/0xPabloLI/inside-china-ai/commit/7c498035a1b136b7ef01dd2a58488d8981a88296))
* **dh:** AvatarCard 移除 loop（念完嘴仍动）+ DH_KERNEL_TAG 强制重生成绕行 ([0f84ae4](https://github.com/0xPabloLI/inside-china-ai/commit/0f84ae41623106155f2e71ce9c1e902d95360db0))
* **docs:** cloud-gpu-options AMD!GB 笔误修正为 AMD GPU ([fd9a83e](https://github.com/0xPabloLI/inside-china-ai/commit/fd9a83e9d5af35b3d56959c93f33ccdcddd742b9))
* **env:** ~/bin 隧道脚本不能是软链（launchd 无 TCC 授权）+ 加同步入口 ([2a132c8](https://github.com/0xPabloLI/inside-china-ai/commit/2a132c8df24940778bbf0abb36c5b89b168a00c7))
* **env:** colima 隧道恢复自愈 + session 基线改用 origin/main ([f44b117](https://github.com/0xPabloLI/inside-china-ai/commit/f44b1179a6e60345aeb26f46f811e7413bffb171))
* **hashtags:** map ant-group and amd in ENTITY_HASHTAG_MAP and entity aliases ([8e2cc06](https://github.com/0xPabloLI/inside-china-ai/commit/8e2cc06b68f3dcd15a8e6d8ccd1a2a4fc6010090))
* **health:** searxng_search 误判修复 + 体检「生产可用」兜底接管口径 ([d4f4343](https://github.com/0xPabloLI/inside-china-ai/commit/d4f4343ca11e266ee767765e67c602e426dbe098))
* **hooks:** block foreign-commit drops when a second worktree proves a parallel writer ([918c7e8](https://github.com/0xPabloLI/inside-china-ai/commit/918c7e89b8ab73f8860ce487f9c57badd15396e5))
* **kernels:** 模型源选型定则——国外云主选 HF，国内云主选 ModelScope ([837f3c4](https://github.com/0xPabloLI/inside-china-ai/commit/837f3c48c10baf22955241167d2437ce718f6349))
* **lint:** ignore research-mirror .venvs stalling the full-repo run ([fed4092](https://github.com/0xPabloLI/inside-china-ai/commit/fed4092678cb38b8c3cb2bcb0db272f30f2173ba))
* **main:** restore 17 paths clobbered by Lovable merge d32b470 ([680c172](https://github.com/0xPabloLI/inside-china-ai/commit/680c172a351d03e459c28792d17f6bbbd3d04c39))
* **media:** CDP preflight 硬门 + 搜索缓存即时落盘 ([3aa91e6](https://github.com/0xPabloLI/inside-china-ai/commit/3aa91e6be9a7f7a642e0fe00283eb079eba8ef1c))
* **pipeline:** fail closed when an avatar clip is shorter than its voiceover ([#272](https://github.com/0xPabloLI/inside-china-ai/issues/272)) ([9ec0489](https://github.com/0xPabloLI/inside-china-ai/commit/9ec0489d1167e226dd68b6e83f833d9f7e8ebacd))
* **pipeline:** fail closed when an avatar clip is shorter than its voiceover ([#272](https://github.com/0xPabloLI/inside-china-ai/issues/272)) ([4c4df6e](https://github.com/0xPabloLI/inside-china-ai/commit/4c4df6eaebcb7bc74572b92ff678c6cdb3861c70))
* **pipeline:** main.mjs 完成后优雅退出——关停常驻 ASR worker + 强制 exit ([#254](https://github.com/0xPabloLI/inside-china-ai/issues/254)) ([56bc8fc](https://github.com/0xPabloLI/inside-china-ai/commit/56bc8fcc3e1702bd42e1e5a0341a808529b09ae8))
* **remotion:** HookScene source slot 底边贴合 band 触发 container-overflow 0.277px ([#255](https://github.com/0xPabloLI/inside-china-ai/issues/255)) ([9e02c05](https://github.com/0xPabloLI/inside-china-ai/commit/9e02c056be81b775c9c64b121ba5302a74860fab))
* **review:** address code-review findings on readiness commits ([eb64e5d](https://github.com/0xPabloLI/inside-china-ai/commit/eb64e5d9efecb267a493b1507f317cc0dc0434f2))
* **scripts:** googleSiteFallback opens the Google page again — capabilities no longer shadow it ([#292](https://github.com/0xPabloLI/inside-china-ai/issues/292)) ([f3d10ba](https://github.com/0xPabloLI/inside-china-ai/commit/f3d10baa4176e9cc0d37b03cb9605f5f17062e45))
* **scripts:** map Serper link/snippet vocabulary in pool parseArticles ([#281](https://github.com/0xPabloLI/inside-china-ai/issues/281)) ([ef44779](https://github.com/0xPabloLI/inside-china-ai/commit/ef447798a8b12939d308c858cef2f1ffa15b04a5))
* **scripts:** pool runs before the Grok last resort — x_search pool-eligible via Bigsong bridge ([#292](https://github.com/0xPabloLI/inside-china-ai/issues/292)) ([d34b207](https://github.com/0xPabloLI/inside-china-ai/commit/d34b2070ce0b6e38045fff7b4d1846c6245073ed))
* **scripts:** publish-tiktok Supabase save resolved a nonexistent path ([14e5d4b](https://github.com/0xPabloLI/inside-china-ai/commit/14e5d4bd8a1de74ff30b0b287ed25372e84f6151))
* **scripts:** x_search exits the pool — platform-faithful chain per [#292](https://github.com/0xPabloLI/inside-china-ai/issues/292) verdict (2026-09-15) ([6021ad0](https://github.com/0xPabloLI/inside-china-ai/commit/6021ad0ffa4b6eb0aea12a2d972d8e5cd81bfa1b))
* **search-pool:** 测试断言跟上 [#226](https://github.com/0xPabloLI/inside-china-ai/issues/226) 引擎扩展——opts.engines 钉链 + 补 Serper 覆盖 ([2ecbc26](https://github.com/0xPabloLI/inside-china-ai/commit/2ecbc26970a45030b5ab680a831ca68833a9bfd4)), closes [#229](https://github.com/0xPabloLI/inside-china-ai/issues/229)
* **search:** pin mcp_grok_search output contract — mapper parses it ([#307](https://github.com/0xPabloLI/inside-china-ai/issues/307) follow-up) ([e6f7cbb](https://github.com/0xPabloLI/inside-china-ai/commit/e6f7cbb1d70d0111ff4d4dbf64461f229eaeb4e4))
* **search:** skip the [#269](https://github.com/0xPabloLI/inside-china-ai/issues/269) pre-flight probe for needsAuth sources ([#317](https://github.com/0xPabloLI/inside-china-ai/issues/317)) ([f7e18df](https://github.com/0xPabloLI/inside-china-ai/commit/f7e18df9302a3392d7ce523d3fdaa28b3cd0fe5e))
* **search:** stop unauthenticated probes judging login-gated sources ([#285](https://github.com/0xPabloLI/inside-china-ai/issues/285)) ([47fbeaf](https://github.com/0xPabloLI/inside-china-ai/commit/47fbeaf2d412b556815a6926fff1ef1742b96357))
* **search:** weibo_search time extraction survives the live DOM ([#317](https://github.com/0xPabloLI/inside-china-ai/issues/317)) ([866a90e](https://github.com/0xPabloLI/inside-china-ai/commit/866a90e0484572c06a190111d9d97613dd0d27e5))
* **skills:** break search-pool Route C circular reference into web-access ([#284](https://github.com/0xPabloLI/inside-china-ai/issues/284)) ([4c8e92c](https://github.com/0xPabloLI/inside-china-ai/commit/4c8e92c6e7ee27b70cb69830dc3f4a86f0a08ad2))
* **skills:** polish [#284](https://github.com/0xPabloLI/inside-china-ai/issues/284) wording after dual-axis review ([0340949](https://github.com/0xPabloLI/inside-china-ai/commit/03409494ddd15c769439ac979fbdc64410444782))
* **source-url-discover:** URL 对齐审计模式 + classifyUrlDiff ([ffed09b](https://github.com/0xPabloLI/inside-china-ai/commit/ffed09b067fecda447afd950f1c906b59da653e9))
* **sources:** digg_search 降级 Google site:digg.com 主层（[#269](https://github.com/0xPabloLI/inside-china-ai/issues/269) Round I 续） ([06eaa3b](https://github.com/0xPabloLI/inside-china-ai/commit/06eaa3bd2768b7de70097644e17a52c692aac776))
* **sources:** polymarket 搜索重定向修复 + duckduckgo 标记放弃（[#269](https://github.com/0xPabloLI/inside-china-ai/issues/269) Round I 续） ([9391b0f](https://github.com/0xPabloLI/inside-china-ai/commit/9391b0f156a7c7a35c3eb3899ecc347849779457))
* **sources:** techmeme_search / wechat_dongchabeating 换 h3 抽取（Google SERP legacy 块失效） ([4047051](https://github.com/0xPabloLI/inside-china-ai/commit/40470517f74133f06395967bafdd4c860282677f)), closes [#336](https://github.com/0xPabloLI/inside-china-ai/issues/336)
* **sourcing:** ytdlp-guard review fixes — anchor 412 match, reset ladder on expiry ([78a7952](https://github.com/0xPabloLI/inside-china-ai/commit/78a7952e2ee4cc9429224e786631dd3ffd1fbbb4))
* **tests:** cut the last real-network test dependencies ([#317](https://github.com/0xPabloLI/inside-china-ai/issues/317) follow-up) ([95a28b4](https://github.com/0xPabloLI/inside-china-ai/commit/95a28b4e1a94ad243168a02370777080385ae826))
* **tests:** make media-bg and visual-analyzer-pool suites portable ([5e1c97b](https://github.com/0xPabloLI/inside-china-ai/commit/5e1c97bcdd24ec5b6bfcbf99d7d965e99216d115))
* **tests:** 清零 9 个预存测试失败——三个陈旧测试桩 + 一个漏掉的可测性 seam ([d13cd7f](https://github.com/0xPabloLI/inside-china-ai/commit/d13cd7fd26772aa59c0be7613bcab274852c89d9))
* **tts,#225:** CosyVoice3 Kaggle 模型 Dataset 化 — 挂载替代在线下载 ([e29ed9a](https://github.com/0xPabloLI/inside-china-ai/commit/e29ed9a293d930430bacd8f6bba8a0c74d07f18b))
* **tts,#227:** 千分位数字 TTS 输入剥离逗号 — CosyVoice 断词根因修复 ([6d48180](https://github.com/0xPabloLI/inside-china-ai/commit/6d481804af4a650a017bccb274575777bdabfefb))
* **tts:** [#244](https://github.com/0xPabloLI/inside-china-ai/issues/244) hook floor 改为下界语义——不把 env/手设 override 拉回 1.1 ([74c6885](https://github.com/0xPabloLI/inside-china-ai/commit/74c68858ac33bef8ad1090e076ab124395b750f8))
* **tts:** CosyVoice3-MLX S3 tokenizer /tmp 依赖守卫（静默 0s 空音频） ([a63f688](https://github.com/0xPabloLI/inside-china-ai/commit/a63f688707443c37dcc2591465a32bcd6bfa53a1))
* **tts:** CosyVoice3-MLX 认领 _000 分块输出——新鲜 take 被 stale 文件顶替 ([49c328b](https://github.com/0xPabloLI/inside-china-ai/commit/49c328bfecb5708f68f7b41cafdbb85ebbb145df))
* **tts:** derive Kaggle kernel slug from content id, fail-fast without it ([#267](https://github.com/0xPabloLI/inside-china-ai/issues/267)) ([bb99899](https://github.com/0xPabloLI/inside-china-ai/commit/bb99899299ec5d36545d74eb58a4ed31d4e44cb6))
* **tts:** Kaggle 环境固化 + TTS Quality Gate 与自愈重试 + 口播双轨支持 ([#234](https://github.com/0xPabloLI/inside-china-ai/issues/234)) ([79c6d3a](https://github.com/0xPabloLI/inside-china-ai/commit/79c6d3a5e0fb784bf0aa8705c0c12f03ac15805d))
* **tts:** name the speed levers in the pacing floor block ([#271](https://github.com/0xPabloLI/inside-china-ai/issues/271) follow-up) ([bed1366](https://github.com/0xPabloLI/inside-china-ai/commit/bed1366328d4e0edcde96d6929e83a6974770498))
* **tts:** split Quality-Gate failures into pacing vs acoustic and fail closed ([#271](https://github.com/0xPabloLI/inside-china-ai/issues/271)) ([fd71d04](https://github.com/0xPabloLI/inside-china-ai/commit/fd71d04a4b802680aec34d9bee297d25526c575d))
* **tts:** 自动 fallback 链截断至 f5-mlx，qwen/edge/say 仅人工指定 ([2a36a48](https://github.com/0xPabloLI/inside-china-ai/commit/2a36a48fbf6d28c53819c6f6f4d776131f7950dc))
* **verify:** final frame 帧数 clamp 到实际视频帧数 ([4d6ebd4](https://github.com/0xPabloLI/inside-china-ai/commit/4d6ebd4aebbbcba2681074ba14674199f442d70c))
* **video:** hand yt-dlp the system proxy so --download-sections survives a proxied CDN ([#324](https://github.com/0xPabloLI/inside-china-ai/issues/324)) ([a94f1f3](https://github.com/0xPabloLI/inside-china-ai/commit/a94f1f3858ca1a343376d662276104fdd799ff76))
* **video:** resolve yt-dlp container-suffixed output — webm fallback no longer misreports file not found ([#323](https://github.com/0xPabloLI/inside-china-ai/issues/323)) ([753caee](https://github.com/0xPabloLI/inside-china-ai/commit/753caeef0ffe97040adeef9a2ec1f9a121d43b57))
* **video:** stop caching a failed system-proxy read, escape the --proxy value ([#324](https://github.com/0xPabloLI/inside-china-ai/issues/324)) ([3321cb2](https://github.com/0xPabloLI/inside-china-ai/commit/3321cb2d4df0a3e964606035077e616cc7fda9cf))


### Reverts

* restore tiktok-csi.mjs - deletion swept into c862428 by index pollution ([a490b64](https://github.com/0xPabloLI/inside-china-ai/commit/a490b64f326b34b34cb88167ac4d061ed1720f00))
