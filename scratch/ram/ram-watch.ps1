# ram-watch.ps1 - Dev Night RAM watchdog (devline Quill, 2026-12-16 overnight).
# Every 10 minutes: measure, append one pass line; when used RAM > 90 %, free memory (< 80 %) by stopping,
# lowest risk first, ONLY (a) allowed background apps and (b) sessions of ARCHIVED devlines. Everything else is
# never touched. Windows PowerShell 5.1, ASCII only.
#   -DryRun        one pass, stops nothing, writes ram\dryrun-<stamp>.jsonl (pretends used RAM is -SimulatePct)
#   -SelfTest      checks the selection / protection rules on a synthetic process list, then exits
#   -Once          one real pass, then exit
[CmdletBinding()]
param(
  [switch]$DryRun,
  [switch]$SelfTest,
  [switch]$Once,
  [double]$SimulatePct = 95,
  [string]$StateDir = 'C:\Users\webag\.claude\skills\dev-night\state\2026-12-15\Quill',
  [string]$StateRoot = 'C:\Users\webag\.claude\skills\dev-night\state',
  [string]$ProjectsRoot = '',
  [string]$Until = '2026-12-16T08:00:00',
  [int]$IntervalSec = 600,
  [double]$HighPct = 90,
  [double]$LowPct = 80,
  [int]$QuietMin = 10,
  [int]$GraceSec = 10
)
$ErrorActionPreference = 'Stop'
if (-not $ProjectsRoot) { $ProjectsRoot = Join-Path $env:USERPROFILE '.claude\projects' }
$SelfCode = 'Quill'
$SelfSession = 'a712bbbb-115e-4ffa-842a-1c226377505d'
$RamDir = Join-Path $StateDir 'ram'
$Utf8 = New-Object System.Text.UTF8Encoding($false)

# names that are never stopped, whatever else says so (second safety layer)
$NeverNames = @('msedge','msedgewebview2','chrome','firefox','opera','brave','zen','vivaldi','iexplore',
  'svchost','system','services','lsass','csrss','wininit','winlogon','smss','explorer','dwm','sihost',
  'WindowsTerminal','OpenConsole','taskmgr','OneDrive','SearchIndexer','MsMpEng','Memory Compression','Registry')
# names a stopped archived-devline tree may contain (anything else in the tree is left alone and logged)
$TreeAllowed = @('claude','node','cmd','conhost','powershell','pwsh','bash','sh','uv','uvx','python','python3','java','bun','deno','npx','npm','git')

function Add-Line([string]$Path, [string]$Text) { [System.IO.File]::AppendAllText($Path, $Text + "`n", $Utf8) }
function Add-Json([string]$Path, $Obj) { Add-Line $Path ($Obj | ConvertTo-Json -Compress -Depth 8) }
function Log-Md([string]$Text) { Add-Line (Join-Path $StateDir 'log.md') $Text }
function Test-Never([string]$Name) {
  if ($NeverNames -contains $Name) { return $true }
  if ($Name -like 'asw*' -or $Name -like 'Avast*') { return $true }
  return $false
}

function Get-Mem {
  $os = Get-CimInstance Win32_OperatingSystem
  $total = [math]::Round($os.TotalVisibleMemorySize / 1024)
  $free = [math]::Round($os.FreePhysicalMemory / 1024)
  $avail = $null
  try { $avail = [int](Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory).AvailableMBytes } catch { $avail = $null }
  if ($null -eq $avail) { $avail = $free }
  $limit = [math]::Round($os.TotalVirtualMemorySize / 1024)
  $commitFree = [math]::Round($os.FreeVirtualMemory / 1024)
  return [pscustomobject]@{
    TotalMB = $total; FreeMB = $free; AvailMB = $avail; UsedMB = $total - $avail
    UsedPct = [math]::Round(100.0 * ($total - $avail) / $total, 1)
    UsedPctFree = [math]::Round(100.0 * ($total - $free) / $total, 1)
    CommitUsedMB = $limit - $commitFree; CommitLimitMB = $limit
  }
}

function Get-Snap {
  $list = New-Object System.Collections.ArrayList
  foreach ($w in (Get-CimInstance Win32_Process)) {
    $cmd = ''
    if ($w.CommandLine) { $cmd = [string]$w.CommandLine }
    $cr = ''
    if ($w.CreationDate) { $cr = $w.CreationDate.ToString('o') }
    $nm = [string]$w.Name
    if ($nm -like '*.exe') { $nm = $nm.Substring(0, $nm.Length - 4) }
    [void]$list.Add([pscustomobject]@{
      Pid = [int]$w.ProcessId; Ppid = [int]$w.ParentProcessId; Name = $nm; Cmd = $cmd
      WsMB = [math]::Round($w.WorkingSetSize / 1MB, 1); PrivMB = [math]::Round($w.PrivatePageCount / 1MB, 1)
      Created = $cr; Path = [string]$w.ExecutablePath })
  }
  return , $list.ToArray()
}

