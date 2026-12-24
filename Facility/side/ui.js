// ui.js: the page around the picture: where the data comes from, the drawer, the keys, and the clock that decides when to draw.
// Opening it:  ?demo  ?demo=20  ?demo=all (one in every room)  ·  ?theme=day|night  ·  ?room=<id>  ·  ?service  ·  ?calm  ·  ?hand (tests move the clock)
(function () {
  'use strict';
  const VF = window.VF, K = VF.kit, $ = s => document.querySelector('[data-role="' + s + '"]'), Q = new URLSearchParams(location.search), PREF = 'vrg-facility-side.';
  const store = { get(k, d) { try { const v = localStorage.getItem(PREF + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(PREF + k, JSON.stringify(v)); } catch (e) { /* no storage: this visit only */ } } };
  const make = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const LAYOUT = JSON.parse($('body') && document.getElementById('side-layout').textContent);
  const media = matchMedia('(prefers-reduced-motion: reduce)'), sun = matchMedia('(prefers-color-scheme: light)'), calm = () => media.matches || Q.has('calm');
  const WORDS = { ask: 'rád vár', fail: 'hiba', stall: 'elakadt', work: 'dolgozik', think: 'gondolkodik', done: 'kész', rest: 'pihen', unknown: 'nem tudni' };
  const ORDER = ['ask', 'fail', 'stall', 'work', 'think', 'done', 'unknown', 'rest'], CSS = { work: '--work', think: '--work', ask: '--ask', done: '--done', rest: '--rest', unknown: '--rest', fail: '--fail', stall: '--fail' };
  const nf = new Intl.NumberFormat('hu-HU'), hhmm = t => new Date(t).toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const clockNow = () => (demo ? demo.t0 + (Q.has('hand') ? hand : performance.now() - demo.p0) : Date.now());
  const ago = t => { const s = Math.max(0, Math.round((clockNow() - t) / 1000)); return s < 60 ? s + ' mp' : s < 3600 ? Math.floor(s / 60) + ' p' : Math.floor(s / 3600) + ' ó ' + Math.floor(s % 3600 / 60) + ' p'; };

  let demo = null, hand = 0,  link = 'off', snap = { sessions: [], feed: [] }, follow = '', es = null, raf = 0, timer = 0, slow = false, last = 0, stopped = false, cardKey = '', listKey = '', logKey = '';
  const tags = store.get('tags', {});
  const S = VF.scene.create(LAYOUT, { rooms: VF.rooms, calm, now: clockNow, tags });
  const V = VF.view.create({ base: $('base'), fx: $('fx'), S, kinds: VF.rooms, calm });
  const areaOf = id => LAYOUT.areas.find(a => a.id === id) || LAYOUT.divisions.find(d => d.id === id) || { hu: id, brief: '' };
  const roomOf = id => S.layout.rooms.find(r => r.id === id);
  const parts = [];                                         // other files add to the page here: { card(sel) , feed(kind, d) }

  // ---------------------------------------------------------------- the clock: draws as often as something moves, and not at all when hidden
  function loop(now) {
    raf = 0; const dt = Math.min(.1, (now - last) / 1000 || .016); last = now; tick(now, dt);
  }
  function tick(now, dt) {
    S.step(dt); if (follow) { const a = S.actors.get(follow); if (a && (a.legs.length || a.riding)) V.set({ x: a.x, y: a.y - 20 }); }
    const wait = V.frame(now, dt); placeSpots(); if (!stopped) next(wait);
  }
  function next(wait) { if (raf || document.hidden || Q.has('hand')) return; clearTimeout(timer); timer = 0; slow = wait > 40; if (wait > 17) timer = setTimeout(() => { timer = 0; raf = requestAnimationFrame(loop); }, wait - 8); else raf = requestAnimationFrame(loop); }
  function wake() { V.touch(); clearTimeout(timer); timer = 0; if (!raf) { last = performance.now(); next(0); } }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; clearTimeout(timer); } else { S.settle(); wake(); } });
  // for tests and pictures: with ?hand the page stands still until it is told how much time passes
  function advance(ms) { for (let k = 0; k < ms; k += 33) { hand += 33; if (demo) feedDemo(); S.step(.033); if (ms - k > 1000) V.skip(.033); else V.frame(hand, .033); } placeSpots(); }

  // ---------------------------------------------------------------- data
  let took = 0;
  function take(d) {
    if (!S.take(d)) return; snap = d; took++;
    if (V.sel.sid && !S.sessions.some(s => s.id === V.sel.sid)) V.sel.sid = '';
    chrome(); if (!Q.has('hand')) { V.touch(); if (!raf && (!timer || slow)) wake(); }
  }
  function connect() {
    if (es || demo) return; if (location.protocol !== 'http:' || !window.EventSource) { chrome(); return; }
    es = new EventSource('/api/live'); es.onmessage = e => { if (demo) return; let d; try { d = JSON.parse(e.data); } catch (x) { return; } link = 'live'; take(d); };
    // a newer build is loaded by itself; the camera and what was chosen come along
    es.addEventListener('page', e => { if (built && e.data !== built) { try { sessionStorage.setItem(PREF + 'back', JSON.stringify({ cam: V.cam, sid: V.sel.sid, room: V.sel.room, service: V.inService })); } catch (x) { /* no storage */ } location.reload(); } built = e.data; });
    es.onerror = () => { if (demo) return; link = link === 'live' || link === 'lost' ? 'lost' : 'off'; if (es && es.readyState === 2) { es = null; setTimeout(connect, 8000); } chrome(); };
  }
  let demoAt = -1, built = '';
  function startDemo(n) { if (es) { es.close(); es = null; } S.reset(); demo = { gen: VF.demo.create(n, LAYOUT), t0: 1792000000000, p0: performance.now() }; link = 'live'; demoAt = -1; feedDemo(); clearInterval(startDemo.id); if (!Q.has('hand')) startDemo.id = setInterval(() => { if (!document.hidden) feedDemo(); }, 500); }
  function feedDemo() { const t = clockNow(), k = Math.floor(t / 700); if (k === demoAt) return; demoAt = k; take(demo.gen.at(t)); }

  // ---------------------------------------------------------------- the words
  function icon(m, r = 5.5) { const c = make('canvas', 'icon'), d = Math.min(2, devicePixelRatio || 1); c.width = c.height = 16 * d; c.style.width = c.style.height = '16px'; const g = c.getContext('2d'); g.scale(d, d); VF.view.mark(g, 8, 8, r, m, V.P, 0); c.setAttribute('aria-hidden', 'true'); return c; }
  function chrome() {
    const list = S.sessions, n = m => list.filter(s => s.mark === m).length;
    const L = $('link'); L.textContent = ''; if (demo) L.append(make('b', '', 'Bemutató'), ' · kitalált munkamenetek'); else if (link === 'live') L.append(make('b', '', 'Élő'), ' · ' + list.length + ' munkamenet'); else if (link === 'lost') L.append(make('b', '', 'Megszakadt a kapcsolat'), ' · újrapróbálom'); else L.textContent = 'Nincs élő kapcsolat';
    const C = $('counts'); if (!C.children.length || C.dataset.theme !== V.P.id) { C.textContent = ''; C.dataset.theme = V.P.id; for (const [k, w, ms] of [['ask', 'rád vár', ['ask']], ['fail', 'hiba, elakadt', ['fail', 'stall']], ['work', 'dolgozik', ['work', 'think']], ['done', 'kész', ['done']], ['rest', 'pihen', ['rest']]]) { const b = make('button'); b.type = 'button'; b.append(icon(k), make('b', '', '0'), ' ' + w); b.marks = ms; b.addEventListener('click', () => nextOf(ms)); C.appendChild(b); } }
    for (const b of C.children) { const c = b.marks.reduce((a, m) => a + n(m), 0); b.children[1].textContent = c; b.classList.toggle('none', !c); b.disabled = !c; }
    document.title = (n('ask') ? '(' + n('ask') + ' vár) ' : '') + 'VRG Létesítmény · Metszet';
    const E = $('empty'); if (list.length || demo) E.hidden = true; else { E.hidden = false; if (E.dataset.link !== link) { E.dataset.link = link; E.textContent = ''; E.append(make('b', '', link === 'live' ? 'Üres az épület' : 'Nincs élő kapcsolat'), make('p', '', link === 'live' ? 'Az elmúlt 45 percben egy Claude munkamenet sem írt. Amint egy elindul, belép a kapun, és a szobájában felgyullad a lámpa.' : 'Az élő képhez a Létesítmény szervere kell: START → O → E, vagy node Facility/serve.js.')); const b = make('button', '', 'Bemutató kitalált munkamenetekkel'); b.type = 'button'; b.addEventListener('click', () => { startDemo(9); wake(); }); E.appendChild(b); } }
    rows(); log(); card(); spots();
  }
  function rows() {
    const list = S.sessions.slice().sort((a, b) => ORDER.indexOf(a.mark) - ORDER.indexOf(b.mark) || a.name.localeCompare(b.name, 'hu')), key = JSON.stringify([V.P.id, V.sel.sid, list.map(s => [s.id, s.name, s.mark, s.label, s.room, s.agents.length, ago(s.since || s.at).replace(/\d+ mp/, 'mp')])]); if (key === listKey) return; listKey = key;
    const el = $('list'), top = el.scrollTop, had = el.contains(document.activeElement) && document.activeElement.dataset.sid; el.textContent = ''; if (!list.length) { el.appendChild(make('p', '', 'Most senki nincs az épületben.')); return; }
    let group = ''; for (const s of list) {
      const g = s.mark === 'stall' ? 'fail' : s.mark === 'think' ? 'work' : s.mark; if (g !== group) { group = g; el.appendChild(make('h2', '', { ask: 'Rád vár', fail: 'Hiba, elakadt', work: 'Dolgozik', done: 'Kész', unknown: 'Nem tudni', rest: 'Pihen' }[g])); }
      const b = make('button'); b.type = 'button'; b.dataset.sid = s.id; b.setAttribute('aria-current', s.id === V.sel.sid ? 'true' : 'false'); const r = roomOf(s.room), help = s.agents.filter(a => a.state !== 'done').length;
      b.append(icon(s.mark), make('b', '', s.name), make('i', '', ago(s.since || s.at)), make('small', '', (r ? r.hu : '') + (s.label ? ' · ' + s.label : '') + (help ? ' · ' + help + ' segéd' : ''))); b.addEventListener('click', () => pick({ sid: s.id })); b.addEventListener('dblclick', () => goTo(s.room)); el.appendChild(b); if (had === s.id) b.focus({ preventScroll: true });
    } el.scrollTop = top;
  }
  const SAY = { say: 'mondja', prompt: 'új kérést kapott', ask: 'kérdez', error: 'hibát kapott', read: 'olvas', desk: 'ír', run: 'futtat', comm: 'kapcsolatban', test: 'tesztek', commit: 'commitolt', publish: 'artifactot tett közzé', msg: 'üzenetet kapott', compact: 'összetömörítette a kontextusát' };
  function log() {
    const list = snap.feed.filter(e => !V.sel.sid || e.sid === V.sel.sid).slice(-60).reverse(), key = V.sel.sid + '|' + (list[0] ? list[0].t + list[0].kind : '') + list.length; if (key === logKey) return; logKey = key;
    const ol = $('log'); ol.textContent = ''; for (const e of list) { const li = make('li'), s = make('span'); s.append(make('b', '', e.who + ' '), e.kind === 'test' ? make('em', e.ok ? 'done' : 'fail', e.ok ? 'tesztjei átmentek' : 'tesztjei elbuktak') : SAY[e.kind] || e.kind, e.text ? ': ' + e.text : ''); if (e.kind === 'error') s.className = 'fail'; if (e.kind === 'ask') s.className = 'ask'; li.append(make('time', '', hhmm(e.t)), s); ol.appendChild(li); }
    if (!list.length) ol.appendChild(make('li', 'none', 'Még nincs bejegyzés.'));
  }
  function row(dl, k, v) { if (v == null || v === '') return; const dd = make('dd'); if (v.nodeType) dd.appendChild(v); else dd.textContent = v; dl.append(make('dt', '', k), dd); }
  function card() {
    const el = $('card'), s = S.sessions.find(x => x.id === V.sel.sid), r = roomOf(s ? s.room : V.sel.room), extra = !s && parts.map(p => p.card && p.card(V.sel)).find(Boolean);
    if (!s && !r && !extra) { el.hidden = true; cardKey = ''; return; }
    const key = JSON.stringify(s ? [s.id, s.mark, s.label, s.room, s.why, s.agents.map(a => [a.name, a.state]), s.ctx, s.flow, ago(s.since || s.at), follow, tags[s.id]] : extra ? extra.key : [r.id, S.rooms.get(r.id).sids]); if (key === cardKey) return; if (el.contains(document.activeElement) && document.activeElement.tagName === 'SELECT') return; cardKey = key;
    el.hidden = false; el.textContent = ''; const head = make('header'), x = make('button', 'shut-card', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Kijelölés törlése (Esc)'); x.addEventListener('click', () => pick({}));
    if (extra) { head.append(make('h2', '', extra.title), x); el.appendChild(head); extra.fill(el, make, row); return; }
    const dl = make('dl');
    if (s) {
      head.append(icon(s.mark, 6), make('h2', '', s.name), x); el.append(head, make('p', 'now', WORDS[s.mark] + (s.label ? ' · ' + s.label : '') + ' · ' + ago(s.since || s.at)));
      const go = make('button', '', r ? r.hu : ''); go.type = 'button'; go.addEventListener('click', () => goTo(s.room)); row(dl, 'Szoba', go); row(dl, 'Miért itt', s.why);
      const sel = make('select'); sel.setAttribute('aria-label', 'Más helyre teszem'); sel.append(new Option('ahogy a szabály mondja', '')); for (const [label, list] of [['Különleges terek', LAYOUT.areas.filter(a => a.id !== 'lounge')], ['Divíziók', LAYOUT.divisions]]) { const g = make('optgroup'); g.label = label; for (const a of list) g.appendChild(new Option(a.hu, a.id)); sel.appendChild(g); } sel.value = tags[s.id] || '';
      sel.addEventListener('change', () => { if (sel.value) tags[s.id] = sel.value; else delete tags[s.id]; const alive = Object.keys(tags); if (alive.length > 200) delete tags[alive[0]]; store.set('tags', tags); sel.blur(); cardKey = ''; S.take(snap); chrome(); wake(); }); row(dl, 'Helye', sel);
      for (const a of s.agents) row(dl, 'Segéd', a.name + ' · ' + (WORDS[a.state] || a.state)); row(dl, 'Modell', s.model); row(dl, 'Kontextus', s.ctx ? nf.format(s.ctx) + ' token' : ''); if (s.flow) row(dl, 'Token/perc', 'be ' + nf.format((s.flow.input || 0) + (s.flow.cacheWrite || 0)) + ' · ki ' + nf.format(s.flow.output || 0)); row(dl, 'Mappa', s.place); el.appendChild(dl);
      const f = make('button', 'go', follow === s.id ? 'Ne kövesse' : 'Kövesse a kamera'); f.type = 'button'; f.addEventListener('click', () => { follow = follow === s.id ? '' : s.id; if (follow) goTo(s.room); cardKey = ''; card(); }); el.appendChild(f);
      if (!demo) { const a = make('button', 'go', 'Munkavászon'); a.type = 'button'; a.title = 'A munkamenet rajza (szerver: 8810)'; a.addEventListener('click', () => window.open('http://localhost:8810/#s=' + encodeURIComponent(s.id), '_blank', 'noopener')); el.appendChild(a); }
    } else {
      const d = areaOf(r.area || r.div || ''); head.append(make('h2', '', r.hu), x); el.append(head, make('p', 'now', r.kind === 'plant' ? 'A ház gépei: innen indul az áram és a víz.' : r.kind === 'tunnel' ? 'Szervizalagút.' : d.brief)); if (r.div) row(dl, 'Divízió', d.hu); if (r.focus && r.div) row(dl, 'Mire való', { read: 'olvasás, keresés', desk: 'írás', run: 'futtatás, tesztek', comm: 'egyeztetés, külső hívások' }[r.focus]);
      const here = S.rooms.get(r.id).sids.map(id => S.sessions.find(q => q.id === id)).filter(Boolean); if (!r.div && !r.area) { /* service rooms have nobody */ } else if (!here.length) row(dl, 'Most', 'üres'); for (const q of here) { const b = make('button', '', q.name); b.type = 'button'; b.addEventListener('click', () => pick({ sid: q.id })); row(dl, WORDS[q.mark], b); } el.appendChild(dl);
    }
  }
  function spots() { const el = $('spots'), want = S.sessions; for (const b of [...el.children]) if (!want.some(s => s.id === b.dataset.sid)) b.remove(); for (const s of want) { let b = [...el.children].find(x => x.dataset.sid === s.id); if (!b) { b = make('button'); b.type = 'button'; b.dataset.sid = s.id; b.addEventListener('click', () => pick({ sid: s.id })); b.addEventListener('focus', () => { const r = roomOf(S.sessions.find(q => q.id === s.id).room); if (r && !V.seen(r.x, r.y - r.h, r.w, r.h)) goTo(r.id); }); el.appendChild(b); } const r = roomOf(s.room); b.setAttribute('aria-label', s.name + ', ' + WORDS[s.mark] + (r ? ', ' + r.hu : '')); } }
  let spotKey = ''; function placeSpots() { const key = V.cam.x + '|' + V.cam.y + '|' + V.cam.z + '|' + took; if (key === spotKey) return; spotKey = key; for (const b of $('spots').children) { const s = S.sessions.find(x => x.id === b.dataset.sid), r = s && roomOf(s.room); if (r) Object.assign(b.style, { left: V.X(r.x) + 'px', top: V.Y(r.y - r.h) + 'px', width: r.w * V.cam.z + 'px', height: r.h * V.cam.z + 'px' }); } }

  // ---------------------------------------------------------------- choosing and moving
  function pick(o) { V.sel.sid = o.sid || ''; const s = S.sessions.find(x => x.id === o.sid); V.sel.room = s ? s.room : o.room || ''; V.sel.line = o.line || null; if (!V.sel.sid) follow = ''; cardKey = listKey = logKey = ''; chrome(); if (V.sel.sid || V.sel.room || V.sel.line) drawer(true, true); wake(); }
  function goTo(id) { if (!roomOf(id)) return; V.fly(V.roomBox(id)); wake(); }
  function nextOf(ms) { const list = S.sessions.filter(s => ms.includes(s.mark)); if (!list.length) return; const s = list[(list.findIndex(x => x.id === V.sel.sid) + 1) % list.length]; pick({ sid: s.id }); goTo(s.room); }
  function whole() { follow = ''; V.fly(V.whole()); wake(); }
  const stage = $('stage'), at = e => { const b = stage.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }; let press = null; const touches = new Map();
  stage.addEventListener('pointerdown', e => { if (e.target.closest('.corner,.legend,.lines,.empty') || e.button > 1) return; const p = at(e); touches.set(e.pointerId, p); press = { p, cam: { ...V.cam }, far: 0 }; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', e => {
    const p = at(e); if (touches.has(e.pointerId)) {
      if (touches.size === 2) { const o = [...touches].find(([id]) => id !== e.pointerId)[1], was = touches.get(e.pointerId), a = Math.hypot(was[0] - o[0], was[1] - o[1]), b = Math.hypot(p[0] - o[0], p[1] - o[1]); touches.set(e.pointerId, p); if (a > 8) V.zoomAt((p[0] + o[0]) / 2, (p[1] + o[1]) / 2, b / a); press = null; wake(); return; }
      touches.set(e.pointerId, p); if (!press) return; const dx = p[0] - press.p[0], dy = p[1] - press.p[1]; press.far = Math.max(press.far, Math.hypot(dx, dy)); if (press.far > 4) { follow = ''; stage.classList.add('drag'); hide(); V.set({ x: press.cam.x - dx / V.cam.z, y: press.cam.y - dy / V.cam.z }); wake(); } return;
    }
    if (e.target.closest('.corner,.legend,.lines,.empty')) return hide(); hover(p);
  });
  const end = e => { if (!touches.delete(e.pointerId)) return; stage.classList.remove('drag'); if (press && press.far <= 4 && e.type === 'pointerup') click(press.p); press = null; };
  stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end); stage.addEventListener('pointerleave', () => { V.sel.hover = ''; hide(); wake(); });
  function click(p) { const l = lineAt(p); if (l) return pick({ line: l }); const id = V.hitRoom(...p), R = id && S.rooms.get(id); if (!id) return pick({}); if (R.sids.length === 1 && roomOf(id).area !== 'lounge') return pick({ sid: R.sids[0] }); if (R.sids.length > 1) { const w = V.toWorld(...p), near = [...S.actors.values()].filter(a => a.room === id && !a.leaving).sort((a, b) => Math.abs(a.x - w.x) - Math.abs(b.x - w.x))[0]; if (near && Math.abs(near.x - w.x) < 26) return pick({ sid: near.sid }); } pick({ room: id }); }
  stage.addEventListener('dblclick', e => { if (e.target.closest('.corner,.legend,.lines,.empty')) return; const id = V.hitRoom(...at(e)); if (id) goTo(id); else whole(); });
  stage.addEventListener('wheel', e => { if (e.target.closest('.legend,.lines')) return; e.preventDefault(); follow = ''; hide(); const k = e.deltaMode ? 33 : 1; V.zoomAt(...at(e), Math.exp(-clamp(e.deltaY * k, -240, 240) * .0016)); wake(); }, { passive: false });
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), tip = $('tip'), hide = () => { tip.hidden = true; }; let tipKey = '';
  const lineAt = p => { if (!V.inService) return null; const w = V.toWorld(...p), l = V.svc.near(w.x, w.y, 5 / V.cam.z); return l && !off.has(l.type) ? { ...l, x: w.x, y: w.y } : null; };
  function hover(p) {
    const l = lineAt(p), id = V.hitRoom(...p); if (V.sel.hover !== id) { V.sel.hover = id; wake(); } stage.classList.toggle('hit', !!(id || l)); if (!id && !l) return hide();
    const R = S.rooms.get(id), r = roomOf(id), t = l && VF.services.TYPE[l.type], here = R ? R.sids.map(x => S.sessions.find(s => s.id === x)).filter(Boolean) : [], key = (l ? l.type : id) + here.map(s => s.mark + s.label).join(); if (key !== tipKey) { tipKey = key; tip.textContent = ''; if (l) { const n = VF.flows ? VF.flows.amount(l.type) : 0; tip.append(make('b', '', t.hu), make('span', '', t.carries + ' · ' + (n ? VF.flows.unit[l.type](n) : 'üres'))); } else { tip.append(make('b', '', r.hu)); tip.append(make('span', '', here.length ? here.slice(0, 6).map(s => s.name + ': ' + WORDS[s.mark]).join(', ') : r.area || r.div ? 'üres' : 'gépészet')); } }
    tip.hidden = false; tip.style.left = Math.min(p[0] + 14, V.W - tip.offsetWidth - 8) + 'px'; tip.style.top = Math.min(p[1] + 16, V.H - tip.offsetHeight - 8) + 'px';
  }

  // ---------------------------------------------------------------- switches
  function drawer(on, soft) { const b = $('body'), was = !b.classList.contains('shut'); if (on === was || (soft && store.get('drawer', true) === false)) return; b.classList.toggle('shut', !on); if (!soft) store.set('drawer', on); press1('drawer', on); }
  const press1 = (k, v) => document.querySelector('[data-do="' + k + '"]').setAttribute('aria-pressed', String(!!v));
  function theme(v) { const t = v || store.get('theme', 'night'), day = t === 'day' || (t === 'system' && sun.matches); document.documentElement.dataset.theme = day ? 'day' : 'night'; V.setTheme(day ? K.DAY : K.NIGHT); cardKey = listKey = ''; $('legend').textContent = ''; document.querySelector('[data-do="theme"]').textContent = 'Téma: ' + { night: 'éjszaka', day: 'nappal', system: 'rendszer' }[t]; chrome(); wake(); }
  function service(on) { const all = Math.abs(V.cam.z - V.whole().z) < .02; if (on && VF.app && VF.app.builder && VF.app.builder.on) VF.app.builder.toggle(false); V.service(on, off.size ? new Set(VF.services.TYPES.map(t => t.id).filter(t => !off.has(t))) : null, off); press1('service', on); const el = $('lines'); el.hidden = !on; if (on) lines(); else if (V.sel.line) pick({}); V.inset = on ? { top: Math.min(V.H * .4, el.offsetTop + el.offsetHeight) } : {}; if (all) V.fly(V.whole()); hide(); wake(); }
  const off = new Set(store.get('linesOff', []));
  function lines() {
    const el = $('lines'); el.textContent = ''; el.appendChild(make('h2', '', 'Vezetékek')); for (const t of VF.services.TYPES) { const l = make('label'), c = make('input'), k = make('canvas'), n = make('small'); c.type = 'checkbox'; c.checked = !off.has(t.id); c.addEventListener('change', () => { if (c.checked) off.delete(t.id); else off.add(t.id); store.set('linesOff', [...off]); service(true); }); const d = Math.min(2, devicePixelRatio || 1); k.width = 34 * d; k.height = 14 * d; k.style.width = '34px'; k.style.height = '14px'; const g = k.getContext('2d'); g.scale(d * 1.3, d * 1.3); VF.world.lines(g, V.P, LAYOUT, { risers: [], taps: [], rooms: new Map(), lanes: [{ type: t.id, x0: 0, x1: 26, y: 5.4 }] }, { bright: true }); n.dataset.type = t.id; l.title = t.carries + '. Forrás: ' + t.source; l.append(c, k, make('b', '', t.hu), n); el.appendChild(l); }
    for (const p of parts) if (p.lines) p.lines(el, make);
  }
  function legend() {
    const el = $('legend'), show = el.hidden; el.hidden = !show; document.querySelector('[data-do="legend"]').setAttribute('aria-expanded', String(show)); if (!show || el.children.length) return;
    const dl = make('dl'); for (const [m, w] of [['work', 'dolgozik: egy eszköze fut'], ['think', 'gondolkodik'], ['ask', 'rád vár: feléd fordul, és felteszi a kezét'], ['done', 'kész, te jössz'], ['rest', 'régebben végzett: a pihenőben ül'], ['fail', 'hiba: a modell hívása nem sikerült'], ['stall', 'elakadt: 12 perce vár a modell válaszára'], ['unknown', 'nem tudni: a naplójából nem derül ki']]) { const dt = make('dt'); dt.appendChild(icon(m)); dl.append(dt, make('dd', '', w)); }
    const keys = make('p'); for (const [k, w] of [['←↑↓→', 'mozgatás'], ['+ −', 'nagyítás'], ['0', 'egész épület'], ['N', 'aki rád vár'], ['F', 'követés'], ['S', 'gépészet'], ['E', 'szerkesztés'], ['L', 'oldalsáv'], ['T', 'téma'], ['Esc', 'vissza']]) keys.append(make('kbd', '', k), ' ' + w + '   ');
    el.append(make('h2', '', 'Állapotok'), dl, make('p', '', 'Szürke kezeslábasban a segédek járnak, kabátban a munkamenetek. Akinek nincs munkája, annak a szobája sötét; minél több tokent használ valaki, annál világosabb nála.'), keys);
  }
  const DO = { service: () => service(!V.inService), theme: () => { const n = { night: 'day', day: 'system', system: 'night' }[store.get('theme', 'night')]; store.set('theme', n); theme(n); }, drawer: () => { drawer($('body').classList.contains('shut')); }, in: () => { V.zoomAt(V.W / 2, V.H / 2, 1.35); wake(); }, out: () => { V.zoomAt(V.W / 2, V.H / 2, 1 / 1.35); wake(); }, fit: whole, legend };
  document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b && DO[b.dataset.do]) DO[b.dataset.do](); });
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.target.getAttribute('role') === 'separator') return; const step = 90 / V.cam.z, k = e.key.toLowerCase(); let hit = true;
    if (e.key === 'ArrowLeft') V.set({ x: V.cam.x - step }); else if (e.key === 'ArrowRight') V.set({ x: V.cam.x + step }); else if (e.key === 'ArrowUp') V.set({ y: V.cam.y - step }); else if (e.key === 'ArrowDown') V.set({ y: V.cam.y + step });
    else if (k === '+' || k === '=') DO.in(); else if (k === '-') DO.out(); else if (k === '0' || k === 'home') whole(); else if (k === 's') DO.service(); else if (k === 't') DO.theme(); else if (k === 'l') DO.drawer(); else if (k === 'n') nextOf(['ask']);
    else if (k === 'f') { if (V.sel.sid) { follow = follow ? '' : V.sel.sid; if (follow) goTo(V.sel.room); cardKey = ''; card(); } } else if (e.key === 'Escape') { if (!$('legend').hidden) legend(); else if (V.sel.sid || V.sel.room || V.sel.line) pick({}); else whole(); } else hit = false;
    if (hit) { if (/^Arrow/.test(e.key)) follow = ''; e.preventDefault(); wake(); }
  });
  // the two dividers: drag, or the arrow keys when focused; the sizes are remembered
  function divider(el, horizontal, read, write) { const set = v => { write(v); V.size(); wake(); }; el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); el.classList.add('on'); const p0 = horizontal() ? e.clientY : e.clientX, v0 = read(); el.onpointermove = m => set(v0 - ((horizontal() ? m.clientY : m.clientX) - p0)); el.onpointerup = el.onpointercancel = () => { el.classList.remove('on'); el.onpointermove = null; }; }); el.addEventListener('keydown', e => { const d = { ArrowLeft: 16, ArrowUp: 16, ArrowRight: -16, ArrowDown: -16 }[e.key]; if (d) { set(read() + d); e.preventDefault(); } }); }
  const D = $('drawer'), stack = () => matchMedia('(max-width: 820px)').matches;
  const width = v => { v = clamp(v, 220, Math.max(240, innerWidth * .6)); D.style.width = v + 'px'; store.set('width', v); }, height = v => { v = clamp(v, 90, innerHeight * .75); D.style.setProperty('--drawer-h', v + 'px'); store.set('height', v); }, logH = v => { v = clamp(v, 40, Math.max(60, D.clientHeight - 130)); D.style.setProperty('--log', v + 'px'); store.set('log', v); };
  divider($('split'), stack, () => (stack() ? D.offsetHeight : D.offsetWidth), v => (stack() ? height(v) : width(v))); divider($('split2'), () => true, () => document.querySelector('.log').offsetHeight, logH);
  if (store.get('width')) D.style.width = store.get('width') + 'px'; if (store.get('height')) D.style.setProperty('--drawer-h', store.get('height') + 'px'); if (store.get('log')) D.style.setProperty('--log', store.get('log') + 'px');
  if (store.get('drawer', true) === false || Q.has('bare')) { $('body').classList.add('shut'); press1('drawer', false); }
  if (Q.has('bare')) document.querySelector('.bar').hidden = true;

  // ---------------------------------------------------------------- go
  new ResizeObserver(() => { const all = Math.abs(V.cam.z - V.whole().z) < .02; V.size(); if (all) V.set(V.whole()); wake(); }).observe(stage); sun.addEventListener('change', () => theme()); media.addEventListener('change', () => { S.settle(); wake(); });
  VF.app = { S, V, calm, now: clockNow, service, take, pick, goTo, whole, advance, startDemo, parts, store, wake, chrome, nf, ago, get demo() { return !!demo; }, get snap() { return snap; }, set stopped(v) { stopped = v; } };
  for (const f of VF.late || []) f(VF.app);
  V.size(); V.set(V.whole()); theme(Q.get('theme')); if (Q.has('service')) service(true);
  if (Q.has('demo')) startDemo(Q.get('demo') === 'all' ? 'all' : Number(Q.get('demo')) || 9); else connect();
  try { const b = JSON.parse(sessionStorage.getItem(PREF + 'back')); sessionStorage.removeItem(PREF + 'back'); if (b) { V.set(b.cam); if (b.service) service(true); V.sel.sid = b.sid; V.sel.room = b.room; } } catch (e) { /* nothing to come back to */ }
  if (Q.get('room') && roomOf(Q.get('room'))) V.set(V.roomBox(Q.get('room')));
  setInterval(() => { if (!document.hidden && !Q.has('hand')) { rows(); card(); } }, 5000); wake(); if (Q.has('hand')) advance(66);
})();
