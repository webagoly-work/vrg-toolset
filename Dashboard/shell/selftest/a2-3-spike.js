// Asztal 2.0, A2-3 spike probe (real Electron, temp home): the session-default preset opens as a Lap with the terminal in the middle
// (test/fixtures/fake-claude.js, never a real Claude), Changes, Files and the Environment tile around it; grey ground, borderless tiles,
// read as computed styles; another Lap keeps the old look. VRG_SHOTS=<folder>: session-view.png.
'use strict';
const fs = require('fs'), path = require('path');
module.exports = async function probe({ win }) {
  const errors = [], info = {};
  const { frame } = win.desk;
  const W = frame.webContents;
  const fjs = code => W.executeJavaScript(code);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const wait = async (f, ms = 10000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await f()) return true; } catch (e) {} await sleep(100); } return false; };
  const SHOTS = process.env.VRG_SHOTS || '';
  frame.setPosition(-4000, 0); frame.setSize(1600, 1000); frame.showInactive();
  if (SHOTS) { try { W.setBackgroundThrottling(false); } catch (e) {} }

  if (!(await wait(() => fjs(`!!(window.VRGDesk && window.VRGDesk.state().ready && window.VRGSheets && window.VRGEnvTile)`), 15000))) return { ok: false, errors: ['the VRG Asztal did not become ready'] };
  const oldBin = process.env.VRG_CLAUDE_BIN;
  process.env.VRG_CLAUDE_BIN = path.join(__dirname, '..', '..', 'test', 'fixtures', 'fake-claude.js');
  try {
    await fjs(`window.VRGDesk.setView('desktop')`);
    await sleep(200);
    if (!(await fjs(`window.VRGSheets.presets().some(p => p.id === 'session-default')`))) return { ok: false, errors: ['main does not serve the session-default preset'] };
    await fjs(`window.VRGSheets.newSheet(window.VRGSheets.presets().find(p => p.id === 'session-default'))`);
    const st = () => fjs(`window.VRGSheets.state()`);
    if (!(await wait(async () => (await st()).wins.length === 4))) return { ok: false, errors: ['the preset opens 4 windows: ' + JSON.stringify(await st())] };

    const rects = await fjs(`[...document.querySelectorAll('[data-role="sh-win"]:not([hidden])')].map(e => { const r = e.getBoundingClientRect(); return { kind: e.dataset.kind, x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; })`);
    info.rects = rects;
    const by = k => rects.find(r => r.kind === k);
    const term = by('term'), git = by('git'), files = by('files'), env = by('empty');
    if (!(term && git && files && env)) return { ok: false, errors: ['a window is missing: ' + JSON.stringify(rects)] };
    if (!(git.x < term.x && files.x > term.x && env.y > term.y && Math.abs(env.x - term.x) <= 2)) errors.push('the terminal sits in the middle: ' + JSON.stringify(rects));

    if (!(await wait(() => fjs(`(document.querySelector('.env-parts') || {}).dataset?.ready === '1'`)))) errors.push('the Environment tile did not fill');
    info.env = await fjs(`[...document.querySelectorAll('.env-part')].map(s => s.dataset.part + ': ' + s.querySelector('p').textContent)`);
    if (!info.env.some(l => l.startsWith('worktree: Ág: '))) errors.push('Environment names the branch: ' + JSON.stringify(info.env));
    if (!info.env.some(l => l.startsWith('instructions: CLAUDE.md'))) errors.push('Environment names CLAUDE.md: ' + JSON.stringify(info.env));
    if (!(await wait(() => fjs(`!!document.querySelector('[data-pane][data-kind="git"] [data-role="git-branch"]')?.textContent`)))) errors.push('Changes shows no branch');
    if (!(await wait(() => fjs(`document.querySelectorAll('[data-pane][data-kind="files"] [data-role="side"][data-active="1"] tbody tr').length > 3`)))) errors.push('Files lists nothing');
    info.term = await wait(() => fjs(`!!document.querySelector('[data-pane][data-kind="term"] .xterm')`), 15000);
    if (!info.term) errors.push('the terminal did not start');

    const look = () => fjs(`(() => { const s = e => getComputedStyle(e); const layer = document.querySelector('[data-role="sh-layer"]');
      const wins = [...layer.querySelectorAll(':scope > [data-role="sh-win"]:not([hidden])')];
      return { ground: s(layer).backgroundColor, borders: wins.map(w => s(w).borderTopColor), term: (wins.find(w => w.dataset.kind === 'term') ? s(wins.find(w => w.dataset.kind === 'term')).backgroundColor : ''),
        titles: wins.map(w => { const b = w.querySelector('[data-role="sh-head"] .tab b'); return s(b).fontSize === '0px' || w.dataset.kind === 'empty' ? getComputedStyle(b, '::after').content : b.textContent; }) }; })()`);
    info.look = await look();
    if (info.look.ground !== 'rgb(111, 114, 118)') errors.push('grey ground: ' + info.look.ground);
    if (!info.look.borders.every(c => c === 'rgba(0, 0, 0, 0)')) errors.push('borderless tiles: ' + JSON.stringify(info.look.borders));
    if (info.look.term !== 'rgb(0, 0, 0)') errors.push('the terminal is a black box: ' + info.look.term);

    info.xtermGround = await fjs(`[...document.querySelectorAll('[data-pane][data-kind="term"] :is(.xterm-viewport, .xterm-scrollable-element)')].map(e => getComputedStyle(e).backgroundColor)`);
    if (!info.xtermGround.length || !info.xtermGround.every(c => c === 'rgb(0, 0, 0)')) errors.push('xterm paints its own ground: ' + JSON.stringify(info.xtermGround));

    if (SHOTS) {
      await sleep(1500); try { W.invalidate(); } catch (e) {} await sleep(600);
      fs.mkdirSync(SHOTS, { recursive: true });
      fs.writeFileSync(path.join(SHOTS, 'session-view.png'), (await W.capturePage()).toPNG());
    }

    // another Lap keeps the old look
    await fjs(`window.VRGSheets.newSheet(window.VRGSheets.presets().find(p => p.id === 'ures'))`);
    await sleep(300);
    const other = await fjs(`getComputedStyle(document.querySelector('[data-role="sh-layer"]')).backgroundColor`);
    if (other === 'rgb(111, 114, 118)') errors.push('another Lap turned grey too');
  } finally {
    if (oldBin === undefined) delete process.env.VRG_CLAUDE_BIN; else process.env.VRG_CLAUDE_BIN = oldBin;
  }
  return { ok: errors.length === 0, errors, info };
};
