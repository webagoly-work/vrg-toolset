// WP-67 probe (real Electron): the 1×1 face on a Lap. A Jegyzet (page pane) and a Rajztár app (native view) at one cell show their face,
// a 2×2 Posta does not; the native view is hidden and a still of it comes back from main; the switch turns the face on for the 2×2 and
// off for the Jegyzet; a click on a face opens the window full and Esc puts it back (in the page, and from inside the native view through
// main); a terminal face shows the working pulse, the graph and a climbing percentage as a progress bar (fed through the frame's own event
// channel, so nothing depends on what the shell prints). VRG_SHOTS=<folder>: wp67-faces.png.
'use strict';
const fs = require('fs'), path = require('path');
module.exports = async function probe({ win }) {
  const errors = [], info = {};
  const { frame, views } = win.desk;
  const W = frame.webContents;
  const fjs = code => W.executeJavaScript(code);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const wait = async (f, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await f()) return true; } catch (e) {} await sleep(100); } return false; };
  const SHOTS = process.env.VRG_SHOTS || '';
  frame.setPosition(-4000, 0); frame.setSize(1600, 1000); frame.showInactive();
  const shot = async name => { if (!SHOTS) return; await sleep(450); fs.mkdirSync(SHOTS, { recursive: true }); const img = await W.capturePage(); fs.writeFileSync(path.join(SHOTS, name), img.toPNG()); };

  if (!(await wait(() => fjs(`!!(window.VRGDesk && window.VRGDesk.state().ready && window.VRGSheets)`), 12000))) return { ok: false, errors: ['the VRG Asztal did not become ready'] };
  await fjs(`window.VRGSheets.ready`);
  await fjs(`window.VRGDesk.setView('desktop'); window.VRGDesk.showWindows(true)`);
  const sid = await fjs(`window.VRGSheets.newSheet({ id: 'wp67', name: 'WP-67', wins: [
    { open: 'pane:note', state: {}, c: 0, r: 0, w: 1, h: 1 },
    { open: 'cat:rajztar', state: {}, c: 1, r: 0, w: 1, h: 1 },
    { open: 'pane:term', state: {}, c: 0, r: 1, w: 1, h: 1 },
    { open: 'pane:mail', state: {}, c: 2, r: 0, w: 2, h: 2 } ] })`);
  if (!sid) return { ok: false, errors: ['the probe sheet was not made'] };
  await sleep(600);
  info.visibility = await fjs(`document.visibilityState`);
  const wins = await fjs(`window.VRGSheets.state().wins`);
  info.wins = wins;
  const byKind = k => (wins.find(w => w.kind === k) || {}).id;
  const note = byKind('note'), app = byKind('app'), term = byKind('term'), mail = byKind('mail');
  if (!note || !app || !mail) return { ok: false, errors: ['probe windows missing: ' + JSON.stringify(wins)], info };
  const faceOf = id => fjs(`(() => { const w = document.querySelector('[data-role="sh-win"][data-win="${id}"]'); const f = w && w.querySelector('[data-role="sh-face"]');
    return { face: w ? w.dataset.face : null, native: w ? w.dataset.faceNative : null, shown: !!f && !f.hidden && f.getBoundingClientRect().width > 0,
      name: f ? f.querySelector('.nm b').textContent : '', line: f ? f.querySelector('.ln').textContent : '', busy: f ? f.dataset.busy : '',
      pulse: f ? !f.querySelector('.pulse').hidden : false, pg: f ? !f.querySelector('.pg').hidden : false, pgl: f ? f.querySelector('.pg span').textContent : '',
      spark: f ? getComputedStyle(f.querySelector('.sp')).display !== 'none' : false, bg: f ? getComputedStyle(f.querySelector('.bg')).backgroundImage.slice(0, 30) : '',
      max: w ? w.dataset.max : null, scrim: f ? getComputedStyle(f).backgroundColor : '' }; })()`);

  // ---- C: automatic at one cell
  const n0 = await faceOf(note), m0 = await faceOf(mail);
  info.note = n0; info.mail = m0;
  if (n0.face !== '1' || !n0.shown) errors.push('the 1×1 Jegyzet shows no face: ' + JSON.stringify(n0));
  if (n0.name !== 'Jegyzet' || !n0.line) errors.push('the Jegyzet face has no name or sentence: ' + JSON.stringify(n0));
  if (m0.face === '1' || m0.shown) errors.push('the 2×2 Posta shows a face');

  // ---- B: the native view is hidden, its still arrives
  await wait(async () => (await faceOf(app)).native === '1', 6000);   // the app mounts its view after the first paint: one tick later
  const a0 = await faceOf(app);
  info.appBody = await fjs(`(document.querySelector('[data-role="sh-win"][data-win="${app}"] [data-role="sh-body"]') || {}).innerHTML.slice(0, 400)`);
  info.app = a0;
  if (a0.face !== '1' || a0.native !== '1') errors.push('the 1×1 Rajztár is not a native face: ' + JSON.stringify(a0));
  const ai = await fjs(`window.VRGSheets.face('${app}')`);
  info.appFace = ai && { views: ai.views, snap: ai.snap };
  const vid = ai && ai.views && ai.views[0];
  const vr = vid ? views.rect(vid) : null;
  info.appRect = vr;
  if (!vid) errors.push('the Rajztár window has no view'); else if (vr && vr.w > 0) errors.push('the native view is still placed under its face: ' + JSON.stringify(vr));
  info.firstStill = !!(ai && ai.snap);                                  // opened straight into its face: no still yet is fine (Chromium paints no hidden view)

  // ---- the switch: always on for the 2×2, never for the Jegyzet
  await fjs(`window.VRGSheets.faceMode('${mail}', 'on'); window.VRGSheets.faceMode('${note}', 'off')`);
  await sleep(200);
  const m1 = await faceOf(mail), n1 = await faceOf(note);
  if (m1.face !== '1') errors.push('"Mindig" did not give the 2×2 a face');
  if (n1.face === '1') errors.push('"Soha" did not take the Jegyzet\'s face away');
  await fjs(`window.VRGSheets.faceMode('${mail}', 'auto'); window.VRGSheets.faceMode('${note}', 'auto')`);
  await sleep(200);

  // ---- A: a click opens the window full, Esc puts it back (page pane)
  await fjs(`document.querySelector('[data-role="sh-win"][data-win="${note}"] [data-role="sh-face"]').click()`);
  await sleep(250);
  const n2 = await faceOf(note);
  if (n2.max !== '1' || n2.shown) errors.push('a face click did not open the Jegyzet full: ' + JSON.stringify(n2));
  if ((await fjs(`window.VRGSheets.faceOpened()`)) !== note) errors.push('the face-opened window is not remembered');
  await fjs(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))`);
  await sleep(250);
  const n3 = await faceOf(note);
  if (n3.max === '1' || n3.face !== '1') errors.push('Esc did not put the Jegyzet back to its face: ' + JSON.stringify(n3));

  // ---- A, native: Esc pressed inside the app's own view comes back through main
  await fjs(`document.querySelector('[data-role="sh-win"][data-win="${app}"] [data-role="sh-face"]').click()`);
  await wait(async () => { const r = vid && views.rect(vid); return !!r && r.w > 0; }, 4000);
  await sleep(2200);                                                    // the face asks main for a still 1.5 s after the page shows
  const v = vid && views.get(vid);
  if (v) {
    v.webContents.focus();
    v.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' });
    v.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Escape' });
    await wait(async () => (await faceOf(app)).max !== '1', 3000);
    const a2 = await faceOf(app);
    info.appAfterEsc = { max: a2.max, face: a2.face };
    if (a2.max === '1') errors.push('Esc inside the native view did not put the Rajztár back');
    await wait(() => fjs(`!!(window.VRGSheets.face('${app}') || {}).snap`), 5000);
    const a3 = await faceOf(app);
    info.appStill = a3.bg;
    if (!a3.bg.startsWith('url("data:image/jpeg')) errors.push('after the Rajztár was shown once, its face has no still: ' + a3.bg);
  }

  // ---- activity on a terminal face: a spinning title, output, a climbing percentage
  if (term) {
    let tid = await (async () => { let id = ''; await wait(async () => (id = await fjs(`(() => { const i = window.VRGFrame.host.inst('${term}'); return (i && i.id) || ''; })()`)) !== '', 8000); return id; })();
    // the selftest has no PTY: give the pane a stand-in session id, then feed it through the frame's own event channel
    if (!tid && await fjs(`!!window.VRGFrame.host.inst('${term}')`)) { tid = 't-probe67'; await fjs(`window.VRGFrame.host.inst('${term}').id = '${tid}'`); info.termStandIn = true; }
    info.termId = tid;
    if (tid) {
      tid = (await fjs(`(window.VRGFrame.host.inst('${term}') || {}).id || ''`)) || tid;   // a real session may have arrived meanwhile
      info.termId = tid;
      await fjs(`window.__p67 = []; window.vrg.on('term', 'title', m => window.__p67.push(m.term + '|' + m.title)); 0`);
      const ev = (type, data) => W.send('vrg2:evt', Object.assign({ ns: 'term', type, term: tid }, data));
      ev('title', { title: '⠂ Futtatom a teszteket' });
      for (const p of [10, 30, 55]) { ev('data', { data: 'Building… ' + p + '%\r\n' + 'x'.repeat(600) }); await sleep(300); }
      await sleep(200);
      info.got = await fjs(`window.__p67`);
      info.instId = await fjs(`(window.VRGFrame.host.inst('${term}') || {}).id`);
      await fjs(`window.VRGSheets.faceTick()`);
      info.last = await fjs(`window.VRGSheets.face('${term}')`);                          // one face tick (timers may be throttled off-screen)
      const t1 = await faceOf(term);
      info.term = t1;
      if (!t1.pulse || t1.busy !== '1') errors.push('no working pulse on the busy terminal: ' + JSON.stringify(t1));
      if (!/Futtatom a teszteket/.test(t1.line)) errors.push('the terminal face does not say the session title: ' + t1.line);
      if (!t1.pg || t1.pgl !== '55%') errors.push('no progress bar at 55%: ' + JSON.stringify(t1));
      if (!t1.spark) errors.push('no activity graph after output');
      await shot('wp67-faces.png');
    } else info.term = 'no terminal session in this selftest (PTY unavailable); the activity rules are covered by wp-67.test.js';
  }

  await fjs(`window.VRGSheets.closeSheet('${sid}')`);
  return { ok: errors.length === 0, errors, info };
};
