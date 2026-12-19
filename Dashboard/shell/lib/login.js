// login.js — in-shell sign-in (Atelier A1 step 0; the Founder's rule of 2026-12-18): when a Claude session in an Asztal terminal signs
// in (first run, /login, `claude auth login`), the sign-in page opens in the shell's own browser, as a web tab placed over that terminal,
// until the sign-in is done; then the tab closes and the terminal shows again. The system browser is only the fallback.
//
// How the URL is caught (checked on Claude Code 2.1.332, not guessed): its opener runs  %BROWSER% "<url>"  when BROWSER is set, and then
// never opens the system browser itself (without BROWSER it runs  rundll32 url,OpenURL). So each claude-a / claude-b terminal gets
//   BROWSER = Dashboard\shell\login-hook.cmd   VRG_LOGIN_PIPE = this shell's named pipe   VRG_LOGIN_TOKEN = a token of that terminal
// and the hook writes the line "<token> <url>" into the pipe. The token says which terminal asked; a line without a known token is dropped.
// The URL Claude hands over is the automatic flow: https://claude.com/cai/oauth/authorize?…&redirect_uri=http://localhost:<port>/callback
//
//   const hook = createLoginHook({ net, cmd, pipe, onUrl: (term, url) => …, rand, log })
//     hook.listen() · hook.envFor(term, profileId) → env keys for that terminal ({} for a profile that is not claude-a / claude-b)
//     hook.forget(term) · hook.receive(line) (what the pipe gets; exported for the tests) · hook.close()
//   const login = createLogin({ web, emit, openExternal, log, timers, placeMs, doneMs, extraOrigins })   extraOrigins: an array or a function
//     login.handle(term, url) → 'tab' | 'external' | 'dropped'   login.cancel(term)   login.external(term)   login.termExit(term)
//     login.onWeb(type, data) (wired to web.on)   login.state() → [{ term, view, placed, callback }]   login.closeAll() (the frame reloads)
//   emit('login', { term, phase: 'open', view, host })                       the page puts the view over that terminal
//   emit('login', { term, phase: 'done' | 'closed' | 'external', hu? })     the page drops the view and shows the terminal (and the note)
// Pure helpers: loginTarget(url) → { port, host } | null · loginNavOk(url, port) · isCallback(url, port) · parseLine(line) · isRefusal(url)
'use strict';

const LOGIN_PROFILES = /^claude-[ab]$/;
const HOSTS = ['claude.ai', 'claude.com', 'anthropic.com'];               // and their subdomains (platform.claude.com, console.anthropic.com)
const MAX_LINE = 8192;
const LOOPBACK = ['localhost', '127.0.0.1', '[::1]'];

const urlOf = u => { if (typeof u !== 'string' || !u || u.length > 4096) return null; try { return new URL(u); } catch (e) { return null; } };
const hostOk = h => HOSTS.some(d => h === d || h.endsWith('.' + d));
const portOf = p => { const n = Number(p.port || (p.protocol === 'https:' ? 443 : 80)); return Number.isInteger(n) && n > 0 && n < 65536 ? n : 0; };

// the loopback callback of an OAuth redirect_uri: { port } or null (http://localhost:<port>/callback, 127.0.0.1 too)
function callbackOf(raw) {
  const c = urlOf(raw);
  if (!c || c.protocol !== 'http:' || !LOOPBACK.includes(c.hostname) || !c.port || !/^\/callback\/?$/.test(c.pathname)) return null;
  const port = portOf(c);
  return port ? { port } : null;
}

// a Claude sign-in URL this shell opens in a tab: https on claude.ai / claude.com / anthropic.com, an OAuth authorize path, and a
// loopback redirect_uri (the automatic flow). `extra` (selftest only): origins that may stand in for the sign-in host.
function loginTarget(url, extra = []) {
  const u = urlOf(url);
  if (!u || u.username || u.password) return null;
  const stand = Array.isArray(extra) && extra.includes(u.origin);
  if (!stand && (u.protocol !== 'https:' || !hostOk(u.hostname))) return null;
  if (!/\/oauth\/authorize\/?$/.test(u.pathname)) return null;
  const cb = callbackOf(u.searchParams.get('redirect_uri'));
  return cb ? { port: cb.port, host: u.hostname } : null;
}

