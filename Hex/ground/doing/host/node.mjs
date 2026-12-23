// Layer 6's needs from today's Node or Electron, until layers 0 and 2 provide them: one file per record, and a timer.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import today from '../../matter/host/today.mjs';

// readBattery() → { power, battery }: Node itself cannot read it; Electron's main process can (powerMonitor), an Android shell too.
export function host(folder, readBattery = () => ({ power: 'unknown', battery: null })) {
  return {
    ...today,
    async list() {
      await fs.mkdir(folder, { recursive: true });
      const names = (await fs.readdir(folder)).filter(n => n.endsWith('.json'));
      return Promise.all(names.map(async n => [n.slice(0, -5), await fs.readFile(path.join(folder, n), 'utf8')]));
    },
    async put(key, text) {                                                     // written beside, forced to the disk, then renamed over the old one
      const to = path.join(folder, `${key}.json`), beside = `${to}.new`, f = await fs.open(beside, 'w');
      try { await f.writeFile(text); await f.sync(); } finally { await f.close(); }
      await fs.rename(beside, to);
      if (process.platform !== 'win32') { const d = await fs.open(folder, 'r'); try { await d.sync(); } finally { await d.close(); } }
    },
    budget: async () => ({ ...await readBattery(), memory: os.freemem() }),
  };
}

// Wakes the engine when something is due, and at least every `most` milliseconds, because power, memory and the clock change without notice.
export function keepAwake(engine, { most = 60000, onError = e => { throw e; } } = {}) {
  let timer, ended = false;
  const turn = async () => {
    try { await engine.wake(); } catch (e) { ended = true; onError(e); return; }
    if (ended) return;
    const at = engine.nextAt(), ms = at ? Date.parse(at.text) - Date.now() : most;
    timer = setTimeout(turn, Math.min(most, Math.max(1000, ms)));
  };
  turn();
  return () => { ended = true; clearTimeout(timer); };
}
