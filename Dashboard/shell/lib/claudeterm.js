// claudeterm.js — Claude Code in an embedded terminal pane (WP-16). The pty manager (WP-14) does the spawning; this module picks the
// profile (claude-a / claude-b), passes the first prompt as ONE argv item (never typed into the pty) and tells the frame to show the term.
//   const ct = createClaudeTerm({ pty, emit, env, expand, log, repo });
//   ct.open({ account: 'A'|'B', cwd, firstPrompt?, extraArgs? }) → { term, title, prof, account } | { ok:false, err, hu }
//   ct.resume(account, session) → the same, in `repo`, with  --resume <session>  (WP-24)
//   emit('layout', 'open', { kind: 'term', term, prof })
//   ct.linked() → [{ term, account, session }]   ct.screen(term) → its last output   ct.write(term, bytes) → bool   (WP-63 Munkamenet-figyelő:
//   open({ session }) names the transcript a terminal runs: --session-id for a new one, --resume for an old one)
//   open({ launch: { view, session, title } }) → the event carries `launch`: the page puts the terminal in the centre of that Lap preset
//   (`--open-claude`, lib/openclaude.js)    ct.show(term, launch?) → the same event again for a running terminal, with its replay
// VRG_CLAUDE_BIN (tests only, CONTRACT §4.9) replaces the profile exe: use withBinOverride(profiles, env, expand) when building the pty manager.
// A `.js` value runs through node ({node}) with the script as the first argument.
'use strict';
const path = require('path');

const PROFILES = { A: 'claude-a', B: 'claude-b' };
const MAX_PROMPT = 4000;
const MAX_DRESSED = 12000;                                    // the Vezérlő's dressed prompt (WP-52): the user's text + the Előszűrő's harness
const SESSION_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;

// the exe override of the test binary: { exe, lead } or null
function binOverride(env, expand = s => s) {
  const bin = env && env.VRG_CLAUDE_BIN;
  if (typeof bin !== 'string' || !bin || !path.isAbsolute(bin)) return null;
  if (/\.js$/i.test(bin)) return { exe: expand('{node}'), lead: [bin] };
  return { exe: bin, lead: [] };
}

// profiles with the claude-* exe replaced by VRG_CLAUDE_BIN (a copy; the list is returned unchanged when the variable is not set)
function withBinOverride(profiles, env, expand) {
  const o = binOverride(env, expand);
  if (!o) return profiles;
  return (profiles || []).map(p => (p && /^claude-[ab]$/.test(p.id) ? { ...p, exe: o.exe } : p));
}

function createClaudeTerm({ pty, emit = () => {}, env = process.env, expand = s => s, log = () => {}, repo }) {
  const links = new Map();                                    // term id → { account, session } (WP-63)
  const replay = new Map();                                   // term id → last output (≤ 64 KB), for a pane that attaches late
  if (pty && pty.on) {
    pty.on('data', m => { if (replay.has(m.term)) replay.set(m.term, (replay.get(m.term) + m.data).slice(-65536)); });
    pty.on('exit', m => { replay.delete(m.term); links.delete(m.term); profs.delete(m.term); });
  }

  // launch = { view, session, title } (lib/openclaude.js, `--open-claude`): the page shows the terminal in that Lap preset's centre window
  const launchOf = l => (l && typeof l === 'object' && typeof l.view === 'string' && /^[a-z0-9-]{0,24}$/.test(l.view)
    ? { view: l.view, session: typeof l.session === 'string' && SESSION_RE.test(l.session) ? l.session : '', title: typeof l.title === 'string' ? l.title.slice(0, 40) : '' } : null);
  const profs = new Map();                                    // term id → profile, for show()

  function open({ account, cwd, firstPrompt, extraArgs, deco, maxPrompt, session, launch } = {}) {
    const acc = account === 'B' ? 'B' : 'A';
    const prof = PROFILES[acc];
    const limit = Number.isInteger(maxPrompt) && maxPrompt > MAX_PROMPT && maxPrompt <= MAX_DRESSED ? maxPrompt : MAX_PROMPT;   // WP-52: a dressed prompt is longer
    if (firstPrompt !== undefined && (typeof firstPrompt !== 'string' || !firstPrompt || firstPrompt.length > limit))
      return { ok: false, err: 'bad-request', hu: 'Érvénytelen kezdő kérés.' };
    const o = binOverride(env, expand);
    const args = [...(o ? o.lead : []), ...(Array.isArray(extraArgs) ? extraArgs.filter(x => typeof x === 'string') : [])];
    if (firstPrompt !== undefined) args.push(firstPrompt);   // one argv item, exactly as D2 does
    const r = pty.open(prof, cwd, { args });
    if (!r || !r.term) { log('claudeterm', 'refused', r && r.err); return r || { ok: false, err: 'error', hu: 'A terminál nem indult el.' }; }
    replay.set(r.term, '');
    profs.set(r.term, prof);
    if (typeof session === 'string' && /^[0-9a-f-]{36}$/.test(session)) links.set(r.term, { account: acc, session });
    const l = launchOf(launch);
    emit('layout', 'open', { kind: 'term', term: r.term, prof, ...(deco && typeof deco === 'object' ? { deco } : {}), ...(l ? { launch: l } : {}) });   // deco: WP-51 board labels
    return { term: r.term, title: r.title, prof, account: acc };
  }

  // a terminal this module opened, sent to the page again (a reloaded page adopts it): its last output comes along as `replay`
  function show(term, launch) {
    if (typeof term !== 'string' || !replay.has(term)) return { ok: false, err: 'not-found' };
    const l = launchOf(launch);
    emit('layout', 'open', { kind: 'term', term, prof: profs.get(term) || 'claude-a', replay: replay.get(term), ...(l ? { launch: l } : {}) });
    return { term };
  }

  // "Folytatás terminálban" (WP-24): the side chat's session continues in an embedded Claude terminal, `--resume <session>` as two argv items
  function resume(account, session) {
    if (typeof session !== 'string' || !SESSION_RE.test(session)) return { ok: false, err: 'bad-request', hu: 'Érvénytelen munkamenet.' };
    if (typeof repo !== 'string' || !path.isAbsolute(repo)) return { ok: false, err: 'error', hu: 'A terminál nem indult el.' };
    return open({ account, cwd: repo, extraArgs: ['--resume', session], session });
  }

  const linked = () => [...links].map(([term, l]) => ({ term, account: l.account, session: l.session }));
  const write = (term, bytes) => !!(links.has(term) && pty && pty.write && pty.write(term, bytes));
  return { open, resume, show, replay: id => replay.get(id) || '', linked, screen: id => replay.get(id) || '', write };
}

module.exports = { createClaudeTerm, withBinOverride, binOverride, PROFILES };
