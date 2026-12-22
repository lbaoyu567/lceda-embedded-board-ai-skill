// 按连线规格拉短线并挂网络标签。同名标签即同一网络，跨器件由标签命名网络，避免长导线交叉。
// 导线端点必须与引脚坐标完全重合（接口不吸附）；锚点与引脚只能水平或竖直偏移。
//
// 入参（__CLI__.args）：
//   projectId, schematicName, pageName   原理图身份
//   parts[]  place-parts 回读结果：{ designator, pins:[{pinNumber,x,y}] }
//   nets[]   连线规格：{ designator, pin(引脚号), net, dx, dy }
//            dx/dy 中仅一个非零，标签锚点 = 引脚 + (dx,dy)
// 返回：{ count, wires:[{net,anchor,wireId}], labels:[{net,anchor,labelId}] }
const args = __CLI__.args || {};
const identity = {
  projectId: args.projectId,
  schematicName: args.schematicName,
  pageName: args.pageName
};

// 位号 → 引脚号 → 坐标
const pinIndex = {};
for (const p of args.parts || []) {
  pinIndex[p.designator] = {};
  for (const pin of p.pins || []) {
    pinIndex[p.designator][pin.pinNumber] = { x: pin.x, y: pin.y };
  }
}

const wires = [];
const labels = [];
for (const spec of args.nets || []) {
  const pin = pinIndex[spec.designator] && pinIndex[spec.designator][spec.pin];
  if (!pin) {
    throw new Error(`wire-nets: 未找到 ${spec.designator} 引脚 ${spec.pin}`);
  }
  const dx = Number(spec.dx) || 0;
  const dy = Number(spec.dy) || 0;
  if ((dx !== 0 && dy !== 0) || (dx === 0 && dy === 0)) {
    throw new Error(`wire-nets: ${spec.designator}.${spec.pin} 引线必须水平或竖直（dx=${dx},dy=${dy}）`);
  }
  const anchor = [pin.x + dx, pin.y + dy];

  const wire = await eda.sch_SourcePrimitiveWire.add({
    ...identity,
    line: [[pin.x, pin.y], anchor],
    net: spec.net
  });
  if (!wire || !wire.ok) {
    throw new Error(`导线 ${spec.designator}.${spec.pin} 失败: ${JSON.stringify(wire && wire.error)}`);
  }

  const label = await eda.sch_SourcePrimitiveAttribute.addNetLabel({
    ...identity,
    net: spec.net,
    x: anchor[0],
    y: anchor[1],
    rotation: spec.rotation || 0
  });
  if (!label || !label.ok) {
    throw new Error(`标签 ${spec.net}@${spec.designator}.${spec.pin} 失败: ${JSON.stringify(label && label.error)}`);
  }

  wires.push({ net: spec.net, designator: spec.designator, pin: spec.pin, anchor, wireId: wire.value.primitiveId });
  labels.push({ net: spec.net, designator: spec.designator, pin: spec.pin, anchor, labelId: label.value.primitiveId });
}

await eda.sch_SourceDocument.waitForPersistReady({ projectId: args.projectId }).catch(() => ({}));
return { count: wires.length, wires, labels };
