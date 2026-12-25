// In-shell sign-in probe (Atelier A1 step 0; real Electron, temp home). A Claude terminal (the fake: VRG_CLAUDE_BIN =
// test/fixtures/fake-claude-live.js, FAKE_CLAUDE_LOGIN = a stand-in sign-in server this probe runs on 127.0.0.1) signs in: it prints the
// login line with the URL and runs %BROWSER% "<url>" through cmd, as Claude Code does. The URL goes through login-hook.cmd and the shell's
// pipe; a web tab opens over that terminal, at the xterm host's own rect, and the Böngésző pane never adopts it.
//   1. Mégse: the tab closes, the terminal shows again with a note, nothing goes to the system browser.
//   2. /login, then Rendszerböngésző: the tab closes and the URL goes to the system browser (recorded: the selftest never opens one).
//   3. /login, the page goes on to the callback: the fake prints "Login successful.", the tab closes by itself, the terminal has the keyboard.
//   4. A line on the pipe without a known token opens nothing.   5. A frame reload closes an open sign-in tab.
// Run: VRG_CLAUDE_BIN=<that fixture> electron Dashboard/shell --selftest --no-shot --probe login   (VRG_SHOTS=<folder>: login.png)
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const ID = '00000000-0000-4000-8000-00000000a7e2';                      // a dummy: never a real transcript
module.exports = async function probe({ win, tmp }) {
  const errors = [], info = {};
  const { frame, launch, views, web, login } = win.desk;
  const W = frame.webContents;
  const fjs = code => W.executeJavaScript(code);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const wait = async (f, ms = 10000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await f()) return true; } catch (e) {} await sleep(100); } return false; };
  const SHOTS = process.env.VRG_SHOTS || '';
  const FIX = path.join(__dirname, '..', '..', 'test', 'fixtures', 'fake-claude-live.js');
  if (!launch || !login) return { ok: false, errors: ['main hands no launch / login to the probe'] };
  if (process.env.VRG_CLAUDE_BIN !== FIX) return { ok: false, errors: ['run this probe with VRG_CLAUDE_BIN=' + FIX + ' (never a real Claude)'] };

  // the stand-in sign-in page: 'stay' shows a page; 'go' moves on to the redirect_uri's callback after 700 ms, as the real Authorize does
  let mode = 'stay', hits = 0;
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1');
    if (u.pathname === '/oauth/authorize') {
      hits++;
      const cb = u.searchParams.get('redirect_uri') || '';
      const go = mode === 'go' ? '<script>setTimeout(() => { location.href = ' + JSON.stringify(cb + '?code=fakecode&state=s1') + '; }, 700);</script>' : '';
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end('<!doctype html><meta charset="utf-8"><title>Fake sign-in</title><body style="margin:0;background:#f4efe6;font:22px sans-serif"><h1 style="margin:40px">Fake sign-in</h1>' + go);
      return;
    }
    if (u.pathname === '/success') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end('<!doctype html><title>Signed in</title><h1>Signed in</h1>'); return; }
    res.writeHead(404); res.end();
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const oldLogin = process.env.FAKE_CLAUDE_LOGIN, oldTtl = process.env.FAKE_CLAUDE_TTL;
  process.env.FAKE_CLAUDE_LOGIN = origin;
  process.env.FAKE_CLAUDE_TTL = '60000';
  login.test.origins.splice(0, login.test.origins.length, origin);
  login.test.externals.splice(0);
  let term = '';
  try {
    frame.setPosition(-4000, 0); frame.setSize(1600, 1000); frame.showInactive();
    if (SHOTS) { try { W.setBackgroundThrottling(false); } catch (e) {} }
    if (!(await wait(() => fjs(`!!(window.VRGDesk && window.VRGDesk.state().ready && window.VRGSheets && window.VRGFrame && window.VRGFrame.launch)`), 15000))) return { ok: false, errors: ['the VRG Asztal did not become ready'] };

    const dir = path.join(tmp, 'login-probe'); fs.mkdirSync(dir, { recursive: true });
    const spec = path.join(dir, 'spec.json');
    fs.writeFileSync(spec, JSON.stringify({ format: 'vrg-open-claude', version: 1, cwd: path.resolve(__dirname, '..', '..', '..'), sessionId: ID, title: 'Login' }));
    const ld = launch.load(spec);
    if (!ld.ok) return { ok: false, errors: ['the spec was refused: ' + ld.err] };
    info.take = await fjs(`window.VRGFrame.launch()`);
    if (!info.take || !info.take.ok || !info.take.term) return { ok: false, errors: ['the launch did not start: ' + JSON.stringify(info.take)] };
    term = info.take.term;
    const T = JSON.stringify(term);
    const inst = `(() => { const e = document.querySelector('[data-term=' + JSON.stringify(${T}) + ']'); const id = e && e.closest('[data-pane]') && e.closest('[data-pane]').dataset.pane; return id && window.VRGFrame.host.inst(id); })()`;
    const screen = () => fjs(`(() => { const i = ${inst}; if (!i || !i.term) return ''; const b = i.term.buffer.active; let t = ''; for (let y = 0; y < b.length; y++) t += b.getLine(y).translateToString(true); return t; })()`);
    const open = () => login.ctl.state().find(s => s.term === term) || null;
    const placed = () => { const s = open(); return s && s.placed ? s : null; };
    const page = () => fjs(`(() => { const i = ${inst}; if (!i) return null; const box = i.root.querySelector('[data-role="term-login-view"]'); const h = i.host.getBoundingClientRect();
      const strip = i.root.querySelector('[data-role="term-login"]'); const note = i.root.querySelector('[data-role="term-note"]');
      return { view: box ? box.dataset.view : '', box: box ? (r => ({ x: r.left, y: r.top, w: r.width, h: r.height }))(box.getBoundingClientRect()) : null,
        host: { x: h.left, y: h.top, w: h.width, h: h.height }, strip: strip ? strip.textContent : '', note: note && !note.hidden ? note.textContent : '',
        focus: !!(document.activeElement && i.root.contains(document.activeElement)), webTabs: document.querySelectorAll('[data-kind="web"] [data-role="web-tab"]').length }; })()`);
    const click = role => fjs(`(() => { const i = ${inst}; const b = i && i.root.querySelector('[data-role="${role}"]'); if (b) b.click(); return !!b; })()`);
    const again = () => fjs(`window.vrg.term.write(${T}, '/login\\r')`);

    // --- 1: the tab comes up over the terminal; Mégse closes it
    if (!(await wait(async () => (await screen()).includes('Opening browser to sign in'), 10000))) errors.push('the fake printed no login line: ' + JSON.stringify((await screen()).slice(0, 300)));
    if (!(await wait(placed, 10000))) { errors.push('no sign-in tab was placed: ' + JSON.stringify({ state: login.ctl.state(), ext: login.test.externals, screen: (await screen()).slice(-300) })); return { ok: false, errors, info }; }
    const s1 = placed();
    info.first = await page();
    if (!info.first || info.first.view !== s1.view) errors.push('the terminal window carries the sign-in view: ' + JSON.stringify(info.first));
    else {
      const vr = views.rect(s1.view), h = info.first.host, b = info.first.box;
      const z = vr && h.w ? vr.w / h.w : 0;
      info.first.rect = vr; info.first.zoom = z;
      const near = (a, c) => Math.abs(a - c) <= 2;
      if (!vr || !(z > 0.5 && z < 3) || !near(vr.x, h.x * z) || !near(vr.y, h.y * z) || !near(vr.h, h.h * z)) errors.push('the tab sits at the terminal\'s rect: ' + JSON.stringify({ vr, h, z }));
      if (!near(b.x, h.x) || !near(b.y, h.y) || !near(b.w, h.w) || !near(b.h, h.h)) errors.push('the box covers the xterm host: ' + JSON.stringify({ b, h }));
      if (!/Bejelentkez/.test(info.first.strip)) errors.push('the bar shows the sign-in strip: ' + JSON.stringify(info.first.strip));
    }
    if (!web.isLogin(s1.view) || web.list().some(t => t.view === s1.view)) errors.push('the sign-in tab is not a Böngésző tab');
    if (info.first && info.first.webTabs) errors.push('the Böngésző pane adopted a tab: ' + info.first.webTabs);
    if (!(await wait(() => { const wc = web.webContents(s1.view); return wc && !wc.isLoading() && /\/oauth\/authorize/.test(wc.getURL()); }, 8000))) errors.push('the tab loaded the sign-in page');
    if (SHOTS) {
      await sleep(800);
      fs.mkdirSync(SHOTS, { recursive: true });
      try { fs.writeFileSync(path.join(SHOTS, 'login.png'), (await frame.capturePage()).toPNG()); } catch (e) { info.shot = e.message; }
    }
    if (!(await click('term-login-cancel'))) errors.push('no Mégse button');
    if (!(await wait(async () => !open() && !web.has(s1.view) && !(await page()).view, 5000))) errors.push('Mégse closed the tab: ' + JSON.stringify(await page()));
    info.cancel = await page();
    if (!/megszakítva/.test(info.cancel.note)) errors.push('the note says it was cancelled: ' + JSON.stringify(info.cancel.note));
    if (!info.cancel.focus) errors.push('after Mégse the terminal has the keyboard');
    if (login.test.externals.length) errors.push('Mégse sent nothing to the system browser: ' + JSON.stringify(login.test.externals));

    // --- 2: /login again, then Rendszerböngésző
    await again();
    if (!(await wait(() => { const s = placed(); return s && s.view !== s1.view; }, 10000))) errors.push('the second /login placed no tab');
    else {
      const v2 = placed().view;
      if (!(await click('term-login-external'))) errors.push('no Rendszerböngésző button');
      if (!(await wait(() => !open() && !web.has(v2), 5000))) errors.push('Rendszerböngésző closed the tab');
      if (login.test.externals.length !== 1 || !login.test.externals[0].startsWith(origin + '/oauth/authorize?')) errors.push('the sign-in URL went to the system browser: ' + JSON.stringify(login.test.externals));
      if (!/rendszerböngészőben/.test((await page()).note)) errors.push('the note says where it went');
    }

    // --- 3: /login, the sign-in completes: Claude's callback answers and the tab goes by itself
    mode = 'go';
    await again();
    if (!(await wait(placed, 10000))) errors.push('the third /login placed no tab');
    else {
      const v3 = placed().view;
      if (!(await wait(async () => (await screen()).includes('Login successful. (code fakecode)'), 10000))) errors.push('the callback reached the fake Claude');
      if (!(await wait(() => !open() && !web.has(v3), 15000))) errors.push('the tab closed after the callback: ' + JSON.stringify(login.ctl.state()));
      info.done = await page();
      if (info.done.view) errors.push('the box is gone after the sign-in');
      if (!info.done.focus) errors.push('after the sign-in the terminal has the keyboard');
      if (!/kész/.test(info.done.note)) errors.push('the note says the sign-in is done: ' + JSON.stringify(info.done.note));
      if (login.test.externals.length !== 1) errors.push('the completed sign-in sent nothing to the system browser: ' + JSON.stringify(login.test.externals));
    }

    // --- 5: a sign-in tab while the frame reloads: it goes (no box would hold it)
    mode = 'stay';
    await again();
    if (!(await wait(placed, 10000))) errors.push('the fourth /login placed no tab');
    else {
      const v5 = placed().view;
      W.reload();
      if (!(await wait(() => !open() && !web.has(v5), 8000))) errors.push('a frame reload closed the sign-in tab');
      await wait(() => fjs(`!!(window.VRGDesk && window.VRGDesk.state().ready && window.VRGFrame)`), 15000);
    }

    // --- 4: a line on the pipe with no known token
    if (login.hook.receive('ffffffffffffffffffffffffffffffff ' + origin + '/oauth/authorize?redirect_uri=' + encodeURIComponent('http://127.0.0.1:1/callback'))) errors.push('a line without a known token was taken');
    await sleep(300);
    if (login.ctl.state().length) errors.push('a stray line opened a tab');
    info.hits = hits;
    if (hits !== 4) errors.push('four sign-in page loads: ' + hits);
  } catch (e) { errors.push(e.stack); }
  finally {
    if (term) { try { await fjs(`window.vrg.term.kill(${JSON.stringify(term)})`); } catch (e) {} }
    srv.close();
    if (oldLogin === undefined) delete process.env.FAKE_CLAUDE_LOGIN; else process.env.FAKE_CLAUDE_LOGIN = oldLogin;
    if (oldTtl === undefined) delete process.env.FAKE_CLAUDE_TTL; else process.env.FAKE_CLAUDE_TTL = oldTtl;
  }
  return { ok: errors.length === 0, errors, info };
};
