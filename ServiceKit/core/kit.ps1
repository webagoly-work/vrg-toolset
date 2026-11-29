# ServiceKit shared library. Dot-source it:  . (Join-Path $CoreDir 'kit.ps1')
# Written for Windows PowerShell 2.0+ (Windows 7) and also runs on PowerShell 7.
# Rules kept for PS2: no ConvertTo/From-Json, no [ordered], no -in, no Invoke-WebRequest,
# no Expand-Archive, no $PSScriptRoot outside modules, no .Where()/.ForEach().

$ErrorActionPreference = 'Stop'

if (-not $CoreDir) { $CoreDir = Split-Path -Parent $MyInvocation.MyCommand.Path }
$KitRoot   = Split-Path -Parent $CoreDir
$ToolsDir  = Join-Path $KitRoot 'tools'
$StateDir  = Join-Path $KitRoot 'state'
$LogsDir   = Join-Path $KitRoot 'logs'
$DataDir   = Join-Path $KitRoot 'data'
$InboxDir  = Join-Path $ToolsDir '_inbox'
$BinDir    = Join-Path $CoreDir 'bin'
$KitUA     = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) ServiceKit/1.0'

foreach ($d in @($ToolsDir, $StateDir, $LogsDir, $DataDir, $InboxDir, $BinDir)) {
    if (-not (Test-Path $d)) { New-Item -ItemType Directory -Path $d -Force | Out-Null }
}

# ---------------------------------------------------------------- JSON (PS2-safe)
$script:Jss = $null
try {
    Add-Type -AssemblyName System.Web.Extensions -ErrorAction Stop
    $script:Jss = New-Object System.Web.Script.Serialization.JavaScriptSerializer
    $script:Jss.MaxJsonLength = [int]::MaxValue
    $script:Jss.RecursionLimit = 200
} catch { $script:Jss = $null }

function ConvertFrom-KitJson([string]$Text) {
    if ($script:Jss) { return ,$script:Jss.DeserializeObject($Text) }
    return ,(ConvertFrom-Json -InputObject $Text -AsHashtable)
}

function ConvertTo-KitJson($Object) {
    if ($script:Jss) { return $script:Jss.Serialize($Object) }
    return (ConvertTo-Json -InputObject $Object -Depth 20 -Compress)
}

function Read-KitText([string]$Path) {
    return [System.IO.File]::ReadAllText($Path, [System.Text.Encoding]::UTF8)
}

function Write-KitText([string]$Path, [string]$Text) {
    $enc = New-Object System.Text.UTF8Encoding($false)
    $tmp = $Path + '.tmp'
    [System.IO.File]::WriteAllText($tmp, $Text, $enc)
    if (Test-Path $Path) { Remove-Item $Path -Force }
    Move-Item $tmp $Path -Force
}

function Read-KitJson([string]$Path, $Default) {
    if (-not (Test-Path $Path)) { return $Default }
    try { return ConvertFrom-KitJson (Read-KitText $Path) } catch { return $Default }
}

function Write-KitJson([string]$Path, $Object) {
    for ($i = 0; $i -lt 5; $i++) {
        try { Write-KitText $Path (ConvertTo-KitJson $Object); return } catch { Start-Sleep -Milliseconds 80 }
    }
}

function Get-Key($Dict, [string]$Key, $Default) {
    if ($null -eq $Dict) { return $Default }
    if ($Dict -is [System.Collections.IDictionary]) {
        if ($Dict.ContainsKey($Key) -and $null -ne $Dict[$Key]) { return $Dict[$Key] }
    }
    return $Default
}

# ---------------------------------------------------------------- Environment (SK-3)
# env.ps1 holds the one legacy definition (Get-KitLegacyClass: build < 9200 -> 'win7', < 10240 -> 'win81') and the
# edition families; dot-sourced it only defines functions (its scan runs when it is started as a script).
. (Join-Path $CoreDir 'env.ps1')

# A saved env.json (this PC's or another PC's profile). Refuses an unknown format or version.
function Read-KitEnvFile([string]$Path) {
    if (-not (Test-Path -LiteralPath $Path)) { throw "No environment profile at $Path" }
    $d = ConvertFrom-KitJson (Read-KitText $Path)
    if (-not ($d -is [System.Collections.IDictionary])) { throw "Not an environment profile: $Path" }
    if ([string](Get-Key $d 'format' '') -ne $KitEnvFormat) { throw "Unknown environment format '$(Get-Key $d 'format' '')' in $Path" }
    if ([string](Get-Key $d 'version' '') -ne [string]$KitEnvVersion) { throw "Unsupported $KitEnvFormat version '$(Get-Key $d 'version' '')' in $Path" }
    if (-not ((Get-Key $d 'fields' $null) -is [System.Collections.IDictionary])) { throw "Environment profile without fields: $Path" }
    return $d
}

function Get-KitEnvValue($Doc, [string]$Name) {
    $f = Get-Key (Get-Key $Doc 'fields' @{}) $Name $null
    if ($f -is [System.Collections.IDictionary]) { return (Get-Key $f 'v' $null) }
    return $null
}

# Is a saved env.json this PC's scan? The stick moves between PCs, so state\env.json may describe the last PC.
# host (env.ps1 Get-KitEnvHostId) decides when both sides have one; otherwise the build number must match.
function Test-KitEnvThisPC($Doc, $OS) {
    if (-not ($Doc -is [System.Collections.IDictionary])) { return $false }
    if (-not $OS) { $OS = Get-KitOS }
    $h = [string](Get-Key $Doc 'host' '')
    $mine = ''; try { $mine = [string](Get-KitEnvHostId) } catch { }
    if ($h -and $mine) { return ($h -eq $mine) }
    $b = 0; try { $b = [int](Get-KitEnvValue $Doc 'build') } catch { }
    return (($b -gt 0) -and ($b -eq [int](Get-Key $OS 'build' 0)))
}

# env.json -> the environment Select-KitBuild takes. legacyClass is recomputed from the build (one definition).
function ConvertTo-KitEnvTarget($Doc, [string]$Path) {
    $der = Get-Key $Doc 'derived' @{}
    $build = 0
    $bv = Get-KitEnvValue $Doc 'build'; if ($null -eq $bv) { $bv = Get-Key $der 'build' 0 }
    try { $build = [int]$bv } catch { $build = 0 }
    $ver = [string](Get-KitEnvValue $Doc 'version'); if (-not $ver) { $ver = [string](Get-Key $der 'version' '') }
    if (-not $ver -and $build -gt 0) { $ver = '10.0.' + $build }
    $arch = [string](Get-KitEnvValue $Doc 'arch'); if (-not $arch) { $arch = [string](Get-Key $der 'arch' 'x64') }
    $ed = [string](Get-KitEnvValue $Doc 'edition'); if (-not $ed) { $ed = [string](Get-Key $der 'edition' '') }
    $wg = Get-KitEnvValue $Doc 'winget'; if ($null -eq $wg) { $wg = Get-Key $der 'winget' $false }
    $lbl = @()
    foreach ($k in @('manufacturer', 'model', 'osCaption', 'displayVersion')) { $x = Get-KitEnvValue $Doc $k; if ($x) { $lbl += [string]$x } }
    $edOut = $null; if ($ed) { $edOut = $ed }
    return @{ version = $ver; build = $build; arch = $arch; edition = $edOut; editionFamily = (Get-KitEditionFamily $ed);
              legacyClass = (Get-KitLegacyClass $build); winget = [bool]$wg; languageMode = [string](Get-KitEnvValue $Doc 'languageMode');
              label = ($lbl -join ' / '); created = [string](Get-Key $Doc 'created' ''); target = 'file'; path = $Path;
              blockers = @(Get-Key $Doc 'blockers' @()) }
}

# ---------------------------------------------------------------- Catalogue v2 (SK-1)
# core/catalog.json is { format: 'vrg-kit-catalog', version: 2 }. Each package keeps the v1 fields (source, format,
# win7, legacy: the compatibility summary the dashboard reads) and gains builds[]; builds[] is what Setup uses.
# A v1 file (version '1.x', no format) is converted in memory with the same mapping as core/migrate-catalog.js.
# Change both together; core/test/test-sk1.ps1 checks that they agree.
$KitCatalogFormat  = 'vrg-kit-catalog'
$KitCatalogVersion = 2
$KitOsWin7   = '6.1.7601'
$KitOsLegMax = '6.3.9600'
$KitOsWin10  = '10.0.10240'

function Get-KitReEscape([string]$s) { return ($s -replace '([.*+?^${}()|\[\]\\])', '\$1') }

function Get-KitHintText($Src) {
    $parts = @()
    foreach ($k in @('url', 'asset', 'regex', 'file', 'path', 'inbox')) {
        $v = Get-Key $Src $k $null
        if ($v -is [string]) { $parts += $v } else { $parts += '' }
    }
    return ($parts -join ' ')
}

function Get-KitArchHint([string]$Text, [string]$Kind) {
    if ($Kind -eq 'iso') { return 'any' }        # boot media: not run on this PC
    if ($Text -match 'arm64|aarch64') { return 'arm64' }
    if ($Text -match 'x86_64|x64|amd64|w64|win64|64-?bit|(^|[-_./\\])64([-_./\\]|$)') { return 'x64' }
    if ($Text -match 'x86|w32|win32|mingw32|32-?bit|(^|[-_./\\])32([-_./\\]|$)') { return 'x86' }
    return 'any'
}

function Get-KitUrlVersion($Src) {
    if ([string](Get-Key $Src 'type' 'url') -ne 'url') { return $null }
    $u = Get-Key $Src 'url' $null
    if (-not ($u -is [string])) { return $null }
    $m = [regex]::Match($u, '(?:^|[/\-_v.])v?(\d+\.\d+(?:\.\d+)*)(?=$|[/\-_]|\.[a-zA-Z])')
    if ($m.Success) { return $m.Groups[1].Value }
    return $null
}

function Get-KitUrlFileName($Src) {
    $f = Get-Key $Src 'file' $null
    if (($f -is [string]) -and $f) { return $f }
    $u = Get-Key $Src 'url' $null
    if (-not ($u -is [string])) { return $null }
    try { $p = (New-Object System.Uri($u)).AbsolutePath } catch { return $null }
    $seg = @($p -split '/')[-1]
    try { return [System.Uri]::UnescapeDataString($seg) } catch { return $seg }
}

function ConvertTo-KitNameRegex([string]$Name) {
    $e = Get-KitReEscape $Name
    $e = [regex]::Replace($e, '(?<=[-_v.])\d+(?:\\\.\d+)+', '[\d.]+')
    return '^' + $e + '$'
}

# The tools\_inbox file-name regex for one v1 source.
function Get-KitInboxRegex($Src) {
    $t = [string](Get-Key $Src 'type' 'url')
    $r = $null
    switch ($t) {
        'manual' { $r = Get-Key $Src 'inbox' $null }
        'github' { $r = Get-Key $Src 'asset' $null }
        'sfrss'  { $r = Get-Key $Src 'regex' $null }
        'scrape' { $r = ([string](Get-Key $Src 'regex' '')) -replace '^https\?://\[\^[^\]]*\]\*', ''; if (-not $r) { $r = $null } }
        'url'    { $n = Get-KitUrlFileName $Src; if ($n) { $r = ConvertTo-KitNameRegex $n } }
    }
    if ($r -and -not ([string]$r).EndsWith('$')) { $r = [string]$r + '$' }
    return $r
}

function New-KitMirrorRungs($Src) {
    $file = $null
    if ([string](Get-Key $Src 'type' 'url') -eq 'url') { $file = Get-KitUrlFileName $Src }
    return ,@(@{ rung = 'B'; type = 'mirror'; mirror = 'usb'; file = $file },
              @{ rung = 'C'; type = 'mirror'; mirror = 'ubuntu'; file = $file })
}

# One v1 source -> @{ opts = container options (strip, subdir); sources = v2 rungs }.
function ConvertTo-KitV2Sources($Src) {
    $map = @{ url = 'url'; github = 'github-latest'; scrape = 'scrape'; sfrss = 'sfrss'; manual = 'inbox' }
    $t = [string](Get-Key $Src 'type' 'url')
    $opts = @{}; $rest = @{}
    foreach ($k in @($Src.Keys)) {
        if ($k -eq 'strip' -or $k -eq 'subdir') { $opts[$k] = $Src[$k] }
        elseif ($k -ne 'type') { $rest[$k] = $Src[$k] }
    }
    $list = @()
    if ($t -eq 'manual') {
        $list += New-KitMirrorRungs $Src
        $d = @{ rung = 'D'; type = 'inbox' }; foreach ($k in @($rest.Keys)) { $d[$k] = $rest[$k] }
        $list += $d
    } else {
        $nt = $t; if ($map.ContainsKey($t)) { $nt = $map[$t] }
        $a = @{ rung = 'A'; type = $nt }; foreach ($k in @($rest.Keys)) { $a[$k] = $rest[$k] }
        $list += $a
        $list += New-KitMirrorRungs $Src
        $list += @{ rung = 'D'; type = 'inbox'; inbox = (Get-KitInboxRegex $Src) }
    }
    return @{ opts = $opts; sources = $list }
}

