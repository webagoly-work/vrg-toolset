#!/usr/bin/env node
// VRG Útravaló: builds the phone page (index.html) and the laptop sorter (rendez.ps1) from kit.json.
//   node docs/remote/utravalo/build.js
'use strict';
const fs = require('fs');
const path = require('path');
const here = __dirname;
const BRANCH = process.env.UTRAVALO_BRANCH || 'claude/remote-setup-config-b2glza';

const kit = JSON.parse(fs.readFileSync(path.join(here, 'kit.json'), 'utf8'));
if (kit.format !== 'vrg-utravalo' || kit.version !== 1) throw new Error('kit.json: unknown format ' + kit.format + ' v' + kit.version);

// --- rendez.ps1: only the ASCII fields the script needs (Windows PowerShell 5.1 misreads accents) ---
const KEYS = ['id', 'prio', 'match', 'dir', 'file', 'sha256', 'sha1', 'unzip', 'flatten', 'unzipSub', 'all'];
const slim = { items: kit.items.map(it => Object.fromEntries(KEYS.filter(k => it[k] !== undefined).map(k => [k, it[k]]))) };
const slimJson = JSON.stringify(slim, null, 1);
if (/[^\x00-\x7f]/.test(slimJson)) throw new Error('rendez.ps1 would carry a non-ASCII character');
const tpl = fs.readFileSync(path.join(here, 'rendez.template.ps1'), 'utf8');
const ps1 = tpl.replace('#KIT#', slimJson).replace(/\r?\n/g, '\r\n');
fs.writeFileSync(path.join(here, 'rendez.ps1'), ps1);
const cmd = fs.readFileSync(path.join(here, 'RENDEZ.cmd'), 'utf8');

