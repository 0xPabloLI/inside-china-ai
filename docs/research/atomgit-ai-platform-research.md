# AtomGit AI 平台调研报告

> **下游票**：无下游：平台调研档案，供人工查阅，无产线消费方

> **调研日期**：2026-09-03；**2026-12-20 复核更新**（实测 910B4 32GB HBM Notebook；昇腾生态视频/数字人适配清单；Spaces 全量核查；Wan2.1-T2V-1.3B 单卡跑通）
> **调研方法**：浏览器 CDP 实测 ai.atomgit.com + 官方文档（`/docs/models/billing/`、`/docs/models/model-availability-test/`、`/docs/notebooks/`）+ API 实测（可调用模型逐一调用成功；2026-10-16 复核 8 个）+ 2026-12-20 AtomGit 昇腾生态 API / Spaces API / NPU Notebook 实测
> **调研目标**：评估 AtomGit 作为模型来源 / 免费推理 API / 数字人与视频模型测试平台的价值
> **最终定位**：**免费 NPU 测试 / 备选平台**——模型库大部分模型不能通过 API 调用，但 NPU 额度不只是账面数字：2026-12-20 实测 AtomGit Notebook（910B4，32768MB HBM + 16vCPU/64GB RAM）已跑通昇腾适配的 Wan2.1-T2V-1.3B（文生视频，832×480×41 帧，30 步）；2026-09-07 自打补丁跑通 Wan2.2-S2V-14B。昇腾生态已有 Wan2.2 / HunyuanVideo-1.5 / LTX / LatentSync 等适配仓，但 SoulX-FlashHead、EchoMimicV3、MuseTalk 等主流数字人仍无 NPU 版，且翻遍 1779 个 Spaces 暂无可直接在线试用的视频/数字人应用；保留 200 万 Token/月 + 1000 核时/月免费额度

---

## 0. GitCode 与 AtomGit 的关系

**GitCode** 是 CSDN 推出的代码托管平台（类似 GitHub/Gitee）。

**AtomGit** 是开放原子开源基金会 + CSDN（开源共创科技）+ 华为云 CodeArts 联合打造的「开源+AI」一体化平台品牌。

**关系**：2025 年 11 月，AtomGit 完成与 GitCode 的深度融合升级——AtomGit 是**前台品牌**，GitCode 是**底层基础设施**。证据：

- AtomGit 静态资源 CDN：`cdn-static.gitcode.com`
- AI 推理 API 域名：`api-ai.gitcode.com`（GitCode 域名）
- 认证方式沿用 GitCode 风格（`PRIVATE-TOKEN` header 而非标准 Bearer）
- 官方文档（docs.atomgit.com）自述"CSDN 开发者社区与华为云 CodeArts 联合打造"

对开发者的影响：**GitCode 账号 ≈ AtomGit 账号**，token 体系互通（这就是为什么 code-hosting token 和 AI token 容易混淆——它们本质是同一套 GitCode 账号体系下的不同权限 scope）。

---

## 1. AtomGit 是什么

AtomGit AI 是开放原子开源基金会（联合阿里云、CSDN、中电科十五所、北航）建设的「开源+AI」一体化平台（ai.atomgit.com）。定位：**融合 GitHub + HuggingFace 优势的新一代开源 AI 社区**——覆盖"模型托管→推理→训练→应用"全链路。

**规模**：160 万开发者、90 亿开源项目数据、模型库约 39,400 个。

**它不是「NPU 专用平台」**：昇腾 NPU 只是它四条产品线里的算力那条（Notebook / Spaces 用 NPU 910B 跑），另外三条——模型库、托管推理 API、编码助手——与 NPU 无关。对我们来说可用的是「托管推理 API 的 200 万 Token/月」+「Notebook/Space 的 1000 核时/月 NPU」。2026-12-20 复核：NPU 算力已实测可跑通适配后的视频模型（§6、§12），但需要选对昇腾适配仓并自己解决依赖，不是开箱即用的托管服务。

---

## 2. 核心产品构成

