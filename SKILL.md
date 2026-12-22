---
name: lceda-embedded-board-ai-skill
description: >-
  Drive JLCEDA Pro / 嘉立创EDA专业版 (lceda-pro) through its built-in CLI to
  generate small embedded boards from a natural-language requirement: create
  project, place MCU / power / interface / peripheral parts, wire and label
  nets, run schematic & PCB DRC, cross-check the netlist, and export BOM /
  Gerber / pick-and-place / netlist / preview image; support incremental
  revision on the existing project. Trigger on: "嵌入式板卡", "MCU 最小系统板",
  "一句话画板", "AI 画板", "嘉立创 EDA CLI", "lceda-pro", "板卡改版",
  "导出 BOM/Gerber". Scope: operating the desktop editor via the CLI executable.
---

# 嵌入式板卡 AI 设计助手 Skill

通过嘉立创 EDA 专业版内置 CLI，把一句板卡需求推进到可校验、可导出制造资料的工程。本 Skill 是工作流指南；**命令名、参数与 API 签名以本机已安装版本的 `--help` 和 `doc` 输出为准**，不凭记忆调用。

## 1. 每次会话开始：探测环境（必做）

1. 运行 `cli/detect.ps1`（只读），记录：发行版（`lceda-pro`）、安装目录、可执行路径、版本、是否在 PATH；
2. 运行 `doctor` 确认桥接：`connected:true` 且 `versionMatch:true`；`connected:false` 时请用户打开编辑器；
3. 运行 `mode query` 读运行模式；在线模式下部分本地文件系统接口不可用，导出优先走在线工程或 `open --path` 打开本地 `.eprj3`；
4. 新会话开始时重新探测，安装路径与版本可能已变化。

## 2. 工作流

1. **需求解析**：把自然语言整理为板卡配置 JSON（主控、供电、下载/调试口、按键、指示灯、排针、外设）；模型解析走 `model/` 适配层（契约见 `model/schema.js`），料号/坐标/精确引脚不由模型给出，分别由库检索、布局补齐；需求或取值不明确时先问用户，不要臆造工程名、目录或选型。
2. **建工程**：`open` / `DMT_Project.createProject`，回读 projectId、原理图、图页、PCB 身份信息。
3. **放器件**：优先用原理图 Source API（`SCH_SourcePrimitiveComponent`）；库检索先查 `LIB_LibrariesList` / `LIB_PanelLibrary`。放置后回读位号与属性。
4. **连线与网络**：`SCH_SourcePrimitiveWire.add` 连线，`SCH_SourcePrimitiveAttribute.addNetLabel` 打网络标签；电源/地/总线/接口按规范命名。
5. **校验前等待屏障**：写操作返回仅代表进入持久化队列；读盘前 `waitForPersistReady`，读网表/DRC/画布前 `waitForAllDocsConsistent`。
6. **闭环校验**：`SCH_Drc.check`、`PCB_Drc.check/checkDetailed`；`SCH_Netlist` / `PCB_Net` 读网表并核对；违规项定位后回改复验。
7. **导出**：BOM / Gerber / 坐标 / 网表 / 预览图；每个导出都回读文件真实存在，不只看命令返回成功。
8. **增量改版**：在原工程上定位变更点做局部修改，保留已锁定部分；改版后复验受影响的 DRC 与网表。

## 3. 执行规则

1. **先发现后行动**：调用前用 `--help`、`doc api --search <kw>` → `--class-name <Class>` → `--method-name <method>` 核实签名；不要把记忆或第三方文档当作稳定契约。
2. **每个响应先看 `ok`**：失败读 `error.code` / `error.message` 并适配；`invoke` 的 `ok:true` 只表示脚本跑完，必须检查 `value`；Source 方法还要检查内层 `ok`，业务失败时在脚本内 `throw`。
3. **优先 Source API**（原理图），PCB 源数据为 alpha，不可用时回退画布 `PCB_Primitive*`。
4. **在允许的工程根目录内写文件**；路径统一用正斜杠 `/`；覆盖前先确认目标。
5. **关闭自建会话**：脚本创建的会话结束用 `session close --session <id> --destroy`；`origin:user` 的用户会话不得关闭或 abort。
6. **长操作先告知**，必要时提高 `--timeout`；大批量操作分批执行。
7. **GUI 交互留给用户**：需要在界面上点选、登录、确认授权的步骤，停下来交给用户。
8. **不臆造选型与目标**：工程名、目录、导出内容涉及用户决策时先确认。

## 4. 失败排查要点

| 现象 | 处理 |
| --- | --- |
| 命令找不到 / 不在 PATH | 用探测得到的绝对可执行路径，或将安装目录加入 PATH |
| `doctor` `connected:false` | 请用户打开编辑器，或用 `open` 新建会话 |
| `versionMatch:false` | 重启编辑器；仍不一致则升级客户端 |
| `invoke` 跑通但结果缺失 | 检查 sessionId、工程/文档是否打开，回读 `value` |
| 下次读到旧数据 | 写后未等屏障；分别补 `waitForPersistReady` / `waitForAllDocsConsistent` 后重读 |
| 写文件被拒/不可见 | 路径在允许根目录之外；先查询工程根目录 |
| 命令行过长 | 大段脚本写入文件，用 `--code-file` |
| PowerShell 抓不到 stdout | 用 `| Out-String` 或重定向到文件后读取 |
| BOM 为空表 | 生产 BOM 走 **PCB 侧** `pcb_ManufactureData.getBomFile`（原理图侧 BOM 在 beta 下为空）；**省略** `filterOptions`——传 `Add into BOM` 规则会把全部器件误滤掉 |
| 导线连不上 | `line` 为 `[[x,y],…]` 折线数组（非 `points`、非 `{x,y}` 对象）；端点必须与引脚坐标完全重合，仅水平/竖直 |

## 5. 产出报告口径

完成后简要报告：检测到的发行版/目录/可执行/版本；`doctor` 与 `mode query` 结果；是否使用 Source API 与等待了哪个屏障；实际执行的命令；产物绝对路径；会话关闭结果；失败步骤与错误信息。
