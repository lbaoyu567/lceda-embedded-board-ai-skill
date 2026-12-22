// 案例 1：新建工程、激活上下文、创建板子（自动带原理图 / PCB），回读工程身份。
// 入参（__CLI__.args）：
//   friendlyName  工程友好名称（可中文）
//   projectName   工程唯一名称（仅 a-zA-Z 0-9 -），可省略
const args = __CLI__.args || {};
// 工程名重名时 createProject 返回 undefined（不抛错），故友好名 / 工程名均带唯一后缀
const ts = Date.now().toString(36);
const friendlyName = args.friendlyName ? `${args.friendlyName}-${ts}` : `case-${ts}`;
const pnBase = (args.projectName || args.friendlyName || 'case').replace(/[^a-zA-Z0-9-]/g, '-');
const projectName = `${pnBase}-${ts}`;

// 1. 新建工程（新会话 render 首次调用工程服务可能未就绪，返回 undefined 时重试）
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
// 暖身：首次调用触发消息总线 / 主题注册，避免首个工程请求被丢弃
await eda.dmt_Project.getReadyState().catch(() => 'notLoaded');
let projectUuid = null;
for (let attempt = 0; attempt < 3 && !projectUuid; attempt++) {
  projectUuid = await eda.dmt_Project.createProject(
    friendlyName,
    projectName,
    undefined,
    undefined,
    '案例1：极简 LED 指示板（#嘉立创EDA AI生态热身赛）'
  );
  if (!projectUuid) await delay(1200);
}
if (!projectUuid) throw new Error('createProject 重试 3 次仍返回 undefined（可能工程名重名或工作区未就绪）');

// 2. 等待工程树就绪（首次可能返回 false，稍后重试）
await eda.dmt_Project.waitForReady(projectUuid).catch(() => false);

// 3. 关键：打开/激活该工程，否则后续板子/器件接口作用于空上下文
const opened = await eda.dmt_Project.openProject(projectUuid);
if (!opened) throw new Error('openProject 打开工程失败');
await eda.dmt_Project.waitForReady(projectUuid).catch(() => false);

// 4. 创建板子：无参调用，系统自动创建一对原理图 / PCB 并关联
const boardName = await eda.dmt_Board.createBoard();
if (!boardName) throw new Error('createBoard 返回 undefined，板子创建失败');
await eda.dmt_Project.waitForReady(projectUuid).catch(() => false);

// 5. 去重：当前版本一次 createBoard 可能产出两套同名原理图/板子，
//    保留第一套，按 UUID 删除其余原理图（否则 Source 按名称寻址会判“名称不唯一”）。
let schematics = await eda.dmt_Schematic.getAllSchematicsInfo();
const keepSch = (schematics || [])[0];
if (!keepSch) throw new Error('createBoard 后未回读到原理图');
for (const s of (schematics || []).slice(1)) {
  await eda.dmt_Schematic.deleteSchematic(s.uuid).catch(() => false);
}
await eda.dmt_Project.waitForReady(projectUuid).catch(() => false);

// 6. 回读保留套的身份，并定位关联到该原理图的板子 / PCB
schematics = await eda.dmt_Schematic.getAllSchematicsInfo();
const schematic = schematics[0];
const page = (schematic.page || [])[0];
const boards = await eda.dmt_Board.getAllBoardsInfo();
const board =
  (boards || []).find((b) => b.schematic && b.schematic.uuid === schematic.uuid) ||
  (boards || [])[0];

return {
  projectUuid,
  boardName: board && board.name,
  boardUuid: board && board.uuid,
  schematicName: schematic && schematic.name,
  schematicUuid: schematic && schematic.uuid,
  pageName: page && page.name,
  pageUuid: page && page.uuid,
  pcbName: board && board.pcb && board.pcb.name,
  pcbUuid: board && board.pcb && board.pcb.uuid,
  boards,
  schematics
};
