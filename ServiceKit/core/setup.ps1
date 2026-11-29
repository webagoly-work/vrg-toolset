<#
  ServiceKit Telepítő / Setup
  Downloads the selected tools from their official sources into <kit>\tools\<id>.

  SETUP.cmd                          -> selection window
  setup.ps1 -Primary -NoGui          -> core tools, no window
  setup.ps1 -Ids sysinternals,putty  -> only these
  setup.ps1 -All -Update             -> everything, re-download installed ones
  setup.ps1 -Target legacy           -> build the kit for Windows 7 / 8.1 machines
  setup.ps1 -TargetEnv D:\pc.env.json -> build the kit for another PC, from its saved env.json (core\env.ps1 there)
  setup.ps1 -NoGui -Ids a,b -DryRun  -> print the chosen build and source rungs, download and write nothing
  setup.ps1 -Ids nmap -RunInstallers -> also run the installers on THIS PC (asks per package; -Yes = do not ask)
  setup.ps1 ... -RunInstallers -RestorePoint [-RestoreAllow] -> a restore point before the first installer (off by default;
                                     -RestoreAllow lets it change the System Restore settings for that, journalled + put back)
  Every package goes into a fresh folder and replaces tools\<id> cleanly (file manifest in state\journal.json, SK-4).
  Uninstall (3 levels, dry run first, permanent): core\uninstall.ps1 or the Dashboard's Programs page.

  Every part walks the source ladder: tools\_cache -> rungs A, B, C... -> tools\_inbox (kit.ps1 Get-KitPackagePart).
  The outcome of each package goes to state\progress.json (items) and state\results.json (vrg-kit-results v1).
#>
param(
    [string]$Ids = '',
    [switch]$All,
    [switch]$Primary,
    [switch]$NoGui,
    [switch]$Update,
    [string]$Lang = '',
    [ValidateSet('auto', 'modern', 'legacy', 'file')][string]$Target = 'auto',
    [string]$TargetEnv = '',
    [switch]$NoLaunch,
    [switch]$DryRun,
    [switch]$RunInstallers,
    [switch]$Yes,
    [switch]$RestorePoint,
    [switch]$RestoreAllow
)

$CoreDir = Split-Path -Parent $MyInvocation.MyCommand.Path
. (Join-Path $CoreDir 'kit.ps1')
$ErrorActionPreference = 'Continue'

$Cat = Get-Catalog
$OS = Get-KitOS
$Settings = Read-KitJson (Join-Path $StateDir 'settings.json') @{}
if (-not $Lang) { $Lang = Get-Key $Settings 'lang' 'hu' }

$Txt = @{
  hu = @{ title='ServiceKit Telepítő'; pick='Válaszd ki, mit töltsön le a Telepítő. A szürke elemek nem futnak a kiválasztott Windowson.';
          core='Alap'; all='Mind'; none='Semmi'; upd='Telepítettek frissítése'; install='Letöltés és telepítés'; cancel='Mégse';
          target='Cél Windows:'; tAuto='Ez a gép'; tModern='Windows 10 / 11'; tLegacy='Windows 7 / 8.1'; tFile='Cél gép profil (env.json)...';
          envPick='Válaszd ki a cél gép env.json profilját (a cél gépen: core\env.ps1)'; envBad='Ez nem cél gép profil: {0}'; envNone='nincs betöltött profil'; envOf='Cél gép: {0}';
          total='Kiválasztva: {0} csomag, kb. {1} MB'; installed='telepítve'; manual='kézi letöltés'; nowin7='Win7-en nem fut'; nobuild='ehhez a Windowshoz nincs változat';
          boot='7-Zip előkészítése...'; resolving='Forrás keresése'; downloading='Letöltés'; extracting='Kicsomagolás'; done='Kész';
          failed='HIBA'; skipped='Kihagyva'; manualTitle='Kézi letöltés szükséges';
          manualHelp='Ezeket a gyártó oldaláról kell letölteni (tükörválasztó vagy kattintás kell). Tedd a letöltött fájlt ide: {0} és futtasd újra a Telepítőt.';
          openPages='Megnyissam a letöltőoldalakat? (i/n)'; summary='Összesen: {0} kész, {1} hiba, {2} kézi.'; startDash='Elindítom az Irányítópultot.';
          noSel='Nincs kiválasztott csomag.'; askInstall='Futtassam most a telepítőt EZEN a gépen? (i/n)'; instSkip='Telepítő nem futott (nem kérted).'; rpOk='Visszaállítási pont elkészült.'; rpNo='Nem készült visszaállítási pont:'; tls='Figyelem: ezen a gépen a TLS 1.2 nem érhető el. Windows 7-en telepítsd a .NET 4.8-at, vagy futtasd a Telepítőt egy újabb gépen.' }
  en = @{ title='ServiceKit Setup'; pick='Choose what Setup should download. Greyed items do not run on the selected Windows.';
          core='Core'; all='All'; none='None'; upd='Update installed'; install='Download and install'; cancel='Cancel';
          target='Target Windows:'; tAuto='This PC'; tModern='Windows 10 / 11'; tLegacy='Windows 7 / 8.1'; tFile='Target PC profile (env.json)...';
          envPick='Choose the target PC''s env.json profile (on that PC: core\env.ps1)'; envBad='Not a target PC profile: {0}'; envNone='no profile loaded'; envOf='Target PC: {0}';
          total='Selected: {0} packages, about {1} MB'; installed='installed'; manual='manual download'; nowin7='not on Win7'; nobuild='no build for this Windows';
          boot='Preparing 7-Zip...'; resolving='Finding source'; downloading='Downloading'; extracting='Extracting'; done='Done';
          failed='ERROR'; skipped='Skipped'; manualTitle='Manual download needed';
          manualHelp='These must be downloaded from the vendor page (mirror picker or click required). Put the downloaded file in {0} and run Setup again.';
          openPages='Open the download pages now? (y/n)'; summary='Total: {0} done, {1} failed, {2} manual.'; startDash='Starting the Dashboard.';
          noSel='Nothing selected.'; askInstall='Run the installer on THIS PC now? (y/n)'; instSkip='Installer not run (not requested).'; rpOk='Restore point created.'; rpNo='No restore point was made:'; tls='Warning: TLS 1.2 is not available on this PC. On Windows 7 install .NET 4.8, or run Setup on a newer PC.' }
}
function T([string]$k) { return $Txt[$Lang][$k] }
if ($Lang -ne 'en') { $Lang = 'hu' }

