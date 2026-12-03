# night-selftest.ps1 - offline checks of night-lib.ps1: the usage-limit detection (fed with the real result line
# that stopped night 1, 2026-11-30 23:50), the wait until the reset, and the path finding. ASCII only.
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools\night\test\night-selftest.ps1
$ErrorActionPreference = 'Stop'
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
. (Join-Path $Here '..\night-lib.ps1')
$script:fails = 0; $script:n = 0
function Check([string]$name, $got, $want) {
  $script:n++
  if ("$got" -eq "$want") { Write-Host ("  ok    " + $name) }
  else { $script:fails++; Write-Host ("  FAIL  " + $name + "  got '" + $got + "', want '" + $want + "'") -ForegroundColor Red }
}

Write-Host 'usage limit'
$line = Get-Content -LiteralPath (Join-Path $Here 'limit-result-2026-11-30.jsonl') -Encoding UTF8 | Select-Object -First 1
$r = $line | ConvertFrom-Json
Check 'night-1 result line is a limit' (Test-NightLimit $r ([string]$r.result) '') $true
Check 'the 429 fields alone are enough' (Test-NightLimit ([pscustomobject]@{ api_error_status = 429 }) 'x' '') $true
Check 'the night-1 text alone is enough' (Test-NightLimit $null "You've hit your 5-hour limit" '') $true
Check 'an ordinary failure is not a limit' (Test-NightLimit ([pscustomobject]@{ api_error_status = $null }) 'Tests failed: 3' 'exit 1') $false
Check 'no result, no text: not a limit' (Test-NightLimit $null '' '') $false
Check 'a normal end that talks about rate limits is not one' (Test-NightLimit ([pscustomobject]@{ is_error = $false }) 'fixed the rate limit retry; resets at 3' '') $false

Write-Host 'wait until the reset'
$at2350 = Get-Date -Year 2026 -Month 11 -Day 30 -Hour 23 -Minute 50 -Second 0
Check '23:50, resets 1:30am -> 102 min' (Get-NightLimitWait ([string]$r.result) $at2350) 102
Check '23:50, resets 1am -> 72 min' (Get-NightLimitWait 'resets 1am' $at2350) 72
Check '23:50, resets at 23:55 -> 7 min' (Get-NightLimitWait 'resets at 23:55' $at2350) 7
Check '23:50, resets 12:10am -> 22 min' (Get-NightLimitWait 'resets 12:10am' $at2350) 22
Check '23:50, resets 11:51pm -> 3 min (floor)' (Get-NightLimitWait 'resets 11:51pm' $at2350) 3
Check 'a weekly limit names a date -> poll 20' (Get-NightLimitWait 'resets Dec 5, 9am' $at2350) 20
Check 'more than 5 h away -> poll 20' (Get-NightLimitWait 'resets 9am' $at2350) 20
Check 'no time at all -> 20' (Get-NightLimitWait 'usage limit' $at2350) 20

Write-Host 'paths'
$p = Get-NightPaths (Join-Path $Here '..')
Check 'main checkout has .git' (Test-Path (Join-Path $p.Main '.git')) $true
Check 'main checkout is not a worktree' (Test-Path (Join-Path $p.Main '.git') -PathType Container) $true
Check 'night root is next to the main checkout' $p.NightRoot (Join-Path (Split-Path -Parent $p.Main) 'night')
Check 'this checkout holds tools\night' (Test-Path (Join-Path $p.Checkout 'tools\night\run-night.ps1')) $true

Write-Host ''
if ($script:fails) { Write-Host ("{0} of {1} FAILED" -f $script:fails, $script:n) -ForegroundColor Red; exit 1 }
Write-Host ("all ok ({0})" -f $script:n)
