// In-shell sign-in (Atelier A1 step 0, shell/lib/login.js): the URL rules, the hook's pipe and tokens, the real login-hook.cmd against a real
// named pipe, the sign-in tab's controller against fake timers, the pty's extraEnv, and web.openLogin's guards against fakes.
// The page side (the tab over the terminal, Mégse / Rendszerböngésző, the callback closing it) runs in real Electron:
//   VRG_CLAUDE_BIN=Dashboard\test\fixtures\fake-claude-live.js electron Dashboard\shell --selftest --no-shot --probe login
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path'), net = require('net'), cp = require('child_process');
const { EventEmitter } = require('events');
const L = require('../shell/lib/login.js');
const { createPty } = require('../shell/lib/pty.js');
const { createWebHost } = require('../shell/lib/web.js');

// the URL Claude Code 2.1.332 handed to BROWSER in `claude auth login` (2026-12-18), scope shortened
const REAL = 'https://claude.com/cai/oauth/authorize?code=true&client_id=9d1c250a-e61b-44d9-88ed-5944d1962f5e&response_type=code'
  + '&redirect_uri=http%3A%2F%2Flocalhost%3A57112%2Fcallback&scope=org%3Acreate_api_key+user%3Aprofile&code_challenge=abc&code_challenge_method=S256&state=xyz';
const HOOK = path.join(__dirname, '..', 'shell', 'login-hook.cmd');

test('loginTarget: the automatic flow on the Claude hosts only', () => {
  assert.deepEqual(L.loginTarget(REAL), { port: 57112, host: 'claude.com' });
  assert.deepEqual(L.loginTarget(REAL.replace('claude.com/cai', 'claude.ai')), { port: 57112, host: 'claude.ai' });
  assert.deepEqual(L.loginTarget(REAL.replace('claude.com/cai', 'console.anthropic.com')), { port: 57112, host: 'console.anthropic.com' });
  assert.deepEqual(L.loginTarget(REAL.replace('localhost%3A57112', '127.0.0.1%3A4000')), { port: 4000, host: 'claude.com' });
  const no = [
    REAL.replace('https:', 'http:'),                                          // not https
    REAL.replace('claude.com', 'claude.com.evil.example'),                    // look-alike host
    REAL.replace('claude.com', 'evilclaude.com'),
    REAL.replace('https://', 'https://user:pw@'),
    REAL.replace('/oauth/authorize', '/oauth/token'),                         // not the authorize page
    REAL.replace('localhost%3A57112%2Fcallback', 'localhost%3A57112%2Fother'),
    REAL.replace('http%3A%2F%2Flocalhost', 'http%3A%2F%2Fevil.example'),       // callback off the loopback
    REAL.replace('http%3A%2F%2Flocalhost%3A57112%2Fcallback', 'https%3A%2F%2Fplatform.claude.com%2Foauth%2Fcode%2Fcallback'),   // the manual (paste) flow
    'https://claude.ai/', 'javascript:alert(1)', '', null, 'https://claude.ai/oauth/authorize?redirect_uri=' + 'a'.repeat(5000),
  ];
  for (const u of no) assert.equal(L.loginTarget(u), null, String(u).slice(0, 90));
  const stand = 'http://127.0.0.1:5555/oauth/authorize?redirect_uri=' + encodeURIComponent('http://127.0.0.1:6000/callback');
  assert.equal(L.loginTarget(stand), null);
  assert.deepEqual(L.loginTarget(stand, ['http://127.0.0.1:5555']), { port: 6000, host: '127.0.0.1' });
});

test('loginNavOk / isCallback / isRefusal / parseLine', () => {
  assert.equal(L.isCallback('http://localhost:57112/callback?code=a&state=b', 57112), true);
  assert.equal(L.isCallback('http://127.0.0.1:57112/callback', 57112), true);
  assert.equal(L.isCallback('http://localhost:57113/callback?code=a', 57112), false);
  assert.equal(L.isCallback('https://localhost:57112/callback', 57112), false);
  const ok = [['https://accounts.google.com/o/oauth2/auth', true], ['https://claude.ai/login', true], ['http://localhost:57112/callback?code=1', true],
    ['http://localhost:57112/other', false], ['http://localhost:9999/callback', false], ['http://example.com/', false], ['file:///C:/x', false],
    ['javascript:1', false], ['data:text/html,x', false], ['about:blank', true], ['https://u:p@claude.ai/', false]];
  for (const [u, want] of ok) assert.equal(L.loginNavOk(u, 57112), want, u);
  assert.equal(L.loginNavOk('http://127.0.0.1:5555/x', 57112, ['http://127.0.0.1:5555']), true);
  assert.equal(L.isRefusal('https://accounts.google.com/v3/signin/rejected?x=1'), true);
  assert.equal(L.isRefusal('https://accounts.google.com/signin/v2/rejected'), true);
  assert.equal(L.isRefusal('https://accounts.google.com/v3/signin/identifier'), false);
  assert.deepEqual(L.parseLine('0123456789abcdef0123456789abcdef ' + REAL + '\r\n'), { token: '0123456789abcdef0123456789abcdef', url: REAL });
  assert.equal(L.parseLine('short ' + REAL), null);
  assert.equal(L.parseLine('0123456789abcdef0123456789abcdef two words'), null);
  assert.equal(L.parseLine(''), null);
});

