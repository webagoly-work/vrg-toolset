// MindSpace · every file-type body draws on the Tér's real draw kit without throwing and without a non-finite coordinate.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..', '..');                 // Otletter/
const { make, NAMES } = require('../nodes/bodies-filetype.js');
const F = require('../nodes/filetypes.js');

// a 2D context that records calls and refuses NaN / Infinity in any numeric argument
function checkingContext(log) {
  const gradient = { addColorStop(p, c) { if (!(p >= 0 && p <= 1)) throw new Error('bad colour stop ' + p); if (typeof c !== 'string') throw new Error('bad stop colour'); } };
  const target = { globalAlpha: 1, globalCompositeOperation: 'source-over', lineWidth: 1, font: '', textAlign: 'start', textBaseline: 'alphabetic', fillStyle: '#000', strokeStyle: '#000', lineCap: 'butt' };
  return new Proxy(target, {
    get(t, k) {
      if (k in t) return t[k];
      return (...args) => {
        for (const a of args) if (typeof a === 'number' && !Number.isFinite(a)) throw new Error(`${String(k)} got ${a}`);
        log.calls++;
        if (/^create(Linear|Radial|Conic)Gradient$/.test(k)) return gradient;
        if (k === 'measureText') return { width: 10 };
        if (k === 'getImageData' || k === 'createImageData') return { data: new Uint8ClampedArray(4) };
        return undefined;
      };
    },
    set(t, k, v) {
      if ((k === 'globalAlpha' || k === 'lineWidth') && !Number.isFinite(v)) throw new Error(`${k} = ${v}`);
      if ((k === 'fillStyle' || k === 'strokeStyle') && typeof v === 'string' && /NaN|undefined/.test(v)) throw new Error(`${k} = ${v}`);
      t[k] = v; return true;
    },
  });
}

function loadKit(log) {
  const ctx2d = checkingContext(log);
  const sandbox = { OtletterApp: {}, document: { createElement: () => ({ width: 0, height: 0, getContext: () => checkingContext({ calls: 0 }) }) }, Math, Map };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'app/js/draw-kit.js'), 'utf8'), sandbox);
  const K = sandbox.OtletterApp.draw; K.g = ctx2d; K.A = 1;
  return K;
}

test('the body list matches the classifier: every category body exists, every body is used', () => {
  const used = F.bodies().map(b => b.replace(/^ft-/, ''));
  for (const b of used) assert.ok(NAMES.includes(b), `ft-${b} is named by a category but not drawn`);
  for (const n of NAMES) assert.ok(used.includes(n), `ft-${n} is drawn but no category uses it`);
});

test('every body draws at several times and sizes on the real draw kit', () => {
  const log = { calls: 0 };
  const K = loadKit(log);
  const { RAJZ, GEOM, LABELS } = make(K);
  assert.deepStrictEqual(Object.keys(RAJZ).sort(), [...NAMES].sort());
  for (const n of NAMES) {
    assert.ok(LABELS[n], `${n} has a label`);
    for (const ext of ['a.txt', 'b.pdf', 'c.zip']) {
      const T = F.bodyOf(ext);
      const G = GEOM[n] ? GEOM[n](K.rnd(F.hash(n + ext)), T, {}) : {};
      for (const [r, t, e] of [[80, 0, .5], [40, 1.7, 0], [12, 37.25, 1], [160, 1234.5, .8]]) {
        const before = log.calls;
        assert.doesNotThrow(() => RAJZ[n](K, r, T.szin, T.szin2, t, e, G), `${n} at r=${r} t=${t}`);
        assert.ok(log.calls > before, `${n} drew something`);
      }
    }
  }
});

test('geometry is deterministic for the same seed (a file keeps its shape between visits)', () => {
  const K = loadKit({ calls: 0 });
  const { GEOM } = make(K);
  for (const n of Object.keys(GEOM)) {
    const a = JSON.stringify(GEOM[n](K.rnd(42), {}, {})), b = JSON.stringify(GEOM[n](K.rnd(42), {}, {}));
    assert.strictEqual(a, b, n);
  }
});

test('a body stays inside the draw budget order of magnitude (mock context, 200 frames)', () => {
  const K = loadKit({ calls: 0 });
  const { RAJZ, GEOM } = make(K);
  for (const n of NAMES) {
    const T = F.bodyOf('x.bin'), G = GEOM[n] ? GEOM[n](K.rnd(7), T, {}) : {};
    const t0 = process.hrtime.bigint();
    for (let i = 0; i < 200; i++) RAJZ[n](K, 80, T.szin, T.szin2, i / 60, .6, G);
    const ms = Number(process.hrtime.bigint() - t0) / 1e6 / 200;
    assert.ok(ms < 2, `${n}: ${ms.toFixed(3)} ms a frame on the mock`);
  }
});
