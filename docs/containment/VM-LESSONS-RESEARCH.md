# VM lessons: research notes (Phase 1)

*2026-12-19. A side session's research for the plan in [`VM-LESSONS-PLAN.md`](VM-LESSONS-PLAN.md). Research only:
nothing here is built.*

**Source lesson:** Purple File Lab, *"My New Computer Weighs 12 KB: Hypervisors & Virtual Networks | Purple Team Day 7"*,
<https://www.youtube.com/watch?v=6X6szPvVGEQ>, read through the transcript at
<https://youtubetotranscript.com/transcript?v=6X6szPvVGEQ> (fetched 2026-12-19). The lesson, in short:

- A VirtualBox VM with no disk is only its settings file plus a backup copy of it, 12 KB on disk. "A virtual machine
  uses real space" once it gets a disk, so an admin checks free space first.
- Type 1 hypervisors run on the hardware (the author's lab server runs Proxmox); type 2 run on top of an OS
  (VirtualBox on the laptop). Type 1 is for always-on work, type 2 for quick throwaway tests.
- Three network modes: **NAT** ("can call out, nobody can call in", the safe default), **internal network** ("a closed
  room with its own switch", only machines with the same network name are inside), **bridged** (a real member of the
  home LAN). On Proxmox the closed room is a bridge with no physical port and no host IP.
- A snapshot is an undo button, not a backup: it sits on the same disk as the VM.
- Delete a VM *with its files*, then prove nothing is left: the list is empty, the folder is gone, the free space
  equals the number written down before.
- Forgotten VMs waste space, "but worse, they are forgotten machines that nobody patches".
- Purple side: some malware checks whether it runs in a VM and acts normal if so (MITRE ATT&CK *Virtualization/Sandbox
  Evasion*); VM escape is rare but real. "Isolation is a layer, not a guarantee."
- Format: "predict first" before each step, and a report section "mistake of the day": *what I saw, what it meant,
  what I did*.
- The two closing rules: **measure before and after**, and **do not trust silence, read the settings back**.

**Where things were looked up.** The VRG Stack (MCP `stack_search`: containment, ServiceKit sandbox, backup offsite,
laptop rescue, openwrt, kisokos; the CLI form could not build here because it looks for `H:`), then the files named
below. The web facts were checked against the vendors' own documentation where one exists.

---

## 1. Containment cleanup proof ("measure before and after")

**What the code does now** (`Containment/core/contain-lib.ps1`):

- `Start-SandboxMode` writes `runtime\sessions\sandbox-<profile>.wsb` and starts `WindowsSandbox.exe` with
  `Start-Process` **without waiting** (line ~251). The PowerShell process ends right after the launch, so nothing can
  measure after teardown today.
- `Start-StickMode` starts QEMU with `-PassThru`, waits 3 s to catch an instant failure, and returns. It also does not
  wait for the end of the run.
- `New-SessionInbox` copies every handed-over file into `exchange\inbox\<yyyyMMdd-HHmmss>\` (line ~176). **Nothing ever
  removes these copies.** Each quarantine run leaves a copy of the suspicious file on the host, outside the VM, for
  good. This is the most concrete "left behind" finding of this research.
- The outbox (`exchange\outbox`) also only grows; by design its content came from the untrusted machine.
- The Vezérlőmező's `agent` launches (`Vezerlomezo/lib/contain.js`) stage `exchange\inbox\<ticket>-agent\` with a
  `work.tar` of up to `MAX_TAR` bytes, and an outbox per ticket. Its `results()` lists only the newest 12 outboxes; it
  deletes the inbox only when the tar is too big.
- `Get-FolderSizeMB` already exists (used for the stick's 480 MB inbox limit), so the measuring helper is half there.
- Windows Sandbox itself is meant to leave nothing: Microsoft's documentation says closing it deletes all sandbox
  content ([Microsoft Learn, Windows Sandbox configuration](https://learn.microsoft.com/en-us/windows/security/application-security/application-isolation/windows-sandbox/windows-sandbox-configure-using-wsb-file)).
  Whether that's true on this machine is the thing to measure, not to assume.
- QEMU with the Debian Live ISO runs from RAM; a bring-your-own disk runs with `snapshot=on`, so the image is not
  written. Again: measurable (the image's size and hash before and after).

**The gap.** No run records free space or folder sizes, nobody waits for the end of a run, and the inbox copies pile
up unnoticed.

**What can be measured, cheaply, without admin:**

| What | How (PowerShell 5.1) | Why |
|---|---|---|
| Free space of the kit's drive and of `C:` | `Get-PSDrive` / `[IO.DriveInfo]` | the lesson's number |
| Size and file count of `exchange\inbox`, `exchange\outbox`, `runtime\sessions` | `Get-FolderSizeMB` (exists) + a count | what the kit itself leaves |
| A BYO disk image: size, last write time, SHA-256 | `Get-FileHash` | proves `snapshot=on` left it unchanged |
| Sandbox / QEMU processes still alive | `Test-SandboxRunning` (exists); QEMU by its `-name VRG-Containment-*` | a run that never ended |

The free-space number on a busy host moves for other reasons (browser caches, Windows Update, the pagefile), so the
report must show the difference **and** the kit's own folders separately; "free space equal ±N MB" is a hint, the
folder list is the proof.

## 2. A third network mode: the closed room

**What the code does now.** Each profile has one switch, `network: true|false`. SANDBOX writes
`<Networking>Enable|Disable</Networking>`; STICK writes `-nic user,model=virtio-net-pci` or `-nic none`
(`Get-QemuArgs`, line ~299). The README already warns that with `browse` the guest reaches the local network
(router, NAS) as well as the internet, in both modes.

**Windows Sandbox: no closed room is possible.**

- The `.wsb` `Networking` element takes only `Enable`, `Disable` or `Default`; enabled means "a virtual switch on the
  host" (the Hyper-V default switch), and Microsoft notes that this "can expose untrusted applications to the internal
  network" ([Microsoft Learn](https://learn.microsoft.com/en-us/windows/security/application-security/application-isolation/windows-sandbox/windows-sandbox-configure-using-wsb-file)).
  There is no setting for an internal-only switch.
- Only one sandbox can run at a time: "Windows Sandbox currently doesn't allow multiple instances to run
  simultaneously" ([Microsoft Learn, Windows Sandbox](https://learn.microsoft.com/en-us/windows/security/application-security/application-isolation/windows-sandbox)).
  Two machines in one room cannot both be Sandboxes.
- Windows 11 24H2 adds a `wsb.exe` command line (`start`, `list`, `exec`, `share`, `stop`, `connect`, `ip`)
  ([Microsoft Learn, Windows Sandbox CLI](https://learn.microsoft.com/en-us/windows/security/application-security/application-isolation/windows-sandbox/windows-sandbox-cli)).
  It does not add network modes. This PC runs Windows 10 19045, so it has no `wsb.exe` anyway.

**QEMU: a closed room without admin rights is possible**, with the socket-type backends, which carry Ethernet frames
between QEMU processes and never touch the host's IP stack or a TAP adapter:

- `-netdev socket,listen=127.0.0.1:<port>` on one VM and `-netdev socket,connect=127.0.0.1:<port>` on the other: a
  point-to-point cable between **two** VMs over a TCP socket on loopback
  ([QEMU invocation](https://www.qemu.org/docs/master/system/invocation.html)).
- `-netdev socket,mcast=<group>:<port>[,localaddr=<addr>]`: "effectively making a bus for every QEMU with same
  multicast address", so three or more VMs share one segment
  ([QEMU manual](https://www.qemu.org/docs/master/system/qemu-manpage.html)). The same manual says several QEMUs "can be
  running on different hosts and share same bus". **That is the risk:** multicast leaves through a real network
  adapter unless bound to loopback (`localaddr=127.0.0.1`), and multicast on the Windows loopback is not documented to
  work. It must be measured (packet capture on the physical adapter during a run), not assumed.
- Since QEMU 7.2 the newer `-netdev stream` and `-netdev dgram` backends do the same jobs (TCP stream; UDP multicast
  or unicast) ([QEMU manual](https://www.qemu.org/docs/master/system/qemu-manpage.html);
  [notes on QEMU 7.2](https://john-millikin.com/improved-unix-socket-networking-in-qemu-7.2)). The kit's QEMU build is
  far newer than 7.2, so either form works; `stream` is the forward-looking one.
- `-netdev user,restrict=on`: "the guest will be isolated, i.e. it will not be able to contact the host and no guest IP
  packets will be routed over the host to the outside"
  ([QEMU manual](https://www.qemu.org/docs/master/system/qemu-manpage.html);
  [QEMU wiki, Networking](https://wiki.qemu.org/Documentation/Networking)). It gives **one** guest a DHCP address and a
  network interface that goes nowhere. Two `restrict=on` guests do **not** see each other (each slirp is private), so
  on its own it is not a closed room. It is useful as a fourth flavour: a guest that *believes* it is online (some
  programs refuse to start without a network) but reaches nothing.
- Slirp (`-nic user`) cannot filter by destination, so the existing `browse` profile cannot be limited to "internet
  but not the LAN" in QEMU's user mode. That stays a documented limit.

**Design consequence.** A closed room is a *mode* (start N stick VMs wired together), not a profile: the profile file
is capped at four (`Containment/test/check.js` line 58: the menu numbers both modes 1..8) and a profile describes one
machine. The room's machines need addresses: with no slirp there is no DHCP, so the guests need static IPs or one of
them runs a DHCP server. Debian Live can be given an address by hand; a small boot parameter or a script on the inbox
drive can do it automatically.

## 3. Read settings back ("do not trust silence")

**What the code does now.** Both modes print what they *asked for* (`Note ('network ... memory ...')`) and SANDBOX
writes the `.wsb` to `runtime\sessions`. Nothing reads anything back from the running machine. `Get-SandboxMemoryMB`
also silently lowers the RAM to half the host's (and raises it to at least 2048 MB), so what runs can already differ
from `profiles.json` today without being said.

**QEMU can be asked.** QMP, QEMU's JSON control protocol, on a loopback port (`-qmp tcp:127.0.0.1:<port>,server=on,wait=off`):

- `query-memory-size-summary` returns `base-memory` in bytes, "size of 'base' memory specified with command line option
  -m" ([QMP reference](https://qemu-project.gitlab.io/qemu/interop/qemu-qmp-ref.html)).
- `query-cpus-fast` returns one entry per virtual CPU, so its length is the CPU count (same reference).
- `query-rx-filter` lists the NICs; `-nic none` gives an empty list or an error. HMP `info network` (through QMP's
  `human-monitor-command`) prints the backend of each NIC (`user`, `socket`, none)
  ([QEMU wiki, Networking: "info network and info usernet"](https://wiki.qemu.org/Documentation/Networking)).
- The accelerator can be read with `query-kvm` (KVM only) or HMP `info accel`/`info status`; on Windows the honest
  readback is "WHPX or TCG", which the README already treats as the speed question.

A QMP port on `127.0.0.1` is reachable by any local process while the VM runs; it should be random, closed after
the check (`-qmp` stays, but the kit disconnects), or replaced by a named pipe where the Windows build supports it.

**Windows Sandbox can barely be asked from outside.** No API reports the running sandbox's memory or network. Two
honest readbacks exist:

1. **From inside the guest:** the `LogonCommand` can write the guest's own view (`systeminfo`, `ipconfig /all`,
   processor count) into the outbox; the host compares that with the request. Profiles without an outbox cannot do this.
2. **On 24H2:** `wsb list --raw` (is it running) and `wsb ip --id <id>` (has it an address = networking on). Not on this
   PC (Windows 10).

The `.wsb` written to disk can always be re-parsed and compared with the profile: cheap, but it only proves what was
asked, not what runs.

## 4. The limits, written down

**What the code says now.** README "Mi lép át a határon": the outbox came from the suspicious machine, do not run it;
`browse` reaches the LAN; "A virtuális gép erős határ, de nem tökéletes". Nothing says that a *clean* run proves
nothing.

**The facts:**

- MITRE ATT&CK **T1497 Virtualization/Sandbox Evasion**, three sub-techniques: **T1497.001 System Checks**,
  **T1497.002 User Activity Based Checks**, **T1497.003 Time Based Checks**. "If the adversary detects a VME, they may
  alter their malware to disengage from the victim or conceal the core functions of the implant"; methods include
  sleep timers "to avoid operating within a temporary sandbox"
  ([MITRE ATT&CK T1497](https://attack.mitre.org/techniques/T1497/); the same text at
  [CISA](https://www.cisa.gov/eviction-strategies-tool/info-attack/T1497)).
- Both of our machines are easy to recognise: Windows Sandbox always logs in as `WDAGUtilityAccount` (the kit's own
  `LogonCommand` uses that path), and QEMU shows QEMU/virtio devices. A short session (the user closes it after a
  minute) is exactly what time-based checks wait out.
- **VM escape is real but rare.** Example: **VENOM, CVE-2015-3456**, a buffer overflow in QEMU's emulated floppy
  controller that could let a guest "execute arbitrary code on the host with the privileges of the host's QEMU
  process", exploitable even with no floppy configured ([CVE record](https://www.cve.org/CVERecord?id=CVE-2015-3456);
  [Red Hat](https://access.redhat.com/kb/1444903); VirtualBox before 4.3.28 was affected too, per
  [Oracle](https://www.oracle.com/security-alerts/cve-2015-3456.html)). The defence is the boring one: keep the
  hypervisor updated (the kit's menu **F** re-downloads QEMU; Windows Update patches Sandbox).
- What this means for a user: a Containment run is a way to *open* a file without risking the host, not a test that
  the file is safe. "Nothing happened" can mean "the file is harmless" or "the file noticed the VM".

## 5. Forgotten-machine sweep

**What exists to read from** (all read-only):

- Worktrees: `git worktree list --porcelain`; `Vezerlomezo/lib/worklines.js` already parses it. The repo CLAUDE.md
  itself names one stale worktree (`.claude\worktrees\cloudflare-ecosystem`, branch merged 2026-10-30).
- Servers: `launcher\vrg-servers.ps1 -Do status` prints one line per registry server, up or down (it only probes the
  port with a 250 ms TCP connect).
- Containment: `Test-SandboxRunning`; QEMU processes named `VRG-Containment-*`; the inbox / outbox / sessions folders of
  item 1.
- Dev Night: `devnight.ps1 list` (GO TOWER).

**The gap.** No one place lists what is still around. "Old Containment VMs" in the strict sense don't persist (both
modes are throwaway), but their *leftovers* do (item 1), and a QEMU started from a stick and forgotten keeps running.

## 6. Proxmox (type 1) on an old laptop

**The plan it would join.** Laptop rescue (agent memory, 2026-12-06): two Windows 8 laptops are imaged, then wiped;
laptop A becomes Ubuntu Server "vrg-box" (LAN backup + Docker), laptop B **Home Assistant OS** (smart-home test bench).
The memory already lists Proxmox as an option "with 8 GB RAM or more". GO OPENWRT: the real routers (TL-WR1043ND at
home, Cudy TR1200 on the road) are flashed by the user only; Claude never touches a real router.

**Facts:**

- Proxmox VE needs a 64-bit x86 CPU **with Intel VT or AMD-V** (and a motherboard that enables it) for KVM; the
  evaluation minimum is 1 GB RAM plus the guests', recommended 2 GB for the OS and services plus the guests'
  ([Proxmox VE System Requirements](https://pve.proxmox.com/wiki/System_Requirements);
  [FAQ: 64-bit only](https://pve.proxmox.com//pve-docs/chapter-pve-faq.html)).
- **Wi-Fi is a poor fit:** "Avoid using WLAN if possible ... Wi-Fi adapters can only be used as Linux bridge interface
  through workarounds, as most Access Points (APs) will reject frames that have a source address that didn't
  authenticate with the AP" ([Proxmox wiki, WLAN](https://pve.proxmox.com/wiki/WLAN)). A laptop on Wi-Fi would need
  NAT on the host; a wired port is the sane setup.
- Home Assistant OS on Proxmox: import the official `haos_ova-<ver>.qcow2` (no ISO), q35, OVMF/UEFI with
  pre-enrolled keys **off**, at least **2 GB RAM and 2 vCPUs**
  ([home-assistant.io, Other systems](https://www.home-assistant.io/installation/alternative); a 2026 walk-through:
  [Self-Hosting HQ](https://selfhostinghq.com/home-assistant/home-assistant-on-proxmox/)). A Zigbee/Z-Wave stick is
  passed through by USB ID.
- OpenWrt as a VM: the official x86-64 `ext4-combined-efi` image, about 120 MiB unpacked, runs in 256 MB RAM with a LAN
  bridge that has **no physical port** (the lesson's closed room) ([OpenWrt wiki, x86](https://openwrt.org/docs/guide-user/installation/openwrt_x86);
  a 2026 walk-through with OpenWrt 25.12: [ComputingForGeeks](https://computingforgeeks.com/install-and-configure-openwrt-vm-on-proxmox-ve)).
  OpenWrt 25.12 replaced `opkg` with `apk`, which matters for GO OPENWRT's package notes too.
- Rough budget: Proxmox ~2 GB + HAOS 2 GB (4 GB recommended) + OpenWrt 0.25 GB + a test client VM 0.5–1 GB ≈ **5–7 GB**.

**Unknown here:** the laptops' RAM, CPU and whether VT-x is in the CPU and turned on in the BIOS. The inventories sit
in `C:\VRG-lan\laptops\<name>\inventory.txt`; reading them was blocked in this session, so the Founder or a session
with that permission has to answer. Win 8-era laptops commonly have 4 GB and VT-x switched off in the BIOS.

## 7. The teaching format

**What exists.** The Kisokos Tankönyv lesson card (`docs/kisokos/tankonyv.md` §1): `goals[]`, `body[]`, `formulas[]`,
a worked `example`, `exercises[] { q, a }` (answers hidden until opened), `safety[]`, `links[]`, `prereq[]`, terms in
HU/EN/DE. There is no "predict first" step before the explanation and no field for a typical mistake. Session reports
have no fixed "problems I hit" section (Clementine's ledger line, night `PROGRESS.md`, Tower snapshots each have their
own form).

**The lesson's two devices:**

- **Predict first:** a question before the explanation, the answer shown after the learner commits. It's an exercise
  moved to the front; the card format can take it as one optional field.
- **Mistake of the day:** *what I saw / what it meant / what I did*. The author's instructor asked for real problems
  (here: a case-sensitive command name), "the most useful part of a report for the next person". It fits both a lesson
  card (a typical trade mistake, e.g. a wrong RCD type) and a session report (an error met during the work).