function New-Index($snap) {
  $by = @{}; $kids = @{}
  foreach ($p in $snap) {
    $by[$p.Pid] = $p
    if (-not $kids.ContainsKey($p.Ppid)) { $kids[$p.Ppid] = New-Object System.Collections.ArrayList }
    [void]$kids[$p.Ppid].Add($p.Pid)
  }
  return @{ By = $by; Kids = $kids }
}

function Get-Ancestors($ix, [int]$start) {
  $out = New-Object System.Collections.ArrayList
  $cur = $start; $n = 0
  while ($cur -and $ix.By.ContainsKey($cur) -and $n -lt 40) {
    [void]$out.Add($cur)
    $par = $ix.By[$cur].Ppid
    if ($par -eq $cur -or $par -eq 0) { break }
    $cur = $par; $n++
  }
  return $out.ToArray()
}

function Get-Tree($ix, [int]$root) {
  $res = New-Object System.Collections.ArrayList
  $q = New-Object System.Collections.Queue
  $seen = @{}
  $q.Enqueue($root)
  while ($q.Count -gt 0) {
    $c = [int]$q.Dequeue()
    if ($seen.ContainsKey($c)) { continue }
    $seen[$c] = 1
    [void]$res.Add($c)
    if ($ix.Kids.ContainsKey($c)) {
      foreach ($k in $ix.Kids[$c]) {
        if ($k -ne $c -and [string]::CompareOrdinal($ix.By[$k].Created, $ix.By[$c].Created) -ge 0) { $q.Enqueue($k) }
      }
    }
  }
  return $res.ToArray()
}

# ---- real-world context lookups (replaced by fakes in -SelfTest) ----
function Get-ArchiveInfo([string]$Code) {
  $found = 0; $archived = 0; $latest = [datetime]::MinValue
  foreach ($night in (Get-ChildItem -LiteralPath $StateRoot -Directory -ErrorAction SilentlyContinue)) {
    foreach ($d in (Get-ChildItem -LiteralPath $night.FullName -Directory -ErrorAction SilentlyContinue)) {
      if ($d.Name -ieq $Code) {
        $found++
        $a = Join-Path $d.FullName 'archive.json'
        if (Test-Path -LiteralPath $a) { $archived++; $t = (Get-Item -LiteralPath $a).LastWriteTime; if ($t -gt $latest) { $latest = $t } }
      }
    }
  }
  return @{ Found = $found; AllArchived = ($found -gt 0 -and $found -eq $archived); ArchiveTime = $latest }
}

function Get-TranscriptAgeMin([string]$Code, [string]$Cmd) {
  $newest = $null
  $dirs = @(Get-ChildItem -LiteralPath $ProjectsRoot -Directory -ErrorAction SilentlyContinue)
  foreach ($d in $dirs) {
    if ($d.Name -match ('-worktrees-' + [regex]::Escape($Code) + '$')) {
      foreach ($f in (Get-ChildItem -LiteralPath $d.FullName -Recurse -Filter *.jsonl -File -ErrorAction SilentlyContinue)) {
        if ($null -eq $newest -or $f.LastWriteTime -gt $newest) { $newest = $f.LastWriteTime }
      }
    }
  }
  $m = [regex]::Match($Cmd, '(?:--session-id|--resume)\s+([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})')
  if ($m.Success) {
    $sid = $m.Groups[1].Value
    foreach ($d in $dirs) {
      $f = Join-Path $d.FullName ($sid + '.jsonl')
      if (Test-Path -LiteralPath $f) { $t = (Get-Item -LiteralPath $f).LastWriteTime; if ($null -eq $newest -or $t -gt $newest) { $newest = $t } }
      $sub = Join-Path $d.FullName $sid
      if (Test-Path -LiteralPath $sub) {
        foreach ($f2 in (Get-ChildItem -LiteralPath $sub -Recurse -Filter *.jsonl -File -ErrorAction SilentlyContinue)) {
          if ($null -eq $newest -or $f2.LastWriteTime -gt $newest) { $newest = $f2.LastWriteTime }
        }
      }
    }
  }
  if ($null -eq $newest) { return $null }
  return [math]::Round(((Get-Date) - $newest).TotalMinutes, 1)
}

function Get-SteamGame($snap) {
  foreach ($p in $snap) { if ($p.Path -match '\\steamapps\\common\\') { return ('game-process:' + $p.Name) } }
  try {
    $v = (Get-ItemProperty -Path 'HKCU:\Software\Valve\Steam' -Name RunningAppID -ErrorAction Stop).RunningAppID
    if ($null -eq $v) { return 'unknown' }
    if ([int]$v -ne 0) { return ('appid:' + $v) }
    return $null
  } catch { return 'unknown' }
}

