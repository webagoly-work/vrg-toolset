// living.test.js - the living console's core: events light the field, silence starves it, sources get their own columns.
//   node --test tools/living/living.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Core = require('./core.js');

function rng(seed) { let s = seed >>> 0; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 >>> 0) / 4294967296); }
const lit = (f) => { let n = 0; for (let i = 0; i < f.W * f.H; i++) { const c = f.colorAt(i); if (c[0] + c[1] + c[2] > 60) n++; } return n; };

test('an edit lights its spot; silence dies back to black', () => {
  const f = Core.createField(60, 40, rng(1));
  assert.strictEqual(lit(f), 0, 'starts black');
  const lane = { last: 0 };
  for (let k = 0; k < 6; k++) f.inject(lane, 'edit', Core.hash('a.js'));
  for (let k = 0; k < 20; k++) f.step();
  const busy = lit(f);
  assert.ok(busy > 20, 'alive after edits: ' + busy);
  for (let k = 0; k < 3000; k++) f.step();
  assert.ok(lit(f) < busy / 10, 'starved after silence: ' + lit(f));
});

test('two sources, two columns, two hues', () => {
  const f = Core.createField(60, 40, rng(2));
  const a = { last: 1 }, b = { last: 2 };
  f.inject(a, 'cmd', 1); f.inject(b, 'cmd', 1);
  assert.deepStrictEqual([f.slotOf(a), f.slotOf(b)], [0, 1]);
  assert.notStrictEqual(a.hue, b.hue);
});

test('past MAX_SLOTS the longest-silent source gives its column up', () => {
  const f = Core.createField(60, 40, rng(3));
  const ls = Array.from({ length: Core.MAX_SLOTS }, (_, i) => ({ last: 100 + i }));
  ls.forEach((l) => f.slotOf(l));
  ls[3].last = 1;                                   // the quietest
  const late = { last: 999 };
  assert.strictEqual(f.slotOf(late), 3);
});

test('a failure scars red', () => {
  const f = Core.createField(30, 30, rng(4));
  f.inject({ last: 0 }, 'fail', 12345);
  let red = 0; for (let i = 0; i < 900; i++) { const c = f.colorAt(i); if (c[0] > 120 && c[1] < 60) red++; }
  assert.ok(red >= 5, 'red pixels: ' + red);         // the X sign (13 cells, part may fall off the edge)
});

// ---- P1 + P2: the map (terrain) and the signs ----
const MapLib = require('./map.js');
const MAP = {
  format: 'vrg-living-map', version: 1, islands: [
    { name: 'Repo', kind: 'repo', root: 'H:\\VRG\\Full\\Repo', w: 900,
      dirs: [{ p: 'src', d: 1, r: [0, 0, 0.6, 1], t: 'c' }, { p: 'docs', d: 1, r: [0.6, 0, 0.4, 1], t: 'd' }],
      files: [[0.05, 0.05, 0.5, 0.9, 'c'], [0.65, 0.05, 0.3, 0.9, 'd']], index: { 'src/a.js': 0, 'docs/b.md': 1 } },
    { name: 'Egyeb', kind: 'other', root: null, w: 0, dirs: [], files: [], index: {} },
  ],
};

test('the map: islands with walls in a sea; nothing lands in the sea', () => {
  const f = Core.createField(80, 50, rng(5));
  f.setMap(MapLib.hydrate(JSON.parse(JSON.stringify(MAP))));
  assert.ok(f.islands[0] && f.islands[1], 'both islands placed');
  assert.ok(f.islands[0].w * f.islands[0].h > f.islands[1].w * f.islands[1].h, 'the repo is the bigger island');
  assert.strictEqual(f.asciiAt(0), ' ', 'the corner is sea');
  let walls = 0; for (let i = 0; i < f.W * f.H; i++) if (f.asciiAt(i) === '|') walls++;
  assert.ok(walls > 50, 'district and island walls: ' + walls);
  const names = f.labels().map((l) => l.text);
  assert.ok(names.includes('Repo') && names.includes('src'), 'labels: ' + names.join(','));
});

