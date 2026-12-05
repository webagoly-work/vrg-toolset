// engine.js — Kokpit (PromptHarness): the rules of the switches and the "dressing" of a prompt. No I/O, no DOM.
//   const E = require('./engine.js')(catalog)  |  window.VRGHarness (built on window.VRGHarnessCatalog)
//   E.blank()                                   → a pick { on:[], single:{}, sliders:{}, custom:{} }
//   E.toggle(pick, id) / E.slide(pick, id, i)   → a new pick (a single-choice section keeps one; requires are added with it)
//   E.check(pick)                               → { blocked:{ id:{ by, why } }, warnings:[{ ids, why, instead, fix }], added:[{ id, because }] }
//   E.swap(pick, id)                            → the pick with `id` on and whatever blocked it off (the "take this instead" button)
//   E.applyFix(pick, fix)                       → a warning's suggested change applied
//   E.assemble(prompt, { target, structure? })  → { text, parts:[{ slot, text }], flags:{ model? }, notes:[…] }
//   E.exportAll(ws)                             → the whole plan (main + mid + post prompts) as one text, with when to send each
//   E.driverTask(prompt, { target?, text? })    → { text, placeholders, notes }: a task template for tools/driver ({{…}} kept)
//   E.preset(name, pick) / E.readPreset(obj)    → { format:'vrg-harness-preset', version:1, … } | null (unknown format refused)
//   E.readWorkspace(obj) / E.encode(pick) / E.decode(str)   (the bookmark: #k=<base64url of the pick>)
// Where things go (C.SLOTS): role at the very top; context, permissions, rules before the request; attachments after the request's
// first paragraph (where it names them); method, verification after the request; output form and hand-off last (read last, kept best).
// Targets: 'desktop' (Claude Code on this computer: paths and agents by name work), 'remote' (a phone / Remote Control session runs on
// this computer too: paths work, keep it shorter), 'web' (claude.ai in a browser: no file system — files must be uploaded by hand,
// agents and local skills do not exist there).
(function (root) {
  'use strict';

  function make(C) {
    const OPT = new Map(), SEC = new Map();
    for (const s of C.SECTIONS) { SEC.set(s.id, s); for (const o of s.options) OPT.set(o.id, { o, s }); }
    const label = id => (OPT.get(id) ? OPT.get(id).o.hu : id);
    const isSlider = id => OPT.has(id) && OPT.get(id).o.type === 'slider';

    // combinations of sliders and switches that work against each other (the plain soft pairs live on the options themselves)
    const COMBOS = [
      { test: p => p.sliders['model.tier'] === 1 && p.sliders['model.effort'] === 3, ids: ['model.tier', 'model.effort'],
        why: 'A haiku nagyon alapos gondolkodással lassú és drága lesz, mégsem lesz olyan jó, mint egy erősebb modell.', instead: 'Modell: sonnet', fix: { slider: 'model.tier', to: 2 } },
      { test: p => p.sliders['out.length'] === 0 && p.on.some(id => /^hand\./.test(id)), ids: ['out.length'],
        why: 'Egymondatos válaszba nem fér bele az átadási rész (összefoglaló, következő lépések…).', instead: 'Hossz: Rövid', fix: { slider: 'out.length', to: 1 } },
      { test: p => p.single.task === 'task.plan' && p.on.includes('meth.tdd'), ids: ['task.plan', 'meth.tdd'],
        why: 'Terv készül, kód még nem: az „előbb teszt” módszernek nincs mire futnia.', instead: 'Munkamódszer: 2–3 megoldás', fix: { off: 'meth.tdd', on: 'meth.options' } },
      { test: p => p.sliders['model.budget'] === 1 && (p.on.includes('agents.parallel') || p.on.includes('agents.review')), ids: ['model.budget'],
        why: 'Kis keret mellett a párhuzamos és átnéző al-ügynökök gyorsan elviszik a keretet.', instead: 'Keret: Közepes', fix: { slider: 'model.budget', to: 2 } },
      { test: p => p.single.task === 'task.question' && p.on.includes('out.report'), ids: ['task.question', 'out.report'],
        why: 'Egy kérdésre adott válaszhoz ritkán kell külön jelentésfájl.', instead: 'Kimenet: Pontokba szedve', fix: { off: 'out.report', on: 'out.bullets' } },
    ];

    const blank = () => ({ on: [], single: {}, sliders: {}, custom: {} });
    function clean(p) {
      const o = p && typeof p === 'object' ? p : {};
      const out = blank();
      out.on = Array.isArray(o.on) ? [...new Set(o.on.filter(id => OPT.has(id) && !isSlider(id) && SEC.get(OPT.get(id).s.id).kind === 'multi'))] : [];
      for (const [sid, id] of Object.entries(o.single || {})) if (SEC.has(sid) && SEC.get(sid).kind === 'single' && OPT.has(id) && OPT.get(id).s.id === sid) out.single[sid] = id;
      for (const [id, v] of Object.entries(o.sliders || {})) if (isSlider(id) && Number.isInteger(v) && v >= 0 && v < OPT.get(id).o.steps.length) out.sliders[id] = v;
      for (const [sid, list] of Object.entries(o.custom || {})) if (SEC.has(sid) && Array.isArray(list)) out.custom[sid] = list.filter(t => typeof t === 'string' && t.trim()).map(t => t.slice(0, 600)).slice(0, 12);
      return out;
    }
    const selected = p => [...p.on, ...Object.values(p.single)];
    const sliderAt = (p, id) => (id in p.sliders ? p.sliders[id] : (OPT.get(id).o.def || 0));

    // every option the pick turns on, with what `requires` pulls in (transitively)
    function closure(p) {
      const on = new Set(selected(p)), added = [];
      const queue = [...on];
      while (queue.length) {
        const id = queue.shift();
        for (const r of (OPT.get(id) && OPT.get(id).o.requires) || []) if (!on.has(r)) { on.add(r); added.push({ id: r, because: id }); queue.push(r); }
      }
      return { on, added };
    }
    // a excludes b, either way round
    const excl = (a, b) => ((OPT.get(a) && OPT.get(a).o.excludes) || []).includes(b) || ((OPT.get(b) && OPT.get(b).o.excludes) || []).includes(a);

    function check(pick) {
      const p = clean(pick);
      const { on, added } = closure(p);
      const blocked = {}, warnings = [];
      for (const [id] of OPT) {
        if (isSlider(id) || on.has(id)) continue;
        const by = [...on].find(x => excl(x, id));
        if (by) blocked[id] = { by, why: '„' + label(by) + '” mellett nem választható (ellentétes). Ha ez kell, ezzel cseréld: kattints rá újra.' };
      }
      // a switch on, and one it pulls in is excluded by another one that is on: a hard conflict
      for (const a of on) for (const b of on) if (a < b && excl(a, b)) {
        const viaA = added.find(x => x.id === a), viaB = added.find(x => x.id === b);
        warnings.push({ ids: [a, b], hard: true, why: '„' + label(a) + '”' + (viaA ? ' (a(z) „' + label(viaA.because) + '” miatt)' : '') + ' és „' + label(b) + '”' + (viaB ? ' (a(z) „' + label(viaB.because) + '” miatt)' : '') + ' ellentmond egymásnak.',
          instead: 'Kapcsold ki ezt: ' + label(viaB ? viaB.because : b), fix: { off: viaB ? viaB.because : b } });
      }
      // a soft pair: the alternative replaces the one of the two that is in its own section (e.g. "Csak olvasás" replaces "Commitolhat")
      for (const a of on) for (const s of (OPT.get(a) && OPT.get(a).o.soft) || []) if (on.has(s.with) && OPT.has(s.instead)) {
        const sec = OPT.get(s.instead).s.id;
        const off = OPT.get(a).s.id === sec ? a : s.with;
        warnings.push({ ids: [a, s.with], why: s.why, instead: label(s.instead), fix: { off, on: s.instead } });
      }
      const full = { on: [...on], single: p.single, sliders: Object.fromEntries([...OPT].filter(([id]) => isSlider(id)).map(([id]) => [id, sliderAt(p, id)])) };
      for (const c of COMBOS) if (c.test(full))
        warnings.push({ ids: c.ids, why: c.why, instead: c.instead, fix: c.fix });
      return { blocked, warnings, added };
    }

    function toggle(pick, id) {
      const p = clean(pick);
      if (!OPT.has(id) || isSlider(id)) return p;
      const sec = OPT.get(id).s;
      if (sec.kind === 'single') { if (p.single[sec.id] === id) delete p.single[sec.id]; else p.single[sec.id] = id; return p; }
      if (p.on.includes(id)) { p.on = p.on.filter(x => x !== id); return p; }
      if (check(p).blocked[id]) return swap(p, id);
      p.on.push(id);
      return p;
    }
    // turn `id` on, and turn off what blocks it (and whatever pulled that in)
    function swap(pick, id) {
      let p = clean(pick);
      for (let guard = 0; guard < 6; guard++) {
        const b = check(p).blocked[id];
        if (!b) break;
        const via = closure(p).added.find(x => x.id === b.by);
        const off = via ? via.because : b.by;
        p.on = p.on.filter(x => x !== off);
        for (const [sid, v] of Object.entries(p.single)) if (v === off) delete p.single[sid];
      }
      if (OPT.get(id).s.kind === 'single') p.single[OPT.get(id).s.id] = id; else if (!p.on.includes(id)) p.on.push(id);
      return p;
    }
    function slide(pick, id, i) { const p = clean(pick); if (isSlider(id)) p.sliders[id] = Math.max(0, Math.min(OPT.get(id).o.steps.length - 1, i | 0)); return p; }
    function applyFix(pick, fix) {
      let p = clean(pick);
      if (!fix) return p;
      if (fix.slider) return slide(p, fix.slider, fix.to);
      if (fix.off) { p.on = p.on.filter(x => x !== fix.off); for (const [sid, v] of Object.entries(p.single)) if (v === fix.off) delete p.single[sid]; }
      if (fix.on) p = swap(p, fix.on);
      return p;
    }
    function addCustom(pick, sid, text) { const p = clean(pick); if (SEC.has(sid) && String(text || '').trim()) (p.custom[sid] = p.custom[sid] || []).push(String(text).trim().slice(0, 600)); return clean(p); }

    // ------------------------------------------------------------------ dressing
    const SLOT_ORDER = ['head', 'pre', 'mid', 'post', 'tail'];
    function sectionLines(p, on) {
      const bySec = new Map();
      for (const s of C.SECTIONS) {
        const lines = [];
        for (const o of s.options) {
          if (o.type === 'slider') { const st = o.steps[sliderAt(p, o.id)]; if (st && st.text) lines.push(st.text); continue; }
          if (on.has(o.id)) lines.push(o.text);
        }
        for (const t of p.custom[s.id] || []) lines.push(t);
        if (lines.length) bySec.set(s.id, lines);
      }
      return bySec;
    }
    function flags(p) {
      const f = {};
      for (const [id, { o }] of OPT) if (o.type === 'slider' && o.flag) { const st = o.steps[sliderAt(p, id)]; if (st && st.value) f[o.flag] = st.value; }
      return f;
    }
    function structureOf(p) { const st = OPT.get('tech.structure').o.steps[sliderAt(p, 'tech.structure')]; return (st && st.value) || 'markdown'; }
    const tagOf = s => s.id;
    function block(structure, title, tag, lines) {
      if (structure === 'xml') return '<' + tag + '>\n' + lines.map(l => '- ' + l).join('\n') + '\n</' + tag + '>';
      if (structure === 'plain') return lines.join(' ');
      return '## ' + title + '\n' + lines.map(l => '- ' + l).join('\n');
    }
    // attachments as the target can use them
    function attachLines(att, target, notes) {
      const a = att && typeof att === 'object' ? att : {};
      const out = [];
      for (const f of Array.isArray(a.files) ? a.files : []) {
        const name = String(f.name || f.path || '').trim(); if (!name) continue;
        if (target === 'web') { out.push('Csatolom: ' + name + (f.path ? '' : '') + ' (feltöltve a beszélgetéshez).'); notes.push('Böngészőben a fájlt kézzel kell feltölteni: ' + name); }
        else if (f.path) out.push('Fájl: ' + f.path + (f.note ? ' — ' + f.note : ''));
        else { out.push('Fájl: ' + name + ' (az útvonalát add meg, vagy húzd be a munkamenetbe)'); notes.push('A(z) ' + name + ' fájlnak nincs útvonala: a böngésző nem adja ki; írd be, vagy húzd be a munkamenetbe.'); }
      }
      for (const l of Array.isArray(a.links) ? a.links : []) { const u = String(l.url || l || '').trim(); if (/^https?:\/\//i.test(u)) out.push('Link: ' + u + (l.note ? ' — ' + l.note : '')); }
      for (const g of Array.isArray(a.agents) ? a.agents : []) {
        if (target === 'web') { notes.push('A(z) ' + g + ' ügynök böngészőben nem érhető el, kihagytam.'); continue; }
        out.push('Ahol illik, használd a(z) `' + g + '` ügynököt (al-ügynökként).');
      }
      for (const s of Array.isArray(a.skills) ? a.skills : []) {
        if (target === 'web') { notes.push('A(z) ' + s + ' skill a helyi gépen van, böngészőben nem érhető el, kihagytam.'); continue; }
        out.push('Használd a(z) `' + s + '` skillt.');
      }
      for (const pl of Array.isArray(a.plugins) ? a.plugins : []) out.push('Ha elérhető, használd a(z) ' + pl + ' bővítményt.');
      for (const m of Array.isArray(a.media) ? a.media : []) { const n = String(m.name || '').trim(); if (n) { out.push('Kép / média: ' + n + (m.path && target !== 'web' ? ' (' + m.path + ')' : '')); if (target === 'web' || !m.path) notes.push('A(z) ' + n + ' képet a munkamenetbe kell behúzni / feltölteni.'); } }
      return out;
    }

    function assemble(prompt, o = {}) {
      const pr = prompt && typeof prompt === 'object' ? prompt : {};
      const p = clean(pr.pick);
      const target = ['desktop', 'remote', 'web'].includes(o.target) ? o.target : 'desktop';
      const structure = o.structure || structureOf(p);
      const notes = [];
      const { on } = closure(p);
      const bySec = sectionLines(p, on);
      const slots = { head: [], pre: [], mid: [], post: [], tail: [] };
      for (const s of C.SECTIONS) {
        const lines = bySec.get(s.id);
        if (!lines) continue;
        const slot = (pr.slots && SLOT_ORDER.includes(pr.slots[s.id]) && pr.slots[s.id]) || s.slot;
        slots[slot].push(s.kind === 'single' && slot === 'head' && structure !== 'xml' ? lines.join(' ') : block(structure, s.head, tagOf(s), lines));
      }
      const att = attachLines(pr.attach, target, notes);
      if (att.length) slots.mid.unshift(block(structure, 'Csatolt anyagok', 'csatolmanyok', att));
      // the request: its first paragraph, then the mid slot (where it refers to the attachments), then the rest
      const userText = String(pr.text || '').replace(/\r\n/g, '\n').trim();
      const paras = userText ? userText.split(/\n\s*\n/) : [];
      const first = paras.shift() || '', rest = paras.join('\n\n');
      const taskOpen = structure === 'xml' ? '<keres>' : structure === 'markdown' ? '## Kérés' : '';
      const taskClose = structure === 'xml' ? '</keres>' : '';
      const parts = [];
      const push = (slot, text) => { if (text) parts.push({ slot, text }); };
      for (const t of slots.head) push('head', t);
      for (const t of slots.pre) push('pre', t);
      if (slots.pre.length || slots.head.length) push('task', [taskOpen, first].filter(Boolean).join('\n')); else push('task', first);
      for (const t of slots.mid) push('mid', t);
      push('task', rest && slots.mid.length && structure === 'markdown' ? '## Kérés (folytatás)\n' + rest : rest);
      if (taskClose) push('task', taskClose);
      for (const t of slots.post) push('post', t);
      for (const t of slots.tail) push('tail', t);
      let text = parts.map(x => x.text).join('\n\n').trim();
      if (target === 'remote' && text.length > 6000) notes.push('Telefonról / távolról hosszú prompt: érdemes a Rövid hosszt és kevesebb kapcsolót választani.');
      if (!userText) notes.push('Még nincs kérés: a kapcsolók szövege önmagában áll.');
      return { text, parts, flags: flags(p), notes, structure };
    }

    // the driver link (tools/driver): the dressed prompt as a driver task template. {{PLACEHOLDERS}} in the request stay as they
    // are, the driver fills them per run ({{PART_ID}}, {{PATHS}}, {{ATTEMPT}} …). A hand-edited text (o.text) wins over the switches.
    function driverTask(prompt, o = {}) {
      const a = assemble(prompt, { target: o.target || 'desktop' });
      const text = (typeof o.text === 'string' && o.text.trim() ? o.text : a.text).replace(/\s+$/, '') + '\n';
      return { text, placeholders: [...new Set(text.match(/\{\{[A-Z][A-Z0-9_]*\}\}/g) || [])], notes: a.notes };
    }

    const WHEN = { main: 'Első prompt', mid: 'Közbeszúrt prompt: röviddel az első után küldd (amíg az első még fut)', post: 'Utóprompt: akkor küldd, amikor az első lefutott' };
    function exportAll(ws, o = {}) {
      const w = readWorkspace(ws) || { prompts: [] };
      const target = o.target || w.target || 'desktop';
      const out = [];
      w.prompts.forEach((pr, i) => {
        const a = assemble(pr, { target });
        out.push((w.prompts.length > 1 ? '===== ' + (i + 1) + '. ' + (WHEN[pr.kind] || WHEN.main) + ' =====\n' : '') + a.text);
      });
      return out.join('\n\n');
    }

    // ------------------------------------------------------------------ files: presets, workspaces, bookmarks
    function preset(name, pick, hint) { return { format: 'vrg-harness-preset', version: 1, id: 'u.' + Date.now().toString(36), hu: String(name || 'Saját').slice(0, 60), hint: String(hint || '').slice(0, 120), pick: clean(pick) }; }
    function readPreset(obj) {
      if (!obj || obj.format !== 'vrg-harness-preset' || obj.version !== 1) return null;
      return { format: 'vrg-harness-preset', version: 1, id: /^u\.[a-z0-9.]{1,40}$/.test(obj.id) ? obj.id : 'u.' + Date.now().toString(36), hu: String(obj.hu || 'Saját').slice(0, 60), hint: String(obj.hint || '').slice(0, 120), pick: clean(obj.pick) };
    }
    const KINDS = ['main', 'mid', 'post'];
    function cleanPrompt(pr, i) {
      const o = pr && typeof pr === 'object' ? pr : {};
      const att = o.attach && typeof o.attach === 'object' ? o.attach : {};
      const arr = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);
      return {
        kind: i === 0 ? 'main' : KINDS.includes(o.kind) && o.kind !== 'main' ? o.kind : 'post',
        text: typeof o.text === 'string' ? o.text.slice(0, 20000) : '', pick: clean(o.pick),
        slots: Object.fromEntries(Object.entries(o.slots || {}).filter(([k, v]) => SEC.has(k) && SLOT_ORDER.includes(v))),
        attach: {
          files: arr(att.files, 30).filter(f => f && typeof f === 'object').map(f => ({ name: String(f.name || '').slice(0, 200), path: String(f.path || '').slice(0, 400), note: String(f.note || '').slice(0, 200) })),
          media: arr(att.media, 30).filter(f => f && typeof f === 'object').map(f => ({ name: String(f.name || '').slice(0, 200), path: String(f.path || '').slice(0, 400) })),
          links: arr(att.links, 30).map(l => (typeof l === 'string' ? { url: l } : l)).filter(l => l && /^https?:\/\//i.test(String(l.url || ''))).map(l => ({ url: String(l.url).slice(0, 600), note: String(l.note || '').slice(0, 200) })),
          agents: arr(att.agents, 20).filter(x => typeof x === 'string' && /^[\w.-]{1,60}$/.test(x)),
          skills: arr(att.skills, 20).filter(x => typeof x === 'string' && /^[\w.:/-]{1,80}$/.test(x)),
          plugins: arr(att.plugins, 20).filter(x => typeof x === 'string' && x.trim()).map(x => x.slice(0, 80)),
        },
      };
    }
    function readWorkspace(obj) {
      if (!obj || obj.format !== 'vrg-harness-workspace' || obj.version !== 1) return null;
      const prompts = (Array.isArray(obj.prompts) && obj.prompts.length ? obj.prompts : [{}]).slice(0, 8).map(cleanPrompt);
      return { format: 'vrg-harness-workspace', version: 1, prompts, active: Math.max(0, Math.min(prompts.length - 1, obj.active | 0)),
        target: ['desktop', 'remote', 'web'].includes(obj.target) ? obj.target : 'desktop', level: ['alap', 'halado', 'pro'].includes(obj.level) ? obj.level : 'alap',
        presets: (Array.isArray(obj.presets) ? obj.presets : []).map(readPreset).filter(Boolean).slice(0, 40),
        ui: { path: !!(obj.ui && obj.ui.path === true), dir: obj.ui && obj.ui.dir === 'v' ? 'v' : 'h',   // WP-68: the Path view, off by default; h = left → right, v = down
          help: !(obj.ui && obj.ui.help === false),                       // the guide boxes for new users: on until switched off
          board: obj.ui && obj.ui.board === 'list' ? 'list' : 'panel' } };   // Műszerfal (instruments.js) or the plain Lista
    }
    const workspace = () => readWorkspace({ format: 'vrg-harness-workspace', version: 1, prompts: [{}] });

    const b64e = s => (typeof Buffer !== 'undefined' ? Buffer.from(s, 'utf8').toString('base64') : btoa(unescape(encodeURIComponent(s))));
    const b64d = s => (typeof Buffer !== 'undefined' ? Buffer.from(s, 'base64').toString('utf8') : decodeURIComponent(escape(atob(s))));
    function encode(pick) { const p = clean(pick); return b64e(JSON.stringify({ o: p.on, s: p.single, l: p.sliders })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
    function decode(str) { try { const j = JSON.parse(b64d(String(str).replace(/-/g, '+').replace(/_/g, '/'))); return clean({ on: j.o, single: j.s, sliders: j.l }); } catch (e) { return null; } }

    return { C, blank, clean, check, toggle, swap, slide, applyFix, addCustom, closure, assemble, exportAll, driverTask, preset, readPreset, readWorkspace, workspace, cleanPrompt, encode, decode, sliderAt, label, SLOT_ORDER, WHEN };
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = make;
  if (root && root.VRGHarnessCatalog) root.VRGHarness = make(root.VRGHarnessCatalog);
})(typeof window !== 'undefined' ? window : null);
