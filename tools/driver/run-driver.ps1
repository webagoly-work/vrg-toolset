# run-driver.ps1 - the generic VRG driver: runs one role of a driver spec, run by run. Each run is a fresh headless
# `claude -p`, so no single context fills up and a crash, a usage limit or a stuck run costs one run, not the night.
# What runs, where and with which prompts is in the spec ({ "format": "vrg-driver", "version": 1 }); driver.js (lib.js)
# turns it into a plan, the prompts and the settings file. This script does the processes, the watchdog, the retries,
# the deadline, the done marks and keep-awake. ASCII only (Windows PowerShell 5.1).
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File run-driver.ps1 -Spec specs\night-review.json -Role quality -Until 07:00
#   -Only a,b        run just these parts (a test); opening/closing runs marked skipWhenOnly are left out
#   -DryRun          build the prompts and settings, log the command lines, run nothing
#   -Smoke           the real claude path with a one-line prompt and the sentinel (costs cents)
#   -StateDir <dir>  state, logs and marks here instead of tools\driver\state\<name>
#   -TestMode        for the tests only: no worktree / branch check, no ensureDirs, no keep-awake
#   Stop gently: create the file <state>\STOP (the current run finishes, then the final runs still run)

param(
  [Parameter(Mandatory = $true)][string]$Spec,
  [Parameter(Mandatory = $true)][string]$Role,
  [string]$Until = '',
  [string]$Only = '',
  [string]$StateDir = '',
  [switch]$DryRun,
  [switch]$Smoke,
  [switch]$TestMode
)

$ErrorActionPreference = 'Stop'
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
$Utf8 = New-Object System.Text.UTF8Encoding $false
$Spec = (Resolve-Path -LiteralPath $Spec).Path
$DriverJs = Join-Path $Here 'driver.js'
$LiveJs = Join-Path (Split-Path -Parent $Here) 'living\driver-line.js'   # the living line in this window (VRG_DRIVER_LIVE=0: off)
$Full = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $Here))
$NodeExe = Join-Path $Full 'tools\node\node.exe'
if (-not (Test-Path -LiteralPath $NodeExe)) { $NodeExe = 'node' }

# the usage-limit helpers shared with the night driver (VM-17): Test-NightLimit reads the 429 fields and the
# "You've hit your 5-hour limit - resets 1:30am" text that the spec's older limitPattern missed; Get-NightLimitWait
# waits until just past the reset; Test-NightLimitOutlasts tells when waiting is pointless
. (Join-Path $Here '..\night\night-lib.ps1')

function Invoke-Driver([string[]]$a) {
  & $NodeExe $DriverJs @a
  if ($LASTEXITCODE -ne 0) { throw ("driver.js " + $a[0] + " failed (exit $LASTEXITCODE)") }
}

# ---- the plan (and the settings file) from the spec ----------------------------------------
$planFile = [IO.Path]::GetTempFileName()
$pa = @('plan', '--spec', $Spec, '--role', $Role, '--out', $planFile)
if ($Only) { $pa += @('--only', $Only) }
if ($StateDir) { $pa += @('--state', $StateDir) }
Invoke-Driver $pa
$plan = [IO.File]::ReadAllText($planFile, [Text.Encoding]::UTF8) | ConvertFrom-Json
Remove-Item -LiteralPath $planFile -Force
if ($plan.format -ne 'vrg-driver-plan') { throw "driver.js plan: unknown format '$($plan.format)'" }

$Work = $plan.worktree
$LogDir = $plan.logDir
$dirs = @($plan.stateDir, $LogDir)
foreach ($d in $dirs) { if ($d) { New-Item -ItemType Directory -Force -Path $d | Out-Null } }
$DriverLog = Join-Path $LogDir 'driver.log'

function Write-Log([string]$msg, [string]$color = 'Gray') {
  $line = (Get-Date -Format 'HH:mm:ss') + '  ' + $msg
  Write-Host $line -ForegroundColor $color
  [IO.File]::AppendAllText($DriverLog, $line + "`r`n", $Utf8)
}

