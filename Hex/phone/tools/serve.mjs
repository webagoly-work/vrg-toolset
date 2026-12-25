// serve.mjs: build/www in a plain browser, laid out as the app serves it: http://shell.localhost:8141/, each feature on its own host.
//   node Hex/phone/tools/serve.mjs [port]          Chrome and Firefox send every *.localhost name to this computer.
// The Android side answers by the same table (android/…/Www.java); test/www.test.mjs compares the two.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PHONE } from './build.mjs';

const TYPES = { html: 'text/html', mjs: 'text/javascript', js: 'text/javascript', css: 'text/css', json: 'application/json', txt: 'text/plain', svg: 'image/svg+xml', png: 'image/png',
  jpg: 'image/jpeg', webp: 'image/webp', woff2: 'font/woff2', wasm: 'application/wasm' };

// host label ('shell' or a feature) + path → the file in build/www, or null
export function place(label, rel) {
  if (!/^[a-z][a-z0-9-]*$/.test(label) || !/^[A-Za-z0-9_][A-Za-z0-9_.-]*(\/[A-Za-z0-9_][A-Za-z0-9_.-]*)*$/.test(rel) || !TYPES[rel.split('.').pop()]) return null;
  if (label === 'shell') return 'shell/' + rel;
  if (rel.startsWith('ground/matter/core/')) return 'shell/' + rel;
  if (rel.startsWith('_hex/design/')) return 'shell/' + rel.slice(5);
  if (rel.startsWith('_hex/')) return 'shell/ui/client/' + rel.slice(5);
  return 'features/' + label + '/' + rel;
}
export const typeOf = rel => TYPES[rel.split('.').pop()] || null;

export function serve({ root = path.join(PHONE, 'build', 'www'), port = 0 } = {}) {
  const policy = JSON.parse(fs.readFileSync(path.join(root, 'shell', 'policy.json'), 'utf8'));
  const server = http.createServer((q, a) => {
    const host = String(q.headers.host), label = host.split('.')[0], rel = q.url.split('?')[0].slice(1) || 'index.html';
    const file = /^[a-z0-9-]+\.localhost:\d+$/.test(host) && q.method === 'GET' ? place(label, rel) : null;
    let body = null;
    try { if (file) body = fs.readFileSync(path.join(root, file)); } catch { /* 404 */ }
    if (!body) { a.writeHead(404); a.end(); return; }
    a.writeHead(200, { 'content-type': typeOf(rel) + '; charset=utf-8', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store',
      'content-security-policy': (label === 'shell' ? policy.shell : policy.feature).replaceAll('{shell}', 'http://shell.' + host.slice(host.indexOf('.') + 1)) });
    a.end(body);
  });
  return new Promise((yes, no) => { server.on('error', no); server.listen(port, '127.0.0.1', () => yes({ port: server.address().port, close: () => new Promise(r => { server.closeAllConnections(); server.close(r); }) })); });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const s = await serve({ port: Number(process.argv[2]) || 8141 });
  console.log('http://shell.localhost:' + s.port + '/');
}
