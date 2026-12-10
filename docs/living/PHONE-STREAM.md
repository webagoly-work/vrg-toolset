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
| **A** | VRG Mobile relay: Átnézés → Hajtómű → **Élő konzol ›** | Wherever the relay works | **Built** (PC side tested; the APK from Actions) |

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

## A: through the VRG Mobile relay (built)

The paired relay is the way in: no new port, no account, no token to type.

**On the PC:** run the relay as usual, `Mobile\mobile.cmd relay` (it passes `--ports`, which A needs). Nothing else: the
relay starts the living console itself (`living.js --serve 8822 --headless --bind 127.0.0.1`) the first time the phone
asks, and stops it when the relay stops. If the living console already runs (START O > L), the relay uses that one.

**On the phone:** VRG Mobile, Átnézés, **Hajtómű ›**, then **Élő konzol ›**. The page opens full screen in the phone's
browser, read-only: tap for the session list, double tap for full screen. It is also in the Localhost list as
"Élő konzol".

How it fits together:

```
phone   living.open  ->  relay (paired phones only); relay-living.js: is :8822 the living console? no -> start it on 127.0.0.1
phone   <- living {ok, port, path, proxy:{token}}
phone   browser: http://<pc>:47291/p/8822/?vrg_t=<pass>  ->  the relay's proxy (302: the pass becomes a cookie)
        -> 127.0.0.1:8822 with x-vrg-via: relay  ->  living.js lets it in without ?k= (from 127.0.0.1, no cf-* header)
        <- phone.html, core.js, the event stream (Server-Sent Events, streamed through the proxy)
```

| Part | Where |
|---|---|
| The relay channel | `Planner/projects/varler-planner/tools/relay-living.js`, wired in `phone-relay-server.js` |
| The relay pass on the living server | `tools/living/living.js`, `viaRelay()` |
| Phone message rules (+ JVM test) | kit-core `Living.kt`, `LivingTest.kt` |
| Phone UI | `feature-review` `ReviewFeature`: the chip on the Hajtómű page |
| Test (Node, real relay) | `node Mobile/tests/relay-living.js` (also in `Mobile\mobile.cmd test`) |

**Phone checks (BETA until they pass):**

- [ ] With the relay running, Hajtómű → Élő konzol opens the canvas, the dot turns green, the list shows tonight's sessions.
- [ ] With the relay started without `--ports`, the chip says why it cannot open.
- [ ] Left open during a Claude session: the session's colour grows while it works and fades when it stops.
- [ ] Without a relay (Wi-Fi off), the chip asks for a paired relay.

## The map on the phone (P1-P5, 2026-12-10)

The stream now opens with a `{ map }` message (`vrg-living-map` v2, from `tools/living/map.js`): the islands, their districts
(depth 1-3) and buildings as rectangles in each island's unit square, with a ground type per building, and (v2, P4) each repo island's import links as pairs of building numbers. Each event carries
`p: [island, u, v, building?]`, where it happened on the map. **No real path travels:** the folder roots stay on the PC, and with
`--no-labels` the island and district names are left out too (the phone then draws the shapes without names). A page that
gets no map (an older server) places events by hash, as before. The legend (Hungarian) is the footer's second row;
a tap hides the footer and the names together.

Walkers (P3) and pulses (P4) are worked out on the phone from the same events, so nothing more travels for them.
Reading aids (P5): the footer gains a seismograph (one column a minute, coloured by the busiest source) and a caption in
Hungarian (the newest notable event, its district and source; `?cap=0` in the link turns captions off). A tap on an island
shows the district there and its last three events; a tap on the sea hides or shows the footer and the names; a double tap
is full screen. The terminal has the same rows; its `c` key turns captions on and off.

The file outline (2026-12-10): once a file has had three edits within ten minutes, an `{ ol }` message carries its outline:
each function's (or heading's) line span and depth, the building to frame (`p`), and which rows the latest edits touched
(`glow`: row, source id, time). Names (the file's and the functions') go only with labels on; the code itself never
travels. `{ ol: null }` clears it after ten quiet minutes. `?ol=0` in the link hides the panel; the terminal's `v` key does
the same there.

## Switches (2026-12-10)

Every ordering feature can be switched off and on, on each screen for itself (`TOGGLES` in `tools/living/core.js`):
térkép (the map; off = the plain columns), táj (the ground's rules and walls), jelek (event signs), élet-minták (the
Game-of-Life patterns), vándorok (walkers and trails), csatornák (import channels), impulzusok (pulses), üledék
(sediment), vázlat (file outline), feliratok (captions), szeizmográf, nevek (names). With all of them off the console is
the bare chaos it started as.

- **Phone:** the ⚙ button top left lists them; the choice is kept on that phone. `?off=terrain,life` in the link starts with
  those off (it wins over the kept choice).
- **Terminal:** keys `1`-`9`, `0`, `s`, `n` (in the list's order; `c` and `v` still work); the footer's switches row shows
  which are on. `--off map,walkers` starts with those off.

## The driver window (step 3)

`tools/driver/run-driver.ps1` redraws one living line every 5 s while a run works (`tools/living/driver-line.js`): the
run's fire strip, minutes against the timeout, tool calls a minute as a sparkline, the last tool, age, other sessions,
context size. `VRG_DRIVER_LIVE=0` keeps the old minute line.
