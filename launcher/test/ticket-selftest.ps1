<#
ticket-selftest.ps1 - checks launcher\vrg-ticket.ps1 in -DryRun against throwaway tickets in %TEMP%\VRG\ticket-test.
Nothing is started. Run: powershell -NoProfile -ExecutionPolicy Bypass -File launcher\test\ticket-selftest.ps1
A good ticket must pass; each broken one must be refused (exit 2). ASCII only.
#>
$ErrorActionPreference = 'Stop'
$Script = Join-Path (Split-Path -Parent $PSScriptRoot) 'vrg-ticket.ps1'
$Repo = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$Root = Join-Path $env:TEMP 'VRG\ticket-test'
if (Test-Path -LiteralPath $Root) { Get-ChildItem -LiteralPath $Root -Force | ForEach-Object { Remove-Item -LiteralPath $_.FullName -Recurse -Force } }
New-Item -ItemType Directory -Force -Path $Root | Out-Null
$Work = Join-Path $Root 'work dir'
New-Item -ItemType Directory -Force -Path $Work | Out-Null

$fails = 0
function MakeTicket([hashtable]$over) {
  $id = '20261203-120000-ab' + ('{0:d2}' -f (Get-Random -Maximum 99))
  $t = [ordered]@{ format = 'vrg-launch-ticket'; version = 1; id = $id; pack = 'proba'; title = 'Proba'; dir = $Work; account = 'A'; configDir = $null
    model = 'opus'; effort = 'high'; permissionMode = 'default'; plugins = @(); promptFile = ($id + '.prompt.md'); settingsFile = ($id + '.settings.json') }
  foreach ($k in $over.Keys) { $t[$k] = $over[$k] }
  Set-Content -LiteralPath (Join-Path $Root ($id + '.prompt.md')) -Value 'Say "hello" & | done' -Encoding UTF8
  Set-Content -LiteralPath (Join-Path $Root ($id + '.settings.json')) -Value ('{"effortLevel":"' + $t.effort + '"}') -Encoding ASCII
  $path = Join-Path $Root ($id + '.json')
  ($t | ConvertTo-Json -Depth 4) | Set-Content -LiteralPath $path -Encoding UTF8
  return $path
}
function Expect([string]$name, [hashtable]$over, [int]$want) {
  $p = MakeTicket $over
  $out = & powershell -NoProfile -ExecutionPolicy Bypass -File $Script -Ticket $p -DryRun 2>&1
  $code = $LASTEXITCODE
  if ($code -eq $want) { Write-Host ('  ok   ' + $name) } else { Write-Host ('  FAIL ' + $name + ' (exit ' + $code + ', want ' + $want + ')'); $out | ForEach-Object { Write-Host ('       ' + $_) }; $script:fails++ }
  return $out
}

Write-Host 'vrg-ticket dry runs'
$good = Expect 'a good ticket passes' @{} 0
if (($good -join "`n") -match 'VRG_TICKET' -and ($good -join "`n") -notmatch 'hello') { Write-Host '  ok   the prompt stays off the command line' } else { Write-Host '  FAIL the prompt reached the command'; $fails++ }
Expect 'bypassPermissions is refused' @{ permissionMode = 'bypassPermissions' } 2 | Out-Null
Expect 'an unknown model is refused' @{ model = 'gpt' } 2 | Out-Null
Expect 'a missing folder is refused' @{ dir = (Join-Path $Root 'nincs') } 2 | Out-Null
Expect 'a folder with a quote is refused' @{ dir = ($Work + '"') } 2 | Out-Null
Expect 'a plugin outside ModKit is refused' @{ plugins = @($Work) } 2 | Out-Null
Expect 'a mismatched settings file is refused' @{ effort = 'max'; settingsFile = 'x.settings.json' } 2 | Out-Null
Expect 'account B without its folder is refused' @{ account = 'B'; configDir = (Join-Path $Root 'nincs-b') } 2 | Out-Null
$mk = Join-Path $Repo 'ModKit\vrg-guard'
if (Test-Path -LiteralPath $mk) { Expect 'a real ModKit mod passes' @{ plugins = @($mk) } 0 | Out-Null }

if ($fails) { Write-Host ("`n" + $fails + ' check(s) failed'); exit 1 } else { Write-Host "`nall checks passed"; exit 0 }
