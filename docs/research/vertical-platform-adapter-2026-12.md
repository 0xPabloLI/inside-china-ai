# 竖屏平台适配：B 站 / 抖音 / TikTok / 小红书（2C-6）

> **下游票**：#1711（2C-6 平台适配），消费方 #1696（Phase 2C 竖屏供给层）与 Stage 0 `vertical-harvest`
> **状态**：代码层已交付（2026-12-04）；PR 号见 #1711 交付评论与 `docs/issue-roadmap.md`
> **范围**：`scripts/short-video/lib/vertical-platforms.mjs`、`vertical-bilibili.mjs`、`vertical-sources.mjs`、`vertical-harvest.mjs`、`scripts/short-video/config/vertical-platforms.json`

## 结论

1. **四个平台已进入 registry 的校验与规范化层**：B 站、抖音、TikTok、小红书都有 `platform` 适配器描述、URL/handle 规范化、平台元数据解析、平台限制和 access 状态。未知平台不再能静默写入 `vertical-sources.json`。
2. **B 站是唯一端到端可采集的新平台**：flat space listing（yt-dlp）→ 公开 `view` 元数据 → 竖屏预筛 → 4–12s 片段下载 → ffprobe → 2C-2 原生竖屏检测 → 2C-5 文本审计 → pool/catalog。SenseTime dry-run 在 2026-12-04 实测 `12 fetched / 0 failed`，拿到 1080×1920 / 31s 的竖屏候选。
3. **TikTok / 抖音 / 小红书停在 adapter + metadata parser + 单测**：2B 的登录墙、JS challenge 与 20/h 频控没有被绕过；平台状态分别记为 `blocked` / `blocked` / `rate_limited`，harvester 遇到这类源直接返回 `platform_blocked`，不发起下载、不伪造结果。
4. **不新接第三方 API**：B 站复用 2B 已用的 `x/web-interface/view`；列表复用 yt-dlp 的 Bilibili extractor；抖音/小红书的 adapter 字段对应当前仓库已有的 CDP / XHS-Downloader 能力，不新增服务。
5. **权益与 credit 跟平台绑定**：新条目写入 `platform`、`source_id`（`bilibili:<mid>`）、`author`、`platform_metadata`、`source_language`、`credit`（`<Entity> official Bilibili`）和 `rights`（默认 `editorial_credit`）。仍只采官方账号，不采第三方/UGC。

## 平台矩阵

| 平台 | adapter | harvest | 登录态 | access（2026-12-04） | 本轮证据 |
|---|---|---|---|---|---|
| YouTube | `ytdlp` | `end_to_end` | cookies 可选 | `ok` | 2C-3/2C-5 已产 42 条竖屏片段；本票回归不改变 2A 选择规则 |
| Bilibili | `ytdlp` | `end_to_end` | cookies 可选（无 buvid3 时列表 412） | `ok` | dry-run 实抓 12 条元数据；fixture 全链路写入 pool/catalog |
| TikTok | `ytdlp` | `adapter_only` | none | `blocked` | 2B 自动化 profile 卡在 “Please wait...” bot challenge；本票只做 URL/元数据单测 |
| Douyin | `douyin_cdp` | `adapter_only` | cdp_profile | `blocked` | 2B 代理 502 / 直连 JS challenge；本票只做 aweme 元数据单测 |
| Xiaohongshu | `xhs_downloader` | `adapter_only` | cookie | `rate_limited` | 2B 本地 CDP 20/h 上限后触发安全验证；本票只做 note 元数据单测 |

`access` 是“最后一次观察到的可达性”，不是永久结论；重新开放时只改 `config/vertical-platforms.json` 的 `access` 与 `checked_at`，代码不需要改。

## 平台限制（本项目采集包络，不是平台上传上限）

| 平台 | source 最长 | clip 窗口 | 短边 | 长边 | 码率上限 | 限速 |
|---|---:|---:|---:|---:|---:|---:|
| YouTube | 180s | 4–12s | 720 | 1920 | 12 Mbps | 60/h, 1s |
| Bilibili | 300s | 4–12s | 720 | 1920 | 12 Mbps | 30/h, 2s |
| TikTok | 600s | 4–12s | 720 | 1920 | 8 Mbps | 20/h, 5s |
| Douyin | 600s | 4–12s | 720 | 1920 | 8 Mbps | 20/h, 5s |
| Xiaohongshu | 600s | 4–12s | 720 | 1920 | 8 Mbps | 20/h, 30s |

约束检查返回逐条 violation（时长/短边/长边/码率），拒绝记录带 `limits`，便于回看为什么某条候选没进池。

## B 站端到端

### 列表

- 入口：`https://space.bilibili.com/<mid>/video`，由 yt-dlp 的 Bilibili extractor 以 `--flat-playlist --playlist-end <N>` 读取；只取最近 N 条，不遍历归档。
- 未登录时 `x/space/arc/search` 返回 412 shell，space HTML 是 JS 渲染；2B 的结论仍然成立，因此走 2B 已用的 flat listing + cookie 方案。
- 元数据：`https://api.bilibili.com/x/web-interface/view?bvid=<BV>`，只 enrich 前 `min(maxCandidates, 12)` 条；每条间隔 2s。`dimension.rotate` 为 90/270 时交换宽高。
- 2026-12-04 实测（SenseTime，公开页，仅元数据、不下载素材）：