test('a commit plants a beehive that outlives the weather', () => {
  const f = Core.createField(80, 50, rng(6));
  f.setMap(MapLib.hydrate(JSON.parse(JSON.stringify(MAP))));
  const lane = { last: 1 };
  f.inject(lane, 'commit', { i: 0, u: 0.3, v: 0.5 });
  assert.strictEqual(f.lifeCount(), 6, 'a beehive is six cells');
  for (let k = 0; k < 400; k++) f.step();
  assert.strictEqual(f.lifeCount(), 6, 'still life holds: ' + f.lifeCount());
  f.inject(lane, 'pass', { i: 0, u: 0.7, v: 0.5 });
  assert.strictEqual(f.lifeCount(), 10, 'plus a block');
});

test('the locator: file, folder, worktree, elsewhere', () => {
  const loc = MapLib.createLocator(MapLib.hydrate(JSON.parse(JSON.stringify(MAP))));
  const a = loc('H:\\VRG\\Full\\Repo\\src\\a.js');
  assert.strictEqual(a.i, 0); assert.ok(a.u >= 0.05 && a.u <= 0.55, 'inside its building: ' + a.u);
  const b = loc('h:/VRG/Full/Repo/.claude/worktrees/x/docs/b.md');
  assert.strictEqual(b.i, 0); assert.ok(b.u >= 0.65, 'a worktree file lands on its repo file: ' + b.u);
  const c = loc('/h/VRG/Full/Repo/docs');
  assert.strictEqual(c.i, 0); assert.ok(c.u >= 0.6, 'a folder lands in its district: ' + c.u);
  assert.strictEqual(loc('C:\\elsewhere\\x.txt').i, 1, 'outside the work set: Egyeb');
});

test('the phone map carries no paths', () => {
  const p = MapLib.forPhone(MapLib.hydrate(JSON.parse(JSON.stringify(MAP))), false);
  const s = JSON.stringify(p);
  assert.ok(!/Full|Repo|src|docs/.test(s), s.slice(0, 200));
  assert.strictEqual(p.format, 'vrg-living-map');
});

test('P3: a walker walks to its events and leaves a fading trail', () => {
  const f = Core.createField(80, 50, rng(7));
  f.setMap(MapLib.hydrate(JSON.parse(JSON.stringify(MAP))));
  const lane = { last: 1 };
  f.inject(lane, 'edit', { i: 0, u: 0.1, v: 0.5 });       // src
  const w = f.walkers()[0];
  const start = [w.x, w.y];
  f.inject(lane, 'edit', { i: 0, u: 0.85, v: 0.5 });      // docs, behind the district wall
  for (let k = 0; k < 400 && (w.x !== w.tx || w.y !== w.ty); k++) f.step();
  assert.deepStrictEqual([w.x, w.y], [w.tx, w.ty], 'arrived from ' + start);
  let trail = 0; for (let i = 0; i < f.W * f.H; i++) if (f.asciiAt(i) === ',') trail++;
  assert.ok(trail > 5, 'a trail behind it: ' + trail);
  for (let k = 0; k < 6100; k++) f.step();
  assert.strictEqual(f.walkers().length, 0, 'gone after ten quiet minutes');
});

test('P4: import links become channels; an edit pulses to its importers', () => {
  const m = JSON.parse(JSON.stringify(MAP));
  m.islands[0].links = [[1, 0]];                          // docs/b.md links to src/a.js
  const f = Core.createField(80, 50, rng(8));
  f.setMap(MapLib.hydrate(m));
  let chan = 0; for (let i = 0; i < f.W * f.H; i++) if (f.asciiAt(i) === '=') chan++;
  assert.ok(chan > 5, 'a channel between src and docs: ' + chan);
  f.inject({ last: 1 }, 'edit', { i: 0, u: 0.3, v: 0.5, f: 0 });
  assert.strictEqual(f.pulses().length, 1, 'one importer, one pulse');
  for (let k = 0; k < 120; k++) f.step();
  assert.strictEqual(f.pulses().length, 0, 'the pulse arrived');
  const loc = MapLib.createLocator(MapLib.hydrate(JSON.parse(JSON.stringify(MAP))));
  assert.strictEqual(loc('H:\\VRG\\Full\\Repo\\src\\a.js').f, 0, 'the locator names the building');
});

