// git-credential.test.js — K-4: git-credential-kulcstarto.
//   protocol: parse / format as git-credential(1) has it
//   tokens:   the 14-day warning, repo matching, the picker order
//   helper:   PIN, three tries, manual behaviour, expired never offered, fail closed
//   end to end: real git pushes to a local smart-HTTP server (git http-backend) that accepts only the chosen
//               token; afterwards the temp dir, the user-profile fixture and both repos are scanned for the token.
// Every token, PIN and account is invented.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const cp = require('child_process');
const P = require('../git-credential/protocol');
const T = require('../keyring/tokens');
const { run, expiryUtc } = require('../git-credential/helper');
const { FakeVault } = require('../git-credential/vault');
const { ScriptedPrompter } = require('../git-credential/prompter');
const model = require('../keyring/model');

const HELPER = path.join(__dirname, '..', 'git-credential', 'git-credential-kulcstarto.js');
const NOW = new Date('2026-12-02T09:00:00Z');
const STICK_PIN = '4821';

test('protocol: parse and format', () => {
  const req = P.parse('protocol=https\r\nhost=github.com\npath=fixture-org/app.git\ncapability[]=authtype\ncapability[]=state\nwwwauth[]=Basic realm="x"\n\nignored=after-blank\n');
  assert.deepEqual(req, { protocol: 'https', host: 'github.com', path: 'fixture-org/app.git', capability: ['authtype', 'state'], wwwauth: ['Basic realm="x"'] });
  assert.deepEqual(P.parse('capability[]=a\ncapability[]=\ncapability[]=b\n').capability, ['b']);   // empty value clears
  assert.deepEqual(P.parse('junk\n=novalue\nhost=a=b\n'), { host: 'a=b' });
  assert.equal(P.format({ username: 'u', password: 'p', skip: undefined, capability: ['x', 'y'] }), 'username=u\npassword=p\ncapability[]=x\ncapability[]=y\n');
  assert.throws(() => P.format({ password: 'a\nhost=evil' }), /newline or NUL/);
  assert.throws(() => P.format({ password: 'a\0' }), /newline or NUL/);
  assert.throws(() => P.format({ 'bad key': 'x' }), /bad credential key/);
});

test('tokens: expiry status around the 14-day line, repo matching, order', () => {
  const at = n => new Date(NOW.getTime() + n * 86400000).toISOString().slice(0, 10);
  assert.equal(T.expiryStatus(at(-1), NOW), 'expired');
  assert.equal(T.expiryStatus(at(0), NOW), 'warn');
  assert.equal(T.expiryStatus(at(14), NOW), 'warn');
  assert.equal(T.expiryStatus(at(15), NOW), 'ok');
  assert.equal(T.expiryStatus('', NOW), 'none');
  assert.equal(T.expiryStatus('2026-13-45x', NOW), 'none');
  assert.equal(T.daysLeft(at(5), NOW), 5);
  assert.equal(T.repoFromPath('Fixture-Org/App.git'), 'fixture-org/app');
  assert.equal(T.repoFromPath('fixture-org/app.git/info/lfs'), 'fixture-org/app');
  assert.equal(T.repoFromPath('onlyone'), null);
  assert.equal(T.coversRepo(['fixture-org/*'], 'fixture-org/app'), true);
  assert.equal(T.coversRepo(['fixture-org/*'], 'fixture-orgx/app'), false);
  assert.equal(T.coversRepo(['other/app'], 'fixture-org/app'), false);
  assert.equal(T.coversRepo([], 'fixture-org/app'), true);
  const toks = [
    { id: 'a', name: 'all', host: 'github.com', repos: ['*'], expires: at(60) },
    { id: 'b', name: 'exact', host: 'github.com', repos: ['fixture-org/app'], expires: at(3) },
    { id: 'c', name: 'old', host: 'github.com', repos: ['*'], expires: at(-2) },
    { id: 'd', name: 'elsewhere', host: 'gitlab.example', repos: ['*'], expires: at(60) },
    { id: 'e', name: 'other-user', host: 'github.com', username: 'someone', repos: ['*'], expires: at(90) },
    { id: 'f', name: 'longer', host: 'github.com', repos: ['*'], expires: at(200) }
  ];
  const c = T.candidates(toks, { host: 'GitHub.com', path: 'fixture-org/app.git', username: 'fixture-octo' }, NOW);
  assert.deepEqual(c.offer.map(x => x.name), ['exact', 'longer', 'all']);   // exact first, then latest expiry
  assert.deepEqual(c.expired.map(x => x.name), ['old']);
  assert.equal(c.offer[0].status, 'warn');
  assert.deepEqual(T.parseRepos(' a/b, c/*;d/e  f/g '), ['a/b', 'c/*', 'd/e', 'f/g']);
});

