<#
  backup-selftest.ps1 - backup.ps1 against throwaway folders in %TEMP%\VRG: a fake Full (two work folders,
  a git repo), a fake Backup. Nothing real is read or written.

    powershell -NoProfile -ExecutionPolicy Bypass -File launcher\test\backup-selftest.ps1 [-Keep]
#>
param([switch]$Keep)
$ErrorActionPreference = 'Stop'
$here = Split-Path $PSScriptRoot -Parent
$GitExe = Join-Path (Split-Path (Split-Path $here -Parent) -Parent) 'tools\git\cmd\git.exe'
if (-not (Test-Path $GitExe)) { $GitExe = 'git' }
$R = Get-Content -LiteralPath (Join-Path $here 'vrg-menu.json') -Raw -Encoding UTF8 | ConvertFrom-Json
function P([string]$s) { $s }
. (Join-Path $here 'backup.ps1')

$fails = 0; $n = 0
function Check($name, $ok) { $script:n++; if ($ok) { "  ok   $name" } else { $script:fails++; "  FAIL $name" } }
function G($dir) { $ErrorActionPreference = 'Continue'; & $GitExe -C $dir @args 2>$null }
function Put($rel, $text) {
  $f = Join-Path $root $rel; New-Item -ItemType Directory -Force -Path (Split-Path $f) | Out-Null
  [IO.File]::WriteAllText($f, $text, (New-Object Text.UTF8Encoding $false))
}
function Txt($rel) { $f = Join-Path $root $rel; if (Test-Path -LiteralPath $f) { [IO.File]::ReadAllText($f) } else { $null } }
function Has($rel) { Test-Path -LiteralPath (Join-Path $root $rel) }
function Tick { Start-Sleep -Milliseconds 1100 }    # stamps are per second

