// client.mjs: what a feature gets from HEX.   import { connect } from '/_hex/client.mjs';
//   const hex = await connect();
//   await hex.read('note')               → null, or { version, data }; an older version is the feature's to convert
//   await hex.write('note', data)        saves plain JSON data under the version named in feature.json
//   hex.onCommand('add-date', fn)        a command from feature.json was chosen in the palette
//   hex.onDocument('note', ({ version, data }) => { … })   the other copy of this page (desktop / phone view) saved this document;
//                                        call it before the first read. Without it the phone view cannot save.
//   hex.device                           'desktop' or 'phone'; also <html data-hex-device>, for the styles
//   hex.onFlush(async () => { … })       the panel or HEX is closing: save what is not saved yet (2 seconds at most)
//   hex.onLook(tokens => { … })          the look changed; the --hx-* properties are already set on the page
//   await hex.connector(id, action, args)
//   hex.onConnector(id, data => { … })   news the connector sends by itself while it is on; { kind: 'switched', on }: it was turned on or off
// A failed call throws a HexError; its code says why: 'newer', 'foreign', 'mirror', 'broken', 'connector-off', a code of the connector's own, 'not-in-manifest', 'bad-request', 'error'.
import { listenKeys } from './keys.mjs';
import './design/hex-specks.js';                                    // the particles: an element with the class hx-flow says "this is running"

const SHELL = 'hex-app://shell';

export class HexError extends Error { constructor(code) { super('HEX: ' + code); this.name = 'HexError'; this.code = code; } }

let once = null;
export function connect() { return once || (once = join()); }

function join() {
  const waiting = new Map(), commands = new Map(), early = [], flushes = [], looks = [], documents = new Map(), news = new Map();
  let port = null, n = 0, tokens = {};

  const ask = (what, args) => new Promise((yes, no) => { waiting.set(++n, { yes, no }); port.postMessage({ ask: n, what, args }); });
  Object.assign(HexSpecks.targets, { lock: '[aria-current="true"]', press: 'button' });
  const wear = (t, specks) => {
    for (const [k, v] of Object.entries(t)) if (tokens[k] !== v) document.documentElement.style.setProperty(k, v);
    tokens = t;
    if (specks) document.dispatchEvent(new CustomEvent('hx:mix', { detail: { specks } }));
  };
  const plain = v => { const text = JSON.stringify(v); if (text === undefined) throw new HexError('bad-request'); return JSON.parse(text); };

  async function hear({ data: m }) {
    if (m.answer) {
      const w = waiting.get(m.answer); waiting.delete(m.answer);
      if (w) { if (m.ok) w.yes(m.value); else w.no(new HexError(m.code)); }
    } else if (m.look) { wear(m.look, m.specks); for (const f of looks) f(tokens); }
    else if (m.changed) { const f = documents.get(m.changed); if (f) f(m.value); }
    else if (m.news) { const f = news.get(m.news); if (f) f(m.data); }
    else if (m.command) { const f = commands.get(m.command); if (f) f(); else early.push(m.command); }
    else if (m.flush) {
      await Promise.allSettled(flushes.map(async f => f()));
      port.postMessage({ flushed: m.flush });
    }
  }

  const api = (feature, device) => Object.freeze({
    feature, device,
    read: name => ask('read', { name }),
    write: async (name, data) => { await ask('write', { name, data: plain(data) }); },
    connector: async (id, action, args = null) => ask('connector', { id, action, args: plain(args) }),
    onConnector(id, f) { news.set(id, f); port.postMessage({ listen: id }); },
    onCommand(id, f) {
      commands.set(id, f);
      for (let i = early.indexOf(id); i >= 0; i = early.indexOf(id)) { early.splice(i, 1); f(); }
    },
    onDocument(name, f) { documents.set(name, f); port.postMessage({ watch: name }); },
    onFlush(f) { flushes.push(f); },
    onLook(f) { looks.push(f); },
  });

  return new Promise(done => {
    addEventListener('message', function hello(e) {
      if (e.origin !== SHELL || e.source !== parent || !e.data || e.data.hex !== 'welcome') return;
      removeEventListener('message', hello);
      port = e.ports[0];
      port.onmessage = hear;
      wear(e.data.look, e.data.specks);
      document.documentElement.dataset.hexDevice = e.data.device;
      document.documentElement.dataset.hexReady = '';
      listenKeys(k => port.postMessage({ key: k }));
      addEventListener('focus', () => port.postMessage({ focused: true }));
      if (document.hasFocus()) port.postMessage({ focused: true });
      done(api(e.data.feature, e.data.device));
    });
    parent.postMessage({ hex: 'hello' }, SHELL);
  });
}
