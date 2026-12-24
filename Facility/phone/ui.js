// ui.js: the phone's page. It draws the same building as the PC's side view (side/*.js), from the reduced feed, and it only looks: nothing here
// writes to the PC. Two rules: a picture that is not live says so by itself, whatever broke; and without a new fact nothing is drawn.
//   ?hand   tests and pictures: no loop, VF.phone.draw() paints one frame
(function () {
  'use strict';
  const VF = window.VF, K = VF.kit, W = VF.words, $ = s => document.querySelector('[data-role="' + s + '"]'), HAND = new URLSearchParams(location.search).has('hand'), root = document.documentElement, body = document.body;
  const store = { get(k, d) { try { const v = localStorage.getItem('vrg-facility-phone.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('vrg-facility-phone.' + k, JSON.stringify(v)); } catch (e) { /* this visit only */ } } };
  const make = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }, nf = new Intl.NumberFormat('hu-HU'), hhmm = (t, s) => new Date(t).toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit', ...(s ? { second: '2-digit' } : {}) });
  const LAYOUT = JSON.parse(document.getElementById('side-layout').textContent), roomRec = id => LAYOUT.rooms.find(r => r.id === id), roomName = id => (roomRec(id) || {}).hu || '';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)'), link = VF.link.createLink({ mono: () => performance.now() });

  let motion = store.get('motion', false), snap = null, people = [], es = null, tries = 0, retry = 0, tried = 0, why = '', built = '', raf = 0, timer = 0, last = 0, state = 'wait', open = '', listKey = '', chips = [];
  // movement only when it was asked for and the picture is live; otherwise everybody simply is where they are
  const calm = () => !motion || reduced.matches || state !== 'live';
  const S = VF.scene.create(LAYOUT, { rooms: VF.rooms, calm, now: link.pcNow });
  const V = VF.view.create({ base: $('base'), fx: $('fx'), S, kinds: VF.rooms, calm, names, most: 14e6 });
  const app = { S, V, calm, now: link.pcNow, parts: [], get snap() { return snap || { sessions: [], feed: [] }; }, get demo() { return false; } };
  for (const f of VF.late || []) f(app);

  // ---------------------------------------------------------------- drawing: a frame follows a frame only while something still moves
  function loop(now) { raf = 0; const dt = Math.min(.1, (now - last) / 1000 || .016); last = now; const wait = paint(now, dt); if (wait < 1000) next(Math.max(wait, wait && !calm() ? 50 : 0)); }
  const paint = (now, dt) => { S.step(dt); return V.frame(now, dt); };
  function next(wait) { if (raf || document.hidden || HAND) return; clearTimeout(timer); timer = 0; if (wait > 17) timer = setTimeout(() => { timer = 0; raf = requestAnimationFrame(loop); }, wait - 8); else raf = requestAnimationFrame(loop); }
  function wake() { V.touch(); clearTimeout(timer); timer = 0; if (!raf) { last = performance.now(); next(0); } }
  function draw() { let t = performance.now(); for (let i = 0; i < 40; i++) { t += 130; if (paint(t, .1) >= 1000 && i > 3) break; } }

  // the names, drawn in screen pixels by labels.js instead of the PC page's plates
  function names(g, P) {
    const z = V.cam.z, box = r => ({ x: V.X(r.x), y: V.Y(r.y - r.h), w: r.w * z, h: r.h * z }), boxes = new Map(LAYOUT.rooms.map(r => [r.id, box(r)])), F1 = '600 14px ' + FONT, F2 = '500 12px ' + FONT, L = VF.labels;
    const out = L.place({ W: V.W, H: V.H, measure: (t, k) => { g.font = k === 'room' ? F2 : F1; return g.measureText(t).width; }, people: people.filter(s => boxes.has(s.room)).map(s => ({ id: s.id, rank: s.id === open ? -1 : W.rank(s.mark), text: s.name, room: boxes.get(s.room) })),
      rooms: LAYOUT.rooms.filter(r => r.id !== 'h-hall' || z > .4).map(r => ({ id: r.id, text: r.hu, ...boxes.get(r.id) })) });
    chips = out.chips; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.font = F2; for (const n of out.names) { g.fillStyle = K.a(P.plate, P.night ? .7 : .8); g.fillRect(n.x, n.y, n.w, L.ROOM_H); g.fillStyle = P.ink; g.fillText(n.text, n.x + 4, n.y + 12); }
    for (const c of chips.slice().reverse()) { const s = people.find(x => x.id === c.id), color = P[VF.view.COLOR[s.mark]], loud = s.mark === 'ask' || s.mark === 'fail' || s.mark === 'stall'; g.fillStyle = K.a(P.plate, .92); g.fillRect(c.x, c.y, c.w, c.h); if (loud || c.id === open) { g.strokeStyle = c.id === open ? P.ink : color; g.lineWidth = 1.4; g.strokeRect(c.x + .7, c.y + .7, c.w - 1.4, c.h - 1.4); }
      VF.view.mark(g, c.side === 'left' ? c.x + c.w - 9 : c.x + 9, c.y + 9, 5.4, s.mark, P, 0); if (c.text) { g.font = F1; g.fillStyle = P.ink; g.fillText(c.text, c.side === 'left' ? c.x + 5 : c.x + 19, c.y + 14); } }
  }
  const FONT = '"Roboto Condensed","sans-serif-condensed","Bahnschrift",sans-serif';

  // ---------------------------------------------------------------- data
  function take(p) {
    if (!p || p.format !== 'vrg-facility-phone' || p.version !== 1) { why = 'A laptopon újabb változat fut. Töltsd újra a lapot.'; return; }
    snap = p; link.got(p.at); tries = 0; why = ''; people = p.sessions.map(s => ({ ...s, mark: VF.scene.markOf(s) })); if (open && !people.some(s => s.id === open)) open = '';
    refresh(); S.take({ format: 'vrg-facility-live', version: 1, at: p.at, sessions: p.sessions.map(s => ({ ...s, label: '', agents: s.agents.map(a => ({ ...a, label: '', name: '' })) })), feed: p.feed }); words(); wake();
  }
  function connect() {
    clearTimeout(retry); retry = 0; if (es) { es.close(); es = null; } if (document.hidden) return; tried = Date.now(); const me = es = new EventSource('phone/live');       // relative: the page also lives under the relay's /p/8826/
    const mine = f => e => { if (es === me) f(e); }; me.onopen = mine(() => link.opened());
    me.onmessage = mine(e => { let d; try { d = JSON.parse(e.data); } catch (x) { return; } take(d); });
    me.addEventListener('beat', mine(e => { let d; try { d = JSON.parse(e.data); } catch (x) { return; } link.got(d.at); refresh(); }));
    me.addEventListener('page', mine(e => { if (built && e.data !== built) location.reload(); built = e.data; }));
    me.onerror = mine(() => { link.broke(); refresh(); if (me.readyState === 2) { me.close(); es = null; ask(); } });
  }
  // the browser does not say why a stream ended; one plain request does
  async function ask() {
    let code = 0; try { code = (await fetch('phone/state', { cache: 'no-store', signal: AbortSignal.timeout(6000) })).status; } catch (e) { /* no answer at all */ }
    why = code === 403 || code === 401 ? 'Lejárt a belépő. Nyisd meg újra a VRG Mobile alkalmazásból.' : code === 502 || code === 404 ? 'A laptop él, de a Létesítmény szervere nem fut rajta. A VRG Mobile Metszet gombja elindítja.' : code === 503 ? 'A laptop él, de a munkamenetek naplója most nem olvasható.' : ''; refresh(); again();
  }
  const again = () => { if (retry || document.hidden) return; retry = setTimeout(() => { retry = 0; connect(); }, Math.min(30e3, 2000 * Math.pow(1.7, tries++))); };

  // ---------------------------------------------------------------- the state of the link, once a second
  function refresh() {
    const was = state; state = link.state(); const a = link.age(), old = state === 'lost', L = $('link'), cls = 'link ' + state;
    const text = state === 'live' ? 'Élő · ' + hhmm(link.at, true) : state === 'wait' ? (why ? 'Nincs kapcsolat' : 'Kapcsolódás…') : (state === 'late' ? 'Újrakapcsolódás · ' : 'NEM ÉLŐ · ') + W.age(a) + ' óta nincs új kép';
    if (L.className !== cls) L.className = cls; if (L.lastChild.textContent !== text) L.lastChild.textContent = text; root.classList.toggle('old', old);
    const gone = old || (state === 'wait' && (why || Date.now() - began > 8000)); $('gone').hidden = !gone;
    if (gone) { const t = old ? 'Ez a kép ' + W.age(a) + ' régi (' + hhmm(link.at) + ')' : 'Nincs kapcsolat a laptoppal', w = why || (navigator.onLine === false ? 'A telefonnak nincs hálózata.' : 'A laptop nem válaszol: alszik, nincs hálózata, vagy nem fut rajta a relé. Magától újrapróbálom.'); if ($('gone-title').textContent !== t) $('gone-title').textContent = t; if ($('gone-why').textContent !== w) $('gone-why').textContent = w; }
    if (was !== state) { if (state === 'live' || was === 'live') S.settle(); words(); wake(); }
  }
  const began = Date.now(), at = () => (state === 'live' ? link.pcNow() : link.at);       // in an old picture time stands still
  function tick() { if (document.hidden) return; refresh(); if (state === 'live') words(); if (Date.now() - tried > 15e3 && link.age() > 15e3) connect(); }   // a dead line can look open for minutes
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; clearTimeout(timer); clearTimeout(retry); retry = 0; if (es) { es.close(); es = null; } link.broke(); } else { tries = 0; link.broke(); refresh(); S.settle(); connect(); wake(); } });
  addEventListener('online', () => { tries = 0; connect(); }); addEventListener('pageshow', e => { if (e.persisted) { link.broke(); refresh(); connect(); } });

  // ---------------------------------------------------------------- the words
  function icon(m, r = 6, size = 18) { const c = make('canvas', 'icon'), d = Math.min(3, devicePixelRatio || 1); c.width = c.height = size * d; c.style.width = c.style.height = size + 'px'; const g = c.getContext('2d'); g.scale(d, d); VF.view.mark(g, size / 2, size / 2, r, m, V.P, 0); c.setAttribute('aria-hidden', 'true'); return c; }
  function words() {
    const now = at(), list = W.sort(people), key = JSON.stringify([V.P.id, open, state === 'live', snap && snap.words, list.map(s => [s.id, s.name, s.mark, s.station, s.room, s.label, s.agents.length, W.span(now - s.since), s.id === open && [s.ctx, s.flow]]), snap && snap.feed.length && snap.feed[snap.feed.length - 1].t]); if (key === listKey || !snap) return; listKey = key;
    const h = W.headline(people.map(s => ({ ...s, room: roomName(s.room) })), now); $('mark').replaceChildren(icon(h.mark, 11, 30)); $('title').textContent = state === 'live' ? h.title : 'Akkor: ' + h.title[0].toLowerCase() + h.title.slice(1); $('sub').textContent = h.sub; document.title = (h.mark === 'ask' ? '! ' : '') + h.title + ' · Metszet';
    $('counts').replaceChildren(...W.GROUPS.map(([m, w, ms]) => { const n = people.filter(s => ms.includes(s.mark)).length, b = make('button'); b.type = 'button'; b.disabled = !n; b.setAttribute('aria-label', n + ' ' + w); b.append(icon(m), make('b', '', n), make('span', '', w)); b.addEventListener('click', () => { const l = list.filter(s => ms.includes(s.mark)); choose(l[(l.findIndex(s => s.id === open) + 1) % l.length].id, true); }); return b; }));
    const el = $('list'), top = el.scrollTop, focus = el.contains(document.activeElement) && document.activeElement.dataset.sid; el.replaceChildren();
    for (const s of list) {
      const b = make('button'), on = s.id === open, busy = s.mark === 'work', help = s.agents.filter(a => a.state !== 'done').length; b.type = 'button'; b.dataset.sid = s.id; b.setAttribute('aria-expanded', String(on));
      b.append(icon(s.mark), make('b', '', s.name), make('em', s.mark, W.WORD[s.mark]), make('small', '', [roomName(s.room), s.label || (busy ? W.DOES[s.station] : ''), W.span(now - s.since), help ? help + ' segéd' : ''].filter(Boolean).join(' · '))); b.addEventListener('click', () => choose(on ? '' : s.id, true)); el.appendChild(b); if (focus === s.id) b.focus({ preventScroll: true });
      if (on) { const dl = make('dl'), row = (k, v) => { if (v) dl.append(make('dt', '', k), make('dd', '', v)); }, f = s.flow; row('Kezdete', s.since ? hhmm(s.since) : ''); row('Kontextus', s.ctx ? nf.format(s.ctx) + ' token' : ''); row('Token/perc', 'be ' + nf.format(f.input + f.cacheWrite) + ', ki ' + nf.format(f.output)); row('Fut most', f.run ? f.run + ' parancs' : ''); row('Segédek', s.agents.map((a, i) => (a.name || i + 1 + '. segéd') + ': ' + (a.state === 'work' ? W.DOES[a.station] : W.WORD[a.state])).join(', ')); el.appendChild(dl); }
    }
    if (!list.length) el.appendChild(make('p', '', 'Most senki nincs az épületben.'));
    const said = snap.feed.filter(e => people.some(s => s.id === e.sid) && !['read', 'desk', 'run', 'comm', 'say'].includes(e.kind)).slice(-8).reverse();
    if (said.length) { const ol = make('ol'); for (const e of said) { const li = make('li'), s = make('span', e.kind === 'error' || (e.kind === 'test' && !e.ok) ? 'fail' : e.kind === 'ask' ? 'ask' : ''); s.append(make('b', '', people.find(x => x.id === e.sid).name + ' '), e.kind === 'test' ? (e.ok ? 'tesztjei átmentek' : 'tesztjei elbuktak') : W.SAY[e.kind]); li.append(make('time', '', hhmm(e.t)), s); ol.appendChild(li); } el.append(make('h2', '', 'Mi történt'), ol); }
    el.appendChild(make('p', '', { none: 'Csak fedőnevek és számok jönnek át. A nevek a laptopon kapcsolhatók be.', names: 'A munkamenetek címe is átjön, a munka szövege nem.', all: 'A munkamenetek címe és rövid leírása is átjön.' }[snap.words] || '')); el.scrollTop = top;
  }

  // ---------------------------------------------------------------- choosing and moving
  function choose(id, go) { open = id; const s = people.find(x => x.id === id); V.sel.room = s ? s.room : ''; V.sel.sid = id; if (s && go && roomRec(s.room)) V.fly(near(s.room), calm() ? 0 : 420); listKey = ''; words(); const b = id && $('list').querySelector('[data-sid="' + id + '"]'); if (b) b.scrollIntoView({ block: 'nearest' }); wake(); }
  // close enough to read, with the neighbours still in sight
  const near = id => { const b = V.roomBox(id); return { ...b, z: Math.min(b.z, 1.5) }; };
  const stage = $('stage'), spot = e => { const b = stage.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }, touches = new Map(); let press = null, tapped = { t: 0 };
  stage.addEventListener('pointerdown', e => { if (e.target.closest('.gone') || e.button) return; const p = spot(e); touches.set(e.pointerId, p); press = touches.size === 1 ? { p, x: V.cam.x, y: V.cam.y, far: 0 } : null; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', e => {
    if (!touches.has(e.pointerId)) return; const p = spot(e), was = touches.get(e.pointerId); touches.set(e.pointerId, p);
    if (touches.size === 2) { const o = [...touches].find(([id]) => id !== e.pointerId)[1], a = Math.hypot(was[0] - o[0], was[1] - o[1]), b = Math.hypot(p[0] - o[0], p[1] - o[1]); if (a > 8) V.zoomAt((p[0] + o[0]) / 2, (p[1] + o[1]) / 2, b / a); V.set({ x: V.cam.x - (p[0] - was[0]) / 2 / V.cam.z, y: V.cam.y - (p[1] - was[1]) / 2 / V.cam.z }); wake(); return; }
    if (!press) return; const dx = p[0] - press.p[0], dy = p[1] - press.p[1]; press.far = Math.max(press.far, Math.hypot(dx, dy)); if (press.far > 9) { V.set({ x: press.x - dx / V.cam.z, y: press.y - dy / V.cam.z }); wake(); }
  });
  const end = e => { if (!touches.delete(e.pointerId)) return; if (press && press.far <= 9 && e.type === 'pointerup') tap(press.p); press = null; if (touches.size === 1) { const p = [...touches.values()][0]; press = { p, x: V.cam.x, y: V.cam.y, far: 99 }; } }; stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
  // a finger is wide: the nearest name within its reach, then the room under it
  function tap(p) {
    const now = Date.now(), twice = now - tapped.t < 320 && Math.hypot(p[0] - tapped.p[0], p[1] - tapped.p[1]) < 40; tapped = { t: now, p }; if (twice) { whole(); return; }
    const far = c => Math.hypot(Math.max(c.x - p[0], 0, p[0] - c.x - c.w), Math.max(c.y - p[1], 0, p[1] - c.y - c.h)), c = chips.slice().sort((a, b) => far(a) - far(b))[0]; if (c && far(c) < 18) { choose(c.id, true); return; }
    const id = V.hitRoom(...p), s = id && people.find(x => x.room === id); if (s) choose(s.id, true); else { open = ''; V.sel.room = id; if (id) V.fly(near(id), calm() ? 0 : 420); listKey = ''; words(); wake(); }
  }
  function whole() { open = ''; V.sel.room = V.sel.sid = ''; V.fly(V.whole(), calm() ? 0 : 420); listKey = ''; words(); wake(); }

  // ---------------------------------------------------------------- switches, all remembered on the phone
  const press1 = (k, on) => document.querySelector('[data-do="' + k + '"]').setAttribute('aria-pressed', String(!!on));
  function theme(day) { root.dataset.theme = day ? 'day' : 'night'; document.querySelector('meta[name="theme-color"]').content = day ? '#f5f3ed' : '#121416'; V.setTheme(day ? K.DAY : K.NIGHT); press1('theme', day); listKey = ''; words(); wake(); }
  function list(on) { body.classList.toggle('nolist', !on); press1('list', on); }
  const DO = { whole, again: () => { tries = 0; connect(); }, list: () => { const on = body.classList.contains('nolist'); store.set('list', on); list(on); }, motion: () => { motion = !motion; store.set('motion', motion); press1('motion', motion); S.settle(); wake(); }, theme: () => { const day = root.dataset.theme !== 'day'; store.set('day', day); theme(day); } };
  document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b) DO[b.dataset.do](); });
  // the divider between the picture and the list: up and down in portrait, sideways in landscape
  const split = $('split'), wide = () => matchMedia('(orientation: landscape) and (max-height: 560px)').matches, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function size(v, w = wide()) { if (w) { v = clamp(v, 200, innerWidth * .6); body.style.setProperty('--list-w', v + 'px'); } else { v = clamp(v, 90, innerHeight * .62); body.style.setProperty('--list-h', v + 'px'); } store.set(w ? 'width' : 'height', v); }
  split.addEventListener('pointerdown', e => { split.setPointerCapture(e.pointerId); const w = wide(), p0 = w ? e.clientX : e.clientY, v0 = w ? $('list').offsetWidth : $('list').offsetHeight; split.onpointermove = m => size(w ? v0 + m.clientX - p0 : v0 - (m.clientY - p0), w); split.onpointerup = split.onpointercancel = () => { split.onpointermove = null; }; });
  split.addEventListener('keydown', e => { const d = { ArrowUp: 24, ArrowRight: 24, ArrowDown: -24, ArrowLeft: -24 }[e.key]; if (d) { size((wide() ? $('list').offsetWidth : $('list').offsetHeight) + d); e.preventDefault(); } });
  if (store.get('height')) body.style.setProperty('--list-h', store.get('height') + 'px'); if (store.get('width')) body.style.setProperty('--list-w', store.get('width') + 'px');

  new ResizeObserver(() => { const all = Math.abs(V.cam.z / V.whole().z - 1) < .03; V.size(); if (all || !snap) V.set(V.whole()); wake(); }).observe(stage); reduced.addEventListener('change', () => { S.settle(); wake(); });
  VF.phone = { S, V, link, draw, choose, whole, connect, get state() { return state; }, get people() { return people; }, get chips() { return chips; }, get drawing() { return !!(raf || timer); } };
  list(store.get('list', true)); press1('motion', motion); V.size(); V.set(V.whole()); theme(store.get('day', false)); refresh(); connect(); setInterval(tick, 1000);
})();
