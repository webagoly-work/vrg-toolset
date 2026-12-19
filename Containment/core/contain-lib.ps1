# ---------------------------------------------------------------------------
# contain-lib.ps1 - VRG Containment: the functions behind contain.ps1.
#
# Two ways to open a disposable, isolated machine for untrusted things
# (a client's file, a link, an unknown program):
#
#   sandbox  Windows Sandbox on the host. Built into Windows 10/11 Pro,
#            Enterprise and Education; a fresh Windows every time, wiped on
#            close. Config = a .wsb file written per session.
#   stick    a portable QEMU + a Debian Live ISO in runtime\, run from the
#            folder or a USB stick with nothing installed. Works on Home
#            too; fast with Windows Hypervisor Platform (WHPX), slow without.
#
# Both read the same profiles (profiles.json): network, clipboard, inbox
# (read-only into the machine), outbox (writable, Sandbox mode only).
#
# Windows PowerShell 5.1 compatible. Keep this file ASCII: 5.1 misreads
# accents in a BOM-less script. Console text is ASCII too.
# Dot-source it; contain.ps1 dispatches, test\selftest.ps1 tests it.
# ---------------------------------------------------------------------------

$ErrorActionPreference = 'Stop'

function Set-KitRoot([string]$root) {
    $script:Kit = $root
    $script:ProfilesFile = Join-Path $root 'profiles.json'
    $script:SourcesFile = Join-Path $root 'sources.json'
    $script:Runtime = Join-Path $root 'runtime'
    $script:Sessions = Join-Path $script:Runtime 'sessions'
    $script:Downloads = Join-Path $script:Runtime 'downloads'
    $script:QemuDir = Join-Path $script:Runtime 'qemu'
    $script:GuestDir = Join-Path $script:Runtime 'guest'
    $script:ManifestFile = Join-Path $script:Runtime 'manifest.json'
    $script:QemuHashFile = Join-Path $script:Runtime 'qemu.sha256'
    $script:Exchange = Join-Path $root 'exchange'
    $script:Inbox = Join-Path $script:Exchange 'inbox'
    $script:Outbox = Join-Path $script:Exchange 'outbox'
}
Set-KitRoot (Split-Path -Parent $PSScriptRoot)

# In-guest paths (Windows Sandbox side).
$GuestRoot = 'C:\Containment'
$GuestInbox = 'C:\Containment\inbox'
$GuestOutbox = 'C:\Containment\outbox'

# vvfat (the stick's read-only inbox drive) is FAT16: about 500 MB at most.
$StickInboxLimitMB = 480

# What the last start asked for and what runs (filled by the readback, VM-LESSONS-PLAN B1/B2).
$LastFacts = $null
$LastQemuProc = $null

# ------------------------------------------------------------------ small helpers
function Say([string]$m) { Write-Host $m }
function Note([string]$m) { Write-Host ('    ' + $m) -ForegroundColor DarkGray }
function Warn([string]$m) { Write-Host ('[!] ' + $m) -ForegroundColor Yellow }
function Good([string]$m) { Write-Host ('[OK] ' + $m) -ForegroundColor Green }
# Said after every start: a quiet run proves nothing (README: "Mit bizonyit egy futas").
$NoProofLine = 'Ha semmi gyanus nem tortent, az nem bizonyitja, hogy a fajl artalmatlan (README).'
function Say-NoProof { Note $script:NoProofLine }

function Ensure-Dir([string]$p) {
    if (-not (Test-Path -LiteralPath $p)) { New-Item -ItemType Directory -Path $p -Force | Out-Null }
}

function Read-TextFile([string]$p) { return [IO.File]::ReadAllText($p, [Text.Encoding]::UTF8) }

function Write-TextFile([string]$p, [string]$t) {
    Ensure-Dir (Split-Path -Parent $p)
    [IO.File]::WriteAllText($p, $t, (New-Object Text.UTF8Encoding($false)))
}

# Every file this kit reads opens with { format, version }; refuse a stranger.
function Read-Format([string]$p, [string]$format) {
    if (-not (Test-Path -LiteralPath $p)) { throw ('Missing file: ' + $p) }
    $j = (Read-TextFile $p) | ConvertFrom-Json
    if ($j.format -ne $format) { throw ($p + ': format is "' + $j.format + '", expected "' + $format + '"') }
    if ([int]$j.version -gt 1) { throw ($p + ': version ' + $j.version + ' is newer than this kit reads (1). Update the kit.') }
    return $j
}

function Get-Flag($obj, [string]$name, [bool]$default) {
    $v = $obj.$name
    if ($null -eq $v) { return $default }
    return [bool]$v
}

function EnDis([bool]$b) { if ($b) { return 'Enable' } return 'Disable' }

function Esc-Xml([string]$s) { return [System.Security.SecurityElement]::Escape($s) }

# Quote for a Windows command line (CommandLineToArgvW rules).
function Join-Args([string[]]$list) {
    $out = @()
    foreach ($a in $list) {
        if ($null -eq $a -or $a -eq '') { $out += '""'; continue }
        if ($a -notmatch '[\s"]') { $out += $a; continue }
        $s = [regex]::Replace($a, '(\\*)"', { param($m) ($m.Groups[1].Value * 2) + '\"' })
        $s = [regex]::Replace($s, '(\\+)$', { param($m) $m.Groups[1].Value * 2 })
        $out += '"' + $s + '"'
    }
    return ($out -join ' ')
}

function Get-FolderSizeMB([string]$p) {
    $sum = 0
    foreach ($f in @(Get-ChildItem -LiteralPath $p -Recurse -Force -ErrorAction SilentlyContinue | Where-Object { -not $_.PSIsContainer })) { $sum += $f.Length }
    return [Math]::Ceiling($sum / 1MB)
}

function Test-Admin {
    try {
        $id = [Security.Principal.WindowsIdentity]::GetCurrent()
        return (New-Object Security.Principal.WindowsPrincipal($id)).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
    } catch { return $false }
}

# ------------------------------------------------------------------ profiles
function Get-Profiles { return (Read-Format $script:ProfilesFile 'vrg-containment-profiles') }

function Get-Box([string]$id) {
    $cfg = Get-Profiles
    if (-not $id) { $id = [string]$cfg.default }
    foreach ($p in @($cfg.profiles)) { if ($p.id -eq $id) { return $p } }
    $ids = @($cfg.profiles | ForEach-Object { $_.id }) -join ', '
    throw ('No such profile: "' + $id + '" (profiles: ' + $ids + ')')
}

function Test-BoxId([string]$id) {
    foreach ($p in @((Get-Profiles).profiles)) { if ($p.id -eq $id) { return $true } }
    return $false
}

# ------------------------------------------------------------------ the host
function Get-HostInfo {
    $os = $null; $cpu = $null; $cs = $null
    try { $os = Get-CimInstance Win32_OperatingSystem } catch { try { $os = Get-WmiObject Win32_OperatingSystem } catch { } }
    try { $cpu = @(Get-CimInstance Win32_Processor)[0] } catch { try { $cpu = @(Get-WmiObject Win32_Processor)[0] } catch { } }
    try { $cs = Get-CimInstance Win32_ComputerSystem } catch { try { $cs = Get-WmiObject Win32_ComputerSystem } catch { } }
    $caption = ''; $build = 0; $sku = 0; $ramMB = 0
    if ($os) { $caption = [string]$os.Caption; $build = [int]$os.BuildNumber; $sku = [int]$os.OperatingSystemSKU; $ramMB = [int]([int64]$os.TotalVisibleMemorySize / 1024) }
    # 98-101 are the Home SKUs; the caption check catches localised names.
    $isHome = (@(98, 99, 100, 101) -contains $sku) -or ($caption -match 'Home|Otthoni')
    $wsbExe = ''; $whpx = $false
    if ($env:SystemRoot) {
        $wsbExe = Join-Path $env:SystemRoot 'System32\WindowsSandbox.exe'
        # The Windows Hypervisor Platform feature ships this DLL; QEMU's WHPX needs it.
        # (A running hypervisor alone, e.g. Windows 11's VBS, is not enough.)
        $whpx = Test-Path -LiteralPath (Join-Path $env:SystemRoot 'System32\WinHvPlatform.dll')
    }
    if (-not ($wsbExe -and (Test-Path -LiteralPath $wsbExe))) {
        $g = Get-Command WindowsSandbox.exe -ErrorAction SilentlyContinue
        if ($g) { $wsbExe = $g.Source }
    }
    $hv = $false; if ($cs -and $cs.HypervisorPresent) { $hv = $true }
    $fw = $null; if ($cpu) { $fw = $cpu.VirtualizationFirmwareEnabled }
    return [pscustomobject]@{
        caption = $caption; build = $build; isHome = $isHome; ramMB = $ramMB
        wsbExe = $wsbExe; wsb = [bool]($wsbExe -and (Test-Path -LiteralPath $wsbExe))
        hypervisor = $hv; virtFirmware = $fw; whpx = $whpx
        # With Hyper-V running, Windows reports the firmware flag as False: the hypervisor counts.
        virt = ($hv -or ($fw -eq $true))
        admin = (Test-Admin)
    }
}

