<#
  vrg-term.ps1 - the typed VRG terminals (Dev, Job, Remote, Night, Ops, Personal): one launcher, launcher\terminals\types.json.
    powershell -NoExit -NoLogo -ExecutionPolicy Bypass -File launcher\terminals\vrg-term.ps1 -Type dev [-NoClaude] [-DryRun]
  Master is not one of these: it is C:\VRG-master\vrg-master.ps1, the only elevated terminal. This launcher refuses an
  elevated token, and the Claude it starts gets types.json's deny list (no RunAs, no registry/disk/scheduled-task changes,
  no force push, no push to main) plus the type's own rules, and cannot switch to bypass mode.
  The roots come from where this checkout sits (H:\VRG or C:\VRG-rescue\VRG), never from a fixed path.
  ASCII only: Windows PowerShell 5.1 misreads accents in a BOM-less script.
#>
param(
  [Parameter(Mandatory = $true)][string]$Type,
  [switch]$NoClaude,
  [switch]$DryRun        # print what would start (folder, claude arguments, settings) and stop; used by the self-test
)
$ErrorActionPreference = 'Continue'

# ---------------------------------------------------------------- roots (from this checkout's place)
$global:VT_DIR  = $PSScriptRoot
$global:VT_REPO = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$global:VT_FULL = Split-Path $global:VT_REPO -Parent
$global:VT_VRG  = Split-Path $global:VT_FULL -Parent
# a worktree under .claude\worktrees is not the main checkout: climb to the main one for FULL / VRG
if ($global:VT_REPO -match '^(.*)\\\.claude\\worktrees\\[^\\]+$') {
  $main = $Matches[1]; $global:VT_FULL = Split-Path $main -Parent; $global:VT_VRG = Split-Path $global:VT_FULL -Parent
}

$R = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'types.json') -Raw -Encoding UTF8 | ConvertFrom-Json
if ($R.format -ne 'vrg-terminal-types' -or $R.version -ne 1) { Write-Host 'types.json: unknown format' -ForegroundColor Red; return }
$T = $R.types | Where-Object { $_.id -eq $Type } | Select-Object -First 1
if (-not $T) { Write-Host ("unknown type '$Type'. types: " + (($R.types | ForEach-Object { $_.id }) -join ' ')) -ForegroundColor Red; return }
if ($T.admin) { Write-Host "'$($T.name)' is the Master: start it from its own shortcut (C:\VRG-master\vrg-master.ps1)." -ForegroundColor Yellow; return }

# ---------------------------------------------------------------- never elevated
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if ($isAdmin -and -not $DryRun) {
  Write-Host ''
  Write-Host "  $($T.name) never runs as Administrator. Only VRG Master is elevated." -ForegroundColor Red
  Write-Host '  Start this shortcut normally (not "Run as administrator"), or do the admin step in VRG Master.' -ForegroundColor Red
  Write-Host ''
  return
}

$ConsoleColor = @{ green = 'Green'; orange = 'DarkYellow'; purple = 'Magenta'; blue = 'Blue'; red = 'Red'; yellow = 'Yellow'; cyan = 'Cyan'; pink = 'Magenta' }[[string]$T.color]
if (-not $ConsoleColor) { $ConsoleColor = 'Gray' }
$global:VT_TYPE = $T; $global:VT_COLOR = $ConsoleColor
$Host.UI.RawUI.WindowTitle = $T.name.ToUpper()
$env:VRG_TYPE = $T.id
$env:VRG_ROOT = $global:VT_VRG; $env:VRG_REPO = $global:VT_REPO

# ---------------------------------------------------------------- tools on PATH (the portable git + node next to the repo)
$git = Join-Path $global:VT_FULL 'tools\git\cmd'; $node = Join-Path $global:VT_FULL 'tools\node'
foreach ($p in @($node, $git)) { if ((Test-Path $p) -and (($env:Path -split ';') -notcontains $p)) { $env:Path = "$p;$env:Path" } }
$bash = Join-Path $global:VT_FULL 'tools\git\bin\bash.exe'
if (Test-Path $bash) { $env:CLAUDE_CODE_GIT_BASH_PATH = $bash }
$global:VT_NODE = $(if (Test-Path (Join-Path $node 'node.exe')) { Join-Path $node 'node.exe' } else { 'node' })