$Installed = Get-Installed
$Packages = @($Cat['packages'])
$PkgById = @{}; foreach ($p in $Packages) { $PkgById[$p['id']] = $p }

# The target profile (-TargetEnv, the GUI's "Cél gép profil", or state\target-env.json saved by an earlier run).
$script:TargetEnvPath = ''
$SavedTargetEnv = Join-Path $StateDir 'target-env.json'
# No -Target / -TargetEnv given: the saved target (settings.json) stays, so a run started from the dashboard
# (which filters by that target) builds for the same Windows and does not reset it to this PC.
if (-not $TargetEnv -and -not $PSBoundParameters.ContainsKey('Target')) {
    $st0 = [string](Get-Key $Settings 'target' 'auto')
    if (@('modern', 'legacy') -contains $st0) { $Target = $st0 }
    elseif ($st0 -eq 'file') {
        $okSaved = $false; try { [void](Read-KitEnvFile $SavedTargetEnv); $okSaved = $true } catch { }
        if ($okSaved) { $Target = 'file' } else { Write-Host ('  saved target profile unreadable, using this PC: ' + $SavedTargetEnv) -ForegroundColor Yellow }
    }
}
if ($TargetEnv) {
    try { [void](Read-KitEnvFile $TargetEnv) } catch { Write-Host ('  -TargetEnv: ' + $_.Exception.Message) -ForegroundColor Red; exit 1 }
    $script:TargetEnvPath = (Resolve-Path -LiteralPath $TargetEnv).Path; $Target = 'file'
} elseif ($Target -eq 'file') {
    if (-not (Test-Path -LiteralPath $SavedTargetEnv)) { Write-Host ('  -Target file: no saved profile ' + $SavedTargetEnv + ' (use -TargetEnv <path>)') -ForegroundColor Red; exit 1 }
    $script:TargetEnvPath = $SavedTargetEnv
}
$LiveEnvDoc = $null
try { $le = Join-Path $StateDir 'env.json'; if (Test-Path -LiteralPath $le) { $LiveEnvDoc = Read-KitEnvFile $le; if (-not (Test-KitEnvThisPC $LiveEnvDoc $OS)) { $LiveEnvDoc = $null } } } catch { $LiveEnvDoc = $null }
function Get-SetupTargetEnv([string]$t) { return (Get-KitTargetEnv $t $OS $script:TargetEnvPath $LiveEnvDoc) }

# One legacy definition (env.ps1 Get-KitLegacyClass) for every target, including another PC's profile.
function Get-TargetLegacy([string]$t) {
    return ($null -ne (Get-SetupTargetEnv $t)['legacyClass'])
}

# Usable = the catalogue has a build for the target (OS version + architecture), see Select-KitBuild in kit.ps1.
function Test-Usable($p, $tenv) {
    return ($null -ne (Select-KitBuild $p $tenv))
}

function Get-NoBuildText($tenv) {
    if ((Get-Key $tenv 'target' '') -eq 'legacy') { return (T 'nowin7') }
    $v = ConvertTo-KitOsVersion (Get-Key $tenv 'version' $null)
    if ($v -and $v -lt (New-Object System.Version(10, 0, 0))) { return (T 'nowin7') }
    return (T 'nobuild')
}