# Why Windows Sandbox cannot start here, or '' when it can.
function Get-SandboxBlocker($h) {
    if ($h.wsb) { return '' }
    if ($h.build -gt 0 -and $h.build -lt 18305) { return 'Windows Sandbox needs Windows 10 1903 (build 18305) or newer. Use STICK mode.' }
    if ($h.isHome) { return 'Windows Sandbox is not part of Windows Home. Use STICK mode (it runs on Home).' }
    if (-not $h.virt) { return 'Virtualisation is off in the BIOS/UEFI (Intel VT-x / AMD-V, SVM). Turn it on, then run "Windows Sandbox bekapcsolasa".' }
    return 'Windows Sandbox is not turned on. Menu E (needs administrator, then a restart).'
}

function Test-SandboxRunning {
    return (@(Get-Process -Name 'WindowsSandbox', 'WindowsSandboxClient', 'WindowsSandboxRemoteSession' -ErrorAction SilentlyContinue).Count -gt 0)
}

# ------------------------------------------------------------------ inbox staging
# The machine never sees the original: a file or folder handed over is copied
# into exchange\inbox\<stamp>\ and only that copy is mapped (read-only).
function New-SessionInbox([string]$item) {
    Ensure-Dir $script:Inbox; Ensure-Dir $script:Outbox
    if (-not $item) { return [pscustomobject]@{ dir = $script:Inbox; name = '' } }
    if (-not (Test-Path -LiteralPath $item)) { throw ('Not found: ' + $item) }
    $full = (Resolve-Path -LiteralPath $item).ProviderPath
    $dir = Join-Path $script:Inbox (Get-Date -Format 'yyyyMMdd-HHmmss')
    Ensure-Dir $dir
    Copy-Item -LiteralPath $full -Destination $dir -Recurse -Force
    return [pscustomobject]@{ dir = $dir; name = (Split-Path -Leaf $full) }
}

# ------------------------------------------------------------------ Windows Sandbox
function Get-SandboxMemoryMB($box, [int]$hostRamMB) {
    $want = 4096; if ($box.memoryMB) { $want = [int]$box.memoryMB }
    if ($hostRamMB -gt 0) { $half = [int]($hostRamMB / 2); if ($want -gt $half) { $want = $half } }
    if ($want -lt 2048) { $want = 2048 }
    return $want
}

