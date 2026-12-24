<#
  grid.ps1 - lays the dev session windows out in a grid for a while, then puts every window back. It takes NO picture.

    grid.ps1 list                    which windows count as dev windows, how many fit readably; nothing is moved
    grid.ps1 show [-Seconds 20]      the grid; more windows than fit readably -> pages, one after the other
    grid.ps1 show -OnePage           all windows at once, readable or not
    grid.ps1 show -Each              one window at a time

  A dev window = a terminal window whose title is exactly a session name in the Dev Night registry (or Laptop-Tower).
  Everything else on the main screen is hidden behind a black cover meanwhile; "CLEAR" is printed when only dev windows
  and the cover are on top. The picture itself is a separate step (docs/tower/LAPTOP-AFK.md).
  It runs only on the computer named in laptop.json. -TestTitles / -TestArea are for the self-test.
#>
param(
  [Parameter(Position = 0)][ValidateSet('list', 'show')][string]$Cmd = 'list',
  [ValidateRange(1, 300)][int]$Seconds = 20, [switch]$OnePage, [switch]$Each,
  [string]$DevNight = (Join-Path $env:USERPROFILE '.claude\skills\dev-night'),
  [string[]]$TestTitles, [int[]]$TestArea
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'afk-lib.ps1')
$Cfg = Get-AfkConfig
$Test = [bool]$TestTitles
if (-not $Test -and -not (Test-AfkLaptop $Cfg)) {
  Write-Host "REFUSED: this computer is $env:COMPUTERNAME, the script is for $($Cfg.computer). No window was touched."; exit 2
}
if ($Test -and (-not $TestArea -or $TestArea.Count -ne 4)) { Write-Host 'REFUSED: a test needs -TestArea x,y,w,h.'; exit 2 }

Add-Type -AssemblyName System.Windows.Forms, System.Drawing
if (-not ('AfkWin' -as [type])) {
  Add-Type -TypeDefinition @'
using System; using System.Collections.Generic; using System.Runtime.InteropServices; using System.Text;
public static class AfkWin {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
  [StructLayout(LayoutKind.Sequential)] public struct WINDOWPLACEMENT { public int length, flags, showCmd; public POINT min, max; public RECT normal; }
  delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc p, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern bool GetWindowPlacement(IntPtr h, ref WINDOWPLACEMENT p);
  [DllImport("user32.dll")] public static extern bool SetWindowPlacement(IntPtr h, ref WINDOWPLACEMENT p);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int ht, uint f);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(POINT p);
  [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint f);
  [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);
  [DllImport("user32.dll")] public static extern uint GetDpiForSystem();
  [DllImport("user32.dll")] static extern IntPtr OpenInputDesktop(uint f, bool i, uint a);
  [DllImport("user32.dll")] static extern bool CloseDesktop(IntPtr h);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool GetUserObjectInformation(IntPtr h, int i, StringBuilder s, int n, out int need);
  public static void PerMonitorDpi() { try { SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch (EntryPointNotFoundException) { } }
  public static IntPtr[] Visible() { var l = new List<IntPtr>(); EnumWindows((h, x) => { if (IsWindowVisible(h)) l.Add(h); return true; }, IntPtr.Zero); return l.ToArray(); }
  public static string Title(IntPtr h) { var s = new StringBuilder(512); GetWindowText(h, s, 512); return s.ToString(); }
  public static IntPtr RootAt(int x, int y) { POINT p; p.X = x; p.Y = y; return GetAncestor(WindowFromPoint(p), 2); }
  // the lock screen and the UAC prompt live on another desktop than "Default"
  public static bool Unlocked() {
    IntPtr d = OpenInputDesktop(0, false, 1); if (d == IntPtr.Zero) return false;
    try { var s = new StringBuilder(256); int n; return GetUserObjectInformation(d, 2, s, 512, out n) && s.ToString() == "Default"; } finally { CloseDesktop(d); }
  }
}
'@
}
[AfkWin]::PerMonitorDpi()