test('createLoginHook: only claude-a / claude-b get BROWSER, a token names the terminal, an unknown token is dropped', () => {
  let n = 0; const got = [];
  const hook = L.createLoginHook({ cmd: 'C:\\x\\login-hook.cmd', pipe: '\\\\.\\pipe\\p', rand: () => 'tok' + String(++n).padStart(13, '0'), onUrl: (t, u) => got.push([t, u]) });
  assert.deepEqual(hook.envFor('t1', 'pwsh'), {});
  assert.deepEqual(hook.envFor('t1', 'srv-node'), {});
  const e = hook.envFor('t2', 'claude-a');
  assert.deepEqual(Object.keys(e).sort(), ['BROWSER', 'VRG_LOGIN_PIPE', 'VRG_LOGIN_TOKEN']);
  assert.equal(e.BROWSER, 'C:\\x\\login-hook.cmd');
  const e3 = hook.envFor('t3', 'claude-b');
  assert.equal(hook.receive(e.VRG_LOGIN_TOKEN + ' ' + REAL), true);
  assert.equal(hook.receive(e3.VRG_LOGIN_TOKEN + ' ' + REAL + '\r\n'), true);
  assert.equal(hook.receive('ffffffffffffffffffffffff ' + REAL), false);
  assert.deepEqual(got, [['t2', REAL], ['t3', REAL]]);
  const again = hook.envFor('t2', 'claude-a');                                // the same term id again: the old token is gone
  assert.equal(hook.receive(e.VRG_LOGIN_TOKEN + ' ' + REAL), false);
  hook.forget('t2');
  assert.equal(hook.receive(again.VRG_LOGIN_TOKEN + ' ' + REAL), false);
  assert.equal(hook.tokens(), 1);
});

// what Bun does with BROWSER: cmd.exe /d /s /c ""<hook>" "<url>""
const runHook = (url, env) => new Promise(res => {
  const c = cp.spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', '""' + HOOK + '" "' + url + '""'], { windowsVerbatimArguments: true, env: { ...process.env, ...env }, windowsHide: true });
  c.on('exit', code => res(code));
});

test('login-hook.cmd hands the URL to the pipe unchanged (& ! ^ | < > survive), with the token', { skip: process.platform !== 'win32' }, async () => {
  const pipe = '\\\\.\\pipe\\vrg-test-login-' + process.pid + '-' + Date.now();
  const got = [];
  const hook = L.createLoginHook({ net, cmd: HOOK, pipe, rand: () => 'abcdef0123456789abcdef0123456789', onUrl: (t, u) => got.push([t, u]) });
  const server = hook.listen();
  await new Promise(r => server.listening ? r() : server.once('listening', r));
  const env = hook.envFor('t7', 'claude-a');
  const odd = REAL + '&x=a!b^c|d<e>f';
  assert.equal(await runHook(odd, env), 0);
  for (let i = 0; i < 50 && !got.length; i++) await new Promise(r => setTimeout(r, 20));
  assert.deepEqual(got, [['t7', odd]]);
  hook.close();
});

test('login-hook.cmd without a listening shell: only an http(s) URL would go to the system browser', { skip: process.platform !== 'win32' }, async () => {
  const env = { VRG_LOGIN_PIPE: '\\\\.\\pipe\\vrg-test-login-none-' + process.pid, VRG_LOGIN_TOKEN: 'abcdef0123456789abcdef0123456789' };
  assert.equal(await runHook('ftp://example.invalid/x', env), 1);            // the pipe is missing and it is not http(s): nothing opens
  assert.equal(await runHook('', env), 1);
});

