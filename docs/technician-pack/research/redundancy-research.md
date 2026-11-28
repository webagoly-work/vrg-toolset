# Portable technician kit: source ladder, transports, mirrors, reversibility and manifest (research report)

Read-only run. Nothing was edited or created. The only repo files I read were `ServiceKit/core/kit.ps1` (lines 95–184), plus grep hits in `ServiceKit/core/playbook.ps1` and `ServiceKit/core/build_commands.py`, to tie the findings to the kit that already exists. Items marked GUESS are my inference and were not verified.

---

## 0. What the kit already does (repo facts)

- `ServiceKit/core/kit.ps1:3`: the rules keep the code PS2-compatible (no ConvertTo/From-Json, no `[ordered]`, no `Invoke-WebRequest`).
- `kit.ps1:104-109` `Set-KitTls`: numeric `3072 -bor 768 -bor 192`, falling back to 3072 alone. TLS 1.3 (12288) is not attempted. That is fine for PS5.1 / .NET 4.x.
- `kit.ps1:111-116`: curl is looked up at `%SystemRoot%\System32\curl.exe`.
- `kit.ps1:136-178` `Invoke-KitDownload` tries three transports in order: `HttpWebRequest` stream to `.part`, then `curl.exe -sSL`, then `bitsadmin /transfer ... /priority foreground`.
  - **Gap 1:** curl runs without `--fail` (`kit.ps1:169`). On a 404 or 5xx it writes the error body and exits 0. Only the HTML sniff at `kit.ps1:180-184` catches that. Add `-f --retry 3 --retry-delay 2 -C -`.
  - **Gap 2:** the bitsadmin path counts as success when `Test-Path $tmp` is true (`kit.ps1:176`). It never checks the exit code or the size. GUESS: a failed or cancelled job can leave a partial file behind.
  - **Gap 3:** no hash is checked against a manifest. `kit.ps1:358-371` records SHA-256 on first use (trust on first use), not against a hash known in advance.
- `playbook.ps1:829-846` `Get-Winget`: looks up `winget.exe`, falls back to a `WindowsApps` scan, and skips on missing winget with "needs Windows 10 1809+".
- `build_commands.py:116-117`: hashes with `Get-FileHash`, and with `certutil -hashfile ... SHA256` on old Windows.

---

## 1. Source ladder: options and how each fails

