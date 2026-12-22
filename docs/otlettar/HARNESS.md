# Ötlettér: the harness for the feature wave

> **Frozen copy (Quay, 2026-12-22).** Ötlettér's home is the `hex-tech` repo (§9; still to be created). Until then the
> live code is in [`webagoly-work/tech-service`](https://github.com/webagoly-work/tech-service) `Otletter/` at `main`
> 6319e24, which is also the admin backup. Paths below that point at `Otletter/app/…` describe that copy: in this repo
> only `timeline/`, `mindspace/` and the few files MindSpace needs remain ([`Otletter/README.md`](../../Otletter/README.md)).
> This document is kept here for history; its live version moves with the code.

*Devline Glade, Dev Night 2026-12-19. The architecture that lets up to four feature devlines build Ötlettér at the same
time without colliding. Read it with [`PLAN.md`](PLAN.md) (the product, P0–P7, OT-1…OT-5).*

What exists when this wave starts (all in `Otletter/`):

| Part | State |
|---|---|
| `core/otlettar-core.js` | The store, format `vrg-otlettar` v1 (P1b, devline Dune). 18 tests. |
| `app/` | **New (Glade, P2 core):** the Tér page on the store, with five registries (bodies, inputs, engines, sync, providers) and a stub in each. |
| `legacy/otletter.html` | The prototype, frozen. Read-only for everyone. |
| `timeline/` | The VRG idea timeline (P1a). VRG content, see §6. |

The Founder's direction for this wave (2026-12-19): build P4 **without** the Szótár power words as seed operators; Ötlettér is
**not a VRG project** (§6); vectors 2, 3, 4 (rebuilt), 6, 7, 8 and 9 become real features; P5 gets a design session;
the project's home was to be the **tech-service** repo.
**Changed by the Founder on 2026-12-22:** the home is the **hex-tech** repo; tech-service is the admin repo and backup
(§9, §10).

---

## 1. Module boundaries

```
                 ┌──────────────────────── Otletter/app (the Tér page) ───────────────────────┐
  pointer  ─┐    │                                                                             │
  typed    ─┤    │  inputs registry ──► actions ──► ter.js (the shell) ──► store API (core)    │
  camera   ─┤F3  │                                   │        ▲                 │             │
  voice    ─┘F4  │                                   ▼        │                 ▼             │
                 │                       engines registry (F1, F4)      sync registry (F5 design)
                 │                                   │                 local · served · room  │
                 │                       bodies registry (F2) ◄── renderer (draw-kit)          │
                 │                       providers registry (request-only, F5 design)          │
                 └─────────────────────────────────────────────────────────────────────────────┘
```

- **The store is the only source of truth.** No registry keeps its own copy of an idea. Everything that changes an idea
  goes through `otlettar-core.js` and then `App.commit()` (which saves through the sync adapter and redraws).
- **The shell** (`app/index.html`, `app/js/ter.js`, `app/js/registry.js`, `app/js/draw-kit.js`, `app/js/sound.js`,
  `app/serve.js`) owns the page, the camera, the panels and the render loop. Feature devlines do not edit it; they plug
  in through the registries. If a feature truly needs a shell change, it writes the request into its log as
  `DECIDED:` or asks Tower, and keeps the change to one additive line.
- **Pure first.** Each feature puts its logic in a pure, DOM-free folder with `node --test` tests (`Otletter/engine/`,
  `Otletter/bodies/`, `Otletter/face/`, `Otletter/words/`), and only the thin browser part in `Otletter/app/<registry>/`.

## 2. Data contracts

### 2.1 The store API (`core/otlettar-core.js`, format `vrg-otlettar` v1)

The full list is in the file header and `Otletter/README.md`. What the app and the features use:

| Call | Contract |
|---|---|
| `readStore(obj)` / `readAny(obj)` | The only readers. Unknown `format` / `version` → throws. |
| `newStore()`, `addIdea(s, text, {id, now, title, stage, lane})` | `id` must be capsule-safe (`/^[a-z0-9]{4,24}$/i`) when the app makes it, so a capsule round trip keeps it. The app uses `App.newId()`. |
| `updateIdea(s, id, patch)` | Only `EDITABLE` fields. Stage goes through `setStage`, privacy through `sealIdea` / `unsealIdea`. |
| `setStage(s, id, to)` / `canMove(i, to)` | The lifecycle (Dune's moves). `anchored` and `built` need evidence. |
| `link(s, from, to, kind, inferred)` | Kinds: `dev fork merge trig feed meth look rel fuse`. `rel` is always inferred. |
| `fuse(s, a, b, {text, id})` | Two parents → child with `fuse` links. |
| `rerollBody(s, id, seed)` | "Új test". A `locked` body refuses. |
| `removeIdea(s, id)` | **New (Glade).** Drops the idea and its links; children keep the id in `parents` (the card says "no longer here"). |
| `mergeInto(s, other)` | **New (Glade).** Adds the ideas of `other` that `s` lacks and the links between known ids; returns the added ids. Capsules, rooms and inlets all merge this way. Private ideas of `other` are skipped. |
| `setBody(s, id, {family, form, params, locked})` | **New (Glade).** The only way a feature changes a body: family and form are lower-case ids, `params` an object of at most 1 KB; any other key (`seed`, colours) is refused. A private idea refuses. |
| `toCapsule` / `packCapsule` / `unpackCapsule` / `importCapsule` | The prototype's Időkapszula, byte-compatible. Private ideas never go in. |
| `serialize(s)` | What the app saves (private ideas stay sealed). `exportStore(s)` is for handing over. |
| `publicFeed(s)` | The only view a room, an inlet consumer or a provider may read. |

**Fields a feature may add to an idea** (readStore keeps unknown keys inside `body`, and `EDITABLE` covers the rest):

| Field | Owner | Shape |
|---|---|---|
| `body.form` | F2 may use new keys | A key in the bodies registry. Unknown keys draw as `csillag`. |
| `body.family` | F2 | `'prototype'` (default) or a family id, e.g. `'living-ferro'`, `'living-automata'`. |
| `body.params` | F2 | Family-specific, small (≤ 1 KB), JSON. |
| `tags` | F1, F4 | Strings. F1 uses `eco:*` (cost/value), F4 `src:voice`, `src:typed`. |
| `evidence` kind `note` | F1 | Engine output is **never** evidence of kind `commit/doc/mem/artifact/devline` (OT-4). |

New top-level store keys (like `rooms`, `economics`, `face`) need a **format version bump** (`vrg-otlettar` v2) and a reader
that still reads v1. Only one devline may do that per wave: **F1** owns the v2 bump if it needs one, and the others put
their data in their own files (F3: the face vault, §2.6) or in the idea fields above.

### 2.2 The Tér renderer and the body-plugin interface (`app/bodies/`)

```js
OtletterApp.bodies.register('lang', {
  label: 'láng',                 // shown on the card
  family: 'prototype',           // the family it belongs to
  geometry(rnd, T, idea) {},     // optional: precomputed shape, cached per idea + form (rnd is seeded)
  draw(D, r, a, b, t, e, G) {},  // draw centred at (0,0): D = draw-kit, r = radius px, a/b = colours,
                                 // t = time s, e = energy 0..1, G = geometry()
});
OtletterApp.bodies.chooser = (idea, T) => T.forma;   // F2 may wrap it to pick a family form
```

- `D` (draw-kit) gives `g` (the 2D context, already translated), `A` (the alpha this body gets), `korong` (a lit sprite
  disc), `golyo` (a shaded ball), `mix`, `R3`, `dot`, `nrm`, `cross`, `fib`, `LV`/`HV` (light and half vectors), `SO`/`LI`
  (composite source-over / lighter). The 12 prototype forms are ported verbatim on this kit (`app/bodies/prototype.js`).
- **Budget:** a body draws in ≤ 1 ms at r = 80 px on the laptop (the prototype's are 0.1–0.6 ms). A simulation-backed
  body (F2) steps in `geometry()` / a worker and only *draws* each frame.
- The stage modifies every body the same way, in the shell: seed = 0.8× size, dormant = 45 % alpha and grey halo,
  question = flicker, private = veiled (grey, no text). F1's decay changes `A` through `bodies.alphaOf(idea)` (a hook).

### 2.3 The input layer (`app/inputs/`)

Every input turns its own events into **actions**. The shell is the only thing that applies actions.

```js
OtletterApp.inputs.register('pointer', {
  label: 'Egér és érintés',
  start(ctx) { /* ctx.canvas, ctx.emit(action), ctx.pick(x, y) → {kind:'idea'|'seed', id, seedId} | null */
               return () => { /* stop */ }; },
});
```

| Action | Meaning |
|---|---|
| `{type:'orbit', dx, dy}` / `{type:'zoom', factor}` / `{type:'pan', dx, dy}` / `{type:'hold', on}` | Camera (`hold` stops the drift while a finger or hand holds the space). |
| `{type:'hover', x, y}` / `{type:'tap', x, y}` | Screen point; the shell picks what is under it. |
| `{type:'select', id}` / `{type:'close'}` | Open / close an idea's card. |
| `{type:'drop', text, source}` | A new idea. `source`: `typed`, `voice`, `inlet:<name>`. Becomes `tags: ['src:<source>']`. |
| `{type:'fuse', a, b}` | Two ideas become one (F3's two-hand pinch). |
| `{type:'grab', id}` / `{type:'move', id, dx, dy}` / `{type:'throw', id, vx, vy}` | F3: hold, drag and throw a body (moves `pos.space`). |
| `{type:'seed', id}` / `{type:'hatch', id, seedId}` / `{type:'release', id, seedId}` | Továbbgondolás. |

Inputs never read or write the store. The camera (F3) and the microphone (F4) start only on a press, show that they are
on, and stop when the page is hidden.

### 2.4 The generative engine (`app/engines/`)

```js
OtletterApp.engines.register('offline', {
  label: 'Helyi szabályok', offline: true, inferred: false,
  embody(text, {avoid}) {},          // → body params T (forma, szin, szin2, mozgas, energia, nev, megtestesules)
  seeds(idea, store) {},             // → [{title, text}] (1–5)
  fuse(a, b, store) {},              // → {text, title}
  questions(store) {},               // → [{id, about, text, answers:[...]}]   (F1: P4 questions back)
  rank(store) {},                    // → [{id, score, why}]                    (F1: vector 9, next best idea)
  revive(store, now) {},             // → [{id, why}]                           (F1: vector 6)
  words(input) {},                   // → word-fabricator output                (F4 fork)
});
```

All methods may return a value or a Promise. A missing method falls back to `offline`. **Rules:** every engine is
deterministic for a fixed store and seed (seeded `rnd`), runs offline, never fills evidence, and marks anything it
invents as `inferred` (links) or `stage: 'seed'` (ideas). An online engine (Claude, OT-4) registers with
`offline: false, inferred: true` and runs only on the Founder's press. **No Szótár power words** as seed operators
(the Founder's direction, 2026-12-19).

### 2.5 The sync seam (`app/sync/`)

```js
OtletterApp.sync.register('local', {
  label: 'Ez a böngésző',
  load() {},            // → store JSON or null
  save(text) {},        // the serialize() text
  // rooms (F5 design, not built): join(roomId, {onRemote}), leave(), push(change)
});
```

Built: `local` (localStorage key `vrg.otlettar`) and `served` (`serve.js` keeps `GET/PUT /app/api/store` in a file named
by `--store`; `GET /app/api/info` → `{ format: 'otletter-serve', version: 1, store }` tells the page which one to use). Stub: `room` (throws "not built: shared rooms are F5's design"). A room only ever receives `publicFeed` /
`exportStore` data: private ideas never leave the machine (OT-5).

### 2.6 The face vault (F3)

Face landmarks are biometric data. They live **outside the store**, in their own file / localStorage key
(`otletter.face`), format `{ format: 'otletter-face', version: 1, kdf, iterations, salt, check, sealed }`, encrypted with
the store's PIN scheme (PBKDF2-SHA256 → AES-GCM-256, the same code path as `sealIdea`: `const key = await O.setPin(vault, pin)` puts a salt of its own in `vault.privacy`, then `O.encryptJSON(key, data)` / `O.decryptJSON(await O.deriveKey(vault, pin), box)`; tested in core). Opt-in, deletable with one
button, never in a capsule, an export, a room, a provider request or the Stack. What it does and does not secure is
written on the page (F3's spec).

### 2.7 The external provider seam (`app/providers/`, request-only)

The Founder's direction (2026-12-19): the Data Vault becomes a silent, private, two-way service provider for Ötlettér
(and later projects). **Not built this wave**: F5 designs it. The seam exists now so nothing has to be restructured:

```js
OtletterApp.providers.register('data-vault', {
  label: 'Data Vault',
  kinds: ['cell', 'block', 'build'],           // what may be asked for
  request(kind, spec) {},                      // → Promise<{ticket, status}>; the stub refuses: "not connected"
  status(ticket) {},
});
```

**Guard (required).** Ötlettér's side has **no ability, tool or skill to build from Data Vault cells**. It can only send a
*request* (a cell, a building block or a full software build) in a form the Data Vault's delegated representative agent
understands, and receive a result (a Pages URL over https, or an APK version). The DV representative is a separate,
isolated agent handler with online access, distinct from the Data Vault's inner agents. A request carries only
`publicFeed`-level data.

### 2.8 UI slots and the shell's hooks

A feature never edits `index.html` or `ter.js`. It reaches the page through:

| Hook | What it gives |
|---|---|
| `OtletterApp.ui.header` | The header's button row (before Csillagtérkép): a feature appends its own button (F3 "Kamera", F4 "Mikrofon"). |
| `OtletterApp.events.on('card', ({idea, slot}) => …)` | Fired each time the card opens or refreshes; `slot` (= `OtletterApp.ui.card`) is emptied first, so a feature appends its controls for that idea every time. |
| `OtletterApp.events.on('commit', store => …)` | Fired on every change, before the (debounced) save: redraw anything a feature shows. |
| `OtletterApp.ter.apply(action)` | The one way to change the space from an input (§2.3). |
| `OtletterApp.ter.commit()` / `.say(text)` | After a feature changed the store through a core call (e.g. `setBody`): drops the body and geometry caches, refreshes an open card, saves; `say` puts a short message in the status line. |
| `OtletterApp.ter.store` / `.selected` / `.screenOf(id)` / `.camera` / `.pick(x, y)` | Read-only views for inputs and checks. |

Styles a feature needs go in its own CSS file, loaded from its entry script, with class names prefixed by the feature
(`.f3-…`). The browser check proves the card slot (filled by a listener, emptied on the next card).

## 3. File-ownership map

One owner per path. A devline edits only what it owns; it may read everything.

| Path | Owner | Notes |
|---|---|---|
| `Otletter/core/**` | **Tower** (frozen this wave) | Additive changes only, by a Tower-approved request; F1 may bump to v2 (§2.1) in `core/` with Tower's OK in its brief. |
| `Otletter/app/index.html`, `app/js/**`, `app/serve.js`, `app/fonts/**`, `app/test/*.test.js`, `app/tools/**` | shell (Glade; later Tower) | Not edited by feature devlines. |
| `Otletter/app/bodies/index.js`, `app/bodies/prototype.js` | shell | The loader and the 12 prototype forms. |
| `Otletter/app/bodies/living/**`, `Otletter/bodies/**` | **F2** | Ferro patterns and automata as body families. |
| `Otletter/app/engines/index.js`, `app/engines/offline.js` | shell | The loader and the offline engine. |
| `Otletter/app/engines/generative/**`, `Otletter/engine/**` | **F1** | P4, decay and revival, idea economics. |
| `Otletter/app/engines/words/**`, `Otletter/words/**`, `Otletter/forks/szoforma/**` | **F4** | The word-combining fabricator and its fork page. |
| `Otletter/app/inputs/index.js`, `app/inputs/pointer.js`, `app/inputs/typed.js` | shell | |
| `Otletter/app/inputs/camera/**`, `Otletter/face/**` | **F3** | Kézjel gestures, the face point grid, the face vault. |
| `Otletter/app/inputs/voice/**`, `Otletter/forks/assistant/**` | **F4** | Speech-to-text capture, the voice-assistant fork. |
| `Otletter/app/sync/**`, `Otletter/app/providers/**` | shell (stubs) | F5 designs; a later devline builds. |
| `Otletter/docs/**` (in hex-tech; today `docs/otlettar/`) | shell + **F5** | F5 writes `P5-INLETS.md`, `ROOMS.md`, `PROVIDER.md`. Others write only their own `docs/<feature>.md`. |
| `Otletter/adapters/vrg/**` | nobody this wave | The only place VRG code may be imported (§6). |
| `Otletter/legacy/**`, `Otletter/timeline/**` | frozen | |
| `Otletter/README.md` | shell | Each feature adds its section through its own `docs/<feature>.md`, linked by Tower at merge. |

Each registry folder's `index.js` (owned by the shell) already loads one stub per feature (`bodies/living/index.js`,
`engines/generative/index.js`, `engines/words/index.js`, `inputs/camera/index.js`, `inputs/voice/index.js`). A feature
devline **replaces its own stub**, and loads any further files from it with `OtletterApp.use(base, [files])`. So no two
devlines ever edit the same file.

## 4. Shared test commands

```
node --test "Otletter/core/test/*.test.js"     # the store: 20 pass (17 + 3 skipped outside the Planner repo)
node --test "Otletter/app/test/*.test.js"      # the shell: registries, offline engine, serve.js API, contracts: 10 pass
node Otletter/app/serve.js                     # http://127.0.0.1:8127/app/  (127.0.0.1 only; --port, --store <file>)
node Otletter/app/tools/browser-check.js       # headless Edge/Chrome over CDP, no dependency: 22 checks (drop, fuse,
node Otletter/app/tools/browser-check.js --store   #   seeds, hatch, new body, stage, card slot, delete, capsule round trip,
                                                   #   reload keeps the store, mouse click + drag, star map, no page errors)
```

(Node 24 takes a glob, not a folder, after `--test`. Helpers live in `tools/`, never in `test/`, so `--test` does not
run them.) Each feature adds `node --test "Otletter/<its folder>/test/*.test.js"` and lists it in its report; a feature
with a page part extends `browser-check.js` with a copy in its own folder (`app/<registry>/<feature>/check.js`). **The suite of every merged
feature must stay green** in every later devline (baseline at start, compare at end, as the Torony protocol says).
`app/test/contracts.test.js` loads every registry stub and checks the interfaces above; a feature that changes an
interface without updating HARNESS.md fails it.

## 5. Running in parallel

- **At most four feature devlines at once** (memory and the Tower's attention), **staggered**: F1 starts first; its **B1
  is the move into hex-tech** (§9); Tower merges that B1 before F2, F3 and F4 start, so they all base on a `main` that
  already has `Otletter/`. F5 is design-only and can run any time (it stays on the Planner repo if Tower prefers).
- Suggested order after the move: F2 and F3 together (bodies and camera touch different registries), then F4, with F1
  continuing. F3 and F4 both use the microphone/camera permission prompts: they never run their browser checks at the
  same moment on the same machine.
- No devline merges. Each pushes only its own `dn/<name>` branch.

## 6. The non-VRG rule

Ötlettér is **not a VRG project**; it is developed in the shared repos for easy access.

- `Otletter/app/**`, `Otletter/core/**`, `Otletter/engine/**`, `Otletter/bodies/**`, `Otletter/face/**`,
  `Otletter/words/**`, `Otletter/forks/**`: **no VRG imports.** No `require`/`import`/`<script src>`/`fetch` of anything
  outside `Otletter/` (no `shared/`, `Mobile/`, `MindMap/`, `Stack/`, `launcher/`), and no VRG names in the UI.
- **Copying the Founder's own code is allowed** (e.g. the Kézjel JS engine `Mobile/gesture/engine.js` for F3, Living
  Space's `src/ferro3d.js` / `src/automata.js` for F2): it is copied into the feature's folder with a provenance line
  (source repo, path, commit) and from then on it is Ötlettér's code. Third-party code keeps its notice (MIT/BSD).
- VRG connections (the Stack's I layer, MindMap, START / catalog, the Archive, VRG Mobile, the idea timeline) live only
  in `Otletter/adapters/vrg/**`, which the app never loads by default. Today's VRG-flavoured parts: `timeline/` (VRG's
  idea history: VRG content, it stays in the Planner repo) and the core's `importTimeline` / `toMindMap` (format code
  with no imports; moving them to `adapters/vrg` is a v2 question for Tower).
- Fonts are local copies with their licences in `app/fonts/` (Inter, OFL). **Syne** (the prototype's headline font) is
  not on this machine and there is no network: the heading falls back to Inter 600 until a devline with network fetches
  Syne (OFL) into `app/fonts/` (To confirm).
- A check (`app/test/contracts.test.js`) greps the non-VRG folders for forbidden paths and fails on one.

## 7. Risks

| Risk | Guard |
|---|---|
| Two devlines edit the shell or a registry index. | The stubs exist now (§3); the contracts test fails on a missing stub. |
| The store format drifts (two devlines add top-level keys). | Only F1 may bump to v2; others use idea fields or their own files (§2.1). |
| Face data leaks into a capsule, export, room or provider. | Separate file and format (§2.6); F3 adds a test that greps every exporter's output for the face key. |
| An engine invents evidence, or calls the network silently. | §2.4 rules; F1's tests assert no `fetch` without the switch (P4's test). |
| Memory: four devlines plus browsers on the laptop. | At most four, staggered; browser checks headless, one at a time. |
| The move to hex-tech races the feature branches. | F1's B1 is the move and is merged before F2–F4 start (§5, §9). |
| A body or simulation is too slow. | The 1 ms draw budget (§2.2); sims step off the frame. |
| The Data Vault provider gains build powers on Ötlettér's side. | The guard in §2.7; F5's design names the request format and the refusal path. |
| Admin-only content reaches hex-tech, where invited users can read it (history included). | §10: the sync runs one way only, hex-tech → tech-service; admin files are committed in tech-service only. |
| A `hex-key` repo is taken as proof of who someone is. | §10: access goes by the GitHub account on the access list, never by a repo's name or content. |

## 8. What each feature devline gets

The five specs (F1–F5) are JSON files in the Dev Night state folder of devline Glade
(`state/2026-12-19/Glade/harness/F1.json` … `F5.json`), each with: `tags`, `repo`, `base`, `task`, `return`, `may`,
`effort`, `plan`, `adddir`, `model`, `effortLevel`, `timebox`. Every spec bases on this devline's work: in the Planner
repo `dn/glade`; in hex-tech `main` after F1's B1 has copied it there. The JSON files were written before
2026-12-22 and may still name tech-service as the home: correct them before F1 starts.

## 9. Home: hex-tech (the Founder's decision, 2026-12-22)

**Ötlettér's project home is the hex-tech repo**, the main address of the project, as a **folder of its own:
`Otletter/`** (the same name as here, so every path in this document, the tests and the specs stays valid). It replaces
the direction of 2026-12-19, which named tech-service. The Founder creates and controls hex-tech; as of 2026-12-22 it is
still to be created.

**Before the move:** the Founder creates hex-tech as a private repo with a first commit on `main` (a README is enough,
so that a worktree can branch from it), and it gets a Dev Night name and a backup path.

**The move** (F1's B1):
1. In a hex-tech worktree on F1's branch (based on `main`), copy from the Planner repo's `dn/glade` (after Tower's
   merge: `main`):
   - `Otletter/core/`, `Otletter/app/`, `Otletter/legacy/`, `Otletter/README.md`, `Otletter/.gitignore` → `Otletter/`
   - `docs/otlettar/*.md` → `Otletter/docs/` (relative links fixed: `../docs/otlettar/X.md` → `docs/X.md`)
   - **not** `Otletter/timeline/` (VRG content, §6): it stays in the Planner repo, and so does a stub `Otletter/README.md`
     pointing to hex-tech.
   Before copying, `node Otletter/app/tools/rehearse-move.js` (in the Planner checkout) does exactly this copy into a
   temporary folder and runs both suites there: core 17 pass + 3 skipped (the three that compare with VRG's real
   timeline; the rest run on the neutral fixture `core/test/fixtures/garden-timeline.js`), app 10 pass.
2. Run `node --test "Otletter/core/test/*.test.js"` and `node --test "Otletter/app/test/*.test.js"` there; both green
   (core with the 3 skips above).
3. Commit as one commit "Otletter: moved from vrg-toolset <commit>"; push F1's branch; Tower merges it to hex-tech `main`.
4. After that, Ötlettér changes land in hex-tech only. The Planner copy is frozen (a later Tower step can delete it
   and leave the stub README).

**Why hex-tech:**
- Ötlettér is not VRG: the non-VRG rule becomes a repo boundary, not just a lint.
- Users can be invited to hex-tech without seeing anything in tech-service, because GitHub grants access per repo.
- The cost is one more remote, backup and Dev Night setup.

## 10. The repos around the project (the Founder's decisions, 2026-12-22)

| Repo | Role | Controlled by | Who gets in |
|---|---|---|---|
| `hex-tech` | The main address and the only source of truth for the app | The Founder | The Founder; later invited users |
| `webagoly-work/tech-service` | Admin level: the access list, admin tools, a backup copy of hex-tech | The Founder | The Founder only |
| `<user>/hex-key` | One user's own space, on that user's own GitHub account (later) | That user | That user, and whoever they invite |

- **The sync is one-way: hex-tech → tech-service.** The copy in tech-service is never edited by hand and never flows
  back. This replaces the two-way mirror of 2026-12-19, which assumed one repo per user.
- **Admin-only content lives in tech-service only**, outside the copied folder, and is never committed to hex-tech:
  anyone with access to hex-tech can read its whole history.
- **Verified access goes by the GitHub account**, not by the repo: the Founder puts the username on the access list or
  invites it to hex-tech. Anyone can create a repo called `hex-key`, so having one proves nothing.
- **A `hex-key` repo holds** its user's profile, settings and shared (`publicFeed`-level) ideas. It never holds
  passwords, tokens, private ideas or the face vault, and its README says so.

Not built yet: the sync tool, the access list and the `hex-key` template. Ötlettér stays **copyable as one unit**, so
none of them needs a restructure:
- Everything it needs is inside `Otletter/`: code, tests, docs, fonts, `serve.js`. No path outside it is referenced
  (the non-VRG check enforces it, §6).
- A future `Otletter/project.json` (`{ "format": "otletter-project", "version": 1, "home": { "repo": "hex-tech",
  "path": "Otletter" }, "backup": { "repo": "tech-service", "path": "<folder>" } }`) names the home and its backup; the
  sync tool reads it and copies in that one direction.
- Per-user data (a store, a face vault) is never in hex-tech or tech-service: `serve.js --store <file>` points outside it, and
  `Otletter/.gitignore` keeps `*.store.json` and `.data/` out.

## 11. To confirm (from this harness)

- The GitHub account that hex-tech is created under (`webagoly-work`, like tech-service, or another).
- Whether `Otletter/mindspace/` (added 2026-12-21, after this harness) moves too: the copy list in §9 does not name it.
- Whether the Planner copy of `Otletter/` is deleted after the move, or kept frozen with a stub README.
- Syne: fetch it (OFL) into `app/fonts/` in a devline that has network, or keep Inter for headings.
- The Ferrocell "word-based fabricator mockup" was **not found** (Glade's log lists every place searched). F4 designs an
  original mechanic from scratch unless the Founder points to the mockup.
- Whether the core's VRG-format importers (`importTimeline`, `toMindMap`) move to `adapters/vrg` in v2.
