# Ötlettér

One idea store for the VRG work, seen through several views. The plan and the Founder's decisions (OT-1 … OT-5) are in
[`docs/otlettar/PLAN.md`](../docs/otlettar/PLAN.md). This folder holds P0, P1 and the core of P2 (the Tér on the store). The
architecture for the feature wave, and the rules every feature devline follows, are in
[`docs/otlettar/HARNESS.md`](../docs/otlettar/HARNESS.md). Ötlettér is not a VRG project: nothing here loads anything from
outside `Otletter/`, and its home is moving to the tech-service repo (HARNESS §9).

| Folder | What it is |
|---|---|
| `app/` | **The Tér** (P2 core): the prototype's look and offline features on the store. Open it with `node Otletter/app/serve.js` → http://127.0.0.1:8127/app/. Five registries (bodies, inputs, engines, sync, providers) with a stub per feature devline. |
| `legacy/otletter.html` | The Ötlettér prototype as it arrived (P0): the original source creation. Not changed; the core reads its body code in a test. |
| `mindspace/mindspace.html` | **MindSpace**: our own one-page copy of the prototype, the workline we change (named apart from the original on the Founder's word, 2026-12-21). Apart from its additions (below, each off until switched on), it differs from the original only in its name and its browser storage keys (`mindspace`, `mindspace-hang`), so the two never share or overwrite each other's ideas. Capsules keep the original format (`tipus: 'otletter'`), so either page opens the other's. Serve it (`node Otletter/app/serve.js` → http://127.0.0.1:8127/mindspace/mindspace.html); from `file://` nothing is saved. |
| `mindspace/` (the rest) | MindSpace's own layers ([`mindspace/README.md`](mindspace/README.md)): the **Original** theme (the source page's look as tokens; Aurora and Öltöny Hex to choose on the switchboard or with Shift+T, [`DESIGN.md`](mindspace/DESIGN.md), a specimen page), the frontend/backend switches (every frontend change starts off; Alt+Shift+M opens the switchboard), the file-type nodes (821 extensions → 32 categories → 31 bodies), and the file panel (drop or pick files in, re-read them, export in seven formats, a PNG or SVG picture of the space; the whole atlas as a ZIP from the specimen). Beside it **Öltöny Hex**, our own theme (`themes/oltony-hex`, key H in the page) with its own 32 Hex file bodies, and the 2D view (D). `node --test "Otletter/mindspace/test/*.test.js"`: 64 tests. |
| `timeline/` | The VRG idea timeline, copied from `notes/idea-timeline` and brought up to 2026-12-19: `data.js` (the rows), `build.js` (the MindMap layout), `heights.json` (measured bubble heights), `out/VRG_idea_timeline.mindmap.json` (open it in the VRG MindMap). |
| `core/otlettar-core.js` | The store (Ötlettár): format `vrg-otlettar` v1. Pure JS, no DOM; a page gets `window.Otlettar`, Node gets `require()`. |
| `mindspace/gizmos/` | MindSpace additions, one file each, loaded after the page. They are off until switched on by hand, so the page looks exactly like the original until then. `hooks.js` is the bus they share, `hexfx.js` is Öltöny Hex in the space (H, Shift+H), `sik.js` the 2D view (D: time across, lineage down, the selected idea in the middle), `raj.js` is the Raj (swarm, R). Tests: `node --test "Otletter/mindspace/test/*.test.js"`. |
| `core/test/` | `node --test "Otletter/core/test/*.test.js"`: 20 tests. Without `timeline/` (in tech-service) the three that compare with the real VRG timeline skip, and the rest run on the neutral fixture `core/test/fixtures/garden-timeline.js`. |

## MindSpace additions

The page itself stays as it came, apart from a few invisible hooks: `window.MindSpaceHook.frame(ctx)` is called once a frame, after the bodies are drawn and before the front motes (screen coordinates, the projected bodies, the threads, the selection), and `window.MindSpaceHook.event(name, data)` on `csendul` (born or touched), `valaszt`, `bezar`, `torol` and `fuzio`, and `window.MindSpaceHook.body(...)` before each body is drawn (an add-on may draw it instead). `gizmos/hook.js` lets several add-ons share them (`MindSpaceHook.add(kind, fn)`), and `window.MindSpacePage` is a read-only bridge to the page's ideas and functions. A hook that throws never stops the page. The full layer map is [DESIGN.md §16](mindspace/DESIGN.md#16-layers-how-it-stays-modular). No addition draws anything or changes behaviour until it is switched on.

**Raj (`gizmos/raj.js`)**: silvery dust that lives around every body and along every thread, as small flocks that behave on their own and answer the hand.

