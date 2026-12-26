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
await check('Kéz: the hand’s map is laid out in the middle of the screen at one size, wherever the hand is in the picture; palm away turns its depth', async () => {
  const { layout } = await import('./src/kez.js');
  const S = createRequire(import.meta.url)('../../../Mobile/gesture/synth.js');
  const at = (x, y, z = 0.38, o = { pitch: 40 }) => { const h = S.hand({ ...o, pos: [0, 0.05, z] }), c = [0, 5, 9, 13, 17].reduce((a, i) => [a[0] + h.image[i][0] / 5, a[1] + h.image[i][1] / 5], [0, 0]); return { pts: h.image.map((q) => [q[0] - c[0] + x, q[1] - c[1] + y, q[2]]), world: h.world, aspect: 4 / 3, mirrored: true }; };
  const mid = (l) => [0, 5, 9, 13, 17].reduce((a, i) => [a[0] + l.pts[i][0] / 5, a[1] + l.pts[i][1] / 5], [0, 0]);
  const a = layout(at(0.2, 0.3), 800, 600), b = layout(at(0.8, 0.7), 800, 600);
  assert.equal(a.pts.length, 21);
  for (const l of [a, b]) assert.ok(Math.abs(mid(l)[0] - 400) < 0.01 && Math.abs(mid(l)[1] - 300) < 0.01, 'the palm is not in the middle');
  for (let i = 0; i < 21; i++) assert.ok(Math.abs(a.pts[i][0] - b.pts[i][0]) < 0.01 && Math.abs(a.pts[i][1] - b.pts[i][1]) < 0.01, 'the map moved with the hand');
  // a hand far from its camera and one close to it are drawn the same size
  const near = layout(at(0.5, 0.5, 0.3), 800, 600), far = layout(at(0.5, 0.5, 0.7), 800, 600);
  const span = (l) => Math.hypot(l.pts[12][0] - l.pts[0][0], l.pts[12][1] - l.pts[0][1]);
  // (in the picture the near one is more than twice the far one; what is left is the hand's own perspective)
  assert.ok(Math.abs(span(near) / span(far) - 1) < 0.2, 'near and far differ in size: ' + (span(near) / span(far)).toFixed(3));
  assert.ok(Math.hypot(at(0.5, 0.5, 0.3).pts[12][0] - at(0.5, 0.5, 0.3).pts[0][0], at(0.5, 0.5, 0.3).pts[12][1] - at(0.5, 0.5, 0.3).pts[0][1]) > 1.8 * Math.hypot(at(0.5, 0.5, 0.7).pts[12][0] - at(0.5, 0.5, 0.7).pts[0][0], at(0.5, 0.5, 0.7).pts[12][1] - at(0.5, 0.5, 0.7).pts[0][1]));
  // every point is on the screen, also on a narrow one, with room for its words
  for (const [w, h] of [[800, 600], [360, 740], [300, 300]]) for (const p of layout(at(0.5, 0.5), w, h).pts) assert.ok(p[0] > 20 && p[0] < w - 20 && p[1] > 20 && p[1] < h - 20);
  // a camera on the far side is not mirrored: left and right swap
  const plain = layout({ ...at(0.5, 0.5), mirrored: false }, 800, 600);
  assert.equal(Math.sign(plain.pts[4][0] - plain.pts[20][0]), -Math.sign(layout(at(0.5, 0.5), 800, 600).pts[4][0] - layout(at(0.5, 0.5), 800, 600).pts[20][0]));
  // palm away: the same places on the screen, the depths turned round
  const front = layout(at(0.5, 0.5), 800, 600), back = layout(at(0.5, 0.5), 800, 600, { palmAway: true });
  let deep = 0;
  for (let i = 0; i < 21; i++) {
    assert.ok(Math.abs(front.pts[i][0] - back.pts[i][0]) < 1e-9 && Math.abs(front.pts[i][1] - back.pts[i][1]) < 1e-9);
    assert.ok(Math.abs(front.pts[i][2] + back.pts[i][2]) < 1e-9);
    deep = Math.max(deep, Math.abs(front.pts[i][2]));
  }
  assert.ok(deep > 0.1, 'the hand has no depth to turn');
  assert.equal(layout(null, 800, 600), null);
  assert.equal(layout({ pts: Array.from({ length: 21 }, () => [0.5, 0.5, 0]) }, 800, 600), null);
});
await check('the hand scan: from a picture it measures each finger’s girth and traces the border; it refuses a fist and a background of the hand’s colour', async () => {
  const { scan, refuse, widths, FINGER_BONES, SCAN } = await import('./src/scan.js');
  const { picture } = await import('./test-hand.mjs');
  const { BONES } = await import('./src/hand.js');
  const S = createRequire(import.meta.url)('../../../Mobile/gesture/synth.js');
  const open = S.hand({ pitch: 88, curl: [4, 4, 4, 4] }), W = 320, H = 240;
  assert.equal(FINGER_BONES.length, 15);
  for (const half of [0.08, 0.11]) {
    const out = scan(picture(open.image, W, H, half, { noise: 6 }), W, H, open.image, open.world, { at: '2026-12-24T00:00:00Z' });
    assert.equal(out.refused, undefined, out.refused);
    const s = out.scan;
    assert.deepEqual([s.format, s.version], [SCAN, 1]);
    assert.equal(refuse(s), null);
    const got = FINGER_BONES.map(({ i }) => s.girth[i]).sort((a, b) => a - b), mid = got[7];
    assert.ok(Math.abs(mid - half) < 0.02, `a girth of ${half} was measured as ${mid}`);
    assert.ok(got[0] > half - 0.03 && got[14] < half + 0.07, 'a finger is far off: ' + got[0] + ' to ' + got[14]);
    // the border goes round the whole hand: it reaches past every fingertip's point and encloses the palm's middle
    assert.ok(s.border.length >= 24 && s.border.every((p) => p.length === 3));
    for (const tip of [8, 12, 16, 20]) assert.ok(Math.min(...s.border.map((p) => p[1])) < s.pose[tip][1] + 0.02, 'the border stops short of fingertip ' + tip);
    assert.ok(s.area > 1 && s.area < 3.5, 'its area is ' + s.area + ' palm lengths squared');
    assert.ok(Math.abs(s.palmMetres - 0.09) < 0.02 && s.bones.length === BONES.length, 'the palm is ' + s.palmMetres + ' m');
    assert.equal(JSON.stringify(s), JSON.stringify(JSON.parse(JSON.stringify(s))));
  }
  // a thicker hand scans thicker, and is drawn thicker
  const thin = scan(picture(open.image, W, H, 0.08), W, H, open.image, open.world).scan, thick = scan(picture(open.image, W, H, 0.11), W, H, open.image, open.world).scan;
  const wThin = widths(thin, 100), wThick = widths(thick, 100);
  assert.equal(wThin.length, BONES.length);
  assert.ok(wThin.every((v) => v > 0) && wThick[5] > wThin[5] * 1.2);
  // refusals, each with its reason
  const fist = S.hand({ pitch: 88, curl: [85, 85, 85, 85], thumb: 'tucked' });
  assert.match(scan(picture(fist.image, W, H, 0.1), W, H, fist.image, fist.world).refused, /open/);
  assert.match(scan(picture(open.image, W, H, 0.1, { ground: [205, 150, 120] }), W, H, open.image, open.world).refused, /background/);
  assert.match(scan(new Uint8ClampedArray(W * H * 4), W, H, Array.from({ length: 21 }, () => [0.5, 0.5, 0])).refused, /no hand/);
  assert.match(refuse({ format: 'x' }), /not a vrg-hand-scan/);
  assert.match(refuse({ ...thin, version: 3 }), /version/);
  assert.match(refuse({ ...thin, girth: {} }), /girth/);
  assert.match(refuse({ ...thin, border: [[1, 2]] }), /border/);
});
await check('the hand scan from several sides: the view is told from the hand’s own points; palm, back and edge-on merge into width and thickness', async () => {
  const { scan, merge, facing, refuse, widths, FINGER_BONES } = await import('./src/scan.js');
  const { picture } = await import('./test-hand.mjs');
  const S = createRequire(import.meta.url)('../../../Mobile/gesture/synth.js');
  const W = 320, H = 240, WIDE = 0.1, THICK = 0.07;
  const at = (roll) => S.hand({ pitch: 88, curl: [4, 4, 4, 4], roll });
  // which way it faces
  const a = facing(at(0).world), b = facing(at(180).world), e = facing(at(90).world), half = facing(at(45).world);
  assert.ok(a.flat > 0.95 && b.flat > 0.95 && a.view !== b.view && ['a', 'b'].includes(a.view) && ['a', 'b'].includes(b.view), 'the two flat sides are not told apart');
  assert.ok(e.flat < 0.1 && e.view === 'edge');
  assert.equal(half.view, null);
  assert.equal(facing(null), null);
  // each view measured, then merged
  const views = {};
  for (const [roll, halfWidth] of [[0, WIDE], [180, WIDE], [90, THICK]]) {
    const h = at(roll), out = scan(picture(h.image, W, H, halfWidth, { noise: 5 }), W, H, h.image, h.world, { at: '2026-12-25T00:00:00Z' });
    assert.equal(out.refused, undefined, 'roll ' + roll + ': ' + out.refused);
    views[out.scan.view] = out.scan;
  }
  assert.deepEqual(Object.keys(views).sort(), ['a', 'b', 'edge']);
  const m = merge(views, '2026-12-25T00:00:00Z');
  assert.equal(refuse(m), null);
  assert.deepEqual([m.format, m.version, m.measured.width, m.measured.thickness, Object.keys(m.views).sort().join()], ['vrg-hand-scan', 2, true, true, 'a,b,edge']);
  for (const { i } of FINGER_BONES) {
    assert.ok(Math.abs(m.girth[i] - WIDE) < 0.02, `bone ${i}: a width of ${WIDE} came out as ${m.girth[i]}`);
    assert.ok(Math.abs(m.thick[i] - THICK) < 0.02, `bone ${i}: a thickness of ${THICK} came out as ${m.thick[i]}`);
  }
  assert.ok(m.agree < 0.02, 'the two flat sides of the same hand disagree by ' + m.agree);
  assert.ok(m.palmThick > 0.04 && m.palmThick < 0.15 && m.palmHalf > 0.25, `the palm: half-width ${m.palmHalf}, half-thickness ${m.palmThick}`);
  // drawn: as wide as it looks from where the viewer stands
  const flat = widths(m, 100, 1)[5], edge = widths(m, 100, 0)[5], between = widths(m, 100, 0.7)[5];
  assert.ok(Math.abs(flat - 2 * 100 * m.girth[5]) < 1e-6 && Math.abs(edge - 2 * 100 * m.thick[5]) < 1e-6 && between < flat && between > edge);
  // fewer views: still a scan, and it says what was measured and what was only estimated
  const one = merge({ a: views.a });
  assert.deepEqual([one.measured.width, one.measured.thickness, one.agree], [true, false, null]);
  assert.ok(Math.abs(one.thick[5] - one.girth[5] * 0.8) < 1e-3);
  const edgeOnly = merge({ edge: views.edge });
  assert.deepEqual([edgeOnly.measured.width, edgeOnly.measured.thickness], [false, true]);
  assert.equal(refuse(edgeOnly), null);
  assert.equal(merge({}), null);
  assert.match(refuse({ ...m, views: {} }), /no views/);
  assert.equal(refuse(views.a), null, 'a one-view scan of version 1 is no longer taken');
});
await check('live: a hand is sealed with the pairing code and opens only with the same code; the room’s name does not give the code away', async () => {
  const L = await import('./src/live.js');
  const S = createRequire(import.meta.url)('../../../Mobile/gesture/synth.js');
  const code = L.newCode(), other = L.newCode();
  assert.match(code, /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/);
  assert.notEqual(code, other);
  assert.equal(L.tidy(' abcd-2345 '), 'ABCD2345');
  assert.equal(L.shown('abcd2345'), 'ABCD-2345');
  const room = await L.roomOf(code);
  assert.match(room, /^[0-9a-f]{32}$/);
  assert.equal(room, await L.roomOf(L.shown(code).toLowerCase()), 'the same code typed another way names another room');
  assert.notEqual(room, await L.roomOf(other));
  assert.ok(!room.toUpperCase().includes(code));
  const h = S.hand({ pitch: 40, pinch: 0.5 }), hand = { pts: h.image, world: h.world, aspect: 16 / 9, mirrored: true };
  const back = L.unpack(L.pack(hand));
  assert.equal(back.mirrored, true);
  assert.ok(Math.abs(back.aspect - 16 / 9) < 1e-6);
  for (let i = 0; i < 21; i++) for (let j = 0; j < 3; j++) { assert.ok(Math.abs(back.pts[i][j] - hand.pts[i][j]) < 1e-6); assert.ok(Math.abs(back.world[i][j] - hand.world[i][j]) < 1e-6); }
  assert.equal(L.unpack(L.pack(null)), null);
  assert.equal(L.unpack(L.pack({ pts: h.image, world: null, mirrored: false })).world, null);
  assert.throws(() => L.unpack(new Float32Array(5)), /not a hand/);
  const key = await L.keyOf(code), sealed = await L.seal(key, hand), again = await L.seal(key, hand);
  assert.equal(sealed.length, 12 + 128 * 4 + 16);
  assert.notDeepEqual([...sealed], [...again], 'the same hand sealed twice is the same bytes');
  const plain = new Uint8Array(L.pack(hand).buffer);
  let same = 0;
  for (let i = 0; i + 12 < sealed.length && i < plain.length; i++) if (sealed[i + 12] === plain[i]) same += 1;
  assert.ok(same < plain.length * 0.05, 'the sealed hand still shows its numbers');
  assert.ok(Math.abs((await L.open(key, sealed)).pts[8][0] - hand.pts[8][0]) < 1e-6);
  await assert.rejects(async () => L.open(await L.keyOf(other), sealed));
  const bent = sealed.slice(); bent[40] ^= 1;
  await assert.rejects(() => L.open(key, bent), 'a changed message was taken');
  await assert.rejects(() => L.open(key, sealed.slice(0, 100)), /not a sealed hand/);
  await assert.rejects(() => L.join({ relay: 'ws://127.0.0.1:1', code: 'abc', role: 'send' }), /eight/);
  // a bond: a long secret and a name, carried the same sealed way as a hand, and told apart from one
  const bond = L.newBond();
  assert.match(bond, /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{26}$/);
  assert.equal(L.tidy(bond), bond, 'a bond cannot be used where a code is');
  assert.deepEqual(L.unpackBond(L.packBond(bond, 'Konyha PC (Árpád)')), { bond, name: 'Konyha PC (Árpád)' });
  assert.equal(L.unpackBond(L.packBond(bond, '<img src=x onerror=1>')).name, 'img srcx onerror1', 'a name keeps signs that could be markup');
  assert.equal(L.unpackBond(L.packBond(bond, 'x'.repeat(90))).name.length, 40);
  assert.equal(L.unpackBond(L.pack(hand)), null);
  assert.equal(L.unpack(L.packBond(bond, 'n')), null, 'a bond is read as a hand');
  assert.notEqual(await L.roomOf(bond), room);
  const doc = JSON.parse(readFileSync(new URL('./relay.json', import.meta.url), 'utf8'));
  assert.deepEqual([doc.format, doc.version], ['vrg-devview-live', 1]);
  assert.match(doc.relay, /^wss:\/\//);
  assert.deepEqual(JSON.parse(readFileSync(join(out, 'live.json'), 'utf8')), doc);
});
await check('the relay Worker’s rules: allowed pages only; one sender, four watchers; only the sender’s small binary messages are passed on', async () => {
  const W = await import('../relay/worker.js');
  // a stand-in for what Cloudflare gives a room: sockets with tags
  const made = [], sockets = [];
  const state = { acceptWebSocket: (ws, tags) => { ws.tags = tags; sockets.push(ws); }, getWebSockets: (tag) => sockets.filter((w) => !w.closed && (!tag || w.tags.includes(tag))), getTags: (ws) => ws.tags };
  const sock = () => ({ got: [], closed: false, send(m) { if (this.closed) throw new Error('closed'); this.got.push(m); }, close(code) { this.closed = true; this.code = code; } });
  const keep = { Response: globalThis.Response, WebSocketPair: globalThis.WebSocketPair };
  globalThis.WebSocketPair = function () { const server = sock(); made.push(server); return [{}, server]; };
  globalThis.Response = class { constructor(body, init = {}) { this.status = init.status || 200; this.body = body; this.webSocket = init.webSocket; } };
  try {
    const room = new W.Room(state), enter = async (role) => { const r = await room.fetch({ url: 'https://relay/r/' + '0'.repeat(32) + '?role=' + role }); return [r.status, made[made.length - 1]]; };
    const [s1, sender] = await enter('send');
    assert.equal(s1, 101);
    assert.equal((await enter('send'))[0], 409, 'a second sender was let in');
    const watchers = [];
    for (let i = 0; i < W.LIMITS.watchers; i++) { const [st, w] = await enter('watch'); assert.equal(st, 101); watchers.push(w); }
    assert.equal((await enter('watch'))[0], 409, 'a fifth watcher was let in');
    assert.equal((await enter('anything'))[0], 409, 'an unknown role is not a watcher');
    assert.deepEqual(JSON.parse(sender.got[sender.got.length - 1]), { sender: true, watchers: 4 });
    const msg = new Uint8Array(540).buffer, before = watchers[0].got.length;
    room.webSocketMessage(sender, msg);
    assert.ok(watchers.every((w) => w.got[w.got.length - 1] === msg) && sender.got[sender.got.length - 1] !== msg, 'the sender’s message did not reach the watchers alone');
    room.webSocketMessage(watchers[1], msg); // a watcher speaks: nobody hears
    room.webSocketMessage(sender, 'text');   // text from a page: not passed
    assert.equal(watchers[0].got.length, before + 1);
    for (let i = 0; i < 200; i++) room.webSocketMessage(sender, msg); // a flood: capped
    assert.ok(watchers[0].got.length - before <= W.LIMITS.perSecond * 2 + 1, 'a flood went through: ' + (watchers[0].got.length - before));
    room.webSocketMessage(sender, new Uint8Array(W.LIMITS.bytes + 1).buffer);
    assert.equal(sender.code, 1009, 'an oversized message did not close the sender');
    room.webSocketClose(watchers[0]);
    assert.deepEqual(JSON.parse(watchers[1].got[watchers[1].got.length - 1]), { sender: false, watchers: 3 });
    // the door: which pages may come in
    const env = { ROOMS: { idFromName: (n) => n, get: () => ({ fetch: async () => ({ status: 101 }) }) } };
    const ask = (path, origin, upgrade = 'websocket') => W.default.fetch({ url: 'https://relay' + path, headers: { get: (k) => ({ origin, upgrade })[k.toLowerCase()] || null } }, env);
    const path = '/r/' + 'a'.repeat(32);
    assert.equal((await ask(path, 'https://webagoly-work.github.io')).status, 101);
    assert.equal((await ask(path, 'http://127.0.0.1:8080')).status, 101);
    assert.equal((await ask(path, 'https://example.com')).status, 403);
    assert.equal((await ask(path, 'https://webagoly-work.github.io.evil.example')).status, 403);
    assert.equal((await ask(path, null)).status, 403);
    assert.equal((await ask(path, 'https://webagoly-work.github.io', '')).status, 426);
    assert.equal((await ask('/r/short', 'https://webagoly-work.github.io')).status, 404);
    assert.equal((await ask('/', null)).status, 200);
  } finally { globalThis.Response = keep.Response; globalThis.WebSocketPair = keep.WebSocketPair; }
});
await check('the page can be put on a phone’s home screen: a manifest with its name, a start inside the site, and icons that are there', () => {
  const m = JSON.parse(readFileSync(join(out, 'manifest.webmanifest'), 'utf8'));
  assert.deepEqual([m.name, m.start_url, m.scope, m.display, m.background_color], ['Sand pet', './', './', 'standalone', '#000000']);
  assert.ok(m.icons.some((i) => i.sizes === '192x192') && m.icons.some((i) => i.sizes === '512x512' && i.purpose === 'any') && m.icons.some((i) => i.purpose === 'maskable'));
  for (const i of m.icons) {
    const png = readFileSync(join(out, i.src)), side = Number(i.sizes.split('x')[0]);
    assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], i.src + ' is not a PNG');
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [side, side], i.src + ' is not the size the manifest says');
  }
  const page = readFileSync(join(out, 'index.html'), 'utf8');
  assert.match(page, /<link rel="manifest" href="manifest\.webmanifest">/);
  assert.match(page, /<meta name="theme-color" content="#000000">/);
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
