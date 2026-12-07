// VRG Tablet — the pages of the Tablet face: 00 HQ campus, 01 launch deck, district pages, workflows, sessions, settings.
const PAGES = new Map();      // id → section element
let campus = null, curPage = 'hq';
const ARCH = D.archetypes || {};
const districtOf = page => D.districts.find(d => d.page === page);
const isRun = u => RUN.has(u.id) || (u.consoles || []).some(c => RUN.has(c.id));
let launchLog = LS.get('launchlog', []);          // ISO dates of launches, for the 14-day dot line (real use, nothing invented)
on('launch', () => { launchLog.push(new Date().toISOString().slice(0, 10)); launchLog = launchLog.slice(-2000); LS.set('launchlog', launchLog); });
function last14() { const out = []; for (let i = 13; i >= 0; i--) { const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10); out.push(launchLog.filter(x => x === d).length); } return out; }

function pageHeader(p, desc) { return h('header', null, h('span', { class: 'no' }, p.no), h('h2', null, p.hu), desc ? h('p', null, desc) : null); }
function tile(cls, no, title, right, ...body) {
  return h('div', { class: 'tile ' + (cls || '') }, h('div', { class: 'th' }, no ? h('span', { class: 'n' }, no) : null, h('span', { class: 't' }, title), right ? h('span', { class: 'r' }, right) : null), ...body);
}
function runBadge(u) { return isRun(u) ? h('span', { class: 'r' }, h('i', { class: 'dot run' }), 'FUT') : null; }

// a building or console as a tile; running units glow, pinned ones carry a star
function unitTile(u, i, extra = '') {
  const a = u.archetype || (u.kind === 'provider' ? 'provider' : 'shed');
  const t = h('div', { class: 'tile click ' + extra + (isRun(u) ? ' run' : '') + (u.opens || u.href ? '' : ' dim'), 'data-uid': u.id, tabindex: '0', role: 'button', 'aria-label': u.hu },
    h('div', { class: 'th' }, h('span', { class: 'n' }, pad2(i + 1)), h('span', { class: 't' }, (ARCH[a] && ARCH[a].hu) || u.label), runBadge(u)),
    h('div', { class: 'tb' }, h('div', { class: 'name' }, u.hu), h('div', { class: 'sub' }, [u.label, u.status !== 'live' ? u.status : ''].filter(Boolean).join(' · '))),
    h('div', { class: 'tf' }, h('span', { class: 'sub' }, u.consoles && u.consoles.length ? u.consoles.length + ' konzol' : (u.note || '').slice(0, 34)),
      h('span', { class: 'row', style: { gap: '6px' } },
        h('button', { class: 'open', title: pins.includes(u.id) ? 'Rögzítés levétele' : 'Rögzítés az Indítópultra', onclick: e => { e.stopPropagation(); togglePin(u.id); } }, pins.includes(u.id) ? '★' : '☆'),
        h('button', { class: 'open', title: 'Megnyitás az Asztalon', onclick: e => { e.stopPropagation(); launch(u.id); } }, '↗'))));
  t.insertAdjacentHTML('beforeend', glyph(a));
  t.onclick = () => launch(u.id); t.onkeydown = e => { if (e.key === 'Enter') launch(u.id); };
  return t;
}

