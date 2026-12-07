// helper-page.js — the Segéd's page: the chat, attachments, dictation and screenshot buttons. One page for every host:
// opened alone (file:// or Helper/serve.js), in the VRG Asztal, in VRG Mobile's WebView and in the Technician Pack's shell.
//
// The page answers questions itself (VRGHelper, offline). Commands it does not run: a HOST does, through its own action
// table (docs/helper/README.md § Hosts). A host plugs in one of two ways:
//   same window   VRGHelperPage.setHost({ name, acts: ['open', 'helper.save', …], run(reply, attachments) → Promise<{ok, text}>,
//                                         shot?() → Promise<dataUrl>, voice?: { hold(field) → release() } })
//   iframe        open the page with ?host=parent. It posts {type:'vrg-helper.hello'} to its parent and accepts, from the
//                 parent only: {type:'vrg-helper.host', name, acts, shot, voice} · {type:'vrg-helper.ran', id, ok, text} ·
//                 {type:'vrg-helper.shot', id, dataUrl} · {type:'vrg-helper.voice', text, final}. It sends
//                 {type:'vrg-helper.run', id, reply, attachments}, {type:'vrg-helper.shot', id}, {type:'vrg-helper.voice', on}.
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const log = $('hpLog'), text = $('hpText'), form = $('hpForm'), kbEl = $('hpKb'), attEl = $('hpAtt');
  const MAX_ATT = 8 * 1024 * 1024;
  const state = { kb: null, engine: null, lang: 'auto', host: null, atts: [], past: [], pastAt: -1, wait: new Map(), seq: 0 };
  const served = /^https?:$/.test(location.protocol);
  const viaParent = /[?&]host=parent\b/.test(location.search) && window.parent !== window;

  /* ------------------------------------------------------------ the knowledge base */
  async function loadKb(rebuild) {
    let kb = null;
    if (served) {
      try { const r = await fetch('/api/kb' + (rebuild ? '?rebuild=1' : ''), { cache: 'no-store' }); if (r.ok) kb = await r.json(); } catch (e) { /* fall back */ }
    }
    if (!kb && window.VRGHelperKB) kb = window.VRGHelperKB;
    if (!kb) { kbEl.textContent = 'nincs tudástár: node Helper/kb/build.js'; kbEl.classList.add('warn'); return; }
    try {
      state.engine = VRGHelper.create({ kb, voice: window.VRGVoiceCommands, helper: window.VRGHelperCommands, parse: window.VRGVoiceParse });
      state.kb = kb;
    } catch (e) { kbEl.textContent = 'a tudástár nem olvasható: ' + e.message; kbEl.classList.add('warn'); return; }
    const age = Math.floor((Date.now() - Date.parse(kb.built)) / 864e5);
    const off = Object.keys(kb.sources).filter(k => !kb.sources[k]);
    kbEl.textContent = `tudástár ${kb.built.slice(0, 16).replace('T', ' ')} · ${kb.head || '–'} · ${kb.subjects.length} téma · ${kb.commits.length} commit` +
      (off.length ? ` · nincs: ${off.join(', ')}` : '') + (served ? '' : ' · fájlból');
    kbEl.title = 'Források: ' + Object.keys(kb.sources).map(k => k + (kb.sources[k] ? ' ✓' : ' –')).join(', ');
    kbEl.classList.toggle('warn', age >= 2);
  }

  /* ------------------------------------------------------------ messages */
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const scroll = () => { log.scrollTop = log.scrollHeight; };
  function say(who, txt, extra) { const m = el('div', 'hp-msg ' + who + (extra ? ' ' + extra : ''), txt); log.appendChild(m); scroll(); return m; }
  function chips(parent, list, onPick) {
    if (!list || !list.length) return;
    const row = el('div', 'hp-chips');
    for (const t of list) { const b = el('button', 'hp-chip', t); b.type = 'button'; b.addEventListener('click', () => onPick(t)); row.appendChild(b); }
    parent.appendChild(row);
  }
  function showReply(r) {
    const m = say('bot', r.text, r.kind === 'command' ? 'cmd' : r.kind === 'unknown' ? 'unk' : '');
    if (r.facts && r.facts.length) {
      const f = el('div', 'hp-facts');
      for (const x of r.facts) { const c = el('span', 'hp-fact', x.k + ': '); c.appendChild(el('b', null, x.v)); f.appendChild(c); }
      m.appendChild(f);
    }
    if (r.items && r.items.length) {
      const ul = el('ul', 'hp-items');
      for (const it of r.items) {
        const li = el('li');
        if (it.when || it.date) li.appendChild(el('span', 'when', it.when || it.date));
        li.appendChild(el('span', null, it.title));
        if (it.branch) li.appendChild(el('span', 'br', it.branch));
        if (it.sub && !it.when) li.appendChild(el('span', 'ref', it.sub));
        else if (it.ref) li.appendChild(el('span', 'ref', it.ref));
        if (it.date) li.title = it.date + (it.sub ? ' · ' + it.sub : '');
        ul.appendChild(li);
      }
      m.appendChild(ul);
    }
    if (r.note) m.appendChild(el('div', 'note', r.note));
    if (r.also && r.also.length) chips(m, r.also.map(n => (r.lang === 'en' ? 'state of ' : 'mi a helyzet: ') + n), ask);
    chips(m, r.follow, ask);
    scroll();
    return m;
  }

  /* ------------------------------------------------------------ one turn */
  async function ask(q) {
    q = String(q || '').trim();
    const atts = state.atts.splice(0); renderAtts();
    if (!q && !atts.length) return;
    const me = say('me', q || '📎');
    for (const a of atts) if (/^image\//.test(a.type)) { const i = el('img', 'thumb'); i.src = a.dataUrl; i.alt = a.name; me.appendChild(i); } else me.appendChild(el('div', 'hp-fact', '📎 ' + a.name));
    state.past.push(q); state.pastAt = -1;
    if (!state.engine) { say('bot', 'Nincs betöltve tudástár.', 'unk'); return null; }
    const r = state.engine.ask(q, { lang: state.lang === 'auto' ? undefined : state.lang });
    const m = showReply(r);
    if (r.kind === 'command') await command(r, atts, m);
    else if (atts.length && r.kind !== 'answer') m.appendChild(el('div', 'note', 'A csatolmány egy parancshoz megy tovább (pl. „add át Claude-nak …”); a kérdésekre a tudástárból válaszolok.'));
    return r;
  }
  async function command(r, atts, m) {
    const host = state.host;
    if (!host || !(host.acts || []).includes(r.act)) {
      m.appendChild(el('div', 'note', host ? `Ezt a parancsot (${r.act}) a(z) ${host.name} nem futtatja.` : 'Parancsot a VRG Asztal, a VRG Mobile vagy a Technician Pack futtat; így, magában, a Segéd csak válaszol.'));
      return;
    }
    if (r.confirm) {
      const ok = await confirmIn(m);
      if (!ok) { m.appendChild(el('div', 'note', 'Mégse.')); return; }
    }
    try {
      const res = await host.run(r, atts);
      say('bot', (res && res.text) || (res && res.ok ? 'Kész.' : 'Nem sikerült.'), res && res.ok ? 'cmd' : 'unk');
    } catch (e) { say('bot', 'Hiba: ' + (e && e.message || e), 'unk'); }
  }
  function confirmIn(m) {
    return new Promise(res => {
      const row = el('div', 'hp-ask');
      const yes = el('button', 'hp-btn hp-send', 'Igen'), no = el('button', 'hp-btn', 'Mégse');
      yes.type = no.type = 'button';
      const end = v => { row.remove(); res(v); };
      yes.addEventListener('click', () => end(true)); no.addEventListener('click', () => end(false));
      row.append(yes, no); m.appendChild(row); yes.focus(); scroll();
    });
  }

  /* ------------------------------------------------------------ attachments */
  function renderAtts() {
    attEl.textContent = ''; attEl.hidden = !state.atts.length;
    state.atts.forEach((a, i) => {
      const c = el('span', 'att');
      if (/^image\//.test(a.type)) { const im = el('img'); im.src = a.dataUrl; im.alt = ''; c.appendChild(im); }
      c.appendChild(el('span', null, a.name));
      if (/^image\//.test(a.type)) { const d = el('button', null, '✎'); d.type = 'button'; d.title = 'Rajzolj rá'; d.addEventListener('click', async () => { const o = await VRGAnnotate.open(a.dataUrl, { tool: 'ring' }); if (o) { state.atts[i] = { name: o.name, type: 'image/png', dataUrl: o.dataUrl, size: o.dataUrl.length }; renderAtts(); } }); c.appendChild(d); }
      const x = el('button', null, '✕'); x.type = 'button'; x.title = 'Eltávolítás'; x.addEventListener('click', () => { state.atts.splice(i, 1); renderAtts(); }); c.appendChild(x);
      attEl.appendChild(c);
    });
  }
  function addFile(f) {
    if (f.size > MAX_ATT) { say('bot', `${f.name}: túl nagy (legfeljebb 8 MB).`, 'unk'); return; }
    const rd = new FileReader();
    rd.onload = () => { state.atts.push({ name: f.name || 'kep.png', type: f.type || 'application/octet-stream', dataUrl: rd.result, size: f.size }); renderAtts(); };
    rd.readAsDataURL(f);
  }
  $('hpFile').addEventListener('click', () => $('hpFileIn').click());
  $('hpFileIn').addEventListener('change', e => { [...e.target.files].forEach(addFile); e.target.value = ''; });
  document.addEventListener('paste', e => { const fs = [...(e.clipboardData && e.clipboardData.files || [])]; if (fs.length) { e.preventDefault(); fs.forEach(addFile); } });
  const hp = $('hp');
  hp.addEventListener('dragover', e => { e.preventDefault(); hp.classList.add('drop'); });
  hp.addEventListener('dragleave', () => hp.classList.remove('drop'));
  hp.addEventListener('drop', e => { e.preventDefault(); hp.classList.remove('drop'); [...e.dataTransfer.files].forEach(addFile); });

  /* ------------------------------------------------------------ screenshot with drawing, circle to attach */
  async function grabScreen() {
    if (state.host && state.host.shot) return state.host.shot();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) throw new Error('itt nincs képernyőkép');
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
    try {
      const v = document.createElement('video'); v.muted = true; v.srcObject = stream; await v.play();
      await new Promise(r => (v.videoWidth ? r() : v.addEventListener('loadeddata', r, { once: true })));
      const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
      return c.toDataURL('image/png');
    } finally { stream.getTracks().forEach(t => t.stop()); }
  }
  async function shoot(circle) {
    let src;
    try { src = await grabScreen(); } catch (e) { say('bot', 'Képernyőkép: ' + (e && e.message || e), 'unk'); return; }
    if (!src) return;
    const o = await VRGAnnotate.open(src, { tool: circle ? 'ring' : 'pen', crop: circle });
    if (o) { state.atts.push({ name: o.name, type: 'image/png', dataUrl: o.dataUrl, size: o.dataUrl.length }); renderAtts(); text.focus(); }
  }
  $('hpShot').addEventListener('click', () => shoot(false));
  $('hpCircle').addEventListener('click', () => shoot(true));

  /* ------------------------------------------------------------ dictation: only through a host (offline whisper on the PC, the phone's own) */
  const mic = $('hpMic');
  function micState() {
    const ok = !!(state.host && state.host.voice);
    mic.disabled = !ok;
    mic.title = ok ? 'Diktálás: tartsd lenyomva' : 'Diktálás: a VRG Asztalban (offline whisper) vagy a telefonon érhető el';
  }
  let release = null;
  mic.addEventListener('pointerdown', e => { if (mic.disabled) return; e.preventDefault(); mic.classList.add('on'); release = state.host.voice.hold(text); });
  const micUp = () => { if (!release) return; mic.classList.remove('on'); const r = release; release = null; try { r(); } catch (e) { /* host */ } };
  mic.addEventListener('pointerup', micUp); mic.addEventListener('pointerleave', micUp); mic.addEventListener('pointercancel', micUp);

  /* ------------------------------------------------------------ input */
  form.addEventListener('submit', e => { e.preventDefault(); const q = text.value; text.value = ''; grow(); ask(q); });
  text.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); }
    else if (e.key === 'ArrowUp' && !text.value.includes('\n') && state.past.length && (text.selectionStart === 0 || !text.value)) {
      e.preventDefault(); state.pastAt = state.pastAt < 0 ? state.past.length - 1 : Math.max(0, state.pastAt - 1); text.value = state.past[state.pastAt]; grow();
    }
  });
  const grow = () => { text.style.height = 'auto'; text.style.height = Math.min(160, text.scrollHeight) + 'px'; };
  text.addEventListener('input', grow);
  $('hpLang').addEventListener('click', e => { state.lang = { auto: 'hu', hu: 'en', en: 'auto' }[state.lang]; e.target.textContent = state.lang; });
  $('hpRefresh').addEventListener('click', async () => {
    if (!served) { say('bot', 'Fájlból megnyitva a tudástár a Helper/.cache/helper-kb.js; frissítés: node Helper/kb/build.js, aztán az oldal újratöltése. A Helper/serve.js mellett ez a gomb újraépíti.', 'unk'); return; }
    kbEl.textContent = 'újraépítés…'; await loadKb(true);
  });

  /* ------------------------------------------------------------ hosts */
  function setHost(h) {
    state.host = h || null;
    micState();
    if (h && h.name) document.title = 'VRG Segéd · ' + h.name;
  }
  if (viaParent) {
    const post = m => window.parent.postMessage(m, '*');   // a file:// parent has no origin to name; only the parent is ever addressed
    const call = (type, extra) => new Promise(res => { const id = ++state.seq; state.wait.set(id, res); post(Object.assign({ type, id }, extra)); });
    window.addEventListener('message', e => {
      if (e.source !== window.parent || !e.data || typeof e.data.type !== 'string') return;
      const d = e.data;
      if (d.type === 'vrg-helper.host') {
        setHost({ name: String(d.name || 'gazda'), acts: Array.isArray(d.acts) ? d.acts.map(String) : [],
          run: (reply, attachments) => call('vrg-helper.run', { reply, attachments }),
          shot: d.shot ? () => call('vrg-helper.shot', {}).then(x => x && x.dataUrl) : null,
          voice: d.voice ? { hold: () => { post({ type: 'vrg-helper.voice', on: true }); return () => post({ type: 'vrg-helper.voice', on: false }); } } : null });
      } else if ((d.type === 'vrg-helper.ran' || d.type === 'vrg-helper.shot') && state.wait.has(d.id)) {
        const res = state.wait.get(d.id); state.wait.delete(d.id); res(d);
      } else if (d.type === 'vrg-helper.voice' && typeof d.text === 'string') {
        text.value = d.text; grow(); if (d.final) text.focus();
      }
    });
    // a parent may attach its listener after the page loaded: say hello again until a host answers (≈ 7 s in all)
    let tries = 0;
    const hello = () => { if (state.host || tries++ > 5) return; post({ type: 'vrg-helper.hello' }); setTimeout(hello, 300 * tries); };
    hello();
  }
  if (window.VRGVoice && !state.host) setHost({ name: 'VRG Asztal', acts: [], voice: { hold: f => window.VRGVoice.hold(f) } });

  window.VRGHelperPage = { setHost, ask, attach: (dataUrl, name, type) => { state.atts.push({ name: name || 'csatolmany', type: type || 'image/png', dataUrl, size: dataUrl.length }); renderAtts(); }, state };

  micState();
  loadKb(false).then(() => {
    if (!state.engine) return;
    const r = state.engine.ask('mit tudsz');
    showReply(Object.assign(r, { text: r.text + ' Például:' }));
    text.focus();
  });
})();