// is this URL that sign-in's own callback (the one Claude listens on)?
function isCallback(url, port) {
  const c = callbackOf(String(url || '').split('?')[0].split('#')[0]);
  return !!c && c.port === port;
}

// where the sign-in tab may go: https anywhere (the sign-in can pass through Google, Apple, an SSO provider), http only to its own
// callback (and to a selftest stand-in origin); about:blank for frames. Everything else is refused.
function loginNavOk(url, port, extra = []) {
  if (url === 'about:blank') return true;
  const u = urlOf(url);
  if (!u || u.username || u.password) return false;
  if (u.protocol === 'https:') return true;
  if (u.protocol === 'http:') return isCallback(url, port) || (Array.isArray(extra) && extra.includes(u.origin));
  return false;
}

// Google's page for a browser it will not sign in from ("This browser or app may not be secure"): the system browser takes over
function isRefusal(url) {
  const u = urlOf(url);
  return !!u && u.hostname === 'accounts.google.com' && /\/signin\/(v2\/)?rejected/.test(u.pathname);
}

// "<token> <url>" → { token, url } | null
function parseLine(line) {
  const s = String(line || '').replace(/^\uFEFF/, '').split(/\r?\n/)[0].trim();
  const m = /^([A-Za-z0-9]{16,64}) (\S{1,4096})$/.exec(s);
  return m ? { token: m[1], url: m[2] } : null;
}

// ---------------------------------------------------------------- the hook's pipe and the terminals' tokens
function createLoginHook({ net, cmd, pipe, onUrl = () => {}, rand, log = () => {} }) {
  const tokens = new Map();                                               // token → term
  let server = null;

  function receive(line) {
    const p = parseLine(line);
    const term = p && tokens.get(p.token);
    if (!term) { log('login', 'dropped a line without a known token'); return false; }
    try { onUrl(term, p.url); } catch (e) { log('login', 'onUrl failed: ' + e.message); }
    return true;
  }

  function listen() {
    if (server || !net) return server;
    server = net.createServer(sock => {
      let buf = '';
      sock.setEncoding('utf8');
      sock.on('data', d => { buf += d; if (buf.length > MAX_LINE) { buf = ''; sock.destroy(); } });
      sock.on('end', () => { if (buf) receive(buf); });
      sock.on('error', () => {});
    });
    server.on('error', e => log('login', 'pipe: ' + e.message));
    server.listen(pipe);
    server.unref();                                                        // never what keeps a process alive (main.js loaded in node tests)
    return server;
  }

  function envFor(term, profileId) {
    if (typeof term !== 'string' || !LOGIN_PROFILES.test(String(profileId)) || !cmd || !pipe) return {};
    for (const [k, v] of tokens) if (v === term) tokens.delete(k);       // a reused term id never keeps an old token
    const token = rand();
    tokens.set(token, term);
    return { BROWSER: cmd, VRG_LOGIN_PIPE: pipe, VRG_LOGIN_TOKEN: token };
  }
  function forget(term) { for (const [k, v] of [...tokens]) if (v === term) tokens.delete(k); }
  function close() { if (server) { try { server.close(); } catch (e) {} server = null; } }

  return { listen, envFor, forget, receive, close, pipe, tokens: () => tokens.size };
}

// ---------------------------------------------------------------- the sign-in tabs
const HU = {
  place: 'A bejelentkezés a rendszerböngészőben nyílt meg (a beépített lap nem jelent meg).',
  tab: 'A bejelentkezés a rendszerböngészőben nyílt meg (a beépített lap nem nyílt meg).',
  failed: 'A bejelentkezés a rendszerböngészőben nyílt meg (a lap nem töltődött be).',
  refused: 'A bejelentkezés a rendszerböngészőben nyílt meg (a szolgáltató nem enged beépített böngészőt).',
  user: 'A bejelentkezés a rendszerböngészőben nyílt meg.',
  closed: 'Bejelentkezés megszakítva. Újra: /login',
  done: 'Bejelentkezés kész.',
  link: 'A hivatkozás a rendszerböngészőben nyílt meg.',
};