// ---------------------------------------------------------------- 00 HQ: the campus as the main menu
function pageHQ(sec) {
  const host = h('div', { class: 'campus' });
  const legend = h('div', { class: 'legend' }), dtabs = h('div', { class: 'hud bc' });
  const total = D.units, nRun = h('span', { class: 'fk-num' }, '0'), nUp = h('span', { class: 'fk-num' }, '–');
  const insp = h('div', { class: 'inspector', hidden: true });
  const tools = h('div', { class: 'tools' });
  const mk = (label, title, fn, onCls) => { const b = h('button', { title, onclick: fn }, label); if (onCls) b.classList.add('on'); tools.append(b); return b; };
  const b3d = mk('3D', 'Perspektivikus nézet, forgatható', () => setMode('3d'), SET.view !== 'iso');
  const biso = mk('ISO', 'Izometrikus nézet (a Létesítmény és a Kódváros szabályai szerint)', () => setMode('iso'), SET.view === 'iso');
  mk('⟲', 'Forgatás balra (Q)', () => campus && campus.rotate(-1)); mk('⟳', 'Forgatás jobbra (E)', () => campus && campus.rotate(1));
  mk('+', 'Közelítés', () => campus && campus.zoom(.8)); mk('−', 'Távolítás', () => campus && campus.zoom(1.25));
  const blab = mk('CÍMKÉK', 'Épületcímkék', () => { setSetting('labels', !SET.labels); blab.classList.toggle('on', SET.labels); campus && campus.setLabels(SET.labels); }, SET.labels);
  mk('⌂', 'Alapnézet (Home)', () => campus && campus.reset());
  function setMode(m) { setSetting('view', m); b3d.classList.toggle('on', m === '3d'); biso.classList.toggle('on', m === 'iso'); campus && campus.setView(m); }
  const tabs = [];
  D.districts.forEach(d => {
    legend.append(h('button', { onclick: () => campus && campus.focus(d.id), 'data-d': d.id }, h('i'), h('code', null, d.code), d.hu));
    const b = h('button', { onclick: () => { tabs.forEach(x => x.classList.remove('on')); b.classList.add('on'); campus && campus.focus(d.id); } }, h('b', null, d.code), d.hu); tabs.push(b); dtabs.append(b);
  });
  sec.append(host,
    h('div', { class: 'hud tl' }, h('h1', null, 'VRG ', h('em', null, 'Székház')),
      h('p', null, 'Az üzemtelep a menü: minden épület egy funkció, program vagy adattár. Kattintás: megnyitás az Asztalon; konzolos épületnél előbb a részletek. Húzás: forgatás · jobb gomb: mozgatás · görgő: közelítés.'),
      h('div', { class: 'stats' }, h('div', null, h('span', { class: 'fk-cap' }, 'Egység'), h('span', { class: 'fk-num' }, String(total))),
        h('div', null, h('span', { class: 'fk-cap' }, 'Fut'), nRun), h('div', null, h('span', { class: 'fk-cap' }, 'Szerver él'), nUp)),
      h('div', { style: { height: '18px' } }), legend),
    h('div', { class: 'hud tr' }, tools, h('button', { class: 'fk-btn', onclick: () => openRadial() }, '◎ Tárcsa · szóköz')), dtabs, insp);
  on('run', () => { nRun.textContent = String(RUN.size); });
  on('probe', ({ up, n }) => { nUp.textContent = up + '/' + n; });

  let inspId = null;
  function fillInspector(id) {
    inspId = id;
    if (!id) { insp.hidden = true; return; }
    const x = UNITS.get(id), u = x.u, a = ARCH[u.archetype] || {};
    insp.innerHTML = '';
    insp.append(h('header', null, h('div', null, h('span', { class: 'tag' }, x.d.code + ' · ' + (a.hu || u.label)), h('h3', null, u.hu), h('div', { class: 'sub', style: { color: 'var(--fk-text-3)', fontSize: '11px' } }, a.why || '')),
        h('button', { class: 'x', onclick: () => campus.select(null), 'aria-label': 'Bezárás' }, '×')),
      h('div', { class: 'kv' }, h('span', null, 'Típus'), h('span', null, u.label), h('span', null, 'Állapot'), h('span', null, u.status + (isRun(u) ? ' · fut' : '')),
        h('span', null, 'Szint'), h('span', null, u.level), h('span', null, 'Negyed'), h('span', null, x.d.hu), h('span', null, 'Út'), h('span', null, u.note || '—')),
      h('div', { class: 'acts' }, h('button', { class: 'fk-btn on', onclick: () => launch(u.id) }, 'Megnyitás'), h('button', { class: 'fk-btn', onclick: () => togglePin(u.id) }, pins.includes(u.id) ? '★ Rögzítve' : '☆ Rögzítés'),
        h('button', { class: 'fk-btn', onclick: () => goPage(x.d.page) }, 'Oldal →')));
    if (u.consoles.length) { const ul = h('ul', { class: 'list' });
      u.consoles.filter(visible).forEach((c, i) => ul.append(h('li', { onclick: () => launch(c.id) }, h('span', { class: 'k' }, pad2(i + 1)), h('span', { class: 'm' }, c.hu), RUN.has(c.id) ? h('i', { class: 'dot run' }) : h('span', { class: 's' }, c.label))));
      insp.append(ul); }
    insp.hidden = false;
  }
  const callout = $('callout'), leader = $('leader');
  function hover(info) {
    if (!info) { callout.hidden = true; leader.classList.remove('on'); return; }
    const x = UNITS.get(info.id), u = x.u, a = ARCH[(x.console ? null : u.archetype)] || ARCH[x.b.archetype] || {};
    callout.innerHTML = `<div class="ch">${esc(u.hu)}</div><div class="cb"><span>Épület</span><span>${esc(x.console ? x.b.hu + ' · konzol' : (a.hu || ''))}</span>`
      + `<span>Típus</span><span>${esc(u.label)}</span><span>Állapot</span><span>${esc(u.status)}${isRun(u) ? ' · <b>fut</b>' : ''}</span>`
      + (u.consoles && u.consoles.length ? `<span>Konzolok</span><span>${u.consoles.length}</span>` : '') + `</div>`
      + `<div class="cf">${x.console || !u.consoles.length || u.kind === 'meta' ? 'Kattintás: megnyitás' : 'Kattintás: részletek · dupla: megnyitás'}${u.brief ? ' — ' + esc(u.brief.slice(0, 90)) : ''}</div>`;
    const cx = Math.min(innerWidth - 300, info.x + 36), cy = Math.max(60, info.y - 120);
    callout.style.left = cx + 'px'; callout.style.top = cy + 'px'; callout.hidden = false;
    if (info.anchor) { $('leader-l').setAttribute('x1', info.anchor.x); $('leader-l').setAttribute('y1', info.anchor.y); $('leader-l').setAttribute('x2', cx); $('leader-l').setAttribute('y2', cy + 14);
      $('leader-c').setAttribute('cx', info.anchor.x); $('leader-c').setAttribute('cy', info.anchor.y); leader.classList.add('on'); }
  }
  sec._wake = () => {
    if (!campus) {
      campus = createCampus(host, { onSelect: fillInspector, onLaunch: id => launch(id), onHover: hover });
      if (campus) legend.querySelectorAll('button').forEach(b => b.style.setProperty('--d', campus.districtColor(b.dataset.d)));
    }
    campus && campus.pause(false);
  };
  sec._sleep = () => { campus && campus.pause(true); hover(null); };
  on('settings', ({ k }) => { if (!campus) return; if (k === '*' || ['skin', 'theme', 'color', 'shadows'].includes(k)) { requestAnimationFrame(() => { campus.applyTheme(); legend.querySelectorAll('button').forEach(b => b.style.setProperty('--d', campus.districtColor(b.dataset.d))); }); }
    if (k === 'view' || k === '*') campus.setView(SET.view); if (k === '*') campus.setLabels(SET.labels); });
  on('pins', () => { if (inspId && !insp.hidden) fillInspector(inspId); });
  on('run', () => { if (inspId && !insp.hidden) fillInspector(inspId); });
}

