# night-selftest.ps1 - offline checks of night-lib.ps1: the usage-limit detection (fed with the real result line
# that stopped night 1, 2026-11-30 23:50), the network-outage detection (the GO REMOTE night's ENOTFOUND line,
# 2026-12-09), the wait until the reset, when a limit outlasts the night and which logged
# runs were real attempts (VM-17), the heartbeat lock (VM-16), and the path finding. ASCII only.
# The night's spending rules have their own Node test: node tools\night\test\economy.test.js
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

Write-Host 'network outage (GO REMOTE night, 2026-12-09)'
$nline = Get-Content -LiteralPath (Join-Path $Here 'net-result-2026-12-09.jsonl') -Encoding UTF8 | Select-Object -First 1
$nr = $nline | ConvertFrom-Json
$trust = 'Ignoring 33 permissions.allow entries from .claude/settings.json: this workspace has not been trusted.'
Check 'the 2026-12-09 result line is an outage' (Test-NightNetwork $nr ([string]$nr.result) $trust) $true
Check 'the 2026-12-09 result line is not a limit' (Test-NightLimit $nr ([string]$nr.result) $trust) $false
Check 'ENOTFOUND in stderr alone is enough' (Test-NightNetwork $null '' 'getaddrinfo ENOTFOUND api.anthropic.com') $true
Check 'the trust warning alone is not an outage' (Test-NightNetwork $null '' $trust) $false
Check 'an ordinary failure is not an outage' (Test-NightNetwork ([pscustomobject]@{ is_error = $true }) 'API Error: 500' 'exit 1') $false
Check 'a normal end that mentions ENOTFOUND is not one' (Test-NightNetwork ([pscustomobject]@{ is_error = $false }) 'handled ENOTFOUND in fetch.js' '') $false
Check 'a host that cannot exist does not resolve' (Test-NightNetworkUp 'no-such-host.invalid') $false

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

Write-Host 'limit outlasts the night (VM-17)'
Check 'reset read: 1:30am after 23:50 -> 01:30 next day' ((Get-NightLimitReset 'resets 1:30am' $at2350).ToString('MM-dd HH:mm')) '12-01 01:30'
Check 'no reset time -> none' ($null -eq (Get-NightLimitReset 'usage limit' $at2350)) $true
$at0428 = Get-Date -Year 2026 -Month 12 -Day 3 -Hour 4 -Minute 28 -Second 0
$stop0700 = $at0428.Date.AddHours(7)
Check '04:28, resets 9:10am, parts until 07:00 -> outlasts' (Test-NightLimitOutlasts 'resets 9:10am' $at0428 $stop0700) $true
Check '04:28, resets 6:00am -> wait instead' (Test-NightLimitOutlasts 'resets 6am' $at0428 $stop0700) $false
Check '04:28, resets 6:59am -> outlasts (2 min past it)' (Test-NightLimitOutlasts 'resets 6:59am' $at0428 $stop0700) $true
Check 'unreadable reset -> poll, do not stop' (Test-NightLimitOutlasts "You've hit your limit" $at0428 $stop0700) $false
Check 'a fallback wait can be given (run-driver: limitWaitMin)' (Get-NightLimitWait 'usage limit' $at2350 7) 7

