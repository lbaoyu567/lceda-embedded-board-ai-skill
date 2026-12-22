# 立项提案：嵌入式板卡 AI 设计助手（Agent Skill）

> 参赛话题：`#嘉立创EDA AI生态热身赛`
> 赛事：嘉立创 EDA「AI 驱动硬件开发 — 工具生态热身赛」
> 赛道：**AI Agent 赛道**（作品形态：Agent Skill）

## 1. 基本信息

| 项 | 内容 |
| --- | --- |
| 项目中文名 | 嵌入式板卡 AI 设计助手 |
| 仓库名（建议） | `lceda-embedded-board-ai-skill` |
| 作品形态 | 可被主流 Agent 宿主加载的 Skill（CLI 封装 + 工作流 + 可运行案例） |
| 技术底座 | 嘉立创 EDA 专业版内置 CLI（本机实测版本 4.1.128，大陆版 `lceda-pro`） |
| 目标用户 | 做 STM32 / ESP32 / 单片机小板子的嵌入式工程师、电子爱好者 |
| 一句话目标 | 用自然语言描述一块嵌入式板的需求，Agent 经 EDA CLI 在专业版中生成原理图与 PCB，闭环完成 DRC / 网表核对，并导出 BOM、Gerber、坐标文件与预览图；需求变更时在原工程上增量改版并复验。 |

## 2. 背景与痛点

嵌入式工程师画小板子时，大量时间花在重复劳动上：建工程、放主控/电源/接口器件、连线、命名网络、跑 DRC、出 BOM 和制造文件。这些步骤高度流程化，适合由 Agent 调用 EDA CLI 完成；工程师保留需求决策、器件选型复核和最终把关。

本项目不追求"AI 自动设计复杂产品"，而是把**可流程化的板卡搭建—校验—出制造资料**这条链路做成一个可复现、可校验的 Agent Skill。

## 3. 项目范围

### 3.1 本期要做

1. **CLI 封装层**：探测本机专业版安装、会话管理、`invoke` 调用、结果解析与错误判定，统一 JSON 响应处理。
2. **板卡需求建模**：把自然语言需求结构化为主控、供电、下载/调试口、按键、指示灯、排针接口、外设等配置项。
3. **生成工作流**：建工程 → 放器件 → 连线/网络标签 → 原理图与 PCB 校验 → 导出制造资料。
4. **闭环校验**：原理图 DRC、PCB DRC、网表读取与一致性核对，发现问题回改后复验。
5. **增量改版**：在原工程上按变更需求做局部修改，保留已锁定部分，复验受影响的 DRC / 网表。
6. **可运行案例与文档**：3 个可复现测试案例、复现说明、验收表、演示视频脚本。

### 3.2 本期不做（明确边界）

- 不做复杂高速布线（DDR / 差分阻抗调优）；PCB 布局布线以官方自动布线 + 基础整理为主。
- 不替代工程师做器件选型的最终判断；选型结果以库检索 + 人工复核为准。
- 不做板壳结构协同、SI/PI 仿真等重计算方向。

## 4. 工作流（需求 → 执行 → 校验 → 反馈）

1. **需求解析**：输入自然语言板卡描述，输出结构化板卡配置（JSON）。
2. **建工程**：CLI 打开/新建工程，拿到 projectId、原理图、图页、PCB 身份信息。
3. **器件放置**：按配置从库检索并放置主控、电源、接口、外设器件，写回位号与属性。
4. **连线与网络**：放置导线与网络标签，按电源/地/总线/接口命名网络。
5. **校验**：等待持久化与画布一致屏障后，跑原理图/PCB DRC，读取网表并核对连接关系。
6. **导出**：BOM、Gerber、坐标（Pick&Place）、网表、预览图；核对文件真实落盘。
7. **反馈修改**：校验不通过时定位违规项，回改后复验，直到 DRC 清零或遗留项被明确标注。

## 5. 技术底座（本机已实测可用）

