// R2, SPEC §4: numbers. Prints what the JavaScript does for each case.
//   node 20-number.mjs
import { number as N, MatterError } from '../../../../Hex/ground/matter/core/index.mjs';

const attempt = f => { try { const r = f(); return typeof r === 'object' && r !== null && 'c' in r ? N.write(r) : r; } catch (e) { return e instanceof MatterError ? 'ERROR ' + e.code : 'THROWS ' + e.message; } };
const say = (name, ...rest) => console.log(name.padEnd(46), ...rest);

// ---- 1. which error, when two limits are broken at once (the text orders nothing in §4)
say('1 35 digits and e < -400', attempt(() => N.read('1.' + '1'.repeat(34) + 'e-380')));
say('1 35 digits and too large', attempt(() => N.read('1' + '1'.repeat(34) + 'e370')));
say('1 multiply: 35 digits and out of range', attempt(() => N.multiply('1.1111111111111111111e300', '1.111111111111111111e150')));
say('1 1001 characters that are no number', attempt(() => N.read('x'.repeat(1001))));
say('1 1000 zeros, then 1', attempt(() => N.read('0.' + '0'.repeat(997) + '1')));
say('1 exponent with 999 digits', attempt(() => N.read('0e' + '9'.repeat(997))));
say('1 exponent 1e10001 on a non-zero', attempt(() => N.read('1e10001')));
say('1 divide 1/0 with a bad step and mode', attempt(() => N.divide('1', '0', '0', 'bogus')));
say('1 divide with a bad step and a bad mode', attempt(() => N.divide('1', '3', '0', 'bogus')));
say('1 round, step given as -0', attempt(() => N.round('1', '-0', 'down')));

// ---- 2. the limit is on the last digit, not on the size
say('2 1e-400', attempt(() => N.read('1e-400')));
say('2 1.5e-400 (same size, one more digit)', attempt(() => N.read('1.5e-400')));
say('2 smallest with 34 digits', attempt(() => N.read('1.' + '0'.repeat(32) + '1e-367')), '/', attempt(() => N.read('1.' + '0'.repeat(32) + '1e-368')));
say('2 1e-200 x 1e-201', attempt(() => N.multiply('1e-200', '1e-201')));
say('2 divide 1e-300 by 1e200', attempt(() => N.divide('1e-300', '1e200')));
say('2 divide 1e-300 by 1e200, step 1e-400', attempt(() => N.divide('1e-300', '1e200', '1e-400', 'half-even')));

// ---- 3. "whole numbers of 120 bits or more" (§11): what the exact results really pass through
{
  const a = (5n ** 48n).toString(), b = (2n ** 112n).toString();                         // both 34 digits
  say('3 5^48 x 2^112', attempt(() => N.multiply(a, b)), `(the product before lowering has ${(5n ** 48n * 2n ** 112n).toString(2).length} bits)`);
  say('3 compare 1e399 with 1e-400', attempt(() => N.compare('1e399', '1e-400')), '(lining up the points needs 10^799, 2655 bits; or a comparison by size first)');
  say('3 9e399 rounded to a step of 3e-400', attempt(() => N.round('9e399', '3e-400', 'half-even')));
  say('3 1 / 2^112, exact', attempt(() => N.divide('1', b)));
  say('3 1 / 2^113, exact', attempt(() => N.divide('1', (2n ** 113n).toString())));
}

// ---- 4. the written form
for (const t of ['1e34', '1e33', '12345678901234567890123456789012340', '1e-34', '1.2e-34', '0.' + '0'.repeat(33) + '12', '1234567890123456789012345678901234e-34', '1234567890123456789012345678901234e-35', '1e-35', '-0', '-0.0e5', '5e-1', '1E2'])
  say('4 written ' + (t.length > 30 ? t.slice(0, 14) + '…' + t.slice(-12) : t), attempt(() => N.read(t)));

// ---- 5. half-even on a step that is not a power of ten: "even" is the count of steps, not the last digit
for (const [x, step] of [['2.5', '5'], ['7.5', '5'], ['12.5', '5'], ['0.125', '0.25'], ['0.375', '0.25'], ['1', '2'], ['3', '2'], ['15', '10'], ['25', '10'], ['1.5', '3'], ['4.5', '3']])
  say(`5 round ${x} to ${step}, half-even`, attempt(() => N.round(x, step, 'half-even')), ' half-away:', attempt(() => N.round(x, step, 'half-away')));
say('5 round -2.5 to 1: floor / ceiling / down / up', ['floor', 'ceiling', 'down', 'up'].map(m => attempt(() => N.round('-2.5', '1', m))).join(' / '));
say('5 round to a step with 34 digits', attempt(() => N.round('1e30', '1.000000000000000000000000000000001', 'down')));

// ---- 6. fromDouble: "the shortest decimal that gives the same double back" is not always one number
{
  const back = s => Number(s);
  let seed = 7; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return (t ^ t >>> 14) >>> 0; };
  const dv = new DataView(new ArrayBuffer(8)); let tried = 0, several = 0; const shown = [];
  for (let i = 0; i < 400000; i++) {
    dv.setUint32(0, rnd() & 0x7fffffff); dv.setUint32(4, rnd());
    const d = dv.getFloat64(0); if (!Number.isFinite(d) || d === 0) continue; tried++;
    const s = String(d), m = /^(\d)(?:\.(\d+))?(?:e([+-]\d+))?$/.exec(d.toExponential().replace(/^(\d)(?:\.(\d+))?e/, (_, a, b) => `${a}${b ? '.' + b : ''}e`)) || [];
    const digits = (m[1] || '') + (m[2] || ''), exp = +(m[3] || 0) - (digits.length - 1);
    if (!digits) continue;
    const others = [BigInt(digits) - 1n, BigInt(digits) + 1n].filter(x => x > 0n && String(x).length === digits.length && x % 10n !== 0n && back(`${x}e${exp}`) === d);
    if (others.length) { several++; if (shown.length < 3) shown.push(`${s}: also ${others.map(x => `${x}e${exp}`).join(', ')}`); }
  }
  say('6 doubles with two shortest decimals', `${several} of ${tried} random doubles`, shown.join(' | '));
  for (const t of ['5e-324', '4e-324', '3e-324', '6e-324', '7e-324']) say('6 ' + t + ' reads back as the smallest double', back(t) === 5e-324);
  say('6 fromDouble of the smallest double', attempt(() => N.fromDouble(5e-324)));
  say('6 fromDouble(-0)', attempt(() => N.fromDouble(-0)));
  say('6 toDouble(1e399)', attempt(() => N.toDouble('1e399')));
}
