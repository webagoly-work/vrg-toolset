// bridge.mjs: the shell's end of the line to each feature. A feature is an iframe on its own origin; it can only send the messages
// answered here, and the shell adds the feature's id itself, so a feature cannot speak for another one.
export function createBridge({ call, look, onFocus, onKey, onSaveFail }) {
  const links = new Map();                                          // feature id → { frame, port, queue, flushes }
  let n = 0;

  async function answer(feature, { what, args }) {
    const a = args && typeof args === 'object' ? args : {};
    if (what === 'read') return call('doc.read', { feature, name: a.name });
    if (what === 'write') {
      const r = await call('doc.write', { feature, name: a.name, data: a.data });
      if (!r.ok) onSaveFail(r.code);
      return r;
    }
    if (what === 'connector') return call('connector.call', { feature, id: a.id, action: a.action, args: a.args });
    return { ok: false, code: 'bad-request' };
  }

  addEventListener('message', e => {
    if (!e.data || e.data.hex !== 'hello') return;
    const found = [...links].find(([, l]) => l.frame.contentWindow === e.source);
    if (!found || e.origin !== 'hex-app://' + found[0]) return;
    const [id, link] = found, pipe = new MessageChannel();
    if (link.port) link.port.close();                               // the page was loaded again
    link.port = pipe.port1;
    link.port.onmessage = async ({ data: m }) => {
      if (!m || typeof m !== 'object') return;
      if (m.ask) { const r = await answer(id, m); pipe.port1.postMessage({ answer: m.ask, ...r }); }
      else if (m.flushed) { const f = link.flushes.get(m.flushed); if (f) f(); }
      else if (m.focused) onFocus(id);
      else if (m.key === 'palette' || m.key === 'settings') onKey(m.key);
    };
    link.frame.contentWindow.postMessage({ hex: 'welcome', feature: link.about, look: look() }, e.origin, [pipe.port2]);
    for (const m of link.queue.splice(0)) link.port.postMessage(m);
  });

  const send = (id, m) => { const l = links.get(id); if (l) { if (l.port) l.port.postMessage(m); else l.queue.push(m); } };
  return {
    // the frame must be added to the page after this call, so its first word is already expected
    add(feature, frame) { links.set(feature.id, { frame, port: null, queue: [], flushes: new Map(), about: { id: feature.id, name: feature.name } }); },
    remove(id) { const l = links.get(id); if (l && l.port) l.port.close(); links.delete(id); },
    command: (id, command) => send(id, { command }),
    look: () => { for (const [id, l] of links) if (l.port) send(id, { look: look() }); },
    // resolves when the feature has saved, or after 2 seconds
    flush(id) {
      const l = links.get(id);
      if (!l || !l.port) return Promise.resolve();
      const no = ++n;
      return new Promise(done => {
        const end = () => { clearTimeout(t); l.flushes.delete(no); done(); }, t = setTimeout(end, 2000);
        l.flushes.set(no, end);
        send(id, { flush: no });
      });
    },
    ids: () => [...links.keys()],
  };
}
