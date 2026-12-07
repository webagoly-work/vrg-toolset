# VRG Mobile on its own: the independence rehaul (plan)

*2026-12-07, cloud session. The Founder's ask: many Mobile features were built with the PC and the Desktop as the
default focus. The PC stays the overall goal, but every Mobile feature should **work by default as an independent
phone function**. Whatever leans on the PC relay should keep working, as far as is logical and feasible, **with no
live PC connection at all**. This file is the review, feature by feature, and the rehaul plan built from it. Nothing
here is built yet. The open decisions are D-192 … D-199 (§6). Answer them before M76 starts.*

## 0. The short answer

The phone is more independent than its surface suggests. The problem lies mostly in the **frame and the defaults**,
not the features:

- **Already phone-only, in full:** the Sketcher (survey, solver, cameras, Jegyzőkönyv PDF, Szobadoboz, Síkmérés,
  Körkép), Füzet, Jegyzetek (local-first, with a sync queue), Csipogó, Tárgykereső, Óra, Radar, Időjárás, Böngésző,
  Hálózat, Post-it, and Légegér's Bluetooth HID layer.
- **Read data the PC or CI publishes, and keep a copy offline:** Archívum, Kódváros, Rétegverem, Gömb, Workflow Kit,
  the web apps and Átnézés. The **first** open, though, needs GitHub (and a sign-in, because the repo is private).
- **Blocked screens without a paired PC:** Localhost, Indítópult, Átadás, Képernyő, PC ablakok, Mező, and the PC
  half of Claude. Each shows its own copy of a blocking `Gate()`. Action items are lost (Átadás even deletes the
  staged file when the upload fails), and none of them except Átnézés keeps its last state.

What makes the app *feel* PC-first:
1. `Need` (kit-core `Feature.kt:16`) is one flat set. A feature cannot say that the relay is an **optional
   extra**. Several values are wrong too: Légegér lists `RELAY`, Térkép lacks `GITHUB`. The values are display only:
   no tile checks them at runtime.
2. There is no shared outbox. `ReviewQueue` (`Review.kt:154`) and the Notes `Outbox` (`Notes.kt:127`) are the
   only two, so every other action meant for the PC or for GitHub is fire-once.
3. There is no shared mirror. City, Stack, Archive and Apps each copy the same `XSync` downloader. Nothing is
   bundled in the APK, although the Gradle copy-task pattern already exists (Sketcher, noteskit, Weather config).
4. Pairing is the frame's centre of gravity:
   - the top bar's QR button lives in `feature-pair`;
   - the Fényjel shell's Vezérlőpult falls back to Légegér and "Nincs párosított PC";
   - home page 6 is all PC tools;
   - Tárgykereső, Óra and Radar (fully independent) are buried on page 7;
   - there is no first-run flow at all.
5. The relay dials **one** URL (`ShellSettings.relayUrl`). The phone's own relay (Hálózat) hijacks that same link.

**The rehaul in one line:** make independence a property of the **frame** (capabilities, an outbox, a mirror, an
add-on gate), then move each feature onto it in four waves. No feature loses a PC function; the PC becomes a layer
that switches on when present.

## 1. The model: three layers per feature

Every feature gets the same three-layer shape. The catalogue records which layers it has.

| Layer | Hungarian label | Meaning | Rule |
|---|---|---|---|
| **Core** (Mag) | — | What works on the phone alone, offline, with no sign-in | Every feature opens to its core. A feature with no core goes into the PC group (§4.4) and is hidden from the home until a PC is paired (D-192). |
| **Online** (Szinkron) | ⟳ | GitHub, the internet, CI-published data | Optional. The data comes bundled in the APK or from the last copy kept; writes go through the outbox. The GitHub sign-in becomes "Szinkron fiók", not an entry ticket (D-196). |
| **PC** (Kiegészítő) | 🖥 | The paired PC's relay | Optional. Shown as a strip at the top or bottom of the screen with its state, never as a blocked screen. Actions taken while it is away go to the outbox, with a TTL (D-193). |

**Acceptance rule, the "Repülő-teszt":** a fresh phone in airplane mode, with no pairing and no GitHub sign-in,
opens every tile on the home and each one shows something useful, never a blank screen or a blocking gate. This
becomes a standing item in every WP's "Telefonon ellenőrizni" list, and a kit-core test guards the data side of it
(§3, M76).

