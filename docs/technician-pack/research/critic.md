COMPLETENESS CRITIC: ServiceKit build-now and plan-only pass (read-only; nothing written)

I re-checked five facts against the repo before writing this:
- server.ps1:195 `<VGpu>` and :197 `ClipboardRedirection Enable` are confirmed.
- kit.ps1:78 has `legacy = Major -eq 6`.
- kit.ps1:169 runs curl `-sSL` with no `-f`.
- The catalog has rufus at :1693, ventoy at :1731, sandboxie at :1984 and qemu at :2386.
- catalog.json has no license or redistributable field (grep found nothing).

## 1. Contradictions between reports
1. **Repo visibility.** The vrg-inventory report says the brief calls `vrg-toolset` "public", while user memory says it is private. Redundancy-research recommends GitHub Releases as the primary mirror (and says to avoid a private repo because it needs a token). Usage tiers A–C also differ depending on visibility. Planning cannot fix mirror rung B or the bootstrap source until this is settled.
2. **Version pins vs "latest".** Kit-installer lists the moving "latest" URLs as a weak point. Redundancy-research's ladder requires a pinned version plus sha256 on every rung, except "vendor latest" as a rung for redistributable=no tools. The catalog has no `version` field (kit-installer §1). Either the schema migrates to `builds[]` or the hash-first design fails for about 25 packages. Neither report says which.
3. **What a source array means.** In the current catalog an array is a list of parts that are all installed (nirsoft-shell, 86box). In the proposed schema, `sources[]` is a list of alternatives, and parts move to a separate `parts[]`. A migration has to map the two old multi-part packages explicitly, or the new code will read them as alternatives.
4. **"Scout" has two meanings.** Scout-research finds Scout already taken in docs/hub/02_BUSINESS-TOPOLOGY.md:129 for the phone site survey. The request uses "Scout" for the PC bootstrap. This needs a naming decision.
5. **ExecutionPolicy stance.** Scout-research says "no `-ExecutionPolicy Bypass` against a policy someone set". But server.ps1 Invoke-Setup (kit-installer §7) already starts `powershell -ExecutionPolicy Bypass` every time. The build-now scope inherits that conflict. It needs a rule: allowed when the policy is user-scope or unset, refused when MachinePolicy or UserPolicy is set by GPO.
6. **Rufus minimum Windows.** Usb-vm-research gives Win8+ for Rufus 4.x as a GUESS. The catalog uses 3.22 as the legacy build. That is consistent, but it is unverified.
7. **Legacy detection.** kit.ps1:78 treats every 6.x as legacy, which includes Vista and Server 2008/2012. The redundancy report proposes `minOs: 6.1.7601` instead. The legacy definition has to be unified before the "machine/OS detection configures installer" work starts.

## 2. Facts that look wrong or are unverified
- Kit-installer cites README:122 and :126 but did not quote them. GUESS: accurate.
- Redundancy-research §2 ties WMIC removal to "the Aug 2026 preview" and KB5067470. Scout-research says the same. Both come from the same research pass and should be treated as one source. It matters only if the scout falls back to wmic, which it should never do anyway.
- PS 2.0 removal (KB5065506) is cited only by scout-research. It is relevant because kit.ps1:3 still targets PS2 compatibility. If PS2 is gone on Win11 24H2, that constraint only matters for stock Win7.
- `VGpu` vs `vGPU` (server.ps1:195) has not been tested. If the parser is case-sensitive, vGPU stays enabled. This matters for the malware-triage template.
- I could not find a builder for `ServiceKit.zip`. It is referenced from bootstrap.ps1 and from ServiceKitPhone/www/app.js and sw.js, and it also appears in several worktrees. "Zip standalone fallback" is a build-now item, so this builder has to be found or written first.
- Usb-vm-research says `Format-Volume` refuses FAT32 above 32 GB (GUESS). It is unverified but blocks the manual-route fallback design.
- The Ventoy CLI log location and its admin requirement are unknown (GUESS). They are needed for the progress UI.

## 3. Gaps that block planning
**Build-now scope**

