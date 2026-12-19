// Builds VRG_idea_timeline.mindmap.json from data.js for the VRG MindMap.
//   node build.js            write the map + print the checks
//   heights.json (optional)  {id: px} measured in the MindMap, overrides the estimate
// Layout: x = date (left → right), one framed lane per line of work, nodes that
// would collide inside a lane drop to the next track. Nothing is placed by hand.
'use strict';
const fs = require('fs'), path = require('path');
const { LANES, NODES, LINKS } = require('./data.js');

// Copied from notes/idea-timeline on 2026-12-19 (Ötlettér P1); the output now stays inside Otletter/timeline/out/.
const OUT = path.join(__dirname, 'out', 'VRG_idea_timeline.mindmap.json');
const HFILE = path.join(__dirname, 'heights.json');
const MEASURED = fs.existsSync(HFILE) ? JSON.parse(fs.readFileSync(HFILE, 'utf8')) : {};

// MindMap frame geometry (vrg_mindmap.html: BOX_PAD, BOX_HEAD, fitBox)
const BOX_PAD = 26, BOX_HEAD = 34, COLLAPSED_H = 28;

// ---- time scale: the quiet weeks before mid-September are compressed
const DAY = 864e5, D0 = Date.UTC(2026, 7, 14), KNEE = Date.UTC(2026, 8, 10);
const PX_SLOW = 50, PX_FAST = 180, X0 = 560;
const NUDGE = 90;   // a bubble may slide right by up to half a day before it opens a new track
const ms = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
function X(d) {
  const t = ms(d.replace('~', ''));
  const slow = Math.min(t, KNEE) - D0, fast = Math.max(0, t - KNEE);
  return Math.round(X0 + slow / DAY * PX_SLOW + fast / DAY * PX_FAST);
}

// The map's "today": the last day the dataset covers (was 2026-11-02 when the timeline lived in notes/).
const TODAY = '2026-12-19';
const W = 252, HEAD_W = 400;
const TYPE = {
  B: { kind: 'done', tag: 'built',    word: 'anchor · built' },
  D: { kind: 'info', tag: 'doc',      word: 'anchor · document' },
  I: { kind: 'dim',  tag: 'inferred', word: 'inferred step', pre: '≈ ' },
  X: { kind: 'todo', tag: 'dormant',  word: 'idea · not built', pre: '◌ ' },
  Q: { kind: 'warn', tag: 'question', word: 'open question' },
};
const KIND = {
  fork:  { name: 'Fork — branches off',          color: '#b4a7e6' },
  merge: { name: 'Merge / absorbed into',        color: '#e4877d' },
  trig:  { name: 'Triggered — need surfaced',    color: '#e3be7b' },
  feed:  { name: 'Feeds — data or tech reused',  color: '#6fa8dc' },
  meth:  { name: 'Method carried over',          color: '#8bcca1' },
  look:  { name: 'Look carried over',            color: '#d79ad0' },
};
const DEV_STROKE = '#dfe9ee';

