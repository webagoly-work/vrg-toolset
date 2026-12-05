# run-night.ps1 - drives one overnight review role (quality | observer), part by part.
# Each part is a fresh headless `claude -p` run, so no single context fills up and a crash,
# a rate limit or a stuck run costs one part, not the night.
# ASCII only (Windows PowerShell 5.1).
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File run-night.ps1 -Role quality -Until 07:00
#   -Only planner-src,inventory   run just these parts (a test)
#   -DryRun                       build the prompts and settings, print the command, run nothing
#   -Model / -Effort              one model / effort for every run; without them each run takes its profile from
#                                 economy.json (VM-19: Opus high for risky code, Sonnet for small parts, a $ cap per run)
#   Stop gently: create the file  <work root>\night\state\STOP  (the current part finishes, then the closing part runs)
#   State, logs and the generated settings live in <work root>\night (outside the repo, shared by every checkout);
#   the work root is the main checkout's parent, found from this folder (night-lib.ps1), so no drive is hard-wired.

param(
  [Parameter(Mandatory = $true)][ValidateSet('quality', 'observer')][string]$Role,
  [string]$Until = '07:00',
  [int]$PartTimeoutMin = 110,
  [string]$Model = '',          # default: per run from economy.json (opus for quality parts, sonnet for the observer)
  [string]$Effort = '',         # default: per run from economy.json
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
$Economy = Join-Path $Here 'economy.js'
function CoAuthor-Of([string]$m) { if ($m -like '*sonnet*') { 'Claude Sonnet 5.5' } elseif ($m -like '*haiku*') { 'Claude Haiku 5.5' } else { 'Claude Opus 5.5' } }
$script:CoAuthor = CoAuthor-Of $(if ($Model) { $Model } else { 'opus' })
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
$LockFile = Join-Path $NightRoot ("state\$Role.lock")          # VM-16: the heartbeat lock of this role's driver
$Ledger   = Join-Path $NightRoot 'state\spend.tsv'              # VM-18: one line per finished run, both roles
$Baselines = Join-Path $NightRoot 'state\baselines'             # VM-20: test results per command and commit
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
# called at least every 2 minutes whatever the driver is doing: it also beats the role lock and the part claim (VM-16)
$script:LockTaken = $false; $script:ClaimFile = ''; $script:CurItem = ''
function Stay-Awake {
  [void][VRGNight.Power]::SetThreadExecutionState([uint32]2147483649)  # ES_CONTINUOUS | ES_SYSTEM_REQUIRED
  if (-not $DryRun -and $script:LockTaken) {
    try { Write-NightLock $LockFile @{ role = $Role; item = $script:CurItem } } catch {}
    if ($script:ClaimFile) { try { Write-NightLock $script:ClaimFile @{ role = $Role; item = $script:CurItem } } catch {} }
  }
}
Stay-Awake

# ---- VM-16: one driver per role ---------------------------------------------------------------
if (-not $DryRun) {
  if (-not (Enter-NightLock $LockFile)) {
    $l = Read-NightLock $LockFile
    Write-Log ("another $Role driver is running (pid " + $l.pid + ", started " + $l.started + ", last beat " + $l.beat + "): this one exits") 'Yellow'
    return
  }
  $script:LockTaken = $true
}

# ---- the night's economy (economy.json via economy.js): allow-list, environment, budget, profiles ----
function Invoke-Economy([string[]]$a) {
  $o = & node $Economy @a
  if ($LASTEXITCODE -ne 0) { throw ('economy.js ' + $a[0] + ' failed (exit ' + $LASTEXITCODE + ')') }
  return (($o -join "`n") | ConvertFrom-Json)
}
$Eco = Invoke-Economy @('config', '--role', $Role, '--full', $NP.Full)
foreach ($p in @($Eco.env.PSObject.Properties)) { Set-Item -Path ('env:' + $p.Name) -Value ([string]$p.Value) }
if (@($Eco.pathPrepend).Count) { $env:PATH = ((@($Eco.pathPrepend) + @($env:PATH)) -join ';') }
if ($Eco.envSkipped) { Write-Log ('environment not set (' + $Eco.envSkipped + ')') 'DarkGray' }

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
  permissions = @{ deny = @($deny); allow = @($Eco.allow) }   # VM-20: the shapes the night may run without asking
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
    '{{MAIN}}' = $Main; '{{FULL}}' = $NP.Full; '{{VRG}}' = (Split-Path -Parent $NP.Full); '{{COAUTHOR}}' = $script:CoAuthor
  }
  foreach ($k in $map.Keys) { $text = $text.Replace($k, [string]$map[$k]) }
  return $text
}

