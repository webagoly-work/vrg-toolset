// cards.js — Munkamenet-figyelő cards in the page (the standalone page and the VRG Asztal's Vezérlő, section 3 use the same code).
//   VRGSessionCards.render(root, reply, { answer(card, key) → Promise<{ ok, hu? }>, open?(card) })
//   VRGSessionCards.fmt = { tok, huf, usd, pct }   (pure, exported for tests)
// One card per session, the size of 2 × 2 cells of the Asztal's 4 × 4 grid, split in two: left the spec list (model, effort, tokens, cost,
// environment, folder, branch / worktree, context fill and its make-up), right the last 2–3 lines it wrote, or the permission
// question with its buttons when one is up. A card is redrawn only when its data changed, so a button being pressed is not replaced.
// Every spec row carries data-field (the later step: click a row to set it — model, effort, …); today they only show.
(function () {
  'use strict';
  const W = typeof window !== 'undefined' ? window : {};

  const tok = n => { n = Number(n) || 0; return n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1000 ? (n / 1000).toFixed(1) + 'K' : String(n); };
  const huf = n => (Number(n) || 0).toLocaleString('hu-HU', { maximumFractionDigits: 0 }) + ' Ft';
  const usd = n => '$' + (Number(n) || 0).toFixed(Number(n) < 1 ? 3 : 2);
  const pct = n => (Number(n) || 0).toLocaleString('hu-HU', { maximumFractionDigits: 1 }) + '%';
  const ENTRY_HU = { 'claude-desktop': 'Claude asztali app', cli: 'parancssor (CLI)', 'sdk-ts': 'SDK', 'sdk-py': 'SDK', 'claude-vscode': 'VS Code' };
  const MODE_HU = { default: 'kérdez', acceptEdits: 'szerkesztést elfogad', plan: 'tervező mód', bypassPermissions: 'nem kérdez', auto: 'automatikus' };
  // how long it ran, from the first to the last line
  function dur(a, b) {
    const ms = Date.parse(b) - Date.parse(a);
    if (!(ms > 0)) return '';
    const m = Math.round(ms / 60000);
    return m < 60 ? m + ' perc' : Math.floor(m / 60) + ' óra ' + (m % 60) + ' perc';
  }
  // the spec rows of a card: [field, label, value, title?]
  function rows(c) {
    const t = c.tokens || {}, cost = c.cost || {}, ctx = c.context || {}, per = cost.perMTokHuf;
    const hours = (Date.parse(c.updated) - Date.parse(c.started)) / 3600000;
    const out = [
      ['model', 'Modell', (c.model || '—') + (c.models && c.models.length > 1 ? ' (+' + (c.models.length - 1) + ')' : ''), (c.models || []).join(', ')],
      ['effort', 'Erőfeszítés', c.effort || 'alapértelmezett', 'A fiók beállítása (settings.json effortLevel); a munkamenetben átállított érték nem látszik az átiratban.'],
      ['tokens', 'Tokenek eddig', tok(t.total), 'be ' + tok(t.input) + ' · ki ' + tok(t.output) + ' · gyorsítótár írás ' + tok(t.cacheWrite) + ' · olvasás ' + tok(t.cacheRead)],
      ['cost', 'Költés (becslés)', '≈ ' + huf(cost.huf) + ' · ' + usd(cost.usd), 'API listaáron, ' + (cost.rate || '?') + ' Ft/$. Előfizetésnél ez nem számla, csak arány.'],
      ['price', 'Ár / M token', per ? 'be ' + huf(per.input) + ' · ki ' + huf(per.output) + ' · olv. ' + huf(per.cacheRead) : '—', per ? 'gyorsítótár írás ' + huf(per.cacheWrite) : ''],
      ['economy', 'Gazdaságosság', (c.turns ? huf((cost.huf || 0) / c.turns) + ' / kérés · ' : '') + (hours > 0.05 ? huf((cost.huf || 0) / hours) + ' / óra' : '') || '—',
        c.turns + ' kérés' + (dur(c.started, c.updated) ? ' · ' + dur(c.started, c.updated) : '') + ' · gyorsítótár-találat ' + (t.input + t.cacheRead + t.cacheWrite ? pct(100 * t.cacheRead / (t.input + t.cacheRead + t.cacheWrite)) : '—')],
      ['env', 'Környezet', [c.account + ' fiók', ENTRY_HU[c.entrypoint] || c.entrypoint || '', c.version ? 'v' + c.version : '', MODE_HU[c.permissionMode] || c.permissionMode || ''].filter(Boolean).join(' · ')],
      ['folder', 'Mappa', c.project || '—'],
      ['branch', 'Ág / worktree', (c.branch || '—') + (c.worktree ? ' · wt: ' + c.worktree : '')],
      ['context', 'Kontextus', tok(ctx.used) + ' / ' + tok(ctx.window) + ' · ' + pct(ctx.pct)],
    ];
    return out;
  }
  const fmt = { tok, huf, usd, pct, rows, dur };
  if (typeof module !== 'undefined' && module.exports) module.exports = fmt;
  if (typeof document === 'undefined') return;

  const el = (tag, cls, text, title) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (title) e.title = title; return e; };

  function draw(c, o) {
    const card = el('article', 'sw-card');
    card.dataset.id = c.id; card.dataset.live = c.live ? '1' : ''; card.dataset.perm = c.perm ? '1' : '';
    const head = el('header', 'sw-head');
    head.append(el('span', 'sw-dot', c.live ? '●' : '○', c.live ? 'Most is ír' : 'Csendes'), el('b', 'sw-title', c.title || c.session.slice(0, 8), c.session));
    if (o.open) { const b = el('button', 'sw-open', '↗', 'A munkamenet megnyitása'); b.type = 'button'; b.addEventListener('click', () => o.open(c)); head.append(b); }
    const left = el('dl', 'sw-spec');
    for (const [field, label, value, title] of rows(c)) {
      const dt = el('dt', null, label), dd = el('dd', null, value, title || '');
      dt.dataset.field = dd.dataset.field = field;
      left.append(dt, dd);
    }
    // the context's make-up: a bar and the parts
    const comp = (c.composition || []).filter(x => x.tokens > 0), total = comp.reduce((a, x) => a + x.tokens, 0) || 1;
    const bar = el('div', 'sw-bar', null, 'Kontextus összetétele (becslés)');
    const fill = el('div', 'sw-fill'); fill.style.width = Math.min(100, (c.context && c.context.pct) || 0) + '%';
    for (const x of comp) { const s = el('i', 'sw-k-' + x.id, null, x.hu + ': ' + tok(x.tokens)); s.style.flexGrow = String(x.tokens / total); fill.append(s); }
    bar.append(fill);
    const legend = el('p', 'sw-legend', comp.map(x => x.hu + ' ' + tok(x.tokens)).join(' · '));
    legend.dataset.field = 'composition';
    const spec = el('div', 'sw-left'); spec.append(left, bar, legend);
    // right: the permission question, or what it wrote last
    const right = el('div', 'sw-right');
    if (c.perm) {
      right.append(el('p', 'sw-q', c.perm.question));
      const btns = el('div', 'sw-btns');
      const opts = c.perm.options.concat([{ key: 'esc', text: 'Mégse (Esc)' }]);
      for (const opt of opts) {
        const b = el('button', 'sw-ans', opt.key === 'esc' ? opt.text : opt.key + '. ' + opt.text); b.type = 'button';
        b.disabled = !c.canAnswer;
        if (!c.canAnswer) b.title = 'Csak a VRG Asztalban futó munkamenetnél válaszolhatsz innen.';
        b.addEventListener('click', async () => {
          for (const x of btns.querySelectorAll('button')) x.disabled = true;
          const r = o.answer ? await o.answer(c, opt.key) : null;
          if (!r || r.ok === false) { note.textContent = (r && r.hu) || 'Nem ment el.'; for (const x of btns.querySelectorAll('button')) x.disabled = !c.canAnswer; }
          else note.textContent = 'Elküldve.';
        });
        btns.append(b);
      }
      const note = el('p', 'sw-note');
      right.append(btns, note);
    } else {
      if (c.pending) right.append(el('p', 'sw-wait', 'Fut / vár: ' + c.pending.tool + (c.pending.what ? ' · ' + c.pending.what : '')));
      const last = (c.last || []).slice(-3);
      if (!last.length) right.append(el('p', 'sw-none', 'Még nem írt szöveget.'));
      for (const l of last) right.append(el('p', 'sw-line', l));
    }
    const body = el('div', 'sw-body'); body.append(spec, right);
    card.append(head, body);
    return card;
  }

  function render(root, reply, o = {}) {
    if (!root) return;
    root.classList.add('sw-grid');
    const list = reply && reply.ok !== false && Array.isArray(reply.cards) ? reply.cards : [];
    const keep = new Set(list.map(c => c.id));
    for (const n of [...root.children]) if (!n.dataset || !keep.has(n.dataset.id)) n.remove();
    let prev = null;
    for (const c of list) {
      const sig = JSON.stringify(c);
      let node = [...root.children].find(n => n.dataset.id === c.id);
      if (!node || node._sig !== sig) { const fresh = draw(c, o); fresh._sig = sig; if (node) node.replaceWith(fresh); node = fresh; }
      if (prev ? prev.nextSibling !== node : root.firstChild !== node) root.insertBefore(node, prev ? prev.nextSibling : root.firstChild);
      prev = node;
    }
    if (!list.length) { const e = el('p', 'sw-empty', reply && reply.ok === false ? (reply.hu || 'Nem olvasható.') : 'Most nem fut munkamenet (az elmúlt 15 percben egyik sem írt).'); e.dataset.id = '_empty'; root.append(e); }
  }

  W.VRGSessionCards = { render, fmt };
})();