```text
$ node scripts/short-video/vertical-harvest.mjs --entity "SenseTime" --platform bilibili --dry-run
SenseTime (sensetime) — dry_run
source: bilibili:商汤科技SenseTime (300s / 720p short side)
platform metadata: 12 fetched, 0 failed
candidates 18
```

- 同一批公开元数据里，`BV1sJxx61EbC` 为 1080×1920 / 31s（竖屏），`BV1ny1jzjEQT` 为 2560×1440 / 151s（横屏）。后者在下载前由 metadata 预筛拒绝，不消耗带宽。

### 下载与入池

- 下载仍走 yt-dlp：`bestvideo[height<=1920][ext=mp4]+bestaudio[ext=m4a]`，`--download-sections *0-<end>`，`--force-keyframes-at-cuts`，合并 mp4；B 站请求带 cookie、UA 和现有 pacing。
- 入池前依次复用：ffprobe（含旋转）→ 2C-2 `decideNativeVertical`（三帧/中位数/mixed 守卫不变）→ 2C-5 `auditTextFrames`（policy 规则不变，只消费 `on_screen_language` / `text_risk` / action）。
- 入池字段新增：`author`、`source_language`、`platform_metadata`（平台、作者、标题、发布时间、时长、宽高、来源、extractor）。`source_id` 用 profile id（B 站 mid），不用显示名，改名不影响引用。
- 2C-5 的规则文件 `vertical-text-policy.json` 未被修改；本票只调用其 API。

### Registry 资格

`vertical-sources.json` 现有 29 条 B 站源：P1 4 条、P2 12 条、P3 13 条。P0–P2 且 `verified`/`verified_channel` 的 16 条可由 harvester 使用；P3 13 条（含 2 条 candidate）不进入竖屏采集，仍走 horizontal-inset。逐条见 `vertical-bilibili-source-eligibility-2026-12.csv`。

## TikTok / 抖音 / 小红书（adapter-only）

| 平台 | 已实现 | 单测证据 | 未做 |
|---|---|---|---|
| TikTok | `tiktok.com/@handle`、`/@handle/video/<id>`、`vm.tiktok.com` 规范化；yt-dlp JSON 元数据解析 | `vertical-platforms.test.mjs` + `tiktok-ytdlp.json` | 不发起 TikTok 列表/下载；`access=blocked` |
| Douyin | `douyin.com/user/<sec_uid>`、`/video/<id>`、`v.douyin.com` 规范化；`aweme_detail` 解析（duration 毫秒） | `douyin-aweme.json` | 不启动 CDP、不请求页面；`access=blocked` |
| Xiaohongshu | `user/profile/<id>`、`explore/<note_id>`（保留 `xsec_token`）规范化；note/stream 元数据解析 | `xiaohongshu-note.json` | 不调用 XHS-Downloader、不重试验证码；`access=rate_limited` |

三者的 `harvest` 均为 `adapter_only`。即便 registry 里未来出现对应平台的源，`harvestEntity` 也会返回 `platform_blocked` / `platform_adapter_only`，不会把 adapter 误当成采集通道。

## 权益、credit 与内容边界

- 只接受官方账号；`rights` 默认 `editorial_credit`，沿用 2B 的 `editorial_credit` / `official_only` 标记。
- credit 模板：`<Entity> official <Platform>`；catalog 的 `source` 字段带 URL。
- `source_language`：B 站/抖音/小红书 `zh`，YouTube/TikTok `en`；`on_screen_language` 仍由 2C-5 实测，不按平台猜。
- 不下载第三方/UGC；不重抓整频道；不批量抓取；不绕 captcha；不发布、不分发。

## 复现与测试

```text
npx vitest run scripts/short-video/__tests__/vertical-platforms.test.mjs \
  scripts/short-video/__tests__/vertical-bilibili.test.mjs \
  scripts/short-video/__tests__/vertical-sources.test.mjs \
  scripts/short-video/__tests__/vertical-harvest.test.mjs \
  scripts/short-video/__tests__/vertical-pool.test.mjs \
  scripts/short-video/__tests__/vertical-native.test.mjs \
  scripts/short-video/__tests__/vertical-text-audit.test.mjs
npm run lint:mjs
npm run lint:catalog
npm run lint:docs
```

2026-12-04 本地结果：7 个 vertical 测试文件 123 条全部通过；`lint:mjs` 1037 个文件 clean；`lint:catalog` 0 error（worktree 缺媒体文件为既有 warning）。

## 风险与下一步

- **B 站 412**：无 cookie 时 space 列表会 412；当前默认从 Firefox profile 读 cookie，缺失时报告 `platform_blocked` 而不是硬重试。
- **元数据上限**：只 enrich 前 12 条；超出部分仍可被下载，但排序没有标题/时长，命中率会下降。若后续需要更深列表，先扩 `BILIBILI_METADATA_LIMIT` 并同步限速。
- **B 站短边**：`view` 的 `dimension` 可能为 0（老视频），此时不做预筛，交给 ffprobe。
- **TikTok/抖音/小红书**：登录态与频控未解，保持 adapter-only；恢复时先做单账号、低频、人工在场的最小验证。
- **2C-5 中文文本**：B 站片段进入 pool 后，中文 OCR / 字幕风险会比英文 Shorts 高；enforce 前先看 `vertical-text-audit` 的 mixed/zh 分布，不提前改规则。
