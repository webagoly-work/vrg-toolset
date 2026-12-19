# ---------------------------------------------------------------------------
# selftest.ps1 - VRG Containment, offline. Starts no VM and downloads nothing.
# Runs the real functions against a throwaway kit in %TEMP%\VRG and checks the
# .wsb files and QEMU command lines they produce.
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File Containment\test\selftest.ps1
#
# Exit 1 on any failure. ASCII only.
# ---------------------------------------------------------------------------
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $PSScriptRoot
. (Join-Path $here 'core\contain-lib.ps1')

$fails = 0
function Check([bool]$ok, [string]$what) {
    if ($ok) { Write-Host ('  ok    ' + $what) } else { Write-Host ('  FAIL  ' + $what) -ForegroundColor Red; $script:fails++ }
}

$tmp = Join-Path $env:TEMP ('VRG\containment-selftest-' + (Get-Date -Format 'yyyyMMddHHmmss'))
New-Item -ItemType Directory -Path $tmp -Force | Out-Null
Copy-Item -LiteralPath (Join-Path $here 'profiles.json') -Destination $tmp
Copy-Item -LiteralPath (Join-Path $here 'sources.json') -Destination $tmp
Set-KitRoot $tmp

Write-Host 'formats'
$cfg = Get-Profiles
Check ($cfg.profiles.Count -ge 1) 'profiles.json reads'
Check ([bool](Read-Format $script:SourcesFile 'vrg-containment-sources')) 'sources.json reads'
$bad = Join-Path $tmp 'bad.json'; Write-TextFile $bad '{ "format": "something-else", "version": 1 }'
$threw = $false; try { Read-Format $bad 'vrg-containment-profiles' | Out-Null } catch { $threw = $true }
Check $threw 'a stranger format is refused'
$threw = $false; try { Get-Box 'no-such-box' | Out-Null } catch { $threw = $true }
Check $threw 'an unknown profile is refused'

