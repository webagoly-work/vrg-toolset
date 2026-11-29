# TP theme storage in server.ps1: GET/POST /api/theme (state\tp-theme.json, {format:'vrg-tp-theme', version:1}),
# clamping to the UI-BRIEF 3.1 ranges, format/version refusal, newer stored file kept read-only, token, 64 KB limit,
# the theme in Get-State, and the '/' home-page routing by User-Agent (core.html vs the classic index.html).
#   powershell -NoProfile -ExecutionPolicy Bypass -File ServiceKit\core\test\test-tp-theme.ps1
# server.ps1 is dot-sourced from a throwaway kit under %TEMP%\VRG-kittest-tp-* (dot-sourced it defines its functions
# and does not serve); requests go through Handle-Request over a loopback socket pair in this one process.
# Nothing touches the real state\ folder; no registry writes, no network beyond 127.0.0.1.
param([switch]$Inner)

$ErrorActionPreference = 'Stop'
$TpTestDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$TpSrcCore = Split-Path -Parent $TpTestDir
$TpSelf = $MyInvocation.MyCommand.Path
$TpPsExe = [System.Diagnostics.Process]::GetCurrentProcess().MainModule.FileName
$script:Pass = 0; $script:Fail = 0
$Tag = ''; if ($Inner) { $Tag = '[PS' + $PSVersionTable.PSVersion.Major + '] ' }

function Check([string]$Name, $Ok, [string]$Info = '') {
    if ($Ok) { Write-Host ($Tag + 'PASS ' + $Name); $script:Pass++ }
    else { Write-Host ($Tag + 'FAIL ' + $Name + '  ' + $Info); $script:Fail++ }
}
function Write-Utf8([string]$Path, [string]$Text) { [IO.File]::WriteAllText($Path, $Text, (New-Object Text.UTF8Encoding($false))) }

# One request through the real Handle-Request: client socket -> accepted socket -> handler -> response read back.
function Invoke-Raw([string]$Method, [string]$Path, [string]$Body = '', $Headers = @{}) {
    $c = New-Object System.Net.Sockets.TcpClient
    $c.SendBufferSize = 1048576; $c.ReceiveBufferSize = 1048576
    $c.Connect([System.Net.IPAddress]::Loopback, $TpPort)
    $sc = $script:TpListener.AcceptTcpClient()
    try {
        $sc.ReceiveBufferSize = 1048576; $sc.SendBufferSize = 1048576
        $bb = [Text.Encoding]::UTF8.GetBytes($Body)
        $h = $Method + ' ' + $Path + " HTTP/1.1`r`nHost: 127.0.0.1:" + $TpPort + "`r`nContent-Length: " + $bb.Length + "`r`n"
        foreach ($k in @($Headers.Keys)) { $h += $k + ': ' + $Headers[$k] + "`r`n" }
        $h += "`r`n"
        $hb = [Text.Encoding]::ASCII.GetBytes($h)
        $cs = $c.GetStream()
        $cs.Write($hb, 0, $hb.Length); if ($bb.Length -gt 0) { $cs.Write($bb, 0, $bb.Length) }; $cs.Flush()
        Handle-Request $sc
    } finally { $sc.Close() }
    $ms = New-Object IO.MemoryStream
    $buf = New-Object byte[] 65536
    $c.ReceiveTimeout = 5000
    while ($true) { $n = $cs.Read($buf, 0, $buf.Length); if ($n -le 0) { break }; $ms.Write($buf, 0, $n) }
    $c.Close()
    $txt = [Text.Encoding]::UTF8.GetString($ms.ToArray())
    $i = $txt.IndexOf("`r`n`r`n")
    $code = 0; $m = [regex]::Match($txt, '^HTTP/1\.1 (\d+)'); if ($m.Success) { $code = [int]$m.Groups[1].Value }
    $bodyOut = ''; if ($i -ge 0) { $bodyOut = $txt.Substring($i + 4) }
    $json = $null; if ($bodyOut.StartsWith('{')) { try { $json = ConvertFrom-KitJson $bodyOut } catch { } }
    return @{ code = $code; text = $bodyOut; json = $json }
}
function Post-Theme([string]$Body, [string]$Tok) {
    $hd = @{ 'Content-Type' = 'application/json' }; if ($Tok) { $hd['x-kit-token'] = $Tok }
    return (Invoke-Raw 'POST' '/api/theme' $Body $hd)
}
function Get-ThemeBody([string]$Inner) { return ('{"theme":{"format":"vrg-tp-theme","version":1' + $Inner + '}}') }
function Get-FileHash8([string]$P) { if (-not (Test-Path -LiteralPath $P)) { return '' }; return [Convert]::ToBase64String([IO.File]::ReadAllBytes($P)) }

