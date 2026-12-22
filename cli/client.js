/**
 * 嘉立创 EDA 专业版 CLI 调用封装（Node）。
 *
 * 职责：定位可执行文件、统一调用 CLI、解析 JSON 信封、错误判定。
 * 注意：本文件只封装"进程调用层"；画板/导出的具体编辑器 API 在 scripts/ 下
 *      以 invoke 脚本实现，方法签名以本机 `doc api` 输出为准。
 *
 * 信封约定（来自本机 CLI）：
 *   成功 { ok:true, value:{}, logs:[], durationMs:0 }
 *   失败 { ok:false, error:{ code, message } }
 *   invoke 的 ok:true 仅表示脚本跑完，必须再检查 value。
 */

const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');

/** 从输出文本中提取第一段完整 JSON 对象（跳过 crashpad 等日志行）。 */
function extractJson(text) {
  const s = String(text || '');
  const first = s.indexOf('{');
  const last = s.lastIndexOf('}');
  if (first < 0 || last <= first) throw new Error('CLI 输出中未找到 JSON 信封');
  return JSON.parse(s.slice(first, last + 1));
}

class LcedaClient {
  /**
   * @param {object} opts
   * @param {string} [opts.executable]  lceda-pro.exe / easyeda-pro.exe 绝对路径
   */
  constructor(opts = {}) {
    this.executable =
      opts.executable ||
      process.env.LCEDA_CLI ||
      guessExecutable();
  }

  /** 通用调用：返回解析后的信封。 */
  run(args, { timeoutMs = 60000 } = {}) {
    return new Promise((resolve, reject) => {
      execFile(
        this.executable,
        args,
        { timeout: timeoutMs, windowsHide: true, maxBuffer: 1024 * 1024 * 64 },
        (err, stdout, stderr) => {
          const out = stdout || '';
          const errText = stderr || '';
          if (err && !out) return reject(new Error(`${err.message}\n${errText}`));
          try {
            const envelope = extractJson(out);
            resolve(envelope);
          } catch (e) {
            const snippet = out.slice(0, 500) + (out.length > 500 ? `…[${out.length}B]` : '');
            reject(new Error(`解析 CLI 输出失败: ${e.message}\nstdout=${JSON.stringify(snippet)}\nstderr=${errText.slice(0, 300)}`));
          }
        }
      );
    });
  }

  /** 桥接探测：{ connected, endpoint, bridgeVersion, versionMatch } */
  async doctor() {
    const env = await this.run(['doctor']);
    if (!env.ok) throw toError(env);
    return env.value;
  }

  /** 运行模式：ONLINE / HALF_OFFLINE / OFFLINE */
  async modeQuery() {
    const env = await this.run(['mode', 'query']);
    if (!env.ok) throw toError(env);
    return env.value;
  }

  /** 打开裸编辑器会话；headless=true 隐藏窗口。返回 sessionId（字符串或 {sessionId}）。 */
  async openSession(headless = true) {
    const env = await this.run(['open', '--headless', headless ? 'true' : 'false']);
    if (!env.ok) throw toError(env);
    return env.value;
  }

  /** 会话列表 */
  async sessionList() {
    const env = await this.run(['session', 'list']);
    if (!env.ok) throw toError(env);
    return env.value;
  }

  /**
   * 在指定会话中执行 JS 脚本文件。
   * @param {string} sessionId
   * @param {string} codeFile  JS 文件路径（正斜杠）
   * @param {object} [args]    传给脚本的 __CLI__.args
   * @param {number} [timeoutMs]
   */
  async invoke(sessionId, codeFile, args, timeoutMs = 60000) {
    if (!fs.existsSync(codeFile)) throw new Error(`脚本不存在: ${codeFile}`);
    const argv = [
      'invoke',
      '--session', sessionId,
      '--code-file', codeFile.split(path.sep).join('/'),
      '--timeout', String(timeoutMs),
    ];
    if (args !== undefined) argv.push('--args', JSON.stringify(args));
    const env = await this.run(argv, { timeoutMs });
    if (!env.ok) throw toError(env);
    // 注意：invoke 的 ok 仅代表脚本跑完，调用方仍需检查 env.value。
    return env.value;
  }

  /** 关闭 CLI 自建会话（--destroy）。勿用于 origin:user 会话。 */
  async closeSession(sessionId) {
    const env = await this.run(['session', 'close', '--session', sessionId, '--destroy']);
    if (!env.ok) throw toError(env);
    return env.value;
  }
}

function toError(envelope) {
  const code = envelope.error && envelope.error.code;
  const message = envelope.error && envelope.error.message;
  return new Error(`${code || 'ERROR'}: ${message || '未知错误'}`);
}

/** 粗猜可执行路径：环境变量 > 常见目录。生产环境建议显式传入或用 detect.ps1 结果。 */
function guessExecutable() {
  const names = ['lceda-pro.exe', 'easyeda-pro.exe'];
  const roots = ['I:\\lceda-pro', 'C:\\Program Files\\lceda-pro', 'C:\\Program Files\\easyeda-pro'];
  for (const root of roots) {
    for (const n of names) {
      const p = path.join(root, n);
      if (fs.existsSync(p)) return p;
    }
  }
  return names[0];
}

module.exports = { LcedaClient, extractJson };