| 产品             | 入口                 | 用途                                         | 额度                    |
| ---------------- | -------------------- | -------------------------------------------- | ----------------------- |
| **模型库**       | `/models`            | 浏览/搜索/在线体验 15 种任务类型的模型       | 在线体验消耗 Token      |
| **昇腾模型平台** | `/serverless-api`    | 包含 CodingPlan + 模型在线体验               | 分开计量                |
| **Spaces**       | `/space`             | 部署 AI 应用（Gradio/Static），NPU 910B 算力 | 1000 核时/月（免费，与 Notebook 共享；消耗创建者/所有者的核时） |
| **Notebook**     | User→我的Notebook    | 在线编程环境（实测 NPU 910B4 32GB HBM；另有 CPU 内存档） | 同 1000 核时/月，按 vCPU 核数×小时计 |
| **API 密钥**     | `/dashboard/api-key` | OpenAI 兼容推理 API                          | 200 万 Token/月（免费） |

**2026-12-20 复核补充**：Notebook 创建页实际有 3 档规格（4vCPU/8GB、16vCPU/32GB、16vCPU/64GB）和 4 个镜像选项（CANN 9.2.1 Jupyter、CANN 8.5 Jupyter、CANN 8.5 vLLM、CANN 8.5 SGLang）。访问别人的公开 Space 不耗自己的核时，但自己部署 Space 会消耗与 Notebook 共享的 1000 核时/月。`/?tn=model-agent-ascend` 的 Model Agent 是按需启动的容器（实测页面显示“Model Agent 已停止”），不是模型体验 gallery，未启动；官方 Spaces 说明见 `https://docs.atomgit.com/docs/help/home/ai-community/ai-space/`，Notebook 免费规则见 `https://docs.atomgit.com/docs/help/home/ai-community/notebooks/free-usage/`。

---

## 3. Token 额度实测

来源：用户后台 `/dashboard/free-token` 截图 + `/dashboard/free-core-time` 截图。

| 维度               | 数值                                      | 周期     | 说明                                         |
| ------------------ | ----------------------------------------- | -------- | -------------------------------------------- |
| **免费推理 Token** | **200 万 (2M)**                           | **月度** | 用于在线体验 + API 推理，"已使用 N / 2M"计量 |
| **免费核时**       | **1000 核时 / 月**（2026-12-20 后台显示“0 核时 / 1000 核时额度 0.0%”） | **月度** | Notebook + Space 共享；16vCPU 档 = 16 核时/小时，2h 会话约 32 核时 |

**支持的 15 种 Token 消耗任务类型**（来自后台筛选标签）：
多模态、自由转换、音频分类、自动语音识别、图文转文本、图像生成图像、图像生成文本、图像生成视频、目标检测、句子相似度、文本生成、文本生成图像、文本转语音、文本生成视频、翻译。

**Token 计量规则**（来自官方 `/docs/models/billing/`）：

| 模型类型     | 中文 Token 估算                        | 英文 Token 估算  |
| ------------ | -------------------------------------- | ---------------- |
| 文本生成     | 1 Token ≈ 1.5-1.8 字                   | 1 Token ≈ 4 字符 |
| 图文转文本   | 文字同上 + 图像（512×512 ≈ 334 Token） | 同左             |
| 自动语音识别 | 50,000 Token/次                        | —                |
| 文生图       | 50,000 Token/张                        | —                |

**核时计量规则**：`核时 = CPU 核数 × 运行小时数`

| vCPU   | 1 小时消耗 |
| ------ | ---------- |
| 0.5 核 | 0.5 核时   |
| 4 核   | 4 核时     |
| 16 核  | 16 核时    |

**2026-12-20 实测核时**：Wan2.1-T2V-1.3B 全流程 367s（6m07s）@ 16vCPU/64GB RAM = **约 1.63 核时**；其中进程启动/导入 ~21s、T5 在 CPU 上随机初始化 **202s**、加载 T5/VAE/DiT 权重 ~16s、实际 prompt 编码 + 30 步 diffusion + VAE 解码 + 存盘 **127s**（其中 30 步 diffusion 102.6s，3.41s/it）。也就是说**首次冷启动约 2.3 核时花在初始化，真正生成只占 0.56 核时**；Notebook 只要开着就按 16 核×时长计费，用完应尽快停止实例。

---

## 4. CodingPlan（编码助手）— 与推理 Token 独立

AtomCode CodingPlan 是独立产品（对标 Claude Code，开源 Rust 实现），**与 200 万推理 Token 完全分开计量**。

