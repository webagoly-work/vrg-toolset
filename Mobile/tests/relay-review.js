#!/usr/bin/env node
// Mobile/tests/relay-review.js — Átnézés over a real relay (MULTI-LEVEL-CONTROL VZ-03, WP M74; relay-review.js).
// An untrusted phone is refused; a paired phone lists the pushed items (client items held), reads a body, answers a decision
// (held for the PC), is refused on a stale sha and on a reused nonce, browses and requests from an allow-listed root, and hears a
// new item pushed while it is connected. The module's own refusals are in tools/control/test/run.js.
//
//   node Mobile/tests/relay-review.js
const path = require('path'), fs = require('fs'), os = require('os'), http = require('http'), crypto = require('crypto');
const { spawn } = require('child_process');
const REPO = path.resolve(__dirname, '..', '..');
const TOOLS = path.join(REPO, 'Planner/projects/varler-planner/tools');
const WS = require(path.join(REPO, 'Planner/projects/varler-planner/node_modules/ws'));
const push = require(path.join(REPO, 'tools/review/push.js'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'vrg-rreview-'));
const DIR = path.join(TMP, 'review');

function get(port, p) {
  return new Promise((res, rej) => {
    const req = http.request({ host: '127.0.0.1', port, path: p }, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => res({ status: r.statusCode, body: b })); });
    req.on('error', rej); req.end();
  });
}
function phone(port) {
  const ws = new WS(`ws://127.0.0.1:${port}`);
  const got = []; let seq = 0;
  ws.on('message', d => { try { got.push(JSON.parse(d.toString())); } catch (e) { } });
  const send = (type, payload, to) => ws.send(JSON.stringify(Object.assign({ v: 1, from: 'phone', seq: ++seq, t: Date.now(), type, payload }, to ? { to } : {})));
  const wait = async (type, n, ms) => {
    for (let i = 0; i < (ms || 4000) / 50; i++) { const m = got.filter(x => x.type === type); if (m.length >= (n || 1)) return m[m.length - 1]; await sleep(50); }
    return null;
  };
  const c = { ws, got, send, wait };
  c.ready = new Promise(r => ws.on('open', r)).then(async () => { send('hello', { role: 'phone', app: 'vrg-mobile', caps: ['review'] }); c.welcome = await wait('welcome'); return c; });
  return c;
}
async function pairPhone(port) {
  const a = await phone(port).ready;
  const code = /&c=([0-9a-f]{32})/.exec(JSON.parse((await get(port, '/pair/code.json')).body).link)[1];
  const key = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  a.send('pair', { code, device: 'Teszt telefon', pub: key.publicKey.export({ format: 'der', type: 'spki' }).toString('base64') }, 'relay');
  return { a, paired: await a.wait('paired') };
}
function relay(port, env) {
  const r = spawn(process.execPath, [path.join(TOOLS, 'phone-relay-server.js'), String(port)], {
    stdio: ['ignore', 'pipe', 'pipe'],
    env: Object.assign({}, process.env, { RELAY_PAIRED_FILE: path.join(TMP, `paired-${port}.json`), RELAY_OPEN_DRY: '1', RELAY_PORTS: '', RELAY_CLAUDE: '', RELAY_FILES: '',
      RELAY_MEZO: '', RELAY_BOARD_DIR: path.join(TMP, `board-${port}`), VRG_REVIEW_DIR: path.join(TMP, 'review') }, env),
  });
  r.log = ''; r.stdout.on('data', d => r.log += d); r.stderr.on('data', d => r.log += d);
  return r;
}

let fails = 0, count = 0;
const ok = (c, m) => { count++; console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fails++; };
const nonce = () => crypto.randomBytes(12).toString('hex');

