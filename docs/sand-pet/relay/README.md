# Sand pet relay

A small Cloudflare Worker that lets one open developer-view page show its hand to up to four others, live.
GitHub Pages only hands out files, so two devices on the page cannot reach each other without it.

- **What it passes:** the 21 hand points, about 20 times a second, sealed by the page (AES-GCM, key made from the
  pairing code). Never the camera picture.
- **What it knows:** the room's name, which is a hash of the pairing code, and who is connected. It cannot read the
  points and keeps nothing.
- **Rules:** one sender and at most four watchers a room; messages of at most 2 KB, 40 a second; only pages served
  from `https://webagoly-work.github.io` (and `localhost`, for the checks) are let in.

Deployed as the Worker `sandpet-relay` (Durable Object class `Room`, binding `ROOMS`). Its address is in
`../devview/relay.json`; the developer view's build copies that to the site as `live.json`.

To deploy again after a change: upload `worker.js` as the module of `sandpet-relay` with the binding
`ROOMS -> Room` (through the Cloudflare dashboard, `wrangler deploy`, or the API). No migration is needed
after the first deploy unless the class is renamed.

Checks: `node docs/sand-pet/devview/test.mjs` runs the room's rules against stand-in sockets. The Worker on
Cloudflare itself was not reached from the cloud session that wrote it (its network does not allow the host).
