# SK-3 Machine fingerprint -> installer config: env.ps1, the one legacy definition, the build selector against six
# saved profiles, Setup -TargetEnv, server.ps1 (env in /api/state, POST /api/env-rescan) and the dashboard hooks.
#   powershell -NoProfile -ExecutionPolicy Bypass -File ServiceKit\core\test\test-sk3.ps1
# Prints PASS/FAIL lines, exits 1 on any failure. Throwaway kits under %TEMP%\VRG-kittest-*; the NCSI probe goes to a
# local fake server (fake-http.ps1 on 127.0.0.1), never the internet; nothing is installed, no registry writes.
$ErrorActionPreference = 'Stop'
$TestDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$SrcCore = Split-Path -Parent $TestDir
$SrcKit = Split-Path -Parent $SrcCore
$EnvDir = Join-Path $TestDir 'env'
$PsExe = [System.Diagnostics.Process]::GetCurrentProcess().MainModule.FileName
$script:Pass = 0; $script:Fail = 0

function Check([string]$Name, $Ok, [string]$Info = '') {
    if ($Ok) { Write-Host ('PASS ' + $Name); $script:Pass++ }
    else { Write-Host ('FAIL ' + $Name + '  ' + $Info); $script:Fail++ }
}

function New-Work([string]$Name) {
    $d = Join-Path $env:TEMP ('VRG-kittest-sk3-' + $Name + '-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
    New-Item -ItemType Directory -Path $d -Force | Out-Null
    return $d
}

function New-TempKit([string]$Name, [switch]$Launcher) {
    $d = New-Work $Name
    New-Item -ItemType Directory -Path (Join-Path $d 'core') -Force | Out-Null
    foreach ($f in @(Get-ChildItem -LiteralPath $SrcCore -File)) { Copy-Item -LiteralPath $f.FullName (Join-Path $d 'core') }
    if ($Launcher) { Copy-Item -LiteralPath (Join-Path $SrcKit 'launcher') -Destination (Join-Path $d 'launcher') -Recurse }
    return $d
}

function Invoke-Ps([string[]]$ArgList, [int]$Version = 0) {
    $a = @()
    if ($Version -eq 2) { $a += @('-Version', '2') }
    $a += @('-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass') + $ArgList
    $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    $t0 = Get-Date
    $out = (& $PsExe $a 2>&1 | Out-String)
    $code = $LASTEXITCODE
    $ErrorActionPreference = $old
    return @{ out = $out; code = $code; secs = ((Get-Date) - $t0).TotalSeconds }
}

function Write-Bom([string]$Path, [string]$Text) { [IO.File]::WriteAllText($Path, $Text, (New-Object Text.UTF8Encoding($true))) }
function Write-Utf8([string]$Path, [string]$Text) { [IO.File]::WriteAllText($Path, $Text, (New-Object Text.UTF8Encoding($false))) }

# An env.json is valid when the kit's reader accepts it and every field has v + src with a known src.
function Test-EnvDoc([string]$Path) {
    $bad = @()
    try { $d = Read-KitEnvFile $Path } catch { return @{ ok = $false; why = $_.Exception.Message } }
    foreach ($k in @($d['fields'].Keys)) {
        $f = $d['fields'][$k]
        if (-not ($f -is [System.Collections.IDictionary])) { $bad += ($k + ' not an object'); continue }
        if (-not $f.ContainsKey('v')) { $bad += ($k + ' no v') }
        if (-not $f.ContainsKey('src')) { $bad += ($k + ' no src') } elseif ($KitEnvSrcAll -notcontains [string]$f['src']) { $bad += ($k + ' src=' + $f['src']) }
    }
    if (-not ($d['derived'] -is [System.Collections.IDictionary])) { $bad += 'no derived' }
    foreach ($b in @($d['blockers'])) { if ($b -and (-not $b['id'] -or -not $b['hu'] -or -not $b['en'])) { $bad += 'blocker without id/hu/en' } }
    return @{ ok = ($bad.Count -eq 0); why = ($bad -join '; '); doc = $d }
}

function Get-Http([string]$Url, [string]$Method = 'GET', [string]$Body = $null, [string]$Token = '') {
    $rq = [System.Net.HttpWebRequest][System.Net.WebRequest]::Create($Url)
    $rq.Method = $Method; $rq.Proxy = $null; $rq.Timeout = 15000
    if ($Token) { $rq.Headers.Add('x-kit-token', $Token) }
    if ($Method -eq 'POST') {
        $b = [Text.Encoding]::UTF8.GetBytes([string]$Body); $rq.ContentType = 'application/json'; $rq.ContentLength = $b.Length
        $s = $rq.GetRequestStream(); $s.Write($b, 0, $b.Length); $s.Close()
    }
    try { $resp = $rq.GetResponse() } catch [System.Net.WebException] { $resp = $_.Exception.Response; if (-not $resp) { throw } }
    $sr = New-Object IO.StreamReader($resp.GetResponseStream(), [Text.Encoding]::UTF8)
    $txt = $sr.ReadToEnd(); $sr.Close(); $code = [int]$resp.StatusCode; $resp.Close()
    return @{ code = $code; text = $txt }
}

$Work = @()
$Srv = $null; $KitSrvProc = $null
try {
    # ================================================================ static checks
    $envPs = Join-Path $SrcCore 'env.ps1'
    $bytes = [IO.File]::ReadAllBytes($envPs)
    Check 'env.ps1 is UTF-8 with BOM' (($bytes[0] -eq 0xEF) -and ($bytes[1] -eq 0xBB) -and ($bytes[2] -eq 0xBF))
    $envTxt = [IO.File]::ReadAllText($envPs, [Text.Encoding]::UTF8)
    $errs = $null; [void][System.Management.Automation.PSParser]::Tokenize($envTxt, [ref]$errs)
    Check 'env.ps1 parses' (@($errs).Count -eq 0) ((@($errs) | ForEach-Object { $_.Message }) -join '; ')
    $envCode = [regex]::Replace($envTxt, '(?s)<#.*?#>', '')
    $envCode = [regex]::Replace($envCode, '(?m)^\s*#.*$', '')
    Check 'env.ps1 code never calls wmic / ConvertTo-Json / ConvertFrom-Json / [ordered]' (-not ($envCode -match '(?i)\b(wmic(\.exe)?\b|ConvertTo-Json|ConvertFrom-Json|\[ordered\])'))
    $kitTxt = [IO.File]::ReadAllText((Join-Path $SrcCore 'kit.ps1'), [Text.Encoding]::UTF8)
    Check 'kit.ps1: the old "Major -eq 6" legacy rule is gone, Get-KitOS uses Get-KitLegacyClass' ((-not ($kitTxt -match 'Major -eq 6')) -and ($kitTxt -match 'legacyClass = Get-KitLegacyClass \$v\.Build'))
    Check 'kit.ps1 dot-sources env.ps1 (one legacy definition)' ($kitTxt -match "\. \(Join-Path \`$CoreDir 'env\.ps1'\)")
    $appTxt = [IO.File]::ReadAllText((Join-Path $SrcKit 'launcher\app.js'), [Text.Encoding]::UTF8)
    $m = [regex]::Match($appTxt, 'function isLegacy\(\) \{[\s\S]*?\n  \}')
    Check 'app.js isLegacy() reads the saved target (S.data.target.legacyClass), the live OS only as a fallback' ($m.Success -and ($m.Value -match 'S\.data\.target') -and ($m.Value -match 'legacyClass'))
    Check 'app.js has the Environment card + env-rescan action' (($appTxt -match "function renderEnv\(\)") -and ($appTxt -match "act\('/api/env-rescan'") -and ($appTxt -match 'Környezet <i class="bi-en">Environment</i>'))
    $node = $null; foreach ($c in @($env:VRG_NODE, 'H:\VRG\Full\tools\node\node.exe')) { if ($c -and (Test-Path $c)) { $node = $c; break } }
    if ($node) {
        $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
        $o = (& $node --check (Join-Path $SrcKit 'launcher\app.js') 2>&1 | Out-String); $nc = $LASTEXITCODE
        $ErrorActionPreference = $old
        Check 'app.js passes node --check' ($nc -eq 0) $o
    } else { Write-Host 'SKIP node --check (node.exe not found; set VRG_NODE)' }
    $srvTxt = [IO.File]::ReadAllText((Join-Path $SrcCore 'server.ps1'), [Text.Encoding]::UTF8)
    Check 'server.ps1: /api/state carries env + target, POST /api/env-rescan exists' (($srvTxt -match "env = \(Get-EnvDoc\)") -and ($srvTxt -match "target = \(Get-TargetState\)") -and ($srvTxt -match "'/api/env-rescan'"))

    # ================================================================ functions (a throwaway kit, kit.ps1 dot-sourced)
    $KitA = New-TempKit 'unit'; $Work += $KitA
    $CoreDir = Join-Path $KitA 'core'
    . (Join-Path $CoreDir 'kit.ps1')
    $ErrorActionPreference = 'Stop'
    $lc = @()
    foreach ($c in @(@(6000, 'win7'), @(7600, 'win7'), @(7601, 'win7'), @(9199, 'win7'), @(9200, 'win81'), @(9600, 'win81'), @(10239, 'win81'), @(10240, '-'), @(19045, '-'), @(26100, '-'), @(0, '-'), @('x', '-'))) {
        $g = Get-KitLegacyClass $c[0]; if (-not $g) { $g = '-' }
        if ($g -ne $c[1]) { $lc += ([string]$c[0] + ' -> ' + $g) }
    }
    Check 'Get-KitLegacyClass: < 9200 win7, < 10240 win81, else none (12 builds)' ($lc.Count -eq 0) ($lc -join '; ')
    $os = Get-KitOS
    Check 'Get-KitOS: legacy = (legacyClass set), from the same definition' (($os['legacy'] -eq ($null -ne $os['legacyClass'])) -and ($os['legacyClass'] -eq (Get-KitLegacyClass $os['build'])))
    $fam = @()
    foreach ($c in @(@('Professional', 'pro'), @('Core', 'home'), @('CoreSingleLanguage', 'home'), @('Enterprise', 'enterprise'), @('EnterpriseS', 'ltsc'), @('IoTEnterpriseS', 'ltsc'), @('Education', 'education'), @('ServerStandard', 'server'), @('Ultimate', 'pro'), @('HomePremium', 'home'), @('CloudEdition', 'se'))) {
        $g = Get-KitEditionFamily $c[0]; if ($g -ne $c[1]) { $fam += ($c[0] + ' -> ' + $g) }
    }
    Check 'Get-KitEditionFamily maps EditionID -> family' ($fam.Count -eq 0) ($fam -join '; ')
    $obj = @{ s = "a`"b\c`r`nő é`t"; n = 42; d = 1.5; t = $true; f = $false; z = $null; a = @(1, 'x', @{ k = 'v' }); e = @(); h = @{} }
    $back = ConvertFrom-KitJson (ConvertTo-KitEnvJson $obj)
    $json = ConvertTo-KitEnvJson $obj
    Check 'env JSON writer: ASCII only, round-trips strings/escapes/numbers/bools/null/nested' (($json -match '^[\x20-\x7e]*$') -and ($back['s'] -eq $obj['s']) -and ($back['n'] -eq 42) -and ($back['d'] -eq 1.5) -and ($back['t'] -eq $true) -and ($back['f'] -eq $false) -and ($null -eq $back['z']) -and ($back['a'][2]['k'] -eq 'v') -and (@($back['e']).Count -eq 0)) $json
    $wb = @(24, 0, 0, 0, 5, 0, 0, 0, 3, 0, 0, 0, 14, 0, 0, 0) + [byte[]][char[]]'proxy.lan:3128' + @(7, 0, 0, 0) + [byte[]][char[]]'<local>'
    $wp = ConvertFrom-KitEnvWinHttp $wb
    $wd = ConvertFrom-KitEnvWinHttp @(24, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0)
    Check 'WinHttpSettings parser: proxy + bypass, and direct' (($wp['mode'] -eq 'proxy') -and ($wp['server'] -eq 'proxy.lan:3128') -and ($wp['bypass'] -eq '<local>') -and ($wd['mode'] -eq 'direct'))
    $ds = ConvertFrom-KitEnvDsreg "+---+`n| Device State |`n             AzureAdJoined : YES`n          EnterpriseJoined : NO`n              DomainJoined : NO`n                    MdmUrl : https://mdm.example/enroll`n"
    Check 'dsregcmd /status parser' (($ds['AzureAdJoined'] -eq $true) -and ($ds['DomainJoined'] -eq $false) -and ($ds['mdmUrl'] -eq $true))
    $sha = [Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes('PF3ABC12'))
    $hex = ''; foreach ($x in $sha) { $hex += $x.ToString('x2') }
    $sr = Get-KitEnvSerial '  PF3ABC12 ' 'cim' $false
    $sp = Get-KitEnvSerial 'To be filled by O.E.M.' 'cim' $false
    $sk = Get-KitEnvSerial 'PF3ABC12' 'cim' $true
    Check 'serial hashed by default (sha256, first 12 hex), placeholders dropped, raw only on request' (($sr['v'] -eq $hex.Substring(0, 12)) -and ($sr['hashed'] -eq 'sha256/12') -and ($null -eq $sp['v']) -and ($sk['v'] -eq 'PF3ABC12'))
    $hid = Get-KitEnvHostId
    $tp = @((Test-KitEnvThisPC @{ host = $hid } $os), (Test-KitEnvThisPC @{ host = '000000000000' } $os),
            (Test-KitEnvThisPC @{ fields = @{ build = @{ v = [int]$os['build']; src = 'reg' } } } $os),
            (Test-KitEnvThisPC @{ fields = @{ build = @{ v = 1234; src = 'reg' } } } $os), (Test-KitEnvThisPC $null $os))
    Check 'host id (12 hex) + Test-KitEnvThisPC: same host yes, other host no, no host -> build must match' (([string]$hid -match '^[0-9a-f]{12}$') -and $tp[0] -and -not $tp[1] -and $tp[2] -and -not $tp[3] -and -not $tp[4]) (($tp -join ',') + ' ' + $hid)
    Check 'Get-KitEnvRound (CLM-safe rounding)' (((Get-KitEnvRound 2.45 1) -eq 2.5) -and ((Get-KitEnvRound 249.6 0) -eq 250) -and ((Get-KitEnvRound 1.04 1) -eq 1))

    # ================================================================ fake NCSI server
    $Www = New-Work 'www'; $Work += $Www
    Write-Utf8 (Join-Path $Www 'connecttest.txt') 'Microsoft Connect Test'
    $PortFile = Join-Path $Www 'port.txt'; $ReqLog = Join-Path $Www 'requests.log'
    $Srv = Start-Process -FilePath $PsExe -ArgumentList @('-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', ('"' + (Join-Path $TestDir 'fake-http.ps1') + '"'),
        '-Root', ('"' + $Www + '"'), '-PortFile', ('"' + $PortFile + '"'), '-LogFile', ('"' + $ReqLog + '"')) -WindowStyle Hidden -PassThru
    for ($i = 0; $i -lt 100 -and -not (Test-Path $PortFile); $i++) { Start-Sleep -Milliseconds 100 }
    $Port = [int]([IO.File]::ReadAllText($PortFile))
    $Ncsi = 'http://127.0.0.1:' + $Port + '/f/connecttest.txt'
    $Dead = 'http://127.0.0.1:9/connecttest.txt'
    $t = Test-KitEnvInternet $Ncsi 3000
    Check 'NCSI probe: exact body -> ok' ($t['v'] -eq 'ok') ($t['v'] + ' ' + $t['note'])
    $t = Test-KitEnvInternet ('http://127.0.0.1:' + $Port + '/html/portal') 3000
    Check 'NCSI probe: another page -> captive' ($t['v'] -eq 'captive') ($t['v'] + ' ' + $t['note'])
    $t = Test-KitEnvInternet ('http://127.0.0.1:' + $Port + '/404/connecttest.txt') 3000
    Check 'NCSI probe: HTTP error -> captive (something answered)' ($t['v'] -eq 'captive') ($t['v'] + ' ' + $t['note'])
    $t0 = Get-Date; $t = Test-KitEnvInternet $Dead 3000
    Check 'NCSI probe: nothing listening -> offline, within the timeout' (($t['v'] -eq 'offline') -and (((Get-Date) - $t0).TotalSeconds -lt 8)) ($t['v'] + ' ' + $t['note'])

    # ================================================================ env.ps1 runs (child processes)
    $Out = New-Work 'out'; $Work += $Out
    # 1) Windows PowerShell 5.1, full scan, NCSI -> the fake server
    $f1 = Join-Path $Out 'ps5.json'
    $r = Invoke-Ps @('-File', $envPs, '-EnvOut', $f1, '-EnvNcsiUrl', $Ncsi)
    $v1 = Test-EnvDoc $f1
    Check ('env.ps1 under PS ' + $PSVersionTable.PSVersion.Major + '.' + $PSVersionTable.PSVersion.Minor + ': exit 0, valid env.json (format/version, every field v + src)') (($r['code'] -eq 0) -and $v1['ok']) ('exit ' + $r['code'] + ' ' + $v1['why'] + "`n" + $r['out'])
    if ($v1['ok']) {
        $d1 = $v1['doc']; $F1 = $d1['fields']
        $need = @('manufacturer', 'model', 'serial', 'biosVersion', 'firmware', 'secureBoot', 'tpm', 'cpu', 'cpuArch', 'arch', 'ramMB', 'disks', 'gpu', 'osCaption', 'edition', 'build', 'ubr',
                  'displayVersion', 'version', 'dotnet', 'psVersion', 'languageMode', 'executionPolicy', 'appLocker', 'wdac', 'smartAppControl', 'sMode', 'admin', 'domain', 'managed',
                  'uiLanguage', 'proxyWinhttp', 'proxyWininet', 'internet', 'virtualization', 'sandbox', 'whpx', 'wsl', 'winget')
        $miss = @(); foreach ($n in $need) { if (-not $F1.ContainsKey($n)) { $miss += $n } }
        Check ('all ' + $need.Count + ' PLAN-SK fields present') ($miss.Count -eq 0) ($miss -join ', ')
        Check 'full scan (not minimal), internet ok via the fake NCSI server' ((-not $d1['minimal']) -and ($F1['internet']['v'] -eq 'ok')) ([string]$F1['internet']['v'] + ' ' + [string]$d1['error'])
        Check 'derived: build/arch/legacyClass agree with this PC (Get-KitOS)' (([int]$d1['derived']['build'] -eq [int]$os['build']) -and ($d1['derived']['arch'] -eq $os['arch']) -and ($d1['derived']['legacyClass'] -eq $os['legacyClass']))
        Check 'env.json carries this PC''s host id (stale detection when the stick moves)' ([string]$d1['host'] -eq [string](Get-KitEnvHostId)) ([string]$d1['host'])
        Check 'serial never raw by default (null or 12 hex)' (($null -eq $F1['serial']['v']) -or ([string]$F1['serial']['v'] -match '^[0-9a-f]{12}$')) ([string]$F1['serial']['v'])
        Check 'ExecutionPolicy -List recorded per scope' ($F1['executionPolicy']['v'].ContainsKey('MachinePolicy') -and $F1['executionPolicy']['v'].ContainsKey('Process'))
        $noAdminOk = $true
        if (-not $os['admin']) { if (-not ($F1['tpm']['needsAdmin'] -or ($F1['tpm']['src'] -ne 'none'))) { $noAdminOk = $false } }
        Check 'admin-only probes marked needsAdmin when not elevated (or read another way)' $noAdminOk
        $lines = @(Get-Content -LiteralPath $ReqLog -ErrorAction SilentlyContinue | Where-Object { $_ -match 'connecttest' })
        Check 'the NCSI probe reached the local fake server (no internet)' ($lines.Count -ge 1)
        Check ('env.ps1 finished in ' + [int]$r['secs'] + ' s (probes bounded)') ($r['secs'] -lt 90)
    }
    # 2) a child forced into Constrained Language Mode, run as a script (&)
    $f2 = Join-Path $Out 'clm-run.json'
    $w2 = Join-Path $Out 'clm-run.ps1'
    Write-Bom $w2 ("`$ExecutionContext.SessionState.LanguageMode = 'ConstrainedLanguage'`r`n& '" + $envPs + "' -EnvOut '" + $f2 + "' -EnvNcsiUrl '" + $Dead + "' -EnvQuiet`r`nexit `$LASTEXITCODE`r`n")
    $r = Invoke-Ps @('-File', $w2)
    $v2 = Test-EnvDoc $f2
    Check 'env.ps1 in Constrained Language Mode (& script): exit 0, valid' (($r['code'] -eq 0) -and $v2['ok']) ('exit ' + $r['code'] + ' ' + $v2['why'] + "`n" + $r['out'])
    if ($v2['ok']) {
        $d2 = $v2['doc']
        $ids = @(); foreach ($b in @($d2['blockers'])) { $ids += [string]$b['id'] }
        Check 'CLM run: languageMode = ConstrainedLanguage, blocker "clm" (block), internet offline' (($d2['fields']['languageMode']['v'] -eq 'ConstrainedLanguage') -and ($ids -contains 'clm') -and ($d2['fields']['internet']['v'] -eq 'offline')) (($ids -join ',') + ' ' + [string]$d2['fields']['internet']['v'])
        Check 'CLM run: still a full scan (registry + inline CIM), serial not stored raw' ((-not $d2['minimal']) -and ($d2['fields'].ContainsKey('build')) -and (($null -eq $d2['fields']['serial']['v']) -or ([string]$d2['fields']['serial']['v'] -match '^[0-9a-f]{12}$'))) ([string]$d2['error'])
    }
    # 3) CLM, dot-sourced, and the scan forced to fail -> a minimal env.json, exit 0
    $f3 = Join-Path $Out 'clm-min.json'
    $w3 = Join-Path $Out 'clm-dot.ps1'
    Write-Bom $w3 ("`$ExecutionContext.SessionState.LanguageMode = 'ConstrainedLanguage'`r`n. '" + $envPs + "'`r`nfunction Get-KitEnvFields(`$Opt) { throw 'forced failure' }`r`n`$c = Invoke-KitEnvMain '" + $f3 + "' '" + $Dead + "' `$true `$false 10 `$true`r`nexit `$c`r`n")
    $r = Invoke-Ps @('-File', $w3)
    $v3 = Test-EnvDoc $f3
    Check 'CLM, dot-sourced, scan failing: minimal env.json written, exit 0' (($r['code'] -eq 0) -and $v3['ok'] -and $v3['doc']['minimal'] -and ([string]$v3['doc']['error'] -match 'forced failure')) ('exit ' + $r['code'] + ' ' + $v3['why'] + "`n" + $r['out'])
    # 4) Windows PowerShell 2.0, when this PC has it
    $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    $pv = (& $PsExe -Version 2 -NoProfile -NonInteractive -Command '$PSVersionTable.PSVersion.Major' 2>$null | Out-String).Trim()
    $ErrorActionPreference = $old
    if ($pv -eq '2') {
        $f4 = Join-Path $Out 'ps2.json'
        $r = Invoke-Ps @('-File', $envPs, '-EnvOut', $f4, '-EnvNoNet') 2
        $v4 = Test-EnvDoc $f4
        Check 'env.ps1 under PowerShell 2.0: exit 0, valid, psVersion 2.0' (($r['code'] -eq 0) -and $v4['ok'] -and ([string]$v4['doc']['fields']['psVersion']['v'] -match '^2\.')) ('exit ' + $r['code'] + ' ' + $v4['why'] + "`n" + $r['out'])
        if ($v4['ok']) { Check 'PS 2.0 run: WMI answered (job or WMI -AsJob path), build known' (($v4['doc']['fields']['cpu']['src'] -ne 'none') -and ($v4['doc']['fields']['build']['v'] -gt 0)) ([string]$v4['doc']['tool']['cim'] + ' ' + (@($v4['doc']['notes']) -join ' | ')) }
    } else { Write-Host 'SKIP env.ps1 under PowerShell 2.0 (not available on this PC)' }

    # ================================================================ reader: unknown format / version refused
    $bf = Join-Path $Out 'bad.json'
    $msgs = @()
    foreach ($txt in @('{"format":"vrg-kit-catalog","version":2,"fields":{}}', '{"format":"vrg-kit-env","version":2,"fields":{}}', '{"fields":{}}', 'not json')) {
        Write-Utf8 $bf $txt
        $e = ''; try { [void](Read-KitEnvFile $bf) } catch { $e = $_.Exception.Message }
        $msgs += $e
    }
    Check 'Read-KitEnvFile refuses another format, another version, no format, garbage' (@($msgs | Where-Object { $_ }).Count -eq 4) ($msgs -join ' | ')

    # ================================================================ the six fixture profiles -> targets -> builds
    $Prof = @{}
    $exp = @{
        'win7-x86'       = @{ lc = 'win7'; arch = 'x86'; wg = $false; fam = 'pro'; order = 'x86,any' };
        'win81-x64'      = @{ lc = 'win81'; arch = 'x64'; wg = $false; fam = 'pro'; order = 'x64,any,x86' };
        'win10-ltsc-x64' = @{ lc = $null; arch = 'x64'; wg = $false; fam = 'ltsc'; order = 'x64,any,x86' };
        'win11-x64'      = @{ lc = $null; arch = 'x64'; wg = $true; fam = 'pro'; order = 'x64,any,x86' };
        'win11-arm64'    = @{ lc = $null; arch = 'arm64'; wg = $true; fam = 'home'; order = 'arm64,any,x64,x86' };
        'managed-clm'    = @{ lc = $null; arch = 'x64'; wg = $true; fam = 'enterprise'; order = 'x64,any,x86' }
    }
    $pb = @()
    foreach ($n in @($exp.Keys)) {
        $p = Join-Path $EnvDir ($n + '.json')
        $vd = Test-EnvDoc $p
        if (-not $vd['ok']) { $pb += ($n + ': ' + $vd['why']); continue }
        $te = Get-KitTargetEnv 'file' $os $p
        $Prof[$n] = $te
        $e = $exp[$n]
        if ($te['legacyClass'] -ne $e['lc'] -or $te['arch'] -ne $e['arch'] -or [bool]$te['winget'] -ne $e['wg'] -or $te['editionFamily'] -ne $e['fam'] -or (@($te['archOrder']) -join ',') -ne $e['order'] -or $te['target'] -ne 'file') {
            $pb += ($n + ': lc=' + $te['legacyClass'] + ' arch=' + $te['arch'] + ' wg=' + $te['winget'] + ' fam=' + $te['editionFamily'] + ' order=' + (@($te['archOrder']) -join ','))
        }
    }
    Check 'six fixture profiles: valid, and Get-KitTargetEnv file -> legacyClass / arch / winget / edition family / arch order' (($pb.Count -eq 0) -and ($Prof.Count -eq 6)) ($pb -join '; ')
    $mc = ConvertTo-KitEnvTarget (Read-KitEnvFile (Join-Path $EnvDir 'managed-clm.json')) ''
    $mids = @(); foreach ($b in @($mc['blockers'])) { $mids += [string]$b['id'] }
    Check 'managed-clm profile carries its blockers (clm, wdac, applocker, ep-machinepolicy, managed, proxy)' ((@('clm', 'wdac', 'applocker', 'ep-machinepolicy', 'managed', 'proxy') | Where-Object { $mids -notcontains $_ }).Count -eq 0) ($mids -join ',')
    $w7 = ConvertTo-KitEnvTarget (Read-KitEnvFile (Join-Path $EnvDir 'win7-x86.json')) ''
    $w7ids = @(); foreach ($b in @($w7['blockers'])) { $w7ids += [string]$b['id'] }
    Check 'win7-x86 profile: legacy-win7, dotnet-none, ps2, x86 findings' ((@('legacy-win7', 'dotnet-none', 'ps2', 'x86') | Where-Object { $w7ids -notcontains $_ }).Count -eq 0) ($w7ids -join ',')

    $cat = Read-KitCatalog (Join-Path $SrcCore 'catalog.json')
    $s2 = Read-KitCatalog (Join-Path $TestDir 'catalog-v2.sample.json')
    $sp = @{}; foreach ($p in @($s2['packages'])) { $sp[$p['id']] = $p }; foreach ($p in @($cat['packages'])) { $sp[$p['id']] = $p }
    # package | profile | expected build id ('-' = none)
    $Matrix = @(
        'fx-dual|win7-x86|legacy', 'fx-dual|win81-x64|legacy', 'fx-dual|win10-ltsc-x64|main', 'fx-dual|win11-x64|main', 'fx-dual|win11-arm64|main', 'fx-dual|managed-clm|main',
        'fx-neutral|win7-x86|main', 'fx-neutral|win11-arm64|main',
        'fx-modern|win7-x86|-', 'fx-modern|win81-x64|-', 'fx-modern|win10-ltsc-x64|main', 'fx-modern|win11-arm64|main',
        'fx-arm|win7-x86|x86', 'fx-arm|win81-x64|x86', 'fx-arm|win10-ltsc-x64|x64', 'fx-arm|win11-x64|x64', 'fx-arm|win11-arm64|arm64', 'fx-arm|managed-clm|x64',
        'fx-x64win7|win7-x86|-', 'fx-x64win7|win81-x64|main',
        'fx-edition|win10-ltsc-x64|-', 'fx-edition|win11-x64|main', 'fx-edition|win11-arm64|-', 'fx-edition|managed-clm|main', 'fx-edition|win7-x86|-',
        'sevenzip|win7-x86|legacy', 'sevenzip|win81-x64|legacy', 'sevenzip|win10-ltsc-x64|main', 'sevenzip|win11-x64|main', 'sevenzip|win11-arm64|main',
        'putty|win7-x86|legacy', 'putty|win81-x64|legacy', 'putty|win11-x64|main',
        'pwsh|win81-x64|-', 'pwsh|win11-x64|main', 'sysinternals|win7-x86|main', 'sysinternals|win11-arm64|main'
    )
    $bad = @()
    foreach ($row in $Matrix) {
        $f = $row.Split('|')
        if (-not $sp.ContainsKey($f[0]) -or -not $Prof.ContainsKey($f[1])) { $bad += ($row + ' (missing)'); continue }
        $b = Select-KitBuild $sp[$f[0]] $Prof[$f[1]]
        $got = '-'; if ($b) { $got = [string]$b['id'] }
        if ($got -ne $f[2]) { $bad += ($row + ' got ' + $got) }
    }
    Check ('Select-KitBuild on the six saved profiles: ' + $Matrix.Count + ' package/profile cases') ($bad.Count -eq 0) ($bad -join '; ')
    $eb = Select-KitBuild @{ id = 'e'; builds = @(@{ id = 'ltsc-only'; arch = 'any'; minOs = '10.0.10240'; editions = @('EnterpriseS') }) } $Prof['win10-ltsc-x64']
    Check 'editions[] may name the raw EditionID too (EnterpriseS)' ($eb -and $eb['id'] -eq 'ltsc-only')
    $tl = Get-KitTargetEnv 'legacy' $os; $tm = Get-KitTargetEnv 'modern' $os
    Check 'generic targets: legacy -> win7 class, winget false; modern -> no legacy class' (($tl['legacyClass'] -eq 'win7') -and ($tl['winget'] -eq $false) -and ($null -eq $tm['legacyClass']))

    # ================================================================ Setup -TargetEnv
    $KitB = New-TempKit 'setup'; $Work += $KitB
    $inboxB = Join-Path $KitB 'tools\_inbox'; New-Item -ItemType Directory -Path $inboxB -Force | Out-Null
    $setupB = Join-Path $KitB 'core\setup.ps1'
    $r = Invoke-Ps @('-File', $setupB, '-NoGui', '-NoLaunch', '-Ids', 'sevenzip,putty,pwsh', '-TargetEnv', (Join-Path $EnvDir 'win7-x86.json'), '-DryRun')
    $o = $r['out']
    Check 'Setup -DryRun -TargetEnv win7-x86: target=file, os 6.1.7601 x86, legacy=win7, profile label' (($r['code'] -eq 0) -and ($o -match 'target=file  os=6\.1\.7601  arch=x86  edition=Professional  legacy=win7') -and ($o -match 'profile: Fixture Co\. / Old Laptop 7')) $o
    Check 'Setup -DryRun -TargetEnv win7-x86: sevenzip + putty legacy builds, pwsh skipped' (($o -match '\[sevenzip\][\s\S]*?build: legacy') -and ($o -match '\[putty\][\s\S]*?build: legacy  arch=x86') -and ($o -match '\[pwsh\][\s\S]*?build: none -> skipped')) $o
    Check 'DryRun wrote nothing (no settings.json, no target-env.json)' (-not (Test-Path (Join-Path $KitB 'state\settings.json')) -and -not (Test-Path (Join-Path $KitB 'state\target-env.json')))
    $r = Invoke-Ps @('-File', $setupB, '-NoGui', '-NoLaunch', '-Ids', 'sevenzip', '-TargetEnv', (Join-Path $EnvDir 'win11-arm64.json'), '-DryRun')
    Check 'Setup -DryRun -TargetEnv win11-arm64: arch arm64, sevenzip main build' (($r['code'] -eq 0) -and ($r['out'] -match 'arch=arm64') -and ($r['out'] -match '\[sevenzip\][\s\S]*?build: main')) $r['out']
    Write-Utf8 $bf '{"format":"something-else","version":1}'
    $r = Invoke-Ps @('-File', $setupB, '-NoGui', '-NoLaunch', '-Ids', 'sevenzip', '-TargetEnv', $bf, '-DryRun')
    Check 'Setup -TargetEnv with an unknown format: exit 1 with the reason' (($r['code'] -eq 1) -and ($r['out'] -match 'Unknown environment format')) $r['out']
    # a real (offline, inbox-only) run on the fixture catalogue saves the target for the dashboard
    Copy-Item (Join-Path $TestDir 'catalog-v2.sample.json') (Join-Path $KitB 'core\catalog.json') -Force
    New-Item -ItemType Directory -Path (Join-Path $KitB 'core\bin') -Force | Out-Null
    Write-Utf8 (Join-Path $KitB 'core\bin\7za.exe') 'placeholder so Setup skips the 7-Zip download'
    $r = Invoke-Ps @('-File', $setupB, '-NoGui', '-NoLaunch', '-Ids', 'fx-modern', '-TargetEnv', (Join-Path $EnvDir 'win7-x86.json'))
    $pr = Read-KitJson (Join-Path $KitB 'state\progress.json') @{}
    $st = Read-KitJson (Join-Path $KitB 'state\settings.json') @{}
    Check 'Setup run for the win7 profile: fx-modern skipped (no build for that PC)' (($r['code'] -eq 0) -and ($pr['items']['fx-modern']['status'] -eq 'skipped')) ([string]$pr['items']['fx-modern']['status'] + "`n" + $r['out'])
    Check 'settings.json: target=file + targetEnv summary (legacyClass win7, x86); profile kept as state\target-env.json' (($st['target'] -eq 'file') -and ($st['targetEnv']['legacyClass'] -eq 'win7') -and ($st['targetEnv']['arch'] -eq 'x86') -and (Test-Path (Join-Path $KitB 'state\target-env.json')))
    $r = Invoke-Ps @('-File', $setupB, '-NoGui', '-NoLaunch', '-Ids', 'fx-dual', '-Target', 'file', '-DryRun')
    Check 'Setup -Target file reuses the saved profile' (($r['code'] -eq 0) -and ($r['out'] -match 'legacy=win7') -and ($r['out'] -match '\[fx-dual\][\s\S]*?build: legacy')) $r['out']

    $r = Invoke-Ps @('-File', $setupB, '-NoGui', '-NoLaunch', '-Ids', 'fx-dual', '-DryRun')
    Check 'Setup without -Target keeps the saved target (file profile), as the dashboard shows it' (($r['code'] -eq 0) -and ($r['out'] -match 'target=file') -and ($r['out'] -match 'legacy=win7')) $r['out']
    $r = Invoke-Ps @('-File', $setupB, '-NoGui', '-NoLaunch', '-Ids', 'fx-dual', '-Target', 'auto', '-DryRun')
    Check 'Setup -Target auto still overrides the saved target' (($r['code'] -eq 0) -and ($r['out'] -match 'target=auto')) $r['out']

    # ================================================================ server.ps1: env in /api/state, target, env-rescan
    $KitS = New-TempKit 'server' -Launcher; $Work += $KitS
    New-Item -ItemType Directory -Path (Join-Path $KitS 'state') -Force | Out-Null
    Copy-Item (Join-Path $EnvDir 'win7-x86.json') (Join-Path $KitS 'state\target-env.json')
    Write-Utf8 (Join-Path $KitS 'state\settings.json') '{"target":"file","lang":"hu"}'
    # another PC's scan left on the stick: the server must rescan at start and not use it as this PC
    $stale = [IO.File]::ReadAllText((Join-Path $EnvDir 'win11-arm64.json')) -replace '^\s*\{', '{"host":"000000000000",'
    Write-Utf8 (Join-Path $KitS 'state\env.json') $stale
    $sport = 48300 + (Get-Random -Maximum 500)
    $oldN = $env:VRG_KIT_NCSI_URL; $env:VRG_KIT_NCSI_URL = $Ncsi
    $KitSrvProc = Start-Process -FilePath $PsExe -ArgumentList @('-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', ('"' + (Join-Path $KitS 'core\server.ps1') + '"'), '-Port', [string]$sport, '-NoBrowser') -WindowStyle Hidden -PassThru
    $env:VRG_KIT_NCSI_URL = $oldN
    $sj = Join-Path $KitS 'state\server.json'
    for ($i = 0; $i -lt 150 -and -not (Test-Path $sj); $i++) { Start-Sleep -Milliseconds 200 }
    $srvInfo = Read-KitJson $sj $null
    Check 'server.ps1 started in the throwaway kit' ($null -ne $srvInfo)
    if ($srvInfo) {
        $base = 'http://127.0.0.1:' + [int]$srvInfo['port']
        $state = $null
        for ($i = 0; $i -lt 90; $i++) {
            $g = Get-Http ($base + '/api/state'); $state = ConvertFrom-KitJson $g['text']
            if ($state['env'] -and -not $state['envScan']['running']) { break }
            Start-Sleep -Seconds 1
        }
        Check 'GET /api/state: env (vrg-kit-env v1) rescanned at start because env.json was another PC''s' (($state['env']['format'] -eq 'vrg-kit-env') -and ($state['env']['fields'].ContainsKey('build')) -and ([string]$state['env']['host'] -eq [string](Get-KitEnvHostId)) -and ($state['env']['stale'] -eq $false)) ([string]$g['text'].Substring(0, [Math]::Min(300, $g['text'].Length)))
        Check 'GET /api/state: target = the saved win7 profile (legacyClass win7 -> isLegacy), not the live OS' (($state['target']['target'] -eq 'file') -and ($state['target']['legacyClass'] -eq 'win7') -and ($state['target']['arch'] -eq 'x86') -and (@($state['target']['blockers']).Count -gt 0))
        Check 'server-side scan used the fake NCSI server (VRG_KIT_NCSI_URL inherited)' ($state['env']['fields']['internet']['v'] -eq 'ok') ([string]$state['env']['fields']['internet']['v'])
        $html = (Get-Http ($base + '/')).text
        $tok = ([regex]::Match($html, 'name="kit-token" content="([0-9a-f]+)"')).Groups[1].Value
        $c1 = [string]$state['env']['created']
        Start-Sleep -Seconds 1
        $p1 = Get-Http ($base + '/api/env-rescan') 'POST' '{}' $tok
        $p2 = Get-Http ($base + '/api/env-rescan') 'POST' '{}' $tok
        Check 'POST /api/env-rescan starts a scan; a second one while it runs -> env-busy' (($p1['code'] -eq 200) -and ($p2['text'] -match 'env-busy')) ($p1['text'] + ' | ' + $p2['text'])
        $p3 = Get-Http ($base + '/api/env-rescan') 'POST' '{}' ''
        Check 'POST /api/env-rescan without the token -> 403' ($p3['code'] -eq 403) ([string]$p3['code'])
        $c2 = $c1
        for ($i = 0; $i -lt 90; $i++) {
            Start-Sleep -Seconds 1
            $state = ConvertFrom-KitJson (Get-Http ($base + '/api/state')).text
            if ($state['env'] -and [string]$state['env']['created'] -ne $c1 -and -not $state['envScan']['running']) { $c2 = [string]$state['env']['created']; break }
        }
        Check 'the rescan wrote a new env.json, /api/state shows it' ($c2 -ne $c1) ($c1 + ' -> ' + $c2)
        Write-Utf8 (Join-Path $KitS 'state\settings.json') '{"target":"modern","lang":"hu"}'
        $state = ConvertFrom-KitJson (Get-Http ($base + '/api/state')).text
        Check 'target follows settings.json (modern -> no legacy class)' (($state['target']['target'] -eq 'modern') -and ($null -eq $state['target']['legacyClass']))
        Write-Utf8 (Join-Path $KitS 'state\settings.json') '{"target":"file","lang":"hu"}'
        Remove-Item (Join-Path $KitS 'state\target-env.json') -Force
        $state = ConvertFrom-KitJson (Get-Http ($base + '/api/state')).text
        Check 'a missing saved profile falls back to this PC with the reason' (($state['target']['target'] -eq 'auto') -and ($state['target']['wanted'] -eq 'file') -and ([string]$state['target']['error'] -match 'No environment profile'))
        try { [void](Get-Http ($base + '/api/quit') 'POST' '{}' $tok) } catch { }
    }
} catch {
    Check 'test run without an exception' $false ($_.Exception.Message + ' @ ' + $_.InvocationInfo.PositionMessage)
} finally {
    if ($Srv) { try { (New-Object System.Net.WebClient).DownloadString('http://127.0.0.1:' + $Port + '/stop') | Out-Null } catch { }; try { Stop-Process -Id $Srv.Id -Force -ErrorAction SilentlyContinue } catch { } }
    if ($KitSrvProc) { Start-Sleep -Milliseconds 500; try { Stop-Process -Id $KitSrvProc.Id -Force -ErrorAction SilentlyContinue } catch { } }
    Start-Sleep -Milliseconds 300
    foreach ($k in $Work) { if ($k -and ($k -like (Join-Path $env:TEMP 'VRG-kittest-*'))) { Remove-Item -LiteralPath $k -Recurse -Force -ErrorAction SilentlyContinue } }
}

Write-Host ''
Write-Host ('SK-3: ' + $script:Pass + ' passed, ' + $script:Fail + ' failed')
if ($script:Fail -gt 0) { exit 1 }
exit 0
