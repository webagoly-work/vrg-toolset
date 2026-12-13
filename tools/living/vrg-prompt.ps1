# vrg-prompt.ps1 - the living prompt: small animations in an interactive PowerShell as you type, delete, complete with
# Tab, jump along the line and press Enter. Own code; the idea came from rsille spark (bash/zsh/fish), nothing of it is used.
#
# Load it (dot-source) into Windows PowerShell 5.1 or pwsh with PSReadLine, in a console (Windows Terminal or conhost):
#   . 'H:\VRG\Full\Planner_VRG_U100\tools\living\vrg-prompt.ps1'
# START: C > P opens a trial window (prompt-try.cmd); there vrgfx install puts it into every PowerShell window.
#
# Every effect is a switch:  vrgfx            the list, on or off
#                            vrgfx off tab,enter / vrgfx on all
#                            vrgfx limit trailMin=4 (restMs, maxParts, fastMs, everyNth, comboMs: see Limits below)
#                            vrgfx glyphs braille|dots   (braille needs a font that has it: Windows Terminal's Cascadia does)
#                            vrgfx demo       plays each effect on a sample line (undo/paste: Ctrl+z, Ctrl+y, Ctrl+v)
#                            vrgfx install / vrgfx uninstall   the line in your profiles (prompt-profile.ps1)
#                            Ctrl+Alt+f       all on / all off
# The choice is kept in %USERPROFILE%\.vrg-prompt-fx.json: { "format": "vrg-prompt-fx", "version": 1, "off": [], "glyphs" }.
#
# Where it draws: particles only in the empty cells to the right of the input text on the input row; the Tab and jump
# effects draw over the text and then let PSReadLine draw the line again (InvokePrompt). Enter and Ctrl+C clear what is
# left first, so nothing stays in the scrollback. A wrapped or multi-line input gets no effect. Keys that already carry
# a handler of your own are left alone. While idle, PSReadLine's OnIdle event (about 3 a second) lets the sparks fade.
# ASCII only: Windows PowerShell 5.1 misreads accents in a BOM-less script, so glyphs are built from code points.
# -Try (the START trial window): the console is switched to UTF-8 for braille and the switches are listed.
param([switch]$Try)

# loaded again: the idle subscription goes, the keys this script bound (and what they did before) are kept
Get-EventSubscriber -Force -ErrorAction SilentlyContinue | Where-Object { $_.SourceIdentifier -eq 'PowerShell.OnIdle' -and $_.Action -and [string]$_.Action.Command -match 'Step-VrgFxIdle' } |
  ForEach-Object { Unregister-Event -SubscriptionId $_.SubscriptionId -Force }
$keepOrig = @{}; $keepBound = @{}
if ($global:VrgFx -and $global:VrgFx.Bound) { $keepOrig = $global:VrgFx.Orig; $keepBound = $global:VrgFx.Bound }

$global:VrgFxEffects = [ordered]@{
  type   = 'gepeles: szikrak a sor vegen'
  delete = 'torles: a torolt szo porra hullik'
  tab    = 'Tab: a kiegeszites felizzik'
  move   = 'ugras (Home, End, Ctrl+nyil): csovat huz'
  enter  = 'Enter: ustokos indul'
  undo   = 'visszavonas, beillesztes (Ctrl+z, Ctrl+y, Ctrl+v): a por visszaall betuve'
  combo  = 'kombo: gyors gepelesnel tobb szikra, 10 / 20 / 40-nel kitores'
}

$global:VrgFx = @{
  On = $true; Off = @{}; Glyphs = 'braille'
  Parts = New-Object System.Collections.ArrayList
  Drawn = @{}; DrawnRow = -1; Hue = 200.0; Rnd = New-Object System.Random
  Settings = Join-Path $env:USERPROFILE '.vrg-prompt-fx.json'
  # limits (idea from Kitty's cursor_trail and vscode-power-mode): a trail only for a jump of trailMin cells or more and
  # not again within restMs; at most maxParts sparks alive; fast typing (keys closer than fastMs) sparks every everyNth key.
  # The combo streak (effect combo): every key adds 1, the streak halves every comboMs; it adds sparks and bursts at
  # 10, 20 and 40, inside the same limits.
  Limits = @{ trailMin = 4; restMs = 150; maxParts = 80; fastMs = 60; everyNth = 2; comboMs = 1500 }; LastTrail = [DateTime]::MinValue; LastKey = [DateTime]::MinValue; KeyN = 0
  Combo = 0.0; Bursts = 0
  Orig = $keepOrig; Bound = $keepBound; Out = $null; Fake = $null; Rerender = $null; Sleep = $true
}
# braille needs a UTF-8 console: Windows PowerShell writes in the OEM code page (852 here), which has no braille, so
# without it the dots are drawn as . : * (vrgfx shows which; [Console]::OutputEncoding = [Text.Encoding]::UTF8 turns it on)
function global:Test-VrgFxBraille {
  if ($global:VrgFx.Glyphs -ne 'braille') { return $false }
  if ($global:VrgFx.Out) { return $true }
  try { return [Console]::OutputEncoding.CodePage -in 65001, 1200 } catch { return $false }
}
$global:VrgFxE = [char]27

