# night-lib.ps1 - shared helpers of the night driver, its launcher and its supervisor. Dot-source it. ASCII only.

# Where everything is, worked out from this folder (tools\night) so the same files run from any work root
# (C:\VRG-rescue\VRG\Full since the H: dropout of 2026-12-01, H:\VRG\Full again once that drive is trusted):
#   Checkout  the checkout these scripts sit in (the main checkout, or a worktree)
#   Main      the main checkout (a worktree's .git file names it: gitdir: <main>/.git/worktrees/<name>)
#   Full      the work root one above it; NightRoot = <Full>\night holds state and logs for every checkout
function Get-NightPaths([string]$here) {
  $checkout = [IO.Path]::GetFullPath((Join-Path $here '..\..'))
  $main = $checkout
  $dotGit = Join-Path $checkout '.git'
  if (Test-Path -LiteralPath $dotGit -PathType Leaf) {
    $line = ([string](Get-Content -LiteralPath $dotGit -TotalCount 1)) -replace '^gitdir:\s*', ''
    $gitdir = [IO.Path]::GetFullPath([IO.Path]::Combine($checkout, $line.Trim()))
    $main = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $gitdir))
  }
  $full = Split-Path -Parent $main
  $git = Join-Path $full 'tools\git\cmd\git.exe'
  if (-not (Test-Path -LiteralPath $git)) { $git = 'git' }
  [pscustomobject]@{
    Checkout  = $checkout
    Main      = $main
    Full      = $full
    NightRoot = (Join-Path $full 'night')
    Git       = $git
    WT        = (Join-Path $full 'tools\terminal\wt.exe')
  }
}

# Is this failed run a usage limit (wait, do not count it as an attempt)? The CLI reports one as a normal result line
# with is_error, api_error_status 429 / api_error_type rate_limit_error and a text such as
# "You've hit your 5-hour limit - resets 1:30am (Europe/Budapest)" (night 1, 2026-11-30 23:50).
function Test-NightLimit($result, [string]$text, [string]$err) {
  if ($result) {
    if ([string]$result.api_error_status -eq '429') { return $true }
    if ([string]$result.api_error_type -eq 'rate_limit_error') { return $true }
    # a run that ended normally (no NIGHT-DONE, say) may well mention "rate limit" in its own text: not a limit,
    # or the driver would wait and retry it without ever counting an attempt
    if ($result.PSObject.Properties['is_error'] -and -not $result.is_error) { return $false }
  }
  return (($text + ' ' + $err) -match '(?i)usage limit|rate.?limit|limit reached|hit your [^.]*limit|\b429\b|overloaded|resets|quota')
}

# Is this failed run a network outage (wait for the network; neither a limit nor a failed attempt)? The GO REMOTE
# laptop night (2026-12-09 04:28): the travel router lost its uplink, and every run ended at once with an error result
# "API Error: Can't reach the API server - check your internet or DNS (ENOTFOUND)": 12 runs, every attempt burnt in
# an hour. A run that ended normally may talk about such errors in its own text: not an outage.
function Test-NightNetwork($result, [string]$text, [string]$err) {
  if ($result -and $result.PSObject.Properties['is_error'] -and -not $result.is_error) { return $false }
  return (($text + ' ' + $err) -match "(?i)can.t reach the API server|\bENOTFOUND\b|\bEAI_AGAIN\b|\bECONNREFUSED\b|\bECONNRESET\b|\bETIMEDOUT\b|getaddrinfo|network is unreachable")
}

# Can the API host be found by name right now? A DNS lookup only, no request; $false on any error.
function Test-NightNetworkUp([string]$hostName = 'api.anthropic.com') {
  try { return (@([Net.Dns]::GetHostAddresses($hostName)).Count -gt 0) } catch { return $false }
}

