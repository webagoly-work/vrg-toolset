// node --test HexCE/test/hexce.test.js   (build first; HEXCE_SHOTS=<folder> also saves pictures of the screens)
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { Emu } = require('./ce-emu.js');
const exe = path.join(__dirname, '..', 'out', 'hexce.exe'), pages = path.join(__dirname, '..', 'card', 'HEXCE');
const skip = fs.existsSync(exe) ? false : 'not built: node HexCE/build.js <arm-wince-tcc.exe>';
const nm = s => { let x = 0; for (const c of s) x ^= c.charCodeAt(0); return `$${s}*${x.toString(16).toUpperCase().padStart(2, '0')}\r\n`; };
// invented point in the Danube, no real place of anybody
const fixes = (time, date) => nm(`GPGGA,${time}.000,4729.4000,N,01902.7000,E,1,07,1.1,100.0,M,40.0,M,,`) + nm(`GPRMC,${time}.000,A,4729.4000,N,01902.7000,E,27.0,90.0,${date},,`);
function device(opt = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hexce-')); fs.mkdirSync(path.join(root, 'SD', 'igo8'), { recursive: true });
  fs.cpSync(pages, path.join(root, 'SD', 'HEXCE'), { recursive: true });
  if (opt.nav !== false) fs.writeFileSync(path.join(root, 'SD', 'igo8', 'igo8nav.exe'), 'x');
  const e = new Emu({ exe, root, ...opt }); e.home = path.join(root, 'SD', 'HEXCE'); return e;
}
const shot = name => e => { if (process.env.HEXCE_SHOTS) e.png(path.join(process.env.HEXCE_SHOTS, name + '.png')); };
const T = { NAV: [160, 57], LOG: [101, 91], CLOCK: [219, 91], SHOP: [101, 158], GAME: [219, 158], LAB: [160, 191], SET: [42, 124], EXIT: [278, 124], BACK: [30, 10] };
const go = (e, ...s) => { e.script = s; e.run(); assert.ok(e.exited, 'the program must end by itself'); return e; };

test('menu draws and exits', { skip }, () => { let colours; const e = go(device(), 2, x => { colours = new Set(x.screen).size; }, shot('1-menu'), T.EXIT); assert.ok(colours >= 6); assert.equal(e.calls.CreateFileW > 0, true); });
test('navigation starts from the folder of the launcher and the menu comes back', { skip }, () => {
  const e = go(device(), 1, T.NAV, 3, x => { assert.equal(x.visible, false); x.procDone = true; }, 2, x => assert.equal(x.visible, true), T.EXIT);
  assert.deepEqual(e.started, ['\\SD\\igo8\\igo8nav.exe']);
});
test('no navigation on the card: a message, no crash', { skip }, () => { const e = go(device({ nav: false }), 1, T.NAV, 1, shot('9-nonav'), [160, 120], T.EXIT); assert.deepEqual(e.started, []); });
test('GPS: finds port and speed, logs to the card', { skip }, () => {
  const e = go(device({ ports: { 'COM2:': { baud: 57600, data: fixes('102030', '010726') + fixes('102031', '010726') } } }), 1, T.LOG, 60, [160, 226], 30, shot('2-naplo'), [160, 226], T.BACK, T.EXIT);
  const rows = fs.readFileSync(path.join(e.home, 'naplo', '20260701.csv'), 'utf8').trim().split('\r\n');
  assert.equal(rows[0], 'datum;ido_utc;szelesseg;hosszusag;kmh;muhold');
  assert.ok(rows.length > 3); assert.match(rows[1], /^2026-07-01;10:20:3[01];47\.490000;19\.045000;50\.0;7$/);
});
for (const [name, time, date, want] of [['summer', '102030', '010726', '12:20:30'], ['winter', '233000', '311226', '00:30:00'], ['last hour before summer time', '005959', '290326', '01:59:59'], ['first second of summer time', '010000', '290326', '03:00:00'], ['last second of summer time', '005959', '251026', '02:59:59'], ['back to winter time', '010000', '251026', '02:00:00']])
  test('GPS clock, ' + name, { skip }, () => {
    const pic = s => { const e = device(); fs.writeFileSync(path.join(e.home, 'teszt-nmea.txt'), s); let p; go(e, 1, T.CLOCK, 6, x => { p = x.screen.slice(320 * 60, 320 * 125); if (name === 'summer') shot('3-ora')(x); }, T.BACK, T.EXIT); return p; };
    // same picture as a winter day whose UTC + 1 h gives the wanted time
    const [h, m, s] = want.split(':').map(Number), ref = String((h + 23) % 24).padStart(2, '0') + String(m).padStart(2, '0') + String(s).padStart(2, '0');
    assert.deepEqual(pic(fixes(time, date)), pic(fixes(ref, '150126')));
  });
test('bad checksum is ignored', { skip }, () => { const e = device(); fs.writeFileSync(path.join(e.home, 'teszt-nmea.txt'), fixes('102030', '010726').replace(/\*(..)/g, '*00')); go(e, 1, T.LOG, 5, [160, 226], 30, [160, 226], T.BACK, T.EXIT); assert.equal(fs.existsSync(path.join(e.home, 'naplo')), false); });
test('workshop pages open', { skip }, () => { const p = []; go(device(), 1, T.SHOP, 1, shot('4-muhely'), x => p.push(x.screen.slice()), [100, 38], 1, shot('5-lap'), x => p.push(x.screen.slice()), T.BACK, T.BACK, T.EXIT); assert.notDeepEqual(p[0], p[1]); });
test('snake runs, turns and ends at the wall', { skip }, () => { go(device(), 1, T.GAME, 8, [300, 120], 6, [20, 120], 4, shot('6-jatek'), 80, shot('7-vege'), [160, 120], 4, T.BACK, T.EXIT); });
test('lab report is saved, with the start list', { skip }, () => { const e = go(device(), 1, T.LAB, 1, shot('8-labor'), [160, 226], 1, [160, 120], T.BACK, T.EXIT); const t = fs.readFileSync(path.join(e.home, 'naplo', 'labor.txt'), 'utf8'); assert.match(t, /Rendszer: 4\.20 build 1088/); assert.match(t, /Launch50 = shell\.exe/); });
test('colour choice survives a restart', { skip }, () => { const e = go(device(), 1, T.SET, 1, shot('a-borostyan'), T.SET, 1, shot('b-zold'), T.EXIT); assert.equal(fs.readFileSync(path.join(e.home, 'szin.txt'), 'utf8'), '2'); });
test('write-protected card: no crash', { skip }, () => { const e = device({ readonly: true }); fs.writeFileSync(path.join(e.home, 'teszt-nmea.txt'), fixes('102030', '010726')); go(e, 1, T.LOG, 3, [160, 226], 40, [160, 120], T.BACK, T.LAB, [160, 226], 1, [160, 120], T.BACK, T.SET, T.EXIT); });
test('writes only below its own folder', { skip }, () => { const e = device(); const before = fs.readdirSync(path.join(e.root, 'SD', 'igo8')).concat(fs.readdirSync(e.root), fs.readdirSync(path.join(e.root, 'SD'))); go(e, 1, T.SET, T.LAB, [160, 226], [160, 120], T.BACK, T.EXIT); assert.deepEqual(fs.readdirSync(path.join(e.root, 'SD', 'igo8')).concat(fs.readdirSync(e.root), fs.readdirSync(path.join(e.root, 'SD'))), before); });
