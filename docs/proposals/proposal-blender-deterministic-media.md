# Proposal: Blender 作为确定性素材源

> **状态：** Accepted（2026-12-14）— `blender` 已作为 `mediaStrategy` 取值落地，运行时为「声明式挂载」
> **来源：** 本机实测（M2 Pro / Blender 4.5.9 LTS，5.3.1 已复测）+ 仓库现有媒体链文档
> **日期：** 2026-12-13
> **前提：** 不新增 HITL，不改变既有 `mediaStrategy` 默认链的语义，不改变 Step 1.6 硬门

## 1. Background

现有媒体链的第 4 档是生成：T2I 快路（~30s/候选）与 T2V（10–20 min/条，480×832）。两者共同的问题是**不可复现**——同一 prompt 两次运行结果不同，且无法保证画面里的字是对的。

Blender 补的不是"更好的画面"，而是**确定性**：同一份场景 JSON + 同一版脚本，重渲结果逐像素一致；文字是几何，不会写错；输出带 alpha 通道。

## 2. Current State

媒体链（`docs/video-production-runbook.md` → `#355`）：

```
stock → news → library/upscale → generation(T2I 默认 / T2V) → CSS-only layout
```

`mediaStrategy` 现有六种取值：缺省或 `asset`（默认链）、`source-only`、`b-roll`、`asset-then-broll`、`ai-image`、`asset-then-ai-image`。

Step 1.6（`lib/final-media-gate.mjs`）是硬门：依赖媒体的版式没有 `scene.media` 就退出 1。Blender 若接入，产物必须落进同一套 `scene.media` 契约，不新开旁路。

## 3. Evidence（本机实测）

环境：Apple M2 Pro / 32GB / macOS 27.2.1 / Blender 4.5.9 LTS (arm64) / Cycles Metal GPU。下表数据均在 4.5.9 上取得；升级到 5.3.1 后按同参数复测，稳态持平（540×960/16spp：2.48 s vs 2.24 s/帧），无性能退化。

| 项目                         | 实测值                                                                                                                                | 与现有链路对照                                                                               |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| 产品转台 1080×1920 / 48spp   | 144 帧 23 min（≈9.6 s/帧）                                                                                                            | T2V 一条 10–20 min，480×832                                                                  |
| 静帧 1080×1920 / 64spp       | 首帧 47 s，稳态 12.4–14.2 s                                                                                                           | T2I ~30 s/候选                                                                               |
| 中文字幕条 1080×1920 / 24spp | 5.6 s/帧，48 帧 < 5 min                                                                                                               | —                                                                                            |
| 中文文字正确性               | Hiragino Sans GB.ttc 正常加载；默认 Bfont 不支持中文                                                                                  | T2I/T2V 中文几乎必错                                                                         |
| 透明通道                     | PNG RGBA 正常                                                                                                                         | 无对应能力                                                                                   |
| 透明 WebM                    | **通过（2026-12-18 复测）**：RGBA PNG 序列 + `libvpx-vp9 -pix_fmt yuva420p -auto-alt-ref 0` 产出带 `alpha_mode=1`、alphaextract 0–255 | 透明动画的另一条路（Remotion 原生可解）                                                      |
| 透明 ProRes 4444             | **通过**：`prores_ks -profile:v 4444 -pix_fmt yuva444p10le` 产出 `yuva444p12le`，逐像素 alpha 0–255                                   | 给剪辑的可靠中间格式；给 Remotion 需 `@mediabunny/prores`（已注册进 `Root.tsx`，§9 第 4 条） |
| Blender 5.3.1 兼容性         | 唯一破坏点：`Action.fcurves` 已移除（Slotted Actions），补 `iter_fcurves()` 后两个脚本均跑通                                          | 可回退到 4.5.9                                                                               |

对照数据来自 Intel i7-4770HQ 机器：1080p/64spp **160 s/帧**，且 EEVEE 直接崩溃（Iris Pro 不满足 4.5 的 Metal 要求）。同一份脚本换机器差 12 倍——**Blender 的可用性依赖本机 GPU，必须记录渲染机的型号**。

关键结论：**Blender 的边际成本几乎全部在场景设计，不在渲染。** 一个片型从零到可用约 1.5 小时；之后同类片子改 JSON 十分钟出片。所以它只在"同一片型会反复出现"时成立。

## 4. Proposed

新增一种 `mediaStrategy` 取值 `"blender"`，指向 `templates/<type>.json`，产物同样落进 `scene.media`。