// ---- the controller, against a fake web host and fake timers ----
function rig(over = {}) {
  const timers = []; const events = []; const ext = []; const closed = [];
  let seq = 0;
  const web = { openLogin: over.openLogin || (() => ({ view: 'w' + (++seq) })), close: v => { closed.push(v); return {}; } };
  const t = { setTimeout: (f, ms) => { const h = { f, ms, on: true }; timers.push(h); return h; }, clearTimeout: h => { if (h) h.on = false; } };
  const run = () => { for (const h of timers.splice(0)) if (h.on) h.f(); };
  const login = L.createLogin({ web, emit: (type, d) => events.push([type, d]), openExternal: u => ext.push(u), timers: t, ...over.opts });
  return { login, events, ext, closed, run, timers };
}

test('createLogin: open → placed → callback → loaded closes the tab after a moment; nothing goes to the system browser', () => {
  const r = rig();
  assert.equal(r.login.handle('t1', REAL), 'tab');
  assert.deepEqual(r.events[0], ['login', { term: 't1', phase: 'open', view: 'w1', host: 'claude.com' }]);
  r.login.onWeb('login.placed', { view: 'w1' });
  r.login.onWeb('login.loaded', { view: 'w1' });                              // the sign-in page itself: nothing happens
  r.run();
  assert.equal(r.events.length, 1);
  r.login.onWeb('login.callback', { view: 'w1' });
  r.login.onWeb('login.loaded', { view: 'w1' });
  assert.equal(r.timers.filter(h => h.on).length, 1);
  r.run();
  assert.deepEqual(r.events[1], ['login', { term: 't1', phase: 'done', hu: L.HU.done }]);
  assert.deepEqual(r.closed, ['w1']);
  assert.deepEqual(r.ext, []);
  assert.equal(r.login.has('t1'), false);
});

test('createLogin: a tab the page never placed falls back to the system browser and says so', () => {
  const r = rig();
  r.login.handle('t1', REAL);
  r.run();
  assert.deepEqual(r.ext, [REAL]);
  assert.deepEqual(r.events[1], ['login', { term: 't1', phase: 'external', hu: L.HU.place }]);
  assert.deepEqual(r.closed, ['w1']);
});

test('createLogin: refused by the provider, a failed load, cancel, the user\'s choice, a closed terminal', () => {
  let r = rig();
  r.login.handle('t1', REAL); r.login.onWeb('login.placed', { view: 'w1' });
  r.login.onWeb('login.refused', { view: 'w1' });
  assert.deepEqual([r.ext, r.events[1][1].hu], [[REAL], L.HU.refused]);

  r = rig();
  r.login.handle('t1', REAL); r.login.onWeb('login.placed', { view: 'w1' });
  r.login.onWeb('login.failed', { view: 'w1' });
  assert.deepEqual([r.ext, r.events[1][1].phase], [[REAL], 'external']);

  r = rig();                                                                  // the callback server closed the page early: Claude has the code
  r.login.handle('t1', REAL); r.login.onWeb('login.placed', { view: 'w1' }); r.login.onWeb('login.callback', { view: 'w1' });
  r.login.onWeb('login.failed', { view: 'w1' });
  assert.deepEqual([r.ext, r.events[1][1].phase], [[], 'done']);

  r = rig();
  r.login.handle('t1', REAL); r.login.onWeb('login.placed', { view: 'w1' });
  assert.equal(r.login.cancel('t1'), true);
  assert.deepEqual([r.ext, r.events[1][1].phase, r.closed], [[], 'closed', ['w1']]);
  assert.equal(r.login.cancel('t1'), false);

  r = rig();
  r.login.handle('t1', REAL);
  assert.equal(r.login.external('t1'), true);
  assert.deepEqual([r.ext, r.events[1][1].hu], [[REAL], L.HU.user]);

  r = rig();                                                                  // the frame reloads: every tab goes, each terminal hears it
  r.login.handle('t1', REAL); r.login.handle('t2', REAL);
  assert.equal(r.login.closeAll(), 2);
  assert.deepEqual([r.closed, r.events.slice(2).map(e => [e[1].term, e[1].phase]), r.ext], [['w1', 'w2'], [['t1', 'closed'], ['t2', 'closed']], []]);

  r = rig();
  r.login.handle('t1', REAL);
  assert.equal(r.login.termExit('t1'), true);
  assert.deepEqual([r.closed, r.events.length], [['w1'], 1]);                 // the terminal is gone: no note
  r.run();
  assert.deepEqual(r.ext, []);
});

