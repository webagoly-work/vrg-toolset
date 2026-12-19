// The Ferrit kit's spectral Swift-Hohenberg step, kept as the torus-only reference the tests compare the local step
// against. Copied from the Founder's own ferrocella-kit (Data Vault, plugins/ferrocella-kit/ferrocella.js, Dev Night
// 2026-12-18 devline Ferrit, commit 2e53c1e: fft1, fft2, freq, swiftHohenbergStep, hexSeed), turned from an ES module
// into CommonJS; the arithmetic is unchanged. Formulas: docs/research/2026-12-18_ferrocella/README.md 1.9 there.
'use strict';
const TAU = 2 * Math.PI;

function fft1(re, im, inverse) {
  const n = re.length; if (n & (n - 1)) throw new Error('fft: length must be a power of two');
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (inverse ? TAU : -TAU) / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2, xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
function fft2(re, im, n, inverse = false) {
  const r = new Float64Array(n), c = new Float64Array(n);
  for (let j = 0; j < n; j++) { for (let i = 0; i < n; i++) { r[i] = re[j * n + i]; c[i] = im[j * n + i]; } fft1(r, c, inverse); for (let i = 0; i < n; i++) { re[j * n + i] = r[i]; im[j * n + i] = c[i]; } }
  for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) { r[j] = re[j * n + i]; c[j] = im[j * n + i]; } fft1(r, c, inverse); for (let j = 0; j < n; j++) { re[j * n + i] = r[j]; im[j * n + i] = c[j]; } }
}
const freq = (f, n) => (f < n / 2 ? f : f - n);

// dU/dt = eps*u - (q0^2 + lap)^2 u + g u^2 - u^3, periodic, semi-implicit spectral
function swiftHohenbergStep(u, n, { eps = 0.1, g = 0.5, q0 = 1, dt = 0.5, dx = Math.PI / 4 } = {}) {
  const re = new Float64Array(n * n), im = new Float64Array(n * n), nr = new Float64Array(n * n), ni = new Float64Array(n * n);
  for (let k = 0; k < n * n; k++) { re[k] = u[k]; nr[k] = g * u[k] * u[k] - u[k] * u[k] * u[k]; }
  fft2(re, im, n); fft2(nr, ni, n);
  const dk = TAU / (n * dx);
  for (let fy = 0; fy < n; fy++) for (let fx = 0; fx < n; fx++) {
    const kx = freq(fx, n) * dk, ky = freq(fy, n) * dk, s = q0 * q0 - (kx * kx + ky * ky), L = eps - s * s, c = fy * n + fx, den = 1 - dt * L;
    re[c] = (re[c] + dt * nr[c]) / den; im[c] = (im[c] + dt * ni[c]) / den;
  }
  fft2(re, im, n, true);
  return re;
}
// three cosines 120 degrees apart on integer grid modes
function hexSeed(n, { m = 8, amp = 0.3 } = {}) {
  const ks = [[m, 0], [-m / 2, Math.round(m * Math.sqrt(3) / 2)], [-m / 2, -Math.round(m * Math.sqrt(3) / 2)]], u = new Float64Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let v = 0; for (const [a, b] of ks) v += Math.cos(TAU * (a * i + b * j) / n); u[j * n + i] = amp * v / 3; }
  return u;
}

module.exports = { fft2, swiftHohenbergStep, hexSeed };
