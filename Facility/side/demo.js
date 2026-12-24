// demo.js: invented sessions for trying the page out and for its screenshots. Every name here is made up; the page says "bemutató".
//   VF.demo.create(n) → { at(ms) → a `vrg-facility-live` v1 snapshot }     the same ms always gives the same snapshot
//   n: how many sessions (default 9, up to 20), or 'all': one in every room, so each interior can be looked at
(function (root, make) { const m = make(); if (typeof module === 'object' && module.exports) module.exports = m; else (root.VF = root.VF || {}).demo = m; })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // a line: name, division, unit, what decides its room, and the steps it repeats: [station, what it says, seconds]
  const W = (station, label, s = 14) => ({ state: 'work', station, label, s }), T = (s = 5) => ({ state: 'think', station: 'desk', label: 'gondolkodik', s }), ASK = (label, s = 26) => ({ state: 'ask', station: 'desk', label, s }), DONE = (s = 24) => ({ state: 'done', station: 'desk', label: 'kész', s }), REST = (s = 60) => ({ state: 'rest', station: 'desk', label: 'kész', s }), GONE = (s = 30) => ({ state: 'gone', station: 'desk', label: '', s });
  const EV = (step, kind, more) => ({ ...step, ev: { kind, ...more } });
  const CAST = [
    { name: 'Torony', orchestrator: true, tags: '', steps: [W('comm', 'brief a Fecskének', 12), T(4), W('read', 'állapot összeolvasása', 13), EV(W('comm', 'válasz a Rétnek', 9), 'msg', { to: 1 }), T(6), W('desk', 'napló', 10)] },
    { name: 'Rét', div: 'ops', unit: 'Tervező', helpers: 2, steps: [W('desk', 'wiring.js', 22), EV(W('run', 'tesztek', 12), 'test', { ok: true }), T(5), W('desk', 'router.js', 20), W('read', 'a kábelezés szabályai', 10), EV(W('run', 'commit', 6), 'commit')] },
    { name: 'Fecske', div: 'lab', unit: 'Firmware', helpers: 1, steps: [W('desk', 'display.cpp', 18), W('run', 'fordítás a lapra', 16), EV(W('run', 'tesztek', 10), 'test', { ok: false }), T(8), W('desk', 'touch.cpp', 16), EV(W('run', 'tesztek', 10), 'test', { ok: true })] },
    { name: 'Moha', div: 'cradle', unit: 'Rétegverem', steps: [EV(W('read', 'a döntések térképe', 18), 'compact', { n: 96000 }), W('desk', 'index.md', 14), T(5), W('read', 'kapcsolatok', 14)] },
    { name: 'Tölgy kutatás', div: 'cradle', unit: 'Kisokos', helpers: 3, web: true, steps: [W('comm', 'hat forrás olvasása', 20), T(6), W('desk', 'jegyzet a forrásokból', 16), W('comm', 'még két keresés', 14)] },
    { name: 'Pajta', div: 'deep', unit: 'Mentés', steps: [W('run', 'mentés ellenőrzése', 24), T(4), W('desk', 'backup.ps1', 12), ASK('Törölhetem a régi másolatot?', 30)] },
    { name: 'Vitorla', div: 'look', unit: 'UI Kit', steps: [W('desk', 'gombok', 18), W('run', 'képernyőkép', 8), T(4), W('desk', 'színek', 18)] },
    { name: 'Tábla', div: 'apps', unit: 'Jelentés', art: 2, steps: [W('desk', 'page.html', 16), EV(W('comm', 'közzététel', 8), 'publish'), T(6), W('desk', 'page.html', 14)] },
    { name: 'Bagoly', div: 'surface', unit: 'Asztal', steps: [W('desk', 'kezdőlap', 14), T(5), DONE(26), REST(40), GONE(30)] },
    { name: 'Nagyprojekt: Híd', div: 'ops', unit: 'Tervező', helpers: 6, steps: [W('comm', 'hat rész kiosztása', 14), T(6), W('desk', 'terv.md', 18), EV(W('run', 'tesztek', 14), 'test', { ok: true }), EV(W('run', 'commit', 6), 'commit')] },
    { name: 'Tanács: elnevezések', div: 'cradle', helpers: 3, msg: 3, steps: [W('comm', 'a harmadik kör', 18), T(8), W('desk', 'jegyzőkönyv', 14)] },
    { name: 'Csiga', headless: true, div: 'deep', unit: 'Repó', worktree: true, steps: [W('run', 'hosszú futás', 40), T(4), W('desk', 'eredmény.json', 12)] },
    { name: 'Kavics', headless: true, div: 'deep', worktree: true, steps: [W('read', 'forráskód', 26), W('desk', 'összegzés', 16), T(5)] },
    { name: 'Szitakötő kísérlet', div: 'apps', unit: 'Tablet', steps: [W('run', 'terheléspróba', 22), T(5), W('desk', 'próba.js', 14)] },
    { name: 'Mérés: válaszidő', div: 'lab', unit: 'Claude', helpers: 1, steps: [W('run', '40 kérdés futtatása', 24), T(5), W('desk', 'táblázat', 14)] },
    { name: 'Iránytű', div: 'apps', unit: 'Terep', steps: [W('read', 'térképréteg', 18), W('desk', 'rétegek.js', 16), T(5)] },
    { name: 'Kakukk', div: 'lab', unit: 'Ügynökök', steps: [W('read', 'futások naplója', 20), T(6), { state: 'think', station: 'desk', label: 'gondolkodik', s: 40, stalled: true }] },
    { name: 'Zsálya különleges', div: 'apps', steps: [W('desk', 'zárt mód', 20), T(6), W('read', 'szabályok', 12)] },
    { name: 'Bodza', div: 'ops', unit: 'Árak', steps: [W('read', 'árlista', 16), W('run', 'ellenőrzés', 10), DONE(20), EV(REST(70), 'prompt')] },
    { name: 'Gerenda', div: 'deep', unit: 'Szerverek', failed: true, steps: [W('run', 'indítás', 14), { state: 'work', station: 'run', label: 'a hívás hibára futott', s: 30, failed: true }, T(6)] },
  ];
  const HELP = ['felmérés', 'tesztek írása', 'átnézés', 'képek', 'mérések', 'adatok kigyűjtése', 'ellenőrzés', 'leírás'];
  const uuid = i => '00000000-0000-4000-8000-' + String(i + 1).padStart(12, '0');
  // tokens a minute, by what the step does; reading brings in input, writing gives output, the cache is read again at every call
  const FLOW = { read: [9000, 900], desk: [2600, 3400], run: [1800, 700], comm: [5200, 1500], think: [600, 2600] };

  function create(n = 9, layout) {
    if (n === 'all') return createAll(layout);
    const cast = CAST.slice(0, Math.max(1, Math.min(CAST.length, n)));
    function at(ms) {
      const sec = ms / 1000, feed = [], sessions = [];
      cast.forEach((c, i) => {
        const total = c.steps.reduce((a, s) => a + s.s, 0), late = i * 3.7, clock = sec + late + i * 11; let p = clock % total, k = 0; const round = Math.floor(clock / total);
        while (p >= c.steps[k].s) { p -= c.steps[k].s; k++; }
        if (c.steps[k].state === 'gone') return;                              // went home; comes back through the gate
        const st = c.steps[k], since = ms - p * 1000, id = uuid(i);
        const agents = []; for (let h = 0; h < (c.helpers || 0); h++) { const life = 46 + h * 9, q = (clock + h * 17) % (life + 14 + h * 4); if (q > life) continue; const s = ['read', 'desk', 'run', 'read', 'desk', 'comm'][(h + round) % 6]; agents.push({ id: 'agent-' + h + '-' + Math.floor((clock + h * 17) / (life + 14 + h * 4)), name: HELP[(i + h) % HELP.length], state: q > life - 5 ? 'done' : 'work', station: s, label: HELP[(i + h) % HELP.length], tool: 'Read', since: ms - q * 1000 }); }
        const sig = { calls: 40, read: 9, desk: 9, run: 9, comm: 4, web: c.web ? 24 : 0, art: c.art || 0, msg: c.msg || 0, flow: 0 }; for (const s of c.steps) if (s.state === 'work') sig[s.station] += s.s / 4;
        const f = FLOW[st.state === 'think' ? 'think' : st.station], on = st.state === 'work' || st.state === 'think' ? 1 : 0, wob = .8 + .4 * Math.abs(Math.sin(i * 2.1 + round));
        const m = agents.filter(a => a.state === 'work').length, flow = { input: Math.round(f[0] * wob * on * .3), cacheWrite: Math.round(f[0] * wob * on * (1 + m * .6)), output: Math.round(f[1] * wob * on * (1 + m * .5)), cacheRead: Math.round(f[0] * wob * on * 22 * (1 + m * .4)), run: st.state === 'work' && st.station === 'run' ? 1 : 0, web: c.web && st.station === 'comm' && on ? 6 : 0, compact: 0 };
        sessions.push({ id, name: c.name, tags: c.tags || '', place: '', model: i % 3 ? 'opus-5-6' : 'sonnet-5-6', ctx: 40000 + ((i * 37 + Math.floor(clock)) % 120) * 1000, orchestrator: !!c.orchestrator, headless: !!c.headless, worktree: !!c.worktree, div: c.div || '', unit: c.unit || '', at: ms - (st.stalled ? 14 * 60e3 : 1500), state: st.state, station: st.station, label: st.label, tool: st.state === 'work' ? 'Edit' : '', since, failed: !!st.failed, stalled: !!st.stalled, sig, flow, agents });
        // the last two minutes of its feed
        let back = since, q = k, r = 0; while (back > ms - 120e3 && r++ < 40) { const s = c.steps[q]; const e = s.ev; if (s.state === 'gone') break; feed.push({ t: Math.round(back), sid: id, who: c.name, kind: s.state === 'work' ? s.station : s.state === 'ask' ? 'ask' : 'say', tool: '', text: s.label }); if (e && !(q === k && back === since && p < 1)) { const end = back + s.s * 1000; if (end <= ms) feed.push(e.kind === 'msg' ? { t: Math.round(end), sid: uuid(e.to), who: CAST[e.to].name, kind: 'msg', text: '', from: id } : { t: Math.round(end), sid: id, who: c.name, kind: e.kind, ok: e.ok, n: e.n, text: '' }); } q = (q + c.steps.length - 1) % c.steps.length; back -= c.steps[q].s * 1000; }
      });
      feed.sort((a, b) => a.t - b.t);
      return { format: 'vrg-facility-live', version: 1, demo: true, at: ms, sessions, feed: feed.slice(-80) };
    }
    return { at, n: cast.length };
  }
  // one session in every room, each doing what the room is made for: for the pictures
  function createAll(layout) {
    const rooms = layout.rooms.filter(r => (r.div || r.area) && r.area !== 'lounge'), tag = { hall: '#nagyprojekt', research: '#kutatas', test: '#kiserlet', sci: '#labor', clean: '#tiszta', dark: '#artifact', debate: '#vita', cells: '#cella', tower: '#torony' };
    const names = ['Rét', 'Fecske', 'Moha', 'Tölgy', 'Pajta', 'Vitorla', 'Tábla', 'Bagoly', 'Híd', 'Csiga', 'Kavics', 'Iránytű', 'Kakukk', 'Zsálya', 'Bodza', 'Gerenda', 'Nád', 'Hópehely', 'Dió', 'Kréta', 'Fonal', 'Harang', 'Kagyló', 'Ösvény', 'Parázs', 'Lencse', 'Kötél', 'Szikra', 'Nyár', 'Zúzmó', 'Menta', 'Szál', 'Tégla', 'Rozs', 'Korall', 'Hárs', 'Pipacs', 'Fűz', 'Szirt', 'Ér', 'Kő', 'Szél'];
    const DOING = { read: ['forrásfájlok', 'napló átnézése', 'leírás olvasása'], desk: ['vázlat', 'új lap', 'szerkesztés'], run: ['tesztek', 'építés', 'ellenőrzés'], comm: ['egyeztetés', 'külső hívás', 'válasz'] };
    function at(ms) {
      const sessions = rooms.map((r, i) => { const sig = { calls: 40, read: 1, desk: 1, run: 1, comm: 1, web: 0, art: 0, msg: 0, flow: 0 }; sig[r.focus] = 30; const m = r.area === 'hall' ? 6 : r.area === 'debate' ? 3 : r.area === 'research' ? 3 : i % 4 === 1 ? 1 : 0;
        const agents = Array.from({ length: m }, (_, h) => ({ id: 'agent-' + h, name: HELP[h], state: 'work', station: ['read', 'run', 'desk', 'comm'][h % 4], label: HELP[h], since: ms - 9000 }));
        return { id: uuid(i), name: names[i % names.length], tags: r.area ? tag[r.area] || '' : '', place: '', model: 'opus-5-6', ctx: 90000, orchestrator: r.area === 'tower', headless: false, div: r.div || '', unit: r.hu, at: ms - 1000, state: 'work', station: r.focus, label: DOING[r.focus][i % 3], tool: '', since: ms - 20000, sig, flow: { input: 3000, cacheWrite: 9000, output: 4000, cacheRead: 200000, run: 1, web: 0, compact: 0 }, agents }; });
      // and three who finished long ago, for the lounge
      ['Som', 'Kalász', 'Zápor'].forEach((name, k) => sessions.push({ id: uuid(60 + k), name, tags: '', place: '', model: 'opus-5-6', ctx: 60000, orchestrator: false, headless: false, div: 'ops', unit: '', at: ms - 12e5 - k * 3e5, state: 'rest', station: 'desk', label: '', tool: '', since: ms - 12e5 - k * 3e5, sig: { calls: 0, read: 0, desk: 0, run: 0, comm: 0, web: 0, art: 0, msg: 0, flow: 0 }, flow: { input: 0, cacheWrite: 0, output: 0, cacheRead: 0, run: 0, web: 0, compact: 0 }, agents: [] }));
      return { format: 'vrg-facility-live', version: 1, demo: true, at: ms, sessions, feed: [] };
    }
    return { at, n: rooms.length + 3 };
  }
  return { create, CAST };
});