function Show-Banner([string]$Info) {
  $c = $global:VT_COLOR; $bar = ('#' * 58)
  Write-Host ''
  Write-Host "  $bar" -ForegroundColor $c
  Write-Host ("  ##  " + $global:VT_TYPE.name.ToUpper().PadRight(50) + "##") -ForegroundColor $c
  Write-Host ("  ##  " + ([string]$global:VT_TYPE.hint).Substring(0, [Math]::Min(50, ([string]$global:VT_TYPE.hint).Length)).PadRight(50) + "##") -ForegroundColor DarkGray
  if ($Info) { Write-Host ("  ##  " + $Info.Substring(0, [Math]::Min(50, $Info.Length)).PadRight(50) + "##") -ForegroundColor Gray }
  Write-Host "  $bar" -ForegroundColor $c
  Write-Host '  not elevated - admin steps belong to VRG Master.   vhelp = commands' -ForegroundColor DarkGray
  Write-Host ''
}

# ---------------------------------------------------------------- the type's folder
function Get-PersonalRoot {
  if ($global:VT_VRG -like 'H:*') { return 'H:\Personal' }
  foreach ($p in @('C:\VRG-rescue\H-root\Personal', 'H:\Personal')) { if (Test-Path $p) { return $p } }
  return $env:USERPROFILE
}
function New-DevWorktree {
  $def = 'dev-' + (Get-Date -Format 'MMdd-HHmm')
  $n = if ($DryRun) { $def } else { Read-Host "  worktree name [$def]" }
  if (-not $n) { $n = $def }
  $n = ($n -replace '[^A-Za-z0-9._-]', '-').Trim('-'); if (-not $n) { $n = $def }
  $main = $global:VT_REPO -replace '\\\.claude\\worktrees\\[^\\]+$', ''
  $wt = Join-Path $main ".claude\worktrees\$n"
  if (Test-Path $wt) { Write-Host "  worktree exists, reusing: $wt" -ForegroundColor Gray }
  elseif (-not $DryRun) {
    git -C $main worktree add $wt -b "wt/$n" main | Out-Host
    if ($LASTEXITCODE -ne 0) { git -C $main worktree add $wt "wt/$n" | Out-Host }   # the branch is already there
    if (-not (Test-Path $wt)) { Write-Host '  could not make the worktree; staying in the main checkout READ-ONLY by your rule.' -ForegroundColor Red; return @{ Dir = $main; Info = 'main (no worktree)' } }
  }
  return @{ Dir = $wt; Info = "wt/$n" }
}
function Select-Job {
  $root = Join-Path $global:VT_FULL 'jobs'
  $jobs = @(Get-ChildItem $root -Directory -ErrorAction SilentlyContinue | Where-Object { $_.Name -notmatch '^(_|temp_|Planner_projektek_)' } | Sort-Object LastWriteTime -Descending)
  if (-not $jobs.Count) { Write-Host "  no job folders in $root" -ForegroundColor Yellow; return $null }
  if ($DryRun) { return $jobs[0] }
  Write-Host '  job folders (newest first):' -ForegroundColor Gray
  for ($i = 0; $i -lt $jobs.Count; $i++) { Write-Host ("   {0,2}  {1}" -f ($i + 1), $jobs[$i].Name) }
  $k = Read-Host '  number [1]'
  $i = 0; if ($k -match '^\d+$') { $i = [int]$k - 1 }
  if ($i -lt 0 -or $i -ge $jobs.Count) { $i = 0 }
  return $jobs[$i]
}

$place = @{ Dir = $global:VT_REPO; Info = '' }
$extra = @()
switch ([string]$T.cwd) {
  'worktree' { $place = New-DevWorktree }
  'job' {
    $j = Select-Job
    if ($j) { $place = @{ Dir = $global:VT_REPO; Info = $j.Name }; $extra += @('--add-dir', $j.FullName, '--append-system-prompt', ("This session's client job folder is " + $j.FullName + " (added with --add-dir). Work on that job; the repo is the toolset.")) }
  }
  'personal' { $place = @{ Dir = (Get-PersonalRoot); Info = 'Personal' } }
  default { $place = @{ Dir = $global:VT_REPO; Info = (Split-Path $global:VT_REPO -Leaf) } }
}
$env:VRG_TERM_INFO = $place.Info