# ---------------------------------------------------------------- settings
function global:Read-VrgFxSettings {
  $f = $global:VrgFx.Settings
  if (-not (Test-Path -LiteralPath $f)) { return }
  try { $o = [IO.File]::ReadAllText($f) | ConvertFrom-Json } catch { return }
  if ($o.format -ne 'vrg-prompt-fx') { return }   # a file this script does not know
  $global:VrgFx.Off = @{}
  foreach ($id in @($o.off)) { if ($id) { $global:VrgFx.Off[[string]$id] = $true } }
  if ($o.glyphs -in 'braille', 'dots') { $global:VrgFx.Glyphs = [string]$o.glyphs }
  if ($o.PSObject.Properties['on'] -and $o.on -eq $false) { $global:VrgFx.On = $false }
  if ($o.PSObject.Properties['limits'] -and $o.limits) {
    foreach ($k in @($global:VrgFx.Limits.Keys)) { if ($o.limits.PSObject.Properties[$k] -and [int]$o.limits.$k -ge 0) { $global:VrgFx.Limits[$k] = [int]$o.limits.$k } }
  }
}
function global:Save-VrgFxSettings {
  $o = [ordered]@{ format = 'vrg-prompt-fx'; version = 1; on = [bool]$global:VrgFx.On; off = @($global:VrgFx.Off.Keys | Sort-Object); glyphs = $global:VrgFx.Glyphs; limits = $global:VrgFx.Limits }
  try { [IO.File]::WriteAllText($global:VrgFx.Settings, ($o | ConvertTo-Json), (New-Object Text.UTF8Encoding $false)) } catch {}
}
function global:Test-VrgFx([string]$id) { return $global:VrgFx.On -and -not $global:VrgFx.Off.ContainsKey($id) }

