<#
  selftest.ps1 - the laptop AFK scripts without the laptop: a fake powercfg, throwaway windows off the screen, no picture.
  Changes no power setting and captures nothing.

    powershell -NoProfile -ExecutionPolicy Bypass -File tools\laptop-afk\test\selftest.ps1
#>
$ErrorActionPreference = 'Stop'
$dir = Split-Path $PSScriptRoot -Parent
. (Join-Path $dir 'afk-lib.ps1')
$cfg = Get-AfkConfig
$fails = 0; $n = 0
function Check($name, $ok) { $script:n++; if ($ok) { "  ok   $name" } else { $script:fails++; "  FAIL $name" } }
$tmp = Join-Path $env:TEMP ('VRG\afk-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Force -Path $tmp | Out-Null
$ps = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
function Run($file, [string[]]$a) { $out = & $ps -NoProfile -ExecutionPolicy Bypass -File (Join-Path $dir $file) @a; $script:code = $LASTEXITCODE; return ($out -join "`n") }
$started = @()

try {
  'scripts are ASCII'
  foreach ($f in Get-ChildItem $dir -Recurse -Include *.ps1, *.json) { Check $f.Name (-not ([IO.File]::ReadAllBytes($f.FullName) | Where-Object { $_ -gt 127 })) }

  'power listing, in any Windows language'
  $v = ConvertFrom-PowerCfgValue @('Lehetseges index: 000', 'AC: 0x00000001', 'DC: 0x00000002')
  Check 'mains and battery value' ($v.ac -eq 1 -and $v.dc -eq 2)
  Check 'an unreadable listing gives nothing' ($null -eq (ConvertFrom-PowerCfgValue @('?')))

  'heartbeat'
  $t0 = [datetime]'2026-12-24T20:00:00'
  $g = Get-HeartbeatGaps @($t0, $t0.AddMinutes(1), $t0.AddMinutes(41), $t0.AddMinutes(42))
  Check 'one gap of 40 minutes' ($g.Count -eq 1 -and $g[0].minutes -eq 40)

  'grid'
  foreach ($c in 1..12) {
    $cells = Get-GridCells $c 0 0 1920 1200 6
    $bad = $false
    for ($i = 0; $i -lt $c; $i++) {
      $a = $cells[$i]; if ($a.x -lt 0 -or $a.y -lt 0 -or $a.x + $a.w -gt 1920 -or $a.y + $a.h -gt 1200 -or $a.w -lt 100) { $bad = $true }
      for ($j = $i + 1; $j -lt $c; $j++) { $b = $cells[$j]
        if ($a.x -lt $b.x + $b.w -and $b.x -lt $a.x + $a.w -and $a.y -lt $b.y + $b.h -and $b.y -lt $a.y + $a.h) { $bad = $true } }
    }
    Check "$c window(s): $($cells.Count) cells, inside, no overlap" ($cells.Count -eq $c -and -not $bad)
  }
  $cap = Get-GridCapacity 1920 1200 1.0 $cfg.grid
  "       readable at 1920x1200, scale 1.0: $($cap.count); 1.25: $((Get-GridCapacity 1920 1200 1.25 $cfg.grid).count); 1.5: $((Get-GridCapacity 1920 1200 1.5 $cfg.grid).count)"
  $pages = Split-Pages @(1..5) 4
  Check '5 windows, 4 per page: 2 pages' ($pages.Count -eq 2 -and @($pages[0]).Count -eq 4 -and @($pages[1]).Count -eq 1)

  'which windows'
  $state = Join-Path $tmp 'dn\state\2026-12-24'; New-Item -ItemType Directory -Force -Path $state | Out-Null
  [IO.File]::WriteAllText((Join-Path $state 'devlines.json'), '[{"code":"Aa","label":"Aa (one)","status":"active"},{"code":"Bb","label":"Bb (two)","status":"archived"}]')
  $tt = Get-DevTitles (Join-Path $tmp 'dn') $cfg
  Check 'active line and Tower in, archived out' ($tt -ccontains 'Aa (one)' -and $tt -ccontains $cfg.towerLabel -and $tt -cnotcontains 'Bb (two)')
  Check 'same title in a browser is not a dev window' (-not (Test-DevWindow 'Aa (one)' 'chrome' $tt))
  Check 'part of a title is not enough' (-not (Test-DevWindow 'mail about Aa (one)' 'WindowsTerminal' $tt))

  'awake, with a fake powercfg'
  $fake = Join-Path $tmp 'fakecfg.ps1'; $lid = Join-Path $tmp 'lid.txt'; $sd = Join-Path $tmp 'state'
  Set-Content $lid '1' -Encoding ASCII
  Set-Content $fake -Encoding ASCII -Value @'
$lid = Join-Path $PSScriptRoot 'lid.txt'
switch ($args[0]) {
  '/getactivescheme' { 'Scheme: 11111111-2222-3333-4444-555555555555  (Test)' }
  '/qh' { 'AC: 0x0000000' + (Get-Content $lid); 'DC: 0x00000001' }
  '/setacvalueindex' { Set-Content $lid $args[4] -Encoding ASCII }
  '/setactive' { }
  default { throw "unexpected: $args" }
}
'@
  $common = @('-StateDir', $sd, '-TestCfg', $fake, '-TickSeconds', '1')
  $o = Run 'awake.ps1' (@('start', '-Hours', '1') + $common)
  Check 'start: lid on mains is "do nothing"' ($code -eq 0 -and $o -match 'AWAKE until' -and (Get-Content $lid) -eq '0')
  $o = Run 'awake.ps1' (@('status') + $common); Check 'status: held' ($code -eq 0 -and $o -match 'HELD until')
  $o = Run 'awake.ps1' (@('start') + $common); Check 'a second start changes nothing' ($o -match 'Already held')
  $o = Run 'awake.ps1' (@('stop') + $common); Check 'stop: old lid setting back' ($code -eq 0 -and (Get-Content $lid) -eq '1' -and -not (Test-Path (Join-Path $sd 'awake.json')))
  [void](Run 'awake.ps1' (@('start', '-Hours', '1') + $common))
  $holder = (Get-Content (Join-Path $sd 'awake.json') -Raw | ConvertFrom-Json).holderPid
  Stop-Process -Id $holder -Force; Start-Sleep -Milliseconds 500
  $o = Run 'awake.ps1' (@('status') + $common); Check 'crash: status says BROKEN' ($code -eq 1 -and $o -match 'BROKEN')
  $o = Run 'awake.ps1' (@('repair') + $common); Check 'crash: repair puts the lid back' ($code -eq 0 -and (Get-Content $lid) -eq '1')
  [void](Run 'awake.ps1' (@('start', '-Hours', '0.002') + $common)); $t = (Get-Date).AddSeconds(25)
  while ((Test-Path (Join-Path $sd 'awake.json')) -and (Get-Date) -lt $t) { Start-Sleep -Milliseconds 300 }
  Check 'the time limit ends the hold and restores' ((Get-Content $lid) -eq '1' -and -not (Test-Path (Join-Path $sd 'awake.json')))

  if (-not (Test-AfkLaptop $cfg)) {
    'on another computer'
    $o = Run 'awake.ps1' @('start', '-StateDir', $sd); Check 'awake refuses' ($code -eq 2 -and $o -match 'REFUSED')
    $o = Run 'grid.ps1' @('show'); Check 'grid refuses' ($code -eq 2 -and $o -match 'REFUSED')
  }

  'grid move and put back, throwaway windows off the screen'
  $names = 1..3 | ForEach-Object { "afk-test-$PID-$_" }
  foreach ($x in $names) {
    $started += Start-Process $ps -WindowStyle Minimized -PassThru -ArgumentList "-NoProfile -Command `"`$Host.UI.RawUI.WindowTitle='$x'; Start-Sleep 60`""
  }
  Start-Sleep -Seconds 4
  $grid = Join-Path $dir 'grid.ps1'
  $list = "'" + ($names -join "','") + "'"
  $o = (& $ps -NoProfile -ExecutionPolicy Bypass -Command "& '$grid' show -OnePage -TestTitles $list -TestArea -9000,-9000,1920,1200") -join "`n"
  $o -split "`n" | ForEach-Object { "       $_" }
  Check '3 windows found, moved, put back' ($o -match '3 dev window' -and $o -match '3 window\(s\) put back, 0 not')
} finally {
  foreach ($p in $started) { if (-not $p.HasExited) { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue } }
  $s = Join-Path $tmp 'state\awake.json'
  if (Test-Path $s) { $h = (Get-Content $s -Raw | ConvertFrom-Json).holderPid; if ($h) { Stop-Process -Id $h -Force -ErrorAction SilentlyContinue } }
  Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
}
"$($n - $fails)/$n ok"
if ($fails) { exit 1 }
