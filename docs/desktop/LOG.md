# VRG Desktop unify — work log

Branch `desktop/unify` in `H:\VRG\Full\wt-desktop-unify` = `main` (`b4922ab`) + merged `desktop-os/WP-35b` (`5c015d3`).
Plan: `C:\Users\webag\.claude\plans\plan-this-out-in-deep-reddy.md`; prompt: `H:\VRG\Full\notes\desktop-unify\PROMPT.md`.
Run in an attended session on 2026-11-10 (the Founder chose that over the night run).

## U0 — green baseline (2026-11-10)

- START key D collision resolved (DESKU-Q01): UI Kit galéria D → **B**; Irányítópult keeps D.
- `shared/vrg-ui-kit/README.md` row 7 notes the new key. Kapu rebuilt (`node tools/build-hub.js`, kpTools 14).
- Checks: `node Dashboard/test/run.js --all` → 346 pass, 0 fail, selftest ok (343 ids);
  `node tools/check-start.js` → ok (one unlisted page, `Modder/vrg-fenymero.html`, was already there);
  `launcher/test/selftest.ps1` → Rendben.

## U1 — inventory (2026-11-10)

- `Dashboard/tools/inventory.js` (re-runnable, read-only) → `docs/desktop/inventory.json` + `INVENTORY.md`: **526 rows** from 13 sources
  (vrg-menu 153, features 105, dashboard 79, console 51, mobile 19, stack 23, tools 15, prompts 8, agents 17, firmware 4, shared 4, docs 23, folders 25).
- Client codes: 8 features rows held one; the script now swaps codes for their aliases with the anonymise map (the main checkout's copy,
  DESK-Q87 C) and writes nothing without a map. `anonymise.js --check` on the outputs: clean.
- Checks: run.js --all green.

## U2 — glossary + classification (2026-11-10)

- `docs/desktop/GLOSSARY.md`: 30 software-unit terms, 25 UI-container terms, the levels; each with well-known examples and the VRG instance.
- `launcher/vrg-catalog.json` (the decision data, 91 items: 33 user, 52 dev, 6 all) + `Dashboard/tools/classify.js` →
  `docs/desktop/classification.json` + `CLASSIFICATION.md`: all 526 rows typed and levelled (user 118, dev 284, all 124), every
  dev row has a parent in the catalog; 10 naming collisions with proposed names. DESKU-Q02…Q05.
- Checks: classify.js exit 0 (no orphan, no unparented dev row); anonymise --check clean.

## U3 — architecture proposal (2026-11-10)

- `docs/desktop/ARCHITECTURE.md`: why it tangles (7 lists), what VS Code / Windows / macOS / JetBrains Toolbox / Home Assistant–Grafana do,
  the recommended layout, what START / Kapu / Toolbox / hub-seed / Console / Zen become, a 16-row rename table, the migration order.
- DESKU-Q06 … Q12 recorded.

## U4 — the catalog (WP-40, 2026-11-10)