# ---------------------------------------------------------------- drawing
function global:Get-VrgFxRgb([double]$h, [double]$s, [double]$v) {
  $out = foreach ($n in 5, 3, 1) {
    $k = ($n + $h / 60) % 6
    [int][Math]::Round(255 * ($v - $v * $s * [Math]::Max(0, [Math]::Min([Math]::Min($k, 4 - $k), 1))))
  }
  return ($out -join ';')
}
function global:Write-VrgFx([string]$s) {
  if (-not $s) { return }
  if ($global:VrgFx.Out) { & $global:VrgFx.Out $s } else { [Console]::Write($s) }
}
# The input line as the screen shows it: row and cursor column in the viewport (0-based), the last text column, room.
function global:Get-VrgFxLine {
  $f = $global:VrgFx.Fake
  if ($f) { $text = $f.text; $cursor = $f.cursor; $col = $f.col; $row = $f.row; $width = $f.width }
  else {
    $text = $null; $cursor = 0
    try { [Microsoft.PowerShell.PSConsoleReadLine]::GetBufferState([ref]$text, [ref]$cursor) } catch { return @{ ok = $false } }
    try { $col = [Console]::CursorLeft; $row = [Console]::CursorTop - [Console]::WindowTop; $width = [Console]::BufferWidth } catch { return @{ ok = $false } }
  }
  $endCol = $col + ($text.Length - $cursor) - 1
  $ok = ($text -notmatch "`n") -and ($endCol -lt $width - 4) -and ($col -ge 0)
  return @{ ok = $ok; text = $text; cursor = $cursor; col = $col; row = $row; width = $width; endCol = $endCol }
}
function global:Add-VrgFxPart([double]$x, [double]$y, [double]$vx, [double]$vy, [int]$life, [double]$hue, [double]$sat) {
  if ($global:VrgFx.Parts.Count -ge $global:VrgFx.Limits.maxParts) { return }
  [void]$global:VrgFx.Parts.Add(@{ x = $x; y = $y; vx = $vx; vy = $vy; life = $life; max = $life; hue = $hue; sat = $sat })
}
function global:Step-VrgFxParts([int]$width) {
  $keep = New-Object System.Collections.ArrayList
  foreach ($p in $global:VrgFx.Parts) {
    $p.x += $p.vx; $p.y += $p.vy; $p.life--
    if ($p.y -lt 0) { $p.y = -$p.y; $p.vy = -$p.vy * 0.6 }
    if ($p.life -gt 0 -and $p.y -lt 4 -and $p.x -ge 0 -and $p.x -lt 2 * ($width - 2)) { [void]$keep.Add($p) }
  }
  $global:VrgFx.Parts = $keep
}
# One frame of the particles: dots gathered per cell (braille: 2 x 4 dots a cell), only right of the text; what was drawn
# before and is gone now is wiped. Returns the VT string (cursor saved and restored around it).
$global:VrgFxBit = @(0x01, 0x08, 0x02, 0x10, 0x04, 0x20, 0x40, 0x80)   # (dx, dy) = (k % 2, k / 2)
function global:Get-VrgFxFrame($line) {
  $E = $global:VrgFxE; $cells = @{}
  foreach ($p in $global:VrgFx.Parts) {
    $col = [int][Math]::Floor($p.x / 2)
    if ($col -le $line.endCol -or $col -ge $line.width - 1) { continue }
    $k = ([int][Math]::Floor($p.y)) * 2 + ([int][Math]::Floor($p.x) % 2)
    $c = $cells[$col]; $v = $p.life / $p.max
    if (-not $c) { $c = @{ bits = 0; n = 0; v = -1; rgb = '' }; $cells[$col] = $c }
    $c.bits = $c.bits -bor $global:VrgFxBit[$k]; $c.n++
    if ($v -gt $c.v) { $c.v = $v; $c.rgb = Get-VrgFxRgb $p.hue $p.sat (0.35 + 0.65 * $v) }
  }
  $sb = New-Object Text.StringBuilder; $braille = Test-VrgFxBraille
  $r = $line.row + 1
  if ($global:VrgFx.DrawnRow -ne $line.row) { $global:VrgFx.Drawn = @{} }
  foreach ($col in @($global:VrgFx.Drawn.Keys)) {
    if (-not $cells.ContainsKey($col) -and $col -gt $line.endCol) { [void]$sb.Append("$E[$r;$($col + 1)H$E[0m ") }
  }
  $drawn = @{}
  foreach ($col in $cells.Keys) {
    $c = $cells[$col]
    if ($braille) { $ch = [char](0x2800 + $c.bits) }
    else { $ch = $(if ($c.n -ge 4) { '*' } elseif ($c.n -ge 2) { ':' } else { '.' }) }
    [void]$sb.Append("$E[$r;$($col + 1)H$E[38;2;$($c.rgb)m$ch"); $drawn[$col] = $true
  }
  $global:VrgFx.Drawn = $drawn; $global:VrgFx.DrawnRow = $line.row
  if ($sb.Length -eq 0) { return '' }
  return "$E" + '7' + "$E[?25l" + $sb.ToString() + "$E[0m$E" + '8' + "$E[?25h"
}
function global:Invoke-VrgFxFrames([int]$n, [int]$ms) {
  for ($i = 0; $i -lt $n; $i++) {
    $line = Get-VrgFxLine
    if (-not $line.ok) { return }
    Step-VrgFxParts $line.width
    Write-VrgFx (Get-VrgFxFrame $line)
    if ($global:VrgFx.Sleep) { Start-Sleep -Milliseconds $ms }
  }
}
function global:Clear-VrgFx {
  $global:VrgFx.Parts = New-Object System.Collections.ArrayList
  if ($global:VrgFx.Drawn.Count -eq 0) { return }
  $line = Get-VrgFxLine
  if ($line.row -ne $null -and $line.endCol -ne $null) { Write-VrgFx (Get-VrgFxFrame $line) }
  $global:VrgFx.Drawn = @{}
}
# a highlight over text cells (Tab, jumps): cells = list of @{ col; ch; v } with v 0..1, drawn in the given hue
function global:Get-VrgFxOverlay($line, $cells, [double]$hue) {
  $E = $global:VrgFxE; $sb = New-Object Text.StringBuilder; $r = $line.row + 1
  foreach ($c in $cells) {
    if ($c.col -lt 0 -or $c.col -ge $line.width - 1) { continue }
    $fg = Get-VrgFxRgb $hue (0.85 - 0.75 * $c.v) (0.55 + 0.45 * $c.v)
    $bg = Get-VrgFxRgb $hue 0.9 (0.45 * $c.v)
    [void]$sb.Append("$E[$r;$($c.col + 1)H$E[38;2;$($fg)m$E[48;2;$($bg)m$($c.ch)")
  }
  if ($sb.Length -eq 0) { return '' }
  return "$E" + '7' + "$E[?25l" + $sb.ToString() + "$E[0m$E" + '8' + "$E[?25h"
}
function global:Invoke-VrgFxRerender {
  if ($global:VrgFx.Rerender) { & $global:VrgFx.Rerender; return }
  try { [Microsoft.PowerShell.PSConsoleReadLine]::InvokePrompt($null, $null) } catch {}
}

