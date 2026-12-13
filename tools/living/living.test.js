// living.test.js - the living console's core: events light the field, silence starves it, sources get their own columns.
//   node --test tools/living/living.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Core = require('./core.js');
require('./chronicle.test.js');           // the devline chronicle (Birch, Dev Night 2026-12-13)
require('./growth.test.js');              // the day's tree (Birch, Dev Night 2026-12-13)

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
  assert.ok(Core.TOGGLES.length >= 15 && new Set(Core.TOGGLES.map((t) => t[0])).size === Core.TOGGLES.length, 'one key a switch: ' + Core.TOGGLES.length);
  for (const k of 'cvbqg') assert.ok(!Core.TOGGLES.some((t) => t[0] === k), 'key ' + k + ' stays the screen\'s own');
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
// Every PowerShell child runs through runPs: -ExecutionPolicy Bypass for that process only (never the machine or user
// policy) and without an inherited PSExecutionPolicyPreference, so the suite gives the same result on a PC left at the
// default policy as in a shell that has Bypass set.
const psEnv = Object.assign({}, process.env);
for (const k of Object.keys(psEnv)) if (k.toLowerCase() === 'psexecutionpolicypreference') delete psEnv[k];
const runPs = (args, timeout) => spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', ...args], { encoding: 'utf8', timeout: timeout || 60000, env: psEnv });
const hasPs = process.platform === 'win32' && runPs(['-Command', 'exit 0']).status === 0;
test('prompt tests are self-contained: every PowerShell child and the START C > P launcher run with -ExecutionPolicy Bypass', () => {
  const src = fs.readFileSync(__filename, 'utf8');
  assert.equal((src.match(/spawnSync\('powershell\.exe'/g) || []).length, 1, 'one spawn site: runPs');
  assert.ok(!Object.keys(psEnv).some((k) => /^psexecutionpolicypreference$/i.test(k)), 'no inherited policy variable');
  const tryCmd = fs.readFileSync(path.join(__dirname, 'prompt-try.cmd'), 'utf8');
  assert.match(tryCmd, /powershell\.exe [^\r\n]*-ExecutionPolicy Bypass -File "%HERE%vrg-prompt\.ps1"/, 'prompt-try.cmd: process scope Bypass');
  assert.ok(!/Set-ExecutionPolicy/i.test(tryCmd + fs.readFileSync(path.join(__dirname, 'vrg-prompt.ps1'), 'utf8')), 'no policy change anywhere');
});
test('prompt effects: never over the typed text, nothing left behind, switches kept (vrg-prompt.ps1)', { skip: !hasPs && 'no Windows PowerShell here' }, () => {
  const src = fs.readFileSync(path.join(__dirname, 'vrg-prompt.ps1'), 'utf8');
  assert.ok(!/[^\x00-\x7f]/.test(src), 'vrg-prompt.ps1 stays ASCII');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-prompt-'));
  const out = path.join(dir, 'frames.json');
  const r = runPs(['-File', path.join(__dirname, 'prompt-selftest.ps1'), '-Out', out, '-Settings', path.join(dir, 'fx.json')], 120000);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const res = JSON.parse(fs.readFileSync(out, 'utf8'));
  assert.equal(res.format, 'vrg-prompt-selftest');
  const s = require('./test-vtpaint.js').screen(80, 5);
  let shown = null, particles = 0, overlays = 0, braille = 0, rises = 0;
  for (const f of res.frames) {
    const m = /^\x1b\[3;1H\x1b\[0m(PS> [^\x1b]*)/.exec(f);
    if (m) shown = m[1];
    if (f.includes('\x1b[2K')) shown = null;                  // the demo's own clean-up at the end
    s.write(f);
    if (/\x1b7/.test(f)) { if (/\x1b\[48;2/.test(f)) overlays++; else particles++; }
    braille += (f.match(/[\u2801-\u28ff]/g) || []).length;
    if (shown) {
      const now = s.text(2).slice(0, shown.length);
      // the undo's rise draws dust where letters come back (and only there); every other frame leaves the text as it is
      const dust = /\x1b\[48;2/.test(f) && [...now].every((c, i) => c === shown[i] || /[\u2800-\u28ff.:* ]/.test(c));
      if (!dust) assert.equal(now, shown, 'the input text is intact after every frame');
      else rises++;
    }
    assert.ok(!f.includes('\ufffd') && !/\?{2}/.test(f.replace(/\x1b\[\?25[lh]/g, '')), 'no unprintable glyphs');
  }
  assert.ok(particles > 30 && overlays > 5 && braille > 50 && rises >= 4, `particles ${particles}, overlays ${overlays}, braille ${braille}, rises ${rises}`);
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
  const r = runPs(['-Command', ps]);
  const o = r.stdout + r.stderr;
  assert.match(o, /short=0/, 'a 2-cell jump draws nothing\n' + o);
  assert.ok(+/long=(\d+)/.exec(o)[1] >= 3, 'an 18-cell jump draws its trail\n' + o);
  assert.match(o, /rest=0/, 'a second jump within restMs draws nothing\n' + o);
  assert.ok(+/maxcol=(\d+)/.exec(o)[1] <= 39, 'the comet stays inside the 40-column row\n' + o);
  assert.match(o, /trailMin=7/, 'vrgfx limit is saved and read back\n' + o);
});

test('prompt inverse: an undo or a paste rises out of dust where the text came back; a replacement draws nothing', { skip: !hasPs && 'no Windows PowerShell here' }, () => {
  const ps = [
    "$env:VRG_FX_NOBIND = '1'; . '" + path.join(__dirname, 'vrg-prompt.ps1') + "'",
    "$w = New-Object System.Collections.ArrayList; $global:VrgFx.Out = { param($s) [void]$w.Add($s) }; $global:VrgFx.Sleep = $false; $global:VrgFx.Rerender = { [void]$w.Add('RERENDER') }",
    "$global:VrgFx.Settings = '" + path.join(os.tmpdir(), 'vrg-fx-inverse-test.json').replace(/'/g, "''") + "'",
    // a paste in the middle: 'git status' -> 'git --short status', cursor after the pasted '--short '
    "$b = @{ ok = $true; text = 'git status'; cursor = 4; col = 8; row = 1; width = 40; endCol = 13 }",
    "$a = @{ ok = $true; text = 'git --short status'; cursor = 12; col = 16; row = 1; width = 40; endCol = 21 }",
    "$global:VrgFx.Fake = $a; Invoke-VrgFxRejoin $b $a",
    "$cols = foreach ($s in $w) { [regex]::Matches($s, '\\x1b\\[2;(\\d+)H') | % { [int]$_.Groups[1].Value } }",
    "'mid=' + (($cols | Measure-Object -Minimum).Minimum) + '-' + (($cols | Measure-Object -Maximum).Maximum) + ' frames=' + $w.Count + ' last=' + $w[$w.Count - 1]",
    "$w.Clear(); $r = @{ ok = $true; text = 'git stash'; cursor = 9; col = 13; row = 1; width = 40; endCol = 12 }; $global:VrgFx.Fake = $r; Invoke-VrgFxRejoin $b $r; 'replace=' + $w.Count",
    "$w.Clear(); $c = @{ ok = $true; text = 'git'; cursor = 3; col = 7; row = 1; width = 40; endCol = 6 }; $b2 = @{ ok = $true; text = 'git status'; cursor = 10; col = 14; row = 1; width = 40; endCol = 13 }; $global:VrgFx.Fake = $c; Invoke-VrgFxRejoin $b2 $c; 'undoshrink=' + $w.Count",
    "$w.Clear(); vrgfx off undo | Out-Null; $global:VrgFx.Fake = $a; Invoke-VrgFxRejoin $b $a; 'off=' + $w.Count",
  ].join('; ');
  const r = runPs(['-Command', ps]);
  const o = r.stdout + r.stderr;
  const m = /mid=(\d+)-(\d+) frames=(\d+) last=(\S+)/.exec(o);
  assert.ok(m, o);
  assert.deepEqual([+m[1], +m[2]], [9, 15], 'only the pasted --short cells (columns 9-15; the space is skipped)\n' + o);
  assert.ok(+m[3] >= 7 && m[4] === 'RERENDER', 'frames, then PSReadLine draws the line again\n' + o);
  assert.match(o, /replace=0/, 'a replaced word is not one inserted span: nothing\n' + o);
  assert.ok(+/undoshrink=(\d+)/.exec(o)[1] > 0, 'an undo that takes text off the end falls to dust\n' + o);
  assert.match(o, /off=0/, 'switched off: nothing\n' + o);
});

test('ripples: an event sends a ring out that grows, fades and goes; a commit rings wider than an edit; off means none', () => {
  const f = Core.createField(120, 60, rng(4));
  const lane = { last: 1, hue: 200 };
  for (let k = 0; k < 3; k++) f.step();
  f.inject(lane, 'commit', 'a.js');
  const ring = () => { let n = 0, far = 0; const [p] = f.ripples(); for (let i = 0; i < f.W * f.H; i++) if (f.rippleAt(i) > 0.01) { n++; if (p) far = Math.max(far, Math.hypot(i % f.W - p.x, ((i / f.W) | 0) - p.y)); } return [n, far]; };
  f.step(); const [n1, r1] = ring();
  for (let k = 0; k < 9; k++) f.step();
  const [n10, r10] = ring();
  assert.ok(n1 > 0 && n10 > n1 && r10 > r1 + 5, `the ring grows: ${n1}/${r1.toFixed(1)} -> ${n10}/${r10.toFixed(1)}`);
  let commit = r10; for (let k = 0; k < 40; k++) { f.step(); commit = Math.max(commit, ring()[1]); }
  assert.strictEqual(f.ripples().length, 0, 'and goes');
  assert.strictEqual(ring()[0], 0, 'leaving nothing behind');
  f.inject(lane, 'edit', 'b.js');
  let edit = 0; for (let k = 0; k < 40; k++) { f.step(); edit = Math.max(edit, ring()[1]); }
  assert.ok(edit < commit * 0.6, 'an edit rings smaller than a commit: ' + edit.toFixed(1) + ' / ' + commit.toFixed(1));
  f.inject(lane, 'commit', 'a.js'); f.step(); f.step();
  f.setFeature('ripples', false);
  assert.strictEqual(f.ripples().length, 0); assert.strictEqual(ring()[0], 0, 'off: gone at once');
  f.inject(lane, 'commit', 'a.js'); f.step();
  assert.strictEqual(f.ripples().length, 0, 'off: no new rings');
});

test('record and replay: a recording opens with its format, starts with a full picture, plays back what was shown', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-rec-'));
  const file = path.join(dir, 'night.rec.gz');
  const args = [path.join(__dirname, 'living.js'), '--frames', '40', '--cols', '60', '--rows', '20', '--replay', '00:00', '--speed', '600', '--no-map', '--record', file];
  const r = spawnSync(process.execPath, args, { encoding: 'utf8', timeout: 120000 });
  assert.equal(r.status, 0, r.stderr);
  const raw = require('node:zlib').gunzipSync(fs.readFileSync(file)).toString('utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  assert.equal(raw[0].format, 'vrg-living-rec'); assert.equal(raw[0].version, 2, 'version 2: grow lines for the tree of the day');
  assert.deepEqual([raw[0].cols, raw[0].rows], [60, 20]);
  assert.deepEqual(raw[1].size, [60, 20], 'a size line before the first frame');
  const frames = raw.slice(2).filter((l) => l.d);
  assert.equal(frames.length, 40, 'a line a frame');
  const metas = raw.filter((l) => l.x && l.x.meta);
  assert.ok(metas.length >= 2 && metas[0].x.meta.now > 0, 'the phone stream\'s clock every 3 s: ' + metas.length);
  assert.ok(raw.some((l) => l.x && 'ol' in l.x), 'and its outline');
  assert.ok(frames.every((f, k) => k === 0 || f.t > frames[k - 1].t), 'time runs forward');
  // the first frame alone paints the whole picture (12 rows x 60 half-blocks), and the footer below it
  const s1 = require('./test-vtpaint.js').screen(60, 20); s1.write(frames[0].d);
  for (let y = 0; y < 12; y++) assert.equal(s1.text(y), '▀'.repeat(60), 'row ' + y + ' painted by the first frame');
  // played back piped, the console writes exactly what was recorded
  const p = spawnSync(process.execPath, [path.join(__dirname, 'living.js'), '--play', file], { encoding: 'utf8', timeout: 60000 });
  assert.equal(p.status, 0, p.stderr);
  assert.equal(p.stdout, frames.map((f) => f.d).join(''));
  // a file of another format is refused
  const bad = path.join(dir, 'bad.json'); fs.writeFileSync(bad, JSON.stringify({ format: 'vrg-prompt-fx', version: 1 }) + '\n');
  const b = spawnSync(process.execPath, [path.join(__dirname, 'living.js'), '--play', bad], { encoding: 'utf8', timeout: 60000 });
  assert.equal(b.status, 1); assert.match(b.stderr, /not a living-console recording/);
});

test('replay on the phone: --play --serve streams the recorded phone lines in order, as a replay, at the play speed', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-recphone-'));
  const file = path.join(dir, 'p.rec');
  const L = (o) => JSON.stringify(o);
  fs.writeFileSync(file, [
    L({ format: 'vrg-living-rec', version: 1, cols: 40, rows: 12, fps: 10, braille: false, t0: 1e12, started: 'x' }),
    L({ t: 0, size: [40, 12] }),
    L({ t: 0, x: { meta: { now: 1e12, speed: 1, replay: false, lanes: [{ l: 'a', label: 'A', last: 1e12, kind: 'edit' }] } } }),
    L({ t: 0, x: { ol: null } }),
    L({ t: 100, x: { ev: { t: 1e12 + 100, k: 'edit', s: 7, l: 'a' } } }), L({ t: 100, s: 1e12 + 100, d: 'x' }),
    L({ t: 400, x: { ev: { t: 1e12 + 400, k: 'commit', s: 8, l: 'a' } } }), L({ t: 400, s: 1e12 + 400, d: 'y' }),
  ].join('\n') + '\n');
  const port = 18900 + Math.floor(Math.random() * 90);
  const { spawn } = require('node:child_process');
  const p = spawn(process.execPath, [path.join(__dirname, 'living.js'), '--play', file, '--serve', String(port), '--headless', '--token', 'tk', '--speed', '2', '--bind', '127.0.0.1'], { env: Object.assign({}, process.env, { VRG_LIVE_REPLAY_FILE: path.join(dir, 'replay-now.json') }) });
  let err = ''; p.stderr.on('data', (d) => { err += d; });
  try {
    for (let i = 0; i < 100 && !/phone stream on/.test(err); i++) await new Promise((r) => setTimeout(r, 50));
    assert.match(err, /phone stream on/);
    const got = await new Promise((resolve, reject) => {
      const out = [];
      require('node:http').get('http://127.0.0.1:' + port + '/events?k=tk', (res) => {
        let buf = '';
        res.on('data', (c) => { buf += c; let i; while ((i = buf.indexOf('\n\n')) >= 0) { const m = /^data: (.*)$/m.exec(buf.slice(0, i)); buf = buf.slice(i + 2); if (m) out.push(JSON.parse(m[1])); } });
        setTimeout(() => { res.destroy(); resolve(out); }, 1500);
      }).on('error', reject);
    });
    const evs = got.filter((m) => m.ev || m.warm).flatMap((m) => m.ev ? [m.ev] : m.warm).map((e) => e.k);
    assert.deepEqual(evs, ['edit', 'commit'], 'both events, in order (warm or live): ' + JSON.stringify(got));
    const metas = got.filter((m) => m.meta);
    assert.ok(metas.length && metas.every((m) => m.meta.replay === true), 'marked as a replay');
    const last = metas[metas.length - 1].meta;
    assert.ok(last.paused && last.speed === 0, 'paused at the end: ' + JSON.stringify(last));
    assert.ok(metas.some((m) => m.meta.speed === 2), 'the play speed times the recorded one');
    assert.ok(metas[metas.length - 1].meta.lanes[0].label === 'A', 'the lanes travel');
    const no = await new Promise((resolve) => require('node:http').get('http://127.0.0.1:' + port + '/events', (res) => { resolve(res.statusCode); res.destroy(); }));
    assert.equal(no, 403, 'still needs the token');
    const band = JSON.parse(fs.readFileSync(path.join(dir, 'replay-now.json'), 'utf8'));
    assert.equal(band.format, 'vrg-living-replay-now');
    assert.deepEqual(band.events.map((e) => e[1]), ['edit', 'commit'], 'the status bands get the events');
    assert.ok(band.ended && band.pid === p.pid, 'ended, and whose');
  } finally { p.kill(); }
  if (process.platform !== 'win32') { await new Promise((r) => setTimeout(r, 300)); assert.ok(!fs.existsSync(path.join(dir, 'replay-now.json')), 'gone when the player stops'); }
});

// ---- LIVING-CODE: code as the seed (seed.js) ----
const Seed = require('./seed.js');
const FILE = Array.from({ length: 40 }, (_, n) => n === 19 ? '  const edited = here(42);' : '  line' + n + ' = value(' + n + ');').join('\n');
const settledText = (sd) => Array.from({ length: sd.h }, (_, y) => sd.textAt(y));
test('seed: an edit dissolves only the edited function, regrows from the edited line, settles back to the text', () => {
  const sd = Seed.createSeed(rng(11));
  sd.set({ text: FILE, line: 20, seq: null }, 30, 12);
  const clean = settledText(sd);
  assert.ok(!sd.busy() && clean.some((l) => l.startsWith('const edited = here(42);')), 'first shown settled, common indent cut: ' + clean[6]);
  sd.set({ text: FILE, line: 20, seq: 1, span: [18, 22] }, 30, 12);
  const c = sd.cells(), r0 = 18 - 1 - sd.top, r1 = 22 - 1 - sd.top;
  assert.ok(sd.busy() && c.editRow === 20 - 1 - sd.top, 'busy, the edited line in the window');
  const settledAt = new Array(sd.h).fill(-1);
  let dust = false;
  for (let k = 0; k < Seed.MAX_STEPS && sd.busy(); k++) {
    sd.step();
    for (let y = 0; y < sd.h; y++) {
      const t = sd.textAt(y);
      if (y < r0 || y > r1) assert.equal(t, clean[y], 'outside the function nothing moves (row ' + y + ')');
      else { if (t !== clean[y]) { settledAt[y] = -1; if (/[.:*]/.test(t) && t.trim() !== clean[y].trim()) dust = true; } else if (settledAt[y] < 0) settledAt[y] = k; }
    }
  }
  assert.ok(!sd.busy(), 'it settles');
  assert.deepEqual(settledText(sd), clean, 'back to the readable text');
  assert.ok(dust, 'it went through dust');
  const er = c.editRow, far = settledAt[r0] > settledAt[r1] ? r0 : r1;
  assert.ok(settledAt[er] >= 0 && settledAt[er] < settledAt[far], 'the edited line settles before the far edge: ' + settledAt.join(','));
});

test('seed: three renderings (text, half-block, braille); ASCII keeps to ASCII; a resize is no edit', () => {
  const sd = Seed.createSeed(rng(12));
  sd.set({ text: FILE.replace('here', 'h\u00e9re'), line: 20, seq: null }, 8, 8);
  const t = Seed.render(sd, 'text', 8, 8, null, true);
  assert.equal(t.length, 64);
  assert.ok(t.every(([ch]) => ch.charCodeAt(0) < 127), 'ascii only');
  sd.set({ text: FILE, line: 20, seq: null }, 8, 16);
  assert.ok(!sd.busy(), 'a new size redraws settled');
  const h = Seed.render(sd, 'half', 8, 8, null, false);
  assert.ok(h.every(([ch]) => ch === '\u2580') && h.some(([, fg, bg]) => fg.join() !== bg.join()), 'half-blocks, two lines a glyph');
  sd.set({ text: FILE, line: 20, seq: null }, 16, 32);
  const b = Seed.render(sd, 'braille', 8, 8, null, false);
  assert.ok(b.some(([ch]) => ch.charCodeAt(0) > 0x2800 && ch.charCodeAt(0) <= 0x28ff), 'braille dots');
  assert.deepEqual(Seed.SCALE.braille, [2, 4]);
});

test('seed: the focus hands the edit to the seed; the phone gets no text', () => {
  const tmp = path.join(os.tmpdir(), 'living-seed-test.js');
  fs.writeFileSync(tmp, SRC);
  const fo = Outline.createFocus();
  const lane = { hue: 40 };
  for (const t of [0, 1000, 2000]) fo.note({ t, kind: 'edit', where: tmp, lane, needle: 'const marker = 42;' }, null);
  const st = fo.state(2000);
  assert.equal(st.text, SRC);
  assert.deepEqual([st.edit.line, st.edit.span], [11, [10, 13]], 'the edited line and its row');
  const seq = st.edit.seq;
  fo.note({ t: 3000, kind: 'edit', where: tmp, lane, needle: 'return 2;' }, null);
  assert.ok(fo.state(3000).edit.seq > seq, 'each edit a new seq');
  const src = fs.readFileSync(path.join(__dirname, 'living.js'), 'utf8');
  const olMsg = /function olMsg\(\) \{[\s\S]*?\n\}/.exec(src)[0];
  assert.ok(!/\.text\b|\.edit\b|seed/.test(olMsg), 'the phone outline message carries no text');
  assert.ok(!/seed\.js/.test(fs.readFileSync(path.join(__dirname, 'phone.html'), 'utf8')), 'the phone never loads the seed');
  assert.ok(Core.TOGGLES.some((x) => x[0] === 'k' && x[1] === 'seed'), 'switch k');
});

// ---- Cedar batch 1: braces in strings, comments, regex and template literals do not count ----
const TRICKY = [
  "'use strict';",                                            // 1
  'function tidy(s) {',                                       // 2
  "  const a = s.replace(/\\{+/g, '{').replace(/[}{]/g, \"{\");",  // 3  regex with { and }, strings with {
  '  // a stray { in a comment',                              // 4
  '  /* and { in a block',                                    // 5
  '     comment { */',                                        // 6
  '  return a / 2 / 1;',                                      // 7  division, not a regex
  '}',                                                        // 8
  'function tpl(x) {',                                        // 9
  '  return `{ ${x ? `{${x}` : "{"} {`;',                     // 10 template text with {, a nested template in ${}
  '}',                                                        // 11
  ...Array.from({ length: 12 }, (_, n) => 'const pad' + n + ' = ' + n + ';'),  // 12-23
  'function last() {',                                        // 24
  '  return 1;',                                              // 25
  '}',                                                        // 26
].join('\n');
test('outline: braces inside regex literals, strings, comments and templates do not stretch a function', () => {
  const ol = Outline.outlineOf(TRICKY, 'x.js');
  const at = (name) => { const r = ol.rows.find((x) => x.name === name); return [r.line, r.end]; };
  assert.deepEqual(at('tidy'), [2, 8], 'tidy ends on its own brace');
  assert.deepEqual(at('tpl'), [9, 11], 'tpl ends on its own brace');
  assert.deepEqual(at('last'), [24, 26]);
  const sc = Outline.braceScanner('js');
  assert.deepEqual(sc('x = a / b; if (y) {'), { opens: 1, closes: 0 }, 'a division is no regex');
  assert.deepEqual(Outline.braceScanner('ps1')("  $h = @{ a = '{' } # }"), { opens: 1, closes: 1 }, 'PowerShell: strings and # comments');
  const ps = Outline.outlineOf(['function A {', "  $x = @'", '  { {', "'@", '}', 'function B { 1 }'].join('\n'), 'x.ps1');
  assert.deepEqual(ps.rows.map((r) => [r.name, r.line, r.end]), [['A', 1, 5], ['B', 6, 6]], 'here-strings are text');
  const c = Outline.outlineOf(['void f(void) {', "  char k = '{';", '  puts("}{");', '}', 'int g(int a) {', '  return a;', '}'].join('\n'), 'x.c');
  assert.deepEqual(c.rows.map((r) => [r.name, r.line, r.end]), [['f', 1, 4], ['g', 5, 7]], 'C: char and string literals');
});

test('seed: an edit in a function with a regex brace dissolves only that function, not the window', () => {
  const tmp = path.join(os.tmpdir(), 'living-seed-regex-test.js');
  fs.writeFileSync(tmp, TRICKY);
  const fo = Outline.createFocus();
  const lane = { hue: 200 };
  for (const t of [0, 1000, 2000]) fo.note({ t, kind: 'edit', where: tmp, lane, needle: 'return a / 2 / 1;' }, null);
  const st = fo.state(2000);
  assert.deepEqual([st.edit.line, st.edit.span], [7, [2, 8]], 'the edit and its function only');
  const sd = Seed.createSeed(rng(21));
  sd.set({ text: st.text, line: st.edit.line, seq: null }, 40, 24);
  const clean = settledText(sd);
  sd.set({ text: st.text, line: st.edit.line, seq: st.edit.seq, span: st.edit.span }, 40, 24);
  const r0 = 2 - 1 - sd.top, r1 = 8 - 1 - sd.top, moved = new Set();
  for (let k = 0; k < Seed.MAX_STEPS && sd.busy(); k++) {
    sd.step();
    for (let y = 0; y < sd.h; y++) if (sd.textAt(y) !== clean[y]) moved.add(y);
  }
  assert.ok(moved.size > 0 && [...moved].every((y) => y >= r0 && y <= r1), 'only rows ' + r0 + '..' + r1 + ' moved: ' + [...moved]);
  assert.ok(sd.h - (r1 - r0 + 1) >= 10, 'most of the window stayed still');
  assert.deepEqual(settledText(sd), clean);
});

// ---- LIVING-CODE: the effect pass (core.js f.play / f.frame) ----
test('effects: par, seq and delay compile into leaves with start frames', () => {
  const A = { fx: 'glow', life: 5 }, B = { fx: 'fade', life: 4 };
  let out = []; assert.equal(Core.fxCompile({ seq: [A, { delay: 3 }, B] }, 0, out), 12);
  assert.deepEqual(out.map((l) => [l.fx, l.at, l.len]), [['glow', 0, 5], ['fade', 8, 4]]);
  out = []; assert.equal(Core.fxCompile({ par: [A, { seq: [{ delay: 2 }, B] }] }, 10, out), 16, 'par ends with its longest');
  assert.deepEqual(out.map((l) => l.at), [10, 12]);
  out = []; assert.equal(Core.fxCompile([A, B], 0, out), 9, 'a plain list is a sequence');
  out = []; Core.fxCompile({ fx: 'ring', delay: 4, life: 2 }, 1, out); assert.equal(out[0].at, 5, 'a leaf may wait first');
});

test('effects: each spatial pattern decides when a cell starts', () => {
  const starts = (spec) => {
    const f = Core.createField(41, 41, rng(13));
    f.play(Object.assign({ fx: 'fade', speed: 1, dur: 1, reach: 12, amp: 1 }, spec), 20, 20);
    const first = new Map();
    for (let t = 1; t < 120 && f.runs().length; t++) { f.step(); for (const i of f.fxLit()) if (!first.has(i)) first.set(i, t); }
    return (x, y) => first.get(y * 41 + x);
  };
  const r = starts({ pattern: 'radial' });
  assert.ok(r(20, 20) < r(25, 20) && r(25, 20) < r(30, 20) && Math.abs(r(30, 20) - r(20, 30)) <= 1, 'radial: by distance, the same all round');
  const d = starts({ pattern: 'diagonal' });
  assert.ok(d(10, 10) < d(15, 15) && d(15, 15) < d(30, 30) && Math.abs(d(10, 30) - d(30, 10)) <= 1, 'diagonal: top-left first, along the anti-diagonal together');
  const w = starts({ pattern: 'wave', angle: 0, wobble: 0 });
  assert.ok(w(10, 20) < w(20, 20) && w(20, 20) < w(30, 20) && w(15, 12) === w(15, 28), 'wave at 0 degrees: left to right, a straight front without wobble');
  const wd = starts({ pattern: 'wave', angle: 90, wobble: 0 });
  assert.ok(wd(20, 10) < wd(20, 30), 'wave at 90 degrees: top to bottom');
  const s = starts({ pattern: 'spiral', pitch: 12 });
  const ring = [[28, 20], [20, 28], [12, 20], [20, 12]].map(([x, y]) => s(x, y));    // angle 0, 90, 180, -90 at radius 8
  assert.ok(ring[3] < ring[0] && ring[0] < ring[1] && ring[1] < ring[2], 'spiral: on one radius the start winds round: ' + ring);
  assert.ok(s(24, 20) < s(32, 20), 'and goes out');
});

test('effects: frame() is the cells plus one pass over the lit ones, the same as colorAt; switch e', () => {
  const f = Core.createField(60, 40, rng(14));
  f.setMap(MapLib.hydrate(JSON.parse(JSON.stringify(MAP))));
  const lane = { last: 1, hue: 100 };
  f.setFeature('ripples', false);
  f.inject(lane, 'commit', { i: 0, u: 0.3, v: 0.5 });
  assert.deepEqual(f.runs().map((r) => r.tag), ['commit'], 'only the patterned effect with ripples off');
  for (let k = 0; k < 10; k++) f.step();
  assert.ok(f.fxLit().length > 3, 'the spiral lights cells: ' + f.fxLit().length);
  const buf = f.frame();
  let same = 0, diff = 0;
  for (let i = 0; i < f.W * f.H; i++) { const c = f.colorAt(i); if (c[0] === buf[i * 3] && c[1] === buf[i * 3 + 1] && c[2] === buf[i * 3 + 2]) same++; else diff++; }
  assert.equal(diff, 0, 'frame() and colorAt agree on every cell');
  const rgba = new Uint8ClampedArray(f.W * f.H * 4); f.paint(rgba);
  assert.equal(rgba[3], 255); assert.equal(rgba[f.fxLit()[0] * 4], buf[f.fxLit()[0] * 3], 'the phone paints the same pass');
  f.setFeature('effects', false);
  assert.equal(f.runs().length, 0); assert.equal(f.fxLit().length, 0, 'off: gone at once');
  f.inject(lane, 'fail', { i: 0, u: 0.5, v: 0.5 }); assert.equal(f.runs().length, 0, 'off: none new');
  f.setFeature('effects', true); f.setFeature('ripples', true);
  f.inject(lane, 'fail', { i: 0, u: 0.5, v: 0.5 });
  assert.deepEqual(f.runs().map((r) => r.tag).sort(), ['fail', 'ripple']);
  const len = Math.max(...f.runs().map((r) => r.len));
  for (let k = 0; k <= len; k++) f.step();
  assert.equal(f.runs().length, 0, 'every run ends');
  assert.ok(Core.TOGGLES.some((x) => x[0] === 'e' && x[1] === 'effects' && x[3] === 'field'), 'switch e, a field switch (the phone gets it)');
});

// ---- LIVING-CODE: combos and chains ----
test('combo: a streak per source that builds, halves without events, and bursts in a chain of completion events', () => {
  const f = Core.createField(80, 50, rng(15));
  const a = { last: 1, hue: 10 }, b = { last: 2, hue: 200 };
  const done = []; f.onFxDone((r) => done.push(r));
  const played = []; const play = f.play; f.play = (...x) => { played.push(x[3]); return play(...x); };
  for (let k = 0; k < 12; k++) f.inject(a, 'read', 4242);
  f.inject(b, 'read', 99);
  assert.ok(f.combo(a) >= 11.9 && f.combo(b) === 0, 'per source: ' + f.combo(a) + ' / ' + f.combo(b));
  assert.equal(played.filter((t) => t === 'combo').length, 2, 'bursts at 5 and 10');
  for (let k = 0; k < Core.COMBO.half; k++) f.step();
  assert.ok(Math.abs(f.combo(a) - 6) < 0.2, 'halved after ' + Core.COMBO.half + ' quiet frames: ' + f.combo(a));
  for (let k = 0; k < 400 && f.runs().length; k++) f.step();
  const chain = done.filter((r) => r.tag === 'combo');
  assert.ok(chain.some((r) => r.depth === 3), 'the level-2 burst ran fade > spiral > wave > ring: ' + chain.map((r) => r.depth));
  assert.ok(chain.filter((r) => r.depth > 0).every((r) => r.chain), 'each next one started by a completion');
  assert.equal(f.runs().length, 0, 'and the chain ends');
});

test('combo limits: at most maxConcurrent effects of a source at once, every Nth in a fast streak; switch m', () => {
  const f = Core.createField(80, 50, rng(16));
  const a = { last: 1, hue: 10 };
  for (let k = 0; k < 20; k++) f.inject(a, 'commit', 4242);
  const mine = f.runs().filter((r) => r.lane === a && (r.tag === 'ripple' || r.tag === 'commit')).length;
  assert.ok(mine <= Core.COMBO.maxConcurrent, 'maxConcurrent: ' + mine);
  const g = Core.createField(80, 50, rng(17));
  const c = { last: 1, hue: 50 }; let rip = 0;
  const play = g.play; g.play = (...x) => { if (x[3] === 'ripple') rip++; return play(...x); };
  for (let k = 0; k < 40; k++) { g.inject(c, 'read', 777); for (let j = 0; j < 3; j++) g.step(); }
  assert.ok(rip >= 15 && rip <= 30, 'a fast streak plays every 2nd ripple: ' + rip + ' of 40');
  g.setFeature('combo', false);
  assert.equal(g.runs().filter((r) => r.tag === 'combo').length, 0, 'off: the bursts go at once');
  const before = rip; let bursts = 0; g.play = (...x) => { if (x[3] === 'combo') bursts++; return play(...x); };
  for (let k = 0; k < 30; k++) g.inject(c, 'read', 777);
  assert.equal(bursts, 0, 'off: no bursts'); assert.ok(g.combo(c) > 10, 'the streak still counts (the limits need it)');
  assert.ok(Core.TOGGLES.some((x) => x[0] === 'm' && x[1] === 'combo') && before > 0);
});

test('prompt combo: the streak builds with fast keys, bursts at 10 / 20 / 40 inside maxParts, everyNth, switch combo', { skip: !hasPs && 'no Windows PowerShell here' }, () => {
  const ps = [
    "$env:VRG_FX_NOBIND = '1'; . '" + path.join(__dirname, 'vrg-prompt.ps1') + "'",
    "$w = New-Object System.Collections.ArrayList; $global:VrgFx.Out = { param($s) [void]$w.Add($s) }; $global:VrgFx.Sleep = $false",
    "$global:VrgFx.Settings = '" + path.join(os.tmpdir(), 'vrg-fx-combo-test.json').replace(/'/g, "''") + "'",
    "$global:VrgFx.Fake = @{ text = 'abc'; cursor = 3; col = 7; row = 2; width = 80 }",
    "$global:VrgFx.Limits.fastMs = 10; $mx = 0; for ($i = 0; $i -lt 60; $i++) { Invoke-VrgFxType -Dt 80; $mx = [Math]::Max($mx, $global:VrgFx.Parts.Count) }",
    "'combo=' + [int]$global:VrgFx.Combo + ' bursts=' + $global:VrgFx.Bursts + ' maxparts=' + $mx",
    "Invoke-VrgFxType -Dt 60000; 'reset=' + [Math]::Round($global:VrgFx.Combo, 2)",
    "$global:VrgFx.Limits.fastMs = 100; $global:VrgFx.Limits.everyNth = 3; $global:VrgFx.KeyN = 0; $w.Clear(); for ($i = 0; $i -lt 9; $i++) { Invoke-VrgFxType -Dt 50 }; 'nth=' + $w.Count",
    "$global:VrgFx.Limits.fastMs = 10; vrgfx off combo | Out-Null; $global:VrgFx.Combo = 0; $b0 = $global:VrgFx.Bursts; for ($i = 0; $i -lt 30; $i++) { Invoke-VrgFxType -Dt 80 }; 'off=' + ($global:VrgFx.Bursts - $b0) + ' parts=' + $global:VrgFx.Parts.Count",
  ].join('; ');
  const r = runPs(['-Command', ps]);
  const o = r.stdout + r.stderr;
  const m = /combo=(\d+) bursts=(\d+) maxparts=(\d+)/.exec(o); assert.ok(m, o);
  assert.ok(+m[1] >= 20 && +m[2] === 2 && +m[3] <= 80, 'streak, bursts at 10 and 20, inside maxParts\n' + o);
  assert.match(o, /reset=1(\s|$)/, 'a long pause: the streak starts over\n' + o);
  assert.match(o, /nth=3\b/, 'fast keys: every 3rd draws\n' + o);
  const off = /off=(\d+) parts=(\d+)/.exec(o); assert.ok(off && +off[1] === 0 && +off[2] <= 14, 'off: no bursts, two sparks a key\n' + o);
  assert.ok(!/[^\x00-\x7f]/.test(fs.readFileSync(path.join(__dirname, 'vrg-prompt.ps1'), 'utf8')), 'still ASCII');
});