// rough text height for a bubble of width w; the MindMap renders markdown at ~12px
function estH(body, w, tags) {
  const cpl = Math.floor((w - 26) / 6.7);
  const paras = body.split(/\n\n+/);
  const lines = paras.reduce((a, p) => a + Math.max(1, Math.ceil(p.replace(/[*`]/g, '').length / cpl)), 0);
  return 38 + lines * 17 + paras.length * 9 + (tags ? 26 : 0);
}

const nodes = [], edges = [], byId = new Map();
const fmt = d => d.replace('~', '');

// ---- content bubbles
for (const [id, lane, date, type, title, brief, ev, fate] of NODES) {
  if (byId.has(id)) throw new Error('duplicate id ' + id);
  const T = TYPE[type]; if (!T) throw new Error('bad type ' + type + ' on ' + id);
  const parts = [`\`${fmt(date)}\`${date.startsWith('~') ? ' ≈' : ''} · ${T.word}`, brief];
  if (fate) parts.push(`**Fate:** ${fate}`);
  if (ev && ev !== 'ask' && !/^inferred/.test(ev)) parts.push(`*${ev}*`);
  const body = parts.join('\n\n');
  const tags = [T.tag].concat(fate ? ['fate'] : []);
  const n = { id, x: X(date), y: 0, w: W, h: MEASURED[id] || estH(body, W, true), kind: T.kind,
    title: (T.pre || '') + title, tags, body, _lane: lane, _date: fmt(date) };
  nodes.push(n); byId.set(id, n);
}

// ---- legend + time axis rows, above the lanes
const legendBody = [
  'Time runs **left → right**. One framed lane per line of work; inside a lane, ideas that would collide drop to the next track.',
  '| bubble | meaning |\n|---|---|\n| green | anchor: built tool / feature |\n| blue | anchor: document, plan, pack |\n| grey ≈ | inferred step (motivation, need) |\n| ◌ | idea written down, not built |\n| amber ? | question: motivation unknown |',
  'White wires = develops into. Coloured wires are layers (toggle them in the layer panel): fork, merge / absorbed, triggered, feeds, method, look. **Dashed = inferred link.**',
  'Before 09-10 the scale is compressed (50 px/day, then 180). A bubble may sit up to half a day right of its date to avoid a collision; the exact date is its first line.',
].join('\n\n');
const legend = { id: 'LEG', x: 40, y: 40, w: 470, h: MEASURED.LEG || 470, kind: 'info',
  title: 'VRG idea timeline — how to read', tags: [], body: legendBody };
nodes.push(legend); byId.set('LEG', legend);

const ticks = [];
function tickRow(y, tag) {
  for (let t = Date.UTC(2026, 7, 17); t <= ms(TODAY); t += 7 * DAY) {
    const d = new Date(t).toISOString().slice(0, 10);
    ticks.push({ id: `T${tag}${d.slice(5)}`, x: X(d) - 4, y, w: 92, h: 60, collapsed: true, kind: 'dim',
      title: '▏' + d.slice(5), tags: [], body: 'Monday ' + d });
  }
  ticks.push({ id: `T${tag}today`, x: X(TODAY) + 96, y, w: 112, h: 60, collapsed: true, kind: 'warn',
    title: '▏today ' + TODAY.slice(5), tags: [], body: 'Map built ' + TODAY });
}

// ---- lanes
let cursor = legend.y + legend.h + 70;
tickRow(cursor, 'a'); cursor += COLLAPSED_H + 46;
const frames = [];
for (const [key, name, about] of LANES) {
  const members = nodes.filter(n => n._lane === key).sort((a, b) => a.x - b.x || a.id.localeCompare(b.id));
  const head = { id: 'H_' + key, x: 40 + BOX_PAD, y: 0, w: HEAD_W, h: 0, kind: 'info', title: name, tags: [],
    body: about + '\n\n' + `${members.length} points · ${members[0]._date} → ${members[members.length - 1]._date}` };
  head.h = MEASURED[head.id] || estH(head.body, HEAD_W, false);
  // pack into tracks
  const tracks = [];
  for (const n of members) {
    let t = tracks.findIndex(r => r + 26 <= n.x + NUDGE);
    if (t < 0) { t = tracks.length; tracks.push(-1e9); }
    n.x = Math.max(n.x, tracks[t] + 26);
    tracks[t] = n.x + n.w; n._track = t;
  }
  const trackH = Math.max(...members.map(n => n.h)) + 24;
  const top = cursor + BOX_PAD + BOX_HEAD;
  members.forEach(n => { n.y = top + n._track * trackH; });
  head.y = top;
  const all = members.concat(head);
  const x0 = Math.min(...all.map(n => n.x)), x1 = Math.max(...all.map(n => n.x + n.w));
  const y1 = Math.max(...all.map(n => n.y + n.h));
  const F = { id: 'F_' + key, x: x0 - BOX_PAD, y: top - BOX_PAD - BOX_HEAD, w: x1 - x0 + BOX_PAD * 2,
    h: y1 - top + BOX_PAD * 2 + BOX_HEAD, kind: 'dim', title: name, tags: [], body: '' };
  all.forEach(n => { n.in = F.id; });
  nodes.push(head); byId.set(head.id, head);
  frames.push(F);
  cursor = F.y + F.h + 44;
}
tickRow(cursor, 'z');
nodes.unshift(...frames);           // frames first: they draw behind their members anyway
nodes.push(...ticks);

// ---- layers + links
const layers = Object.entries(KIND).map(([k, v], i) => ({ id: 'L_' + k, name: v.name, color: v.color, on: true }));
const warn = [];
LINKS.forEach(([a, b, kind, inf], i) => {
  if (!byId.has(a) || !byId.has(b)) throw new Error(`link ${a} → ${b}: unknown id`);
  if (kind !== 'dev' && !KIND[kind]) throw new Error(`link ${a} → ${b}: bad kind ${kind}`);
  const e = { id: 'e' + (i + 1), a, b, label: '' };
  const st = {};
  if (kind === 'dev') { st.stroke = DEV_STROKE; st.width = 2; } else e.layer = 'L_' + kind;
  if (inf) { st.dash = '6 5'; st.opacity = '.85'; }
  if (Object.keys(st).length) e.style = st;
  edges.push(e);
  if (byId.get(b)._date && byId.get(a)._date > byId.get(b)._date) warn.push(`backward in time: ${a} → ${b}`);
});

// ---- checks: no two bubbles overlap, frames do not overlap each other
const boxes = nodes.filter(n => !n.id.startsWith('F_')).map(n => ({ id: n.id, x: n.x, y: n.y, w: n.w, h: n.collapsed ? COLLAPSED_H : n.h }));
const hit = (p, q, m) => p.x < q.x + q.w + m && q.x < p.x + p.w + m && p.y < q.y + q.h + m && q.y < p.y + p.h + m;
let overlaps = 0;
for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++)
  if (hit(boxes[i], boxes[j], 0)) { overlaps++; warn.push(`overlap ${boxes[i].id} × ${boxes[j].id}`); }
for (let i = 0; i < frames.length; i++) for (let j = i + 1; j < frames.length; j++)
  if (hit(frames[i], frames[j], 0)) warn.push(`frame overlap ${frames[i].id} × ${frames[j].id}`);
const linked = new Set(edges.flatMap(e => [e.a, e.b]));
nodes.filter(n => n._lane && !linked.has(n.id)).forEach(n => warn.push('unlinked: ' + n.id));

const clean = nodes.map(n => { const o = Object.assign({}, n); delete o._lane; delete o._date; delete o._track; return o; });
const doc = { v: 1, seq: 5000, title: 'VRG idea timeline', nodes: clean, edges, layers,
  theme: { name: 'melyviz', L: 7.5 }, wire: 'curve', showWiki: false,
  meta: { projekt: 'VRG idea timeline', datum: TODAY, verzio: 'v2' },
  view: { x: 0, y: 0, k: 0.3 } };
fs.writeFileSync(OUT, JSON.stringify(doc, null, 1));

const cnt = t => NODES.filter(r => r[3] === t).length;
console.log(`wrote ${OUT}`);
console.log(`nodes ${NODES.length} (built ${cnt('B')}, doc ${cnt('D')}, inferred ${cnt('I')}, dormant ${cnt('X')}, questions ${cnt('Q')}) · links ${LINKS.length} · lanes ${LANES.length}`);
console.log(`canvas ${Math.max(...boxes.map(b => b.x + b.w))} × ${Math.max(...boxes.map(b => b.y + b.h))} px · measured heights ${Object.keys(MEASURED).length}`);
console.log(warn.length ? warn.join('\n') : 'checks: clean');
process.exitCode = overlaps ? 1 : 0;
