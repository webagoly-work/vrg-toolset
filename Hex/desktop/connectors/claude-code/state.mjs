// state.mjs: what a session is doing now, and whether that is known or guessed. Pure.
//   'waiting' it needs the person · 'running' · 'idle' the turn is over, the next word is the person's · 'ended' its program has closed
// Three witnesses, the best first:
//   1. the screen of Hex's own terminal (own), 2. Claude Code's own list, `claude agents --json` (agent), 3. the session record (f).
// A record alone cannot tell a command that waits for permission from one that is still running: both are a call without a result.
// The VRG Asztal read every such Bash call as "running" for hours (ASZTAL2-NIGHT-REPORT.md, F1). Here the list settles it, and without
// the list a long silent call becomes "maybe waiting", marked as a guess (sure: false).
const S = 1000, MIN = 60 * S, DAY = 24 * 60 * MIN;
export const LIST_FRESH = 75 * S;                                    // an older answer of `claude agents` is not used
const QUICK = 10 * S, LONG = 60 * S, SHELL_LIMIT = 120 * S, QUIET = 10 * MIN;
const SHELL = /^(Bash|PowerShell)$/, HELPER = /^(Agent|Task|Workflow)$/, SLOW = /^(WebFetch|WebSearch|Monitor|Skill|mcp__.*)$/;
const NEVER_ASKS = ['bypassPermissions', 'dontAsk'];
const FOR = { 'permission prompt': 'permission', 'sandbox request': 'permission', 'input needed': 'question', 'dialog open': 'dialog', 'worker request': 'question' };

const is = (state, why, sure = true) => ({ state, why, sure });

export function stateOf({ f, own = null, agent = null, listAt = 0, helperAt = 0, now }) {
  if (own && own.alive && own.prompt) return is('waiting', 'prompt');
  const seen = f ? f.lastAt : 0;
  if (agent && now - listAt < LIST_FRESH) {
    const moved = seen > listAt;                                    // the record has news from after the list was asked for
    const s = agent.status || { working: 'busy', blocked: 'waiting' }[agent.state] || 'gone';
    if (s === 'gone') return is('ended', agent.state === 'failed' ? 'failed' : 'closed');
    if (!moved) {
      if (s === 'waiting') return is('waiting', f && f.ask ? 'question' : FOR[agent.waitingFor] || 'dialog');
      if (s === 'idle') return is('idle', 'done');
      return is('running', f && f.pending.length ? 'tool' : 'turn');
    }
  } else if (own && !own.alive) return is('ended', own.cut && !(f && f.turn === 'closed') ? 'cut' : 'closed');
  // only a terminal session is surely on the list while it lives; for the others its absence says nothing
  else if (!own && f && f.entry === 'cli' && now - listAt < LIST_FRESH && seen < listAt - 5 * S) return is('ended', f.turn === 'open' ? 'cut' : 'closed');
  if (!f || !f.turn) return own && own.alive ? is('running', 'start', false) : is(now - seen > DAY ? 'ended' : 'idle', 'unknown', false);
  return fromRecord(f, helperAt, now, !!(own && own.alive));
}

function fromRecord(f, helperAt, now, alive) {
  const quiet = now - Math.max(f.lastAt, helperAt);
  if (!alive && quiet > DAY) return is('ended', 'old', false);
  if (f.turn === 'closed') return is('idle', 'done');
  if (f.ask) return is('waiting', 'question');
  if (f.pending.some(p => p.tool === 'ExitPlanMode')) return is('waiting', 'plan');
  let r = null;
  for (const p of f.pending) {
    const age = now - p.at;
    if (HELPER.test(p.tool)) { if (now - helperAt < 2 * MIN) return is('running', 'helper'); continue; }
    if (NEVER_ASKS.includes(f.mode)) continue;
    if (SHELL.test(p.tool) && age > (p.limit || SHELL_LIMIT) + 15 * S) r = is('waiting', 'late', false);   // past the command's own time limit
    else if (age > (SHELL.test(p.tool) || SLOW.test(p.tool) ? LONG : QUICK)) r = r || is('waiting', 'maybe', false);
  }
  if (r) return r;
  if (quiet > QUIET) return f.pending.length ? is('running', 'quiet', false) : is('idle', 'quiet', false);
  return is('running', f.pending.length ? 'tool' : 'turn', quiet < LONG);
}

// where the session lives, so where it can be answered
export function placeOf({ f, own, agent }) {
  if (own && (own.alive || !agent)) return 'hex';
  if (agent && agent.kind === 'background') return 'background';
  const e = (f && f.entry) || '';
  if (/desktop/.test(e)) return 'desktop';
  if (/vscode|jetbrains|ide/.test(e)) return 'editor';
  if (/^sdk|^mcp|action/.test(e)) return 'program';
  return e === 'cli' ? 'terminal' : 'other';
}