(async () => {
  const src = path.join(TMP, 'src'); fs.mkdirSync(path.join(src, 'jobs', 'x'), { recursive: true });
  fs.writeFileSync(path.join(src, '99-MORNING.md'), '# Reggeli összefoglaló\n\nKész.\n');
  fs.writeFileSync(path.join(src, 'jobs', 'x', 'ugyfel.md'), '# Ügyfél\n');
  const p = push.pushAll([path.join(src, '99-MORNING.md'), path.join(REPO, 'docs/control/DECISIONS.md'), path.join(src, 'jobs', 'x', 'ugyfel.md')], { dir: DIR });
  ok(p.ok, 'three items pushed (one client)');
  const decId = p.results[1].id;

  const r = relay(47388, {});
  await sleep(900);
  const u = await phone(47388).ready;
  u.send('review.list', {}, 'relay');
  const ul = await u.wait('review');
  ok(ul && ul.payload.ok === false && ul.payload.trusted === false && !ul.payload.items, 'an untrusted phone is refused');
  u.ws.close();

  const { a: ph, paired } = await pairPhone(47388);
  ok(paired && paired.payload.ok, 'the phone pairs');
  ph.send('review.list', {}, 'relay');
  const L = await ph.wait('review');
  const items = L && L.payload.items || [];
  ok(L && L.payload.ok && items.length === 2 && !items.some(i => /ugyfel/.test(i.id)), 'list: the two internal items; the client one is held');
  ok(L.payload.roots.map(x => x.id).join(',') === 'go,docs,night', 'list carries the roots');
  const it = items.find(i => i.id === decId);
  ok(it && it.decisions.length === 9 && it.kind === 'decision', 'the decision item with its nine rows');
  ph.send('review.body', { id: decId }, 'relay');
  const B = await ph.wait('review.body');
  ok(B && B.payload.ok && B.payload.sha256 === it.sha256 && B.payload.md.includes('CTL-Q1'), 'body: the .md and its sha');
  ph.send('review.answer', { item: decId, itemSha: '0'.repeat(64), decision: 'CTL-Q6', option: 'A', note: '', nonce: nonce() }, 'relay');
  const a0 = await ph.wait('review.answered');
  ok(a0 && a0.payload.ok === false && a0.payload.code === 409, 'an answer to another text is refused');
  const n1 = nonce();
  ph.send('review.answer', { item: decId, itemSha: it.sha256, decision: 'CTL-Q6', option: 'A', note: 'Jó így.', nonce: n1 }, 'relay');
  const a1 = await ph.wait('review.answered', 2);
  ok(a1 && a1.payload.ok && a1.payload.state === 'held', 'the answer: written, held for the PC');
  const file = path.join(DIR, 'answers', decId + '-1.json');
  ok(fs.existsSync(file) && JSON.parse(fs.readFileSync(file, 'utf8')).device === 'Teszt telefon', 'the answer file names the paired device');
  ph.send('review.answer', { item: decId, itemSha: it.sha256, decision: 'CTL-Q6', option: 'B', note: '', nonce: n1 }, 'relay');
  const a2 = await ph.wait('review.answered', 3);
  ok(a2 && a2.payload.ok === false && a2.payload.code === 409, 'the same nonce again is refused');
  ph.send('review.browse', { root: 'go', rel: '' }, 'relay');
  const br = await ph.wait('review.browse');
  ok(br && br.payload.ok && br.payload.files.some(f => f.name === 'GO-MAIN.md'), 'browse the GO root: GO-MAIN.md is there');
  ph.send('review.request', { root: 'docs', rel: '../CLAUDE.md' }, 'relay');
  const rq0 = await ph.wait('review.requested');
  ok(rq0 && rq0.payload.ok === false, 'a request out of the root is refused');
  ph.send('review.request', { root: 'go', rel: 'GO-MAIN.md' }, 'relay');
  const rq = await ph.wait('review.requested', 2);
  ok(rq && rq.payload.ok && /go-main/.test(rq.payload.id), 'request GO-MAIN.md: it becomes an item');
  const heard = await ph.wait('review', 2, 8000);
  ok(heard && heard.payload.id === rq.payload.id && heard.payload.title, 'the new item is announced to the phone (type review)');
  ph.send('review.seen', { id: decId }, 'relay');
  ok((await ph.wait('review.seen')).payload.ok, 'seen');
  ok(JSON.parse((await get(47388, '/whoami')).body).review === true, '/whoami says review is on');
  ph.ws.close(); r.kill();
  await sleep(300);
  try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) { /* a file still open */ }
  console.log(fails ? `\n${fails} of ${count} FAILED` : `\nall ok (${count})`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
