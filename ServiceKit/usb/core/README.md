# ServiceKit/usb/core — Tárolómag (the storage core), K-1 plan for the H: session

**Nothing in this folder has run on Windows.** The cloud half (TP-Q26 B) wrote this plan and the function stubs in
`usb-core.ps1`; every stub throws `not implemented (K-1, H:)`. The H: session builds and tests it on a throwaway VHD.
Do not read anything here as "the core works".

## Shape

Windows PowerShell 5.1, ASCII-only source, BOM-less (CLAUDE.md: 5.1 misreads accents in a BOM-less script), console
output ASCII. Dot-sourced by the builder page's back end, the same zero-dependency pattern as `ServiceKit/core`
(PowerShell back end + an HTML page on localhost). Storage cmdlets (`Get-Disk`, `Get-Partition`, `Get-Volume`,
`Clear-Disk`, `Initialize-Disk`, `New-Partition`, `Format-Volume`) need Windows 8+ and admin for anything that
writes; the core asks for elevation through UAC once, for the write steps only.

Every step is shown on screen and journalled to `ServiceKit/logs/usb-<stamp>.log` (ASCII, no secrets, the serial
reduced to its last 4 characters as in `STICK.json`).

## The steps and their functions

| Step | Function | Reads / writes | Rule |
|---|---|---|---|
| 1 Detect | `Get-VrgUsbDisk [-Since <snapshot>]` | reads | `Get-Disk` rows with `BusType`, `FriendlyName`, `SerialNumber`, `Size`, `UniqueId`, `IsBoot`, `IsSystem`, partitions + volumes. `-Since` highlights a disk that was not in the earlier snapshot ("insert the stick now"). |
| 2 Guard | `Test-VrgDiskGuard -Disk <d> -Confirm <text> [-KitRoot <p>]` | reads | Returns `{ ok, reasons[] }`. **The only door to any write.** Rules below. |
| 3 Backup | `Backup-VrgStick -Disk <d> -To <backups\<serialTail>\<stamp>> [-Image]` | writes the backup folder only | Copies every file, writes `manifest.tsv` (SHA-256, size, path), re-hashes the copy; `-Image` adds a raw `.img`. Returns `{ ok, files, bytes }`; the format step refuses to run unless the backup for this `UniqueId` is `ok` and newer than the detect snapshot (or the user explicitly chose "no backup" in the recipe, `options.backup.files = false`). |
| 4 Format | `Format-VrgStick -Disk <d> -Recipe <r> -GuardToken <t>` | **writes the stick** | Re-reads the disk by `UniqueId` immediately before `Clear-Disk`; a mismatch with the guarded disk stops. Layout from the recipe (`mbr`/`gpt`, volumes with `fs`, `label`, `size`). K-1 needs exFAT only. |
| 5 Fill | the module's own script | writes the stick | Out of K-1 (K-2 writes the keyring module's files). |
| 6 Verify | `Write-VrgStickManifest -Root <vol> -Recipe <r> -Disk <d>` then `Test-VrgStick -Root <vol>` | writes `STICK.json` | `vrg-stick-manifest` v1 (`formats/formats.js` is the reference reader). `node formats/stick-verify.js verify <vol>` must agree with `Test-VrgStick`. |
| 7 Eject | `Dismount-VrgStick -Disk <d>` | — | Shell eject (`Shell.Application` `InvokeVerb('Eject')`) or `Set-Disk -IsOffline`; reported, never forced. |

### The guard (SK-6 rules, PLAN-USB §1 step 2)

`Test-VrgDiskGuard` refuses, each with its own reason string (the test plan checks every one):

1. `IsSystem` or `IsBoot` is true, or the disk holds the Windows directory, the page file or the active boot volume.
2. The disk holds the kit itself (`-KitRoot`, the running script's own drive, resolved through
   `Get-Partition -DriveLetter`), or the repo checkout `H:\VRG\Full\Planner_VRG_U100`, or any `H:` volume.
3. `BusType` is not `USB`. **Test-only exception:** `-AllowTestVhd` accepts `BusType = 'File Backed Virtual'` when
   the disk's `Location` is a `.vhdx` under `%TEMP%\VRG\usb-test\` that the test created this run (a marker file
   with a random id next to it). The switch is never set by the builder page; the check script greps for it.
