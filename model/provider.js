/**
 * 模型厂商适配层（OpenAI 兼容 Chat Completions 协议，原生 https，无第三方依赖）。
 *
 * 已接入端点约定：
 *  - deepseek : https://api.deepseek.com            环境变量 DEEPSEEK_API_KEY
 *  - doubao   : 火山方舟 ARK /api/v3               环境变量 ARK_API_KEY（model 填接入点 ID 或模型名）
 *
 * 其他 OpenAI 兼容端点可通过 opts.baseUrl / opts.model 直接覆盖。
 */

const https = require('https');
const http = require('http');
const { URL } = require('url');

const PROVIDERS = {
  deepseek: {
    baseUrl: 'https://api.deepseek.com',
    env: 'DEEPSEEK_API_KEY',
    defaultModel: 'deepseek-flash',
    requireKey: true
  },
  doubao: {
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    env: 'ARK_API_KEY',
    // 默认便宜够用的 lite；--model 可换模型 ID 或接入点 ID
    defaultModel: 'doubao-seed-2-1-lite-260915',
    requireKey: true
  },
  // Ollama：本地推理（127.0.0.1，不鉴权）；也可 --base-url 切到 Ollama Cloud（https://ollama.com/v1），云端需 OLLAMA_API_KEY。
  // 注意：Ollama Cloud 模型目前不支持结构化输出，且免费额度有限/需充 credits，仅作备选端点。
  ollama: {
    baseUrl: 'http://127.0.0.1:11434/v1',
    env: 'OLLAMA_API_KEY',
    defaultModel: 'qwen2.5:3b',
    requireKey: false
  }
};

/**
 * 发起一次 Chat Completions 调用。
 * @param {object} opts
 * @param {string} opts.provider  deepseek | doubao
 * @param {string} [opts.model]   模型名 / 接入点 ID（缺省用厂商默认）
 * @param {string} [opts.apiKey]  缺省读环境变量
 * @param {string} [opts.baseUrl] 覆盖端点
 * @param {Array<{role:string,content:string}>} opts.messages
 * @param {number} [opts.temperature]
 * @param {number} [opts.timeoutMs]
 * @returns {Promise<{ok:boolean, provider:string, model:string, content:string, raw:any, error?:string}>}
 */
function chatCompletion(opts) {
  const provider = PROVIDERS[opts.provider];
  if (!provider) {
    return Promise.resolve({ ok: false, provider: opts.provider, model: '', content: '', error: `未知厂商: ${opts.provider}（可选: ${Object.keys(PROVIDERS).join(', ')}）` });
  }
  const requireKey = provider.requireKey !== false;
  const apiKey = opts.apiKey || (provider.env ? process.env[provider.env] : '');
  if (requireKey && !apiKey) {
    return Promise.resolve({ ok: false, provider: opts.provider, model: '', content: '', error: `未找到 API Key：请设置环境变量 ${provider.env}（或传入 apiKey）` });
  }
  const model = opts.model || provider.defaultModel;
  if (!model) {
    return Promise.resolve({ ok: false, provider: opts.provider, model: '', content: '', error: '必须通过 --model 提供模型 ID / 接入点 ID' });
  }
  const baseUrl = opts.baseUrl || provider.baseUrl;
  const payload = {
    model,
    messages: opts.messages,
    temperature: opts.temperature === undefined ? 0.2 : opts.temperature,
    response_format: { type: 'json_object' }
  };
  // 豆包默认可能开启深度思考；JSON 解析任务关闭思考，省 token 并避免思考链混入回复
  if (opts.provider === 'doubao') {
    payload.thinking = { type: 'disabled' };
  }
  const body = JSON.stringify(payload);

  return new Promise((resolve) => {
    let u;
    try {
      u = new URL(baseUrl.replace(/\/+$/, '') + '/chat/completions');
    } catch (e) {
      return resolve({ ok: false, provider, model, content: '', error: `baseUrl 非法: ${e.message}` });
    }
    const transport = u.protocol === 'http:' ? http : https;
    const req = transport.request(
      {
        hostname: u.hostname,
        port: u.port || (u.protocol === 'http:' ? 80 : 443),
        path: u.pathname + u.search,
        method: 'POST',
        headers: Object.assign(
          { 'Content-Type': 'application/json' },
          apiKey ? { 'Authorization': `Bearer ${apiKey}` } : {},
          { 'Content-Length': Buffer.byteLength(body) }
        )
      },
      (res) => {
        let chunks = '';
        res.on('data', (d) => (chunks += d));
        res.on('end', () => {
          let raw = null;
          try { raw = chunks ? JSON.parse(chunks) : null; } catch (_) { /* 保留原文 */ }
          if (res.statusCode < 200 || res.statusCode >= 300) {
            const msg = raw && (raw.error && raw.error.message) ? raw.error.message : chunks.slice(0, 300);
            return resolve({ ok: false, provider: opts.provider, model, content: '', raw, error: `HTTP ${res.statusCode}: ${msg}` });
          }
          const content = raw && raw.choices && raw.choices[0] && raw.choices[0].message
            ? raw.choices[0].message.content : '';
          resolve({ ok: true, provider: opts.provider, model, content, raw, error: null });
        });
      }
    );
    req.setTimeout(opts.timeoutMs || 60000, () => {
      req.destroy(new Error('请求超时'));
    });
    req.on('error', (e) => resolve({ ok: false, provider: opts.provider, model, content: '', error: e.message }));
    req.write(body);
    req.end();
  });
}

module.exports = { chatCompletion, PROVIDERS };
