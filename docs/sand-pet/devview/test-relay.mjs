// For the checks: a relay with the same rules as the Worker in ../relay/worker.js, as a plain node server, so that two
// pages can be paired without Cloudflare. One sender and four watchers a room, binary only from the sender, 2 KB a
// message, everyone told who is there.
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';

const frame = (data, text) => { // one unmasked frame from the server
  const body = Buffer.from(data), n = body.length, head = n < 126 ? Buffer.from([text ? 0x81 : 0x82, n]) : Buffer.from([text ? 0x81 : 0x82, 126, n >> 8, n & 255]);
  return Buffer.concat([head, body]);
};
export function relay(port = 0) {
  const rooms = new Map(); // name -> Set of { socket, role }
  const log = { passed: 0, refused: 0, bytes: [] };
  const server = createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/plain' }); res.end('stand-in relay\n'); });
  server.on('upgrade', (req, socket) => {
    const url = new URL(req.url, 'http://x'), m = /^\/r\/([0-9a-f]{32})$/.exec(url.pathname), role = url.searchParams.get('role') === 'send' ? 'send' : 'watch';
    const set = m && (rooms.get(m[1]) || rooms.set(m[1], new Set()).get(m[1]));
    const count = (r) => [...set].filter((c) => c.role === r).length;
    if (!m || (role === 'send' && count('send') >= 1) || (role === 'watch' && count('watch') >= 4)) { log.refused += 1; socket.end('HTTP/1.1 409 Conflict\r\n\r\n'); return; }
    const accept = createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
    const me = { socket, role };
    set.add(me);
    const tell = () => { const note = frame(JSON.stringify({ sender: count('send') > 0, watchers: count('watch') }), true); for (const c of set) c.socket.write(note); };
    tell();
    let buf = Buffer.alloc(0);
    socket.on('data', (d) => {
      buf = Buffer.concat([buf, d]);
      for (;;) { // every whole frame in the buffer
        if (buf.length < 2) return;
        let n = buf[1] & 127, at = 2;
        if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); at = 4; } else if (n === 127) return socket.destroy();
        if (buf.length < at + 4 + n) return;
        const mask = buf.subarray(at, at + 4), body = Buffer.from(buf.subarray(at + 4, at + 4 + n)), op = buf[0] & 15;
        for (let i = 0; i < n; i++) body[i] ^= mask[i & 3];
        buf = buf.subarray(at + 4 + n);
        if (op === 8) return socket.end();
        if (op === 2 && role === 'send' && n <= 2048) { log.passed += 1; log.bytes.push(body); for (const c of set) if (c.role === 'watch') c.socket.write(frame(body, false)); }
      }
    });
    const gone = () => { if (set.delete(me)) tell(); };
    socket.on('close', gone);
    socket.on('error', gone);
  });
  return new Promise((ok) => server.listen(port, '127.0.0.1', () => ok({ url: `ws://127.0.0.1:${server.address().port}`, log, close: () => { for (const s of rooms.values()) for (const c of s) c.socket.destroy(); server.close(); } })));
}
