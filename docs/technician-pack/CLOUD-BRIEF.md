# CLOUD BRIEF — Technician Pack / ServiceKit (átadás felhő sessionnek, 2026-11-29)

> **Magyarul, röviden:** ez a fájl mindent tartalmaz, amit egy felhős Claude Code sessionnek tudnia kell a ServiceKit → Technician Pack munka folytatásához. A felhő Linuxon fut: a Windows-only tesztek (PowerShell 5.1/2.0, registry, WMI, telepítés) ott nem futtathatók, ezért ezek egy **helyi ellenőrzési listára** kerülnek (lent, §6), amit a H: gépen kell lefuttatni. A felhasználóval **magyarul** beszélj.
>
> *English: everything a cloud Claude Code session needs to continue this line. Cloud runs on Linux, so Windows-only tests go onto a local verification list (§6). Talk to the user in Hungarian.*

## 0. Start here (the paste-in prompt)

Start the cloud session from branch **`wt/technician-pack`** of `webagoly-work/vrg-toolset` (private) and give it this prompt:

```
Read docs/technician-pack/CLOUD-BRIEF.md and follow it. Talk to me in Hungarian.
Do §4 steps 1–4 only, in order, one commit per step. After step 4, STOP:
do not start steps 5–7. Report what was done, the test results, and the
updated §6 list, then wait for me.
```

**Stop point (2026-11-29):** this round ends after §4 step 4. Steps 5–7 (SK-7, SK-6, SK-8 + UI) wait for the user's next go.

## 1. What this line is

The user asked (2026-11-28) to fine-tune the standalone **ServiceKit** (`ServiceKit/`, a portable Windows service toolkit: PowerShell core + HTML dashboard) and, after it, to plan the **Technician Pack** (Scout → Core shell → tailored Pack) and a UI fork.

Read in this order:
1. `docs/technician-pack/DECISIONS.md`: the **Answers** section is binding (TP-Q01…Q14).
2. `docs/technician-pack/PLAN-SK.md`: the build work packages SK-1…SK-8.
3. `docs/technician-pack/PLAN-TP.md`: the Technician Pack plan, plan only. Do not build it unless the user says so.
4. `docs/technician-pack/UI-BRIEF.md`: the UI fork brief, distilled from the user's reference links.
5. `docs/technician-pack/research/*.md`: the repo map plus web research with sources. Use it for detail, so you don't have to redo the research.
6. The repo root `CLAUDE.md`: the repo rules.

## 2. Binding decisions (summary; DECISIONS.md is the authority)

- Q01 A: public repo (Scout, Core, own releases) + the user's Ubuntu server. **Q02 B: third-party tools are never mirrored publicly**, only privately (the USB stick or the Ubuntu server).
- Q03 A: the kit runs installers itself (silent where possible) with a before/after snapshot.
- Q04 A: uninstall in three levels. Client job reports are removed only by a separate, explicit choice.
- **Q05 B: deletion is permanent by default.** The dry-run list and the explicit confirmation before each deletion stay.
- **Q06 C: the Win11 hardware and online-account bypass is always on.** It is always shown on screen and written into the job report.
- Q07 A: legacy Windows media only from the user's own ISO, with its hash recorded.
- Q08 A: container backend ladder WSB → QEMU+WHPX → QEMU TCG → Ventoy live Linux.
- Q09 / Q10: not answered, taken as A (aspect toggles; a strict disk guard: USB only, ≤ 256 GB, no override). Confirm with the user before you build SK-6/SK-7.
- Q11 A: the PC bootstrap is called "Scout". The phone site-survey slot is renamed "Helyszíni felmérés" (`docs/hub/02_BUSINESS-TOPOLOGY.md:129`).
- Q12 A: VRG software tiers A+B ship; **tier C never ships**: client data, prices, transcripts, reference images, CLA builds. Q13 A: the user's own builds are mirrored only privately.
- Q14 A: CLIs: `gh` (tier B); Claude Code CLI only on request and never on a client PC by itself; no AWS CLI (rclone if a cloud mirror ever comes); Git Bash + busybox-w32; no Zsh on Windows; OpenSSH client; portable curl for Win7/8.1. New catalogue category `cli`.

## 3. State of the branch (2026-11-29)

| WP | State | Commits |
|---|---|---|
| Build pack + answers | done | 2a045073, 80681b2f |
| **SK-1** catalogue v2 + migration + build selector + `setup.ps1 -DryRun` | **done, reviewed**; `test-sk1.ps1` 62/62 on Windows PS 5.1 + PS 2.0 | cfdfbd27, a5e9abc3 |
| **SK-2** source ladder A/B/C/D + transport fixes + results.json | **done, reviewed**; `test-sk2.ps1` 92/92 | 2d929549, 6983d9fe |
| **SK-3** machine fingerprint (`core/env.ps1`, env fixtures, dashboard card, target PC) | **WORK IN PROGRESS, not reviewed**, committed as WIP; `test-sk3.ps1` 51 passed, **2 failed** (see §4) | the WIP commit after this brief |
| SK-4 reversible install / uninstall | not started | — |
| SK-5 … SK-8 | not started | — |
| UI-BRIEF.md | written, not reviewed by the user | with this brief |

The build workflow that produced SK-1…SK-3 stopped in the middle of SK-3, when the local session ended.

## 4. Next steps, in order

