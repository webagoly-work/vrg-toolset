# usb-core.ps1 - Pendrive Muhely storage core (PLAN-USB K-1). STUBS ONLY.
#
# Written in the cloud half (TP-Q26 B); nothing here has run on Windows. Every function throws until the H:
# session builds it. The contract of each one is in README.md next to this file.
#
# Rules: Windows PowerShell 5.1, ASCII-only, BOM-less; console output ASCII; the guard is the only door to a
# write; tests use throwaway VHDs under %TEMP%\VRG\usb-test only.

$ErrorActionPreference = 'Stop'

function Get-VrgNotBuilt([string]$Name) {
    throw ($Name + ': not implemented (K-1, H: session). See ServiceKit\usb\core\README.md')
}

# Step 1. USB disks with bus type, model, serial, size, UniqueId, partitions, volumes.
# -Since: an earlier result; disks not in it are flagged New = $true.
function Get-VrgUsbDisk {
    param([object[]]$Since)
    Get-VrgNotBuilt 'Get-VrgUsbDisk'
}

# Step 2. The SK-6 guard. Returns @{ ok; reasons; token }. The token is demanded by Format-VrgStick.
# -AllowTestVhd: tests only, accepts a VHDX under %TEMP%\VRG\usb-test made this run.
function Test-VrgDiskGuard {
    param([Parameter(Mandatory = $true)][object]$Disk,
          [Parameter(Mandatory = $true)][string]$Confirm,
          [object]$Recipe,
          [string]$KitRoot,
          [switch]$AllowTestVhd)
    Get-VrgNotBuilt 'Test-VrgDiskGuard'
}

# Step 3. Copy the stick's files to -To with manifest.tsv (SHA-256), re-hash the copy. -Image adds a raw .img.
function Backup-VrgStick {
    param([Parameter(Mandatory = $true)][object]$Disk,
          [Parameter(Mandatory = $true)][string]$To,
          [switch]$Image)
    Get-VrgNotBuilt 'Backup-VrgStick'
}

# Step 4. Re-read by UniqueId, then clear + partition + format to the recipe's layout (K-1: exFAT only).
function Format-VrgStick {
    param([Parameter(Mandatory = $true)][object]$Disk,
          [Parameter(Mandatory = $true)][object]$Recipe,
          [Parameter(Mandatory = $true)][string]$GuardToken)
    Get-VrgNotBuilt 'Format-VrgStick'
}

# Step 6a. Hash every file on the volume and write STICK.json (vrg-stick-manifest v1).
function Write-VrgStickManifest {
    param([Parameter(Mandatory = $true)][string]$Root,
          [Parameter(Mandatory = $true)][object]$Recipe,
          [Parameter(Mandatory = $true)][object]$Disk)
    Get-VrgNotBuilt 'Write-VrgStickManifest'
}

# Step 6b. Re-hash the volume against STICK.json. Returns @{ ok; missing; changed; extra; checked }.
function Test-VrgStick {
    param([Parameter(Mandatory = $true)][string]$Root)
    Get-VrgNotBuilt 'Test-VrgStick'
}

# Step 7. Safe eject; reported, never forced.
function Dismount-VrgStick {
    param([Parameter(Mandatory = $true)][object]$Disk)
    Get-VrgNotBuilt 'Dismount-VrgStick'
}
