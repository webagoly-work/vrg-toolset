#!/usr/bin/env node
// Nooro Materia: the pages in a real browser (headless Chrome or Edge over the DevTools protocol; the driver is
// nooro/records/verify.js's open(), which serves nooro/ on 127.0.0.1 and stops both when done).
//   node nooro/materia/verify.js [--shots <dir>]     exit 1 when a check fails; screenshots materia-*.jpg in <dir>
// NOORO_GL=soft renders with SwiftShader instead of the GPU.
// Checks (grows with every form): the engine selftest (GPU = CPU diffusion on torus, Klein, projective); the gallery
// lists every form; no page logs an error or fetches anything from outside 127.0.0.1.
'use strict';
const path = require('path');
const { open } = require('../records/verify.js');

const ai = process.argv.indexOf('--shots');
const SHOTS = path.resolve(ai > 0 ? process.argv[ai + 1] : path.join(__dirname, '..', '..', 'docs', 'night-review', 'materia', 'shots'));
let fails = 0;
function check(name, ok, detail) {
  if (!ok) fails++;
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  [' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) + ']' : ''));
}

// extra checks a form adds: module.exports.checks = [async (p, go, check) => {...}]; registered by forms below
const FORM_CHECKS = [];
try { FORM_CHECKS.push(...require('./verify-forms.js')); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }

(async () => {
  const p = await open({ shots: SHOTS }), { c, ev, shot, errors, events, sleep } = p;
  const root = p.url.replace(/index\.html$/, 'materia/');
  const outside = [];
  c.on(d => { if (d.method === 'Network.requestWillBeSent' && !/^(http:\/\/127\.0\.0\.1|data:|blob:|about:)/.test(d.params.request.url)) outside.push(d.params.request.url); });
  await c.send('Network.enable');
  // the shared driver's server knows no .css type and Chrome refuses a stylesheet without one; fix the header here
  // rather than touch the Nooro line's file (any ordinary server sends text/css)
  c.on(async d => {
    if (d.method !== 'Fetch.requestPaused') return;
    try {
      const b = await c.send('Fetch.getResponseBody', { requestId: d.params.requestId });
      await c.send('Fetch.fulfillRequest', { requestId: d.params.requestId, responseCode: d.params.responseStatusCode || 200,
        responseHeaders: [{ name: 'content-type', value: 'text/css; charset=utf-8' }], body: b.base64Encoded ? b.body : Buffer.from(b.body).toString('base64') });
    } catch (e) { c.send('Fetch.continueRequest', { requestId: d.params.requestId }).catch(() => {}); }
  });
  await c.send('Fetch.enable', { patterns: [{ urlPattern: '*.css', requestStage: 'Response' }] });
  const go = async (rel, ready) => {
    await c.send('Page.navigate', { url: root + rel });
    for (let i = 0; i < 150 && !(await ev(ready).catch(() => false)); i++) await sleep(100);
  };
  try {
    await go('core/selftest.html', '!!self.__selftest');
    const st = await ev('self.__selftest');
    check('the engine: WebGL2 + float fields + the neighbour table run', st && !st.error, st && st.error);
    for (const k of ['torus', 'klein', 'projective'])
      check(`engine selftest GPU = CPU on ${k} (60 diffusion steps, mass kept)`, st && st.kinds[k] && st.kinds[k].pass, st && st.kinds[k]);
    await shot('materia-selftest');

    await go('index.html', '!!self.__gallery');
    const n = await ev('document.querySelectorAll("#forms .card").length'), want = await ev('MateriaForms.FORMS.length');
    check('the gallery lists every form of the registry', n === want && n > 0, { cards: n, forms: want });
    await shot('materia-gallery');

    for (const f of FORM_CHECKS) await f({ ev, shot, sleep, go, key: p.key, click: p.click }, check);

    check('no page logged an error', errors.length === 0, errors.slice(0, 5));
    check('nothing was fetched from outside 127.0.0.1 (offline)', outside.length === 0, outside.slice(0, 5));
  } catch (e) {
    check('the run finished', false, e.message);
  } finally { p.stop(); }
  console.log(fails ? fails + ' check(s) failed' : 'all checks passed');
  setTimeout(() => process.exit(fails ? 1 : 0), 900);
})();
