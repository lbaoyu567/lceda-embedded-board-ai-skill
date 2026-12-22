// 读取原理图网表（JLCEDA JSON），回读位号清单与各引脚网络，并核对预期位号是否就位。
// 入参（__CLI__.args）：
//   pageUuid            原理图图页 UUID（先激活文档，保证画布/网表已就绪）
//   expectedDesignators 预期位号数组（可选）
// 返回：{ designators, missing, components, emptyPins, netlistLength }
const args = __CLI__.args || {};

if (args.pageUuid) {
  const tabId = await eda.dmt_EditorControl.openDocument(args.pageUuid);
  await eda.dmt_EditorControl.waitForDocumentReady(tabId, 15000);
  await eda.sch_Document.waitForAllDocsConsistent({ timeoutMs: 30000 });
}

const raw = await eda.sch_Netlist.getNetlist('JLCEDA');
const netlistLength = typeof raw === 'string' ? raw.length : 0;

const components = [];
const designators = [];
const emptyPins = [];

if (typeof raw === 'string' && raw.trim()) {
  const parsed = JSON.parse(raw);
  const map = parsed.components || {};
  for (const [uid, comp] of Object.entries(map)) {
    const props = comp.props || {};
    const designator = props.Designator || uid;
    const pins = [];
    const pinMap = comp.pinInfoMap || {};
    for (const [pin, info] of Object.entries(pinMap)) {
      const net = info.net || '';
      pins.push({ pin: info.number || pin, name: info.name || '', net });
      if (!net) emptyPins.push({ designator, pin: info.number || pin, name: info.name || '' });
    }
    designators.push(designator);
    components.push({ uid, designator, supplierId: props['Supplier Part'] || null, pins });
  }
}

const expected = Array.isArray(args.expectedDesignators) ? args.expectedDesignators : [];
const missing = expected.filter((d) => !designators.includes(d));

return { designators, missing, components, emptyPins, netlistLength };
