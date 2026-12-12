#!/usr/bin/env node
// Kézjel (WP M76): the analysis half of the training loop. Reads a session the tester's Edzés tab saved
// (vrg-kezjel-session v1), replays its recorded hand frames through the tester's own detectors (the generated
// Mobile/web/kezjel/teszter.html, headless Chromium, nothing drawn), judges every task window again, then sweeps the
// thresholds the failing tasks name (coordinate descent, one key at a time, each try a fresh page) and writes:
//   <out>/report.md                    per task: before / after, latency, false positives, what fired instead
//   <out>/<pack>-r<N+1>.json           the next round's pack (vrg-kezjel-pack v1): tuned thresholds, more reps where
//                                      it failed, fewer where it was perfect -> load it on the Edzés tab
//   <out>/analysis.json                everything above as data (vrg-kezjel-analysis v1)
// Usage:  node Mobile/gesture/analyze.js <session.json> [--out <dir>] [--no-sweep] [--keys a,b,c] [--steps 7] [--par 4]
// (--par: replays run side by side in that many pages; each try starts from a freshly loaded page)
'use strict';
const fs = require('fs');
const path = require('path');
const PAGE = path.join(__dirname, '..', 'web', 'kezjel', 'teszter.html');

function args() {
  const a = process.argv.slice(2), o = { file: null, out: null, sweep: true, keys: null, steps: 7, par: 4 };
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '--out') o.out = a[++i]; else if (a[i] === '--no-sweep') o.sweep = false;
    else if (a[i] === '--keys') o.keys = a[++i].split(',').map((s) => s.trim()).filter(Boolean);
    else if (a[i] === '--steps') o.steps = Math.max(3, Number(a[++i]) || 7);
    else if (a[i] === '--par') o.par = Math.max(1, Number(a[++i]) || 4);
    else if (!o.file) o.file = a[i];
  }
  if (!o.file) { console.error('usage: node analyze.js <session.json> [--out dir] [--no-sweep] [--keys k1,k2] [--steps n]'); process.exit(2); }
  return o;
}
// the family of an expected event -> the thresholds that decide it (when a task names none itself)
const FAMILY = {
  pinch: ['pinch.on', 'pinch.apart', 'pinch.p3'], snap: ['snap.arm', 'snap.win', 'snap.open'], row: ['row.straight', 'row.toward', 'row.q4', 'row.q5'],
  flick: ['flick.W', 'flick.F', 'flick.still', 'flick.jump', 'flick.diag'], combo: ['flick.W', 'flick.combo'], shape: ['draw.ok', 'draw.rest', 'draw.min'],
  motion: ['seg.start', 'seg.stop', 'seg.hold', 'mot.ok'], knob: ['claw.min', 'claw.max', 'knob.grab', 'knob.min'], mode: ['ori.n'], sidebar: ['ori.n', 'ori.sidebar'],
  click: ['clk.p3d.on', 'clk.thumb.on', 'clk.tap.drop'], mr: ['mr.ring.min', 'mr.ring.eq', 'mr.pistol.up', 'mr.pistol.down', 'mr.push', 'mr.halt', 'mr.throw', 'mr.scrub.step', 'mr.dial.thumb', 'mr.dial.spread'],
  desk: ['desk.up', 'desk.down', 'desk.tap', 'desk.lift', 'desk.scroll'], two: ['two.open', 'two.pinch', 'two.hold', 'two.scroll'], paint: ['paint.on', 'paint.off', 'paint.line', 'paint.settle'],
};
const score = (s) => s.hits - 1.5 * s.wrong;

