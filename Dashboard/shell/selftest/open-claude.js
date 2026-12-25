// `--open-claude` probe (real Electron, temp home; Atelier, Dev Night 2026-12-16): a spec is loaded the way main loads the flag's file, the
// page asks for the launch, and the session comes up in the centre terminal of the session-default Lap (Changes, Files, Environment around
// it), on a session Lap bound to the session id, named by the spec. Never a real Claude: VRG_CLAUDE_BIN = test/fixtures/fake-claude-live.js,
// and the session id is a dummy. A reloaded page adopts the same terminal again on the same Lap, with its replay; no second session.
// Run: VRG_CLAUDE_BIN=<that fixture> electron Dashboard/shell --selftest --no-shot --probe open-claude   (VRG_SHOTS=<folder>: open-claude.png)
'use strict';
const fs = require('fs'), path = require('path');
const ID = '00000000-0000-4000-8000-00000000a7e1';                      // a dummy: never a real transcript
module.exports = async function probe({ win, tmp }) {
  const errors = [], info = {};
  const { frame, launch } = win.desk;
  const W = frame.webContents;
  const fjs = code => W.executeJavaScript(code);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const wait = async (f, ms = 10000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await f()) return true; } catch (e) {} await sleep(100); } return false; };
  const SHOTS = process.env.VRG_SHOTS || '';
  const FIX = path.join(__dirname, '..', '..', 'test', 'fixtures', 'fake-claude-live.js');
  if (!launch) return { ok: false, errors: ['main hands no launch to the probe'] };
  const oldBin = process.env.VRG_CLAUDE_BIN;
  if (oldBin !== FIX) return { ok: false, errors: ['run this probe with VRG_CLAUDE_BIN=' + FIX + ' (never a real Claude)'] };
  frame.setPosition(-4000, 0); frame.setSize(1600, 1000); frame.showInactive();
  if (SHOTS) { try { W.setBackgroundThrottling(false); } catch (e) {} }
  const ready = () => wait(() => fjs(`!!(window.VRGDesk && window.VRGDesk.state().ready && window.VRGSheets && window.VRGFrame && window.VRGFrame.launch)`), 15000);
  if (!(await ready())) return { ok: false, errors: ['the VRG Asztal did not become ready'] };

  // off unless given: no spec, nothing starts
  info.none = await fjs(`window.VRGFrame.launch()`);
  if (!info.none || info.none.err !== 'none') errors.push('without a spec the launch is off: ' + JSON.stringify(info.none));
  if ((await fjs(`window.VRGSheets.state().sheets`)) !== 0) errors.push('a Lap was made without a spec');

  // a bad spec is refused whole
  const dir = path.join(tmp, 'open-claude'); fs.mkdirSync(dir, { recursive: true });
  const cwd = path.resolve(__dirname, '..', '..', '..');                // the checkout
  const write = (name, o) => { const f = path.join(dir, name); fs.writeFileSync(f, JSON.stringify({ format: 'vrg-open-claude', version: 1, cwd, ...o })); return f; };
  info.bad = launch.load(write('bad.json', { resume: ID, args: ['--dangerously-skip-permissions'] }));
  if (info.bad.ok) errors.push('a spec with an unlisted flag was accepted');

  // the real one
  const ok = launch.load(write('spec.json', { resume: ID, title: 'Atelier', args: ['--model', 'opus', '--effort', 'high', '-n', 'Atelier (szabas, Asztal)'] }));
  if (!ok.ok) return { ok: false, errors: ['the spec was refused: ' + ok.err] };
  info.take = await fjs(`window.VRGFrame.launch()`);
  if (!info.take || !info.take.ok || !info.take.term) return { ok: false, errors: ['the launch did not start: ' + JSON.stringify(info.take)] };
  const term = info.take.term;
  const termWin = () => fjs(`(() => { const e = document.querySelector('[data-role="sh-win"][data-kind="term"] [data-term]'); return e ? e.dataset.term : ''; })()`);
  if (!(await wait(async () => (await termWin()) === term, 10000))) errors.push('the session did not go into the Lap\'s terminal window');
  const sheet = () => fjs(`(() => { const d = window.VRGSheets.doc(); const s = d.sheets.find(x => x.id === d.active); return s && { n: d.sheets.length, name: s.name, face: s.face, session: s.session || '', wins: s.wins.map(w => ({ kind: w.kind, c: w.c, r: w.r, w: w.w, h: w.h, state: w.state })) }; })()`);
  info.sheet = await sheet();
  const s = info.sheet || {};
  if (s.n !== 1 || s.name !== 'Atelier' || s.face !== 'session' || s.session !== ID) errors.push('one session Lap, named and bound: ' + JSON.stringify(s));
  const tw = (s.wins || []).filter(w => w.kind === 'term');
  if (tw.length !== 1 || tw[0].c !== 1 || tw[0].r !== 1 || tw[0].w !== 2 || tw[0].h !== 2) errors.push('one terminal, in the centre 2 x 2: ' + JSON.stringify(tw));
  const kinds = (s.wins || []).map(w => w.kind).sort().join(',');
  if (kinds !== 'empty,files,git,term') errors.push('Changes, Files and Environment around it: ' + kinds);

  // what the terminal shows: the fake's argv (--resume first, then the spec's flags) and its folder
  const screen = () => fjs(`(() => { const e = document.querySelector('[data-role="sh-win"][data-kind="term"] [data-term]'); const id = e && e.closest('[data-pane]') && e.closest('[data-pane]').dataset.pane;
    const i = id && window.VRGFrame.host.inst(id); if (!i || !i.term) return ''; const b = i.term.buffer.active; let t = '';
    for (let y = 0; y < b.length; y++) { const l = b.getLine(y); t += (y && !l.isWrapped ? '\\n' : '') + l.translateToString(true); } return t; })()`);   // wrapped rows joined
  const want = 'FAKE_CLAUDE_LIVE --resume|' + ID + '|--model|opus|--effort|high|-n|Atelier (szabas, Asztal)';
  const shows = async t => (await screen()).replace(/\n/g, '').includes(t);   // ConPTY breaks long lines itself
  if (!(await wait(() => shows(want), 10000))) errors.push('the terminal shows the argv: ' + JSON.stringify((await screen()).trim().slice(0, 300)));
  if (!(await shows('CWD=' + cwd))) errors.push('the session runs in the spec\'s folder');
  info.focus = await fjs(`!!(document.activeElement && document.activeElement.closest('[data-role="sh-win"][data-kind="term"]'))`);
  if (!info.focus) errors.push('the terminal has the keyboard');

  // asked twice in the same page: the same window, nothing new
  info.twice = await fjs(`window.VRGFrame.launch()`);
  await sleep(600);
  if (!info.twice || !info.twice.again || (await sheet()).n !== 1 || (await fjs(`document.querySelectorAll('[data-term]').length`)) !== 1) errors.push('asked twice: the same terminal, one window: ' + JSON.stringify(info.twice));

  // the window saves no profile: after a restart it waits idle, it never starts a fresh Claude by itself
  await fjs(`window.VRGSheets.save()`);
  await sleep(300);
  info.saved = await fjs(`window.vrg.sheets.get().then(r => { const s = r.doc.sheets.find(x => x.session === ${JSON.stringify(ID)}); return s ? s.wins.filter(w => w.kind === 'term').map(w => w.state) : null; })`);
  if (JSON.stringify(info.saved) !== '[{}]') errors.push('the saved terminal window has no profile: ' + JSON.stringify(info.saved));

  if (SHOTS) {
    await sleep(1200); try { W.invalidate(); } catch (e) {} await sleep(500);
    fs.mkdirSync(SHOTS, { recursive: true });
    fs.writeFileSync(path.join(SHOTS, 'open-claude.png'), (await W.capturePage()).toPNG());
  }

  // a reloaded page: the same terminal, on the same Lap, with what it printed before
  W.reload();
  await sleep(500);
  if (!(await ready())) errors.push('the reloaded page did not become ready');
  else {
    if (!(await wait(async () => (await termWin()) === term, 10000))) {
      info.reload = { termWin: await termWin(), launch: await fjs(`window.VRGFrame.launch()`), state: await fjs(`window.VRGSheets.state()`), alive: launch.state(),
        view: await fjs(`window.VRGSheets.sessionView('session-default', ${JSON.stringify(ID)}, 'Atelier')`),
        inst: await fjs(`(() => { const s = window.VRGSheets.state(); const w = s.wins.find(x => x.kind === 'term'); const i = w && window.VRGFrame.host.inst(w.id); return { has: !!(w && window.VRGFrame.host.has(w.id)), id: i && i.id, prof: i && i.prof, root: !!(i && i.root), host: !!(i && i.host), term: !!(i && i.term) }; })()`) };
      errors.push('the reloaded page did not adopt the same terminal');
    }
    const s2 = await sheet();
    if (!s2 || s2.n !== 1 || s2.session !== ID) errors.push('after the reload still one session Lap: ' + JSON.stringify(s2));
    if (!(await wait(() => shows(want), 5000))) errors.push('the replay came along');
    if ((await fjs(`document.querySelectorAll('[data-term]').length`)) !== 1) errors.push('after the reload one terminal pane, none on the Munkapad');
  }
  try { await fjs(`window.vrg.term.kill(${JSON.stringify(term)})`); } catch (e) {}
  return { ok: errors.length === 0, errors, info };
};
