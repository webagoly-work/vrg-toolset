# afk-lib.ps1 - shared parts of the laptop AFK scripts (docs/tower/LAPTOP-AFK.md). Dot-source it; it changes nothing.
# Windows PowerShell 5.1. ASCII only (a BOM-less script with accents is misread by 5.1).

function Get-AfkConfig {
  $f = Join-Path $PSScriptRoot 'laptop.json'
  $c = Get-Content $f -Raw -Encoding UTF8 | ConvertFrom-Json
  if ($c.format -ne 'vrg-laptop-afk' -or $c.version -ne 1) { throw "Unknown format in $f" }
  return $c
}

function Test-AfkLaptop($Cfg) { return ($env:COMPUTERNAME -ieq $Cfg.computer) }

function Get-AfkStateDir { return (Join-Path $env:LOCALAPPDATA 'VRG\laptop-afk') }

# ---------- small JSON state files: written whole, read back with a format check ----------
function Write-AfkJson([string]$File, $Object) {
  New-Item -ItemType Directory -Force -Path (Split-Path $File) | Out-Null
  $tmp = "$File.tmp"
  [IO.File]::WriteAllText($tmp, (ConvertTo-Json -InputObject $Object -Depth 6), (New-Object Text.UTF8Encoding $false))
  Move-Item -LiteralPath $tmp -Destination $File -Force
}
function Read-AfkJson([string]$File, [string]$Format) {
  if (-not (Test-Path -LiteralPath $File)) { return $null }
  $o = Get-Content -LiteralPath $File -Raw -Encoding UTF8 | ConvertFrom-Json
  if ($o.format -ne $Format -or $o.version -ne 1) { throw "Unknown format in $File" }
  return $o
}

# ---------- power ----------
function Get-AfkPower {
  Add-Type -AssemblyName System.Windows.Forms
  $p = [System.Windows.Forms.SystemInformation]::PowerStatus
  return [pscustomobject]@{ onMains = ([string]$p.PowerLineStatus -eq 'Online'); percent = [int][Math]::Round($p.BatteryLifePercent * 100)
    battery = ([string]$p.BatteryChargeStatus -notmatch 'NoSystemBattery') }
}

# powercfg prints labels in the Windows language: read only the numbers. The last two hex values of one setting's
# listing are the mains (AC) and the battery (DC) value.
function ConvertFrom-PowerCfgValue([string[]]$Lines) {
  $hex = @([regex]::Matches(($Lines -join "`n"), '0x([0-9a-fA-F]{8})') | ForEach-Object { [Convert]::ToInt32($_.Groups[1].Value, 16) })
  if ($hex.Count -lt 2) { return $null }
  return [pscustomobject]@{ ac = $hex[$hex.Count - 2]; dc = $hex[$hex.Count - 1] }
}
function ConvertFrom-PowerCfgScheme([string[]]$Lines) {
  $m = [regex]::Match(($Lines -join "`n"), '[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}')
  if ($m.Success) { return $m.Value.ToLower() }
  return $null
}

# ---------- heartbeat: a gap means the laptop slept (or the holder was stopped) ----------
function Get-HeartbeatGaps([datetime[]]$Beats, [int]$MaxGapSeconds = 180) {
  $out = @()
  for ($i = 1; $i -lt $Beats.Count; $i++) {
    $s = ($Beats[$i] - $Beats[$i - 1]).TotalSeconds
    if ($s -gt $MaxGapSeconds) { $out += [pscustomobject]@{ from = $Beats[$i - 1]; to = $Beats[$i]; minutes = [Math]::Round($s / 60, 1) } }
  }
  return , $out
}