async function main() {
  const o = args();
  const session = JSON.parse(fs.readFileSync(o.file, 'utf8'));
  if (session.format !== 'vrg-kezjel-session') throw new Error(`not a session: format ${session.format || '—'}`);
  if (session.version > 1) throw new Error(`session version ${session.version} is newer than this analyser (1)`);
  if (!fs.existsSync(PAGE)) throw new Error('Mobile/web/kezjel/teszter.html is missing: run node Mobile/gesture/sync-web.js');
  const pack = session.packFull, round = (session.pack && session.pack.round) || pack.round || 1;
  const out = o.out || path.join(path.dirname(o.file), `analizis-${pack.id}-r${round}`);
  fs.mkdirSync(out, { recursive: true });
  let chromium;
  try { ({ chromium } = require('playwright')); } catch (e) { throw new Error('Playwright is needed (npm i -D playwright, or run where it is installed)'); }
  const browser = await chromium.launch();
  const url = 'file://' + PAGE.replace(/\\/g, '/');
  const pages = [];
  for (let i = 0; i < o.par; i++) { const pg = await browser.newPage(); await pg.route(/^https?:/, (r) => r.abort()); pages.push(pg); }   // nothing from the network is needed
  const page = pages[0], free = pages.slice(), waiting = [];
  const take = () => (free.length ? Promise.resolve(free.pop()) : new Promise((res) => waiting.push(res)));
  const give = (pg) => { const w = waiting.shift(); if (w) w(pg); else free.push(pg); };
  let runs = 0;
  async function evalWith(extraT) {
    const pg = await take();
    try {
      await pg.goto(url);                                   // a fresh page: every detector starts from zero
      await pg.waitForFunction(() => window.__kezjelTester && window.__kezjelTester.packs);
      runs++;
      return await pg.evaluate(([s, x]) => window.__kezjelTester.packs.replayEval(s, x), [session, extraT]);
    } finally { give(pg); }
  }
  const t0 = Date.now();
  const base = await evalWith({});
  const live = session.summary;
  console.log(`replay: ${base.summary.hits}/${base.summary.reps} hits, ${base.summary.wrong} false (live run: ${live ? `${live.hits}/${live.reps}, ${live.wrong}` : '—'})`);

  // which thresholds to sweep: those the failing / noisy tasks name, else their event families'
  await page.goto(url); await page.waitForFunction(() => window.__kezjelTester && window.__kezjelTester.T);
  const schema = await page.evaluate(() => window.__kezjelTester.T.schema());
  const S = Object.fromEntries(schema.map((s) => [s.key, s]));
  const bad = base.summary.tasks.filter((t) => t.reps && (t.hits < t.reps && t.kind !== 'none' || t.wrong));
  let keys = o.keys;
  if (!keys) {
    const set = new Set();
    for (const bt of bad) {
      const task = pack.tasks.find((x) => x.id === bt.id);
      (task.tune || []).forEach((k) => set.add(k));
      if (!task.tune) for (const p of (task.expect || []).concat(bt.wrongKeys)) (FAMILY[String(p).split(':')[0]] || []).forEach((k) => set.add(k));
    }
    keys = [...set];
  }
  keys = keys.filter((k) => S[k]);
  const cur = Object.assign({}, session.settings.T);
  const changes = [];
  let best = base;
  if (o.sweep && keys.length) {
    console.log(`sweeping ${keys.length} thresholds × ${o.steps} values: ${keys.join(', ')}`);
    for (const k of keys) {
      const s = S[k], v0 = cur[k] != null ? cur[k] : s.def;
      const span = (s.max - s.min) * 0.5, vals = new Set();
      for (let i = 0; i < o.steps; i++) { const v = v0 - span / 2 + span * i / (o.steps - 1); const q = Math.round(Math.min(s.max, Math.max(s.min, v)) / s.step) * s.step; vals.add(+q.toFixed(4)); }
      vals.delete(+(+v0).toFixed(4));
      let pick = null;
      const tries = await Promise.all([...vals].map((v) => evalWith(Object.assign({}, changesObj(changes), { [k]: v })).then((r) => ({ v, r }))));
      for (const { v, r } of tries) {
        const g = score(r.summary) - score(best.summary);
        // no regressions: a change that loses a hit on any task is refused, however many false alarms it removes
        if (r.summary.tasks.some((x) => { const b = best.summary.tasks.find((y) => y.id === x.id); return b && x.kind !== 'none' && x.hits < b.hits; })) continue;
        // a change must win clearly; on a tie the value nearer the old one wins (no drift on noise)
        if (g > 0.4 && (!pick || g > pick.g || (g === pick.g && Math.abs(v - v0) < Math.abs(pick.v - v0)))) pick = { v, g, r };
      }
      if (pick) { changes.push({ key: k, from: +(+v0).toFixed(4), to: pick.v, gain: +pick.g.toFixed(2), label: s.label }); best = pick.r; console.log(`  ${k}: ${v0} -> ${pick.v} (+${pick.g.toFixed(2)})`); }
    }
  }
  function changesObj(ch) { const r = {}; for (const c of ch) r[c.key] = c.to; return r; }
  await browser.close();

  // the next round: tuned thresholds on top of the pack's own, reps where it hurt
  const tuned = changesObj(changes);
  const next = JSON.parse(JSON.stringify(pack));
  delete next.builtin;
  next.format = 'vrg-kezjel-pack'; next.version = 1; next.round = round + 1;
  next.id = pack.id; next.title = pack.title.replace(/ · \d+\. kör$/, '') + ` · ${round + 1}. kör`;
  next.settings = next.settings || {}; next.settings.T = Object.assign({}, next.settings.T || {}, tuned);
  next.derived = { from: { pack: pack.id, round, session: path.basename(o.file), at: session.at }, at: new Date().toISOString(), changes,
    before: { hits: base.summary.hits, reps: base.summary.reps, wrong: base.summary.wrong }, after: { hits: best.summary.hits, reps: best.summary.reps, wrong: best.summary.wrong } };
  for (const task of next.tasks) {
    const r = best.summary.tasks.find((x) => x.id === task.id); if (!r || !r.reps) continue;
    if (task.kind === 'none') { if (r.wrong) task.dur = Math.min(30000, Math.round((task.dur || 8000) * 1.5)); continue; }
    if (r.hits === r.reps && !r.wrong) task.reps = Math.max(2, (task.reps || 3) - 1);
    else task.reps = Math.min(6, (task.reps || 3) + 2);
  }
  next.about = `${pack.about ? pack.about + ' ' : ''}(${round + 1}. kör: ${changes.length} küszöb hangolva; ${best.summary.hits}/${best.summary.reps} → mérendő)`.trim();
  const nextName = `${pack.id}-r${round + 1}.json`;
  fs.writeFileSync(path.join(out, nextName), JSON.stringify(next, null, 1));

  const row = (t, b) => `| ${t.title} | ${t.kind === 'none' ? '—' : `${t.hits}/${t.reps}`} | ${b ? (b.kind === 'none' ? '—' : `${b.hits}/${b.reps}`) : ''} | ${t.lat != null ? t.lat : '—'} | ${t.wrong}${b && b.wrong !== t.wrong ? ` → ${b.wrong}` : ''} | ${t.wrongKeys.join(', ')} | ${t.hits < t.reps && t.kind !== 'none' ? t.seen.slice(0, 5).join(', ') : ''} |`;
  const md = [
    `# Kézjel edzés: ${pack.title}, ${round}. kör`,
    '',
    `Munkamenet: \`${path.basename(o.file)}\` (${session.at}), forrás: ${session.device && session.device.source}, ${session.frames.length} képkocka, ${session.events.length} esemény.`,
    `Élőben: ${live ? `${live.hits}/${live.reps} talált, ${live.wrong} téves` : '—'}. Visszajátszva: ${base.summary.hits}/${base.summary.reps}, ${base.summary.wrong} téves. Hangolva: **${best.summary.hits}/${best.summary.reps}, ${best.summary.wrong} téves** (${runs} visszajátszás, ${((Date.now() - t0) / 1000).toFixed(0)} s).`,
    '',
    '## Feladatok',
    '',
    '| Feladat | Előtte | Utána | ms | Téves | Téves jelek | Helyette jött |',
    '|---|---|---|---|---|---|---|',
    ...base.summary.tasks.filter((t) => t.reps).map((t) => row(t, best.summary.tasks.find((x) => x.id === t.id))),
    '',
    '## Küszöbök',
    '',
    changes.length ? changes.map((c) => `- \`${c.key}\` (${c.label}): ${c.from} → **${c.to}** (+${c.gain})`).join('\n') : (o.sweep ? '- Nincs olyan változtatás, ami egyértelműen javítana.' : '- A söprés ki volt kapcsolva.'),
    keys.length ? `\nVégigpróbálva: ${keys.map((k) => '`' + k + '`').join(', ')}.` : '',
    '',
    '## Következő kör',
    '',
    `\`${nextName}\`: töltsd be az Edzés fülön (Csomag betöltése), és futtasd újra. A tökéletes feladatok kevesebb, a hibásak több próbát kapnak.`,
    '',
    '> A visszajátszás ugyanazokat a felismerőket futtatja, mint az élő teszter; a figyelem (arc) nincs rögzítve, ezért a figyelem-feladatokat csak élőben pontozza.',
  ].join('\n');
  fs.writeFileSync(path.join(out, 'report.md'), md + '\n');
  fs.writeFileSync(path.join(out, 'analysis.json'), JSON.stringify({ format: 'vrg-kezjel-analysis', version: 1, at: new Date().toISOString(), session: path.basename(o.file),
    pack: { id: pack.id, round }, live, replay: base.summary, tuned: best.summary, changes, swept: keys, next: nextName }, null, 1));
  console.log(`wrote ${path.relative(process.cwd(), out)}/report.md, ${nextName}, analysis.json`);
}
main().catch((e) => { console.error(e.message || e); process.exit(1); });
