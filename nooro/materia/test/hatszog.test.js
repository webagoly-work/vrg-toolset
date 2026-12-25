// node --test nooro/materia/test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../core/grid.js');
const R = require('../hatszog/rules.js');
const F = require('../hatszog/ferrit-ref.js');

const fill = (grid, eps, g) => { const d = new Float32Array(grid.n * 4); for (let i = 0; i < grid.n; i++) { d[i * 4] = eps; d[i * 4 + 1] = g; } return d; };
const corr = (a, b) => {
  let ma = 0, mb = 0; for (let i = 0; i < a.length; i++) { ma += a[i]; mb += b[i]; } ma /= a.length; mb /= b.length;
  let s = 0, sa = 0, sb = 0; for (let i = 0; i < a.length; i++) { const x = a[i] - ma, y = b[i] - mb; s += x * y; sa += x * x; sb += y * y; }
  return s / Math.sqrt(sa * sb);
};
const uOf = st => { const u = new Float64Array(st.length / 4); for (let i = 0; i < u.length; i++) u[i] = st[i * 4]; return u; };

test('the Rosensweig threshold of the Ferrit defaults: lambda_c ~ 9.1 mm, B_c ~ 16 mT (mu_r = 2)', () => {
  const r = R.rosensweig({ sigma: 0.025, rho: 1200, mur: 2 });
  assert.ok(Math.abs(r.lambdaC * 1000 - 9.1) < 0.1, r.lambdaC);
  assert.ok(Math.abs(r.Mc - 6400) < 150, r.Mc);
  assert.ok(r.Bc * 1000 > 15 && r.Bc * 1000 < 17, r.Bc);
  assert.equal(R.rosensweig({ mur: 1 }).Bc, Infinity);
});

test('the lodestone falls off from 1 straight above, monotonically', () => {
  assert.equal(R.dipoleFalloff(0, 5), 1);
  let last = 1;
  for (let r = 1; r < 40; r++) { const v = R.dipoleFalloff(r * r, 5); assert.ok(v < last && v > 0); last = v; }
});

test('the drive: over the threshold eps and g rise; under it they stay at the bare ground', () => {
  const g = G.create(64, 64, 'torus');
  const { data, BcmT } = R.drive(g, { magnets: [{ x: 32, y: 32, mT: 40, depth: 6 }] });
  const centre = (32 * 64 + 32) * 4, corner = 0;
  assert.ok(data[centre + 2] > 2 && data[centre] > R.DEFAULTS.eps0 + 0.2, 'centre is driven');
  assert.ok(data[corner + 2] < 1 && Math.abs(data[corner] - R.DEFAULTS.eps0) < 1e-6, 'far corner is bare');
  assert.ok(Math.abs(data[centre + 3] / BcmT - data[centre + 2]) < 1e-5);
  assert.ok(data[centre + 1] > R.DEFAULTS.g0);
});

test('cpuStep pass A is the shared float32 Laplacian (lap32) on every gluing', () => {
  for (const kind of ['torus', 'klein', 'projective']) {
    const g = G.create(16, 12, kind), st = R.init(g, 5), C = R.constants({ dt: 0 });
    const u = R.init(g, 5).filter((_, k) => k % 4 === 0);
    const tmp = R.cpuStep(g, st, fill(g, 0.1, 0.5), C);
    for (let i = 0; i < g.n; i++) assert.equal(tmp[i * 4 + 1], G.lap32(g, u, i), kind + ' cell ' + i);
  }
});

test('flat ground stays flat: eps < 0 makes the noise die away', () => {
  const g = G.create(32, 32, 'torus'), st = R.init(g, 3), drv = fill(g, -0.1, 0.5);
  R.cpuRun(g, st, drv, R.constants(), 1500);
  assert.ok(R.census(g, st).meanAbs < 1e-3, R.census(g, st).meanAbs);
});

test('hexagon plains grow out of noise: ~one peak per hexagon cell, hexatic order high', () => {
  const g = G.create(64, 64, 'torus'), st = R.init(g, 11), drv = fill(g, 0.1, 0.5);
  R.cpuRun(g, st, drv, R.constants(), 9000);
  const pk = R.peaks(g, st, 0.05), want = 64 * 64 / (Math.sqrt(3) / 2 * 64);   // area per hexagon: (sqrt 3 / 2) lambda^2
  assert.ok(pk.length > want * 0.7 && pk.length < want * 1.3, pk.length + ' peaks, ~' + want.toFixed(0) + ' expected');
  const p6 = R.psi6(g, pk, 11);
  assert.ok(p6 > 0.6, 'psi6 ' + p6.toFixed(3));
});

test('the local step agrees with the Ferrit kit spectral step on a torus (same seed, same time)', () => {
  const n = 64, g = G.create(n, n, 'torus'), seed = F.hexSeed(n, { m: 8, amp: 0.3 });
  const st = new Float32Array(n * n * 4); for (let i = 0; i < n * n; i++) st[i * 4] = Math.fround(seed[i]);
  const T = 30, dtLocal = 0.012, P = { eps: 0.1, g: 0.5, q0: 1, dx: Math.PI / 4 };
  R.cpuRun(g, st, fill(g, P.eps, P.g), R.constants({ dt: dtLocal }), Math.round(T / dtLocal));
  let u = seed; for (let k = 0; k < T / 0.5; k++) u = F.swiftHohenbergStep(u, n, Object.assign({ dt: 0.5 }, P));
  const c = corr(uOf(st), u);
  assert.ok(c > 0.95, 'correlation ' + c.toFixed(4));
});

test('the lodestone raises a crystal range: taller spikes over the threshold than on the plain', () => {
  const g = G.create(64, 64, 'torus'), st = R.init(g, 2);
  const { data } = R.drive(g, { magnets: [{ x: 32, y: 32, mT: 40, depth: 6 }] });
  R.cpuRun(g, st, data, R.constants(), 4000);
  let inS = 0, inN = 0, outS = 0, outN = 0;
  for (let i = 0; i < g.n; i++) { const a = Math.abs(st[i * 4]); if (data[i * 4 + 2] > 1.5) { inS += a; inN++; } else if (data[i * 4 + 2] < 1) { outS += a; outN++; } }
  assert.ok(inN > 0 && outN > 0);
  assert.ok(inS / inN > 2 * (outS / outN), 'inside ' + (inS / inN).toFixed(3) + ' vs outside ' + (outS / outN).toFixed(3));
});

test('stable on every gluing at the strongest drive (no blow-up, a pattern forms)', () => {
  for (const kind of ['torus', 'klein', 'projective']) {
    const g = G.create(48, 40, kind), st = R.init(g, 9), drv = fill(g, 0.6, 0.45 + 1.3 * Math.sqrt(0.54));
    R.cpuRun(g, st, drv, R.constants(), 2500);
    const c = R.census(g, st);
    assert.ok(Number.isFinite(c.max) && c.max < 4 && c.meanAbs > 0.1, kind + ' ' + JSON.stringify(c));
  }
});

test('the GLSL passes name the uniforms the step hands over', () => {
  for (const u of Object.keys(R.uniforms(R.constants()))) assert.ok(R.PASS_UPDATE.includes(u), u);
  assert.ok(R.PASS_LAP.includes('lap4(uSrc, p).r') && R.PASS_UPDATE.includes('lap4(uSrc, p).g'));
});