- `Dashboard/shell/lib/catalog.js`: load + validate `launcher/vrg-catalog.json` against `build.collect()` (START acts, servers,
  submenus, features) and the pane kinds; `listFor(level)`, `children(id, level)` (catalog children, START submenu actions, servers),
  `resolve(id)` (act / web / pane / view / frame / start), `appTarget(id)` (the page + the folders vrg-app:// may serve).
- `tools/check-catalog.js` (ASCII, exit 1 on errors; lists START / features apps the catalog does not know: only e6 RL-CYD, personal).
- `Dashboard/test/wp-40.test.js`: 11 tests. Catalog fixes found by the checker: layer ids lowercased (the IPC id type), prompts and
  three items with no opener re-pointed, the map opens its server.
- CLAUDE.md: the catalog rule next to the START rule.
- Checks: run.js --all 357/0, selftest ok; check-start ok; check-catalog ok.

## U5 — primary views + level switch (WP-41, 2026-11-10)

- `Dashboard/shell/lib/desk.js` (UMD, shared by main and page): levels, views, the double-tap detector, `toggleSpec`, the boot steps,
  Dashboard `sections`, `attached` (what a tile carries behind it per level).
- `page/vrg-desktop.html` → title "VRG Asztal": `#stage` holds the Desktop view (top strip, workspace with the ground and the old
  `#root` layout, dock) and the Dashboard view, plus the corner toggle and the boot screen. `page/desk.js` + `page/desk.css` draw them.
- Dashboard sections: Ma · Alkalmazások (by group) · Munkák · Állapot; Dev adds Fejlesztési vonalak · Rétegverem · Ügynökök ·
  Szerverek · Mérőszámok, dev items drawn attached under their parent tile (dashed); All adds the filterable Katalógus table.
  Reuses `dashboard-data.js` (the Kezdőlap's data).
- Level switch: control in both views, palette `desk:level:*`, settings `desk.level` (default user, remembered). View: `desk.view`.
- Toggle: double Tab (DESKU-Q14), double-click on the empty background, the corner button; `config/keymap.json` desktopToggleKey/Ms.
- The Dashboard job list uses `data-role="job-list"` (`jobs` is the frame's fixed job strip and floated over the tiles).

## U6 — the Desktop view (WP-42)

- `page/sui-dial.js` (VRGSuiDial): the Planner SUI dial's design re-written for the frame (01_DESIGN.md §2–§4): 88 px quadrant,
  ≤ 5-row column 100 px above it, 3 per page + TOVÁBB, Back/Bezár at the bottom, breadcrumb, type-to-search, keys 1–5, arrows,
  Esc / Backspace; mirrored for the right corner. While a dial is open the web views are hidden (`desktop.cover`, by reason).
- ◣ tree = the catalog by function (Munka · Alkalmazások · Fájlok · Rendszer; Dev adds Fejlesztés with six roots; a Szint submenu).
- ◢ Rétegverem = layers (User F, I, Q; Dev/All all ten, Z shown not openable) + Konnektóm · Holo · Rétegek · Keresés.
- Dock: pinned user apps, Dev items after a divider, running windows, show desktop. Top strip: DESKU-Q13, Testreszabás sheet.

## U7 — in-shell apps + gate stub (WP-43)

- `shell/lib/appscheme.js`: `vrg-app://<catalog-id>/…` decides every request (the item's folder + `shared/`; a repo-root page alone;
  traversal, encoded traversal, dot-files and secret names refused). `protocol.handle` on `persist:vrg-app`; real origin, localStorage works.
- `views.createApp`: no preload, sandbox, its own partition, off-origin links go to the browser pane; `hideAll/showAll(reason)`.
- New pane kind `app` (`page/panes/app.js`); `desktop.*` IPC namespace (catalog, state, open, server, cover); `auth.enabled`
  page-read-only (DESKU-Q16); boot splash → (gate) → ready.
- Double Tab over a web view: the first version missed forms (the async probe saw the input Tab had just focused); fixed with the
  isolated-world recorder; the probe now checks both: toggles from the app's body, does not from a text field in it.
- Tests: `wp-41.test.js` (9), `wp-42.test.js` (7), `wp-43.test.js` (11); one window probe `shell/selftest/wp-41.js` for all three
  (DESKU-Q17), with screenshots when `VRG_SHOTS` is set. wp-35's channel count 89 → 94 (the desktop namespace).
- The earlier window probes (WP-03 … WP-35) test the workbench, which since U5 starts hidden behind the Dashboard: `--start windows`
  boots the Desktop view with its windows (the selftest gives it to probes below WP-40), and a pane opened from elsewhere (palette,
  hotkey, link) switches to the Desktop with its windows shown instead of opening unseen. WP-20 had broken before this branch: the Stack
  folder's `stack.js q --json` now answers `{ hits:[{ id, node }] }`; `innersearch.parseStack` reads both shapes (test added).
- Checks: run.js --all 387/0; all 20 window probes ok (WP-03 … WP-35, WP-41); check-start ok; check-catalog ok; anonymise clean.

## U8 — VRG Desktop.exe (WP-44)

- `Dashboard/tools/package.js`: copies `{full}\tools\electron` (44.7.1) to `{full}\build\vrg-desktop\` without `electron.exe` and
  `resources\default_app.asar`, as `VRG Desktop.exe`; writes `resources\app\{package.json, main.js}` and `vrg-desktop.json` (the repo).
  Never deletes: an out folder that is not an earlier build is refused. `--dry`, `--check`, `--out`, `--electron`, `--repo`.
- `Dashboard/tools/exe-bootstrap.js` (= `resources\app\main.js`): `--repo <dir>` or `vrg-desktop.json` → `require(<repo>\Dashboard\shell\main.js)`;
  every other argument reaches the shell. A bad repo: an error box (with `--selftest`: a JSON error, exit 1).
- `Dashboard\VRG Irányítópult.cmd` (CRLF, ASCII): the exe with `--repo` this checkout when it exists, else the portable electron.exe.
- START dev **F** "VRG Desktop .exe építése"; catalog item `desktop-exe` (dev, behind VRG Asztal); inventory + classification re-run
  (532 rows; the new `pane:app` row typed). Kapu rebuilt (its tool list did not change).
- Tests: `wp-44.test.js` (6) against a fake Electron folder in %TEMP%.
- Real run: built (75 files, 367 MB); `"VRG Desktop.exe" --selftest` ok (ids 344); `--selftest --probe wp-41` ok; `--repo H:/VRG/Full/nope
  --selftest` refused with the reason; `package.js --check` ok.
- Not done (needs the Founder): the file icon (rcedit, not vendored); the exe's `vrg-desktop.json` names this worktree — after the
  merge run START F (or `node Dashboard/tools/package.js`) from the main checkout once.

## U9 — screens, independent check, report

- Screenshots (from the final code, `VRG_SHOTS`): dash-user/dev/all, desk-sui, desk-stack, desk-app, app-view in
  `H:\VRG\Full\notes\desktop-unify\shots\` (outside git). The empty pane's buttons got the shell's look.
- theresa (read-only) against PROMPT U4–U8: one bug (the START `.cmd` from U8 had control characters where its backslashes were: START D
  could find nothing), scheme name tricks, double Tab in iframes / stale reads, package.js marker order. All fixed with tests; see
  MORNING.md for what was left and why.
- `docs/desktop/MORNING.md`: the report.

## After the merge — the theory tightened (2026-11-10)

- Review of GLOSSARY / CLASSIFICATION / ARCHITECTURE: four mechanical fixes made, four points left to the Founder (in ARCHITECTURE §6.5).
- DESKU-Q19 the fixed type list (`types` in the catalog, `qualifier` for detail; validate + classify enforce it; tiles show
  "Utility · calculator"); Q20 scopes open / internal / roadmap (level only for open rows); Q21 User = `live` / `beta` only
  (`effectiveLevel` in catalog.js: Ügyfélnézet and ServiceKit now show from Dev).
- GLOSSARY: where the list lives, six terms it lacked (device, library, web service, folder, asset, category), scopes.
  ARCHITECTURE: up to date (counts, Q01…Q21, migration status, the collision renames marked ●, the Founder's open calls).
- Tests: wp-40 +3 (type list, the User rule, classification scopes); wp-40 / wp-41 fixtures updated.

## WP-45 — Programok: install third-party programs from the Dashboard view (2026-11-10)

- `launcher/programs.json`: the levels, folders and detect paths over the ServiceKit catalog (70 packages) + VLC, Zen, Opera GX,
  KeyTweak = 74 programs, 12 at User. DESKU-Q22.
- `Dashboard/shell/lib/programs.js`: merge, detect (detect paths, else the app's exe under its folder, 3 levels), resolve sources as
  ServiceKit does (url / github / scrape / sfrss, https only), download with Node's https (fetch crashed the process on a paused
  stream end), zip via System32 tar (never Git's GNU tar), 7z / sfx via a 7za bootstrapped into `programs\_kit`, a lone top folder
  stripped, links in an archive refused, post steps (vscode-data, portable.ini/txt), `programs\_state.json` (version, url, sha256).
  One job per program (kind `program`); the install level is the saved `desk.level`, never the page's word.
- IPC `programs.list / install / launch / page / folder`; preload `vrg.programs`; catalog section `programok` (User);
  `page/desk.js` secProgramok (ghost / page / busy / installed, select, Mind kijelölése, Törlés, Telepítés (n), filter); desk.css.
- Tests: `wp-45.test.js` (8, a throwaway folder, no network); probe `shell/selftest/wp-45.js` (User 12, Dev 74, ghost styles from
  computed CSS, ticking, refusals); wp-41 section lists updated. Live run into a temp folder: Everything, SumatraPDF, 7-Zip (sfx via
  the 7za bootstrap), CrystalDiskInfo, Rufus all installed and found.

## WP-46 — Workspace: Lapok (Sheets) on a 4 × 4 grid (2026-11-11)

- `Dashboard/shell/lib/sheets.js` (shared, pure): doc / sheet / window / preset model, validate, open (= full, tile = the clicked cell),
  minimize (one cell) / maximize / restore, resizeTarget (edges between where they were and the pull, nearest free wins), moveTarget
  (free, or a same-size swap), moveToSheet, view (covered under a full one), presets (fromPreset / savePreset). DESKU-Q23.
- `Dashboard/page/sheets.js`: the layer (16 cells + windows by grid-area + a drag ghost), headers (tab, ▢/⧉, ▁, ✕, double-click,
  right-click menu, drag), 8 grips, the picker (search + groups, URL → browser, cat items through desktop.open), the sheet bar (tabs,
  ＋ presets, rename, save as preset, order, bar top / bottom, close with confirm), keys (Ctrl+Alt+↑/↓/←/→/N, Ctrl+W), save now for
  structure / 600 ms for pane state.
- `frame.js`: one pane host for tree and sheets (`VRGFrame.host`, owner tree|sheet), open / find / focus routed to the Lap in front,
  rects from both, the tree prunes only its own panes. `layout.js`: no tree keys while a Lap is in front. `desk.js`: showWindows /
  bars / dock / boot go through VRGSheets; `VRGDesk.apply`. `catalog.js`: listFor `win` (opens as a window).
- Main: `desk.sheets` setting, IPC `sheets.get` (doc + presets) / `sheets.set`, `pruneViews()` over tree + sheets, `config/sheets.json`
  (7 presets: Üres, Áttekintés, Iroda, Posta és web, Készlet és árak; Dev: Fejlesztés, Claude munka). wp-35 pinned channels 99 → 101.
- Tests: `wp-46.test.js` (12); probe `shell/selftest/wp-46.js` — real input events: + menu, right-click picker, typed search + Enter,
  double-clicks, corner drag to 2×2, header move / refused move, tabs ⇄ Munkapad, dock, saved doc, refused overlap, Iroda preset with
  two app views measured inside their windows, a tree save that keeps them, full hides them, closing prunes them.
- **Dev/Code preset (first showcase sheet, Dev level):** Jegyzet 2×2 (the dev-note pane stands in for VRG Jegyzetek, which is not built
  yet: docs/notes), Thread Board 2×1, Claude Code (A) / Parancssor / PowerShell 1×1, a browser 2×3 on Google with the keyboard in its
  search box. New: preset `focus` (index of the window that gets the keyboard; Mentés sablonként keeps it; `presetFocus`), the web
  pane's `focusInput`. The Thread Board (`Full\notes\devlog\BOARD.html`) got START R → L and catalog `threadboard` (app act); the
  vrg-app scheme serves a page from a work folder outside the repo (main's `APP_ROOTS` = `Full\notes`) with its own folder as the
  root, nothing above it (DESKU-Q23 addendum). A preset's focus holds for up to 12 s (focusin + a 120 ms check of activeElement): terminals
  focus themselves when their shell starts and would take the keyboard; a click or a key elsewhere ends the hold. A starting terminal
  now asks first (`VRGSheets.holding()`) and does not take the keyboard from a held window; the timer is only the fallback (in a
  background window Chromium throttles it to ~1 s, which made the probe fail 1 run in 3 before this).
- **`Dashboard/page/panes.css` (new):** the inside of the Böngésző and Jegyzet panes in the Mélyvíz look, scoped by
  `[data-pane][data-kind=…]` (the Lap window carries data-kind too): tab strip with an accent top line, the address bar (mono omni,
  icon buttons, bordered panel buttons that light up for the open panel, tighter under 520 px by container query), find / ask bars,
  panel lists; the Jegyzet form as a label grid whose text field fills the window, an accent Mentés. The same rules draw the "Mentés
  fejlesztői jegyzetként" dialog. Web bar labels shortened (Szerverek, ↗ for the external browser; the full text is the tooltip).
  Then **Fájlok** (the two sides with an accent top line on the active one, root tabs, a mono path, a sticky sortable header with
  ▲/▼, dirs in accent, the cursor row with an accent edge, marked rows warm, size/date in mono, date and state dropped under 460 px,
  status line, the F7/F2 ask bar docked at the bottom, menus) and **Git** (labelled sections, change-kind chips coloured by kind, the
  diff in its own column from 760 px, an accent Commit, a warm Push, "main" warning bar; the h2 hidden as the window says Git).
  Then **Posta** (account pills, search, list rows with unread dot / sender / mono date / two-line snippet, the open mail with an accent
  edge, headers, attachments; the read box shows only while a mail view sits there), **Rétegverem** (search, hits, the cluster with
  layer chips, budget meter ok/over, send buttons in accent), **chat** (thread list, user bubbles right in accent, answers left with a
  warm edge, code in mono, chips, A/B, Küldés), **Hírek**, the **empty pane** (a grid of kinds), the **search panel**, the **Nézőke**
  (line numbers, markdown), the **terminal bar** and xterm itself (`term.js` THEME: the Mélyvíz colours instead of black), the app box.
  Every pane is now in the look; all checked as computed styles in the probe.
- **Dock window buttons:** with many windows open the labels lost both ends ("ontextuscsoma"): a button centres its content and
  ignores `text-overflow`. The label is now a span that carries the ellipsis ("Kontextu…"); the full name is the tooltip.
  The probe's screenshots (`VRG_SHOTS` runs only) switch off background throttling, else the hidden window showed the previous Lap.
- **Kezdőlap (`vrg-dashboard.html`)** in a tile: its own − □ ✕, the drag region and the double-click maximise are gone (the page
  only ever runs in a view of the Asztal now; the frame owns the window); a ≤ 520 px layout for 1-2 cell tiles (no sideways scroll:
  498 → 385 px at 1×1). The selftest only checks that `.wbar` exists; it still does.
- **`VRGSheets.closeSheet(sid)`** (the tab menu's close, exposed). Found on the way: removing sheets by writing main's doc
  (`vrg.sheets.set`) leaves the page's panes mounted, so a real `cmd` / `powershell` pty stayed alive and Electron's `app.exit()`
  never returned (status 124 after 400 s; 16 s without terminals). The probes now close through the page; WP-15 had the same rule.
  A selftest also starts with no Lapok (`desk.sheets` reset next to `layout.tree`), so one run's sheets cannot leak into the next.
- **Catalog speed:** `listFor` read the registry (`collect()`) up to three times per item (resolve, the new `win`, children). It now
  takes one snapshot per call and resolves each item once. Tests that pass an uncached `build.collect()` went from 36 s / 99 s to 6 s
  each; the full `--all` run had crossed run.js's 5-minute limit. Main always passed a cached collect, so the app was not slowed. Tests +3; the probe opens Dev/Code with fake-claude and a 127.0.0.1 page for Google.

## WP-47 — Archívum: the Artifact Archive (2026-11-11)

- `Archive/`: one container for every one-shot interactive HTML page Claude made. `index.json` (the source: title, created /
  updated, VRG or not, group, kind, summary, purpose, what was going on at the time, tags, the claude.ai link), `index.js`
  (generated, so the page also works from file://), `files/<id>.html` (the saved copies), `archive.js` (list / check / build / add),
  `vrg-archive.html` (the viewer: VRG first, scope + group + search, a timeline, the detail card, the page run in a viewer).
- First fill: 38 entries (19 VRG, 19 other), 28 saved copies. Docs / Design / Design System artifacts and the shared Mélyvíz stay
  link-only (their content lives in the type's store); Finom lap (needs files beside it) and the Mintafalu viewer (a real house)
  stay where they are (`localPath`). The two empty Untitled canvases are left out. DESKU-Q24.
- START: R (Rétegverem) → A Archívum (the main screen has no free letter). Catalog item `archive` (User, knowledge base ·
  artifact archive, in-shell on vrg-app://archive/), section `archivum` (User).
- Shell: IPC `archive.list / show / add`; preload `vrg.archive`; `show` opens the app at `#<id>` (or `#<id>/open`), also before
  its view exists (appHash, read when layout.bounds creates the view); `add` opens main's own file dialog, never a page path.
- `page/desk.js` secArchivum: VRG / Egyéb / Mind, filter, a card per page (ice edge = VRG, warm = other), ▶ runs the page,
  Hozzáadás = a short form + the file dialog. desk.css.
- The viewer's iframe keeps `allow-same-origin`: with an opaque origin the archived pages loaded but did not paint in the
  browser pane, and their own saved state could not persist. They are our own pages; navigation away is still refused by the shell.
- Tests: `wp-47.test.js` (4: the real index valid and VRG-first, add/build/stale on a temp folder, validate, catalog + scheme +
  sections); probe `shell/selftest/wp-47.js` (section, computed edge colours, refusals, a card opens the app at the entry);
  wp-41 section lists updated. `tools/melyviz-sync.js` carries the style into the viewer.

## WP-49 — Telefon: radios, every server, a QR per server (2026-11-14)

- Asked for: one easy click that finds the PC's wireless radios (Wi-Fi, Bluetooth), starts every localhost server (by itself or on
  a toggle) and shows a QR per server for the phone (on hover, or a show/hide button), matching VRG Mobile's new QR button.
- Button: **Telefon** first in the top strip (fixed, not a widget a saved strip could lack or an overflow could hide) and in the
  Irányítópult head; catalog item `phone` (User, launch frame `phone`) for the palette and the Sarokvezérlő.
- `shell/lib/phonelink.js`: one PowerShell `-Command` (Get-NetAdapter + Get-PnpDevice Bluetooth + netsh SSID, ~4.5 s) →
  Wi-Fi / Mobile hotspot / Bluetooth radio + PAN / wired; addresses wireless first, Hyper-V & co. never offered. Bluetooth is shown,
  but the QR rides Wi-Fi, the hotspot, or the LAN (a BT PAN address is offered when one exists). `startAll` = the Gyro relay with
  `--ports` first (restarted only when the shell owns it), then every registry server that is down minus `config/phone.json`'s
  exclude list (the `self` servers that open their own window + the Kapu admin). Setting `phone.auto`: on with a wireless link up,
  the panel's opening and the shell's start do it without the click.
- Why the relay: most servers listen on 127.0.0.1 only. The relay (one port, one firewall rule) got `GET /share/<port>.json`
  (this PC only, the `/pair` rule): `http://<ip>:47291/p/<port>/<path>?vrg_s=<ticket>` + its SVG QR. The ticket lives 5 min and
  opens that one port without pairing; it becomes the cookie `vrg_s<port>` (12 h, that port only); `POST /share/clear` revokes all.
  Reusable within its 5 minutes so a scanner app that previews the link cannot burn it for the phone.
- Page `page/phone.js` (+ desk.css): Rádiók, the address picker, the relay row with the pairing QR, Mind indítása + the auto
  switch + Megosztások visszavonása, the servers with ▦ (QR on hover) and QR ▾ (inline, renewed before the ticket runs out).
  QR = an `<img>` of the relay's SVG (data:), never injected markup. IPC `desktop.phoneScan / phoneStart / phoneQr / phonePair /
  phoneClear`; the page sends a server id and an address the scan returned.
- Mobile: `core/ScanCode.kt` (pair / server / VRG link / LAN page / other) + the home screen's **QR BEOLVASÁSA** button →
  the scanner (feature-pair): a server QR opens at once in a Custom Tab. desk-gen REACH `phone → native pair`, PARITY row 35.
- Tests: `wp-49.test.js` 11; probe `shell/selftest/wp-49.js` (both buttons, real scan, server list, dry start, refusals, a
  real QR with a throwaway relay up); wp-35 channel pin 107 → 112; `Mobile/tests/relay-ports.js` 89 (22 new); kit-core
  `ScanCodeTest` 6, KommandTest pin 34 → 35, 216 green; `assembleDebug` OK. Not run on the phone yet.

## WP-49b — corner metrics and the VRG Mobile download QR (2026-11-14)

- Asked for: in the upper right corner, a show/hide toggle for the internet connection's strength, ping and the other metrics,
  each switchable one by one, side by side as colour-coded numbers and percentages; and a QR for a phone that has no VRG Mobile yet.
- Title bar (both views), just left of the window buttons: `page/netbar.js` + `shell/lib/netgrade.js` (shared, pure: 10 metrics,
  thresholds, formats). ◉ hides / shows the row (setting `net.show`, default on); ▾ lists all ten with a switch and the live value
  each (`net.metrics`, the order they were switched on; Mind / Alap). Green = good, sand = weak, coral = bad, ice = traffic (no
  judgement), grey dash = no value (e.g. Wi-Fi while the dongle is not connected). Default: Wi-Fi, ping, loss, ↓, ↑.
- `shell/lib/netmeter.js` (main, IPC `desktop.netSample`, every 2 s only while shown and the window is visible): ping = a timed TCP
  connect to 1.1.1.1:443 (else 8.8.8.8:443), jitter and loss over the last 20; Wi-Fi signal and link rate from `netsh wlan show
  interfaces` by value (the "NN%" line, the "(Mbps)" lines), every 5 s; ↓ / ↑ from `netstat -e` byte counters; DNS = a timed system
  lookup every 10 s; CPU between two samples; RAM. No admin rights, no translated text read. A selftest gets a fixed sample.
- VRG Mobile download: the releases are on a private GitHub repo a phone without the app cannot read, so the relay serves the APK
  built on this PC (`findApk`: RELAY_APK, else the newest of `Mobile/android/app/build/outputs/apk/{release,debug}`).
  `GET /share/app.json` (this PC only) → a QR to `/vrg-mobile?vrg_s=<ticket>` (10 min, no --ports needed): a phone page with the
  download button and the three steps (Telepítés → allow the browser to install → QR BEOLVASÁSA → the pairing QR), and
  `/vrg-mobile.apk` itself. `POST /share/clear` revokes it too. Panel row "VRG Mobile · Alkalmazás letöltése"; IPC `desktop.phoneApp`.
- Tests: `wp-49.test.js` 15 (+4: grades / formats, the netstat / netsh parsers in English and Hungarian, the sampler on fakes, the
  download QR); probe: the corner row's values, grades and computed colours, the menu (10), switching metrics on and saving them,
  Esc, ◉; the download QR with a throwaway relay; wp-35 channel pin 112 → 114; `relay-ports.js` 102 (+13).

## DevLap — a Lap for picking the dev work up (2026-11-23)

- The Founder asked for one sheet that opens the trackers already built, to find where the work stands and pick a dev
  line up. Preset `devlap` in `config/sheets.json` (Dev level, the whole 4 × 4 grid, focus on the terminal):
  L · Vonaltérkép 2×2 · a browser 2×2 with 13 tabs (claude.ai/code, GO-MAIN, Actions, branches, commits, releases, the
  Mobile roadmap, Rétegverem control / runs / decisions / lineage / commits / search) · Thread Board 2×1 · Claude Code
  (A) 2×2 · git 1×1 · Divergencia 1×1. The L window starts the stack server before the panes open (newSheet awaits
  `desktop.open`), so the browser's 127.0.0.1:8806 tabs load. The phone has its own DevLap (VRG Mobile D-172).
- Tests: `wp-46.test.js` +1 (tiles, focus, every tab restorable, the local tabs on the stack server's port and real
  Stack pages, the GitHub file tabs exist in the repo).

## WP-50 — the VRG Böngésző joins the Asztal: one links format, the pane gets the brain (2026-11-23)

*Number clash: the Munkamenetek work (below, 2026-11-24) also took WP-50. At the merge into main (2026-11-25) this
section kept its number and its test moved to Dashboard/test/wp-50b.test.js (run it with --all or ode --test).*

T1 and T2 of `docs/browser/TRAJECTORIES.md` (BRW-Q01 … Q04 = A).

- **One links format (T1, BRW-Q01 A).** `<userDir>/web.json` is the master of `vrg.web-links` v1 (the Data Vault's browser-kit
  format, DV-Q22). `lib/bookmarks.js` gains `snapshot()`, `applyOps(ops)` (the rules of `Browser/src/core/links.js`: http(s) only,
  the limits, idempotent) and `absorb()` (the inbox `Browser/serve.js` leaves as `web.json.inbox`; taken by rename, every 30 s and on
  each request). `lib/applinks.js` answers `vrg-app://browser/__vrg/links` inside the `vrg-app` handler, to the browser app's origin
  only: GET the links, POST ops. No preload, no IPC channel (DESKU-Q08 kept). The pane's own history is now the app's history too.
- **The pane gets the brain (T2).** `lib/search.js decide()`: a `!bang` picks an engine of `Browser/config/engines.json`, a URL
  loses its tracking parameters, one with a user name or password is refused with a Hungarian reason; `toUrl()` keeps its answer.
  `web.go` and `omni:` targets use it. The Ctrl+K palette shows Gyorsválasz (`Browser/src/core/answers.js`, loaded by the frame
  page) above the rows; a click or Ctrl+Enter copies the result.
- Tests: `wp-50.test.js` 5 (ops idempotent and written as the two arrays, the inbox absorbed once, the door's origin / method / size
  rules, `decide()`, the frame page's scripts); `wp-18` 9 unchanged. The Electron probe was not run (no Electron in the cloud
  session); `wp-08`, `wp-20`, `wp-35` (2), `wp-41`, `wp-43` fail here as before the change (they read `H:\VRG\Full`).

## WP-50b — the VRG Böngésző's knowledge and watches reach the Asztal (2026-11-23)

Phase 3 of `docs/browser/TRAJECTORIES.md` (T5, T6).

- **Küldés Claude-nak.** `lib/applinks.js` answers `vrg-app://browser/__vrg/claude` (the browser app's origin, POST, JSON, ≤ 200 000
  characters); `lib/ctx.js packText(title, text)` writes the pack file as `pack()` does; main emits `browser/claude { packId }` and
  `page/frame.js` opens the chat pane with the pack attached (`openChat`). Nothing goes to Claude until the user asks.
- **Belső keresés: Dokumentumok.** `lib/innersearch.js` takes the repo's Markdown index (`Browser/lib/docs.js`, built on the first
  search) as a third half; `search.openHit` takes `kind: 'doc'`; `page/panes/search.js` draws the section and opens a hit in the viewer.
- **Figyelés.** `lib/presets.js` gains the network kind `page-watch` (allowed hosts, no redirects, as `page-text`): the page's
  readable text (`Browser/lib/reader.js`, short lines kept) against the last run's lines, kept in the cache record's `state` (never
  sent to the page; a failed run keeps it); a change → a *Változott* item and `sources.notify`, which main sends to the relay's
  `/notify` on this PC (VRG Mobile Értesítések). Watches are added by the browser through `Browser/serve.js /api/watch` into
  `<userDir>/presets.json`, with their host in `allowHosts`.
- Tests: `wp-50.test.js` 8 (+3); `wp-20` 12 / 1 and `wp-29` 17 as before the change.

## WP-50 — Munkamenetek: Claude Code sessions inside the VRG Asztal (2026-11-24, cloud session)

- Asked for: an embedded window with one of the cloud sessions of vrg-toolset or one of the local H: sessions, as the Claude
  app shows them, and terminal views too. What exists and what does not: a cloud session already opens in a Böngésző pane
  (claude.ai/code, the DevLap's first tab); the Claude app's own native window cannot be embedded; a local session reaches the
  same web view only through Remote Control; a cloud session has no terminal to embed, only `claude --teleport` brings it down.
- New pane kind **`sessions`** (Munkamenetek; catalog item `sessions`, Dev, under `dev:ai`, beta; dock + Ügynökök section):
  the local sessions of A (`~/.claude`) and B (`Full\home\claude-account-b`), newest 120, each with account, age, ÉLŐ, title
  (the first real prompt, else the summary), project folder name, branch and size; filter by account and words. Buttons:
  **Folytatás** (`--resume <id>` in the transcript's own `cwd`), **Másolat** (`+ --fork-session`), **Távvezérlés**
  (`/remote-control` as the first prompt: unverified, see the handoff), **Vászon** (the Munkavászon at `#s=<id>`); bar:
  **Felhő** (claude.ai/code in a Böngésző pane), **Áthozás** (a Claude terminal in the repo with `--teleport`), **Frissítés**
  (also every 20 s while shown). DESKU-Q25.
- `shell/lib/sessions.js` (list / resume / teleport / canvas / find): the page names an account and a lowercase UUID; main finds
  `<root>/projects/*/<id>.jsonl` and reads the folder from it. Replies carry no path (the folder's last name only). Live =
  written in the last 2 minutes: Folytatás is refused (two processes on one transcript), Másolat works. A vanished folder is
  refused by name. `VRG_SESSIONS_ROOTS="A=<dir>;B=<dir>"` replaces the roots (tests only, CONTRACT §4.9).
- IPC `sessions.list / resume / teleport / canvas`; preload `vrg.sessions`; the kind added to `shell/lib/layout.js` and
  `sheets.js` KINDS, `page/layout.js`, `page/sheets.js` (picker MM), `panes/empty.js`, `shell/lib/palette.js`, `desk.js`
  (one instance, focused); `panes.css` (A edge accent, B edge warm, ÉLŐ in ok-green).
- SessionCanvas: `/api/sessions?s=<uuid>` adds that session when it is older than the newest 80; the page opens `#s=<uuid>` and
  switches *mindig a legújabb* off.
- Tests: `wp-50.test.js` 7 (fixtures in a temp folder); wp-35 channel pin 115 → 119 and the `sessions` namespace; the full
  `Dashboard/test` suite on Linux: 309 pass, the same 68 environment failures as before the change (no H:, no Electron). A
  Chromium render of the pane with a stubbed `vrg`: rows, computed edge colours, every button's call. The Munkavászon's `#s=` on
  a throwaway config folder of 85 sessions. **Not run:** the Electron probe `shell/selftest/wp-50.js`, check-start /
  check-catalog against H:, inventory.js (needs the anonymise map), the real `claude` flags. All in
  `docs/handoff/2026-11-24_munkamenetek-H.md`.
- **Local check (2026-11-25, H:, a worktree of the branch):** WP-50, 51, 52, 35, 46, 24 green; the Electron probe
  `selftest/wp-50.js` green on its first run, unchanged. `--all`: 468 pass and the same 4 failures as `main` before the branch
  (449 pass), all from the catalog entry `sketcher.house3d`, which also makes check-catalog exit 1 on `main`. check-start exits
  0 from the main checkout (a worktree cannot find START.cmd). The probe listed 120 sessions (A 118, B 2), newest first.
  inventory.js + classify.js refreshed: 631 rows. Real `claude` on account A: `--resume` returns the history, `--fork-session`
  makes a new id and leaves the old transcript byte-identical, `--resume --model opus` continues on opus, `--teleport` lists
  the cloud sessions (none pulled: the clean-tree / branch needs are untested). `/remote-control` as the first prompt runs as a
  command but opens an Enable / Never mind menu that needs one keypress. Account B's sign-in had expired: its checks did not
  run. **Live marker:** Claude Code writes `~/.claude/sessions/<pid>.json` (sessionId, cwd, procStart = the process start,
  status busy / idle / waiting); the 2-minute file-age guess missed a live session whose transcript was 18 minutes old.
  Proposed: use these files + a pid check; not changed.
- **Follow-up (2026-11-29, H:, the Founder's go-ahead):** the live marker is in. `lib/sessions.js` reads `<config>/sessions/<pid>.json`
  (only `pid` and `sessionId`; the `.key` files are never opened) and counts a session live while its pid runs; the 2-minute file
  age stays as the fallback. On H: 7 of 120 sessions were live, 6 of them idle windows 49–85 minutes old that the old rule missed.
  `wp-50.test.js` + 1 (markers, a dead pid, a bad marker, resume refused for an idle open window).

## WP-51 — Munkamenet-tábla: board labels on a Lap (2026-11-24, cloud session)

- Asked for: besides the list, a board like the Desktop's 4 × 4 Lap; around every window its origin (local / cloud / another
  machine) as text and as a colour frame, the session's title above, a note below; each of the four shown or hidden on the board,
  and overridable per window by right-click. Approach B of `docs/research/2026-11-24_elosszuro-roadmap.md` §1: a Desktop Lap
  with labels, not a second grid. DESKU-Q26.
- `shell/lib/sheets.js`: optional `sheet.board = { kind?:'sessions', show:{ origin, color, title, note } }` and
  `win.deco = { origin?, machine?, account?, session?, title?, note?, color?, show? }`, strictly validated (no other key, texts
  ≤ 80 / 200 / 40, no control characters); `setBoard`, `setDeco` (null / '' = back to automatic, an emptied deco is removed),
  `boardOf`, `label(sheet, win, auto)` (the board's switches, the window's overrides, then what the pane reports).
- `page/sheets.js`: every window has a label bar above (origin chip + title) and a note bar below; the frame takes the colour
  (`data-deco`: ice local, violet cloud, warm machine, or the window's own). Automatic: a `claude-a/b` terminal = Helyi · A/B with
  the title Claude Code sets (term.title events); a browser on claude.ai/code = Felhő with the page title. Right-click on the bars
  or Címkék… in the window menu: Cím…, Megjegyzés…, Eredet (Automatikus / Helyi / Felhő / Másik gép…), Szín, Ennél az ablaknál
  (each of the four: tábla szerint → mindig → soha), reset, the board switches. Double-click the title / note to edit. Sheet tab →
  Tábla-címkék… turns labels on for ANY Lap. `VRGSheets.sessionBoard()` makes the Munkamenetek board once (Vezérlő 4 × 1 on top,
  Munkamenetek 1 × 3 on the left) and switches to it; `decorate(id, deco)`, `labelOf(id)`, `onBoard()`.
- Main hands its labels over: `claudeterm.open({ deco })` → `layout.open { …, deco }` → `frame.adoptTerm` → `VRGSheets.decorate`;
  a resumed session = local, its account, its id and title; Áthozás = local, "Áthozva a felhőből".
- Munkamenetek: **Tábla ⇄ Lista** button; **Gyors elérés** right panel (`shared/sidepanel`, folded to its icon rail when the
  pane is narrower than 560 px): Munkavászon, Ügynöknyom, Napló, Divergencia, Rétegverem, Vonaltérkép (Egyszerű) + Futásnapló,
  Vezérlőterem, Döntésnapló, Thread Board, Kontextuscsomag, Claude oldalchat, GO kódszavak, Promptok (Részletes), via `VRGDesk.open`.
- `shared/sidepanel/` (new, a fork of this work): the Planner's side panel (`Planner/projects/varler-planner/src/05db-layout.js`,
  `shell.html` `.side`/`.grp`) as a plug-in for any page: modules with controls, simple / detailed mode, icon rail, resize grip,
  per-key saved state; built-ins links / toggles / notes / status; `README.md` lists six more hosts. Loaded by `vrg-desktop.html`.
- Tests: `wp-51.test.js` 5; `shared/sidepanel/test` 7 (one in Chromium). A Chromium render of a mock board with the real CSS:
  frames ice / violet / warm from computed styles, no page errors.
- **Local check (2026-11-25, H:):** WP-51 green. An Electron probe with a fake `claude`: Tábla opens the Munkamenetek Lap
  (Vezérlő 4 × 1 on top, the list 1 × 3 on the left) and the button turns to Lista; a resumed session lands with HELYI · A, its
  title and an ice frame; origin Laptop gives GÉP: LAPTOP and a warm frame; Gyors elérés starts folded at 395 px. Fixed: the dock
  showed the raw kinds `sessions` / `controller` (`PANE_HU` in `page/desk.js` lacked them). Screenshot:
  `Full\_share\munkamenet-tabla-2026-11-25.png`. Not done by hand: the right-click menu, Tábla-címkék…, a violet cloud window, the
  native-view shift under a label bar.

## WP-52 — Vezérlő + Előszűrő: one prompt box, filtered into a new session (2026-11-24, cloud session)

- Asked for: a central controller above the board. Section 1 = one prompt box; Egyszerű: ＋ (attach) and Küldés; Részletes: a
  row of buttons (Tallózás, Legutóbbiak, Mappa, Galéria, Fotó, QR, Küldés). A prompt is never sent as typed: an offline filter decides
  whether it is a new independent request or one that depends on VRG work and context, and dresses it with a harness (sources,
  rules, output form, model) for consistent and cheaper sessions. Section 2 is the Founder's next part (a placeholder).
- `Prefilter/` (new, a fork of this work): `prefilter.js` (`buildIndex` / `loadIndex` with a gitignored cache, `analyze`, `dress`),
  `rules.json` (thresholds 0.55 / 0.3, weights, intent and continuation words, the three Hungarian templates), `common-words.json`,
  `cli.js`, `README.md`, tests 7. Index here: 445 entities, ~0.1 s; 6–10 ms per prompt.
- `shell/lib/gate.js`: attachments as ids (main's dialog, the recent list in setting `gate.recent`, a roots.json folder, a camera
  photo saved to `Full\inbox\vezerlo`), paths only inside main's prompt; `analyze` (verdict, anchors, the dressing, where it would
  start) and `send`: always dressed; independent → `Full\home\claude-free` (no CLAUDE.md: no VRG context loaded), context /
  unsure → the repo; `--model` from the verdict or the user; window labels (title = first line, note = the route + model).
  `claudeterm.open` takes `maxPrompt` up to 12 000 for a dressed prompt.
- IPC `gate.analyze / send / pick / recent / folders / photo` (wp-35 pin 119 → 125); preload `vrg.gate`; pane kind `controller`
  (`page/panes/controller.js`, panes.css), catalog item `controller` (Dev, under `dev:ai`, beta). QR uses Chromium's
  BarcodeDetector where the platform has one (not on Windows desktop: the pane says so and points to VRG Mobile).
- The frame page's session has no permission handler (Electron allows by default), so the camera works; that default is itself a
  finding for the local session (handoff), not changed blind.
- Research: `docs/research/2026-11-24_prompt-prefilter-research.md` (sourced notes) and `2026-11-24_elosszuro-roadmap.md`
  (the board choice, the pipeline of five stages, 11 vectors).
- Tests: `wp-52.test.js` 6 (a fake Előszűrő, then the real one on this repo); the full Dashboard suite: 320 pass, the same 68
  environment failures as before WP-50. Not run: Electron, the camera, the real `claude --model`.
- **Local check (2026-11-25, H:):** WP-52 green under Electron 44.7.1. `node:sqlite` works in Node 24 and in Electron, so the
  index takes the Stack: 1 243 entities (with `VRG_FULL` set and the Stack database present). A dressed 1 978-character accented
  prompt arrives intact as one argument of `claude.exe` on Windows. Vezérlő probe: "írj egy verset a télről" → independent,
  `claude-free`, but **sonnet** ("írj egy" is the build intent; only an independent question drops to haiku; open); "GO MOBILE hol
  tartunk?" → the repo, sonnet; "folytasd" → the reason names the earlier session; a forced Önálló wrote an `override` label.
  The frame page grants camera, microphone (a stream opened), notifications, geolocation, clipboard-read and MIDI without asking;
  proposed: a handler allowing video only, one-shot after Fotó (not applied). No `BarcodeDetector`: the pane points to VRG Mobile.
  Not done: Fotó with a real camera, the attach dialogs by hand.
- **Follow-up (2026-11-29, H:):** the frame permission handler is in: `lib/frameperms.js` on the default session, installed before
  the window opens. The microphone only while Diktálás is on (audio only); the camera once, within 10 s after Fotó / QR (new IPC
  `gate.camera`, the Vezérlő calls it just before `getUserMedia`); clipboard read / write and fullscreen; everything else denied;
  only file:// pages. The WP-54 probe now checks in Electron: notifications `denied`, geolocation `denied`, the camera not opened
  (this PC has none: `NotFoundError`, so the one-shot after Fotó is covered by the unit test only). wp-52 + 1 test, wp-35 pin 151.

## WP-53 — Előszűrő next steps: hook, negation, work-line memory, evaluation, the stronger-model step (2026-11-25, cloud session)

- The roadmap's first vectors (`docs/research/2026-11-24_elosszuro-roadmap.md` §3: 1, 3, 4, 7 and negation).
- `Prefilter/hook.js`: the Előszűrő as a Claude Code `UserPromptSubmit` hook. The first prompt of any session gets its dressing as
  `additionalContext`; later prompts stay quiet unless a new named thing appears or an independent session turns to VRG (a two-line
  "új horgony" note with one Stack search). Skips Vezérlő-dressed prompts, slash commands, `VRG_PREFILTER_OFF=1`; never blocks, never
  logs the text. `--install [--user] [--dry]` writes the settings entry with absolute node and script paths. **Not installed**: it
  would run in every session of the repo; the Founder decides (handoff step 6).
- `prefilter.js`: negation (`rules.negation`: a window after ne / nem / not / without …, before nélkül → weight × 0.1, no anchor) and the
  prior (`analyze(…, { prior })`, `rules.prior`): a bare continuation word takes the previous session's anchors.
- `Prefilter/eval.js` + `eval/seed.jsonl` (44 made-up prompts, hu + en): run / fit (weighted cost: context judged independent = 3)
  / extract (the first prompt of every local session) / label (c / i / s / q). Labels and candidates stay in the gitignored cache.
  Seed set: accuracy 0.886, no context → independent mistake; the fit's suggestion (context ≥ 0.35) is not applied.
- Vezérlő (`gate.js`): the prior is the most recent local session's first prompt (shown in the preview's reasons); a route forced
  against the verdict is recorded as an evaluation label.
- Munkamenetek: **Erősebb modellel** on an idle session = `--resume <id> --model opus` (the cascade step; IPC `sessions.resume`
  gets `stronger`).
- Tests: `Prefilter/test/next.test.js` 4 (on the real repo index), wp-50 / wp-52 extended; the full Dashboard suite: 321 pass, the
  same 68 environment failures.
- **Local check (2026-11-25, H:, a worktree of the branch):** the Prefilter + sidepanel tests 17 pass, 0 fail, 1 skipped (18). The
  hook: `--test` from the repo and from `Full\home\claude-free` gives the full dressing; the `--session t1` sequence behaves as
  specified (full dressing → nothing for "folytasd" → the two-line "új horgony · Kapu" note → nothing). `--install --dry` writes
  the absolute path of the copy it runs from, so install it from the main checkout after the merge; **not installed**. `eval
  extract`: 182 first prompts; labelling left to the Founder. With the Stack the seed accuracy drops to 0.864 (0.932 without it):
  the 2 288 Stack titles add common words as anchors (all 10 real first prompts came out as context). Proposal, not applied:
  keep only multi-word Stack titles or down-weight them. `fit --set all` suggests independent < 0.55 (no unsure band); not
  written.
- **Follow-up (2026-11-29, H:):** the Stack leak found and fixed. Not the titles' tier alone: every word of a Stack entity went into
  the lexicon (`lex`) at the full name weight (`schema`, `invoices`, `architecture` = 0.42). Now a Stack title is no word source
  at all (it still matches as a whole 2–6 word phrase, kept out of `lex`); the briefs stay body text. `INDEX_VERSION` 3 (every cache
  rebuilds). Seed accuracy with the Stack 0.818 → 0.932 (= without it); the Prefilter tests 11 / 11 with and without the Stack
  (main with the Stack: 3 failures). `common-words.json` + hanem, viszont, pedig, tehát, illetve, beszéljünk. The negation test now
  asks "not context" instead of "independent": the corpus has its own solar notes since 2026-11-18 ("napelem"), so 0.302 = unsure.
  `fit --set all` after the fix: the current thresholds (0.55 / 0.3) are already the cheapest, so the earlier "independent < 0.55"
  came from the leak; **rules.json thresholds unchanged.** "írj egy …" now goes to haiku: `models.independentBuild` (a short,
  anchor-less independent build prompt), next to `independentAsk`.

## WP-55 — Parancs-héj: the voice command overlay (phase 2 of the voice work, 2026-11-25, cloud session, a fork)

- Asked for: short spoken commands and questions on top of the whole Desktop (push-to-talk, like the control-assist shell of
  Westworld S1E5), the answer in as few words as possible, while it drives the Desktop and knows what is on screen. Phase 1
  (WP-54, the offline dictation) delivers the words; this layer understands and acts on the `command`-mode ones.
- `Voice/command/commands.json`: the registry as data, 34 commands with Hungarian and English ways to say them. It covers:
  - open a catalog item, go to a Lap (next / previous), the Munkapad, the board / list, the Dashboard or Desktop view;
  - focus / maximise / restore / shrink / **close** a window;
  - Munkamenetek: resume the latest, on opus, open the canvas;
  - the Vezérlő: fill (never sends), **send**, clear;
  - window labels: note, title, machine, origin, colour;
  - the level with an authorisation phrase;
  - questions: screen, window, sessions, live, Vezérlő;
  - mégse, ismételd, súgó.

  Plus the wake word, the fillers, yes / no, the auth phrases, colours, origins, machines, pane-kind names, and `phrases` (the words
  phase 1 biases the recogniser towards). `build.js` writes `commands.js` (`window.VRGVoiceCommands`) for the frame page, whose CSP
  cannot fetch JSON.
- `Voice/command/parse.js` (UMD): fold and stem exactly as `Prefilter/prefilter.js` does, then a phonetic layer (double letters,
  ly→j, w→v …) with an edit distance that grows with the word, so recogniser slips land ("planert", "bögésző"). Patterns with
  `{slot}` / `{slot?}`, fillers dropped, up to two unknown words skipped. Slots resolve against the catalog, the Lapok, the visible
  windows ("ez / this" = the focused one), colours, origins, machines, levels, the auth phrase and free text (kept as spoken).
  Two close candidates give a ≤ 5-word ask-back ("Melyik: X vagy Y?"), answered by name or "az első / a második"; confidence
  < 0.6 asks "Úgy érted: …?".
- `Dashboard/page/voicecmd.js` + `voicecmd.css`: the HUD over the top strip (DOM chrome, never under a native view; the shell's
  `desktop.cover` hides the native views only while it asks, takes typed input or shows its history). It shows the live words
  while listening, then a ≤ 6-word answer with a dim detail line and a hover history (last 5).
  - It acts only through the page APIs: VRGDesk, VRGSheets (activate, showTree, sessionBoard, decorate, labelOf), VRGFrame, the
    Vezérlő pane instance, `vrg.sessions`. Maximise / shrink click the Lap window's own header buttons.
  - Closing a window and sending a prompt wait for "igen" (spoken, typed, Enter or the button, 12 s); mégse or Esc cancels.
  - "írd a vezérlőbe: …" only fills the box.
  - dev / all levels need the phrase ("VRG, fejlesztői szint. Jogosult vagyok."), and the answer says that speaker verification
    comes in a later phase.
  - "Mi van a képernyőn?" is built by `providers` from the Desktop's own state: the view, the Lap, its windows with their labels,
    the focused one, the live sessions. Phase 3 pushes a screen-reading provider there.
  - Typed fallback: Ctrl+Shift+Space. It attaches to `window.VRGVoice` (WP-54) when it appears and ignores `dictate` events.
    `window.VRGVoiceCmd = { run, parse, state, vocabulary, providers, describe, openInput }`.
- Tests:
  - `Voice/command/test/parse.test.js`: 6 tests, 71 utterances in Hungarian and English, with slips, slots, confirmations, auth, ask-back and unknown input.
  - `Dashboard/test/wp-55.test.js`: 5 tests (the registry, every act has an executor, confirm on close / send, phrases cover the commands, commands.js in step, the helpers).
  - A Chromium run with stub VRGDesk / VRGSheets / VRGFrame / vrg / VRGVoice: 19 checks (open, the confirm flow by voice, Esc and button, fill never sends, the level gate, the screen summary, max, note, resume, canvas, ask-back, voice final, dictate ignored, unknown, typed fallback, colours from the tokens), no page errors.
  - The full Dashboard suite: 326 pass, the same 68 environment failures. Not run: the real Electron frame, a real microphone.
- Wiring (the main session): `voicecmd.css` after `panes.css`, then the scripts `../../Voice/command/commands.js`,
  `../../Voice/command/parse.js`, `voicecmd.js` after `desk.js` / `sheets.js` (their order relative to WP-54's `voice.js` does not matter).

## WP-54 — Diktálás: offline push-to-talk speech to text (2026-11-25, cloud session, phase 1 of the voice line)

- Asked for: hold a key, speak Hungarian or English, see the words live in our own text boxes (the Vezérlő's first). The recording
  must start within 0.5 s and the tool must work offline, biased to our vocabulary. Never type into third-party pages or programs;
  the text goes through the Előszűrő only when sent.
- Engine: whisper.cpp's `whisper-server` (MIT) as a resident child process on 127.0.0.1, model large-v3-turbo q5_0 (small as the
  fallback). Pseudo-streaming: re-decode every 400 ms, a word is fixed once two decodes agree. The vocabulary is the `prompt`
  (≤ 600 chars). sherpa-onnx (hotwords only for transducers, no Hungarian one) and Vosk (no Hungarian) were left out. The reasons and
  sources are in `Voice/README.md`. The engine release (tag v1.8.3, `whisper-bin-x64.zip`) is pinned by sha256; the models are not
  pinned yet (Hugging Face was not reachable from the cloud).
- `Voice/`: `engine/` (host, whisper-server adapter, fake, stable prefix, WAV), `vocab/` (build.js + extra.txt), `fetch.js` +
  `voice-manifest.json`, tests 6.
- Desktop:
  - `shell/lib/voice.js` + IPC `voice.status / enable / start / chunk / stop / cancel` (wp-35 pin +6, whisper-server is an allowed
    child); settings `voice.enabled` (off), `voice.key` (F9), `voice.lang`, `voice.model`.
  - The page: `page/voice.js` (window.VRGVoice: the contract with WP-55), `voice-worklet.js` (16 kHz PCM16, 20 ms frames; the same
    resampler drives a ScriptProcessor fallback when the worklet module cannot load from file://), `voice.css`.
  - The Vezérlő's 🎤: hold to dictate, right-click to switch on / off.
  - Catalog item `voice`.
- Chromium (fake microphone, a stub of main):
  - key-down → first audio sent 13–14 ms, with 300 ms of pre-roll;
  - the live words selected and outlined in the textarea, the final in place;
  - Shift + F9 and a password field give command mode, untouched; Esc restores the field;
  - `simulate()` works the same;
  - the worklet path ran with file access, the ScriptProcessor fallback without.
- Tests: `Voice/test/voice.test.js` 6, `wp-54.test.js` 6.
- Not run: whisper-server itself (a Windows exe, and no model here), Hungarian accuracy, CPU load, the Electron probe
  `shell/selftest/wp-54.js`.
- **Local check (2026-11-26, H:):** WP-54 green under Electron 44.7.1, three runs in a row; the microphone opened, capture = `worklet`.
  - Fixed the probe: the Vezérlő draws itself again shortly after it opens (a new textarea), so `simulate()` wrote into the old,
    detached box. The probe now waits until the box has stayed the same for 600 ms. The same can drop words spoken in the first
    second after opening the Vezérlő. Open.
  - Fetched and pinned: large-v3-turbo q5_0 (sha256 3942217…ffa7e2) and small q5_1 (ae85e4a…0411bb), both equal to the LFS hash
    Hugging Face publishes; the engine v1.8.3 as pinned.
  - Bench without a microphone: anna / amy spoke 10 Hungarian and 10 English sentences with VRG words, pushed at real-time pace
    through the real host + whisper-server with the vocabulary prompt (i5-10400F, GTX 1050 Ti 4 GB):
    - turbo on the CPU build: 51 s per sentence (the encoder takes 54.6 s per 30 s window, AVX2, 8 threads). Unusable here.
    - turbo on the CUDA 12.4 build (v1.8.3, hash = GitHub's digest, unpacked to `tools\voice\bin\v1.8.3-cublas12.4`, not in the
      manifest, not used by the Asztal): encoder 1.76 s; first partial ~4.5 s, final 4–7 s after key-up, CPU ~20 %; WER hu 25 %,
      en 1.7 %.
    - small on the CUDA build: first partial ~1.5 s, final 0.5–1 s; WER hu 45 %, en 1.7 %.
    - `auto` took one Hungarian sentence as Portuguese (turbo) and one as English (small). Silence gave "Kéneze" (turbo) and ","
      (small). Numbers come out as digits. Typical misses: "plennert", "Rétegverem", "dugalj". anna's own Hungarian is imperfect,
      so a real voice may differ.
  - Proposal, not applied: the CUDA build in the manifest, turbo with the language fixed to `hu`, and a silence gate.
- **Follow-up (2026-11-29, H:, the Founder's go-ahead; English first, Hungarian later):**
  - The CUDA build is in the manifest: `engineCuda` = `whisper-cublas-12.4.0-bin-x64.zip` of the pinned tag v1.8.3, sha256
    `c12a5633…dfb0` = the digest GitHub publishes for the asset (checked 2026-11-29). `node Voice/fetch.js engine-cuda` installs it
    to `bin\v1.8.3-cublas12.4` and records it under `installed.json` `engines` (the CPU build stays `engine`); fetch.js reuses a
    download already in `download/` when its hash matches. New setting `voice.engine` = auto (the CUDA build when installed, the CPU
    build if it does not start) | cuda | cpu; `status().build` says which.
  - `voice.lang` default `auto` → `en` (the Founder: English first). `auto` also doubles every decode (4.2 s instead of 2 s here).
  - The silence gate: `Voice/engine/host.js` `gateRms` (the loudest 20 ms frame, `wav.js peakRms`); no decode until a frame is
    louder, a press that never was ends empty with `silent: true`. A punctuation-only final is dropped too. Setting `voice.gate`
    (default 200, 0 = off; the fake engine runs without it). Without the gate 2 s of room noise came out as "Köszönöm, hogy
    megnézted!".
  - Partials start at 0.8 s of audio (`minMs` 800 for the real engine): from 0.4 s the vocabulary prompt won ("OPENWRT," for "Open").
  - The Vezérlő's early-word loss is fixed in `page/voice.js`: when the box being dictated into is drawn again, dictation finds the
    new box by its pane and role and goes on there, the words so far included. The WP-54 probe replaces the box mid-utterance:
    green with the fix, `""` without it.
  - Real run through `lib/voice.js` (amy's English sentence at real-time pace, CUDA, turbo, en): engine up in 1.4 s, first partial
    ~3 s, final 3.1–3.6 s after key-up, "Open the planner and show me the Kapu sign in page" (only the case of "Planner" wrong).
  - The user manual: `docs/voice/DICTATION.md` (linked from `Voice/README.md`).
  - Tests: `Voice/test` 7 (+1 the gate), `wp-54` 6 + the probe, `--all` 541 pass / 0 fail, selftest ok.
  - inventory.js + classify.js refreshed: 686 rows (+ `dashlib:frameperms`, + the `docs/voice` pack).

## WP-56 Szem + WP-57 Hang — phase 3 of the voice work: read the screen, answer aloud (2026-11-25, cloud session, two forks + the wiring)

- Asked for: phase 3 of `docs/research/2026-11-25_voice-roadmap.md`. Read what is on screen in any program (read-only, offline) and
  say the overlay's short answer aloud.
- **`Voice/screen/`** (the screen fork):
  - `uia-host.ps1` is one long-running Windows PowerShell 5.1 process that reads the foreground window's UI Automation tree. It talks
    in JSON lines, is ASCII only, has no input or write calls, never reads a password value, and answers `elevated` for an elevated
    window.
  - `screen.js` gives `describe('focused' | 'windows' | 'error' | 'read')` with a terse Hungarian `say`. Redaction (e-mail, phones,
    IBAN, 8-8-8 accounts, cards by Luhn, tokens) runs before anything leaves it. The allow / deny policy never names a denied window.
    The Asztal's own windows come back `own`.
  - `ocr.js` uses tesseract.js 7.0.0 with hun + eng as the fallback when the tree is thin. Real OCR here read every accent, at
    confidence 93 and about 0.2 s a read.
  - `fetch-ocr.js` pins tessdata_fast 4.1.0 by sha256.
- **`Voice/tts/`** (the speech fork):
  - `tts.js` drives sherpa-onnx-node 1.13.8 (Apache-2.0, prebuilt; 2.x dropped espeak-ng and breaks Piper) with the Piper voices
    anna, berta, imre and amy. A real 6-word Hungarian answer took 64–157 ms once warm.
  - The SAPI fallback is `sapi-host.ps1`.
  - The queue holds one answer at a time; the newest waiting one wins; `stop()` is the barge-in.
  - `speakable()` and `lexicon.json` make terms sayable: VRG, GO …, M16, numbers, %.
  - `fetch-tts.js` pins every file (sha512 for the npm packages, sha256 for the voices).
  - **The voice licences are UNCLEAR:** the Hungarian datasets are CC0, but every voice was fine-tuned from "lessac", which is widely
    reported as non-commercial. That is fine for answers on the Founder's own PC; anything shipped needs his decision.
- **The Desktop wiring** (this session):
  - An optional global push-to-talk key (`voice.global`, Ctrl+Alt+V): press = listen, press again or 8 s = stop. It works while
    another program is in front, and the window in front at the press is read at once (the glance, `lib/eyes.js`).
  - The answer shows in a small always-on-top window (`lib/hudwin.js`, `page/hud.html`). It takes no focus or input, and its preload
    can only receive.
  - `lib/speak.js` wraps Voice/tts: PCM goes to the page as base64 Float32, the `web` engine uses the OS voices, and `warm()` loads the
    voices at startup.
  - IPC `screen.describe/status`, `speak.say/stop/status` and `hud.show` (wp-35 pin 131 → 137); PowerShell is on the spawn list.
  - New overlay commands: melyik program ez, milyen ablakok vannak nyitva, mi a hiba, olvasd fel, csend, beszélj, ne beszélj.
  - Every answer is spoken; any new push-to-talk stops the voice. "mi van a képernyőn" is about the program in front only when it
    came from the global key.
  - Everything is off by default (`screen.enabled`, `speak.enabled`, `voice.global`). There are deny lists for password managers,
    banking and private windows.
- **Tests:**
  - `Voice/screen` 10 (1 needs the language data), `Voice/tts` 9 (1 needs the voice), `wp-56` 5, `wp-57` 2.
  - The full Dashboard suite: 339 pass, the same 68 environment failures.
  - Chromium (the real page scripts, main stubbed): the global flow, screen commands, spoken answers, barge-in and mute.
  - The answer window rendered.
- **Not run:** the PowerShell helpers (no Windows here), the addon inside Electron, the global key, a Hungarian SAPI voice, and Avast's
  reaction to the helpers' first start.
- **Local check (2026-11-26, H:):** WP-56 and WP-57 green; `Voice/screen` + `Voice/tts` + the WP-54/55 unit tests 29 pass, 2 skipped.
  - Fetched: the hun / eng tessdata and tesseract.js; the sherpa-onnx addon 1.13.8 with anna and amy (licences still UNCLEAR, own PC
    only). Fixed `screen/fetch-ocr.js --npm` (Node 24 refuses to start `npm.cmd` directly: now through `cmd.exe /d /s /c` with a
    fixed command line) and `tts/fetch-tts.js` (Windows 10's tar.exe has no bzip2: the `.bz2` layer now goes through 7-Zip when it
    is installed, after the sha256 check).
  - `uia-host.ps1`: Avast did not block its first start; it comes up in 1.9 s and stays up; then `windows` 43 ms, `focused` on the
    Claude app 1.5 s each time (UI Automation, no OCR needed).
  - `sapi-host.ps1` hung: `[Console]::In.ReadLineAsync()` blocks on .NET Framework, so no `ready` before the first request and every
    answer one line late. Fixed with a StreamReader over the raw stdin; `ready` in 0.5 s, voices in ~50 ms; Hazel spoke.
  - Windows has a Hungarian voice, **Microsoft Szabolcs**, but as a OneCore voice only: System.Speech sees Hazel and Zira (en). Open.
  - `detectLang('This is a test.')` says `hu`, so SAPI refuses a short English answer. Open.
  - The real sherpa test fails on its 300 ms limit: anna needs ~0.1 s per second of audio (387 ms for a 2.7 s sentence; 62–414 ms
    over five). Proposal: a limit relative to the audio length. Not changed. The queue / barge-in test failed once under load, then
    5 / 5 (its 5 / 40 ms timers against a 30 ms fake voice).
  - Not done (needs the Founder at the PC): Ctrl+Alt+V with Chrome / VS Code / Total Commander / Explorer, the deny lists
    (KeePassXC, OTP Bank, InPrivate), the answer window's focus, "csend", "ne beszélj"; a rule for `jobs\` windows; the permission
    handler (microphone, camera, screen capture).
- **Follow-up (2026-11-29, H:):**
  - `detectLang` fixed (`Voice/tts/tts.js`): an accent is Hungarian, otherwise Hungarian function words are counted against English
    ones; "a" counts for neither. 'This is a test.' → en; 'Megnyitottam a lapot' / 'Nincs ilyen ablak' → hu.
  - The real sherpa test's limit is relative: 300 ms + 0.25 × the audio length. The queue / barge-in test's fake voice takes 80 ms a
    sentence (was 30, against a 40 ms stop); "stop is quick" < 400 ms. With `VRG_TTS_REAL`: 9 / 9, three runs in a row.
  - The `jobs\` rule: the built-in deny lists of `Voice/screen/screen.js` are now a floor (a `screen.deny` / `screen.denyTitles`
    setting adds to them; before, the settings default replaced them and had no `jobs`, so the client-folder rule never applied in the
    Asztal). And main adds the names of the folders in `<Full>/jobs` as literal title rules (`jobTitleRules`; Explorer and VS Code
    show a folder's name, not its path), listed again at most every 5 minutes.
  - Not done: the Szabolcs (OneCore) voice, parked by the Founder until the English path is settled.

## WP-58 Kéz + WP-59 Hangazonosítás — phase 4 of the voice work: act in other programs, know the voice (2026-11-25, cloud session, two forks + the wiring)

*Number clash: Fényjel R4 / R5 (below, also 2026-11-25) took WP-58 and WP-59 on main. At the merge into main (2026-11-26) both
keep their numbers; this section's test is `Dashboard/test/wp-58b.test.js` (run it with `--all` or `node --test`).*

- Asked for: phase 4 of `docs/research/2026-11-25_voice-roadmap.md`. The Founder's rule decides the shape: spoken words never type into
  another program. So there is no text entry of any kind, only clicks and states.
- **`Voice/hands/`** (the actions fork):
  - `act-host.ps1` is one long-running PowerShell helper with ops `ping` / `windows` / `find` / `do` / `state`. It is ASCII only, and a
    static test proves it names no SetValue, SendKeys, SendInput, keybd_event, mouse_event, Clipboard, PostMessage, SendMessage or
    SetFocus.
  - Verbs: invoke, toggle, select, expand / collapse, scroll, focus-window, window min / max / restore / close.
  - `rules.json` sets the risks:
    - reversible: scroll, select, expand, switch, minimise / maximise, a tab;
    - confirm: click, toggle, close;
    - blocked: the Asztal itself, elevated windows, password fields, installers, UAC, Windows Security, password managers, shells,
      and about 80 names (delete, send, pay, buy, approve, sign out, install, restart, push, deploy … and the Hungarian forms).
  - Plans are bound to the window and the element (RuntimeId), expire, and run once. `do` is never retried. `stop()` kills an
    action in flight. The log holds names only.
- **`Voice/identity/`** (the speaker fork):
  - CAM++ (3D-Speaker, Apache-2.0 code, VoxCeleb CC BY 4.0, reported 0.73 % EER) on the same sherpa-onnx-node 1.13.8 as Voice/tts.
  - Enrolment takes 3 samples of ≥ 1.5 s of speech; the newest 10 are kept, with consistency checks. The default threshold is 0.5.
  - It stores embeddings only (about 4 KB a sample, never audio). `calibrate.js` suggests a threshold from real WAVs; `fetch-identity.js`
    fetches the model.
  - Real run here, on synthetic Piper voices only: the owner scored 0.77–0.89, others at most 0.41. A synthetic voice enrolled just as
    well, which is the replay / cloning caveat in practice.
- **The Desktop wiring** (this session):
  - IPC `hands.plan/act/stop/log` and `identity.status/enroll/verify/reset` (wp-35 pin 137 → 145). Main gates actions: `hands.enabled`
    (off by default) and the Dev level.
  - The kill switch: the global voice key while an action runs, plus the spoken "állj" / "stop" / "mégse".
  - The action log goes to `logs/hands.jsonl` (names only). The voiceprint is in the DPAPI-encrypted secrets store, and the model comes
    from `identity/installed.json`.
  - `lib/voice.js` keeps the last COMMAND's audio in memory only (≤ 12 s, for ≤ 30 s, handed out once; dictation is never kept).
  - The overlay plans first:
    - reversible → runs at once, under a red "acting" frame;
    - confirm → "igen"; a matched voice (`identity.enabled`) answers it at the Dev level only;
    - blocked → refused;
    - the All level needs a key (Enter / the button), never a spoken yes.
  - From the global key the window commands act on the program in front.
  - "add át Claude-nak: …" fills the Vezérlő with the task and the screen lines, fenced as data, never as instructions. Sending still
    asks and goes through the Előszűrő.
  - New phrases: kattints, nyomd meg, pipáld be, válaszd ki, görgess, válts át, mit csináltál, állj, tanuld meg / felejtsd el a
    hangomat, ki beszél.
- **Tests:**
  - `Voice/hands` 6, `Voice/identity` 8 (one needs the model), `wp-58b` 4 (was wp-58).
  - The full Dashboard suite: the same 68 environment failures. Every Voice / Prefilter / sidepanel suite: 60 pass, 3 skipped (they
    need the downloaded models).
  - Chromium (the overlay, main stubbed): reversible runs at once; confirm asks; a matched voice at Dev answers; All never accepts a
    spoken yes; blocked is refused; close from the global key asks once; the hand-off is fenced; "állj" stops.
- **Not run:** both PowerShell helpers (no Windows here), real UI Automation actions, a real voice, the speaker check inside Electron.

## WP-58 Fényjel home — rollout R4 of the Fényjel design system (2026-11-25, cloud session)

- **A third look:**
  - `ui.look` now takes `fenyjel` next to `melyviz` and `grafit`.
  - The palette has *Megjelenés: Fényjel*, and the toggle cycles Mélyvíz → Grafit → Fényjel.
  - The frame loads `shared/fenyjel/` (fonts, `fenyjel.css`, `icons.js`).
  - `page/fenyjel-home.css` maps the Mélyvíz tokens onto Fényjel, so the panes and dialogs follow.
- **The Irányítópult under Fényjel is the `shared/fenyjel/DESIGN.md` §7.3 home** (`page/fenyjel-home.js`; desk.js hands the view over):
  - **The family rail:** home plus the eight families; each one filters the grid.
  - **The top row:** the LED clock and date, a search field that opens the palette, and the level switch.
  - **Continue cards, three at most:** open jobs with their step meter, then the DevLog lines waiting on you.
  - **The grid:** every openable catalog item outside Rendszer, as a pixel-glyph tile with one word, in family order.
    `GLYPHS` covers the whole catalog; an unknown item falls back to its group's family and a monogram.
  - **The console column:**
    - This PC: the new `desktop.sys`, the same `relay-sys.js` sampler the phone's Vezérlőpult reads, polled every 3 s.
    - START's servers with switches: the new `desktop.serverStart`, which is dry in the selftest, and the existing stop.
    - The toasts, shown as a console log.
- **IPC:** `desktop.serverStart`, `desktop.sys` (wp-35 pin 137 → 139).
- **Tests:**
  - `wp-58` 6.
  - The full Dashboard suite: 353 pass, the same 68 environment failures as the clean checkout (347 pass there).
  - Chromium (the real page, the bridge stubbed with the real catalog), at user level 1400 px and dev level 1000 px: the rail filter,
    a server switch calling `serverStart`, live gauges, no horizontal scroll.
- **Not run:** inside Electron (no Electron here); the real sampler on Windows (its own tests ran with the phone's R2).
- **Next, R5:** the shell chrome (title bar, dock, windows) in Fényjel.

## WP-59 Fényjel chrome — rollout R5 of the Fényjel design system (2026-11-25, cloud session)

- **`page/fenyjel-chrome.css`** restyles the shell under `html[data-look="fenyjel"]`; every rule is scoped, as wp-59 checks:
  - **The ground and the bars:**
    - the workspace ground is lit from the top, with a faint dot screen;
    - the title bar and the top strip are void and deck planes, with 3×3 LED status dots.
  - **The dock:** a shelf of glyph sockets in their family colours. A running program has a lit dot row under it, and the focused window is lit in its family.
  - **Windows:** lit planes with HUD corner brackets and a VT323 title. On focus, the edge, the brackets and a soft glow take the window's family colour; WP-51 decorations still show as the edge.
  - **Also restyled:** the tiled frame's groups and tabs, the split handles, the palette and quick bar (dark glass, pixel input), sheets, ask, toasts (a LED edge), jobs, scrollbars, and the corner dials (dark glass).
- **`page/fenyjel-chrome.js`** swaps the monograms for pixel glyphs while the look is on:
  - dock programs show their catalog glyph; open windows show the glyph of what they hold;
  - window heads show the window's catalog item glyph, else its pane kind's (`KIND_GLYPH`, all 14 kinds), and set `data-fj-family`;
  - the title bar gets a lit glyph in front of its name.
  - It watches only the dock and the sheet layer (childList), never inside the panes. Off the look, everything gets its text back.
- **Hooks:**
  - `sheets.js` puts `data-cat` on a window (its catalog id);
  - `VRGDesk.items()`;
  - the look button's title names all three looks.
- **Tests:**
  - `wp-59`: 4 pass.
  - The full Dashboard suite: 357 pass, with the same 68 environment failures.
  - Chromium (the real page, the bridge and sheets stubbed: a sheet with Planner, Terminál, Git and Claude chat) at 1400 and 1100 px:
    - windows and dock glyphed, with the families right;
    - the palette open;
    - Fényjel → Mélyvíz → Fényjel at runtime: Mélyvíz has every monogram back and no glyph or family left.
  - The top strip's overflow at 1100 px already happens in Mélyvíz; it is not new here.
- **Not run:** inside Electron (no Electron here).

## WP-60 Top strip overflow — the Asztal's top strip fits a narrow window (2026-11-26, cloud session)

- **Before:**
  - Below about 1300 px the strip's right end was cut off: the level switch, ⚙ Testreszabás, and in the end the clock.
  - This happened in every look; Mélyvíz needed 1319 px for an 1100 px window.
- **`desk.js` `fitTop()`** runs after every `drawTop()`, on a resize (ResizeObserver) and when the fonts arrive. It works in two steps:
  1. `data-fit="1"` drops the labels. Every droppable word sits in a `.lbl`, so the icon, the LED and the number stay.
     - "⌕", "● 0/3", "● 3" (git changes), "● 2 n" (the backup's age), "19:31";
     - a program's monogram, and the phone glyph;
     - the level switch as Felh. / Fejl. / Mind;
     - ⚙ on its own.

     The words are still in the title.
  2. If it still does not fit, the least needed widgets go into **⋯**, which sits before the spacer.
     - Order: the ring, the backup, git, servers, search, program buttons, the clock last (`TOP_KEEP`).
     - The menu shows each one in full, with an icon-only widget's title as its label. A click runs it and closes the menu; Esc and a click outside also close it.
     - The phone, the Lap tabs, the level switch and ⚙ always stay.
- The title bar's "VRG Asztal" no longer wraps onto two lines in a narrow window.
- The ⋯ menu is styled in Mélyvíz (`desk.css`) and in Fényjel (`fenyjel-chrome.css`).
- **Tests:**
  - `wp-60`: 4 pass.
  - The full Dashboard suite: 365 pass, with the same 68 environment failures.
  - Chromium (the real page, the bridge stubbed) in Mélyvíz, Grafit and Fényjel at 1400, 1100, 1000, 900, 760, 700, 640 and 520 px: the strip fits every time.
    - At 1400 px: full labels.
    - At 1100–700 px: short labels.
    - At 640 px: the ring in ⋯.
    - At 520 px: five widgets in ⋯.
  - The menu opens and runs its item (the ring opens Divergencia).
- **Not done:** the dock at narrow widths overflows the same way. That is a separate change.

## WP-61 Dock overflow — the Asztal's dock fits between the corner dials (2026-11-26, cloud session)

- **Before:** in a narrow window the dock's buttons ran under the corner dials and off both ends. It is centred, so it lost both edges.
- **`desk.js` `fitDock()`** runs after every `drawDock()` (in the next frame, once the Fényjel chrome has put its glyphs in), on a resize, and when the fonts arrive. It measures against the span between the dials (the dock's padding).
  1. `data-fit="1"` tightens the dock: an open window shows its glyph (Fényjel) or a two-letter monogram, and the gaps close up.
  2. Then buttons go into **⋯** (before ▣), in this order:
     - the Dev pins first;
     - then the windows you are not in;
     - then the pinned programs.

     Each group goes from its right end. The window in front, the Lap tabs and ▣ always stay. No divider is left at an end or next to another (`tidyDivs`).
- **One menu for both bars:** the strip's ⋯ menu (WP-60) is now `overMenu(anchor, gone, up)`.
  - The dock's menu opens upwards.
  - A pin shows its name next to its icon.
  - It is styled in Mélyvíz and in Fényjel, with glyphs.
- **Tests:**
  - `wp-61`: 4 pass. The `wp-60` font check now also covers the dock.
  - The full Dashboard suite: 369 pass, with the same 68 environment failures.
  - Chromium (the real page, the bridge and a four-window sheet stubbed): the dock fits at every width.

    | Look | Fits as it is | Tightens | ⋯ |
    | --- | --- | --- | --- |
    | Mélyvíz | 1400–900 px | 700 px | 520 px: 4 windows |
    | Fényjel | to 900 px | from 700 px | 700 px: 2 windows; 520 px: 1 pin and 4 windows |
    | Grafit | 900 px | | 640 px: 1 window |

  - The menu stays on screen, and a pin picked in it opens (`desktop.open`).

## WP-62 Post-it overlay, merged and renumbered (2026-11-28, local session)

The Post-it overlay (notes pinned to a point of any screen) was built on `claude/nice-brahmagupta-z553zn` as WP-50 / Mobile M68.
Meanwhile main gave those numbers to Munkamenetek (WP-50) and the phone's Böngésző (M68), so the merge renumbers Post-it
to **WP-62** (`Dashboard/test/wp-62.test.js`) and **Mobile M73** (`docs/mobile/WP/M73.md`). Main's WP-50 and M68 are unchanged.

- Merged into main the same day: the Stack-layers line (`claude/ecstatic-davinci-tsss1k`: Érintésnyom, the Füzértábla and
  nine layer pages) and WP-61 (`claude/vrg-dark-theme-rwpp3r`).
- Fit fixes the separate lines needed together:
  - Fényjel glyphs for `stack.touch` and the nine Stack pages (`wp-58`).
  - `wp-46` now expects the Thread Board as the in-repo `Stack/board.html`.
  - START → R: Érintésnyom moves S → **H** (S stays Kisokos 3D), Licencnapló moves X → **G** (X is back, O is the folder key).
    The catalog's `ledger` act follows (`s:R/G`).
- **Tests:**
  - Full Dashboard suite: 531 pass, 0 fail; selftest ok.
  - `check-start` and `check-catalog` ok.
  - The launcher selftest still has its earlier main-screen failure (F VRG Desktop .exe építése), which is unrelated.
  - The Post-it Kotlin is not compiled locally (Actions builds it).

## WP-63 — Vezérlő, section 3: the Munkamenet-figyelő (running sessions as cards) (2026-11-28, H:, a worktree)

*The Founder's ruling: section 2 stays theirs (a placeholder until they write it out); this is a new third section on the right.
It is a standalone tool first (`SessionWatch/`), and the Vezérlő uses the same code.*

- Asked for: one card per running session, 2 × 2 Asztal cells in size, split in two.
  - **Left: the spec list.** Model, effort, token use, the economics, the tokens so far, the cost per token and the session's cost
    in HUF, the environment, the working folder, the branch / worktree, what fills the context, and the fill in K and in %.
  - **Right: the last 2–3 lines it wrote, or the permission buttons.** The buttons answer from the card, without opening the session.
  - Later: click a row to set that value. Every row carries `data-field` for it; today the rows only show.
- `SessionWatch/` (new, standalone):
  - `stats.js` turns a transcript into the facts, incrementally. Usage is counted once per API message (Claude Code repeats it on
    every content-block line). The context = the last main-thread call's input + cache read/write + output. The composition is
    an estimate since the last `compact_boundary`.
  - `perm.js` finds the prompt (a question ending in "?", then numbered choices) on the last screen of a terminal.
  - `watch.js` builds the cards (no absolute path in them: the folder's name, the worktree's name) and the answer.
  - `cards.js` / `cards.css` are the shared renderer. `serve.js` + `index.html` are the standalone page (port 8814, START O → **F**).
  - `prices.json` is `{ format: "vrg-session-prices", version: 1 }` with the API list prices of 2026-11-03 and `usdHuf` 365.
- The Asztal side:
  - `claudeterm` keeps a term → { account, session } table (`linked`, `screen`, `write`; a term leaves it when it exits).
  - A Vezérlő send now starts with `--session-id <uuid>`. A Munkamenetek resume passes its id. A fork passes none (Claude Code picks
    a new id that we do not know).
  - IPC `watch.cards`, `watch.answer { account, session, key: 1–9 | esc }`. The answer is written only to a linked terminal, and only a
    key the prompt on its screen offers. Preload: `vrg.watch`.
  - `controller.js`: section 3 polls every 3 s, and not while the window is hidden. Section 2 is unchanged.
  - Registry: `vrg-menu.json` server F `figyelo`. Catalog: `figyelo` (dev, under `dev:ai`, beta). The Kapu is rebuilt.
- Limits:
  - The cost is at API list prices; a subscription is not billed per token.
  - The effort is the account's `settings.json` `effortLevel`; a mid-session change is not in the transcript.
  - Answering works only for sessions in an Asztal terminal. A session in the Claude app or another CLI shows what it waits for,
    and its buttons stay disabled.
  - The prompt reader follows the CLI's current layout, checked against made-up screens only. It is not yet checked against a
    real permission prompt.
- Not done: item 4 of the WP-52 local check (dictation lost in the first ~1 s after the pane opens). It is not reproduced here and
  has no recorded cause; it needs a repro with the microphone.
- **Tests:**
  - `SessionWatch/test/watch.test.js` 5 pass. `wp-63.test.js` 5 pass.
  - `wp-50` / `wp-52` assertions updated for the new `--session-id` / `session` arguments.
  - `wp-35` pins 149 IPC channels (+ `watch.cards`, `watch.answer`; the `watch` namespace is in the wrapper list). `wp-58`: the new
    catalog item's Fényjel glyph (`figyelo`).
  - Full Dashboard suite (`VRG_FULL=H:\VRG\Full`): 536 pass, 0 fail; selftest ok (373 ids).
  - `check-catalog` ok. `check-start` reports the same 72 lines with or without the new entry (they come from the worktree layout).
  - The standalone page was checked in the browser pane against this machine's live sessions: two cards, opus-5-5 ≈ 948 Ft and
    haiku-5-5 ≈ 1 Ft.
  - Not checked: Electron with a real permission prompt answered from a card, and the 2 × 2 sizing inside a real Lap.

## WP-64 — Vezérlő, section 2: the Kokpit (a prompt-dressing control board) (2026-11-28, H:, a worktree)

*The Founder's section 2, as they wrote it out. It is a standalone tool first (`PromptHarness/`), and the Vezérlő opens the same
board.*

- Asked for:
  - A modern, futuristic board, shown only when wanted, with buttons, toggles, sliders and multi-select.
  - Each switch writes a detailed rule or method into the prompt.
  - Permissions, rules, guidelines and suggested files / agents at the top, with the attachments right under them.
  - Then the harness categories, as a workflow sequence that advances towards power-user settings, 6–10 options each.
  - "+ next prompt" in two kinds (mid: sent soon after the first; post: sent after it has run), and a click on a box makes it the
    target of the board.
  - Opposite switches invalidate each other, combinations are checked for conflicts, and an alternative is offered.
  - Templates and the user's own saved sets, bookmarkable.
  - Text placed where it works best (before, inside, between or after the request).
  - Output to copy, download, or save to a remembered folder, shaped per target (desktop, phone / remote, browser).
  - Later: an embedded Claude Code / cmd / PowerShell terminal.
- `PromptHarness/` (new):
  - `catalog.js`: 13 sections.
    - General: Engedélyek 9, Szabályok 9, Irányelvek 8.
    - Flow, step 1–10: Feladat típusa 10 (single), Kontextus 8, Kimenet 8 (length slider), Munkamódszer 9, Ellenőrzés 8,
      Átadás 7, Szerep 8 (single), Ügynökök 7, Modell / keret 5 (3 sliders), Technikák 8 (structure slider).
    - Levels: Alap → Haladó → Pro.
    - Each option has its Hungarian text, a slot (head / pre / mid / post / tail), `excludes`, `requires` and soft conflicts that
      name an alternative.
    - 9 templates.
  - `engine.js`:
    - `check`: blocked both ways; a hard conflict when a required switch is excluded; soft pairs; 5 slider / switch combinations.
    - `toggle` / `swap`: a click on a blocked switch swaps it in.
    - `applyFix`, `assemble`: the role first, then context / permissions / rules, the request's first paragraph, the attachments,
      the rest of the request, method / verification, and the output form and hand-off last. Structure: plain, markdown or XML.
      At the Pro level a section can be moved.
    - Targets: desktop (paths, agents, skills by name), remote, web (no paths or local agents / skills; notes on what to upload).
    - `exportAll` marks when to send each prompt.
    - File formats `vrg-harness-preset` / `-presets` / `-workspace`, version 1; any other is refused. Bookmark: `#k=<base64url>`.
  - `cockpit.js` / `cockpit.css`: the board.
    - Top bar: level, target, templates, save as template (an inline name field: Electron has no `window.prompt`), link, ⇅ file
      menu.
    - Left: the prompt boxes. Middle: the sections. Right: the conflicts with "Helyette: …" buttons, and the editable output.
    - Output buttons: Másolás, Mind, Letöltés, Mappába (File System Access + IndexedDB; Shift picks anew), → Vezérlőbe.
  - `lists.js`: agent / skill names from the front matter, never a path.
  - `serve.js` + `index.html`: port 8816, START O → **P**; localStorage.
- The Asztal side:
  - Vezérlő section 2: a short text, "Kokpit megnyitása ›" and the saved-work summary. The board opens as a fixed overlay over
    the Asztal.
  - Its work is kept in the controller's pane state (`kokpit`, only a `vrg-harness-workspace` is accepted). `file://` has no
    localStorage.
  - "→ Vezérlőbe" fills the box and the model picker. Sending still goes through the Előszűrő, which dresses the prompt again
    (DESKU-Q27: every Vezérlő prompt goes through it).
  - IPC `harness.lists`; preload `vrg.harness`.
  - Registry: server P `kokpit`. Catalog: `kokpit` (utility, dev, under `dev:ai`). Fényjel glyph. The Kapu is rebuilt.
- Fixed in passing: `Dashboard/tools/classify.js` had no rule for a Stack page without a catalog item of its own.
  - The ten pages from the Stack-layers merge (ajtok, board, eszkozok, …) came out "unclassified" once the inventory was
    regenerated.
  - That made `wp-40` red since the WP-63 commit, which regenerated them as the commit rule asks.
  - Now such a page is a dev `view` under `stack`.
- Checked in the browser pane (standalone):
  - A template loads; Kérdés + Commitolhat warns, and "Helyette: Csak olvasás" swaps it.
  - Blocked switches show struck through.
  - A second prompt becomes the target and carries the general switches over.
  - The browser target drops paths and agents.
  - The work survives a reload.
- **Tests:**
  - `PromptHarness/test/engine.test.js` 7 pass:
    - catalog integrity: references resolve, 5–10 options per flow section, levels never go down, no template contradicts itself
    - the rules, the fixes, the placement order, the three structures, a moved section, the targets
    - the formats, the bookmark, `lists`, the server
  - `wp-64.test.js` 3 pass. `wp-35` pins 150 IPC channels; `wp-52`'s state shape has `kokpit`; `wp-63` no longer pins the
    placeholder.
  - Full Dashboard suite (`VRG_FULL=H:\VRG\Full`): 539 pass, 0 fail; selftest ok (374 ids).
  - `check-catalog` ok; `check-start` has the same 72 worktree lines.
- Not checked: the overlay inside the real Electron window, "Mappába" under Electron, and the agent / skill lists through IPC by
  hand.

## WP-66 Window × and the phone's Megjelenés on the Asztal (2026-11-29, local session)

Two small fixes the Founder asked for.

- **The window's ×.** It sits in each window's tab strip, after the two split buttons (| —). It closes that window with every tab in it, and the split collapses into its neighbour. A tab's own × still closes only that tab. Closing the last window leaves one empty panel. It turns red on hover in Mélyvíz and in Fényjel. (`page/layout.js` close-group)
- **VRG Mobile's Beállítások → Megjelenés on the Asztal** (Beállítások sheet, first section):
  - **The 13 palettes.** Same names and order as the phone's `Look.PALETTES`. `Dashboard/page/palettes.js` is generated from the phone's own sources (`kit/theme/Melyviz.kt`, `KitTokens.kt`) by `node Dashboard/tools/phone-palettes.js`; `--check` fails on drift.
    - **Fényjel and Grafit** switch the whole frame look, as the ◐ does.
    - **Mélyvíz** keeps the Asztal's own colours.
    - **Every other palette** recolours the Mélyvíz frame. Its colours go onto `<html>` as `--mv-*` values, and the light ones (Sekély víz, Papír) set `color-scheme: light`.
    - The ◐ now also resets the palette to its look's own. New setting: `ui.palette` (a phone id or null).
  - **Kezelőfelület mérete, 0.8–1.3×.** New setting: `ui.scale`.
    - Electron zoom applies it to the frame, the Kezdőlap view and the in-shell apps. Web tabs keep their own per-tab zoom.
    - The zoom is set again on every load, because Chromium keeps a zoom per origin.
    - `layout.bounds` multiplies the frame's CSS-pixel rects by the frame zoom, so the embedded views stay aligned.
- **Tests:**
  - `wp-66` (9) checks the strip order, the close logic on the real layout lib, that the generated file matches the phone, the token mapping, the settings and the views' rescale.
  - The `wp-66` probe drives the real window: a window × click closes it (2 → 1 groups), and Korallzátony gives `--mv-bg` #140a0d with a body background of rgb(20, 10, 13). Sekély víz gives a light frame, Fényjel and Grafit switch the look, and ◐ returns to the own Mélyvíz. At 1.2× the frame zooms to 1.2 and the home view lands at the zoomed rect (167 → 200 px).
  - Full suite: 548 pass, 0 fail; selftest ok.
- Built in the worktree `wt/desk-fixes` while another session was working on the Vezérlő in main. WP-65 is left for that line.

## WP-67 The 1×1 window face (2026-11-29, local session)

The Founder's ask: a one-cell window looked janky, showing a cropped corner of its page. Instead it now shows a dark face with the window's name, one sentence of context, and whatever is in motion. Design answers, from the Hungarian form:
- **When:** C, automatic at 1×1 plus a per-window switch.
- **Background:** B, a dimmed still of the page.
- **Sentence:** A, automatic, and the window's own note wins.
- **Activity:** A–D, all four.
- **Click:** A, full size; Esc goes back.

- **When it shows:**
  - Automatically on a 1×1 window that isn't full.
  - Right-click → Összefoglaló lap: Automatikus (1×1-ben) / Mindig / Soha, per window.
  - The switch is stored in the setting `desk.face` (`{ windowId: 'on' | 'off' }`), not in the Lapok doc. The phone mirrors that doc's format.
- **The card:** the window's icon and name, then one sentence, chosen in this order:
  1. the window's own note (the WP-51 label);
  2. what the pane says: a Claude terminal's session title, a web page's title and host, a note's title and first line, a stack pack's note;
  3. the START menu's Hungarian `hint` (the catalog's `listFor` now carries it), then the catalog qualifier;
  4. a sentence per window kind.
- **What moves:**
  - **Working pulse:** a Claude title spinner, a busy terminal, a running chat, a busy Vezérlő, a loading page, a Hírek refresh, a download.
  - **Counters:** unread mail, live and total sessions, stack nodes, web tabs.
  - **Progress bar:** a web tab's download (jobs now carry an optional `view`), or a percentage climbing in a terminal's output. A lone "0% loss" is not progress.
  - **Activity graph:** 40 two-second samples of terminal output, or of busy time for the other kinds.
- **The background:**
  - **Page panes** stay live under a dimmed blur.
  - **Native views** (web tabs, in-shell apps, the Kezdőlap) are hidden by the frame. The face shows their latest still instead.
    - Chromium paints nothing for a hidden view, so the still is taken while the view is on screen. Main keeps one small JPEG per view (`layout.snapshot`), refreshed every 30 s for visible views.
    - The face asks for a still 1.5 s after its window shows its page again.
    - A window opened straight into its face has no still until it has been shown once.
- **Click and Esc:**
  - A click (or Enter) on the face opens the window full.
  - Esc puts it back, from the page or from inside a native view. Main hands that Esc over through `layout.faceEsc` and before-input-event.
  - A terminal keeps its own Esc (Claude Code's interrupt); the ⧉ button works there.
- **Tests:**
  - `wp-67` (12): the rules, sentences, title, percent, graph, counters, the download view, the catalog hint, and the wiring in the page and main.
  - The `wp-67` probe runs in the real window:
    - a 1×1 Jegyzet and a Rajztár app show faces; a 2×2 Posta doesn't;
    - the switch works both ways;
    - click → full → Esc → face, for a page pane and from inside the native app;
    - the app's face shows its still after one showing;
    - the terminal face shows the pulse, the title, 55% and the graph from fed events.
  - Full suite: 559 pass. The one failure (`wp-58`, no glyph for the new `kocka` catalog item) predates this change.
  - `wp-35`'s channel count goes 150 → 152.

## WP-68 The Kokpit's Path view (Útvonal) (2026-11-29, cloud session)

*From `docs/desktop/WORKLINE-KOKPIT-PATH.md`. The Founder's ask: an optional view in the Kokpit that draws what is in the prompt now
and in what order, and the path it travels, with every harness element on that path ticked (or not) as it applies. "A simple
representation will suffice, but keep it in line with the other styles."*

- **The Founder's answers (Hungarian forms):**
  - Direction: neither A nor B alone. A switch flips between them: horizontal under the board, or vertical down the board's right edge.
  - Where: B. In the Kokpit, and also as a small read-only strip in the Vezérlő's section 1 when the Kokpit is closed.
  - Unknown stations: A. Drawn hollow with "nem ismert", never ticked.
  - Checkpoint, round 1: B, more compact. Round 2: A, yes. Now a station's item list shows only on hover or keyboard focus, and the
    strip is one line high.
- **The picture:** the prompt is a current. It enters at "Kérés" and runs through nine stations into "Claude":
  - Kokpit-szakaszok, Ütközések, Előszűrő, Mappa / CLAUDE.md, Hookok, Engedélyek, Skillek / GO, Memória / Verem, Claude.
  - A lit station sits on the wire. One that does not apply hangs off it on a dashed stub: the path visibly passes it by. An unknown
    one is drawn the same way, hollow. Warn is amber and block is red.
  - Under the path, the **prompt strip** shows the assembled prompt's slots in order (head → pre → request → mid → request → post →
    tail). Each slot is as wide as its text and labelled with the sections that wrote it.
- **Every tick has a source.** Nothing is guessed:
  - From the workspace: sections and their counts, conflicts (`engine.check`), the target, the account and the prompts after it.
  - From the Előszűrő, the Vezérlő only (`gate.analyze` on the assembled prompt, 600 ms after the last change):
    - the verdict and score against the threshold;
    - the folder (repo with CLAUDE.md, or the free folder);
    - GO codephrases;
    - Stack anchors.
  - From main's settings (`kokpit.env`, new): the hooks and the start mode.
    - Project hooks run only when the session starts in the repo.
    - Permissions warn when a plan-only (or `dontAsk`) start mode meets acting switches.
    - Folder warns when "Nincs projektkontextus" still starts in the repo, or "Házirend" starts where there is no CLAUDE.md.
  - Without a source (the standalone page), a station is `unknown`. The memory index has no source yet anywhere, so it stays unknown.
- **New files:**
  - `PromptHarness/path.js`: the model, UMD. `path(ws, gate?, env?)` → `{ stations, strip, total }`; `explain(station, ws)` → the click's
    one-line note and the board section it scrolls to.
  - `PromptHarness/env.js`: the settings reader, names only.
    - A hook is named by its script's folder and file name (`Prefilter/hook`), never by its command or a path.
    - The start mode is `permissions.defaultMode`: local beats project beats user.
  - `PromptHarness/pathview.js`: the drawing. DOM plus inline SVG Fényjel glyphs (`control`, `vault`, `stack`, `claude`), and
    two-letter monograms elsewhere (ÜT, ES, MD, HK, GO).
- **The Kokpit:**
  - An "Útvonal" switch in the top bar, and ⇅ / ⇆ for the direction. Both are saved in the workspace as `ui: { path, dir }`. The
    format stays `vrg-harness-workspace` v1: the field is optional and an older reader drops it.
  - The view redraws on every switch change (there is no animation loop).
  - Hover links:
    - a strip segment lights its sections on the board;
    - a station lights the switches that feed it;
    - a switch lights its strip segment and stations.
  - A click (or Enter) on a station shows its one-line explanation and scrolls the board to its section, where it has one. Clicking
    again clears the note. Nothing on the path changes a switch.
- **The Vezérlő:**
  - The Kokpit gets `analyze` and `env`.
  - With the Kokpit closed and Útvonal on, section 1 shows the compact path: the saved Kokpit work plus the box's live verdict.
  - Clicking the compact path only opens the Kokpit.
- **The standalone page:** `serve.js` serves `path.js`, `pathview.js` and `/icons.js` (the shared Fényjel set), and `/api/env` (all
  unknown, by design).
- **Style:** only existing tokens.
  - Mélyvíz: `--mv-accent` lit, `--mv-faint` dim, `--mv-warn`, `--mv-crit`. The WP-66 palettes therefore recolour it with no extra code.
  - Fényjel: `--fj-*` tokens, and each station wears its family colour (`--fj-hue`).
  - The Kokpit's own fallbacks apply on the standalone page.
- **Fixed in passing:** the standalone Kokpit printed "null" at the right of its top bar. `replaceChildren` wrote the missing ✕ button
  as text.
- **Tests:**
  - `PromptHarness/test/path.test.js` (8): the station order and states; a template's ticks; standalone = unknown; a hard conflict →
    block, a soft one → warn; with the gate and env (folder, hooks per folder, mode, codephrases, anchors); the plan-mode warning; the
    strip order and labels and a moved section; `ui` in the workspace; the click explanations and a locked section.
  - `Dashboard/test/wp-68.test.js` (4): hook names never carry a path; `readEnv` on fixture files (BOM, bad JSON, a missing file,
    scopes, mode precedence); the wiring; the frame page's rules (no fetch, no HTML strings, colours only from tokens).
  - `wp-35` pins 154 channels (`kokpit.env`).
  - Checked in Chromium (Playwright): the hover links both ways; a click note, the scroll and the keyboard; the direction switch; the
    standalone server (9 stations, external ones unknown, the switch saved in localStorage); computed colours (lit = `--mv-accent`,
    unknown = `--mv-faint`, a Fényjel family colour per station).
  - Here, with no Electron or H:, `node --test Dashboard/test/wp-*.test.js` gives 414 pass / 69 fail. A clean checkout gives the same
    69 failures (Windows paths, H: fixtures, vendored libs), so this change adds none.
- **Local check (2026-11-29, H:, main at 9513214f):**
  - The `wp-68` probe is green under Electron on its first run: lit and dim station colours match the palette tokens under
    Mélyvíz, Korallzátony, Sekély víz and Fényjel. Shots written; the path reads cleanly, and only the legend at the top right is
    cut off at 1600 px.
  - `node Dashboard/test/run.js --all`: 566 pass, selftest OK (375 ids). `PromptHarness/test`: 15 pass.
  - `kokpit.env` against the real settings files: the count and start mode were right (`default` for both), but every hook was named
    `node`, and two hooks on one event were merged into one (14 real hooks → 10). The repo's `settings.local.json` keeps the script in
    `args`, with `command` only `node.exe`. **Fixed:** `env.js` names a hook from `command` + `args`; a `wp-68.test.js` case covers
    that shape. With the fix, all 14 real hooks have their names (worklines-check, Prefilter/hook, Stack/hook, CodeCity/hook,
    tools/trace-hook).
- **Second run, same day (worktree `wt-kokpit-path`, merged in after the fix above landed independently):**
  - The same `command` + `args` fix; `env.js` keeps the variant that quotes an argument with a space in it. Both tests stay.
  - The probe now also records the hooks station's note and item list and the permissions station, fails if a hook item shows a
    path or a command, and writes a third shot, `kokpit-path-hooks.png`, with the hook list open (`_handoff/wp68-shots`).
  - `WP-68` green, `--all`: 567 pass / 0 fail, selftest ok (375 ids). Start mode "alap" (no `defaultMode` in any settings file).
  - In a worktree the repo's `.claude/settings.local.json` is missing (gitignored), so only the user hook shows there; the shots
    were taken with a temporary copy of it, removed afterwards.
  - Open: the hover list shows the first 7 hooks only (nine of the 14 are `tools/trace-hook`, one per event), so `Stack/hook` is
    not visible there. Grouping the list by hook name would fix it; waits for the Founder's word.
- **Fixed (WP-64's overlay, same day):** the Path legend, the ✕ and the side column were cut off at the right. The overlay host also
  becomes `.kp-root`, and `cockpit.css` (loaded after `panes.css`) set `position: relative; height: 100%` on it, so the overlay was a
  full-width block shifted 24 px right instead of a fixed box inset 24 px. `panes.css` now has `.vrg-kokpit-overlay.kp-root
  { position: fixed; height: auto; }`. The `wp-68` probe checks that the overlay and the legend stay inside the window; `wp-64.test.js`
  pins the rule. `--all`: 567 pass / 0 fail, selftest ok.
- **Not done:** the rename Kokpit → Szerelőasztal / Útvonal → Áramút waits for the Founder's word (the workline's "Naming").