# ------------------------------------------------------------------ selection GUI
function Show-Picker {
    Add-Type -AssemblyName System.Windows.Forms
    Add-Type -AssemblyName System.Drawing
    [System.Windows.Forms.Application]::EnableVisualStyles()

    $f = New-Object System.Windows.Forms.Form
    $f.Text = T 'title'; $f.Width = 760; $f.Height = 720; $f.StartPosition = 'CenterScreen'
    $f.Font = New-Object System.Drawing.Font('Segoe UI', 9)
    $f.MinimumSize = New-Object System.Drawing.Size(600, 500)

    $lbl = New-Object System.Windows.Forms.Label
    $lbl.Text = T 'pick'; $lbl.Dock = 'Top'; $lbl.Height = 36; $lbl.Padding = New-Object System.Windows.Forms.Padding(8, 8, 8, 0)
    $f.Controls.Add($lbl)

    $tree = New-Object System.Windows.Forms.TreeView
    $tree.CheckBoxes = $true; $tree.Dock = 'Fill'; $tree.HideSelection = $false; $tree.FullRowSelect = $true

    $info = New-Object System.Windows.Forms.Label
    $info.Dock = 'Bottom'; $info.Height = 54; $info.Padding = New-Object System.Windows.Forms.Padding(8, 4, 8, 4)
    $info.BorderStyle = 'FixedSingle'

    $bar = New-Object System.Windows.Forms.FlowLayoutPanel
    $bar.Dock = 'Bottom'; $bar.Height = 76; $bar.Padding = New-Object System.Windows.Forms.Padding(6)

    $tlab = New-Object System.Windows.Forms.Label; $tlab.Text = T 'target'; $tlab.AutoSize = $true; $tlab.Margin = New-Object System.Windows.Forms.Padding(4, 8, 4, 0)
    $tcmb = New-Object System.Windows.Forms.ComboBox; $tcmb.DropDownStyle = 'DropDownList'; $tcmb.Width = 140
    [void]$tcmb.Items.Add((T 'tAuto')); [void]$tcmb.Items.Add((T 'tModern')); [void]$tcmb.Items.Add((T 'tLegacy')); [void]$tcmb.Items.Add((T 'tFile'))
    $tcmb.Width = 220
    $TargetIds = @('auto', 'modern', 'legacy', 'file')
    $tcmb.SelectedIndex = @{ auto = 0; modern = 1; legacy = 2; file = 3 }[$Target]
    $script:LastIdx = $tcmb.SelectedIndex
    $tprof = New-Object System.Windows.Forms.Label; $tprof.AutoSize = $true; $tprof.Margin = New-Object System.Windows.Forms.Padding(4, 8, 4, 0)
    $showProf = {
        if ($tcmb.SelectedIndex -eq 3 -and $script:TargetEnvPath) {
            $te = Get-SetupTargetEnv 'file'
            $tprof.Text = [string]::Format((T 'envOf'), ([string]$te['label'] + '  ' + [string]$te['version'] + ' ' + [string]$te['arch']))
        } else { $tprof.Text = '' }
    }

    $mk = { param($text) $b = New-Object System.Windows.Forms.Button; $b.Text = $text; $b.AutoSize = $true; $b.Height = 28; $b }
    $bCore = & $mk (T 'core'); $bAll = & $mk (T 'all'); $bNone = & $mk (T 'none'); $bUpd = & $mk (T 'upd')
    $bGo = & $mk (T 'install'); $bGo.Font = New-Object System.Drawing.Font('Segoe UI', 9, [System.Drawing.FontStyle]::Bold)
    $bCancel = & $mk (T 'cancel')
    $sum = New-Object System.Windows.Forms.Label; $sum.AutoSize = $true; $sum.Margin = New-Object System.Windows.Forms.Padding(8, 8, 4, 0)
    foreach ($c in @($tlab, $tcmb, $tprof, $bCore, $bAll, $bNone, $bUpd, $bGo, $bCancel, $sum)) { $bar.Controls.Add($c) }

    $f.Controls.Add($tree); $f.Controls.Add($info); $f.Controls.Add($bar)
    $tree.BringToFront()

    $script:busy = $false
    $updSum = {
        $n = 0; $mb = 0
        foreach ($cn in $tree.Nodes) { foreach ($pn in $cn.Nodes) { if ($pn.Checked) { $n++; $mb += [int](Get-Key $PkgById[$pn.Name] 'sizeMB' 0) } } }
        $sum.Text = [string]::Format((T 'total'), $n, $mb)
    }
    $build = {
        $tenv = Get-SetupTargetEnv $TargetIds[$tcmb.SelectedIndex]
        $keep = @{}
        foreach ($cn in $tree.Nodes) { foreach ($pn in $cn.Nodes) { $keep[$pn.Name] = $pn.Checked } }
        $first = ($tree.Nodes.Count -eq 0)
        $script:busy = $true
        $tree.BeginUpdate(); $tree.Nodes.Clear()
        foreach ($c in @($Cat['categories'])) {
            $cn = $tree.Nodes.Add($c['id'], $c[$Lang])
            foreach ($p in $Packages) {
                if ($p['cat'] -ne $c['id']) { continue }
                $tags = @()
                $tags += ('' + (Get-Key $p 'sizeMB' 0) + ' MB')
                if ($Installed.ContainsKey($p['id'])) { $tags += (T 'installed') }
                if ((Get-Key (Get-Key $p 'source' @{}) 'type' '') -eq 'manual') { $tags += (T 'manual') }
                $usable = Test-Usable $p $tenv
                if (-not $usable) { $tags += (Get-NoBuildText $tenv) }
                $pn = $cn.Nodes.Add($p['id'], $p['name'] + '   (' + ($tags -join ', ') + ')')
                if ($first) { $pn.Checked = $usable -and ((Get-Key $p 'tier' 2) -eq 1) -and -not $Installed.ContainsKey($p['id']) }
                else { $pn.Checked = $usable -and [bool]$keep[$p['id']] }
                if (-not $usable) { $pn.ForeColor = [System.Drawing.Color]::Gray }
            }
            $cn.Expand()
        }
        $tree.EndUpdate(); $script:busy = $false
        & $updSum
    }
    $setAll = {
        param($mode)
        $tenv = Get-SetupTargetEnv $TargetIds[$tcmb.SelectedIndex]
        $script:busy = $true
        foreach ($cn in $tree.Nodes) {
            foreach ($pn in $cn.Nodes) {
                $p = $PkgById[$pn.Name]; $ok = Test-Usable $p $tenv
                switch ($mode) {
                    'core' { $pn.Checked = $ok -and ((Get-Key $p 'tier' 2) -eq 1) }
                    'all'  { $pn.Checked = $ok }
                    'none' { $pn.Checked = $false }
                    'upd'  { $pn.Checked = $ok -and $Installed.ContainsKey($p['id']) }
                }
            }
            $cn.Checked = $false
        }
        $script:busy = $false
        & $updSum
    }
    $tree.add_AfterCheck({
        param($s, $e)
        if ($script:busy) { return }
        $script:busy = $true
        if ($e.Node.Level -eq 0) { foreach ($ch in $e.Node.Nodes) { if ($ch.ForeColor -ne [System.Drawing.Color]::Gray) { $ch.Checked = $e.Node.Checked } } }
        $script:busy = $false
        & $updSum
    })
    $tree.add_AfterSelect({
        param($s, $e)
        if ($e.Node.Level -ne 1) { $info.Text = ''; return }
        $p = $PkgById[$e.Node.Name]
        $t = (Get-Key $p 'desc' @{})[$Lang]
        $n = Get-Key $p 'note' $null
        if ($n) { $t += "`r`n" + $n[$Lang] }
        $info.Text = $t
    })
    # "Cél gép profil": load another PC's env.json; on cancel or a bad file the previous choice comes back.
    $tcmb.add_SelectedIndexChanged({
        if ($script:busyIdx) { return }
        if ($tcmb.SelectedIndex -eq 3) {
            $dlg = New-Object System.Windows.Forms.OpenFileDialog
            $dlg.Title = T 'envPick'; $dlg.Filter = 'env.json (*.json)|*.json|*.*|*.*'
            if ($script:TargetEnvPath) { try { $dlg.InitialDirectory = Split-Path -Parent $script:TargetEnvPath } catch { } }
            $ok = $false
            if ($dlg.ShowDialog() -eq 'OK') {
                try { [void](Read-KitEnvFile $dlg.FileName); $script:TargetEnvPath = $dlg.FileName; $ok = $true }
                catch { [void][System.Windows.Forms.MessageBox]::Show([string]::Format((T 'envBad'), $_.Exception.Message), (T 'title')) }
            }
            if (-not $ok) { $script:busyIdx = $true; $tcmb.SelectedIndex = $script:LastIdx; $script:busyIdx = $false; return }
        }
        $script:LastIdx = $tcmb.SelectedIndex
        & $showProf
        & $build
    })
    & $showProf
    $bCore.add_Click({ & $setAll 'core' }); $bAll.add_Click({ & $setAll 'all' })
    $bNone.add_Click({ & $setAll 'none' }); $bUpd.add_Click({ & $setAll 'upd' })
    $bGo.add_Click({ $f.DialogResult = 'OK'; $f.Close() })
    $bCancel.add_Click({ $f.DialogResult = 'Cancel'; $f.Close() })
    & $build

    if ($f.ShowDialog() -ne 'OK') { return $null }
    $sel = @()
    foreach ($cn in $tree.Nodes) { foreach ($pn in $cn.Nodes) { if ($pn.Checked) { $sel += $pn.Name } } }
    return @{ ids = $sel; target = $TargetIds[$tcmb.SelectedIndex] }
}

