# 轻量 iPhone Mirroring 工具候选评测（2026-12-07）

> **调研日期**：2026-12-07
> **目标**：记录 4 个轻量 iPhone Mirroring 自动化候选工具（phone-harness / mirroir-mcp / iphone-control / iphone-mirror-mcp）的版本、手动试用结果与下一步评测维度，支撑 `docs/tools-catalog.md`「候选 Skills（通用）」里的工具画像。
> **来源**：#1183 的 2026-12-07 评测评论与 session 收口记录。
> **下游票**：#1183（真机 iPhone 自动化发布长期方案票）。
> **边界**：仅工具级初测，不锁组合、不做安全审计结论；四个工具均未通过「评估流程」的安全审计，记录中的手动试用为用户当次会话的调研例外，不构成安装准入先例，也不进入自动化链路。

## 候选与实测

| 工具 | 版本 / 许可 | 2026-12-07 实测 | 结论 |
| --- | --- | --- | --- |
| `mirroir-mcp` | 0.54.0 / Apache-2.0 | `doctor` 11 passed / 1 warned（Homebrew 无法确认 `embacle-ffi` 版本）；OCR 27 boxes，窗口 365×667 portrait；暂停后可恢复 | 目前最完整，优先做业务实测 |
| `iphone-control` | git HEAD / 见仓库 LICENSE | `find` 返回窗口/内容 bounds；`screenshot` 生成 PNG；`read-all.sh` 读出 24 行、跨 3 页 | 轻量读屏可用，适合扫三屏/长列表 |
| `phone-harness` | 0.3.3 / MIT | 权限、窗口、截图均 PASS；Vision OCR 初测抛 `ValueError: NSInvalidArgumentException - key does not exist`（`ocr.py` 把空字典 `{}` 传给 `initWithURL_options_`，macOS 27.2.1 / pyobjc 13.1 下触发）；本地改为 `None` 后 `doctor` 全绿，`screen()` 读出 26 个文字框 | 修通读屏；补丁未上游化 |
| `iphone-mirror-mcp` | 0.3.0（提交 `c24e972d`）/ 见仓库 LICENSE | `uv sync` + `build-native.sh` 通过；`doctor` 返回 `ok:true` 但 `healthy:false`（缺 `cliclick`，taps/scroll/typing 禁用）；`mirror-ctl screenshot --out` 出图成功，`mirror-ctl ocr --image` 读出文字框 | 补 `cliclick` 后才能完整测 |

## MCP 收费口径

- MCP 协议本身不收费。
- 上述 4 个本地 server/CLI 都是开源本地运行，不按调用收费。
- 收费的是「云手机/托管机」：Phone Harness Cloud 这类托管 iPhone/Android 按机器/时长计费；本地 iPhone Mirroring 不需要买。

## 下一步评测维度

1. 安装与权限：`doctor` 是否能全绿；缺什么系统权限。
2. 读屏：`screen()` / `read-all.sh`（MCP `read_screen(all)`）能否稳定读出中文、滚动列表、三屏轮播。
3. 输入：tap / scroll / swipe / type 是否能落在正确元素；中文输入是否可用。
4. 稳定性：窗口落到其他应用后面、连接暂停、iPhone 解锁后能否恢复。
5. 速度：一次「打开计划页 → 扫三屏 → 回到发布页」耗时。
6. 维护性：版本活跃度、issue/PR、与当前 macOS 的兼容性。

## 未做

- 真实「真实生活分享计划」三屏上的 tap/swipe/scroll/type 与发布后回读。
- MCP 客户端正式接入配置与版本固定。
- 网络出口/权限审计（安全审计未开始）。
- phone-harness 补丁上游 PR。