覆盖范围限定为三类现有链路做不了的：

1. **中文文字 / 榜单 / 数字**——文字是几何，永远正确；
2. **产品与硬件转台**——T2V 会变形，3D 不会；
3. **带 alpha 的品牌动效**——叠进 Remotion，不参与版式裁切。

不覆盖人物、情绪、真实街景，这些仍走 stock 与 T2V。

~~排序建议：Blender 介于 `library` 与 `generation` 之间——它是确定性的，所以等价于"自制素材库"，但成本高于 stock。默认链不主动选它，只在场景显式声明或片型匹配时命中。~~

> **已作废（2026-12-14 用户裁决，见 §4.1 末条）**：上面这句把 Blender 摆在 `library` 与 `generation` 之间，还允许「片型匹配」自动命中——两者都不是现行行为。`resolveMediaPlan` 只对显式 `mediaStrategy: "blender"` 返回该档（`auto: false`），没有任何片型会自动选中它。现行定位：与生成型同级、不高于 `sourcing`、逐场景显式声明。

### 4.1 已落地形态（2026-12-14）

采用**声明式挂载**而非管线内渲染，理由见下：

```js
{ id: 7, mediaStrategy: "blender",
  blender: { asset: "assets/blender/turntable-1080p.mp4", template: "product_turntable" } }
```

- 词表：`lib/media-strategies.mjs` 的 `MEDIA_STRATEGIES` + `DETERMINISTIC_STRATEGIES`；`resolveMediaPlan` 返回 `kind: "blender"`、`sourceStock: false`、`generate: "never"`。
- 挂载：`lib/blender/attach.mjs`，由媒体轨道 **Stage 1.5e** 在 B-roll 之后执行；产物按 b-roll 同构的 `scene.media` 形状写入（`source: "blender:<template>"`），`media: null` 豁免不被覆盖，已有主素材时降级为 `backdrop`。
- 契约：preflight 的 `B-roll strategy contract` 对缺 `blender.asset` 直接 FAIL；文件不存在由 1.5e 报出并在 Step 1.6 媒体门失败，**不回落链路**。
- 探测：`scripts/short-video/probe-blender.mjs [--gpu] [--json]`，输出二进制、版本与 Blender 实际枚举到的设备。
- 出片（2026-12-15）：`scripts/short-video/render-blender.mjs --content <pack> [--scene] [--force] [--dry-run]`，按 `blender` 块规划并调用 skill 的 `build_text_scene.py`（`text_sting` 单帧 PNG）或 `build_scene.py` + ffmpeg（其余模板出 mp4）；计划逻辑在 `lib/blender/render.mjs`，纯函数，`--dry-run` 与测试都不需要装 Blender。已存在的 `blender.asset` 不加 `--force` 不动，手工调过的镜头不会被覆盖。
- **优先级（2026-12-14 用户裁决）**：`blender` 与生成型取值同级，**不高于素材 `sourcing`**。它是逐场景显式声明（`auto: false`，永不作链路兜底），不是一条可以自动走到的“预渲染档”；`skipsMediaSourcing` 的排除来自“作者声明 stock 载不动这张图”，不是“自制文件优于素材”。同一场景在 `blender` 与 `b-roll` / `ai-image` 之间怎么选是**适配问题**：要精确与可复现（清晰文字、真实机型角度、每次渲染同一帧）选 Blender，要多样性、实拍运动感、且不需要精确时选生成。

为什么不把渲染放进管线：渲染依赖特定机器（GPU / Blender 版本 / 字体）。放进管线会让 CI 与任何没有 Blender 的机器都跑不动。声明式把渲染留在 skill 侧，仓库只消费产物——CI 仍可全绿，产物可入库、可 review、可复现字节。

## 5. What We Explicitly Do NOT Adopt

- **`blender-mcp`（现名 `ahujasid/mcp-for-blender`）进产线。** 它的价值是交互式改场景，产线要的是无人值守 `blender -b -P`。让 LLM 直接猜 bpy API 会幻觉参数、改坏文件，且结果不可复现，违反 `proposal-review.md` §1。
- **Hunyuan3D-2 / 2.1。** 仓库最后 push 2025-10-17/28，超 6 个月，按 `proposal-review.md` §4 排除。
- **用 Blender 替代 T2I 静帧。** T2I 30 s 出一个候选、零设计成本；Blender 快 2–3 倍但要先写场景，净亏。
- **用 Blender 替代 T2V 做人物/B-roll。** 人物是最弱环节。

