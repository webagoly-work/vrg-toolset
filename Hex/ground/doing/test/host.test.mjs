import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { open } from '../core/index.mjs';
import { host, keepAwake } from '../host/node.mjs';
import { counter } from './lib.mjs';

test('on this computer: real files, the real clock, and a half-written file is ignored', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'hex-doing-'));
  try {
    const e = await open(host(folder), { count: counter() }, { memory: 0 }), t = await e.add({ kind: 'count', input: { n: 2 } });
    const ended = keepAwake(e); while (e.task(t.id).state !== 'done') await new Promise(r => setImmediate(r)); ended(); await e.close();
    fs.writeFileSync(path.join(folder, `task-${t.id.text}.json.new`), '{"format": "hex-');
    const f = await open(host(folder), {}); assert.equal(f.task(t.id).result, 2); assert.deepEqual(f.unread, []);
    assert.ok((await host(folder).budget()).memory > 0);
  } finally { fs.rmSync(folder, { recursive: true, force: true }); }
});
