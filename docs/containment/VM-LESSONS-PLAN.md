# VM lessons: the plan (Phase 2)

*2026-12-19. What VRG takes from Purple File Lab's Day 7 lesson on virtual machines, and how. The facts and sources are
in [`VM-LESSONS-RESEARCH.md`](VM-LESSONS-RESEARCH.md); this file decides. **Nothing is built yet**: every work package
(WP) below waits for the Founder's go, and the questions are collected at the end (§9).*

## 0. Verdicts at a glance

| # | Idea | Verdict | Why, in one line | Size |
|---|---|---|---|---|
| 1 | Cleanup proof: measure before and after a run | **build (first)** | every quarantine run leaves a copy of the suspicious file in `exchange\inbox` today, unseen | 3 WPs |
| 3 | Read the settings back from the running machine | **build (with 1)** | the kit already changes the RAM silently; QMP can prove what QEMU runs | 2 WPs |
| 4 | Write down the limits (VM-aware malware, escape) | **build (first, cheapest)** | text only; a clean run is no proof and nothing says so | 1 WP |
| 5 | Forgotten-machine sweep, report only | **build** | worktrees, servers and kit leftovers are scattered; one read-only list | 2 WPs |
| 2 | Closed room: VMs see each other, nothing else | **later** | QEMU can do it without admin, Sandbox cannot; no task needs it yet, and the leak test needs admin | 3 WPs, gated |
| 6 | Proxmox on an old laptop: HAOS + test OpenWrt | **later** | fits the laptop-rescue plan, but RAM, VT-x and a wired port are unknown | 4 WPs, gated |
| 7 | Teaching format: predict first, mistake of the day | **build the Kisokos part; ask for the rest** | one optional field each in the lesson card; the session-report rule is a house-rule change | 2 WPs |

Order: **L1 → C1 → C2 → B1 → C3 → B2 → S1 → S2 → K1**, then the gated lines (closed room, Proxmox) when their gates
open. K2 is a trial in the Tower snapshot only (Q8, answered 2026-12-19). "Snapshot is not a backup" needs nothing: BACKUP 6 (off-site,
2026-12-01) already is the backup on another disk.

