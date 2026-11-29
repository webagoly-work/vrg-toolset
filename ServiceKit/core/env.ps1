<#
  ServiceKit Környezet / Environment fingerprint (SK-3)
  Detects what the kit's installer must know about a PC and writes state\env.json:
    { "format": "vrg-kit-env", "version": 1, "created": ..., "fields": { <name>: { "v": ..., "src": ... } },
      "derived": { version, build, arch, edition, editionFamily, legacyClass, winget, ... }, "blockers": [ {id, level, hu, en} ],
      "host": <sha256/12 of computer name + MachineGuid, or null> }

  powershell -NoProfile -ExecutionPolicy Bypass -File core\env.ps1                   -> <kit>\state\env.json
  env.ps1 -EnvOut D:\client-pc.env.json -EnvNoNet                                      -> another file, no network probe
  env.ps1 -EnvNcsiUrl http://127.0.0.1:8080/f/connecttest.txt                          -> tests (or $env:VRG_KIT_NCSI_URL)
  . core\env.ps1     (dot-sourced: only defines the functions; kit.ps1 does this for Get-KitLegacyClass)

  src = where a value came from: cim (WMI/CIM), reg (registry), env (environment/runtime/files), cmd (a command or
  cmdlet output, incl. the NCSI probe), none (not found; then "note" says why, "needsAdmin": true when only an
  elevated run can read it). Report only: nothing here changes the PC, bypasses a policy or asks for elevation.

  Rules: PowerShell 2.0-safe (no ConvertTo/From-Json, no [ordered], no -in). Runs in Constrained Language Mode:
  FullLanguage-only calls (hashing, WebRequest, WindowsPrincipal, file APIs) are tried and fall back; if a scan
  still fails, a minimal env.json is written and the exit code stays 0. Never wmic (removed from Windows 11).
  Every WMI/CIM query runs in a background job that is stopped after -EnvCimTimeout seconds (default 10); where
  jobs are refused (forced CLM) Get-CimInstance runs inline with -OperationTimeoutSec; without either, no WMI.
  Param names carry an Env prefix because dot-sourcing defines them in the caller's scope.
#>
param(
    [string]$EnvOut = '',
    [string]$EnvNcsiUrl = '',
    [switch]$EnvNoNet,
    [switch]$EnvRawSerial,
    [int]$EnvCimTimeout = 10,
    [switch]$EnvQuiet
)

$KitEnvFormat  = 'vrg-kit-env'
$KitEnvVersion = 1
$KitEnvScript  = $MyInvocation.MyCommand.Path
$KitEnvNcsiDefault = 'http://www.msftconnecttest.com/connecttest.txt'
$KitEnvSrcAll  = @('cim', 'reg', 'env', 'cmd', 'none')

# ---------------------------------------------------------------- the one legacy definition (kit.ps1 uses it too)
# build < 9200 -> Windows 7 class (also Vista / Server 2008 R2), < 10240 -> Windows 8 / 8.1 class, else modern.
function Get-KitLegacyClass($Build) {
    $b = 0
    try { $b = [int]$Build } catch { return $null }
    if ($b -le 0) { return $null }
    if ($b -lt 9200) { return 'win7' }
    if ($b -lt 10240) { return 'win81' }
    return $null
}

# EditionID (registry) -> family the catalogue's builds[].editions may name: home|pro|enterprise|ltsc|education|server|se.
function Get-KitEditionFamily([string]$EditionId) {
    if (-not $EditionId) { return '' }
    $e = $EditionId.ToLower()
    if ($e -match '^server') { return 'server' }
    if ($e -match '^(iot)?enterprises') { return 'ltsc' }
    if ($e -match '^(iot)?enterprise') { return 'enterprise' }
    if ($e -match '^education') { return 'education' }
    if ($e -match '^professional|^ultimate|^business') { return 'pro' }
    if ($e -match '^core|^home|^starter') { return 'home' }
    if ($e -match '^cloud') { return 'se' }
    return $e
}

# Which PC a scan belongs to: sha256 of computer name + MachineGuid, first 12 hex (never the raw values). The stick
# moves between PCs, so stateenv.json can be another PC's scan; kit.ps1 Test-KitEnvThisPC compares this.
# $null where hashing is not allowed (Constrained Language Mode); the caller then falls back to the build number.
function Get-KitEnvHostId {
    $g = Get-KitEnvReg 'HKLM:\SOFTWARE\Microsoft\Cryptography' 'MachineGuid'
    $s = ([string]$env:COMPUTERNAME + '|' + [string]$g).ToLower()
    try {
        $h = [System.Security.Cryptography.SHA256]::Create()
        $hex = ''
        foreach ($x in $h.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($s))) { $hex += $x.ToString('x2') }
        return $hex.Substring(0, 12)
    } catch { return $null }
}

# ---------------------------------------------------------------- JSON writer (PS 2.0 and CLM safe, ASCII output)
function ConvertTo-KitEnvJsonString([string]$s) {
    if ($s -match '^[\x20\x21\x23-\x5b\x5d-\x7e]*$') { return '"' + $s + '"' }
    $o = '"'
    foreach ($ch in $s.ToCharArray()) {
        $c = [int]$ch
        if ($c -eq 34) { $o += '\"' }
        elseif ($c -eq 92) { $o += '\\' }
        elseif ($c -eq 10) { $o += '\n' }
        elseif ($c -eq 13) { $o += '\r' }
        elseif ($c -eq 9) { $o += '\t' }
        elseif ($c -lt 32 -or $c -gt 126) { $o += '\u' + ('{0:x4}' -f $c) }
        else { $o += [string]$ch }
    }
    return $o + '"'
}

function ConvertTo-KitEnvJson($o, [int]$Depth = 0) {
    if ($Depth -gt 20) { return 'null' }
    if ($null -eq $o) { return 'null' }
    if ($o -is [bool]) { if ($o) { return 'true' }; return 'false' }
    if ($o -is [string] -or $o -is [char]) { return (ConvertTo-KitEnvJsonString ([string]$o)) }
    if ($o -is [int] -or $o -is [long] -or $o -is [int16] -or $o -is [byte] -or $o -is [uint16] -or $o -is [uint32] -or $o -is [uint64] -or $o -is [sbyte]) { return [string]$o }
    if ($o -is [double] -or $o -is [single] -or $o -is [decimal]) {
        $t = [string]$o
        if ($t -match '^-?\d+(\.\d+)?([eE][-+]?\d+)?$') { return $t }
        return 'null'
    }
    if ($o -is [datetime]) { return (ConvertTo-KitEnvJsonString $o.ToString('s')) }
    if ($o -is [hashtable] -or $o -is [System.Collections.IDictionary]) {
        $parts = @()
        foreach ($k in @($o.Keys | Sort-Object)) { $parts += ((ConvertTo-KitEnvJsonString ([string]$k)) + ':' + (ConvertTo-KitEnvJson $o[$k] ($Depth + 1))) }
        return '{' + ($parts -join ',') + '}'
    }
    if ($o -is [array] -or $o -is [System.Collections.IList]) {
        $parts = @()
        foreach ($x in $o) { $parts += (ConvertTo-KitEnvJson $x ($Depth + 1)) }
        return '[' + ($parts -join ',') + ']'
    }
    return (ConvertTo-KitEnvJsonString ([string]$o))
}

# ---------------------------------------------------------------- small probe helpers
function Test-KitEnvFull {
    try { return ([string]$ExecutionContext.SessionState.LanguageMode -eq 'FullLanguage') } catch { return $false }
}

function New-KitEnvField($V, [string]$Src, [string]$Note) {
    $fx = @{ v = $V; src = $Src }
    if ($Note) { $fx['note'] = $Note }
    return $fx
}

function New-KitEnvNone([string]$Note, [bool]$NeedsAdmin) {
    $fx = @{ v = $null; src = 'none' }
    if ($Note) { $fx['note'] = $Note }
    if ($NeedsAdmin) { $fx['needsAdmin'] = $true }
    return $fx
}

function Get-KitEnvRegKey([string]$Path) {
    try { return (Get-ItemProperty -LiteralPath $Path -ErrorAction Stop) } catch { return $null }
}

function Get-KitEnvReg([string]$Path, [string]$Name) {
    try {
        $p = Get-ItemProperty -LiteralPath $Path -Name $Name -ErrorAction Stop
        return $p.$Name
    } catch { return $null }
}

function Get-KitEnvText($v) {
    if ($null -eq $v) { return $null }
    $t = ([string]$v).Trim()
    if (-not $t) { return $null }
    return $t
}

# Rounding without [Math] (not a core type in Constrained Language Mode).
function Get-KitEnvRound($X, [int]$Digits) {
    if ($null -eq $X) { return $null }
    $m = 1; for ($i = 0; $i -lt $Digits; $i++) { $m = $m * 10 }
    $v = [double]$X * $m
    if ($v -ge 0) { $n = [long]($v - ($v % 1)); if (($v % 1) -ge 0.5) { $n++ } } else { $n = -[long](-$v - (-$v % 1)) }
    if ($Digits -eq 0) { return $n }
    return ([double]$n / $m)
}