# ---------------------------------------------------------------- Claude settings: deny list, ask list, the band
function New-TypeSettings {
  $c = $T.claude
  $deny = @($R.denyAll) + @($c.deny | Where-Object { $_ })
  if ($c.denyVrgEdits) {
    foreach ($root in @($global:VT_VRG, 'H:\VRG', 'C:\VRG-rescue\VRG')) {
      $posix = '//' + ($root.Substring(0, 1).ToLower()) + ($root.Substring(2) -replace '\\', '/')
      $deny += @("Edit($posix/**)", "Write($posix/**)")
    }
  }
  $deny = @($deny | Select-Object -Unique)
  $nodeFwd = $global:VT_NODE -replace '\\', '/'; $bandFwd = (Join-Path $global:VT_DIR 'band.js') -replace '\\', '/'
  $s = [ordered]@{
    permissions = [ordered]@{ deny = $deny; ask = @($c.ask | Where-Object { $_ }); disableBypassPermissionsMode = 'disable' }
    statusLine  = [ordered]@{ type = 'command'; command = ('"' + $nodeFwd + '" "' + $bandFwd + '"') }
  }
  $dir = Join-Path $env:TEMP 'VRG\terminals'; if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Force $dir | Out-Null }
  $f = Join-Path $dir ($T.id + '.settings.json')
  [IO.File]::WriteAllText($f, ($s | ConvertTo-Json -Depth 6), (New-Object Text.UTF8Encoding $false))
  return $f
}
$global:VT_SETTINGS = New-TypeSettings

function Get-ClaudeArgs([switch]$Continue) {
  $c = $T.claude
  $a = @('--settings', $global:VT_SETTINGS, '-n', ($T.name + $(if ($place.Info) { ' - ' + $place.Info } else { '' })))
  if ($c.permissionMode) { $a += @('--permission-mode', [string]$c.permissionMode) }
  if ($c.agent -and (Test-Path (Join-Path $global:VT_REPO ".claude\agents\$($c.agent).md"))) { $a += @('--agent', [string]$c.agent) }
  if ($c.remote) { $a += @('--remote-control', [string]$c.remote) }
  $a += $extra
  if ($Continue) { $a += '--continue' } else { $a += ('/color ' + $T.color) }   # the first input: the session's prompt-bar colour
  return $a
}
$global:VT_PLACE = $place
$global:VT_ARGS = Get-ClaudeArgs
$global:VT_ARGS_CONT = Get-ClaudeArgs -Continue

if ($DryRun) {
  [pscustomobject]@{ type = $T.id; dir = $place.Dir; info = $place.Info; settings = $global:VT_SETTINGS; args = ($global:VT_ARGS -join ' | ') } | Format-List
  Get-Content $global:VT_SETTINGS
  return
}