// ---------------------------------------------------------------- 01 launch deck
function pageLaunch(sec, p) {
  sec.append(pageHeader(p, 'Kereső, gyorsindító tárcsa, rögzítettek, legutóbbiak és a most futó egységek. Szóköz: a tárcsa bárhonnan.'));
  const grid = h('div', { class: 'bento', style: { '--rows': 4 } }); sec.append(grid);
  const q = h('input', { class: 'q', placeholder: 'Keresés: alkalmazás, adattár, szerver, program…', 'aria-label': 'Keresés' });
  const res = h('ul', { class: 'list', style: { flex: 1 } });
  const all = [...UNITS.values()].filter(x => x.u.kind !== 'meta');
  function search() { const s = norm(q.value); res.innerHTML = '';
    const hits = (s ? all.filter(x => norm(x.u.hu + ' ' + x.u.en + ' ' + x.u.id + ' ' + x.u.label).includes(s)) : all.filter(x => !x.console)).filter(x => visible(x.u)).slice(0, 40);
    hits.forEach(x => res.append(h('li', { onclick: () => launch(x.u.id) }, h('span', { class: 'k' }, x.d.code), h('span', { class: 'm' }, x.u.hu), h('span', { class: 's' }, x.u.label)))); return hits; }
  q.oninput = search; q.onkeydown = e => { if (e.key === 'Enter') { const hh = search(); if (hh[0]) launch(hh[0].u.id); } };
  grid.append(tile('w2 h2', '01', 'Keresés', null, q, res));
  const dial = tile('h2', '02', 'Gyorsindító tárcsa', null);
  const kb = knob(.5, null, 'Tárcsa'); kb.style.margin = 'auto';
  kb.addEventListener('dblclick', () => openRadial()); dial.append(h('div', { class: 'tb', style: { alignItems: 'center', gap: '16px' } }, kb, h('button', { class: 'fk-btn on', onclick: () => openRadial() }, 'Tárcsa megnyitása')));
  grid.append(dial);
  const runT = tile('h2', '03', 'Most fut', null), runL = h('ul', { class: 'list' }); runT.append(runL); grid.append(runT);
  const pinT = tile('w2', '04', 'Rögzítettek', null), pinL = h('div', { class: 'row', style: { flexWrap: 'wrap', gap: '6px', marginTop: '10px', overflow: 'auto' } }); pinT.append(pinL); grid.append(pinT);
  const recT = tile('w2', '05', 'Legutóbbiak', null), recL = h('div', { class: 'row', style: { flexWrap: 'wrap', gap: '6px', marginTop: '10px', overflow: 'auto' } }); recT.append(recL); grid.append(recT);
  const logT = tile('w2', '06', 'Indítások · 14 nap', null), logB = h('div', { class: 'tb' }); logT.append(logB); grid.append(logT);
  const chip = id => { const x = UNITS.get(id); return h('button', { class: 'fk-btn', onclick: () => launch(id) }, (RUN.has(id) ? '● ' : '') + x.u.hu); };
  function refresh() {
    runL.innerHTML = ''; [...RUN].forEach(id => { const x = UNITS.get(id); runL.append(h('li', null, h('i', { class: 'dot run' }), h('span', { class: 'm', onclick: () => { flip(true); desk.focusUnit(id); } }, x.u.hu),
      h('button', { class: 'open', title: 'Leállítás (ablak bezárása)', onclick: () => desk.closeUnit(id) }, '×'))); });
    if (!RUN.size) runL.append(h('li', null, h('span', { class: 's' }, 'Semmi sem fut. Indíts valamit a telepről vagy a keresőből.')));
    pinL.innerHTML = ''; pins.forEach(id => pinL.append(chip(id))); if (!pins.length) pinL.append(h('span', { class: 'sub' }, 'A ☆ jellel rögzíts egységeket ide.'));
    recL.innerHTML = ''; recents.forEach(id => recL.append(chip(id))); if (!recents.length) recL.append(h('span', { class: 'sub' }, 'Még nem indítottál semmit.'));
    const v = last14(), tot = v.reduce((a, b) => a + b, 0);
    logB.innerHTML = `<div class="row" style="justify-content:space-between;align-items:flex-end">${dotMatrix(String(tot), { dot: 2.6, gap: 1.8 })}${spark(v, { w: 220 })}</div><div class="sub" style="margin-top:8px">ma ${v[13]} · 14 nap alatt ${tot} indítás, ebben a böngészőben</div>`;
  }
  on('run', refresh); on('pins', refresh); on('launch', () => setTimeout(refresh)); refresh(); search();
  sec._wake = () => {};
}

