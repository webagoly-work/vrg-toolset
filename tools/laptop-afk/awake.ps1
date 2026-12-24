<#
  awake.ps1 - keeps the laptop awake while an AFK dev run is on, and puts everything back at the end.

    awake.ps1 start [-Hours 10]   on mains only: hold idle sleep and display-off, set the lid (mains) to "do nothing"
    awake.ps1 status              is it held, until when, did the laptop sleep in between
    awake.ps1 stop                end the hold, put the old lid setting back
    awake.ps1 repair              after a crash or a restart: put the old lid setting back if no hold is running

  It changes one Windows setting: the lid action on mains of the active power plan. The old value is saved first
  (%LOCALAPPDATA%\VRG\laptop-afk\awake.json). The battery value is never touched: on battery a closed lid still sleeps.
  It cannot stop: the power button, "Sleep" picked by hand, an empty battery, a heat shutdown, a Windows Update restart.
  It runs only on the computer named in laptop.json. -TestCfg / -StateDir are for the self-test (a fake powercfg).
#>
param(
  [Parameter(Position = 0)][ValidateSet('start', 'status', 'stop', 'repair', 'hold')][string]$Cmd = 'status',
  [double]$Hours = 0, [string]$StateDir, [string]$TestCfg, [int]$TickSeconds = 15
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'afk-lib.ps1')
$Cfg = Get-AfkConfig
if (-not $StateDir) { $StateDir = Get-AfkStateDir }
$StateFile = Join-Path $StateDir 'awake.json'
$StopFile = Join-Path $StateDir 'awake.stop'
$BeatFile = Join-Path $StateDir 'awake-beats.log'
$EventFile = Join-Path $StateDir 'awake-events.log'
$Test = [bool]$TestCfg

if (-not $Test -and $Cmd -ne 'status' -and -not (Test-AfkLaptop $Cfg)) {
  Write-Host "REFUSED: this computer is $env:COMPUTERNAME, the script is for $($Cfg.computer). Nothing was changed."; exit 2
}

function Invoke-Cfg([string[]]$CfgArgs) {
  if ($Test) { $out = & $TestCfg @CfgArgs } else { $out = & "$env:SystemRoot\System32\powercfg.exe" @CfgArgs }
  if (-not $Test -and $LASTEXITCODE) { throw "powercfg $($CfgArgs -join ' ') failed ($LASTEXITCODE)" }
  return , @($out | ForEach-Object { [string]$_ })
}
function Get-Lid([string]$Scheme) { ConvertFrom-PowerCfgValue (Invoke-Cfg @('/qh', $Scheme, 'SUB_BUTTONS', 'LIDACTION')) }
function Set-LidMains([string]$Scheme, [int]$Value) {
  [void](Invoke-Cfg @('/setacvalueindex', $Scheme, 'SUB_BUTTONS', 'LIDACTION', "$Value"))
  # re-activate only the plan that is active now, so a plan the person switched to meanwhile stays
  if ((ConvertFrom-PowerCfgScheme (Invoke-Cfg @('/getactivescheme'))) -eq $Scheme) { [void](Invoke-Cfg @('/setactive', $Scheme)) }
}
function Add-Event([string]$Text) {
  New-Item -ItemType Directory -Force -Path $StateDir | Out-Null
  Add-Content -LiteralPath $EventFile -Value ((Get-Date).ToString('s') + '  ' + $Text) -Encoding ASCII
}
# the holder is alive when its process id exists and started when we noted it (ids are reused after a restart)
function Test-Holder($State) {
  if (-not $State -or -not $State.holderPid) { return $false }
  $p = Get-Process -Id $State.holderPid -ErrorAction SilentlyContinue
  if (-not $p) { return $false }
  return ([Math]::Abs(($p.StartTime - [datetime]$State.holderStarted).TotalSeconds) -lt 5)
}
function Restore-Lid($State) {
  $now = Get-Lid $State.scheme
  if ($null -eq $now) { throw "Cannot read the lid setting back. Old value on mains: $($State.lidAc). State kept: $StateFile" }
  if ($now.ac -eq 0 -and $State.lidAc -ne 0) {
    Set-LidMains $State.scheme $State.lidAc
    $back = Get-Lid $State.scheme
    if ($back.ac -ne $State.lidAc) { throw "The lid setting did not go back to $($State.lidAc). State kept: $StateFile" }
    Add-Event "lid (mains) put back to $($State.lidAc)"
  } elseif ($now.ac -ne 0) { Add-Event "lid (mains) is $($now.ac), changed by someone else during the run: left alone" }
  Remove-Item -LiteralPath $StateFile -Force
}

