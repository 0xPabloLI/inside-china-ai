# 计算硬件路由：MLX → MPS → Cloud GPU

> **调研日期**：2026-08-13（2026-09-06 更新：加入 MLX 本地优先级 + TTS 硬件路由；2026-12-08 更新：加入 ZeroGPU 短任务档与实测，见 §0 与「Hugging Face ZeroGPU 详细分析」；2026-12-17 更新：补记 SpiderAI / SpiderPool，无免费额度；2026-12-18 更新：SpiderAI 已充值，可用 RTX 5090 32GB，列为付费兜底；2026-12-23 更新：Lightning AI 账号被封/CLI 410，从路由与 fallback 列表移除；HF ZeroGPU 官方 CosyVoice3 Space 实测可用并接入 TTS fallback 链）
> **下游票**：#1828
> **目标**：为 M2 Pro 32GB 上的 AI 推理（TTS、数字人、视频生成）选择成本最低的硬件路径
> **核心结论**：**MLX 本地优先**（免费 + 最快）→ MPS 本地备选 → **ZeroGPU 当日短任务**（≤60s，5 min/天，过期作废）→ Kaggle 免费 GPU（批量/长任务）→ Modal/AutoDL 付费（SpiderAI 仅作付费兜底）。绝不在未试本地/Kaggle 的情况下直接用付费云 GPU；ZeroGPU 只用于短任务，不替代 Kaggle 的 30h/周。

---

## 0. 硬件路由优先级（决策树）

```
模型需要推理？
├─ 1. MLX 原生？ → 本地 MLX（免费，最快）✅ 首选
│   ├─ TTS: CosyVoice3-MLX (RTF 0.64x), F5-TTS-MLX (RTF 1.78x)
│   ├─ LLM: mlx-lm 社区模型
│   └─ VLM: mlx-vlm (Qwen3-VL 等)
├─ 2. MPS 可用？ → 本地 MPS（免费，可能慢）
│   ├─ TTS: Qwen3-TTS (RTF 2x), IndexTTS (RTF 4x), Spark-TTS (RTF 10x)
│   └─ 数字人: Hallo2 256px, LatentSync 1.5
├─ 3. 单条 ≤60s 的短任务？ → HF ZeroGPU（Free 5 min/天，**24h 后重置**，当日先用掉）
│   ├─ 4s 图生视频（Wan2.2 Space，832×480）
│   ├─ 模型烟测 / 单图超分 / 单条 TTS 试听
│   └─ 注意：默认 60s GPU/次；第三方 Space，接口和可用性不保证
├─ 4. Kaggle 免费 GPU？ → T4/P100 16GB（30h/周免费，批量/长任务）
│   ├─ 数字人: EchoMimicV3, LatentSync 1.5
│   └─ Wan2.1: InfiniteTalk (FSDP 双 T4)
├─ 5. Modal/AutoDL 付费？ → 按需租用
│   ├─ Modal T4 ($30/月包干) → L4 → A100
│   ├─ AutoDL RTX 4090 (¥1.88/h) → A800 (¥4.98/h)
│   └─ 付费兜底: SpiderAI RTX 5090 32GB ($0.60/GPU/h, USDT 余额；仅当前面都不可用)
└─ 6. 不可跑（需 CUDA 12+ / >80GB VRAM）
    └─ AutoDL A800-80GB 或 Colab Pro+ A100
```

### TTS 硬件路由（2026-09-06 实测）

| 引擎                 | 最优硬件     | RTF            | 成本    | 许可       | 来源                                     |
| -------------------- | ------------ | -------------- | ------- | ---------- | ---------------------------------------- |
| **CosyVoice3-MLX**   | **MLX 本地** | **0.64-0.87x** | 免费    | Apache-2.0 | `voice-cloning-solutions-m2-pro.md` §8.8 |
| F5-TTS-MLX           | MLX 本地     | 1.78x          | 免费    | CC-BY-NC   | `voice-cloning-solutions-m2-pro.md` §8.8 |
| Qwen3-TTS            | MPS 本地     | ~2x            | 免费    | Apache-2.0 | MLX 版待测                               |
| CosyVoice3 (PyTorch) | Modal A100   | ~1x            | $2.10/h | Apache-2.0 | 已不如 MLX 本地版                        |
| VoxCPM2              | Modal A100   | 0.33x          | $2.10/h | Apache-2.0 | MLX 版不兼容                             |

> **规则**：TTS 优先 MLX 本地。仅当模型无 MLX 移植且 MPS 不可用/太慢时，才走远程：单条 ≤60s 的试听先 ZeroGPU（5 min/天，24h 重置），批量/长音频走 Kaggle → Modal。
> **管线实际引擎链**（与上表不同：按 emotion 保真度而非成本排序）见 ADR-0019。
> **MLX 模型发现**：搜 `mlx-community` HuggingFace（见 `model-sources-reference.md` §1.2）。`mlx-audio` / `mlx-audio-plus` 库支持 cosyvoice3/qwen3/voxcpm/indextts/spark/bark/kokoro/chatterbox 等模型。

### 交叉引用

- **模型搜索来源**：`docs/research/model-sources-reference.md` — GitHub/HuggingFace/ModelScope 搜索方法，MLX 模型搜 `mlx-community`
- **TTS 引擎选型**：`docs/research/voice-cloning-solutions-m2-pro.md` §8.8 — 8 引擎对比 + MLX 审计表
- **数字人模型**：`docs/research/digital-human-solutions-m2-pro.md` — M2 Pro 可跑模型清单
- **NPU 方案**：`docs/research/atomgit-ai-platform-research.md` — 昇腾 910B NPU（非 GPU，CUDA 模型不可跑）

---

## 1. 本地设备现状

| 设备               | GPU                          | 显存          | CUDA                    | 能跑模型                                                                                       |
| ------------------ | ---------------------------- | ------------- | ----------------------- | ---------------------------------------------------------------------------------------------- |
| MacBook Pro M2 Pro | Apple M2 Pro (**MLX + MPS**) | 32GB 统一内存 | ❌ 无 CUDA              | **MLX**: F5-TTS, CosyVoice3, Qwen3-TTS, mlx-lm, mlx-vlm; **MPS**: Hallo2 256px, LatentSync 1.5 |
| Windows PC         | NVIDIA GTX 1080              | 8GB GDDR5X    | ✅ CUDA 11.x (算力 6.1) | LatentSync 1.5, HeyGem Lite, SadTalker, Wav2Lip                                                |

> **M2 Pro MLX 是本地最优路径**：MLX 原生加速，TTS RTF 0.64-1.78x（比实时快或接近），LLM 推理也首选 mlx-lm。详见 §0 硬件路由优先级。
> GTX 1080 是 2016 年 Pascal 架构，支持 CUDA 11.x 但不支持 CUDA 12.x。大多数数字人模型要求 CUDA 12.1+，需要检查兼容性。
> **两台设备都无法运行高质量数字人模型**（Sonic 12GB, LatentSync 1.6 18GB, Hallo2 20GB+ 等）——这些走 §2 Kaggle 或 §3 付费云 GPU。

---

## 2. 免费 GPU 服务（推荐：先薅羊毛）

### 2.1 智星云 ⭐⭐⭐ 国产最低价（含 NVLink）

智星云是**非免费平台**，但 RTX 4090 价格全国最低。RTX 4090 24GB 仅 ¥1.65/h，低于 AutoDL 的 ¥1.98/h。RTX 3090 仅 ¥1.10/h，与 AutoDL RTX 3090 (¥1.32/h) 相比便宜约 17%。适合**数字人 pipeline 训练/推理的高性能场景**，支持 NVLink 8 卡互联，适合大模型 TP 并行。

| 维度       | 智星云      | AutoDL | 差距           |
| ---------- | ----------- | ------ | -------------- |
| RTX 4090/h | ¥1.65       | ¥1.98  | 智星云便宜 17% |
| RTX 3090/h | ¥1.10       | ¥1.32  | 智星云便宜 17% |
| NVLink 8卡 | ✅ 原生支持 | ❌ 无  | 智星云唯一优势 |
| 自定义镜像 | ✅ 持久保存 | ✅     | 持平           |
| 学生折扣   | 有          | 有     | 持平           |
| 规模       | 8万+ 用户   | 更大   | AutoDL 略胜    |

### 2.2 Google Colab

| 项目         | 详情                               |
| ------------ | ---------------------------------- |
| **网址**     | https://colab.research.google.com/ |
| **注册**     | Google 账号即可，无需额外注册      |
| **免费 GPU** | T4 16GB                            |
| **免费时长** | 不固定，约 12h/天，随时可能断连    |
| **限制**     | 长时间不操作会回收；免费层无 A100  |

| 层级 | 价格   | GPU       | 显存     | 说明                         |
| ---- | ------ | --------- | -------- | ---------------------------- |
| Free | $0     | T4        | 16GB     | 随时断连，~12h/天            |
| Pro  | $10/月 | T4 + P100 | 16GB     | 更多时长，不超 16GB          |
| Pro+ | $50/月 | A100      | **40GB** | 优先排队，唯一超 16GB 的选项 |

> **注意**：Colab Pro ($10/月) 和 Google One AI Premium / Gemini Advanced ($20/月) 是**不同产品**。Gemini Advanced 不包含 Colab Pro+，要超过 16GB VRAM 必须订阅 Colab Pro+ ($50/月)。

### 2.3 Kaggle ⭐⭐⭐ 最推荐（周期性刷新）

| 项目         | 详情                                                             |
| ------------ | ---------------------------------------------------------------- |
| **网址**     | https://www.kaggle.com/                                          |
| **注册**     | Google 账号 + 手机号验证                                         |
| **免费 GPU** | T4 ×2 (16GB×2), P100 16GB                                        |
| **免费时长** | **30h/周**（每周刷新，长期可用）                                 |
| **限制**     | 单次 Notebook 最长 12h；**无付费升级选项**，30h/周是硬上限       |
| **自动化**   | 有官方 API/CLI（`pip install kaggle`），可编程创建/推送 Notebook |
| **当前状态** | ✅ 已配置（CLI v2.2.4 + kaggle.json），全链路验证通过            |

### 2.3b HuggingFace LFS 文件下载策略（Kaggle 专属）

> **核心结论**：Kaggle 环境下，**LFS 大文件必须用 `curl -L` 下载，小文件用 `hf_hub_download`（设 `HF_HUB_DISABLE_XET=1`）**。这是唯一可靠方案（2026-08-26 验证，EchoMimicV3 + InfiniteTalk 双案例）。

**问题根因**：`huggingface_hub` 1.x 默认使用 Xet 协议（HTTP/2 并行分块下载）传输 LFS 文件。该协议在 Kaggle 网络中挂起，返回 0B 文件不报错。`hf download` CLI、`hf_hub_download()`、`snapshot_download()`、`requests.get()` 全部受影响。`curl -L` 走 HTTP/1.1 + keepalive 不受影响。

**LFS 大文件下载（.safetensors, .pth, .bin）**：

```python
url = f"https://huggingface.co/{repo_id}/resolve/main/{filename}"
subprocess.run(["curl", "-L", "--max-time", "3600", "-o", dest_path, url], check=True)
if os.path.getsize(dest_path) == 0:
    raise RuntimeError(f"0B file: {dest_path}")
```

**小文件 / Tokenizer 下载**：

```python
os.environ["HF_HUB_DISABLE_XET"] = "1"        # 必须在 import 前设
os.environ.pop("HF_HUB_ENABLE_HF_TRANSFER", None)  # 不要设为 0，要 pop 掉
from huggingface_hub import hf_hub_download
cached = hf_hub_download(repo_id=repo_id, filename=filename, cache_dir="/kaggle/working/hf_cache")
shutil.copy2(os.path.realpath(cached), dest_path)  # 不要用 move，跨文件系统会失败
```

**Kaggle CLI `--dir-mode` 陷阱**：`kaggle datasets version/create` 默认 `--dir-mode=skip`，会**静默跳过所有子目录**。必须加 `--dir-mode zip`。另外 CLI 在某些错误下 `returncode == 0` 但实际失败（如 "Please upload at least one file"），必须检查 stdout 内容。

