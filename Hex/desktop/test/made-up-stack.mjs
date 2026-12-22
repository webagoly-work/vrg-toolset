// made-up-stack.mjs: an invented graph in the shape of the Hex Stack's stack.json (schema 2), for the tests and the self-test. Every word in it is
// made up. scale 1 has the real one's numbers per layer in the core batch (about 6250 items); the outer layers have the kinds, states and links
// that Hex/stack/lib writes, their numbers are estimates. A small one keeps the same shape.
const LAYERS = [['S', 'Kérések'], ['I', 'Ötletfa'], ['T', 'Teendők'], ['Q', 'Döntések'], ['L', 'Fejlesztési vonalak'], ['R', 'Repó'], ['J', 'Jelzések'], ['G', 'Adatgömb'], ['C', 'Kód'],
  ['W', 'Szereplők'], ['F', 'Kirakat'], ['V', 'Látvány'], ['M', 'Munkák'], ['N', 'Belépők'], ['A', 'Ügynöki gerinc'], ['U', 'Futás'], ['P', 'Próbák'], ['D', 'Eszközök'], ['O', 'Külső'], ['K', 'Kisokos'], ['E', 'Pillérek']];
const WORDS = ['térkép', 'jegyzet', 'dűne', 'óra', 'lámpa', 'kert', 'madár', 'iránytű', 'kávé', 'hajó', 'paletta', 'kereső', 'napló', 'csillag', 'híd'], DOES = ['újrarajzolása', 'keresése', 'mentése', 'gyorsítása', 'próbája', 'színei', 'méretezése', 'átnevezése'];
const PILLARS = ['terkep', 'jegyzet', 'dune', 'ora', 'kert', 'hajo', 'hid', 'lampa', 'madar', 'kave', 'csillag', 'naplo', 'paletta', 'kereso'];

