<#
  check-laptop.ps1 - is the laptop ready for an AFK dev run? Read-only: it changes nothing and reads no sign-in data.

    powershell -NoProfile -ExecutionPolicy Bypass -File tools\laptop-afk\check-laptop.ps1

  FAIL = do not leave yet, WARN = know about it, HAND = only a person can check it. Exit code 1 when something FAILs.
#>
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'afk-lib.ps1')
$Cfg = Get-AfkConfig
$script:bad = 0
function Say($Kind, $Text) { if ($Kind -eq 'FAIL') { $script:bad++ }; Write-Host ('{0,-5}{1}' -f $Kind, $Text) }
function Try-Out([scriptblock]$Do) { $ErrorActionPreference = 'Continue'; try { return , @(& $Do 2>$null | ForEach-Object { [string]$_ }) } catch { return , @() } }
$powercfg = "$env:SystemRoot\System32\powercfg.exe"
$repo = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent

Write-Host 'Computer'
if (Test-AfkLaptop $Cfg) { Say 'OK' $env:COMPUTERNAME } else { Say 'FAIL' "this is $env:COMPUTERNAME, not $($Cfg.computer)" }
$os = Get-CimInstance Win32_OperatingSystem
$free = [int]($os.FreePhysicalMemory / 1024)
$need = $Cfg.memory.holdMB + $Cfg.memory.perLineMB
$lines = [Math]::Max(0, [Math]::Min($Cfg.maxLines, [int][Math]::Floor(($free - $Cfg.memory.holdMB) / $Cfg.memory.perLineMB)))
Say $(if ($free -ge $need) { 'OK' } else { 'FAIL' }) "$free MB memory free: room for $lines more line(s) (at most $($Cfg.maxLines))"
$gb = [int]((Get-PSDrive ($repo.Substring(0, 1))).Free / 1GB)
Say $(if ($gb -ge $Cfg.disk.minFreeGB) { 'OK' } else { 'FAIL' }) "$gb GB free on $($repo.Substring(0, 2))"
$reboot = (Test-Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\WindowsUpdate\Auto Update\RebootRequired') -or (Test-Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Component Based Servicing\RebootPending')
Say $(if ($reboot) { 'FAIL' } else { 'OK' }) $(if ($reboot) { 'Windows waits for a restart: restart now, not during the run' } else { 'no restart pending' })
Say 'INFO' "up since $($os.LastBootUpTime.ToString('s'))"

Write-Host 'Power'
$p = Get-AfkPower
Say $(if ($p.onMains) { 'OK' } else { 'FAIL' }) $(if ($p.onMains) { "on mains, battery $($p.percent)%" } else { "on battery, $($p.percent)%" })
if (-not $p.battery) { Say 'WARN' 'no battery seen: a power cut stops the run' }
$scheme = ConvertFrom-PowerCfgScheme (Try-Out { & $powercfg /getactivescheme })
$sleep = ConvertFrom-PowerCfgValue (Try-Out { & $powercfg /q $scheme SUB_SLEEP STANDBYIDLE })
$hib = ConvertFrom-PowerCfgValue (Try-Out { & $powercfg /qh $scheme SUB_SLEEP HIBERNATEIDLE })
$lid = ConvertFrom-PowerCfgValue (Try-Out { & $powercfg /qh $scheme SUB_BUTTONS LIDACTION })
$awake = Read-AfkJson (Join-Path (Get-AfkStateDir) 'awake.json') 'vrg-afk-awake'
$held = $false
if ($awake -and $awake.holderPid) { $h = Get-Process -Id $awake.holderPid -ErrorAction SilentlyContinue; $held = $h -and [Math]::Abs(($h.StartTime - [datetime]$awake.holderStarted).TotalSeconds) -lt 5 }
if ($held) { Say 'OK' "awake.ps1 holds the laptop awake until $($awake.until)" }
elseif ($awake) { Say 'FAIL' 'an earlier hold did not end cleanly: run awake.ps1 repair' }
else { Say 'WARN' 'awake.ps1 is not running: start it before you leave' }
if ($sleep) { Say 'INFO' "without the hold it sleeps after $([int]($sleep.ac / 60)) min on mains, $([int]($sleep.dc / 60)) min on battery (0 = never)" }
if ($hib) { Say 'INFO' "without the hold it hibernates after $([int]($hib.ac / 60)) min on mains, $([int]($hib.dc / 60)) min on battery (0 = never)" }
if ($lid) { $names = 'do nothing', 'sleep', 'hibernate', 'shut down'; Say 'INFO' "closed lid: $($names[$lid.ac]) on mains, $($names[$lid.dc]) on battery" }