// ---------------------------------------------------------------- district pages (02–06)
function pageDistrict(sec, p) {
  const d = districtOf(p.id);
  sec.append(pageHeader(p, d.floorHu + ' — ' + d.brief + ' A telepen: ' + d.plant + '.'));
  const grid = h('div', { class: 'bento', style: { '--rows': 4 } }); sec.append(grid);
  function render() {
    grid.innerHTML = '';
    const bs = d.buildings.filter(b => b.kind !== 'meta' && (visible(b) || b.consoles.some(visible)));
    const units = bs.reduce((n, b) => n + 1 + b.consoles.length, 0), opens = bs.filter(b => b.opens || b.href).length, running = bs.filter(isRun).length;
    const head = tile('head w2', d.code, d.hu, null,
      h('div', { class: 'tb' }, h('div', { class: 'row', style: { justifyContent: 'space-between' } },
        h('div', { html: dotMatrix(String(units), { dot: 3, gap: 2 }) + '<div class="fk-cap" style="margin-top:8px">egység ebben a negyedben</div>' }),
        h('div', { html: ring(running ? running / Math.max(1, bs.length) : opens / Math.max(1, bs.length), running ? running + '' : opens + '', running ? 'FUT' : 'NYITHATÓ') }))),
      h('div', { class: 'tf' }, h('span', { class: 'sub' }, d.plant), h('button', { class: 'fk-btn', onclick: () => { goPage('hq'); setTimeout(() => campus && campus.focus(d.id), 400); } }, 'A telepen →')));
    grid.append(head);
    if (d.id === 'control') {
      const agents = bs.filter(b => b.archetype === 'cooling'), hw = bs.filter(b => b.archetype === 'workshop');
      grid.append(tile('w2', '··', 'Ügynökök és hardver', agents.some(isRun) ? 'GONDOLKODIK' : null,
        h('div', { class: 'tb', html: wave() }), h('div', { class: 'tf' }, h('span', { class: 'sub' }, agents.length + ' ügynök-torony · ' + hw.length + ' műhely'), h('span', { class: 'sub' }, agents.filter(isRun).length + ' fut'))));
    }
    if (d.id === 'yard') return renderYard(grid, d, bs);
    bs.forEach((b, i) => grid.append(unitTile(b, i, b.consoles.length > 3 ? 'h2' : '')));
  }
  render(); on('run', render); on('pins', render); on('settings', ({ k }) => { if (k === 'level' || k === '*') render(); });
  sec._wake = () => {};
}
// the engine room: transformers = servers (with a live probe), the dock = third-party providers, then the rest
const PROBE = new Map();
function renderYard(grid, d, bs) {
  const srv = bs.find(b => b.id === 'servers'), prog = bs.find(b => b.id === 'programs');
  if (srv) { const t = tile('w3 h2', '01', 'Alállomás · helyi szerverek', SET.probe ? 'ÉLŐ' : null); const ul = h('ul', { class: 'list', style: { flex: 1 } });
    srv.consoles.filter(visible).forEach(c => { const sid = c.id.slice(4), s = D.servers.find(x => x.id === sid), st = PROBE.get(sid);
      ul.append(h('li', { onclick: () => launch(c.id) }, h('i', { class: 'dot ' + (RUN.has(c.id) ? 'run' : st === true ? 'ok' : st === false ? 'err' : '') }), h('span', { class: 'k' }, ':' + (s ? s.port : '')), h('span', { class: 'm' }, c.hu.split('·')[0].trim()), h('span', { class: 's' }, st === true ? 'él' : st === false ? 'áll' : '–'))); });
    t.append(ul); grid.append(t); }
  if (prog) { const t = tile('w2 h2', '02', 'Beszállítói dokk · programok', null); const box = h('div', { class: 'row', style: { flexWrap: 'wrap', gap: '8px', marginTop: '10px', overflow: 'auto', alignContent: 'flex-start' } });
    prog.consoles.filter(visible).forEach(c => box.append(h('button', { class: 'fk-btn' + (RUN.has(c.id) ? ' on' : ''), title: c.note, onclick: () => launch(c.id) }, c.hu)));
    t.append(box, h('div', { class: 'tf' }, h('span', { class: 'sub' }, 'Harmadik féltől: a folyamathoz behívott beszállítók'))); grid.append(t); }
  bs.filter(b => b !== srv && b !== prog).forEach((b, i) => grid.append(unitTile(b, i + 2)));
}
async function probeServers() {
  if (!SET.probe || !D.servers.length) return;
  let up = 0;
  await Promise.all(D.servers.map(async s => {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 1500);
    try { await fetch('http://127.0.0.1:' + s.port + '/', { mode: 'no-cors', signal: ctl.signal, cache: 'no-store' }); PROBE.set(s.id, true); up++; }
    catch (e) { PROBE.set(s.id, false); } finally { clearTimeout(t); }
  }));
  emit('probe', { up, n: D.servers.length }); emit('run', {});
}

