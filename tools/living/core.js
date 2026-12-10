// core.js - the living console's automaton, shared by the terminal watcher (living.js) and the phone page (phone.html).
// No I/O, no rendering target: a field of W x H pixels, events go in, colours come out. Runs in Node and in a browser
// (window.LivingCore). Our own code; ASCII source.
//
// Three layers per pixel, each with a near-empty rule:
//   E  energy: spreads to the 8 neighbours and leaks away (half-life ~10 s at 10 fps). Only events pour it in.
//   S  cyclic state (Griffeath): a cell with energy steps to the next state when a neighbour is one ahead -> shimmer.
//   C  colour as a heritable trait (after Phluxel's rule, r/cellular_automata): an empty cell with energy and a living
//      neighbour comes alive (~9% a step, scaled by energy) with the MEAN colour of its living neighbours plus a
//      zero-mean mutation; a living cell starved of energy dies back to black (Evochora's "a lineage lasts as long
//      as it finds energy"). Each source seeds its own colour, so its lineage drifts and seams form where two meet.
//   Scar: an error or a failed part marks red; it heals slowly.
// Columns: a source gets a column of its own at its first event; past MAX_SLOTS the longest-silent one gives it up.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LivingCore = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const N_STATES = 8;
  const MAX_SLOTS = 6;
  // radius, energy, spores (share of the blob seeded alive with the source colour), scar
  const KIND = {
    read: [1, 0.25, 0.1, 0], think: [1, 0.15, 0, 0], text: [1, 0.3, 0.2, 0], tool: [2, 0.4, 0.2, 0], cmd: [2, 0.5, 0.3, 0],
    edit: [3, 0.9, 0.5, 0], spawn: [3, 0.7, 0.4, 0], start: [4, 0.8, 0.6, 0], git: [3, 0.6, 0.4, 0],
    commit: [6, 1.0, 0.8, 0], pass: [6, 1.0, 0.8, 0], error: [2, 0.3, 0, 0.7], fail: [6, 0.2, 0, 1], wait: [3, 0.1, 0, 0.3],
  };

  const hash = (s) => { s = String(s); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  function hsv(h, s, v) {
    const f = (n) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
    return [f(5), f(3), f(1)].map((c) => Math.round(c * 255));
  }
  const mutate = (rnd) => (rnd() + rnd() - 1) * 28;          // zero-mean (a biased mutation washes the colour out)
  const clampC = (v) => v < 45 ? 45 : v > 255 ? 255 : v;

  // a field; lanes are plain objects ({ last, hue, ... }) owned by the caller, the field only assigns them a column + hue
  function createField(w, h, rnd) {
    rnd = rnd || Math.random;
    const f = { W: 0, H: 0, slots: [] };
    let S, E, Scar, R, G, B, Live, S2, E2, R2, G2, B2, L2;
    f.resize = function (w2, h2) {
      f.W = w2; f.H = h2; const n = w2 * h2;
      S = new Uint8Array(n); E = new Float32Array(n); Scar = new Float32Array(n);
      R = new Float32Array(n); G = new Float32Array(n); B = new Float32Array(n); Live = new Uint8Array(n);
      S2 = new Uint8Array(n); E2 = new Float32Array(n); R2 = new Float32Array(n); G2 = new Float32Array(n); B2 = new Float32Array(n); L2 = new Uint8Array(n);
      for (let i = 0; i < n; i++) S[i] = (rnd() * N_STATES) | 0;
    };
    f.slotOf = function (l) {
      const slots = f.slots;
      let k = slots.indexOf(l); if (k >= 0) return k;
      if (slots.length < MAX_SLOTS) k = slots.length;
      else { k = 0; for (let i = 1; i < slots.length; i++) if ((slots[i].last || 0) < (slots[k].last || 0)) k = i; }
      slots[k] = l; l.hue = (k * 360 / MAX_SLOTS + 20) % 360;
      return k;
    };
    // lane: the source object; kind: a KIND key; spotHash: a number (the same file always lands on the same spot)
    f.inject = function (lane, kind, spotHash) {
      const W = f.W, H = f.H;
      const [r, en, spore, sc] = KIND[kind] || KIND.tool;
      const slot = f.slotOf(lane); const n = Math.max(1, f.slots.length); const lw = W / n;
      const hh = spotHash >>> 0;
      const cx = Math.floor(slot * lw + lw * 0.15 + (hh % 1000) / 1000 * lw * 0.7);
      const cy = Math.floor(((hh >>> 10) % 1000) / 1000 * H);
      const [lr, lg, lb] = hsv(lane.hue, 0.75, 1);
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r * r + 1) continue;
        const x = (cx + dx + W) % W, y = (cy + dy + H) % H, i = y * W + x;
        E[i] += en * (1 - E[i]) * 0.6;                            // saturating: a busy spot stays bright, not white
        if (spore && rnd() < spore) { Live[i] = 1; R[i] = clampC(lr + mutate(rnd)); G[i] = clampC(lg + mutate(rnd)); B[i] = clampC(lb + mutate(rnd)); S[i] = (rnd() * N_STATES) | 0; }
        if (sc) Scar[i] = Math.min(1, Scar[i] + sc);
      }
    };
    f.step = function () {
      const W = f.W, H = f.H;
      for (let y = 0; y < H; y++) {
        const ym = ((y - 1 + H) % H) * W, y0 = y * W, yp = ((y + 1) % H) * W;
        for (let x = 0; x < W; x++) {
          const xm = (x - 1 + W) % W, xp = (x + 1) % W, i = y0 + x;
          const nb0 = ym + xm, nb1 = ym + x, nb2 = ym + xp, nb3 = y0 + xm, nb4 = y0 + xp, nb5 = yp + xm, nb6 = yp + x, nb7 = yp + xp;
          let sum = 0, ahead = 0, live = 0, pr = 0, pg = 0, pb = 0; const nxt = (S[i] + 1) % N_STATES;
          for (const k of [nb0, nb1, nb2, nb3, nb4, nb5, nb6, nb7]) { sum += E[k]; if (S[k] === nxt) ahead++; if (Live[k]) { live++; pr += R[k]; pg += G[k]; pb += B[k]; } }
          const e = E[i];
          E2[i] = (e * 0.55 + (sum / 8) * 0.45) * 0.993;
          S2[i] = (e > 0.06 && ahead >= 1 && rnd() < e * 1.6) ? nxt : S[i];
          if (Live[i]) {                                              // starve: dies when its energy is gone
            L2[i] = (e < 0.03 && rnd() < 0.02) ? 0 : 1; R2[i] = R[i]; G2[i] = G[i]; B2[i] = B[i];
          } else if (live && e > 0.05 && rnd() < 0.09 * Math.min(1, e * 2)) {   // colonise: inherit the mean + mutation
            L2[i] = 1; R2[i] = clampC(pr / live + mutate(rnd)); G2[i] = clampC(pg / live + mutate(rnd)); B2[i] = clampC(pb / live + mutate(rnd));
          } else { L2[i] = 0; }
          Scar[i] *= 0.9993;
        }
      }
      [S, S2] = [S2, S]; [E, E2] = [E2, E]; [R, R2] = [R2, R]; [G, G2] = [G2, G]; [B, B2] = [B2, B]; [Live, L2] = [L2, Live];
    };
    // colour of pixel i as [r, g, b], quantised to 5 bits a channel (fewer redraws in a terminal)
    f.colorAt = function (i) {
      const e = E[i], sc = Scar[i];
      let r = 0, g = 0, b = 0;
      if (Live[i]) {
        const v = 0.18 + 0.82 * Math.pow(Math.min(1, e * 1.5), 0.5) * (0.8 + 0.2 * Math.sin(S[i] * Math.PI * 2 / N_STATES));
        r = R[i] * v; g = G[i] * v; b = B[i] * v;
      } else { const v = Math.min(40, e * 60); r = g = b = v; }    // energy with nothing living on it: a faint grey haze
      if (sc > 0.02) { r = r * (1 - sc) + 200 * sc; g = g * (1 - sc); b = b * (1 - sc) + 20 * sc; }
      return [Math.round(r) & 0xf8, Math.round(g) & 0xf8, Math.round(b) & 0xf8];
    };
    // the whole field into an RGBA buffer (a canvas ImageData's data)
    f.paint = function (rgba) {
      for (let i = 0, n = f.W * f.H; i < n; i++) { const c = f.colorAt(i); rgba[i * 4] = c[0]; rgba[i * 4 + 1] = c[1]; rgba[i * 4 + 2] = c[2]; rgba[i * 4 + 3] = 255; }
    };
    f.asciiAt = function (i) {
      if (Scar[i] > 0.2 && Scar[i] > E[i]) return 'x';
      const v = Live[i] ? 0.2 + 0.8 * Math.min(1, E[i] * 1.5) : Math.min(0.15, E[i]);
      return RAMP[Math.min(RAMP.length - 1, Math.floor(v * RAMP.length))];
    };
    f.resize(w, h);
    return f;
  }
  const RAMP = ' .:-=+*#%@';

  return { createField, hash, hsv, KIND, N_STATES, MAX_SLOTS, RAMP };
}));