| Source | Works on | Failure modes | Cite |
|---|---|---|---|
| **Vendor direct URL** | All, if TLS and roots are OK | URL drift ("latest" redirects, versioned names). HTML landing or mirror-picker pages instead of the binary. Geo or captcha walls. Win7 TLS/root failures (§2). | — |
| **GitHub Releases** | All with TLS 1.2 | The API allows **60 req/h unauthenticated**, counted per IP ([docs](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api)). Since 2025-05 GitHub also tightened unauthenticated limits on raw.githubusercontent.com and HTTPS clones ([changelog](https://github.blog/changelog/2025-05-08-updated-rate-limits-for-unauthenticated-requests/)); release-asset downloads are not mentioned there. **Mitigation:** avoid the API. Use `https://github.com/<o>/<r>/releases/download/<tag>/<asset>` with a pinned tag (GUESS: this redirect to the asset CDN is not counted against the REST API quota). Use `/releases/latest/download/<asset>` only when the asset name has no version in it. | |
| **winget** | Win10 **1809 (17763)+**, Win11, **Server 2025** ([MS Learn](https://learn.microsoft.com/en-us/windows/package-manager/winget/)) | Not available on Win7/8.1. It is part of App Installer, which the Store delivers. Not present until the user's first logon has registered it; the fix is `Add-AppxPackage -RegisterByFamilyName -MainPackage Microsoft.DesktopAppInstaller_8wekyb3d8bbwe`. LTSC, IoT, Sandbox and Server 2019/2022 have no Store: you need the GitHub `.msixbundle` plus the **VCLibs and UI.Xaml dependencies**, or the install "fails without any error" ([IoT doc](https://learn.microsoft.com/en-us/windows/iot/iot-enterprise/deployment/install-winget-windows-iot)). `Repair-WinGetPackageManager` (the Microsoft.WinGet.Client module from PSGallery) bootstraps it. The `msstore` source needs the Store and sign-in, and its agreements have to be accepted. | |
| **`winget download`** | Same as winget | Downloads the installer, its dependencies and (for Store apps) a license. For Store packages the license needs **Entra ID with Global, User or License Administrator**; `--skip-license` avoids that. Useful options: `-d`, `-a x64/arm64`, `--installer-type`, `--scope`, `--skip-dependencies`, `--accept-*-agreements` ([doc](https://learn.microsoft.com/en-us/windows/package-manager/winget/download)). **Best use: at build time, to pre-fetch mirror content and harvest the manifest's InstallerSha256.** | |
| **Chocolatey community** | Choco 2.x needs **.NET 4.8**; with lower .NET, pin choco 1.x ([ludus #63](https://gitlab.com/badsectorlabs/ludus/-/issues/63)) | Rate limits per IP: chocolatey.nupkg about 5/min, other packages about 20/min, with a **1-hour block** each time (HTTP 429 or Cloudflare 1015). Above about **100 installs per hour on average** counts as abuse and leads to a **block that does not expire** on its own. "Organizational use of the community repository is not recommended"; internalize instead ([Chocolatey disclaimer](https://docs.chocolatey.org/en-us/community-repository/community-packages-disclaimer/)). Many packages download from the vendor URL at install time, so the vendor's failure modes still apply. | |
| **Scoop** | PS **5.1+** (Win7/8 need WMF 5.1, which needs .NET 4.5+) ([Quick-Start](https://github.com/ScoopInstaller/Scoop/wiki/Quick-Start), [MS](https://learn.microsoft.com/en-us/previous-versions/powershell/scripting/windows-powershell/install/windows-powershell-system-requirements)) | No admin by default; the installer refuses admin unless given `-RunAsAdmin`. Needs `FullLanguage` mode, so it breaks under AppLocker or WDAC Constrained Language. Execution policy must be RemoteSigned or Bypass. Options: `-ScoopDir`, `-ScoopGlobalDir`, `-Proxy`, `-NoProxy` ([Install](https://github.com/ScoopInstaller/Install)). Buckets come from GitHub, so the GitHub limits above apply. Manifests are portable, with `persist` dirs. The cleanest reversibility of all the sources (`scoop uninstall -p`). | |
| **Ninite** | — | The free tier is home use only, always installs the latest version, needs the network, and has no offline installer. Offline/frozen installers and silent mode are **Pro** features ([Ninite Pro](https://ninite.com/pro), [offline](https://ninite.com/help/features/offline.html)). A business technician kit would not meet the free tier's licence terms. **Do not use it as a rung.** | |
| **archive.org** | All, TLS 1.2 | Good as a "permanent" mirror of exact bytes. Uploads can get **503 SlowDown**; check with `?check_limit=1` first. `x-archive-size-hint` is meant for large items. Bucket (item) deletion is not allowed ([IAS3](https://archive.org/developers/ias3.html)). Up to 250k files per item, but more than 10k degrades the item ([help](https://help.archive.org/help/uploading-troubleshooting/)). No per-file cap was found (GUESS: practically tens of GB). Downloads are slow and variable. Items can be taken down on a rights complaint ([rights](https://help.archive.org/help/rights/)). | |
| **Wayback** (`web.archive.org/web/<ts>id_/<url>`) | All | Only works if the binary was captured. The `id_` suffix gives the raw bytes (GUESS from common use). Large binaries are often missing. Use only as rung D for old versions. | |
| **SourceForge** | All | `/projects/<p>/files/<path>/download` redirects to a mirror and sometimes serves an HTML interstitial; the HTML sniff at `kit.ps1:180` is essential. Upload cap is about **476.8 MB per file** through the web form; projects should stay under about 30 GB ([ticket](https://sourceforge.net/p/forge/site-support/26948/), [docs](https://sourceforge.net/p/forge/documentation/Files/)). | |
| **Microsoft Store** | Win10/11 non-LTSC | No CLI without winget. Offline needs Entra (above). Treat it as the source for MSIX-only apps only. | |

---

## 2. Download transports in PowerShell

| Transport | Available | Notes |
|---|---|---|
| `System.Net.WebClient` / `HttpWebRequest` | PS2+ / .NET 2+ | Most portable. Needs `[Net.ServicePointManager]::SecurityProtocol = 3072`. On Win7 the enum value 3072 only exists if .NET 4.5+ is installed (GUESS: on .NET 3.5 the cast throws; the `catch` at `kit.ps1:107` would return false). Uses the WinINET/IE system proxy by default (`[Net.WebRequest]::DefaultWebProxy`); set `.Proxy.Credentials = [Net.CredentialCache]::DefaultNetworkCredentials` for authenticating proxies. |
| `Invoke-WebRequest` | PS3+ | Very slow on 5.1 unless `$ProgressPreference='SilentlyContinue'` ([meziantou](https://meziantou.net/improve-powershell-performance-by-disabling-progress-bars.htm)). On 5.1 it needs `-UseBasicParsing` when IE has never been run or is absent (Server Core, IE removed). No resume. The kit already bans it, which is correct. |
| `curl.exe` | Win10 **1803+**, all Win11 ([MS devblog](https://devblogs.microsoft.com/commandline/tar-and-curl-come-to-windows/), [curl.se](https://curl.se/windows/microsoft.html)) | Uses Schannel and the Windows root store. Recommended flags: `-fL --retry 3 -C - -o`, plus `--ssl-no-revoke` when CRL/OCSP is blocked (a common corporate-proxy failure). Also ships `tar.exe` for .zip/.tar extraction. A portable `curl.exe` can be bundled for Win7/8.1 (GUESS: the official curl-for-Windows build still runs on Win7 x64). |
| BITS (`Start-BitsTransfer`) | Win7+ (PS module) | Resumable, survives reboot, honours proxy. **Needs an interactive logon.** It fails or suspends under services, `RunAs`, SYSTEM scheduled tasks and remote sessions (remoting support only since 1607) ([BITS users](https://learn.microsoft.com/en-us/windows/win32/bits/users-and-network-connections), [PS BITS](https://learn.microsoft.com/en-us/windows/win32/bits/using-windows-powershell-to-create-bits-transfer-jobs)). Some hosts do not support HTTP Range or HEAD, which breaks BITS. |
| `bitsadmin` | Deprecated but present | Same constraints as BITS. "May stop working in the future" ([wiert](https://wiert.me/2024/10/09/downloading-a-file-from-the-windows-console-without-first-installing-a-command-line-tool/)). |
| `certutil -urlcache -split -f` | All | Last resort. Defender and EDRs flag it as a LOLBin (GUESS, well known), and it reportedly needs elevation ([wiert](https://wiert.me/2024/10/09/downloading-a-file-from-the-windows-console-without-first-installing-a-command-line-tool/)). Use only with an explicit opt-in. |

**Win7-specific prerequisites:**
- SP1, then **KB3140245** (adds TLS 1.1/1.2 to WinHTTP), then the registry value `DisabledByDefault=0` under the SCHANNEL Client subkeys ([KB3140245](https://support.microsoft.com/en-us/help/3140245)).
- .NET 4.5+ with `SchUseStrongCrypto=1` (HKLM\SOFTWARE\[Wow6432Node\]Microsoft\.NETFramework\v4.0.30319). This avoids the per-session 3072 setting.
- PS2 can still use 3072 numerically if .NET 4.5+ is installed.

**Root certificates on Win7:** machines that get no Windows Update root refresh chain Let's Encrypt to the expired DST Root CA X3. Fix by importing `isrgrootx1.der` from letsencrypt.org into LocalMachine\Root. Alternatively, `certutil -generateSSTFromWU roots.sst` on a good PC, then import ([LE community](https://community.letsencrypt.org/t/fixing-windows-installs-that-dont-receive-updates-to-their-trusted-roots/161162)). **Kit suggestion:** carry ISRG X1, X2 and the DigiCert/USERTrust/GTS roots as `.cer` files; import only with consent and record the import in the undo journal.

**Proxy detection:** use `netsh winhttp show proxy` (WinHTTP, which BITS and winget use), `[Net.WebRequest]::GetSystemWebProxy().GetProxy($uri)` (WinINET per user), and the `HTTP(S)_PROXY` environment variables (curl, Scoop). Use the same proxy across rungs; winget has `--proxy`.

**Recommended transport order:**
1. HttpWebRequest stream with TLS 3072, the system proxy, a `.part` file and Range resume.
2. `curl.exe -fL -C - --retry 3` (system copy or bundled copy).
3. `Start-BitsTransfer` (interactive session only).
4. bitsadmin.
5. certutil, opt-in only.

After every rung: check the size, sniff for HTML, and verify the SHA-256 before renaming `.part` to the final name.

---

## 3. Free "permanent" hosting for your own mirrors

| Host | Limits | Fit / caveats |
|---|---|---|
| **GitHub Releases** | Each file **< 2 GiB** (an exact 2 GiB file is rejected). Up to 1000 assets per release. No total-size or bandwidth cap ([about releases](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases), [#61733](https://github.com/orgs/community/discussions/61733)) | The best primary mirror. The Acceptable Use Policy allows throttling of "significantly excessive" use and bans "undue burden … through automated means" ([AUP](https://docs.github.com/en/site-policy/acceptable-use-policies/github-acceptable-use-policies)). A public repo of third-party binaries can draw DMCA takedowns. A private repo needs a token in the kit (avoid that). |
| **archive.org** | See §1. Free, no account needed to download | Mission-aligned for freeware preservation. The uploader carries the rights risk, and items are removed on complaint ([rights](https://help.archive.org/help/rights/)). Slow; use as rung C/D. |
| **Cloudflare R2** | **10 GB-month free (Standard class), egress free**. Class A/B operations: 1M / 10M per month in the 2021 launch terms, not confirmed on the current page ([pricing](https://developers.cloudflare.com/r2/pricing)) | A public `r2.dev` URL or a custom domain works. Needs a card on file (GUESS). The cheapest fast CDN rung if the mirror is ≤ 10 GB. |
| **Backblaze B2** | **First 10 GB free**; free egress up to **3× average stored data per month**, then $0.01/GB ([pricing](https://www.backblaze.com/cloud-storage/pricing)) | Fine as an R2 alternative. Pair it with the Cloudflare Bandwidth Alliance (GUESS that it still exists). |
| **Codeberg** | Quota of about **1.5 GiB** for LFS, packages and releases together. Asset cap was 100 MB in 2021 ([blog](https://blog.codeberg.org/more-power-for-you-what-a-storage-quota-will-bring.html), [#499](https://codeberg.org/codeberg/community/issues/499)) | **Not suitable.** It is meant for free/libre projects only, and proprietary freeware is out of scope. |
| **SourceForge** | About 476.8 MB per file through the web form; about 30 GB per project as a soft limit | Only for open-source projects you own. Not a mirror for third-party proprietary tools. |
| **Hugging Face datasets** | Free public storage is "best effort" (up to about 5 TB for "impactful" work). Private storage 100 GB. Per-file cap stated variously as 50 GB, 200 GB or 500 GB depending on the doc version ([storage limits](https://huggingface.co/docs/hub/storage-limits)) | Works technically (`/resolve/main/<file>`), but mirroring Windows binaries is off-mission for an ML hub. Takedown risk. GUESS: poor fit. |
| **Google Drive / OneDrive** | Drive shows a virus-scan interstitial above about 25 MB, which needs a `confirm=` token or the `drive.usercontent.google.com …&confirm=t` form. The method breaks over time ([examples](https://community.latenode.com/t/how-to-bypass-virus-scan-warning-for-large-files-in-google-drive/21799)) | Fragile. OneDrive `?download=1` share links expire or rotate (GUESS). Use only for private manual hand-off, never as a scripted rung. |
| **MEGA** | Free transfer quota about 5 GB per IP per window (6–24 h); figures are unofficial ([rclone forum](https://forum.rclone.org/t/bandwidth-limitation-on-mega/6274)) | Client-side encryption means no plain HTTP GET; it needs megatools or megacmd. **Not a scripted rung.** |

**Licence caveat (decisive):** "free" does not mean "redistributable". Many freeware EULAs forbid redistribution or bundling: Sysinternals (Microsoft terms), CPU-Z/HWMonitor, HWiNFO free, Defraggler/CCleaner, Malwarebytes, AV rescue tools, NirSoft (redistribution only unmodified and free; check each tool), Revo, and others. **GUESS for each named tool; check every EULA.** OSS (GPL/MIT/BSD) is fine provided the licence and source offer travel with it.

So the manifest needs `redistributable: yes|no|unknown`:
- `no` tools are never put on a public mirror. They go to a *private* mirror (the technician's own USB or R2 with a signed URL) or are vendor-only.
- Matches the user's own "copyright split mirror" rule: restricted items stay in a personal folder, and the client gets links only.

**Split-file support:** chunk at **1.9 GiB** (GitHub-safe). The same parts serve R2, B2 and archive.org.

---

## 4. Reversible install

**Where uninstall data lives:**
- Registry: HKLM\…\Uninstall, HKLM\SOFTWARE\WOW6432Node\…\Uninstall, and HKCU\…\Uninstall (per-user installs).
- MSI entries are keyed by the ProductCode GUID and have `WindowsInstaller=1` ([MS](https://learn.microsoft.com/en-us/windows/win32/msi/uninstall-registry-key)).
- `QuietUninstallString` is a convention, not part of the MSI property list; Inno Setup and some NSIS scripts write it. If it is absent, add the silent flag by installer type:

| Installer type | Silent uninstall |
|---|---|
| MSI | `msiexec /x {GUID} /qn /norestart` |
| Inno Setup | `unins000.exe /VERYSILENT /SUPPRESSMSGBOXES /NORESTART` ([jrsoftware](https://jrsoftware.org/ishelp/topic_uninstcmdline.htm)) |
| NSIS | `/S` (case-sensitive; only works if the script honours it) |
| InstallShield | `/s /v"/qn"` |
| Burn/WiX bundle | `/uninstall /quiet` (GUESS: standard) |

**Package managers:** `winget uninstall --id X -e --silent`, `choco uninstall X -y` (only removes what choco's own uninstall script handles), `scoop uninstall X -p` (also purges `persist`).

**Install-time snapshot (the reliable path):** before each install, capture:
- (a) the three Uninstall hives, as a list of subkey names plus DisplayName, DisplayVersion, UninstallString, QuietUninstallString and InstallLocation;
- (b) the MSI product list, which can be read from the same Uninstall keys (`Win32_Product` is slow and triggers MSI self-repair, so avoid it, GUESS well known);
- (c) services, scheduled tasks, Run keys, file associations for the declared extensions, and PATH;
- (d) directory listings at depth 1–2 of `%ProgramFiles%`, `%ProgramFiles(x86)%`, `%ProgramData%`, `%APPDATA%`, `%LOCALAPPDATA%`, `%LOCALAPPDATA%\Programs`, Start Menu and the Public Desktop.

After the install, diff the two snapshots. That gives the exact new uninstall entry, product code, install directory, data directories and shortcuts, which go into the per-machine undo journal (`state\installed.json`, `{format, version}` per CLAUDE.md).

**Uninstall order:**
1. The recorded quiet string.
2. The manager's own uninstall.
3. MSI `/x`.
4. Remove the folder recorded in the diff.
5. Remove the data directories (separate opt-in: user data).
6. Re-run the snapshot diff to confirm nothing is left.

Portable tools are run from the kit or extracted to a recorded folder; undo means deleting that folder plus its `%APPDATA%` / `%LOCALAPPDATA%` / registry `HKCU\Software\<vendor>` traces. Some tools write settings to HKCU even when portable (Sysinternals EULA flag under `HKCU\Software\Sysinternals`, GUESS that this generalises).

**System Restore:** `Checkpoint-Computer -Description "Kit before" -RestorePointType APPLICATION_INSTALL`.
- It is skipped silently if any restore point was made in the last 24 h, unless `HKLM\Software\Microsoft\Windows NT\CurrentVersion\SystemRestore\SystemRestorePointCreationFrequency` (DWORD, minutes) is 0 ([MS SRSetRestorePoint](https://learn.microsoft.com/en-us/windows/win32/sr/calling-srsetrestorepoint)).
- System Protection is often off on Win10/11 and needs `Enable-ComputerRestore -Drive C:\`.
- Changing that value or enabling protection is a system-setting change: ask the user and log it in the undo journal so it is restored afterwards.
- No restore points on Server SKUs.
- Treat it as a coarse safety net, not the undo mechanism.

---

## 5. Multi-part assembly and SHA-256

- **Split:** fixed 1.9 GiB parts `name.ext.001…NNN` (7-Zip-compatible naming, so `7z x name.001` also works as a manual fallback).
- **Hashes:** SHA-256 per part **and** of the whole file.
- **Hashing on PS2/.NET 3.5+:** `[Security.Cryptography.SHA256]::Create().ComputeHash($stream)`, as at `kit.ps1:340`. On PS4+ use `Get-FileHash`; `certutil -hashfile f SHA256` works everywhere.
- **Download:** each part goes to its own `.part` file with resume, then its hash is checked. On mismatch, re-fetch **only that part**, trying the next mirror rung for that part. Parts can come from different mirrors.
- **Assemble:** stream-concatenate with a `FileStream` and an 8 MB buffer (cmd `copy /b a+b` is the fallback). Then verify the whole-file hash, then check the Authenticode signature (`Get-AuthenticodeSignature`) against the expected signer subject in the manifest. Only then rename atomically.
- **Free space:** require at least 2× the total size before assembling, or 1× if each part is deleted as soon as it is appended.

---

## 6. Recommended ladder per package type

The steps apply to every package, in this order:
1. Kit-local cache (`kit\cache\<id>\<ver>\`), checked by hash.
2. Rungs A → D below. Every rung must match the manifest hash (vendor "latest" excepted).
3. Fail over on: HTTP error, size mismatch, HTML sniff, hash mismatch, signature mismatch.

| Package type | A | B | C | D |
|---|---|---|---|---|
| **OSS on GitHub** (7-Zip mirror, Notepad++, etc.) | GitHub pinned tag URL (`releases/download/<tag>/…`, no API) | Own mirror (R2 or B2) | archive.org item | `winget download`/`install --id -e --version` (Win10 1809+) |
| **Freeware, vendor site, redistributable=yes** | Vendor pinned versioned URL | Own public mirror (GitHub Release or R2) | archive.org | Wayback `id_` capture of the vendor URL |
| **Freeware, redistributable=no/unknown** | Vendor pinned URL | Vendor "latest" URL (hash unknown, so signature check is mandatory) | **Private** mirror (USB or a signed R2 URL; never public) | winget/choco as a *locator only* (they fetch from the vendor anyway) |
| **Portable zip tools** (Sysinternals, NirSoft, etc.) | Bundled on the USB (if the licence allows a personal copy) | Vendor URL (e.g. live.sysinternals.com, GUESS) | Private mirror | Scoop manifest URL (read the `url` and `hash` fields; Scoop itself is not needed) |
| **MSI/EXE with winget coverage, Win10 1809+/11** | winget `--id -e --version --silent` (logs the product code) | Vendor pinned URL plus a silent switch from the manifest | Own mirror | Chocolatey, only if .NET 4.8 is present, ≤ 20 packages per minute, never on a shared NAT |
| **Win7/8.1 / LTSC without winget** | Kit cache / USB | Vendor pinned URL over HttpWebRequest or bundled curl | Own mirror | archive.org (pinned *legacy* versions: the manifest needs `minOs`/`maxOs` and a separate Win7-era version) |
| **ARM64** | Native arm64 asset (manifest `arch: arm64`) | x64 asset (x64 emulation on Win11 ARM; Win10 ARM is x86-only, GUESS) | x86 asset | Skip with a reason |
| **Store/MSIX-only** | winget `msstore` (online, signed in) | `winget download --skip-license`, then `Add-AppxPackage` with dependencies | — | Skip |

**Never rungs:** Ninite free (licence and offline limits), MEGA and Google Drive (fragile; not scriptable), Codeberg, SourceForge and Hugging Face for third-party proprietary binaries.

---

## 7. Manifest schema proposal

```json
{
  "format": "vrg-kit-packages",
  "version": 1,
  "packages": [{
    "id": "7zip",
    "name": "7-Zip",
    "category": "archive",
    "license": { "spdx": "LGPL-2.1-or-later", "redistributable": "yes", "eulaUrl": "https://…", "notes": "" },
    "builds": [{
      "version": "24.09",
      "arch": "x64",
      "minOs": "6.1.7601",
      "maxOs": null,
      "editions": ["client","server","ltsc"],
      "kind": "msi|inno|nsis|exe|zip|msix|portable-exe",
      "file": "7z2409-x64.msi",
      "size": 1945600,
      "sha256": "…",
      "signer": "CN=Igor Pavlov",
      "parts": [ { "n": 1, "size": 0, "sha256": "…" } ],
      "sources": [
        { "rung": "A", "type": "github", "url": "https://github.com/…/releases/download/24.09/7z2409-x64.msi" },
        { "rung": "B", "type": "mirror", "url": "https://<r2>/7zip/24.09/7z2409-x64.msi" },
        { "rung": "C", "type": "archive.org", "url": "https://archive.org/download/<item>/7z2409-x64.msi" },
        { "rung": "D", "type": "winget", "id": "7zip.7zip", "version": "24.09" },
        { "rung": "D", "type": "choco", "id": "7zip.install", "version": "24.9.0" }
      ],
      "install": { "mode": "machine|user|portable", "args": "/qn /norestart", "elevate": true, "timeoutSec": 600, "successCodes": [0, 3010, 1641] },
      "uninstall": {
        "msiProductCode": "{23170F69-…}",
        "match": { "displayName": "^7-Zip", "publisher": "Igor Pavlov" },
        "quiet": "msiexec /x {GUID} /qn /norestart",
        "portableDir": null,
        "userData": ["%APPDATA%\\7-Zip", "HKCU\\Software\\7-Zip"],
        "purgeUserDataDefault": false
      }
    }]
  }]
}
```

`parts` is empty or omitted when the file is not split.

Per-machine undo journal, written from the before/after diff:

```json
{
  "format": "vrg-kit-journal",
  "version": 1,
  "machine": "<hostname hash>",
  "restorePoint": { "created": true, "seq": 123, "srFreqChanged": false },
  "entries": [{
    "pkg": "7zip", "ver": "24.09", "at": "…", "source": "A", "sha256": "…",
    "uninstallKey": "HKLM\\…\\Uninstall\\{GUID}",
    "quiet": "…",
    "newDirs": [], "newServices": [], "newTasks": [], "newRunKeys": [], "pathAdded": [],
    "certsImported": [],
    "undone": false
  }]
}
```

Readers refuse an unknown `format`, per CLAUDE.md's "File formats carry `{ format, version }`" rule.

**Kit changes this research implies (not done; read-only run):**
- Add `-f -C - --retry 3` to curl at `kit.ps1:169`.
- Check the bitsadmin exit code and file size at `kit.ps1:175-176`.
- Verify against the manifest's `sha256` before renaming `.part`, replacing TOFU-only hashing.
- Add a `redistributable` gate to the mirror publisher.
- Add the snapshot/diff journal and a `minOs`/`arch` build selector.