function Get-DevWindows([string[]]$Titles) {
  $found = @()
  foreach ($h in [AfkWin]::Visible()) {
    $t = [AfkWin]::Title($h)
    if (-not $t) { continue }
    $id = [uint32]0; [void][AfkWin]::GetWindowThreadProcessId($h, [ref]$id)
    $p = Get-Process -Id $id -ErrorAction SilentlyContinue
    if ($p -and (Test-DevWindow $t $p.ProcessName $Titles)) { $found += [pscustomobject]@{ h = $h; title = $t.Trim(); process = $p.ProcessName } }
  }
  return , @($found | Sort-Object title)
}
function Get-Placement($H) {
  $p = New-Object AfkWin+WINDOWPLACEMENT; $p.length = [Runtime.InteropServices.Marshal]::SizeOf([type]'AfkWin+WINDOWPLACEMENT')
  if (-not [AfkWin]::GetWindowPlacement($H, [ref]$p)) { throw 'Cannot read a window position; nothing was moved.' }
  $r = New-Object AfkWin+RECT; [void][AfkWin]::GetWindowRect($H, [ref]$r)
  return [pscustomobject]@{ h = $H; p = $p; r = $r }
}
$TOP = [IntPtr](-1); $NOTOP = [IntPtr](-2); $NOZ = 0x0004; $NOACT = 0x0010; $STAY = 0x0013   # STAY = no move, no size, no focus
function Restore-Window($Saved) {
  [void][AfkWin]::SetWindowPos($Saved.h, $NOTOP, 0, 0, 0, 0, $STAY)
  $p = $Saved.p; if ($p.showCmd -eq 2) { $p.showCmd = 7 }              # minimised again, without taking the focus
  [void][AfkWin]::SetWindowPlacement($Saved.h, [ref]$p)
  if ($p.showCmd -eq 1) {   # a normal or snapped window: its exact rectangle, which the placement alone does not keep
    $r = $Saved.r; [void][AfkWin]::SetWindowPos($Saved.h, [IntPtr]::Zero, $r.L, $r.T, ($r.R - $r.L), ($r.B - $r.T), ($NOACT -bor $NOZ))
  }
}
function Move-ToCells($Windows, $Cells) {
  $after = $TOP; $f = $NOACT
  if ($Test) { $after = [IntPtr]::Zero; $f = $NOACT -bor $NOZ }
  for ($i = 0; $i -lt $Windows.Count; $i++) {
    $c = $Cells[$i]; [void][AfkWin]::ShowWindow($Windows[$i].h, 4)      # 4 = restore without taking the focus
    [void][AfkWin]::SetWindowPos($Windows[$i].h, $after, $c.x, $c.y, $c.w, $c.h, $f)
  }
}
# every probed point of the screen must belong to a dev window of this page or to the cover
function Test-OnlyOurs($Area, $Handles) {
  for ($x = $Area.X + 8; $x -lt $Area.Right; $x += 40) { for ($y = $Area.Y + 8; $y -lt $Area.Bottom; $y += 40) {
      if ($Handles -notcontains [AfkWin]::RootAt($x, $y)) { return $false } } }
  return $true
}
function Wait-Showing([double]$S) {
  $until = (Get-Date).AddSeconds($S)
  while ((Get-Date) -lt $until) { [System.Windows.Forms.Application]::DoEvents(); Start-Sleep -Milliseconds 50 }
}

if ($Test) { $titles = $TestTitles; $area = New-Object Drawing.Rectangle $TestArea[0], $TestArea[1], $TestArea[2], $TestArea[3]; $scale = 1.0 }
else { $titles = Get-DevTitles $DevNight $Cfg; $area = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $scale = [AfkWin]::GetDpiForSystem() / 96.0 }
$wins = Get-DevWindows $titles
$cap = Get-GridCapacity $area.Width $area.Height $scale $Cfg.grid
Write-Host "$($wins.Count) dev window(s); readable at once: up to $($cap.count) ($($cap.cols) x $($cap.rows), $($area.Width)x$($area.Height), scale $scale)."
$wins | ForEach-Object { Write-Host "  $($_.title)  [$($_.process)]" }
if ($Cmd -eq 'list') { exit 0 }
if (-not $wins.Count) { Write-Host 'No dev window is open.'; exit 1 }
if (-not $Test -and -not [AfkWin]::Unlocked()) { Write-Host 'LOCKED: the screen is locked, a picture would be useless. Unlock the laptop by hand.'; exit 3 }

$size = if ($Each) { 1 } elseif ($OnePage) { $wins.Count } else { $cap.count }
$pages = Split-Pages $wins $size
$saved = @($wins | ForEach-Object { Get-Placement $_.h })
$cover = $null; $code = 0; $n = 0
try {
  if (-not $Test) {
    $cover = New-Object System.Windows.Forms.Form
    $cover.FormBorderStyle = 'None'; $cover.StartPosition = 'Manual'; $cover.BackColor = 'Black'; $cover.ShowInTaskbar = $false; $cover.TopMost = $true
    $cover.Bounds = $area; $cover.Show(); [System.Windows.Forms.Application]::DoEvents()
  }
  foreach ($page in $pages) {
    $n++; $page = @($page)
    # the windows of the other pages go under the cover
    foreach ($w in $wins) { if ($cover) { [void][AfkWin]::SetWindowPos($w.h, $NOTOP, 0, 0, 0, 0, $STAY) } }
    $cells = Get-GridCells $page.Count $area.X $area.Y $area.Width $area.Height $Cfg.grid.gap
    Move-ToCells $page $cells
    if ($Test) {
      for ($i = 0; $i -lt $page.Count; $i++) { $r = (Get-Placement $page[$i].h).r; Write-Host "  at $($r.L),$($r.T) $($r.R - $r.L)x$($r.B - $r.T), wanted $($cells[$i].x),$($cells[$i].y) $($cells[$i].w)x$($cells[$i].h)" }
      continue
    }
    Wait-Showing 1.2                                                    # the terminals redraw their text at the new size
    if (Test-OnlyOurs $area (@($page | ForEach-Object { $_.h }) + $cover.Handle)) { Write-Host "PAGE $n of $($pages.Count): CLEAR, showing for $Seconds s." }
    else { Write-Host "PAGE $n of $($pages.Count): NOT CLEAR, something else is on top (a notification?). Take no picture of this page."; $code = 4 }
    Wait-Showing $Seconds
  }
} finally {
  foreach ($s in $saved) { Restore-Window $s }
  if ($cover) { $cover.Close(); $cover.Dispose() }
  $off = 0
  foreach ($s in $saved) { $now = Get-Placement $s.h
    if ($now.p.showCmd -ne $s.p.showCmd -or ($s.p.showCmd -eq 1 -and ($now.r.L -ne $s.r.L -or $now.r.T -ne $s.r.T -or $now.r.R -ne $s.r.R -or $now.r.B -ne $s.r.B))) { $off++ } }
  Write-Host "$($saved.Count) window(s) put back, $off not exactly where they were."
}
exit $code
