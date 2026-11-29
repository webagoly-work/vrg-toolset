# SK-2 Source ladder A/B/C/D: cache -> rungs -> inbox, the transport ladder, file checks, install ladder, results.
#   powershell -NoProfile -ExecutionPolicy Bypass -File ServiceKit\core\test\test-sk2.ps1
# Prints PASS/FAIL lines, exits 1 on any failure. Network = a local fake server on 127.0.0.1 (fake-http.ps1) only.
# Throwaway kits under %TEMP%\VRG-kittest-*; no real installer runs (the install runner is mocked), no registry writes.
# Set VRG_KITTEST_CERTUTIL=1 to also exercise the certutil transport (off by default: AV products flag it).
param([switch]$Inner, [int]$Port = 0, [string]$Www = '', [switch]$NoNet)

$ErrorActionPreference = 'Stop'
$TestDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$SrcCore = Split-Path -Parent $TestDir
$script:Pass = 0; $script:Fail = 0
$Tag = ''; if ($Inner) { $Tag = '[PS' + $PSVersionTable.PSVersion.Major + '] ' }

function Check([string]$Name, $Ok, [string]$Info = '') {
    if ($Ok) { Write-Host ($Tag + 'PASS ' + $Name); $script:Pass++ }
    else { Write-Host ($Tag + 'FAIL ' + $Name + '  ' + $Info); $script:Fail++ }
}
function Skip([string]$Name, [string]$Why) { Write-Host ($Tag + 'SKIP ' + $Name + ' (' + $Why + ')') }

