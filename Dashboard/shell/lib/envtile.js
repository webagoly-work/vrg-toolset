// envtile.js — the Environment tile of the Session view spike (Asztal 2.0, A2-3): what surrounds this session, read-only.
// Worktree and branch, instruction files, agents and skills, mods, tools, outputs (the Archive), memory.
// A classic page script (window.VRGEnvTile) whose pure helpers node --test loads (module.exports).
// The spike adds no pane kind and no IPC: the tile is the 'empty' pane with state { tile: 'env' }, and everything it shows comes
// through channels the page already has (vrg.fs.roots / list / read, vrg.git.status / worktrees). It never writes anything.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root && root.document) { root.VRGEnvTile = api; api.install(root); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const TILE = 'env';
  const MAX_ITEMS = 8;

  const isEnv = state => !!state && typeof state === 'object' && state.tile === TILE;

  // the last outputs of Archive/index.json, newest first; a file that is not the Archive's gives none
  function outputs(text, n) {
    let j;
    try { j = JSON.parse(String(text).replace(/^﻿/, '')); } catch (e) { return []; }
    const items = j && Array.isArray(j.items) ? j.items.filter(i => i && typeof i.title === 'string') : [];
    const when = i => String(i.updated || i.created || '');
    return items.slice().sort((a, b) => when(b).localeCompare(when(a))).slice(0, n || MAX_ITEMS).map(i => ({ title: i.title, date: when(i) }));
  }

  const names = (items, keep) => (items || []).filter(keep).map(i => i.name).sort((a, b) => a.localeCompare(b));
  const isDir = i => i.kind === 'dir';
  const isFile = ext => i => i.kind !== 'dir' && i.name.toLowerCase().endsWith(ext);
  const bare = n => n.replace(/\.[^.]+$/, '');

  // a short list: at most `n` names, then "+k"
  function short(list, n) {
    const max = n || MAX_ITEMS;
    if (!list.length) return 'nincs';
    return list.slice(0, max).join(', ') + (list.length > max ? ' +' + (list.length - max) : '');
  }

  // the last `n` parts of a path: a tile has no room for the whole of it
  const tail = (p, n) => String(p || '').split(/[\\/]+/).filter(Boolean).slice(-n).join('\\');

  // the repo the git pane names Planner, else the first one
  const pickRepo = repos => (repos || []).find(r => r.id === 'planner') || (repos || [])[0] || null;

  // walk `path` (folder names) from a root handle → the listing, or null when a folder is missing
  async function listAt(fsApi, handle, path) {
    let reply = await fsApi.list(handle);
    for (const name of path) {
      if (!reply || reply.ok === false) return null;
      const hit = (reply.items || []).find(i => i.kind === 'dir' && i.name === name);
      if (!hit) return null;
      reply = await fsApi.list(hit.handle);
    }
    return reply && reply.ok !== false ? reply : null;
  }

  // everything the tile shows → [{ id, hu, en, lines:[string] }]. A part that cannot be read says so instead of vanishing.
  async function collect(vrg) {
    const out = [];
    const add = (id, hu, en, lines) => out.push({ id, hu, en, lines });
    const git = vrg && vrg.git, fsApi = vrg && vrg.fs;

    const wt = [];
    try {
      const repo = git ? pickRepo(((await git.repos()) || {}).repos) : null;
      const s = repo ? await git.status(repo.id) : null;
      if (s && s.ok !== false) {
        wt.push('Ág: ' + s.branch + (s.upstream ? ' (+' + s.ahead + ' / −' + s.behind + ')' : ''));
        wt.push('Mappa: ' + tail(s.checkout, 2));
        const w = await git.worktrees(repo.id);
        if (w && w.ok !== false) wt.push('Munkafák: ' + short(w.worktrees.map(x => x.branch || x.head), 3));
      }
    } catch (e) {}
    add('worktree', 'Munkafa', 'Worktree', wt.length ? wt : ['nem olvasható']);

    let base = null;
    try {
      const r = fsApi ? await fsApi.roots() : null;
      base = ((r && r.roots) || []).find(x => x.root === 'root:repo') || null;
    } catch (e) {}
    const at = async path => { try { return base ? await listAt(fsApi, base.handle, path) : null; } catch (e) { return null; } };
    const [top, claude, agents, skills, mods, tools, prompts, archive] = await Promise.all(
      [[], ['.claude'], ['.claude', 'agents'], ['.claude', 'skills'], ['ModKit'], ['tools'], ['tools', 'prompts'], ['Archive']].map(at));

    if (top) {
      const instr = names(top.items, i => i.kind !== 'dir' && /^(CLAUDE(\.local)?|AGENTS)\.md$/i.test(i.name));
      const go = names(top.items, i => i.kind !== 'dir' && /^GO-.*\.md$/i.test(i.name));
      const set = claude ? names(claude.items, isFile('.json')) : [];
      add('instructions', 'Utasítások', 'Instructions', [short(instr), 'Kódszavak (GO): ' + go.length, '.claude: ' + short(set, 4)]);
      add('agents', 'Ügynökök, skillek', 'Agents and skills', [
        'Ügynökök: ' + short(agents ? names(agents.items, isFile('.md')).map(bare) : []),
        'Skillek: ' + short(skills ? names(skills.items, isDir) : [])]);
      add('mods', 'Modok', 'Mods', [short(mods ? names(mods.items, i => isDir(i) && i.name !== 'profiles') : [])]);
      add('tools', 'Eszközök', 'Tools', [
        'tools/: ' + (tools ? names(tools.items, isFile('.js')).length : 0) + ' szkript',
        'Promptok: ' + short(prompts ? names(prompts.items, isFile('.txt')).map(bare) : [], 4)]);
    } else add('instructions', 'Utasítások', 'Instructions', ['a repó mappája nem olvasható']);

    let last = [];
    try {
      const file = archive && (archive.items || []).find(i => i.name === 'index.json');
      const read = file ? await fsApi.read(file.handle) : null;
      if (read && read.ok !== false && read.kind === 'text' && !read.truncated) last = outputs(read.text, 5);
    } catch (e) {}
    add('outputs', 'Kimenetek', 'Outputs and artifacts', last.length ? last.map(o => o.date + '  ' + o.title) : ['nincs olvasható lista']);

    // the Claude memory folder lies outside the shell's roots: the session model (A2-4) is where it will come from
    add('memory', 'Memória', 'Memory', ['innen még nem olvasható']);
    return out;
  }

  // ------------------------------------------------------------ the tile
  function view(doc, vrg) {
    let gone = false, box = null;
    const el = (tag, cls, text) => {
      const e = doc.createElement(tag);
      if (cls) e.className = cls;
      if (text !== undefined) e.textContent = text;
      return e;
    };
    async function refresh() {
      const parts = await collect(vrg);
      if (gone) return;
      box.textContent = '';
      for (const p of parts) {
        const s = el('section', 'env-part');
        s.dataset.part = p.id;
        const h = el('h4', '', p.hu); h.title = p.en;
        s.append(h);
        for (const line of p.lines) s.append(el('p', '', line));
        box.append(s);
      }
      box.dataset.ready = '1';
    }
    return {
      mount(host) {
        const rootEl = el('div', 'env-tile');
        const again = el('button', 'env-refresh', '↻'); again.type = 'button'; again.title = 'Frissítés / Refresh';
        again.addEventListener('click', () => { box.dataset.ready = ''; refresh(); });
        box = el('div', 'env-parts');
        rootEl.append(again, box);
        host.textContent = '';
        host.append(rootEl);
        refresh();
      },
      unmount() { gone = true; },
    };
  }

  // the 'empty' pane draws the tile when its state asks for it; any other empty pane stays as it was
  function install(win) {
    const P = win.VRGPanes;
    const base = P && P.empty;
    if (!base || base.envWrapped) return false;
    P.empty = Object.assign({}, base, {
      envWrapped: true,
      mount(el, state, api) {
        if (!isEnv(state)) return base.mount.call(this, el, state, api);
        this.root = el;
        this.env = view(win.document, win.vrg);
        this.env.mount(el);
      },
      unmount() {
        if (this.env) { this.env.unmount(); this.env = null; }
        base.unmount.call(this);
      },
      state() { return this.env ? { tile: TILE } : base.state.call(this); },
    });
    return true;
  }

  return { TILE, isEnv, outputs, short, pickRepo, listAt, collect, install };
});
