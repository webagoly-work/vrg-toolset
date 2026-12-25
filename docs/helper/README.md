# VRG Segéd (VRG Helper): the plan

*Started 2026-12-07 in a cloud session, branch `claude/vrg-chatbot-helper-feature-kfyw94`. Open questions:
[`DECISIONS.md`](DECISIONS.md). The developer side: [`Helper/README.md`](../../Helper/README.md).*

## 1. What the Founder asked for, made precise

A small helper you can ask or tell things, **offline and local**, on the **VRG Desktop**, on **VRG Mobile**, and in the
**Technician Pack** (that one on its own work line).

1. **Questions about the work, answered like a help desk.** Short questions, short answers:
   - "What is the state of my feature?"
   - "When did we last do dev work on X?"
   - "What was our last development?"
   - Also: what is open on X, what did we do yesterday or this week, where is X, what is X.
2. **Commands.** "Open, search, save, make a copy" and the like, carried out by the program you are in.
3. **Secondary, later:**
   - speech to text (voice control);
   - **circle to attach**: draw a ring on the screen, and what it encloses is attached to the prompt;
   - a **screenshot with drawing on it**, to point at a place on the screen.
4. **Desktop and Mobile each work on their own, and can work in tandem** through the PC relay, as the other relay
   features do.
5. **Dedicated buttons on both.** On the Desktop, a button of its own. On Mobile, an entry in the list that opens a
   page of its own.

## 2. The shape: one engine, one page, three hosts

```
 sources (read-only)                     Helper/kb/build.js           Helper/.cache/helper-kb.json  (local only)
 git log (all branches) ─┐
 vrg-catalog.json ───────┤
 Mobile Feature.kt ──────┼──────────────►  knowledge base  ─────────►  { format: "vrg-helper-kb", version: 1 }
 DECISIONS.md files ─────┤                  (0.2 s)                     subjects · units · commits · decisions · lines
 docs/desktop/LOG.md ────┤
 Stack out/metro-data.js ┘  (H: only: DevLog lines, their state and next step)
                                                │
                                                ▼
           Helper/engine/helper.js  (UMD, no I/O, no model)  +  Voice/command/parse.js (the WP-55 word machinery)
           question → intent + subject → answer          sentence → command act (Voice registry + Helper/engine/commands.json)
                                                │
                                                ▼
           Helper/helper.html  (the one page: chat, attachments, 🎤, ◯ circle, ✎ screenshot + drawing, 📎)
                 │                          │                                 │
       VRG Asztal (Electron)        VRG Mobile (WebView, `seged`)      Technician Pack core (browser + server.ps1)
       host = shell acts,           host = Android + the relay,        host = the kit's action bus;
       whisper dictation,           the phone's dictation,             its OWN knowledge base (the kit, the PC)
       desktopCapturer              MediaProjection / relay /screen
```

- **The answers need no model.** A question is matched to one of nine intents (state, last work, last development,
  open decisions, a period, most active, where, what, help) and to a subject. The answer is assembled from the knowledge
  base. That makes it instant, offline and exact: every date and title in an answer is a real commit, a real catalog
  entry or a real decision. A local model can come later behind the same reply format (HLP-Q2).
