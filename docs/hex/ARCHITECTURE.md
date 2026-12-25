# HEX desktop: architecture

*HexFrame, 2026-12-22. The frame in `Hex/desktop/`: a window that features plug into. The first real one is the session view
(`features/sessions/`); the list is in `FEATURES.md`. Rules and the seam with HexSuit: `CHARTER.md`.*

## 1. The parts

```
main process (main/)          owns the window, the files, the connectors
   │  ipc.mjs: eleven named calls, each with a check
shell page (ui/)              hex-app://shell      bar, feature list, panes, palette, settings
   │  bridge.mjs: one private message line per feature
feature page (features/<id>/) hex-app://<id>       an ordinary web page in an iframe, on its own origin
core/                         pure rules used by both sides: mix, layout, manifest, search, settings, connector registry
```

| Choice | Why |
|---|---|
| **A feature is a page in an iframe on its own origin** | It cannot touch the shell or another feature, a fault stays inside its pane, and the same page can later run in an Android WebView. The VRG Asztal uses `WebContentsView`s; those lie above the page, so every menu, palette and drag has to work around them. |
| **Panes are placed by coordinates and never moved in the DOM** | Moving an iframe reloads it. Splitting or resizing therefore never loses what is on screen. |
| **A feature is open in one pane at a time** | Two copies would overwrite each other's document. Opening it again goes to where it is. The phone view (§9) is the one exception, and it has its own guard. |
| **ES modules, no build step, no packages** | The portable Electron 44.7.1 runs the sources as they are. Only the preload is CommonJS, because a sandboxed preload must be. |
| **`core/` has no Node and no DOM** | `node --test` covers it without a window, and Android can use the same files. |

**Taken over from `Dashboard/shell`** (the ideas; the code is new): a scheme with a real origin instead of `file://`, checked IPC with
a sender check, a fixed list of setting keys, refusing Windows path tricks (`..`, streams, trailing dots, links that lead out), the
portable Electron, a self-test on a throw-away home.
**Avoided:** one 1469-line `main.js` that knows every feature; a preload that grows with each feature; settings of features in the
shell's list; writes without a flush or a backup copy; reading the settings file again for every single value.

## 2. Safety

- Context isolation and sandbox on, no Node in any page, no preload in features, DevTools only with `--dev`.
- Only the shell page in the top frame may call the main process. The shell adds the feature's id itself, so a feature cannot speak
  for another.
- **No page reaches the network.** Every request that is not `hex-app:`, `blob:` or `data:` is cancelled. New windows, navigation away,
  downloads, device and permission requests are refused. Outside systems are reached only by connectors, in the main process.
- A link to a website inside a feature does nothing; the page and its unsaved text stay.

A feature is still the Founder's own code from this repo. The walls limit mistakes; they are not meant for running strangers' code.

## 3. The feature contract

A folder in `Hex/desktop/features/` with a `feature.json` is a feature. The shell is not edited. A faulty one is listed in the settings
with the reason, and the rest still load. Restart HEX to see a new one.

```json
{ "format": "hex-feature", "version": 1, "id": "example", "name": "Példa",
  "about": "…", "mark": "P", "order": 1000, "page": "index.html",
  "commands": [{ "id": "add-date", "title": "Mai dátum beszúrása" }],
  "documents": { "note": 1 }, "connectors": [], "phone": true }
```

