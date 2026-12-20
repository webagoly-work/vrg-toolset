// Ötlettér · the soundscape, ported from Otletter/legacy/otletter.html: a drone through a low-pass with an LFO,
// filtered noise, convolution reverb; each idea rings a bell tuned to a pentatonic step by form and hash.
'use strict';
(function (App) {
  const O = globalThis.Otlettar;
  let AC = null, on = false, bus = null, master = null;
  function start() {
    if (AC) return;
    try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; return; }
    master = AC.createGain(); master.gain.value = 0; master.connect(AC.destination);
    const conv = AC.createConvolver(), len = AC.sampleRate * 3.5 | 0, buf = AC.createBuffer(2, len, AC.sampleRate);
    for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); } conv.buffer = buf;
    const wet = AC.createGain(); wet.gain.value = .6; conv.connect(wet).connect(master); bus = AC.createGain(); bus.gain.value = .5; bus.connect(master); bus.connect(conv);
    const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380; lp.Q.value = 4; const dg = AC.createGain(); dg.gain.value = .05; lp.connect(dg).connect(master); dg.connect(conv);
    const lfo = AC.createOscillator(), lg = AC.createGain(); lfo.frequency.value = .05; lg.gain.value = 160; lfo.connect(lg).connect(lp.frequency); lfo.start();
    [[55, 'sine'], [82.41, 'triangle'], [110.3, 'sine'], [164.2, 'sine']].forEach(([f, ty], i) => { const o = AC.createOscillator(), g2 = AC.createGain(); o.type = ty; o.frequency.value = f; o.detune.value = (i - 1.5) * 6; g2.gain.value = i > 2 ? .25 : .6; o.connect(g2).connect(lp); o.start(); });
    const nb = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1; const ns = AC.createBufferSource(); ns.buffer = nb; ns.loop = true;
    const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 600; bp.Q.value = .8; const ng = AC.createGain(); ng.gain.value = .018; ns.connect(bp).connect(ng).connect(master); ng.connect(conv);
    const l2 = AC.createOscillator(), l2g = AC.createGain(); l2.frequency.value = .08; l2g.gain.value = 350; l2.connect(l2g).connect(bp.frequency); l2.start(); ns.start();
  }
  const SCALE = [0, 2, 4, 7, 9];
  function pitch(id, forma) { const i = Object.keys(O.FORMAK).indexOf(forma), h = O.hash(id); return 220 * Math.pow(2, (SCALE[(i < 0 ? h : i) % 5] + 12 * ((h >>> 3) % 2)) / 12); }
  function bell(f, when, vol = .18, length = 2.6) {
    if (!on || !AC) return; const t = AC.currentTime + when;
    [[1, 1], [2.76, .35], [5.4, .12], [.5, .25]].forEach(([m, a]) => { const o = AC.createOscillator(), g2 = AC.createGain(); o.type = 'sine'; o.frequency.value = f * m; g2.gain.setValueAtTime(0, t); g2.gain.linearRampToValueAtTime(vol * a, t + .008); g2.gain.exponentialRampToValueAtTime(.0001, t + length / (m > 2 ? 2.2 : 1)); o.connect(g2).connect(bus); o.start(t); o.stop(t + length + .1); });
  }
  // mode: undefined = a tap, 'szul' = born, 'fuzio' = born of a fusion, 'mag' = a seed
  function ring(id, forma, mode, k) {
    if (!on || !AC || !id) return; const f = pitch(id, forma);
    if (mode === 'szul') [1, 1.25, 1.5, 2].forEach((x, i) => bell(f * x, i * .09, .12, 2.2));
    else if (mode === 'fuzio') { bell(f, 0, .16, 3.5); bell(f * 1.5, .12, .12, 3.5); bell(f * 2, .3, .12, 4); }
    else if (mode === 'mag') bell(f * [1.5, 2, 2.5][(k || 0) % 3], 0, .1, 1.8);
    else bell(f, 0);
  }
  function set(v) {
    on = v; try { localStorage.setItem('otletter-hang', v ? '1' : '0'); } catch (e) { /* file:// */ }
    if (v) { start(); if (!AC) return false; AC.resume().catch(() => {}); master.gain.cancelScheduledValues(AC.currentTime); master.gain.setTargetAtTime(.8, AC.currentTime, 1.2); }
    else if (AC) { master.gain.cancelScheduledValues(AC.currentTime); master.gain.setTargetAtTime(0, AC.currentTime, .35); }
    return true;
  }
  function wanted() { try { return localStorage.getItem('otletter-hang') === '1'; } catch (e) { return false; } }
  App.sound = { set, ring, wanted, isOn: () => on };
})(globalThis.OtletterApp);