Write-Host 'attempts (VM-17)'
$tmp = Join-Path ([IO.Path]::GetTempPath()) ('vrg-night-selftest-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Force -Path $tmp | Out-Null
$utf8 = New-Object System.Text.UTF8Encoding $false
function Put([string]$name, [string]$text, [datetime]$when) {
  $f = Join-Path $tmp $name; [IO.File]::WriteAllText($f, $text, $utf8); (Get-Item -LiteralPath $f).LastWriteTime = $when
}
$t0 = Get-Date -Year 2026 -Month 12 -Day 3 -Hour 2 -Minute 0 -Second 0
# a1: a real run that failed (ended normally, no NIGHT-DONE) -> counts
Put '14-x-a1-1203-0200.prompt.md' 'p' $t0
Put '14-x-a1-1203-0200.jsonl' '{"type":"result","is_error":false,"result":"tests fail"}' $t0.AddMinutes(40)
# a2: a limit result line (night 2 after 04:28) -> does not count
Put '14-x-a2-1203-0428.prompt.md' 'p' $t0.AddHours(2)
Put '14-x-a2-1203-0428.jsonl' (Get-Content -LiteralPath (Join-Path $Here 'limit-result-2026-11-30.jsonl') -TotalCount 1) $t0.AddHours(2)
# a3: no result line, ended within a minute -> a refusal, does not count
Put '14-x-a3-1203-0431.prompt.md' 'p' $t0.AddHours(2).AddMinutes(3)
Put '14-x-a3-1203-0431.jsonl' '{"type":"system"}' $t0.AddHours(2).AddMinutes(3)
# a4: no result line after 50 minutes (killed) -> counts
Put '14-x-a4-1203-0500.prompt.md' 'p' $t0.AddHours(3)
Put '14-x-a4-1203-0500.jsonl' '{"type":"assistant"}' $t0.AddHours(3).AddMinutes(50)
# a5: renamed at the time -> not even looked at
Put '14-x-a5-1203-0600.limit.md' 'p' $t0.AddHours(4)
# an error result that is not a limit -> counts
Put '15-y-a1-1203-0200.prompt.md' 'p' $t0
Put '15-y-a1-1203-0200.jsonl' '{"type":"result","is_error":true,"result":"API Error: 500"}' $t0.AddMinutes(2)
# a network outage result line (2026-12-09, before the driver renamed them to *.net.md) -> does not count
Put '16-z-a1-1209-0441.prompt.md' 'p' $t0
Put '16-z-a1-1209-0441.jsonl' $nline $t0.AddMinutes(3)
Check 'part x: 2 real attempts of 5 logs' (Get-NightAttempts $tmp '14-x-a*.prompt.md') 2
Check 'part z: a network outage is not an attempt' (Get-NightAttempts $tmp '16-z-a*.prompt.md') 0
Check 'part y: an error that is not a limit counts' (Get-NightAttempts $tmp '15-y-a*.prompt.md') 1
Check 'no folder -> 0' (Get-NightAttempts (Join-Path $tmp 'nope') '*.prompt.md') 0

Write-Host 'one driver per role (VM-16)'
$lock = Join-Path $tmp 'quality.lock'
Check 'a missing lock is not held' (Test-NightLockHeld $lock) $false
Check 'the first driver takes the lock' (Enter-NightLock $lock) $true
Check 'it holds it for others (the supervisor: no pid)' (Test-NightLockHeld $lock) $true
Check 'but not against itself' (Test-NightLockHeld $lock $PID) $false
Check 'the lock says its format' ((Read-NightLock $lock).format) 'vrg-night-lock'
$started = (Read-NightLock $lock).started
Write-NightLock $lock @{ item = 'planner-src' }
Check 'a beat keeps the start time' ((Read-NightLock $lock).started) $started
Check 'a beat carries the item' ((Read-NightLock $lock).item) 'planner-src'
Check 'a stale beat (6 min) is not held' (Test-NightLockHeld $lock 0 ((Get-Date).AddMinutes(6))) $false
# another live driver: this PowerShell's parent-less sibling is simulated with a live pid that is not ours
$other = (Get-Process | Where-Object { $_.Id -ne $PID } | Select-Object -First 1).Id
[IO.File]::WriteAllText($lock, ('{"format":"vrg-night-lock","version":1,"pid":' + $other + ',"started":"' + (Get-Date -Format s) + '","beat":"' + (Get-Date -Format s) + '"}'), $utf8)
Check 'a live other driver holds it' (Test-NightLockHeld $lock $PID) $true
Check 'so a second driver backs off' (Enter-NightLock $lock) $false
Exit-NightLock $lock
Check 'and cannot release the other one''s lock' (Test-Path $lock) $true
[IO.File]::WriteAllText($lock, '{"format":"vrg-night-lock","version":1,"pid":999999,"started":"2026-12-03T03:00:00","beat":"' + (Get-Date -Format s) + '"}', $utf8)
Check 'a fresh beat from a pid that is gone is not held' (Test-NightLockHeld $lock $PID) $false
Check 'so the driver takes it over' (Enter-NightLock $lock) $true
Exit-NightLock $lock
Check 'and releases it at the end' (Test-Path $lock) $false
Remove-Item -LiteralPath $tmp -Recurse -Force

Write-Host 'paths'
$p = Get-NightPaths (Join-Path $Here '..')
Check 'main checkout has .git' (Test-Path (Join-Path $p.Main '.git')) $true
Check 'main checkout is not a worktree' (Test-Path (Join-Path $p.Main '.git') -PathType Container) $true
Check 'night root is next to the main checkout' $p.NightRoot (Join-Path (Split-Path -Parent $p.Main) 'night')
Check 'this checkout holds tools\night' (Test-Path (Join-Path $p.Checkout 'tools\night\run-night.ps1')) $true

Write-Host ''
if ($script:fails) { Write-Host ("{0} of {1} FAILED" -f $script:fails, $script:n) -ForegroundColor Red; exit 1 }
Write-Host ("all ok ({0})" -f $script:n)