**Colab 上的 WebSocket 超时**：Colab 没有下载问题，但 `subprocess.run(capture_output=True)` 会吞掉所有 stdout → WebSocket 无数据 → idle timeout → 连接断开。必须用 `Popen` 实时输出 + `sys.stdout.flush()`。

**ModelScope 备选源**：部分模型在 ModelScope 有镜像，Kaggle 可直连：

```bash
curl -L -o pytorch_model.bin "https://modelscope.cn/models/{repo_id}/resolve/master/pytorch_model.bin"
```

**快速检查清单**：

- LFS 文件用 `curl -L`？小文件用 `hf_hub_download`？
- `HF_HUB_DISABLE_XET=1` 在 import 前设置？`HF_HUB_ENABLE_HF_TRANSFER` 已 pop？
- 下载后验证文件大小 > 0？
- Kaggle: `kaggle datasets version/create` 加了 `--dir-mode zip`？检查 stdout 而非仅看 returncode？
- Colab: subprocess 用 `Popen` + `sys.stdout.flush()`？通过 Clash Verge 代理？它的 mixed-port 自 2026-11-01 起是随机的（`enable_random_port: true`），固定值只剩 HTTP `7899` / SOCKS `7898`，或 `HTTPS_PROXY=$(npm run -s proxy:url)` 取当次端口。

**失败版本历史**（InfiniteTalk Dataset Creator）：

| 版本  | 方法                                        | 结果        | 根因                                        |
| ----- | ------------------------------------------- | ----------- | ------------------------------------------- |
| v2-v3 | `hf download` CLI                           | 0B          | Xet 协议在 Kaggle 上挂起                    |
| v4-v5 | `hf_hub_download()`                         | 0B / ERROR  | HF cache blob 0B (Xet) + symlink 跨文件系统 |
| v6    | `requests.get()`                            | 0B          | CDN 返回空 body                             |
| v7    | `curl -L` (LFS) + `hf_hub_download` (small) | ✅ 下载成功 | curl 走 HTTP/1.1 不受 Xet 影响              |
| v8    | v7 + `--dir-mode zip`                       | ✅ 上传成功 | 修复 CLI 默认跳过子目录                     |

> 参考实现：`scripts/kaggle/infinitetalk-dataset/create_dataset_kernel.py`（v8）

### 2.4 轮流使用策略

| 时间                | 平台            | GPU           | 能跑模型                                      |
| ------------------- | --------------- | ------------- | --------------------------------------------- |
| 主力（自动化）      | Kaggle P100/T4  | 16GB          | EchoMimicV3, Sonic, V-Express, LatentSync 1.5 |
| Kaggle 30h 用完     | Colab T4        | 16GB          | 交互式调试、快速验证                          |
| 需要大显存（>16GB） | AutoDL RTX 4090 | 24GB          | LatentSync 1.6, Hallo2（¥1.88/h）             |
| 需要 A100 40GB+     | Colab Pro+      | 40GB          | Hallo2/3（$50/月）                            |
| 需要长期高频        | AutoDL 付费     | RTX 4090 24GB | 全部 24GB 以下                                |

---

## 3. 付费云 GPU 租用

### 3.1 AutoDL（国内，最便宜）

| 项目     | 详情                               |
| -------- | ---------------------------------- |
| **公司** | 视拓云（南京）科技有限公司（中国） |
| **网址** | https://www.autodl.com/            |
| **支付** | 支付宝/微信                        |
| **计费** | 按分钟，不需预付                   |

**GPU 价格**：

| GPU        | 显存 | 价格    | 能跑模型              |
| ---------- | ---- | ------- | --------------------- |
| RTX 2080Ti | 11GB | ¥0.88/h | SadTalker             |
| RTX A4000  | 16GB | ¥0.92/h | EchoMimic V2          |
| RTX 3080Ti | 12GB | ¥0.98/h | Sonic, PersonaLive    |
| RTX 3090   | 24GB | ¥1.32/h | 24GB 以下全部         |
| RTX 4090   | 24GB | ¥1.88/h | 24GB 以下全部（更快） |
| RTX 5090   | 32GB | ¥2.78/h | 32GB 以下             |
| A800-80GB  | 80GB | ¥4.98/h | 全部含 Hallo3         |
| H800 80GB  | 80GB | ¥8.88/h | 全部                  |

### 3.2 AutoDL vs 智星云 vs Vast.ai vs RunPod（国内+海外付费 GPU 横评）

> **价格从低到高**：AutoDL RTX 4090（¥1.98）< Vast.ai P2P（~~¥2.5）< RunPod（~~¥4.9）。
> **智星云（未详细测试）** 标称 ¥1.65/h RTX 4090，低于 AutoDL，但规模较小（8万用户）。

| 平台          | GPU           | 价格               | 备注                             |
| ------------- | ------------- | ------------------ | -------------------------------- |
| Vast.ai (P2P) | RTX 3090 24GB | ~~$0.20/h (~~¥1.4) | 全球最低价，P2P 节点不稳定       |
| Vast.ai       | RTX 4090 24GB | ~~$0.35/h (~~¥2.5) | 无实名认证、全球多节点           |
| RunPod        | RTX 3090 24GB | $0.50/h (~¥3.5)    | 稳定，Docker 预装                |
| RunPod        | RTX 4090 24GB | $0.69/h (~¥4.9)    | 有 Serverless 模板、社区模板丰富 |
| RunPod        | A100 80GB     | $1.39/h (~¥10)     |                                  |
| RunPod        | H100 80GB     | $2.89/h (~¥20)     |                                  |

> 📌 **价格从低到高**：AutoDL RTX 4090（¥1.88）< Vast.ai RTX 4090（~~¥2.5）< RunPod RTX 4090（~~¥4.9）。AutoDL 是三者中最便宜的。
>
> **Vast.ai 比 AutoDL 贵的价值**：
>
> - **无需实名认证**：AutoDL 需要手机号+支付宝实名，Vast.ai 只需邮箱
> - **全球节点选择**：美/欧/亚/中东可选，适合海外部署和对延迟敏感场景
> - **灵活配置**：可定制 GPU 数量、CPU、内存、磁盘，AutoDL 是套餐制
> - **按秒计费**：比 AutoDL 按分钟更精细，短任务更便宜
> - **零排队**：AutoDL 热门机型（4090/5090）经常无货，Vast.ai 供应充足
> - **风险**：P2P 市场机器随时可能被房东回收，不适合长训练，适合临时跑推理
>
> **RunPod 的不可替代价值**（比前两者都贵）：
>
> - **Serverless 部署**：模型封装为 auto-scaling API，按请求计费，缩容到零不花钱
> - **社区模板丰富**：一键部署 SD/ComfyUI/数字人等热门应用，Docker 顶装省心
> - **适合场景**：把模型封装成 API 对外服务、海外用户低延迟访问、不想运维环境
>
> **对数字人调研来说**：纯跑训练/推理首选 AutoDL（最便宜+货源足）；需要匿名/海外节点临时跑推理选 Vast.ai；需要把模型做成 Serverless API 对外服务选 RunPod。

### 3.3 显存不够时的选择（按需求选 GPU）

| 需求                               | 推荐                   | 价格    |
| ---------------------------------- | ---------------------- | ------- |
| ≤12GB（Sonic, EchoMimic）          | AutoDL RTX 3080Ti 12GB | ¥0.98/h |
| ≤16GB（LatentSync 1.5, V-Express） | Kaggle T4 16GB（免费） | ¥0      |
| ≤24GB（LatentSync 1.6, Hallo2）    | AutoDL RTX 4090 24GB   | ¥1.88/h |
| ≤32GB（Hallo2 大分辨率）           | AutoDL RTX 5090 32GB   | ¥2.78/h |
| ≤48GB（JoyVASA）                   | AutoDL PRO 6000 48GB   | ¥5.98/h |
| ≤80GB（Hallo3）                    | AutoDL A800-80GB       | ¥4.98/h |

### 3.4 成本估算（按每月 4 个视频，每个推理 20 分钟）

| 方案                        | 月成本 | 说明                          |
| --------------------------- | ------ | ----------------------------- |
| 免费（Kaggle + Colab 轮换） | ¥0     | Kaggle 30h/周 + Colab ~12h/天 |
| AutoDL RTX 4090             | ¥2.5   | 4 × 20min × ¥1.88/h           |
| Vast.ai RTX 3090            | ¥1.9   | 4 × 20min × $0.20/h           |
| D-ID API                    | ¥6.8   | 4 × 30s ≈ 2min × ¥3.4/min     |
| HeyGen API                  | ¥14    | 4 × 30s ≈ 2min × ¥7/min       |

> 云 GPU 比 API 便宜 3-7 倍，且完全可控。

---

## 4. GPU 硬件澄清

### 4.1 T4/L4/A100 都是 NVIDIA GPU

Lightning AI / Colab / Kaggle 提供的 T4、L4、P100、A100 等**都是 NVIDIA 产品**，不是 Google 自研芯片。

| GPU  | 厂商   | 架构   | 年份 | CUDA    | 在哪些平台                   |
| ---- | ------ | ------ | ---- | ------- | ---------------------------- |
| T4   | NVIDIA | Turing | 2018 | ✅ 7.5+ | Colab, Kaggle, Lightning AI  |
| L4   | NVIDIA | Ada    | 2023 | ✅ 8.9+ | Lightning AI                 |
| P100 | NVIDIA | Pascal | 2016 | ✅ 6.0+ | Kaggle, Colab Pro            |
| A100 | NVIDIA | Ampere | 2020 | ✅ 11+  | Lightning AI, RunPod, AutoDL |
| H100 | NVIDIA | Hopper | 2022 | ✅ 12+  | RunPod, Lightning AI         |

Google TPU 是完全不同的芯片（专为 TensorFlow/JAX 设计，不支持 CUDA），Colab/Kaggle 免费层提供的是 NVIDIA GPU，不是 TPU。

### 4.2 GTX 1080 限制

GTX 1080 是 2016 年 Pascal 架构（算力 6.1），8GB GDDR5X：

- ✅ 支持 CUDA 11.x
- ❌ 不支持 CUDA 12.x（大部分新模型需要 12.1+）
- ❌ 不支持 bf16
- ❌ 8GB 显存跑不了 12GB+ 模型

---

## 5. DGX Spark

| 项目         | 详情                           |
| ------------ | ------------------------------ |
| **芯片**     | GB10 Grace Blackwell Superchip |
| **统一内存** | 128GB LPDDR5x                  |
| **算力**     | ~1 PFLOPS (FP4)                |
| **功耗**     | ~150W                          |
| **价格**     | $3,999 (~¥28,000)              |
| **OS**       | Ubuntu 22.04 (NVIDIA DGX OS)   |
| **CUDA**     | ✅ 完整支持                    |

**定位**：本地 AI 开发工作站，适合跑 LLM 推理（DeepSeek 70B、Llama 70B）、LoRA 微调、数字人模型推理。

**优势**：128GB 统一内存能装下所有模型权重（含 Hallo3 80GB），150W 低功耗可放桌面。

**劣势**：LPDDR5x 带宽 273GB/s，推理速度比 RTX 4090（1008GB/s）慢 2-3x。¥28,000 价格高。无二手市场（2025年3月才发布）。

**中国制裁背景**：DGX Spark 的 GB10 芯片算力低于美国出口管制阈值，可在中国合法销售。不是"为绕过制裁而设计"——它本身就在管制线以下。

---

## 6. 本地 GPU 选购参考（验证效果后再考虑）

### 6.1 淘宝/闲鱼 GPU 价格（2026-08-13 实测搜索）

**RTX 3090 24GB**（2022年1月停产，无全新库存）：

| 渠道       | 类型      | 价格         | 质保       | 风险       |
| ---------- | --------- | ------------ | ---------- | ---------- |
| 淘宝低价   | 魔改/翻新 | ¥1,700-2,700 | 店铺三包   | ⚠️ 高风险  |
| 淘宝正规   | 品牌卡    | ¥2,000-2,700 | 店铺三包   | 可能是翻新 |
| 闲鱼       | 品牌二手  | ¥7,000-8,000 | 无         | 看卖家信用 |
| 闲鱼验货宝 | 品牌二手  | ¥7,400-7,900 | 验货宝验机 | ⭐ 推荐    |

