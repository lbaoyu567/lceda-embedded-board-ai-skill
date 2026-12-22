# 嵌入式板卡 AI 设计助手 · lceda-embedded-board-ai-skill

`#嘉立创EDA AI生态热身赛`

一个面向嵌入式小板子的 **Agent Skill**：用自然语言描述板卡需求，Agent 通过嘉立创 EDA 专业版内置 CLI 在编辑器中完成建工程、放器件、连线、DRC / 网表校验，并导出 BOM、Gerber、坐标、网表与预览图；需求变更时在原工程上增量改版并复验。

> 赛道：AI Agent 赛道 ｜ 作品形态：Agent Skill ｜ 底座：嘉立创 EDA 专业版 CLI（`.eprj3` 工程）
> 状态：**开发中**。功能与命令以本仓库 `docs/acceptance-checklist.md` 的实测记录为准。

## 它解决什么问题

嵌入式工程师画小板子时，大量时间花在建工程、放器件、连线、命名网络、跑 DRC、出制造资料这类流程化重复劳动上。本 Skill 把这条链路交给 Agent 调用 CLI 完成，工程师保留需求决策、选型复核和最终把关。

## 工作流

```
自然语言需求
   │  解析为板卡配置（主控 / 供电 / 下载口 / 按键 / 指示灯 / 排针 / 外设）
   ▼
CLI 建工程 → 放器件 → 连线与网络标签
   ▼
原理图 DRC · PCB DRC · 网表核对（等待一致屏障后读取）
   ▼
回改复验  →  导出 BOM / Gerber / 坐标 / 网表 / 预览图
   ▼
增量改版：在原工程局部修改，保留已锁定部分，复验受影响指标
```

## 环境要求

- 嘉立创 EDA 专业版（桌面客户端），版本 ≥ 4.1.70（本机实测 4.1.128，大陆版 `lceda-pro`）；
- 编辑器保持运行，CLI 桥接连通（`doctor` 显示 `connected:true`、`versionMatch:true`）；
- Node.js ≥ 18（本机 v22）；Git；
- 若走 Agent 链路：至少一家可调用的大模型（详见下文模型兼容表）。

## 快速开始

```powershell
# 1. 探测本机专业版安装与桥接状态
pwsh -File cli/detect.ps1

# 2. 运行已实现案例（自动新建 headless 会话，结束后自动关闭）
pwsh -File tests/run-cases.ps1

# 3. 单个案例
pwsh -File tests/run-cases.ps1 -Case case-1-led-board
# 等价于：
node scripts/run-case.js --case case-1-led-board
```

产物落在 `out/<案例>/`：BOM（xlsx）、Protel2 网表（.net）、Gerber 压缩包、贴片坐标（xlsx）与全链路 `result.json`。

## 测试案例

| 案例 | 目录 | 目标 | 状态 |
| --- | --- | --- | --- |
| 案例 1 极简 LED 指示板 | `cases/case-1-led-board/` | 全链路生成 → 校验 → 导出 | ✅ 已端到端跑通（预览图 beta 受限，DRC 遗留项已标注） |
| 案例 2 MCU 最小系统板 | `cases/case-2-mcu-minimal/` | 多器件、电源/地网络、网表核对、预览图 | ⚠️ 已端到端跑通（STM32F103C8T6 + LDO + 去耦 + SWD + 复位 + 指示灯；预览图 beta 受限，PCB 未布线飞线已标注） |
| 案例 3 增量改版 | `cases/case-3-revision/` | 局部修改、保留未改动部分、改版复验 | ⚠️ 已端到端跑通（基线上追加按键 + LED + 限流电阻，锁定部分保留、增量网络复验一致；预览图 beta 受限，PCB 未布线飞线已标注） |

每个案例目录包含：需求描述、配置 JSON、运行命令、预期结果、实测记录。

## 目录结构

