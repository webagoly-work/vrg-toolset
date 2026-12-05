// cockpit.js — Kokpit (PromptHarness): the control board that dresses a prompt. The standalone page and the VRG Asztal's Vezérlő
// (section 2) mount the same code.
//   VRGCockpit.mount(root, { store:{ load()→ws|null, save(ws) }, lists?:async()→{ agents:[{name,desc}], skills:[{name,desc}] },
//                            toController?(text, flags), onClose?(),
//                            analyze?:async(text)→gate reply, env?:async()→kokpit.env reply }) → { unmount(), workspace() }
// The Path view (WP-68, pathview.js + path.js) is switched on in the top bar ("Útvonal"; ws.ui.path, off by default) and drawn as a band
// under the board (ws.ui.dir 'h') or a column at its right edge ('v'). analyze / env feed its Előszűrő, folder, hook and permission
// stations; without them (the standalone page) those stations are drawn "nem ismert".
// Layout: the top bar (level Alap / Haladó / Pro, target, templates, save, bookmark, import / export) · left: the prompt boxes
// (the first one, then any "+ Következő prompt": közbeszúrt = sent soon after the first, utóprompt = sent when the first has run its
// course); clicking a box makes it the target of every switch · middle: the board (Általános: permissions, rules, guidelines; the
// attachments right under them; then the categories step by step towards the pro ones) · right: conflicts with their fixes and the
// finished, editable prompt with Másolás / Letöltés / Mappába (a folder picked once, remembered on this computer) / Vezérlőbe.
// The board's view (ws.ui.board): 'panel' = the Műszerfal, every section an instrument module from instruments.js (window.VRGKokpitInst),
// 'list' = the plain grid (also whenever instruments.js is not loaded). The Súgó (ws.ui.help, on by default) shows the welcome strip and
// the guide boxes (.kp-tip); with it off, a module's own "i" opens its box.
(function () {
  'use strict';
  const W = window;
  const E = W.VRGHarness, C = W.VRGHarnessCatalog, I = W.VRGKokpitInst;   // I: the instrument panel (instruments.js), optional
  const PATH_MS = 600;
  if (!E || !C) return;
  const LEVELS = [['alap', 'Alap'], ['halado', 'Haladó'], ['pro', 'Pro']];
  const RANK = { alap: 0, halado: 1, pro: 2 };
  const TARGETS = [['desktop', 'Asztali app / CLI', 'Claude Code ezen a gépen: útvonalak, ügynökök, skillek működnek'],
    ['remote', 'Telefon / távoli', 'Távoli (Remote Control) munkamenet: ezen a gépen fut, de rövidebb a jobb'],
    ['web', 'Böngésző (claude.ai)', 'Nincs fájlrendszer: a fájlokat kézzel kell feltölteni, ügynök és helyi skill nincs']];
  const KIND_HU = { main: 'Első prompt', mid: 'Közbeszúrt', post: 'Utóprompt' };
  const KIND_HINT = { main: 'Ezzel indul a munkamenet.', mid: 'Röviddel az első után küldd, amíg az még fut (Ctrl+Enter a munkamenetben).', post: 'Akkor küldd, amikor az első lefutott.' };

  const h = (tag, attrs, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'text') e.textContent = v; else e.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
    return e;
  };

  // ---------------------------------------------------------------- the remembered folder (File System Access + IndexedDB)
  const DB = 'vrg-kokpit', ST = 'h';
  function idb(mode, fn) {
    return new Promise((res, rej) => {
      if (!W.indexedDB) return rej(new Error('no idb'));
      const rq = indexedDB.open(DB, 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore(ST);
      rq.onerror = () => rej(rq.error);
      rq.onsuccess = () => { const tx = rq.result.transaction(ST, mode); const r = fn(tx.objectStore(ST)); tx.oncomplete = () => res(r && r.result); tx.onerror = () => rej(tx.error); };
    });
  }
  async function folder(pickNew) {
    let dir = null;
    if (!pickNew) { try { dir = await idb('readonly', s => s.get('dir')); } catch (e) {} }
    if (dir && dir.queryPermission) {
      let perm = await dir.queryPermission({ mode: 'readwrite' });
      if (perm !== 'granted') perm = await dir.requestPermission({ mode: 'readwrite' });
      if (perm === 'granted') return dir;
    }
    if (!W.showDirectoryPicker) return null;
    dir = await W.showDirectoryPicker({ id: 'vrg-kokpit', mode: 'readwrite' });
    try { await idb('readwrite', s => s.put(dir, 'dir')); } catch (e) {}
    return dir;
  }
  const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()); };
  function download(name, text) { const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' })), download: name }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }

  function mount(root, opts = {}) {
    const store = opts.store || { load: () => null, save: () => {} };
    let ws = E.readWorkspace(store.load()) || E.workspace();
    let lists = { agents: [], skills: [] }, manual = new Map(), saveTimer = 0, toast = '';
    let gate = null, gateFor = '', gateTimer = 0, env = null, envAsked = false;   // the Path view's outside sources (Vezérlő only)
    let pathNote = null;                                                            // the one-line explanation of the last clicked station
    const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => { try { store.save(ws); } catch (e) {} }, 300); };
    const cur = () => ws.prompts[ws.active];
    const setPick = pick => { cur().pick = E.clean(pick); manual.delete(ws.active); save(); drawBoard(); drawSide(); drawPrompts(true); };

    root.innerHTML = '';
    root.classList.add('kp-root');
    const bar = h('header', { class: 'kp-bar' }), cols = h('div', { class: 'kp-cols' });
    const left = h('aside', { class: 'kp-prompts' }), board = h('main', { class: 'kp-board' }), side = h('aside', { class: 'kp-side' });
    const pathBox = h('section', { class: 'kp-path', 'aria-label': 'Útvonal' });
    const welcome = h('section', { class: 'kp-welcome', 'aria-label': 'Első lépések' });
    cols.append(left, board, side);
    root.append(bar, welcome, cols);
    const openInfo = new Set();                                             // modules whose own info box is open while the Súgó is off
    const panel = () => !!I && ws.ui.board !== 'list';
    // a guide box: shown while the Súgó is on (and a module's own one also when its "i" is open)
    const tip = (...kids) => h('div', { class: 'kp-tip' }, h('b', { class: 'kp-tip-i', 'aria-hidden': 'true' }, 'i'), h('div', null, ...kids));
    function setHelp(on) { ws.ui.help = !!on; save(); drawAll(); }
    function drawWelcome() {
      root.dataset.help = ws.ui.help ? '1' : '';
      if (!ws.ui.help) { welcome.replaceChildren(); welcome.hidden = true; return; }
      welcome.hidden = false;
      const step = (n, title, text) => h('li', null, h('b', { class: 'kp-wn' }, I ? I.digits(n) : n), h('div', null, h('b', null, title), h('span', null, text)));
      const led = (cls, text) => h('span', { class: 'kp-lg' }, h('i', { class: 'kp-lg-sw ' + cls }), text);
      welcome.replaceChildren(
        h('ol', { class: 'kp-steps' },
          step('1', 'Írd be a kérésed', 'bal oszlop: a prompt dobozába. Több prompt is lehet egymás után.'),
          step('2', 'Állítsd be a műszereket', 'középen: minden modul egy kategória, saját kezelővel és élő kijelzővel.'),
          step('3', 'Vidd tovább a kész promptot', 'jobb oszlop: ütközések, a kész szöveg, Másolás / Letöltés.')),
        h('div', { class: 'kp-legend-box' }, h('b', null, 'Jelek'),
          led('on', 'bekapcsolva'), led('auto', 'egy másik miatt be'), led('warn', 'ütközik'), led('blocked', 'tiltva (kattintva cserél)'),
          h('span', { class: 'kp-lg' }, h('b', { class: 'kp-tip-i' }, 'i'), 'modul súgója')),
        h('button', { type: 'button', class: 'kp-btn', title: 'A súgódobozok elrejtése; a felső „i Súgó” gomb visszahozza', onclick: () => setHelp(false) }, 'Értem, elrejtem'));
    }

    // ------------------------------------------------------------ top bar
    function drawBar() {
      bar.replaceChildren(
        h('b', { class: 'kp-logo' }, 'KOKPIT'), h('span', { class: 'kp-sub' }, 'promptfelöltöztető'),
        seg('level', LEVELS.map(([v, t]) => [v, t, 'A ' + t + ' szintig látszanak a szakaszok']), ws.level, v => { ws.level = v; save(); drawBoard(); drawBar(); }),
        seg('target', TARGETS, ws.target, v => { ws.target = v; manual.clear(); save(); drawBar(); drawSide(); }),
        I ? seg('board', [['panel', 'Műszerfal', 'Minden kategória a saját műszerével és élő kijelzőjével'], ['list', 'Lista', 'Az egyszerű gombrács, minden kategória egyformán']], panel() ? 'panel' : 'list',
          v => { ws.ui.board = v; save(); drawBar(); drawBoard(); }) : '',
        pathToggle(),
        h('button', { type: 'button', class: 'kp-help' + (ws.ui.help ? ' on' : ''), 'data-role': 'help', 'aria-pressed': ws.ui.help ? 'true' : 'false',
          title: ws.ui.help ? 'Súgódobozok elrejtése (a modulok „i” gombja továbbra is megnyitja a magáét)' : 'Súgódobozok mutatása: mit hol találsz, mire való egy modul',
          onclick: () => setHelp(!ws.ui.help) }, h('b', null, 'i'), 'Súgó'),
        h('span', { class: 'kp-gap' }),
        presetMenu(),
        h('button', { type: 'button', class: 'kp-btn', title: 'A mostani kapcsolókat saját sablonként menti', onclick: savePreset }, '☆ Mentés sablonként'),
        h('button', { type: 'button', class: 'kp-btn', title: 'Könyvjelzőzhető link a mostani kapcsolókkal', onclick: bookmark }, '🔗 Link'),
        h('button', { type: 'button', class: 'kp-btn', title: 'Sablonok és munkalap fájlba / fájlból', onclick: e => ioMenu(e.currentTarget) }, '⇅'),
        opts.onClose ? h('button', { type: 'button', class: 'kp-btn kp-close', title: 'Bezárás (Esc)', onclick: () => opts.onClose() }, '✕') : '');   // not null: replaceChildren writes it as text
    }
    // the Path view switch, and its direction once it is on
    function pathToggle() {
      const box = h('div', { class: 'kp-seg', 'data-role': 'path' },
        h('button', { type: 'button', class: ws.ui.path ? 'on' : '', title: 'Útvonal: a prompt állapota és az útja a Claude munkamenetig, minden állomással', onclick: () => { ws.ui.path = !ws.ui.path; save(); drawBar(); drawPath(); } }, 'Útvonal'));
      if (ws.ui.path) box.append(h('button', { type: 'button', class: 'kp-dir', 'data-role': 'path-dir', title: ws.ui.dir === 'h' ? 'Függőlegesre: a tábla jobb széle mentén' : 'Vízszintesre: a tábla alatt', onclick: () => { ws.ui.dir = ws.ui.dir === 'h' ? 'v' : 'h'; save(); drawBar(); drawPath(); } }, ws.ui.dir === 'h' ? '⇅' : '⇆'));
      return box;
    }
    function seg(role, items, value, fn) {
      const box = h('div', { class: 'kp-seg', 'data-role': role });
      for (const [v, t, title] of items) box.append(h('button', { type: 'button', class: v === value ? 'on' : '', title, onclick: () => fn(v) }, t));
      return box;
    }
    function presetMenu() {
      const s = h('select', { class: 'kp-select', title: 'Sablonok: gyakori kombinációk és a saját mentéseid', onchange: () => {
        const id = s.value; s.value = '';
        const p = C.PRESETS.find(x => x.id === id) || ws.presets.find(x => x.id === id);
        if (p) { setPick(p.pick); flash('Sablon betöltve: ' + p.hu); }
      } }, h('option', { value: '' }, 'Sablonok…'));
      const g1 = h('optgroup', { label: 'Gyakori' }); for (const p of C.PRESETS.filter(x => !x.term)) g1.append(h('option', { value: p.id, title: p.hint }, p.hu));
      s.append(g1);
      // the terminal family (launcher/terminals): one template per terminal type, marked with its colour
      const gt = h('optgroup', { label: 'Terminál-típusok' });
      for (const p of C.PRESETS.filter(x => x.term)) gt.append(h('option', { value: p.id, title: p.hint, style: 'color:' + p.color }, '■ ' + p.hu));
      if (gt.children.length) s.append(gt);
      if (ws.presets.length) { const g2 = h('optgroup', { label: 'Saját' }); for (const p of ws.presets) g2.append(h('option', { value: p.id }, '★ ' + p.hu)); s.append(g2); }
      return s;
    }
    // a template name asked inline (Electron has no window.prompt)
    function savePreset(e) {
      const anchor = e && e.currentTarget;
      const inp = h('input', { class: 'kp-input', placeholder: 'A sablon neve', maxlength: 60 });
      const ok = () => { const name = inp.value.trim(); if (!name) return; ws.presets = [E.preset(name, cur().pick), ...ws.presets].slice(0, 40); save(); close(); drawBar(); flash('Elmentve: ' + name); };
      const menu = h('div', { class: 'kp-menu kp-ask' }, inp, h('button', { type: 'button', onclick: ok }, 'Mentés'));
      inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') ok(); if (ev.key === 'Escape') { ev.preventDefault(); close(); } });
      const close = () => { menu.remove(); document.removeEventListener('pointerdown', out, true); };
      const out = ev => { if (!menu.contains(ev.target)) close(); };
      root.append(menu);
      if (anchor) { const a = anchor.getBoundingClientRect(), r = root.getBoundingClientRect(); menu.style.top = (a.bottom - r.top + 4) + 'px'; menu.style.left = Math.max(4, a.left - r.left) + 'px'; }
      setTimeout(() => { document.addEventListener('pointerdown', out, true); inp.focus(); }, 0);
    }
    function bookmark() {
      const url = location.href.split('#')[0] + '#k=' + E.encode(cur().pick);
      copy(url).then(ok => flash(ok ? 'A link a vágólapon: tedd könyvjelzőbe.' : url));
      if (location.protocol.startsWith('http')) history.replaceState(null, '', url);
    }
    function ioMenu(anchor) {
      const menu = h('div', { class: 'kp-menu' },
        h('button', { type: 'button', onclick: () => { download('kokpit-sablonok-' + stamp() + '.json', JSON.stringify({ format: 'vrg-harness-presets', version: 1, presets: ws.presets }, null, 2)); close(); } }, 'Saját sablonok mentése fájlba'),
        h('button', { type: 'button', onclick: () => { download('kokpit-munkalap-' + stamp() + '.json', JSON.stringify(ws, null, 2)); close(); } }, 'Az egész munkalap mentése fájlba'),
        h('button', { type: 'button', onclick: () => { file.click(); } }, 'Betöltés fájlból (sablonok vagy munkalap)'),
        h('button', { type: 'button', title: 'A kész prompt driver-feladatsablonként (tools/driver): a {{…}} helyőrzőket a driver tölti ki futásonként', onclick: () => {
          const d = E.driverTask(cur(), { target: ws.target, text: manual.get(ws.active) });
          download('task-' + stamp() + '.md', d.text); close();
          flash(d.placeholders.length ? 'Driver-sablon letöltve; helyőrzők: ' + d.placeholders.join(', ') : 'Driver-sablon letöltve. Tipp: a kérésbe írt {{PART_ID}}, {{PATHS}} helyére a driver futásonként mást ír.');
        } }, 'Driver-feladatsablon letöltése (.md)'));
      const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => {
        const f = file.files[0]; if (!f) return;
        let j; try { j = JSON.parse(await f.text()); } catch (e) { flash('Ez nem JSON fájl.'); return close(); }
        if (j && j.format === 'vrg-harness-presets' && j.version === 1) { const add = (j.presets || []).map(E.readPreset).filter(Boolean); ws.presets = [...add, ...ws.presets].slice(0, 40); flash(add.length + ' sablon betöltve.'); }
        else if (E.readWorkspace(j)) { const keep = ws.presets; ws = E.readWorkspace(j); ws.presets = [...ws.presets, ...keep].slice(0, 40); manual.clear(); flash('Munkalap betöltve.'); }
        else if (E.readPreset(j)) { ws.presets = [E.readPreset(j), ...ws.presets].slice(0, 40); flash('Sablon betöltve.'); }
        else flash('Ismeretlen fájlformátum: nem töltöttem be.');
        save(); drawAll(); close();
      } });
      menu.append(file);
      const close = () => { menu.remove(); document.removeEventListener('pointerdown', out, true); };
      const out = e => { if (!menu.contains(e.target)) close(); };
      root.append(menu);
      const a = anchor.getBoundingClientRect(), r = root.getBoundingClientRect();
      menu.style.top = (a.bottom - r.top + 4) + 'px'; menu.style.right = Math.max(4, r.right - a.right) + 'px';
      setTimeout(() => document.addEventListener('pointerdown', out, true), 0);
    }

    // ------------------------------------------------------------ left: the prompt boxes (the active one is the target)
    function drawPrompts(summaryOnly) {
      if (summaryOnly) { left.querySelectorAll('.kp-pcard').forEach((c, i) => { const s = c.querySelector('.kp-psum'); if (s) s.textContent = summary(i); }); return; }
      left.replaceChildren(h('h3', { class: 'kp-h' }, 'Promptok'),
        tip(h('p', null, 'Ide írod, mit kérsz. A középső műszerek szövege e köré kerül.'),
          h('p', null, 'A kiemelt doboz a cél: a kapcsolók arra hatnak. „＋ Közbeszúrt” = az első futása közben küldöd, „＋ Utóprompt” = amikor az első végzett.')));
      ws.prompts.forEach((pr, i) => {
        const ta = h('textarea', { class: 'kp-ptext', rows: i === 0 ? 7 : 4, placeholder: i === 0 ? 'Írd ide a kérésedet. A kapcsolók szövege köré kerül.' : 'A következő prompt szövege…' });
        ta.value = pr.text;
        ta.addEventListener('input', () => { pr.text = ta.value; manual.delete(i); save(); drawSide(); });
        ta.addEventListener('focus', () => activate(i));
        const card = h('section', { class: 'kp-pcard' + (i === ws.active ? ' on' : ''), 'data-kind': pr.kind, onclick: e => { if (!e.target.closest('button,select')) activate(i); } },
          h('header', null,
            h('b', null, (i + 1) + '. ' + KIND_HU[pr.kind]),
            i > 0 ? h('select', { class: 'kp-select kp-mini', title: 'Mikor menjen', onchange: e => { pr.kind = e.target.value; save(); drawPrompts(); drawSide(); } },
              ...['mid', 'post'].map(k => h('option', { value: k, selected: pr.kind === k }, KIND_HU[k]))) : null,
            i > 0 ? h('button', { type: 'button', class: 'kp-x', title: 'Törlés', onclick: () => { ws.prompts.splice(i, 1); ws.active = Math.min(ws.active, ws.prompts.length - 1); manual.clear(); save(); drawAll(); } }, '✕') : null),
          h('p', { class: 'kp-hint' }, KIND_HINT[pr.kind]), ta, h('p', { class: 'kp-psum' }, summary(i)));
        left.append(card);
      });
      if (ws.prompts.length < 8) left.append(h('div', { class: 'kp-add' },
        h('button', { type: 'button', class: 'kp-btn', title: KIND_HINT.mid, onclick: () => addPrompt('mid') }, '＋ Közbeszúrt prompt'),
        h('button', { type: 'button', class: 'kp-btn', title: KIND_HINT.post, onclick: () => addPrompt('post') }, '＋ Utóprompt')));
    }
    function summary(i) {
      const pr = ws.prompts[i], n = E.closure(pr.pick).on.size, w = E.check(pr.pick).warnings.length;
      const att = Object.values(pr.attach || {}).reduce((a, x) => a + (Array.isArray(x) ? x.length : 0), 0);
      return n + ' kapcsoló' + (att ? ' · ' + att + ' csatolmány' : '') + (w ? ' · ⚠ ' + w : '') + (i === ws.active ? ' · ← ide hatnak a gombok' : '');
    }
    function addPrompt(kind) {
      const base = cur().pick;
      ws.prompts.push(E.cleanPrompt({ kind, pick: { on: base.on.filter(id => /^(perm|rule|guide)\./.test(id)) } }, ws.prompts.length));   // the general switches carry over
      ws.active = ws.prompts.length - 1;
      save(); drawPrompts(); drawBoard(); drawSide();
      const boxes = left.querySelectorAll('.kp-ptext'); if (boxes.length) boxes[boxes.length - 1].focus();
    }
    function activate(i) { if (ws.active === i) return; ws.active = i; save(); left.querySelectorAll('.kp-pcard').forEach((c, j) => c.classList.toggle('on', j === i)); drawPrompts(true); drawBoard(); drawSide(); }

    // ------------------------------------------------------------ middle: the board
    function drawBoard() {
      const scroll = board.scrollTop;
      const pr = cur(), chk = E.check(pr.pick), on = E.closure(pr.pick).on;
      board.replaceChildren();
      board.dataset.view = panel() ? 'panel' : 'list';
      if (panel()) { drawRack(pr, chk, on); board.scrollTop = scroll; return; }
      board.append(h('h3', { class: 'kp-h' }, 'Általános'));
      for (const s of C.SECTIONS.filter(s => s.group === 'general')) board.append(section(s, pr, chk, on));
      board.append(attachPanel(pr));
      board.append(h('h3', { class: 'kp-h' }, 'Kategóriák · lépésről lépésre'));
      for (const s of C.SECTIONS.filter(s => s.group === 'flow')) {
        if (RANK[s.level] > RANK[ws.level]) { board.append(h('div', { class: 'kp-locked', title: 'Válts magasabb szintre a bekapcsolásához' }, s.step + '. ' + s.hu + ' · ' + (s.level === 'pro' ? 'Pro' : 'Haladó') + ' szinten')); continue; }
        board.append(section(s, pr, chk, on));
      }
      board.scrollTop = scroll;
    }
    function section(s, pr, chk, on) {
      const box = h('section', { class: 'kp-sec', 'data-sec': s.id, 'data-level': s.level });
      const head = h('header', null, h('b', null, (s.step ? s.step + '. ' : '') + s.hu), h('span', { class: 'kp-intro' }, s.intro));
      if (ws.level === 'pro') {
        const sel = h('select', { class: 'kp-select kp-mini', title: 'Hová kerüljön a prompton belül', onchange: e => { pr.slots = { ...(pr.slots || {}), [s.id]: e.target.value }; if (e.target.value === s.slot) delete pr.slots[s.id]; manual.delete(ws.active); save(); drawSide(); } });
        for (const k of E.SLOT_ORDER) sel.append(h('option', { value: k, selected: ((pr.slots || {})[s.id] || s.slot) === k, title: C.SLOTS[k] }, { head: 'Legelöl', pre: 'Kérés előtt', mid: 'Kérés közepén', post: 'Kérés után', tail: 'Legvégén' }[k]));
        head.append(sel);
      }
      box.append(head);
      const grid = h('div', { class: 'kp-grid' });
      for (const o of s.options) {
        if (o.type === 'slider') {
          const v = E.sliderAt(pr.pick, o.id), out = h('output', null, o.steps[v].hu);
          const r = h('input', { type: 'range', min: 0, max: o.steps.length - 1, step: 1, value: v, title: o.hint });
          r.addEventListener('input', () => { out.textContent = o.steps[r.value].hu; });
          r.addEventListener('change', () => setPick(E.slide(pr.pick, o.id, Number(r.value))));
          grid.append(h('label', { class: 'kp-slider', 'data-opt': o.id }, h('span', null, o.hu), r, out));
          continue;
        }
        const st = optState(o, pr, chk, on);
        const b = h('button', { type: 'button', class: 'kp-opt' + (st.on ? ' on' : '') + (st.auto ? ' auto' : '') + (st.blocked ? ' blocked' : '') + (st.warn ? ' warn' : ''), 'data-opt': o.id, 'data-kind': s.kind,
          title: st.title, onclick: () => setPick(E.toggle(pr.pick, o.id)) }, h('i', { class: 'kp-led' }), h('span', null, o.hu));
        grid.append(b);
      }
      box.append(grid);
      customLines(box, s, pr);
      return box;
    }
    // one switch's state, the same for the list and the instruments
    function optState(o, pr, chk, on) {
      const isOn = on.has(o.id), auto = isOn && !(pr.pick.on.includes(o.id) || Object.values(pr.pick.single).includes(o.id));
      const blk = chk.blocked[o.id], warn = chk.warnings.some(w => w.ids.includes(o.id));
      return { on: isOn, auto, blocked: !!blk, warn,
        title: (blk ? '⛔ ' + blk.why + '\n\n' : auto ? '↳ Egy másik kapcsoló miatt bekapcsolva.\n\n' : '') + o.hint + '\n\nEzt írja be: ' + o.text };
    }
    // a section's own lines ("＋ Saját sor") under its switches
    function customLines(box, s, pr, compact) {
      for (const [k, t] of (pr.pick.custom[s.id] || []).entries()) box.append(h('p', { class: 'kp-custom' }, '✎ ' + t, h('button', { type: 'button', class: 'kp-x', title: 'Törlés', onclick: () => { const p = E.clean(pr.pick); p.custom[s.id].splice(k, 1); setPick(p); } }, '✕')));
      const inp = h('input', { class: 'kp-input' + (compact ? ' kp-input-mini' : ''), placeholder: compact ? '✎ Saját sor (Enter)…' : '＋ Saját sor ide (Enter)…', maxlength: 600, title: 'Saját sor ebbe a kategóriába: Enterrel kerül be' });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter' && inp.value.trim()) { setPick(E.addCustom(pr.pick, s.id, inp.value)); } });
      box.append(inp);
    }

    // ------------------------------------------------------------ middle, Műszerfal: every section a module with its own instrument (instruments.js)
    const LEVEL_HU = { alap: 'Alap', halado: 'Haladó', pro: 'Pro' };
    function drawRack(pr, chk, on) {
      const ctx = { h, pr, st: o => optState(o, pr, chk, on), toggle: o => setPick(E.toggle(pr.pick, o.id)), val: o => E.sliderAt(pr.pick, o.id),
        slide: (o, v) => setPick(E.slide(pr.pick, o.id, Number(v))) };
      board.append(tip(h('p', null, 'A műszerfal: minden modul egy kategória, saját kezelővel. A fejlécben élő kijelző mutatja az állapotát, a kis „i” elmondja, mire való.'),
        h('p', null, 'Fent az általános keretek (engedélyek, szabályok, irányelvek, csatolmányok), lent a lépések az első kérdéstől a profi beállításokig.')));
      const gen = h('div', { class: 'kp-rack', 'data-rack': 'general' });
      for (const s of C.SECTIONS.filter(s => s.group === 'general')) gen.append(module(s, pr, ctx));
      gen.append(attachPanel(pr, ctx));
      const flow = h('div', { class: 'kp-rack', 'data-rack': 'flow' });
      for (const s of C.SECTIONS.filter(s => s.group === 'flow')) flow.append(RANK[s.level] > RANK[ws.level] ? sealed(s) : module(s, pr, ctx));
      board.append(h('h3', { class: 'kp-h' }, 'Általános keretek'), gen, h('h3', { class: 'kp-h' }, 'Kategóriák · lépésről lépésre'), flow);
    }
    function modHead(s, box, pr, readout, title) {
      const open = openInfo.has(s.id);
      const ib = h('button', { type: 'button', class: 'kp-i' + (open ? ' on' : ''), 'aria-expanded': open ? 'true' : 'false', title: 'Mire való ez a modul, és hogyan kezeld?',
        onclick: () => { if (openInfo.has(s.id)) openInfo.delete(s.id); else openInfo.add(s.id); const o = openInfo.has(s.id); box.classList.toggle('info-open', o); ib.classList.toggle('on', o); ib.setAttribute('aria-expanded', o ? 'true' : 'false'); } }, 'i');
      const head = h('header', { class: 'kp-mod-head' },
        h('span', { class: 'kp-mod-step', title: s.step ? s.step + '. lépés' : 'Általános keret' }, s.step ? I.digits(String(s.step).padStart(2, '0')) : I.glyph('control', 'var(--kp-hue)', '··')),
        h('b', { class: 'kp-mod-title' }, title || s.hu), ib);
      if (ws.level === 'pro' && s.options) head.append(slotSelect(s, pr));
      if (readout) head.append(readout);
      box.classList.toggle('info-open', open);
      return head;
    }
    function slotSelect(s, pr) {
      const sel = h('select', { class: 'kp-select kp-mini', title: 'Hová kerüljön a prompton belül', onchange: e => { pr.slots = { ...(pr.slots || {}), [s.id]: e.target.value }; if (e.target.value === s.slot) delete pr.slots[s.id]; manual.delete(ws.active); save(); drawSide(); drawBoard(); } });
      for (const k of E.SLOT_ORDER) sel.append(h('option', { value: k, selected: ((pr.slots || {})[s.id] || s.slot) === k, title: C.SLOTS[k] }, { head: 'Legelöl', pre: 'Kérés előtt', mid: 'Kérés közepén', post: 'Kérés után', tail: 'Legvégén' }[k]));
      return sel;
    }
    function module(s, pr, ctx) {
      const box = h('section', { class: 'kp-sec kp-mod', 'data-sec': s.id, 'data-level': s.level, 'data-kind': s.kind, 'data-inst': I.INST[s.id] || 'grid', 'data-hue': I.HUE[s.id] || 'plan' });
      const slot = (pr.slots || {})[s.id] || s.slot;
      box.append(modHead(s, box, pr, I.readout(s, ctx)),
        tip(h('p', null, s.intro), I.HOW[s.id] ? h('p', null, h('b', null, 'Kezelés: '), I.HOW[s.id]) : null, h('p', { class: 'kp-tip-slot' }, h('b', null, 'A promptban: '), C.SLOTS[slot] || slot)),
        h('div', { class: 'kp-inst' }, I.body(s, ctx)));
      const own = h('div', { class: 'kp-own' });
      customLines(own, s, pr, true);
      box.append(own);
      return box;
    }
    // a section above the chosen level: a sealed hatch that says which level opens it
    function sealed(s) {
      return h('div', { class: 'kp-locked kp-sealed', 'data-locked': s.id, 'data-hue': I.HUE[s.id] || 'plan', 'data-inst': I.INST[s.id] || 'grid', title: s.intro },
        h('span', { class: 'kp-sealed-ic' }, I.glyph('vault', 'var(--kp-hue)', '🔒')),
        h('span', { class: 'kp-sealed-t' }, h('b', null, String(s.step).padStart(2, '0') + ' · ' + s.hu), h('span', null, LEVEL_HU[s.level] + ' szinten nyílik')),
        h('button', { type: 'button', class: 'kp-btn', title: 'Szintváltás: ' + LEVEL_HU[s.level], onclick: () => { ws.level = s.level; save(); drawBar(); drawBoard(); } }, 'Feloldás · ' + LEVEL_HU[s.level]));
    }
    // the attachments, right under the general switches
    function attachPanel(pr, ctx) {
      const a = pr.attach;
      const INTRO = 'Fájlok, képek, linkek, ügynökök, skillek: a kérés első bekezdése után kerülnek be.';
      const box = ctx ? h('section', { class: 'kp-sec kp-att kp-mod', 'data-sec': 'att', 'data-inst': 'cargo', 'data-hue': I.HUE.att })
        : h('section', { class: 'kp-sec kp-att' }, h('header', null, h('b', null, 'Csatolmányok'), h('span', { class: 'kp-intro' }, INTRO)));
      if (ctx) {
        const sec = { id: 'att', hu: 'Csatolmányok', step: 0 };
        box.append(modHead(sec, box, pr, I.readout(sec, ctx)), tip(h('p', null, INTRO), h('p', null, h('b', null, 'Kezelés: '), I.HOW.att)));
        // the cargo bay: one compartment per kind, its count on LED digits; a click opens the matching input
        const bay = h('div', { class: 'kp-bay' });
        const KINDS = [['files', 'Fájl', () => pick.click()], ['media', 'Kép', () => pick.click()], ['links', 'Link', () => path.focus()],
          ['agents', 'Ügynök', () => agentSel.focus()], ['skills', 'Skill', () => skillSel.focus()], ['plugins', 'Plugin', () => { path.value = 'plugin:'; path.focus(); }]];
        for (const [k, t, go] of KINDS) bay.append(h('button', { type: 'button', class: 'kp-bin' + (a[k].length ? ' on' : ''), title: t + ' hozzáadása', onclick: () => go() },
          I.glyph(I.GLYPH['att.' + k], 'var(--kp-hue)', t), I.digits(a[k].length), h('span', { class: 'kp-cap' }, t)));
        box.append(bay);
        box.addEventListener('dragover', e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); box.classList.add('kp-drop'); } });
        box.addEventListener('dragleave', e => { if (!box.contains(e.relatedTarget)) box.classList.remove('kp-drop'); });
        box.addEventListener('drop', e => {
          e.preventDefault(); box.classList.remove('kp-drop');
          for (const f of (e.dataTransfer && e.dataTransfer.files) || []) (/^image\/|^video\//.test(f.type) ? a.media : a.files).push({ name: f.name, path: f.path || '' });
          changed();
        });
      }
      const chips = h('div', { class: 'kp-chips' });
      const chip = (txt, title, drop) => chips.append(h('span', { class: 'kp-chip', title }, txt, h('button', { type: 'button', class: 'kp-x', onclick: () => { drop(); manual.delete(ws.active); save(); drawBoard(); drawSide(); drawPrompts(true); } }, '✕')));
      a.files.forEach((f, i) => chip('📄 ' + f.name, f.path || 'nincs útvonal', () => a.files.splice(i, 1)));
      a.media.forEach((f, i) => chip('🖼 ' + f.name, f.path || '', () => a.media.splice(i, 1)));
      a.links.forEach((l, i) => chip('🔗 ' + l.url.replace(/^https?:\/\//, '').slice(0, 40), l.url, () => a.links.splice(i, 1)));
      a.agents.forEach((g, i) => chip('🤖 ' + g, 'ügynök', () => a.agents.splice(i, 1)));
      a.skills.forEach((g, i) => chip('⚙ ' + g, 'skill', () => a.skills.splice(i, 1)));
      a.plugins.forEach((g, i) => chip('🧩 ' + g, 'bővítmény', () => a.plugins.splice(i, 1)));
      const changed = () => { manual.delete(ws.active); save(); drawBoard(); drawSide(); drawPrompts(true); };
      const pick = h('input', { type: 'file', multiple: true, hidden: true, onchange: () => {
        for (const f of pick.files) (/^image\/|^video\//.test(f.type) ? a.media : a.files).push({ name: f.name, path: f.path || '' });   // a browser gives no path (Electron's File.path does where it still exists)
        changed();
      } });
      const path = h('input', { class: 'kp-input', placeholder: 'Útvonal, link (https://…) vagy plugin:név — Enter' });
      path.addEventListener('keydown', e => {
        if (e.key !== 'Enter' || !path.value.trim()) return;
        const v = path.value.trim();
        if (/^https?:\/\//i.test(v)) a.links.push({ url: v });
        else if (/^plugin:/i.test(v)) a.plugins.push(v.slice(7).trim());
        else { const name = v.split(/[\\/]/).filter(Boolean).pop() || v; (/\.(png|jpe?g|gif|webp|bmp|mp4|webm)$/i.test(v) ? a.media : a.files).push({ name, path: v }); }
        changed();
      });
      const agentSel = h('select', { class: 'kp-select', onchange: e => { if (e.target.value && !a.agents.includes(e.target.value)) { a.agents.push(e.target.value); changed(); } } }, h('option', { value: '' }, '＋ Ügynök (.md)…'), ...lists.agents.map(x => h('option', { value: x.name, title: x.desc }, x.name)));
      const skillSel = h('select', { class: 'kp-select', onchange: e => { if (e.target.value && !a.skills.includes(e.target.value)) { a.skills.push(e.target.value); changed(); } } }, h('option', { value: '' }, '＋ Skill…'), ...lists.skills.map(x => h('option', { value: x.name, title: x.desc }, x.name)));
      box.append(chips, h('div', { class: 'kp-row' }, h('button', { type: 'button', class: 'kp-btn', onclick: () => pick.click() }, '📎 Fájl / kép'), path, agentSel, skillSel, pick));
      return box;
    }

    // ------------------------------------------------------------ right: conflicts and the finished prompt
    function drawSide() {
      const pr = cur(), chk = E.check(pr.pick), a = E.assemble(pr, { target: ws.target });
      side.replaceChildren();
      side.append(h('h3', { class: 'kp-h' }, 'Ütközések'),
        tip(h('p', null, 'Itt jelzi, ha két kapcsoló egymás ellen dolgozik (⚠), vagy kizárja egymást (⛔); a „Helyette” gomb egy kattintással rendbe teszi.'),
          h('p', null, 'Lent a kész prompt: szabadon átírhatod; a „↺ Újra a kapcsolókból” visszaállítja.')));
      if (!chk.warnings.length) side.append(h('p', { class: 'kp-ok' }, '✓ Nincs ellentmondás a választott kapcsolók között.'));
      for (const w of chk.warnings) side.append(h('div', { class: 'kp-warn' + (w.hard ? ' hard' : '') }, h('p', null, (w.hard ? '⛔ ' : '⚠ ') + w.why),
        h('button', { type: 'button', class: 'kp-btn', onclick: () => setPick(E.applyFix(pr.pick, w.fix)) }, 'Helyette: ' + w.instead)));
      if (chk.added.length) side.append(h('p', { class: 'kp-hint' }, '↳ Automatikusan hozzáadva: ' + chk.added.map(x => E.label(x.id) + ' (' + E.label(x.because) + ')').join(', ')));
      side.append(h('h3', { class: 'kp-h' }, 'Kész prompt · ' + (ws.active + 1) + '. ' + KIND_HU[pr.kind]));
      const out = h('textarea', { class: 'kp-out', spellcheck: 'false' });
      out.value = manual.has(ws.active) ? manual.get(ws.active) : a.text;
      out.addEventListener('input', () => { manual.set(ws.active, out.value); re.hidden = false; });
      const re = h('button', { type: 'button', class: 'kp-btn', hidden: !manual.has(ws.active), title: 'A kézi szerkesztést eldobja, és a kapcsolókból újra összerakja', onclick: () => { manual.delete(ws.active); drawSide(); } }, '↺ Újra a kapcsolókból');
      const meta = h('p', { class: 'kp-hint' }, out.value.length + ' karakter' + (a.flags.model ? ' · modell: ' + a.flags.model + (ws.target === 'desktop' ? ' (parancssorban: --model ' + a.flags.model + ')' : '') : '') + ' · ' + (TARGETS.find(t => t[0] === ws.target) || [])[1]);
      const text = () => out.value;
      const all = () => ws.prompts.length > 1 ? E.exportAll(ws, { target: ws.target }) : text();
      side.append(out, meta, ...a.notes.map(n => h('p', { class: 'kp-note' }, 'ℹ ' + n)), h('div', { class: 'kp-row kp-actions' },
        h('button', { type: 'button', class: 'kp-btn kp-prime', onclick: async () => flash((await copy(text())) ? 'A prompt a vágólapon.' : 'A másolás nem sikerült: jelöld ki és Ctrl+C.') }, '⧉ Másolás'),
        ws.prompts.length > 1 ? h('button', { type: 'button', class: 'kp-btn', title: 'Az összes prompt egy szövegben, mikor-küldd jelöléssel', onclick: async () => flash((await copy(all())) ? 'Mind a ' + ws.prompts.length + ' prompt a vágólapon.' : 'A másolás nem sikerült.') }, '⧉ Mind') : null,
        h('button', { type: 'button', class: 'kp-btn', onclick: () => download('prompt-' + stamp() + '.md', all()) }, '⤓ Letöltés'),
        h('button', { type: 'button', class: 'kp-btn', title: 'Az egyszer kiválasztott mappába ment (ezen a gépen megjegyzi). Shift+kattintás: új mappa.', onclick: async e => {
          try { const dir = await folder(e.shiftKey); if (!dir) { download('prompt-' + stamp() + '.md', all()); return flash('Itt nincs mappaválasztó: letöltöttem.'); }
            const fh = await dir.getFileHandle('prompt-' + stamp() + '.md', { create: true }); const wr = await fh.createWritable(); await wr.write(all()); await wr.close(); flash('Elmentve ide: ' + dir.name); }
          catch (err) { if (err && err.name !== 'AbortError') flash('Nem sikerült menteni: ' + (err.message || err.name)); }
        } }, '🗀 Mappába'),
        opts.toController ? h('button', { type: 'button', class: 'kp-btn kp-prime', title: 'A Vezérlő szövegmezőjébe teszi (onnan az Előszűrőn át indul)', onclick: () => { opts.toController(text(), a.flags); flash('Átkerült a Vezérlőbe.'); } }, '→ Vezérlőbe') : null),
        h('p', { class: 'kp-hint' }, 'Később: Claude Code / cmd / PowerShell terminál ide beágyazva.'));
      if (toast) side.append(h('p', { class: 'kp-toast' }, toast));
      drawPath();
    }

    // ------------------------------------------------------------ the Path view (WP-68): cheap, redrawn on every change; no animation loop
    function drawPath() {
      const P = W.VRGHarnessPath, V = W.VRGPathView;
      if (!ws.ui.path || !P || !V) { pathBox.remove(); cols.dataset.path = ''; return; }
      const dir = ws.ui.dir === 'v' ? 'v' : 'h';
      cols.dataset.path = dir;
      if (dir === 'v') { if (pathBox.parentNode !== cols || pathBox.nextSibling !== side) cols.insertBefore(pathBox, side); }
      else if (pathBox.parentNode !== root || pathBox.previousSibling !== cols) cols.after(pathBox);
      V.render(pathBox, P.path(ws, gate, env), { dir, note: pathNote, onStation: clickStation, onHover: hl });
      askOutside();
    }
    // a station click: the one-line explanation, and the board scrolls to its section where it has one (nothing is switched)
    function clickStation(st) {
      const x = W.VRGHarnessPath.explain(st, ws);
      pathNote = pathNote && pathNote.id === x.id ? null : { id: x.id, text: x.text };
      drawPath();
      if (st.id === 'conflicts') side.scrollTo({ top: 0, behavior: 'smooth' });
      const box = x.section && board.querySelector('.kp-sec[data-sec="' + x.section + '"]');
      if (box) { box.scrollIntoView({ block: 'start', behavior: 'smooth' }); box.classList.add('kp-hl'); setTimeout(() => box.classList.remove('kp-hl'), 1200); }
    }
    // hover links: a station or strip segment lights the switches / sections that feed it; a switch lights its strip segment and stations
    function hl(o) {
      for (const e of root.querySelectorAll('.kp-hl')) e.classList.remove('kp-hl');
      if (!o) return;
      for (const id of o.opts || []) for (const e of board.querySelectorAll('.kp-opt[data-opt="' + id + '"]')) e.classList.add('kp-hl');
      for (const sid of o.sections || []) { const e = board.querySelector('.kp-sec[data-sec="' + sid + '"]'); if (e) e.classList.add('kp-hl'); }
    }
    board.addEventListener('mouseover', e => {
      if (!ws.ui.path) return;
      const opt = e.target.closest('.kp-opt, .kp-slider');
      for (const x of pathBox.querySelectorAll('.kp-hl')) x.classList.remove('kp-hl');
      if (!opt) return;
      const id = opt.dataset.opt, sec = opt.closest('.kp-sec');
      if (sec) for (const seg of pathBox.querySelectorAll('.kp-seg-part[data-sections]')) if (seg.dataset.sections.split(' ').includes(sec.dataset.sec)) seg.classList.add('kp-hl');
      const model = W.VRGHarnessPath && W.VRGHarnessPath.path(ws, gate, env);
      if (model) for (const st of model.stations) if (st.from.includes(id)) { const li = pathBox.querySelector('.kp-st[data-st="' + st.id + '"]'); if (li) li.classList.add('kp-hl'); }
    });
    board.addEventListener('mouseleave', () => { for (const x of pathBox.querySelectorAll('.kp-hl')) x.classList.remove('kp-hl'); });
    // the Előszűrő's verdict on the assembled prompt (debounced) and main's env (once): only where the host gives them
    function askOutside() {
      if (opts.env && !envAsked) { envAsked = true; Promise.resolve(opts.env()).then(r => { if (r && typeof r === 'object' && r.ok !== false) { env = r; drawPath(); } }).catch(() => {}); }
      if (!opts.analyze) return;
      const text = E.assemble(cur(), { target: ws.target }).text.slice(0, 8000);
      if (text === gateFor) return;
      clearTimeout(gateTimer);
      gateTimer = setTimeout(() => {
        gateFor = text;
        if (!text.trim()) { gate = null; drawPath(); return; }
        Promise.resolve(opts.analyze(text)).then(r => { if (gateFor === text) { gate = r || null; drawPath(); } }).catch(() => {});
      }, PATH_MS);
    }
    function flash(t) { toast = t; drawSide(); clearTimeout(flash.t); flash.t = setTimeout(() => { toast = ''; const x = side.querySelector('.kp-toast'); if (x) x.remove(); }, 4000); }
    async function copy(t) { try { await navigator.clipboard.writeText(t); return true; } catch (e) { try { const ta = h('textarea'); ta.value = t; document.body.append(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch (x) { return false; } } }

    function drawAll() { drawBar(); drawWelcome(); drawPrompts(); drawBoard(); drawSide(); }
    // a bookmark (#k=…) loads its switches into the active prompt
    const m = /#k=([A-Za-z0-9_-]+)/.exec(location.hash || '');
    if (m) { const p = E.decode(m[1]); if (p) cur().pick = p; }
    drawAll();
    if (opts.lists) Promise.resolve(opts.lists()).then(l => { if (l && Array.isArray(l.agents)) { lists = { agents: l.agents, skills: Array.isArray(l.skills) ? l.skills : [] }; drawBoard(); } }).catch(() => {});
    const onKey = e => { if (e.key === 'Escape' && opts.onClose && !e.defaultPrevented) opts.onClose(); };
    root.addEventListener('keydown', onKey);
    return { unmount() { clearTimeout(saveTimer); clearTimeout(gateTimer); try { store.save(ws); } catch (e) {} root.removeEventListener('keydown', onKey); root.replaceChildren(); root.classList.remove('kp-root'); }, workspace: () => ws };
  }

  W.VRGCockpit = { mount };
})();