Write-Host 'arguments'
Check ((Join-Args @('a', 'b c', 'd"e')) -eq 'a "b c" "d\"e"') 'Join-Args quotes spaces and quotes'
Check ((Join-Args @('C:\with space\')) -eq '"C:\with space\\"') 'Join-Args doubles a trailing backslash'

Write-Host 'Windows Sandbox config, every profile'
# '&' and a comma are legal in a Windows folder name; '<' and '>' are not, so the XML check below uses a path string only.
$weird = Join-Path $tmp 'R&D, folder'
New-Item -ItemType Directory -Path $weird -Force | Out-Null
$file = Join-Path $weird 'client offer.docx'; Write-TextFile $file 'x'
foreach ($p in @($cfg.profiles)) {
    $wsb = Start-SandboxMode $p.id $file $false $true
    [xml]$x = Read-TextFile $wsb
    $c = $x.Configuration
    Check ($c.Networking -eq (EnDis (Get-Flag $p 'network' $false))) ($p.id + ': networking follows the profile')
    Check ($c.ClipboardRedirection -eq (EnDis (Get-Flag $p 'clipboard' $false))) ($p.id + ': clipboard follows the profile')
    Check ($c.ProtectedClient -eq (EnDis (-not (Get-Flag $p 'clipboard' $false)))) ($p.id + ': protected client unless the clipboard is on')
    Check ([int]$c.MemoryInMB -ge 2048) ($p.id + ': memory at least 2 GB')
    $maps = @($c.MappedFolders.MappedFolder)
    $in = @($maps | Where-Object { $_.SandboxFolder -eq $GuestInbox })
    $out = @($maps | Where-Object { $_.SandboxFolder -eq $GuestOutbox })
    if (Get-Flag $p 'inbox' $true) {
        Check ($in.Count -eq 1 -and $in[0].ReadOnly -eq 'true') ($p.id + ': inbox mapped read-only')
        Check ($in.Count -eq 1 -and $in[0].HostFolder.StartsWith($script:Inbox)) ($p.id + ': only the staged copy is mapped, not the original folder')
        Check (Test-Path -LiteralPath (Join-Path $in[0].HostFolder 'client offer.docx')) ($p.id + ': the file was copied in')
        Check ($c.LogonCommand.Command -like '*client offer.docx*') ($p.id + ': explorer opens on the file')
    } else {
        Check ($in.Count -eq 0) ($p.id + ': no inbox')
    }
    if (Get-Flag $p 'outbox' $true) { Check ($out.Count -eq 1 -and $out[0].ReadOnly -eq 'false') ($p.id + ': outbox writable') }
}
$q = Get-Box 'quarantine'
$xmlPath = 'C:\x\R&D <x> folder'
$x2 = [xml](New-WsbConfig $q $xmlPath '' '' $false 4096)
Check ($x2.Configuration.MappedFolders.MappedFolder.HostFolder -eq $xmlPath) 'a path with & and < survives the XML'

Write-Host 'stick VM command line'
$iso = Join-Path $tmp 'guest, test.iso'
$qa = Get-QemuArgs $q $iso '' $weird 4096
$line = Join-Args $qa
Check ($qa -contains 'none') 'quarantine: -nic none'
Check ($line -like '*whpx*' -and $line -like '*tcg*') 'WHPX first, TCG fallback'
Check ($line -like '*guest,, test.iso*') 'a comma in a path is doubled'
Check ($line -like '*readonly=on,file=fat:16:*') 'inbox is a read-only FAT drive'
$qb = Get-QemuArgs (Get-Box 'browse') $iso '' '' 4096
Check ((Join-Args $qb) -like '*-nic user,model=virtio-net-pci*') 'browse: user-mode network'
Check (-not ((Join-Args $qb) -like '*fat:*')) 'browse: no inbox drive'
$qd = Join-Args (Get-QemuArgs $q '' 'D:\img\win.vhdx' '' 4096)
Check ($qd -like '*snapshot=on*' -and $qd -like '*order=c*') 'own disk image: snapshot, boots from disk'
$line2 = Start-StickMode 'quarantine' $file '' $true
Check ($line2 -like '*fat:16:*') 'dry run of stick mode builds a command line'

Write-Host 'footprint (cleanup proof)'
$idle = [pscustomobject]@{ sandbox = $false; qemu = @() }
$f0 = Get-KitFootprint ''
Check (@($f0.folders).Count -eq 3 -and @($f0.drives).Count -ge 1) 'footprint: three kit folders and at least one drive'
$f0.running = $idle
$probe = Join-Path $tmp 'probe.txt'; Write-TextFile $probe 'suspicious'
$staged = New-SessionInbox $probe
$f1 = Get-KitFootprint ''; $f1.running = $idle
$d1 = Compare-Footprint $f0 $f1
Check ($d1.verdict -eq 'left') 'a staged inbox copy makes the run "left"'
Check (@($d1.notes | Where-Object { $_ -like ('inbox: ' + (Split-Path -Leaf $staged.dir) + '*') }).Count -eq 1) 'the note names the inbox copy'
Remove-Item -LiteralPath $staged.dir -Recurse -Force
$f2 = Get-KitFootprint ''; $f2.running = $idle
Check ((Compare-Footprint $f0 $f2).verdict -eq 'clean') 'inbox back to the start = "clean"'
Write-TextFile (Join-Path $script:Sessions 'extra.wsb') '<Configuration />'
$f3 = Get-KitFootprint ''; $f3.running = $idle
Check ((Compare-Footprint $f0 $f3).verdict -eq 'clean') 'a new session config alone does not make a run "left"'
$f4 = Get-KitFootprint ''; $f4.running = [pscustomobject]@{ sandbox = $false; qemu = @('VRG-Containment-quarantine (pid 1)') }
$d4 = Compare-Footprint $f0 $f4
Check ($d4.verdict -eq 'left' -and (@($d4.notes) -join ' ') -like '*still running*') 'a machine still running makes the run "left"'
Check ((Compare-Footprint $null $f1).verdict -eq 'unknown') 'no "before" = "unknown"'
$img = Join-Path $tmp 'own disk.img'; Write-TextFile $img 'aaaa'
$g0 = Get-KitFootprint $img; $g0.running = $idle
$g1 = Get-KitFootprint $img; $g1.running = $idle
Check ((Compare-Footprint $g0 $g1).verdict -eq 'clean' -and (Compare-Footprint $g0 $g1).disk.unchanged) 'an untouched own disk image is "clean"'
Write-TextFile $img 'bbbb'
$g2 = Get-KitFootprint $img; $g2.running = $idle
Check ((Compare-Footprint $g0 $g2).verdict -eq 'left') 'a changed own disk image (same size) is "left"'
$j = ConvertTo-FootprintJson $f1 | ConvertFrom-Json
Check ($j.format -eq 'vrg-containment-footprint' -and $j.version -eq 1 -and @($j.footprint.folders).Count -eq 3) 'footprint JSON has its format and version'

Write-Host 'watched runs'
$script:seq = @($false, $true, $true, $false, $true, $false, $false, $true)
$script:pos = 0
$probe2 = { $v = $script:seq[$script:pos]; $script:pos++; return $v }
Check ((Wait-MachineEnd $probe2 5 1) -eq 'ended' -and $script:pos -eq 7) 'the end needs two quiet polls in a row'
Check ((Wait-MachineEnd { $false } 0 1) -eq 'never-started') 'a machine never seen = never-started'
$rp = Invoke-Run 'sandbox' 'quarantine' $probe $false '' $true $true
Check ([bool]$rp -and (Test-Path -LiteralPath $rp)) 'a watched dry run writes a report'
$rr = Get-LatestRunReport
Check ($rr.format -eq 'vrg-containment-run' -and $rr.version -eq 1 -and $rr.verdict -eq 'unknown' -and $rr.ended -eq 'dry-run' -and $rr.profile -eq 'quarantine') 'the report: format, verdict unknown, dry-run, profile'
Check ($null -eq (Invoke-Run 'stick' 'quarantine' '' $false '' $false $true)) 'an unwatched dry run writes no report'
$badRep = Join-Path $script:Runtime 'reports\run-99999999-999999-x-y.json'
Write-TextFile $badRep '{ "format": "something-else", "version": 1 }'
$threw = $false; try { Get-LatestRunReport | Out-Null } catch { $threw = $true }
Check $threw 'a report in a stranger format is refused'
Remove-Item -LiteralPath $badRep -Force

Write-Host 'leftovers (menu M)'
$threw = $false; try { Show-Leftovers *> $null } catch { $threw = $true }
Check (-not $threw) 'menu M runs on a kit with reports and inbox copies'
$menuSrc = Read-TextFile (Join-Path $here 'core\contain.ps1')
Check ($menuSrc -like "*'M' { Show-Leftovers }*" -and $menuSrc -like '*M  Maradek*') 'the menu lists M and dispatches it'

Write-Host 'readback (QMP, a fake server on loopback)'
$why = Get-MemoryReason ([pscustomobject]@{ memoryMB = 8192 }) 16250 8125
Check ($why -like '*8192 MB in the profile, 8125 MB here*half*') 'the RAM rule is said out loud'
Check ((Get-MemoryReason ([pscustomobject]@{ memoryMB = 4096 }) 16000 4096) -eq '') 'no reason when nothing changed'
$qArgs = Join-Args (Get-QemuArgs $q $iso '' '' 4096 4444)
Check ($qArgs -like '*-qmp tcp:127.0.0.1:4444,server=on,wait=off*') 'QMP listens on loopback only'
Check (-not ((Join-Args (Get-QemuArgs $q $iso '' '' 4096)) -like '*-qmp*')) 'no QMP without a port (dry runs)'
function Start-FakeQmp([int]$port, [int64]$memBytes, [int]$cpuCount, [string]$netText) {
    $ps = [powershell]::Create()
    $null = $ps.AddScript({
        param($port, $memBytes, $cpuCount, $netText)
        $l = New-Object Net.Sockets.TcpListener([Net.IPAddress]::Loopback, $port); $l.Start()
        $c = $l.AcceptTcpClient(); $s = $c.GetStream()
        $r = New-Object IO.StreamReader($s); $w = New-Object IO.StreamWriter($s); $w.AutoFlush = $true; $w.NewLine = "`r`n"
        $w.WriteLine('{"QMP": {"version": {"qemu": {"micro": 0, "minor": 0, "major": 10}}, "capabilities": []}}')
        while ($null -ne ($line = $r.ReadLine())) {
            if ($line -like '*qmp_capabilities*') { $w.WriteLine('{"return": {}}') }
            elseif ($line -like '*query-memory-size-summary*') { $w.WriteLine('{"timestamp": {"seconds": 1, "microseconds": 2}, "event": "RTC_CHANGE", "data": {"offset": 0}}'); $w.WriteLine('{"return": {"base-memory": ' + $memBytes + '}}') }
            elseif ($line -like '*query-cpus-fast*') { $cs = @(); for ($i = 0; $i -lt $cpuCount; $i++) { $cs += ('{"cpu-index": ' + $i + ', "target": "x86_64"}') }; $w.WriteLine('{"return": [' + ($cs -join ', ') + ']}') }
            elseif ($line -like '*info network*') { $w.WriteLine('{"return": ' + ($netText | ConvertTo-Json) + '}') }
            else { $w.WriteLine('{"error": {"class": "CommandNotFound", "desc": "nope"}}') }
        }
        $c.Close(); $l.Stop()
    }).AddArgument($port).AddArgument($memBytes).AddArgument($cpuCount).AddArgument($netText)
    $h = $ps.BeginInvoke()
    Start-Sleep -Milliseconds 400
    return [pscustomobject]@{ ps = $ps; h = $h }
}
$p1 = Get-FreeTcpPort
$srv = Start-FakeQmp $p1 4294967296 2 ''
$f1 = Read-QemuFacts $p1 3000
$null = $srv.ps.EndInvoke($srv.h); $srv.ps.Dispose()
Check ($f1.memMB -eq 4096 -and $f1.cpus -eq 2 -and @($f1.backends).Count -eq 0) 'QMP: memory, CPUs and no network read back (an event in between is skipped)'
$c1 = Compare-QemuFacts ([pscustomobject]@{ memMB = 4096; cpus = 2; network = $false }) $f1
Check ($c1.match) 'quarantine as asked = match'
$p2 = Get-FreeTcpPort
$srv = Start-FakeQmp $p2 2147483648 1 "virtio-net-pci.0: index=0,type=nic,model=virtio-net-pci,macaddr=52:54:00:12:34:56`r`n \ net0: index=0,type=user,net=10.0.2.0,restrict=off`r`n"
$f2 = Read-QemuFacts $p2 3000
$null = $srv.ps.EndInvoke($srv.h); $srv.ps.Dispose()
Check (@($f2.backends) -contains 'user' -and -not (@($f2.backends) -contains 'nic')) 'QMP: the user-mode backend is found in info network'
$c2 = Compare-QemuFacts ([pscustomobject]@{ memMB = 4096; cpus = 2; network = $false }) $f2
Check (-not $c2.match -and @($c2.notes).Count -eq 3) 'a mismatch in memory, CPUs and network is reported, each one'
$threw = $false; try { Read-QemuFacts (Get-FreeTcpPort) 500 | Out-Null } catch { $threw = $true }
Check $threw 'no QMP server = an error the caller can catch'

Write-Host 'readback (Windows Sandbox)'
$wsbQ = Start-SandboxMode 'quarantine' $probe $false $true
$wq = Read-WsbConfig $wsbQ
$mq = Get-SandboxMemoryMB $q 0
Check ($script:LastFacts.wsb.match) 'the .wsb read back matches the profile'
Check ($wq.logon -like '*-EncodedCommand *' -and $script:LastFacts.selfReport -like '*_vrg-self-report-*.json') 'a profile with an outbox asks the guest for a self-report'
$enc = ($wq.logon -split '-EncodedCommand ')[1].Trim()
$dec = [Text.Encoding]::Unicode.GetString([Convert]::FromBase64String($enc))
Check ($dec -like ('*' + $GuestOutbox + '\_vrg-self-report-*') -and $dec -like '*vrg-sandbox-self-report*') 'the encoded guest script writes into the outbox'
$parsed = $true; try { [void][ScriptBlock]::Create($dec) } catch { $parsed = $false }
Check $parsed 'the guest script parses'
Check ($wq.logon -like 'cmd.exe /c explorer.exe /select,*& powershell.exe*') "the user's command runs first"
$bad = [pscustomobject]@{ networking = 'Enable'; clipboard = 'Disable'; protectedClient = 'Enable'; memMB = 1; maps = @(); logon = '' }
$tb = Test-WsbConfig $q $bad 4096 'C:\in' 'C:\out'
Check (-not $tb.match -and @($tb.notes).Count -ge 4) 'a .wsb that differs is reported item by item'
$wsbB = Start-SandboxMode 'browse' '' $false $true
Check ((Read-WsbConfig $wsbB).logon -like '*-EncodedCommand*') 'browse (outbox, no inbox) also gets the self-report'
$sr = Join-Path $tmp 'self.json'
Write-TextFile $sr '{ "format": "vrg-sandbox-self-report", "version": 1, "memMB": 3900, "cpus": 2, "ipv4": [] }'
$g = Read-SandboxSelfReport $sr
Check ($g.memMB -eq 3900 -and @($g.ipv4).Count -eq 0) 'the self-report reads'
Check ((Compare-SandboxFacts ([pscustomobject]@{ memMB = 4096; network = $false }) $g).match) 'offline, 3900 of 4096 MB = match'
Write-TextFile $sr '{ "format": "vrg-sandbox-self-report", "version": 1, "memMB": 9000, "cpus": 2, "ipv4": ["172.20.1.5", "not-an-ip; rm"] }'
$g2 = Read-SandboxSelfReport $sr
$cg2 = Compare-SandboxFacts ([pscustomobject]@{ memMB = 4096; network = $false }) $g2
Check (@($g2.ipv4).Count -eq 1 -and -not $cg2.match -and @($cg2.notes).Count -eq 2) 'more memory than asked and a network when off are both reported; junk addresses dropped'
Write-TextFile $sr '{ "format": "something-else", "version": 1 }'
Check ($null -eq (Read-SandboxSelfReport $sr)) 'a stranger format is ignored'
Write-TextFile $sr ('x' * 70000)
Check ($null -eq (Read-SandboxSelfReport $sr)) 'an oversized self-report is ignored'
Write-TextFile $sr '{{{ not json'
Check ($null -eq (Read-SandboxSelfReport $sr)) 'broken JSON is ignored'
$o0 = Get-KitFootprint ''; $o0.running = $idle
Write-TextFile (Join-Path $script:Outbox '_vrg-self-report-20990101-000000.json') '{}'
$o1 = Get-KitFootprint ''; $o1.running = $idle
Check ((Compare-Footprint $o0 $o1).verdict -eq 'clean') "the guest's self-report alone does not make a run 'left'"

Write-Host 'launchers'
foreach ($n in @('CONTAIN.cmd', 'SANDBOX.cmd', 'STICK.cmd')) {
    $b = [IO.File]::ReadAllBytes((Join-Path $here $n))
    $lf = 0; $crlf = 0
    for ($i = 0; $i -lt $b.Length; $i++) { if ($b[$i] -eq 10) { $lf++; if ($i -gt 0 -and $b[$i - 1] -eq 13) { $crlf++ } } }
    Check ($lf -gt 0 -and $lf -eq $crlf) ($n + ' has CRLF line endings')
}

Remove-Item -LiteralPath $tmp -Recurse -Force
Write-Host ''
if ($fails -gt 0) { Write-Host ('' + $fails + ' check(s) failed.') -ForegroundColor Red; exit 1 }
Write-Host 'All checks passed.' -ForegroundColor Green
exit 0