# ---------------------------------------------------------------- the effects
# -Dt: the milliseconds since the last key (tests; by default the clock's)
function global:Invoke-VrgFxType([double]$Dt = -1) {
  if (-not (Test-VrgFx 'type')) { return }
  $now = [DateTime]::UtcNow; $dt = $(if ($Dt -ge 0) { $Dt } else { ($now - $global:VrgFx.LastKey).TotalMilliseconds }); $global:VrgFx.LastKey = $now
  $fast = $dt -lt $global:VrgFx.Limits.fastMs
  $global:VrgFx.KeyN++
  # the streak counts every key, also the ones the limit below leaves dark
  $was = $global:VrgFx.Combo
  $global:VrgFx.Combo = $was * [Math]::Pow(0.5, $dt / [Math]::Max(1, $global:VrgFx.Limits.comboMs)) + 1
  $nth = [Math]::Max(1, $global:VrgFx.Limits.everyNth)
  if ($fast -and ($global:VrgFx.KeyN % $nth) -and ($Dt -ge 0 -or -not $global:VrgFx.Fake)) { return }
  $line = Get-VrgFxLine
  if (-not $line.ok) { return }
  $R = $global:VrgFx.Rnd
  $global:VrgFx.Hue = ($global:VrgFx.Hue + 9) % 360
  $x0 = 2 * ($line.endCol + 2)
  $n = 2; $c = $global:VrgFx.Combo
  if (Test-VrgFx 'combo') {
    $n += [int][Math]::Min(4, [Math]::Floor($c / 6))
    foreach ($m in 10, 20, 40) {
      if ($was -lt $m -and $c -ge $m) {                  # a burst: a fan of bright sparks, as far as maxParts lets it
        $global:VrgFx.Bursts++; $global:VrgFx.Hue = ($global:VrgFx.Hue + 120) % 360
        for ($i = 0; $i -lt 6 + $m / 4; $i++) { Add-VrgFxPart ($x0 + $R.Next(0, 3)) ($R.NextDouble() * 3.9) (0.4 + $R.NextDouble() * 2.6) (($R.NextDouble() - 0.5) * 2.4) $R.Next(6, 11) ($global:VrgFx.Hue + $R.Next(-40, 41)) 0.9 }
      }
    }
  }
  for ($i = 0; $i -lt $n; $i++) {
    Add-VrgFxPart ($x0 + $R.Next(0, 2)) ($R.NextDouble() * 3.9) (0.7 + $R.NextDouble() * 1.8) (($R.NextDouble() - 0.5) * 1.2) $R.Next(4, 7) ($global:VrgFx.Hue + $R.Next(-25, 26)) 0.7
  }
  Step-VrgFxParts $line.width
  Write-VrgFx (Get-VrgFxFrame $line)
}
# what a delete took away, when it took it from the end of the line: the removed text turns to falling dust
function global:Invoke-VrgFxDust($before, $after, [bool]$word) {
  if (-not (Test-VrgFx 'delete') -or -not $before.ok -or -not $after.ok) { return }
  if ($before.cursor -ne $before.text.Length -or $after.cursor -ge $before.cursor) { return }
  if ($after.text -ne $before.text.Substring(0, $after.cursor)) { return }
  $n = [Math]::Min(16, $before.cursor - $after.cursor); $R = $global:VrgFx.Rnd
  for ($i = 0; $i -lt $n; $i++) {
    if ($before.text[$after.cursor + $i] -eq ' ') { continue }
    $cx = 2 * ($after.endCol + 1 + $i)
    for ($k = 0; $k -lt 8; $k++) {
      if (-not $word -and $R.Next(0, 2) -eq 0) { continue }
      Add-VrgFxPart ($cx + ($k % 2) + 0.01) ([Math]::Floor($k / 2) + 0.01) (($R.NextDouble() - 0.35) * 0.9) (0.15 + $R.NextDouble() * 0.8) $R.Next(2, 7) (8 + $R.Next(0, 30)) 0.85
    }
  }
  $line = Get-VrgFxLine
  Write-VrgFx (Get-VrgFxFrame $line)               # the word as a block of dots first
  if ($word) { Invoke-VrgFxFrames 6 25 }
}
# the inverse of the dust (idea from rsille spark's paired effects): text that comes back (undo, redo) or arrives (paste)
# rises out of dust into its letters, from the bottom dots up, the first letter first; text an undo takes away from the
# end of the line falls to dust as a deleted word does. Wherever the change is on the line, as long as it is one span.
$global:VrgFxRise = @(0x40, 0x80, 0x04, 0x20, 0x02, 0x10, 0x01, 0x08)   # the braille dots from the bottom row up
function global:Invoke-VrgFxRejoin($before, $after) {
  if (-not (Test-VrgFx 'undo') -or -not $before.ok -or -not $after.ok -or $after.text -eq $before.text) { return }
  $bt = $before.text; $at = $after.text
  if ($at.Length -lt $bt.Length) { Invoke-VrgFxDust $before $after $true; return }
  $p = 0; $m = $bt.Length
  while ($p -lt $m -and $bt[$p] -eq $at[$p]) { $p++ }
  $q = 0
  while ($q -lt $m - $p -and $bt[$bt.Length - 1 - $q] -eq $at[$at.Length - 1 - $q]) { $q++ }
  if ($p + $q -ne $bt.Length) { return }              # not one inserted span: a replacement, left alone
  $len = [Math]::Min(40, $at.Length - $q - $p)
  $start = $after.col - ($after.cursor - $p)
  if ($len -le 0 -or $start -lt 0 -or $start + $len -ge $after.width - 1) { return }
  $span = $at.Substring($p, $len); $braille = Test-VrgFxBraille; $R = $global:VrgFx.Rnd
  $n = 6 + [int][Math]::Min(6, $len / 4)
  for ($f = 0; $f -lt $n; $f++) {
    $cells = for ($i = 0; $i -lt $len; $i++) {
      if ($span[$i] -eq ' ') { continue }
      $g = [Math]::Max(0, [Math]::Min(1, ($f + 1) / ($n - 2) - $i / ($len + 2) * 0.6))   # how far this letter has risen
      if ($g -ge 1) { @{ col = $start + $i; ch = $span[$i]; v = 0.35 } ; continue }
      $k = [int][Math]::Round(8 * $g); $bits = 0
      for ($j = 0; $j -lt $k; $j++) { $bits = $bits -bor $global:VrgFxRise[$j] }
      if ($k -gt 0 -and $k -lt 8 -and $R.Next(0, 3) -eq 0) { $bits = $bits -bor $global:VrgFxRise[$k] }   # a stray grain
      $ch = $(if ($braille) { [char](0x2800 + $bits) } elseif ($k -ge 6) { '*' } elseif ($k -ge 3) { ':' } elseif ($k -ge 1) { '.' } else { ' ' })
      @{ col = $start + $i; ch = $ch; v = 0.25 + 0.6 * $g }
    }
    Write-VrgFx (Get-VrgFxOverlay $after $cells 28)
    if ($global:VrgFx.Sleep) { Start-Sleep -Milliseconds 24 }
  }
  Invoke-VrgFxRerender
}
function global:Invoke-VrgFxGlow($before, $after) {
  if (-not (Test-VrgFx 'tab') -or -not $after.ok -or $after.text -eq $before.text) { return }
  $p = 0; $m = [Math]::Min($before.text.Length, $after.text.Length)
  while ($p -lt $m -and $before.text[$p] -eq $after.text[$p]) { $p++ }
  $len = $after.cursor - $p
  if ($len -le 0) { return }
  $start = $after.col - $len
  if ($start -lt 0) { return }
  $span = $after.text.Substring($p, $len)
  for ($f = 0; $f -lt 7; $f++) {
    $head = ($len + 4) * $f / 6 - 2
    $cells = for ($i = 0; $i -lt $len; $i++) { @{ col = $start + $i; ch = $span[$i]; v = [Math]::Max(0, 1 - [Math]::Abs($i - $head) / 5) } }
    Write-VrgFx (Get-VrgFxOverlay $after $cells 185)
    if ($global:VrgFx.Sleep) { Start-Sleep -Milliseconds 22 }
  }
  Invoke-VrgFxRerender
  $line = Get-VrgFxLine
  if (-not $line.ok) { return }
  $R = $global:VrgFx.Rnd; $x0 = 2 * ($line.endCol + 2)
  for ($i = 0; $i -lt 6; $i++) { Add-VrgFxPart ($x0 + $R.Next(0, 2)) ($R.NextDouble() * 3.9) (0.8 + $R.NextDouble() * 2) (($R.NextDouble() - 0.5) * 1.4) $R.Next(3, 7) (175 + $R.Next(0, 30)) 0.5 }
  Write-VrgFx (Get-VrgFxFrame $line)
}
# a damped spring from 0 to $to (idea from smear-cursor.nvim, own code): the positions frame by frame, until both the
# distance and the speed are under the stop threshold (at most $max frames). Fast start, soft landing.
function global:Get-VrgFxSpring([double]$to, [int]$max) {
  $x = 0.0; $v = 0.0; $out = New-Object System.Collections.ArrayList
  for ($i = 0; $i -lt $max; $i++) {
    $v = ($v + 0.38 * ($to - $x)) * 0.52; $x += $v
    [void]$out.Add($x)
    if ([Math]::Abs($to - $x) -lt 0.4 -and [Math]::Abs($v) -lt 0.4) { break }
  }
  $out[$out.Count - 1] = $to
  return , $out
}
function global:Invoke-VrgFxTrail($before, $after) {
  if (-not (Test-VrgFx 'move') -or -not $after.ok -or -not $before.ok) { return }
  $a = $before.cursor; $b = $after.cursor
  if ([Math]::Abs($b - $a) -lt $global:VrgFx.Limits.trailMin) { return }
  $now = [DateTime]::UtcNow
  if (($now - $global:VrgFx.LastTrail).TotalMilliseconds -lt $global:VrgFx.Limits.restMs) { return }   # counted from the last trail's end
  $colA = $after.col + ($a - $b); $dir = [Math]::Sign($b - $a); $n = [Math]::Abs($b - $a)
  foreach ($head in (Get-VrgFxSpring $n 10)) {
    $cells = for ($i = 0; $i -lt $n; $i++) {
      $idx = $a + $dir * $i - $(if ($dir -lt 0) { 1 } else { 0 })
      if ($idx -lt 0 -or $idx -ge $after.text.Length) { continue }
      $d = $head - $i
      if ($d -lt 0) { continue }
      @{ col = $colA + $dir * $i - $(if ($dir -lt 0) { 1 } else { 0 }); ch = $after.text[$idx]; v = [Math]::Max(0.05, 1 - $d / 6) }
    }
    Write-VrgFx (Get-VrgFxOverlay $after $cells 45)
    if ($global:VrgFx.Sleep) { Start-Sleep -Milliseconds 18 }
  }
  Invoke-VrgFxRerender
  $global:VrgFx.LastTrail = [DateTime]::UtcNow
  # sparks after the text, as many as the jump was long (smear-cursor: birth in proportion to travel), capped
  $line = Get-VrgFxLine
  if (-not $line.ok) { return }
  $R = $global:VrgFx.Rnd; $x0 = 2 * ($line.endCol + 2)
  for ($i = 0; $i -lt [Math]::Min(8, [int]($n / 3)); $i++) { Add-VrgFxPart ($x0 + $R.Next(0, 2)) ($R.NextDouble() * 3.9) (0.5 + $R.NextDouble() * 1.5) (($R.NextDouble() - 0.5) * 1.0) $R.Next(3, 6) (40 + $R.Next(0, 20)) 0.6 }
  Write-VrgFx (Get-VrgFxFrame $line)
}
function global:Invoke-VrgFxComet($line) {
  if (-not (Test-VrgFx 'enter') -or -not $line.ok -or -not $line.text.Trim()) { return }
  $E = $global:VrgFxE; $r = $line.row + 1
  $from = $line.endCol + 2; $to = $line.width - 2
  if ($to - $from -lt 4) { return }
  $prev = @(); $path = Get-VrgFxSpring ($to - $from) 10; $steps = $path.Count
  for ($f = 0; $f -le $steps; $f++) {
    $head = [Math]::Min($to, $(if ($f -lt $steps) { [int]($from + $path[$f]) } else { $to }))   # the overshoot stays inside the row
    $sb = New-Object Text.StringBuilder
    foreach ($c in $prev) { [void]$sb.Append("$E[$r;$($c + 1)H$E[0m ") }
    $prev = @()
    if ($f -lt $steps) {
      for ($t = 0; $t -lt 5; $t++) {
        $c = $head - $t; if ($c -lt $from) { break }
        $v = 1 - $t / 5
        $ch = $(if (Test-VrgFxBraille) { [char](0x2800 + @(0xFF, 0x3F, 0x36, 0x12, 0x02)[$t]) } else { @('@', '*', '+', '-', '.')[$t] })
        [void]$sb.Append("$E[$r;$($c + 1)H$E[38;2;$(Get-VrgFxRgb (45 - 30 * $t / 5) (0.2 + 0.7 * $t / 5) (0.4 + 0.6 * $v))m$ch"); $prev += $c
      }
    }
    Write-VrgFx ("$E" + '7' + "$E[?25l" + $sb.ToString() + "$E[0m$E" + '8' + "$E[?25h")
    if ($global:VrgFx.Sleep) { Start-Sleep -Milliseconds 16 }
  }
}
# while idle: the sparks fade (PSReadLine raises OnIdle about every 300 ms while it waits for a key)
function global:Step-VrgFxIdle {
  if ($global:VrgFx.Parts.Count -eq 0 -and $global:VrgFx.Drawn.Count -eq 0) { return }
  $line = Get-VrgFxLine
  if (-not $line.ok) { $global:VrgFx.Parts = New-Object System.Collections.ArrayList; return }
  Step-VrgFxParts $line.width
  Write-VrgFx (Get-VrgFxFrame $line)
}