test('P5: the reader - seismograph, a caption held 3 s, what happened in a place; sediment', () => {
  const r = Core.createReader();
  const lane = { hue: 20, label: 'a' };
  const t0 = 10 * 60000;
  for (let k = 0; k < 7; k++) r.note(t0 + k * 1000, lane, 'edit', 'src/a.js', { i: 0, u: 0.3, v: 0.5 });
  r.note(t0 + 61000, lane, 'think', '', null);
  const s = r.seismo(t0 + 61000, 3);
  assert.deepStrictEqual(s.map((c) => c.level > 0), [false, true, true]);
  assert.ok(s[1].level > s[2].level, 'seven events outweigh one');
  assert.strictEqual(r.caption(1000).kind, 'edit', 'a thought is no caption');
  r.note(t0 + 62000, lane, 'commit', 'x', null);
  assert.strictEqual(r.caption(2000).kind, 'edit', 'held for 3 s');
  assert.strictEqual(r.caption(4500).kind, 'commit');
  assert.strictEqual(r.near(0, [0, 0, 0.6, 1], 3).length, 3);
  assert.strictEqual(r.near(0, [0.6, 0, 0.4, 1], 3).length, 0);
  const f = Core.createField(80, 50, rng(9));
  f.setMap(MapLib.hydrate(JSON.parse(JSON.stringify(MAP))));
  const w = f.whereAt(f.posAt(f.islands[0].x + 2, f.islands[0].y + 5));
  assert.strictEqual(w.island, 'Repo'); assert.strictEqual(w.dir, 'src');
  assert.strictEqual(f.posAt(0, 0), null, 'the sea is nowhere');
  f.inject({ last: 1 }, 'commit', { i: 0, u: 0.3, v: 0.5 });
  const before = lit(f); f.settle(); for (let k = 0; k < 10; k++) f.step();
  assert.ok(lit(f) >= before, 'sediment keeps a trace');
});

// ---- the file outline ----
const Outline = require('./outline.js');
const SRC = [
  "'use strict';",
  'function alpha(a) {',
  '  if (a) {',
  '    return 1;',
  '  }',
  '  return 2;',
  '}',
  'const beta = (x) => x * 2;',
  'class Gamma {',
  '  delta(y) {',
  '    const marker = 42;',
  '    return y;',
  '  }',
  '}',
].join('\n');

test('outline: functions as rows, with their extents', () => {
  const ol = Outline.outlineOf(SRC, 'x.js');
  assert.deepStrictEqual(ol.rows.map((r) => [r.name, r.line, r.end, r.depth]),
    [['alpha', 2, 7, 0], ['beta', 8, 8, 0], ['Gamma', 9, 14, 0], ['delta', 10, 13, 1]]);
  const md = Outline.outlineOf('# A\ntext\n## B\nmore\n# C\n', 'x.md');
  assert.deepStrictEqual(md.rows.map((r) => [r.name, r.line, r.end]), [['A', 1, 4], ['B', 3, 4], ['C', 5, 6]]);
  assert.strictEqual(Outline.outlineOf('x', 'x.bin'), null, 'unknown language: no outline');
  const line = Outline.lineOf(SRC, '\n    const marker = 42;\n');
  assert.strictEqual(line, 11);
  assert.strictEqual(ol.rows[Outline.rowAt(ol, line)].name, 'delta', 'the innermost row');
});

test('outline: a file edited three times in ten minutes gets the focus; the edited row glows, then fades', () => {
  const tmp = require('path').join(require('os').tmpdir(), 'living-outline-test.js');
  require('fs').writeFileSync(tmp, SRC);
  const fo = Outline.createFocus();
  const lane = { hue: 40 };
  const ev = (t, needle) => ({ t, kind: 'edit', where: tmp, lane, needle });
  assert.strictEqual(fo.note(ev(0, 'return 2;'), null), false);
  fo.note(ev(60000, 'return 2;'), null);
  assert.strictEqual(fo.state(60000), null, 'two edits: not yet');
  assert.strictEqual(fo.note(ev(120000, 'const marker = 42;'), null), true);
  const st = fo.state(120000);
  assert.ok(st && st.ol.rows.length === 4);
  assert.ok(fo.glowOf(3, 120000) === 1, 'delta glows');
  assert.ok(fo.glowOf(3, 150000) > 0.4 && fo.glowOf(3, 190000) === 0, 'and fades within a minute');
  assert.strictEqual(fo.state(120000 + Outline.WINDOW + 1), null, 'gone after ten quiet minutes');
});

