// Test helper: load the app's classic scripts into a vm context with a minimal DOM stand-in, so the registries,
// the stubs and the offline engine can be checked in Node. OtletterApp.use() loads files synchronously here.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const OTL = path.join(__dirname, '..', '..');   // this file is Otletter/app/tools/load-app.js

function loadApp(opts) {
  opts = opts || {};
  const ctx = { console, URL, setTimeout, clearTimeout, Promise, TextEncoder, TextDecoder, crypto: globalThis.crypto,
    Blob, Response, CompressionStream, DecompressionStream, btoa, atob };
  ctx.globalThis = ctx;
  ctx.location = { href: 'http://127.0.0.1:8127/app/index.html', protocol: 'http:' };
  ctx.document = { currentScript: { src: 'http://127.0.0.1:8127/app/js/registry.js' }, createElement() { return {}; }, head: { appendChild() {} } };
  vm.createContext(ctx);
  const loaded = [];
  const run = rel => { const file = path.join(OTL, rel); vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file }); loaded.push(rel); };
  run('core/otlettar-core.js');
  run('app/js/registry.js');
  ctx.OtletterApp.use = (base, files) => { for (const f of files) run('app/' + base + f); return Promise.resolve(files.map(() => true)); };
  run('app/js/draw-kit.js');
  for (const reg of opts.registries || ['bodies', 'engines', 'inputs', 'sync', 'providers']) run(`app/${reg}/index.js`);
  return { App: ctx.OtletterApp, O: ctx.Otlettar, ctx, loaded };
}
module.exports = { loadApp, OTL };
