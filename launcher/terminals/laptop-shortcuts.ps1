# laptop-shortcuts.ps1 - two desktop shortcuts for the travel laptop (remote setup, Dec 2026).
#   "VRG Laptop (admin)" : elevated PowerShell in the checkout, starts Claude (asks for UAC on each start)
#   "VRG Laptop"         : regular PowerShell in the checkout, starts Claude
# The home VRG Master (C:\VRG-master\vrg-master.ps1) is not in git, so this is a plain stand-in:
# no deny list, no status band. When Claude exits, the shell stays open in the checkout.
#
# Run once from a normal (non-admin) PowerShell:
#   powershell -ExecutionPolicy Bypass -File launcher\terminals\laptop-shortcuts.ps1
#   powershell -ExecutionPolicy Bypass -File launcher\terminals\laptop-shortcuts.ps1 -Repo D:\somewhere\vrg-toolset
# Remove: delete the two shortcuts from the desktop.
# ASCII only (Windows PowerShell 5.1 misreads accents in a BOM-less script).
param(
  [string]$Repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path,
  [switch]$NoClaude
)
$ErrorActionPreference = 'Stop'
if (-not (Test-Path (Join-Path $Repo '.git'))) { Write-Host "Not a git checkout: $Repo" -ForegroundColor Red; exit 1 }

$ps   = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$desk = [Environment]::GetFolderPath('Desktop')
$icons = Join-Path $PSScriptRoot 'icons'
$run  = if ($NoClaude) { "Set-Location -LiteralPath '$Repo'" }
        else { "Set-Location -LiteralPath '$Repo'; if (Get-Command claude -ErrorAction SilentlyContinue) { claude } else { Write-Host 'claude is not installed yet: irm https://claude.ai/install.ps1 | iex' -ForegroundColor Yellow }" }

function New-Shortcut([string]$Name, [string]$Title, [string]$Icon, [bool]$Admin) {
  $path = Join-Path $desk "$Name.lnk"
  $sh = New-Object -ComObject WScript.Shell
  $l = $sh.CreateShortcut($path)
  $l.TargetPath = $ps
  $l.Arguments = "-NoExit -NoLogo -ExecutionPolicy Bypass -Command `"`$Host.UI.RawUI.WindowTitle='$Title'; $run`""
  $l.WorkingDirectory = $Repo
  $l.Description = $Title
  if (Test-Path $Icon) { $l.IconLocation = "$Icon,0" }
  $l.Save()
  if ($Admin) {
    # "Run as administrator" is bit 0x20 of byte 0x15 in the .lnk header
    $b = [IO.File]::ReadAllBytes($path); $b[0x15] = $b[0x15] -bor 0x20; [IO.File]::WriteAllBytes($path, $b)
  }
  Write-Host "made: $path" -ForegroundColor Green
}

New-Shortcut 'VRG Laptop (admin)' 'VRG Laptop - ADMIN' (Join-Path $icons 'master.ico') $true
New-Shortcut 'VRG Laptop' 'VRG Laptop' (Join-Path $icons 'dev.ico') $false
Write-Host "Both open in $Repo. The admin one asks for UAC each time." -ForegroundColor Cyan
