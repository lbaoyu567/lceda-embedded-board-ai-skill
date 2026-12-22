/**
 * 需求解析命令行入口：自然语言 → 板卡配置（模型适配层）。
 *
 * 离线契约自测（不调模型，校验示例配置符合契约）：
 *   node scripts/model-parse.js --dry-run --example case-1-led-board
 *
 * 真实模型调用（需先设置对应环境变量 API Key）：
 *   node scripts/model-parse.js --provider deepseek --requirement "做一块 Type-C 供电的 LED 指示板"
 *   node scripts/model-parse.js --provider doubao --model <方舟接入点ID> --requirement-file req.txt
 *   node scripts/model-parse.js --provider ollama --model qwen2.5:3b --requirement "做一块 Type-C 供电的 LED 指示板"
 *
 * 结果写入 out/<案例或时间戳>/model-result.json。
 */

const fs = require('fs');
const path = require('path');
const { parseRequirement } = require('../model/parse.js');
const { validate } = require('../model/schema.js');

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
const example = args.example || 'case-1-led-board';
// 离线自测产物与真实调用产物分目录，避免 dry-run 覆盖 live 记录
const defaultDir = args['dry-run'] ? path.join('out', 'dry-run-' + example) : path.join('out', 'model-' + example);
const outDir = path.join(root, args.out || defaultDir);
fs.mkdirSync(outDir, { recursive: true });

function readRequirement() {
  if (args['requirement-file']) {
    return fs.readFileSync(path.resolve(args['requirement-file']), 'utf8').trim();
  }
  if (args.requirement) return String(args.requirement);
  // 离线模式默认读示例需求文本
  const reqFile = path.join(root, 'model', 'examples', `${example}.requirement.txt`);
  if (fs.existsSync(reqFile)) return fs.readFileSync(reqFile, 'utf8').trim();
  return '';
}

(async () => {
  const requirement = readRequirement();
  let result;

  if (args['dry-run']) {
    // 离线：读取预期配置做契约校验，不发起网络调用。
    const expectedFile = path.join(root, 'model', 'examples', `${example}.expected.json`);
    if (!fs.existsSync(expectedFile)) throw new Error(`离线示例不存在: ${expectedFile}`);
    const config = JSON.parse(fs.readFileSync(expectedFile, 'utf8'));
    const validation = validate(config);
    result = {
      mode: 'dry-run',
      example,
      requirement,
      config,
      validation,
      ok: validation.ok,
      note: '离线契约自测：未调用模型；配置结构通过 schema 校验。真实模型结果待接入 API Key 后补跑。'
    };
  } else {
    if (!requirement) throw new Error('缺少 --requirement "<文本>" 或 --requirement-file <路径>');
    if (!args.provider) throw new Error('真实调用需指定 --provider deepseek|doubao|ollama');
    const res = await parseRequirement({
      provider: args.provider,
      model: args.model || undefined,
      apiKey: args['api-key'] || undefined,
      baseUrl: args['base-url'] || undefined,
      requirement,
      context: args['context-file'] ? JSON.parse(fs.readFileSync(path.resolve(args['context-file']), 'utf8')) : undefined
    });
    result = { mode: 'live', ...res };
  }

  const stamp = new Date().toISOString();
  const outFile = path.join(outDir, 'model-result.json');
  fs.writeFileSync(outFile, JSON.stringify({ ...result, timestamp: stamp }, null, 2));

  console.log(`[model-parse] mode=${result.mode} ok=${result.ok}`);
  if (result.config) {
    console.log(`  项目: ${result.config.projectName} | 器件 ${result.config.parts.length} | 网络 ${result.config.nets.length}`);
  }
  if (result.validation) {
    if (result.validation.errors.length) console.log('  校验错误:', result.validation.errors.join('; '));
    if (result.validation.warnings.length) console.log('  提示:', result.validation.warnings.join('; '));
  }
  if (result.error) console.log('  错误:', result.error);
  console.log(`  产物: ${outFile}`);

  process.exitCode = result.ok ? 0 : 1;
})().catch((e) => {
  console.error('[model-parse] 失败:', e.message);
  process.exitCode = 1;
});