function New-Ctx {
  return @{
    SelfPid = $PID
    ArchiveInfo = { param($code) Get-ArchiveInfo $code }
    TranscriptAge = { param($code, $cmd) Get-TranscriptAgeMin $code $cmd }
    SteamGame = { param($snap) Get-SteamGame $snap }
  }
}

# ---- selection ----
$AppGroups = @(
  @{ Id = 'nvidia-overlay'; Label = 'NVIDIA Overlay'; Names = @('NVIDIA Overlay'); Back = 'reopen the NVIDIA App (overlay restarts with it)' },
  @{ Id = 'copilot'; Label = 'Microsoft Copilot app'; Names = @('copilotapphost','copilotapp'); Back = 'start Microsoft Copilot from the Start menu' },
  @{ Id = 'spotify'; Label = 'Spotify'; Names = @('Spotify'); Back = 'start Spotify' },
  @{ Id = 'steam-helpers'; Label = 'Steam web helpers'; Names = @('steamwebhelper'); Back = 'Steam respawns its web helpers; restart Steam if its window stays blank'; Steam = $true },
  @{ Id = 'discord'; Label = 'Discord'; Names = @('Discord'); Back = 'start Discord' }
)

function Build-Items($snap, $ix, $ctx) {
  $by = $ix.By
  $prot = New-Object 'System.Collections.Generic.HashSet[int]'
  foreach ($a in @(Get-Ancestors $ix $ctx.SelfPid)) { [void]$prot.Add([int]$a) }
  foreach ($t in @(Get-Tree $ix $ctx.SelfPid)) { [void]$prot.Add([int]$t) }
  $sessions = New-Object System.Collections.ArrayList
  $eligible = New-Object System.Collections.ArrayList

  # pass 1: Claude Desktop app and everything it started is never touched
  foreach ($p in $snap) {
    $isDesk = ($p.Path -match 'WindowsApps\\Claude_') -or ($p.Cmd -match 'WindowsApps\\Claude_') -or ($p.Cmd -match '\\AppData\\Roaming\\Claude\\claude-code\\') -or ($p.Path -match '\\AppData\\Roaming\\Claude\\claude-code\\')
    if ($isDesk) { foreach ($t in @(Get-Tree $ix $p.Pid)) { [void]$prot.Add([int]$t) } }
  }
  # pass 2: interactive claude sessions
  foreach ($p in $snap) {
    if ($p.Name -ne 'claude') { continue }
    if ($prot.Contains($p.Pid) -and ($p.Path -match 'WindowsApps|Roaming\\Claude\\')) { continue }
    if ($p.Cmd -match '--type=|--bg-pty-host|daemon run') { continue }
    if ($p.Cmd -match 'WindowsApps\\Claude_|\\AppData\\Roaming\\Claude\\claude-code\\') { continue }
    $code = $null
    $m = [regex]::Match($p.Cmd, '-n\s+[''"]?([A-Za-z][\w-]*) \(')
    if ($m.Success) { $code = $m.Groups[1].Value }
    if (-not $code) { $m = [regex]::Match($p.Cmd, 'Dev Night devline ([A-Za-z][\w-]*)\.'); if ($m.Success) { $code = $m.Groups[1].Value } }
    $kind = 'other'; $decision = 'protected: not a recognised devline'
    $isElig = $false; $idle = $null
    $tree = @(Get-Tree $ix $p.Pid)
    $treeMB = 0.0; foreach ($t in $tree) { $treeMB += $by[$t].WsMB }
    if ($p.Cmd -match [regex]::Escape($SelfSession) -or ($code -and $code -ieq $SelfCode)) { $kind = 'self'; $decision = 'protected: this session (Quill)' }
    elseif ($p.Cmd -match 'you are Tower' -or ($code -and $code -ieq 'Tower')) { $kind = 'tower'; $decision = 'protected: Tower' }
    elseif ($code) {
      $kind = 'devline'
      $info = & $ctx.ArchiveInfo $code
      if ($info.Found -lt 1) { $decision = 'protected: no state folder found' }
      elseif (-not $info.AllArchived) { $decision = 'protected: devline without archive.json' }
      else {
        $started = [datetime]::MinValue
        if ($p.Created) { try { $started = [datetime]::Parse($p.Created) } catch { $started = [datetime]::MaxValue } } else { $started = [datetime]::MaxValue }
        if ($started -gt $info.ArchiveTime) { $decision = 'protected: started after its archive (reopened)' }
        else {
          $idle = & $ctx.TranscriptAge $code $p.Cmd
          if ($null -eq $idle) { $decision = 'protected: no transcript found (unsure)' }
          elseif ($idle -lt $QuietMin) { $decision = ('protected: transcript written {0} min ago' -f $idle) }
          else { $isElig = $true; $decision = ('ELIGIBLE: archived devline, transcript quiet {0} min' -f $idle) }
        }
      }
    }
    [void]$sessions.Add([pscustomobject]@{ pid = $p.Pid; kind = $kind; code = $code; treeMB = [math]::Round($treeMB, 0); idleMin = $idle; decision = $decision })
    if ($isElig) { [void]$eligible.Add(@{ P = $p; Code = $code; Idle = $idle; Tree = $tree; TreeMB = $treeMB }) }
    else { foreach ($t in $tree) { [void]$prot.Add([int]$t) } }
  }

  $items = New-Object System.Collections.ArrayList
  # class a: background apps, lowest risk first
  foreach ($g in $AppGroups) {
    $procs = @($snap | Where-Object { $g.Names -contains $_.Name -and -not $prot.Contains($_.Pid) -and -not (Test-Never $_.Name) })
    if ($procs.Count -eq 0) { continue }
    if ($g.Steam) {
      $game = & $ctx.SteamGame $snap
      if ($game) { [void]$sessions.Add([pscustomobject]@{ pid = 0; kind = 'app'; code = $null; treeMB = 0; idleMin = $null; decision = ('skip steam helpers: ' + $game) }); continue }
    }
    $ws = 0.0; $ids = @{}
    foreach ($q in $procs) { $ws += $q.WsMB; $ids[[string]$q.Pid] = $q.Created }
    [void]$items.Add(@{ Id = $g.Id; Class = 'a'; Label = $g.Label; Code = $null; Pids = @($procs | ForEach-Object { $_.Pid }); Idents = $ids; WsMB = [math]::Round($ws, 1); Back = $g.Back; Idle = $null; Left = @() })
  }
  # class b: archived devline sessions (deepest first, claude, then its launch.ps1 host)
  $bItems = New-Object System.Collections.ArrayList
  foreach ($e in $eligible) {
    $p = $e.P
    $kill = New-Object System.Collections.ArrayList; $left = New-Object System.Collections.ArrayList
    $rev = @($e.Tree); [array]::Reverse($rev)
    $bad = $false
    foreach ($t in $rev) {
      $q = $by[$t]
      if ($prot.Contains($t)) { $bad = $true; break }
      if (Test-Never $q.Name) { $bad = $true; break }
      if ($TreeAllowed -contains $q.Name) { [void]$kill.Add($t) } else { [void]$left.Add(('{0}:{1}' -f $q.Name, $t)) }
    }
    if ($bad) { continue }
    # the launch.ps1 PowerShell host, only when it hosts nothing else
    $hostPid = $p.Ppid
    if ($by.ContainsKey($hostPid)) {
      $h = $by[$hostPid]
      if ($h.Name -match '^(powershell|pwsh)$' -and $h.Cmd -match ('\\' + [regex]::Escape($e.Code) + '\\launch\.ps1') -and -not $prot.Contains($hostPid)) {
        $others = 0
        if ($ix.Kids.ContainsKey($hostPid)) { foreach ($k in $ix.Kids[$hostPid]) { if ($e.Tree -notcontains $k) { $others++ } } }
        if ($others -eq 0) { [void]$kill.Add($hostPid) }
      }
    }
    $ids = @{}; $ws = 0.0
    foreach ($k in $kill) { $ids[[string]$k] = $by[$k].Created; $ws += $by[$k].WsMB }
    [void]$bItems.Add(@{ Id = ('devline-' + $e.Code); Class = 'b'; Label = ('archived devline ' + $e.Code); Code = $e.Code; Pids = @($kill); Idents = $ids; WsMB = [math]::Round($ws, 1); Back = ('claude -r ' + $e.Code + ' in its worktree'); Idle = $e.Idle; Left = @($left) })
  }
  foreach ($b in ($bItems | Sort-Object { - $_.Idle }, { - $_.WsMB })) { [void]$items.Add($b) }
  return @{ Items = @($items); Sessions = @($sessions); Prot = $prot }
}

