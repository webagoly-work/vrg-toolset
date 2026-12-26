// Live: one device shows its hand to others that have the same page open. The hand's points go through a small relay
// (docs/sand-pet/relay), sealed with a key made from a pairing code that only the two devices know: the relay passes
// bytes it cannot read. Only the points are sent, never the camera's picture, and only while sharing is on.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I
const enc = new TextEncoder();
export const tidy = (code) => String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0').replace(/[^ABCDEFGHJKLMNPQRSTUVWXYZ23456789]/g, '');
export const shown = (code) => tidy(code).replace(/(.{4})(?=.)/g, '$1-');
// a new pairing code: eight signs, forty bits
export function newCode() {
  const r = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(r, (v) => ALPHABET[v % 32]).join('');
}
// the room's name: a hash of the code, so the relay never has the code itself
export async function roomOf(code) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode('sand pet live room v1:' + tidy(code))));
  return Array.from(h.slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('');
}
export async function keyOf(code) {
  const base = await crypto.subtle.importKey('raw', enc.encode(tidy(code)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('sand pet live key v1'), iterations: 150000 }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
// a hand as 128 numbers: what it is (none, mirrored, with its shape), the picture's proportions, 21 points, 21 shape points
export function pack(hand) {
  const f = new Float32Array(2 + 63 + 63);
  if (!hand) return f;
  f[0] = 1 + (hand.mirrored ? 2 : 0) + (hand.world ? 4 : 0);
  f[1] = hand.aspect || 4 / 3;
  hand.pts.forEach((p, i) => f.set([p[0], p[1], p[2] || 0], 2 + i * 3));
  if (hand.world) hand.world.forEach((p, i) => f.set([p[0], p[1], p[2] || 0], 65 + i * 3));
  return f;
}
export function unpack(f) {
  if (!(f instanceof Float32Array) || f.length !== 128 || !f.every(Number.isFinite)) throw new Error('not a hand');
  const flags = f[0];
  if (!(flags & 1)) return null;
  const three = (at) => Array.from({ length: 21 }, (_, i) => [f[at + i * 3], f[at + i * 3 + 1], f[at + i * 3 + 2]]);
  return { pts: three(2), world: flags & 4 ? three(65) : null, aspect: f[1] > 0.2 && f[1] < 5 ? f[1] : 4 / 3, mirrored: !!(flags & 2) };
}
// A bond: a long secret (26 signs, 130 bits) that the sender hands the watcher inside the sealed channel, with its own
// name, so that the two devices can keep each other and pair again without a code being typed.
export function newBond() {
  const r = crypto.getRandomValues(new Uint8Array(26));
  return Array.from(r, (v) => ALPHABET[v % 32]).join('');
}
export function packBond(bond, name) {
  const f = new Float32Array(128), n = String(name || '').slice(0, 40);
  f[0] = 8;
  for (let i = 0; i < 26; i++) f[1 + i] = ALPHABET.indexOf(bond[i]);
  f[27] = n.length;
  for (let i = 0; i < n.length; i++) f[28 + i] = n.charCodeAt(i);
  return f;
}
// a message's numbers read as a bond: { bond, name }, or null when it is a hand
export function unpackBond(f) {
  if (!(f instanceof Float32Array) || f.length !== 128 || f[0] !== 8) return null;
  const bond = Array.from(f.slice(1, 27), (v) => ALPHABET[v] || '').join(''), n = Math.max(0, Math.min(40, f[27] | 0));
  if (bond.length !== 26) return null;
  return { bond, name: String.fromCharCode(...Array.from(f.slice(28, 28 + n), (v) => v | 0)).replace(/[^\p{L}\p{N} ._()'-]/gu, '').trim() };
}
async function sealNumbers(key, numbers) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, numbers));
  const out = new Uint8Array(12 + body.length);
  out.set(iv);
  out.set(body, 12);
  return out;
}
async function openNumbers(key, bytes) {
  const b = new Uint8Array(bytes);
  if (b.length !== 12 + 128 * 4 + 16) throw new Error('not a sealed hand');
  return new Float32Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, key, b.slice(12)));
}
export const seal = (key, hand) => sealNumbers(key, pack(hand));
export const open = async (key, bytes) => unpack(await openNumbers(key, bytes));

// One side of a pairing. role: 'send' or 'watch'. relay: the relay's address (wss://…). onHand: for a watcher, each hand
// that arrives (or null). onState({ open, sender, watchers, error }). onBond({ bond, name }): for a watcher, the
// sender's offer to be remembered. Returns { send(hand | null), offer(bond, name), stop() }.
export async function join({ relay, code, role, onHand = () => {}, onState = () => {}, onBond = () => {} }) {
  if (tidy(code).length < 8) throw new Error('the pairing code has eight letters and digits');
  const [room, key] = await Promise.all([roomOf(code), keyOf(code)]);
  let ws = null, on = true, tries = 0, lastSent = 0, busy = false, state = { open: false, sender: false, watchers: 0, error: '' };
  const tell = (change) => onState((state = { ...state, ...change }));
  const connect = () => {
    if (!on) return;
    ws = new WebSocket(`${relay.replace(/\/$/, '')}/r/${room}?role=${role}`);
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => { tries = 0; tell({ open: true, error: '' }); };
    ws.onmessage = async (e) => {
      if (typeof e.data === 'string') { try { const n = JSON.parse(e.data); tell({ sender: !!n.sender, watchers: n.watchers | 0 }); } catch (x) { /* not for us */ } return; }
      if (role !== 'watch') return;
      try { const f = await openNumbers(key, e.data), bond = unpackBond(f); if (bond) onBond(bond); else onHand(unpack(f)); } catch (x) { tell({ error: 'a message could not be opened: is the code the same on both?' }); }
    };
    ws.onclose = () => {
      if (!on) return;
      tell({ open: false, error: tries >= 4 ? 'the relay cannot be reached, or the room is taken' : '' });
      if (tries++ < 4) setTimeout(connect, 600 * tries); // a dropped line is tried again a few times
    };
  };
  connect();
  return {
    get state() { return state; },
    // at most twenty a second; a frame that arrives while the last is still being sealed is dropped, not queued
    async send(hand) {
      const now = performance.now();
      if (role !== 'send' || !ws || ws.readyState !== 1 || busy || now - lastSent < 50) return false;
      lastSent = now;
      busy = true;
      try { ws.send(await seal(key, hand)); return true; } finally { busy = false; }
    },
    // the sender's offer to be remembered: goes the same sealed way as a hand
    async offer(bond, name) { if (role !== 'send' || !ws || ws.readyState !== 1) return false; ws.send(await sealNumbers(key, packBond(bond, name))); return true; },
    stop() { on = false; try { ws && ws.close(); } catch (e) { /* already closed */ } tell({ open: false }); },
  };
}
