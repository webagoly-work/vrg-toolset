# PLAN-TP — the Technician Pack (plan only)

The ServiceKit becomes the **Technician Pack**: a tool that arrives on an unknown Windows PC by USB or web download, works out where it is, and builds itself up to what that PC can take. Nothing here gets built until the SK stage is done and the user accepts this plan.

## 1. Your sketch, corrected

The sketch was: Scout wakes → identifies the PC → asks for a tailored Pack → downloads it (or points at the public repo, with terminal openers and copy-paste commands) → installs a small shell first, then fills it.

It is right, with three corrections:

1. **The Scout is not one file. It is a two-step ladder.** A `.cmd` survives the most machines (XP→11, x64 and ARM64, FAT32 sticks carry no Mark-of-the-Web). It only checks whether PowerShell works, then hands over to `scout.ps1`. A single "adaptive" exe would hit SmartScreen and Smart App Control unless it is code-signed, so it stays an optional later rung.
2. **The Scout never asks a server for a custom build. It chooses one.** Every Pack variant is pre-built and hash-listed. The Scout evaluates a local `rules.json` (first match wins, and the reason is always shown) and fetches the matching Pack. This removes the need for a server for this step, works offline from the stick, and is the pattern Ninite and WinUtil follow. The `.md` / QR hand-off is still there, for the cases where a human has to decide or fetch: no internet, a locked-down PC, or a phone-side lookup.
3. **"Adapt to any system" means detect, explain and step down. It never means getting around a block.** When ExecutionPolicy is set by group policy, or Constrained Language Mode / AppLocker / WDAC / Smart App Control / S mode is active, the Scout reports what blocked it and drops to the next rung down. It does not try to defeat the block. This is what keeps the Pack usable on client PCs without antivirus or IT treating it as malware, and it is the honest form of "survivability".

## 2. The architecture

```
STAGE 0  scout.cmd     <10 KB, ASCII, CRLF, no network, no admin
         └ PowerShell alive?  yes → scout.ps1   no → cmd-only facts + README.html
STAGE 1  scout.ps1     PS 3.0/5.1-safe, ~50 KB
         └ fingerprint (SK-3 env.ps1, shared) + blockers + network probe
         └ scout-profile.json {format:"vrg-scout-profile"} + .md + report.html with QR
         └ rules.json → chosen Pack + reasons
CORE     "Mag" (core shell) - the empty, always-working shell, ~1–2 MB, installs itself first
         └ link registry, snippets, terminal openers, watcher, the Pack manifest
PACK     the tailored fill: Wizard modules + programs + VRG apps (SK catalogue v2)
         └ sources: stick \packs → LAN share → public repo release (pinned tag, SHA-256 from the Core's manifest)
```

**The Core is the fork you asked for.** It is a separate, small program that knows how to reach everything and can troubleshoot its own download. It holds `links.json` (every source, mirror and manual page), `snippets.json` (the commands) and `errors.json` (error pattern → explanation → suggested snippet). Its terminal opener has buttons for cmd, Windows PowerShell 5.1, pwsh 7 and Windows Terminal, each **normal or Administrator**. Elevation always goes through the normal UAC prompt, and the opener falls back to the plain console the same way `launcher/vrg-launch.cmd` already does. Because the Core works with nothing else installed, it is also the fallback when a Pack fails.

**Never `irm | iex` for the Pack.** The Pack is always handled as download → show the hash → verify against the hash embedded in the Core → run on confirm. The one-liner stays only for the Scout itself, with "download, then run" offered beside it.

## 3. The failure ladder (what the Pack does at each level)

| Rung | Situation | What still works |
|---|---|---|
| L0 | PS FullLanguage, internet, admin | everything |
| L1 | no admin (UAC declined) | user-scope Pack, admin fields marked `needsAdmin` |
| L2 | no internet / proxy / captive portal | Pack from the stick or LAN; the report names the proxy |
| L3 | WMI broken | fingerprint from the registry / env / systeminfo |
| L4 | ExecutionPolicy set by GPO, or MOTW on the files | nothing overridden; shows the exact commands the user or IT can choose to run |
| L5 | CLM / AppLocker / WDAC / Smart App Control / ASR | read-only HTML report, links, and the policy names + event IDs for IT |
| L6 | PowerShell dead | `scout.cmd` facts + README.html |
| L7 | cmd blocked (S mode) | the printed / `README.txt` checklist on the stick |
| L8 | OS will not boot | boot the technician's own WinPE / Ventoy stick (SK-6) |

## 4. The Core's modules, mapped to what already exists

