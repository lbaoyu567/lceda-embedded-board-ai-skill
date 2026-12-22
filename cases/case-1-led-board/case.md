# 案例 1：极简 LED 指示板

## 需求描述（输入）

> 做一块 Type-C 供电的极简指示板：一路 LED 指示灯、一个按键、一个限流电阻，3.3V/5V 供电，带电源与地网络，体积尽量小。

## 板卡配置（结构化，生成时回填）

```json
{
  "projectName": "case-1-led-board",
  "power": { "input": "Type-C 5V", "rail": ["+5V", "GND"] },
  "mcu": null,
  "parts": [
    { "role": "led", "qty": 1, "note": "指示灯" },
    { "role": "resistor", "qty": 1, "note": "LED 限流电阻" },
    { "role": "button", "qty": 1, "note": "按键" },
    { "role": "connector", "qty": 1, "note": "Type-C 供电口" }
  ],
  "interfaces": []
}
```

## 运行命令（实现完成后回填实际命令）

```powershell
# 仓库根目录；CLI 自动新建 headless 会话，结束后自动关闭
node scripts/run-case.js --case case-1-led-board
```

## 预期结果

- 工程创建成功，回读到原理图、图页、PCB；
- 器件数量与配置一致（LED、限流电阻、按键、Type-C 口各就位），位号已写回；
- 网络含供电与地，网络标签齐全；
- 原理图 DRC、PCB DRC 通过（清零，或遗留项明确标注）；
- 导出 BOM、Gerber、坐标、网表、预览图且文件真实落盘。

## 实测记录（2026-12-22，专业版 4.1.128，大陆版 lceda-pro，ONLINE）

| 项 | 结果 | 备注 |
| --- | --- | --- |
| 工程 / 器件 / 网络 | ✅ | 工程 `7aceb69c…`；4 器件 USB1 / R1 / LED1 / SW1，位号与料号写回；10 条导线 + 10 个网络标签 |
| 原理图 DRC | ⚠️ 1 条 warn | `CHECKFLOATPIN` 浮脚：USB1 的 CC1/CC2、EH(7/8) 与 SW1 的 3/4 对角脚未接，属预期悬空；无 error |
| PCB DRC | ⚠️ 1 条连接提示 | `Connection Error`：尚未布局布线，未连通网络以飞线呈现；随布线推进消除 |
| 网表核对 | ✅ | 4 位号无缺失；网络 `+5V`（USB1-B9/A9、R1-1、SW1-1）、`GND`（USB1-B12/A12、LED1-2、SW1-2）、`LED_ANODE`（R1-2、LED1-1） |
| BOM / Gerber / 坐标 / 网表 | ✅ | BOM 6968B（4 器件入表，位号/料号齐全）；Gerber 10951B（铜箔/丝印/阻焊/钢网/板框/钻孔/飞线层齐全）；坐标 7205B（4 位号）；Protel2 网表 2671B |
| 预览图 | ⬜ beta 限制 | `pcb_RayTracerEngine.exportImage()` 无可用帧返回 null；板框与布局完成后再评估 |
| 模型与版本 | ✅ | 两家实测通过：豆包 `doubao-seed-2-1-lite-260915` 6/12（`out/model-case-1-led-board/`）；DeepSeek `deepseek-flash`（V4.1-Flash-1214）6/12（`out/model-case-1-led-board-ds/`）；均 schema errors 0，器件数随采样略有波动 |

### 产物清单（`out/case-1-led-board/`）

- `case-1-led-board_bom.xlsx` — 贴片/插件 BOM（PCB 侧生成，不传过滤规则）
- `case-1-led-board_netlist.net` — Protel2 网表
- `case-1-led-board_gerber.zip` — 光绘 + 钻孔 + 飞针测试文件
- `case-1-led-board_pnp.xlsx` — 贴片坐标（mm）
- `result.json` — 全链路运行记录（工程身份、放置、连线、DRC、网表、同步、导出、错误）

### 已记录的版本坑位

- BOM 必须走 **PCB 侧** `pcb_ManufactureData.getBomFile`；原理图侧 BOM 在本 beta 下为空表。
- PCB BOM **不传** `filterOptions`：传 `Add into BOM` 过滤规则会把全部器件误滤成空表（beta 缺陷）。
- 新会话启动需等待约 8s 消息总线就绪；建工程需 `openProject` 激活上下文。
