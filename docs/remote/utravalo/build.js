#!/usr/bin/env node
// VRG Útravaló v2: builds the one file that goes onto the stick, utravalo.html, from kit.json and
// utravalo.template.ps1. On the laptop the page lists every download and writes UTRAVALO.cmd (a cmd/PowerShell
// polyglot) with the ticked items baked in.
//   node docs/remote/utravalo/build.js
'use strict';
const fs = require('fs');
const path = require('path');
const here = __dirname;
const BRANCH = process.env.UTRAVALO_BRANCH || 'claude/remote-setup-config-b2glza';

const kit = JSON.parse(fs.readFileSync(path.join(here, 'kit.json'), 'utf8'));
if (kit.format !== 'vrg-utravalo' || kit.version !== 2) throw new Error('kit.json: unknown format ' + kit.format + ' v' + kit.version);
const ids = new Set();
for (const it of kit.items) {
  if (ids.has(it.id)) throw new Error('duplicate id ' + it.id);
  ids.add(it.id);
  if (!it.url && !it.gh && !it.page && it.kind !== 'bundle') throw new Error(it.id + ': no source');
  if (it.kind !== 'page' && it.kind !== 'bundle' && it.kind !== 'claude' && !it.gh && !it.file) throw new Error(it.id + ': a direct url needs a file name');
}

// The script carries only the ASCII fields it needs (Windows PowerShell 5.1 misreads accents).
const KEYS = ['id', 'kind', 'url', 'file', 'sha256', 'sha1', 'gh', 'dir', 'flatten', 'unzipSub', 'path', 'pathSub', 'msiArgs', 'args'];
const slim = { items: kit.items.filter(it => it.kind !== 'page').map(it => Object.fromEntries(KEYS.filter(k => it[k] !== undefined).map(k => [k, it[k]]))) };
const slimJson = JSON.stringify(slim, null, 1);
const tpl = fs.readFileSync(path.join(here, 'utravalo.template.ps1'), 'utf8').replace('#KIT#', slimJson);
const HEAD = [
  '<# : VRG Utravalo - cmd part (PowerShell reads this block as a comment)',
  '@echo off',
  'rem IF WINDOWS BLOCKS THIS FILE (a download saved from a file:// page can be marked ZoneId=4, Restricted, and refused):',
  'rem right-click UTRAVALO.cmd, Properties, tick Unblock, OK; or in PowerShell: Unblock-File .\\UTRAVALO.cmd;',
  'rem or copy its text into a new file (utravalo.html, Copy script, Notepad, save as UTRAVALO.cmd). Then run it again.',
  'rem This note changes nothing the script does.',
  'powershell -NoProfile -ExecutionPolicy Bypass -Command "iex ([IO.File]::ReadAllText(\'%~f0\'))"',
  'echo.',
  'pause',
  'goto :eof',
  '#>',
  ''
].join('\n');
const script = (HEAD + tpl).replace(/\r?\n/g, '\r\n');
if (/[^\x00-\x7f]/.test(script)) throw new Error('UTRAVALO.cmd would carry a non-ASCII character');
if (!script.includes('#SELECTED#')) throw new Error('template lost #SELECTED#');
// A preview copy with the default selection, for reading and testing in the repo.
const defaults = kit.items.filter(i => i.kind !== 'page' && i.prio <= 2).map(i => i.id);
fs.writeFileSync(path.join(here, 'UTRAVALO.sample.cmd'), script.replace('#SELECTED#', defaults.map(i => "'" + i + "'").join(', ')));