> 以下类名/方法来自本机 4.1.128 `doc api --search` 结果；具体签名在写对应脚本前，仍以本机 `doc api --class-name <Class> --method-name <method>` 输出为准。

| 环节 | CLI / API 入口（实测检索到） |
| --- | --- |
| 安装探测 / 桥接 | `lceda-pro doctor`、`mode query`、`session list` |
| 会话执行 | `invoke --session <id> --code-file <js>` |
| 新建工程 | `DMT_Project.createProject` |
| 器件放置（原理图源数据） | `SCH_SourcePrimitiveComponent.add` / `addFromLibraryFile` |
| 库检索 | `LIB_LibrariesList`、`LIB_PanelLibrary` |
| 导线 / 网络标签 | `SCH_SourcePrimitiveWire.add`、`SCH_SourcePrimitiveAttribute.addNetLabel` |
| 原理图 DRC | `SCH_Drc.check` |
| PCB DRC | `PCB_Drc.check` / `checkDetailed` / `getDrcResult` |
| 网表读取 / 核对 | `SCH_Netlist.getNetlist`、`PCB_Net.getNetlist`、`SYS_Tool.netlistComparison` |
| 导出 BOM | `SCH_ManufactureData.getBomFile` / `PCB_ManufactureData.getBomFile` |
| 导出 Gerber | `PCB_ManufactureData.getGerberFile` |
| 导出坐标 | `PCB_ManufactureData.getPickAndPlaceFile` |
| 导出网表 | `PCB_ManufactureData.getNetlistFile` / `SCH_ManufactureData.getNetlistFile` |
| 预览图 | `PCB_RayTracerEngine.exportImage` / `SCH_ManufactureData.getExportDocumentFile` |
| MCP 接入 | `lceda-pro --mcp stdio`（备选接入方式） |

## 6. 测试案例规划（≥3 个可运行案例）

| 案例 | 目标 | 验证重点 |
| --- | --- | --- |
| 案例 1：极简 LED 指示板 | 一句话生成 LED + 按键 + Type-C 供电小板 | 建工程、放器件、连线、原理图/PCB DRC、BOM/Gerber/坐标导出全链路 |
| 案例 2：MCU 最小系统板 | 主控 + 去耦 + 下载口 + 复位按键 + 指示灯 + 排针 | 多类器件、电源/地网络、网表一致性核对、预览图导出 |
| 案例 3：增量改版 | 在案例 2 基础上增加一路外设接口 | 原工程局部修改、未改动部分保留、改版后复验 DRC/网表 |

每个案例在 `cases/` 下保存：需求描述、配置 JSON、运行命令、预期结果、实测记录。

## 7. 模型接入与兼容性计划

- Agent 赛道须接入大模型：本期至少完成 **1 家模型厂商**的可复现运行记录，注明模型名称与版本。
- 结构上把"模型调用"与"CLI 执行"解耦，预留多模型适配层；若时间允许，再验证第二家厂商，按赛事规则获取兼容性加分。

## 8. 里程碑（距 2027-02-12 提交截止）

1. 环境与 CLI 封装打通：探测、会话、invoke、结果解析。
2. 案例 1 全链路跑通（生成 → 校验 → 导出）。
3. 案例 2 多器件最小系统板 + 网表核对。
4. 案例 3 增量改版与复验。
5. 文档补齐：README、验收表、复现说明、演示视频；GitHub 公开仓库保留连续提交记录。

## 9. 立项填写建议（赛事页）

- **项目名称**：嵌入式板卡 AI 设计助手 —— 基于嘉立创 EDA CLI 的 Agent Skill
- **项目目标**：用自然语言描述嵌入式板需求，Agent 经 EDA CLI 自动完成建工程、放器件、连线、DRC/网表校验与制造资料导出，并支持在原工程上增量改版；提供 3 个可复现案例与闭环校验记录。
- **参赛赛道**：AI Agent 赛道