**A. Reversible install, uninstall and data deletion**
1. There is no uninstall code at all (kit-installer §4). The research gives a snapshot/diff journal but no plan for the 8 real installers. Setup never runs them; the user does (setup.ps1:241-266). So who takes the "before" snapshot, and when? An install the kit does not run cannot be diffed unless the kit wraps the launch (app.js launch → server.ps1 launch route). Nobody addressed this.
2. "Data deletion" has three readings, and none is defined:
   - the kit's own state (installed.json, hashes.json, logs, job reports with client data);
   - user data written by the tools (%APPDATA% traces);
   - the client PC's data (for example a BCU-style purge).

   Each needs its own confirm level. Job reports hold client personal data (collect.ps1 serials etc.), which raises a GDPR retention question. Not covered.
3. Merge-Dir uses `robocopy /E /MOVE` over the old folder, so stale files stay behind (setup.ps1:209-225). A reversible update needs a clean replace or a file manifest. Only the problem is noted; there is no plan.

**B. A/B/C download redundancy**
1. There is no list of which of the 70 packages are redistributable. That list decides whether rungs B and C can exist at all per package, and nobody has started on it. It needs a per-EULA review of 70 packages, which is a heavy workload.
2. Mirror hosting (R2, B2, archive.org, GitHub Release) needs an account and a card. Under the session rules, creating an account requires explicit user permission. This has to be flagged as a decision for the user, not something the build does.
3. Hash harvesting: who fills `sha256` for 70 packages, and how are hashes refreshed when vendors republish under the same "latest" name? There is no update workflow.
4. The 11 manual-only packages have no rung A at all. Is the _inbox their only rung, and is it the fallback for every type (README:122 says yes, the code says no)?
5. Win7 transport: Win7 has no curl.exe, so bundling a portable curl is a new binary to ship (and to license-check, though curl is MIT, which is fine). Root-certificate import is a security-setting change and needs consent plus a journal entry.

**C. Machine/OS detection configuring the installer**
1. There is no `arch` field. ARM64 is misdetected as x64 (kit.ps1 is64), and 32-bit Win10 gets x64 zips. The schema migration has to carry per-arch URLs for 70 packages. That is real data work and is not scoped.
2. isLegacy() in the dashboard uses the live OS, not the saved target (app.js:299). This bites directly when preparing a kit for another PC, which is the main use of a USB kit.

**D. Shipping all VRG software, with mirror and zip fallback**
1. There is no allow-list file, no build script, and no decision on where the kit is built from (vrg-inventory "things to settle" 2). The OTG menu items are all phase 3.6 stubs.
2. The tier C exclusions (client data, contract prices, transcripts) need an automated deny check at build time, not just a list. A leak here is the biggest privacy risk.
3. Portable Node (472M, including the Claude CLI, which must be stripped) and Electron (376M) are needed for the tier A server apps. Nobody has set a size budget or a stick size.
4. "Mirror fallback" for VRG's own software means hosting the user's private code somewhere. That conflicts with the repo being private. There is no plan for where VRG builds are mirrored.
5. The phrase "all VRG software" conflicts with tier C. The user has to confirm that "all" means tiers A+B.

**E. Second-USB formatter**
1. No disk guard exists in code (usb-vm §0). It is the critical prerequisite.
2. D1–D14 are all open, and D4 (the Win11 bypass) needs a client-facing policy.
3. The "Linux VM" image source (D11) is undefined. Building a qcow2 base image cannot be done from a Windows-only kit without QEMU plus a Linux ISO install. Who builds it, and how big is it?
4. "Frozen container" has three readings: a Ventoy non-persistent live boot, a QEMU `-snapshot`, or WSB. The user's meaning is unconfirmed.
5. Legacy Windows media (Win7/8.1) has no legal download source. The user has to supply the ISO.