function New-TempKit([string]$Name) {
    $k = Join-Path $env:TEMP ('VRG-kittest-sk2-' + $Name + '-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
    New-Item -ItemType Directory -Path (Join-Path $k 'core') -Force | Out-Null
    foreach ($f in @('kit.ps1', 'env.ps1', 'journal.ps1', 'setup.ps1', 'mirrors.json')) { Copy-Item (Join-Path $SrcCore $f) (Join-Path $k 'core') }
    return $k
}
function Write-Utf8([string]$Path, [string]$Text) { [IO.File]::WriteAllText($Path, $Text, (New-Object Text.UTF8Encoding($false))) }
function Write-Rand([string]$Path, [int]$Len, [int]$Seed, [byte]$B0, [byte]$B1) {
    $b = New-Object byte[] $Len; (New-Object Random $Seed).NextBytes($b); $b[0] = $B0; $b[1] = $B1
    $dir = Split-Path -Parent $Path; if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    [IO.File]::WriteAllBytes($Path, $b)
}
function Get-LogLines { if (Test-Path $script:ReqLog) { return @(Get-Content -LiteralPath $script:ReqLog) }; return @() }
function Find-Att($Attempts, [string]$Rung, [string]$Pattern) {
    foreach ($a in @($Attempts)) { if ($a -and [string]$a['rung'] -eq $Rung -and [string]$a['reason'] -match $Pattern) { return $true } }
    return $false
}
function Show-Att($Attempts) { return ((@($Attempts) | ForEach-Object { if ($_) { [string]$_['rung'] + '/' + [string]$_['transport'] + ': ' + [string]$_['reason'] } }) -join ' | ') }

$Kits = @(); $Srv = $null

# ================================================================ the fixture web root + fake server
function Initialize-Www([string]$Root) {
    Write-Rand (Join-Path $Root 'good.zip') 300000 1 0x50 0x4B
    Write-Rand (Join-Path $Root 'bad\good.zip') 300000 2 0x50 0x4B
    Write-Rand (Join-Path $Root 'tool.exe') 50000 3 0x4D 0x5A
    Write-Rand (Join-Path $Root 'bad\tool.exe') 50000 4 0x4D 0x5A
    Write-Rand (Join-Path $Root 'mirror\fx-mirror\2.0\good.zip') 300000 1 0x50 0x4B
    Write-Utf8 (Join-Path $Root 'text.txt') 'hello from the fake server'
}

# ================================================================ PS 2.0 subset (started by the outer run, server already up)
if ($Inner) {
    $Base = 'http://127.0.0.1:' + $Port
    $script:ReqLog = Join-Path (Split-Path -Parent $Www) 'requests.log'
    try {
        $KitP = New-TempKit 'ps2'; $Kits += $KitP
        $CoreDir = Join-Path $KitP 'core'
        . (Join-Path $CoreDir 'kit.ps1')
        $ErrorActionPreference = 'Stop'
        $KitRetryDelays = @(0, 0, 0); $KitCurlRetry = 0; $KitTransports = @('http')
        $sha = Get-KitHash (Join-Path $Www 'good.zip')
        $dl = Join-Path $KitP 'dl'; New-Item -ItemType Directory -Path $dl -Force | Out-Null
        # Offline parts first: file checks, rung order, inbox rung, install ladder.
        Check 'Test-KitFile on PS 2.0: hash ok, wrong size refused, HTML named .zip refused' (($null -eq (Test-KitFile (Join-Path $Www 'good.zip') @{ sha256 = $sha; size = 300000 } 'good.zip')) -and
            ((Test-KitFile (Join-Path $Www 'good.zip') @{ size = 5 } 'good.zip')['reason'] -match 'size') -and ((Test-KitFile (Join-Path $Www 'text.txt') @{} 'x.txt') -eq $null))
        $o = Get-KitRungOrder @{ sources = @(@{ rung = 'C'; type = 'url'; url = 'c' }, @{ rung = 'A'; type = 'inbox'; inbox = 'x' }, @{ rung = 'A'; type = 'url'; url = 'a' }) }
        Check 'Get-KitRungOrder on PS 2.0' (((@($o['net']) | ForEach-Object { $_['url'] }) -join ',') -eq 'a,c')
        Copy-Item (Join-Path $Www 'good.zip') (Join-Path $InboxDir 'good.zip')
        $bi = @{ id = 'main'; version = '1.0'; kind = 'zip'; sha256 = $sha; sources = @(@{ rung = 'A'; type = 'mirror'; mirror = 'none' }, @{ rung = 'D'; type = 'inbox'; inbox = '^good\.zip$' }) }
        $pr = Get-KitPackagePart 'fx-ps2i' $bi (Get-KitBuildParts $bi)[0] $dl @{ mirrors = @{} }
        Check 'inbox rung on PS 2.0 (A skipped with its reason, D ok, hash checked)' (($pr['status'] -eq 'ok') -and ($pr['rung'] -eq 'D') -and $pr['attempts'][0]['skipped']) (Show-Att $pr['attempts'])
        Remove-Item (Join-Path $InboxDir 'good.zip') -Force
        $calls = @()
        $KitInstallRunner = { param($Exe, $Arguments, $Elevate, $Rung) $script:calls += ($Rung + ' ' + $Arguments); if ($Rung -eq 'A') { return 3010 }; return 1 }
        $ir = Invoke-KitInstaller 'fx-inno' @{ kind = 'inno'; install = @{ successCodes = @(0) } } (Join-Path $dl 'setup.exe') @{ interactive = $false }
        Check 'install ladder (mock runner) on PS 2.0: inno silent, 3010 = ok + reboot' (($ir['status'] -eq 'ok') -and ($ir['rung'] -eq 'A') -and $ir['reboot'])
        $KitInstallRunner = $null
        if ($NoNet) { throw 'NONET' }
        $r = Invoke-KitFetch ($Base + '/f/good.zip') (Join-Path $dl 'good.zip') $null $KitUA @{ sha256 = $sha }
        Check 'http transport + SHA-256 check on PS 2.0' ($r['ok'] -and $r['transport'] -eq 'http') (Show-Att $r['attempts'])
        Remove-Item (Join-Path $dl 'good.zip') -Force
        $r = Invoke-KitFetch ($Base + '/partial/good.zip') (Join-Path $dl 'good.zip') $null $KitUA @{ sha256 = $sha }
        Check 'Range resume after a cut-off response on PS 2.0' ($r['ok'] -and ((Get-KitHash (Join-Path $dl 'good.zip')) -eq $sha)) (Show-Att $r['attempts'])
        $b = @{ id = 'main'; version = '1.0'; kind = 'zip'; sha256 = $sha; sources = @(
                @{ rung = 'C'; type = 'url'; url = ($Base + '/f/good.zip') }, @{ rung = 'A'; type = 'url'; url = ($Base + '/404/good.zip') },
                @{ rung = 'D'; type = 'inbox'; inbox = '^good\.zip$' }, @{ rung = 'B'; type = 'url'; url = ($Base + '/f/bad/good.zip') }) }
        $pr = Get-KitPackagePart 'fx-ps2' $b (Get-KitBuildParts $b)[0] $dl @{ mirrors = @{} }
        Check 'ladder A 404 + B wrong hash + C good -> ok(C) on PS 2.0' (($pr['status'] -eq 'ok') -and ($pr['rung'] -eq 'C') -and (Find-Att $pr['attempts'] 'A' 'HTTP 404') -and (Find-Att $pr['attempts'] 'B' 'SHA-256 mismatch')) (Show-Att $pr['attempts'])
    } catch {
        if ($_.Exception.Message -eq 'NONET') { Write-Host ($Tag + 'SKIP network checks: System.Net does not work in CLR 2 on this PC (powershell.exe.config)') }
        else { Check 'PS 2.0 run without an exception' $false ($_.Exception.Message + ' @ ' + $_.InvocationInfo.PositionMessage) }
    } finally {
        foreach ($k in $Kits) { if ($k -and ($k -like (Join-Path $env:TEMP 'VRG-kittest-*'))) { Remove-Item -LiteralPath $k -Recurse -Force -ErrorAction SilentlyContinue } }
    }
    Write-Host ($Tag + 'SK-2: ' + $script:Pass + ' passed, ' + $script:Fail + ' failed')
    if ($script:Fail -gt 0) { exit 1 }
    exit 0
}

# ================================================================ main run
$Work = Join-Path $env:TEMP ('VRG-kittest-sk2-srv-' + [guid]::NewGuid().ToString('N').Substring(0, 8)); $Kits += $Work
$WwwDir = Join-Path $Work 'www'; New-Item -ItemType Directory -Path $WwwDir -Force | Out-Null
Initialize-Www $WwwDir
$PortFile = Join-Path $Work 'port.txt'; $script:ReqLog = Join-Path $Work 'requests.log'
$PsExe = [System.Diagnostics.Process]::GetCurrentProcess().MainModule.FileName
$envKeys = @('VRG_KIT_RETRY_DELAYS', 'VRG_KIT_CURL_RETRY', 'VRG_KIT_NOBITS', 'VRG_KIT_NOCURL', 'VRG_KIT_NOHTTP', 'VRG_KIT_WINGET')
try {
    $Srv = Start-Process -FilePath $PsExe -ArgumentList @('-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', ('"' + (Join-Path $TestDir 'fake-http.ps1') + '"'),
                         '-Root', ('"' + $WwwDir + '"'), '-PortFile', ('"' + $PortFile + '"'), '-LogFile', ('"' + $script:ReqLog + '"')) -WindowStyle Hidden -PassThru
    for ($i = 0; $i -lt 100 -and -not (Test-Path $PortFile); $i++) { Start-Sleep -Milliseconds 100 }
    $Port = [int]([IO.File]::ReadAllText($PortFile))
    $Base = 'http://127.0.0.1:' + $Port
    Check 'fake server listens on 127.0.0.1' ($Port -gt 0) $Port

    $KitT = New-TempKit 'lib'; $Kits += $KitT
    $CoreDir = Join-Path $KitT 'core'
    . (Join-Path $CoreDir 'kit.ps1')
    $ErrorActionPreference = 'Stop'
    $KitRetryDelays = @(0, 0, 0); $KitCurlRetry = 0; $KitBitsTimeout = 20
    $AllT = @('http', 'curl', 'bits', 'bitsadmin', 'certutil')
    $HaveCurl = [bool](Get-CurlExe)
    $Interactive = Test-KitInteractive
    $sha = Get-KitHash (Join-Path $WwwDir 'good.zip')
    $shaTool = Get-KitHash (Join-Path $WwwDir 'tool.exe')
    $Dl = Join-Path $KitT 'tools\_downloads'; New-Item -ItemType Directory -Path $Dl -Force | Out-Null
    $NoMir = @{}
    function New-B([string]$Ver, $Sources) { return @{ id = 'main'; version = $Ver; kind = 'zip'; sha256 = $sha; sources = $Sources } }
    function Get-Part1($B) { return (Get-KitBuildParts $B)[0] }

    # ---- 1. A 404 + B wrong hash + C good -> ok(C), both failures logged
    $KitTransports = $AllT
    $bL = New-B '1.0' @(@{ rung = 'A'; type = 'url'; url = ($Base + '/404/good.zip') }, @{ rung = 'B'; type = 'url'; url = ($Base + '/f/bad/good.zip') },
                        @{ rung = 'C'; type = 'url'; url = ($Base + '/f/good.zip') }, @{ rung = 'D'; type = 'inbox'; inbox = '^good\.zip$' })
    $pr = Get-KitPackagePart 'fx-ladder' $bL (Get-Part1 $bL) $Dl @{ mirrors = $NoMir }
    Check 'A 404 + B wrong hash + C good -> ok(C) via http' (($pr['status'] -eq 'ok') -and ($pr['rung'] -eq 'C') -and ($pr['transport'] -eq 'http')) ($pr['status'] + ' ' + $pr['rung'] + ' :: ' + (Show-Att $pr['attempts']))
    Check 'rung A failure logged (HTTP 404)' (Find-Att $pr['attempts'] 'A' 'HTTP 404') (Show-Att $pr['attempts'])
    Check 'rung B failure logged (SHA-256 mismatch)' (Find-Att $pr['attempts'] 'B' 'SHA-256 mismatch') (Show-Att $pr['attempts'])
    $nA = @($pr['attempts'] | Where-Object { $_['rung'] -eq 'A' -and -not $_['skipped'] }).Count
    Check '404 is permanent: no other transport tried for rung A' ($nA -eq 1) ("" + $nA)
    $nB = @($pr['attempts'] | Where-Object { $_['rung'] -eq 'B' -and -not $_['skipped'] }).Count
    Check 'wrong hash = wrong bytes: no other transport tried for rung B' ($nB -eq 1) ("" + $nB)
    Check 'downloaded file is the good one' ((Get-KitHash $pr['file']) -eq $sha)
    $cacheFile = Join-Path $KitT 'tools\_cache\fx-ladder\1.0\good.zip'
    Check 'success is kept in tools\_cache\<id>\<version>\' (Test-Path $cacheFile)

    # ---- 2. cache hit skips the network
    $before = (Get-LogLines).Count
    $pr = Get-KitPackagePart 'fx-ladder' $bL (Get-Part1 $bL) $Dl @{ mirrors = $NoMir }
    $after = (Get-LogLines).Count
    Check 'cache hit -> ok(cache), no request to the server' (($pr['status'] -eq 'ok') -and ($pr['rung'] -eq 'cache') -and ($before -eq $after)) ($pr['rung'] + ' requests ' + $before + '->' + $after)

    # ---- 3. a corrupted cache file is refused (hash), the ladder goes on to the network
    Write-Rand $cacheFile 300000 9 0x50 0x4B
    $pr = Get-KitPackagePart 'fx-ladder' $bL (Get-Part1 $bL) $Dl @{ mirrors = $NoMir }
    Check 'corrupted cache -> reason logged, ok(C) from the network' (($pr['rung'] -eq 'C') -and (Find-Att $pr['attempts'] 'cache' 'SHA-256')) (Show-Att $pr['attempts'])
    Check 'cache repaired with the good file' ((Get-KitHash $cacheFile) -eq $sha)

    # ---- 4. all dead -> needs-manual, every rung's reason logged
    $bD = New-B '1.0' @(@{ rung = 'A'; type = 'url'; url = ($Base + '/404/good.zip') }, @{ rung = 'B'; type = 'url'; url = ($Base + '/500/good.zip') },
                        @{ rung = 'C'; type = 'url'; url = ($Base + '/html/good.zip') }, @{ rung = 'D'; type = 'inbox'; inbox = '^dead\.zip$' })
    $pr = Get-KitPackagePart 'fx-dead' $bD (Get-Part1 $bD) $Dl @{ mirrors = $NoMir }
    Check 'all rungs dead -> needs-manual' ($pr['status'] -eq 'needs-manual') $pr['status']
    Check 'all dead: A 404, B 500 (3 http tries), C web page, D no inbox file' ((Find-Att $pr['attempts'] 'A' 'HTTP 404') -and (Find-Att $pr['attempts'] 'B' 'try 3: HTTP 500') -and
        (Find-Att $pr['attempts'] 'C' 'web page instead of the file') -and (Find-Att $pr['attempts'] 'D' 'no matching file')) (Show-Att $pr['attempts'])
    $trB = @($pr['attempts'] | Where-Object { $_['rung'] -eq 'B' -and -not $_['skipped'] } | ForEach-Object { $_['transport'] })
    $wantB = @('http'); if ($HaveCurl) { $wantB += 'curl' }; if ($Interactive) { $wantB += @('bits', 'bitsadmin') }
    $missB = @($wantB | Where-Object { -not ($trB -contains $_) })
    Check ('a 500 falls through the transport ladder (' + ($wantB -join ', ') + ')') ($missB.Count -eq 0) ('tried: ' + ($trB -join ', '))
    Check 'certutil stays off by default (skipped, with the reason)' (@($pr['attempts'] | Where-Object { $_['transport'] -eq 'certutil' -and $_['skipped'] -and $_['reason'] -match 'off' }).Count -ge 1)
    Check 'no file left behind for a dead package' (-not (Test-Path (Join-Path $Dl 'good.zip.part')))

    # ---- 5. inbox: a wrong-hash file is refused, the right one -> ok(inbox)
    $KitTransports = @('http')
    $bI = New-B '1.0' @(@{ rung = 'A'; type = 'url'; url = ($Base + '/404/good.zip') }, @{ rung = 'D'; type = 'inbox'; inbox = '^good\.zip$' })
    Copy-Item (Join-Path $WwwDir 'bad\good.zip') (Join-Path $InboxDir 'good.zip')
    $pr = Get-KitPackagePart 'fx-inbox' $bI (Get-Part1 $bI) $Dl @{ mirrors = $NoMir; cacheWrite = $false }
    Check 'wrong-hash inbox file refused -> needs-manual with the reason' (($pr['status'] -eq 'needs-manual') -and (Find-Att $pr['attempts'] 'D' 'SHA-256 mismatch')) (Show-Att $pr['attempts'])
    Copy-Item (Join-Path $WwwDir 'good.zip') (Join-Path $InboxDir 'good.zip') -Force
    $pr = Get-KitPackagePart 'fx-inbox' $bI (Get-Part1 $bI) $Dl @{ mirrors = $NoMir; cacheWrite = $false }
    Check 'inbox file present -> ok(inbox), rung D, local' (($pr['status'] -eq 'ok') -and ($pr['rung'] -eq 'D') -and ($pr['transport'] -eq 'local') -and ($pr['file'] -eq (Join-Path $InboxDir 'good.zip'))) ($pr['rung'] + ' ' + $pr['file'])
    Check 'cacheWrite = $false keeps the cache empty' (-not (Test-Path (Join-Path $KitT 'tools\_cache\fx-inbox')))
    Remove-Item (Join-Path $InboxDir 'good.zip') -Force

    # ---- 5b. a 'latest' build (no version, no hash): sources first, then the inbox, the older cached copy last
    $bU = @{ id = 'main'; version = $null; kind = 'zip'; sources = @(@{ rung = 'A'; type = 'url'; url = ($Base + '/404/u.zip') }, @{ rung = 'D'; type = 'inbox'; inbox = '^u\.zip$' }) }
    Write-Rand (Join-Path $KitT 'tools\_cache\fx-u\latest\u.zip') 1000 11 0x50 0x4B
    Copy-Item (Join-Path $WwwDir 'good.zip') (Join-Path $InboxDir 'u.zip')
    $mark = (Get-LogLines).Count
    $pr = Get-KitPackagePart 'fx-u' $bU (Get-Part1 $bU) $Dl @{ mirrors = $NoMir; cacheWrite = $false }
    Check 'unpinned build: the network is asked first, then the inbox file wins over a stale cache' (($pr['rung'] -eq 'D') -and ((Get-LogLines).Count -gt $mark)) ($pr['rung'] + ' ' + (Show-Att $pr['attempts']))
    Remove-Item (Join-Path $InboxDir 'u.zip') -Force
    $pr = Get-KitPackagePart 'fx-u' $bU (Get-Part1 $bU) $Dl @{ mirrors = $NoMir; cacheWrite = $false }
    Check 'unpinned build, sources + inbox dead: the older cached copy, labelled as such' (($pr['status'] -eq 'ok') -and ($pr['rung'] -eq 'cache') -and ($pr['source'] -match 'older copy')) ($pr['rung'] + ' ' + $pr['source'])

    # ---- 6. rung order: sources listed out of order, inbox in the middle
    $o = Get-KitRungOrder @{ sources = @(@{ rung = 'C'; type = 'url'; url = 'c' }, @{ rung = 'A'; type = 'inbox'; inbox = 'x' }, @{ rung = 'A'; type = 'url'; url = 'a1' },
                                        @{ rung = 'B'; type = 'mirror'; mirror = 'm' }, @{ rung = 'A'; type = 'url'; url = 'a2' }) }
    $ord = (@($o['net']) | ForEach-Object { [string]$_['rung'] + ':' + [string](Get-Key $_ 'url' $_['type']) }) -join ' '
    Check 'rungs walked A, A, B, C (stable), inbox last whatever its letter' (($ord -eq 'A:a1 A:a2 B:mirror C:c') -and (@($o['inbox']).Count -eq 1)) $ord

    # ---- 7. HttpWebRequest: Range resume inside one fetch, across runs, and retry after a 503
    $out = Join-Path $Dl 'good.zip'
    $mark = (Get-LogLines).Count
    $r = Invoke-KitFetch ($Base + '/partial/good.zip') $out $null $KitUA @{ sha256 = $sha }
    $new = @(Get-LogLines)[$mark..((Get-LogLines).Count - 1)]
    Check 'cut-off response -> resumed with Range on the next try, good hash' ($r['ok'] -and ($r['transport'] -eq 'http') -and (@($new | Where-Object { $_ -match 'GET /partial/good\.zip bytes=150000-' }).Count -eq 1) -and ((Get-KitHash $out) -eq $sha)) (($new -join '; ') + ' :: ' + (Show-Att $r['attempts']))
    Remove-Item $out -Force
    $bytes = [IO.File]::ReadAllBytes((Join-Path $WwwDir 'good.zip'))
    $u = $Base + '/f/good.zip'
    $fs = [IO.File]::Create($out + '.part'); $fs.Write($bytes, 0, 100000); $fs.Close(); Write-Utf8 ($out + '.part.src') $u
    $mark = (Get-LogLines).Count
    $r = Invoke-KitFetch $u $out $null $KitUA @{ sha256 = $sha }
    $new = @(Get-LogLines)[$mark..((Get-LogLines).Count - 1)]
    Check 'a .part left by an earlier run (same URL) is continued (http)' ($r['ok'] -and ($new -match 'bytes=100000-') -and ((Get-KitHash $out) -eq $sha)) ($new -join '; ')
    Remove-Item $out -Force
    $fs = [IO.File]::Create($out + '.part'); $fs.Write($bytes, 0, 100000); $fs.Close(); Write-Utf8 ($out + '.part.src') ($Base + '/f/other.zip')
    $mark = (Get-LogLines).Count
    $r = Invoke-KitFetch $u $out $null $KitUA @{ sha256 = $sha }
    $new = @(Get-LogLines)[$mark..((Get-LogLines).Count - 1)]
    Check 'a .part from another URL is discarded, full download' ($r['ok'] -and -not ($new -match 'bytes=') -and ((Get-KitHash $out) -eq $sha)) ($new -join '; ')
    Remove-Item $out -Force
    # review fix: without a hash, an earlier run's .part is continued only with a validator (If-Range)
    $fs = [IO.File]::Create($out + '.part'); $fs.Write($bytes, 0, 100000); $fs.Close(); Write-Utf8 ($out + '.part.src') $u
    $mark = (Get-LogLines).Count
    $r = Invoke-KitFetch $u $out $null $KitUA $null
    $new = @(Get-LogLines)[$mark..((Get-LogLines).Count - 1)]
    Check 'no hash, no validator: an earlier .part is not glued on, full download' ($r['ok'] -and -not ($new -match 'bytes=') -and ((Get-KitHash $out) -eq $sha)) ($new -join '; ')
    Remove-Item $out -Force
    $fs = [IO.File]::Create($out + '.part'); $fs.Write($bytes, 0, 100000); $fs.Close(); Write-Utf8 ($out + '.part.src') ($u + "`n" + '"stale-etag"')
    $mark = (Get-LogLines).Count
    $r = Invoke-KitFetch $u $out $null $KitUA $null
    $new = @(Get-LogLines)[$mark..((Get-LogLines).Count - 1)]
    Check 'stale validator: If-Range sent, server answers 200, the whole new file' ($r['ok'] -and ($new -match 'bytes=100000- if-range="stale-etag"') -and ((Get-KitHash $out) -eq $sha)) ($new -join '; ')
    Remove-Item $out -Force
    $mark = (Get-LogLines).Count
    $r = Invoke-KitFetch ($Base + '/partial/good.zip') $out $null $KitUA $null
    $new = @(Get-LogLines)[$mark..((Get-LogLines).Count - 1)]
    Check 'no hash: a cut-off try is resumed with the ETag try 1 recorded (Range + If-Range)' ($r['ok'] -and ($new -match 'bytes=150000- if-range="') -and ((Get-KitHash $out) -eq $sha)) (($new -join '; ') + ' :: ' + (Show-Att $r['attempts']))
    $et = ''
    $fs =[IO.File]::Create($out + '.part'); $fs.Write($bytes, 0, 100000); $fs.Close()
    $resp0 = [System.Net.HttpWebRequest]::Create($u).GetResponse(); $et = [string]$resp0.Headers['ETag']; $resp0.Close()
    Write-Utf8 ($out + '.part.src') ($u + "`n" + $et)
    Remove-Item $out -Force
    $mark = (Get-LogLines).Count
    $r = Invoke-KitFetch $u $out $null $KitUA $null
    $new = @(Get-LogLines)[$mark..((Get-LogLines).Count - 1)]
    Check 'matching validator: the .part is continued with Range + If-Range (206)' ($r['ok'] -and ($new -match 'bytes=100000- if-range=') -and ((Get-KitHash $out) -eq $sha)) ($new -join '; ')
    Remove-Item $out -Force
    $mark = (Get-LogLines).Count
    $r = Invoke-KitFetch ($Base + '/flaky/good.zip') $out $null $KitUA @{ sha256 = $sha }
    $new = @(Get-LogLines)[$mark..((Get-LogLines).Count - 1)]
    Check '503 then OK -> retried, ok on try 2 (backoff delays injectable)' ($r['ok'] -and (@($new).Count -eq 2)) ($new -join '; ')
    Remove-Item $out -Force
    $KitRetryDelays = @(0.3, 0.3, 0.3)
    $t0 = Get-Date
    $r = Invoke-KitFetch ($Base + '/500/good.zip') $out $null $KitUA @{ sha256 = $sha }
    $el = ((Get-Date) - $t0).TotalSeconds
    Check 'backoff: 3 tries, the delays between them are waited' ((-not $r['ok']) -and ($el -ge 0.55) -and (Find-Att @(@{ rung = 'x'; reason = $r['attempts'][0]['reason'] }) 'x' 'try 3: HTTP 500')) ("{0:N2}s {1}" -f $el, (Show-Att $r['attempts']))
    $KitRetryDelays = @(0, 0, 0)

    # ---- 8. every transport on its own
    if ($HaveCurl) {
        $KitTransports = @('curl')
        $r = Invoke-KitFetch $u $out $null $KitUA @{ sha256 = $sha }
        Check 'curl transport alone: ok + hash' ($r['ok'] -and $r['transport'] -eq 'curl') (Show-Att $r['attempts'])
        Remove-Item $out -Force
        $fs = [IO.File]::Create($out + '.part'); $fs.Write($bytes, 0, 100000); $fs.Close(); Write-Utf8 ($out + '.part.src') $u
        $mark = (Get-LogLines).Count
        $r = Invoke-KitFetch $u $out $null $KitUA @{ sha256 = $sha }
        $new = @(Get-LogLines)[$mark..((Get-LogLines).Count - 1)]
        Check 'curl -C - continues the .part (Range)' ($r['ok'] -and ($new -match 'bytes=100000-') -and ((Get-KitHash $out) -eq $sha)) ($new -join '; ')
        Remove-Item $out -Force
        $r = Invoke-KitFetch ($Base + '/404/good.zip') $out $null $KitUA $null
        Check 'curl -f: a 404 is a failure (exit 22), not a saved error page' ((-not $r['ok']) -and ($r['attempts'][0]['reason'] -match 'exit 22') -and -not (Test-Path $out)) (Show-Att $r['attempts'])
        $KitTransports = @('curl', 'http')
        $r = Invoke-KitFetch ($Base + '/404/good.zip') $out $null $KitUA $null
        Check 'curl 404 is permanent: the next transport is not tried' (@($r['attempts']).Count -eq 1) (Show-Att $r['attempts'])
        $KitCurlExe = Join-Path $KitT 'no-such-curl.exe'
        $KitTransports = @('curl')
        $r = Invoke-KitFetch $u $out $null $KitUA $null
        Check 'missing curl.exe -> skipped with the reason' ((-not $r['ok']) -and $r['attempts'][0]['skipped'] -and ($r['attempts'][0]['reason'] -match 'not found')) (Show-Att $r['attempts'])
        $KitCurlExe = $null
    } else { Skip 'curl transport' 'no curl.exe on this PC' }

    if ($Interactive) {
        $KitTransports = @('bits')
        $r = Invoke-KitFetch $u $out $null $KitUA @{ sha256 = $sha }
        Check 'Start-BitsTransfer transport alone: ok + hash' ($r['ok'] -and $r['transport'] -eq 'bits') (Show-Att $r['attempts'])
        if (Test-Path $out) { Remove-Item $out -Force }
        $KitTransports = @('bitsadmin')
        $r = Invoke-KitFetch $u $out $null $KitUA @{ sha256 = $sha }
        Check 'bitsadmin transport alone: ok + hash' ($r['ok'] -and $r['transport'] -eq 'bitsadmin') (Show-Att $r['attempts'])
        if (Test-Path $out) { Remove-Item $out -Force }
        $r = Invoke-KitFetch ($Base + '/404/good.zip') $out $null $KitUA $null
        Check 'bitsadmin: a failed job is a failure (state + exit code checked), nothing left' ((-not $r['ok']) -and ($r['attempts'][0]['reason'] -match 'ERROR') -and -not (Test-Path ($out + '.part'))) (Show-Att $r['attempts'])
    } else { Skip 'BITS transports' 'not an interactive session' }
    $KitInteractive = $false
    $KitTransports = @('bits', 'bitsadmin')
    $r = Invoke-KitFetch $u $out $null $KitUA $null
    Check 'non-interactive session: bits + bitsadmin skipped with the reason' ((-not $r['ok']) -and (@($r['attempts'] | Where-Object { $_['skipped'] -and $_['reason'] -match 'interactive' }).Count -eq 2)) (Show-Att $r['attempts'])
    $KitInteractive = $null
    $KitTransports = @('certutil')
    $r = Invoke-KitFetch $u $out $null $KitUA $null
    Check 'certutil without the opt-in: never run' ((-not $r['ok']) -and $r['attempts'][0]['skipped']) (Show-Att $r['attempts'])
    if ($env:VRG_KITTEST_CERTUTIL -eq '1') {
        $KitAllowCertutil = $true
        $r = Invoke-KitFetch $u $out $null $KitUA @{ sha256 = $sha }
        Check 'certutil with the opt-in: ok + hash' ($r['ok'] -and $r['transport'] -eq 'certutil') (Show-Att $r['attempts'])
        if (Test-Path $out) { Remove-Item $out -Force }
        $KitAllowCertutil = $false
    } else { Skip 'certutil download' 'set VRG_KITTEST_CERTUTIL=1 to run it' }
    $KitTransports = @('http')

    # ---- 9. file checks: size, HTML sniff, signer
    $r = Invoke-KitFetch $u $out $null $KitUA @{ size = 299999 }
    Check 'size check: exact when the catalogue knows it' ((-not $r['ok']) -and ($r['attempts'][0]['reason'] -match 'size 300000 bytes')) (Show-Att $r['attempts'])
    $r = Invoke-KitFetch $u $out $null $KitUA @{ size = 300000 }
    Check 'size check passes with the right size' $r['ok'] (Show-Att $r['attempts'])
    Remove-Item $out -Force
    $r = Invoke-KitFetch ($Base + '/html/good.zip') $out $null $KitUA $null
    Check 'HTML page named .zip refused' ((-not $r['ok']) -and ($r['attempts'][0]['reason'] -match 'web page') -and -not (Test-Path $out))
    $toolOut = Join-Path $Dl 'tool.exe'
    $r = Invoke-KitFetch ($Base + '/f/tool.exe') $toolOut $null $KitUA @{ signer = 'Some Vendor' }
    Check 'signer check: an unsigned PE refused when the catalogue names a signer' ((-not $r['ok']) -and ($r['attempts'][0]['reason'] -match 'Authenticode')) (Show-Att $r['attempts'])
    $r = Invoke-KitFetch ($Base + '/f/good.zip') $out $null $KitUA @{ signer = 'Some Vendor' }
    Check 'signer check applies only to PE files (a zip passes)' $r['ok'] (Show-Att $r['attempts'])
    Remove-Item $out -Force
    $sys = Join-Path $env:SystemRoot 'System32\notepad.exe'
    $sg = $null; if (Test-Path $sys) { $sg = Get-KitSigner $sys }
    if ($sg -and $sg['status'] -eq 'Valid' -and $sg['signer']) {
        Copy-Item $sys (Join-Path $WwwDir 'signed.exe')
        $sOut = Join-Path $Dl 'signed.exe'
        $r = Invoke-KitFetch ($Base + '/f/signed.exe') $sOut $null $KitUA @{ signer = $sg['signer'] }
        Check ('signer check: a valid signature by "' + $sg['signer'] + '" passes') $r['ok'] (Show-Att $r['attempts'])
        if (Test-Path $sOut) { Remove-Item $sOut -Force }
        $r = Invoke-KitFetch ($Base + '/f/signed.exe') $sOut $null $KitUA @{ signer = 'Another Vendor Ltd' }
        Check 'signer check: the wrong signer is refused' ((-not $r['ok']) -and ($r['attempts'][0]['reason'] -match 'signed by')) (Show-Att $r['attempts'])
    } else { Skip 'signer positive check' 'no validly signed notepad.exe here' }

    # ---- 10. new source types
    $mp = @{ format = 'x' }
    Write-Utf8 (Join-Path $WwwDir 'scoop.json') ('{"version":"9.1","architecture":{"64bit":{"url":"' + $Base + '/f/good.zip#/renamed.zip","hash":"' + $sha + '"},"32bit":{"url":"' + $Base + '/404/x.zip"}}}')
    Write-Utf8 (Join-Path $WwwDir 'scoop-bad.json') ('{"version":"9.1","url":"' + $Base + '/f/good.zip","hash":"sha256:' + ('0' * 64) + '"}')
    $bS = @{ id = 'main'; version = $null; kind = 'zip'; sources = @(@{ rung = 'A'; type = 'scoop-manifest'; manifest = ($Base + '/f/scoop.json') }) }
    $pr = Get-KitPackagePart 'fx-scoop' $bS (Get-Part1 $bS) $Dl @{ mirrors = $NoMir; cacheWrite = $false }
    Check 'scoop-manifest: url + #/rename from the 64bit block, its hash enforced' (($pr['status'] -eq 'ok') -and ([IO.Path]::GetFileName($pr['file']) -eq 'renamed.zip') -and ((Get-KitHash $pr['file']) -eq $sha)) (Show-Att $pr['attempts'])
    $bS['sources'] = @(@{ rung = 'A'; type = 'scoop-manifest'; manifest = ($Base + '/f/scoop-bad.json') })
    $pr = Get-KitPackagePart 'fx-scoop' $bS (Get-Part1 $bS) $Dl @{ mirrors = $NoMir; cacheWrite = $false }
    Check 'scoop-manifest: the manifest hash is used when the catalogue has none' (($pr['status'] -eq 'failed') -and (Find-Att $pr['attempts'] 'A' 'SHA-256 mismatch')) ($pr['status'] + ' ' + (Show-Att $pr['attempts']))
    $webMir = @{ web = @{ id = 'web'; kind = 'private'; base = ($Base + '/f/mirror') } }
    $bM = @{ id = 'main'; version = '2.0'; kind = 'zip'; sha256 = $sha; sources = @(@{ rung = 'A'; type = 'url'; url = ($Base + '/404/good.zip') }, @{ rung = 'B'; type = 'mirror'; mirror = 'web'; file = $null }) }
    $pr = Get-KitPackagePart 'fx-mirror' $bM (Get-Part1 $bM) $Dl @{ mirrors = $webMir; cacheWrite = $false }
    Check 'http mirror rung B, file name taken from rung A' (($pr['status'] -eq 'ok') -and ($pr['rung'] -eq 'B') -and ($pr['source'] -eq 'mirror web')) (Show-Att $pr['attempts'])
    $bM['sources'] = @(@{ rung = 'B'; type = 'mirror'; mirror = 'nope' }, @{ rung = 'C'; type = 'mirror'; mirror = 'usb' })
    $pr = Get-KitPackagePart 'fx-mirror' $bM (Get-Part1 $bM) $Dl @{ cacheWrite = $false }
    Check 'unknown / missing mirrors: listed as skipped with reasons, no inbox -> failed' (($pr['status'] -eq 'failed') -and (@($pr['attempts'] | Where-Object { $_['skipped'] }).Count -eq 2)) (Show-Att $pr['attempts'])
    $r1 = Resolve-KitSource @{ type = 'github-tag'; repo = 'o/r'; tag = 'v1.2'; asset = 'r 1.2.zip' }
    $r2 = Resolve-KitSource @{ type = 'archive-org'; item = 'vrg-kit'; file = 'a b.zip' }
    $r3 = Resolve-KitSource @{ type = 'wayback'; url = 'https://x.invalid/t-1.0.zip'; ts = '20240101' }
    Check 'github-tag / archive-org / wayback resolve to plain URLs (no request)' (($r1['url'] -eq 'https://github.com/o/r/releases/download/v1.2/r%201.2.zip') -and ($r2['url'] -eq 'https://archive.org/download/vrg-kit/a%20b.zip') -and
        ($r3['url'] -eq 'https://web.archive.org/web/20240101id_/https://x.invalid/t-1.0.zip') -and ($r3['file'] -eq 't-1.0.zip')) ($r1['url'] + ' ' + $r2['url'] + ' ' + $r3['url'])
    $osv = [Environment]::OSVersion.Version
    if ($osv.Major -ge 10 -and $osv.Build -ge 17763) {
        $wcmd = Join-Path $KitT 'fake-winget.cmd'
        $wlog = Join-Path $KitT 'winget-calls.txt'
        $lines = @('@echo off', 'setlocal', 'echo %*>>"%~dp0winget-calls.txt"', 'set "D="', ':loop', 'if "%~1"=="" goto done', 'if "%~1"=="-d" set "D=%~2"', 'shift', 'goto loop', ':done',
                   'if "%D%"=="" exit /b 5', '>"%D%\FakeTool-1.0-setup.exe" echo MZ fake installer', '>"%D%\FakeTool.yaml" echo manifest', 'exit /b 0')
        [IO.File]::WriteAllText($wcmd, (($lines -join "`r`n") + "`r`n"), [Text.Encoding]::ASCII)
        $KitWingetExe = $wcmd
        $bW = @{ id = 'main'; version = $null; arch = 'x64'; kind = 'exe'; sources = @(@{ rung = 'B'; type = 'winget'; id = 'Fake.Tool' }) }
        $pr = Get-KitPackagePart 'fx-winget' $bW (Get-Part1 $bW) $Dl @{ mirrors = $NoMir; cacheWrite = $false }
        $wc = ''; if (Test-Path $wlog) { $wc = [IO.File]::ReadAllText($wlog) }
        Check 'winget source: winget download into a temp dir, the installer (not the .yaml) picked' (($pr['status'] -eq 'ok') -and ($pr['transport'] -eq 'winget') -and ([IO.Path]::GetFileName($pr['file']) -eq 'FakeTool-1.0-setup.exe') -and
            ($wc -match 'download --id Fake\.Tool -e -d ') -and ($wc -match '-a x64')) ($wc + ' :: ' + (Show-Att $pr['attempts']))
        $KitWingetExe = Join-Path $KitT 'no-winget.exe'
        $pr = Get-KitPackagePart 'fx-winget' $bW (Get-Part1 $bW) $Dl @{ mirrors = $NoMir; cacheWrite = $false }
        Check 'winget missing -> rung skipped with the reason' (($pr['status'] -eq 'failed') -and $pr['attempts'][0]['skipped'] -and ($pr['attempts'][0]['reason'] -match 'winget is not available')) (Show-Att $pr['attempts'])
        $KitWingetExe = $wcmd
    } else { Skip 'winget source' 'Windows build below 17763' }

    # ---- 11. Get-KitWebString: the curl fallback has -f
    $txt = Get-KitWebString ($Base + '/f/text.txt')
    Check 'Get-KitWebString reads text' ($txt -eq 'hello from the fake server') $txt
    $threw = $false; try { [void](Get-KitWebString ($Base + '/404/page')) } catch { $threw = $true }
    Check 'Get-KitWebString: a 404 throws (curl fallback with -f does not return the error page)' $threw
    $kitText = [IO.File]::ReadAllText((Join-Path $SrcCore 'kit.ps1'))
    Check 'the wrong "WebClient failed" log text is gone' (-not ($kitText -match 'WebClient failed'))

    # ---- 12. multi-part: part 1 ok, part 2 dead -> partial
    $bP = @{ id = 'main'; version = '1.0'; kind = 'zip'; parts = @(
        @{ n = 1; sha256 = $sha; sources = @(@{ rung = 'A'; type = 'url'; url = $u }) },
        @{ n = 2; subdir = 'roms'; sources = @(@{ rung = 'A'; type = 'url'; url = ($Base + '/404/roms.zip') }, @{ rung = 'D'; type = 'inbox'; inbox = '^roms\.zip$' }) }) }
    $pk = Get-KitPackage 'fx-parts' $bP $Dl @{ mirrors = $NoMir; cacheWrite = $false }
    Check 'Get-KitPackage: part 1 ok, part 2 dead -> partial' (($pk['status'] -eq 'partial') -and ($pk['parts'][0]['status'] -eq 'ok') -and ($pk['parts'][1]['status'] -eq 'needs-manual')) $pk['status']
    Check 'Get-KitResultStatus: all ok / none (manual) / none (failed)' (((Get-KitResultStatus @(@{ status = 'ok' }, @{ status = 'ok' })) -eq 'ok') -and
        ((Get-KitResultStatus @(@{ status = 'needs-manual' }, @{ status = 'failed' })) -eq 'needs-manual') -and ((Get-KitResultStatus @(@{ status = 'failed' })) -eq 'failed'))

    # ---- 13. install ladder (mock runner, no real installer)
    $script:Calls = @()
    $script:Codes = @{}
    $KitInstallRunner = { param($Exe, $Arguments, $Elevate, $Rung) $script:Calls += ($Rung + '|' + [IO.Path]::GetFileName($Exe) + '|' + $Arguments + '|' + $Elevate); return [int]$script:Codes[$Rung] }
    $script:Hooks = @()
    function Invoke-KitInstallHook([string]$Phase, [string]$PkgId, $Build, [string]$File, $Result) { $script:Hooks += ($Phase + ':' + $PkgId) }
    $f = Join-Path $Dl 'App 1.0.msi'
    $script:Codes = @{ A = 1603; B = 0; C = 0 }
    $bMsi = @{ kind = 'msi'; version = '1.0'; install = @{ successCodes = @(0) }; sources = @(@{ rung = 'B'; type = 'winget'; id = 'Vendor.App' }) }
    $ir = Invoke-KitInstaller 'fx-msi' $bMsi $f @{ interactive = $true }
    Check 'msi: A msiexec /i "<file>" /qn /norestart elevated, 1603 fails -> B winget install ok' (($ir['status'] -eq 'ok') -and ($ir['rung'] -eq 'B') -and
        ($script:Calls[0] -eq ('A|msiexec.exe|/i "' + $f + '" /qn /norestart|True')) -and ($script:Calls[1] -match '^B\|fake-winget\.cmd\|install --id Vendor\.App -e --silent .*--version 1\.0')) ($script:Calls -join ' || ')
    Check 'install hook called before and after (SK-4 fills it)' (($script:Hooks -join ',') -eq 'before:fx-msi,after:fx-msi') ($script:Hooks -join ',')
    Check 'failed rung A recorded with its exit code' (Find-Att $ir['attempts'] 'A' 'exit code 1603') (Show-Att $ir['attempts'])
    $script:Calls = @(); $script:Codes = @{ A = 3010 }
    $ir = Invoke-KitInstaller 'fx-inno' @{ kind = 'inno'; install = @{ successCodes = @(0) } } (Join-Path $Dl 'setup.exe') @{}
    Check 'inno: /VERYSILENT /SUPPRESSMSGBOXES /NORESTART, 3010 = ok + reboot' (($ir['status'] -eq 'ok') -and ($ir['rung'] -eq 'A') -and $ir['reboot'] -and ($script:Calls[0] -match '\|/VERYSILENT /SUPPRESSMSGBOXES /NORESTART\|')) ($script:Calls -join ' || ')
    $script:Calls = @(); $script:Codes = @{ A = 2; C = 1641 }
    $ir = Invoke-KitInstaller 'fx-nsis' @{ kind = 'nsis' } (Join-Path $Dl 'nsis.exe') @{}
    Check 'nsis: /S fails, no winget id -> B skipped, C interactive (no args) 1641 = ok' (($ir['status'] -eq 'ok') -and ($ir['rung'] -eq 'C') -and ($script:Calls[0] -match '^A\|nsis\.exe\|/S\|') -and ($script:Calls[1] -match '^C\|nsis\.exe\|\|') -and
        (@($ir['attempts'] | Where-Object { $_['rung'] -eq 'B' -and $_['skipped'] }).Count -eq 1)) ($script:Calls -join ' || ')
    $script:Calls = @(); $script:Codes = @{ A = 0 }
    $ir = Invoke-KitInstaller 'fx-args' @{ kind = 'installer'; install = @{ args = @('/quiet', '/norestart') } } (Join-Path $Dl 'x.exe') @{}
    Check 'install.args from the catalogue win over the kind' (($ir['rung'] -eq 'A') -and ($script:Calls[0] -match '\|/quiet /norestart\|')) ($script:Calls -join ' || ')
    $script:Calls = @(); $script:Codes = @{ C = 0 }
    $ir = Invoke-KitInstaller 'fx-unknown' @{ kind = 'installer' } (Join-Path $Dl 'x.exe') @{ interactive = $false }
    Check 'unknown kind, unattended: A skipped (no switch), C not run -> needs-manual' (($ir['status'] -eq 'needs-manual') -and ($script:Calls.Count -eq 0)) ($ir['status'] + ' ' + ($script:Calls -join ' || '))
    $script:Calls = @(); $script:Codes = @{ A = 5; C = 1602 }
    $ir = Invoke-KitInstaller 'fx-cancel' @{ kind = 'nsis' } (Join-Path $Dl 'n.exe') @{}
    Check 'every install rung fails -> failed, exit codes recorded' (($ir['status'] -eq 'failed') -and (Find-Att $ir['attempts'] 'C' 'exit code 1602')) (Show-Att $ir['attempts'])
    # review fix: a declined UAC prompt stops the ladder (no winget, no interactive run asking again)
    $script:Calls = @()
    $KitInstallRunner = { param($Exe, $Arguments, $Elevate, $Rung) $script:Calls += $Rung; if ($Rung -eq 'A') { throw (New-Object System.ComponentModel.Win32Exception 1223) }; return 0 }
    $ir = Invoke-KitInstaller 'fx-uac' @{ kind = 'msi'; install = @{ wingetId = 'Vendor.App' } } (Join-Path $Dl 'u.msi') @{ interactive = $true }
    Check 'UAC declined on A -> needs-manual, B and C not run' (($ir['status'] -eq 'needs-manual') -and (($script:Calls -join ',') -eq 'A') -and (Find-Att $ir['attempts'] 'A' 'declined')) (($script:Calls -join ',') + ' :: ' + (Show-Att $ir['attempts']))
    $cancelMsg = 'This command cannot be run due to the error: ' + (New-Object System.ComponentModel.Win32Exception 1223).Message
    Check 'Test-KitUserCancel: Start-Process style wrapped message (localized) and a plain error' ((Test-KitUserCancel (New-Object System.InvalidOperationException $cancelMsg)) -and -not (Test-KitUserCancel (New-Object System.InvalidOperationException 'file not found')))
    $script:Calls = @()
    $KitInstallRunner = { param($Exe, $Arguments, $Elevate, $Rung) $script:Calls += $Rung; if ($Rung -eq 'A') { return 1223 }; return 0 }
    $ir = Invoke-KitInstaller 'fx-uac2' @{ kind = 'nsis' } (Join-Path $Dl 'n2.exe') @{}
    Check 'exit code 1223 (cancelled) on A -> needs-manual, C not run' (($ir['status'] -eq 'needs-manual') -and (($script:Calls -join ',') -eq 'A')) ($script:Calls -join ',')
    $KitInstallRunner = $null
    Remove-Item Function:\Invoke-KitInstallHook

    # ---- 13b. review fixes: MSI signer check, next step without a page
    $msiF = Join-Path $Dl 'fake.msi'
    [IO.File]::WriteAllBytes($msiF, ([byte[]](0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1) + (New-Object byte[] 600)))
    $bad = Test-KitFile $msiF @{ signer = 'Vendor Ltd' } $msiF
    Check 'signer check covers .msi (OLE) files, not only MZ' ($bad -and ($bad['reason'] -match 'Authenticode') -and $bad['content']) ($(if ($bad) { $bad['reason'] } else { 'no complaint' }))
    Remove-Item $msiF -Force
    $ns = Get-KitNextStep 'needs-manual' @{ id = 'x' } '' ''
    Check 'next step without a catalogue page has no empty "()"' (($ns['hu'] -notmatch '\(\)') -and ($ns['en'] -notmatch '\(\)')) ($ns['hu'] + ' / ' + $ns['en'])
    Check 'Get-KitToolsRel: outside tools\ the path is kept whole (no Substring throw)' ((Get-KitToolsRel 'C:\x') -eq 'C:\x')

    # ---- 14. results.json
    $pkg = @{ id = 'fx-dead'; name = 'Dead'; page = 'https://x.invalid/dead' }
    $prD = Get-KitPackagePart 'fx-dead' $bD (Get-Part1 $bD) $Dl @{ mirrors = $NoMir }
    $it = New-KitResultItem $pkg $bD 'needs-manual' @($prD) $null '' ''
    Check 'result item: status, attempts, page, inbox pattern, next step HU + EN' (($it['status'] -eq 'needs-manual') -and (@($it['attempts']).Count -ge 4) -and ($it['inbox'][0] -eq '^dead\.zip$') -and
        ($it['next']['hu'] -match 'tools\\_inbox') -and ($it['next']['en'] -match 'Download it by hand') -and ($it['next']['hu'] -match 'x\.invalid/dead'))
    $res = New-KitResults; $res['items']['fx-dead'] = $it
    $rp = Join-Path $KitT 'state\results.json'
    Write-KitResults $res $rp
    $back = Read-KitResults $rp
    Check 'results.json round-trips {format: vrg-kit-results, version: 1}' (($back['format'] -eq 'vrg-kit-results') -and ("$($back['version'])" -eq '1') -and ($back['items']['fx-dead']['status'] -eq 'needs-manual'))
    Write-Utf8 $rp '{"format":"something-else","version":1,"items":{}}'
    $threw = $false; try { [void](Read-KitResults $rp) } catch { $threw = $true }
    Check 'Read-KitResults refuses an unknown format' $threw
    Write-Utf8 $rp '{"format":"vrg-kit-results","version":2,"items":{}}'
    $threw = $false; try { [void](Read-KitResults $rp) } catch { $threw = $true }
    Check 'Read-KitResults refuses an unknown version' $threw
    Remove-Item $rp -Force

    # ================================================================ Setup end to end (own process, fixture catalogue)
    $KitE = New-TempKit 'setup'; $Kits += $KitE
    New-Item -ItemType Directory -Path (Join-Path $KitE 'core\bin') -Force | Out-Null
    Write-Utf8 (Join-Path $KitE 'core\bin\7za.exe') 'placeholder so Setup skips the 7-Zip download'
    New-Item -ItemType Directory -Path (Join-Path $KitE 'tools\_inbox') -Force | Out-Null
    New-Item -ItemType Directory -Path (Join-Path $KitE 'launcher\data') -Force | Out-Null
    Copy-Item (Join-Path $WwwDir 'tool.exe') (Join-Path $KitE 'tools\_inbox\inb.exe')
    $shaInb = Get-KitHash (Join-Path $KitE 'tools\_inbox\inb.exe')
    function New-PkgJson([string]$Id, [string]$Sha, [string]$Src, [string]$Inbox) {
        $s = 'null'; if ($Sha) { $s = '"' + $Sha + '"' }
        return ('{"id":"' + $Id + '","cat":"diag","tier":2,"name":"Fixture ' + $Id + '","sizeMB":1,"page":"https://x.invalid/' + $Id + '","source":{"type":"url","url":"https://x.invalid/a.exe"},' +
                '"format":"exe","win7":"ok","desc":{"hu":"teszt","en":"test"},"apps":[],"builds":[{"id":"main","version":"1.0","arch":"any","minOs":"6.1.7601","maxOs":null,"kind":"exe","sha256":' + $s + ',' +
                '"sources":[' + $Src + ',{"rung":"D","type":"inbox","inbox":"' + $Inbox + '"}],"install":{"mode":"portable","args":null,"elevate":false,"successCodes":[0]}}]}')
    }
    $pkgs = @(
        (New-PkgJson 'fx-ladder' $shaTool ('{"rung":"A","type":"url","url":"' + $Base + '/404/tool.exe"},{"rung":"B","type":"url","url":"' + $Base + '/f/bad/tool.exe"},{"rung":"C","type":"url","url":"' + $Base + '/f/tool.exe"}') '^tool\\.exe$'),
        (New-PkgJson 'fx-dead' $null ('{"rung":"A","type":"url","url":"' + $Base + '/404/dead.exe"},{"rung":"B","type":"url","url":"' + $Base + '/500/dead.exe"},{"rung":"C","type":"url","url":"' + $Base + '/html/dead.exe"}') '^dead\\.exe$'),
        (New-PkgJson 'fx-inbox' $shaInb ('{"rung":"A","type":"url","url":"' + $Base + '/404/inb.exe"}') '^inb\\.exe$')
    )
    Write-Utf8 (Join-Path $KitE 'core\catalog.json') ('{"format":"vrg-kit-catalog","version":2,"release":"2.0.0-sk2","categories":[{"id":"diag","icon":"pulse","hu":"Diagnosztika","en":"Diagnostics"}],"core":{},"packages":[' + ($pkgs -join ',') + ']}')
    $env:VRG_KIT_RETRY_DELAYS = '0,0,0'; $env:VRG_KIT_CURL_RETRY = '0'; $env:VRG_KIT_NOBITS = '1'
    $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    $so = (& $PsExe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File (Join-Path $KitE 'core\setup.ps1') -NoGui -NoLaunch -Ids 'fx-ladder,fx-dead,fx-inbox' -Target modern 2>&1 | Out-String)
    $code = $LASTEXITCODE
    $ErrorActionPreference = $old
    Check 'Setup run exits 0' ($code -eq 0) ("exit $code`n$so")
    $R = Read-KitResults (Join-Path $KitE 'state\results.json')
    $Ri = $R['items']
    Check 'results.json: fx-ladder ok(C, url, http)' (($Ri['fx-ladder']['status'] -eq 'ok') -and ($Ri['fx-ladder']['rung'] -eq 'C') -and ($Ri['fx-ladder']['transport'] -eq 'http') -and ($Ri['fx-ladder']['source'] -match '^url ')) (ConvertTo-KitJson $Ri['fx-ladder'])
    Check 'results.json: fx-ladder keeps both failures (A 404, B SHA-256)' ((Find-Att $Ri['fx-ladder']['attempts'] 'A' 'HTTP 404') -and (Find-Att $Ri['fx-ladder']['attempts'] 'B' 'SHA-256'))
    Check 'results.json: fx-dead needs-manual with page + next step' (($Ri['fx-dead']['status'] -eq 'needs-manual') -and ($Ri['fx-dead']['page'] -eq 'https://x.invalid/fx-dead') -and ($Ri['fx-dead']['next']['en'] -match 'tools\\_inbox'))
    Check 'results.json: fx-inbox ok(inbox D, local)' (($Ri['fx-inbox']['status'] -eq 'ok') -and ($Ri['fx-inbox']['rung'] -eq 'D') -and ($Ri['fx-inbox']['transport'] -eq 'local'))
    $Pg = Read-KitJson (Join-Path $KitE 'state\progress.json') @{}
    Check 'progress.json items carry the result (ok / manual + needs-manual)' (($Pg['items']['fx-ladder']['status'] -eq 'ok') -and ($Pg['items']['fx-ladder']['rung'] -eq 'C') -and
        ($Pg['items']['fx-dead']['status'] -eq 'manual') -and ($Pg['items']['fx-dead']['result'] -eq 'needs-manual') -and ($Pg['items']['fx-dead']['msg'] -match 'HTTP 404'))
    Check 'packages placed: tools\fx-ladder\tool.exe (good bytes), tools\fx-inbox\inb.exe' (((Get-KitHash (Join-Path $KitE 'tools\fx-ladder\tool.exe')) -eq $shaTool) -and (Test-Path (Join-Path $KitE 'tools\fx-inbox\inb.exe')))
    $In = Read-KitJson (Join-Path $KitE 'state\installed.json') @{}
    Check 'installed.json: fx-ladder + fx-inbox, not fx-dead' ($In.ContainsKey('fx-ladder') -and $In.ContainsKey('fx-inbox') -and -not $In.ContainsKey('fx-dead'))
    Check 'end screen: each failure with reasons and the next step (HU, then EN)' (($so -match 'fx-dead') -and ($so -match 'A url http://127\.0\.0\.1:\d+/404/dead\.exe \[http\]: try 1: HTTP 404') -and ($so -match 'Teend') -and ($so -match 'Next:   Download it by hand')) $so
    $cjs = [IO.File]::ReadAllText((Join-Path $KitE 'launcher\data\catalog.js'))
    Check 'catalog.js carries window.KIT_RESULTS for the offline dashboard' ($cjs -match 'window\.KIT_RESULTS = \{')
    Write-Utf8 (Join-Path $KitE 'state\results.json') '{"format":"not-ours","version":7}'
    $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    $so = (& $PsExe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File (Join-Path $KitE 'core\setup.ps1') -NoGui -NoLaunch -Update -Ids 'fx-inbox' -Target modern 2>&1 | Out-String)
    $ErrorActionPreference = $old
    $kept = @(Get-ChildItem -LiteralPath (Join-Path $KitE 'state') -Filter 'results.json.unknown-*')
    $R2 = Read-KitResults (Join-Path $KitE 'state\results.json')
    Check 'an unknown results.json is kept aside, never overwritten; a fresh one is written' (($kept.Count -eq 1) -and ($R2['items']['fx-inbox']['status'] -eq 'ok')) $so
    $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    $so = (& $PsExe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File (Join-Path $KitE 'core\setup.ps1') -NoGui -NoLaunch -Ids 'fx-ladder' -Target modern -DryRun 2>&1 | Out-String)
    $ErrorActionPreference = $old
    $appJs = [IO.File]::ReadAllText((Join-Path $SrcCore '..\launcher\app.js'))
    $srvPs = [IO.File]::ReadAllText((Join-Path $SrcCore 'server.ps1'))
    Check 'dashboard: /api/state carries results, the Setup page lists failures (vrg-kit-results v1 only)' (($srvPs -match 'results = \(Get-KitResultsState\)') -and
        ($appJs -match "r\.format === 'vrg-kit-results' && r\.version === 1") -and ($appJs -match 'h \+= fails\.html') -and ($appJs -match 'window\.KIT_RESULTS'))
    Check 'DryRun shows the cache folder and the ladder order' (($so -match 'cache: _cache\\fx-ladder\\1\.0') -and ($so -match 'cache -> the rungs in letter order -> inbox last')) $so
} catch {
    Check 'test run without an exception' $false ($_.Exception.Message + ' @ ' + $_.InvocationInfo.PositionMessage)
} finally {
    foreach ($k in $envKeys) { Remove-Item ('Env:' + $k) -ErrorAction SilentlyContinue }
}

# ---- the PS 2.0 subset against the same server, when this PC has PowerShell 2.0
try {
    if ($Srv -and $PSVersionTable.PSVersion.Major -gt 2) {
        $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
        $v = (& $PsExe -Version 2 -NoProfile -NonInteractive -Command '$PSVersionTable.PSVersion.Major' 2>$null | Out-String).Trim()
        if ($LASTEXITCODE -eq 0 -and $v -eq '2') {
            # A broken powershell.exe.config (seen: an 'uri' section CLR 2 does not know) stops System.Net under PS 2.0;
            # then only the offline checks run there.
            $probeCmd = 'try { $r = [Net.WebRequest]::Create(''' + $Base + '/f/text.txt'').GetResponse(); $r.Close(); "ok" } catch { "no" }'
            $enc = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($probeCmd))
            $probe = (& $PsExe -Version 2 -NoProfile -NonInteractive -EncodedCommand $enc 2>$null | Out-String).Trim()
            $extra = @(); if ($probe -ne 'ok') { $extra = @('-NoNet') }
            $lines = @(& $PsExe -Version 2 -NoProfile -NonInteractive -ExecutionPolicy Bypass -File $MyInvocation.MyCommand.Path -Inner -Port $Port -Www $WwwDir @extra 2>&1)
            $code = $LASTEXITCODE
            foreach ($l in $lines) { Write-Host ([string]$l) }
            Check 'PowerShell 2.0 run of the download / ladder / install checks' ($code -eq 0) ("exit " + $code)
        } else { Write-Host 'SKIP PowerShell 2.0 checks (powershell -Version 2 not available)' }
        $ErrorActionPreference = $old
    }
} finally {
    if ($Srv) {
        try { (New-Object System.Net.WebClient).DownloadString('http://127.0.0.1:' + $Port + '/stop') | Out-Null } catch { }
        Start-Sleep -Milliseconds 200
        try { if (-not $Srv.HasExited) { Stop-Process -Id $Srv.Id -Force -ErrorAction SilentlyContinue } } catch { }
    }
    foreach ($k in $Kits) { if ($k -and ($k -like (Join-Path $env:TEMP 'VRG-kittest-*'))) { Remove-Item -LiteralPath $k -Recurse -Force -ErrorAction SilentlyContinue } }
}

Write-Host ($Tag + 'SK-2: ' + $script:Pass + ' passed, ' + $script:Fail + ' failed')
if ($script:Fail -gt 0) { exit 1 }
exit 0