switch ($Cmd) {
  'start' {
    if ($Hours -le 0) { $Hours = $Cfg.run.defaultHours }
    if ($Hours -gt $Cfg.run.maxHours) { Write-Host "REFUSED: at most $($Cfg.run.maxHours) hours."; exit 2 }
    $old = Read-AfkJson $StateFile 'vrg-afk-awake'
    if ($old) {
      if (Test-Holder $old) { Write-Host "Already held until $($old.until). Run 'stop' first to change it."; exit 0 }
      Write-Host 'A run before this one did not end cleanly: putting its lid setting back first.'; Restore-Lid $old
    }
    if (-not $Test -and -not (Get-AfkPower).onMains) { Write-Host 'REFUSED: on battery. Plug the laptop in, then start again.'; exit 2 }
    $scheme = ConvertFrom-PowerCfgScheme (Invoke-Cfg @('/getactivescheme'))
    if (-not $scheme) { throw 'Cannot read the active power plan. Nothing was changed.' }
    $lid = Get-Lid $scheme
    if ($null -eq $lid) { throw 'Cannot read the lid setting. Nothing was changed.' }
    New-Item -ItemType Directory -Force -Path $StateDir | Out-Null
    Remove-Item -LiteralPath $StopFile, $BeatFile -Force -ErrorAction SilentlyContinue
    $state = [ordered]@{ format = 'vrg-afk-awake'; version = 1; started = (Get-Date).ToString('s'); until = (Get-Date).AddHours($Hours).ToString('s')
      scheme = $scheme; lidAc = $lid.ac; holderPid = 0; holderStarted = '' }
    Write-AfkJson $StateFile $state          # the old value is on disk before anything changes
    try {
      if ($lid.ac -ne 0) { Set-LidMains $scheme 0 }
      $a = '-NoProfile -ExecutionPolicy Bypass -File "{0}" hold -StateDir "{1}" -TickSeconds {2}' -f $PSCommandPath, $StateDir, $TickSeconds
      if ($Test) { $a += ' -TestCfg "{0}"' -f $TestCfg }
      $p = Start-Process powershell.exe -ArgumentList $a -WindowStyle Hidden -PassThru
      $state.holderPid = $p.Id; $state.holderStarted = $p.StartTime.ToString('o')
      Write-AfkJson $StateFile $state
      $t = (Get-Date).AddSeconds(20)
      while (-not (Test-Path -LiteralPath $BeatFile) -and (Get-Date) -lt $t) { Start-Sleep -Milliseconds 200 }
      if (-not (Test-Path -LiteralPath $BeatFile)) { throw 'The holder did not start.' }
    } catch {
      $why = $_
      if ($p -and -not $p.HasExited) { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue }
      if (Test-Path -LiteralPath $StateFile) { Restore-Lid ([pscustomobject]$state) }
      throw $why
    }
    Add-Event "held until $($state.until), lid (mains) $($lid.ac) -> 0"
    Write-Host "AWAKE until $($state.until). Lid on mains: do nothing (was $($lid.ac)). Keep it on a hard, open surface."
  }

  'hold' {   # started by 'start' in a hidden window; ends at the time limit, on the stop file, or after the battery grace
    if (-not ('AfkPower' -as [type])) {
      Add-Type -TypeDefinition 'using System.Runtime.InteropServices; public static class AfkPower { [DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint f); }'
    }
    $clear = [uint32]2147483648                      # ES_CONTINUOUS
    $keep = [uint32]($clear + 1 + 2)                 # + ES_SYSTEM_REQUIRED + ES_DISPLAY_REQUIRED
    if ($Test) { $keep = $clear }                    # the self-test never holds the computer it runs on
    $s = $null; $batterySince = $null; $lastBeat = [datetime]::MinValue; $reason = 'time limit'
    try {
      while ($true) {
        if (Test-Path -LiteralPath $StopFile) { $reason = 'stop'; break }
        $s = Read-AfkJson $StateFile 'vrg-afk-awake'
        if (-not $s) { $reason = 'state file gone'; break }
        if ((Get-Date) -ge [datetime]$s.until) { break }
        $mains = if ($Test) { $true } else { (Get-AfkPower).onMains }
        if ($mains) { if ($batterySince) { Add-Event 'mains back'; $batterySince = $null } }
        elseif (-not $batterySince) { $batterySince = Get-Date; Add-Event "ON BATTERY: the hold ends in $($Cfg.run.batteryGraceMinutes) min unless mains returns" }
        $expired = $batterySince -and ((Get-Date) - $batterySince).TotalMinutes -ge $Cfg.run.batteryGraceMinutes
        [void][AfkPower]::SetThreadExecutionState($(if ($expired) { $clear } else { $keep }))
        if (((Get-Date) - $lastBeat).TotalSeconds -ge 60) {
          $lastBeat = Get-Date; Add-Content -LiteralPath $BeatFile -Value ($lastBeat.ToString('s') + $(if ($mains) { ' mains' } else { ' battery' })) -Encoding ASCII
        }
        Start-Sleep -Seconds $TickSeconds
      }
    } finally {
      [void][AfkPower]::SetThreadExecutionState($clear)
      if ($s -and (Test-Path -LiteralPath $StateFile)) { Restore-Lid $s }
      Remove-Item -LiteralPath $StopFile -Force -ErrorAction SilentlyContinue
      Add-Event "hold ended: $reason"
    }
  }

  'stop' {
    $s = Read-AfkJson $StateFile 'vrg-afk-awake'
    if (-not $s) { Write-Host 'Not held. Nothing to undo.'; exit 0 }
    if (Test-Holder $s) {
      Set-Content -LiteralPath $StopFile -Value 'stop' -Encoding ASCII
      $t = (Get-Date).AddSeconds($TickSeconds + 20)
      while ((Test-Path -LiteralPath $StateFile) -and (Get-Date) -lt $t) { Start-Sleep -Milliseconds 300 }
    }
    if (Test-Path -LiteralPath $StateFile) { Restore-Lid $s }
    Write-Host "Released. Lid on mains is $($s.lidAc) again."
  }

  'repair' {
    $s = Read-AfkJson $StateFile 'vrg-afk-awake'
    if (-not $s) { Write-Host 'Nothing to repair.'; exit 0 }
    if (Test-Holder $s) { Write-Host "A hold is running until $($s.until). Use 'stop'."; exit 0 }
    Restore-Lid $s; Write-Host "Repaired. Lid on mains is $($s.lidAc) again."
  }

  'status' {
    $s = Read-AfkJson $StateFile 'vrg-afk-awake'
    if (-not $s) { Write-Host 'NOT HELD: normal Windows sleep rules apply.' }
    elseif (Test-Holder $s) { Write-Host "HELD until $($s.until) (since $($s.started))." }
    else { Write-Host "BROKEN: the holder is gone, the lid setting is still changed. Run: awake.ps1 repair" }
    if (Test-Path -LiteralPath $BeatFile) {
      $beats = @(Get-Content -LiteralPath $BeatFile | Where-Object { $_ } | ForEach-Object { [datetime]($_ -split ' ')[0] })
      $gaps = Get-HeartbeatGaps $beats
      if ($gaps.Count) { $gaps | ForEach-Object { Write-Host ("GAP {0} -> {1} ({2} min): asleep or stopped" -f $_.from.ToString('s'), $_.to.ToString('s'), $_.minutes) } }
      else { Write-Host "No gap in $($beats.Count) heartbeat(s)." }
    }
    if (Test-Path -LiteralPath $EventFile) { Get-Content -LiteralPath $EventFile -Tail 4 | ForEach-Object { Write-Host "  $_" } }
    if ($s -and -not (Test-Holder $s)) { exit 1 }
  }
}