# ---------------------------------------------------------------- commands
function global:vc { Push-Location $global:VT_PLACE.Dir; try { & claude @global:VT_ARGS } finally { Pop-Location } }
function global:vcontinue { Push-Location $global:VT_PLACE.Dir; try { & claude @global:VT_ARGS_CONT } finally { Pop-Location } }
function global:vtypes { $R2 = Get-Content (Join-Path $global:VT_DIR 'types.json') -Raw -Encoding UTF8 | ConvertFrom-Json; $R2.types | Format-Table id, name, color, @{n = 'admin'; e = { [bool]$_.admin } }, cwd -AutoSize }
function global:vkokpit {
  # the Kokpit (prompt builder) with this type's template switched on (#k=...); starts its server when it is not running
  $enc = & $global:VT_NODE -e "const C=require(process.argv[1]+'/catalog.js'),E=require(process.argv[1]+'/engine.js')(C);const p=C.PRESETS.find(x=>x.id===process.argv[2]);process.stdout.write(p?E.encode(p.pick):'')" (Join-Path $global:VT_REPO 'PromptHarness') $global:VT_TYPE.preset
  $port = 8816; $up = $false
  try { $null = Invoke-WebRequest "http://localhost:$port/" -UseBasicParsing -TimeoutSec 1; $up = $true } catch {}
  if (-not $up) { Start-Process $global:VT_NODE -ArgumentList @((Join-Path $global:VT_REPO 'PromptHarness\serve.js'), '--no-open') -WindowStyle Minimized; Start-Sleep -Milliseconds 900 }
  Start-Process ("http://localhost:$port/" + $(if ($enc) { "#k=$enc" } else { '' }))
}
function global:vstatus {
  Write-Host ("type   " + $global:VT_TYPE.name + "   (not elevated)")
  Write-Host ("folder " + $global:VT_PLACE.Dir)
  if (Test-Path (Join-Path $global:VT_PLACE.Dir '.git')) { Write-Host ("branch " + (git -C $global:VT_PLACE.Dir branch --show-current) + "   uncommitted " + ((git -C $global:VT_PLACE.Dir status --porcelain | Measure-Object).Count)) }
  Write-Host ("claude " + ((claude --version) 2>$null))
}
if ($T.id -eq 'ops') {
  function global:vdrives {
    Get-PSDrive -PSProvider FileSystem | ForEach-Object { [pscustomobject]@{ Drive = $_.Name; FreeGB = [math]::Round($_.Free / 1GB, 1); UsedGB = [math]::Round($_.Used / 1GB, 1); Label = $_.Description } } | Format-Table -AutoSize
  }
  function global:vh {
    $j = Start-Job { try { [IO.File]::ReadAllBytes('H:\VRG\Full\tools\git\cmd\git.exe').Length -gt 0 } catch { $false } }
    $ok = if (Wait-Job $j -Timeout 5) { [bool](Receive-Job $j) } else { $false }; Remove-Job $j -Force | Out-Null
    if ($ok) { Write-Host 'H: readable' -ForegroundColor Green } else { Write-Host 'H: NOT readable (lists, reads fail) - work from the rescue copy' -ForegroundColor Red }
  }
  function global:vsync {
    $f = 'C:\VRG-master\sync-logs\last.json'
    if (Test-Path 'C:\VRG-master\sync-logs\sync.lock') { Write-Host 'A sync is running now.' -ForegroundColor Yellow }
    if (Test-Path $f) { $s = Get-Content $f -Raw | ConvertFrom-Json; Write-Host "last sync $($s.When)  ok=$($s.Ok)"; $s.Results | Format-Table Folder, Exit, Ok, Minutes -AutoSize } else { Write-Host 'No finished sync yet.' }
    Write-Host 'Starting a sync is a Master step (vsync -Now there).' -ForegroundColor DarkGray
  }
  function global:vbackup { & (Join-Path $global:VT_REPO 'launcher\vrg-launch.cmd') backup }
  function global:vops { vh; vdrives; vsync }
}
function global:vhelp {
  Write-Host (" " + $global:VT_TYPE.name.ToUpper() + " - commands") -ForegroundColor $global:VT_COLOR
  Write-Host '  vc            start Claude for this type (again)        vcontinue   continue the last session here'
  Write-Host '  vstatus       type, folder, branch                      vtypes      every terminal type'
  Write-Host '  vkokpit       the Kokpit with this type''s template switched on'
  if ($global:VT_TYPE.id -eq 'ops') {
    Write-Host '  vops          H: test + drives + last sync              vh / vdrives / vsync   one by one'
    Write-Host '  vbackup       the BACKUP menu (sync, integrity, restore, off-site)'
  }
  Write-Host '  Admin steps (elevation, scheduled tasks, machine settings) are VRG Master''s only.' -ForegroundColor DarkGray
}
function global:prompt { "VRG-" + $global:VT_TYPE.id.ToUpper() + " " + (Get-Location).Path + "> " }

# ---------------------------------------------------------------- start
Show-Banner $place.Info
Set-Location $place.Dir
vhelp
if ($T.autostart -and -not $NoClaude) {
  Write-Host ''
  Write-Host ("Starting Claude in " + $place.Dir + "  (/exit returns to this shell; vc starts it again)") -ForegroundColor $ConsoleColor
  vc
}
