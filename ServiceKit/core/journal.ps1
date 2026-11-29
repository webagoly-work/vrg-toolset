# ServiceKit SK-4: install journal, before/after snapshots, clean replace, uninstall in three levels, restore point.
# Dot-sourced by kit.ps1 (defines functions and settings only). Same rules as kit.ps1: Windows PowerShell 2.0+,
# no ConvertTo/From-Json, no [ordered], no -in, no Invoke-WebRequest, no .Where()/.ForEach(), no Get-ChildItem -File.
#
#   state\journal.json       { format: vrg-kit-journal, version: 1 }  one entry per install (kind files | installer)
#                                                                      and per uninstall (kind uninstall)
#   state\uninstall-plans\   { format: vrg-kit-uninstall-plan, version: 1 }  the dry-run list a confirmation refers to
#   state\uninstall-run.json { format: vrg-kit-uninstall-run, version: 1 }   the running / last uninstall (dashboard)
#
# Deletion is PERMANENT (DECISIONS TP-Q05 B): nothing goes to the Recycle Bin. The dry-run list comes first and
# Invoke-KitUninstallPlan refuses to run without -Confirm; the dashboard sends confirm only after the user confirmed.
# Client job reports are only touched with -IncludeReports, and only at level 3 (TP-Q04 A).

$KitJournalFormat = 'vrg-kit-journal';        $KitJournalVersion = 1
$KitPlanFormat    = 'vrg-kit-uninstall-plan'; $KitPlanVersion    = 1
$KitRunFormat     = 'vrg-kit-uninstall-run';  $KitRunVersion     = 1
$KitPlanMaxAgeMin = 30
$KitUninstallSuccess = @(0, 3010, 1641, 1605)    # 1605 = MSI "this product is not installed" (already gone)
$KitUninstallWaitSec = 90                         # NSIS / Inno uninstallers return at once and finish in a copy of themselves
$KitSnapshotRoots   = $null   # override: hashtable merged over Get-KitDefaultSnapshotRoots (tests: throwaway folders + HKCU test key)
$KitUninstallRunner = $null   # tests: { param($Exe, $Arguments, $Elevate, $Rung) return <exit code> }; $null = Start-Process -Wait
$KitRestoreRunner   = $null   # tests: { param($Action, $Arg) }  Action = last | checkpoint | enable | disable
$KitSrKey = 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\SystemRestore'
$KitSrFreqName = 'SystemRestorePointCreationFrequency'
$script:KitSnapBefore = @{}
$script:KitRestoreSession = $null