$root = Join-Path $env:TEMP ('VRG\bktest-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Force -Path $root | Out-Null
$repo = Join-Path $root 'full\repo'; $bare = Join-Path $root 'backup\code\repo.git'
$BkOverride = @{
  full = (Join-Path $root 'full'); dest = (Join-Path $root 'backup\code\work'); archive = (Join-Path $root 'backup\archive')
  logs = (Join-Path $root 'backup\logs'); installers = (Join-Path $root 'backup\installers')
  folders = @('A', 'B', 'Gone'); repos = @([pscustomobject]@{ name = 'repo'; path = $repo; bare = $bare })
}
try {
  $acc = 'f' + [char]0x00E1 + 'jl ' + [char]0x0151 + '.txt'
  Put 'full\A\one.txt' "1`n"; Put 'full\A\sub\two.txt' "2`n"; Put "full\A\$acc" "3`n"
  Put 'full\A\node_modules\x.js' 'x'; Put 'full\A\~$lock.docx' 'x'; Put 'full\B\b.txt' "b`n"
  G $root init -q -b main $repo | Out-Null; G $repo config user.name t | Out-Null; G $repo config user.email t@localhost | Out-Null
  Put 'full\repo\r.txt' "r`n"; G $repo add -A | Out-Null; G $repo commit -q -m r1 | Out-Null; G $repo branch side | Out-Null

  'sync'
  $l = BkSync
  Check 'bare repo created, all branches pushed' ($l.repos[0].ok -and $l.repos[0].created -and
        [string](G $bare rev-parse main) -eq [string](G $repo rev-parse main) -and [string](G $bare rev-parse side))
  Check 'backup remote added to the repo' (BkSameDir ([string](G $repo remote get-url backup)) $bare)
  Check 'files copied, accented name too' ((Txt 'backup\code\work\A\sub\two.txt') -eq "2`n" -and (Has "backup\code\work\A\$acc"))
  Check 'node_modules and ~$ files left out' (-not (Has 'backup\code\work\A\node_modules') -and -not (Has 'backup\code\work\A\~$lock.docx'))
  Check 'missing source folder skipped, run marked not ok' (($l.folders | Where-Object name -eq 'Gone').skipped -eq 'nosource' -and -not $l.ok)
  Check 'manifest has the 4 files' ((BkReadManifest (BkCfg)).Count -eq 4 -and $l.manifest.hashed -eq 4)
  Check 'sync log written' ((BkLastReport).stamp -eq $l.stamp)
  $BkOverride.folders = @('A', 'B')

  'nothing lost'
  Tick
  Put 'full\A\one.txt' "1 uj`n"; Remove-Item -LiteralPath (Join-Path $root 'full\A\sub') -Recurse; Put 'full\A\three.txt' "3`n"
  $l2 = BkSync
  $a = "backup\archive\sync\$($l2.stamp)\A"
  $fa = $l2.folders | Where-Object name -eq 'A'
  Check 'counts: 1 new, 1 changed, 1 removed' ($fa.new -eq 1 -and $fa.changed -eq 1 -and $fa.removed -eq 1 -and $l2.ok)
  Check 'backup = source now' ((Txt 'backup\code\work\A\one.txt') -eq "1 uj`n" -and -not (Has 'backup\code\work\A\sub') -and (Has 'backup\code\work\A\three.txt'))
  Check 'old one.txt and the dropped two.txt kept in the archive' ((Txt "$a\one.txt") -eq "1`n" -and (Txt "$a\sub\two.txt") -eq "2`n")
  Check 'manifest re-hashed only the 2 new/changed' ($l2.manifest.hashed -eq 2 -and $l2.manifest.files -eq 4)
  Remove-Item -LiteralPath (Join-Path $root 'full\B\b.txt')
  $l3 = BkSync
  Check 'emptied folder never wipes its backup' (($l3.folders | Where-Object name -eq 'B').skipped -eq 'empty' -and (Has 'backup\code\work\B\b.txt'))
  Put 'full\B\b.txt' "b`n"

  'git'
  $o = Join-Path $root 'other'; G $root clone -q $bare $o | Out-Null; G $o config user.name o | Out-Null; G $o config user.email o@localhost | Out-Null
  Put 'other\o.txt' 'o'; G $o add -A | Out-Null; G $o commit -q -m other | Out-Null; G $o push -q origin main | Out-Null
  $bareMain = [string](G $bare rev-parse main)
  Put 'full\repo\r.txt' "r2`n"; G $repo commit -q -am r2 | Out-Null
  $p = BkPushRepo $BkOverride.repos[0]
  Check 'diverged branch rejected, not forced' (-not $p.ok -and $p.rejected -contains 'refs/heads/main' -and [string](G $bare rev-parse main) -eq $bareMain)
  G $repo remote set-url backup (Join-Path $root 'elsewhere.git') | Out-Null
  $p = BkPushRepo $BkOverride.repos[0]
  Check 'backup remote pointing elsewhere is left alone' ($p.error -eq 'remote' -and [string](G $repo remote get-url backup) -like '*elsewhere.git')
  G $repo remote set-url backup $bare | Out-Null

  'integrity'
  $null = BkSync                                   # B is back; the repo push is rejected, the folders still sync
  $i = BkIntegrity
  Check 'clean: fsck ok, every file matches' ($i.repos[0].ok -and $i.checked -eq 4 -and -not $i.bad.Count -and -not $i.missing.Count -and -not $i.pending.Count)
  $f = Join-Path $root 'backup\code\work\A\three.txt'; $t = (Get-Item -LiteralPath $f).LastWriteTimeUtc
  [IO.File]::WriteAllText($f, "X`n"); (Get-Item -LiteralPath $f).LastWriteTimeUtc = $t       # same size, same time
  Remove-Item -LiteralPath (Join-Path $root "backup\code\work\A\$acc")
  Put 'full\A\four.txt' "4`n"
  $i = BkIntegrity
  Check 'silent change caught by the hash' ($i.bad -contains 'A\three.txt')
  Check 'file gone from the backup caught' ($i.missing -contains "A\$acc")
  Check 'work not yet synced shown as pending' (@($i.pending | Where-Object name -eq 'A').Count -eq 1)

  'restore'
  $v = BkVersions (Join-Path $root 'full\A\one.txt')
  Check 'one.txt: backup + 1 archived version' ($v.versions.Count -eq 2 -and $v.versions[0].label -eq 'backup' -and $v.versions[1].stamp -eq $l2.stamp)
  Put 'full\A\one.txt' "elrontva`n"
  $rs = BkRestore $v $v.versions[1]
  Check 'older version back in place' ($rs.ok -and (Txt 'full\A\one.txt') -eq "1`n")
  Check 'the copy it replaced was saved first' ($rs.saved -and [IO.File]::ReadAllText($rs.saved) -eq "elrontva`n")
  $v = BkVersions 'A\sub'
  Check 'deleted folder found in the archive' ($v.versions.Count -eq 1 -and $v.versions[0].label -eq 'sync')
  $rs = BkRestore $v $v.versions[0]
  Check 'folder restored (not there before: nothing to save)' ($rs.ok -and -not $rs.saved -and (Txt 'full\A\sub\two.txt') -eq "2`n")
  Check 'path outside the synced folders refused' ($null -eq (BkVersions 'C:\Windows\win.ini') -and $null -eq (BkVersions 'repo\r.txt'))

  'offsite'
  New-Item -ItemType Directory -Force -Path (Join-Path $root 'onedrive') | Out-Null
  $BkOverride.offsite = Join-Path $root 'onedrive\VRG-offsite'; $BkOverride.keep = 2
  $o = BkOffsite
  $idx = BkReadOffsite (BkCfg)
  Check 'first run: 1 bundle + 2 zips, all new' ($o.ok -and @($o.items | Where-Object state -eq 'new').Count -eq 3 -and $idx.format -eq 'vrg-offsite' -and $idx.version -eq 1)
  $bf = Join-Path $BkOverride.offsite $idx.repos[0].copies[0].file
  $cl = Join-Path $root 'fromBundle'; G $root clone -q $bf $cl | Out-Null
  Check 'the bundle clones, with every branch' ([string](G $cl rev-parse origin/main) -eq [string](G $repo rev-parse main) -and [string](G $cl rev-parse origin/side))
  Check 'the bundle has HEAD: a plain clone checks out the files' (Has 'fromBundle\r.txt')
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $za = [IO.Compression.ZipFile]::OpenRead((Join-Path $BkOverride.offsite ($idx.folders | Where-Object name -eq 'A').copies[0].file))
  $names = @($za.Entries | ForEach-Object FullName); $za.Dispose()
  Check 'zip has the files, accented name too, excludes left out' ($names -contains 'one.txt' -and $names -contains $acc -and -not ($names -match 'node_modules|~\$'))
  Check 'sha256 recorded matches the file' ((BkHash $bf) -eq $idx.repos[0].copies[0].sha256)
  Check 'README written' (Has 'onedrive\VRG-offsite\README.txt')
  Tick
  $o = BkOffsite
  Check 'nothing changed: nothing new' ($o.ok -and -not @($o.items | Where-Object state -ne 'same').Count -and $o.bytes -eq 0)
  Put 'full\A\five.txt' "5`n"; Tick; $null = BkOffsite
  Put 'full\A\six.txt' "6`n"; Tick; $o = BkOffsite
  $idx = BkReadOffsite (BkCfg)
  Check 'a change in A zips only A' (@($o.items | Where-Object state -eq 'new').name -join ',' -eq 'A')
  Check 'keep = 2: two A zips left, the oldest removed' (@(Get-ChildItem (Join-Path $BkOverride.offsite 'work\A') -Filter *.zip).Count -eq 2 -and @($idx.folders | Where-Object name -eq 'A')[0].copies.Count -eq 2)
  Check 'B and the repo still listed' (@($idx.folders).Count -eq 2 -and @($idx.repos).Count -eq 1)
  [IO.File]::WriteAllText((Join-Path $BkOverride.offsite 'offsite.json'), '{"format":"other","version":9}')
  Check 'unknown offsite.json format refused, untouched' ((BkOffsite).error -eq 'format' -and (Txt 'onedrive\VRG-offsite\offsite.json') -like '*"other"*')
  $BkOverride.offsite = Join-Path $root 'no-onedrive\VRG-offsite'
  Check 'no OneDrive folder: refused' ((BkOffsite).error -eq 'nodest' -and -not (Has 'no-onedrive'))
  $BkOverride.offsite = '{onedrive}\VRG-offsite'
  Check 'unresolved {onedrive}: refused' ((BkOffsite).error -eq 'nodest')

  'a folder that lives elsewhere'
  $BkOverride.offsite = Join-Path $root 'onedrive2\VRG-offsite'; New-Item -ItemType Directory -Force -Path (Join-Path $root 'onedrive2') | Out-Null
  $BkOverride.repos = @(); $BkOverride.folders = @('A', 'Own'); $BkOverride.at = @{ Own = (Join-Path $root 'appdata\Own\data') }; $BkOverride.optional = @('Own')
  Tick; $l = BkSync; $o = BkOffsite
  Check 'not there yet: no error, nothing saved' ($l.ok -and $o.ok -and -not (Has 'backup\code\work\Own'))
  Put 'appdata\Own\data\shell\s.json' '1'; Tick; $l = BkSync; $o = BkOffsite
  Check 'copied from its own place, off-site too' ($l.ok -and $o.ok -and (Txt 'backup\code\work\Own\shell\s.json') -eq '1' -and (Has 'onedrive2\VRG-offsite\work\Own'))
  Check 'integrity compares it with its own place' (-not (BkIntegrity).pending.Count)
  Put 'appdata\Own\data\shell\s.json' '22'; Tick; $l = BkSync
  $v = BkVersions (Join-Path $root 'appdata\Own\data\shell\s.json'); $v2 = BkVersions 'Own\shell\s.json'
  $old = @($v.versions | Where-Object label -eq 'sync')[0]
  $rs = BkRestore $v $old
  Check 'an older version goes back to its own place' ($v.target -eq $v2.target -and $rs.ok -and (Txt 'appdata\Own\data\shell\s.json') -eq '1' -and -not (Has 'full\Own'))
  Check 'a path beside it is refused' ($null -eq (BkVersions (Join-Path $root 'appdata\Own\data2\x')))
  Remove-Item -LiteralPath (Join-Path $root 'appdata\Own') -Recurse; Tick; $l = BkSync
  Check 'gone after it was saved: reported, the backup stays' (-not $l.ok -and (Has 'backup\code\work\Own\shell\s.json'))
  $save = $BkOverride; $BkOverride = $null; $real = BkCfg; $BkOverride = $save
  Check 'the registry: every folder is a name, HexFields has its own place' (-not @($real.folders | Where-Object { $_ -isnot [string] }).Count -and $real.at['HexFields'] -like '*HexFields\data' -and $real.optional -contains 'HexFields')

  'installers'
  foreach ($d in 'tools\node', 'tools\dotnet', 'tools\mystery', 'programs\VLC') { New-Item -ItemType Directory -Force -Path (Join-Path $root "full\$d") | Out-Null }
  Put 'backup\installers\zipped\node-v24.0.0-win-x64.zip' 'z'; Put 'backup\installers\vlc-3.0.24-win64.exe' 'z'
  $rows = BkInstallers; $st = @{}; foreach ($x in $rows) { $st[$x.dir] = $x.state }
  Check 'node + VLC found (in subfolders too)' ($st['tools\node'] -eq 'ok' -and $st['programs\VLC'] -eq 'ok')
  Check 'dotnet missing, unknown folder has no rule' ($st['tools\dotnet'] -eq 'missing' -and $st['tools\mystery'] -eq 'norule')
}
finally {
  if ($Keep) { "kept: $root" } else { Remove-Item -LiteralPath $root -Recurse -Force -ErrorAction SilentlyContinue }
}
''
if ($fails) { "$fails / $n FAILED"; exit 1 } else { "Rendben: $n / $n" }