async function fixtureVault(host, at) {
  return {
    stickPinHash: await model.hashPin(STICK_PIN),
    tokens: [
      { id: 't1', name: 'deploy-app', host, username: 'fixture-octo', repos: ['fixture-org/app'], expires: at(5), behaviour: 'pin', secret: 'github_pat_FIXTURE_deployapp_0001' },
      { id: 't2', name: 'all-repos', host, username: 'fixture-octo', repos: ['*'], expires: at(60), behaviour: 'pin', secret: 'github_pat_FIXTURE_allrepos_0002' },
      { id: 't3', name: 'old', host, username: 'fixture-octo', repos: ['*'], expires: at(-3), behaviour: 'pin', secret: 'github_pat_FIXTURE_old_0003' },
      { id: 't4', name: 'elsewhere', host: 'gitlab.example', repos: ['*'], expires: at(60), behaviour: 'auto', secret: 'glpat_FIXTURE_0004' },
      { id: 't5', name: 'own-pin', host: 'own.example', repos: [], expires: at(30), behaviour: 'pin', secret: 'github_pat_FIXTURE_own_0005', pinHash: await model.hashPin('1357') },
      { id: 't6', name: 'manual-one', host: 'manual.example', repos: [], expires: at(30), behaviour: 'manual', secret: 'github_pat_FIXTURE_manual_0006' }
    ]
  };
}
const atNow = n => new Date(NOW.getTime() + n * 86400000).toISOString().slice(0, 10);

test('helper: picker, PIN, three tries, expiry warnings, fail closed', async () => {
  const fx = await fixtureVault('github.com', atNow);
  const go = async (input, answers, extra) => {
    const prompter = new ScriptedPrompter(answers);
    const r = await run('get', input, Object.assign({ vault: new FakeVault(fx), prompter, now: NOW, env: {} }, extra));
    return Object.assign(r, { attrs: P.parse(r.stdout), shown: prompter.shown });
  };
  const q = 'protocol=https\nhost=github.com\npath=fixture-org/app.git\n\n';

  let r = await go(q, ['1', STICK_PIN]);
  assert.equal(r.attrs.password, 'github_pat_FIXTURE_deployapp_0001');
  assert.equal(r.attrs.username, 'fixture-octo');
  assert.equal(r.attrs.password_expiry_utc, expiryUtc(atNow(5)));
  assert.match(r.shown.join('\n'), /1\) deploy-app .*EXPIRES SOON/);
  assert.match(r.shown.join('\n'), /2\) all-repos/);
  assert.doesNotMatch(r.shown.join('\n'), /\) old/);                                   // expired: never offered
  assert.ok(r.stderr.some(l => /"old" expired/.test(l)));
  assert.ok(r.stderr.some(l => /expires in 5 days/.test(l)));
  assert.ok(r.stderr.concat(r.shown).every(l => /^[\x20-\x7e]*$/.test(l)), 'console text is ASCII');

  r = await go(q, ['2', '0000', STICK_PIN]);                                         // one wrong PIN, then right
  assert.equal(r.attrs.password, 'github_pat_FIXTURE_allrepos_0002');
  assert.ok(r.stderr.includes('Kulcstarto: wrong PIN.'));

  r = await go(q, ['1', '0000', '1111', '2222', STICK_PIN]);                         // three wrong: locked
  assert.equal(r.stdout, '');
  assert.ok(r.stderr.some(l => /locked/.test(l)));

  r = await go(q, ['q']);                                                             // declined
  assert.equal(r.stdout, '');
  r = await go(q, ['1', 'q']);                                                        // PIN prompt left empty
  assert.equal(r.stdout, '');

  r = await go('protocol=https\nhost=github.com\n\n', ['', STICK_PIN]);              // no path: Enter = 1
  assert.equal(r.attrs.password, 'github_pat_FIXTURE_allrepos_0002');                // latest expiry first without a repo

  r = await go('protocol=https\nhost=gitlab.example\n\n', []);                       // one auto token: no prompt
  assert.equal(r.attrs.password, 'glpat_FIXTURE_0004');
  assert.deepEqual(r.shown, []);

  r = await go('protocol=https\nhost=own.example\n\n', [STICK_PIN, '1357']);         // its own PIN, not the stick's
  assert.equal(r.attrs.password, 'github_pat_FIXTURE_own_0005');
  assert.ok(r.stderr.includes('Kulcstarto: wrong PIN.'));

  r = await go('protocol=https\nhost=manual.example\n\n', ['1']);                    // manual: asked even alone
  assert.equal(r.attrs.password, 'github_pat_FIXTURE_manual_0006');
  assert.match(r.shown.join('\n'), /1\) manual-one/);

  for (const input of ['protocol=http\nhost=github.com\n\n', 'protocol=https\nhost=nowhere.example\n\n', 'protocol=https\n\n']) {
    r = await go(input, ['1', STICK_PIN]);
    assert.equal(r.stdout, '', input);
  }
  r = await go(q, ['1', STICK_PIN], { env: { GIT_TERMINAL_PROMPT: '0' } });
  assert.equal(r.stdout, '');

  assert.equal((await run('store', 'protocol=https\nhost=github.com\npassword=x\n\n', {})).stdout, '');
  const er = await run('erase', 'protocol=https\nhost=github.com\n\n', {});
  assert.equal(er.stdout, ''); assert.match(er.stderr[0], /refused the token.*nothing was deleted/);
  assert.equal((await run('list', '', {})).code, 2);
});

