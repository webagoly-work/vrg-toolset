// R2, SPEC §7 and §8: the byte form and the text form.
//   node 21-value.mjs
import { value as V, plain as P, bytes as B, fingerprint as F, typed, number as N, MatterError } from '../../../../Hex/ground/matter/core/index.mjs';
import { rng, value as anyValue } from '../../../../Hex/ground/matter/test/random.mjs';

const attempt = f => { try { return f(); } catch (e) { return e instanceof MatterError ? 'ERROR ' + e.code : 'THROWS ' + String(e.message).slice(0, 60); } };
const say = (name, ...rest) => console.log(name.padEnd(50), ...rest);
const dec = hex => attempt(() => P.write(V.decode(B.fromHex(hex))));
const enc = json => attempt(() => B.toHex(V.encode(P.read(json))));

// ---- 1. "decode accepts exactly what encode writes": every byte string that decodes must encode to itself
{
  const r = rng(20261222); let decoded = 0, broken = 0, tried = 0; const shown = [];
  const INTERESTING = [0x00, 0x17, 0x18, 0x19, 0x1b, 0x1f, 0x20, 0x3b, 0x40, 0x5f, 0x60, 0x78, 0x7f, 0x80, 0x9f, 0xa0, 0xbf, 0xc0, 0xc2, 0xc3, 0xc4, 0xd8, 0x1b, 0xd9, 0xf4, 0xf6, 0xf9, 0xff];
  const seeds = [];
  for (let i = 0; i < 1500; i++) seeds.push(V.encode(anyValue(r)));
  for (const j of ['{"$id":"000G-40R4-0M30-E209-1853"}', '{"$zoned":"2026-12-22T11:46:00+01:00[Europe/Budapest]"}', '{"$when":"1978-05~"}', '{"$local":"2026-12-22T10:46:00"}', '{"$fingerprint":"sha-256:' + 'ab'.repeat(32) + '"}',
    '[1e400e-1, 18446744073709551616, -18446744073709551617, 1.5e-40, 123456789012345678901234567890.1234]'.replace('1e400e-1', '1e399'), '{"$x-y":"anything"}', '{"$quantity":"5 1"}'])
    seeds.push(V.encode(P.read(j)));
  for (let round = 0; round < 60; round++) for (const s of seeds) {
    const m = Array.from(s), k = 1 + r.below(3);
    for (let i = 0; i < k; i++) {
      const at = r.below(m.length + 1), how = r.below(6);
      if (how === 0 && m.length) m[Math.min(at, m.length - 1)] ^= 1 << r.below(8);
      else if (how === 1 && m.length) m[Math.min(at, m.length - 1)] = r.pick(INTERESTING);
      else if (how === 2) m.splice(at, 0, r.pick(INTERESTING));
      else if (how === 3 && m.length) m.splice(Math.min(at, m.length - 1), 1);
      else if (how === 4 && m.length) m[Math.min(at, m.length - 1)] = (m[Math.min(at, m.length - 1)] + 1) & 255;
      else m.splice(at, 0, r.below(256), r.below(256));
    }
    const bytes = Uint8Array.from(m); tried++;
    let v; try { v = V.decode(bytes); } catch (e) { if (!(e instanceof MatterError)) { broken++; if (shown.length < 5) shown.push('THROWS ' + B.toHex(bytes).slice(0, 60) + ' ' + e.message); } continue; }
    decoded++;
    if (B.toHex(V.encode(v)) !== B.toHex(bytes)) { broken++; if (shown.length < 5) shown.push(B.toHex(bytes).slice(0, 80)); }
  }
  say('1 changed bytes that still decode', `${decoded} of ${tried}; of those not written back the same, or not a clean refusal: ${broken}`, shown.join(' | '));
  let round = 0;
  for (let i = 0; i < 4000; i++) { const v = anyValue(r), b = V.encode(v), t = P.write(v, { indent: r.below(9) }); if (B.toHex(V.encode(V.decode(b))) !== B.toHex(b) || B.toHex(V.encode(P.read(t))) !== B.toHex(b)) round++; }
  say('1 value -> bytes -> value, value -> text -> value', `4000 random values, ${round} came back different`);
}