| 套餐        | 调用频率                | 支持模型                              | 状态                         |
| ----------- | ----------------------- | ------------------------------------- | ---------------------------- |
| Lite 体验版 | ~200 次调用/5h 滚动窗口 | mimo-v2.5, qwen3.8-27b, mimo-v2.5-pro | 限时免费 500 人/日，7 天有效 |
| Lite 高阶版 | ~300 次调用/5h          | + deepseek-v4-flash                   | 敬请期待                     |
| Pro         | ~500 次调用/5h          | + GLM-5.2                             | 敬请期待                     |

**关键结论**：模型**不可自由切换**，按套餐绑定模型。

---

## 5. API 格式

**OpenAI 兼容**（来自 `/docs/models/model-availability-test/`）：

| 任务类型                | 推理端口                   |
| ----------------------- | -------------------------- |
| 文本生成 / VLM / 多模态 | `/v1/chat/completions`     |
| 文本转语音（TTS）       | `/v1/audio/speech`         |
| 自动语音识别（ASR）     | `/v1/audio/transcriptions` |
| 向量化（Embedding）     | `/v1/embeddings`           |

路径与请求/响应体是标准 OpenAI 形状（SDK 可直接用），**但认证不是**：AtomGit 用 GitCode 风格的 `PRIVATE-TOKEN` header，Bearer 一律 401。这是唯一一处「OpenAI 兼容」不成立的地方，也是接 SDK 时必须改的一行。

**为什么做成 OpenAI 兼容**：这是 2026 年国内推理平台的默认选择，不是 AtomGit 的特殊设计——请求体/响应体照抄 OpenAI，任何现成 SDK、客户端、框架都能零改动接上，平台不用为每个生态单独写适配层。代价是它们只抄了**形状**，没抄**鉴权**：AtomGit 把 key 校验挂在自家的 `PRIVATE-TOKEN`（GitCode 账号体系）上，于是「兼容」止步于 `default_headers` 那一行。

> ✅ 实测（2026-10-16 复核）：`GET /v1/models` 与 `POST /v1/chat/completions` 均 200，响应是标准 `chat.completion` 对象；当前可调用模型 8 个（见 §7）。
> `PRIVATE-TOKEN` 之外还可用 `?access_token=<key>` query 传递。

**调用方式**：key 与 base 在 `.env.local.atomgit`（`ATOMGIT_API_KEY` / `ATOMGIT_API_BASE`，见 `.env.local.example`）。

```bash
set -a; . ./.env.local.atomgit; set +a
curl -H "PRIVATE-TOKEN: $ATOMGIT_API_KEY" "$ATOMGIT_API_BASE/models"
```

要用 OpenAI SDK，唯一需要改的是默认 header（SDK 发 `Authorization: Bearer`，AtomGit 只认 `PRIVATE-TOKEN`）。两个环境变量先用上面那行 `set -a; . ./.env.local.atomgit; set +a` 载入，或写进 shell profile：

```python
import os

from openai import OpenAI

client = OpenAI(
    base_url=os.environ["ATOMGIT_API_BASE"],
    api_key="unused",  # 占位，SDK 要求非空
    default_headers={"PRIVATE-TOKEN": os.environ["ATOMGIT_API_KEY"]},
)

print(client.chat.completions.create(
    model="Qwen/Qwen3-32B",
    messages=[{"role": "user", "content": "ping"}],
).choices[0].message.content)
```

---

## 6. 硬件：仅 NPU 910B，无 GPU（2026-12-20 实测更新）

2026-12-20 Notebook 创建页「算力资源」实际三档：

| 选项 | 硬件 |
| ---- | ---------------------------------------------------- |
| 入门 | `NPU basic · 1 × NPU 910B · 4vCPU · 8GB` |
| 中档 | `NPU basic · 1 × NPU 910B · 16vCPU · 32GB` |
| 高阶 | `NPU basic · 1 × NPU 910B · 16vCPU · 64GB`（本次实测档） |

**镜像选项**（2026-12-20 Notebook 创建页）：`ubuntu22-cann9.2.1-python3.11-jupyter:v1.1.0-notebook`、`ubuntu22-cann8.5-python3.11-jupyter:v1.1.0-notebook`、`ubuntu22-cann8.5-python3.11-vllm-jupyter:v1.1.0-notebook`、`ubuntu22-cann8.5-python3.11-sglang-jupyter:v1.1.0-notebook`。

