# 模型适配层（model/）

把自然语言板卡需求解析为结构化板卡配置（`parts` / `nets`），供 `scripts/run-case.js` 后续建工程、放器件、连线、校验与导出。模型调用与 CLI 执行解耦：本目录只负责"需求 → 配置 JSON"，不直接操作编辑器。

## 目录

| 文件 | 职责 |
| --- | --- |
| `provider.js` | OpenAI 兼容 Chat Completions 客户端（原生 https，无第三方依赖）；已约定 deepseek、doubao(方舟) 端点 |
| `schema.js` | 板卡配置 JSON 契约与校验（error / warning 分级） |
| `prompt.js` | 需求解析系统提示词与消息组装 |
| `parse.js` | 对外入口：调模型 → 提取 JSON → 契约校验 |
| `examples/` | 自然语言样例与预期配置（离线自测用） |

## 配置契约

```json
{
  "projectName": "string",
  "summary": "string",
  "powerRails": ["+5V", "GND"],
  "parts": [{ "role": "resistor", "name": "1K 电阻", "designator": "R1", "note": "..." }],
  "nets": [{ "designator": "R1", "pin": "1", "net": "+5V", "note": "..." }]
}
```

- `role` 枚举：`connector | mcu | power | ldo | resistor | capacitor | decoupling | led | button | switch | header | crystal | peripheral`。
- **料号（supplierId）、坐标（x/y）、精确引脚号不由模型给出**：本阶段留空，分别由库检索、布局环节补齐；校验记 warning。
- 模型不臆造选型参数；需求不明确时在 `summary` 标注"待确认"。

## 环境变量

| 厂商 | 环境变量 | 默认模型 | 端点 |
| --- | --- | --- | --- |
| deepseek | `DEEPSEEK_API_KEY` | `deepseek-flash`（可选 `deepseek-v4-pro`，用 `--model` 覆盖） | `https://api.deepseek.com` |
| doubao（火山方舟） | `ARK_API_KEY` | 需 `--model` 提供接入点 ID / 模型名 | `https://ark.cn-beijing.volces.com/api/v3` |

其他 OpenAI 兼容端点可用 `baseUrl` 覆盖。

## 命令

```powershell
# 离线契约自测（不调模型，校验示例配置符合契约）
node scripts/model-parse.js --dry-run --example case-1-led-board

# 真实调用：DeepSeek
$env:DEEPSEEK_API_KEY="sk-..."
node scripts/model-parse.js --provider deepseek --requirement "做一块 Type-C 供电的 LED 指示板"

# 真实调用：豆包方舟（model 填接入点 ID）
$env:ARK_API_KEY="..."
node scripts/model-parse.js --provider doubao --model <接入点ID> --requirement-file req.txt
```

结果写入 `out/<目录>/model-result.json`，含 `provider / model / requirement / config / validation / raw / timestamp`。

## 实测记录口径（赛事要求）

接入真实模型后，须在仓库 `README.md` 模型兼容表补齐：厂商、模型名称与版本、测试样例、预期结果、运行命令、实测结果。只统计实测通过的厂商；同一厂商只计一次。当前状态：**适配层与契约已就绪并通过离线自测，真实厂商实测待提供可用 API Key 后补跑。**