**F. Customisable VM container (templates, custom sets, aspect picker)**
1. "Aspect picker" is undefined. Is it a per-aspect toggle (net, clipboard, shares, GPU), as in the vrg-safe-profile fields? Or display aspect ratio or resolution? GUESS: the first. It needs confirming.
2. There is no UI spec for it, and the dashboard pages list (app.js:317) has no slot for it.
3. Making the clipboard and exchange folder per profile requires editing Start-WindowsSandbox (server.ps1:181-212). That is a small, known change.

**Plan-only scope**
- **Technician Pack.** No report maps the requested modules (dashboard, command module, monitor, deploy panel, dual-pane file manager, snippet table, process/error watcher) onto existing assets: the ServiceKit launcher pages, PARANCSOK.html, the build_commands.py snippets, Console/. There is a risk of rebuilding what exists. The dual-pane file manager has had no research at all; under file:// with no server, a browser cannot browse the disk, so it needs the PS server backend.
- **DV-line survivability.** The dv-line report is principles only. The data-vault repo itself was not readable, so DV-Q22, PLAN.md and the R2-Q answers are unknown. Any plan that claims DV compliance rests on secondary sources. P6 (SSH signing) needs a key ceremony the user has not done (R2-Q1 unanswered locally).
- **UI fork (thin white lines, hexagon geometry).** NO REPORT COVERS IT. It is unresolved whether it forks the ServiceKit launcher CSS, shared/vrg-ui-kit (graph.css and micro.css mention "hex"), or the Varler SUI / Mélyvíz palette. Memory says to stop before design-heavy work. It needs the user's look decision first.

## 4. Top risks
**Legal / licensing**
1. Mirroring third-party freeware to any public host (Sysinternals, CPU-Z, HWiNFO, NirSoft, AV rescue tools) likely breaches their EULAs. A `redistributable` gate and a per-package review must come before any mirror upload.
2. Shipping a kit commercially to clients counts as redistribution even with no mirror if the USB carries the binaries.
3. The Win11 bypass and the NRO local-account bypass leave the client unsupported by Microsoft. Both need to be off by default with client sign-off.
4. Windows 7/8.1 ISOs must come only from the user.
5. Ninite free and the Chocolatey community repo are unsuitable for business use.
6. The CoreRef mirror and VRG_Visual_Base reference images must never ship.

**Destructive disk operations**
1. Clear-Disk / Ventoy writing to the wrong disk is the top risk. The guard must exclude the kit disk, boot/system disks and non-USB disks, use a before/after insert diff, and require typed confirmation plus a UniqueId re-read. Never pass `/NOUSBCheck`, never run `diskpart clean`.
2. USB-attached SSDs report BusType USB, so a client's external backup drive can pass the bus filter. Use a size cap and show the model prominently.
3. Uninstall and data deletion on the client PC are permanent deletions and need per-action confirmation.

**Security / AV flagging**
1. The kit already uses `-ExecutionPolicy Bypass`, bitsadmin and a curl fallback. A certutil rung would make it look like a LOLBin downloader. It is likely to trip Defender/EDR heuristics, especially when run as an unsigned PS chain from USB.
2. Bundling hacking-adjacent tools (nmap, Wireshark, NirSoft password tools such as produkey) gets the stick quarantined on managed PCs.
3. TOFU hashing accepts a tampered upstream file. The bootstrap accepts a missing .sha256 with only a warning (bootstrap.ps1:96).
4. Root-certificate import on Win7 changes the trust store and needs consent plus an undo entry.
5. Turning on HypervisorPlatform or Windows Sandbox on a client PC is a system change with a reboot.
6. WSL import leaves a registered distro on the client PC.

**Scope**
1. The build-now list is about 6 large features. A, B, C and E each need schema or architecture decisions first. Memory rule "decompose and checkpoint" applies: phase the work and ask midway.
2. The schema migration (version, arch, hashes, sources[], uninstall for 70 packages) is a data-entry job hidden inside "build now".
3. The UI fork is design-heavy and has no research. Stop before it.
4. "Ship all VRG software" overlaps the unbuilt OTG phase 3.6 and needs the allow-list/deny-check builder first.
5. The worktree rule: other sessions have work in progress in the main checkout, so building needs a new worktree. ServiceKit last changed at da7353db.

No files written.