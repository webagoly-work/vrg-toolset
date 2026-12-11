#!/usr/bin/env node
// Nooro: see the Akashic Records run in a real browser.
//
// Serves nooro/ on 127.0.0.1, starts an installed Chromium browser headless (Chrome or Edge; set NOORO_BROWSER to
// pick one), drives the page over the DevTools protocol and checks the realm and the overlay: the realm renders and
// runs, K and the ⁂ button open the records, every tab lists items, a Writing renders headings and tables, the main
// script shows numbered lines, a search lists hits and opening one highlights the line, the Census counts, Esc and K
// close, D and H still work afterwards, no console errors, and a 390 px wide window works.
//
//   node nooro/records/verify.js [--shots <dir>]   exit 1 when a check fails; screenshots go to <dir>
//                                                   (default docs/night-review/nooro/shots)
//
// The browser renders on the GPU (ANGLE on D3D11). NOORO_GL=soft uses SwiftShader instead, but the raymarched realm
// then draws about one frame in three seconds, too slow to drive the page.
// Plain Node 22+ (built-in fetch and WebSocket), no dependencies. Server and browser stop when it ends.
'use strict';
module.exports = { open };
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const { spawn } = require('child_process');

const REPO = path.resolve(__dirname, '..', '..');
const ROOT = path.join(REPO, 'nooro');
const ai = process.argv.indexOf('--shots');
const SHOTS = path.resolve(REPO, ai > 0 ? process.argv[ai + 1] : 'docs/night-review/nooro/shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));

function findBrowser() {
  const pf = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean);
  const c = [process.env.NOORO_BROWSER,
    ...pf.map(p => path.join(p, 'Google', 'Chrome', 'Application', 'chrome.exe')),
    ...pf.map(p => path.join(p, 'Microsoft', 'Edge', 'Application', 'msedge.exe')),
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
  return c.find(p => p && fs.existsSync(p));
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json',
  '.md': 'text/plain; charset=utf-8', '.png': 'image/png' };
function serve() {
  const srv = http.createServer((q, s) => {
    const u = new URL(q.url, 'http://x').pathname;
    if (u === '/favicon.ico') { s.writeHead(204); s.end(); return; }  // the page has none; a 404 would read as an error
    const p = path.join(ROOT, decodeURIComponent(u));
    if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { s.writeHead(404); s.end(); return; }
    s.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' });
    fs.createReadStream(p).pipe(s);
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}

// a minimal DevTools protocol client
function cdp(ws) {
  let id = 0; const wait = new Map(), on = [];
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id && wait.has(d.id)) { const [ok, no] = wait.get(d.id); wait.delete(d.id); d.error ? no(new Error(d.error.message)) : ok(d.result); }
    else if (d.method) for (const f of on) f(d);
  };
  return {
    send: (method, params = {}) => new Promise((ok, no) => { const i = ++id; wait.set(i, [ok, no]); ws.send(JSON.stringify({ id: i, method, params })); }),
    on: f => on.push(f)
  };
}

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok, detail });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  [' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) + ']' : ''));
}

