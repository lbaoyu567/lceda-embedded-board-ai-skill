/**
 * 案例编排运行器（Node 侧）：串联 create-project → place-parts → wire-nets →
 * check-drc → check-netlist → sync-pcb → export-one（分项导出），制造资料 base64 落盘。
 *
 * 用法：
 *   node scripts/run-case.js --case case-1-led-board --session <sessionId> [--out ../out] [--skip-export]
 *
 * 不传 --session 时由 client.openSession 新建 headless 会话（结束后自动关闭）。
 */
const fs = require('fs');
const path = require('path');
const { LcedaClient } = require('../cli/client.js');

const root = path.join(__dirname, '..');

function parseArgv(argv) {
  const out = {};
  for (let i = 2; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const key = argv[i].slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) out[key] = true;
      else { out[key] = next; i++; }
    }
  }
  return out;
}

const args = parseArgv(process.argv);
const caseName = args.case;
if (!caseName) throw new Error('缺少 --case <案例目录名>');

const caseDir = path.join(root, 'cases', caseName);
if (!fs.existsSync(caseDir)) throw new Error(`案例目录不存在: ${caseDir}`);

const partsConfig = JSON.parse(fs.readFileSync(path.join(caseDir, 'parts.json'), 'utf8'));
const wiresConfig = JSON.parse(fs.readFileSync(path.join(caseDir, 'wires.json'), 'utf8'));
const outDir = path.join(root, args.out || path.join('out', caseName));
fs.mkdirSync(outDir, { recursive: true });

const client = new LcedaClient();
let ownSession = false;
let sessionId = args.session;

const STEP_TIMEOUT = 60000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// 新 headless 会话首帧 / 消息总线初始化需要数秒，立即调用工程接口会返回 undefined
const bootDelay = Number(args['boot-delay'] || 8000);

async function invoke(script, invokeArgs, timeout = STEP_TIMEOUT) {
  const codeFile = path.join(root, 'scripts', script);
  const res = await client.invoke(sessionId, codeFile, invokeArgs, timeout);
  return res;
}

function decodeAndWrite(fileEntry, fileName) {
  if (!fileEntry || !fileEntry.base64) return null;
  const buf = Buffer.from(fileEntry.base64, 'base64');
  const target = path.join(outDir, fileName);
  fs.writeFileSync(target, buf);
  return { file: fileName, size: buf.length, name: fileEntry.name, type: fileEntry.type };
}

(async () => {
  if (!sessionId) {
    const opened = await client.openSession(true);
    sessionId = typeof opened === 'string' ? opened : opened.sessionId;
    ownSession = true;
    await sleep(bootDelay);
  }
  console.log(`[run-case] session=${sessionId} case=${caseName} bootDelay=${ownSession ? bootDelay : 0}ms`);

  // 1. 建工程
  const project = await invoke('create-project.js', {
    friendlyName: caseName,
    projectName: caseName
  });
  console.log('[1] 工程:', project.projectUuid, project.schematicName, project.pageName, project.pcbName);
  const identity = {
    projectId: project.projectUuid,
    schematicName: project.schematicName,
    pageName: project.pageName
  };

  // 2. 放器件
  const placed = await invoke('place-parts.js', {
    ...identity,
    libraryUuid: partsConfig.libraryUuid,
    parts: partsConfig.parts
  });
  console.log('[2] 放置器件:', placed.parts.map((p) => p.designator).join(', '));

  // 3. 连线 + 标签
  const wired = await invoke('wire-nets.js', {
    ...identity,
    parts: placed.parts,
    nets: wiresConfig.nets
  });
  console.log('[3] 连线:', wired.count, '标签:', wired.labels.length);

  // 4. 原理图 DRC
  const schDrc = await invoke('check-drc.js', { schematic: { pageUuid: project.pageUuid } });
  console.log('[4] 原理图 DRC passed=', schDrc.schematic.passed, JSON.stringify(schDrc.schematic.summary));

  // 5. 网表核对
  const netlist = await invoke('check-netlist.js', {
    pageUuid: project.pageUuid,
    expectedDesignators: partsConfig.parts.map((p) => p.designator)
  });
  console.log('[5] 网表位号:', netlist.designators.join(', '), '缺失:', netlist.missing.join(', ') || '无');

  // 6. 同步到 PCB
  const sync = await invoke('sync-pcb.js', {
    pcbUuid: project.pcbUuid,
    schematicUuid: project.schematicUuid
  });
  console.log('[6] PCB 导入器件:', sync.designators.join(', ') || '空');

  // 7. PCB DRC
  const pcbDrc = await invoke('check-drc.js', { pcb: { uuid: project.pcbUuid } });
  console.log('[7] PCB DRC passed=', pcbDrc.pcb && pcbDrc.pcb.passed, JSON.stringify(pcbDrc.pcb && pcbDrc.pcb.summary));

  // 8. 分项导出制造资料：原理图侧 BOM / 网表可靠；PCB 侧 Gerber / 坐标 / 光追图待板框与布局后生成
  const result = { project, placed, wired, schDrc, netlist, sync, pcbDrc, exports: null, errors: {} };
  if (!args['skip-export']) {
    const plan = [
      { key: 'bom', source: 'pcb', kind: 'bom', ext: 'xlsx' },
      { key: 'netlist', source: 'sch', kind: 'netlist', ext: 'net' },
      { key: 'gerber', source: 'pcb', kind: 'gerber', ext: 'zip' },
      { key: 'pnp', source: 'pcb', kind: 'pnp', ext: 'xlsx' },
      { key: 'image', source: 'pcb', kind: 'image', ext: 'png' }
    ];
    const written = {};
    const errors = {};
    for (const item of plan) {
      try {
        const r = await invoke('export-one.js', {
          source: item.source,
          kind: item.kind,
          baseName: caseName,
          pageUuid: project.pageUuid,
          pcbUuid: project.pcbUuid
        }, 90000);
        if (r.file && r.file.base64) {
          written[item.key] = decodeAndWrite(r.file, `${caseName}_${item.key}.${item.ext}`);
        } else {
          written[item.key] = null;
          if (r.error) errors[item.key] = r.error;
        }
      } catch (e) {
        written[item.key] = null;
        errors[item.key] = e.message;
      }
    }
    result.exports = written;
    result.errors = errors;
    console.log('[8] 导出:', JSON.stringify(written));
  }

  fs.writeFileSync(path.join(outDir, 'result.json'), JSON.stringify(result, null, 2));
  console.log(`[run-case] 产物目录: ${outDir}`);
})()
  .catch((e) => {
    console.error('[run-case] 失败:', e.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (ownSession && sessionId) {
      await client.closeSession(sessionId).catch(() => ({}));
    }
  });
