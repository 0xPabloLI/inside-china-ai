# TensorOrbit 短视频 Step 0 预览

日期：2026-12-01　｜　内容包：`scripts/short-video/content/wuyuan-tensororbit/`

## 0. 先回答公司归属

| 选题 | 归属结论 | 依据 |
| --- | --- | --- |
| #1 Axiom Math | **美国公司，不符合“中国公司”条件** | 公开资料一致指向 Palo Alto：AI Wiki 称其 American AI company、based in Palo Alto；nextomoro 称 American AI startup, HQ Palo Alto；MIT NAS panel 页面记录 Carina Hong 介绍 Axiom 时称 based in Palo Alto, with small offices in London and New York。创始人洪乐潼是广州出生、后赴美求学创业的 Chinese-American，但公司主体不是中国公司。 |
| #2 物原科技 / TensorWorld | **中国公司，符合条件** | 天眼查：北京物原科技有限公司，统一社会信用代码 `91110108MAKHYCW6XR`，成立 2026-07-01，注册地址北京市海淀区中关村东路 123 号 4 号楼 2 层北侧 5042 室，登记机关北京市海淀区市场监督管理局。腾讯新闻/科创板日报、新浪财经均称总部北京海淀，创始人兼 CEO 吴海旭。拿了美元基金和产业资本，但法律主体是中国公司。 |

所以“前两个都确认是中国公司”这个条件无法同时满足。**Axiom 不能按 China AI 叙事做**；如果硬做，只能写成“华人创始人的美国公司”，不能贴 China AI 标签。按榜单顺位，替补是 #3 腾讯 Chatterfly（ERH 8.0 / videoFit 3）。**本轮先把物原 TensorOrbit 做到可审预览；Axiom 是替换成 Chatterfly 还是跳过，等你拍板。**

## 1. 分集结论

`recommendedParts = 1`，standalone。8 个 scene，英文旁白，9:16 1080×1920，台词合计 **53.9 秒**，成片 **57.7 秒**，符合 ≤70 秒默认。

## 2. Hook

**选中 hook（一句 voiceover）：**

> Ten seconds, not hours. One photo. A Chinese startup says robots can learn physics.

**独立可理解论证：** 陌生观众只听这一句，也能听懂三件事：有一个中国创业公司、输入是一张照片、它声称十秒就能让机器人学物理；“not hours”把十秒和通常按小时计的机器人训练形成反差。

**四轴自评：**

| 轴 | 结论 | 理由 |
| --- | --- | --- |
| 1 首句冲突密度 | PASS | 前 1.5 秒落在“Ten seconds, not hours”，先给反差，不是“某公司发布某模型”的顺叙开场。 |
| 2 可感知比较锚点 | PASS | “Ten seconds”在同句有“not hours”作参照；scene 3 再用 3h42m 把这个参照坐实。 |
| 3 三轨同频 | PASS | 3a：口播“Ten seconds”对应屏幕 `bigNumber: 10 SEC`，口播“Chinese startup”对应 `subject: TENSORORBIT`；3b：hook media 是 QbitAI 的六轨迹叠衣 demo，evidence 角色，来源可追，`fit: "contain"`。 |
| 4 首句句子族与时长 | PASS | 已声明 `hookFamily: "result-first"`，首句是结果/反差先行；14 词 ÷ 2.75 词/秒 ≈ **5.1 秒**，落在 4.1–6.6 秒可接受带，略高于 4.5–5.0 目标带；数字有 10 秒建场 vs 3h42m 重建的事实兜底。 |

**Hook 媒体：** `assets/tensororbit-fold.mp4`，1080×608，15.5 秒，来自 QbitAI《打穿谷歌 Genie 4！成立 4 个月的中国黑马亮出「真」物理世界模拟器》内嵌 GIF，内容为同一件衣服六种夹取/折叠轨迹的物理预测对比。不是品牌 logo，不是氛围图。

## 3. 全片脚本预览表

