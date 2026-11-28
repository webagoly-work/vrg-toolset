# USB "second stick" feature for the technician kit: research report

The ServiceKit already covers most of this, so the plan below builds on what is there. Quotes and claims about pages come from fetched pages, and every point I could not confirm from a source is marked **GUESS**. I changed no files.

## 0. What the repo already has

- **Ventoy and Rufus are in the catalogue.** Ventoy is fetched from the GitHub `ventoy-*-windows.zip` asset (`ServiceKit/core/catalog.json:1731-1752`). Rufus is pinned to the `p` (portable) build, with v3.22 as the old-Windows fallback (`ServiceKit/core/catalog.json:1693-1721`, URL at :1707). This fits Rufus 4.x requiring Windows 8 or later (**GUESS**, from memory).
- **Windows Sandbox launcher exists** (`ServiceKit/core/server.ps1:181-212`). It writes `state/servicekit.wsb` with:
  - vGPU, printer, audio and video off; networking set per call;
  - `tools` mapped read-only to `C:\Kit\tools`, `exchange` mapped read-write to `C:\Kit\exchange`;
  - a LogonCommand.
  - Issue: clipboard is hard-coded to `Enable` at :197, so a "no clipboard" profile is not possible yet.
  - Typo risk: the tag is written `<VGpu>`, while Microsoft's docs spell it `<vGPU>` (**GUESS** that the parser ignores case).
- **Sandbox capability check** (`server.ps1:148-155`): edition must not be Home, build ≥ 18305, and the firmware virtualisation flag comes from `Win32_Processor.VirtualizationFirmwareEnabled`. Enabling the feature uses `Enable-WindowsOptionalFeature … Containers-DisposableClientVM` (`build_commands.py:208`).
- **Sandboxie-Plus** is found under Program Files only (`server.ps1:131-138`), so it currently has to be installed.
- **No disk-selection guard exists in code.** `Get-Disk`, `Clear-Disk` and `Format-Volume` do not appear in `ServiceKit/core/*.ps1`. The only protection is text: "never pick the kit stick" (`build_sugo.py:433`) and the diskpart warning (`build_commands.py:98`).
- **`$KitRoot` is defined** (`kit.ps1:9`) and its drive root is resolved at `server.ps1:122`. That makes it the anchor for excluding the kit stick.

## 1. Making install sticks from PowerShell

### Ventoy: best fit, has a real CLI
- **Syntax** (since 1.0.86): `Ventoy2Disk.exe VTOYCLI /I|/U /Drive:X: | /PhyDrive:N [/GPT] [/NOSB] [/NOUSBCheck] [/R:MB] [/FS:NTFS|EXFAT|FAT32] [/NonDest]`.
  - MBR is the default; Secure Boot support is on by default, and `/NOSB` turns it off.
  - `/NOUSBCheck` lets it write to non-USB disks. The kit must never pass it.
- **Result reporting:** it writes `cli_log.txt`, `cli_percent.txt` and `cli_done.txt` (0 = success, 1 = failure). The page does not say whether admin is needed or where these files land (**GUESS**: admin is needed for raw disk access).
  - https://www.ventoy.net/en/doc_windows_cli.html
- **Secure Boot:** may fail on some firmware; the fix is enrolling the Ventoy key once per PC from the stick's EFI partition (MOK enrolment).
  - https://github.com/ventoy/Ventoy/issues/3536
- **Multi-ISO:** copy the ISOs onto the data partition, nothing else. The existing kit text already describes this (`build_sugo.py:426`).
- **Windows 11 bypass:** `VTOY_WIN11_BYPASS_CHECK` (TPM, Secure Boot, CPU, RAM) and `VTOY_WIN11_BYPASS_NRO` (local account) are on by default since 1.0.86. Turn them off with `"control":[{"VTOY_WIN11_BYPASS_CHECK":"0"}]` in `/ventoy/ventoy.json`.
  - https://www.ghacks.net/2022/12/25/ventoy-1-0-86-bypass-windows-11-hardware-and-online-account-requirement-enabled-by-default
  - https://www.neowin.net/news/rufus-alternative-ventoy-adds-bypass-for-windows-11-tpm-requirements-msa-internet/
