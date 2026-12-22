// 按器件清单从系统库放置器件，并回读位号、属性与引脚几何。
// 入参（__CLI__.args）：
//   projectId, schematicName, pageName   原理图身份
//   libraryUuid                        系统库 UUID（可被单个 part 覆盖）
//   parts[]  { role, name, designator, x, y, rotation?, mirror?, supplierId?, note? }
// 返回：{ count, parts: [{ designator, primitiveId, supplierId, x, y, rotation, pins }] }
const args = __CLI__.args || {};
const identity = {
  projectId: args.projectId,
  schematicName: args.schematicName,
  pageName: args.pageName
};
const parts = Array.isArray(args.parts) ? args.parts : [];
if (!parts.length) throw new Error('place-parts: parts 为空');

const results = [];
for (const p of parts) {
  const libraryUuid = p.libraryUuid || args.libraryUuid;
  if (!libraryUuid || !p.name || !p.designator) {
    throw new Error(`place-parts: 器件缺少 libraryUuid/name/designator: ${JSON.stringify(p)}`);
  }
  const added = await eda.sch_SourcePrimitiveComponent.add({
    ...identity,
    libraryUuid,
    name: p.name,
    x: p.x,
    y: p.y,
    designator: p.designator,
    rotation: p.rotation || 0,
    mirror: !!p.mirror
  });
  if (!added || !added.ok) {
    throw new Error(`放置 ${p.designator}(${p.name}) 失败: ${JSON.stringify(added && added.error)}`);
  }

  const got = await eda.sch_SourcePrimitiveComponent.get({
    ...identity,
    primitiveId: added.value.primitiveId
  });
  if (!got || !got.ok) {
    throw new Error(`回读 ${p.designator} 失败: ${JSON.stringify(got && got.error)}`);
  }
  const v = got.value;
  results.push({
    role: p.role || null,
    designator: v.designator,
    primitiveId: v.primitiveId,
    supplierId: (v.properties && v.properties['Supplier Part']) || null,
    x: v.x,
    y: v.y,
    rotation: v.rotation,
    mirror: v.mirror,
    pins: v.pins || []
  });
}

// 等待落盘（云端非 folder 工程返回 notApplicable，属成功，不重试）。
await eda.sch_SourceDocument
  .waitForPersistReady({ projectId: args.projectId })
  .catch(() => ({}));

return { count: results.length, parts: results };