**Standing rules for every WP** (from `CLAUDE.md` and the kit's README): `contain-lib.ps1` stays Windows PowerShell 5.1,
ASCII, BOM-less (`test/check.js` enforces it); console text ASCII; new JSON files open with `{ format, version }` and
their readers refuse other formats; `.cmd` files CRLF; tests run only against a throwaway kit in `%TEMP%\VRG`
(`test/selftest.ps1` already builds one); the kit keeps writing only inside its own folder (reading the free space of a
drive is fine). The standalone `containment` branch (`origin/containment`, commit 2333ed6) is an export of
`Containment/`: after a WP lands, it is re-exported, not edited by hand.

---

## 1. Cleanup proof — build

**Goal.** Every Containment run ends with a short, saved answer to "what is left behind?": free space before / after,
the kit's own folders before / after, and anything still running. Report, never delete on its own.

**Scope.** Both modes. A `-Watch` behaviour (the launcher stays until the machine is closed, then measures); a run
report file; a menu entry that shows the latest report and the current leftovers. **Out of scope:** deleting the
inbox copies automatically (that is question Q1), measuring inside Windows' own Sandbox storage
(`%ProgramData%\Microsoft\Windows\Containers`: admin-only, and Microsoft's to keep clean).

**Files.** `Containment/core/contain-lib.ps1` (new functions), `Containment/core/contain.ps1` (switch + menu letter),
`Containment/SANDBOX.cmd` / `STICK.cmd` (pass `-Watch` when a file is dropped), `Containment/README.md`,
`Containment/test/selftest.ps1`, `Containment/test/check.js` (report format), `Containment/.gitignore`
(`runtime\reports\` is already under `runtime\`, which is ignored: check).

**Work packages.**

- **C1 · Measure.** `Get-KitFootprint` returns `{ time, drives: [{ name, freeMB }], folders: [{ path, files, mb }],
  running: { sandbox, qemu: [names] }, byoDisk: { path, mb, sha256, mtime } | null }` for the kit's drive and `C:`,
  `exchange\inbox`, `exchange\outbox`, `runtime\sessions`. `Compare-Footprint` gives the differences and a verdict:
  `clean` (kit folders back to the start, nothing running, BYO disk hash unchanged), `left` (lists what), `unknown`
  (the run was not watched). Pure functions on paths; testable offline.
- **C2 · Watch and report.** `-Watch` on `sandbox` and `stick`: measure, start, wait (QEMU: the `-PassThru` process;
  Sandbox: poll `Test-SandboxRunning` every 2 s, since `WindowsSandbox.exe` hands over to other processes), measure,
  write `runtime\reports\run-<stamp>.json` (`{ "format": "vrg-containment-run", "version": 1, profile, mode, before,
  after, diff, verdict }`), print 3–6 ASCII lines. Without `-Watch` the run behaves as today and its report says
  `unknown`. Drag-and-drop (`SANDBOX.cmd`, `STICK.cmd`) turns `-Watch` on, because a dropped file is the case that
  leaves a copy.
- **C3 · Leftovers in the menu.** Menu **M** ("Maradek: mi maradt a gepen") prints the newest report and a fresh
  footprint: inbox copies by age and size, outboxes, running machines. The README's "Mi lép át a határon" gets a line
  on the inbox copies and what to do with them (per Q1).

**Tests (selftest, throwaway kit).** Footprint of an empty kit; after `New-SessionInbox` on a temp file the inbox grows
and `Compare-Footprint` says `left` and names the copy; removing it gives `clean`; a BYO "disk" file whose bytes change
gives `left`; a report file round-trips and a wrong `format` is refused; `-Watch` with `-DryRun` writes a report with
`verdict: unknown` and starts nothing. `check.js`: the report format is documented in the README.

**START / catalog.** None: everything is inside `CONTAIN.cmd`'s own menu (letters free there: B C D G I J K L M N R T U W X Y Z).
`cat.containment` keeps `status: dev`.

**Risks.** Free space on a busy host drifts (browser caches, updates): the verdict comes from the kit's folders and
the processes, the free-space figure is shown as information with its difference. The Sandbox poll must not report
"ended" during the hand-over between its processes (wait for two empty polls in a row). A watched run keeps a console
window open; that is the point, and the text says so.

## 3. Read settings back — build (together with 1)

**Goal.** After the machine starts, the kit reports what actually runs next to what was asked: RAM, CPUs, network
mode, accelerator. A mismatch is a warning in the console and a field in the run report.

**Scope.** STICK mode fully (QMP). SANDBOX mode as far as Windows 10 allows: re-parse the `.wsb` (proves the request),
plus an in-guest self-report for profiles with an outbox (proves the run). **Out of scope:** `wsb.exe` (Windows 11
24H2 only; noted for later), changing the RAM rule itself (Q2).

**Files.** `contain-lib.ps1` (`Get-QemuArgs` adds `-qmp`, new `Read-QemuFacts`, `New-WsbConfig` logon command),
`contain.ps1`, `README.md`, `test/selftest.ps1`.

**Work packages.**

- **B1 · QEMU readback.** `Get-QemuArgs` adds `-qmp tcp:127.0.0.1:<free random port>,server=on,wait=off`.
  `Read-QemuFacts` connects (`System.Net.Sockets.TcpClient`, 5.1-safe), sends `qmp_capabilities`, then
  `query-memory-size-summary` (base-memory), `query-cpus-fast` (count), `human-monitor-command "info network"` (backend
  per NIC: `user`, `socket`, none) and `info accel` if this build has it, then disconnects. The result goes into the
  console ("asked 4096 MB / runs 4096 MB ... network: none = none") and the run report as `{ asked, runs, match }`.
  The `Get-SandboxMemoryMB` adjustment is printed as a reason ("lowered to half the host's RAM") instead of happening
  in silence.
- **B2 · Sandbox readback.** The `.wsb` written to `runtime\sessions` is parsed back and compared with the profile
  (every switch, memory, mapped folders and their read-only flags). For profiles with an outbox the `LogonCommand`
  first writes `outbox\_vrg-self-report.txt` (`systeminfo` memory line, `NUMBER_OF_PROCESSORS`, `ipconfig` adapters)
  and then runs the user's command; with `-Watch` the host reads it and compares. That file came from the untrusted
  machine: it is parsed as data and clipped, as the Vezérlőmező already does with outboxes.

**Tests.** QMP: a fake QMP server in the selftest (a `TcpListener` on loopback that answers the four commands with the
documented JSON) proves the parser and the mismatch warning without starting QEMU. A real-QEMU check only by hand, once,
with the runtime downloaded (a script in `test\`, not part of the selftest). Sandbox: `.wsb` round-trip for every
profile, including a folder name with `&` and `<>` (the selftest already has one); self-report parsing from a canned
file, including a hostile one (huge, binary, odd encodings).

**START / catalog.** None.

**Risks.** A QMP port on loopback is reachable by any local process while the VM runs (a random port, disconnect after
reading; never `0.0.0.0`). An old QEMU without a command: report "unknown", never fail the run. The guest's self-report
can lie (it's the untrusted side): it's labelled "the guest says", and the `.wsb` check is labelled "asked".

## 4. Write down the limits — build (first)

**Goal.** No one reads a quiet Containment run as "the file is safe".

**Scope and files.** `Containment/README.md`: a new section (HU, with the English summary) "Mit bizonyít egy futás, és
mit nem": a VM-aware file may act normal (MITRE ATT&CK T1497 and its three sub-techniques, with the link); our two
machines are easy to recognise (`WDAGUtilityAccount`, QEMU devices); a short session is what time-based checks wait
out; escape is rare but real (VENOM as the example); the defence is updates (menu **F**, Windows Update), the
closed-off profiles, and not trusting the outbox. `OLVASS-ELOSZOR.txt` gets one sentence. The launcher prints one ASCII
line after each start: "Ha semmi gyanus nem tortent, az nem bizonyitja, hogy a fajl artalmatlan." The `agent` profile
section of `docs/control/VEZERLOMEZO.md` gets the same caveat for patches from the VM.

**WP L1** (one short session). **Tests:** `check.js` gains one assertion that the README has the section (so a later
rewrite keeps it). **START / catalog:** none. **Risks:** too much text that nobody reads: keep the console line to one
sentence and the README section under 15 lines.

## 5. Forgotten-machine sweep — build (report only)

**Goal.** One command lists what is still around and may be forgotten: worktrees, running local servers, Containment
leftovers and live machines, Dev Night lines. It **never deletes, stops or prunes**; each line says what it is, how old,
and the command a human would use to remove it.

**Scope.** Read-only probes: `git worktree list --porcelain` (+ `git log -1` and `git branch --merged main` per
worktree: merged = probably stale); `launcher\vrg-servers.ps1 -Do status` (or the same port probe in Node from
`vrg-menu.json`); the Containment footprint from C1 (inbox copies by age, running Sandbox / QEMU); `devnight.ps1 list`
if present. **Out of scope:** any cleanup action, other repositories (Q6 may widen this), processes not started by VRG.

**Files.** New `tools/sweep.js` (Node, ASCII output, `--json` for a `{ "format": "vrg-sweep", "version": 1, ... }`
file; it reuses `Vezerlomezo/lib/worklines.js`'s parser rather than writing a second one), `tools/test/sweep.test.js`,
`launcher/vrg-menu.json`, `launcher/vrg-keys2.json` (pin), `launcher/vrg-catalog.json`, the docs page for the tool.

**Work packages.**

- **S1 · The report.** `node tools/sweep.js [--json out.json] [--older-than 14]`: four sections, each line
  `kind · name · age · state · how a human would remove it`. Kit footprint read through
  `powershell -File Containment\core\contain.ps1 -Mode footprint -Json` (a read-only mode added in C1) so the logic
  lives in one place.
- **S2 · Wire it in.** A START entry (key per Q5) that runs it and pauses; a catalog entry (`type: utility`,
  `level: dev`, parent per Q5, `launch.act` to the START act); the START2 pin; `node tools/check-start.js`,
  `node tools/check-catalog.js`, `node tools/build-hub.js`. The sweep stays on demand (Q7): GO MAIN's routine is not
  changed.

**Tests (throwaway only).** `sweep.test.js` builds a temp git repo with two worktrees (one merged, one not), a fake
registry with one port that listens (a test server on a random port) and one that doesn't, and a fake kit folder with
an old inbox copy; asserts every item is listed with the right state and that **no file, worktree or process changed**
(hash of the temp tree before and after). Never run against the real repo in a test.

**Risks.** "Stale" is a guess: a merged worktree may hold uncommitted work, so the line shows `git status` counts and
the wording is "check", never "delete". Probing ports is harmless; starting nothing is a test assertion.

## 2. Closed room — later

**Why later.** It is the most interesting idea and the least needed today: no current task needs two throwaway
machines talking to each other (the OpenWrt practice it would serve fits better on Proxmox, §6), Windows Sandbox
cannot do it at all (one instance at a time, `Networking` only on/off), and proving that nothing leaks needs a packet
capture with admin rights. Build it when a task asks for it (Q3).

**Design when it comes.** A new mode, not a profile (the profile file is capped at four, and a profile is one
machine): `contain.ps1 -Mode room -Count 2|3 [-Iso ...]`, menu letter **Z** ("Zart szoba"), STICK only.

- **R1 · Two machines.** VM 1 `-netdev stream,id=room,server=on,addr.type=inet,addr.host=127.0.0.1,addr.port=<p>`,
  VM 2 the same with `server=off`; no `user` NIC at all; MAC addresses fixed per seat; static addresses
  (`10.77.0.11`, `.12`) set by a small script on the read-only inbox drive that the user runs in each guest (Debian
  Live has no DHCP server on this segment). The readback (B1) shows `socket/stream` and no `user` backend.
- **R2 · Prove it stays in the room.** While the room runs, `pktmon` (built into Windows 10, admin) counts frames with
  the room's MACs on the physical adapters: the expected number is zero. Plus, inside: `ping` between the seats works,
  `ping 1.1.1.1` and the router's address fail. The result goes into the run report. Admin is the Founder's step.
- **R3 · Three or more.** `-netdev dgram` multicast with `local.host=127.0.0.1`, **only if R2 proves** on this machine
  that multicast stays on loopback; otherwise a chain of point-to-point links, or the room stays at two.
- A fourth flavour costs one line and may come earlier if asked: `-netdev user,restrict=on` for "a network card that
  goes nowhere" (for programs that refuse to start offline).

**Files.** `contain-lib.ps1`, `contain.ps1`, README, selftest (command lines only), a manual `test\room-check.ps1`.
**START / catalog:** none (inside `CONTAIN.cmd`). **Risks:** multicast leaving through the LAN adapter (hence R2 before
R3); a local process could connect to the room's TCP port (loopback only, random port); RAM: two or three VMs at the
profile's 4 GB each will not fit on every host (the room uses 1–2 GB a seat and checks the host's free RAM first).

## 6. Proxmox on an old laptop — later, gated

**Fit.** It fits both plans, with one change to each:

- **Laptop rescue** planned laptop B as bare-metal Home Assistant OS, and Proxmox "with 8 GB RAM or more". Proxmox on B
  would run HAOS as a VM (official qcow2, 2 vCPU, 2–4 GB) **plus** a closed-room bridge (`vmbr1`, no port, no host IP)
  for practice VMs: the lesson's type 1 lab, at home.
- **GO OPENWRT** keeps its hard line: Claude never touches the real routers. A **test OpenWrt VM** (x86-64
  `ext4-combined-efi`, 256 MB) on `vmbr1` is a different thing: a router nobody depends on, where the P4 settings
  (LAN address, Wi-Fi off, the USB share, WoL relay) can be rehearsed before the user does them on the real box.
  OpenWrt 25.12's switch from `opkg` to `apk` would show up there first.

**Gates (all must be true).** (1) The laptop's CPU has VT-x / AMD-V and it is on in the BIOS. (2) At least 8 GB RAM
(≈2 GB Proxmox + 2–4 GB HAOS + 0.25 GB OpenWrt + 1 GB a client VM). (3) A wired Ethernet port to the home LAN: Proxmox
bridges do not work over Wi-Fi without NAT workarounds (Proxmox wiki, WLAN). (4) The data rescue of that laptop is
finished and checked (the rescue plan's own rule: wipe only after both images are checked). Answering (1)–(3) needs the
inventory in `C:\VRG-lan\laptops\<name>\inventory.txt` (Q4).

**Work packages (each one session, after the gates).**

- **P0 · Decide.** Read the two inventories, pick the laptop, record the decision in the laptop-rescue notes; if no
  laptop passes, the verdict becomes **drop** and laptop B stays bare HAOS.
- **P1 · Install pack.** A Hungarian step list for the user (download Proxmox VE ISO + checksum, Ventoy from the
  ServiceKit catalog, install, wired network, a fixed LAN address), the network plan (`vmbr0` on the LAN, `vmbr1`
  closed), and what Claude may do afterwards over SSH/API (read-only first). The user installs; Claude never holds the
  root password.
- **P2 · HAOS VM.** The `qm create` lines from the HA docs (q35, OVMF, pre-enrolled keys off, import-from), a backup job
  to the other laptop ("vrg-box"), and the measure-before / measure-after check of the storage.
- **P3 · Test OpenWrt VM on `vmbr1`** plus a tiny client VM in the same room; rehearse the GO OPENWRT P4 settings; write
  what was learnt into `docs/openwrt/PLAN.md` as "rehearsed on the VM".

**START / catalog.** After P2: the Proxmox web UI (`https://<laptop>:8006`) and Home Assistant as link entries (the
registry's `servers` block is for local ports; a LAN link needs a new kind of entry or a `vrg-open` link, Q4b), and
catalog entries for both under a home-lab parent. Laptop rescue already says to add both boxes to the registry.

**Risks.** Old laptop batteries and lids (a server that sleeps when closed: BIOS / logind settings in P1); one disk,
no redundancy (HA's own backups go to vrg-box); a forgotten lab VM is exactly the "forgotten machine" of §5, so the
sweep later gains a Proxmox section (`pvesh get /cluster/resources`, read-only token).

## 7. Teaching format — build the Kisokos part, ask for the rest

**K1 · Kisokos lesson card (build, small).** Two optional fields in the lesson card format
(`docs/kisokos/tankonyv.md` §1): `predict { q, a }` shown **before** `body`, the answer hidden until the learner
answers (the same hide/reveal the exercises already use), and `mistake { saw, meant, did }`, a typical trade mistake
told in the lesson's three steps. Files: `tankonyv.md` (the format), `Kisokos/kisokos.js` and the book/3D renderers
(show the two fields when present), the Tankönyv JSON files (add to two or three existing lessons as examples, e.g. a
predict on voltage drop, a mistake on RCD type), the Kisokos tests. Existing cards stay valid (both fields optional).
**START / catalog:** none.

**K2 · "Hiba a napból" in the Tower snapshot (trial, Q8 answered 2026-12-19).** *Decided: a trial in the Tower
snapshot only; the rest of this paragraph is the original question.* A three-line section *mit láttam / mit jelentett /
mit tettem* for real errors met during a session. Candidate homes: Clementine's ledger line, the night `PROGRESS.md`,
the Tower snapshot, GO MAIN's end-of-session routine. It is a house-rule change, so it waits for the Founder; if yes,
one place first (the Tower snapshot) and the others only if it proves useful.

---

## 8. Summary of registry and catalog changes

| WP | `launcher/vrg-menu.json` | `vrg-keys2.json` | `vrg-catalog.json` | Checks to run |
|---|---|---|---|---|
| L1, C1–C3, B1–B2, R1–R3 | none (inside `CONTAIN.cmd`) | none | none | `node Containment/test/check.js`, the selftest |
| S2 | one START entry (key per Q5) | one pin (`-PinKeys`) | one entry, `level: dev`, parent per Q5 | `check-start.js`, `check-catalog.js`, `build-hub.js` |
| P2 (after the gates) | link entries for Proxmox and HA (form per Q4b) | pins | two entries under a home-lab parent | the same three |
| K1, K2 | none | none | none | the Kisokos tests |

This research and plan change none of them; `check-start.js` and `check-catalog.js` were run after writing it.

## 9. Questions for the Founder — answered 2026-12-19

The Founder: "go with the recommended answers for all nine". The plan marked a recommendation only for Q1 and Q2; for
Q3–Q9 the coordinating session chose the cautious default that matches this plan's own verdicts. Relayed to this
session on 2026-12-19.

1. **Q1 · Inbox copies → (a) report only**, for the first version. C2/C3 list the copies; nothing deletes them.
2. **Q2 · RAM rule → keep it, say it out loud.** B1/B2 print the reason whenever the running RAM differs from the
   profile (e.g. the `agent` profile's 8192 MB becomes 8125 MB on a 16 GB host today, in silence).
3. **Q3 · Closed room → no task needs it now; stays "later", no `pktmon`.** §2 is unchanged and not scheduled.
4. **Q4 · Proxmox → stays "later".** No session reads `C:\VRG-lan\laptops`; the inventories wait until the Founder
   gives the numbers. (b) and the LAN-link form are deferred with it. §6 is unchanged and not scheduled.
5. **Q5 · The sweep's place → a dev item next to the server list in START**, catalog parent = the dev root that holds
   the servers. Not in the BACKUP menu. (S2.)
6. **Q6 · Sweep reach → this repo's worktrees only**, for now. (S1.)
7. **Q7 · Sweep in the routine → on demand only**; GO MAIN's routine is not changed. (S2 drops the optional line.)
8. **Q8 · Mistake of the day → yes, as a trial in the Tower snapshot only**; not a house rule elsewhere. K2 becomes:
   one optional section *Hiba a napból (mit láttam / mit jelentett / mit tettem)* in the Tower snapshot's form.
9. **Q9 · Order → as planned:** L1 → C1–C3 → B1–B2 → S1–S2 → K1, then K2 (the Tower trial).

### The original questions

1. **Q1 · Inbox copies.** Every dropped file stays as a copy in `Containment\exchange\inbox\<stamp>\`. After a watched
   run, should the kit (a) only report them (recommended for the first version), (b) offer to delete that run's copy
   with a yes/no, or (c) delete it automatically?
2. **Q2 · RAM rule.** The kit lowers a profile's RAM to half the host's and raises it to at least 2 GB, silently. Keep
   the rule and just say it out loud (recommended), or treat any difference as an error?
3. **Q3 · Closed room.** Is there a task that needs two or more throwaway machines talking only to each other (network
   behaviour of a suspicious program, a router practice)? If not, it stays "later". If yes: is running `pktmon` as
   admin once, for the leak test, acceptable?
4. **Q4 · Laptops for Proxmox.** (a) May a session read the two inventory files in `C:\VRG-lan\laptops\` (RAM, CPU,
   VT-x, Ethernet), or will you tell me the numbers? (b) If one passes, should laptop B become Proxmox (HAOS as a VM +
   a closed lab bridge) instead of bare HAOS? And how should a LAN address (not localhost) appear in START?
5. **Q5 · The sweep's key.** Where should the sweep live in START, and under which catalog parent? (A dev item next to
   the server list, or in BACKUP's menu, which is already about "what is where"?)
6. **Q6 · Sweep reach.** Only this repo's worktrees, or every work repo BACKUP knows about?
7. **Q7 · Sweep in the routine.** Add "run the sweep, read it" to GO MAIN's end-of-session routine, or keep it on
   demand?
8. **Q8 · Mistake of the day.** Make *mit láttam / mit jelentett / mit tettem* a standing section of session reports?
   If yes, where first (Tower snapshot, Clementine's ledger, night `PROGRESS.md`)?
9. **Q9 · Order.** Is L1 → C1–C3 → B1–B2 → S1–S2 → K1 the right order, or should the sweep (§5) come before the kit
   work?

## 10. Build status — 2026-12-19

Built on branch `claude/happy-swirles-122ebf`, one commit per package, in the order of Q9:

| WP | Commit | Note |
|---|---|---|
| (fix) | d5589786 | the Containment selftest made a folder with `<` `>` in its name and had never run on Windows |
| L1 | c5dbbd9f | README section, OLVASS line, console line; the VEZERLOMEZO.md caveat left out (a record table) |
| C1 | 98d49931 | `-Mode footprint [-Json]`, `vrg-containment-footprint` v1 |
| C2 | fdf547db | watched runs, `vrg-containment-run` v1 reports |
| C3 | 9c3dafbf | menu **M** |
| B1 | 1479f96b | QMP readback; tested against a fake QMP server only |
| B2 | 3f18c258 | `.wsb` read back; guest self-report `vrg-sandbox-self-report` v1, kept in the outbox, not a leftover |
| S1 | 51099100 | `tools/sweep.js`, `vrg-sweep` v1 |
| S2 | 2b395961 | no free top-level START key: **S on the O screen** (decision 2026-12-19, option A); act `s:O/S` registered in `Dashboard/build.js`; pin `servers S → SM` |
| K1 | 8e995ea7 | `predict` / `mistake`; examples on k01, k02, s04 |
| K2 | d97f20e5 | the trial section is described in `GO-TOWER.md` |

Not tried on a real machine: a Windows Sandbox or QEMU run end to end (the readback and the watch are tested with fakes
and dry runs). Still to run on `main` after the merge: `node tools/check-start.js`, `node tools/check-catalog.js`,
`node tools/build-hub.js`, `launcher\test\selftest.ps1`, `launcher\test\keys2-selftest.ps1`.
