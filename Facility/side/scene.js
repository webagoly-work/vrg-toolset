// scene.js: snapshots in, movement out. Who is in which room, who walks where, what an event sets off. It draws nothing.
//   const S = VF.scene.create(layout, { rooms: VF.rooms, calm: () => bool, now })
//   S.take(snapshot)   a `vrg-facility-live` v1 record, live or invented        S.step(dt)   moves everything by dt seconds
//   S.rooms · S.actors · S.lifts · S.moving · S.sessions · S.on(fn)
// Rule of the house: nothing moves without a cause in the data. triggers.js has the whole list; the design note prints the same table.
(function (root) {
  'use strict';
  const VF = root.VF = root.VF || {};
  const WALK = 92, HURRY = 150, STRIDE = .172;          // units a second; radians of the walking phase per unit
  const LIFT_V = 330, LIFT_A = 420, DOOR = .5, SEATS = 8;

  // one word for how a session is, the same everywhere on the page
  function markOf(s) {
    if (s.failed) return 'fail';
    if (s.state === 'unknown') return 'unknown';
    if (s.state === 'ask' || s.state === 'done' || s.state === 'rest') return s.state;
    if (s.stalled) return 'stall';
    return s.state === 'think' ? 'think' : 'work';
  }

  function create(layout, { rooms: kinds = {}, calm = () => false, now = () => Date.now(), tags = {} } = {}) {
    let L = layout, ways = VF.path.createWays(L), seating = VF.assign.createSeating(L);
    const rooms = new Map(), actors = new Map(), lifts = new Map(), effects = [], subs = [];
    let sessions = [], seen = false, lastEvent = 0, clock = 0;
    const emit = (kind, d) => { for (const f of subs) f(kind, d); };
    const spotsOf = r => { const k = kinds[r.kind]; return (k && k.spots && k.spots(r.w, r.h, r)) || { read: [r.w * .2, 'read', 1], desk: [r.w * .42, 'write', 1], run: [r.w * .66, 'operate', 1], comm: [r.w * .86, 'talk', -1] }; };
    function setup() {
      const old = new Map(rooms); rooms.clear();
      for (const r of L.rooms) rooms.set(r.id, { rec: r, light: old.has(r.id) ? old.get(r.id).light : 0, target: old.has(r.id) ? old.get(r.id).target : 0, sids: old.has(r.id) ? old.get(r.id).sids : [], spots: spotsOf(r) });
      lifts.clear(); for (const l of L.lifts) lifts.set(l.id, { rec: l, x: l.x + l.w / 2, y: l.stops[0], v: 0, to: null, open: 0, riders: [], moved: 0 });
    }
    setup();

    // ---------------------------------------------------------------- where a figure stands
    const POSE = { ask: 'hail', done: 'proud', stall: 'slump', fail: 'slump', think: 'think' };
    function place(a) {
      const R = rooms.get(a.room); if (!R) return { x: a.x, y: a.y, pose: 'stand', dir: 1 };
      const sp = R.spots, r = R.rec, m = a.mark;
      if (r.area === 'lounge' && sp.seats) { const n = sp.seats.length, s = sp.seats[a.slot % n]; return { x: r.x + s[0], y: r.y, pose: s[1], dir: s[2] }; }
      // a room made for many has a place of its own for each helper
      if (a.helper && sp.posts && a.state === 'work') { const s = sp.posts[a.slot % sp.posts.length], n = Math.floor(a.slot / sp.posts.length); return { x: r.x + Math.max(12, Math.min(r.w - 12, s[0] + n * 14)), y: r.y, pose: s[1], dir: s[2] }; }
      if (a.helper && sp.seats && a.state !== 'work') { const s = sp.seats[a.slot % sp.seats.length]; return { x: r.x + s[0], y: r.y, pose: s[1], dir: s[2] }; }
      const s = sp[a.station] || sp.desk, sit = /type|sit/.test(s[1]);
      // several at one place stand beside each other; whoever came first keeps the chair
      const same = [...actors.values()].filter(b => b !== a && b.room === a.room && b.station === a.station && !b.leaving && b.order < a.order).length;
      const side = same % 2 ? 1 : -1, off = same ? side * (15 + 15 * Math.floor((same - 1) / 2)) : 0;
      let pose = m === 'work' ? (same && sit ? 'operate' : s[1]) : POSE[m] || 'stand';
      if ((m === 'think' || m === 'stall' || m === 'fail') && sit && !same) pose = m === 'think' ? 'sit' : 'slump'; else if (pose === 'slump') pose = sit ? 'slump' : 'think';
      let x = Math.max(12, Math.min(r.w - 12, s[0] + off)); if (pose === 'hail' || pose === 'proud') x = Math.max(12, Math.min(r.w - 12, s[0] - s[2] * 9 + off));
      return { x: r.x + x, y: r.y, pose, dir: s[2] * (same && off * s[2] > 0 ? -1 : 1) };
    }
    function send(a, hurry) {
      const p = place(a); a.pose = p.pose; a.face = p.dir;
      if (Math.abs(p.x - a.gx) < .5 && p.y === a.gy && a.legs.length) return;
      a.gx = p.x; a.gy = p.y;
      if (a.x === p.x && a.y === p.y && !a.legs.length) { a.dir = p.dir; return; }
      if (a.riding) { a.reroute = true; return; }
      const legs = calm() || !seen ? null : ways.route({ x: a.x, y: a.y }, { x: p.x, y: p.y });
      if (!legs) { a.x = p.x; a.y = p.y; a.dir = p.dir; a.legs = []; return; }
      a.legs = legs.map(l => ({ ...l })); a.fast = !!hurry || VF.path.lengthOf(legs) > 700;
    }
    let order = 0;
    function enter(key, look, at, d) { const a = { key, look, x: at.x, y: at.y, gx: at.x, gy: at.y, dir: 1, face: 1, legs: [], ph: order * 1.7, slot: 0, order: ++order, s: 1, ...d }; actors.set(key, a); return a; }
    function leave(a, to) { a.leaving = true; a.carry = a.carry || ''; const legs = calm() ? null : ways.route({ x: a.x, y: a.y }, to); if (!legs) { actors.delete(a.key); return; } a.legs = legs.map(l => ({ ...l })); a.gx = to.x; a.gy = to.y; }
    const liftDoor = y => { const l = L.lifts.filter(k => k.stops.includes(y)).map(k => ({ x: k.x + k.w / 2, y })); return l; };
    function doorNear(r) { const c = liftDoor(r.y).filter(p => ways.row(p.y, p.x) === ways.row(r.y, r.x + r.w / 2)); return c.sort((a, b) => Math.abs(a.x - r.x) - Math.abs(b.x - r.x))[0] || { x: r.x + 14, y: r.y }; }

    // ---------------------------------------------------------------- a snapshot
    function take(snap) {
      if (!snap || snap.format !== 'vrg-facility-live' || snap.version !== 1) return false;
      const t = now(), before = new Map(sessions.map(s => [s.id, s]));
      sessions = snap.sessions.map(s => ({ ...s, agents: s.agents || [] }));
      const seats = seating.update(sessions, { tags, now: t });
      for (const R of rooms.values()) R.sids = [];
      const alive = new Set();
      for (const s of sessions) {
        const seat = seats.get(s.id); if (!seat || !rooms.has(seat.room)) continue;
        s.room = seat.room; s.why = seat.why; s.rule = seat.rule; s.area = seat.area; s.mark = markOf(s); rooms.get(s.room).sids.push(s.id);
        const key = s.id; alive.add(key); let a = actors.get(key); const fresh = !a;
        if (!a) { a = enter(key, VF.people.look(s.id, s.orchestrator ? 'tower' : 'lead'), seen ? { x: L.gate.x, y: L.gate.y } : { x: 0, y: 0 }, { sid: s.id, lead: true }); if (seen) emit('open', { sid: s.id, room: s.room }); }
        const was = a.mark, moved = a.room && a.room !== s.room;
        Object.assign(a, { room: s.room, state: s.state, station: s.station || 'desk', mark: s.mark, slot: a.slot, leaving: false });
        if (rooms.get(s.room).rec.area === 'lounge' && (fresh || moved)) { const used = new Set([...actors.values()].filter(b => b !== a && b.room === s.room).map(b => b.slot)); let n = 0; while (used.has(n)) n++; a.slot = n; }
        if (was && was !== s.mark) emit('mark', { sid: s.id, from: was, to: s.mark, room: s.room });
        send(a, moved);
        if (s.area === 'lounge') continue;                                   // whoever rests has no helpers at work
        s.agents.slice(0, 8).forEach((h, i) => {
          const k = s.id + '/' + h.id; alive.add(k); let b = actors.get(k); const r = rooms.get(s.room).rec;
          if (!b) { b = enter(k, VF.people.look(k, 'helper'), seen ? doorNear(r) : { x: 0, y: 0 }, { sid: s.id, helper: true, name: h.name }); if (seen) { b.carry = 'paper'; b.legs = []; emit('helper', { sid: s.id, room: s.room, name: h.name }); } }
          Object.assign(b, { room: s.room, state: h.state, station: h.station || 'desk', mark: h.state === 'done' ? 'done' : h.state, slot: i });
          if (h.state === 'done' && !b.reported) { b.reported = true; b.carry = 'paper'; const lead = actors.get(s.id); b.station = lead ? lead.station : b.station; emit('report', { sid: s.id, room: s.room, name: h.name }); }
          send(b);
        });
      }
      for (const a of [...actors.values()]) {
        if (alive.has(a.key) || a.leaving) continue;
        if (a.helper) { if (!a.reported) emit('report', { sid: a.sid, room: a.room, name: a.name }); const R = rooms.get(a.room); a.carry = ''; leave(a, R ? doorNear(R.rec) : { x: a.x, y: a.y }); }
        else { emit('close', { sid: a.sid, room: a.room }); leave(a, L.gate); }
      }
      for (const R of rooms.values()) { const was = R.target; R.target = lightOf(R); if (!was && R.target && seen && !calm() && !R.light) { R.hold = 1.1; emit('lit', { room: R.rec.id }); } }
      const feed = snap.feed || []; if (seen) for (const e of feed) if (e.t > lastEvent) { const s = sessions.find(x => x.id === e.sid); emit('event', { ...e, room: s && s.room, before: before.get(e.sid) }); }
      if (feed.length) lastEvent = Math.max(lastEvent, feed[feed.length - 1].t); else if (!seen) lastEvent = t;
      if (!seen) for (const R of rooms.values()) R.light = R.target;
      seen = true; emit('take', snap); return true;
    }
    // How bright a room is: readable as soon as somebody is in it, brighter with its own tokens a minute (AMEND 2). Brightness only, never a state.
    const rate = s => { const f = s.flow; return f ? (f.input || 0) + (f.cacheWrite || 0) + (f.output || 0) * 4 : null; };
    const bright = r => 1 - Math.exp(-r / 14000);
    function lightOf(R) {
      // the machine hall is as bright as the generator is busy, the tunnel beside it half as much
      if (R.rec.kind === 'plant' || R.rec.kind === 'tunnel') { const all = sessions.reduce((n, s) => n + (rate(s) || 0), 0), k = all ? .45 + .55 * (1 - Math.exp(-all / 60000)) : sessions.length ? .16 : 0; return R.rec.kind === 'plant' ? k : k * .55; }
      const here = R.sids.map(id => sessions.find(s => s.id === id)).filter(Boolean); if (!here.length) return 0;
      if (R.rec.area === 'lounge') return .72;
      return Math.max(...here.map(s => { const r = rate(s); return r == null ? { work: 1, think: .9, ask: .7, done: .55 }[s.state] || .5 : .42 + .58 * bright(r); }));
    }

    // ---------------------------------------------------------------- one step of time
    function step(dt) {
      clock += dt; let moving = 0;
      for (const R of rooms.values()) { if (R.hold > 0) { R.hold -= dt; continue; } const d = R.target - R.light; if (Math.abs(d) > .004) { R.light += Math.sign(d) * Math.min(Math.abs(d), dt * (calm() ? 9 : d > 0 ? .9 : .5)); R.fading = true; } else { R.light = R.target; R.fading = false; } }
      for (const a of actors.values()) {
        const g = a.legs[0];
        if (!g) { if (a.leaving) { actors.delete(a.key); continue; } if (!a.riding) a.dir = a.face; if (a.carry && !a.reported) a.carry = ''; continue; }
        moving++;
        if (g.walk) {
          const d = g.walk[1] - a.x, v = (a.fast ? HURRY : WALK) * (a.helper ? 1.08 : 1) * dt; a.dir = d >= 0 ? 1 : -1; a.y = g.y;
          if (Math.abs(d) <= v) { a.ph += Math.abs(d) * STRIDE; a.x = g.walk[1]; a.legs.shift(); } else { a.x += Math.sign(d) * v; a.ph += v * STRIDE; }
        } else {
          const l = lifts.get(g.lift); if (!l) { a.legs.shift(); continue; }
          if (!a.riding) {
            if (!a.queued) { a.queued = true; a.wx = a.x; }
            if (l.y === g.from && l.open > 0 && l.riders.length < SEATS) { a.riding = l.rec.id; a.queued = false; a.rx = ((l.riders.length * 7.3) % 24) - 12; l.riders.push(a); l.open = Math.max(l.open, .35); }
          } else { a.y = l.y; a.x += (l.x + a.rx - a.x) * Math.min(1, dt * 8); }
        }
      }
      for (const l of lifts.values()) if (!calm()) liftStep(l, dt); else l.riders.length = 0;
      S.moving = moving; return moving;
    }
    function liftStep(l, dt) {
      const calls = [...actors.values()].filter(a => a.queued && a.legs[0] && a.legs[0].lift === l.rec.id);
      if (l.open > 0) {
        l.open -= dt;
        for (const a of l.riders.slice()) if (a.legs[0] && a.legs[0].to === l.y) { l.riders.splice(l.riders.indexOf(a), 1); a.riding = ''; a.y = l.y; a.legs.shift(); if (a.reroute) { a.reroute = false; const legs = ways.route({ x: l.x, y: l.y }, { x: a.gx, y: a.gy }); a.x = l.x; a.legs = legs ? legs.map(k => ({ ...k })) : []; } else if (a.legs[0] && a.legs[0].walk) a.legs[0].walk[0] = a.x; }
        l.moved = 0; if (l.open > 0) return;
      }
      if (l.to == null) {
        const goals = l.riders.map(a => a.legs[0].to).concat(l.riders.length < SEATS ? calls.map(a => a.legs[0].from) : []);
        if (!goals.length) { l.v = 0; return; }
        const ahead = l.way ? goals.filter(y => (y - l.y) * l.way >= 0) : goals; l.to = (ahead.length ? ahead : goals).reduce((p, y) => (Math.abs(y - l.y) < Math.abs(p - l.y) ? y : p)); l.way = Math.sign(l.to - l.y) || l.way || 1;
      }
      const d = l.to - l.y, busy = calls.length > 5 ? 1.6 : 1; l.v = Math.min(LIFT_V * busy, l.v + LIFT_A * dt, Math.sqrt(2 * LIFT_A * Math.abs(d)) + 14);
      if (Math.abs(d) <= l.v * dt) { l.y = l.to; l.to = null; l.v = 0; l.open = DOOR + .12 * calls.filter(a => a.legs[0].from === l.y).length; } else l.y += Math.sign(d) * l.v * dt;
      l.moved = 1;
    }
    // the page was hidden: everybody is where they were going
    function settle() { for (const a of [...actors.values()]) { if (a.leaving) { actors.delete(a.key); continue; } a.legs = []; a.riding = ''; a.queued = false; const p = place(a); a.x = p.x; a.y = p.y; a.gx = p.x; a.gy = p.y; a.dir = a.face = p.dir; a.pose = p.pose; } for (const l of lifts.values()) { l.riders = []; l.to = null; l.open = 0; } for (const R of rooms.values()) R.light = R.target; }
    function setLayout(n) { L = n; ways = VF.path.createWays(L); seating.setLayout(L); setup(); for (const s of sessions) s.room = ''; const list = sessions; seating.update(list, { tags, now: now() }); settle(); }

    const S = { take, step, settle, setLayout, rooms, actors, lifts, effects, moving: 0, on: f => subs.push(f), get sessions() { return sessions; }, get layout() { return L; }, get ways() { return ways; }, rate, bright, reset() { actors.clear(); sessions = []; seen = false; lastEvent = 0; seating = VF.assign.createSeating(L); setup(); } };
    return S;
  }
  VF.scene = { create, markOf };
})(typeof self !== 'undefined' ? self : this);
