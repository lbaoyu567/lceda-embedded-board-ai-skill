// 原理图 / PCB DRC 校验：激活文档 → 一致性屏障 → 详细模式取违规项，并补一次布尔门禁。
// 入参（__CLI__.args）：
//   schematic: { pageUuid }            原理图图页身份（必需）
//   pcb:      { uuid }                PCB 身份（可选，给定时跑 PCB DRC）
//   strict:   boolean                 是否严格（warning 也计不通过），默认 true
// 返回：{ schematic:{ready,consistent,passed,summary,violations}, pcb:{...}|null }
const args = __CLI__.args || {};
const strict = args.strict !== false;

function summarize(violations) {
  const byType = {};
  const byRule = {};
  (Array.isArray(violations) ? violations : []).forEach((v) => {
    const t = v.type || 'unknown';
    const r = v.rule || 'unknown';
    byType[t] = (byType[t] || 0) + 1;
    byRule[r] = (byRule[r] || 0) + 1;
  });
  return { total: Array.isArray(violations) ? violations.length : null, byType, byRule };
}

async function checkSchematic(pageUuid) {
  const tabId = await eda.dmt_EditorControl.openDocument(pageUuid);
  const ready = await eda.dmt_EditorControl.waitForDocumentReady(tabId, 15000);
  const consistent = await eda.sch_Document.waitForAllDocsConsistent({ timeoutMs: 30000 });
  const violations = await eda.sch_Drc.check(strict, false, true);
  const passed = await eda.sch_Drc.check(strict, false, false);
  return {
    tabId,
    ready,
    consistent: consistent && { ok: consistent.ok, timeout: consistent.timeout },
    passed,
    summary: summarize(violations),
    violations
  };
}

async function checkPcb(pcbUuid) {
  const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
  const ready = await eda.dmt_EditorControl.waitForDocumentReady(tabId, 15000);
  // PCB 画布一致性屏障：复用文档就绪等待，必要时再补专用接口
  const violations = await eda.pcb_Drc.check(strict, false, true);
  const passed = await eda.pcb_Drc.check(strict, false, false);
  return {
    tabId,
    ready,
    passed,
    summary: summarize(violations),
    violations
  };
}

const result = { schematic: null, pcb: null };
if (args.schematic && args.schematic.pageUuid) {
  result.schematic = await checkSchematic(args.schematic.pageUuid);
}
if (args.pcb && args.pcb.uuid) {
  result.pcb = await checkPcb(args.pcb.uuid);
}
return result;
