# 2C 竖屏 pool 文本审计：OCR / on_screen_language / text_risk（#1711 2C-5，2026-12-04）

> **下游票**：#1711（2C-4 Stage 0 文本过滤 / 2C-6 平台适配消费 `on_screen_language` / `text_risk`）

> **性质**：42 条既有 pool 的离线文本审计 + harvest 写池前的在线抽检。只读本地已下载的 42 条 clip 与 3 帧，不下载第三方素材、不重抓整频道。
> **样本**：`scripts/short-video/assets/vertical/pool.json` 42 条 active（7 家 × 6 条）
> **明细**：[`vertical-pool-text-audit-2026-12.csv`](vertical-pool-text-audit-2026-12.csv)（42 行逐条：语言、风险、动作、caption/chinese/promo 分项、面积、汉字数、VLM 语言、原因）
> **工具**：macOS Vision OCR（本机原生，`lib/ocr/vision-ocr.swift`）+ 现有 Qwen3-VL（`vlm-model.json` 的 `qwen3-vl-moe`）。**未接第三方 API**；OpenVisionAPI 仍只在 tools-catalog 里按需备选，本轮未用。
> **探测日期**：2026-12-04

## 0. 结论先行

1. **42/42 跑通，0 缺失**：126/126 帧 OCR 成功，42 条 VLM 中帧抽检里 40 条产生有效文本证据（2 条只回 `...`，按“无字”处理）。
2. **语言分布：`en` 36（85.7%）、`mixed` 5（11.9%）、`none` 1（2.4%）、`zh` 0**。没有一条是纯中文；中文只以“英文画面 + 中文残留”的 mixed 形态出现，共 4 条（9.5%），汉字数 13–110。
3. **风险分布：`high` 8（19.0%）、`medium` 30（71.4%）、`low` 2（4.8%）、`none` 2（4.8%）**。medium 里 26 条是纯烧字，4 条是烧字 + VLM 广告标记；30 条全部落在“3 帧里 2–3 帧有字”的常态烧字，官方短视频的默认态不是干净画面。
4. **8 条 high 里 6 条由文字面积驱动（≥12%），4 条含中文残留，1 条含词面 CTA（`下单`）**。最重的是 AgiBot `7dap6wuqmVg` 的展会卡（文字面积 35.0%）；中文最重的是 AgiBot `VcknGrmxR-s` 与 Alibaba `MkS6QuYHZdA`（各 100/110 个汉字）。
5. **VLM 不是装饰**：6 条判定被 VLM 改写（3 条语言、5 条风险），其中 3 条 OCR 完全无字的片子被 VLM 读出英文；另有 1 条 `li-auto/D72yW1vvFo8` 仍是 `none`，因为 VLM 只回了 `...`，按规则不采信。
6. **默认只标记不阻断**：42 条里 `review` 8、`allow` 34，没有一条被拒绝；strict 模式才会把 high 判 reject、medium 判 review。

## 1. 方法与口径

- **抽帧**：沿用 native detector 已抽的 10% / 50% / 90% 三帧（每条 3 帧，共 126 帧）；不再额外解码整片，避免重抓与额外下载。
- **OCR**：`lib/vertical-ocr.mjs` 调本机 macOS Vision（`VNRecognizeTextRequest`，`en-US` + `zh-Hans`，`automaticallyDetectsLanguage`，`.accurate`）。126 帧全成功；`areaShare` 由 Vision 的归一化文字框面积求和后截断到 1。
- **VLM 抽检**：每条只取中间帧（frame-02，共 42 帧），用仓库现有 `vlm_analyzer.load_model/generate_response` 一次加载、批量跑；prompt 要求输出 `transcription / language / burned_in_captions / ad_copy` 四字段。结果按图片路径 + mtime + size 缓存在 `output/ocr/vlm-text-cache.json`，重跑不重复付模型时间。
- **语言判定**：OCR 文本 + VLM 转录合并后数 Latin / Han / 其他字母；纯 Latin=`en`，纯 Han=`zh`，Han+Latin 或 Latin+其他=`mixed`，纯其他=`other`，无字=`none`。VLM 语言只在它真的产出转录文本时才参与合并。
- **风险判定**：三个分项取最大值——`burned_in_captions`（三帧文字覆盖 + 文字面积）、`chinese_residue`（汉字数量/占比）、`promo_copy`（CTA/促销词 + VLM 广告标记）。分项等级写进 `text_audit.signals`，`text_risk_reasons` 只保留驱动最终等级的那几项。
- **默认策略**：`config/vertical-text-policy.json`，`mode: "flag"`，`high → review`、`medium/low/none → allow`。`text_policy_action` 落 pool；`needs_review` 在 review 时置 true。harvest 写池前调用同一套 `auditTextFrames`；只有 `mode: "enforce"` 且命中 `reject` 才会在写 pool 前删目录并记 `kind: "text_risk"`。
- **无第三方 API**：OCR 是本机 Vision 框架，VLM 是本地 MLX 模型；没有任何帧离开本机。唯一的外部依赖是 42 条 clip 本身，来自 2C-3 已有回填缓存。

