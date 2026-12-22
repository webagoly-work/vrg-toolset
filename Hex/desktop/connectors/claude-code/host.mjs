// host.mjs: the process that holds the terminals of the sessions HEX has started. JSON lines on stdin and stdout.
//   in:  open { id, exe, args, cwd, env, cols, rows } · write { id, data } · resize { id, cols, rows } · kill { id }
//        attach { id, no } · answer { id, no, mark, key }
//   out: opened { id } · failed { id, why } · data { id, seq, data } · prompt { id, prompt | null } · size { id, cols, rows } · exit { id, code }
//        reply { no, value }
// It lives apart from the window, so a slow start of claude.exe does not freeze HEX. When HEX goes, stdin closes and the terminals end too:
// nothing is left running unseen. Origin: Dashboard/shell/pty-host.js and lib/pty.js, rewritten; the screen reading is new.
import { createRequire } from 'node:module';
import readline from 'node:readline';
import { Terminal } from '../../features/sessions/third-party/xterm/xterm.mjs';
import { readPrompt, markOf } from './prompt.mjs';

const pty = createRequire(import.meta.url)('./third-party/node-pty');
const KEEP = 400_000, terms = new Map();
const send = o => process.stdout.write(JSON.stringify(o) + '\n');
const number = (v, a, b, or) => (Number.isInteger(v) ? Math.min(b, Math.max(a, v)) : or);

function look(t) {                                                  // the question on the screen, if there is one
  const b = t.screen.buffer.active, lines = [];
  for (let i = 0; i < t.screen.rows; i++) { const l = b.getLine(b.baseY + i); lines.push(l ? l.translateToString(true) : ''); }
  const p = readPrompt(lines);
  return p && { ...p, mark: markOf(p) };
}
function check(t) {
  const p = look(t), mark = p ? p.mark : '';
  if (mark !== t.mark) { t.mark = mark; send({ ev: 'prompt', id: t.id, prompt: p }); }
}
const later = t => { if (!t.timer) t.timer = setTimeout(() => { t.timer = 0; if (terms.get(t.id) === t) check(t); }, 120); };
function flush(t) {
  clearTimeout(t.out); t.out = 0;
  if (!t.fresh) return;
  const data = t.fresh; t.fresh = '';
  t.kept += data;
  if (t.kept.length > KEEP * 1.5) t.kept = t.kept.slice(t.kept.indexOf('\n', t.kept.length - KEEP) + 1);
  send({ ev: 'data', id: t.id, seq: ++t.seq, data });
}

function open(m) {
  if (terms.has(m.id)) return send({ ev: 'failed', id: m.id, why: 'twice' });
  const cols = number(m.cols, 20, 500, 100), rows = number(m.rows, 5, 200, 30);
  let proc;
  try { proc = pty.spawn(m.exe, m.args, { name: 'xterm-256color', cols, rows, cwd: m.cwd, env: m.env, useConpty: true }); }
  catch (e) { return send({ ev: 'failed', id: m.id, why: String(e.message).slice(0, 200) }); }
  const t = { id: m.id, proc, cols, rows, kept: '', fresh: '', seq: 0, out: 0, timer: 0, mark: '', screen: new Terminal({ cols, rows, scrollback: 0 }) };
  terms.set(m.id, t);
  proc.onData(d => { t.fresh += d; if (!t.out) t.out = setTimeout(() => flush(t), 16); t.screen.write(d, () => later(t)); });
  proc.onExit(e => { flush(t); terms.delete(t.id); clearTimeout(t.timer); t.screen.dispose(); send({ ev: 'exit', id: t.id, code: e.exitCode ?? 0 }); });
  send({ ev: 'opened', id: m.id });
}

const OPS = {
  open,
  write(m, t) { t.proc.write(m.data); },
  resize(m, t) {
    const cols = number(m.cols, 20, 500, t.cols), rows = number(m.rows, 5, 200, t.rows);
    if (cols === t.cols && rows === t.rows) return;
    Object.assign(t, { cols, rows });
    t.proc.resize(cols, rows); t.screen.resize(cols, rows); later(t);
    send({ ev: 'size', id: t.id, cols, rows });
  },
  kill(m, t) { t.proc.kill(); },
  attach(m, t) { flush(t); send({ ev: 'reply', no: m.no, value: { data: t.kept, seq: t.seq, cols: t.cols, rows: t.rows } }); },
  // the question must still be the one the person saw, on the screen as it is now
  answer(m, t) {
    t.screen.write('', () => {
      const p = look(t), ok = !!p && p.mark === m.mark && (m.key === 'esc' || (!p.many && p.options.some(o => o.key === m.key)));
      if (ok) t.proc.write(m.key === 'esc' ? '\x1b' : m.key);
      send({ ev: 'reply', no: m.no, value: { ok } });
    });
  },
};
readline.createInterface({ input: process.stdin }).on('line', l => {
  let m; try { m = JSON.parse(l); } catch { return; }
  const t = terms.get(m.id);
  if (!Object.hasOwn(OPS, m.op)) return;
  if (m.op !== 'open' && !t) { if (m.no) send({ ev: 'reply', no: m.no, value: null }); return; }
  try { OPS[m.op](m, t); } catch (e) { if (m.no) send({ ev: 'reply', no: m.no, value: null }); }
}).on('close', () => {
  for (const t of terms.values()) try { t.proc.kill(); } catch { /* already gone */ }
  setTimeout(() => process.exit(0), terms.size ? 1500 : 0);
});
process.stdout.on('error', () => {});