# Runs an external program, returns its stdout text, or $null when it is missing, fails to start or runs over the
# timeout (the process is then stopped). No window, stdin not used.
# FullLanguage: System.Diagnostics.Process through cmd /s /c "... > tmp" (PS 2.0's Start-Process -PassThru loses
# fast-exiting processes). Constrained Language: Start-Process -RedirectStandardOutput (PS 3.0+, where CLM exists).
function Invoke-KitEnvCmd([string]$Exe, [string]$ArgLine, [int]$Timeout = 8) {
    $tmp = Join-Path $env:TEMP ('vrg-kit-env-' + [string](Get-Random) + '.txt')
    $p = $null
    if (Test-KitEnvFull) {
        try {
            $si = New-Object System.Diagnostics.ProcessStartInfo
            $si.FileName = Join-Path $env:SystemRoot 'System32\cmd.exe'
            $si.Arguments = '/d /s /c ""' + $Exe + '" ' + $ArgLine + ' > "' + $tmp + '" 2>nul"'
            $si.UseShellExecute = $false; $si.CreateNoWindow = $true
            $p = [System.Diagnostics.Process]::Start($si)
            if (-not $p.WaitForExit($Timeout * 1000)) {
                try { $p.Kill() } catch { }
                return $null
            }
            if (-not (Test-Path -LiteralPath $tmp)) { return $null }
            return ([System.IO.File]::ReadAllText($tmp))
        } catch { return $null }
        finally { if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue } }
    }
    try {
        $sp = @{ FilePath = $Exe; NoNewWindow = $true; PassThru = $true; RedirectStandardOutput = $tmp; ErrorAction = 'Stop' }
        if ($ArgLine) { $sp['ArgumentList'] = $ArgLine }
        $p = Start-Process @sp
        $ok = $true
        try { $p | Wait-Process -Timeout $Timeout -ErrorAction Stop } catch { $ok = $false }
        if (-not $ok -or -not $p.HasExited) {
            try { $p | Stop-Process -Force -ErrorAction Stop } catch { }
            return $null
        }
        if (-not (Test-Path -LiteralPath $tmp)) { return '' }
        return ((Get-Content -LiteralPath $tmp -ErrorAction Stop) -join "`n")
    } catch { return $null }
    finally { if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue } }
}

# ---------------------------------------------------------------- WMI / CIM, in a job with a timeout
# The queries per set: @(key, class, namespace, filter, properties). 'core' = cimv2, 'ext' = the other namespaces.
function Get-KitEnvCimQueries([string]$Set, [bool]$Admin) {
    $q = @()
    if ($Set -eq 'core') {
        $q += ,@('cs', 'Win32_ComputerSystem', '', '', @('Manufacturer', 'Model', 'TotalPhysicalMemory', 'PartOfDomain', 'Domain', 'HypervisorPresent', 'SystemType'))
        $q += ,@('bios', 'Win32_BIOS', '', '', @('SerialNumber', 'SMBIOSBIOSVersion', 'Manufacturer'))
        $q += ,@('os', 'Win32_OperatingSystem', '', '', @('Caption', 'Version', 'BuildNumber', 'OSArchitecture', 'OperatingSystemSKU'))
        $q += ,@('cpu', 'Win32_Processor', '', '', @('Name', 'Architecture', 'NumberOfCores', 'NumberOfLogicalProcessors', 'VirtualizationFirmwareEnabled', 'SecondLevelAddressTranslationExtensions'))
        $q += ,@('gpu', 'Win32_VideoController', '', '', @('Name', 'AdapterRAM', 'DriverVersion'))
        $q += ,@('ldisk', 'Win32_LogicalDisk', '', 'DriveType=3', @('DeviceID', 'Size', 'FreeSpace', 'FileSystem'))
        $q += ,@('ddrive', 'Win32_DiskDrive', '', '', @('Model', 'Size', 'InterfaceType', 'MediaType'))
        $q += ,@('tpmPnp', 'Win32_PnPEntity', '', "PNPClass='SecurityDevices'", @('Name'))
    } else {
        $q += ,@('pdisk', 'MSFT_PhysicalDisk', 'root\Microsoft\Windows\Storage', '', @('FriendlyName', 'MediaType', 'BusType', 'Size'))
        $q += ,@('dg', 'Win32_DeviceGuard', 'root\Microsoft\Windows\DeviceGuard', '', @('CodeIntegrityPolicyEnforcementStatus', 'UsermodeCodeIntegrityPolicyEnforcementStatus', 'VirtualizationBasedSecurityStatus'))
        if ($Admin) { $q += ,@('tpm', 'Win32_Tpm', 'root\cimv2\Security\MicrosoftTpm', '', @('SpecVersion', 'IsEnabled_InitialValue', 'IsActivated_InitialValue', 'ManufacturerVersion')) }
    }
    return ,$q
}

# WMI objects -> plain hashtables (strings, bools, numbers) that survive job serialisation and the JSON writer.
function ConvertFrom-KitEnvCimObjects($List, $Props) {
    $out = @()
    foreach ($o in @($List)) {
        if ($null -eq $o) { continue }
        $h = @{}
        foreach ($p in @($Props)) {
            $v = $o.$p
            if ($null -eq $v) { continue }
            if ($v -is [bool] -or $v -is [string]) { $h[$p] = $v }
            else { try { $h[$p] = [double]$v } catch { $h[$p] = [string]$v } }
        }
        $out += $h
    }
    return ,$out
}

# Runs one set in a separate process (Start-Job). Self-contained: a job cannot see this script's functions.
$KitEnvCimBlock = {
    param([string]$Set, $Queries)
    $useCim = $null -ne (Get-Command Get-CimInstance -ErrorAction SilentlyContinue)
    $r = @{ errors = @() }
    function Q([string]$Cls, [string]$Ns, [string]$Filter, [string[]]$Props) {
        if ($useCim) {
            $a = @{ ClassName = $Cls; ErrorAction = 'Stop'; OperationTimeoutSec = 8 }
            if ($Ns) { $a['Namespace'] = $Ns }
            if ($Filter) { $a['Filter'] = $Filter }
            $list = @(Get-CimInstance @a)
        } else {
            $a = @{ Class = $Cls; ErrorAction = 'Stop' }
            if ($Ns) { $a['Namespace'] = $Ns }
            if ($Filter) { $a['Filter'] = $Filter }
            $list = @(Get-WmiObject @a)
        }
        $out = @()
        foreach ($o in $list) {
            $h = @{}
            foreach ($p in $Props) {
                $v = $o.$p
                if ($null -eq $v) { continue }
                if ($v -is [bool] -or $v -is [string]) { $h[$p] = $v }
                else { try { $h[$p] = [double]$v } catch { $h[$p] = [string]$v } }
            }
            $out += $h
        }
        return ,$out
    }
    foreach ($x in @($Queries)) {
        try { $r[[string]$x[0]] = Q ([string]$x[1]) ([string]$x[2]) ([string]$x[3]) ([string[]]@($x[4])) } catch { $r['errors'] += ([string]$x[0] + ': ' + $_.Exception.Message) }
    }
    return $r
}

# The same queries as in-process WMI jobs (Get-WmiObject -AsJob): the PS 2.0 path when Start-Job cannot start a
# background process (seen with a broken powershell.exe.config). Each query has its own job and the same deadline.
function Get-KitEnvWmiJobs($Queries, [int]$Timeout) {
    $r = @{ errors = @() }
    $js = @()
    foreach ($x in @($Queries)) {
        try {
            $a = @{ Class = [string]$x[1]; AsJob = $true; ErrorAction = 'Stop' }
            if ($x[2]) { $a['Namespace'] = [string]$x[2] }
            if ($x[3]) { $a['Filter'] = [string]$x[3] }
            $js += ,@($x, (Get-WmiObject @a))
        } catch { $r['errors'] += ([string]$x[0] + ': ' + $_.Exception.Message) }
    }
    $deadline = (Get-Date).AddSeconds($Timeout)
    foreach ($pair in $js) {
        $x = $pair[0]; $j = $pair[1]
        $left = [int](($deadline - (Get-Date)).TotalSeconds); if ($left -lt 1) { $left = 1 }
        try { [void](Wait-Job -Job $j -Timeout $left) } catch { }
        $st = [string]$j.State
        if ($st -eq 'Completed') { try { $r[[string]$x[0]] = ConvertFrom-KitEnvCimObjects @(Receive-Job -Job $j -ErrorAction Stop) $x[4] } catch { $r['errors'] += ([string]$x[0] + ': ' + $_.Exception.Message) } }
        elseif ($st -eq 'Failed') { $r['errors'] += ([string]$x[0] + ': failed') }
        else { $r['errors'] += ([string]$x[0] + ': timeout'); try { Stop-Job -Job $j -ErrorAction Stop } catch { } }
        try { Remove-Job -Job $j -Force -ErrorAction Stop } catch { }
    }
    return $r
}

# Both sets, each within -EnvCimTimeout seconds. Order: Start-Job (a separate process, stopped on timeout) ->
# inline Get-CimInstance -OperationTimeoutSec (jobs refused, e.g. forced CLM) -> Get-WmiObject -AsJob (PS 2.0).
function Get-KitEnvCim([int]$Timeout, [bool]$Admin) {
    $res = @{ core = $null; ext = $null; notes = @(); mode = 'job' }
    $sets = @('core', 'ext')
    $Q = @{}; foreach ($set in $sets) { $Q[$set] = Get-KitEnvCimQueries $set $Admin }
    $jobs = @{}
    $retry = @()
    foreach ($set in $sets) {
        try { $jobs[$set] = Start-Job -ScriptBlock $KitEnvCimBlock -ArgumentList $set, $Q[$set] -ErrorAction Stop }
        catch { $res['notes'] += ('job refused: ' + $_.Exception.Message); $retry = $sets; break }
    }
    if ($retry.Count -eq 0) {
        $deadline = (Get-Date).AddSeconds($Timeout)
        foreach ($set in $sets) {
            $j = $jobs[$set]
            $left = [int](($deadline - (Get-Date)).TotalSeconds)
            if ($left -lt 1) { $left = 1 }
            try { [void](Wait-Job -Job $j -Timeout $left) } catch { }
            $st = [string]$j.State
            if ($st -eq 'Completed') {
                try { $res[$set] = @(Receive-Job -Job $j -ErrorAction Stop)[0] } catch { $res['notes'] += ($set + ': ' + $_.Exception.Message) }
            } elseif ($st -eq 'Failed') {
                $why = ''; try { $why = [string]$j.ChildJobs[0].JobStateInfo.Reason.Message } catch { }
                $res['notes'] += ($set + ': job failed ' + $why); $retry += $set
            } else {
                $res['notes'] += ($set + ': timeout after ' + $Timeout + ' s, stopped')
                try { Stop-Job -Job $j -ErrorAction Stop } catch { }
            }
            try { Remove-Job -Job $j -Force -ErrorAction Stop } catch { }
        }
        if ($retry.Count -eq 0) { return $res }
    } else {
        foreach ($set in @($jobs.Keys)) { try { Stop-Job -Job $jobs[$set]; Remove-Job -Job $jobs[$set] -Force } catch { } }
    }
    if ($null -ne (Get-Command Get-CimInstance -ErrorAction SilentlyContinue)) {
        $res['mode'] = 'inline'
        foreach ($set in $retry) { try { $res[$set] = & $KitEnvCimBlock $set $Q[$set] } catch { $res['notes'] += ($set + ': ' + $_.Exception.Message) } }
    } elseif (Test-KitEnvFull) {
        $res['mode'] = 'wmijob'
        foreach ($set in $retry) { try { $res[$set] = Get-KitEnvWmiJobs $Q[$set] $Timeout } catch { $res['notes'] += ($set + ': ' + $_.Exception.Message) } }
    } else {
        $res['mode'] = 'none'
        $res['notes'] += 'no WMI: no timeout-safe path'
    }
    return $res
}

