# 案例 2：MCU 最小系统板（STM32F103C8T6）

## 需求描述（输入）

> 做一块 MCU 最小系统板：主控以库内可得型号为准，板上含去耦电容、LDO 稳压、SWD 调试口、复位按键与上拉、用户指示灯、Type-C 供电；电源轨区分 +5V / 3V3 / GND，串口引出留标签。

## 板卡配置（结构化，已回填）

```json
{
  "projectName": "case-2-mcu-minimal",
  "power": { "input": "Type-C 5V", "rail": ["+5V", "3V3", "GND"] },
  "mcu": { "family": "STM32", "part": "STM32F103C8T6", "supplier": "C8734" },
  "parts": [
    { "role": "connector", "designator": "J1", "part": "TYPE-C", "supplier": "C9900012652", "note": "5V 输入" },
    { "role": "ldo", "designator": "U2", "part": "AMS1117-3.3", "supplier": "C2891839", "note": "5V→3.3V" },
    { "role": "mcu", "designator": "U1", "part": "STM32F103C8T6", "supplier": "C8734", "note": "主控" },
    { "role": "header", "designator": "J2", "part": "DS1023-1*4S21", "supplier": "C7423131", "note": "SWD：1=3V3 2=SWDIO 3=SWCLK 4=GND" },
    { "role": "capacitor", "designator": "C1", "part": "10uF_C15415", "supplier": "C15415", "note": "LDO 输入 10uF" },
    { "role": "capacitor", "designator": "C2", "part": "CGA3E2X7R1H104K080AA", "supplier": "C189228", "note": "LDO 输出 100nF" },
    { "role": "capacitor", "designator": "C3", "part": "CGA3E2X7R1H104K080AA", "supplier": "C189228", "note": "MCU 去耦 100nF" },
    { "role": "capacitor", "designator": "C4", "part": "CGA3E2X7R1H104K080AA", "supplier": "C189228", "note": "MCU 去耦 100nF" },
    { "role": "resistor", "designator": "R1", "part": "HoLTT0603-1/10W-10K-1%", "supplier": "C2904526", "note": "NRST 上拉 10k" },
    { "role": "resistor", "designator": "R2", "part": "RCC06031K00FKEA", "supplier": "C1859322", "note": "LED 限流 1k" },
    { "role": "led", "designator": "LED1", "part": "LED-0603R", "supplier": "C9900014854", "note": "脚2=阳极A，脚1=阴极K" },
    { "role": "button", "designator": "SW1", "part": "轻触按键3*4*H", "supplier": "C9900017573", "note": "复位键" }
  ],
  "interfaces": ["SWDIO", "SWCLK", "UART_TX", "UART_RX", "GPIO(PC13)"]
}
```

### 网络连接对照（网表核对一致）

| 网络 | 连接引脚 |
| --- | --- |
| +5V | J1.B9 / J1.A9、U2.3(VIN)、C1.1 |
| 3V3 | U2.2 / U2.4(VOUT)、U1.1(VBAT) / 9(VDDA) / 24(VDD_1) / 36(VDD_2) / 48(VDD_3)、J2.1、C2.1 / C3.1 / C4.1、R1.1 |
| GND | J1.B12 / J1.A12、U2.1(ADJ)、U1.8(VSSA) / 23(VSS_1) / 35(VSS_2) / 44(BOOT0) / 47(VSS_3)、J2.4、C1.2 / C2.2 / C3.2 / C4.2、LED1.1(K)、SW1.2 |
| NRST | U1.7、R1.2、SW1.1 |
| SWDIO | U1.34(PA13)、J2.2 |
| SWCLK | U1.37(PA14)、J2.3 |
| LED_DRIVE | U1.2(PC13)、R2.1 |
| LED_ANODE | R2.2、LED1.2(A) |
| UART_TX | U1.30(PA9)（标签引出） |
| UART_RX | U1.31(PA10)（标签引出） |

## 运行命令（实现完成后回填实际命令）

```powershell
# 仓库根目录；CLI 自动新建 headless 会话，结束后自动关闭
node scripts/run-case.js --case case-2-mcu-minimal
```

