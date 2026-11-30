# night-supervisor.ps1 - run once by a scheduled task: if a night driver is gone before its night is finished
# (closed window, crash, reboot), start it again; the done marks make it continue where it stopped. ASCII only.
#   -Until HH:mm   the night's closing time (passed on to the restarted driver)
#   -TaskName      the scheduled task to remove when done (one-shot)
param([string]$Until = '07:00', [string]$TaskName = '')

$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
$NightRoot = 'H:\VRG\Full\night'
$Log = Join-Path $NightRoot 'logs\supervisor.log'
New-Item -ItemType Directory -Force -Path (Split-Path $Log) | Out-Null
function Write-Log([string]$m) { $l = (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '  ' + $m; Write-Host $l; Add-Content -Path $Log -Value $l -Encoding ASCII }

$t = [DateTime]::ParseExact($Until, 'HH:mm', $null)
$deadline = (Get-Date).Date.Add($t.TimeOfDay); if ($deadline -le (Get-Date)) { $deadline = $deadline.AddDays(1) }
$stamp = $deadline.ToString('yyyyMMdd')
$finished = @{
  quality  = (Test-Path (Join-Path $NightRoot ("state\quality\summary-$stamp.done")))
  observer = (Test-Path (Join-Path $NightRoot ("state\observer\synthesis-$stamp.done")))
}
$procs = Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -like '*run-night.ps1*' }
$PS = 'powershell -NoProfile -ExecutionPolicy Bypass -NoExit -File "' + (Join-Path $Here 'run-night.ps1') + '"'
$WT = 'H:\VRG\Full\tools\terminal\wt.exe'

if (Test-Path (Join-Path $NightRoot 'state\STOP')) { Write-Log 'STOP is set: nothing restarted' }
else {
  foreach ($role in 'observer', 'quality') {
    $alive = @($procs | Where-Object { $_.CommandLine -like "*-Role $role*" }).Count -gt 0
    if ($alive) { Write-Log "$role driver is running: left alone"; continue }
    if ($finished[$role]) { Write-Log "$role night already finished: not restarted"; continue }
    Write-Log "$role driver is not running: starting it (until $Until)"
    $argLine = "$PS -Role $role -Until $Until"
    if (Test-Path $WT) { Start-Process -FilePath $WT -ArgumentList @('-w', 'vrg-night', 'new-tab', '--title', "`"NIGHT $role`"", $argLine) }
    else { Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-NoExit', '-File', (Join-Path $Here 'run-night.ps1'), '-Role', $role, '-Until', $Until) }
  }
}
if ($TaskName) { & schtasks.exe /Delete /TN $TaskName /F | Out-Null; Write-Log "scheduled task $TaskName removed" }
