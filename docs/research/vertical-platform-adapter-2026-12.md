# 竖屏平台适配：B 站 / 抖音 / TikTok / 小红书（2C-6）

> **下游票**：#1711（2C-6 平台适配），消费方 #1696（Phase 2C 竖屏供给层）与 Stage 0 `vertical-harvest`
> **状态**：代码层已交付（2026-12-04）；PR #1748；PR 号与交付评论见 #1711 与 `docs/issue-roadmap.md`
> **范围**：`scripts/short-video/lib/vertical-platforms.mjs`、`vertical-bilibili.mjs`、`vertical-session.mjs`、`vertical-sources.mjs`、`vertical-harvest.mjs`、`scripts/short-video/config/vertical-platforms.json`

## 结论

1. **四个平台已进入 registry 的校验与规范化层**：B 站、抖音、TikTok、小红书都有 `platform` 适配器描述、URL/handle 规范化、平台元数据解析、平台限制和 access 状态。未知平台不再能静默写入 `vertical-sources.json`。
2. **B 站是唯一端到端可采集的新平台**：flat space listing（yt-dlp）→ 公开 `view` 元数据 → 竖屏预筛 → 4–12s 片段下载 → ffprobe → 2C-2 原生竖屏检测 → 2C-5 文本审计 → pool/catalog。SenseTime dry-run 在 2026-12-04 实测 `12 fetched / 0 failed`，拿到 1080×1920 / 31s 的竖屏候选。
3. **TikTok / 抖音 / 小红书改为 `manual_assisted`，不是无条件自动采集**：先把 2B 已用的 yt-dlp extractor、CDP 登录态和人工登录串成一条“人工接管 → 会话复用 → 有界回退”的链路。平台状态分别记为 `login_required` / `login_required` / `rate_limited`；没有人工确认会话时返回 `manual_takeover_required` 和逐步接管计划，不下载、不伪造结果。
4. **不做 captcha 自动绕过**：不接打码服务、不做指纹伪装、不重放验证码；只复用用户在自动化 Chrome profile 里手动完成的登录/挑战。页面仍不干净就停，交回人工。
5. **不新接第三方 API**：B 站复用 2B 已用的 `x/web-interface/view`；列表复用 yt-dlp 的 Bilibili / TikTok / Douyin / XiaoHongShu extractor；CDP 只读首屏 DOM，不滚动、不遍历归档；不新增服务。
6. **权益与 credit 跟平台绑定**：新条目写入 `platform`、`source_id`（`bilibili:<mid>`）、`author`、`platform_metadata`、`source_language`、`credit`（`<Entity> official Bilibili`）和 `rights`（默认 `editorial_credit`）。仍只采官方账号，不采第三方/UGC。

## 平台矩阵

| 平台 | adapter | harvest | 登录态 | access（2026-12-04） | 本轮证据 |
|---|---|---|---|---|---|
| YouTube | `ytdlp` | `end_to_end` | cookies 可选 | `ok` | 2C-3/2C-5 已产 42 条竖屏片段；本票回归不改变 2A 选择规则 |
| Bilibili | `ytdlp` | `end_to_end` | cookies 可选（无 buvid3 时列表 412） | `ok` | dry-run 实抓 12 条元数据；fixture 全链路写入 pool/catalog |
| TikTok | `ytdlp` | `manual_assisted` | `cdp_profile` / `manual` / `ytdlp_cookies` | `login_required` | 2B 自动化 profile 卡在 “Please wait...” bot challenge；人工登录后复用 profile，yt-dlp 列表失败回退首屏 CDP |
| Douyin | `ytdlp` | `manual_assisted` | `cdp_profile` / `manual` / `ytdlp_cookies` | `login_required` | 2B 代理 502 / 直连 JS challenge；人工登录后复用 profile，不自动过验证码 |
| Xiaohongshu | `ytdlp` | `manual_assisted` | `cookie` / `cdp_profile` / `manual` | `rate_limited` | 2B 本地 CDP 20/h 上限后触发安全验证；保持 30s 间隔，人工登录后低频重试 |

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

## TikTok / 抖音 / 小红书（manual-assisted）

| 平台 | 已实现 | 单测证据 | 仍需人工 |
|---|---|---|---|
| TikTok | `tiktok.com/@handle`、`/@handle/video/<id>`、`vm.tiktok.com` 规范化；yt-dlp JSON 元数据解析；CDP 首屏视频链接回退 | `vertical-platforms.test.mjs` + `vertical-session.test.mjs` + `vertical-manual-harvest.test.mjs` | 首次登录 / bot challenge；没有干净会话时返回接管计划 |
| Douyin | `douyin.com/user/<sec_uid>`、`/video/<id>`、`v.douyin.com` 规范化；`aweme_detail` 解析（duration 毫秒）；同一条 yt-dlp + CDP 链路 | `vertical-platforms.test.mjs` + `vertical-session.test.mjs` | 首次登录 / JS challenge；不自动过验证码 |
| Xiaohongshu | `user/profile/<id>`、`explore/<note_id>`（保留 `xsec_token`）规范化；note/stream 元数据解析；同一条 yt-dlp + CDP 链路 | `vertical-platforms.test.mjs` + `vertical-session.test.mjs` | 登录 cookie；20/h 频控后冷却，不重试验证码 |