# ---- stopping ----
function Test-Owned([int]$ProcId) {
  $w = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $ProcId) -ErrorAction SilentlyContinue
  if (-not $w) { return $false }
  $o = Invoke-CimMethod -InputObject $w -MethodName GetOwner
  return ($o -and $o.User -ieq $env:USERNAME -and $o.Domain -ieq $env:USERDOMAIN)
}
function Test-Same([int]$ProcId, [string]$Created) {
  $w = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $ProcId) -ErrorAction SilentlyContinue
  if (-not $w -or -not $w.CreationDate) { return $false }
  return ($w.CreationDate.ToString('o') -eq $Created)
}

function Stop-Item($item, $prot) {
  $stopped = New-Object System.Collections.ArrayList
  $skipped = New-Object System.Collections.ArrayList
  $forced = 0
  $todo = New-Object System.Collections.ArrayList
  foreach ($procId in $item.Pids) {
    $cr = $item.Idents[[string]$procId]
    if ($prot.Contains([int]$procId)) { [void]$skipped.Add("$procId protected"); continue }
    if (-not (Test-Same $procId $cr)) { [void]$skipped.Add("$procId gone-or-reused"); continue }
    if (-not (Test-Owned $procId)) { [void]$skipped.Add("$procId not-owned"); continue }
    [void]$todo.Add($procId)
  }
  $closed = 0
  foreach ($procId in $todo) {
    $gp = Get-Process -Id $procId -ErrorAction SilentlyContinue
    if ($gp -and $gp.MainWindowHandle -ne [IntPtr]::Zero) { if ($gp.CloseMainWindow()) { $closed++ } }
  }
  if ($closed -gt 0) {
    $t0 = Get-Date
    while (((Get-Date) - $t0).TotalSeconds -lt $GraceSec) {
      $alive = 0
      foreach ($procId in $todo) { if (Test-Same $procId $item.Idents[[string]$procId]) { $alive++ } }
      if ($alive -eq 0) { break }
      Start-Sleep -Seconds 1
    }
  }
  foreach ($procId in $todo) {
    if (Test-Same $procId $item.Idents[[string]$procId]) {
      try { Stop-Process -Id $procId -Force -ErrorAction Stop; $forced++; [void]$stopped.Add($procId) } catch { [void]$skipped.Add("$procId stop-failed") }
    } else { [void]$stopped.Add($procId) }
  }
  return @{ Stopped = @($stopped); Skipped = @($skipped); Forced = $forced; Closed = $closed }
}

