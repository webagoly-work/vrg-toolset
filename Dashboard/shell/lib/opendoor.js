// opendoor.js — the Asztal's link door (Dev Night 2026-12-12, devline Delta): how `vrg-open <url>` (launcher/vrg-open.js) hands a
// link to the running VRG Asztal, which opens it as a new, focused tab of its Böngésző pane.
//
// The channel: a tiny HTTP server bound to 127.0.0.1 on a free port, guarded by a random token. Main writes both into
// <userDir>/open-door.json ({ format: 'vrg.open-door', version: 1, port, token, pid, at }); only this Windows user can read that
// folder, so only this user's programs can knock. A request must be
//   POST /open   Host 127.0.0.1:<port>   no Origin header (a web page always sends one: no page can use the door)
//   x-vrg-token: <token>                 content-type application/json, ≤ 8 KB
//   { url }      an http(s) URL without a user name or password (the rule of lib/search.js decide())
//   { file }     an absolute path of an HTML page: opened as its catalog app when it is one, else refused (the caller falls back)
//   { group }    a tab group id (lib/tabgroups.js, e.g. "devnight"): every tab of it opens
// Answer: 200 { ok: true, ... } | 4xx/5xx { ok: false, err, hu }. err 'inner-off' (web.inner is off) and 'not-app' tell vrg-open
// to fall back to an outside browser. The door file goes when the Asztal quits (only if it is still ours).
// Pure parts (check, parseBody) are exported for node --test; createOpenDoor takes http / fs / crypto through its options.
'use strict';

const FORMAT = 'vrg.open-door';
const VERSION = 1;
const MAX_BODY = 8192;
const TOKEN_RE = /^[0-9a-f]{64}$/;

const isHttp = u => {
  if (typeof u !== 'string' || !u.length || u.length > 4096) return false;
  try { const p = new URL(u).protocol; return p === 'http:' || p === 'https:'; } catch (e) { return false; }
};
const hasCredentials = u => { try { const x = new URL(u); return !!(x.username || x.password); } catch (e) { return false; } };