**实测环境**（选 `ubuntu22-cann8.5-python3.11-jupyter:v1.1.0-notebook`）：`npu-smi info` 显示 **910B4，HBM 32768MB（约 32GB，基线占用 ~2.9GB）**；cgroup 内存 64GB、CPU quota 16 核；Python 3.11.14、torch 2.9.0+cpu、torch_npu 2.9.0、transformers 4.57.6、modelscope 1.34.0、CANN 路径 `/usr/local/Ascend/cann-8.5.0`。**没有 NVIDIA GPU 选项**。

> **术语更正**：早期记录（2026-09-07）写“NPU 910B 64GB 档”，其中 64GB 指 **CPU cgroup 内存**，不是 HBM；HBM 实测一直是 **31.7GB（32768MB）**。Wan2.2-S2V-14B 的 `max_memory={0:'15GB','cpu':'60GB'}` 正是按这个边界设计的。

### NPU 910B4 vs CUDA GPU 对比

| 维度     | AtomGit NPU 910B4（2026-12-20 实测）                          | NVIDIA A100 | RTX 4090     |
| -------- | ------------------------------------------------------------- | ----------- | ------------ |
| 架构     | 达芬奇 Da Vinci                                               | Ampere      | Ada Lovelace |
| FP16     | 平台未给本档标称峰值；实测 1.3B DiT 30 步 3.41s/it、AICore 99% | 312 TFLOPS  | ~82 TFLOPS   |
| 显存     | **32GB HBM（32768MB，基线占用 ~2.9GB）**                      | 80GB HBM2e  | 24GB GDDR6X  |
| 显存带宽 | 未实测                                                        | 2.0 TB/s    | 1008 GB/s    |
| CUDA     | ❌ 不支持（需 CANN 转换；仓库需选昇腾适配版或自行 patch）      | ✅          | ✅           |

**对数字人 / 视频模型的影响（2026-12-20 生态复核）**：原始 CUDA 仓库在 NPU 上仍不可直接运行，但 AtomGit 昇腾生态（`https://atomgit.com/channels/ascend-ecosystem`，channel_id `6a55a84dcbe9c05bd87c4c6f`；全景页 `https://atomgit.com/ascend-model-ecosystem` 当时显示模型总数 14,000、已适配 2,700、已验证 435、Spaces 1,010）已有可检索的 NPU 适配仓。视频/数字人相关适配情况：

| 仓库 / 适配条目 | 类型 | 平台要求（README 声明） | 在免费 910B4 32GB 档的可运行性 |
| --------------- | ---- | ----------------------- | ------------------------------- |
| `gcw_coj3XaOd/Wan2.1-T2V-1.3B` | 文生视频 1.3B | 单卡 Ascend910，纯 PyTorch/diffusers，CANN≥8.0，torch 2.9.0 / torch_npu 2.9.0（无 flash_attn，走 SDPA） | ✅ **2026-12-20 实测跑通**（详见 §12） |
| `Ascend-SACT/Wan2.2` | 视频生成（TI2V-5B / T2V-A14B / I2V-A14B） | TI2V-5B 单卡 + MindIE-SD Docker 镜像；14B 需 8 卡 | TI2V-5B 有望在免费档试，**本轮未实测**；14B 免费单卡不可行 |
| `Ascend-SACT/HunyuanVideo-1.5` | 视频生成 8.3B | MindIE，README 称至少 1 卡 | **本轮未实测**，单卡 32GB 是否够用未确认 |
| `Ascend-SACT/LTX-2` | 视频生成 19B | 补丁仓上游面向 A3/CANN8.5 或 910B2C/CANN9.0 | 与免费 910B4+CANN8.5 不匹配，**未实测** |
| `Ascend-SACT/LTX-2.3-2.5-NPU` | 视频生成（LTX-2.3/2.5） | A3 四卡 | 免费档不可行 |
| 社区 LTX-Video 2B（`DR_Tony/LTX-Video`、`qionner/LTX-Video`、`fbybl/ltx-video`、`weasonlee/ltx-video`） | 视频生成 2B | 社区报告多为 2×Ascend910 或 torch2.10/CANN8.5.1；`qionner` 称 512×512×33 帧@30 步≈4.5s | **本轮未实测**，单卡 910B4 兼容性待确认 |
| `Atomgit-Ascend/Wan2.1-T2V-14B` | 文生视频 14B | MindIE，2 卡 | 免费单卡不可行 |
| `Ascend-SACT/MiniMax-H3-*` | 视频生成系列（图像/文生/首帧/参考视频） | 一般多卡 | 免费单卡未验证 |
| `Ascend-SACT/LatentSync` | 数字人唇同步 | 官方 Docker 面向 Atlas 800T A2 910B2/910B4 64G、CANN 8.1.RC1、Python 3.10.17、torch 2.5.1 / torch_npu 2.5.1 | **有官方适配但本轮未跑通/未实测**：当前 Notebook 是 CANN 8.5 + torch 2.9，且 README 权重/镜像 tar 为 LFS 指针，不是开箱即用 |

