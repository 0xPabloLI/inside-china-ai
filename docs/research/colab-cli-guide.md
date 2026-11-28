# Colab CLI 操作指南

> **创建时间**：2026-08-21
> **目的**：Colab CLI 的安装、认证、使用方式和限制
> **状态**：✅ 已验证（v0.6.0，ADC 认证，全链路通过）
> **下游票**：#1537（Colab TTS 模型预置缓存）

---

## 安装

```bash
pip3 install --break-system-packages google-colab-cli
```

**兼容性修复**：需降级 `jupyter-kernel-client<1.0`（v1.0.1 API 变更导致 `KernelClient` 找不到）：

```bash
pip3 install --break-system-packages 'jupyter-kernel-client<1.0'
```

## 认证（ADC）

```bash
gcloud auth application-default login \
  --scopes=openid,cloud-platform,userinfo.email,colaboratory
```

完成后 `~/.config/gcloud/application_default_credentials.json` 生成，Colab CLI 用 `--auth=adc` 自动读取。

## 常用命令

| 命令             | 用途                                           | 示例                                                             |
| ---------------- | ---------------------------------------------- | ---------------------------------------------------------------- |
| `colab run`      | 一键运行脚本（provision → execute → teardown） | `colab --auth=adc run --gpu T4 script.py`                        |
| `colab new`      | 创建新 session（保持运行）                     | `colab --auth=adc new --gpu T4 --session my-session`             |
| `colab exec`     | 在已存在的 session 中执行命令                  | `colab --auth=adc exec --session my-session "python script.py"`  |
| `colab install`  | 在 session 中安装依赖                          | `colab --auth=adc install --session my-session pip bitsandbytes` |
| `colab download` | 从 session 下载文件                            | `colab --auth=adc download --session my-session output.mp4`      |

### `colab run` 详解（最常用）

```bash
colab --auth=adc run --gpu T4 script.py
```

**流程**：provision VM → 执行脚本 → 自动 teardown

**优点**：一行命令完成，不需要手动管理 session
**缺点**：执行完自动销毁，下载产物需要用 `colab new` + `exec` + `download` 分步操作

### `colab run` + `--keep` 模式（长任务）

```bash
# 1. 创建持久 session
colab --auth=adc new --gpu T4 --session echomimic-nf4

# 2. 安装依赖
colab --auth=adc install --session echomimic-nf4 pip bitsandbytes accelerate

# 3. 执行脚本
colab --auth=adc exec --session echomimic-nf4 "python /content/script.py"

# 4. 下载产物
colab --auth=adc download --session echomimic-nf4 output.mp4

# 5. 销毁 session
colab --auth=adc delete --session echomimic-nf4
```

## GPU 选项

| GPU  | 命令参数     | VRAM   | CPU RAM                          | 套餐        |
| ---- | ------------ | ------ | -------------------------------- | ----------- |
| T4   | `--gpu T4`   | 14.6GB | 12GB（免费）/ 32GB（Pro $10/月） | 免费        |
| L4   | `--gpu L4`   | 22.5GB | 32GB                             | Pro         |
| A100 | `--gpu A100` | 40GB   | 52GB                             | Pro+ $50/月 |

> Colab 的 T4 是**单卡**（不像 Kaggle 可通过 metadata 申请双卡）。

## Colab vs Kaggle 对比

| 维度     | Kaggle                           | Colab CLI                   |
| -------- | -------------------------------- | --------------------------- |
| GPU 分配 | T4 ×2（metadata）                | T4 单卡                     |
| CPU RAM  | 29GB（固定）                     | 12GB（免费）/ 32GB（Pro）   |
| 免费额度 | 30h/周刷新                       | 不固定，空闲 90min 断连     |
| 自动化   | CLI push → status → output       | `colab run` 一键            |
| 模型数据 | Dataset 挂载（`/kaggle/input/`） | 需从 HuggingFace/Drive 下载 |
| 脚本格式 | 自包含单文件                     | 自包含单文件（同样需要）    |
| 时长限制 | 12h/kernel                       | 90min 空闲断连（Pro 24h）   |

## Colab 脚本 vs Kaggle 脚本

两者**都需要自包含单文件**——区别在于数据获取方式：

- **Kaggle**：模型打包成 Dataset，挂载到 `/kaggle/input/`（只读），脚本直接读取
- **Colab**：脚本运行时从 HuggingFace `snapshot_download` 下载模型（Colab 有快速互联网）

