#!/usr/bin/env node
'use strict';
/* The board in a real browser: node SessionCanvas/test/board-page.js [--part live|night] [--out <dir>]
   (live = the server's data and live updates, night = pictures and drawing speed on a made-up night; the parts may run side by side)
   Serves a made-up Dev Night (board-fixture.js, --only: no real transcript is read) on a spare port, opens the page in the
   portable headless Chrome, checks it, measures the drawing time with 200 boxes drawn, and saves screenshots with --out.
   Skips (exit 0) when <full>/tools/chrome-headless-shell is missing; VRG_CHROME names another browser. */
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const { spawn } = require('child_process');
const { make, ID } = require('./board-fixture.js');

const args = process.argv.slice(2), part = args.includes('--part') ? args[args.indexOf('--part') + 1] : '', out = args.includes('--out') ? path.resolve(args[args.indexOf('--out') + 1]) : '';
function browser() {
  if (process.env.VRG_CHROME) return process.env.VRG_CHROME;
  for (let d = __dirname; d !== path.dirname(d); d = path.dirname(d)) { const f = path.join(d, 'tools', 'chrome-headless-shell', 'chrome-headless-shell.exe'); if (fs.existsSync(f)) return f; }
  return '';
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const json = (url) => new Promise((ok, no) => http.get(url, (r) => { let s = ''; r.on('data', (d) => { s += d; }); r.on('end', () => { try { ok(JSON.parse(s)); } catch (e) { no(e); } }); }).on('error', no));
let bad = 0; const check = (c, msg) => { console.log((c ? 'ok   ' : 'FAIL ') + msg); if (!c) bad++; };

(async () => {
  const exe = browser(); if (!exe) { console.log('skipped: no headless browser'); return; }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-board-page-')), fx = make(path.join(dir, 'fx'), Date.now());
  const port = 19210 + (process.pid % 300), dbg = port + 400, kids = [];
  try {
    const srv = spawn(process.execPath, [path.join(__dirname, '..', 'serve.js'), '--only', '--dir', fx.cfg, '--dn', fx.dn, '--watch', path.join(dir, 'none.js'), '--no-git', '--port', String(port)], { stdio: ['ignore', 'pipe', 'inherit'] });
    kids.push(srv); await new Promise((ok, no) => { srv.stdout.on('data', (d) => { if (/Transcripts/.test(d)) ok(); }); srv.on('exit', () => no(new Error('server ended'))); });
    const chrome = spawn(exe, ['--remote-debugging-port=' + dbg, '--remote-debugging-address=127.0.0.1', '--user-data-dir=' + path.join(dir, 'profile'), '--no-first-run', '--window-size=1600,900', 'about:blank'], { stdio: 'ignore' });
    kids.push(chrome);
    let target; for (let i = 0; i < 60 && !target; i++) { await sleep(150); try { target = (await json(`http://127.0.0.1:${dbg}/json`)).find((t) => t.type === 'page'); } catch { /* not up yet */ } }
    const ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise((ok) => { ws.onopen = ok; });
    let n = 0; const wait = new Map(), errors = [];
    ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id) { wait.get(m.id)(m.result || m); wait.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text); };
    const cdp = (method, params) => new Promise((ok) => { wait.set(++n, ok); ws.send(JSON.stringify({ id: n, method, params: params || {} })); });
    const ev = async (expression) => { const r = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception.description); return r.result.value; };
    const shot = async (name) => { if (!out) return; fs.mkdirSync(out, { recursive: true }); const r = await cdp('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(r.data, 'base64')); };
    const go = async (hash) => { await cdp('Page.navigate', { url: 'about:blank' }); await cdp('Page.navigate', { url: `http://localhost:${port}/${hash}` }); await sleep(900); };
    await cdp('Runtime.enable'); await cdp('Page.enable');
    await cdp('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });

    if (part !== 'night') {
    // live, from the server
    await go('#board'); for (let i = 0; i < 40 && !(await ev('!!SCB.graph()')); i++) await sleep(100);
    await sleep(1500);
    check(await ev(`SCB.graph().nodes.some((n) => n.code === 'Amber') && !!SCB.layout().box['s:${ID.amber}']`), 'live: the fixture night is on the board');
    check(await ev(`getComputedStyle(document.querySelector('main')).display === 'none' && !document.querySelector('#board').hidden`), 'the board replaces the session view');
    check(!/SECRET/.test(await ev('document.documentElement.innerText + JSON.stringify(SCB.graph())')), 'no planted text on the page');
    await ev(`SCB.select('s:${ID.amber}')`); await sleep(200); await shot('board-live-fixture');
    const f = fx.files[ID.tower]; const before = await ev('SCB.graph().edges.length');
    fs.appendFileSync(f, JSON.stringify({ type: 'assistant', uuid: 'new1', sessionId: ID.tower, timestamp: new Date().toISOString(), message: { id: 'n1', content: [{ type: 'tool_use', id: 'tu_live', name: 'SendMessage', input: { to: 'Birch', message: 'x' } }] } }) + '\n');
    let pulsed = false; for (let i = 0; i < 60 && !pulsed; i++) { await sleep(100); pulsed = await ev('SCB.stats().pulses > 0'); }
    check(pulsed && (await ev('SCB.graph().edges.length')) === before + 1, 'a message written now travels the wire within seconds');
    await ev(`document.querySelector('#viewSession').click()`); await sleep(1200);
    check(await ev(`document.querySelector('#board').hidden && SC.state().mode !== 'empty'`), 'back to the session view: it loads a session');
    await ev(`location.hash = 'board'`); await sleep(1500);
    check(await ev('!!SCB.graph()'), 'and to the board again');
    }
    if (part !== 'live') {

    // the made-up night: pictures and speed
    for (const boxes of [34, 200]) {
      await go('#board&demo=' + boxes); await sleep(1600);
      await ev(`(() => { const g = SCB.graph(), t = Date.now(); g.edges.filter((e) => e.kind !== 'x').slice(-14).forEach((e, i) => SCB.send(e, 200 + i * 60)); })()`);
      await sleep(1000); await shot('board-' + boxes);
      if (boxes === 200) await ev('SCB.expandAll()'); await sleep(boxes === 200 ? 4000 : 500);
      const s = await ev('SCB.stats()'); console.log(`     ${boxes} asked, ${s.boxes} drawn: draw mean ${s.cpuMean.toFixed(2)} ms, p95 ${s.cpuP95.toFixed(2)} ms, frame gap ${s.gapMean.toFixed(1)} ms${s.light ? ' (light)' : ''}`);
      if (boxes === 200) check(s.boxes >= 150, 'every box drawn, no stacks');
      check(s.cpuP95 < 16.7, boxes + ' boxes: 95 % of the frames are drawn within 16.7 ms');
      await ev('SCB.fit()'); await sleep(400); await shot('board-' + boxes + '-fit');
    }
    await go('#board&demo=120&light'); await sleep(2500);
    const l = await ev('SCB.stats()'); console.log(`     light: draw mean ${l.cpuMean.toFixed(2)} ms`); check(l.light, 'light mode on'); await shot('board-120-light');
    }
    check(errors.length === 0, 'no script error' + (errors.length ? ': ' + errors[0] : ''));
    ws.close();
  } catch (e) { bad++; console.log('FAIL ' + e.stack); } finally { kids.reverse().forEach((k) => k.kill()); await sleep(600); try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* the browser lets go later */ } }
  console.log(bad ? `\n${bad} FAILED` : '\nall ok'); process.exit(bad ? 1 : 0);
})();
