/* ServiceKit — launcher/core.js — the Technician Core home (docs/technician-pack/UI-BRIEF.md §3–§4).
   Targets current Edge / Chrome; IE11 never gets here (core/server.ps1 serves it index.html).
   Needs the kit bundle inlined in core.html (VK.tpTheme, VK.hexnav, VK.readout, VK.toast).

   Live data: GET /api/state, polled like app.js (1.5 s live, 4 s otherwise; offline after two failures).
   Theme: GET /api/theme on load, POST /api/theme {theme} with X-Kit-Token on Mentés. Without the server (kit-mode
   not "server", or file://) the embedded default is used, ./tp-theme.json beside the page is tried, and only
   Export can keep a change. Never localStorage (UI-BRIEF §3.5).

   Cell → classic view (index.html#<view>), from PLAN-TP §4 + UI-BRIEF §4:
     1 Állomás    → this page's Állomás panel (live readouts); "Részletes áttekintés" → #dash
     2 Parancs    → #pb    (command module = dashboard actions + playbooks, PLAN-TP §4)
     3 Monitor    → #dash  (running programs + the download/install progress box live on the classic dashboard)
     4 Telepítés  → #setup (Setup + the SK-2 source ladder)
     5 Fájlok     → none yet: two-pane file manager not built (needs the PS server back end) → planned / unavailable
     6 Parancstár → #cmd   (the commands table)
     7 Figyelő    → none: process + error watcher comes last (PLAN-TP §4) → planned
     8 Beállítás  → this page's Megjelenés panel
   Not on a cell, reachable from the "Klasszikus nézetek" row: #jobs #tools #help #safe (+ the whole classic page). */