| # | id / layout | 预估秒数 | voiceover（逐字稿） | texts（实际渲染字段） | 计划素材 / 证据源 |
| --- | --- | --- | --- | --- | --- |
| 1 | hook / media-led | 5.1 | Ten seconds, not hours. One photo. A Chinese startup says robots can learn physics. | `badge: CHINA AI · PHYSICS MODEL`；`subject: TENSORORBIT`；`bigNumber: 10 SEC` | `assets/tensororbit-fold.mp4`；QbitAI 六轨迹叠衣 demo |
| 2 | what / media-first | 4.7 | TensorOrbit is a physics simulator from Wuyuan Technology, a Beijing AI startup. | `company: WUYUAN TECH`；`result: BEIJING AI STARTUP` | `assets/tensororbit-arm.mp4`；QbitAI 机械臂写字/搬瓶 demo |
| 3 | speed / media-first | 8.7 | It turns one photo into a training world in ten seconds. The company says a traditional rebuild took three hours and forty two minutes. | `company: 10 SEC TO BUILD`；`result: VS 3H 42M` | `assets/tensororbit-speed-10s.mp4`；QbitAI 10 秒建场 vs 3h42m 对比 |
| 4 | success / media-first | 5.3 | The company said its chart shows above eighty percent task success, close to real world results. | `company: 85% TASK SUCCESS`；`result: REAL WORLD: 88%` | `assets/tensororbit-chart-en.png`；TensorWorld 官方英文页 `Policy learning across environments` 图表（2026-12-03 替换 QbitAI 中文图表） |
| 5 | blind-test / media-first | 11.2 | In a company blind test, reviewers chose TensorOrbit over Cosmos 3, Kling 4.0, Seedance 2.5, and Genie 4, reaching ninety two percent in the best case. | `company: 72.6% TO 92.3%`；`result: VS 4 BASELINES` | `assets/tensororbit-blind.mp4`；QbitAI 盲测对比 demo |
| 6 | funding / media-first | 8.8 | Chinese tech media reported Wuyuan raised over one hundred million dollars in a month, with Meituan, Sequoia China, and Ant Group investing. | `company: $100M+ IN ONE MONTH`；`result: CHINA'S TOP FUNDS` | `assets/wu-haixu.jpg`；吴海旭公开主页头像；36Kr 融资稿 |
| 7 | caveat / media-first | 6.5 | But Wuyuan has not disclosed paying customers, revenue, or pricing. The one million scenes and blind test are company claims. | `company: NO CUSTOMERS YET`；`result: COMPANY CLAIMS` | `assets/tensororbit-cover-en.png`；TensorWorld 官方英文页分享封面 `TensorOrbit — Physical World Simulator`（2026-12-03 替换中文 deck 封面）；36Kr |
| 8 | cta / hero-center | 4.2 | Follow China AI News for the models training China's robots. | `brand: CHINA AI NEWS`；`brandHighlight: AI`；`tagline: CHINA AI, DECODED`；`action: FOLLOW FOR MORE`；`topic: TENSORORBIT · WUYUAN` | 无媒体，纯 CTA |

合计：**53.9 秒台词 / 57.7 秒成片**；素材顺序为 video → video → video → image → video → image → image，第一段 motion clip 落在 scene 1，满足视觉优先级与 video-before-image 排序。

## 4. 事实边界（必须保留）

- **“10 秒”是建一个可交互场景，不是 10 秒训练好一台机器人。** 成片 scene 3 和 scene 4 把这一点拆开说。
- **scene 4 / 7 的位图语言已改成英文原版**：图表来自 TensorWorld 官方英文研究页 `https://research.tensorworld.com/blog/tensororbit?lang=en`，封面用同页官方 share image；不再使用 QbitAI 中文图表或中文 deck 封面。
- **100 万场景、10 秒建场、85% 成功率、72.6%–92.3% 盲测偏好，全部是物原科技公司口径**，由 QbitAI 报道，不是独立第三方复现。
- **85% vs 88% 是 10 项任务上的公司对比**，不能外推成“所有任务接近真机”。
- **盲测是公司组织的**：同一场景、同一动作，隐藏模型标签、左右随机，让评审选更像实拍的一段；不是第三方 benchmark。
- **36Kr 明确说**物原没有披露具名付费客户、收入或定价；scene 7 保留了这个 caveat。
- 成片不使用文章里的 AI 少女图、GLM-5.4 图、猫表情包等无关内嵌素材，避免冒充 TensorOrbit 证据。

## 5. 需要你确认

1. **Hook / 8 个 scene / 约 58 秒**是否照这张表走？确认后我跑 CosyVoice TTS + Remotion，出成片再做 post-render verify。
2. **Axiom 怎么处理**：默认建议换成 #3 腾讯 Chatterfly；如果你要保留 Axiom，只能按“美国公司、华人创始人”写，不能贴 China AI 标签。
3. 这轮默认只做**短视频**；如果“做一下”也包括文章轨，回一句“文章也做”，我再开文章 draft。