## 预期结果

- 工程创建成功，主控、LDO、去耦、SWD 口、复位按键、指示灯、排针就位；
- 电源轨（+5V / 3V3 / GND）与信号网络命名清晰；
- 网表读取并核对：每个引脚连接与设计一致，无悬空/错连；
- 原理图 DRC、PCB DRC 通过（清零或遗留项标注）；
- 导出 BOM、Gerber、坐标、网表、原理图/PCB 预览图且落盘。

## 实测记录（2026-12-22，专业版 4.1.128，大陆版 lceda-pro，ONLINE）

| 项 | 结果 | 备注 |
| --- | --- | --- |
| 工程 / 器件 / 网络 | ✅ | 工程 `4cb1f115…`；12 器件 J1 / U2 / U1 / J2 / C1 / C2 / C3 / C4 / R1 / R2 / LED1 / SW1；44 条导线 + 44 个网络标签 |
| 电源/地网络 | ✅ | +5V / 3V3 / GND 归属正确；MCU 五路供电、三路地、BOOT0 下拉到 GND |
| 原理图 DRC | ⚠️ 7 条 warn，无 error | `CHECKFLOATPIN`：Type-C CC1/CC2/EH 与 MCU 未用 IO 悬空（预期）；`SHOWDANDLING` 2 条悬空节点；`OBJECTOUTSIDESHEET` 2 条（+5V/GND 标签锚点落在图页边界外，版式遗留）；`ATTRMATCHCODE` 1 条（R2 属性匹配码提示） |
| PCB DRC | ⚠️ 42 条 Connection Error | 尚未布局布线，同网络焊盘以飞线呈现（与案例 1 同口径）；原理图网络归属正确，非错连；随布线推进消除 |
| 网表一致性核对 | ✅ | 12 位号无缺失；网络对照见上表；未用 IO 悬空属预期 |
| BOM / Gerber / 坐标 / 网表 | ✅ | BOM 7519B；Protel2 网表 12864B；Gerber 15727B；贴片坐标 8211B |
| 预览图 | ⬜ beta 限制 | `pcb_RayTracerEngine.exportImage()` 无可用帧返回 null；板框与布局完成后再评估 |
| 模型与版本 | ✅ | 两家实测通过：豆包 `doubao-seed-2-1-lite-260915` 15/41（`out/model-case-2-mcu-minimal/`）；DeepSeek `deepseek-flash`（V4.1-Flash-1214）15/43（`out/model-case-2-mcu-minimal-ds/`）；均 schema errors 0。板卡选型/料号/引脚由 CLI 库检索与脚本编排补齐 |

### 产物清单（`out/case-2-mcu-minimal/`）

- `case-2-mcu-minimal_bom.xlsx` — 贴片/插件 BOM（PCB 侧生成，不传过滤规则）
- `case-2-mcu-minimal_netlist.net` — Protel2 网表
- `case-2-mcu-minimal_gerber.zip` — 光绘 + 钻孔 + 飞针测试文件
- `case-2-mcu-minimal_pnp.xlsx` — 贴片坐标（mm）
- `result.json` — 全链路运行记录（工程身份、放置、连线、DRC、网表、同步、导出、错误）

### 已记录的版本坑位 / 布局约束

- **导线/标签碰撞**：相邻器件水平间距过小、引脚 y 对齐时，相向引线线段会重叠，后挂网络标签被判「网络名冲突」。案例 2 中将 SWD 排针、LED 支路与主控/去耦电容拉开间距（水平间隔 ≥ 50），引线互不重叠后通过。
- **MCU 引脚侧别**：STM32F103C8T6 脚 24(VDD_1) 在左列（与 23 同侧），其余 VDD/VSS 在右列；引线方向须按实际引脚坐标取左/右，不能按脚号顺序推断。
- **LED 极性**：库内 LED-0603R 脚 1=K（阴极）、脚 2=A（阳极），与常规「1=阳极」相反，连线以回读 `pinName` 为准。
- BOM 走 PCB 侧 `pcb_ManufactureData.getBomFile`，不传 `filterOptions`；原理图侧 BOM 在本 beta 下为空表。
