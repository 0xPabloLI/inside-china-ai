# 看片记录 — China's Microdrama Reset（#1771）

- 版本：`r-20261206T072150-1b0640`，47.1s / 1080×1920 / 30fps
- 结构：14 cuts，9 个不同运动源（7 格墙 + `jia-li-jia-wai` + `shan-hun-lao-ban`）
- 验收：preflight 0 FAIL；post-render 0 FAIL；帧安全区 0 越界；`checkVisualDensity` 返回 `[]`

## 看什么

按成片时间轴逐段看（边界取各 scene 首句 voiceover 起点，末段取 47.1s）：

1. **0–11.0s，7 格墙**：每 1.5s 上一格，最后 2s 停在全七格。3s 时只亮 3 格、下半墙仍是黑场，是逐格出现的预期；要看的是“第 7 格出现后是否还留人”，不是前 3 秒的密度。
2. **11.0–15.4s，三个单条 beat**：CEO romance（11.0–12.4）/ rebirth（12.4–14.2）/ time travel（14.2–15.4）。每条都是“类型名 + NO BAN + STILL ON”，画面是原片 16:9 裁切，字幕在下方独立区。
3. **15.4–19.0s，官方会议照**：唯一静帧，约 3.6s，占全片约 8%（3.6 / 47.1），用来把“平台被叫去开会”落成事实，不是气氛图。
4. **19.0–26.3s，数字页**：195,000 / 280,000 / 42,000 三个数同屏。数字页是全片信息峰值，也是唯一需要暂停看的段落。
5. **26.3–27.5s，family comedy beat**：第 7 条类型 beat，用一条原片把连续数字打断。
6. **27.5–30.6s，44M comments**：单张大字卡，接在数字页之后。
7. **30.6–33.3s，revenge / elder romance 两条 beat**：revenge（30.6–32.0）/ elder romance（32.0–33.3）。
8. **33.3–36.9s，NOT A BAN 对照**：破“封禁”误读；左列三个类型，右列 LESS SHARE / NO ALGO BOOST / NO SEARCH PUSH。
9. **36.9–38.2s，workplace beat**：最后一条类型 beat。
10. **38.2–42.2s，其他措施**：OTHER SWEEPS 卡给四条措施——cash-for-viewing ends / UGC full review / minor mode + time locks / every episode approved。
11. **42.2–47.1s，CTA**：不喊口号，落在“Beijing is not banning the tropes”。

## 判断

- 七格墙的“逐格建墙”成立，但前 4.5s 下半墙是纯黑，手机上会像一块空匾。**这是本轮最可能被要求返工的点**。
- beat 卡下半部留黑给字幕/平台 UI，信息密度够，但连续 7 条同版式会显得平；如果下一轮要更“剪”，优先给 family / revenge 两条换机位或加 0.3s 推近，而不是再加 cut。
- 47.1s 落在 45–55s 内，14 cuts ≈ 4.46 cuts/15s，过 4.0 门；9 个源在 `meta.visualDensity` 里按 catalog id 去重，墙内 7 条算 7 个源，不是 1 个。

## 下一轮

**建议先发布试点，不再剪一版。** 这版已经满足镜头数、源数、时长和安全区；七格墙的留人问题需要平台前 3 秒留存数据才能判断是“墙太慢”还是“题材不匹配”。试点时只发 TikTok + Rednote，caption 用 `scripts/short-video/output/china-microdrama-governance/publish/tiktok/tiktok-caption.txt`（先跑 `generate-publish-package` 生成，该目录 gitignored），不改叙事。若 3s 留存 < 55%，下一版把墙改成 5 格 / 7.5s，保留 CEO、rebirth、time travel、revenge、workplace 五格，剩余两格移到 beat。