**未发现 NPU 适配的主流数字人框架**：SoulX-FlashHead、EchoMimicV3、MuseTalk、LivePortrait、SadTalker、Sonic 均未在昇腾生态检索结果中找到适配仓；`Ascend-SACT/MultiTalk` 是语音交互，不是数字人唇同步。也就是说数字人方向目前只有 `LatentSync` 一条可继续验证的线；视频生成方向适配明显更丰富，轻量档 Wan2.1-T2V-1.3B 已验证可用。

---

## 7. API 可调用模型（实测验证）

可调用模型是一份**会随平台更新变动的短名单**，与「模型库」39,454 个模型不等价 — 库中大部分权重需下载到 NPU Notebook 本地跑。**判断某个模型能否调用的唯一方法是当场 `GET /v1/models`**，下表只是某次快照：

2026-10-16 复核：8 个可调用模型。

| 模型                                 | 参数量/类型         | 用途              | 实测状态             |
| ------------------------------------ | ------------------- | ----------------- | -------------------- |
| **Qwen/Qwen3-30B-A3B**               | 30B MoE (3B active) | 文本生成          | ✅                   |
| **Qwen/Qwen3-30B-A3B-Instruct-2507** | 30B MoE             | 指令跟随          | ✅                   |
| **Qwen/Qwen3-30B-A3B-Thinking-2507** | 30B MoE             | 链式推理          | ✅                   |
| **Qwen/Qwen3-32B**                   | 32B dense           | 文本生成          | ✅                   |
| **Qwen/Qwen3-4B-Instruct-2507**      | 4B dense            | 轻量文本          | ✅                   |
| **Qwen/Qwen2.5-VL-72B**              | 72B VLM             | 图像+文本多模态   | ✅（纯文本测试通过） |
| **deepseek-ai/DeepSeek-V4-Flash**    | MoE                 | GPT-4o 级文本推理 | ✅                   |
| **zai-org/GLM-5.1**                  | Zhipu               | GLM 最新          | ✅                   |

**关键结论**：

- API 可调用模型 ≪ 模型库模型（8 vs 39,454）
- 大量 GLM-5.3-Flash、MiniMax-H3、LTX-2.5、OpenMOSS 等**模型库有但 API 不可直接调用**

> 2026-12-20 补充：MiniMax-H3 / LTX 系列虽然在 API 短名单外，但昇腾生态中已能看到对应的 NPU 适配仓（`Ascend-SACT/MiniMax-H3-*`、`Ascend-SACT/LTX-2*`），只是多为多卡/A3 级别，不能据此认为免费 910B4 单卡可跑；API 不可调用仍是事实。

- 可调用模型无一是数字人唇同步模型

| 代表模型                                 | 类型                     | 参数量 |
| ---------------------------------------- | ------------------------ | ------ |
| 智谱AI/GLM-5.3-Flash                     | 图文转文本               | 164.2B |
| 智谱AI/GLM-5.3                           | 文本生成                 | 377.8B |
| tencent_hunyuan/Hy4-preview              | 文本生成                 | 18B    |
| Qwen/Qwen3.8-27B                         | 图文转文本               | 27.8B  |
| Qwen/Qwen3.8-Flash-Next                  | 图文转文本               | 180B   |
| Atomgit-Ascend/GLM-5.3-Flash-W8A8        | 文本生成（昇腾原生量化） | 7.4B   |
| deepseek-ai/DeepSeek-V4-Flash-Vision-Exp | 图文转文本               | 83.9B  |
| Lightricks/LTX-2.5                       | 图生视频                 | —      |
| OpenMOSS/Qwen3-8B-base-mla-*             | 文本生成（MLA 架构）     | 8.2B   |
| MiniMax-AI/MiniMax-H3                    | 图文生成视频             | —      |