// --- index.html: one self-contained page for the phone ---
const data = JSON.stringify({ kit, ps1, cmd }).replace(/</g, '\\u003c');
const html = `<!DOCTYPE html>
<html lang="hu">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>VRG Útravaló</title>
<meta name="claude:search" content="A phone checklist of official download links for a USB-stick startup kit: developer tools, Android build tools, router and old-Windows helpers. Tap to download, tick items off, then sort the stick on the laptop with a script. A travel kit or bootstrap list.">
<style>
:root{--bg:#0b1620;--card:#12212e;--line:#22384a;--fg:#e6eef4;--mute:#8ea4b5;--acc:#4fd1c5;--warn:#f6c453;--p1:#4fd1c5;--p2:#7aa7ff;--p3:#8ea4b5}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
header{position:sticky;top:0;z-index:2;background:var(--bg);border-bottom:1px solid var(--line);padding:12px 16px}
h1{font-size:20px;margin:0 0 2px}
.sub{color:var(--mute);font-size:13px}
.bar{display:flex;gap:8px;align-items:center;margin-top:10px;flex-wrap:wrap}
.meter{flex:1 1 160px;height:8px;background:var(--line);border-radius:4px;overflow:hidden}
.meter i{display:block;height:100%;width:0;background:var(--acc);transition:width .2s}
.stat{font-size:13px;color:var(--mute);font-variant-numeric:tabular-nums}
button,.btn{font:inherit;font-size:14px;color:var(--fg);background:var(--card);border:1px solid var(--line);border-radius:8px;padding:7px 11px;cursor:pointer;text-decoration:none;display:inline-block}
button[aria-pressed=true]{border-color:var(--acc);color:var(--acc)}
main{padding:8px 16px 40px;max-width:760px;margin:0 auto}
details.steps{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 14px;margin:12px 0}
details.steps summary{cursor:pointer;font-weight:600}
ol{padding-left:20px;margin:8px 0}
li{margin:4px 0}
h2{font-size:15px;margin:22px 0 8px;color:var(--mute);text-transform:uppercase;letter-spacing:.04em}
.item{display:grid;grid-template-columns:28px 1fr;gap:10px;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px;margin:8px 0}
.item.done{opacity:.55}
.item input{width:22px;height:22px;margin:2px 0 0;accent-color:var(--acc)}
.name{font-weight:600}
.tag{display:inline-block;font-size:11px;border:1px solid currentColor;border-radius:999px;padding:0 7px;margin-left:6px;vertical-align:2px}
.t1{color:var(--p1)}.t2{color:var(--p2)}.t3{color:var(--p3)}
.how{color:var(--mute);font-size:14px;margin:4px 0 8px}
.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.go{background:#173a3a;border-color:#2b6b66}
.meta{font-size:12px;color:var(--mute);word-break:break-all;margin-top:6px;font-family:ui-monospace,Consolas,monospace}
.note{border-left:3px solid var(--warn);padding:6px 10px;margin:10px 0;color:#f3e4b5;font-size:14px;background:rgba(246,196,83,.06)}
code{font-family:ui-monospace,Consolas,monospace;font-size:13px;background:#0e1b26;padding:1px 5px;border-radius:4px}
.hide{display:none}
</style>
</head>
<body>
<header>
  <h1>VRG Útravaló</h1>
  <div class="sub">Indító mappa a pendrive-ra · GO REMOTE · linkek: <span id="resolved"></span></div>
  <div class="bar">
    <div class="meter" aria-hidden="true"><i id="meter"></i></div>
    <span class="stat" id="stat"></span>
  </div>
  <div class="bar">
    <button id="f1" aria-pressed="false">Csak a kötelező</button>
    <button id="fdone" aria-pressed="false">Kész elrejtése</button>
  </div>
</header>
<main>
  <details class="steps" open>
    <summary>Menet (4 lépés)</summary>
    <ol>
      <li><b>Wi-Fi</b>-n tölts, ne mobilneten: a kötelező rész kb. <span id="mb1"></span> MB, minden együtt kb. <span id="mball"></span> MB.</li>
      <li>Koppints a <b>Letöltés</b> gombokra. A telefon a <code>Download</code> mappába ment. Ahol <b>Oldal</b> áll, ott a megnyíló oldalon a megnevezett fájlt koppintsd.</li>
      <li>Dugd be a pendrive-ot (OTG). <b>Fájlok</b> app → Letöltések → jelöld ki mindet → <b>Áthelyezés</b> → a pendrive-on egy új <code>VRG-UTRAVALO</code> mappába.</li>
      <li>Ugyanoda töltsd le a két rendező fájlt is (lent). A laptopon: <code>VRG-UTRAVALO\\RENDEZ.cmd</code> (próba), majd <code>RENDEZ.cmd -Apply</code>. Telepítőt nem indít, kiírja a teendőket.</li>
    </ol>
    <div class="row">
      <a class="btn go" target="_blank" rel="noopener" href="https://github.com/webagoly-work/vrg-toolset/raw/${BRANCH}/docs/remote/utravalo/rendez.ps1">rendez.ps1 (GitHub)</a>
      <a class="btn go" target="_blank" rel="noopener" href="https://github.com/webagoly-work/vrg-toolset/raw/${BRANCH}/docs/remote/utravalo/RENDEZ.cmd">RENDEZ.cmd (GitHub)</a>
    </div>
    <div class="row" style="margin-top:6px">
      <button id="dlps">rendez.ps1 innen</button>
      <button id="dlcmd">RENDEZ.cmd innen</button>
      <span class="stat">(ha a GitHub nem megy; a claude.ai nézetben a letöltés tiltott)</span>
    </div>
    <div class="note">Ügyféladat (job mappa) <b>ne</b> kerüljön a pendrive-ra, és a Win8 laptopokra se. A repó bundle maradhat: ugyanaz van a GitHubon.</div>
  </details>
  <div id="list"></div>
</main>
<script>
const D = ${data};
const kit = D.kit;
const KEY = 'vrg-utravalo-v1';
let done = {};
try { done = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { done = {}; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(done)); } catch (e) {} };
let only1 = false, hideDone = false;
const el = (t, a, ...k) => { const e = document.createElement(t); if (a) for (const [n, v] of Object.entries(a)) { if (n === 'class') e.className = v; else if (n === 'text') e.textContent = v; else e.setAttribute(n, v); } for (const c of k) if (c) e.append(c); return e; };
document.getElementById('resolved').textContent = kit.resolved;
const sum = f => kit.items.filter(f).reduce((a, i) => a + (i.sizeMB || 0), 0);
document.getElementById('mb1').textContent = sum(i => i.prio === 1);
document.getElementById('mball').textContent = sum(() => true);
const FOR = { laptop: 'laptop', phone: 'telefon', win8: 'Win8', router: 'router', both: 'laptop + Win8' };
function render() {
  const list = document.getElementById('list'); list.textContent = '';
  for (const g of kit.groups) {
    const items = kit.items.filter(i => i.group === g.id && (!only1 || i.prio === 1) && (!hideDone || !done[i.id]));
    if (!items.length) continue;
    list.append(el('h2', { text: g.hu }));
    for (const it of items) {
      const cb = el('input', { type: 'checkbox', 'aria-label': it.name + ' kész' });
      cb.checked = !!done[it.id];
      cb.addEventListener('change', () => { done[it.id] = cb.checked; if (!cb.checked) delete done[it.id]; save(); render(); });
      const prio = el('span', { class: 'tag t' + it.prio, text: it.prio === 1 ? 'kötelező' : it.prio === 2 ? 'ajánlott' : 'ha kell' });
      const row = el('div', { class: 'row' });
      if (it.url) row.append(el('a', { class: 'btn go', href: it.url, target: '_blank', rel: 'noopener', text: 'Letöltés' }));
      if (it.page) row.append(el('a', { class: 'btn', href: it.page, target: '_blank', rel: 'noopener', text: 'Oldal' }));
      row.append(el('span', { class: 'stat', text: (it.sizeMB ? '~' + it.sizeMB + ' MB · ' : '') + (FOR[it.for] || it.for) }));
      const meta = [it.file ? 'fájl: ' + it.file : 'minta: ' + it.match.join(', '), it.sha256 ? 'sha256 ' + it.sha256 : it.sha1 ? 'sha1 ' + it.sha1 : '', 'laptopon: VRG\\\\Full\\\\' + it.dir].filter(Boolean).join(' · ');
      list.append(el('div', { class: 'item' + (done[it.id] ? ' done' : '') }, cb,
        el('div', null, el('div', { class: 'name' }, it.name, prio), it.how ? el('div', { class: 'how', text: it.how }) : null, row, el('div', { class: 'meta', text: meta }))));
    }
  }
  const tot = kit.items.length, n = kit.items.filter(i => done[i.id]).length;
  const p1 = kit.items.filter(i => i.prio === 1), n1 = p1.filter(i => done[i.id]).length;
  document.getElementById('meter').style.width = (100 * n1 / p1.length) + '%';
  document.getElementById('stat').textContent = 'kötelező ' + n1 + '/' + p1.length + ' · összes ' + n + '/' + tot;
}
function dl(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = el('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
document.getElementById('dlps').onclick = () => dl('rendez.ps1', D.ps1, 'text/plain');
document.getElementById('dlcmd').onclick = () => dl('RENDEZ.cmd', D.cmd, 'text/plain');
const tog = (id, set) => { const b = document.getElementById(id); b.onclick = () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', v); set(v); render(); }; };
tog('f1', v => only1 = v); tog('fdone', v => hideDone = v);
render();
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(here, 'index.html'), html);
console.log('index.html (' + kit.items.length + ' items) + rendez.ps1 written');
