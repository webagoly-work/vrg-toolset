// voice-bridge.js — Vezérlőmező P7 (E11): the VRG Asztal's dictation page code (Dashboard/page/voice.js, unchanged) talks to
// `window.vrg.voice` and `window.vrg.on('voice', …)`, Electron's IPC. Here the same calls go to this board's server over HTTP
// (POST /api/voice/*, with the page token) and the events come on /api/stream. Load it before voice.js. Inside the Asztal, where
// window.vrg already exists, it does nothing.
(function () {
  'use strict';
  const W = window;
  if (W.vrg && W.vrg.voice) return;
  let cfg = null;
  const config = () => cfg || (cfg = fetch('/api/config').then(r => r.json()).catch(() => ({})));
  async function post(act, body) {
    const c = await config();
    const r = await fetch('/api/voice/' + act, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.assign({ token: c.token }, body || {})) });
    return r.json().catch(() => ({ ok: false, hu: 'A szerver nem válaszolt.' }));
  }
  const subs = new Map();
  let es = null;
  function stream() {
    if (es || typeof EventSource === 'undefined') return;
    es = new EventSource('/api/stream');
    es.addEventListener('voice', ev => {
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      for (const cb of subs.get(m.type) || []) { try { cb(m.data); } catch (e) { /* a listener's own failure */ } }
    });
  }
  W.vrg = Object.assign(W.vrg || {}, {
    voice: {
      status: () => fetch('/api/voice').then(r => r.json()).catch(() => ({ ok: false })),
      enable: on => post('enable', { on: on === true }),
      start: (mode, lang) => post('start', { mode, lang }),
      chunk: (id, data) => post('chunk', { id, data }),
      stop: id => post('stop', { id }),
      cancel: id => post('cancel', { id }),
    },
    on(channel, type, cb) {
      if (channel !== 'voice' || typeof cb !== 'function') return () => {};
      if (!subs.has(type)) subs.set(type, []);
      subs.get(type).push(cb); stream();
      return () => subs.set(type, subs.get(type).filter(f => f !== cb));
    },
  });
})();