// Start the server and a headless browser on the page; returns the driver. Used by main() and by probes:
//   const { open } = require('./verify.js'); const p = await open(); await p.ev('1+1'); p.stop();
async function open({ shots = SHOTS } = {}) {
  const exe = findBrowser();
  if (!exe) throw new Error('no Chrome or Edge found (set NOORO_BROWSER)');
  fs.mkdirSync(shots, { recursive: true });
  const srv = await serve(), url = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'nooro-verify-'));
  const br = spawn(exe, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + prof, '--no-first-run',
    '--no-default-browser-check', '--disable-extensions', ...(process.env.NOORO_GL === 'soft' ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] : ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist']),
    '--window-size=1280,800', 'about:blank'], { stdio: 'ignore' });
  let ws;
  const stop = () => { try { ws && ws.close(); } catch (e) {} try { br.kill(); } catch (e) {} srv.close();
    setTimeout(() => { try { fs.rmSync(prof, { recursive: true, force: true }); } catch (e) {} }, 800); };
  try {
    let port = 0;
    for (let i = 0; i < 100 && !port; i++) {
      try { port = +fs.readFileSync(path.join(prof, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) { await sleep(100); }
    }
    if (!port) throw new Error('the browser did not open a DevTools port');
    const list = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
    const pg = list.find(t => t.type === 'page');
    ws = new WebSocket(pg.webSocketDebuggerUrl);
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  } catch (e) { stop(); throw e; }
  const c = cdp(ws), errors = [], events = [];
  c.on(d => {
    if (d.method === 'Page.frameNavigated' && !d.params.frame.parentId) events.push('navigated ' + d.params.frame.url);
    if (d.method === 'Inspector.targetCrashed') events.push('renderer crashed');
    if (d.method === 'Runtime.exceptionThrown') errors.push('exception: ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text));
    if (d.method === 'Runtime.consoleAPICalled' && (d.params.type === 'error' || d.params.type === 'assert'))
      errors.push('console.' + d.params.type + ': ' + d.params.args.map(a => a.value ?? a.description).join(' '));
    if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error' && !/fonts\.(googleapis|gstatic)/.test(d.params.entry.url || d.params.entry.text))
      errors.push('log: ' + d.params.entry.text + (d.params.entry.url ? ' ' + d.params.entry.url : ''));
  });
  await c.send('Page.enable'); await c.send('Runtime.enable'); await c.send('Log.enable'); await c.send('Inspector.enable');
  const ev = async expr => {
    const r = await c.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('evaluate: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text) + '\n  in: ' + expr.slice(0, 200));
    return r.result.value;
  };
  const KEYS = { Escape: ['Escape', 27], Tab: ['Tab', 9], '/': ['Slash', 191, '/'] };
  const key = async k => {
    const [code, vk] = KEYS[k] || ['Key' + k.toUpperCase(), k.toUpperCase().charCodeAt(0)];
    const text = KEYS[k] ? KEYS[k][2] : k;
    await c.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk, text });
    await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk });
    await sleep(120);
  };
  const click = async sel => {
    const r = await ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;e.scrollIntoView({block:'center'});const b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2];})()`);
    if (!r) throw new Error('nothing to click: ' + sel);
    for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased'])
      await c.send('Input.dispatchMouseEvent', { type, x: r[0], y: r[1], button: 'left', clickCount: 1 });
    await sleep(200);
  };
  const shot = async name => {
    try {
      const r = await c.send('Page.captureScreenshot', { format: 'jpeg', quality: 78 });
      fs.writeFileSync(path.join(shots, name + '.jpg'), Buffer.from(r.data, 'base64'));
      return r.data.length;
    } catch (e) { console.log('     (no screenshot ' + name + ': ' + e.message + ')'); return 0; }
  };
  // mean brightness (0-255) of what the window shows now, decoded by the page itself
  const brightness = async () => {
    const r = await c.send('Page.captureScreenshot', { format: 'jpeg', quality: 60 });
    return ev(`new Promise(ok=>{const i=new Image();i.onload=()=>{const w=96,h=Math.round(96*i.height/i.width),k=document.createElement('canvas');k.width=w;k.height=h;
      const x=k.getContext('2d');x.drawImage(i,0,0,w,h);const d=x.getImageData(0,0,w,h).data;let s=0;for(let j=0;j<d.length;j+=4)s+=.2126*d[j]+.7152*d[j+1]+.0722*d[j+2];
      ok(Math.round(s/(w*h)))};i.src='data:image/jpeg;base64,${r.data}'})`);
  };
  const goto = async () => {
    await c.send('Page.navigate', { url });
    for (let i = 0; i < 60 && (await ev('document.readyState').catch(() => '')) !== 'complete'; i++) await sleep(100);
  };
  return { c, ev, key, click, shot, brightness, goto, errors, events, stop, url, sleep };
}

async function main() {
  const p = await open(), { c, ev, key, click, shot, errors, stop, url } = p;
  try {
    const akOpen = () => ev(`!document.getElementById('ak').hidden`);

    // --- the realm
    await c.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    await c.send('Page.navigate', { url });
    for (let i = 0; i < 60 && (await ev('document.readyState').catch(() => '')) !== 'complete'; i++) await sleep(100);
    await ev(`window.__loaded=1;window.__frames=0;(function f(){window.__frames++;requestAnimationFrame(f);})();1`);
    await sleep(3000);
    const realm = await ev(`({err:document.getElementById('err').textContent,frames:window.__frames,
      gl:!!document.getElementById('c').getContext('webgl2'),lost:document.getElementById('c').getContext('webgl2')?.isContextLost(),
      ui:getComputedStyle(document.getElementById('ui')).opacity})`);
    realm.bright = await p.brightness(); realm.clock = await ev(`document.getElementById('mv').textContent`);
    const s1 = await shot('01-realm'); await sleep(800); const s2 = await shot('01b-realm-later');
    check('the realm renders: WebGL2, no error text, lit, its clock running', realm.gl && !realm.lost && !realm.err && realm.bright > 50 && !/world 00:00/.test(realm.clock), realm);
    check('the realm runs: frames advance', realm.frames > 10, realm.frames + ' frames in 3 s');
    check('the realm moves: two screenshots differ', s1 !== s2, s1 + ' / ' + s2 + ' bytes (see 01, 01b)');

    // --- K opens
    await key('k');
    check('K opens the records', await akOpen());
    const focus = await ev(`document.activeElement.dataset.t||document.activeElement.id`);
    check('opening focuses the current tab (so K closes again)', focus === 'chron', focus);
    await key('k');
    check('K pressed again closes the records at once', !(await akOpen()));
    await key('k');
    await sleep(1300); await shot('02-open-chronicle');

    // --- every tab lists items
    const tabs = await ev(`[...document.querySelectorAll('#akTabs [data-t]')].map(b=>b.dataset.t)`);
    check('five tabs', tabs.length === 5, tabs.join(','));
    for (const t of tabs) {
      await click(`#akTabs [data-t="${t}"]`);
      const n = await ev(`({items:document.querySelectorAll('#akL li>button').length,sel:document.querySelector('#akTabs [data-t="${t}"]').getAttribute('aria-selected'),view:document.getElementById('akV').textContent.length})`);
      check('tab ' + t + ' lists items and shows the first', n.items > 0 && n.sel === 'true' && n.view > 0, n);
      await shot('03-tab-' + t);
    }

    // --- a Writing renders headings and tables
    await click(`#akTabs [data-t="write"]`);
    await click(`#akL [data-id="f:nooro/MEDIA-SOURCES.md"]`);
    const w = await ev(`({h:document.querySelectorAll('#akV .md h2,#akV .md h3,#akV .md h4').length,t:document.querySelectorAll('#akV .md table').length,
      rows:document.querySelectorAll('#akV .md table tr').length,raw:/^\\s*\\|/m.test(document.getElementById('akV').innerText)||/(^|\\n)#{1,4} /.test(document.getElementById('akV').innerText)})`);
    check('a Writing renders headings and tables (MEDIA-SOURCES.md)', w.h > 0 && w.t > 0 && !w.raw, w);
    await shot('04-writing-media-sources');

    // --- Code > main script: numbered lines
    await click(`#akTabs [data-t="code"]`);
    await click(`#akL [data-id="s:main script"]`);
    const ms = await ev(`({ln:document.querySelectorAll('#akV pre.code .ln').length,first:document.querySelector('#akV pre.code .ln')?.textContent,
      has:document.getElementById('akV').textContent.includes('getContext(\\'webgl2\\'')})`);
    check('Code > main script shows numbered lines of the live script', ms.ln > 300 && ms.first === '1' && ms.has, ms);
    await shot('05-code-main-script');

    // --- K closes (focus on a list item, not in the search box)
    await key('k');
    check('K closes the records', !(await akOpen()));
    const back = await ev(`({focus:document.activeElement.id,akOn:document.body.classList.contains('akOn')})`);
    check('closing returns focus to the ⁂ button and lifts the veil', back.focus === 'bAk' && !back.akOn, back);

    // --- the ⁂ button opens; a search for fulgurite
    await click('#bAk');
    check('the ⁂ button opens the records', await akOpen());
    await key('/');
    check('/ moves to the search box', (await ev(`document.activeElement.id`)) === 'akQ');
    await c.send('Input.insertText', { text: 'fulgurite' });
    await sleep(500);
    const s = await ev(`({head:document.querySelector('#akL .gh')?.textContent,hits:document.querySelectorAll('#akL li>button').length,
      lines:document.querySelectorAll('#akL li>button[data-line]').length,anySel:[...document.querySelectorAll('#akTabs [data-t]')].some(b=>b.getAttribute('aria-selected')==='true')})`);
    check('a search for fulgurite lists hits', s.hits > 0 && s.lines > 0 && !s.anySel, s);
    await shot('06-search-fulgurite');
    // open a code hit
    const codeHit = await ev(`(()=>{const b=[...document.querySelectorAll('#akL li>button[data-line]')].find(b=>b.dataset.id.startsWith('s:'));return b?[b.dataset.id,+b.dataset.line]:null})()`);
    if (codeHit) {
      await click(`#akL li>button[data-id="${codeHit[0]}"][data-line="${codeHit[1]}"]`);
      await sleep(300);
      const h = await ev(`(()=>{const e=document.querySelector('#akV .hit');if(!e)return null;const v=document.getElementById('akV').getBoundingClientRect(),b=e.getBoundingClientRect();
        return {ln:e.previousElementSibling?.textContent,text:e.textContent.slice(0,80),inView:b.top>=v.top&&b.bottom<=v.bottom,has:/fulgurite/i.test(e.textContent)}})()`);
      check('opening a code hit highlights its line, in view', h && h.ln === String(codeHit[1]) && h.inView && h.has, h || 'no .hit');
      await shot('07-search-hit-code');
    } else check('opening a code hit highlights its line, in view', false, 'no code hit for fulgurite');
    // open a writing hit
    const wHit = await ev(`(()=>{const b=[...document.querySelectorAll('#akL li>button[data-line]')].find(b=>b.dataset.id.endsWith('.md'));return b?[b.dataset.id,+b.dataset.line]:null})()`);
    if (wHit) {
      await click(`#akL li>button[data-id="${wHit[0]}"][data-line="${wHit[1]}"]`);
      await sleep(300);
      const m = await ev(`(()=>{const e=document.querySelector('#akV mark');if(!e)return null;const v=document.getElementById('akV').getBoundingClientRect(),b=e.getBoundingClientRect();
        return {n:document.querySelectorAll('#akV mark').length,inView:b.top>=v.top&&b.bottom<=v.bottom}})()`);
      check('opening a writing hit marks the word, in view', m && m.n > 0 && m.inView, m || 'no mark');
      await shot('08-search-hit-writing');
    }

    // --- Data > Census
    await click(`#akTabs [data-t="data"]`);
    await click(`#akL [data-id="d:census"]`);
    const cs = await ev(`[...document.querySelectorAll('#akV table.stat tr')].map(r=>[r.cells[0].textContent,r.cells[1].textContent])`);
    const num = x => parseInt(String(x), 10);
    const get = k => (cs.find(r => r[0].startsWith(k)) || [])[1];
    check('Data > Census counts', cs.length >= 8 && num(get('Writings')) > 0 && num(get('Code')) > 0 && num(get('The page itself')) > 0 &&
      num(get('Laws')) > 0 && num(get('Ideas')) > 0 && num(get('Moments')) > 0, cs.map(r => r[0].split(' (')[0] + '=' + r[1]).join('; '));
    await shot('09-census');

    // --- a Chronicle entry links to the files it changed
    await click(`#akTabs [data-t="chron"]`);
    const withLink = await ev(`(()=>{for(const b of document.querySelectorAll('#akL li>button')){b.click();const g=document.querySelector('#akV [data-go]');if(g)return [b.dataset.id,g.dataset.go];}return null})()`);
    if (withLink) {
      await click(`#akV [data-go="${withLink[1]}"]`);
      const went = await ev(`({title:document.querySelector('#akV h2.t')?.textContent,tab:document.querySelector('#akTabs [aria-selected="true"]')?.dataset.t,cur:document.querySelector('#akL [aria-current="true"]')?.dataset.id})`);
      check('a Chronicle entry opens a file it changed', went.title === withLink[1].split('/').pop() && went.tab && went.cur === withLink[1], Object.assign(went, { from: withLink[0] }));
    } else check('a Chronicle entry opens a file it changed', false, 'no commit lists a recorded file');

    // --- Esc closes
    await key('Escape');
    check('Esc closes the records', !(await akOpen()));
    // --- open with K and press Esc from inside the search box
    await key('k'); await key('/'); await c.send('Input.insertText', { text: 'k' }); await key('Escape');
    check('Esc closes from the search box', !(await akOpen()));
    await sleep(1600);
    const lit = await p.brightness(), clock = await ev(`document.getElementById('mv').textContent+(window.__loaded?'':' · THE PAGE WAS RELOADED')`);
    check('the realm is lit and running again after the records close', lit > 50, 'brightness ' + lit + ' (open: about 15, realm: about 100) · ' + clock + (p.events.length > 1 ? ' · ' + p.events.join('; ') : ''));

    // --- D and H still work afterwards
    const d0 = await ev(`[document.getElementById('dv').textContent,document.getElementById('bDream').getAttribute('aria-pressed')]`);
    await key('d'); await sleep(400);
    const d1 = await ev(`[document.getElementById('dv').textContent,document.getElementById('bDream').getAttribute('aria-pressed')]`);
    check('D still dreams after the records', JSON.stringify(d0) !== JSON.stringify(d1), d0.join('/') + ' -> ' + d1.join('/'));
    await key('d'); await sleep(300);
    const d2 = await ev(`[document.getElementById('dv').textContent,document.getElementById('bDream').getAttribute('aria-pressed')]`);
    check('D again wakes', d2[1] === 'false', d2.join('/'));
    await key('h');
    const hOff = await ev(`document.getElementById('ui').classList.contains('off')`);
    await shot('10-after-h');
    await key('h');
    const hOn = await ev(`!document.getElementById('ui').classList.contains('off')`);
    check('H still hides and shows the instruments', hOff && hOn);

    // --- 390 px window
    await c.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await sleep(600); await shot('11-narrow-realm');
    const top = await ev(`(()=>{const r=document.createRange();r.selectNodeContents(document.querySelector('.ttl h1'));const t=r.getBoundingClientRect(),
      rd=document.querySelector('.read').getBoundingClientRect(),hit=(a,b)=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom;
      return [...document.querySelectorAll('.top button')].filter(b=>!b.hidden).map(b=>{const q=b.getBoundingClientRect();
        return {id:b.id,title:hit(q,t),readout:hit(q,rd),out:q.left<0||q.right>innerWidth,at:[Math.round(q.left),Math.round(q.top),Math.round(q.right),Math.round(q.bottom)],h1:[Math.round(t.left),Math.round(t.top),Math.round(t.right),Math.round(t.bottom)]}}).filter(x=>x.title||x.readout||x.out)})()`);
    check('390 px: the top buttons (⁂ too) keep clear of the title and the readout', top.length === 0, top.length ? top : 'clear');
    await click('#bAk'); await sleep(1300);
    const nr = await ev(`(()=>{const r=id=>{const b=document.getElementById(id).getBoundingClientRect();return [Math.round(b.left),Math.round(b.top),Math.round(b.right),Math.round(b.bottom)]};
      return {sw:document.documentElement.scrollWidth,ak:r('ak'),list:r('akL'),view:r('akV'),close:r('akX'),q:r('akQ'),tabs:r('akTabs')}})()`);
    const inside = b => b[0] >= 0 && b[2] <= 390 && b[1] >= 0 && b[3] <= 844 && b[3] > b[1];
    check('390 px: no sideways scroll; search, close, tabs, list and view all inside the window', nr.sw <= 390 &&
      inside(nr.close) && inside(nr.q) && inside(nr.tabs) && inside(nr.list) && inside(nr.view) && nr.view[3] - nr.view[1] > 150, nr);
    const room = await ev(`(()=>{const t=document.getElementById('akTabs'),v=document.getElementById('akV').getBoundingClientRect();
      return {view:Math.round(v.height),tabsFit:t.scrollWidth<=t.clientWidth+1,tabs:t.scrollWidth+' of '+t.clientWidth+' px',closeBesideSearch:Math.abs(document.getElementById('akX').getBoundingClientRect().top-document.getElementById('akQ').getBoundingClientRect().top)<8}})()`);
    check('390 px: the reading view gets at least 40% of the height, the tabs fit one row, Close sits beside the search',
      room.view >= 0.4 * 844 && room.tabsFit && room.closeBesideSearch, room);
    await shot('12-narrow-open');
    await click(`#akTabs [data-t="write"]`);
    await click(`#akL [data-id="f:nooro/MEDIA-SOURCES.md"]`);
    const nw = await ev(`({sw:document.documentElement.scrollWidth,vw:document.getElementById('akV').scrollWidth,cw:document.getElementById('akV').clientWidth})`);
    check('390 px: a Writing wraps (only tables scroll sideways)', nw.sw <= 390 && nw.vw <= nw.cw + 1, nw);
    await shot('13-narrow-writing');
    await key('Escape');
    check('390 px: Esc closes', !(await akOpen()));

    // --- reduced motion: the records rise without animating, the veil without a transition
    await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await click('#bAk'); await sleep(200);
    const rm = await ev(`({anim:getComputedStyle(document.getElementById('ak')).animationName,tr:getComputedStyle(document.getElementById('c')).transitionDuration})`);
    check('reduced motion: no rise animation, no veil transition', rm.anim === 'none' && /^0s/.test(rm.tr), rm);
    await key('Escape');
    await c.send('Emulation.setEmulatedMedia', { features: [] });

    // --- chroma water: the four lives of a thought turn water-like and settle back; O calls the sand sea alone
    await c.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    const lq = await ev(`(()=>{const N=window.__nooro,r={};for(const k of ['drift','asc','fulg','sfall','tide']){const L=N.LIQ[k],at=f=>+N.liqEnv({k,age:f*100,dur:100}).toFixed(3);
      r[k]=[at(0),at((L[1]+L[2])/2),at(1)];}return r})()`);
    check('chroma water: Drift, Ascension, Fulgurite, Sandfall and the sand sea start as grains, turn to water, settle back',
      Object.keys(lq).length === 5 && Object.values(lq).every(v => v[0] === 0 && v[1] === 1 && v[2] === 0), lq);
    const vsc = await ev(`(()=>{const t=document.getElementById('vsChroma').text,i=t.indexOf('/* the liquid phase'),j=t.indexOf('vec3 p=P-uCam',i),b=t.slice(i,j);
      return {found:i>0&&j>i,setsA:/[^\\w.]A\\s*[-+*\\/]?=(?!=)/.test(b)}})()`);
    check('chroma water keeps the grain count: the liquid phase moves grains, never adds, drops or hides one', vsc.found && !vsc.setsA, vsc);
    const n0 = await ev('window.__nooro.NCH');
    await key('o'); await sleep(300);
    const sea = await ev(`(()=>{const N=window.__nooro,e=N.CH.ev.find(e=>e.k==='tide');if(!e)return null;const c=N.cam;
      e.c=[c.p[0]+c.F[0]*70,c.p[2]+c.F[2]*70];e.age=e.dur*.3;window.__sea=e;return {lq:+N.liqEnv(e).toFixed(2),records:!document.getElementById('ak').hidden}})()`);
    await sleep(900); await shot('14-sand-sea-water');
    await ev('window.__sea&&(window.__sea.age=window.__sea.dur*.9);1'); await sleep(900); await shot('15-sand-sea-grains');
    const seaEnd = await ev(`({err:document.getElementById('err').textContent,n:window.__nooro.NCH,lq:window.__sea?+window.__nooro.liqEnv(window.__sea).toFixed(2):null})`);
    check('O calls the sand sea: water at 30% of its life, grains again at 90%, same grain count, the records stay shut',
      sea && sea.lq === 1 && !sea.records && seaEnd.lq < 0.1 && !seaEnd.err && seaEnd.n === n0, { water: sea && sea.lq, grains: seaEnd.lq, records: sea && sea.records, count: seaEnd.n, err: seaEnd.err, see: '14, 15' });
    await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await p.goto(); await sleep(1500);
    await key('o'); await sleep(300);
    const rmw = await ev(`({grains:window.__nooro.NCH,waves:window.__nooro.WV,sea:!!window.__nooro.CH.ev.find(e=>e.k==='tide'),err:document.getElementById('err').textContent})`);
    check('reduced motion: 5000 grains, the water waves at 30% strength, O still calls the sand sea', rmw.grains === 5000 && rmw.waves === 0.3 && rmw.sea && !rmw.err, rmw);
    await c.send('Emulation.setEmulatedMedia', { features: [] });

    await sleep(300);
    check('no console errors or exceptions', errors.length === 0, errors.length ? errors : 'none');
  } finally { stop(); }
  const bad = results.filter(r => !r.ok);
  console.log('\n' + (results.length - bad.length) + '/' + results.length + ' checks passed; screenshots in ' + path.relative(REPO, SHOTS).split(path.sep).join('/'));
  process.exitCode = bad.length ? 1 : 0;
}
if (require.main === module) main().catch(e => { console.error(e.stack || e); process.exitCode = 2; }).finally(() => setTimeout(() => process.exit(), 1200));
