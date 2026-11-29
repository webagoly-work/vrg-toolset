// WP-68 probe (real Electron): the Kokpit's Path view. Opens the Vezérlő, opens the Kokpit, switches Útvonal on, applies a template,
// and checks the computed colours of a lit and a dim station under Mélyvíz, two WP-66 palettes (Korallzátony, Sekély víz) and Fényjel
// (the station's family colour); the direction switch moves the path into the board's column; kokpit.env answers with names only; with the
// Kokpit closed, the Vezérlő's section 1 shows the compact read-only path.
// VRG_SHOTS=<folder>: also writes kokpit-path-melyviz.png and kokpit-path-fenyjel.png.
// Written by a cloud session without Electron: it has not run yet (the WP-68 log entry says so).
'use strict';
const fs = require('fs'), path = require('path');

module.exports = async function probe({ win }) {
  const errors = [], info = {};
  const { frame } = win.desk;
  const W = frame.webContents;
  const js = code => W.executeJavaScript(code, true);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const wait = async (f, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await f()) return true; } catch (e) {} await sleep(100); } return false; };
  const SHOTS = process.env.VRG_SHOTS || '';
  frame.setPosition(-4000, 0); frame.setSize(1600, 1000); frame.showInactive();
  const shot = async name => { if (!SHOTS) return; await sleep(450); fs.mkdirSync(SHOTS, { recursive: true }); const img = await W.capturePage(); fs.writeFileSync(path.join(SHOTS, name), img.toPNG()); };

  if (!(await wait(() => js(`!!(window.VRGDesk && window.VRGDesk.state().ready && window.VRGHarnessPath && window.VRGPathView)`), 12000)))
    return { ok: false, errors: ['the Asztal is not ready, or path.js / pathview.js are not on the frame page'] };

  // ---- kokpit.env: names only, no path
  const env = await js(`window.vrg.kokpit.env('A')`);
  info.env = env && { hooks: (env.hooks || []).length, mode: env.mode, accounts: env.accounts };
  if (!env || !Array.isArray(env.hooks) || !env.mode || typeof env.mode.repo !== 'string') errors.push('kokpit.env: ' + JSON.stringify(env));
  else if (/[A-Za-z]:\\\\|\/Users\/|\/home\//.test(JSON.stringify(env))) errors.push('kokpit.env carries a path: ' + JSON.stringify(env));

  // ---- the Vezérlő → the Kokpit → Útvonal on → a template
  await js(`window.VRGDesk.setLevel('dev'); window.VRGDesk.setView('desktop'); window.VRGDesk.setPalette && window.VRGDesk.setPalette('melyviz'); true`);
  await js(`window.VRGFrame.open('controller', {})`);
  if (!(await wait(() => js(`!!document.querySelector('[data-pane][data-kind="controller"] [data-role="kokpit"]')`)))) return { ok: false, errors: ['no Kokpit button on the Vezérlő'] };
  await sleep(600);
  await js(`document.querySelector('[data-pane][data-kind="controller"] [data-role="kokpit"]').click()`);
  if (!(await wait(() => js(`!!document.querySelector('.vrg-kokpit-overlay .kp-bar [data-role="path"] button')`)))) return { ok: false, errors: ['the Kokpit has no Útvonal switch'] };
  const isOn = () => js(`document.querySelector('.vrg-kokpit-overlay [data-role="path"] button').classList.contains('on')`);
  if (!(await isOn())) await js(`document.querySelector('.vrg-kokpit-overlay [data-role="path"] button').click()`);
  await js(`(() => { const s = document.querySelector('.vrg-kokpit-overlay .kp-bar select'); s.value = 'p.fix'; s.dispatchEvent(new Event('change')); })()`);
  if (!(await wait(() => js(`document.querySelectorAll('.vrg-kokpit-overlay .kp-path .kp-st').length === 9`)))) errors.push('the path has not 9 stations');
  await wait(() => js(`document.querySelector('.vrg-kokpit-overlay .kp-st[data-st="gate"]').dataset.state !== 'unknown'`), 5000);   // the gate answers after 600 ms
  const states = await js(`Object.fromEntries([...document.querySelectorAll('.vrg-kokpit-overlay .kp-st')].map(e => [e.dataset.st, e.dataset.state]))`);
  info.states = states;
  // the overlay stays inside the window (a .kp-root rule once overrode its position: fixed and pushed the right edge off-screen)
  const box = await js(`(() => { const o = document.querySelector('.vrg-kokpit-overlay').getBoundingClientRect(), l = document.querySelector('.vrg-kokpit-overlay .kp-legend').getBoundingClientRect();
    return { w: innerWidth, h: innerHeight, right: Math.round(o.right), bottom: Math.round(o.bottom), legendRight: Math.round(l.right), pos: getComputedStyle(document.querySelector('.vrg-kokpit-overlay')).position }; })()`);
  info.box = box;
  if (box.pos !== 'fixed' || box.right > box.w || box.bottom > box.h || box.legendRight > box.right) errors.push('the Kokpit overlay leaves the window: ' + JSON.stringify(box));
  if (states.sections !== 'on') errors.push('a template did not light Kokpit-szakaszok: ' + states.sections);
  if (states.gate === 'unknown') errors.push('the Előszűrő station stayed unknown inside the Vezérlő');
  if (states.hooks === 'unknown' && info.env && info.env.hooks) errors.push('the hooks station stayed unknown although kokpit.env answered');

  // computed colours: a station's node border against the token it must wear
  const colours = () => js(`(() => {
    const host = document.querySelector('.vrg-kokpit-overlay .kp-path'), probe = document.createElement('i'); host.append(probe);
    const tok = v => { probe.style.color = v; return getComputedStyle(probe).color; };
    const node = st => { const e = host.querySelector('.kp-st[data-st="' + st + '"] .kp-node'); return e && getComputedStyle(e).borderTopColor; };
    const lit = [...host.querySelectorAll('.kp-st[data-state="on"]')].map(e => e.dataset.st)[0];
    const dim = [...host.querySelectorAll('.kp-st[data-state="off"], .kp-st[data-state="unknown"]')].map(e => e.dataset.st)[0] || null;
    const fam = lit && host.querySelector('.kp-st[data-st="' + lit + '"]').dataset.family;
    const out = { lit, dim, litC: node(lit), dimC: dim && node(dim), accent: tok('var(--mv-accent)'), faint: tok('var(--mv-faint)'), family: fam && tok('var(--fj-f-' + fam + ')') };
    probe.remove(); return out; })()`);
  const m = await colours();
  info.melyviz = m;
  if (m.litC !== m.accent) errors.push('Mélyvíz: a lit station is not --mv-accent: ' + JSON.stringify(m));
  if (m.dim && m.dimC !== m.faint) errors.push('Mélyvíz: a dim station is not --mv-faint: ' + JSON.stringify(m));
  if (!m.dim) info.noDim = 'every station was lit on this machine; the dim colour was not measured';
  await shot('kokpit-path-melyviz.png');

  for (const pal of ['korall', 'sekely']) {
    await js(`window.VRGDesk.setPalette('${pal}')`); await sleep(200);
    const c = await colours();
    info[pal] = c;
    if (c.litC !== c.accent) errors.push(pal + ': the lit station did not follow the palette: ' + JSON.stringify(c));
  }
  await js(`window.VRGDesk.setPalette('fenyjel')`); await sleep(250);
  const f = await colours();
  info.fenyjel = f;
  if (f.litC !== f.family) errors.push('Fényjel: a lit station does not wear its family colour: ' + JSON.stringify(f));
  await shot('kokpit-path-fenyjel.png');
  await js(`window.VRGDesk.setPalette('melyviz')`);

  // ---- the direction switch: the path goes into the board's column, then back under it
  await js(`document.querySelector('.vrg-kokpit-overlay [data-role="path-dir"]').click()`);
  const v = await js(`(() => { const p = document.querySelector('.vrg-kokpit-overlay .kp-path'); return { dir: p.dataset.dir, inCols: p.parentElement.classList.contains('kp-cols') }; })()`);
  if (v.dir !== 'v' || !v.inCols) errors.push('the direction switch: ' + JSON.stringify(v));
  await js(`document.querySelector('.vrg-kokpit-overlay [data-role="path-dir"]').click()`);

  // ---- a station click leaves its note; nothing on the board changed
  const before = await js(`document.querySelectorAll('.vrg-kokpit-overlay .kp-opt.on').length`);
  await js(`document.querySelector('.vrg-kokpit-overlay .kp-st[data-st="hooks"]').click()`);
  const note = await js(`(document.querySelector('.vrg-kokpit-overlay .kp-path-note') || {}).textContent || ''`);
  if (!/^Hookok/.test(note)) errors.push('no explanation after a station click: ' + note);
  if ((await js(`document.querySelectorAll('.vrg-kokpit-overlay .kp-opt.on').length`)) !== before) errors.push('a station click changed the switches');
  // what the hooks and permissions stations say on this machine (names only), and a shot with the hook list open
  info.hooksNote = note;
  info.hookItems = await js(`[...document.querySelectorAll('.vrg-kokpit-overlay .kp-st[data-st="hooks"] .kp-st-items li')].map(l => l.textContent.trim())`);
  info.permsText = await js(`(() => { const s = document.querySelector('.vrg-kokpit-overlay .kp-st[data-st="perms"]'); return s ? s.textContent.replace(/\\s+/g, ' ').trim() : ''; })()`);
  if (info.hookItems.some(t => /[\\:]|\.(js|ps1|exe)\b/i.test(t))) errors.push('a hook item shows a path or command: ' + JSON.stringify(info.hookItems));
  await js(`document.querySelector('.vrg-kokpit-overlay .kp-st[data-st="hooks"]').focus()`);
  await shot('kokpit-path-hooks.png');

  // ---- closed: the compact path in section 1
  await js(`document.querySelector('.vrg-kokpit-overlay .kp-close').click()`);
  if (!(await wait(() => js(`(() => { const p = document.querySelector('[data-pane][data-kind="controller"] [data-role="path"]'); return !!p && !p.hidden && p.querySelectorAll('.kp-st').length === 9; })()`), 3000)))
    errors.push('no compact path in the Vezérlő with the Kokpit closed');
  return { ok: errors.length === 0, errors, info };
};