$TpKit = Join-Path $env:TEMP ('VRG-kittest-tp-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
$script:TpListener = $null
try {
    # ---------------------------------------------------------------- static checks (main run only)
    $srvPath = Join-Path $TpSrcCore 'server.ps1'
    if (-not $Inner) {
        $sb = [IO.File]::ReadAllBytes($srvPath)
        Check 'server.ps1 is UTF-8 with BOM' (($sb[0] -eq 0xEF) -and ($sb[1] -eq 0xBB) -and ($sb[2] -eq 0xBF))
        $srvTxt = [IO.File]::ReadAllText($srvPath, [Text.Encoding]::UTF8)
        $errs = $null; [void][System.Management.Automation.PSParser]::Tokenize($srvTxt, [ref]$errs)
        Check 'server.ps1 parses' (@($errs).Count -eq 0) ((@($errs) | ForEach-Object { $_.Message }) -join '; ')
        $code = [regex]::Replace([regex]::Replace($srvTxt, '(?s)<#.*?#>', ''), '(?m)#.*$', '')
        Check 'server.ps1: no ConvertFrom-Json / ConvertTo-Json / [ordered] / [NullString] (PS 2.0)' (-not ($code -match 'ConvertFrom-Json|ConvertTo-Json|\[ordered\]|\[NullString\]'))
        Check 'server.ps1: /api/theme routes + theme in Get-State' (($srvTxt -match "'/api/theme'") -and ($srvTxt -match "theme = \(\(Read-TpTheme\)\['theme'\]\)"))
    }

    # ---------------------------------------------------------------- throwaway kit + dot-sourced server
    New-Item -ItemType Directory -Path (Join-Path $TpKit 'core') -Force | Out-Null
    New-Item -ItemType Directory -Path (Join-Path $TpKit 'launcher') -Force | Out-Null
    foreach ($f in @(Get-ChildItem -LiteralPath $TpSrcCore | Where-Object { -not $_.PSIsContainer })) { Copy-Item -LiteralPath $f.FullName (Join-Path $TpKit 'core') }
    Write-Utf8 (Join-Path $TpKit 'launcher\index.html') '<!DOCTYPE html><title>CLASSIC</title><meta name="kit-token" content="__KIT_TOKEN__"><i>__KIT_MODE__</i>'
    $corePage = Join-Path $TpKit 'launcher\core.html'
    Write-Utf8 $corePage '<!DOCTYPE html><title>CORE</title><meta name="kit-token" content="__KIT_TOKEN__"><i>__KIT_MODE__</i>'
    . (Join-Path $TpKit 'core\server.ps1') -Port 1 -NoBrowser
    $ErrorActionPreference = 'Stop'
    # Pure functions first (no JSON parser, no socket): these also run where PS 2.0's .NET config is broken.
    Check 'ConvertTo-TpNumber clamps and rounds like JS Math.round (2.5 -> 3, 400 -> 360, -1 -> 0)' (((ConvertTo-TpNumber 2.5 0 8 'g') -eq 3) -and ((ConvertTo-TpNumber 400 0 360 'h') -eq 360) -and ((ConvertTo-TpNumber (-1) 0 100 's') -eq 0) -and ((ConvertTo-TpNumber ([decimal]55.4) 0 100 's') -eq 55))
    $why = ''; try { [void](ConvertTo-TpNumber '5' 0 10 'x.y') } catch { $why = $_.Exception.Message }
    Check 'ConvertTo-TpNumber refuses a string (bad-field:x.y)' ($why -eq 'bad-field:x.y') $why
    $col = ConvertTo-TpColour @{ h = 999; s = 50; keep = 'k' } @{ h = 0; s = 0; l = 92 } 'base'
    Check 'ConvertTo-TpColour: clamp, default for a missing part, unknown sub-field kept' (($col['h'] -eq 360) -and ($col['s'] -eq 50) -and ($col['l'] -eq 92) -and ($col['keep'] -eq 'k'))
    Check 'ConvertTo-TpChoice: default when missing, value when allowed' (((ConvertTo-TpChoice $null @('dark', 'light', 'auto') 'dark' 'theme') -eq 'dark') -and ((ConvertTo-TpChoice 'auto' @('dark', 'light', 'auto') 'dark' 'theme') -eq 'auto'))
    $d0 = Get-TpThemeDefault
    Check 'first-run default = Szurkearnyalat (szurke 0/0/92, 0/0/70, 100), dark, 24, glow 3, full, compact' (($d0['preset'] -eq 'szurke') -and ($d0['base']['l'] -eq 92) -and ($d0['secondary']['l'] -eq 70) -and ($d0['intensity'] -eq 100) -and ($d0['theme'] -eq 'dark') -and ($d0['line']['opacity'] -eq 24) -and ($d0['glow'] -eq 3) -and ($d0['motion'] -eq 'full') -and ($d0['density'] -eq 'compact'))
    Check 'Get-KitHomePage: modern -> core.html, IE -> index.html, /classic -> index.html' (((Split-Path -Leaf (Get-KitHomePage '/' 'Chrome/120')) -eq 'core.html') -and ((Split-Path -Leaf (Get-KitHomePage '/' 'Trident/7.0')) -eq 'index.html') -and ((Split-Path -Leaf (Get-KitHomePage '/classic' 'Chrome/120')) -eq 'index.html'))
    $wf = Join-Path $TpKit 'w.json'
    Write-TpThemeFile $wf 'one'; Write-TpThemeFile $wf 'two'
    Check 'Write-TpThemeFile: create, then replace in place; no temp file left' (([IO.File]::ReadAllText($wf) -eq 'two') -and (@(Get-ChildItem -LiteralPath $TpKit | Where-Object { $_.Name -like 'w.json.*.tmp' }).Count -eq 0))
    try { $script:TpListener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, 0) }
    catch { if ($_.Exception.Message -match 'Configuration system') { throw ('NOJSON sockets + JSON: ' + $_.Exception.Message) }; throw }
    $script:TpListener.Start()
    $TpPort = ([System.Net.IPEndPoint]$script:TpListener.LocalEndpoint).Port
    $Port = $TpPort
    Check 'dot-sourced server.ps1 returns before the main loop (no server.json written)' (-not (Test-Path (Join-Path $StateDir 'server.json')))
    Check 'the state folder is the throwaway kit''s' ($StateDir -like (Join-Path $env:TEMP 'VRG-kittest-tp-*'))
    $jsOk = $true; try { [void](ConvertFrom-KitJson '{"a":1}') } catch { $jsOk = $false; $jsWhy = $_.Exception.Message }
    if (-not $jsOk) { throw ('NOJSON ' + $jsWhy) }
    $ThemeFile = Join-Path $StateDir 'tp-theme.json'

    # ---------------------------------------------------------------- GET with no file
    $r = Invoke-Raw 'GET' '/api/theme'
    Check 'GET /api/theme without a file: ok, theme null, readOnly false (no token needed)' (($r['code'] -eq 200) -and $r['json']['ok'] -and ($null -eq $r['json']['theme']) -and ($r['json']['readOnly'] -eq $false)) $r['text']

    # ---------------------------------------------------------------- token
    $valid = Get-ThemeBody ',"preset":"szurke","name":null,"theme":"dark","base":{"h":0,"s":0,"l":92},"secondary":{"h":0,"s":0,"l":70},"intensity":100,"line":{"opacity":24},"glow":3,"motion":"full","density":"compact","custom":[],"ui":{"hex":"flat","bg":"dots"},"extra":7'
    $r = Post-Theme $valid ''
    Check 'POST /api/theme without the token -> 403 bad-token, nothing written' (($r['code'] -eq 403) -and ($r['json']['error'] -eq 'bad-token') -and -not (Test-Path $ThemeFile)) $r['text']
    $r = Post-Theme $valid 'deadbeef'
    Check 'POST /api/theme with a wrong token -> 403' (($r['code'] -eq 403) -and -not (Test-Path $ThemeFile)) $r['text']

    # ---------------------------------------------------------------- valid save + read-back
    $logBefore = ''; if (Test-Path $script:LogFile) { $logBefore = [IO.File]::ReadAllText($script:LogFile) }
    $r = Post-Theme $valid $Token
    $t = $r['json']['theme']
    Check 'valid save -> ok:true + the normalized theme' ($r['json']['ok'] -and ($t['format'] -eq 'vrg-tp-theme') -and ($t['version'] -eq 1) -and ($t['preset'] -eq 'szurke') -and ($t['base']['l'] -eq 92)) $r['text']
    $fb = [IO.File]::ReadAllBytes($ThemeFile)
    Check 'state\tp-theme.json written as UTF-8 without BOM, no temp file left' (($fb[0] -eq [byte][char]'{') -and (@(Get-ChildItem -LiteralPath $StateDir | Where-Object { $_.Name -like 'tp-theme.json.*.tmp' }).Count -eq 0))
    $disk = ConvertFrom-KitJson (Read-KitText $ThemeFile)
    Check 'the file opens with format vrg-tp-theme, version 1' (($disk['format'] -eq 'vrg-tp-theme') -and ($disk['version'] -eq 1))
    Check 'unknown fields are kept (ui.hex, ui.bg, extra)' (($disk['ui']['hex'] -eq 'flat') -and ($disk['ui']['bg'] -eq 'dots') -and ($disk['extra'] -eq 7))
    $g = Invoke-Raw 'GET' '/api/theme'
    $gt = $g['json']['theme']
    Check 'GET /api/theme reads it back (same values, readOnly false)' ($g['json']['ok'] -and ($g['json']['readOnly'] -eq $false) -and ($gt['secondary']['l'] -eq 70) -and ($gt['line']['opacity'] -eq 24) -and ($gt['glow'] -eq 3) -and ($gt['density'] -eq 'compact') -and ($gt['theme'] -eq 'dark') -and (@($gt['custom']).Count -eq 0)) $g['text']
    $logAfter = [IO.File]::ReadAllText($script:LogFile)
    $added = $logAfter.Substring($logBefore.Length)
    Check 'one log line per save (THEME saved ...), the body is not logged' ((@([regex]::Matches($added, 'THEME saved')).Count -eq 1) -and -not ($added -match 'ACTION /api/theme')) $added
    $st = Read-TpTheme
    Check 'Read-TpTheme (what Get-State puts in .theme) returns the stored theme' ($st['theme']['preset'] -eq 'szurke')

    # ---------------------------------------------------------------- missing fields -> defaults
    $r = Post-Theme (Get-ThemeBody '') $Token
    $t = $r['json']['theme']
    Check 'a bare {format,version} is filled with the first-run defaults (szurke, dark, 24, glow 3, full, compact)' ($r['json']['ok'] -and ($t['preset'] -eq 'szurke') -and ($t['theme'] -eq 'dark') -and ($t['base']['l'] -eq 92) -and ($t['secondary']['l'] -eq 70) -and ($t['intensity'] -eq 100) -and ($t['line']['opacity'] -eq 24) -and ($t['glow'] -eq 3) -and ($t['motion'] -eq 'full') -and ($t['density'] -eq 'compact')) $r['text']

    # ---------------------------------------------------------------- clamping
    $r = Post-Theme (Get-ThemeBody ',"preset":"sajat","theme":"light","base":{"h":400,"s":-5,"l":101,"x":1},"secondary":{"h":-1,"s":55.4,"l":72.5},"intensity":200,"line":{"opacity":2},"glow":8.6,"motion":"reduced","density":"comfortable"') $Token
    $t = $r['json']['theme']
    Check 'clamped: base h 400->360, s -5->0, l 101->100, unknown base.x kept' ($r['json']['ok'] -and ($t['base']['h'] -eq 360) -and ($t['base']['s'] -eq 0) -and ($t['base']['l'] -eq 100) -and ($t['base']['x'] -eq 1)) $r['text']
    Check 'clamped: secondary h -1->0, s 55.4->55, l 72.5->73 (JS Math.round)' (($t['secondary']['h'] -eq 0) -and ($t['secondary']['s'] -eq 55) -and ($t['secondary']['l'] -eq 73)) $r['text']
    Check 'clamped: intensity 200->150, line.opacity 2->6, glow 8.6->8; light / reduced / comfortable kept' (($t['intensity'] -eq 150) -and ($t['line']['opacity'] -eq 6) -and ($t['glow'] -eq 8) -and ($t['theme'] -eq 'light') -and ($t['motion'] -eq 'reduced') -and ($t['density'] -eq 'comfortable')) $r['text']
    $r = Post-Theme (Get-ThemeBody ',"intensity":-3,"line":{"opacity":90},"glow":-1,"theme":"auto"') $Token
    $t = $r['json']['theme']
    Check 'clamped: intensity -3->0, line.opacity 90->50, glow -1->0; theme auto accepted' ($r['json']['ok'] -and ($t['intensity'] -eq 0) -and ($t['line']['opacity'] -eq 50) -and ($t['glow'] -eq 0) -and ($t['theme'] -eq 'auto')) $r['text']
    $r = Post-Theme (Get-ThemeBody ',"name":"  Saját kék  "') $Token
    Check 'name trimmed, accents survive the round trip' ($r['json']['ok'] -and ($r['json']['theme']['name'] -eq ('Saj' + [char]0x00E1 + 't k' + [char]0x00E9 + 'k'))) $r['text']

    # ---------------------------------------------------------------- refusals (the stored file must not change)
    $keep = Get-FileHash8 $ThemeFile
    $cases = @(
        @('{"theme":{"format":"vrg-other","version":1}}', 'bad-format', ''),
        @('{"theme":{"version":1}}', 'bad-format', ''),
        @('{"theme":{"format":"vrg-tp-theme"}}', 'bad-version', ''),
        @('{"theme":{"format":"vrg-tp-theme","version":0}}', 'bad-version', ''),
        @('{"theme":{"format":"vrg-tp-theme","version":2}}', 'newer-version', ''),
        @('{"nothing":1}', 'no-theme', ''),
        @((Get-ThemeBody ',"theme":"blue"'), 'bad-field', 'theme'),
        @((Get-ThemeBody ',"motion":"slow"'), 'bad-field', 'motion'),
        @((Get-ThemeBody ',"density":1'), 'bad-field', 'density'),
        @((Get-ThemeBody ',"preset":"has space"'), 'bad-field', 'preset'),
        @((Get-ThemeBody ',"preset":"x123456789012345678901234567890123"'), 'bad-field', 'preset'),
        @((Get-ThemeBody ',"base":{"h":"220"}'), 'bad-field', 'base.h'),
        @((Get-ThemeBody ',"base":5'), 'bad-field', 'base'),
        @((Get-ThemeBody ',"line":{"opacity":true}'), 'bad-field', 'line.opacity'),
        @((Get-ThemeBody ',"custom":{"a":1}'), 'bad-field', 'custom'),
        @((Get-ThemeBody ',"custom":[1]'), 'bad-field', 'custom'),
        @((Get-ThemeBody ',"name":5'), 'bad-field', 'name')
    )
    foreach ($cs0 in $cases) {
        $r = Post-Theme $cs0[0] $Token
        $okc = ($r['json']['ok'] -eq $false) -and ($r['json']['error'] -eq $cs0[1])
        if ($cs0[2]) { $okc = $okc -and ($r['json']['field'] -eq $cs0[2]) }
        Check ('refused -> ' + $cs0[1] + $(if ($cs0[2]) { ' (' + $cs0[2] + ')' } else { '' }) + ': ' + $cs0[0].Substring(0, [Math]::Min(60, $cs0[0].Length))) ($okc -and ((Get-FileHash8 $ThemeFile) -eq $keep)) $r['text']
    }
    $r = Post-Theme (Get-ThemeBody ',"custom":[{"name":"Sajat 1","base":{"h":200,"s":40,"l":60},"intensity":90}]') $Token
    Check 'custom with exactly 1 entry is accepted and kept as a list' ($r['json']['ok'] -and (@($r['json']['theme']['custom']).Count -eq 1) -and ($r['json']['theme']['custom'][0]['name'] -eq 'Sajat 1')) $r['text']
    $g = Invoke-Raw 'GET' '/api/theme'
    Check 'stored custom with 1 entry reads back (no bad-field:custom)' ($g['json']['ok'] -and ($null -eq $g['json']['error']) -and (@($g['json']['theme']['custom']).Count -eq 1)) $g['text']
    $keep = Get-FileHash8 $ThemeFile
    $c32 = (@(1..32) | ForEach-Object { '{"name":"c' + $_ + '","base":{"h":' + $_ + '}}' }) -join ','
    $r = Post-Theme (Get-ThemeBody (',"custom":[' + $c32 + ']')) $Token
    Check 'custom with 32 entries is accepted, entries kept' ($r['json']['ok'] -and (@($r['json']['theme']['custom']).Count -eq 32) -and ($r['json']['theme']['custom'][31]['name'] -eq 'c32')) $r['text'].Substring(0, [Math]::Min(200, $r['text'].Length))
    $keep = Get-FileHash8 $ThemeFile
    $r = Post-Theme (Get-ThemeBody (',"custom":[' + $c32 + ',{"name":"c33"}]')) $Token
    Check 'custom with 33 entries -> too-many-custom, file unchanged' (($r['json']['error'] -eq 'too-many-custom') -and ((Get-FileHash8 $ThemeFile) -eq $keep)) $r['text'].Substring(0, [Math]::Min(200, $r['text'].Length))

    # ---------------------------------------------------------------- size limit
    $pad = New-Object string ([char]'a'), 66000
    $r = Post-Theme (Get-ThemeBody (',"note":"' + $pad + '"')) $Token
    Check 'a body over 64 KB -> too-large, file unchanged' (($r['code'] -eq 200) -and ($r['json']['ok'] -eq $false) -and ($r['json']['error'] -eq 'too-large') -and ((Get-FileHash8 $ThemeFile) -eq $keep)) $r['text']
    $big = @{ format = 'vrg-tp-theme'; version = 1; note = (New-Object string ([char]'b'), 65600) }
    $why = ''; try { [void](ConvertTo-TpTheme $big) } catch { $why = $_.Exception.Message }
    Check 'ConvertTo-TpTheme refuses a normalized theme over 64 KB (too-large)' ($why -eq 'too-large') $why
    $pad2 = New-Object string ([char]'c'), 60000
    $r = Post-Theme (Get-ThemeBody (',"note":"' + $pad2 + '"')) $Token
    Check 'a 60 KB theme still saves' ($r['json']['ok'] -eq $true) $r['text'].Substring(0, [Math]::Min(200, $r['text'].Length))

    # ---------------------------------------------------------------- stored newer version / foreign format: read-only
    $newer = '{"format":"vrg-tp-theme","version":2,"preset":"future","whatever":{"x":1}}'
    Write-Utf8 $ThemeFile $newer
    $keep = Get-FileHash8 $ThemeFile
    $g = Invoke-Raw 'GET' '/api/theme'
    Check 'stored version 2: GET -> theme null (never half-read), readOnly true, error newer-version' ($g['json']['ok'] -and ($null -eq $g['json']['theme']) -and ($g['json']['readOnly'] -eq $true) -and ($g['json']['error'] -eq 'newer-version')) $g['text']
    $r = Post-Theme $valid $Token
    Check 'stored version 2: POST -> ok:false newer-version, the file is not overwritten' (($r['json']['ok'] -eq $false) -and ($r['json']['error'] -eq 'newer-version') -and ((Get-FileHash8 $ThemeFile) -eq $keep)) $r['text']
    Check 'stored version 2: Get-State theme (Read-TpTheme) is null' ($null -eq (Read-TpTheme)['theme'])
    Write-Utf8 $ThemeFile '{"format":"someone-else","version":1}'
    $keep = Get-FileHash8 $ThemeFile
    $g = Invoke-Raw 'GET' '/api/theme'
    $r = Post-Theme $valid $Token
    Check 'stored foreign format: readOnly, POST refused (bad-format), file unchanged' (($g['json']['readOnly'] -eq $true) -and ($r['json']['ok'] -eq $false) -and ($r['json']['error'] -eq 'bad-format') -and ((Get-FileHash8 $ThemeFile) -eq $keep)) ($g['text'] + ' | ' + $r['text'])
    Write-Utf8 $ThemeFile '{"format":"vrg-tp-theme","version":1,'
    $g = Invoke-Raw 'GET' '/api/theme'
    $r = Post-Theme $valid $Token
    Check 'stored broken JSON: GET theme null, writable; POST replaces it and keeps tp-theme.json.broken' (($null -eq $g['json']['theme']) -and ($g['json']['readOnly'] -eq $false) -and $r['json']['ok'] -and (Test-Path ($ThemeFile + '.broken')) -and ((ConvertFrom-KitJson (Read-KitText $ThemeFile))['version'] -eq 1)) ($g['text'] + ' | ' + $r['text'])
    Write-Utf8 $ThemeFile '{"format":"vrg-tp-theme","version":1,"theme":"neon","base":{"h":999}}'
    $g = Invoke-Raw 'GET' '/api/theme'
    Check 'stored v1 with a bad enum: theme null + the error, still writable' (($null -eq $g['json']['theme']) -and ($g['json']['readOnly'] -eq $false) -and ($g['json']['error'] -eq 'bad-field:theme')) $g['text']
    if (Test-Path ($ThemeFile + '.broken')) { Remove-Item -LiteralPath ($ThemeFile + '.broken') -Force }
    Write-Utf8 $ThemeFile '{"format":"vrg-tp-theme","version":1,"base":{"h":"200"},"note":"hand-edited"}'
    $g = Invoke-Raw 'GET' '/api/theme'
    $r = Post-Theme $valid $Token
    Check 'stored v1 with a bad field: POST replaces it and keeps the old text in tp-theme.json.broken' (($g['json']['error'] -eq 'bad-field:base.h') -and $r['json']['ok'] -and (Test-Path ($ThemeFile + '.broken')) -and ((Read-KitText ($ThemeFile + '.broken')).Contains('hand-edited'))) ($g['text'] + ' | ' + $r['text'])
    Remove-Item -LiteralPath ($ThemeFile + '.broken') -Force -ErrorAction SilentlyContinue
    Write-Utf8 $ThemeFile '{"format":"vrg-tp-theme","version":"2","note":"string-version"}'
    $r = Post-Theme $valid $Token
    Check 'stored non-numeric version: POST keeps a tp-theme.json.broken copy' ($r['json']['ok'] -and (Test-Path ($ThemeFile + '.broken')) -and ((Read-KitText ($ThemeFile + '.broken')).Contains('string-version'))) $r['text']
    Write-Utf8 $ThemeFile '{"format":"vrg-tp-theme","version":1,"custom":[{"name":"egy"}]}'
    $g = Invoke-Raw 'GET' '/api/theme'
    Check 'stored v1 file with 1 custom entry: read back, no error' (($null -eq $g['json']['error']) -and (@($g['json']['theme']['custom']).Count -eq 1)) $g['text']
    Write-Utf8 $ThemeFile '{"format":"vrg-tp-theme","version":1,"base":{"h":999}}'
    $g = Invoke-Raw 'GET' '/api/theme'
    Check 'stored v1 hand-edited out of range: read back clamped (h 999 -> 360)' ($g['json']['theme']['base']['h'] -eq 360) $g['text']

    # ---------------------------------------------------------------- home page routing
    $uaModern = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36 Edg/120.0'
    $uaIE11 = 'Mozilla/5.0 (Windows NT 6.1; WOW64; Trident/7.0; rv:11.0) like Gecko'
    $uaIE9 = 'Mozilla/5.0 (compatible; MSIE 9.0; Windows NT 6.1; Trident/5.0)'
    $want = 'content="' + $Token + '"><i>server</i>'
    $r = Invoke-Raw 'GET' '/' '' @{ 'User-Agent' = $uaModern }
    Check "'/' + a modern UA -> core.html with __KIT_TOKEN__ / __KIT_MODE__ replaced" (($r['code'] -eq 200) -and ($r['text'] -match 'CORE') -and $r['text'].Contains($want)) $r['text']
    $r = Invoke-Raw 'GET' '/' '' @{ 'User-Agent' = $uaIE11 }
    Check "'/' + IE 11 (Trident) -> the classic index.html" (($r['text'] -match 'CLASSIC') -and $r['text'].Contains($want)) $r['text']
    $r = Invoke-Raw 'GET' '/' '' @{ 'User-Agent' = $uaIE9 }
    Check "'/' + IE 9 (MSIE) -> the classic index.html" ($r['text'] -match 'CLASSIC') $r['text']
    $r = Invoke-Raw 'GET' '/'
    Check "'/' without a User-Agent -> core.html" ($r['text'] -match 'CORE') $r['text']
    $r = Invoke-Raw 'GET' '/index.html' '' @{ 'User-Agent' = $uaModern }
    Check "'/index.html' + a modern UA -> always classic, replaced" (($r['text'] -match 'CLASSIC') -and $r['text'].Contains($want)) $r['text']
    $r = Invoke-Raw 'GET' '/classic' '' @{ 'User-Agent' = $uaModern }
    Check "'/classic' -> classic index.html, replaced" (($r['text'] -match 'CLASSIC') -and $r['text'].Contains($want)) $r['text']
    $r = Invoke-Raw 'GET' '/core.html' '' @{ 'User-Agent' = $uaIE11 }
    Check "'/core.html' -> core.html with replacement (asked for by name, even from IE)" (($r['text'] -match 'CORE') -and $r['text'].Contains($want)) $r['text']
    Remove-Item -LiteralPath $corePage -Force
    $r = Invoke-Raw 'GET' '/' '' @{ 'User-Agent' = $uaModern }
    Check "core.html missing: '/' + a modern UA falls back to index.html" (($r['code'] -eq 200) -and ($r['text'] -match 'CLASSIC') -and $r['text'].Contains($want)) $r['text']
    $r = Invoke-Raw 'GET' '/core.html'
    Check "core.html missing: '/core.html' -> 404" ($r['code'] -eq 404) ([string]$r['code'])

    # ---------------------------------------------------------------- the other routes still answer
    $r = Invoke-Raw 'POST' '/api/docs' '{}' @{ 'x-kit-token' = $Token }
    Check 'another POST route (/api/docs) still works' (($r['code'] -eq 200) -and $r['json']['ok']) $r['text']
    $r = Invoke-Raw 'GET' '/nope.js'
    Check 'an unknown static file is still 404' ($r['code'] -eq 404) ([string]$r['code'])
    $r = Invoke-Raw 'GET' '/api/catalog'
    Check '/api/catalog still served' (($r['code'] -eq 200) -and ($r['json']['format'] -eq 'vrg-kit-catalog')) ([string]$r['code'])
} catch {
    # A broken powershell.exe.config (a section CLR 2 does not know) stops JavaScriptSerializer and the socket classes
    # under PS 2.0 on some PCs (test-sk4 meets the same); that is an environment problem: skipped, not failed.
    if ($Inner -and ($_.Exception.Message -match 'Configuration system failed to initialize')) { Write-Host ($Tag + 'SKIP the rest under PS 2.0 (.NET config: ' + $_.Exception.Message + ')') }
    elseif ($_.Exception.Message -match '^NOJSON ') { Write-Host ($Tag + 'SKIP the socket / JSON checks (' + $_.Exception.Message.Substring(7) + ')') }
    else { Check 'test run without an exception' $false ($_.Exception.Message + ' @ ' + $_.InvocationInfo.PositionMessage) }
} finally {
    if ($script:TpListener) { try { $script:TpListener.Stop() } catch { } }
    if ($TpKit -and ($TpKit -like (Join-Path $env:TEMP 'VRG-kittest-*')) -and (Test-Path -LiteralPath $TpKit)) { Remove-Item -LiteralPath $TpKit -Recurse -Force -ErrorAction SilentlyContinue }
}

# ---- the same checks under PowerShell 2.0, when this PC has it
if (-not $Inner -and $PSVersionTable.PSVersion.Major -gt 2) {
    $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    $v = (& $TpPsExe -Version 2 -NoProfile -NonInteractive -Command '$PSVersionTable.PSVersion.Major' 2>$null | Out-String).Trim()
    if ($LASTEXITCODE -eq 0 -and $v -eq '2') {
        $lines = @(& $TpPsExe -Version 2 -NoProfile -NonInteractive -ExecutionPolicy Bypass -File $TpSelf -Inner 2>&1)
        $code = $LASTEXITCODE
        foreach ($l in $lines) { Write-Host ([string]$l) }
        Check 'PowerShell 2.0 run of the theme / routing checks' ($code -eq 0) ('exit ' + $code)
    } else { Write-Host 'SKIP PowerShell 2.0 checks (powershell -Version 2 not available)' }
    $ErrorActionPreference = $old
}

Write-Host ($Tag + 'TP-THEME: ' + $script:Pass + ' passed, ' + $script:Fail + ' failed')
if ($script:Fail -gt 0) { exit 1 }
exit 0