// ---------------------------------------------------------------- 07 workflows: units chained, run in one go onto a fresh canvas
function pageFlow(sec, p) {
  sec.append(pageHeader(p, 'Fűzz egységeket láncba (pl. Sketcher → Planner → kalkulátor → Workflow Kit), mentsd el, és egy kattintással nyisd meg mindet egy új vásznon.'));
  const grid = h('div', { class: 'bento', style: { '--rows': 4 } }); sec.append(grid);
  let draft = { name: '', steps: [] };
  const q = h('input', { class: 'q', placeholder: 'Egység hozzáadása…' }), pick = h('ul', { class: 'list', style: { flex: 1 } });
  const steps = h('ul', { class: 'list', style: { flex: 1 } }), name = h('input', { class: 'tx', placeholder: 'A folyamat neve', style: { flex: 1 } });
  const saved = h('ul', { class: 'list', style: { flex: 1 } });
  const all = [...UNITS.values()].filter(x => x.u.kind !== 'meta');
  function renderPick() { const s = norm(q.value); pick.innerHTML = '';
    all.filter(x => visible(x.u) && (!s || norm(x.u.hu + ' ' + x.u.label).includes(s))).slice(0, 30).forEach(x => pick.append(h('li', { onclick: () => { draft.steps.push(x.u.id); renderSteps(); } }, h('span', { class: 'k' }, '+'), h('span', { class: 'm' }, x.u.hu), h('span', { class: 's' }, x.d.code)))); }
  function renderSteps() { steps.innerHTML = '';
    draft.steps.forEach((id, i) => { const x = UNITS.get(id); steps.append(h('li', null, h('span', { class: 'k' }, pad2(i + 1)), h('span', { class: 'm' }, x ? x.u.hu : id),
      h('button', { class: 'open', title: 'Feljebb', onclick: () => { if (i) { [draft.steps[i - 1], draft.steps[i]] = [draft.steps[i], draft.steps[i - 1]]; renderSteps(); } } }, '↑'),
      h('button', { class: 'open', title: 'Törlés', onclick: () => { draft.steps.splice(i, 1); renderSteps(); } }, '×'))); });
    if (!draft.steps.length) steps.append(h('li', null, h('span', { class: 's' }, 'Üres lánc: válassz balról.'))); }
  function renderSaved() { saved.innerHTML = '';
    workflows.forEach((w, i) => saved.append(h('li', null, h('span', { class: 'k' }, w.steps.length + '×'), h('span', { class: 'm' }, w.name),
      h('button', { class: 'fk-btn', onclick: () => runFlow(w) }, '▶'), h('button', { class: 'open', title: 'Szerkesztés', onclick: () => { draft = { name: w.name, steps: [...w.steps] }; name.value = w.name; renderSteps(); } }, '✎'),
      h('button', { class: 'open', title: 'Törlés', onclick: () => { workflows.splice(i, 1); LS.set('workflows', workflows); renderSaved(); } }, '×'))));
    if (!workflows.length) saved.append(h('li', null, h('span', { class: 's' }, 'Még nincs mentett folyamat.'))); }
  q.oninput = renderPick;
  grid.append(tile('w2 h2', '01', 'Egységek', null, q, pick),
    tile('w2 h2', '02', 'Lánc', null, h('div', { class: 'row' }, name, h('button', { class: 'fk-btn on', onclick: () => {
      const n = name.value.trim() || 'Folyamat ' + (workflows.length + 1); if (!draft.steps.length) return toast('Üres lánc');
      workflows = workflows.filter(w => w.name !== n); workflows.unshift({ name: n, steps: [...draft.steps] }); LS.set('workflows', workflows); renderSaved(); toast('Folyamat mentve · ' + n); } }, 'Mentés')),
      steps, h('div', { class: 'tf' }, h('button', { class: 'fk-btn', onclick: () => runFlow({ name: name.value || 'Vázlat', steps: draft.steps }) }, '▶ Próbaindítás'), h('button', { class: 'fk-btn', onclick: () => { draft = { name: '', steps: [] }; name.value = ''; renderSteps(); } }, 'Új'))),
    tile('w2 h2', '03', 'Mentett folyamatok', null, saved));
  renderPick(); renderSteps(); renderSaved(); on('workflows', renderSaved);
  sec._wake = () => {};
}
function runFlow(w) { if (!w.steps.length) return; desk.newCanvas(w.name, true); w.steps.forEach((id, i) => setTimeout(() => launch(id, { from: 'flow', quiet: true }), i * 120)); toast('▶ ' + w.name + ' · ' + w.steps.length + ' egység'); }

