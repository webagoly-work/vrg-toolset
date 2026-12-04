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
    pack: null, ws: null, gate: null, stack: null, env: null, acks: new Set(), layer: 'repo', station: null, checks: [], verdict: 'nogo', cmd: null, assembled: null,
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
    // P6 E8: a work line with its own .vrg-workpoint.json brings its launch pack and mod profile with it
    const wp = w.workpoint && w.workpoint.ok ? w.workpoint : null;
    const notes = [];
    if (wp && wp.pack && wp.pack !== S.pack.id) {
      const p = S.packs.find(x => x.id === wp.pack);
      if (p) { setPack(clone(p)); notes.push('csomag: ' + p.title); loadLearn(); } else notes.push('a csomag (' + wp.pack + ') nincs meg');
    }
    if (wp && wp.profile && S.pack.mods.profile !== wp.profile) {
      const prof = S.profiles.find(x => x.id === wp.profile);
      if (prof) { M.applyProfile(S.pack, prof); notes.push('mod profil: ' + prof.title); } else notes.push('a profil (' + wp.profile + ') nincs meg');
    }
    if (w.kind === 'free') S.pack.workpoint = { kind: 'free', worktree: null, cwd: '.' };
    else S.pack.workpoint = { kind: 'repo', worktree: w.isMain ? null : w.name, cwd: S.pack.workpoint.kind === 'free' ? '.' : S.pack.workpoint.cwd };
    if (notes.length) toast('Munkapont · ' + w.name + ': ' + notes.join(' · '), notes.some(n => n.includes('nincs meg')) ? 'warn' : '');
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
        if (w.workpoint) tags.append(el('span', { class: 'fui-chip', 'data-state': w.workpoint.ok ? 'active' : 'warn', 'data-wp': '',
          title: w.workpoint.ok ? 'Munkapont (.vrg-workpoint.json): ' + [w.workpoint.pack, w.workpoint.profile].filter(Boolean).join(' · ') + (w.workpoint.note ? '\n' + w.workpoint.note : '') : w.workpoint.hu,
          text: w.workpoint.ok ? '▣ ' + (w.workpoint.pack || w.workpoint.profile) : '▣ ?' }));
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
  // P6 E8: the chosen work line's .vrg-workpoint.json — what it says, and saving the board's current pack + profile into it
  function renderWorkpoint() {
    const box = $('workpoint'); if (!box) return; box.replaceChildren();
    const w = M.workpointOf(S.pack, S.wl);
    if (!w || w.kind !== 'local' || w.alarm === 'backup') { box.hidden = true; return; }
    box.hidden = false;
    const wp = w.workpoint;
    const same = wp && wp.ok && (wp.pack || '') === S.pack.id && (wp.profile || '') === (S.pack.mods.profile || '');
    box.append(el('span', { class: 'fui-label', text: 'Munkapont' }),
      el('span', { class: 'mz-wp__txt', title: w.path + '\\.vrg-workpoint.json', text: !wp ? 'nincs saját (.vrg-workpoint.json)' : !wp.ok ? wp.hu : [wp.pack && 'csomag ' + wp.pack, wp.profile && 'profil ' + wp.profile].filter(Boolean).join(' · ') }),
      el('button', { type: 'button', class: 'fui-btn', id: 'wp-save', disabled: same || !S.packs.some(p => p.id === S.pack.id),
        title: S.packs.some(p => p.id === S.pack.id) ? 'A mostani csomag (' + S.pack.id + ') és mod profil (' + (S.pack.mods.profile || 'egyéni') + ') legyen ennek a munkavonalnak a sajátja' : 'Előbb mentsd a csomagot.',
        text: same ? '✓ Ez a sajátja' : '⤓ Legyen ez a sajátja', onclick: () => saveWorkpoint(w) }));
  }
  async function saveWorkpoint(w) {
    const r = await post('workpoint', { id: w.id, pack: S.pack.id, profile: S.pack.mods.profile || '', token: S.cfg.token }).catch(() => ({ ok: false, hu: 'A szerver nem érhető el.' }));
    toast(r.hu || (r.ok ? 'Mentve.' : 'Nem sikerült.'), r.ok ? '' : 'alert');
    if (r.ok) { w.workpoint = r.workpoint; const l = await api('worklines').catch(() => null); if (l) S.wl = l.worklines || S.wl; update(); }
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
  // P8: the pack's fence as this work line makes it (M.fenceResolve), editable: × takes an entry out, the field adds one.
  // vrg-guard holds the writable folders, Claude Code's permissions.deny the commands; the preflight's "fence" row judges it.
  let fenceInput = null;
  function renderFence() {
    const f = $('fence'); f.replaceChildren();
    const fz = M.fenceResolve(S.pack, S.wl);
    const drop = (key, i) => () => { S.pack.fence[key] = S.pack.fence[key].filter((_, j) => j !== i); changed(true); };
    const x = (key, i, what) => el('button', { type: 'button', class: 'mz-x', 'aria-label': what + ' törlése', title: 'Törlés a csomagból', onclick: drop(key, i) }, '×');
    const one = p => M.fenceResolve(Object.assign({}, S.pack, { fence: { writable: [p], deny: [] } }), S.wl).writable[0];
    S.pack.fence.writable.forEach((p, i) => f.append(el('div', { class: 'mz-fence-row', 'data-kind': 'writable' },
      el('span', { title: 'Írható: ' + p }, '✎ ' + (one(p) || p)), x('writable', i, p))));
    if (!S.pack.fence.writable.length) f.append(el('div', { class: 'mz-fence-row', 'data-kind': 'readonly' }, el('span', { text: '✎ sehová (csak olvasható; a temp mappa marad)' })));
    S.pack.fence.deny.forEach((d, i) => f.append(el('div', { class: 'mz-fence-row', 'data-kind': 'deny' }, el('span', { class: 'deny', title: 'Tiltott parancs (a Claude Code engedélyei és a vrg-guard)' }, '⊘ ' + d), x('deny', i, d))));
    for (const pr of fz.problems) f.append(el('div', { class: 'mz-fence-row', 'data-state': 'alert' }, el('span', { text: '▲ ' + pr })));
    if (!fenceInput) fenceInput = el('input', { type: 'text', class: 'mz-input', id: 'fence-add', maxlength: '200', placeholder: '{workpoint}\\Mobile  ·  git push*', 'aria-label': 'Kerítés: új írható mappa vagy tiltott parancs' });
    const add = key => () => {
      const v = fenceInput.value.trim();
      if (!v) return;
      if (!S.pack.fence[key].includes(v)) S.pack.fence[key] = S.pack.fence[key].concat(v).slice(0, key === 'writable' ? 12 : 24);
      fenceInput.value = ''; changed(true);
    };
    f.append(el('div', { class: 'mz-fence-add' }, fenceInput,
      el('button', { type: 'button', class: 'fui-btn', id: 'fence-add-w', onclick: add('writable') }, '+ írható'),
      el('button', { type: 'button', class: 'fui-btn', id: 'fence-add-d', onclick: add('deny') }, '+ tiltás')));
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
  // P6 E14: the Stack-first station — the request's VRG Stack anchors, and which of them go into the session (vrg-link)
  function renderStack() {
    const box = $('stack'); if (!box) return; box.replaceChildren();
    const st = S.stack, cfg = S.pack.prompt.stack;
    const inj = el('input', { type: 'checkbox', id: 'stack-inject', checked: cfg.inject, onchange: e => { cfg.inject = e.target.checked; changed(); } });
    box.append(el('div', { class: 'mz-stack__head' }, el('span', { class: 'fui-label fui-label--strong', text: 'Stack · horgonyok' }),
      el('label', { class: 'mz-stack__inj', title: 'A kiválasztott horgonyok a munkamenet rendszerpromptjába kerülnek (a vrg-link modon át, prompt.compose)' }, inj, el('span', { text: 'a munkamenetbe' }))));
    if (!prompt().text.trim()) { box.append(el('span', { class: 'mz-empty', text: 'Írj kérést: a Stack megmutatja, hol él a munka.' })); return; }
    if (!st) { box.append(el('span', { class: 'mz-empty', text: 'Stack: keres…' })); return; }
    if (!st.available) { box.append(el('span', { class: 'fui-chip', 'data-state': 'idle', text: st.hu || 'A Stack nem érhető el.' })); return; }
    if (!st.anchors.length) { box.append(el('span', { class: 'mz-empty', text: 'A Stack nem talált horgonyt.' })); return; }
    const chosen = new Set(M.stackPick(S.pack, st.anchors).map(a => a.id));
    const ul = el('ul', { class: 'mz-stack__list' });
    for (const a of st.anchors) {
      const cb = el('input', { type: 'checkbox', checked: chosen.has(a.id), 'data-anchor': a.id, onchange: () => {
        cfg.pick = [...ul.querySelectorAll('input[data-anchor]')].filter(x => x.checked).map(x => x.getAttribute('data-anchor')).slice(0, 6);
        changed();
      } });
      ul.append(el('li', { 'data-on': String(chosen.has(a.id) && cfg.inject) }, el('label', { title: [a.brief, a.path].filter(Boolean).join('\n') }, cb,
        el('code', { text: a.id }), el('span', { text: a.title }), a.kind ? el('small', { text: a.kind + (a.state ? ' · ' + a.state : '') }) : null)));
    }
    box.append(ul, el('small', { class: 'fui-dim', text: (st.how ? st.how + ' · ' : '') + (cfg.inject ? chosen.size + ' horgony megy a munkamenetbe' : 'csak megjelenítve') }));
  }
  let gateTimer = 0, gateSeq = 0;
  let gateApplied = 0;
  function scheduleGate(ms) {
    clearTimeout(gateTimer);
    gateTimer = setTimeout(async () => {
      const text = prompt().text;
      if (!text.trim()) { S.gate = null; S.stack = null; update(); return; }
      const seq = ++gateSeq;
      try {
        const a = E.assemble(prompt(), { target: wsTarget() });
        const [g, st] = await Promise.all([post('gate', { request: text, text: a.text, mode: S.pack.prompt.gateMode }), api('stack?q=' + encodeURIComponent(text.slice(0, 2000))).catch(() => null)]);
        // a newer answer wins; while dictating, an older one still shows (the text grows faster than the Előszűrő answers)
        if (seq < gateApplied || (seq !== gateSeq && !S.dictating)) return;
        gateApplied = seq; S.gate = g; S.stack = st;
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
      // P8: the mod's blocks (blocks.json): untick to switch one off for this pack; locked ones stay on
      if (m && m.blocks && m.blocks.length && S.pack.mods.use.includes(n)) {
        const off = new Set((S.pack.mods.off || {})[n] || []);
        box.append(el('div', { class: 'mz-blocks', 'data-mod': n }, ...m.blocks.map(b => el('label', { class: 'mz-block', 'data-locked': String(b.locked), title: b.locked ? 'Zárolt: mindig be van kapcsolva.' : 'Kikapcsolható ennél a csomagnál.' },
          el('input', { type: 'checkbox', 'data-block': b.id, checked: b.locked || !off.has(b.id), disabled: b.locked, onchange: e => {
            const now = new Set((S.pack.mods.off || {})[n] || []);
            if (e.target.checked) now.delete(b.id); else now.add(b.id);
            S.pack.mods.off = Object.assign({}, S.pack.mods.off || {}, { [n]: [...now].sort() });
            if (!now.size) delete S.pack.mods.off[n];
            if (!Object.keys(S.pack.mods.off).length) delete S.pack.mods.off;   // an empty choice leaves the pack (and its revision) as it was
            changed(true);
          } }),
          el('span', { text: (b.locked ? '🔒 ' : '') + b.id }), el('small', { text: b.hu })))));
      }
    }
  }
  // P7 E10: the phone's mirror shows the pack and preflight this page shows (the board itself has no pack); sent when it changes
  let mirrorSig = '', mirrorTimer = 0;
  function mirrorPreflight() {
    if (!S.cfg || !S.cfg.token) return;
    const body = { pack: S.pack.id || '', verdict: S.verdict, checks: S.checks.map(c => ({ id: c.id, state: c.state, hu: c.hu })) };
    const sig = JSON.stringify(body);
    if (sig === mirrorSig) return;
    mirrorSig = sig; clearTimeout(mirrorTimer);
    mirrorTimer = setTimeout(() => { post('mirror/preflight', Object.assign({ token: S.cfg.token }, body)).catch(() => {}); }, 800);
  }
  function renderPreflight() {
    const pick = E.clean(prompt().pick);
    S.checks = M.preflight({ pack: S.pack, worklines: S.wl, request: prompt().text, check: E.check(pick), gate: S.gate && S.gate.ok ? S.gate : null, mods: S.mods, accounts: S.sit ? S.sit.accounts : null,
      anchors: S.stack && S.stack.available ? S.stack.anchors : undefined });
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
    renderOffer();
    mirrorPreflight();
    const startable = S.pack.session.target === 'terminal' || S.pack.session.target === 'karanten';
    $('launch').textContent = startable ? (S.cfg.canLaunch ? '▶ INDÍTÁS' : '▶ INDÍTÁS (próba)') : '⧉ MÁSOLÁS';
    $('launch').title = !startable ? 'Ez a cél másolható szöveget kap.' : S.pack.session.target === 'karanten' ? 'Windows Sandbox a munkavonal HEAD-jének másolatával; az eredmény patch-ként jön vissza.' : S.cfg.canLaunch ? 'Új terminálfül a munkaponton; a promptot a vrg-link adja be (nélküle a vágólapon van).' : 'Próbaindítás: a jegy elkészül, semmi sem indul (nem Windows, vagy demó).';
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
          Array.isArray(c.last) && c.last.length ? el('div', { class: 'mz-card__meta', title: c.last.join('\n'), text: '› ' + c.last[c.last.length - 1] }) : null,
          sessionActs(String(c.id).split(':').pop())));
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

  // ------------------------------------------------------------------ P7 E11: voice into the request box
  // The Asztal's dictation (Dashboard/page/voice.js) over voice-bridge.js: hold the key (F9) in the Kérés box and the words arrive live
  // (voice.js fires an input event only for the final); each partial is read from the box, so the Előszűrő judges the text as it grows.
  const VOICE_VERD = { context: 'VRG-kontextus', independent: 'önálló', unsure: 'bizonytalan' };
  function renderVoice() {
    const V = W.VRGVoice, box = $('voice-state'), btn = $('voice-btn'); if (!box || !btn) return;
    if (!V) { box.textContent = 'A diktálás nem töltődött be.'; btn.disabled = true; return; }
    const st = V.state();
    btn.setAttribute('aria-pressed', String(!!st.enabled)); btn.setAttribute('data-state', S.dictating ? 'warn' : st.enabled ? 'active' : '');
    box.replaceChildren();
    if (S.dictating) {
      const g = S.gate;
      box.append(el('span', { class: 'fui-chip', 'data-state': 'warn', text: 'DIKTÁLÁS' }), ' az Előszűrő élőben: ',
        el('b', { 'data-voice-verdict': g ? g.effective : '', text: g ? VOICE_VERD[g.effective] || g.effective : '…' }));
    } else if (!st.enabled) box.textContent = 'Diktálás: ki (kattints a 🎤-ra).';
    else box.textContent = st.hint ? 'Diktálás: ' + st.hint : (st.ready ? 'Tartsd nyomva: ' + st.key + ' a Kérés mezőben (Esc: mégse) · ' + (st.engine || '') : 'A beszédmotor töltődik…') + (st.mic ? '' : ' · nincs mikrofon');
  }
  function wireVoice() {
    const V = W.VRGVoice, btn = $('voice-btn'); if (!V || !btn) { renderVoice(); return; }
    const req = $('req');
    V.on('start', d => { if (d.mode === 'dictate' && D.activeElement === req) { S.dictating = true; renderVoice(); } });
    V.on('partial', () => { if (S.dictating) { prompt().text = req.value; scheduleGate(150); } });
    const done = () => { if (!S.dictating) return; S.dictating = false; prompt().text = req.value; changed(); setTimeout(renderVoice, 300); };   // Esc restores the box without an input event
    V.on('final', done); V.on('stop', done); V.on('error', d => { done(); if (d && d.hu) toast(d.hu, 'alert'); });
    // a click toggles the engine; holding the button (over 350 ms) dictates into the box, as the Asztal's 🎤
    let held = null, timer = null;
    btn.addEventListener('pointerdown', () => { timer = setTimeout(() => { timer = null; if (V.state().enabled) held = V.hold(req); }, 350); });
    const up = async () => {
      if (timer) { clearTimeout(timer); timer = null; const on = !V.state().enabled; btn.disabled = true; try { await V.enable(on); } finally { btn.disabled = false; renderVoice(); } return; }
      if (held) { const r = held; held = null; r(); }
    };
    btn.addEventListener('pointerup', up); btn.addEventListener('pointerleave', () => { if (held) up(); });
    renderVoice();
    setInterval(() => { if (!S.dictating) renderVoice(); }, 3000);
  }

  // ------------------------------------------------------------------ P6 E1 + E4: what Claude Code itself runs, and one session's timeline
  const uuidOf = id => (/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.exec(String(id || '')) || [])[0] || '';
  const agentOf = uuid => ((S.agents && S.agents.agents) || []).find(a => a.id === uuid) || null;
  const AG_STATE = { busy: 'active', idle: 'idle', completed: 'idle' };
  // the row of acts under a session: its Claude Code agent (E1), the Munkavászon (E4), the timeline when vrg-link reports it
  function sessionActs(id, compact) {
    const uuid = uuidOf(id); if (!uuid) return null;
    const a = agentOf(uuid), linked = (S.link || []).some(x => x.id === uuid);
    const canvas = S.cfg && S.cfg.canvas;
    return el('div', { class: 'mz-card__acts' },
      a && !compact ? el('span', { class: 'fui-chip', 'data-state': AG_STATE[a.status] || 'idle', title: 'claude agents: ' + a.kind + (a.name ? ' · ' + a.name : ''), text: (a.kind === 'background' ? 'háttér' : 'terminál') + ' · ' + (a.status || '?') }) : null,
      canvas ? el('a', { class: 'fui-btn', href: canvas + '#s=' + uuid, target: '_blank', rel: 'noopener', 'data-canvas': uuid, title: 'A Munkavászon ezt a munkamenetet nyitja meg (START O → N indítja)', text: compact ? '⏵' : '⏵ Munkavászon' }) : null,
      linked ? el('button', { type: 'button', class: 'fui-btn', 'data-trail': uuid, 'aria-expanded': String(S.trailId === uuid), text: S.trailId === uuid ? '▾ Idővonal' : '▸ Idővonal' }) : null,
      a && !compact ? el('button', { type: 'button', class: 'fui-btn', 'data-copy': 'claude attach ' + (a.name || a.id), title: 'Bemásolja; egy terminálban futtasd (az attach átveszi azt a terminált)', text: '⧉ attach' }) : null);
  }
  async function loadAgents() { S.agents = await api('agents').catch(() => null); renderAgents(); renderRun(); renderLinked(); }
  function renderAgents() {
    const ul = $('agents'); if (!ul) return; ul.replaceChildren();
    const g = S.agents;
    if (!g || !g.available) { ul.append(el('li', { class: 'mz-empty', text: (g && g.hu) || 'A claude agents nem érhető el.' })); return; }
    const known = new Set(((S.sessions && S.sessions.cards) || []).map(c => uuidOf(c.id)).concat((S.link || []).map(x => x.id)));
    const rest = g.agents.filter(a => !known.has(a.id)).sort((x, y) => (x.status === 'completed') - (y.status === 'completed') || String(y.startedAt).localeCompare(String(x.startedAt)));
    if (!rest.length) { ul.append(el('li', { class: 'mz-empty', text: g.agents.length ? 'Mind látszik a kártyák közt (' + g.agents.length + ').' : 'Nincs futó Claude Code munkamenet.' })); return; }
    for (const a of rest.slice(0, 8)) ul.append(el('li', { title: a.id + (a.pid ? ' · pid ' + a.pid : '') },
      el('span', { class: 'fui-chip', 'data-state': AG_STATE[a.status] || 'idle', text: a.status || '?' }),
      el('span', { class: 'mz-agents__what', text: [a.name || a.id.slice(0, 8), a.where, a.kind === 'background' ? 'háttér' : a.kind, (a.startedAt || '').slice(11, 16)].filter(Boolean).join(' · ') }),
      el('span', { class: 'mz-agents__acts' },
        el('button', { type: 'button', class: 'fui-btn', 'data-copy': 'claude logs ' + (a.name || a.id), title: 'A munkamenet naplója (bemásolja)', text: '⧉ logs' }),
        a.status !== 'completed' ? el('button', { type: 'button', class: 'fui-btn', 'data-copy': 'claude attach ' + (a.name || a.id), title: 'Csatlakozás egy terminálban (bemásolja)', text: '⧉ attach' }) : null,
        S.cfg && S.cfg.canvas ? el('a', { class: 'fui-btn', href: S.cfg.canvas + '#s=' + a.id, target: '_blank', rel: 'noopener', text: '⏵' , title: 'Munkavászon' }) : null)));
  }
  // E4: the timeline strip of one linked session: each report a mark on its time, refusals and stops in the status inks
  const TRAIL_MARK = { start: ['◆', ''], prompt: ['✎', ''], 'turn-start': ['▶', ''], 'turn-end': ['■', 'active'], tool: ['│', ''], rule: ['⚑', 'warn'], andon: ['■', 'alert'], end: ['◇', ''] };
  const TRAIL_HU = { start: 'indult', prompt: 'kérés', 'turn-start': 'kör kezdete', 'turn-end': 'kör vége', tool: 'eszköz', rule: 'repülési szabály', andon: 'andon (leállítás)', end: 'vége' };
  async function toggleTrail(uuid) {
    if (S.trailId === uuid) { S.trailId = null; S.trail = null; renderTrail(); renderRun(); renderLinked(); return; }
    S.trailId = uuid; S.trail = await api('trail?session=' + encodeURIComponent(uuid)).catch(() => null);
    renderTrail(); renderRun(); renderLinked();
  }
  function renderTrail() {
    const box = $('trail'); if (!box) return; box.replaceChildren();
    const t = S.trail;
    box.hidden = !S.trailId;
    if (!S.trailId) return;
    const head = el('div', { class: 'mz-trail__head' }, el('span', { class: 'fui-label fui-label--strong', text: 'Idővonal · ' + S.trailId.slice(0, 8) }),
      el('button', { type: 'button', class: 'fui-btn', 'data-trail': S.trailId, text: '✕' }));
    box.append(head);
    if (!t || !t.ok) { box.append(el('p', { class: 'mz-empty', text: (t && t.hu) || 'Az idővonal nem érhető el.' })); return; }
    const ev = t.events; if (!ev.length) { box.append(el('p', { class: 'mz-empty', text: 'Még nincs jelentés.' })); return; }
    const t0 = ev[0].at, span = ev[ev.length - 1].at - t0;
    const even = span < 1000;   // reports that came at once (a replay, the fixtures) spread evenly
    const row = el('div', { class: 'mz-trail__row', role: 'list' });
    ev.forEach((e, i) => {
      const [g, st] = e.denied ? ['✕', 'alert'] : TRAIL_MARK[e.kind] || ['·', ''];
      const state = e.denied ? 'alert' : e.kind === 'turn-end' && e.reason && e.reason !== 'completed' && e.reason !== 'end_turn' ? 'warn' : st;
      const x = even ? (ev.length > 1 ? i / (ev.length - 1) : 0) : (e.at - t0) / span;
      const what = TRAIL_HU[e.kind] + (e.tool ? ': ' + e.tool : '') + (e.denied ? ' — TILTVA' : '') + (e.reason ? ' (' + e.reason + ')' : '') + (e.rule ? ': ' + e.rule + ' → ' + e.action : '') + (e.text ? ': ' + e.text : '');
      row.append(el('span', { class: 'mz-trail__m', role: 'listitem', 'data-state': state || null, 'data-kind': e.kind, style: 'left:' + (x * 100).toFixed(2) + '%', title: new Date(e.at).toLocaleTimeString('hu-HU', { hour12: false }) + ' · ' + what, text: g }));
    });
    box.append(row, el('div', { class: 'mz-trail__axis' }, el('span', { text: new Date(t0).toLocaleTimeString('hu-HU', { hour12: false }).slice(0, 5) }),
      el('span', { text: ev.length + ' jelentés' + (ev.filter(e => e.denied).length ? ' · ' + ev.filter(e => e.denied).length + ' tiltás' : '') }),
      el('span', { text: new Date(ev[ev.length - 1].at).toLocaleTimeString('hu-HU', { hour12: false }).slice(0, 5) })));
  }

  // ------------------------------------------------------------------ 06 TELEMETRIA (P6 E13)
  const SVG_NS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs, ...kids) {
    const n = D.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v != null && v !== false) n.setAttribute(k, String(v));
    for (const k of kids.flat()) if (k != null && k !== false) n.append(k.nodeType ? k : D.createTextNode(String(k)));
    return n;
  }
  const ROLE_HU = { quality: 'minőség', observer: 'megfigyelő' };
  const roleCls = r => 'mz-s' + (['quality', 'observer'].indexOf(r) + 1 || 3);
  const tms = s => Date.parse(s);   // local times without a zone: the browser reads them as local, as they were written
  const hhmm = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  async function loadTele(night) {
    S.tele = await api('telemetry' + (night ? '?night=' + night : '')).catch(() => ({ available: false, hu: 'A telemetria nem érhető el.' }));
    renderTele();
  }
  function renderTele() {
    const t = S.tele, sel = $('tele-night');
    for (const id of ['tele-totals', 'tele-legend', 'tele-cost', 'tele-ctx', 'tele-table']) $(id).replaceChildren();
    sel.replaceChildren();
    if (!t || !t.available) { $('tele-cost').append(el('p', { class: 'mz-empty', text: (t && t.hu) || 'Nincs éjszakai napló.' })); sel.disabled = true; return; }
    sel.disabled = false;
    for (const n of t.nights.slice().reverse()) sel.append(el('option', { value: n, text: n.slice(0, 4) + '-' + n.slice(4, 6) + '-' + n.slice(6) + ' reggel' }));
    sel.value = t.night;
    const tot = t.totals;
    const rd = (k, v, title) => [el('div', {}, el('dt', { text: k }), el('dd', { class: 'fui-num', title: title || null, text: v }))];
    $('tele-totals').append(...rd('futás', tot.ok + ' / ' + tot.runs, 'sikeres / összes'), ...rd('költség', '$' + tot.cost.toFixed(2), tot.fromLedger ? 'a spend.tsv szerint' : 'a futások eredménysorából'),
      ...rd('kör', String(tot.turns)), ...rd('csúcs', Math.round(tot.peak / 1000) + 'k', 'a legnagyobb kontextus egy körben'));
    $('tele-meta').textContent = t.windows.filter(w => t.budget && w.spent >= t.budget.perWindowUsd).length ? 'KERET ELÉRVE' : 'ÉJSZAKA · KÖLTSÉG · KONTEXTUS';
    $('tele-legend').append(...t.roles.map(r => el('span', { class: 'mz-tele__key' }, el('i', { class: roleCls(r), 'aria-hidden': 'true' }), ROLE_HU[r] || r)));

    // the time axis: from the first run's start to the last one's end, a few minutes of air
    const times = t.runs.flatMap(r => [tms(r.start), tms(r.end)]).concat(t.spend.map(x => tms(x.at)));
    if (!times.length) { $('tele-cost').append(el('p', { class: 'mz-empty', text: 'Ezen az éjszakán nincs futás.' })); return; }
    const t0 = Math.min(...times) - 10 * 60e3, t1 = Math.max(...times) + 10 * 60e3;
    const W = 720, L = 44, R = 104, X = v => L + (v - t0) / (t1 - t0) * (W - L - R);
    const ticks = []; for (let h = Math.ceil(t0 / 3600e3) * 3600e3; h <= t1; h += 3600e3) ticks.push(h);
    const axis = (H, B) => svg('g', { class: 'mz-tele__axis' }, svg('line', { x1: L, x2: W - R, y1: H - B, y2: H - B }),
      ticks.map(h => svg('g', {}, svg('line', { class: 'mz-tele__grid', x1: X(h), x2: X(h), y1: 6, y2: H - B }), svg('text', { x: X(h), y: H - B + 14, 'text-anchor': 'middle', text: null }, hhmm(h)))));

    // plot 1: cumulative spend per role, the usage windows as bands with their spend against the budget
    {
      const H = 200, B = 22;
      const series = t.roles.map(r => { let c = 0; const pts = [[t0, 0]], dots = []; for (const x of t.spend.filter(y => y.role === r)) { pts.push([tms(x.at), c]); c += x.cost; pts.push([tms(x.at), c]); dots.push([tms(x.at), c, x]); } pts.push([t1 - 10 * 60e3, c]); return { r, pts, dots, total: c }; });
      const ymax = Math.max(10, ...series.map(s => s.total)) * 1.15;
      const Y = v => H - B - v / ymax * (H - B - 10);
      const g = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'mz-tele__svg', role: 'img', 'aria-label': 'Összesített költség szerepenként; usage-ablakok a keretükkel' });
      t.windows.forEach((w, i) => {
        const a = Math.max(L, X(tms(w.start))), b = Math.min(W - R, X(tms(w.end)));
        if (b <= a) return;
        const over = t.budget && w.spent >= t.budget.perWindowUsd;
        g.append(svg('rect', { class: 'mz-tele__band' + (i % 2 ? ' mz-tele__band--alt' : '') + (over ? ' mz-tele__band--over' : ''), x: a, y: 6, width: b - a, height: H - B - 6 },
          svg('title', {}, hhmm(tms(w.start)) + '–' + hhmm(tms(w.end)) + ': $' + w.spent.toFixed(2) + (t.budget ? ' / $' + t.budget.perWindowUsd : ''))),
          svg('text', { class: 'mz-tele__wlabel', x: a + 4, y: 18 }, '$' + w.spent.toFixed(0) + (t.budget ? ' / ' + t.budget.perWindowUsd : '')));
      });
      for (let v = 0; v <= ymax; v += ymax > 60 ? 20 : 10) g.append(svg('g', { class: 'mz-tele__axis' }, svg('line', { class: 'mz-tele__grid', x1: L, x2: W - R, y1: Y(v), y2: Y(v) }), svg('text', { x: L - 6, y: Y(v) + 4, 'text-anchor': 'end' }, '$' + v)));
      g.append(axis(H, B));
      for (const s of series) {
        g.append(svg('path', { class: 'mz-tele__line ' + roleCls(s.r), d: s.pts.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join(' ') }));
        const last = s.pts[s.pts.length - 1];
        g.append(svg('text', { class: 'mz-tele__end', x: X(last[0]) + 6, y: Y(last[1]) + 4 }, (ROLE_HU[s.r] || s.r) + ' $' + s.total.toFixed(0)));
      }
      for (const sr of series) for (const [at, c, x] of sr.dots) g.append(svg('circle', { class: 'mz-tele__dot ' + roleCls(sr.r), cx: X(at), cy: Y(c), r: 4 },
        svg('title', {}, hhmm(at) + ' · ' + (ROLE_HU[sr.r] || sr.r) + ' · ' + x.id + ' · $' + x.cost.toFixed(2) + ' (összesen $' + c.toFixed(2) + ')')));
      $('tele-cost').append(g);
    }

    // plot 2: each run's context over its span, one lane per role; a run that did not end well gets a marked end
    {
      const lane = 74, B = 22, H = t.roles.length * lane + B + 6;
      const peak = Math.max(50000, ...t.runs.map(r => r.peak));
      const g = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'mz-tele__svg', role: 'img', 'aria-label': 'Kontextus futásonként, szerepenként egy sáv' });
      g.append(axis(H, B));
      t.roles.forEach((role, li) => {
        const top = 6 + li * lane, base = top + lane - 8;
        const Y = v => base - v / peak * (lane - 18);
        const lanePeak = Math.max(0, ...t.runs.filter(x => x.role === role).map(x => x.peak));
        g.append(svg('text', { class: 'mz-tele__lane', x: 4, y: top + 14 }, ROLE_HU[role] || role), svg('line', { class: 'mz-tele__grid', x1: L, x2: W - R, y1: base, y2: base }),
          svg('line', { class: 'mz-tele__grid', x1: L, x2: W - R, y1: Y(peak), y2: Y(peak) }), svg('text', { class: 'mz-tele__lane', x: W - R + 6, y: Y(peak) + 4 }, Math.round(peak / 1000) + 'k'),
          svg('text', { class: 'mz-tele__end', x: W - R + 6, y: base - 2 }, 'csúcs ' + Math.round(lanePeak / 1000) + 'k'));
        for (const r of t.runs.filter(x => x.role === role)) {
          const pts = r.ctx.length ? r.ctx : [[r.start, 0], [r.end, 0]];
          const d = 'M' + X(tms(pts[0][0])).toFixed(1) + ' ' + base + ' ' + pts.map(p => 'L' + X(tms(p[0])).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join(' ') + ' L' + X(tms(pts[pts.length - 1][0])).toFixed(1) + ' ' + base + ' Z';
          const tip = r.id + ' (' + (r.nn || '') + ', ' + r.attempt + '. kísérlet) · ' + hhmm(tms(r.start)) + '–' + hhmm(tms(r.end)) + ' · ' + r.turns + ' kör · ' + (r.cost != null ? '$' + r.cost.toFixed(2) : '—') + ' · csúcs ' + Math.round(r.peak / 1000) + 'k · ' + r.ended;
          g.append(svg('g', { class: 'mz-tele__run' + (r.ok ? '' : ' mz-tele__run--bad'), 'data-run': r.id }, svg('title', {}, tip),
            svg('path', { class: 'mz-tele__area ' + roleCls(role), d }),
            r.ok ? null : svg('text', { class: 'mz-tele__bad', x: X(tms(r.end)), y: top + 14, 'text-anchor': 'middle' }, '✕ ' + r.id)));
        }
      });
      $('tele-ctx').append(g);
    }
    $('tele-table').append(el('thead', {}, el('tr', {}, ...['szerep', 'futás', 'kezdet', 'vége', 'kör', 'költség', 'csúcs', 'vége így'].map(h => el('th', { text: h })))),
      el('tbody', {}, t.runs.map(r => el('tr', { 'data-state': r.ok ? '' : 'alert' }, ...[ROLE_HU[r.role] || r.role, r.id, hhmm(tms(r.start)), hhmm(tms(r.end)), String(r.turns), r.cost != null ? '$' + r.cost.toFixed(2) : '—', Math.round(r.peak / 1000) + 'k', r.ended].map(v => el('td', { text: v }))))));
  }

  // ------------------------------------------------------------------ the whole board
  function update() {
    S.ws.target = wsTarget();
    S.assembled = E.assemble(prompt(), { target: S.ws.target });
    renderHead(); renderIso(); renderWorklines(); renderWorkpoint(); renderMerge(); renderFence(); renderPackbar(); renderSwitches(); renderGate(); renderVoice(); renderStack(); renderPath();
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
    if (S.pack.session.target !== 'terminal' && S.pack.session.target !== 'karanten') {
      copy(S.cmd.text, 'A szöveg');
      toast('Ez a cél nem indítható innen: a szöveg a vágólapon.');
      return;
    }
    launching = true; $('launch').disabled = true;
    try {
      const r = await post('launch', { pack: packOut(), acks: [...S.acks], token: S.cfg.token });
      toast(r.hu || (r.ok ? 'Elindítva.' : 'Nem indult el.'), r.ok ? '' : 'alert');
      if (r.ok) { const l = await api('launches').catch(() => null); if (l) { S.launches = l.launches; renderLaunches(); } if (r.ticket && r.ticket.target === 'karanten') loadContain(); }
    } catch (e) { toast('A szerver nem érhető el.', 'alert'); }
    finally { launching = false; renderPreflight(); }
  }
  // P9: offer this pack to the phone (the server checks it is GO with these acks; the phone's Mező starts it, or the offer lapses in 30 min)
  function renderOffer() {
    const b = $('offer'), st = $('offer-state'); if (!b) return;
    const o = S.offer && S.offer.offer;
    const startable = S.pack.session.target === 'terminal' || S.pack.session.target === 'karanten';
    b.disabled = !o && (S.verdict !== 'go' || !startable);
    b.textContent = o ? '📱 Visszavonás' : '📱 Felajánlás';
    b.setAttribute('aria-pressed', String(!!o));
    const last = S.offer && S.offer.launched && S.offer.launched[0];
    st.hidden = !o && !last;
    st.setAttribute('data-state', o ? 'warn' : 'active');
    st.textContent = o ? 'Felajánlva a telefonnak: ' + o.title + (o.workline ? ' · ' + o.workline : '') + ' · ' + (o.until || '').slice(11, 16) + '-ig.'
      : last ? 'A telefonról indítva: ' + last.pack + ' (' + last.id + ', ' + (last.at || '').slice(11, 16) + ')' + (last.note ? ' · „' + last.note + '”' : '') + '.' : '';
  }
  async function toggleOffer() {
    const o = S.offer && S.offer.offer;
    try {
      const r = await post('mirror/offer', o ? { token: S.cfg.token, withdraw: true } : { token: S.cfg.token, pack: packOut(), acks: [...S.acks] });
      toast(r.hu || (r.ok ? 'Rendben.' : 'Nem sikerült.'), r.ok ? '' : 'alert');
    } catch (e) { toast('A szerver nem érhető el.', 'alert'); }
    await loadOffer();
  }
  async function loadOffer() {
    const before = S.offer && S.offer.launched && S.offer.launched[0] && S.offer.launched[0].id;
    S.offer = await api('offer').catch(() => S.offer);
    const after = S.offer && S.offer.launched && S.offer.launched[0] && S.offer.launched[0].id;
    if (after && after !== before) { const l = await api('launches').catch(() => null); if (l) { S.launches = l.launches; renderLaunches(); } }
    renderOffer();
  }
  function renderLaunches() {
    const ul = $('launches'); if (!ul) return; ul.replaceChildren();
    const list = S.launches || [];
    if (!list.length) { ul.append(el('li', { class: 'mz-empty', text: 'Még nincs indítás.' })); return; }
    for (const t of list.slice(0, 5)) ul.append(el('li', { title: t.id },
      el('span', { class: 'fui-chip', 'data-state': t.claimed ? 'active' : t.started ? 'warn' : 'idle', text: t.claimed ? 'ÁTVÉVE' : t.started ? 'ELINDULT' : 'JEGY' }),
      el('span', { text: (t.at || '').slice(11, 16) + ' · ' + t.title + ' · ' + t.workline.replace(/^wt:/, '') + ' · ' + t.model + '/' + t.permissionMode })));
  }
  // P7 E9: the karantén runs; what is in an outbox came from the untrusted machine: shown, copied, never applied from here
  const CT = { kesz: ['active', 'KÉSZ'], hiba: ['alert', 'HIBA'], fut: ['warn', 'FUT'], var: ['idle', 'VÁR'] };
  async function loadContain() { S.contain = await api('contain').catch(() => null); renderContain(); }
  function renderContain() {
    const ul = $('contained'); if (!ul) return; ul.replaceChildren();
    const list = (S.contain && S.contain.results) || [];
    if (!list.length) { ul.append(el('li', { class: 'mz-empty', text: 'Még nem futott semmi karanténban.' })); return; }
    for (const r of list.slice(0, 5)) {
      const [st, hu] = CT[r.state] || CT.var;
      const what = r.state === 'kesz' || r.state === 'hiba' ? r.files + ' fájl · +' + r.insertions + ' −' + r.deletions + (r.state === 'hiba' ? ' · ' + r.exit : '') : 'a Sandbox még nyitva';
      ul.append(el('li', { title: r.outbox },
        el('span', { class: 'fui-chip', 'data-state': st, text: hu }),
        el('span', { text: r.id.slice(9, 11) + ':' + r.id.slice(11, 13) + ' · ' + (r.title || r.id) + ' · ' + what }),
        r.patchBytes ? el('span', { class: 'mz-contained__acts' },
          el('button', { type: 'button', class: 'fui-btn', 'data-copy': 'git apply --3way --check "' + r.patch + '"', title: 'Előbb próba: a munkavonalban futtasd (a patch a karanténból jött: nézd át!)', text: '⧉ apply --check' }),
          el('button', { type: 'button', class: 'fui-btn', 'data-copy': r.outbox, title: 'Az outbox mappája (work.patch, changes.txt, transcripts)', text: '⧉ mappa' })) : el('span', {})));
    }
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
        s.live && s.working && !s.stopPending ? el('button', { type: 'button', class: 'fui-btn', 'data-andon': s.id, title: 'A futó kör leállítása', text: '■ Állj' }) : el('span', {}),
        sessionActs(s.id, true)));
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
    es.addEventListener('link', ev => {
      try { S.link = JSON.parse(ev.data).sessions || []; S.linkOn = true; renderLinked(); renderRun(); renderAgents(); } catch (e) { return; /* a broken frame */ }
      if (S.trailId) api('trail?session=' + encodeURIComponent(S.trailId)).then(t => { if (S.trailId === t.id) { S.trail = t; renderTrail(); } }).catch(() => {});
    });
    es.onerror = () => { S.linkOn = false; renderLinked(); };
  }

  function commands() {
    const list = [
      { hu: '01 Hol fut', key: '1', run: () => focusZone(1) }, { hu: '02 Mit kérsz', key: '2', run: () => focusZone(2) },
      { hu: '03 Hogyan induljon', key: '3', run: () => focusZone(3) }, { hu: '04 Mi fut most', key: '4', run: () => focusZone(4) },
      { hu: '05 Mit tanultunk', key: '5', run: () => focusZone(5) },
      { hu: '06 Telemetria (éjszaka)', key: '6', run: () => focusZone(6) },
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
    if (/^[1-6]$/.test(e.key)) { e.preventDefault(); focusZone(Number(e.key)); }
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
    if (all) { S.agents = await get('agents', S.agents); S.contain = await get('contain', S.contain); renderContain(); }
    if (S.trailId) S.trail = await get('trail?session=' + encodeURIComponent(S.trailId), S.trail);
    renderRun(); renderAgents(); renderTrail();
    await loadOffer();
    if (all) { update(); tick($('readouts')); loadLearn(); }
  }

  function wire() {
    $('req').addEventListener('input', e => { prompt().text = e.target.value; changed(); });
    $('pack-sel').addEventListener('change', e => selectPack(e.target.value));
    $('pack-title').addEventListener('input', e => { S.pack.title = e.target.value.slice(0, 80); persist(); });
    $('pack-save').addEventListener('click', savePack);
    $('offer').addEventListener('click', toggleOffer);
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
    // P6 E1 + E4: the session acts (cards, linked, background list, the timeline's close)
    for (const id of ['sessions', 'linked', 'agents', 'trail', 'contained']) $(id).addEventListener('click', e => {
      const c = e.target.closest('[data-copy]'); if (c) { copy(c.getAttribute('data-copy'), 'A parancs'); return; }
      const t = e.target.closest('[data-trail]'); if (t) toggleTrail(t.getAttribute('data-trail'));
    });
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
    renderRun(); renderLaunches(); renderLinked(); renderRules(); stream(); loadLearn(); loadAgents(); loadContain(); wireVoice();
    scheduleGate(0);
    $('tele-night').addEventListener('change', e => loadTele(e.target.value));
    loadTele();
    setInterval(() => { if (!D.hidden && S.tele && S.tele.available && S.tele.night === S.tele.nights[S.tele.nights.length - 1]) loadTele(S.tele.night); }, 120000);
    if (FUI.mosaic) { try { FUI.mosaic.mount({ amount: 0.35, glow: 0.12, cell: 6, avoid: '.mz-zone, .mz-head, [data-fui-avoid]' }); } catch (e) { /* decoration only */ } }
  }

  // the request box follows the pack when it changes from elsewhere (pack switch, Kokpit)
  const baseUpdate = update;
  update = function () { baseUpdate(); const r = $('req'); if (r && D.activeElement !== r && r.value !== prompt().text) r.value = prompt().text; };

  W.VRGMezoPage = { state: () => S };
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
})();