# ---------------------------------------------------------------- binding the keys
function global:Invoke-VrgFxOrig([string]$chord, $key, $arg) {
  $fn = $global:VrgFx.Orig[$chord]
  [Microsoft.PowerShell.PSConsoleReadLine]::$fn($key, $arg)
}
function global:Enable-VrgFxKeys {
  if (-not (Get-Module PSReadLine)) { return 'PSReadLine is not loaded: no effects' }
  if ($Host.Name -ne 'ConsoleHost') { return 'not a console host: no effects' }
  if ((Get-PSReadLineOption).EditMode -eq 'Vi') { return 'Vi edit mode: no effects' }
  $have = @{}
  foreach ($h in Get-PSReadLineKeyHandler) { $have[[string]$h.Key] = [string]$h.Function }
  $mine = { param($c) $have.ContainsKey($c) -and $have[$c] -eq 'CustomAction' -and -not $global:VrgFx.Bound.ContainsKey($c) }
  $bind = {
    param([string]$chord, [scriptblock]$sb)
    if (& $mine $chord) { return }                     # a handler of the user's own: left alone
    if ($have.ContainsKey($chord) -and $have[$chord] -ne 'CustomAction') { $global:VrgFx.Orig[$chord] = $have[$chord] }
    try { Set-PSReadLineKeyHandler -Chord $chord -ScriptBlock $sb -BriefDescription 'vrg-prompt' -Description 'vrg-prompt effect'; $global:VrgFx.Bound[$chord] = $true } catch {}
  }
  $typed = { param($key, $arg) [Microsoft.PowerShell.PSConsoleReadLine]::SelfInsert($key, $arg); Invoke-VrgFxType }
  # letters, digits and space only: most symbols need AltGr on a Hungarian keyboard, and PSReadLine 2.0 can stop such a
  # character from being typed once it is bound
  $chars = @([char[]]'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') | ForEach-Object { [string]$_ }
  foreach ($c in $chars + @('Spacebar')) { & $bind $c $typed }
  foreach ($c in 'Backspace', 'Ctrl+Backspace') {
    if (-not $global:VrgFx.Orig[$c]) { $global:VrgFx.Orig[$c] = $(if ($c -eq 'Backspace') { 'BackwardDeleteChar' } else { 'BackwardKillWord' }) }
  }
  & $bind 'Backspace' { param($key, $arg) $b = Get-VrgFxLine; Invoke-VrgFxOrig 'Backspace' $key $arg; Invoke-VrgFxDust $b (Get-VrgFxLine) $false }
  & $bind 'Ctrl+Backspace' { param($key, $arg) $b = Get-VrgFxLine; Invoke-VrgFxOrig 'Ctrl+Backspace' $key $arg; Invoke-VrgFxDust $b (Get-VrgFxLine) $true }
  if (-not $global:VrgFx.Orig['Tab']) { $global:VrgFx.Orig['Tab'] = 'TabCompleteNext' }
  if ($global:VrgFx.Orig['Tab'] -ne 'MenuComplete') {      # a completion menu draws below the line: not touched
    & $bind 'Tab' { param($key, $arg) Clear-VrgFx; $b = Get-VrgFxLine; Invoke-VrgFxOrig 'Tab' $key $arg; Invoke-VrgFxGlow $b (Get-VrgFxLine) }
  }
  $moves = @{ 'Home' = 'BeginningOfLine'; 'End' = 'EndOfLine'; 'Ctrl+LeftArrow' = 'BackwardWord'; 'Ctrl+RightArrow' = 'NextWord' }
  foreach ($c in $moves.Keys) {
    if (-not $global:VrgFx.Orig[$c]) { $global:VrgFx.Orig[$c] = $moves[$c] }
    & $bind $c ([scriptblock]::Create("param(`$key, `$arg) `$b = Get-VrgFxLine; Invoke-VrgFxOrig '$c' `$key `$arg; Invoke-VrgFxTrail `$b (Get-VrgFxLine)"))
  }
  $inverse = @{ 'Ctrl+z' = 'Undo'; 'Ctrl+y' = 'Redo'; 'Ctrl+v' = 'Paste'; 'Shift+Insert' = 'Paste' }
  foreach ($c in $inverse.Keys) {
    if (-not $global:VrgFx.Orig[$c]) { $global:VrgFx.Orig[$c] = $inverse[$c] }
    & $bind $c ([scriptblock]::Create("param(`$key, `$arg) Clear-VrgFx; `$b = Get-VrgFxLine; Invoke-VrgFxOrig '$c' `$key `$arg; Invoke-VrgFxRejoin `$b (Get-VrgFxLine)"))
  }
  if (-not $global:VrgFx.Orig['Enter']) { $global:VrgFx.Orig['Enter'] = 'AcceptLine' }
  & $bind 'Enter' { param($key, $arg) Clear-VrgFx; Invoke-VrgFxComet (Get-VrgFxLine); Invoke-VrgFxOrig 'Enter' $key $arg }
  if (-not $global:VrgFx.Orig['Ctrl+c']) { $global:VrgFx.Orig['Ctrl+c'] = 'CopyOrCancelLine' }
  & $bind 'Ctrl+c' { param($key, $arg) Clear-VrgFx; Invoke-VrgFxOrig 'Ctrl+c' $key $arg }
  & $bind 'Ctrl+Alt+f' { param($key, $arg) Clear-VrgFx; $global:VrgFx.On = -not $global:VrgFx.On; Save-VrgFxSettings }
  try { $null = Register-EngineEvent -SourceIdentifier PowerShell.OnIdle -SupportEvent -Action { if ($global:VrgFx) { Step-VrgFxIdle } } } catch {}
  return ''
}

