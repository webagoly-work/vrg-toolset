// The Facility's live view (inlined by build.js). One canvas behind both views: on the map it is Gép's ground, in the live view it draws
// the building cut open: every running session is an office, its figure walks in from the lift and stands where the work is.
(function () {
  'use strict';
  const $ = s => document.querySelector('[data-role="' + s + '"]');
  const stage = $('stage'), space = $('live-space'), cv = $('bg'), g = cv.getContext('2d');
  const C = { bg: '#0d0f10', sunk: '#08090a', panel: '#131617', raised: '#191d1f', hair: '#282c2d', line: '#4a4e4f', edge: '#7c868c', ink: '#eceff0',
    dim: '#a9b1b5', faint: '#7d868b', live: '#f5d547', run: '#7fdbe4', ask: '#f2a250', stop: '#ff5d50', pass: '#82d69c' };
  const MONO = '"JetBrains Mono","Cascadia Mono",Consolas,monospace', SANS = 'Inter,"Segoe UI",system-ui,sans-serif';
  const STATE = { work: ['DOLGOZIK', C.run], think: ['GONDOLKODIK', C.live], ask: ['RÁD VÁR', C.ask], done: ['KÉSZ, TE JÖSSZ', C.pass], rest: ['PIHEN', C.faint], unknown: ['NEM TUDNI', C.faint], gone: ['KILÉP', C.faint] };
  const PLACE = { read: 'irattár', desk: 'íróasztal', run: 'gépterem', comm: 'adó' };
  const KIND = { say: ['mondja', C.ink], prompt: ['új kérés érkezett', C.live], ask: ['kérdez', C.ask], error: ['hiba', C.stop], read: ['olvas', C.run], desk: ['ír', C.run], run: ['futtat', C.run], comm: ['kapcsolatban', C.run],
    test: ['tesztet futtatott', C.run], commit: ['commitolt', C.pass], publish: ['artifactot tett közzé', C.pass], msg: ['üzenetet kapott', C.run], compact: ['összetömörítette a kontextusát', C.faint] };
  const AT = { read: .15, desk: .39, run: .64, comm: .87 };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* no storage */ } } };
  const SHAFT = 54, ROOMH = 176, GAP = 10, TOP = 14;

  let on = false, link = 'off', demo = false, snap = { sessions: [], feed: [] }, sel = null, W = 0, H = 0, cols = 1, roomW = 300;
  const rooms = new Map();     // session id → { s, x, y, row, gone, flash, typed, label, people: Map }
  const cabin = { y: 0, to: 0 };
  let specks = [], pulses = [], feedSeen = 0, feedKey = '';
  const clock = t => new Date(t).toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const ago = t => { const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 60 ? s + ' mp' : s < 3600 ? Math.floor(s / 60) + ' p' : Math.floor(s / 3600) + ' ó ' + Math.floor(s % 3600 / 60) + ' p'; };
  const fit = (t, w) => { t = String(t || ''); if (g.measureText(t).width <= w) return t; let a = 0, b = t.length; while (a < b) { const m = (a + b + 1) >> 1; if (g.measureText(t.slice(0, m) + '…').width <= w) a = m; else b = m - 1; } return t.slice(0, a) + '…'; };

  // ---------------------------------------------------------------- data → rooms and people
  function take(d) {
    if (!d || d.format !== 'vrg-facility-live' || d.version !== 1) return;
    snap = d;
    const now = performance.now(), ids = new Set(d.sessions.map(s => s.id));
    for (const s of d.sessions) {
      let r = rooms.get(s.id);
      if (!r) { r = { people: new Map(), flash: 0, typed: 0, label: '' }; rooms.set(s.id, r); }
      r.s = s; r.gone = 0;
      const line = (s.tool ? s.tool + (s.label ? ' · ' : '') : '') + s.label;
      if (line !== r.label) { r.label = line; r.typed = 0; }
      const crew = [{ ...s, id: 'main', lead: true }].concat(s.agents.slice(0, 6));
      const here = new Set(crew.map(p => p.id));
      crew.forEach((p, i) => {
        let a = r.people.get(p.id);
        if (!a) { a = { x: null, wait: now + 350 * i, phase: i * 1.7 }; r.people.set(p.id, a); }
        Object.assign(a, { state: p.state, station: p.station, lead: !!p.lead, name: p.name, slot: i, leaving: false });
      });
      for (const [id, a] of r.people) if (!here.has(id)) a.leaving = true;
    }
    for (const [id, r] of rooms) if (!ids.has(id) && !r.gone) { r.gone = now; r.s = { ...r.s, state: 'gone', agents: [] }; for (const a of r.people.values()) a.leaving = true; }
    const fresh = d.feed.filter(e => e.t > feedSeen);
    if (feedSeen) for (const e of fresh) { const r = rooms.get(e.sid); if (r) { r.flash = 1; r.flashC = (KIND[e.kind] || KIND.say)[1]; if (!calm.matches && pulses.length < 40) pulses.push({ sid: e.sid, k: 0, c: r.flashC }); } }
    if (d.feed.length) feedSeen = Math.max(feedSeen, d.feed[d.feed.length - 1].t);
    if (sel && !ids.has(sel)) sel = null;
    layout(); chrome();
  }

  function layout() {
    W = stage.clientWidth; H = stage.clientHeight;
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!on) return;
    cols = Math.max(1, Math.min(3, Math.floor((W - SHAFT - 12) / 300))); roomW = (W - SHAFT - 12) / cols;
    const list = [...rooms.values()].filter(r => !r.gone).sort((a, b) => snap.sessions.indexOf(a.s) - snap.sessions.indexOf(b.s)).concat([...rooms.values()].filter(r => r.gone));
    list.forEach((r, i) => { r.row = Math.floor(i / cols); r.x = SHAFT + (i % cols) * roomW; r.y = TOP + r.row * (ROOMH + GAP); });
    space.style.height = list.length ? TOP + Math.ceil(list.length / cols) * (ROOMH + GAP) + 6 + 'px' : 'auto';
    // a real button over each office: the canvas itself says nothing to a keyboard or a screen reader
    const want = list.filter(r => !r.gone);
    space.querySelectorAll('.live-room').forEach(b => { if (!want.some(r => r.s.id === b.dataset.id)) b.remove(); });
    for (const r of want) {
      let b = space.querySelector('.live-room[data-id="' + r.s.id + '"]');
      if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'live-room'; b.dataset.id = r.s.id; b.addEventListener('click', () => pick(r.s.id)); space.appendChild(b); }
      b.setAttribute('aria-label', r.s.name + ': ' + STATE[r.s.state][0].toLowerCase());
      Object.assign(b.style, { left: r.x + 'px', top: r.y + 'px', width: roomW - 4 + 'px', height: ROOMH + 'px' });
    }
  }

  // ---------------------------------------------------------------- drawing
  const rect = (x, y, w, h, fill, stroke) => { if (fill) { g.fillStyle = fill; g.fillRect(x, y, w, h); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1; g.strokeRect(Math.round(x) + .5, Math.round(y) + .5, Math.round(w) - 1, Math.round(h) - 1); } };
  const text = (t, x, y, font, color, align) => { g.font = font; g.fillStyle = color; g.textAlign = align || 'left'; g.textBaseline = 'alphabetic'; g.fillText(t, x, y); };
  function brackets(x, y, w, h, c, n) {
    g.strokeStyle = c; g.lineWidth = 1.5; g.beginPath();
    for (const [a, b, i, j] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) { g.moveTo(a + i * n, b); g.lineTo(a, b); g.lineTo(a, b + j * n); }
    g.stroke();
  }
  function ground(t, dt, oy) {
    g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = C.hair; g.lineWidth = 1; g.beginPath();
    for (let y = 48 - (oy % 96) - 96; y < H + 48; y += 96) for (let x = 48; x < W; x += 96) { g.moveTo(x - 4.5, y + .5); g.lineTo(x + 4.5, y + .5); g.moveTo(x + .5, y - 4.5); g.lineTo(x + .5, y + 4.5); }
    g.stroke();
    if (calm.matches) return;
    // small crosses wait on the grid, then dart along it to another corner; more of them move when more sessions work
    const busy = snap.sessions.filter(s => s.state === 'work' || s.state === 'think').length, n = Math.min(26, 8 + busy * 3);
    while (specks.length < n) specks.push({ x: Math.random() * W, y: Math.random() * H, w: Math.random() * 6 });
    if (specks.length > n) specks.length = n;
    g.strokeStyle = C.run; g.globalAlpha = .5; g.beginPath();
    for (const p of specks) {
      if (p.w > 0) { p.w -= dt; if (p.w <= 0) { const v = Math.random() < .5; p.tx = v ? p.x : Math.random() * W; p.ty = v ? Math.random() * H : p.y; } }
      else { const k = Math.min(1, dt * 7); if (Math.hypot(p.tx - p.x, p.ty - p.y) > 6) { g.moveTo(p.x, p.y); g.lineTo(p.x + (p.tx - p.x) * .18, p.y + (p.ty - p.y) * .18); } p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; if (Math.hypot(p.tx - p.x, p.ty - p.y) < .6) p.w = 1 + Math.random() * 7; }
      g.moveTo(p.x - 3, p.y); g.lineTo(p.x + 3, p.y); g.moveTo(p.x, p.y - 3); g.lineTo(p.x, p.y + 3);
    }
    g.stroke(); g.globalAlpha = 1;
  }

  function furniture(r, fy, t) {
    const x0 = r.x, w = roomW - 4, use = {};
    for (const a of r.people.values()) if (a.there && !a.leaving && (a.state === 'work' || a.state === 'think')) use[a.station] = true;
    const at = k => x0 + w * AT[k], lit = k => (use[k] ? C.run : C.line);
    // a lamp comes on over the place in use
    for (const k in AT) { const lx = at(k); rect(lx - 9, r.y + 50, 18, 2, use[k] ? C.live : C.hair); if (use[k]) { const l = g.createLinearGradient(0, r.y + 52, 0, fy); l.addColorStop(0, 'rgba(245,213,71,.16)'); l.addColorStop(1, 'rgba(245,213,71,0)'); g.fillStyle = l; g.beginPath(); g.moveTo(lx - 9, r.y + 52); g.lineTo(lx + 9, r.y + 52); g.lineTo(lx + 44, fy); g.lineTo(lx - 44, fy); g.fill(); } }
    // the archive: a cabinet, a drawer slides out while something is read
    let x = at('read'); rect(x - 17, fy - 60, 34, 60, C.raised, lit('read'));
    for (let i = 0; i < 4; i++) { const out = use.read && Math.floor(t * 1.3) % 4 === i ? 4 : 0; rect(x - 14 - out, fy - 56 + i * 14, 28 + out * 2, 11, out ? C.hair : C.panel, lit('read')); rect(x - 3, fy - 51 + i * 14, 6, 1, lit('read')); }
    // the desk: a screen that fills with lines
    x = at('desk'); rect(x - 26, fy - 22, 52, 3, lit('desk')); rect(x - 23, fy - 19, 2, 19, C.line); rect(x + 21, fy - 19, 2, 19, C.line);
    rect(x - 3, fy - 28, 6, 6, C.line); rect(x - 20, fy - 54, 40, 27, C.sunk, lit('desk'));
    if (use.desk) { const n = Math.floor(t * 3) % 6; for (let i = 0; i <= n && i < 5; i++) rect(x - 16, fy - 50 + i * 4.5, 8 + ((i * 37 + Math.floor(t * 3 / 6) * 13) % 23), 1.5, C.run); }
    // the machine room: a rack with lamps
    x = at('run'); rect(x - 16, fy - 76, 32, 76, C.raised, lit('run'));
    for (let i = 0; i < 6; i++) { rect(x - 12, fy - 71 + i * 12, 24, 8, C.sunk); for (let k = 0; k < 4; k++) rect(x - 9 + k * 6, fy - 68 + i * 12, 2, 2, use.run && Math.sin(t * (3 + k) + i * 2.1 + k) > .1 ? C.run : C.line); }
    // the transmitter: a console with a mast, rings while it talks to the outside
    x = at('comm'); rect(x - 14, fy - 26, 28, 26, C.raised, lit('comm')); rect(x - .5, fy - 62, 1, 36, lit('comm')); rect(x - 5, fy - 52, 10, 1, lit('comm')); rect(x - 2, fy - 65, 4, 4, lit('comm'));
    if (use.comm) { g.strokeStyle = C.run; for (let i = 0; i < 3; i++) { const k = calm.matches ? i / 3 : (t * .7 + i / 3) % 1; g.globalAlpha = 1 - k; g.beginPath(); g.arc(x, fy - 63, 4 + k * 15, -2.6, -.54); g.stroke(); } g.globalAlpha = 1; }
  }

  function person(a, x, fy, t) {
    const s = a.lead ? 1 : .82, c = a.leaving ? C.dim : C.ink, walk = !a.there, sw = walk ? Math.sin(t * 11 + a.phase) * 5 : 0;
    const typing = a.there && a.state === 'work', bob = typing && !calm.matches ? Math.sin(t * 14 + a.phase) * 1.5 : 0;
    g.save(); g.translate(x, fy); g.scale(s * (a.dir || 1), s); g.strokeStyle = c; g.fillStyle = c; g.lineWidth = 2.6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, -13); g.lineTo(sw - (walk ? 0 : 3), -1); g.moveTo(0, -13); g.lineTo(-sw + (walk ? 0 : 3), -1); g.stroke();
    g.beginPath(); g.moveTo(-5, -27); g.lineTo(5, -27); g.lineTo(3, -12); g.lineTo(-3, -12); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(4, -25); if (typing) g.lineTo(11, -21 + bob); else g.lineTo(5 - sw * .6, -15); g.moveTo(-4, -25); if (typing) g.lineTo(9, -19 - bob); else g.lineTo(-5 + sw * .6, -15); g.stroke();
    g.beginPath(); g.arc(0, -32.5, 4.6, 0, 7); g.fill(); g.restore();
    // the watching system's frame: yellow for the session itself, cyan for its helpers, the state's colour when it wants something
    const h = 40 * s, w = 24 * s, box = a.state === 'ask' ? C.ask : a.lead ? C.live : C.run;
    g.globalAlpha = a.leaving || a.state === 'rest' ? .35 : 1; brackets(x - w / 2, fy - h, w, h + 1, box, 5);
    const y = fy - h - 9;
    if (!a.leaving && a.there) {
      if (a.state === 'ask') text('!', x, y + 4, '700 15px ' + MONO, C.ask, 'center');
      else if (a.state === 'work') { g.strokeStyle = C.run; g.lineWidth = 2; const k = calm.matches ? 0 : t * 4 + a.phase; g.beginPath(); g.arc(x, y, 4.5, k, k + 4); g.stroke(); }
      else if (a.state === 'think') for (let i = 0; i < 3; i++) rect(x - 7 + i * 6, y - (calm.matches ? 0 : Math.max(0, Math.sin(t * 5 - i * .8)) * 4), 3, 3, C.live);
      else if (a.state === 'done') { g.strokeStyle = C.pass; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x - 1, y + 3); g.lineTo(x + 5, y - 4); g.stroke(); }
      else text(a.state === 'unknown' ? '?' : 'z', x, y + 3, '500 11px ' + MONO, C.faint, 'center');
    }
    g.globalAlpha = 1;
  }

  function office(r, t, dt, now) {
    const s = r.s, st = STATE[s.state] || STATE.rest, x = r.x, y = r.y, w = roomW - 4, fy = y + ROOMH - 22, dark = s.state === 'rest' || s.state === 'gone';
    rect(x, y, w, ROOMH, dark ? C.sunk : C.panel, C.hair);
    if (r.flash > 0) { r.flash = Math.max(0, r.flash - dt * 1.4); if (!calm.matches) { g.globalAlpha = r.flash * .5; rect(x + (1 - r.flash) * w, y + 1, 2, ROOMH - 2, r.flashC); g.globalAlpha = 1; } }
    // head: lamp, name, state in words, how long
    const slow = s.state === 'ask' && !calm.matches ? .55 + .45 * Math.sin(t * 4) : 1;
    g.globalAlpha = slow; rect(x + 12, y + 13, 8, 8, st[1]); g.globalAlpha = 1;
    g.font = '500 10.5px ' + MONO; const right = st[0] + (s.state === 'gone' ? '' : ' · ' + ago(s.since || s.at)), rw = g.measureText(right).width;
    text(right, x + w - 12, y + 21, '500 10.5px ' + MONO, st[1], 'right');
    g.font = '500 13px ' + SANS; text(fit(s.name, w - rw - 52), x + 28, y + 21.5, '500 13px ' + SANS, dark ? C.dim : C.ink);
    // the ticker types out what it is doing
    r.typed = calm.matches ? 999 : r.typed + dt * 55;
    g.font = '400 11px ' + MONO; const full = fit(r.label, w - 32), shown = full.slice(0, Math.floor(r.typed));
    text(shown, x + 12, y + 40, '400 11px ' + MONO, dark ? C.faint : C.dim);
    if (shown.length < full.length || ((s.state === 'work' || s.state === 'think') && Math.floor(t * 2) % 2 && !calm.matches)) rect(x + 14 + g.measureText(shown).width, y + 31, 6, 10, C.live);
    g.globalAlpha = dark ? .45 : 1; furniture(r, fy, t); g.globalAlpha = 1;
    // floor, doors, and how full the context is
    rect(x, fy, w, 1, C.edge); rect(x, fy - 48, 2, 48, C.bg); rect(x + w - 2, fy - 48, 2, 48, C.bg);
    const ctx = s.ctx ? 'kontextus ' + Math.round(s.ctx / 1000) + 'k' : '', extra = s.agents.length > 6 ? ' · +' + (s.agents.length - 6) + ' segéd' : s.agents.length ? ' · ' + s.agents.length + ' segéd' : '';
    text(fit((s.tags || s.place || '') + extra, w - 130), x + 12, y + ROOMH - 7, '400 10.5px ' + MONO, C.faint); text(ctx, x + w - 12, y + ROOMH - 7, '400 10.5px ' + MONO, C.faint, 'right');
    if (sel === s.id) brackets(x + 1, y + 1, w - 2, ROOMH - 2, C.live, 14);
    // people: from the lift through the open doors of this floor to their station
    for (const [id, a] of r.people) {
      const lift = SHAFT / 2 - x;
      if (a.x === null) { if (now < a.wait) continue; cabin.to = r.y; a.x = calm.matches ? w * AT[a.station] : lift; }
      const side = a.lead || a.station === 'comm' ? -1 : 1, goal = a.leaving ? lift : Math.max(12, Math.min(w - 14, w * AT[a.station] + side * (36 + 21 * (a.lead ? 0 : a.slot - (side > 0 ? 1 : 0))))), d = goal - a.x, step = (a.leaving ? 110 : 90 + Math.abs(d) * .25) * dt;
      if (calm.matches || Math.abs(d) <= step) { a.x = goal; a.there = true; if (a.leaving) { r.people.delete(id); cabin.to = r.y; continue; } a.dir = -side; } else { a.x += Math.sign(d) * step; a.dir = Math.sign(d); a.there = false; }
      a.px = x + a.x; a.py = fy;
    }
  }

  function live(t, dt, now) {
    const oy = stage.scrollTop, list = [...rooms.values()], bottom = TOP + Math.ceil(list.length / cols) * (ROOMH + GAP);
    if (!list.length) return;
    g.save(); g.translate(0, -oy);
    rect(8, TOP, SHAFT - 14, bottom - TOP - GAP, C.sunk, C.hair); rect(SHAFT / 2, TOP, 1, bottom - TOP - GAP, C.hair);
    cabin.y += (cabin.to - cabin.y) * Math.min(1, dt * 5); rect(11, cabin.y + ROOMH - 80, SHAFT - 20, 58, C.raised, C.live); rect(SHAFT / 2, cabin.y + ROOMH - 80, 1, 58, C.line);
    for (let i = 0; i < Math.ceil(list.length / cols); i++) text('F' + (i + 1), SHAFT / 2 + 1, TOP + i * (ROOMH + GAP) + 18, '500 11px ' + MONO, C.dim, 'center');
    for (const r of list) if (r.y < oy + H && r.y + ROOMH > oy || r.gone) office(r, t, dt, now);
    for (const r of list) for (const a of r.people.values()) if (a.x !== null) person(a, a.px, a.py, t);
    // every new line in the log runs along the floor from its office to the lift shaft
    pulses = pulses.filter(p => { const r = rooms.get(p.sid); p.k += dt * 1.1; if (!r || p.k >= 1) return false; const x = r.x + roomW / 2 + (SHAFT / 2 - r.x - roomW / 2) * p.k; rect(x - 9, r.y + ROOMH - 22, 18, 2, p.c); return true; });
    g.restore();
    for (const [id, r] of rooms) if (r.gone && !r.people.size && now - r.gone > 1500) { rooms.delete(id); layout(); }
  }

  let prev = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden || now - prev < (calm.matches ? 500 : 32)) return;
    const dt = Math.min(.1, (now - prev) / 1000); prev = now;
    if (stage.clientWidth !== W || stage.clientHeight !== H) layout();
    ground(now / 1000, dt, stage.scrollTop); if (on) live(now / 1000, dt, now);
  }

  // ---------------------------------------------------------------- the words around it: crew list, facts, log
  const make = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  function pick(id) { sel = sel === id ? null : id; feedKey = ''; chrome(); if (sel) $('panel').classList.add('open'); }
  function chrome() {
    const S = snap.sessions, count = k => S.filter(s => k.includes(s.state)).length;
    if (on || link !== 'off') $('mode').textContent = link === 'live' ? (demo ? 'BEMUTATÓ · kitalált adatok' : 'ÉLŐ · ' + S.length + ' munkamenet') : link === 'lost' ? 'KAPCSOLAT MEGSZAKADT' : '';
    if (!on) return;
    const ro = $('readouts'); ro.textContent = '';
    for (const [k, v] of [['DOLGOZIK', count(['work', 'think'])], ['RÁD VÁR', count(['ask'])], ['KÉSZ', count(['done', 'rest'])], ['SEGÉD', S.reduce((n, s) => n + s.agents.length, 0)]]) { const e = make('span', '', k + ' '); e.appendChild(make('i', '', v)); ro.appendChild(e); }
    const crew = $('crew');
    if (crew.children.length !== S.length || S.some((s, i) => crew.children[i].dataset.id !== s.id)) {
      crew.textContent = '';
      for (const s of S) { const b = make('button', 'crew-btn'); b.type = 'button'; b.dataset.id = s.id; b.append(make('i'), make('b'), make('small')); b.addEventListener('click', () => { pick(s.id); const r = rooms.get(s.id); if (r && sel) stage.scrollTo({ top: r.y - 20, behavior: calm.matches ? 'auto' : 'smooth' }); }); crew.appendChild(b); }
    }
    S.forEach((s, i) => { const b = crew.children[i], st = STATE[s.state]; b.style.setProperty('--c', st[1]); b.children[1].textContent = s.name; b.children[2].textContent = st[0].toLowerCase(); b.setAttribute('aria-current', s.id === sel ? 'true' : 'false'); });
    let note = space.querySelector('.live-note');
    if (S.length || rooms.size) { if (note) note.remove(); }
    else {
      if (!note) { note = make('div', 'live-note'); space.appendChild(note); }
      note.textContent = ''; note.appendChild(make('b', '', link === 'live' ? 'Üres az épület' : 'Nincs élő kapcsolat'));
      note.appendChild(document.createTextNode(link === 'live' ? 'Az elmúlt 45 percben egy Claude munkamenet sem írt. Amint egy elindul, belép a lifttel.' : 'Az élő nézethez a Létesítmény szervere kell: START → O → E, vagy node Facility/serve.js.'));
      if (link !== 'live') { const b = make('button', '', 'Bemutató kitalált adatokkal'); b.type = 'button'; b.addEventListener('click', startDemo); note.append(make('br'), b); }
    }
    panel();
  }
  function panel() {
    const s = snap.sessions.find(x => x.id === sel), lines = snap.feed.filter(e => !s || e.sid === s.id).slice(-40).reverse();
    const key = JSON.stringify([sel, s && [s.state, s.station, s.model, s.ctx, s.agents.length], lines[0], lines.length]);
    if (key === feedKey) return; feedKey = key;
    const P = $('panel'), top = P.scrollTop; P.textContent = '';
    const x = make('button', 'close', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Bezárás'); x.addEventListener('click', () => { sel = null; P.classList.remove('open'); feedKey = ''; chrome(); }); P.appendChild(x);
    if (s) {
      P.appendChild(make('h2', '', 'MUNKAMENET')); const h = make('div', 'unit-h'), d = make('div'); d.append(make('h3', '', s.name), make('p', '', s.tags || s.place)); h.appendChild(d); P.appendChild(h);
      const dl = make('dl', 'facts'); const row = (k, v) => { if (v) dl.append(make('dt', '', k), make('dd', '', v)); };
      row('Állapot', STATE[s.state][0].toLowerCase()); row('Hol áll', s.state === 'work' ? PLACE[s.station] : ''); row('Modell', s.model); row('Kontextus', s.ctx ? s.ctx.toLocaleString('hu-HU') + ' token' : ''); row('Mappa', s.place);
      for (const a of s.agents) row('Segéd', a.name + ' · ' + STATE[a.state][0].toLowerCase()); P.appendChild(dl);
      if (!demo) { const b = make('button', 'go', 'MUNKAVÁSZON'); b.type = 'button'; b.title = 'A munkamenet rajza (szerver: 8810)'; b.addEventListener('click', () => window.open('http://localhost:8810/#s=' + encodeURIComponent(s.id), '_blank', 'noopener')); P.appendChild(b); }
    }
    const h2 = make('h2', '', s ? 'NAPLÓ' : 'NAPLÓ · MINDENKI'); h2.style.marginTop = s ? '18px' : ''; P.appendChild(h2);
    const ul = make('ul', 'feed');
    for (const e of lines) { const k = KIND[e.kind] || KIND.say, li = make('li'); li.style.setProperty('--c', k[1]); li.append(make('time', '', clock(e.t)), make('b', '', (s && e.who === s.name ? '' : e.who + ' ') + k[0])); if (e.text || e.tool) li.appendChild(make('span', '', e.text || e.tool)); ul.appendChild(li); }
    if (!lines.length) ul.appendChild(make('li', '', 'Még nincs bejegyzés.')); P.appendChild(ul); P.scrollTop = top;
  }

  // ---------------------------------------------------------------- the feed: the server's stream, or an invented one on request
  let es = null, demoT = null;
  function connect() {
    if (es || !/^http:$/.test(location.protocol) || !window.EventSource) { chrome(); return; }
    es = new EventSource('/api/live');
    es.onmessage = e => { if (demo) return; link = 'live'; let d; try { d = JSON.parse(e.data); } catch (x) { return; } take(d); };
    es.onerror = () => { if (demo) return; link = link === 'live' || link === 'lost' ? 'lost' : 'off'; if (es.readyState === 2) { es = null; } chrome(); };
  }
  function startDemo() {
    demo = true; link = 'live'; rooms.clear(); let n = 0; const T0 = Date.now(), feed = [];
    const who = [['Karmester', 'irányítás', true], ['Fenyő', 'adatok', false], ['Bagoly', 'független', false], ['Hárs', 'szerepek', false]], sid = i => 'demo-' + i;
    const acts = [['work', 'read', 'Read', 'terv.md'], ['work', 'desk', 'Edit', 'szamlalo.js'], ['work', 'run', 'Bash', 'Tesztek futtatása'], ['think', 'desk', '', 'gondolkodik'], ['work', 'comm', 'WebSearch', 'források keresése'], ['ask', 'desk', 'AskUserQuestion', 'melyik változat legyen?'], ['done', 'desk', '', 'Elkészült a jelentés.']];
    const cur = who.map(() => ({ a: acts[3], since: T0 }));
    const tick = () => { const now = Date.now(); if (n) { const i = n % who.length; cur[i] = { a: acts[(n * 5 + i) % acts.length], since: now }; const a = cur[i].a; feed.push({ t: now, sid: sid(i), who: who[i][0], kind: a[0] === 'ask' ? 'ask' : a[0] === 'work' ? a[1] : 'say', tool: a[2], text: a[3] }); if (feed.length > 60) feed.shift(); }
      take({ format: 'vrg-facility-live', version: 1, at: now, feed: feed.slice(), sessions: who.slice(0, 2 + Math.min(2, n)).map((w, i) => ({ id: sid(i), name: w[0], tags: w[1], place: 'demo', model: 'opus', orchestrator: w[2], ctx: 60000 + n * 900 + i * 15000, at: now, since: cur[i].since,
        state: cur[i].a[0], station: cur[i].a[1], tool: cur[i].a[2], label: cur[i].a[3], agents: i === 1 && n % 14 > 4 ? [0, 1].map(k => ({ id: 'a' + k, name: 'segéd ' + (k + 1), state: 'work', station: k ? 'comm' : 'read', label: '' })) : [] })) }); n++; };
    clearInterval(demoT); tick(); demoT = setInterval(tick, 1800);
  }

  function show(v, keep) {
    on = v; document.body.classList.toggle('live', v);
    for (const b of $('views').children) b.setAttribute('aria-pressed', (b.dataset.v === 'live') === v ? 'true' : 'false');
    if (keep) store.set('vrg-facility.view', v ? 'live' : 'map');
    $('nav-title').textContent = v ? 'SZEMÉLYZET · CREW' : 'SZINTEK · FLOORS';
    feedKey = ''; stage.scrollTop = 0; $('panel').classList.remove('open'); layout();
    if (v) { chrome(); connect(); } else window.VRGFacility.refresh();
    if (!v) chrome();
  }
  for (const b of $('views').children) b.addEventListener('click', () => show(b.dataset.v === 'live', true));
  // the map's one-key shortcuts must not act on a map that is not shown; R (resize mode) stays
  document.addEventListener('keydown', e => { if (on && (/^[0-9/]$/.test(e.key) || e.key === 'Escape')) { e.stopImmediatePropagation(); if (e.key === 'Escape' && sel) pick(sel); } }, true);
  const params = new URLSearchParams(location.search);
  window.VRGFacilityLive = { take, show, rooms, demo: startDemo, get state() { return { on, link, demo, cols, sel }; } };
  requestAnimationFrame(frame);
  if (params.has('demo')) { show(true); startDemo(); }
  else if (location.hash === '#live' || (store.get('vrg-facility.view') === 'live' && !location.hash)) show(true);
  else { layout(); connect(); }
})();
