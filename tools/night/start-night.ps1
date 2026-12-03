# start-night.ps1 - opens the QUALITY and OBSERVER night drivers in two Windows Terminal tabs and registers the hourly
# supervisor. start-night.cmd (START C -> N -> 1) forwards here. ASCII only.
#   start-night.cmd [HH:mm]     closing time, default 07:00 (the morning briefing is ready ~20 min after)
#   -NoOpen                     prepare only (worktrees, supervisor task), open no driver: for a test
#   -NoAnchor                   remove the daily 21:00 anchor run (VM-18) instead of making sure it exists
# Stop gently: create <work root>\night\state\STOP.
param([string]$Until = '07:00', [switch]$NoOpen, [switch]$NoAnchor)

$ErrorActionPreference = 'Stop'
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
. (Join-Path $Here 'night-lib.ps1')
$P = Get-NightPaths $Here
$Git = $P.Git
Write-Host ("VRG night: main checkout " + $P.Main + ", state " + $P.NightRoot)

# the two worktrees: created from main when missing; a night branch that main already contains (the morning merge
# took it) moves up to main, so the next night starts from the merged code. Uncommitted work in it stays.
foreach ($role in 'quality', 'observer') {
  $wt = Join-Path $P.Main ('.claude\worktrees\night-' + $role)
  $br = 'wt/night-' + $role
  if (-not (Test-Path (Join-Path $wt '.git'))) {
    & $Git -C $P.Main worktree add -b $br ('.claude/worktrees/night-' + $role) main
    continue
  }
  & $Git -C $P.Main merge-base --is-ancestor $br main 2>$null
  if ($LASTEXITCODE -eq 0 -and (& $Git -C $P.Main rev-parse $br) -ne (& $Git -C $P.Main rev-parse main)) {
    & $Git -C $wt merge --ff-only -q main
    if ($LASTEXITCODE -eq 0) { Write-Host "$br moved up to main" } else { Write-Host "$br could not move up to main (left as it is)" }
  }
}

$stop = Join-Path $P.NightRoot 'state\STOP'
if (Test-Path $stop) { Remove-Item $stop -Force }

# the hourly supervisor, from one hour after the start until the closing time, then it removes itself
$t = [DateTime]::ParseExact($Until, 'HH:mm', $null)
$close = (Get-Date).Date.Add($t.TimeOfDay); if ($close -le (Get-Date)) { $close = $close.AddDays(1) }
$taskName = 'VRG night supervisor'
$first = (Get-Date).AddHours(1)
if ($first -lt $close.AddMinutes(-30)) {
  $sup = Join-Path $Here 'night-supervisor.ps1'
  $arg = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $sup + '" -Until ' + $Until +
         ' -TaskName "' + $taskName + '" -CloseAt ' + $close.ToString('yyyy-MM-ddTHH:mm')
  $action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $arg
  $trigger = New-ScheduledTaskTrigger -Once -At $first -RepetitionInterval (New-TimeSpan -Hours 1) -RepetitionDuration ($close - $first)
  $settings = New-ScheduledTaskSettingsSet -WakeToRun -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 10)
  Unregister-ScheduledTask -TaskName $taskName -Confirm:$false -ErrorAction SilentlyContinue
  Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Settings $settings -Description 'VRG night: restarts a missing night driver (tools\night)' | Out-Null
  Write-Host ("supervisor: hourly from " + $first.ToString('HH:mm') + " until " + $close.ToString('HH:mm'))
}

# VM-18: the anchor run, a one-line run every day at the economy's anchor time (21:00), so the usage windows start
# there (21:00-02:00, 02:00-07:00) and the Founder's 07:00 window starts fresh. Daily, because it has to happen before
# the night starts: a night started at 22:30 would otherwise anchor its windows at 22:30 and eat into the morning.
# It does not wake the PC. -NoAnchor removes the task.
$eco = [IO.File]::ReadAllText((Join-Path $Here 'economy.json'), [Text.Encoding]::UTF8) | ConvertFrom-Json
if ($eco.format -ne 'vrg-night-economy') { throw "economy.json: unknown format '$($eco.format)'" }
$anchorTask = 'VRG night anchor'
if ($NoAnchor) {
  Unregister-ScheduledTask -TaskName $anchorTask -Confirm:$false -ErrorAction SilentlyContinue
  Write-Host 'anchor run removed'
} elseif (-not (Get-ScheduledTask -TaskName $anchorTask -ErrorAction SilentlyContinue)) {
  $anchorAt = (Get-Date).Date.Add(([DateTime]::ParseExact([string]$eco.windows.anchor, 'HH:mm', $null)).TimeOfDay)
  $arg = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + (Join-Path $Here 'night-anchor.ps1') + '"'
  Register-ScheduledTask -TaskName $anchorTask -Action (New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $arg) `
    -Trigger (New-ScheduledTaskTrigger -Daily -At $anchorAt) `
    -Settings (New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 5)) `
    -Description 'VRG night: one tiny run that anchors the usage windows (tools\night\economy.json); start-night -NoAnchor removes it' | Out-Null
  Write-Host ("anchor run registered: daily at " + $anchorAt.ToString('HH:mm'))
}

if ($NoOpen) { Write-Host 'prepared only (-NoOpen)'; return }
$PS = 'powershell -NoProfile -ExecutionPolicy Bypass -NoExit -File'
$drv = Join-Path $Here 'run-night.ps1'
if (Test-Path $P.WT) {
  Start-Process -FilePath $P.WT -ArgumentList @('-w', 'vrg-night',
    'new-tab', '--title', '"NIGHT observer"', '-d', ('"' + $Here + '"'), $PS, ('"' + $drv + '"'), '-Role', 'observer', '-Until', $Until, ';',
    'new-tab', '--title', '"NIGHT quality"', '-d', ('"' + $Here + '"'), $PS, ('"' + $drv + '"'), '-Role', 'quality', '-Until', $Until)
} else {
  foreach ($role in 'observer', 'quality') {
    Start-Process -FilePath 'powershell.exe' -WorkingDirectory $Here -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-NoExit', '-File', ('"' + $drv + '"'), '-Role', $role, '-Until', $Until)
  }
}
Write-Host 'both drivers started'