export function madeUpStack({ scale = 1, builtAt = '2026-12-20T08:00:00.000Z', last = '2026-12-19', days = 98, keptTo = '2026-11-04' } = {}) {
  let seed = 42; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648), pick = a => a[Math.floor(rnd() * a.length)], n = v => Math.max(3, Math.round(v * scale));
  const end = Date.parse(last + 'T00:00:00Z'), day = back => new Date(end - Math.floor(back) * 86_400_000).toISOString().slice(0, 10);
  const nodes = [], edges = [], of = {};
  const add = (layer, id, o) => { const x = { id: layer + ':' + id, layer, kind: '', title: `${pick(WORDS)} ${pick(DOES)}`, brief: `Kitalált leírás: ${pick(WORDS)}, ${pick(WORDS)}.`, t: '', state: '', lane: '', tier: '', own: [], ent: rnd() < .2 ? [pick(PILLARS)] : [], deg: 0, path: '', rank: 0, com: 0, para: 'R', actor: '', ...o }; nodes.push(x); (of[layer] = of[layer] || []).push(x); return x; };
  const link = (a, b, rel) => { if (a && b && a !== b) edges.push({ a: a.id, b: b.id, rel, v: 1 }); };
  const when = () => day(days * Math.pow(rnd(), 1.3));
  const old = Math.max(0, (end - Date.parse(keptTo + 'T00:00:00Z')) / 86_400_000), early = () => day(old + (days - old) * rnd());      // dev lines are kept by hand and stop there
  const near = (list, t) => { const later = list.filter(x => x.t >= t).sort((p, q) => (p.t < q.t ? -1 : 1)); return later.length ? later[Math.floor(rnd() * Math.min(12, later.length))] : null; };
  for (let i = 0; i < n(50); i++) add('L', 'vonal' + i, { kind: 'line', title: 'Vonal: ' + pick(WORDS) + ' ' + (i + 1), t: early(), state: pick(['active', 'waiting', 'parked', 'ended', 'recurring', 'absorbed']) });
  // The outer layers come after everything else, so the core above is the same with and without them, but for the pillars' links. No link of
  // theirs ends in open work, a decision or a signal: those would borrow other dates.
  function outer() {
    const many = (layer, count, id, o) => Array.from({ length: n(count) }, (_, i) => add(layer, id + i, typeof o === 'function' ? o(i) : o));
    const some = (list, p, f) => { for (const x of list) if (rnd() < p) f(x); };
    many('C', 1100, 'mappa/', i => ({ kind: i % 20 ? 'folder' : 'module', t: when(), state: 1 + i % 40 + ' files' })); many('C', 1300, 'mappa/fajl', () => ({ kind: 'file', t: when() }));
    of.C.forEach((c, i) => { if (i) link(of.C[Math.floor(rnd() * Math.min(i, n(1100)))], c, 'contains'); }); some(of.C, .5, c => link(c, pick(of.C), 'imports'));
    for (const c of of.R) for (let k = 0; k < 5; k++) link(c, pick(of.C), 'ref:p');
    many('G', 860, 'irat', i => (i % 40 ? { kind: 'document', t: rnd() < .97 ? when() : '', state: rnd() < .5 ? 'unlisted' : 'docs' } : { kind: 'section', state: rnd() < .5 ? 'reviewed' : 'unreviewed' })); some(of.R, .5, c => link(c, pick(of.G), 'ref:p'));
    many('U', 190, 'run.', () => ({ kind: 'run', t: when(), state: '120 steps · 80 tools' })); const daysOf = [...new Set(of.U.map(u => u.t))], runs = [...of.U];
    for (const d of daysOf) add('U', 'day.' + d, { kind: 'day', title: d, t: d, state: '3 sessions · 200 tools' });
    for (const r of runs) { link(r, of.U.find(u => u.kind === 'day' && u.t === r.t), 'on-day'); if (rnd() < .8) link(r, pick(of.L.filter(l => l.kind === 'session')), 'ran'); for (let k = 0; k < 30; k++) link(r, pick(rnd() < .7 ? of.C : of.G), 'touched'); }
    many('A', 380, 'gerinc.', i => ({ kind: pick(['memory/project', 'memory/feedback', 'agent', 'brief', 'skill', 'plugin skill', 'codephrase (live)', 'agent tool']), t: i % 3 ? '' : when() })); some(of.A, .6, a => link(a, pick(rnd() < .5 ? of.C : of.G), 'ref:p')); some(of.A, .2, a => link(a, pick(of.A), 'ref:m'));
    const suites = many('P', 70, 'suite.', () => ({ kind: rnd() < .8 ? 'test suite' : 'check', state: pick(['pass', 'pass', 'pass', 'stale', 'unrun', 'no runner', 'fail', 'skipped']) })); for (const p of suites) if (['pass', 'stale', 'fail'].includes(p.state)) p.t = when();
    for (const p of many('P', 420, 'proba', () => ({ kind: pick(['test', 'test', 'e2e', 'helper']) }))) { link(pick(suites), p, 'contains'); link(p, pick(of.C), 'ref:p'); }
    const system = add('V', 'system', { kind: 'design system', state: '1.4.0' }), parts = many('V', 90, 'resz', { kind: 'component' }), looks = many('V', 70, 'look', () => ({ kind: 'look', state: pick(['current', 'current', 'drift', 'behind', 'linked']) }));
    for (const p of parts) link(system, p, 'contains'); for (const l of looks) { link(l, system, 'wears'); link(l, pick(parts), 'wears'); link(l, pick(of.C), 'ref:p'); }
    many('D', 26, 'eszkoz', i => (i % 3 ? { kind: 'sketch' } : { kind: i % 2 ? 'firmware' : 'board', t: when(), state: i % 2 ? '1.2.0' : pick(['known', 'unknown']) })); some(of.D, .8, d => link(d, d.kind === 'sketch' ? pick(of.C) : pick(of.D), d.kind === 'sketch' ? 'ref:p' : d.kind === 'board' ? 'flashed' : 'built-from'));
    many('F', 120, 'funkcio', () => ({ kind: 'feature', state: pick(['in use', 'built', 'in development', 'planned', 'idea']) })); some(of.F, .5, f => link(f, pick(of.F), pick(['part', 'grows', 'feeds', 'uses', 'launch']))); some(of.F, .4, f => link(f, pick(of.C), 'ref:p')); some(of.L, .15, l => link(l, pick(of.F), 'ref:ft'));
    many('N', 330, 'ajto', i => (i % 3 ? { kind: 'catalog', state: pick(['live', 'live', 'beta', 'dev', 'planned']) } : { kind: pick(['start page', 'start command', 'server', 'mobile feature']) })); some(of.N, .7, x => link(x, pick(of.C), 'ref:p')); some(of.N, .3, x => link(x, pick(of.F), 'opens')); some(suites, .4, p => link(pick(of.N), p, 'runs'));
    many('M', 40, 'job.', i => ({ kind: i % 4 ? 'job' : 'kit job', title: 'KIT' + i, t: when(), state: pick(['befejezett', 'befejezett', 'folyamatban', 'ajánlat', 'kit']) })); some(of.M, .2, m => link(m, pick(of.M), 'related')); some(of.M, .4, m => link(m, pick(of.C), 'ref:p'));
    const core = add('K', 'core', { kind: 'core', state: 'core' }), terms = many('K', 32, 'term', { kind: 'term', state: 'ring 1' }), cards = many('K', 640, 'card', () => ({ kind: 'card/anyag', t: when(), state: rnd() < .4 ? 'reviewed' : 'draft' })); for (const k of cards) link(k, rnd() < .4 ? core : pick(terms), 'gravitates');
    many('O', 90, 'kulso', () => ({ kind: pick(['vendored', 'npm package', 'npm package', 'mcp server']), state: pick(['MIT', 'BSD-3-Clause', 'unknown']) })); some(of.O, .6, o => link(o, pick(of.C), 'ref:p'));
    const seats = many('W', 12, 'szek', () => ({ kind: 'seat', state: rnd() < .3 ? 'vacant' : 'held' })); for (const w of many('W', 24, 'feladat', { kind: 'ownership' })) link(pick(seats), w, 'owns'); for (const w of seats) link(w, pick(of.A), 'played-by');
    some(cards, .1, k => link(add('J', 'kulsojel.' + k.id.slice(2), { kind: 'unverified', state: 'amber' }), pick(suites), 'warns'));
    for (const p of PILLARS) add('E', p, { kind: 'pillar', title: 'Pillér ' + p, state: 'nodes', ent: [] });
    const pillar = new Map(of.E.map(e => [e.id.slice(2), e])); for (const x of nodes) for (const p of x.ent) link(x, pillar.get(p), 'pillar');
  }
  const lines = [...of.L];
  for (let i = 0; i < n(138); i++) { const s = add('L', 's' + i, { kind: 'session', t: early(), state: `${1 + i % 9} prompts` }); if (rnd() < .9) link(s, pick(lines), 'on-line'); }
  for (let i = 1; i < lines.length; i++) if (rnd() < .5) link(lines[Math.floor(rnd() * i)], lines[i], pick(['fork', 'next', 'feeds']));
  for (let i = 0; i < n(1754); i++) add('R', 'c' + i.toString(16).padStart(6, '0'), { kind: rnd() < .8 ? 'commit' : 'merge', t: when() });
  const commits = [...of.R].sort((p, q) => (p.t < q.t ? -1 : 1));
  commits.forEach((c, i) => { if (i) link(commits[i - 1], c, 'parent'); });
  for (let i = 0; i < n(25); i++) link(pick(of.L), pick(of.L), 'alike');
  for (const s of of.L) for (let k = rnd() < .8 ? 2 : 0; k > 0; k--) link(s, near(commits, s.t), 'ref:c');
  const files = Array.from({ length: n(15) }, (_, i) => add('Q', 'file.' + i, { kind: 'decision-file', title: 'Döntések: ' + pick(WORDS) }));
  files.forEach((f, i) => { if (i % 5 !== 4) for (let k = 0; k < 6; k++) link(pick(commits), f, 'ref:p'); });
  for (let i = 0; i < n(197); i++) { const q = add('Q', 'KIT-Q' + (i + 1), { kind: 'decision', title: `KIT-Q${i + 1}: ${pick(WORDS)} ${pick(DOES)}?`, state: pick(['answered', 'answered', 'default A', 'open≈']) }); link(files[i % files.length], q, 'holds'); if (rnd() < .2) link(pick(commits), q, 'ref:q'); if (rnd() < .25) link(pick(of.L), q, 'ref:q'); }
  for (let i = 0; i < n(199); i++) { const t = add('T', 'teendo-' + i, { kind: 'todo', state: rnd() < .03 ? 'looks done' : 'open' }); if (rnd() < .92) link(t, pick(lines), 'todo-of'); }
  for (let i = 0; i < n(232); i++) { const x = add('I', 'i' + i, { kind: pick(['built', 'built', 'document', 'inferred', 'dormant']), t: day(days * (1 - i / n(232))) }); if (i) link(of.I[Math.floor(rnd() * i)], x, pick(['dev', 'fork', 'feed', 'trig', 'meth', 'fork?'])); if (rnd() < .6) link(x, near(commits, x.t), 'ref:c'); }
  const threads = Array.from({ length: n(346) }, (_, i) => add('S', 'cluster.' + i, { kind: 'cluster', t: when(), state: rnd() < .8 ? 'open' : 'landed' }));
  for (let i = 0; i < n(2949); i++) { const s = add('S', 'k' + i, { kind: rnd() < .95 ? 'ask' : 'command', t: when(), state: rnd() < .15 ? 'committed' : 'no commit' }); if (rnd() < .38) link(pick(threads), s, 'contains'); if (rnd() < .2) link(s, near(of.L, s.t), 'led-to'); if (rnd() < .13) link(s, near(commits, s.t), 'led-to'); if (rnd() < .03) link(s, pick(of.Q), 'led-to'); }
  for (let i = 0; i < n(40); i++) add('G', 'doc' + i, { kind: 'document', t: rnd() < .8 ? when() : '' });
  for (let i = 0; i < n(344); i++) { const j = add('J', 'jel.' + i, { kind: 'asked-again', state: rnd() < .03 ? 'red' : rnd() < .9 ? 'amber' : 'info' }); if (rnd() < .75) link(j, rnd() < .96 ? pick(threads) : pick(of.T), 'warns'); else if (rnd() < .3) link(j, pick(of.G), 'warns'); }
  outer();
  return { about: 'made up', schema: 2, generated: builtAt, layers: LAYERS.map(([code, hu]) => ({ code, hu })), entities: PILLARS.map(id => ({ id, name: 'Pillér ' + id })), communities: [], nodes, edges, kept: { L: { file: 'kitalalt/vonalak.js', changed: keptTo }, T: { file: 'kitalalt/teendok.js', changed: '2026-11-09' } }, build: { kind: 'full', no: 1, generated: builtAt } };
}