// ---- end to end with real git ---------------------------------------------------------------------------

function gitServer(root, port, acceptUser, acceptToken) {
  const want = 'Basic ' + Buffer.from(acceptUser + ':' + acceptToken).toString('base64');
  const seen = [];
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1');
    seen.push(req.method + ' ' + u.pathname);
    if (req.headers.authorization !== want) {
      res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="fixture"' }); res.end(); return;
    }
    const child = cp.spawn('git', ['http-backend'], { env: {
      PATH: process.env.PATH, GIT_PROJECT_ROOT: root, GIT_HTTP_EXPORT_ALL: '1', REMOTE_USER: acceptUser, REMOTE_ADDR: '127.0.0.1',
      REQUEST_METHOD: req.method, PATH_INFO: u.pathname, QUERY_STRING: u.search.slice(1),
      CONTENT_TYPE: req.headers['content-type'] || '', HTTP_CONTENT_ENCODING: req.headers['content-encoding'] || '',
      GIT_CONFIG_NOSYSTEM: '1', HOME: root } });
    req.pipe(child.stdin);
    const chunks = [];
    child.stdout.on('data', c => chunks.push(c));
    child.on('close', () => {
      const buf = Buffer.concat(chunks);
      const split = buf.indexOf('\r\n\r\n');
      const head = buf.subarray(0, split).toString('latin1').split('\r\n');
      let status = 200; const headers = {};
      for (const h of head) { const i = h.indexOf(':'); const k = h.slice(0, i).trim(), v = h.slice(i + 1).trim(); if (/^status$/i.test(k)) status = parseInt(v, 10); else if (k) headers[k] = v; }
      res.writeHead(status, headers); res.end(buf.subarray(split + 4));
    });
  });
  return new Promise(r => srv.listen(port, '127.0.0.1', () => r({ srv, seen })));
}

// Every regular file under dir whose bytes contain one of the needles (utf8, utf16le, and base64 of user:token).
function scan(dir, needles) {
  const hits = [];
  const forms = needles.flatMap(n => [Buffer.from(n), Buffer.from(n, 'utf16le'), Buffer.from(Buffer.from('fixture-octo:' + n).toString('base64'))]);
  const walk = d => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.isFile()) { const b = fs.readFileSync(p); if (forms.some(f => b.includes(f))) hits.push(p); }
    }
  };
  walk(dir);
  return hits;
}

const hasHttpBackend = (() => { try { return fs.existsSync(path.join(cp.execFileSync('git', ['--exec-path'], { encoding: 'utf8' }).trim(), 'git-http-backend')); } catch (e) { return false; } })();