function ConvertTo-KitV2Build($Pkg, $SrcAll, [string]$Format, [string]$Id, $MinOs, $MaxOs) {
    $multi = -not ($SrcAll -is [System.Collections.IDictionary])
    $list = @(); if ($multi) { $list = @($SrcAll) } else { $list = @($SrcAll) }
    $kind = $Format; if (-not $kind) { $kind = 'zip' }
    $arch = 'any'; $version = $null
    foreach ($s in $list) {
        if ($arch -eq 'any') { $arch = Get-KitArchHint (Get-KitHintText $s) $kind }
        if ($null -eq $version) { $version = Get-KitUrlVersion $s }
    }
    $elevate = $false
    foreach ($a in @(Get-Key $Pkg 'apps' @())) { if ((Get-Key $a 'admin' $false) -eq $true) { $elevate = $true } }
    $b = @{ id = $Id; version = $version; arch = $arch; minOs = $MinOs; maxOs = $MaxOs; editions = $null; kind = $kind;
            sha256 = $null; size = $null; signer = $null;
            license = @{ spdx = $null; redistributable = 'unknown'; eulaUrl = $null } }
    if ($multi) {
        $parts = @(); $n = 0
        foreach ($s in $list) {
            $n++; $c = ConvertTo-KitV2Sources $s
            $part = @{ n = $n; sources = $c['sources'] }
            foreach ($k in @($c['opts'].Keys)) { $part[$k] = $c['opts'][$k] }
            $parts += $part
        }
        $b['parts'] = $parts
    } else {
        $c = ConvertTo-KitV2Sources $SrcAll
        foreach ($k in @($c['opts'].Keys)) { $b[$k] = $c['opts'][$k] }
        $b['sources'] = $c['sources']
    }
    $mode = 'portable'; if ($kind -eq 'installer') { $mode = 'installer' }
    $b['install'] = @{ mode = $mode; args = $null; elevate = $elevate; successCodes = @(0) }
    $b['uninstall'] = @{ match = $null; quiet = $null; msiProductCode = $null; userData = @(); purgeDefault = $false }
    return $b
}

function ConvertTo-KitV2Package($P) {
    $out = @{}
    foreach ($k in @($P.Keys)) { $out[$k] = $P[$k] }
    $builds = @()
    $leg = Get-Key $P 'legacy' $null
    if (($leg -is [System.Collections.IDictionary]) -and $null -ne (Get-Key $leg 'source' $null)) {
        $builds += ConvertTo-KitV2Build $P $P['source'] ([string]$P['format']) 'main' $KitOsWin10 $null
        $lf = [string](Get-Key $leg 'format' $P['format'])
        $builds += ConvertTo-KitV2Build $P $leg['source'] $lf 'legacy' $KitOsWin7 $KitOsLegMax
    } else {
        $min = $KitOsWin7; if ((Get-Key $P 'win7' 'ok') -eq 'no') { $min = $KitOsWin10 }
        $builds += ConvertTo-KitV2Build $P $P['source'] ([string]$P['format']) 'main' $min $null
    }
    $out['builds'] = $builds
    return $out
}

function ConvertTo-KitCatalogV2($V1) {
    $out = @{ format = $KitCatalogFormat; version = $KitCatalogVersion; release = '2.0.0'; migratedFrom = [string]$V1['version'] }
    foreach ($k in @($V1.Keys)) {
        if ($k -eq 'version' -or $k -eq 'format') { continue }
        if ($k -eq 'packages') {
            $pk = @(); foreach ($p in @($V1['packages'])) { $pk += ConvertTo-KitV2Package $p }
            $out['packages'] = $pk
        } else { $out[$k] = $V1[$k] }
    }
    return $out
}

# Reads a catalogue file: v2 as is, v1 converted in memory, anything else refused.
function Read-KitCatalog([string]$Path) {
    if (-not $Path) { $Path = Join-Path $CoreDir 'catalog.json' }
    $cat = ConvertFrom-KitJson (Read-KitText $Path)
    if (-not ($cat -is [System.Collections.IDictionary])) { throw "Catalogue is not a JSON object: $Path" }
    if ($cat.ContainsKey('format')) {
        if ([string]$cat['format'] -ne $KitCatalogFormat) { throw "Unknown catalogue format '$($cat['format'])' in $Path (expected $KitCatalogFormat)" }
        if ([string]$cat['version'] -ne [string]$KitCatalogVersion) { throw "Unsupported $KitCatalogFormat version '$($cat['version'])' in $Path (this kit reads $KitCatalogVersion)" }
        return ,$cat
    }
    if ([string](Get-Key $cat 'version' '') -match '^1\.') { return ,(ConvertTo-KitCatalogV2 $cat) }
    throw "Not a ServiceKit catalogue (no format, version '$($cat['version'])'): $Path"
}

function Get-Catalog { return Read-KitCatalog (Join-Path $CoreDir 'catalog.json') }

function Get-KitBuilds($Pkg) {
    $b = Get-Key $Pkg 'builds' $null
    if ($null -eq $b) { $b = (ConvertTo-KitV2Package $Pkg)['builds'] }
    return ,@($b)
}

# 'a.b[.c[.d]]' -> [version] a.b.c (the revision/UBR is ignored), $null when unreadable.
function ConvertTo-KitOsVersion($s) {
    if ($null -eq $s) { return $null }
    $m = [regex]::Match([string]$s, '^(\d+)\.(\d+)(?:\.(\d+))?')
    if (-not $m.Success) { return $null }
    $bn = 0; if ($m.Groups[3].Success) { $bn = [int]$m.Groups[3].Value }
    return (New-Object System.Version([int]$m.Groups[1].Value, [int]$m.Groups[2].Value, $bn))
}

# Build architectures a machine can run, best first. An x86 OS never gets x64.
function Get-KitArchOrder([string]$Arch, $Ver) {
    switch ($Arch) {
        'arm64' {
            if ($Ver -and $Ver -ge (New-Object System.Version(10, 0, 22000))) { return ,@('arm64', 'any', 'x64', 'x86') }
            return ,@('arm64', 'any', 'x86')
        }
        'x64' { return ,@('x64', 'any', 'x86') }
        'x86' { return ,@('x86', 'any') }
    }
    return ,@('any', 'x86')
}

# Picks the build of a package for an environment @{ version = '10.0.19045'; arch = 'x64|x86|arm64'; edition = ... }
# (Get-KitOS and Get-KitTargetEnv give this shape). $null when no build fits.
function Select-KitBuild($Pkg, $Env) {
    $ver = ConvertTo-KitOsVersion (Get-Key $Env 'version' $null)
    $arch = [string](Get-Key $Env 'arch' '')
    if (-not $arch) { if ((Get-Key $Env 'is64' $true) -eq $true) { $arch = 'x64' } else { $arch = 'x86' } }
    $edition = Get-Key $Env 'edition' $null
    $builds = Get-KitBuilds $Pkg
    foreach ($a in (Get-KitArchOrder $arch $ver)) {
        foreach ($b in $builds) {
            if ([string](Get-Key $b 'arch' 'any') -ne $a) { continue }
            if ($ver) {
                $min = ConvertTo-KitOsVersion (Get-Key $b 'minOs' $null)
                if ($min -and $ver -lt $min) { continue }
                $max = ConvertTo-KitOsVersion (Get-Key $b 'maxOs' $null)
                if ($max -and $ver -gt $max) { continue }
            }
            $eds = Get-Key $b 'editions' $null
            # editions[] may name the EditionID (Professional, EnterpriseS) or its family (pro, ltsc), see env.ps1.
            if ($eds -and $edition -and -not ((@($eds) -contains $edition) -or (@($eds) -contains (Get-KitEditionFamily ([string]$edition))))) { continue }
            return $b
        }
    }
    return $null
}

# The environment Setup builds for: 'auto' = this PC, 'modern' = Windows 10/11, 'legacy' = Windows 7/8.1 (this PC's
# arch), 'file' = a saved env.json of another PC ($EnvPath, default state\target-env.json). Every result carries
# legacyClass (Get-KitLegacyClass), archOrder and winget (true/false, $null = unknown).
# $LiveEnv (optional): this PC's parsed state\env.json, which adds edition and winget to 'auto'.
function Get-KitTargetEnv([string]$Target, $OS, [string]$EnvPath, $LiveEnv) {
    if (-not $OS) { $OS = Get-KitOS }
    $arch = [string](Get-Key $OS 'arch' 'x64')
    $r = $null
    if ($Target -eq 'file') {
        if (-not $EnvPath) { $EnvPath = Join-Path $StateDir 'target-env.json' }
        $r = ConvertTo-KitEnvTarget (Read-KitEnvFile $EnvPath) $EnvPath
    } elseif ($Target -eq 'legacy') { $r = @{ version = $KitOsWin7; arch = $arch; target = 'legacy'; winget = $false }
    } elseif ($Target -eq 'modern') { $r = @{ version = '10.0.19045'; arch = $arch; target = 'modern'; winget = $null }
    } else {
        $r = @{ version = [string](Get-Key $OS 'version' ''); arch = $arch; target = 'auto'; edition = (Get-Key $OS 'edition' $null); winget = $null }
        if ($LiveEnv) {
            $lt = ConvertTo-KitEnvTarget $LiveEnv ''
            if ($lt['edition']) { $r['edition'] = $lt['edition'] }
            $r['winget'] = $lt['winget']; $r['label'] = $lt['label']; $r['languageMode'] = $lt['languageMode']
        }
    }
    $vv = ConvertTo-KitOsVersion $r['version']
    $bn = 0; if ($vv) { $bn = $vv.Build }
    $r['build'] = $bn
    $r['legacyClass'] = Get-KitLegacyClass $bn
    $r['editionFamily'] = Get-KitEditionFamily ([string]$r['edition'])
    $r['archOrder'] = Get-KitArchOrder ([string]$r['arch']) $vv
    return $r
}

# A build as a list of parts; a single-source build is one part. Each part: @{ n; strip; subdir; sources }.
function Get-KitBuildParts($Build) {
    $parts = Get-Key $Build 'parts' $null
    if ($null -ne $parts) { return ,@($parts) }
    $one = @{ n = 1; strip = (Get-Key $Build 'strip' $null); subdir = (Get-Key $Build 'subdir' $null); sources = @(Get-Key $Build 'sources' @()) }
    return ,@($one)
}

# The first network rung (not a mirror, not the inbox), else the inbox rung: what -DryRun marks with *.
# Setup itself walks every rung in order (Get-KitPackagePart).
function Get-KitPrimarySource($Part) {
    $inbox = $null
    foreach ($s in @(Get-Key $Part 'sources' @())) {
        $t = [string](Get-Key $s 'type' 'url')
        if ($t -eq 'mirror') { continue }
        if ($t -eq 'inbox' -or $t -eq 'manual') { if (-not $inbox) { $inbox = $s }; continue }
        return $s
    }
    return $inbox
}

function Get-KitPartInbox($Part) {
    foreach ($s in @(Get-Key $Part 'sources' @())) {
        $t = [string](Get-Key $s 'type' 'url')
        if ($t -eq 'inbox' -or $t -eq 'manual') { $r = Get-Key $s 'inbox' $null; if ($r) { return [string]$r } }
    }
    return $null
}

# ---------------------------------------------------------------- Mirrors (core/mirrors.json)
function Read-KitMirrors([string]$Path) {
    if (-not $Path) { $Path = Join-Path $CoreDir 'mirrors.json' }
    $map = @{}
    if (-not (Test-Path $Path)) { return $map }
    $m = ConvertFrom-KitJson (Read-KitText $Path)
    if ([string](Get-Key $m 'format' '') -ne 'vrg-kit-mirrors') { throw "Unknown mirrors format '$(Get-Key $m 'format' '')' in $Path" }
    if ([string](Get-Key $m 'version' '') -ne '1') { throw "Unsupported vrg-kit-mirrors version '$($m['version'])' in $Path" }
    foreach ($x in @(Get-Key $m 'mirrors' @())) { $map[[string]$x['id']] = $x }
    return $map
}

