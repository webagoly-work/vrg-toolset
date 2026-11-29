# Prompt for the local H: session: one standalone desktop program (ServiceKit + Containment), installer redundancy, environment detection

*Paste everything between the two lines into a Claude Code session started in `H:\VRG\Full\Planner_VRG_U100`.*
*Written 2026-11-28 by the cloud session that built Containment (branch `claude/optimistic-knuth-d6j0ex`).*

---

A cloud session built **VRG Containment** (Karantén VM), a disposable, isolated machine on demand. It wrote and statically
checked the code on Linux. It had no Windows, no PowerShell, no H: drive, and the download hosts (qemu.weilnetz.de,
cdimage.debian.org) were blocked, so **nothing of it has run on Windows yet**. The local half is yours. After that, start the
next line: one standalone desktop program built from ServiceKit and Containment.

## Where things are

- `claude/optimistic-knuth-d6j0ex`: `Containment/` in the toolset; START → A (Programok) → V and OTG → 5 in
  `launcher/vrg-menu.json`; catalog id `containment`.
  - `core/contain-lib.ps1`: the functions.
  - `core/contain.ps1`: the CLI and menu.
  - Launchers: `CONTAIN.cmd`, `SANDBOX.cmd`, `STICK.cmd`.
  - `profiles.json`: quarantine, browse, offline. `sources.json`: QEMU, Debian Live.
  - Tests: `test/check.js` and `test/selftest.ps1`.
- `containment`: the same kit alone at the root, no history. A USB zip was made from it.
- `claude/optimistic-knuth-d6j0ex-classification-unchecked`: **do not merge.** `docs/desktop/CLASSIFICATION.md` and
  `classification.json` were regenerated in the cloud without `notes/`, so the counts are wrong. Regenerate them here instead.
- `ServiceKit/` on main, deployed separately from branch `servicekit` (the `bootstrap.ps1` one-liner). It has its own copy of the
  Windows Sandbox launcher in `ServiceKit/core/server.ps1` (`Start-WindowsSandbox`); Containment was extracted from it.

The Founder's ruling in that session: **the kit is standalone, not connected to the Founder's data.** It reads and writes only
inside its own folder (plus the Startup folder for the opt-in autostart, and `%TEMP%` for the selftest). No paths into
`H:\VRG`, no reading jobs, notes or clients. Keep it that way in the merged program.

## Step 0: ask before you build

Ask the Founder these, one message, and wait:

- **Q1 Name and shape.** What is the program called? Is it one folder / one stick with one launcher, and do ServiceKit and
  Containment become pages of it, or two kits side by side?
- **Q2 Runtime floor.** ServiceKit runs on PowerShell 2.0 (Windows 7). Containment needs 5.1 (Windows 10+), which Windows
  Sandbox and the current QEMU builds need anyway. Does the program keep Windows 7 for the ServiceKit part only, or drop it?
- **Q3 Delivery.** Should it keep the `servicekit` / `containment` branch drops and the `bootstrap.ps1` one-liner, or become a
  single release (a zip, later a signed exe)?
- **Q4 Name of the fork branch** off `main` (suggestion: `standalone-kit`).

## Step 1: merge this line into main

1. Fetch `claude/optimistic-knuth-d6j0ex` and merge it into `main`. Do not merge the `-classification-unchecked` branch.
2. Run, on H:, and fix what fails:
   - `node tools/check-start.js` (in the cloud it could not resolve Windows paths)
   - `node tools/check-catalog.js`
   - `node Containment/test/check.js`
   - `powershell -NoProfile -ExecutionPolicy Bypass -File Containment\test\selftest.ps1`
     (the first time it ever runs; offline, works in `%TEMP%\VRG`)
3. `node Dashboard/tools/inventory.js`, then `node Dashboard/tools/classify.js`, then `node tools/build-hub.js`. Commit the
   regenerated docs.

## Step 2: prove Containment on real Windows

Run `Containment\CONTAIN.cmd` on H: and, if there is one, a second laptop. Record the results in the session log.

- **S**: does it read the edition, build, virtualisation, WHPX and Sandbox correctly?
- **F**: setup. This has never run. Check:
  - that the QEMU index on qemu.weilnetz.de lists `qemu-w64-setup-YYYYMMDD.exe` (else the year-folder fallback);
  - which checksum file name exists (`.exe.sha512` or `.sha512`; both are tried);
  - that the Authenticode signer contains "Stefan Weil";
  - that 7-Zip extracts the NSIS installer with `qemu-system-x86_64.exe` and its DLLs together;
  - that Debian's `SHA256SUMS` matches `debian-live-*-amd64-xfce.iso`.
- **1–3**: Windows Sandbox for each profile, with a file dropped on `SANDBOX.cmd`. Is the inbox read-only, the outbox writable,
  and the network really off in quarantine?
- **4–6**: the stick VM with WHPX on and off. Check:
  - does `-accel whpx,kernel-irqchip=off -accel tcg` fall back cleanly?
  - does the vvfat inbox (`fat:16:`, USB storage) show up and mount in XFCE?
  - does the 3-second early-exit check show QEMU's error?
