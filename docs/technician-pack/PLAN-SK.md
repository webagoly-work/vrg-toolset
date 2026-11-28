# PLAN-SK — the standalone ServiceKit, fine tuning

Every work package (WP) keeps the kit's rules: PS 2.0-safe core where it is today, UTF-8 with BOM for `.ps1`, ASCII + CRLF for `.cmd`, `{format, version}` on every new file, Hungarian UI text first with English below (HU/EN standard), and every change to the client PC asked first and journalled.

---

## SK-1 Catalogue v2 (schema + migration)

**Why:** today a package has one `source`, no version, arch, hash or uninstall data (`research/kit-installer.md` §1). Everything else hangs on this.

- New `core/catalog.json` `{ "format": "vrg-kit-catalog", "version": 2 }`. Each package keeps today's fields and gains `builds[]`:
  - `version`, `arch` (`x64|x86|arm64|any`), `minOs`/`maxOs` (build numbers, e.g. `6.1.7601`), `editions`, `kind` (`zip|7z|sfx|exe|msi|inno|nsis|installer|iso|msix`)
  - `sha256`, `size`, `signer` (expected Authenticode subject), optional `parts[]`
  - `sources[]` = **alternatives**, each with `rung` A/B/C/D and a `type` (`url|github-tag|github-latest|scrape|sfrss|winget|scoop-manifest|mirror|archive-org|wayback|inbox`)
  - `install` {mode, args, elevate, successCodes} and `uninstall` {match, quiet, msiProductCode, userData[], purgeDefault}
  - `license` {spdx, redistributable: yes|no|unknown, eulaUrl}
- Today's multi-part `source` arrays (nirsoft-shell, 86box) become `parts[]` explicitly, so they are never read as alternatives.
- The `legacy` block becomes a second build with `maxOs: 6.3.9600`.
- `tools/migrate-catalog.js` converts v1 → v2 once; a reader in `kit.ps1` accepts v2 and refuses an unknown `format`.
- **Data work:** hashes and versions for 70 packages are harvested by a script (`winget download` / Scoop manifests / a first download on a clean PC), then reviewed by hand. Licence status starts as `unknown` for all, and is set to `yes` only after the EULA has been checked.

**Done when:** v1 and v2 both load, `setup.ps1 -NoGui -Ids sysinternals,7zip,86box` behaves exactly as today, and a test fixture `core/test/catalog-v2.sample.json` round-trips unknown fields.

## SK-2 Source ladder A/B/C/D (no silent skip)

**Why:** "a program is never skipped just because its first method failed."

- `Get-KitPackage` walks rungs in order. **Before any rung it checks the local cache** (`tools/_cache/<id>/<ver>/`, hash-checked) and `tools/_inbox` (now the last rung for **every** type, not only `manual`).
- Transport ladder per rung (fixing today's gaps):
  1. HttpWebRequest stream with Range resume, 3 tries, backoff 2/5/15 s
  2. `curl.exe -fL -C - --retry 3` (system copy, or bundled `core/bin/curl.exe` on Win7/8.1)
  3. `Start-BitsTransfer` (interactive session only), then bitsadmin **with the exit code checked**
  4. `certutil` only as an opt-in switch (it is a well-known flagged downloader)
- After every rung: size check, HTML sniff, **SHA-256 against the catalogue**, signer check. Any failure → next rung, with the reason logged.
- Install ladder: for installers, rung A = the catalogue's silent switch, B = winget `install --id -e --version`, C = launch the installer interactively (today's behaviour).
- Per package, the result is one of `ok(rung)`, `partial`, `failed(all rungs + reasons)`, `needs-manual(page)`. The Setup end screen and the dashboard show every failure with its reasons and the next manual step.
- GitHub: pinned tags via `releases/download/<tag>/<asset>` (no API quota); `latest` only as a lower rung.

**Done when:** a test harness with a local fake server (rung A 404, rung B wrong hash, rung C good) installs from C and logs both failures; the same with all rungs dead ends as `needs-manual`.

## SK-3 Machine fingerprint → installer config