## 2. The review, feature by feature

Columns:
- **Today**: what happens with no PC and no sign-in.
- **Target**: the independent version.
- **Feasible**: full / partial / none (for the PC part).
- **WP**: where the work goes (§3).

### 2.1 Features that control or reach into the PC (relay)

| Feature | Today | Target (core · online · PC add-on) | Feasible | WP |
|---|---|---|---|---|
| **Légegér** (`airdeck`) | BT HID works in full; relay tiles do nothing and show "Nincs relé kapcsolat — ⚙ → Relé" | Core = HID (mouse, keys, dictation, media, touchpad toward another phone). The relay tiles (camera mode, Planner / Kódváros state, screenshot, `launch.run`) appear only under the 🖥 strip. Relay settings move out of Légegér ⚙ into Beállítások → Kiegészítők. `needs`: core {BLUETOOTH}, add-on {RELAY}. | full | M79 |
| **QR párosítás** (`pair`) | The scanner works; pairing needs the relay | Split it. **QR beolvasás** becomes a kit core service (ScanCode: `vrg://` links, Eszközök requests, Custom Tab), and the top bar's button calls it directly. **Párosítás** becomes one action inside Beállítások → Kiegészítők → PC. | full (scanner) | M76 / M79 |
| **Beállítások** (`settings`) | Works; lists paired PCs | Gains **Kiegészítők** (the PC relay: addresses, Discovery, flags overview, pair / unpair; the phone relay) and **Kimenő** (the outbox, §3 M77). An unpair of an offline PC is queued. | full | M77 / M79 |
| **Hálózat** (`net`) | Fully phone-only | No change to its function. The phone relay stops hijacking the PC link once Relay holds more than one link (D-198). | full | M79 |
| **Átadás** (`drop`) | Blocked gate; a share waits 15 s and fails; **a failed upload deletes the staged file** (`DropFeature.kt:310-313`) | Core = a **local board**: everything shared to "PC-re" is kept in `filesDir/drop/out` with its SHA-256, listed as *Várakozik*, re-shareable to any app (share sheet), plus a clipboard history. Add-on = upload when the PC is trusted (the sha makes it idempotent), board downloads, `clip.set` (last wins). Phone-to-phone: D-197. | full (core) · partial (delivery) | M80 |
| **Indítópult** (`launch`) | Blocked gate; nothing kept | Core = the last `launch.list` kept on disk (grid shown with its date), plus a log-tail cache. Add-on = live state, and a queued **"Indítás, ha a PC elérhető"** with a TTL and a confirm on reconnect (D-193). `Launch.validId` and the PC's registry check make a replay safe. | partial | M81 |
| **Localhost** (`ports`) | Blocked gate | No phone meaning on its own. Goes into the PC group (D-192). Its core becomes the last list kept, read-only. The `ports.list` → proxy probe, today copied in Térkép, SiteFront and Időjárás, becomes one kit call (`PcPorts.proxy(port)`). | none (by nature) | M79 |
| **Képernyő** (`screen`) | Blocked gate | No phone meaning. PC group, hidden until paired. At most it shows Légegér's last screenshots (`cache/shots`). | none | M79 |
| **PC ablakok** (`pcwin`) | Blocked gate | PC group. Its core = recently viewed previews kept read-only. Queued `files.copy` only if the relay accepts place-relative paths (the handles are not durable). | partial (cache) | M81 |
| **Claude** (`claude`) | The app card works; the PC card is gated | Core = the app card, plus claude.ai/code links. Add-on = the PC's Remote Control sessions, and a queued "indítsd el, ha a PC elérhető" for `claude.start` that notifies with the link. | full (core) | M81 |
| **Mező** (`mezo`) | Blocked gate; an offline answer is dropped | Core = the last mirror kept, with its time (read-only). Answers are queued like `ReviewQueue`: the sha binding already makes a stale answer safe, because the PC refuses it and the card returns. | partial | M81 |
| **Átnézés** (`review`) | **The model to follow**: list and bodies cached, answers queued | Fill the gaps: queue `review.seen` and `review.request`. `driver.start` is not queued (it is time-bound) and is shown greyed instead. Move `ReviewQueue` into the kit outbox. | full | M77 / M81 |

