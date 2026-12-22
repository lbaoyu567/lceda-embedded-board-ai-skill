# 模型 API Key 准备与接入清单

作品的"自然语言 → 板卡配置"链路需通过 API 调用一个外部模型。本文件给出两条国内可直连路线的可照做步骤；任选其一跑通即可，两家都留痕兼容性加分更多。

> 前置：Node.js 已就绪（v22），仓库位于 `M:\Doubao\lceda-embedded-board-ai-skill`，嘉立创 EDA 专业版已安装并登录。模型解析阶段不依赖编辑器，真实模型调用只做需求 → 配置 JSON。

## 路线 A：豆包（火山方舟）2.1-lite —— 推荐

有模型免费调用额度，国内直连，支持结构化输出；适配层默认模型 `doubao-seed-2-1-lite-260915`。

### 免费额度与付费方式

- **免费额度**：注册火山引擎账号即送免费推理试用额度，按模型分别计算、主账号共享；额度内调用不收费。lite 具体额度以开通管理页该模型显示的"免费额度剩余"为准。
- **付费方式**：额度耗尽后按 token 后付费（输入 0.80 元/M、输出 2.70 元/M），出账单后从充值余额扣款；本项目单次解析仅几千 token，免费额度通常够跑完演示。
- **安心体验模式**：API 仅消耗赠送额度（50 万 token 档），接近用完自动暂停，避免额外扣费；跑演示建议先开启。
- **前提**：API 调用须先在开通管理页开通模型服务并完成实名认证；未开通只能在网页体验中心试用，API 调不通。开通后仍优先消耗剩余免费额度。

### 1. 开通模型服务

1. 登录火山方舟控制台：<https://console.volcengine.com/ark/region:cn-beijing>（火山引擎账号，按提示完成实名/认证）。
2. 进入「开通管理」：<https://ark.volcengine.com/region:cn-beijing/openManagement>。
3. 找到 **Doubao-Seed-2.1-lite**（模型 ID `doubao-seed-2-1-lite-260915`，以控制台列表为准），点「开通服务」。未开通的模型 API 调不通，只能在体验中心试用免费额度。

### 2. 创建 API Key

1. 控制台左侧导航「API Key 管理」（左下角可先切换目标项目空间）。
2. 点「创建 API Key」，填名称（如 `lceda-skill`），创建后复制密钥。Key 仅在创建时完整展示，丢失则删除重建。

### 3. 配置环境变量（PowerShell）

当前会话临时生效：

```powershell
$env:ARK_API_KEY="你的方舟API Key"
```

持久化到用户级（重开终端后生效）：

```powershell
[Environment]::SetEnvironmentVariable('ARK_API_KEY','你的方舟API Key','User')
```

核对是否写入成功：

```powershell
[Environment]::GetEnvironmentVariable('ARK_API_KEY','User')
```

### 4. 验证真实调用

```powershell
cd M:\Doubao\lceda-embedded-board-ai-skill
node scripts/model-parse.js --provider doubao --requirement "做一块 Type-C 供电的 LED 指示板"
```

预期：`mode=live ok=true`，打印项目名、器件数、网络数，产物写入 `out/model-case-1-led-board/model-result.json`。

## 路线 B：DeepSeek flash —— 备选

按量付费，单价极低；适配层默认模型 `deepseek-flash`（V4.1-Flash）。新账户无免费额度，需先充值。

### 1. 登录并充值

1. 开放平台：<https://platform.deepseek.com/>，手机号或微信扫码登录。
2. 完成实名认证后，进入「充值」页，用支付宝/微信充值（跑演示充最低档即可，单次解析仅几千 token）。余额为 0 时调用返回 `402 Insufficient Balance`。

### 2. 创建 API Key

1. 左侧菜单「API Keys」→「创建 API key」，填名称（如 `lceda-skill`）。
2. 复制 `sk-` 开头的密钥，仅展示一次；丢失则删除旧 Key 重建。

### 3. 配置环境变量（PowerShell）

当前会话临时生效：

```powershell
$env:DEEPSEEK_API_KEY="sk-你的DeepSeek Key"
```

持久化到用户级（重开终端后生效）：

```powershell
[Environment]::SetEnvironmentVariable('DEEPSEEK_API_KEY','sk-你的DeepSeek Key','User')
```

核对：

```powershell
[Environment]::GetEnvironmentVariable('DEEPSEEK_API_KEY','User')
```

### 4. 验证真实调用

```powershell
cd M:\Doubao\lceda-embedded-board-ai-skill
node scripts/model-parse.js --provider deepseek --requirement "做一块 Type-C 供电的 LED 指示板"
```

预期：`mode=live ok=true`，产物写入 `out/model-case-1-led-board/model-result.json`。

## 跑通后回填记录

真实调用成功后，在 `README.md` 模型兼容表与 `docs/acceptance-checklist.md` 的 A5/B1 补齐：厂商、模型名称与版本、测试样例、预期结果、运行命令、实测结果；`out/` 已被 `.gitignore` 忽略，不入库。

## 常见问题

| 现象 | 原因 / 处理 |
| --- | --- |
| `402 Insufficient Balance`（DeepSeek） | 账户余额为 0，先充值 |
| `401` / `invalid api key` / 鉴权失败 | Key 复制错误，或未写入当前终端；重新设置环境变量后重开终端再试 |
| 方舟提示模型未开通 / 无权限 | 回到「开通管理」开通对应模型服务 |
| `JSON 解析失败` | 模型回复未给出合规 JSON；查看产物 `raw` 原文，换更强模型或精简需求重试 |
| `connect ECONNREFUSED` / 超时 | 端点或网络问题；本地 Ollama 需先 `ollama serve`，云端核对 `--base-url` |

## 安全注意

- Key 只存环境变量，**不要**写进代码、配置文件、README 或提交进仓库。
- 不要把完整 Key 贴进聊天、工单或截图；泄露后立即到控制台删除旧 Key 并重建。
- 仓库 `.gitignore` 已忽略 `out/`、`tmp/`、`node_modules/`、`*.log`；提交前用 `git status` 确认无密钥文件。
