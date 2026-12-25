// fake-claude-live.js — a Claude Code stand-in that stays up (VRG_CLAUDE_BIN, shell/selftest/open-claude.js): after 800 ms it prints
// its argv and folder, then echoes what is typed, until it is killed, stdin ends, or 30 s pass (never an orphan).
// Sign-in mode (Atelier A1 step 0, shell/selftest/login.js): with FAKE_CLAUDE_LOGIN=<http://127.0.0.1:port origin> it signs in the way
// Claude Code 2.1.332 does: a loopback callback server, the line "Opening browser to sign in…" with the URL, and  %BROWSER% "<url>"  run
// through cmd like Bun runs it. A GET /callback?code=… answers 302 to <origin>/success and prints "Login successful."; typing /login
// signs in again. The callback is on 127.0.0.1 only (never all interfaces).
'use strict';
const http = require('http'), cp = require('child_process');
const argv = process.argv.slice(2);
const ORIGIN = /^http:\/\/127\.0\.0\.1:\d{2,5}$/.test(process.env.FAKE_CLAUDE_LOGIN || '') ? process.env.FAKE_CLAUDE_LOGIN : '';
const out = s => process.stdout.write(s + '\r\n');
let cb = null;

function login() {
  if (cb) { try { cb.close(); } catch (e) {} }
  cb = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1');
    if (u.pathname !== '/callback' || !u.searchParams.get('code')) { res.writeHead(404); res.end(); return; }
    res.writeHead(302, { Location: ORIGIN + '/success' });
    res.end();
    out('Login successful. (code ' + u.searchParams.get('code') + ')');
  });
  cb.listen(0, '127.0.0.1', () => {
    const redirect = 'http://127.0.0.1:' + cb.address().port + '/callback';
    const url = ORIGIN + '/oauth/authorize?code=true&client_id=fake&response_type=code&redirect_uri=' + encodeURIComponent(redirect) + '&state=s1';
    out('Opening browser to sign in…');
    out('If the browser didn\'t open, visit: ' + url);
    const b = process.env.BROWSER;
    if (!b) { out('NO BROWSER'); return; }
    cp.spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', '""' + b + '" "' + url + '""'], { windowsVerbatimArguments: true, stdio: 'ignore', windowsHide: true })
      .on('exit', code => out('BROWSER exit ' + code));
  });
}

setTimeout(() => {
  out('FAKE_CLAUDE_LIVE ' + argv.join('|'));
  out('CWD=' + process.cwd());
  if (ORIGIN) login();
}, 800);
process.stdin.on('data', d => {
  const s = String(d);
  process.stdout.write('ECHO ' + s.replace(/[\r\n]+/g, ' ') + '\r\n');
  if (ORIGIN && /\/login/.test(s)) login();
});
process.stdin.on('end', () => process.exit(0));
setTimeout(() => process.exit(0), Number(process.env.FAKE_CLAUDE_TTL) > 0 ? Number(process.env.FAKE_CLAUDE_TTL) : 30000);
