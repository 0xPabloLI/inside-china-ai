# 摩尔线程 × 炫佳 Kino 3.0 后训练 source materials

更新时间：2026-12-17  
内容包：`scripts/short-video/content/kino3-moore-threads/`

## 事实来源

- 证券时报 / 人民财讯 2026-12-10 15:43：`https://stcn.com/article/detail/4375315.html`
- 新浪科技（via ZAKER）2026-12-11 19:18：`https://app.myzaker.com/news/article.php?pk=6b1bdc828e9f09642f34db1c`
- 实时互动网（联合稿全文）2026-12-10：`https://www.nxrte.com/zixun/73878.html`
- Pandaily 2026-12-12：`https://pandaily.com/moore-threads-xuanjia-kino-3-0-post-training-mtt-s5000`
- 新华日报财经 2026-12-07（Kino 3.0 发布、B 轮）：`https://www.xhby.net/content/s6b166d5ce4b0b1e877a5fafd.html`
- 东方财富 2026-12-07（训练前后对比图、按秒计价）：`https://finance.eastmoney.com/a/202612073949216747.html`

## 事实口径

- 无锡（惠山）国产智算中心，MTT S5000 + MUSA；四机 32 卡集群；约 331 亿参数视频扩散主干（full-parameter 强化后训练）；覆盖候选视频生成、奖励评分、参数更新、断点恢复、检查点回读。
- VAE：INT8 矩阵乘瓶颈 → 分块累加路径（保留原量化权重与缩放系数）；代表性计算块 32.69s → 2.83s，输出一致。
- 拒答率（被丢弃重试的生成占比）从「行业常见 50%」→「<5%」（炫佳口径）；新浪科技提示拒答率下降不等于物理理解提升。
- 验证级投入，非生产级基座模型；不是从零训练；不是单卡成绩。
- 炫佳 2013 年由清华团队创立；Kino 3.0 于 2026-12-04 发布；按秒计价 720p 0.4 元/秒、1080p 0.6 元/秒、2K 1.0 元/秒。

## 静图素材

| 文件 | 尺寸 | 来源 |
| --- | --- | --- |
| `s5000-official.jpg` | 1980×1080 | mthreads.com/product/S5000 `image/product/s5000/row-3-1.jpg`（保留机身中文 logo；官方产品渲染原图，成片 hook 用，`onScreenLanguage: zh` / `textKind: product`） |
| `s5000-heatsink-crop.jpg` | 1240×500 | 上图的散热器区域裁切（已弃用，成片改用 `s5000-official.jpg`） |
| `s5000-card.jpg` | 724×480 | ncsti.gov.cn 2026-12-10 文内 MTT S5000 实物带铭牌照（中文原图，未用） |
| `kino-poster.jpg` | 1280×1706 | 新华日报财经文内 Kino 3.0 发布海报（中文原图，保留存档，成片不再引用） |
| `kino-launch-en.png` | 1600×900 | 英文摘要图：按 Kino 3.0 发布海报重制（kicker / 三项能力 / 32 卡），translation view |
| `kino-before-after.jpg` | 982×790 | 东方财富文内「花瓣入瓶」训练前后对比图（中文原图，保留存档，成片不再引用） |
| `kino-before-after-en.png` | 1600×900 | 英文版前后对比图：沿用原图四格画面，英文译注时间与说明，translation view |
| `kino-ui.jpg` | 1080×608 | 头条文内炫佳 Kino AI 工具界面截图（中文原图，未用） |
| `musa-stack.jpg` | 1600×1888 | mthreads.com/product/S5000 `drawer-1.jpg` |