**RTX 4090 24GB**：

| 渠道     | 类型        | 价格         |
| -------- | ----------- | ------------ |
| 淘宝拆机 | 七彩虹/华硕 | ¥4,400-4,500 |
| 淘宝全新 | 公版        | ¥8,800-8,900 |
| 闲鱼     | 微星魔龙    | ¥17,800      |

### 6.2 GTX 1080 机器升级检查清单

如果要换 GPU（比如 3090 24GB）：

1. **电源**：GTX 1080 功耗 180W → 3090 功耗 350W，需要 **750W+ 电源**
2. **机箱**：3090 三风扇卡长约 30-33cm，需要大机箱
3. **供电接口**：1080 用 1×8pin → 3090 用 2×8pin
4. **PCIe 插槽**：兼容（都是 PCIe ×16）
5. **CUDA 兼容**：3090 支持 CUDA 12.x，解决 1080 的 CUDA 版本问题

### 6.3 二手 GPU 检测方法

| 检测项       | 工具               | 判断标准             |
| ------------ | ------------------ | -------------------- |
| GPU 核心健康 | GPU-Z              | 参数正常             |
| 显存测试     | MATS/MOD2SU        | 无 ECC 错误          |
| 烤机测试     | FurMark 30min      | 温度 <85°C，不花屏   |
| 3D 压力测试  | 3DMark Stress Test | 通过率 >97%          |
| 矿卡特征     | 肉眼               | PCB 发黄、散热垫干裂 |
| SN 码查询    | 品牌官网           | 保修状态、出厂日期   |

---

## 7. 推荐行动路径

1. ✅ **注册 Lightning AI + Kaggle + Colab**（免费）
2. ✅ 在 Lightning AI 上部署 LatentSync 1.6 / Hallo2（CUDA 原生，无需 patch）
3. ✅ 验证效果是否达标
4. 如效果好 → 继续用免费额度 + AutoDL 付费补充
5. 如需长期高频使用 → 闲鱼买 3090 品牌卡（验货宝）
6. 如需跑 Hallo3 → Lightning AI A100 80GB 免费额度（5h）或 AutoDL A800（¥4.98/h）

---

## Design Decisions & References

- **先薅羊毛策略**：Kaggle 30h/周（周期性刷新）是主力；Colab T4 做补充；Lightning AI 免费额度一次性用完就没了，留给需要大显存（L4 24GB）的模型。加起来每月可跑 120+ 小时推理。
- **AutoDL 为国内首选**：中国公司，按分钟计费，支付宝支付，国内访问快，有现成镜像。
- **T4/L4 CUDA 兼容澄清**：T4/L4/A100/H100 都是 NVIDIA GPU，完整 CUDA 支持。Google TPU 是不同产品，不支持 CUDA，Colab/Kaggle 提供的是 NVIDIA GPU 不是 TPU。
- **GTX 1080 纠正**：之前文档误写为 RTX 4060 8GB，实际是 GTX 1080 8GB（Pascal 架构，2016年）。1080 支持 CUDA 11.x 但不支持 12.x，大多数新数字人模型需要 CUDA 12.1+。
- **3090 淘宝低价卡风险**：¥1,700-2,700 的"全新 3090"几乎都是魔改卡（笔记本核心魔改）或矿卡翻新。正规品牌卡在闲鱼 ¥7,000-8,000，选验货宝标签。
- **DGX Spark 定位**：适合本地 LLM 推理（DeepSeek/Llama 70B），128GB 统一内存覆盖所有数字人模型。但 ¥28,000 成本高，免费云 GPU 验证效果后再决定。
- **相关文档**：`docs/research/digital-human-solutions-m2-pro.md`（数字人模型完整评估），`docs/research/tailscale-remote-gpu-setup.md`（GPU 机器远程部署）

## 双 T4 多 GPU 可行性分析（2026-08-18 新增）

> Kaggle 免费提供双 T4（每张 15GB），但两张卡的显存**不能自动合并**。以下分析哪些待测模型可以通过多 GPU 技术利用双卡超过单卡 15GB 限制。

### 多 GPU 技术方案对比

| 方案                                  | 原理                                             | 适合推理？                     | 通信开销   | 实现难度 |
| ------------------------------------- | ------------------------------------------------ | ------------------------------ | ---------- | -------- |
| **DataParallel**                      | 每卡跑完整模型的不同 batch                       | ❌ 推理只有 1 个 batch，无意义 | 低         | 低       |
| **device_map="balanced"** (diffusers) | 不同组件放不同卡（text_encoder→GPU0, UNet→GPU1） | ✅ 适合 pipeline 模型          | 中         | 低       |
| **Tensor Parallelism**                | 把每层权重拆到不同卡                             | ✅ 适合大模型                  | 高（PCIe） | 高       |
| **Pipeline Parallelism**              | 不同层放不同卡                                   | ✅ 适合深模型                  | 中         | 中       |
| **FSDP**                              | 分片模型参数                                     | ✅ 适合大模型训练+推理         | 中         | 中       |

### 各待测模型双 T4 可行性

| 模型                    | 基座                    | 多 GPU 支持                                                    | 双 T4 可行？  | 原因                                                                |
| ----------------------- | ----------------------- | -------------------------------------------------------------- | ------------- | ------------------------------------------------------------------- |
| **InfiniteTalk**        | Wan2.1 14B              | ✅ **官方支持** `torchrun --nproc_per_node=8` + FSDP + Ulysses | ✅ **可行！** | 官方有多 GPU 推理命令，FSDP 可分片 14B 参数到双卡                   |
| **MultiTalk INT8**      | Wan2.1 14B              | ✅ 同 InfiniteTalk 架构                                        | ✅ **可能**   | `--quant int8` + FSDP，14B INT8 ~7GB/卡，双卡绰绰有余               |
| **EchoMimicV3**         | Wan2.1 (1.3B)           | ⚠️ diffusers pipeline 可能支持 device_map                      | ✅ 可能       | 1.3B 很小，单卡 + offload 已可跑；device_map 可进一步优化           |
| **LongCat GPU**         | LongCat-Video 13.6B DiT | ❌ **多 GPU 有 bug**                                           | ❌ **不可行** | 官方有多 GPU 命令但实际 NCCL 死锁，只能单卡。INT8 后 ~15GB 单卡勉强 |
| **LatentSync 1.6**      | SD UNet + VAE           | ⚠️ diffusers 支持 device_map                                   | ⚠️ **困难**   | OOM 在 VAE 解码，VAE 是单组件难以拆分到双卡                         |
| **LatentSync 1.5**      | SD UNet + VAE           | ⚠️ 同上                                                        | ✅ 可行       | 仅需 8GB，T4 单卡足够，不需要多 GPU                                 |
| **Sonic**               | SVD UNet                | ❌ 无多 GPU 支持                                               | ❌ 不可行     | 官方仅支持单卡，ComfyUI 不支持多 GPU 推理                           |
| **Hallo3**              | CogVideo DiT            | ⚠️ 可能支持 FSDP                                               | ❓ 未知       | Transformer 骨干理论上适合 tensor parallelism，但官方未实现         |
| **Hallo (v1/v2/v4)**    | 分层扩散                | ⚠️ 多 GPU 训练有，推理未确认                                   | ❓ 未知       | 训练脚本有 `finetune_multi_gpus_s1.sh`，但推理是单 GPU              |
| **Hallo-Live**          | 扩散实时                | ❓ 未知                                                        | ❓ 未知       | 实时版本，可能单卡优化                                              |
| **EMO**                 | SD + Audio2Video        | ❓ 未知                                                        | ❓ 未知       | 官方未公开 weights，无法测试                                        |
| **PersonaLive**         | SD1.5                   | ❓ 未知                                                        | ❓ 未知       | 12GB VRAM，T4 单卡足够，不需要多 GPU                                |
| **DICE-Talk**           | 扩散+情感解耦           | ❓ 未知                                                        | ❌ 不太可能   | 20GB+ VRAM 需求，T4 x2 无法合并显存                                 |
| **V-Express**           | SD 1.5                  | ❓ 未知                                                        | ✅ 可行       | ~12GB，T4 单卡足够                                                  |
| **JoyVASA**             | 扩散+解耦               | ❓ 未知                                                        | ❌ 不太可能   | A100 级别需求                                                       |
| **EchoMimic V2**        | SD + 关键点             | ❓ 未知                                                        | ✅ 可行       | ~16GB，T4 单卡可能够                                                |
| **AniPortrait**         | SD + 关键点             | ❓ 未知                                                        | ✅ 可行       | ~12GB，T4 单卡足够                                                  |
| **DreamTalk**           | 扩散                    | ❓ 未知                                                        | ✅ 可行       | VRAM 未标注，扩散模型通常 T4 可跑                                   |
| **Wan2GP InfiniteTalk** | Wan2.1 (优化)           | ❌ **不支持**                                                  | ❌ 不可行     | GitHub Issue #580 明确说 multi GPU 不支持                           |

### 结论

**只有 InfiniteTalk / MultiTalk 系列可以在双 T4 上有效利用多 GPU 超过单卡限制**——因为它们官方支持 `torchrun` + FSDP 多 GPU 推理。其他模型要么没有多 GPU 支持，要么 OOM 发生在难以拆分的单组件（VAE）上。

对于 **LatentSync 1.6**，虽然 diffusers 理论上支持 `device_map="balanced"` 把 UNet 和 VAE 放到不同卡上，但 LatentSync 的 OOM 发生在 VAE 的单个 down_block 运算中（需要 2GB 连续显存），这种单组件内部无法通过 device_map 拆分。需要 tensor parallelism 才能拆分 VAE 内部，但这需要修改 diffusers 源码。

**推荐方案**：对于需要 >15GB 显存的模型，直接使用 L4 (22.5GB) 或 RTX 4090 (24GB) 单卡，比折腾双 T4 更实际。

---

## Kaggle vs Colab 平台对比（2026-08-18 新增）

### 为什么 Kaggle 限制少而 Colab 限制多？

| 维度             | Kaggle                | Colab                              |
| ---------------- | --------------------- | ---------------------------------- |
| **GPU 时间**     | 30h/周（稳定刷新）    | 不固定（"fluctuates over time"）   |
| **冷却期**       | ❌ 无                 | ✅ 有（免费版几小时到几天）        |
| **空闲断开**     | 无限制                | ~90min（免费版）                   |
| **最大运行时间** | 12h/session           | 12h（免费）/ 24h（Pro）            |
| **GPU 型号**     | P100 或 T4×2（可选）  | T4（不保证型号）                   |
| **显存**         | P100 16GB / T4 15GB×2 | T4 15GB（共享）                    |
| **同时实例**     | 1 个 kernel           | 2 个 notebook（免费）              |
| **资源保证**     | ✅ 相对稳定           | ❌ "not guaranteed, not unlimited" |

**为什么差异？**

1. **用户基数和滥用**：Colab 用户远多于 Kaggle（Colab 是 Google 主推的通用 ML 平台，Kaggle 主要面向数据科学竞赛）。Colab FAQ 明确说"access to expensive resources like GPUs is heavily restricted"以防止滥用。Reddit 报告 Colab 冷却期"从几小时延长到几天甚至几周"。

2. **资源调度策略不同**：Kaggle 采用**固定配额制**（30h/周），用完就等下周，简单透明。Colab 采用**动态限制**——Google 不公布具体限制，"overall usage limits as well as idle timeout periods, maximum VM lifetime, GPU types available, and other factors vary over time"。

3. **商业模型**：Colab 有明确的付费升级路径（Pro $9.99 → Pro+ $49.99），免费版的限制是为了推动付费。Kaggle 没有付费层（Google 通过 Kaggle 间接获利于竞赛生态和数据集平台）。

4. **Kaggle 双卡 T4 是真正的优势**：Kaggle 手机验证账号即可获得 T4×2，而 Colab 免费版只能获得单 T4，且不保证。

### 不同 GPU 对你的实际区别

