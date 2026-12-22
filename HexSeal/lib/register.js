/* The register: one JSON line per event, each holding the hash of the line before it and a signature. Append-only.
   head.json holds the number of lines and the last hash. It is meant to be kept somewhere else too (git, phone): a register
   that is shorter than a head seen elsewhere has lost lines. */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { canon, sha, keyId } = require('./seal.js');
const FIRST = canon({ format: 'hexseal-register', version: 1 });
const file = (home) => path.join(home, 'register.jsonl'), headFile = (home) => path.join(home, 'head.json');
const hash = (line) => sha(line).toString('hex');
const signed = (rec) => { const { sig, ...rest } = rec; return Buffer.from('hexseal register v1\0' + canon(rest)); };

function load(home) {
  let text; try { text = fs.readFileSync(file(home), 'utf8'); } catch { return { lines: [], records: [] }; }
  const lines = text.split('\n').filter(Boolean);
  return { lines, records: lines.slice(1).map((l) => { try { return JSON.parse(l); } catch { return null; } }) };
}
const writeHead = (home, n, line) => fs.writeFileSync(headFile(home), canon({ format: 'hexseal-head', version: 1, lines: n, hash: hash(line) }) + '\n');
const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
/* work(records) decides what to add while nobody else can write; it may return null */
function append(home, privateKey, work) {
  fs.mkdirSync(home, { recursive: true });
  const lock = path.join(home, 'register.lock'); let fd;
  for (let i = 0; fd === undefined; i++) { try { fd = fs.openSync(lock, 'wx'); } catch (e) { if (!['EEXIST', 'EPERM', 'EACCES'].includes(e.code) || i > 200) throw new Error('the register is locked by another writer: ' + lock); pause(25); } }
  try {
    if (!fs.existsSync(file(home))) { fs.writeFileSync(file(home), FIRST + '\n'); writeHead(home, 1, FIRST); }
    const { lines, records } = load(home), bad = check(home, [crypto.createPublicKey(privateKey)]);
    if (bad.length) throw new Error('the register is damaged, nothing was added: ' + bad[0]);
    const add = work(records); if (!add) return null;
    const rec = { ...add, n: lines.length, prev: hash(lines[lines.length - 1]), at: new Date().toISOString(), key: keyId(privateKey).toString('hex') };
    rec.sig = crypto.sign(null, signed(rec), privateKey).toString('base64');
    const line = canon(rec);
    fs.appendFileSync(file(home), line + '\n');
    writeHead(home, lines.length + 1, line);
    return rec;
  } finally { fs.closeSync(fd); fs.unlinkSync(lock); }
}
/* what is wrong with the register: a list of sentences, empty when all is well. extraHead: a head kept somewhere else */
function check(home, publicKeys, extraHead) {
  const { lines, records } = load(home), bad = [];
  if (!lines.length) return ['there is no register'];
  if (lines[0] !== FIRST) bad.push('line 1 is not a HexSeal register');
  records.forEach((r, i) => {
    const at = 'line ' + (i + 2);
    if (!r) { bad.push(at + ' cannot be read'); return; }
    if (r.prev !== hash(lines[i]) || r.n !== i + 1) bad.push(at + ' does not follow the line before it');
    const pub = publicKeys.find((k) => keyId(k).toString('hex') === r.key);
    if (!pub) bad.push(at + ' was signed with a key that is not here');
    else if (!crypto.verify(null, signed(r), pub, Buffer.from(String(r.sig), 'base64'))) bad.push(at + ' has a signature that does not fit');
  });
  [headFile(home), extraHead].filter(Boolean).forEach((f) => {
    let h; try { h = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { bad.push('the head file is missing: ' + path.basename(f)); return; }
    if (lines.length < h.lines) bad.push(`${h.lines - lines.length} line(s) are missing from the end`);
    else if (hash(lines[h.lines - 1]) !== h.hash) bad.push('it does not match the last line on record elsewhere');
  });
  return bad;
}
module.exports = { load, append, check };