# ---- self test on a synthetic process list ----
function New-P([int]$ProcId, [int]$Ppid, [string]$Name, [string]$Cmd, [double]$Ws, [string]$Created, [string]$Path) {
  return [pscustomobject]@{ Pid = $ProcId; Ppid = $Ppid; Name = $Name; Cmd = $Cmd; WsMB = $Ws; PrivMB = $Ws; Created = $Created; Path = $Path }
}
function Invoke-SelfTest {
  $old = '2026-12-15T10:00:00.0000000+01:00'
  $late = '2026-12-16T01:00:00.0000000+01:00'
  $sn = @(
    (New-P 4 0 'System' '' 1 $old ''),
    (New-P 100 4 'WindowsTerminal' 'wt.exe' 100 $old ''),
    (New-P 110 100 'powershell' 'powershell -NoExit -File C:\x\state\2026-12-15\Tower\launch.ps1' 60 $old ''),
    (New-P 111 110 'claude' 'claude.exe "Dev Night: you are Tower" -n "Tower (orchestration)"' 200 $old ''),
    (New-P 112 111 'node' 'node mcp' 150 $old ''),
    (New-P 120 100 'powershell' 'powershell -NoExit -File C:\x\state\2026-12-15\Alpha\launch.ps1' 60 $old ''),
    (New-P 121 120 'claude' "claude.exe ""Dev Night devline Alpha. Read"" -n 'Alpha (test)' --session-id 11111111-1111-1111-1111-111111111111" 200 $old ''),
    (New-P 122 121 'cmd' 'cmd /c npx x' 5 $old ''),
    (New-P 123 122 'node' 'node x' 150 $old ''),
    (New-P 124 122 'conhost' 'conhost' 5 $old ''),
    (New-P 125 121 'dotnet' 'dotnet something' 80 $old ''),
    (New-P 130 100 'powershell' 'powershell -NoExit -File C:\x\state\2026-12-15\Beta\launch.ps1' 60 $old ''),
    (New-P 131 130 'claude' "claude.exe -n 'Beta (live)'" 200 $old ''),
    (New-P 132 131 'node' 'node mcp' 150 $old ''),
    (New-P 140 100 'powershell' 'powershell -NoExit -File C:\x\state\2026-12-15\Gamma\launch.ps1' 60 $old ''),
    (New-P 141 140 'claude' "claude.exe -n 'Gamma (busy)'" 200 $old ''),
    (New-P 142 141 'node' 'node mcp' 150 $old ''),
    (New-P 150 4 'claude' '"C:\Program Files\WindowsApps\Claude_1.0\app\claude.exe"' 150 $old 'C:\Program Files\WindowsApps\Claude_1.0\app\claude.exe'),
    (New-P 151 150 'claude' 'C:\Users\u\AppData\Roaming\Claude\claude-code\2.1\claude.exe --output-format stream-json' 150 $old ''),
    (New-P 152 151 'node' 'node mcp-of-desktop' 150 $old ''),
    (New-P 160 4 'Spotify' 'Spotify.exe' 90 $old ''),
    (New-P 161 160 'Spotify' 'Spotify.exe --type=renderer' 90 $old ''),
    (New-P 162 4 'msedge' 'msedge.exe' 200 $old ''),
    (New-P 163 4 'Discord' 'Discord.exe' 300 $old ''),
    (New-P 164 4 'NVIDIA Overlay' 'NVIDIA Overlay.exe' 200 $old ''),
    (New-P 165 4 'steamwebhelper' 'steamwebhelper.exe' 100 $old ''),
    (New-P 170 100 'powershell' 'powershell -NoExit -File C:\x\state\2026-12-15\Delta\launch.ps1' 60 $late ''),
    (New-P 171 170 'claude' "claude.exe -n 'Delta (reopened)'" 200 $late ''),
    (New-P 180 100 'powershell' 'powershell -NoExit -File C:\x\state\2026-12-15\Quill\launch.ps1' 60 $old ''),
    (New-P 181 180 'claude' "claude.exe -n 'Quill (RAM)' --session-id a712bbbb-115e-4ffa-842a-1c226377505d" 200 $old ''),
    (New-P 182 181 'powershell' 'powershell ram-watch.ps1' 60 $old ''),
    (New-P 190 100 'powershell' 'powershell -NoExit -File C:\x\state\2026-12-15\Echo\launch.ps1' 60 $old ''),
    (New-P 191 190 'claude' "claude.exe -n 'Echo (old)'" 200 $old ''),
    (New-P 192 190 'node' 'node other-child-of-host' 50 $old ''),
    (New-P 200 100 'powershell' 'powershell -NoExit -File C:\x\state\2026-12-15\Foxtrot\launch.ps1' 60 $old ''),
    (New-P 201 200 'claude' "claude.exe -n 'Foxtrot (no transcript)'" 200 $old '')
  )
  $ix = New-Index $sn
  $arch = @{
    alpha = @{ Found = 1; AllArchived = $true; ArchiveTime = [datetime]'2026-12-15T23:00:00' }
    beta = @{ Found = 1; AllArchived = $false; ArchiveTime = [datetime]::MinValue }
    gamma = @{ Found = 1; AllArchived = $true; ArchiveTime = [datetime]'2026-12-15T23:00:00' }
    delta = @{ Found = 1; AllArchived = $true; ArchiveTime = [datetime]'2026-12-15T23:00:00' }
    quill = @{ Found = 1; AllArchived = $true; ArchiveTime = [datetime]'2026-12-15T23:00:00' }
    echo = @{ Found = 1; AllArchived = $true; ArchiveTime = [datetime]'2026-12-15T23:00:00' }
    foxtrot = @{ Found = 1; AllArchived = $true; ArchiveTime = [datetime]'2026-12-15T23:00:00' }
  }
  $age = @{ alpha = 120.0; gamma = 3.0; echo = 90.0; beta = 500.0; quill = 500.0; delta = 500.0 }
  $ctx = @{
    SelfPid = 182
    ArchiveInfo = { param($code) $arch[$code.ToLower()] }.GetNewClosure()
    TranscriptAge = { param($code, $cmd) $age[$code.ToLower()] }.GetNewClosure()
    SteamGame = { param($snap) 'appid:730' }
  }
  $r = Build-Items $sn $ix $ctx
  $ids = @($r.Items | ForEach-Object { $_.Id })
  $script:fail = 0
  function Check([string]$What, [bool]$Ok) { if ($Ok) { Write-Output ('PASS ' + $What) } else { Write-Output ('FAIL ' + $What); $script:fail++ } }
  Check 'archived+quiet devline Alpha is selected' ($ids -contains 'devline-Alpha')
  $alpha = $r.Items | Where-Object { $_.Id -eq 'devline-Alpha' }
  Check 'Alpha kill list = tree (123,124,122) + claude 121 + host 120, deepest first' (($alpha.Pids -join ',') -eq '124,123,122,121,120')
  Check 'Alpha: non-whitelisted child (dotnet 125) is left alone' ($alpha.Left.Count -eq 1 -and ($alpha.Pids -notcontains 125))
  Check 'devline without archive (Beta) not selected' (-not ($ids -contains 'devline-Beta'))
  Check 'archived devline with recent transcript (Gamma) not selected' (-not ($ids -contains 'devline-Gamma'))
  Check 'reopened devline (Delta) not selected' (-not ($ids -contains 'devline-Delta'))
  Check 'devline with no transcript (Foxtrot) not selected' (-not ($ids -contains 'devline-Foxtrot'))
  Check 'Quill itself not selected even if archived' (-not ($ids -contains 'devline-Quill'))
  Check 'Tower not selected' (-not ($ids -contains 'devline-Tower'))
  $echo = $r.Items | Where-Object { $_.Id -eq 'devline-Echo' }
  Check 'Echo selected, but its host (shared with another child) is NOT killed' ($echo -and ($echo.Pids -notcontains 190) -and ($echo.Pids -contains 191))
  Check 'Spotify (2 procs) selected' ($ids -contains 'spotify' -and (($r.Items | Where-Object { $_.Id -eq 'spotify' }).Pids.Count -eq 2))
  Check 'Discord + NVIDIA Overlay selected' ($ids -contains 'discord' -and $ids -contains 'nvidia-overlay')
  Check 'Steam helpers skipped while a game runs' (-not ($ids -contains 'steam-helpers'))
  $all = @(); foreach ($i in $r.Items) { $all += $i.Pids }
  Check 'Edge never in any list' (-not ($all -contains 162))
  Check 'Desktop app tree (150,151,152) never in any list' (-not ($all -contains 150 -or $all -contains 151 -or $all -contains 152))
  Check 'Tower tree (110-112) never in any list' (-not ($all -contains 110 -or $all -contains 111 -or $all -contains 112))
  Check 'Quill tree (180-182) never in any list' (-not ($all -contains 180 -or $all -contains 181 -or $all -contains 182))
  Check 'Beta/Gamma/Delta trees never in any list' (-not ($all -contains 131 -or $all -contains 132 -or $all -contains 141 -or $all -contains 142 -or $all -contains 171 -or $all -contains 170))
  $order = ($ids -join ',')
  $lastApp = -1; $firstDev = 999
  for ($i = 0; $i -lt $ids.Count; $i++) { if ($ids[$i] -like 'devline-*') { if ($i -lt $firstDev) { $firstDev = $i } } else { $lastApp = $i } }
  Check 'order: apps before devlines' ($lastApp -lt $firstDev)
  Write-Output ("order: " + $order)
  if ($script:fail -gt 0) { Write-Output ("SELFTEST FAILED: " + $script:fail); exit 1 } else { Write-Output 'SELFTEST OK'; exit 0 }
}

