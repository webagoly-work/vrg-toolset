#!/usr/bin/env node
// Ötlettér · the browser check (no dependencies): serve.js on 127.0.0.1, a headless Edge/Chrome over the DevTools
// protocol, and the page driven through its own buttons and actions.
//   node Otletter/app/tools/browser-check.js [--browser <exe>] [--shot <file.png>] [--store]
// Checks: the page starts with no error, the local fonts load, two drops, a fusion, seeds, a hatch, a new body,
// a delete, a capsule round trip, and that a reload keeps the store (localStorage, or the served file with --store).
// Exit 0 = all passed. The browser profile and the store file are temporary and removed at the end.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process');
const { createServer } = require('../serve.js');

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) : d; };
const CANDIDATES = [
  process.env.OTLETTER_BROWSER,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const exe = typeof opt('browser') === 'string' ? opt('browser') : CANDIDATES.find(p => fs.existsSync(p));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail) => { results.push({ name, ok: !!ok, detail }); console.log((ok ? 'ok   ' : 'FAIL ') + name + (detail != null ? '  ' + detail : '')); };

async function main() {
  if (!exe) { console.error('no Edge/Chrome found: pass --browser <exe> or set OTLETTER_BROWSER'); process.exit(2); }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'otletter-check-'));
  const storeFile = opt('store') ? path.join(tmp, 'check.store.json') : null;
  const srv = createServer({ store: storeFile });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const profile = path.join(tmp, 'profile');
  const br = spawn(exe, ['--headless=new', '--remote-debugging-port=0', '--remote-allow-origins=*', `--user-data-dir=${profile}`, '--no-first-run',
    '--no-default-browser-check', '--disable-extensions', '--disable-sync', '--window-size=1280,800', 'about:blank'], { stdio: 'ignore' });
  let ws = null;
  try {
    let port = null;
    for (let k = 0; k < 100 && !port; k++) { await sleep(100); try { port = fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0].trim(); } catch (e) { /* not yet */ } }
    if (!port) throw new Error('the browser did not open its DevTools port');
    const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    let seq = 0; const waiting = new Map(), errors = [];
    ws.onmessage = ev => {
      const m = JSON.parse(ev.data);
      if (m.id && waiting.has(m.id)) { const { r, j } = waiting.get(m.id); waiting.delete(m.id); m.error ? j(new Error(m.error.message)) : r(m.result); }
      if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text);
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value || a.description).join(' '));
      if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(m.params.entry.text + ' ' + (m.params.entry.url || ''));
    };
    const cdp = (method, params) => new Promise((r, j) => { const id = ++seq; waiting.set(id, { r, j }); ws.send(JSON.stringify({ id, method, params: params || {} })); });
    const js = async expr => {
      const out = await cdp('Runtime.evaluate', { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true });
      if (out.exceptionDetails) throw new Error((out.exceptionDetails.exception && out.exceptionDetails.exception.description) || out.exceptionDetails.text);
      return out.result.value;
    };
    await cdp('Runtime.enable'); await cdp('Log.enable'); await cdp('Page.enable');
    const open = async () => { await cdp('Page.navigate', { url: base + '/app/' }); for (let k = 0; k < 100; k++) { await sleep(100); try { if (await js('return !!(window.OtletterApp && OtletterApp.ter && await OtletterApp.started === undefined)')) return; } catch (e) { /* loading */ } } throw new Error('the page did not start'); };

    await open();
    const boot = await js('return { syncer: OtletterApp.ter.syncer, ideas: OtletterApp.ter.store.ideas.length, bodies: OtletterApp.bodies.active().length, inputs: OtletterApp.inputs.active().map(x => x.id) }');
    check('page starts on an empty store', boot.ideas === 0, JSON.stringify(boot));
    check('store adapter', boot.syncer === (storeFile ? 'served' : 'local'), boot.syncer);
    check('12 prototype bodies, pointer + typed inputs', boot.bodies >= 12 && boot.inputs.includes('pointer') && boot.inputs.includes('typed'));
    const fonts = await js('await document.fonts.ready; await document.fonts.load(\'16px "Otl Inter"\'); return document.fonts.check(\'16px "Otl Inter"\') && [...document.fonts].some(f => f.family.includes("Otl Inter") && f.status === "loaded")');
    check('local Inter font loads (no network)', fonts);

    // drop two ideas through the dock (the typed input)
    const drop = async text => js(`const box = document.getElementById('uj'); box.value = ${JSON.stringify(text)}; document.getElementById('dokk').requestSubmit(); await new Promise(r => setTimeout(r, 250)); return OtletterApp.ter.store.ideas.length`);
    await drop('Egy kis kert a tetőn, ahol a gyerekek magokat ültetnek');
    const n2 = await drop('Napelemes öntözés a kertben, a tetőn gyűjtött vízzel');
    const ids = await js('return OtletterApp.ter.store.ideas.map(i => i.id)');
    check('two drops become two ideas (stage seed, typed source)', n2 === 2 && await js('return OtletterApp.ter.store.ideas.every(i => i.stage === "seed" && i.tags.includes("src:typed") && i.pos.space)'), ids.join(','));
    await sleep(1800);
    const lit = await js('const c = document.getElementById("ter"), g = c.getContext("2d"), d = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4 * 97) if (d[i] + d[i + 1] + d[i + 2] > 120) n++; return n');
    check('the canvas draws the space and the bodies', lit > 50, lit + ' bright samples');

    // fusion (the action every input uses), then seeds through the card's button, then a hatch
    await js(`await OtletterApp.ter.apply({ type: 'fuse', a: ${JSON.stringify(ids[0])}, b: ${JSON.stringify(ids[1])} })`);
    const fused = await js('const s = OtletterApp.ter.store, c = s.ideas[2]; return { n: s.ideas.length, parents: c && c.parents, fuse: s.links.filter(l => l.kind === "fuse").length, title: c && c.title }');
    check('fusion makes a child with two fuse links', fused.n === 3 && fused.parents.length === 2 && fused.fuse === 2, JSON.stringify(fused));
    await js(`OtletterApp.ter.select(${JSON.stringify(ids[0])}); document.getElementById('magok').click(); await new Promise(r => setTimeout(r, 200)); return true`);
    const seeds = await js(`return OtletterApp.ter.store.ideas.find(i => i.id === ${JSON.stringify(ids[0])}).seeds.map(m => m.title)`);
    check('Továbbgondolás grows the three offline seeds', seeds.join('|') === 'Kicsiben kezdve|Fordított irány|Kinek szólna', seeds.join('|'));
    await js(`const o = OtletterApp.ter.store.ideas.find(i => i.id === ${JSON.stringify(ids[0])}); OtletterApp.ter.apply({ type: 'hatch', id: o.id, seedId: o.seeds[0].id }); return true`);
    const hatched = await js(`const s = OtletterApp.ter.store, c = s.ideas[3], o = s.ideas.find(i => i.id === ${JSON.stringify(ids[0])}); return { n: s.ideas.length, title: c && c.title, seedsOf: c && c.seedsOf, fork: s.links.filter(l => l.kind === 'fork').length, left: o.seeds.length }`);
    check('a hatched seed becomes a child idea with a fork link', hatched.n === 4 && hatched.title === 'Kicsiben kezdve' && hatched.seedsOf === ids[0] && hatched.fork === 1 && hatched.left === 2, JSON.stringify(hatched));
    const reroll = await js(`OtletterApp.ter.select(${JSON.stringify(ids[1])}); document.getElementById('ujra').click(); return OtletterApp.ter.store.ideas.find(i => i.id === ${JSON.stringify(ids[1])}).body.seed`);
    check('Új test re-rolls the body (a new seed)', typeof reroll === 'number', String(reroll));
    const stage = await js(`OtletterApp.ter.select(${JSON.stringify(ids[1])}); const s = document.getElementById('allasValaszt'); s.value = 'idea'; s.dispatchEvent(new Event('change')); return OtletterApp.ter.store.ideas.find(i => i.id === ${JSON.stringify(ids[1])}).stage`);
    check('the card moves the stage along the lifecycle (seed → idea)', stage === 'idea', stage);

    // UI slots (HARNESS §2.8): a feature listens for 'card' and puts its controls into the slot
    const slot = await js(`OtletterApp.events.on('card', ({ idea, slot }) => { const b = document.createElement('button'); b.className = 'gomb'; b.id = 'probaPlug'; b.textContent = 'próba ' + idea.id; slot.append(b); });
      OtletterApp.ter.select(${JSON.stringify(ids[0])}); const b = document.getElementById('probaPlug');
      const ok = !!b && b.parentElement === OtletterApp.ui.card && b.textContent === 'próba ' + ${JSON.stringify(ids[0])} && !!OtletterApp.ui.header;
      OtletterApp.ter.select(${JSON.stringify(ids[1])}); const n = OtletterApp.ui.card.querySelectorAll('#probaPlug').length; return ok && n === 1`);
    check('the card slot is filled by a feature and cleared on the next card', slot);
    // capsule round trip: pack, delete one idea through the card, unpack → it comes back, nothing doubles
    const cap = await js('return await OtletterApp.ter.packAll()');
    const before = await js('return OtletterApp.ter.store.ideas.map(i => i.id).sort().join()');
    await js(`OtletterApp.ter.select(${JSON.stringify(ids[1])}); const b = document.getElementById('torol'); b.click(); b.click(); return true`);
    const afterDel = await js('return OtletterApp.ter.store.ideas.length');
    check('Törlés (two presses) removes the idea and its links', afterDel === 3 && await js(`return !OtletterApp.ter.store.links.some(l => l.from === ${JSON.stringify(ids[1])} || l.to === ${JSON.stringify(ids[1])})`));
    const un = await js(`return await OtletterApp.ter.unpack(${JSON.stringify(cap)})`);
    const after = await js('return OtletterApp.ter.store.ideas.map(i => i.id).sort().join()');
    check('capsule → unpack brings back the deleted idea and skips the rest', un.added.length === 1 && un.skipped === 3 && after === before, JSON.stringify(un));
    const un2 = await js(`return await OtletterApp.ter.unpack(${JSON.stringify(cap)})`);
    check('unpacking the same capsule again adds nothing', un2.added.length === 0);
    const bad = await js('return await OtletterApp.ter.unpack("nem-kapszula")');
    check('a broken capsule is refused with a message', !!bad.error, bad.error);
    // the capsule dialog through its buttons
    const dlg = await js(`document.getElementById('kapszGomb').click(); document.getElementById('kCsomag').click(); await new Promise(r => setTimeout(r, 300)); const v = document.getElementById('kKi').value; document.getElementById('kZar').click(); return v.length`);
    check('the capsule dialog packs the space', dlg > 50, dlg + ' characters');

    // reload keeps the store
    await js('await OtletterApp.ter.flush(); return true');
    const snapshot = await js('return JSON.stringify(OtletterApp.ter.store)');
    await open();
    const again = await js('return JSON.stringify(OtletterApp.ter.store)');
    check('a reload gives back the same store', again === snapshot, JSON.parse(again).ideas.length + ' ideas');
    // the pointer input with real mouse events: a click on a body opens its card, a drag turns the space
    await js('OtletterApp.ter.close(); return true'); await sleep(2500);
    const aim = await js(`const s = OtletterApp.ter.store.ideas.map(i => ({ id: i.id, p: OtletterApp.ter.screenOf(i.id) })).filter(x => x.p && x.p.x > 40 && x.p.x < innerWidth - 40 && x.p.y > 120 && x.p.y < innerHeight - 140); s.sort((a, b) => b.p.r - a.p.r); return s[0] || null`);
    if (aim) {
      const click = async (x, y) => { for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await cdp('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 }); };
      // the camera drifts and bodies overlap: what counts is that the click opens whatever pick() finds under the cursor
      const under = await js(`const h = OtletterApp.ter.pick(${aim.p.x}, ${aim.p.y}); return h && h.kind === 'idea' ? h.id : null`);
      await click(aim.p.x, aim.p.y); await sleep(150);
      const sel = await js('return OtletterApp.ter.selected');
      check('a mouse click on a body opens its card (pointer input)', sel && sel === under && await js('return document.getElementById("lap").classList.contains("nyitva")'), sel + ' / under the cursor: ' + under);
      await js('OtletterApp.ter.close(); return true');
      const yaw0 = await js('return OtletterApp.ter.camera.yaw');
      await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x: 300, y: 600, button: 'left', buttons: 1, clickCount: 1 });
      for (let k = 1; k <= 8; k++) await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 300 + k * 30, y: 600, button: 'left', buttons: 1 });
      await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 540, y: 600, button: 'left', buttons: 0, clickCount: 1 });
      await sleep(300);
      const yaw1 = await js('return OtletterApp.ter.camera.yaw');
      check('a mouse drag turns the space (pointer input)', Math.abs(yaw1 - yaw0) > .2, (yaw1 - yaw0).toFixed(2) + ' rad');
    } else check('a body is on screen for the click check', false);
    // star map
    const map = await js(`document.getElementById('terkepGomb').click(); const q = document.getElementById('keres'); q.value = 'napelem'; q.dispatchEvent(new Event('input')); return document.querySelectorAll('#lista button').length`);
    check('the star map finds ideas by text', map >= 1, map + ' hits for "napelem"');

    if (typeof opt('shot') === 'string') {
      await js('document.getElementById("terkepZar").click(); OtletterApp.ter.close(); return true'); await sleep(1500);
      const png = await cdp('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(opt('shot'), Buffer.from(png.data, 'base64')); console.log('screenshot: ' + path.resolve(opt('shot')));
    }
    const real = errors.filter(e => !/favicon/i.test(e));
    check('no page errors', real.length === 0, real.join(' | ') || null);
  } finally {
    try { ws && ws.close(); } catch (e) { /* closed */ }
    br.kill();
    srv.close();
    await sleep(500);
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* the browser may still hold the profile */ }
  }
  const failed = results.filter(r => !r.ok).length;
  console.log(`${results.length - failed}/${results.length} checks passed`);
  process.exit(failed ? 1 : 0);
}
main().catch(e => { console.error('browser check failed: ' + e.message); process.exit(1); });
