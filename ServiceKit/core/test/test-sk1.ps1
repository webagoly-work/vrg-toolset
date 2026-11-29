# SK-1 Catalogue v2: schema, migration, reader, build selector, mirrors, Setup -DryRun.
#   powershell -NoProfile -ExecutionPolicy Bypass -File ServiceKit\core\test\test-sk1.ps1
# Prints PASS/FAIL lines, exits 1 on any failure. Works only in throwaway kits under %TEMP%\VRG-kittest-*:
# no network, no real installs, no registry writes. Re-runs itself under 'powershell -Version 2' when available.
# PS 2.0-safe on purpose (no ConvertFrom-Json, no [ordered], no $PSScriptRoot).
param([switch]$Inner, [switch]$NoJson)

$ErrorActionPreference = 'Stop'
$TestDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$SrcCore = Split-Path -Parent $TestDir
$script:Pass = 0; $script:Fail = 0
$Tag = ''; if ($Inner) { $Tag = '[PS' + $PSVersionTable.PSVersion.Major + '] ' }

function Check([string]$Name, $Ok, [string]$Info = '') {
    if ($Ok) { Write-Host ($Tag + 'PASS ' + $Name); $script:Pass++ }
    else { Write-Host ($Tag + 'FAIL ' + $Name + '  ' + $Info); $script:Fail++ }
}

function Find-Node {
    if ($env:VRG_NODE -and (Test-Path $env:VRG_NODE)) { return $env:VRG_NODE }
    foreach ($c in @('H:\VRG\Full\tools\node\node.exe', (Join-Path $SrcCore '..\..\..\tools\node\node.exe'))) { if (Test-Path $c) { return (Resolve-Path $c).Path } }
    $g = Get-Command node.exe -ErrorAction SilentlyContinue
    if ($g) { return $g.Definition }
    return $null
}