### 2.2 Features that follow the work online (GitHub)

| Feature | Today | Target | Feasible | WP |
|---|---|---|---|---|
| **GitHub fiók** (`account`) | Entry point for every online feature | Renamed in purpose: **Szinkron fiók**. Nothing in §2 needs it for a first open any more (D-196). | — | M78 |
| **Frissítés** (`update`) | Needs a token or guest mode | Stays online by nature. Gains the APK's own "sideload from a file" path (an APK received through Átadás or Downloads, sha256 checked against `update.json` when there is one). | partial | M84 |
| **Haladás** (`pulse`) | **No disk cache**: blank after a restart offline | Keep the last `PulseView` on disk, shown with its date. Live data stays online. | partial | M84 |
| **Kódváros** (`city`) | Cached per branch, but the first open needs GitHub | Bundle main's `city.html` at release time (the release workflow runs `CodeCity/scan.js`). Branches stay online. | partial | M78 / M84 |
| **Értesítések** (`inbox`) | Cached; GitHub-only events need a sign-in | Core = **phone-local events** (own update, Sketcher exports, outbox deliveries, Csipogó, Tárgykereső alarms) fed into `take()`. The PATCH mark-read goes through the outbox. | partial | M84 |
| **Rétegverem** (`stack`) | Cached; published only from the PC | A bundled snapshot (stale, dated). CI builds the Kisokos page from the repo. The Stack data itself stays PC-made (its source is on H:). | partial | M78 / M84 |
| **Archívum** (`archive`) | Cached; needs `Archive/` on main | Bundle `Archive/` into the APK at release; GitHub refreshes it. | full (read) | M78 |
| **Gömb** (`sphere`) | Signals cached; **a ruling is sent once, no queue** | Rulings go through the outbox (the Notes model). The signals stay PC-made; the bundled or last copy is shown. | partial | M77 / M84 |
| **Web apps** (`apps`, M39–M41) | First open needs GitHub; data is already phone-local | **Bundle the nine HTML apps** in the APK (Planner, calculators, Készlet, Valena, BuildTree, MindMap). GitHub becomes the "newer version" channel. | full | M78 |
| **Eszközök** (`devices`) | List cached; writes are immediate, with no queue | Writes go through the outbox. Phone-to-phone approval stays offline (the QR crypto already is). | partial | M77 |
| **Vault** (`vault`) | External page; online | Unchanged: it is another app with its own storage. Its offline behaviour depends on its own service worker (to be checked). | — | — |
| **Workflow Kit** (`workflow`) | Sealed pack cached; PC-sealed only | Unchanged in principle (client data stays on the PC, D-199). The PDFs come into the sealed pack, so they no longer need PC ablakok. | partial | M84 |
| **Jegyzetek** (`notes`) | **Local-first, sync queue**: the model | Its `Outbox` and `SendWorker` become the kit outbox's GitHub transport. | full | M77 |
| **Böngésző** (`web`) | Fully independent | — | full | — |
| **iPhone web app** (`Mobile/web`) | Shell offline; Haladás online | Same rule as Haladás: keep the last view. | partial | M84 |

### 2.3 Field features and the Sketcher