1. **Finish SK-3.** Two failing checks in `ServiceKit/core/test/test-sk3.ps1`:
   - `env.ps1 never calls wmic / ConvertTo-Json / ConvertFrom-Json / [ordered]`: the static scan finds one of these in `core/env.ps1`. Remove it, keeping the code PS 2.0-safe.
   - `test run without an exception`: "Cannot index into a null array" at about `test-sk3.ps1:333`, the check `GET /api/state: env (vrg-kit-env v1) from the scan state`. The server test reads an `/api/state` response that has no env yet. Fix the code or the test, whichever is wrong.
   - Then review SK-3 adversarially against `PLAN-SK.md` SK-3. Look for PS 2.0 breaks, a missing `{v, src}` on any field, `isLegacy()` in `launcher/app.js` still reading the live OS, and any Hungarian-first text missing. Commit as `ServiceKit SK-3: …`.
   - On Linux you can only run the static checks and the pure-logic parts (`pwsh` if installed). Put the rest on the §6 list.
2. **SK-4: reversible install.** This is mostly Windows-only (registry, installers). On cloud, write the code and tests to the spec, make the tests skip cleanly on non-Windows (print `SKIP (needs Windows)`), and add them to §6. Never weaken the safety rules in §5.
3. **SK-5: VRG software shipping.** This suits the cloud best (node). Build `ServiceKit/vrg/allow.json`, `tools/build-vrg-pack.js` with the deny check (prove it with a planted test file), and the catalogue entries (category `vrg`). Tier lists are in `research/vrg-inventory.md`.
4. **SK-1 data follow-up, which the cloud can do:**
   - harvest versions, sizes and SHA-256 for the catalogue's builds by downloading from the vendors with `curl`, on Linux, into a temp folder;
   - add the Q14 `cli` packages;
   - leave `license.redistributable` at `unknown` (Q02: never public anyway).

> **⏹ STOP HERE.** Ez a kör a 4. lépés után véget ér. Jelentsd, mi készült el, a teszteredményeket és a frissített §6 listát, majd várj a felhasználóra. Az 5–7. lépést ne kezdd el.
> *This round ends after step 4. Report what was done, the test results and the updated §6 list, then wait. Do not start steps 5–7.*

5. **SK-7 renderers:** the `vrg-safe-profile` → `.wsb` / QEMU args / `ventoy.json` renderers and templates are pure functions plus fixtures, and can be built on cloud. Ask the user to confirm Q09 first.
6. **SK-6 disk guard + USB builder:** write the code on cloud if you want, but **never run anything that writes to a disk**. All of SK-6's tests go on the §6 list. Ask the user to confirm Q10 first.
7. **Stop and ask the user before SK-8** (mirror publisher) and before any UI-fork build. For the UI, the next step is a design-system artifact for approval (`UI-BRIEF.md` §7), with the colour sliders the user asked for: base hue, intensity and lightness, plus a secondary colour, beside light/dark.

One commit per WP, messages `ServiceKit SK-n: …`, ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Push only the `wt/technician-pack` branch, only when the user agrees, and never to `main`.

## 5. Kit rules (binding, also for tests)

- `ServiceKit/core/kit.ps1` stays **PowerShell 2.0-compatible**: no `ConvertTo/From-Json`, no `[ordered]`, no `Invoke-WebRequest`, no `::new()`, no `.ForEach`. Its header lists the rules.
- `.ps1` files are **UTF-8 with BOM**. `.cmd` files are **ASCII + CRLF**. Check the bytes when you write from Linux: `printf '\xEF\xBB\xBF'` for the BOM, `unix2dos` or sed for CRLF.
- Every new JSON file format opens with `{ "format": "<name>", "version": <n> }`, and its reader refuses an unknown format.
- User-facing text is **Hungarian first, English below**, following the existing `desc{hu,en}` pattern.
- Every change the kit makes to a PC is asked first in the UI and journalled.
- Tests:
  - never install real programs;
  - never write to real HKLM or the real Uninstall keys; only a throwaway `HKCU:\Software\VRG-KitTest`, deleted afterwards;
  - throwaway folders only;
  - network tests use the local fake server `core/test/fake-http.ps1`, never the internet.
  - The SK-1 data harvest (§4.4) is the one sanctioned internet use, and it downloads to a temp folder only.
- **Privacy:**
  - tier C data never enters the pack or the brief;
  - never commit `Planner/data`, `Planner/home`, `*.pdf`, `Vendor/`;
  - do not read or quote client files.
- Tool paths: locally, node is `H:\VRG\Full\tools\node\node.exe`. On cloud, use the system `node`; do not write `H:\` paths into new code. Scripts resolve paths relative to the repo.

## 6. Local verification list (to run later on the user's Windows PC)

Append to this list as you go. The local session runs it with:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File ServiceKit\core\test\run-all.ps1
```

- [ ] SK-1 `test-sk1.ps1` still green after cloud changes (62/62 on 2026-11-29).
- [ ] SK-2 `test-sk2.ps1` still green (92/92 on 2026-11-29).
- [ ] SK-3 `test-sk3.ps1` green: PS 5.1, CLM child, PS 2.0, the six env fixtures, `/api/state` env, plus a live `env.ps1` run on this PC compared by eye with Device Manager / winver.
- [ ] SK-4: the portable install → uninstall levels 1/2/3, the fake installer + fake HKCU uninstall key diff, dry run, confirm refusal, `-IncludeReports`, clean replace.
- [ ] SK-4 real installers (VM only, never this PC): install → uninstall level 3 leaves the journal diff empty for 2 portable, 1 MSI, 1 Inno, 1 NSIS package (msiexec, winget and the Inno/NSIS silent switches are only mocked in `test-sk4.ps1`), plus the restore-point option with System Protection off and on, and a dashboard uninstall through the UAC prompt.
- [ ] Dashboard opens (`START.cmd`) and shows: the Environment card, per-package rung status, the Uninstall flow (HU first).
- [ ] SK-6 / SK-7 checks, once built: in a VM only, with two virtual USB disks.
