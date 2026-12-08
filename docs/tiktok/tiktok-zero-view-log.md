# TikTok 0 播排查台账

> 用途：每次出现 0 播或异常低播，按同一套字段记录一次，方便横向比较"是账号被限流，还是单条内容没进推荐池"。
> 数据来源：TikTok Studio 只读接口 `/tiktok/creator/manage/item_list/v1/`（作品列表）与 `/tiktok/creator/draft/list/v1/`（草稿箱），不修改任何设置。
> 建立于 2026-12-08，起因：2026-12-07 06:13 那条「China's AI advisers said no to the slowdown」播放 0。
> 配套：每次自动化访问的 profile、页面、动作记在 `docs/tiktok/access-log.md`（`npm run tiktok:log`），排查时先对齐这份时间线。

## 一、先分清三种 0 播

| 类型            | 特征                                                                          | 判定方法                                              |
| --------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------- |
| A. 草稿态       | 自动上传只进了草稿箱，没有真正发布                                            | 作品列表里根本没有这条，或 `draft/list` 里能查到      |
| B. 已发布无曝光 | 作品在列、`visibility=1`（公开）、`status=102`、`in_review=false`，播放恒为 0 | 同账号相邻作品播放正常 → 账号没问题，是单条没进推荐池 |
| C. 账号级断流   | 同期所有新作品一起掉到 0～个位数                                              | 看 7 天总播放曲线 + 连续 3 条新作品                   |

历史经验：过去多数 0 播属于 **A 类**（后台自动化上传后停在草稿，没有点发布）。A 类不是限流，不用排查内容。

## 二、5 分钟检查清单

1. 打开 `https://www.tiktok.com/tiktokstudio/content`，确认作品列表里有没有这条。
2. 读 `manage/item_list/v1` 返回的字段：`status`（102 = 正常已发布）、`visibility`（1 = 公开）、`in_review`（是否审核中）。
3. 读 `draft/list/v1` 的 `total_count`，确认草稿箱里没有同一条。
4. 对比同期前后各 2 条的播放数：只有一条为 0 → B 类；整片为 0 → C 类。
5. 记一行进下方台账。

## 三、案例台账

| 日期（本地）         | 视频                                | 播放                   | status  | visibility | in_review | 草稿  | 结论                                                |
| -------------------- | ----------------------------------- | ---------------------- | ------- | ---------- | --------- | ----- | --------------------------------------------------- |
| 2026-12-08 09:56     | DeepSeek V4.1-Flash 论文（00:38）   | 1 小时内 15            | 102     | 1          | false     | 0     | 正常分发，账号无异常                                |
| **2026-12-07 06:13** | **中国 AI 顾问回应"减速"（00:42）** | **0（28 小时后仍 0）** | **102** | **1**      | **false** | **0** | **B 类：已发布、无任何审核/违规标记，推荐层不给量** |
| 2026-12-05 22:39     | 腾讯 Apexio 机器人大脑              | 153                    | 102     | 1          | false     | 0     | 正常                                                |
| 2026-12-04 15:33     | MossCode PHI 手环                   | 112                    | 102     | 1          | false     | 0     | 正常                                                |
| 2026-12-04 12:34     | 微短剧监管数据                      | 550                    | 102     | 1          | false     | 0     | 正常                                                |

账号对照：全部 56 条作品的 `status` 都是 102、`visibility` 都是 1，没有一条带违规或审核标记。12-07 那条在平台侧看和正常作品完全一样，所以没有可申诉的入口。

## 四、可疑敏感点清单（假设，待验证）

每次发文前自查，命中越多越危险：

1. **把学者/研究机构表态写成国家级立场。** 例："China's AI advisers said no to the slowdown"——实际是学者在论坛发言，不是政府政策。
2. **点名具体人物并概括其观点。** 本次点名高文（鹏城实验室主任、北大教授、工程院院士）与薛澜（清华教授、AI 国际治理研究院院长），两人都是学者，不是官员；但"具名 + 表态 + 中国"的组合容易触发政策类分类器。
3. **对抗式标题框架。** China said no to / Beijing vs / 中美对照的"谁在踩刹车"叙事。
4. **纯文字卡 + TTS + 无实拍素材**连续同模板发布，容易被判低质/模板化。
5. **账号注册地（SG）与出口 IP（大陆 / 代理）长期不一致**，单条内容可能被打上异常来源。2026-12-08 观察：Studio 请求参数里是 `region=CN`、`priority_region=TW`，账号本身 region=SG，三者不一致。
6. **发布后短时间内反复改标题、改封面、删了重传**，会加重重复内容判定。

## 五、判定口径

- 只有**单条** 0 播、其余正常 → 记 B 类，先换选题做对照，不要动账号设置、不要申诉（没有可申诉的标记）。
- **连续 3 条**都 0～个位数 → 转 C 类，检查出口 IP、登录设备、是否有违规通知。
- 每次结论只写事实（字段值 + 播放数），不写推测；推测放第四节的假设清单里单独维护。

## 六、公开资料的成因共识（2026-12 调研）

调研口径：只取"有明确机制描述、能落到可检查项"的说法，营销号的玄学不采。按可信度整理：

1. **字面 0 和"低播放"是两类问题。** 0 通常意味着视频根本没进首轮测试池；20–200 播放才是"进了测试池但留存差"。前者不要改 hook，后者才要。[hypedudes](https://hypedudes.com/blog/why-tiktok-not-getting-views) · [multilogin](https://multilogin.com/blog/why-does-my-tiktok-have-o-views/)
2. **TikTok 不用 "shadow ban" 这个词，它拆成三种机制**：内容删除（有通知、可申诉）、**内容不适合 For You 推荐**（留在主页、不进推荐，通常提示在帖子或账号状态里）、账号级功能限制（有到期时间）。三者修复方式不同。[litfame](https://litfame.com/blog/tiktok-shadowban-check-and-fix)
3. **单条 0、其余正常 = 单条不合格，不是账号被限。** 账号级限制的特征是"同一时间点之后所有新作品一起掉到 0～个位数"。[multilogin](https://multilogin.com/blog/why-does-my-tiktok-have-o-views/) · [postplanify](https://postplanify.com/blog/shadowbanned-on-tiktok)
4. **2026 年原创/重复内容检测明显收紧**：跨平台搬运、带水印、与站内已有视频高度相似、音频指纹重复，都会直接 0 推荐。[fansgurus](https://fansgurus.com/blog/tiktok-0-views-reasons-fixes)
5. **"设备与网络"是独立一层**：新设备、频繁换 IP、开 VPN 上传、同一设备登录多个账号，都可能让单条内容被降权或延迟分发。[multilogin](https://multilogin.com/blog/why-does-my-tiktok-have-o-views/)
6. **核对入口**：TikTok App 的 Account Status / Account Check 能看最近 30 条是否被限制推荐，并可申诉；网页 Studio 的 `item_list` 只给 `status/visibility/in_review`，不给 eligibility。[hookest](https://hookest.com/guides/why-your-tiktok-videos-arent-getting-views) · [litfame](https://litfame.com/blog/tiktok-shadowban-check-and-fix)

对应到 2026-12-07 那条：`status=102`、公开、非审核中、草稿 0，账号同期其他作品正常 → 落在第 2 条第 2 类（内容不适合推荐）或第 5 条（设备/网络信号），网页端查不到具体原因，只能靠后续样本对比。