| Feature | Today | Target | Feasible | WP |
|---|---|---|---|---|
| **Térkép** (`map`) | **The first open needs a GitHub sign-in** (the page comes from the contents API). `roads.bin`, `pois.json` and `addresses.json` reach the phone **only through one paired open**. The B and W layers are always refused on the phone. | (1) **Bundle the page** and its 19 `Map/lib` files (plus the MapLibre / PMTiles tarballs) in the APK. (2) The OSM-derived data comes from a **CI release asset** built weekly by `fetch-data.js` (D-194). The relay stays a faster source. (3) The W layer is fed from the phone's own `WeatherData`. (4) The J (jobs) layer stays PC-only (client data, D-31). | full (1, 2) · partial (3) | M82 |
| **Időjárás** (`weather`) | Fully phone-only; "PC nézet ›" is an extra | Only the M79 strip for the PC view. Ask for the MET Norway contact on first open instead of waiting in ⚙. | full | M82 |
| **Csipogó**, **Tárgykereső**, **Óra**, **Radar** | Fully phone-only | Move up the home (page 1–2, D-192). Nothing else. | full | M76 |
| **Sketcher: capture** (Vázlat, Jegyzet, Munkakör, Kérdések, Kamera 1–2, Saját kamera, Fotópont, Rendezés, Variánsok in use) | Full | — | full | — |
| **Sketcher: Jegyzőkönyv, Szobadoboz, Körkép, Sarok, Síkmérés** | Full, from bundled JS | — | full | — |
| **Sketcher: Helyszín** | Works, except the PC map | Split the `helyszin.map` switch into `helyszin.map` (phone) and `helyszin.map_pc` (add-on). Uses `PcPorts.proxy` from M79. | full | M83 |
| **Sketcher: Mérőkártya** | **Printing is Desktop-only** (`plane-ui.js:12`) | Print from the phone through PrintManager. `marker.js` is already bundled; pass `printCard` on the phone. | full | M83 |
| **Sketcher: Ház 3D** | The viewer is Desktop-only; COLMAP runs on the PC | **Bundle `house3d.js` + `house3d-ui.js`** like roombox, so an AR scan (already to scale) opens on the phone. Photo-to-3D (COLMAP) stays on the PC. | partial | M83 |
| **Sketcher: hand-over** | Share sheet or "PC-re" (Átadás); **no way back**, no status | (1) **Import** a `.vsketch.json` (from Downloads, mail or Átadás), so a Desktop-completed survey can come back. (2) A per-survey **hand-over state** (Átadva: when, how, which sha). (3) "PC-re" goes through the M80 outbox, so it never fails offline. | full | M83 |
| **Sketcher: Variánsok** | Bundled variants work; refresh and request need GitHub / an agent | Unchanged (the request is already a file through the share sheet). Refresh goes through the M78 mirror. | partial | M78 |
| **Füzet** (`notebook`) | Fully phone-only | — | full | — |

## 3. The work packages

Wave 0 is the frame and must come first. Waves 1–3 are feature work and can be reordered. Every WP keeps the house
rules: logic in kit-core or a `-core` module with JVM tests (cloud-testable), the Android shell thin, BETA until the
phone list is worked through, and Hungarian UI text.

### Wave 0: the frame

**M76 Képességek (capabilities) + Kezdőlap rend.**
- kit-core: `Need` stays, and `FeatureInfo` gains `core: Set<Need>` and `addons: Set<Need>` in place of `needs`.
  The old field is kept as a derived union for the Katalógus.
- Add a `Layer` tag (CORE / ONLINE / PC) and an `editions` set: the slot the PERSONAL-APP §0 plan already asked for.
- Correct the wrong values: Légegér core {BLUETOOTH} + add-on {RELAY}; Térkép add-on {GITHUB, RELAY}; Pair split.
- kit: a `Caps` holder, one `StateFlow<Caps>` built from:
  - `Relay.trust`;
  - the relay's announced flags (`--ports`, `--files` …: a `caps` message from the PC, added to the relay);
  - a ConnectivityManager network flow (none exists today);
  - `GitHub.signedIn` / `canWrite`;
  - Bluetooth and camera permission.
- `VrgFeature` gains `fun available(c: Caps): Avail`, so a tile can show a 🖥 or ⟳ badge (optional, never "missing").
- Home: Tárgykereső, Óra and Radar move up. Page 6 becomes **PC** and is hidden until a PC is paired (D-192).
- The top bar's QR button calls kit ScanCode, not `PairFeature`.
- Fényjel's Vezérlőpult falls back to the phone's own status (battery, network, Csipogó crew, outbox) instead of
  Légegér.
- **First run**: one screen, "Kezdés: telefonon (ajánlott) · PC párosítása · GitHub szinkron", with the phone path as
  the default and the other two skippable.
- **Test:** kit-core `IndependenceTest`. Every catalogue entry whose group is not PC has `core` free of RELAY and
  GITHUB, and every RELAY need is in `addons`. This is the data half of the Repülő-teszt.

