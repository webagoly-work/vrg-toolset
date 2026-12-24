// anatomy: a body the user makes. It is what the creature's hidden skeleton is made of, laid flat and seen from the side: nodes
// (each with a value, drawn as its size: how much of the body gathers there) and lines that join them. It can be drawn free-hand:
// the fewest nodes are put along each mark such that every joining line stays inside the mark, and a node is as large as the
// mark is wide there. How the mark was made (fast or slow, steady or shaky, balanced, closed, repeated, heavy) is read as well
// and becomes how the body behaves. Units are the body's own: x forward (it faces right), y up, about -0.75..0.75.
export const TOOLS = {
  pencil: { name: 'Pencil', w: 0.45, sp: 0.15, a: 0.9, use: 0 }, // thin, a little heavier when fast; limbs like hair
  pen: { name: 'Pen', w: 1, sp: -0.5, a: 1, use: 1 }, // thins when fast; feelers
  marker: { name: 'Highlighter', w: 2.6, sp: 0, a: 0.4, use: 8 }, // broad and even; drifting floats
  wet: { name: 'Wet paint', w: 1.7, sp: -0.9, a: 0.75, use: 3 }, // pools where the hand is slow; soft arms
};
export const NODE_MIN = 0.012,
  NODE_MAX = 0.3,
  MAXN = 90;
const an01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : +x || 0),
  anClampV = (v) => Math.max(NODE_MIN, Math.min(NODE_MAX, +v || NODE_MIN));