## 2. 42 条分布

### 2.1 语言

| on_screen_language | 条数 | 占比 | 实体 |
|---|---:|---:|---|
| `en` | 36 | 85.7% | 七家均有 |
| `mixed` | 5 | 11.9% | AgiBot 2、Alibaba 3 |
| `none` | 1 | 2.4% | Li Auto `D72yW1vvFo8`（VLM 只回 `...`） |
| `zh` | 0 | 0% | — |

`mixed` 的 5 条里 4 条是中文残留（AgiBot `GLGBvQFsDn0` 14 字、`VcknGrmxR-s` 100 字；Alibaba `ui3amq8mJMw` 13 字、`MkS6QuYHZdA` 110 字），1 条是 Alibaba `3tiBoabNldM` 的其他文字（76 个非中英字母）+ 英文，按 mixed 记，不是中文。

### 2.2 风险

| text_risk | 条数 | 占比 | 含义 |
|---|---:|---:|---|
| `high` | 8 | 19.0% | 烧字面积 ≥12%、中文 ≥4 字、或词面 CTA；进 review |
| `medium` | 30 | 71.4% | 2–3 帧持续有字 / 单促销词 / VLM 广告标记；只标记 |
| `low` | 2 | 4.8% | 偶发小字（logo/水印），无三类信号 |
| `none` | 2 | 4.8% | 三帧无字或 VLM 无有效转录 |

`medium` 的 30 条构成为 26 条纯 `burned_in_captions` + 4 条 `burned_in_captions,promo_copy`；`promo` 均为 medium，没有单独把任何一条推到 high。

### 2.3 按实体

| 实体 | 条数 | en | mixed | zh | none | high | medium | low | none | review |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| AgiBot | 6 | 4 | 2 | 0 | 0 | 5 | 1 | 0 | 0 | 5 |
| Alibaba | 6 | 3 | 3 | 0 | 0 | 3 | 3 | 0 | 0 | 3 |
| BYD | 6 | 6 | 0 | 0 | 0 | 0 | 5 | 1 | 0 | 0 |
| DJI | 6 | 6 | 0 | 0 | 0 | 0 | 5 | 0 | 1 | 0 |
| Huawei | 6 | 6 | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 |
| Li Auto | 6 | 5 | 0 | 0 | 1 | 0 | 4 | 1 | 1 | 0 |
| Xiaomi | 6 | 6 | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 |

读法：AgiBot 与 Alibaba 是仅有的 high 来源；Huawei 与 Xiaomi 6/6 全是“持续烧字但无中文/无促销”的 medium。BYD、DJI、Li Auto 的官方片以产品特写 + 免责声明为主，风险低。

## 3. 8 条 high 明细

| # | 条目 | 语言 | 驱动 | 文字面积 | 汉字 | 促销 | 动作 |
|---:|---|---|---|---:|---:|---|---|
| 1 | `agibot/GLGBvQFsDn0` | mixed | 中文残留 | 10.6% | 14 | — | review |
| 2 | `agibot/VcknGrmxR-s` | mixed | 中文 + 烧字 | 13.0% | 100 | — | review |
| 3 | `agibot/n44T8P8M0uk` | en | 烧字（会议视觉指南） | 22.8% | 0 | VLM ad(medium) | review |
| 4 | `agibot/7dap6wuqmVg` | en | 烧字（GITEX 展会卡） | 35.0% | 0 | VLM ad(medium) | review |
| 5 | `agibot/IyQNQfipgsE` | en | 烧字（产线里程碑卡） | 20.8% | 0 | VLM ad(medium) | review |
| 6 | `alibaba/ui3amq8mJMw` | mixed | 中文残留 | 8.9% | 13 | — | review |
| 7 | `alibaba/MkS6QuYHZdA` | mixed | 中文 + 烧字 + CTA | 16.2% | 110 | `下单` | review |
| 8 | `alibaba/BLHYPE3cMLU` | en | 烧字（Dakar 活动卡） | 20.8% | 0 | VLM ad(medium) | review |