| GPU                   | VRAM    | bf16 | FP8 | Tensor Core | 能跑的模型                                           |
| --------------------- | ------- | ---- | --- | ----------- | ---------------------------------------------------- |
| **P100** (Kaggle)     | 16GB    | ❌   | ❌  | ❌          | EchoMimicV3 ✅ / LatentSync 1.6 ❌ / InfiniteTalk ⚠️ |
| **T4** (Colab/Kaggle) | 15GB    | ❌   | ❌  | ✅          | 同 P100，Tensor Core 加速但 VRAM 少 1GB              |
| **L4** (Colab Pro)    | 22.5GB  | ✅   | ✅  | ✅          | + LatentSync 1.6 ✅ / LongCat GPU bf16 ✅            |
| **A100** (Colab Pro+) | 40/80GB | ✅   | ❌  | ✅          | + Hallo3 ✅ / LTX-2.3 22B ✅                         |
| **RTX 4090** (AutoDL) | 24GB    | ✅   | ❌  | ✅          | 同 L4 级别，VRAM 多 1.5GB                            |
| **A800** (AutoDL)     | 80GB    | ✅   | ❌  | ✅          | 同 A100 80GB                                         |

**bf16 的实际影响**：P100/T4 不支持 bf16 只能用 float16。大多数模型（EchoMimicV3、LatentSync）训练时用 bf16，推理时转 float16 可能轻微质量损失但不影响功能。Wan2.1 系列模型官方推荐 bf16，T4/P100 跑 float16 可能出现 NaN 或需要额外 patch。

---

## Colab Pro $9.99 vs AutoDL ¥67.5 等价对比（2026-08-18，汇率 1:6.75）

> 实时汇率：**1 USD = 6.75 CNY**（2026-08-18 查询）
> Colab Pro $9.99/月 ≈ **¥67.5/月**

### 同等级 GPU 按小时费率对比（修正版）

| GPU 等级  | Colab GPU | Colab CU/h | Colab ¥/h | AutoDL GPU    | AutoDL ¥/h | 同价位月时长对比                           |
| --------- | --------- | ---------- | --------- | ------------- | ---------- | ------------------------------------------ |
| 16GB 入门 | T4 15GB   | 1.19       | ¥0.81     | A4000 16GB    | ¥0.92      | Colab 84h vs AutoDL 73h → **Colab 略胜**   |
| 22GB 中端 | L4 22.5GB | 1.71       | ¥1.15     | — (无同级)    | —          | AutoDL 无 L4 等价卡                        |
| 24GB 中端 | — (无)    | —          | —         | RTX 4090 24GB | ¥1.88      | **AutoDL 独占**（Colab 不提供 24GB）       |
| 40GB 高端 | A100 40GB | 5.40       | ¥3.65     | A100 40GB     | ¥3.45      | Colab 18.5h vs AutoDL 19.5h → **几乎持平** |
| 80GB 旗舰 | A100 80GB | 7.52       | ¥5.08     | A800 80GB     | ¥4.98      | Colab 13.3h vs AutoDL 13.6h → **几乎持平** |

### ¥67.5/月 级别直接对比

| 维度             | Colab Pro ($9.99=100CU, ¥67.5) | AutoDL (¥67.5 充值)          |
| ---------------- | ------------------------------ | ---------------------------- |
| T4 级别 (16GB)   | **84h** T4                     | **73.4h** A4000 (¥0.92/h)    |
| L4 级别 (22.5GB) | **58h** L4                     | — (AutoDL 无 L4)             |
| 4090 级别 (24GB) | ❌ 不提供                      | **35.9h** RTX 4090 (¥1.88/h) |
| A100 级别 (40GB) | **18.5h** A100                 | **19.6h** A100 (¥3.45/h)     |
| bf16 支持        | ✅ L4/A100                     | ✅ 4090/A100                 |
| GPU 型号保证     | ❌ 不保证                      | ✅ 选什么就是什么            |
| GPU 独占         | ❌ 共享/抢占式                 | ✅ 独占                      |
| 冷却期           | ❌ Pro 无冷却期                | ❌ 无                        |
| 后台执行         | ❌ Pro 无                      | ✅ SSH 持久                  |
| 管理             | 免管理（一键运行）             | 需自行管理 VM                |
| 网络             | 需翻墙                         | 国内直连                     |

### 对你的实际意义

**不同卡的区别只在这几点对你有意义**：

1. **VRAM 大小**：决定能跑哪些模型。15GB → EchoMimicV3 OK 但 LatentSync 1.6 OOM。22.5GB+ → 都能跑
2. **bf16 支持**：T4/P100 ❌ 只能 float16，可能需要 patch。L4/4090/A100 ✅ 原生支持
3. **Tensor Core**：T4 ✅ 比 P100 快 ~3x（矩阵加速）。但推理瓶颈通常在 CPU-GPU 数据搬运而非 GPU 计算
4. **其他差异（FP8、NVLink 等）对你没有实际意义**——你的模型都是单卡推理，不需要 NVLink 互联

**简化决策**：

- 只需 16GB → Colab 免费版 T4 或 Kaggle P100（都不要钱）
- 需 22.5GB+ 且要 bf16 → AutoDL RTX 4090 ¥1.88/h（最便宜的有 24GB + bf16 的选项）
- 需要 A100 级别 → Colab Pro+ 和 AutoDL A800 差不多价格，AutoDL 更稳定

### Colab 付费方案完整对比

| 特性               | 免费版        | Pro ($9.99/月)                           | Pro+ ($49.99/月)              | Pay As You Go ($9.99/100CU) |
| ------------------ | ------------- | ---------------------------------------- | ----------------------------- | --------------------------- |
| **GPU**            | T4 (共享)     | T4/L4/A100 (优先)                        | T4/L4/A100/A100-80GB (高优先) | 同 Pro+                     |
| **GPU 保证**       | ❌ 不保证     | ❌ 不保证（看供应量）                    | ❌ 不保证（但优先级最高）     | ❌ 不保证                   |
| **VRAM**           | 15 GB (T4)    | 15 GB (T4) / 22.5 GB (L4) / 40 GB (A100) | 同 Pro + 80 GB (A100 80GB)    | 同 Pro+                     |
| **系统 RAM**       | ~12 GB        | **32 GB**                                | **52 GB**                     | 同 Pro+                     |
| **磁盘空间**       | 15 GB (Drive) | 100 GB (Drive)                           | 250 GB (Drive)                | —                           |
| **Compute Units**  | 不固定        | 100 CU/月                                | 500 CU/月                     | 按 CU 计费                  |
| **最大运行时间**   | 12h           | 24h                                      | 24h+                          | 24h+                        |
| **后台执行**       | ❌            | ❌                                       | ✅ (关闭浏览器仍运行)         | ✅                          |
| **终端访问**       | ❌            | ✅                                       | ✅                            | ✅                          |
| **AI 辅助**        | ❌            | ✅                                       | ✅                            | ❌                          |
| **同时 notebooks** | 2             | 不限                                     | 不限                          | 不限                        |
| **空闲断开**       | ~90min        | 不断开                                   | 不断开                        | 不断开                      |
| **bf16 支持**      | ❌ (T4)       | ✅ (L4/A100)                             | ✅ (L4/A100)                  | ✅ (L4/A100)                |

> ⚠️ **关键限制**：即使付费 Pro/Pro+，GPU 类型也不保证。Google FAQ 明确说"GPU 访问取决于可用性和使用模式"。付费后仍可能被分配 T4。Colab Pro 用户报告 A100 经常不可用，被自动降级到 L4（GitHub Issue #6013）。

### Compute Unit 消耗速率

| GPU           | VRAM    | 架构           | CU/hour | 等效 $/hour | $10 可用时间 | bf16 | FP8 |
| ------------- | ------- | -------------- | ------- | ----------- | ------------ | ---- | --- |
| T4            | 15 GB   | Turing (sm_75) | 1.19    | $0.12       | 84h          | ❌   | ❌  |
| L4            | 22.5 GB | Ada (sm_89)    | 1.71    | $0.17       | 58h          | ✅   | ✅  |
| A100 (40GB)   | 40 GB   | Ampere (sm_80) | 5.40    | $0.54       | 18.5h        | ✅   | ❌  |
| A100 (80GB)   | 80 GB   | Ampere (sm_80) | 7.52    | $0.75       | 13.3h        | ✅   | ❌  |
| G4 (PRO 6000) | 96 GB   | Blackwell      | 8.71    | $0.87       | 11.5h        | ✅   | ✅  |
| H100          | 80 GB   | Hopper (sm_90) | ?       | ?           | ?            | ✅   | ✅  |

> 数据来源：mccormickml.com 2026 年 3 月实测。CU 消耗速率非 Google 官方公布。

### bf16 硬件支持表

| GPU      | 架构   | sm_版本 | bf16 | FP8 | Tensor Core | Colab 可用  |
| -------- | ------ | ------- | ---- | --- | ----------- | ----------- |
| P100     | Pascal | sm_60   | ❌   | ❌  | ❌          | Kaggle 免费 |
| T4       | Turing | sm_75   | ❌   | ❌  | ✅          | Colab 免费  |
| **L4**   | Ada    | sm_89   | ✅   | ✅  | ✅          | Colab Pro+  |
| **A100** | Ampere | sm_80   | ✅   | ❌  | ✅          | Colab Pro+  |
| H100     | Hopper | sm_90   | ✅   | ✅  | ✅          | Colab Pro+  |

**关键**：bf16 硬件支持从 Ampere (sm_80) 开始。T4 和 P100 都不支持 bf16，只能用 float16。L4 和 A100 支持 bf16，但需要 Colab Pro/Pro+ 付费。

### Colab Pro L4 和 A100 的 bf16 支持

- **L4 (Ada Lovelace, sm_89)**：✅ 支持 bf16 + FP8 + Tensor Core。Colab Pro 可请求，但不保证分配
- **A100 (Ampere, sm_80)**：✅ 支持 bf16（不支持 FP8）。Colab Pro 可请求，但 Pro 用户报告经常拿不到 A100
- **实际体验**：Pro 用户经常被自动降级到 L4（因为 A100 供应紧张）。Pro+ 优先级更高但仍不保证

---

## AutoDL vs Colab 付费方案对比（2026-08-18）

| 对比维度         | Colab Pro ($9.99/月) | Colab Pro+ ($49.99/月)        | AutoDL (按需)                 |
| ---------------- | -------------------- | ----------------------------- | ----------------------------- |
| **GPU 型号**     | T4/L4/A100 (不保证)  | T4/L4/A100/A100-80GB (不保证) | **自选指定**                  |
| **GPU 保证**     | ❌ 可能被分到 T4     | ❌ 优先级更高但仍不保证       | ✅ **选定即保证**             |
| **VRAM**         | 15-40 GB             | 15-80 GB                      | 按需选 24-80 GB               |
| **系统 RAM**     | 32 GB                | 52 GB                         | 按需选（通常 40-100+ GB）     |
| **磁盘空间**     | 100 GB (Drive)       | 250 GB (Drive)                | 30 GB 系统盘 + 数据盘（按需） |
| **运行时间限制** | 24h/session          | 24h+/session                  | **无限制**（按量计费不停机）  |
| **后台执行**     | ❌                   | ✅                            | ✅（SSH 持久连接）            |
| **同时实例**     | 不限                 | 不限                          | 不限                          |
| **GPU 专属**     | ❌ 共享/抢占式       | ❌ 共享/抢占式                | ✅ **独占**                   |
| **计费方式**     | 月费 + CU 消耗       | 月费 + CU 消耗                | **按秒计费**                  |
| **网络**         | 需翻墙               | 需翻墙                        | **国内直连**                  |
| **预装环境**     | PyTorch/TensorFlow   | 同 Pro                        | 镜像市场（含各种 ML 框架）    |

### AutoDL 定价（2026 年 8 月实测）