- **Commands are not run by the engine.** It turns a sentence into an `act` with slots (the same parser and registry as
  the Desktop's voice commands, WP-55). The **host** runs the acts it knows (§4) and asks first for anything that writes.
- **One page for every host.** A host plugs in through `VRGHelperPage.setHost(...)` in the same window, or by
  `postMessage` when the page sits in an iframe (`helper.html?host=parent`). The protocol is in the head of
  `Helper/page/helper-page.js`.
- **Freshness.** `Helper/serve.js` (START → O → S, :8822) rebuilds the knowledge base when it is a minute old and
  someone asks. From `file://` the page reads `Helper/.cache/helper-kb.js` and says how old it is.
- **Privacy.** The knowledge base quotes commit titles and, on H:, DevLog lines, which name client jobs. So it stays in
  `Helper/.cache` (git-ignored), is served on 127.0.0.1 only (Host-checked), and reaches a phone only over the paired
  relay (HLP-Q3). The Technician Pack never carries it to a client's PC (HLP-Q8).

## 3. What it answers today (tested)

| You ask | It answers from |
|---|---|
| Mi a helyzet a Plannerrel? · what is the state of the desktop | status (catalog), the DevLog line's state and next step (H:), the phone features' stages, last commit, 30-day count, open decisions, the GO codephrase |
| Mikor dolgoztunk utoljára a Kódvároson? · when did we last work on the technician pack | the newest commit touching its folders, **on any branch** (a side line says which: "on branch wt/technician-pack") |
| Mi volt az utolsó fejlesztés? · what was our last development | the newest commits, with the lines they touched |
| Mi van nyitva a Mobile-on? · what is open | open questions in the DECISIONS files, parsed by the Stack's own parser |
| Mit csináltunk tegnap / ezen a héten / az elmúlt 3 napban? | commits in that range, by line |
| Min dolgozunk mostanában? | the busiest lines of the last 7 days |
| Hol van a Technician Pack? · mi az a Légegér? | folders, branch, catalog qualifier, the phone feature's blurb |
| nyisd meg a Kódvárost · keresd meg gyro · mentsd el · készíts másolatot · képernyőkép · karikázd be | a command act for the host (search is answered from the knowledge base) |

Hungarian and English, accent-free and inflected forms included ("Plannerén", "kodvarosban", "mobilon"): the words are
compared exactly as the voice commands compare them. 27 tests: `node --test Helper/test/*.test.js`.

## 4. Actions: which host runs what

| act | VRG Asztal | VRG Mobile | Technician Pack | page alone |
|---|---|---|---|---|
| `helper.search` | answered by the engine | engine | engine | engine |
| `open {catalog unit}` | the dock's / START's act for the unit (`Dashboard/shell/lib/acts.js`) | a feature (`vrg://<id>`); on the PC through the relay's Indítópult rules | a kit module or tool | not here |
| `helper.save` (asks) | the focused pane's save (`fsops.js`) | the open feature's save / Átadás | the kit's file viewer, journalled (SK-4) | download of an attachment |
| `helper.copy` (asks) | a copy next to the file (`fsops.js`), never over one | Átadás copy to the PC | file viewer copy, journalled | not here |
| `helper.shot` / `helper.circle` | `desktopCapturer` → the drawing overlay | the phone's own screen (MediaProjection) or the PC's (relay `/screen`, M13) | its browser's `getDisplayMedia` | `getDisplayMedia` |
| every WP-55 voice act (`win.*`, `lap.*`, `ctl.*`, `claude.handoff` …) | as today (`voicecmd.js`) | — | — | — |

There is **no delete command**, and none will be added without its own decision. Anything that writes asks first
(HLP-Q6).

## 5. Tandem through the PC relay

A new relay module, `relay-helper.js`, beside `relay-launch.js`, follows its rule: the phone sends ids and acts, never
a string that reaches a command line, a path or a URL. Paired (trusted, M2) phones only.

| message | answer | what for |
|---|---|---|
| `helper.kb` | `helper.kb {ok, kb}` | the phone's offline copy, refreshed when paired (HLP-Q3) |
| `helper.ask {text, lang?}` | `helper.answer {reply}` | answered on the PC with the freshest knowledge base, DevLog included |
| `helper.run {act, slots}` | `helper.ran {ok, text}` | a command the phone gives the PC: `open` maps to Indítópult's allow-list; nothing else runs unattended |
| `helper.push {reply \| attachment}` | — | the PC hands an answer or a drawn screenshot to the phone (Átadás's board carries files) |

Each side works alone. The phone asks its cached copy offline and says how old it is. When paired, it asks the PC.

## 6. Dedicated buttons

- **VRG Asztal:** the catalog unit `seged` sits in the **dock** (`surfaces.dock`) and under Alkalmazások. It opens the
  page in a web pane, starting the server if needed. Done in HLP-2. HLP-3 replaces the web pane with a docked side panel
  and a hotkey.
- **VRG Mobile:** a tile in the home list, **Segéd** (`seged`, M76), that opens its own page (HLP-Q4). The PC relay
  features keep their tiles; the Segéd page links to the ones its answers name.
- **Technician Pack:** a cell of its own in the Core's honeycomb home.
- **START:** O → S starts the server (every main-screen key is taken).

## 7. Work packages

| WP | What | Where it can be built | State |
|---|---|---|---|
| **HLP-1** | knowledge base, engine, commands, page, drawing overlay, server, 27 tests | cloud | **done 2026-12-07** |
| **HLP-2** | START server `S` (:8822), catalog unit `seged` (dock + Alkalmazások), check-start / check-catalog | cloud | **done 2026-12-07**; Kapu needs no rebuild (it bakes only START's tools) |
| HLP-3 | Desktop: a side panel instead of the web pane, a hotkey, the host binding (acts, `fsops` save/copy, `desktopCapturer`, `VRGVoice` dictation), a probe in `Dashboard/test/run.js` | H: (Electron) | next |
| HLP-4 | `relay-helper.js` + `Mobile/tests/relay-helper.js` (§5) | cloud | after HLP-Q3, HLP-Q7 |
| HLP-5 | VRG Mobile M76 `seged`: catalogue entry, `feature-helper` (the page in a confined WebView from the APK's assets, the knowledge base cache, the host bridge, dictation, screenshot + drawing, attach) | H: or Actions (Android SDK) | after HLP-4, HLP-Q4, HLP-Q5 |
| HLP-6 | Technician Pack: the page in the Core, `server.ps1` routes, its own knowledge adapter (§8) | `wt/technician-pack` | after HLP-Q8 |
| HLP-7 | Voice on every host: whisper (Desktop, done in WP-54) · the phone's recogniser · the relay's whisper for a paired phone | H: | after HLP-5 |
| HLP-8 | optional local model for free questions, behind the same reply format | H: | only if HLP-Q2 = B |

## 8. The Technician Pack line (`wt/technician-pack`)

The Pack goes to other people's PCs. So its Segéd **does not carry the VRG work's knowledge base**. It gets its own,
in the same `vrg-helper-kb` format, so the same engine and page answer:

- what the kit holds and which tier it is (`ServiceKit/core/catalog.json` v2);
- what was installed or changed on this PC, and how to undo it (the SK-4 journal);
- what this PC is (the SK-3 fingerprint, `env.ps1`);
- which playbooks exist and what they do.

The Pack has no Node on the target PC, so its knowledge base is built **when the Pack is built** (catalog and
playbooks), plus a small part read **live by `server.ps1`** (journal and fingerprint). The engine runs in the browser.
The Pack's acts go through its action bus and journal, never around them.

## 9. Checks

```bash
node --test Helper/test/*.test.js          # 27 tests: builder, engine (HU + EN), commands, server guards, crop, the real repo
node Helper/engine/build.js --check        # engine/commands.js is current
node tools/check-catalog.js
node tools/check-start.js                  # on H:; in the cloud it reports every {repo}/{full} path as missing
node Helper/serve.js                       # http://localhost:8822/Helper/helper.html
```