if (-not $TestMode) {
  if (-not (Test-Path (Join-Path $Work '.git'))) { throw "Worktree missing: $Work (the spec's start .cmd creates it)" }
  $branch = (& git -C $Work branch --show-current).Trim()
  if ($branch -ne $plan.branch) { throw "Worktree $Work is on '$branch', expected '$($plan.branch)'" }
  # the role's ensureDirs lie inside the worktree: made only once it exists, or a -DryRun before start.cmd leaves a
  # non-empty folder where start.cmd's git worktree add then fails (2026-12-10, nooro-night)
  foreach ($d in @($plan.ensureDirs)) { if ($d) { New-Item -ItemType Directory -Force -Path $d | Out-Null } }
}

# ---- deadline -------------------------------------------------------------------------------
$u = if ($Until) { $Until } else { $plan.until }
$t = [DateTime]::ParseExact($u, 'HH:mm', $null)
$Deadline = (Get-Date).Date.Add($t.TimeOfDay)
if ($Deadline -le (Get-Date)) { $Deadline = $Deadline.AddDays(1) }
$PartsDeadline = $Deadline.AddMinutes([int]$plan.partsDeadlineOffsetMin)   # e.g. a briefing role stops parts early

# ---- keep the PC awake while this script runs (no permanent power-plan change) ---------------
if (-not ('VRGDriver.Power' -as [type])) {
  Add-Type -Namespace VRGDriver -Name Power -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint esFlags);'
}
function Stay-Awake { if (-not $TestMode) { [void][VRGDriver.Power]::SetThreadExecutionState([uint32]2147483649) } }  # ES_CONTINUOUS | ES_SYSTEM_REQUIRED
Stay-Awake

# ---- the guard rails: the fence's allow-list and the spec's environment ----------------------
$env:VRG_DRIVER_ALLOW = $plan.allow
$env:VRG_NIGHT_ALLOW = $plan.allow          # the night fence's contract, for tools\night\fence.js
foreach ($p in @($plan.env.PSObject.Properties)) { Set-Item -Path ("env:" + $p.Name) -Value ([string]$p.Value) }