4. `Size` above `sizeCapGB` (recipe, at most 256 GB, TP-Q10).
5. Any volume is BitLocker-protected (`Get-BitLockerVolume` where available; otherwise the `FVE-FS` signature of the
   volume's boot sector) — refused, never unlocked.
6. `-Confirm` is not the disk size in GB (as shown) nor the last 4 characters of the serial.
7. Between guard and format the disk is re-read by `UniqueId`; any change of number, size or serial = refuse.

The guard returns a one-use token (`UniqueId` + size + a random nonce) that `Format-VrgStick` demands; a format
without a fresh token cannot run.

## Test plan (Pester 3.4 style, the Pester that ships with Windows; `core/test/usb-core.Tests.ps1`)

The test disk is a VHDX made per run and removed afterwards:

```powershell
$dir  = Join-Path $env:TEMP 'VRG\usb-test'                      # throwaway only, never a real stick
$vhd  = Join-Path $dir ('stick-' + [guid]::NewGuid().ToString('N').Substring(0,8) + '.vhdx')
New-VHD -Path $vhd -SizeBytes 512MB -Dynamic                    # Hyper-V module; fallback: diskpart "create vdisk"
Mount-VHD -Path $vhd -Passthru | Get-Disk                       # fallback: diskpart "attach vdisk"
# ... tests ...
Dismount-VHD -Path $vhd; Remove-Item $vhd
```

`New-VHD` needs the Hyper-V PowerShell module; on Windows Home use `diskpart` scripts (`create vdisk file=...
maximum=512 type=expandable`, `attach vdisk`), written to a temp file and run with `diskpart /s`.

| # | Test | Expect |
|---|---|---|
| G1 | guard on the system disk (`IsSystem`) | refused, reason `system` |
| G2 | guard on the boot disk | refused, reason `boot` |
| G3 | guard on the disk holding `-KitRoot` (point `-KitRoot` at a folder on the VHD) | refused, reason `kit` |
| G4 | guard on the disk holding `H:` | refused, reason `work-drive` |
| G5 | guard on the VHD without `-AllowTestVhd` | refused, reason `not-usb` |
| G6 | guard on the VHD with `-AllowTestVhd` but the VHD outside `%TEMP%\VRG\usb-test` | refused |
| G7 | size cap: a recipe with `sizeCapGB = 1`, a 512 MB VHD and a 2 GB VHD | the 512 MB one passes, the 2 GB one is refused |
| G8 | wrong confirmation text; then the right size; then the right serial tail | refused, ok, ok |
| G9 | BitLocker: skipped unless `manage-bde` can enable it on the VHD; then refused | refused |
| G10 | the disk changes between guard and format (dismount + mount another VHD under the same number) | format refused |
| G11 | `Format-VrgStick` without a token / with a reused token | refused, the disk untouched (hash its first 1 MB before and after) |
| B1 | backup of a VHD with invented files (nested folders, a long path over 260 characters, an empty folder) | every file copied, `manifest.tsv` re-hash ok |
| B2 | format refused while the backup is missing or failed | refused |
| F1 | format with `recipes/templates/kulcstarto.json` | one exFAT volume labelled `KULCSTARTO` |
| V1 | `Write-VrgStickManifest` + `Test-VrgStick` | ok; `node formats/stick-verify.js verify` agrees (exit 0) |
| V2 | change one byte of one file, delete another | `Test-VrgStick` and `stick-verify.js` both report them |
| S1 | every `.ps1` here is ASCII and BOM-less | pass |
| S2 | no code path calls `Clear-Disk` / `Format-Volume` / `Initialize-Disk` except through `Format-VrgStick` (grep) | pass |
| S3 | `-AllowTestVhd` appears only in the core and the tests (grep) | pass |

Run as admin: `powershell -NoProfile -ExecutionPolicy Bypass -Command "Invoke-Pester ServiceKit\usb\core\test"`.
All tests use throwaway VHDs only; a real stick is never touched by a test, the same rule as `launcher/test/*-e2e.ps1`.

## What K-1 is not

No module fill (K-2 and later), no Ventoy (the boot module), no page (the builder page comes with K-5/K-6). The
format step exists only for exFAT; NTFS/FAT32 wait for the modules that need them.
