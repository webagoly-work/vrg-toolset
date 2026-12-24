// flows.js: what runs in the service lines, and the generator that feeds the lights. Every amount comes from the snapshot; a line with
// nothing in it is drawn dry. Two kinds of movement:
//   steady   a rate from the last two minutes (tokens, web calls, running processes): dashes that run along the whole way
//   parcels  one thing that happened (a message, a file, a commit, a compaction): one shape that travels once, from → to
//   VF.flows.list(sessions, hubs) → [{ type, from, to, room, sid, name, amount, k }]   pure; the tests and the line card use it too
(function (root) {
  'use strict';
  const VF = root.VF = root.VF || {}, K = VF.kit;
  const compact = n => (n < 1000 ? String(Math.round(n)) : n < 1e4 ? (n / 1000).toFixed(1).replace('.', ',') + ' e' : n < 1e6 ? Math.round(n / 1000) + ' e' : (n / 1e6).toFixed(1).replace('.', ',') + ' M');
  const fresh = f => (f.input || 0) + (f.cacheWrite || 0) + (f.output || 0);
  // how strong a flow looks: 0…1, on a log scale, so a small one is seen and a big one does not drown the rest
  const strong = (n, lo, hi) => (n <= 0 ? 0 : Math.max(.12, Math.min(1, Math.log(n / lo + 1) / Math.log(hi / lo + 1))));

  function list(sessions) {
    const out = []; for (const s of sessions) {
      const f = s.flow, room = s.room; if (!room) continue; const add = (type, from, to, amount, k, more) => { if (amount > 0) out.push({ type, from, to, room, sid: s.id, name: s.name, amount, k, ...more }); };
      if (s.mark === 'fail' || s.mark === 'stall') add('fire', 'v-plant', room, 1, 1);
      if (!f) continue;
      add('power', 'v-plant', room, fresh(f) || (f.run ? 1 : 0), Math.max(strong(fresh(f), 800, 120000), f.run ? .5 : 0), { run: f.run || 0 });
      add('supply', 'v-plant', room, (f.input || 0) + (f.cacheWrite || 0), strong((f.input || 0) + (f.cacheWrite || 0), 500, 90000));
      add('return', room, 'v-plant', f.output, strong(f.output, 200, 20000));
      add('air', room, 'out', f.web, strong(f.web, .5, 12));
    } return out;
  }
  function totals(sessions) { const t = { input: 0, cacheWrite: 0, cacheRead: 0, output: 0, run: 0, web: 0 }; for (const s of sessions) if (s.flow) for (const k in t) t[k] += s.flow[k] || 0; t.fresh = fresh(t); return t; }
  // the flywheel, radians a second: still without tokens, then faster and faster, never so fast that the spokes seem to jump
  const speedOf = n => (n > 0 ? .5 + 4.6 * (1 - Math.exp(-n / 60000)) : 0);

  // dash, gap, speed (units a second), width, and a tint that is no state's colour. Fire is the exception: it is the failure itself.
  const LOOK = { power: { d: [7, 17], v: 130, w: 1.5, c: '#fff0c4', day: '#8a6410' }, supply: { d: [3, 11], v: 62, w: 1.7, c: '#d4eef4', day: '#2f7d8f' }, return: { d: [3, 11], v: 62, w: 1.7, c: '#ffe0cc', day: '#fff3ea' }, air: { d: [1.4, 9], v: 84, w: 4.2, c: '#e8f1f4', day: '#ffffff' }, fire: { d: [9, 7], v: 26, w: 1.7, c: '', day: '' },
    comm: { v: 620 }, tube: { v: 540 }, drain: { v: 240 } };
  VF.flows = { list, totals, speedOf, strong, compact, LOOK, active: [], parcels: [], shown: { input: 0, cacheWrite: 0, cacheRead: 0, output: 0, fresh: 0, run: 0 }, angle: .4 };

  (VF.late = VF.late || []).push(app => {
    const { S, V } = app, X = VF.flows, still = () => app.calm(), sv = VF.services; let clock = 0, sum = totals([]);
    // a way in two versions: as far as the void goes, and (service view) through the wall up to the equipment
    const ways = new Map(); let forSvc = null;
    function way(type, from, to) {
      if (forSvc !== V.svc) { ways.clear(); forSvc = V.svc; } const key = type + '|' + from + '|' + to; if (ways.has(key)) return ways.get(key);
      const full = V.svc.route(type, from, to); let w = null;
      if (full) { const cut = full.map(p => p.slice()), end = (i, j, id) => { const r = V.svc.rooms.get(id), p = r && V.svc.tapOf(type, id); if (!p) return; if (p.y1 < r.y && p.y0 > r.y) cut[i][1] = Math.min(cut[j][1], r.y + 3); }; end(0, 1, from); end(cut.length - 1, cut.length - 2, to);
        const path = pts => { const p = new Path2D(); pts.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]))); return p; }; w = { full, cut, len: sv.lengthOf(full), cutLen: sv.lengthOf(cut), pFull: path(full), pCut: path(cut) }; }
      ways.set(key, w); return w;
    }
    X.way = way;
    X.take = () => { sum = totals(S.sessions); X.sum = sum; X.active = list(S.sessions).map(f => ({ ...f, way: way(f.type, f.from, f.to) })).filter(f => f.way); amounts(); };
    // one thing on its way; `done` runs when it arrives
    X.send = (type, from, to, o = {}) => { const w = way(type, from, to); if (!w || still()) { if (o.done) o.done(); return null; } if (X.parcels.length > 40) { if (o.done) o.done(); return null; } const p = { type, from, to, w, t0: clock + (o.wait || 0), v: o.time ? w.cutLen / o.time : LOOK[type].v * (o.fast || 1), size: o.size || 1, form: o.form || type, done: o.done }; X.parcels.push(p); return p; };

    V.hooks.step.push(dt => {
      clock += dt; const k = still() ? 1 : 1 - Math.exp(-dt / 2.4), z = X.shown; for (const n of ['input', 'cacheWrite', 'cacheRead', 'output', 'fresh', 'run']) { z[n] += ((sum[n] || 0) - z[n]) * k; if (Math.abs(z[n] - (sum[n] || 0)) < .5) z[n] = sum[n] || 0; }
      if (!still()) { X.angle = (X.angle + speedOf(z.fresh) * dt) % 6.28318; X.loop = (X.loop || 0) + (z.cacheRead > 0 ? 6 + 34 * strong(z.cacheRead, 2e4, 4e6) : 0) * dt; }
      for (const p of X.parcels.slice()) if (clock - p.t0 > p.w.cutLen / p.v) { X.parcels.splice(X.parcels.indexOf(p), 1); if (p.done) p.done(); }
    });
    // as long as something runs the picture is drawn smoothly
    V.hooks.wait.push(() => (still() ? null : X.parcels.length ? 26 : X.active.length || X.shown.fresh > 1 ? 33 : null));

    const only = t => !V.linesOff || !V.linesOff.has(t);
    V.hooks.back.push((g, P) => {
      const svc = V.inService, base = svc ? 1 : P.night ? .62 : .8; g.save(); g.lineCap = 'butt'; g.lineJoin = 'round';
      for (const type of ['air', 'fire', 'return', 'supply', 'power']) {
        const L = LOOK[type], color = type === 'fire' ? P.fail : P.night ? L.c : L.day, flows = X.active.filter(f => f.type === type); if (!flows.length || (svc && !only(type))) continue;
        // all ways of a type start at the same source with the same step, so where they share a pipe the dashes fall on each other and grow brighter
        g.strokeStyle = color; g.setLineDash(L.d); const n = L.d[0] + L.d[1], run = still() ? 0 : (clock * L.v) % n;
        for (const f of flows) { const out = f.from === 'v-plant' || f.type === 'air'; g.globalAlpha = base * (.3 + .6 * f.k); g.lineWidth = L.w * (.55 + .45 * f.k) * (f.run ? 1.35 : 1); if (out) { g.lineDashOffset = -run; } else { g.lineDashOffset = -(run - (svc ? f.way.len : f.way.cutLen) % n); } g.stroke(svc ? f.way.pFull : f.way.pCut); }
      }
      g.setLineDash([]); if (svc || still()) arrows(g, P); for (const p of X.parcels) parcel(g, P, p); g.globalAlpha = 1; g.restore();
    });
    // which way it goes, readable without movement
    function arrows(g, P) { const done = new Set(); for (const f of X.active) { if (V.inService && !only(f.type)) continue; const pts = f.way.cut, L = LOOK[f.type]; for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], n = Math.abs(bx - ax) + Math.abs(by - ay); if (n < 60) continue; const dx = Math.sign(bx - ax), dy = Math.sign(by - ay); for (let u = 40; u < n; u += 150) { const x = Math.round((ax + dx * u) / 50) * 50, y = Math.round((ay + dy * u) / 50) * 50, px = dx ? x : ax, py = dy ? y : ay, key = f.type + px + '|' + py; if (done.has(key)) continue; done.add(key); g.globalAlpha = 1; g.fillStyle = f.type === 'fire' ? P.fail : P.night ? L.c : L.day; g.strokeStyle = P.plate; g.lineWidth = .8; const s = 3.2; g.beginPath(); g.moveTo(px + dx * s, py + dy * s); g.lineTo(px - dx * s - dy * s, py - dy * s + dx * s); g.lineTo(px - dx * s + dy * s, py - dy * s - dx * s); g.closePath(); g.stroke(); g.fill(); } } } }
    function parcel(g, P, p) {
      const d = (clock - p.t0) * p.v; if (d < 0 || (V.inService && !only(p.type))) return; const svc = V.inService, pts = svc ? p.w.full : p.w.cut, q = sv.along(pts, svc ? d * p.w.len / p.w.cutLen : d), s = p.size; g.globalAlpha = 1;
      if (p.form === 'power') { g.strokeStyle = P.night ? '#fff6dc' : '#8a6410'; g.lineWidth = 2.4; g.setLineDash([46, 1e5]); g.lineDashOffset = 46 - (svc ? d * p.w.len / p.w.cutLen : d); g.globalAlpha = .9; g.stroke(svc ? p.w.pFull : p.w.pCut); g.setLineDash([]); return; }
      g.save(); g.translate(q[0], q[1]); if (q[2]) g.rotate(Math.PI / 2);
      if (p.form === 'comm') { glow(g, P, 13, P.night ? .5 : 0); g.fillStyle = P.night ? '#ffffff' : '#1c2226'; g.fillRect(-4.6 * s, -3.1 * s, 9.2 * s, 6.2 * s); g.strokeStyle = P.night ? '#1c2226' : '#ffffff'; g.lineWidth = .8; g.beginPath(); g.moveTo(-4.4 * s, -2.8 * s); g.lineTo(0, .7 * s); g.lineTo(4.4 * s, -2.8 * s); g.stroke(); }
      else if (p.form === 'drain') { g.fillStyle = P.night ? '#a59c8a' : '#6b6355'; g.beginPath(); g.ellipse(0, 0, 11 * s, 1.7, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(-13 * s, .3, 4 * s, 1.2, 0, 0, 7); g.fill(); }
      else { const big = p.form === 'commit' || p.form === 'publish'; glow(g, P, big ? 11 : 6, P.night ? .4 : 0); g.fillStyle = big ? (p.form === 'publish' ? P.paper : P.brass) : P.white; g.strokeStyle = P.plate; g.lineWidth = .6; const w = (big ? 6.4 : 3.2) * s; g.beginPath(); g.rect(-w, -1.7, 2 * w, 3.4); g.fill(); g.stroke(); g.fillStyle = P.dark; g.fillRect(-w, -1.7, 1.2, 3.4); g.fillRect(w - 1.2, -1.7, 1.2, 3.4); }
      g.restore();
    }
    const glow = (g, P, r, k) => { if (!k) return; const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, K.a('#ffffff', k)); q.addColorStop(1, K.a('#ffffff', 0)); g.fillStyle = q; g.fillRect(-r, -r, 2 * r, 2 * r); };

    // ---------------------------------------------------------------- the machine hall
    X.machine = A => {
      const { w, h, P, g } = A, z = X.shown, R = VF.rooms.plant, gx = w * R.GEN[0], r = R.GEN[2], b = R.GEN[1] + r + 6, on = strong(z.fresh, 800, 200000); R.rotor(A, gx, b, r, X.angle);
      if (on) { const q = g.createRadialGradient(gx + 62, -42, 4, gx + 62, -42, 96); q.addColorStop(0, A.a(P.warm, .34 * on)); q.addColorStop(1, A.a(P.warm, 0)); g.fillStyle = q; g.fillRect(gx - 40, -h + 2, 204, h - 4); for (let i = 0; i < 9; i++) A.box(gx + 36.4 + i * 6.4, 21, 1.6, 42, A.a(P.night ? '#fff0c4' : '#ffe9a8', .16 + .7 * on), { flat: 1, line: 0 }); }
      // the desk's three needles: new input, written to the cache, output
      [['input', 100000], ['cacheWrite', 100000], ['output', 20000]].forEach(([k, top], i) => A.gauge(gx - 156 + i * 12, 38, 5, Math.min(1, Math.sqrt(z[k] / top))));
      // the loop of the cache: read again and again, so it runs beside the generator and does not turn it
      const c = strong(z.cacheRead, 2e4, 4e6); if (c) { g.save(); g.setLineDash([4, 10]); g.lineDashOffset = -(X.loop || 0); g.lineWidth = 1.7; g.strokeStyle = P.night ? '#d4eef4' : '#2f7d8f'; g.globalAlpha *= .45 + .5 * c; for (const pts of [[[46, 89], [46, h - 14], [140, h - 14], [140, 30]], [[93, 75], [93, h - 24], [152, h - 24], [152, 30]]]) { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], -p[1]) : g.moveTo(p[0], -p[1]))); g.stroke(); } g.restore(); } for (const [x, hh] of [[59, 50], [101, 36]]) A.box(x + .5, 20.5, 2.4, (hh - 1) * c, P.night ? '#8fc3cf' : '#4fa3b5', { flat: 1, line: 0 });
      A.gauge(42, 62, 9, c, P.blue); A.text('GYORSÍTÓTÁR', 42, 45, 4.4, A.a(P.white, .8), { align: 'center', weight: 600 });
      // five cabinets: what comes in, what is written to the cache, what goes out, together, and the running processes
      const face = P.night ? '#fff0c4' : '#ffe9a8'; [['BE', z.input, 1e5], ['TÁRBA', z.cacheWrite, 1e5], ['KI', z.output, 2e4], ['ÚJ ÖSSZ.', z.fresh, 2e5]].forEach(([t, v, top], i) => { const x = gx + 131 + i * 25; A.box(x + 1.4, 59.4, 14.2 * Math.min(1, Math.sqrt(v / top)), 3, face, { flat: 1, line: 0 }); A.text(compact(v), x + 8.5, 66, 6, face, { align: 'center', weight: 600 }); A.text(t, x + 8.5, 74.4, 4, A.a(P.white, .75), { align: 'center', weight: 600 }); });
      const x = gx + 231, n = Math.round(z.run); A.text('FUT', x + 8.5, 74.4, 4, A.a(P.white, .75), { align: 'center', weight: 600 }); for (let i = 0; i < 12; i++) A.box(x + 1.6 + (i % 4) * 3.7, 60.4 + Math.floor(i / 4) * 4.2, 2.8, 3, i < n ? face : A.a(P.steel, .4), { flat: 1, line: 0 });
    };
    VF.rooms.plant.parts = (A) => X.machine(A);

    // ---------------------------------------------------------------- words: the amounts beside the switches, the card of a line, the generator's table
    const unit = { power: n => compact(n) + ' token/p', supply: n => compact(n) + ' token/p', return: n => compact(n) + ' token/p', air: n => (Math.round(n * 10) / 10).toString().replace('.', ',') + ' hívás/p', fire: n => n + ' riasztás', comm: n => n + ' üzenet', tube: n => n + ' csomag', drain: n => compact(n) + ' token' };
    X.unit = unit;
    const LATE = 120e3, KINDS = { comm: e => e.kind === 'msg' || e.kind === 'prompt', tube: e => e.kind === 'desk' || e.kind === 'commit' || e.kind === 'publish', drain: e => e.kind === 'compact' };
    const recent = type => app.snap.feed.filter(e => KINDS[type](e) && e.t > app.now() - LATE);
    X.amount = type => { if (type === 'drain') return recent('drain').reduce((a, e) => a + (e.n || 0), 0); if (KINDS[type]) return recent(type).length; return X.active.filter(f => f.type === type).reduce((a, f) => a + f.amount, 0); };
    function amounts() { for (const el of document.querySelectorAll('[data-role="lines"] small[data-type]')) { const n = X.amount(el.dataset.type); el.textContent = n ? unit[el.dataset.type](n) : 'üres'; } }
    X.amounts = amounts;
    const hu = id => (id === 'out' ? 'a házon kívül' : (V.svc.rooms.get(id) || {}).hu || id);
    app.parts.push({
      lines(el, make) { el.appendChild(make('p', '', 'Ami mozog, az mért adat: az utolsó két perc a munkamenetek naplójából. Ami áll, abban most semmi sem folyik.')); amounts(); },
      card(sel) {
        const l = sel.line; if (l) {
          const t = sv.TYPE[l.type], through = f => { if (l.room) return f.room === l.room; const pts = f.way.full; for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i]; if (ax === bx ? Math.abs(l.x - ax) < 2.5 + t.r && l.y > Math.min(ay, by) - 2 && l.y < Math.max(ay, by) + 2 : Math.abs(l.y - ay) < 2.5 + t.r && l.x > Math.min(ax, bx) - 2 && l.x < Math.max(ax, bx) + 2) return true; } return false; };
          const flows = X.active.filter(f => f.type === l.type && through(f)).sort((a, b) => b.amount - a.amount), sess = id => S.sessions.find(s => s.id === id), past = KINDS[l.type] ? recent(l.type).filter(e => { const s = sess(e.sid); return !l.room || (s && s.room === l.room); }).slice(-6).reverse() : [];
          return { key: JSON.stringify([l, flows.map(f => [f.sid, f.amount, f.run]), past.length]), title: t.hu, fill(el, make, row) {
            el.appendChild(make('p', 'now', t.carries + '.')); const dl = make('dl'); if (l.room) row(dl, 'Leágazás', hu(l.room));
            for (const f of flows.slice(0, 12)) row(dl, f.name, hu(f.from) + ' → ' + hu(f.to) + ' · ' + unit[l.type](f.amount) + (f.run ? ' · ' + f.run + ' futó parancs' : ''));
            const say = { msg: 'üzenet', prompt: 'kérés a felhasználótól', desk: 'fájl', commit: 'commit', publish: 'artifact', compact: 'tömörítés' }; for (const e of past) { const s = sess(e.sid), from = e.kind === 'msg' ? (e.from && sess(e.from) ? sess(e.from).name : 'ismeretlen feladó') : e.kind === 'prompt' ? hu('s-lobby') : s ? s.name : ''; row(dl, new Date(e.t).toLocaleTimeString('hu-HU'), say[e.kind] + ': ' + from + ' → ' + (e.kind === 'msg' || e.kind === 'prompt' ? (s ? s.name : '') : e.kind === 'compact' ? hu('v-plant') + ' · ' + unit.drain(e.n || 0) : hu('d-vault'))); }
            if (!flows.length && !past.length) row(dl, 'Most', 'üres: az utolsó két percben semmi'); row(dl, 'Miből mérjük', t.source); el.appendChild(dl); } };
        }
        if (sel.room !== 'v-plant' || sel.sid) return null; const list = S.sessions.filter(s => s.flow && (fresh(s.flow) || s.flow.cacheRead || s.flow.run)).sort((a, b) => fresh(b.flow) - fresh(a.flow)), T = X.sum || sum;
        return { key: JSON.stringify([list.map(s => [s.id, s.flow]), app.demo]), title: 'Generátor', fill(el, make) {
          el.appendChild(make('p', 'now', T.fresh ? compact(T.fresh) + ' új token percenként' + (app.demo ? ' (kitalált)' : '') + '. Ettől forog, és ebből lesz a szobák fénye.' : 'Áll: az utolsó két percben egy munkamenet sem használt tokent.'));
          if (list.length || T.fresh) { const t = make('table', 'gen'), tr = (tag, cells) => { const r = make('tr'); cells.forEach((c, i) => { const d = make(i ? tag : 'th', '', c); if (!i) d.scope = tag === 'th' ? 'col' : 'row'; r.appendChild(d); }); return r; }, head = make('thead'), body = make('tbody'), foot = make('tfoot'); head.appendChild(tr('th', ['Token/perc', 'be', 'tárba', 'ki', 'tárból'])); for (const s of list) body.appendChild(tr('td', [s.name, ...['input', 'cacheWrite', 'output', 'cacheRead'].map(k => compact(s.flow[k] || 0))])); foot.appendChild(tr('td', ['Együtt', compact(T.input), compact(T.cacheWrite), compact(T.output), compact(T.cacheRead)])); t.append(head, body, foot); el.appendChild(t); }
          el.appendChild(make('p', '', 'A „tárból” oszlop a gyorsítótárból újraolvasott kontextus. Olcsó és nagyon sok, ezért külön körben kering a tartályok között, és nem hajtja a generátort. Az értékek az utolsó két perc átlagai, két számjegyre kerekítve.')); } };
      },
    });
    S.on(kind => { if (kind === 'take') X.take(); });
  });
})(typeof self !== 'undefined' ? self : this);
