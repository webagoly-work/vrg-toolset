// feeds/sse.js — the session model's feeds (A2-4): a small server-sent-events client for the loopback servers (vrg-link's board on
// 8820, the SessionCanvas on 8810). Read only; never starts a server.
//   createSseParser(onEvent) → { push(chunk) }        onEvent({ event, data }) per dispatched event (data = the joined data lines)
//   loopbackUrl(u) → a URL object when u is http on 127.0.0.1 / localhost / [::1], else null
//   connect({ url, http?, onEvent, onOpen?, onClose?, headers? }) → { close() }   one GET; onClose(err?) once when it ends
'use strict';
const nodeHttp = require('http');

function createSseParser(onEvent) {
  let buf = '', event = '', data = [];
  function line(l) {
    if (l === '') {
      if (data.length) { try { onEvent({ event: event || 'message', data: data.join('\n') }); } catch (e) { /* a bad handler must not stop the stream */ } }
      event = ''; data = [];
      return;
    }
    if (l[0] === ':') return;
    const i = l.indexOf(':');
    const k = i < 0 ? l : l.slice(0, i);
    let v = i < 0 ? '' : l.slice(i + 1);
    if (v[0] === ' ') v = v.slice(1);
    if (k === 'event') event = v;
    else if (k === 'data') data.push(v);
  }
  return {
    push(chunk) {
      buf += String(chunk);
      if (buf.length > 64 * 1024 * 1024) { buf = ''; event = ''; data = []; return; }   // a runaway line: drop it
      let i;
      while ((i = buf.search(/\r\n|\r|\n/)) >= 0) {
        if (buf[i] === '\r' && i === buf.length - 1) break;      // a CR at the chunk's end: its LF may be in the next chunk
        const nl = buf[i] === '\r' && buf[i + 1] === '\n' ? 2 : 1;
        line(buf.slice(0, i)); buf = buf.slice(i + nl);
      }
    },
  };
}

function loopbackUrl(u) {
  let x; try { x = new URL(String(u || '')); } catch (e) { return null; }
  if (x.protocol !== 'http:') return null;
  return ['127.0.0.1', 'localhost', '[::1]'].includes(x.hostname) ? x : null;
}

function connect({ url, http = nodeHttp, onEvent, onOpen = () => {}, onClose = () => {}, headers = {} }) {
  const u = loopbackUrl(url);
  let done = false, req = null;
  const end = err => { if (done) return; done = true; try { onClose(err || null); } catch (e) { /* ignore */ } };
  if (!u) { setImmediate(() => end(new Error('not-loopback'))); return { close() { done = true; } }; }
  const parser = createSseParser(onEvent);
  req = http.get(u, { headers: Object.assign({ accept: 'text/event-stream' }, headers) }, res => {
    if (res.statusCode !== 200) { res.resume(); end(new Error('http-' + res.statusCode)); return; }
    res.setEncoding('utf8');
    try { onOpen(); } catch (e) { /* ignore */ }
    res.on('data', c => { if (!done) parser.push(c); });
    res.on('end', () => end(null));
    res.on('error', e => end(e));
  });
  req.on('error', e => end(e));
  return { close() { if (!done) { done = true; try { req.destroy(); } catch (e) { /* gone */ } } } };
}

// one GET of a JSON answer (the lists: /api/sessions, /api/link), loopback only
function getJson({ url, http = nodeHttp, timeoutMs = 4000 }) {
  return new Promise(resolve => {
    const u = loopbackUrl(url);
    if (!u) return resolve({ ok: false, err: 'not-loopback' });
    const req = http.get(u, { headers: { accept: 'application/json' } }, res => {
      let s = '';
      res.setEncoding('utf8');
      res.on('data', c => { s += c; if (s.length > 16 * 1024 * 1024) req.destroy(); });
      res.on('end', () => {
        if (res.statusCode !== 200) return resolve({ ok: false, err: 'http-' + res.statusCode });
        try { resolve({ ok: true, data: JSON.parse(s) }); } catch (e) { resolve({ ok: false, err: 'bad-json' }); }
      });
    });
    req.setTimeout(timeoutMs, () => req.destroy(new Error('timeout')));
    req.on('error', e => resolve({ ok: false, err: e.code || e.message || 'error' }));
  });
}

module.exports = { createSseParser, loopbackUrl, connect, getJson };
