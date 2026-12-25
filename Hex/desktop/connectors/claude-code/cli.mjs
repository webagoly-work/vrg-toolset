// cli.mjs: which program is Claude Code, and with which arguments and surroundings it is started. Every value is an item of an argument
// list; no shell reads it. Flags: code.claude.com/docs/en/cli-reference.md and `claude --help` of 2.1.353, checked 2026-12-22.
import fs from 'node:fs';
import path from 'node:path';

// Skipping the permission checks is not on the list, on purpose. 'manual' is sent too, not left out: since 2.1.283 a bare start may be 'auto'.
export const MODES = ['manual', 'plan', 'acceptEdits', 'auto'];
export const MODELS = ['', 'opus', 'sonnet', 'haiku', 'fable'];

// The real exe. The npm shim (claude.cmd) would go through cmd.exe, which reads %, & and quotes in a message as its own signs.
export function findClaude(env = process.env) {
  if (env.HEX_CLAUDE) return fs.existsSync(env.HEX_CLAUDE) ? env.HEX_CLAUDE : null;
  const key = Object.keys(env).find(k => k.toUpperCase() === 'PATH');
  for (const d of [...String(env[key] || '').split(path.delimiter), path.join(env.USERPROFILE || env.HOME || '', '.local', 'bin'), path.join(env.APPDATA || '', 'npm')]) {
    if (!d || !path.isAbsolute(d)) continue;
    for (const f of [path.join(d, 'claude.exe'), path.join(d, 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe')]) if (fs.existsSync(f)) return f;
  }
  return null;
}
// A .mjs or .js in HEX_CLAUDE is the tests' stand-in. HEX_CLAUDE_NODE names the Node that runs it: electron.exe is a windowed program, and
// Windows connects those to no terminal, so it would end at once.
export const commandOf = (exe, args, env = process.env) => (/\.m?js$/.test(exe) ? { exe: env.HEX_CLAUDE_NODE || process.execPath, args: [exe, ...args], node: true } : { exe, args, node: false });

export function startArgs({ id, name = '', model = '', mode = 'manual', prompt = '' }) {
  const a = ['--session-id', id, '--permission-mode', mode];
  if (name) a.push('--name=' + name);                               // one item, so a name that begins with "-" is still a name
  if (model) a.push('--model', model);
  if (prompt) a.push('--', prompt);                                 // after "--" nothing is a flag
  return a;
}
export function resumeArgs({ id, model = '', mode = 'manual' }) { return ['--resume', id, '--permission-mode', mode, ...(model ? ['--model', model] : [])]; }

// The person's own environment. When HEX itself was started from inside a Claude session, that session's marks are left out, or the new
// one would take itself for its child.
export function childEnv(env = process.env, node = false) {
  const out = {}, nested = !!env.CLAUDECODE;
  for (const [k, v] of Object.entries(env)) {
    if (v === undefined || /^(ELECTRON_|HEX_)/i.test(k) || /^NODE_OPTIONS$/i.test(k)) continue;
    if (nested && /^(CLAUDE|ANTHROPIC_BASE_URL)/i.test(k) && !/^CLAUDE_(CONFIG_DIR|CODE_GIT_BASH_PATH)$/i.test(k)) continue;
    out[k] = v;
  }
  if (node) out.ELECTRON_RUN_AS_NODE = '1';
  return { ...out, TERM: 'xterm-256color', COLORTERM: 'truecolor' };
}
export const configDir = (env = process.env) => (env.CLAUDE_CONFIG_DIR ? path.resolve(env.CLAUDE_CONFIG_DIR) : path.join(env.USERPROFILE || env.HOME || '', '.claude'));