if ($SelfTest) { Invoke-SelfTest }

# ---- one pass ----
function Invoke-Pass([int]$PassNo, $ctx) {
  $mem = Get-Mem
  $snap = Get-Snap
  $ix = New-Index $snap
  $b = Build-Items $snap $ix $ctx
  $groups = @($snap | Group-Object Name | ForEach-Object {
    $ws = 0.0; $pv = 0.0; foreach ($x in $_.Group) { $ws += $x.WsMB; $pv += $x.PrivMB }
    [pscustomobject]@{ name = $_.Name; count = $_.Count; wsMB = [math]::Round($ws, 0); privMB = [math]::Round($pv, 0) } } | Sort-Object wsMB -Descending | Select-Object -First 12)
  $simUsed = $mem.UsedPct
  if ($DryRun -and $SimulatePct -gt $simUsed) { $simUsed = $SimulatePct }
  $triggered = ($simUsed -gt $HighPct)
  $actions = New-Object System.Collections.ArrayList
  $plan = New-Object System.Collections.ArrayList
  $left = $mem
  if ($triggered) {
    $attempted = @{}
    $simAvail = $mem.TotalMB * (1 - $simUsed / 100.0)
    while ($true) {
      if ($DryRun) { if ((100.0 * ($mem.TotalMB - $simAvail) / $mem.TotalMB) -lt $LowPct) { break } }
      else { $left = Get-Mem; if ($left.UsedPct -lt $LowPct) { break } }
      $snap = Get-Snap; $ix = New-Index $snap; $b = Build-Items $snap $ix $ctx
      $item = $null
      foreach ($c in $b.Items) { if (-not $attempted.ContainsKey($c.Id)) { $item = $c; break } }
      if ($null -eq $item) { break }
      $attempted[$item.Id] = 1
      $names = @($item.Pids | ForEach-Object { if ($ix.By.ContainsKey($_)) { $ix.By[$_].Name } })
      $rootPid = $item.Pids[0]
      if ($item.Class -eq 'b') { $rootPid = $item.Pids[$item.Pids.Count - 1] }
      if ($DryRun) {
        $simAvail += $item.WsMB
        [void]$plan.Add([ordered]@{ wouldStop = $item.Id; class = $item.Class; label = $item.Label; pids = $item.Pids; names = $names; mbFreed = $item.WsMB; idleMin = $item.Idle; leftAlone = $item.Left; back = $item.Back })
        continue
      }
      $before = Get-Mem
      $res = Stop-Item $item $b.Prot
      Start-Sleep -Seconds 8
      $after = Get-Mem
      $act = [ordered]@{ format = 'dn-ram-action'; version = 1; time = (Get-Date).ToString('s'); pid = $rootPid
        name = $(if ($ix.By.ContainsKey($rootPid)) { $ix.By[$rootPid].Name } else { '' }); class = $item.Class; item = $item.Label
        pids = $item.Pids; stopped = $res.Stopped; skipped = $res.Skipped; forced = $res.Forced; leftAlone = $item.Left
        mbFreed = $item.WsMB; availBeforeMB = $before.AvailMB; availAfterMB = $after.AvailMB; usedPctBefore = $before.UsedPct; usedPctAfter = $after.UsedPct; back = $item.Back }
      Add-Json (Join-Path $RamDir 'actions.jsonl') $act
      [void]$actions.Add($act)
      Log-Md ('- {0} WATCHDOG STOP {1} (class {2}): {3} pids, ~{4} MB ws, used {5}% -> {6}%. Back: {7}' -f (Get-Date).ToString('HH:mm'), $item.Label, $item.Class, $res.Stopped.Count, $item.WsMB, $before.UsedPct, $after.UsedPct, $item.Back)
      $left = $after
    }
  }
  $rec = [ordered]@{ format = 'dn-ram-pass'; version = 1; time = (Get-Date).ToString('s'); pass = $PassNo; dryRun = [bool]$DryRun
    totalMB = $mem.TotalMB; freeMB = $mem.FreeMB; availMB = $mem.AvailMB; usedMB = $mem.UsedMB; usedPct = $mem.UsedPct; usedPctFree = $mem.UsedPctFree
    commitUsedMB = $mem.CommitUsedMB; commitLimitMB = $mem.CommitLimitMB; triggered = $triggered; simulatedUsedPct = $(if ($DryRun) { $simUsed } else { $null })
    topGroups = $groups; claudeSessions = @($b.Sessions); candidates = @($b.Items | ForEach-Object { [ordered]@{ id = $_.Id; class = $_.Class; pids = $_.Pids.Count; mb = $_.WsMB; idleMin = $_.Idle } })
    actions = $actions.Count; usedPctEnd = $left.UsedPct }
  if ($DryRun) {
    $f = Join-Path $RamDir ('dryrun-' + (Get-Date).ToString('yyyyMMdd-HHmmss') + '.jsonl')
    Add-Json $f $rec
    foreach ($x in $plan) { Add-Json $f $x }
    return $rec
  }
  Add-Json (Join-Path $RamDir 'passes.jsonl') $rec
  return $rec
}

