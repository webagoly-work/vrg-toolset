// fake-claude.mjs: a harmless stand-in for Claude Code (HEX_CLAUDE points at it). It understands the flags HEX uses, writes a made-up
// record into CLAUDE_CONFIG_DIR and asks one permission question on the screen, laid out as Claude Code 2.1 does. It calls nothing.
//   fake-claude.mjs agents --json   → <CLAUDE_CONFIG_DIR>/list.json, or []
import fs from 'node:fs';
import path from 'node:path';

const dir = process.env.CLAUDE_CONFIG_DIR, a = process.argv.slice(2);
if (a[0] === 'agents') {
  try { process.stdout.write(fs.readFileSync(path.join(dir, 'list.json'), 'utf8')); } catch { process.stdout.write('[]'); }
} else {
  const flag = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : ''; }, resumed = flag('--resume'), id = resumed || flag('--session-id');
  const cut = a.indexOf('--'), prompt = cut >= 0 ? a[cut + 1] : '', file = path.join(dir, 'projects', 'made-up', id + '.jsonl');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(path.join(dir, 'args-' + id + (resumed ? '-again' : '') + '.json'), JSON.stringify({ args: a, cwd: process.cwd(), nested: process.env.CLAUDECODE || '', asNode: process.env.HEX_HOME || '' }));
  const put = o => fs.appendFileSync(file, JSON.stringify({ timestamp: new Date().toISOString(), cwd: process.cwd(), gitBranch: 'demo', entrypoint: 'cli', permissionMode: flag('--permission-mode'), ...o }) + '\n');
  const says = (content, stop) => put({ type: 'assistant', message: { id: 'm' + Math.random(), model: 'claude-made-up', role: 'assistant', content, stop_reason: stop } });
  const out = s => process.stdout.write(s);
  const box = () => out('\x1b[2J\x1b[H' + ['● Megnézem, mi van a mappában.', '', '─'.repeat(60), ' Bash command', '', ' Kiír egy szót', '╌'.repeat(60), ' echo demo', '╌'.repeat(60), ' Do you want to proceed?', ' \x1b[36m❯ 1. Yes\x1b[0m', "   2. Yes, and don't ask again for', '      echo:* in this project", '   3. No, and tell Claude what to do differently (esc)', ''].join('\r\n'));
  const idle = () => out('\r\n' + '─'.repeat(60) + '\r\n❯ ');
  let state = 'idle';
  if (prompt) {
    put({ type: 'user', message: { role: 'user', content: prompt } });
    says([{ type: 'text', text: 'Megnézem, mi van a mappában.' }, { type: 'tool_use', id: 't1', name: 'Bash', input: { command: 'echo demo', description: 'Kiír egy szót' } }], 'tool_use');
    state = 'asks'; box();
  } else { out(resumed ? 'Folytatom: ' + id : 'Claude Code (utánzat)'); idle(); }
  process.stdin.setRawMode?.(true);
  process.stdin.on('data', d => {
    const k = String(d);
    if (state === 'asks') {
      if (!/^[123\x1b]$/.test(k)) return;
      state = 'idle';
      const yes = k === '1' || k === '2';
      put({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: yes ? 'demo' : 'no', is_error: !yes }] } });
      says([{ type: 'text', text: yes ? 'Kész: a parancs lefutott.' : 'Rendben, nem futtatom.' }], 'end_turn');
      out('\x1b[2J\x1b[H● ' + (yes ? 'Kész: a parancs lefutott.' : 'Rendben, nem futtatom.')); idle();
    } else if (k === '\x04') process.exit(0);
    else out(k === '\r' ? '\r\n❯ ' : k);
  });
  process.stdin.resume();
}
