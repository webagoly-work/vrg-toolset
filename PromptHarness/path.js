// path.js — Kokpit (PromptHarness): the Path view's model (WP-68). The prompt is the current; it enters on the left (or the top), runs
// through every harness element a Claude session puts it through, and leaves into the session. Pure: no DOM, no I/O.
//   const P = require('./path.js')(require('./engine.js')(require('./catalog.js')))  |  window.VRGHarnessPath (on window.VRGHarness)
//   P.path(workspace, gate?, env?) → { stations:[{ id, label, glyph, family, state, detail, items:[{ label, state }], from:[switch ids] }],
//                                      strip:[{ slot, chars, sections:[section ids] }], total }
//     state: 'on' (ticked, lit) | 'off' (does not apply: the path passes it by) | 'unknown' (no source yet: hollow, never ticked)
//            | 'warn' (applies, with a soft problem) | 'block' (a hard conflict)
//     gate:  the Vezérlő's gate.analyze reply ({ verdict, effective, score, threshold, anchors, signals, cwd }) or null (standalone page)
//     env:   main's kokpit.env reply ({ hooks:[{ event, name, scope }], mode:{ repo, free }, accounts:[…], account? }) or null
// glyph: a Fényjel pixel icon name (shared/fenyjel/icons.js) where one fits, else a two-letter monogram.
// Every tick comes from a real source (the workspace, the gate, env). Nothing is guessed: a station without its source is 'unknown'.
// No paths travel: env carries hook names, the gate carries anchor titles, the workspace carries switch ids.
(function (root) {
  'use strict';

  const SLOT_HU = { head: 'Legelöl', pre: 'Kérés előtt', task: 'Kérés', mid: 'Kérés közepén', post: 'Kérés után', tail: 'Legvégén' };
  const VERDICT_HU = { context: 'VRG-kontextus', independent: 'önálló', unsure: 'bizonytalan' };
  const MODE_HU = { default: 'alap (mindenre kérdez)', acceptEdits: 'szerkesztést elfogad', plan: 'csak terv', dontAsk: 'nem kérdez (csak az engedélyezett)', bypassPermissions: 'minden engedélyezve', auto: 'automatikus' };
  const TARGET_HU = { desktop: 'asztali app / CLI', remote: 'telefon / távoli', web: 'böngésző (claude.ai)' };
  const KIND_HU = { mid: 'közbeszúrt', post: 'utóprompt' };
  // the permission switches that ask for more than a mode lets a session do without asking
  const ACTING = ['perm.edit', 'perm.run', 'perm.install', 'perm.delete', 'perm.commit', 'perm.push'];
  const MODE_DENIES = { plan: ACTING, dontAsk: ACTING };

  function make(E) {
    const C = E.C;
    const SEC = new Map(C.SECTIONS.map(s => [s.id, s]));
    const secOf = id => C.SECTIONS.find(s => s.options.some(o => o.id === id));
    const st = (id, label, glyph, family, state, detail, items = [], from = []) => ({ id, label, glyph, family, state, detail, items, from });

    // the switches each section has on (with what `requires` pulls in), the sliders not counted: they always write a line
    function bySection(pick) {
      const on = E.closure(pick).on, out = new Map();
      for (const id of on) { const s = secOf(id); if (s) (out.get(s.id) || out.set(s.id, []).get(s.id)).push(id); }
      for (const [sid, list] of Object.entries(pick.custom || {})) if (list.length && SEC.has(sid)) out.set(sid, out.get(sid) || []);
      return { on, out };
    }

    function sectionsStation(pr) {
      const { on, out } = bySection(pr.pick);
      const items = C.SECTIONS.map(s => {
        const n = (out.get(s.id) || []).length + ((pr.pick.custom || {})[s.id] || []).length;
        return { label: s.hu + (n ? ' ' + n : ''), state: n ? 'on' : 'off', section: s.id };
      });
      const n = items.filter(i => i.state === 'on').length;
      return st('sections', 'Kokpit-szakaszok', 'control', 'run', n ? 'on' : 'off', n ? n + ' szakaszban van bekapcsolt kapcsoló' : 'Még nincs bekapcsolt kapcsoló.', items, [...on]);
    }

    function conflictsStation(pr) {
      const chk = E.check(pr.pick);
      const hard = chk.warnings.filter(w => w.hard), soft = chk.warnings.filter(w => !w.hard);
      const ids = [...new Set(chk.warnings.flatMap(w => w.ids))];
      const items = chk.warnings.map(w => ({ label: w.why, state: w.hard ? 'block' : 'warn' }));
      if (hard.length) return st('conflicts', 'Ütközések', 'ÜT', 'alert', 'block', hard.length + ' kemény ütközés' + (soft.length ? ', ' + soft.length + ' figyelmeztetés' : ''), items, ids);
      if (soft.length) return st('conflicts', 'Ütközések', 'ÜT', 'alert', 'warn', soft.length + ' figyelmeztetés', items, ids);
      return st('conflicts', 'Ütközések', 'ÜT', 'alert', 'on', 'Nincs ellentmondás.', [], []);
    }

    function gateStation(gate) {
      if (!gate || gate.ok === false) return st('gate', 'Előszűrő', 'ES', 'know', 'unknown', gate && gate.hu ? gate.hu : 'nem ismert: csak a Vezérlőben fut', [], []);
      const eff = gate.effective || gate.verdict;
      const pct = x => Math.round((Number(x) || 0) * 100) + '%';
      const detail = (VERDICT_HU[gate.verdict] || gate.verdict) + (eff !== gate.verdict ? ' → ' + (VERDICT_HU[eff] || eff) + ' (kézzel)' : '') +
        ' · ' + pct(gate.score) + (gate.threshold != null ? ' / küszöb ' + pct(gate.threshold) : '');
      const items = (gate.anchors || []).slice(0, 6).map(a => ({ label: a.title || a.id, state: 'on' }));
      return st('gate', 'Előszűrő', 'ES', 'know', eff === 'unsure' ? 'warn' : 'on', detail, items, []);
    }

    function folderStation(pr, gate) {
      const none = E.closure(pr.pick).on.has('ctx.none'), rules = E.closure(pr.pick).on.has('ctx.rules');
      const from = [none ? 'ctx.none' : null, rules ? 'ctx.rules' : null].filter(Boolean);
      if (!gate || gate.ok === false || !gate.cwd) return st('folder', 'Mappa / CLAUDE.md', 'MD', 'sys', 'unknown', 'nem ismert: az Előszűrő dönti el', [
        { label: 'repó (VRG, CLAUDE.md)', state: 'unknown' }, { label: 'kontextus nélküli mappa', state: 'unknown' }], from);
      const repo = gate.cwd === 'repo';
      const items = [{ label: 'repó (VRG, CLAUDE.md)', state: repo ? 'on' : 'off' }, { label: 'kontextus nélküli mappa', state: repo ? 'off' : 'on' }];
      if (repo && none) return st('folder', 'Mappa / CLAUDE.md', 'MD', 'sys', 'warn', 'A repóban indul, pedig a Kokpit szerint nincs projektkontextus (betölti a CLAUDE.md-t).', items, from);
      if (!repo && rules) return st('folder', 'Mappa / CLAUDE.md', 'MD', 'sys', 'warn', 'Kontextus nélküli mappában indul: ott nincs CLAUDE.md, amit a „Házirend” kapcsoló kér.', items, from);
      return st('folder', 'Mappa / CLAUDE.md', 'MD', 'sys', 'on', repo ? 'A repóban indul: a CLAUDE.md betöltődik.' : 'Kontextus nélküli mappában indul: nincs VRG-kontextus.', items, from);
    }

    function hooksStation(env, gate) {
      if (!env || !Array.isArray(env.hooks)) return st('hooks', 'Hookok', 'HK', 'run', 'unknown', 'nem ismert: a beállításfájlokat csak az Asztal olvassa', [], []);
      const cwd = gate && gate.ok !== false ? gate.cwd : null;
      const items = env.hooks.map(h => {
        const applies = h.scope === 'user' ? 'on' : cwd === 'repo' ? 'on' : cwd === 'free' ? 'off' : 'unknown';   // a project hook runs only in the repo
        return { label: h.event + ' · ' + h.name, state: applies };
      });
      if (!items.length) return st('hooks', 'Hookok', 'HK', 'run', 'off', 'Nincs beállított hook.', [], []);
      const n = items.filter(i => i.state === 'on').length;
      return st('hooks', 'Hookok', 'HK', 'run', n ? 'on' : items.some(i => i.state === 'unknown') ? 'unknown' : 'off', n + ' hook fut ebben a mappában', items, []);
    }

    function permsStation(pr, env, gate) {
      const on = E.closure(pr.pick).on;
      const asked = (SEC.get('perm') ? SEC.get('perm').options : []).filter(o => on.has(o.id)).map(o => o.id);
      const items = asked.map(id => ({ label: E.label(id), state: 'on' }));
      const modes = env && env.mode && typeof env.mode === 'object' ? env.mode : null;
      if (!modes) return st('perms', 'Engedélyek', 'vault', 'sys', 'unknown', 'Indulási mód: nem ismert' + (asked.length ? ' · a Kokpit ' + asked.length + ' engedélyt kér' : ''), items, asked);
      const cwd = gate && gate.ok !== false ? gate.cwd : null;
      const mode = (cwd === 'free' ? modes.free : modes.repo) || 'default';
      const denied = asked.filter(id => (MODE_DENIES[mode] || []).includes(id));
      for (const it of items) if (denied.some(id => E.label(id) === it.label)) it.state = 'warn';
      const detail = 'Indulási mód: ' + (MODE_HU[mode] || mode) + (cwd ? '' : ' (a repóban)') + (denied.length ? ' · ezt a mód nem engedi: ' + denied.map(E.label).join(', ') : '');
      return st('perms', 'Engedélyek', 'vault', 'sys', denied.length ? 'warn' : 'on', detail, items, asked);
    }

    function skillsStation(pr, gate) {
      const a = pr.attach || {};
      const items = [...(a.skills || []).map(s => ({ label: 'skill: ' + s, state: 'on' })), ...(a.agents || []).map(g => ({ label: 'ügynök: ' + g, state: 'on' }))];
      const known = gate && gate.ok !== false;
      if (known) for (const s of (gate.signals || []).filter(x => x.kind === 'codephrase')) items.push({ label: s.text, state: 'on' });
      else items.push({ label: 'GO-kódszó: nem ismert', state: 'unknown' });
      const n = items.filter(i => i.state === 'on').length;
      return st('skills', 'Skillek / GO', 'GO', 'know', n ? 'on' : known ? 'off' : 'unknown', n ? n + ' találat' : known ? 'Nincs GO-kódszó vagy skill a kérésben.' : 'nem ismert: az Előszűrő keresi', items, []);
    }

    function memoryStation(pr, gate, env) {
      const on = E.closure(pr.pick).on;
      const asked = on.has('ctx.stack');
      const items = [];
      if (asked) items.push({ label: 'Rétegverem-keresés (kapcsoló)', state: 'on' });
      const known = gate && gate.ok !== false;
      const stack = known ? (gate.anchors || []).filter(x => x.source === 'stack') : [];
      for (const x of stack.slice(0, 5)) items.push({ label: x.title || x.id, state: 'on' });
      if (!known) items.push({ label: 'Verem-horgonyok: nem ismert', state: 'unknown' });
      if (env && typeof env.memory === 'boolean') items.push({ label: 'memória-index', state: env.memory ? 'on' : 'off' });
      else items.push({ label: 'memória-index: nem ismert', state: 'unknown' });
      const n = items.filter(i => i.state === 'on').length;
      return st('memory', 'Memória / Verem', 'stack', 'know', n ? 'on' : items.some(i => i.state === 'unknown') ? 'unknown' : 'off',
        stack.length ? stack.length + ' horgony a Rétegveremben' : asked ? 'A kapcsoló a Rétegvermet kéri.' : known ? 'Nincs Verem-horgony' + (env && typeof env.memory === 'boolean' ? '.' : '; a memória-index nem ismert.') : 'nem ismert', items, asked ? ['ctx.stack'] : []);
    }

    function targetStation(ws, env) {
      const later = ws.prompts.slice(1);
      const items = [{ label: TARGET_HU[ws.target] || ws.target, state: 'on' }];
      const acc = env && (env.account === 'A' || env.account === 'B') ? env.account : null;
      items.push(acc ? { label: acc + ' fiók', state: 'on' } : { label: 'fiók: nem ismert', state: 'unknown' });
      for (const k of ['mid', 'post']) { const n = later.filter(p => p.kind === k).length; if (n) items.push({ label: '+ ' + n + ' ' + KIND_HU[k], state: 'on' }); }
      return st('target', 'Claude', 'claude', 'know', 'on', (TARGET_HU[ws.target] || ws.target) + (acc ? ' · ' + acc + ' fiók' : '') + (later.length ? ' · még ' + later.length + ' prompt' : ''), items, []);
    }

    // the assembled prompt's slots in order, consecutive parts of one slot merged; each with the sections that wrote it
    function strip(pr, target) {
      const a = E.assemble(pr, { target });
      const { out } = bySection(pr.pick);
      const sliderSec = new Set(C.SECTIONS.filter(s => s.options.some(o => o.type === 'slider' && (o.steps[E.sliderAt(E.clean(pr.pick), o.id)] || {}).text)).map(s => s.id));
      const slotOf = s => ((pr.slots || {})[s.id]) || s.slot;
      const secs = slot => C.SECTIONS.filter(s => slotOf(s) === slot && (out.has(s.id) || sliderSec.has(s.id))).map(s => s.id);
      const att = Object.values(pr.attach || {}).some(x => Array.isArray(x) && x.length);
      const res = [];
      for (const p of a.parts) {
        const last = res[res.length - 1];
        if (last && last.slot === p.slot) { last.chars += p.text.length + 2; continue; }
        res.push({ slot: p.slot, hu: SLOT_HU[p.slot] || p.slot, chars: p.text.length, sections: p.slot === 'task' ? [] : [...secs(p.slot), ...(p.slot === 'mid' && att ? ['attach'] : [])] });
      }
      return { parts: res, total: a.text.length };
    }

    function path(workspace, gate, env) {
      const ws = E.readWorkspace(workspace) || E.workspace();
      const pr = ws.prompts[ws.active];
      const g = gate && typeof gate === 'object' ? gate : null, e = env && typeof env === 'object' ? env : null;
      const stations = [sectionsStation(pr), conflictsStation(pr), gateStation(g), folderStation(pr, g), hooksStation(e, g), permsStation(pr, e, g),
        skillsStation(pr, g), memoryStation(pr, g, e), targetStation(ws, e)];
      const s = strip(pr, ws.target);
      return { stations, strip: s.parts, total: s.total };
    }

    // a click on a station: the board section it scrolls to (if the board has one for it) and a one-line explanation
    const NOTES = {
      sections: 'A bekapcsolt kapcsolók szakaszai: a tábla az elsőhöz görget.',
      conflicts: 'Az ütközések a jobb oldalon vannak, mindegyikhez egy „Helyette” gombbal.',
      gate: 'Az Előszűrő dönti el, kell-e VRG-kontextus és hol induljon a munkamenet; küldéskor a Vezérlőben újra felöltözteti a promptot.',
      folder: 'Kontextusos kérés a repóban indul és betölti a CLAUDE.md-t; önálló kérés egy CLAUDE.md nélküli mappában.',
      hooks: 'A hookok a Claude Code beállításfájljaiból futnak: a fiókéi minden mappában, a repóéi csak a repóban.',
      perms: 'Az indulási mód a beállításfájlokból jön; a Kokpit Engedélyek kapcsolói csak szövegként kérik az engedélyt.',
      skills: 'GO-kódszó vagy skill a kérésben: a munkamenet ezekből tudja, melyik munkavonalat vagy skillt töltse be.',
      memory: 'A Rétegverem horgonyai és a memória-index: innen tájékozódik a munkamenet, mielőtt fájlt nyit.',
      target: 'Ide megy a prompt: a cél (asztali / telefon / böngésző), a fiók és a sorban következő promptok.',
    };
    function explain(station, workspace) {
      const s = station || {};
      let section = null;
      if (s.id === 'sections') { const it = (s.items || []).find(i => i.state === 'on'); section = it ? it.section : null; }
      else if (s.id === 'perms') section = 'perm';
      else if (s.id === 'memory' || s.id === 'folder') section = 'ctx';
      else if (s.id === 'conflicts' && s.from && s.from.length) { const sec = secOf(s.from[0]); section = sec ? sec.id : null; }
      const ws = workspace ? E.readWorkspace(workspace) : null;
      const RANK = { alap: 0, halado: 1, pro: 2 };
      if (section && ws && SEC.get(section).group === 'flow' && RANK[SEC.get(section).level] > RANK[ws.level]) section = null;   // locked at this level
      return { id: s.id, text: (s.label ? s.label + ': ' : '') + (s.detail ? s.detail + ' — ' : '') + (NOTES[s.id] || ''), section };
    }

    return { path, explain, NOTES, SLOT_HU };
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = make;
  if (root && root.VRGHarness) root.VRGHarnessPath = make(root.VRGHarness);
})(typeof window !== 'undefined' ? window : null);