const data = JSON.stringify({ kit, script }).replace(/</g, '\\u003c');
const raw = 'https://github.com/webagoly-work/vrg-toolset/blob/' + BRANCH + '/docs/remote/utravalo/utravalo.html';
const html = `<!DOCTYPE html>
<html lang="hu">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>VRG Útravaló</title>
<meta name="claude:search" content="A one-file startup kit for a new laptop: official download links for developer, Android, network and old-Windows tools, grouped and ticked off, plus a button that writes one setup script which downloads, checks and installs the ticked items. A bootstrap or travel setup checklist.">
<style>
/* VOICE: calm field kit. IDEA: a packing list with a tear-off setup slip. PICTURE: the list itself.
   COLOUR and TYPE: deep water ground, one teal accent; system sans. LAYOUT: one column, script box first. */
:root{color-scheme:dark;--bg:#0b1620;--card:#12212e;--line:#22384a;--fg:#e6eef4;--mute:#93a9b9;--acc:#4fd1c5;--warn:#f6c453;--p2:#7aa7ff}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow-x:clip}
main{padding:18px 16px 48px;max-width:820px;margin:0 auto}
h1{font-size:28px;line-height:1.1;margin:0 0 4px}
.sub{color:var(--mute);font-size:14px}
h2{font-size:15px;margin:26px 0 8px;color:var(--mute);font-weight:600}
.box{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px 16px;margin:14px 0}
.box.main{border-color:#2b6b66}
.phone{border-left:3px solid var(--warn)}
ol{padding-left:20px;margin:8px 0}li{margin:5px 0}
.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px}
button,.btn{font:inherit;font-size:15px;color:var(--fg);background:#0f1c27;border:1px solid var(--line);border-radius:8px;padding:9px 13px;min-height:44px;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center}
.go{background:#173a3a;border-color:#2b6b66}
button:focus-visible,.btn:focus-visible,input:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.stat{font-size:13px;color:var(--mute);font-variant-numeric:tabular-nums}
.item{display:grid;grid-template-columns:30px 1fr;gap:10px;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px;margin:8px 0}
.item input{width:22px;height:22px;margin:2px 0 0;accent-color:var(--acc)}
.item input:disabled{opacity:.3}
.name{font-weight:600}
.tag{display:inline-block;font-size:12px;border:1px solid currentColor;border-radius:999px;padding:0 8px;margin-left:6px;vertical-align:2px;font-weight:400}
.t1{color:var(--acc)}.t2{color:var(--p2)}.t3{color:var(--mute)}
.how{color:var(--mute);font-size:14px;margin:4px 0 0}
.meta{font-size:12px;color:var(--mute);word-break:break-all;margin-top:6px;font-family:ui-monospace,Consolas,monospace}
code{font-family:ui-monospace,Consolas,monospace;font-size:13px;background:#0e1b26;padding:1px 5px;border-radius:4px;overflow-wrap:anywhere}
.note{color:#f3e4b5;font-size:14px;margin-top:8px}
#msg{color:var(--acc);font-size:14px;min-height:1.4em;margin-top:6px}
textarea{position:fixed;left:-9999px;top:0}
</style>
</head>
<body>
<main>
  <h1>VRG Útravaló</h1>
  <div class="sub">Indító fájl az új laptophoz · GO REMOTE · linkek ellenőrizve: <span id="resolved"></span></div>

  <div class="box phone">
    <b>A telefonon csak ezt az egy fájlt kell a pendrive-ra tenni.</b>
    <ol>
      <li>Nyisd meg: <a class="btn" href="${raw}" target="_blank" rel="noopener">utravalo.html a GitHubról</a> (bejelentkezve a GitHubra). A fájl fejlécében a <b>⬇ Download raw file</b> gomb (vagy a <b>⋯</b> menüben a <b>Download</b>): így <code>utravalo.html</code> néven ment. Ha szövegként nyílik meg (forráskódot látsz), az is ugyanez a fájl: Chrome ⋮ → <b>⬇</b>; ha <code>.txt</code> végű lesz, a laptopon nevezd át <code>utravalo.html</code>-re.</li>
      <li><b>Fájlok</b> app → Letöltések → <code>utravalo.html</code> → <b>Áthelyezés</b> a pendrive-ra (OTG).</li>
      <li>A laptopon: dupla kattintás az <code>utravalo.html</code>-re, és innen folytasd.</li>
    </ol>
  </div>

  <div class="box main">
    <b>A laptopon: egy szkript mindent letölt és feltelepít</b>
    <ol>
      <li>Lent pipáld ki, mi kell (a kötelező és az ajánlott eleve be van jelölve).</li>
      <li><button class="go" id="save">UTRAVALO.cmd mentése</button> → a Letöltések mappába kerül.</li>
      <li>Dupla kattintás rá. Ha a SmartScreen megállítja: <b>További információ → Futtatás mindenképp</b>. Ha a Windows letiltja (el sem indul: a <code>file://</code> oldalról mentett fájlt „Restricted” zónásnak jelölheti): jobb klikk a fájlon → <b>Tulajdonságok</b> → alul <b>Tiltás feloldása (Unblock)</b> pipa → OK; vagy a <b>Szkript másolása</b> gombbal Jegyzettömbbe, és mentés új <code>UTRAVALO.cmd</code>-ként. Minden telepítő előtt rákérdez; a fájlok a <code>C:\\VRG-H\\VRG\\Full</code> alá kerülnek, a végén a <code>subst H: C:\\VRG-H</code> visszaadja a megszokott H:-utakat.</li>
      <li>A végén nyiss új terminált, és jöhet a GO REMOTE R0.</li>
    </ol>
    <div class="row">
      <button id="copy">Szkript másolása</button>
      <span class="stat" id="sel"></span>
    </div>
    <div id="msg" role="status"></div>
    <div class="note">Ha az Avast „hozzáférés megtagadva” hibát ad, futtasd újra pár perc múlva. A repóhoz a OneDrive-nak le kell szinkronizálnia a <code>VRG-offsite</code> mappát; ha ott nincs bundle, a szkript felajánlja a GitHubról klónozást. Ügyféladat nem kerül pendrive-ra.</div>
  </div>

  <div id="list"></div>
</main>
<textarea id="ta" aria-hidden="true" tabindex="-1"></textarea>
<script>
{
const D = ${data};
const kit = D.kit;
const KEY = 'vrg-utravalo-v2';
let pick = null;
try { pick = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
if (!pick) { pick = {}; for (const i of kit.items) if (i.kind !== 'page' && i.prio <= 2) pick[i.id] = true; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(pick)); } catch (e) {} };
const el = (t, a, ...k) => { const e = document.createElement(t); if (a) for (const [n, v] of Object.entries(a)) { if (n === 'class') e.className = v; else if (n === 'text') e.textContent = v; else e.setAttribute(n, v); } for (const c of k) if (c) e.append(c); return e; };
document.getElementById('resolved').textContent = kit.resolved;
const KIND = { zip: 'kicsomagolja', msi: 'telepíti (msi)', setup: 'futtatja a telepítőt', tool: 'bemásolja', keep: 'csak letölti', claude: 'telepíti', bundle: 'klónozza', page: 'csak link' };
const chosen = () => kit.items.filter(i => i.kind !== 'page' && pick[i.id]);
function stat() {
  const c = chosen();
  document.getElementById('sel').textContent = c.length + ' tétel kijelölve · kb. ' + c.reduce((a, i) => a + (i.sizeMB || 0), 0) + ' MB letöltés';
}
function render() {
  const list = document.getElementById('list'); list.textContent = '';
  for (const g of kit.groups) {
    const items = kit.items.filter(i => i.group === g.id);
    if (!items.length) continue;
    list.append(el('h2', { text: g.hu }));
    for (const it of items) {
      const cb = el('input', { type: 'checkbox', 'aria-label': it.name });
      if (it.kind === 'page') { cb.disabled = true; cb.title = 'Csak link: kézzel'; }
      else cb.checked = !!pick[it.id];
      cb.addEventListener('change', () => { if (cb.checked) pick[it.id] = true; else delete pick[it.id]; save(); stat(); });
      const prio = el('span', { class: 'tag t' + it.prio, text: it.prio === 1 ? 'kötelező' : it.prio === 2 ? 'ajánlott' : 'ha kell' });
      const row = el('div', { class: 'row' });
      const href = it.url || it.page;
      if (it.url && it.kind !== 'claude') row.append(el('a', { class: 'btn', href: it.url, target: '_blank', rel: 'noopener', text: 'Letöltés kézzel' }));
      if (it.page) row.append(el('a', { class: 'btn', href: it.page, target: '_blank', rel: 'noopener', text: 'Oldal' }));
      row.append(el('span', { class: 'stat', text: (it.sizeMB ? '~' + it.sizeMB + ' MB · ' : '') + 'a szkript ' + KIND[it.kind] }));
      const meta = [it.gh ? 'GitHub: ' + it.gh.repo + ' (legújabb kiadás)' : it.file ? 'fájl: ' + it.file : '', it.sha256 ? 'sha256 ' + it.sha256 : it.sha1 ? 'sha1 ' + it.sha1 : '', it.dir ? 'helye: Full\\\\' + it.dir : ''].filter(Boolean).join(' · ');
      list.append(el('div', { class: 'item' }, cb,
        el('div', null, el('div', { class: 'name' }, it.name, prio), it.how ? el('div', { class: 'how', text: it.how }) : null, row, meta ? el('div', { class: 'meta', text: meta }) : null)));
    }
  }
  stat();
}
function scriptText() {
  const sel = chosen().map(i => "'" + i.id + "'").join(', ');
  return D.script.replace('#SELECTED#', sel);
}
const msg = t => { document.getElementById('msg').textContent = t; };
document.getElementById('save').addEventListener('click', () => {
  if (!chosen().length) { msg('Nincs kijelölt tétel.'); return; }
  try {
    const url = URL.createObjectURL(new Blob([scriptText()], { type: 'application/octet-stream' }));
    const a = el('a', { href: url, download: 'UTRAVALO.cmd' }); document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    msg('Mentve: UTRAVALO.cmd (Letöltések). Ha a böngésző rákérdez, válaszd a Megtartás-t.');
  } catch (e) { msg('A mentés itt nem megy: nyisd meg a fájlt a laptopon, vagy használd a Másolás gombot.'); }
});
document.getElementById('copy').addEventListener('click', async () => {
  const t = scriptText();
  try { await navigator.clipboard.writeText(t); msg('Vágólapon. Jegyzettömb → beillesztés → mentés UTRAVALO.cmd néven (ANSI).'); return; } catch (e) {}
  const ta = document.getElementById('ta'); ta.value = t; ta.select();
  try { document.execCommand('copy'); msg('Vágólapon. Jegyzettömb → beillesztés → mentés UTRAVALO.cmd néven (ANSI).'); } catch (e) { msg('A másolás nem sikerült.'); }
});
render();
}
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(here, 'utravalo.html'), html);
console.log('utravalo.html (' + kit.items.length + ' items) + UTRAVALO.sample.cmd written');