test('end to end: git pushes with the chosen token; no token left in any file', { skip: hasHttpBackend ? false : 'git http-backend not available', timeout: 60000 }, async () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'kulcs-git-'));
  const dirs = { tmp: path.join(base, 'tmp'), profile: path.join(base, 'profile'), fixtures: path.join(base, 'fixtures'), server: path.join(base, 'server'), work: path.join(base, 'work') };
  for (const d of Object.values(dirs)) fs.mkdirSync(d, { recursive: true });
  const port = 18861, host = '127.0.0.1:' + port;
  const fx = await fixtureVault(host, n => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10));
  const vaultFile = path.join(dirs.fixtures, 'vault.json');                        // outside every scanned folder
  fs.writeFileSync(vaultFile, JSON.stringify(fx));
  const secrets = fx.tokens.map(t => t.secret);

  cp.execFileSync('git', ['init', '-q', '--bare', path.join(dirs.server, 'fixture-org', 'app.git')]);
  const { srv, seen } = await gitServer(dirs.server, port, 'fixture-octo', fx.tokens[0].secret);
  const env = {
    PATH: process.env.PATH, HOME: dirs.profile, USERPROFILE: dirs.profile, APPDATA: path.join(dirs.profile, 'AppData', 'Roaming'),
    LOCALAPPDATA: path.join(dirs.profile, 'AppData', 'Local'), XDG_CONFIG_HOME: path.join(dirs.profile, '.config'),
    TMPDIR: dirs.tmp, TMP: dirs.tmp, TEMP: dirs.tmp, GIT_CONFIG_NOSYSTEM: '1',
    KULCSTARTO_TEST: '1', KULCSTARTO_VAULT_DRIVER: 'fake', KULCSTARTO_FAKE_VAULT: vaultFile
  };
  // Async: the git server runs in this process, so a blocking spawnSync would deadlock it.
  const git = (args, answers, opts) => new Promise(resolve => {
    const o = Object.assign({ cwd: dirs.work, env: Object.assign({}, env, { KULCSTARTO_TEST_ANSWERS: answers }) }, opts);
    const c = cp.spawn('git', args, o); let stdout = '', stderr = '';
    c.stdout.on('data', d => { stdout += d; }); c.stderr.on('data', d => { stderr += d; });
    c.on('close', status => resolve({ status, stdout, stderr }));
  });
  try {
    const cfg = (k, v) => cp.execFileSync('git', ['config', '--global', k, v], { env });
    cfg('user.name', 'Fixture Person'); cfg('user.email', 'fixture@example.invalid'); cfg('init.defaultBranch', 'main');
    cfg('credential.http://' + host + '.helper', '!"' + process.execPath + '" "' + HELPER + '"');
    cfg('credential.http://' + host + '.useHttpPath', 'true');
    await git(['init', '-q', '.'], '');
    fs.writeFileSync(path.join(dirs.work, 'a.txt'), 'fixture\n');
    await git(['add', '.'], ''); await git(['commit', '-qm', 'fixture'], '');
    await git(['remote', 'add', 'origin', 'http://' + host + '/fixture-org/app.git'], '');

    // Plain http: refused (tokens only travel over https). The push fails without any token sent.
    let r = await git(['push', '-q', 'origin', 'main'], '1|' + STICK_PIN, { env: Object.assign({}, env, { KULCSTARTO_TEST_ANSWERS: '1|' + STICK_PIN, GIT_TERMINAL_PROMPT: '0' }) });
    assert.notEqual(r.status, 0);
    assert.equal(seen.filter(s => s.startsWith('GET')).length >= 1, true);

    // For the round trip the helper must see https: the fixture server cannot do TLS without a certificate, so a
    // tiny shim in front of the helper rewrites protocol=http to https for this one host (test-only, kept in the
    // fixtures dir). The helper's own https rule stays tested above and in the unit test.
    const shim = path.join(dirs.fixtures, 'shim.js');
    fs.writeFileSync(shim, [
      "const cp = require('child_process');",
      "let s = ''; process.stdin.on('data', d => s += d); process.stdin.on('end', () => {",
      "  s = s.replace(/^protocol=http$/m, 'protocol=https');",
      "  const r = cp.spawnSync(process.execPath, [" + JSON.stringify(HELPER) + ", process.argv[2]], { input: s, stdio: ['pipe', 'pipe', 'inherit'] });",
      "  process.stdout.write(r.stdout); });"
    ].join('\n'));
    cp.execFileSync('git', ['config', '--global', '--replace-all', 'credential.http://' + host + '.helper', '!"' + process.execPath + '" "' + shim + '"'], { env });

    // The wrong token (2 = all-repos): the server refuses, git calls erase, the push fails.
    r = await git(['push', '-q', 'origin', 'main'], '2|' + STICK_PIN);
    assert.notEqual(r.status, 0, r.stderr);
    assert.match(r.stderr, /refused the token/);

    // The right one (1 = deploy-app, exact repo match, 5 days left): pushed.
    r = await git(['push', '-q', 'origin', 'main'], '1|' + STICK_PIN);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, /expires in 5 days/);
    assert.equal(cp.execFileSync('git', ['--git-dir', path.join(dirs.server, 'fixture-org', 'app.git'), 'log', '--format=%s', 'main'], { encoding: 'utf8' }).trim(), 'fixture');

    // A wrong PIN three times: nothing reaches git.
    r = await git(['push', '-q', 'origin', 'main:other'], '1|0000|1111|2222');
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /locked/);

    // The scan: temp dir, the user-profile fixture, the work repo, the server repo. No token in any form.
    for (const d of [dirs.tmp, dirs.profile, dirs.work, dirs.server]) assert.deepEqual(scan(d, secrets), [], 'token found under ' + d);
    assert.equal(fs.readdirSync(dirs.tmp).length, 0, 'the helper left files in the temp dir');
    // The scanner itself works: it finds the token in the fixture it was given.
    assert.deepEqual(scan(dirs.fixtures, secrets), [vaultFile]);
  } finally {
    srv.close();
    fs.rmSync(base, { recursive: true, force: true });
  }
});