## 6. Modified Files Impact

| 文件                                                | 改动                                         | 现有行为 / 下游                                  |
| --------------------------------------------------- | -------------------------------------------- | ------------------------------------------------ |
| `scripts/short-video/lib/b-roll/runner.mjs`         | `MODEL_TIERS` 增加 blender 档或并列来源      | 影响 `generate-broll.mjs` 的 plan 与批次失败语义 |
| `scripts/short-video/lib/scene-rules.mjs`           | `B-roll strategy contract` 接受 `"blender"`  | `verify-video.mjs --pre` 的 FAIL 判据            |
| `scripts/short-video/lib/final-media-gate.mjs`      | 不新增旁路；Blender 产物须写入 `scene.media` | Step 1.6 硬门                                    |
| `scripts/short-video/content/<slug>/scene-data.mjs` | 新字段指向模板 id                            | 不得改写既有场景                                 |
| `docs/video-production-runbook.md`                  | 新增一节 + `mediaStrategy` 取值表            | 文档为消费者                                     |
| `docs/DOCS-INDEX.md`                                | 登记本篇                                     | —                                                |

最坏后果：若把 Blender 当成"总是可用"的档位，在无 GPU 或未装 Blender 的机器上，Step 1.5d 会失败并让整批 `failAll`（与 T2V 超时同构）。因此命中前必须先探测可执行性。

## 7. Risks

- **渲染机不可知**：同一脚本在 M2 Pro 与 Intel i7 上差 12 倍，后者还要 16 小时。必须在 plan 里记录渲染机型号与预估耗时。
- **GPU 争用**：1080p 渲染占满统一内存，与 T2V、TTS 不能并行。用户已确认可串行排队。
- **许可**：`mcp-for-blender` 是 GPL-3.0，不 vendor 进仓库；通过命令行调用 Blender 不构成衍生作品（见下节）。
- **片型腐化**：模板是代码，产品换代/构图改了没人更新就会过期。每个模板需要 owner 与最后验证日期；外观漂移自 2026-12-18 起由 `scripts/short-video/__tests__/blender-golden.test.mjs` 的 golden 帧对比守住。
- **未验证**：TRELLIS（MIT，活跃）在 32GB M2 Pro 上的速度与质量未测。（Remotion 侧 alpha 已于 2026-12-18 smoke，结论见 §9 第 4 条。）

## 8. GPL-3.0 边界（回答"有什么不能用"）

- **调用 Blender 命令行渲染 → 输出物版权归你**，Blender 的 GPL 不传染照片/视频。
- **自己写的 bpy 脚本**是独立作品；只要不 import 并再分发 GPL 代码，就不受传染。
- **GPL 传染的触发点是"分发衍生作品"**：把 `mcp-for-blender` 的源码拷进本仓、修改后对外发布，整个衍生作品要 GPL。独立进程 + socket/CLI 调用属于 normal use，不是衍生。
- **内部使用不分发**时，GPLv3 不要求公开源码；一旦对外分发二进制包并捆绑 Blender.app，需要随附 Blender 源码或书面 offer。
- 结论：**CLI 调用可以用，源码不要 vendor**。

## 9. Next Steps

