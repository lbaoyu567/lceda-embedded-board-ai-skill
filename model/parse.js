/**
 * 需求解析入口：调用模型把自然语言解析为板卡配置，并做契约校验。
 *
 *   const { parseRequirement } = require('./model/parse.js');
 *   const result = await parseRequirement({ provider: 'deepseek', requirement: '...' });
 */

const { chatCompletion } = require('./provider.js');
const { buildMessages } = require('./prompt.js');
const { validate } = require('./schema.js');

/** 从模型回复中截取第一段完整 JSON 对象。 */
function extractJson(content) {
  const s = String(content || '');
  const first = s.indexOf('{');
  const last = s.lastIndexOf('}');
  if (first < 0 || last <= first) throw new Error('模型回复中未找到 JSON 对象');
  return JSON.parse(s.slice(first, last + 1));
}

/**
 * @param {object} opts
 * @param {string} opts.provider   deepseek | doubao
 * @param {string} [opts.model]
 * @param {string} [opts.apiKey]
 * @param {string} opts.requirement 自然语言需求
 * @param {object} [opts.context]
 * @returns {Promise<{ok:boolean, provider:string, model:string, requirement:string, config:object, validation:object, raw:string, error?:string}>}
 */
async function parseRequirement(opts) {
  const messages = buildMessages(opts.requirement, opts.context);
  const res = await chatCompletion({
    provider: opts.provider,
    model: opts.model,
    apiKey: opts.apiKey,
    baseUrl: opts.baseUrl,
    messages,
    temperature: opts.temperature
  });

  if (!res.ok) {
    return { ok: false, provider: res.provider, model: res.model, requirement: opts.requirement, config: null, validation: null, raw: '', error: res.error };
  }

  let config;
  try {
    config = extractJson(res.content);
  } catch (e) {
    return { ok: false, provider: res.provider, model: res.model, requirement: opts.requirement, config: null, validation: null, raw: res.content, error: `JSON 解析失败: ${e.message}` };
  }

  const validation = validate(config);
  return {
    ok: validation.ok,
    provider: res.provider,
    model: res.model,
    requirement: opts.requirement,
    config,
    validation,
    raw: res.content,
    error: validation.ok ? null : validation.errors.join('; ')
  };
}

module.exports = { parseRequirement, extractJson, validate };