部分模型以 `hf_mirrors/` 前缀表示 HuggingFace 镜像，大量是昇腾 NPU 优化版（`Atomgit-Ascend/`）。

---

## 8. 竞品对比

### 国内类 HuggingFace 平台

| 平台                    | 运营方                | 定位                      |
| ----------------------- | --------------------- | ------------------------- |
| **ModelScope 魔搭**     | 阿里达摩院            | 最接近 HF 的中国版        |
| **AtomGit AI**          | 开放原子基金会 + CSDN | GitHub + HF + 算力三合一  |
| **OpenXLab**            | 上海 AI Lab           | 国际开源模型平台          |
| **Gitee AI / 模力方舟** | 开源中国              | 代码+模型双平台，信创背景 |

### 国际类 HF 平台

| 平台        | 定位                        |
| ----------- | --------------------------- |
| Replicate   | 模型推理 API 商店，按秒计费 |
| CivitAI     | SD/FLUX 文生图社区          |
| Together AI | 开源模型 API，支持微调      |
| Fal.ai      | 图片/视频模型 API           |

---

## 9. 免费额度汇总

以下在本文档范围内已记录的免费 Cloud GPU + Token API 平台：

| 平台                      | 免费 Cloud GPU           | 免费 Token API                          | 性质       |
| ------------------------- | ------------------------ | --------------------------------------- | ---------- |
| **AtomGit**               | 1000 核时/月（NPU 910B） | 200 万/月                               | 周期性刷新 |
| **Kaggle**                | 30h/周（T4/P100）        | —                                       | 周期性刷新 |
| **Google Colab**          | 有限 GPU（T4，会话限制） | —                                       | 周期性刷新 |
| **Google AI Studio**      | —                        | ~1,500 req/day                          | 周期性刷新 |
| **Groq**                  | —                        | ~14,400 req/day                         | 周期性刷新 |
| **SiliconFlow**           | —                        | 按模型各异                              | 周期性刷新 |
| **Cloudflare Workers AI** | —                        | 10K req/day                             | 周期性刷新 |
| **GitHub Models**         | —                        | 15 req/min; 150 req/day; 50K tokens/min | 速率限制   |
| **ModelScope 魔搭**       | —                        | 2000 次/天 (DeepSeek-R1 限 200)         | 周期性刷新 |

---

## 10. 评估结论

| 维度                           | 评估                                                                    |
| ------------------------------ | ----------------------------------------------------------------------- |
| **作为 Hugging Face 替代品？** | ❌ 不能替代。模型库以昇腾 NPU 优化版为主，CUDA/MPS 硬件                 |
|                                | 用不了。不可下载权重到本地 CUDA 机器直接跑。                            |
|                                | ✅ 可作为中文模型发现入口和在线体验平台（体验后再去 HF 下载 CUDA 版）。 |
| **作为免费推理 API？**         | ⚠️ 有限。可调用模型是短名单（2026-10-16 为 8 个，而非全部 39k+）：      |
|                                | - 文本生成：Qwen3-30B-A3B / Qwen3-32B / DeepSeek-V4-Flash（前沿旗舰级） |
|                                | - 图像理解：Qwen2.5-VL-72B                                              |
|                                | - 推理：Qwen3-30B-A3B-Thinking-2507（链式推理）                         |
|                                | **局限**：200 万 Token/月对大模型用量偏少，性价比不如本地小模型；       |
|                                | TTS/ASR/文生图任务类型在后台筛选中存在，但**对应模型不在当前            |
|                                | API 可调用列表内**，实际不可通过 API 使用。                             |
| **作为视频模型测试平台？**     | ✅ 有限可用。2026-12-20 单卡 910B4 32GB 实测跑通 Wan2.1-T2V-1.3B（6m07s/条，其中真正生成 127s ≈ 0.56 核时；含冷启动 1.63 核时）；Wan2.2-S2V-14B 已用自打补丁跑通。生态还有 Wan2.2 TI2V-5B、HunyuanVideo-1.5、LTX-Video 2B 等适配仓可继续验证。 |
| **作为数字人模型测试平台？**   | ⚠️ 部分可用但链路未打通：官方有 `Ascend-SACT/LatentSync`（Docker 要求 CANN 8.1 + torch 2.5.1，当前免费 Notebook 8.5 + torch 2.9，未实测跑通）；SoulX-FlashHead/Sonic/SadTalker/MuseTalk/EchoMimicV3/LivePortrait 仍未发现 NPU 适配。Spaces 中也暂无可直接点开试用的数字人/视频应用。 |
| **作为编码助手？**             | ✅ CodingPlan 可作为 Claude Code 替代品，按 5h 滚动窗口发               |
|                                | 额度，模型受限（qwen3.8/mimo/deepseek-v4-flash/GLM-5.2）。              |