function New-WsbConfig($box, [string]$inboxDir, [string]$outboxDir, [string]$itemName, [bool]$open, [int]$memMB, [string]$selfReport = '') {
    $clip = Get-Flag $box 'clipboard' $false
    $L = @('<Configuration>')
    $L += '  <VGpu>' + (EnDis (Get-Flag $box 'vgpu' $false)) + '</VGpu>'
    $L += '  <Networking>' + (EnDis (Get-Flag $box 'network' $false)) + '</Networking>'
    $L += '  <ClipboardRedirection>' + (EnDis $clip) + '</ClipboardRedirection>'
    $L += '  <PrinterRedirection>' + (EnDis (Get-Flag $box 'printer' $false)) + '</PrinterRedirection>'
    $L += '  <AudioInput>' + (EnDis (Get-Flag $box 'audioIn' $false)) + '</AudioInput>'
    $L += '  <VideoInput>' + (EnDis (Get-Flag $box 'videoIn' $false)) + '</VideoInput>'
    # Protected Client = the sandbox's own window runs in an AppContainer. It also
    # blocks copy/paste, so it follows the clipboard switch.
    $L += '  <ProtectedClient>' + (EnDis (-not $clip)) + '</ProtectedClient>'
    if ($memMB -gt 0) { $L += '  <MemoryInMB>' + $memMB + '</MemoryInMB>' }
    $maps = @()
    if ($inboxDir) {
        $maps += '    <MappedFolder><HostFolder>' + (Esc-Xml $inboxDir) + '</HostFolder><SandboxFolder>' + $GuestInbox + '</SandboxFolder><ReadOnly>true</ReadOnly></MappedFolder>'
    }
    if ($outboxDir) {
        $maps += '    <MappedFolder><HostFolder>' + (Esc-Xml $outboxDir) + '</HostFolder><SandboxFolder>' + $GuestOutbox + '</SandboxFolder><ReadOnly>false</ReadOnly></MappedFolder>'
    }
    if ($maps.Count -gt 0) { $L += '  <MappedFolders>'; $L += $maps; $L += '  </MappedFolders>' }
    $cmd = 'explorer.exe C:\Users\WDAGUtilityAccount\Desktop'
    if ($inboxDir) { $cmd = 'explorer.exe ' + $GuestInbox }
    if ($inboxDir -and $itemName) {
        $inGuest = $GuestInbox + '\' + $itemName
        if ($open) { $cmd = 'cmd.exe /c start "" "' + $inGuest + '"' }
        else { $cmd = 'explorer.exe /select,"' + $inGuest + '"' }
    }
    # B2: the user's command first (it returns at once), then the guest writes its own view into the outbox.
    if ($selfReport -and $outboxDir) {
        $first = $cmd; if ($first -like 'cmd.exe /c *') { $first = $first.Substring(11) }
        $cmd = 'cmd.exe /c ' + $first + ' & ' + (Get-SelfReportCommand ($GuestOutbox + '\' + $selfReport))
    }
    $L += '  <LogonCommand><Command>' + (Esc-Xml $cmd) + '</Command></LogonCommand>'
    $L += '</Configuration>'
    return (($L -join "`r`n") + "`r`n")
}

function Start-SandboxMode([string]$boxId, [string]$item, [bool]$open, [bool]$dryRun) {
    $box = Get-Box $boxId
    $h = Get-HostInfo
    if (-not $dryRun) {
        $why = Get-SandboxBlocker $h
        if ($why) { throw $why }
        if (Test-SandboxRunning) { throw 'A Windows Sandbox is already open. Close it first (Windows runs one at a time).' }
    }
    $inboxDir = ''; $name = ''
    if (Get-Flag $box 'inbox' $true) { $s = New-SessionInbox $item; $inboxDir = $s.dir; $name = $s.name }
    elseif ($item) { Warn ('Profile "' + $box.id + '" has no inbox: ' + $item + ' is not passed in.') }
    $outboxDir = ''
    if (Get-Flag $box 'outbox' $true) { Ensure-Dir $script:Outbox; $outboxDir = $script:Outbox }
    $mem = Get-SandboxMemoryMB $box $h.ramMB
    $selfName = ''; if ($outboxDir) { $selfName = '_vrg-self-report-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.json' }
    $xml = New-WsbConfig $box $inboxDir $outboxDir $name $open $mem $selfName
    $wsb = Join-Path $script:Sessions ('sandbox-' + $box.id + '.wsb')
    Write-TextFile $wsb $xml
    # Read it back: what is on disk is what Windows Sandbox will get.
    $check = Test-WsbConfig $box (Read-WsbConfig $wsb) $mem $inboxDir $outboxDir
    $selfPath = ''; if ($selfName) { $selfPath = Join-Path $outboxDir $selfName }
    $script:LastFacts = [pscustomobject]@{ asked = [pscustomobject]@{ memMB = $mem; network = (Get-Flag $box 'network' $false) }; wsb = $check; selfReport = $selfPath; guest = $null }
    if ($check.match) { Good 'Config read back: the .wsb matches the profile.' } else { Warn 'Config read back: the .wsb differs from the profile:'; foreach ($x in @($check.notes)) { Note $x } }
    Say ('Windows Sandbox: ' + $box.name + ' (' + $box.id + ')')
    Note ('network ' + (EnDis (Get-Flag $box 'network' $false)) + ', clipboard ' + (EnDis (Get-Flag $box 'clipboard' $false)) + ', memory ' + $mem + ' MB')
    $why = Get-MemoryReason $box $h.ramMB $mem; if ($why) { Note $why }
    if ($inboxDir) { Note ('inbox (read-only)  ' + $inboxDir + '  ->  ' + $GuestInbox) }
    if ($outboxDir) { Note ('outbox (writable) ' + $outboxDir + '  ->  ' + $GuestOutbox) }
    Note ('config ' + $wsb)
    if ($dryRun) { Say 'Dry run: not started.'; return $wsb }
    Start-Process -FilePath $h.wsbExe -ArgumentList (Join-Args @($wsb)) | Out-Null
    Good 'Started. Closing its window throws everything inside away.'
    Say-NoProof
    return $wsb
}

# ------------------------------------------------------------------ readback (VM-LESSONS-PLAN B1/B2)
# "Do not trust silence, read the settings back." What a start asked for, why
# it differs from the profile (Q2: the RAM rule stays, but is said out loud),
# and what the running machine reports.

# Why the memory that runs differs from the profile's, or '' when it does not.
function Get-MemoryReason($box, [int]$hostRamMB, [int]$memMB) {
    $want = 4096; if ($box.memoryMB) { $want = [int]$box.memoryMB }
    if ($memMB -eq $want) { return '' }
    if ($memMB -lt $want) { return ('memory ' + $want + ' MB in the profile, ' + $memMB + ' MB here: at most half of this PC''s ' + $hostRamMB + ' MB') }
    return ('memory ' + $want + ' MB in the profile, ' + $memMB + ' MB here: the kit gives at least 2048 MB')
}

function Get-FreeTcpPort {
    $l = New-Object Net.Sockets.TcpListener([Net.IPAddress]::Loopback, 0)
    $l.Start(); $p = $l.LocalEndpoint.Port; $l.Stop()
    return $p
}

# One QMP conversation on 127.0.0.1:<port>: capabilities, memory, CPUs, network.
# Returns { memMB, cpus, backends[] } or throws. Events in between are skipped.
function Read-QemuFacts([int]$port, [int]$timeoutMs) {
    $c = New-Object Net.Sockets.TcpClient
    try {
        $c.ReceiveTimeout = $timeoutMs; $c.SendTimeout = $timeoutMs
        if (-not $c.ConnectAsync('127.0.0.1', $port).Wait($timeoutMs)) { throw ('no QMP answer on port ' + $port) }
        $s = $c.GetStream()
        $r = New-Object IO.StreamReader($s, (New-Object Text.UTF8Encoding($false)))
        $w = New-Object IO.StreamWriter($s, (New-Object Text.UTF8Encoding($false)))
        $w.AutoFlush = $true; $w.NewLine = "`r`n"
        $greet = $r.ReadLine()
        if (-not $greet -or $greet -notlike '*QMP*') { throw 'not a QMP greeting' }
        $ask = {
            param([string]$json)
            $w.WriteLine($json)
            while ($true) {
                $line = $r.ReadLine()
                if ($null -eq $line) { throw 'QMP closed the connection' }
                $o = $line | ConvertFrom-Json
                if ($o.PSObject.Properties['event']) { continue }
                if ($o.PSObject.Properties['error']) { throw ('QMP error: ' + $o.error.desc) }
                return $o.return
            }
        }
        & $ask '{"execute":"qmp_capabilities"}' | Out-Null
        $mem = & $ask '{"execute":"query-memory-size-summary"}'
        $cpus = @(& $ask '{"execute":"query-cpus-fast"}')
        $net = [string](& $ask '{"execute":"human-monitor-command","arguments":{"command-line":"info network"}}')
        $backends = @()
        foreach ($m in [regex]::Matches($net, 'type=([a-z0-9_-]+)')) { if ($m.Groups[1].Value -ne 'nic') { $backends += $m.Groups[1].Value } }
        return [pscustomobject]@{ memMB = [int]([int64]$mem.'base-memory' / 1MB); cpus = $cpus.Count; backends = $backends }
    } finally { $c.Close() }
}

# asked = { memMB, cpus, network } -> { asked, runs, match, notes[] }
function Compare-QemuFacts($asked, $runs) {
    $notes = @(); $ok = $true
    if ($runs.memMB -ne $asked.memMB) { $ok = $false; $notes += ('memory: asked ' + $asked.memMB + ' MB, runs ' + $runs.memMB + ' MB') }
    if ($runs.cpus -ne $asked.cpus) { $ok = $false; $notes += ('CPUs: asked ' + $asked.cpus + ', runs ' + $runs.cpus) }
    $hasUser = @($runs.backends | Where-Object { $_ -eq 'user' }).Count -gt 0
    if ($asked.network -and -not $hasUser) { $ok = $false; $notes += 'network: asked on, no user-mode backend runs' }
    if (-not $asked.network -and @($runs.backends).Count -gt 0) { $ok = $false; $notes += ('network: asked off, runs ' + (@($runs.backends) -join ', ')) }
    return [pscustomobject]@{ asked = $asked; runs = $runs; match = $ok; notes = $notes }
}

function Show-Facts($f) {
    $r = $f.runs; $a = $f.asked
    $netRuns = 'none'; if (@($r.backends).Count -gt 0) { $netRuns = (@($r.backends) -join ', ') }
    $netAsked = 'none'; if ($a.network) { $netAsked = 'user' }
    $line = 'Read back: memory ' + $r.memMB + ' MB (asked ' + $a.memMB + '), CPUs ' + $r.cpus + ' (asked ' + $a.cpus + '), network ' + $netRuns + ' (asked ' + $netAsked + ')'
    if ($f.match) { Good $line } else { Warn $line; foreach ($n in @($f.notes)) { Note $n } }
}

# --- Windows Sandbox readback (B2). No API reports a running sandbox's memory
# or network on Windows 10, so two honest checks: the .wsb written to disk is
# parsed back against the profile ("asked"), and, for profiles with an outbox,
# the guest writes its own view at logon ("the guest says"). That file comes
# from the untrusted machine: it is size-capped, parsed as data, never run.

# The PowerShell the guest runs at logon (sent -EncodedCommand: no quoting
# through cmd and XML). Writes vrg-sandbox-self-report v1 into the outbox.
function Get-SelfReportScript([string]$guestFile) {
    return ('$a = @(); try { $a = @(Get-NetIPAddress -AddressFamily IPv4 -ErrorAction Stop | Where-Object { $_.IPAddress -ne ''127.0.0.1'' -and $_.IPAddress -notlike ''169.254.*'' } | ForEach-Object { $_.IPAddress }) } catch { }; ' +
        '$m = 0; try { $m = [int]((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1MB) } catch { }; ' +
        '$o = New-Object psobject -Property ([ordered]@{ format = ''vrg-sandbox-self-report''; version = 1; memMB = $m; cpus = [int]$env:NUMBER_OF_PROCESSORS; ipv4 = $a }); ' +
        'Set-Content -LiteralPath ''' + $guestFile + ''' -Value ($o | ConvertTo-Json) -Encoding ASCII')
}

function Get-SelfReportCommand([string]$guestFile) {
    $b64 = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes((Get-SelfReportScript $guestFile)))
    return ('powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -EncodedCommand ' + $b64)
}

# The .wsb on disk -> { networking, clipboard, protectedClient, memMB, maps[] }.
function Read-WsbConfig([string]$path) {
    [xml]$x = Read-TextFile $path
    $c = $x.Configuration
    $maps = @()
    foreach ($m in @($c.MappedFolders.MappedFolder)) { if ($m) { $maps += [pscustomobject]@{ host = [string]$m.HostFolder; guest = [string]$m.SandboxFolder; readOnly = ([string]$m.ReadOnly -eq 'true') } } }
    return [pscustomobject]@{ networking = [string]$c.Networking; clipboard = [string]$c.ClipboardRedirection; protectedClient = [string]$c.ProtectedClient; memMB = [int]$c.MemoryInMB; maps = $maps; logon = [string]$c.LogonCommand.Command }
}

# The .wsb read back against the profile and the folders the kit meant to map.
function Test-WsbConfig($box, $w, [int]$memMB, [string]$inboxDir, [string]$outboxDir) {
    $n = @()
    if ($w.networking -ne (EnDis (Get-Flag $box 'network' $false))) { $n += ('networking ' + $w.networking + ', the profile says ' + (EnDis (Get-Flag $box 'network' $false))) }
    if ($w.clipboard -ne (EnDis (Get-Flag $box 'clipboard' $false))) { $n += ('clipboard ' + $w.clipboard + ', the profile says ' + (EnDis (Get-Flag $box 'clipboard' $false))) }
    if ($w.memMB -ne $memMB) { $n += ('memory ' + $w.memMB + ' MB, the kit chose ' + $memMB + ' MB') }
    $want = @()
    if ($inboxDir) { $want += [pscustomobject]@{ host = $inboxDir; guest = $GuestInbox; readOnly = $true } }
    if ($outboxDir) { $want += [pscustomobject]@{ host = $outboxDir; guest = $GuestOutbox; readOnly = $false } }
    if (@($w.maps).Count -ne $want.Count) { $n += ('' + @($w.maps).Count + ' mapped folder(s), expected ' + $want.Count) }
    foreach ($m in $want) {
        $hit = @($w.maps | Where-Object { $_.host -eq $m.host -and $_.guest -eq $m.guest -and $_.readOnly -eq $m.readOnly })
        if ($hit.Count -ne 1) { $ro = 'writable'; if ($m.readOnly) { $ro = 'read-only' }; $n += ('missing: ' + $m.host + ' -> ' + $m.guest + ' (' + $ro + ')') }
    }
    return [pscustomobject]@{ match = ($n.Count -eq 0); notes = $n }
}

# The guest's own report, read as untrusted data. $null when absent or unusable.
function Read-SandboxSelfReport([string]$path) {
    if (-not $path -or -not (Test-Path -LiteralPath $path)) { return $null }
    if ((Get-Item -LiteralPath $path).Length -gt 65536) { return $null }
    try {
        $o = Read-TextFile $path | ConvertFrom-Json
        if ($o.format -ne 'vrg-sandbox-self-report' -or $o.version -ne 1) { return $null }
        $ips = @(); foreach ($i in @($o.ipv4)) { $s = [string]$i; if ($s -match '^\d{1,3}(\.\d{1,3}){3}$') { $ips += $s } }
        return [pscustomobject]@{ memMB = [int]$o.memMB; cpus = [int]$o.cpus; ipv4 = $ips }
    } catch { return $null }
}

# The guest's view against what was asked. Memory is allowed 15% under the ask
# (the guest sees what Windows reserves less), never over.
function Compare-SandboxFacts($asked, $guest) {
    $n = @()
    if ($guest.memMB -gt $asked.memMB -or $guest.memMB -lt [int]($asked.memMB * 0.85)) { $n += ('memory: asked ' + $asked.memMB + ' MB, the guest says ' + $guest.memMB + ' MB') }
    $net = @($guest.ipv4).Count -gt 0
    if ($asked.network -and -not $net) { $n += 'network: asked on, the guest has no IPv4 address' }
    if (-not $asked.network -and $net) { $n += ('network: asked off, the guest has ' + (@($guest.ipv4) -join ', ')) }
    return [pscustomobject]@{ match = ($n.Count -eq 0); notes = $n; guest = $guest }
}

# ------------------------------------------------------------------ the stick VM (QEMU)
function Get-Manifest {
    if (-not (Test-Path -LiteralPath $script:ManifestFile)) { return $null }
    return (Read-Format $script:ManifestFile 'vrg-containment-runtime')
}

function Find-QemuExe {
    $m = Get-Manifest
    $cands = @()
    if ($m -and $m.qemu -and $m.qemu.dir) { $cands += (Join-Path $script:Kit $m.qemu.dir) }
    $cands += $script:QemuDir
    foreach ($d in $cands) {
        foreach ($n in @('qemu-system-x86_64w.exe', 'qemu-system-x86_64.exe')) {
            $p = Join-Path $d $n
            if (Test-Path -LiteralPath $p) { return $p }
        }
    }
    return ''
}

function Find-GuestIso {
    $m = Get-Manifest
    if ($m -and $m.guest -and $m.guest.file) {
        $p = Join-Path $script:GuestDir $m.guest.file
        if (Test-Path -LiteralPath $p) { return $p }
    }
    $any = @(Get-ChildItem -LiteralPath $script:GuestDir -Filter '*.iso' -ErrorAction SilentlyContinue | Sort-Object Name -Descending)
    if ($any.Count -gt 0) { return $any[0].FullName }
    return ''
}

function Get-StickMemoryMB($box, [int]$hostRamMB) { return (Get-SandboxMemoryMB $box $hostRamMB) }

# A comma inside a -drive value is written twice.
function Esc-QemuOpt([string]$s) { return $s.Replace(',', ',,') }

function Get-QemuArgs($box, [string]$iso, [string]$disk, [string]$inboxDir, [int]$memMB, [int]$qmpPort = 0) {
    $cpus = 2; if ($box.cpus) { $cpus = [int]$box.cpus }
    $a = @('-name', ('VRG-Containment-' + $box.id), '-machine', 'q35')
    # WHPX when Windows Hypervisor Platform is on; else QEMU falls back to TCG (slow, but works).
    $a += @('-accel', 'whpx,kernel-irqchip=off', '-accel', 'tcg')
    $a += @('-m', [string]$memMB, '-smp', [string]$cpus, '-vga', 'std', '-rtc', 'base=utc')
    $a += @('-device', 'qemu-xhci,id=xhci', '-device', 'usb-tablet,bus=xhci.0')
    # QMP on loopback only, for the readback (B1). Random port; the kit disconnects after reading.
    if ($qmpPort -gt 0) { $a += @('-qmp', ('tcp:127.0.0.1:' + $qmpPort + ',server=on,wait=off')) }
    if (Get-Flag $box 'network' $false) { $a += @('-nic', 'user,model=virtio-net-pci') }
    else { $a += @('-nic', 'none') }
    if ($disk) {
        # Bring-your-own image (e.g. your licensed Windows): never written, snapshot=on.
        $a += @('-drive', ('file=' + (Esc-QemuOpt $disk) + ',media=disk,snapshot=on'))
    }
    if ($iso) { $a += @('-drive', ('file=' + (Esc-QemuOpt $iso) + ',media=cdrom,readonly=on')) }
    if ($iso) { $a += @('-boot', 'order=d') } else { $a += @('-boot', 'order=c') }
    if ($inboxDir) {
        # The inbox as a read-only USB stick inside the guest (FAT16 view of the folder).
        $a += @('-drive', ('if=none,id=inbox,format=raw,readonly=on,file=fat:16:' + (Esc-QemuOpt $inboxDir)))
        $a += @('-device', 'usb-storage,bus=xhci.0,drive=inbox,removable=on')
    }
    return ,$a
}

function Start-StickMode([string]$boxId, [string]$item, [string]$disk, [bool]$dryRun) {
    $box = Get-Box $boxId
    $h = Get-HostInfo
    $qemu = Find-QemuExe
    $iso = Find-GuestIso
    if (-not $dryRun) {
        if (-not $qemu) { throw 'The stick runtime is not downloaded yet. Menu F (SETUP: QEMU + Debian Live, about 4 GB).' }
        if (-not $iso -and -not $disk) { throw ('No guest ISO in ' + $script:GuestDir + '. Menu F downloads Debian Live.') }
    }
    if ($disk -and -not (Test-Path -LiteralPath $disk)) { throw ('Disk image not found: ' + $disk) }
    if ($disk) { $iso = '' }
    $inboxDir = ''
    if (Get-Flag $box 'inbox' $true) {
        $s = New-SessionInbox $item; $inboxDir = $s.dir
        $mb = Get-FolderSizeMB $inboxDir
        if ($mb -gt $StickInboxLimitMB) {
            throw ('The inbox is ' + $mb + ' MB; the stick VM shows at most ' + $StickInboxLimitMB + ' MB. Empty ' + $script:Inbox + ' or hand over a single file.')
        }
    } elseif ($item) { Warn ('Profile "' + $box.id + '" has no inbox: ' + $item + ' is not passed in.') }
    $mem = Get-StickMemoryMB $box $h.ramMB
    $qmp = 0; if (-not $dryRun) { $qmp = Get-FreeTcpPort }
    $qa = Get-QemuArgs $box $iso $disk $inboxDir $mem $qmp
    $line = Join-Args $qa
    Write-TextFile (Join-Path $script:Sessions ('stick-' + $box.id + '.cmdline.txt')) ($qemu + ' ' + $line + "`r`n")
    Say ('Stick VM: ' + $box.name + ' (' + $box.id + ')')
    Note ('network ' + (EnDis (Get-Flag $box 'network' $false)) + ', clipboard off, memory ' + $mem + ' MB')
    $why = Get-MemoryReason $box $h.ramMB $mem; if ($why) { Note $why }
    if ($iso) { Note ('guest ' + (Split-Path -Leaf $iso) + ' (live, runs from RAM, nothing kept)') }
    if ($disk) { Note ('disk ' + $disk + ' (snapshot: changes are dropped)') }
    if ($inboxDir) { Note ('inbox (read-only USB drive in the guest) ' + $inboxDir) }
    if (Get-Flag $box 'outbox' $true) { Note 'outbox: none in stick mode, nothing comes out of the VM.' }
    if (-not $h.whpx) { Warn 'Windows Hypervisor Platform is off: the VM uses software emulation and is slow. Menu H turns it on.' }
    if ($dryRun) { Say 'Dry run: not started.'; return $line }
    $bin = Split-Path -Parent $qemu
    $proc = Start-Process -FilePath $qemu -ArgumentList $line -WorkingDirectory $bin -PassThru
    $script:LastQemuProc = $proc
    Start-Sleep -Seconds 3
    if ($proc.HasExited -and $proc.ExitCode -ne 0) {
        # The windowless build shows no errors: run the console one here to see why.
        Warn ('QEMU stopped at once (exit ' + $proc.ExitCode + '). Running it again in this window to show the reason:')
        $console = Join-Path $bin 'qemu-system-x86_64.exe'
        Push-Location $bin
        try { & $console @qa } finally { Pop-Location }
        return $line
    }
    # Read the settings back from the running VM (B1). A failure is said, never fatal.
    $cpus = 2; if ($box.cpus) { $cpus = [int]$box.cpus }
    $asked = [pscustomobject]@{ memMB = $mem; cpus = $cpus; network = (Get-Flag $box 'network' $false) }
    $runs = $null
    for ($i = 0; $i -lt 5 -and -not $runs; $i++) { try { $runs = Read-QemuFacts $qmp 3000 } catch { Start-Sleep -Seconds 2 } }
    if ($runs) { $script:LastFacts = Compare-QemuFacts $asked $runs; Show-Facts $script:LastFacts }
    else { $script:LastFacts = [pscustomobject]@{ asked = $asked; runs = $null; match = $null; notes = @('QMP did not answer: settings not read back') }; Warn 'Could not read the settings back from QEMU (QMP did not answer).' }
    Good 'Started. At the Debian menu press Enter (Live system). Power off = everything inside is gone.'
    Say-NoProof
    return $line
}

# ------------------------------------------------------------------ setup: download + verify the stick runtime
function Enable-Tls12 {
    try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor 3072 } catch { }
}

function Get-WebText([string]$url) {
    $r = Invoke-WebRequest -Uri $url -UseBasicParsing
    $c = $r.Content
    if ($c -is [byte[]]) { return [Text.Encoding]::UTF8.GetString($c) }
    return [string]$c
}

function Invoke-Download([string]$url, [string]$dest) {
    Say ('  <- ' + $url)
    Ensure-Dir (Split-Path -Parent $dest)
    $tmp = $dest + '.part'
    if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp -Force }
    $ok = $false
    if (Get-Command Start-BitsTransfer -ErrorAction SilentlyContinue) {
        try { Start-BitsTransfer -Source $url -Destination $tmp -Description 'VRG Containment' -ErrorAction Stop; $ok = $true }
        catch { Warn ('BITS failed (' + $_.Exception.Message + '), downloading directly.') }
    }
    if (-not $ok) {
        $pp = $ProgressPreference; $ProgressPreference = 'SilentlyContinue'
        try { Invoke-WebRequest -Uri $url -OutFile $tmp -UseBasicParsing } finally { $ProgressPreference = $pp }
    }
    Move-Item -LiteralPath $tmp -Destination $dest -Force
}

function Get-Hash([string]$p, [string]$alg) { return (Get-FileHash -LiteralPath $p -Algorithm $alg).Hash.ToLower() }

function Find-7z {
    # Self-contained: a 7z.exe + 7z.dll dropped into the kit's tools\ folder wins,
    # then an installed 7-Zip. Nothing outside the kit and the system is looked at.
    $c = @((Join-Path $script:Kit 'tools\7z.exe'))
    if ($env:ProgramFiles) { $c += (Join-Path $env:ProgramFiles '7-Zip\7z.exe') }
    if (${env:ProgramFiles(x86)}) { $c += (Join-Path ${env:ProgramFiles(x86)} '7-Zip\7z.exe') }
    foreach ($p in $c) { if (Test-Path -LiteralPath $p) { return $p } }
    $g = Get-Command 7z.exe -ErrorAction SilentlyContinue
    if ($g) { return $g.Source }
    return ''
}

function Select-Newest([string]$text, [string]$pattern) {
    $best = ''; $bestKey = ''
    foreach ($m in [regex]::Matches($text, $pattern)) {
        $key = $m.Value; if ($m.Groups.Count -gt 1) { $key = $m.Groups[1].Value }
        if ($key -gt $bestKey) { $bestKey = $key; $best = $m.Value }
    }
    return $best
}

function Get-RelPath([string]$p) {
    $root = $script:Kit.TrimEnd('\') + '\'
    if ($p.StartsWith($root, [StringComparison]::OrdinalIgnoreCase)) { return $p.Substring($root.Length) }
    return $p
}

function Install-Qemu($q, [bool]$allowUnsigned) {
    Say 'QEMU for Windows'
    $url = [string]$q.pin
    if (-not $url) {
        $index = [string]$q.index
        $html = Get-WebText $index
        $file = Select-Newest $html $q.pattern
        if (-not $file) {
            # Older builds sit in year folders (2024/, 2025/): look in the newest one.
            $year = Select-Newest $html '(20\d\d)/'
            if ($year) { $index = $index + $year; $file = Select-Newest (Get-WebText $index) $q.pattern }
        }
        if (-not $file) { throw ('No installer matching ' + $q.pattern + ' on ' + $q.index) }
        $url = $index + $file
    }
    $file = [IO.Path]::GetFileName(([Uri]$url).AbsolutePath)
    $dl = Join-Path $script:Downloads $file
    if (-not (Test-Path -LiteralPath $dl)) { Invoke-Download $url $dl } else { Note ('already downloaded: ' + $file) }

    # The checksum sits next to the installer, as setup.exe.sha512 or setup.sha512.
    $want = ''
    foreach ($cu in @(($url + $q.checksum), (($url -replace '\.exe$', '') + $q.checksum))) {
        try {
            $m = [regex]::Match((Get-WebText $cu), '[0-9a-fA-F]{128}')
            if ($m.Success) { $want = $m.Value.ToLower(); Note ('checksum: ' + $cu); break }
        } catch { }
    }
    if (-not $want) { Warn ('No published SHA-512 next to ' + $url) }
    $have = Get-Hash $dl 'SHA512'
    if ($want -and $have -ne $want) {
        Remove-Item -LiteralPath $dl -Force
        throw 'QEMU installer: SHA-512 does not match the published one. Deleted; run setup again.'
    }
    if ($want) { Good 'SHA-512 matches the published checksum.' }

    $sig = Get-AuthenticodeSignature -LiteralPath $dl
    $signer = ''; if ($sig.SignerCertificate) { $signer = [string]$sig.SignerCertificate.Subject }
    $signed = ([string]$sig.Status -eq 'Valid') -and ($signer -match [regex]::Escape([string]$q.signer))
    if ($signed) { Good ('Signed: ' + $signer) } else { Warn ('Signature: ' + $sig.Status + ' ' + $signer) }
    if (-not $signed -and -not $want) {
        if (-not $allowUnsigned) { throw 'The installer has neither a published checksum nor a valid signature, so it is not used. Check it by hand, then run setup with -AllowUnsigned.' }
        Warn 'Used without checksum or signature (-AllowUnsigned).'
    }

    if (Test-Path -LiteralPath $script:QemuDir) { Remove-Item -LiteralPath $script:QemuDir -Recurse -Force }
    $seven = Find-7z
    if ($seven) {
        Note ('extracting with ' + $seven)
        & $seven x $dl ('-o' + $script:QemuDir) -y | Out-Null
        if ($LASTEXITCODE -ne 0) { throw ('7-Zip could not extract ' + $dl) }
    } else {
        Warn '7-Zip not found: running the QEMU installer itself into the kit folder (it asks for administrator rights).'
        Start-Process -FilePath $dl -ArgumentList ('/S /D=' + $script:QemuDir) -Verb RunAs -Wait
    }
    $exe = @(Get-ChildItem -LiteralPath $script:QemuDir -Recurse -Filter 'qemu-system-x86_64.exe' -ErrorAction SilentlyContinue)
    if ($exe.Count -eq 0) { throw ('qemu-system-x86_64.exe not found after extracting into ' + $script:QemuDir) }
    $bin = $exe[0].DirectoryName
    # Only the x86_64 machine is needed: dropping the other emulators saves most of the space.
    foreach ($f in @(Get-ChildItem -LiteralPath $bin -Filter 'qemu-system-*.exe')) {
        if ($f.Name -notmatch '^qemu-system-x86_64w?\.exe$') { Remove-Item -LiteralPath $f.FullName -Force }
    }
    foreach ($junk in @('$PLUGINSDIR', 'uninstall.exe')) {
        $p = Join-Path $script:QemuDir $junk
        if (Test-Path -LiteralPath $p) { Remove-Item -LiteralPath $p -Recurse -Force }
    }
    Write-QemuHashes
    Good ('QEMU ready in ' + $bin)
    return [ordered]@{ file = $file; url = $url; sha512 = $have; checksumPublished = [bool]$want; signer = $signer; signature = [string]$sig.Status; dir = (Get-RelPath $bin) }
}

function Write-QemuHashes {
    $rows = @()
    $root = $script:QemuDir.TrimEnd('\') + '\'
    foreach ($f in @(Get-ChildItem -LiteralPath $script:QemuDir -Recurse -Force | Where-Object { -not $_.PSIsContainer } | Sort-Object FullName)) {
        $rows += ((Get-Hash $f.FullName 'SHA256') + "`t" + $f.FullName.Substring($root.Length))
    }
    Write-TextFile $script:QemuHashFile (($rows -join "`n") + "`n")
}

function Install-Guest($g) {
    Say ('Guest: ' + $g.name)
    $base = [string]$g.base; $only = ''
    if ($g.pin) { $u = [string]$g.pin; $base = $u.Substring(0, $u.LastIndexOf('/') + 1); $only = $u.Substring($u.LastIndexOf('/') + 1) }
    $sums = Get-WebText ($base + $g.sums)
    $want = ''; $file = ''
    foreach ($m in [regex]::Matches($sums, ('(?m)^([0-9a-fA-F]{64})\s+\*?(' + $g.pattern + ')\s*$'))) {
        $n = $m.Groups[2].Value
        if ($only -and $n -ne $only) { continue }
        if ($n -gt $file) { $file = $n; $want = $m.Groups[1].Value.ToLower() }
    }
    if (-not $file) { throw ('No ISO matching ' + $g.pattern + ' in ' + $base + $g.sums) }
    $dest = Join-Path $script:GuestDir $file
    if ((Test-Path -LiteralPath $dest) -and ((Get-Hash $dest 'SHA256') -eq $want)) {
        Note ('already here and verified: ' + $file)
    } else {
        $drive = New-Object IO.DriveInfo([IO.Path]::GetPathRoot($script:Kit))
        if ($drive.AvailableFreeSpace -lt 4.5GB) { throw ('Not enough space on ' + $drive.Name + ': the ISO needs about 4 GB.') }
        Invoke-Download ($base + $file) $dest
        Note 'checking SHA-256 (a minute for a 3 GB file)'
        $have = Get-Hash $dest 'SHA256'
        if ($have -ne $want) { Remove-Item -LiteralPath $dest -Force; throw ('SHA-256 of ' + $file + ' does not match ' + $g.sums + '. Deleted; run setup again.') }
    }
    Good ('SHA-256 matches ' + $g.sums + ': ' + $file)
    foreach ($old in @(Get-ChildItem -LiteralPath $script:GuestDir -Filter '*.iso' | Where-Object { $_.Name -ne $file -and $_.Name -match $g.pattern })) {
        Note ('removing the older ' + $old.Name); Remove-Item -LiteralPath $old.FullName -Force
    }
    return [ordered]@{ name = [string]$g.name; file = $file; url = ($base + $file); sha256 = $want }
}

function Invoke-Setup([bool]$allowUnsigned) {
    Enable-Tls12
    $src = Read-Format $script:SourcesFile 'vrg-containment-sources'
    Ensure-Dir $script:Runtime
    $q = Install-Qemu $src.qemu $allowUnsigned
    $g = Install-Guest $src.guest
    $man = [ordered]@{ format = 'vrg-containment-runtime'; version = 1; written = (Get-Date -Format 's'); qemu = $q; guest = $g }
    Write-TextFile $script:ManifestFile (($man | ConvertTo-Json -Depth 5) + "`n")
    $dl = $script:Downloads
    if (Test-Path -LiteralPath $dl) { Remove-Item -LiteralPath $dl -Recurse -Force }
    Good ('Stick runtime ready. Manifest: ' + $script:ManifestFile)
}

# ------------------------------------------------------------------ integrity
function Invoke-Verify {
    $bad = 0
    $m = Get-Manifest
    if (-not $m) { Warn 'No stick runtime yet (menu F).'; return 0 }
    $iso = Join-Path $script:GuestDir $m.guest.file
    if (-not (Test-Path -LiteralPath $iso)) { Warn ('missing ' + $iso); $bad++ }
    elseif ((Get-Hash $iso 'SHA256') -ne $m.guest.sha256) { Warn ('CHANGED ' + $iso); $bad++ }
    else { Good ('guest ISO unchanged: ' + $m.guest.file) }
    if (-not (Test-Path -LiteralPath $script:QemuHashFile)) { Warn 'qemu.sha256 missing'; $bad++ }
    else {
        $n = 0
        foreach ($row in @((Read-TextFile $script:QemuHashFile) -split "`n" | Where-Object { $_ })) {
            $parts = $row -split "`t", 2
            $p = Join-Path $script:QemuDir $parts[1]
            $n++
            if (-not (Test-Path -LiteralPath $p)) { Warn ('missing ' + $parts[1]); $bad++; continue }
            if ((Get-Hash $p 'SHA256') -ne $parts[0]) { Warn ('CHANGED ' + $parts[1]); $bad++ }
        }
        if ($bad -eq 0) { Good ('QEMU unchanged: ' + $n + ' files') }
    }
    if ($bad -gt 0) { Warn ('' + $bad + ' problem(s). Run setup again (menu F) before trusting this runtime.') }
    return $bad
}

# ------------------------------------------------------------------ footprint (measure before and after)
# What the kit leaves on this PC: free space of its drive and C:, its own
# exchange and session folders (with their top-level entries), Containment
# machines still running, and an own disk image's size and hash. Read-only.
# Compare-Footprint turns two of them into a verdict: clean / left / unknown.
# VM-LESSONS-PLAN C1. Q1 (2026-12-19): leftovers are reported, never deleted.

function Get-DriveFree([string]$path) {
    try {
        $root = [IO.Path]::GetPathRoot((Resolve-Path -LiteralPath $path).ProviderPath)
        $d = New-Object IO.DriveInfo($root)
        return [pscustomobject]@{ name = $d.Name.TrimEnd('\'); freeMB = [Math]::Floor($d.AvailableFreeSpace / 1MB) }
    } catch { return $null }
}

function Get-FolderStat([string]$name, [string]$p) {
    $entries = @(); $files = 0; $bytes = [int64]0
    if (Test-Path -LiteralPath $p) {
        foreach ($e in @(Get-ChildItem -LiteralPath $p -Force -ErrorAction SilentlyContinue)) {
            if ($e.Name -eq '.gitkeep') { continue }
            $eb = [int64]0; $ef = 0
            if ($e.PSIsContainer) {
                foreach ($f in @(Get-ChildItem -LiteralPath $e.FullName -Recurse -Force -ErrorAction SilentlyContinue | Where-Object { -not $_.PSIsContainer })) { $eb += $f.Length; $ef++ }
            } else { $eb = $e.Length; $ef = 1 }
            $files += $ef; $bytes += $eb
            $entries += [pscustomobject]@{ name = $e.Name; dir = [bool]$e.PSIsContainer; files = $ef; bytes = $eb; modified = $e.LastWriteTime.ToString('s') }
        }
    }
    return [pscustomobject]@{ name = $name; path = $p; files = $files; bytes = $bytes; entries = $entries }
}

# Containment machines still running: Windows Sandbox, and QEMU started by
# this kit (its -name is VRG-Containment-<profile>).
function Get-RunningMachines {
    $qemu = @()
    try {
        foreach ($p in @(Get-CimInstance Win32_Process -Filter "Name LIKE 'qemu-system%'" -ErrorAction Stop)) {
            $cl = [string]$p.CommandLine
            if ($cl -match 'VRG-Containment-([A-Za-z0-9-]+)') { $qemu += ('VRG-Containment-' + $Matches[1] + ' (pid ' + $p.ProcessId + ')') }
            elseif (-not $cl) { $qemu += ('qemu (pid ' + $p.ProcessId + ', command line not readable)') }
        }
    } catch {
        foreach ($p in @(Get-Process -Name 'qemu-system-x86_64', 'qemu-system-x86_64w' -ErrorAction SilentlyContinue)) { $qemu += ('qemu (pid ' + $p.Id + ')') }
    }
    return [pscustomobject]@{ sandbox = (Test-SandboxRunning); qemu = $qemu }
}

function Get-KitFootprint([string]$byoDisk) {
    $drives = @(); $seen = @{}
    foreach ($p in @($script:Kit, $env:SystemDrive + '\')) {
        $d = Get-DriveFree $p
        if ($d -and -not $seen.ContainsKey($d.name)) { $seen[$d.name] = 1; $drives += $d }
    }
    $folders = @(
        (Get-FolderStat 'inbox' $script:Inbox),
        (Get-FolderStat 'outbox' $script:Outbox),
        (Get-FolderStat 'sessions' $script:Sessions)
    )
    $disk = $null
    if ($byoDisk -and (Test-Path -LiteralPath $byoDisk)) {
        $fi = Get-Item -LiteralPath $byoDisk
        $disk = [pscustomobject]@{ path = $fi.FullName; bytes = $fi.Length; modified = $fi.LastWriteTime.ToString('s'); sha256 = (Get-Hash $fi.FullName 'SHA256') }
    }
    return [pscustomobject]@{ time = (Get-Date).ToString('s'); drives = $drives; folders = $folders; running = (Get-RunningMachines); disk = $disk }
}

# Before + after -> { verdict, freeMB per drive, new / changed entries per folder, running, disk }.
#   clean    the inbox and outbox are as before, nothing runs, an own disk image is unchanged
#   left     anything else (each item says what); the sessions folder and the guest's
#            _vrg-self-report-*.json in the outbox are the kit's own
#            config (.wsb, command lines) and is listed, but does not make a run "left"
#   unknown  no "before" (the run was not watched)
function Compare-Footprint($before, $after) {
    $notes = @()
    if (-not $before -or -not $after) {
        return [pscustomobject]@{ verdict = 'unknown'; drives = @(); folders = @(); running = $null; disk = $null; notes = @('the run was not watched: no before / after') }
    }
    $drives = @()
    foreach ($a in @($after.drives)) {
        $b = @($before.drives | Where-Object { $_.name -eq $a.name })
        if ($b.Count -gt 0) { $drives += [pscustomobject]@{ name = $a.name; beforeMB = $b[0].freeMB; afterMB = $a.freeMB; diffMB = ($a.freeMB - $b[0].freeMB) } }
    }
    $folders = @(); $left = $false
    foreach ($a in @($after.folders)) {
        $b = @($before.folders | Where-Object { $_.name -eq $a.name })
        $old = @{}; if ($b.Count -gt 0) { foreach ($e in @($b[0].entries)) { $old[$e.name] = $e } }
        $new = @(); $changed = @()
        foreach ($e in @($a.entries)) {
            if (-not $old.ContainsKey($e.name)) { $new += $e }
            elseif ($old[$e.name].bytes -ne $e.bytes -or $old[$e.name].files -ne $e.files) { $changed += $e }
        }
        $gone = @(); foreach ($k in $old.Keys) { if (-not (@($a.entries | Where-Object { $_.name -eq $k }).Count)) { $gone += $k } }
        $bb = [int64]0; if ($b.Count -gt 0) { $bb = [int64]$b[0].bytes }
        $folders += [pscustomobject]@{ name = $a.name; beforeBytes = $bb; afterBytes = [int64]$a.bytes; new = $new; changed = $changed; gone = $gone }
        # The guest's self-report (B2) is the kit's own check: listed, not a leftover of the run.
        $new = @($new | Where-Object { $a.name -ne 'outbox' -or $_.name -notlike '_vrg-self-report-*' })
        if ($a.name -ne 'sessions' -and ($new.Count -gt 0 -or $changed.Count -gt 0)) {
            $left = $true
            foreach ($e in ($new + $changed)) { $notes += ($a.name + ': ' + $e.name + ' (' + $e.files + ' file(s), ' + $e.bytes + ' bytes)') }
        }
    }
    $run = $after.running
    if ($run -and ($run.sandbox -or @($run.qemu).Count -gt 0)) {
        $left = $true
        if ($run.sandbox) { $notes += 'Windows Sandbox is still running' }
        foreach ($q in @($run.qemu)) { $notes += ('still running: ' + $q) }
    }
    $disk = $null
    if ($before.disk -or $after.disk) {
        $same = ($before.disk -and $after.disk -and $before.disk.sha256 -eq $after.disk.sha256 -and $before.disk.bytes -eq $after.disk.bytes)
        $disk = [pscustomobject]@{ path = $(if ($after.disk) { $after.disk.path } else { $before.disk.path }); unchanged = [bool]$same }
        if (-not $same) { $left = $true; $notes += ('own disk image changed: ' + $disk.path) }
    }
    $verdict = 'clean'; if ($left) { $verdict = 'left' }
    return [pscustomobject]@{ verdict = $verdict; drives = $drives; folders = $folders; running = $run; disk = $disk; notes = $notes }
}

# The footprint as a file format, for other tools (tools/sweep.js reads it).
function ConvertTo-FootprintJson($fp) {
    $o = [ordered]@{ format = 'vrg-containment-footprint'; version = 1; kit = $script:Kit; footprint = $fp }
    return (New-Object psobject -Property $o | ConvertTo-Json -Depth 8)
}

# A few ASCII lines for the console.
function Show-FootprintDiff($diff) {
    if ($diff.verdict -eq 'clean') { Good 'Cleanup proof: nothing of this run is left (inbox, outbox, running machines).' }
    elseif ($diff.verdict -eq 'left') { Warn 'Cleanup proof: this run left something behind:' }
    else { Warn 'Cleanup proof: unknown (the run was not watched).' }
    foreach ($n in @($diff.notes)) { Note $n }
    foreach ($d in @($diff.drives)) { Note ('free space ' + $d.name + ' ' + $d.beforeMB + ' MB -> ' + $d.afterMB + ' MB (' + $d.diffMB + ' MB; other programs move this too)') }
}

# The current footprint, for a person (ASCII) or for a tool (-Json).
function Show-Footprint([bool]$asJson) {
    $fp = Get-KitFootprint ''
    if ($asJson) { Write-Output (ConvertTo-FootprintJson $fp); return }
    foreach ($d in @($fp.drives)) { Say ('Free space ' + $d.name + '  ' + $d.freeMB + ' MB') }
    foreach ($f in @($fp.folders)) {
        Say ($f.name + ': ' + @($f.entries).Count + ' item(s), ' + $f.files + ' file(s), ' + [Math]::Ceiling($f.bytes / 1MB) + ' MB  (' + $f.path + ')')
        foreach ($e in @($f.entries | Sort-Object modified)) {
            $age = [int]((Get-Date) - [datetime]$e.modified).TotalDays
            Note ($e.name + '  ' + $e.files + ' file(s), ' + [Math]::Ceiling($e.bytes / 1KB) + ' KB, ' + $age + ' day(s) old')
        }
    }
    if ($fp.running.sandbox) { Warn 'Windows Sandbox is running.' }
    foreach ($q in @($fp.running.qemu)) { Warn ('Running: ' + $q) }
    if (-not $fp.running.sandbox -and @($fp.running.qemu).Count -eq 0) { Good 'No Containment machine is running.' }
}

# ------------------------------------------------------------------ watched runs (VM-LESSONS-PLAN C2)
# A watched run measures the footprint, starts the machine, waits until it is
# closed, measures again and writes runtime\reports\run-<stamp>-<mode>-<box>.json
# (vrg-containment-run v1). An unwatched run writes the same report with
# verdict "unknown". Handing over a file turns watching on (it is the case that
# leaves a copy behind); -NoWatch turns it off.

# Waits until $isRunning has been seen true and then false on two polls in a
# row (Windows Sandbox hands over between its processes). Returns 'ended', or
# 'never-started' when it was not seen within $appearSec.
function Wait-MachineEnd([scriptblock]$isRunning, [int]$appearSec, [int]$pollMs) {
    $t0 = Get-Date; $seen = $false
    while (-not $seen) {
        if (& $isRunning) { $seen = $true; break }
        if (((Get-Date) - $t0).TotalSeconds -ge $appearSec) { return 'never-started' }
        Start-Sleep -Milliseconds $pollMs
    }
    $quiet = 0
    while ($quiet -lt 2) {
        Start-Sleep -Milliseconds $pollMs
        if (& $isRunning) { $quiet = 0 } else { $quiet++ }
    }
    return 'ended'
}

function Write-RunReport([string]$mode, $box, [bool]$watched, [string]$ended, $before, $after, $diff, $facts) {
    $dir = Join-Path $script:Runtime 'reports'
    Ensure-Dir $dir
    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
    $o = [ordered]@{
        format = 'vrg-containment-run'; version = 1
        time = (Get-Date).ToString('s'); mode = $mode; profile = $box.id
        watched = $watched; ended = $ended; verdict = $diff.verdict; notes = @($diff.notes)
        before = $before; after = $after; diff = $diff; facts = $facts
    }
    $p = Join-Path $dir ('run-' + $stamp + '-' + $mode + '-' + $box.id + '.json')
    Write-TextFile $p ((New-Object psobject -Property $o | ConvertTo-Json -Depth 10) + "`r`n")
    return $p
}

function Get-LatestRunReport {
    $dir = Join-Path $script:Runtime 'reports'
    $f = @(Get-ChildItem -LiteralPath $dir -Filter 'run-*.json' -ErrorAction SilentlyContinue | Sort-Object Name -Descending)
    if ($f.Count -eq 0) { return $null }
    return (Read-Format $f[0].FullName 'vrg-containment-run')
}

# mode = sandbox | stick. Returns the report's path.
function Invoke-Run([string]$mode, [string]$boxId, [string]$item, [bool]$open, [string]$disk, [bool]$watch, [bool]$dryRun) {
    $box = Get-Box $boxId
    $before = $null
    if ($watch) { $before = Get-KitFootprint $disk }
    $script:LastQemuProc = $null; $script:LastFacts = $null
    if ($mode -eq 'sandbox') { Start-SandboxMode $box.id $item $open $dryRun | Out-Null }
    else { Start-StickMode $box.id $item $disk $dryRun | Out-Null }
    $ended = 'not-watched'; $after = $null
    if ($watch -and -not $dryRun) {
        Say 'Waiting for the machine to close. Then this window shows what is left on this PC.'
        if ($mode -eq 'sandbox') {
            $ended = Wait-MachineEnd { Test-SandboxRunning } 120 2000
        } elseif ($script:LastQemuProc) {
            $script:LastQemuProc.WaitForExit(); $ended = 'ended'
        } else { $ended = 'never-started' }
        $after = Get-KitFootprint $disk
        if ($mode -eq 'sandbox' -and $script:LastFacts -and $script:LastFacts.selfReport) {
            $g = Read-SandboxSelfReport $script:LastFacts.selfReport
            if ($g) {
                $script:LastFacts.guest = Compare-SandboxFacts $script:LastFacts.asked $g
                $ipText = 'none'; if (@($g.ipv4).Count -gt 0) { $ipText = (@($g.ipv4) -join ', ') }
                $line = 'The guest says: memory ' + $g.memMB + ' MB (asked ' + $script:LastFacts.asked.memMB + '), CPUs ' + $g.cpus + ', IPv4 ' + $ipText
                if ($script:LastFacts.guest.match) { Good $line } else { Warn $line; foreach ($x in @($script:LastFacts.guest.notes)) { Note $x } }
            } else { Note 'The guest wrote no usable self-report (closed too early, or tampered with).' }
        }
    }
    if ($dryRun) { $ended = 'dry-run' }
    $diff = Compare-Footprint $before $after
    $report = $null
    if (-not $dryRun -or $watch) { $report = Write-RunReport $mode $box $watch $ended $before $after $diff $script:LastFacts }
    if ($watch -and -not $dryRun) {
        if ($ended -eq 'never-started') { Warn 'The machine was not seen running (it did not start, or closed at once).' }
        Show-FootprintDiff $diff
        if ($report) { Note ('report ' + $report) }
        if (-not [Console]::IsInputRedirected) { Read-Host 'Enter to close' | Out-Null }
    }
    return $report
}

# Menu M: the newest run report, then what is on this PC now. Read-only (Q1).
function Show-Leftovers {
    $r = $null
    try { $r = Get-LatestRunReport } catch { Warn ('The newest report is unreadable: ' + $_.Exception.Message) }
    if ($r) {
        Say ('Last run: ' + $r.time + '  ' + $r.mode + ' / ' + $r.profile + '  verdict: ' + $r.verdict + '  (' + $r.ended + ')')
        foreach ($n in @($r.notes)) { Note $n }
    } else { Say 'No run report yet.' }
    Say ''
    Say 'Now on this PC:'
    Show-Footprint $false
    Say ''
    Note 'Inbox copies are copies of the files you handed over. The kit never deletes them: remove them yourself when done.'
    Note 'Outbox files came from the untrusted machine: open them only as data, never run them.'
}

# ------------------------------------------------------------------ status
function Show-Status {
    $h = Get-HostInfo
    Say ('Host: ' + $h.caption + ' (build ' + $h.build + '), RAM ' + [int]($h.ramMB / 1024) + ' GB, admin: ' + $h.admin)
    Say ('Virtualisation: firmware ' + $h.virtFirmware + ', hypervisor running ' + $h.hypervisor + ', Hypervisor Platform (WHPX) ' + $h.whpx)
    $why = Get-SandboxBlocker $h
    if ($why) { Warn ('SANDBOX mode: ' + $why) } else { Good 'SANDBOX mode: Windows Sandbox is available.' }
    $q = Find-QemuExe; $iso = Find-GuestIso
    if ($q -and $iso) {
        Good ('STICK mode: ' + (Get-RelPath $q) + ' + ' + (Split-Path -Leaf $iso))
        if (-not $h.whpx) { Warn 'STICK mode will be slow: Windows Hypervisor Platform is off (menu H).' }
    } else { Warn 'STICK mode: runtime not downloaded (menu F).' }
    $auto = Join-Path ([Environment]::GetFolderPath('Startup')) 'VRG Containment.cmd'
    if (Test-Path -LiteralPath $auto) { Say ('Autostart: on (' + $auto + ')') } else { Say 'Autostart: off' }
    Say 'Profiles:'
    foreach ($p in @((Get-Profiles).profiles)) { Note ($p.id + '  ' + $p.name + ' - ' + $p.hint) }
}

# ------------------------------------------------------------------ turning Windows features on
function Enable-Features([bool]$whpx) {
    if (-not (Test-Admin)) {
        $mode = 'enable'; if ($whpx) { $mode = 'enable-whpx' }
        $self = Join-Path $script:Kit 'core\contain.ps1'
        Say 'Asking for administrator rights...'
        Start-Process -FilePath 'powershell.exe' -Verb RunAs -Wait -ArgumentList (Join-Args @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $self, '-Mode', $mode, '-Pause'))
        return
    }
    $h = Get-HostInfo
    $features = @()
    if ($whpx) { $features += 'HypervisorPlatform' }
    elseif ($h.isHome) { throw 'Windows Home has no Windows Sandbox. Use STICK mode; menu H speeds it up.' }
    else { $features += 'Containers-DisposableClientVM' }
    if (-not $h.virt) { Warn 'Virtualisation looks off in the BIOS/UEFI; the feature turns on, but it will not start until VT-x / AMD-V is enabled there.' }
    $restart = $false
    foreach ($f in $features) {
        Say ('Turning on ' + $f + ' ...')
        $r = Enable-WindowsOptionalFeature -Online -FeatureName $f -All -NoRestart
        if ($r.RestartNeeded) { $restart = $true }
        Good ($f + ' is on.')
    }
    if ($restart) { Warn 'Restart Windows to finish.' }
}

# ------------------------------------------------------------------ autostart
function Set-Autostart([string]$boxId, [bool]$off) {
    $f = Join-Path ([Environment]::GetFolderPath('Startup')) 'VRG Containment.cmd'
    if ($off) {
        if (Test-Path -LiteralPath $f) { Remove-Item -LiteralPath $f -Force; Good 'Autostart off.' } else { Say 'Autostart was already off.' }
        return
    }
    $box = Get-Box $boxId
    $launcher = Join-Path $script:Kit 'SANDBOX.cmd'
    if ($launcher -match '[^\x20-\x7E]') { throw ('The kit path has non-ASCII characters, cmd.exe would misread it: ' + $launcher) }
    try {
        $type = (New-Object IO.DriveInfo([IO.Path]::GetPathRoot($script:Kit))).DriveType
        if ([string]$type -eq 'Removable') { Warn 'The kit is on a removable drive: autostart works only while the stick is in, under the same drive letter.' }
    } catch { }
    $t = "@echo off`r`nrem Written by VRG Containment (menu A). Delete this file to stop it.`r`n" +
         'if exist "' + $launcher + '" call "' + $launcher + '" ' + $box.id + "`r`n"
    [IO.File]::WriteAllText($f, $t, [Text.Encoding]::ASCII)
    Good ('Autostart on: the ' + $box.name + ' sandbox opens at every sign-in. (' + $f + ')')
}

# ------------------------------------------------------------------ copy to a stick
function Copy-Kit([string]$target) {
    if (-not $target) { $target = Read-Host 'Target folder (e.g. E:\VRG-Containment)' }
    if (-not $target) { return }
    $target = [IO.Path]::GetFullPath($target)
    if ($target.StartsWith($script:Kit, [StringComparison]::OrdinalIgnoreCase)) { throw 'The target is inside the kit itself.' }
    $drive = New-Object IO.DriveInfo([IO.Path]::GetPathRoot($target))
    if (-not $drive.IsReady) { throw ('Drive not ready: ' + $drive.Name) }
    $iso = Find-GuestIso
    if ($iso -and ($drive.DriveFormat -match 'FAT') -and ((Get-Item -LiteralPath $iso).Length -ge 4GB)) {
        throw ($drive.Name + ' is ' + $drive.DriveFormat + ': the ISO is over 4 GB. Format the stick as exFAT or NTFS.')
    }
    $need = 0
    foreach ($f in @(Get-ChildItem -LiteralPath $script:Kit -Recurse -Force | Where-Object { -not $_.PSIsContainer })) { $need += $f.Length }
    if ($drive.AvailableFreeSpace -lt $need) { throw ('Not enough space on ' + $drive.Name + ': ' + [Math]::Ceiling($need / 1GB) + ' GB needed.') }
    Say ('Copying the kit to ' + $target + ' ...')
    $xd = @($script:Exchange, $script:Sessions, $script:Downloads, (Join-Path $script:Kit 'test'))
    & robocopy.exe $script:Kit $target /E /R:1 /W:1 /NFL /NDL /NJH /NP /XD $xd | Out-Null
    if ($LASTEXITCODE -ge 8) { throw ('robocopy failed (exit ' + $LASTEXITCODE + ').') }
    Ensure-Dir (Join-Path $target 'exchange\inbox'); Ensure-Dir (Join-Path $target 'exchange\outbox')
    Good 'Copied. Checking the copy...'
    $saved = $script:Kit
    try { Set-KitRoot $target; $bad = Invoke-Verify } finally { Set-KitRoot $saved }
    if ($bad -eq 0) { Good ('The stick is ready: ' + $target + '\CONTAIN.cmd') }
}