`agibot/GLGBvQFsDn0` 的 OCR 只抓到「器人打工不」这类残缺字形（重体中文被裁边），VLM 中帧转录补齐为「机器人打工不」；这正是 OCR + VLM 双通道的理由。`alibaba/ui3amq8mJMw` 的 13 个汉字来自 OCR，不是 VLM 猜的。

## 4. 规则：语言、风险、动作

### 4.1 语言

| 取值 | 规则 |
|---|---|
| `en` | 合并文本只有 Latin 字母（含数字/符号） |
| `zh` | 合并文本只有 Han 字母 |
| `mixed` | Han + Latin，或 Latin + 其他文字（阿拉伯/西里尔等） |
| `other` | 只有非 Latin、非 Han 的字母 |
| `none` | 三帧 OCR 无字且 VLM 无有效转录 |
| `unknown` | OCR 后端不可用；不猜 |

### 4.2 风险

| 分项 | `medium` | `high` |
|---|---|---|
| `burned_in_captions` | 三帧中 ≥2 帧每帧 ≥12 字；或最大文字面积 ≥4% | 最大文字面积 ≥12%；或三帧全有字且平均 ≥150 字/帧 |
| `chinese_residue` | 出现任意汉字 | 汉字 ≥4；或汉字 ≥2 且占 Han+Latin ≥50% |
| `promo_copy` | 命中 1 个促销词；或 VLM `ad_copy=yes` 但无词面证据 | 命中 CTA 词（`link in bio` / `shop now` / `下单` / `购买` / `限时` 等）；或 ≥2 个促销词；或 VLM 广告标记 + 1 个促销词 |

最终 `text_risk = max(三项)`；`text_risk_reasons` 只列与最终等级相同的分项，其余分项留在 `text_audit.signals`。

### 4.3 动作

| 模式 | `none` / `low` | `medium` | `high` |
|---|---|---|---|
| `flag`（默认） | `allow` | `allow`（只标记） | `review`（降级到人工，不阻断） |
| `enforce`（严格） | `allow` | `review` | `reject`（写 pool 前拒绝） |

strict 配置只需在 `config/vertical-text-policy.json` 覆盖两行：

```json
{
  "mode": "enforce",
  "actions": { "none": "allow", "low": "allow", "medium": "review", "high": "reject" }
}
```

42 条本轮全部用默认 `flag`，所以 `text_policy_action` 只有 `allow` 34 / `review` 8，没有 `reject`。

## 5. 烧字、中文残留、广告口播的降级/拒绝规则

### 5.1 烧字严重

- **降级（默认）**：`caption_area_share ≥ 12%` 或三帧全有字且平均 ≥150 字/帧 → `high`，`text_policy_action: review`，`needs_review: true`；片段仍留在 pool，Stage 0 可人工决定是否使用。
- **拒绝（strict）**：`caption_area_share ≥ 25%`（整屏字卡/PPT 式画面）→ `reject`；写 pool 前删除目录，报告记 `kind: "text_risk"`。
- 本轮命中：7 条面积 ≥12%（6 条 high，`alibaba/TyOGqybYTQ8` 12.0% 四舍五入后落在 medium）；最重的 `7dap6wuqmVg` 35.0% 在 strict 下会被拒。

### 5.2 中文残留

- **降级（默认）**：出现任意汉字 → `medium`（只标记，不阻断）；汉字 ≥4 或占比 ≥50%（且 ≥2 字）→ `high` → `review`。
- **拒绝（strict）**：汉字 ≥10 且文字面积 ≥8%（成句中文烧字）→ `reject`；单字 logo 不拒，避免把「器」「智」这类品牌字误杀。
- 本轮命中 4 条：`GLGBvQFsDn0`（14 字，medium caption + high chinese）、`VcknGrmxR-s`（100 字）、`ui3amq8mJMw`（13 字）、`MkS6QuYHZdA`（110 字）。strict 下后三条会被拒，`GLGB` 14 字且面积 10.6% 也会被拒。

### 5.3 广告口播

- **画面广告（已覆盖）**：词面 CTA → `high` → `review`；≥2 个促销词 → `high`；单促销词或仅 VLM `ad_copy=yes` → `medium`（只标记，不进 review）。本轮 9 条 promo 非 none：1 条 high（`MkS6QuYHZdA` 的 `下单`）、8 条 medium（全部只有 VLM ad 标记，没有词面 CTA）。
- **口播音频（规则已定，本轮未跑）**：本票只审画面文字；口播广告留给 Stage 0 的 ASR 检查（现有 `lib/asr-analyzer.mjs`，本地 WhisperX）。判定规则：4–12s 片段转写里出现 CTA/价格/优惠词，且语音覆盖 ≥40% → `text_risk: high`、`text_policy_action: review`；纯广告读稿（品牌 + CTA + 价格/优惠，无 editorial 信息）→ strict 下 `reject`。本轮 42 条没有跑 ASR，因此这 42 条的 `promo_copy` 只代表画面文字，不代表口播。

