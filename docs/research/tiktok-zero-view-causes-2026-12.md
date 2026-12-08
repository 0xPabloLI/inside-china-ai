# TikTok 0 播成因：公开资料共识（2026-12 调研）

> **下游票**：无下游：结论已落在 `docs/tiktok/tiktok-zero-view-log.md` 的判定口径与 issue #1825（申诉入口），无独立实现票。
> 用途：给 `docs/tiktok/tiktok-zero-view-log.md` 的判定口径提供外部依据，避免把"营销号玄学"写进执行清单。
> 调研口径：只取"有明确机制描述、能落到可检查项"的说法；每条附来源。
> 与执行台账分开：本文回答"平台大概怎么判"，执行文档只写"我们下一步做什么"。

1. **字面 0 和"低播放"是两类问题。** 0 通常意味着视频根本没进首轮测试池；20–200 播放才是"进了测试池但留存差"。前者不要改 hook，后者才要。[hypedudes](https://hypedudes.com/blog/why-tiktok-not-getting-views) · [multilogin](https://multilogin.com/blog/why-does-my-tiktok-have-o-views/)
2. **TikTok 不用 "shadow ban" 这个词，它拆成三种机制**：内容删除（有通知、可申诉）、**内容不适合 For You 推荐**（留在主页、不进推荐，通常提示在帖子或账号状态里）、账号级功能限制（有到期时间）。三者修复方式不同。[litfame](https://litfame.com/blog/tiktok-shadowban-check-and-fix)
3. **单条 0、其余正常 = 单条不合格，不是账号被限。** 账号级限制的特征是"同一时间点之后所有新作品一起掉到 0～个位数"。[multilogin](https://multilogin.com/blog/why-does-my-tiktok-have-o-views/) · [postplanify](https://postplanify.com/blog/shadowbanned-on-tiktok)
4. **2026 年原创/重复内容检测明显收紧**：跨平台搬运、带水印、与站内已有视频高度相似、音频指纹重复，都会直接 0 推荐。[fansgurus](https://fansgurus.com/blog/tiktok-0-views-reasons-fixes)
5. **"设备与网络"是独立一层**：新设备、频繁换 IP、开 VPN 上传、同一设备登录多个账号，都可能让单条内容被降权或延迟分发。[multilogin](https://multilogin.com/blog/why-does-my-tiktok-have-o-views/)
6. **核对入口**：TikTok App 的 Account Status / Account Check 能看最近 30 条是否被限制推荐，并可申诉；网页 Studio 的 `item_list` 只给 `status/visibility/in_review`，不给 eligibility。[hookest](https://hookest.com/guides/why-your-tiktok-videos-arent-getting-views) · [litfame](https://litfame.com/blog/tiktok-shadowban-check-and-fix)

对应案例（2026-12-07 那条）：`status=102`、公开、非审核中、草稿 0，账号同期其他作品正常 → 落在第 2 条第 2 类（内容不适合推荐）或第 5 条（设备/网络信号），网页端查不到具体原因，只能靠后续样本对比。