function createLogin({ web, emit = () => {}, openExternal = () => {}, log = () => {}, timers = { setTimeout, clearTimeout },
  placeMs = 8000, doneMs = 1200, callbackMaxMs = 10000, extraOrigins = [] }) {
  const byTerm = new Map();                                               // term → { view, url, port, placed, callback, timer }
  const extras = () => { const x = typeof extraOrigins === 'function' ? extraOrigins() : extraOrigins; return Array.isArray(x) ? x : []; };
  const termOfView = view => { for (const [t, e] of byTerm) if (e.view === view) return t; return ''; };
  const clear = e => { if (e && e.timer) { timers.clearTimeout(e.timer); e.timer = 0; } };
  const ext = url => { try { openExternal(url); } catch (e) { log('login', 'system browser failed: ' + e.message); } };

  function end(term, phase, why) {
    const e = byTerm.get(term);
    if (!e) return false;
    byTerm.delete(term);
    clear(e);
    try { web.close(e.view); } catch (err) {}
    if (phase === 'external') ext(e.url);
    const hu = HU[why] || HU[phase] || '';
    emit('login', { term, phase, ...(hu ? { hu } : {}) });
    log('login', term + ' ' + phase + (why ? ' (' + why + ')' : ''));
    return true;
  }

  function handle(term, url) {
    if (typeof term !== 'string' || typeof url !== 'string') return 'dropped';
    const tg = loginTarget(url, extras());
    if (!tg) {                                                              // not a sign-in: what the system browser would have done anyway
      const u = urlOf(url);
      if (u && (u.protocol === 'https:' || u.protocol === 'http:')) { ext(url); emit('login', { term, phase: 'external', hu: HU.link }); return 'external'; }
      return 'dropped';
    }
    if (byTerm.has(term)) end(term, 'closed', 'replaced');                // a second /login replaces the first tab
    let r = null;
    try { r = web.openLogin({ url, port: tg.port, extraOrigins: extras() }); } catch (e) { r = null; }
    if (!r || !r.view) {
      ext(url);
      emit('login', { term, phase: 'external', hu: HU.tab });
      return 'external';
    }
    const e = { view: r.view, url, port: tg.port, placed: false, callback: false, timer: 0 };
    byTerm.set(term, e);
    e.timer = timers.setTimeout(() => { if (byTerm.get(term) === e && !e.placed) end(term, 'external', 'place'); }, placeMs);
    emit('login', { term, phase: 'open', view: r.view, host: tg.host });
    return 'tab';
  }

  // what the web host tells about a sign-in tab (lib/web.js: login.placed / login.callback / login.loaded / login.refused / login.failed)
  function onWeb(type, d) {
    if (!d || typeof d.view !== 'string' || !/^login\./.test(type)) return;
    const term = termOfView(d.view);
    const e = term && byTerm.get(term);
    if (!e) return;
    if (type === 'login.placed') { if (!e.placed) { e.placed = true; if (!e.callback) clear(e); } return; }
    if (type === 'login.callback') {                                        // the sign-in reached Claude's callback: done once its answer shows
      if (e.callback) return;
      e.callback = true; clear(e);
      e.timer = timers.setTimeout(() => end(term, 'done'), callbackMaxMs);
      return;
    }
    if (type === 'login.loaded' && e.callback) { clear(e); e.timer = timers.setTimeout(() => end(term, 'done'), doneMs); return; }
    if (type === 'login.failed' && e.callback) { clear(e); end(term, 'done'); return; }   // the callback server closed early: Claude has the code
    if (type === 'login.refused') { end(term, 'external', 'refused'); return; }
    if (type === 'login.failed') end(term, 'external', 'failed');
  }

  return {
    handle, onWeb,
    cancel: term => end(term, 'closed'),
    external: term => end(term, 'external', 'user'),
    termExit: term => { const e = byTerm.get(term); if (!e) return false; byTerm.delete(term); clear(e); try { web.close(e.view); } catch (err) {} return true; },
    closeAll: () => { let n = 0; for (const term of [...byTerm.keys()]) if (end(term, 'closed')) n++; return n; },   // the frame reloads: no box holds the tabs
    has: term => byTerm.has(term),
    viewOf: term => (byTerm.get(term) || {}).view || '',
    state: () => [...byTerm].map(([term, e]) => ({ term, view: e.view, placed: e.placed, callback: e.callback })),
  };
}

module.exports = { createLoginHook, createLogin, loginTarget, loginNavOk, isCallback, isRefusal, parseLine, callbackOf, LOGIN_PROFILES, HU };
