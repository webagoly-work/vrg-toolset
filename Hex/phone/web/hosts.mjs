// hosts.mjs: the two things that can lie under store.mjs. The Android app puts an object called hexHost into the shell page, and into no
// feature page (android/…/MainActivity.java); it takes and gives JSON text. Without it there is only memory: made up, for the browser and the tests.
export class HostError extends Error { constructor(code) { super('HEX host: ' + code); this.code = code; } }

export function memoryHost(files = new Map()) {
  return { kind: 'memory', files, read: async p => (files.has(p) ? files.get(p) : null), write: async (p, text) => { files.set(p, text); } };
}

export function androidHost(port) {
  const waiting = new Map();
  let n = 0;
  port.onmessage = ({ data }) => {
    const m = JSON.parse(data), w = waiting.get(m.id);
    if (!w) return;
    waiting.delete(m.id);
    if (m.ok) w.yes(m.value ?? null); else w.no(new HostError(m.code || 'error'));
  };
  const ask = m => new Promise((yes, no) => { waiting.set(++n, { yes, no }); port.postMessage(JSON.stringify({ id: n, ...m })); });
  return { kind: 'android', read: path => ask({ do: 'read', path }), write: (path, text) => ask({ do: 'write', path, text }) };
}

export const findHost = (where = globalThis) => (where.hexHost ? androidHost(where.hexHost) : memoryHost());
