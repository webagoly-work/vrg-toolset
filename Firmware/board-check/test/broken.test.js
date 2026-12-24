// The good board passes; each copy with one real wiring mistake is caught by the rule meant for it.
'use strict';
const test = require('node:test'), assert = require('node:assert');
const F = require('../lib/format'), { checkAll } = require('../lib/rules');
const good = () => JSON.parse(JSON.stringify(F.readBoard('sand-pet')));
const drop = (r, pin) => r.nets.forEach(n => { n.pins = n.pins.filter(p => p !== pin); });
const put = (r, pin, net) => { drop(r, pin); let n = r.nets.find(x => x.id === net); if (!n) r.nets.push(n = { id: net, kind: 'signal', pins: [] }); n.pins.push(pin); };
const join = (r, a, z) => { const n = r.nets.find(x => x.id === z); r.nets.find(x => x.id === a).pins.push(...n.pins); r.nets = r.nets.filter(x => x !== n); };
const part = (r, id) => r.parts.find(p => p.id === id);
const gone = (r, id) => { r.parts = r.parts.filter(p => p.id !== id); r.nets.forEach(n => { n.pins = n.pins.filter(p => !p.startsWith(id + '.')); }); };
const add = (r, id, p, value) => r.parts.push({ id, part: p, ...(value ? { value } : {}) });
const swap = (r, a, z) => { const at = p => r.nets.find(n => n.pins.includes(p)).id, x = at(a), y = at(z); put(r, a, y); put(r, z, x); };