**M77 Kimenő (the outbox).**
- A kit-core `Outbox` generalising `ReviewQueue` and the Notes `Outbox`. Each item holds:
  - `id`, `feature`, `transport` (RELAY | GITHUB), `payload`;
  - `dedupeKey` (last-wins or keep-all);
  - `ttl`;
  - `bindSha` (a stale check before sending);
  - `confirm` (ask before sending on reconnect).
- One persisted file, atomic write. Flushers:
  - RELAY on `trust → TRUSTED`;
  - GITHUB through the existing `vrg-notes-send` WorkManager job, generalised, and on app-visible (the Android 15
    rule).
- First users: Review (moved in), Notes (moved in), Sphere rulings, Inbox PATCH, Trust writes, the Settings unpair.
- UI: Beállítások → **Kimenő**, which lists every item with its feature, age, TTL, a Küldés most and a Törlés.

**M78 Tükör (the mirror) + bundling.**
- One kit `Mirror` replacing the four `XSync` copies (City, Stack, Archive, Apps). Sources are tried in order:
  **bundled asset → kept copy → GitHub → relay**. The meta (sha, date, source) is shown as one shared "frissesség"
  line.
- Gradle copy tasks (the `SketcherAssets` pattern) bundle:
  - the nine web apps;
  - `Archive/`;
  - main's city (from the release workflow);
  - the Kisokos page;
  - the Map page and its libraries (for M82).
- The APK size grows; D-195 decides how far to go.
- The GitHub sign-in becomes optional everywhere (D-196).

**M79 PC kiegészítő (the add-on).**
- One kit composable, `PcAddon`, replacing the seven copied `Gate()` blocks. It is a strip, not a wall: state,
  reason (the missing flag named), "Párosítás ›", and the count of queued items.
- `PcPorts.proxy(port)` replaces the three copied `ports.list` probes.
- Relay settings move from Légegér ⚙ to Beállítások → Kiegészítők.
- `Relay` dials every paired PC's address in turn and keeps the phone relay as a separate link (D-198).
- The PC relay announces its flags in a `caps` message (Node side, `phone-relay-server.js`, tests in
  `Mobile/tests/`).
- PC-group features (Localhost, Képernyő, PC ablakok) are tagged `Layer.PC`.

### Wave 1: quick wins (after M76–M79)

**M84 Online olvasók.** This WP covers:
- Haladás: its last view kept;
- Gömb: rulings through the outbox;
- Értesítések: phone-local events, PATCH through the outbox;
- Kódváros: the bundled city of main;
- Rétegverem: a bundled snapshot plus the CI Kisokos;
- Frissítés: APK from a file;
- Workflow Kit: PDFs inside the sealed pack (PC side: `tools/workflow-seal.js`);
- iPhone web app: the last Haladás view kept.

### Wave 2: PC actions that survive without the PC

**M80 Átadás független.**
- The persistent local board (never delete a staged file before its upload is confirmed).
- *Várakozik* / *Átadva* states, re-share through the share sheet, and a clipboard history.
- The upload goes through the M77 outbox (keyed by the sha).
- The Sketcher's "PC-re" and the Android "Megosztás → PC-re" both land here, so neither can fail.
- Phone-to-phone per D-197.

**M81 Sorban a PC-nek.** Covers Indítópult, Mező, Claude, PC ablakok and the Átnézés gaps:
- each keeps its last state on disk, shown with its date;
- each puts its actions in the outbox under the D-193 rules: `launch.run` / `stop` with a confirm, `mezo.answer`
  bound to its sha, `claude.start` with a notification, `review.seen` / `request`, and `files.copy` only with
  place-relative paths.

### Wave 3: data independence

**M82 Térkép önálló.**
- The bundled page (from M78).
- A new workflow `.github/workflows/map-data.yml` (weekly: `fetch-data.js --only=osm,addresses,pois,roads`, the
  files attached to a `map-data` release; first measure the sizes, which `docs/map/ROUTING.md:46` notes are not yet
  known).
- The phone downloads them over Wi-Fi with a size prompt; the relay stays as a faster source.
- The W layer from the phone's `WeatherData`.
- Időjárás asks for its MET Norway contact on first open.

**M83 Sketcher önálló hiányok.**
- `.vsketch.json` import (the way back).
- A hand-over state per survey.
- Mérőkártya print on the phone.
- The Ház 3D viewer bundled, so AR scans open on the phone.
- The `helyszin.map` split.
- Features.kt / features.json / features.js and `FeaturesTest` change together: add an availability check beside
  `on()` (reusing `blockedBy`). Do not put a fake "pc" id into `requires`, because `FeaturesTest.kt:42` would fail.