- **R** switches it on and off (remembered in `mindspace-raj` and in the switchboard's `gizmo.raj`); `?raj` or `#raj` in the address switches it on. **Shift+R** pins one behaviour for every flock, then the next, then back to free. Keys are ignored while typing.
- One flock per idea (26–50 specks, by the idea's energy) and per thread (up to 30 threads, 14 specks, 22 for a fused one); 1500 specks at most.
- Eight behaviours, and a free flock drifts from one to another by weighted rules, so it is never quite the same: `kacsa` ducklings in a line after a leader, `hal` a school of fish (boids), `meh` bees in figure eights, `legy` flies darting and landing, `magnes` dust on the field lines of a slowly turning dipole (the hand is a pole), `kvantum` a jittering orbital cloud that tunnels, leaves ghosts and calms when looked at, `kering` orbits under softened gravity, `kod` a mist that keeps re-forming its shape (along a thread, a ribbon).
- Events: a new idea is born inside a forming mist; a fusion turns the parents' flocks into ducklings that follow the child; touching an idea sends a ripple; deleting one throws its dust off as fading strays; a tap on empty space swats everything near it; typing an idea lifts a few specks out of the dock.
- Tuning without editing the file: `MindSpaceRaj.rules` (next-behaviour weights, durations, blend, chaos, counts) and `MindSpaceRaj.phys` (damping, top speed, brightness per behaviour). `MindSpaceRaj.stats()` and `peek(key)` read the state; `lock(name)` pins a behaviour.
- Cost: about 0.6 ms a frame with 470 specks.

## The Tér (`app/`)

```
node Otletter/app/serve.js                      # http://127.0.0.1:8127/app/   (the store: this browser's localStorage)
node Otletter/app/serve.js --store D:/my.store.json   # the store in a file on this machine (keep it outside the repo)
node --test "Otletter/app/test/*.test.js"       # registries, offline engine, serve.js, the harness contracts
node Otletter/app/tools/browser-check.js        # headless Edge/Chrome: 22 checks, from the first drop to a reload and a mouse click
node Otletter/app/tools/rehearse-move.js        # copies what moves to tech-service into a temp folder and runs both suites there
```

What it does, all offline: drop an idea in the dock and it gets its body (the prototype's 12 forms, drawn by the same code);
light threads join related ideas and strong ones show fusions and hatched seeds; **Összeolvasztás** fuses two ideas into
a child; **Továbbgondolás** grows three seeds (start small, reverse it, who would miss it) that can be hatched or
released; **Új test** re-rolls a body; the card moves an idea along the lifecycle (seed → idea → …); the **Csillagtérkép**
searches everything; the **Időkapszula** packs the space (or one idea) in the prototype's own format and unpacks one into
this space without doubling anything; the **Hangtér** is the prototype's soundscape. Private ideas float as veiled bodies;
their PIN unlock in the page is a later step. A page served by the same origin imports the prototype's own `otletter`
list once, if its store is empty.

The headline font is Syne in the prototype; it is not on this machine and there is no network, so the heading falls back
to the local Inter (HARNESS §6).

## The timeline

```
node Otletter/timeline/build.js     # writes out/VRG_idea_timeline.mindmap.json and prints the checks
```

232 points in 16 lanes, 308 links. Every point dated after 2026-11-01 carries evidence: a commit hash (vrg-toolset unless a
repo name precedes it: `data-vault-lf`, `living-space3d`, `torony`, `vrg-share`), a doc path, a Dev Night state path or a
memory note (`mem:`). Where the record does not say why something happened, the row is a **Q** (open question) and waits for
the Founder's answer. Personal lines and client jobs are left out on purpose. `notes/idea-timeline` stays as it was on
2026-11-02.

## The store

```js
const O = require('./core/otlettar-core.js');
const s = O.readAny(json);            // a store, a prototype capsule or list, a MindMap map or a timeline dataset
O.readStore(obj);                     // only { format: 'vrg-otlettar', version: 1 }; anything else is refused
const i = O.addIdea(s, 'Egy új ötlet'); // stage 'seed'; its body comes from its text
O.setStage(s, i.id, 'idea');          // seed → idea → anchored → built; dormant and question on the side
O.addEvidence(s, i.id, 'commit', 'abc1234'); // anchored and built need evidence
O.link(s, a, b, 'feed');              // dev fork merge trig feed meth look, rel (always inferred), fuse
O.toMindMap(s).doc;                   // the timeline layout, the same as build.js gives
O.toCapsule(s);                       // the prototype's Időkapszula; O.packCapsule() makes its base64url text
```

`bodyOf(text, seed)` is the prototype's offline body (`helyiTest`) unchanged, so an idea looks the same here and in the
prototype. `seed` null is a freshly dropped text; a seed is the "Új test" re-roll.

## Private ideas and the PIN

An idea can be made private behind a **4- or 6-digit PIN** the Founder chooses (`setPin`, then `sealIdea`). Its text,
title, seeds, evidence, fate and tags are encrypted (AES-GCM, with a key made from the PIN by PBKDF2-SHA256, a random salt
per store and 310 000 rounds). Only its body form, its date, its stage and its lane stay readable, so it still floats in
the space as a veiled body. The PIN and the key are never saved. A private idea is never put into a capsule, an export,
a MindMap map, the timeline rows or the public feed (the Stack, a shared room, an artifact).

**What a short PIN protects, and what it does not.** A 4-digit PIN has 10 000 possible values, a 6-digit one a million.
The many rounds slow each guess down, but someone who has a **copy of the store file** can still try every PIN on their own
computer: a 4-digit PIN falls in minutes, a 6-digit one in hours to a day or two (faster with a graphics card). So the PIN keeps a private idea safe from a
glance at the screen, a shared screen, an accidental export and a capsule sent to someone. It does **not** keep it safe
from a person who has the store file and wants to break it. Keep the file where only you can reach it. A longer
passphrase can be added later for ideas that need more.

A forgotten PIN cannot be recovered: the sealed ideas stay sealed.