// ---- 2. heads the text does not name: additional information 31 on a whole number or a tag, and 28-30
for (const h of ['1f', '3f', 'df', '1c', '3d', '5c', '7e', '9d', 'bc', 'dc', 'fc', 'f8', 'f814', 'f818', 'e0', 'f3'])
  say('2 decode ' + h, dec(h));

// ---- 3. numbers in the byte form
for (const j of ['18446744073709551615', '18446744073709551616', '18446744073709551620', '10000000000000000000', '100000000000000000000', '-18446744073709551616', '-18446744073709551617', '-18446744073709551620', '1e33', '1e34', '0.5', '-0', '1e-400', '9999999999999999999999999999999999'])
  say('3 encode ' + j, enc(j));
for (const [what, h] of [['tag 4 with a bignum exponent', 'c482c24901000000000000000001'], ['tag 4, exponent 401', 'c48219019101'], ['tag 4 [0, 5]', 'c4820005'], ['tag 4 [-1, 0]', 'c4822000'], ['tag 4 [-1, 2^64] ', 'c48220c249010000000000000000'],
  ['tag 4 of three', 'c483200102'], ['tag 4 with a float', 'c48220f93c00'], ['tag 2, 15 bytes, 37 digits', 'c24f' + 'ff'.repeat(15)], ['tag 2, 15 bytes, 34 digits', 'c24f' + '0001ed09bead87c0378d8e63ffffffff'.slice(2)], ['tag 3 on a text', 'c36161'], ['tag 5 bigfloat', 'c5822001']])
  say('3 decode ' + what, dec(h));

// ---- 4. typed texts: what is one byte form, what is two
const T = (kind, text) => attempt(() => { const b = V.encode(typed(kind, text)); return P.write(V.decode(b)); });
const raw = (kind, text) => { const o = new TextEncoder(), k = o.encode('hex/' + kind), t = o.encode(text); const head = n => (n < 24 ? [0x60 + n] : [0x78, n]); return dec(B.toHex(Uint8Array.from([0xd8, 0x1b, 0x82, ...head(k.length), ...k, ...head(t.length), ...t]))); };
say('4 zoned, zone in other capitals', raw('zoned', '2026-12-22T11:46:00+01:00[europe/budapest]'), '/', raw('zoned', '2026-12-22T11:46:00+01:00[Europe/Budapest]'));
say('4 zoned, offset that the zone never had', raw('zoned', '2026-12-22T11:46:00+05:45[Europe/Budapest]'));
say('4 zoned, -00:00', raw('zoned', '2026-12-22T11:46:00-00:00[Etc/UTC]'));
say('4 when, the same days four ways', [raw('when', '1978'), raw('when', '1978-XX'), raw('when', '1978-XX-XX'), raw('when', '1978-01-01/1978-12-31')].join(' '));
say('4 quantity, unit 1 and unit unknown', raw('quantity', '5 1'), raw('quantity', '5 MM'), raw('quantity', '5 -m'), raw('quantity', '1e34 m'));
say('4 quantity "-0 m", "5  m", "5 m "', raw('quantity', '-0 m'), raw('quantity', '5  m'), raw('quantity', '5 m '));
say('4 unknown kind, any text', raw('x', ''), raw('money', 'not a number at all'), raw('date-2', '2026-02-30'));
say('4 kind names: a-, a--b, 9a, long', raw('a-', 'x'), raw('a--b', 'x'), raw('9a', 'x'), raw('a'.repeat(200), 'x').slice(0, 30));
say('4 local without seconds', raw('local', '2026-12-22T10:46'), '; in the text form:', attempt(() => P.write(P.read('{"$local":"2026-12-22T10:46"}'))));
say('4 instant with an offset, text form', attempt(() => P.write(P.read('{"$instant":"2026-12-22T11:46:00.500+01:00"}'))));
say('4 instant just outside the years', attempt(() => P.write(P.read('{"$instant":"0000-01-01T00:00:00+01:00"}'))), attempt(() => P.write(P.read('{"$instant":"9999-12-31T23:59:59-01:00"}'))));