// ---------------------------------------------------------------- 08 sessions
function pageSessions(sec, p) {
  sec.append(pageHeader(p, 'Egy munkamenet mindkét oldalt rögzíti: az Asztal vásznait és ablakait, a futó egységeket, a Tablet oldalát, a rögzítetteket és a beállításokat.'));
  const grid = h('div', { class: 'bento', style: { '--rows': 4 } }); sec.append(grid);
  const name = h('input', { class: 'tx', placeholder: 'Munkamenet neve', style: { flex: 1 } }), list = h('ul', { class: 'list', style: { flex: 1 } });
  function render() { list.innerHTML = '';
    slots.list().forEach((s, i) => list.append(h('li', null, h('span', { class: 'k' }, (s.desktop?.canvases || []).reduce((n, c) => n + c.windows.length, 0) + '▢'),
      h('span', { class: 'm' }, s.name), h('span', { class: 's' }, s.savedAt.slice(0, 16).replace('T', ' ')),
      h('button', { class: 'fk-btn', onclick: () => { try { restore(s); toast('Betöltve · ' + s.name); } catch (e) { toast(e.message); } } }, 'Betöltés'),
      h('button', { class: 'open', title: 'Letöltés fájlként', onclick: () => download(s, 'vrg-tablet-' + s.name.replace(/[^\w-]+/g, '_') + '.json') }, '⤓'),
      h('button', { class: 'open', title: 'Törlés', onclick: () => { const l = slots.list(); l.splice(i, 1); slots.save(l); } }, '×'))));
    if (!slots.list().length) list.append(h('li', null, h('span', { class: 's' }, 'Nincs mentett munkamenet.'))); }
  grid.append(
    tile('w2', '01', 'Mentés most', null, h('div', { class: 'tb' }, h('div', { class: 'row' }, name, h('button', { class: 'fk-btn on', onclick: () => { saveSlot(name.value.trim() || new Date().toLocaleString('hu-HU')); name.value = ''; } }, 'Mentés'))),
      h('div', { class: 'tf' }, h('button', { class: 'fk-btn', onclick: () => download(snapshot('export'), 'vrg-tablet-session.json') }, '⤓ Exportálás fájlba'), h('button', { class: 'fk-btn', onclick: importFile }, '⤒ Betöltés fájlból'))),
    tile('w2', '02', 'Automatikus mentés', null, h('div', { class: 'tb' }, h('div', { class: 'row' }, toggle(SET.autosave, v => setSetting('autosave', v), 'Automatikus mentés'), h('span', null, 'Minden változás után; induláskor visszatölt.'))),
      h('div', { class: 'tf' }, h('button', { class: 'fk-btn', onclick: () => { const a = LS.get('autosave'); if (a) { restore(a); toast('Utolsó állapot visszatöltve'); } else toast('Nincs automatikus mentés'); } }, 'Utolsó állapot'))),
    tile('w3 h2', '03', 'Mentett munkamenetek', null, list));
  render(); on('slots', render);
  sec._wake = render;
}

