# 案例 2：MCU 最小系统板

## 需求描述（输入）

> 做一块 MCU 最小系统板：主控（以库内可得型号为准，优先 ESP32-S3 / ESP32-C3 类），板上含去耦电容、下载/调试接口、复位按键、用户指示灯、电源与排针引出，USB 供电。

## 板卡配置（结构化，生成时回填）

```json
{
  "projectName": "case-2-mcu-minimal",
  "power": { "input": "USB 5V", "rail": ["+5V", "3V3", "GND"] },
  "mcu": { "family": "ESP32-S3/C3", "part": "以库检索结果为准" },
  "parts": [
    { "role": "decoupling", "note": "主控电源去耦电容" },
    { "role": "debug-port", "note": "下载/调试接口（USB-UART 或原生 USB）" },
    { "role": "reset-button", "note": "复位按键" },
    { "role": "user-led", "note": "用户指示灯 + 限流电阻" },
    { "role": "header", "note": "排针引出常用 IO / 电源" }
  ],
  "interfaces": ["UART", "GPIO", "3V3", "GND"]
}
```

## 运行命令（实现完成后回填实际命令）

```powershell
pwsh -File tests/run-cases.ps1 -Case case-2-mcu-minimal
```

## 预期结果

- 工程创建成功，主控、去耦、下载口、复位按键、指示灯、排针就位；
- 电源轨（+5V / 3V3 / GND）与信号网络命名清晰；
- 网表读取并核对：每个引脚连接与设计一致，无悬空/错连；
- 原理图 DRC、PCB DRC 通过（清零或遗留项标注）；
- 导出 BOM、Gerber、坐标、网表、原理图/PCB 预览图且落盘。

## 实测记录

| 项 | 结果 | 备注 |
| --- | --- | --- |
| 工程 / 器件 / 网络 | ⬜ | |
| 电源/地网络 | ⬜ | |
| 原理图 DRC | ⬜ | |
| PCB DRC | ⬜ | |
| 网表一致性核对 | ⬜ | |
| 预览图 | ⬜ | |
| BOM / Gerber / 坐标 / 网表 | ⬜ | |
| 模型与版本（若经模型链路） | ⬜ | |