---

## 11. 与我们的资源对比：哪些可替代本地小模型？（实测后修正）

基于 API 实测（可调用模型短名单），对照我们实际在用的本地模型：

| 本地能力                       | AtomGit 可替代？        | 说明                                                                |
| ------------------------------ | ----------------------- | ------------------------------------------------------------------- |
| 本地小模型（Qwen 系列 LLM/VL） | ⚠️ 理论可，但**无必要** | 本地跑免费无限制；AtomGit 200 万 Token/月偏紧且接入需额外 auth 处理 |
| ASR（Whisper 本地）            | ❌                      | ASR 任务类型存在但对应模型不在 API 列表                             |
| TTS                            | ❌                      | 同上                                                                |
| 文生图/视频                    | ⚠️ 仅 NPU Notebook 可跑适配版 | API 仍不可调 MiniMax-H3/LTX-2.5；但 Notebook 已实测 Wan2.1-T2V-1.3B 跑通，另有 Wan2.2 / HunyuanVideo-1.5 / LTX 适配仓；不是开箱即用的 API 替代 |
| 数字人唇同步                   | ⚠️ 仅有官方 LatentSync 适配仓 | 需 CANN 8.1 + torch 2.5.1 Docker 环境，免费 910B4 当前镜像未验证跑通；SoulX-FlashHead/EchoMimicV3/MuseTalk 等仍无 NPU 版 |

**最终结论（2026-12-20 更新）**：AtomGit 对我们当前 pipeline **不是直接替代品，但已从“账面额度”变成可用的免费 NPU 验证平台**：
- **可用**：1000 核时/月 NPU Notebook 已验证可跑昇腾适配的视频模型（Wan2.1-T2V-1.3B 单卡 910B4 成功；Wan2.2-S2V-14B 自打补丁成功），适合做低成本适配/验证或 GPU 排队时的备用渲染。
- **不可用/待验证**：没有可点击即用的视频或数字人 Spaces；API 短名单仍只有文本/多模态模型，没有视频/TTS/ASR/数字人；主流数字人模型除 LatentSync 外仍无 NPU 适配。
- **使用建议**：优先在 Notebook 上跑“单卡 910B4 32GB 可承载”的轻量适配仓（如 Wan2.1-T2V-1.3B、Wan2.2 TI2V-5B），注意冷启动耗时与 Notebook 连续计时；正式产线仍以本地 MLX / Kaggle / 付费 GPU 兜底为主。

---

## 12. 2026-12-20 NPU 实测记录：Wan2.1-T2V-1.3B（单卡 910B4）

**配置**：AtomGit Notebook，`NPU basic · 1 × NPU 910B · 16vCPU · 64GB`，镜像 `ubuntu22-cann8.5-python3.11-jupyter:v1.1.0-notebook`；CANN 8.5，torch 2.9.0+cpu，torch_npu 2.9.0，Python 3.11.14；实测 HBM 32768MB，空闲基线 ~2.9GB。

**模型与依赖**：
- 适配仓：`https://gitcode.com/gcw_coj3XaOd/Wan2.1-T2V-1.3B.git`（README 声明 CANN≥8.0、torch 2.9 / torch_npu 2.9，未装 flash_attn，attention 走 SDPA）。
- 权重：ModelScope `Wan-AI/Wan2.1-T2V-1.3B`，约 17.55GB（T5 10.6GB + DiT 5.68GB + VAE 0.51GB；含 `google/umt5-xxl` tokenizer），下载约 8 分钟（30–40MB/s）。
- 额外安装：`diffusers==0.35.2`、`accelerate`、`opencv-python-headless==4.11.0.86`、`imageio`、`imageio-ffmpeg`、`easydict`、`ftfy`、`dashscope`、`tqdm`，并把 `numpy==1.26.4`、`huggingface_hub==0.36.0` 固定住（默认装出的 numpy 2.x / huggingface_hub 2.x 会与 transformers 4.57.6 冲突；`opencv-python` 非 headless 缺 libGL）。