- **P**: copy to an exFAT stick and verify. **A**: autostart on and off.

Fix the issues you find in `Containment/`, then refresh the `containment` branch drop from it.

## Step 3: installer redundancy in ServiceKit (`ServiceKit/core/setup.ps1`, `catalog.json`)

What exists today:
- **Packages:** 70 in `catalog.json`. Source types: `github` 23, `url` 17, `manual` 11, `scrape` 10, `sfrss` 7.
- **Fallback lists:** `setup.ps1` already loops a list of sources per package (around line 350: `$srcList`, `Resolve-KitSource`,
  `Invoke-KitDownload`, a `manual` source reads `tools\_inbox`). Only **2** packages use a list. 18 packages have a `legacy`
  variant for Windows 7 / 8.1.

The goal: a package installs when its first source is down, renamed or blocked, and you can tell which source won.

- **Fallback sources:** every package gets a second source where one exists: GitHub release + vendor URL, a scrape + a pinned
  direct URL. Keep `manual` (inbox) as the last fallback.
- **Integrity:** an optional `sha256` per pinned source, checked before extraction. For scraped or "latest" sources, record the
  hash on first install, then re-check it at the Integrity check (ServiceKit already stores SHA-256 and signatures; reuse that).
- **Retry and resume:** retry with backoff, a timeout per source, resumable downloads (BITS where available, as Containment
  does), and a clear message naming the source that failed and why.
- **Health check:** a `setup.ps1 -CheckSources` mode that only resolves each source (no download) and prints dead, moved or
  rate-limited ones. Make it runnable from START as a test, so catalog rot shows up before a client visit.
- **Offline cache:** a downloaded installer can be kept in a cache folder on the stick, so a second machine installs without
  internet.
- **Record and test:** save which source was used in the kit state. Tests run against a throwaway kit only; never test on the
  real stick.

## Step 4: environment detection, one module for both

There are two detectors today:
- ServiceKit's `Get-KitOS` (`ServiceKit/core/kit.ps1`, about line 74): version, legacy, is64, admin, name, PS version.
- Containment's `Get-HostInfo` (`Containment/core/contain-lib.ps1`): caption, build, Home SKU, RAM, virtualisation firmware,
  hypervisor, WHPX (`WinHvPlatform.dll`), Windows Sandbox present, admin.

Merge them into one detector that writes `env.json` (`{ "format": "vrg-env", "version": 1, ... }`). Setup uses it to choose
package variants, the dashboard to show what works here, and Containment to choose its mode. Add what neither has yet:

- **Hardware:** architecture including **ARM64** (today only is64); RAM; disk type and free space.
- **Runtimes:** .NET Framework version (Windows 7 needs 4.8 for modern TLS); TLS 1.2 availability.
- **Policy:** execution policy, AppLocker / Constrained Language Mode, Mark of the Web on the kit's own files (an un-Unblocked
  zip).
- **Security software:** Defender state, SmartScreen, a third-party AV. Avast is known to block fresh PowerShell processes; see
  CLAUDE.md, drive layout traps.
- **Network:** online / offline, a proxy, a captive portal.
- **The kit's own drive:** removable or not; FAT32 (the 4 GB file limit); drive letter.
- **Locale:** hu / en, for the UI language.

Keep it fast (under 2 seconds), read-only, no admin needed, and degrading to "unknown" rather than throwing. Keep it PowerShell 2.0
safe if Q2 keeps Windows 7.

## Step 5: the program itself (after Q1)

Fold Containment into the program as one feature among ServiceKit's: a Karantén page that calls `core/contain.ps1`. The shared
host detector from step 4 decides what the page offers. Keep one launcher, one stick layout and one integrity check. Update
`launcher/vrg-menu.json`, `launcher/vrg-catalog.json`, the README(s) and `ServiceKit/README.md` in the same change.

## Rules that apply here

- **Line endings and text:** `.cmd` files CRLF; `.ps1` ASCII only and BOM-less; console output ASCII.
- **Formats:** new JSON formats open with `{ format, version }`, and readers refuse a stranger.
- **Registry:** a tool that is not in `launcher/vrg-menu.json` does not exist. Run `node tools/check-start.js` and
  `node tools/check-catalog.js` after any tool change.
- **Downloads:** each one names its official source, is verified, and nothing third-party is committed (`runtime/`,
  `tools/*` stay ignored).
- **Destructive tests:** none on real folders or the real stick; `%TEMP%\VRG` only.
- **End of session:** the GO-MAIN end-of-session routine, plus a line in the session log. Open questions go to the Founder,
  not into guesses.

## Done when

- [ ] This line is merged into main; all four checks pass on H:; the classification is regenerated.
- [ ] Containment's S, F, 1–6, P and A have each been run on Windows, with the results written down and the fixes committed.
- [ ] Every ServiceKit package that has an alternative source lists it; `-CheckSources` exists and runs from START.
- [ ] One environment detector writes `env.json` and is used by setup, the dashboard and Containment.
- [ ] The Founder has answered Q1–Q4, and the program's shape follows the answers.

---