test('createLogin: another view\'s events, a second sign-in, a URL that is not a sign-in, a tab that cannot open', () => {
  let r = rig();
  r.login.handle('t1', REAL);
  r.login.onWeb('login.callback', { view: 'w9' }); r.login.onWeb('state', { view: 'w1' });
  assert.deepEqual(r.login.state(), [{ term: 't1', view: 'w1', placed: false, callback: false }]);
  r.login.handle('t1', REAL);                                                 // /login again: the first tab goes
  assert.deepEqual(r.closed, ['w1']);
  assert.deepEqual(r.login.state().map(s => s.view), ['w2']);

  r = rig();
  assert.equal(r.login.handle('t1', 'https://example.com/docs'), 'external');    // what the system browser would have done anyway
  assert.deepEqual(r.ext, ['https://example.com/docs']);
  assert.equal(r.login.handle('t1', 'file:///C:/Windows/win.ini'), 'dropped');
  assert.equal(r.login.handle('t1', 'javascript:alert(1)'), 'dropped');
  assert.equal(r.ext.length, 1);

  r = rig({ openLogin: () => ({ ok: false, err: 'limit' }) });
  assert.equal(r.login.handle('t1', REAL), 'external');
  assert.deepEqual([r.ext, r.events[0][1].hu], [[REAL], L.HU.tab]);
});

// ---- the pty: the env reaches only the terminal it names ----
test('pty extraEnv: the token is made for the term id the terminal gets', () => {
  const spawned = [];
  const spawn = (exe, args, o) => { spawned.push(o.env); return { pid: 1, onData() {}, onExit() {}, write() {}, resize() {}, kill() {} }; };
  const hook = L.createLoginHook({ cmd: 'C:\\x\\login-hook.cmd', pipe: '\\\\.\\pipe\\p', rand: (() => { let i = 0; return () => 'tok' + String(++i).padStart(13, '0'); })() });
  const pty = createPty({
    profiles: [{ id: 'pwsh', exe: 'C:\\w\\pwsh.exe' }, { id: 'claude-a', exe: 'C:\\c\\claude.exe', account: 'A' }],
    spawn, exists: () => true, env: { PATH: 'x', browser: 'old', ELECTRON_RUN_AS_NODE: '1' }, extraEnv: (id, p) => hook.envFor(id, p.id),
  });
  assert.equal(pty.open('pwsh', 'C:\\').term, 't1');
  const r = pty.open('claude-a', 'C:\\');
  assert.equal(r.term, 't2');
  assert.equal(spawned[0].BROWSER, undefined);
  assert.equal(spawned[0].browser, 'old');
  assert.equal(spawned[1].BROWSER, 'C:\\x\\login-hook.cmd');
  assert.equal(spawned[1].browser, undefined);                                // one BROWSER, whatever its case was
  assert.equal(spawned[1].ELECTRON_RUN_AS_NODE, undefined);
  const got = [];
  const h2 = L.createLoginHook({ cmd: 'c', pipe: 'p', rand: () => 'x'.repeat(16), onUrl: (t, u) => got.push(t) });
  h2.envFor(r.term, 'claude-a');
  h2.receive('x'.repeat(16) + ' ' + REAL);
  assert.deepEqual(got, ['t2']);
  assert.equal(hook.receive(spawned[1].VRG_LOGIN_TOKEN + ' ' + REAL), true);
});

// ---- web.openLogin, against the WP-17 style fakes ----
function fakeWc() {
  const wc = new EventEmitter();
  Object.assign(wc, { url: '', destroyed: false, loads: [], getURL() { return this.url; }, getTitle: () => 't', isDestroyed() { return this.destroyed; },
    setWindowOpenHandler(f) { this.openHandler = f; }, loadURL(u) { this.loads.push(u); this.url = u; return Promise.resolve(); },
    isLoading: () => false, isCurrentlyAudible: () => false, canGoBack: () => false, canGoForward: () => false });
  return wc;
}
function webRig() {
  const sessions = {}, destroyed = [], bounds = [], events = [], told = [];
  let seq = 0;
  const viewsFake = {
    createWeb({ partition, id }) { id = id || 'w' + (++seq); return { id, view: { webContents: fakeWc(), partition } }; },
    destroy(id) { destroyed.push(id); return true; }, setBounds(id, r) { bounds.push([id, r]); return true; },
  };
  const getSession = p => sessions[p] || (sessions[p] = Object.assign(new EventEmitter(), {
    getUserAgent: () => 'Mozilla/5.0 Chrome/1.0 Electron/2.0', setUserAgent(u) { this.ua = u; },
    setPermissionRequestHandler(f) { this.onPerm = f; }, setPermissionCheckHandler(f) { this.onCheck = f; }, setDevicePermissionHandler(f) { this.onDevice = f; },
    clearStorageData() { this.cleared = true; return Promise.resolve(); },
  }));
  const host = createWebHost({ getViews: () => viewsFake, getSession, settings: { get: () => ({}), set: v => v }, emit: (t, d) => events.push([t, d]), now: () => 0, downloadsDir: () => null, tmpDir: '' });
  host.on((t, d) => told.push([t, d]));
  return { host, sessions, destroyed, bounds, events, told };
}

