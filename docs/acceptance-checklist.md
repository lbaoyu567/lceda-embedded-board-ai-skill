# 目标验收表（Acceptance Checklist）

> 对照《立项提案》逐项核验。状态：⬜ 未开始 / 🔄 进行中 / ✅ 通过 / ⚠️ 受限通过（需在备注说明限制）。
> 核验环境：嘉立创 EDA 专业版 `lceda-pro`，本机实测 4.1.128；CLI 桥接 `doctor` connected、`versionMatch` 为 true。

## A. 环境与可复现性

| 编号 | 验收项 | 核验方式 | 状态 | 备注 |
| --- | --- | --- | --- | --- |
| A1 | 本机可探测到专业版安装并取得可执行路径 | 运行 CLI 探测脚本，输出 installDir / executable / version | ✅ | 本机实测：`I:\lceda-pro\lceda-pro.exe` 4.1.128（大陆版 lceda-pro） |
| A2 | CLI 桥接连通且版本一致 | `doctor` 返回 `connected:true`、`versionMatch:true` | ✅ | 本机已实测通过；运行模式 ONLINE |
| A3 | 仓库含安装步骤、运行命令、各案例预期结果 | README + `cases/` 目录可照做复现 | 🔄 | 案例 1 命令与预期已落 `cases/case-1-led-board/case.md`；README 复现步骤待随案例 2/3 补齐 |
| A4 | 至少 3 个可运行测试案例 | `tests/` 可一键跑通案例 1/2/3 | ✅ | 案例 1（LED 指示板）、案例 2（STM32 最小系统板）、案例 3（增量改版）均端到端跑通 |
| A5 | 使用模型的作品留有可复现运行记录 | 记录模型厂商、名称、版本、样例、预期结果、运行命令 | ✅ | 已实测通过两家：① 豆包方舟 `doubao-seed-2-1-lite-260915`（2.1-lite，260915）6/12、15/41、13/29；② DeepSeek `deepseek-flash`（后端 V4.1-Flash-1214）6/12、15/43、7/15；各三例 errors 0（器件数随采样略有波动，以产物为准）；记录见 `out/model-case-*/` 与 `*-ds/`，命令见 README 兼容表。本地 Ollama 路线已评估：本机无 AVX2、显存 1GB、内存余量约 3GB，不满足，仅预留接入口 |

## B. 生成工作流

| 编号 | 验收项 | 核验方式 | 状态 | 备注 |
| --- | --- | --- | --- | --- |
| B1 | 自然语言需求可结构化为板卡配置 | 输入描述 → 输出配置 JSON（主控/供电/接口/外设） | ✅ | 豆包 2.1-lite 三例真实解析通过：需求文本 → 板卡配置 JSON（电源轨/器件角色/网络连接），schema errors 0；料号/坐标/引脚由库检索与布局环节补齐，模型不臆造选型参数 |
| B2 | 可在 CLI 中新建/打开工程并取得工程身份 | `invoke` 回读 projectId、原理图、图页、PCB | ✅ | 案例 1 实测：建工程 → `openProject` 激活 → 回读 Schematic1/P1/PCB1 |
| B3 | 器件按配置放置并写回位号/属性 | 回读器件清单与位号 | ✅ | 4 器件 USB1/R1/LED1/SW1，位号与 LCSC 料号写回 |
| B4 | 导线与网络标签按电源/地/接口命名 | 回读网络标签与网络名 | ✅ | 10 导线 + 10 标签；网络 +5V / GND / LED_ANODE |
| B5 | 等待持久化/画布一致屏障后再读校验结果 | 脚本中调用对应 wait 屏障，不读陈旧快照 | ✅ | 已用 `waitForAllDocsConsistent`、`waitForDocumentReady`、`waitForPersistReady` |

## C. 校验闭环

