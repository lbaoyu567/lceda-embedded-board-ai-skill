/**
 * 案例 3 增量改版编排（Node 侧）：
 *   1. 在同一工程内先按案例 2 基线配置放置器件、连线（基线壳）；
 *   2. 读取基线网表快照（位号 + 锁定网络成员）；
 *   3. 追加案例 3 增量器件与网络；
 *   4. 复验：基线位号保留、锁定网络成员未减少、增量器件/网络就位；
 *   5. 原理图/PCB DRC → 同步 PCB → 分项导出制造资料。
 *
 * 用法：
 *   node scripts/run-revision.js [--out ../out] [--skip-export]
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
const caseName = 'case-3-revision';
const baseCase = 'case-2-mcu-minimal';

const baseDir = path.join(root, 'cases', baseCase);
const revDir = path.join(root, 'cases', caseName);
if (!fs.existsSync(baseDir) || !fs.existsSync(revDir)) throw new Error('基线或案例 3 目录不存在');

const baseParts = JSON.parse(fs.readFileSync(path.join(baseDir, 'parts.json'), 'utf8'));
const baseWires = JSON.parse(fs.readFileSync(path.join(baseDir, 'wires.json'), 'utf8'));
const revParts = JSON.parse(fs.readFileSync(path.join(revDir, 'revision-parts.json'), 'utf8'));
const revWires = JSON.parse(fs.readFileSync(path.join(revDir, 'revision-wires.json'), 'utf8'));

const outDir = path.join(root, args.out || path.join('out', caseName));
fs.mkdirSync(outDir, { recursive: true });

const client = new LcedaClient();
let ownSession = false;
let sessionId = args.session;

const STEP_TIMEOUT = 60000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const bootDelay = Number(args['boot-delay'] || 8000);

// 基线锁定网络：改版后这些网络的成员不得减少
const LOCKED_NETS = ['+5V', '3V3', 'GND', 'NRST', 'SWDIO', 'SWCLK', 'LED_DRIVE', 'LED_ANODE', 'UART_TX', 'UART_RX'];
const REV_DESIGNATORS = revParts.parts.map((p) => p.designator);
const REV_NET_EXPECT = {
  KEY_IN: ['U1.18', 'SW2.1'],
  LED2_DRIVE: ['U1.19', 'R3.1'],
  LED2_ANODE: ['R3.2', 'LED2.2']
};

async function invoke(script, invokeArgs, timeout = STEP_TIMEOUT) {
  const codeFile = path.join(root, 'scripts', script);
  return client.invoke(sessionId, codeFile, invokeArgs, timeout);
}

function netMembers(netlist) {
  const map = new Map();
  for (const c of netlist.components || []) {
    for (const p of c.pins || []) {
      if (!p.net) continue;
      const key = `${c.designator}.${p.pin}`;
      if (!map.has(p.net)) map.set(p.net, new Set());
      map.get(p.net).add(key);
    }
  }
  return map;
}

function decodeAndWrite(fileEntry, fileName) {
  if (!fileEntry || !fileEntry.base64) return null;
  const buf = Buffer.from(fileEntry.base64, 'base64');
  fs.writeFileSync(path.join(outDir, fileName), buf);
  return { file: fileName, size: buf.length, name: fileEntry.name, type: fileEntry.type };
}

(async () => {
  if (!sessionId) {
    const opened = await client.openSession(true);
    sessionId = typeof opened === 'string' ? opened : opened.sessionId;
    ownSession = true;
    await sleep(bootDelay);
  }
  console.log(`[run-revision] session=${sessionId} base=${baseCase} revision=${caseName} bootDelay=${ownSession ? bootDelay : 0}ms`);

  // 1. 建工程（基线壳）
  const project = await invoke('create-project.js', { friendlyName: caseName, projectName: caseName });
  console.log('[1] 工程:', project.projectUuid, project.schematicName, project.pageName, project.pcbName);
  const identity = { projectId: project.projectUuid, schematicName: project.schematicName, pageName: project.pageName };

  // 2. 基线：放器件 + 连线
  const placedBase = await invoke('place-parts.js', {
    ...identity,
    libraryUuid: baseParts.libraryUuid,
    parts: baseParts.parts
  });
  console.log('[2] 基线器件:', placedBase.parts.map((p) => p.designator).join(', '));
  await invoke('wire-nets.js', { ...identity, parts: placedBase.parts, nets: baseWires.nets });

  // 3. 基线网表快照
  const baseNetlist = await invoke('check-netlist.js', {
    pageUuid: project.pageUuid,
    expectedDesignators: baseParts.parts.map((p) => p.designator)
  });
  const baseMembers = netMembers(baseNetlist);
  console.log('[3] 基线网表位号:', baseNetlist.designators.join(', '), '缺失:', baseNetlist.missing.join(', ') || '无');

  // 4. 增量：放器件 + 连线（合并基线引脚索引供引线定位）
  const placedRev = await invoke('place-parts.js', {
    ...identity,
    libraryUuid: revParts.parts[0] && revParts.parts[0].libraryUuid || baseParts.libraryUuid,
    parts: revParts.parts
  });
  console.log('[4] 增量器件:', placedRev.parts.map((p) => p.designator).join(', '));
  const mergedParts = [...placedBase.parts, ...placedRev.parts];
  await invoke('wire-nets.js', { ...identity, parts: mergedParts, nets: revWires.nets });

  // 5. 复验网表：基线位号保留、锁定网络成员未减少、增量就位
  const revisedNetlist = await invoke('check-netlist.js', {
    pageUuid: project.pageUuid,
    expectedDesignators: [...baseParts.parts.map((p) => p.designator), ...REV_DESIGNATORS]
  });
  const revMembers = netMembers(revisedNetlist);

  const problems = [];
  const missingBase = baseNetlist.designators.filter((d) => !revisedNetlist.designators.includes(d));
  if (missingBase.length) problems.push(`基线位号丢失: ${missingBase.join(', ')}`);

  for (const net of LOCKED_NETS) {
    const before = baseMembers.get(net) || new Set();
    const after = revMembers.get(net) || new Set();
    const lost = [...before].filter((m) => !after.has(m));
    if (lost.length) problems.push(`锁定网络 ${net} 成员减少: ${lost.join(', ')}`);
  }

  for (const d of REV_DESIGNATORS) {
    if (!revisedNetlist.designators.includes(d)) problems.push(`增量位号缺失: ${d}`);
  }
  for (const [net, expect] of Object.entries(REV_NET_EXPECT)) {
    const got = [...(revMembers.get(net) || [])].sort();
    const want = [...expect].sort();
    if (got.join('|') !== want.join('|')) problems.push(`增量网络 ${net} 不符: 期望 ${want.join(',')}，实际 ${got.join(',')}`);
  }

  console.log('[5] 复验位号:', revisedNetlist.designators.join(', '), '缺失:', revisedNetlist.missing.join(', ') || '无');
  if (problems.length) {
    console.error('[5] 复验未通过:\n - ' + problems.join('\n - '));
    throw new Error('增量改版复验失败: ' + problems.join('; '));
  }
  console.log('[5] 复验通过：基线位号与锁定网络保留，增量器件/网络就位');

  // 6. 原理图 DRC
  const schDrc = await invoke('check-drc.js', { schematic: { pageUuid: project.pageUuid } });
  console.log('[6] 原理图 DRC passed=', schDrc.schematic.passed, JSON.stringify(schDrc.schematic.summary));

  // 7. 同步 PCB + PCB DRC
  const sync = await invoke('sync-pcb.js', { pcbUuid: project.pcbUuid, schematicUuid: project.schematicUuid });
  console.log('[7] PCB 导入器件:', sync.designators.join(', ') || '空');
  const pcbDrc = await invoke('check-drc.js', { pcb: { uuid: project.pcbUuid } });
  console.log('[8] PCB DRC passed=', pcbDrc.pcb && pcbDrc.pcb.passed, JSON.stringify(pcbDrc.pcb && pcbDrc.pcb.summary));

  // 8. 分项导出
  const result = { project, baseline: { designators: baseNetlist.designators, missing: baseNetlist.missing }, revision: { designators: revisedNetlist.designators, missing: revisedNetlist.missing, problems }, schDrc, netlist: revisedNetlist, sync, pcbDrc, exports: null, errors: {} };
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
          source: item.source, kind: item.kind, baseName: caseName,
          pageUuid: project.pageUuid, pcbUuid: project.pcbUuid
        }, 90000);
        if (r.file && r.file.base64) written[item.key] = decodeAndWrite(r.file, `${caseName}_${item.key}.${item.ext}`);
        else { written[item.key] = null; if (r.error) errors[item.key] = r.error; }
      } catch (e) {
        written[item.key] = null;
        errors[item.key] = e.message;
      }
    }
    result.exports = written;
    result.errors = errors;
    console.log('[9] 导出:', JSON.stringify(written));
  }

  fs.writeFileSync(path.join(outDir, 'result.json'), JSON.stringify(result, null, 2));
  console.log(`[run-revision] 产物目录: ${outDir}`);
})()
  .catch((e) => {
    console.error('[run-revision] 失败:', e.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (ownSession && sessionId) await client.closeSession(sessionId).catch(() => ({}));
  });
