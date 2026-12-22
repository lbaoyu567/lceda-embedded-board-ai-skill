// 单项制造资料导出：一次 invoke 只取一个产物，File/Blob 转 base64 回传，单项失败不影响其余。
//
// 入参（__CLI__.args）：
//   source    'sch' | 'pcb'
//   kind      'bom' | 'netlist' | 'gerber' | 'pnp' | 'image'
//   pageUuid  原理图图页 UUID（source=sch 时激活画布用）
//   pcbUuid   PCB 文档 UUID（source=pcb 时激活画布用）
//   baseName  文件名主体
// 返回：{ kind, file: { name, size, type, base64 } | null, error: string|null }
const args = __CLI__.args || {};

async function toBase64(blob) {
  if (!blob) return null;
  const dataUrl = await new Promise((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => resolve('');
    r.readAsDataURL(blob);
  });
  const base64 = dataUrl.split(',')[1] || '';
  return { name: blob.name || null, size: blob.size || null, type: blob.type || null, base64 };
}

let blob = null;
let error = null;

try {
  if (args.source === 'sch') {
    const tabId = await eda.dmt_EditorControl.openDocument(args.pageUuid);
    await eda.dmt_EditorControl.waitForDocumentReady(tabId, 15000);
    await eda.sch_Document.waitForAllDocsConsistent({ timeoutMs: 30000 });
    if (args.kind === 'bom') {
      // beta 原理图侧 BOM 可能为空表；生产 BOM 以 PCB 侧为准。
      blob = await eda.sch_ManufactureData.getBomFile(`${args.baseName}_BOM`, 'xlsx');
    } else if (args.kind === 'netlist') {
      blob = await eda.sch_ManufactureData.getNetlistFile(`${args.baseName}_Netlist`, 'Protel2');
    }
  } else if (args.source === 'pcb') {
    const tabId = await eda.dmt_EditorControl.openDocument(args.pcbUuid);
    await eda.dmt_EditorControl.waitForDocumentReady(tabId, 15000);
    if (args.kind === 'bom') {
      // beta 下传 "Add into BOM" 过滤规则会把全部器件误滤成空表；不传过滤规则时器件正常入表。
      blob = await eda.pcb_ManufactureData.getBomFile(`${args.baseName}_BOM`, 'xlsx');
    } else if (args.kind === 'gerber') {
      blob = await eda.pcb_ManufactureData.getGerberFile(`${args.baseName}_Gerber`);
    } else if (args.kind === 'pnp') {
      blob = await eda.pcb_ManufactureData.getPickAndPlaceFile(`${args.baseName}_PnP`, 'xlsx', 'mm');
    } else if (args.kind === 'netlist') {
      blob = await eda.pcb_ManufactureData.getNetlistFile(`${args.baseName}_Netlist`, 'JLCEDA');
    } else if (args.kind === 'image') {
      await eda.pcb_RayTracerEngine.init().catch(() => ({}));
      blob = await eda.pcb_RayTracerEngine.exportImage();
    }
  }
} catch (e) {
  error = String((e && e.message) || e);
}

return { kind: args.kind, source: args.source, file: await toBase64(blob), error };