# A mirror rung -> @{ url; file; path; local } at {base}/{pkgId}/{version|latest}/{file}.
# Throws 'SKIP: <reason>' when the mirror is disabled (empty base) or the file is not there.
function Resolve-KitMirror($Src, [string]$PkgId, $Build, $Part, $Mirrors) {
    if ($null -eq $Mirrors) { $Mirrors = Read-KitMirrors }
    $mid = [string](Get-Key $Src 'mirror' '')
    if (-not $Mirrors.ContainsKey($mid)) { throw "SKIP: unknown mirror '$mid'" }
    $base = [string](Get-Key $Mirrors[$mid] 'base' '')
    if (-not $base) { throw "SKIP: mirror '$mid' is disabled (no base)" }
    $base = $base.Replace('{kit}', $KitRoot)
    $ver = [string](Get-Key $Build 'version' ''); if (-not $ver) { $ver = 'latest' }
    $file = [string](Get-Key $Src 'file' '')
    if ($base -match '^https?://') {
        if (-not $file) { throw "SKIP: mirror '$mid' needs a file name for $PkgId" }
        $u = $base.TrimEnd('/') + '/' + $PkgId + '/' + $ver + '/' + [System.Uri]::EscapeDataString($file)
        return @{ url = $u; file = $file; path = $null; local = $false }
    }
    $dir = Join-Path (Join-Path ($base.Replace('/', '\')) $PkgId) $ver
    if (-not (Test-Path -LiteralPath $dir)) { throw "SKIP: no folder $dir" }
    if ($file) {
        $fp = Join-Path $dir $file
        if (Test-Path -LiteralPath $fp) { return @{ url = $null; file = $file; path = $fp; local = $true } }
        throw "SKIP: $file is not in $dir"
    }
    $files = @(Get-ChildItem -LiteralPath $dir -Force -ErrorAction SilentlyContinue | Where-Object { -not $_.PSIsContainer } | Sort-Object LastWriteTime -Descending)
    $rx = Get-KitPartInbox $Part
    foreach ($f in $files) { if (-not $rx -or $f.Name -match $rx) { return @{ url = $null; file = $f.Name; path = $f.FullName; local = $true } } }
    throw "SKIP: no matching file in $dir"
}

# One-line description of a source rung for logs and the dry run.
function Get-KitSourceLabel($Src) {
    $t = [string](Get-Key $Src 'type' 'url')
    switch ($t) {
        'url'           { return 'url ' + (Get-Key $Src 'url' '') }
        'github'        { return 'github-latest ' + (Get-Key $Src 'repo' '') + ' /' + (Get-Key $Src 'asset' '') + '/' }
        'github-latest' { return 'github-latest ' + (Get-Key $Src 'repo' '') + ' /' + (Get-Key $Src 'asset' '') + '/' }
        'github-tag'    { return 'github-tag ' + (Get-Key $Src 'repo' '') + '@' + (Get-Key $Src 'tag' '') + ' ' + (Get-Key $Src 'asset' '') }
        'scrape'        { return 'scrape ' + (Get-Key $Src 'page' '') }
        'sfrss'         { return 'sfrss ' + (Get-Key $Src 'project' '') + ' /' + (Get-Key $Src 'regex' '') + '/' }
        'mirror'        { return 'mirror ' + (Get-Key $Src 'mirror' '') }
        'winget'        { return 'winget ' + (Get-Key $Src 'id' '') }
        'scoop-manifest' { return 'scoop-manifest ' + (Get-Key $Src 'manifest' '') }
        'archive-org'   { $u = Get-Key $Src 'url' $null; if (-not $u) { $u = [string](Get-Key $Src 'item' '') + '/' + (Get-Key $Src 'file' '') }; return 'archive-org ' + $u }
        'wayback'       { return 'wayback ' + (Get-Key $Src 'url' '') }
        'inbox'         { return 'inbox /' + (Get-Key $Src 'inbox' '') + '/' }
        'manual'        { return 'inbox /' + (Get-Key $Src 'inbox' '') + '/' }
    }
    return $t
}

# ---------------------------------------------------------------- System facts
function Get-KitOS {
    $v = [Environment]::OSVersion.Version
    $isWin = ([Environment]::OSVersion.Platform -eq 'Win32NT')
    $legacyClass = $null; if ($isWin) { $legacyClass = Get-KitLegacyClass $v.Build }    # env.ps1: < 9200 win7, < 10240 win81
    $legacy = ($null -ne $legacyClass)
    $edition = $null
    if ($isWin) { try { $edition = [string](Get-ItemProperty -Path 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion' -Name EditionID -ErrorAction Stop).EditionID } catch { } }
    $is64 = ([IntPtr]::Size -eq 8) -or ($env:PROCESSOR_ARCHITEW6432 -ne $null)
    $admin = $false
    if ($isWin) {
        try {
            $id = [Security.Principal.WindowsIdentity]::GetCurrent()
            $admin = (New-Object Security.Principal.WindowsPrincipal($id)).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
        } catch { }
    }
    $name = 'Windows ' + $v.ToString()
    if ($isWin) {
        try { $name = (Get-WmiObject Win32_OperatingSystem -ErrorAction Stop).Caption } catch { }
    } else { $name = [Environment]::OSVersion.VersionString }
    # Native OS architecture (a 32-bit or emulated process still sees the real one in the registry).
    $pa = $env:PROCESSOR_ARCHITEW6432
    if (-not $pa) { $pa = $env:PROCESSOR_ARCHITECTURE }
    if ($isWin) {
        try {
            $r = (Get-ItemProperty -Path 'HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Environment' -Name PROCESSOR_ARCHITECTURE -ErrorAction Stop).PROCESSOR_ARCHITECTURE
            if ($r) { $pa = $r }
        } catch { }
    }
    $arch = 'x86'
    if ("$pa" -match 'ARM64') { $arch = 'arm64' } elseif ("$pa" -match 'AMD64|IA64') { $arch = 'x64' } elseif (-not $pa -and $is64) { $arch = 'x64' }
    return @{ version = $v.ToString(); major = $v.Major; minor = $v.Minor; build = $v.Build; legacy = $legacy; legacyClass = $legacyClass; edition = $edition;
              is64 = $is64; arch = $arch; admin = $admin; windows = $isWin; name = "$name"; ps = $PSVersionTable.PSVersion.ToString() }
}

# ---------------------------------------------------------------- Logging
$script:LogFile = Join-Path $LogsDir ('kit-' + (Get-Date -Format 'yyyyMMdd') + '.log')
function Write-KitLog([string]$Msg, [string]$Level = 'INFO') {
    $line = (Get-Date -Format 'HH:mm:ss') + ' [' + $Level + '] ' + $Msg
    try { Add-Content -Path $script:LogFile -Value $line -Encoding UTF8 } catch { }
    return $line
}

# ---------------------------------------------------------------- Networking
function Set-KitTls {
    # 3072 = TLS 1.2, 768 = TLS 1.1, 192 = TLS 1.0. Numeric so it works on old .NET too.
    try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType] (3072 -bor 768 -bor 192) ; return $true }
    catch { try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType] 3072; return $true } catch { return $false } }
}
$script:TlsOk = Set-KitTls

# Transport ladder switches (SK-2). A caller (or a test) may change them after dot-sourcing kit.ps1;
# a separate Setup process takes them from the VRG_KIT_* environment variables below.
#   http      HttpWebRequest stream into <file>.part, Range resume, $KitHttpTries tries, $KitRetryDelays seconds between them
#   curl      curl.exe -fL -C - --retry $KitCurlRetry (System32, or core\bin\curl.exe on Windows 7 / 8.1)
#   bits      Start-BitsTransfer, interactive sessions only (BITS fails under services / SYSTEM / remoting)
#   bitsadmin the same service through bitsadmin.exe, exit code and size checked
#   certutil  off unless $KitAllowCertutil (a well-known flagged downloader)
function Get-KitEnvNumbers([string]$Text, $Default) {
    if (-not $Text) { return ,$Default }
    $out = @(); foreach ($x in ($Text -split '[,; ]+')) { if ($x -ne '') { $out += [double]$x } }
    return ,$out
}
$KitNoHttp        = ($env:VRG_KIT_NOHTTP -eq '1')
$KitNoCurl        = ($env:VRG_KIT_NOCURL -eq '1')
$KitNoBits        = ($env:VRG_KIT_NOBITS -eq '1')
$KitAllowCertutil = ($env:VRG_KIT_CERTUTIL -eq '1')
$KitTransports    = @('http', 'curl', 'bits', 'bitsadmin', 'certutil')   # the order tried; a test may narrow it
$KitHttpTries     = 3
$KitRetryDelays   = Get-KitEnvNumbers $env:VRG_KIT_RETRY_DELAYS @(2, 5, 15)
$KitCurlRetry     = 3; if ($env:VRG_KIT_CURL_RETRY) { $KitCurlRetry = [int]$env:VRG_KIT_CURL_RETRY }
$KitBitsTimeout   = 120; if ($env:VRG_KIT_BITS_TIMEOUT) { $KitBitsTimeout = [int]$env:VRG_KIT_BITS_TIMEOUT }   # seconds without progress
$KitTimeoutMs     = 60000
$KitInteractive   = $null; if ($env:VRG_KIT_INTERACTIVE) { $KitInteractive = ($env:VRG_KIT_INTERACTIVE -eq '1') }
$KitCurlExe       = $env:VRG_KIT_CURL     # explicit curl.exe (tests); empty = look it up

function Wait-KitSeconds($Seconds) {
    $ms = [int]([double]$Seconds * 1000)
    if ($ms -gt 0) { Start-Sleep -Milliseconds $ms }
}

function Test-KitInteractive {
    if ($null -ne $KitInteractive) { return [bool]$KitInteractive }
    try { return [Environment]::UserInteractive } catch { return $false }
}

# curl.exe: the explicit one, else Windows' own (10 1803+), else a bundled core\bin\curl.exe (Windows 7 / 8.1).
function Get-CurlExe {
    if ($KitCurlExe) { if (Test-Path -LiteralPath $KitCurlExe) { return $KitCurlExe }; return $null }
    if ($env:SystemRoot) {
        $c = Join-Path $env:SystemRoot 'System32\curl.exe'
        if (Test-Path $c) { return $c }
    }
    $b = Join-Path $BinDir 'curl.exe'
    if (Test-Path $b) { return $b }
    return $null
}

function Get-KitWebString([string]$Url, [string]$UA = $KitUA) {
    try {
        $wc = New-Object System.Net.WebClient
        $wc.Headers.Add('User-Agent', $UA)
        $wc.Encoding = [System.Text.Encoding]::UTF8
        return $wc.DownloadString($Url)
    } catch {
        $err = $_.Exception.Message
        $curl = $null; if (-not $KitNoCurl) { $curl = Get-CurlExe }
        if ($curl) {
            $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
            # -f: an HTTP error page is a failure, not the text we asked for.
            $out = & $curl -fsSL -A $UA $Url 2>$null
            $code = $LASTEXITCODE
            $ErrorActionPreference = $old
            if ($code -eq 0 -and $out) { return ($out -join "`n") }
        }
        throw "Web request failed: $Url ($err)"
    }
}

# The HTTP status inside a (wrapped) WebException, 0 when there is none.
function Get-KitWebStatus($Ex) {
    $e = $Ex
    while ($e) {
        if ($e -is [System.Net.WebException]) {
            if ($e.Response) { try { return [int]$e.Response.StatusCode } catch { } }
            return 0
        }
        $e = $e.InnerException
    }
    return 0
}

function Get-KitWebReason($Ex) {
    $e = $Ex
    while ($e) {
        if ($e -is [System.Net.WebException]) {
            if ($e.Response) {
                $d = ''; try { $d = [string]$e.Response.StatusDescription } catch { }
                return ('HTTP ' + (Get-KitWebStatus $e) + ' ' + $d).Trim()
            }
            return ([string]$e.Status + ': ' + $e.Message)
        }
        if (-not $e.InnerException) { return $e.Message }
        $e = $e.InnerException
    }
    return 'unknown error'
}

# 4xx answers do not change on a retry or another transport (408 timeout and 429 rate limit do).
function Test-KitPermanentStatus([int]$Code) { return ($Code -ge 400 -and $Code -lt 500 -and $Code -ne 408 -and $Code -ne 429) }

# <file>.part.src: line 1 = the URL the .part came from, line 2 = the server's validator (strong ETag or Last-Modified).
function Read-KitPartMark([string]$Mark) {
    $u = ''; $v = ''
    if (Test-Path -LiteralPath $Mark) {
        try {
            $l = @((Read-KitText $Mark) -split "`r?`n")
            if ($l.Count -gt 0) { $u = ([string]$l[0]).Trim() }
            if ($l.Count -gt 1) { $v = ([string]$l[1]).Trim() }
        } catch { }
    }
    return @{ url = $u; validator = $v }
}
function Get-KitPartValidator([string]$Mark) { return [string](Read-KitPartMark $Mark)['validator'] }

# One HttpWebRequest try into $Tmp; continues an existing $Tmp with a Range request.
# Returns @{ ok; reason; permanent; code }.
function Invoke-KitHttpTry([string]$Url, [string]$Tmp, [scriptblock]$OnProgress, [string]$UA) {
    $have = [long]0
    if (Test-Path -LiteralPath $Tmp) { $have = [long](Get-Item -LiteralPath $Tmp).Length }
    $resp = $null; $in = $null; $fs = $null
    try {
        $req = [System.Net.HttpWebRequest]::Create($Url)
        $req.UserAgent = $UA
        $req.AllowAutoRedirect = $true
        $req.MaximumAutomaticRedirections = 20
        $req.Timeout = $KitTimeoutMs
        $req.ReadWriteTimeout = 2 * $KitTimeoutMs
        $mark = $Tmp + '.src'
        if ($have -gt 0) {
            if ($have -le [int]::MaxValue) { $req.AddRange([int]$have) } else { $req.AddRange([long]$have) }   # AddRange(long) needs .NET 4
            # If-Range: when the file on the server changed since the .part began, the server sends it whole (200).
            $val = Get-KitPartValidator $mark
            if ($val) { try { $req.Headers.Add('If-Range', $val) } catch { } }
        }
        try { $resp = $req.GetResponse() } catch {
            $code = Get-KitWebStatus $_.Exception
            if ($code -eq 416 -and $have -gt 0) {
                Remove-Item -LiteralPath $Tmp -Force -ErrorAction SilentlyContinue
                return @{ ok = $false; reason = 'HTTP 416 on resume, starting over'; permanent = $false; code = 416 }
            }
            return @{ ok = $false; reason = (Get-KitWebReason $_.Exception); permanent = (Test-KitPermanentStatus $code); code = $code }
        }
        $code = [int]$resp.StatusCode
        $mode = [System.IO.FileMode]::Create
        $start = [long]0
        if ($have -gt 0 -and $code -eq 206) {
            $cr = [string]$resp.Headers['Content-Range']
            $m = [regex]::Match($cr, 'bytes\s+(\d+)-')
            if ($m.Success -and [long]$m.Groups[1].Value -eq $have) { $mode = [System.IO.FileMode]::Append; $start = $have }
            else {
                Remove-Item -LiteralPath $Tmp -Force -ErrorAction SilentlyContinue
                return @{ ok = $false; reason = "resume answered with the wrong range ($cr), starting over"; permanent = $false; code = 206 }
            }
        }
        if ($start -eq 0) {
            # A fresh file: remember the URL and the server's validator, so a later resume can send If-Range.
            $v = ''
            $et = [string]$resp.Headers['ETag']; $lm = [string]$resp.Headers['Last-Modified']
            if ($et -and -not $et.StartsWith('W/')) { $v = $et } elseif ($lm) { $v = $lm }
            try { Write-KitText $mark ($Url + "`n" + $v) } catch { }
        }
        $len = [long]$resp.ContentLength
        $total = [long]-1; if ($len -ge 0) { $total = $len + $start }
        $in = $resp.GetResponseStream()
        $fs = New-Object System.IO.FileStream($Tmp, $mode)
        $buf = New-Object byte[] 262144
        $done = $start; $last = [DateTime]::MinValue
        while (($n = $in.Read($buf, 0, $buf.Length)) -gt 0) {
            $fs.Write($buf, 0, $n); $done += $n
            if ($OnProgress -and (([DateTime]::Now - $last).TotalMilliseconds -gt 250)) { & $OnProgress $done $total; $last = [DateTime]::Now }
        }
        if ($OnProgress) { & $OnProgress $done $total }
        if ($total -ge 0 -and $done -lt $total) {
            return @{ ok = $false; reason = "connection closed after $done of $total bytes"; permanent = $false; code = $code }
        }
        return @{ ok = $true; reason = ''; permanent = $false; code = $code }
    } catch {
        return @{ ok = $false; reason = ('transfer broke off: ' + (Get-KitWebReason $_.Exception)); permanent = $false; code = 0 }
    } finally {
        if ($fs) { try { $fs.Close() } catch { } }
        if ($in) { try { $in.Close() } catch { } }
        if ($resp) { try { $resp.Close() } catch { } }
    }
}

function Invoke-KitHttpTransport([string]$Url, [string]$Tmp, [scriptblock]$OnProgress, [string]$UA) {
    $reasons = @(); $r = $null
    for ($i = 0; $i -lt $KitHttpTries; $i++) {
        if ($i -gt 0) {
            $d = 0; $dl = @($KitRetryDelays)
            if ($dl.Count -gt 0) { if ($i - 1 -lt $dl.Count) { $d = $dl[$i - 1] } else { $d = $dl[$dl.Count - 1] } }
            Wait-KitSeconds $d
        }
        $r = Invoke-KitHttpTry $Url $Tmp $OnProgress $UA
        if ($r['ok']) { return $r }
        $reasons += ('try ' + ($i + 1) + ': ' + $r['reason'])
        if ($r['permanent']) { break }
    }
    return @{ ok = $false; reason = ($reasons -join '; '); permanent = $r['permanent'] }
}

function Invoke-KitCurlTransport([string]$Url, [string]$Tmp, [string]$UA) {
    $curl = Get-CurlExe
    if (-not $curl) { return @{ ok = $false; skip = $true; reason = 'curl.exe not found (Windows 10 1803+, or put curl.exe in core\bin)' } }
    $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    $code = 0; $msg = ''
    for ($k = 0; $k -lt 2; $k++) {
        $a = @('-fL', '-sS', '-C', '-', '--retry', [string]$KitCurlRetry, '--connect-timeout', '30', '-A', $UA, '-o', $Tmp, $Url)
        $o = @(& $curl $a 2>&1)
        $code = $LASTEXITCODE
        $msg = (($o | ForEach-Object { [string]$_ }) -join ' ').Trim()
        if ($code -eq 33 -and $k -eq 0) { Remove-Item -LiteralPath $Tmp -Force -ErrorAction SilentlyContinue; continue }   # server refused the resume range
        break
    }
    $ErrorActionPreference = $old
    if ($code -eq 0 -and (Test-Path -LiteralPath $Tmp)) { return @{ ok = $true; reason = '' } }
    $perm = $false
    $m = [regex]::Match($msg, 'error: (\d{3})')
    if ($code -eq 22 -and $m.Success) { $perm = Test-KitPermanentStatus ([int]$m.Groups[1].Value) }
    if (-not $msg) { $msg = 'no message' }
    return @{ ok = $false; reason = ('curl exit ' + $code + ': ' + $msg); permanent = $perm }
}

function Invoke-KitBitsTransport([string]$Url, [string]$Tmp) {
    if (-not (Test-KitInteractive)) { return @{ ok = $false; skip = $true; reason = 'BITS needs an interactive session' } }
    try { Import-Module BitsTransfer -ErrorAction Stop } catch { return @{ ok = $false; skip = $true; reason = 'BitsTransfer module missing' } }
    if (Test-Path -LiteralPath $Tmp) { Remove-Item -LiteralPath $Tmp -Force }
    $job = $null
    try {
        $job = Start-BitsTransfer -Source $Url -Destination $Tmp -Asynchronous -Priority Foreground -DisplayName 'ServiceKit' -ErrorAction Stop
        $lastBytes = [long]-1; $lastMove = [DateTime]::Now
        while ($true) {
            $st = [string]$job.JobState
            if ($st -eq 'Transferred') { Complete-BitsTransfer -BitsJob $job -ErrorAction Stop; $job = $null; return @{ ok = $true; reason = '' } }
            if ($st -eq 'Error' -or $st -eq 'TransientError' -or $st -eq 'Cancelled') {
                $why = ''; try { $why = ([string]$job.ErrorDescription).Trim() } catch { }
                try { $why = ('0x' + ('{0:X8}' -f ([long]$job.InternalErrorCode -band 0xFFFFFFFFL)) + ' ' + $why).Trim() } catch { }
                return @{ ok = $false; reason = ('BITS ' + $st + ': ' + $why) }
            }
            $b = [long]0; try { $b = [long]$job.BytesTransferred } catch { }
            if ($b -ne $lastBytes) { $lastBytes = $b; $lastMove = [DateTime]::Now }
            if (([DateTime]::Now - $lastMove).TotalSeconds -gt $KitBitsTimeout) { return @{ ok = $false; reason = ('BITS made no progress for ' + $KitBitsTimeout + ' s (' + $st + ')') } }
            Start-Sleep -Milliseconds 250
        }
    } catch {
        return @{ ok = $false; reason = ('BITS: ' + $_.Exception.Message) }
    } finally {
        if ($job) { try { Remove-BitsTransfer -BitsJob $job -ErrorAction SilentlyContinue } catch { } }
    }
}

function Invoke-KitBitsAdmin([string[]]$ArgList) {
    $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    $o = @(& bitsadmin.exe $ArgList 2>&1)
    $code = $LASTEXITCODE
    $ErrorActionPreference = $old
    return @{ code = $code; out = (($o | ForEach-Object { [string]$_ }) -join "`n").Trim() }
}

function Invoke-KitBitsadminTransport([string]$Url, [string]$Tmp) {
    if (-not (Test-KitInteractive)) { return @{ ok = $false; skip = $true; reason = 'bitsadmin needs an interactive session' } }
    if (-not ($env:SystemRoot -and (Test-Path (Join-Path $env:SystemRoot 'System32\bitsadmin.exe')))) { return @{ ok = $false; skip = $true; reason = 'bitsadmin.exe not found' } }
    if (Test-Path -LiteralPath $Tmp) { Remove-Item -LiteralPath $Tmp -Force }
    $job = 'ServiceKit-' + [guid]::NewGuid().ToString('N').Substring(0, 12)
    $r = Invoke-KitBitsAdmin @('/rawreturn', '/create', '/download', $job)
    if ($r['code'] -ne 0) { return @{ ok = $false; reason = ('bitsadmin /create exit ' + $r['code'] + ': ' + $r['out']) } }
    $fail = $null
    try {
        foreach ($step in @(@('/rawreturn', '/addfile', $job, $Url, $Tmp), @('/rawreturn', '/setpriority', $job, 'FOREGROUND'),
                            @('/rawreturn', '/setnoprogresstimeout', $job, [string]$KitBitsTimeout), @('/rawreturn', '/resume', $job))) {
            $r = Invoke-KitBitsAdmin $step
            if ($r['code'] -ne 0) { $fail = ('bitsadmin ' + $step[1] + ' exit ' + $r['code'] + ': ' + $r['out']); break }
        }
        $lastBytes = ''; $lastMove = [DateTime]::Now
        while (-not $fail) {
            $st = (Invoke-KitBitsAdmin @('/rawreturn', '/getstate', $job))['out']
            $m = [regex]::Match($st, 'TRANSIENT_ERROR|ERROR|TRANSFERRED|ACKNOWLEDGED|CANCELLED|QUEUED|CONNECTING|TRANSFERRING|SUSPENDED')
            $st = ''; if ($m.Success) { $st = $m.Value }
            if ($st -eq 'TRANSFERRED') {
                $tot = (Invoke-KitBitsAdmin @('/rawreturn', '/getbytestotal', $job))['out']
                $r = Invoke-KitBitsAdmin @('/rawreturn', '/complete', $job)
                if ($r['code'] -ne 0) { $fail = ('bitsadmin /complete exit ' + $r['code'] + ': ' + $r['out']); break }
                $job = $null
                if (-not (Test-Path -LiteralPath $Tmp)) { $fail = 'bitsadmin reported success but wrote no file'; break }
                $len = [long](Get-Item -LiteralPath $Tmp).Length
                if ($len -le 0) { $fail = 'bitsadmin wrote an empty file'; break }
                if ($tot -match '^\d+$' -and [long]$tot -gt 0 -and [long]$tot -ne $len) { $fail = "bitsadmin wrote $len of $tot bytes"; break }
                return @{ ok = $true; reason = '' }
            }
            if ($st -eq 'ERROR' -or $st -eq 'TRANSIENT_ERROR' -or $st -eq 'CANCELLED' -or $st -eq 'ACKNOWLEDGED') {
                $e = (Invoke-KitBitsAdmin @('/rawreturn', '/geterror', $job))['out']
                $fail = ('bitsadmin ' + $st + ': ' + (($e -split "`n") -join ' ')); break
            }
            $b = (Invoke-KitBitsAdmin @('/rawreturn', '/getbytestransferred', $job))['out']
            if ($b -ne $lastBytes) { $lastBytes = $b; $lastMove = [DateTime]::Now }
            if (([DateTime]::Now - $lastMove).TotalSeconds -gt $KitBitsTimeout) { $fail = ('bitsadmin made no progress for ' + $KitBitsTimeout + ' s (' + $st + ')'); break }
            Start-Sleep -Milliseconds 300
        }
    } finally {
        if ($job) { [void](Invoke-KitBitsAdmin @('/rawreturn', '/cancel', $job)) }
    }
    if (Test-Path -LiteralPath $Tmp) { Remove-Item -LiteralPath $Tmp -Force -ErrorAction SilentlyContinue }
    return @{ ok = $false; reason = $fail }
}

function Invoke-KitCertutilTransport([string]$Url, [string]$Tmp) {
    if (-not $KitAllowCertutil) { return @{ ok = $false; skip = $true; reason = 'certutil is off (opt-in: $KitAllowCertutil)' } }
    if (Test-Path -LiteralPath $Tmp) { Remove-Item -LiteralPath $Tmp -Force }
    $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    $o = @(& certutil.exe -urlcache -split -f $Url $Tmp 2>&1)
    $code = $LASTEXITCODE
    [void](& certutil.exe -urlcache $Url delete 2>&1)
    $ErrorActionPreference = $old
    if ($code -eq 0 -and (Test-Path -LiteralPath $Tmp) -and (Get-Item -LiteralPath $Tmp).Length -gt 0) { return @{ ok = $true; reason = '' } }
    if (Test-Path -LiteralPath $Tmp) { Remove-Item -LiteralPath $Tmp -Force -ErrorAction SilentlyContinue }
    return @{ ok = $false; reason = ('certutil exit ' + $code + ': ' + ((($o | ForEach-Object { [string]$_ }) -join ' ').Trim())) }
}

# Checks a file against what the build says about it. $null = fine, else @{ reason; content }
# (content = the bytes themselves are wrong, so another transport for the same URL will not help).
function Test-KitFile([string]$Path, $Expect, [string]$Name) {
    if (-not (Test-Path -LiteralPath $Path)) { return @{ reason = 'file missing'; content = $false } }
    if (-not $Name) { $Name = $Path }
    $len = [long](Get-Item -LiteralPath $Path).Length
    $size = Get-Key $Expect 'size' $null
    if ($size -and [double]$size -gt 0) {
        if ([double]$len -ne [double]$size) { return @{ reason = "size $len bytes, the catalogue says $size"; content = ($len -gt [double]$size) } }
    } elseif ($len -le 0) { return @{ reason = 'empty file (0 bytes)'; content = $false } }
    # An HTML page saved under an archive / program name: a mirror picker, a login wall or an error page.
    $head = New-Object byte[] 512
    $fs = [System.IO.File]::OpenRead($Path)
    try { $read = $fs.Read($head, 0, 512) } finally { $fs.Close() }
    $txt = [System.Text.Encoding]::ASCII.GetString($head, 0, $read).TrimStart().ToLower()
    if (($Name -match '\.(zip|7z|exe|msi|iso|msix|cab|img)$') -and ($txt.StartsWith('<!doctype html') -or $txt.StartsWith('<html') -or $txt.StartsWith('<?xml') -or $txt.StartsWith('<head'))) {
        return @{ reason = 'the server sent a web page instead of the file (download page changed or needs a click)'; content = $true }
    }
    $sha = [string](Get-Key $Expect 'sha256' '')
    if ($sha) {
        $got = Get-KitHash $Path
        if ($got -ne $sha.ToLower()) { return @{ reason = ('SHA-256 mismatch: got ' + $got.Substring(0, 16) + '..., the catalogue says ' + $sha.ToLower().Substring(0, [Math]::Min(16, $sha.Length)) + '...'); content = $true } }
    }
    $signer = [string](Get-Key $Expect 'signer' '')
    $isPe = ($read -ge 2 -and $head[0] -eq 0x4D -and $head[1] -eq 0x5A)
    $isOle = ($read -ge 4 -and $head[0] -eq 0xD0 -and $head[1] -eq 0xCF -and $head[2] -eq 0x11 -and $head[3] -eq 0xE0)   # .msi
    if ($signer -and ($isPe -or $isOle)) {
        $sg = Get-KitSigner $Path
        if ($sg['status'] -ne 'Valid') { return @{ reason = ('Authenticode signature ' + $sg['status'] + ', expected a valid one from ' + $signer); content = $true } }
        if ($sg['signer'] -ne $signer) { return @{ reason = ('signed by "' + $sg['signer'] + '", the catalogue says "' + $signer + '"'); content = $true } }
    }
    return $null
}

# Downloads $Url to $OutFile through the transport ladder (http -> curl -> bits -> bitsadmin -> certutil);
# every attempt is checked with Test-KitFile before <file>.part becomes the file. Never throws.
# Returns @{ ok; transport; attempts = @( @{ transport; reason; skipped } ) }.
function Invoke-KitFetch([string]$Url, [string]$OutFile, [scriptblock]$OnProgress, [string]$UA = $KitUA, $Expect = $null) {
    if (-not $UA) { $UA = $KitUA }
    $tmp = $OutFile + '.part'; $mark = $OutFile + '.part.src'
    # A .part left by an earlier run is continued only when it came from the same URL AND the bytes can be proven to
    # belong together: a validator for If-Range (the server re-sends the whole file when it changed) or a catalogue
    # SHA-256. Without either, a 'latest' URL that moved on would be glued onto the old half.
    $pm = Read-KitPartMark $mark
    if (Test-Path -LiteralPath $tmp) {
        $sha = [string](Get-Key $Expect 'sha256' '')
        if ($pm['url'] -ne $Url -or (-not $pm['validator'] -and -not $sha)) {
            Remove-Item -LiteralPath $tmp -Force; $pm = @{ url = $Url; validator = '' }
        }
    } else { $pm = @{ url = $Url; validator = '' } }
    try { Write-KitText $mark ($Url + "`n" + $pm['validator']) } catch { }
    $att = @()
    foreach ($t in @($KitTransports)) {
        $r = $null
        switch ($t) {
            'http'      { if ($KitNoHttp) { $r = @{ ok = $false; skip = $true; reason = 'turned off' } } else { $r = Invoke-KitHttpTransport $Url $tmp $OnProgress $UA } }
            'curl'      { if ($KitNoCurl) { $r = @{ ok = $false; skip = $true; reason = 'turned off' } } else { $r = Invoke-KitCurlTransport $Url $tmp $UA } }
            'bits'      { if ($KitNoBits) { $r = @{ ok = $false; skip = $true; reason = 'turned off' } } else { $r = Invoke-KitBitsTransport $Url $tmp } }
            'bitsadmin' { if ($KitNoBits) { $r = @{ ok = $false; skip = $true; reason = 'turned off' } } else { $r = Invoke-KitBitsadminTransport $Url $tmp } }
            'certutil'  { $r = Invoke-KitCertutilTransport $Url $tmp }
        }
        if ($r['ok']) {
            $bad = Test-KitFile $tmp $Expect $OutFile
            if (-not $bad) {
                if (Test-Path -LiteralPath $OutFile) { Remove-Item -LiteralPath $OutFile -Force }
                Move-Item -LiteralPath $tmp -Destination $OutFile -Force
                Remove-Item -LiteralPath $mark -Force -ErrorAction SilentlyContinue
                $att += @{ transport = $t; reason = ''; skipped = $false; ok = $true }
                return @{ ok = $true; transport = $t; attempts = $att }
            }
            $att += @{ transport = $t; reason = $bad['reason']; skipped = $false; ok = $false }
            Write-KitLog ("$t $Url : " + $bad['reason']) 'WARN' | Out-Null
            Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue
            if ($bad['content']) { break }      # the same bytes would come over any transport
            continue
        }
        $att += @{ transport = $t; reason = [string]$r['reason']; skipped = [bool]$r['skip']; ok = $false }
        if (-not $r['skip']) { Write-KitLog ("$t failed ($($r['reason'])): $Url") 'WARN' | Out-Null }
        if ($r['permanent']) { break }          # 404 / 403 / 410: the server said no, every transport would hear the same
    }
    return @{ ok = $false; transport = $null; attempts = $att }
}

function Format-KitAttempts($Attempts) {
    $s = @()
    foreach ($a in @($Attempts)) {
        if ($null -eq $a -or $a['ok'] -or $a['skipped']) { continue }
        $p = ''
        if (Get-Key $a 'rung' $null) { $p = [string]$a['rung'] + ' ' }
        if (Get-Key $a 'transport' $null) { $p += [string]$a['transport'] + ': ' }
        $s += ($p + [string]$a['reason'])
    }
    return ($s -join ' | ')
}

# Kept for callers that want an exception (7-Zip bootstrap): throws with every attempt's reason.
function Invoke-KitDownload([string]$Url, [string]$OutFile, [scriptblock]$OnProgress, [string]$UA = $KitUA, $Expect = $null) {
    $r = Invoke-KitFetch $Url $OutFile $OnProgress $UA $Expect
    if (-not $r['ok']) { throw ('Download failed: ' + (Format-KitAttempts $r['attempts'])) }
}

# ---------------------------------------------------------------- Source resolution
function Resolve-RelativeUrl([string]$Found, [string]$Base) {
    if ($Found -match '^https?://') { return $Found }
    if ($Found.StartsWith('//')) { return 'https:' + $Found }
    $u = New-Object System.Uri((New-Object System.Uri($Base)), $Found)
    return $u.AbsoluteUri
}

function Resolve-GitHubAsset([string]$Repo, [string]$Pattern) {
    $api = "https://api.github.com/repos/$Repo/releases/latest"
    try {
        $rel = ConvertFrom-KitJson (Get-KitWebString $api)
        foreach ($a in @($rel['assets'])) {
            if ($a['name'] -match $Pattern) { return @{ url = $a['browser_download_url']; file = $a['name']; version = $rel['tag_name'] } }
        }
    } catch { Write-KitLog "GitHub API unavailable for $Repo, using release page" 'WARN' | Out-Null }
    # Fallback without the API (rate limit): read the release page's asset list.
    $tag = $null
    try {
        $req = [System.Net.HttpWebRequest]::Create("https://github.com/$Repo/releases/latest")
        $req.UserAgent = $KitUA; $req.AllowAutoRedirect = $false
        $resp = $req.GetResponse(); $loc = $resp.Headers['Location']; $resp.Close()
        if ($loc) { $tag = $loc.Substring($loc.LastIndexOf('/') + 1) }
    } catch {
        $r = $_.Exception.InnerException
        if ($r -and $r.Response) { $loc = $r.Response.Headers['Location']; if ($loc) { $tag = $loc.Substring($loc.LastIndexOf('/') + 1) } }
    }
    if ($tag) {
        $html = Get-KitWebString "https://github.com/$Repo/releases/expanded_assets/$tag"
        foreach ($m in [regex]::Matches($html, 'href="(/[^"]+/releases/download/[^"]+)"')) {
            $path = $m.Groups[1].Value
            $name = [System.Uri]::UnescapeDataString($path.Substring($path.LastIndexOf('/') + 1))
            if ($name -match $Pattern) { return @{ url = 'https://github.com' + $path; file = $name; version = $tag } }
        }
    }
    throw "No release asset matching '$Pattern' in $Repo"
}

function Resolve-KitSource($Src) {
    $type = Get-Key $Src 'type' 'url'
    $fileOverride = Get-Key $Src 'file' $null
    $r = $null
    switch ($type) {
        'url' {
            $u = $Src['url']
            $f = $fileOverride
            if (-not $f) { $f = [System.Uri]::UnescapeDataString(((New-Object System.Uri($u)).AbsolutePath -split '/')[-1]) }
            $r = @{ url = $u; file = $f; version = '' }
        }
        'github' { $r = Resolve-GitHubAsset $Src['repo'] $Src['asset'] }
        'github-latest' { $r = Resolve-GitHubAsset $Src['repo'] $Src['asset'] }
        'github-tag' {
            # Pinned tag + exact asset name: a plain download URL, no API call.
            $a = [string]$Src['asset']
            $r = @{ url = ('https://github.com/' + $Src['repo'] + '/releases/download/' + $Src['tag'] + '/' + [System.Uri]::EscapeDataString($a)); file = $a; version = [string]$Src['tag'] }
        }
        'scrape' {
            $page = $Src['page']
            $html = Get-KitWebString $page
            $m = [regex]::Match($html, $Src['regex'])
            if (-not $m.Success) { throw "Download link not found on $page" }
            $tpl = Get-Key $Src 'url' $null
            if ($tpl) {
                $u = $tpl.Replace('{0}', $m.Value)
                for ($g = 1; $g -lt $m.Groups.Count; $g++) { $u = $u.Replace('{' + $g + '}', $m.Groups[$g].Value) }
            } else {
                $u = Resolve-RelativeUrl $m.Value (Get-Key $Src 'base' $page)
            }
            $f = [System.Uri]::UnescapeDataString(((New-Object System.Uri($u)).AbsolutePath -split '/')[-1])
            $r = @{ url = $u; file = $f; version = '' }
        }
        'sfrss' {
            $p = $Src['project']
            $rssPath = Get-Key $Src 'path' '/'
            $rss = Get-KitWebString ("https://sourceforge.net/projects/$p/rss?path=" + $rssPath)
            foreach ($m in [regex]::Matches($rss, '<link>(https://sourceforge\.net/projects/[^<]+?/download)</link>')) {
                $link = $m.Groups[1].Value
                $name = [System.Uri]::UnescapeDataString(($link -replace '/download$', '').Split('/')[-1])
                if ($name -match $Src['regex']) {
                    $r = @{ url = $link; file = $name; version = ''; ua = 'Wget/1.21.4' }
                    break
                }
            }
            if (-not $r) { throw "No file matching '$($Src['regex'])' in SourceForge project $p" }
        }
        'archive-org' {
            # { url } as is, or { item, file } -> https://archive.org/download/<item>/<file>
            $u = Get-Key $Src 'url' $null
            if (-not $u) { $u = 'https://archive.org/download/' + $Src['item'] + '/' + [System.Uri]::EscapeDataString([string]$Src['file']) }
            $r = @{ url = $u; file = (Get-KitUrlFileName @{ url = $u }); version = '' }
        }
        'wayback' {
            # { url, ts } -> https://web.archive.org/web/<ts>id_/<url> (id_ = the raw bytes, no Wayback toolbar)
            $orig = [string]$Src['url']; $u = $orig
            if ($u -notmatch '^https?://web\.archive\.org/') { $u = 'https://web.archive.org/web/' + (Get-Key $Src 'ts' '2') + 'id_/' + $orig }
            $r = @{ url = $u; file = (Get-KitUrlFileName @{ url = $orig }); version = '' }
        }
        'scoop-manifest' { $r = Resolve-KitScoopManifest $Src }
        'winget' { throw 'WINGET: use Invoke-KitWingetDownload' }
        'manual' { throw 'MANUAL' }
        'inbox'  { throw 'MANUAL' }
        'mirror' { throw 'MIRROR: use Resolve-KitMirror' }
        default { throw "Unknown source type $type" }
    }
    if ($fileOverride) { $r['file'] = $fileOverride }
    return $r
}

# ---------------------------------------------------------------- Archives
function Get-SevenZa {
    $p = Join-Path $BinDir '7za.exe'
    if (Test-Path $p) { return $p }
    return $null
}

function Expand-KitArchive([string]$File, [string]$Dest) {
    if (-not (Test-Path $Dest)) { New-Item -ItemType Directory -Path $Dest -Force | Out-Null }
    $sz = Get-SevenZa
    if ($sz) {
        $out = & $sz x $File ("-o" + $Dest) -y -bso0 -bsp0 2>&1
        if ($LASTEXITCODE -gt 1) { throw "7-Zip could not extract $([IO.Path]::GetFileName($File)): $out" }
        return
    }
    if ($File -notmatch '\.zip$') { throw '7-Zip is missing, only .zip files can be extracted.' }
    try {
        Add-Type -AssemblyName System.IO.Compression.FileSystem -ErrorAction Stop
        [System.IO.Compression.ZipFile]::ExtractToDirectory($File, $Dest)
        return
    } catch { }
    $shell = New-Object -ComObject Shell.Application
    $zip = $shell.NameSpace($File); $dst = $shell.NameSpace($Dest)
    if (-not $zip -or -not $dst) { throw 'Windows could not open the zip file.' }
    $dst.CopyHere($zip.Items(), 0x14)   # 0x4 no progress UI, 0x10 yes to all
}

# ---------------------------------------------------------------- Finding programs
$script:ExeCache = @{}
function Find-KitExe([string]$PkgId, $App, [bool]$Is64 = $true) {
    $dir = Join-Path $ToolsDir $PkgId
    $patterns = @()
    $e64 = Get-Key $App 'exe' $null; $e32 = Get-Key $App 'exe32' $null
    if ($Is64) { if ($e64) { $patterns += $e64 }; if ($e32) { $patterns += $e32 } }
    else       { if ($e32) { $patterns += $e32 }; if ($e64) { $patterns += $e64 } }
    $inst = Get-Key $App 'installed' $null
    if ($inst) {
        $ip = [Environment]::ExpandEnvironmentVariables($inst)
        if (Test-Path $ip) { return $ip }
    }
    if (-not (Test-Path $dir)) { return $null }
    foreach ($pat in $patterns) {
        $key = "$PkgId|$pat"
        if ($script:ExeCache.ContainsKey($key) -and (Test-Path $script:ExeCache[$key])) { return $script:ExeCache[$key] }
        # Shallow first (most tools sit at the top after flattening), then the whole tree.
        $hits = @(Get-ChildItem -Path $dir -Filter $pat -ErrorAction SilentlyContinue | Where-Object { -not $_.PSIsContainer })
        if ($hits.Count -eq 0) { $hits = @(Get-ChildItem -Path $dir -Recurse -Filter $pat -ErrorAction SilentlyContinue | Where-Object { -not $_.PSIsContainer }) }
        if ($hits.Count -gt 0) {
            $best = $hits | Sort-Object { @($_.FullName -split '[\\/]').Count }, FullName | Select-Object -First 1
            $script:ExeCache[$key] = $best.FullName
            return $best.FullName
        }
    }
    return $null
}

function Get-Installed { return (Read-KitJson (Join-Path $StateDir 'installed.json') @{}) }

# ---------------------------------------------------------------- Integrity
function Get-KitHash([string]$Path) {
    $sha = [System.Security.Cryptography.SHA256]::Create()
    $fs = [System.IO.File]::OpenRead($Path)
    try { $h = $sha.ComputeHash($fs) } finally { $fs.Close() }
    return ([BitConverter]::ToString($h) -replace '-', '').ToLower()
}

function Get-KitSigner([string]$Path) {
    try {
        $sig = Get-AuthenticodeSignature -FilePath $Path -ErrorAction Stop
        $who = ''
        if ($sig.SignerCertificate) {
            $m = [regex]::Match($sig.SignerCertificate.Subject, 'CN=("[^"]+"|[^,]+)')
            if ($m.Success) { $who = $m.Groups[1].Value.Trim('"') }
        }
        return @{ status = [string]$sig.Status; signer = [string]$who }
    } catch { return @{ status = 'Unknown'; signer = '' } }
}

# Records SHA256 + signature of every program the catalog knows in a package (trust on first use).
function Update-KitHashes([string]$PkgId) {
    $cat = Get-Catalog
    $file = Join-Path $StateDir 'hashes.json'
    $all = Read-KitJson $file @{}
    $os = Get-KitOS
    foreach ($p in @($cat['packages'])) {
        if ($PkgId -and $p['id'] -ne $PkgId) { continue }
        foreach ($a in @($p['apps'])) {
            $exe = Find-KitExe $p['id'] $a ([bool]$os['is64'])
            if (-not $exe -or -not $exe.ToLower().StartsWith($ToolsDir.ToLower())) { continue }
            try {
                $sg = Get-KitSigner $exe
                $all[$a['id']] = @{ path = [string]$exe.Substring($ToolsDir.Length).TrimStart('\', '/'); sha256 = [string](Get-KitHash $exe);
                                    size = [double](Get-Item -LiteralPath $exe).Length; signer = $sg['signer']; sigStatus = $sg['status'];
                                    pkg = [string]$p['id']; date = (Get-Date).ToString('s') }
            } catch { }
        }
    }
    Write-KitJson $file $all
}

function Get-PsExe {
    try { return [System.Diagnostics.Process]::GetCurrentProcess().MainModule.FileName } catch { return 'powershell.exe' }
}

function ConvertTo-HtmlText($s) {
    if ($null -eq $s) { return '' }
    return ([string]$s).Replace('&', '&amp;').Replace('<', '&lt;').Replace('>', '&gt;').Replace('"', '&quot;')
}

function Get-KitSlug([string]$s) {
    $map = @{ 'á'='a';'é'='e';'í'='i';'ó'='o';'ö'='o';'ő'='o';'ú'='u';'ü'='u';'ű'='u' }
    $o = ''
    foreach ($ch in $s.ToLower().ToCharArray()) { $c = [string]$ch; if ($map.ContainsKey($c)) { $o += $map[$c] } else { $o += $c } }
    $o = [regex]::Replace($o, '[^a-z0-9]+', '-').Trim('-')
    if (-not $o) { $o = 'ugyfel' }
    if ($o.Length -gt 40) { $o = $o.Substring(0, 40) }
    return $o
}

# ---------------------------------------------------------------- Source ladder (SK-2)
# A build part is fetched from: the local cache tools\_cache\<id>\<version>\ -> its sources in rung order (A, B, C, ...)
# -> tools\_inbox last. The cache comes first only for a pinned build (version or SHA-256); a 'latest' build's older
# cached copy is used only when every source and the inbox failed.
# Every failed rung and transport is kept with its reason; nothing is skipped silently.
$KitCacheDir   = Join-Path $ToolsDir '_cache'
$KitCacheMaxMB = 1024        # bigger files (ISO images) are not copied into the cache
$KitWingetExe  = $env:VRG_KIT_WINGET

function Find-KitInboxFile([string]$Pattern) {
    if (-not $Pattern) { return $null }
    $hit = @(Get-ChildItem -LiteralPath $InboxDir -Force -ErrorAction SilentlyContinue |
        Where-Object { -not $_.PSIsContainer -and $_.Name -match $Pattern } | Sort-Object LastWriteTime -Descending)
    if ($hit.Count -gt 0) { return $hit[0].FullName }
    return $null
}

# winget only on Windows 10 1809 (17763)+ and only when it is really there (App Installer registered).
function Get-KitWinget {
    $v = [Environment]::OSVersion.Version
    if ($v.Major -lt 10 -or $v.Build -lt 17763) { return $null }
    if ($KitWingetExe) { if (Test-Path -LiteralPath $KitWingetExe) { return $KitWingetExe }; return $null }
    $c = @(Get-Command winget.exe -ErrorAction SilentlyContinue)
    if ($c.Count -gt 0) { return [string]$c[0].Definition }
    if ($env:LOCALAPPDATA) { $p = Join-Path $env:LOCALAPPDATA 'Microsoft\WindowsApps\winget.exe'; if (Test-Path $p) { return $p } }
    return $null
}

function Invoke-KitExternal([string]$Exe, [string[]]$ArgList) {
    $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    $o = @(& $Exe $ArgList 2>&1)
    $code = $LASTEXITCODE
    $ErrorActionPreference = $old
    return @{ code = $code; out = (($o | ForEach-Object { [string]$_ }) -join "`n").Trim() }
}

function Format-KitExitCode($Code) {
    if ($null -eq $Code) { return '?' }
    $c = [long]$Code
    if ($c -lt 0) { return ([string]$c + ' (0x' + ('{0:X8}' -f ([long]$c -band 0xFFFFFFFFL)) + ')') }
    return [string]$c
}

function Get-KitTail([string]$Text, [int]$Max = 200) {
    if (-not $Text) { return '' }
    $t = ($Text -replace '\s+', ' ').Trim()
    if ($t.Length -gt $Max) { $t = '...' + $t.Substring($t.Length - $Max) }
    return $t
}

# 'winget download' into $Dir; returns the downloaded installer's path. Throws 'SKIP: ...' when winget is not usable.
function Invoke-KitWingetDownload($Src, $Build, [string]$Dir) {
    $w = Get-KitWinget
    if (-not $w) { throw 'SKIP: winget is not available (needs Windows 10 1809+ with App Installer)' }
    $id = [string](Get-Key $Src 'id' '')
    if (-not $id) { throw 'winget source has no id' }
    if (Test-Path -LiteralPath $Dir) { Remove-Item -LiteralPath $Dir -Recurse -Force }
    New-Item -ItemType Directory -Path $Dir -Force | Out-Null
    $a = @('download', '--id', $id, '-e', '-d', $Dir, '--accept-source-agreements', '--accept-package-agreements', '--disable-interactivity')
    $v = Get-Key $Src 'version' $null; if ($v) { $a += @('--version', [string]$v) }
    $arch = [string](Get-Key $Build 'arch' 'any'); if ($arch -and $arch -ne 'any') { $a += @('-a', $arch) }
    $it = Get-Key $Src 'installerType' $null; if ($it) { $a += @('--installer-type', [string]$it) }
    if ((Get-Key $Src 'skipLicense' $false) -eq $true) { $a += '--skip-license' }
    $r = Invoke-KitExternal $w $a
    if ($r['code'] -ne 0) { throw ('winget download exit ' + (Format-KitExitCode $r['code']) + ': ' + (Get-KitTail $r['out'])) }
    $files = @(Get-ChildItem -LiteralPath $Dir -Recurse -Force -ErrorAction SilentlyContinue |
        Where-Object { -not $_.PSIsContainer -and $_.Extension -notmatch '^\.(ya?ml|json|xml|txt|log)$' } | Sort-Object Length -Descending)
    if ($files.Count -eq 0) { throw 'winget download finished but wrote no installer' }
    return $files[0].FullName
}

# A Scoop manifest (JSON at a URL): url + hash for the architecture. Returns @{ url; file; version; sha256 }.
function Resolve-KitScoopManifest($Src) {
    $mu = [string](Get-Key $Src 'manifest' '')
    if (-not $mu) { throw 'scoop-manifest source has no manifest URL' }
    $m = ConvertFrom-KitJson (Get-KitWebString $mu)
    if (-not ($m -is [System.Collections.IDictionary])) { throw "Scoop manifest is not a JSON object: $mu" }
    $arch = [string](Get-Key $Src 'arch' '64bit')
    $node = $m
    $ar = Get-Key $m 'architecture' $null
    if (($ar -is [System.Collections.IDictionary]) -and $null -ne (Get-Key $ar $arch $null)) { $node = $ar[$arch] }
    $u = Get-Key $node 'url' (Get-Key $m 'url' $null)
    $h = Get-Key $node 'hash' (Get-Key $m 'hash' $null)
    if (-not ($u -is [string])) { $u = @($u)[0] }
    if ($null -ne $h -and -not ($h -is [string])) { $h = @($h)[0] }
    if (-not $u) { throw "No download URL for $arch in the Scoop manifest $mu" }
    $file = $null
    $frag = [regex]::Match([string]$u, '#/(.+)$')
    if ($frag.Success) { $file = $frag.Groups[1].Value }
    $u = ([string]$u) -replace '#.*$', ''
    if (-not $file) { $file = Get-KitUrlFileName @{ url = $u } }
    $sha = $null
    if ($h) {
        $hs = ([string]$h).Trim().ToLower()
        if ($hs.StartsWith('sha256:')) { $hs = $hs.Substring(7) }
        if ($hs -match '^[0-9a-f]{64}$') { $sha = $hs }      # sha1 / sha512 / md5 hashes are not used
    }
    return @{ url = $u; file = $file; version = [string](Get-Key $m 'version' ''); sha256 = $sha }
}

# What the file of this part must look like. Part-level values win; build-level ones describe the file
# only when the build is a single part.
function Get-KitPartExpect($Build, $Part, [int]$PartCount) {
    $e = @{}
    foreach ($k in @('sha256', 'size', 'signer')) {
        $v = Get-Key $Part $k $null
        if ($null -eq $v -and $PartCount -le 1) { $v = Get-Key $Build $k $null }
        $e[$k] = $v
    }
    return $e
}

# A path under tools\ as 'tools-relative' text; any other path as it is.
function Get-KitToolsRel([string]$Path) {
    if ($Path.ToLower().StartsWith($ToolsDir.ToLower())) { return $Path.Substring($ToolsDir.Length).TrimStart('\') }
    return $Path
}

function Get-KitCacheDir([string]$PkgId, $Build, $Part) {
    $ver = [string](Get-Key $Build 'version' ''); if (-not $ver) { $ver = 'latest' }
    $ver = $ver -replace '[\\/:*?"<>|]', '_'
    $d = Join-Path (Join-Path $KitCacheDir $PkgId) $ver
    $n = [int](Get-Key $Part 'n' 1)
    if ($n -gt 1) { $d = Join-Path $d ('part' + $n) }
    return $d
}

# The file name the part's sources agree on, when one of them names it.
function Get-KitKnownFileName($Part) {
    foreach ($s in @(Get-Key $Part 'sources' @())) {
        $f = Get-Key $s 'file' $null
        if (($f -is [string]) -and $f) { return $f }
        $t = [string](Get-Key $s 'type' 'url')
        if ($t -eq 'github-tag') { $a = Get-Key $s 'asset' $null; if ($a) { return [string]$a } }
        if ($t -eq 'url') { $n = Get-KitUrlFileName $s; if ($n) { return $n } }
    }
    return $null
}

# @{ file } on a hit, @{ reason } when a cached file is there but fails the check, @{} on a miss.
function Find-KitCacheFile([string]$Dir, $Part, $Expect, [string]$Known) {
    if (-not (Test-Path -LiteralPath $Dir)) { return @{} }
    $files = @(Get-ChildItem -LiteralPath $Dir -Force -ErrorAction SilentlyContinue |
        Where-Object { -not $_.PSIsContainer -and $_.Name -notmatch '\.part(\.src)?$' } | Sort-Object LastWriteTime -Descending)
    $pick = $null
    if ($Known) { foreach ($f in $files) { if ($f.Name -eq $Known) { $pick = $f; break } } }
    if (-not $pick) {
        $rx = Get-KitPartInbox $Part
        if ($rx) { foreach ($f in $files) { if ($f.Name -match $rx) { $pick = $f; break } } }
    }
    if (-not $pick -and $files.Count -eq 1) { $pick = $files[0] }
    if (-not $pick) { return @{} }
    $bad = Test-KitFile $pick.FullName $Expect $pick.Name
    if ($bad) { return @{ reason = ('cached ' + $pick.Name + ': ' + $bad['reason']) } }
    return @{ file = $pick.FullName }
}

function Save-KitCacheFile([string]$File, [string]$Dir) {
    try {
        $len = (Get-Item -LiteralPath $File).Length
        if ($len -gt ($KitCacheMaxMB * 1MB)) { return }
        if (-not (Test-Path -LiteralPath $Dir)) { New-Item -ItemType Directory -Path $Dir -Force | Out-Null }
        $name = [IO.Path]::GetFileName($File)
        foreach ($old in @(Get-ChildItem -LiteralPath $Dir -Force -ErrorAction SilentlyContinue | Where-Object { -not $_.PSIsContainer -and $_.Name -ne $name })) {
            Remove-Item -LiteralPath $old.FullName -Force -ErrorAction SilentlyContinue
        }
        Copy-Item -LiteralPath $File -Destination (Join-Path $Dir $name) -Force
    } catch { Write-KitLog ("cache: could not keep $File ($($_.Exception.Message))") 'WARN' | Out-Null }
}

# Network/mirror sources in rung order (stable within a rung), inbox sources last whatever their rung.
function Get-KitRungOrder($Part) {
    $all = @(Get-Key $Part 'sources' @())
    $letters = @()
    foreach ($s in $all) {
        $t = [string](Get-Key $s 'type' 'url')
        if ($t -eq 'inbox' -or $t -eq 'manual') { continue }
        $l = [string](Get-Key $s 'rung' 'Y'); if (-not ($letters -contains $l)) { $letters += $l }
    }
    $net = @(); $inbox = @()
    foreach ($l in @($letters | Sort-Object)) {
        foreach ($s in $all) {
            $t = [string](Get-Key $s 'type' 'url')
            if ($t -eq 'inbox' -or $t -eq 'manual') { continue }
            if ([string](Get-Key $s 'rung' 'Y') -eq $l) { $net += ,$s }
        }
    }
    foreach ($s in $all) { $t = [string](Get-Key $s 'type' 'url'); if ($t -eq 'inbox' -or $t -eq 'manual') { $inbox += ,$s } }
    return @{ net = $net; inbox = $inbox }
}

function New-KitAttempt([string]$Rung, [string]$Source, [string]$Transport, [string]$Reason, [bool]$Skipped) {
    return @{ rung = $Rung; source = $Source; transport = $Transport; reason = $Reason; skipped = $Skipped; ok = $false }
}

# Fetches one build part through the ladder. Never throws.
#   $Opt: mirrors (Read-KitMirrors result), onProgress { param(done, total) }, say { param(text) }, partCount,
#         noCache (skip the cache), cacheWrite ($false = do not copy the result into the cache)
# Returns @{ status = ok|needs-manual|failed; part; file; rung; source; transport; version; attempts = @(...) }.
function Get-KitPackagePart([string]$PkgId, $Build, $Part, [string]$DownDir, $Opt) {
    if ($null -eq $Opt) { $Opt = @{} }
    $mirrors = Get-Key $Opt 'mirrors' $null
    if ($null -eq $mirrors) { try { $mirrors = Read-KitMirrors } catch { $mirrors = @{}; Write-KitLog ('mirrors.json: ' + $_.Exception.Message) 'WARN' | Out-Null } }
    $onProg = Get-Key $Opt 'onProgress' $null
    $say = Get-Key $Opt 'say' $null
    $pc = [int](Get-Key $Opt 'partCount' 1)
    $exp = Get-KitPartExpect $Build $Part $pc
    $res = @{ status = 'failed'; part = [int](Get-Key $Part 'n' 1); file = $null; rung = $null; source = $null; transport = $null; version = ''; attempts = @() }
    $att = @()
    if (-not (Test-Path -LiteralPath $DownDir)) { New-Item -ItemType Directory -Path $DownDir -Force | Out-Null }
    $cdir = Get-KitCacheDir $PkgId $Build $Part
    $cacheLabel = 'cache ' + (Get-KitToolsRel $cdir)
    $known = Get-KitKnownFileName $Part
    $pinned = [bool](Get-Key $Build 'version' $null) -or [bool]$exp['sha256']
    $useCache = -not ((Get-Key $Opt 'noCache' $false) -eq $true)
    $hit = $null

    # 1. cache, when the build is pinned (version or hash): the same bytes again, no network
    if ($useCache -and $pinned) {
        $c = Find-KitCacheFile $cdir $Part $exp $known
        if ($c['file']) { $hit = @{ rung = 'cache'; source = $cacheLabel; transport = 'local'; file = $c['file'] } }
        elseif ($c['reason']) { $att += New-KitAttempt 'cache' $cacheLabel 'local' $c['reason'] $false }
    }

    # 2. sources in rung order
    if (-not $hit) {
        $order = Get-KitRungOrder $Part
        foreach ($s in @($order['net'])) {
            $rung = [string](Get-Key $s 'rung' '?'); $label = Get-KitSourceLabel $s
            $t = [string](Get-Key $s 'type' 'url')
            try {
                $r = $null
                if ($t -eq 'mirror') {
                    $ms = $s
                    if (-not (Get-Key $s 'file' $null) -and $known) { $ms = @{}; foreach ($k in @($s.Keys)) { $ms[$k] = $s[$k] }; $ms['file'] = $known }
                    $mr = Resolve-KitMirror $ms $PkgId $Build $Part $mirrors
                    if ($mr['local']) {
                        $bad = Test-KitFile $mr['path'] $exp $mr['file']
                        if ($bad) { $att += New-KitAttempt $rung $label 'local' ($mr['file'] + ': ' + $bad['reason']) $false; continue }
                        $hit = @{ rung = $rung; source = $label; transport = 'local'; file = $mr['path'] }
                        break
                    }
                    $r = @{ url = $mr['url']; file = $mr['file']; version = '' }
                } elseif ($t -eq 'winget') {
                    if ($say) { & $say ('winget download ' + (Get-Key $s 'id' '')) }
                    $wf = Invoke-KitWingetDownload $s $Build (Join-Path $DownDir ('_winget\' + $PkgId))
                    $bad = Test-KitFile $wf $exp $wf
                    if ($bad) { $att += New-KitAttempt $rung $label 'winget' $bad['reason'] $false; continue }
                    $hit = @{ rung = $rung; source = $label; transport = 'winget'; file = $wf }
                    break
                } else {
                    $r = Resolve-KitSource $s
                }
                if (-not $known -and $r['file']) { $known = [string]$r['file'] }
                $e2 = $exp
                if (-not $exp['sha256'] -and (Get-Key $r 'sha256' $null)) { $e2 = @{ sha256 = $r['sha256']; size = $exp['size']; signer = $exp['signer'] } }
                $out = Join-Path $DownDir ([string]$r['file'])
                if ($say) { & $say ($rung + ' ' + $r['url']) }
                $f = Invoke-KitFetch ([string]$r['url']) $out $onProg ([string](Get-Key $r 'ua' $KitUA)) $e2
                foreach ($a in @($f['attempts'])) { $a['rung'] = $rung; $a['source'] = $label; $a['url'] = [string]$r['url']; $att += $a }
                if ($f['ok']) { $hit = @{ rung = $rung; source = $label; transport = $f['transport']; file = $out; version = [string](Get-Key $r 'version' '') }; break }
            } catch {
                $m = [string]$_.Exception.Message
                $att += New-KitAttempt $rung $label '' ($m -replace '^SKIP: ', '') ($m.StartsWith('SKIP: '))
            }
        }
    }

    # 3. tools\_inbox: the last real rung (a file the technician dropped wins over a stale cache)
    $inboxes = @()
    if (-not $hit) {
        $inboxes = @((Get-KitRungOrder $Part)['inbox'])
        foreach ($s in $inboxes) {
            $rung = [string](Get-Key $s 'rung' 'D'); $label = Get-KitSourceLabel $s
            $fi = Find-KitInboxFile ([string](Get-Key $s 'inbox' ''))
            if (-not $fi) { $att += New-KitAttempt $rung $label 'local' 'no matching file in tools\_inbox' $false; continue }
            $bad = Test-KitFile $fi $exp $fi
            if ($bad) { $att += New-KitAttempt $rung $label 'local' ([IO.Path]::GetFileName($fi) + ': ' + $bad['reason']) $false; continue }
            $hit = @{ rung = $rung; source = $label; transport = 'local'; file = $fi }
            break
        }
    }

    # 4. a 'latest' build's older cached copy, only after every source and the inbox failed (offline beats nothing)
    if (-not $hit -and $useCache -and -not $pinned) {
        $c = Find-KitCacheFile $cdir $Part $exp $known
        if ($c['file']) { $hit = @{ rung = 'cache'; source = ($cacheLabel + ' (older copy, sources failed)'); transport = 'local'; file = $c['file'] } }
        elseif ($c['reason']) { $att += New-KitAttempt 'cache' $cacheLabel 'local' $c['reason'] $false }
    }

    $res['attempts'] = $att
    if ($hit) {
        foreach ($k in @($hit.Keys)) { $res[$k] = $hit[$k] }
        $res['status'] = 'ok'
        if ($hit['rung'] -ne 'cache' -and (Get-Key $Opt 'cacheWrite' $true) -ne $false) { Save-KitCacheFile $hit['file'] $cdir }
        return $res
    }
    if ($inboxes.Count -gt 0 -or @(Get-Key $Part 'sources' @()).Count -eq 0) { $res['status'] = 'needs-manual' } else { $res['status'] = 'failed' }
    return $res
}

# ok when every part is ok, partial when some are, else needs-manual (a hand download can fix it) or failed.
function Get-KitResultStatus($PartResults) {
    $ok = 0; $man = 0; $n = 0
    foreach ($p in @($PartResults)) {
        if ($null -eq $p) { continue }
        $n++
        if ($p['status'] -eq 'ok') { $ok++ } elseif ($p['status'] -eq 'needs-manual') { $man++ }
    }
    if ($n -gt 0 -and $ok -eq $n) { return 'ok' }
    if ($ok -gt 0) { return 'partial' }
    if ($man -gt 0) { return 'needs-manual' }
    return 'failed'
}

# Fetches every part of a build. Returns @{ status; parts = @(part results) }. Installing is the caller's job.
function Get-KitPackage([string]$PkgId, $Build, [string]$DownDir, $Opt) {
    if ($null -eq $Opt) { $Opt = @{} }
    $parts = (Get-KitBuildParts $Build)
    $out = @()
    foreach ($part in $parts) {
        $o = @{}; foreach ($k in @($Opt.Keys)) { $o[$k] = $Opt[$k] }
        $o['partCount'] = $parts.Count
        $out += ,(Get-KitPackagePart $PkgId $Build $part $DownDir $o)
    }
    return @{ status = (Get-KitResultStatus $out); parts = $out }
}

# ---------------------------------------------------------------- Install ladder (SK-2, TP-Q03 A)
# For installers: A = silent (the build's install.args or the kind's known switch), B = winget install,
# C = the installer run interactively. Exit codes 0, 3010 (reboot needed) and 1641 (reboot started) are success.
$KitInstallSuccess = @(0, 3010, 1641)
$KitInstallRunner = $null    # tests: { param($Exe, $Arguments, $Elevate, $Rung) return <exit code> }; $null = Start-Process

function Get-KitInstallKind($Build, [string]$File) {
    if ($File -match '\.msi$') { return 'msi' }
    return [string](Get-Key $Build 'kind' '')
}

function Get-KitSilentArgs($Build, [string]$File) {
    $a = Get-Key (Get-Key $Build 'install' @{}) 'args' $null
    if ($a) { return ((@($a) | ForEach-Object { [string]$_ }) -join ' ') }
    switch (Get-KitInstallKind $Build $File) {
        'msi'  { return '/qn /norestart' }
        'inno' { return '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART' }
        'nsis' { return '/S' }
    }
    return $null
}

function Get-KitWingetId($Build) {
    $id = Get-Key (Get-Key $Build 'install' @{}) 'wingetId' $null
    if ($id) { return [string]$id }
    foreach ($part in (Get-KitBuildParts $Build)) {
        foreach ($s in @(Get-Key $part 'sources' @())) { if ([string](Get-Key $s 'type' '') -eq 'winget' -and (Get-Key $s 'id' $null)) { return [string]$s['id'] } }
    }
    return $null
}

function Invoke-KitProcess([string]$Exe, [string]$Arguments, [bool]$Elevate, [string]$Rung) {
    if ($KitInstallRunner) { return [int](& $KitInstallRunner $Exe $Arguments $Elevate $Rung) }
    $p = @{ FilePath = $Exe; Wait = $true; PassThru = $true }
    if ($Arguments) { $p['ArgumentList'] = $Arguments }
    if ($Elevate -and -not (Get-KitOS)['admin']) { $p['Verb'] = 'RunAs' }
    # -ErrorAction Stop: a failed start must not fall through as $null.ExitCode = 0 = "success".
    $pr = Start-Process @p -ErrorAction Stop
    if ($null -eq $pr) { throw "the installer did not start: $Exe" }
    return [int]$pr.ExitCode
}

# The technician said no to the UAC prompt (Win32 error 1223, ERROR_CANCELLED). Start-Process only passes the
# localized message on, so it is compared with this OS's own text for 1223.
function Test-KitUserCancel($Ex) {
    $txt = ''; try { $txt = (New-Object System.ComponentModel.Win32Exception 1223).Message } catch { }
    $e = $Ex
    while ($e) {
        if (($e -is [System.ComponentModel.Win32Exception]) -and $e.NativeErrorCode -eq 1223) { return $true }
        if ($txt -and ([string]$e.Message).Contains($txt)) { return $true }
        $e = $e.InnerException
    }
    return $false
}

# SK-4: 'before' takes the snapshot, 'after' diffs it and writes the journal entry (journal.ps1 Invoke-KitJournalHook).
# Signature is fixed: Phase = before|after, Result = $null before, the ladder result after. A journal failure is
# logged as a warning; it never stops the install ladder.
function Invoke-KitInstallHook([string]$Phase, [string]$PkgId, $Build, [string]$File, $Result) {
    $st = ''; if ($Result) { $st = ' ' + [string]$Result['status'] + ' ' + [string]$Result['rung'] }
    Write-KitLog ("install-hook $Phase $PkgId " + [IO.Path]::GetFileName($File) + $st) | Out-Null
    if (Get-Command Invoke-KitJournalHook -ErrorAction SilentlyContinue) {
        try { Invoke-KitJournalHook $Phase $PkgId $Build $File $Result }
        catch { Write-KitLog ("journal: $Phase $PkgId failed: " + $_.Exception.Message) 'WARN' | Out-Null }
    }
}

# Runs an installer through the ladder. $Opt: interactive ($false = no rung C, ends as needs-manual), say { param(text) }.
# Returns @{ status = ok|failed|needs-manual; rung; code; reboot; attempts }.
function Invoke-KitInstaller([string]$PkgId, $Build, [string]$File, $Opt) {
    if ($null -eq $Opt) { $Opt = @{} }
    $say = Get-Key $Opt 'say' $null
    $inst = Get-Key $Build 'install' @{}
    $codes = @($KitInstallSuccess)
    foreach ($c in @(Get-Key $inst 'successCodes' @())) { if ($null -ne $c -and -not ($codes -contains [int]$c)) { $codes += [int]$c } }
    $kind = Get-KitInstallKind $Build $File
    $elev = ((Get-Key $inst 'elevate' $false) -eq $true) -or ($kind -eq 'msi')
    $res = @{ status = 'failed'; rung = $null; code = $null; reboot = $false; attempts = @() }
    $att = @(); $cancel = $false; $cancelText = 'cancelled: the elevation (UAC) prompt was declined'
    Invoke-KitInstallHook 'before' $PkgId $Build $File $null
    $exe = $File; $pre = ''
    if ($kind -eq 'msi') { $exe = 'msiexec.exe'; $pre = '/i "' + $File + '" ' }

    # A: silent
    $sa = Get-KitSilentArgs $Build $File
    if ($sa) {
        if ($say) { & $say ('A silent: ' + $sa) }
        try {
            $code = Invoke-KitProcess $exe ($pre + $sa).Trim() $elev 'A'
            if ($codes -contains $code) { $res['status'] = 'ok'; $res['rung'] = 'A'; $res['code'] = $code }
            elseif ($code -eq 1223) { $cancel = $true; $att += New-KitAttempt 'A' ('silent ' + $sa) 'run' $cancelText $false }
            else { $att += New-KitAttempt 'A' ('silent ' + $sa) 'run' ('exit code ' + (Format-KitExitCode $code)) $false }
        } catch {
            if (Test-KitUserCancel $_.Exception) { $cancel = $true; $att += New-KitAttempt 'A' ('silent ' + $sa) 'run' $cancelText $false }
            else { $att += New-KitAttempt 'A' ('silent ' + $sa) 'run' $_.Exception.Message $false }
        }
    } else { $att += New-KitAttempt 'A' 'silent' 'run' ('no silent switch known for kind "' + $kind + '"') $true }

    # B: winget install (not after a declined UAC prompt: the technician said no, do not ask again twice)
    if ($res['status'] -ne 'ok' -and -not $cancel) {
        $wid = Get-KitWingetId $Build
        $w = $null; if ($wid) { $w = Get-KitWinget }
        if (-not $wid) { $att += New-KitAttempt 'B' 'winget install' 'winget' 'no winget id in the catalogue' $true }
        elseif (-not $w) { $att += New-KitAttempt 'B' ('winget install ' + $wid) 'winget' 'winget is not available (needs Windows 10 1809+ with App Installer)' $true }
        else {
            $wa = 'install --id ' + $wid + ' -e --silent --accept-source-agreements --accept-package-agreements --disable-interactivity'
            $wv = Get-Key $Build 'version' $null; if ($wv) { $wa += ' --version ' + $wv }
            if ($say) { & $say ('B winget ' + $wa) }
            try {
                $code = Invoke-KitProcess $w $wa $false 'B'
                if ($codes -contains $code) { $res['status'] = 'ok'; $res['rung'] = 'B'; $res['code'] = $code }
                elseif ($code -eq 1223) { $cancel = $true; $att += New-KitAttempt 'B' ('winget install ' + $wid) 'winget' $cancelText $false }
                else { $att += New-KitAttempt 'B' ('winget install ' + $wid) 'winget' ('exit code ' + (Format-KitExitCode $code)) $false }
            } catch {
                if (Test-KitUserCancel $_.Exception) { $cancel = $true; $att += New-KitAttempt 'B' ('winget install ' + $wid) 'winget' $cancelText $false }
                else { $att += New-KitAttempt 'B' ('winget install ' + $wid) 'winget' $_.Exception.Message $false }
            }
        }
    }

    # C: interactive (the technician clicks through it)
    if ($res['status'] -ne 'ok') {
        if ($cancel) {
            $att += New-KitAttempt 'C' 'interactive' 'run' 'not run: the elevation prompt was declined' $true
            $res['status'] = 'needs-manual'
        } elseif ((Get-Key $Opt 'interactive' $true) -eq $false) {
            $att += New-KitAttempt 'C' 'interactive' 'run' 'not run: unattended session' $true
            $res['status'] = 'needs-manual'
        } else {
            if ($say) { & $say 'C interactive' }
            try {
                $code = Invoke-KitProcess $exe $pre.Trim() $elev 'C'
                if ($codes -contains $code) { $res['status'] = 'ok'; $res['rung'] = 'C'; $res['code'] = $code }
                else { $att += New-KitAttempt 'C' 'interactive' 'run' ('exit code ' + (Format-KitExitCode $code) + ' (cancelled or failed)') $false; $res['code'] = $code }
            } catch {
                if (Test-KitUserCancel $_.Exception) { $att += New-KitAttempt 'C' 'interactive' 'run' $cancelText $false; $res['status'] = 'needs-manual' }
                else { $att += New-KitAttempt 'C' 'interactive' 'run' $_.Exception.Message $false }
            }
        }
    }
    if ($res['status'] -eq 'ok') { $res['reboot'] = ($res['code'] -eq 3010 -or $res['code'] -eq 1641) }
    $res['attempts'] = $att
    Invoke-KitInstallHook 'after' $PkgId $Build $File $res
    return $res
}

# ---------------------------------------------------------------- Results (state\results.json)
$KitResultsFormat  = 'vrg-kit-results'
$KitResultsVersion = 1

function New-KitResults { return @{ format = $KitResultsFormat; version = $KitResultsVersion; updated = (Get-Date).ToString('s'); items = @{} } }

# Reads state\results.json; a missing file gives an empty one, an unknown format or version is refused (throws).
function Read-KitResults([string]$Path) {
    if (-not $Path) { $Path = Join-Path $StateDir 'results.json' }
    if (-not (Test-Path -LiteralPath $Path)) { return (New-KitResults) }
    $r = ConvertFrom-KitJson (Read-KitText $Path)
    if (-not ($r -is [System.Collections.IDictionary])) { throw "Results file is not a JSON object: $Path" }
    if ([string](Get-Key $r 'format' '') -ne $KitResultsFormat) { throw "Unknown results format '$(Get-Key $r 'format' '')' in $Path (expected $KitResultsFormat)" }
    if ([string](Get-Key $r 'version' '') -ne [string]$KitResultsVersion) { throw "Unsupported $KitResultsFormat version '$($r['version'])' in $Path" }
    if (-not ((Get-Key $r 'items' $null) -is [System.Collections.IDictionary])) { $r['items'] = @{} }
    return $r
}

function Write-KitResults($Results, [string]$Path) {
    if (-not $Path) { $Path = Join-Path $StateDir 'results.json' }
    $Results['updated'] = (Get-Date).ToString('s')
    Write-KitJson $Path $Results
}

# The manual next step for a result, Hungarian first (HU/EN standard).
function Get-KitNextStep([string]$Status, $Pkg, [string]$Inbox, [string]$Stage) {
    $page = [string](Get-Key $Pkg 'page' '')
    $id = [string](Get-Key $Pkg 'id' '')
    if (-not $page) { $page = 'a gyártó oldala / the vendor page' }
    $fn = ''; $fe = ''
    if ($Inbox) { $fn = ' (fájlnév minta: ' + $Inbox + ')'; $fe = ' (file name pattern: ' + $Inbox + ')' }
    if ($Stage -eq 'install') {
        return @{ hu = ('A telepítő nem futott le sikeresen. Indítsd el kézzel a tools\' + $id + ' mappából, vagy az Irányítópult Programok lapjáról.');
                  en = ('The installer did not finish successfully. Start it by hand from tools\' + $id + ' or from the Dashboard Tools page.') }
    }
    if ($Stage -eq 'extract') {
        return @{ hu = ('A letöltött fájlt nem sikerült kicsomagolni vagy a helyére tenni. Töltsd le újra kézzel (' + $page + ') a tools\_inbox mappába' + $fn + ', és futtasd újra a Telepítőt.');
                  en = ('The downloaded file could not be extracted or put in place. Download it again by hand (' + $page + ') into tools\_inbox' + $fe + ' and run Setup again.') }
    }
    switch ($Status) {
        'needs-manual' { return @{ hu = ('Töltsd le kézzel a gyártó oldaláról (' + $page + '), tedd a fájlt a tools\_inbox mappába' + $fn + ', majd futtasd újra a Telepítőt.');
                                   en = ('Download it by hand from the vendor page (' + $page + '), put the file in tools\_inbox' + $fe + ', then run Setup again.') } }
        'partial'      { return @{ hu = ('Egyes részek hiányoznak. Töltsd le őket kézzel (' + $page + '), tedd a tools\_inbox mappába' + $fn + ', és futtasd újra a Telepítőt.');
                                   en = ('Some parts are missing. Download them by hand (' + $page + '), put them in tools\_inbox' + $fe + ' and run Setup again.') } }
        'failed'       { return @{ hu = ('Minden forrás és letöltési mód hibát adott (okok lent). Próbáld újra később vagy másik hálózaton, vagy töltsd le kézzel (' + $page + ') a tools\_inbox mappába' + $fn + '.');
                                   en = ('Every source and transport failed (reasons below). Try again later or on another network, or download it by hand (' + $page + ') into tools\_inbox' + $fe + '.') } }
    }
    return $null
}

# One results.json item. $Parts = Get-KitPackagePart results; $Install = Invoke-KitInstaller result or $null;
# $Stage = '' | 'extract' | 'install' (where a fetched package still failed); $ErrText = that failure's text.
function New-KitResultItem($Pkg, $Build, [string]$Status, $Parts, $Install, [string]$Stage, [string]$ErrText) {
    $first = $null; $inbox = @(); $att = @(); $ps = @()
    foreach ($p in @($Parts)) {
        if ($null -eq $p) { continue }
        if (-not $first -and $p['status'] -eq 'ok') { $first = $p }
        $ps += @{ n = $p['part']; status = $p['status']; rung = $p['rung']; source = $p['source']; transport = $p['transport'];
                  file = [string]([IO.Path]::GetFileName([string]$p['file'])) }
        foreach ($a in @($p['attempts'])) { if ($null -ne $a) { $a['part'] = $p['part']; $att += $a } }
    }
    foreach ($part in (Get-KitBuildParts $Build)) { $rx = Get-KitPartInbox $part; if ($rx) { $inbox += $rx } }
    $it = @{ id = [string]$Pkg['id']; name = [string]$Pkg['name']; status = $Status; build = [string](Get-Key $Build 'id' '');
             version = [string](Get-Key $Build 'version' ''); date = (Get-Date).ToString('s'); page = [string](Get-Key $Pkg 'page' '');
             inbox = $inbox; parts = $ps; attempts = $att; stage = $Stage; error = $ErrText; next = $null }
    if ($first) { $it['rung'] = $first['rung']; $it['source'] = $first['source']; $it['transport'] = $first['transport'] }
    if ($Install) {
        $it['install'] = @{ status = $Install['status']; rung = $Install['rung']; code = $Install['code']; reboot = $Install['reboot']; attempts = $Install['attempts'] }
    }
    if ($Status -ne 'ok') { $it['next'] = Get-KitNextStep $Status $Pkg ([string]($inbox -join ' | ')) $Stage }
    return $it
}

# ---------------------------------------------------------------- Journal, uninstall, clean replace (SK-4)
# journal.ps1 only defines functions and settings; without it the kit still installs, but nothing is journalled.
$JournalLib = Join-Path $CoreDir 'journal.ps1'
if (Test-Path -LiteralPath $JournalLib) { . $JournalLib }
