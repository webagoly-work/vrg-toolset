<#
  Self-test for the two-letter START (vrg-ui.ps1 -Keys2, START2.cmd): every item has a pinned code, no code
  twice on a screen, the screens keep the one-key version's geometry, and picking by two letters works
  (scripted keys, offline). Exit 1 on any failure.
    powershell -NoProfile -ExecutionPolicy Bypass -File launcher\test\keys2-selftest.ps1
#>
$ErrorActionPreference = 'Stop'
$dir = Split-Path $PSScriptRoot -Parent
$ui = Join-Path $dir 'vrg-ui.ps1'
[Console]::OutputEncoding = New-Object Text.UTF8Encoding $false
$fail = 0
function Check($ok, $what) { if ($ok) { Write-Output "  ok    $what" } else { Write-Output "  HIBA  $what"; $script:fail++ } }
function Ui { & powershell -NoProfile -ExecutionPolicy Bypass -File $ui @args }

Write-Output '-- rogzitett kodok (vrg-keys2.json)'
foreach ($m in 'start', 'backup', 'otg') { $null = Ui -Menu $m -CheckKeys; Check ($LASTEXITCODE -eq 0) "$m : minden elemnek van rogzitett kodja" }
$pins = Get-Content -LiteralPath (Join-Path $dir 'vrg-keys2.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$bad = @(); $dup = @()
foreach ($s in $pins.screens.PSObject.Properties) {
  $codes = @($s.Value.PSObject.Properties | ForEach-Object { [string]$_.Value })
  if (@($codes | Where-Object { $_ -cnotmatch '^[A-Z]{2}$' }).Count) { $bad += $s.Name }
  if (@($codes | Group-Object | Where-Object Count -gt 1).Count) { $dup += $s.Name }
}
Check (-not $bad) "minden kod pontosan ket nagybetu $(if ($bad) { '(' + ($bad -join ' ') + ')' })"
Check (-not $dup) "egy kepernyon nincs ketszer ugyanaz a kod $(if ($dup) { '(' + ($dup -join ' ') + ')' })"

Write-Output '-- kepernyok: ugyanaz a meret, mint az egybetus valtozatban'
$main = @($pins.screens.start.PSObject.Properties)
foreach ($scr in @('') + @('P', 'R', 'W', 'O', 'J', 'Z')) {
  $sa = $(if ($scr) { @('-Screen', $scr) } else { @() })
  $a = @(Ui -Menu start -Render -Plain -Offline @sa)
  $b = @(Ui -Menu start -Render -Plain -Offline -Keys2 @sa)
  $wa = @($a | ForEach-Object { $_.Length } | Sort-Object -Unique); $wb = @($b | ForEach-Object { $_.Length } | Sort-Object -Unique)
  Check ($wb.Count -eq 1 -and $wa.Count -eq 1 -and $wa[0] -eq $wb[0] -and $b.Count -ge $a.Count) "$(if ($scr) { "start/$scr" } else { 'fokepernyo' }): $($b.Count) sor, $($wb -join '/') szeles"
  if (-not $scr) {
    $text = $b -join "`n"
    $miss = @($main | Where-Object { -not $text.Contains(" $($_.Value) ") } | ForEach-Object { "$($_.Name)=$($_.Value)" })
    Check (-not $miss) "a fokepernyon minden kod latszik ($($main.Count)) $(if ($miss) { ': ' + ($miss -join ' ') })"
  }
}

Write-Output '-- valasztas ket betuvel (szkriptelt billentyuk)'
$code = { param($screen, $key) [string]$pins.screens.$screen.$key }
$vi = & $code 'start/R' 'X'; $re = & $code 'start' 'R'; $kl = & $code 'start' 'Q'; $ki = & $code 'guard' 'L'
foreach ($t in @(
    @("$re$vi{esc}$ki", 'almenu megnyitasa es vissza, Esc a fokepernyon, kilepes'),
    @("$($re[0]){bs}$re{esc}{esc}$ki", 'elso betu torlese, Esc az almenuben vissza'),
    @("QQ$kl$ki", 'ismeretlen par semmit nem csinal; kilepes a menupontbol'))) {
  $out = @(Ui -Menu start -Offline -Keys2 -Keys $t[0]) -join "`n"
  Check ($LASTEXITCODE -eq 0) "$($t[0]): $($t[1])"
}

if ($fail) { Write-Output "`n$fail hiba."; exit 1 }
Write-Output "`nRendben."
