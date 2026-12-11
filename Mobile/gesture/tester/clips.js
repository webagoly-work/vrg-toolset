// Kézjel teszter · Felvétel (WP M76): short clips of the hand skeleton only, never the camera picture.
//  .json  vrg-hand-recording v1 (the lab's format, so build-fixture.js --add reads it) plus the bus events, the
//         effective settings and, with two hands, the second hand per frame. It replays here through every detector.
//  .webm  a video of the line-drawn hand (the stage overlay on graphite) with a turning 3D view beside it, made
//         with MediaRecorder from a compositor canvas. A .json clip can be turned into a .webm by replaying it.
// The last 20 s are always kept in memory, so "save the last 10 s" works after the fact.
{
  'use strict';
  const A = window.__kezjelTester, { T, mods, bus } = A, $ = (id) => document.getElementById(id), esc = A.esc;
  const REC = 'vrg-hand-recording';
  const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];
  const ring = [];                                          // the last 20 s, always
  const clips = [];
  const rec = { on: false, frames: [], events: [], t0: 0, until: 0, name: '', webm: null, chunks: [], comp: null, raf: 0, replayOf: null };
  let replay = null;                                        // { clip, t0, i, once, onEnd }

  // ---- capture every frame (after the detectors ran, so the events of this frame are already on the bus)
  A.HOOKS.frame.push(({ hand, hand2, t }) => {
    if (replay) return;                                     // a replay is not recorded again (except as video)
    const fr = A.toFrame(t, hand, hand2);
    ring.push(fr); while (ring.length && t - ring[0].t > 20000) ring.shift();
    if (rec.on) { rec.frames.push(fr); if (rec.until && t >= rec.until) stop(); }
  });
  bus.on((e) => { if (rec.on && !e.key.startsWith('sys:')) rec.events.push({ t: e.t, key: e.key, detail: e.detail }); });

  function meta(name) {
    const c = A.cfg();
    return { at: new Date().toISOString(), mode: A.mode(), facing: c.facing, note: name, tool: 'kezjel-teszter', vw: 640, vh: 480,
      settings: { T: T.snapshot(), mods: mods.snapshot(), pose: c.pose, flt: c.flt, clk: c.clk, map: c.map, knob: { grip: c.knob.grip, roll: c.knob.roll } } };
  }
  function makeClip(name, frames, events, webm) {
    const t0 = frames.length ? frames[0].t : 0;
    const c = { id: Math.random().toString(36).slice(2, 8), name, meta: meta(name), frames, events: events || [], webm: webm || null,
      dur: frames.length ? frames[frames.length - 1].t - t0 : 0, hands: frames.filter((f) => !f.none).length };
    clips.unshift(c); if (clips.length > 30) clips.pop();
    render(); return c;
  }
  const toJson = (c) => ({ format: REC, version: 1, meta: Object.assign({}, c.meta, { note: c.name }), axes: null, frames: c.frames, events: c.events });

  // ---- the compositor: graphite + the stage's line drawing + a 3D view, for MediaRecorder
  function view3d(g, x, y, w, h, hands, yaw, d) {
    g.fillStyle = '#0f0f0f'; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(230,230,227,.18)'; for (let i = x + 6 * d; i < x + w; i += 12 * d) for (let j = y + 6 * d; j < y + h; j += 12 * d) g.fillRect(i, j, 1 * d, 1 * d);
    g.strokeStyle = 'rgba(230,230,227,.25)'; g.lineWidth = 1 * d; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(-0.95), sp = Math.sin(-0.95), sc = Math.min(w, h) * 4.6;   // seen from above and to the side: the fingers point at the lens, so a front view would foreshorten them
    const proj = (p, c) => {                                 // world metres around the hand -> view; c = the hand's own centre
      let X = p[0] - c[0], Y = p[1] - c[1], Z = p[2] - c[2];
      const x1 = X * cy - Z * sy, z1 = X * sy + Z * cy; const y2 = Y * cp - z1 * sp, z2 = Y * sp + z1 * cp;
      return [x + w / 2 + x1 * sc, y + h / 2 + y2 * sc, z2];
    };
    hands.forEach((hd, hi) => {
      if (!hd || !hd.world) return;
      const w0 = hd.world, c = [0, 0, 0]; for (const i of [0, 5, 9, 13, 17, 9]) { c[0] += w0[i][0] / 6; c[1] += w0[i][1] / 6; c[2] += w0[i][2] / 6; }   // the palm's centre
      const off = hands.length > 1 ? (hi ? 0.06 : -0.06) : 0;
      const q = w0.map((p) => proj([p[0] - off, p[1], p[2]], c));
      const segs = BONES.map(([a, b]) => [a, b, (q[a][2] + q[b][2]) / 2]).sort((m, n) => n[2] - m[2]);
      for (const [a, b, z] of segs) { const near = A.clamp(0.5 - z * 8, 0.15, 1); g.strokeStyle = `rgba(242,242,239,${(0.3 + 0.7 * near).toFixed(2)})`; g.lineWidth = (0.8 + 1.6 * near) * d; g.beginPath(); g.moveTo(q[a][0], q[a][1]); g.lineTo(q[b][0], q[b][1]); g.stroke(); }
      for (const i of [4, 8, 12, 16, 20]) { g.fillStyle = '#d4b48f'; g.beginPath(); g.arc(q[i][0], q[i][1], 1.8 * d, 0, 6.283); g.fill(); }
    });
    g.fillStyle = '#7a7a77'; g.font = `600 ${9 * d}px "Cascadia Mono",Consolas,monospace`; g.textAlign = 'left'; g.fillText('3D', x + 6 * d, y + 13 * d);
  }
  let spin = 0;
  function yawNow() { const v = Number($('c3dYaw').value) * Math.PI / 180; if ($('c3dSpin').checked) { spin += 0.012; return v + spin; } return v; }
  function hud(g, W2, H2, d, label) {
    g.fillStyle = 'rgba(15,15,15,.86)'; g.fillRect(8 * d, H2 - 26 * d, 260 * d, 18 * d);
    g.fillStyle = '#a3a3a0'; g.font = `600 ${10 * d}px "Cascadia Mono",Consolas,monospace`; g.textAlign = 'left';
    g.fillText(label, 13 * d, H2 - 13 * d);
  }
  function compose() {
    const ov = $('ov'), c = rec.comp, g = c.getContext('2d'), show3d = $('c3d').checked;
    const d = 1, w = ov.width, h = ov.height, side = show3d ? Math.round(h * 0.8) : 0;
    if (c.width !== w + side || c.height !== h) { c.width = w + side; c.height = h; }
    g.fillStyle = '#161616'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(ov, 0, 0);
    const hands = replay ? [replay.cur && replay.cur.hand, replay.cur && replay.cur.hand2] : [A.lastHand(), A.lastHand2()];
    if (show3d) view3d(g, w, 0, side, h, hands.filter(Boolean), yawNow(), Math.max(1, h / 400));
    const ev = bus.log().filter((e) => !e.key.startsWith('sys:') && !e.key.startsWith('pose:')).slice(-1)[0];
    hud(g, c.width, c.height, Math.max(1, h / 400), `KÉZJEL · ${rec.name}${ev ? ' · ' + ev.key : ''}`);
    void d;
    rec.raf = requestAnimationFrame(compose);
  }
  function startVideo() {
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return false;
    rec.comp = rec.comp || document.createElement('canvas'); compose();
    const types = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    const type = types.find((x) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(x)) || '';
    try {
      const mr = new MediaRecorder(rec.comp.captureStream(30), type ? { mimeType: type, videoBitsPerSecond: 2500000 } : {});
      rec.chunks = []; mr.ondataavailable = (e) => { if (e.data && e.data.size) rec.chunks.push(e.data); };
      mr.start(250); rec.webm = mr; return true;
    } catch (e) { cancelAnimationFrame(rec.raf); return false; }
  }
  function stopVideo() {
    return new Promise((res) => {
      const mr = rec.webm; cancelAnimationFrame(rec.raf); rec.webm = null;
      if (!mr) return res(null);
      mr.onstop = () => res(new Blob(rec.chunks, { type: 'video/webm' }));
      try { mr.stop(); } catch (e) { res(null); }
    });
  }

  // ---- record
  function start(opts) {
    opts = opts || {};
    if (rec.on) return false;
    if (A.mode() === 'idle') { $('clList').innerHTML = '<tr><td colspan="4" class="note">Előbb indíts egy forrást (kamera, videó vagy bemutató).</td></tr>'; return false; }
    Object.assign(rec, { on: true, frames: [], events: [], t0: performance.now(), name: opts.name || `klip-${A.stamp()}`, until: 0 });
    const len = opts.len != null ? opts.len : Number($('cLen').value);
    if (len) rec.until = Math.round(performance.now()) + len * 1000;
    if (opts.video != null ? opts.video : $('cWebm').checked) startVideo();
    ui(); return true;
  }
  async function stop() {
    if (!rec.on) return null;
    rec.on = false; ui();
    const blob = await stopVideo();
    const c = makeClip(rec.name, rec.frames, rec.events, blob);
    bus.emit('sys:clip', { id: c.id });
    return c;
  }
  function ui() {
    $('recLed').className = 'led' + (rec.on ? ' run' : ''); $('bRec2').textContent = rec.on ? 'Leállítás' : 'Felvétel';
    const b = $('recBox'); b.hidden = !rec.on && !replay;
    if (rec.on) b.textContent = `● REC ${rec.name}`; else if (replay) b.textContent = `▶ ${replay.clip.name}`;
  }
  setInterval(() => { if (rec.on) { const s = ((performance.now() - rec.t0) / 1000).toFixed(1); $('recBox').textContent = `● REC ${s} s${rec.webm ? ' · videó' : ''}`; } }, 200);

  // ---- replay a clip as the source (through every detector, like a live hand)
  function play(c, opts) {
    opts = opts || {};
    replay = { clip: c, t0: performance.now(), i: 0, once: !!opts.once, onEnd: opts.onEnd, cur: null };
    A.HOOKS.source.length = 0;
    A.HOOKS.source.push((t) => {
      const r = replay; if (!r) return null;
      const f0 = r.clip.frames[0].t, dur = r.clip.dur || 1;
      let el = t - r.t0;
      if (el > dur) { if (r.once) { const cb = r.onEnd; stopPlay(); if (cb) setTimeout(cb, 0); return { hand: null }; } r.t0 = t; el = 0; r.i = 0; }
      while (r.i < r.clip.frames.length - 1 && r.clip.frames[r.i + 1].t - f0 <= el) r.i++;
      r.cur = A.fromFrame(r.clip.frames[r.i]);
      return r.cur;
    });
    if (A.mode() !== 'demo') A.startDemo();
    ui();
  }
  function stopPlay() { replay = null; A.HOOKS.source.length = 0; ui(); }
  // a .json clip -> .webm: play it once while the compositor records
  function toVideo(c) {
    if (rec.on) return;
    rec.name = c.name; play(c, { once: true, onEnd: async () => { const b = await stopVideo(); if (b) { c.webm = b; render(); } } });
    if (!startVideo()) { stopPlay(); alert('Ez a böngésző nem tud videót rögzíteni (MediaRecorder).'); }
  }

  // ---- the list
  function render() {
    const tb = $('clList'); if (!tb) return;
    if (!clips.length) { tb.innerHTML = '<tr><td colspan="4" class="note">Még nincs klip. A felvétel gomb (vagy a fejléc ● klip gombja) rögzít.</td></tr>'; return; }
    tb.innerHTML = clips.map((c) => `<tr><td><b>${esc(c.name)}</b><br><small class="note">${c.frames.length} képkocka · ${c.hands} kézzel${c.webm ? ' · videó ' + (c.webm.size / 1e6).toFixed(1) + ' MB' : ''}</small></td>
      <td class="n">${(c.dur / 1000).toFixed(1)} s</td><td class="n">${c.events.filter((e) => !e.key.startsWith('pose:')).length}</td>
      <td style="white-space:nowrap"><button class="x" data-cplay="${c.id}" title="visszajátszás">▶</button><button class="x" data-cjson="${c.id}" title=".json">json</button>
      <button class="x" data-cwebm="${c.id}" title="${c.webm ? '.webm letöltése' : 'videó készítése visszajátszással'}">${c.webm ? 'webm' : '→webm'}</button><button class="x" data-cdel="${c.id}">×</button></td></tr>`).join('');
  }
  document.addEventListener('click', (e) => {
    const g = (k) => { const el = e.target.closest(`[data-${k}]`); return el ? clips.find((c) => c.id === el.dataset[k.replace(/-(\w)/g, (m, x) => x.toUpperCase())]) : null; };
    let c;
    if ((c = g('cplay'))) { if (replay && replay.clip === c) stopPlay(); else play(c); return; }
    if ((c = g('cjson'))) { A.download(`${c.name}.json`, toJson(c)); return; }
    if ((c = g('cwebm'))) { if (c.webm) A.download(`${c.name}.webm`, c.webm); else toVideo(c); return; }
    if ((c = g('cdel'))) { if (replay && replay.clip === c) stopPlay(); clips.splice(clips.indexOf(c), 1); render(); }
  });
  const toggle = () => { if (rec.on) stop(); else start(); };
  $('bRec').addEventListener('click', toggle); $('bRec2').addEventListener('click', toggle);
  $('bLast').addEventListener('click', () => {
    const t1 = ring.length ? ring[ring.length - 1].t : 0, fr = ring.filter((f) => f.t >= t1 - 10000);
    if (!fr.length) return;
    const ev = bus.log().filter((x) => x.t >= fr[0].t && !x.key.startsWith('sys:')).map((x) => ({ t: x.t, key: x.key, detail: x.detail }));
    makeClip(`utolso10-${A.stamp()}`, fr, ev, null);
  });
  $('bClipImp').addEventListener('click', () => $('fClip').click());
  $('fClip').addEventListener('change', async (e) => {
    for (const f of Array.from(e.target.files || [])) {
      try {
        const o = JSON.parse(await f.text());
        if (o.format === 'vrg-kezjel-session') { makeClip(`${o.pack && o.pack.id || 'munkamenet'}-r${o.pack && o.pack.round || 1}`, o.frames, o.events); continue; }
        if (o.format !== REC) throw new Error(`ismeretlen formátum: ${o.format || '—'}`);
        if (o.version > 1) throw new Error(`újabb változat: ${o.version}`);
        const c = makeClip((o.meta && o.meta.note) || f.name.replace(/\.json$/, ''), o.frames, o.events || []); if (o.meta) c.meta = o.meta;
      } catch (err) { $('clList').insertAdjacentHTML('afterbegin', `<tr><td colspan="4" style="color:var(--crit)">${esc(f.name)}: ${esc(err.message)}</td></tr>`); }
    }
    e.target.value = '';
  });
  // the 3D preview in the tab
  setInterval(() => {
    if (!$('p-clip').classList.contains('on')) return;
    const c = $('v3d'), [w, h, d] = A.fit(c), g = c.getContext('2d');
    const hands = replay && replay.cur ? [replay.cur.hand, replay.cur.hand2] : [A.lastHand(), A.lastHand2()];
    view3d(g, 0, 0, w, h, hands.filter(Boolean), yawNow(), d);
  }, 50);
  render();
  A.clips = { start, stop, play, stopPlay, clips, rec, toJson, makeClip, ring, view3d, startVideo, stopVideo };
}