# ---- the night economy's other rules, when the spec hands them over ("economy"; VM-18, VM-20) ----------
# The allow-list is already in the settings and the environment in $plan.env; here: the PATH additions, the budget gate
# (tools\night\economy.js gate against the spend ledger), the ledger itself, and the test baseline.
$Eco = $plan.economy
$EconomyJs = Join-Path (Split-Path -Parent $Here) 'night\economy.js'
if ($Eco) {
  if (@($plan.pathPrepend).Count) { $env:PATH = ((@($plan.pathPrepend) + @($env:PATH)) -join ';') }
  if ($Eco.envSkipped) { Write-Log ('environment not set (' + $Eco.envSkipped + ')') 'DarkGray' }
}
function Invoke-DriverEconomy([string[]]$a) {
  $o = & $NodeExe $EconomyJs @a --economy $Eco.file
  if ($LASTEXITCODE -ne 0) { throw ('economy.js ' + $a[0] + ' failed (exit ' + $LASTEXITCODE + ')') }
  return (($o -join "`n") | ConvertFrom-Json)
}
# VM-18: one line per finished run that cost something (format vrg-night-spend v1, the ledger run-night.ps1 writes)
function Add-Spend([string]$id, [double]$cost) {
  if (-not $Eco -or $cost -le 0 -or $DryRun -or $Smoke) { return }
  New-Item -ItemType Directory -Force -Path (Split-Path -Parent $Eco.ledger) | Out-Null
  if (-not (Test-Path -LiteralPath $Eco.ledger)) { [IO.File]::WriteAllText($Eco.ledger, "# vrg-night-spend v1`r`n", $Utf8) }
  $line = (Get-Date -Format s) + "`t" + $plan.name + '/' + $Role + "`t" + $id + "`t" + $cost.ToString('0.####', [Globalization.CultureInfo]::InvariantCulture)
  [IO.File]::AppendAllText($Eco.ledger, $line + "`r`n", $Utf8)
}
# VM-20: the part's test hint, run once per test command and worktree state (commit + uncommitted changes), handed to the
# run, so it does not re-run a whole suite just to learn the starting state. Only a hint that is a command line.
function Get-Baseline($item) {
  if (-not $Eco -or -not $Eco.baseline.enabled -or $DryRun -or $Smoke) { return '' }
  if (-not ($item.PSObject.Properties['test'] -and $item.test)) { return '' }
  if ([string]$item.test -notmatch '^(node|npm|npx|cd|powershell)\s') { return '' }
  $head = ((& git -C $Work rev-parse HEAD) -join '').Trim()
  $status = (& git -C $Work status --porcelain) -join "`n"
  $sha = [Security.Cryptography.SHA256]::Create()
  $bytes = $sha.ComputeHash([Text.Encoding]::UTF8.GetBytes([string]$item.test + "`n" + $head + "`n" + $status))
  $key = -join ($bytes[0..7] | ForEach-Object { $_.ToString('x2') })
  $dir = Join-Path (Split-Path -Parent $plan.stateDir) 'baselines'
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  $file = Join-Path $dir ($key + '.txt')
  if (-not (Test-Path -LiteralPath $file)) {
    $out = Join-Path $dir ($key + '.out')
    Write-Log ('baseline: ' + $item.test) 'DarkGray'
    $started = Get-Date; $timedOut = $false
    $proc = Start-Process -FilePath 'cmd.exe' -ArgumentList ('/d /s /c "' + $item.test + ' > "' + $out + '" 2>&1"') -WorkingDirectory $Work -NoNewWindow -PassThru
    $null = $proc.Handle
    while (-not $proc.WaitForExit(30000)) {
      Stay-Awake
      if (((Get-Date) - $started).TotalMinutes -ge [int]$Eco.baseline.timeoutMin) { & taskkill /T /F /PID $proc.Id 2>$null | Out-Null; $timedOut = $true; break }
    }
    $tail = if (Test-Path -LiteralPath $out) { (Get-Content -LiteralPath $out -Tail ([int]$Eco.baseline.tailLines) -Encoding UTF8) -join "`n" } else { '' }
    $code = if ($timedOut) { 'timeout after ' + $Eco.baseline.timeoutMin + ' min' } else { [string]$proc.ExitCode }
    $mins = [Math]::Round(((Get-Date) - $started).TotalMinutes, 1)
    $txt = 'command: ' + $item.test + "`n" + 'worktree commit: ' + $head + $(if ($status) { ' (with uncommitted changes)' } else { '' }) + "`n" +
           'run at: ' + (Get-Date -Format s) + ' (' + $mins + " min)`n" + 'exit: ' + $code + "`n--- last lines ---`n" + $tail
    [IO.File]::WriteAllText($file, $txt, $Utf8)
    Remove-Item -LiteralPath $out -Force -ErrorAction SilentlyContinue
  }
  $fence = '```'
  return "`n`n## Test baseline (run by the night driver before this part)`n`n" +
         "The driver ran this part's test hint once on the worktree as it is now. Do not run the whole suite just to learn " +
         "the starting state; run it again to check your own changes.`n`n" + $fence + "text`n" +
         [IO.File]::ReadAllText($file, [Text.Encoding]::UTF8) + "`n" + $fence + "`n"
}

$Retry = $plan.retry
$LimitRx = [string]$Retry.limitPattern
$Sentinel = [string]$plan.sentinel