function New-TempKit([string]$Name) {
    $d = Join-Path $env:TEMP ('VRG-kittest-sk1-' + $Name + '-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
    New-Item -ItemType Directory -Path (Join-Path $d 'core') -Force | Out-Null
    foreach ($f in @('kit.ps1', 'env.ps1', 'journal.ps1', 'setup.ps1', 'mirrors.json', 'migrate-catalog.js')) { Copy-Item (Join-Path $SrcCore $f) (Join-Path $d 'core') }
    return $d
}

function Invoke-Ps([string]$Script, [string[]]$ArgList) {
    $exe = [System.Diagnostics.Process]::GetCurrentProcess().MainModule.FileName
    $a = @()
    if ($PSVersionTable.PSVersion.Major -eq 2) { $a += @('-Version', '2') }
    $a += @('-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', $Script) + $ArgList
    $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    $out = (& $exe $a 2>&1 | Out-String)
    $code = $LASTEXITCODE
    $ErrorActionPreference = $old
    return @{ out = $out; code = $code }
}

function Write-Utf8([string]$Path, [string]$Text) { [IO.File]::WriteAllText($Path, $Text, (New-Object Text.UTF8Encoding($false))) }

$Node = Find-Node
$Kits = @()

# ---- PS 2.0 without a working JSON reader (see the probe at the end): the JSON-free parts only
if ($NoJson) {
    try {
        foreach ($f in @('kit.ps1', 'setup.ps1')) {
            $errs = $null
            [void][System.Management.Automation.PSParser]::Tokenize((Get-Content -LiteralPath (Join-Path $SrcCore $f) | Out-String), [ref]$errs)
            Check ($f + ' parses under PS ' + $PSVersionTable.PSVersion.Major) (@($errs).Count -eq 0) ((@($errs) | ForEach-Object { $_.Message }) -join '; ')
        }
        $KitN = New-TempKit 'ps2'; $Kits += $KitN
        $CoreDir = Join-Path $KitN 'core'
        . (Join-Path $CoreDir 'kit.ps1')
        $ErrorActionPreference = 'Stop'
        $dual = ConvertTo-KitV2Package @{ id = 'dual'; format = 'zip'; win7 = 'ok'; apps = @(); source = @{ type = 'url'; url = 'https://x.invalid/t-2.5-win64.zip' };
                                          legacy = @{ source = @{ type = 'url'; url = 'https://x.invalid/t-2.0-w32.zip' }; format = 'zip' } }
        $modern = ConvertTo-KitV2Package @{ id = 'modern'; format = 'exe'; win7 = 'no'; apps = @(); source = @{ type = 'manual'; inbox = 'm.*\.exe$' } }
        $parts = ConvertTo-KitV2Package @{ id = 'parts'; format = 'zip'; win7 = 'ok'; apps = @(@{ id = 'a'; admin = $true });
                                           source = @(@{ type = 'github'; repo = 'o/r'; asset = '^r-x64\.zip$' }, @{ type = 'url'; url = 'https://x.invalid/d.zip'; subdir = 'd' }) }
        Check 'v1 -> v2 package conversion (dual)' (($dual['builds'][0]['arch'] -eq 'x64') -and ($dual['builds'][1]['arch'] -eq 'x86') -and ($dual['builds'][1]['maxOs'] -eq '6.3.9600') -and ($dual['builds'][0]['version'] -eq '2.5'))
        Check 'v1 -> v2 parts, subdir on the part, elevate from admin' ((@($parts['builds'][0]['parts']).Count -eq 2) -and ($parts['builds'][0]['parts'][1]['subdir'] -eq 'd') -and ($parts['builds'][0]['install']['elevate'] -eq $true))
        $E = @{ w7 = @{ version = '6.1.7601'; arch = 'x86' }; w10 = @{ version = '10.0.17763'; arch = 'x64' }; a11 = @{ version = '10.0.22631'; arch = 'arm64' }; a10 = @{ version = '10.0.19045'; arch = 'arm64' } }
        $got = @()
        foreach ($c in @(@($dual, 'w7', 'legacy'), @($dual, 'w10', 'main'), @($dual, 'a11', 'main'), @($dual, 'a10', '-'), @($modern, 'w7', '-'), @($modern, 'a10', 'main'))) {
            $b = Select-KitBuild $c[0] $E[$c[1]]; $id = '-'; if ($b) { $id = $b['id'] }
            if ($id -ne $c[2]) { $got += ($c[0]['id'] + '/' + $c[1] + ' got ' + $id) }
        }
        Check 'Select-KitBuild on PS 2.0' ($got.Count -eq 0) ($got -join '; ')
        $mr = Resolve-KitMirror @{ rung = 'C'; type = 'mirror'; mirror = 'u'; file = 'a b.zip' } 'dual' $dual['builds'][0] $null @{ u = @{ id = 'u'; base = 'http://127.0.0.1:9/m' } }
        Check 'Resolve-KitMirror on PS 2.0' ($mr['url'] -eq 'http://127.0.0.1:9/m/dual/2.5/a%20b.zip') $mr['url']
        Check 'Get-KitOS on PS 2.0 reports arch' (@('x64', 'x86', 'arm64') -contains (Get-KitOS)['arch'])
    } catch {
        Check 'PS 2.0 run without an exception' $false ($_.Exception.Message)
    } finally {
        foreach ($k in $Kits) { if ($k -and ($k -like (Join-Path $env:TEMP 'VRG-kittest-*'))) { Remove-Item -LiteralPath $k -Recurse -Force -ErrorAction SilentlyContinue } }
    }
    Write-Host ($Tag + 'SK-1: ' + $script:Pass + ' passed, ' + $script:Fail + ' failed')
    if ($script:Fail -gt 0) { exit 1 }
    exit 0
}

try {
    # ================================================================ kit A: the real catalogue
    $KitA = New-TempKit 'real'; $Kits += $KitA
    Copy-Item (Join-Path $SrcCore 'catalog.json') (Join-Path $KitA 'core')
    Copy-Item (Join-Path $SrcCore 'catalog.v1.json') (Join-Path $KitA 'core')
    Copy-Item (Join-Path $TestDir 'catalog-v2.sample.json') (Join-Path $KitA 'core')
    Copy-Item (Join-Path $TestDir 'catalog-v1.sample.json') (Join-Path $KitA 'core')
    $CoreDir = Join-Path $KitA 'core'
    . (Join-Path $CoreDir 'kit.ps1')
    $ErrorActionPreference = 'Stop'
    Check 'kit.ps1 dot-sourced inside the throwaway kit' ($KitRoot -eq $KitA) $KitRoot

    # ---- loading
    $c2 = Read-KitCatalog (Join-Path $CoreDir 'catalog.json')
    Check 'catalog.json is v2' (($c2['format'] -eq 'vrg-kit-catalog') -and ("$($c2['version'])" -eq '2'))
    Check 'v2 has 70 packages' (@($c2['packages']).Count -eq 70) ("" + @($c2['packages']).Count)
    $noBuild = @(); foreach ($p in @($c2['packages'])) { if (@(Get-Key $p 'builds' @()).Count -lt 1) { $noBuild += $p['id'] } }
    Check 'every v2 package has builds[]' ($noBuild.Count -eq 0) ($noBuild -join ',')
    $compat = @(); foreach ($p in @($c2['packages'])) { if (-not ($p.ContainsKey('source') -and $p.ContainsKey('format') -and $p.ContainsKey('win7'))) { $compat += $p['id'] } }
    Check 'v2 keeps source/format/win7 for the dashboard' ($compat.Count -eq 0) ($compat -join ',')
    $lastInbox = @()
    foreach ($p in @($c2['packages'])) { foreach ($b in @($p['builds'])) { foreach ($part in (Get-KitBuildParts $b)) {
        $ss = @($part['sources']); if ($ss[$ss.Count - 1]['type'] -ne 'inbox') { $lastInbox += $p['id'] }
        $hasB = $false; $hasC = $false
        foreach ($s in $ss) { if ($s['type'] -eq 'mirror' -and $s['mirror'] -eq 'usb' -and $s['rung'] -eq 'B') { $hasB = $true }; if ($s['type'] -eq 'mirror' -and $s['mirror'] -eq 'ubuntu' -and $s['rung'] -eq 'C') { $hasC = $true } }
        if (-not ($hasB -and $hasC)) { $lastInbox += ($p['id'] + ':mirrors') }
    } } }
    Check 'every build part: rung B usb, rung C ubuntu, inbox last' ($lastInbox.Count -eq 0) ($lastInbox -join ',')
    $pk = @{}; foreach ($p in @($c2['packages'])) { $pk[$p['id']] = $p }
    Check 'nirsoft-shell sources became 2 parts' (@($pk['nirsoft-shell']['builds'][0]['parts']).Count -eq 2)
    Check '86box sources became 2 parts, part 2 -> roms' ((@($pk['86box']['builds'][0]['parts']).Count -eq 2) -and ($pk['86box']['builds'][0]['parts'][1]['subdir'] -eq 'roms'))
    Check 'putty legacy block became a build with maxOs 6.3.9600' (($pk['putty']['builds'][1]['id'] -eq 'legacy') -and ($pk['putty']['builds'][1]['maxOs'] -eq '6.3.9600') -and ($pk['putty']['builds'][1]['arch'] -eq 'x86'))
    Check 'python version read from the URL' ($pk['python']['builds'][0]['version'] -eq '3.12.10') $pk['python']['builds'][0]['version']
    Check 'hand-reviewed arch: python + virtualbox are x64 (nuget python / VirtualBox 6+ are 64-bit only)' (($pk['python']['builds'][0]['arch'] -eq 'x64') -and ($pk['python']['builds'][1]['arch'] -eq 'x64') -and ($pk['virtualbox']['builds'][0]['arch'] -eq 'x64'))
    Check 'manual gpuz -> inbox rung D, no rung A' ((@($pk['gpuz']['builds'][0]['sources'])[0]['rung'] -eq 'B') -and (@($pk['gpuz']['builds'][0]['sources'])[2]['inbox'] -eq 'GPU-Z.*\.exe$'))
    Check 'licence starts unknown (TP-Q02)' ($pk['sysinternals']['builds'][0]['license']['redistributable'] -eq 'unknown')
    Check 'elevate taken from apps.admin' (($pk['kvrt']['builds'][0]['install']['elevate'] -eq $true) -and ($pk['putty']['builds'][0]['install']['elevate'] -eq $false))
    Check 'Get-Catalog returns the v2 catalogue' ((Get-Catalog)['format'] -eq 'vrg-kit-catalog')

    $c1 = Read-KitCatalog (Join-Path $CoreDir 'catalog.v1.json')
    Check 'catalog.v1.json (v1) loads, converted in memory' (($c1['format'] -eq 'vrg-kit-catalog') -and (@($c1['packages']).Count -eq 70) -and ($c1['migratedFrom'] -eq '1.2.0'))
    $s2 = Read-KitCatalog (Join-Path $CoreDir 'catalog-v2.sample.json')
    Check 'v2 sample loads with its unknown fields' (($s2['x-unknown-top']['keep'] -eq 'me') -and ($s2['packages'][0]['x-unknown-pkg'] -eq 'review later') -and ($s2['packages'][0]['builds'][0]['x-unknown-build'] -eq $true))

    # ---- refusing unknown formats
    $bad = @{ 'bad-format.json' = '{"format":"something-else","version":1,"packages":[]}';
              'bad-version.json' = '{"format":"vrg-kit-catalog","version":3,"packages":[]}';
              'bad-nover.json' = '{"version":"9.0","packages":[]}' }
    foreach ($k in @($bad.Keys)) {
        $bp = Join-Path $KitA $k; Write-Utf8 $bp $bad[$k]
        $threw = $false; try { [void](Read-KitCatalog $bp) } catch { $threw = $true }
        Check ("Read-KitCatalog refuses " + $k) $threw
    }
    $bm = Join-Path $KitA 'bad-mirrors.json'; Write-Utf8 $bm '{"format":"vrg-kit-other","version":1,"mirrors":[]}'
    $threw = $false; try { [void](Read-KitMirrors $bm) } catch { $threw = $true }
    Check 'Read-KitMirrors refuses an unknown format' $threw

    # ---- PowerShell in-memory conversion == node migration; unknown fields round-trip
    if ($Node) {
        $psOut = Join-Path $KitA 'ps-v1.json'; Write-Utf8 $psOut (ConvertTo-KitJson $c1)
        # Compare with a fresh node migration of catalog.v1.json, not the committed catalog.json:
        # catalog.json gets hand-reviewed data (hashes, licences, arch fixes) that the mapping cannot guess.
        $nvFull = Join-Path $KitA 'node-v1.json'
        $o = (& $Node (Join-Path $CoreDir 'migrate-catalog.js') --in (Join-Path $CoreDir 'catalog.v1.json') --out $nvFull) | Out-String
        Check 'node migrates catalog.v1.json' ($LASTEXITCODE -eq 0) $o.Trim()
        $r = (& $Node (Join-Path $TestDir 'json-equal.js') $psOut $nvFull) | Out-String
        Check 'PS v1->v2 in memory equals the node migration of catalog.v1.json' ($LASTEXITCODE -eq 0) $r.Trim()

        $nv1 = Join-Path $KitA 'node-v1s.json'
        $o = (& $Node (Join-Path $CoreDir 'migrate-catalog.js') --in (Join-Path $CoreDir 'catalog-v1.sample.json') --out $nv1) | Out-String
        Check 'node migrates the v1 sample' ($LASTEXITCODE -eq 0) $o.Trim()
        $pv1 = Join-Path $KitA 'ps-v1s.json'; Write-Utf8 $pv1 (ConvertTo-KitJson (Read-KitCatalog (Join-Path $CoreDir 'catalog-v1.sample.json')))
        $r = (& $Node (Join-Path $TestDir 'json-equal.js') $pv1 $nv1) | Out-String
        Check 'PS and node agree on the v1 sample' ($LASTEXITCODE -eq 0) $r.Trim()
        $m1 = Read-KitCatalog $nv1
        $u = $m1['packages'][0]
        Check 'v1 unknown fields kept by the migration' (($m1['x-unknown-top'] -eq 'kept') -and (@($u['x-unknown-pkg'])[0] -eq 'kept') -and ($u['builds'][0]['sources'][0]['x-unknown-src'] -eq 'kept'))
        Check 'v1 sample: url build x64 2.5.1, legacy x86 2.0' (($u['builds'][0]['arch'] -eq 'x64') -and ($u['builds'][0]['version'] -eq '2.5.1') -and ($u['builds'][1]['arch'] -eq 'x86') -and ($u['builds'][1]['version'] -eq '2.0'))
        Check 'v1 sample: scrape inbox regex without the URL prefix' ($m1['packages'][3]['builds'][0]['sources'][3]['inbox'] -eq 'thing_[\d_]+_portable\.zip$') $m1['packages'][3]['builds'][0]['sources'][3]['inbox']
        Check 'v1 sample: github -> github-latest' ($m1['packages'][2]['builds'][0]['parts'][0]['sources'][0]['type'] -eq 'github-latest')

        $rt = Join-Path $KitA 'rt-v2.json'
        $o = (& $Node (Join-Path $CoreDir 'migrate-catalog.js') --in (Join-Path $CoreDir 'catalog-v2.sample.json') --out $rt) | Out-String
        Check 'node accepts the v2 sample' ($LASTEXITCODE -eq 0) $o.Trim()
        $r = (& $Node (Join-Path $TestDir 'json-equal.js') (Join-Path $CoreDir 'catalog-v2.sample.json') $rt) | Out-String
        Check 'v2 sample round-trips through migrate (unknown fields kept)' ($LASTEXITCODE -eq 0) $r.Trim()
        $prt = Join-Path $KitA 'ps-rt-v2.json'; Write-Utf8 $prt (ConvertTo-KitJson $s2)
        $r = (& $Node (Join-Path $TestDir 'json-equal.js') (Join-Path $CoreDir 'catalog-v2.sample.json') $prt) | Out-String
        Check 'v2 sample round-trips through the PS reader + writer' ($LASTEXITCODE -eq 0) $r.Trim()
        $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
        $o = (& $Node (Join-Path $CoreDir 'migrate-catalog.js') --check --in (Join-Path $KitA 'bad-format.json') 2>&1) | Out-String
        $ErrorActionPreference = $old
        Check 'node migrate refuses an unknown format' ($LASTEXITCODE -eq 1) $o.Trim()
        $o = (& $Node (Join-Path $CoreDir 'migrate-catalog.js') --check --in (Join-Path $CoreDir 'catalog.json')) | Out-String
        Check 'node --check passes on catalog.json' ($LASTEXITCODE -eq 0) $o.Trim()

        # In-place migration keeps the install state in launcher\data\catalog.js (review fix).
        $KitM = New-TempKit 'migrate'; $Kits += $KitM
        Copy-Item (Join-Path $TestDir 'catalog-v1.sample.json') (Join-Path $KitM 'core\catalog.json')
        New-Item -ItemType Directory -Path (Join-Path $KitM 'launcher\data') -Force | Out-Null
        $cjs = Join-Path $KitM 'launcher\data\catalog.js'
        Write-Utf8 $cjs ("window.KIT_CATALOG = {};`nwindow.KIT_INSTALLED = {`"fx-keep`":{`"date`":`"2026-01-01`"}};`nwindow.KIT_RESULTS = {`"format`":`"vrg-kit-results`",`"version`":1,`"items`":{}};`n")
        $o = (& $Node (Join-Path $KitM 'core\migrate-catalog.js')) | Out-String
        $cj = [IO.File]::ReadAllText($cjs)
        Check 'in-place migration keeps KIT_INSTALLED in catalog.js' (($LASTEXITCODE -eq 0) -and ($cj -match 'KIT_INSTALLED = \{"fx-keep"') -and ($cj -match '"format":"vrg-kit-catalog"')) $o.Trim()
        Check 'in-place migration keeps KIT_RESULTS too (SK-2 review fix)' ($cj -match 'window\.KIT_RESULTS = \{"format":"vrg-kit-results"') $cj.Substring([Math]::Max(0, $cj.Length - 200))
        Check 'in-place migration saved catalog.v1.json' (Test-Path (Join-Path $KitM 'core\catalog.v1.json'))
    } else { Write-Host ($Tag + 'SKIP node checks (node.exe not found; set VRG_NODE)') }

    # ---- Select-KitBuild against fixture machine profiles
    $Envs = @{
        'win7-x86'  = @{ version = '6.1.7601'; arch = 'x86' };
        'w81-x64'   = @{ version = '6.3.9600.20000'; arch = 'x64' };
        'w10ltsc'   = @{ version = '10.0.17763'; arch = 'x64'; edition = 'enterpriseS' };
        'w11-x64'   = @{ version = '10.0.22631.4460'; arch = 'x64' };
        'w11-arm64' = @{ version = '10.0.26100'; arch = 'arm64' };
        'w10-arm64' = @{ version = '10.0.19045'; arch = 'arm64' }
    }
    $sp = @{}; foreach ($p in @($s2['packages'])) { $sp[$p['id']] = $p }
    foreach ($p in @($c2['packages'])) { $sp[$p['id']] = $p }
    # package | env | expected build id ('-' = none)
    $Matrix = @(
        'fx-dual|win7-x86|legacy', 'fx-dual|w81-x64|legacy', 'fx-dual|w10ltsc|main', 'fx-dual|w11-x64|main', 'fx-dual|w11-arm64|main', 'fx-dual|w10-arm64|-',
        'fx-neutral|win7-x86|main', 'fx-neutral|w11-arm64|main', 'fx-neutral|w10-arm64|main',
        'fx-modern|win7-x86|-', 'fx-modern|w81-x64|-', 'fx-modern|w10ltsc|main', 'fx-modern|w11-arm64|main', 'fx-modern|w10-arm64|-',
        'fx-arm|win7-x86|x86', 'fx-arm|w81-x64|x86', 'fx-arm|w10ltsc|x64', 'fx-arm|w11-x64|x64', 'fx-arm|w11-arm64|arm64', 'fx-arm|w10-arm64|x86',
        'fx-x64win7|win7-x86|-', 'fx-x64win7|w81-x64|main',
        'fx-edition|w10ltsc|-', 'fx-edition|w11-x64|main',
        'sevenzip|win7-x86|legacy', 'sevenzip|w81-x64|legacy', 'sevenzip|w10ltsc|main', 'sevenzip|w11-x64|main', 'sevenzip|w11-arm64|main',
        'putty|w81-x64|legacy', 'putty|w11-x64|main',
        'sysinternals|win7-x86|main', 'sysinternals|w11-arm64|main',
        'notepadpp|win7-x86|-', 'notepadpp|w81-x64|main',
        'pwsh|w81-x64|-', 'pwsh|w11-x64|main',
        'hirens|w10-arm64|main', '86box|w11-x64|main', '86box|win7-x86|-'
    )
    $bad = @()
    foreach ($row in $Matrix) {
        $f = $row.Split('|')
        $b = Select-KitBuild $sp[$f[0]] $Envs[$f[1]]
        $got = '-'; if ($b) { $got = [string]$b['id'] }
        if ($got -ne $f[2]) { $bad += ($row + ' got ' + $got) }
    }
    Check ('Select-KitBuild: ' + $Matrix.Count + ' package/profile cases') ($bad.Count -eq 0) ($bad -join '; ')
    $v1b = Select-KitBuild @{ id = 'v1'; source = @{ type = 'url'; url = 'https://x.invalid/a-x64.zip' }; format = 'zip'; win7 = 'ok';
                            legacy = @{ source = @{ type = 'url'; url = 'https://x.invalid/a.zip' }; format = 'zip' } } $Envs['win7-x86']
    Check 'Select-KitBuild converts a v1 package on the fly' ($v1b -and $v1b['id'] -eq 'legacy')
    $os = Get-KitOS
    Check 'Get-KitOS reports arch' (@('x64', 'x86', 'arm64') -contains $os['arch']) $os['arch']
    $te = Get-KitTargetEnv 'legacy' $os
    Check 'Get-KitTargetEnv legacy = 6.1.7601 on this arch' (($te['version'] -eq '6.1.7601') -and ($te['arch'] -eq $os['arch']))

    # ---- mirrors
    $mir = Read-KitMirrors
    Check 'mirrors.json loads (usb + ubuntu)' ($mir.ContainsKey('usb') -and $mir.ContainsKey('ubuntu'))
    $dual = $sp['fx-dual']; $db = $dual['builds'][0]; $dpart = (Get-KitBuildParts $db)[0]
    $msg = ''; try { [void](Resolve-KitMirror $db['sources'][1] 'fx-dual' $db $dpart $mir) } catch { $msg = $_.Exception.Message }
    Check 'usb mirror without the folder is skipped' ($msg -like 'SKIP: no folder*') $msg
    $msg = ''; try { [void](Resolve-KitMirror $db['sources'][2] 'fx-dual' $db $dpart $mir) } catch { $msg = $_.Exception.Message }
    Check 'ubuntu mirror with an empty base is skipped (disabled)' ($msg -like 'SKIP:*disabled*') $msg
    $mdir = Join-Path $KitA 'tools\_mirror\fx-dual\1.2.3'; New-Item -ItemType Directory -Path $mdir -Force | Out-Null
    Write-Utf8 (Join-Path $mdir 'dual-x64.zip') 'PK'
    $mr = Resolve-KitMirror $db['sources'][1] 'fx-dual' $db $dpart $mir
    Check 'usb mirror resolves {kit}/tools/_mirror/{id}/{version}/{file}' ($mr['local'] -and ($mr['path'] -eq (Join-Path $mdir 'dual-x64.zip'))) $mr['path']
    $web = @{ ubuntu = @{ id = 'ubuntu'; kind = 'private'; base = 'http://127.0.0.1:9/kit/' } }
    $mr = Resolve-KitMirror $db['sources'][2] 'fx-dual' $db $dpart $web
    Check 'web mirror URL = {base}/{id}/{version}/{file} (no request made)' ($mr['url'] -eq 'http://127.0.0.1:9/kit/fx-dual/1.2.3/dual-x64.zip') $mr['url']
    $nb = $sp['fx-neutral']['builds'][0]; $ndir = Join-Path $KitA 'tools\_mirror\fx-neutral\latest'
    New-Item -ItemType Directory -Path $ndir -Force | Out-Null; Write-Utf8 (Join-Path $ndir 'readme.txt') 'x'; Write-Utf8 (Join-Path $ndir 'neutral-2.exe') 'MZ'
    $mr = Resolve-KitMirror $nb['sources'][0] 'fx-neutral' $nb ((Get-KitBuildParts $nb)[0]) $mir
    Check 'usb mirror without a file name picks by the inbox regex, version folder "latest"' ($mr['file'] -eq 'neutral-2.exe') $mr['file']

    # ---- Setup -DryRun on the real catalogue (sysinternals, 7zip, sevenzip, 86box)
    $inbox = Join-Path $KitA 'tools\_inbox'; New-Item -ItemType Directory -Path $inbox -Force | Out-Null
    Write-Utf8 (Join-Path $inbox 'SysinternalsSuite.zip') 'PK'
    $setupA = Join-Path $CoreDir 'setup.ps1'
    $r = Invoke-Ps $setupA @('-NoGui', '-NoLaunch', '-Ids', 'sysinternals,7zip,sevenzip,86box', '-Target', 'modern', '-DryRun')
    $o = $r['out']
    Check 'DryRun exits 0' ($r['code'] -eq 0) ("exit " + $r['code'] + "`n" + $o)
    Check 'DryRun: sysinternals main build, rung A url marked' (($o -match '\[sysinternals\]') -and ($o -match '(?m)build: main  arch=any  os=6\.1\.7601\.\.\*  kind=zip') -and ($o -match '\* A  url https://download\.sysinternals\.com/files/SysinternalsSuite\.zip'))
    Check 'DryRun: inbox rung sees the dropped file' ($o -match 'D  inbox /\^SysinternalsSuite\\\.zip\$/  file: SysinternalsSuite\.zip')
    Check 'DryRun: mirrors listed and skipped with reasons' (($o -match 'B  mirror usb  \(skip: no folder') -and ($o -match 'C  mirror ubuntu  \(skip: mirror .ubuntu. is disabled'))
    Check 'DryRun: unknown id 7zip reported (the 7-Zip package id is sevenzip)' ($o -match '\? 7zip : unknown package id')
    Check 'DryRun: sevenzip -> main x64 build for Windows 10/11' ($o -match '\[sevenzip\][\s\S]*?build: main  arch=x64  os=10\.0\.10240')
    Check 'DryRun: 86box two parts, part 2 into roms' (($o -match '\[86box\]') -and ($o -match 'part 2  -> roms') -and ($o -match 'url https://github\.com/86Box/roms/archive/refs/heads/master\.zip'))
    $written = @()
    foreach ($f in @('state\settings.json', 'state\progress.json', 'state\installed.json', 'tools\_downloads', 'launcher\data\catalog.js', 'core\bin\7za.exe', 'core\bin\7zr.exe')) { if (Test-Path (Join-Path $KitA $f)) { $written += $f } }
    Check 'DryRun wrote nothing and downloaded nothing' ($written.Count -eq 0) ($written -join ',')
    $r = Invoke-Ps $setupA @('-NoGui', '-NoLaunch', '-Ids', 'sevenzip,putty,pwsh', '-Target', 'legacy', '-DryRun')
    $o = $r['out']
    Check 'DryRun legacy: sevenzip + putty -> legacy builds, pwsh skipped' (($o -match '\[sevenzip\][\s\S]*?build: legacy') -and ($o -match '\[putty\][\s\S]*?build: legacy  arch=x86') -and ($o -match '\[pwsh\][\s\S]*?build: none -> skipped')) $o

    # ================================================================ kit B: a real (offline) Setup run on fixture packages
    $KitB = New-TempKit 'run'; $Kits += $KitB
    Copy-Item (Join-Path $TestDir 'catalog-v2.sample.json') (Join-Path $KitB 'core\catalog.json')
    New-Item -ItemType Directory -Path (Join-Path $KitB 'core\bin') -Force | Out-Null
    Write-Utf8 (Join-Path $KitB 'core\bin\7za.exe') 'placeholder so Setup skips the 7-Zip download'
    $ib = Join-Path $KitB 'tools\_inbox'; New-Item -ItemType Directory -Path $ib -Force | Out-Null
    Write-Utf8 (Join-Path $ib 'partone-1.0.exe') 'MZ1'; Write-Utf8 (Join-Path $ib 'parttwo-1.0.exe') 'MZ2'
    $r = Invoke-Ps (Join-Path $KitB 'core\setup.ps1') @('-NoGui', '-NoLaunch', '-Ids', 'fx-twoexe,fx-modern', '-Target', 'modern')
    $o = $r['out']
    Check 'Setup run (inbox only, offline) exits 0' ($r['code'] -eq 0) $o
    Check 'parts installed: part 1 at the top, part 2 in its subdir' ((Test-Path (Join-Path $KitB 'tools\fx-twoexe\partone-1.0.exe')) -and (Test-Path (Join-Path $KitB 'tools\fx-twoexe\extra\parttwo-1.0.exe')))
    $ins = Read-KitJson (Join-Path $KitB 'state\installed.json') @{}
    Check 'installed.json records fx-twoexe (legacy=false)' ($ins.ContainsKey('fx-twoexe') -and ($ins['fx-twoexe']['legacy'] -eq $false))
    $pr = Read-KitJson (Join-Path $KitB 'state\progress.json') @{}
    Check 'fx-modern without an inbox file -> manual, as today' ($pr['items']['fx-modern']['status'] -eq 'manual') ("" + $pr['items']['fx-modern']['status'])
    $r = Invoke-Ps (Join-Path $KitB 'core\setup.ps1') @('-NoGui', '-NoLaunch', '-Ids', 'fx-modern', '-Target', 'legacy')
    $pr = Read-KitJson (Join-Path $KitB 'state\progress.json') @{}
    Check 'fx-modern on a Win7/8.1 target -> skipped' ($pr['items']['fx-modern']['status'] -eq 'skipped') ("" + $pr['items']['fx-modern']['status'])
} catch {
    Check 'test run without an exception' $false ($_.Exception.Message + ' @ ' + $_.InvocationInfo.PositionMessage)
} finally {
    foreach ($k in $Kits) { if ($k -and ($k -like (Join-Path $env:TEMP 'VRG-kittest-*'))) { Remove-Item -LiteralPath $k -Recurse -Force -ErrorAction SilentlyContinue } }
}

# ---- the same checks under Windows PowerShell 2.0, when this PC has it
if (-not $Inner -and $PSVersionTable.PSVersion.Major -gt 2) {
    $exe = [System.Diagnostics.Process]::GetCurrentProcess().MainModule.FileName
    $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    $v = (& $exe -Version 2 -NoProfile -NonInteractive -Command '$PSVersionTable.PSVersion.Major' 2>$null | Out-String).Trim()
    if ($LASTEXITCODE -eq 0 -and $v -eq '2') {
        # The kit's JSON reader on PS 2.0 is System.Web.Extensions; a broken powershell.exe.config on the PC
        # (seen: an 'uri' section CLR 2 does not know) stops it. Then only the JSON-free checks run.
        $probeCmd = 'try { Add-Type -AssemblyName System.Web.Extensions; [void](New-Object System.Web.Script.Serialization.JavaScriptSerializer).DeserializeObject(''{"a":[1]}''); "ok" } catch { "no" }'
        $enc = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($probeCmd))
        $probe = (& $exe -Version 2 -NoProfile -NonInteractive -EncodedCommand $enc 2>$null | Out-String).Trim()
        $extra = @()
        if ($probe -ne 'ok') {
            Write-Host 'SKIP PS 2.0 JSON checks: System.Web.Extensions does not work in CLR 2 on this PC (powershell.exe.config); running the JSON-free checks'
            $extra = @('-NoJson')
        }
        $lines = @(& $exe -Version 2 -NoProfile -NonInteractive -ExecutionPolicy Bypass -File $MyInvocation.MyCommand.Path -Inner @extra 2>&1)
        $code = $LASTEXITCODE
        foreach ($l in $lines) { Write-Host ([string]$l) }
        Check 'PowerShell 2.0 run of the same checks' ($code -eq 0) ("exit " + $code)
    }
    $ErrorActionPreference = $old
}

Write-Host ($Tag + 'SK-1: ' + $script:Pass + ' passed, ' + $script:Fail + ' failed')
if ($script:Fail -gt 0) { exit 1 }
exit 0