# ---------- grid: pure arithmetic, no window is touched here ----------
# How many windows of a readable size (minColumns x minRows of terminal text) fit side by side in an area.
function Get-GridCapacity([int]$Width, [int]$Height, [double]$Scale, $Grid) {
  $minW = ($Grid.minColumns * $Grid.charWidth + $Grid.frameWidth) * $Scale
  $minH = ($Grid.minRows * $Grid.lineHeight + $Grid.frameHeight) * $Scale
  $cols = [Math]::Max(1, [int][Math]::Floor(($Width + $Grid.gap) / ($minW + $Grid.gap)))
  $rows = [Math]::Max(1, [int][Math]::Floor(($Height + $Grid.gap) / ($minH + $Grid.gap)))
  return [pscustomobject]@{ cols = $cols; rows = $rows; count = $cols * $rows }
}
# The grid for Count windows: the shape whose cells come closest to a terminal's 16:10, last row stretched to full width.
function Get-GridCells([int]$Count, [int]$Left, [int]$Top, [int]$Width, [int]$Height, [int]$Gap = 6) {
  if ($Count -lt 1) { return , @() }
  $best = $null
  for ($c = 1; $c -le $Count; $c++) {
    $r = [int][Math]::Ceiling($Count / $c)
    $w = ($Width - $Gap * ($c - 1)) / $c; $h = ($Height - $Gap * ($r - 1)) / $r
    $score = [Math]::Abs([Math]::Log(($w / $h) / 1.6)) + 0.15 * ($c * $r - $Count)
    if ($null -eq $best -or $score -lt $best.score) { $best = @{ score = $score; c = $c; r = $r } }
  }
  $cells = @()
  for ($i = 0; $i -lt $Count; $i++) {
    $row = [int][Math]::Floor($i / $best.c); $col = $i % $best.c
    $inRow = if ($row -eq $best.r - 1) { $Count - $best.c * ($best.r - 1) } else { $best.c }
    $x0 = [int][Math]::Floor(($Width + $Gap) * $col / $inRow); $x1 = [int][Math]::Floor(($Width + $Gap) * ($col + 1) / $inRow) - $Gap
    $y0 = [int][Math]::Floor(($Height + $Gap) * $row / $best.r); $y1 = [int][Math]::Floor(($Height + $Gap) * ($row + 1) / $best.r) - $Gap
    $cells += [pscustomobject]@{ x = $Left + $x0; y = $Top + $y0; w = $x1 - $x0; h = $y1 - $y0 }
  }
  return , $cells
}
function Split-Pages($Items, [int]$Size) {
  $pages = @(); $list = @($Items)
  for ($i = 0; $i -lt $list.Count; $i += $Size) { $pages += , @($list[$i..([Math]::Min($i + $Size, $list.Count) - 1)]) }
  return , $pages
}

# ---------- which windows are dev windows: exact titles from the Dev Night registry, terminal programs only ----------
$script:AfkTerminalNames = @('WindowsTerminal', 'powershell', 'pwsh', 'conhost', 'cmd')
function Get-DevTitles([string]$DevNight, $Cfg, [int]$Nights = 4) {
  $titles = @([string]$Cfg.towerLabel, [string]$Cfg.tower, 'Tower (orchestration)')
  $dir = Join-Path $DevNight 'state'
  if (Test-Path $dir) {
    $recent = Get-ChildItem $dir -Directory | Where-Object { $_.Name -match '^\d{4}-\d{2}-\d{2}$' } | Sort-Object Name -Descending | Select-Object -First $Nights
    foreach ($n in $recent) {
      $f = Join-Path $n.FullName 'devlines.json'
      if (-not (Test-Path $f)) { continue }
      # PowerShell 5.1 hands a JSON array over as one object: unroll it
      $rows = Get-Content $f -Raw -Encoding UTF8 | ConvertFrom-Json | ForEach-Object { $_ }
      foreach ($d in $rows) { if ($d.status -eq 'active' -and $d.label) { $titles += [string]$d.label } }
    }
  }
  return , @($titles | Where-Object { $_ } | Select-Object -Unique)
}
function Test-DevWindow([string]$Title, [string]$Process, [string[]]$Titles) {
  return (($Titles -ccontains $Title.Trim()) -and ($script:AfkTerminalNames -contains $Process))
}