test('switches: every field feature turns off and on', () => {
  const f = Core.createField(80, 50, rng(10));
  f.setMap(MapLib.hydrate(JSON.parse(JSON.stringify(MAP))));
  const count = (ch) => { let n = 0; for (let i = 0; i < f.W * f.H; i++) if (f.asciiAt(i) === ch) n++; return n; };
  assert.ok(count('|') > 50, 'walls with the ground on');
  f.setFeature('terrain', false);
  assert.strictEqual(count('|'), 0, 'no walls with the ground off');
  f.setFeature('terrain', true);
  assert.ok(count('|') > 50, 'walls back');
  const lane = { last: 1 };
  f.setFeature('life', false);
  f.inject(lane, 'commit', { i: 0, u: 0.3, v: 0.5 });
  assert.strictEqual(f.lifeCount(), 0, 'no Life pattern with life off');
  f.setFeature('walkers', false);
  f.inject(lane, 'edit', { i: 0, u: 0.5, v: 0.5 });
  assert.strictEqual(f.walkers().length, 0, 'no walker with walkers off');
  f.setFeature('walkers', true); f.setFeature('life', true);
  f.inject(lane, 'commit', { i: 0, u: 0.7, v: 0.5 });
  assert.strictEqual(f.lifeCount(), 6); assert.strictEqual(f.walkers().length, 1);
  f.setFeature('life', false);
  assert.strictEqual(f.lifeCount(), 0, 'what it left goes with it');
  assert.ok(Core.TOGGLES.length === 12 && new Set(Core.TOGGLES.map((t) => t[0])).size === 12, 'twelve switches, twelve keys');
  f.setMap(null);
  f.inject(lane, 'edit', { i: 0, u: 0.5, v: 0.5 });           // a map place without a map lands by hash, not in one spot
});

test('braille: 8 cells split by brightness into dots and background; even cells are a plain space', () => {
  const Core = require('./core.js');
  const dark = [10, 10, 20], lit = [240, 120, 40];
  assert.deepEqual(Core.brailleCell(new Array(8).fill(dark)), [' ', dark, dark]);
  // (0,0) and (1,3) lit: dots 1 and 8
  const cells = new Array(8).fill(dark); cells[0] = lit; cells[7] = lit;
  const [ch, fg, bg] = Core.brailleCell(cells);
  assert.equal(ch, String.fromCharCode(0x2800 | 0x01 | 0x80));
  assert.deepEqual(fg, lit); assert.deepEqual(bg, dark);
  // every single cell maps to its own dot, all eight together are the full cell
  const bits = [0x01, 0x08, 0x02, 0x10, 0x04, 0x20, 0x40, 0x80];
  for (let k = 0; k < 8; k++) { const c = new Array(8).fill(dark); c[k] = lit; assert.equal(Core.brailleCell(c)[0].charCodeAt(0) - 0x2800, bits[k]); }
});