## 6. OCR 与 VLM 的分工

| 视图 | 语言分布 | 风险分布 |
|---|---|---|
| OCR-only（3 帧） | en 33、mixed 5、none 4 | high 8、medium 25、low 5、none 4 |
| OCR + VLM（1 中帧） | en 36、mixed 5、none 1 | high 8、medium 30、low 2、none 2 |

- VLM 改写 6 条：3 条语言（把 3 条 OCR 无字片读成 `en`），5 条风险（3 条 low→medium，2 条 none→medium）。
- 2 条 VLM 只回 `...`：`li-auto/D72yW1vvFo8`（仍 none）、`huawei/I1ml3l6x6YY`（OCR 本身有英文，仍按 OCR 判）。占位转录不采信其语言/烧字标记。
- VLM 的 `ad_copy=yes` 对品牌/产品卡误报明显（9 条 promo 里 8 条只有 VLM 标记、无词面 CTA），因此规则把它压到 medium；只有和词面促销词同时出现才升 high。这是本轮最重要的校准，避免把 AgiBot 会议卡、DJI 产品卡误判成广告片。

## 7. 对 Stage 0 / 2C-6 的输入

1. **Stage 0 选片**：优先 `none`/`low`（适合叠自己的字幕/贴纸）；`medium` 可用但避免把新字幕压在原字幕上；`high` 进人工 review，不要自动用于口播镜头。
2. **2C-6 平台适配**：B 站/抖音/小红书的中文片大概率落在 `zh`/`mixed`，同一套 OCR + 规则可直接复用；平台侧不需要新 OCR API，只需要把 clip 下载后跑同一 `auditTextFrames`。
3. **严格模式**：需要“宁缺毋滥”时把 policy 切 `enforce`，high 会在写 pool 前被拒；本轮 8 条 high 中 strict 规则会拒 4 条中文片（`VcknGrmxR-s`、`MkS6QuYHZdA`、`ui3amq8mJMw`、`GLGBvQFsDn0`）和 1 条 35% 字卡（`7dap6wuqmVg`），其余 3 条 20–23% 的字卡仍留 review。
4. **Catalog**：42 条 × 4 行（1 video + 3 image）共 168 个 `on_screen_language` 已同步改写，不留 `unknown`。

## 8. 复现

```bash
# 42 条回填（读 2C-3 回填 worktree 的媒体，写本 worktree 的 pool/catalog）
node scripts/short-video/vertical-text-audit.mjs \
  --media-root ../20261204-vertical-backfill-a60787/scripts/short-video \
  --vlm --catalog scripts/short-video/assets/catalog.yml \
  --output-dir scripts/short-video/output/vertical-text-audit

# 测试
npx vitest run scripts/short-video/__tests__/vertical-text-audit.test.mjs \
  scripts/short-video/__tests__/vertical-text-audit-cli.test.mjs \
  scripts/short-video/__tests__/vertical-harvest.test.mjs
npm run lint:mjs
npm run lint:catalog
```

策略文件：`scripts/short-video/config/vertical-text-policy.json`；OCR 后端：`scripts/short-video/lib/vertical-ocr.mjs`；规则引擎：`scripts/short-video/lib/vertical-text-audit.mjs`；VLM worker：`scripts/short-video/lib/vertical-vlm-text.py`。

## 9. 局限

- **三帧盲区**：只在 10% / 50% / 90% 采样；片头/片尾一闪而过的字幕、或 1s 内切换的字卡会漏。2C-6 若要做平台级判定，可在 clip 中点加 1 帧，成本线性增加。
- **文字识别面**：Vision 的 `en-US` + `zh-Hans` 对重体中文、裁边字、艺术字会残缺（`GLGBvQFsDn0` 就是例子），靠 VLM 补；阿拉伯/西里尔等只记为 `other`，不细分语种。
- **VLM 误报**：品牌/产品卡容易被判 `ad_copy=yes`；本报告已用“仅 medium”压制，但它仍是弱信号，不应单独作为拒绝依据。
- **口播未测**：广告口播的音频规则写在 §5.3，但 42 条没有跑 ASR；`promo_copy` 只代表画面文字。
- **样本面**：42 条全是七家官方 YouTube Shorts，没有第三方/UGC，也没有 B 站/抖音；中文平台与第三方素材的文本风险留给 2C-6 / §9 授权政策。
