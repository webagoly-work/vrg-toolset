// made-up-stack.mjs: an invented graph in the shape of the Hex Stack's stack.json (schema 2), for the tests and the self-test. Every word in it is
// made up. scale 1 has the real one's numbers per layer (about 6250 items in the core batch); a small one keeps the same shape.
const LAYERS = [['S', 'Kérések'], ['I', 'Ötletfa'], ['T', 'Teendők'], ['Q', 'Döntések'], ['L', 'Fejlesztési vonalak'], ['R', 'Repó'], ['J', 'Jelzések'], ['G', 'Adatgömb'], ['C', 'Kód']];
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
  return { about: 'made up', schema: 2, generated: builtAt, layers: LAYERS.map(([code, hu]) => ({ code, hu })), entities: PILLARS.map(id => ({ id, name: 'Pillér ' + id })), communities: [], nodes, edges, kept: { L: { file: 'kitalalt/vonalak.js', changed: keptTo }, T: { file: 'kitalalt/teendok.js', changed: '2026-11-09' } }, build: { kind: 'full', no: 1, generated: builtAt } };
}
