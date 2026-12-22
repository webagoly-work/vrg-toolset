// bridge.mjs: the shell's end of the line to each feature page. A feature is an iframe on its own origin; it can only send the messages
// answered here, and the shell adds the feature's id itself, so a feature cannot speak for another one.
// The phone view may show a second copy of a feature (its key is PHONE). The two share their documents: what one saves, the other is
// told at once. A copy that does not listen (hex.onDocument) must never save old data over new, see `write`.
export const PHONE = '@phone';                                      // not a valid feature id, so it cannot clash with one

export function createBridge({ call, look, onFocus, onKey, onSaveFail, onStale }) {
  const links = new Map();                                          // key → { key, frame, port, queue, flushes, watches, about, device, documents }
  let n = 0;
  const twinOf = link => [...links.values()].find(l => l !== link && l.about.id === link.about.id && l.port);

  async function write(link, a) {
    const twin = twinOf(link);
    // the desktop copy may hold unsaved text and cannot simply be loaded again, so the phone only writes what the desktop copy listens to
    if (link.key === PHONE && twin && !twin.watches.has(a.name)) { onSaveFail('mirror'); return { ok: false, code: 'mirror' }; }
    const r = await call('doc.write', { feature: link.about.id, name: a.name, data: a.data });
    if (!r.ok) { onSaveFail(r.code); return r; }
    const other = twinOf(link);
    if (other && other.watches.has(a.name)) other.port.postMessage({ changed: a.name, value: { version: link.documents[a.name], data: a.data } });
    else if (other && other.key === PHONE) onStale();
    return r;
  }
  async function answer(link, { what, args }) {
    const a = args && typeof args === 'object' ? args : {}, feature = link.about.id;
    if (what === 'read') return call('doc.read', { feature, name: a.name });
    if (what === 'write') return write(link, a);
    if (what === 'connector') return call('connector.call', { feature, id: a.id, action: a.action, args: a.args });
    return { ok: false, code: 'bad-request' };
  }

  addEventListener('message', e => {
    if (!e.data || e.data.hex !== 'hello') return;
    const link = [...links.values()].find(l => l.frame.contentWindow === e.source);
    if (!link || e.origin !== 'hex-app://' + link.about.id) return;
    const pipe = new MessageChannel();
    if (link.port) link.port.close();                               // the page was loaded again
    link.port = pipe.port1;
    link.watches.clear(); link.hears.clear();
    link.port.onmessage = async ({ data: m }) => {
      if (!m || typeof m !== 'object') return;
      if (m.ask) { const r = await answer(link, m); pipe.port1.postMessage({ answer: m.ask, ...r }); }
      else if (m.watch) link.watches.add(m.watch);
      else if (m.listen) { if (link.connectors.includes(m.listen)) link.hears.add(m.listen); }
      else if (m.flushed) { const f = link.flushes.get(m.flushed); if (f) f(); }
      else if (m.focused) { if (link.key !== PHONE) onFocus(link.key); }
      else if (m.key === 'palette' || m.key === 'settings') onKey(m.key);
    };
    link.frame.contentWindow.postMessage({ hex: 'welcome', feature: link.about, device: link.device, look: look() }, e.origin, [pipe.port2]);
    for (const m of link.queue.splice(0)) link.port.postMessage(m);
  });

  const send = (key, m) => { const l = links.get(key); if (l) { if (l.port) l.port.postMessage(m); else l.queue.push(m); } };
  return {
    // the frame must be added to the page after this call, so its first word is already expected
    add(feature, frame, key = feature.id) {
      links.set(key, { key, frame, port: null, queue: [], flushes: new Map(), watches: new Set(), documents: feature.documents, hears: new Set(), connectors: feature.connectors || [],
        about: { id: feature.id, name: feature.name }, device: key === PHONE ? 'phone' : 'desktop' });
    },
    remove(key) { const l = links.get(key); if (l && l.port) l.port.close(); links.delete(key); },
    // news from a connector goes to every copy of a feature that names it in its manifest and asked to hear it
    connector(id, data) { for (const l of links.values()) if (l.port && l.hears.has(id)) l.port.postMessage({ news: id, data }); },
    command: (key, command) => send(key, { command }),
    look: () => { for (const [key, l] of links) if (l.port) send(key, { look: look() }); },
    // resolves when the feature has saved, or after 2 seconds
    flush(key) {
      const l = links.get(key);
      if (!l || !l.port) return Promise.resolve();
      const no = ++n;
      return new Promise(done => {
        const end = () => { clearTimeout(t); l.flushes.delete(no); done(); }, t = setTimeout(end, 2000);
        l.flushes.set(no, end);
        send(key, { flush: no });
      });
    },
    ids: () => [...links.keys()],
  };
}
