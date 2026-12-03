// stack.js — Vezérlőmező P6 (E14): the Stack-first station. The request's VRG Stack anchors (Stack/lib/query.js, read only:
// the board never builds the Stack) are shown before launch; the chosen ones ride on the launch ticket, and the vrg-link mod
// adds them to the session's system prompt (prompt.compose), so the session starts where the Stack says the work lives.
//   const K = createStack({ repo, fixtures })
//   await K.anchors(request) → { available, anchors: [{ id, title, kind, layer, path, state, brief }], how } | { available:false, hu }
//   K.injection(anchors)     → the text the session gets ('' for none)
// Without Stack data (the cloud, a fresh checkout) it answers available:false; fixtures read fixtures/stack.json and match words.
'use strict';
const fs = require('fs'), path = require('path');

const MAX = 6, TIMEOUT_MS = 8000;
const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const words = s => fold(s).split(/[^a-z0-9]+/).filter(w => w.length > 2);
const clip = (s, n) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
const ID = /^[A-Z]:[\w./:-]{1,120}$/;

function shape(n) {
  if (!n || !ID.test(String(n.id || ''))) return null;
  return { id: String(n.id), title: clip(n.title, 120), kind: clip(n.kind, 30), layer: clip(n.layer, 4), path: clip(n.path, 160), state: clip(n.state, 40), brief: clip(n.brief, 220) };
}

function createStack({ repo, fixtures = false, fixtureFile } = {}) {
  const cache = new Map();
  let Q = null;

  function fromFixture(request) {
    let f;
    try { f = JSON.parse(fs.readFileSync(fixtureFile || path.join(repo, 'Vezerlomezo', 'fixtures', 'stack.json'), 'utf8')); } catch (e) { return { available: false, anchors: [], hu: 'Nincs Stack-minta.' }; }
    if (!f || f.format !== 'vrg-mezo-stack-fixture' || f.version !== 1) return { available: false, anchors: [], hu: 'A Stack-minta formátuma ismeretlen.' };
    const ws = words(request);
    const scored = (f.nodes || []).map(n => {
      const keys = (n.words || []).map(fold).concat(words(n.title));
      const score = keys.filter(k => ws.some(w => w.startsWith(k) || k.startsWith(w))).length;
      return { n, score };
    }).filter(x => x.score > 0).sort((a, b) => b.score - a.score || String(a.n.id).localeCompare(String(b.n.id)));
    return { available: true, anchors: scored.slice(0, MAX).map(x => shape(x.n)).filter(Boolean), how: 'minta (fixtures)' };
  }

  async function fromStack(request) {
    if (!Q) {
      Q = require(path.join(repo, 'Stack', 'lib', 'query.js'));
      if (Q.readOnly) Q.readOnly();   // a server answers, it never builds (as the Stack's own MCP server)
    }
    const raw = await Promise.race([Q.ask(request, { n: MAX, json: true }), new Promise((_, rej) => setTimeout(() => rej(new Error('időtúllépés')), TIMEOUT_MS))]);
    const j = typeof raw === 'string' ? JSON.parse(raw) : raw;
    const anchors = ((j && j.hits) || []).map(h => shape(Object.assign({ id: h.id }, h.node || {}))).filter(Boolean).slice(0, MAX);
    return { available: true, anchors, how: (j && j.meaning ? 'szavak + jelentés' : 'szavak') + ((j && j.routed && j.routed.length) ? ' · ' + j.routed.join('') : '') };
  }

  async function anchors(request) {
    const q = clip(request, 600);
    if (words(q).length === 0) return { available: true, anchors: [], how: '' };
    if (cache.has(q)) return cache.get(q);
    let r;
    try { r = fixtures ? fromFixture(q) : await fromStack(q); }
    catch (e) { r = { available: false, anchors: [], hu: 'A Stack nem olvasható: ' + clip(e && e.message || e, 100) }; }
    cache.set(q, r);
    if (cache.size > 40) cache.delete(cache.keys().next().value);
    return r;
  }

  function injection(list) {
    const a = (Array.isArray(list) ? list : []).map(shape).filter(Boolean).slice(0, MAX);
    if (!a.length) return '';
    return ['# VRG Stack anchors for this task',
      'The Vezérlőmező launched this session with these VRG Stack nodes as where the work lives. Start from them; for more ask the',
      'vrg-stack MCP (stack_node / stack_path) or run `node Stack/stack.js node <id>`, and open source files only after that.',
      '',
      ...a.map(x => '- ' + x.id + ' — ' + x.title + (x.kind ? ' [' + x.kind + ']' : '') + (x.path ? ' · ' + x.path : '') + (x.brief ? '\n  ' + x.brief : '')),
    ].join('\n');
  }

  return { anchors, injection };
}

module.exports = { createStack, shape, MAX };