# ------------------------------------------------------------------ progress state
$Prog = @{ running = $true; started = (Get-Date).ToString('s'); total = 0; done = 0; current = $null; items = @{}; log = @() }
$script:LastWrite = [DateTime]::MinValue
function Save-Progress([switch]$Now) {
    if (-not $Now -and (([DateTime]::Now - $script:LastWrite).TotalMilliseconds -lt 300)) { return }
    $script:LastWrite = [DateTime]::Now
    Write-KitJson (Join-Path $StateDir 'progress.json') $Prog
}
function Say([string]$Msg, [string]$Color = 'Gray', [string]$Level = 'INFO') {
    Write-Host $Msg -ForegroundColor $Color
    $line = [string](Write-KitLog $Msg $Level)
    $Prog['log'] = @($Prog['log']) + $line
    if (@($Prog['log']).Count -gt 40) { $Prog['log'] = @($Prog['log'])[-40..-1] }
    Save-Progress -Now
}
function Set-PkgState([string]$Id, [string]$Status, [string]$Msg = '') { $Prog['items'][$Id] = @{ status = [string]$Status; msg = [string]$Msg } }

# ------------------------------------------------------------------ helpers
function Merge-Dir([string]$From, [string]$To) {
    if (-not (Test-Path $To)) { New-Item -ItemType Directory -Path $To -Force | Out-Null }
    $rc = $null
    if ($env:SystemRoot) { $rc = Join-Path $env:SystemRoot 'System32\robocopy.exe' }
    if ($rc -and (Test-Path $rc)) {
        & $rc $From $To /E /MOVE /R:1 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null
        if ($LASTEXITCODE -ge 8) { throw "File copy failed (robocopy $LASTEXITCODE)" }
        if (Test-Path $From) { Remove-Item $From -Recurse -Force -ErrorAction SilentlyContinue }
        return
    }
    foreach ($item in @(Get-ChildItem -LiteralPath $From -Force)) {
        $dst = Join-Path $To $item.Name
        if ($item.PSIsContainer) { Merge-Dir $item.FullName $dst }
        else { Copy-Item -LiteralPath $item.FullName -Destination $dst -Force }
    }
    Remove-Item -LiteralPath $From -Recurse -Force
}

function Get-FlatRoot([string]$Dir) {
    $items = @(Get-ChildItem -LiteralPath $Dir -Force)
    if ($items.Count -eq 1 -and $items[0].PSIsContainer) { return $items[0].FullName }
    return $Dir
}

function Find-InboxFile([string]$Pattern) { return (Find-KitInboxFile $Pattern) }

