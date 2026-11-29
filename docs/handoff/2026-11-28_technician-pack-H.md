# Prompt for a local H: session on a new fork: the Technician Pack

*Paste everything between the two lines into a Claude Code session started in `H:\VRG\Full\Planner_VRG_U100`.*

---

You are starting a new line of work on a new branch. **Plan first, build after my yes.** Stop and ask me before any
commit, push, merge, install, download of third-party software, or edit outside the new folder and the files named
below.

## 0. The goal, in my words, made precise

I want a **Technician Pack**: one standalone desktop program for Windows that a technician carries to any PC. It
installs itself with redundancy, detects the environment it lands in, and holds three lines of content. Inside it,
**every work session gets its own live canvas**, the session visualizer we built (Munkavászon), stripped down into
clean parts and embedded.

### A. Bootstrap and the base shell (first download)

1. The user starts from a **USB stick or a GitHub one-liner** (the ServiceKit `bootstrap.ps1` pattern: SHA-256
   checked, transparent, shows its source URL).
2. **Environment detection ("packet checks")** records what the PC is:
   - Windows edition, build and architecture;
   - PowerShell version, admin rights, disk, RAM and GPU;
   - virtualisation (Hyper-V, Windows Sandbox);
   - network state;
   - what is already installed (Claude Code, Node, Git, browsers).
3. **The specs go back** to the download side, which picks the **OS- and version-compatible core**. Nothing personal
   is sent. Follow ServiceKit Terminal's rule: the person at the PC sees exactly what is sent, in a notice, before it
   is sent.
4. **The first download is only the core shell with a "head":** a simple dev-user console of options. It offers a
   few quick templates, or lets the user download content as they see fit. The core command panel also handles
   installs, from a downloaded zip or on this PC, with clear action paths into the three lines.
5. **Installer redundancy:**
   - more than one source (GitHub release asset, raw repo, a local USB copy);
   - hash-checked, resumable, with an offline fallback;
   - a re-run never breaks what is there.
6. **The connection wizard ships with the base shell** ("jack-in-the-box"). It can be opened at any point of the
   setup and tries, in order:
   1. wired LAN;
   2. Wi-Fi;
   3. a phone hotspot;
   4. USB-C tethering;
   5. Bluetooth tethering.

   Each step is shown, and each can be chosen by hand.

### B. The three content lines

**Service Pack line**
1. Full ServiceKit 2.0 programs, in tiers.
2. Template pack collections for specific uses: Repair, Install, Patch, Security, OS, Drivers, Debug,
   Admin/Elevated, Recovery, Media, Comms, Experimental, Server…
3. More template collections of the same kind.
4. Custom collections: the user builds one and **saves it as a loadout**.

**Local Station Pack line**
- **VM container**, and an **embedded, borderless browser** that also runs standalone (redundancy).
- **The connection wizard** (above) belongs to this line too.
- **Notes builder** with modular custom and template parts. One option turns on the **Notes basic harness on the
  prompt text box**, so text I send or paste there lands in Notes too.
- **The Harness builder**, built together with the Notes modular base. The two together generate a version of the
  software: a Notes connected to each **+New Session**.
- **A simple, controlled file viewer** in the spirit of Total Commander, so drives open embedded.
- **A modular multi-format file converter**: a drag-and-drop area plus a **Tallózás** (browse) button. Files drop
  straight in from the file viewer.
  - It opens in a **1×1**, **2×1** (wide), **1×2** (tall) or **2×2** (medium) window. The default is **2×1**.

**Coding Terminal Pack line**
- Claude Desktop, the Claude Code terminal, and a secondary ChatGPT desktop app, viewable embedded in the shell.
- A new session has **one Claude session** (default: an embedded terminal), connected to **one generative canvas**,
  with **one embedded browser window**. That is the session workflow visualizer, standalone, embedded.

### C. The +New Session folder (this replaces today's "one session = a 2×2 card")

