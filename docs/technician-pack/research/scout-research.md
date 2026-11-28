# Scout → Core → Pack: research for a technician bootstrap kit

## Scope and principle

**The kit operates only legitimately and transparently.** Scout detects and reports each blocker: ExecutionPolicy, AppLocker/WDAC, Constrained Language Mode (CLM), ASR, SmartScreen, Smart App Control, S mode. It never works around any of them. There is no obfuscation, no `-ExecutionPolicy Bypass` against a policy someone set, no MOTW stripping on a file the user did not knowingly bring, and no elevation without the UAC prompt. When something is blocked, Scout says what blocked it and stops cleanly, leaving the decision to the user or their IT.

## Repo context

- **Name collision.** `docs/hub/02_BUSINESS-TOPOLOGY.md:129` already has "◇ Scout — site survey" (phone capture of photos, measurements and room list). Line 51 lists "Lobby and Scout" as v2 slots, and line 243 runs "Lobby/Scout ─► Workflow Kit". The PC bootstrap needs a different name or a scope decision. Suggested names (GUESS): "Felderítő-PC" or "Scout/PC".
- **Existing patterns to reuse**, as CLAUDE.md describes them:
  - `launcher/vrg-launch.cmd` uses Windows Terminal and falls back to the plain console when WT is missing, when `WT_SESSION` is set, or with `--console`. That is the same ladder the Core's terminal opener needs.
  - Windows PowerShell 5.1 misreads accents in a BOM-less script, so `vrg-ui.ps1` stays ASCII.
  - `.cmd` files must use CRLF.
  - Batch traps: never `goto` out of a `for (...)` block; echo values via `!delayed!` inside blocks; `timeout /t` fails with redirected stdin (use `ping`).
  - New file formats open with `{format, version}`.
  - `Console/` (the field console PWA) is a natural home for the Pack/profile viewer (GUESS).

## 1. Which first-stage format survives the most machines

| Format | Survives | Blocked or broken by | Verdict |
|---|---|---|---|
| `.cmd` batch | Every Windows from XP to 11, x64 and ARM64. Runs from FAT32 USB with no MOTW. | S mode (cmd blocked), WDAC script/UMCI policies, Smart App Control (it also judges scripts), SRP/AppLocker script rules. | **Best stage 0.** Use it as a thin launcher. |
| PowerShell 5.1 | Built into Win10/11. Win7 needs WMF 5.1. | ExecutionPolicy (only for `-File`; it is not a security boundary), CLM under AppLocker/WDAC, S mode. | Stage 1 workhorse. |
| PowerShell 2.0 | Win7 stock only. | Removed from Win11 24H2 from Aug 2025 and Server 2025 from Sep 2025 (MS KB5065506). Cannot do TLS 1.2 on an old .NET, which is why Chocolatey's web install needs v3+. | Detect only, never target. |
| PowerShell 7 (pwsh) | Rarely preinstalled. | Not present by default. | Optional upgrade path. |
| HTA (mshta) | Old machines. | Any WDAC UMCI policy blocks mshta entirely, even in audit mode. It is on MS recommended block rules, and CISA CM0005 advises blocking it. | Avoid. |
| VBS/JScript (WSH) | Win7–11. | VBScript became an on-by-default Feature on Demand in 24H2, will be off by default around 2027, then removed. ASR rule d3e037e1 blocks JS/VBS launching downloaded content. ASR 5beb7efe blocks obfuscated scripts. | Avoid. |
| Small native exe (Go/Rust/C, 2–5 MB, unsigned) | No PowerShell dependency, survives broken PowerShell and WMI. | SmartScreen if it carries MOTW. Smart App Control in enforcement mode blocks unsigned code. AppLocker/WDAC exe rules. Needs separate x64 and ARM64 builds (x64 runs under Prism emulation). | Optional rung, signed only. |
| .NET 4.x exe | .NET 4.8 is in Win10/11. | Same as the native exe. | Optional, small. |
| cmd+ps1 polyglot | Works in one file. | Fragile; `Read-Host`/`pause` break in the findstr variant. | **Use the "cmd launcher + separate .ps1 next to it" pattern instead of a polyglot.** |