所以 Colab 脚本结构和 Kaggle 脚本一样，只是模型路径不同：

- Kaggle: `/kaggle/input/echomimicv3-flash/...`
- Colab: `/content/models/flash/...`（运行时从 HuggingFace 下载）

### CosyVoice3 模型预置缓存（#1537）

`colab run` 是 ephemeral VM，不能依赖交互式 `colab drivemount`。CosyVoice3 的缓存因此是一个**可由脚本非交互拉取的 tar/zip 归档**：

- 归档里必须包含 `cosyvoice3.yaml`，可以在任意子目录；脚本会自己找到它的根目录并 symlink 到 `/tmp/cosyvoice3-model`。
- 来源二选一：
  - `COSYVOICE3_COLAB_MODEL_CACHE_URL`：可直接下载的 URL；HuggingFace 必须用 `/resolve/<40 位 commit>/<file>` 的不可变地址，`/resolve/main/` 会被消费端拒绝；
  - `COSYVOICE3_COLAB_MODEL_CACHE_GDRIVE_ID`：公开 Google Drive 文件 ID（`gdown --id`，必须是文件，不是文件夹）。
- **必须同时设置 `COSYVOICE3_COLAB_MODEL_CACHE_SHA256`**（归档的 64 位 sha256，来自构建日志 `CACHE_SHA256=`）。消费端在解压前校验摘要：缺失或不匹配都按缓存缺失处理、回退 HuggingFace。归档里的 `llm.pt`/`flow.pt`/`hift.pt` 会被 CosyVoice3 `torch.load` pickle 反序列化，未校验的公开归档等于在带 ADC 凭据的 VM 上执行外部字节码。
- 两个来源都不设时保持原行为：从 `FunAudioLLM/Fun-CosyVoice3-0.5B-2512` `snapshot_download`。
- 缓存命中会在 stdout 打 `model cache hit: ...`；归档损坏或缺 `cosyvoice3.yaml` 时回退 HuggingFace，不阻断推理。下载 5.4GB 归档时每 100MB 打一行进度，另有 30s 心跳线程，让会话在长时间静默下载期间不被 `colab run` 的静默上限当成断连（#1537 首次真机 smoke 就在 10min 静默处挂掉）。
- wetext frontend 目前仍由 `modelscope` 下载；如果要一起缓存，把 wetext 目录打进归档并在脚本里设置对应 cache 路径（后续再扩展）。
- **已发布归档**（2026-11-28，dataset commit `b7f2473`）：`https://huggingface.co/datasets/0xpabloli/cosyvoice3-colab-cache/resolve/b7f24734b296b1a493a780d0be31538cc1aa759b/cosyvoice3-model-cache.tar`，5.43GB，sha256 `8be29d68fa14259d1247a8b9b5f46793527bd78a402bc8807e877187195b2b5b`。归档只含 CosyVoice3 初始化会 `torch.load`/`onnxruntime` 读到的 7 个路径（`cosyvoice3.yaml`、`CosyVoice-BlankEN/`、`campplus.onnx`、`speech_tokenizer_v3.onnx`、`llm.pt`、`flow.pt`、`hift.pt`）；完整 HF snapshot 是 9.7GB（还含 `llm.rl.pt`、`flow.decoder.estimator.fp32.onnx`、`*.batch.onnx`，该路径不读）。票面原先写的「约 2GB」是估值，实际按用量表为准。
- **重建/换托管**：`scripts/short-video/kaggle/push-model-cache-build.sh`。它在 Kaggle 侧从 `xpabloli/cosyvoice3-model`（已挂载）打包并上传到 `0xpabloli/cosyvoice3-colab-cache`，不占本机带宽/Colab 配额；每次构建用唯一 kernel slug，token 只出现在私有构建 kernel 里，脚本在成功、失败、超时、Ctrl-C 任一终点都会删掉该 kernel。重建后 URL（commit 变了）和 `CACHE_SHA256` 都要同步更新。换 token 时优先用只对该 dataset 有写权限的 fine-grained token。

## 限制

