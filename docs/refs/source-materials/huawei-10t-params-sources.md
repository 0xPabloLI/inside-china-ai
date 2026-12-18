# Huawei 1T → 10T parameters — source materials

更新时间：2026-12-17  
内容包：`scripts/short-video/content/huawei-10t-params/`

## 事件与核心来源

- 事件：2026-12-12，2026 昇腾开源软件大会（北京中关村国际创新中心），华为副总裁、计算产品线总裁张熙伟致辞。
- 凤凰网科技（2026-12-13，含现场图）：`http://feng.ifeng.com/c/8ynma8qVdxk` —— 张熙伟：「昇腾将加速原生创新，进一步提升软件生态易用性，围绕融合算子、并行加速、系统稳定性等方面持续构筑能力，支撑下一代 10T 级模型预训练」；全面拥抱 Triton、PyTorch、vLLM、SGLang、verl 等社区；现场图：张熙伟在昇腾讲台。
- 新浪科技 / 快科技（2026-12-14）：`https://k.sina.com.cn/article_1642634100_61e89b7404001uasf.html`、`https://www.163.com/dy/article/LE3QNPE00511CPVM.html` —— 「2027 年国内大模型参数规模将从 T 级加速迈向 10T 级」；已有 T 级先进大模型基于昇腾完成原生训练并开源；原生合作厂商：DeepSeek、MiniMax、Kimi、智谱 GLM、讯飞星火、中国电信星辰；DeepSeek 生产级推理部署在昇腾 950DT；MiniMax M4 芯模协同降低 KV 缓存；挑战：算力供应、集群稳定性、大规模训练效率；华为此前称芯片供应仍是制约。
- IT 之家（经同花顺，2026-12-13，含现场图）：`https://field.10jqka.com.cn/20261213/c682822607.shtml` —— 舞台大屏显示「张熙伟 华为副总裁、计算产品线总裁」；MiniMax M4 与昇腾 MSA2/MFlashKV 使单 Token KV 容量下降 4 倍；Kimi K3.1 Pro 在昇腾超节点完成 0Day 推理适配；中电信 Xing4.1-Preview 千亿参数 MoE 围绕昇腾超节点设计。
- CCTest（英文，2026-12-13）：`https://cctest.ai/en/articles/huawei-sees-china-s-large-models-moving-toward-10t-parameters-next-year` —— 10T 是趋势判断而非已达成规模；参数量不等于模型质量；CANN 月活开发者外部占 >70%、贡献过半代码；昇腾合作 90+ 社区。
- Wccftech（英文，2026-12-13）：`https://wccftech.com/huawei-vp-china-ai-scale-without-nvidia-gpus-llms-1t-to-10t-parameters-ascend-2027/` —— 引界面新闻报道该发言；重申是预测。
- 华为企业业务官网（2026-07-17，Atlas 950 SuperPoD 真机亮相 WAIC 2026）：`https://e.huawei.com/cn/news/2026/solutions/computing/atlas-950-superpod` —— 1,024 卡、1 EFLOPS FP8、2 EFLOPS FP4、256 TB 全局统一内存编址、3μs RTT；「满足十万亿级参数大模型高效训练与推理」；CANN 开源 67 项目、1244 万行、月活开发者 3500+。

## 口径限定

- 10T 是张熙伟对 2027 年的路线判断，不是已发布的 10T 模型，无模型名与完成时间；参数规模 ≠ 模型质量。
- 六家为「原生合作」名单，不等于每家都已在昇腾跑 1T 模型。
- 图表 1T / 10T 对应「当前 T 级」与「2027 年目标」，不是实测模型规模；「2026」是发言当年。
- Atlas 950 SuperPoD 规格来自华为 2026-07-17 WAIC 产品页，不是 12-12 演讲内容。
- 图片为现场照片与官方产品图（含中文），按纪录片例外保留并用英文叠字给结论与数字。

## 素材

| 文件 | 尺寸 | 来源 |
| --- | --- | --- |
| `huawei-zhang.jpg` | 1016×677 | 凤凰网现场图：张熙伟在昇腾讲台（hook） |
| `huawei-stage.jpg` | 1440×1084 | IT 之家现场图：舞台大屏「2026 昇腾开源软件大会」与张熙伟姓名职务（scene 2） |
| `atlas-950-superpod.jpg` | 1000×636 | 华为企业业务官网 WAIC 2026 超节点真机照（scene 5） |
| `huawei-zhang-mic.jpg` | 720×405 | 搜狐转载现场图：张熙伟持麦（备用） |
| `ascend-950dt-slide.jpg` | 1024×576 | ComputerBase 报道中的华为 Connect 昇腾 950DT 发布幻灯片（备用） |
| `ascend-keynote.jpg` | 800×500 | 华为官网 2025-09 Connect 主题演讲图（备用，非本次大会） |

## 官方渠道扫描（official-sweep.json）

- official-site `https://e.huawei.com/cn/news/2026/solutions/computing/atlas-950-superpod`：stills-only
- official-youtube `https://www.youtube.com/@Huawei`：no-coverage（未见 12-12 大会回放）
- official-cn-social `https://weibo.com/huawei`：no-coverage（公开检索未见演讲片段）
- press-kit：stills-only
- 结论：stills-only-confirmed（静图数据揭示型，videoFit 3）