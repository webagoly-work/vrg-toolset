// Layer 4: files and format descriptions (L4.md §7, §8). A file's bytes are layer 2's; here is what is *known* about them.
import { typed, id as ID, fingerprint, bytes as B } from '../../matter/core/index.mjs';
import { FORM, itemRead } from './meaning.mjs';

export const TYPE_OF_FILES = ID.derive('hex/meaning', 'file-1');
export const TYPE_OF_FORMATS = ID.derive('hex/meaning', 'format-1');
// The ID of a file's description is worked out from the fingerprint of its bytes: the same file is the same item on every device.
export const fileId = printText => ID.derive('hex/file', printText);
const STRENGTH = ['name', 'signature', 'checked', 'said'];                          // how a format is known, weakest first
const setOf = xs => [...new Set(xs)].sort();
export function fileItem(bytes, names = []) {
  const print = fingerprint.ofBytes(bytes);
  const it = { form: FORM, id: typed('id', fileId(print)), type: typed('id', TYPE_OF_FILES), fields: { content: typed('fingerprint', print), size: bytes.length } };
  if (names.length) it.fields.names = setOf(names);
  return itemRead(it);
}
export function fileCheck(item) {                                                   // findings, never a refusal
  const f = item.fields, out = [];
  if (!f.content || f.content.kind !== 'fingerprint' || fileId(f.content.text) !== item.id.text) out.push({ code: 'fit.file', path: ['id'], message: 'the ID of this file item does not come from its content' });
  if (('format' in f) !== ('format-by' in f)) out.push({ code: 'fit.file', path: ['fields', 'format'], message: 'a format needs "format-by" (how it is known), and the reverse' });
  return out;
}
export function fileJoin(a, b) {                                                    // the same file described on two devices
  const A = a.fields, C = b.fields, f = { content: A.content, size: A.size };
  const names = setOf([...(A.names || []), ...(C.names || [])]); if (names.length) f.names = names;
  const sa = STRENGTH.indexOf(A['format-by']), sb = STRENGTH.indexOf(C['format-by']);
  const pick = !('format' in A) ? C : !('format' in C) ? A : A.format.text === C.format.text ? (sa >= sb ? A : C) : sa > sb ? A : sb > sa ? C : null;
  if (pick && 'format' in pick) { f.format = pick.format; f['format-by'] = pick['format-by']; }
  return itemRead({ form: FORM, id: a.id, type: a.type, fields: f });
}
export function fileRecordFormat(file, record) {                                    // replaced only by a format known in a stronger way; `said` never
  if (!record) return file; const have = STRENGTH.indexOf(file.fields['format-by']);
  if ('format' in file.fields && (have === 3 || STRENGTH.indexOf(record['format-by']) <= have)) return file;
  return { ...file, fields: { ...file.fields, format: typed('id', record.format), 'format-by': record['format-by'] } };
}

// ---------- recognising a format: candidates, never one silent answer ----------
const at = (hay, from, needle) => { if (from < 0 || from + needle.length > hay.length) return false; for (let i = 0; i < needle.length; i++) if (hay[from + i] !== needle[i]) return false; return true; };
const signMatches = (sign, head, tail) => sign.every(p => ('at' in p
  ? p.at + p.bytes.length <= Math.min(head.length, 4096) && at(head, p.at, p.bytes)
  : p.end + p.bytes.length <= Math.min(tail.length, 4096) && at(tail, tail.length - p.end - p.bytes.length, p.bytes)));
const lowerAZ = s => s.replace(/[A-Z]/g, c => c.toLowerCase());
export function formatIdentify(head, tail, names, formats) {
  B.need(head); B.need(tail);
  const byId = new Map(formats.map(f => [f.id.text, f]));
  const widerOf = f => { const out = []; let c = f; while (c && c.fields['kind-of']) { const i = c.fields['kind-of'].text; if (out.includes(i) || i === f.id.text) break; out.push(i); c = byId.get(i); } return out; };
  const low = names.map(lowerAZ);
  const m = formats.map(f => ({ id: f.id.text, wider: widerOf(f), sig: (f.fields.signs || []).some(s => signMatches(s, head, tail)), nam: (f.fields.endings || []).some(e => low.some(n => n.endsWith('.' + e))) }));
  const sigIds = new Set(m.filter(x => x.sig).map(x => x.id));
  const cands = m.filter(x => x.sig || x.nam).map(x => ({ ...x, rank: x.sig && x.nam ? 1 : x.nam && x.wider.some(w => sigIds.has(w)) ? 2 : x.sig ? 3 : 4 }));
  cands.sort((a, b) => a.rank - b.rank || b.wider.length - a.wider.length || (a.id < b.id ? -1 : 1));
  const candidates = cands.map(c => ({ format: c.id, by: c.sig ? 'signature' : 'name', rank: c.rank }));
  const alone = cands.length > 0 && (cands.length === 1 || cands[1].rank > cands[0].rank) && cands.slice(1).every(c => cands[0].wider.includes(c.id));
  return { candidates, record: alone ? { format: cands[0].id, 'format-by': candidates[0].by } : null };
}