// ---------------------------------------------------------------- 09 settings
const SKINS = [
  ['suit', 'Fekete Öltöny', 'Man in Black, Delos ARG: hajszálvonal, vékony betű', ['#040405', '#121215', '#d8d2c4']],
  ['ember', 'Parázs', 'Ipari iker: grafit, egy izzó narancs, pontmátrix', ['#141416', '#26272b', '#ff5a1f']],
  ['dot', 'Pontmátrix', 'Telefonos nyugalom: fekete-fehér csempe, piros pont', ['#5f6062', '#0d0d0d', '#ff2a1f']],
  ['glass', 'Grafitüveg', 'Lágy grafit, matt üveg, fehér gomb, hatszög', ['#1d1e22', '#313238', '#f4f1ea']],
];
function pageSettings(sec, p) {
  sec.append(pageHeader(p, 'A kártya két oldalára egyszerre érvényes. A START.cmd marad a háttér referenciája; ez a felület csak egy másik ajtó ugyanoda.'));
  const grid = h('div', { class: 'bento wide', style: { '--rows': 3 } }); sec.append(grid); sec.classList.add('wide');
  const skins = h('div', { class: 'skins' });
  SKINS.forEach(([id, name, desc, sw]) => { const b = h('button', { class: 'skin-card' + (SET.skin === id ? ' on' : ''), onclick: () => { setSetting('skin', id); skins.querySelectorAll('.skin-card').forEach(x => x.classList.toggle('on', x === b)); } },
    h('div', { class: 'sw', style: { background: sw[0] } }, h('i', { style: { background: sw[1] } }), h('i', { style: { background: sw[1], height: '90%' } }), h('i', { style: { background: sw[2], height: '35%' } })), h('b', null, name), h('span', null, desc)); skins.append(b); });
  const row = (label, ctl) => h('div', { class: 'row' }, h('label', null, label), ctl);
  grid.append(
    tile('w3 h2', '01', 'Tervezési rendszer · bőr', null, h('div', { class: 'tb' }, skins)),
    tile('w2 h2', '02', 'Megjelenés', null, h('div', { class: 'tb' },
      row('Téma', seg([['dark', 'Sötét'], ['light', 'Világos']], SET.theme, v => setSetting('theme', v))),
      row('Szín', seg([['full', 'Színkódolt'], ['narrow', 'Visszafogott'], ['mono', 'Fekete-fehér']], SET.color, v => setSetting('color', v))),
      row('Mozgás', toggle(SET.motion, v => setSetting('motion', v), 'Mozgás')),
      row('Árnyékok (3D)', toggle(SET.shadows, v => setSetting('shadows', v), 'Árnyékok')))),
    tile('w2 h2', '03', 'Kezelés', null, h('div', { class: 'tb' },
      row('Kezesség · fordítógomb', seg([['left', 'Bal felső'], ['right', 'Jobb felső']], SET.corner, v => setSetting('corner', v))),
      row('Oldalak elrendezése', seg([['scroll', 'Görgetett oldalak'], ['tiles', 'Csempés (Win8)']], SET.layout, v => { setSetting('layout', v); setTimeout(() => goPage(curPage), 50); })),
      row('Szint', seg([['user', 'Felhasználó'], ['dev', 'Fejlesztő'], ['all', 'Minden']], SET.level, v => setSetting('level', v))),
      row('Új vászon', seg([['session', 'Munkamenetenként'], ['each', 'Minden indításnál'], ['active', 'Az aktívra']], SET.canvasMode, v => setSetting('canvasMode', v))),
      row('Szerverszonda', toggle(SET.probe, v => { setSetting('probe', v); probeServers(); }, 'Szerverszonda')))),
    tile('w2', '04', 'Billentyűk', null, h('div', { class: 'tb', html: '<div class="sub" style="white-space:normal;line-height:1.9"><kbd>F</kbd> átfordítás · <kbd>Szóköz</kbd> tárcsa · <kbd>1</kbd>–<kbd>9</kbd>, <kbd>0</kbd> oldalak · <kbd>Q</kbd>/<kbd>E</kbd> forgatás · <kbd>Home</kbd> alapnézet · <kbd>Esc</kbd> bezár</div>' })),
    tile('w2', '05', 'Rólunk', null, h('div', { class: 'tb', html: `<div class="sub" style="white-space:normal">VRG Tablet · TT munkavonal · ${D.units} egység, ${D.districts.length} negyed · katalógus ${esc(D.built)}<br>${SHELL ? 'Az Asztal héjában fut: az indítások a héjhoz is mennek.' : 'Böngészőben fut: ami fájl vagy szerver, ablakban nyílik; a többi a START-ból.'}</div>` })));
  sec._wake = () => {};
}