function Get-KitEnvCimList($Part, [string]$Key) {
    if ($null -eq $Part) { return ,@() }
    $v = $null
    try { $v = $Part[$Key] } catch { }
    if ($null -eq $v) { return ,@() }
    return ,@($v)
}

function Get-KitEnvCimOne($Part, [string]$Key) {
    $l = Get-KitEnvCimList $Part $Key
    if ($l.Count -gt 0) { return $l[0] }
    return $null
}

function Test-KitEnvCimHas($Part, [string]$Key) {
    if ($null -eq $Part) { return $false }
    try { return ($null -ne $Part[$Key]) } catch { return $false }
}

# ---------------------------------------------------------------- parsers (tested on their own)
# HKLM\...\Internet Settings\Connections WinHttpSettings: DWORD size, DWORD counter, DWORD flags, DWORD proxyLen,
# proxy (ASCII), DWORD bypassLen, bypass. flags 1 = direct, 3 = proxy.
function ConvertFrom-KitEnvWinHttp($Bytes) {
    if ($null -eq $Bytes) { return $null }
    $b = @($Bytes)
    if ($b.Count -lt 16) { return $null }
    $flags = [int]$b[8]
    $len = [int]$b[12] + 256 * [int]$b[13] + 65536 * [int]$b[14]
    $proxy = ''
    if ($len -gt 0 -and (16 + $len) -le $b.Count) { for ($i = 16; $i -lt 16 + $len; $i++) { $proxy += [string][char][int]$b[$i] } }
    $bypass = ''
    $o = 16 + $len
    if (($o + 4) -le $b.Count) {
        $bl = [int]$b[$o] + 256 * [int]$b[$o + 1]
        if ($bl -gt 0 -and ($o + 4 + $bl) -le $b.Count) { for ($i = $o + 4; $i -lt $o + 4 + $bl; $i++) { $bypass += [string][char][int]$b[$i] } }
    }
    if (($flags -band 2) -and $proxy) { return @{ mode = 'proxy'; server = $proxy; bypass = $bypass } }
    return @{ mode = 'direct' }
}

function ConvertFrom-KitEnvDsreg([string]$Text) {
    if (-not $Text) { return $null }
    $r = @{}
    foreach ($k in @('AzureAdJoined', 'DomainJoined', 'WorkplaceJoined', 'EnterpriseJoined')) {
        $m = [regex]::Match($Text, '(?im)^\s*' + $k + '\s*:\s*(\w+)')
        if ($m.Success) { $r[$k] = ($m.Groups[1].Value.ToUpper() -eq 'YES') }
    }
    $m = [regex]::Match($Text, '(?im)^\s*MdmUrl\s*:\s*(\S+)')
    $r['mdmUrl'] = $m.Success
    if ($r.Count -le 1 -and -not $m.Success) { return $null }
    return $r
}

# The serial number: never stored raw by default. sha256 of the trimmed text, first 12 hex characters.
function Get-KitEnvSerial($Raw, [string]$Src, [bool]$Keep) {
    $s = Get-KitEnvText $Raw
    if (-not $s) { return (New-KitEnvNone 'no serial number reported' $false) }
    if ($s -match '^(?i)(0+|none|default string|to be filled by o\.e\.m\.|system serial number|not specified|not applicable|n/a|chassis serial number|123456789|oem|invalid)$') {
        return (New-KitEnvField $null $Src 'placeholder serial (not unique)')
    }
    if ($Keep) { return (New-KitEnvField $s $Src 'raw (-EnvRawSerial)') }
    try {
        $h = [System.Security.Cryptography.SHA256]::Create()
        $bytes = $h.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($s))
        $hex = ''
        foreach ($x in $bytes) { $hex += $x.ToString('x2') }
        $fx = New-KitEnvField $hex.Substring(0, 12) $Src ''
        $fx['hashed'] = 'sha256/12'
        return $fx
    } catch {
        return (New-KitEnvField $null $Src 'hash unavailable in this language mode; raw value not stored')
    }
}

# NCSI probe: the body must be exactly "Microsoft Connect Test". -> @{ v = ok|captive|offline|skipped; note }
function Test-KitEnvInternet([string]$Url, [int]$TimeoutMs = 4000) {
    $expect = 'Microsoft Connect Test'
    if (Test-KitEnvFull) {
        $resp = $null
        try {
            $rq = [System.Net.WebRequest]::Create($Url)
            $rq.Timeout = $TimeoutMs; $rq.ReadWriteTimeout = $TimeoutMs
            try { $rq.UserAgent = 'Microsoft NCSI' } catch { }
            $resp = $rq.GetResponse()
            $sr = New-Object System.IO.StreamReader($resp.GetResponseStream())
            $body = $sr.ReadToEnd(); $sr.Close()
            if ($body.Trim() -eq $expect) { return @{ v = 'ok'; note = 'NCSI ' + $Url } }
            return @{ v = 'captive'; note = 'unexpected answer (captive portal or proxy page)' }
        } catch {
            $ex = $_.Exception
            while ($ex.InnerException) { $ex = $ex.InnerException }
            $hasResp = $false
            try { $hasResp = ($null -ne $_.Exception.InnerException.Response) } catch { }
            if ($hasResp) { return @{ v = 'captive'; note = 'HTTP error: ' + $ex.Message } }
            return @{ v = 'offline'; note = $ex.Message }
        } finally { if ($resp) { try { $resp.Close() } catch { } } }
    }
    if ($null -ne (Get-Command Invoke-WebRequest -ErrorAction SilentlyContinue)) {
        $sec = [int]($TimeoutMs / 1000); if ($sec -lt 1) { $sec = 1 }
        try {
            $r = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec $sec -ErrorAction Stop
            if (([string]$r.Content).Trim() -eq $expect) { return @{ v = 'ok'; note = 'NCSI ' + $Url } }
            return @{ v = 'captive'; note = 'unexpected answer (captive portal or proxy page)' }
        } catch {
            $hasResp = $false
            try { $hasResp = ($null -ne $_.Exception.Response) } catch { }
            if ($hasResp) { return @{ v = 'captive'; note = 'HTTP error: ' + $_.Exception.Message } }
            return @{ v = 'offline'; note = $_.Exception.Message }
        }
    }
    return @{ v = 'skipped'; note = 'no HTTP client in this language mode' }
}