# ---- VM-19: the run's model, effort and cap (economy.json; -Model / -Effort override) ----------
function Get-RunProfile($item) {
  $a = @('profile', '--role', $Role, '--item', $item.id)
  if ($item.part) {
    $a += '--part'
    if ($item.part.PSObject.Properties['profile'] -and $item.part.profile) { $a += @('--part-profile', [string]$item.part.profile) }
  }
  $pr = Invoke-Economy $a
  if ($Model) { $pr.model = $Model }
  if ($Effort) { $pr.effort = $Effort }
  return $pr
}

# ---- VM-20: the part's test, run once per test command and worktree state, handed to the run ----
function Get-Baseline($item) {
  $p = $item.part
  if ($Role -ne 'quality' -or $DryRun -or $Smoke -or -not $p -or -not $Eco.baseline.enabled) { return '' }
  if (-not ($p.PSObject.Properties['test'] -and $p.test)) { return '' }
  # only a hint that is a command line (some say "Gradle ... if reachable" or "look in Stack/test": the run decides)
  if ([string]$p.test -notmatch '^(node|npm|npx|cd|powershell)\s') { return '' }
  $head = ((& $Git -C $Work rev-parse HEAD) -join '').Trim()
  $status = (& $Git -C $Work status --porcelain) -join "`n"
  $sha = [Security.Cryptography.SHA256]::Create()
  $bytes = $sha.ComputeHash([Text.Encoding]::UTF8.GetBytes([string]$p.test + "`n" + $head + "`n" + $status))
  $key = -join ($bytes[0..7] | ForEach-Object { $_.ToString('x2') })
  New-Item -ItemType Directory -Force -Path $Baselines | Out-Null
  $file = Join-Path $Baselines ($key + '.txt')
  if (-not (Test-Path -LiteralPath $file)) {
    $out = Join-Path $Baselines ($key + '.out')
    Write-Log ('baseline: ' + $p.test) 'DarkGray'
    $started = Get-Date; $timedOut = $false
    $proc = Start-Process -FilePath 'cmd.exe' -ArgumentList ('/d /s /c "' + $p.test + ' > "' + $out + '" 2>&1"') -WorkingDirectory $Work -NoNewWindow -PassThru
    $null = $proc.Handle
    while (-not $proc.WaitForExit(30000)) {
      Stay-Awake
      if (((Get-Date) - $started).TotalMinutes -ge [int]$Eco.baseline.timeoutMin) { & taskkill /T /F /PID $proc.Id 2>$null | Out-Null; $timedOut = $true; break }
    }
    $tail = if (Test-Path -LiteralPath $out) { (Get-Content -LiteralPath $out -Tail ([int]$Eco.baseline.tailLines) -Encoding UTF8) -join "`n" } else { '' }
    $code = if ($timedOut) { 'timeout after ' + $Eco.baseline.timeoutMin + ' min' } else { [string]$proc.ExitCode }
    $mins = [Math]::Round(((Get-Date) - $started).TotalMinutes, 1)
    $txt = 'command: ' + $p.test + "`n" + 'worktree commit: ' + $head + $(if ($status) { ' (with uncommitted changes)' } else { '' }) + "`n" +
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

# ---- VM-18: the spend ledger, one line per finished run (both roles) ---------------------------
function Add-Spend([string]$id, [double]$cost) {
  if ($cost -le 0 -or $DryRun -or $Smoke) { return }
  if (-not (Test-Path -LiteralPath $Ledger)) { [IO.File]::WriteAllText($Ledger, "# vrg-night-spend v1`r`n", $Utf8) }
  $line = (Get-Date -Format s) + "`t" + $Role + "`t" + $id + "`t" + $cost.ToString('0.####', [Globalization.CultureInfo]::InvariantCulture)
  [IO.File]::AppendAllText($Ledger, $line + "`r`n", $Utf8)
}

# ---- one claude run -------------------------------------------------------------------------
function Invoke-Part($item, [int]$attempt) {
  $stamp = Get-Date -Format 'MMdd-HHmm'
  $base = Join-Path $LogDir ("{0}-{1}-a{2}-{3}" -f $item.nn, $item.id, $attempt, $stamp)
  # a dry run's prompt gets its own name: *.prompt.md files are what the attempt counter counts
  $promptFile = if ($DryRun) { "$base.dryrun.md" } else { "$base.prompt.md" }; $outFile = "$base.jsonl"; $errFile = "$base.err.txt"
  $prof = Get-RunProfile $item
  $script:CoAuthor = CoAuthor-Of $prof.model
  $promptText = if ($Smoke) { 'Smoke test of the night driver. Run git branch --show-current, reply with that branch name on one line, and end with the line NIGHT-DONE ' + $item.id } else { (Build-Prompt $item $attempt) + (Get-Baseline $item) }
  [IO.File]::WriteAllText($promptFile, $promptText, $Utf8)

  $otherDocs = if ($Role -eq 'quality') { $ObsDir } else { $QualDir }
  # a fallback model must differ from the main one: only an Opus run falls back to Sonnet
  $fallback = if ($prof.model -notlike '*sonnet*') { @('--fallback-model', 'sonnet') } else { @() }
  # VM-19: a cap per run, so one run that loses its way cannot spend the window
  $cap = if ($prof.maxBudgetUsd -and -not $Smoke) { @('--max-budget-usd', ([double]$prof.maxBudgetUsd).ToString([Globalization.CultureInfo]::InvariantCulture)) } else { @() }
  $claudeArgs = (@('-p', '--permission-mode', 'auto', '--permission-prompts', 'none',
                  '--model', $prof.model, '--effort', $prof.effort) + $fallback + $cap + @(
                  '--output-format', 'stream-json', '--verbose',
                  '--settings', ('"' + $SettingsFile + '"'), '--add-dir', ('"' + $otherDocs + '"'),
                  '-n', ('"night-' + $Role + '-' + $item.id + '"'))) -join ' '
  $cmdLine = '/d /s /c "claude ' + $claudeArgs + ' < "' + $promptFile + '" > "' + $outFile + '" 2> "' + $errFile + '""'
  if ($DryRun) { Write-Log ("DRY  [" + $prof.name + "] cmd.exe $cmdLine") 'DarkGray'; return @{ ok = $true; limit = $false; capped = $false; wait = 0; text = ''; note = 'dry run' } }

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
  $cost = 0.0
  if ($result -and $result.total_cost_usd) { $cost = [double]$result.total_cost_usd }
  Add-Spend $item.id $cost
  # VM-19: a run stopped by its own --max-budget-usd cap; retrying it tonight would only spend the cap again
  $capped = (-not $ok) -and $result -and ([string]$result.subtype -like '*budget*')
  # night 1 (2026-11-30): the limit came back as a result line ("You've hit your 5-hour limit - resets 1:30am") that the
  # old text pattern missed, so every part burnt its three attempts in seconds. Test-NightLimit reads the 429 fields too.
  $limit = (-not $ok) -and (-not $capped) -and (Test-NightLimit $result $text $err)
  # A run that dies within 5 minutes without a result line is almost always the usage window being exhausted,
  # whatever the wording: wait like for a limit instead of burning the part's attempts (and the remaining parts).
  $elapsed = ((Get-Date) - $started).TotalMinutes
  if ((-not $ok) -and (-not $result) -and $elapsed -lt 5) { $limit = $true }
  # VM-17: a refused run is not an attempt, so its prompt log must not look like one (the counter counts *.prompt.md)
  if ($limit -and (Test-Path -LiteralPath $promptFile)) { Move-Item -LiteralPath $promptFile -Destination "$base.limit.md" -Force }
  $note = "exit=$code [" + $prof.name + "]"
  if ($result) { $note += (" turns={0} cost=`${1:N2} {2}" -f $result.num_turns, $result.total_cost_usd, $result.subtype) }
  if (-not $ok -and $err) { $e1 = ($err.Trim() -replace '\s+', ' '); $note += ' err=' + $e1.Substring(0, [Math]::Min(200, $e1.Length)) }
  $wait = if ($limit) { Get-NightLimitWait ($text + ' ' + $err) (Get-Date) } else { 0 }
  return @{ ok = $ok; limit = $limit; capped = $capped; wait = $wait; text = ($text + ' ' + $err); note = $note }
}

# ---- main loop ------------------------------------------------------------------------------
try { $Host.UI.RawUI.WindowTitle = "VRG night - $Role" } catch {}
Write-Log ("=== night $Role start; models " + $(if ($Model) { $Model } else { 'per economy.json' }) + "; worktree $Work; parts $Total; parts until " + $PartsDeadline.ToString('HH:mm') + ", close by " + $Deadline.ToString('HH:mm')) 'Cyan'
if ($Role -eq 'quality' -and (Test-Path $QualDone)) { Remove-Item $QualDone -Force }
$LimitStop = ''   # VM-17: the reset time, once the usage limit outlasts the time left for parts
# VZ-09: the run record (tools\driver\runrec.js); not for a dry run or a smoke test
$RunRec = (-not $DryRun) -and (-not $Smoke)
function Step([string]$ev, [hashtable]$more) { if ($RunRec) { Write-NightRun $ev 'night-review' $Role $Deadline $more } }
Step 'start' @{ pid = $PID; total = $Total; branch = ('wt/night-' + $Role) }
$Closing = $false

try {
foreach ($item in $queue) {
  # parts stay done across nights; the closing runs (overview, catchup, summary, synthesis) are per night
  $markName = if ($item.part -or $item.once) { $item.id } else { $item.id + '-' + $Deadline.ToString('yyyyMMdd') }
  if ($Smoke) { $markName = 'smoke-' + $markName }
  $doneMark = Join-Path $StateDir ($markName + '.done')
  if (Test-Path $doneMark) { Write-Log ("skip " + $item.id + " (done earlier)") 'DarkGray'; continue }
  if ($item.final -and -not $Closing) { $Closing = $true; Step 'closing' @{} }

  # VM-16: a part that another live driver has claimed is left to it
  $claim = Join-Path $StateDir ($item.id + '.claim')
  if (-not $DryRun -and (Test-NightLockHeld $claim $PID)) {
    $c = Read-NightLock $claim
    Write-Log ("skip " + $item.id + " (claimed by pid " + $c.pid + ", last beat " + $c.beat + ")") 'Yellow'; continue
  }

  if (-not $item.final) {
    if ((Get-Date) -ge $PartsDeadline) { Write-Log ("deadline: skipping " + $item.id) 'Yellow'; Step 'part-skip' @{ part = $item.id; reason = 'deadline' }; continue }
    if (Test-Path $StopFile) { Write-Log ("STOP file: skipping " + $item.id) 'Yellow'; Step 'part-skip' @{ part = $item.id; reason = 'stop' }; continue }
    if ($LimitStop) { Write-Log ("usage limit until " + $LimitStop + ": skipping " + $item.id) 'Yellow'; Step 'part-skip' @{ part = $item.id; reason = ('limit until ' + $LimitStop) }; continue }
    # VM-18: the budget of the usage window and the hourly pace (both roles' runs count)
    if (-not $DryRun -and -not $Smoke) {
      $held = $false
      while ($true) {
        $g = Invoke-Economy @('gate', '--role', $Role, '--item', $item.id, '--ledger', $Ledger)
        if ($g.go) { break }
        if ((Get-Date).AddMinutes([int]$g.waitMin) -ge $PartsDeadline) { Write-Log ("BUDGET " + $g.reason + ": no time left for " + $item.id) 'Yellow'; $held = $true; break }
        Write-Log ("BUDGET " + $g.reason + " -> waiting " + $g.waitMin + " min") 'Yellow'
        for ($s = 0; $s -lt [int]$g.waitMin -and -not (Test-Path $StopFile); $s++) { Stay-Awake; Start-Sleep -Seconds 60 }
        if (Test-Path $StopFile) { $held = $true; break }
      }
      if ($held) { Step 'part-skip' @{ part = $item.id; reason = 'budget' }; continue }
    }
  } elseif ($Role -eq 'observer' -and -not $DryRun) {
    # wait for QUALITY to close the night (or the deadline) so the briefing sees everything
    while (-not (Test-Path $QualDone) -and (Get-Date) -lt $PartsDeadline -and -not (Test-Path $StopFile)) {
      Stay-Awake; Write-Host ("`r  waiting for quality to finish ... " + (Get-Date -Format 'HH:mm')) -NoNewline; Start-Sleep -Seconds 120
    }
    Write-Host ''
  }

  if (-not $DryRun) { Write-NightLock $claim @{ role = $Role; item = $item.id }; $script:ClaimFile = $claim }
  $script:CurItem = $item.id
  # earlier attempts (this night or a cut-off run, also the first night's logs) count, so a resumed part continues;
  # runs the usage limit refused do not (VM-17, Get-NightAttempts)
  $pat = $item.nn + '-' + $item.id + '-a*.prompt.md'
  $attempt = Get-NightAttempts $LogDir $pat
  $legacyLogs = Join-Path $Main ('.claude\worktrees\night-amends\tools\night\logs\' + $Role)
  $attempt += Get-NightAttempts $legacyLogs $pat
  if ($Smoke -or $DryRun) { $attempt = 0 }
  $fails = 0
  while ($true) {
    $attempt++
    Write-Log ("--> {0} {1}  attempt {2}" -f $item.nn, $item.id, $attempt) 'White'
    Step 'part-start' @{ part = $item.id }
    $r = Invoke-Part $item $attempt
    if ($r.ok) {
      Write-Log ("ok  {0}  {1}" -f $item.id, $r.note) 'Green'
      Step 'part-ok' @{ part = $item.id; note = $r.note }
      if (-not $DryRun) { [IO.File]::WriteAllText($doneMark, (Get-Date -Format s), $Utf8) }
      break
    }
    $hardStop = if ($item.final) { $Deadline.AddMinutes(90) } else { $PartsDeadline }
    if ($r.capped) {
      Write-Log ("CAP  {0}  {1}  (stopped at its budget cap; not retried tonight)" -f $item.id, $r.note) 'Red'
      [IO.File]::WriteAllText((Join-Path $StateDir ($item.id + '.capped')), $r.note, $Utf8)
      Step 'part-fail' @{ part = $item.id; note = ('capped ' + $r.note) }
      break
    }
    if ($r.limit) {
      if (-not $item.final -and (Test-NightLimitOutlasts $r.text (Get-Date) $hardStop)) {
        # VM-17: the limit resets after the parts' time: stop trying parts (each try is a refusal and a log), close the night
        $LimitStop = (Get-NightLimitReset $r.text (Get-Date)).ToString('HH:mm')
        Write-Log ("LIMIT {0}  {1}  -> resets {2}, after the parts' time ({3}): no more parts tonight" -f $item.id, $r.note, $LimitStop, $hardStop.ToString('HH:mm')) 'Yellow'
        [IO.File]::WriteAllText((Join-Path $NightRoot ("state\$Role.ended-" + $Deadline.ToString('yyyyMMdd'))), ('usage limit until ' + $LimitStop), $Utf8)
        Step 'part-limit' @{ part = $item.id; note = ('resets ' + $LimitStop) }
        break
      }
      Write-Log ("LIMIT {0}  {1}  -> waiting {2} min (until {3})" -f $item.id, $r.note, $r.wait, (Get-Date).AddMinutes($r.wait).ToString('HH:mm')) 'Yellow'
      $attempt--   # a limit wait is not a failed attempt
      Step 'part-limit' @{ part = $item.id; wait = $r.wait; note = $r.note }
    } else {
      $fails++
      Write-Log ("FAIL {0}  {1}  (failure {2}/3)" -f $item.id, $r.note, $fails) 'Red'
      Step 'part-fail' @{ part = $item.id; note = $r.note }
      if ($fails -ge 3) { [IO.File]::WriteAllText((Join-Path $StateDir ($item.id + '.failed')), $r.note, $Utf8); break }
    }
    $wait = if ($r.limit) { [int]$r.wait } else { 3 }
    if ((Get-Date).AddMinutes($wait) -ge $hardStop) { Write-Log ("no time left for " + $item.id) 'Yellow'; Step 'part-skip' @{ part = $item.id; reason = 'no time left' }; break }
    for ($s = 0; $s -lt $wait; $s++) { Stay-Awake; Start-Sleep -Seconds 60 }
  }
  if ($script:ClaimFile) { Remove-Item -LiteralPath $script:ClaimFile -Force -ErrorAction SilentlyContinue; $script:ClaimFile = '' }
}

if ($Role -eq 'quality' -and -not $DryRun) { [IO.File]::WriteAllText($QualDone, (Get-Date -Format s), $Utf8) }
if ($Role -eq 'observer' -and -not $DryRun -and -not $Smoke -and -not $Only) {
  # the morning files onto the M12 board, so VRG Mobile lists them (Atadas); waits for the relay until 11:00
  # VZ-08: the night's questions (questions.json in both docs folders) become NGT-Q rows in docs\night-review\DECISIONS.md
  # on main (one file, one commit) and go to the phone's Atnezes with the run's id; then the morning files
  Write-Log 'collecting the night questions (NGT-Q rows)' 'Cyan'
  & node (Join-Path (Split-Path $Here -Parent) 'review\nightq.js') collect --driver night-review --until $Deadline.ToString('yyyy-MM-ddTHH:mm') 2>&1 | ForEach-Object { Write-Log ([string]$_) }
  Write-Log 'pushing the morning files to the phone board' 'Cyan'
  & node (Join-Path (Split-Path $Here -Parent) 'review\push.js') --night --until 11:00 2>&1 | ForEach-Object { Write-Log ([string]$_) }
}
Step 'finish' @{}
Write-Log ("=== night $Role finished") 'Cyan'
} finally {
  if ($script:ClaimFile) { Remove-Item -LiteralPath $script:ClaimFile -Force -ErrorAction SilentlyContinue }
  if ($script:LockTaken) { Exit-NightLock $LockFile }
  [void][VRGNight.Power]::SetThreadExecutionState([uint32]2147483648)  # ES_CONTINUOUS only: allow sleep again
}
