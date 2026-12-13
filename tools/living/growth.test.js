// growth.test.js - the day's tree (core.js growth, key g): a branch per commit, a twig per active hour, the same tree
// from the same items wherever it is grown, a new day pressed into the sediment, and the recording (version 2) that
// carries the items to a replay and to the phone.
//   node --test tools/living/growth.test.js   (living.test.js runs it too)
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Core = require('./core.js');

function rng(seed) { let s = seed >>> 0; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 >>> 0) / 4294967296); }
const T = (hm, day) => { const d = new Date('2026-12-13T00:00:00'); if (day) d.setDate(d.getDate() + day); const [h, m] = hm.split(':').map(Number); d.setHours(h, m, 0, 0); return d.getTime(); };
const treeCells = (f) => { let n = 0; for (let i = 0; i < f.W * f.H; i++) if (f.growAt(i) > 0) n++; return n; };
const picture = (f) => { const out = []; for (let i = 0; i < f.W * f.H; i++) out.push(f.growAt(i) > 0 ? f.colorAt(i).join(',') : ''); return out.join('|'); };
const height = (f) => { for (let y = 0; y < f.H; y++) for (let x = 0; x < f.W; x++) if (f.growAt(y * f.W + x) > 0) return f.H - y; return 0; };

test('growth: a commit grows a branch, an active hour a twig; each counts once; more work, a bigger tree', () => {
  const f = Core.createField(90, 60, rng(1));
  assert.strictEqual(treeCells(f), 0, 'no work, no tree');
  assert.ok(Core.TOGGLES.some((t) => t[0] === 'g' && t[1] === 'growth' && t[3] === 'field'), 'a field switch on key g');
  const added = f.addGrowth([[T('05:10'), 'a', 'h'], [T('05:40'), 'a', 'h'], [T('05:20'), 'a', 'c'], [T('05:20'), 'a', 'c'], [T('05:25'), 'b', 'h']]);
  assert.strictEqual(added.length, 3, 'the same hour of a source and the same commit count once');
  assert.deepStrictEqual(f.growStats(), { day: 20261213, commits: 1, hours: 2 });
  const small = treeCells(f), h1 = height(f);
  assert.ok(small > 5, 'a small tree: ' + small);
  const more = []; for (let k = 0; k < 8; k++) more.push([T('06:00') + k * 600e3, k % 2 ? 'a' : 'b', 'c']);
  for (let h = 6; h < 12; h++) more.push([T(h + ':05'), 'a', 'h']);
  f.addGrowth(more);
  assert.ok(treeCells(f) > small * 2, 'a busy day, a bigger tree: ' + treeCells(f) + ' vs ' + small);
  assert.ok(height(f) > h1, 'and a taller one');
  assert.ok(height(f) <= Math.ceil(f.H * 0.6) + 2, 'it stays inside the lower 60 %');
  assert.strictEqual(f.addGrowth([[NaN, 'a', 'c'], [T('07:00'), 'a', 'x'], 'junk']).length, 0, 'malformed items are ignored');
});

test('growth: the same items grow the same tree - in any order, in pieces, after a resize (console, phone, replay)', () => {
  const items = []; for (let k = 0; k < 10; k++) items.push([T('04:00') + k * 1234567, 'lane' + (k % 3), k % 3 ? 'h' : 'c']);
  const a = Core.createField(80, 50, rng(2)), b = Core.createField(80, 50, rng(99)), c = Core.createField(40, 30, rng(3));
  a.addGrowth(items);
  b.addGrowth(items.slice(5).reverse()); b.addGrowth(items.slice(0, 5)); b.addGrowth(items);
  c.addGrowth(items); c.resize(80, 50);
  assert.strictEqual(picture(b), picture(a), 'delivered in pieces and out of order');
  assert.strictEqual(picture(c), picture(a), 'regrown after a resize');
  assert.deepStrictEqual(b.growItems().map((x) => x[0]).sort(), a.growItems().map((x) => x[0]).sort());
});

