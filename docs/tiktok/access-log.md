# TikTok 自动化访问台账（生成件）

> 由 `node scripts/short-video/tiktok-access-log.mjs render` 生成，勿手改；数据源 `docs/tiktok/access-log.jsonl`。
> 目的枚举：`studio-data` / `draft-upload` / `publish-verify` / `login` / `research` / `other`。

| 时间 | 执行者 | 目的 | 身份 | 端口 | 写操作 | 结果 | 页面 | 备注 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-12-01T00:00:00+08:00 | agent | publish-verify | @chinaainews | 9229 | 否 | ok | https://www.tiktok.com/tiktokstudio/content | 补录（仅精确到日）：账号体检，读 Studio 与主页内嵌数据；47 粉、近 7 天 3.3K 播放、无 0 播限流 |
| 2026-12-08T09:50:00+08:00 | agent | studio-data | @chinaainews | 9229 | 否 | ok | https://www.tiktok.com/tiktokstudio/content | 补录，时间近似：首次读作品列表，定位 12-07 06:13 那条 0 播 |
| 2026-12-08T10:00:00+08:00 | agent | research | @chinaainews | 9229 | 否 | error | https://www.tiktok.com/@chinaainews/video/7716317664691506452<br>https://www.tiktok.com/oembed | 补录，时间近似：尝试打开公开视频页核对，页面空壳、oembed 无返回；此操作属公开浏览，按新分工应改走 9232 |
| 2026-12-08T10:20:00+08:00 | agent | studio-data | @chinaainews | 9229 | 否 | ok | https://www.tiktok.com/tiktok/creator/manage/item_list/v1/<br>https://www.tiktok.com/tiktok/creator/draft/list/v1/ | 补录，时间近似：读 item_list 与 draft_list 字段，草稿 total_count=0 |
| 2026-12-08T10:35:00+08:00 | agent | publish-verify | @chinaainews | 9229 | 否 | ok | https://www.tiktok.com/tiktok/creator/manage/item_list/v1/ | 补录，时间近似：56 条全量对比，status 全 102、visibility 全 1、in_review 全 false |
