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
| doubao（火山方舟） | `ARK_API_KEY` | `doubao-seed-2-1-lite-260915`（`--model` 可换模型 ID 或接入点 ID） | `https://ark.cn-beijing.volces.com/api/v3` |
| ollama（本地） | 无需 Key | `qwen2.5:3b`（`--model` 覆盖） | `http://127.0.0.1:11434/v1` |

其他 OpenAI 兼容端点可用 `--base-url` 覆盖。

### 豆包（方舟）选型与价格

方舟每个模型带一定免费调用额度，API 调用前需在「开通管理」页开通对应模型服务；调用可直接用模型 ID，也可用接入点 ID。常用档（元 / 百万 token，在线推理）：

| 模型 ID | 输入 | 输出 | 说明 |
| --- | --- | --- | --- |
| `doubao-seed-2-1-lite-260915` | 0.80 | 2.70 | **默认推荐**：支持工具调用与结构化输出，便宜够用 |
| `doubao-seed-2-0-mini-260428` | 0.40 起（短输入） | 4.00 起 | 更便宜，模型更小，JSON 合规率需实测 |
| `doubao-seed-2-1-turbo-260628` | 3.00 | 15.00 | 更强，更贵 |

适配层对豆包默认关闭深度思考（`thinking.type=disabled`），避免思考链混入 JSON、节省输出 token。

## 命令

```powershell
# 离线契约自测（不调模型，校验示例配置符合契约）
node scripts/model-parse.js --dry-run --example case-1-led-board

# 真实调用：DeepSeek
$env:DEEPSEEK_API_KEY="sk-..."
node scripts/model-parse.js --provider deepseek --requirement "做一块 Type-C 供电的 LED 指示板"

# 真实调用：豆包方舟（默认 lite；--model 可换模型 ID 或接入点 ID）
$env:ARK_API_KEY="..."
node scripts/model-parse.js --provider doubao --requirement-file req.txt

# 本地 Ollama（先启动 ollama serve 并 `ollama pull qwen2.5:3b`）
node scripts/model-parse.js --provider ollama --model qwen2.5:3b --requirement "做一块 Type-C 供电的 LED 指示板"

# Ollama Cloud（云端推理，不占本机；需 OLLAMA_API_KEY，模型用 :cloud 对应的云端名）
$env:OLLAMA_API_KEY="..."
node scripts/model-parse.js --provider ollama --base-url https://ollama.com/v1 --model gpt-oss:20b --requirement "做一块 Type-C 供电的 LED 指示板"
```

### Ollama 两条路线与限制

**本地推理（免费，吃本机硬件）**：仅在具备下列条件之一的机器上才可用；本机（AMD Athlon II X4 651、12GB 内存空闲约 3GB、GT 630 1GB）**不满足**，未安装也未实测：

- CPU 支持 AVX2（Haswell 及以后），或有显存 ≥6GB 的可用独显做 CUDA/加速；纯无向量扩展的老 CPU 只能退到最慢兼容库，小模型推理极慢且偶发非法指令。
- 内存余量 ≥4GB（3B 量化模型约占 2GB，1.5B 约占 1GB）。
- 模型需稳定输出严格 schema JSON；1.5B 以下小模型指令遵循弱，JSON 合规率低，需预留重试。

**Ollama Cloud（云端推理，不占本机）**：可通过 `--base-url https://ollama.com/v1` + `OLLAMA_API_KEY` 接入，但本项目不推荐作为主路线：

- 官方明确 Cloud 模型**目前不支持结构化输出**，`response_format: json_object` 不被保证，严格 schema JSON 的合规风险高。
- 免费额度有限或已调整为按量付费，云模型基本需要购买 credits 或订阅 Pro；托管主要在海外，国内直连稳定性需自行验证。
- 云端多为开源权重模型，指令遵循相对直连商用模型弱；如需云端，优先 DeepSeek 直连或豆包方舟。

结果写入 `out/<目录>/model-result.json`，含 `provider / model / requirement / config / validation / raw / timestamp`。

## 实测记录口径（赛事要求）

接入真实模型后，须在仓库 `README.md` 模型兼容表补齐：厂商、模型名称与版本、测试样例、预期结果、运行命令、实测结果。只统计实测通过的厂商；同一厂商只计一次。

**实测记录（2026-12-23）**，两家厂商各三例真实解析通过，schema errors 0（器件数随采样略有波动，以产物为准）：

- 豆包方舟 `doubao-seed-2-1-lite-260915`（2.1-lite）：6/12、15/41、13/29，产物 `out/model-case-*/model-result.json`；
- DeepSeek `deepseek-flash`（后端 V4.1-Flash-1214）：6/12、15/43、7/15，产物 `out/model-case-*-ds/model-result.json`。

离线自测产物隔离在 `out/dry-run-*/`；Ollama 本地/Cloud 仅预留接入口。

Key 申请、开通模型、环境变量配置与验证步骤见 [`docs/model-key-setup.md`](../docs/model-key-setup.md)。