**实测命令**（关键：**不要**传 `--t5_cpu`，否则 T5 5B 在单核 CPU 上编码 512 token，实测 >9 分钟仍未完成，已中止；改为 T5 放 NPU 后成功）：

```bash
cd /opt/atomgit/Wan2.1-T2V-1.3B
source /usr/local/Ascend/ascend-toolkit/set_env.sh
export ASCEND_RT_VISIBLE_DEVICES=0
python inference.py \
  --task t2v-1.3B --size 832*480 --frame_num 41 --sample_steps 30 \
  --ckpt_dir /opt/atomgit/models/Wan-AI/Wan2___1-T2V-1___3B \
  --offload_model True --sample_shift 8 --sample_guide_scale 6 --base_seed 42 \
  --prompt "A white ceramic coffee cup on a wooden desk in a bright modern office, morning sunlight streaming through a window, soft shadows, slow camera push-in, shallow depth of field, cinematic, realistic" \
  --save_file /opt/atomgit/wan13b_832x480_41f_s30_npu.mp4
```

**结果**：
- 进程总耗时 **367s（6m07s）**；日志里程碑：12:01:12 开始构建 pipeline → 12:04:34 开始加载 T5 权重（**T5 在 CPU 上随机初始化耗时 202s**）→ 12:04:50 开始生成 → 12:06:57 存盘完成。
- 真正生成阶段 **127s**：两次 T5 prompt 编码（prompt + 负向提示词，各 pad 到 512 token）+ 30 步 diffusion（**102.6s，3.41s/it**）+ VAE 解码 + H.264 存盘。
- NPU 内存峰值 **20822MB / 32768MB（约 20.3GB）**；diffusion 阶段 AICore 利用率 99%；含 `_linalg_solve_ex` 回退 CPU 的提示但不影响出片。
- 产物：`wan13b_832x480_41f_s30_npu.mp4`，**832×480、16fps、41 帧、2.563s、H.264、450KB**；抽帧检查为木桌上白色咖啡杯、晨光斜照桌面、镜头缓推，画面连贯、无花屏（视觉质量对 1.3B 文生视频属正常可用）。
- 核时：全流程 367s × 16 核 / 3600 = **1.63 核时**；按实际生成 127s 计算约 **0.56 核时/条**（不含冷启动）。

**踩坑与给平台/适配者的反馈**：
1. **T5 在 CPU 上构造随机权重再加载 checkpoint**：`wan/text2video.py` 在构造 `T5EncoderModel` 时固定传 `device='cpu'`，导致 5B T5 在单核 CPU 上随机初始化耗时 202s（约占总耗时 55%）；建议用 `init_empty_weights`/meta device 或直接在 NPU 上构建后加载权重。
2. **`--t5_cpu` 反而极慢**：README 默认/常见命令带 `--t5_cpu`，但 512 token pad + 5B T5 在单核 CPU 上 BF16 推理 >9 分钟；910B4 32GB HBM 足够放下 T5+DiT+VAE，去掉 `--t5_cpu` 后 prompt 编码秒级完成。
3. **依赖版本未锁定**：适配仓未 pin `diffusers` / `huggingface_hub` / `numpy` / `opencv-python`，一键安装容易把 transformers 生态冲坏；建议提供 `requirements-npu.txt` 或 Docker 镜像。
4. **权重 17.55GB 需每次新会话重新拉取**（除非平台持久化 `/opt/atomgit`）；若能有预置缓存或更小模型（TI2V-5B、LTX-Video 2B）会显著降低验证成本。

**Spaces 核查（2026-12-20）**：全量扫描 `/space` API（`https://web-api.atomgit.com/aihub/api/v1/space/get_page`，当时 total=1779，抓到 1776 条），**没有可直接在线试用的数字人或视频生成 Space**。相关历史 Space 均不可用：`wuyw/CogVideoX-5B-demo`、`wuyw/CogVideoX-2B-Space`、`yuanting0926/stable-video-diffusion-img2vid-xt` 为 `startFail`；`gcw_evKYSeyA/1114`（ComfyUI 生图生视频，Ascend 910B，16c/64Gi）为 `pause`；`guoqiang9/space-VoxCPM2-NPU`（TTS）为 `noStart`；`wuyw/edge_tts_text_to_speech` 为 `sleep`。因此“先看别人做好的 Space 直接试”目前走不通，只能自己在 Notebook 里跑适配仓。