三者的 `harvest` 均为 `manual_assisted`。`harvestEntity` 只有在 `--manual-ready` 且 CDP 页面 gate 干净时才进入列表；否则返回 `manual_takeover_required`，不会把 adapter 误当成无人值守采集通道。

### 人工接管会话

1. 先看接管计划（不需要实体已注册）：

```text
node scripts/short-video/vertical-harvest.mjs --session-plan --platform tiktok
```

输出会给出：自动化 Chrome profile（默认 `~/chrome-tiktok-profile`，CDP 端口 `9229`）、目标 URL、cookie 解析结果、逐步操作和带 `--manual-ready` 的 resume command。

2. 人工在自动化 profile 里打开目标平台，完成登录或页面挑战。项目不提供验证码识别、代打、指纹伪装或重放；挑战过不去就停在这里。

3. 确认页面干净后，带 `--manual-ready` 重跑：

```text
node scripts/short-video/vertical-harvest.mjs --entity "Unitree" --platform tiktok --manual-ready
```

运行顺序：`probeSession` 用 CDP 检查 `captcha` / `need_login` / anti-bot → 干净才继续 → yt-dlp 带同一会话 cookie 拉列表 → 列表被 challenge 时回退首屏 DOM 的 `a[href]` → 仍失败则返回接管计划。任何一步都不滚动列表、不遍历归档、不批量抓取。

Cookie 优先级：`session.cookie_file`（Netscape 文件，避免 Keychain 弹窗）→ `YTDLP_<PLATFORM>_COOKIE_SOURCE` 环境变量 → `session.cookie_source`（如 `chrome:~/chrome-tiktok-profile`）。B 站继续使用 2B 的 `YTDLP_COOKIE_SOURCE` / Firefox profile 路径，不在这条 session 链路里改。

2026-12-04 实测：在当前 CDP profile 上跑 `probeSession("tiktok")` 返回 `unavailable`，最终 URL 是 `chrome-error://chromewebdata/`（`www.tiktok.com unexpectedly closed the connection`）。这是网络出口/连接问题，不是登录态或验证码结论；`probeSession` 现在会把 Chrome 错误页判为不可用，不再把错误页的空字段当成 clean。

### 平台元数据与文本审计

- 列表阶段只读平台给出的标题、作者、时长、发布时间；单条元数据由 `buildYtdlpMetadataArgs` + `parseYtdlpVideoMetadata` 补全，最多补前 6 条，失败写在候选行的 `metadata_error`，不中断整批。
- CDP 首屏只能拿到 URL 和锚文本，`metadata_source=cdp_dom`；随后仍尝试 yt-dlp 单条补全，补不到就保留 `null`，不猜时长/尺寸。
- 入池前继续复用 2C-2 `decideNativeVertical` 和 2C-5 `auditTextFrames`；`on_screen_language` / `text_risk` 只消费 2C-5 字段，不改其规则。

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
  scripts/short-video/__tests__/vertical-session.test.mjs \
  scripts/short-video/__tests__/vertical-manual-harvest.test.mjs \
  scripts/short-video/__tests__/vertical-pool.test.mjs \
  scripts/short-video/__tests__/vertical-native.test.mjs \
  scripts/short-video/__tests__/vertical-text-audit.test.mjs
npm run lint:mjs
npm run lint:catalog
npm run lint:docs
```

2026-12-04 本地结果：12 个 vertical 测试文件 160 条全部通过（新增 session 16 条、manual harvest 6 条）；`lint:mjs` 1041 个文件 clean；`lint:catalog` 0 error（worktree 缺媒体文件为既有 warning）。

## 风险与下一步

- **B 站 412**：无 cookie 时 space 列表会 412；当前默认从 Firefox profile 读 cookie，缺失时报告 `platform_blocked` 而不是硬重试。
- **元数据上限**：只 enrich 前 12 条；超出部分仍可被下载，但排序没有标题/时长，命中率会下降。若后续需要更深列表，先扩 `BILIBILI_METADATA_LIMIT` 并同步限速。
- **B 站短边**：`view` 的 `dimension` 可能为 0（老视频），此时不做预筛，交给 ffprobe。
- **TikTok/抖音/小红书**：登录态与频控未解，保持 `manual_assisted`；恢复时先做单账号、低频、人工在场的最小验证。
- **会话不是免死金牌**：复用用户已登录 profile 仍可能被平台 challenge；`probeSession` 失败即停，绝不自动过验证码或伪造元数据。
- **CDP 回退有界**：只读首屏 `a[href]`，最多 `maxCandidates` 条；不滚动、不抓整频道，因此列表可能不完整，缺失部分留给下一次人工在场或后续票。
- **2C-5 中文文本**：B 站片段进入 pool 后，中文 OCR / 字幕风险会比英文 Shorts 高；enforce 前先看 `vertical-text-audit` 的 mixed/zh 分布，不提前改规则。