// ---------------------------------------------------------------- the radial launcher (overlay)
function openRadial() {
  const R = $('radial'); R.innerHTML = ''; R.hidden = false;
  const S = 760, c = S / 2, r0 = 92, r1 = 200, r2 = 340, ds = D.districts;
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', `0 0 ${S} ${S}`);
  svg.innerHTML = '<defs><radialGradient id="knobgrad" cx=".4" cy=".35"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#c9c9cc"/></radialGradient></defs>';
  const arc = (a0, a1, ra, rb) => { const p = (a, r) => [c + Math.cos(a) * r, c + Math.sin(a) * r]; const [x0, y0] = p(a0, rb), [x1, y1] = p(a1, rb), [x2, y2] = p(a1, ra), [x3, y3] = p(a0, ra), lg = a1 - a0 > Math.PI ? 1 : 0;
    return `M${x0} ${y0}A${rb} ${rb} 0 ${lg} 1 ${x1} ${y1}L${x2} ${y2}A${ra} ${ra} 0 ${lg} 0 ${x3} ${y3}Z`; };
  const outer = document.createElementNS(NS, 'g');
  const step = Math.PI * 2 / ds.length;
  function showOuter(i) {
    outer.innerHTML = ''; svg.querySelectorAll('.sec').forEach((g, k) => g.classList.toggle('on', k === i));
    const d = ds[i], bs = d.buildings.filter(b => visible(b)).sort((a, b) => (isRun(b) - isRun(a)) || (pins.includes(b.id) - pins.includes(a.id))).slice(0, 12);
    const span = Math.min(Math.PI * 1.1, bs.length * .2), mid = -Math.PI / 2 + (i + .5) * step, a0 = mid - span / 2, w = span / Math.max(1, bs.length);
    bs.forEach((b, k) => { const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'out');
      const am = a0 + (k + .5) * w, tx = c + Math.cos(am) * (r1 + r2) / 2, ty = c + Math.sin(am) * (r1 + r2) / 2;
      // labels run along the radius, turned upright on the left half
      g.innerHTML = `<path d="${arc(a0 + k * w + .006, a0 + (k + 1) * w - .006, r1 + 8, r2)}"/><text x="${tx}" y="${ty + 3}" transform="rotate(${am * 180 / Math.PI + (Math.cos(am) < 0 ? 180 : 0)} ${tx} ${ty})">${esc(b.hu.slice(0, 20))}${isRun(b) ? ' ●' : ''}</text>`;
      g.onclick = () => { closeRadial(); launch(b.id); }; outer.append(g); });
  }
  ds.forEach((d, i) => { const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'sec');
    const a0 = -Math.PI / 2 + i * step, a1 = a0 + step, am = (a0 + a1) / 2, tx = c + Math.cos(am) * (r0 + r1) / 2, ty = c + Math.sin(am) * (r0 + r1) / 2;
    g.innerHTML = `<path d="${arc(a0 + .01, a1 - .01, r0, r1)}"/><text x="${tx}" y="${ty - 4}">${esc(d.code)}</text><text x="${tx}" y="${ty + 10}">${esc(d.hu.split(' ')[0])}</text>`;
    g.onmouseenter = () => showOuter(i); g.onclick = () => showOuter(i); svg.append(g); });
  const hub = document.createElementNS(NS, 'g'); hub.setAttribute('class', 'hub');
  hub.innerHTML = `<circle cx="${c}" cy="${c}" r="${r0 - 8}"/><text class="big" x="${c}" y="${c + 2}">VRG</text><text x="${c}" y="${c + 22}">Esc · bezár</text>`;
  hub.style.cursor = 'pointer'; hub.onclick = closeRadial;
  svg.append(outer, hub); R.append(svg); showOuter(0);
  R.onclick = e => { if (e.target === R) closeRadial(); };
}
function closeRadial() { $('radial').hidden = true; }

// ---------------------------------------------------------------- page registry, nav, current-page tracking
const BUILDERS = { hq: pageHQ, launch: pageLaunch, work: pageDistrict, apps: pageDistrict, lab: pageDistrict, archive: pageDistrict, engine: pageDistrict, flow: pageFlow, sessions: pageSessions, settings: pageSettings };
function buildPages() {
  const main = $('pages'), nav = $('pnav');
  for (const p of D.pages) {
    const sec = h('section', { class: 'page ' + p.id, id: 'p-' + p.id, 'data-page': p.id }); main.append(sec); PAGES.set(p.id, sec);
    (BUILDERS[p.id] || (() => {}))(sec, p);
    nav.append(h('button', { 'data-go': p.id, onclick: () => goPage(p.id) }, h('b', null, p.no), p.hu));
  }
  // the observer only wakes and sleeps pages; the current page is read where the scroll settles (an observer races a smooth scroll)
  const io = new IntersectionObserver(es => { for (const e of es) { const s = PAGES.get(e.target.dataset.page);
    if (e.isIntersecting) s._wake && s._wake(); else s._sleep && s._sleep(); } }, { root: main, threshold: 0 });
  PAGES.forEach(s => io.observe(s));
  let settle = 0;
  main.addEventListener('scroll', () => { clearTimeout(settle); settle = setTimeout(() => {
    const r0 = main.getBoundingClientRect(), side = SET.layout === 'tiles';
    let best = null, bd = Infinity;
    PAGES.forEach((s, id) => { const r = s.getBoundingClientRect(), d = Math.abs(side ? r.left - r0.left : r.top - r0.top); if (d < bd) { bd = d; best = id; } });
    if (best) markPage(best);
  }, 140); }, { passive: true });
  hooks.page = () => curPage;
  hooks.goPage = (id, o = {}) => { const s = PAGES.get(id); if (!s) return; if (!o.keepFace) flip(false);
    // 'auto' would inherit the CSS scroll-behavior: smooth, and two queued smooth scrolls race; 'instant' really jumps
    s.scrollIntoView({ behavior: SET.motion && !o.instant ? 'smooth' : 'instant', block: 'start', inline: 'start' }); markPage(id); };
}
function markPage(id) { curPage = id; document.querySelectorAll('#pnav button').forEach(b => b.classList.toggle('on', b.dataset.go === id)); if (location.hash !== '#' + id) history.replaceState(null, '', '#' + id); }
