# invoke 脚本约定

`scripts/` 下的 `.js` 文件通过 `lceda-pro invoke --code-file` 在编辑器命令空间内执行。

## 写法

- 脚本是一个 **async function body**：直接 `await`，用 `return` 返回可序列化对象；
- 入参从 `__CLI__.args` 读取（对应 CLI `--args '<json>'`）；
- 路径统一用正斜杠 `/`；
- 每个 Source 调用都要检查内层 `ok`，业务失败时 `throw new Error(...)`，让 invoke 返回失败。

## 屏障顺序（原理图源数据）

1. Source 写操作返回后，先 `waitForPersistReady`（读盘/交接前）；
2. 再 `waitForAllDocsConsistent`（读网表 / DRC / 画布前）；
3. 不要用固定 sleep 替代屏障。

## API 核实规则

- 写脚本前，先在本机用以下命令核实签名，不凭记忆：
  - `lceda-pro doc api --search <keyword>`
  - `lceda-pro doc api --class-name <Class> --method-name <method>`
- 在线模式下本地文件系统根目录接口不可用；导出优先走在线工程或 `open --path` 本地 `.eprj3`。

## 脚本清单

| 脚本 | 用途 | 关联案例 |
| --- | --- | --- |
| `run-case.js` | 编排入口：串联下列步骤并分项导出、写 `out/<案例>/result.json` | 1 / 2 / 3 |
| `create-project.js` | 新建工程、`openProject` 激活、建板并去重多余原理图，回读工程/图页/PCB 身份 | 1 / 2 |
| `place-parts.js` | 按配置从系统库放置器件、回读位号/料号/引脚几何 | 1 / 2 |
| `wire-nets.js` | 按网络规格拉导线与网络标签 | 1 / 2 |
| `check-drc.js` | 原理图 / PCB DRC 与结果回读 | 1 / 2 / 3 |
| `check-netlist.js` | 网表读取与位号一致性核对 | 1 / 2 / 3 |
| `sync-pcb.js` | 原理图变更同步到 PCB（force 无头导入）并回读器件 | 1 / 2 |
| `export-one.js` | 单项制造资料导出（一次一个产物），File/Blob 转 base64 回传 | 1 / 2 / 3 |
| `apply-revision.js` | 原工程增量改版并复验（案例 3，待实现） | 3 |

> `model-parse.js` 为 Node 侧模型适配入口（不经 `invoke`）：自然语言 → 板卡配置 JSON；离线自测 `--dry-run`，真实调用见 `model/README.md`。

## 已验证坑位（本机 4.1.128，beta）

- **建工程必须激活**：`createProject` 后必须再 `openProject(uuid)`，否则 `createBoard` 返回 undefined。
- **重名静默失败**：友好名/工程名重名时 `createProject` 返回 `undefined`（不抛错）；命名带时间戳后缀。
- **新会话竞态**：headless 会话首帧/总线初始化需数秒，编排内固定等待约 8s（`--boot-delay` 可调）。
- **createBoard 重复套板**：一次调用可能产出两套同名原理图/板子；保留第一套，按 UUID 删其余原理图，避免按名寻址报“名称不唯一”。
- **导线坐标**：`line` 为 `[[x,y],…]` 折线数组（不是 `points`，也不是 `{x,y}` 对象）；端点必须与引脚坐标完全重合，仅水平/竖直。
- **Source 身份三段**：`projectId + schematicName + pageName`，不能用 UUID 定位原理图。
- **网表返回字符串**：`getNetlist` 结果需 `JSON.parse`；读网表/DRC 前先 `openDocument` + `waitForAllDocsConsistent`。
- **BOM 走 PCB 侧**：原理图侧 BOM 在本 beta 下为空表；生产 BOM 用 `pcb_ManufactureData.getBomFile`。
- **BOM 不传过滤规则**：传 `Add into BOM` 过滤规则会把全部器件误滤成空表；省略 `filterOptions` 时器件正常入表。
- **分项导出**：多个产物 base64 汇总进单个 invoke 会破坏 JSON 信封；每次 invoke 只导一个产物（`export-one.js`）。
- **File→base64**：脚本内 `FileReader.readAsDataURL` 取逗号后段回传，Node 侧 `Buffer.from(b64,'base64')` 落盘；`saveFile` 弹对话框不可交互。
- **光追预览**：`pcb_RayTracerEngine.exportImage()` 在未布局/无帧时返回 null；非阻塞项。