- **Persistence:** a `persistence` array in `ventoy.json` with `image`, `backend` (one file or a list), `autosel` (0 = none) and `timeout`. Ubuntu uses the label `casper-rw`.
  - The image-making scripts (`CreatePersistentImg.sh`, `ExtendPersistentImg.sh`) are Linux-only. Ready-made `.dat` images are on the ventoy/backend GitHub releases, which suits a Windows-only kit.
  - If more than one backend is listed, a menu appears at boot (none / backend 1 / backend 2).
  - https://www.ventoy.net/en/plugin_persistence.html

### Rufus: no usable CLI
- The FAQ says command-line support is "very low priority". Portable mode is triggered by a `rufus.ini` next to the exe (the `p` build creates one) and still writes to the registry.
  - https://github.com/pbatard/rufus/wiki/FAQ
- The Windows 11 options are in the "Windows User Experience" dialog that appears after you press Start:
  - remove the 4 GB+ RAM, Secure Boot and TPM 2.0 requirement;
  - remove the online Microsoft account requirement;
  - set a local account name.
  - https://pureinfotech.com/create-windows-11-bootable-usb-unsupported-pc-rufus/
  - https://www.ghacks.net/?p=179372
- **Verdict:** Rufus stays a launched GUI tool, not a scripted step.

### Fido: Windows ISOs from Microsoft
- Parameters: `-Win`, `-Rel`, `-Ed`, `-Lang`, `-Arch`, `-GetUrl`; each takes `List` to show the choices.
- Needs Windows 8 or later; Windows 7 is not supported.
- Since 2023-05 only the latest release of each version can be downloaded; no LTSC.
- A third-party listing says it needs no admin rights.
  - https://github.com/pbatard/Fido
- `-GetUrl` returns the URL only, which lets the kit do the download itself with resume and a hash log.
- Media Creation Tool has no scriptable ISO-only mode that I could confirm (**GUESS**). Use Fido instead.

### Manual route: diskpart / Format-Volume and copy
- UEFI boot needs FAT32, which has a 4 GB file limit. Windows 11's `install.wim` is often bigger.
  - Fix A: `dism /Split-Image /ImageFile:...\install.wim /SWMFile:X:\sources\install.swm /FileSize:3800`. All `.swm` parts must sit in one folder, and a split set cannot be modified.
    - https://learn.microsoft.com/en-us/windows-hardware/manufacture/desktop/split-a-windows-image--wim--file-to-span-across-multiple-dvds
  - Fix B: export a single edition, which Dell reports brought it to 3.68 GB.
    - https://www.dell.com/support/kbdoc/en-au/000127789/
- **Partition style:**
  - GPT + FAT32 for UEFI machines.
  - MBR, active partition, NTFS or FAT32 for legacy BIOS.
  - For Windows 7, legacy BIOS/CSM is the safe target (**GUESS**, general knowledge: Win7 x64 on pure UEFI has graphics (GOP) problems, and its installer lacks USB3 and NVMe drivers).
- PowerShell sequence: `Clear-Disk -RemoveData`, `Initialize-Disk -PartitionStyle GPT|MBR`, `New-Partition -UseMaximumSize -AssignDriveLetter`, `Format-Volume -FileSystem FAT32`. Needs admin.
  - **GUESS:** `Format-Volume` refuses FAT32 above 32 GB in the GUI and in format.com. Verify on a real stick.
  - This route is only worth it for a single-ISO stick that must have no Ventoy layer, which some firmware dislikes.

