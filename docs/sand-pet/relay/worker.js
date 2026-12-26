// Sand pet relay: passes a hand's points from one open page to up to four others, live. A Cloudflare Worker with one
// Durable Object for each room. It keeps nothing: no storage, no log of what passes. What passes is sealed by the pages
// with a key made from their pairing code, which the relay never sees (a room's name is a hash of the code), so it
// carries bytes it cannot read.
//   GET /                   a line of text, to see that it is up
//   GET /r/<32 hex>?role=send|watch    a WebSocket into that room; only pages of the allowed origins are let in
// Rules of a room: one sender, at most four watchers; only the sender's binary messages are passed on, each at most
// 2 KB, at most 40 a second; everyone is told, as a small JSON text, how many are there.
const ORIGINS = [/^https:\/\/webagoly-work\.github\.io$/, /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/];
export const LIMITS = { watchers: 4, bytes: 2048, perSecond: 40 };

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/') return new Response('sand pet relay: rooms pass sealed hand points between open pages; nothing is kept.\n', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    const room = /^\/r\/([0-9a-f]{32})$/.exec(url.pathname);
    if (!room) return new Response('not found', { status: 404 });
    const origin = request.headers.get('Origin') || '';
    if (!ORIGINS.some((o) => o.test(origin))) return new Response('this page may not use the relay', { status: 403 });
    if ((request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') return new Response('a WebSocket is expected', { status: 426 });
    return env.ROOMS.get(env.ROOMS.idFromName(room[1])).fetch(request);
  },
};

export class Room {
  constructor(state) {
    this.state = state;
    this.rate = new Map(); // socket -> [second, count]; forgotten when the room sleeps, which only resets the count
  }
  async fetch(request) {
    const role = new URL(request.url).searchParams.get('role') === 'send' ? 'send' : 'watch';
    if (role === 'send' && this.state.getWebSockets('send').length >= 1) return new Response('this room already has a sender', { status: 409 });
    if (role === 'watch' && this.state.getWebSockets('watch').length >= LIMITS.watchers) return new Response('this room is full', { status: 409 });
    const pair = new WebSocketPair();
    this.state.acceptWebSocket(pair[1], [role]); // the room may sleep between messages; the sockets stay
    this.tell();
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
  webSocketMessage(ws, message) {
    if (typeof message === 'string') return; // pages only listen for text; they never send it
    if (!this.state.getTags(ws).includes('send')) return; // a watcher cannot speak into the room
    if (message.byteLength > LIMITS.bytes) return ws.close(1009, 'too large');
    const now = Math.floor(Date.now() / 1000), r = this.rate.get(ws);
    if (r && r[0] === now) { if (++r[1] > LIMITS.perSecond) return; } else this.rate.set(ws, [now, 1]);
    for (const w of this.state.getWebSockets('watch')) try { w.send(message); } catch (e) { /* it has gone */ }
  }
  webSocketClose(ws) { this.gone(ws); }
  webSocketError(ws) { this.gone(ws); }
  gone(ws) {
    this.rate.delete(ws);
    try { ws.close(); } catch (e) { /* already closed */ }
    this.tell(ws);
  }
  // everyone hears who is there (without: a socket that is leaving and may still be listed)
  tell(without = null) {
    const here = (tag) => this.state.getWebSockets(tag).filter((w) => w !== without);
    const note = JSON.stringify({ sender: here('send').length > 0, watchers: here('watch').length });
    for (const w of [...here('send'), ...here('watch')]) try { w.send(note); } catch (e) { /* it has gone */ }
  }
}