# ---- one claude run -------------------------------------------------------------------------
function Invoke-Run($item, [int]$attempt) {
  $stamp = Get-Date -Format 'MMdd-HHmm'
  $base = Join-Path $LogDir ("{0}-{1}-a{2}-{3}" -f $item.nn, $item.id, $attempt, $stamp)
  $promptFile = "$base.prompt.md"; $outFile = "$base.jsonl"; $errFile = "$base.err.txt"
  $a = @('prompt', '--spec', $Spec, '--role', $Role, '--item', $item.id, '--attempt', [string]$attempt, '--out', $promptFile)
  if ($Only) { $a += @('--only', $Only) }
  if ($Smoke) { $a += '--smoke' }
  Invoke-Driver $a
  $bl = Get-Baseline $item
  if ($bl) { [IO.File]::AppendAllText($promptFile, $bl, $Utf8) }

  # a run may carry its own model / effort (a part's or a run's effort, model); otherwise the role's
  $baseArgs = if ($item.claudeArgs) { [string]$item.claudeArgs } else { [string]$plan.claudeArgs }
  if ($item.effort) {
    # the economy's profile and cap when the spec hands the choice to it (VM-19)
    $prof = ''
    if ($item.PSObject.Properties['profile'] -and $item.profile) { $prof = ' [' + $item.profile + ']' }
    if ($item.PSObject.Properties['maxBudgetUsd'] -and $item.maxBudgetUsd) { $prof += ', cap $' + $item.maxBudgetUsd }
    Write-Log ("run " + $item.id + ": model " + $item.model + ", effort " + $item.effort + $prof) 'DarkGray'
  }
  $claudeArgs = $baseArgs + ' -n "' + $item.sessionName + '"'
  $cmdLine = '/d /s /c "claude ' + $claudeArgs + ' < "' + $promptFile + '" > "' + $outFile + '" 2> "' + $errFile + '""'
  if ($DryRun) { Write-Log ("DRY  cmd.exe $cmdLine") 'DarkGray'; return @{ ok = $true; limit = $false; capped = $false; wait = 0; text = ''; note = 'dry run' } }

  $proc = Start-Process -FilePath 'cmd.exe' -ArgumentList $cmdLine -WorkingDirectory $Work -NoNewWindow -PassThru
  $null = $proc.Handle   # keeps ExitCode readable after exit
  $started = Get-Date; $lastTool = ''
  # the living line (tools\living\driver-line.js): one line redrawn every 5 s while the run works - its events as a fire
  # strip, the time against the timeout, tool calls a minute, the last tool. Node writes it straight to this console
  # (Start-Process -NoNewWindow: nothing is captured or re-encoded). VRG_DRIVER_LIVE=0 keeps the plain minute line.
  $live = ($env:VRG_DRIVER_LIVE -ne '0') -and (Test-Path -LiteralPath $LiveJs)
  $startMs = [long](($started.ToUniversalTime() - [datetime]'1970-01-01').TotalMilliseconds)
  $liveArgs = '"' + $LiveJs + '" "' + $outFile + '" --part "' + $item.nn + ' ' + $item.id + '" --started ' + $startMs + ' --timeout ' + [int]$item.timeoutMin
  $tick = 0
  while (-not $proc.WaitForExit(5000)) {
    if ($live) { try { Start-Process -FilePath $NodeExe -ArgumentList $liveArgs -NoNewWindow -Wait } catch { $live = $false } }
    $tick++
    if ($tick % 12 -ne 0) { continue }   # the rest once a minute, as before
    Stay-Awake
    $mins = [int]((Get-Date) - $started).TotalMinutes
    try {
      $tail = Get-Content -LiteralPath $outFile -Tail 40 -ErrorAction Stop
      $m = [regex]::Matches(($tail -join "`n"), '"type":"tool_use","id":"[^"]*","name":"([^"]+)"')
      if ($m.Count -gt 0) { $lastTool = $m[$m.Count - 1].Groups[1].Value }
    } catch {}
    if (-not $live) { Write-Host ("`r  {0,3} min  last tool: {1,-28}" -f $mins, $lastTool) -NoNewline -ForegroundColor DarkGray }
    if ($mins -ge [int]$item.timeoutMin) {
      Write-Host ''
      Write-Log ("TIMEOUT after $mins min, killing the run") 'Yellow'
      & taskkill /T /F /PID $proc.Id 2>$null | Out-Null
      break
    }
  }
  Write-Host ''
  $code = $proc.ExitCode
  $result = $null
  if (Test-Path $outFile) {
    $line = Get-Content -LiteralPath $outFile -Encoding UTF8 | Where-Object { $_ -like '*"type":"result"*' } | Select-Object -Last 1
    if ($line) { try { $result = $line | ConvertFrom-Json } catch {} }
  }
  $err = if (Test-Path $errFile) { [IO.File]::ReadAllText($errFile) } else { '' }
  $text = if ($result) { [string]$result.result } else { '' }
  $ok = ($code -eq 0) -and $result -and (-not $result.is_error) -and ($text -match ([regex]::Escape($Sentinel) + '\s+' + [regex]::Escape($item.id)))
  $cost = 0.0
  if ($result -and $result.total_cost_usd) { $cost = [double]$result.total_cost_usd }
  Add-Spend $item.id $cost
  # VM-19: a run stopped by its own --max-budget-usd cap; retrying it tonight would only spend the cap again
  $capped = (-not $ok) -and $result -and ([string]$result.subtype -like '*budget*')
  # a network outage first (2026-12-09: the uplink went, ENOTFOUND): neither a limit nor a failure, see Wait-Network
  $net = (-not $ok) -and (-not $capped) -and (Test-NightNetwork $result $text $err)
  $limit = (-not $ok) -and (-not $capped) -and (-not $net) -and (Test-NightLimit $result $text $err)
  # the spec's own pattern still counts, but only for a run that did not end normally (its text may discuss limits)
  if ((-not $ok) -and (-not $capped) -and (-not $net) -and (-not $limit) -and ((-not $result) -or $result.is_error) -and (($text + ' ' + $err) -match $LimitRx)) { $limit = $true }
  # no result line within 5 minutes: the usage window is almost always exhausted, whatever the wording
  if ((-not $ok) -and (-not $net) -and (-not $result) -and ((Get-Date) - $started).TotalMinutes -lt 5) { $limit = $true }
  # a refused run is not an attempt: its prompt log must not look like one
  if ($limit -and (Test-Path -LiteralPath $promptFile)) { Move-Item -LiteralPath $promptFile -Destination "$base.limit.md" -Force }
  if ($net -and (Test-Path -LiteralPath $promptFile)) { Move-Item -LiteralPath $promptFile -Destination "$base.net.md" -Force }
  $wait = if ($limit) { Get-NightLimitWait ($text + ' ' + $err) (Get-Date) ([int]$Retry.limitWaitMin) } else { 0 }
  $note = "exit=$code"
  if ($result) { $note += (" turns={0} cost=`${1:N2} {2}" -f $result.num_turns, $result.total_cost_usd, $result.subtype) }
  if (-not $ok -and $err) { $e1 = ($err.Trim() -replace '\s+', ' '); $note += ' err=' + $e1.Substring(0, [Math]::Min(200, $e1.Length)) }
  return @{ ok = $ok; limit = $limit; net = $net; capped = $capped; wait = $wait; text = ($text + ' ' + $err); note = $note }
}