Sources: [MS PS2 removal](https://support.microsoft.com/help/5065506), [VBScript timeline](https://techcommunity.microsoft.com/blog/Windows-ITPro-blog/vbscript-deprecation-timelines-and-next-steps/4148301), [WDAC script enforcement](https://learn.microsoft.com/en-us/windows/security/threat-protection/windows-defender-application-control/design/script-enforcement), [CISA CM0005](https://www.cisa.gov/eviction-strategies-tool/info-countermeasures/CM0005), [ASR reference](https://learn.microsoft.com/en-us/defender-endpoint/attack-surface-reduction-rules-reference), [Smart App Control](https://learn.microsoft.com/windows/apps/develop/smart-app-control/overview), [SAC FAQ](https://support.microsoft.com/windows/smart-app-control-faq-285ea03d-fa88-4d56-882e-6698afdb7003), [Old New Thing on wrapping](https://devblogs.microsoft.com/oldnewthing/20170804-00/?p=96765), [polyglot](https://learn.microsoft.com/en-us/archive/blogs/jaybaz_ms/powershell-polyglot), [polyglot limits](https://kiwix.lema.org/stackoverflow.com_en_all_2023-11/a/2611394), [Chocolatey install](https://chocolatey.org/install), [S mode](https://windowsreport.com/windows-11-s-mode/), [ARM emulation](https://learn.microsoft.com/windows/arm/apps-on-arm-x86-emulation).

### How to detect each blocker (read-only checks, report only)

- **ExecutionPolicy:** `Get-ExecutionPolicy -List`. Record a GPO-set MachinePolicy or UserPolicy and respect it. If the policy is user-chosen, a per-process `-ExecutionPolicy RemoteSigned` for the kit's own visible script is a documented, non-security setting. GUESS on how to word this in the UI: ask the user and log it.
- **CLM:** `$ExecutionContext.SessionState.LanguageMode` returns `FullLanguage` or `ConstrainedLanguage`. In NoLanguage or Restricted sessions, reading it throws, which is itself the signal. CLM means AppLocker or WDAC is enforced: report "managed device, application control active" and stop the PowerShell path. ([about_language_modes](https://learn.microsoft.com/powershell/module/microsoft.powershell.core/about/about_language_modes), [PS team blog](https://devblogs.microsoft.com/powershell/powershell-constrained-language-mode/))
- **AppLocker:** `Get-AppLockerPolicy -Effective` (works without admin), or check whether `HKLM\SOFTWARE\Policies\Microsoft\Windows\SrpV2` exists.
- **SRP:** `HKLM\SOFTWARE\Policies\Microsoft\Windows\Safer\CodeIdentifiers`.
- **WDAC:** `Get-CimInstance -Namespace root\Microsoft\Windows\DeviceGuard -ClassName Win32_DeviceGuard` (fields `CodeIntegrityPolicyEnforcementStatus` and `UsermodeCodeIntegrityPolicyEnforcementStatus`). GUESS on the exact field names.
- **Smart App Control:** `HKLM\SYSTEM\CurrentControlSet\Control\CI\Policy\VerifiedAndReputablePolicyState` (0 = off, 1 = enforce, 2 = evaluation). GUESS, verify before use.
- **ASR rules:** `(Get-MpPreference).AttackSurfaceReductionRules_Ids` and `_Actions`. May need admin, and Tamper Protection may hide the values. GUESS.
- **MOTW:** `Get-Item -Stream Zone.Identifier` on the Scout's own files. FAT32 and exFAT drives carry no alternate data streams, so a USB copy has no MOTW. A web download does. If MOTW is present, tell the user to verify the source and only then run `Unblock-File`. Never unblock silently. ([textslashplain on MOTW](https://textslashplain.com/2016/04/04/downloads-and-the-mark-of-the-web/), [MOTW on USB and shares](https://univik.com/blog/mark-of-the-web-network-share-onedrive-usb.html))
- **S mode:** cmd itself will not run, so a stage-0 `.cmd` fails and nothing can report it. Ship a plain `README-HU.txt` / HTML on the USB that tells the user how to recognise this. The registry check `HKLM\SYSTEM\CurrentControlSet\Control\CI\Policy\SkuPolicyRequired=1` (GUESS) only helps once the user has left S mode.
- **ARM64:** `%PROCESSOR_ARCHITECTURE%` together with `%PROCESSOR_ARCHITEW6432%`, plus `Win32_Processor.Architecture` (12 = ARM64). Under emulation, `PROCESSOR_ARCHITECTURE` may report the emulated architecture. Inference from the MS docs, GUESS.
- **Proxy:** `netsh winhttp show proxy`, the HKCU Internet Settings `ProxyEnable`/`ProxyServer`/`AutoConfigURL`, and `[System.Net.WebRequest]::GetSystemWebProxy()`. Use the default credentials, as Chocolatey's downloader does.
- **No internet:** the NCSI probe `http://www.msftconnecttest.com/connecttest.txt` must return exactly "Microsoft Connect Test". A different body means a captive portal. Also run the DNS probe `dns.msftncsi.com` and a TLS test against the kit's own host. ([NCSI FAQ](https://learn.microsoft.com/en-us/windows-server/networking/ncsi/ncsi-frequently-asked-questions))
- **Broken WMI:** wrap `Get-CimInstance` in try/catch with a timeout (run it as a job, kill after about 10 s), then fall back to the registry and env vars. `winmgmt /verifyrepository` needs admin; report its result only.
- **Broken PowerShell:** `.cmd` runs `powershell -NoProfile -Command "exit 7"` and checks `%errorlevel%`. If that fails, take the cmd-only rung.
- **TLS:** on PS 5.1, set `[Net.ServicePointManager]::SecurityProtocol` to include `Tls12` (3072), the same as the Chocolatey script.

## 2. Fingerprint sources, each with fallbacks

| Field | Primary | Fallback 1 | Fallback 2 |
|---|---|---|---|
| Model / vendor | `Win32_ComputerSystem` (Manufacturer, Model, TotalPhysicalMemory, PartOfDomain, HypervisorPresent) | `HKLM\HARDWARE\DESCRIPTION\System\BIOS` (SystemManufacturer, SystemProductName, BIOSVersion) | `systeminfo /fo csv` |
| BIOS / serial | `Win32_BIOS` | the same BIOS registry key | n/a |
| OS / build / edition | `Win32_OperatingSystem` | `HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion` (ProductName, EditionID Core/Professional, DisplayVersion, CurrentBuild, UBR, InstallationType) | `ver`, `systeminfo` |
| CPU / arch | `Win32_Processor` | `HKLM\HARDWARE\DESCRIPTION\System\CentralProcessor\0` | env `PROCESSOR_*` |
| Disks | `Win32_DiskDrive`, `Get-PhysicalDisk` (MediaType SSD/HDD), `Win32_LogicalDisk` free space | `fsutil volume diskfree C:` (admin on older builds, GUESS) | `dir C:\` last line |
| GPU | `Win32_VideoController` | `HKLM\SYSTEM\CurrentControlSet\Control\Class\{4d36e968-…}` | `dxdiag /t` (slow) |
| PowerShell version | `$PSVersionTable` | `HKLM\SOFTWARE\Microsoft\PowerShell\3\PowerShellEngine` | n/a |
| .NET | `HKLM\SOFTWARE\Microsoft\NET Framework Setup\NDP\v4\Full` Release (≥528040 means 4.8) | n/a | n/a |
| Firmware | `$env:firmware_type` (UEFI/Legacy, set in Win8+, GUESS reliable) | `Confirm-SecureBootUEFI`: True/False on UEFI, "Cmdlet not supported on this platform" on BIOS; needs admin | `bcdedit` path shows `winload.efi` (admin). `PEFirmwareType` is WinPE/Setup only (1 = BIOS, 2 = UEFI). |
| TPM | `Get-Tpm` (admin) | `root\cimv2\Security\MicrosoftTpm` Win32_Tpm (admin) | `tpmtool getdeviceinformation` |
| Virtualization | `Win32_ComputerSystem.HypervisorPresent`, Model contains "Virtual"/"VMware" | `systeminfo` Hyper-V section | n/a |
| Language | `Get-Culture`, `Get-WinSystemLocale` | `HKCU\Control Panel\International` LocaleName | `chcp` |
| Admin | `([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole('Administrators')` | cmd: `net session >nul 2>&1` | `whoami /groups` contains S-1-16-12288 |
| Domain / managed | PartOfDomain, `dsregcmd /status` (AzureAdJoined, MDM) | n/a | n/a |
| Network | NCSI probe, `Test-NetConnection host -Port 443` (5.1 only) | `[Net.Sockets.TcpClient]` connect with timeout | `ping`, `nslookup` |

Rules for the fingerprint itself:
- **WMIC must never be used.** It was removed from supported Win11 in the Aug 2026 preview (24H2/25H2) and is no longer available as a Feature on Demand. WMI itself is unaffected. ([MS KB5067470](https://support.microsoft.com/en-us/kb/5067470))
- Every probe gets a timeout, a try/catch and a `source` tag in the profile: `"model": {"v": "...", "src": "cim|reg|sysinfo|none"}`.
- Admin-only probes run only after the user agrees to elevate. Otherwise they are recorded as `"needsAdmin"`.

Other sources: [Confirm-SecureBootUEFI](https://learn.microsoft.com/en-us/powershell/module/secureboot/confirm-securebootuefi), [BIOS vs UEFI](https://learn.microsoft.com/en-us/windows-hardware/manufacture/desktop/boot-to-uefi-mode-or-legacy-bios-mode).

## 3. Hand-off formats

### The profile

`scout-profile.json` (`{"format": "vrg-scout-profile", "version": 1, ...}`, per the CLAUDE.md rule) plus a human `scout-profile.md` / `.html`. Both go into `<USB>\scout\out\<HOST>-<stamp>\`, or `%TEMP%` if the stick is read-only.

**Privacy:** the serial, user name and host name are optional and hashed by default. GUESS, a design choice, but it matches the client-code rule (`02_BUSINESS-TOPOLOGY.md:126`).

### QR code

- A single QR at version 40-L holds 2953 bytes binary, 2331 at M ([Thonky capacities](https://www.thonky.com/qr-code-tutorial/character-capacities)). Practical phone-scan limit from a screen: about 1 KB at M. GUESS.
- **Put a compact summary in the QR, not the whole profile.** Use short keys and deflate+base45/base64, or a `vrgs1:` URI. Split anything bigger into numbered multi-QR frames.
- Offline generation: Nayuki's qrcodegen is MIT and ports to JS, C# and Python ([Debian source](https://sources.debian.org/src/qr-code-generator/1.8.0-1.2/python/qrcodegen.py)). Its JS build can be vendored into a single HTML page that the PS script opens via `Start-Process report.html`.
- A pure PowerShell encoder is possible but long. The simplest route is to embed the JS lib and render it in the HTML report. Vendor pinned to a tag, per `vendor-manifest.json` rules.

### Choosing the second stage (rules engine)

The rules live in a declarative `rules.json`: an ordered list of `{when: {...predicates on profile fields...}, pick: "pack-id", why: "..."}`. The first match wins, and the result always includes `why` so the selection is transparent.

Example predicates: `os.build>=22000`, `ps.lang=="FullLanguage"`, `net.internet==true`, `arch=="ARM64"`, `admin==false`, `policy.appcontrol==true`. The final rule is a catch-all "offline-minimal" pack.

Runs the same in PS 5.1 (`ConvertFrom-Json`, available from v3) and in the Core's HTML/JS.

## 4. How comparable tools stay resilient

- **Ninite:** a tiny custom stub. At run time it fetches per-app instructions from Ninite, downloads the vendor's official installer, checks its signature or hash before running, and writes a per-app result report (`/silent <report>`). Lesson: the stub stays dumb, the server holds the knowledge, every artefact is verified, and failures are reported per item. ([how Ninite works](https://ninite.com/help/how-ninite-works/), [silent mode](https://ninite.com/help/features/silent.html))
- **Chocolatey bootstrap:** `install.ps1` raises TLS (1.2, then 1.1, then 1.0, warning on failure), honours an explicit proxy, then the system proxy, then credentials, and offers a download-then-run alternative and an internal-repository alternative. Needs PS v3+. ([chocolatey.org/install](https://chocolatey.org/install))
- **Scoop:** needs PS 5.1+ and **FullLanguage**, refuses to run without the right ExecutionPolicy (it checks and stops instead of bypassing), and runs non-admin by default (admin only via `-RunAsAdmin`). This is the model for "detect, explain, stop". ([ScoopInstaller/Install](https://github.com/ScoopInstaller/Install))
- **Sysinternals Live:** `\\live.sysinternals.com\tools\<tool>` over WebDAV needs the WebClient service, which is often stopped and needs admin or GPO to start; `https://live.sysinternals.com/<tool>.exe` works directly. Lesson: always keep an HTTPS path alongside the UNC path. Binaries are MS-signed. ([MS docs](https://learn.microsoft.com/en-us/sysinternals/), [WebClient note](https://buttondown.com/behind-the-powershell-pipeline/archive/managing-sysinternals-with-powershell))
- **WinUtil:** `irm christitus.com/win | iex` pulls a compiled single-file `winutil.ps1` (built from a modular repo by `Compile.ps1`, the same modular-source / single-file-dist pattern as the Planner). It has pinned release URLs and a dev channel. The documented risk is that you execute whatever the server returns. ([getting started](https://winutil.christitus.com/userguide/getting-started/), [ghacks](https://www.ghacks.net/2024/08/12/windows-utility-winutil-is-a-one-stop-shop-to-customize-windows/))
- **`irm | iex` lessons for the kit:**
  - Always offer download → show hash → run as the alternative.
  - Pin to release tags.
  - Publish a SHA-256 next to each stage and have the Scout verify the Core against a hash embedded in the Scout.
  - `iex` from the web fails under CLM, which is correct behaviour.
- **Get-WindowsAutopilotInfo:** `Install-Script` from PSGallery (needs internet, NuGet provider, admin, Win10 1703+, not WinPE). It writes a local CSV, or uploads with `-Online` after an explicit Graph consent. Lesson: local-file output first, upload only on explicit consent. ([MS add-devices](https://learn.microsoft.com/en-us/autopilot/add-devices))
- **Hiren's BootCD PE / Medicat (Ventoy):** a WinPE boot is the floor when the installed OS will not cooperate (boot-time USB, BIOS + UEFI). Medicat is huge and possibly discontinued; Hiren's PE is x64 only. Lesson: the kit's last rung is "boot the tech's own PE stick". Out of Scout scope. ([Computerworld](https://www.computerworld.com/article/3626363/build-the-ultimate-bootable-windows-repair-drive.html), [MajorGeeks HBCD PE](https://www.majorgeeks.com/files/details/hirens_bootcd_pe.html), [Medicat](https://blog.desdelinux.net/en/medicat-usb/))

## 5. Core: the always-available shell (self-contained, offline)

### Contents

- **`core.ps1`**, ASCII, CRLF, PS 5.1 compatible, with no module dependencies. In CLM only a reduced set works: no Add-Type and no .NET method calls on arbitrary types. Simplest rule: if CLM, show the read-only HTML report and the links only.
- **`core.html`**, a single-file app in the style of the existing tools: the profile viewer, QR, link registry, snippets. Opens from `file://`, so no localStorage (the CLAUDE.md note).
- **`links.json`** link registry: MS Settings URIs (`ms-settings:windowsupdate` and similar), `.msc` and `.cpl` files (devmgmt.msc, ncpa.cpl, appwiz.cpl), Sysinternals Live HTTPS, vendor driver pages keyed by Manufacturer, and the VRG pages.
- **`snippets.json`**: `{id, title_hu, title_en, shell: "cmd|ps", needsAdmin, cmd, risk: "read|change"}`. Read-only snippets run on click; change snippets show the command and ask for confirmation. This follows the HU/EN text standard: Hungarian first, English below.

### Terminal openers

Every elevation goes through the normal UAC prompt; the kit never automates it.

- `Start-Process cmd -Verb RunAs`
- `Start-Process powershell -Verb RunAs -ArgumentList '-NoExit','-NoProfile'`
- `Start-Process pwsh -Verb RunAs` if `Get-Command pwsh` finds it
- Windows Terminal: `Start-Process wt.exe -Verb RunAs`. `wt.exe` is an app execution alias under `%LOCALAPPDATA%\Microsoft\WindowsApps`, and elevating the alias can fail (GUESS). Resolve the real path with `Get-AppxPackage Microsoft.WindowsTerminal` (InstallLocation) or fall back to `powershell`, the same fallback the existing `vrg-launch.cmd` uses.
- cmd-only fallback: `powershell -c "Start-Process cmd -Verb RunAs"`. If PowerShell is dead, `runas` (needs a password, so not usable by the kit) or right-click guidance text.
- Pre-UAC detection: `Get-ItemProperty HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System` EnableLUA / ConsentPromptBehaviorUser. Standard users get a credential prompt, which is the user's to answer.

### Offline watcher (for later smart suggestions)

Read-only, opt-in, writes to the kit's out folder.

- **Event Log:** `Get-WinEvent -FilterHashtable @{LogName='System','Application'; Level=1,2; StartTime=(Get-Date).AddDays(-7)}`, plus `Microsoft-Windows-PowerShell/Operational` (4103/4104 if script-block logging is on; may need admin), plus `Microsoft-Windows-AppLocker/*` and `CodeIntegrity/Operational` (3076/3077 = blocked by WDAC). This tells the tech *why* something was blocked without trying to defeat it.
- **Transcript:** the Core's own sessions run `Start-Transcript -Path <out>\transcript-<stamp>.txt`. Never enable a system-wide transcription policy.
- **`$Error`:** on Core exit, dump `$Error | Select Exception, InvocationInfo, CategoryInfo` to JSON.
- **Exit codes:** every Core-run command goes through a wrapper that records `{cmd, start, ms, exit: $LASTEXITCODE, stderrTail}` to `runs.jsonl`.
- **Matching:** an offline `errors.json` maps patterns (HRESULT, event IDs, `0x80070005`, "is not digitally signed", "ConstrainedLanguage") to a Hungarian explanation, a suggested snippet and a link. A later LLM pass can read `runs.jsonl` (GUESS: future step).

## Recommended architecture

```
STAGE 0  scout.cmd  (CRLF, ASCII, <10 KB, no network, no admin)
  - writes out\<host>-<stamp>\ ; checks cmd-level facts (ver, arch env, net session, chcp, free space via dir)
  - probes: powershell -NoProfile -Command "exit 7"  -> PS alive?
  - if PS alive -> powershell -NoProfile -File scout.ps1   (no Bypass if MachinePolicy/UserPolicy set; report instead)
  - else -> cmd-only profile (scout-profile.txt) + open README.html, stop
STAGE 1  scout.ps1  (PS 5.1/3.0 compatible, ASCII, ~30-60 KB)
  - language mode, policies (EP/AppLocker/WDAC/SAC/ASR/MOTW), fingerprint table with fallbacks + timeouts
  - net: proxy, NCSI, kit-host TLS
  - writes scout-profile.json {format, version} + .md + report.html (QR)
  - evaluates rules.json -> chosen Pack + reasons
CORE     core.ps1 + core.html + links/snippets/errors.json (on USB, offline, ~1-2 MB)
  - terminal openers (RunAs via UAC), snippets, watcher, transcript, runs.jsonl
PACK     per-profile bundle (drivers list, Sysinternals set, VRG tools, Win10 vs Win11, ARM64 builds)
  - source order: USB \packs\  -> LAN share -> HTTPS kit host (pinned tag, SHA-256 checked against Core's manifest)
  - never iex from web; download -> verify hash/signature -> show -> run on confirm
```

### Failure ladder (each rung writes what failed and why, then drops down)

- **L0 Full:** PS FullLanguage, internet, admin granted. Full fingerprint, Pack from the network, all tools.
- **L1 No admin:** non-admin fingerprint. Admin fields marked `needsAdmin`, with an offered UAC elevation the user may decline. User-scope Pack only.
- **L2 No internet / proxy refuses:** Pack from USB `\packs\` or LAN. The report notes the proxy or captive-portal finding.
- **L3 Broken WMI/CIM:** registry, env and systeminfo sources. Profile fields tagged `src: reg`.
- **L4 ExecutionPolicy set by GPO / MOTW present:** do not override. Report "policy X set by Y", show the commands the user or IT can choose to run, and fall back to L6.
- **L5 CLM / AppLocker / WDAC / Smart App Control enforce / ASR blocking:** managed or locked device. Read-only HTML report, links, and "contact IT" text with the detected policy names and event IDs. No execution attempts.
- **L6 PowerShell dead or absent:** `scout.cmd` cmd-only facts plus `README.html`, then exit.
- **L7 cmd blocked (S mode, WDAC script rules):** nothing runs. A printed or `README.txt` checklist on the stick (recognise S mode, the switch-out is the user's own permanent decision) and the boot-media option (the tech's WinPE/Hiren's stick, with the owner's permission).
- **L8 OS will not boot:** out of scope; boot-media toolkit.

**Optional native-exe rung:** a signed Go/Rust `scout.exe` (x64 + ARM64) replaces L6 if a code-signing certificate is ever bought. Unsigned, it hits SmartScreen (with MOTW) and Smart App Control, so it is not worth shipping unsigned (GUESS: cost/benefit).

### Open decisions for the user (GUESS: proposals)

- The name clash with the site-survey Scout.
- Where Packs are hosted: a private repo release, or Cloudflare given the existing ring.
- The hashing and privacy policy for serials and host names.
- Whether the Core HTML lives in `Console/`.

No files were created or edited.