# Minutes to wait after a limit: until 2 minutes past the reset time the message names ("resets 1:30am",
# "resets 1am", "resets 13:30"), at least 3. No readable time of day (a weekly limit names a date), or more than
# 5 hours away: 20, so the driver polls instead of sleeping through the night on a misread.
function Get-NightLimitWait([string]$text, [datetime]$now, [int]$fallback = 20) {
  $at = Get-NightLimitReset $text $now
  if (-not $at) { return $fallback }
  $wait = [int][Math]::Ceiling(($at - $now).TotalMinutes) + 2
  if ($wait -gt 300) { return $fallback }
  return [Math]::Max($wait, 3)
}

# The reset time a limit message names, as the next such clock time after $now; $null when it names none (or a date).
function Get-NightLimitReset([string]$text, [datetime]$now) {
  $m = [regex]::Match($text, '(?i)\bresets\s+(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b')
  if (-not $m.Success) { return $null }
  $h = [int]$m.Groups[1].Value
  $min = if ($m.Groups[2].Success) { [int]$m.Groups[2].Value } else { 0 }
  $ap = $m.Groups[3].Value.ToLower()
  if ($ap -eq 'pm' -and $h -lt 12) { $h += 12 } elseif ($ap -eq 'am' -and $h -eq 12) { $h = 0 }
  if ($h -gt 23 -or $min -gt 59) { return $null }
  $at = $now.Date.AddHours($h).AddMinutes($min)
  if ($at -le $now) { $at = $at.AddDays(1) }
  return $at
}

# VM-17: does the limit outlast the time this run still has? Only a reset time read from the message counts (an
# unreadable one polls instead). $true = stop trying parts for the night; the closing runs keep their own grace.
function Test-NightLimitOutlasts([string]$text, [datetime]$now, [datetime]$hardStop) {
  $at = Get-NightLimitReset $text $now
  if (-not $at) { return $false }
  if (($at - $now).TotalMinutes -gt 300) { return $false }
  return ($at.AddMinutes(2) -ge $hardStop)
}

# VM-17: the attempts a part has really had. A run refused by the usage limit is not one: its prompt log is renamed to
# *.limit.md when it happens; older logs (night 2's ~70 refusals after 04:28) are recognised here by their result line
# (Test-NightLimit) or, with no result line, by ending within 5 minutes of the prompt being written.
function Get-NightAttempts([string]$dir, [string]$pattern) {
  if (-not (Test-Path -LiteralPath $dir)) { return 0 }
  $n = 0
  foreach ($p in @(Get-ChildItem -LiteralPath $dir -Filter $pattern -ErrorAction SilentlyContinue)) {
    $base = $p.FullName.Substring(0, $p.FullName.Length - '.prompt.md'.Length)
    $out = "$base.jsonl"; $errF = "$base.err.txt"
    $err = if (Test-Path -LiteralPath $errF) { [IO.File]::ReadAllText($errF) } else { '' }
    $result = $null
    if (Test-Path -LiteralPath $out) {
      $line = Get-Content -LiteralPath $out -Encoding UTF8 | Where-Object { $_ -like '*"type":"result"*' } | Select-Object -Last 1
      if ($line) { try { $result = $line | ConvertFrom-Json } catch {} }
    }
    if ($result) {
      if (-not $result.is_error) { $n++; continue }
      if (-not (Test-NightLimit $result ([string]$result.result) $err) -and -not (Test-NightNetwork $result ([string]$result.result) $err)) { $n++ }
      continue
    }
    $end = if (Test-Path -LiteralPath $out) { (Get-Item -LiteralPath $out).LastWriteTime } else { $p.LastWriteTime }
    if (($end - $p.LastWriteTime).TotalMinutes -ge 5) { $n++ }
  }
  return $n
}

# ---- VM-16: one driver per role ---------------------------------------------------------------
# Night 2 ran two drivers per role from 03:17: the elevated session that started them hid their command lines from the
# hourly supervisor, which then started them again (15 runs done twice, $49). Now each driver keeps a heartbeat lock
# (<state>\<role>.lock: pid, start, last beat), refreshed every minute while it runs or waits; the supervisor and a
# second driver read its age instead of the process list. A crashed driver's window (-NoExit) stops beating, so it no
# longer looks alive. Each part is also claimed (<state>\<role>\<id>.claim) before it starts.
$script:NightLockStaleMin = 5