### Windows 11 bypass: licensing and support caveats
- Microsoft's own page: the device is "not guaranteed to receive updates, including … security updates", a desktop watermark appears, and Microsoft does not recommend it.
  - https://support.microsoft.com/windows/0b2dc4a2-5933-4ad4-9c09-ef0a331518f1
- A press report quotes Microsoft saying damage from incompatibility is not covered by the manufacturer warranty.
  - https://www.tomsguide.com/computing/windows-operating-systems/microsoft-will-let-you-install-windows-11-on-unsupported-pcs-after-all-but-its-not-worth-the-trouble
- Bypassing does not break the licence by itself; activation still needs a valid licence (**GUESS**, not legal advice).
- **Client-facing rule:** off by default, and the client's sign-off is recorded in the job report.

### Windows 7 and 8.1 media
- Microsoft no longer offers public downloads.
  - https://learn.microsoft.com/en-us/answers/questions/1696638/why-is-the-page-to-download-windows-7-and-8-1-no-l
  - https://techcommunity.microsoft.com/discussions/windowsinsiderprogram/windows-8-1-iso-download-for-64-and-32-bit/4454650
- The kit should accept only a user-supplied ISO, checked against a known SHA-256 the user records. Never fetch these from third-party sites.

## 2. Ubuntu

- **Getting the ISO:** download `SHA256SUMS` and `SHA256SUMS.gpg` from releases.ubuntu.com. Check the signature with `gpg --keyid-format long --verify SHA256SUMS.gpg SHA256SUMS` (key `843938DF228D22F7B3742BC0D94AA3F0EFE21092`), then hash the ISO.
  - https://ubuntu.com/tutorials/how-to-verify-ubuntu
  - https://documentation.ubuntu.com/security/software-integrity/image-verification/
- **Windows-side hashing:** `Get-FileHash -Algorithm SHA256`. A GPG check needs portable gpg (Gpg4win/GnuPG). Without it, the kit should say "hash only, signature not checked" (**GUESS** on the packaging).
- **Frozen vs persistent:**
  - Frozen: a Ventoy entry with no persistence. Every boot is clean and nothing is written.
  - Persistent: a `casper-rw` `.dat` backend through Ventoy. Offer both via `autosel` = 0 and a backend menu.
  - Rufus also has a persistent-partition slider for single-ISO sticks (**GUESS**: it is in the Rufus UI, not checked against docs).

## 3. Disposable environments on another Windows PC