# ---- main ----
New-Item -ItemType Directory -Force -Path $RamDir | Out-Null
$ctx = New-Ctx
if ($DryRun) {
  $r = Invoke-Pass 0 $ctx
  Write-Output ('dry-run done: used {0}% (avail-based), {1}% (free-based); wrote ram\dryrun-*.jsonl' -f $r.usedPct, $r.usedPctFree)
  exit 0
}
Set-Content -LiteralPath (Join-Path $RamDir 'watch.pid') -Value $PID -Encoding ASCII
$untilDt = [datetime]::Parse($Until)
Log-Md ('- {0} WATCHDOG started, pid {1}, until {2}, every {3}s, act >{4}% to <{5}%' -f (Get-Date).ToString('HH:mm'), $PID, $Until, $IntervalSec, $HighPct, $LowPct)
$passNo = 0; $errRun = 0; $lastHour = [datetime]::MinValue; $stopFile = Join-Path $RamDir 'STOP'
while ((Get-Date) -lt $untilDt) {
  if (Test-Path -LiteralPath $stopFile) { Log-Md ('- {0} WATCHDOG stopped by ram\STOP file' -f (Get-Date).ToString('HH:mm')); break }
  $passNo++
  try {
    $rec = Invoke-Pass $passNo $ctx
    $errRun = 0
    if (((Get-Date) - $lastHour).TotalMinutes -ge 60) {
      $lastHour = Get-Date
      Log-Md ('- {0} watchdog pass {1}: used {2}% (free {3} MB, commit {4}/{5} MB), {6} candidate item(s), no action needed unless >{7}%' -f (Get-Date).ToString('HH:mm'), $passNo, $rec.usedPct, $rec.availMB, $rec.commitUsedMB, $rec.commitLimitMB, @($rec.candidates).Count, $HighPct)
    }
  } catch {
    $errRun++
    Add-Json (Join-Path $RamDir 'passes.jsonl') ([ordered]@{ format = 'dn-ram-pass'; version = 1; time = (Get-Date).ToString('s'); pass = $passNo; error = [string]$_.Exception.Message; line = $_.InvocationInfo.ScriptLineNumber })
    if ($errRun -ge 3) {
      Log-Md ('- {0} FAILED: watchdog errored on 3 passes in a row ({1}); stopped it, left stopped' -f (Get-Date).ToString('HH:mm'), $_.Exception.Message)
      exit 2
    }
  }
  if ($Once) { break }
  $remain = ($untilDt - (Get-Date)).TotalSeconds
  if ($remain -le 0) { break }
  $sleep = [math]::Min($IntervalSec, [int]$remain)
  $t0 = Get-Date
  while (((Get-Date) - $t0).TotalSeconds -lt $sleep) {
    if (Test-Path -LiteralPath $stopFile) { break }
    Start-Sleep -Seconds 5
  }
}
Log-Md ('- {0} WATCHDOG ended after {1} passes' -f (Get-Date).ToString('HH:mm'), $passNo)
$node = Get-Command node -ErrorAction SilentlyContinue
$mjs = Join-Path $PSScriptRoot 'morning.js'
if ($node -and (Test-Path -LiteralPath $mjs)) { try { & $node.Source $mjs $StateDir | Out-Null } catch { } }
exit 0
