# SK-4 Reversible install, uninstall and data deletion: journal, before/after snapshot diff, clean replace,
# uninstall levels 1/2/3, dry run, confirmation, client reports, restore point (mocked).
#   powershell -NoProfile -ExecutionPolicy Bypass -File ServiceKit\core\test\test-sk4.ps1
# Prints PASS/FAIL lines, exits 1 on any failure. THROWAWAY ONLY: kits and fake system folders under
# %TEMP%\VRG-kittest-sk4-*, the fake Uninstall / Run / software / PATH keys under HKCU:\Software\VRG-KitTest (deleted at
# the end, also on failure). No real program is installed, no HKLM write, no real restore point, no network.
param([switch]$Inner, [string]$Base = '')

$ErrorActionPreference = 'Stop'
$TestDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$SrcCore = Split-Path -Parent $TestDir
$script:Pass = 0; $script:Fail = 0
$Tag = ''; if ($Inner) { $Tag = '[PS' + $PSVersionTable.PSVersion.Major + '] ' }
$TestReg = 'HKCU:\Software\VRG-KitTest'

function Check([string]$Name, $Ok, [string]$Info = '') {
    if ($Ok) { Write-Host ($Tag + 'PASS ' + $Name); $script:Pass++ }
    else { Write-Host ($Tag + 'FAIL ' + $Name + '  ' + $Info); $script:Fail++ }
}
function Write-Utf8([string]$Path, [string]$Text) {
    $d = Split-Path -Parent $Path; if (-not (Test-Path $d)) { New-Item -ItemType Directory -Path $d -Force | Out-Null }
    [IO.File]::WriteAllText($Path, $Text, (New-Object Text.UTF8Encoding($false)))
}
function New-TempKit([string]$Name) {
    $k = Join-Path $env:TEMP ('VRG-kittest-sk4-' + $Name + '-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
    New-Item -ItemType Directory -Path (Join-Path $k 'core') -Force | Out-Null
    foreach ($f in @('kit.ps1', 'env.ps1', 'journal.ps1', 'setup.ps1', 'uninstall.ps1', 'mirrors.json')) { Copy-Item (Join-Path $SrcCore $f) (Join-Path $k 'core') }
    return $k
}
# Throwaway "system": folders + the HKCU test key, injected as the snapshot roots.
function New-FakeSystem([string]$Root, [string]$Reg) {
    foreach ($d in @('pf', 'appdata', 'localappdata', 'start', 'desktop')) { New-Item -ItemType Directory -Path (Join-Path $Root $d) -Force | Out-Null }
    Write-Utf8 (Join-Path $Root 'pf\Existing\keep.txt') 'already there'
    Write-Utf8 (Join-Path $Root 'appdata\OtherVendor\x.ini') 'other'
    foreach ($k in @('Uninstall', 'Uninstall\Existing', 'Run', 'Software', 'Software\OtherVendor', 'EnvM', 'EnvU', 'SR')) { New-Item -Path ($Reg + '\' + $k) -Force | Out-Null }
    New-ItemProperty -LiteralPath ($Reg + '\Uninstall\Existing') -Name 'DisplayName' -Value 'Existing' -PropertyType String -Force | Out-Null
    New-ItemProperty -LiteralPath ($Reg + '\EnvU') -Name 'Path' -Value 'C:\Existing\bin' -PropertyType ExpandString -Force | Out-Null
    New-ItemProperty -LiteralPath ($Reg + '\EnvM') -Name 'Path' -Value 'C:\Windows\System32' -PropertyType ExpandString -Force | Out-Null
    return @{
        uninstall = @($Reg + '\Uninstall'); run = @($Reg + '\Run'); software = @($Reg + '\Software')
        pathMachine = @{ key = ($Reg + '\EnvM'); name = 'Path' }; pathUser = @{ key = ($Reg + '\EnvU'); name = 'Path' }
        services = $false; tasks = $false
        dirs = @(
            @{ id = 'programFiles'; path = (Join-Path $Root 'pf'); cat = 'program'; depth = 2; exclude = @() },
            @{ id = 'appData'; path = (Join-Path $Root 'appdata'); cat = 'data'; depth = 2; exclude = @() },
            @{ id = 'localAppData'; path = (Join-Path $Root 'localappdata'); cat = 'data'; depth = 2; exclude = @('Temp') },
            @{ id = 'startMenuUser'; path = (Join-Path $Root 'start'); cat = 'shortcut'; depth = 2; exclude = @() },
            @{ id = 'userDesktop'; path = (Join-Path $Root 'desktop'); cat = 'shortcut'; depth = 1; exclude = @() })
    }
}
function Get-StepKinds($Plan) { return ((@($Plan['steps']) | ForEach-Object { 'L' + $_['level'] + ':' + $_['kind'] }) -join ',') }
function Find-Step($Plan, [string]$Kind, [string]$Pattern) {
    foreach ($s in @($Plan['steps'])) { if ($s -and [string]$s['kind'] -eq $Kind -and ([string](Get-Key $s 'path' (Get-Key $s 'key' (Get-Key $s 'base' ''))) -match $Pattern)) { return $s } }
    return $null
}

# ================================================================ PS 2.0 subset (own process, own subkey)
if ($Inner) {
    $Reg = $TestReg + '\ps2'
    try {
        $KitP = New-TempKit 'ps2'
        $CoreDir = Join-Path $KitP 'core'
        . (Join-Path $CoreDir 'kit.ps1')
        $ErrorActionPreference = 'Stop'
        $sys = Join-Path $KitP 'sys'
        $KitSnapshotRoots = New-FakeSystem $sys $Reg
        $b = Get-KitSnapshot
        New-Item -ItemType Directory -Path (Join-Path $sys 'pf\NewVendor\App') -Force | Out-Null
        Write-Utf8 (Join-Path $sys 'appdata\NewVendor\a.ini') 'a'
        New-Item -Path ($Reg + '\Uninstall\NewApp') -Force | Out-Null
        New-ItemProperty -LiteralPath ($Reg + '\Uninstall\NewApp') -Name 'DisplayName' -Value 'New App' -PropertyType String -Force | Out-Null
        $d = Compare-KitSnapshot $b (Get-KitSnapshot)
        Check 'snapshot + diff on PS 2.0: 1 Uninstall key, 2 top-most folders' ((@($d['uninstallKeys']).Count -eq 1) -and (@($d['dirs']).Count -eq 2) -and ($d['uninstallKeys'][0]['DisplayName'] -eq 'New App')) ((Get-KitDiffCount $d).ToString())
        $dir = Join-Path $ToolsDir 'fx2'
        Write-Utf8 (Join-Path $dir 'a.exe') 'x'; Write-Utf8 (Join-Path $dir 'sub\b.dll') 'y'
        $m = Get-KitFileManifest $dir
        Check 'file manifest on PS 2.0' ((@($m) -join ',') -eq 'a.exe,sub\b.dll') (@($m) -join ',')
        $jw = Join-Path $KitP 'w.json'
        Write-KitJsonStrict $jw @{ format = 'x'; list = (Get-KitFileManifest $dir); at = (Get-KitNow); e = (New-KitDiff) }
        Check 'PS 2.0: wrapped arrays / strings are written (Repair-KitJsonTree)' ((Read-KitText $jw) -match '"list":\["a.exe","sub\\\\b.dll"\]')
        $jsOk = $true; try { [void](ConvertFrom-KitJson '{"a":1}') } catch { $jsOk = $false; $jsWhy = $_.Exception.Message }
        if (-not $jsOk) { throw ('NOJSON ' + $jsWhy) }
        [void](Add-KitFilesEntry 'fx2' @{ id = 'main'; version = '1' } @{ dir = $dir; files = $m; kept = @(); removed = @() } @{})
        $plan = Get-KitUninstallPlan 'fx2' 1
        $threw = $false; try { [void](Invoke-KitUninstallPlan $plan) } catch { $threw = ($_.Exception.Message -match 'confirm-required') }
        Check 'PS 2.0: a plan without -Confirm is refused' ($threw -and (Test-Path (Join-Path $dir 'a.exe')))
        $r = Invoke-KitUninstallPlan $plan -Confirm
        Check 'PS 2.0: level 1 removes the manifest files' ($r['ok'] -and -not (Test-Path $dir)) (@($r['failed']).Count.ToString() + ' failed')
        Check 'PS 2.0: journal round-trips {format: vrg-kit-journal, version: 1}' ((Read-KitJournal)['format'] -eq 'vrg-kit-journal')
    } catch {
        # A broken powershell.exe.config (a section CLR 2 does not know) stops JavaScriptSerializer.DeserializeObject
        # under PS 2.0 on some PCs; then the read-back checks are skipped, not failed (an environment problem).
        if ($_.Exception.Message -match '^NOJSON ') { Write-Host ($Tag + 'SKIP journal read-back checks (' + $_.Exception.Message.Substring(7) + ')') }
        else { Check 'PS 2.0 run without an exception' $false ($_.Exception.Message + ' @ ' + $_.InvocationInfo.PositionMessage) }
    } finally {
        if (Test-Path $Reg) { Remove-Item -LiteralPath $Reg -Recurse -Force -ErrorAction SilentlyContinue }
        if ($KitP -and ($KitP -like (Join-Path $env:TEMP 'VRG-kittest-*'))) { Remove-Item -LiteralPath $KitP -Recurse -Force -ErrorAction SilentlyContinue }
    }
    Write-Host ($Tag + 'SK-4 inner: ' + $script:Pass + ' passed, ' + $script:Fail + ' failed')
    if ($script:Fail -gt 0) { exit 1 }
    exit 0
}

# ================================================================ main run
$Kits = @()
$PsExe = [System.Diagnostics.Process]::GetCurrentProcess().MainModule.FileName
if (Test-Path $TestReg) { Remove-Item -LiteralPath $TestReg -Recurse -Force }
$envKeys = @('VRGK4_APPDATA', 'VRG_KIT_RETRY_DELAYS', 'VRG_KIT_CURL_RETRY', 'VRG_KIT_NOBITS')
try {
    $Kit = New-TempKit 'main'; $Kits += $Kit
    $CoreDir = Join-Path $Kit 'core'
    $Sys = Join-Path $Kit 'sys'
    $env:VRGK4_APPDATA = Join-Path $Sys 'appdata'
    $cat = '{"format":"vrg-kit-catalog","version":2,"release":"2.0.0-sk4","categories":[{"id":"diag","icon":"pulse","hu":"Diagnosztika","en":"Diagnostics"}],"core":{},"packages":[' +
        '{"id":"fxport","cat":"diag","tier":2,"name":"Fixture portable","sizeMB":1,"page":"https://x.invalid/p","source":{"type":"url","url":"https://x.invalid/a.zip"},"format":"zip","win7":"ok","flags":["portable-ini"],' +
        '"desc":{"hu":"teszt","en":"test"},"apps":[{"id":"fxport-app","name":"App","exe":"app.exe","desc":{"hu":"t","en":"t"}}],' +
        '"builds":[{"id":"main","version":"__FXVER__","arch":"any","minOs":"6.1.7601","maxOs":null,"kind":"zip","sha256":null,"sources":[{"rung":"D","type":"inbox","inbox":"^fxport-\\d\\.\\d\\.zip$"}],"install":{"mode":"portable"}}]},' +
        '{"id":"fxport2","cat":"diag","tier":2,"name":"Fixture portable 2","sizeMB":1,"page":"https://x.invalid/p2","source":{"type":"url","url":"https://x.invalid/b.zip"},"format":"zip","win7":"ok",' +
        '"desc":{"hu":"teszt","en":"test"},"apps":[{"id":"fxport2-app","name":"App2","exe":"app2.exe","desc":{"hu":"t","en":"t"}}],' +
        '"builds":[{"id":"main","version":"1.0","arch":"any","minOs":"6.1.7601","maxOs":null,"kind":"zip","sha256":null,"sources":[{"rung":"D","type":"inbox","inbox":"^fxtwo-\\d\\.\\d\\.zip$"}],"install":{"mode":"portable"}}]},' +
        '{"id":"fxinst","cat":"diag","tier":2,"name":"Fixture installer","sizeMB":1,"page":"https://x.invalid/i","source":{"type":"url","url":"https://x.invalid/s.exe"},"format":"installer","win7":"ok",' +
        '"desc":{"hu":"teszt","en":"test"},"apps":[],' +
        '"builds":[{"id":"main","version":"1.0","arch":"any","minOs":"6.1.7601","maxOs":null,"kind":"nsis","sha256":null,"sources":[{"rung":"D","type":"inbox","inbox":"^fxinst-setup\\.exe$"}],' +
        '"install":{"mode":"machine","elevate":false},"uninstall":{"userData":["%VRGK4_APPDATA%\\FakeVendorCat","HKCU\\Software\\VRG-KitTest\\Software\\FakeVendorCat"]}}]}' +
        ']}'
    Write-Utf8 (Join-Path $CoreDir 'catalog.json') $cat.Replace('__FXVER__', '1.0')
    New-Item -ItemType Directory -Path (Join-Path $Kit 'launcher\data') -Force | Out-Null
    . (Join-Path $CoreDir 'kit.ps1')
    $ErrorActionPreference = 'Stop'
    $KitSnapshotRoots = New-FakeSystem $Sys $TestReg
    $KitUninstallWaitSec = 10

    # ---- 1. formats + guards
    $jp = Join-Path $Kit 'other-journal.json'
    Write-Utf8 $jp '{"format":"not-a-journal","version":1,"entries":[]}'
    $threw = $false; try { [void](Read-KitJournal $jp) } catch { $threw = $true }
    Check 'Read-KitJournal refuses an unknown format' $threw
    Write-Utf8 $jp '{"format":"vrg-kit-journal","version":2,"entries":[]}'
    $threw = $false; try { [void](Read-KitJournal $jp) } catch { $threw = $true }
    Check 'Read-KitJournal refuses an unknown version' $threw
    $nj = Read-KitJournal (Join-Path $Kit 'none.json')
    Check 'a missing journal starts as {format: vrg-kit-journal, version: 1}' (($nj['format'] -eq 'vrg-kit-journal') -and ($nj['version'] -eq 1) -and (@($nj['entries']).Count -eq 0))
    $g = @(); foreach ($p in @('C:\', $env:SystemRoot, $env:ProgramFiles, $env:USERPROFILE, $ToolsDir, $KitRoot, (Join-Path $Sys 'pf'), (Join-Path $ToolsDir '..'), 'relative\path', (Join-Path $ToolsDir '*'))) { if (-not (Test-KitDeletePath $p)) { $g += $p } }
    Check 'delete guard refuses roots, system, profile, the kit folders, snapshot roots, .., wildcards, relative' ($g.Count -eq 0) ($g -join ' | ')
    $g = @(); foreach ($p in @((Join-Path $env:USERPROFILE 'Documents'), (Join-Path $env:USERPROFILE 'Downloads'), [Environment]::GetFolderPath('MyPictures'), (Join-Path $env:USERPROFILE '.ssh'))) { if (-not (Test-KitDeletePath $p)) { $g += $p } }
    Check 'delete guard refuses the user''s own folders (Documents, Downloads, Pictures, .ssh)' ($g.Count -eq 0) ($g -join ' | ')
    Check 'delete guard allows a folder below tools\ and below a snapshot root' ((-not (Test-KitDeletePath (Join-Path $ToolsDir 'x'))) -and (-not (Test-KitDeletePath (Join-Path $Sys 'pf\Vendor'))))
    $g = @(); foreach ($p in @('HKCU:\Software', 'HKCU\Software\Microsoft\Foo', 'HKLM:\SOFTWARE\Foo', ($TestReg + '\Uninstall'), 'HKCU:\Software\Classes\x', 'HKCU:\')) { if (-not (Test-KitDeleteReg $p)) { $g += $p } }
    Check 'registry guard refuses HKCU\Software itself, Microsoft, Classes, HKLM outside the roots, a root itself' ($g.Count -eq 0) ($g -join ' | ')
    Check 'registry guard allows a vendor key and a key below a snapshot root' ((-not (Test-KitDeleteReg 'HKCU\Software\SomeVendor')) -and (-not (Test-KitDeleteReg ($TestReg + '\Uninstall\X'))))
    $sp = Split-KitCommandLine ('"' + $PsExe + '" -File "C:\a b\u.ps1"')
    $sp2 = Split-KitCommandLine ($env:SystemRoot + '\System32\cmd.exe /c echo')
    Check 'Split-KitCommandLine: quoted exe, unquoted exe with arguments' (($sp['exe'] -eq $PsExe) -and ($sp['args'] -eq '-File "C:\a b\u.ps1"') -and ($sp2['exe'] -match 'cmd\.exe$') -and ($sp2['args'] -eq '/c echo'))

    # ---- 2. portable packages through Setup (clean replace + manifest)
    function New-Zip([string]$Dest, $Files) {
        $src = Join-Path $Kit ('zipsrc-' + [guid]::NewGuid().ToString('N').Substring(0, 6))
        foreach ($k in @($Files.Keys)) { Write-Utf8 (Join-Path $src $k) $Files[$k] }
        Add-Type -AssemblyName System.IO.Compression.FileSystem
        if (Test-Path $Dest) { Remove-Item $Dest -Force }
        [IO.Compression.ZipFile]::CreateFromDirectory($src, $Dest)
        Remove-Item $src -Recurse -Force
    }
    New-Zip (Join-Path $InboxDir 'fxport-1.0.zip') @{ 'app.exe' = 'MZ v1'; 'readme.txt' = 'v1 readme'; 'lib\old.dll' = 'old' }
    New-Zip (Join-Path $InboxDir 'fxtwo-1.0.zip') @{ 'app2.exe' = 'MZ two'; 'data\two.dat' = 'two' }
    $env:VRG_KIT_RETRY_DELAYS = '0,0,0'; $env:VRG_KIT_CURL_RETRY = '0'; $env:VRG_KIT_NOBITS = '1'
    function Invoke-Setup([string]$Ids) {
        $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
        $o = (& $PsExe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File (Join-Path $CoreDir 'setup.ps1') -NoGui -NoLaunch -Update -Ids $Ids -Target modern 2>&1 | Out-String)
        $c = $LASTEXITCODE; $ErrorActionPreference = $old
        return @{ out = $o; code = $c }
    }
    $so = Invoke-Setup 'fxport,fxport2'
    $pd = Join-Path $ToolsDir 'fxport'
    # log lines as the kit writes them (a launch names the app id): level 3 removes the package's lines only
    [void](Write-KitLog 'ACTION /api/launch {"app":"fxport-app","mode":"normal"}'); [void](Write-KitLog 'ACTION /api/launch {"app":"fxport2-app","mode":"normal"}')
    [void](Write-KitLog 'install-hook note fxport2 checked'); [void](Write-KitLog 'unrelated line')
    Check 'Setup places both portable packages' (($so['code'] -eq 0) -and (Test-Path (Join-Path $pd 'lib\old.dll')) -and (Test-Path (Join-Path $ToolsDir 'fxport2\app2.exe'))) $so['out']
    $J = Read-KitJournal
    $fe = @(Get-KitJournalEntries $J 'fxport' 'files')
    Check 'journal: files entry with the manifest (3 files, rung D), {format: vrg-kit-journal}' (($J['format'] -eq 'vrg-kit-journal') -and ($fe.Count -eq 1) -and ((@($fe[0]['files']) -join ',') -eq 'app.exe,lib\old.dll,readme.txt') -and ($fe[0]['rung'] -eq 'D')) (ConvertTo-KitJson $fe)
    Check 'portable-ini post-step file is not in the manifest (it is user config)' ((Test-Path (Join-Path $pd 'portable.ini')) -and -not ((@($fe[0]['files'])) -contains 'portable.ini'))
    Write-Utf8 (Join-Path $pd 'portable.ini') 'user=1'
    Write-Utf8 (Join-Path $pd 'mysettings.cfg') 'mine'
    Remove-Item (Join-Path $InboxDir 'fxport-1.0.zip') -Force -ErrorAction SilentlyContinue
    New-Zip (Join-Path $InboxDir 'fxport-2.0.zip') @{ 'app.exe' = 'MZ v2'; 'lib\new.dll' = 'new' }
    Write-Utf8 (Join-Path $CoreDir 'catalog.json') $cat.Replace('__FXVER__', '2.0')     # a new version: the 1.0 cache is not used
    $so = Invoke-Setup 'fxport'
    Check 'update: clean replace removes the stale files (readme.txt, lib\old.dll)' (($so['code'] -eq 0) -and -not (Test-Path (Join-Path $pd 'readme.txt')) -and -not (Test-Path (Join-Path $pd 'lib\old.dll')) -and
        (Test-Path (Join-Path $pd 'lib\new.dll')) -and ([IO.File]::ReadAllText((Join-Path $pd 'app.exe')) -eq 'MZ v2')) $so['out']
    Check 'update: keeps portable.ini (flag) and the user''s own file' (([IO.File]::ReadAllText((Join-Path $pd 'portable.ini')) -eq 'user=1') -and (Test-Path (Join-Path $pd 'mysettings.cfg')))
    $J = Read-KitJournal
    $all = @(); foreach ($e in @($J['entries'])) { if ($e['pkg'] -eq 'fxport' -and $e['kind'] -eq 'files') { $all += $e } }
    $fe = @(Get-KitJournalEntries $J 'fxport' 'files')
    Check 'update: the old files entry is superseded, the new one has the new manifest' (($all.Count -eq 2) -and $all[0]['superseded'] -and ($fe.Count -eq 1) -and ((@($fe[0]['files']) -join ',') -eq 'app.exe,lib\new.dll') -and
        ((@($fe[0]['replacedStale']) -join ',') -eq 'lib\old.dll,readme.txt')) (ConvertTo-KitJson $all)
    Check 'staging is cleaned up after the replace' (-not (Test-Path (Join-Path $ToolsDir '_staging')))

    # unit: no old manifest (placed before SK-4) -> the kit cannot tell its files from the user's: nothing old is lost
    $ud = Join-Path $ToolsDir 'fxlegacy'
    Write-Utf8 (Join-Path $ud 'old.exe') 'old'; Write-Utf8 (Join-Path $ud 'settings.xml') 'user config'; Write-Utf8 (Join-Path $ud 'portable.txt') 'keep me'; Write-Utf8 (Join-Path $ud 'Code\data\user\s.json') '{}'; Write-Utf8 (Join-Path $ud 'Code\Code.exe') 'MZ'
    $nd = Join-Path $Kit 'newlegacy'; Write-Utf8 (Join-Path $nd 'new.exe') 'new'; Write-Utf8 (Join-Path $nd 'Code\Code.exe') 'MZ2'
    $rep = Update-KitPackageDir 'fxlegacy' $nd @{ id = 'fxlegacy'; flags = @('portable-txt', 'vscode-data') }
    Check 'clean replace without an old manifest: new files in, unflagged old files (user config) kept, nothing silently deleted' ((Test-Path (Join-Path $ud 'old.exe')) -and (Test-Path (Join-Path $ud 'new.exe')) -and
        ([IO.File]::ReadAllText((Join-Path $ud 'settings.xml')) -eq 'user config') -and ([IO.File]::ReadAllText((Join-Path $ud 'portable.txt')) -eq 'keep me') -and (Test-Path (Join-Path $ud 'Code\data\user\s.json')) -and
        ([IO.File]::ReadAllText((Join-Path $ud 'Code\Code.exe')) -eq 'MZ2') -and (@($rep['removed']).Count -eq 0)) (ConvertTo-KitJson $rep)
    Remove-Item $ud -Recurse -Force

    # ---- 3. dry run, confirmation
    $cacheDir = Join-Path $ToolsDir '_cache\fxport2\1.0'; Write-Utf8 (Join-Path $cacheDir 'fxtwo-1.0.zip') 'cached'
    Write-Utf8 (Join-Path $ToolsDir '_cache\fxport\1.0\fxport-2.0.zip') 'cached'
    $before = Get-KitFileManifest $ToolsDir
    $plan = Uninstall-KitPackage -Id 'fxport2' -Level 3 -DryRun
    Check 'DryRun deletes nothing (tools\ unchanged) and lists the steps' ((((Get-KitFileManifest $ToolsDir) -join '|') -eq ($before -join '|')) -and (@($plan['steps']).Count -ge 4) -and $plan['permanent']) (Get-StepKinds $plan)
    Check 'DryRun plan is saved as {format: vrg-kit-uninstall-plan, version: 1}' ((Read-KitUninstallPlan $plan['id'])['format'] -eq 'vrg-kit-uninstall-plan')
    $threw = ''; try { [void](Uninstall-KitPackage -Id 'fxport2' -Level 1) } catch { $threw = $_.Exception.Message }
    Check 'Uninstall-KitPackage without -DryRun or -Confirm refuses' (($threw -match 'confirm-required') -and (Test-Path (Join-Path $ToolsDir 'fxport2\app2.exe'))) $threw
    $threw = ''; try { [void](Invoke-KitUninstallPlan $plan) } catch { $threw = $_.Exception.Message }
    Check 'Invoke-KitUninstallPlan without -Confirm refuses' (($threw -match 'confirm-required') -and (Test-Path (Join-Path $ToolsDir 'fxport2\app2.exe'))) $threw
    $r1 = ''; $r2 = ''; $r3 = ''
    try { [void](Test-KitUninstallRequest @{ plan = $plan['id'] }) } catch { $r1 = $_.Exception.Message }
    try { [void](Test-KitUninstallRequest @{ plan = $plan['id']; confirm = 'true' }) } catch { $r2 = $_.Exception.Message }
    try { [void](Test-KitUninstallRequest @{ plan = 'ffffffffffffffffffffffffffffffff'; confirm = $true }) } catch { $r3 = $_.Exception.Message }
    $okReq = Test-KitUninstallRequest @{ plan = $plan['id']; confirm = $true }
    Check 'API request: no confirm / confirm as text refused, unknown plan refused, plan + confirm:true accepted' (($r1 -eq 'confirm-required') -and ($r2 -eq 'confirm-required') -and ($r3 -eq 'no-plan') -and ($okReq['id'] -eq $plan['id'])) "$r1 / $r2 / $r3"
    $pf = Join-Path (Get-KitPlansDir) ($plan['id'] + '.json')
    $pdoc = ConvertFrom-KitJson (Read-KitText $pf); $pdoc['created'] = (Get-Date).AddHours(-2).ToString('s'); Write-KitJsonStrict $pf $pdoc
    $r4 = ''; try { [void](Test-KitUninstallRequest @{ plan = $plan['id']; confirm = $true }) } catch { $r4 = $_.Exception.Message }
    Check 'an old plan (over 30 min) is refused' ($r4 -eq 'plan-expired') $r4
    $pm = Get-KitUninstallPlan 'fxport2' 1; $pm['machine'] = 'another-pc'
    $r5 = ''; try { [void](Invoke-KitUninstallPlan $pm -Confirm) } catch { $r5 = $_.Exception.Message }
    Check 'a plan made on another PC is refused, nothing removed' (($r5 -match 'plan-other-machine') -and (Test-Path (Join-Path $ToolsDir 'fxport2\app2.exe'))) $r5
    $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    $o5 = (& $PsExe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File (Join-Path $CoreDir 'uninstall.ps1') -Id 'fxport2' -Level 1 -Confirm 2>&1 | Out-String); $c5 = $LASTEXITCODE
    $ErrorActionPreference = $old
    Check 'uninstall.ps1 -Id -Confirm without a console to confirm the list: exit 2, nothing removed' (($c5 -eq 2) -and (Test-Path (Join-Path $ToolsDir 'fxport2\app2.exe'))) ("exit $c5 " + $o5)
    $threw = ''; try { [void](Get-KitUninstallPlan 'fxport2' 2 -IncludeReports) } catch { $threw = $_.Exception.Message }
    Check '-IncludeReports needs level 3' ($threw -eq 'reports-need-level-3') $threw

    # client reports: two jobs, each used one of the packages
    $jd = Join-Path $DataDir 'jobs'; $rd = Join-Path $DataDir 'reports'
    foreach ($x in @(@('J-fx1-0001', 'fxport-app'), @('J-fx2-0002', 'fxport2-app'))) {
        Write-Utf8 (Join-Path $jd ($x[0] + '.json')) ('{"id":"' + $x[0] + '","status":"closed","actions":[{"type":"launch","app":"' + $x[1] + '"}]}')
        Write-Utf8 (Join-Path $rd ($x[0] + '\report.html')) '<p>client report</p>'
    }
    Write-Utf8 (Join-Path $DataDir 'jobs.csv') ("Munka azonosito;Kezdes`r`n" + '"J-fx1-0001";"x"' + "`r`n" + '"J-fx2-0002";"y"' + "`r`n")
    Write-Utf8 (Join-Path $jd 'J-fx1-open.json') '{"id":"J-fx1-open","status":"open","actions":[{"type":"launch","app":"fxport-app"}]}'
    $pj = @(Get-KitPkgJobs (Find-KitCatalogPkg 'fxport') 'fxport')
    Check 'client reports: the open (running) job is never offered for deletion' (($pj -contains 'J-fx1-0001') -and -not ($pj -contains 'J-fx1-open')) ($pj -join ',')
    Remove-Item -LiteralPath (Join-Path $jd 'J-fx1-open.json') -Force

    # ---- 4. portable: level 1 / 2 / 3 step by step (fxport), level 1 through uninstall.ps1 as the dashboard runs it
    $p1 = Uninstall-KitPackage -Id 'fxport' -Level 1 -DryRun
    Check 'level 1 plan for a portable package = the manifest files only' ((Get-StepKinds $p1) -eq 'L1:delete-files') (Get-StepKinds $p1)
    $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    $o = (& $PsExe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File (Join-Path $CoreDir 'uninstall.ps1') -PlanId $p1['id'] 2>&1 | Out-String); $c1 = $LASTEXITCODE
    Check 'uninstall.ps1 -PlanId without -Confirm: exit 2, nothing removed' (($c1 -eq 2) -and (Test-Path (Join-Path $pd 'app.exe'))) ("exit $c1 " + $o)
    $o2 = (& $PsExe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File (Join-Path $CoreDir 'uninstall.ps1') -PlanId $p1['id'] -Confirm 2>&1 | Out-String); $c2 = $LASTEXITCODE
    $ErrorActionPreference = $old
    Check 'uninstall.ps1 -PlanId -Confirm: level 1 removes app.exe + lib\new.dll, the user files stay' (($c2 -eq 0) -and -not (Test-Path (Join-Path $pd 'app.exe')) -and -not (Test-Path (Join-Path $pd 'lib')) -and
        (Test-Path (Join-Path $pd 'portable.ini')) -and (Test-Path (Join-Path $pd 'mysettings.cfg'))) $o2
    $run = Read-KitJson (Get-KitUninstallRunPath) @{}
    Check 'uninstall-run.json: {format: vrg-kit-uninstall-run}, phase done, the plan is single-use' (($run['format'] -eq 'vrg-kit-uninstall-run') -and ($run['phase'] -eq 'done') -and -not (Test-Path (Join-Path (Get-KitPlansDir) ($p1['id'] + '.json'))))
    $J = Read-KitJournal
    $fe = @(Get-KitJournalEntries $J 'fxport' 'files')[0]
    Check 'journal: files entry undone at level 1, removedPaths listed' ($fe['undone'] -and ($fe['undoneLevel'] -eq 1) -and (@($fe['removedPaths']).Count -eq 2)) (ConvertTo-KitJson $fe)
    $r = Uninstall-KitPackage -Id 'fxport' -Level 2 -Confirm
    Check 'level 2 removes the rest of the folder (user files)' ($r['ok'] -and -not (Test-Path $pd)) (ConvertTo-KitJson $r)
    $r = Uninstall-KitPackage -Id 'fxport' -Level 3 -Confirm
    $inst = Read-KitJson (Join-Path $StateDir 'installed.json') @{}
    $hs = Read-KitJson (Join-Path $StateDir 'hashes.json') @{}
    $hsLeft = @(); foreach ($k in @($hs.Keys)) { if ($hs[$k]['pkg'] -eq 'fxport') { $hsLeft += $k } }
    $res = Read-KitResults
    $logHit = @(); foreach ($lf in @(Get-ChildItem $LogsDir -Filter '*.log')) { foreach ($ln in [IO.File]::ReadAllLines($lf.FullName)) { if ($ln -match (Get-KitIdRegex 'fxport' (Find-KitCatalogPkg 'fxport'))) { $logHit += $ln } } }
    $logTwo = 0; foreach ($lf in @(Get-ChildItem $LogsDir -Filter '*.log')) { foreach ($ln in [IO.File]::ReadAllLines($lf.FullName)) { if ($ln -match (Get-KitIdRegex 'fxport2' (Find-KitCatalogPkg 'fxport2'))) { $logTwo++ } } }
    Check 'level 3 removes installed.json / hashes.json / results.json entries, cache, log lines' ($r['ok'] -and -not $inst.ContainsKey('fxport') -and ($hsLeft.Count -eq 0) -and -not $res['items'].ContainsKey('fxport') -and
        -not (Test-Path (Join-Path $ToolsDir '_cache\fxport')) -and ($logHit.Count -eq 0)) ((ConvertTo-KitJson $r) + ' log: ' + ($logHit -join ' | '))
    Check 'level 3 of fxport keeps fxport2 (log lines, installed.json): ids match whole words only' (($logTwo -gt 0) -and $inst.ContainsKey('fxport2'))
    Check 'level 3 without -IncludeReports leaves the client reports' ((Test-Path (Join-Path $rd 'J-fx1-0001\report.html')) -and (Test-Path (Join-Path $jd 'J-fx1-0001.json')) -and ((Get-Content (Join-Path $DataDir 'jobs.csv')) -match 'J-fx1-0001'))

    # fxport2: straight to level 3, reports only with -IncludeReports
    $pn = Get-KitUninstallPlan 'fxport2' 3
    $pr = Get-KitUninstallPlan 'fxport2' 3 -IncludeReports
    Check 'reports are in the plan only with -IncludeReports' ((-not (Find-Step $pn 'delete-path' 'reports')) -and (Find-Step $pr 'delete-path' 'reports\\J-fx2-0002') -and (Find-Step $pr 'csv-rows' 'jobs\.csv') -and -not (Find-Step $pr 'delete-path' 'J-fx1')) (Get-StepKinds $pr)
    $r = Invoke-KitUninstallPlan $pr -Confirm
    $inst = Read-KitJson (Join-Path $StateDir 'installed.json') @{}
    $logTwo = 0; foreach ($lf in @(Get-ChildItem $LogsDir -Filter '*.log')) { foreach ($ln in [IO.File]::ReadAllLines($lf.FullName)) { if ($ln -match (Get-KitIdRegex 'fxport2' (Find-KitCatalogPkg 'fxport2'))) { $logTwo++ } } }
    $hsLeft = @(); $hs = Read-KitJson (Join-Path $StateDir 'hashes.json') @{}; foreach ($k in @($hs.Keys)) { if ($hs[$k]['pkg'] -eq 'fxport2') { $hsLeft += $k } }
    Check 'portable level 3 leaves nothing: folder, installed.json, hashes, results, progress, cache, logs' ($r['ok'] -and -not (Test-Path (Join-Path $ToolsDir 'fxport2')) -and -not $inst.ContainsKey('fxport2') -and ($hsLeft.Count -eq 0) -and
        -not (Read-KitResults)['items'].ContainsKey('fxport2') -and -not (Read-KitJson (Join-Path $StateDir 'progress.json') @{})['items'].ContainsKey('fxport2') -and -not (Test-Path (Join-Path $ToolsDir '_cache\fxport2')) -and ($logTwo -eq 0)) (ConvertTo-KitJson $r)
    $csv = [IO.File]::ReadAllText((Join-Path $DataDir 'jobs.csv'))
    Check '-IncludeReports removed J-fx2 (report folder, job file, csv row) and kept J-fx1' ((-not (Test-Path (Join-Path $rd 'J-fx2-0002'))) -and -not (Test-Path (Join-Path $jd 'J-fx2-0002.json')) -and ($csv -notmatch 'J-fx2') -and
        ($csv -match 'J-fx1-0001') -and (Test-Path (Join-Path $rd 'J-fx1-0001\report.html'))) $csv
    $J = Read-KitJournal
    $un = @(); foreach ($e in @($J['entries'])) { if ($e['kind'] -eq 'uninstall') { $un += $e } }
    Check 'journal: every uninstall recorded (kind uninstall, permanent, removedPaths)' (($un.Count -eq 4) -and $un[3]['permanent'] -and $un[3]['includeReports'] -and (@($un[3]['removedPaths']).Count -ge 5)) ($un.Count)

    # ---- 5. installer: before/after diff, quiet uninstall, levels 1 / 2 / 3
    $instDir = Join-Path $ToolsDir 'fxinst'; Write-Utf8 (Join-Path $instDir 'fxinst-setup.exe') 'MZ fake setup'
    $inst = Read-KitJson (Join-Path $StateDir 'installed.json') @{}; $inst['fxinst'] = @{ date = 'x'; files = 'fxinst-setup.exe' }; Write-KitJson (Join-Path $StateDir 'installed.json') $inst
    Write-Utf8 (Join-Path $Sys 'appdata\FakeVendorCat\cat.ini') 'from the catalogue userData'
    New-Item -Path ($TestReg + '\Software\FakeVendorCat') -Force | Out-Null
    $base0 = Get-KitSnapshot
    $FakeInst = Join-Path $TestDir 'sk4\fake-installer.ps1'
    $FakeUn = Join-Path $TestDir 'sk4\fake-uninstall.ps1'
    $script:InstCalls = @()
    $KitInstallRunner = { param($Exe, $Arguments, $Elevate, $Rung) $script:InstCalls += $Rung; & $FakeInst -Base $Sys -RegRoot $TestReg -PsExe $PsExe -UninstSrc $FakeUn; return 0 }
    $bld = @{ id = 'main'; version = '1.0'; kind = 'nsis'; install = @{ mode = 'machine' } }
    $ir = Invoke-KitInstaller 'fxinst' $bld (Join-Path $instDir 'fxinst-setup.exe') @{ interactive = $false }
    $KitInstallRunner = $null
    $J = Read-KitJournal
    $ie = @(Get-KitJournalEntries $J 'fxinst' 'installer')
    Check 'the kit ran the (fake) installer silently and journalled it' (($ir['status'] -eq 'ok') -and ($ir['rung'] -eq 'A') -and ($ie.Count -eq 1) -and ($ie[0]['machine'] -eq (Get-KitMachineId)) -and ($ie[0]['sha256'].Length -eq 64)) (ConvertTo-KitJson $ir)
    $d = $ie[0]['diff']
    $dirs = (@($d['dirs']) | ForEach-Object { $_['root'] + ':' + $_['rel'] } | Sort-Object) -join ','
    Check 'diff detects exactly what the installer wrote (8 items)' (((Get-KitDiffCount $d) -eq 8) -and (@($d['uninstallKeys']).Count -eq 1) -and ($d['uninstallKeys'][0]['name'] -eq 'VRGFakeApp') -and
        ($d['uninstallKeys'][0]['QuietUninstallString'] -match 'uninst\.ps1') -and (@($d['runValues']).Count -eq 1) -and ((@($d['softwareKeys']) -join ',') -eq ($TestReg + '\Software\FakeVendor')) -and
        (@($d['pathAdded']['user']).Count -eq 1) -and (@($d['pathAdded']['machine']).Count -eq 0) -and ($dirs -eq 'appData:FakeVendor,localAppData:FakeVendor,programFiles:FakeVendor,startMenuUser:FakeApp.lnk')) ((Get-KitDiffCount $d).ToString() + ' ' + $dirs + ' ' + (ConvertTo-KitJson $d))
    $q1 = Get-KitUninstallPlan 'fxinst' 1
    $us = Find-Step $q1 'uninstall' 'VRGFakeApp'
    Check 'level 1 plan: quiet uninstall string first, then the recorded folders, key, Run value, PATH entry; no user data' ($us -and ($us['rungs'][0]['rung'] -eq 'quiet') -and (Find-Step $q1 'delete-path' 'pf\\FakeVendor$') -and
        (Find-Step $q1 'delete-regvalue' 'Run') -and (Find-Step $q1 'path-remove' '') -and -not (Find-Step $q1 'delete-path' 'sys\\appdata')) (Get-StepKinds $q1)
    $r = Invoke-KitUninstallPlan $q1 -Confirm
    $envU = [string](Get-ItemProperty -LiteralPath ($TestReg + '\EnvU')).Path
    Check 'level 1: the quiet uninstaller ran (real process), program + key + Run value gone, PATH entry removed' ($r['ok'] -and ($r['runs'][0]['rung'] -eq 'quiet') -and $r['runs'][0]['ok'] -and
        -not (Test-Path (Join-Path $Sys 'pf\FakeVendor')) -and -not (Test-Path ($TestReg + '\Uninstall\VRGFakeApp')) -and ($envU -eq 'C:\Existing\bin')) ((ConvertTo-KitJson $r) + ' PATH=' + $envU)
    Check 'level 1 leaves the user data (level 2 decides)' ((Test-Path (Join-Path $Sys 'appdata\FakeVendor\settings.ini')) -and (Test-Path ($TestReg + '\Software\FakeVendor')))
    $q2 = Get-KitUninstallPlan 'fxinst' 2
    Check 'level 2 plan: recorded AppData / LocalAppData / vendor key + the catalogue userData' ((Find-Step $q2 'delete-path' 'appdata\\FakeVendor$') -and (Find-Step $q2 'delete-path' 'localappdata\\FakeVendor$') -and
        (Find-Step $q2 'delete-reg' 'Software\\FakeVendor$') -and (Find-Step $q2 'delete-path' 'FakeVendorCat$') -and (Find-Step $q2 'delete-reg' 'FakeVendorCat$')) (Get-StepKinds $q2)
    $r = Invoke-KitUninstallPlan $q2 -Confirm
    $re = Compare-KitSnapshot $base0 (Get-KitSnapshot)
    Check 'level 2: re-diff against the snapshot before the install is empty' ($r['ok'] -and (Test-KitDiffEmpty $re) -and ((@($re['removed']['dirs']) -join ' ') -match 'FakeVendorCat')) ((ConvertTo-KitJson $re) + ' ' + (ConvertTo-KitJson $r))
    Check 'the untouched neighbours stay (Existing key, OtherVendor, keep.txt)' ((Test-Path ($TestReg + '\Uninstall\Existing')) -and (Test-Path ($TestReg + '\Software\OtherVendor')) -and (Test-Path (Join-Path $Sys 'pf\Existing\keep.txt')) -and (Test-Path (Join-Path $Sys 'appdata\OtherVendor\x.ini')))
    $J = Read-KitJournal
    $ie = @(Get-KitJournalEntries $J 'fxinst' 'installer')[0]
    Check 'journal: installer entry undone (level 2), removedPaths, no leftovers' ($ie['undone'] -and ($ie['undoneLevel'] -eq 2) -and (@($ie['removedPaths']).Count -ge 4) -and (@($ie['leftovers']).Count -eq 0)) (ConvertTo-KitJson $ie)
    $r = Uninstall-KitPackage -Id 'fxinst' -Level 3 -Confirm
    $inst = Read-KitJson (Join-Path $StateDir 'installed.json') @{}
    Check 'level 3: the kit''s copy of the installer and its installed.json entry go' ($r['ok'] -and -not (Test-Path $instDir) -and -not $inst.ContainsKey('fxinst')) (ConvertTo-KitJson $r)
    $sm = Get-KitJournalSummary (Read-KitJournal)
    Check 'journal summary: nothing left to uninstall for the three packages' (-not $sm.ContainsKey('fxport') -and -not $sm.ContainsKey('fxport2') -and -not $sm.ContainsKey('fxinst')) (ConvertTo-KitJson $sm)

    # failing uninstaller: the key and its folder are reported, the key is not deleted
    $script:InstCalls = @()
    $KitInstallRunner = { param($Exe, $Arguments, $Elevate, $Rung) & $FakeInst -Base $Sys -RegRoot $TestReg -PsExe $PsExe -UninstSrc $FakeUn; return 0 }
    Write-Utf8 (Join-Path $instDir 'fxinst-setup.exe') 'MZ fake setup'
    [void](Invoke-KitInstaller 'fxinst' $bld (Join-Path $instDir 'fxinst-setup.exe') @{ interactive = $false })
    $KitInstallRunner = $null
    $KitUninstallRunner = { param($Exe, $Arguments, $Elevate, $Rung) return 1603 }
    $r = Invoke-KitUninstallPlan (Get-KitUninstallPlan 'fxinst' 1) -Confirm
    $KitUninstallRunner = $null
    Check 'a failing uninstaller: reported, its Uninstall key kept, leftovers listed, entry not undone' ((-not $r['ok']) -and (Test-Path ($TestReg + '\Uninstall\VRGFakeApp')) -and (@($r['leftovers']).Count -ge 1) -and
        (@(Get-KitJournalEntries (Read-KitJournal) 'fxinst' 'installer')[-1]['undone'] -eq $false)) (ConvertTo-KitJson $r)
    $r = Invoke-KitUninstallPlan (Get-KitUninstallPlan 'fxinst' 3) -Confirm
    Check 'then the real quiet uninstaller at level 3 cleans all of it' ($r['ok'] -and (Test-KitDiffEmpty (Compare-KitSnapshot $base0 (Get-KitSnapshot)))) (ConvertTo-KitJson $r)

    # an install recorded on another PC is not touched here
    $J = Read-KitJournal
    $J['entries'] = @($J['entries']) + @(@{ id = 'other-1'; kind = 'installer'; pkg = 'fxother'; machine = 'not-this-pc'; at = '2026-01-01T00:00:00'; diff = (New-KitDiff); undoneLevel = 0 })
    Write-KitJournal $J
    $po = Get-KitUninstallPlan 'fxother' 1
    Check 'an install journalled on another PC: no steps, a note says so' ((@($po['steps']).Count -eq 0) -and ((@($po['notes']) | ForEach-Object { $_['en'] }) -join ' ') -match 'another PC')

    # a file the user saved on the Desktop while an installer ran is not a shortcut: listed, never deleted
    $dk = Join-Path $Sys 'desktop'; Write-Utf8 (Join-Path $dk 'notes.txt') 'mine'; Write-Utf8 (Join-Path $dk 'FakeDesk.lnk') 'lnk'
    $dd = New-KitDiff
    $dd['dirs'] = @(@{ root = 'userDesktop'; cat = 'shortcut'; rel = 'notes.txt'; type = 'f'; path = (Join-Path $dk 'notes.txt') }, @{ root = 'userDesktop'; cat = 'shortcut'; rel = 'FakeDesk.lnk'; type = 'f'; path = (Join-Path $dk 'FakeDesk.lnk') })
    $J = Read-KitJournal
    $J['entries'] = @($J['entries']) + @(@{ id = 'desk-1'; kind = 'installer'; pkg = 'fxdesk'; machine = (Get-KitMachineId); at = (Get-KitNow); diff = $dd; undoneLevel = 0 })
    Write-KitJournal $J
    $pk = Get-KitUninstallPlan 'fxdesk' 1
    $r = Invoke-KitUninstallPlan $pk -Confirm
    Check 'desktop: the new .lnk is deleted, the user''s notes.txt is kept (a note), not a leftover' ((-not (Test-Path (Join-Path $dk 'FakeDesk.lnk'))) -and (Test-Path (Join-Path $dk 'notes.txt')) -and $r['ok'] -and
        (((@($pk['notes']) | ForEach-Object { $_['en'] }) -join ' ') -match 'not a shortcut')) ((Get-StepKinds $pk) + ' ' + (ConvertTo-KitJson $r))
    Remove-Item -LiteralPath (Join-Path $dk 'notes.txt') -Force

    # ---- 6. restore point (mocked runner, the frequency value in the test key)
    $KitSrKey = $TestReg + '\SR'
    $script:RpCalls = @(); $script:RpFreqSeen = 'none'; $script:RpFailFirst = $false
    $KitRestoreRunner = {
        param($Action, $Arg)
        $script:RpCalls += $Action
        switch ($Action) {
            'last' { return (Get-Date).AddHours(-2) }
            'checkpoint' {
                $v = Get-KitRegValues $KitSrKey; $script:RpFreqSeen = [string](Get-Key $v $KitSrFreqName 'absent')
                if ($script:RpFailFirst) { $script:RpFailFirst = $false; throw 'System Restore is turned off' }
                return $true
            }
            default { return $true }
        }
    }
    $a = New-KitRestorePoint 'test'
    Check 'restore point, a recent one exists, no permission: nothing made, frequency untouched' ((-not $a['created']) -and ($a['reason'] -match '24 hours') -and -not $a['srFreqChanged'] -and -not (Test-KitRegValueExists $KitSrKey $KitSrFreqName) -and -not ($script:RpCalls -contains 'checkpoint')) (ConvertTo-KitJson $a)
    $b = New-KitRestorePoint 'test' -AllowChanges
    Check 'with permission: frequency 0 during the call, the absent value removed again afterwards' ($b['created'] -and $b['srFreqChanged'] -and ($script:RpFreqSeen -eq '0') -and -not (Test-KitRegValueExists $KitSrKey $KitSrFreqName)) (ConvertTo-KitJson $b)
    New-ItemProperty -LiteralPath $KitSrKey -Name $KitSrFreqName -Value 1440 -PropertyType DWord -Force | Out-Null
    $script:RpFailFirst = $true; $script:RpCalls = @()
    $c = New-KitRestorePoint 'test' -AllowChanges
    Check 'with permission, protection off: turned on (recorded), the old frequency 1440 put back' ($c['created'] -and $c['protectionEnabled'] -and ($script:RpCalls -contains 'enable') -and ([int](Get-KitRegValues $KitSrKey)[$KitSrFreqName] -eq 1440)) (ConvertTo-KitJson $c)
    $J = Read-KitJournal
    Check 'journal: every restore point attempt recorded (restorePoints)' (@($J['restorePoints']).Count -eq 3)
    $script:KitRestoreSession = $null; $script:RpCalls = @()
    [void](Invoke-KitSessionRestorePoint 's' $true); [void](Invoke-KitSessionRestorePoint 's' $true)
    Check 'session restore point: made once per session' (@($script:RpCalls | Where-Object { $_ -eq 'checkpoint' }).Count -eq 1) ($script:RpCalls -join ',')
    $n = Restore-KitSystemProtection
    Check 'Restore-KitSystemProtection turns protection off only where the kit turned it on' (($n -eq 1) -and ($script:RpCalls -contains 'disable'))
    $KitRestoreRunner = $null

    # ---- 7. dashboard + server wiring (static)
    $srv = [IO.File]::ReadAllText((Join-Path $SrcCore 'server.ps1'))
    $app = [IO.File]::ReadAllText((Join-Path $SrcCore '..\launcher\app.js'))
    Check 'server: /api/uninstall-plan and /api/uninstall (plan id + confirm checked by Test-KitUninstallRequest)' (($srv -match "'/api/uninstall-plan'") -and ($srv -match "'/api/uninstall'") -and ($srv -match 'Test-KitUninstallRequest \$Body'))
    Check 'dashboard: Eltávolítás / Uninstall dialog, levels, reports checkbox, permanent warning, confirm only after it' (($app -match 'data-act="uninstall"') -and ($app -match "un-reports") -and ($app -match 'VÉGLEGES') -and
        ($app -match 'confirm: true') -and ($app -match 'S\.un\.ack'))
} catch {
    Check 'test run without an exception' $false ($_.Exception.Message + ' @ ' + $_.InvocationInfo.PositionMessage)
} finally {
    foreach ($k in $envKeys) { Remove-Item ('Env:' + $k) -ErrorAction SilentlyContinue }
}

# ---- the PS 2.0 subset, when this PC has PowerShell 2.0
try {
    if ($PSVersionTable.PSVersion.Major -gt 2) {
        $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
        $v = (& $PsExe -Version 2 -NoProfile -NonInteractive -Command '$PSVersionTable.PSVersion.Major' 2>$null | Out-String).Trim()
        if ($LASTEXITCODE -eq 0 -and $v -eq '2') {
            $lines = @(& $PsExe -Version 2 -NoProfile -NonInteractive -ExecutionPolicy Bypass -File $MyInvocation.MyCommand.Path -Inner 2>&1)
            $code = $LASTEXITCODE
            foreach ($l in $lines) { Write-Host ([string]$l) }
            Check 'PowerShell 2.0 run of the journal / snapshot / uninstall checks' ($code -eq 0) ('exit ' + $code)
        } else { Write-Host 'SKIP PowerShell 2.0 checks (powershell -Version 2 not available)' }
        $ErrorActionPreference = $old
    }
} finally {
    if (Test-Path $TestReg) { Remove-Item -LiteralPath $TestReg -Recurse -Force -ErrorAction SilentlyContinue }
    Check 'the HKCU test key is gone' (-not (Test-Path $TestReg))
    foreach ($k in $Kits) { if ($k -and ($k -like (Join-Path $env:TEMP 'VRG-kittest-*'))) { Remove-Item -LiteralPath $k -Recurse -Force -ErrorAction SilentlyContinue } }
}

Write-Host ($Tag + 'SK-4: ' + $script:Pass + ' passed, ' + $script:Fail + ' failed')
if ($script:Fail -gt 0) { exit 1 }
exit 0