// how wide the mark is at a point: the set thickness, the tool, the pressure of the hand (0..1, .5 when unknown) and its speed (units a second)
export function markWidth(tool, thick, speed, pressure) {
  const T = TOOLS[tool] || TOOLS.pen,
    s = Math.min(1, speed / 2.2);
  return Math.max(NODE_MIN * 2, thick * T.w * (0.6 + 0.8 * (pressure == null ? 0.5 : pressure)) * (1 + T.sp * (s - 0.35)));
}
// the fewest points of a mark such that no part of it lies farther than eps from the lines between them (Ramer-Douglas-Peucker)
function fewest(P, eps) {
  const keep = new Uint8Array(P.length),
    st = [[0, P.length - 1]];
  keep[0] = keep[P.length - 1] = 1;
  while (st.length) {
    const [a, b] = st.pop();
    let worst = 0,
      at = -1;
    const ax = P[a].x,
      ay = P[a].y,
      dx = P[b].x - ax,
      dy = P[b].y - ay,
      l2 = dx * dx + dy * dy || 1e-12;
    for (let i = a + 1; i < b; i++) {
      const u = an01(((P[i].x - ax) * dx + (P[i].y - ay) * dy) / l2),
        d = Math.hypot(P[i].x - ax - dx * u, P[i].y - ay - dy * u);
      if (d > worst) {
        worst = d;
        at = i;
      }
    }
    if (worst > eps && at > 0) {
      keep[at] = 1;
      st.push([a, at], [at, b]);
    }
  }
  const out = [];
  for (let i = 0; i < P.length; i++) if (keep[i]) out.push(i);
  return out;
}
const anHasLine = (L, a, b) => L.some((l) => (l[0] === a && l[1] === b) || (l[0] === b && l[1] === a));
// marks -> a body. strokes: [{tool, pts:[{x,y,w,t}]}] (w: width of the mark there, t: seconds)
export function toAnatomy(strokes, name) {
  const nodes = [],
    lines = [];
  for (const s of strokes) {
    const P = s.pts;
    if (!P || !P.length || nodes.length >= MAXN) continue;
    let mw = 0;
    for (const p of P) mw += p.w;
    mw /= P.length;
    const keep = P.length > 1 ? fewest(P, Math.max(0.006, mw * 0.42)) : [0];
    // a closed mark (its end comes back to its start) joins up
    const closed = P.length > 8 && Math.hypot(P[0].x - P[P.length - 1].x, P[0].y - P[P.length - 1].y) < mw * 1.2;
    let prev = -1,
      first = -1;
    keep.forEach((i, n) => {
      const p = P[i];
      let id = -1;
      if (closed && n === keep.length - 1) id = first;
      // a node that falls inside one already there is that node: this is how marks join
      else
        for (let k = 0; k < nodes.length && id < 0; k++)
          if (k !== prev && Math.hypot(nodes[k].x - p.x, nodes[k].y - p.y) < Math.max(nodes[k].v, p.w / 2) * 0.9) id = k;
      // the start or end of a mark that lies on a line already there joins it: the line gets a node at that place
      if (id < 0 && (n === 0 || n === keep.length - 1) && nodes.length < MAXN)
        for (let k = 0; k < lines.length && id < 0; k++) {
          const [a, b] = lines[k];
          if (a === prev || b === prev) continue;
          const A = nodes[a],
            B = nodes[b],
            dx = B.x - A.x,
            dy = B.y - A.y,
            u = ((p.x - A.x) * dx + (p.y - A.y) * dy) / (dx * dx + dy * dy || 1e-12);
          if (u <= 0.02 || u >= 0.98) continue;
          const v = A.v + (B.v - A.v) * u,
            hx = A.x + dx * u,
            hy = A.y + dy * u;
          if (Math.hypot(p.x - hx, p.y - hy) > Math.max(v, p.w / 2) * 1.1) continue;
          id = nodes.length;
          nodes.push({ x: hx, y: hy, v });
          lines[k] = [a, id];
          lines.push([id, b]);
        }
      if (id < 0) {
        if (nodes.length >= MAXN) return;
        id = nodes.length;
        nodes.push({ x: p.x, y: p.y, v: anClampV(p.w / 2) });
      }
      if (first < 0) first = id;
      if (prev >= 0 && prev !== id && !anHasLine(lines, prev, id)) lines.push([prev, id]);
      prev = id;
    });
  }
  return { format: 'vrg-sandpet-anatomy', version: 1, name: String(name || 'Mine').slice(0, 40), nodes, lines };
}
// how the marks were made, and what that makes of the body
export function traitsOf(strokes) {
  let len = 0,
    time = 0,
    slow = 0,
    turn = 0,
    n = 0,
    wsum = 0,
    up = 0,
    down = 0,
    closed = 0,
    cy = 0,
    cn = 0;
  const lens = [],
    tools = {};
  for (const s of strokes) for (const p of s.pts) ((cy += p.y), cn++);
  cy /= cn || 1;
  for (const s of strokes) {
    const P = s.pts;
    tools[s.tool] = (tools[s.tool] || 0) + P.length;
    let l = 0;
    for (let i = 1; i < P.length; i++) {
      const d = Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y),
        dt = Math.max(1e-3, P[i].t - P[i - 1].t);
      l += d;
      time += dt;
      if (d / dt < 0.15) slow += dt;
      if (i > 1) {
        const a = Math.atan2(P[i].y - P[i - 1].y, P[i].x - P[i - 1].x) - Math.atan2(P[i - 1].y - P[i - 2].y, P[i - 1].x - P[i - 2].x);
        turn += Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
        n++;
      }
    }
    for (const p of P) {
      wsum += p.w;
      if (p.y > cy) up += p.w;
      else down += p.w;
    }
    len += l;
    lens.push(l);
    if (P.length > 8 && Math.hypot(P[0].x - P[P.length - 1].x, P[0].y - P[P.length - 1].y) < 0.08) closed++;
  }
  let alike = 0;
  for (let i = 0; i < lens.length; i++) for (let j = i + 1; j < lens.length; j++) if (Math.abs(lens[i] - lens[j]) < 0.25 * Math.max(lens[i], lens[j])) alike++;
  const k = strokes.length || 1,
    speed = an01(len / (time || 1) / 2.2), // 0 slow .. 1 fast
    steady = 1 - an01((turn / (n || 1) - 0.08) / 0.5), // 0 shaky .. 1 steady
    balance = 1 - Math.abs(up - down) / (up + down || 1), // 1 = as much above its middle as below
    pause = an01(slow / (time || 1)), // share of the time the hand all but stood
    round = closed / k,
    repeat = an01(alike / Math.max(1, (k * (k - 1)) / 2)),
    weight = an01(wsum / (cn || 1) / 0.12),
    tool = Object.keys(tools).sort((a, b) => tools[b] - tools[a])[0] || 'pen',
    words = [];
  words.push(speed > 0.6 ? 'quick' : speed < 0.25 ? 'slow' : 'even');
  words.push(steady > 0.7 ? 'steady' : steady < 0.4 ? 'shaky' : 'loose');
  if (pause > 0.35) words.push('hesitant');
  if (round > 0.5) words.push('closed');
  if (repeat > 0.5 && k > 2) words.push('repeating');
  words.push(weight > 0.6 ? 'heavy' : weight < 0.25 ? 'light' : 'middling');
  if (balance < 0.6) words.push('lopsided');
  return {
    speed,
    steady,
    balance,
    pause,
    round,
    repeat,
    weight,
    tool,
    words,
    // how the body holds its grains: a steady hand makes it firm, a shaky one restless; a quick hand makes the grains circle faster;
    // loose marks make it supple; wet paint leaves a mist, a highlighter a pale body, a heavy hand a darker one
    feel: {
      pull: 0.6 + 0.4 * steady,
      noise: 0.05 + 0.5 * (1 - steady) + 0.2 * pause,
      orbit: 0.5 + 1.7 * speed,
      white: tool === 'marker' ? 0.4 : 0.05 * (1 - weight),
      dark: 0.25 * Math.max(0, weight - 0.6),
      mist: (tool === 'wet' ? 0.5 : 0) + 0.3 * pause,
      flex: 0.25 + 0.75 * (1 - steady * (1 - round * 0.5)),
    },
    use: (TOOLS[tool] || TOOLS.pen).use, // what its limbs are like to begin with
    restless: an01(speed * 0.7 + (1 - steady) * 0.5),
  };
}
// limbs: one for every loose end of the body but its head, never fewer than 3 nor more than 9
export function limbsOf(A) {
  return Math.max(3, Math.min(9, limbRoots(A).ends));
}
// where its limbs grow from: the loose ends of the body (a node with one line), each pointing on the way its line was going.
// Its head is the node farthest forward; a limb never grows from the head. The longest loose ends come first, so with few limbs
// the far ends are served before the stubs. When there are fewer ends than limbs, the rest grow from its heaviest node, spread
// round it. Each root: {x, y, dx, dy, v, end} (end: false for one that grows from the heaviest node).
export function limbRoots(A, L) {
  const N = A.nodes,
    deg = new Uint8Array(N.length),
    nb = new Int32Array(N.length).fill(-1);
  for (const [a, b] of A.lines) {
    deg[a]++;
    deg[b]++;
    nb[a] = b;
    nb[b] = a;
  }
  let head = 0,
    heavy = 0;
  N.forEach((n, i) => {
    if (n.x > N[head].x + 1e-9 || (Math.abs(n.x - N[head].x) <= 1e-9 && n.y > N[head].y)) head = i;
    if (n.v > N[heavy].v) heavy = i;
  });
  const roots = [];
  N.forEach((n, i) => {
    if (deg[i] !== 1 || i === head) return;
    const m = N[nb[i]],
      l = Math.hypot(n.x - m.x, n.y - m.y) || 1;
    roots.push({ x: n.x, y: n.y, dx: (n.x - m.x) / l, dy: (n.y - m.y) / l, v: n.v, end: true, far: Math.hypot(n.x - N[head].x, n.y - N[head].y) });
  });
  roots.sort((a, b) => b.far - a.far);
  const ends = roots.length,
    want = L == null ? ends : L,
    extra = Math.max(0, want - ends),
    h = N[heavy];
  roots.length = Math.min(ends, want);
  for (let k = 0; k < extra; k++) {
    // spread round the heaviest node, away from the front
    const an = 3.14159 + ((k + 0.5) / extra - 0.5) * 4.4;
    roots.push({ x: h.x + Math.cos(an) * h.v * 0.8, y: h.y + Math.sin(an) * h.v * 0.8, dx: Math.cos(an), dy: Math.sin(an), v: h.v, end: false, far: 0 });
  }
  roots.ends = ends;
  return roots;
}
// changes by hand. grow: +1 a step larger, -1 a step smaller
export const growNode = (A, i, dir) => {
  if (A.nodes[i]) A.nodes[i].v = anClampV(A.nodes[i].v * (dir > 0 ? 1.3 : 1 / 1.3));
  return A;
};
export function addNode(A, x, y, from, v) {
  if (A.nodes.length >= MAXN) return -1;
  A.nodes.push({ x, y, v: anClampV(v || 0.05) });
  const id = A.nodes.length - 1;
  if (from >= 0 && A.nodes[from]) A.lines.push([from, id]);
  return id;
}
export function toggleLine(A, a, b) {
  if (a === b || !A.nodes[a] || !A.nodes[b]) return A;
  const k = A.lines.findIndex((l) => (l[0] === a && l[1] === b) || (l[0] === b && l[1] === a));
  if (k >= 0) A.lines.splice(k, 1);
  else A.lines.push([a, b]);
  return A;
}
export function removeNode(A, i) {
  if (!A.nodes[i]) return A;
  A.nodes.splice(i, 1);
  A.lines = A.lines.filter((l) => l[0] !== i && l[1] !== i).map((l) => [l[0] > i ? l[0] - 1 : l[0], l[1] > i ? l[1] - 1 : l[1]]);
  return A;
}
export const nodeAt = (A, x, y, slack) => {
  let best = -1,
    bd = 1e9;
  A.nodes.forEach((n, i) => {
    const d = Math.hypot(n.x - x, n.y - y) - n.v;
    if (d < (slack || 0) && d < bd) ((bd = d), (best = i));
  });
  return best;
};
// a body from a skeleton already there (the trunk's bones, seen from the side), to start from one of its forms
export function fromSkeleton(K, name) {
  const A = { format: 'vrg-sandpet-anatomy', version: 1, name: String(name || 'Mine'), nodes: [], lines: [] },
    put = (x, y, v) => {
      for (let k = 0; k < A.nodes.length; k++) if (Math.hypot(A.nodes[k].x - x, A.nodes[k].y - y) < 0.02) return k;
      if (A.nodes.length >= MAXN) return -1;
      A.nodes.push({ x, y, v: anClampV(v) });
      return A.nodes.length - 1;
    };
  for (let b = 0; b < K.n; b++) {
    if (K.kind[b] !== 0) continue;
    const o = b * 3,
      a = put(K.a[o], K.a[o + 1], K.ra[b]),
      c = put(K.b[o], K.b[o + 1], K.rb[b]);
    if (a >= 0 && c >= 0 && a !== c && !anHasLine(A.lines, a, c)) A.lines.push([a, c]);
  }
  return A;
}
// the body as bones. add(ax,ay,az,bx,by,bz,ra,rb). It breathes a little, each node in its own time.
export function anatomyBones(A, t, add) {
  const N = A.nodes,
    oy = (i) => 0.008 * Math.sin(t * 1.3 + i * 1.7),
    oz = (i) => 0.012 * Math.sin(t * 0.9 + i * 2.3),
    used = new Uint8Array(N.length);
  for (const [a, b] of A.lines) {
    add(N[a].x, N[a].y + oy(a), oz(a), N[b].x, N[b].y + oy(b), oz(b), N[a].v, N[b].v);
    used[a] = used[b] = 1;
  }
  N.forEach((n, i) => {
    if (!used[i]) add(n.x, n.y + oy(i), oz(i), n.x, n.y + oy(i), oz(i), n.v, n.v);
  });
}
export const packAnatomy = (A) => ({
  format: 'vrg-sandpet-anatomy',
  version: 1,
  name: A.name,
  nodes: A.nodes.map((n) => ({ x: Math.round(n.x * 1000) / 1000, y: Math.round(n.y * 1000) / 1000, v: Math.round(n.v * 1000) / 1000 })),
  lines: A.lines.map((l) => [l[0], l[1]]),
});
// a reader refuses what it does not know, and anything that would not make a sound body
export function readAnatomy(o) {
  if (!o || o.format !== 'vrg-sandpet-anatomy' || o.version !== 1 || !Array.isArray(o.nodes) || !Array.isArray(o.lines)) return null;
  if (!o.nodes.length || o.nodes.length > MAXN) return null;
  const nodes = o.nodes.map((n) => ({ x: Math.max(-0.9, Math.min(0.9, +n.x || 0)), y: Math.max(-0.9, Math.min(0.9, +n.y || 0)), v: anClampV(n.v) })),
    lines = [];
  for (const l of o.lines)
    if (Array.isArray(l) && Number.isInteger(l[0]) && Number.isInteger(l[1]) && nodes[l[0]] && nodes[l[1]] && l[0] !== l[1] && !anHasLine(lines, l[0], l[1]))
      lines.push([l[0], l[1]]);
  return { format: 'vrg-sandpet-anatomy', version: 1, name: String(o.name || 'Mine').slice(0, 40), nodes, lines };
}
