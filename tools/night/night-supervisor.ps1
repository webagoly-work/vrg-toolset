# night-supervisor.ps1 - run every hour by the scheduled task start-night.ps1 registers: if a night driver is gone
# before its night is finished (closed window, crash, reboot), start it again; the done marks make it continue where
# it stopped. Once the night is over (both closing runs done, STOP set, or past the closing time) it removes its task.
# A driver counts as running while its heartbeat lock (<night>\state\<role>.lock, night-lib.ps1) is fresh (VM-16);
# one that stopped for the night on purpose leaves <night>\state\<role>.ended-<yyyyMMdd> and is not restarted (VM-17).
# ASCII only.
#   -Until HH:mm   the night's closing time (passed on to the restarted driver)
#   -TaskName      the scheduled task to remove when the night is over
#   -CloseAt       yyyy-MM-ddTHH:mm, the exact closing time start-night.ps1 computed; a late run after it (the PC
#                  was asleep) then ends the night instead of starting the next one
param([string]$Until = '07:00', [string]$TaskName = '', [string]$CloseAt = '')

$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
. (Join-Path $Here 'night-lib.ps1')
$P = Get-NightPaths $Here
$NightRoot = $P.NightRoot
$Log = Join-Path $NightRoot 'logs\supervisor.log'
New-Item -ItemType Directory -Force -Path (Split-Path $Log) | Out-Null
function Write-Log([string]$m) { $l = (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '  ' + $m; Write-Host $l; Add-Content -Path $Log -Value $l -Encoding ASCII }

# the closing time of the night in progress: today's HH:mm if still ahead, else tomorrow's (a night started at 22:00
# and checked at 02:00 gets today 07:00; checked at 23:00 it gets tomorrow 07:00)
$t = [DateTime]::ParseExact($Until, 'HH:mm', $null)
$deadline = (Get-Date).Date.Add($t.TimeOfDay); if ($deadline -le (Get-Date)) { $deadline = $deadline.AddDays(1) }
if ($CloseAt) { $deadline = [DateTime]::ParseExact($CloseAt, 'yyyy-MM-ddTHH:mm', $null) }
$stamp = $deadline.ToString('yyyyMMdd')
$finished = @{
  quality  = (Test-Path (Join-Path $NightRoot ("state\quality\summary-$stamp.done")))
  observer = (Test-Path (Join-Path $NightRoot ("state\observer\synthesis-$stamp.done")))
}
# a driver that stopped for the night on purpose (VM-17: the usage limit outlasts the parts' time) is not restarted
$ended = @{
  quality  = (Join-Path $NightRoot ("state\quality.ended-$stamp"))
  observer = (Join-Path $NightRoot ("state\observer.ended-$stamp"))
}
$Driver = Join-Path $Here 'run-night.ps1'
$PS = 'powershell -NoProfile -ExecutionPolicy Bypass -NoExit -File "' + $Driver + '"'
$over = $false

if (Test-Path (Join-Path $NightRoot 'state\STOP')) { Write-Log 'STOP is set: nothing restarted'; $over = $true }
elseif ($finished.quality -and $finished.observer) { Write-Log 'both roles finished their night'; $over = $true }
elseif (($deadline - (Get-Date)).TotalMinutes -lt 30) { Write-Log 'less than 30 min to the closing time: nothing restarted'; $over = $true }
else {
  foreach ($role in 'observer', 'quality') {
    # VM-16: alive = a fresh heartbeat in <state>\<role>.lock, not the process list (an elevated driver's command
    # line is hidden from this non-elevated task, which is how night 2 got two drivers per role)
    $lock = Join-Path $NightRoot ("state\$role.lock")
    if (Test-NightLockHeld $lock) { $l = Read-NightLock $lock; Write-Log ("$role driver is running (pid " + $l.pid + ", last beat " + $l.beat + "): left alone"); continue }
    if ($finished[$role]) { Write-Log "$role night already finished: not restarted"; continue }
    if (Test-Path $ended[$role]) { Write-Log ("$role driver stopped for the night (" + [IO.File]::ReadAllText($ended[$role]) + "): not restarted"); continue }
    Write-Log "$role driver is not running: starting it (until $Until)"
    $argLine = "$PS -Role $role -Until $Until"
    if (Test-Path $P.WT) { Start-Process -FilePath $P.WT -ArgumentList @('-w', 'vrg-night', 'new-tab', '--title', "`"NIGHT $role`"", $argLine) }
    else { Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-NoExit', '-File', ('"' + $Driver + '"'), '-Role', $role, '-Until', $Until) }
  }
}
if ($over -and $TaskName) { & schtasks.exe /Delete /TN $TaskName /F | Out-Null; Write-Log "scheduled task $TaskName removed" }