# After a network outage: wait (keeping the PC awake) until the API host resolves again, then one more minute for the
# link to settle. $true = the network is back; $false = $hardStop came first.
function Wait-Network([datetime]$hardStop) {
  $since = Get-Date
  while ((Get-Date) -lt $hardStop) {
    for ($s = 0; $s -lt 2; $s++) { Stay-Awake; Start-Sleep -Seconds 60 }
    if (Test-NightNetworkUp) {
      Stay-Awake; Start-Sleep -Seconds 60
      Write-Log ("network back after {0} min" -f [int]((Get-Date) - $since).TotalMinutes) 'Green'
      return $true
    }
    Write-Host ("`r  no network since {0} ... {1}" -f $since.ToString('HH:mm'), (Get-Date -Format 'HH:mm')) -NoNewline -ForegroundColor DarkYellow
  }
  Write-Host ''
  return $false
}

# ---- main loop ------------------------------------------------------------------------------
try { $Host.UI.RawUI.WindowTitle = "$($plan.title) - $Role" } catch {}
Write-Log ("=== $($plan.name) $Role start; worktree $Work; parts $($plan.total); parts until " + $PartsDeadline.ToString('HH:mm') + ", close by " + $Deadline.ToString('HH:mm')) 'Cyan'
if ($plan.doneFile -and (Test-Path $plan.doneFile)) { Remove-Item $plan.doneFile -Force }
$LimitStop = ''   # the reset time, once the usage limit outlasts the time left for parts
# VZ-09: the run record (runrec.js, vrg-run v1); not for a dry run, a smoke test or the tests
$RunRec = (-not $DryRun) -and (-not $Smoke) -and (-not $TestMode)
function Step([string]$ev, [hashtable]$more) { if ($RunRec) { Write-NightRun $ev ([string]$plan.name) $Role $Deadline $more } }
Step 'start' @{ pid = $PID; total = $plan.total; branch = $plan.branch }
$Closing = $false

