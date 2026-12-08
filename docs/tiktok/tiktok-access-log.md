# TikTok 自动化访问台账

> 建立于 2026-12-08。规则：**每一次自动化访问 TikTok，都落一行记录**，只记事实，不做判断。
> 目的不是先给 0 播找理由，而是把"账号动作"和"播放结果"放到同一条时间线上，等样本足够再研究。
> 配套文档：`docs/tiktok/tiktok-zero-view-log.md`（0 播案例台账）。

## 一、为什么要分开 profile

| Profile                   | 端口 | 允许做的事                                           | 禁止做的事                                       |
| ------------------------- | ---- | ---------------------------------------------------- | ------------------------------------------------ |
| `~/chrome-tiktok-profile` | 9229 | 创作中心数据、草稿箱、上传页、登录/退出              | 公开内容浏览（首页、搜索、竞品、`/@xxx/video/`） |
| `~/chrome-web-profile`    | 9232 | 一切公开浏览：竞品、趋势、标签、公开视频页、其他站点 | 登录 TikTok 主号                                 |

判断逻辑在 `scripts/short-video/lib/tiktok-profile-guard.mjs`，可以单独跑：

```bash
node scripts/short-video/tiktok-access-log.mjs check-url "https://www.tiktok.com/@chinaainews/video/7716317664691506452"
# → ⛔ blocked — 公开内容浏览请改用 ~/chrome-web-profile (9232)
```

通用 profile 启动（不影响 9229，不会杀 Chrome）：

```bash
npm run web:profile -- --start      # 首次会创建 ~/chrome-web-profile
npm run web:profile                 # 只检查状态
```

## 二、怎么记

```bash
# 一次访问一条；purpose 必填
npm run tiktok:log -- add \
  --purpose studio-data \
  --pages "https://www.tiktok.com/tiktokstudio/content" \
  --actions read --account @chinaainews --profile ~/chrome-tiktok-profile --port 9229 \
  --result ok --note "核对 12-07 那条 0 播的状态字段"

npm run tiktok:log -- list --last 20     # 终端看最近 20 条
npm run tiktok:log -- render             # 刷新 docs/tiktok/access-log.md（生成件，勿手改）
```

字段口径：

| 字段               | 含义                    | 取值                                                                               |
| ------------------ | ----------------------- | ---------------------------------------------------------------------------------- |
| `ts`               | 访问时间（本地 +08:00） | ISO 8601                                                                           |
| `actor`            | 谁发起                  | `agent` / 人名                                                                     |
| `purpose`          | 访问目的                | `studio-data` / `draft-upload` / `publish-verify` / `login` / `research` / `other` |
| `account`          | 当时登录的身份          | `@chinaainews` / `anonymous`                                                       |
| `profile` / `port` | 用的哪个 Chrome         | 路径 / 端口                                                                        |
| `pages`            | 打开过的页面或接口      | URL 数组                                                                           |
| `actions`          | 做了什么                | `read` / `draft-save` / `upload` / `click` / `login` / `logout`                    |
| `writes`           | 是否产生写操作          | 布尔                                                                               |
| `result`           | 结果                    | `ok` / `error` / `partial`                                                         |
| `note`             | 一句话说明              | 自由文本，只写事实                                                                 |

约定：开始前先 `add` 一条（`--result partial`）也可以，结束后补一条最终结论；两次都记比漏记好。

### 自动兜底（不依赖人记得）

`lib/cdp-client.mjs` 的 `cdpNewTab()` 在**结果确定之后**追加一行 `purpose=other`、`note=auto: cdpNewTab` 的记录：成功 `result=ok`；被限流、代理队列饱和或建标签失败则 `result=error` 并在 note 写原因，不会出现「页面没打开却记成功」。写盘失败只吞异常，不影响业务脚本。所以脚本走 CDP proxy（`localhost:3456`）访问 TikTok 时不会漏记。

需要人工补记的情况：脚本做了什么（写草稿、上传、登录）仍要 `add` 一条带真实 `purpose` 的记录；开头/结尾各一条更好。**覆盖不到的地方**：用 Playwright `connectOverCDP` 直连 9229 的交互式会话不经过 `cdpNewTab`，必须手动 `add`——这是当前唯一的漏记入口，别忘。

## 三、数据在哪

- 原始台账：`docs/tiktok/access-log.jsonl`（append-only，一行一条，SSOT）
- 可读视图：`docs/tiktok/access-log.md`（由 `render` 生成）

## 四、边界

- 台账不做拦截：命中什么敏感点、要不要发，仍由人和发布流程决定。
- 台账不写推测：可疑原因写进 `tiktok-zero-view-log.md` 第四节的假设清单。
- 补录历史记录时在 `note` 里写「补录」，时间只精确到日的用 `T00:00:00+08:00` 并在 note 说明。
