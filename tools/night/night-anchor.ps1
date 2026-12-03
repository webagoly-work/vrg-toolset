# night-anchor.ps1 - VM-18: one tiny run at the economy's anchor time (economy.json windows.anchor, 21:00), so the usage
# windows run 21:00-02:00 and 02:00-07:00 and the Founder's 07:00 window starts fresh. start-night.ps1 registers it as a
# one-shot scheduled task when the anchor time is still ahead. Costs a cent or two (Haiku, one line). ASCII only.
$ErrorActionPreference = 'Stop'
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
. (Join-Path $Here 'night-lib.ps1')
$P = Get-NightPaths $Here
$Log = Join-Path $P.NightRoot 'logs\anchor.log'
New-Item -ItemType Directory -Force -Path (Split-Path $Log) | Out-Null
$out = & cmd.exe /d /s /c 'echo Reply with the single word OK.| claude -p --model haiku --max-budget-usd 0.2 2>&1'
$line = (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '  anchor run: ' + (($out -join ' ') -replace '\s+', ' ').Trim()
Add-Content -Path $Log -Value $line -Encoding ASCII
Write-Host $line
