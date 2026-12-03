// Repro for OBS-inventory-02: one malformed URL kills Inventory/build/serve.js.
// Starts the server on a throwaway port, sends GET /% , then checks whether the
// process is still alive. Exit 0 = server survived (fixed), 1 = server died (bug).
// Usage (from the repo root): node docs/night-review/observer/tools/inventory-serve-crash.js
'use strict';
const { spawn } = require('child_process');
const http = require('http');
const path = require('path');

const repo = path.resolve(__dirname, '..', '..', '..', '..');
const port = 18000 + Math.floor(Math.random() * 1000);
const child = spawn(process.execPath, [path.join(repo, 'Inventory', 'build', 'serve.js')], {
  env: Object.assign({}, process.env, { PORT: String(port) }), stdio: ['ignore', 'pipe', 'pipe']
});
let stderr = '';
child.stderr.on('data', d => { stderr += d; });
let exited = null;
child.on('exit', code => { exited = code; });

function get(p) {
  return new Promise(resolve => {
    const req = http.get({ host: '127.0.0.1', port, path: p }, res => { res.resume(); resolve(res.statusCode); });
    req.on('error', e => resolve('ERR ' + e.code));
    req.setTimeout(2000, () => { req.destroy(); resolve('TIMEOUT'); });
  });
}

child.stdout.once('data', async () => {
  const before = await get('/');
  const bad = await get('/%');
  await new Promise(r => setTimeout(r, 300));
  const after = exited === null ? await get('/') : 'server gone';
  console.log('GET /   ->', before);
  console.log('GET /%  ->', bad);
  console.log('GET /   ->', after, exited === null ? '' : '(exit code ' + exited + ')');
  if (stderr) console.log('stderr:', stderr.split('\n').slice(0, 3).join(' | '));
  if (exited === null) child.kill();
  process.exit(exited === null && after === 200 ? 0 : 1);
});
setTimeout(() => { console.log('server did not start'); child.kill(); process.exit(2); }, 8000);
