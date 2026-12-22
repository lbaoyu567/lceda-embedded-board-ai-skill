# 案例 3：增量改版（在案例 2 基础上增加一路用户按键 + 一路 LED）

## 需求描述（输入）

> 在案例 2 的最小系统板上，增加一路外设接口：一个用户按键 + 一路 LED（带限流电阻），分别引到空闲 IO（PB0 / PB1）；其余电路保持不变。改版后复验 DRC 与网表。

## 改版配置（结构化，已回填）

```json
{
  "baseProject": "case-2-mcu-minimal",
  "changes": [
    { "role": "button", "designator": "SW2", "part": "轻触按键3*4*H", "supplier": "C9900017573", "note": "用户按键，接 PB0(KEY_IN)" },
    { "role": "resistor", "designator": "R3", "part": "RCC06031K00FKEA", "supplier": "C1859322", "note": "LED2 限流 1k" },
    { "role": "led", "designator": "LED2", "part": "LED-0603R", "supplier": "C9900014854", "note": "新增指示灯，接 PB1(LED2_DRIVE)" }
  ],
  "keepLocked": ["+5V", "3V3", "GND", "NRST", "SWDIO", "SWCLK", "LED_DRIVE", "LED_ANODE", "UART_TX", "UART_RX"],
  "recheck": ["基线位号保留", "锁定网络成员未减少", "增量器件/网络就位", "原理图 DRC", "PCB DRC"]
}
```

### 增量网络对照（网表核对一致）

| 网络 | 连接引脚 | 说明 |
| --- | --- | --- |
| KEY_IN | U1.18(PB0)、SW2.1 | 用户按键输入；SW2.2 → GND |
| LED2_DRIVE | U1.19(PB1)、R3.1 | 限流电阻接 PB1 |
| LED2_ANODE | R3.2、LED2.2(A) | 电阻接 LED2 阳极；LED2.1(K) → GND |

### 锁定网络保留情况

改版后基线 12 位号全部保留；`+5V / 3V3 / GND / NRST / SWDIO / SWCLK / LED_DRIVE / LED_ANODE / UART_TX / UART_RX` 各网络成员与案例 2 一致，无成员减少（脚本自动断言，复验 problems 为空）。

## 运行命令

```powershell
# 仓库根目录；CLI 自动新建 headless 会话，结束后自动关闭
node scripts/run-revision.js
```

## 预期结果

- 在案例 2 同一工程上修改，不新建等价工程替代；
- 新增按键、LED、限流电阻就位并接到指定空闲 IO（PB0 / PB1）；
- 已锁定部分（电源轨、主控、下载口、原指示灯与排针定义）保持不变；
- 改版后原理图/PCB DRC 可执行，新增网络网表核对一致；
- 导出改版后的 BOM / Gerber / 坐标 / 网表并落盘。

## 实测记录（2026-12-22，专业版 4.1.128，大陆版 lceda-pro，ONLINE）

| 项 | 结果 | 备注 |
| --- | --- | --- |
| 基于原工程改版 | ✅ | 工程 `d60163f0…`；先放置案例 2 基线 12 器件，再追加增量 3 器件，全程同一工程 |
| 已锁定部分未改动 | ✅ | 基线 12 位号全部保留；10 个锁定网络成员逐项比对无减少（脚本断言通过） |
| 新增器件与网络 | ✅ | SW2 / R3 / LED2 就位；KEY_IN、LED2_DRIVE、LED2_ANODE 成员核对一致，GND 纳入 SW2.2 / LED2.1(K) |
| 原理图 DRC | ⚠️ 7 条 warn，无 error | 与案例 2 同类：浮脚（Type-C CC/EH、未用 IO）、悬空节点、标签出界、匹配码提示；无 error |
| PCB DRC | ⚠️ 未布线飞线提示 | 尚未布局布线，同网络焊盘以飞线呈现（与案例 1/2 同口径）；网络归属正确，非错连 |
| 改版后网表核对 | ✅ | 15 位号无缺失；增量网络 `KEY_IN`（U1.18/SW2.1）、`LED2_DRIVE`（U1.19/R3.1）、`LED2_ANODE`（R3.2/LED2.2） |
| BOM / Gerber / 坐标 / 网表 | ✅ | BOM 7521B（15 器件）；Protel2 网表 15398B；Gerber 17069B；贴片坐标 8422B |
| 预览图 | ⬜ beta 限制 | `exportImage()` 无可用帧返回 null；板框与布局完成后再评估 |
| 模型与版本 | ✅ | 两家实测通过：豆包 `doubao-seed-2-1-lite-260915` 13/29（`out/model-case-3-revision/`）；DeepSeek `deepseek-flash`（V4.1-Flash-1214）7/15（`out/model-case-3-revision-ds/`）；均 schema errors 0。增量锁定与成员比对由 `run-revision.js` 闭环复验，模型层不做位号差分 |

### 产物清单（`out/case-3-revision/`）

- `case-3-revision_bom.xlsx` — 改版后贴片/插件 BOM（15 器件）
- `case-3-revision_netlist.net` — Protel2 网表
- `case-3-revision_gerber.zip` — 光绘 + 钻孔 + 飞针测试文件
- `case-3-revision_pnp.xlsx` — 贴片坐标（mm）
- `result.json` — 基线/增量网表快照、复验断言、DRC、同步、导出记录

### 改版闭环说明

- 编排脚本 `scripts/run-revision.js`：基线放置 → 基线网表快照 → 增量追加 → 锁定成员比对复验 → DRC → 同步 PCB → 导出。
- 复验断言：基线位号不得丢失；锁定网络基线成员必须为改版后成员子集；增量位号与增量网络成员必须与配置一致。任一不满足即抛错退出。
