// terminals.test.js - the terminal family (launcher/terminals) stays in one piece:
//   types.json <-> the Kokpit templates (PromptHarness/catalog.js) <-> the icons <-> the desktop group in vrg-menu.json <-> band.js.
//   node --test launcher/test/terminals.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const REPO = path.resolve(__dirname, '..', '..');
const DIR = path.join(REPO, 'launcher', 'terminals');
const R = JSON.parse(fs.readFileSync(path.join(DIR, 'types.json'), 'utf8'));
const COLORS = ['red', 'blue', 'green', 'yellow', 'purple', 'orange', 'pink', 'cyan'];   // what /color accepts

test('types.json: format, ids, colours, exactly one admin', () => {
  assert.strictEqual(R.format, 'vrg-terminal-types'); assert.strictEqual(R.version, 1);
  const ids = R.types.map(t => t.id);
  assert.strictEqual(new Set(ids).size, ids.length, 'duplicate type id');
  assert.deepStrictEqual(R.types.filter(t => t.admin).map(t => t.id), ['master'], 'Master is the only elevated type');
  for (const t of R.types) {
    assert.ok(COLORS.includes(t.color), t.id + ': /color does not know ' + t.color);
    assert.match(t.hex, /^#[0-9a-f]{6}$/i, t.id + ': hex');
    assert.strictEqual(new Set(R.types.map(x => x.color)).size, R.types.length, 'two types share a /color');
  }
});

test('every non-admin type is fenced: deny list, no bypass, no elevation', () => {
  const deny = R.denyAll.join(' ');
  for (const w of ['RunAs', 'schtasks', 'reg add', 'git push --force', 'main']) assert.ok(deny.includes(w), 'denyAll misses ' + w);
  for (const t of R.types.filter(x => !x.admin)) {
    assert.ok(t.claude, t.id + ': no claude block');
    assert.notStrictEqual(t.claude.permissionMode, 'bypassPermissions', t.id + ' must not bypass');
  }
  const night = R.types.find(t => t.id === 'night');
  assert.strictEqual(night.claude.permissionMode, 'plan');
  for (const w of ['Edit', 'Write']) assert.ok(night.claude.deny.includes(w), 'night must deny ' + w);
  const ps = fs.readFileSync(path.join(DIR, 'vrg-term.ps1'), 'utf8');
  assert.match(ps, /never runs as Administrator/, 'vrg-term.ps1 refuses an elevated token');
  assert.match(ps, /disableBypassPermissionsMode/, 'vrg-term.ps1 disables bypass mode');
  assert.ok(!/[^\x00-\x7f]/.test(ps), 'vrg-term.ps1 must stay ASCII (PowerShell 5.1)');
  assert.ok(!/[^\x00-\x7f]/.test(fs.readFileSync(path.join(DIR, 'master-hook.ps1'), 'utf8')), 'master-hook.ps1 must stay ASCII');
});

test('each type has its Kokpit template, conflict-free', () => {
  const C = require(path.join(REPO, 'PromptHarness', 'catalog.js'));
  const E = require(path.join(REPO, 'PromptHarness', 'engine.js'))(C);
  for (const t of R.types) {
    const p = C.PRESETS.find(x => x.id === t.preset);
    assert.ok(p, t.id + ': template ' + t.preset + ' missing');
    assert.strictEqual(p.term, t.id); assert.strictEqual(p.color.toLowerCase(), t.hex.toLowerCase(), t.id + ': template colour');
    const ch = E.check(E.clean(p.pick));
    assert.deepStrictEqual(ch.warnings, [], t.id + ': template conflicts');
    assert.deepStrictEqual(ch.added, [], t.id + ': template pulls in extra switches');
  }
});

test('each type has an icon (ICO with a 256 PNG) and a desktop shortcut', () => {
  const M = JSON.parse(fs.readFileSync(path.join(REPO, 'launcher', 'vrg-menu.json'), 'utf8'));
  const g = M.desktop.groups.find(x => x.folder === 'Terminálok');
  assert.ok(g, 'desktop group Terminálok missing');
  for (const t of R.types) {
    const ico = fs.readFileSync(path.join(DIR, 'icons', t.id + '.ico'));
    assert.strictEqual(ico.readUInt16LE(2), 1, t.id + '.ico is not an icon'); assert.ok(ico.readUInt16LE(4) >= 5, t.id + '.ico sizes');
    const it = g.items.find(i => (i.icon || '').endsWith('\\' + t.id + '.ico'));
    assert.ok(it, t.id + ': no shortcut in Terminálok');
    assert.strictEqual(!!it.admin, !!t.admin, t.id + ': only the Master shortcut runs as administrator');
    if (!t.admin) assert.deepStrictEqual(it.args.slice(-2), ['-Type', t.id]);
  }
});

test('band.js: a coloured band on top, plain without colour', () => {
  const { bandLine } = require(path.join(DIR, 'band.js'));
  const dev = R.types.find(t => t.id === 'dev');
  assert.match(bandLine(dev, 'wt/x', true), /\x1b\[48;2;70;224;122m/);
  assert.strictEqual(bandLine(dev, 'wt/x', false), '■ VRG DEV · wt/x');
});

test('living strip: fuel lands in its 20 s column, a silent session is cold on the right', () => {
  const os = require('os');
  const { strip, SLICE } = require(path.join(REPO, 'tools', 'living', 'strip.js'));
  const now = Date.parse('2026-12-10T01:00:00Z');
  const line = (t, c) => JSON.stringify({ type: 'assistant', timestamp: new Date(t).toISOString(), message: { content: c } });
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-strip-')), 't.jsonl');
  const edit = [{ type: 'tool_use', name: 'Edit', input: { file_path: 'a.js' } }];
  // busy 2 minutes ago, nothing since: hot in the middle, dark at the right end
  fs.writeFileSync(f, [line(now - 6 * SLICE + 1000, edit), line(now - 6 * SLICE + 2000, edit), 'torn {'].join('\n') + '\n');
  const s = strip(f, { cols: 10, ansi: false, now, rand: () => 0, others: 0 });
  assert.strictEqual(s.slice(0, 10).trim().length > 0, true, 'the busy slice burns');
  assert.strictEqual(s[9], ' ', 'the newest column is cold');
  assert.match(s, / 2m$/, 'the age of the last event');
  assert.match(strip('', { cols: 4, ansi: false, now, others: 2 }), /^ {4} - \+2$/, 'no transcript: dark strip, other sessions counted');
  assert.match(strip(f, { cols: 4, ansi: true, now, rand: () => 0, others: 0 }), /\x1b\[48;2;\d+;\d+;\d+m▀/);
});

test('living strip in a replay: the recording\'s events on its own clock, with a play sign; a stopped player is ignored', () => {
  const os = require('os');
  const { strip, replayNow, SLICE } = require(path.join(REPO, 'tools', 'living', 'strip.js'));
  const t0 = Date.parse('2026-12-10T02:50:00Z');
  const rp = { format: 'vrg-living-replay-now', version: 1, now: t0, speed: 240, paused: false, ended: false, written: 1000,
    events: [[t0 - 3 * SLICE + 10, 'commit'], [t0 - 3 * SLICE + 20, 'edit'], [t0 - 99 * SLICE, 'edit'], [t0 + 5000, 'edit']] };
  const s = strip('', { cols: 6, ansi: false, rand: () => 0, replay: rp });
  assert.ok(s[3] !== ' ' && s[5] === ' ', 'the commit 1 min before the replay clock burns, the right end is cold: [' + s + ']');
  assert.match(s, new RegExp('^.{6} > x240 ' + new Date(t0).toTimeString().slice(0, 5) + ' (60s|1m)$'), 'play sign, speed, clock, age: ' + s);
  assert.match(strip('', { cols: 6, ansi: false, rand: () => 0, replay: Object.assign({}, rp, { paused: true }) }), / > \|\| /, 'paused');
  assert.doesNotMatch(s, /\+\d/, 'no live-session count in a replay');
  assert.match(strip('', { cols: 3, ansi: true, rand: () => 0, replay: rp }), /▶ x240/);
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-rnow-')), 'replay-now.json');
  fs.writeFileSync(f, JSON.stringify(rp));
  assert.ok(replayNow(f, 3000), 'written 2 s ago: playing');
  assert.strictEqual(replayNow(f, 9000), null, 'written 8 s ago: the player has stopped');
  fs.writeFileSync(f, JSON.stringify(Object.assign({}, rp, { format: 'other' })));
  assert.strictEqual(replayNow(f, 3000), null, 'another format is ignored');
});