- **+New Session** creates an empty **session folder**, 2 columns × 3 rows.
- Clicking the folder **activates** it. Each of the following opens as its own instance inside the folder, shown in
  its compact **1×1** view:
  1. Notes + Harness Builder;
  2. Browser;
  3. the file viewer;
  4. the multi-file converter;
  5. Artifacts and the session's file outputs;
  6. the session's Terminal.
- **Under them, a greyed-out 2×1** waits. Clicking it opens a custom new embedded window with an optional program or
  feature.
- **Every session opened in the Technician Pack gets its canvas automatically.** That holds whether the session was
  opened through the embedded browser on its work page or from a new embedded terminal. The canvas is on by default,
  with an on/off toggle in Settings, and is tied to that one session.

## 1. What already exists (reuse it, do not rebuild it)

Read these before planning; they are on `main` unless noted.

| Need | Already here |
|---|---|
| The session visualizer | `SessionCanvas/` (Munkavászon). It has a model (`test/model.test.js`), one page `vrg-munkavaszon.html` (~2 000 lines) and a read-only live tail `serve.js` (port 8810). Also Érintésnyom (`Stack/erintesnyom.html`, `Stack/lib/lens.js`): a session's touches on the Stack. |
| Running sessions as cards | `SessionWatch/` (WP-63): `stats.js` (transcript → facts), `perm.js` (answers permission prompts from a card). Cards are 2×2 today. |
| Sessions inside the Asztal | `Dashboard/page/panes/sessions.js` (Munkamenetek, WP-50) and `Dashboard/shell/lib/claudeterm.js` (Claude terminals) |
| The window grid | `Dashboard/page/sheets.js` and `Dashboard/shell/lib/sheets.js`: a Lap is 4×4 cells, windows placed by grid area, presets in `Dashboard/config/sheets.json`. The log is `docs/desktop/LOG.md` (WP-46 onward). |
| File manager pane | `Dashboard/page/panes/files.js` (WP-11): dual-pane and keyboard-first, so it is the base for the file viewer |
| Browser | `Browser/` (VRG Böngésző) and the Asztal's web pane (WP-50) |
| Notes | `Notes/` (VRG Jegyzetek, phone first, D-177…D-179) |
| Prompt box and filtering | the Vezérlő and Előszűrő (WP-52/53), and the Kokpit (WP-64) |
| Portable Windows toolkit | `ServiceKit/`: `bootstrap.ps1`, `SETUP.cmd`, a 153-entry `core/catalog.json` in 13 categories (`diag clean security update repair data net dev util smart boot emu safe`) with 70 packages, playbooks and a Dashboard |
| Claude launcher and VM | **branch `origin/servicekit-terminal`, not merged:** ServiceKit Terminál P0–P6. It detects Claude, chooses folders and worktrees, has a phone-approved sign-in and an access log, Installs view, Windows Sandbox v1, and a VM v2 design (`ServiceKit/terminal/vm/DESIGN-VM-V2.md`). Branches `servicekit` (bootstrap, ServiceKit Phone) and `servicekit-drop` are not merged either. |

## 2. Questions for me before you plan (ask them in one go, each with your recommended answer)

1. **Branch name and base.** The default is `technician-pack` from `origin/main`. Should `servicekit-terminal`
   (and `servicekit`) be merged into it first, or read only?
2. **Where it lives.** One new top-level `TechPack/` folder holding the shell, with ServiceKit 2.0 as its Service
   Pack line? Or a ServiceKit 2.0 rename? And is it an Electron app like the Asztal (reuse its shell), or a
   separate build?
3. **The session folder's height.** Six 1×1 tiles in 2×3, plus the greyed 2×1 under them, makes **2×4** when
   open. That fits the Asztal's 4×4 Lap exactly. Is that right, or should the 2×1 replace a row?
4. **Where the specs go** (A.3). To a private GitHub repo like ServiceKit Terminal's access log, or nowhere: the
   check runs locally and only picks a download URL?
5. **Third-party desktop apps.** Claude Desktop and ChatGPT cannot be reliably embedded inside another program's
   window. Are their web versions in the embedded browser, plus a "launch beside" button, acceptable? The Claude
   Code terminal embeds properly.
