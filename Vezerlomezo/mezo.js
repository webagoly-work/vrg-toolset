// mezo.js — Vezérlőmező: the board. Four zones on one page: 01 HOL (where the session runs), 02 MIT (what is asked: the request,
// the Előszűrő, the Kokpit's switches, the path the prompt takes), 03 HOGYAN (account, model, effort × permission, mods, the
// Go / No-Go preflight and the command), 04 FUTÁS (running sessions, the night driver, Divergencia).
// The page reads everything through serve.js; it writes only launch packs (POST /api/packs). Nothing here starts a Claude session:
// INDÍTÁS copies the command (P1). The Kokpit overlay mounts the very same cockpit.js on this board's workspace.
(function () {
  'use strict';
  const W = window, D = document;
  const E = W.VRGHarness, C = W.VRGHarnessCatalog, P = W.VRGHarnessPath, M = W.VRGMezo, FUI = W.FUI || {};
  const LS_KEY = 'vrg.mezo.pack';
  const LEVELS = ['alap', 'halado', 'pro'];

  const $ = id => D.getElementById(id);
  function el(tag, attrs, ...kids) {
    const n = D.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : String(v));
    }
    for (const k of kids.flat()) if (k != null && k !== false) n.append(k.nodeType ? k : String(k));
    return n;
  }
  const clone = o => JSON.parse(JSON.stringify(o));
  const lsGet = k => { try { return JSON.parse(W.localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { W.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* file:// or a blocked store: the board still works */ } };

  async function api(p) {
    const r = await fetch('/api/' + p, { cache: 'no-store' });
    if (!r.ok) throw new Error(p + ': ' + r.status);
    return r.json();
  }
  async function post(p, body) {
    const r = await fetch('/api/' + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) });
    return r.json();
  }

  let toastTimer = 0;
  function toast(text, state) {
    const t = $('toast');
    t.textContent = text; t.setAttribute('data-state', state || ''); t.setAttribute('data-on', 'true');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.setAttribute('data-on', 'false'), 3200);
  }
  async function copy(text, what) {
    try { await navigator.clipboard.writeText(text); toast((what || 'Szöveg') + ' a vágólapon.'); }
    catch (e) {
      const ta = el('textarea', { style: 'position:fixed;left:-9999px' }); ta.value = text; D.body.append(ta); ta.select();
      let ok = false; try { ok = D.execCommand('copy'); } catch (x) { ok = false; }
      ta.remove(); toast(ok ? (what || 'Szöveg') + ' a vágólapon.' : 'A vágólap nem érhető el: jelöld ki kézzel.', ok ? '' : 'alert');
    }
  }
  const tick = n => { if (n && FUI.tick) FUI.tick(n); };

  // ------------------------------------------------------------------ state
  const S = {
    cfg: { repo: '', accountsDir: {}, fixtures: false }, sit: null, wl: [], mods: [], profiles: [], packs: [], refused: [], sessions: null, night: null, signals: null, link: [], linkOn: false, rules: null, rulesDirty: false, runs: null, learn: null,
    pack: null, ws: null, gate: null, env: null, acks: new Set(), layer: 'repo', station: null, checks: [], verdict: 'nogo', cmd: null, assembled: null,
  };
  const prompt = () => S.ws.prompts[S.ws.active];
  const wsTarget = () => (S.pack.session.target === 'felho' ? 'web' : 'desktop');

  function setPack(p, ws) {
    S.pack = M.readPack(p) || M.blankPack();
    S.ws = E.readWorkspace(ws || S.pack.prompt.workspace) || E.workspace();
    S.acks = new Set(); S.gate = null;
  }
  function packOut() {
    const p = clone(S.pack);
    p.prompt.workspace = E.readWorkspace(S.ws);
    return p;
  }
  let saveTimer = 0;
  function persist() { clearTimeout(saveTimer); saveTimer = setTimeout(() => lsSet(LS_KEY, packOut()), 300); }

  // ------------------------------------------------------------------ 00 HELYZET
  function renderHead() {
    const sit = S.sit || {}, w = sit.work || {};
    const rd = $('readouts'); rd.replaceChildren();
    const row = (dt, dd, state, title) => rd.append(el('div', { title }, el('dt', { text: dt }), el('dd', { text: dd, 'data-state': state })));
    const wp = M.workpointOf(S.pack, S.wl);
    row('Munkapéldány', w.name || 'nem található', w.name ? '' : 'alert');
    row('Ág', w.branch || '—', w.branch && w.branch !== 'main' ? 'warn' : '');
    row('Nem pusholt', '↑' + (w.ahead || 0) + (w.behind ? ' ↓' + w.behind : ''), w.ahead ? 'warn' : '');
    row('Változás', String(w.dirty || 0), w.dirty ? 'warn' : '');
    row('Munkapont', wp ? wp.name + (wp.branch ? ' · ' + wp.branch : '') : 'nincs', wp ? 'active' : 'alert');
    row('Gép', (sit.host || '?') + ' · ' + (sit.platform || '?') + ' · ' + (sit.node || '?'));
    const acc = sit.accounts || {};
    row('Fiókok', ['A', 'B'].map(a => a + (acc[a] ? '●' : '○')).join(' '), acc.A ? '' : 'warn', 'A / B fiók mappája ezen a gépen');
    const sg = S.signals || {};
    row('Divergencia', sg.available ? sg.open + ' nyitott' : 'nem ismert', sg.open ? 'warn' : '');
    $('demo').hidden = !S.cfg.fixtures;

    const alarms = sit.alarms || [];
    const lvl = alarms.some(a => a.level === 'alert') ? 'alert' : alarms.some(a => a.level === 'warn') ? 'warn' : 'ok';
    const m = $('master');
    m.setAttribute('data-state', lvl);
    m.setAttribute('aria-label', 'Master caution: ' + (alarms.length ? alarms.length + ' jelzés' : 'nincs riasztás'));
    m.title = alarms.length ? alarms.map(a => a.hu).join('\n') : 'Nincs riasztás.';
    const list = $('alarm-list'); list.replaceChildren();
    if (!alarms.length) list.append(el('li', { class: 'mz-empty', text: 'Nincs riasztás.' }));
    for (const a of alarms) list.append(el('li', {}, el('span', { class: 'fui-chip', 'data-state': a.level === 'info' ? 'idle' : a.level, text: a.level }), el('span', { text: a.hu })));
  }

  // ------------------------------------------------------------------ 01 HOL
  function layers() {
    const sit = S.sit || {}, wp = M.workpointOf(S.pack, S.wl);
    const bad = wp && wp.alarm === 'backup';
    const free = S.pack.workpoint.kind === 'free';
    return [
      { id: 'machine', label: 'GÉP', value: sit.host || '?', note: 'Ahol a munkamenet fut: ' + (sit.host || '?') + ' (' + (sit.platform || '?') + ', Node ' + (sit.node || '?') + ').', state: '' },
      { id: 'root', label: 'GYÖKÉR', value: free ? 'Full\\home' : (S.cfg.repo || '').split(/[\\/]/).slice(-2, -1)[0] || 'Full', note: 'A munkagyökér: H:\\VRG\\Full. Itt van a repó, a toolchain és a szabad mappa.', state: '' },
      { id: 'repo', label: free ? 'SZABAD' : 'REPO', value: wp ? wp.name : 'nincs', note: wp ? (wp.kind === 'free' ? 'Szabad mappa: nincs CLAUDE.md, nincs VRG-kontextus. Önálló kérdéseknek.' : (wp.isMain ? 'A munkapéldány (main checkout).' : 'Worktree: ' + wp.name + '.') + ' ' + wp.path) : 'A munkapont nem létezik ezen a gépen.', state: !wp || bad ? 'alert' : '' },
      { id: 'branch', label: 'ÁG', value: wp && wp.branch ? wp.branch : '—', note: wp && wp.kind === 'local' ? 'Ág: ' + (wp.branch || '—') + ' · ' + wp.dirty + ' változás · ↑' + wp.ahead + (wp.upstream ? ' · követi: ' + wp.upstream : '') : 'Szabad mappában nincs ág.', state: wp && wp.kind === 'local' && wp.dirty ? 'warn' : '' },
      { id: 'folder', label: 'MAPPA', value: free ? '.' : S.pack.workpoint.cwd, note: 'A munkamenet indulási mappája a munkaponton belül: ' + (free ? '.' : S.pack.workpoint.cwd) + '. A CLAUDE.md-t a repó gyökeréből tölti be.', state: '' },
    ];
  }
  function renderIso() {
    const L = layers(), host = $('iso');
    const boxes = L.map((l, i) => {
      const w = 8 - i * 1.25;
      return { id: l.id, x: (8 - w) / 2, y: (8 - w) / 2, w, d: w, h: 0.55, z: i * 1.05, label: l.label, value: l.value, side: 'right',
        state: l.state === 'alert' ? 'alert' : l.id === S.layer ? 'active' : undefined };
    });
    if (FUI.iso) host.innerHTML = FUI.iso.scene({ t: 1, unit: 19, boxes, label: 'Munkapont rétegei', gutter: 104 });
    for (const g of host.querySelectorAll('[data-id]')) {
      g.setAttribute('data-sel', String(g.getAttribute('data-id') === S.layer));
      g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button');
      g.setAttribute('aria-label', (L.find(l => l.id === g.getAttribute('data-id')) || {}).label || '');
    }
    const cur = L.find(l => l.id === S.layer) || L[2];
    $('layer-note').replaceChildren(el('b', { text: cur.label }), ' ', cur.note);
  }
  function pickLayer(id) { S.layer = id; renderIso(); }

  function wlState(w) {
    if (w.alarm === 'backup') return 'alert';
    if (w.kind === 'local' && (w.prunable || !w.exists)) return 'warn';
    return '';
  }
  function choose(w) {
    if (w.kind === 'cloud') {
      copy('git worktree add .claude\\worktrees\\' + w.branch.replace(/[^\w.-]+/g, '-') + ' ' + w.branch, 'A worktree-parancs');
      return;
    }
    if (w.alarm === 'backup') { toast('BACKUP repó: ott nem dolgozunk.', 'alert'); return; }
    if (w.kind === 'free') S.pack.workpoint = { kind: 'free', worktree: null, cwd: '.' };
    else S.pack.workpoint = { kind: 'repo', worktree: w.isMain ? null : w.name, cwd: S.pack.workpoint.kind === 'free' ? '.' : S.pack.workpoint.cwd };
    S.acks = new Set();
    const kb = $('worklines').contains(D.activeElement);
    update(); scheduleGate();
    if (kb) { const r = $('worklines').querySelector('[aria-current="true"]'); if (r) r.focus(); }
  }
  function renderWorklines() {
    const ul = $('worklines'); ul.replaceChildren();
    const cur = M.workpointOf(S.pack, S.wl);
    if (!S.wl.length) ul.append(el('li', { class: 'mz-empty', text: 'A munkavonalak nem olvashatók.' }));
    S.wl.forEach((w, i) => {
      const tags = el('span', { class: 'mz-wl__tags' });
      if (w.kind === 'local') {
        if (w.dirty) tags.append(el('span', { class: 'fui-chip', 'data-state': 'warn', text: '±' + w.dirty }));
        if (w.ahead) tags.append(el('span', { class: 'fui-chip', text: '↑' + w.ahead }));
        if (w.prunable) tags.append(el('span', { class: 'fui-chip', 'data-state': 'idle', text: 'eltűnt' }));
        if (w.alarm === 'backup') tags.append(el('span', { class: 'fui-chip', 'data-state': 'alert', text: 'BACKUP' }));
      } else tags.append(el('span', { class: 'fui-menu__key', text: w.kind === 'free' ? 'SZABAD' : 'FELHŐ ⧉' }));
      const sub = w.kind === 'cloud' ? (w.date || '') + ' · ' + (w.subject || '') : w.kind === 'free' ? 'nincs CLAUDE.md · önálló kérdések' : (w.branch || '—') + (w.isMain ? ' · munkapéldány' : '');
      const row = el('li', {
        class: 'fui-menu__row', role: 'option', tabindex: i === 0 ? '0' : '-1', 'data-kind': w.kind, 'data-id': w.id, 'data-state': wlState(w),
        'aria-current': cur && cur.id === w.id ? 'true' : null, 'aria-selected': String(!!(cur && cur.id === w.id)),
        title: w.kind === 'cloud' ? 'Felhőben készült ág: itt nem indítható. Kattintásra a worktree-parancs a vágólapra kerül.' : w.path,
        onclick: () => choose(w),
        onkeydown: e => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(w); }
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const sib = e.key === 'ArrowDown' ? row.nextElementSibling : row.previousElementSibling; if (sib) sib.focus(); }
        },
      }, el('span', { class: 'mz-wl__name' }, w.name, el('span', { class: 'mz-wl__sub', text: sub })), tags);
      ul.append(row);
    });
  }
  // P3 E2: one worktree per task. The board makes the lane; merging back is a person's step: a checklist and the commands.
  async function addLane(e) {
    if (e) e.preventDefault();
    const text = $('lane-name').value;
    const plan = M.lanePlan(text, S.wl);
    if (!plan.ok) { toast(plan.hu, 'warn'); return; }
    try {
      const r = await post('lanes', { name: plan.name, token: S.cfg.token });
      toast(r.hu || (r.ok ? 'Kész.' : 'Nem sikerült.'), r.ok ? '' : 'alert');
      if (!r.ok) return;
      $('lane-name').value = '';
      if (r.dryRun) return;
      const wl = await api('worklines').catch(() => null);
      if (wl) { S.wl = wl.worklines || []; const w = S.wl.find(x => x.id === r.id); if (w) choose(w); else update(); }
    } catch (err) { toast('A szerver nem érhető el.', 'alert'); }
  }
  const MERGE_INK = { ok: 'active', warn: 'warn', idle: 'idle', manual: 'idle' };
  function renderMerge() {
    const box = $('merge'); if (!box) return;
    const cl = M.mergeChecklist(M.workpointOf(S.pack, S.wl), S.wl);
    box.hidden = !cl; box.replaceChildren();
    if (!cl) return;
    box.setAttribute('data-state', cl.ready ? 'active' : 'warn');
    box.append(el('div', { class: 'mz-andon-head' },
      el('span', { class: 'fui-label fui-label--strong', text: 'Összefésülés a mainbe' }),
      el('span', { class: 'fui-chip', 'data-state': cl.ready ? 'active' : 'warn', text: cl.ready ? 'KÉSZ RÁ' : 'MÉG NEM' })),
      el('ul', {}, ...cl.items.map(i => el('li', { 'data-id': i.id }, el('span', { class: 'fui-chip', 'data-state': MERGE_INK[i.state], text: i.state === 'ok' ? '✓' : i.state === 'manual' ? '☐' : i.state === 'idle' ? '–' : '▲' }), el('span', { text: i.hu })))),
      el('pre', { text: cl.commands.join('\n') }),
      el('button', { type: 'button', class: 'fui-btn', id: 'merge-copy', text: '⧉ Parancsok', onclick: () => copy(cl.commands.join('\n'), 'Az összefésülés parancsai') }));
  }
  function renderFence() {
    const f = $('fence'); f.replaceChildren();
    const wp = M.workpointOf(S.pack, S.wl);
    for (const p of S.pack.fence.writable) f.append(el('span', { title: 'Írható' }, '✎ ' + p.replace('{workpoint}', wp ? wp.path : '{workpoint}')));
    for (const d of S.pack.fence.deny) f.append(el('span', { class: 'deny', title: 'Tiltott parancs (a vrg-guard és a csomag)' }, '⊘ ' + d));
  }

  // ------------------------------------------------------------------ 02 MIT
  function renderPackbar() {
    const sel = $('pack-sel'); sel.replaceChildren();
    const ids = new Set(S.packs.map(p => p.id));
    if (!ids.has(S.pack.id)) sel.append(el('option', { value: S.pack.id, text: S.pack.title + ' (nincs mentve)' }));
    for (const p of S.packs) sel.append(el('option', { value: p.id, text: p.title }));
    sel.value = S.pack.id;
    $('pack-title').value = S.pack.title;
    if (S.refused.length) sel.title = 'Nem indítócsomag, kihagyva: ' + S.refused.join(', ');
  }
  function sectionsShown() {
    const lv = LEVELS.indexOf(S.ws.level);
    return C.SECTIONS.filter(s => LEVELS.indexOf(s.level) <= lv);
  }
  function renderSwitches() {
    const pr = prompt(), pick = E.clean(pr.pick), chk = E.check(pick);
    const box = $('switches'); box.replaceChildren();
    const on = new Set(pick.on), single = pick.single;
    for (const s of sectionsShown()) {
      const opts = el('div', { class: 'mz-sec__opts' });
      for (const o of s.options) {
        if (o.type === 'slider') {
          const i = E.sliderAt(pick, o.id), stp = o.steps[i] || {};
          opts.append(el('button', { type: 'button', class: 'mz-sw mz-sw--slider', title: o.hint + ' (kattintás: következő fok)', 'aria-label': o.hu + ': ' + stp.hu,
            onclick: () => { pr.pick = E.slide(pick, o.id, (i + 1) % o.steps.length); changed(); } }, o.hu + ' · ' + (stp.hu || i)));
          continue;
        }
        const active = s.kind === 'single' ? single[s.id] === o.id : on.has(o.id);
        const bl = chk.blocked[o.id];
        opts.append(el('button', { type: 'button', class: 'mz-sw', 'aria-pressed': String(active), 'data-blocked': bl ? 'true' : null,
          title: bl ? bl.why : o.hint || '', onclick: () => { pr.pick = E.toggle(pick, o.id); changed(); } }, o.hu));
      }
      box.append(el('div', { class: 'mz-sec' }, el('span', { class: 'fui-label', text: s.hu }), opts));
    }
    const ps = $('preset'); const keep = ps.value; ps.replaceChildren(el('option', { value: '', text: '— válassz —' }));
    for (const p of C.PRESETS.concat(S.ws.presets || [])) ps.append(el('option', { value: p.id, text: p.hu, title: p.hint || '' }));
    ps.value = keep && [...ps.options].some(o => o.value === keep) ? keep : '';
  }

  function renderGate() {
    const g = S.gate, box = $('gate'); box.replaceChildren();
    const seg = el('div');
    box.append(seg);
    if (FUI.seg) FUI.seg.mount(seg, { label: 'Előszűrő mód', value: S.pack.prompt.gateMode,
      options: [{ value: 'auto', hu: 'Auto' }, { value: 'context', hu: 'VRG' }, { value: 'independent', hu: 'Önálló' }],
      onChange: v => { S.pack.prompt.gateMode = v; persist(); scheduleGate(0); } });
    if (!prompt().text.trim()) { box.append(el('span', { class: 'mz-empty', text: 'Előszűrő: írj kérést.' })); return; }
    if (!g) { box.append(el('span', { class: 'mz-empty', text: 'Előszűrő: elemez…' })); return; }
    if (g.ok === false) { box.append(el('span', { class: 'fui-chip', 'data-state': 'warn', text: g.hu || 'nem ismert' })); return; }
    const VERD = { context: 'VRG-KONTEXTUS', independent: 'ÖNÁLLÓ', unsure: 'BIZONYTALAN' };
    // score is 0..1 (noisy-or); threshold = { context, independent }: ≥ context → VRG, < independent → önálló
    const th = g.threshold && typeof g.threshold === 'object' ? g.threshold : { context: Number(g.threshold) || 0.5, independent: 0 };
    const pct = Math.max(0, Math.min(1, Number(g.score) || 0));
    const thTxt = 'VRG ≥ ' + th.context + (th.independent ? ' · önálló < ' + th.independent : '');
    box.append(
      el('span', { class: 'fui-chip', 'data-state': g.effective === 'unsure' ? 'warn' : 'active', title: (g.reasons || []).join('\n'), text: (VERD[g.effective] || g.effective) + (g.effective !== g.verdict ? ' · kézi (az elemző: ' + (VERD[g.verdict] || g.verdict).toLowerCase() + ')' : '') }),
      el('div', { class: 'fui-meter', 'data-state': g.effective === 'unsure' ? 'warn' : 'active', style: '--v:' + pct.toFixed(3), title: 'pont ' + pct.toFixed(3) + ' · küszöb: ' + thTxt },
        el('span', { class: 'fui-label', text: 'pont · ' + thTxt }), el('span', { class: 'fui-num', text: pct.toFixed(2) }),
        el('div', { class: 'fui-meter__track' }, el('div', { class: 'fui-meter__fill' }), el('div', { class: 'fui-meter__ticks' }))),
    );
    if ((g.anchors || []).length) box.append(el('div', { class: 'mz-gate__anchors' }, g.anchors.map(a => el('span', { class: 'fui-chip', title: a.kind + ' · ' + a.source, text: a.title || a.id }))));
  }
  let gateTimer = 0, gateSeq = 0;
  function scheduleGate(ms) {
    clearTimeout(gateTimer);
    gateTimer = setTimeout(async () => {
      const text = prompt().text;
      if (!text.trim()) { S.gate = null; update(); return; }
      const seq = ++gateSeq;
      try {
        const a = E.assemble(prompt(), { target: wsTarget() });
        const g = await post('gate', { request: text, text: a.text, mode: S.pack.prompt.gateMode });
        if (seq !== gateSeq) return;
        S.gate = g;
      } catch (e) { S.gate = { ok: false, hu: 'Az Előszűrő nem érhető el.' }; }
      update(); tick($('gate'));
    }, ms == null ? 450 : ms);
  }

  const ST_MAP = { on: 'active', block: 'alert', warn: 'warn', off: 'pending', unknown: 'unknown' };
  function renderPath() {
    S.ws.target = wsTarget();
    const r = P.path(S.ws, S.gate && S.gate.ok ? S.gate : S.gate, S.env);
    const st = r.stations.slice();
    const fi = st.findIndex(s => s.id === 'folder');
    st.splice(fi >= 0 ? fi + 1 : st.length - 1, 0, M.modsStation(S.pack, S.mods, S.profiles));
    const pipe = $('path'); pipe.replaceChildren();
    st.forEach((s, i) => {
      if (i) pipe.append(el('span', { class: 'fui-pipe__arrow', 'aria-hidden': 'true' }));
      pipe.append(el('button', { type: 'button', class: 'fui-step', role: 'listitem', 'data-state': ST_MAP[s.state] || 'pending', 'data-st': s.id,
        'aria-pressed': String(S.station === s.id), title: s.detail,
        onclick: () => { S.station = S.station === s.id ? null : s.id; renderPath(); } },
        el('span', { class: 'fui-step__tag', text: String(i + 1).padStart(2, '0') + ' · ' + s.state.toUpperCase() }),
        el('span', { class: 'fui-step__name', text: s.label })));
    });
    const sel = st.find(s => s.id === S.station);
    const note = $('station-note'); note.replaceChildren();
    if (sel) {
      note.append(el('b', { text: sel.label + ': ' }), sel.detail || '');
      if ((sel.items || []).length) note.append(' — ', sel.items.slice(0, 6).map(it => it.label + (it.state && it.state !== 'on' ? ' (' + it.state + ')' : '')).join(' · '));
    } else note.textContent = 'Kattints egy állomásra: mit tesz a prompttal, és honnan tudjuk.';
    const strip = $('strip'); strip.replaceChildren();
    const total = Math.max(1, r.total || 0);
    for (const p of r.strip || []) strip.append(el('span', { 'data-slot': p.slot, style: 'flex:' + Math.max(1, p.chars) / total }));
  }

  // ------------------------------------------------------------------ 03 HOGYAN
  let segs = {}, pad = null;
  function mountSession() {
    const s = S.pack.session;
    const mk = (id, key, opts, after) => { segs[key] = FUI.seg.mount($(id), { label: key, value: s[key], options: opts, onChange: v => { S.pack.session[key] = v; if (after) after(v); changed(true); } }); };
    mk('acct-seg', 'account', [{ value: 'A', hu: 'A' }, { value: 'B', hu: 'B' }], () => loadEnv());
    mk('model-seg', 'model', M.MODELS.map(m => ({ value: m, hu: m })));
    mk('target-seg', 'target', M.TARGETS.map(t => ({ value: t, hu: M.HU.target[t] })), () => scheduleGate());
    segs.load = FUI.seg.mount($('load-seg'), { label: 'Mod betöltés', value: S.pack.mods.load,
      options: [{ value: 'installed', hu: 'Telepítve' }, { value: 'plugin-dir', hu: '--plugin-dir' }], onChange: v => { S.pack.mods.load = v; S.pack.mods.profile = ''; changed(true); } });
    if (FUI.xy) pad = FUI.xy.mount($('pad'), {
      title: { hu: 'Autonómia × Mélység', en: 'permission mode × effort' },
      x: { hu: 'mélység', from: 'low', to: 'max' }, y: { hu: 'autonómia', from: 'plan', to: 'auto' },
      value: M.sessionToPad(s), step: 0.05, format: v => v.toFixed(2),
      onInput: v => { Object.assign(S.pack.session, M.padToSession(v)); changed(true); },
    });
  }
  function syncSession() {
    const s = S.pack.session;
    for (const k of ['account', 'model', 'target']) if (segs[k] && segs[k].get() !== s[k]) segs[k].set(s[k], true);
    if (segs.load && segs.load.get() !== S.pack.mods.load) segs.load.set(S.pack.mods.load, true);
    if (pad) { const cur = M.padToSession(pad.get()); if (cur.effort !== s.effort || cur.permissionMode !== s.permissionMode) pad.set(M.sessionToPad(s), true); }
    $('pad-read').replaceChildren('mélység ', el('b', { text: s.effort }), ' (' + M.HU.effort[s.effort] + ') · autonómia ', el('b', { text: s.permissionMode }), ' (' + M.HU.mode[s.permissionMode] + ')');
  }
  function renderMods() {
    const sel = $('mod-profile');
    if (sel) {
      const cur = M.profileOf(S.pack, S.profiles);
      sel.replaceChildren(el('option', { value: '', text: cur ? '— egyéni —' : '— egyéni (kézzel) —' }),
        ...S.profiles.map(p => el('option', { value: p.id, title: p.note, text: p.title + ' · ' + p.use.join(', ') + (p.load === 'plugin-dir' ? ' · --plugin-dir' : '') })));
      sel.value = cur ? cur.id : '';
      sel.title = cur ? cur.note : 'A modok kézzel választva.';
    }
    const box = $('mods'); box.replaceChildren();
    const names = [...new Set(S.mods.map(m => m.name).concat(S.pack.mods.use))];
    if (!names.length) box.append(el('span', { class: 'mz-empty', text: 'Nincs mod a ModKitben.' }));
    for (const n of names) {
      const m = S.mods.find(x => x.name === n);
      const cb = el('input', { type: 'checkbox', checked: S.pack.mods.use.includes(n), onchange: e => {
        S.pack.mods.use = e.target.checked ? [...new Set(S.pack.mods.use.concat(n))] : S.pack.mods.use.filter(x => x !== n); S.pack.mods.profile = ''; changed(true);
      } });
      box.append(el('label', { class: 'mz-mod' }, cb, el('span', {}, n + (m ? ' ' + m.version : ' — nincs a ModKitben'), el('small', { text: m ? m.description : '' }))));
    }
  }
  function renderPreflight() {
    const pick = E.clean(prompt().pick);
    S.checks = M.preflight({ pack: S.pack, worklines: S.wl, request: prompt().text, check: E.check(pick), gate: S.gate && S.gate.ok ? S.gate : null, mods: S.mods, accounts: S.sit ? S.sit.accounts : null });
    S.verdict = M.verdict(S.checks, S.acks);
    const ul = $('preflight'); ul.replaceChildren();
    const LBL = { go: 'GO', warn: 'FIGY', nogo: 'NO-GO', info: 'INFO' };
    for (const c of S.checks) {
      const acked = S.acks.has(c.id);
      const btn = c.state === 'warn' ? el('button', { type: 'button', class: 'fui-btn', 'aria-pressed': String(acked),
        onclick: () => { if (acked) S.acks.delete(c.id); else S.acks.add(c.id); update(); } }, acked ? '✓ Tudomásul' : 'Tudomásul') : el('span');
      ul.append(el('li', { 'data-state': c.state, 'data-acked': String(acked) }, el('span', { class: 'st', text: LBL[c.state] }), el('span', { text: c.hu }), btn));
    }
    const v = $('verdict');
    const VT = { go: ['GO', 'Minden zöld vagy tudomásul vett.'], hold: ['TARTÁS', 'Figyelmeztetés vár tudomásulvételre.'], nogo: ['NO-GO', 'Valaminek változnia kell.'] };
    const prev = v.getAttribute('data-state');
    v.setAttribute('data-state', S.verdict); v.replaceChildren(VT[S.verdict][0], el('small', { text: VT[S.verdict][1] }));
    if (prev !== S.verdict) tick(v);
    $('launch').disabled = S.verdict !== 'go' || launching;
    $('launch').textContent = S.pack.session.target === 'terminal' ? (S.cfg.canLaunch ? '▶ INDÍTÁS' : '▶ INDÍTÁS (próba)') : '⧉ MÁSOLÁS';
    $('launch').title = S.pack.session.target !== 'terminal' ? 'Ez a cél másolható szöveget kap.' : S.cfg.canLaunch ? 'Új terminálfül a munkaponton; a promptot a vrg-link adja be (nélküle a vágólapon van).' : 'Próbaindítás: a jegy elkészül, semmi sem indul (nem Windows, vagy demó).';
  }
  function renderCommand() {
    const a = S.assembled;
    const text = S.gate && S.gate.ok && S.gate.prompt ? S.gate.prompt : a.text;
    S.cmd = M.command(S.pack, { worklines: S.wl, accountsDir: S.cfg.accountsDir, repo: S.cfg.repo, promptText: text });
    $('cmd').textContent = S.cmd.text || '—';
    const n = $('cmd-notes'); n.replaceChildren(...S.cmd.notes.concat(a.notes || []).map(t => el('li', { text: t })));
    $('prompt-out').textContent = text || '(üres)';
    $('prompt-len').textContent = text ? text.length + ' kar.' : '';
  }

  // ------------------------------------------------------------------ 04 FUTÁS
  function renderRun() {
    const box = $('sessions'); box.replaceChildren();
    const ss = S.sessions;
    if (!ss || !ss.available) box.append(el('p', { class: 'mz-empty', text: (ss && ss.hu) || 'A Munkamenet-figyelő nem érhető el.' }));
    else {
      const now = ss.at ? Date.parse(ss.at) : Date.now();   // fixtures carry their own clock
      const T = S.rules ? S.rules.triage : null;
      const cards = ss.cards.map(c => Object.assign({ tri: M.triageCard(c, T, now) }, c)).sort((a, b) => a.tri.rank - b.tri.rank || String(b.updated).localeCompare(String(a.updated)));
      if (!cards.length) box.append(el('p', { class: 'mz-empty', text: 'Nincs munkamenet.' }));
      for (const c of cards.slice(0, 12)) {
        const state = c.tri.ink;
        const pct = c.context && typeof c.context.pct === 'number' ? c.context.pct : null;
        box.append(el('article', { class: 'mz-card', 'data-state': state, 'data-triage': c.tri.state },
          el('div', { class: 'mz-card__top' }, el('span', { class: 'mz-card__title', title: c.title, text: c.title || c.id }),
            el('span', { class: 'fui-chip', 'data-state': state, title: c.tri.why, text: c.tri.hu })),
          c.tri.why && !c.perm ? el('div', { class: 'mz-card__q', text: '▲ ' + c.tri.why }) : null,
          el('div', { class: 'mz-card__meta', text: [c.account, c.worktree || c.project, c.branch, c.model, c.effort, c.permissionMode].filter(Boolean).join(' · ') }),
          c.perm ? el('div', { class: 'mz-card__q', text: '▲ ' + (c.perm.question || 'Engedélyre vár') + (c.pending ? ' — ' + c.pending.tool + ': ' + String(c.pending.what || '').slice(0, 60) : '') }) : null,
          pct != null ? el('div', { class: 'fui-meter', 'data-state': pct > 80 ? 'alert' : pct > 60 ? 'warn' : '', style: '--v:' + (pct / 100).toFixed(3) },
            el('span', { class: 'fui-label', text: 'kontextus' }), el('span', { class: 'fui-num', text: pct + '%' + (c.cost && c.cost.huf != null ? ' · ' + c.cost.huf + ' Ft' : '') }),
            el('div', { class: 'fui-meter__track' }, el('div', { class: 'fui-meter__fill' }), el('div', { class: 'fui-meter__ticks' }))) : null,
          Array.isArray(c.last) && c.last.length ? el('div', { class: 'mz-card__meta', title: c.last.join('\n'), text: '› ' + c.last[c.last.length - 1] }) : null));
      }
    }
    // the zone's meta line counts what needs a look, in triage order (cards and linked sessions together)
    const tris = (ss && ss.available ? ss.cards.map(c => M.triageCard(c, S.rules && S.rules.triage, ss.at ? Date.parse(ss.at) : Date.now())) : [])
      .concat((S.link || []).map(x => M.triageLink(x, S.rules && S.rules.triage, Date.now())));
    const counts = {}; for (const t of tris) if (t.ink === 'alert' || t.ink === 'warn') counts[t.hu] = (counts[t.hu] || 0) + 1;
    const keys = Object.keys(counts);
    $('run-meta').textContent = keys.length ? keys.map(k => counts[k] + ' ' + k).join(' · ') : 'MUNKAMENETEK · ÉJSZAKA · DIVERGENCIA';
    $('futas').setAttribute('data-state', tris.some(t => t.ink === 'alert') ? 'alert' : tris.some(t => t.ink === 'warn') ? 'warn' : '');

    const nb = $('night'); nb.replaceChildren();
    const n = S.night;
    if (!n || !n.available) nb.append(el('p', { class: 'mz-empty', text: (n && n.hu) || 'Nincs éjszakai állapot.' }));
    else {
      if (n.stop) nb.append(el('span', { class: 'fui-chip', 'data-state': 'warn', text: 'STOP jelző be' }));
      if (n.finished) nb.append(el('span', { class: 'fui-chip', 'data-state': 'active', text: 'minőségkör kész' }));
      for (const r of n.roles) {
        const v = n.total ? r.done / n.total : 0;
        nb.append(el('div', { class: 'fui-meter', 'data-state': v >= 1 ? 'active' : '', style: '--v:' + Math.min(1, v).toFixed(3), title: r.latest ? 'utolsó: ' + r.latest : '' },
          el('span', { class: 'fui-label', text: r.role }), el('span', { class: 'fui-num', text: r.done + ' / ' + n.total }),
          el('div', { class: 'fui-meter__track' }, el('div', { class: 'fui-meter__fill' }), el('div', { class: 'fui-meter__ticks' }))));
      }
    }
    const sg = $('signals'); sg.replaceChildren();
    const sig = S.signals;
    if (!sig || !sig.available) sg.append(el('li', { class: 'mz-empty', text: 'Divergencia: nem ismert.' }));
    else if (!sig.top.length) sg.append(el('li', { class: 'mz-empty', text: 'Nincs nyitott jelzés.' }));
    else for (const s of sig.top) sg.append(el('li', { title: s.kind + ' · ' + s.status }, el('span', { class: 'lv', text: (Number(s.level) || 0).toFixed(2) }), el('span', { text: s.title })));
  }

  // ------------------------------------------------------------------ the whole board
  function update() {
    S.ws.target = wsTarget();
    S.assembled = E.assemble(prompt(), { target: S.ws.target });
    renderHead(); renderIso(); renderWorklines(); renderMerge(); renderFence(); renderPackbar(); renderSwitches(); renderGate(); renderPath();
    syncSession(); renderMods(); renderPreflight(); renderCommand();
    persist();
  }
  function changed(sessionOnly) {
    if (!sessionOnly) scheduleGate();
    update();
  }

  // ------------------------------------------------------------------ the Kokpit overlay: the same cockpit.js on this workspace
  let kp = null, lastFocus = null;
  function openKokpit() {
    if (!W.VRGCockpit || kp) return;
    lastFocus = D.activeElement;
    $('kokpit').hidden = false;
    kp = W.VRGCockpit.mount($('kokpit-host'), {
      store: { load: () => clone(S.ws), save: ws => { const r = E.readWorkspace(ws); if (r) { S.ws = r; persist(); } } },
      lists: () => api('lists'),
      env: () => api('env?account=' + S.pack.session.account),
      analyze: async text => post('gate', { request: prompt().text || text, text, mode: S.pack.prompt.gateMode }),
      onClose: closeKokpit,
    });
    const f = $('kokpit-host').querySelector('button, textarea, input'); if (f) f.focus();
  }
  function closeKokpit() {
    if (!kp) return;
    const ws = kp.workspace(); kp.unmount(); kp = null;
    const r = E.readWorkspace(ws); if (r) S.ws = r;
    $('kokpit').hidden = true;
    update(); scheduleGate(0);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  // ------------------------------------------------------------------ overlays, palette, keys
  function openOverlay(id) { lastFocus = D.activeElement; $(id).hidden = false; const f = $(id).querySelector('input, button'); if (f) f.focus(); }
  function closeOverlays() {
    if (kp) { closeKokpit(); return true; }
    let any = false;
    for (const id of ['alarms', 'palette']) if (!$(id).hidden) { $(id).hidden = true; any = true; }
    if (any && lastFocus && lastFocus.focus) lastFocus.focus();
    return any;
  }
  function focusZone(n) {
    const z = D.querySelector('[data-zone="' + n + '"]'); if (!z) return;
    for (const x of D.querySelectorAll('.mz-zone')) x.removeAttribute('data-focus');
    z.setAttribute('data-focus', 'true'); z.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    const f = z.querySelector('textarea, [tabindex="0"], button, input, select'); if (f) f.focus({ preventScroll: true });
  }
  // P2 (VM-07): a terminal target goes to the server as a ticket; the other targets stay copyable text
  let launching = false;
  async function launch() {
    if (S.verdict !== 'go' || !S.cmd || launching) return;
    if (S.pack.session.target !== 'terminal') {
      copy(S.cmd.text, 'A szöveg');
      toast('Ez a cél nem indítható innen: a szöveg a vágólapon.');
      return;
    }
    launching = true; $('launch').disabled = true;
    try {
      const r = await post('launch', { pack: packOut(), acks: [...S.acks], token: S.cfg.token });
      toast(r.hu || (r.ok ? 'Elindítva.' : 'Nem indult el.'), r.ok ? '' : 'alert');
      if (r.ok) { const l = await api('launches').catch(() => null); if (l) { S.launches = l.launches; renderLaunches(); } }
    } catch (e) { toast('A szerver nem érhető el.', 'alert'); }
    finally { launching = false; renderPreflight(); }
  }
  function renderLaunches() {
    const ul = $('launches'); if (!ul) return; ul.replaceChildren();
    const list = S.launches || [];
    if (!list.length) { ul.append(el('li', { class: 'mz-empty', text: 'Még nincs indítás.' })); return; }
    for (const t of list.slice(0, 5)) ul.append(el('li', { title: t.id },
      el('span', { class: 'fui-chip', 'data-state': t.claimed ? 'active' : t.started ? 'warn' : 'idle', text: t.claimed ? 'ÁTVÉVE' : t.started ? 'ELINDULT' : 'JEGY' }),
      el('span', { text: (t.at || '').slice(11, 16) + ' · ' + t.title + ' · ' + t.workline.replace(/^wt:/, '') + ' · ' + t.model + '/' + t.permissionMode })));
  }
  // ------------------------------------------------------------------ 04 FUTÁS: vrg-link and the andon cord (VM-08)
  function renderLinked() {
    const ul = $('linked'); if (!ul) return; ul.replaceChildren();
    const list = S.link || [];
    const live = list.filter(s => s.live);
    const all = $('andon-all'); all.disabled = !live.length; all.setAttribute('data-state', live.some(s => s.working) ? 'alert' : '');
    if (!list.length) { ul.append(el('li', { class: 'mz-empty', text: S.linkOn ? 'Nincs kapcsolt munkamenet (vrg-link mod).' : 'Az élő csatorna nem érhető el.' })); return; }
    const now = Date.now(), T = S.rules ? S.rules.triage : null;
    for (const s of list.map(x => Object.assign({ tri: M.triageLink(x, T, now) }, x)).sort((a, b) => a.tri.rank - b.tri.rank).slice(0, 8)) {
      const st = s.tri.ink, chip = s.tri.hu;
      const where = String(s.cwd || '').split(/[\\/]/).filter(Boolean).pop() || s.id.slice(0, 8);
      const fired = (s.fired || []).slice(-2).map(f => '⚑ ' + f.id).join(' ');
      const info = [where, s.pack, s.model, s.turns + ' kör', s.tools + ' eszköz', s.refusals ? s.refusals + ' tiltás' : '', s.lastTool ? '› ' + s.lastTool : '', fired, s.tri.why].filter(Boolean).join(' · ');
      ul.append(el('li', { title: s.id + (s.lastPrompt ? '\n' + s.lastPrompt : '') + (s.ticket ? '\njegy: ' + s.ticket : '') },
        el('span', { class: 'fui-chip', 'data-state': st, 'data-triage': s.tri.state, text: chip }), el('span', { text: info }),
        s.live && s.working && !s.stopPending ? el('button', { type: 'button', class: 'fui-btn', 'data-andon': s.id, title: 'A futó kör leállítása', text: '■ Állj' }) : el('span', {})));
    }
  }
  // ------------------------------------------------------------------ 05 TANULÁS (P4): measured packs (E5), proposals (E12)
  const rate = v => (v == null ? '–' : Math.round(v * 100) + '%');
  const dash = v => (v == null ? '–' : String(v));
  async function loadLearn() {
    const [runs, learn] = await Promise.all([api('runs?pack=' + encodeURIComponent(S.pack.id)).catch(() => null), api('learn').catch(() => null)]);
    S.runs = runs; S.learn = learn; renderLearn();
  }
  function renderLearn() {
    const t = $('revs'); if (!t) return;
    $('runs-pack').textContent = S.pack.title || S.pack.id;
    t.replaceChildren();
    const sum = S.runs ? S.runs.summary : [];
    if (!sum.length) t.append(el('caption', { class: 'mz-empty', text: 'Ennek a csomagnak még nincs mért futása (a vrg-link moddal indítottak számítanak).' }));
    else {
      t.append(el('thead', {}, el('tr', {}, ...['változat', 'futás', 'zöld', 'utómunka', 'kör', 'eszköz', 'tiltás', 'perc', 'Ft'].map(h => el('th', { scope: 'col', text: h })))));
      const best = sum.filter(r => r.passRate != null && r.rev !== '?').reduce((a, b) => (!a || b.passRate > a.passRate ? b : a), null);
      t.append(el('tbody', {}, ...sum.map((r, i) => el('tr', { 'data-rev': r.rev, 'data-state': best && r.rev === best.rev ? 'active' : r.passRate != null && best && r.passRate < best.passRate ? 'warn' : '' },
        el('td', { title: r.rev === '?' ? 'A jegye nem ismert: a változat nem mérhető.' : r.rev, text: r.rev === '?' ? '? · jegy nélkül' : r.rev.slice(0, 6) + (i === sum.findIndex(x => x.rev !== '?') ? ' · mostani' : '') }), el('td', { text: String(r.runs) + (r.judged < r.runs ? ' (' + r.judged + ' ért.)' : '') }),
        el('td', { text: rate(r.passRate) }), el('td', { text: rate(r.reworkRate) }), el('td', { text: dash(r.turns) }), el('td', { text: dash(r.tools) }),
        el('td', { text: dash(r.refusals) }), el('td', { text: dash(r.minutes) }), el('td', { text: dash(r.costHuf) })))));
    }
    const ul = $('runs'); ul.replaceChildren();
    const runs = S.runs ? S.runs.runs : [];
    if (!runs.length) ul.append(el('li', { class: 'mz-empty', text: 'Nincs futás.' }));
    for (const r of runs.slice(0, 8)) {
      const v = r.verdict || {};
      const b = (key, val, txt, title) => el('button', { type: 'button', class: 'fui-btn', 'data-v': key, 'aria-pressed': String(key === 'rework' ? v.rework === true : v.tests === val), title, text: txt,
        onclick: () => verdict(r, key === 'rework' ? { tests: v.tests, rework: v.rework !== true } : { tests: v.tests === val ? null : val, rework: v.rework }) });
      ul.append(el('li', { 'data-id': r.id, title: r.id + (v.note ? '\n' + v.note : '') },
        el('span', { text: r.at.slice(5, 16).replace('T', ' ') + ' · ' + (r.rev || '?').slice(0, 6) + ' · ' + r.turns + ' kör · ' + r.refusals + ' tiltás' + (r.stops ? ' · ' + r.stops + ' megállítás' : '') + (r.ended ? '' : ' · fut') }),
        el('span', { class: 'mz-verdict' }, b('pass', 'pass', '✓', 'Zöldek a tesztek'), b('fail', 'fail', '✗', 'Elbuktak a tesztek'), b('rework', null, '↻', 'Utómunka kellett'))));
    }
    const pl = $('proposals'); pl.replaceChildren();
    const props = S.learn ? S.learn.proposals : [];
    const open = props.filter(p => p.status === 'open');
    $('learn-meta').textContent = open.length ? open.length + ' NYITOTT JAVASLAT' : 'MÉRÉS · JAVASLATOK';
    $('tanulas').setAttribute('data-state', open.length ? 'warn' : '');
    if (!props.length) pl.append(el('li', { class: 'mz-empty', text: 'Nincs javaslat: a futásokból még nem rajzolódik ki minta.' }));
    const KIND = { rule: ['SZABÁLY', 'warn'], switch: ['KAPCSOLÓ', 'active'], revert: ['VISSZA', 'alert'], note: ['DÖNTÉS', 'idle'] };
    for (const p of props.slice().sort((a, b) => (a.status === 'open' ? 0 : 1) - (b.status === 'open' ? 0 : 1))) {
      const k = KIND[p.kind] || ['?', 'idle'];
      pl.append(el('li', { 'data-id': p.id, 'data-kind': p.kind, 'data-status': p.status },
        el('span', {}, el('span', { class: 'fui-chip', 'data-state': k[1], text: k[0] }), ' ', el('b', { text: p.title })),
        el('span', { class: 'why', text: p.why }),
        el('span', { class: 'acts' },
          p.status === 'open' ? el('button', { type: 'button', class: 'fui-btn', 'data-act': 'accept', text: p.apply ? '✓ Elfogad és alkalmaz' : '✓ Tudomásul', onclick: () => decide(p, 'accept') }) : el('span', { class: 'fui-chip', 'data-state': 'idle', text: p.status === 'accepted' ? 'ELFOGADVA' : 'ELVETVE' }),
          p.status === 'open' ? el('button', { type: 'button', class: 'fui-btn', 'data-act': 'reject', text: '✗ Elvet', onclick: () => decide(p, 'reject') }) : null,
          el('button', { type: 'button', class: 'fui-btn', 'data-act': 'qrow', title: 'Sor a Döntésnaplóba (Stack/DECISIONS.md, a Stack írókapuján át)', text: '⧉ Q-sor', onclick: () => copy(p.qrow, 'A Q-sor') }))));
    }
  }
  async function verdict(run, v) {
    try {
      const r = await post('runs/verdict', { id: run.id, tests: v.tests, rework: v.rework, token: S.cfg.token });
      if (!r.ok) { toast(r.hu || 'Nem sikerült.', 'alert'); return; }
      await loadLearn();
    } catch (e) { toast('A szerver nem érhető el.', 'alert'); }
  }
  async function decide(p, decision) {
    try {
      const r = await post('learn', { id: p.id, decision, token: S.cfg.token });
      toast(r.hu || (r.ok ? 'Kész.' : 'Nem sikerült.'), r.ok ? '' : 'alert');
      if (r.ok && decision === 'accept' && p.apply) {     // the change landed on disk: read back what it touched
        if (p.kind === 'rule') S.rules = await api('rules').catch(() => S.rules);
        else { const l = await api('packs').catch(() => null); if (l) { S.packs = l.packs; S.refused = l.refused; const cur = S.packs.find(x => x.id === S.pack.id); if (cur && p.apply.pack === cur.id) setPack(clone(cur)); } }
        update(); renderRules();
      }
      await loadLearn();
    } catch (e) { toast('A szerver nem érhető el.', 'alert'); }
  }

  // ------------------------------------------------------------------ 04 FUTÁS: flight rules (E6)
  const OP_HU = { '>=': '≥', '>': '>' }, ACT_HU = { stop: '■ megállít', warn: '▲ figyelmeztet' };
  function renderRules() {
    const ul = $('rules'); if (!ul) return; ul.replaceChildren();
    const R = S.rules;
    if (!R || !R.rules) { ul.append(el('li', { class: 'mz-empty', text: 'Nincsenek repülési szabályok.' })); return; }
    for (const r of R.rules) {
      const val = el('input', { type: 'number', class: 'mz-input mz-num', min: '0', step: '1', value: String(r.value), 'aria-label': r.id + ' küszöb',
        oninput: e => { const v = Number(e.target.value); if (Number.isFinite(v) && v >= 0) { r.value = v; S.rulesDirty = true; $('rules-save').disabled = false; } } });
      ul.append(el('li', { title: r.note },
        el('input', { type: 'checkbox', checked: r.on, 'aria-label': r.id, onchange: e => { r.on = e.target.checked; S.rulesDirty = true; $('rules-save').disabled = false; } }),
        el('span', { text: (R.metrics && R.metrics[r.metric] || r.metric) + ' ' + OP_HU[r.op] }), val,
        el('span', { class: 'fui-chip', 'data-state': r.action === 'stop' ? 'alert' : 'warn', text: ACT_HU[r.action] })));
    }
    $('rules-save').disabled = !S.rulesDirty;
  }
  async function saveRules() {
    if (!S.rules) return;
    try {
      const r = await post('rules', { rules: { format: 'vrg-flight-rules', version: 1, triage: S.rules.triage, rules: S.rules.rules }, token: S.cfg.token });
      if (r.ok) { S.rules = Object.assign({ metrics: S.rules.metrics }, r); S.rulesDirty = false; renderRules(); renderRun(); }
      toast(r.hu || (r.ok ? 'Mentve.' : 'Nem sikerült.'), r.ok ? '' : 'alert');
    } catch (e) { toast('A szerver nem érhető el.', 'alert'); }
  }

  async function andon(target) {
    const n = target === '*' ? (S.link || []).filter(s => s.live).length : 1;
    if (target === '*' && !confirm('Leállítod ' + n + ' kapcsolt munkamenet futó körét?')) return;
    try {
      const r = await post('andon', { target, token: S.cfg.token });
      toast(r.ok ? (r.n ? 'Leállítás kérve: ' + r.n + ' munkamenet (a következő jelzésnél, ≤ 5 s).' : 'Nincs élő munkamenet ezen a néven.') : (r.hu || 'Nem sikerült.'), r.ok && r.n ? 'warn' : r.ok ? '' : 'alert');
    } catch (e) { toast('A szerver nem érhető el.', 'alert'); }
  }
  function stream() {
    if (!W.EventSource) return;
    const es = new EventSource('/api/stream');
    es.addEventListener('link', ev => { try { S.link = JSON.parse(ev.data).sessions || []; S.linkOn = true; renderLinked(); renderRun(); } catch (e) { /* a broken frame */ } });
    es.onerror = () => { S.linkOn = false; renderLinked(); };
  }

  function commands() {
    const list = [
      { hu: '01 Hol fut', key: '1', run: () => focusZone(1) }, { hu: '02 Mit kérsz', key: '2', run: () => focusZone(2) },
      { hu: '03 Hogyan induljon', key: '3', run: () => focusZone(3) }, { hu: '04 Mi fut most', key: '4', run: () => focusZone(4) },
      { hu: '05 Mit tanultunk', key: '5', run: () => focusZone(5) },
      { hu: 'Teljes Kokpit', key: 'K', run: openKokpit }, { hu: 'Frissítés', key: 'R', run: () => refresh(true) },
      { hu: 'Ellenőrzés (check-start, check-catalog)', key: '', run: runChecks }, { hu: 'Riasztások', key: '', run: () => openOverlay('alarms') },
      { hu: 'Parancs másolása', key: '', run: () => S.cmd && copy(S.cmd.text, 'A parancs') }, { hu: 'Prompt másolása', key: '', run: () => copy($('prompt-out').textContent, 'A prompt') },
      { hu: 'Csomag mentése', key: '', run: savePack }, { hu: 'Új csomag', key: '', run: newPack },
      { hu: 'Andon: mindent leállít', key: '', run: () => andon('*') },
    ];
    for (const w of S.wl.filter(x => x.kind !== 'cloud')) list.push({ hu: 'Munkavonal: ' + w.name, key: '', run: () => choose(w) });
    for (const p of S.packs) list.push({ hu: 'Csomag: ' + p.title, key: '', run: () => selectPack(p.id) });
    for (const t of M.TARGETS) list.push({ hu: 'Cél: ' + M.HU.target[t], key: '', run: () => { S.pack.session.target = t; changed(true); } });
    return list;
  }
  let palSel = 0, palItems = [];
  function renderPalette() {
    const q = $('pal-in').value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    palItems = commands().filter(c => c.hu.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(q)).slice(0, 14);
    palSel = Math.min(palSel, Math.max(0, palItems.length - 1));
    const ul = $('pal-list'); ul.replaceChildren();
    palItems.forEach((c, i) => ul.append(el('li', { class: 'fui-menu__row', role: 'option', 'aria-current': i === palSel ? 'true' : null, 'aria-selected': String(i === palSel),
      onclick: () => runPal(i) }, el('span', { text: c.hu }), el('span', { class: 'fui-menu__key', text: c.key }))));
  }
  function runPal(i) { const c = palItems[i]; $('palette').hidden = true; if (c) c.run(); }
  function openPalette() { $('pal-in').value = ''; palSel = 0; openOverlay('palette'); renderPalette(); }

  function onKey(e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); if ($('palette').hidden) openPalette(); else closeOverlays(); return; }
    if (kp) {   // the Kokpit has its own keys (Esc inside it calls onClose); Esc anywhere else closes it too
      if (e.key === 'Escape' && !$('kokpit-host').contains(e.target)) { e.preventDefault(); closeKokpit(); }
      return;
    }
    if (e.key === 'Escape') { if (closeOverlays()) { e.preventDefault(); return; } if (D.activeElement && D.activeElement !== D.body) D.activeElement.blur(); return; }
    if (!$('palette').hidden) {
      if (e.key === 'ArrowDown') { e.preventDefault(); palSel = Math.min(palItems.length - 1, palSel + 1); renderPalette(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); palSel = Math.max(0, palSel - 1); renderPalette(); }
      else if (e.key === 'Enter') { e.preventDefault(); runPal(palSel); }
      return;
    }
    const t = e.target, typing = t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.isContentEditable);
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^[1-5]$/.test(e.key)) { e.preventDefault(); focusZone(Number(e.key)); }
    else if (e.key === '/') { e.preventDefault(); $('req').focus(); }
    else if (e.key === 'k' || e.key === 'K') { e.preventDefault(); openKokpit(); }
    else if (e.key === 'm' || e.key === 'M') { e.preventDefault(); const r = $('worklines').querySelector('[aria-current="true"]') || $('worklines').querySelector('.fui-menu__row'); if (r) { r.focus(); r.scrollIntoView({ block: 'nearest' }); } }
    else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); refresh(true); }
    else if (e.key === 'Enter' && (!t || t === D.body || t.classList.contains('mz-zone'))) { if (S.verdict === 'go') { e.preventDefault(); launch(); } }
  }

  // ------------------------------------------------------------------ packs
  function selectPack(id) {
    const p = S.packs.find(x => x.id === id);
    if (!p) return;
    setPack(clone(p)); update(); scheduleGate(0); toast('Csomag: ' + p.title); loadLearn();
  }
  function newPack() { setPack(M.blankPack()); update(); $('pack-title').focus(); $('pack-title').select(); }
  async function savePack() {
    const out = packOut();
    out.title = $('pack-title').value.trim() || out.title;
    if (out.id === 'uj' || !S.packs.some(p => p.id === out.id) && out.id !== M.slug(out.title)) out.id = M.slug(out.title);
    const r = await post('packs', { pack: out }).catch(() => ({ ok: false, hu: 'A szerver nem érhető el.' }));
    if (!r.ok) { toast(r.hu || 'Nem sikerült menteni.', 'alert'); return; }
    S.pack = M.readPack(r.pack); S.ws = E.readWorkspace(r.pack.prompt.workspace) || S.ws;
    const l = await api('packs').catch(() => null); if (l) { S.packs = l.packs; S.refused = l.refused; }
    update(); toast('Mentve: control/launch/' + r.pack.id + '.json');
  }
  function downloadPack() {
    const out = packOut();
    const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(out, null, 2) + '\n'], { type: 'application/json' })), download: out.id + '.json' });
    D.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  // ------------------------------------------------------------------ data
  async function loadEnv() {
    try { S.env = await api('env?account=' + S.pack.session.account); } catch (e) { S.env = null; }
    update();
  }
  async function runChecks() {
    const out = $('checks-out'); out.hidden = false; out.replaceChildren(el('span', { class: 'mz-empty', text: 'Ellenőrzés fut…' }));
    const r = await post('checks', {}).catch(() => null);
    out.replaceChildren();
    if (!r || !r.ok) { out.append(el('span', { class: 'fui-chip', 'data-state': 'alert', text: 'Az ellenőrzés nem futott le.' })); return; }
    for (const c of r.checks) out.append(el('div', {}, el('span', { class: 'fui-chip', 'data-state': c.exit ? 'alert' : 'active', text: c.script + ' · ' + (c.exit ? 'HIBA' : 'OK') }), el('pre', { class: 'mz-pre', text: c.tail.join('\n') })));
  }
  async function refresh(all) {
    const get = (p, d) => api(p).catch(() => d);
    if (all) {
      const [sit, wl, mods, sig] = await Promise.all([get('situation', S.sit), get('worklines', { worklines: S.wl }), get('mods', { mods: S.mods }), get('signals', S.signals)]);
      S.sit = sit; S.wl = wl.worklines || []; S.mods = mods.mods || []; S.profiles = mods.profiles || S.profiles; S.signals = sig;
      const l = await get('packs', null); if (l) { S.packs = l.packs; S.refused = l.refused; }
    }
    const [ss, nt] = await Promise.all([get('sessions', S.sessions), all ? get('night', S.night) : Promise.resolve(S.night)]);
    S.sessions = ss; S.night = nt;
    renderRun();
    if (all) { update(); tick($('readouts')); loadLearn(); }
  }

  function wire() {
    $('req').addEventListener('input', e => { prompt().text = e.target.value; changed(); });
    $('pack-sel').addEventListener('change', e => selectPack(e.target.value));
    $('pack-title').addEventListener('input', e => { S.pack.title = e.target.value.slice(0, 80); persist(); });
    $('pack-save').addEventListener('click', savePack);
    $('pack-new').addEventListener('click', newPack);
    $('preset').addEventListener('change', e => {
      const p = C.PRESETS.concat(S.ws.presets || []).find(x => x.id === e.target.value);
      if (p) { prompt().pick = E.clean(p.pick); changed(); toast('Sablon: ' + p.hu); }
    });
    $('kokpit-open').addEventListener('click', openKokpit);
    $('launch').addEventListener('click', launch);
    $('copy-cmd').addEventListener('click', () => S.cmd && copy(S.cmd.text, 'A parancs'));
    $('copy-prompt').addEventListener('click', () => copy($('prompt-out').textContent, 'A prompt'));
    $('dl-pack').addEventListener('click', downloadPack);
    $('refresh').addEventListener('click', () => refresh(true));
    $('checks').addEventListener('click', runChecks);
    $('palette-btn').addEventListener('click', openPalette);
    $('master').addEventListener('click', () => openOverlay('alarms'));
    $('andon-all').addEventListener('click', () => andon('*'));
    $('rules-save').addEventListener('click', saveRules);
    $('lane-form').addEventListener('submit', addLane);
    $('mod-profile').addEventListener('change', e => { const p = S.profiles.find(x => x.id === e.target.value); M.applyProfile(S.pack, p || null); changed(true); if (p) toast('Mod profil: ' + p.title); });
    $('linked').addEventListener('click', e => { const b = e.target.closest('[data-andon]'); if (b) andon(b.getAttribute('data-andon')); });
    $('pal-in').addEventListener('input', () => { palSel = 0; renderPalette(); });
    for (const b of D.querySelectorAll('[data-close]')) b.addEventListener('click', closeOverlays);
    for (const o of D.querySelectorAll('.mz-overlay:not(.mz-overlay--kp)')) o.addEventListener('click', e => { if (e.target === o) closeOverlays(); });
    $('iso').addEventListener('click', e => { const g = e.target.closest('[data-id]'); if (g) pickLayer(g.getAttribute('data-id')); });
    $('iso').addEventListener('keydown', e => { const g = e.target.closest('[data-id]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pickLayer(g.getAttribute('data-id')); } });
    D.addEventListener('keydown', onKey);
    const lv = FUI.seg.mount($('level-seg'), { label: 'Szint', value: S.ws.level, options: [{ value: 'alap', hu: 'Alap' }, { value: 'halado', hu: 'Haladó' }, { value: 'pro', hu: 'Pro' }],
      onChange: v => { S.ws.level = v; update(); } });
    segs.level = lv;
    const clock = () => { $('clock').textContent = new Date().toLocaleTimeString('hu-HU', { hour12: false }); };
    clock(); setInterval(clock, 1000);
    let n = 0;
    setInterval(() => { if (D.hidden) return; n++; refresh(n % 6 === 0); }, 5000);
  }

  async function start() {
    if (!E || !C || !P || !M || !FUI.seg) { D.body.prepend(el('p', { class: 'fui-chip', 'data-state': 'alert', text: 'A Vezérlőmező moduljai nem töltődtek be.' })); return; }
    S.cfg = await api('config').catch(() => S.cfg);
    const saved = lsGet(LS_KEY);
    const [sit, wl, mods, sig, l, ss, nt, la] = await Promise.all(['situation', 'worklines', 'mods', 'signals', 'packs', 'sessions', 'night', 'launches'].map(p => api(p).catch(() => null)));
    S.sessions = ss; S.night = nt; S.sit = sit; S.launches = la ? la.launches : []; S.wl = (wl && wl.worklines) || []; S.mods = (mods && mods.mods) || []; S.profiles = (mods && mods.profiles) || []; S.signals = sig;
    if (l) { S.packs = l.packs; S.refused = l.refused; }
    setPack(M.readPack(saved) || S.packs[0] || M.blankPack());
    $('req').value = prompt().text;
    mountSession(); wire();
    if (segs.level) segs.level.set(S.ws.level, true);
    await loadEnv();
    S.rules = await api('rules').catch(() => null);
    renderRun(); renderLaunches(); renderLinked(); renderRules(); stream(); loadLearn();
    scheduleGate(0);
    if (FUI.mosaic) { try { FUI.mosaic.mount({ amount: 0.35, glow: 0.12, cell: 6, avoid: '.mz-zone, .mz-head, [data-fui-avoid]' }); } catch (e) { /* decoration only */ } }
  }

  // the request box follows the pack when it changes from elsewhere (pack switch, Kokpit)
  const baseUpdate = update;
  update = function () { baseUpdate(); const r = $('req'); if (r && D.activeElement !== r && r.value !== prompt().text) r.value = prompt().text; };

  W.VRGMezoPage = { state: () => S };
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
})();