(function () {
  'use strict';
  var VK = window.VK, TP = VK.tpTheme, doc = document, root = doc.documentElement;
  function $(id) { return doc.getElementById(id); }
  function meta(n) { var m = doc.querySelector('meta[name="' + n + '"]'); return m ? m.getAttribute('content') || '' : ''; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  var TOKEN = meta('kit-token'), MODE = meta('kit-mode');
  var SERVER = location.protocol !== 'file:' && MODE === 'server' && !!TOKEN && TOKEN.indexOf('__') !== 0;

  // ================================================================ theme (Megjelenés)
  var T = { cur: TP.defaults(), saved: '', readOnly: false, source: 'default', note: '' };
  T.saved = TP.serialize(T.cur);
  var mqLight = null; try { mqLight = window.matchMedia('(prefers-color-scheme: light)'); } catch (e) { }
  var lastResult = null;

  function rgbaOf(hex, a) {
    var m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '');
    return m ? 'rgba(' + parseInt(m[1], 16) + ',' + parseInt(m[2], 16) + ',' + parseInt(m[3], 16) + ',' + a + ')' : 'transparent';
  }
  function applyTheme() {
    var r = TP.apply(T.cur, root);
    lastResult = r;
    // UI-Q2 A: faint dot field, ≤ 4 % (UI-BRIEF §2), from the text colour
    root.style.setProperty('--tp-grid', rgbaOf(r.vars['--vk-text'], Math.min(0.04, T.cur.line.opacity / 100 * 0.17).toFixed(3)));
    if (setOpen) syncPanel();
    return r;
  }
  if (mqLight) { var onMq = function () { if (T.cur.theme === 'auto') applyTheme(); }; if (mqLight.addEventListener) mqLight.addEventListener('change', onMq); else if (mqLight.addListener) mqLight.addListener(onMq); }

  function adoptStored(theme, source) { T.cur = TP.normalize(theme); T.saved = TP.serialize(T.cur); T.source = source; applyTheme(); }

  function loadTheme() {
    if (SERVER) {
      fetch('/api/theme', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
        if (j && j.readOnly) { T.readOnly = true; T.note = 'A tárolt state/tp-theme.json ' + (j.error === 'newer-version' ? 'újabb verziójú' : 'más formátumú') + ', ezért csak olvasható: a felület az alapértelmezést mutatja, a Mentés ki van kapcsolva (a fájl érintetlen marad).'; }
        else if (j && j.error) T.note = 'A tárolt téma nem olvasható (' + j.error + '); az alapértelmezés látszik. Mentéskor a szerver félreteszi a hibás fájlt.';
        if (j && j.ok && j.theme) adoptStored(j.theme, 'server');
        if (setOpen) syncPanel();
      }).catch(function () { T.note = 'A téma nem tölthető be a szerverről; az alapértelmezés látszik.'; if (setOpen) syncPanel(); });
      return;
    }
    // no server: embedded default, or a readable tp-theme.json beside the page (file:// usually refuses the fetch)
    try {
      fetch('tp-theme.json', { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.text(); }).then(function (txt) {
        var p = TP.parse(txt);
        if (p.ok) adoptStored(p.theme, 'file');
        else if (p.readOnly) { T.note = 'A mellette lévő tp-theme.json újabb verziójú, csak olvasható; az alapértelmezés látszik.'; }
        if (setOpen) syncPanel();
      }).catch(function () { });
    } catch (e) { }
  }

  // ---------- the panel ----------
  var SL = [
    ['gBase', 'bh', 'Árnyalat', 0, 360, function () { return T.cur.base.h; }, function (v) { T.cur.base.h = v; }, true],
    ['gBase', 'bs', 'Telítettség', 0, 100, function () { return T.cur.base.s; }, function (v) { T.cur.base.s = v; }, true],
    ['gBase', 'bl', 'Világosság', 0, 100, function () { return T.cur.base.l; }, function (v) { T.cur.base.l = v; }, true],
    ['gSec', 'sh', 'Árnyalat', 0, 360, function () { return T.cur.secondary.h; }, function (v) { T.cur.secondary.h = v; }, true],
    ['gSec', 'ss', 'Telítettség', 0, 100, function () { return T.cur.secondary.s; }, function (v) { T.cur.secondary.s = v; }, true],
    ['gSec', 'sl', 'Világosság', 0, 100, function () { return T.cur.secondary.l; }, function (v) { T.cur.secondary.l = v; }, true],
    ['gGen', 'gi', 'Intenzitás %', 0, 150, function () { return T.cur.intensity; }, function (v) { T.cur.intensity = v; }, true],
    ['gGen', 'go', 'Vonal %', 6, 50, function () { return T.cur.line.opacity; }, function (v) { T.cur.line.opacity = v; }, false],
    ['gGen', 'gg', 'Ragyogás px', 0, 8, function () { return T.cur.glow; }, function (v) { T.cur.glow = v; }, false]
  ];
  var BANDED = { bh: 1, bs: 1, bl: 1, sh: 1, ss: 1, sl: 1 };
  var setOpen = false, built = false, pv = null;

  function buildPanel() {
    if (built) return; built = true;
    SL.forEach(function (d) {
      var w = doc.createElement('div'); w.className = 'sl';
      w.innerHTML = '<label for="r-' + d[1] + '">' + d[2] + '</label><input type="range" id="r-' + d[1] + '" min="' + d[3] + '" max="' + d[4] + '" step="1"' + (BANDED[d[1]] ? ' class="band"' : '') +
        '><input type="number" id="n-' + d[1] + '" min="' + d[3] + '" max="' + d[4] + '" aria-label="' + d[2] + ' (szám)">';
      $(d[0]).appendChild(w);
      var r = $('r-' + d[1]), n = $('n-' + d[1]);
      function set(v) {
        v = Math.max(d[3], Math.min(d[4], Math.round(+v || 0)));
        d[6](v);
        if (d[7]) T.cur.preset = TP.CUSTOM;   // a colour move switches to Saját; line / glow keep the preset name
        applyTheme();
      }
      r.addEventListener('input', function () { set(r.value); });
      n.addEventListener('change', function () { set(n.value); });
    });
    $('preset').addEventListener('change', function () {
      var v = $('preset').value;
      if (v === TP.CUSTOM) { T.cur.preset = TP.CUSTOM; applyTheme(); return; }
      if (v.indexOf('c:') === 0) {
        var c = T.cur.custom[+v.slice(2)]; if (!c) return;
        T.cur.preset = TP.CUSTOM; T.cur.name = c.name || null;
        T.cur.base = clone(c.base); T.cur.secondary = clone(c.secondary); T.cur.intensity = c.intensity;
        applyTheme(); return;
      }
      T.cur = TP.withPreset(T.cur, v); applyTheme();
    });
    $('cName').addEventListener('change', function () { var s = $('cName').value.trim(); T.cur.name = s ? s.slice(0, 60) : null; applyTheme(); });
    $('bAddCustom').addEventListener('click', function () {
      var nm = ($('cName').value || '').trim() || ('Saját ' + (T.cur.custom.length + 1));
      if (T.cur.custom.length >= 32) { msg('Legfeljebb 32 saját beállítás fér el.'); return; }
      T.cur.custom.push({ name: nm.slice(0, 60), base: clone(T.cur.base), secondary: clone(T.cur.secondary), intensity: T.cur.intensity });
      T.cur.name = nm.slice(0, 60); applyTheme();
      msg('Hozzáadva: ' + nm + '. A Mentés teszi tartóssá.');
    });
    seg('themeSeg', function () { return T.cur.theme; }, function (v) { T.cur.theme = v; });
    seg('motionSeg', function () { return T.cur.motion; }, function (v) { T.cur.motion = v; });
    seg('denSeg', function () { return T.cur.density; }, function (v) { T.cur.density = v; });

    $('bSave').addEventListener('click', save);
    $('bReset').addEventListener('click', function () { T.cur = TP.normalize(JSON.parse(T.saved)); applyTheme(); msg('Visszaállítva az utoljára mentett állapotra.'); });
    $('bExport').addEventListener('click', function () { $('ioBox').hidden = false; $('io').value = TP.serialize(T.cur); msg('Ez a state/tp-theme.json tartalma. Másold ki, vagy töltsd le fájlként.'); });
    $('bImport').addEventListener('click', function () { $('ioBox').hidden = false; $('io').value = ''; $('io').focus(); msg('Illeszd be a tp-theme.json-t, vagy válassz fájlt, majd Betöltés.'); });
    $('bLoad').addEventListener('click', function () { importText($('io').value); });
    $('ioFile').addEventListener('change', function () {
      var f = this.files && this.files[0]; if (!f) return;
      var rd = new FileReader(); rd.onload = function () { $('io').value = String(rd.result); importText(String(rd.result)); }; rd.readAsText(f);
    });
    $('bCopy').addEventListener('click', function () {
      var t = $('io').value; $('io').select();
      try { navigator.clipboard.writeText(t).then(function () { msg('Másolva.'); }, function () { msg('Jelöld ki és másold (Ctrl+C).'); }); } catch (e) { msg('Jelöld ki és másold (Ctrl+C).'); }
    });
    $('bDownload').addEventListener('click', function () {
      var txt = $('io').value || TP.serialize(T.cur);
      var a = doc.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' })); a.download = 'tp-theme.json';
      doc.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      msg('Letöltve: tp-theme.json. Tedd a kit state\\ mappájába, vagy a core.html mellé.');
    });
    $('bBack').addEventListener('click', function () { home(true); });

    pv = VK.hexnav.mount($('pvComb'), { static: true, layout: 'comb', label: 'Előnézet', cells: [
      { id: 'a', label: 'Kijelölt', icon: 'station', state: 'selected' },
      { id: 'b', label: 'Fut', icon: 'monitor', state: 'running', progress: 0.62, sub: '1 feladat' },
      { id: 'c', label: 'Blokkolt', icon: 'snippets', state: 'blocked', sub: 'L5' }] });
  }
  function seg(id, get, set) {
    var s = $(id);
    s.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; set(b.getAttribute('data-v')); applyTheme(); });
    s._sync = function () { Array.prototype.forEach.call(s.querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-v') === get())); }); };
  }
  function msg(t) { $('setMsg').textContent = t; }

  var CONTRAST_ROWS = [['text', 'Szöveg'], ['text-muted', 'Halvány szöveg'], ['border-control', 'Vezérlőhatár'], ['accent', 'Alapszín'],
    ['activity', 'Másodlagos'], ['ok', 'Rendben'], ['warn', 'Figyelmeztetés'], ['crit', 'Hiba']];

  function syncPanel() {
    buildPanel();
    var r = lastResult || TP.compute(T.cur), t = T.cur, dark = r.mode === 'dark';
    SL.forEach(function (d) { var v = d[5](); $('r-' + d[1]).value = v; $('n-' + d[1]).value = v; });
    // presets + Saját + the named custom entries
    var sel = $('preset'), want = [];
    TP.PRESET_ORDER.forEach(function (k) { want.push([k, TP.PRESETS[k].name + (k === TP.DEFAULT_PRESET ? ' (alap)' : '')]); });
    want.push([TP.CUSTOM, 'Saját' + (t.preset === TP.CUSTOM && t.name ? ': ' + t.name : '')]);
    t.custom.forEach(function (c, i) { want.push(['c:' + i, '  › ' + (c.name || 'Saját ' + (i + 1))]); });
    var sig = JSON.stringify(want);
    if (sel._sig !== sig) { sel._sig = sig; sel.innerHTML = want.map(function (w) { return '<option value="' + esc(w[0]) + '">' + esc(w[1]) + '</option>'; }).join(''); }
    sel.value = t.preset;
    $('nameRow').hidden = t.preset !== TP.CUSTOM;
    if (doc.activeElement !== $('cName')) $('cName').value = t.name || '';
    ['themeSeg', 'motionSeg', 'denSeg'].forEach(function (id) { $(id)._sync(); });
    $('adjBase').hidden = !r.adjusted.base; $('adjSec').hidden = !r.adjusted.secondary;

    // colour bands under the hue / saturation / lightness sliders (design page)
    var I = t.intensity / 100, L1 = dark ? 0.75 : 0.55, ok = TP.color.oklch, hx = TP.color.hex;
    function band(id, fn) { var st = []; for (var i = 0; i <= 12; i++) st.push(hx(fn(i / 12)) + ' ' + (i / 12 * 100).toFixed(1) + '%'); $(id).style.backgroundImage = 'linear-gradient(90deg,' + st.join(',') + ')'; }
    band('r-bh', function (x) { return ok(L1, t.base.s / 100 * 0.2 * I, x * 360); });
    band('r-bs', function (x) { return ok(L1, x * 0.2 * I, t.base.h); });
    band('r-bl', function (x) { return ok(0.15 + x * 0.82, t.base.s / 100 * 0.2 * I, t.base.h); });
    band('r-sh', function (x) { return ok(L1, t.secondary.s / 100 * 0.2 * I, x * 360); });
    band('r-ss', function (x) { return ok(L1, x * 0.2 * I, t.secondary.h); });
    band('r-sl', function (x) { return ok(0.15 + x * 0.82, t.secondary.s / 100 * 0.2 * I, t.secondary.h); });
    band('r-gi', function (x) { return ok(L1, t.base.s / 100 * 0.2 * x * 1.5, t.base.h); });

    // measured contrast: the worst background per role, with the guard's "igazítva" mark
    var by = {};
    r.contrast.forEach(function (c) {
      var name = c.pair.split(' / ')[0], b = by[name];
      if (!b) by[name] = { ratio: c.ratio, min: c.min, adjusted: c.adjusted };
      else { if (c.ratio < b.ratio) { b.ratio = c.ratio; b.min = c.min; } b.adjusted = b.adjusted || c.adjusted; }
    });
    $('contrast').innerHTML = CONTRAST_ROWS.filter(function (x) { return by[x[0]]; }).map(function (x) {
      var b = by[x[0]], pass = b.ratio >= b.min - 0.005;
      return '<div><span>' + esc(x[1]) + (b.adjusted ? '<span class="adj">igazítva</span>' : '') + '</span><b data-ok="' + pass + '">' + b.ratio.toFixed(1) +
        ' / ' + b.min + (pass ? ' ✓' : ' ✕') + '</b></div>';
    }).join('');
    var hn = $('hueNote');
    if (r.warnings.length) { hn.innerHTML = '▲ <span>' + esc(r.warnings[0].text) + '</span>'; hn.hidden = false; } else hn.hidden = true;

    // save state + the no-server / read-only notes
    var dirty = TP.serialize(t) !== T.saved;
    $('savedMark').textContent = dirty ? 'élő, nincs mentve' : (T.source === 'default' ? 'alapértelmezés' : 'mentve');
    var canSave = SERVER && !T.readOnly;
    $('bSave').disabled = !canSave;
    var notes = [];
    if (!SERVER) notes.push('Szerver nélkül fut (file://): a változás csak ebben az ablakban él. Megtartani csak az Exporttal lehet (fájlletöltés), a fájlt a kit state\\tp-theme.json helyére, vagy a core.html mellé tedd.');
    if (T.note) notes.push(T.note);
    $('setNote').textContent = notes.join(' ');
    $('setNote').hidden = !notes.length;
  }

  function importText(txt) {
    var p = TP.parse(txt);
    if (p.ok) { var keep = T.saved; T.cur = p.theme; T.saved = keep; applyTheme(); msg('Betöltve. ' + (SERVER && !T.readOnly ? 'A Mentés írja a state/tp-theme.json-t.' : 'Megtartani az Exporttal lehet.')); return; }
    msg(p.readOnly ? 'Elutasítva: újabb verzió (' + p.version + '), csak olvasható; nem töltöm be félig.' : 'Elutasítva: ' + p.error);
  }

  function save() {
    if (!SERVER || T.readOnly) return;
    $('bSave').disabled = true;
    fetch('/api/theme', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Kit-Token': TOKEN }, body: JSON.stringify({ theme: TP.normalize(T.cur) }) })
      .then(function (r) { return r.json().then(function (j) { return { status: r.status, j: j }; }); })
      .then(function (x) {
        var j = x.j || {};
        if (j.error === 'bad-token') { location.reload(); return; }
        if (j.ok && j.theme) {
          T.cur = TP.normalize(j.theme); T.saved = TP.serialize(T.cur); T.source = 'server'; T.note = ''; applyTheme();
          msg('Mentve: state/tp-theme.json.'); toast('ok', 'Mentve', 'A téma a state/tp-theme.json fájlba került.');
        } else {
          if (j.readOnly) T.readOnly = true;
          var why = j.error + (j.field ? ' (' + j.field + ')' : '');
          msg('A szerver elutasította: ' + why); toast('warn', 'Nincs mentve', why); syncPanel();
        }
      })
      .catch(function (e) { msg('Nem sikerült menteni: ' + e.message); syncPanel(); });
  }
  function toast(kind, title, text) { try { VK.toast.show({ kind: kind, title: title, text: text, source: 'MEGJELENÉS' }); } catch (e) { } }

  // ================================================================ live state
  var L = { live: false, fails: 0, data: null, at: null };
  var BLK_CODE = { clm: 'L5 · CLM', wdac: 'L5 · WDAC', applocker: 'L5 · AppLocker', smode: 'L7 · S mód', 'ep-machinepolicy': 'L4 · GPO', 'ep-userpolicy': 'L4 · GPO',
    sac: 'SAC', 'legacy-win7': 'Win 7', 'dotnet-old': '.NET', 'dotnet-none': '.NET' };

  function blockers(d) {   // the same choice app.js renderEnv makes
    var tg = d && d.target, env = d && d.env;
    var b = (tg && tg.target === 'file' && tg.blockers) ? tg.blockers : (env && !env.stale && env.blockers) || [];
    return Array.isArray(b) ? b.filter(Boolean) : [];
  }
  function isoDate(s) { var m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : null; }
  function pbCounts(run) {
    var c = { total: 0, done: 0, warn: 0, fail: 0, running: -1 };
    (run.steps || []).forEach(function (s, i) {
      if (!s.include) return; c.total++;
      if (s.status === 'running') c.running = i;
      if (s.status !== 'pending' && s.status !== 'running') c.done++;
      if (s.status === 'warn') c.warn++; if (s.status === 'fail') c.fail++;
    });
    return c;
  }

  /** each module cell's state, only from what /api/state carries */
  function cellStates() {
    var d = L.live ? L.data : null, out = {};
    var offWhy = SERVER ? 'A szerver nem válaszol, nincs élő állapot.' : 'Szerver nélkül (file://) nincs élő állapot. Indítsd a kitet a START.cmd-vel.';
    out.station = { state: 'idle', sub: d ? (d.job && d.job.client ? d.job.client : 'élő') : (SERVER ? 'kapcsolódás…' : 'szerver nélkül') };

    if (!d) {
      out.monitor = { state: 'unavail', sub: 'szerver nélkül', why: offWhy };
      out.deploy = { state: 'idle', sub: 'szerver nélkül', why: 'Szerver nélkül a telepítés nem indítható; a klasszikus nézet csak tájékoztat.' };
      out.command = { state: 'idle', sub: 'szerver nélkül', why: 'Szerver nélkül a forgatókönyvek nem futtathatók; a lépések olvashatók.' };
    } else {
      var p = d.progress, task = d.task, run = d.playbook, un = d.uninstall;
      var progRun = !!(p && p.running), taskRun = !!(task && task.phase === 'running'), unRun = !!(un && un.phase === 'running');
      var pc = run && !run.closed ? pbCounts(run) : null, pbRun = !!(pc && pc.running >= 0);
      var pct = progRun && p.total ? (p.done + (p.current && p.current.phase === 'download' && p.current.size > 0 ? p.current.bytes / p.current.size : 0)) / p.total : null;
      var blk = blockers(d);
      var has = function (re, lvl) { return blk.filter(function (b) { return re.test(b.id) && (!lvl || b.level === lvl); })[0]; };

      // Monitor: every background thing the state reports
      var n = (d.running || []).length + (progRun ? 1 : 0) + (taskRun ? 1 : 0) + (pbRun ? 1 : 0) + (unRun ? 1 : 0) + (d.envScan && d.envScan.running ? 1 : 0);
      out.monitor = n ? { state: 'running', sub: n + ' feladat', progress: pct === null ? undefined : pct } : { state: 'idle', sub: 'nincs futó feladat' };

      // Telepítés: install running > app-control block > warnings (fresh results, environment)
      var fresh = p && !p.running && p.finished && (new Date() - (isoDate(p.finished) || 0)) < 10 * 60 * 1000, err = 0, man = 0;
      if (fresh && p.items) Object.keys(p.items).forEach(function (k) { var s = p.items[k] && p.items[k].status; if (s === 'error') err++; if (s === 'manual') man++; });
      var bBlock = blk.filter(function (b) { return b.level === 'block'; })[0], bWarn = blk.filter(function (b) { return b.level === 'warn'; })[0];
      if (progRun) out.deploy = { state: 'running', sub: p.done + '/' + p.total, progress: pct };
      else if (taskRun && task.action === 'verify') out.deploy = { state: 'running', sub: 'ellenőrzés' };
      else if (bBlock) out.deploy = { state: 'blocked', sub: BLK_CODE[bBlock.id] || bBlock.id, why: bBlock.hu };
      else if (err) out.deploy = { state: 'warn', sub: err + ' hiba', why: 'Az utolsó telepítésben ' + err + ' csomag hibával állt meg.' };
      else if (man) out.deploy = { state: 'warn', sub: man + ' kézi', why: man + ' csomagot kézzel kell letölteni.' };
      else if (bWarn) out.deploy = { state: 'warn', sub: BLK_CODE[bWarn.id] || bWarn.id, why: bWarn.hu };
      else out.deploy = { state: 'idle', sub: (d.target && d.target.target && d.target.target !== 'auto') ? 'cél: ' + d.target.target : '' };

      // Parancs: the open playbook run; restricted PowerShell blocks it, a GPO execution policy warns
      var clm = has(/^clm$/), gpo = has(/^ep-/);
      if (pbRun) out.command = { state: 'running', sub: pc.done + '/' + pc.total, progress: pc.total ? pc.done / pc.total : 0 };
      else if (clm) out.command = { state: 'blocked', sub: BLK_CODE.clm, why: clm.hu };
      else if (pc && pc.fail) out.command = { state: 'warn', sub: pc.fail + ' hiba', why: (run.title && (run.title.hu || run.title)) + ': ' + pc.fail + ' lépés hibás.' };
      else if (pc && pc.warn) out.command = { state: 'warn', sub: pc.warn + ' figyelem', why: (run.title && (run.title.hu || run.title)) + ': ' + pc.warn + ' lépés figyelmeztet.' };
      else if (gpo) out.command = { state: 'warn', sub: BLK_CODE[gpo.id], why: gpo.hu };
      else out.command = { state: 'idle', sub: pc ? pc.done + '/' + pc.total + ' lépés' : '' };
    }
    out.snippets = { state: 'idle', sub: 'parancsok' };
    out.files = L.live ? { state: 'planned', sub: 'később', why: 'Még nincs kész: a kétpaneles fájlkezelő a PS szerver háttérrészére épül (PLAN-TP §4).' }
      : { state: 'unavail', sub: 'szerver nélkül', why: 'Szerver nélkül a böngésző nem lát a lemezre; a modul ráadásul még nincs kész (PLAN-TP §4).' };
    out.watcher = { state: 'planned', sub: 'később', why: 'Később: csak olvasó, bekapcsolható folyamat- és hibafigyelő (PLAN-TP §4).' };
    out.settings = { state: 'idle' };
    return out;
  }

  // ================================================================ honeycomb
  var CELLS = [   // order = hexnav ring: centre, up, up-right, down-right, down, down-left, up-left, then the satellite
    { id: 'station', label: 'Állomás', key: 1, icon: 'station' },
    { id: 'command', label: 'Parancs', key: 2, icon: 'command', view: 'pb' },
    { id: 'monitor', label: 'Monitor', key: 3, icon: 'monitor', view: 'dash' },
    { id: 'deploy', label: 'Telepítés', key: 4, icon: 'deploy', view: 'setup' },
    { id: 'watcher', label: 'Figyelő', key: 7, icon: 'watcher' },
    { id: 'files', label: 'Fájlok', key: 5, icon: 'files' },
    { id: 'snippets', label: 'Parancstár', key: 6, icon: 'snippets', view: 'cmd' },
    { id: 'settings', label: 'Beállítás', key: 8, icon: 'settings', small: true }
  ];
  var sel = 'station', focusId = 'station', navSig = '', nav;

  function buildCells() {
    var st = cellStates();
    return CELLS.map(function (c) {
      var x = Object.assign({}, c, st[c.id] || { state: 'idle' });
      if (x.state === 'idle' && x.id === sel) x.state = 'selected';
      return x;
    });
  }
  function refreshNav() {
    var cells = buildCells(), sig = JSON.stringify(cells);
    if (sig === navSig) return;
    navSig = sig;
    var had = $('comb').contains(doc.activeElement);
    // update() keeps every cell's node when only states / progress changed (no focus loss, no live-region repeat);
    // a full redraw (layout or cell set changed) restores focus silently.
    if (nav.update(cells) && had) nav.focus(focusId, { silent: true });
  }
  function status(html) { $('status').innerHTML = html; }

  function onOpen(cell) {
    if (cell.state === 'unavail' || cell.state === 'planned') { status('› ' + esc(cell.label) + ' · ' + esc(cell.why || 'nem elérhető')); return; }
    if (cell.id === 'settings') { sel = 'settings'; openSettings(); refreshNav(); return; }
    if (cell.id === 'station') { sel = 'station'; home(false); $('station').focus(); refreshNav(); return; }
    if (cell.view) {
      sel = cell.id;
      status('› ' + esc(cell.label) + ' · klasszikus nézet megnyitása…');
      location.href = 'index.html#' + cell.view;
    }
  }
  function openSettings() {
    setOpen = true; $('station').hidden = true; $('settings').hidden = false;
    syncPanel(); $('settings').focus();
    status('› Beállítások · Megjelenés. Esc: vissza a kezdőlapra.');
  }
  /** back to the home state: Állomás panel visible; focusComb → the centre cell gets focus */
  function home(focusComb) {
    setOpen = false; $('settings').hidden = true; $('station').hidden = false;
    if (sel === 'settings') sel = 'station';
    refreshNav();
    if (focusComb) { focusId = 'station'; nav.focus('station'); }
  }

  // ================================================================ Állomás panel
  var R = {};
  function readouts() {
    if (R.cpu) return;
    var box = $('reads');
    R.cpu = VK.readout.create({ label: 'CPU', value: '—', unit: '%' });
    R.ram = VK.readout.create({ label: 'Memória', value: '—', unit: '%' });
    R.disk = VK.readout.create({ label: 'Lemez', value: '—', unit: '%' });
    R.run = VK.readout.create({ label: 'Futó programok', value: '—' });
    [R.cpu, R.ram, R.disk, R.run].forEach(function (r) { box.appendChild(r); });
  }
  function fmtGB(mb) { return (mb / 1024).toFixed(1).replace('.', ',') + ' GB'; }
  function hhmm(d) { function p(n) { return (n < 10 ? '0' : '') + n; } return p(d.getHours()) + ':' + p(d.getMinutes()); }
  function since(s) { var d = isoDate(s); if (!d) return ''; var m = Math.max(0, Math.round((new Date() - d) / 60000)); return m >= 60 ? Math.floor(m / 60) + ' h ' + (m % 60) + ' min' : m + ' min'; }

  function renderStation() {
    readouts();
    var d = L.live ? L.data : null, s = d && d.sys;
    function cut(v) { return v === null || v === undefined; }
    if (s && !cut(s.cpu)) VK.readout.update(R.cpu, { value: +s.cpu, digits: 0, max: 100, warn: 75, crit: 90, ticks: [0, 50, 100], tag: s.cpu > 90 ? 'KRITIKUS' : s.cpu > 75 ? 'FIGYELEM' : 'RENDBEN', tagTone: s.cpu > 90 ? 'crit' : s.cpu > 75 ? 'warn' : 'ok' });
    else VK.readout.update(R.cpu, { value: '—', max: undefined, tag: null });
    if (s && s.memTotalMB) {
      var used = 100 * (s.memTotalMB - s.memFreeMB) / s.memTotalMB;
      VK.readout.update(R.ram, { value: Math.round(used), max: 100, warn: 75, crit: 90, ticks: [0, 50, 100], tag: fmtGB(s.memTotalMB - s.memFreeMB) + ' / ' + fmtGB(s.memTotalMB), tagTone: null });
    } else VK.readout.update(R.ram, { value: '—', max: undefined, tag: null });
    if (s && s.diskTotalGB) {
      var du = 100 - 100 * s.diskFreeGB / s.diskTotalGB;
      VK.readout.update(R.disk, { label: 'Lemez ' + (s.drive || ''), value: Math.round(du), max: 100, warn: 75, crit: 90, ticks: [0, 50, 100], tag: String(s.diskFreeGB).replace('.', ',') + ' GB szabad', tagTone: null });
    } else VK.readout.update(R.disk, { value: '—', max: undefined, tag: null });
    VK.readout.update(R.run, d ? { value: (d.running || []).length, unit: 'db', tag: (d.running || []).length ? 'FUT' : 'TÉTLEN', tagTone: (d.running || []).length ? 'activity' : null } : { value: '—', unit: '', tag: null });

    var facts = [];
    if (d) {
      facts.push(['Gép', d.computer || '—']);
      if (d.os) facts.push(['Windows', (d.os.name || '') + (d.os.build ? ' · ' + d.os.build : '') + (d.os.admin ? ' · rendszergazda' : '')]);
      if (d.job) facts.push(['Munka', d.job.client + (d.job.computer ? ' · ' + d.job.computer : '') + (d.job.started ? ' · ' + since(d.job.started) : '')]);
      else facts.push(['Munka', 'nincs nyitott munka']);
      if (d.playbook && !d.playbook.closed) { var c = pbCounts(d.playbook), tt = d.playbook.title; facts.push(['Forgatókönyv', ((tt && (tt.hu || tt)) || d.playbook.pb) + ' · ' + c.done + '/' + c.total]); }
      if (d.progress && d.progress.running) facts.push(['Telepítés', d.progress.done + '/' + d.progress.total + (d.progress.current ? ' · ' + d.progress.current.id + ' · ' + d.progress.current.phase : '')]);
      if (d.task && d.task.phase === 'running') facts.push(['Feladat', d.task.action + ' · ' + (d.task.msg || 'fut')]);
      facts.push(['Kit', (d.version ? 'ServiceKit ' + d.version + ' · ' : '') + (d.kit || '')]);
    }
    $('facts').innerHTML = facts.map(function (f) { return '<dt>' + esc(f[0]) + '</dt><dd title="' + esc(f[1]) + '">' + esc(f[1]) + '</dd>'; }).join('');
    $('facts').hidden = !facts.length;

    var blk = d ? blockers(d).filter(function (b) { return b.level === 'block' || b.level === 'warn' || b.level === 'info'; }) : [];
    var LV = { block: 'blokkol', warn: 'figyelem', info: 'infó' };
    $('blk').innerHTML = blk.map(function (b) {
      var badge = b.level === 'block' ? 'blocked' : b.level === 'warn' ? 'warn' : 'idle';
      return '<li data-level="' + esc(b.level) + '"><span class="lv" data-badge="' + badge + '">' + esc(LV[b.level] || b.level) + (BLK_CODE[b.id] ? ' · ' + esc(BLK_CODE[b.id]) : '') + '</span><span>' + esc(b.hu) + '</span></li>';
    }).join('');
    Array.prototype.forEach.call($('blk').querySelectorAll('.lv'), function (el) { el.insertBefore(VK.hexnav.badge(el.getAttribute('data-badge'), 14), el.firstChild); el.firstChild.style.marginRight = '6px'; });
    $('blk').hidden = !blk.length;

    var off = $('stOffline');
    if (!d) { off.hidden = false; off.textContent = SERVER ? 'Kapcsolódás a kit szerveréhez… Ha nem jön létre, a START.cmd ablaka bezárult.' : 'Szerver nélkül (file://) fut: élő állapot nincs. Indítsd a kitet a START.cmd-vel, akkor itt élő értékek jelennek meg. A modulok klasszikus nézetei útmutatóként így is nyithatók.'; }
    else off.hidden = true;
    $('stAge').textContent = L.at ? 'frissítve ' + hhmm(L.at) : '';
  }

  function renderTop() {
    var d = L.live ? L.data : null, link = $('link');
    var st = d ? ['ok', 'élő'] : SERVER ? (L.fails >= 2 ? ['fail', 'a szerver nem válaszol'] : ['unavail', 'kapcsolódás…']) : ['unavail', 'szerver nélkül (file://)'];
    link.textContent = ''; link.appendChild(VK.hexnav.badge(st[0], 14)); link.appendChild(doc.createTextNode(st[1]));
    $('metaPc').textContent = d && d.computer ? d.computer : '';
    $('metaKit').textContent = d && d.version ? 'ServiceKit ' + d.version : '';
    $('metaClock').textContent = hhmm(new Date());
  }

  var timer = null;
  function poll() {
    if (!SERVER) return;
    clearTimeout(timer);
    var ctl = window.AbortController ? new AbortController() : null, to = setTimeout(function () { if (ctl) ctl.abort(); }, 8000);
    fetch('/api/state', { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json().then(function (j) { if (r.status !== 200 || !j || j.ok === false) throw new Error((j && j.error) || 'http-' + r.status); return j; }); })
      .then(function (d) {
        L.fails = 0; L.live = true; L.data = d; L.at = new Date();
        // another window saved a theme and nothing is pending here: follow it
        if (d.theme && !T.readOnly && TP.serialize(T.cur) === T.saved) { var s = TP.serialize(TP.normalize(d.theme)); if (s !== T.saved) adoptStored(d.theme, 'server'); }
      })
      .catch(function () { L.fails++; if (L.fails >= 2) L.live = false; })
      .then(function () { clearTimeout(to); renderAll(); timer = setTimeout(poll, L.live ? 1500 : 4000); });
  }
  function renderAll() { renderTop(); renderStation(); refreshNav(); }

  // ================================================================ start
  applyTheme();
  $('legend').appendChild(VK.hexnav.legend());
  $('toClassic').href = SERVER ? '/classic' : 'index.html';
  nav = VK.hexnav.mount($('comb'), {
    label: 'Modulok', cells: buildCells(), layout: 'auto', globalKeys: true,
    onOpen: onOpen,
    onFocus: function (c) { focusId = c.id; status('› ' + esc(c.label) + (c.key ? ' <span class="muted">(' + c.key + ')</span>' : '') + ' · ' + esc(VK.hexnav.STATE_HU[c.state] || c.state) + (c.why ? ' · ' + esc(c.why) : '')); }
  });
  navSig = JSON.stringify(buildCells());
  doc.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    var t = e.target;   // Esc inside a field cancels the edit there (as the design page), it never closes the panel
    if (t && t.closest && t.closest('input, select, textarea, [contenteditable="true"]')) return;
    home(true);
  });
  renderAll();
  loadTheme();
  if (SERVER) poll(); else setInterval(renderTop, 30000);
})();
