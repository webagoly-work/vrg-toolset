// The developer view: checks on the build.   node test.mjs   (seconds; exit 1 when one fails)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDecipheriv, webcrypto } from 'node:crypto';
import { unzip } from './test-zip.mjs';
import { build, zip, crc32, keyOf, seal, terms, experiments, history, walk, REPO, KDF, CHECK } from './build.mjs';

let failed = 0;
const check = async (name, fn) => {
  try {
    await fn();
    console.log('ok    ' + name);
  } catch (e) {
    failed++;
    console.log('FAIL  ' + name + '\n      ' + String(e.message).split('\n')[0]);
  }
};

const openWith = (key, iv, body) => {
  const d = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64'));
  d.setAuthTag(body.subarray(body.length - 16));
  return Buffer.concat([d.update(body.subarray(0, body.length - 16)), d.final()]);
};

const CODE = '271828';
const out = mkdtempSync(join(tmpdir(), 'devview-'));
const built = build(out, CODE);
const vault = JSON.parse(readFileSync(join(out, 'vault.json'), 'utf8'));
const key = keyOf(CODE, Buffer.from(vault.kdf.salt, 'base64'));
const take = (name) => openWith(key, vault.files[name].iv, readFileSync(join(out, vault.files[name].path)));

await check('checksum: the standard test value', () => assert.equal(crc32(Buffer.from('123456789')), 0xcbf43926));
await check('an archive reads back whole, names in UTF-8', () => {
  const entries = [{ name: 'a.txt', data: Buffer.from('one') }, { name: 'mappa/ő.txt', data: Buffer.alloc(5000, 7) }, { name: 'empty', data: Buffer.alloc(0) }];
  assert.deepEqual(unzip(zip(entries)), entries);
});
await check('the build refuses anything but six digits', () => {
  for (const bad of [undefined, '', '12345', '1234567', 'abcdef']) assert.throws(() => build(out + '-x', bad), /six digits/);
});
await check('the vault names its format and its key settings; 600,000 rounds', () => {
  assert.deepEqual([vault.format, vault.version, vault.kdf.name, vault.kdf.hash, vault.kdf.iterations], ['vrg-devview-vault', 1, 'PBKDF2', 'SHA-256', 600000]);
  assert.equal(KDF.iterations, 600000);
});
await check('the right code opens every file, and each is what was put in', () => {
  assert.equal(openWith(key, vault.check.iv, Buffer.from(vault.check.body, 'base64')).toString(), CHECK);
  for (const [name, size] of Object.entries(built.sizes)) assert.equal(take(name).length, size, name);
  assert.deepEqual(take('sand-pet.html'), readFileSync(join(REPO, 'SandPet/sand-pet.html')));
});
await check('a wrong code opens nothing', () => {
  const wrong = keyOf('271829', Buffer.from(vault.kdf.salt, 'base64'));
  assert.throws(() => openWith(wrong, vault.check.iv, Buffer.from(vault.check.body, 'base64')));
  assert.throws(() => openWith(wrong, vault.files['data.json'].iv, readFileSync(join(out, vault.files['data.json'].path))));
});
await check('the browser can open what node sealed (same key, same cipher)', async () => {
  const s = webcrypto.subtle;
  const base = await s.importKey('raw', new TextEncoder().encode(CODE), 'PBKDF2', false, ['deriveKey']);
  const k = await s.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: Buffer.from(vault.kdf.salt, 'base64'), iterations: vault.kdf.iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const plain = await s.decrypt({ name: 'AES-GCM', iv: Buffer.from(vault.check.iv, 'base64') }, k, Buffer.from(vault.check.body, 'base64'));
  assert.equal(Buffer.from(plain).toString(), CHECK);
});
await check('nothing readable is left outside the vault: no code, no data, no pet, no lab text', () => {
  const secrets = [CODE, 'Hidden skeleton', 'grayScott', 'taxedTurning', 'experiment X4', 'Gray-Scott model', 'vrg-sandpet-life'];
  for (const f of walk(out)) {
    if (/[/\\]fonts[/\\]/.test(f)) continue;
    const text = readFileSync(f).toString('latin1');
    const shell = /(index\.html|hex\.css|app\.js|view3d\.js)$/.test(f);
    for (const s of secrets) {
      if (shell && s !== CODE && s !== 'Hidden skeleton' && s !== 'experiment X4' && s !== 'vrg-sandpet-life') continue; // the page's own code names the lab functions it calls
      assert.ok(!text.includes(s), s + ' in ' + f);
    }
  }
  assert.deepEqual(Object.keys(JSON.parse(readFileSync(join(out, 'version.json'), 'utf8'))), ['v', 'at', 'sha']);
});
await check('two builds of the same work share no key material', () => {
  const again = build(out + '-2', CODE);
  assert.notEqual(again.vault.kdf.salt, vault.kdf.salt);
  assert.notEqual(again.vault.files['data.json'].iv, vault.files['data.json'].iv);
  rmSync(out + '-2', { recursive: true, force: true });
});
await check('the downloads: the lab alone, and the pet with the lab', () => {
  const lab = unzip(take('sand-pet-lab.zip'));
  const duo = unzip(take('sand-pet-duo.zip'));
  const labFiles = walk(join(REPO, 'docs/research/sand-pet-lab')).length;
  assert.equal(lab.length, labFiles + 1);
  assert.equal(duo.length, labFiles + 2);
  assert.ok(lab.some((e) => e.name === 'sand-pet-lab/check.mjs') && lab.some((e) => e.name === 'READ-ME.txt'));
  assert.deepEqual(duo.find((e) => e.name === 'sand-pet/sand-pet.html').data, readFileSync(join(REPO, 'SandPet/sand-pet.html')));
  assert.deepEqual(duo.find((e) => e.name === 'sand-pet-lab/x0/worlds.mjs').data, readFileSync(join(REPO, 'docs/research/sand-pet-lab/x0/worlds.mjs')));
});
await check('the data: format, a version, every experiment of the lab, the history newest first', () => {
  const d = JSON.parse(take('data.json').toString());
  assert.deepEqual([d.format, d.version], ['vrg-devview-data', 1]);
  assert.match(d.built.sha, /^[0-9a-f]{7}$/);
  assert.ok(d.experiments.length >= 8 && d.experiments.filter((e) => e.state === 'done').length >= 7);
  assert.ok(d.history.length >= 40);
  for (let i = 1; i < d.history.length; i++) assert.ok(d.history[i - 1].date >= d.history[i].date);
  assert.deepEqual(experiments(), d.experiments);
  assert.equal(history().length, d.history.length);
});
await check('features: ids are unique, states are known, an active one has its day, labels are two words at most', () => {
  const f = JSON.parse(readFileSync(new URL('./features.json', import.meta.url), 'utf8'));
  assert.deepEqual([f.format, f.version], ['vrg-devview-features', 1]);
  assert.equal(new Set(f.features.map((x) => x.id)).size, f.features.length);
  for (const x of f.features) {
    assert.ok(['active', 'work', 'planned'].includes(x.state) && ['pet', 'lab', 'notes', 'view'].includes(x.creation), x.id);
    assert.equal(x.state === 'active', /^\d{4}-\d\d-\d\d$/.test(x.since || ''), x.id);
    assert.ok(x.label.split(' ').length <= 2 && x.text.endsWith('.'), x.id);
  }
});
await check('terms: at least ninety, none twice, each with a meaning, each found somewhere in the work', () => {
  const t = terms();
  assert.ok(t.list.length >= 90);
  assert.equal(new Set(t.list.map((x) => x.term)).size, t.list.length);
  for (const x of t.list) {
    assert.ok(x.meaning.endsWith('.') && x.field, x.term);
    assert.ok(x.pet + x.lab + x.notes > 0, x.term + ' is nowhere in the work');
  }
});
await check('the wheels: twelve traits on two wheels, each named, each with what it changes, all made at 10', async () => {
  const w = await import('./src/wheels.js');
  assert.equal(w.CHARACTER.length, 6);
  assert.equal(w.MOVEMENT.length, 6);
  const all = [...w.CHARACTER, ...w.MOVEMENT];
  assert.equal(new Set(all.map((a) => a.key)).size, 12);
  for (const a of all) assert.ok(a.name && a.note.length > 10 && w.MADE[a.key] === 10, a.key);
  // every trait is read somewhere by the 3D view: none is a dead control
  const view = readFileSync(new URL('./src/view3d.js', import.meta.url), 'utf8');
  for (const a of all) assert.ok(view.includes(`tr('${a.key}')`), 'the 3D view never reads ' + a.key);
});
await check('the hand: open, fist, pinch and a pointing finger are told apart, whichever way the hand is turned', async () => {
  const { read } = await import('./src/hand.js');
  const S = createRequire(import.meta.url)('../../../Mobile/gesture/synth.js');
  const of = (o) => { const h = S.hand(o); return read(h.image, 4 / 3, h.world); };
  for (const pitch of [0, 30, 60, 80]) {
    const open = of({ pitch }), fist = of({ curl: [85, 85, 85, 85], thumb: 'tucked', pitch }), pinch = of({ pinch: 1, curl: [30, 10, 10, 10], pitch }), point = of({ ...S.POSES.pistol, pitch });
    assert.ok(open.open && !open.hold, 'open hand at pitch ' + pitch);
    assert.ok(fist.hold && !fist.open, 'fist at pitch ' + pitch);
    assert.ok(pinch.hold && !pinch.open, 'pinch at pitch ' + pitch);
    assert.ok(point.point && !point.hold && !point.open, 'pointing finger at pitch ' + pitch);
  }
  assert.ok(!of({ curl: [45, 45, 45, 45] }).hold, 'a half-closed hand grips');
  assert.ok(!of({ pinch: 0.5 }).hold, 'a half pinch grips');
  // nearer the camera, the hand is larger in the picture
  assert.ok(of({ pos: [0, 0.05, 0.3] }).size > of({ pos: [0, 0.05, 0.7] }).size * 1.8);
  assert.equal(read(Array.from({ length: 21 }, () => [0.5, 0.5, 0])), null, 'a hand of no size is read as something');
});
await check('the hand: a fingertip going round reads as a turn, with its direction; a stroke to and fro, a drift and a still finger do not', async () => {
  const { swirl } = await import('./src/hand.js');
  const feed = (fn, n = 75) => { const m = swirl(); let r = 0; for (let i = 0; i < n; i++) r = m.add(i / 30, ...fn(i / 30)); return r; };
  const round = feed((t) => [0.5 + 0.08 * Math.cos(6 * t), 0.5 + 0.08 * Math.sin(6 * t)]);
  assert.ok(Math.abs(round - 6) < 0.6, 'a circle at 6 a second reads ' + round.toFixed(2));
  const back = feed((t) => [0.5 + 0.08 * Math.cos(-4 * t), 0.5 + 0.05 * Math.sin(-4 * t)]);
  assert.ok(back < -3 && back > -5, 'an oval the other way reads ' + back.toFixed(2));
  assert.equal(feed((t) => [0.5 + 0.08 * Math.sin(6 * t), 0.5 + 0.004 * Math.sin(31 * t)]), 0);
  assert.equal(feed((t) => [0.2 + 0.3 * t, 0.5 + 0.002 * Math.sin(30 * t)]), 0);
  assert.equal(feed(() => [0.5, 0.5]), 0);
  // a tiny tremble is not a turn, however round
  assert.equal(feed((t) => [0.5 + 0.004 * Math.cos(9 * t), 0.5 + 0.004 * Math.sin(9 * t)]), 0);
  // when the circling stops, the reading dies away
  const m = swirl(); let r = 0;
  for (let i = 0; i < 60; i++) r = m.add(i / 30, 0.5 + 0.08 * Math.cos(i / 5), 0.5 + 0.08 * Math.sin(i / 5));
  for (let i = 60; i < 120; i++) r = m.add(i / 30, 0.58, 0.5);
  assert.ok(Math.abs(r) < 0.05, 'a finger that stopped still reads ' + r.toFixed(2));
});
await check('movement patterns: a circle, a stroke, a wave and a held hand are told apart, with their time, turn, beat and timing', async () => {
  const P = await import('./src/patterns.js');
  const S = createRequire(import.meta.url)('../../../Mobile/gesture/synth.js');
  const take = (fn, sec, fps = 30) => { const r = P.recorder(), h = S.hand({ pitch: 55 }); for (let i = 0; i <= sec * fps; i++) { const [dx, dy] = fn(i / fps, sec); r.add((i * 1000) / fps, { pts: h.image.map((q) => [q[0] + dx, q[1] + dy, q[2]]), world: h.world }); } return r.finish('2026-12-24T00:00:00Z'); };
  const ease = (u) => u * u * (3 - 2 * u);
  const circle = P.pattern(take((t) => [0.1 * Math.cos(4 * t), 0.1 * Math.sin(4 * t)], 3));
  const other = P.pattern(take((t) => [0.1 * Math.cos(-4 * t), 0.1 * Math.sin(-4 * t)], 3));
  const stroke = P.pattern(take((t, s) => [-0.15 + 0.3 * ease(t / s), 0], 1.6));
  const wave = P.pattern(take((t) => [0.12 * Math.sin((2 * Math.PI * t) / 0.8), 0], 3.2));
  const hold = P.pattern(take(() => [0, 0], 2));
  assert.deepEqual([circle.kind, other.kind, stroke.kind, wave.kind, hold.kind], ['circle', 'circle', 'stroke', 'wave', 'hold']);
  assert.ok(Math.abs(Math.abs(circle.turn) - (4 * 3) / (2 * Math.PI)) < 0.15 && Math.sign(circle.turn) === -Math.sign(other.turn));
  assert.ok(Math.abs(circle.tempo - (2 * Math.PI) / 4) < 0.1, 'the circle’s beat is ' + circle.tempo);
  assert.ok(Math.abs(wave.tempo - 0.8) < 0.08, 'the wave’s beat is ' + wave.tempo);
  assert.ok(Math.abs(stroke.seconds - 1.6) < 0.01 && stroke.tempo === null);
  assert.ok(Math.abs(stroke.rise - stroke.fall) < 0.08 && stroke.rise > 0.3 && stroke.rise < 0.7, 'an eased stroke rises in ' + stroke.rise);
  assert.equal(hold.rise, null);
  for (const p of [circle, stroke, wave]) {
    assert.equal(p.path.length, 48);
    assert.ok(Math.max(...p.path.flat().map(Math.abs)) <= 1.0001 && Math.max(...p.path.flat().map(Math.abs)) > 0.9);
    assert.ok(Math.max(...p.speed) === 1 && p.smooth >= 0 && p.smooth <= 1);
  }
  // a quick stroke with a hard start teaches a shorter start than an eased one
  const hard = P.pattern(take((t, s) => [-0.15 + 0.3 * Math.sqrt(t / s), 0], 1.6));
  assert.ok(hard.rise < stroke.rise - 0.15);
  // too short, or no hand: no pattern
  assert.equal(P.pattern(take((t) => [t, 0], 0.2)), null);
  const empty = P.recorder(); for (let i = 0; i < 30; i++) empty.add(i * 33, null);
  assert.equal(empty.finish(), null);
  // what a library teaches
  const l = P.learn([circle, stroke, wave, hold, hard]);
  assert.equal(l.count, 5);
  assert.deepEqual(l.kinds, { circle: 1, stroke: 2, wave: 1, hold: 1 });
  assert.ok(l.rise > 0 && l.fall > 0 && l.tempo > 0);
  assert.equal(P.learn([hold]).rise, null);
  assert.equal(P.learn([]).count, 0);
});
await check('movement patterns: a take stops at its limit; a recording is our lab’s format; broken files are refused with the reason', async () => {
  const P = await import('./src/patterns.js');
  const S = createRequire(import.meta.url)('../../../Mobile/gesture/synth.js');
  const h = S.hand({}), r = P.recorder({ facing: 'environment' });
  let took = 0;
  for (let i = 0; i < 2000; i++) if (r.add(i * 20, { pts: h.image, world: h.world })) took += 1;
  assert.ok(r.full && took <= P.LIMITS.frames && r.seconds <= P.LIMITS.seconds + 0.05);
  const rec = r.finish('2026-12-24T00:00:00Z');
  assert.deepEqual([rec.format, rec.version, rec.meta.facing, rec.frames[0].im.length, rec.frames[0].w.length], ['vrg-hand-recording', 1, 'environment', 63, 63]);
  assert.equal(P.refuse(rec), null);
  // the lab's own reader takes it: frames turn back into hands
  const K = createRequire(import.meta.url)('../../../Mobile/gesture/engine.js');
  if (K.fromRecorded) assert.equal(K.fromRecorded(rec.frames[0]).image.length, 21);
  assert.match(P.refuse({ format: 'vrg-hand-recording', version: 2, frames: rec.frames }), /version/);
  assert.match(P.refuse({ format: 'x' }), /not a vrg-hand-recording/);
  assert.match(P.refuse({ ...rec, frames: [] }), /no frames/);
  assert.match(P.refuse({ ...rec, frames: [{ t: 5, im: [1, 2] }] }), /21 points/);
  assert.match(P.refuse({ ...rec, frames: [rec.frames[3], rec.frames[1]] }), /forward/);
  assert.match(P.refuse({ ...rec, frames: [{ t: 1, im: Array(63).fill(NaN) }] }), /21 points/);
  assert.match(P.refuse(null), /not a recording/);
  const packed = P.pack([{ id: 'a', name: 'One', at: 'x', pattern: P.pattern(rec), recording: rec }], '2026-12-24T00:00:00Z');
  assert.deepEqual([packed.format, packed.version, packed.moves.length], ['vrg-movement-patterns', 1, 1]);
  assert.deepEqual(P.unpack(packed), [{ name: 'One', recording: rec }]);
  assert.deepEqual(P.unpack(rec), [{ name: '', recording: rec }]);
  assert.throws(() => P.unpack({ format: 'vrg-movement-patterns', version: 9, moves: [] }), /version/);
  assert.throws(() => P.unpack({ format: 'vrg-devview-data', version: 1 }), /neither/);
});
await check('the host: the compiled fox is sound; alone it walks, plays, sleeps and wakes; every drive stays in range and returns to rest', async () => {
  const { compile, host, refuse, HOST } = await import('./src/host.js');
  const m = compile({ volumes: 30 });
  assert.equal(refuse(m), null);
  assert.deepEqual([m.format, m.version, m.id], [HOST, 1, 'arctic-fox-p1']);
  assert.equal(Object.keys(m.traits).length, 12);
  assert.equal(JSON.stringify(m), JSON.stringify(JSON.parse(JSON.stringify(m))), 'the model is not plain data');
  const w = await import('./src/wheels.js');
  assert.deepEqual(Object.keys(m.traits).sort(), Object.keys(w.MADE).sort(), 'the host and the wheels name different traits');
  const walks = (b) => ['patrol', 'play', 'away'].includes(b) ? 1 : 0;
  const h = host(m), seen = {};
  for (let t = 0; t < 3600; t += 0.1) {
    const o = h.step(0.1, { walking: walks(h.state.behaviour) });
    seen[o.behaviour] = (seen[o.behaviour] || 0) + 0.1;
    for (const k in o.drives) assert.ok(o.drives[k] >= 0 && o.drives[k] <= 1, k + ' left its range');
  }
  assert.ok(seen.patrol > 1200 && seen.sleep > 60 && seen.play > 60, 'an hour alone: ' + JSON.stringify(seen));
  assert.ok(!seen.come && !seen.away && !seen.watch && !seen.held, 'it answered a hand that was not there');
  // whatever state it is thrown into, left standing alone it returns to rest: nothing is lost for good
  const worst = host(m);
  worst.set({ energy: 0, trust: 0, arousal: 1, interest: 0, boredom: 1, dizzy: 1 });
  for (let t = 0; t < 3600; t += 0.1) worst.step(0.1, {});
  const d = worst.state.drives;
  assert.ok(d.energy > 0.7 && d.trust > 0.5 && d.arousal < 0.15 && d.dizzy < 0.02, 'it did not recover: ' + JSON.stringify(d));
  // the same senses give the same animal
  const a = host(m), b = host(m);
  for (let t = 0; t < 600; t += 0.1) { const s = { hand: t % 40 < 20 ? 1 : 0, near: 0.6, open: 1, walking: walks(a.state.behaviour) }; a.step(0.1, s); b.step(0.1, s); }
  assert.deepEqual(a.state, b.state);
  // broken models are refused with the reason
  assert.match(refuse({ format: 'x' }), /not a vrg-host-model/);
  assert.match(refuse({ ...m, version: 2 }), /version/);
  assert.match(refuse({ ...m, behaviours: m.behaviours.filter((x) => x.needs) }), /senses nothing/);
  assert.match(refuse({ ...m, acts: {} }), /does nothing/);
  assert.match(refuse({ ...m, selfSetting: [{ trait: 'wings', by: [] }] }), /has not/);
  assert.throws(() => host({ format: 'x' }), /not a vrg-host-model/);
});
await check('the host: its reactions come from its inner state: the same hand meets a trusting, a wary, a startled and a tired animal differently', async () => {
  const { compile, host } = await import('./src/host.js');
  const m = compile();
  const run = (h, secs, senses) => { const seen = {}; let o; for (let t = 0; t < secs; t += 0.1) { o = h.step(0.1, { walking: ['patrol', 'play', 'away'].includes(h.state.behaviour) ? 1 : 0, ...senses }); seen[o.behaviour] = (seen[o.behaviour] || 0) + 0.1; } return { ...o, seen }; };
  const open = { hand: 1, near: 0.6, open: 1 };
  // as made: it looks first, then comes
  let h = host(m), o = run(h, 6, open);
  assert.ok(o.seen.watch > 0.3 && o.behaviour === 'come', 'as made: ' + JSON.stringify(o.seen));
  // wary: the same hand is kept away from; a gentle hand that stays wins it over, and its trust has grown
  h = host(m); h.set({ trust: 0.15 });
  o = run(h, 5, open);
  assert.equal(o.behaviour, 'away');
  o = run(h, 240, open);
  assert.equal(o.behaviour, 'come');
  assert.ok(o.drives.trust > 0.6);
  // a fast hand close by startles: away, whatever its trust; a moment after it has slowed, no longer
  h = host(m); h.set({ trust: 0.9 });
  assert.equal(run(h, 2, { hand: 1, near: 0.9, fast: 1 }).behaviour, 'away');
  assert.notEqual(run(h, 12, open).behaviour, 'away');
  // taken up: held. While wary that costs trust at once; trusting, it does not
  h = host(m); h.set({ trust: 0.2 });
  o = run(h, 2, { hand: 1, near: 1, grip: 1, held: 1 });
  assert.equal(o.behaviour, 'held');
  assert.ok(o.drives.trust < 0.1 && o.drives.arousal > 0.4);
  h = host(m);
  assert.ok(run(h, 2, { hand: 1, near: 1, grip: 1, held: 1 }).drives.trust >= 0.55);
  // spun: dizzy, it stands and finds its feet; then it goes on
  h = host(m);
  assert.equal(run(h, 8, { hand: 1, near: 0.6, circling: 1 }).behaviour, 'steady');
  assert.equal(run(h, 14, {}).behaviour, 'patrol');
  // worn out: it sleeps, even with a quiet hand there, and wakes rested; a startle wakes it at once
  h = host(m); h.set({ energy: 0.08 });
  assert.equal(run(h, 3, {}).behaviour, 'sleep');
  o = run(h, 20, {});
  assert.ok(o.behaviour !== 'sleep' && o.drives.energy > 0.7, 'after 20 s it is ' + o.behaviour + ' with energy ' + o.drives.energy.toFixed(2));
  h = host(m); h.set({ energy: 0.08 }); run(h, 3, {});
  assert.notEqual(run(h, 1, { hand: 1, near: 1, fast: 1 }).behaviour, 'sleep');
  // its traits are re-set by its drives: tired it is slower and calmer, startled quicker to look, bored more playful
  h = host(m); h.set({ energy: 0.1 });
  assert.ok(h.trait('pace', 10) < 6 && h.trait('calm', 10) > 14);
  h = host(m); h.set({ arousal: 0.9 });
  assert.ok(h.trait('alertness', 10) > 15 && h.trait('boldness', 10) < 7);
  h = host(m); h.set({ boredom: 0.9 });
  assert.ok(h.trait('playfulness', 10) > 15);
  h = host(m);
  for (const k of Object.keys(m.traits)) assert.equal(h.trait(k, 10), 10, 'at rest it is not as made: ' + k);
  assert.ok(h.trait('pace', 20) <= 40 && host(m).trait('pace', 0) === 0);
});
await check('the build ships our own hand tracker beside the page', () => {
  const ours = readFileSync(join(out, 'kezjel', 'hands.js'), 'utf8');
  assert.equal(ours, readFileSync(join(REPO, 'Mobile/web/kezjel/hands.js'), 'utf8'));
  assert.match(ours, /KezjelHands/);
});
await check('the page loads nothing from another site', () => {
  for (const f of readdirSync(new URL('./src', import.meta.url))) {
    const text = readFileSync(new URL('./src/' + f, import.meta.url), 'utf8').replace(/http:\/\/www\.w3\.org\/2000\/svg/g, '');
    assert.ok(!/https?:\/\//.test(text), 'an outside address in ' + f);
  }
});
rmSync(out, { recursive: true, force: true });
console.log(failed ? '\n' + failed + ' check(s) failed' : '\nall checks passed');
process.exit(failed ? 1 : 0);
