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
            if ($eds -and $edition -and -not (@($eds) -contains $edition)) { continue }
            return $b
        }
    }
    return $null
}

# The environment Setup builds for: 'auto' = this PC, 'modern' = Windows 10/11, 'legacy' = Windows 7/8.1 (this PC's arch).
function Get-KitTargetEnv([string]$Target, $OS) {
    if (-not $OS) { $OS = Get-KitOS }
    $arch = [string](Get-Key $OS 'arch' 'x64')
    if ($Target -eq 'legacy') { return @{ version = $KitOsWin7; arch = $arch; target = 'legacy' } }
    if ($Target -eq 'modern') { return @{ version = '10.0.19045'; arch = $arch; target = 'modern' } }
    return @{ version = [string](Get-Key $OS 'version' ''); arch = $arch; target = 'auto'; edition = (Get-Key $OS 'edition' $null) }
}

# A build as a list of parts; a single-source build is one part. Each part: @{ n; strip; subdir; sources }.
function Get-KitBuildParts($Build) {
    $parts = Get-Key $Build 'parts' $null
    if ($null -ne $parts) { return ,@($parts) }
    $one = @{ n = 1; strip = (Get-Key $Build 'strip' $null); subdir = (Get-Key $Build 'subdir' $null); sources = @(Get-Key $Build 'sources' @()) }
    return ,@($one)
}

# The source Setup uses today (SK-1): the first non-mirror, non-inbox rung, else the inbox rung.
# Walking every rung in order is SK-2.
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
        'inbox'         { return 'inbox /' + (Get-Key $Src 'inbox' '') + '/' }
        'manual'        { return 'inbox /' + (Get-Key $Src 'inbox' '') + '/' }
    }
    return $t
}

# ---------------------------------------------------------------- System facts
function Get-KitOS {
    $v = [Environment]::OSVersion.Version
    $isWin = ([Environment]::OSVersion.Platform -eq 'Win32NT')
    $legacy = $isWin -and ($v.Major -eq 6)          # 6.1 = Win7, 6.2 = Win8, 6.3 = Win8.1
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
    return @{ version = $v.ToString(); major = $v.Major; minor = $v.Minor; build = $v.Build; legacy = $legacy;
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

function Get-CurlExe {
    if (-not $env:SystemRoot) { return $null }
    $c = Join-Path $env:SystemRoot 'System32\curl.exe'
    if (Test-Path $c) { return $c }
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
        $curl = Get-CurlExe
        if ($curl) {
            $out = & $curl -sSL -A $UA $Url 2>$null
            if ($LASTEXITCODE -eq 0 -and $out) { return ($out -join "`n") }
        }
        throw "Web request failed: $Url ($err)"
    }
}

# Streams a URL to a file and calls $OnProgress with (bytesDone, bytesTotal).
function Invoke-KitDownload([string]$Url, [string]$OutFile, [scriptblock]$OnProgress, [string]$UA = $KitUA) {
    $tmp = $OutFile + '.part'
    if (Test-Path $tmp) { Remove-Item $tmp -Force }
    $ok = $false; $err = ''
    try {
        $req = [System.Net.HttpWebRequest]::Create($Url)
        $req.UserAgent = $UA
        $req.AllowAutoRedirect = $true
        $req.MaximumAutomaticRedirections = 20
        $req.Timeout = 60000
        $req.ReadWriteTimeout = 120000
        $resp = $req.GetResponse()
        $total = $resp.ContentLength
        $in = $resp.GetResponseStream()
        $fs = New-Object System.IO.FileStream($tmp, [System.IO.FileMode]::Create)
        $buf = New-Object byte[] 262144
        $done = 0; $last = [DateTime]::MinValue
        try {
            while (($n = $in.Read($buf, 0, $buf.Length)) -gt 0) {
                $fs.Write($buf, 0, $n); $done += $n
                if ($OnProgress -and (([DateTime]::Now - $last).TotalMilliseconds -gt 250)) {
                    & $OnProgress $done $total; $last = [DateTime]::Now
                }
            }
        } finally { $fs.Close(); $in.Close(); $resp.Close() }
        if ($OnProgress) { & $OnProgress $done $total }
        $ok = $true
    } catch { $err = $_.Exception.Message }

    if (-not $ok) {
        $curl = Get-CurlExe
        if ($curl) {
            Write-KitLog "WebClient failed ($err), retrying with curl: $Url" 'WARN' | Out-Null
            & $curl -sSL -A $UA -o $tmp $Url 2>$null
            if ($LASTEXITCODE -eq 0 -and (Test-Path $tmp)) { $ok = $true }
        }
    }
    if (-not $ok -and $env:SystemRoot -and (Test-Path (Join-Path $env:SystemRoot 'System32\bitsadmin.exe'))) {
        Write-KitLog "Retrying with BITS: $Url" 'WARN' | Out-Null
        & bitsadmin.exe /transfer ServiceKit /download /priority foreground $Url $tmp 2>&1 | Out-Null
        if (Test-Path $tmp) { $ok = $true }
    }
    if (-not $ok) { throw "Download failed: $err" }

    # Reject HTML pages masquerading as downloads (mirror pickers, login walls).
    $head = New-Object byte[] 512
    $fs2 = [System.IO.File]::OpenRead($tmp)
    try { $read = $fs2.Read($head, 0, 512) } finally { $fs2.Close() }
    $txt = [System.Text.Encoding]::ASCII.GetString($head, 0, $read).TrimStart().ToLower()
    $isArchiveExpected = ($OutFile -match '\.(zip|7z|exe|msi|iso)$')
    if ($isArchiveExpected -and ($txt.StartsWith('<!doctype html') -or $txt.StartsWith('<html') -or $txt.StartsWith('<?xml'))) {
        Remove-Item $tmp -Force
        throw 'The server returned a web page instead of the file (download page changed or needs a click).'
    }
    if (Test-Path $OutFile) { Remove-Item $OutFile -Force }
    Move-Item $tmp $OutFile -Force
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
