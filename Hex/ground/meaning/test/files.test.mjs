// Layer 4: files, format descriptions, joining type growths. Made-up bytes only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { typed, id as ID, bytes, fingerprint, plain } from '../../matter/core/index.mjs';
import * as M from '../core/index.mjs';
import { memoryStore } from './memory-store.mjs';

const mk = name => typed('id', ID.derive('hex/meaning-test', name));
const T = n => typed('id', n), H = bytes.fromHex;
const fmt = (name, f) => M.itemMake({ id: mk('format ' + name), type: T(M.TYPE_OF_FORMATS), fields: { name, ...f } });
const png = fmt('PNG', { endings: ['png'], signs: [[{ at: 0, bytes: H('89504e470d0a1a0a') }]] });
const png12 = fmt('PNG 1.2', { 'kind-of': png.id });
const jpg = fmt('JPEG', { endings: ['jpeg', 'jpg'], signs: [[{ at: 0, bytes: H('ffd8ff') }, { end: 0, bytes: H('ffd9') }]] });
const zip = fmt('ZIP', { endings: ['zip'], signs: [[{ at: 0, bytes: H('504b0304') }]] });
const docx = fmt('DOCX', { endings: ['docx'], 'kind-of': zip.id });
const all = [png, png12, jpg, zip, docx];
const pngB = H('89504e470d0a1a0a0000000d49484452'), zipB = H('504b03041400000008000000'), jpgB = H('ffd8ffe000104a464946ffd9');

test('the same bytes give the same file item on every device; it is a layer 1 value', () => {
  const a = M.fileItem(pngB, ['a.png']), b = M.fileItem(pngB, ['photo.png']);
  assert.equal(a.id.text, b.id.text); assert.equal(a.fields.content.text, fingerprint.ofBytes(pngB));
  assert.equal(fingerprint.ofValue(plain.read(plain.write(a))), fingerprint.ofValue(a));
  assert.deepEqual(M.fileCheck(a), []);
  assert.deepEqual(M.fileCheck({ ...a, id: mk('wrong') }).map(f => f.code), ['fit.file']);
  assert.deepEqual(M.fileCheck({ ...a, fields: { ...a.fields, format: png.id } }).map(f => f.code), ['fit.file']);
  const store = memoryStore([...M.builtinItems(), ...all, a]);
  assert.deepEqual(M.itemCheck(a, M.needs.lookupOf(store)), []);
  for (const f of all) assert.deepEqual(M.itemCheck(f, M.needs.lookupOf(store)), [], f.fields.name);
});
test('two descriptions of one file are joined by rule, the same way round either way', () => {
  const a = M.fileItem(pngB, ['a.jpg']), b = M.fileItem(pngB, ['b.png']);
  const A = { ...a, fields: { ...a.fields, format: png.id, 'format-by': 'said' } }, Bn = { ...b, fields: { ...b.fields, format: jpg.id, 'format-by': 'name' } };
  for (const j of [M.fileJoin(A, Bn), M.fileJoin(Bn, A)]) { assert.deepEqual(j.fields.names, ['a.jpg', 'b.png']); assert.equal(j.fields.format.text, png.id.text); assert.equal(j.fields['format-by'], 'said'); }
  const C = { ...b, fields: { ...b.fields, format: jpg.id, 'format-by': 'said' } };
  assert.equal('format' in M.fileJoin(A, C).fields, false);                          // equally sure and different: a person must say
  assert.equal(M.fileRecordFormat(A, { format: jpg.id.text, 'format-by': 'signature' }), A);   // what a person said is never replaced
  assert.equal(M.fileRecordFormat(Bn, { format: png.id.text, 'format-by': 'signature' }).fields.format.text, png.id.text);
});
test('format.identify gives candidates in a fixed order and never picks silently', () => {
  let r = M.formatIdentify(pngB, pngB, ['Photo.PNG'], all);
  assert.deepEqual(r, { candidates: [{ format: png.id.text, by: 'signature', rank: 1 }], record: { format: png.id.text, 'format-by': 'signature' } });
  r = M.formatIdentify(pngB, pngB, ['photo.jpg'], all);
  assert.deepEqual(r.candidates.map(c => [c.format, c.rank]), [[png.id.text, 3], [jpg.id.text, 4]]); assert.equal(r.record, null);       // PNG bytes under a .jpg name
  r = M.formatIdentify(zipB, zipB, ['letter.docx'], all);
  assert.deepEqual(r.candidates.map(c => [c.format, c.by, c.rank]), [[docx.id.text, 'name', 2], [zip.id.text, 'signature', 3]]);
  assert.deepEqual(r.record, { format: docx.id.text, 'format-by': 'name' });
  assert.deepEqual(M.formatIdentify(H('00112233'), H('00112233'), ['notes.xyz'], all), { candidates: [], record: null });           // unknown is a normal answer
  assert.equal(M.formatIdentify(jpgB, jpgB, ['a.jpeg'], all).record['format-by'], 'signature');                                  // a signature with a part at the end
  assert.deepEqual(M.formatIdentify(zipB, zipB, [], [zip, docx, png]).candidates, M.formatIdentify(zipB, zipB, [], [png, docx, zip]).candidates);
});
test('two growths of a type made apart join to one description on both devices; a real clash is a fork', () => {
  const base = { name: 'person-1', title: 'name', fields: [{ key: 'name', kind: 'text', need: true }, { key: 'state', kind: 'text', choices: ['alive', 'dead'] }] };
  const copy = () => ({ ...base, fields: base.fields.map(d => ({ ...d, ...(d.choices ? { choices: [...d.choices] } : {}) })) });
  const a = copy(), b = copy();
  a.fields.push({ key: 'email', kind: 'text' }); delete a.fields[0].need; a.fields[1].choices.push('unknown');
  b.fields.push({ key: 'web', kind: 'text' }); b.fields[1].choices.push('missing');
  const j = M.typeJoin(a, b);
  assert.deepEqual(j, M.typeJoin(b, a)); assert.deepEqual(j.forks, []);
  assert.deepEqual(j.type.fields.map(d => d.key), ['email', 'name', 'state', 'web']);
  assert.deepEqual(j.type.fields[2].choices, ['alive', 'dead', 'missing', 'unknown']);
  for (const side of [a, b, base]) assert.equal(M.typeGrows(side, j.type).grows, true);
  a.fields.push({ key: 'nick', kind: 'text' }); b.fields.push({ key: 'nick', kind: 'list', of: 'text' });
  assert.deepEqual(M.typeJoin(a, b).forks, ['nick']);
});