| Option | Admin needed | BIOS virtualisation | Home edition | Notes |
|---|---|---|---|---|
| **QEMU, TCG (no acceleration)** | No (**GUESS**: once extracted with 7-Zip, it runs from the stick) | No | Yes | Slow, but the only truly no-admin, no-install VM |
| **QEMU + WHPX** | Yes, once, to enable the HypervisorPlatform feature | Yes | **GUESS** yes | `DISM /online /Enable-Feature /FeatureName:HypervisorPlatform /All`, then `qemu-system-x86_64 -accel whpx …`; tested from Win10 2004; on Win10 use `-M q35,pic=off` + UEFI ([qemu.org](https://www.qemu.org/docs/master/system/whpx.html)) |
| **Portable-VirtualBox** | Yes, every run (installs VBoxDRV, VBoxUSBMon, VBoxNetFlt, then removes them) | Yes | Yes | Not really portable ([ReadMe](https://www.github.com/vboxme/Portable-VirtualBox/blob/master/ReadMe.txt), [HowToGeek](https://www.howtogeek.com/188142/use-portable-virtualbox-to-take-virtual-machines-with-you-everywhere/)) |
| **VMware Player/Workstation** | Yes, needs installing | Yes | Yes | **GUESS**: no portable mode |
| **Windows Sandbox (.wsb)** | Yes, once, to enable the feature (+ reboot) | Yes | **No** (Pro / Enterprise / Education only) | Default memory cap 4 GB, `MemoryInMB` minimum 2048; one instance at a time; host folder must exist; `ReadOnly` true/false; LogonCommand runs after folders are mapped; networking on by default; Clipboard, Printer, Audio, Video, vGPU and ProtectedClient each Enable/Disable/Default ([config](https://learn.microsoft.com/en-us/windows/security/application-security/application-isolation/windows-sandbox/windows-sandbox-configure-using-wsb-file), [overview](https://learn.microsoft.com/en-us/windows/security/application-security/application-isolation/windows-sandbox/windows-sandbox-overview)). Win11 24H2 `wsb.exe` CLI: **GUESS**, not checked |
| **Hyper-V** | Yes | Yes | No | Heavy for a visiting PC; **GUESS** not worth it |
| **WSL2 `wsl --import <name> <dir> <tar> --version 2`** | Yes, if WSL is not installed yet (`wsl --install`) | Yes (Virtual Machine Platform) | Yes | Install folder can be on the stick (**GUESS**: works, but registers the distro on the host, so it is not disposable; needs `wsl --unregister` afterwards) ([MS](https://learn.microsoft.com/windows/wsl/use-custom-distro)) |
| **Sandboxie-Plus portable** | Yes, to start its driver; the `PortableStart`/`PortableStop` ini keys control the prompts | No | Yes | Isolates programs, not a VM; works on Win7–11 ([PortableApps forum](https://portableapps.com/node/62326), [Wilders](https://www.wilderssecurity.com/goto/post?id=3062375); community sources) |

**Summary:**
- No admin and no virtualisation: QEMU TCG only.
- Home edition: QEMU (+WHPX), VirtualBox or WSL2. Windows Sandbox is not available.
- Pro: Windows Sandbox is the best fit.

## 4. "Frozen container" designs

- **QEMU:** read-only base `base.qcow2` on the stick. Each session creates `qemu-img create -f qcow2 -F qcow2 -b <absolute base> %TEMP%\s.qcow2` and deletes it on exit, or runs with `-snapshot` (**GUESS**: writes go to a temporary file that is thrown away).
  - Use the absolute backing path and `-F`, as libvirt recommends.
  - https://libvirt.org/kbase/backing_chains.html
- **Ventoy live Linux:** no persistence, so every boot is frozen.
- **Windows Sandbox:** the clean state comes from the OS itself. Customisation comes only from read-only mapped `tools` plus a LogonCommand installer script. Apps cannot be "preinstalled"; they are installed at logon every time.
- **One profile spec, three outputs.** A profile file named `{ "format": "vrg-safe-profile", "version": 1 }` (the repo's file-format rule) with fields:
  - `net`: off / nat / host-only
  - `clipboard`: off / in-only / both (WSB is Enable/Disable only; QEMU, **GUESS**: off by having no spice/vdagent)
  - `shares`: list of {path, ro}
  - `memMB`, `cpus`
  - `apps`: names from the kit catalogue to install at logon
  - `gpu`, `audio`, `printer`, `persist`: none / session-folder

  The kit renders this to a `.wsb` (extending `server.ps1:193-206`), to QEMU arguments, or to a Ventoy `ventoy.json` entry.
- **Suggested templates:**

  | Template | Network | Clipboard | Shares | Memory | Apps / other |
  |---|---|---|---|---|---|
  | **Offline-safe** | off | off | tools read-only only | — | — |
  | **Browse** | on | off | none | — | a portable browser; ProtectedClient on |
  | **Malware triage** | off | off | sample folder read-only | 4096 MB | vGPU off; analysis tools from tools read-only; plus the existing warning to use a separate machine (`build_sugo.py:460`) |
  | **Client data** | off | off | client folder read-only | — | exchange read-write for results only; no printer |
  | **Dev shell** | on | both | exchange read-write | 8 GB | git/node/python; or WSL import |

## 5. Choosing the right disk

Steps, in PowerShell, with admin:

1. **Find the kit's own disk:** `(Get-Partition -DriveLetter ($KitRoot[0]) | Get-Disk).Number`. Exclude it.
2. **Exclude any disk with** `IsBoot`, `IsSystem` or `IsOffline`, or with `BusType -ne 'USB'`. Optionally allow SD as well.
   - **GUESS:** some USB-attached SSD enclosures report `BusType` as `USB` too. Show their size prominently.
3. **Refuse** disks larger than a cap (for example 256 GB) unless overridden, and disks that hold BitLocker volumes.
4. **Detect the newly inserted stick:** take a list of disks before and after "insert the stick now". Offer only the disk that appeared.
5. **Confirmation screen:** model, serial, size, partitions and volume labels. The user types the last 4 characters of the serial or the size, and the kit re-reads the disk by `UniqueId` just before writing.
6. **Write a dry-run log**, then act:
   - Ventoy: `/PhyDrive:N` only, never `/NOUSBCheck`; read `cli_done.txt` afterwards.
   - Manual route: `Clear-Disk -Number N -RemoveData`.
7. **Afterwards**, check the result (Ventoy partition and label, file hashes) and write a job report.
8. **Never call `diskpart clean`** from a free-typed number.

## Recommended architecture

1. **Usb Builder (`tasks.ps1`, needs admin):** the disk guard (section 5), then Ventoy CLI install (GPT + Secure Boot by default), then ISO acquisition, then a `ventoy.json` write.
   - ISO sources: Fido `-GetUrl` for Windows 10/11; Ubuntu with SHA256SUMS and GPG; Win7/8.1 from a user-supplied ISO plus a recorded hash.
   - The Win11 bypass keys are written explicitly, default `"0"`.
   - The manual FAT32 + DISM-split route is a fallback for a single-ISO stick.
2. **Rufus** stays a GUI launch, using the portable build already in the catalogue.
3. **"Frozen container" stick:** a Ventoy stick plus a `vm/` folder holding:
   - portable QEMU, `base.qcow2` (read-only attribute set), and throwaway overlays in host `%TEMP%`;
   - `profiles/*.json`;
   - a launcher that picks the backend: WSB if Pro and the feature is present, else QEMU+WHPX if the feature is present, else QEMU TCG. It shows why it chose each step down.
4. **Make clipboard and the exchange folder per-profile** in `Start-WindowsSandbox` (`server.ps1:197,203`).

## Decisions for the user

- **D1** Ventoy as the default (multi-ISO, CLI) vs Rufus-style one ISO per stick.
- **D2** GPT/UEFI only, or also an MBR/legacy option (needed for Windows 7).
- **D3** Secure Boot support on (`/NOSB` never) and whether to explain key enrolment on site.
- **D4** Windows 11 bypass: never / per job with client sign-off / always. Also the local-account (NRO) bypass.
- **D5** Windows 7/8.1: support with a user-supplied ISO and hash, or drop.
- **D6** Download ISOs at job time (Fido/Ubuntu) or keep a verified ISO cache on the kit, which costs stick space.
- **D7** Bundle portable GnuPG for real signature checks, or accept hash-only.
- **D8** Ubuntu: frozen only, persistent only, or both via a boot menu; persistence size.
- **D9** Container backend order (WSB → WHPX → TCG), and whether to ask the host owner before turning on a Windows feature (admin plus reboot). That is a system change on the client's PC.
- **D10** Which templates ship first, and whether clipboard is allowed in any of them.
- **D11** Where QEMU base images come from (built by you, which Linux) and their size budget on the stick.
- **D12** Disk-guard strictness: USB only? size cap? type-the-serial vs type-the-size? override allowed at all?
- **D13** Whether WSL import (which leaves a registered distro on the host) is allowed on client machines.
- **D14** Sandboxie-Plus: keep the installed-only check (`server.ps1:131-138`) or support portable mode with its admin-driver start.