Write-Host 'Programs'
$claude = @(Get-Command claude -All -CommandType Application -ErrorAction SilentlyContinue)
$dirs = @($claude | ForEach-Object { Split-Path $_.Source } | Select-Object -Unique)
if (-not $claude.Count) { Say 'FAIL' 'claude is not on the PATH' }
else {
  if ($dirs.Count -gt 1) { Say 'WARN' "$($dirs.Count) claude installs on the PATH; the first one runs: $($dirs[0])" }
  $m = [regex]::Match((Try-Out { claude --version }) -join ' ', '\d+\.\d+\.\d+')
  if ($m.Success -and [version]$m.Value -ge [version]'2.1.321') { Say 'OK' "Claude Code $($m.Value)" } else { Say 'FAIL' "Claude Code '$($m.Value)': 2.1.321 or newer is needed (claude update)" }
}
foreach ($t in 'git', 'node', 'wt') {
  if (Get-Command $t -ErrorAction SilentlyContinue) { Say 'OK' $t } else { Say $(if ($t -eq 'wt') { 'WARN' } else { 'FAIL' }) "$t is not on the PATH" }
}
foreach ($s in 'dev-night', 'torony') {
  if (Test-Path (Join-Path $env:USERPROFILE ".claude\skills\$s\SKILL.md")) { Say 'OK' "skill $s" } else { Say 'FAIL' "skill $s is not installed" }
}

Write-Host 'Repository'
Say 'INFO' $repo
$branch = (Try-Out { git -C $repo rev-parse --abbrev-ref HEAD }) -join ''
$dirty = (Try-Out { git -C $repo status --porcelain }).Count
$unpushed = (Try-Out { git -C $repo log --branches --not --remotes=origin --format=%h }).Count
Say 'INFO' "branch $branch"
Say $(if ($dirty) { 'WARN' } else { 'OK' }) "$dirty uncommitted file(s)"
Say $(if ($unpushed) { 'WARN' } else { 'OK' }) "$unpushed commit(s) only on this computer (all branches)"

Write-Host 'Network'
foreach ($h in 'api.anthropic.com', 'github.com') {
  $c = New-Object Net.Sockets.TcpClient
  try { if ($c.ConnectAsync($h, 443).Wait(5000)) { Say 'OK' "$h answers" } else { Say 'FAIL' "$h does not answer" } } catch { Say 'FAIL' "$h does not answer" } finally { $c.Dispose() }
}
foreach ($s in $Cfg.servers) {
  if (-not $s.port) { Say 'HAND' "$($s.name)"; continue }
  $up = @(Get-NetTCPConnection -State Listen -LocalPort $s.port -ErrorAction SilentlyContinue).Count
  Say $(if ($up) { 'OK' } else { 'WARN' }) "$($s.name), port $($s.port): $(if ($up) { 'running' } else { 'not running' })"
}

Write-Host 'By hand'
Say 'HAND' '/config: both "Push when ..." rows are on; a test push reached the phone'
Say 'HAND' "$($Cfg.tower) shows online in the Claude app, and a permission test was answered from the phone"
Say 'HAND' 'Windows Update: paused, or active hours cover the run'
Say 'HAND' 'the laptop stands on a hard, open surface; the charger sits firmly'
Write-Host $(if ($script:bad) { "`nNOT READY: $($script:bad) problem(s)." } else { "`nREADY, once the HAND lines are done." })
exit [int]($script:bad -gt 0)