- **免费版**：T4 14.6GB，12GB CPU RAM，不固定时长，空闲 90min 断连
- **Pro $10/月**：T4/P100，32GB CPU RAM（对 bitsandbytes 量化关键）
- **Pro+ $50/月**：A100 40GB，52GB CPU RAM
- Pro ($10/月) 和 Gemini Advanced ($20/月) 是不同产品，Gemini 不含 Colab Pro+

## 代理配置

Colab CLI 需要通过 HTTP 代理访问 Google 服务。在 macOS TUN 模式下：

- **正确用法**：`HTTPS_PROXY=http://127.0.0.1:<port> NO_PROXY=colab.research.google.com,.googleusercontent.com,.colab.dev,127.0.0.1,localhost colab --auth=adc run --gpu T4 script.py`（下文实测的配方；`socks5h://` 会被 CLI 的 WebSocket 拒绝）
- **端口获取**：`scutil --proxy` 查看当前系统代理端口（两个 Clash 客户端轮用，端口不同）
- **2026-11-28 实测（#1537 smoke）**：`http://127.0.0.1:<port>` 对 `colab.research.google.com` 间歇性失败（12 次探测 6 次 `000`；CLI 的 KEEP 心跳在 iter=6 报 `ProxyError`，5–10 分钟后会话被回收，`colab run` 报 `Connection was lost`）。**把 Colab 域名绕过代理**、其余域名继续走代理，最稳：
  `HTTPS_PROXY=http://127.0.0.1:<port> NO_PROXY=colab.research.google.com,.googleusercontent.com,.colab.dev,127.0.0.1,localhost`
  TUN 直连 Colab 12/12 通；`oauth2.googleapis.com` 仍需代理，所以 `HTTPS_PROXY` 不能删。SOCKS5（`socks5h://`）对普通请求稳定，但 CLI 的 WebSocket 不支持 socks 环境变量，会直接掉线，别用。
- **不要用 `NO_PROXY` 绕过 OAuth/普通 API** — 只绕过 `colab.research.google.com`、runtime 的 `.colab.dev` 与 `*.googleusercontent.com`；`oauth2.googleapis.com` 直连会超时。
- **长任务必须设 `--timeout`**：默认 30 秒，长时间推理设 `--timeout 36000`（10 小时）；它是**静默上限**不是总时限（静默原因与心跳见上文「CosyVoice3 模型预置缓存」）。
- **已知问题**：某些代理客户端会断开带 `Authorization` header 的 POST 请求。如果遇到 `ProxyError: RemoteDisconnected`，切换到另一个 Clash 客户端即可

### `colab exec` vs `colab run`

- `colab run`：ephemeral session，执行完自动 teardown。适合短脚本
- `colab exec --session NAME --file script.py --timeout 36000`：在持久 session 中执行。适合长任务
- `colab exec` 的 WebSocket 连接在 `pip install -q`（静默模式）时可能因长时间无输出而超时。脚本中避免用 `-q`，或用 `colab run` 替代

### Zombie Assignment 清理

**现象**：`colab run`/`colab new` 报 `TooManyAssignmentsError: Precondition Failed`（HTTP 412），但 `colab sessions` 显示无活跃 session。

**原因**：之前失败的请求在 Google 服务器端留下了未释放的 VM assignment（zombie）。CLI 的 `sessions` 命令只显示已建立的连接，看不到这些 zombie。

**清理方法**：直接用 Python 调用 Colab CLI 内部 API：

```bash
NO_PROXY="*" HTTPS_PROXY="" HTTP_PROXY="" python3 -c "
import sys; sys.path.insert(0, '/opt/homebrew/lib/python3.14/site-packages')
from colab_cli.common import state
from colab_cli.auth import AuthProvider
state.auth_provider = AuthProvider.ADC
assignments = state.client.list_assignments()
print(f'Found {len(assignments)} assignments')
for a in assignments:
    print(f'  {a.endpoint}')
    state.client.unassign(a.endpoint)
    print(f'    -> cleaned')
"
```

## MCP 集成

Colab MCP 已配置在 CatPaw 全局 MCP 设置中（`mcopilot_mcp_settings.json`）。
配置：`uvx git+https://github.com/googlecolab/colab-mcp`，timeout 30s。

## Design Decisions & References

- Colab CLI SKILL.md: https://github.com/googlecolab/google-colab-cli/blob/main/skills/colab-operator/SKILL.md
- 配置全过程记录：`docs/archive/handoff-cloud-gpu-kaggle-setup.md`
