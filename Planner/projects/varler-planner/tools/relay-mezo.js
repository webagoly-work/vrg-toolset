// ==========================================================================
// relay-mezo.js — the Vezérlőmező's mirror for VRG Mobile (Vezérlőmező P7 E10; the phone side is WP M75).
//
// What phone-relay-server.js needs to answer mezo.mirror / mezo.answer for a trusted (paired, M2) phone, and only when the relay was
// started with --mezo (RELAY_MEZO=1). The board (Vezerlomezo/serve.js) runs on this PC at 127.0.0.1:8820 (VRG_MEZO_PORT); the relay
// asks it over loopback HTTP and passes its answer on. Nothing here decides anything: the board builds the mirror, holds the decisions
// and checks every answer again (bound to the sha the phone was shown).
//
//   mezo.mirror  -> {type:'mezo', payload:{ok, on, mirror}}        mirror = vrg-mezo-mirror v1 (GET /api/mirror), or ok:false + reason
//   mezo.answer  {id, sha, choice:'A'|'B'|'C', note?} -> {type:'mezo.answered', payload:{ok, id, choice, applied, hu}}
//                id = link:<session> (stop a stuck session) or launch:<offer> (P9: start a pack the Founder offered on the PC page)
//
// The token: POST /api/mirror/answer needs the board's token, which GET /api/config hands to any process on this PC (the board's own
// page fetches it the same way). The relay fetches it per answer, so a restarted board is no problem; it never goes to the phone.
//
// THE RULE (as relay-launch.js): the phone's id, sha and letter are checked against fixed shapes here and again on the board; the note
// is plain text the board cuts to 200 characters and only shows. Nothing from the phone reaches a command line, a path or a URL: the
// URL is fixed, the port comes from this PC's environment.
// ==========================================================================
'use strict';

const http = require('http');

const DECISION_ID = /^(?:link|launch):[A-Za-z0-9_-]{6,80}$/;   // P9: launch:<offer> = a launch the PC offered to the phone
const SHA = /^[0-9a-f]{12}$/;
const CHOICES = new Set(['A', 'B', 'C']);
const MAX_BODY = 256 * 1024;

function boardPort(env = process.env) {
  const n = Number(env.VRG_MEZO_PORT);
  return Number.isInteger(n) && n > 1023 && n < 65536 ? n : 8820;
}

/** One loopback request to the board; resolves { status, body } or rejects. */
function ask(port, method, p, body, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const data = body ? Buffer.from(JSON.stringify(body)) : null;
    const req = http.request({ host: '127.0.0.1', port, method, path: p, timeout: timeoutMs,
      headers: Object.assign({ host: '127.0.0.1:' + port }, data ? { 'content-type': 'application/json', 'content-length': data.length } : {}) }, res => {
      const chunks = []; let n = 0;
      res.on('data', c => { n += c.length; if (n > MAX_BODY) { req.destroy(new Error('too large')); } else chunks.push(c); });
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') }); } catch (e) { reject(new Error('not JSON')); }
      });
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

/** Checks a phone's answer; returns the clean answer or null. */
function cleanAnswer(p) {
  const b = p && typeof p === 'object' ? p : {};
  if (!DECISION_ID.test(String(b.id || '')) || !SHA.test(String(b.sha || '')) || !CHOICES.has(b.choice)) return null;
  return { id: b.id, sha: b.sha, choice: b.choice, note: typeof b.note === 'string' ? b.note.slice(0, 200) : '' };
}

const OFF = 'A Vezérlőmező nem fut ezen a PC-n (START → Vezérlőmező), vagy nem válaszol.';

function createMezo({ port = boardPort(), request = ask } = {}) {
  async function mirror() {
    let r;
    try { r = await request(port, 'GET', '/api/mirror'); } catch (e) { return { ok: false, on: true, reason: OFF }; }
    const m = r.body;
    if (r.status !== 200 || !m || m.format !== 'vrg-mezo-mirror' || m.version !== 1) return { ok: false, on: true, reason: 'A Vezérlőmező tükre ismeretlen formátumú.' };
    return { ok: true, on: true, mirror: m };
  }
  async function answer(p) {
    const a = cleanAnswer(p);
    if (!a) return { ok: false, reason: 'Rossz válasz.' };
    let cfg;
    try { cfg = await request(port, 'GET', '/api/config'); } catch (e) { return { ok: false, id: a.id, reason: OFF }; }
    const token = cfg && cfg.body && typeof cfg.body.token === 'string' ? cfg.body.token : '';
    if (!token) return { ok: false, id: a.id, reason: OFF };
    let r;   // a launch (P9) re-runs the preflight on the board: up to 30 s
    try { r = await request(port, 'POST', '/api/mirror/answer', Object.assign({ token }, a), 30000); } catch (e) { return { ok: false, id: a.id, reason: OFF }; }
    const b = r.body || {};
    return { ok: !!b.ok, id: a.id, choice: a.choice, applied: !!b.applied, ...(b.err ? { err: String(b.err).slice(0, 20) } : {}), ...(b.sha ? { sha: String(b.sha).slice(0, 12) } : {}),
      hu: typeof b.hu === 'string' ? b.hu.slice(0, 200) : '' };
  }
  return { mirror, answer };
}

module.exports = { createMezo, cleanAnswer, boardPort, ask };