Required: `format`, `version`, `id` (the folder's name), `name`. `documents` lists what it saves and in which data version;
`commands` appear in the palette; `connectors` are the outside links it may ask for. `phone`: `true` (the same page, also the default),
`{ "page": "phone.html" }` (an equivalent of its own) or `false` (none).

```js
import { connect } from '/_hex/client.mjs';
const hex = await connect();
hex.onDocument('note', fn);          // the other copy (desktop / phone view) saved it; call this before the first read
await hex.read('note');              // null, or { version, data }
await hex.write('note', data);       // plain JSON, up to 5 MB
hex.onCommand('add-date', fn);
hex.onFlush(async () => { … });      // the pane or HEX is closing: save now, 2 seconds at most
hex.onLook(tokens => { … });         // only needed for canvas drawing; the --hx-* properties are already on the page
await hex.connector(id, action, args);
hex.onConnector(id, data => { … });  // news the connector sends by itself; { kind: 'switched', on } when it is turned on or off
```

`/_hex/base.css` gives plain controls in the HEX look. **To start a feature, copy `features/example/`.** Use `hex.write`, not
`localStorage`: only documents are versioned, backed up and carried over to Android.

If a feature needs something only the main process can do (files, a program, a tray icon), that is a new named and checked call in the
shell. None was added, because none has been asked for.

## 4. Storage

`%APPDATA%\HexFields` (or `HEX_HOME`); a folder inside the repo is refused.

| File | Format |
|---|---|
| `data/shell/settings.json` | `hex-settings` v1: `mix` (a `hex-mix` v1 record), `dividers`, `phone`, `connectors`, `window` |
| `data/shell/layout.json` | `hex-layout` v1 |
| `data/features/<feature>/<document>.json` | `hex-document` v1 around the feature's data and its `dataVersion` |
| `data/connectors/<id>/` | a connector's own files |
| `links/sessions/` | two-id notes other programs leave, "this session was started by that one" (`SESSION-LINKS.md`); HEX only reads them |
| `stack/` | the Hex Stack (`Hex/stack/`, or `HEX_STACK_HOME`); HEX only reads it, through the `hex-stack` connector |
| `chromium/` | the engine's own files; may be deleted |

- **Safe write:** temp file, flush to disk, the last good file copied to `.bak`, rename. A broken file is read from its `.bak` and is
  itself kept as `.broken-<time>`.
- **Never overwritten:** a file of another format or of a newer HEX. The change then lives only until HEX closes, and HEX says so.
- **Older data:** the feature gets it with its version, converts it and writes it back. HEX's own formats name the step in `older` (`main/files.mjs`);
  the file is written in the new version at the next save, and the old one is its `.bak` then.

**Backup** (the Founder, 2026-12-22): `data/` is a folder of START → BACKUP, named `HexFields`, with the off-site copy too. `stack/` can be
rebuilt and `chromium/` thrown away, so they are left out. An older version is restored there, with HEX closed.

One file per document, not a database: readable, easy to copy, no native module. A feature with very many records would need
something else; decide that when such a feature is on the list.

## 5. Connectors

`core/connectors.mjs` is the registry, `connectors/index.mjs` the list. There are two: `claude-code` (reports/hexsessions.md) and `hex-stack` (reports/hexmind.md). A connector has an id, a name, and named actions
that each check their arguments. It is **off until switched on in the settings**, and a feature reaches it only if its manifest names it.
`start(host)` gets a folder of its own under `data/connectors/<id>`, `emit(data)` for news to the features that name it, a folder
picker, and `links`, the folder of notes from other programs (read only). `holds()` says in one sentence what stopping would cut off: HEX then asks before it closes, and refuses to switch it off.
Each connector needs its own network session, since the pages' session is closed. Tokens must go through Electron's `safeStorage`,
never into a document; that part is not built, because no connector needs it yet.

## 6. The look

The shell asks `tokensFor(mix)` in `core/look.mjs` for the `--hx-*` values, sets them on its page and sends them to each feature, also
when the mix changes. A test checks that no colour or font is written into the style files. `tokensFor` calls
HexSuit's engine in `Hex/design/`, in place: `main/scheme.mjs` serves that folder read-only as `/design/` to the shell and
`/_hex/design/` to a feature, so there is no second copy. All of the engine's roles (`docs/hex/DESIGN.md`) may be used in styles.
The starting mix is HexSuit's default. `tools/selftest.mjs --shots <folder>` also takes a picture of each pure core
(`Hex/design/cores/`).

**The two scales**, `detail` and `motion`, are in the same mix record and have their own sliders. The particles are `design/hex-specks.js`,
loaded by the shell and by `client.mjs`; both get their settings (`specksFor(mix)`) with the look. The shell says in `ui/shell.mjs` what the swarm
lives on: only open ground (empty panes, the gaps, the phone's stage), so it never crosses a text. A feature marks running work with an element of
class `hx-flow` (a moving line from 20 % motion, particles along it from 50 %); the session view does. At motion 0, or when Windows asks for
reduced motion, no loop runs.

## 7. What Android can share

| Shared as it is | Written again |
|---|---|
| feature folders and `client.mjs` (the page asks for `/_hex/`, so the app must serve that path) | the main process: window, files, scheme |
| `core/`: mix, look, manifest, search, settings, connector rules | the shell page: one feature at a time suits a phone, not split panes |
| the document format and its version rules | the connectors, where Android has its own way |

`client.mjs` has the shell's address (`hex-app://shell`) written in; the Android app needs its own there. How the two devices exchange
documents is not designed. `savedAt` and `dataVersion` are in every document, but they do not settle two edits of the same one.

## 8. The exe, later

DESKU-Q12 A fits: a renamed copy of the portable Electron with a small `resources/app` that loads this `main/main.mjs`. The program finds
its files from its own place, not from the working folder. Packaging, installer, update and the START entry are not part of this task.

## 9. The phone view

*Added 2026-12-22 (HexPhone).* A panel on the right side (**Telefon** in the bar, or the palette) that shows the page of the active pane as
it would be on a phone. It is not a picture: the feature runs there a second time, at the phone's real size in dp, and can be used.

| Choice | Why |
|---|---|
| **A second live copy, not a mock-up or an Android emulator** | §7 has the same feature pages running on Android, so what is seen here is the page the phone will load. An emulator would show the same page, slower, and only after there is an app. |
| **Mirroring can be switched off** | On: it follows the active pane, and choosing a feature on the phone opens it on the desktop. Off: it keeps its own feature. |
| **The window grows for it** | The work area keeps its size. In a maximised window, or at the edge of the screen, the work area gives the room. |
| **The two copies share documents** | What one saves, the other gets through `hex.onDocument`. If the desktop copy does not listen, the phone copy cannot save (code `mirror`), and it is loaded again after each desktop save. |

**To make a feature good on a phone:** nothing (the page is simply narrow), or styles by width or by
`html[data-hex-device="phone"]`, or a page of its own. `base.css` already enlarges text and controls there.

**What it does not show:** touch (the mouse stays a mouse), the on-screen keyboard, Android's font scaling and WebView differences, or
scroll position and other unsaved state of the desktop copy. The bars and the feature list around the page are a drawing of the
companion app, to be replaced when that is designed. Emulating other software comes later, as a feature.

Code: `core/phone.mjs` (sizes, rules), `ui/phone.mjs` (panel), `ui/bridge.mjs` (the two copies), `window.grow` in `main/main.mjs`.