// ---- 5. maps
say('5 two keys that look the same (NFC, NFD)', enc('{"\\u00e9":1,"e\\u0301":2}'));
say('5 key order: "b", "aa", "é", "Z"', attempt(() => P.write(P.read('{"b":1,"aa":2,"é":3,"Z":4}'))));
say('5 a key of 24 bytes after one of 23', attempt(() => Object.keys(V.decode(V.encode({ ['b'.repeat(23)]: 1, ['a'.repeat(24)]: 2 }))).map(k => k.length).join(',')));

// ---- 6. "any ordinary JSON file has a fingerprint" (§8): ordinary files that are refused or change meaning
const fp = json => attempt(() => F.ofValue(P.read(json)).slice(0, 20) + '…');
say('6 {"$schema":…, "name":…}', fp('{"$schema":"https://json.schemastore.org/package.json","name":"x"}'));
say('6 {"$ref":"#/definitions/a"}', attempt(() => { const v = P.read('{"$ref":"#/definitions/a"}'); return `read as a typed text of kind ${v.kind}`; }));
say('6 {"$id":"https://example.com/s.json"}', fp('{"$id":"https://example.com/s.json"}'));
say('6 {"$date":"2026-12-22T10:00:00Z"} (Mongo)', fp('{"$date":"2026-12-22T10:00:00Z"}'));
say('6 {"$oid":"507f1f77bcf86cd799439011"}', attempt(() => { const v = P.read('{"$oid":"507f1f77bcf86cd799439011"}'); return `read as a typed text of kind ${v.kind}`; }));
say('6 {"a":1,"a":1}', fp('{"a":1,"a":1}'));
say('6 1e999, 1e-999, 40 digits', fp('1e999'), fp('1e-999'), fp('1234567890123456789012345678901234567890'));
say('6 "\\ud83d" (half a character)', fp('"\\ud83d"'));
say('6 65 lists deep', fp('['.repeat(65) + ']'.repeat(65)));
say('6 a number of 1001 digits', fp('0.' + '1'.repeat(999)));
say('6 the same file with a BOM / with CRLF', fp('\ufeff{"a":1}') === fp('{"a":1}'), fp('{\r\n"a":1}') === fp('{"a":1}'));

// ---- 7. the text form's own corners
say('7 typed text at depth 64, little white space', attempt(() => typeof P.read('['.repeat(64) + '{ "$date":"2026-12-22"}' + ']'.repeat(64))));
say('7 the same with 300 spaces after {', attempt(() => typeof P.read('['.repeat(64) + '{' + ' '.repeat(300) + '"$date":"2026-12-22"}' + ']'.repeat(64))));
say('7 {"$$a":1,"$a":"x"}', attempt(() => P.write(P.read('{"$$a":1,"$a":"x"}'))));
say('7 {"$bytes":"0g"} / {"$bytes":5}', attempt(() => P.write(P.read('{"$bytes":"0g"}'))), '/', attempt(() => P.write(P.read('{"$bytes":5}'))));
say('7 number followed by a letter: 1x, 1e5e5, 1-1', attempt(() => P.read('1x')), attempt(() => P.read('1e5e5')), attempt(() => P.read('[1-1]')));
say('7 NaN, Infinity, 0x10, 01', attempt(() => P.read('NaN')), attempt(() => P.read('Infinity')), attempt(() => P.read('0x10')), attempt(() => P.read('01')));
say('7 U+2028 and DEL in a text', P.write('\u2028\u007f') === '"\u2028\u007f"' ? 'written as they are' : 'escaped');
