/* A session log on disk: <id>.jsonl and, beside it, <id>/subagents/*.jsonl. */
'use strict';
const fs = require('fs'), path = require('path');
const { sha } = require('./seal.js');
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const count = (b) => { let n = 0; for (const c of b) n += c === 10; return n + (b.length && b[b.length - 1] !== 10 ? 1 : 0); };

function open(file) {
  const id = path.basename(file, '.jsonl');
  if (!ID.test(id) || !fs.existsSync(file)) throw new Error('not a session log: ' + file);
  const files = [{ name: 'session', buf: fs.readFileSync(file) }], sub = path.join(path.dirname(file), id, 'subagents');
  if (fs.existsSync(sub)) fs.readdirSync(sub).filter((f) => f.endsWith('.jsonl')).sort().forEach((f) => files.push({ name: f, buf: fs.readFileSync(path.join(sub, f)) }));
  const inside = new Set(); let parent = null;
  files[0].buf.toString('utf8').split('\n').forEach((l) => { try { const o = JSON.parse(l); if (o.sessionId) inside.add(o.sessionId); } catch { /* a torn line */ } });
  if (inside.size && !inside.has(id)) parent = [...inside][0];
  return { id, files, mislabelled: parent };
}
const measure = (log) => log.files.map(({ name, buf }) => ({ name, bytes: buf.length, lines: count(buf), sha256: sha(buf).toString('hex') }));

/* today's log against one closing record: same | grew (the closed part is intact) | altered */
function compare(log, closed) {
  let grew = 0; const where = [];
  for (const c of closed) {
    const f = log.files.find((x) => x.name === c.name), what = c.name === 'session' ? 'the session log' : 'the helper log ' + c.name;
    if (!f) { where.push(what + ' is missing'); continue; }
    if (f.buf.length < c.bytes) { where.push(`${what} is shorter than when it was closed`); continue; }
    if (sha(f.buf.subarray(0, c.bytes)).toString('hex') !== c.sha256) { where.push(`something inside the first ${c.lines} lines of ${what} is different`); continue; }
    grew += count(f.buf) - c.lines;
  }
  const extra = log.files.filter((f) => !closed.some((c) => c.name === f.name)).length;
  return where.length ? { state: 'altered', where } : grew || extra ? { state: 'grew', grew, extra } : { state: 'same' };
}
module.exports = { open, measure, compare, ID };
