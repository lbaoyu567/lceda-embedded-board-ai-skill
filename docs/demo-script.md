# 演示视频分镜脚本（录屏照录版）

> 发布简介必须保留话题：`#嘉立创EDA AI生态热身赛`
> 不要求露脸或专业剪辑；清晰展示真实输入、操作过程与可核验结果即可。目标时长 **3–5 分钟**。
> 录制前确认：嘉立创 EDA 专业版已打开并登录；终端在仓库根目录 `M:\Doubao\lceda-embedded-board-ai-skill`；`out/` 三案例产物已生成。

## 录制准备清单

- [ ] 专业版保持运行，CLI 桥接连通（镜头 2 用 `detect.ps1 -Doctor` 验证）；
- [ ] 终端字号调大、隐藏无关窗口；备好两段需求文本（案例 1、案例 2）；
- [ ] 备好仓库地址：`https://github.com/lbaoyu567/lceda-embedded-board-ai-skill`；
- [ ] 模型记录位置：`out/model-case-*/`（豆包）、`out/model-case-*-ds/`（DeepSeek）。

## 分镜表

| 镜号 | 时长 | 画面 / 操作 | 执行命令 | 口播要点 | 可核验证据 |
| --- | --- | --- | --- | --- | --- |
| 0 片头 | 15s | 标题卡：作品名 + 一句话定位 | — | 「嵌入式板卡 AI 设计助手：自然语言描述板卡需求，Agent 经嘉立创 EDA CLI 完成建工程、放器件、连线、DRC/网表校验与制造资料导出，支持增量改版。」 | 作品名、赛道（AI Agent） |
| 1 场景痛点 | 25s | 口述 + 仓库目录切到 `cases/`、`scripts/` | — | 用户是做 STM32/ESP32/单片机小板的嵌入式工程师与爱好者；痛点是建工程、放器件、连线命名、跑 DRC、出 BOM/Gerber 等流程化重复劳动。本工具把流程化链路交给 Agent，工程师保留需求决策与选型复核。 | 仓库结构、`cases/` 三案例目录 |
| 2 环境探测 | 20s | 终端运行探测脚本，展示版本与桥接状态 | `pwsh -File cli/detect.ps1 -Doctor` | 先验证本机专业版与 CLI 桥接：`connected:true`、`versionMatch:true`，版本 4.1.128，保证后续可复现。 | 输出 `connected` / `versionMatch` 为 true |
| 3 模型链路 | 35s | 终端跑模型解析，展示返回的板卡配置 JSON（器件角色、电源轨、网络连接） | `node scripts/model-parse.js --provider doubao --requirement "做一块 Type-C 供电的 LED 指示板，带按键和状态指示灯"` | 需求先进模型适配层，解析成结构化板卡配置；料号、坐标、精确引脚留给库检索与布局环节补齐，模型不臆造选型。已实测两家：豆包 2.1-lite、DeepSeek flash（V4.1-Flash-1214）。 | 产物 `out/model-case-1-led-board/model-result.json`，`ok:true`、errors 0；可再切 `--provider deepseek` 展示第二家 |
| 4 案例 1：LED 指示板 | 50s | 运行案例 1 编排；依次展示回读器件/网络、DRC、导出文件 | `pwsh -File tests/run-cases.ps1 -Case case-1-led-board` | 一句话生成极简 LED 板：Type-C 供电、限流电阻、按键、状态指示灯；CLI 建工程 → 放器件 → 连线与网络标签 → DRC → 同步 PCB → 导出 BOM/Gerber/坐标/网表。 | `out/case-1-led-board/`：BOM、Gerber、贴片坐标、网表；网表成员与设计一致 |
| 5 案例 2：MCU 最小系统板 | 55s | 运行案例 2；展示主控、LDO、去耦、SWD 口、复位按键、指示灯；电源轨与信号网络 | `pwsh -File tests/run-cases.ps1 -Case case-2-mcu-minimal` | 真实最小系统板：STM32F103C8T6 主控、AMS1117-3.3 LDO、多路去耦、SWD 下载口、复位按键上拉、用户指示灯、Type-C 供电；电源轨 +5V / 3V3 / GND，串口引出标签。网表读取并逐网络核对。 | 12 器件、44 条导线 + 44 个网络标签；`out/case-2-mcu-minimal/` BOM/网表/Gerber/坐标；原理图 DRC 无 error（仅悬空/版式 warn） |
| 6 案例 3：增量改版 | 40s | 运行案例 3；展示基线锁定部分未动，新增按键 + LED 就位，复验 DRC 与网表 | `pwsh -File tests/run-cases.ps1 -Case case-3-revision` | 在案例 2 原工程上增量改版：加一路用户按键（PB0）+ 一路 LED（PB1，带限流）。已锁定的电源、主控、下载口、原排针保持不变；脚本闭环复验基线位号不丢失、锁定网络成员不减少、增量器件与网络就位。 | 基线 12 位号 + 增量 SW2/R3/LED2；新增网络 `KEY_IN`、`LED2_DRIVE`、`LED2_ANODE`；`out/case-3-revision/` |
| 7 边界与异常 | 30s | 切到验收表 / 案例 md，说明遗留项与边界 | — | 诚实说明边界：不做 DDR/差分等高速布线；不替代工程师做选型最终判断；PCB 源数据部分接口为 alpha，必要时回退画布 API；预览图在 beta 下无可用帧，以 BOM/Gerber/坐标/网表为可核验结果。DRC 中悬空脚、未用 IO 属预期 warn，非错连。 | `docs/acceptance-checklist.md`；案例 md 的 DRC/预览图备注 |
| 8 完成情况与复现 | 25s | 展示验收表勾选、仓库 README、模型记录目录 | `pwsh -File tests/run-cases.ps1`（一键三例，可选） | 对照验收表：三个可运行案例、模型两家实测通过、开源交付齐全。复现路径：装专业版 → 克隆仓库 → `detect.ps1 -Doctor` 探测 → `run-cases.ps1` 跑案例；模型记录见 `out/model-case-*/` 与 `*-ds/`。 | README 复现步骤、兼容表；验收表 A4/A5/B1 为 ✅ |

## 讲解口径（避免口误）

- **器件数区分两层**：CLI 编排案例以脚本放置位号为准（案例 2 为 12 器件）；模型解析产物的器件/网络数是模型层输出，两家各有采样波动，以 `model-result.json` 为准，不要在视频里把两套数字混说。
- 模型实测数据：豆包 `doubao-seed-2-1-lite-260915` 6/12、15/41、13/29；DeepSeek `deepseek-flash`（V4.1-Flash-1214）6/12、15/43、7/15，均 errors 0。
- 不承诺高速布线、不承诺自动选型最终结论；定位是流程化助手 + 复核留痕。

## 视频简介模板

```
#嘉立创EDA AI生态热身赛

嵌入式板卡 AI 设计助手：自然语言描述需求，经嘉立创 EDA CLI 完成建工程、放器件、连线、DRC/网表校验与制造资料导出，支持增量改版。
案例：1) 极简 LED 指示板 2) STM32 最小系统板 3) 增量改版。
模型：豆包 Doubao-Seed-2.1-lite（doubao-seed-2-1-lite-260915）；DeepSeek flash（V4.1-Flash-1214）。
仓库与复现说明：https://github.com/lbaoyu567/lceda-embedded-board-ai-skill
```