test('growth: off means no tree and the items are kept; a new day presses the old tree into the sediment', () => {
  const f = Core.createField(80, 50, rng(4));
  f.addGrowth([[T('09:00'), 'a', 'c'], [T('10:00'), 'a', 'c'], [T('10:00'), 'a', 'h']]);
  const n = treeCells(f);
  f.setFeature('growth', false);
  assert.strictEqual(treeCells(f), 0, 'switched off: gone from the picture');
  f.setFeature('growth', true);
  assert.strictEqual(treeCells(f), n, 'switched on: the same tree again');
  let trunk = -1; for (let i = 0; i < f.W * f.H; i++) if (f.growAt(i) >= 1) { trunk = i; break; }
  const before = f.colorAt(trunk);
  f.addGrowth([[T('00:30', 1), 'a', 'h']]);                     // the next day starts
  assert.deepStrictEqual(f.growStats(), { day: 20261214, commits: 0, hours: 1 });
  assert.ok(treeCells(f) < n, 'a new, small tree');
  assert.ok(f.growAt(trunk) === 0, 'the old trunk is no longer tree');
  const after = f.colorAt(trunk);
  assert.ok(after[0] + after[1] + after[2] > 0 && after[0] + after[1] + after[2] < before[0] + before[1] + before[2], 'but a faint layer in the sediment');
  assert.strictEqual(f.addGrowth([[T('11:00'), 'a', 'c']]).length, 0, 'a late item of a pressed day is dropped');
});

test('growth: a version 2 recording carries the tree to the phone; a newer version is refused', async () => {
  const { spawn, spawnSync } = require('node:child_process');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-grow-'));
  const file = path.join(dir, 'g.rec');
  const L = (o) => JSON.stringify(o);
  const g1 = [[1e12, 'a', 'h'], [1e12 + 50, 'a', 'c']], g2 = [[1e12 + 300, 'b', 'h']];
  fs.writeFileSync(file, [
    L({ format: 'vrg-living-rec', version: 2, cols: 40, rows: 12, fps: 10, braille: false, t0: 1e12, started: 'x' }),
    L({ t: 0, size: [40, 12] }), L({ t: 0, x: { grow: g1 } }),
    L({ t: 0, x: { meta: { now: 1e12, speed: 1, replay: false, lanes: [] } } }), L({ t: 0, x: { ol: null } }),
    L({ t: 100, s: 1e12 + 100, d: 'x' }), L({ t: 300, x: { grow: g2 } }), L({ t: 300, s: 1e12 + 300, d: 'y' }),
  ].join('\n') + '\n');
  const port = 18990 + Math.floor(Math.random() * 9);
  const p = spawn(process.execPath, [path.join(__dirname, 'living.js'), '--play', file, '--serve', String(port), '--headless', '--token', 'tk', '--bind', '127.0.0.1'],
    { env: Object.assign({}, process.env, { VRG_LIVE_REPLAY_FILE: path.join(dir, 'replay-now.json') }) });
  let err = ''; p.stderr.on('data', (d) => { err += d; });
  try {
    for (let i = 0; i < 100 && !/phone stream on/.test(err); i++) await new Promise((r) => setTimeout(r, 50));
    assert.match(err, /phone stream on/);
    const got = await new Promise((resolve, reject) => {
      const out = [];
      require('node:http').get('http://127.0.0.1:' + port + '/events?k=tk', (res) => {
        let buf = '';
        res.on('data', (c) => { buf += c; let i; while ((i = buf.indexOf('\n\n')) >= 0) { const m = /^data: (.*)$/m.exec(buf.slice(0, i)); buf = buf.slice(i + 2); if (m) out.push(JSON.parse(m[1])); } });
        setTimeout(() => { res.destroy(); resolve(out); }, 1200);
      }).on('error', reject);
    });
    const grown = got.filter((m) => m.grow).flatMap((m) => m.grow);
    assert.deepStrictEqual(grown.map((x) => x[0]).sort(), [1e12, 1e12 + 50, 1e12 + 300], 'every item reaches the phone: ' + JSON.stringify(got));
    const ph = Core.createField(60, 40, rng(5)), pc = Core.createField(60, 40, rng(6));
    for (const m of got) if (m.grow) ph.addGrowth(m.grow);
    pc.addGrowth(g1.concat(g2));
    assert.strictEqual(picture(ph), picture(pc), 'the phone grows the console\'s tree');
  } finally { p.kill(); }
  const v3 = path.join(dir, 'v3.rec');
  fs.writeFileSync(v3, L({ format: 'vrg-living-rec', version: 3, cols: 40, rows: 12 }) + '\n');
  const r = spawnSync(process.execPath, [path.join(__dirname, 'living.js'), '--play', v3], { encoding: 'utf8', timeout: 60000 });
  assert.strictEqual(r.status, 1); assert.match(r.stderr, /version 3 is newer/);
});
