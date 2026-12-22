/* Reed-Solomon over GF(256), polynomial 0x11d, first root 1. encode(191 bytes) -> 255; decode repairs up to 32 wrong bytes. */
'use strict';
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
const inv = (a) => EXP[255 - LOG[a]];
const N = 255, K = 191, R = N - K;
let gen = [1];
for (let i = 0; i < R; i++) { const g = new Array(gen.length + 1).fill(0); gen.forEach((c, j) => { g[j] ^= c; g[j + 1] ^= mul(c, EXP[i]); }); gen = g; }

function encode(data) {
  if (data.length !== K) throw new Error('RS block needs ' + K + ' bytes');
  const rem = new Uint8Array(R);
  for (const d of data) {
    const f = d ^ rem[0]; rem.copyWithin(0, 1); rem[R - 1] = 0;
    for (let j = 0; j < R; j++) rem[j] ^= mul(gen[j + 1], f);
  }
  return Buffer.concat([Buffer.from(data), Buffer.from(rem)]);
}
const at = (p, x) => { let y = 0; for (let i = p.length - 1; i >= 0; i--) y = mul(y, x) ^ p[i]; return y; }; // p[i] is the coefficient of x^i

function decode(word) {
  const c = Buffer.from(word), syn = [];
  for (let i = 0; i < R; i++) { let y = 0; for (const b of c) y = mul(y, EXP[i]) ^ b; syn.push(y); }
  if (!syn.some(Boolean)) return { data: c.subarray(0, K), fixed: 0 };
  // Berlekamp-Massey
  let L = 0, m = 1, b = 1, C = [1], B = [1];
  for (let n = 0; n < R; n++) {
    let d = syn[n]; for (let i = 1; i <= L; i++) d ^= mul(C[i] || 0, syn[n - i]);
    if (!d) { m++; continue; }
    const T = C.slice(), q = mul(d, inv(b));
    B.forEach((v, i) => { C[i + m] = (C[i + m] || 0) ^ mul(q, v); });
    for (let i = 0; i < C.length; i++) C[i] = C[i] || 0;
    if (2 * L <= n) { L = n + 1 - L; B = T; b = d; m = 1; } else m++;
  }
  if (L > R / 2) return null;
  const omega = new Array(R).fill(0);
  for (let i = 0; i < R; i++) for (let j = 0; j <= i && j < C.length; j++) omega[i] ^= mul(C[j], syn[i - j]);
  const dC = C.map((v, i) => (i % 2 ? v : 0)).slice(1);
  let fixed = 0;
  for (let pos = 0; pos < N; pos++) {
    const e = N - 1 - pos, xi = EXP[(255 - e) % 255];
    if (at(C, xi)) continue;
    const den = at(dC, xi); if (!den) return null;
    c[pos] ^= mul(EXP[e], mul(at(omega, xi), inv(den))); fixed++;
  }
  if (fixed !== L) return null;
  for (let i = 0; i < R; i++) { let y = 0; for (const v of c) y = mul(y, EXP[i]) ^ v; if (y) return null; }
  return { data: c.subarray(0, K), fixed };
}
module.exports = { encode, decode, N, K, R };
