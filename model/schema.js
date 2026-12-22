/**
 * 板卡配置 JSON 契约与校验（模型解析输出的目标结构）。
 *
 * 模型负责把自然语言需求解析为结构化板卡配置；器件立创料号（supplierId）、
 * 坐标（x/y）与精确引脚号属于库检索 / 布局环节，允许留空，由后续流程补齐，
 * 校验时记为 warning 而非 error。
 *
 * 配置结构：
 * {
 *   projectName: string,
 *   summary: string,
 *   powerRails: string[],
 *   parts: [{ role, name, designator, note, supplierId?, x?, y?, rotation? }],
 *   nets:  [{ designator, pin, net, note }]
 * }
 */

const VALID_ROLES = new Set([
  'connector', 'mcu', 'power', 'ldo', 'resistor', 'capacitor', 'decoupling',
  'led', 'button', 'switch', 'header', 'crystal', 'peripheral'
]);

/**
 * 校验配置。返回 { ok, errors: string[], warnings: string[] }。
 * @param {any} config
 */
function validate(config) {
  const errors = [];
  const warnings = [];

  if (!config || typeof config !== 'object') {
    return { ok: false, errors: ['配置不是对象'], warnings };
  }

  if (!config.projectName || typeof config.projectName !== 'string') {
    errors.push('缺少 projectName（项目名称）');
  }
  if (!Array.isArray(config.parts) || config.parts.length === 0) {
    errors.push('parts 为空：至少需要一个器件');
  }
  if (!Array.isArray(config.nets)) {
    errors.push('nets 必须是数组（可为空数组）');
  }

  const designators = new Set();
  const parts = Array.isArray(config.parts) ? config.parts : [];
  parts.forEach((p, i) => {
    const where = `parts[${i}]`;
    if (!p.role) errors.push(`${where} 缺少 role`);
    else if (!VALID_ROLES.has(p.role)) warnings.push(`${where} role="${p.role}" 不在约定枚举内`);
    if (!p.name) errors.push(`${where} 缺少 name（器件类型 / 名称）`);
    if (!p.designator) errors.push(`${where} 缺少 designator（位号）`);
    if (p.designator) {
      if (designators.has(p.designator)) errors.push(`${where} 位号 ${p.designator} 重复`);
      designators.add(p.designator);
    }
    if (!p.supplierId) warnings.push(`${where} ${p.designator} 未给料号，需库检索补齐`);
    if (p.x === undefined || p.y === undefined) warnings.push(`${where} ${p.designator} 未给坐标，需布局补齐`);
  });

  const nets = Array.isArray(config.nets) ? config.nets : [];
  nets.forEach((n, i) => {
    const where = `nets[${i}]`;
    if (!n.designator) errors.push(`${where} 缺少 designator`);
    if (n.pin === undefined || n.pin === null || n.pin === '') errors.push(`${where} 缺少 pin`);
    if (!n.net) errors.push(`${where} 缺少 net（网络名）`);
    if (n.designator && !designators.has(n.designator)) {
      warnings.push(`${where} 网络引用了不存在的位号 ${n.designator}`);
    }
  });

  return { ok: errors.length === 0, errors, warnings };
}

module.exports = { validate, VALID_ROLES };
