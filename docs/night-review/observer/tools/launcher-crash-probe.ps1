<#
  launcher-crash-probe.ps1 - observer probe (part 04, launcher). Two questions, no GUI, nothing real touched:
   1. vrg-menu.json has the key ui.noBrowser twice. Which text does PowerShell 5.1 keep?
   2. Does one item that throws (here: a "run" item whose cwd folder is gone, e.g. after a folder move) take the
      whole START menu down, instead of showing a red line and staying open?
  It drives the real vrg-ui.ps1 key loop (-Keys, as test\git-e2e.ps1 does) on a registry copy in %TEMP%\VRG.

    powershell -NoProfile -ExecutionPolicy Bypass -File docs\night-review\observer\tools\launcher-crash-probe.ps1
#>
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object Text.UTF8Encoding $false
$launcher = Join-Path (Split-Path (Split-Path (Split-Path (Split-Path $PSScriptRoot -Parent) -Parent) -Parent) -Parent) 'launcher'
$ui = Join-Path $launcher 'vrg-ui.ps1'
$r = Get-Content -LiteralPath (Join-Path $launcher 'vrg-menu.json') -Raw -Encoding UTF8 | ConvertFrom-Json

'1. ui.noBrowser as loaded: ' + $r.ui.noBrowser
'   OpenedOr() fills it with @{ url = ... }; a {path} placeholder stays literal: ' + ($r.ui.noBrowser.Contains('{path}'))

$root = Join-Path $env:TEMP ('VRG\obs-crash-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Force -Path $root | Out-Null
try {
  $r.repos = @()                                    # no git work: Q leaves at once, no exit guard
  $nap = $r.start.dev | Where-Object { $_.key -eq 'N' }
  $nap.cwd = (Join-Path $root 'moved-away')         # the folder is not there
  $reg = Join-Path $root 'menu.json'
  [IO.File]::WriteAllText($reg, ($r | ConvertTo-Json -Depth 40), (New-Object Text.UTF8Encoding $false))
  $log = Join-Path $root 'last.log'
  $ErrorActionPreference = 'Continue'
  & powershell -NoProfile -ExecutionPolicy Bypass -File $ui -Menu start -Registry $reg -Keys 'NxQ' *> $log
  $code = $LASTEXITCODE
  $ErrorActionPreference = 'Stop'
  $text = [IO.File]::ReadAllText($log)
  "2. keys N (cwd gone), x, Q -> exit code $code"
  '   the menu survived and left via Q (exit 0)      : ' + ($code -eq 0)
  '   an exception ended the script (Push-Location)  : ' + ($text -match 'Push-Location|Cannot find path|nem tal')
  ($text -split "`n" | Where-Object { $_ -match 'Exception|Cannot find|At .*vrg-ui' } | Select-Object -First 4) | ForEach-Object { '   | ' + $_.Trim() }
}
finally { Remove-Item -LiteralPath $root -Recurse -Force -ErrorAction SilentlyContinue }