test('web.openLogin: its own in-memory partition, no page events, no permissions, its guard; placed and callback are told in-process', () => {
  const w = webRig();
  assert.equal(w.host.openLogin({ url: REAL, port: 0 }).ok, false);
  assert.equal(w.host.openLogin({ url: 'file:///C:/x', port: 57112 }).ok, false);
  const { view } = w.host.openLogin({ url: REAL, port: 57112 });
  assert.equal(view, 'w1');
  const wc = w.host.webContents(view);
  assert.deepEqual(wc.loads, [REAL]);
  const ses = w.sessions['vrg-login-1'];
  assert.ok(ses, 'partition vrg-login-1');
  assert.equal(ses.ua, 'Mozilla/5.0 Chrome/1.0');
  let allowed = null; ses.onPerm(wc, 'media', v => { allowed = v; }); assert.equal(allowed, false);
  assert.equal(ses.onCheck(wc, 'clipboard-sanitized-write', 'https://claude.ai'), false);
  assert.deepEqual(w.events, [], 'the page never hears of it (the Böngésző pane would adopt it)');
  assert.deepEqual(w.host.list(), []);
  assert.equal(w.host.isLogin(view), true);
  // the page cannot steer it
  assert.equal(w.host.go(view, 'https://example.com').ok, false);
  assert.equal(w.host.nav(view, 'reload').ok, false);
  assert.equal(w.host.external(view, () => {}).ok, false);
  assert.equal(w.host.devtools(view).ok, false);
  // the guard
  const nav = u => { let stopped = false; wc.emit('will-navigate', { preventDefault() { stopped = true; } }, u); return !stopped; };
  assert.equal(nav('https://accounts.google.com/o/oauth2/auth'), true);
  assert.equal(nav('http://example.com/'), false);
  assert.equal(nav('http://localhost:9999/callback'), false);
  assert.equal(nav('file:///C:/x'), false);
  assert.equal(w.told.filter(([t]) => t === 'login.callback').length, 0);
  assert.equal(nav('http://localhost:57112/callback?code=c&state=s'), true);
  assert.deepEqual(w.told.filter(([t]) => t === 'login.callback'), [['login.callback', { view }]]);
  wc.emit('did-start-navigation', {}, 'https://accounts.google.com/v3/signin/rejected', false, true);
  assert.ok(w.told.some(([t]) => t === 'login.refused'));
  // a pop-up stays in this tab, never a new one
  assert.deepEqual(wc.openHandler({ url: 'https://appleid.apple.com/auth' }), { action: 'deny' });
  assert.equal(wc.loads.at(-1), 'https://appleid.apple.com/auth');
  assert.deepEqual(wc.openHandler({ url: 'http://example.com/' }), { action: 'deny' });
  assert.equal(wc.loads.at(-1), 'https://appleid.apple.com/auth');
  assert.deepEqual(w.host.list(), []);
  // placed, never swept, closed with its storage
  assert.equal(w.host.bounds(view, { x: 1, y: 2, w: 300, h: 200 }), true);
  assert.deepEqual(w.told.filter(([t]) => t === 'login.placed'), [['login.placed', { view }]]);
  w.host.bounds(view, { x: 0, y: 0, w: 0, h: 0 });
  assert.equal(w.host.sweep(), 0);
  w.host.close(view);
  assert.deepEqual(w.destroyed, [view]);
  assert.equal(ses.cleared, true);
  // account A and B never share: the next sign-in has its own partition
  w.host.openLogin({ url: REAL, port: 57112 });
  assert.ok(w.sessions['vrg-login-2']);
});
