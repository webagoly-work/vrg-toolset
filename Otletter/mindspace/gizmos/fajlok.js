// MindSpace · the file panel's frontend expressions and the switchboard (DESIGN.md §1, §17).
// Every piece here is a frontend switch that starts OFF; with all of them off the page looks and works like the source.
//   files.nodes       a file idea is drawn as its type's body (nodes/bodies-filetype.js) instead of a text body
//   files.tag         the hover label adds the extension tag (".pdf · dokumentum")
//   files.dropzone    dropping files on the space brings them in (the backend: features/files-core.js)
//   files.picker      a Fájlok… button in the dock, beside Bedobom: pick files to bring them in
//   files.reread      an Újraolvasás button on the card of a file idea whose handle was kept (backend: features/handles.js)
//   files.exportMenu  a Kivitel button in the header: every export format and a picture of the space
//   switchboard       Alt+Shift+M opens the panel of switches; nothing on screen points to it
// Needs, loaded before it: features/switches.js, gizmos/hooks.js, nodes/filetypes.js, features/files-core.js,
// gizmos/app-shim.js, ../app/js/draw-kit.js, nodes/bodies-filetype.js; ../core/otlettar-core.js for two export formats.
// It reaches the page's own functions (otletek, ment, helyiTest, …) by name: they are the source's script globals.
'use strict';
(function () {
  const MS = window.MindSpace || {}, S = MS.switches, H = window.MindSpaceHook;
  const TYPES = window.MindSpaceFiletypes, FILES = window.MindSpaceFiles, App = window.OtletterApp || {}, K = App.draw;
  const HL = window.MindSpaceHandles, CAN = HL ? HL.supported(window) : { pick: false, drop: false, store: false };
  const HS = HL && CAN.store ? HL.createHandleStore() : null;
  if (!S || !H || !H.add || !TYPES || !FILES) return;          // a missing layer = nothing changes
  const $ = id => document.getElementById(id);
  const on = id => S.isOn(id);
  // the source's own state and functions, through the bridge at the end of its script (mindspace.html)
  const page = name => { const P = window.MindSpacePage; return P ? P[name] : undefined; };
  const tell = s => { const j = page('jelez'); if (typeof j === 'function') j(s); };

  // ---------------------------------------------------------------- the look of the derived components (DESIGN §12)
  const css = document.createElement('style');
  css.textContent = `
.ms-tag{display:inline-block;margin-left:8px;padding:0 7px;border:1px solid var(--line);border-radius:10px;font:11px/18px ui-monospace,Menlo,monospace;color:#8a86ad;vertical-align:1px}
#msDrop{position:fixed;inset:0;display:grid;place-items:center;pointer-events:none;opacity:0;transition:opacity .25s;z-index:30}
#msDrop.lat{opacity:1}
#msDrop .gyuru{position:absolute;inset:clamp(10px,2vw,22px);border:1.5px dashed rgba(124,245,212,.55);border-radius:22px;box-shadow:inset 0 0 80px rgba(124,245,212,.08)}
#msDrop .kartya{background:var(--glass);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border:1px solid var(--line);border-radius:22px;padding:20px 22px;text-align:center;max-width:22em}
#msDrop h2{font:600 24px/1.15 Syne,sans-serif;margin:0 0 6px}#msDrop p{color:var(--dim);font-size:14px;margin:0}
#msValaszt{flex:none;min-height:44px;padding:0 14px;border-radius:12px;border:1px solid var(--line);background:rgba(255,255,255,.04);cursor:pointer;font-size:15px}
#msValaszt:hover{background:rgba(255,255,255,.1)}
.ms-modal{position:fixed;inset:0;background:rgba(4,3,12,.7);display:grid;place-items:center;padding:16px;z-index:40}
.ms-modal .kartya{width:min(560px,100%);max-height:100%;overflow:auto;background:#120f26;border:1px solid var(--line);border-radius:22px;padding:22px;position:relative}
.ms-modal h2,#msTabla h2{font:600 24px/1.15 Syne,sans-serif;margin:0 0 6px}
.ms-modal p,#msTabla p{color:var(--dim);font-size:14px;margin:0 0 12px}
.ms-modal .sor{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
.ms-modal .sor button,#msTabla .lab button{min-height:44px;padding:0 16px;border-radius:12px;border:1px solid var(--line);background:rgba(255,255,255,.05);cursor:pointer}
.ms-modal .sor button:hover,#msTabla .lab button:hover{background:rgba(255,255,255,.1)}
.ms-modal .sor button.fo{background:linear-gradient(135deg,#7cf5d4,#8f7bff);color:#0b0820;border:0;font-weight:600}
.ms-x{position:absolute;right:12px;top:12px;width:44px;height:44px;border-radius:12px;border:1px solid var(--line);background:rgba(255,255,255,.04);cursor:pointer;font-size:18px}
#msTabla{position:fixed;right:clamp(12px,2vw,24px);top:clamp(80px,12vh,110px);bottom:110px;width:min(380px,calc(100% - 24px));display:flex;flex-direction:column;background:var(--glass);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border:1px solid var(--line);border-radius:22px;padding:18px 16px 12px;z-index:35}
#msTabla .lista{overflow:auto;flex:1;margin:0 -6px;padding:0 6px}
#msTabla h3{font:600 13px/1.3 Inter,sans-serif;color:var(--dim);margin:14px 0 4px;letter-spacing:.04em;text-transform:uppercase}
#msTabla .kap{display:flex;gap:12px;align-items:center;width:100%;text-align:left;background:none;border:0;border-radius:12px;padding:8px;min-height:44px;cursor:pointer;color:var(--ink)}
#msTabla .kap:hover{background:rgba(255,255,255,.07)}
#msTabla .kap[aria-disabled=true]{cursor:not-allowed;opacity:.5}
#msTabla .kap b{display:block;font-weight:600;font-size:14px}#msTabla .kap small{display:block;color:var(--dim);font-size:12px;line-height:1.35}
#msTabla .sav{flex:none;width:34px;height:20px;border-radius:10px;background:rgba(255,255,255,.08);border:1px solid var(--line);position:relative}
#msTabla .sav::after{content:'';position:absolute;left:3px;top:3px;width:12px;height:12px;border-radius:50%;background:#a39fc4;transition:transform .18s,background .18s,box-shadow .18s}
#msTabla .kap[aria-checked=true] .sav{border-color:var(--acc)}
#msTabla .kap.valaszto .sav{width:20px;border-radius:50%;background:var(--ms-gradient-title,linear-gradient(90deg,#fff,#b9a8ff 60%,#7cf5d4))}
#msTabla .kap.valaszto .sav::after{display:none}
#msTabla .kap[aria-checked=true] .sav::after{transform:translateX(14px);background:#7cf5d4;box-shadow:0 0 10px #7cf5d4}
#msTabla .lab{border-top:1px solid var(--line);padding-top:10px;margin-top:6px;display:flex;gap:8px;justify-content:space-between;align-items:center}
#msTabla .lab small{color:#8a86ad;font-size:12px}`;
  document.head.appendChild(css);

  // ---------------------------------------------------------------- files.nodes: a file floats as its type's body
  const GEO = new Map();
  if (K && App.bodies) H.add('body', (o, T, r, t, g, A) => {
    if (!o || !o.fajl || !on('files.nodes')) return false;
    const B = TYPES.bodyOf(o.fajl.nev), impl = App.bodies.get(B.forma); if (!impl) return false;
    const key = o.id + B.forma; let G = GEO.get(key);
    if (!G) { G = impl.geometry ? impl.geometry(K.rnd(TYPES.hash(key) || 1), B, o) || {} : {}; GEO.set(key, G); }
    K.g = g; K.A = A; impl.draw(K, r, B.szin, B.szin2, t, B.energia, G);
    return true;
  });

  // ---------------------------------------------------------------- files.tag: the extension in the hover label
  // the last frame, for the vector picture (a reference only: nothing is computed until a picture is asked for)
  let lastFrame = null;
  H.add('frame', c => { lastFrame = c; });

  H.add('frame', () => {
    const c = $('cimke'); if (!c) return;
    const hv = page('hover'), tag = c.querySelector('.ms-tag');
    const want = hv && hv.fajl && on('files.tag') ? (hv.fajl.ext ? '.' + hv.fajl.ext + ' · ' : '') + (TYPES.category(hv.fajl.kat) || { hu: hv.fajl.kat }).hu : '';
    if (!want) { if (tag) tag.remove(); return; }
    if (tag && tag.textContent === want) return;
    if (tag) tag.remove();
    const s = document.createElement('span'); s.className = 'ms-tag'; s.textContent = want; c.appendChild(s);
  });

  // ---------------------------------------------------------------- the backend, as a page action
  // handles: optional, parallel to files (a FileSystemFileHandle or null each); kept only while files.handles is on
  async function bringIn(files, handles) {
    if (!on('files.import')) { tell('A fájlok behozása ki van kapcsolva (Alt+Shift+M).'); return { ideas: [], skipped: [] }; }
    const res = await FILES.importFiles(files, { types: TYPES });
    const L = page('otletek'), hely = page('hely'), hash = page('hash'), helyiTest = page('helyiTest'), tiszt = page('tisztTest');
    const szuletes = page('szuletes'), frissitSzam = page('frissitSzam'), csendul = page('csendul'), ment = page('ment');
    if (!Array.isArray(L) || typeof helyiTest !== 'function') throw new Error('MindSpace: the page is not ready');
    const have = new Set(L.map(o => o.id)), born = [];
    for (const x of res.ideas) {
      if (x.id && have.has(x.id)) continue;
      const id = x.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      let T = x.test && typeof tiszt === 'function' ? tiszt(x.test) : null;
      if (!T) {
        T = helyiTest(x.szoveg);
        if (x.fajl) { const B = TYPES.bodyOf(x.fajl.nev); Object.assign(T, { szin: B.szin, szin2: B.szin2, nev: B.nev, megtestesules: B.megtestesules }); }
      }
      const o = { id, szoveg: x.szoveg, ido: x.ido || Date.now(), hely: x.hely || hely(hash(id)), test: T, szulok: x.szulok || [] };
      if (x.fajl) o.fajl = x.fajl;
      const h = handles && x.fajl && x.src != null ? handles[x.src] : null;
      if (h && HS && on('files.handles')) HS.put(id, h, x.fajl.nev).catch(() => { /* no handle kept: the file stays a reference */ });
      have.add(id); born.push(o);
    }
    born.forEach((o, i) => setTimeout(() => { L.push(o); szuletes[o.id] = performance.now(); frissitSzam(); csendul(o, 'szul'); ment(o); }, i * 260));
    const n = born.length, sk = res.skipped.length;
    tell(n ? `${n} új test érkezik a térbe${sk ? ` · ${sk} kimaradt` : ''}.` : sk ? 'Egyik fájl sem jött át: ' + res.skipped[0].why : 'Ezek már mind a térben vannak.');
    return { ideas: born, skipped: res.skipped };
  }
  function exportNow(fmt) {
    if (!on('files.export')) throw new Error('A kivitel ki van kapcsolva.');
    return FILES.exportAs(fmt, page('otletek') || [], { core: window.Otlettar, title: 'MindSpace' });
  }
  function download(name, blob) {
    const a = document.createElement('a'), u = URL.createObjectURL(blob);
    a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
  }
  // the same moment as shapes: positions, sizes, fog, colours and thread curves from the last frame
  function pictureSVG() {
    const c = lastFrame; if (!c) throw new Error('A tér még nem rajzolt egy képkockát sem.');
    const bodies = (c.nodes || []).map(v => {
      const T = v.T || {}, fn = v.o && v.o.fajl && on('files.nodes') ? TYPES.bodyOf(v.o.fajl.nev) : null;
      return { id: v.o && v.o.id, x: v.p.x, y: v.p.y, z: v.p.z, r: v.r, szin: (fn || T).szin, szin2: (fn || T).szin2,
        nev: T.nev || (v.o && v.o.szoveg || '').slice(0, 40), forma: (fn || T).forma, ext: v.o && v.o.fajl ? v.o.fajl.ext : '' };
    });
    const threads = (c.links || []).map(l => ({ a: l.a && l.a.id, b: l.b && l.b.id, seed: l.seed, n: l.n, sz: l.sz }));
    const T = window.MindSpaceTemak, look = T ? T.look() : null;
    const text = FILES.sceneSVG({ W: c.W, H: c.H, t: c.t, bodies, threads }, { title: 'MindSpace', look });
    return new Blob([text], { type: 'image/svg+xml;charset=utf-8' });
  }
  function picture() {
    // the canvas holds the source page's own pixels; a chosen theme is added the way the eye sees it
    return new Promise((ok, no) => { let cv = $('ter'); if (!cv) return no(new Error('no canvas'));
      const T = window.MindSpaceTemak; if (T && T.look()) cv = T.paint(cv, innerWidth, innerHeight);
      cv.toBlob(b => (b ? ok(b) : no(new Error('the picture failed'))), 'image/png'); });
  }

  // ---------------------------------------------------------------- files.dropzone
  let drop = null, depth = 0;
  const dropOk = e => on('files.dropzone') && on('files.import') && e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files');
  function dropShow(v) {
    if (v && !drop) {
      drop = document.createElement('div'); drop.id = 'msDrop'; drop.setAttribute('aria-hidden', 'true');
      drop.innerHTML = '<div class="gyuru"></div><div class="kartya"><h2>Engedd el a térben</h2><p>Minden fájl a saját típusának testeként születik meg.</p></div>';
      document.body.appendChild(drop); void drop.offsetWidth;
    }
    if (drop) drop.classList.toggle('lat', v);
  }
  addEventListener('dragenter', e => { if (!dropOk(e)) return; e.preventDefault(); depth++; dropShow(true); });
  addEventListener('dragover', e => { if (!dropOk(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
  addEventListener('dragleave', e => { if (!dropOk(e)) return; if (--depth <= 0) { depth = 0; dropShow(false); } });
  // the handles must be asked for while the drop event lasts; they arrive later
  function dropHandles(dt) {
    if (!CAN.drop || !HS || !on('files.handles') || !dt.items) return null;
    return Promise.all([...dt.items].filter(it => it.kind === 'file').map(it => it.getAsFileSystemHandle().then(h => (h && h.kind === 'file' ? h : null), () => null)));
  }
  addEventListener('drop', e => {
    if (!dropOk(e)) return;                       // off: the source's own behaviour
    e.preventDefault(); depth = 0; dropShow(false);
    const files = [...e.dataTransfer.files], hp = dropHandles(e.dataTransfer);
    (hp || Promise.resolve(null)).then(hs => bringIn(files, hs)).catch(err => tell('A behozás nem sikerült: ' + err.message));
  });

  // ---------------------------------------------------------------- files.picker
  // Chrome and Edge: the system picker gives handles, so the files can be re-read later; elsewhere a plain file input
  async function pickFiles() {
    if (CAN.pick && HS && on('files.handles')) {
      let hs; try { hs = await window.showOpenFilePicker({ multiple: true }); } catch (e) { if (e && e.name === 'AbortError') return; hs = null; }
      if (hs) { try { await bringIn(await Promise.all(hs.map(h => h.getFile())), hs); } catch (err) { tell('A behozás nem sikerült: ' + err.message); } return; }
    }
    pickIn.click();
  }
  let pickIn = null;
  function pickerButton() {
    const want = on('files.picker'), dob = $('dob');
    let b = $('msValaszt');
    if (want && !b && dob && dob.parentNode) {
      if (!pickIn) {
        pickIn = document.createElement('input'); pickIn.type = 'file'; pickIn.multiple = true; pickIn.hidden = true; pickIn.id = 'msFajlBe';
        pickIn.addEventListener('change', () => { const L = pickIn.files; if (L && L.length) bringIn(L).catch(err => tell('A behozás nem sikerült: ' + err.message)).finally(() => { pickIn.value = ''; }); });
        document.body.appendChild(pickIn);
      }
      b = document.createElement('button'); b.id = 'msValaszt'; b.type = 'button'; b.textContent = 'Fájlok…';
      b.setAttribute('aria-label', 'Fájlok behozása tallózással'); b.onclick = pickFiles;
      dob.parentNode.insertBefore(b, dob);
    }
    if (!want && b) b.remove();
  }

  // ---------------------------------------------------------------- files.exportMenu
  function exportButton() {
    const want = on('files.exportMenu'), hg = document.querySelector('header .hg');
    let b = $('msKivitel');
    if (want && !b && hg) { b = document.createElement('button'); b.id = 'msKivitel'; b.type = 'button'; b.textContent = 'Kivitel'; b.onclick = exportOpen; hg.insertBefore(b, $('hang')); }
    if (!want && b) b.remove();
  }
  let modal = null;
  function exportClose() { if (modal) { modal.remove(); modal = null; const b = $('msKivitel'); if (b) b.focus(); } }
  function exportOpen() {
    if (modal) return;
    const n = (page('otletek') || []).length;
    modal = document.createElement('div'); modal.className = 'ms-modal'; modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-labelledby', 'msKCim');
    modal.innerHTML = `<div class="kartya"><button class="ms-x" aria-label="Bezár">×</button><h2 id="msKCim">Kivitel</h2>
      <p>${n ? `${n} ötlet megy ki, a választott formában. A fájlok helyén csak a nevük, méretük és ujjlenyomatuk.` : 'A tér még csendes: nincs mit kivinni.'}</p>
      <div class="sor"></div><p style="margin-top:14px">A kép a tér mostani pillanatát menti el: a PNG pontosan, ahogy látod; az SVG alakzatokban, szerkeszthetően.</p><div class="sor kep"></div></div>`;
    const row = modal.querySelector('.sor');
    for (const f of FILES.FORMATS) {
      if (f.needs === 'core' && !window.Otlettar) continue;
      const b = document.createElement('button'); b.textContent = f.hu; b.title = f.about; b.disabled = !n;
      b.onclick = () => { try { const x = exportNow(f.id); download(x.name, new Blob([x.text], { type: x.mime + ';charset=utf-8' })); tell(x.name + ' elkészült.'); } catch (err) { tell(err.message); } };
      row.appendChild(b);
    }
    const kb = document.createElement('button'); kb.className = 'fo'; kb.textContent = 'Kép a térről (PNG)';
    kb.onclick = () => picture().then(b => { download('mindspace-' + new Date().toISOString().slice(0, 10) + '.png', b); tell('A kép elkészült.'); }, err => tell(err.message));
    modal.querySelector('.kep').appendChild(kb);
    const sb = document.createElement('button'); sb.textContent = 'Kép a térről (SVG)';
    sb.title = 'Vektoros kép: a testek helye, mérete és színe, a fonalak íve; minden test neve a saját címkéjében.';
    sb.onclick = () => { try { download('mindspace-' + new Date().toISOString().slice(0, 10) + '.svg', pictureSVG()); tell('Az SVG kép elkészült.'); } catch (err) { tell(err.message); } };
    modal.querySelector('.kep').appendChild(sb);
    modal.addEventListener('click', e => { if (e.target === modal) exportClose(); });
    modal.querySelector('.ms-x').onclick = exportClose;
    document.body.appendChild(modal); (row.querySelector('button:not(:disabled)') || kb).focus();
  }

  // ---------------------------------------------------------------- the switchboard (Alt+Shift+M)
  let tabla = null;
  const GROUPS = [['Látvány', f => f.layer === 'frontend' && f.kind !== 'gesture'], ['Háttér', f => f.layer === 'backend']];
  function tablaRajz() {
    if (!tabla) return;
    const box = tabla.querySelector('.lista'), top = box.scrollTop, act = document.activeElement, focusId = act && act.dataset && act.dataset.id;
    box.replaceChildren();
    const all = S.list(), byId = new Map(all.map(f => [f.id, f]));
    for (const [title, pick] of GROUPS) {
      const h = document.createElement('h3'); h.textContent = title; box.appendChild(h);
      for (const f of all.filter(pick)) {
        const b = document.createElement('button'); b.className = 'kap'; b.type = 'button'; b.setAttribute('role', f.kind === 'choice' ? 'button' : 'switch');
        const blocked = (f.needs || []).find(n => !S.isOn(n)), choice = f.kind === 'choice';
        const val = choice ? f.value : !!f.value;
        const nameOf = v => (f.names && f.names[v]) || v, next = choice ? f.choices[(f.choices.indexOf(val) + 1) % f.choices.length] : null;
        if (choice) b.classList.add('valaszto'); else b.setAttribute('aria-checked', String(val));
        if (blocked || (choice && f.choices.length < 2) || f.status !== 'built') b.setAttribute('aria-disabled', 'true');
        const note = choice ? 'Most: ' + nameOf(val) + (f.choices.length < 2 ? ' · más még nincs' : ' · kattints: ' + nameOf(next))
          : blocked ? 'Előbb kapcsold be: ' + (byId.get(blocked) || { hu: blocked }).hu
          : f.status !== 'built' ? 'Még készül' : '';
        b.innerHTML = '<span class="sav" aria-hidden="true"></span><span><b></b><small></small></span>';
        b.querySelector('b').textContent = f.hu; b.querySelector('small').textContent = note || f.leiras || f.about;
        b.dataset.id = f.id; b.setAttribute('aria-label', choice ? f.hu + ': ' + nameOf(val) : f.hu); b.setAttribute('aria-description', note || f.leiras || f.about);
        b.onclick = () => { if (b.getAttribute('aria-disabled') === 'true') return; const r = S.set(f.id, choice ? next : !S.isOn(f.id), { by: 'person' }); if (!r.ok) tell(r.why); };
        box.appendChild(b);
      }
    }
    box.scrollTop = top;
    if (focusId) { const x = box.querySelector(`[data-id="${focusId}"]`); if (x) x.focus({ preventScroll: true }); }
  }
  function tablaNyit() {
    if (tabla) return tablaZar();
    tabla = document.createElement('section'); tabla.id = 'msTabla'; tabla.setAttribute('role', 'dialog'); tabla.setAttribute('aria-labelledby', 'msTCim');
    tabla.innerHTML = '<button class="ms-x" aria-label="Bezár">×</button><h2 id="msTCim">Kapcsolótábla</h2><p>Minden látható változás kikapcsolva indul. A háttér működhet úgy is, hogy nem látszik.</p><div class="lista"></div><div class="lab"><small>Alt+Shift+M</small><button type="button">Vissza az eredetihez</button></div>';
    tabla.querySelector('.ms-x').onclick = tablaZar;
    tabla.querySelector('.lab button').onclick = () => { S.reset({ by: 'person' }); tell('Minden az eredeti szerint.'); };
    document.body.appendChild(tabla); tablaRajz();
    const first = tabla.querySelector('.kap:not([aria-disabled=true])'); if (first) first.focus();
  }
  function tablaZar() { if (tabla) { tabla.remove(); tabla = null; } }
  addEventListener('keydown', e => {
    if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyM') { e.preventDefault(); tablaNyit(); return; }
    if (e.key === 'Escape') { if (modal) exportClose(); else if (tabla) tablaZar(); }
  });

  // ---------------------------------------------------------------- files.reread
  async function reread(o, { ask = false } = {}) {
    if (!o || !o.fajl) throw new Error('Ez az ötlet nem fájlból jött.');
    if (!HS || !on('files.handles')) throw new Error('A fájlkapcsolat ki van kapcsolva.');
    const rec = await HS.get(o.id); if (!rec) throw new Error('Ehhez a fájlhoz nincs kapcsolat (csak Chrome-ban és Edge-ben behozott fájlnál van).');
    const file = await HL.reread(rec.handle, { ask });
    const x = (await FILES.importFiles([file], { types: TYPES })).ideas.find(i => i.fajl);
    if (!x) throw new Error('A fájl nem olvasható.');
    const changed = !(x.fajl.sha256 && o.fajl.sha256 && x.fajl.sha256 === o.fajl.sha256);
    if (changed) {
      if (x.fajl.szoveges) o.szoveg = x.szoveg;
      o.fajl = Object.assign({}, x.fajl, { olvasva: Date.now() });
      const ment = page('ment'), kitolt = page('kitolt'), csendul = page('csendul');
      if (ment) ment(o); if (kitolt && page('kijelolt') === o) kitolt(); if (csendul) csendul(o);
    }
    return { changed, size: x.fajl.meret, sha256: x.fajl.sha256 };
  }
  let cardFor = null;
  // the page tells 'valaszt' just before it sets its selection, so the idea comes from the event when there is one
  async function cardButton(chosen) {
    const o = chosen !== undefined ? chosen : page('kijelolt'), box = $('gOtlet'); let b = $('msUjra');
    const want = !!(o && o.fajl && on('files.reread') && HS && (await HS.has(o.id).catch(() => false)));
    if (page('kijelolt') !== o) return;                       // the card changed while we looked (the await lets the page finish selecting)
    if (!want) { if (b) b.remove(); cardFor = null; return; }
    if (!b && box) { b = document.createElement('button'); b.id = 'msUjra'; b.type = 'button'; b.textContent = 'Újraolvasás'; box.appendChild(b); }
    cardFor = o;
    b.onclick = () => { const it = cardFor; b.disabled = true;
      reread(it, { ask: true }).then(r => tell(r.changed ? 'Újraolvasva: a fájl megváltozott, az ötlet frissült.' : 'Újraolvasva: a fájl nem változott.'), err => tell(err.message))
        .finally(() => { b.disabled = false; }); };
  }
  H.add('event', (name, d) => {
    if (name === 'valaszt') cardButton(d && d.o);
    if (name === 'bezar') cardButton(null);
    if (name === 'torol' && d && d.o && HS) HS.del(d.o.id).catch(() => { /* nothing kept */ });
  });

  S.on(() => { exportButton(); pickerButton(); cardButton(); tablaRajz(); if (!on('files.exportMenu')) exportClose(); });
  exportButton(); pickerButton();

  // the backend as a script API (a person at the console, or another add-on)
  window.MindSpaceFajlok = { bringIn, exportNow, picture, pictureSVG, reread, handles: HS, can: CAN, formats: FILES.FORMATS.map(f => f.id), open: tablaNyit };
})();