### Order and size

| Order | WP | Where it can be built | Size |
|---|---|---|---|
| 1 | M76 Képességek | kit-core in the cloud, shell on H: | M |
| 2 | M77 Kimenő | kit-core in the cloud, workers on H: | M |
| 3 | M79 PC kiegészítő | kit + relay (Node) in the cloud; phone check on H: | M |
| 4 | M78 Tükör | kit + Gradle + release workflow | M |
| 5 | M80 Átadás független | mostly Android: H: or Actions | S–M |
| 6 | M81 Sorban a PC-nek | kit-core cloud + Android | M |
| 7 | M84 Online olvasók | mixed | M |
| 8 | M82 Térkép önálló | CI workflow + Android | M |
| 9 | M83 Sketcher önálló hiányok | sketch-core + bundled JS + Android | M |

## 4. What stays PC-bound, and why

These are honest limits. Each gets the "last copy, dated" treatment and the 🖥 add-on strip, never a blank screen.

1. **Live control of the PC:** Képernyő, Légegér's relay modes, Localhost's proxy. They have no meaning without the
   machine they control.
2. **Data whose source exists only on H:**
   - Rétegverem (transcripts, git and notes on H:);
   - Gömb signals (`solomon.js scan` over the knowledge base);
   - the J (jobs) layer of the map;
   - PC ablakok's work folders.
3. **Client data:** Workflow Kit packs stay PC-sealed and the phone reads them (D-52, D-199). Client names and
   addresses never go through GitHub in clear.
4. **Heavy compute:** COLMAP photogrammetry (Ház 3D from photos), and the all-Hungary road graph build (needs up to
   8 GB of heap). A CI runner can do the second, so it moves to CI in M82; the first stays on the PC.
5. **The PC-group page** (Localhost, Képernyő, PC ablakok, Indítópult's live part) stays, one swipe away, once a PC is
   paired.

## 5. What does not change

- Every PC function that exists today stays: the rehaul adds layers and removes no function.
- The relay protocol stays compatible. New messages (`caps`) are additive, and old relays simply announce nothing.
- File formats keep `{ format, version }`. The outbox file is `vrg-outbox` v1; the mirror meta keeps the existing
  per-feature shapes until M78 replaces them, with readers for both.
- Keys, IDs and deep links (`vrg://<id>`) stay stable.

## 6. Open decisions (ask before M76)

| # | Question | Options (recommendation first) |
|---|---|---|
| **D-192** | PC-only features on the home (Localhost, Képernyő, PC ablakok, Indítópult) | **A** hidden on a PC page that appears once a PC is paired · B always shown, dimmed with 🖥 · C as now |
| **D-193** | PC actions taken while the PC is away | **A** queued with a TTL (24 h), confirmed on reconnect for anything that starts or stops something; answers (Mező, Átnézés) sent without asking · B everything sent automatically · C only answers queued, nothing that starts a process |
| **D-194** | Where the phone gets the map data (`roads.bin`, POIs, addresses) without the PC | **A** a weekly CI release asset · B the planned Ubuntu server mirror, once it runs · C the phone builds a regional extract from Overpass |
| **D-195** | Bundling into the APK (size grows) | **A** the web apps, the map page, Archívum, the city of main and the Kisokos · B only the web apps and the map page · C nothing; the first open stays online |
| **D-196** | The GitHub sign-in's role | **A** optional "Szinkron fiók": nothing needs it to open · B still required for the web apps and the map |
| **D-197** | Átadás between phones, with no PC | **A** not now: local board + share sheet · B over Csipogó's BLE L2CAP link (slow, already there) · C Wi-Fi Direct / Nearby (new code, fast) |
| **D-198** | More than one PC, and the phone relay | **A** Relay tries every paired PC's address; the phone relay becomes a second, separate link · B one link as now |
| **D-199** | Workflow Kit without the PC | **A** stays PC-sealed and read-only on the phone; only the PDFs move into the pack · B a phone-authored job store sealed back to the PC (a new feature, later) |