# ---------------------------------------------------------------- vrgfx: the switches, and a demo
function global:vrgfx {
  param([string]$Do = '', [string]$What = '')
  $ids = @($global:VrgFxEffects.Keys)
  $list = @(($What -split ',') | ForEach-Object { $_.Trim() } | Where-Object { $_ })
  if ($list -contains 'all') { $list = $ids }
  switch ($Do) {
    'on' { if (-not $list.Count) { $global:VrgFx.On = $true } else { foreach ($id in $list) { $global:VrgFx.Off.Remove($id) }; $global:VrgFx.On = $true } }
    'off' { if (-not $list.Count) { $global:VrgFx.On = $false } else { foreach ($id in $list) { if ($ids -contains $id) { $global:VrgFx.Off[$id] = $true } } } }
    'glyphs' { if ($What -in 'braille', 'dots') { $global:VrgFx.Glyphs = $What } }
    'limit' { $kv = $What -split '='; if ($kv.Count -eq 2 -and $global:VrgFx.Limits.ContainsKey($kv[0]) -and [int]$kv[1] -ge 0) { $global:VrgFx.Limits[$kv[0]] = [int]$kv[1] } }
    'demo' { Invoke-VrgFxDemo; return }
    'install' { & (Join-Path $PSScriptRoot 'prompt-profile.ps1') -Do add; return }
    'uninstall' { & (Join-Path $PSScriptRoot 'prompt-profile.ps1') -Do remove; return }
    '' { }
    default { 'vrgfx [on|off [id,id|all]] | glyphs braille|dots | limit trailMin=4 | demo | install | uninstall'; return }
  }
  if ($Do) { Save-VrgFxSettings }
  'vrg-prompt: ' + $(if ($global:VrgFx.On) { 'BE' } else { 'KI (Ctrl+Alt+f)' }) + ', jelek: ' + $global:VrgFx.Glyphs +
    $(if ($global:VrgFx.Glyphs -eq 'braille' -and -not (Test-VrgFxBraille)) { ' (a konzol nem UTF-8: pontok; [Console]::OutputEncoding = [Text.Encoding]::UTF8)' } else { '' })
  '  hatarok: ' + (($global:VrgFx.Limits.GetEnumerator() | Sort-Object Name | ForEach-Object { $_.Name + '=' + $_.Value }) -join ' ') + '  (vrgfx limit trailMin=6)'
  foreach ($id in $ids) { '  ' + $(if (Test-VrgFx $id) { '[x] ' } else { '[ ] ' }) + $id.PadRight(7) + $global:VrgFxEffects[$id] }
}
# plays each effect on a sample line at the cursor, then leaves the console as it was (one blank line used)
function global:Invoke-VrgFxDemo([int]$Row = -1, [int]$Width = 0) {
  $E = $global:VrgFxE; $prompt = 'PS> '
  $row = $(if ($Row -ge 0) { $Row } else { [Console]::CursorTop - [Console]::WindowTop }); $width = $(if ($Width) { $Width } else { [Console]::BufferWidth })
  $global:VrgFx.Fake = @{ text = ''; cursor = 0; col = $prompt.Length; row = $row; width = $width }
  $show = { param($t, $c) $global:VrgFx.Fake.text = $t; $global:VrgFx.Fake.cursor = $c; $global:VrgFx.Fake.col = $prompt.Length + $c
            Write-VrgFx ("$E[$($row + 1);1H$E[0m$prompt$t$E[0K$E[$($row + 1);$($prompt.Length + $c + 1)H") }
  $global:VrgFx.Rerender = { & $show $global:VrgFx.Fake.text $global:VrgFx.Fake.cursor }
  $global:VrgFx.Drawn = @{}
  try {
    $s = 'git status --short'
    for ($i = 1; $i -le $s.Length; $i++) { & $show $s.Substring(0, $i) $i; Invoke-VrgFxType; if ($global:VrgFx.Sleep) { Start-Sleep -Milliseconds 70 } }
    for ($i = 0; $i -lt 4; $i++) { Step-VrgFxIdle; if ($global:VrgFx.Sleep) { Start-Sleep -Milliseconds 120 } }
    $b = Get-VrgFxLine; & $show 'git status ' 11; Invoke-VrgFxDust $b (Get-VrgFxLine) $true
    for ($i = 0; $i -lt 4; $i++) { Step-VrgFxIdle; if ($global:VrgFx.Sleep) { Start-Sleep -Milliseconds 120 } }
    Clear-VrgFx
    $b = Get-VrgFxLine; & $show 'git status --short' 18; Invoke-VrgFxRejoin $b (Get-VrgFxLine)    # Ctrl+z: it comes back
    if ($global:VrgFx.Sleep) { Start-Sleep -Milliseconds 300 }
    & $show 'git status ' 11
    & $show 'git status tools/li' 19; $b = Get-VrgFxLine; & $show 'git status tools/living/' 24; Invoke-VrgFxGlow $b (Get-VrgFxLine)
    for ($i = 0; $i -lt 4; $i++) { Step-VrgFxIdle; if ($global:VrgFx.Sleep) { Start-Sleep -Milliseconds 120 } }
    Clear-VrgFx
    $b = Get-VrgFxLine; & $show 'git status tools/living/' 0; Invoke-VrgFxTrail $b (Get-VrgFxLine)
    $global:VrgFx.LastTrail = [DateTime]::MinValue   # the demo's second jump comes at once: no rest wait
    $b = Get-VrgFxLine; & $show 'git status tools/living/' 24; Invoke-VrgFxTrail $b (Get-VrgFxLine)
    Invoke-VrgFxComet (Get-VrgFxLine)
  } finally {
    Clear-VrgFx
    $global:VrgFx.Fake = $null; $global:VrgFx.Rerender = $null
    Write-VrgFx ("$E[$($row + 1);1H$E[0m$E[2K")
  }
}

Read-VrgFxSettings
if ($Try) { try { [Console]::OutputEncoding = New-Object Text.UTF8Encoding $false } catch {} }
if (-not $env:VRG_FX_NOBIND) {
  $why = Enable-VrgFxKeys
  if ($why) { Write-Host ('vrg-prompt: ' + $why) -ForegroundColor DarkGray }
}
if ($Try) {
  try { $Host.UI.RawUI.WindowTitle = 'VRG Elo prompt (proba)' } catch {}
  Write-Host 'Elo prompt - gepelj, torolj szot (Ctrl+Backspace), Tab, Home/End, Enter. vrgfx demo: minden hatas egymas utan.' -ForegroundColor Cyan
  Write-Host 'vrgfx install: minden PowerShell ablakban (profil); vrgfx uninstall: ki.' -ForegroundColor DarkCyan
  vrgfx | Out-Host
}