// ------------------------------------------------------------------ vrg-prompt.ps1 (the living prompt)
const { spawnSync } = require('node:child_process');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const hasPs = process.platform === 'win32' && spawnSync('powershell.exe', ['-NoProfile', '-Command', 'exit 0']).status === 0;
test('prompt effects: never over the typed text, nothing left behind, switches kept (vrg-prompt.ps1)', { skip: !hasPs && 'no Windows PowerShell here' }, () => {
  const src = fs.readFileSync(path.join(__dirname, 'vrg-prompt.ps1'), 'utf8');
  assert.ok(!/[^\x00-\x7f]/.test(src), 'vrg-prompt.ps1 stays ASCII');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-prompt-'));
  const out = path.join(dir, 'frames.json');
  const r = spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'prompt-selftest.ps1'), '-Out', out, '-Settings', path.join(dir, 'fx.json')], { encoding: 'utf8', timeout: 120000 });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const res = JSON.parse(fs.readFileSync(out, 'utf8'));
  assert.equal(res.format, 'vrg-prompt-selftest');
  const s = require('./test-vtpaint.js').screen(80, 5);
  let shown = null, particles = 0, overlays = 0, braille = 0;
  for (const f of res.frames) {
    const m = /^\x1b\[3;1H\x1b\[0m(PS> [^\x1b]*)/.exec(f);
    if (m) shown = m[1];
    if (f.includes('\x1b[2K')) shown = null;                  // the demo's own clean-up at the end
    s.write(f);
    if (/\x1b7/.test(f)) { if (/\x1b\[48;2/.test(f)) overlays++; else particles++; }
    braille += (f.match(/[\u2801-\u28ff]/g) || []).length;
    if (shown) assert.equal(s.text(2).slice(0, shown.length), shown, 'the input text is intact after every frame');
    assert.ok(!f.includes('\ufffd') && !/\?{2}/.test(f.replace(/\x1b\[\?25[lh]/g, '')), 'no unprintable glyphs');
  }
  assert.ok(particles > 30 && overlays > 5 && braille > 50, `particles ${particles}, overlays ${overlays}, braille ${braille}`);
  assert.equal(s.text(2).trim(), '', 'the demo line is clean at the end');
  assert.equal(res.offDrew, 0, 'a switched-off effect draws nothing');
  assert.deepEqual(res.saved, { off: ['type'], glyphs: 'dots' }, 'the settings file keeps the switches');
  assert.match(res.list, /\[x\] type/);
});

test('walkers: spring-damped speed - eases off, runs, eases in, stops at the target', () => {
  const f = Core.createField(200, 40);
  const w = { lane: {}, x: 2, y: 20, tx: 170, ty: 20, idle: 0, wait: 0, v: 0, acc: 0, rgb: [200, 100, 50] };
  const moved = [];
  for (let k = 0; k < 200 && (w.x !== w.tx || w.y !== w.ty); k++) { const x0 = w.x; f.walkSpring(w); moved.push(Math.abs(w.x - x0)); }
  assert.equal(w.x, w.tx, 'arrives');
  assert.ok(moved[0] <= 1, 'starts slow: ' + moved.slice(0, 3));
  assert.ok(Math.max(...moved) >= 3, 'runs when far: max ' + Math.max(...moved));
  assert.ok(moved[moved.length - 1] <= 2, 'slows near the end: ' + moved.slice(-3));
  f.walkSpring(w); assert.equal(w.v, 0, 'stops: no speed left at the target');
});

test('prompt limits and spring: short jumps leave no trail, the comet stays in the row, limits are kept', { skip: !hasPs && 'no Windows PowerShell here' }, () => {
  const ps = [
    "$env:VRG_FX_NOBIND = '1'; . '" + path.join(__dirname, 'vrg-prompt.ps1') + "'",
    "$w = New-Object System.Collections.ArrayList; $global:VrgFx.Out = { param($s) [void]$w.Add($s) }; $global:VrgFx.Sleep = $false",
    "$global:VrgFx.Settings = '" + path.join(os.tmpdir(), 'vrg-fx-limits-test.json') + "'",
    "$b = @{ ok = $true; text = 'git status --short'; cursor = 18; col = 22; row = 1; width = 40; endCol = 21 }",
    "$a = @{ ok = $true; text = 'git status --short'; cursor = 16; col = 20; row = 1; width = 40; endCol = 21 }",
    "$global:VrgFx.Fake = $a; Invoke-VrgFxTrail $b $a; 'short=' + $w.Count",
    "$a2 = @{ ok = $true; text = 'git status --short'; cursor = 0; col = 4; row = 1; width = 40; endCol = 21 }",
    "$global:VrgFx.Fake = $a2; $global:VrgFx.Rerender = { }; Invoke-VrgFxTrail $b $a2; 'long=' + $w.Count",
    "$n = $w.Count; Invoke-VrgFxTrail $b $a2; 'rest=' + ($w.Count - $n)",
    "$w.Clear(); Invoke-VrgFxComet $b; $cols = foreach ($s in $w) { [regex]::Matches($s, '\\x1b\\[2;(\\d+)H') | % { [int]$_.Groups[1].Value } }; 'maxcol=' + ($cols | Measure-Object -Maximum).Maximum",
    "vrgfx limit trailMin=7 | Out-Null; $global:VrgFx.Limits.trailMin = 4; Read-VrgFxSettings; 'trailMin=' + $global:VrgFx.Limits.trailMin",
  ].join('; ');
  const r = spawnSync('powershell.exe', ['-NoProfile', '-Command', ps], { encoding: 'utf8', timeout: 60000 });
  const o = r.stdout + r.stderr;
  assert.match(o, /short=0/, 'a 2-cell jump draws nothing\n' + o);
  assert.ok(+/long=(\d+)/.exec(o)[1] >= 3, 'an 18-cell jump draws its trail\n' + o);
  assert.match(o, /rest=0/, 'a second jump within restMs draws nothing\n' + o);
  assert.ok(+/maxcol=(\d+)/.exec(o)[1] <= 39, 'the comet stays inside the 40-column row\n' + o);
  assert.match(o, /trailMin=7/, 'vrgfx limit is saved and read back\n' + o);
});