| 编号 | 验收项 | 核验方式 | 状态 | 备注 |
| --- | --- | --- | --- | --- |
| C1 | 原理图 DRC 可执行并返回结果 | `SCH_Drc.check`，回读错误条目 | ✅ | 案例 1 回读 1 条 `CHECKFLOATPIN` warn（浮脚），无 error |
| C2 | PCB DRC 可执行并返回结果 | `PCB_Drc.check/checkDetailed/getDrcResult` | ✅ | 案例 1 回读 1 条 `Connection Error`（未布线飞线） |
| C3 | 网表可读取并做一致性核对 | `SCH_Netlist` / `PCB_Net` / `netlistComparison` | ✅ | 案例 1：4 位号三网络一致；案例 2：12 位号无缺失，+5V/3V3/GND/复位/SWD/指示灯/串口网络引脚归属核对一致 |
| C4 | 发现违规可定位并回改复验 | 记录违规项 → 修改 → 复验结果 | ✅ | 案例 3 覆盖：基线网表快照 → 增量追加 → 锁定成员比对复验（基线位号/锁定网络不得丢失，增量网络成员须一致），断言通过 |
| C5 | 最终 DRC 清零，或遗留项被明确标注 | 验收记录注明遗留原因 | ⚠️ | 浮脚（CC/EH/按键对角）与未布线连接提示均已在案例记录注明；布线完成后复验 |

## D. 制造资料导出

| 编号 | 验收项 | 核验方式 | 状态 | 备注 |
| --- | --- | --- | --- | --- |
| D1 | BOM 导出成功且文件落盘 | `getBomFile`，回读文件存在与内容 | ✅ | PCB 侧生成：案例 1 6968B（4 器件）、案例 2 7519B（12 器件）、案例 3 7521B（15 器件）；不传过滤规则（beta 传规则会误滤空表） |
| D2 | Gerber 导出成功 | `getGerberFile` | ✅ | 案例 1 10951B、案例 2 15727B、案例 3 17069B；铜箔/丝印/阻焊/钢网/板框/钻孔/飞针层齐全 |
| D3 | 坐标（Pick&Place）导出成功 | `getPickAndPlaceFile` | ✅ | 案例 1 7205B（4 位号）、案例 2 8211B（12 位号）、案例 3 8422B（15 位号），单位 mm |
| D4 | 网表文件导出成功 | `getNetlistFile` | ✅ | 案例 1 2671B、案例 2 12864B、案例 3 15398B，网络归属核对一致 |
| D5 | 预览图（原理图/PCB）导出成功 | `exportImage` / `getExportDocumentFile` | ⬜ | beta 下 `exportImage()` 无可用帧返回 null；待板框/布局后评估 |

## E. 案例验收

| 案例 | 验收要点 | 状态 | 实测记录 |
| --- | --- | --- | --- |
| 案例 1 极简 LED 指示板 | 全链路生成 + 校验 + 导出 | ⚠️ | `cases/case-1-led-board/case.md`；建工程→放器件→连线标签→DRC→网表→同步 PCB→导出 BOM/Gerber/坐标/网表跑通；预览图受限，DRC 遗留项已标注 |
| 案例 2 MCU 最小系统板 | 多器件 + 电源/地网络 + 网表核对 + 预览图 | ⚠️ | `cases/case-2-mcu-minimal/case.md`；STM32F103C8T6 + AMS1117-3.3 + 去耦 + SWD 排针 + 复位 + 指示灯，12 器件 44 标签；原理图网络核对一致，PCB 未布线飞线与预览图受限，遗留项已标注 |
| 案例 3 增量改版 | 局部修改、未改动部分保留、改版复验 | ⚠️ | `cases/case-3-revision/case.md`；案例 2 基线上追加 SW2 按键 + R3 + LED2（PB0/PB1），15 器件；基线位号与 10 个锁定网络保留，增量网络复验一致；PCB 未布线飞线与预览图受限已标注 |

## F. 赛事合规项

| 编号 | 验收项 | 状态 |
| --- | --- | --- |
| F1 | GitHub 公开仓库，赛期内新建，保留连续真实提交记录 | ✅ | 公开仓库 `github.com/lbaoyu567/lceda-embedded-board-ai-skill`；提交从初始化到案例 1/2/3、模型适配层连续保留 |
| F2 | 中文 README 与目标验收表齐全 | ✅ | `README.md` + `docs/acceptance-checklist.md` + 各案例 `case.md` 齐全 |
| F3 | README 与演示视频简介含话题 `#嘉立创EDA AI生态热身赛` | 🔄 | README 标题下已含话题；演示视频简介待发布时按 `docs/filing-copy.md` 模板补话题 |
| F4 | 演示视频可正常查看，展示输入、操作、可核验结果、异常处理与限制 | ⬜ | 待录制；提纲见 `docs/demo-script.md` |
| F5 | 作品为赛期内新立项原创，未直接套用旧项目 | ✅ | 三个案例工程均由 CLI 脚本在赛期内新建生成；未搬运既有 CAN 终端等旧工程 |