| GPU          | VRAM      | 按量 (普通) | 按量 (会员95折) | 包月估算      | 适用场景              |
| ------------ | --------- | ----------- | --------------- | ------------- | --------------------- |
| RTX 3080Ti   | 12 GB     | ¥0.98/h     | ¥0.93/h         | ~¥600/月      | 轻量推理              |
| RTX A4000    | 16 GB     | ¥0.92/h     | ¥0.87/h         | ~¥600/月      | 同 T4 级别            |
| RTX 2080Ti   | 11 GB     | ¥0.88/h     | ¥0.84/h         | ~¥550/月      | 轻量                  |
| **RTX 3090** | **24 GB** | **¥1.32/h** | **¥1.25/h**     | **~¥800/月**  | **性价比之王**        |
| **RTX 4090** | **24 GB** | **¥1.88/h** | **¥1.79/h**     | **~¥1100/月** | **16GB 不够时的首选** |
| V100         | 32 GB     | ¥1.88/h     | ¥1.79/h         | ~¥1100/月     | 中量                  |
| RTX 5090     | 32 GB     | ¥2.78/h     | ¥2.64/h         | ~¥1700/月     | 新品                  |
| A800-80GB    | 80 GB     | ¥4.98/h     | ¥4.73/h         | ~¥3000/月     | 大模型                |
| PRO 6000     | 96 GB     | ¥5.98/h     | ¥5.68/h         | ~¥3600/月     | 超大模型              |
| H800         | 80 GB     | ¥8.88/h     | ¥8.44/h         | ~¥5300/月     | 顶级                  |

> AutoDL **有包月服务**：支持按日/按周/按月预付费租用 GPU，价格比按量计费便宜 30-40%。优势是关机后 GPU 保留不被抢，劣势是无论是否使用都计费。支持按量↔包月互转， unused 部分可退款。
>
> **包月价格说明**：上表包月价格为按量 × 720h × 0.7（包月约 7 折）的估算值，实际价格以 AutoDL 网站显示为准。不同区域、不同时段价格有浮动。

### 划算分析：AutoDL vs Colab 付费（同等级 GPU 按小时对比）

**同等级 GPU 按小时费率对比**（以 $1 ≈ ¥7.25 换算）：

| GPU 等级  | Colab GPU | Colab CU/h | Colab $/h | AutoDL GPU    | AutoDL ¥/h | AutoDL $/h | 谁更划算                                |
| --------- | --------- | ---------- | --------- | ------------- | ---------- | ---------- | --------------------------------------- |
| 16GB 入门 | T4 15GB   | 1.19       | $0.12     | A4000 16GB    | ¥0.92      | $0.13      | **几乎一样**                            |
| 24GB 中端 | L4 22.5GB | 1.71       | $0.17     | RTX 4090 24GB | ¥1.88      | $0.26      | **Colab L4 更便宜**（但 VRAM 少 1.5GB） |
| 40GB 高端 | A100 40GB | 5.40       | $0.54     | A100 40GB     | ¥3.45      | $0.48      | **AutoDL 略便宜**                       |
| 80GB 旗舰 | A100 80GB | 7.52       | $0.75     | A800 80GB     | ¥4.98      | $0.69      | **AutoDL 略便宜**                       |
| 96GB 顶级 | G4 96GB   | 8.71       | $0.87     | PRO 6000 96GB | ¥5.98      | $0.83      | **AutoDL 略便宜**                       |

> **关键发现**：
>
> - **T4 级别**：Colab 免费版 T4 $0.12/h vs AutoDL A4000 $0.13/h → **几乎一样**，但 Colab 免费版不要钱
> - **L4 级别**：Colab Pro L4 $0.17/h vs AutoDL 4090 $0.26/h → **Colab 更便宜**，但 L4 只有 22.5GB 而 4090 有 24GB
> - **A100 级别**：AutoDL 普遍便宜 ~10-15%，但 Colab 不保证分配到 A100
> - **Colab 最大优势**：免费版 T4 不要钱，Pro $10/月 100 CU 可用 84h T4
> - **AutoDL 最大优势**：GPU 型号保证 + 独占 + 国内直连 + 有 24GB 级别 GPU（Colab 没有）
> - **Colab 致命劣势**：GPU 型号不保证、可能被抢占、免费版有冷却期

### $10/月 Colab Pro vs ¥10 充值 AutoDL 直接对比

| 维度      | Colab Pro $10/月 (100 CU) | AutoDL ¥10 充值          |
| --------- | ------------------------- | ------------------------ |
| T4 级别   | 84h T4                    | ~10.9h A4000 (¥0.92/h)   |
| L4 级别   | 58h L4                    | — (AutoDL 无 L4)         |
| 4090 级别 | ❌ 不提供                 | ~5.3h RTX 4090 (¥1.88/h) |
| A100 级别 | 18.5h A100                | ~2h A800 (¥4.98/h)       |
| GPU 保证  | ❌ 不保证型号             | ✅ 选什么就是什么        |
| 独占      | ❌ 共享/抢占式            | ✅ 独占                  |
| 冷却期    | Pro 无冷却期              | 无                       |
| 后台执行  | ❌ Pro 无                 | ✅ SSH 持久              |
| 管理      | 免管理（一键运行）        | 需自行管理 VM            |

> **结论**：$10/月 Colab Pro 在 **T4/L4 级别** 更划算（84h T4 vs AutoDL 的 10.9h），但如果需要 **24GB VRAM 或 A100 级别**，AutoDL 是唯一选择。

### 总结推荐

| 使用强度           | 推荐方案                    | 原因                     |
| ------------------ | --------------------------- | ------------------------ |
| 偶尔测试           | Colab 免费 T4               | 零成本，一键运行         |
| 每周几次           | Colab Pro $10/月            | T4 够用，方便            |
| 需要 24GB+ VRAM    | **AutoDL RTX 4090 ¥1.88/h** | Colab 没有 24GB GPU      |
| 需要 A100 但不常用 | **AutoDL A800 ¥4.98/h**     | 按 CU 算 Colab Pro+ 更贵 |
| 长期重度使用       | AutoDL 包月                 | 包月比按量再低 30-40%    |
| 需要后台长时间运行 | Colab Pro+ 或 AutoDL        | 都支持后台执行           |

> **核心差异**：Colab 是"共享/抢占式" GPU（可能被抢占），AutoDL 是"独占" GPU。Colab 不保证 GPU 型号，AutoDL 你选什么就是什么。Colab 优势是免管理（一键运行），AutoDL 优势是确定性 + 国内直连 + 24GB 级别 GPU。

---

## 云 GPU 资源 Pool 与 Fallback（2026-08-18 更新）

> **目标**：所有需要云 GPU 的任务（数字人推理、模型测试等）统一通过此 pool 调用资源。本地 M2 Pro MPS 无法跑 CUDA 模型时使用。

### 可用 GPU 完整清单

| 平台          | 免费可选 GPU                 | 付费可选 GPU          | CPU RAM                                   | 选择方式                                                    | 默认推荐                                |
| ------------- | ---------------------------- | --------------------- | ----------------------------------------- | ----------------------------------------------------------- | --------------------------------------- |
| **Kaggle**    | T4 x2 (15GB×2) / P100 (16GB) | —                     | **29 GB**                                 | `kernel-metadata.json` → `"machine_shape": "NvidiaTeslaT4"` | **T4 x2**                               |
| **Colab CLI** | T4 (14.6GB)                  | L4 / A100 / H100      | 12 GB (免费) / 32 GB (Pro) / 52 GB (Pro+) | `colab run --gpu T4`                                        | **T4**（免费）/ L4（Pro）/ A100（Pro+） |
| **Colab CDP** | T4 (14.6GB)                  | L4 / A100             | 同 Colab                                  | 浏览器 Settings → Accelerator                               | T4                                      |
| **AutoDL**    | —                            | RTX 3090/4090/A800 等 | 按实例（通常 40-100+ GB）                 | 手动租用                                                    | RTX 4090 (24GB)                         |
| **SpiderAI (SpiderPool)** | —                 | RTX 5090 32GB（$0.60/GPU/h） | —                                  | 手动租用（USDT 充值）                                      | 付费兜底（2026-12-18 已充值）            |