function Read-NightLock([string]$file) {
  if (-not (Test-Path -LiteralPath $file)) { return $null }
  try { return ([IO.File]::ReadAllText($file) | ConvertFrom-Json) } catch { return $null }
}

# Is the lock in $file held by a live driver other than $myPid? (fresh beat; a pid that is gone does not hold it)
function Test-NightLockHeld([string]$file, [int]$myPid = 0, [datetime]$now = (Get-Date), [int]$staleMin = $script:NightLockStaleMin) {
  $l = Read-NightLock $file
  if (-not $l) { return $false }
  if ($myPid -and [int]$l.pid -eq $myPid) { return $false }
  $beat = [datetime]::MinValue
  if (-not [datetime]::TryParseExact([string]$l.beat, 's', $null, [Globalization.DateTimeStyles]::None, [ref]$beat)) { return $false }
  if (($now - $beat).TotalMinutes -ge $staleMin) { return $false }
  if ($l.pid -and -not (Get-Process -Id ([int]$l.pid) -ErrorAction SilentlyContinue)) { return $false }
  return $true
}

function Write-NightLock([string]$file, [hashtable]$extra = @{}) {
  $now = Get-Date -Format 's'
  $old = Read-NightLock $file
  $o = [ordered]@{ format = 'vrg-night-lock'; version = 1; pid = $PID; host = $env:COMPUTERNAME
                   started = $(if ($old -and [int]$old.pid -eq $PID) { [string]$old.started } else { $now }); beat = $now }
  foreach ($k in $extra.Keys) { $o[$k] = $extra[$k] }
  $tmp = "$file.tmp"
  [IO.File]::WriteAllText($tmp, ($o | ConvertTo-Json -Compress), (New-Object System.Text.UTF8Encoding $false))
  Move-Item -LiteralPath $tmp -Destination $file -Force
}

# Take the lock, or return $false when another live driver holds it.
function Enter-NightLock([string]$file) {
  if (Test-NightLockHeld $file $PID) { return $false }
  Write-NightLock $file
  Start-Sleep -Milliseconds 300
  $l = Read-NightLock $file          # two drivers started together: the last writer wins, the other one backs off
  return ($l -and [int]$l.pid -eq $PID)
}

function Exit-NightLock([string]$file) {
  $l = Read-NightLock $file
  if ($l -and [int]$l.pid -eq $PID) { Remove-Item -LiteralPath $file -Force -ErrorAction SilentlyContinue }
}

# VZ-09: one step of the run record (tools\driver\runrec.js, vrg-run v1, <work root>\night\runs\<runId>\run.json), which
# the Hajtomu control (tools\driver\serve.js, 8817) and the phone read. Never throws and never waits long: a record
# must not stop a night. $More: part, note, wait, reason, pid, total, branch.
function Write-NightRun([string]$Event, [string]$Driver, [string]$Role, [DateTime]$Until, [hashtable]$More) {
  try {
    $js = Join-Path $PSScriptRoot '..\driver\runrec.js'
    if (-not (Test-Path -LiteralPath $js)) { return }
    $node = 'node'
    $ne = Get-Variable -Name NodeExe -ValueOnly -ErrorAction SilentlyContinue
    if ($ne) { $node = $ne }
    $a = @($js, $Event, '--driver', $Driver, '--role', $Role, '--until', $Until.ToString('yyyy-MM-ddTHH:mm'))
    if ($More) {
      foreach ($k in $More.Keys) {
        $v = [string]$More[$k]
        # no double quotes: PowerShell 5.1 passes an embedded " to node badly and the arguments after it shift
        # (2026-12-09: a note quoting the CLI's projects["C:/..."] warning lost --part: "runrec: --part missing")
        if ($v -ne '') { $a += @(('--' + $k), (($v -replace '^-+', '') -replace '"', "'")) }
      }
    }
    $out = & $node @a 2>&1
    foreach ($l in @($out)) { if ([string]$l -like 'runrec:*') { Write-Host ([string]$l) -ForegroundColor DarkYellow } }
  } catch { }
}
