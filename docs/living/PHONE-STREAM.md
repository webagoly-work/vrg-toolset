# The living console on a phone

The living console (`tools/living/`) can show on a phone as a read-only black canvas. The PC sends only the
**events** (when, what kind, which source, where it lands); the phone runs the same automaton (`core.js`) itself.
That is a few hundred bytes a second, so it works on mobile data and runs smoothly at the phone's own frame rate.

What leaves the PC: a timestamp, the kind of event (`edit`, `cmd`, `commit`, ...), a number derived from the file
name or command (a hash: it only decides where the event lands, the name itself never travels), a short source id,
and, unless `--no-labels` is given, the source's folder name (e.g. `nooro-night-builder`) with its context size and
output-token count. No file names, no commands, no text.

There are three ways to reach the phone. They share one server (`living.js --serve`) and one page (`phone.html`).

| | Route | Reach | State |
|---|---|---|---|
| **B** | Same Wi-Fi, straight to the PC | Home / office network only | **Built** |
| **C** | Cloudflare Tunnel + Access (fallback without the relay) | Anywhere, with a login | Written up below; needs one setup |
| **A** | VRG Mobile relay, a screen next to the Hajtómű panel | Wherever the relay works | Next |

---

## B: same Wi-Fi (built)

Start it either way:

- START, **O** (local servers), then **L** (Élő konzol, port 8822), or
- `node tools/living/living.js --serve` (terminal picture + stream), or `node tools/living/serve.js` (stream only).

It prints a link like `http://192.168.1.20:8822/?k=Ab3...`. Open it on the phone (same Wi-Fi) and bookmark it or
"Add to home screen". The token after `?k=` is kept in `%USERPROFILE%\.vrg-living-token`, so the link stays the same
across restarts; delete that file to make a new one (old links stop working). Without the token every request is
refused (403).

On the phone: a tap shows or hides the list of sessions, a double tap goes full screen. The dot at the top right is
the connection: green = connected, red = reconnecting (it retries by itself every 3 s).

The first time, Windows asks whether `node.exe` may accept connections: allow **private networks** only.

Limits: the screen may switch off, because phones grant the "keep the screen on" lock only to https pages (C has
https). A replay for a demo: `node tools/living/serve.js --replay 00:30 --speed 20`.

---

## C: Cloudflare Tunnel + Access (the fallback without the relay)

This uses the same layout as the Kódváros outer ring (`docs/research/reports/Kódváros live workspace and GitWorld.md`
§8): the PC opens an **outbound** tunnel to Cloudflare; nothing listens on the internet side of the router, so double
NAT, mobile hotspots and closed ports do not matter. Cloudflare Access sits in front: only your login gets through,
and the `?k=` token stays as a second lock.

### One-time setup (about 15 minutes; the admin step is yours)

1. **A Cloudflare account with a domain** on it (any cheap domain; the Kódváros ring plans one anyway). Zero Trust
   is free up to 50 users.
2. **Zero Trust > Networks > Tunnels > Create a tunnel**, type *Cloudflared*, name `vrg-living`. Choose Windows; the
   page shows a `cloudflared service install <token>` command.
3. Get `cloudflared` (one .exe, `github.com/cloudflare/cloudflared` releases) into `H:\VRG\Full\tools\cloudflared\`.
   In an **elevated** shell (VRG Master): `cloudflared.exe service install <token>`. It then runs as a Windows
   service and survives reboots. (Claude does not run this step: it installs a service and needs admin.)
4. In the tunnel's **Public hostname** tab: subdomain `living`, your domain, service `HTTP`, URL `localhost:8822`.
5. **Zero Trust > Access > Applications > Add > Self-hosted**: application domain `living.<your domain>`, policy
   *Allow*, include *Emails*: your own address only. Session duration: 1 month (fewer logins on the phone).
6. On the PC, run the server bound to this PC only, so the Wi-Fi no longer reaches it and the tunnel is the only door:

   ```
   node tools/living/serve.js --bind 127.0.0.1
   ```

7. On the phone: `https://living.<your domain>/?k=<token>`. The first time, Access asks for your email and sends a
   code; after that the page opens directly. Add it to the home screen.

### Why it is safe enough

- Outbound only: no port is opened on the router, and the server listens on 127.0.0.1.
- Two locks: Cloudflare Access (your email) and the `?k=` token.
- Read-only: the server answers GET on three paths (`/`, `/core.js`, `/events`) and nothing else; nothing on the phone
  can change anything on the PC.
- What travels is the event list above, not file names. `--no-labels` removes the folder names too.

### Things to know

- Server-Sent Events pass through Cloudflare Tunnel; the server sends `cache-control: no-transform` and
  `x-accel-buffering: no` so nothing buffers the stream. If the page connects but stays still, check the tunnel's
  *Additional application settings*: leave HTTP/2 and buffering at their defaults.
- A free alternative for a quick test without a domain: `cloudflared tunnel --url http://localhost:8822` gives a
  random `trycloudflare.com` address. It has **no Access login** in front, so only the token protects it: use it for
  minutes, not as the standing route.
- Turning it off: stop the server (the tunnel then shows an error page), or `cloudflared service uninstall` (admin).

### Checklist when it is set up

- [ ] Off Wi-Fi (mobile data), the link asks for the Access login, then shows the canvas.
- [ ] Without `?k=` the page says 403.
- [ ] From another device on the Wi-Fi, `http://<pc-ip>:8822/` does **not** answer (bound to 127.0.0.1).
- [ ] The dot goes red when the server stops and green again when it restarts.

---

## A: through the VRG Mobile relay (next)

The relay already links the paired phone to the PC (`Mobile\mobile.cmd relay`, its trust and pairing in
`Mobile/trust`). A: a `--living` relay channel that forwards the same event messages, and a read-only screen in the
app next to the Hajtómű panel that runs `core.js` in a WebView. No new port, no account, the existing pairing.
