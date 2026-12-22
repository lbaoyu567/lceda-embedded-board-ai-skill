// 把原理图变更全量导入关联 PCB（无头 force 模式跳过确认并等待完成），回读 PCB 器件位号。
// 入参（__CLI__.args）：
//   pcbUuid          PCB 文档 UUID
//   schematicUuid    关联原理图 UUID（可选，缺省取同一 Board 关联原理图）
// 返回：{ imported, pcbComponentIds, designators }
const args = __CLI__.args || {};

const tabId = await eda.dmt_EditorControl.openDocument(args.pcbUuid);
const ready = await eda.dmt_EditorControl.waitForDocumentReady(tabId, 15000);
if (!ready) throw new Error('sync-pcb: PCB 文档未就绪');

const imported = await eda.pcb_Document.importChanges(args.schematicUuid || undefined, true);
if (!imported) throw new Error('sync-pcb: importChanges 返回 false，变更未导入 PCB');

// 回读 PCB 器件位号
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
let designators = [];
if (Array.isArray(ids) && ids.length) {
  const comps = await eda.pcb_PrimitiveComponent.get(ids);
  const list = Array.isArray(comps) ? comps : Object.values(comps || {});
  designators = list
    .map((c) => (typeof c.getState_Designator === 'function' ? c.getState_Designator() : c.designator))
    .filter(Boolean);
}

return { imported: true, ready, pcbComponentIds: ids || [], designators };