const FAULTS = [
  ['3.3 V joined to ground', r => join(r, 'GND', '3V3'), 'stop', 'short.ground', /U3/],
  ['USB 5 V joined to 3.3 V', r => join(r, '3V3', 'VBUS'), 'stop', 'short.supply', /USB1/],
  ['a button that shorts 3.3 V when pressed', r => put(r, 'BTN1.1', '3V3'), 'stop', 'short.ground', /U3/],
  ['battery the wrong way round', r => swap(r, 'BAT1.+', 'BAT1.-'), 'stop', null, /BAT1/],
  ['screen fed from the battery side', r => put(r, 'LCD1.VDD', 'VSW'), 'stop', 'volt.over', /LCD1\.VDD/],
  ['chip fed from USB', r => put(r, 'U1.3V3', 'VBUS'), 'stop', 'volt.over', /U1\.3V3/],
  ['I2C pulled up to the battery side', r => put(r, 'R1.1', 'VSW'), 'stop', 'volt.over', /U1\.IO8|U2\.SDA/],
  ['battery divider without its lower resistor', r => gone(r, 'R5'), 'stop', 'volt.over', /U1\.IO1/],
  ['battery run down to 3.0 V', r => { part(r, 'BAT1').assume.minV.value = 3.0; }, 'stop', 'volt.under', /U1\.3V3/],
  ['chip without its supply wire', r => drop(r, 'U1.3V3'), 'stop', 'power.missing', /U1\.3V3/],
  ['sensor without its ground wire', r => drop(r, 'U2.GND'), 'stop', 'ground.missing', /U2\.GND/],
  ['regulator held off', r => put(r, 'U3.EN', 'GND'), 'stop', 'power.never', /U1/],
  ['two outputs on one wire', r => put(r, 'U1.IO10', 'LCD_SCK'), 'stop', 'drive.clash', /U1\.IO10/],
  ['output wired to ground', r => put(r, 'U1.IO10', 'GND'), 'stop', 'drive.short', /U1\.IO10/],
  ['light on a pin with no resistor', r => { add(r, 'D9', 'led-red'); put(r, 'D9.A', 'LCD_DC'); put(r, 'D9.K', 'GND'); }, 'stop', 'pin.current', /U1\.IO14/],
  ['a pin the PSRAM uses', r => put(r, 'U1.IO35', 'BTN_1'), 'stop', 'pin.reserved', /U1\.IO35/],
  ['EN left open', r => drop(r, 'U1.EN'), 'stop', 'pin.unconnected', /U1\.EN/],
  ['button input without a pull-up', r => { delete r.pinSetup['U1.IO4'].pull; }, 'stop', 'input.floating', /U1\.IO4/],
  ['wake-up on a pin that cannot wake', r => { put(r, 'U1.IO38', 'BTN_1'); drop(r, 'U1.IO4'); delete r.pinSetup['U1.IO4']; r.pinSetup['U1.IO38'] = { mode: 'in', pull: 'up', wake: true }; }, 'stop', 'wake.pin', /U1\.IO38/],
  ['backlight gate with nothing holding it low', r => gone(r, 'R7'), 'warn', 'gate.reset', /Q1/],
  ['SDA and SCL swapped', r => swap(r, 'U2.SDA', 'U2.SCL'), 'stop', 'bus.mixed', /U2\.S/],
  ['screen data and clock swapped', r => swap(r, 'LCD1.SDI', 'LCD1.SCK'), 'stop', 'bus.mixed', /LCD1\.S/],
  ['two sensors at one address', r => { add(r, 'U9', 'qmi8658a'); for (const [p, n] of Object.entries({ VDD: '3V3', VDDIO: '3V3', CS: '3V3', SA0: '3V3', GND: 'GND', SDA: 'SDA', SCL: 'SCL' })) put(r, 'U9.' + p, n); }, 'stop', 'i2c.address', /U9/],
  ['no SDA pull-up', r => gone(r, 'R1'), 'stop', 'i2c.pullup', /SDA/],
  ['SDA pull-up too weak for 400 kHz', r => { part(r, 'R1').value = '10k'; }, 'warn', 'i2c.pullup', /SDA/],
  ['SDA pull-up too strong', r => { part(r, 'R1').value = '470'; }, 'warn', 'i2c.pullup', /SDA/],
  ['GPIO0 pulled low', r => put(r, 'R11.1', 'GND'), 'stop', 'boot.strap', /U1\.IO0/],
  ['GPIO45 pulled high', r => { add(r, 'R20', 'resistor', '10k'); put(r, 'R20.1', '3V3'); put(r, 'R20.2', 'X45'); put(r, 'U1.IO45', 'X45'); }, 'stop', 'boot.strap', /U1\.IO45/],
  ['battery too small for Wi-Fi', r => { part(r, 'BAT1').assume.maxA.value = 0.2; }, 'stop', 'power.current', /BAT1/],
  // found by trying mistakes the first set of rules had missed
  ['backlight without its resistor', r => put(r, 'D1.K', 'BL_K'), 'stop', 'diode.current', /D1/],
  ['backlight the wrong way round', r => swap(r, 'D1.A', 'D1.K'), 'warn', 'light.dark', /D1/],
  ['screen chip-select wire missing', r => drop(r, 'LCD1.CS'), 'warn', 'wire.missing', /LCD1\.CS/],
  ['sensor data wire missing', r => drop(r, 'U2.SDA'), 'warn', 'wire.missing', /U2\.SDA/],
  ['button wire missing', r => drop(r, 'BTN1.1'), 'warn', 'wire.missing', /U1\.IO4/],
  ['button ground missing', r => drop(r, 'BTN1.2'), 'warn', 'wire.missing', /BTN1\.2/],
  ['sensor strapped to SPI instead of I2C', r => put(r, 'U2.CS', 'GND'), 'stop', 'pin.level', /U2\.CS/],
  ['no capacitor on 3.3 V', r => gone(r, 'C2'), 'warn', 'power.capacitor', /3V3/],
];

test('the good board passes in every state', () => {
  const r = checkAll(F.build(good()));
  assert.deepEqual(r.findings, []); assert.equal(r.verdict, 'pass'); assert.equal(r.states.length, 30); assert.equal(r.partial, false);
});
for (const [name, brk, level, rule, where] of FAULTS) test(`caught: ${name}`, () => {
  const raw = good(); brk(raw); const r = checkAll(F.build(raw));
  assert.ok(r.findings.some(f => f.level === level && (!rule || f.rule === rule) && where.test(f.where.join(' '))),
    `expected ${level} ${rule}; got ${JSON.stringify(r.findings.map(f => [f.level, f.rule, f.where.join(',')]))}`);
  assert.equal(r.verdict, level);
});

test('an unknown limit is reported as not checked, not as fine', () => {
  const getPart = id => { const p = JSON.parse(JSON.stringify(F.loadPart(id))); if (id === 'qmi8658a') p.pins.VDD.maxV = null; return p; };
  const r = checkAll(F.build(good(), { getPart }));
  assert.ok(r.unchecked.some(u => u.rule === 'volt.over' && u.where === 'U2.VDD'));
});
test('a pin with no direction given is reported as not checked', () => {
  const raw = good(); delete raw.pinSetup['U1.IO12'];
  assert.ok(checkAll(F.build(raw)).unchecked.some(u => u.where === 'U1.IO12'));
});
