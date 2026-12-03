# run-night.ps1 - drives one overnight review role (quality | observer), part by part.
# Each part is a fresh headless `claude -p` run, so no single context fills up and a crash,
# a rate limit or a stuck run costs one part, not the night.
# ASCII only (Windows PowerShell 5.1).
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File run-night.ps1 -Role quality -Until 07:00
#   -Only planner-src,inventory   run just these parts (a test)
#   -DryRun                       build the prompts and settings, print the command, run nothing
#   Stop gently: create the file  <work root>\night\state\STOP  (the current part finishes, then the closing part runs)
#   State, logs and the generated settings live in <work root>\night (outside the repo, shared by every checkout);
#   the work root is the main checkout's parent, found from this folder (night-lib.ps1), so no drive is hard-wired.

param(
  [Parameter(Mandatory = $true)][ValidateSet('quality', 'observer')][string]$Role,
  [string]$Until = '07:00',
  [int]$PartTimeoutMin = 110,
  [string]$Model = '',          # default: opus for quality, sonnet for the read-only observer (the Founder, 2026-12-03)
  [string]$Effort = 'high',
  [string]$Only = '',
  [switch]$DryRun,
  [switch]$Smoke
)

$ErrorActionPreference = 'Stop'
$Here    = Split-Path -Parent $MyInvocation.MyCommand.Path
. (Join-Path $Here 'night-lib.ps1')
$NP      = Get-NightPaths $Here
$Main    = $NP.Main
$Git     = $NP.Git
if (-not $Model) { $Model = if ($Role -eq 'quality') { 'opus' } else { 'sonnet' } }
$CoAuthor = if ($Model -like '*sonnet*') { 'Claude Sonnet 5.5' } elseif ($Model -like '*haiku*') { 'Claude Haiku 5.5' } else { 'Claude Opus 5.5' }
$WtRoot  = Join-Path $Main '.claude\worktrees'
$WtQual  = Join-Path $WtRoot 'night-quality'
$WtObs   = Join-Path $WtRoot 'night-observer'
$Work    = if ($Role -eq 'quality') { $WtQual } else { $WtObs }
$Other   = if ($Role -eq 'quality') { $WtObs } else { $WtQual }
$QualDir = Join-Path $WtQual 'docs\night-review\quality'
$ObsDir  = Join-Path $WtObs 'docs\night-review\observer'