foreach ($item in @($plan.queue)) {
  # parts and `once` runs stay done across nights; the other opening and closing runs are per night
  $markName = if ($item.persist) { $item.id } else { $item.id + '-' + $Deadline.ToString('yyyyMMdd') }
  if ($Smoke) { $markName = 'smoke-' + $markName }
  $doneMark = Join-Path $plan.stateDir ($markName + '.done')
  if (Test-Path $doneMark) { Write-Log ("skip " + $item.id + " (done earlier)") 'DarkGray'; continue }
  if ($item.final -and -not $Closing) { $Closing = $true; Step 'closing' @{} }

  if (-not $item.final) {
    if ((Get-Date) -ge $PartsDeadline) { Write-Log ("deadline: skipping " + $item.id) 'Yellow'; Step 'part-skip' @{ part = $item.id; reason = 'deadline' }; continue }
    if (Test-Path $plan.stopFile) { Write-Log ("STOP file: skipping " + $item.id) 'Yellow'; Step 'part-skip' @{ part = $item.id; reason = 'stop' }; continue }
    if ($LimitStop) { Write-Log ("usage limit until " + $LimitStop + ": skipping " + $item.id) 'Yellow'; Step 'part-skip' @{ part = $item.id; reason = ('limit until ' + $LimitStop) }; continue }
    # VM-18: the usage window's budget and the hourly pace (every run in the ledger counts); closing runs are never held
    if ($Eco -and -not $DryRun -and -not $Smoke) {
      $held = $false
      while ($true) {
        $g = Invoke-DriverEconomy @('gate', '--role', $Eco.role, '--item', $item.id, '--ledger', $Eco.ledger)
        if ($g.go) { break }
        if ((Get-Date).AddMinutes([int]$g.waitMin) -ge $PartsDeadline) { Write-Log ("BUDGET " + $g.reason + ": no time left for " + $item.id) 'Yellow'; $held = $true; break }
        Write-Log ("BUDGET " + $g.reason + " -> waiting " + $g.waitMin + " min") 'Yellow'
        for ($w = 0; $w -lt [int]$g.waitMin -and -not (Test-Path $plan.stopFile); $w++) { Stay-Awake; Start-Sleep -Seconds 60 }
        if (Test-Path $plan.stopFile) { $held = $true; break }
      }
      if ($held) { Step 'part-skip' @{ part = $item.id; reason = 'budget' }; continue }
    }
  } elseif ($plan.waitForFile -and -not $DryRun) {
    # wait for the other role to close (or the deadline) so this final run sees everything
    while (-not (Test-Path $plan.waitForFile) -and (Get-Date) -lt $PartsDeadline -and -not (Test-Path $plan.stopFile)) {
      Stay-Awake; Write-Host ("`r  waiting for the other role to finish ... " + (Get-Date -Format 'HH:mm')) -NoNewline; Start-Sleep -Seconds 120
    }
    Write-Host ''
  }

  $attempt = 0; $fails = 0
  while ($true) {
    $attempt++
    Write-Log ("--> {0} {1}  attempt {2}" -f $item.nn, $item.id, $attempt) 'White'
    Step 'part-start' @{ part = $item.id }
    $r = Invoke-Run $item $attempt
    if ($r.ok) {
      Write-Log ("ok  {0}  {1}" -f $item.id, $r.note) 'Green'
      Step 'part-ok' @{ part = $item.id; note = $r.note }
      if (-not $DryRun) { [IO.File]::WriteAllText($doneMark, (Get-Date -Format s), $Utf8) }
      break
    }
    if ($r.capped) {
      Write-Log ("CAP  {0}  {1}  (stopped at its budget cap; not retried tonight)" -f $item.id, $r.note) 'Red'
      if (-not $DryRun) { [IO.File]::WriteAllText((Join-Path $plan.stateDir ($item.id + '.capped')), $r.note, $Utf8) }
      Step 'part-fail' @{ part = $item.id; note = ('capped ' + $r.note) }
      break
    }
    $hardStop = if ($item.final) { $Deadline.AddMinutes([int]$Retry.finalGraceMin) } else { $PartsDeadline }
    if ($r.net) {
      # not a failure: the next run is told to continue (the attempt number stays), and waits for the network first
      Write-Log ("NET {0}  {1}  -> waiting for the network" -f $item.id, $r.note) 'Yellow'
      Step 'part-limit' @{ part = $item.id; note = ('network: ' + $r.note) }
      if ($DryRun -or (Wait-Network $hardStop)) { continue }
      Write-Log ("no network before " + $hardStop.ToString('HH:mm') + ": skipping " + $item.id) 'Yellow'
      Step 'part-skip' @{ part = $item.id; reason = 'no network' }
      break
    }
    if ($r.limit) {
      if (-not $item.final -and (Test-NightLimitOutlasts $r.text (Get-Date) $hardStop)) {
        $LimitStop = (Get-NightLimitReset $r.text (Get-Date)).ToString('HH:mm')
        Write-Log ("LIMIT {0}  {1}  -> resets {2}, after the parts' time: no more parts" -f $item.id, $r.note, $LimitStop) 'Yellow'
        Step 'part-limit' @{ part = $item.id; note = ('resets ' + $LimitStop) }
        break
      }
      Write-Log ("LIMIT {0}  {1}  -> waiting {2} min (until {3})" -f $item.id, $r.note, $r.wait, (Get-Date).AddMinutes($r.wait).ToString('HH:mm')) 'Yellow'
      $attempt--   # a limit wait is not a failed attempt
      Step 'part-limit' @{ part = $item.id; wait = $r.wait; note = $r.note }
    } else {
      $fails++
      Write-Log ("FAIL {0}  {1}  (failure {2}/{3})" -f $item.id, $r.note, $fails, $Retry.maxFailures) 'Red'
      Step 'part-fail' @{ part = $item.id; note = $r.note }
      if ($fails -ge [int]$Retry.maxFailures) { [IO.File]::WriteAllText((Join-Path $plan.stateDir ($item.id + '.failed')), $r.note, $Utf8); break }
    }
    $wait = if ($r.limit) { [int]$r.wait } else { [int]$Retry.failWaitMin }
    if ((Get-Date).AddMinutes($wait) -ge $hardStop) { Write-Log ("no time left for " + $item.id) 'Yellow'; Step 'part-skip' @{ part = $item.id; reason = 'no time left' }; break }
    for ($s = 0; $s -lt $wait; $s++) { Stay-Awake; Start-Sleep -Seconds 60 }
  }
}

if ($plan.doneFile -and -not $DryRun) { [IO.File]::WriteAllText($plan.doneFile, (Get-Date -Format s), $Utf8) }
Step 'finish' @{}
Write-Log ("=== $($plan.name) $Role finished") 'Cyan'
if (-not $TestMode) { [void][VRGDriver.Power]::SetThreadExecutionState([uint32]2147483648) }  # ES_CONTINUOUS only: allow sleep again