```
lceda-embedded-board-ai-skill/
├── README.md                  # 本文件
├── SKILL.md                   # Agent Skill 定义（触发条件、工作流、规则）
├── LICENSE
├── docs/
│   ├── proposal.md            # 立项提案与目标
│   ├── acceptance-checklist.md# 目标验收表
│   └── demo-script.md         # 演示视频脚本提纲
├── cli/                       # CLI 探测与调用封装
├── model/                     # 模型适配层：自然语言 → 板卡配置 JSON
├── cases/                     # 可运行测试案例
├── scripts/                   # 供 invoke 执行的 JS 操作脚本
├── tests/                     # 案例运行与校验入口
└── tmp/                       # 临时产物（不入库）
```

## 模型兼容记录

适配层见 `model/`（OpenAI 兼容协议，原生 http/https，无第三方依赖）；离线契约自测：`node scripts/model-parse.js --dry-run --example case-1-led-board`。

| 厂商 | 模型名称 | 版本 | 样例 | 预期结果 | 运行命令 | 状态 |
| --- | --- | --- | --- | --- | --- | --- |
| DeepSeek | `deepseek-flash`（后端 DeepSeek-V4.1-Flash-1214） | V4.1-Flash-1214 | LED 指示板 / MCU 最小系统板 / 增量改版三例 | 三例均通过 schema 校验、errors 0；料号/坐标留空由库检索与布局补齐 | `node scripts/model-parse.js --provider deepseek --requirement "..."`（`--out` 指定产物目录） | ✅ 实测通过（2026-12-23）：6 器件/12 网络、15/43、7/15（器件数随采样略有波动，以产物为准）；记录见 `out/model-case-*-ds/model-result.json` |
| 豆包（火山方舟） | `doubao-seed-2-1-lite-260915`（Doubao-Seed-2.1-lite） | 260915 | LED 指示板 / MCU 最小系统板 / 增量改版三例 | 三例均通过 schema 校验、errors 0；料号/坐标留空由库检索与布局补齐 | `node scripts/model-parse.js --provider doubao --requirement "..."`（`--out` 指定产物目录） | ✅ 实测通过（2026-12-23）：6 器件/12 网络、15/41、13/29（器件数随模型采样略有波动，以产物为准）；记录见 `out/model-case-*/model-result.json` |
| Ollama（本地 / Cloud） | 本地 `qwen2.5:3b`；Cloud 如 `gpt-oss:20b` | 未实测 | 极简 LED 指示板需求 | 同上 | 本地：`--provider ollama --model qwen2.5:3b`；Cloud：`--provider ollama --base-url https://ollama.com/v1 --model gpt-oss:20b` | ⛔ 本地：本机无 AVX2、显存 1GB、内存余量约 3GB，不满足；Cloud：不支持结构化输出、免费额度有限，仅预留接入口 |

> 按赛事规则：使用模型的作品须提供可复现运行记录，至少验证一家厂商；实测通过的厂商越多，兼容性加分越多。已实测通过两家（豆包 2.1-lite、DeepSeek flash）；本地 Ollama 仅预留接入口。云端调用前先设置对应环境变量（`DEEPSEEK_API_KEY` / `ARK_API_KEY`）；本地 Ollama 无需 Key。

## 复现说明

1. 安装并登录嘉立创 EDA 专业版（≥4.1.70），保持编辑器运行；
2. 克隆本仓库；`cli/` 与 `scripts/` 仅用 Node 内置模块，无需安装第三方依赖；
3. 运行 `cli/detect.ps1` 确认桥接连通（`doctor` connected、versionMatch）；
4. 按 `cases/` 下各案例的命令运行，对照预期结果核对；
5. 导出资料落盘位置见各案例 `out/<案例>/` 与实测记录；
6. 模型 Key 申请、开通与环境变量配置见 [`docs/model-key-setup.md`](docs/model-key-setup.md)。

## 边界与限制

- 不做复杂高速布线（DDR / 差分阻抗调优）；布局布线以官方自动布线与基础整理为主；
- 不替代工程师做器件选型最终判断；
- PCB 源数据接口在部分版本为 alpha，必要时回退画布 API；具体可用性以本机 `doc api` 检索为准。

## 赛事合规

- 本作品为赛事期内新立项原创；GitHub 公开仓库保留从项目启动起的连续提交记录；
- 演示视频发布平台不限，评审期间保持可访问；
- 版权归创作者所有。