**Why:** "the Kit detects model, OS and relevant data, and configures its installer for the surroundings."

- `core/env.ps1` → `state/env.json` `{format: "vrg-kit-env", version: 1}`. Every field carries `{v, src}` (`cim|reg|env|cmd|none`); every probe has a timeout and try/catch; no `wmic` (removed in current Win11).
- Fields: manufacturer/model/serial (serial hashed by default), BIOS/UEFI + Secure Boot, TPM, CPU + **arch incl. ARM64**, RAM, disks (SSD/HDD, free), GPU, OS caption/edition/build/UBR/DisplayVersion, .NET release, PS version + **language mode**, ExecutionPolicy scopes, AppLocker/WDAC/Smart App Control/S mode (report only), admin, domain/MDM, language, proxy, internet (NCSI probe), virtualisation + Sandbox/WHPX/WSL availability.
- **Build selector:** picks the build per package by `arch`, `minOs`/`maxOs`, edition. One legacy definition everywhere: `build < 9200` → Win7 builds, `< 10240` → 8.1 builds. ARM64 prefers arm64, then x64 (Win11) or x86 (Win10).
- **Target vs this PC:** Setup can prepare a stick for *another* PC from a saved `env.json` (the client PC's profile), and the dashboard reads the target, not the live OS (fixes `app.js:299`).
- The dashboard gets an **Environment** card: what was detected, what that changes in the installer, and the blockers (with plain-language reasons).

**Done when:** `env.ps1` runs on PS 2.0 / 5.1 / 7 and in Constrained Language Mode without throwing, and the selector is tested against 6 fixture profiles (Win7 x86, 8.1, 10 LTSC, 11 x64, 11 ARM64, managed CLM).

## SK-4 Reversible install, uninstall and data deletion

**Why:** "anything the Kit installs can be reversed with the same process, and data deleted if the user wants."

- **Journal** `state/journal.json` `{format: "vrg-kit-journal", version: 1}`: one entry per install with source rung, hashes, files written, and for installers the **before/after diff** (the three Uninstall hives, services, scheduled tasks, Run keys, PATH, Program Files / ProgramData / AppData depth 1–2, Start Menu, desktop).
- Installers are launched **through the kit** (silent or interactive), so the kit always takes the snapshot before and the diff after; an install done outside the kit is shown as "untracked" and can only be removed by its own uninstaller.
- Optional restore point before the first change of a session (asked; System Protection state restored afterwards).
- **Uninstall = the same Wizard, reversed.** Three levels, each with a dry-run list first:
  1. **Program** — quiet uninstall string → winget uninstall → `msiexec /x` → remove the recorded folder, then re-diff to confirm.
  2. **+ its user data** — the recorded `%APPDATA%`/`%LOCALAPPDATA%`/`HKCU\Software\<vendor>` traces.
  3. **+ kit data** — installed.json/hashes entries, cache, logs. **Job reports with client data are a separate, explicit choice** (see DECISIONS TP-Q05).
- Default delete = to the Recycle Bin / a `tools/_removed/<stamp>` quarantine; permanent deletion only on an explicit choice.
- Setup's "Merge-Dir over the old folder" becomes a clean replace from a file manifest, so updates do not leave stale files.

**Done when:** on a Windows VM, install → uninstall level 3 leaves the diff empty for 5 sample packages (2 portable, 1 MSI, 1 Inno, 1 NSIS).

## SK-5 VRG software in the kit

**Why:** "every software we created should be provided by the kit, with the same fallback rules, and a ready-to-use zip if installation fails."

- `ServiceKit/vrg/allow.json`: an explicit allow-list (tier A always, B on request) from `research/vrg-inventory.md`; **tier C never ships** (client data, prices, transcripts, reference images, the CLA builds).
- `tools/build-vrg-pack.js`: builds each app from the allow-list into `dist/vrg-pack/<app>/<ver>/` + a standalone `.zip`, and **fails the build** if a deny-pattern matches (client codes, `CLA`, `data/`, `home/`, `.token`, price lists, `anonymise.map.json`).
- Each VRG app becomes a normal catalogue v2 package (category `vrg`), with sources: A = kit stick / cache, B = your private mirror, C = the Ubuntu server, D = the standalone zip by hand.
- Server-type apps (Map, Weather…) need portable Node; it is shipped once as a shared runtime package, without the Claude CLI.

**Done when:** the build produces the pack, the deny check is proven by a planted test file, and three apps (Planner dist, MindMap, Calculator) install, run and uninstall from the kit.

## SK-6 Disk guard + second-USB builder

**Why:** "add a second USB stick, format it" into Windows 10/11, legacy Windows, Ubuntu, a Linux VM stick or a frozen container. **The disk guard comes first; nothing writes to a disk before it exists.**

- **Disk guard** (`core/disk.ps1`): never the kit disk (`$KitRoot`), never `IsBoot`/`IsSystem`, USB bus only, a size cap, BitLocker volumes refused; offer only the disk that **appeared after "insert the stick now"**; show model/serial/size/partitions; the user types the stick's size or the last 4 serial characters; re-read by `UniqueId` just before writing. `diskpart clean` and Ventoy `/NOUSBCheck` are never used.
- **Builder** (admin, through UAC): Ventoy CLI (`VTOYCLI /I /PhyDrive:N /GPT`) as default → ISOs onto the data partition → `ventoy.json` written explicitly.
  - Windows 10/11: Fido `-GetUrl` → kit download with resume + hash log.
  - Legacy Windows 7/8.1: **only your own ISO**, with its hash recorded (no legal public source).
  - Ubuntu: releases.ubuntu.com + `SHA256SUMS` (+ GPG if portable gpg is bundled).
  - Win11 hardware/online-account bypass keys written as `"0"` by default (DECISIONS).
  - Fallback route for a single-ISO stick: GPT + FAT32 + `dism /Split-Image` for an over-4 GB `install.wim`. Rufus stays a GUI launch (no usable CLI).

**Done when:** on a VM with two virtual USB disks, the guard refuses the kit disk and the system disk in every path, and a Ventoy stick with Ubuntu boots in a second VM.

## SK-7 Safe container (templates, custom sets, aspect picker)

**Why:** "a frozen container of sort for safe handling on another device, customisable: templates, simple custom sets, or pick the needed aspects (the programs follow)."

- One profile spec, `{format: "vrg-safe-profile", version: 1}`: `net` (off/nat/host-only), `clipboard` (off/in/both), `shares[]` {path, ro}, `memMB`, `cpus`, `gpu`, `audio`, `printer`, `persist` (none/session folder), `apps[]` (catalogue ids → the programs follow the chosen aspects).
- **Three ways to choose:** a template (Offline-safe, Browse, Malware triage, Client data, Dev shell), a saved custom set, or an **aspect picker** (toggle each aspect; the app list is suggested from the aspects).
- **Backends, chosen by the fingerprint:** Windows Sandbox `.wsb` (Pro/Ent/Edu) → QEMU + WHPX → QEMU TCG (no admin, no virtualisation, slow) → Ventoy live Linux with no persistence (boot from the stick). The launcher shows why it stepped down.
- Frozen = read-only base image on the stick + a throwaway overlay in `%TEMP%` (QEMU `-snapshot` / backing file), or the OS-clean Sandbox.
- Fix `server.ps1:195-197`: per-profile clipboard and exchange folder, `vGPU` spelling.
- Turning on a Windows feature (Sandbox, HypervisorPlatform) on a client PC is asked, journalled and reversible.

**Done when:** each template renders to a valid `.wsb` and QEMU command line (fixture tests), and Offline-safe opens on Win10 Pro and on a Home VM via QEMU.

## SK-8 Mirror publisher (only after hosting is chosen)

- `tools/publish-mirror.js`: uploads only `redistributable: yes` builds to the public mirror; `no`/`unknown` go to the private mirror only (your copyright split rule).
- 1.9 GiB parts (`name.ext.001…`), SHA-256 per part and per file; parts may come from different mirrors and are re-fetched one by one.
- Writes the mirror URLs back into `builds[].sources[]` as rungs B/C.