function Install-File([string]$Id, [string]$File, [string]$Format, $Src, [string]$PkgDir) {
    $sub = Get-Key $Src 'subdir' ''
    $dest = $PkgDir; if ($sub) { $dest = Join-Path $PkgDir $sub }
    if (-not (Test-Path $dest)) { New-Item -ItemType Directory -Path $dest -Force | Out-Null }
    $name = [IO.Path]::GetFileName($File)
    if (@('exe', 'installer', 'iso', 'msi', 'inno', 'nsis', 'msix') -contains $Format) {
        # Single files: drop older versions of the same program first.
        $stem = ($name -replace '[-_. ]v?\d[\d._a-z-]*\.(exe|msi|iso)$', '')
        foreach ($old in @(Get-ChildItem -LiteralPath $dest -Force -ErrorAction SilentlyContinue | Where-Object { -not $_.PSIsContainer -and $_.Name -ne $name -and $_.Name.StartsWith($stem) -and $_.Extension -eq [IO.Path]::GetExtension($name) })) {
            Remove-Item -LiteralPath $old.FullName -Force -ErrorAction SilentlyContinue
        }
        $target = Join-Path $dest $name
        if (Test-Path -LiteralPath $target) { Remove-Item -LiteralPath $target -Force }
        if ($File.StartsWith($DownDir)) { Move-Item -LiteralPath $File -Destination $target -Force }
        else { Copy-Item -LiteralPath $File -Destination $target -Force }
        return
    }
    $stage = Join-Path $ToolsDir ('_staging\' + $Id)
    if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
    Expand-KitArchive $File $stage
    $root = $stage
    if ((Get-Key $Src 'strip' $true) -ne $false) { $root = Get-FlatRoot $stage }
    Merge-Dir $root $dest
    if ($File.StartsWith($DownDir) -and (Test-Path -LiteralPath $File)) { Remove-Item -LiteralPath $File -Force }
    if (Test-Path $stage) { Remove-Item $stage -Recurse -Force -ErrorAction SilentlyContinue }
}

function Invoke-PostSteps($p, [string]$PkgDir) {
    $flags = @(Get-Key $p 'flags' @())
    foreach ($fl in $flags) {
        switch ($fl) {
            'vscode-data' { $exe = Find-KitExe $p['id'] @{ exe = 'Code.exe' }
                            if ($exe) { $d = Join-Path (Split-Path $exe) 'data'; if (-not (Test-Path $d)) { New-Item -ItemType Directory -Path $d | Out-Null } } }
            'portable-ini' { $exe = Find-KitExe $p['id'] $p['apps'][0]
                             if ($exe) { $f = Join-Path (Split-Path $exe) 'portable.ini'; if (-not (Test-Path $f)) { Set-Content -Path $f -Value '' } } }
            'portable-txt' { $exe = Find-KitExe $p['id'] $p['apps'][0]
                             if ($exe) { $f = Join-Path (Split-Path $exe) 'portable.txt'; if (-not (Test-Path $f)) { Set-Content -Path $f -Value '' } } }
        }
    }
}

function Initialize-SevenZip {
    if (Get-SevenZa) { return $true }
    if (-not $OS['windows']) { return $false }
    Say (T 'boot') 'Cyan'
    try {
        $zr = Join-Path $BinDir '7zr.exe'
        if (-not (Test-Path $zr)) { Invoke-KitDownload $Cat['core']['sevenZr']['url'] $zr $null }
        $ex = Resolve-KitSource $Cat['core']['sevenExtra']
        $exFile = Join-Path $BinDir $ex['file']
        Invoke-KitDownload $ex['url'] $exFile $null
        $tmp = Join-Path $BinDir 'extra'
        & $zr x $exFile ("-o" + $tmp) -y | Out-Null
        Copy-Item (Join-Path $tmp '7za.exe') (Join-Path $BinDir '7za.exe') -Force
        foreach ($dll in @('7za.dll', '7zxa.dll')) { $d = Join-Path $tmp $dll; if (Test-Path $d) { Copy-Item $d $BinDir -Force } }
        Remove-Item $tmp -Recurse -Force; Remove-Item $exFile -Force
        return $true
    } catch {
        Say ("7-Zip: " + $_.Exception.Message + " (zip files will still work)") 'Yellow' 'WARN'
        return $false
    }
}

# ------------------------------------------------------------------ main
Write-Host ''
Write-Host ('  ' + (T 'title') + '   ' + $OS['name'] + '  PS ' + $OS['ps']) -ForegroundColor Cyan
Write-Host ''
if (-not $script:TlsOk) { Write-Host (T 'tls') -ForegroundColor Yellow }

$sel = @()
if ($Ids) { $sel = @(($Ids -split '[,;\s]+') | ForEach-Object { $_.Trim() } | Where-Object { $_ }) }
elseif ($All -or $Primary) {
    $te = Get-SetupTargetEnv $Target
    foreach ($p in $Packages) { if ((Test-Usable $p $te) -and ($All -or (Get-Key $p 'tier' 2) -eq 1)) { $sel += $p['id'] } }
} elseif ($Update) {
    foreach ($k in @($Installed.Keys)) { if ($PkgById.ContainsKey($k)) { $sel += $k } }
} elseif (-not $NoGui -and $OS['windows']) {
    $r = Show-Picker
    if (-not $r) { exit 1 }
    $sel = @($r['ids']); $Target = $r['target']
    $Update = $true      # in the picker, a ticked item always means "fetch it now"
}
if ($sel.Count -eq 0) { Say (T 'noSel') 'Yellow'; exit 1 }

$legacy = Get-TargetLegacy $Target
$TEnv = Get-SetupTargetEnv $Target

# ------------------------------------------------------------------ dry run: resolve builds + rungs, no network, no writes
if ($DryRun) {
    $mir = @{}
    try { $mir = Read-KitMirrors } catch { Write-Host ('  mirrors.json: ' + $_.Exception.Message) -ForegroundColor Yellow }
    $lcTxt = '-'; if ($TEnv['legacyClass']) { $lcTxt = [string]$TEnv['legacyClass'] }
    $edTxt = '-'; if ($TEnv['edition']) { $edTxt = [string]$TEnv['edition'] }
    Write-Host ('  DRY RUN  target=' + $Target + '  os=' + $TEnv['version'] + '  arch=' + $TEnv['arch'] + '  edition=' + $edTxt + '  legacy=' + $lcTxt + '  (nothing is downloaded or written)')
    if ($Target -eq 'file') { Write-Host ('  profile: ' + $TEnv['label'] + '  (' + $script:TargetEnvPath + ')') }
    foreach ($id in $sel) {
        $p = $PkgById[$id]
        if (-not $p) { Write-Host ('? ' + $id + ' : unknown package id') -ForegroundColor Yellow; continue }
        $inst = ''; if ($Installed.ContainsKey($id)) { $inst = '  (installed)' }
        Write-Host ('> ' + $p['name'] + ' [' + $id + ']' + $inst)
        $b = Select-KitBuild $p $TEnv
        if (-not $b) { Write-Host ('    build: none -> skipped (' + (Get-NoBuildText $TEnv) + ')') -ForegroundColor DarkGray; continue }
        $inst2 = Get-Key $b 'install' @{}
        $el = 'no'; if ((Get-Key $inst2 'elevate' $false) -eq $true) { $el = 'yes' }
        $vv = Get-Key $b 'version' $null; if (-not $vv) { $vv = '-' }
        $mx = Get-Key $b 'maxOs' $null; if (-not $mx) { $mx = '*' }
        Write-Host ('    cache: ' + (Get-KitToolsRel (Get-KitCacheDir $id $b @{ n = 1 })))
        Write-Host ('    build: ' + (Get-Key $b 'id' '?') + '  arch=' + (Get-Key $b 'arch' 'any') + '  os=' + (Get-Key $b 'minOs' '*') + '..' + $mx +
                    '  kind=' + (Get-Key $b 'kind' '?') + '  version=' + $vv + '  install=' + (Get-Key $inst2 'mode' '?') + '  elevate=' + $el)
        $parts = Get-KitBuildParts $b
        foreach ($part in $parts) {
            $sub = Get-Key $part 'subdir' $null
            $subTxt = ''; if ($sub) { $subTxt = '  -> ' + $sub }
            Write-Host ('    part ' + (Get-Key $part 'n' 1) + $subTxt)
            $prim = Get-KitPrimarySource $part
            foreach ($s in @(Get-Key $part 'sources' @())) {
                $t = [string](Get-Key $s 'type' 'url')
                $st = ''
                if ($t -eq 'mirror') {
                    try { $mr = Resolve-KitMirror $s $id $b $part $mir; if ($mr['local']) { $st = '  ready: ' + $mr['path'] } else { $st = '  url: ' + $mr['url'] } }
                    catch { $st = '  (' + ($_.Exception.Message -replace '^SKIP: ', 'skip: ') + ')' }
                } elseif ($t -eq 'inbox' -or $t -eq 'manual') {
                    $fi = Find-InboxFile (Get-Key $s 'inbox' '')
                    if ($fi) { $st = '  file: ' + [IO.Path]::GetFileName($fi) } else { $st = '  (no file in inbox)' }
                }
                $mark = ' '; if ([object]::ReferenceEquals($s, $prim)) { $mark = '*' }
                Write-Host ('      ' + $mark + ' ' + (Get-Key $s 'rung' '?') + '  ' + (Get-KitSourceLabel $s) + $st)
            }
        }
    }
    Write-Host '  Setup tries: cache -> the rungs in letter order -> inbox last. * = the first network rung.'
    exit 0
}

# The target is saved for the dashboard (server.ps1 -> isLegacy). Another PC's profile is kept as state\target-env.json.
$Settings['target'] = $Target; $Settings['lang'] = $Lang
if ($Target -eq 'file') {
    if ($script:TargetEnvPath -and ($script:TargetEnvPath -ne $SavedTargetEnv)) { Copy-Item -LiteralPath $script:TargetEnvPath -Destination $SavedTargetEnv -Force; $script:TargetEnvPath = $SavedTargetEnv }
    $Settings['targetEnv'] = @{ label = [string]$TEnv['label']; version = [string]$TEnv['version']; arch = [string]$TEnv['arch']; edition = $TEnv['edition'];
                                legacyClass = $TEnv['legacyClass']; winget = $TEnv['winget']; created = [string]$TEnv['created']; saved = (Get-Date).ToString('s') }
} elseif ($Settings.ContainsKey('targetEnv')) { $Settings.Remove('targetEnv') }
Write-KitJson (Join-Path $StateDir 'settings.json') $Settings

$Prog['total'] = $sel.Count
foreach ($id in $sel) { Set-PkgState $id 'queued' }
Save-Progress -Now

[void](Initialize-SevenZip)
$DownDir = Join-Path $ToolsDir '_downloads'
if (-not (Test-Path $DownDir)) { New-Item -ItemType Directory -Path $DownDir | Out-Null }

$Mirrors = @{}
try { $Mirrors = Read-KitMirrors } catch { Say ('    mirrors.json: ' + $_.Exception.Message) 'Yellow' 'WARN' }
$ResPath = Join-Path $StateDir 'results.json'
try { $Results = Read-KitResults $ResPath } catch {
    # Not ours (unknown format/version): keep it aside, never overwrite it.
    $bk = $ResPath + '.unknown-' + (Get-Date -Format 'yyyyMMdd-HHmmss')
    Say ('    results.json: ' + $_.Exception.Message + ' -> ' + [IO.Path]::GetFileName($bk)) 'Yellow' 'WARN'
    try { Move-Item -LiteralPath $ResPath -Destination $bk -Force } catch { }
    $Results = New-KitResults
}
$Results['run'] = @{ started = $Prog['started']; target = $Target; ids = [string[]]@($sel | ForEach-Object { [string]$_ }); runInstallers = [bool]$RunInstallers }
$ProgStatus = @{ 'ok' = 'ok'; 'partial' = 'partial'; 'needs-manual' = 'manual'; 'failed' = 'error'; 'skipped' = 'skipped' }

function Set-PkgResult([string]$Id, $Item) {
    $st = [string]$Item['status']
    $msg = ''
    if ($st -eq 'ok') { $msg = [string]$Item['rung'] + ' ' + [string]$Item['source'] + ' (' + [string]$Item['transport'] + ')' }
    else { $msg = Format-KitAttempts $Item['attempts']; if ($Item['error']) { $msg = [string]$Item['error'] } }
    $ps = $ProgStatus[$st]; if (-not $ps) { $ps = 'error' }
    $Prog['items'][$Id] = @{ status = $ps; msg = $msg; result = $st; rung = $Item['rung']; source = $Item['source']; transport = $Item['transport']; next = $Item['next'] }
    $Results['items'][$Id] = $Item
    Write-KitResults $Results $ResPath
}

$okN = 0; $errN = 0; $manN = 0; $FailList = @()
$InstallerKinds = @('installer', 'msi', 'inno', 'nsis')
foreach ($id in $sel) {
    $p = $PkgById[$id]
    if (-not $p) { Say "? $id" 'Yellow' 'WARN'; $Prog['done']++; continue }
    $name = $p['name']
    $Prog['current'] = @{ id = $id; name = $name; phase = 'resolve'; bytes = 0; size = 0 }
    Set-PkgState $id 'working'
    $bld = Select-KitBuild $p $TEnv
    if (-not $bld) {
        $nb = Get-NoBuildText $TEnv; Say ("  - $name : " + (T 'skipped') + ' (' + $nb + ')') 'DarkGray'
        $it = @{ id = $id; name = [string]$name; status = 'skipped'; date = (Get-Date).ToString('s'); error = $nb; attempts = @(); next = $null }
        Set-PkgResult $id $it; $Prog['items'][$id]['msg'] = $nb
        $Prog['done']++; continue
    }

    $refresh = (@(Get-Key $p 'flags' @()) -contains 'refresh')
    if ($Installed.ContainsKey($id) -and -not $Update -and -not $refresh) {
        Say ("  = $name : " + (T 'installed')) 'DarkGray'; Set-PkgState $id 'ok' (T 'installed'); $Prog['done']++; $okN++; continue
    }

    $useLegacy = ([string](Get-Key $bld 'id' '') -eq 'legacy')
    $fmt = [string](Get-Key $bld 'kind' $p['format'])
    $partList = (Get-KitBuildParts $bld)
    $pkgDir = Join-Path $ToolsDir $id
    # SK-4 clean replace: every part goes into a fresh folder; only a complete package replaces tools\<id> (old files go).
    $newDir = Join-Path $ToolsDir ('_staging\' + $id + '.new')
    if (Test-Path -LiteralPath $newDir) { Remove-Item -LiteralPath $newDir -Recurse -Force }
    New-Item -ItemType Directory -Path $newDir -Force | Out-Null
    $versions = @(); $hashes = @(); $pres = @(); $stage = ''; $errText = ''; $placed = @(); $inst = $null
    Say ("> $name") 'White'
    $sayCb = { param($m) Say ('    ' + $m) 'DarkGray' }
    $cb = {
        param($d, $t)
        $Prog['current']['phase'] = 'download'; $Prog['current']['bytes'] = $d; $Prog['current']['size'] = $t
        $pct = 0; if ($t -gt 0) { $pct = [int](100 * $d / $t) }
        Write-Progress -Activity $name -Status ('{0:N1} / {1:N1} MB' -f ($d / 1MB), ($t / 1MB)) -PercentComplete ([Math]::Max(0, [Math]::Min(100, $pct)))
        Save-Progress
    }
    foreach ($part in $partList) {
        $Prog['current']['phase'] = 'resolve'; Save-Progress -Now
        $pr = Get-KitPackagePart $id $bld $part $DownDir @{ mirrors = $Mirrors; onProgress = $cb; say = $sayCb; partCount = $partList.Count }
        Write-Progress -Activity $name -Completed
        foreach ($a in @($pr['attempts'])) {
            if ($a -and -not $a['ok'] -and -not $a['skipped']) { Say ('    x ' + $a['rung'] + ' ' + $a['source'] + ' [' + $a['transport'] + ']: ' + $a['reason']) 'DarkYellow' 'WARN' }
        }
        if ($pr['status'] -eq 'ok') {
            Say ('    ok ' + $pr['rung'] + ' ' + $pr['source'] + ' [' + $pr['transport'] + ']') 'DarkGray'
            try {
                $file = [string]$pr['file']
                $fname = [IO.Path]::GetFileName($file)
                try { $hashes += (Get-KitHash $file) } catch { }
                $Prog['current']['phase'] = 'extract'; Save-Progress -Now
                Say ("    " + (T 'extracting') + '...') 'DarkGray'
                Install-File $id $file $fmt $part $newDir
                $versions += $fname
                $sub = Get-Key $part 'subdir' ''; $dest = $pkgDir; if ($sub) { $dest = Join-Path $pkgDir $sub }
                $placed += (Join-Path $dest $fname)     # where it lands after the replace below
            } catch {
                $stage = 'extract'; $errText = $_.Exception.Message
                $pr['status'] = 'failed'
                $pr['attempts'] = @($pr['attempts']) + (New-KitAttempt 'install' 'extract / place' '' $errText $false)
            }
        }
        $pres += ,$pr
    }
    $status = Get-KitResultStatus $pres

    if ($status -eq 'ok') {
        try {
            $rep = Update-KitPackageDir $id $newDir $p $pkgDir
            $first = $null; foreach ($x in $pres) { if ($x -and $x['status'] -eq 'ok' -and -not $first) { $first = $x } }
            $inf = @{ sha256 = $hashes }; if ($first) { $inf['rung'] = $first['rung']; $inf['source'] = $first['source']; $inf['transport'] = $first['transport'] }
            [void](Add-KitFilesEntry $id $bld $rep $inf)
            if (@($rep['removed']).Count -gt 0) { Say ('    clean replace: ' + @($rep['removed']).Count + ' old file(s) removed, ' + @($rep['kept']).Count + ' user file(s) kept') 'DarkGray' }
        } catch {
            $status = 'failed'; $stage = 'extract'; $errText = 'replace: ' + $_.Exception.Message
        }
    }
    if (Test-Path -LiteralPath $newDir) { Remove-Item -LiteralPath $newDir -Recurse -Force -ErrorAction SilentlyContinue }

    if ($status -eq 'ok') {
        Invoke-PostSteps $p $pkgDir
        $Installed[$id] = @{ date = (Get-Date).ToString('s'); files = ($versions -join ', '); legacy = [bool]$useLegacy; sha256 = [string]($hashes -join ',') }
        try { Update-KitHashes $id } catch { }
        Write-KitJson (Join-Path $StateDir 'installed.json') $Installed
        # TP-Q03 A: the kit runs real installers itself, only when asked (-RunInstallers) and confirmed per package.
        if (($InstallerKinds -contains $fmt) -and $placed.Count -gt 0) {
            if ($RunInstallers) {
                $go = [bool]$Yes
                if (-not $go) { try { $ans = Read-Host ('    ' + (T 'askInstall')); $go = ($ans -match '^(i|y|igen|yes)') } catch { $go = $false } }
                if ($go) {
                    # SK-4: optional restore point before the first change to this PC in this run (only when asked)
                    if ($RestorePoint) {
                        $rpr = Invoke-KitSessionRestorePoint 'ServiceKit Setup' ([bool]$RestoreAllow)
                        if ($rpr['created']) { Say ('    ' + (T 'rpOk')) 'DarkGray' } else { Say ('    ' + (T 'rpNo') + ' ' + $rpr['reason']) 'Yellow' 'WARN' }
                    }
                    $inst = Invoke-KitInstaller $id $bld $placed[0] @{ interactive = (Test-KitInteractive); say = $sayCb }
                    foreach ($a in @($inst['attempts'])) { if ($a -and -not $a['skipped']) { Say ('    x install ' + $a['rung'] + ' ' + $a['source'] + ': ' + $a['reason']) 'DarkYellow' 'WARN' } }
                    if ($inst['status'] -ne 'ok') { $status = $inst['status']; $stage = 'install'; $errText = 'install: ' + (Format-KitAttempts $inst['attempts']) }
                    else { Say ('    install ok, rung ' + $inst['rung'] + ', exit ' + $inst['code']) 'DarkGray' }
                } else { Say ('    ' + (T 'instSkip')) 'DarkGray' }
            }
        }
    }

    $item = New-KitResultItem $p $bld $status $pres $inst $stage $errText
    Set-PkgResult $id $item
    switch ($status) {
        'ok'           { Say ("    " + (T 'done')) 'Green'; $okN++ }
        'needs-manual' { Say ("    " + (T 'manual') + ': ' + $p['page']) 'Yellow'; $manN++; $FailList += ,$item }
        default        { Say ("    " + (T 'failed') + ' (' + $status + '): ' + (Format-KitAttempts $item['attempts'])) 'Red' 'ERROR'; $errN++; $FailList += ,$item }
    }
    $Prog['done']++
    Save-Progress -Now
}

$staging = Join-Path $ToolsDir '_staging'
if (Test-Path $staging) { Remove-Item $staging -Recurse -Force -ErrorAction SilentlyContinue }

$Prog['running'] = $false; $Prog['current'] = $null; $Prog['finished'] = (Get-Date).ToString('s')
$Results['run']['finished'] = $Prog['finished']
Write-KitResults $Results $ResPath

# Offline copy of the catalog, install state and results for the dashboard's file:// mode.
try {
    $js = 'window.KIT_CATALOG = ' + (Read-KitText (Join-Path $CoreDir 'catalog.json')) + ";`n" +
          'window.KIT_INSTALLED = ' + (ConvertTo-KitJson $Installed) + ";`n" +
          'window.KIT_RESULTS = ' + (ConvertTo-KitJson $Results) + ";`n"
    Write-KitText (Join-Path $KitRoot 'launcher\data\catalog.js') $js
} catch { }

Write-Host ''
Say ([string]::Format((T 'summary'), $okN, $errN, $manN)) 'Cyan'

# End screen: every package that did not make it, every attempt's reason, and the manual next step (HU, then EN).
if ($FailList.Count -gt 0) {
    $StLabel = @{ 'failed' = @('hiba', 'failed'); 'needs-manual' = @('kézi letöltés kell', 'needs a manual download'); 'partial' = @('részleges', 'partial') }
    Write-Host ''
    Write-Host '  Nem sikerült / kézi teendő kell:' -ForegroundColor Yellow
    Write-Host '  Not done / manual step needed:' -ForegroundColor DarkYellow
    foreach ($it in $FailList) {
        $lb = $StLabel[[string]$it['status']]; if (-not $lb) { $lb = @([string]$it['status'], [string]$it['status']) }
        Write-Host ''
        Write-Host ('   - ' + $it['name'] + ' [' + $it['id'] + ']  ' + $lb[0] + ' / ' + $lb[1]) -ForegroundColor White
        foreach ($a in @($it['attempts'])) {
            if ($null -eq $a -or $a['ok'] -or $a['skipped']) { continue }
            $tr = ''; if ($a['transport']) { $tr = ' [' + $a['transport'] + ']' }
            Write-Host ('       ' + $a['rung'] + ' ' + $a['source'] + $tr + ': ' + $a['reason']) -ForegroundColor DarkGray
        }
        if ($it['install']) {
            foreach ($a in @($it['install']['attempts'])) {
                if ($null -eq $a -or $a['skipped']) { continue }
                Write-Host ('       install ' + $a['rung'] + ' ' + $a['source'] + ': ' + $a['reason']) -ForegroundColor DarkGray
            }
        }
        if ($it['next']) {
            Write-Host ('       Teendő: ' + $it['next']['hu']) -ForegroundColor Yellow
            Write-Host ('       Next:   ' + $it['next']['en']) -ForegroundColor DarkYellow
        }
    }
    Write-Host ''
    Write-Host ('  Inbox: ' + $InboxDir) -ForegroundColor Yellow
    $pages = @(); foreach ($it in $FailList) { if ($it['page'] -and -not ($pages -contains $it['page'])) { $pages += $it['page'] } }
    if ($pages.Count -gt 0 -and -not $NoGui -and $OS['windows']) {
        $a = Read-Host (T 'openPages')
        if ($a -match '^(i|y|igen|yes)') { foreach ($pg in $pages) { Start-Process $pg; Start-Sleep -Milliseconds 400 } }
    }
}
Save-Progress -Now

if (-not $NoLaunch -and -not $NoGui -and $OS['windows']) {
    Write-Host (T 'startDash') -ForegroundColor Cyan
    Start-Process -FilePath (Join-Path $KitRoot 'START.cmd') -WorkingDirectory $KitRoot
    Start-Sleep -Seconds 2
}