# ---------------------------------------------------------------- the scan
function Get-KitEnvFields($Opt) {
    $F = @{}
    $notes = @()
    $full = Test-KitEnvFull
    $nt = 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion'
    $ntp = Get-KitEnvRegKey $nt
    $biosKey = Get-KitEnvRegKey 'HKLM:\HARDWARE\DESCRIPTION\System\BIOS'

    # -- runtime: language mode, PS, admin (admin first: it decides the admin-only probes)
    $lm = $null
    try { $lm = [string]$ExecutionContext.SessionState.LanguageMode } catch { }
    if ($lm) { $F['languageMode'] = New-KitEnvField $lm 'env' '' } else { $F['languageMode'] = New-KitEnvField 'unknown' 'none' 'reading the language mode failed (NoLanguage/Restricted session)' }
    try { $F['psVersion'] = New-KitEnvField ([string]$PSVersionTable.PSVersion) 'env' '' } catch { $F['psVersion'] = New-KitEnvNone 'no $PSVersionTable' $false }
    $eng = @()
    foreach ($k in @('1', '3')) { $pv = Get-KitEnvReg ('HKLM:\SOFTWARE\Microsoft\PowerShell\' + $k + '\PowerShellEngine') 'PowerShellVersion'; if ($pv) { $eng += [string]$pv } }
    if ($eng.Count -gt 0) { $F['psEngines'] = New-KitEnvField $eng 'reg' '' } else { $F['psEngines'] = New-KitEnvNone 'no PowerShellEngine keys' $false }

    $admin = $null
    if ($full) {
        try {
            $id = [Security.Principal.WindowsIdentity]::GetCurrent()
            $admin = (New-Object Security.Principal.WindowsPrincipal($id)).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
            $F['admin'] = New-KitEnvField ([bool]$admin) 'env' ''
        } catch { $admin = $null }
    }
    if ($null -eq $admin) {
        $wg = Invoke-KitEnvCmd 'whoami.exe' '/groups' 6
        if ($null -ne $wg) { $admin = ($wg -match 'S-1-16-12288'); $F['admin'] = New-KitEnvField ([bool]$admin) 'cmd' 'whoami /groups (High Mandatory Level)' }
        else { $admin = $false; $F['admin'] = New-KitEnvNone 'could not tell' $false }
    }

    # -- WMI / CIM
    $cim = Get-KitEnvCim ([int]$Opt['cimTimeout']) ([bool]$admin)
    $C = $cim['core']; $X = $cim['ext']
    foreach ($n in @($cim['notes'])) { $notes += ('cim ' + $n) }
    foreach ($part in @($C, $X)) { if ($part) { foreach ($e in (Get-KitEnvCimList $part 'errors')) { if ($e) { $notes += ('cim ' + $e) } } } }
    $cs = Get-KitEnvCimOne $C 'cs'; $bios = Get-KitEnvCimOne $C 'bios'; $os = Get-KitEnvCimOne $C 'os'; $cpu = Get-KitEnvCimOne $C 'cpu'

    # -- machine
    $v = $null; if ($cs) { $v = Get-KitEnvText $cs['Manufacturer'] }
    if ($v) { $F['manufacturer'] = New-KitEnvField $v 'cim' '' }
    elseif ($biosKey -and (Get-KitEnvText $biosKey.SystemManufacturer)) { $F['manufacturer'] = New-KitEnvField (Get-KitEnvText $biosKey.SystemManufacturer) 'reg' '' }
    else { $F['manufacturer'] = New-KitEnvNone 'not reported' $false }
    $v = $null; if ($cs) { $v = Get-KitEnvText $cs['Model'] }
    if ($v) { $F['model'] = New-KitEnvField $v 'cim' '' }
    elseif ($biosKey -and (Get-KitEnvText $biosKey.SystemProductName)) { $F['model'] = New-KitEnvField (Get-KitEnvText $biosKey.SystemProductName) 'reg' '' }
    else { $F['model'] = New-KitEnvNone 'not reported' $false }
    if ($bios) { $F['serial'] = Get-KitEnvSerial $bios['SerialNumber'] 'cim' ([bool]$Opt['rawSerial']) } else { $F['serial'] = New-KitEnvNone 'WMI unavailable (the registry has no serial)' $false }
    $v = $null; if ($bios) { $v = Get-KitEnvText $bios['SMBIOSBIOSVersion'] }
    if ($v) { $F['biosVersion'] = New-KitEnvField $v 'cim' '' }
    elseif ($biosKey -and (Get-KitEnvText $biosKey.BIOSVersion)) { $F['biosVersion'] = New-KitEnvField (Get-KitEnvText $biosKey.BIOSVersion) 'reg' '' }
    else { $F['biosVersion'] = New-KitEnvNone 'not reported' $false }

    # -- firmware + Secure Boot (UEFISecureBootEnabled is readable without admin; Confirm-SecureBootUEFI needs admin)
    $sbKey = Get-KitEnvRegKey 'HKLM:\SYSTEM\CurrentControlSet\Control\SecureBoot\State'
    $fw = Get-KitEnvText (Invoke-KitEnvCmd 'cmd.exe' '/d /c echo %firmware_type%' 5)
    if ($fw -and $fw -notmatch '%') {
        if ($fw -match 'UEFI') { $F['firmware'] = New-KitEnvField 'UEFI' 'cmd' '' }
        elseif ($fw -match 'Legacy|BIOS') { $F['firmware'] = New-KitEnvField 'BIOS' 'cmd' '' }
        else { $F['firmware'] = New-KitEnvField $fw 'cmd' '' }
    } else {
        $pe = Get-KitEnvReg 'HKLM:\SYSTEM\CurrentControlSet\Control' 'PEFirmwareType'
        if ($pe -eq 2) { $F['firmware'] = New-KitEnvField 'UEFI' 'reg' 'PEFirmwareType' }
        elseif ($pe -eq 1) { $F['firmware'] = New-KitEnvField 'BIOS' 'reg' 'PEFirmwareType' }
        elseif ($sbKey) { $F['firmware'] = New-KitEnvField 'UEFI' 'reg' 'SecureBoot\State key present' }
        else { $F['firmware'] = New-KitEnvNone 'firmware_type not available (Windows 7?)' $false }
    }
    $sb = $null; if ($sbKey) { $sb = $sbKey.UEFISecureBootEnabled }
    if ($null -ne $sb) { $F['secureBoot'] = New-KitEnvField ([int]$sb -eq 1) 'reg' '' }
    elseif ([string]$F['firmware']['v'] -eq 'BIOS') { $F['secureBoot'] = New-KitEnvField $false 'reg' 'legacy BIOS boot' }
    elseif ($admin -and $null -ne (Get-Command Confirm-SecureBootUEFI -ErrorAction SilentlyContinue)) {
        try { $F['secureBoot'] = New-KitEnvField ([bool](Confirm-SecureBootUEFI -ErrorAction Stop)) 'cmd' 'Confirm-SecureBootUEFI' } catch { $F['secureBoot'] = New-KitEnvNone $_.Exception.Message $false }
    } else { $F['secureBoot'] = New-KitEnvNone 'not in the registry' (-not $admin) }

    # -- TPM: Win32_Tpm needs admin; the PnP device name works without it
    $tpm = Get-KitEnvCimOne $X 'tpm'
    $pnp = Get-KitEnvCimList $C 'tpmPnp'
    if ($tpm -and (Get-KitEnvText $tpm['SpecVersion'])) {
        $sv = ((Get-KitEnvText $tpm['SpecVersion']) -split ',')[0].Trim()
        $fx = New-KitEnvField $sv 'cim' 'Win32_Tpm'
        if ($null -ne $tpm['IsEnabled_InitialValue']) { $fx['enabled'] = [bool]$tpm['IsEnabled_InitialValue'] }
        $F['tpm'] = $fx
    } elseif ($pnp.Count -gt 0) {
        $nm = [string]$pnp[0]['Name']; $m = [regex]::Match($nm, '(\d\.\d)')
        $tv = 'present'; if ($m.Success) { $tv = $m.Groups[1].Value }
        $fx = New-KitEnvField $tv 'cim' ('PnP: ' + $nm)
        if (-not $admin) { $fx['needsAdmin'] = $true }
        $F['tpm'] = $fx
    } elseif (Test-KitEnvCimHas $C 'tpmPnp') {
        $fx = New-KitEnvField 'none' 'cim' 'no Trusted Platform Module device'
        if (-not $admin) { $fx['needsAdmin'] = $true }
        $F['tpm'] = $fx
    } else { $F['tpm'] = New-KitEnvNone 'WMI query failed' (-not $admin) }

    # -- CPU + architecture. arch = the OS architecture (what builds can run), cpuArch = the processor.
    $archMap = @{ '0' = 'x86'; '5' = 'arm'; '6' = 'ia64'; '9' = 'x64'; '12' = 'arm64' }
    $cpuArch = $null
    if ($cpu -and $null -ne $cpu['Architecture']) { $cpuArch = $archMap[[string][int]$cpu['Architecture']] }
    $v = $null; if ($cpu) { $v = Get-KitEnvText $cpu['Name'] }
    if ($v) { $F['cpu'] = New-KitEnvField $v 'cim' '' }
    else {
        $pn = Get-KitEnvText (Get-KitEnvReg 'HKLM:\HARDWARE\DESCRIPTION\System\CentralProcessor\0' 'ProcessorNameString')
        if ($pn) { $F['cpu'] = New-KitEnvField $pn 'reg' '' } else { $F['cpu'] = New-KitEnvNone 'not reported' $false }
    }
    if ($cpuArch) { $F['cpuArch'] = New-KitEnvField $cpuArch 'cim' 'Win32_Processor.Architecture' } else { $F['cpuArch'] = New-KitEnvNone 'WMI unavailable' $false }
    $logical = $null; if ($cpu) { $logical = $cpu['NumberOfLogicalProcessors'] }
    if ($null -ne $logical) { $F['cpuThreads'] = New-KitEnvField ([int]$logical) 'cim' '' }
    elseif ($env:NUMBER_OF_PROCESSORS) { $F['cpuThreads'] = New-KitEnvField ([int]$env:NUMBER_OF_PROCESSORS) 'env' '' }
    else { $F['cpuThreads'] = New-KitEnvNone '' $false }
    $pa = Get-KitEnvText (Get-KitEnvReg 'HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Environment' 'PROCESSOR_ARCHITECTURE')
    $paSrc = 'reg'
    if (-not $pa) { $pa = $env:PROCESSOR_ARCHITEW6432; $paSrc = 'env' }
    if (-not $pa) { $pa = $env:PROCESSOR_ARCHITECTURE; $paSrc = 'env' }
    $arch = $null
    if ("$pa" -match 'ARM64') { $arch = 'arm64' } elseif ("$pa" -match 'AMD64|IA64') { $arch = 'x64' } elseif ("$pa" -match 'x86') { $arch = 'x86' }
    if ($cpuArch -eq 'arm64' -and $arch -ne 'arm64') { $arch = 'arm64'; $paSrc = 'cim' }
    if ($arch) { $F['arch'] = New-KitEnvField $arch $paSrc ('PROCESSOR_ARCHITECTURE=' + $pa) } else { $F['arch'] = New-KitEnvNone 'unknown architecture' $false }

    # -- memory, disks, GPU
    if ($cs -and $null -ne $cs['TotalPhysicalMemory']) { $F['ramMB'] = New-KitEnvField ([long]([double]$cs['TotalPhysicalMemory'] / 1048576)) 'cim' '' }
    else { $F['ramMB'] = New-KitEnvNone 'WMI unavailable' $false }
    $phys = @()
    $media = @{ '3' = 'HDD'; '4' = 'SSD'; '5' = 'SCM' }
    $busMap = @{ '7' = 'USB'; '11' = 'SATA'; '17' = 'NVMe'; '8' = 'RAID'; '10' = 'SAS'; '3' = 'ATA'; '12' = 'SD'; '13' = 'MMC'; '15' = 'File-backed'; '16' = 'Storage Spaces' }
    foreach ($d in (Get-KitEnvCimList $X 'pdisk')) {
        $m2 = 'unknown'; if ($null -ne $d['MediaType'] -and $media.ContainsKey([string][int]$d['MediaType'])) { $m2 = $media[[string][int]$d['MediaType']] }
        $bu = 'other'; if ($null -ne $d['BusType'] -and $busMap.ContainsKey([string][int]$d['BusType'])) { $bu = $busMap[[string][int]$d['BusType']] }
        $sz = $null; if ($null -ne $d['Size']) { $sz = (Get-KitEnvRound ([double]$d['Size'] / 1000000000) 0) }
        $phys += @{ model = (Get-KitEnvText $d['FriendlyName']); sizeGB = $sz; media = $m2; bus = $bu }
    }
    $physSrc = 'cim'
    if ($phys.Count -eq 0) {
        foreach ($d in (Get-KitEnvCimList $C 'ddrive')) {
            $sz = $null; if ($null -ne $d['Size']) { $sz = (Get-KitEnvRound ([double]$d['Size'] / 1000000000) 0) }
            $phys += @{ model = (Get-KitEnvText $d['Model']); sizeGB = $sz; media = 'unknown'; bus = (Get-KitEnvText $d['InterfaceType']) }
        }
    }
    $vols = @(); $volSrc = 'cim'
    foreach ($d in (Get-KitEnvCimList $C 'ldisk')) {
        $sz = $null; $fr = $null
        if ($null -ne $d['Size']) { $sz = (Get-KitEnvRound ([double]$d['Size'] / 1073741824) 1) }
        if ($null -ne $d['FreeSpace']) { $fr = (Get-KitEnvRound ([double]$d['FreeSpace'] / 1073741824) 1) }
        $vols += @{ drive = (Get-KitEnvText $d['DeviceID']); sizeGB = $sz; freeGB = $fr; fs = (Get-KitEnvText $d['FileSystem']) }
    }
    if ($vols.Count -eq 0) {
        $volSrc = 'cmd'
        try {
            foreach ($d in @(Get-PSDrive -PSProvider FileSystem -ErrorAction Stop)) {
                $fr = $null; if ($null -ne $d.Free) { $fr = (Get-KitEnvRound ([double]$d.Free / 1073741824) 1) }
                $vols += @{ drive = ([string]$d.Name + ':'); freeGB = $fr }
            }
        } catch { }
    }
    if ($phys.Count -gt 0 -or $vols.Count -gt 0) {
        $src = $physSrc; if ($phys.Count -eq 0) { $src = $volSrc }
        $F['disks'] = New-KitEnvField @{ physical = $phys; volumes = $vols } $src ''
    } else { $F['disks'] = New-KitEnvNone 'WMI unavailable' $false }
    $gp = @()
    foreach ($g in (Get-KitEnvCimList $C 'gpu')) { $n2 = Get-KitEnvText $g['Name']; if ($n2) { $gp += $n2 } }
    if ($gp.Count -gt 0) { $F['gpu'] = New-KitEnvField $gp 'cim' '' }
    else {
        $cls = 'HKLM:\SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}'
        foreach ($i in @('0000', '0001', '0002')) { $dd = Get-KitEnvText (Get-KitEnvReg ($cls + '\' + $i) 'DriverDesc'); if ($dd) { $gp += $dd } }
        if ($gp.Count -gt 0) { $F['gpu'] = New-KitEnvField $gp 'reg' '' } else { $F['gpu'] = New-KitEnvNone 'not reported' $false }
    }

    # -- operating system
    $cap = $null; if ($os) { $cap = Get-KitEnvText $os['Caption'] }
    if ($cap) { $F['osCaption'] = New-KitEnvField $cap 'cim' '' }
    elseif ($ntp -and (Get-KitEnvText $ntp.ProductName)) { $F['osCaption'] = New-KitEnvField (Get-KitEnvText $ntp.ProductName) 'reg' 'ProductName (says "Windows 10" on Windows 11)' }
    else { $F['osCaption'] = New-KitEnvNone 'not reported' $false }
    $ed = $null; if ($ntp) { $ed = Get-KitEnvText $ntp.EditionID }
    if ($ed) { $F['edition'] = New-KitEnvField $ed 'reg' (Get-KitEditionFamily $ed) } else { $F['edition'] = New-KitEnvNone 'no EditionID' $false }
    $build = $null; $bsrc = 'reg'
    if ($ntp) { $build = Get-KitEnvText $ntp.CurrentBuildNumber; if (-not $build) { $build = Get-KitEnvText $ntp.CurrentBuild } }
    if (-not $build -and $os) { $build = Get-KitEnvText $os['BuildNumber']; $bsrc = 'cim' }
    if (-not $build) { try { $build = [string][Environment]::OSVersion.Version.Build; $bsrc = 'env' } catch { } }
    if ($build) { $F['build'] = New-KitEnvField ([int]$build) $bsrc '' } else { $F['build'] = New-KitEnvNone 'unknown build' $false }
    $ubr = $null; if ($ntp) { $ubr = $ntp.UBR }
    if ($null -ne $ubr) { $F['ubr'] = New-KitEnvField ([int]$ubr) 'reg' '' } else { $F['ubr'] = New-KitEnvNone 'no UBR (before Windows 10)' $false }
    $dv = $null; if ($ntp) { $dv = Get-KitEnvText $ntp.DisplayVersion; if (-not $dv) { $dv = Get-KitEnvText $ntp.ReleaseId } }
    if ($dv) { $F['displayVersion'] = New-KitEnvField $dv 'reg' '' } else { $F['displayVersion'] = New-KitEnvNone 'no DisplayVersion/ReleaseId' $false }
    $ver = $null; $vsrc = 'reg'
    if ($ntp -and $null -ne $ntp.CurrentMajorVersionNumber -and $build) { $ver = [string]$ntp.CurrentMajorVersionNumber + '.' + [string]$ntp.CurrentMinorVersionNumber + '.' + $build }
    elseif ($ntp -and (Get-KitEnvText $ntp.CurrentVersion) -and $build) { $ver = (Get-KitEnvText $ntp.CurrentVersion) + '.' + $build }
    elseif ($os -and (Get-KitEnvText $os['Version'])) { $ver = Get-KitEnvText $os['Version']; $vsrc = 'cim' }
    else { try { $ov = [Environment]::OSVersion.Version; $ver = [string]$ov.Major + '.' + [string]$ov.Minor + '.' + [string]$ov.Build; $vsrc = 'env' } catch { } }
    if ($ver) { $F['version'] = New-KitEnvField $ver $vsrc '' } else { $F['version'] = New-KitEnvNone 'unknown version' $false }
    $it = $null; if ($ntp) { $it = Get-KitEnvText $ntp.InstallationType }
    if ($it) { $F['installationType'] = New-KitEnvField $it 'reg' '' } else { $F['installationType'] = New-KitEnvNone 'no InstallationType' $false }

    # -- .NET Framework 4.x release (>= 528040 = 4.8)
    $rel = Get-KitEnvReg 'HKLM:\SOFTWARE\Microsoft\NET Framework Setup\NDP\v4\Full' 'Release'
    if ($null -ne $rel) {
        $r = [int]$rel; $lab = '4.5'
        foreach ($p in @(@(533320, '4.8.1'), @(528040, '4.8'), @(461808, '4.7.2'), @(461308, '4.7.1'), @(460798, '4.7'), @(394802, '4.6.2'), @(394254, '4.6.1'), @(393295, '4.6'), @(379893, '4.5.2'), @(378675, '4.5.1'))) { if ($r -ge $p[0]) { $lab = $p[1]; break } }
        $fx = New-KitEnvField $lab 'reg' ''; $fx['release'] = $r; $F['dotnet'] = $fx
    } else {
        $v4 = Get-KitEnvReg 'HKLM:\SOFTWARE\Microsoft\NET Framework Setup\NDP\v4\Full' 'Version'
        if ($v4) { $F['dotnet'] = New-KitEnvField ([string]$v4) 'reg' '4.0 (no Release value)' }
        elseif (Get-KitEnvReg 'HKLM:\SOFTWARE\Microsoft\NET Framework Setup\NDP\v3.5' 'Install') { $F['dotnet'] = New-KitEnvField '3.5' 'reg' 'no .NET 4' }
        else { $F['dotnet'] = New-KitEnvNone 'no .NET Framework 4 found' $false }
    }

    # -- policies (report only, never changed or bypassed)
    try {
        $epl = @{}
        foreach ($e in @(Get-ExecutionPolicy -List -ErrorAction Stop)) { $epl[[string]$e.Scope] = [string]$e.ExecutionPolicy }
        $F['executionPolicy'] = New-KitEnvField $epl 'cmd' 'Get-ExecutionPolicy -List'
    } catch { $F['executionPolicy'] = New-KitEnvNone $_.Exception.Message $false }
    $srp = 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\SrpV2'
    if (Test-Path -LiteralPath $srp) {
        $coll = @{}; $state = 'none'
        foreach ($k in @(Get-ChildItem -LiteralPath $srp -ErrorAction SilentlyContinue)) {
            $em = Get-KitEnvReg ($srp + '\' + $k.PSChildName) 'EnforcementMode'
            $rules = @(Get-ChildItem -LiteralPath ($srp + '\' + $k.PSChildName) -ErrorAction SilentlyContinue).Count
            if ($rules -eq 0) { continue }
            $mode = 'audit'; if ($null -ne $em -and [int]$em -eq 1) { $mode = 'enforced' }
            $coll[[string]$k.PSChildName] = $mode
            if ($mode -eq 'enforced') { $state = 'enforced' } elseif ($state -eq 'none') { $state = 'audit' }
        }
        $fx = New-KitEnvField $state 'reg' 'SrpV2'; $fx['collections'] = $coll; $F['appLocker'] = $fx
    } else { $F['appLocker'] = New-KitEnvField 'none' 'reg' 'no SrpV2 policy' }
    # Software Restriction Policies: the CodeIdentifiers key often exists with DefaultLevel 262144 (unrestricted)
    # and no rules; that is not a policy.
    $saf = 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\Safer\CodeIdentifiers'
    if (Test-Path -LiteralPath $saf) {
        $lvl = Get-KitEnvReg $saf 'DefaultLevel'
        $rules = 0
        foreach ($k in @(Get-ChildItem -LiteralPath $saf -ErrorAction SilentlyContinue)) {
            foreach ($k2 in @(Get-ChildItem -LiteralPath ($saf + '\' + $k.PSChildName) -ErrorAction SilentlyContinue)) { $rules += @(Get-ChildItem -LiteralPath ($saf + '\' + $k.PSChildName + '\' + $k2.PSChildName) -ErrorAction SilentlyContinue).Count }
        }
        $sv = 'none'
        if ($null -ne $lvl -and [int]$lvl -ne 262144) { $sv = 'default-deny' } elseif ($rules -gt 0) { $sv = 'rules' }
        $fx = New-KitEnvField $sv 'reg' 'Safer\CodeIdentifiers'; $fx['rules'] = $rules; $F['srp'] = $fx
    } else { $F['srp'] = New-KitEnvField 'none' 'reg' '' }
    $dg = Get-KitEnvCimOne $X 'dg'
    if ($dg -and $null -ne $dg['UsermodeCodeIntegrityPolicyEnforcementStatus']) {
        $wm = @{ '0' = 'off'; '1' = 'audit'; '2' = 'enforced' }
        $fx = New-KitEnvField $wm[[string][int]$dg['UsermodeCodeIntegrityPolicyEnforcementStatus']] 'cim' 'user-mode code integrity (WDAC)'
        if ($null -ne $dg['CodeIntegrityPolicyEnforcementStatus']) { $fx['kernel'] = $wm[[string][int]$dg['CodeIntegrityPolicyEnforcementStatus']] }
        if ($null -ne $dg['VirtualizationBasedSecurityStatus']) { $fx['vbs'] = [int]$dg['VirtualizationBasedSecurityStatus'] }
        $F['wdac'] = $fx
    } else { $F['wdac'] = New-KitEnvNone 'Win32_DeviceGuard not available' $false }
    $ciPol = 'HKLM:\SYSTEM\CurrentControlSet\Control\CI\Policy'
    $sac = Get-KitEnvReg $ciPol 'VerifiedAndReputablePolicyState'
    if ($null -ne $sac) {
        $sm = @{ '0' = 'off'; '1' = 'on'; '2' = 'evaluation' }
        $sv = $sm[[string][int]$sac]; if (-not $sv) { $sv = [string]$sac }
        $F['smartAppControl'] = New-KitEnvField $sv 'reg' ''
    } elseif ($build -and [int]$build -lt 22621) { $F['smartAppControl'] = New-KitEnvField 'unsupported' 'reg' 'Windows 11 22H2+ only' }
    else { $F['smartAppControl'] = New-KitEnvNone 'no VerifiedAndReputablePolicyState value' $false }
    $sku = Get-KitEnvReg $ciPol 'SkuPolicyRequired'
    if ($null -ne $sku) { $F['sMode'] = New-KitEnvField ([int]$sku -eq 1) 'reg' 'SkuPolicyRequired' }
    elseif (Test-Path -LiteralPath $ciPol) { $F['sMode'] = New-KitEnvField $false 'reg' 'no SkuPolicyRequired' }
    else { $F['sMode'] = New-KitEnvNone 'no CI\Policy key' $false }

    # -- domain / Entra ID / MDM
    if ($cs -and $null -ne $cs['PartOfDomain']) {
        $dn = $null; if ([bool]$cs['PartOfDomain']) { $dn = Get-KitEnvText $cs['Domain'] }
        $F['domain'] = New-KitEnvField @{ joined = [bool]$cs['PartOfDomain']; name = $dn } 'cim' ''
    } elseif ($env:USERDNSDOMAIN) { $F['domain'] = New-KitEnvField @{ joined = $true; name = [string]$env:USERDNSDOMAIN } 'env' 'USERDNSDOMAIN' }
    else { $F['domain'] = New-KitEnvNone 'WMI unavailable' $false }
    $mdmReg = $false
    foreach ($k in @(Get-ChildItem -LiteralPath 'HKLM:\SOFTWARE\Microsoft\Enrollments' -ErrorAction SilentlyContinue)) {
        $pid2 = Get-KitEnvReg ('HKLM:\SOFTWARE\Microsoft\Enrollments\' + $k.PSChildName) 'ProviderID'
        if ([string]$pid2 -eq 'MS DM Server') { $mdmReg = $true }
    }
    $ds = $null
    $dsExe = $null; if ($env:SystemRoot) { $dsExe = Join-Path $env:SystemRoot 'System32\dsregcmd.exe' }
    if ($dsExe -and (Test-Path -LiteralPath $dsExe)) { $ds = ConvertFrom-KitEnvDsreg (Invoke-KitEnvCmd $dsExe '/status' 8) }
    if ($ds) {
        $ds['mdm'] = ([bool]$ds['mdmUrl'] -or $mdmReg)
        $F['managed'] = New-KitEnvField $ds 'cmd' 'dsregcmd /status'
    } else {
        $note = 'dsregcmd not available or timed out; registry Enrollments only'
        $F['managed'] = New-KitEnvField @{ mdm = $mdmReg } 'reg' $note
    }

    # -- language
    try { $F['uiLanguage'] = New-KitEnvField ([string](Get-UICulture).Name) 'cmd' 'Get-UICulture' }
    catch {
        $pl = Get-KitEnvReg 'HKCU:\Control Panel\Desktop' 'PreferredUILanguages'
        if ($pl) { $F['uiLanguage'] = New-KitEnvField ([string]@($pl)[0]) 'reg' '' } else { $F['uiLanguage'] = New-KitEnvNone '' $false }
    }
    $ln = Get-KitEnvText (Get-KitEnvReg 'HKCU:\Control Panel\International' 'LocaleName')
    if ($ln) { $F['locale'] = New-KitEnvField $ln 'reg' '' }
    else { try { $F['locale'] = New-KitEnvField ([string](Get-Culture).Name) 'cmd' 'Get-Culture' } catch { $F['locale'] = New-KitEnvNone '' $false } }

    # -- proxy (WinHTTP = services, BITS, winget; WinINET = browsers, this user)
    $wh = ConvertFrom-KitEnvWinHttp (Get-KitEnvReg 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Internet Settings\Connections' 'WinHttpSettings')
    if ($wh) { $F['proxyWinhttp'] = New-KitEnvField $wh 'reg' 'WinHttpSettings' }
    else {
        $nt2 = Invoke-KitEnvCmd 'netsh.exe' 'winhttp show proxy' 6
        if ($null -ne $nt2) {
            $m = [regex]::Match($nt2, '(?im)^\s*Proxy Server\(s\)\s*:\s*(\S+)')
            if ($m.Success) { $F['proxyWinhttp'] = New-KitEnvField @{ mode = 'proxy'; server = $m.Groups[1].Value } 'cmd' 'netsh winhttp show proxy' }
            else { $F['proxyWinhttp'] = New-KitEnvField @{ mode = 'direct' } 'cmd' 'netsh winhttp show proxy (no proxy line)' }
        } else { $F['proxyWinhttp'] = New-KitEnvField @{ mode = 'direct' } 'reg' 'no WinHttpSettings value (default = direct)' }
    }
    $isk = Get-KitEnvRegKey 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings'
    if ($isk) {
        $en = $false; if ($null -ne $isk.ProxyEnable) { $en = ([int]$isk.ProxyEnable -eq 1) }
        $F['proxyWininet'] = New-KitEnvField @{ enabled = $en; server = (Get-KitEnvText $isk.ProxyServer); pac = (Get-KitEnvText $isk.AutoConfigURL) } 'reg' ''
    } else { $F['proxyWininet'] = New-KitEnvNone 'no Internet Settings key' $false }

    # -- internet (NCSI probe, short timeout)
    if ($Opt['noNet']) { $F['internet'] = New-KitEnvField 'skipped' 'none' 'not probed (-EnvNoNet)' }
    else {
        $u = [string]$Opt['ncsiUrl']
        $t = Test-KitEnvInternet $u 4000
        $src = 'cmd'; if ($t['v'] -eq 'skipped') { $src = 'none' }
        $F['internet'] = New-KitEnvField $t['v'] $src $t['note']
    }

    # -- virtualisation, Windows Sandbox, WHPX, WSL, winget
    $vm = $false
    $mm = ([string]$F['manufacturer']['v'] + ' ' + [string]$F['model']['v'])
    if ($mm -match 'Virtual|VMware|VirtualBox|KVM|QEMU|Xen|Parallels|Bochs|innotek') { $vm = $true }
    $vi = @{ vm = $vm }
    $vsrc = 'cim'
    if ($cs -and $null -ne $cs['HypervisorPresent']) { $vi['hypervisorPresent'] = [bool]$cs['HypervisorPresent'] }
    if ($cpu -and $null -ne $cpu['VirtualizationFirmwareEnabled']) { $vi['firmwareEnabled'] = [bool]$cpu['VirtualizationFirmwareEnabled'] }
    if ($cpu -and $null -ne $cpu['SecondLevelAddressTranslationExtensions']) { $vi['slat'] = [bool]$cpu['SecondLevelAddressTranslationExtensions'] }
    if (-not $cs -and -not $cpu) { $vsrc = 'none' }
    if ($vsrc -eq 'none') { $fx = New-KitEnvNone 'WMI unavailable' $false; $fx['v'] = $vi; $F['virtualization'] = $fx }
    else { $F['virtualization'] = New-KitEnvField $vi 'cim' '' }
    $sys32 = $null; if ($env:SystemRoot) { $sys32 = Join-Path $env:SystemRoot 'System32' }
    $bn = 0; if ($build) { $bn = [int]$build }
    $fam = Get-KitEditionFamily $ed
    if ($sys32 -and (Test-Path -LiteralPath (Join-Path $sys32 'WindowsSandbox.exe'))) { $F['sandbox'] = New-KitEnvField 'enabled' 'env' 'WindowsSandbox.exe present' }
    elseif ($bn -ge 18305 -and @('pro', 'enterprise', 'education', 'ltsc') -contains $fam) { $F['sandbox'] = New-KitEnvField 'available' 'env' 'feature Containers-DisposableClientVM not turned on' }
    else { $F['sandbox'] = New-KitEnvField 'unsupported' 'env' 'needs Windows 10 1903+ Pro/Enterprise/Education' }
    if ($sys32 -and (Test-Path -LiteralPath (Join-Path $sys32 'WinHvPlatform.dll'))) { $F['whpx'] = New-KitEnvField 'present' 'env' 'WinHvPlatform.dll (Windows Hypervisor Platform)' }
    elseif ($bn -ge 17134) { $F['whpx'] = New-KitEnvField 'available' 'env' 'feature HypervisorPlatform not turned on' }
    else { $F['whpx'] = New-KitEnvField 'unsupported' 'env' 'needs Windows 10 1803+' }
    if (Test-Path -LiteralPath 'HKLM:\SYSTEM\CurrentControlSet\Services\LxssManager') { $F['wsl'] = New-KitEnvField 'enabled' 'reg' 'LxssManager service' }
    elseif ($sys32 -and (Test-Path -LiteralPath (Join-Path $sys32 'wsl.exe'))) { $F['wsl'] = New-KitEnvField 'stub' 'env' 'wsl.exe only (WSL not installed)' }
    elseif ($bn -ge 16299 -and $arch -ne 'x86') { $F['wsl'] = New-KitEnvField 'available' 'env' '' }
    else { $F['wsl'] = New-KitEnvField 'unsupported' 'env' '' }
    $wgPath = $null
    if ($bn -ge 17763) {
        if ($env:VRG_KIT_WINGET) { if (Test-Path -LiteralPath $env:VRG_KIT_WINGET) { $wgPath = [string]$env:VRG_KIT_WINGET } }
        else {
            $c = @(Get-Command winget.exe -ErrorAction SilentlyContinue)
            if ($c.Count -gt 0) { $wgPath = [string]$c[0].Definition }
            elseif ($env:LOCALAPPDATA -and (Test-Path -LiteralPath (Join-Path $env:LOCALAPPDATA 'Microsoft\WindowsApps\winget.exe'))) { $wgPath = Join-Path $env:LOCALAPPDATA 'Microsoft\WindowsApps\winget.exe' }
        }
        if ($wgPath) { $fx = New-KitEnvField $true 'env' ''; $fx['path'] = $wgPath; $F['winget'] = $fx }
        else { $F['winget'] = New-KitEnvField $false 'env' 'App Installer (winget) not registered' }
    } else { $F['winget'] = New-KitEnvField $false 'env' 'needs Windows 10 1809+' }

    return @{ fields = $F; notes = $notes; cimMode = $cim['mode'] }
}

function Get-KitEnvFieldV($F, [string]$Name) {
    if ($null -eq $F) { return $null }
    $fx = $F[$Name]
    if ($null -eq $fx) { return $null }
    return $fx['v']
}

# The summary Setup and the dashboard use: same inputs Select-KitBuild needs.
function Get-KitEnvDerived($F) {
    $build = 0
    try { $build = [int](Get-KitEnvFieldV $F 'build') } catch { }
    $ver = [string](Get-KitEnvFieldV $F 'version')
    if (-not $ver -and $build -gt 0) { $ver = '10.0.' + $build }
    $ed = [string](Get-KitEnvFieldV $F 'edition')
    $mg = Get-KitEnvFieldV $F 'managed'; $dm = Get-KitEnvFieldV $F 'domain'
    $managed = $false
    if ($dm -is [hashtable] -and $dm['joined']) { $managed = $true }
    if ($mg -is [hashtable] -and ($mg['AzureAdJoined'] -or $mg['DomainJoined'] -or $mg['mdm'] -or $mg['EnterpriseJoined'])) { $managed = $true }
    $d = @{
        version = $ver; build = $build; ubr = (Get-KitEnvFieldV $F 'ubr'); arch = [string](Get-KitEnvFieldV $F 'arch');
        edition = $ed; editionFamily = (Get-KitEditionFamily $ed); legacyClass = (Get-KitLegacyClass $build);
        winget = ([bool](Get-KitEnvFieldV $F 'winget')); languageMode = [string](Get-KitEnvFieldV $F 'languageMode');
        admin = ([bool](Get-KitEnvFieldV $F 'admin')); managed = $managed
    }
    return $d
}

function New-KitEnvBlocker([string]$Id, [string]$Level, [string]$Hu, [string]$En) { return @{ id = $Id; level = $Level; hu = $Hu; en = $En } }

# Plain-language findings: block = the kit cannot work normally here, warn = it works with limits, info = good to know.
function Get-KitEnvBlockers($F, $D) {
    $b = @()
    $lm = [string]$D['languageMode']
    if ($lm -and $lm -ne 'FullLanguage') {
        $b += New-KitEnvBlocker 'clm' 'block' ('Korlátozott PowerShell (' + $lm + '): a gépen alkalmazás-felügyelet (AppLocker / WDAC) fut. A kit PowerShell-része itt csak részben működik. Ne kerüld meg: kérd a gép rendszergazdáját.') ('Restricted PowerShell (' + $lm + '): application control (AppLocker / WDAC) is active on this PC. The kit''s PowerShell side only partly works here. Do not bypass it: ask the PC''s administrator.')
    }
    if ((Get-KitEnvFieldV $F 'sMode') -eq $true) {
        $b += New-KitEnvBlocker 'smode' 'block' 'S módú Windows: csak Microsoft Store-alkalmazások futnak, a kit programjai nem. Az S módból kilépni a felhasználó döntése (egyirányú).' 'Windows in S mode: only Microsoft Store apps run, the kit''s programs do not. Leaving S mode is the owner''s decision (one way only).'
    }
    $wd = [string](Get-KitEnvFieldV $F 'wdac')
    if ($wd -eq 'enforced') { $b += New-KitEnvBlocker 'wdac' 'block' 'WDAC alkalmazás-felügyelet kényszerítve: aláíratlan vagy nem engedélyezett programok nem indulnak.' 'WDAC application control is enforced: unsigned or unapproved programs will not start.' }
    elseif ($wd -eq 'audit') { $b += New-KitEnvBlocker 'wdac-audit' 'info' 'WDAC naplózó módban: a programok futnak, de minden indítás naplózódik.' 'WDAC in audit mode: programs run, but every start is logged.' }
    $al = [string](Get-KitEnvFieldV $F 'appLocker')
    if ($al -eq 'enforced') { $b += New-KitEnvBlocker 'applocker' 'warn' 'AppLocker-szabályok kényszerítve: a pendrive-ról indított programokat tilthatja.' 'AppLocker rules are enforced: programs started from the USB stick may be blocked.' }
    $sac = [string](Get-KitEnvFieldV $F 'smartAppControl')
    if ($sac -eq 'on') { $b += New-KitEnvBlocker 'sac' 'warn' 'Intelligens alkalmazásvezérlés (Smart App Control) be van kapcsolva: aláíratlan programokat blokkol. Kikapcsolni csak véglegesen lehet, ezt ne a kit döntse el.' 'Smart App Control is on: it blocks unsigned programs. It can only be turned off for good; that is not the kit''s decision.' }
    elseif ($sac -eq 'evaluation') { $b += New-KitEnvBlocker 'sac-eval' 'info' 'Smart App Control értékelő módban: később bekapcsolhat és blokkolhat.' 'Smart App Control is evaluating: it may switch on later and block programs.' }
    $ep = Get-KitEnvFieldV $F 'executionPolicy'
    if ($ep -is [hashtable]) {
        foreach ($sc in @('MachinePolicy', 'UserPolicy')) {
            $pv = [string]$ep[$sc]
            if ($pv -and $pv -ne 'Undefined') { $b += New-KitEnvBlocker ('ep-' + $sc.ToLower()) 'warn' ('Csoportházirend állítja a PowerShell végrehajtási házirendet (' + $sc + ' = ' + $pv + '). A kit ezt tiszteletben tartja, nem írja felül.') ('Group Policy sets the PowerShell execution policy (' + $sc + ' = ' + $pv + '). The kit respects it and does not override it.') }
        }
    }
    $lc = [string]$D['legacyClass']
    if ($lc -eq 'win7') { $b += New-KitEnvBlocker 'legacy-win7' 'warn' 'Windows 7-osztályú rendszer: a Telepítő régebbi programváltozatokat választ, sok program nem fut. Letöltéshez TLS 1.2 kell (.NET 4.8).' 'Windows 7 class system: Setup picks older program builds and many programs do not run. Downloads need TLS 1.2 (.NET 4.8).' }
    elseif ($lc -eq 'win81') { $b += New-KitEnvBlocker 'legacy-win81' 'info' 'Windows 8 / 8.1-osztályú rendszer: a Telepítő a régi (8.1-es) változatokat választja, ahol van ilyen.' 'Windows 8 / 8.1 class system: Setup picks the older (8.1) builds where there are any.' }
    $dn = Get-KitEnvFieldV $F 'dotnet'
    $rel = 0; try { $rel = [int]$F['dotnet']['release'] } catch { }
    if ($rel -gt 0 -and $rel -lt 461808 -and $lc) { $b += New-KitEnvBlocker 'dotnet-old' 'warn' ('.NET ' + $dn + ': a TLS 1.2-es letöltések megbízhatatlanok. Telepíts .NET 4.8-at, vagy készítsd elő a pendrive-ot egy újabb gépen.') ('.NET ' + $dn + ': TLS 1.2 downloads are unreliable. Install .NET 4.8, or prepare the stick on a newer PC.') }
    elseif ($F.ContainsKey('dotnet') -and ($null -eq $dn -or ($rel -eq 0 -and $lc))) { $b += New-KitEnvBlocker 'dotnet-none' 'warn' 'Nincs .NET 4.5+: a kit saját letöltője nem tud TLS 1.2-t. Készítsd elő a pendrive-ot egy újabb gépen.' 'No .NET 4.5+: the kit''s downloader cannot use TLS 1.2. Prepare the stick on a newer PC.' }
    $ps = [string](Get-KitEnvFieldV $F 'psVersion')
    if ($ps -match '^2\.') { $b += New-KitEnvBlocker 'ps2' 'warn' 'PowerShell 2.0: a kit alapfunkciói működnek, a winget és a modern letöltők nem. Ajánlott: WMF 5.1.' 'PowerShell 2.0: the kit''s basics work, winget and the modern downloaders do not. Recommended: WMF 5.1.' }
    $inet = [string](Get-KitEnvFieldV $F 'internet')
    if ($inet -eq 'offline') { $b += New-KitEnvBlocker 'offline' 'warn' 'Nincs internet: a Telepítő csak a pendrive-ról, a gyorsítótárból és a tools\_inbox mappából tud dolgozni.' 'No internet: Setup can only use the stick, the cache and the tools\_inbox folder.' }
    elseif ($inet -eq 'captive') { $b += New-KitEnvBlocker 'captive' 'warn' 'Bejelentkező oldal vagy szűrő proxy (captive portal) van a hálózaton: előbb jelentkezz be böngészőben.' 'A sign-in page or filtering proxy (captive portal) is on the network: sign in with a browser first.' }
    $wh = Get-KitEnvFieldV $F 'proxyWinhttp'; $wi = Get-KitEnvFieldV $F 'proxyWininet'
    $px = @()
    if ($wh -is [hashtable] -and [string]$wh['mode'] -eq 'proxy') { $px += ('WinHTTP ' + $wh['server']) }
    if ($wi -is [hashtable] -and ($wi['enabled'] -or $wi['pac'])) { $s2 = [string]$wi['server']; if ($wi['pac']) { $s2 = ($s2 + ' PAC ' + $wi['pac']).Trim() }; $px += ('WinINET ' + $s2) }
    if ($px.Count -gt 0) { $b += New-KitEnvBlocker 'proxy' 'info' ('Proxy van beállítva (' + ($px -join '; ') + '): a letöltések ezen mennek át.') ('A proxy is set (' + ($px -join '; ') + '): downloads go through it.') }
    if ($F.ContainsKey('admin') -and -not $D['admin']) { $b += New-KitEnvBlocker 'no-admin' 'info' 'Nincs rendszergazdai jog: a TPM- és Secure Boot-adatok egy része nem olvasható, a telepítők UAC-kérdést hoznak.' 'No administrator rights: some TPM and Secure Boot details cannot be read, and installers will show a UAC prompt.' }
    if ($D['managed']) { $b += New-KitEnvBlocker 'managed' 'info' 'Felügyelt gép (tartomány / Entra ID / MDM): minden változtatás előtt kérd az IT engedélyét; a házirendek felülírhatják a kit beállításait.' 'Managed PC (domain / Entra ID / MDM): ask IT before any change; policies may override the kit''s settings.' }
    $ar = [string]$D['arch']
    if ($ar -eq 'arm64') { $b += New-KitEnvBlocker 'arm64' 'info' 'ARM64 gép: a Telepítő arm64 változatot választ, ha nincs, Windows 11-en x64-et, Windows 10-en x86-ot (emulációval).' 'ARM64 PC: Setup picks the arm64 build; without one, x64 on Windows 11 or x86 on Windows 10 (emulated).' }
    elseif ($ar -eq 'x86') { $b += New-KitEnvBlocker 'x86' 'info' '32 bites Windows: csak x86 (32 bites) programváltozatok futnak.' '32-bit Windows: only x86 (32-bit) program builds run.' }
    if ($F.ContainsKey('winget') -and -not $D['winget'] -and [int]$D['build'] -ge 17763) { $b += New-KitEnvBlocker 'no-winget' 'info' 'A winget nem érhető el (pl. LTSC vagy hiányzó App Installer): a Telepítő a winget-lépcsőt kihagyja, a többi forrás marad.' 'winget is not available (e.g. LTSC or no App Installer): Setup skips the winget rung, the other sources stay.' }
    return ,$b
}

function Invoke-KitEnvScan($Opt) {
    $started = Get-Date
    $r = Get-KitEnvFields $Opt
    $F = $r['fields']
    $D = Get-KitEnvDerived $F
    $doc = @{
        format = $KitEnvFormat; version = $KitEnvVersion; created = (Get-Date).ToString('s'); minimal = $false; host = (Get-KitEnvHostId);
        tool = @{ name = 'env.ps1'; ps = [string](Get-KitEnvFieldV $F 'psVersion'); languageMode = [string]$D['languageMode']; cim = [string]$r['cimMode'];
                  seconds = (Get-KitEnvRound (((Get-Date) - $started).TotalSeconds) 1) };
        fields = $F; derived = $D; blockers = (Get-KitEnvBlockers $F $D); notes = @($r['notes'])
    }
    return $doc
}

# A minimal document when the full scan failed: still valid (format/version, every field v + src).
function New-KitEnvMinimal([string]$Why) {
    $F = @{}
    $lm = 'unknown'; try { $lm = [string]$ExecutionContext.SessionState.LanguageMode } catch { }
    $F['languageMode'] = New-KitEnvField $lm 'env' ''
    try { $F['psVersion'] = New-KitEnvField ([string]$PSVersionTable.PSVersion) 'env' '' } catch { $F['psVersion'] = New-KitEnvNone '' $false }
    $pa = $env:PROCESSOR_ARCHITEW6432; if (-not $pa) { $pa = $env:PROCESSOR_ARCHITECTURE }
    $arch = 'x86'; if ("$pa" -match 'ARM64') { $arch = 'arm64' } elseif ("$pa" -match 'AMD64') { $arch = 'x64' }
    $F['arch'] = New-KitEnvField $arch 'env' ''
    $b = Get-KitEnvReg 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion' 'CurrentBuildNumber'
    if ($b) { $F['build'] = New-KitEnvField ([int]$b) 'reg' '' } else { $F['build'] = New-KitEnvNone '' $false }
    $D = Get-KitEnvDerived $F
    $hid = $null; try { $hid = Get-KitEnvHostId } catch { }
    return @{ format = $KitEnvFormat; version = $KitEnvVersion; created = (Get-Date).ToString('s'); minimal = $true; error = $Why; host = $hid;
              tool = @{ name = 'env.ps1'; languageMode = $lm }; fields = $F; derived = $D; blockers = (Get-KitEnvBlockers $F $D); notes = @() }
}

function Save-KitEnvDoc($Doc, [string]$Path) {
    $json = ConvertTo-KitEnvJson $Doc
    $dir = Split-Path -Parent $Path
    if ($dir -and -not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    $tmp = $Path + '.tmp'
    $done = $false
    if (Test-KitEnvFull) { try { [System.IO.File]::WriteAllText($tmp, $json, [System.Text.Encoding]::ASCII); $done = $true } catch { } }
    if (-not $done) { Set-Content -LiteralPath $tmp -Value $json -Encoding Ascii }
    if (Test-Path -LiteralPath $Path) { Remove-Item -LiteralPath $Path -Force }
    Move-Item -LiteralPath $tmp -Destination $Path -Force
}

# Script entry: never throws, exit code 0 when a (full or minimal) env.json was written, 2 when nothing could be.
function Invoke-KitEnvMain([string]$Out, [string]$NcsiUrl, [bool]$NoNet, [bool]$RawSerial, [int]$CimTimeout, [bool]$Quiet) {
    if (-not $Out) {
        $core = $null; if ($KitEnvScript) { $core = Split-Path -Parent $KitEnvScript }
        if (-not $core) { $core = (Get-Location).Path }
        $Out = Join-Path (Join-Path (Split-Path -Parent $core) 'state') 'env.json'
    }
    if (-not $NcsiUrl) { $NcsiUrl = [string]$env:VRG_KIT_NCSI_URL }
    if (-not $NcsiUrl) { $NcsiUrl = $KitEnvNcsiDefault }
    if ($CimTimeout -lt 1) { $CimTimeout = 10 }
    $opt = @{ ncsiUrl = $NcsiUrl; noNet = $NoNet; rawSerial = $RawSerial; cimTimeout = $CimTimeout }
    $doc = $null
    try { $doc = Invoke-KitEnvScan $opt }
    catch { $doc = $null; $why = 'scan failed: ' + $_.Exception.Message; try { $doc = New-KitEnvMinimal $why } catch { $doc = $null } }
    if ($null -eq $doc) { $doc = @{ format = $KitEnvFormat; version = $KitEnvVersion; created = (Get-Date).ToString('s'); minimal = $true; error = 'scan failed'; fields = @{}; derived = @{}; blockers = @(); notes = @() } }
    try { Save-KitEnvDoc $doc $Out }
    catch {
        try { Save-KitEnvDoc (New-KitEnvMinimal ('write failed: ' + $_.Exception.Message)) $Out } catch { if (-not $Quiet) { Write-Host ('env.ps1: cannot write ' + $Out) }; return 2 }
    }
    if (-not $Quiet) {
        $d = $doc['derived']
        Write-Host ('env.ps1: ' + $Out)
        Write-Host ('  os=' + [string]$d['version'] + ' arch=' + [string]$d['arch'] + ' edition=' + [string]$d['edition'] + ' legacy=' + [string]$d['legacyClass'] + ' winget=' + [string]$d['winget'] + ' mode=' + [string]$d['languageMode'])
        foreach ($x in @($doc['blockers'])) { if ($x) { Write-Host ('  [' + $x['level'] + '] ' + $x['id'] + ': ' + $x['en']) } }
        if ($doc['minimal']) { Write-Host ('  minimal: ' + [string]$doc['error']) }
    }
    return 0
}

if ($MyInvocation.InvocationName -ne '.') {
    $code = Invoke-KitEnvMain $EnvOut $EnvNcsiUrl ([bool]$EnvNoNet) ([bool]$EnvRawSerial) $EnvCimTimeout ([bool]$EnvQuiet)
    exit $code
}