function Get-KitJournalPath { return (Join-Path $StateDir 'journal.json') }
function Get-KitPlansDir { return (Join-Path $StateDir 'uninstall-plans') }
function Get-KitUninstallRunPath { return (Join-Path $StateDir 'uninstall-run.json') }
function Get-KitNow { return (Get-Date).ToString('s') }
function Get-KitUserSid { try { return [string]([Security.Principal.WindowsIdentity]::GetCurrent().User.Value) } catch { return '' } }
function New-KitRandomId([int]$Len = 32) { return ([guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')).Substring(0, $Len) }
function Get-KitMachineId {
    $m = $null; try { $m = Get-KitEnvHostId } catch { }
    if (-not $m) { $m = 'unknown' }
    return [string]$m
}
function New-KitList { return ,(New-Object System.Collections.ArrayList) }   # the comma: an empty list must not unroll to $null
function ConvertTo-KitArray($List) { if ($null -eq $List) { return @() }; return ,([object[]]$List.ToArray()) }

# PowerShell 2.0 hands PSObject wrappers into .NET collections (an array a function returns with ",", an element
# added to an ArrayList), and JavaScriptSerializer then fails ("circular reference ... PSMethod"). Every value below
# $Node is replaced by a plain copy (new hashtables, [object[]] casts, typed leaves), in place.
# (A function's return value is wrapped again, so every cast happens right at the assignment.)
function Repair-KitJsonTree($Node, [int]$Depth = 0) {
    if ($null -eq $Node -or $Depth -gt 60) { return }
    $keys = @()
    if ($Node -is [System.Collections.IDictionary]) { $keys = @($Node.Keys) }
    elseif ($Node -is [array]) { for ($i = 0; $i -lt $Node.Length; $i++) { $keys += $i } }
    else { return }
    foreach ($k in $keys) {
        $v = $Node[$k]
        if ($null -eq $v) { continue }
        if ($v -is [string]) { $Node[$k] = [string]$v }
        elseif ($v -is [array]) { $a = [object[]]$v; Repair-KitJsonTree $a ($Depth + 1); $Node[$k] = [object[]]$a }
        elseif ($v -is [System.Collections.IDictionary]) {
            $h = @{}
            foreach ($k2 in @($v.Keys)) { $h[[string]$k2] = $v[$k2] }
            Repair-KitJsonTree $h ($Depth + 1)
            $Node[$k] = $h
        }
        elseif ($v -is [bool]) { $Node[$k] = [bool]$v }
        elseif ($v -is [int]) { $Node[$k] = [int]$v }
        elseif ($v -is [long]) { $Node[$k] = [long]$v }
        elseif ($v -is [double]) { $Node[$k] = [double]$v }
        elseif ($v -is [decimal]) { $Node[$k] = [decimal]$v }
    }
}

# Like Write-KitJson, but a journal that cannot be written is an error, never silently skipped.
function Write-KitJsonStrict([string]$Path, $Object) {
    $dir = Split-Path -Parent $Path
    if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    Repair-KitJsonTree $Object
    $txt = ConvertTo-KitJson $Object
    $last = $null
    for ($i = 0; $i -lt 5; $i++) {
        try { Write-KitText $Path $txt; return } catch { $last = $_.Exception.Message; Start-Sleep -Milliseconds 100 }
    }
    throw ('could not write ' + $Path + ': ' + $last)
}

function Test-KitFormatDoc($Doc, [string]$Format, [int]$Version, [string]$Path) {
    if (-not ($Doc -is [System.Collections.IDictionary])) { throw ('Not a JSON object: ' + $Path) }
    if ([string](Get-Key $Doc 'format' '') -ne $Format) { throw ("Unknown format '" + [string](Get-Key $Doc 'format' '') + "' in " + $Path + ' (expected ' + $Format + ')') }
    if ([string](Get-Key $Doc 'version' '') -ne [string]$Version) { throw ('Unsupported ' + $Format + " version '" + [string](Get-Key $Doc 'version' '') + "' in " + $Path) }
}

# ---------------------------------------------------------------- journal file
function New-KitJournal {
    return @{ format = $KitJournalFormat; version = $KitJournalVersion; machine = (Get-KitMachineId); created = (Get-KitNow); updated = (Get-KitNow);
              entries = @(); restorePoints = @() }
}

# A missing journal is a new, empty one; an unknown format or version is refused (throws), never overwritten.
function Read-KitJournal([string]$Path) {
    if (-not $Path) { $Path = Get-KitJournalPath }
    if (-not (Test-Path -LiteralPath $Path)) { return (New-KitJournal) }
    $j = ConvertFrom-KitJson (Read-KitText $Path)
    Test-KitFormatDoc $j $KitJournalFormat $KitJournalVersion $Path
    if ($null -eq (Get-Key $j 'entries' $null)) { $j['entries'] = @() }
    if ($null -eq (Get-Key $j 'restorePoints' $null)) { $j['restorePoints'] = @() }
    return $j
}

function Write-KitJournal($Journal, [string]$Path) {
    if (-not $Path) { $Path = Get-KitJournalPath }
    $Journal['updated'] = Get-KitNow
    Write-KitJsonStrict $Path $Journal
}

function Add-KitJournalEntry($Entry, [string]$Path) {
    $j = Read-KitJournal $Path
    if (-not (Get-Key $Entry 'id' $null)) { $Entry['id'] = (Get-Date -Format 'yyyyMMddHHmmss') + '-' + (New-KitRandomId 6) }
    if (-not (Get-Key $Entry 'at' $null)) { $Entry['at'] = Get-KitNow }
    $all = New-KitList
    foreach ($e in @($j['entries'])) { if ($null -ne $e) { [void]$all.Add($e) } }
    [void]$all.Add($Entry)
    $j['entries'] = ConvertTo-KitArray $all
    Write-KitJournal $j $Path
    return $Entry
}

# Entries of one package and kind that are still in force (not superseded by a newer install).
function Get-KitJournalEntries($Journal, [string]$PkgId, [string]$Kind) {
    $out = New-KitList
    foreach ($e in @($Journal['entries'])) {
        if ($null -eq $e) { continue }
        if ([string](Get-Key $e 'pkg' '') -ne $PkgId) { continue }
        if ($Kind -and [string](Get-Key $e 'kind' '') -ne $Kind) { continue }
        if (Get-Key $e 'superseded' $null) { continue }
        [void]$out.Add($e)
    }
    return $out.ToArray()
}

# Per package: is there a kit-made record the dashboard can offer an uninstall for? @{ id = @{ files; installer; other } }
function Get-KitJournalSummary($Journal) {
    $me = Get-KitMachineId
    $o = @{}
    foreach ($e in @($Journal['entries'])) {
        if ($null -eq $e -or (Get-Key $e 'superseded' $null)) { continue }
        $k = [string](Get-Key $e 'kind' ''); $p = [string](Get-Key $e 'pkg' '')
        if (-not $p -or ($k -ne 'files' -and $k -ne 'installer')) { continue }
        if ([int](Get-Key $e 'undoneLevel' 0) -ge 3) { continue }
        if (-not $o.ContainsKey($p)) { $o[$p] = @{ files = $false; installer = 0; other = 0; level = 0 } }
        if ($k -eq 'files') { if ([int](Get-Key $e 'undoneLevel' 0) -lt 1) { $o[$p]['files'] = $true } }
        elseif ([string](Get-Key $e 'machine' '') -eq $me) { if ([int](Get-Key $e 'undoneLevel' 0) -lt 1) { $o[$p]['installer']++ } }
        else { $o[$p]['other']++ }
    }
    return $o
}

# ---------------------------------------------------------------- snapshot roots
function New-KitSnapDir([string]$Id, [string]$Path, [string]$Cat, [int]$Depth, $Exclude) {
    return @{ id = $Id; path = [string]$Path; cat = $Cat; depth = $Depth; exclude = @($Exclude) }
}

# Where a snapshot looks. cat: program (removed at level 1), shortcut (level 1), data (level 2).
function Get-KitDefaultSnapshotRoots {
    $pf = [string]$env:ProgramFiles; if ($env:ProgramW6432) { $pf = [string]$env:ProgramW6432 }   # 32-bit PS on 64-bit Windows
    $pf86 = [string]${env:ProgramFiles(x86)}; if ($pf86 -eq $pf) { $pf86 = '' }
    $pd = [string]$env:ProgramData; $ad = [string]$env:APPDATA; $la = [string]$env:LOCALAPPDATA
    $desk = ''; try { $desk = [Environment]::GetFolderPath('Desktop') } catch { }
    $dirs = @()
    if ($pf)   { $dirs += ,(New-KitSnapDir 'programFiles' $pf 'program' 2 @()) }
    if ($pf86) { $dirs += ,(New-KitSnapDir 'programFilesX86' $pf86 'program' 2 @()) }
    if ($la)   { $dirs += ,(New-KitSnapDir 'localPrograms' (Join-Path $la 'Programs') 'program' 2 @()) }
    if ($pd)   { $dirs += ,(New-KitSnapDir 'programData' $pd 'data' 2 @()) }
    if ($ad)   { $dirs += ,(New-KitSnapDir 'appData' $ad 'data' 2 @()) }
    if ($la)   { $dirs += ,(New-KitSnapDir 'localAppData' $la 'data' 2 @('Programs', 'Temp', 'Packages', 'CrashDumps', 'D3DSCache')) }
    if ($ad)   { $dirs += ,(New-KitSnapDir 'startMenuUser' (Join-Path $ad 'Microsoft\Windows\Start Menu\Programs') 'shortcut' 2 @()) }
    if ($pd)   { $dirs += ,(New-KitSnapDir 'startMenuCommon' (Join-Path $pd 'Microsoft\Windows\Start Menu\Programs') 'shortcut' 2 @()) }
    if ($env:PUBLIC) { $dirs += ,(New-KitSnapDir 'publicDesktop' (Join-Path $env:PUBLIC 'Desktop') 'shortcut' 1 @()) }
    if ($desk) { $dirs += ,(New-KitSnapDir 'userDesktop' $desk 'shortcut' 1 @()) }
    return @{
        uninstall = @('HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall', 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall',
                      'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall')
        run       = @('HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Run', 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Run',
                      'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run')
        software  = @('HKCU:\Software')
        pathMachine = @{ key = 'HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Environment'; name = 'Path' }
        pathUser    = @{ key = 'HKCU:\Environment'; name = 'Path' }
        services  = $true
        tasks     = $true
        dirs      = $dirs
    }
}

function Get-KitSnapshotRoots($Roots) {
    $r = Get-KitDefaultSnapshotRoots
    foreach ($src in @($KitSnapshotRoots, $Roots)) {
        if (-not ($src -is [System.Collections.IDictionary])) { continue }
        foreach ($k in @($src.Keys)) { $r[$k] = $src[$k] }
    }
    return $r
}

# ---------------------------------------------------------------- registry helpers
# 'HKCU\Software\X', 'HKEY_CURRENT_USER\Software\X', 'HKCU:\Software\X' -> 'HKCU:\Software\X'
function ConvertTo-KitRegPath([string]$Path) {
    $p = $Path.Trim().TrimEnd('\')
    $p = $p -replace '^(?i)HKEY_CURRENT_USER', 'HKCU' -replace '^(?i)HKEY_LOCAL_MACHINE', 'HKLM'
    $p = $p -replace '^(?i)(HKCU|HKLM):?\\', '$1:\'
    if ($p -match '^(?i)(HKCU|HKLM)$') { $p = $p + ':\' }
    return $p
}
function Test-KitRegPath([string]$Path) { return ($Path -match '^(?i)(HKCU|HKLM|HKEY_CURRENT_USER|HKEY_LOCAL_MACHINE):?\\') }

function Get-KitRegSubkeys([string]$Path) {
    $out = New-KitList
    if (-not (Test-Path -LiteralPath $Path)) { return $out.ToArray() }
    foreach ($k in @(Get-ChildItem -LiteralPath $Path -ErrorAction SilentlyContinue)) { [void]$out.Add([string]$k.PSChildName) }
    return $out.ToArray()
}

function Get-KitRegValues([string]$Path, [switch]$Raw) {
    $o = @{}
    $k = $null
    try { $k = Get-Item -LiteralPath $Path -ErrorAction Stop } catch { return $o }
    foreach ($n in @($k.GetValueNames())) {
        try {
            if ($Raw) { $o[[string]$n] = $k.GetValue($n, $null, [Microsoft.Win32.RegistryValueOptions]::DoNotExpandEnvironmentNames) }
            else { $o[[string]$n] = $k.GetValue($n) }
        } catch { }
    }
    return $o
}

function Get-KitPathEntries($Spec) {
    $out = New-KitList
    if (-not ($Spec -is [System.Collections.IDictionary])) { return $out.ToArray() }
    $v = Get-KitRegValues ([string]$Spec['key']) -Raw
    $nm = [string](Get-Key $Spec 'name' 'Path')
    $txt = ''
    foreach ($k in @($v.Keys)) { if ([string]$k -eq $nm) { $txt = [string]$v[$k] } }
    foreach ($p in ($txt -split ';')) { $t = $p.Trim(); if ($t) { [void]$out.Add($t) } }
    return $out.ToArray()
}

# ---------------------------------------------------------------- snapshot
function Test-KitExcluded([string]$Rel, $Exclude) {
    foreach ($x in @($Exclude)) {
        if (-not $x) { continue }
        if ($Rel -eq $x -or $Rel.StartsWith($x + '\', [StringComparison]::OrdinalIgnoreCase)) { return $true }
    }
    return $false
}

# rel path -> 'd' | 'f', depth 1..$Depth. Junctions are listed but never followed.
function Get-KitDirEntries([string]$Root, [int]$Depth, $Exclude) {
    $o = @{}
    if (-not $Root -or -not (Test-Path -LiteralPath $Root)) { return $o }
    $lvl = @(@{ abs = $Root; rel = '' })
    for ($d = 1; $d -le $Depth; $d++) {
        $next = New-KitList
        foreach ($x in $lvl) {
            foreach ($c in @(Get-ChildItem -LiteralPath $x['abs'] -Force -ErrorAction SilentlyContinue)) {
                $rel = [string]$c.Name; if ($x['rel']) { $rel = $x['rel'] + '\' + $c.Name }
                if (Test-KitExcluded $rel $Exclude) { continue }
                if ($c.PSIsContainer) {
                    $o[$rel] = 'd'
                    if (($c.Attributes -band [IO.FileAttributes]::ReparsePoint) -eq 0) { [void]$next.Add(@{ abs = [string]$c.FullName; rel = $rel }) }
                } else { $o[$rel] = 'f' }
            }
        }
        $lvl = ConvertTo-KitArray $next
    }
    return $o
}

function Get-KitServiceNames {
    $o = @{}
    try { foreach ($s in @(Get-Service -ErrorAction SilentlyContinue)) { $o[[string]$s.Name] = [string]$s.DisplayName } } catch { }
    return $o
}

function Get-KitTaskNames {
    $o = @{}
    try {
        $svc = New-Object -ComObject Schedule.Service
        $svc.Connect()
        $stack = New-Object System.Collections.Stack
        $stack.Push($svc.GetFolder('\'))
        while ($stack.Count -gt 0) {
            $f = $stack.Pop()
            foreach ($t in @($f.GetTasks(1))) { if ($t) { $o[[string]$t.Path] = 1 } }   # 1 = TASK_ENUM_HIDDEN
            foreach ($sf in @($f.GetFolders(0))) { if ($sf) { $stack.Push($sf) } }
        }
        return $o
    } catch { }
    try {
        foreach ($l in @(& schtasks.exe /query /fo csv /nh 2>$null)) {
            $m = [regex]::Match([string]$l, '^"([^"]+)"')
            if ($m.Success -and $m.Groups[1].Value -ne 'TaskName') { $o[$m.Groups[1].Value] = 1 }
        }
    } catch { }
    return $o
}

# One before/after picture. $Roots: Get-KitSnapshotRoots (injectable).
function Get-KitSnapshot($Roots) {
    $R = Get-KitSnapshotRoots $Roots
    $s = @{ format = 'vrg-kit-snapshot'; version = 1; at = (Get-KitNow); uninstall = @{}; run = @{}; software = @{}; services = @{}; tasks = @{}; dirs = @{};
            path = @{ machine = @(); user = @() } }
    foreach ($root in @($R['uninstall'])) {
        if (-not $root) { continue }
        foreach ($sub in (Get-KitRegSubkeys $root)) {
            $kp = $root + '\' + $sub
            $v = Get-KitRegValues $kp
            $wi = 0; try { $wi = [int](Get-Key $v 'WindowsInstaller' 0) } catch { }
            $s['uninstall'][$kp] = @{ path = [string]$kp; root = [string]$root; name = [string]$sub;
                DisplayName = [string](Get-Key $v 'DisplayName' ''); DisplayVersion = [string](Get-Key $v 'DisplayVersion' ''); Publisher = [string](Get-Key $v 'Publisher' '');
                UninstallString = [string](Get-Key $v 'UninstallString' ''); QuietUninstallString = [string](Get-Key $v 'QuietUninstallString' '');
                InstallLocation = [string](Get-Key $v 'InstallLocation' ''); WindowsInstaller = $wi }
        }
    }
    foreach ($root in @($R['run'])) {
        if (-not $root) { continue }
        $v = Get-KitRegValues $root
        foreach ($n in @($v.Keys)) { if ($n) { $s['run'][$root + '|' + $n] = @{ key = [string]$root; name = [string]$n; value = [string]$v[$n] } } }
    }
    foreach ($root in @($R['software'])) {
        if (-not $root) { continue }
        foreach ($sub in (Get-KitRegSubkeys $root)) { $s['software'][$root + '\' + $sub] = 1 }
    }
    $s['path']['machine'] = @(Get-KitPathEntries $R['pathMachine'])
    $s['path']['user'] = @(Get-KitPathEntries $R['pathUser'])
    if ($R['services'] -eq $true) { $s['services'] = Get-KitServiceNames }
    if ($R['tasks'] -eq $true) { $s['tasks'] = Get-KitTaskNames }
    foreach ($d in @($R['dirs'])) {
        if (-not $d -or -not $d['path']) { continue }
        $s['dirs'][[string]$d['id']] = @{ path = [string]$d['path']; cat = [string]$d['cat']; entries = (Get-KitDirEntries ([string]$d['path']) ([int]$d['depth']) $d['exclude']) }
    }
    return $s
}

function New-KitDiff {
    return @{ uninstallKeys = @(); runValues = @(); softwareKeys = @(); services = @(); tasks = @(); dirs = @();
              pathAdded = @{ machine = @(); user = @() }; removed = @{ uninstallKeys = @(); dirs = @() } }
}

function Test-KitListHas($List, [string]$Item) {
    foreach ($x in @($List)) { if ([string]::Equals([string]$x, $Item, [StringComparison]::OrdinalIgnoreCase)) { return $true } }
    return $false
}

# What the install added (and, for information, removed). New folders are given top-most only: a new depth-1 folder
# covers its new children.
function Compare-KitSnapshot($Before, $After) {
    $d = New-KitDiff
    $l = New-KitList
    foreach ($k in @($After['uninstall'].Keys)) { if (-not $Before['uninstall'].ContainsKey($k)) { [void]$l.Add($After['uninstall'][$k]) } }
    $d['uninstallKeys'] = ConvertTo-KitArray $l
    $l = New-KitList
    foreach ($k in @($Before['uninstall'].Keys)) { if (-not $After['uninstall'].ContainsKey($k)) { [void]$l.Add([string]$k) } }
    $d['removed']['uninstallKeys'] = ConvertTo-KitArray $l
    $l = New-KitList
    foreach ($k in @($After['run'].Keys)) {
        $a = $After['run'][$k]
        if (-not $Before['run'].ContainsKey($k) -or [string]$Before['run'][$k]['value'] -ne [string]$a['value']) { [void]$l.Add($a) }
    }
    $d['runValues'] = ConvertTo-KitArray $l
    $l = New-KitList
    foreach ($k in @($After['software'].Keys)) { if (-not $Before['software'].ContainsKey($k)) { [void]$l.Add([string]$k) } }
    $d['softwareKeys'] = ConvertTo-KitArray $l
    $l = New-KitList
    foreach ($k in @($After['services'].Keys)) { if (-not $Before['services'].ContainsKey($k)) { [void]$l.Add(@{ name = [string]$k; display = [string]$After['services'][$k] }) } }
    $d['services'] = ConvertTo-KitArray $l
    $l = New-KitList
    foreach ($k in @($After['tasks'].Keys)) { if (-not $Before['tasks'].ContainsKey($k)) { [void]$l.Add([string]$k) } }
    $d['tasks'] = ConvertTo-KitArray $l
    foreach ($scope in @('machine', 'user')) {
        $l = New-KitList
        foreach ($p in @($After['path'][$scope])) { if (-not (Test-KitListHas $Before['path'][$scope] ([string]$p))) { [void]$l.Add([string]$p) } }
        $d['pathAdded'][$scope] = ConvertTo-KitArray $l
    }
    $l = New-KitList; $gone = New-KitList
    foreach ($id in @($After['dirs'].Keys)) {
        $a = $After['dirs'][$id]
        $b = @{}; if ($Before['dirs'].ContainsKey($id)) { $b = $Before['dirs'][$id]['entries'] }
        $new = @{}
        foreach ($rel in @($a['entries'].Keys)) { if (-not $b.ContainsKey($rel)) { $new[$rel] = $a['entries'][$rel] } }
        foreach ($rel in @($new.Keys | Sort-Object)) {
            $top = $true; $p = $rel
            while ($p.Contains('\')) { $p = $p.Substring(0, $p.LastIndexOf('\')); if ($new.ContainsKey($p)) { $top = $false; break } }
            if ($top) { [void]$l.Add(@{ root = [string]$id; cat = [string]$a['cat']; rel = [string]$rel; type = [string]$new[$rel]; path = [string](Join-Path $a['path'] $rel) }) }
        }
        foreach ($rel in @($b.Keys)) { if (-not $a['entries'].ContainsKey($rel)) { [void]$gone.Add([string](Join-Path $a['path'] $rel)) } }
    }
    $d['dirs'] = ConvertTo-KitArray $l
    $d['removed']['dirs'] = ConvertTo-KitArray $gone
    return $d
}

function Get-KitDiffCount($Diff) {
    if ($null -eq $Diff) { return 0 }
    $n = @($Diff['uninstallKeys']).Count + @($Diff['runValues']).Count + @($Diff['softwareKeys']).Count + @($Diff['services']).Count + @($Diff['tasks']).Count + @($Diff['dirs']).Count
    $n += @($Diff['pathAdded']['machine']).Count + @($Diff['pathAdded']['user']).Count
    return $n
}
function Test-KitDiffEmpty($Diff) { return ((Get-KitDiffCount $Diff) -eq 0) }

# ---------------------------------------------------------------- file manifest + clean replace (portable packages)
# Relative paths of every file under $Dir (sorted). The manifest is what the kit put there; anything else is the user's.
function Get-KitFileManifest([string]$Dir) {
    $out = New-KitList
    if (-not $Dir -or -not (Test-Path -LiteralPath $Dir)) { return $out.ToArray() }
    $base = ([string](Get-Item -LiteralPath $Dir -Force).FullName).TrimEnd('\')
    foreach ($f in @(Get-ChildItem -LiteralPath $Dir -Recurse -Force -ErrorAction SilentlyContinue)) {
        if ($f.PSIsContainer) { continue }
        $fn = [string]$f.FullName
        if ($fn.Length -gt $base.Length + 1) { [void]$out.Add($fn.Substring($base.Length + 1)) }
    }
    $arr = ConvertTo-KitArray $out
    [Array]::Sort($arr, [StringComparer]::OrdinalIgnoreCase)
    return ,$arr
}

function New-KitSet($List) {
    $h = @{}
    foreach ($x in @($List)) { if ($null -ne $x) { $h[[string]$x] = 1 } }
    return $h
}

# The user-config files an update keeps (from the package flags, plus the catalogue's optional keep[]):
# names = file names kept wherever they are, prefixes = folders kept whole.
function Get-KitKeepRules($Pkg, $OldFiles) {
    $names = @(); $prefixes = @()
    foreach ($fl in @(Get-Key $Pkg 'flags' @())) {
        switch ([string]$fl) {
            'portable-ini' { $names += 'portable.ini' }
            'portable-txt' { $names += 'portable.txt' }
            'vscode-data'  {
                $hit = $false
                foreach ($f in @($OldFiles)) {
                    if ([IO.Path]::GetFileName([string]$f) -eq 'Code.exe') {
                        $dir = [IO.Path]::GetDirectoryName([string]$f)
                        if ($dir) { $prefixes += ($dir + '\data\') } else { $prefixes += 'data\' }
                        $hit = $true
                    }
                }
                if (-not $hit) { $prefixes += 'data\' }
            }
        }
    }
    foreach ($k in @(Get-Key $Pkg 'keep' @())) {
        $k = ([string]$k).Replace('/', '\')
        if (-not $k -or $k.Contains('..') -or $k.Contains(':')) { continue }
        if ($k.EndsWith('\')) { $prefixes += $k } else { $names += $k }
    }
    return @{ names = $names; prefixes = $prefixes }
}

function Test-KitKeepPath([string]$Rel, $Rules) {
    $leaf = [IO.Path]::GetFileName($Rel)
    foreach ($n in @($Rules['names'])) {
        if (-not $n) { continue }
        if ($n.Contains('\')) { if ([string]::Equals($Rel, $n, [StringComparison]::OrdinalIgnoreCase)) { return $true } }
        elseif ([string]::Equals($leaf, $n, [StringComparison]::OrdinalIgnoreCase)) { return $true }
    }
    foreach ($p in @($Rules['prefixes'])) { if ($p -and $Rel.StartsWith($p, [StringComparison]::OrdinalIgnoreCase)) { return $true } }
    return $false
}

# The newest files entry of a package (its manifest), or $null.
function Get-KitLastFilesEntry([string]$PkgId, $Journal) {
    if ($null -eq $Journal) { try { $Journal = Read-KitJournal } catch { return $null } }
    $last = $null
    foreach ($e in (Get-KitJournalEntries $Journal $PkgId 'files')) { $last = $e }
    return $last
}

# Clean replace: tools\<id> becomes exactly $NewDir. Files of the old version go; kept are the flags' user-config files
# (portable.ini, portable.txt, the VS Code data folder) and files the user made that were never part of the old manifest.
# Without an old manifest (placed before SK-4) the kit cannot tell its own files from the user's, so every old file the
# new version does not replace is kept (the pre-SK-4 merge: no silent data loss); the manifest exists from then on.
# Returns @{ files = new manifest; kept = @(); removed = @(); dir }. On a failure the old folder is put back.
function Update-KitPackageDir([string]$PkgId, [string]$NewDir, $Pkg, [string]$Dest) {
    if (-not $Dest) { $Dest = Join-Path $ToolsDir $PkgId }
    $manifest = Get-KitFileManifest $NewDir
    $res = @{ files = $manifest; kept = @(); removed = @(); dir = [string]$Dest; hadManifest = $false }
    if (-not (Test-Path -LiteralPath $Dest)) {
        $parent = Split-Path -Parent $Dest
        if (-not (Test-Path -LiteralPath $parent)) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }
        Move-Item -LiteralPath $NewDir -Destination $Dest
        return $res
    }
    $oldEntry = Get-KitLastFilesEntry $PkgId $null
    $oldSet = $null
    if ($oldEntry) { $oldSet = New-KitSet (Get-Key $oldEntry 'files' @()); $res['hadManifest'] = $true }
    $staging = Join-Path $ToolsDir '_staging'
    if (-not (Test-Path -LiteralPath $staging)) { New-Item -ItemType Directory -Path $staging -Force | Out-Null }
    $old = Join-Path $staging ($PkgId + '.old-' + (New-KitRandomId 8))
    try { Move-Item -LiteralPath $Dest -Destination $old -ErrorAction Stop }
    catch { throw ('the old ' + $PkgId + ' folder is in use (close the program and try again): ' + $_.Exception.Message) }
    try { Move-Item -LiteralPath $NewDir -Destination $Dest -ErrorAction Stop }
    catch { Move-Item -LiteralPath $old -Destination $Dest -ErrorAction SilentlyContinue; throw }
    $oldFiles = Get-KitFileManifest $old
    $rules = Get-KitKeepRules $Pkg $oldFiles
    $newSet = New-KitSet $manifest
    $kept = New-KitList; $removed = New-KitList
    foreach ($rel in $oldFiles) {
        $keep = Test-KitKeepPath $rel $rules
        $user = (-not $newSet.ContainsKey($rel)) -and (($null -eq $oldSet) -or (-not $oldSet.ContainsKey($rel)))
        if ($keep -or $user) {
            $to = Join-Path $Dest $rel
            $pd = Split-Path -Parent $to
            if (-not (Test-Path -LiteralPath $pd)) { New-Item -ItemType Directory -Path $pd -Force | Out-Null }
            Copy-Item -LiteralPath (Join-Path $old $rel) -Destination $to -Force
            [void]$kept.Add($rel)
        } elseif (-not $newSet.ContainsKey($rel)) { [void]$removed.Add($rel) }
    }
    Remove-Item -LiteralPath $old -Recurse -Force -ErrorAction SilentlyContinue
    $res['kept'] = ConvertTo-KitArray $kept
    $res['removed'] = ConvertTo-KitArray $removed
    return $res
}

# Journals a placed package folder (portable or the kit's copy of an installer). Older files entries are superseded.
function Add-KitFilesEntry([string]$PkgId, $Build, $Replace, $Info) {
    $j = Read-KitJournal
    $now = Get-KitNow
    foreach ($e in (Get-KitJournalEntries $j $PkgId 'files')) { $e['superseded'] = $now }
    Write-KitJournal $j
    $rel = [string]$Replace['dir']
    if ($rel.ToLower().StartsWith(([string]$KitRoot).ToLower())) { $rel = $rel.Substring(([string]$KitRoot).Length).TrimStart('\') }
    $e = @{ kind = 'files'; pkg = $PkgId; ver = [string](Get-Key $Build 'version' ''); build = [string](Get-Key $Build 'id' ''); machine = (Get-KitMachineId);
            dir = $rel; files = @($Replace['files']); kept = @($Replace['kept']); replacedStale = @($Replace['removed']);
            rung = [string](Get-Key $Info 'rung' ''); source = [string](Get-Key $Info 'source' ''); transport = [string](Get-Key $Info 'transport' '');
            sha256 = @(Get-Key $Info 'sha256' @()); undone = $false; undoneLevel = 0; removedPaths = @() }
    return (Add-KitJournalEntry $e)
}

# ---------------------------------------------------------------- install hook (called by kit.ps1 Invoke-KitInstallHook)
# A mocked install runner (tests of the ladder) installs nothing, so no snapshot is taken unless snapshot roots are set.
function Test-KitSnapshotActive {
    if ($KitSnapshotRoots) { return $true }
    if ($KitInstallRunner) { return $false }
    return $true
}

function Invoke-KitJournalHook([string]$Phase, [string]$PkgId, $Build, [string]$File, $Result) {
    if (-not (Test-KitSnapshotActive)) { return }
    if ($Phase -eq 'before') {
        $script:KitSnapBefore[$PkgId] = Get-KitSnapshot
        return
    }
    if ($Phase -ne 'after' -or -not $script:KitSnapBefore.ContainsKey($PkgId)) { return }
    $b = $script:KitSnapBefore[$PkgId]
    $script:KitSnapBefore.Remove($PkgId)
    $diff = Compare-KitSnapshot $b (Get-KitSnapshot)
    $st = [string](Get-Key $Result 'status' '')
    if ($st -ne 'ok' -and (Test-KitDiffEmpty $diff)) { return }
    $sha = ''; try { if ($File -and (Test-Path -LiteralPath $File)) { $sha = Get-KitHash $File } } catch { }
    $rung = [string](Get-Key $Result 'rung' '')
    $wid = $null; if ($rung -eq 'B') { $wid = Get-KitWingetId $Build }
    $e = @{ kind = 'installer'; pkg = $PkgId; ver = [string](Get-Key $Build 'version' ''); build = [string](Get-Key $Build 'id' ''); machine = (Get-KitMachineId);
            rung = $rung; status = $st; code = (Get-Key $Result 'code' $null); source = [string]([IO.Path]::GetFileName($File)); sha256 = $sha;
            installKind = [string](Get-KitInstallKind $Build $File); wingetId = $wid; diff = $diff; undone = $false; undoneLevel = 0; removedPaths = @(); leftovers = @() }
    [void](Add-KitJournalEntry $e)
    Write-KitLog ('journal: ' + $PkgId + ' installer diff, ' + (Get-KitDiffCount $diff) + ' new item(s)') | Out-Null
}

# ---------------------------------------------------------------- safety guard for deletion
function Get-KitFullPath([string]$Path) {
    try { return ([IO.Path]::GetFullPath($Path)).TrimEnd('\') } catch { return $null }
}
function Test-KitUnder([string]$Path, [string]$Base) {
    if (-not $Path -or -not $Base) { return $false }
    return $Path.StartsWith($Base.TrimEnd('\') + '\', [StringComparison]::OrdinalIgnoreCase)
}
function Test-KitSamePath([string]$A, [string]$B) { return [string]::Equals($A.TrimEnd('\'), $B.TrimEnd('\'), [StringComparison]::OrdinalIgnoreCase) }

# The user's own folders (Documents, Downloads, Pictures...): never deleted themselves, nor anything above them.
function Get-KitUserShellFolders {
    $o = @()
    foreach ($sf in @('MyDocuments', 'MyPictures', 'MyMusic', 'MyVideos', 'Favorites', 'DesktopDirectory', 'StartMenu', 'Programs', 'Startup', 'SendTo', 'Templates')) {
        try { $p = [Environment]::GetFolderPath($sf); if ($p) { $o += [string]$p } } catch { }
    }
    if ($env:USERPROFILE) { foreach ($n in @('Downloads', 'Documents', 'Pictures', 'Music', 'Videos', 'Desktop', 'OneDrive', 'Contacts', 'Links', 'Saved Games', 'Searches', 'Favorites', '.ssh')) { $o += (Join-Path $env:USERPROFILE $n) } }
    foreach ($v in @($env:OneDrive, $env:OneDriveConsumer, $env:OneDriveCommercial)) { if ($v) { $o += [string]$v } }
    return $o
}

# $null when the folder/file may be deleted, else the reason. Never a root, a system folder, the kit's own folders,
# a snapshot root or anything above them; only strictly below the kit's tools/logs/data, a snapshot root or the profile.
function Test-KitDeletePath([string]$Path) {
    if (-not $Path) { return 'empty path' }
    if ($Path -match '[\*\?]' -or $Path -match '(^|\\)\.\.(\\|$)') { return 'wildcards or .. are not allowed' }
    if (-not [IO.Path]::IsPathRooted($Path) -or $Path.StartsWith('\\')) { return 'not a local absolute path' }
    $full = Get-KitFullPath $Path
    if (-not $full) { return 'bad path' }
    if ($full -match '^[A-Za-z]:$') { return 'a drive root' }
    $R = Get-KitSnapshotRoots $null
    $protect = @($env:SystemRoot, $env:windir, $env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:ProgramW6432, $env:ProgramData, $env:APPDATA, $env:LOCALAPPDATA,
                 $env:USERPROFILE, $env:PUBLIC, $env:ALLUSERSPROFILE, $KitRoot, $ToolsDir, $StateDir, $DataDir, $LogsDir, $CoreDir, $InboxDir,
                 (Join-Path $ToolsDir '_cache'), (Join-Path $DataDir 'reports'), (Join-Path $DataDir 'jobs'), (Join-Path $KitRoot 'launcher'))
    if ($env:USERPROFILE) { $protect += (Split-Path -Parent $env:USERPROFILE) }
    $protect += @(Get-KitUserShellFolders)
    $allowed = @($ToolsDir, $LogsDir, $DataDir)
    foreach ($d in @($R['dirs'])) { if ($d -and $d['path']) { $protect += [string]$d['path']; $allowed += [string]$d['path'] } }
    if ($env:USERPROFILE) { $allowed += $env:USERPROFILE }
    foreach ($p in $protect) {
        if (-not $p) { continue }
        $pf = Get-KitFullPath $p
        if (-not $pf) { continue }
        if ((Test-KitSamePath $full $pf) -or (Test-KitUnder $pf $full)) { return ('protected folder: ' + $pf) }
    }
    if ($env:SystemRoot -and (Test-KitUnder $full (Get-KitFullPath $env:SystemRoot))) { return 'inside the Windows folder' }
    foreach ($a in $allowed) { if ($a -and (Test-KitUnder $full (Get-KitFullPath $a))) { return $null } }
    return 'outside the folders the kit may clean'
}

# $null when the registry key may be deleted, else the reason. Allowed: strictly below a snapshot registry root
# (Uninstall hives, Run keys, software roots other than HKCU:\Software itself), or below HKCU:\Software outside
# Microsoft / Classes / Policies / Wow6432Node. Never a root itself or anything above one.
function Test-KitDeleteReg([string]$Path) {
    $p = ConvertTo-KitRegPath $Path
    if (-not (Test-KitRegPath $p)) { return 'not a registry path' }
    if ($p -match '[\*\?]') { return 'wildcards are not allowed' }
    $R = Get-KitSnapshotRoots $null
    $specific = @()
    foreach ($b in (@($R['uninstall']) + @($R['run']) + @($R['software']))) {
        if (-not $b) { continue }
        $bb = ConvertTo-KitRegPath $b
        if (-not (Test-KitSamePath $bb 'HKCU:\Software')) { $specific += $bb }
    }
    $deny = @('HKCU:\Software\Microsoft', 'HKCU:\Software\Classes', 'HKCU:\Software\Policies', 'HKCU:\Software\Wow6432Node')
    foreach ($b in (@('HKCU:\Software') + $specific + $deny)) {
        if ((Test-KitSamePath $p $b) -or (Test-KitUnder $b $p)) { return ('protected key: ' + $b) }
    }
    foreach ($b in $specific) { if (Test-KitUnder $p $b) { return $null } }
    if (Test-KitUnder $p 'HKCU:\Software') {
        foreach ($d in $deny) { if (Test-KitUnder $p $d) { return ('inside ' + $d) } }
        return $null
    }
    return 'outside the keys the kit may clean'
}

# ---------------------------------------------------------------- uninstall plan
# A recorded Desktop / Start Menu item the uninstall may delete: a shortcut file, or a folder in a Start Menu root.
function Test-KitShortcutItem($Item) {
    if ([string]$Item['type'] -eq 'd') { return ([string]$Item['root'] -match '^(?i)startMenu') }
    return ([string]$Item['path'] -match '(?i)\.(lnk|url|pif|appref-ms)$')
}

function Split-KitCommandLine([string]$Cmd) {
    $c = [Environment]::ExpandEnvironmentVariables(([string]$Cmd).Trim())
    if (-not $c) { return $null }
    if ($c.StartsWith('"')) {
        $e = $c.IndexOf('"', 1)
        if ($e -lt 0) { return @{ exe = $c.Trim('"'); args = '' } }
        return @{ exe = $c.Substring(1, $e - 1); args = $c.Substring($e + 1).Trim() }
    }
    # Unquoted: the longest prefix ending in .exe/.cmd/.bat/.com that exists (paths with spaces), else the first word.
    $best = $null
    foreach ($m in [regex]::Matches($c, '\.(exe|cmd|bat|com)(?=\s|$)', 'IgnoreCase')) {
        $p = $c.Substring(0, $m.Index + $m.Length)
        if (Test-Path -LiteralPath $p) { $best = $p }
    }
    if ($best) { return @{ exe = $best; args = $c.Substring($best.Length).Trim() } }
    $sp = $c.IndexOf(' ')
    if ($sp -lt 0) { return @{ exe = $c; args = '' } }
    return @{ exe = $c.Substring(0, $sp); args = $c.Substring($sp + 1).Trim() }
}

function Get-KitMsiCode($Key, $Uninst) {
    $n = [string](Get-Key $Key 'name' '')
    if ($n -match '^\{[0-9A-Fa-f-]{36}\}$' -and [int](Get-Key $Key 'WindowsInstaller' 0) -eq 1) { return $n }
    $c = [string](Get-Key $Uninst 'msiProductCode' '')
    if ($c -match '^\{[0-9A-Fa-f-]{36}\}$') { return $c }
    $m = [regex]::Match([string](Get-Key $Key 'UninstallString' ''), '(?i)msiexec(\.exe)?\s.*?/[IX]\s*(\{[0-9A-F-]{36}\})')
    if ($m.Success) { return $m.Groups[2].Value }
    return $null
}

# The uninstall ladder for one recorded Uninstall entry: quiet string -> winget -> msiexec /x -> UninstallString.
function Get-KitUninstallRungs($Key, $Entry, $Uninst) {
    $r = New-KitList
    $q = [string](Get-Key $Key 'QuietUninstallString' '')
    if (-not $q) { $q = [string](Get-Key $Uninst 'quiet' '') }
    if ($q) {
        $code = Get-KitMsiCode $Key $Uninst; if ($code) { $q = $q.Replace('{GUID}', $code) }
        $sp = Split-KitCommandLine $q
        if ($sp) { [void]$r.Add(@{ rung = 'quiet'; exe = $sp['exe']; args = $sp['args']; text = $q }) }
    }
    $wid = [string](Get-Key $Entry 'wingetId' '')
    if ($wid -and [string](Get-Key $Entry 'rung' '') -eq 'B') {
        [void]$r.Add(@{ rung = 'winget'; exe = 'winget'; args = ('uninstall --id ' + $wid + ' -e --silent --accept-source-agreements --disable-interactivity'); text = ('winget uninstall --id ' + $wid) })
    }
    $msi = Get-KitMsiCode $Key $Uninst
    if ($msi) { [void]$r.Add(@{ rung = 'msiexec'; exe = 'msiexec.exe'; args = ('/x ' + $msi + ' /qn /norestart'); text = ('msiexec /x ' + $msi + ' /qn /norestart') }) }
    $u = [string](Get-Key $Key 'UninstallString' '')
    if ($u -and -not ($u -match '(?i)msiexec') -and -not ([string]::Equals($u.Trim(), $q.Trim(), [StringComparison]::OrdinalIgnoreCase))) {
        $sp = Split-KitCommandLine $u
        if ($sp) {
            $a = $sp['args']
            switch ([string](Get-Key $Entry 'installKind' '')) {
                'inno' { if ($a -notmatch '(?i)/VERYSILENT') { $a = ($a + ' /VERYSILENT /SUPPRESSMSGBOXES /NORESTART').Trim() } }
                'nsis' { if ($a -notmatch '(^|\s)/S(\s|$)') { $a = ($a + ' /S').Trim() } }
            }
            [void]$r.Add(@{ rung = 'uninstallString'; exe = $sp['exe']; args = $a; text = ('"' + $sp['exe'] + '" ' + $a).Trim() })
        }
    }
    return $r.ToArray()
}

function Find-KitCatalogPkg([string]$Id) {
    try { foreach ($p in @((Get-Catalog)['packages'])) { if ([string]$p['id'] -eq $Id) { return $p } } } catch { }
    return $null
}

# Catalogue uninstall block of the recorded build (or of every build when the build is unknown).
function Get-KitPkgUninstall($Pkg, [string]$BuildId) {
    $o = @{ quiet = $null; msiProductCode = $null; userData = @() }
    if (-not $Pkg) { return $o }
    $ud = New-KitList
    foreach ($b in (Get-KitBuilds $Pkg)) {
        if ($BuildId -and [string](Get-Key $b 'id' '') -ne $BuildId) { continue }
        $u = Get-Key $b 'uninstall' $null
        if (-not ($u -is [System.Collections.IDictionary])) { continue }
        if (-not $o['quiet'] -and (Get-Key $u 'quiet' $null)) { $o['quiet'] = [string]$u['quiet'] }
        if (-not $o['msiProductCode'] -and (Get-Key $u 'msiProductCode' $null)) { $o['msiProductCode'] = [string]$u['msiProductCode'] }
        foreach ($x in @(Get-Key $u 'userData' @())) { if ($x -and -not (Test-KitListHas (ConvertTo-KitArray $ud) ([string]$x))) { [void]$ud.Add([string]$x) } }
    }
    $o['userData'] = ConvertTo-KitArray $ud
    return $o
}

function Test-KitRegExists([string]$Path) { try { return [bool](Test-Path -LiteralPath (ConvertTo-KitRegPath $Path)) } catch { return $false } }
function Test-KitRegValueExists([string]$Key, [string]$Name) {
    $v = Get-KitRegValues $Key
    foreach ($k in @($v.Keys)) { if ([string]$k -eq $Name) { return $true } }
    return $false
}

# Matches the package id or one of its app ids as a whole word (fxport never matches fxport2).
function Get-KitIdRegex([string]$Id, $Pkg) {
    $alt = @([regex]::Escape($Id))
    if ($Pkg) { foreach ($a in @(Get-Key $Pkg 'apps' @())) { if ($a -and $a['id']) { $alt += [regex]::Escape([string]$a['id']) } } }
    return ('(?i)(?<![A-Za-z0-9_-])(' + ($alt -join '|') + ')(?![A-Za-z0-9_-])')
}

# Job ids (data\jobs) whose actions used one of the package's apps.
function Get-KitPkgJobs($Pkg, [string]$Id) {
    $apps = @{}; $apps[$Id] = 1
    if ($Pkg) { foreach ($a in @(Get-Key $Pkg 'apps' @())) { if ($a -and $a['id']) { $apps[[string]$a['id']] = 1 } } }
    $out = New-KitList
    $jd = Join-Path $DataDir 'jobs'
    foreach ($f in @(Get-ChildItem -LiteralPath $jd -Filter '*.json' -ErrorAction SilentlyContinue)) {
        if ($f.PSIsContainer -or $f.Name -match '\.(before|after)\.json$') { continue }
        $j = Read-KitJson $f.FullName $null
        if (-not $j -or -not (Get-Key $j 'id' $null)) { continue }
        if ([string](Get-Key $j 'status' '') -eq 'open') { continue }   # the running job: no report yet, never deleted mid-job
        foreach ($act in @(Get-Key $j 'actions' @())) { if ($act -and $apps.ContainsKey([string](Get-Key $act 'app' ''))) { [void]$out.Add([string]$j['id']); break } }
    }
    return $out.ToArray()
}

# Builds the dry-run list. Nothing is changed. Level 1 program, 2 + user data, 3 + kit data; -IncludeReports (level 3
# only) adds the client job reports that used the package. Returns the plan (save it with Save-KitUninstallPlan).
function Get-KitUninstallPlan([string]$Id, [int]$Level, [switch]$IncludeReports) {
    if ($Id -notmatch '^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$') { throw 'bad-package' }
    if ($Level -lt 1 -or $Level -gt 3) { throw 'bad-level' }
    if ($IncludeReports -and $Level -lt 3) { throw 'reports-need-level-3' }
    $pkg = Find-KitCatalogPkg $Id
    $J = Read-KitJournal
    $me = Get-KitMachineId
    $steps = New-KitList; $notes = New-KitList; $seen = @{}; $entries = New-KitList
    $admin = $false
    $hkPaths = @()
    foreach ($d in @((Get-KitSnapshotRoots $null)['dirs'])) { if ($d -and $d['path'] -and ($d['id'] -eq 'programFiles' -or $d['id'] -eq 'programFilesX86' -or $d['id'] -eq 'programData' -or $d['id'] -eq 'startMenuCommon' -or $d['id'] -eq 'publicDesktop')) { $hkPaths += [string]$d['path'] } }

    # local helpers (closures over $steps / $seen)
    $addPath = {
        param([int]$Lv, [string]$Path, [string]$What, [string]$EntryId)
        if (-not $Path) { return }
        $full = Get-KitFullPath $Path
        if (-not $full -or $seen.ContainsKey('p|' + $full)) { return }
        if (-not (Test-Path -LiteralPath $full)) { return }
        $why = Test-KitDeletePath $full
        $seen['p|' + $full] = 1
        if ($why) { [void]$notes.Add(@{ level = $Lv; hu = ('Nem törlöm (védett): ' + $full + ' - ' + $why); en = ('Not deleted (protected): ' + $full + ' - ' + $why) }); return }
        $t = 'f'; if ((Get-Item -LiteralPath $full -Force).PSIsContainer) { $t = 'd' }
        foreach ($hp in $hkPaths) { if (Test-KitUnder $full $hp) { $script:planAdmin = $true } }
        [void]$steps.Add(@{ level = $Lv; kind = 'delete-path'; path = $full; type = $t; what = $What; entry = $EntryId })
    }
    $addReg = {
        param([int]$Lv, [string]$Path, [string]$What, [string]$EntryId)
        $p = ConvertTo-KitRegPath $Path
        if ($seen.ContainsKey('r|' + $p.ToLower())) { return }
        if (-not (Test-KitRegExists $p)) { return }
        $seen['r|' + $p.ToLower()] = 1
        $why = Test-KitDeleteReg $p
        if ($why) { [void]$notes.Add(@{ level = $Lv; hu = ('Nem törlöm (védett kulcs): ' + $p + ' - ' + $why); en = ('Not deleted (protected key): ' + $p + ' - ' + $why) }); return }
        if ($p -match '^(?i)HKLM:') { $script:planAdmin = $true }
        [void]$steps.Add(@{ level = $Lv; kind = 'delete-reg'; path = $p; what = $What; entry = $EntryId })
    }
    $script:planAdmin = $false

    $inst = Get-Installed
    $fileEntries = @(Get-KitJournalEntries $J $Id 'files')
    $instEntries = @(Get-KitJournalEntries $J $Id 'installer')

    # ---- installers run by the kit (TP-Q03 A): the recorded before/after diff
    foreach ($e in $instEntries) {
        if ([int](Get-Key $e 'undoneLevel' 0) -ge $Level) { continue }
        if ([string](Get-Key $e 'machine' '') -ne $me) {
            [void]$notes.Add(@{ level = 1; hu = ('Egy telepítés egy másik gépen készült (' + [string]$e['at'] + '); ott kell eltávolítani.'); en = ('One install was made on another PC (' + [string]$e['at'] + '); remove it there.') })
            continue
        }
        [void]$entries.Add([string]$e['id'])
        $diff = Get-Key $e 'diff' (New-KitDiff)
        $un = Get-KitPkgUninstall $pkg ([string](Get-Key $e 'build' ''))
        $eid = [string]$e['id']
        foreach ($k in @($diff['uninstallKeys'])) {
            if (-not $k) { continue }
            $kp = [string]$k['path']
            if (Test-KitRegExists $kp) {
                $rungs = @(Get-KitUninstallRungs $k $e $un)
                if ($kp -match '^(?i)HKLM:') { $script:planAdmin = $true }
                [void]$steps.Add(@{ level = 1; kind = 'uninstall'; key = $kp; name = [string]$k['DisplayName']; rungs = $rungs; entry = $eid; elevate = ($kp -match '^(?i)HKLM:') })
                if (@($rungs).Count -eq 0) { [void]$notes.Add(@{ level = 1; hu = ('Nincs eltávolító parancs: ' + [string]$k['DisplayName'] + ' - csak a rögzített mappák törlődnek.'); en = ('No uninstall command: ' + [string]$k['DisplayName'] + ' - only the recorded folders are deleted.') }) }
            }
        }
        foreach ($k in @($diff['uninstallKeys'])) {
            if (-not $k) { continue }
            $loc = [string]$k['InstallLocation']
            if ($loc) {
                # InstallLocation only when the diff saw it appear (a recorded new folder or a folder inside one)
                foreach ($dd in @($diff['dirs'])) { if ($dd -and ((Test-KitSamePath $loc $dd['path']) -or (Test-KitUnder $loc $dd['path']))) { & $addPath 1 $loc 'program' $eid; break } }
            }
        }
        foreach ($dd in @($diff['dirs'])) {
            if (-not $dd) { continue }
            if ($dd['cat'] -eq 'program') { & $addPath 1 ([string]$dd['path']) 'program' $eid }
            elseif ($dd['cat'] -eq 'shortcut') {
                # Desktop / Start Menu: only shortcuts (and Start Menu folders). Anything else that appeared there while the
                # installer ran may be the user's own file: listed as a note, never deleted.
                if (Test-KitShortcutItem $dd) { & $addPath 1 ([string]$dd['path']) 'shortcut' $eid }
                elseif (Test-Path -LiteralPath ([string]$dd['path'])) { [void]$notes.Add(@{ level = 1; hu = ('Nem törlöm (nem parancsikon): ' + [string]$dd['path']); en = ('Not deleted (not a shortcut): ' + [string]$dd['path']) }) }
            }
        }
        foreach ($k in @($diff['uninstallKeys'])) { if ($k) { & $addReg 1 ([string]$k['path']) 'uninstall-key' $eid } }
        foreach ($rv in @($diff['runValues'])) {
            if ($rv -and (Test-KitRegValueExists ([string]$rv['key']) ([string]$rv['name']))) {
                if ([string]$rv['key'] -match '^(?i)HKLM:') { $script:planAdmin = $true }
                [void]$steps.Add(@{ level = 1; kind = 'delete-regvalue'; path = [string]$rv['key']; name = [string]$rv['name']; what = 'run'; entry = $eid })
            }
        }
        $R = Get-KitSnapshotRoots $null
        foreach ($scope in @('machine', 'user')) {
            $spec = $R['path' + $scope.Substring(0, 1).ToUpper() + $scope.Substring(1)]
            $now = @(Get-KitPathEntries $spec)
            foreach ($p in @($diff['pathAdded'][$scope])) {
                if ($p -and (Test-KitListHas $now ([string]$p))) {
                    if ($scope -eq 'machine') { $script:planAdmin = $true }
                    [void]$steps.Add(@{ level = 1; kind = 'path-remove'; scope = $scope; key = [string]$spec['key']; name = [string](Get-Key $spec 'name' 'Path'); value = [string]$p; entry = $eid })
                }
            }
        }
        foreach ($s in @($diff['services'])) { if ($s) { [void]$notes.Add(@{ level = 1; hu = ('A telepítő szolgáltatást hozott létre: ' + [string]$s['name'] + ' (az eltávolítója veszi le; utána ellenőrzöm).'); en = ('The installer created a service: ' + [string]$s['name'] + ' (its uninstaller removes it; checked afterwards).') }) } }
        foreach ($t in @($diff['tasks'])) { if ($t) { [void]$notes.Add(@{ level = 1; hu = ('A telepítő ütemezett feladatot hozott létre: ' + [string]$t + ' (utána ellenőrzöm).'); en = ('The installer created a scheduled task: ' + [string]$t + ' (checked afterwards).') }) } }
        if ($Level -ge 2) {
            foreach ($dd in @($diff['dirs'])) { if ($dd -and $dd['cat'] -eq 'data') { & $addPath 2 ([string]$dd['path']) 'user-data' $eid } }
            foreach ($sk in @($diff['softwareKeys'])) { if ($sk) { & $addReg 2 ([string]$sk) 'user-data' $eid } }
        }
    }

    # ---- the package folder in tools\ (portable program, or the kit's copy of an installer)
    $pkgDir = Join-Path $ToolsDir $Id
    $isInstaller = ($instEntries.Count -gt 0)
    if (-not $isInstaller -and $pkg) { foreach ($b in (Get-KitBuilds $pkg)) { if (@('installer', 'msi', 'inno', 'nsis') -contains [string](Get-Key $b 'kind' '')) { $isInstaller = $true } } }
    $fe = $null; foreach ($e in $fileEntries) { $fe = $e }
    if ($fe -and [int](Get-Key $fe 'undoneLevel' 0) -lt $Level) { [void]$entries.Add([string]$fe['id']) }
    if (-not $isInstaller) {
        if ($fe -and [int](Get-Key $fe 'undoneLevel' 0) -lt 1) {
            $present = New-KitList
            foreach ($rel in @(Get-Key $fe 'files' @())) { if ($rel -and (Test-Path -LiteralPath (Join-Path $pkgDir $rel))) { [void]$present.Add([string]$rel) } }
            if ($present.Count -gt 0) {
                $why = Test-KitDeletePath (Join-Path $pkgDir ([string]$present[0]))
                if ($why) { [void]$notes.Add(@{ level = 1; hu = ('Nem törlöm: ' + $pkgDir + ' - ' + $why); en = ('Not deleted: ' + $pkgDir + ' - ' + $why) }) }
                else { [void]$steps.Add(@{ level = 1; kind = 'delete-files'; base = [string]$pkgDir; files = (ConvertTo-KitArray $present); count = $present.Count; what = 'program'; entry = [string]$fe['id'] }) }
            }
        } elseif (-not $fe -and (Test-Path -LiteralPath $pkgDir)) {
            [void]$notes.Add(@{ level = 1; hu = 'Ehhez a csomaghoz nincs fájllista (SK-4 előtt került fel): a teljes mappa törlődik.'; en = 'This package has no file manifest (placed before SK-4): the whole folder is deleted.' })
            & $addPath 1 $pkgDir 'program' ''
        }
        if ($Level -ge 2) { & $addPath 2 $pkgDir 'user-data' '' }
    } elseif ($instEntries.Count -eq 0) {
        [void]$notes.Add(@{ level = 1; hu = 'Nem a kit futtatta a telepítőjét ezen a gépen (nem követett): csak a saját eltávolítója tudja levenni (Vezérlőpult / Programok).';
                            en = 'The kit did not run its installer on this PC (untracked): only its own uninstaller can remove it (Control Panel / Programs).' })
    }

    # ---- level 2: the catalogue's user data (uninstall.userData)
    if ($Level -ge 2) {
        $bid = ''; if ($fe) { $bid = [string](Get-Key $fe 'build' '') }
        foreach ($x in @((Get-KitPkgUninstall $pkg $bid)['userData'])) {
            $x = [string]$x
            if (Test-KitRegPath $x) { & $addReg 2 $x 'user-data' '' }
            else { & $addPath 2 ([Environment]::ExpandEnvironmentVariables($x)) 'user-data' '' }
        }
    }

    # ---- level 3: kit data
    if ($Level -ge 3) {
        & $addPath 3 $pkgDir 'kit' ''
        & $addPath 3 (Join-Path (Join-Path $ToolsDir '_cache') $Id) 'cache' ''
        if ($pkg) {
            foreach ($b in (Get-KitBuilds $pkg)) {
                foreach ($part in (Get-KitBuildParts $b)) {
                    $rx = Get-KitPartInbox $part
                    if (-not $rx) { continue }
                    foreach ($f in @(Get-ChildItem -LiteralPath $InboxDir -Force -ErrorAction SilentlyContinue)) {
                        if (-not $f.PSIsContainer -and $f.Name -match $rx) { & $addPath 3 ([string]$f.FullName) 'inbox' '' }
                    }
                }
            }
        }
        $jsonKeys = @()
        if ($inst.ContainsKey($Id)) { $jsonKeys += @{ file = 'installed.json'; keys = @($Id) } }
        $hs = Read-KitJson (Join-Path $StateDir 'hashes.json') @{}
        $hk = @(); foreach ($k in @($hs.Keys)) { if ([string](Get-Key $hs[$k] 'pkg' '') -eq $Id) { $hk += [string]$k } }
        if ($hk.Count -gt 0) { $jsonKeys += @{ file = 'hashes.json'; keys = $hk } }
        $rs = Read-KitJson (Join-Path $StateDir 'results.json') @{}
        $ri = Get-Key $rs 'items' $null
        if (($ri -is [System.Collections.IDictionary]) -and $ri.ContainsKey($Id)) { $jsonKeys += @{ file = 'results.json'; path = 'items'; keys = @($Id) } }
        $pg = Read-KitJson (Join-Path $StateDir 'progress.json') @{}
        $pi = Get-Key $pg 'items' $null
        if (($pi -is [System.Collections.IDictionary]) -and $pi.ContainsKey($Id)) { $jsonKeys += @{ file = 'progress.json'; path = 'items'; keys = @($Id) } }
        foreach ($jk in $jsonKeys) { [void]$steps.Add(@{ level = 3; kind = 'kit-json'; file = $jk['file']; path = [string](Get-Key $jk 'path' ''); keys = @($jk['keys']); what = 'kit' }) }
        $rx = Get-KitIdRegex $Id $pkg
        foreach ($lf in @(Get-ChildItem -LiteralPath $LogsDir -Filter '*.log' -ErrorAction SilentlyContinue)) {
            $n = 0
            foreach ($ln in [IO.File]::ReadAllLines($lf.FullName)) { if ($ln -match $rx) { $n++ } }
            if ($n -gt 0) { [void]$steps.Add(@{ level = 3; kind = 'log-lines'; path = [string]$lf.FullName; count = $n; what = 'log' }) }
        }
        if ($IncludeReports) {
            $jobs = @(Get-KitPkgJobs $pkg $Id)
            foreach ($jid in $jobs) {
                if ($jid -notmatch '^[A-Za-z0-9-]{4,80}$') { continue }
                & $addPath 3 (Join-Path (Join-Path $DataDir 'reports') $jid) 'report' ''
                foreach ($sfx in @('.json', '.before.json', '.after.json')) { & $addPath 3 (Join-Path (Join-Path $DataDir 'jobs') ($jid + $sfx)) 'report' '' }
            }
            $csv = Join-Path $DataDir 'jobs.csv'
            if ($jobs.Count -gt 0 -and (Test-Path -LiteralPath $csv)) {
                $n = 0
                foreach ($ln in [IO.File]::ReadAllLines($csv)) { foreach ($jid in $jobs) { if ($ln.StartsWith('"' + $jid + '"')) { $n++ } } }
                if ($n -gt 0) { [void]$steps.Add(@{ level = 3; kind = 'csv-rows'; path = [string]$csv; ids = @($jobs); count = $n; what = 'report' }) }
            }
            if ($jobs.Count -eq 0) { [void]$notes.Add(@{ level = 3; hu = 'Nincs ügyfél-jelentés, amely ezt a csomagot használta.'; en = 'No client report used this package.' }) }
        }
    }

    $ordered = New-KitList
    for ($lv = 1; $lv -le 3; $lv++) {
        foreach ($k in @('uninstall', 'delete-files', 'delete-path', 'delete-reg', 'delete-regvalue', 'path-remove', 'kit-json', 'log-lines', 'csv-rows')) {
            foreach ($s in $steps) { if ([int]$s['level'] -eq $lv -and [string]$s['kind'] -eq $k) { [void]$ordered.Add($s) } }
        }
    }
    $i = 0; foreach ($s in $ordered) { $i++; $s['n'] = $i }
    $name = $Id; if ($pkg) { $name = [string]$pkg['name'] }
    return @{ format = $KitPlanFormat; version = $KitPlanVersion; id = (New-KitRandomId 32); pkg = $Id; name = $name; level = $Level; includeReports = [bool]$IncludeReports;
              created = (Get-KitNow); machine = $me; user = (Get-KitUserSid); permanent = $true; admin = [bool]$script:planAdmin; entries = (ConvertTo-KitArray $entries);
              steps = (ConvertTo-KitArray $ordered); notes = (ConvertTo-KitArray $notes); untracked = ($isInstaller -and $instEntries.Count -eq 0) }
}

function Save-KitUninstallPlan($Plan) {
    $d = Get-KitPlansDir
    if (-not (Test-Path -LiteralPath $d)) { New-Item -ItemType Directory -Path $d -Force | Out-Null }
    # old plans (over a day) are dropped
    foreach ($f in @(Get-ChildItem -LiteralPath $d -Filter '*.json' -ErrorAction SilentlyContinue)) { if ($f.LastWriteTime -lt (Get-Date).AddDays(-1)) { Remove-Item -LiteralPath $f.FullName -Force -ErrorAction SilentlyContinue } }
    Write-KitJsonStrict (Join-Path $d ([string]$Plan['id'] + '.json')) $Plan
}

function Read-KitUninstallPlan([string]$PlanId) {
    if ($PlanId -notmatch '^[a-f0-9]{32}$') { throw 'bad-plan' }
    $p = Join-Path (Get-KitPlansDir) ($PlanId + '.json')
    if (-not (Test-Path -LiteralPath $p)) { throw 'no-plan' }
    $plan = ConvertFrom-KitJson (Read-KitText $p)
    Test-KitFormatDoc $plan $KitPlanFormat $KitPlanVersion $p
    $age = 9999; try { $age = ((Get-Date) - [datetime]$plan['created']).TotalMinutes } catch { }
    if ($age -gt $KitPlanMaxAgeMin -or $age -lt -5) { throw 'plan-expired' }
    return $plan
}

# The dashboard's uninstall request: the plan id from the dry run AND confirm = true (sent only after the user
# confirmed the permanent deletion). Returns the stored plan or throws confirm-required / bad-plan / no-plan / plan-expired.
function Test-KitUninstallRequest($Body) {
    if (-not ($Body -is [System.Collections.IDictionary])) { throw 'confirm-required' }
    $c = Get-Key $Body 'confirm' $null
    if (-not ($c -is [bool]) -or -not $c) { throw 'confirm-required' }
    return (Read-KitUninstallPlan ([string](Get-Key $Body 'plan' '')))
}

# ---------------------------------------------------------------- uninstall run
function Invoke-KitUninstallProcess([string]$Exe, [string]$Arguments, [bool]$Elevate, [string]$Rung) {
    if ($KitUninstallRunner) { return [int](& $KitUninstallRunner $Exe $Arguments $Elevate $Rung) }
    if ($Exe -eq 'winget') { $Exe = Get-KitWinget; if (-not $Exe) { throw 'winget is not available' } }
    $p = @{ FilePath = $Exe; Wait = $true; PassThru = $true }
    if ($Arguments) { $p['ArgumentList'] = $Arguments }
    if ($Elevate -and -not (Get-KitOS)['admin']) { $p['Verb'] = 'RunAs' }
    $pr = Start-Process @p -ErrorAction Stop
    if ($null -eq $pr) { throw ('did not start: ' + $Exe) }
    return [int]$pr.ExitCode
}

function Remove-KitPathNow([string]$Path) {
    $why = Test-KitDeletePath $Path
    if ($why) { throw ('refused: ' + $why) }
    if (-not (Test-Path -LiteralPath $Path)) { return $false }
    $it = Get-Item -LiteralPath $Path -Force
    if ($it.PSIsContainer) {
        # read-only files would stop Remove-Item on PS 2.0
        foreach ($f in @(Get-ChildItem -LiteralPath $Path -Recurse -Force -ErrorAction SilentlyContinue)) { if (-not $f.PSIsContainer -and $f.IsReadOnly) { try { $f.IsReadOnly = $false } catch { } } }
        Remove-Item -LiteralPath $Path -Recurse -Force -ErrorAction Stop
    } else {
        if ($it.IsReadOnly) { $it.IsReadOnly = $false }
        Remove-Item -LiteralPath $Path -Force -ErrorAction Stop
    }
    return $true
}

# Empty folders left after a manifest delete (deepest first), never $Base itself.
function Remove-KitEmptyDirs([string]$Base) {
    if (-not (Test-Path -LiteralPath $Base)) { return }
    $dirs = @(Get-ChildItem -LiteralPath $Base -Recurse -Force -ErrorAction SilentlyContinue | Where-Object { $_.PSIsContainer } | Sort-Object { $_.FullName.Length } -Descending)
    foreach ($d in $dirs) { if (@(Get-ChildItem -LiteralPath $d.FullName -Force -ErrorAction SilentlyContinue).Count -eq 0) { Remove-Item -LiteralPath $d.FullName -Force -ErrorAction SilentlyContinue } }
    if (@(Get-ChildItem -LiteralPath $Base -Force -ErrorAction SilentlyContinue).Count -eq 0) { Remove-Item -LiteralPath $Base -Force -ErrorAction SilentlyContinue }
}

function Wait-KitRegGone([string]$Path, [int]$Seconds) {
    for ($i = 0; $i -lt ($Seconds * 2); $i++) {
        if (-not (Test-KitRegExists $Path)) { return $true }
        Start-Sleep -Milliseconds 500
    }
    return (-not (Test-KitRegExists $Path))
}

function Set-KitPathEntries($Spec, $Entries) {
    $txt = (@($Entries) -join ';')
    $k = [string]$Spec['key']; $n = [string](Get-Key $Spec 'name' 'Path')
    $kind = 'ExpandString'
    try { $rk = Get-Item -LiteralPath $k -ErrorAction Stop; $kind = [string]$rk.GetValueKind($n) } catch { }
    if ($kind -ne 'String' -and $kind -ne 'ExpandString') { $kind = 'ExpandString' }
    New-ItemProperty -LiteralPath $k -Name $n -Value $txt -PropertyType $kind -Force | Out-Null
    # tell running programs (Explorer) that the environment changed (only for the real environment keys)
    if (-not ($k -match '^(?i)HKCU:\\Environment$' -or $k -match '^(?i)HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment$')) { return }
    try {
        if (-not ('VRGKit.KitEnvNotify' -as [type])) {
            Add-Type -Namespace 'VRGKit' -Name 'KitEnvNotify' -MemberDefinition '[DllImport("user32.dll", CharSet = CharSet.Auto)] public static extern IntPtr SendMessageTimeout(IntPtr h, uint m, UIntPtr w, string l, uint f, uint t, out UIntPtr r);' -ErrorAction Stop
        }
        $r = [UIntPtr]::Zero
        [void][VRGKit.KitEnvNotify]::SendMessageTimeout([IntPtr]0xffff, 0x1A, [UIntPtr]::Zero, 'Environment', 2, 2000, [ref]$r)
    } catch { }
}

# What of the recorded diff is still on the PC (up to $Level): the re-check after an uninstall.
function Get-KitEntryLeftovers($Entry, [int]$Level) {
    $out = New-KitList
    $diff = Get-Key $Entry 'diff' $null
    if (-not $diff) { return $out.ToArray() }
    foreach ($k in @($diff['uninstallKeys'])) { if ($k -and (Test-KitRegExists ([string]$k['path']))) { [void]$out.Add(('uninstall key ' + [string]$k['path'])) } }
    foreach ($dd in @($diff['dirs'])) {
        if (-not $dd) { continue }
        if ($dd['cat'] -eq 'data' -and $Level -lt 2) { continue }
        if ($dd['cat'] -eq 'shortcut' -and -not (Test-KitShortcutItem $dd)) { continue }
        if (Test-Path -LiteralPath ([string]$dd['path'])) { [void]$out.Add(([string]$dd['cat'] + ' ' + [string]$dd['path'])) }
    }
    foreach ($rv in @($diff['runValues'])) { if ($rv -and (Test-KitRegValueExists ([string]$rv['key']) ([string]$rv['name']))) { [void]$out.Add(('run value ' + [string]$rv['key'] + '|' + [string]$rv['name'])) } }
    if ($Level -ge 2) { foreach ($sk in @($diff['softwareKeys'])) { if ($sk -and (Test-KitRegExists ([string]$sk))) { [void]$out.Add(('key ' + [string]$sk)) } } }
    $R = Get-KitSnapshotRoots $null
    foreach ($scope in @('machine', 'user')) {
        $spec = $R['path' + $scope.Substring(0, 1).ToUpper() + $scope.Substring(1)]
        $now = @(Get-KitPathEntries $spec)
        foreach ($p in @($diff['pathAdded'][$scope])) { if ($p -and (Test-KitListHas $now ([string]$p))) { [void]$out.Add(('PATH (' + $scope + ') ' + [string]$p)) } }
    }
    if (@($diff['services']).Count -gt 0 -and $R['services'] -eq $true) {
        $sv = Get-KitServiceNames
        foreach ($s in @($diff['services'])) { if ($s -and $sv.ContainsKey([string]$s['name'])) { [void]$out.Add(('service ' + [string]$s['name'])) } }
    }
    if (@($diff['tasks']).Count -gt 0 -and $R['tasks'] -eq $true) {
        $tk = Get-KitTaskNames
        foreach ($t in @($diff['tasks'])) { if ($t -and $tk.ContainsKey([string]$t)) { [void]$out.Add(('task ' + [string]$t)) } }
    }
    return $out.ToArray()
}

# Runs a plan. Refuses without -Confirm (the dry-run list must have been shown and confirmed). Deletion is permanent.
# Returns @{ ok; pkg; level; removed; failed; leftovers; runs; restorePoint }. Everything removed goes into the journal.
function Invoke-KitUninstallPlan($Plan, [switch]$Confirm, $Opt) {
    if (-not $Confirm) { throw 'confirm-required: the uninstall deletes permanently; show the dry-run list and confirm first' }
    Test-KitFormatDoc $Plan $KitPlanFormat $KitPlanVersion 'uninstall plan'
    if ($null -eq $Opt) { $Opt = @{} }
    $say = Get-Key $Opt 'say' $null
    $Id = [string]$Plan['pkg']; $Level = [int]$Plan['level']
    # A plan lists this PC's paths and keys: never run it on another PC (the kit travels on a stick).
    if ([string](Get-Key $Plan 'machine' '') -ne (Get-KitMachineId)) { throw 'plan-other-machine' }
    # Elevated as a different account (over-the-shoulder UAC), HKCU is that account's hive: its keys are not touched.
    $planUser = [string](Get-Key $Plan 'user' ''); $sameUser = (-not $planUser) -or ($planUser -eq (Get-KitUserSid))
    $removed = New-KitList; $failed = New-KitList; $runs = New-KitList
    $byEntry = @{}
    $rp = $null
    if ((Get-Key $Opt 'restorePoint' $false) -eq $true) {
        $rp = Invoke-KitSessionRestorePoint ('ServiceKit: ' + $Id + ' eltavolitasa / uninstall') ([bool](Get-Key $Opt 'restoreAllow' $false))
    }
    Write-KitLog ('uninstall start: ' + $Id + ' level ' + $Level + ' plan ' + [string]$Plan['id']) | Out-Null
    $failedKeys = @{}; $failedEntries = @{}
    $pkg = Find-KitCatalogPkg $Id
    foreach ($s in @($Plan['steps'])) {
        if ($null -eq $s) { continue }
        $eid = [string](Get-Key $s 'entry' '')
        if ($eid -and -not $byEntry.ContainsKey($eid)) { $byEntry[$eid] = New-KitList }
        $kind = [string]$s['kind']
        if ($say) { & $say ('[' + [string]$s['n'] + '] ' + $kind + ' ' + [string](Get-Key $s 'path' (Get-Key $s 'key' ''))) }
        # When an install's own uninstaller failed, its folders, keys and data stay, so that uninstaller can run again.
        if ($eid -and $failedEntries.ContainsKey($eid) -and $kind -ne 'uninstall') {
            [void]$failed.Add(@{ n = $s['n']; kind = $kind; target = [string](Get-Key $s 'path' (Get-Key $s 'key' '')); reason = 'kept: its uninstaller did not succeed' })
            continue
        }
        if (-not $sameUser -and (([string](Get-Key $s 'path' '') -match '^(?i)HKCU') -or ([string](Get-Key $s 'key' '') -match '^(?i)HKCU'))) {
            [void]$failed.Add(@{ n = $s['n']; kind = $kind; target = [string](Get-Key $s 'path' (Get-Key $s 'key' '')); reason = 'kept: runs as another Windows user (HKCU is not the same)' })
            continue
        }
        try {
            switch ($kind) {
                'uninstall' {
                    if (-not (Test-KitRegExists ([string]$s['key']))) { [void]$runs.Add(@{ key = $s['key']; rung = '-'; ok = $true; reason = 'already gone' }); break }
                    $done = $false
                    foreach ($r in @($s['rungs'])) {
                        if ($null -eq $r) { continue }
                        $att = @{ key = [string]$s['key']; rung = [string]$r['rung']; text = [string]$r['text']; ok = $false; code = $null; reason = '' }
                        try {
                            $code = Invoke-KitUninstallProcess ([string]$r['exe']) ([string]$r['args']) ([bool](Get-Key $s 'elevate' $false)) ([string]$r['rung'])
                            $att['code'] = $code
                            if ($KitUninstallSuccess -contains $code) {
                                if (Wait-KitRegGone ([string]$s['key']) $KitUninstallWaitSec) { $att['ok'] = $true; $done = $true }
                                else { $att['reason'] = 'exit ' + $code + ' but the Uninstall entry is still there' }
                            } elseif ($code -eq 1223) { $att['reason'] = 'cancelled: the elevation (UAC) prompt was declined' }
                            else { $att['reason'] = 'exit code ' + (Format-KitExitCode $code) }
                        } catch {
                            if (Test-KitUserCancel $_.Exception) { $att['reason'] = 'cancelled: the elevation (UAC) prompt was declined' } else { $att['reason'] = $_.Exception.Message }
                        }
                        [void]$runs.Add($att)
                        if ($done -or $att['reason'] -match '^cancelled') { break }
                    }
                    if (-not $done) {
                        $failedKeys[([string]$s['key']).ToLower()] = 1
                        if ($eid) { $failedEntries[$eid] = 1 }
                        [void]$failed.Add(@{ n = $s['n']; kind = $kind; target = [string]$s['key']; reason = 'no uninstall rung succeeded' })
                    }
                }
                'delete-files' {
                    $base = [string]$s['base']; $n = 0
                    foreach ($rel in @($s['files'])) {
                        $p = Join-Path $base ([string]$rel)
                        if ($rel -match '(^|\\)\.\.(\\|$)' -or [IO.Path]::IsPathRooted([string]$rel)) { continue }
                        if (Test-Path -LiteralPath $p) { [void](Remove-KitPathNow $p); [void]$removed.Add([string]$p); if ($eid) { [void]$byEntry[$eid].Add([string]$p) }; $n++ }
                    }
                    Remove-KitEmptyDirs $base
                }
                'delete-path' {
                    if (Remove-KitPathNow ([string]$s['path'])) { [void]$removed.Add([string]$s['path']); if ($eid) { [void]$byEntry[$eid].Add([string]$s['path']) } }
                }
                'delete-reg' {
                    $p = ConvertTo-KitRegPath ([string]$s['path'])
                    $why = Test-KitDeleteReg $p; if ($why) { throw ('refused: ' + $why) }
                    # an uninstall key whose uninstaller failed stays: deleting it would hide the program from Programs
                    if ([string](Get-Key $s 'what' '') -eq 'uninstall-key' -and $failedKeys.ContainsKey($p.ToLower())) { [void]$failed.Add(@{ n = $s['n']; kind = $kind; target = $p; reason = 'kept: its uninstaller did not succeed' }); break }
                    if (Test-KitRegExists $p) { Remove-Item -LiteralPath $p -Recurse -Force -ErrorAction Stop; [void]$removed.Add($p); if ($eid) { [void]$byEntry[$eid].Add($p) } }
                }
                'delete-regvalue' {
                    $p = ConvertTo-KitRegPath ([string]$s['path'])
                    $why = Test-KitDeleteReg ($p + '\x'); if ($why) { throw ('refused: ' + $why) }
                    if (Test-KitRegValueExists $p ([string]$s['name'])) { Remove-ItemProperty -LiteralPath $p -Name ([string]$s['name']) -Force -ErrorAction Stop; $t = $p + '|' + [string]$s['name']; [void]$removed.Add($t); if ($eid) { [void]$byEntry[$eid].Add($t) } }
                }
                'path-remove' {
                    $spec = @{ key = [string]$s['key']; name = [string]$s['name'] }
                    $keep = New-KitList; $hit = $false
                    foreach ($p in (Get-KitPathEntries $spec)) { if ([string]::Equals($p, [string]$s['value'], [StringComparison]::OrdinalIgnoreCase)) { $hit = $true } else { [void]$keep.Add($p) } }
                    if ($hit) { Set-KitPathEntries $spec (ConvertTo-KitArray $keep); $t = 'PATH(' + [string]$s['scope'] + ') ' + [string]$s['value']; [void]$removed.Add($t); if ($eid) { [void]$byEntry[$eid].Add($t) } }
                }
                'kit-json' {
                    $f = Join-Path $StateDir ([string]$s['file'])
                    if ([string]$s['file'] -notmatch '^(installed|hashes|results|progress)\.json$') { throw 'refused: not a kit state file' }
                    if (Test-Path -LiteralPath $f) {
                        $doc = ConvertFrom-KitJson (Read-KitText $f)
                        $tgt = $doc; if ($s['path']) { $tgt = Get-Key $doc ([string]$s['path']) $null }
                        if ($tgt -is [System.Collections.IDictionary]) {
                            foreach ($k in @($s['keys'])) { if ($tgt.ContainsKey([string]$k)) { $tgt.Remove([string]$k) | Out-Null; [void]$removed.Add(([string]$s['file'] + ':' + [string]$k)) } }
                            Write-KitJsonStrict $f $doc
                        }
                    }
                }
                'log-lines' {
                    $p = [string]$s['path']
                    if (-not (Test-KitUnder (Get-KitFullPath $p) (Get-KitFullPath $LogsDir))) { throw 'refused: not a kit log' }
                    $rx = Get-KitIdRegex $Id $pkg
                    $keep = New-KitList; $n = 0
                    foreach ($ln in [IO.File]::ReadAllLines($p)) { if ($ln -match $rx) { $n++ } else { [void]$keep.Add($ln) } }
                    [IO.File]::WriteAllLines($p, [string[]](ConvertTo-KitArray $keep), (New-Object Text.UTF8Encoding($false)))
                    [void]$removed.Add(($p + ' (' + $n + ' lines)'))
                }
                'csv-rows' {
                    $p = [string]$s['path']
                    if (-not (Test-KitSamePath (Get-KitFullPath $p) (Get-KitFullPath (Join-Path $DataDir 'jobs.csv')))) { throw 'refused: not jobs.csv' }
                    $keep = New-KitList; $n = 0
                    foreach ($ln in [IO.File]::ReadAllLines($p)) {
                        $drop = $false; foreach ($jid in @($s['ids'])) { if ($ln.StartsWith('"' + [string]$jid + '"')) { $drop = $true } }
                        if ($drop) { $n++ } else { [void]$keep.Add($ln) }
                    }
                    [IO.File]::WriteAllText($p, ((ConvertTo-KitArray $keep) -join "`r`n") + "`r`n", (New-Object Text.UTF8Encoding($true)))
                    [void]$removed.Add(($p + ' (' + $n + ' rows)'))
                }
                default { throw ('unknown step kind ' + $kind) }
            }
        } catch {
            [void]$failed.Add(@{ n = $s['n']; kind = $kind; target = [string](Get-Key $s 'path' (Get-Key $s 'key' '')); reason = $_.Exception.Message })
        }
    }

    # the re-check (re-diff) of every recorded install, then the journal
    $left = New-KitList
    $J = Read-KitJournal
    $now = Get-KitNow
    foreach ($e in @($J['entries'])) {
        if ($null -eq $e) { continue }
        $eid = [string]$e['id']
        if (-not (Test-KitListHas $Plan['entries'] $eid)) { continue }
        $lo = @()
        if ([string]$e['kind'] -eq 'installer') { $lo = @(Get-KitEntryLeftovers $e $Level) }
        elseif ([string]$e['kind'] -eq 'files' -and $Level -ge 2) {
            $dir = Join-Path $KitRoot ([string]$e['dir'])
            if (Test-Path -LiteralPath $dir) { $lo = @('folder ' + $dir) }
        } elseif ([string]$e['kind'] -eq 'files') {
            $dir = Join-Path $KitRoot ([string]$e['dir'])
            $l2 = @(); foreach ($rel in @($e['files'])) { if ($rel -and (Test-Path -LiteralPath (Join-Path $dir $rel))) { $l2 += ('file ' + (Join-Path $dir $rel)) } }
            $lo = $l2
        }
        foreach ($x in @($lo)) { [void]$left.Add([string]$x) }
        $rm = @(Get-Key $e 'removedPaths' @())
        if ($byEntry.ContainsKey($eid)) { $rm = $rm + (ConvertTo-KitArray $byEntry[$eid]) }
        $e['removedPaths'] = $rm
        $e['leftovers'] = @($lo)
        if (@($lo).Count -eq 0) {
            if ([int](Get-Key $e 'undoneLevel' 0) -lt $Level) { $e['undoneLevel'] = $Level }
            $e['undone'] = $true; $e['undoneAt'] = $now
        }
    }
    $rec = @{ id = ((Get-Date -Format 'yyyyMMddHHmmss') + '-' + (New-KitRandomId 6)); kind = 'uninstall'; pkg = $Id; level = $Level; includeReports = [bool]$Plan['includeReports'];
              at = $now; machine = (Get-KitMachineId); plan = [string]$Plan['id']; permanent = $true; removedPaths = (ConvertTo-KitArray $removed);
              failed = (ConvertTo-KitArray $failed); leftovers = (ConvertTo-KitArray $left); runs = (ConvertTo-KitArray $runs); restorePoint = $rp }
    $all = New-KitList; foreach ($e in @($J['entries'])) { if ($null -ne $e) { [void]$all.Add($e) } }; [void]$all.Add($rec)
    $J['entries'] = ConvertTo-KitArray $all
    Write-KitJournal $J
    # level 3 strips the package's log lines, so the closing line names the plan, not the package
    Write-KitLog ('uninstall done: plan ' + [string]$Plan['id'] + ', ' + $removed.Count + ' removed, ' + $failed.Count + ' failed, ' + $left.Count + ' left') | Out-Null
    return @{ ok = ($failed.Count -eq 0 -and $left.Count -eq 0); pkg = $Id; level = $Level; removed = $rec['removedPaths']; failed = $rec['failed'];
              leftovers = $rec['leftovers']; runs = $rec['runs']; restorePoint = $rp; journal = $rec['id'] }
}

# One call for scripts: -DryRun returns the saved plan (nothing changes); -Confirm runs it (with -PlanId: that saved
# plan, else a fresh one). Neither switch = refused.
function Uninstall-KitPackage([string]$Id, [int]$Level = 1, [switch]$IncludeReports, [switch]$DryRun, [switch]$Confirm, [string]$PlanId, $Opt) {
    if ($DryRun) {
        $plan = Get-KitUninstallPlan $Id $Level -IncludeReports:$IncludeReports
        Save-KitUninstallPlan $plan
        return $plan
    }
    if (-not $Confirm) { throw 'confirm-required: run with -DryRun first, then -Confirm' }
    if ($PlanId) {
        $plan = Read-KitUninstallPlan $PlanId
        if ($Id -and [string]$plan['pkg'] -ne $Id) { throw 'plan-mismatch' }
        Remove-Item -LiteralPath (Join-Path (Get-KitPlansDir) ($PlanId + '.json')) -Force -ErrorAction SilentlyContinue   # one use only
    } else { $plan = Get-KitUninstallPlan $Id $Level -IncludeReports:$IncludeReports }
    return (Invoke-KitUninstallPlan $plan -Confirm $Opt)
}

# ---------------------------------------------------------------- restore point (optional, asked, default off)
function Invoke-KitRestoreAction([string]$Action, $Arg) {
    if ($KitRestoreRunner) { return (& $KitRestoreRunner $Action $Arg) }
    switch ($Action) {
        'last' {
            $last = $null
            foreach ($p in @(Get-ComputerRestorePoint -ErrorAction SilentlyContinue)) {
                try { $t = [Management.ManagementDateTimeConverter]::ToDateTime([string]$p.CreationTime); if (-not $last -or $t -gt $last) { $last = $t } } catch { }
            }
            return $last
        }
        'checkpoint' { Checkpoint-Computer -Description ([string]$Arg) -RestorePointType 'APPLICATION_INSTALL' -ErrorAction Stop; return $true }
        'enable' { Enable-ComputerRestore -Drive ([string]$Arg) -ErrorAction Stop; return $true }
        'disable' { Disable-ComputerRestore -Drive ([string]$Arg) -ErrorAction Stop; return $true }
    }
    throw ('unknown restore action ' + $Action)
}

# Makes a restore point. Without -AllowChanges nothing on the PC's System Restore settings is changed: a point within the
# last 24 h then means none is made (Windows skips it). With -AllowChanges (the user ticked it): the creation-frequency
# value is set to 0 for this one call and put back at once; System Protection is turned on when it was off (it stays on,
# since turning it off deletes the restore points; recorded so it can be turned off again: Restore-KitSystemProtection).
function New-KitRestorePoint([string]$Description, [switch]$AllowChanges) {
    $drive = ([string]$env:SystemDrive) + '\'
    $rec = @{ at = (Get-KitNow); description = $Description; created = $false; reason = ''; drive = $drive; srFreqChanged = $false; srFreqHad = $false; srFreqOld = $null;
              protectionEnabled = $false; protectionRestored = $false }
    $isServer = $false
    try { $pt = [string](Get-Key (Get-KitRegValues 'HKLM:\SYSTEM\CurrentControlSet\Control\ProductOptions') 'ProductType' 'WinNT'); $isServer = ($pt -ne 'WinNT') } catch { }
    if ($isServer -and -not $KitRestoreRunner) { $rec['reason'] = 'Windows Server has no restore points' }
    elseif (-not (Get-KitOS)['admin'] -and -not $KitRestoreRunner) { $rec['reason'] = 'needs administrator rights' }
    else {
        $last = $null; try { $last = Invoke-KitRestoreAction 'last' $null } catch { }
        $recent = ($last -and ((Get-Date) - [datetime]$last).TotalHours -lt 24)
        try {
            if ($recent) {
                if (-not $AllowChanges) { throw 'a restore point was made in the last 24 hours; Windows skips a new one (allow the temporary setting change to force it)' }
                $v = Get-KitRegValues $KitSrKey
                foreach ($k in @($v.Keys)) { if ([string]$k -eq $KitSrFreqName) { $rec['srFreqHad'] = $true; $rec['srFreqOld'] = [int]$v[$k] } }
                if (-not (Test-Path -LiteralPath $KitSrKey)) { New-Item -Path $KitSrKey -Force | Out-Null }
                New-ItemProperty -LiteralPath $KitSrKey -Name $KitSrFreqName -Value 0 -PropertyType DWord -Force | Out-Null
                $rec['srFreqChanged'] = $true
            }
            try { [void](Invoke-KitRestoreAction 'checkpoint' $Description); $rec['created'] = $true }
            catch {
                if (-not $AllowChanges) { throw }
                [void](Invoke-KitRestoreAction 'enable' $drive); $rec['protectionEnabled'] = $true
                [void](Invoke-KitRestoreAction 'checkpoint' $Description); $rec['created'] = $true
            }
        } catch { $rec['reason'] = $_.Exception.Message }
        if ($rec['srFreqChanged']) {
            try {
                if ($rec['srFreqHad']) { New-ItemProperty -LiteralPath $KitSrKey -Name $KitSrFreqName -Value ([int]$rec['srFreqOld']) -PropertyType DWord -Force | Out-Null }
                else { Remove-ItemProperty -LiteralPath $KitSrKey -Name $KitSrFreqName -Force -ErrorAction Stop }
                $rec['srFreqRestored'] = $true
            } catch { $rec['srFreqRestored'] = $false; $rec['reason'] = ($rec['reason'] + ' (frequency not restored: ' + $_.Exception.Message + ')').Trim() }
        }
    }
    try {
        $j = Read-KitJournal
        $j['restorePoints'] = @($j['restorePoints']) + @($rec)
        Write-KitJournal $j
    } catch { Write-KitLog ('journal: restore point not recorded: ' + $_.Exception.Message) 'WARN' | Out-Null }
    Write-KitLog ('restore point: created=' + $rec['created'] + ' ' + $rec['reason']) | Out-Null
    return $rec
}

# Once per session (Setup run / uninstall run), before its first change, only when the user asked for it.
function Invoke-KitSessionRestorePoint([string]$Description, [bool]$AllowChanges) {
    if ($script:KitRestoreSession) { return $script:KitRestoreSession }
    $script:KitRestoreSession = New-KitRestorePoint $Description -AllowChanges:$AllowChanges
    return $script:KitRestoreSession
}

# Turns System Protection off again where the kit turned it on. Windows then deletes that drive's restore points,
# so it is a separate, explicit step.
function Restore-KitSystemProtection {
    $j = Read-KitJournal
    $n = 0
    foreach ($r in @($j['restorePoints'])) {
        if ($r -and $r['protectionEnabled'] -and -not $r['protectionRestored']) {
            [void](Invoke-KitRestoreAction 'disable' ([string]$r['drive'])); $r['protectionRestored'] = $true; $r['protectionRestoredAt'] = Get-KitNow; $n++
        }
    }
    Write-KitJournal $j
    return $n
}