1. ~~triage 本篇，确认是否接受 `"blender"` 作为 `mediaStrategy` 的一个取值~~ — **已接受（2026-12-14）**；
2. ~~落两个模板：`text_sting`（中文文字 + alpha）、`product_turntable`（模板已存在，需固定分辨率/时长契约）~~ — **已落（2026-12-18）**：`text_sting` 的默认值收进 skill 的 `templates/text_sting.json`（1080×1920 / 32 spp / alpha / gold / Hiragino Sans GB），`scripts/short-video/lib/blender/render.mjs` 的 still 分支读它当默认、`blender` 块仍可逐项覆盖（skill 无该文件时回落到旧的内置默认 1080x1920 / 32 / 无字体）；`product_turntable.json` 自带 1080×1920 / 24 fps / 6 s / 64 spp，`blender.fps` 与模板不符直接拒绝。**渲染期自检**：`scripts/short-video/__tests__/blender-golden.test.mjs` 用真 Blender 各渲一帧（text_sting 540×960 / 16 spp；product_turntable 走模板的 `--mode preview` 540×960 / 32 spp），与 `scripts/short-video/__tests__/fixtures/blender-golden/` 下两张 golden 帧逐通道比对（同机重复渲染最大差 1/255；阈值 mean |Δ| < 0.25、max ≤ 8；负对照把模板 `lens` 85→86 → mean 1.935 转红），无 Blender / skill 的机器（含 CI）自动 skip，`BLENDER_GOLDEN_UPDATE=1` 刷新 golden；
3. ~~自动渲染档：`blender.template` → 探测后调用 skill 渲染并落盘 `blender.asset`~~ — **CLI 已落（2026-12-15）**：`scripts/short-video/render-blender.mjs` 按 `blender` 块生成命令并执行（`text_sting` → 单帧 PNG，其余模板 → 帧序列 + ffmpeg 编码），`--dry-run` 只打印命令，已存在的文件不加 `--force` 不动。**仍未接入媒体轨**：渲染需要 Metal/GPU、Blender ≥ 4.2 与中文字体，CI 都没有，所以它是一条人工档，1.5e 依旧只负责挂已存在的文件；
4. ~~透明 WebM 另行排查，暂以 PNG 序列交付；Remotion 侧 alpha 的 smoke test 仍未做。~~ — **三条透明通道全部验过（2026-12-18，M2 Pro，Remotion / `@remotion/media` 4.0.547 实测、4.0.549 复跑一致；生产入口 `scripts/short-video/remotion/src/Root.tsx` 走 `ShortVideo` composition 的单场景 `mode: "fullscreen"`）**：透明 PNG（540×960 RGBA）走 `<Img>` 透出底层（探针：角点 = 底色，不透明处与原图像素一致 ±2；零依赖）；ProRes 4444 `.mov`（`prores_ks -profile:v 4444 -pix_fmt yuva444p10le` → `yuva444p12le`，alphaextract 0–255）走 `<Video>` 默认报错 `Cannot decode …: it is encoded with Apple ProRes, which WebCodecs does not support natively … registerProresDecoder() from "@mediabunny/prores"`，现已在 `scripts/short-video/remotion/package.json` 加 `@mediabunny/prores` 1.66.8 并在 `scripts/short-video/remotion/src/Root.tsx` 的 `registerRoot()` 前调用 `registerProresDecoder()`——注册后能解且 alpha 保留（同一采样点 = 底色，不透明处 = 原图值），去掉注册即复现报错；透明 WebM（VP9）：由 RGBA PNG 序列 `ffmpeg -framerate 24 -i f_%04d.png -c:v libvpx-vp9 -pix_fmt yuva420p -auto-alt-ref 0 -b:v 0 -crf 30 out.webm` 产出（ffprobe 的 `pix_fmt` 仍显示 `yuv420p` 是容器读法，实际 `alpha_mode=1`、alphaextract 0–255），`<Video>` 原生可解、alpha 保留。**透明素材交给 Remotion**：静帧 / 文字贴片给 PNG；动画给 WebM（零依赖）或 ProRes 4444（解码器已注册）。生产入口实测（fullscreen 单场景，底色 `COLOR.canvas` `#0a0a14`）：ProRes / WebM / PNG 三种同一帧角点都是 `[10,10,20]`、不透明处 = 原图文字值（[206,193,168] / [207,193,168] / [207,193,170]）。注意：自带 `registerRoot()` 的 fixture 入口不会继承 `Root.tsx` 的注册。

5. ~~blenderwright 的 `list_assets` / `place_asset` 资产库~~ — **已实测（2026-12-18）**：本机 `list_asset_libraries` 只列出两个库——`Essentials`（Blender 自带，84 个资产全部是 `NODE_GROUP`，`asset_type:"OBJECT"` 为空）与 `User Library`（`~/Documents/Blender/Assets`，目录不存在，`list_assets` 返回空）。`place_asset` 可用（把 Essentials 的 `Array` node group append 进场景，返回 `items: {"Array": "Array"}`），但本机没有产品模型类资产库，进不了片型——产线仍以脚本化几何为准。

## 10. References

- 实测脚本与模板：`~/Doubao/skills/blender-video/`
- `docs/video-production-runbook.md` → `#355`、`## B-roll Generation`
- `docs/agents/proposal-review.md` §3 §4
- `ahujasid/mcp-for-blender`：GPL-3.0，38.7k★，push 2026-12-08（`gh repo view` 核实）
- `microsoft/TRELLIS`：MIT，14.5k★，push 2026-10-27（`gh repo view` 核实）
- `Tencent-Hunyuan/Hunyuan3D-2`：push 2025-10-28；`2.1`：push 2025-10-17（按 §4 排除）
