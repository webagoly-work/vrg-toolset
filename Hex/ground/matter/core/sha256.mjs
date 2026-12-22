// SHA-256 as in FIPS 180-4 (August 2015). Not encryption: a public checksum. Checked against NIST's vectors and the host's own.
import { need, toHex } from './bytes.mjs';

const primes = []; for (let n = 2; primes.length < 64; n++) if (primes.every(p => n % p)) primes.push(n);
// First 32 bits of the fraction of a root, found with whole numbers so that no engine's rounding matters.
const root = (p, k) => { const want = BigInt(p) << BigInt(32 * k); let lo = 0n, hi = 1n << 40n; while (hi - lo > 1n) { const m = lo + hi >> 1n; if (m ** BigInt(k) <= want) lo = m; else hi = m; } return Number(lo & 0xffffffffn) | 0; };
const K = Int32Array.from(primes, p => root(p, 3)), START = Int32Array.from(primes.slice(0, 8), p => root(p, 2));
const W = new Int32Array(64);

function block(h, b, at) {
  for (let i = 0; i < 16; i++, at += 4) W[i] = b[at] << 24 | b[at + 1] << 16 | b[at + 2] << 8 | b[at + 3];
  for (let i = 16; i < 64; i++) {
    const x = W[i - 15], y = W[i - 2];
    W[i] = W[i - 16] + W[i - 7] + ((x >>> 7 | x << 25) ^ (x >>> 18 | x << 14) ^ x >>> 3) + ((y >>> 17 | y << 15) ^ (y >>> 19 | y << 13) ^ y >>> 10) | 0;
  }
  let a = h[0], b1 = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], i7 = h[7];
  for (let i = 0; i < 64; i++) {
    const t1 = i7 + ((e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7)) + (e & f ^ ~e & g) + K[i] + W[i] | 0;
    const t2 = ((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + (a & b1 ^ a & c ^ b1 & c) | 0;
    i7 = g; g = f; f = e; e = d + t1 | 0; d = c; c = b1; b1 = a; a = t1 + t2 | 0;
  }
  h[0] += a; h[1] += b1; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += i7;
}

// For content that arrives in pieces: s = stream(); s.add(bytes); …; s.end() → 32 bytes.
export function stream() {
  const h = START.slice(), rest = new Uint8Array(64);
  let held = 0, length = 0, done = null;
  return {
    add(bytes) {
      need(bytes); if (done) throw new Error('the stream has ended');
      let i = 0; length += bytes.length;
      if (held) { while (held < 64 && i < bytes.length) rest[held++] = bytes[i++]; if (held < 64) return this; block(h, rest, 0); held = 0; }
      for (; i + 64 <= bytes.length; i += 64) block(h, bytes, i);
      while (i < bytes.length) rest[held++] = bytes[i++];
      return this;
    },
    end() {
      if (done) return done.slice();
      rest[held++] = 0x80;
      if (held > 56) { rest.fill(0, held); block(h, rest, 0); held = 0; }
      rest.fill(0, held);
      const v = new DataView(rest.buffer);
      v.setUint32(56, Math.floor(length / 0x20000000)); v.setUint32(60, length % 0x20000000 * 8);
      block(h, rest, 0);
      done = new Uint8Array(32); const o = new DataView(done.buffer); h.forEach((x, i) => o.setInt32(i * 4, x));
      return done.slice();
    },
  };
}
export const sha256 = bytes => stream().add(bytes).end();
export const sha256Hex = bytes => toHex(sha256(bytes));