| Module you asked for | Built from | New work |
|---|---|---|
| Control + monitoring dashboard ("terminal station") | ServiceKit dashboard (`launcher/app.js`, `server.ps1`) | becomes the Core's home screen |
| Command module (central command) | dashboard actions + playbooks (`core/playbook.ps1`, 12 playbooks) | one action bus: every action is logged and undoable through the SK-4 journal |
| Progress + background task monitor | `state/progress.json`, `tasks.ps1` | one task list for downloads, installs, playbooks and USB builds |
| Installer deploy panel | Setup (`setup.ps1`) + SK-2 ladder | per-package rung status, retry from any rung, uninstall |
| Two-pane file manager (Total Commander style) | **nothing yet** | needs the PS server back end (a browser cannot browse the disk from `file://`): list, copy, move, hash, compare, with a queue and the journal |
| Commands and protocols table (macro pad) | `PARANCSOK.html`, ~330 commands, `build_commands.py`, variables `{IP} {HOST}…` | snippet **sets**: option 1 / reset / option 2 chained as a recipe; copy or run; risk label (read / change) |
| Process + error watcher (last, later) | — | read-only, opt-in: own transcript, `runs.jsonl` (cmd, exit, stderr tail), Event Log errors, AppLocker/CodeIntegrity blocks, matched by `errors.json`, with suggestions under buttons |

## 5. Survivability, after the DV research line

DV principle → Technician Pack rule:

- **Stable seams, swappable organs (P1).** The seams are the file formats (`vrg-kit-catalog`, `-env`, `-journal`, `-scout-profile`, `-safe-profile`), the snippet and links JSON, and the HTTP API between UI and core. The organs are the UI, the transports, the VM backends and later the AI suggestions, and any of them can be replaced.
- **Plain files are the truth (P2, P3).** All state is UTF-8 JSON or Markdown with `{format, version}`. Unknown fields are kept; a newer version is refused read-only, never half-read.
- **Degrade, don't fail (P13).** Section 3's ladder, plus for the UI: dashboard (server) → `PARANCSOK.html` from `file://` → `OFFLINE-SUGO.cmd` → `README.txt`.
- **Zero-dependency core (P8).** The Core runs on built-in Windows parts only. Node, Python and 7-Zip are Pack content, never Core needs.
- **Verifiable without a vendor (P6).** Every release ships a sorted SHA-256 manifest, signed with an SSH key (`ssh-keygen -Y sign`), so anyone can check it with `sha256sum` alone in 10 years.
- **Archive the toolchain, drill the restore (P7).** Once a year: a cold archive of the Pack plus every catalogue build (the private copy where the licence forbids a public one), and a restore drill on clean VMs (Win7, 10 LTSC, 11, 11 ARM64).
- **Deny-by-default manifests (P9).** Each Pack module declares `needs` (`admin`, `net:[hosts]`, `disk:write`, `feature:sandbox`…). The Core shows them before running and refuses anything undeclared.
- **Watch, don't adopt (P12).** A "ready when" list: Windows dropping WMIC, VBScript or PS 2.0; winget on LTSC; WebView2; Smart App Control spreading. Each entry gets a trigger date and a test.
- **One contract, one fixture (P14).** `rules.json` and the fingerprint fixtures are replayed by the PS Scout and the JS Core alike.

## 6. Distribution

- **A new public repo** (your plan) holds only the Scout, the Core and the Pack releases. **`vrg-toolset` stays private.** That has a consequence for today's kit: the one-liner bootstrap in `ServiceKit/README.md` points at `raw.githubusercontent.com/webagoly-work/vrg-toolset/...`, which a client PC cannot read while the repo is private. The public repo fixes this.
- Pack sources, in order: stick → LAN → public repo release → your private mirror → the Ubuntu server (planned) → manual, from the `.md` / QR hand-off.
- **The name "Scout" is already taken.** It is the phone site-survey slot in `docs/hub/02_BUSINESS-TOPOLOGY.md:129`. DECISIONS asks which way to resolve it.

## 7. UI fork (waits for your images)

The direction you gave: thin, slick white lines, the hexagon as the central geometry, discreetly futuristic, functional first. A starting brief, to be tuned to the images once you send them:

- Dark field, 1 px white lines at varied opacity, one accent colour for state only (ok / warning / blocked).
- The hexagon carries meaning instead of decorating. One hex is one module (dashboard, command, monitor, deploy, files, snippets, watcher), arranged as a honeycomb home screen. A hex's outline and fill show its state, and the rung ladder from section 3 reads as a hex column.
- Functional layouts underneath: the two-pane file manager and the snippet table stay rectangular and dense. Hexagons appear only at the navigation and status level.
- One design-token file shared with the existing `shared/vrg-ui-kit`, so this is a fork with its own theme, not a second UI kit.
- A design-system artifact first, so you can approve the look before any of it is wired into the dashboard.