6. **Licences.** Total Commander is shareware, so it cannot be bundled. Is our `files.js` grown into the viewer
   (recommended), or Double Commander (GPL) as an optional download? The converter's engines (ffmpeg,
   ImageMagick, pandoc, LibreOffice headless) are optional downloads too: pinned to a tag, licence checked, per
   CLAUDE.md's vendoring rules.

## 3. Phase 0: the plan (this session's first deliverable)

Branch: `git switch -c technician-pack origin/main` (after my answer to question 1). Write `TechPack/PLAN.md` and
`TechPack/DECISIONS.md` (ids **TP-Q1…**, the house style: question, options A/B/C, chosen and why). The plan has
one work package per row, each with its acceptance test, in this order:

1. **TP-1 Visualizer, standalone.** Make a **copy** of `SessionCanvas/` into `TechPack/visualizer/`; the
   original stays untouched. Split it into parts:
   - `model` (transcript → events, pure, tested);
   - `render` (canvas drawing);
   - `sources` (file drop, live tail, an embedded terminal's session id, a browser-opened session);
   - `panel` (side panel);
   - one `mount(el, { source, settings })` embed API.

   Keep the masking (Kitakarás). No VRG-specific paths. A demo page and the tests must pass outside the repo.
2. **TP-2 Session ↔ canvas binding.** Any session opened in the shell, from the embedded terminal or the embedded
   browser, gets a canvas bound to its own session id. Settings has a toggle (default on). Two sessions mean two
   canvases, never crossed.
3. **TP-3 The +New Session folder** in the Asztal's sheet grid: the 2×3 folder, activate, the six 1×1 tiles, the
   greyed 2×1, compact ⇄ full per tile. Window sizes 1×1, 2×1, 1×2 and 2×2. It replaces the 2×2-per-session
   default, and SessionWatch cards move into the folder. It gets the next free Desktop WP number; check
   `docs/desktop/LOG.md`.
4. **TP-4 Base shell + environment detection.** The head console, the packet checks, the report the user sees
   before anything is sent, and choosing the compatible core.
5. **TP-5 Installer redundancy.** Several sources, hash check, resume, offline fallback, re-run safe.
6. **TP-6 Connection wizard.** LAN → Wi-Fi → hotspot → USB-C → Bluetooth, in order or by hand; reachable from the
   head and from setup.
7. **TP-7 Service Pack line.** Tiers, template collections built from the catalog's categories, custom collections
   and **loadouts**. A loadout file opens with `{ "format": "techpack.loadout", "version": 1 }`, and its reader
   refuses an unknown format (CLAUDE.md).
8. **TP-8 Local Station line.** VM (from ServiceKit Terminal P6), browser (embedded + standalone), Notes + Harness
   builder (incl. the prompt-box harness), file viewer, converter (drag from the viewer, Tallózás, default 2×1).
9. **TP-9 Coding Terminal line.** Claude Code terminal embedded, the web versions or "launch beside" for the
   desktop apps, and one Claude session + one canvas + one browser per session.

Stop after Phase 0 and show me the plan. Build nothing until I say which packages to start.

## 4. Rules for every package after that

- **Registration.** A new tool gets its `launcher/vrg-menu.json` entry and its `launcher/vrg-catalog.json` entry in
  the same change. Then run `node tools/check-start.js` and `node tools/check-catalog.js`, and after a tool change
  `node tools/build-hub.js`.
- **Tests and pages.**
  - Each package has tests with known answers, on invented data.
  - Browser pages are tested served, not from `file://`.
  - Colour is checked from computed styles.
- **Privacy.** No client name, address, town or job folder name in any tracked file. No personal data in the
  environment report. Use invented fixtures.
- **Third-party code.** Pinned to a tag (`vendor-manifest.json`), and the licence notice travels with copied code.
- **Windows files.** Batch files are CRLF. Launcher console output is ASCII.
- **One-shot pages.** Any one-shot page made for me goes into `Archive/` (`node Archive/archive.js add …`).
- **End of each package.** `git status`, anything untracked or unpushed, and a line for `docs/desktop/LOG.md`.
  Commit by path, never `git add -A`, and only after my yes.

---