# State and logs live outside the repo, so every checkout (main via START, a worktree) shares one progress record.
$NightRoot = $NP.NightRoot
$StateDir = Join-Path $NightRoot ('state\' + $Role)
$LogDir   = Join-Path $NightRoot ('logs\' + $Role)
$StopFile = Join-Path $NightRoot 'state\STOP'
$QualDone = Join-Path $NightRoot 'state\quality.finished'
# the first night (2026-11-30) ran from the night-amends worktree and kept its marks there: take them over once
$Legacy = Join-Path $Main ('.claude\worktrees\night-amends\tools\night\state\' + $Role)
if (Test-Path $Legacy) {
  New-Item -ItemType Directory -Force -Path $StateDir | Out-Null
  Get-ChildItem $Legacy -Filter *.done | Where-Object { $_.Name -notlike 'smoke-*' -and -not (Test-Path (Join-Path $StateDir $_.Name)) } | Copy-Item -Destination $StateDir
}
foreach ($d in @($StateDir, $LogDir, $QualDir, $ObsDir, (Join-Path $ObsDir 'parts'))) { New-Item -ItemType Directory -Force -Path $d | Out-Null }
$DriverLog = Join-Path $LogDir 'driver.log'
$Utf8 = New-Object System.Text.UTF8Encoding $false

function Write-Log([string]$msg, [string]$color = 'Gray') {
  $line = (Get-Date -Format 'HH:mm:ss') + '  ' + $msg
  Write-Host $line -ForegroundColor $color
  [IO.File]::AppendAllText($DriverLog, $line + "`r`n", $Utf8)
}

if (-not (Test-Path (Join-Path $Work '.git'))) { throw "Worktree missing: $Work (run start-night.cmd, it creates it)" }
$branch = (& $Git -C $Work branch --show-current).Trim()
$want = if ($Role -eq 'quality') { 'wt/night-quality' } else { 'wt/night-observer' }
if ($branch -ne $want) { throw "Worktree $Work is on '$branch', expected '$want'" }

# ---- deadline -------------------------------------------------------------------------------
$t = [DateTime]::ParseExact($Until, 'HH:mm', $null)
$Deadline = (Get-Date).Date.Add($t.TimeOfDay)
if ($Deadline -le (Get-Date)) { $Deadline = $Deadline.AddDays(1) }
# The observer must leave time for the morning briefing after QUALITY closes.
$PartsDeadline = if ($Role -eq 'observer') { $Deadline.AddMinutes(-25) } else { $Deadline }

# ---- keep the PC awake while this script runs (no permanent power-plan change) ---------------
Add-Type -Namespace VRGNight -Name Power -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint esFlags);'
function Stay-Awake { [void][VRGNight.Power]::SetThreadExecutionState([uint32]2147483649) }  # ES_CONTINUOUS | ES_SYSTEM_REQUIRED
Stay-Awake

# ---- extra deny rules for the night (merged with the repo's .claude/settings.json) -----------
function To-Rule([string]$p) { '//' + $p.Substring(0, 1).ToLower() + ($p.Substring(2) -replace '\\', '/') }
$deny = New-Object System.Collections.ArrayList
foreach ($sh in @('Bash', 'PowerShell')) {
  foreach ($c in @('git push*', 'git merge*', 'git rebase*', 'git checkout*', 'git switch*', 'git worktree*',
                   'git reset*', 'git branch -d*', 'git branch -D*', 'git branch -m*', 'git tag*', 'git stash*',
                   'git remote*', 'git config*', 'gh *', 'git -C * push*', 'git -C * commit*', 'git -C * merge*')) {
    [void]$deny.Add("$sh($c)")
  }
}
# File writes are fenced by an allow-list hook (fence.js): path deny rules cannot say "only inside this folder".
# quality: its whole worktree except its .claude settings; observer: only docs\night-review\observer.
$env:VRG_NIGHT_ALLOW = if ($Role -eq 'quality') { $Work } else { $ObsDir }
[void]$deny.Add('Edit(' + (To-Rule (Join-Path $Work '.claude')) + '/**)')
$fence = 'node "' + (Join-Path $Here 'fence.js') + '"'
$SettingsFile = Join-Path $NightRoot ("state\$Role-settings.json")
$json = (@{
  permissions = @{ deny = @($deny) }
  hooks = @{ PreToolUse = @( @{ matcher = 'Edit|Write|MultiEdit|NotebookEdit'; hooks = @( @{ type = 'command'; command = $fence } ) } ) }
} | ConvertTo-Json -Depth 8)
[IO.File]::WriteAllText($SettingsFile, $json, $Utf8)

# ---- the part list --------------------------------------------------------------------------
$partsDoc = [IO.File]::ReadAllText((Join-Path $Here 'parts.json'), [Text.Encoding]::UTF8) | ConvertFrom-Json
if ($partsDoc.format -ne 'vrg-night-parts') { throw "parts.json: unknown format '$($partsDoc.format)'" }
$parts = @($partsDoc.parts)
if ($Only) { $keep = $Only.Split(',') | ForEach-Object { $_.Trim() }; $parts = @($parts | Where-Object { $keep -contains $_.id }) }
$Total = $parts.Count

$queue = New-Object System.Collections.ArrayList
# the overview is written once per review (the part passes refer back to it), not every night
if ($Role -eq 'observer') { [void]$queue.Add(@{ id = 'overview'; nn = '00'; task = 'task-observer-overview.md'; final = $false; part = $null; once = $true }) }
if ($Role -eq 'quality' -and -not $Only) {
  # the Founder's explicit build request (2026-11-30): a reusable driver + creator, linked to the Kokpit; once, not per night
  [void]$queue.Add(@{ id = 'driverkit'; nn = 'DK'; task = 'task-quality-driverkit.md'; final = $false; part = $null; once = $true; timeout = 160 })
}
for ($i = 0; $i -lt $Total; $i++) {
  $task = if ($Role -eq 'quality') { 'task-quality-part.md' } else { 'task-observer-part.md' }
  [void]$queue.Add(@{ id = $parts[$i].id; nn = ('{0:D2}' -f ($i + 1)); task = $task; final = $false; part = $parts[$i] })
}
if ($Role -eq 'quality') {
  [void]$queue.Add(@{ id = 'catchup'; nn = '98'; task = 'task-quality-catchup.md'; final = $false; part = $null })
  [void]$queue.Add(@{ id = 'summary'; nn = '00'; task = 'task-quality-summary.md'; final = $true; part = $null })
} else {
  [void]$queue.Add(@{ id = 'synthesis'; nn = '99'; task = 'task-observer-synthesis.md'; final = $true; part = $null })
}

function Read-Text([string]$name) { [IO.File]::ReadAllText((Join-Path $Here $name), [Text.Encoding]::UTF8) }

function Build-Prompt($item, [int]$attempt) {
  $head = Read-Text ("prompt-$Role.md")
  $text = $head.Replace('{{TASK}}', (Read-Text $item.task))
  $p = $item.part
  $map = @{
    '{{WORKTREE}}' = $Work; '{{OBS_DIR}}' = $ObsDir; '{{QUAL_DIR}}' = $QualDir
    '{{PART_ID}}' = $item.id; '{{NN}}' = $item.nn; '{{TOTAL}}' = [string]$Total; '{{ATTEMPT}}' = [string]$attempt
    '{{PART_TITLE}}' = $(if ($p) { $p.title } else { '' })
    '{{PATHS}}' = $(if ($p) { (@($p.paths) | ForEach-Object { '`' + $_ + '`' }) -join ', ' } else { '' })
    '{{TEST}}' = $(if ($p -and $p.test) { $p.test } else { '(none known: look for one)' })
    '{{MAIN}}' = $Main; '{{FULL}}' = $NP.Full; '{{VRG}}' = (Split-Path -Parent $NP.Full); '{{COAUTHOR}}' = $CoAuthor
  }
  foreach ($k in $map.Keys) { $text = $text.Replace($k, [string]$map[$k]) }
  return $text
}

# ---- one claude run -------------------------------------------------------------------------
function Invoke-Part($item, [int]$attempt) {
  $stamp = Get-Date -Format 'MMdd-HHmm'
  $base = Join-Path $LogDir ("{0}-{1}-a{2}-{3}" -f $item.nn, $item.id, $attempt, $stamp)
  # a dry run's prompt gets its own name: *.prompt.md files are what the attempt counter counts
  $promptFile = if ($DryRun) { "$base.dryrun.md" } else { "$base.prompt.md" }; $outFile = "$base.jsonl"; $errFile = "$base.err.txt"
  $promptText = if ($Smoke) { 'Smoke test of the night driver. Run git branch --show-current, reply with that branch name on one line, and end with the line NIGHT-DONE ' + $item.id } else { Build-Prompt $item $attempt }
  [IO.File]::WriteAllText($promptFile, $promptText, $Utf8)

  $otherDocs = if ($Role -eq 'quality') { $ObsDir } else { $QualDir }
  # a fallback model must differ from the main one: only an Opus run falls back to Sonnet
  $fallback = if ($Model -notlike '*sonnet*') { @('--fallback-model', 'sonnet') } else { @() }
  $claudeArgs = (@('-p', '--permission-mode', 'auto', '--permission-prompts', 'none',
                  '--model', $Model, '--effort', $Effort) + $fallback + @(
                  '--output-format', 'stream-json', '--verbose',
                  '--settings', ('"' + $SettingsFile + '"'), '--add-dir', ('"' + $otherDocs + '"'),
                  '-n', ('"night-' + $Role + '-' + $item.id + '"'))) -join ' '
  $cmdLine = '/d /s /c "claude ' + $claudeArgs + ' < "' + $promptFile + '" > "' + $outFile + '" 2> "' + $errFile + '""'
  if ($DryRun) { Write-Log ("DRY  cmd.exe $cmdLine") 'DarkGray'; return @{ ok = $true; limit = $false; wait = 0; note = 'dry run' } }

  $env:VRG_NIGHT_ROLE = $Role
  $proc = Start-Process -FilePath 'cmd.exe' -ArgumentList $cmdLine -WorkingDirectory $Work -NoNewWindow -PassThru
  $null = $proc.Handle   # keeps ExitCode readable after exit
  $started = Get-Date; $lastTool = ''
  while (-not $proc.WaitForExit(60000)) {
    Stay-Awake
    $mins = [int]((Get-Date) - $started).TotalMinutes
    try {
      $tail = Get-Content -LiteralPath $outFile -Tail 40 -ErrorAction Stop
      $m = [regex]::Matches(($tail -join "`n"), '"type":"tool_use","id":"[^"]*","name":"([^"]+)"')
      if ($m.Count -gt 0) { $lastTool = $m[$m.Count - 1].Groups[1].Value }
    } catch {}
    Write-Host ("`r  {0,3} min  last tool: {1,-28}" -f $mins, $lastTool) -NoNewline -ForegroundColor DarkGray
    $limitMin = if ($item.timeout) { [int]$item.timeout } else { $PartTimeoutMin }
    if ($mins -ge $limitMin) {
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
  $ok = ($code -eq 0) -and $result -and (-not $result.is_error) -and ($text -match ('NIGHT-DONE\s+' + [regex]::Escape($item.id)))
  # night 1 (2026-11-30): the limit came back as a result line ("You've hit your 5-hour limit - resets 1:30am") that the
  # old text pattern missed, so every part burnt its three attempts in seconds. Test-NightLimit reads the 429 fields too.
  $limit = (-not $ok) -and (Test-NightLimit $result $text $err)
  # A run that dies within 5 minutes without a result line is almost always the usage window being exhausted,
  # whatever the wording: wait like for a limit instead of burning the part's attempts (and the remaining parts).
  $elapsed = ((Get-Date) - $started).TotalMinutes
  if ((-not $ok) -and (-not $result) -and $elapsed -lt 5) { $limit = $true }
  $note = "exit=$code"
  if ($result) { $note += (" turns={0} cost=`${1:N2} {2}" -f $result.num_turns, $result.total_cost_usd, $result.subtype) }
  if (-not $ok -and $err) { $e1 = ($err.Trim() -replace '\s+', ' '); $note += ' err=' + $e1.Substring(0, [Math]::Min(200, $e1.Length)) }
  $wait = if ($limit) { Get-NightLimitWait ($text + ' ' + $err) (Get-Date) } else { 0 }
  return @{ ok = $ok; limit = $limit; wait = $wait; note = $note }
}

# ---- main loop ------------------------------------------------------------------------------
$Host.UI.RawUI.WindowTitle = "VRG night - $Role"
Write-Log ("=== night $Role start; model $Model; worktree $Work; parts $Total; parts until " + $PartsDeadline.ToString('HH:mm') + ", close by " + $Deadline.ToString('HH:mm')) 'Cyan'
if ($Role -eq 'quality' -and (Test-Path $QualDone)) { Remove-Item $QualDone -Force }

foreach ($item in $queue) {
  # parts stay done across nights; the closing runs (overview, catchup, summary, synthesis) are per night
  $markName = if ($item.part -or $item.once) { $item.id } else { $item.id + '-' + $Deadline.ToString('yyyyMMdd') }
  if ($Smoke) { $markName = 'smoke-' + $markName }
  $doneMark = Join-Path $StateDir ($markName + '.done')
  if (Test-Path $doneMark) { Write-Log ("skip " + $item.id + " (done earlier)") 'DarkGray'; continue }

  if (-not $item.final) {
    if ((Get-Date) -ge $PartsDeadline) { Write-Log ("deadline: skipping " + $item.id) 'Yellow'; continue }
    if (Test-Path $StopFile) { Write-Log ("STOP file: skipping " + $item.id) 'Yellow'; continue }
  } elseif ($Role -eq 'observer' -and -not $DryRun) {
    # wait for QUALITY to close the night (or the deadline) so the briefing sees everything
    while (-not (Test-Path $QualDone) -and (Get-Date) -lt $PartsDeadline -and -not (Test-Path $StopFile)) {
      Stay-Awake; Write-Host ("`r  waiting for quality to finish ... " + (Get-Date -Format 'HH:mm')) -NoNewline; Start-Sleep -Seconds 120
    }
    Write-Host ''
  }

  # earlier attempts (this night or a cut-off run, also the first night's logs) count, so a resumed part continues
  $pat = $item.nn + '-' + $item.id + '-a*.prompt.md'
  $attempt = @(Get-ChildItem $LogDir -Filter $pat -ErrorAction SilentlyContinue).Count
  $legacyLogs = Join-Path $Main ('.claude\worktrees\night-amends\tools\night\logs\' + $Role)
  if (Test-Path $legacyLogs) { $attempt += @(Get-ChildItem $legacyLogs -Filter $pat -ErrorAction SilentlyContinue).Count }
  if ($Smoke -or $DryRun) { $attempt = 0 }
  $fails = 0
  while ($true) {
    $attempt++
    Write-Log ("--> {0} {1}  attempt {2}" -f $item.nn, $item.id, $attempt) 'White'
    $r = Invoke-Part $item $attempt
    if ($r.ok) {
      Write-Log ("ok  {0}  {1}" -f $item.id, $r.note) 'Green'
      if (-not $DryRun) { [IO.File]::WriteAllText($doneMark, (Get-Date -Format s), $Utf8) }
      break
    }
    $hardStop = if ($item.final) { $Deadline.AddMinutes(90) } else { $PartsDeadline }
    if ($r.limit) {
      Write-Log ("LIMIT {0}  {1}  -> waiting {2} min (until {3})" -f $item.id, $r.note, $r.wait, (Get-Date).AddMinutes($r.wait).ToString('HH:mm')) 'Yellow'
      $attempt--   # a limit wait is not a failed attempt
    } else {
      $fails++
      Write-Log ("FAIL {0}  {1}  (failure {2}/3)" -f $item.id, $r.note, $fails) 'Red'
      if ($fails -ge 3) { [IO.File]::WriteAllText((Join-Path $StateDir ($item.id + '.failed')), $r.note, $Utf8); break }
    }
    $wait = if ($r.limit) { [int]$r.wait } else { 3 }
    if ((Get-Date).AddMinutes($wait) -ge $hardStop) { Write-Log ("no time left for " + $item.id) 'Yellow'; break }
    for ($s = 0; $s -lt $wait; $s++) { Stay-Awake; Start-Sleep -Seconds 60 }
  }
}

if ($Role -eq 'quality' -and -not $DryRun) { [IO.File]::WriteAllText($QualDone, (Get-Date -Format s), $Utf8) }
if ($Role -eq 'observer' -and -not $DryRun -and -not $Smoke -and -not $Only) {
  # the morning files onto the M12 board, so VRG Mobile lists them (Atadas); waits for the relay until 11:00
  Write-Log 'pushing the morning files to the phone board' 'Cyan'
  & node (Join-Path $Here 'push-to-phone.js') --night --until 11:00 2>&1 | ForEach-Object { Write-Log ([string]$_) }
}
Write-Log ("=== night $Role finished") 'Cyan'
[void][VRGNight.Power]::SetThreadExecutionState([uint32]2147483648)  # ES_CONTINUOUS only: allow sleep again