> ⚠️ **Kaggle P100 退役公告**（2026-08-18 发现）：Kaggle 将于 **2026 年 9 月 15 日** 退役 P100，届时 P100 自动切换到 T4 x2。之后 Kaggle 只有 T4 x2 和 TPU 可选。详见 [Sunsetting P100 announcement](https://www.kaggle.com/discussions/product-announcements/735239)。

> **SpiderAI / SpiderPool（2026-12-17 注册，2026-12-18 已充值）**：**无免费额度**——新账号 Balance / Credit 均为 $0.00，无注册赠送或优惠券；充值仅 USDT 链上（ERC20 / BEP20 / TRC20，最低 1 USDT）。控制台在架 GPU 实测仅见 RTX 5090 32GB，$0.60/GPU/h；账号上限 8 卡 / 3 实例。2026-12-18 已充值、钱包有可用余额；在架仅 RTX 5090 32GB 一种卡且无空闲卡时租不到，**列为付费兜底**（排在 AutoDL 之后，见下方资源优先级表）。

### 资源优先级（2026-09-05 更新；2026-12-18 补 SpiderAI 付费兜底）

> **用户指定顺序**（2026-09-07 更新）：Kaggle → AtomGit → Modal → **AMD Radeon Cloud** → ModelScope → 付费平台。理由：Kaggle/AtomGit 额度周期性刷新最可持续；Modal 余额少需省用；**AMD Radeon Cloud credits 可通过开发者活动重复获取**（优于 ModelScope 100h 一次性）；付费平台最后。

> **模型下载源选型**（2026-09-08 用户定则）：**国外云 GPU（Kaggle/Modal/Colab 等）主选 Hugging Face、备选 ModelScope；国内云 GPU（AtomGit/AMD Radeon Cloud/ModelScope Notebook 等）主选 ModelScope、备选 Hugging Face**。Kaggle 上拉 LFS 大文件必须用 `curl -L` 逐文件（`hf download`/`hf_hub_download` 产生 0 字节文件，见 `kaggle/infinitetalk-test` 踩坑记录）；2026-09-08 起已改：`short-video/kaggle/cosyvoice3_cuda_kernel.py`、`short-video/modal/cosyvoice3_cuda_modal.py`、`kaggle/wan22-s2v-test/wan22_s2v_inference.py`（**后者已于 2026-09-20 dead-code 清理中删除**）。

| 优先级 | 平台 .                 | 命令/入口                                              | GPU/NPU          | 免费额度                                       | 适用场景                |
| ------ | ---------------------- | ------------------------------------------------------ | ---------------- | ---------------------------------------------- | ----------------------- |
| 1️⃣     | **Kaggle (T4 x2)**     | `kaggle kernels push` + `machine_shape: NvidiaTeslaT4` | T4 x2 (15'GB×2)  | 30h/周刷新                                     | 自动化批量推理（默认）  |
| 2️⃣     | **AtomGit NPU 910B**   | ai.atomgit.com → 我的Notebook                          | NPU 910B (32GB)  | 1000 核时/月刷新                               | 非 CUDA 模型/大显存需求 |
| 3️⃣     | **Modal (T5)**         | `modal run script.py`                                  | T4 15GB          | $30/月（余额少，省用）                         | serverless 函数推理     |
| 4️⃣     | **AMD Radeon Cloud**   | developer.amd.com.cn/radeon/ → JupyterLab/SSH          | AMD GPU (ROCm)   | credits 可重复获取（开发者活动赚 points→兑换） | ROCm 生态/AMD GPU 验证  |
| 5️⃣     | **ModelScope AMD GPU** | modelscope.cn → Notebook                               | AMD GPU (192GB)  | 100+0h 一次性                                  | 192GB 大显存一次性验证  |
| 6️⃣     | **Colab CLI (T4)**     | `colab run --gpu T4 script.py`                         | T4 14.6GB        | 不固定，空闲90min                              | 一键运行单脚本          |
| 7️⃣     | **HF ZeroGPU (CosyVoice3 Space)** | `gradio_client` → `FunAudioLLM/Fun-CosyVoice3-0.5B` | RTX Pro 6000 Blackwell (zero-a10g) | Free 5 min/天（24h 重置，单次 ≤60s） | TTS 兜底（zero-shot，单场景 ≤200 字符） |
| 8️⃣     | **AutoDL$              | 手动租用                                               | RTX 4090 24GB    | ¥1.88/h                                        | 长时间或 >22.5GB 时     |
| 9️⃣     | **SpiderAI (SpiderPool)$** | ai.spiderpool.com → Find GPUs 手动租用            | RTX 5090 32GB    | —（USDT 充值，$0.60/GPU/h）                    | 付费兜底（仅当前序都不可用才可租用；在架仅此一种卡，需 32GB 显存且有空闲卡才租得到） |

> **Lightning AI 已移除**：账号被封，CLI `studio/job list` 返回 HTTP 410（2026-12-23 复核），不再作为可用资源。
> Cloud Studio 和 Saturn Cloud 已从 GPU pool 移除（Cloud Studio 无免费 GPU；Saturn Cloud 无免费 GPU 且 markup 50%）。详见下方
> **ModelScope NVIDIA GPU**（36h 一次性）已从主列表移除，因 T4 需求走 Kaggle 更可持续；ModelScope AMD GPU 保留因 192GB 显存独特价值。
> **SpiderAI / SpiderPool**（9️⃣ 付费兜底，仅排在此表最后）：2026-12-17 注册实测无免费额度（充值仅 USDT 链上），2026-12-18 已充值；仅 RTX 5090 32GB 一种卡，无空闲卡时租不到。

### Backup 资源（一次性额度，不纳入生产路由）

> 以下平台提供一次性免费试用额度，用完即止。**仅作为 backup 资源记录**，不纳入 fallback 路由或生产管线。当主列表资源全部不可用时才考虑。

| 平台                      | GPU                  | 免费额度                          | 性质             | 适用场景                                                |
| ------------------------- | -------------------- | --------------------------------- | ---------------- | ------------------------------------------------------- |
| **阿里云 PAI-DSW**        | A10 24GB / V100 16GB | 250 计算时/月 × 3 月 = 750 计算时 | 一次性           | CUDA 原生（A10 Ampere），emotion 质量预期与 Kaggle 一致 |
| **阿里云 PAI-EAS**        | A10/T4/V100/P100     | 500 元额度                        | 一次性（1 个月） | 模型在线服务部署                                        |
| **阿里云 PAI-DLC**        | A10/V100/G6          | 100 CU·H                          | 一次性（3 个月） | 分布式训练                                              |
| **ModelScope NVIDIA GPU** | T4 16GB              | 36h                               | 一次性           | 已从主列表移除，T4 走 Kaggle 更可持续                   |
| **ModelScope AMD GPU**    | AMD GPU 192GB        | 100h                              | 一次性           | 192GB 大显存独特价值，保留在主列表第 5 位               |

> **阿里云 PAI-DSW 评估结论**（2026-09-08）：A10 24GB VRAM 比 Kaggle P100 16GB 大，750 计算时比 Kaggle 360h（3 个月）多一倍，CUDA 原生 emotion 有保障。但需阿里云账号 + 实名认证，且额度一次性用完即止。当前 fallback 链（Kaggle→Modal→MLX）已足够，暂不纳入路由。
> **ModelScope CPU**（创空间）持续免费，但 CPU 跑 TTS RTF >10x 不实用，仅可跑 whisper 转文字或小 LLM 文本处理（本地 MLX 更快）。
> **ModelScope xGPU**（创空间）：永久免费 GPU 应用托管服务，实时调度、availability 不定。用于部署 AI 应用（Gradio/Streamlit），不能预约/保留 GPU，不适合批量推理或训练。注册魔搭即可用。适合把模型托管为 API endpoint，不适合本项目数字人/TTS 推理管线。

### 默认 GPU 策略（2026-08-18 确立）

1. **默认用 T4**：Kaggle 和 Colab 的免费 T4 是首选。T4 支持默认 PyTorch（cu128），不需要 P100 那套复杂的 PyTorch 降级 + diffusers patch
2. **P100 只用于已有脚本**：EchoMimicV3 v25-v34 的脚本已为 P100 写好了 patch，不需要改。新模型全部用 T4
3. **T4 x2 显存机制**：Kaggle 选 T4 实际是 **2 张 T4**，每张 15GB VRAM，**不是合并成 32GB**，而是各自独立的 15GB。要利用双卡需要代码适配多 GPU（`torch.nn.DataParallel` 或 `ulysses_degree` 参数）
   - **数据并行**：同一模型复制到两张卡，各自处理不同数据（适合批量推理）
   - **模型并行**：把模型不同层放到不同卡（适合超大模型）
   - **单卡使用**：不写多 GPU 代码，只用 `cuda:0`，第二张卡闲置（相当于 15GB VRAM）
4. **CPU RAM（offload 可用量）**：
   - Kaggle T4 x2 / P100：**29 GB RAM**（CPU 内存，offload 时模型参数放这里）
   - Colab 免费 T4：**~12 GB RAM**（偶尔升级到 25GB）
   - Colab Pro T4：**32 GB RAM**
   - Colab Pro+ T4：**52 GB RAM**
5. **VRAM 不够时**：单张 T4 15GB 不够 → 尝试双卡模型并行 / P100 16GB（仅 9/15 前）/ AutoDL 4090 24GB
6. **需要 bf16 时**：T4 和 P100 都不支持 bf16，需 L4/A100（Colab Pro+ 付费）

### Fallback 规则（2026-08-20 更新）

1. **首选 Kaggle T4 x2**：`kernel-metadata.json` 设 `"machine_shape": "NvidiaTeslaT4"` → push → 轮询 `kaggle kernels status`
2. **Kaggle T4 失败/排队太长** → fallback 到 Colab CLI：`colab run --gpu T4 script.py`
3. **Colab 失败/超时** → HF ZeroGPU 官方 `FunAudioLLM/Fun-CosyVoice3-0.5B` Space（zero-shot，7.6s prompt clip，单场景 ≤200 字符，Free 5 min/天；`TTS_PROVIDER_UNAVAILABLE` 时继续前进）→ Modal：`modal run script.py`（$30/月额度，冷启动慢但稳定，186GB RAM 适合 NF4 量化）
4. **T4 15GB 不够/需要长时间** → AutoDL RTX 4090 24GB（付费，¥1.88/h）

### Kaggle 多 Test Case 最佳实践（2026-08-18 确立）

**高效原则**：一次 Kaggle push（=一个 version）尽量跑完所有想测的 test case，减少 push 轮次。

- Kaggle kernel 有 12h 时限，一次跑 3-4 个 test case 完全没问题
- 每个 test case 在脚本里定义为一个 dict，包含 name/image/audio/prompt/steps/params
- 每个 test case 的输出 mp4 单独命名（`echomimicv3_{name}.mp4`），保存在同一个 version 的 output 里
- 用 `kagglehub.notebook_output_download('slug/versions/N')` 下载 debug_log.txt 看所有 test case 的推理时间
- mp4 文件可能不被 `kaggle kernels output` 下载（MP4 不在标准 output 格式），需从 Kaggle 网页手动下载
- **如果要换参数再跑同样的 test case，必须 push 新 version**（因为脚本内容变了）
- **如果只想加新 test case，改脚本里的 TEST_CASES 列表再 push 即可**

### symlink 替代 cp -r 最佳实践（2026-08-21 确立）

**问题**：Kaggle Dataset 挂载在 `/kaggle/input/`（只读），推理脚本默认从 `/tmp/` 读取模型。`cp -r` 复制 17GB 模型需 ~88 秒。

**解决方案**：用 `os.symlink` 创建符号链接（快捷方式），秒级完成：

```python
import os

src = "/kaggle/input/datasets/xpabloli/echomimicv3-flash/echomimicv3-models/flash"
dst = "/tmp/echomimicv3_models/flash"
os.makedirs(os.path.dirname(dst), exist_ok=True)
for item in os.listdir(src):
    src_path = os.path.join(src, item)
    dst_path = os.path.join(dst, item)
    if not os.path.exists(dst_path):
        os.symlink(src_path, dst_path)
```

**验证状态**：✅ v45s 已验证 symlink 方式可行，模型通过链接正常加载和推理。

**注意事项**：

- Kaggle Dataset 路径是**只读**的，symlink 指向只读路径不影响推理（推理只读不写）
- `os.path.exists(dst_path)` 检查避免重复创建 symlink
- symlink 后模型路径与 `cp -r` 完全一致，推理脚本无需修改

### 使用方式

Agent 在需要云 GPU 时：

1. 准备 `.py` 脚本（安装依赖 → clone 代码 → 下载模型 → 推理 → 输出结果）
2. 优先用 `colab run --gpu T4 script.py` 一键运行
3. 失败则用 Kaggle（`kernel-metadata.json` + `kaggle kernels push`）
4. 两者都失败则告知用户手动操作

### 相关文档

- `docs/research/cloud-gpu-options.md` — 完整 GPU 方案对比（免费 + 付费）
- `docs/archive/handoff-cloud-gpu-kaggle-setup.md` — Kaggle + Colab CLI 配置全过程
- `scripts/kaggle/test-gpu/` — Kaggle 自动化测试脚本模板
- Colab CLI 操作指南：https://github.com/googlecolab/google-colab-cli/blob/main/skills/colab-operator/SKILL.md

---

## Batch-Running 经验（Modal / Kaggle / Colab 通用，自 video-production-runbook.md 迁入）

按 session 或时长计费（或有限额）的云 GPU 都适用一条总原则：**启动开销摊销 + 结果尽早落盘 + 失败隔离**。

- **启动开销摊销**：镜像拉起 + git clone + 模型加载通常占 5-10min，每个变体单独跑一次就重复付一次。参数已确定的网格扫描（如 audio_guide × shift 的 2-3 个组合）应在同一个容器 session 里串行跑完。反例：需要"看一个结果再定下一个参数"的串行调参不适合批量——批量只适合参数已定的组合。
- **结果尽早落盘**：每个变体出片后立即写入 Volume/持久存储并 commit，再跑下一个。单变体崩溃不应损失已完成的结果。
- **失败隔离**：变体之间用独立子进程跑（GPU 显存随进程退出天然释放），变体间不做同进程内的增量调用；如必须同进程，显式 `del` + `torch.cuda.empty_cache()` 清显存，避免显存碎片让后面的变体假性 OOM。
- **平台差异**：Modal 按容器占用秒计费，批量省的是真实费用；Kaggle/Colab 免费但有 12h session 上限和随机断连，批量省的是额度，且"尽早落盘"要从建议升级为铁律（每变体完成就推 output/dataset）。
- **权重下载与 GPU 解耦**（Modal 特有优化）：大模型权重下载放 CPU-only 容器写 Volume（CPU 计费便宜约两个数量级），GPU 容器起来时权重已在本地。Kaggle/Colab 的等价做法是把权重做成 Dataset/Drive 持久化，避免每次 session 重新下载。注意 Modal **没有 CPU 免费额度**——"放 CPU"省的是 CPU 与 GPU 的单价差（约两个数量级），不是免费；真正的免费额度是 Volume 存储每月前 1 TiB（$0.09/GiB/月之后）。
- **不变成本能进镜像层的都进镜像层**：git clone、pip 依赖、flash-attn 预编译 wheel 全部放镜像构建层（构建在 CPU 侧执行一次并永久缓存）；GPU 容器里只留"必须每变体做"的事。判断标准：产出不随变体变的准备工作都不该消耗 GPU 计费秒。
- **量化省钱的前提是能换更便宜的卡**：Modal 按时长×GPU 单价计费，显存大小不单独收费。INT8/fp8 量化只有当它让模型挤进低价 GPU 档（如 A100-80GB → L40S 48GB，省 22%）时才产生真实省钱；同一张卡上 INT8 只省权重加载时间（GB 级差别 ≈ 1min ≈ 几分钱）。且注意显存大头常常不是 DiT（如 LongCat 的 UMT5 text encoder ~23GB bf16 不参与量化），算显存账要逐组件加总。
- **跨容器读 Volume 前必须显式 commit + 全量校验**（v11.1 实测教训）：下载函数结束时若不调用 `vol.commit()`，紧接的 GPU 容器可能挂到旧快照——文件"明明下了却 FileNotFoundError"。校验要覆盖**全部分片**（如 6 片 safetensors 逐片查），只抽首尾片兜不住中间片缺失。
- **计费口径**：按容器存活时间计费，与生成视频的秒数无固定单价关系；视频时长只影响推理时长（约按帧数线性增长）。

---

## Kaggle T4×2 验证（2026-08-18）

### 手机验证状态：✅ 已通过

通过实际 push 测试 kernel 验证：

```
Kernel version 1 successfully pushed.
```

输出日志确认双 T4：

```
Tesla T4, 15360 MiB
Tesla T4, 15360 MiB
GPU count: 2
```

- **账号**：xPabloLI
- **手机验证**：✅ 已完成（2026-08-15）
- **T4×2 可用**：✅ 确认（`machine_shape: "NvidiaTeslaT4"` 生效）
- **每周配额**：30h/周，周六刷新

---

## 免费 GPU 平台深度调研（2026-08-18，交叉验证）

> **调研方法**：Tavily 多关键词搜索 + 官方文档 + 第三方对比 + 用户论坛交叉验证
> **核心问题**：哪些平台的免费 credits 是**定期更新**（月/周/日）而非一次性的？

### 定期更新的免费 GPU 平台（✅ 有意义）

| 平台                     | 免费 GPU        | VRAM          | 更新周期             | 月/周时长                                       | 限制                      | 来源验证                                               |
| ------------------------ | --------------- | ------------- | -------------------- | ----------------------------------------------- | ------------------------- | ------------------------------------------------------ |
| **Kaggle** ✅ 已用       | T4×2 / P100     | 15GB×2 / 16GB | **每周刷新**（周六） | 30h/周                                          | 12h/session, 1 kernel     | 官方文档 [1]                                           |
| **Colab 免费版** ✅ 已用 | T4（不保证）    | 15GB          | **动态**（不固定）   | 不固定                                          | 冷却期 + 90min 空闲       | 官方 FAQ [2]                                           |
| **Hugging Face ZeroGPU** | RTX Pro 6000 Blackwell（动态） | 48GB（large）/ 96GB（xlarge） | **首次使用后 24h**   | Free 5 min/天；PRO 40 min/天（可续）            | 单次默认 60s；第三方 Space | 官方文档 [4] + 本地 4 任务实测（见下）                  |
| **Modal**                | T4              | 15GB          | **月度刷新**         | $30/月（纯 GPU ~50h，含 Memory 后实际 ~20-30h） | serverless 函数，冷启动慢 | Token 验证 ✅ + GPU T4 测试通过 ✅ + 官方定价页验证 ✅ |

> **Lightning AI 已移除（2026-12-23）**：账号被封，CLI 返回 HTTP 410，不再计入定期免费 GPU 平台。

### 一次性的免费 GPU（❌ 对我们没有意义）

| 平台                    | 免费额度     | 性质                          | 原因                                               |
| ----------------------- | ------------ | ----------------------------- | -------------------------------------------------- |
| **Google Cloud**        | $300 credit  | 一次性（90天过期）            | 过期后不再补充                                     |
| **AWS Activate**        | $200K credit | 一次性                        | 面向初创公司，非个人                               |
| **Azure 新用户**        | $200 credit  | 一次性（30天过期）            | 30 天后失效                                        |
| **Oracle Cloud**        | $300 credit  | 一次性（30天过期）            | 之后只有 always-free CPU                           |
| **RunPod**              | $5-10 credit | 一次性                        | 用完即止                                           |
| **Paperspace Gradient** | 有限 GPU 时  | 一次性                        | 免费层 M4000 8GB 不够用                            |
| **Saturn Cloud**        | $5 credit    | 一次性（$5 Pro upgrade 转换） | 用完即止，之后按量付费。详见下方 Saturn Cloud 条目 |
| **Thunder Compute**     | $20 (学生)   | 一次性                        | 仅美国学生                                         |

### SageMaker Studio Lab 关闭详情

**关闭时间**：2026-07-30 停止接受新用户

**关闭原因**（来源：AWS 官方文档 [6]）：

- AWS 官方公告说 "Amazon SageMaker Studio Lab is no longer open to new customers"
- 这是 AWS **批量关闭 12 个服务/功能**的一部分（同一天关闭的还包括 Mechanical Turk、Ground Truth、Clarify、Debugger、GeoSpatial 等 9 个 SageMaker AI 子功能）
- AWS 把 Studio Lab 定位为"maintenance mode"——现有用户可继续使用，但"不计划引入新功能"
- **替代品**：AWS 建议迁移到 SageMaker Studio（但免费层只有 CPU-only `ml.t3.medium`，无 GPU）
- **没有说会重新开放注册**。AWS 的方向是把免费 GPU 体验引导到付费的 SageMaker Studio

**关键判断**：这不是一个临时关闭——AWS 正在系统性地退出"免费 GPU notebook"市场，把资源集中到 SageMaker Unified Studio（付费产品）。SageMaker Studio Lab 的关闭是战略性的，不是技术问题。

### Hugging Face ZeroGPU 详细分析（2026-12-08 更正）

**官方口径**（[spaces-zerogpu](https://huggingface.co/docs/hub/spaces-zerogpu)，2026-12 读取）：

| 维度 | 现状 |
| --- | --- |
| 硬件 | NVIDIA RTX Pro 6000 Blackwell：`large` 48GB（默认，1× 配额）/ `xlarge` 96GB（2× 配额） |
| 免费配额 | 未登录 2 min/天、Free 5 min/天、PRO 40 min/天（$1/10min 可续）、Team 40、Enterprise 60 |
| 重置 | **首次 GPU 使用后 24h**，不是自然日零点 |
| 单次窗口 | `@spaces.GPU` 默认 60s GPU，可 `duration=120` 申请更长；`xlarge` 双倍扣配额 |
| 请求次数 | 官方文档只写分钟配额；"3 次/天"来自 2026-04 论坛（hysts），**未证实** |

**我们 2026-12-06 的实测**（公开 Space `zerogpu-aoti-wan2-2-fp8da-aoti-faster` 的 `generate_video`，Wan2.2 图生视频）：

- 4 个任务：2 成功、2 失败；失败是 `event: error` + `data: null`，没有错误文案
- 成功产物：832×480 / 16fps / 4.06s / 0.38–0.86MB，符合"单条短片段"用途
- 2 个失败无法区分是 3 次请求闸还是 5 分钟额度耗尽——需要按 #1828 连续记录每次调用
- **结论**：适合单条短片段与模型烟测；不适合批量、长视频、需要稳定 SLA 的产线；第三方 Space 的接口与可用性会变

### 推荐的 Fallback Pool 策略（2026-08-20 最终版）

> **单条 ≤60s 的短任务，先烧 ZeroGPU 当日额度**（5 min/天，24h 重置，过期作废）再进下表；批量/长任务直接从 1️⃣ 开始。不要把批量任务拆成多次 ZeroGPU 调用——请求次数上限未证实，且第三方 Space 排队不可控。

| 优先级 | 平台                    | GPU                  | 月/周配额                           | 用途                                                     |
| ------ | ----------------------- | -------------------- | ----------------------------------- | -------------------------------------------------------- |
| 1️⃣     | **Kaggle T4×2**         | T4 15GB×2            | 30h/周                              | 自动化批量推理（默认）                                   |
| 2️⃣     | **Colab 免费 T4**       | T4 15GB              | 不固定                              | 一键运行单脚本                                           |
| 3️⃣     | **Modal T4**            | T4 15GB              | $30/月（含 186GB RAM 实际 ~20-30h） | serverless 函数推理（冷启动慢，186GB RAM 适合 NF4 量化） |
| 4️⃣     | **AutoDL 4090**         | RTX 4090 24GB        | ¥1.88/h                             | 长时间或 >22.5GB 时                                      |

> **关于多 Kaggle 账号 fallback pool**：技术上可行（维护多组 API key，轮询空闲账号），但 Kaggle TOS 禁止一人多账号，有封号风险。**更安全的替代方案是用不同平台的免费资源作 fallback**（Colab CLI、HF ZeroGPU 官方 CosyVoice3 Space、Modal）——不同平台不违反 TOS。Lightning AI 已因账号被封移除（2026-12-23）。

---

## 国内云 GPU 平台（2026-08-20 更新）

> ⚠️ **Cloud Studio 和 Saturn Cloud 已从 GPU pool 移除**。Cloud Studio 无免费 GPU（仅免费 CPU 机时）；Saturn Cloud 无免费 GPU（$5 credit 一次性，之后全按量付费 + 50% markup）。以下信息保留供参考，但不再作为 GPU fallback 选项。

### 腾讯云 Cloud Studio（免费 CPU 机时 + 付费 GPU，已从 GPU pool 移除）⭐ 签到自动化已配置

**验证状态**（2026-08-20 CDP 验证）：腾讯云账号已注册并绑定，Cloud Studio 可用。**免费机时只有 CPU，没有免费 GPU**。

**免费 CPU 机时来源**：

| 免费来源           | 额度        | 更新周期                | 过期时间        |
| ------------------ | ----------- | ----------------------- | --------------- |
| 首次绑定腾讯云账号 | 20 机时     | 一次性                  | 2027-08-20 到期 |
| 每日签到领取       | 2 机时/天   | **每日刷新**（7天有效） | 7 日内有效      |
| 合计               | **22 机时** |                         |                 |

> ⚠️ **免费机时全是 CPU**，不是 GPU。签到只送 CPU 机时，GPU 需购买资源包或后付费。

**GPU 规格**（来源：Cloud Studio 计费说明页，2026-08-20 CDP 实测）：

| 规格         | 资源包价格（元/机时） | 抵扣因子（机时/h） | 后付费价格（元/h） |
| ------------ | --------------------- | ------------------ | ------------------ |
| CPU 1核2G    | 1                     | 0.1                | ¥0.1/h             |
| CPU 2核4G    | 1                     | 0.25               | ¥0.25/h            |
| CPU 4核8G    | 1                     | 0.5                | ¥0.5/h             |
| CPU 8核16G   | 1                     | 1                  | ¥1/h               |
| CPU 16核32G  | 1                     | 2                  | ¥2/h               |
| CPU 32核64G  | 1                     | 4                  | ¥4/h               |
| CPU 64核128G | 1                     | 7                  | ¥7/h               |
| **GPU T4**   | 1                     | 1.2                | **¥1.2/h**         |
| **GPU V100** | 1                     | 3.6                | **¥3.6/h**         |
| **GPU A10**  | 1                     | 3.3                | **¥3.3/h**         |
| **GPU L40**  | 1                     | 8                  | **¥8/h**           |
| **GPU A800** | 1                     | 14                 | **¥14/h**          |
| **GPU A100** | 1                     | 7                  | **¥7/h**           |

> 资源包阶梯折扣：<100 机时 1 元/机时；100-2000 机时 0.95 元/机时；2000-5000 机时 0.9 元/机时；>5000 机时 0.9 元/机时。

**GPU 模板**（创建应用 → 从模板创建）：Pytorch (CUDA 12.8, PyTorch 2.0.0)、ComfyUI (CUDA 12.8)、Tensorflow、vLLM、Ollama 等预装 CUDA 环境的模板。模板预装了 CUDA 工具链，但**不分配 GPU 硬件**——GPU 需要购买资源包或后付费。

**免费 CPU 机时能干什么**：

- **代码编写/调试**：Python/Node.js/前端等纯 CPU 开发环境
- **TTS 推理**：F5-TTS-MLX 等 CPU 可跑的音频推理（但比 GPU 慢很多）
- **轻量数据处理**：文本处理、HTML 渲染、脚本执行
- **不能跑 GPU 模型推理**：EchoMimicV3、LatentSync 等数字人模型需要 CUDA GPU

**关键特点**：

- Cloud Studio 是**在线 IDE**（类 VS Code），不是 Jupyter Notebook
- 签到自动化已配置：`scripts/cloud-studio/checkin.mjs` + macOS launchd 常驻（每 24h 自动签到，失败重试）
- 需绑定腾讯云账号，CPU 机时用完后 GPU 需购买资源包或后付费扣款
- 入口：https://cloudstudio.net/

> **GPU 性价比**：Cloud Studio GPU T4 ¥1.2/h，比 AutoDL RTX 4090 ¥1.88/h 便宜 36%，但 T4 只有 16GB VRAM。如需 24GB+ VRAM，Cloud Studio 最便宜是 A10 (24GB) ¥3.3/h，比 AutoDL RTX 4090 ¥1.88/h 贵 75%。**结论：Cloud Studio 仅适合 T4 级别（16GB）的推理，24GB+ 用 AutoDL 更便宜。**

### Saturn Cloud + Shadeform（海外 GPU 聚合器，按量付费）

**验证状态**（2026-08-20 CDP 验证）：Saturn Cloud Community 版可用，已登录。$5 credit 到账，无免费 GPU，全部按量付费。

**Saturn Cloud 4 个 Cluster 选项**（创建 Workspace 时选择）：

| Cluster            | 特点                                 | 最便宜 GPU     |
| ------------------ | ------------------------------------ | -------------- |
| **Shadeform**      | GPU 聚合器，30+ 云供应商，最便宜 GPU | A6000 $0.50/hr |
| **AWS Ohio**       | NVIDIA GPU + CPU，稳定               | T4 $0.80/hr    |
| **Nebius Finland** | H100，欧洲，容量有限                 | —              |
| **Nebius KC**      | H200/B200/RTX6000，美国，容量有限    | —              |

**Shadeform Cluster GPU 价格**（通过 Saturn Cloud 调用，2026-08-20 CDP 实测）：

| GPU        | 供应商         | 地区           | 价格         | VRAM | RAM   | vCPUs |
| ---------- | -------------- | -------------- | ------------ | ---- | ----- | ----- |
| A6000      | Hyperstack     | Montreal       | **$0.50/hr** | 48GB | 56Gi  | 26    |
| RTX 4090   | Excess Supply  | Oslo           | **$0.60/hr** | 24GB | 68Gi  | 11    |
| RTX 5090   | Excess Supply  | Oslo           | **$0.65/hr** | 32GB | 112Gi | 11    |
| A4000      | Paperspace     | NY             | $0.80/hr     | 16GB | 43Gi  | 7     |
| L40S       | Massed Compute | DesMoines      | $0.88/hr     | 48GB | 69Gi  | 12    |
| L4         | Scaleway       | Paris/Warsaw   | $0.95/hr     | 24GB | 46Gi  | 7     |
| RTX6000Ada | Massed Compute | DesMoines      | $0.97/hr     | 48GB | 78Gi  | 11    |
| A10        | Lambda         | Dulles/SanJose | $1.29/hr     | —    | 184Gi | 28    |
| A100 80GB  | Hyperstack     | Montreal       | $1.35/hr     | 80GB | 112Gi | 26    |

**Shadeform 直销价格**（shadeform.com/prices，无 markup）：

| GPU          | 价格         |
| ------------ | ------------ |
| RTX 4090     | **$0.40/hr** |
| A6000        | $0.49/hr     |
| RTX 5090     | $0.65/hr     |
| L40S         | $0.69/hr     |
| RTX PRO 6000 | $0.99/hr     |
| A100 80GB    | $1.35/hr     |
| H100         | $1.66/hr     |
| H200         | $2.25/hr     |
| B200         | $3.74/hr     |

> **Shadeform 直销 vs Saturn 转售**：Shadeform 直销 RTX 4090 $0.40/hr，Saturn（通过 Shadeform cluster）$0.60/hr。Saturn 加了 ~50% markup。如需最便宜，直接用 Shadeform 平台（platform.shadeform.ai）。

**Saturn Cloud $5 Credit 使用情况**：

- $5.00 Saturn Cloud Credits（Pro upgrade 转换）
- 用完 $5 后扣信用卡，满 $10 才实际扣款
- $5 credit ≈ 6.25h T4 (AWS Ohio) 或 10h A6000 (Shadeform)
- **没有免费 GPU，全部按量付费**

### 腾讯云 CVM GPU 实例（付费）

**验证状态**：SecretId/SecretKey 已验证，可查询到广州、北京、上海、南京各可用区。GPU 实例需付费，无免费层。

**GPU 实例系列**（来源：[腾讯云 GPU 云服务器文档](https://cloud.tencent.com/document/product/560/19700)）：

| 系列       | GPU 型号           | GPU 显存 | 最小配置 vCPU | 最小配置 RAM | 适用场景                   |
| ---------- | ------------------ | -------- | ------------- | ------------ | -------------------------- |
| **GN7**    | NVIDIA T4          | 16GB×1~4 | 8 核          | 32GB         | 推理、视频编解码、图形处理 |
| **GN10X**  | NVIDIA V100        | 32GB×1~8 | 8 核          | 40GB         | 深度学习训练、高性能计算   |
| **GN10Xp** | NVIDIA V100 NVLink | 32GB×1~8 | 10 核         | 40GB         | 大规模训练（NVLink 互联）  |
| **GNV4**   | NVIDIA V100        | 16GB×?   | 12 核         | 44GB         | 计算型                     |
| **PNV4**   | NVIDIA?            | ?        | 28 核         | 116GB        | 计算型（PN 系列）          |
| **GT4**    | NVIDIA A100        | 40GB×1~8 | 16 核         | 96GB         | 大规模训练（A100 40GB）    |
| **BMGNV4** | NVIDIA?            | ?        | 208 核        | 768GB        | 裸金属 GPU（BM 系列）      |

**最小 GPU 实例（GN7.2XLARGE32）**：

- GPU: NVIDIA T4 × 1（16GB）
- CPU: Intel Xeon Platinum 8255C 2.5GHz, 8 vCPU
- RAM: 32GB DDR4
- 内网带宽: 3Gbps
- 适用：推理场景，T4 显存 16GB 与 Kaggle T4 一致

> ⚠️ **限制**：GPU 实例需要**备案**或**按量付费**才能创建，部分区域可能有库存限制。建议先在[价格计算器](https://buy.tencentcloud.com/price/cvm/calculator)查看实时价格。
>
> **EchoMimicV3 可行性**：GN7.2XLARGE32 (T4 + 32GB RAM) 与 Cloud Studio 规格相同，diffusers 0.31.0 + sequential_cpu_offload 可行。CVM 是标准 Linux 实例，比 Cloud Studio 更灵活（可 SSH + 装 Conda + 跑脚本），但需要付费。

### 国内 LLM API 免费额度对比（2026-08-19）

| 平台                 | 免费额度    | 刷新周期        | 模型     | 对项目有用？                  |
| -------------------- | ----------- | --------------- | -------- | ----------------------------- |
| 字节跳动（火山引擎） | 万级 token  | **每月刷新** ✅ | 豆包     | 未来可能（内容分类/自动写稿） |
| 阿里云百炼           | 100万 token | 一次性          | 通义千问 | 同上                          |
| 腾讯混元             | 50万 token  | 一次性          | 混元     | 同上                          |
| 华为云 AgentArts     | 200万 token | **一次性**      | 盘古     | 同上                          |
| 百度 AI Studio       | 文心一言    | 需积分          | ERNIE    | 仅支持 PaddlePaddle           |

> **项目当前不需要外部 LLM API token**。VLM 使用本地 mlx-vlm（Qwen3-VL-8B），RAG 使用本地 Ollama（bge-m3），无外部 LLM API 调用。几百万 token 用起来很快，目前无需求。

---

## TTS 引擎 GPU 成本与节约策略（Issue #179, 2026-09-05）

### 实测成本复盘

Issue #179 测试 3 个远程 TTS 引擎时直接上 Modal A100-40GB ($2.10/h)，**违反了先用 Kaggle 免费的原则**。复盘：

| 引擎         | 模型大小 | 实际显存需求 | A100 是否必要     | 估算浪费  |
| ------------ | -------- | ------------ | ----------------- | --------- |
| VoxCPM2      | 0.5B     | ~4-6GB       | ❌ T4 16GB 够用   | ~$0.35    |
| CosyVoice3   | 0.5B     | ~6-8GB       | ❌ T4 16GB 够用   | ~$0.50    |
| Fish S2      | 4B       | ~16-20GB     | ⚠️ L4 24GB 可能够 | ~$0.70    |
| **合计浪费** |          |              |                   | **~$1.5** |

### 正确的 GPU 调用顺序（必须遵守，2026-09-05 用户指定；2026-12-08 增补 ZeroGPU 短任务档）

```
0. HF ZeroGPU（Free 5 min/天，首次使用后 24h 重置） ← 单条 ≤60s 的试听/短句，当日先用掉
1. Kaggle T4 16GB（免费，30h/周刷新）      ← ≤16GB 显存需求首选（批量/长音频）
2. AtomGit NPU 910B 64GB（免费，1000核时/月刷新） ← 非 CUDA 模型/16-64GB 显存需求
3. Modal T4 15GB（$30/月，余额少省用）       ← Kaggle 不够/不方便时
4. AMD 开发者平台（ROCm，待确认额度）        ← ROCm 生态验证
5. ModelScope AMD GPU 192GB（100h 一次性）   ← 192GB 大显存一次性验证
6. Modal L4/A10G/A100（付费，从便宜档开始）  ← 以上都不够时
7. AutoDL RTX 4090（¥1.88/h）               ← 长时间或付费备选
8. SpiderAI RTX 5090 32GB（$0.60/GPU/h）     ← 付费兜底（仅排最后）
```

**判断标准**：先估算模型显存（参数量 × 2 bytes for fp16 / × 4 for fp32 + 生成缓冲），≤16GB 走 Kaggle；单条 ≤60s 的试听先走 ZeroGPU（§0 第 3 档）；16-64GB 且非 CUDA 优先 AtomGit NPU。

### TTS 引擎显存估算参考

| 引擎         | 参数量 | fp16 显存 | fp32 显存 | 推荐 GPU     |
| ------------ | ------ | --------- | --------- | ------------ |
| VoxCPM2      | 0.5B   | ~2GB      | ~4GB      | Kaggle T4 ✅ |
| CosyVoice3   | 0.5B   | ~2GB      | ~4GB      | Kaggle T4 ✅ |
| Qwen3-TTS    | 0.6B   | ~2.5GB    | ~5GB      | Kaggle T4 ✅ |
| IndexTTS-2.5 | ~4B    | ~8GB      | ~16GB     | Kaggle T4 ⚠️ |
| Fish S2      | 4B     | ~8GB      | ~16GB     | Kaggle T4 ⚠️ |
| Zonos        | ~3B    | ~6GB      | ~12GB     | Kaggle T4 ✅ |

### 本地硬件可行性

| 硬件               | 显存      | bf16    | 可跑引擎                                          |
| ------------------ | --------- | ------- | ------------------------------------------------- |
| Apple M2 Pro (MPS) | 32GB 统一 | ✅      | F5-MLX ✅ Zonos ✅(fallback) IndexTTS ✅ Qwen3 ✅ |
| GTX 1080 (Pascal)  | 6GB       | ❌      | VoxCPM2 ⚠️(fp32 勉强) CosyVoice3 ❌(需 bf16)      |
| Kaggle T4 (Turing) | 16GB      | fp16 ✅ | VoxCPM2 ✅ CosyVoice3 ✅ Zonos ✅ Fish S2 ⚠️      |

### 节约原则（2026-09-05 更新）

1. **本地优先**：MPS 能跑的先本地跑（F5/Zonos/IndexTTS/Qwen3），零成本
2. **ZeroGPU 试短句**：单条 ≤60s 的 TTS 试听先走 ZeroGPU（Free 5 min/天，24h 重置，当日先用掉）
3. **Kaggle 其次**：批量/长音频的远程 GPU 必先试 Kaggle T4（免费 30h/周刷新）
4. **AtomGit NPU 第三**：非 CUDA 模型或 16-64GB 显存需求，1000 核时/月刷新
5. **Modal 省用**：Kaggle/AtomGit 不够才上 Modal，余额少从最便宜档开始
6. **AMD 开发者平台/ModelScope**：一次性额度，用于大显存验证（192GB）
7. **批量串行**：同容器内串行跑多个段，摊销冷启动
8. **权重持久化**：Modal Volume / Kaggle Dataset / AtomGit 持久化存储 存权重，避免重复下载
