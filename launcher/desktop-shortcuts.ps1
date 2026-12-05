# desktop-shortcuts.ps1 - the VRG folder on the Windows desktop, from the "desktop" block of launcher\vrg-menu.json.
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File launcher\desktop-shortcuts.ps1 [-Target <folder>] [-WhatIf]
#
# Makes <Desktop>\VRG (the real desktop, OneDrive-redirected or not) with a shortcut per item, a subfolder per group,
# the Localhost folder (one internet shortcut per server, the servers' own names and ports) and Localhost.html (every
# address on one page, live up/down). Running it again refreshes everything it made; a file it did not make is left
# alone, and so is a shortcut whose target is missing (it is listed instead). ASCII on purpose: the Hungarian names
# come from the JSON.
param(
  [string]$Target = '',
  [switch]$WhatIf,
  [string]$Registry = (Join-Path $PSScriptRoot 'vrg-menu.json')
)
$ErrorActionPreference = 'Stop'

$Repo = Split-Path $PSScriptRoot -Parent
$Full = Split-Path $Repo -Parent
$Vrg  = Split-Path $Full -Parent
$R = Get-Content -LiteralPath $Registry -Raw -Encoding UTF8 | ConvertFrom-Json
$D = $R.desktop
if (-not $D) { throw "No desktop block in $Registry" }
$PathTok = [ordered]@{}; if ($R.paths) { foreach ($p in $R.paths.PSObject.Properties) { $PathTok[$p.Name] = $p.Value } }
function P([string]$s) {
  if (-not $s) { return $s }
  for ($i = 0; $i -lt 3 -and $s.Contains('{'); $i++) { foreach ($k in $PathTok.Keys) { $s = $s.Replace('{' + $k + '}', $PathTok[$k]) } }
  $s.Replace('{repo}', $Repo).Replace('{full}', $Full).Replace('{vrg}', $Vrg)
}
function Q([string]$s) { if ($s -match '[\s"]') { '"' + $s.Replace('"', '\"') + '"' } else { $s } }
function FileName([string]$s) { ($s -replace '[\\/:*?"<>|]', '-').Trim() }
function Ascii([string]$s) {
  $d = $s.Normalize([Text.NormalizationForm]::FormD); $b = New-Object Text.StringBuilder
  foreach ($ch in $d.ToCharArray()) {
    if ([Globalization.CharUnicodeInfo]::GetUnicodeCategory($ch) -eq [Globalization.UnicodeCategory]::NonSpacingMark) { continue }
    if ([int]$ch -lt 128) { [void]$b.Append($ch) } else { [void]$b.Append('-') }
  }
  $b.ToString()
}

if (-not $Target) { $Target = Join-Path ([Environment]::GetFolderPath('Desktop')) $D.folder }
$Shell = New-Object -ComObject WScript.Shell
$Ps = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$Servers = Join-Path $PSScriptRoot 'vrg-servers.ps1'
$PageFile = Join-Path $Target 'Localhost.html'
$made = 0; $missing = @()

function Lnk($dir, $name, $exe, $arguments, $cwd, $hint, $icon, [switch]$Admin) {
  $f = Join-Path $dir ((FileName $name) + '.lnk')
  if ($WhatIf) { Write-Host ("would make " + (Ascii $f)); return }
  $l = $Shell.CreateShortcut($f)
  $l.TargetPath = $exe
  $l.Arguments = [string]$arguments
  $l.WorkingDirectory = $(if ($cwd) { $cwd } else { Split-Path $exe })
  if ($hint) { $l.Description = $hint }
  if ($icon -and (Test-Path -LiteralPath $icon)) { $l.IconLocation = $icon + ',0' }
  $l.Save()
  if ($Admin) { SetRunAs $f }
  $script:made++
}
# "admin": true in an item = the shortcut's "Run as administrator" box (LinkFlags bit 0x2000, byte 0x15 of the .lnk)
function SetRunAs([string]$f) {
  $b = [IO.File]::ReadAllBytes($f)
  if ($b.Length -gt 0x15 -and -not ($b[0x15] -band 0x20)) { $b[0x15] = $b[0x15] -bor 0x20; [IO.File]::WriteAllBytes($f, $b) }
}
function UrlFile($dir, $name, $url) {
  $f = Join-Path $dir ((FileName $name) + '.url')
  if ($WhatIf) { Write-Host ("would make " + (Ascii $f)); return }
  [IO.File]::WriteAllText($f, "[InternetShortcut]`r`nURL=$url`r`n", (New-Object Text.UTF8Encoding $false))
  $script:made++
}

function Item($dir, $it) {
  $name = [string]$it.name
  if ($it.servers) {
    $mode = [string]$it.servers
    $a = "-NoProfile -ExecutionPolicy Bypass -File " + (Q $Servers) + " -Do $mode -Page " + (Q $PageFile)
    if ($mode -eq 'start' -or $mode -eq 'page') { $a += ' -Open' }
    $style = $(if ($mode -eq 'page') { ' -WindowStyle Hidden' } else { '' })
    return Lnk $dir $name $Ps ($style.Trim() + ' ' + $a).Trim() $Repo $it.hint ''
  }
  if ($it.url) { return UrlFile $dir $name $it.url }
  $t = $(if ($it.exe) { P $it.exe } elseif ($it.path) { P $it.path } elseif ($it.folder) { P $it.folder } else { '' })
  if (-not $t) { return }
  if (-not (Test-Path -LiteralPath $t)) {
    $script:missing += ((Ascii $name) + ': ' + $t)   # no dead shortcut; START's check-start says the same
    return
  }
  if ($it.folder) { return Lnk $dir $name (Join-Path $env:SystemRoot 'explorer.exe') (Q $t) $t $it.hint '' }
  $arguments = (@(@($it.args) | Where-Object { $null -ne $_ } | ForEach-Object { Q (P $_) }) -join ' ')
  $cwd = $(if ($it.cwd) { P $it.cwd } else { Split-Path $t })
  Lnk $dir $name $t $arguments $cwd $it.hint (P $it.icon) -Admin:([bool]$it.admin)
}

function Ensure($dir) { if (-not $WhatIf -and -not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Force $dir | Out-Null } }

Ensure $Target
foreach ($it in $D.items) { Item $Target $it }
foreach ($g in $D.groups) {
  $sub = Join-Path $Target (FileName $g.folder); Ensure $sub
  if ($g.servers) {
    foreach ($s in ($R.servers | Sort-Object { [int]$_.port })) {
      UrlFile $sub ("{0} {1}" -f $s.port, $s.name) ('http://localhost:' + $s.port + $(if ($s.open) { $s.open } else { '/' }))
    }
  }
  foreach ($it in $g.items) { Item $sub $it }
}
if (-not $WhatIf) { & $Servers -Do page -Page $PageFile | Out-Null }

Write-Host ("VRG folder: " + (Ascii $Target))
Write-Host ("shortcuts made or refreshed: $made")
if ($missing.Count) { Write-Host 'targets not found (no shortcut made):'; foreach ($m in $missing) { Write-Host ('  - ' + (Ascii $m)) } }
if (-not $WhatIf) { Start-Process explorer.exe (Q $Target) }