// equal-time compare of two hex tokens
function sameToken(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// the request's envelope: { ok } or { status, err, hu }
function check({ method, path, headers, port, token }) {
  const h = headers || {};
  if (path !== '/open') return { status: 404, err: 'not-found', hu: 'Nincs ilyen cím.' };
  if (method !== 'POST') return { status: 405, err: 'method', hu: 'Csak POST.' };
  if (h.host !== '127.0.0.1:' + port && h.host !== 'localhost:' + port) return { status: 403, err: 'host', hu: 'Rossz Host.' };
  if (h.origin !== undefined) return { status: 403, err: 'origin', hu: 'Weboldal nem használhatja az ajtót.' };
  if (!sameToken(String(h['x-vrg-token'] || ''), token)) return { status: 403, err: 'token', hu: 'Rossz token.' };
  if (!/^application\/json\b/i.test(String(h['content-type'] || ''))) return { status: 415, err: 'type', hu: 'JSON kell.' };
  return { ok: true };
}

// the body → { kind: 'url'|'file'|'group', value } or { status, err, hu }
function parseBody(body) {
  let j;
  try { j = JSON.parse(body); } catch (e) { return { status: 400, err: 'json', hu: 'Nem JSON.' }; }
  if (!j || typeof j !== 'object') return { status: 400, err: 'json', hu: 'Nem JSON objektum.' };
  if (typeof j.url === 'string') {
    if (!isHttp(j.url) || /\s/.test(j.url)) return { status: 400, err: 'url', hu: 'Csak http(s) cím nyitható meg.' };
    if (hasCredentials(j.url)) return { status: 400, err: 'credentials', hu: 'A címben felhasználónév vagy jelszó van (adathalász trükk lehet); így nem nyitom meg.' };
    return { kind: 'url', value: j.url };
  }
  if (typeof j.file === 'string') {
    if (j.file.length > 1024 || !/^[a-z]:[\\/]/i.test(j.file) || !/\.html?$/i.test(j.file)) return { status: 400, err: 'file', hu: 'Csak egy HTML oldal teljes útja.' };
    return { kind: 'file', value: j.file };
  }
  if (typeof j.group === 'string' && /^[a-z0-9_-]{1,40}$/i.test(j.group)) return { kind: 'group', value: j.group };
  return { status: 400, err: 'bad-request', hu: 'url, file vagy group kell.' };
}

// onOpen({ kind, value }) → { ok, ... } | { ok: false, err, hu } (main does the opening)
function createOpenDoor({ http, fs, crypto, file, onOpen, log = () => {}, pid = process.pid }) {
  let server = null, port = 0, token = '';
  const send = (res, status, json) => {
    const b = JSON.stringify(json);
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'content-length': Buffer.byteLength(b) });
    res.end(b);
  };
  function handle(req, res) {
    const path = String(req.url || '').split('?')[0];
    const c = check({ method: req.method, path, headers: req.headers, port, token });
    if (!c.ok) { req.resume(); return send(res, c.status, { ok: false, err: c.err, hu: c.hu }); }
    let body = '', big = false;
    req.setEncoding('utf8');
    req.on('data', d => { if (big) return; body += d; if (body.length > MAX_BODY) { big = true; send(res, 413, { ok: false, err: 'size', hu: 'Túl nagy kérés.' }); req.destroy(); } });
    req.on('end', async () => {
      if (big) return;
      const p = parseBody(body);
      if (!p.kind) return send(res, p.status, { ok: false, err: p.err, hu: p.hu });
      let r;
      try { r = await onOpen(p); } catch (e) { log('open door', e.message); r = { ok: false, err: 'failed', hu: e.message }; }
      if (!r || r.ok === false) return send(res, r && r.err === 'inner-off' ? 409 : r && (r.err === 'not-app' || r.err === 'not-found') ? 404 : 500, { ok: false, err: (r && r.err) || 'failed', hu: (r && r.hu) || 'Nem sikerült.' });
      send(res, 200, Object.assign({ ok: true }, r));
    });
  }
  function writeFile() {
    const doc = { format: FORMAT, version: VERSION, port, token, pid, at: new Date().toISOString() };
    const tmp = file + '.' + pid + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(doc, null, 1));
    fs.renameSync(tmp, file);
  }
  return {
    start() {
      if (server) return Promise.resolve({ port });
      token = crypto.randomBytes(32).toString('hex');
      server = http.createServer(handle);
      server.on('error', e => log('open door', e.message));
      return new Promise((res, rej) => {
        server.once('error', rej);
        server.listen(0, '127.0.0.1', () => {
          port = server.address().port;
          try { writeFile(); } catch (e) { log('open door file', e.message); }
          log('open door on 127.0.0.1:' + port);
          res({ port });
        });
      });
    },
    stop() {
      try { const j = JSON.parse(fs.readFileSync(file, 'utf8')); if (j && j.pid === pid && j.token === token) fs.unlinkSync(file); } catch (e) { /* gone already */ }
      if (server) { try { server.close(); } catch (e) {} server = null; }
    },
    port: () => port,
  };
}

// a door file → { port, token, pid } or null (a reader that does not know the format refuses it)
function readDoor(text) {
  let j;
  try { j = JSON.parse(text); } catch (e) { return null; }
  if (!j || j.format !== FORMAT || j.version !== VERSION) return null;
  if (!Number.isInteger(j.port) || j.port < 1 || j.port > 65535 || typeof j.token !== 'string' || !TOKEN_RE.test(j.token)) return null;
  return { port: j.port, token: j.token, pid: Number.isInteger(j.pid) ? j.pid : 0 };
}

module.exports = { createOpenDoor, check, parseBody, readDoor, sameToken, FORMAT, VERSION, DOOR_FILE: 'open-door.json' };
