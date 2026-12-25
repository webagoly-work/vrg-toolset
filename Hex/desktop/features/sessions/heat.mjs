// heat.mjs: the living strip of a session: its last 8 minutes as a small fire, one column for 20 seconds, the newest on the right.
// The lower half of a column is measured: how much the session did in it. The upper half is the flame: a neighbour's heat, a little cooler,
// picked at random, so it flickers while there is something to burn. A cold right end is a session that has stopped.
// Origin: tools/living/strip.js (the strip of the VRG terminals), rewritten for Hex; the test holds the two to the same measure.
// Used by the connector (add, kept) and by the page (columns, paint).
export const SLICE = 20_000, COLS = 24, MAX = 36, WINDOW = SLICE * COLS;
const POINTS = { commit: 18, edit: 9, cmd: 6, spawn: 6, tool: 4.5, read: 3, text: 3, error: 3, think: 1.5 };

function kindOf(part) {
  if (part.type === 'text') return 'text';
  if (part.type === 'thinking') return 'think';
  if (part.type === 'tool_result') return part.is_error ? 'error' : '';
  if (part.type !== 'tool_use') return '';
  const tool = String(part.name || '');
  if (/^(Edit|Write|MultiEdit|NotebookEdit)$/.test(tool)) return 'edit';
  if (/^(Bash|PowerShell)$/.test(tool)) return /\bgit\b[^|;&\n]*\scommit\b/.test(String(part.input?.command ?? '')) ? 'commit' : 'cmd';
  return /^(Read|Grep|Glob)$/.test(tool) ? 'read' : /^(Agent|Task)$/.test(tool) ? 'spawn' : 'tool';
}

// ---- the connector's half. heat: Map of slice number → [points, 1 if something failed in it]
export function add(heat, at, part) {
  const kind = kindOf(part), no = Math.floor(at / SLICE);
  if (!at || !kind) return;
  const c = heat.get(no) || [0, 0];
  heat.set(no, [Math.min(MAX, c[0] + POINTS[kind]), kind === 'error' ? 1 : c[1]]);
}
// → [[slice number, points, failed], …], only the last 8 minutes of the record. Absolute numbers: they change only when something happens.
export function kept(heat) {
  const last = Math.max(...heat.keys());
  return [...heat].filter(([no]) => no > last - COLS).sort((a, b) => a[0] - b[0]).map(([no, [points, bad]]) => [no, points, bad]);
}

// ---- the page's half
export function columns(heat, now) {
  const fuel = Array(COLS).fill(0), bad = Array(COLS).fill(false), first = Math.floor(now / SLICE) - COLS + 1;
  for (const [no, points, failed] of heat || []) if (no >= first && no < first + COLS) { fuel[no - first] = points; bad[no - first] = !!failed; }
  return { fuel, bad, lit: fuel.some(Boolean) };
}
export const flameOf = (fuel, rand = Math.random) => fuel.map((f, c) => Math.max(0, fuel[Math.min(COLS - 1, c + Math.floor(rand() * 2))] - Math.floor(rand() * 4) * 2));

// only colours of the look: from the empty track through "running" to ink. Red stays what it is everywhere in HEX: something failed.
const HALF = MAX / 2, mix = (a, part, b) => `color-mix(in oklab, var(${a}) ${Math.round(part * 100)}%, var(${b}))`;
export const colour = h => (h <= 0 ? 'var(--hx-hair)' : h <= HALF ? mix('--hx-run', .25 + .75 * h / HALF, '--hx-hair') : mix('--hx-ink', (h - HALF) / HALF, '--hx-run'));
const cells = list => `linear-gradient(90deg, ${list.map((c, i) => `${c} ${(i * 100 / COLS).toFixed(3)}% ${((i + 1) * 100 / COLS).toFixed(3)}%`).join(', ')})`;
// calm: nothing flickers, both halves show the measure. → is there anything in the last 8 minutes
export function paint(node, heat, now, calm) {
  const { fuel, bad, lit } = columns(heat, now);
  const above = cells((calm ? fuel : flameOf(fuel)).map(colour)), below = cells(fuel.map((h, c) => (bad[c] ? 'var(--hx-stop)' : colour(h))));
  node.style.background = `${above} top / 100% 50% no-repeat, ${below} bottom / 100% 50% no-repeat`;
  return lit;
}
